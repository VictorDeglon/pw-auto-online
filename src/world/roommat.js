// How the rooms are drawn: one material for everything in them, their light worked out once per room, and the tool that builds
// their meshes. A room gets no light from the game's sun and sky (it's under a roof): it has its own.
//   const RM = createRoomMaterials(THREE, { aniso })   RM.load() -> a promise: the two sheets of scanned materials (tools/world/roommats.py)
//   const M = new Mesher()     M.box, rbox, cyl, lathe, tube, quad, print; M.at(x, y, z, turn, () => ...) builds a piece in its own metres
//   skin('oak', 0xb98a52, { pat, size, bev, cell, lit, rough })     what a face is made of
//   const it = bake({ W, H, D, lamps, windows, occ })   a generator: yields while it works, returns the room's light
//   RM.room({ ...look, light })  -> { solid, glass, mirror: [[side, material]], U }   the room's own materials (one program for every room)
// Room space: x along the glass, y up, z in from the glass, in metres. It's left-handed (the room is behind its storefront), which the
// group's matrix turns the right way round.
// What makes it look real, and what each costs:
//   edges: every box carries how far each pixel is from its face's edges, and the normal rolls over in the last few millimetres, so
//     edges catch the light like real rounded ones (no extra triangles)
//   light: a grid of small cells holds the light arriving from six directions, from the ceiling lamps, the window and the warm lamps, each
//     blocked by what stands between, plus what the floor and walls send back (three texture reads)
//   shine: the reflected ray is followed to the room's own walls: ceiling lamps, the window and the walls show in a floor, a counter, steel
//   age: nothing in a room is new (FRAG's "how it has aged"): chipped edges with what's underneath showing, cracks, the way people
//     walk worn into the floor, dirt where a mop doesn't reach, scuffs, stains; from the game's one wear map (src/world/wear.js)
//   the sun: where it falls through the glass there's a patch of it on the floor, cut by the frames and what stands in it
import { imagePixels } from '../pixels.js';
import { WEAR, WEAR_BUMP } from './wear.js';

// metres a repeat, takes its colour from the piece (1) or keeps its own (0), mean colour (linear): printed by tools/world/roommats.py
const SHEET = {
  paint: [3.0, 1, 0.318, 0.246, 0.176], walnut: [1.0, 1, 0.315, 0.186, 0.111], oak: [1.83, 1, 0.348, 0.203, 0.094], darkwood: [2.0, 1, 0.104, 0.023, 0.008],
  boards: [1.7, 1, 0.187, 0.101, 0.048], laminate: [2.08, 1, 0.292, 0.151, 0.058], herringbone: [3.4, 1, 0.278, 0.154, 0.071], leather: [0.5, 1, 0.243, 0.232, 0.173],
  linen: [0.27, 1, 0.193, 0.276, 0.413], carpet: [0.9, 1, 0.016, 0.013, 0.009], brick: [1.5, 0, 0.244, 0.154, 0.096], brick_painted: [1.8, 1, 0.158, 0.285, 0.332],
  concrete: [2.0, 1, 0.077, 0.039, 0.019], terracotta: [2.15, 0, 0.118, 0.036, 0.016], quarry: [2.08, 1, 0.068, 0.018, 0.009], rubber: [2.0, 1, 0.013, 0.014, 0.017],
  steel: [0.6, 1, 0.789, 0.789, 0.789], acoustic: [0.61, 1, 0.805, 0.805, 0.805], vinyl: [0.61, 1, 0.688, 0.688, 0.688], terrazzo: [0.8, 0, 0.651, 0.610, 0.548],
  quartz: [0.7, 1, 0.731, 0.731, 0.731], card: [0.5, 0, 0.505, 0.281, 0.118], plastic: [0.4, 1, 0.861, 0.861, 0.861], glaze: [0.5, 1, 0.765, 0.765, 0.765],
};
const NAMES = Object.keys(SHEET), ID = Object.fromEntries(NAMES.map((n, i) => [n, i])), COUNT = NAMES.length, LIT = 60, GRAIN = new Set(['walnut', 'oak', 'darkwood', 'boards', 'laminate', 'steel']);
// how each one shines (times the scan's own roughness), how much metal it is, how strong its relief is
const FEEL = { paint: [1.05, 0, 0.8], walnut: [0.75, 0, 0.6], oak: [0.75, 0, 0.6], darkwood: [0.6, 0, 0.6], boards: [0.8, 0, 1], laminate: [0.72, 0, 1], herringbone: [2.6, 0, 1], leather: [0.6, 0, 0.5], carpet: [1.15, 0, 1.4], linen: [1.2, 0, 1], concrete: [0.62, 0, 0.7], quarry: [0.55, 0, 1], terracotta: [0.7, 0, 1], rubber: [0.85, 0, 1], steel: [1, 1, 1], glaze: [1, 0, 1], plastic: [1, 0, 0.8] };
// how each one ages: what's under it (0 plaster, 1 bare wood, 2 brick, 3 steel then rust, 4 stone or clay, 5 chipboard, 6 more of the same, 7 a seat's
// backing), how much its edges lose, how much it cracks (from 10: it crazes instead, like old leather), how much dirt it takes
const AGE = { paint: [0, 0.6, 0.26, 0.5], walnut: [1, 0.55, 0, 0.35], oak: [1, 0.6, 0, 0.4], darkwood: [1, 0.6, 0, 0.35], boards: [1, 0.4, 0, 0.7], laminate: [5, 0.65, 0, 0.45], herringbone: [1, 0.3, 0, 0.6], leather: [7, 0.3, 10.34, 0.35], linen: [6, 0, 0, 0.45], carpet: [6, 0, 0, 0.9], brick: [2, 0.6, 0.2, 0.45], brick_painted: [2, 0.7, 0.3, 0.45],
  concrete: [4, 0.6, 0.6, 0.75], terracotta: [4, 0.45, 0.35, 0.6], quarry: [4, 0.45, 0.4, 0.75], rubber: [6, 0.1, 0, 0.7], steel: [3, 0.2, 0, 0.35], acoustic: [6, 0.3, 0, 0.5], vinyl: [4, 0.3, 0.3, 0.65], terrazzo: [4, 0.25, 0.5, 0.5], quartz: [4, 0.2, 0, 0.25], card: [6, 0.4, 0, 0.3], plastic: [6, 0.35, 0, 0.35], glaze: [4, 0.35, 10.3, 0.25] };
// faces with a pattern the shader draws: grout, grooves and tufting have their own depth, so they shade and shine
export const PAT = { none: 0, tile: 1, bond: 2, checker: 3, bead: 4, slat: 5, channel: 6, tuft: 7, peg: 8, tee: 9, deck: 10, tags: 11, books: 12, grille: 13, slats: 14, plate: 15, lens: 16, louvre: 17, well: 18, sky: 19, slab: 20 }; // (lens, louvre, well: on what shines, src/world/roomlamps.js; sky: a ribbed panel in a roof, as bright as the day; slab: a workshop's poured floor)

const enc = v => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255), toLin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
export const rgbOf = c => typeof c === 'number' ? [toLin((c >> 16 & 255) / 255), toLin((c >> 8 & 255) / 255), toLin((c & 255) / 255)] : c;
const SKINS = new Map();
// bev: how round its edges are (mm); lit: glows this strong; cell: a printed picture (src/world/roomprint.js); soft: no edges
export function skin(name, colour = 0xffffff, o = {}) {
  const key = typeof colour === 'number' && !o.nokey ? name + colour + (o.pat || 0) + '|' + (o.size || 0) + '|' + (o.bev ?? '') + '|' + (o.cell || 0) + '|' + (o.lit || 0) : null; if (key) { const s = SKINS.get(key); if (s) return s; }
  const lit = o.lit || 0, c = rgbOf(colour), s = { name, grain: GRAIN.has(name), m: lit ? LIT : ID[name] ?? ID.plastic, c: [enc(c[0]), enc(c[1]), enc(c[2])], x: [o.cell || 0, o.pat || 0, Math.min(255, Math.round((o.size || 0) * 200)), lit ? Math.min(255, Math.round(lit * 25)) : Math.min(255, Math.round((o.bev ?? 4) * 10))], lin: c };
  if (key) SKINS.set(key, s); return s;
}
export const meanOf = s => { const m = SHEET[s.name]; return m && !m[1] ? s.lin.map((v, i) => v * m[2 + i]) : s.lin; }; // its colour seen from afar
const asSkin = c => c && c.x ? c : skin('plastic', c);

