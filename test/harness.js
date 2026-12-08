// Runs the real Scriptable script outside of iOS.
//
// Scriptable's APIs (FileManager, WebView, Keychain, Photos, Request, …) are
// replaced with stand-ins, and the app's web page runs in headless Chromium
// via Playwright. Messages between the page and the script go through the
// same evaluateJavaScript bridge the app uses on the phone, so saves,
// Keychain writes and photos are exercised for real.

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { FIXED_NOW } = require("./fixtures");
const { bundle, SCRIPT_ENTRY } = require("../scripts/build");

// The app as the tests run it: bundled fresh from src/ (with comments), or a
// built copy such as dist/Goucher.js.
const SCRIPT_PATH = SCRIPT_ENTRY;
const DIST_PATH = path.join(__dirname, "..", "dist", "Goucher.js");
let fresh = null;
const readScript = script => script === SCRIPT_PATH ? (fresh = fresh || bundle().code) : fs.readFileSync(script, "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Screen sizes in points: iPhone 13 mini (the owner's phone) and a standard one.
const SCREENS = { mini: { width: 375, height: 812 }, standard: { width: 390, height: 844 } };

function launchBrowser() {
  // Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
  return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
}

// Install Scriptable stand-ins as globals. Returns the shared state they use.
//   release: what Software Update downloads ({ status, code }, or null = no internet)
//   photo:   what the camera / library hands back ({ b64, width, height }, or null = cancelled)
const SCRIPT_FILE = "/docs/Goucher.js";
function installScriptable({ data, keychain = {}, release = null, photo = null }) {
  const ctx = {
    saved: null,              // last data.json written by the script
    keychain: { ...keychain },
    html: null,               // page HTML handed to WebView.loadHTML
    page: null,               // Playwright page the WebView forwards to
    copied: [],
    photo,
    photosAsked: [],          // "camera" / "library", in order
    files: { [SCRIPT_FILE]: "// the script as installed" },
    release,
  };
  const raw = JSON.stringify(data);
  globalThis.FileManager = {
    iCloud() {
      return {
        documentsDirectory: () => "/docs",
        joinPath: (a, b) => a + "/" + b,
        fileExists: p => (p.endsWith("data.json") && data != null) || p.endsWith("/Goucher") || p in ctx.files,
        createDirectory() {},
        isFileStoredIniCloud: () => false,
        downloadFileFromiCloud: async () => {},
        readString: p => p in ctx.files ? ctx.files[p] : raw,
        writeString(p, s) { if (p.endsWith("/data.json")) ctx.saved = JSON.parse(s); else ctx.files[p] = s; },
      };
    },
    local() { return this.iCloud(); },
  };
  globalThis.Keychain = {
    contains: k => k in ctx.keychain,
    get: k => { if (!(k in ctx.keychain)) throw new Error("No such key"); return ctx.keychain[k]; },
    set: (k, v) => { ctx.keychain[k] = v; },
    remove: k => { delete ctx.keychain[k]; },
  };
  globalThis.Request = class {
    constructor(url) { this.url = url; }
    async loadString() {
      if (!this.url.startsWith("https://github.com/")) throw new Error("unexpected request " + this.url);
      if (!ctx.release) throw new Error("The Internet connection appears to be offline.");
      this.response = { statusCode: ctx.release.status || 200 };
      return ctx.release.code;
    }
  };
  const pick = kind => async () => {
    ctx.photosAsked.push(kind);
    if (!ctx.photo) throw new Error("cancelled");
    return { size: { width: ctx.photo.width, height: ctx.photo.height }, b64: ctx.photo.b64 };
  };
  globalThis.Photos = { fromCamera: pick("camera"), fromLibrary: pick("library") };
  // Shrinking hands back the same picture (the page reads it at any size).
  globalThis.DrawContext = class {
    drawImageInRect(img) { this.img = img; }
    getImage() { return { size: this.size, b64: this.img.b64 }; }
  };
  globalThis.Size = class { constructor(w, h) { this.width = w; this.height = h; } };
  globalThis.Rect = class { constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } };
  globalThis.Data = { fromJPEG: img => ({ toBase64String: () => img.b64 }) };
  globalThis.Pasteboard = { copy: text => { ctx.copied.push(text); } };
  // Short waits are sped up; long ones (the "is the page still there?" checks) run in real time.
  globalThis.Timer = { schedule: (ms, repeat, fn) => setTimeout(fn, ms >= 1000 ? ms : Math.min(ms, 20)) };
  globalThis.Script = { name: () => "Goucher", complete() {} };
  globalThis.WebView = class {
    async loadHTML(h) { ctx.html = h; }
    present() { return new Promise(() => {}); }   // stays open for the whole test
    async evaluateJavaScript(js, useCallback) {
      while (!ctx.page && !ctx.closed) await sleep(10);
      if (ctx.closed) throw new Error("web view closed");   // ends the script's message loop
      if (useCallback) return ctx.page.evaluate(() => new Promise(r => { window.completion = r; __wait(); }));
      return ctx.page.evaluate(js);
    }
  };
  return ctx;
}

// Start the app and open its page in Chromium.
// Returns { page, ctx, errors, toasts, lastToast, saved, sheet, close }.
async function openApp(browser, { data, screen = SCREENS.mini, colorScheme = "light", keychain, release, photo, script = SCRIPT_PATH } = {}) {
  const ctx = installScriptable({ data, keychain, release, photo });
  new AsyncFunction(readScript(script))().catch(e => ctx.scriptError = e);
  while (!ctx.html) await sleep(5);

  const page = await browser.newPage({ viewport: screen, deviceScaleFactor: 2, hasTouch: true, colorScheme });
  await page.clock.install({ time: FIXED_NOW });
  const errors = [], toasts = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.exposeFunction("__toast", m => toasts.push(m));
  await page.setContent(ctx.html);
  await page.evaluate(() => {
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (n.classList && n.classList.contains("toast")) __toast(n.textContent);
    }))).observe(document.body, { childList: true });
  });
  ctx.page = page;          // starts the bridge
  await sleep(150);
  return {
    page, ctx, errors, toasts,
    lastToast: () => toasts[toasts.length - 1],
    // Wait for pending saves to reach the script, then return saved data.
    saved: async () => { await sleep(150); return ctx.saved; },
    sheet: () => page.locator(".layer:not(.closing)").last(),
    close: () => { ctx.closed = true; return page.close(); },
  };
}

module.exports = { SCRIPT_FILE, SCRIPT_PATH, DIST_PATH, readScript, SCREENS, launchBrowser, openApp, sleep };
