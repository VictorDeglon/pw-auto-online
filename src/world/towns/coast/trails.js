// The trails down the Torrey Pines bluffs, as ground: where they run (trailline.js), how each cuts into the slope it crosses, what a foot lands on, what stays clear of them. Their look: trailmesh.js.
//   T.shape(x, z, y, dem) -> y      the land with the trails cut in (bluff.js L.land); y: without them, dem: the height data
//   T.at(x, z, y) -> y              the same with every single step, for feet        T.near(x, z, r) -> { t, i, d, h, side } or null      the nearest place on a trail: which, how many metres up it, how far to its middle, its height
//   T.under(x, z, m), T.keep(x, z, r), T.ours(points)      as floors.js
import { TRAILS } from './trailline.js';
import { FLAT, flatRock } from './flatrock.js';
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const h2 = (x, y) => { let n = Math.imul(x | 0, 1597334677) ^ Math.imul(y | 0, 3812015801 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
export const lump = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const REACH = 24, G = 8, cells = new Map(), key = (i, j) => i * 65536 + j;
// ---- each trail unpacked: X, Z, H and metres S along it; its steps: E, the edges, [metres, what it is made of, the flight]
export const LINES = TRAILS.map((t, id) => { const n = t.P.length / 3, X = new Float64Array(n), Z = new Float64Array(n), H = new Float64Array(n), S = new Float64Array(n); for (let i = 0; i < n; i++) { X[i] = t.P[i * 3]; Z[i] = t.P[i * 3 + 1]; H[i] = t.P[i * 3 + 2]; S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) : 0; }
  const L = { ...t, id: t.id, n: id, N: n, X, Z, H, S, len: S[n - 1], E: [] };
  L.point = s => { s = Math.max(0, Math.min(L.len, s)); let a = 0, b = n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (S[c] <= s) a = c; else b = c; } const u = (s - S[a]) / (S[b] - S[a] || 1), p = Math.max(0, a - 1), q = Math.min(n - 1, b + 1), dx = (X[b] - X[p]) * (1 - u) + (X[q] - X[a]) * u, dz = (Z[b] - Z[p]) * (1 - u) + (Z[q] - Z[a]) * u, l = Math.hypot(dx, dz) || 1; return { s, x: mix(X[a], X[b], u), z: mix(Z[a], Z[b], u), h: mix(H[a], H[b], u), ux: dx / l, uz: dz / l, g: (H[b] - H[a]) / (S[b] - S[a] || 1) }; };
  for (const [a, b, k, m] of t.F) for (let i = 0; i <= k; i++) L.E.push([mix(S[a], S[b], i / k), i < k ? m : null, a]);
  // where a path without a flight on the map is steep, feet and volunteers have made steps of it: uneven ones
  if (t.rough) { let s = 4, on = false, k = 0; const ropes = t.rope || [1e9, 0]; while (s < L.len - 2) { const p = L.point(s + 0.5), steep = p.g > 0.27 && !(s > ropes[0] && s < ropes[1]); if (steep) { L.E.push([s, t.rough, -1]); on = true; s += Math.max(0.34, Math.min(1.5, (0.17 + 0.17 * h2(k++, 7 + id)) / p.g)); } else { if (on) L.E.push([s, null, -1]); on = false; s += 0.7; } } }
  L.E.sort((a, b) => a[0] - b[0]);
  // metres up -> the height of the step there; ramp: how much of a riser is a slope (feet do not like a wall)
  L.step = (s, ramp = 0.004) => { const E = L.E, y = L.point(s).h; if (!E.length || s < E[0][0] || s >= E.at(-1)[0]) return y; let a = 0, b = E.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (E[c][0] <= s) a = c; else b = c; } if (!E[a][1]) return y; const top = L.point(E[b][0]).h, was = L.point(E[a][0]).h, u = (s - E[a][0]) / (E[b][0] - E[a][0]), wear = 0.12 * (1 - u); return mix(was, top - (top - was) * wear, Math.min(1, (s - E[a][0]) / ramp)); };
  // 0..1: how much of a slot canyon, or of a gully the water has cut, it runs in
  const run = (r, s) => r ? sm(r[0] - 5, r[0] + 5, s) * (1 - sm(r[1] - 5, r[1] + 5, s)) : 0; L.tight = s => Math.max(run(t.slot, s), run(t.ravine, s) * 0.62); L.inSlot = s => run(t.slot, s);
  L.wide = s => t.w * (0.86 + 0.3 * lump(s / 2.7, id * 9 + 3)) * (1 - 0.12 * L.inSlot(s));
  for (let i = 0; i < n; i++) { const r = REACH + G; for (let a = Math.floor((X[i] - r) / G); a <= Math.floor((X[i] + r) / G); a++) for (let b = Math.floor((Z[i] - r) / G); b <= Math.floor((Z[i] + r) / G); b++) { const k = key(a, b); let c = cells.get(k); if (!c) cells.set(k, c = []); const q = c.at(-1); if (q && q[0] === id && q[2] === i - 1) q[2] = i; else c.push([id, i, i]); } }
  return L; });
