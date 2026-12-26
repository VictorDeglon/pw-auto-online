// The drive of a house that stands well back from its street. A yard's own drive (yards.js) runs straight out from the garage
// and gives up after thirty metres; on a big lot that left a slab in the brush. From its end this finds the way a grader would
// take: round houses, pools, lots and steep ground, then square onto the nearest street or private lane.
//   longDrive(Q, env) -> { quads: [[a, b, c, d], ...] (four corners each, laid end to end), pts, x, z, dx, dz (where it lands, and which way), road } | null
//   Q: the short drive's four corners, the far edge last two; env: { blocked(x, z, margin), roadAt(x, z) -> { x, z (on its middle), half, road, main } | null,
//      onRoad(x, z), ground(x, z) }
const STEP = 2, REACH = 76, WIDE = 3.3, STEEP = 0.34; // metres; metres; the drive's width; the most it climbs

export function longDrive(Q, env) {
  const [q0, q1, q2, q3] = Q, sx = (q2[0] + q3[0]) / 2, sz = (q2[1] + q3[1]) / 2, bx = (q0[0] + q1[0]) / 2, bz = (q0[1] + q1[1]) / 2, L0 = Math.hypot(sx - bx, sz - bz); if (L0 < 1) return null;
  const ox = (sx - bx) / L0, oz = (sz - bz) / L0, N = Math.ceil(REACH / STEP), W = N * 2 + 1, at = (i, j) => [sx + (i - N) * STEP, sz + (j - N) * STEP];
  const cost = new Float32Array(W * W).fill(Infinity), from = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W), H = new Float32Array(W * W).fill(NaN), free = new Int8Array(W * W);
  const h = k => { if (H[k] !== H[k]) { const [x, z] = at(k % W, k / W | 0); H[k] = env.ground(x, z); } return H[k]; };
  const isFree = k => { if (!free[k]) { const [x, z] = at(k % W, k / W | 0), near = Math.hypot(x - sx, z - sz) < 4; free[k] = env.blocked(x, z, near ? 1.7 : 2.6) ? -1 : near ? 2 : env.blocked(x, z, 5) ? 1 : 2; } return free[k]; };
  // the queue: a binary heap of [cost, cell]
  const heap = []; const push = (c, k) => { let i = heap.length; heap.push([c, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
  const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; const t = heap[c]; heap[c] = heap[i]; heap[i] = t; i = c; } } return r; };
  const s = N * W + N; cost[s] = 0; push(0, s); let end = -1, land = null;
  while (heap.length) { const [c, k] = pop(); if (done[k]) continue; done[k] = 1; const i = k % W, j = k / W | 0, [x, z] = at(i, j);
    if (k !== s) { const r = env.roadAt(x, z); // near enough to a street to turn square onto it?
      if (r) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), gap = d - r.half; if (gap > 1.2 && gap < 6.5) { let ok = true; for (let t = 1; t < gap && ok; t += 1) ok = !env.blocked(x + dx / d * t, z + dz / d * t, 1.9); if (ok && Math.abs(env.ground(x + dx / d * gap, z + dz / d * gap) - h(k)) < gap * STEEP + 0.25) { end = k; land = { x: x + dx / d * gap, z: z + dz / d * gap, dx: dx / d, dz: dz / d, road: r.road }; break; } } } }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= W) continue; const n = v * W + u; if (done[n]) continue; const l = Math.hypot(a, b) * STEP;
      if (k === s && (a * ox + b * oz) / Math.hypot(a, b) < 0.55) continue; // straight out of the garage first
      const f = isFree(n); if (f < 0 || env.onRoad(...at(u, v))) continue; const g = Math.abs(h(n) - h(k)) / l; if (g > STEEP) continue;
      let turn = 0; if (from[k] >= 0) { const p = from[k], pa = i - p % W, pb = j - (p / W | 0), cs = (pa * a + pb * b) / Math.hypot(pa, pb) / Math.hypot(a, b); if (cs < 0.6) turn = cs < 0 ? 40 : 4; else if (cs < 0.99) turn = 0.8; }
      const w = c + l * (1 + 9 * Math.max(0, g - 0.1) + (f === 1 ? 1.4 : 0)) + turn; if (w < cost[n]) { cost[n] = w; from[n] = k; push(w, n); } } }
  if (end < 0) return null;
  let P = []; for (let k = end; k >= 0; k = from[k]) P.push(at(k % W, k / W | 0)); P.reverse();
  // pull the string: drop every corner the straight line can do without
  const line = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 1.5); let y = env.ground(a[0], a[1]); for (let i = 1; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n, g = env.ground(x, z); if (Math.abs(g - y) / (d / n) > STEEP || env.blocked(x, z, Math.hypot(x - sx, z - sz) < 4 ? 1.7 : 2.6) || env.onRoad(x, z)) return false; y = g; } return true; };
  const S = [P[0]]; for (let i = 0; i < P.length - 1;) { let j = Math.min(P.length - 1, i + 14); while (j > i + 1 && !line(P[i], P[j])) j--; S.push(P[j]); i = j; }
  // straight for its first metres and its last; the corners between cut round
  const lead = [sx + ox * 1.6, sz + oz * 1.6]; P = [[sx, sz], lead, ...S.slice(1), [land.x, land.z]];
  for (let r = 0; r < 3; r++) { const o = [P[0], P[1]]; for (let i = 1; i < P.length - 2; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.min(0.25, 3.5 / Math.max(l, 0.1)); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], [b[0] - (b[0] - a[0]) * f, b[1] - (b[1] - a[1]) * f]); } o.push(P[P.length - 2], P[P.length - 1]); P = o.filter((p, i) => !i || Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > 0.05); }
  const pts = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 2)); for (let k = 1; k <= n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  // its two edges: as wide as the slab at the garage, narrowing to a lane, and flaring a little where it lands
  const w0 = Math.hypot(q2[0] - q3[0], q2[1] - q3[1]), n = pts.length, along = [0]; for (let i = 1; i < n; i++) along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const T = along[n - 1], ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, sd = Math.sign((q3[0] - q2[0]) * -oz + (q3[1] - q2[1]) * ox) || 1, E = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; if (!i) { tx = ox; tz = oz; } if (i === n - 1) { tx = land.dx; tz = land.dz; }
    const w = (WIDE + (w0 - WIDE) * (1 - ease(along[i] / 6)) + 1.0 * (1 - ease((T - along[i]) / 3))) / 2; E.push([[pts[i][0] + tz * w * sd, pts[i][1] - tx * w * sd], [pts[i][0] - tz * w * sd, pts[i][1] + tx * w * sd]]); }
  if (n > 1) { E[0] = Math.hypot(E[0][0][0] - q2[0], E[0][0][1] - q2[1]) < Math.hypot(E[0][1][0] - q2[0], E[0][1][1] - q2[1]) ? [q2, q3] : [q3, q2]; }
  const quads = []; for (let i = 0; i + 1 < n; i++) quads.push([E[i][0], E[i][1], E[i + 1][1], E[i + 1][0]]);
  return { quads, pts, along, half: WIDE / 2 + 0.5, ...land };
}
