// How dim it is inside a plant's crown: the sky each corner of a scanned plant can see through its own leaves, worked
// out once as the model loads and multiplied into its vertex colours. The leaf area goes on a grid; from each corner a
// few rays walk out through it, each dimmed by the leaves it passes. The plants grown in code shade themselves already
// (src/nature/proctrees.js); without it the scanned palms' crowns were one flat green, bright right down to the heart.
//   crownAO(geo, { min, dense })   geo: non-indexed, with a colour attribute. ~10 ms for 12,000 corners.
const DIRS = (() => { const o = []; for (let i = 0; i < 14; i++) { const y = 1 - (i + 0.5) / 14 * 1.35, h = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; o.push([Math.cos(a) * h, y, Math.sin(a) * h, 0.4 + 0.6 * Math.max(0, y)]); } return o; })(); // the sky above and a little below the horizon, the zenith counting most
export function crownAO(geo, { min = 0.34, dense = 1 } = {}) {
  const P = geo.attributes.position, C = geo.attributes.color; if (!C || geo.index) return geo;
  const n = P.count, a = P.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = a[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const size = [0, 1, 2].map(k => Math.max(1e-3, hi[k] - lo[k])), vx = Math.max(Math.max(size[0], size[2]) / 22, size[1] / 60), N = size.map(s => Math.ceil(s / vx) + 1), G = new Float32Array(N[0] * N[1] * N[2]);
  const at = (x, y, z) => { const i = (x - lo[0]) / vx | 0, j = (y - lo[1]) / vx | 0, k = (z - lo[2]) / vx | 0; return i < 0 || j < 0 || k < 0 || i >= N[0] || j >= N[1] || k >= N[2] ? -1 : (j * N[2] + k) * N[0] + i; };
  for (let t = 0; t < n; t += 3) { // each triangle's area where its middle is (they're leaf-sized)
    const o = t * 3, ux = a[o + 3] - a[o], uy = a[o + 4] - a[o + 1], uz = a[o + 5] - a[o + 2], wx = a[o + 6] - a[o], wy = a[o + 7] - a[o + 1], wz = a[o + 8] - a[o + 2];
    const A = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2, g = at((a[o] + a[o + 3] + a[o + 6]) / 3, (a[o + 1] + a[o + 4] + a[o + 7]) / 3, (a[o + 2] + a[o + 5] + a[o + 8]) / 3); if (g >= 0) G[g] += A; }
  const kA = 0.5 * dense / (vx * vx); for (let i = 0; i < G.length; i++) G[i] = Math.min(1.4, G[i] * kA); // a leaf at a random slant hides half its area
  const W = DIRS.reduce((s, d) => s + d[3], 0), memo = new Float32Array(G.length).fill(-1);
  const seen = (x, y, z) => { let s = 0; for (const d of DIRS) { let t = 0, q = vx * 1.6; for (let k = 0; k < 26 && t < 5; k++, q += vx) { const g = at(x + d[0] * q, y + d[1] * q, z + d[2] * q); if (g < 0) { if (k > 1) break; continue; } t += G[g]; } s += Math.exp(-t) * d[3]; } return s / W; };
  for (let j = 0; j < N[1]; j++) for (let k = 0; k < N[2]; k++) for (let i = 0; i < N[0]; i++) { const g = (j * N[2] + k) * N[0] + i; if (G[g] > 0) memo[g] = seen(lo[0] + (i + 0.5) * vx, lo[1] + (j + 0.5) * vx, lo[2] + (k + 0.5) * vx); } // once a cell, then blended between cells
  const val = (i, j, k) => { i = Math.max(0, Math.min(N[0] - 1, i)); j = Math.max(0, Math.min(N[1] - 1, j)); k = Math.max(0, Math.min(N[2] - 1, k)); return memo[(j * N[2] + k) * N[0] + i]; };
  for (let i = 0; i < n; i++) {
    const x = (a[i * 3] - lo[0]) / vx - 0.5, y = (a[i * 3 + 1] - lo[1]) / vx - 0.5, z = (a[i * 3 + 2] - lo[2]) / vx - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z); let s = 0, w = 0;
    for (let q = 0; q < 8; q++) { const dx = q & 1, dy = q >> 1 & 1, dz = q >> 2, v = val(x0 + dx, y0 + dy, z0 + dz); if (v < 0) continue; const f = Math.abs(1 - dx - (x - x0)) * Math.abs(1 - dy - (y - y0)) * Math.abs(1 - dz - (z - z0)); s += v * f; w += f; }
    const m = min + (1 - min) * Math.pow(w > 1e-4 ? Math.min(1, s / w * 1.12) : 1, 0.85); C.setXYZ(i, C.getX(i) * m, C.getY(i) * m, C.getZ(i) * m); }
  C.needsUpdate = true; return geo;
}
