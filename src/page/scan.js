// Reading a barcode from a photo of a card (taken or picked on the
// Scriptable side, script/photo.js) with @zxing/library. The photo is tried
// at a few sizes and turned sideways, since a card photographed upright
// often has its barcode running across or down it.
import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from "@zxing/library";
import { FORMATS, formatByZxing } from "../shared/rules.js";

function reader() {
  const r = new MultiFormatReader(), hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS.filter(f => f.zxing).map(f => BarcodeFormat[f.zxing]));
  hints.set(DecodeHintType.TRY_HARDER, true);
  r.setHints(hints);
  return r;
}

const loadImage = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("The photo couldn't be opened."));
  img.src = src;
});

// The image drawn `long` pixels on its longest side (turned a quarter if
// `turn`), as grey levels.
function luminances(img, long, turn) {
  const k = Math.min(1, long / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const cv = document.createElement("canvas");
  cv.width = turn ? h : w; cv.height = turn ? w : h;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (turn) { g.translate(h, 0); g.rotate(Math.PI / 2); }
  g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, cv.width, cv.height).data, lum = new Uint8ClampedArray(cv.width * cv.height);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
  return { lum, w: cv.width, h: cv.height };
}

/**
 * The first barcode found in a JPEG (base64), or null.
 * @param {string} b64
 * @returns {Promise<{ text: string, format: string } | null>} format: a FORMATS id
 */
export async function readBarcode(b64) {
  const img = await loadImage("data:image/jpeg;base64," + b64);
  const r = reader(), biggest = Math.max(img.naturalWidth, img.naturalHeight);
  const sizes = [...new Set([1600, 1000, 640].map(s => Math.min(s, biggest)))];
  for (const long of sizes) {
    for (const turn of [false, true]) {
      // Let the page draw (a spinner) between attempts.
      await new Promise(res => setTimeout(res, 0));
      const { lum, w, h } = luminances(img, long, turn);
      try {
        const res = r.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, w, h))));
        const f = formatByZxing(BarcodeFormat[res.getBarcodeFormat()]);
        if (f) return { text: res.getText(), format: f.id };
      } catch (e) { /* not found at this size: try the next */ }
      finally { r.reset(); }
    }
  }
  return null;
}
