// The mapped pools ([x, z, w, d, rot]: centre, size along rot and across it) sometimes come twice: the same pool
// traced twice a little apart, or a spa traced over the pool it spills into. Drawn as they are, two basins cut
// through each other (two copings, a wall of water standing in the middle). Keep the bigger of any two that
// overlap by more than a sliver.
//   dedupePools(pools) -> the pools to draw (same arrays, same order), and how many were dropped (.dropped)
export function dedupePools(pools, sliver = 0.05) {
  const n = pools.length, G = 32, grid = new Map(), keep = new Uint8Array(n).fill(1);
  const corners = p => { const c = Math.cos(p[4]), s = Math.sin(p[4]), w = Math.max(0, p[2] / 2 - sliver), d = Math.max(0, p[3] / 2 - sliver), out = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(p[0] + a * w * c - b * d * s, p[1] + a * w * s + b * d * c); return out; };
  const C = pools.map(corners), R = pools.map(p => Math.hypot(p[2], p[3]) / 2);
  pools.forEach((p, i) => { const k = Math.floor(p[0] / G) * 100003 + Math.floor(p[1] / G); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); });
  // biggest first, so the one kept is the one that wins against every pool it cuts through
  const order = [...pools.keys()].sort((a, b) => pools[b][2] * pools[b][3] - pools[a][2] * pools[a][3] || a - b);
  for (const i of order) {
    if (!keep[i]) continue; const p = pools[i], gi = Math.floor(p[0] / G), gj = Math.floor(p[1] / G);
    const span = Math.ceil((R[i] + 30) / G); // (no mapped pool is more than 30 m across)
    for (let u = gi - span; u <= gi + span; u++) for (let v = gj - span; v <= gj + span; v++) for (const j of grid.get(u * 100003 + v) || []) {
      if (j === i || !keep[j] || pools[j][2] * pools[j][3] > p[2] * p[3] || (pools[j][2] * pools[j][3] === p[2] * p[3] && j < i)) continue;
      if (Math.hypot(pools[j][0] - p[0], pools[j][1] - p[1]) > R[i] + R[j]) continue;
      if (sat(C[i], C[j])) keep[j] = 0;
    }
  }
  const out = pools.filter((p, i) => keep[i]); out.dropped = n - out.length; return out;
}
// do two convex quads ([x, z] x4, flat) overlap (separating axis test)
function sat(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, nx = -(P[j * 2 + 1] - P[i * 2 + 1]), nz = P[j * 2] - P[i * 2]; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < 4; k++) { const da = A[k * 2] * nx + A[k * 2 + 1] * nz, db = B[k * 2] * nx + B[k * 2 + 1] * nz; a0 = Math.min(a0, da); a1 = Math.max(a1, da); b0 = Math.min(b0, db); b1 = Math.max(b1, db); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
