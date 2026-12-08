// The store map in the Cards tab's summary: one rectangle per store, its
// area in proportion to the money on that store's cards. Laid out as a
// squarified treemap (Bruls, Huizing & van Wijk), which keeps the
// rectangles as close to square as it can, so small ones stay tappable.

/**
 * Rectangles for `values` (largest first, all > 0) filling a W × H box.
 * @param {number[]} values
 * @returns {{ x: number, y: number, w: number, h: number }[]} in the same order
 */
export function squarify(values, W, H) {
  const total = values.reduce((a, b) => a + b, 0);
  const items = values.map((v, i) => ({ i, a: (v / total) * W * H }));
  /** @type {{ x: number, y: number, w: number, h: number }[]} */
  const out = [];
  let x = 0, y = 0, w = W, h = H;
  // The worst (most stretched) aspect ratio in a row laid along `side`.
  const worst = (row, side) => {
    const s = row.reduce((t, r) => t + r.a, 0);
    return Math.max(...row.map(r => Math.max((side * side * r.a) / (s * s), (s * s) / (side * side * r.a))));
  };
  // Lay a row along the shorter side of what's left, then shrink the box.
  const place = row => {
    const s = row.reduce((t, r) => t + r.a, 0);
    if (w >= h) {
      const cw = s / h; let yy = y;
      row.forEach(r => { const rh = r.a / cw; out[r.i] = { x, y: yy, w: cw, h: rh }; yy += rh; });
      x += cw; w -= cw;
    } else {
      const rh = s / w; let xx = x;
      row.forEach(r => { const rw = r.a / rh; out[r.i] = { x: xx, y, w: rw, h: rh }; xx += rw; });
      y += rh; h -= rh;
    }
  };
  let row = [];
  for (const it of items) {
    const side = Math.min(w, h);
    if (!row.length || worst([...row, it], side) <= worst(row, side)) row.push(it);
    else { place(row); row = [it]; }
  }
  if (row.length) place(row);
  return out;
}
