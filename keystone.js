(function (root) {
  "use strict";

  // Solve A x = b with Gaussian elimination (partial pivoting).
  function solve(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) {
        if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      }
      [M[c], M[piv]] = [M[piv], M[c]];
      if (Math.abs(M[c][c]) < 1e-12) return null;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r][c] / M[c][c];
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map((row, i) => row[n] / row[i]);
  }

  // Homography that maps the 4 src points onto the 4 dst points.
  function homography(src, dst) {
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i];
      const [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      b.push(v);
    }
    const h = solve(A, b);
    return h ? h.concat([1]) : null;
  }

  // CSS matrix3d for an element of size w x h whose corners
  // (top-left, top-right, bottom-right, bottom-left) go to the given points.
  function cssMatrix(w, h, corners) {
    const src = [[0, 0], [w, 0], [w, h], [0, h]];
    const H = homography(src, corners);
    if (!H) return "none";
    const [a, b, c, d, e, f, g, hh, i] = H;
    const m = [a, d, 0, g, b, e, 0, hh, 0, 0, 1, 0, c, f, 0, i];
    return "matrix3d(" + m.map((v) => +v.toFixed(10)).join(",") + ")";
  }

  function apply(H, x, y) {
    const z = H[6] * x + H[7] * y + H[8];
    return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
  }

  root.TracerKeystone = { homography, cssMatrix, apply };
})(typeof window !== "undefined" ? window : globalThis);
