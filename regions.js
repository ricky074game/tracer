(function (root) {
  "use strict";

  // Merge connected regions smaller than minArea into the neighbor color they touch most.
  function mergeSmallRegions(labels, w, h, minArea, passes) {
    const total = w * h;
    const seen = new Uint8Array(total);
    const queue = new Int32Array(total);
    let merged = 0;

    for (let pass = 0; pass < (passes || 2); pass++) {
      seen.fill(0);
      let changed = 0;

      for (let start = 0; start < total; start++) {
        if (seen[start]) continue;
        const lab = labels[start];
        let head = 0;
        let tail = 0;
        queue[tail++] = start;
        seen[start] = 1;
        const counts = new Map();

        while (head < tail) {
          const p = queue[head++];
          const x = p % w;
          const y = (p / w) | 0;
          const nb = [];
          if (x > 0) nb.push(p - 1);
          if (x < w - 1) nb.push(p + 1);
          if (y > 0) nb.push(p - w);
          if (y < h - 1) nb.push(p + w);
          for (const q of nb) {
            const l = labels[q];
            if (l === lab) {
              if (!seen[q]) {
                seen[q] = 1;
                queue[tail++] = q;
              }
            } else {
              counts.set(l, (counts.get(l) || 0) + 1);
            }
          }
        }

        if (tail < minArea && counts.size > 0) {
          let target = -1;
          let most = -1;
          for (const [l, c] of counts) {
            if (c > most) {
              most = c;
              target = l;
            }
          }
          for (let i = 0; i < tail; i++) labels[queue[i]] = target;
          changed++;
        }
      }

      merged += changed;
      if (changed === 0) break;
    }
    return merged;
  }

  // Pixels of the given label that touch a different label (or the image edge).
  function edgeMask(labels, w, h, only) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const l = labels[p];
        if (only !== undefined && only !== null && l !== only) continue;
        if (
          x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
          labels[p - 1] !== l || labels[p + 1] !== l ||
          labels[p - w] !== l || labels[p + w] !== l
        ) {
          out[p] = 1;
        }
      }
    }
    return out;
  }

  function thicken(mask, w, h, times) {
    let cur = mask;
    for (let t = 0; t < times; t++) {
      const next = new Uint8Array(cur);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (!cur[p]) continue;
          if (x > 0) next[p - 1] = 1;
          if (x < w - 1) next[p + 1] = 1;
          if (y > 0) next[p - w] = 1;
          if (y < h - 1) next[p + w] = 1;
        }
      }
      cur = next;
    }
    return cur;
  }

  function countLabels(labels, n) {
    const counts = new Array(n).fill(0);
    for (let i = 0; i < labels.length; i++) counts[labels[i]]++;
    return counts;
  }

  root.TracerRegions = { mergeSmallRegions, edgeMask, thicken, countLabels };
})(typeof window !== "undefined" ? window : globalThis);
