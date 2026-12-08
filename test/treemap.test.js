// The store map's layout (src/page/treemap.js), without a browser.
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("treemap: areas in proportion, filling the box, no overlaps, nothing too thin", async () => {
  const { squarify } = await import("../src/page/treemap.js");
  for (const values of [[10000, 5325, 1925, 1200], [5000], [3000, 3000, 3000], [90000, 500, 400, 300, 200, 100], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]) {
    const W = 311, H = 132, total = values.reduce((a, b) => a + b, 0);
    const r = squarify(values, W, H);
    assert.equal(r.length, values.length);
    r.forEach((q, i) => {
      assert.ok(Math.abs(q.w * q.h - (values[i] / total) * W * H) < 0.01, `area ${i}`);
      assert.ok(q.x >= -1e-9 && q.y >= -1e-9 && q.x + q.w <= W + 1e-6 && q.y + q.h <= H + 1e-6, `inside ${i}`);
      r.forEach((o, j) => {
        if (j <= i) return;
        const ox = Math.min(q.x + q.w, o.x + o.w) - Math.max(q.x, o.x), oy = Math.min(q.y + q.h, o.y + o.h) - Math.max(q.y, o.y);
        assert.ok(ox < 1e-6 || oy < 1e-6, `${i} and ${j} overlap`);
      });
    });
    if (values.length === 4) r.forEach(q => assert.ok(Math.max(q.w / q.h, q.h / q.w) < 4, "not a sliver"));
  }
});