// ---- building the meshes
export class Mesher {
  constructor(cap = 24000) { this.n = 0; this.k = 0; this.alloc(cap); this.c = 1; this.s = 0; this.ox = this.oy = this.oz = 0; this.seed = 1; this.lim = null; } // lim: [x0, x1, z0, z1] nothing drawn may pass (leaves against a wall)
  alloc(cap) { const old = this.cap ? this : null, P = new Float32Array(cap * 3), N = new Int8Array(cap * 4), T = new Int8Array(cap * 4), C = new Uint8Array(cap * 4), F = new Uint16Array(cap * 4), X = new Uint8Array(cap * 4), I = new Uint32Array(Math.max(cap * 2, old ? this.I.length : 0)); if (old) { P.set(this.P); N.set(this.N); T.set(this.T); C.set(this.C); F.set(this.F); X.set(this.X); I.set(this.I); } this.cap = cap; Object.assign(this, { P, N, T, C, F, X, I }); }
  // a piece in its own metres: x to its right, z behind it (its front looks toward -z), turned by quarter turns or radians
  at(x, y, z, turn, fn) { const k = [this.c, this.s, this.ox, this.oy, this.oz], X = this.wx(x, z), Z = this.wz(x, z); this.ox = X; this.oy += y; this.oz = Z; const c = Math.round(Math.cos(turn) * 1e6) / 1e6, s = Math.round(Math.sin(turn) * 1e6) / 1e6, c0 = this.c, s0 = this.s; this.c = c0 * c - s0 * s; this.s = s0 * c + c0 * s; fn(this); [this.c, this.s, this.ox, this.oy, this.oz] = k; }
  wx(x, z) { return this.ox + x * this.c - z * this.s; } wz(x, z) { return this.oz + x * this.s + z * this.c; }
  rnd() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  v(x, y, z, nx, ny, nz, tx, ty, tz, side, rnd, sk, u, v, w, h) {
    if (this.n + 1 > this.cap) this.alloc(this.cap * 2); const i = this.n++, a = i * 3, b = i * 4, c = this.c, s = this.s;
    let X = this.ox + x * c - z * s, Z = this.oz + x * s + z * c; const q = this.lim; if (q) { X = Math.max(q[0], Math.min(q[1], X)); Z = Math.max(q[2], Math.min(q[3], Z)); } this.P[a] = X; this.P[a + 1] = this.oy + y; this.P[a + 2] = Z;
    this.N[b] = (nx * c - nz * s) * 127; this.N[b + 1] = ny * 127; this.N[b + 2] = (nx * s + nz * c) * 127; this.N[b + 3] = side * 127;
    this.T[b] = (tx * c - tz * s) * 127; this.T[b + 1] = ty * 127; this.T[b + 2] = (tx * s + tz * c) * 127; this.T[b + 3] = rnd * 127;
    this.C[b] = sk.c[0]; this.C[b + 1] = sk.c[1]; this.C[b + 2] = sk.c[2]; this.C[b + 3] = sk.m; this.F[b] = u * 1000; this.F[b + 1] = v * 1000; this.F[b + 2] = w * 1000; this.F[b + 3] = h * 1000;
    this.X[b] = sk.x[0]; this.X[b + 1] = sk.x[1]; this.X[b + 2] = sk.x[2]; this.X[b + 3] = sk.x[3]; return i;
  }
  tri(a, b, c) { if (this.k + 3 > this.I.length) { const I = new Uint32Array(this.I.length * 2); I.set(this.I); this.I = I; } this.I[this.k++] = a; this.I[this.k++] = b; this.I[this.k++] = c; }
  // a flat face from its corner p along T (its width) and B (its height); N the way it looks
  face(px, py, pz, T, B, w, h, N, sk, rnd = this.rnd() * 2 - 1, u0 = 0, v0 = 0) {
    const cx = N[1] * T[2] - N[2] * T[1], cy = N[2] * T[0] - N[0] * T[2], cz = N[0] * T[1] - N[1] * T[0], side = cx * B[0] + cy * B[1] + cz * B[2] > 0 ? 1 : -1;
    const V = (u, v) => this.v(px + T[0] * u + B[0] * v, py + T[1] * u + B[1] * v, pz + T[2] * u + B[2] * v, N[0], N[1], N[2], T[0], T[1], T[2], side, rnd, sk, u + u0, v + v0, w + u0, h + v0), a = V(0, 0), b = V(w, 0), c = V(w, h), d = V(0, h);
    if (side > 0) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
  }
  // a box; under: its underside too (left out below eye height); front: a skin for the face that looks toward -z
  box(x0, x1, y0, y1, z0, z1, c, o = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0]; if (y1 < y0) [y0, y1] = [y1, y0]; const s = asSkin(c), w = x1 - x0, h = y1 - y0, d = z1 - z0, r = this.rnd() * 2 - 1, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], g = s.grain ? (w >= h && w >= d ? 0 : h >= d ? 1 : 2) : -1, F = (skn, A, B, wa, wb, turn, N) => turn ? this.face(x0 + A[0], y0 + A[1], z0 + A[2], B[1], B[0], wb, wa, N, skn, r) : this.face(x0 + A[0], y0 + A[1], z0 + A[2], B[0], B[1], wa, wb, N, skn, r);
    const f = o.front ? asSkin(o.front) : s; F(f, [0, 0, 0], [X, Y], w, h, f === s && g === 1, [0, 0, -1]); if (!o.noback) this.face(x1, y0, z1, g === 1 ? Y : [-1, 0, 0], g === 1 ? [-1, 0, 0] : Y, g === 1 ? h : w, g === 1 ? w : h, [0, 0, 1], s, r);
    F(s, [0, 0, d], [[0, 0, -1], Y], d, h, g === 1, [-1, 0, 0]); F(s, [w, 0, 0], [Z, Y], d, h, g === 1, [1, 0, 0]);
    if (!o.notop) F(o.top ? asSkin(o.top) : s, [0, h, 0], [X, Z], w, d, g === 2, [0, 1, 0]); if (o.under || this.oy + y0 > 1.3) F(s, [0, 0, 0], [X, Z], w, d, g === 2, [0, -1, 0]);
  }
  // a cushion or a moulded shell: rounded by r all round, its middle swollen by puff
  rbox(x0, x1, y0, y1, z0, z1, r, c, puff = 0) {
    const s = asSkin(c), L = [x1 - x0, y1 - y0, z1 - z0], O = [x0, y0, z0], q = Math.min(r, L[0] / 2.01, L[1] / 2.01, L[2] / 2.01), rnd = this.rnd() * 2 - 1;
    for (let ax = 0; ax < 3; ax++) for (const sg of [0, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, cs = k => puff ? [0, q, L[k] / 2, L[k] - q, L[k]] : [0, q, L[k] - q, L[k]], U = cs(u), V = cs(v), idx = [];
      for (const b of V) for (const a of U) { const p = [0, 0, 0]; p[ax] = sg ? L[ax] : 0; p[u] = a; p[v] = b; const inn = p.map((e, k) => Math.max(q, Math.min(L[k] - q, e))), d = p.map((e, k) => e - inn[k]), l = Math.hypot(...d) || 1, n = d.map(e => e / l), uu = a / L[u] * 2 - 1, vv = b / L[v] * 2 - 1, pf = puff * (1 - uu * uu) * (1 - vv * vv), P = inn.map((e, k) => O[k] + e + n[k] * q); P[ax] += (sg ? 1 : -1) * pf; if (puff) { n[u] += uu * puff * 1.6 / Math.max(0.05, L[u] / 2); n[v] += vv * puff * 1.6 / Math.max(0.05, L[v] / 2); } const nl = Math.hypot(...n), T = [0, 0, 0]; T[u] = 1;
        idx.push(this.v(P[0], P[1], P[2], n[0] / nl, n[1] / nl, n[2] / nl, T[0], T[1], T[2], sg ? 1 : -1, rnd, s, a, b, L[u] + 9, L[v] + 9)); }
      for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < U.length; i++) { const a = idx[j * U.length + i], b = idx[j * U.length + i + 1], c2 = idx[(j + 1) * U.length + i + 1], d = idx[(j + 1) * U.length + i]; if (sg) { this.tri(a, b, c2); this.tri(a, c2, d); } else { this.tri(a, c2, b); this.tri(a, d, c2); } } }
  }
  // something turned on a lathe: [[radius, height], ...] from the bottom up (or the inside down); a doubled point makes a hard edge
  lathe(x, z, prof, c, seg = 16, o = {}) {
    const s = asSkin(c), rnd = this.rnd() * 2 - 1, n = prof.length, a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2; let len = 0; const L = [0]; for (let i = 1; i < n; i++) L.push(len += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const nrm = i => { let nr = 0, ny = 0; for (const [p, q] of [[i - 1, i], [i, i + 1]]) if (p >= 0 && q < n) { const dr = prof[q][0] - prof[p][0], dy = prof[q][1] - prof[p][1], l = Math.hypot(dr, dy); if (l < 1e-6) { if (p === i) break; nr = ny = 0; continue; } nr += dy / l; ny -= dr / l; } const l = Math.hypot(nr, ny) || 1; return [nr / l, ny / l]; };
    const R = Math.max(...prof.map(p => p[0])), rows = prof.map((p, i) => { const m = nrm(i), row = []; for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, ca = Math.cos(a), sa = Math.sin(a); row.push(this.v(x + ca * p[0], p[1], z + sa * p[0], ca * m[0], m[1], sa * m[0], -sa, 0, ca, -1, rnd, s, s.x[0] ? k / seg * 6 : (a - a0) * R, s.x[0] ? L[i] / len * 6 : L[i], s.x[0] ? 6 : 30, s.x[0] ? 6 : 30)); } return row; });
    for (let i = 0; i + 1 < n; i++) if (L[i + 1] - L[i] > 1e-6) for (let k = 0; k < seg; k++) { const a = rows[i][k], b = rows[i][k + 1], c2 = rows[i + 1][k + 1], d = rows[i + 1][k]; if (prof[i][0] > 1e-5) this.tri(a, c2, b); if (prof[i + 1][0] > 1e-5) this.tri(a, d, c2); }
  }
  cyl(x, z, y0, y1, r, c, seg = 14, o = {}) { const e = Math.min(o.bev ?? 0.003, r * 0.3, (y1 - y0) * 0.3), r1 = o.r1 ?? r, P = o.under || this.oy + y0 > 1.3 ? [[0, y0], [r, y0], [r, y0]] : [[r, y0]]; P.push([r1, y1 - e]); if (o.open) P.push([r1, y1]); else P.push([r1 - e, y1], [r1 - e, y1], [0, y1]); this.lathe(x, z, P, c, seg); }
  // a model made elsewhere (three's geometry, right-handed): its x and z axes along X and Z of this room, its origin at p
  mesh(geo, X, Z, p, k, sk) {
    const s = asSkin(sk), A = geo.attributes.position.array, B = geo.attributes.normal.array, I = geo.index ? geo.index.array : null, n = A.length / 3, Y = [X[1] * Z[2] - X[2] * Z[1], X[2] * Z[0] - X[0] * Z[2], X[0] * Z[1] - X[1] * Z[0]], b = this.n, f = (P, i, e) => P[i] * X[e] + P[i + 1] * Y[e] + P[i + 2] * Z[e], rnd = this.rnd() * 2 - 1;
    for (let i = 0; i < n; i++) { const j = i * 3, along = Math.abs(B[j + 2]) > 0.7 ? X : Z; this.v(p[0] + f(A, j, 0) * k, p[1] + f(A, j, 1) * k, p[2] + f(A, j, 2) * k, f(B, j, 0), f(B, j, 1), f(B, j, 2), along[0], along[1], along[2], 1, rnd, s, 5 + A[j + 2] * k, 5 + (A[j + 1] + A[j]) * k, 20, 20); }
    if (I) for (let i = 0; i < I.length; i += 3) this.tri(b + I[i], b + I[i + 2], b + I[i + 1]); else for (let i = 0; i < n; i += 3) this.tri(b + i, b + i + 2, b + i + 1);
  }
  // a bent pipe through points
  tube(pts, r, c, seg = 7) {
    const s = asSkin(c), n = pts.length, rnd = this.rnd() * 2 - 1, rows = []; let up = null, len = 0;
    for (let i = 0; i < n; i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)]; let d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const l = Math.hypot(...d) || 1; d = d.map(v => v / l); if (!up) up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const k = up[0] * d[0] + up[1] * d[1] + up[2] * d[2]; up = up.map((v, j) => v - d[j] * k); const m = Math.hypot(...up) || 1; up = up.map(v => v / m); const sd = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
      if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); const row = []; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), N = up.map((v, e) => v * ca + sd[e] * sa); row.push(this.v(pts[i][0] + N[0] * r, pts[i][1] + N[1] * r, pts[i][2] + N[2] * r, N[0], N[1], N[2], d[0], d[1], d[2], -1, rnd, s, len, a * r, 30, 30)); } rows.push(row); }
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const a = rows[i][j], b = rows[i][j + 1], c2 = rows[i + 1][j + 1], d = rows[i + 1][j]; this.tri(a, b, c2); this.tri(a, c2, d); }
  }
  // any four corners in order round it (a leaf, a hanging coat): two-sided if both
  quad(a, b, c, d, col, both = true) {
    const s = asSkin(col), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = Math.hypot(...e) || 1e-3, h = Math.hypot(...f) || 1e-3, T = e.map(v => v / w); let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map(v => v / l); const rnd = this.rnd() * 2 - 1;
    for (const k of both ? [1, -1] : [1]) { const V = (p, u, v) => this.v(p[0], p[1], p[2], N[0] * k, N[1] * k, N[2] * k, T[0], T[1], T[2], k, rnd, s, u, v, w, h), A = V(a, 0, 0), B = V(b, w, 0), C = V(c, w, h), D = V(d, 0, h); if (k > 0) { this.tri(A, B, C); this.tri(A, C, D); } else { this.tri(A, C, B); this.tri(A, D, C); } }
  }
  // a surface f(u, v) -> [x, y, z], u and v 0..1 (a moulded seat, a leaf, cloth); it looks along df/du x df/dv, or both ways
  surf(f, nu, nv, c, both = true) {
    const s = asSkin(c), rnd = this.rnd() * 2 - 1, e = 1e-3, P = [], Q = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = f(u, v), b = f(Math.min(1, u + e), v), b0 = f(Math.max(0, u - e), v), d = f(u, Math.min(1, v + e)), d0 = f(u, Math.max(0, v - e)), T = b.map((q, k) => q - b0[k]), B = d.map((q, k) => q - d0[k]), N = [T[1] * B[2] - T[2] * B[1], T[2] * B[0] - T[0] * B[2], T[0] * B[1] - T[1] * B[0]], n = Math.hypot(...N) || 1, t = Math.hypot(...T) || 1; P.push(a); Q.push([N.map(q => q / n), T.map(q => q / t)]); }
    const lu = Math.hypot(...P[nu].map((q, k) => q - P[0][k])) || 0.1, lv = Math.hypot(...P[nv * (nu + 1)].map((q, k) => q - P[0][k])) || 0.1; for (const k of both ? [1, -1] : [1]) { const id = P.map((p, q) => { const [N, T] = Q[q], u = (q % (nu + 1)) / nu, v = Math.floor(q / (nu + 1)) / nv; return this.v(p[0], p[1], p[2], N[0] * k, N[1] * k, N[2] * k, T[0], T[1], T[2], k, rnd, s, u * lu + 0.1, v * lv + 0.1, lu + 0.2, lv + 0.2); }); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * (nu + 1) + i], b = id[j * (nu + 1) + i + 1], c2 = id[(j + 1) * (nu + 1) + i + 1], d = id[(j + 1) * (nu + 1) + i]; if (k > 0) { this.tri(a, b, c2); this.tri(a, c2, d); } else { this.tri(a, c2, b); this.tri(a, d, c2); } } }
  }
  // a printed sheet leaning back by a radians, the middle of its lower edge at x, y, z, looking toward -z
  lean(x, y, z, w, h, a, sk) { const c = Math.cos(a), s = Math.sin(a); this.face(x - w / 2, y, z, [1, 0, 0], [0, c, s], w, h, [0, s, -c], asSkin(sk), 0); }
  // a printed sheet: its middle, the way it looks (0: toward the glass, 1: right, 2: into the room, 3: left; 'up': lying down), its size
  print(cx, cy, cz, dir, w, h, sk) {
    if (dir === 'up') return this.face(cx - w / 2, cy, cz - h / 2, [1, 0, 0], [0, 0, 1], w, h, [0, 1, 0], sk, 0); // (its top away from the glass)
    const N = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][dir], R = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]][dir]; this.face(cx - R[0] * w / 2, cy - h / 2, cz - R[2] * w / 2, R, [0, 1, 0], w, h, N, sk, 0);
  }
  geometry(THREE) {
    const g = new THREE.BufferGeometry(), n = this.n, B = (A, k, norm) => new THREE.BufferAttribute(A.slice(0, n * k), k, norm);
    g.setAttribute('position', B(this.P, 3)); g.setAttribute('aN', B(this.N, 4, true)); g.setAttribute('aT', B(this.T, 4, true)); g.setAttribute('aC', B(this.C, 4, true)); g.setAttribute('aF', B(this.F, 4)); g.setAttribute('aX', B(this.X, 4));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.k) : Uint16Array.from(this.I.subarray(0, this.k)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ---- the light in a room. lamps: [{ x, y, z, p, g }] (p: how strong; g 0: the ceiling's own, 2: warm lamps, signs, lit cases); windows: [[x0, x1, y0, y1]]
// in the glass front (z 0); occ: [[x0, x1, y0, y1, z0, z1, how solid]]. Three groups of light, so the day can change what comes through the glass
export function* bake({ W, H, D, lamps, windows, occ, mesh = null, target = 0.85, floor = 0.35, walls = 0.6, cells = 36000 }) {
  let cs = 0.24; while (Math.ceil(W / cs) * Math.ceil(H / cs) * Math.ceil(D / cs) > cells) cs *= 1.07; const nx = Math.max(4, Math.ceil(W / cs)), ny = Math.max(6, Math.ceil(H / cs)), nz = Math.max(4, Math.ceil(D / cs)), sx = W / nx, sy = H / ny, sz = D / nz, n = nx * ny * nz, O = new Float32Array(n), at = (i, j, k) => (k * ny + j) * nx + i;
  for (const b of occ) { const s = b[6] ?? 1, d = [b[1] - b[0], b[3] - b[2], b[5] - b[4]], m = d[0] <= d[1] && d[0] <= d[2] ? 0 : d[1] <= d[2] ? 1 : 2, lo = [b[0] / sx, b[2] / sy, b[4] / sz], hi = [b[1] / sx, b[3] / sy, b[5] / sz], i0 = lo.map(v => Math.max(0, Math.floor(v))), i1 = hi.map((v, a) => Math.min([nx, ny, nz][a] - 1, Math.floor(v - 1e-6))), fr = (a, i) => a === m ? 1 : Math.min(1, Math.min(hi[a], i + 1) - Math.max(lo[a], i));
    for (let k = i0[2]; k <= i1[2]; k++) for (let j = i0[1]; j <= i1[1]; j++) for (let i = i0[0]; i <= i1[0]; i++) { const c = at(i, j, k); O[c] = Math.min(1, O[c] + fr(0, i) * fr(1, j) * fr(2, k) * s); } }
  yield; const E = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(n * 3)); // from +x, -x, +y, -y, +z, -z: lamps, window, warm
  const src = lamps.map(l => ({ ...l, R: l.g === 2 ? 3.6 : 6.5, down: l.g !== 2 })); for (const w of windows || []) { const m = Math.max(1, Math.round((w[1] - w[0]) / 1.8)); for (let q = 0; q < m; q++) src.push({ x: w[0] + (w[1] - w[0]) * (q + 0.5) / m, y: (w[2] + w[3]) / 2, z: 0.02, p: (w[1] - w[0]) / m * (w[3] - w[2]) / 2.6, g: 1, R: 30, win: true }); }
  let t0 = now();
  for (const l of src) { const k0 = Math.max(0, Math.floor((l.z - l.R) / sz)), k1 = Math.min(nz - 1, Math.ceil((l.z + l.R) / sz)), i0 = Math.max(0, Math.floor((l.x - l.R) / sx)), i1 = Math.min(nx - 1, Math.ceil((l.x + l.R) / sx)), R2 = l.R * l.R;
    for (let k = k0; k <= k1; k++) { for (let j = 0; j < ny; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * sx, y = (j + 0.5) * sy, z = (k + 0.5) * sz, dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R2) continue; const d = Math.sqrt(d2) || 0.01, ux = dx / d, uy = dy / d, uz = dz / d, em = l.win ? Math.max(0, -uz) : l.down ? Math.max(0, uy) : 1; if (em <= 0) continue;
        let f = l.p * em / Math.max(0.35, d2) * Math.min(1, (1 - d2 / R2) * 3), T = 1; const st = Math.max(1, Math.round(d / cs)); for (let q = 1; q < st; q++) { const e = q / st, a = Math.floor((x + dx * e) / sx), b = Math.floor((y + dy * e) / sy), c = Math.floor((z + dz * e) / sz); if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue; T *= 1 - O[(c * ny + b) * nx + a]; if (T < 0.02) break; } f *= T; if (f < 1e-4) continue;
        const o = at(i, j, k) * 3 + l.g; if (ux > 0) E[0][o] += f * ux; else E[1][o] -= f * ux; if (uy > 0) E[2][o] += f * uy; else E[3][o] -= f * uy; if (uz > 0) E[4][o] += f * uz; else E[5][o] -= f * uz; }
      if (now() - t0 > 4) { yield; t0 = now(); } } }
  // the ceiling's lamps are set so a table top gets the same light in every room
  let s = 0, m = 0; const jm = Math.min(ny - 1, Math.floor(0.95 / sy)); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = at(i, jm, k); if (O[c] < 0.5) { s += E[2][c * 3]; m++; } } const gain = [m && s > 0 ? target / (s / m) : 1, 1.7, 1];
  // what the floor and the walls send back: the light on the floor, spread out, and the room's mean
  const fl = [0, 1, 2].map(g => { const a = new Float32Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { let v = 0; for (let j = 0; j < Math.min(4, ny); j++) v = Math.max(v, E[2][at(i, j, k) * 3 + g] * (1 - 0.1 * j)); a[k * nx + i] = v * gain[g]; } return blur2(blur2(a, nx, nz, Math.round(0.9 / sx), Math.round(0.9 / sz)), nx, nz, Math.round(0.7 / sx), Math.round(0.7 / sz)); });
  yield; const near = blur3(O, nx, ny, nz), mean = [0, 1, 2].map(g => { let v = 0; for (let i = 0; i < n; i++) for (let q = 0; q < 6; q++) v += E[q][i * 3 + g]; return v / n / 6 * gain[g]; }), side = [0.42, 0.42, 0.62, 0.12, 0.42, 0.42], under = [0.32, 0.32, 0.08, 0.85, 0.32, 0.32], data = new Uint8Array(n * 6 * 4); t0 = now();
  for (let q = 0; q < 6; q++) for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = at(i, j, k), op = 1 - Math.min(0.85, near[c] * 1.5), o = (q * n + c) * 4; for (let g = 0; g < 3; g++) { const v = E[q][c * 3 + g] * gain[g] + (fl[g][k * nx + i] * floor * under[q] * 1.7 + mean[g] * walls * side[q] * 1.9) * op; data[o + g] = Math.min(255, Math.sqrt(v / 4) * 255 + 0.5); } data[o + 3] = op * 255; } if (now() - t0 > 4) { yield; t0 = now(); } }
  // inside something solid there's no light to read: take it from beside it, so the faces against it aren't black
  for (let pass = 0; pass < 2; pass++) { const D2 = data.slice(); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = at(i, j, k); if (O[c] < 0.6) continue; for (let q = 0; q < 6; q++) { const o = (q * n + c) * 4; let a = 0, b = 0, g = 0, w = 0; for (const [x, y, z] of NB) { const X = i + x, Y = j + y, Z = k + z; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const e = at(X, Y, Z), u = 1.02 - O[e], p = (q * n + e) * 4; a += D2[p] * u; b += D2[p + 1] * u; g += D2[p + 2] * u; w += u; } if (w > 0.1) { data[o] = Math.max(data[o], a / w); data[o + 1] = Math.max(data[o + 1], b / w); data[o + 2] = Math.max(data[o + 2], g / w); } } } }
  yield; // under each thing on the floor: darkest where it touches, softer and wider the higher its underside
  // read off the room's own triangles, so a chair's leg and a table's foot have theirs
  const fs = Math.max(0.04, W / 460, D / 460), fx = Math.ceil(W / fs), fz = Math.ceil(D / fs), ao = new Float32Array(fx * fz).fill(1), F = [0, 1, 2].map(() => new Float32Array(fx * fz)); t0 = now();
  const dab = (f, x, z) => { const i = Math.floor(x / fs), k = Math.floor(z / fs); if (i >= 0 && k >= 0 && i < fx && k < fz) f[k * fx + i] = 1; };
  if (mesh) { const P = mesh.P, I = mesh.I; let left = 4000; for (let t = 0; t < mesh.k; t += 3) { const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], y0 = Math.min(P[v[0] + 1], P[v[1] + 1], P[v[2] + 1]), y1 = Math.max(P[v[0] + 1], P[v[1] + 1], P[v[2] + 1]); if (y0 > 1.1 || y1 < 0.02) continue; const f = F[y0 < 0.11 ? 0 : y0 < 0.5 ? 1 : 2]; let e = 0, a = 0; for (let k = 0; k < 3; k++) { const p = v[k], q = v[(k + 1) % 3], l = Math.hypot(P[q] - P[p], P[q + 2] - P[p + 2]); if (l > e) { e = l; a = k; } } // along its longest side, then across
      const A = v[a], B = v[(a + 1) % 3], C = v[(a + 2) % 3], ar = Math.abs((P[B] - P[A]) * (P[C + 2] - P[A + 2]) - (P[C] - P[A]) * (P[B + 2] - P[A + 2])), n = Math.max(1, Math.ceil(e / fs * 1.3)), m = Math.ceil(ar / Math.max(e, 1e-4) / fs * 1.3); for (let q = 0; q <= m; q++) { const c = m ? q / m : 0, w = Math.ceil(n * (1 - c)); for (let u = 0; u <= w; u++) { const b = (1 - c) * (w ? u / w : 0), g = 1 - b - c; dab(f, P[A] * g + P[B] * b + P[C] * c, P[A + 2] * g + P[B + 2] * b + P[C + 2] * c); } left -= w; }
      if (--left < 0) { left = 4000; if (now() - t0 > 4) { yield; t0 = now(); } } } }
  else for (const o of occ) if (o[2] < 1.1 && (o[6] ?? 1) > 0.3) for (let z = o[4]; z < o[5]; z += fs) for (let x = o[0]; x < o[1]; x += fs) dab(F[o[2] < 0.11 ? 0 : o[2] < 0.5 ? 1 : 2], x, z);
  for (const [q, r, k] of [[0, 0.03, 0.62], [0, 0.11, 0.42], [1, 0.15, 0.5], [2, 0.3, 0.46]]) { const m = Math.max(1, Math.round(r / fs)), g = blur2(blur2(F[q], fx, fz, m, m), fx, fz, m, m); for (let i = 0; i < ao.length; i++) ao[i] *= 1 - k * Math.min(1, g[i] * (q ? 1 : 1.5)); yield; }
  const occ8 = new Uint8Array(n); for (let i = 0; i < n; i++) occ8[i] = O[i] * 255;
  return { data, nx, ny, nz, occ: occ8, ao: Uint8Array.from(ao, v => v * 255), fx, fz };
}
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], now = () => performance.now();
function blur2(a, w, h, rx, ry) { const t = new Float32Array(a.length), o = new Float32Array(a.length); for (let y = 0; y < h; y++) { let s = 0; for (let x = -rx; x <= rx; x++) s += a[y * w + Math.max(0, Math.min(w - 1, x))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / (2 * rx + 1); s += a[y * w + Math.min(w - 1, x + rx + 1)] - a[y * w + Math.max(0, x - rx)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -ry; y <= ry; y++) s += t[Math.max(0, Math.min(h - 1, y)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * ry + 1); s += t[Math.min(h - 1, y + ry + 1) * w + x] - t[Math.max(0, y - ry) * w + x]; } } return o; }
function blur3(O, nx, ny, nz) { const o = new Float32Array(O.length); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = O[(k * ny + j) * nx + i] * 0.6, w = 0.6; for (const [x, y, z] of NB) { const X = i + x, Y = j + y, Z = k + z; w += 0.4; s += 0.4 * (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz ? 0.25 : O[(Z * ny + Y) * nx + X]); } o[(k * ny + j) * nx + i] = s / w; } return o; }

