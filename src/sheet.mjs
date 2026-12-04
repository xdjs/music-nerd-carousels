// Contact sheet of every image in a folder, for picking which one goes on which slide.
//   node src/sheet.mjs <image-dir> <out.png>
import { chromium } from "playwright";
import { readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(process.argv[2]);
const out = process.argv[3];
const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const tiles = files
  .map((f) => `<div><img src="file://${dir}/${f}" style="width:100%;height:340px;object-fit:contain;background:#222"><div>${f}</div></div>`)
  .join("");
const html = `<body style="margin:0;padding:6px;background:#111;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;font:16px sans-serif;color:#fff">${tiles}</body>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1500, height: 800 } });
const tmp = `${dir}/.sheet.html`;
writeFileSync(tmp, html);
await page.goto(`file://${tmp}`, { waitUntil: "load" });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
