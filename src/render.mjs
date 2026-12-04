// Render a story script into Instagram carousel slides (1080x1350 PNG) plus a contact sheet.
//
//   node src/render.mjs carousels/pete-rango.json
//
// Layouts follow the Kaelin Ellis reference: one bold all-caps headline top-left, one quiet
// credit-style caption bottom-left, proof (covers, credits, insets) on the slide itself.
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const W = 1080;
const H = 1350;

const storyPath = process.argv[2];
if (!storyPath) {
  console.error("usage: node src/render.mjs carousels/<artist>.json");
  process.exit(1);
}
const story = JSON.parse(await readFile(storyPath, "utf8"));
const assets = resolve(story.assets);
const logo = resolve("research/musicNerdLogo.png");
const slug = basename(storyPath, ".json");
const outDir = resolve("out", slug);

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const img = (p) => `file://${assets}/${p}`;

const CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #0d0d0d; }
body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color: #fff; -webkit-font-smoothing: antialiased; }
.slide { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.bg { position: absolute; inset: -60px; background-size: cover; background-position: center; filter: blur(40px) brightness(.45) saturate(1.2); }
.tile { position: absolute; inset: 0; background-size: 270px 270px; opacity: .22; filter: grayscale(.2); }
.shade { position: absolute; inset: 0; background:
  linear-gradient(180deg, rgba(0,0,0,.62) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 62%, rgba(0,0,0,.72) 100%); }
.frame { position: absolute; left: 50%; transform: translateX(-50%); object-fit: cover;
  box-shadow: 0 30px 80px rgba(0,0,0,.6); }
.headline { position: absolute; left: 80px; right: 80px; top: 84px; font-weight: 700; text-transform: uppercase;
  font-size: 74px; line-height: 1.0; letter-spacing: -1px; text-shadow: 0 2px 24px rgba(0,0,0,.35); }
.headline.long { font-size: 62px; }
.sub { position: absolute; left: 80px; right: 160px; font-size: 40px; line-height: 1.18; font-weight: 400; }
.sub.under { top: auto; }
.caption { position: absolute; left: 80px; bottom: 84px; font-size: 34px; font-weight: 400; opacity: .92; }
.bigword { position: absolute; left: -20px; right: -20px; bottom: 150px; font-weight: 800; font-size: 330px; line-height: .85;
  letter-spacing: -14px; color: rgba(255,255,255,.07); white-space: nowrap; text-align: left; padding-left: 60px; }
.inset { position: absolute; right: 80px; bottom: 84px; width: 230px; text-align: right; }
.inset img { width: 230px; height: 300px; object-fit: cover; border-radius: 6px; box-shadow: 0 10px 30px rgba(0,0,0,.6); }
.inset div { font-size: 26px; margin-top: 12px; opacity: .9; }
.credits { position: absolute; left: 80px; right: 80px; bottom: 90px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 22px; }
.credits img { width: 100%; aspect-ratio: 1; object-fit: cover; }
.credits .n { font-size: 30px; font-weight: 700; margin-top: 16px; line-height: 1.1; }
.credits .d { font-size: 25px; opacity: .85; margin-top: 6px; line-height: 1.15; }
.actions { position: absolute; left: 80px; right: 80px; top: 420px; font-size: 46px; line-height: 1.25; }
.actions li { list-style: none; padding: 26px 0; border-top: 2px solid rgba(255,255,255,.25); }
.brand { position: absolute; right: 80px; top: 84px; width: 120px; height: 120px; border-radius: 22px; }
.brand.bottom { top: auto; bottom: 84px; width: 150px; height: 150px; }
`;

function headline(text, extraClass = "") {
  const long = text.length > 60 ? " long" : "";
  return `<div class="headline${long} ${extraClass}" id="hl">${esc(text)}</div>`;
}

/** Sub text sits right under the headline; its top is set after layout from the headline height. */
const sub = (s) => (s ? `<div class="sub" id="sub">${esc(s)}</div>` : "");
const caption = (c) => (c ? `<div class="caption">${esc(c)}</div>` : "");

function layout(s) {
  switch (s.layout) {
    case "photo":
      return `
        <div class="bg" style="background-image:url('${img(s.image)}')"></div>
        <img class="frame" src="${img(s.image)}">
        <div class="shade"></div>
        ${headline(s.headline)}${sub(s.sub)}${caption(s.caption)}
        ${s.brand ? `<img class="brand bottom" src="file://${logo}" style="left:auto">` : ""}`;
    case "release":
      return `
        <div class="bg" style="background-image:url('${img(s.image)}')"></div>
        <div class="tile" style="background-image:url('${img(s.image)}')"></div>
        <img class="frame square" src="${img(s.image)}">
        <div class="shade"></div>
        ${headline(s.headline)}${sub(s.sub)}${caption(s.caption)}
        ${s.inset ? `<div class="inset"><img src="${img(s.inset)}"><div>${esc(s.insetCaption ?? "")}</div></div>` : ""}`;
    case "credits":
      return `
        <div class="bg" style="background-image:url('${img(s.credits[0].image)}')"></div>
        <div class="shade"></div>
        ${headline(s.headline)}${sub(s.sub)}
        <div class="credits">${s.credits
          .map((c) => `<div><img src="${img(c.image)}"><div class="n">${esc(c.name)}</div><div class="d">${esc(c.detail)}</div></div>`)
          .join("")}</div>`;
    case "type":
      return `
        <div class="bigword">${esc(s.bigword ?? "")}</div>
        ${headline(s.headline)}${sub(s.sub)}${caption(s.caption)}`;
    case "cta":
      return `
        ${headline(s.headline)}
        <ul class="actions">${s.actions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
        ${caption(s.sub)}
        ${s.brand ? `<img class="brand bottom" src="file://${logo}">` : ""}`;
    default:
      throw new Error(`unknown layout ${s.layout}`);
  }
}

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const files = [];

for (const [i, s] of story.slides.entries()) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head>
    <body><div class="slide">${layout(s)}</div></body></html>`;
  const htmlPath = `${outDir}/.slide.html`;
  await writeFile(htmlPath, html);
  await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
  // Put the sub line just under however tall the headline wrapped.
  await page.evaluate(({ W, H }) => {
    const hl = document.getElementById("hl");
    const sub = document.getElementById("sub");
    if (hl && sub) sub.style.top = `${hl.offsetTop + hl.offsetHeight + 28}px`;
    // Fit the framed image into whatever space the text leaves, scaling small Instagram images up.
    const frame = document.querySelector(".frame");
    if (frame) {
      const above = sub ?? hl;
      const top = above ? above.offsetTop + above.offsetHeight + 48 : 160;
      const bottom = H - 170;
      const ratio = frame.classList.contains("square") ? 1 : frame.naturalWidth / frame.naturalHeight;
      let h = bottom - top;
      let w = h * ratio;
      if (w > W - 160) { w = W - 160; h = w / ratio; }
      frame.style.width = `${w}px`;
      frame.style.height = `${h}px`;
      frame.style.top = `${top + (bottom - top - h) / 2}px`;
    }
    // Shrink the background word until it fits the slide width.
    const big = document.querySelector(".bigword");
    if (big) {
      let size = 330;
      while (big.scrollWidth > big.clientWidth && size > 120) { size -= 10; big.style.fontSize = `${size}px`; }
    }
  }, { W, H });
  const file = `${outDir}/${String(i + 1).padStart(2, "0")}.png`;
  await page.screenshot({ path: file });
  files.push(file);
}

// Contact sheet: every slide in order, for reviewing the whole carousel at once.
const cols = 5;
const tw = 360;
const th = Math.round((tw * H) / W);
const sheet = `<!doctype html><html><body style="margin:0;padding:12px;background:#000;display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:12px">
  ${files.map((f) => `<img src="file://${f}" style="width:${tw}px;height:${th}px">`).join("")}</body></html>`;
await writeFile(`${outDir}/.sheet.html`, sheet);
await page.setViewportSize({ width: cols * (tw + 12) + 12, height: 800 });
await page.goto(`file://${outDir}/.sheet.html`, { waitUntil: "load" });
await page.screenshot({ path: `${outDir}/sheet.png`, fullPage: true });
await browser.close();
await writeFile(`${outDir}/caption.txt`, story.caption + "\n");
await writeFile(`${outDir}/index.html`, viewer(files.map((f) => basename(f)), story));
console.log(`${files.length} slides -> ${outDir}`);

/** A local, Instagram-like viewer: swipe, drag, arrow keys or click the edges. */
function viewer(names, story) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(story.artist)} · Music Nerd Carousels</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { background: #000; color: #fff; font: 15px "Helvetica Neue", Helvetica, sans-serif; display: flex; gap: 32px;
    align-items: center; justify-content: center; min-height: 100vh; padding: 24px; }
  .post { width: min(480px, 92vw); background: #111; border-radius: 10px; overflow: hidden; }
  .head { padding: 12px 14px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
  .head img { width: 32px; height: 32px; border-radius: 50%; }
  .track-wrap { position: relative; aspect-ratio: 1080/1350; overflow: hidden; touch-action: pan-y; cursor: grab; }
  .track { display: flex; height: 100%; transition: transform .3s ease; }
  .track img { width: 100%; height: 100%; flex: 0 0 100%; user-select: none; -webkit-user-drag: none; }
  .nav { position: absolute; top: 50%; transform: translateY(-50%); width: 34px; height: 34px; border-radius: 50%; border: 0;
    background: rgba(255,255,255,.85); color: #000; font-size: 20px; cursor: pointer; }
  .prev { left: 10px; } .next { right: 10px; }
  .count { position: absolute; top: 12px; right: 12px; background: rgba(0,0,0,.6); padding: 4px 10px; border-radius: 12px; font-size: 13px; }
  .dots { display: flex; justify-content: center; gap: 4px; padding: 12px; }
  .dots span { width: 6px; height: 6px; border-radius: 50%; background: #555; }
  .dots span.on { background: #3897f0; }
  .cap { padding: 0 14px 16px; white-space: pre-wrap; line-height: 1.4; }
  .notes { width: 300px; color: #bbb; font-size: 13px; line-height: 1.5; }
  .notes h3 { color: #fff; font-size: 14px; margin-bottom: 6px; }
  .notes a { color: #8ab4ff; word-break: break-all; }
  @media (max-width: 900px) { .notes { display: none; } }
</style></head><body>
<div class="post">
  <div class="head"><img src="file://${logo}">musicnerd</div>
  <div class="track-wrap" id="wrap">
    <div class="track" id="track">${names.map((n) => `<img src="${n}" draggable="false">`).join("")}</div>
    <button class="nav prev" id="prev">‹</button><button class="nav next" id="next">›</button>
    <div class="count" id="count"></div>
  </div>
  <div class="dots" id="dots">${names.map(() => "<span></span>").join("")}</div>
  <div class="cap"><b>musicnerd</b> ${esc(story.caption)}</div>
</div>
<div class="notes" id="notes"></div>
<script>
  const slides = ${JSON.stringify(story.slides.map((s) => ({ sources: s.sources ?? [], check: s.check ?? null })))};
  const n = ${names.length}; let i = 0;
  const track = document.getElementById("track"), wrap = document.getElementById("wrap");
  const dots = [...document.getElementById("dots").children];
  function go(k) {
    i = Math.max(0, Math.min(n - 1, k));
    track.style.transform = "translateX(" + (-100 * i) + "%)";
    dots.forEach((d, j) => d.classList.toggle("on", j === i));
    document.getElementById("count").textContent = (i + 1) + "/" + n;
    document.getElementById("prev").style.visibility = i ? "visible" : "hidden";
    document.getElementById("next").style.visibility = i < n - 1 ? "visible" : "hidden";
    const s = slides[i];
    document.getElementById("notes").innerHTML = "<h3>Slide " + (i + 1) + " sources</h3>" +
      (s.sources.length ? s.sources.map((u) => '<div><a href="' + u + '" target="_blank">' + u + "</a></div>").join("") : "<div>none</div>") +
      (s.check ? '<h3 style="margin-top:14px">Check</h3><div>' + s.check + "</div>" : "");
  }
  document.getElementById("prev").onclick = () => go(i - 1);
  document.getElementById("next").onclick = () => go(i + 1);
  addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); });
  let x0 = null;
  wrap.addEventListener("pointerdown", (e) => { if (e.target.tagName !== "BUTTON") x0 = e.clientX; });
  addEventListener("pointerup", (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); });
  go(0);
</script></body></html>`;
}