// ---- the shader
const VERT = `
attribute vec4 aN, aT, aC, aF, aX; uniform vec4 uAge[${COUNT}]; uniform vec4 uMt[${COUNT}]; uniform vec4 uMc[${COUNT}]; uniform vec4 uCell[CELLS];
flat varying vec4 vM, vK, vCell, vW; flat varying vec4 vMean; flat varying vec3 vTint; varying vec4 vF; varying vec3 vR, vN, vT; flat varying float vS; flat varying vec3 vEye;
#ifdef MOVES
uniform mat4 uTo; // something that moves about in the room (a gun on its bench): from its own space to the room's
#endif
void main() {
  vR = position; vN = aN.xyz; vT = aT.xyz; vS = aN.w; vF = aF * 0.001; vTint = aC.rgb * aC.rgb; float id = floor(aC.a * 255.0 + 0.5); int m = int(min(id, ${COUNT - 1}.0)); vM = uMt[m]; vMean = uMc[m]; vW = uAge[m]; vK = vec4(id, aX.y, aX.z * 0.005, aX.w); vCell = uCell[int(aX.x)]; vCell.x += aX.x > 0.5 ? 0.0 : -9.0;
  vEye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);
#ifdef MOVES
  vR = (uTo * vec4(vR, 1.0)).xyz; vN = mat3(uTo) * vN; vT = mat3(uTo) * vT; vEye = (uTo * vec4(vEye, 1.0)).xyz;
#endif
  vMean.w = aT.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = `
