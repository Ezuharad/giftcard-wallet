// Drawing a card's barcode as SVG (bwip-js; only the encoders in FORMATS
// are bundled).
import { azteccode, code128, code39, datamatrix, drawingSVG, ean13, interleaved2of5, pdf417, qrcode, upca } from "bwip-js/generic";
import { formatById } from "../shared/rules.js";

const ENCODERS = { azteccode, code128, code39, datamatrix, ean13, interleaved2of5, pdf417, qrcode, upca };

/**
 * The barcode for `text`: { svg }, { error } if it can't be drawn as that
 * type (e.g. letters in an EAN-13), or null for "none" / no number.
 * @param {string} format @param {string} text
 */
export function barcodeSVG(format, text) {
  const f = formatById(format);
  text = String(text || "").trim();
  if (!f.bwip || !text) return null;
  const opts = { bcid: f.bwip, text, scale: 3, paddingwidth: 0, paddingheight: 0, includetext: false };
  if (!f.square && f.id !== "pdf417") opts.height = 16;   // millimetres, for the 1-D types
  try {
    const svg = ENCODERS[f.bwip](opts, drawingSVG());
    return { svg: svg.replace(/<svg /, `<svg class="bc ${f.square ? "sq" : f.id === "pdf417" ? "pdf" : "lin"}" preserveAspectRatio="xMidYMid meet" `) };
  } catch (e) {
    return { error: `This number can't be drawn as ${f.name}.` };
  }
}
