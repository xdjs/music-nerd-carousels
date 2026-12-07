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
  assert.throws(() => validateRecordNotes(d, { publishPack: true }), /unresolved image rights/);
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
    assert.equal(await page.getByRole("link", {name: "Example support destination"}).first().getAttribute("href"), "https://example.com/");
    await page.goto(pathToFileURL(join(out, "index.html")).href + "?slide=2");
    await page.waitForFunction(() => document.querySelector("#count").textContent === "2 / 3");
  } finally {
    try { await browser?.close(); }
    finally { await rm(dir, { force:true, recursive:true }); }
  }
});
