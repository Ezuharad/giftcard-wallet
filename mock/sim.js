// The mock: runs the real app script (bundled fresh from src/) in this
// browser with stand-ins for Scriptable's APIs. The app's page goes in an
// iframe the size of an iPhone 13 mini. The pretend camera hands the app
// an image from this computer, or a sample barcode.
import { makeSample } from "./sample-data.js";

const $ = s => document.querySelector(s);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const PARAMS = ["FileManager", "Keychain", "Request", "Photos", "DrawContext", "Data", "Size", "Rect", "Pasteboard", "Timer", "Script", "WebView", "console"];
const SAFE = { top: 47, bottom: 34, left: 0, right: 0 };
const DOCS = "/iCloud/Scriptable", DATA = DOCS + "/Goucher/data.json";

const store = {
  get files() { return JSON.parse(localStorage.getItem("goucher.files") || "{}"); },
  set files(v) { localStorage.setItem("goucher.files", JSON.stringify(v)); show(); },
  get keychain() { return JSON.parse(localStorage.getItem("goucher.keychain") || "{}"); },
  set keychain(v) { localStorage.setItem("goucher.keychain", JSON.stringify(v)); show(); },
  get scheme() { return localStorage.getItem("goucher.scheme") || "light"; },
  set scheme(v) { localStorage.setItem("goucher.scheme", v); },
};
function show() {
  const d = store.files[DATA];
  $("#dataView").textContent = d ? JSON.stringify(JSON.parse(d), null, 1) : "(none yet)";
  $("#keyView").textContent = JSON.stringify(store.keychain, null, 1);
}
function log(msg, kind = "") {
  const el = document.createElement("div"); el.className = kind; el.textContent = new Date().toLocaleTimeString() + "  " + msg;
  $("#log").prepend(el);
}
function showError(msg) { $("#errors").hidden = false; $("#errors").textContent = msg; console.error(msg); }

// ------------------------------------------------------------------ pretend camera
function camera(kind) {
  return new Promise(resolve => {
    const cam = $("#camera");
    $("#camTitle").textContent = kind === "library" ? "Photo library" : "Camera";
    cam.hidden = false;
    const done = v => { cam.hidden = true; $("#camFile").value = ""; resolve(v); };
    $("#camCancel").onclick = () => done(null);
    $("#camSample").onclick = async () => done(await toImage(await (await fetch("/sample-barcode.png")).blob()));
    $("#camFile").onchange = async e => { const f = e.target.files[0]; done(f ? await toImage(f) : null); };
  });
}
// An "Image" for the script: its size and a JPEG of it.
async function toImage(blob) {
  const bmp = await createImageBitmap(blob);
  const cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0);
  return { size: { width: bmp.width, height: bmp.height }, canvas: cv };
}