precision highp sampler2DArray; precision highp sampler3D;
flat varying vec4 vM, vK, vCell, vW; flat varying vec4 vMean; flat varying vec3 vTint; varying vec4 vF; varying vec3 vR, vN, vT; flat varying float vS; flat varying vec3 vEye;
uniform sampler2DArray tC, tN; uniform sampler2D tP, tAO; uniform sampler3D tL, tO; uniform vec3 uDim, uLampC, uSkyC, uWarmC, uWall, uFloor, uCeil, uTone, uSunD, uSunC; uniform vec4 uLat, uPan, uWins[3], uVol; uniform float uFade; uniform vec4 uCarA, uCarB; // the car standing in it: its middle and the way it points; half its length, half its width, there (1) or not
// what of the front (z 0) is open to the sky at h: up to three openings, each with its bars every 1.5 m
float openAt(vec2 h, float w) { float a = 0.0; for (int i = 0; i < 3; i++) { vec4 q = uWins[i]; a = max(a, smoothstep(-w, w, h.x - q.x) * smoothstep(-w, w, q.y - h.x) * smoothstep(-w, w, h.y - q.z) * smoothstep(-w, w, q.w - h.y) * smoothstep(0.0, 0.03 + w, abs(fract((h.x - q.x) / 1.5 + 0.5) - 0.5) * 1.5)); } return a; }
uniform sampler2D uPA, uPB; uniform float uTime; uniform vec4 uWr; // how worn the room is 0..1, its own cut of the wear map (x, y), where its door is (x)
${WEAR}${WEAR_BUMP}
float beat(float n) { n = mod(n, 97.0); return fract(n * n * 0.1731 + n * 0.519); }
// how a light is burning this moment. id: its own number 0..1; neon: it hums, and one in three stutters now and then; tube: a panel or a bulb,
// steady unless the room is run down and it's the one that's going; k over 9: a flame
float live(float id, bool neon, float k, float worn) {
  if (k > 9.4) return 0.74 + 0.16 * sin(uTime * 9.1 + id * 40.0) * sin(uTime * 5.3 + id * 17.0) + 0.22 * beat(floor(uTime * 12.0) + floor(id * 90.0));
  if (neon) { float s = 0.965 + 0.035 * sin(uTime * 61.0 + id * 9.0); if (id > 0.62) { float w = fract(uTime / 23.0 + id * 7.0); if (w < 0.045) s *= step(0.42, beat(floor(uTime * 17.0) + floor(id * 50.0))) * 0.85 + 0.15; } return s; }
  if (id > 1.0 - 0.075 * smoothstep(0.45, 0.8, worn)) { float w = fract(uTime / 11.0 + id * 31.0); return w < 0.3 ? 0.12 + 0.88 * step(0.5, beat(floor(uTime * 14.0) + floor(id * 700.0))) : 0.82 + 0.1 * sin(uTime * 38.0); } return 1.0; }
vec3 under(float k, float deep, float n, vec3 own) { // what shows where the surface has gone: first the layer below, then what's under that
  if (k > 5.5 && k < 6.5) return mix(own * 1.25 + 0.05, own * 0.7, deep);
  vec3 a = k < 0.5 ? vec3(0.62, 0.60, 0.55) : k < 1.5 ? vec3(0.44, 0.31, 0.18) : k < 2.5 ? vec3(0.42, 0.21, 0.14) : k < 3.5 ? vec3(0.36, 0.35, 0.34) : k < 4.5 ? vec3(0.47, 0.43, 0.38) : k < 5.5 ? vec3(0.40, 0.28, 0.16) : vec3(0.44, 0.38, 0.29);
  vec3 b = k < 0.5 ? vec3(0.37, 0.29, 0.20) : k < 1.5 ? vec3(0.27, 0.18, 0.11) : k < 2.5 ? vec3(0.24, 0.12, 0.08) : k < 3.5 ? vec3(0.19, 0.07, 0.025) : k < 4.5 ? vec3(0.27, 0.25, 0.22) : k < 5.5 ? vec3(0.21, 0.13, 0.07) : vec3(0.52, 0.40, 0.17);
  return mix(a, b, deep) * (0.72 + 0.56 * n); }
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
vec4 cube(vec3 p, vec3 n) { // the light arriving at p, for a surface looking along n
  vec3 q = clamp(p / uDim, 0.5 / uVol.xyz, 1.0 - 0.5 / uVol.xyz), w = n * n; q.z /= 6.0; vec4 a = texture(tL, vec3(q.xy, q.z + (n.x > 0.0 ? 0.0 : 1.0 / 6.0))), b = texture(tL, vec3(q.xy, q.z + (n.y > 0.0 ? 2.0 : 3.0) / 6.0)), c = texture(tL, vec3(q.xy, q.z + (n.z > 0.0 ? 4.0 : 5.0) / 6.0)); a.rgb *= a.rgb; b.rgb *= b.rgb; c.rgb *= c.rgb; vec4 r = a * w.x + b * w.y + c * w.z; r.rgb *= 4.0; return r; }