const LEG = Array.from({ length: 12 }, () => ({ t: null, i: 0, d: 0, h: 0, side: 0 })); let nl = 0;
// every pass of a trail within r: the nearest place on each (a switchback passes twice)
function legs(x, z, r) { nl = 0; const c = cells.get(key(Math.floor(x / G), Math.floor(z / G))); if (!c) return 0; for (const [id, i0, i1] of c) { const L = LINES[id], { X, Z, H, S } = L; let was = 1e18, now = (X[i0] - x) ** 2 + (Z[i0] - z) ** 2; for (let i = i0; i <= i1; i++) { const next = i < i1 ? (X[i + 1] - x) ** 2 + (Z[i + 1] - z) ** 2 : 1e18; if (now <= was && now < next && nl < 12) { let bd = 1e18, bi = 0, bu = 0, sd = 0; for (let a = Math.max(0, i - 1); a <= Math.min(L.N - 2, i); a++) { const dx = X[a + 1] - X[a], dz = Z[a + 1] - Z[a], u = Math.max(0, Math.min(1, ((x - X[a]) * dx + (z - Z[a]) * dz) / (dx * dx + dz * dz))), px = x - X[a] - dx * u, pz = z - Z[a] - dz * u, d = px * px + pz * pz; if (d < bd) { bd = d; bi = a; bu = u; sd = dx * pz - dz * px; } } const d = Math.sqrt(bd); if (d < r) { const s = mix(S[bi], S[bi + 1], bu), p = nl ? LEG[nl - 1] : null; if (p && p.t === L && s - p.i < 4) { if (d < p.d) { p.i = s; p.d = d; p.h = mix(H[bi], H[bi + 1], bu); p.side = Math.sign(sd); } } else { const q = LEG[nl++]; q.t = L; q.i = s; q.d = d; q.h = mix(H[bi], H[bi + 1], bu); q.side = Math.sign(sd); } } } was = now; now = next; } } return nl; }
const best = () => { let b = LEG[0]; for (let i = 1; i < nl; i++) if (LEG[i].d < b.d) b = LEG[i]; return b; };
// the lowest any trail lies within r of here (a triangle that size must not lie over it); null: none there
export const lowest = (x, z, r) => { const c = cells.get(key(Math.floor(x / G), Math.floor(z / G))); if (!c) return null; let y = 1e9; for (const [id, i0, i1] of c) { const { X, Z, H } = LINES[id]; for (let i = i0; i <= i1; i++) if (H[i] < y && (X[i] - x) ** 2 + (Z[i] - z) ** 2 < r * r) y = H[i]; } return y < 1e9 ? y : null; };
// is there a trail's own strip of rock here (trailmesh.js)? Past its ends there is none
export const onStrip = (x, z, r = 8) => { if (!legs(x, z, r)) return false; const b = best(); return b.i > 0.4 && b.i < b.t.len - 0.4; };
export const near = (x, z, r = REACH) => legs(x, z, r) ? { ...best() } : null;
// the bank over the path, e metres from its edge: a cut slope with a crumbled foot; in a slot a wall, that opens out over your head
const cut = (e, q, x, z) => { const k = 0.8 + 0.4 * lump(x / 2.3, z / 2.3), a = e < 0.3 ? e * 0.55 : 0.165 + (e - 0.3) * 1.35 * k; if (q <= 0) return a; const b = e < 0.75 ? e * 7.4 : 5.55 + (e - 0.75) * 1.5 * k; return mix(a, b, q); };
// and the slope under it: a trodden shoulder, then down as steep as the rock stands
const fill = (e, x, z) => e < 0.4 ? e * 0.12 : 0.05 + (e - 0.4) * (e < 1.3 ? 0.8 : 1.0) * (0.8 + 0.4 * lump(x / 3.1 + 9, z / 3.1)) + Math.max(0, e - 1.3) * 1.5;
// what the weather has made of the banks: hard beds that stand out as steps, soft ones gone back between them, runnels, lumps. By the place and the height alone, so two passes of a trail and the cliff behind them have the same
const rough = (x, z, y) => { const b = y + z * 0.009 + x * 0.014 + (lump(x / 5.3 + 40, z / 5.3) - 0.5) * 0.9, h = 0.62, k = Math.floor(b / h), f = b / h - k, hard = sm(0.3, 0.62, lump(k * 3.7 + 5, (x + z) / 11)); return h * (sm(0.3, 0.78, f) - f) * hard * 0.95 + (lump(x / 1.15 + 9, z / 1.15) - 0.5) * 0.3 + (lump(x / 0.47, z / 0.47 + 31) - 0.5) * 0.09 - 0.34 * sm(0.8, 0.97, 1 - Math.abs(2 * lump(x / 2.7 + 21, z / 2.7) - 1)); };
const DITCH = [1.15, 1.35]; // under the plank: half its width along the path, how deep
export function shape(x, z, y, dem) { y = flatRock(x, z, y); if (!legs(x, z, REACH)) return y; const b = best(), y0 = y, fade = 1 - sm(REACH - 6, REACH, b.d); if (fade <= 0) return y;
  // by Flat Rock the bluff stands further out than the one we made up from the data: a bench of sandstone, that carries the last hundred metres
  for (let i = 0; i < nl; i++) { const q = LEG[i]; if (q.t.out && q.i < 150) y = mix(y, Math.max(y, Math.min(dem, q.h + 0.6 + q.d)), (1 - sm(7, 21, q.d)) * sm(12, 26, q.i) * (1 - sm(115, 150, q.i))); }
  for (let i = 0; i < nl; i++) { const q = LEG[i], e = Math.max(0, q.d - q.t.wide(q.i)); y = Math.min(y, q.h + cut(e, q.t.tight(q.i), x, z)); }
  for (let i = 0; i < nl; i++) { const q = LEG[i], e = Math.max(0, q.d - q.t.wide(q.i)); y = Math.max(y, q.h - fill(e, x, z)); }
  // the slot runs between two fins of sandstone, whatever the coarse data makes of the slope; the gully between two shoulders
  for (let i = 0; i < nl; i++) { const q = LEG[i], a = q.t.inSlot(q.i), g = a ? 0 : q.t.tight(q.i); if (a + g <= 0) continue; const e = Math.max(0, q.d - q.t.wide(q.i)), n = lump(q.i / 6.5 + 60, q.side * 7 + 20), H = a ? a * (4.6 + 3.4 * n) - Math.max(0, e - 1.9 - 1.6 * n) * 1.75 : g * (3.6 + 2.6 * n) - Math.max(0, e - 2.6) * 0.95; y = Math.max(y, q.h + Math.min(cut(e, q.t.tight(q.i), x, z), H)); }
  { const e = Math.max(0, b.d - b.t.wide(b.i)), k = sm(0.12, 0.8, e) * (1 - sm(13, 17, b.d)) * (1 - b.t.inSlot(b.i) * (1 - sm(3, 6, e))) * sm(0.15, 0.9, Math.abs(y - b.h)) * sm(2.6, 4, y); if (k > 0) y += rough(x, z, y) * k; { const lo = b.h - e * 6, hi = b.h + e * (7.4 - 3.2 * lump(x / 1.3 + 17, z / 1.3) * (1 - b.t.inSlot(b.i))); if (y > hi) y = Math.min(y, Math.max(hi + rough(x, z, hi) * 0.7 * k, b.h - 0.02)); else if (y < lo) y = lo; } }
  if (b.t.plank && Math.abs(b.i - b.t.plank) < 4 && b.d < 9) { const a = Math.abs(b.i - b.t.plank + (lump(b.d * b.side / 1.7, 5) - 0.5) * 0.7 * sm(0.3, 2, b.d)); y = Math.min(y, b.h + 0.02 - DITCH[1] * (1 - sm(DITCH[0] - 0.35, DITCH[0], a)) - 0.12 * Math.min(4, b.d) * (1 - sm(DITCH[0] - 0.2, DITCH[0], a)) + (a > DITCH[0] ? 9 : 0)); } // a gully across the path, a man's leg deep, falling away to one side
  return mix(y0, y, fade); }
