(function (root) {
  "use strict";

  function srgbToLinear(c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function labF(t) {
    return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  }

  // sRGB (0-255) to CIELAB, D65 white point
  function rgbToLab(r, g, b) {
    const R = srgbToLinear(r);
    const G = srgbToLinear(g);
    const B = srgbToLinear(b);
    const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
    const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
    const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const fx = labF(x);
    const fy = labF(y);
    const fz = labF(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function parseHex(str) {
    const m = str.trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(m)) {
      return [0, 1, 2].map((i) => parseInt(m[i] + m[i], 16));
    }
    if (/^[0-9a-f]{6}$/i.test(m)) {
      return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16));
    }
    return null;
  }

  function toHex(rgb) {
    return "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  }

  // Median cut: split the box with the widest channel range until we have n boxes.
  function medianCut(data, n, maxSamples) {
    const total = data.length / 4;
    const step = Math.max(1, Math.floor(total / (maxSamples || 200000)));
    const px = [];
    for (let i = 0; i < total; i += step) {
      const o = i * 4;
      if (data[o + 3] < 128) continue;
      px.push([data[o], data[o + 1], data[o + 2]]);
    }
    if (px.length === 0) return [[0, 0, 0]];

    function range(box) {
      let best = 0;
      let ch = 0;
      for (let c = 0; c < 3; c++) {
        let lo = 255;
        let hi = 0;
        for (const p of box) {
          if (p[c] < lo) lo = p[c];
          if (p[c] > hi) hi = p[c];
        }
        if (hi - lo > best) {
          best = hi - lo;
          ch = c;
        }
      }
      return { size: best, ch };
    }

    let boxes = [px];
    while (boxes.length < n) {
      let pick = -1;
      let pickRange = null;
      for (let i = 0; i < boxes.length; i++) {
        if (boxes[i].length < 2) continue;
        const r = range(boxes[i]);
        const score = r.size * Math.sqrt(boxes[i].length);
        if (!pickRange || score > pickRange.score) {
          pick = i;
          pickRange = { ...r, score };
        }
      }
      if (pick < 0 || pickRange.size === 0) break;
      const box = boxes[pick];
      box.sort((a, b) => a[pickRange.ch] - b[pickRange.ch]);
      // split where the value actually changes, as close to the median as possible,
      // so identical colors never end up on both sides
      const ch = pickRange.ch;
      const half = box.length >> 1;
      let mid = -1;
      for (let d = 0; d < box.length; d++) {
        const a = half + d;
        const b = half - d;
        if (a > 0 && a < box.length && box[a][ch] !== box[a - 1][ch]) { mid = a; break; }
        if (b > 0 && b < box.length && box[b][ch] !== box[b - 1][ch]) { mid = b; break; }
      }
      if (mid < 0) break;
      boxes.splice(pick, 1, box.slice(0, mid), box.slice(mid));
    }

    return boxes.map((box) => {
      const s = [0, 0, 0];
      for (const p of box) {
        s[0] += p[0];
        s[1] += p[1];
        s[2] += p[2];
      }
      return s.map((v) => v / box.length);
    });
  }

  // Map every pixel to its closest palette color, measured in Lab.
  function quantize(data, palette) {
    const labs = palette.map((c) => rgbToLab(c[0], c[1], c[2]));
    const cache = new Int16Array(32768).fill(-1);
    const total = data.length / 4;
    const labels = new Int16Array(total);

    for (let i = 0; i < total; i++) {
      const o = i * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let idx = cache[key];
      if (idx < 0) {
        const lab = rgbToLab(r, g, b);
        let best = Infinity;
        for (let k = 0; k < labs.length; k++) {
          const dl = lab[0] - labs[k][0];
          const da = lab[1] - labs[k][1];
          const db = lab[2] - labs[k][2];
          const d = dl * dl + da * da + db * db;
          if (d < best) {
            best = d;
            idx = k;
          }
        }
        cache[key] = idx;
      }
      labels[i] = idx;
    }
    return labels;
  }

  root.TracerColor = { rgbToLab, parseHex, toHex, medianCut, quantize };
})(typeof window !== "undefined" ? window : globalThis);
