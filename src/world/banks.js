// The graded banks beside the roads, kept as they are drawn (index.html: apron, and the ground inside a corner), so what you stand on is the
// very triangle you see. A formula answered before (roadsurface.js apronAt): between a road and a lane five metres lower a hand's width to the
// side is a metre up or down, and feet hung in the air or sank. The formula still answers where nothing is drawn yet.
// A chunk's banks come with it and go with it: keep() for a chunk's list, add(rows) as each is drawn, drop() when the chunk goes.
const CELL = 8, key = (x, z) => (Math.floor(x / CELL) + 32768) * 65536 + Math.floor(z / CELL) + 32768;
export function createBanks() {
  const cells = new Map(); // a square -> [strip, row, strip, row ...]
  const over = (s, f) => { const { v, K, n } = s; for (let i = 0; i < n - 1; i++) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = i * K * 3, e = q + K * 6; q < e; q += 3) { if (v[q] < x0) x0 = v[q]; if (v[q] > x1) x1 = v[q]; if (v[q + 2] < z0) z0 = v[q + 2]; if (v[q + 2] > z1) z1 = v[q + 2]; }
    for (let x = Math.floor(x0 / CELL) * CELL; x <= x1; x += CELL) for (let z = Math.floor(z0 / CELL) * CELL; z <= z1; z += CELL) f(key(x, z), i); } };
  const tri = (v, a, b, c, x, z) => { const ax = v[a], az = v[a + 2], ux = v[b] - ax, uz = v[b + 2] - az, wx = v[c] - ax, wz = v[c + 2] - az, d = ux * wz - wx * uz; if (Math.abs(d) < 1e-6) return -1e9; // (on edge from above)
    const px = x - ax, pz = z - az, p = (px * wz - wx * pz) / d, q = (ux * pz - px * uz) / d; return p < -1e-4 || q < -1e-4 || p + q > 1.0001 ? -1e9 : v[a + 1] + (v[b + 1] - v[a + 1]) * p + (v[c + 1] - v[a + 1]) * q; };
  return {
    keep() { const L = []; return { list: L, add(rows) { // rows across the bank, each as many points [x, y, z] as the next
      const n = rows.length, K = n ? rows[0].length : 0; if (n < 2 || K < 2) return; const v = new Float32Array(n * K * 3); let o = 0; for (const r of rows) for (const p of r) { v[o++] = p[0]; v[o++] = p[1]; v[o++] = p[2]; }
      const s = { v, K, n }; L.push(s); over(s, (k, i) => { const c = cells.get(k); if (c) c.push(s, i); else cells.set(k, [s, i]); }); } }; },
    drop(kept) { if (kept) for (const s of kept.list) over(s, k => { const c = cells.get(k); if (!c) return; let o = 0; for (let e = 0; e < c.length; e += 2) if (c[e] !== s) { c[o++] = c[e]; c[o++] = c[e + 1]; } c.length = o; if (!o) cells.delete(k); }); },
    at(x, z) { const c = cells.get(key(x, z)); if (!c) return null; let y = -1e9; // the highest bank here, null where none is drawn
      for (let e = 0; e < c.length; e += 2) { const { v, K } = c[e]; for (let a = c[e + 1] * K * 3, k = 0; k < K - 1; k++, a += 3) { const b = a + K * 3; y = Math.max(y, tri(v, a, b, b + 3, x, z), tri(v, a, b + 3, a + 3, x, z)); } } return y > -1e8 ? y : null; },
    get size() { let n = 0; for (const c of cells.values()) n += c.length / 2; return n; } };
}