// what is trodden: hollow in the middle, a rut the rain has found, never quite even
export const worn = (L, s, o) => { const w = L.wide(s), u = Math.min(1, Math.abs(o) / w), r = Math.abs(o - (lump(s / 5.1, L.n + 40) - 0.5) * w * 1.1); return -0.045 * (1 - u * u) - 0.05 * sm(0.16, 0.02, r) * sm(0.35, 0.7, lump(s / 6.3, L.n + 60)) + (lump(s / 0.45, o / 0.4 + L.n * 7) - 0.5) * 0.035; };
export const onPlank = (L, s, o, m = 0) => !!L.plank && Math.abs(s - L.plank) < 1.75 && Math.abs(o) < 0.16 + m;
export function at(x, z, y) { if (!legs(x, z, 3)) return y; const b = best(), L = b.t; if (onPlank(L, b.i, b.d, 0.2)) return b.h + 0.07; if (L.plank && Math.abs(b.i - L.plank) < DITCH[0]) return y; const w = L.wide(b.i); return b.d < w + 0.35 ? mix(L.step(b.i, 0.09), y, sm(w, w + 0.35, b.d)) : y; }
export const under = (x, z, m = 0) => { if (m > REACH - 2) m = REACH - 2; if (!legs(x, z, 1.4 + m)) return 0; const b = best(); return b.d < b.t.wide(b.i) + 0.45 + m ? 0.5 : 0; };
export const keep = (x, z, r = 0) => { if (!legs(x, z, 2.4 + r)) return false; const b = best(); return b.d < b.t.wide(b.i) + 0.35 + r + 0.9 * b.t.tight(b.i); };
// is this mapped path one of them?
export const on = (x, z) => { if (!legs(x, z, 2.2)) return false; const b = best(); return b.i < b.t.len - 3; }; // (not its last steps: the street it starts from stays whole)
// 0..1: how quiet the bluff's own ledges have to be here, so its wall and the trail's banks meet (bluff.js)
export const calm = (x, z) => legs(x, z, 15) ? 1 - sm(10, 15, best().d) : 0;
export const boxes = LINES.map(L => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < L.N; i++) { b[0] = Math.min(b[0], L.X[i] - 3); b[1] = Math.min(b[1], L.Z[i] - 3); b[2] = Math.max(b[2], L.X[i] + 3); b[3] = Math.max(b[3], L.Z[i] + 3); } return b; });
export { FLAT };
