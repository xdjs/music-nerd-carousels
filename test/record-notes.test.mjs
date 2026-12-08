import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import { chromium } from "playwright";
import { validateRecordNotes, loadRecordNotes } from "../src/record-notes/spec.mjs";
import { review, bundleText } from "../src/record-notes/templates.mjs";

const url = new URL("../examples/record-notes/sample.json", import.meta.url);
const original = JSON.parse(await readFile(url, "utf8"));
const fixture = () => structuredClone(original);

test("strictly separates Record Notes from the existing artist profiles", () => {
  assert.equal(validateRecordNotes(fixture()).slides.length, 3);
  const full = fixture();
  full.slides[2].imageTreatment = "full-bleed";
  assert.throws(() => validateRecordNotes(full), /support needs one image/);
  full.slides[2].images = full.slides[0].images;
  assert.equal(validateRecordNotes(full).slides[2].imageTreatment, "full-bleed");
  const contrast = fixture(); contrast.slides[0].bleedFade = "strong";
  assert.equal(validateRecordNotes(contrast).slides[0].bleedFade, "strong");
  contrast.slides[1].bleedFade = "strong";
  assert.throws(() => validateRecordNotes(contrast), /on a bleed slide/);
  assert.throws(() => validateRecordNotes({ artist: "Artist", slides: [] }), /format record-notes/);
  const d = fixture(); d.slides[2].layout = "type";
  assert.throws(() => validateRecordNotes(d), /last slide must use support/);
  d.slides[2].layout = "support"; d.slides[0].layout = "support";
  assert.throws(() => validateRecordNotes(d), /only the last slide/);
});

test("enforces traceable image rights and blocks rights-pending publish bundles", () => {
  const d = fixture(); d.slides[0].images[0].rights = "pending";
  const result = validateRecordNotes(d);
  assert.equal(result.pending.length, 1);
  assert.match(bundleText(result)["Sources and rights.txt"], /PRIVATE REVIEW ONLY/);
  assert.throws(() => validateRecordNotes(d, { publishPack: true }), /unresolved media rights/);
  d.slides[0].images[0].rights = "private";
  assert.throws(() => validateRecordNotes(d), /rights/);
});

test("requires bona fide support URLs, a check date and real handle syntax", () => {
  const d = fixture(); d.support.url = "javascript:alert(1)";
  assert.throws(() => validateRecordNotes(d), /HTTPS/);
  d.support.url = fixture().support.url; d.support.checkedOn = "2026-02-31";
  assert.throws(() => validateRecordNotes(d), /YYYY-MM-DD/);
  d.support.checkedOn = fixture().support.checkedOn; d.tags = ["Jamie Reddington"];
  assert.throws(() => validateRecordNotes(d), /handles/);
});

test("escapes review content and does not expose image file paths", () => {
  const d = fixture(); d.caption = "</pre><script>alert(1)</script>";
  const html = review(validateRecordNotes(d), ["01.png", "02.png", "03.png"]);
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(!html.includes("original-test-art.svg"));
  assert.match(html, /scroll-snap-type:x mandatory/);
});

test("supports an opt-in official video without loading an iframe on arrival", () => {
  const d=fixture();d.slides[0].previewVideo={youtubeId:"mzu5kHKFkqs",title:"Boiler Room Lagos",credit:"Boiler Room",start:20};
  const deck=validateRecordNotes(d);const html=review(deck,["01.png","02.png","03.png"]);
  assert.match(html,/data-video-url="https:\/\/www.youtube-nocookie.com\/embed\/mzu5kHKFkqs\?start=20&amp;autoplay=1&amp;playsinline=1"/);
  assert.ok(!html.includes("<iframe"));
  assert.match(bundleText(deck)["Sources and rights.txt"],/not permission to repost/);
  d.slides[0].previewVideo.youtubeId="https://bad.example";assert.throws(()=>validateRecordNotes(d),/previewVideo/);
});

