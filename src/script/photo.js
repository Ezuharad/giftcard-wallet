// Taking or picking a photo of a card, for the page to read its barcode
// (page/scan.js). Big photos are shrunk first: the page only needs enough
// detail for the barcode, and the picture travels to it as text.
const MAX = 1600;   // longest side, in pixels

export const PHOTO = {
  /** @param {string} op "camera" or "library" */
  async handle(op) {
    let img;
    try { img = op === "library" ? await Photos.fromLibrary() : await Photos.fromCamera(); }
    catch (e) { return null; }   // cancelled
    if (!img) return null;
    const { width, height } = img.size;
    const k = Math.min(1, MAX / Math.max(width, height));
    if (k < 1) {
      const dc = new DrawContext();
      dc.size = new Size(Math.round(width * k), Math.round(height * k));
      dc.respectScreenScale = false;
      dc.opaque = true;
      dc.drawImageInRect(img, new Rect(0, 0, dc.size.width, dc.size.height));
      img = dc.getImage();
    }
    return Data.fromJPEG(img).toBase64String();
  },
};
