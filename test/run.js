// Run with: node test/run.js
const assert = require("assert");
require("../color.js");
require("../regions.js");
require("../keystone.js");
const { medianCut, quantize, parseHex, toHex } = globalThis.TracerColor;
const { mergeSmallRegions, edgeMask } = globalThis.TracerRegions;
const { homography, apply } = globalThis.TracerKeystone;

function image(w, h, fn) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const o = (y * w + x) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  return d;
}

// hex helpers
assert.deepStrictEqual(parseHex("#ff8000"), [255, 128, 0]);
assert.deepStrictEqual(parseHex("fff"), [255, 255, 255]);
assert.strictEqual(parseHex("nope"), null);
assert.strictEqual(toHex([255, 128, 0]), "#ff8000");

// three flat colors -> median cut finds all three
const red = [200, 30, 30], blue = [20, 40, 210], white = [250, 250, 250];
const img = image(90, 30, (x) => (x < 30 ? red : x < 60 ? blue : white));
const pal = medianCut(img, 3);
assert.strictEqual(pal.length, 3);
for (const want of [red, blue, white]) {
  assert(pal.some((p) => p.every((v, i) => Math.abs(v - want[i]) < 2)), "missing " + want);
}

// quantize puts each third in its own label
const labels = quantize(img, pal);
assert.notStrictEqual(labels[0], labels[45]);
assert.notStrictEqual(labels[45], labels[80]);

// a 2x2 speck inside a big region gets merged away
const w = 20, h = 20;
const lab = new Int16Array(w * h);
for (const [x, y] of [[9, 9], [10, 9], [9, 10], [10, 10]]) lab[y * w + x] = 1;
const merged = mergeSmallRegions(lab, w, h, 10, 2);
assert.strictEqual(merged, 1);
assert(lab.every((v) => v === 0));

// edge mask of a filled square is its border only
const sq = new Int16Array(w * h);
for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) sq[y * w + x] = 1;
const edge = edgeMask(sq, w, h, 1);
let n = 0;
for (const v of edge) n += v;
assert.strictEqual(n, 36);

// homography maps the corners where we asked
const src = [[0, 0], [100, 0], [100, 50], [0, 50]];
const dst = [[10, 5], [120, 0], [110, 70], [0, 60]];
const H = homography(src, dst);
src.forEach((p, i) => {
  const q = apply(H, p[0], p[1]);
  assert(Math.abs(q[0] - dst[i][0]) < 1e-6 && Math.abs(q[1] - dst[i][1]) < 1e-6);
});

console.log("all tests passed");