test("other hosts keep their original link and export requires cleared audio and video", () => {
  const d=fixture(), names=["01.png","02.png","03.png"];
  d.slides[0].previewVideo={watchUrl:"https://www.instagram.com/reel/example/",title:"Dance clip",credit:"Original dancer"};
  let deck=validateRecordNotes(d);
  assert.match(review(deck,names),/class="video-toggle" href="https:\/\/www.instagram.com\/reel\/example\/"/);
  assert.throws(()=>validateRecordNotes(d,{publishPack:true}),/source-only/);
  d.slides[0].previewVideo={file:"assets/test.mp4",source:"https://example.org/clip",title:"Clip",credit:"Artist",rights:"pending",rightsNote:"Need permission for soundtrack",overlay:"Look at the percussionist"};
  assert.ok(validateRecordNotes(d).pending.some(x=>x.endsWith(".previewVideo")));
  assert.throws(()=>validateRecordNotes(d,{publishPack:true}),/unresolved media rights/);
  d.slides[0].previewVideo.rights="owned";
  d.slides[0].previewVideo.file="../outside.mp4";
  assert.throws(()=>validateRecordNotes(d),/under the deck directory/);
  d.slides[0].previewVideo.file="assets/test.mp4";
  assert.equal(validateRecordNotes(d,{publishPack:true}).slides[0].previewVideo.kind,"local");
});

test("blocks directory escapes including symlinks", async () => {
  const d = fixture(); d.slides[0].images[0].file = "../outside.png";
  assert.throws(() => validateRecordNotes(d), /under the deck directory/);
  const dir = await mkdtemp(join(tmpdir(), "mn-record-notes-test-"));
  try {
    await mkdir(join(dir, "deck"));
    await writeFile(join(dir, "art.svg"), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    await symlink(join(dir, "art.svg"), join(dir, "deck", "original-test-art.svg"));
    await writeFile(join(dir, "deck", "input.json"), JSON.stringify(fixture()));
    await assert.rejects(loadRecordNotes(join(dir, "deck", "input.json")), /symlink escapes/);
  } finally { await rm(dir, { force: true, recursive: true }); }
});

test("renders full-size images and verifies mobile viewer navigation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mn-record-notes-test-"));
  const out = join(dir, "review");
  let browser;
  try {
    const cmd = fileURLToPath(new URL("../src/record-notes/render.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [cmd, fileURLToPath(url), "--out", out], { encoding: "utf8", timeout: 90000 });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
    for (const name of ["01.png", "02.png", "03.png"]) {
      const p = await readFile(join(out, name));
      assert.equal(p.readUInt32BE(16), 1080);
      assert.equal(p.readUInt32BE(20), 1350);
    }
    for (const name of ["index.html", "sheet.png", "Caption and tags.txt", "Alt text.txt", "Sources and rights.txt"]) {
      assert.ok((await readFile(join(out, name))).length > 0);
    }
    try { browser = await chromium.launch({ channel: "chrome" }); } catch { browser = await chromium.launch(); }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
    await page.goto(pathToFileURL(join(out, "index.html")).href);
    assert.equal(await page.locator("#count").innerText(), "1 / 3");
    await page.getByRole("button", {name: "Next"}).click();
    await page.waitForFunction(() => document.querySelector("#count").textContent === "2 / 3");
    await page.locator(".rail").press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("#count").textContent === "3 / 3");
    assert.ok(await page.getByRole("button", {name:"Next"}).isDisabled());
    const support = page.getByRole("link", {name: "Example support destination", exact:true});
    await page.getByText("Draft caption", {exact:true}).click();
    assert.equal(await support.count(), 1);
    assert.equal(await support.getAttribute("href"), "https://example.com/");
    await support.focus();
    assert.equal(await support.evaluate(el => el === document.activeElement), true);
    await page.goto(pathToFileURL(join(out, "index.html")).href + "?slide=2");
    await page.waitForFunction(() => document.querySelector("#count").textContent === "2 / 3");
  } finally {
    try { await browser?.close(); }
    finally { await rm(dir, { force:true, recursive:true }); }
  }
});
