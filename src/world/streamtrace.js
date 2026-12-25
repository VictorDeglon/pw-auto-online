// The creeks, traced from the ground itself: where the terrain's water would run (a depression-filled flow
// accumulation over the core on a 15 m grid), kept where the vegetation map has a creek corridor (riparian woodland or
// a sandy wash) or out on wild land with a big enough catchment; never through town, where Poway's creeks run in
// culverts and concrete channels, and broken where a road or a building is in the way (they pass under in a culvert).
// Run once in the page by tools/world/streams.mjs, which writes data/streams.json for src/world/streams.js.
//   const S = await traceStreams({ terrainAt, groundAt, bounds, biomeAt, BIOME, blocked })
//     -> { v, lines: [[x, z, y, w, x, z, y, w, ...] in decimetres, downstream], stats }
// biomeAt(x, z) -> biome id; blocked(x, z) -> true on a road, a building, a pad, a pool.

class Heap { // a binary min-heap of cell indices keyed by a Float32Array
  constructor(key, cap) { this.k = key; this.a = new Int32Array(cap); this.n = 0; }
  push(i) { const a = this.a, k = this.k; let j = this.n++; a[j] = i; while (j > 0) { const p = (j - 1) >> 1; if (k[a[p]] <= k[i]) break; a[j] = a[p]; j = p; } a[j] = i; }
  pop() { const a = this.a, k = this.k, top = a[0], x = a[--this.n]; let j = 0;
    for (;;) { let c = 2 * j + 1; if (c >= this.n) break; if (c + 1 < this.n && k[a[c + 1]] < k[a[c]]) c++; if (k[a[c]] >= k[x]) break; a[j] = a[c]; j = c; }
    a[j] = x; return top; }
}