// ------------------------------------------------------------------ Scriptable stand-ins
function makeEnv(s) {
  const fm = {
    documentsDirectory: () => DOCS,
    joinPath: (a, b) => a.replace(/\/$/, "") + "/" + b,
    fileExists: p => p in store.files || Object.keys(store.files).some(k => k.startsWith(p + "/")) || p.endsWith("/Goucher"),
    createDirectory() {},
    isFileStoredIniCloud: () => false,
    downloadFileFromiCloud: async () => {},
    readString: p => store.files[p] ?? (p.endsWith("/Goucher.js") ? s.code : null),
    writeString: (p, v) => { const f = store.files; f[p] = v; store.files = f; if (p === DATA) log("saved data.json"); else log("wrote " + p); },
  };
  return {
    FileManager: { iCloud: () => fm, local: () => fm },
    Keychain: {
      contains: k => k in store.keychain,
      get: k => { const c = store.keychain; if (!(k in c)) throw new Error(`No item with key "${k}"`); return c[k]; },
      set: (k, v) => { const c = store.keychain; c[k] = String(v); store.keychain = c; log("Keychain: set " + k); },
      remove: k => { const c = store.keychain; delete c[k]; store.keychain = c; log("Keychain: removed " + k); },
    },
    // Software Update: a pretend newer release (this same script, one build higher).
    Request: class {
      constructor(url) { this.url = url; }
      async loadString() {
        await new Promise(r => setTimeout(r, 400));
        this.response = { statusCode: 200 };
        log("GitHub → a pretend newer release");
        return s.code.replace(/^(\/\/ Goucher )(\d+)\.(\d+)\.(\d+)( · build )(\d+|\?)/m, (m, a, x, y, z, b, n) => `${a}${x}.${y}.${+z + 1}${b}${(+n || 0) + 1}`);
      }
    },
    Photos: {
      fromCamera: async () => { const i = await camera("camera"); if (!i) throw new Error("cancelled"); log(`camera: ${i.size.width}×${i.size.height}`); return i; },
      fromLibrary: async () => { const i = await camera("library"); if (!i) throw new Error("cancelled"); log(`library: ${i.size.width}×${i.size.height}`); return i; },
    },
    DrawContext: class {
      drawImageInRect(img) { this.img = img; }
      getImage() {
        const cv = document.createElement("canvas"); cv.width = this.size.width; cv.height = this.size.height;
        cv.getContext("2d").drawImage(this.img.canvas, 0, 0, cv.width, cv.height);
        return { size: { ...this.size }, canvas: cv };
      }
    },
    Data: { fromJPEG: img => ({ toBase64String: () => img.canvas.toDataURL("image/jpeg", 0.9).split(",")[1] }) },
    Size: class { constructor(w, h) { this.width = w; this.height = h; } },
    Rect: class { constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } },
    Pasteboard: { copy: t => { navigator.clipboard?.writeText(t).catch(() => {}); log("copied: " + t); } },
    Timer: { schedule: (ms, rep, fn) => { const h = rep ? setInterval(fn, ms) : setTimeout(fn, ms); return { invalidate: () => clearTimeout(h) }; } },
    Script: { name: () => "Goucher", complete() {} },
    console: { log: (...a) => log("script: " + a.join(" ")), error: (...a) => log("script: " + a.join(" "), "err") },
    WebView: class {
      async loadHTML(html) {
        if (s.ended) throw new Error("web view closed");
        const dark = store.scheme === "dark";
        html = html.replace(/prefers-color-scheme\s*:\s*dark/g, dark ? "min-width:0px" : "max-width:0px")
          .replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(?:,[^)]*)?\)/g, (m, side) => SAFE[side] + "px")
          .replace("<head>", `<head><script>addEventListener("error",e=>parent.__pageError(e.error&&e.error.stack||e.message));addEventListener("unhandledrejection",e=>parent.__pageError(String(e.reason&&e.reason.stack||e.reason)))<\/script>`);
        const f = document.createElement("iframe");
        if (s.frame) s.frame.remove();
        s.frame = f;
        const loaded = new Promise(r => f.addEventListener("load", r, { once: true }));
        f.srcdoc = html;
        $("#screen").prepend(f);
        await loaded;
        s.win = f.contentWindow;
      }
      present() { return new Promise(r => { s.closeResolve = r; }); }
      async evaluateJavaScript(js, useCallback) {
        if (s.ended || !s.win) throw new Error("web view closed");
        if (!useCallback) return s.win.eval(js);
        return new Promise((resolve, reject) => { s.reject = reject; s.win.completion = resolve; s.win.eval(js); });
      }
    },
  };
}
window.__pageError = m => showError("Error in the app's page:\n" + m);

// ------------------------------------------------------------------ running
let session = null;
async function start() {
  stop();
  const s = session = { ended: false };
  $("#closed").hidden = true; $("#errors").hidden = true;
  const res = await fetch("/app.js");
  s.code = await res.text();
  if (!res.ok) { showError("The build failed:\n" + s.code); return; }
  const env = makeEnv(s);
  new AsyncFunction(...PARAMS, s.code)(...PARAMS.map(k => env[k]))
    .then(() => { if (session === s) stop(); })
    .catch(e => { if (!s.ended) showError("Script error:\n" + (e && e.stack || e)); });
}
function stop() {
  if (!session) return;
  const s = session; session = null; s.ended = true;
  if (s.closeResolve) s.closeResolve();
  if (s.reject) s.reject(new Error("web view closed"));
  if (s.frame) s.frame.remove();
  $("#closed").hidden = false;
}

$("#run").onclick = start;
$("#restart").onclick = start;
$("#stop").onclick = stop;
$("#sample").onclick = () => { const { data, keychain } = makeSample(); store.files = { [DATA]: JSON.stringify(data) }; store.keychain = keychain; start(); };
$("#empty").onclick = () => { store.files = {}; store.keychain = {}; start(); };
document.querySelectorAll("[name=scheme]").forEach(r => { r.checked = r.value === store.scheme; r.onchange = () => { store.scheme = r.value; start(); }; });
new EventSource("/events").onmessage = e => { if (e.data === "mock") location.reload(); else if (session) start(); };
show();
if (!store.files[DATA]) $("#sample").click(); else start();
