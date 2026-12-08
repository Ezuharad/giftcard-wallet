// Writes dist/Goucher.js: the one file Scriptable needs.
//
//   npm run build        (npm test runs it first)
//
// The source is ES modules in src/, bundled with esbuild in two parts:
//
//   1. The page (src/page/main.js and what it imports, including the barcode
//      libraries): the app inside the web view, as one self-running script.
//   2. The Scriptable side (src/script/main.js and what it imports), with the
//      page's code put in as the text __PAGE_JS__ (script/page.js puts it in
//      the HTML) and src/page/styles.css as text.
//
// src/shared/ is imported by both. Scriptable's icon line goes at the top.
//
// The build stamp (__BUILD__, shown under the version in Settings) is made
// here, never by hand: "12 · 3f9a2c1" is the build number (commits that
// changed the app's code, plus one while there are uncommitted changes, so
// it's the number the next commit will have) and the first 7 characters of
// a hash of dist/ without its stamp. VERSION (src/script/config.js) is the
// Goucher version, changed by hand. Both go on the file's second line,
// "// Goucher 1.0.0 · build 12 · 3f9a2c1", which Software Update
// (src/script/update.js) reads from a downloaded release.
//
// For dist/ the page is minified (it carries two barcode libraries, so this
// keeps the file to a size that downloads quickly) and comments are taken
// out of the Scriptable side; the tests and the mock use bundle() with
// comments and source maps. test/dist.test.js checks both behave the same.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const esbuild = require("esbuild");
const { strip } = require("./strip-comments");

const ROOT = path.join(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const PAGE_ENTRY = path.join(SRC_DIR, "page", "main.js");
const SCRIPT_ENTRY = path.join(SRC_DIR, "script", "main.js");
const OUT = path.join(ROOT, "dist", "Goucher.js");
const ICON_LINE = "// icon-color: deep-purple; icon-glyph: gift;";

// Safari 15 / iOS 15 and later: newer syntax is rewritten or refused.
const COMMON = { bundle: true, write: false, target: ["safari15"], charset: "utf8", legalComments: "none", logLevel: "silent", absWorkingDir: ROOT };

function run(options, sourcemap) {
  let r;
  try { r = esbuild.buildSync({ ...COMMON, ...options, sourcemap: sourcemap ? "external" : false, metafile: true }); }
  catch (e) { throw new Error(esbuild.formatMessagesSync(e.errors || [], { kind: "error", color: false }).join("\n") || e.message); }
  const js = r.outputFiles.find(f => f.path.endsWith(".js")), map = r.outputFiles.find(f => f.path.endsWith(".map"));
  return { code: js.text, map: map ? JSON.parse(map.text) : null, inputs: Object.keys(r.metafile.inputs) };
}

// What the build stamp's number counts: commits that changed these.
const CODE_PATHS = ["src", "scripts", "package-lock.json"];

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}
function buildNumber() {
  try {
    const n = Number(git("rev-list", "--count", "HEAD", "--", ...CODE_PATHS));
    return n + (git("status", "--porcelain", "--", ...CODE_PATHS) ? 1 : 0);
  } catch (e) {
    // A repository with no commits yet: this is build 1.
    try { git("rev-parse", "--git-dir"); return 1; } catch (e2) { return "?"; }   // not a git checkout
  }
}
// "12 · 3f9a2c1" (see the top of this file).
function buildStamp() {
  const code = compile({ comments: false, stamp: "" }).code;
  return `${buildNumber()} · ${crypto.createHash("sha256").update(code).digest("hex").slice(0, 7)}`;
}

// { code, map, inputs, stamp, page: { code, map, inputs } }. `inputs` are
// the files used (relative to the project); maps only with
// { sourcemap: true }, and comments are left out with { comments: false }.
function bundle({ sourcemap = false, comments = true } = {}) {
  const stamp = buildStamp();
  return { ...compile({ sourcemap, comments, stamp }), stamp };
}

// The Goucher version, from src/script/config.js.
function appVersion() {
  const m = fs.readFileSync(path.join(SRC_DIR, "script", "config.js"), "utf8").match(/export const VERSION = "(\d+\.\d+\.\d+)";/);
  if (!m) throw new Error('src/script/config.js needs a line like: export const VERSION = "1.2.3";');
  return m[1];
}

function compile({ sourcemap = false, comments = true, stamp }) {
  const page = run({ entryPoints: [PAGE_ENTRY], format: "iife", outfile: "page.js", minify: !comments }, sourcemap);
  // The page's code goes inside a <script> element.
  page.code = page.code.replace(/<\/(script)/gi, "<\\/$1");
  const script = run({
    entryPoints: [SCRIPT_ENTRY], format: "esm", outfile: "script.js", loader: { ".css": "text" },
    define: { __PAGE_JS__: JSON.stringify(page.code), __BUILD__: JSON.stringify(stamp) }, banner: { js: `${ICON_LINE}\n// Goucher ${appVersion()} · build ${stamp}` },
  }, sourcemap);
  if (!comments) script.code = strip(script.code);
  return { ...script, page };
}

// What goes in dist/.
function build() {
  return bundle({ comments: false }).code;
}

if (require.main === module) {
  let out;
  try { out = build(); }
  catch (e) { console.error(e.message); process.exit(1); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, out);
  console.log(`dist/Goucher.js: ${(out.length / 1024).toFixed(0)} KB, build ${buildStamp()}`);
}

module.exports = { bundle, build, buildStamp, SRC_DIR, PAGE_ENTRY, SCRIPT_ENTRY, OUT };
