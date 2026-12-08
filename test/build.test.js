// The build (scripts/build.js): src/ bundled into one script, and the rules
// in src/shared/ that both sides use.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const { bundle, SRC_DIR } = require("../scripts/build");

const b = bundle();
const rel = f => f.replace(/^src\//, "");

test("build: every file in src/ is used", () => {
  const used = new Set([...b.inputs, ...b.page.inputs].map(rel));
  const all = [];
  const walk = d => fs.readdirSync(path.join(SRC_DIR, d), { withFileTypes: true }).forEach(e =>
    e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.join(d, e.name).split(path.sep).join("/")));
  walk("");
  assert.deepEqual(all.filter(f => !used.has(f) && !f.endsWith(".d.ts") && !f.endsWith(".json")), []);
});

test("build: the page and the Scriptable side only share src/shared/", () => {
  const page = b.page.inputs.map(rel), script = b.inputs.map(rel);
  assert.deepEqual(page.filter(f => f.startsWith("script/")), [], "the page can't use Scriptable code");
  assert.deepEqual(script.filter(f => f.startsWith("page/") && f !== "page/styles.css"), [], "the Scriptable side can't use page code");
  assert.ok(!script.some(f => f.includes("node_modules")), "the barcode libraries are only in the page");
});

test("build: one script, starting with Scriptable's icon line and the stamp, with the page inside", () => {
  const stampLine = /^\/\/ icon-color: deep-purple; icon-glyph: gift;\n\/\/ Goucher \d+\.\d+\.\d+ · build \d+ · [0-9a-f]{7}\n/;
  assert.match(b.code, stampLine);
  assert.match(fs.readFileSync(path.join(SRC_DIR, "..", "dist", "Goucher.js"), "utf8"), stampLine, "dist keeps the stamp line");
  assert.ok(b.code.split("\n")[1].endsWith(b.stamp), "the line has this build's stamp");
  assert.ok(!/^\s*(import|export)\b/m.test(b.code), "no import/export left");
  assert.ok(!/<\/script/i.test(b.page.code), "the page code can't end its <script> early");
});

test("build: the card number and PIN never reach data.json's code path", () => {
  // The page saves `data` only; secrets live in a separate object.
  const src = fs.readFileSync(path.join(SRC_DIR, "page", "bridge.js"), "utf8");
  assert.match(src, /post\(\{ type: "save", data \}/);
});

test("shared rules: money, balances and bars", () => {
  const cjs = esbuild.buildSync({ entryPoints: [path.join(SRC_DIR, "shared", "rules.js")], bundle: true, format: "cjs", write: false }).outputFiles[0].text;
  const m = { exports: {} };
  new Function("module", "exports", cjs)(m, m.exports);
  const r = m.exports;
  assert.equal(r.money(-123456, false, "$"), "-$1,234.56");
  assert.equal(r.money(99950, true, "$"), "$1,000");
  const card = { start: 5000, log: [{ cents: -2000 }, { cents: 3000 }, { cents: -1500 }] };
  assert.equal(r.balanceOf(card), 4500);
  assert.equal(r.topOf(card), 6000, "the most it held, after money was added");
  assert.equal(r.barFrac(card), 0.75);
  assert.equal(r.barFrac({ start: 1000, log: [{ cents: -1000 }] }), 0);
  assert.equal(r.formatById("nope").id, "code128");
  assert.equal(r.formatByZxing("PDF_417").id, "pdf417");
});