vec3 lightOf(vec4 L) { return L.r * uLampC + L.g * uSkyC + L.b * uWarmC; }
float slot(float half_, float d, float w) { return min(1.0, half_ / w) * smoothstep(-w, w, half_ - d); }
vec3 room(vec3 p, vec3 r, float rough, vec3 near) { // what the reflected ray meets: the ceiling and its lamps, the window, the walls, the floor
  vec3 rr = r + vec3(1e-4), a = (vec3(0.0) - p) / rr, b = (uDim - p) / rr, m = max(a, b); float t = max(0.02, min(m.x, min(m.y, m.z))); vec3 h = p + r * t; float w = 0.012 + rough * rough * t * 1.15; vec3 c = near;
  if (t == m.y) { if (r.y > 0.0) { vec2 g = clamp(floor((h.xz - uLat.xy) / uLat.zw + 0.5), vec2(0.0), uVol.w > 0.0 ? vec2(mod(uVol.w, 64.0), floor(uVol.w / 64.0)) : vec2(0.0)), d = abs(h.xz - uLat.xy - g * uLat.zw); float on = uPan.z > 0.5 ? slot(uPan.x, length(d), w) * min(1.0, uPan.x / w) : slot(uPan.x, d.x, w) * slot(uPan.y, d.y, w); c = mix(near, uCeil * lightOf(cube(h, vec3(0.0, -1.0, 0.0))), 0.6) + uLampC * uPan.w * on; } else c = uFloor * lightOf(cube(h, vec3(0.0, 1.0, 0.0))); }
  else if (t == m.z && r.z < 0.0) { c = mix(uWall * near, uSkyC * mix(0.55, 1.5, smoothstep(0.9 - w, 1.6 + w, h.y + r.y * 6.0)), openAt(h.xy, w)) + uWarmC * 0.02; }
  else { vec3 n = t == m.x ? vec3(-sign(r.x), 0.0, 0.0) : vec3(0.0, 0.0, -1.0); c = uWall * lightOf(cube(h, n)); }
  return mix(c, near * 0.8, smoothstep(0.55, 0.9, rough)); }
#ifdef MIRROR
uniform vec4 uHole[8]; uniform float uHoles, uMx; uniform mat4 projectionMatrix;
void hole() { // the room again, the other way round, behind its mirrors: only where you look through one, and only just behind it (nothing past the wall gets in front)
  float t = (uMx - vEye.x) / (vR.x - vEye.x); vec3 h = mix(vEye, vR, t); bool in_ = false; for (int i = 0; i < 8; i++) { if (float(i) >= uHoles) break; vec4 q = uHole[i]; if (h.z > q.x && h.z < q.y && h.y > q.z && h.y < q.w) in_ = true; } if (!in_ || t < 0.0 || t > 1.0) discard;
  float w = 1.0 / gl_FragCoord.w, a = -projectionMatrix[2][2], b = -projectionMatrix[3][2], dz = (a * w - b) / w, wm = w * t, dm = (a * wm - b) / wm; gl_FragDepth = mix(dm, dz, 0.1) * 0.5 + 0.5; }
