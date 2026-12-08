// The interactive mock: npm run mock → http://localhost:4173
// (PORT=5000 npm run mock for another port).
//
// The mock itself is shared with the other Scriptable apps and lives next
// to this project, in ../scriptable-mock; mock/plugin.js says what's
// particular to Goucher. This adds the camera's sample photos.
const path = require("path");
const fs = require("fs");

const SHARED = path.join(__dirname, "..", "..", "scriptable-mock", "server.js");
if (!fs.existsSync(SHARED)) {
  console.error("The mock needs the shared scriptable-mock folder next to this project:\n  " + path.dirname(SHARED));
  process.exit(1);
}

// Photos of made-up gift cards: a barcode on white with some margin, like
// a card photographed close up.
const bwipjs = require("bwip-js");
const SAMPLES = {
  code128: { bcid: "code128", text: "6006491299990001", scale: 4, height: 18 },
  pdf417: { bcid: "pdf417", text: "77001234567890123", scale: 3 },
  qrcode: { bcid: "qrcode", text: "HC-5531-0042", scale: 6 },
  blank: null,
};
const photo = name => (req, res) => {
  const spec = SAMPLES[name];
  const make = spec ? bwipjs.toBuffer({ ...spec, paddingwidth: 40, paddingheight: 40, backgroundcolor: "FFFFFF" })
    // No barcode: a plain white picture.
    : bwipjs.toBuffer({ bcid: "code128", text: " ", scale: 1, height: 1, paddingwidth: 150, paddingheight: 80, backgroundcolor: "FFFFFF", barcolor: "FFFFFF" });
  make.then(buf => { res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-store" }); res.end(buf); })
    .catch(e => { res.writeHead(500); res.end(String(e)); });
};

require(SHARED).start({
  appRoot: path.join(__dirname, ".."),
  routes: Object.fromEntries(Object.keys(SAMPLES).map(n => [`/sample/${n}.png`, photo(n)])),
});