export async function traceStreams(o) {
  const C = o.cell || 15, [bx0, bz0, bx1, bz1] = o.bounds, nx = Math.floor((bx1 - bx0) / C), nz = Math.floor((bz1 - bz0) / C), N = nx * nz;
  const H = new Float32Array(N), F = new Float32Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = o.terrainAt(bx0 + (i + 0.5) * C, bz0 + (j + 0.5) * C);
  // priority flood (Barnes et al. 2014): fill every pit to its spill height (plus a hair, so the flats still drain)
  const done = new Uint8Array(N), q = new Heap(F, N); F.set(H);
  for (let i = 0; i < nx; i++) for (const j of [0, nz - 1]) { const k = j * nx + i; if (!done[k]) { done[k] = 1; q.push(k); } }
  for (let j = 1; j < nz - 1; j++) for (const i of [0, nx - 1]) { const k = j * nx + i; if (!done[k]) { done[k] = 1; q.push(k); } }
  const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
  while (q.n) { const k = q.pop(), i = k % nx, j = (k / nx) | 0;
    for (let d = 0; d < 8; d++) { const a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const m = b * nx + a; if (done[m]) continue; done[m] = 1;
      F[m] = Math.max(H[m], F[k] + 1e-3); q.push(m); } }
  // D8: each cell drains to its steepest lower neighbour; accumulate from the top down
  const down = new Int32Array(N).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let best = 0, bm = -1;
    for (let d = 0; d < 8; d++) { const a = i + DI[d], b = j + DJ[d]; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const m = b * nx + a, s = (F[k] - F[m]) / (d < 4 ? 1 : 1.4142); if (s > best) { best = s; bm = m; } }
    down[k] = bm; }
  const order = new Int32Array(N); for (let k = 0; k < N; k++) order[k] = k;
  order.sort((a, b) => F[b] - F[a]);
  const acc = new Float32Array(N).fill(1);
  for (const k of order) if (down[k] >= 0) acc[down[k]] += acc[k];
  // which cells carry a creek you'd see
  const km2 = C * C / 1e6, minA = o.minArea || 0.9, wildA = o.wildArea || 2.5, B = o.BIOME;
  const corridor = new Uint8Array(N); // riparian or wash within ~two cells
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const b = o.biomeAt(bx0 + (i + 0.5) * C, bz0 + (j + 0.5) * C);
    if (b === B.riparian || b === B.wash) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const a = i + di, c = j + dj; if (a >= 0 && c >= 0 && a < nx && c < nz) corridor[c * nx + a] = 1; } }
  const wet = new Uint8Array(N);
  for (let k = 0; k < N; k++) { const A = acc[k] * km2; if (A < minA || F[k] - H[k] > 1.2) continue; // (a filled pit: a pond, not a creek)
    const x = bx0 + (k % nx + 0.5) * C, z = bz0 + (((k / nx) | 0) + 0.5) * C, b = o.biomeAt(x, z);
    if (b === B.urban || b === B.none) continue;
    if (corridor[k] || A >= wildA) wet[k] = 1; }
  // trace: from every head (a wet cell no wet cell drains into) down to where it joins one already traced
  const hasUp = new Uint8Array(N); for (let k = 0; k < N; k++) if (wet[k] && down[k] >= 0 && wet[down[k]]) hasUp[down[k]] = 1;
  const seen = new Uint8Array(N), paths = [];
  const heads = []; for (let k = 0; k < N; k++) if (wet[k] && !hasUp[k]) heads.push(k);
  heads.sort((a, b) => acc[b] - acc[a]);
  for (const h of heads) { const P = []; let k = h;
    while (k >= 0 && wet[k]) { P.push(k); if (seen[k]) break; seen[k] = 1; k = down[k]; }
    if (P.length >= 4) paths.push(P); }
  // each path in metres: on the channel's lowest line (the thalweg, sought across it), smoothed, resampled every 6 m;
  // broken where it would run over a road or under a building
  const lines = []; let total = 0;
  const thalweg = (x, z, tx, tz) => { let bx = x, bzz = z, by = o.groundAt(x, z); for (let s = -12; s <= 12; s += 2) { if (!s) continue; const px = x - tz * s, pz = z + tx * s, y = o.groundAt(px, pz) + Math.abs(s) * 0.01; if (y < by) { by = y; bx = px; bzz = pz; } } return [bx, bzz]; };
  for (const P of paths) {
    let pts = P.map(k => [bx0 + (k % nx + 0.5) * C, bz0 + (((k / nx) | 0) + 0.5) * C, acc[k] * km2]);
    for (let it = 0; it < 3; it++) pts = pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4, p[2]]);
    // resample
    const R = []; let next = 0, at = 0; // (at: the distance along the path at pts[i]; next: where the next sample goes)
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (next <= at + L) { const t = L ? (next - at) / L : 0; R.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); next += 6; }
      at += L; }
    if (at - (next - 6) > 2) R.push(pts[pts.length - 1].slice());
    // onto the thalweg, then smooth again (the search is noisy)
    for (let i = 0; i < R.length; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [x, z] = thalweg(R[i][0], R[i][1], (b[0] - a[0]) / L, (b[1] - a[1]) / L); R[i] = [x, z, R[i][2]]; }
    for (let it = 0; it < 2; it++) for (let i = 1; i < R.length - 1; i++) { R[i][0] = (R[i - 1][0] + 2 * R[i][0] + R[i + 1][0]) / 4; R[i][1] = (R[i - 1][1] + 2 * R[i][1] + R[i + 1][1]) / 4; }
    // the water's level: just over the ground across the channel's width (the terrain's valleys are V-shaped at its
    // grid; a level on the lowest line alone shows as a thread), smoothed along it
    const Y = R.map(([x, z, A], i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
      const hw = Math.min(4.5, 0.9 + 1.1 * Math.sqrt(A)) * 0.45; return Math.max(o.groundAt(x, z), o.groundAt(x - tz * hw, z + tx * hw), o.groundAt(x + tz * hw, z - tx * hw)) + 0.03; });
    const Ys = Y.map((y, i) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < Y.length) { s += Y[j]; n++; } } return Math.max(y, s / n); });
    let cur = [];
    const flush = () => { if (cur.length >= 6) { lines.push(cur.flat().map(v => Math.round(v * 10))); total += (cur.length - 1) * 6; } cur = []; };
    R.forEach(([x, z, A], i) => { if (o.blocked(x, z)) { flush(); return; } cur.push([x, z, Ys[i], Math.min(4.5, 0.9 + 1.1 * Math.sqrt(A))]); });
    flush();
  }
  return { v: 1, cell: C, lines, stats: { cells: N, wet: wet.reduce((a, b) => a + b, 0), heads: heads.length, paths: paths.length, lines: lines.length, km: Math.round(total / 100) / 10 } };
}