#endif
#ifdef GLASS
void main() { // clear glass: only what it reflects, stronger at a glance; and signs made of light, which show what's behind them
  if (vK.x > ${LIT - 1}.5) { vec4 p = texture2D(tP, vCell.xy + vec2(vF.x / vF.z, 1.0 - vF.y / vF.w) * vCell.zw); gl_FragColor = vec4(p.rgb * vK.w * 0.04 * live(fract(abs(vMean.w) * 7.77), vCell.x > -1.0, vK.w * 0.04, uWr.x), p.a * uFade); } else {
  vec3 n = normalize(vN), v = normalize(vEye - vR); if (dot(n, v) < 0.0) n = -n; float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec3 near = lightOf(cube(vR, n)); vec3 rf = reflect(-v, n), c = vR.z < -0.05 && rf.z < 0.0 ? uSkyC * mix(0.12, 0.5, smoothstep(-0.05, 0.3, rf.y)) : room(vR, rf, 0.03, near * 0.3); vec2 e = min(vF.xy, vF.zw - vF.xy); float ed = 1.0 - smoothstep(0.0, 0.007, min(e.x, e.y));
  // hands, noses and the cloth that wiped them: a haze at the height people touch it, dust along the bottom, a few runs
  vec2 gm = vF.xy + uWr.yz; float s1 = texture2D(uWear, gm / 0.9, 3.0).b, s2 = texture2D(uWear, gm.yx / 0.31).b, s3 = texture2D(uWear, gm * vec2(3.1, 0.35)).b, hy = (vR.y - 1.12) / 0.42; float hz = uWr.x * (0.10 * exp(-hy * hy) * smoothstep(0.47, 0.6, s1) * (0.45 + 0.55 * s2) + 0.13 * exp(-vF.y * 14.0) * (0.4 + 0.6 * s2) + 0.035 * smoothstep(0.86, 0.97, s3) + 0.012);
  vec3 g = mix(vTint * near * 0.5, vec3(0.62, 0.60, 0.55) * near * 0.5, hz / (hz + 0.02 + ed * 0.4)); float gd = 0.02 + ed * 0.4 + hz, a = clamp(f + gd, 0.0, 1.0); gl_FragColor = vec4((c * f + g * gd) / a, a * uFade); }
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
#else
void main() {
#ifdef MIRROR
  hole();
#endif
  vec3 N = normalize(vN), T = normalize(vT), B = cross(N, T) * vS, eye = normalize(vEye - vR); vec2 uv = vF.xy, px = max(fwidth(uv), vec2(1e-5)); float pw = max(px.x, px.y);
  vec4 pr = vec4(0.0); if (vCell.x > -1.0) pr = texture2D(tP, vCell.xy + vec2(uv.x / vF.z, 1.0 - uv.y / vF.w) * vCell.zw);
  if (vK.x > ${LIT - 1}.5) { vec3 e = vCell.x > -1.0 ? mix(vTint, pr.rgb, pr.a) : vTint; float lp = floor(vK.y + 0.5);
    if (lp > 18.5) { float rb = fract(uv.x / 0.076), wd = texture2D(uWear, uv / 0.9 + uWr.yz).b, lf = texture2D(uWear, uv / 0.23 + uWr.zy).b; e *= (uSkyC * 0.62 + uSunC * 0.10 * max(uSunD.y, 0.0)) * (0.82 + 0.18 * smoothstep(0.1, 0.35, abs(rb - 0.5))) * (1.0 - 0.45 * uWr.x * smoothstep(0.42, 0.7, wd)) * (1.0 - 0.6 * uWr.x * smoothstep(0.80, 0.86, lf)) * (0.45 + 0.55 * smoothstep(0.0, 0.09, min(min(uv.x, vF.z - uv.x), min(uv.y, vF.w - uv.y)))); } // daylight through a fibreglass sheet: its ribs, the dust and leaves lying on it
    else if (lp > 15.5) { vec2 sh = -vec2(dot(eye, T), dot(eye, B)) / max(dot(eye, N), 0.12); float lk = max(vK.z, 0.01), bug = texture2D(uWear, uv / 0.41 + uWr.yz).b; // looking up through it: sh is how far the ray goes sideways for every metre up
      if (lp < 16.5) { vec2 u2 = uv + sh * 0.05; float d = (fract(u2.x / lk) - 0.5) * lk, en = smoothstep(-0.01, 0.07, u2.y) * smoothstep(-0.01, 0.07, vF.w - u2.y); vec2 c2 = fract(uv / 0.0056) - 0.5; e *= (0.40 + 0.72 * exp(-d * d / 0.0014)) * mix(0.4, 1.0, en) * (1.0 - 0.5 * dot(c2, c2) * clamp(0.0056 / pw - 1.0, 0.0, 1.0)) * (1.0 - 0.3 * uWr.x * smoothstep(0.90, 0.97, bug)); }
      else if (lp < 17.5) { vec2 g = vec2(vF.z / max(1.0, floor(vF.z / lk + 0.5)), vF.w / max(1.0, floor(vF.w / lk + 0.5))), f = fract(uv / g) * g, u2 = f + sh * 0.075; vec2 ov = max(max(-u2, u2 - g), vec2(0.0)); float bl = max(ov.x / max(abs(sh.x), 1e-3), ov.y / max(abs(sh.y), 1e-3)) / 0.075, d = (fract((floor(uv.x / g.x) * g.x + clamp(u2.x, 0.0, g.x)) / g.x) - 0.5) * g.x, on = exp(-d * d / 0.0007), ed = 1.0 - smoothstep(0.0012, 0.0012 + pw, min(min(f.x, g.x - f.x), min(f.y, g.y - f.y)));
        e *= mix(0.16 + 1.25 * on, 0.20 + 0.42 * (1.0 - bl) * (1.0 - bl), step(1e-4, bl)); e = mix(e, vec3(0.13), ed * 0.8); } // the blades between, lit from above, dark at the lip
      else { vec2 c2 = uv - vF.zw * 0.5, u2 = c2 + sh * 0.07; if (length(c2) > 0.066) discard; float in_ = 1.0 - smoothstep(0.036, 0.044, length(u2)), h2 = clamp((length(u2) - 0.044) / max(length(sh) * 0.07, 1e-3), 0.0, 1.0); e *= mix((0.02 + 0.10 * (1.0 - h2)) * (0.75 + 0.25 * step(0.5, fract(h2 * 6.0))), 1.0, in_); } }
    gl_FragColor = vec4(e * vK.w * 0.04 * live(fract(abs(vMean.w) * 7.77), false, vK.w * 0.04, vCell.x > -1.0 ? 0.0 : uWr.x), 1.0); } else {
  vec2 q = uv * vM.x + (vMean.w > -2.0 ? vec2(fract(vMean.w * 7.31), fract(vMean.w * 3.77)) : vec2(0.0)); if (vK.y > 0.5) q = uv * vM.x; vec3 tx = texture(tC, vec3(q, vK.x)).rgb, nt = texture(tN, vec3(q, vK.x)).rgb; float keep = step(0.5, fract(vM.w)), rel = floor(vM.w) * 0.1;
  vec3 alb = keep > 0.5 ? tx * vTint : vTint * min(tx / vMean.rgb, vec3(2.6)); float rough = clamp(nt.b * vM.y, 0.05, 1.0), metal = vM.z, cav = 1.0; vec2 s = (nt.xy * 2.0 - 1.0) * rel; s.y = -s.y; vec3 n = N;
  // patterns: k in metres is how big one is
  float pt = floor(vK.y + 0.5), k = max(vK.z, 0.005);
  if (pt > 0.5) {
    if (pt < 3.5) { // tiles in rows, a running bond, or two colours in turn: their grout sunk, their edges eased
      vec2 z = pt > 1.5 && pt < 2.5 ? vec2(k, k * 0.5) : vec2(k), g = uv / z; if (pt > 1.5 && pt < 2.5) g.x += 0.5 * mod(floor(g.y), 2.0); vec2 id = floor(g), f = (g - id) * z, e = min(f, z - f), sg = sign(f - z * 0.5); float gw = min(0.0022, k * 0.02), ln = 1.0 - (1.0 - smoothstep(gw * 0.4, gw + pw, e.x) * smoothstep(gw * 0.4, gw + pw, e.y)), gr = (1.0 - ln) * clamp(gw * 3.0 / pw, 0.0, 1.0); vec2 bv = (1.0 - smoothstep(gw, gw + 0.004 + pw, e)) * sg * clamp(0.006 / pw, 0.0, 1.0);
      float r = h1(id + vMean.w * 9.0); if (pt > 2.5 && mod(id.x + id.y, 2.0) > 0.5) alb *= uTone / max(vTint, vec3(0.004)); alb *= 0.93 + 0.14 * r; s += bv * 0.6 + (vec2(r, h1(id.yx + 3.0)) - 0.5) * 0.012; vec3 grc = mix(vec3(0.34, 0.32, 0.29), alb * 0.6, pt > 2.5 || vK.x == ${ID.vinyl}.0 ? 0.8 : 0.35); alb = mix(alb, grc, gr); rough = mix(rough, 0.85, gr); cav *= 1.0 - 0.3 * gr; }
    else if (pt < 5.5) { float a = (pt < 4.5 ? uv.x : uv.y) / k, f = (fract(a) - 0.5) * k, w = pt < 4.5 ? 0.004 : 0.0065, d = abs(f) - w, g = (1.0 - smoothstep(0.0, pw, d)) * clamp(w * 2.0 / pw, 0.0, 1.0), sl = (1.0 - smoothstep(0.0, 0.004 + pw, abs(d))) * sign(f) * clamp(0.004 / pw, 0.0, 1.0); if (pt < 4.5) s.x -= sl * 0.8; else s.y -= sl * 0.8; cav *= 1.0 - (pt < 4.5 ? 0.45 : 0.75) * g; } // beaded boards; a slat wall's grooves
    else if (pt < 6.5) { float f = fract(uv.x / k) * 2.0 - 1.0, z = sqrt(max(0.05, 1.0 - f * f * 0.92)), v = clamp(k * 0.25 / pw, 0.0, 1.0); s.x += f / z * 0.55 * v; cav *= mix(1.0, smoothstep(0.0, 0.7, z), 0.7 * v); } // upholstery in channels
    else if (pt < 7.5) { vec2 g = mat2(0.7071, 0.7071, -0.7071, 0.7071) * uv / k, f = fract(g) * 2.0 - 1.0, z = sqrt(max(vec2(0.04), 1.0 - f * f * 0.94)), d = f / z * 0.4; float v = clamp(k * 0.25 / pw, 0.0, 1.0); s += (mat2(0.7071, -0.7071, 0.7071, 0.7071) * d) * v; cav *= mix(1.0, smoothstep(0.0, 0.75, min(z.x, z.y)), 0.7 * v); } // buttoned in diamonds
    else if (pt < 8.5) { vec2 f = (fract(uv / k) - 0.5) * k; float d = length(f), g = (1.0 - smoothstep(0.003, 0.003 + pw, d)) * clamp(0.006 / pw, 0.0, 1.0); cav *= 1.0 - 0.9 * g; } // a peg board
    else if (pt < 9.5) { vec2 z = vec2(0.61, 0.61), f = mod(uv, z), e = min(f, z - f); float d = min(e.x, e.y), g = 1.0 - smoothstep(0.0115, 0.0115 + pw, d), rv = (1.0 - smoothstep(0.0, 0.006 + pw, abs(d - 0.016))) * clamp(0.006 / pw, 0.15, 1.0); vec2 id = floor(uv / z); alb = mix(alb * (0.95 + 0.07 * h1(id)), vec3(0.72), g); s *= 1.0 - g; cav *= 1.0 - 0.45 * rv; rough = mix(rough, 0.5, g); } // a hung ceiling's tees and tiles
    else if (pt < 10.5) { float a = fract(uv.x / k), e = smoothstep(0.0, 0.08, a) * smoothstep(0.5, 0.42, a), sl = (step(a, 0.08) - step(0.42, a) * step(a, 0.5)) * clamp(k * 0.1 / pw, 0.0, 1.0); s.x -= sl * 1.2; cav *= 0.62 + 0.38 * e; } // a roof deck's ribs
    else if (pt < 11.5) { float a = uv.x / 0.075, f = fract(a), r = h1(vec2(floor(a), floor(vMean.w * 99.0))), in_ = step(0.12, f) * step(f, 0.86) * step(0.16, uv.y / vF.w) * step(uv.y / vF.w, 0.84); alb = mix(alb, r > 0.86 ? vec3(0.8, 0.55, 0.04) : vec3(0.78), in_ * step(0.12, r)); float t = step(0.3, f) * step(f, 0.6) * step(0.35, uv.y / vF.w) * step(uv.y / vF.w, 0.7) * clamp(0.02 / pw, 0.0, 1.0); alb = mix(alb, vec3(0.03), in_ * t * step(0.12, r) * 0.75); } // price tags along a shelf's edge
    else if (pt < 12.5) { float a = uv.x / 0.034, i = floor(a), r = h1(vec2(i, vMean.w * 31.0)), f = fract(a), top = vF.w * (0.72 + 0.26 * h1(vec2(i, 5.0 + vMean.w))); vec3 c = 0.5 + 0.5 * cos(6.283 * (r + vec3(0.0, 0.33, 0.6))); c = mix(vec3(0.3), c, 0.55) * vec3(0.5, 0.42, 0.36); alb = uv.y > top ? vec3(0.01) : c * (0.7 + 0.5 * h1(vec2(i, 2.0))); alb = mix(alb, vec3(0.6, 0.5, 0.3), step(0.62, uv.y / top) * step(uv.y / top, 0.7) * step(0.5, h1(vec2(i, 9.0)))); s.x += (f - 0.5) * 0.9 * clamp(0.02 / pw, 0.0, 1.0); cav *= smoothstep(0.0, 0.12, min(f, 1.0 - f)); } // a row of books
    else if (pt < 13.5) { float f = fract(uv.y / k), g = smoothstep(0.42, 0.5 + pw / k, f) * clamp(k * 0.4 / pw, 0.0, 1.0); alb = mix(alb, vec3(0.006), g * 0.95); s.y -= (1.0 - g) * (f - 0.2) * 0.9 * clamp(k * 0.4 / pw, 0.0, 1.0); } // a grille
    else if (pt < 14.5) { float f = fract(uv.x / k), g = smoothstep(0.66, 0.68 + pw / k, f) * (1.0 - smoothstep(0.985, 1.0, f)) * clamp(k * 0.5 / pw, 0.0, 1.0), i = floor(uv.x / k); alb *= 0.85 + 0.3 * h1(vec2(i, 1.0)); alb = mix(alb, vec3(0.008), g); float e = min(f, 0.66 - f) * k; s.x += (1.0 - smoothstep(0.0, 0.004 + pw, e)) * sign(f - 0.33) * 0.8 * (1.0 - g) * clamp(0.004 / pw, 0.0, 1.0); } // timber slats over black felt
    else if (pt > 19.5) { float t1 = texture2D(uWear, uv / 4.7 + uWr.yz, 3.0).b, t2 = texture2D(uWear, uv / 1.3 + uWr.zy, 1.0).b, o1 = texture2D(uWear, uv / 2.3 + 0.37 + uWr.yz, 2.0).b, o2 = texture2D(uWear, uv / 0.61 + uWr.zy).b; alb *= 0.86 + 0.34 * (t1 - 0.5) + 0.22 * (t2 - 0.5) + 0.06; float ol = smoothstep(0.60, 0.70, o1 * 0.75 + o2 * 0.25) * uWr.x, dr = smoothstep(0.79, 0.83, o2) * uWr.x; alb *= mix(vec3(1.0), vec3(0.30, 0.27, 0.23), ol * 0.75); alb *= 1.0 - 0.7 * dr; rough = mix(rough * (0.72 + 0.5 * t2), 0.16, max(ol * 0.55, dr * 0.4)); s *= 1.0 - 0.6 * ol; } // trowelled, sealed once, and thirty years of oil
    else { vec2 g = uv / 0.032, c = fract(g) - 0.5; float o = mod(floor(g.x) + floor(g.y), 2.0) > 0.5 ? 1.0 : -1.0; c = mat2(0.7071, 0.7071 * o, -0.7071 * o, 0.7071) * c; float d = length(c * vec2(1.0, 3.2)), b = smoothstep(0.42, 0.25, d) * clamp(0.02 / pw, 0.0, 1.0); s += (mat2(0.7071, -0.7071 * o, 0.7071 * o, 0.7071) * (c * vec2(1.0, 6.0))) * b * 1.4; } // tread plate
  }
  if (vCell.x > -1.0) { alb = mix(alb, pr.rgb, pr.a); }
  // ---- how it has aged
  bool fl = vR.y < 0.012 && N.y > 0.9; float bv = vK.w * 1e-4, wa = uWr.x, sm = min(vF.z, vF.w), big = smoothstep(0.03, 0.3, sm), fa = texture2D(tAO, vR.xz / uDim.xz).r, hgt = 0.0; vec4 q4 = vec4(uv, vF.zw - uv); float ed0 = min(min(q4.x, q4.y), min(q4.z, q4.w)), wx = min(min(vR.x, uDim.x - vR.x), uDim.z - vR.z);
  bool wl = abs(N.y) < 0.3 && sm > 0.35 && (wx < 0.05 || vR.z < 0.05), cg = N.y < -0.9 && vR.y > uDim.y - 0.03, wood = vW.x > 0.5 && vW.x < 1.5; vec2 wm = uv + (fl || wl ? vec2(0.0) : vec2(fract(vMean.w * 5.17), fract(vMean.w * 9.73)) * 5.0) + uWr.yz;
  float n1 = texture2D(uWear, wm / 0.83).b, n2 = texture2D(uWear, wm.yx / 0.17).b, so1 = smoothstep(0.40, 0.60, texture2D(uWear, wm / 3.1, 4.0).b), st = texture2D(uWear, fl ? mat2(0.8, 0.6, -0.6, 0.8) * wm * vec2(0.55, 5.1) : wl && vR.y > 1.3 ? wm * vec2(4.3, 0.42) : wm * vec2(0.6, 6.3)).b;
  float ownE = step(5e-4, bv) * (1.0 - smoothstep(2.0, 2.7, sm)) * big, sW = min(0.026, 0.17 * sm), near0 = 1.0 - smoothstep(0.0, sW, ed0), sP = near0 * ownE * vW.y * wa * (vR.y < 1.25 ? 0.72 : 0.4), sN = n1 * 0.7 + n2 * 0.3, chip = (1.0 - smoothstep(sP - 0.05, sP, sN)) * step(0.004, sP), deep = 1.0 - smoothstep(sP * 0.45 - 0.04, sP * 0.45, sN), rim = (1.0 - smoothstep(sP, sP + 0.09, sN)) * step(0.004, sP) - chip;
  // cracks: long ones in concrete, hairlines in plaster, a tile split across here and there, fine lines all over old leather and glaze
  float ca = vW.z < 9.0 ? vW.z * wa * smoothstep(0.5, 1.1, sm) : 0.0; if (pt > 0.5 && pt < 3.5) { vec2 z = pt > 1.5 && pt < 2.5 ? vec2(k, k * 0.5) : vec2(k), g = uv / z; if (pt > 1.5 && pt < 2.5) g.x += 0.5 * mod(floor(g.y), 2.0); ca = step(1.0 - 0.13 * wa * step(0.02, vW.z), h1(floor(g) * 1.7 + vMean.w * 13.0)); } else if (pt > 3.5) ca = 0.0;
  vec2 ck = wCrack(wm * (fl ? 1.0 : 2.1) + 1.7, 2.7, ca), cz = wCraze(wm, vW.z > 10.5 ? 0.31 : 0.14, vW.z > 9.0 ? (vW.z - 10.0) * wa * smoothstep(0.06, 0.2, sm) : 0.0);
  float ckd = vW.x < 0.5 ? 0.42 : vW.x < 4.5 && vW.x > 3.5 ? 0.6 : 0.7; ck = vec2(ck.x * ck.x * ck.x, ck.y * ck.y * 0.7); // hairlines: only the middle of the map's line is open
  if (fl && vK.x == ${ID.concrete}.0) { vec2 jt = abs(fract((vR.xz - vec2(uDim.x, uDim.z) * 0.5) / 3.05) - 0.5) * 3.05; float jd = 1.525 - max(jt.x, jt.y); ck.x = max(ck.x, (1.0 - smoothstep(0.0016, 0.0016 + pw, abs(jd))) * clamp(0.004 / pw, 0.0, 1.0)); }
  vec3 pa = texture2D(uPA, wm / 0.55).rgb, pb = texture2D(uPB, wm / 1.37 + 0.3).rgb; float shiny = 1.0 - smoothstep(0.35, 0.75, rough);
  float dirt = 0.0, dull = 0.0, dark = 0.0; vec3 tone = vec3(1.0 + (pa.b - 0.5) * 0.16 * (1.0 - metal));
  if (fl) { // the way from the door in, worn dull; the rest keeps its shine; dirt by the walls and round every leg
    float open = smoothstep(0.45, 0.95, fa), door = exp(-length((vR.xz - vec2(uWr.w, 0.0)) * vec2(0.8, 0.45))), path = open * clamp(0.25 + 0.55 * so1 + door, 0.0, 1.0), side = 1.0 - smoothstep(0.0, 0.17, wx);
    dirt = vW.w * (0.62 * side * (0.35 + 0.65 * n1) + 0.6 * (1.0 - fa) * (0.3 + 0.7 * n1) + 0.5 * door * (0.25 + 0.75 * n2) + 0.22 * so1 * (0.5 + 0.5 * n1)); dull = path; dark = smoothstep(0.972, 0.99, st) * open * 0.75 * step(vW.x, 5.6) + smoothstep(0.992, 0.997, n1 * 0.5 + n2 * 0.5) * 0.7;
    if (wood) { float l = dot(alb, vec3(0.3, 0.55, 0.15)), gone = path * wa * smoothstep(0.15, 0.95, n1 * 0.3 + so1 * 0.7); alb = mix(alb, l * vec3(1.20, 1.10, 0.96), 0.36 * gone); alb *= 1.0 - 0.16 * wa * smoothstep(0.9, 0.97, st); } }
  else if (wl) { // shoes along the foot, chair backs at their height, hands by the door and the corners, runs from the top
    float low = 1.0 - smoothstep(0.03, 0.4, vR.y), band = smoothstep(0.66, 0.72, vR.y) * (1.0 - smoothstep(0.86, 0.94, vR.y)), hy = (vR.y - 1.15) / 0.3, hand = exp(-hy * hy) * (1.0 - smoothstep(0.0, 0.5, min(q4.x, q4.z)));
    dirt = vW.w * (0.55 * low * (0.3 + 0.7 * n1) + 0.3 * band * smoothstep(0.35, 0.8, so1) * (0.4 + 0.6 * n2) + 0.34 * hand * (0.4 + 0.6 * n2) + 0.1 * so1) + 0.3 * smoothstep(1.2, 0.0, uDim.y - vR.y) * smoothstep(0.84, 0.96, st) * smoothstep(0.45, 0.9, so1); dark = (vR.y < 1.3 ? 1.0 : 0.0) * (smoothstep(0.955, 0.98, st) * low * 0.6 + smoothstep(0.93, 0.97, st) * band * 0.34);
    if (pt < 0.5 && vW.x < 0.5) { vec2 c2 = floor(wm / 1.7), o2 = fract(wm / 1.7) * 1.7 - vec2(0.45 + 0.8 * h1(c2 + 3.0), 0.45 + 0.8 * h1(c2 + 8.0)), hf = vec2(0.12 + 0.2 * h1(c2), 0.1 + 0.16 * h1(c2.yx)); float pa = step(1.0 - 0.16 * wa, h1(c2 + 5.0)) * smoothstep(0.012, 0.0, max(abs(o2.x) - hf.x, abs(o2.y) - hf.y) + (n2 - 0.5) * 0.02); tone *= 1.0 + pa * (h1(c2 + 9.0) > 0.5 ? 0.07 : -0.08); rough = mix(rough, 0.95, 0.5 * pa); } } // a hole someone filled and painted
  else if (cg) { // water got in over a few tiles: a brown rim, paler inside
    dirt = 0.16 * so1; if (pt > 8.5 && pt < 9.5) { vec2 id = floor(uv / 0.61), f = fract(uv / 0.61) - 0.5, c2 = vec2(h1(id + 2.0), h1(id + 4.0)) * 0.6 - 0.3; float on = step(1.0 - 0.055 * wa, h1(id + uWr.y)), rr = 0.2 + 0.22 * h1(id + 6.0), d = length(f - c2) + (texture2D(uWear, uv / 1.9, 3.0).b - 0.5) * 0.3, in_ = 1.0 - smoothstep(rr - 0.012, rr + 0.012, d), rg = in_ * smoothstep(rr - 0.075, rr - 0.004, d); tone *= mix(vec3(1.0), mix(vec3(0.95, 0.88, 0.74), vec3(0.62, 0.43, 0.22), rg), on * in_); } }
  else if (sm > 0.05) { // furniture: kicked at the foot, rubbed at the edges, its top ringed, scratched, or dusty where no cloth gets
    float up = step(0.8, N.y), foot = 1.0 - smoothstep(0.0, 0.16, vR.y), high = up * smoothstep(1.6, 1.95, vR.y); dirt = vW.w * big * (0.6 * foot * (0.3 + 0.7 * n1) + 0.3 * so1 * (0.35 + 0.65 * n2) + 0.25 * near0 * n1); dull = 0.35 * so1 + up * 0.3 * n1;
    float scr = smoothstep(0.93, 0.98, st) * big * wa; alb = mix(alb, alb * (wood || vW.x > 4.5 ? 1.35 : 0.82) + 0.01, scr * 0.4); s.y += scr * 0.12 * (n2 - 0.5); if (wood || vW.x > 4.5 && vW.x < 5.5) alb *= 1.0 + 0.3 * near0 * ownE * wa * (0.4 + 0.6 * n1); // edges rubbed pale
    if (up > 0.5 && vR.y > 0.6 && vR.y < 1.2 && sm > 0.4 && (wood || vW.x == 5.0)) { vec2 c2 = floor(wm / 0.37), f = (fract(wm / 0.37) - 0.5) * 0.37 - (vec2(h1(c2), h1(c2 + 7.0)) - 0.5) * 0.2; float d = abs(length(f) - 0.038 - 0.006 * h1(c2 + 3.0)); tone *= 1.0 - 0.3 * wa * step(0.72, h1(c2 + 11.0)) * (1.0 - smoothstep(0.0009, 0.003 + pw, d)) * (0.3 + 0.7 * n2) * clamp(0.004 / pw, 0.0, 1.0); }
    float du = high * wa * (0.45 + 0.4 * n1); alb = mix(alb, vec3(0.30, 0.275, 0.235), du * 0.75); rough = mix(rough, 1.0, du); metal *= 1.0 - du; }
  { float hr = pa.g * wa * (fl ? 0.8 : 1.0) * (wl || cg ? 0.2 : 1.0) * smoothstep(0.03, 0.2, sm), mk = pb.b * wa * shiny * (wl || cg ? 0.3 : 1.0); alb = mix(alb, vec3(dot(alb, vec3(0.3, 0.55, 0.15)) * 0.8 + 0.12), hr * (metal > 0.5 ? 0.10 : 0.30) * (0.3 + 0.7 * shiny)); rough += hr * 0.24 + mk * 0.20 + pb.r * wa * 0.10 * shiny; hgt -= hr * 0.00025; if (!fl && !wl && N.y > 0.8) dirt += 0.35 * pb.r * vW.w; } // real scratches, finger marks and dust (assets/pbr/patina_*.jpg)
  dirt = clamp(dirt * wa, 0.0, 0.85); alb *= tone * mix(vec3(1.0), vec3(0.40, 0.355, 0.30), dirt); alb = mix(alb, vec3(0.018), clamp(dark * wa, 0.0, 0.8)); float wet = clamp(dull * wa, 0.0, 1.0); rough = clamp(rough + (metal > 0.5 ? 0.20 : 0.26) * wet + 0.35 * dirt * (1.0 - rough), 0.05, 1.0); s *= 1.0 - 0.25 * wet;
  if (metal > 0.5) { rough = clamp(rough + 0.13 * wa * smoothstep(0.5, 0.75, so1 * 0.6 + n2 * 0.4), 0.05, 1.0); metal *= 1.0 - 0.7 * dirt; } // fingermarks
  alb *= (1.0 - ckd * ck.x) * (1.0 - 0.14 * ck.y) * (1.0 - 0.34 * cz.x) * (1.0 - 0.08 * cz.y); alb = mix(alb, under(vW.x, deep, n2, alb), chip * 0.94); alb *= 1.0 - 0.3 * rim; rough = mix(rough, 0.95, max(chip * (metal > 0.5 ? 0.6 : 1.0), ck.x)); metal *= 1.0 - chip * deep; hgt += -0.0012 * ck.x - 0.0004 * cz.x - (0.0009 + 0.0013 * deep) * chip * smoothstep(0.05, 0.4, sm); cav *= 1.0 - 0.35 * ck.x;
  if (bv > 0.0) { float b = max(bv, pw * 0.9), st = min(1.0, bv / b); vec2 lo = max(vec2(0.0), 1.0 - uv / b), hi = max(vec2(0.0), 1.0 - (vF.zw - uv) / b); s += (hi - lo) * st; float ed = max(max(lo.x, lo.y), max(hi.x, hi.y)) * st; rough = mix(rough, max(0.12, rough * 0.8), ed); alb *= 1.0 + 0.12 * ed; } // its edges, rolled over
  n = normalize(N + T * s.x + B * s.y); n = wBump(vR, n, hgt, 1.0); float nv = max(dot(n, eye), 0.02);
  // the light on it
  vec4 L = cube(vR + N * uDim / uVol.xyz * 0.55, n); float ao = cav; if (fl) ao *= fa; if (uCarB.z > 0.0 && vR.y < 0.06 && N.y > 0.9) { vec2 c2 = vR.xz - uCarA.xy; c2 = abs(vec2(dot(c2, uCarA.zw), dot(c2, vec2(-uCarA.w, uCarA.z)))) - uCarB.xy + 0.22; float d = length(max(c2, 0.0)) + min(max(c2.x, c2.y), 0.0); ao *= 1.0 - uCarB.z * (0.80 * (1.0 - smoothstep(-0.55, 0.34, d)) + 0.12 * exp(-max(d, 0.0) * 1.6)); }
  vec3 lo = exp(-vR * 5.5), hi = exp(-(uDim - vR) * 5.5); ao *= (1.0 - 0.3 * lo.x * (1.0 - max(N.x, 0.0))) * (1.0 - 0.3 * hi.x * (1.0 - max(-N.x, 0.0))) * (1.0 - 0.34 * lo.y * (1.0 - max(N.y, 0.0))) * (1.0 - 0.3 * hi.y * (1.0 - max(-N.y, 0.0))) * (1.0 - 0.3 * hi.z * (1.0 - max(-N.z, 0.0)));
  vec3 E = lightOf(L); float sunny = 0.0;
  if (uSunC.r > 0.01 && uSunD.z < -0.05) { float nl = dot(n, uSunD); if (nl > 0.0) { float t = (vR.z + 0.2) / -uSunD.z; vec3 h = vR + uSunD * t; float w = 0.006 + t * 0.006, in_ = openAt(h.xy, w);
    if (in_ > 0.01) { float T2 = 1.0, l = min(t, 4.0), j = h1(gl_FragCoord.xy); for (int i = 0; i < 10; i++) { vec3 p = vR + N * 0.1 + uSunD * l * (float(i) + 0.4 + j * 0.6) / 10.0; if (p.z < 0.0) break; T2 *= 1.0 - 0.75 * smoothstep(0.35, 0.8, texture(tO, p / uDim).r); } sunny = in_ * T2 * nl; } } }
  vec3 f0 = mix(vec3(0.04), min(alb, vec3(0.95)), metal), r = reflect(-eye, n); r = normalize(r + N * max(0.0, -dot(r, N)) * 1.2); vec4 rk = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a4 = min(rk.x * rk.x, exp2(-9.28 * nv)) * rk.x + rk.y; vec3 spec = f0 * (-1.04 * a4 + rk.z) + (1.04 * a4 + rk.w);
  vec3 near = lightOf(cube(vR + N * uDim / uVol.xyz * 0.55, normalize(r + N * 0.2))) * (metal > 0.5 ? 0.8 : 0.5), R = room(vR, r, rough, near); float so = mix(clamp(L.a * 1.1, 0.25, 1.0), 1.0, 0.35) * mix(ao, 1.0, 0.25);
  vec3 sh = normalize(uSunD + eye); float sp = sunny > 0.0 ? pow(max(dot(n, sh), 0.0), 2.0 / (rough * rough * rough * rough + 0.002)) * min(40.0, 0.3 / (rough * rough * rough * rough + 0.004)) : 0.0;
  gl_FragColor = vec4(alb * (1.0 - metal) * (E * ao + uSunC * sunny) + spec * (R * so + uSunC * sp * sunny), 1.0); }
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
#endif`;

export function createRoomMaterials(THREE, { aniso = 8, dir = 'assets/world/', wear = null, wearUrl = 'assets/pbr/wear.webp', patina = null, patinaUrl = 'assets/pbr/' } = {}) {
  let sheets = null, print = null; const mt = NAMES.map(n => { const [m, tint] = SHEET[n], f = FEEL[n] || [1, 0, 1]; return new THREE.Vector4(1 / m, f[0], f[1], Math.round(f[2] * 10) + (tint ? 0 : 0.75)); }), mc = NAMES.map(n => new THREE.Vector4(SHEET[n][2], SHEET[n][3], SHEET[n][4], 0));
  const ages = NAMES.map(n => new THREE.Vector4(...AGE[n]));
  const array = (px, srgb) => { const S = px.width / 4, rows = px.height / S, d = new Uint8Array(S * S * 4 * COUNT); for (let c = 0; c < COUNT && c < rows * 4; c++) for (let y = 0; y < S; y++) { const a = (((c >> 2) * S + y) * px.width + (c % 4) * S) * 4; d.set(px.data.subarray(a, a + S * 4), (c * S + y) * S * 4); } const t = new THREE.DataArrayTexture(d, S, S, COUNT); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; };
  const shared = { uTime: { value: 0 }, uLampC: { value: new THREE.Color(1, 0.97, 0.92) }, uSkyC: { value: new THREE.Color(1.6, 1.8, 2.0) }, uSunC: { value: new THREE.Color(0, 0, 0) }, uSunW: new THREE.Vector3(0, 1, 0) };
  const old = () => { const t = wear && wear(); return t || new Promise((ok, no) => new THREE.TextureLoader().load(wearUrl, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; ok(t); }, undefined, no)); }; // the wear map: the streets' and walls' own one if they've loaded it
  let grime = patina && patina(); const dust = () => { if (grime) return grime.ready; grime = { A: { value: null }, B: { value: null } }; return Promise.all(['A', 'B'].map(k => new Promise((ok, no) => new THREE.TextureLoader().load(patinaUrl + 'patina_' + k.toLowerCase() + '.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; grime[k].value = t; ok(); }, undefined, no)))); }; // scratches, dust and finger marks: the same scans the world outside wears (src/patina.js)
  const RM = {
    load() { return sheets || (sheets = Promise.all(['rooms_c.webp', 'rooms_n.webp'].map(f => imagePixels(dir + f)).concat(old(), dust())).then(([c, n, w]) => (RM.C = array(c, true), RM.N = array(n, false), RM.W = w, RM))); },
    print(tex, cells) { print = { tex, cells: cells.map(c => new THREE.Vector4(...c)) }; while (print.cells.length < 200) print.cells.push(new THREE.Vector4()); }, // (src/world/roomprint.js)
    get ready() { return !!RM.C && !!print; }, shared,
    // the day outside: how bright the sky and the sun are (0..), the way to the sun (world)
    day(sky, sun, dir) { shared.uSkyC.value.copy(sky); shared.uSunC.value.copy(sun); shared.uSunW.copy(dir); },
    // o: { W, H, D, wall, floor, ceil, tone (the other tile's colour), lat: [x, z of the first lamp, across, along, count x, count z], pan: [half width, half length, round, brightness], win: [x0, x1, y0, y1], lamp, warm, light (bake's) }
    room(o) {
      const L = o.light, vol = (d, w, h, z, f) => { const t = new THREE.Data3DTexture(d, w, h, z); t.format = f; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; }, V3 = c => new THREE.Vector3(...rgbOf(c)), ao = new THREE.DataTexture(L.ao, L.fx, L.fz, THREE.RedFormat); ao.unpackAlignment = 1; ao.minFilter = ao.magFilter = THREE.LinearFilter; ao.needsUpdate = true;
      const lamp = new THREE.Color(...(o.lamp || [1, 0.97, 0.92])), U = { uTime: shared.uTime, uWear: { value: RM.W }, uPA: grime.A, uPB: grime.B, uAge: { value: ages }, uWr: { value: new THREE.Vector4(...(o.wear || [0.5, 0, 0, o.W / 2])) }, tC: { value: RM.C }, tN: { value: RM.N }, tP: { value: print.tex }, uMt: { value: mt }, uMc: { value: mc }, uCell: { value: print.cells }, tAO: { value: ao }, tL: { value: vol(L.data, L.nx, L.ny, L.nz * 6, THREE.RGBAFormat) }, tO: { value: vol(L.occ, L.nx, L.ny, L.nz, THREE.RedFormat) }, uDim: { value: new THREE.Vector3(o.W, o.H, o.D) }, uVol: { value: new THREE.Vector4(L.nx, L.ny, L.nz, (o.lat[4] - 1) + 64 * (o.lat[5] - 1)) },
        uLampC: { value: lamp }, uSkyC: shared.uSkyC, uSunC: shared.uSunC, uWarmC: { value: new THREE.Color(...(o.warm || [1, 0.72, 0.42])) }, uWall: { value: V3(o.wall) }, uFloor: { value: V3(o.floor) }, uCeil: { value: V3(o.ceil) }, uTone: { value: V3(o.tone ?? 0xffffff) }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uCarA: { value: new THREE.Vector4(0, 0, 1, 0) }, uCarB: { value: new THREE.Vector4(2.2, 0.9, 0, 0) }, uLat: { value: new THREE.Vector4(...o.lat.slice(0, 4)) }, uPan: { value: new THREE.Vector4(...o.pan) }, uWins: { value: [0, 1, 2].map(k => new THREE.Vector4(...(o.wins[k] || [9e3, -9e3, 9e3, -9e3]))) }, uFade: { value: 1 } };
      const mk = (glass, side, to) => { const V = to ? { ...U, uTo: { value: to } } : side ? { ...U, uHole: { value: [] }, uHoles: { value: 0 }, uMx: { value: side === 'L' ? 0 : o.W } } : U; if (side) { const h = o.mirrors.filter(q => q.side === side).slice(0, 8); V.uHoles.value = h.length; for (let k = 0; k < 8; k++) V.uHole.value.push(h[k] ? new THREE.Vector4(h[k].a, h[k].b, h[k].y0, h[k].y1) : new THREE.Vector4()); }
        return new THREE.ShaderMaterial({ name: glass ? 'roomglass' : side ? 'roommirror' : 'room', vertexShader: VERT, fragmentShader: FRAG, uniforms: V, defines: { CELLS: 200, ...(glass ? { GLASS: 1 } : side ? { MIRROR: 1 } : to ? { MOVES: 1 } : {}) }, transparent: glass, depthWrite: !glass, side: glass ? THREE.DoubleSide : THREE.FrontSide }); };
      const solid = mk(false), glass = mk(true), mirror = ['L', 'R'].filter(q => (o.mirrors || []).some(h => h.side === q)).map(q => [q, mk(false, q)]);
      return { solid, glass, mirror, U, car(x, z, ux, uz, hl, hw, on = 1) { U.uCarA.value.set(x, z, ux, uz); U.uCarB.value.set(hl, hw, on, 0); }, moving: to => mk(false, null, to), sun(m) { const e = m.elements, d = shared.uSunW; U.uSunD.value.set(e[0] * d.x + e[1] * d.y + e[2] * d.z, e[4] * d.x + e[5] * d.y + e[6] * d.z, e[8] * d.x + e[9] * d.y + e[10] * d.z); }, dispose() { U.tL.value.dispose(); U.tO.value.dispose(); ao.dispose(); for (const m of [solid, glass, ...mirror.map(q => q[1])]) m.dispose(); } };
    },
  };
  return RM;
}
