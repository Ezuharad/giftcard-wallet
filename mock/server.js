// Dev server for the interactive mock.
//
//   npm run mock            → http://localhost:4173
//   PORT=5000 npm run mock
//
// Serves the mock page (mock/*) and the real app script (src/ bundled, as for
// dist/ but with comments and source maps), and tells open pages to reload
// when either changes. Listens on this computer only.

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MOCK_DIR = __dirname;
const SCRIPTS_DIR = path.join(ROOT, "scripts");
// The build script, loaded fresh each time so edits to scripts/ take effect
// without restarting this server.
function freshBuild() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(SCRIPTS_DIR + path.sep)) delete require.cache[k];
  return require("../scripts/build");
}
const SRC_DIR = path.join(ROOT, "src");
const PORT = process.env.PORT ? Number(process.env.PORT) : 4173;   // 0 = any free port

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const clients = new Set();

function send(res, status, body, type = "text/plain") {
  res.writeHead(status, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = decodeURIComponent(url.pathname);

  if (p === "/events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write("retry: 1000\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  // The script, and source maps for pointing errors at files in src/. A
  // build error (with its file and line) comes back as status 500.
  if (p === "/app.js" || p === "/app-maps.json") {
    let b;
    try { b = freshBuild().bundle({ sourcemap: true }); } catch (e) { return send(res, 500, e.message); }
    return p === "/app.js" ? send(res, 200, b.code, TYPES[".js"])
      : send(res, 200, JSON.stringify({ script: b.map, page: b.page.map }), TYPES[".json"]);
  }

  // A sample barcode photo for the pretend camera.
  if (p === "/sample-barcode.png") {
    const bwipjs = require("bwip-js");
    return bwipjs.toBuffer({ bcid: "code128", text: "6006491299990001", scale: 4, height: 18, paddingwidth: 40, paddingheight: 40, backgroundcolor: "FFFFFF" })
      .then(buf => { res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-store" }); res.end(buf); })
      .catch(e => send(res, 500, String(e)));
  }

  // Files directly inside mock/ only.
  const name = p === "/" ? "index.html" : p.replace(/^\/mock\//, "");
  if (name.includes("/") || name.includes("\\") || name.startsWith(".") || name === "server.js") return send(res, 404, "Not found");
  const file = path.join(MOCK_DIR, name);
  fs.readFile(file, (e, buf) => {
    if (e) return send(res, 404, "Not found");
    res.writeHead(200, { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" });
    res.end(buf);
  });
});

// Tell pages what changed: "script" (restart the app, keep the page) or
// "mock" (reload the whole mock page). Editors often write a file in several
// steps, so changes are gathered for a moment first.
let pending = null, timer = null;
function changed(kind) {
  pending = pending === "mock" ? "mock" : kind;
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const c of clients) c.write(`data: ${pending}\n\n`);
    console.log(new Date().toLocaleTimeString(), pending === "script" ? "app script changed, restarting app" : "mock changed, reloading page");
    pending = null;
  }, 150);
}
fs.watch(SRC_DIR, { recursive: true }, (ev, f) => { if (f && !path.basename(f).startsWith(".")) changed("script"); });
fs.watch(SCRIPTS_DIR, (ev, f) => { if (f && f.endsWith(".js")) changed("script"); });
fs.watch(MOCK_DIR, (ev, f) => { if (f && f !== "server.js" && !f.startsWith(".")) changed("mock"); });
setInterval(() => { for (const c of clients) c.write(": ping\n\n"); }, 25000);

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Goucher mock: http://localhost:${server.address().port}`);
  console.log("Edits to files in src/ restart the app in the page. Ctrl+C to stop.");
});
