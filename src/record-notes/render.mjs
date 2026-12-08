import { chromium } from "playwright";
import { mkdir, mkdtemp, readFile, copyFile, rename, rm, writeFile, lstat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { loadRecordNotes } from "./spec.mjs";
import { artwork, bundleText, checkArtwork, esc, review, W, H } from "./templates.mjs";

const [input, ...args] = process.argv.slice(2);
if (!input || input === "--help") {
  console.log("Usage: npm run render:record-notes -- <deck.json> [--out <new-directory>] [--publish-pack] [--reference-proof]");
  process.exitCode = input ? 0 : 1;
} else {
  try {
    let output, publishPack = false, referenceProof = false;
    while (args.length) {
      const flag = args.shift();
      if (flag === "--publish-pack") publishPack = true;
      else if (flag === "--reference-proof") referenceProof = true;
      else if (flag === "--out" && args[0] && !args[0].startsWith("--") && !output) output = args.shift();
      else throw new Error(`Unexpected argument: ${flag}`);
    }
    await run(input, { output, publishPack, referenceProof });
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

async function run(input, { output, publishPack, referenceProof }) {
  const deck = await loadRecordNotes(input, { publishPack });
  if (!referenceProof && deck.slides.some(s => s.previewVideo && s.previewVideo.kind !== "local")) {
    throw new Error("Social reviews must use actual edited MP4s, not embeds or source links. Use --reference-proof only for research.");
  }
  const out = resolve(output ?? join("out", "record-notes", deck.slug));
  await ensureNew(out);
  const logo = "data:image/png;base64," + (await readFile(new URL("../../assets/record-notes/glasses.png", import.meta.url))).toString("base64");
  await mkdir(dirname(out), { recursive: true });
  const temp = await mkdtemp(join(dirname(out), ".record-notes-"));
  let browser;
  try {
    try { browser = await chromium.launch({ channel: "chrome" }); }
    catch { browser = await chromium.launch(); }
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const names = [];
    const thumbs = [];
    for (const [i, s] of deck.slides.entries()) {
      await page.setContent(artwork(s, deck, logo), { waitUntil: "load" });
      await checkArtwork(page, i + 1);
      const name = String(i + 1).padStart(2, "0") + ".png";
      const png = await page.screenshot({ path: join(temp, name), animations: "disabled" });
      names.push(name);
      if (s.previewVideo?.kind === "local") await copyFile(s.previewVideo.localPath,join(temp,s.previewVideo.outputName));
      thumbs.push(`<img src="data:image/png;base64,${png.toString("base64")}" alt="${esc(s.alt)}">`);
    }
    await page.setViewportSize({ width: 1152, height: 420 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:12px;background:#171617;display:grid;grid-template-columns:repeat(4,273px);gap:12px}img{width:273px;aspect-ratio:4/5}</style>${thumbs.join("")}`, {waitUntil:"load"});
    await page.screenshot({ path: join(temp, "sheet.png"), fullPage:true });
    await writeFile(join(temp, "index.html"), review(deck, names));
    for (const [file, body] of Object.entries(bundleText(deck))) await writeFile(join(temp, file), body);
    await ensureNew(out);
    await rename(temp, out);
    console.log(`${names.length} Record Notes slides → ${out}${deck.pending.length ? " (PRIVATE REVIEW ONLY: permissions pending)" : ""}`);
  } finally {
    try { await browser?.close(); }
    finally { await rm(temp, { recursive:true, force:true }); }
  }
}

async function ensureNew(path) {
  try {
    await lstat(path);
    throw new Error("Output already exists; choose a new --out folder to preserve the prior review.");
  } catch(e) {
    if (e.code !== "ENOENT") throw e;
  }
}
