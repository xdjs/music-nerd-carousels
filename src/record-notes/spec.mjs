import { readFile, realpath } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const layouts = { bleed: [1, 1], feature: [1, 1], artifact: [1, 1], diptych: [2, 2], type: [0, 0], support: [0, 1] };
const rights = new Set(["owned", "licensed", "public-domain", "pending"]);
const mime = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml",
};
const fail = (where, why) => { throw new Error(`${where}: ${why}`); };
function object(v, where) {
  if (!v || typeof v !== "object" || Array.isArray(v)) fail(where, "expected an object");
  return v;
}
function str(v, where, max) {
  if (typeof v !== "string" || !v.trim() || v.length > max) fail(where, `expected nonempty text, at most ${max} characters`);
  return v.trim();
}
function https(url, where) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && !u.username && !u.password) return u.href;
  } catch {}
  fail(where, "expected an HTTPS URL without credentials");
}
function citations(list, where) {
  if (!Array.isArray(list) || !list.length) fail(where, "provide at least one source");
  return list.map((raw, i) => {
    const w = `${where}[${i}]`; const c = object(raw, w);
    return { title: str(c.title, w + ".title", 140), url: https(c.url, w + ".url") };
  });
}
function previewVideo(raw, where) {
  if (raw === undefined) return undefined;
  const v = object(raw, where);
  const modes = [v.youtubeId, v.watchUrl, v.file].filter(x => x !== undefined);
  if (modes.length !== 1) fail(where, "use exactly one of youtubeId, watchUrl, or file");
  const common = {title: str(v.title, where + ".title", 120), credit: str(v.credit, where + ".credit", 140),
    overlay: v.overlay == null ? null : str(v.overlay, where + ".overlay", 135)};
  if (v.watchUrl !== undefined) return {...common, kind:"link", watchUrl:https(v.watchUrl, where + ".watchUrl")};
  if (v.file !== undefined) {
    const file = str(v.file, where + ".file", 255);
    if (isAbsolute(file) || file.split(/[\\/]/).includes("..") || extname(file).toLowerCase() !== ".mp4") fail(where, "use a local MP4 under the deck directory");
    if (!rights.has(v.rights)) fail(where, "specify local video and audio rights (pending only for private review)");
    return {...common, kind:"local", file, rights:v.rights, rightsNote:str(v.rightsNote, where + ".rightsNote", 600), source:https(v.source, where + ".source")};
  }
  const youtubeId = str(v.youtubeId, where + ".youtubeId", 11);
  if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) fail(where, "expected an official YouTube video ID");
  const start = v.start ?? 0;
  if (!Number.isSafeInteger(start) || start < 0) fail(where, "start must be a nonnegative number of seconds");
  return {...common, kind:"youtube", youtubeId, start, watchUrl:"https://www.youtube.com/watch?v="+youtubeId+(start ? "&t="+start : "")};
}
export function validateRecordNotes(raw, { publishPack = false } = {}) {
  const d = object(raw, "record notes");
  if (d.format !== "record-notes" || d.schemaVersion !== 1) fail("record notes", "expected format record-notes and schemaVersion 1");
  if (!slug.test(d.slug) || typeof d.slug !== "string" || d.slug.length > 80) fail("slug", "use lowercase kebab case, at most 80 characters");
  const support = object(d.support, "support");
  const checkedOn = str(support.checkedOn, "support.checkedOn", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedOn) || Number.isNaN(Date.parse(checkedOn)) || new Date(checkedOn).toISOString().slice(0, 10) !== checkedOn) {
    fail("support.checkedOn", "record the availability check as YYYY-MM-DD");
  }
  if (!Array.isArray(d.slides) || d.slides.length < 2 || d.slides.length > 20) fail("slides", "expected 2–20 cards; do not choose a fixed count");
  if (!Array.isArray(d.tags)) fail("tags", "expected an array of verified Instagram handles (can be empty)");
  const tags = [...new Set(d.tags.map((t) => {
    if (typeof t !== "string" || !/^@[a-z\d._]{1,30}$/i.test(t)) fail("tags", "use @instagram handles only");
    return t.toLowerCase();
  }))];
  const pending = [];
  const slides = d.slides.map((raw, i) => {
    const w = `slide ${i + 1}`; const s = object(raw, w);
    if (!Object.hasOwn(layouts, s.layout)) fail(w, "unknown layout");
    if ((s.layout === "support") !== (i === d.slides.length - 1)) fail(w, "only the last slide must use support");
    if (s.bleedFade !== undefined && (s.layout !== "bleed" || !["standard", "strong"].includes(s.bleedFade))) fail(w + ".bleedFade", "use standard or strong on a bleed slide");
    const images = s.images ?? [];
    if (s.imageTreatment !== undefined && (s.layout !== "support" || s.imageTreatment !== "full-bleed" || images.length !== 1)) fail(w + ".imageTreatment", "full-bleed support needs one image");
    const [min, max] = layouts[s.layout];
    if (!Array.isArray(images) || images.length < min || images.length > max) fail(w, `layout ${s.layout} needs ${min === max ? min : `${min}–${max}`} images`);
    const headlines = Array.isArray(s.headline) ? s.headline : [s.headline];
    if (!headlines.length || headlines.length > 3) fail(w + ".headline", "use one title or 1–3 intentional lines");
    const video = previewVideo(s.previewVideo, w + ".previewVideo");
    if (video?.kind === "local" && video.rights === "pending") pending.push(w + ".previewVideo");
    return {
      layout: s.layout, previewVideo: video, imageTreatment: s.imageTreatment, bleedFade: s.bleedFade ?? "standard", kicker: str(s.kicker, w + ".kicker", 75),
      headline: headlines.map((v) => str(v, w + ".headline", 115)),
      body: str(s.body, w + ".body", 310), alt: str(s.alt, w + ".alt", 500),
      sources: citations(s.sources, w + ".sources"),
      images: images.map((raw, j) => {
        const v = `${w}.images[${j}]`; const im = object(raw, v);
        const file = str(im.file, v + ".file", 255);
        if (isAbsolute(file) || file.split(/[\\/]/).includes("..") || !mime[extname(file).toLowerCase()]) fail(v, "use a local, supported image under the deck directory");
        if (!rights.has(im.rights)) fail(v + ".rights", "expected owned, licensed, public-domain, or pending");
        const rightsNote = str(im.rightsNote, v + ".rightsNote", 600);
        if (im.rights === "pending") pending.push(v);
        const focal = im.focal ?? [50, 50];
        if (!Array.isArray(focal) || focal.length !== 2 || focal.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) fail(v + ".focal", "expected [x, y] between 0 and 100");
        const zoom = im.zoom ?? 1;
        if (!Number.isFinite(zoom) || zoom < 1 || zoom > 2.5) fail(v + ".zoom", "expected 1–2.5");
        return { file, focal, zoom, credit: str(im.credit, v + ".credit", 140),
          rights: im.rights, rightsNote, source: im.source != null ? https(im.source, v + ".source") : null };
      }),
    };
  });
  if (publishPack && slides.some(s => s.previewVideo && s.previewVideo.kind !== "local")) fail("publish pack", "replace source-only video previews with cleared local MP4s or intentional stills");
  if (publishPack && pending.length) fail("publish pack", `unresolved media rights: ${pending.join(", ")}`);
  return {
    slug: d.slug, title: str(d.title, "title", 95), artist: str(d.artist, "artist", 120),
    caption: str(d.caption, "caption", 2200), tags, pending, slides,
    support: { label: str(support.label, "support.label", 85), url: https(support.url, "support.url"), checkedOn,
      display: support.display == null ? null : str(support.display, "support.display", 85),
      placement: str(support.placement, "support.placement", 200),
    },
  };
}
export async function loadRecordNotes(specPath, opts) {
  const input = await realpath(specPath);
  const deck = validateRecordNotes(JSON.parse(await readFile(input, "utf8")), opts);
  const base = dirname(input);
  const cache = new Map();
  for (const [i,s] of deck.slides.entries()) {
    if (s.previewVideo?.kind === "local") {
      const v=s.previewVideo;
      const path=await realpath(resolve(base, v.file));
      const rel=relative(base,path);
      if (rel === ".." || rel.startsWith(".."+sep) || isAbsolute(rel)) fail("video", "symlink escapes the deck directory");
      v.localPath=path; v.outputName=String(i+1).padStart(2,"0")+".mp4";
    }
    for (const im of s.images) {
      if (!cache.has(im.file)) {
        const path = await realpath(resolve(base, im.file));
        const rel = relative(base, path);
        if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) fail("image", "symlink escapes the deck directory");
        const b = await readFile(path);
        if (b.length > 30_000_000) fail("image", `${im.file} exceeds 30 MB`);
        cache.set(im.file, `data:${mime[extname(im.file).toLowerCase()]};base64,${b.toString("base64")}`);
      }
      im.data = cache.get(im.file);
    }
  }
  return deck;
}
