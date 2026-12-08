// Rules both sides need. No DOM, no Scriptable APIs.

export const pad = n => String(n).padStart(2, "0");
export const commas = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** "$1,234.56" (or "$1,235" with `whole`). @param {number} c cents */
export function money(c, whole, cur) {
  const neg = c < 0, a = Math.abs(c);
  const s = whole ? commas(String(Math.round(a / 100))) : commas(String(Math.floor(a / 100))) + "." + pad(a % 100);
  return (neg ? "-" : "") + cur + s;
}

/** A card's balance: what it started with plus every change. @param {import("./types").Card} card */
export const balanceOf = card => card.start + (card.log || []).reduce((t, x) => t + x.cents, 0);

/**
 * The most a card has held: its start, or more once money was added. Its bar
 * is measured against this. @param {import("./types").Card} card
 */
export function topOf(card) {
  let run = card.start, top = card.start;
  for (const x of card.log || []) { run += x.cents; top = Math.max(top, run); }
  return top;
}
/** How full a card's bar is, 0–1. @param {import("./types").Card} card */
export function barFrac(card) {
  const top = topOf(card);
  return top > 0 ? Math.max(0, Math.min(1, balanceOf(card) / top)) : 0;
}

// Barcode types the app can show and read. `bwip` is the bwip-js encoder
// (page/barcode.js), `zxing` the name @zxing/library gives it when scanned.
// "none" shows only the number (for cards paid by typing the number in).
/** @type {{ id: string, name: string, bwip?: string, zxing?: string, square?: boolean }[]} */
export const FORMATS = [
  { id: "code128", name: "Code 128", bwip: "code128", zxing: "CODE_128" },
  { id: "pdf417", name: "PDF417", bwip: "pdf417", zxing: "PDF_417" },
  { id: "qrcode", name: "QR Code", bwip: "qrcode", zxing: "QR_CODE", square: true },
  { id: "datamatrix", name: "Data Matrix", bwip: "datamatrix", zxing: "DATA_MATRIX", square: true },
  { id: "azteccode", name: "Aztec", bwip: "azteccode", zxing: "AZTEC", square: true },
  { id: "code39", name: "Code 39", bwip: "code39", zxing: "CODE_39" },
  { id: "interleaved2of5", name: "ITF", bwip: "interleaved2of5", zxing: "ITF" },
  { id: "ean13", name: "EAN-13", bwip: "ean13", zxing: "EAN_13" },
  { id: "upca", name: "UPC-A", bwip: "upca", zxing: "UPC_A" },
  { id: "none", name: "None (number only)" },
];
export const formatById = id => FORMATS.find(f => f.id === id) || FORMATS[0];
export const formatByZxing = name => FORMATS.find(f => f.zxing === name) || null;

// Card colours (CSS variables --c-<name> in page/styles.css).
export const COLORS = ["purple", "blue", "teal", "green", "mint", "yellow", "orange", "red", "pink", "indigo", "brown", "gray"];
