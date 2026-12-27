// Signs as things: a plate with its edge, bolts and back, letters off the type sheet (src/world/signtype.js), and the years on all of it. One material draws
// every kind: sheeting on aluminium, lit plastic, routed wood, enamel, vinyl, paint on a wall, channel letters with real depth, neon tube.
//   const K = createSignKit(THREE, { T, atlas })     T: createType(...); atlas: a texture of drawn faces, or null
//   const B = K.builder(), s = B.sign({ x, y, z, fx, fz, w, h, seed, age, cls })       (x, y, z): the middle of its lower edge; fx, fz: the way it faces
//     s.plate({ bg, line, r, bi, bw })   s.face(rect, shape)   s.text('OPEN', { font, cap, x, y, col })   s.icon('taco', { x, y, s, col })   s.box(...)
//   K.mesh(B) -> THREE.Mesh or null. K.U.night: 0 to 1
// Wear goes by the sign's own seed, so a sign looks the same on every screen and every visit. `age` runs from 0 (put up last week) to 1 (a wreck that can still
// be read): sun takes the reds first, then the yellows; colours go chalky; dust gathers low; rain draws lines down from the top and rust down from the bolts;
// scratches, a sticker or what is left of one, dents, a few bullet dents on a lonely road, a crack or a hole in a plastic face, a dead tube behind it.
import { retro } from './retro.js';
// what a sign is made of
export const CLS = { sheet: 0, plastic: 1, wood: 2, enamel: 3, vinyl: 4, wall: 5, coro: 6, chalk: 7, ply: 8, glass: 9 };
// what a piece of it is
const PLATE = 0, PRINT = 1, CHANNEL = 2, NEON = 3, FACE = 4, BACK = 5, EDGE = 6, CARVE = 7, SHADE = 8;
export const hash2 = (x, z, k = 0) => { let n = Math.imul(Math.round(x * 4) | 0, 374761393) ^ Math.imul(Math.round(z * 4) | 0, 668265263) ^ Math.imul(k + 11 | 0, 1274126177); n = Math.imul(n ^ n >>> 15, 2246822519); n = Math.imul(n ^ n >>> 13, 3266489917); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const HEX = new Map(), rgb = c => { if (Array.isArray(c)) return c; let v = HEX.get(c); if (!v) { const n = parseInt(c.slice(1), 16); HEX.set(c, v = [n >> 16 & 255, n >> 8 & 255, n & 255]); } return v; };
// the outlines a plate can be cut to, inside a unit square (y up)
const ring = (P, r, n = 3) => { const o = []; P.forEach((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), A = [p[0] + (a[0] - p[0]) / da * r, p[1] + (a[1] - p[1]) / da * r], C = [p[0] + (b[0] - p[0]) / db * r, p[1] + (b[1] - p[1]) / db * r]; for (let k = 0; k <= n; k++) { const t = k / n; o.push([(1 - t) * (1 - t) * A[0] + 2 * t * (1 - t) * p[0] + t * t * C[0], (1 - t) * (1 - t) * A[1] + 2 * t * (1 - t) * p[1] + t * t * C[1]]); } }); return o; };
const T8 = Math.tan(Math.PI / 8) / 2;
export const SHAPES = {
  rect: () => ring([[0, 0], [1, 0], [1, 1], [0, 1]], 0.045), sharp: () => [[0, 0], [1, 0], [1, 1], [0, 1]], cutout: () => [[0, 0], [1, 0], [1, 1], [0, 1]], // cutout: by the picture's own alpha
  oct: () => [[0.5 - T8, 0], [0.5 + T8, 0], [1, 0.5 - T8], [1, 0.5 + T8], [0.5 + T8, 1], [0.5 - T8, 1], [0, 0.5 + T8], [0, 0.5 - T8]],
  dia: () => ring([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], 0.05), pent: () => ring([[0, 0], [1, 0], [1, 0.56], [0.5, 1], [0, 0.56]], 0.04), tri: () => ring([[0.5, 0], [1, 1], [0, 1]], 0.07, 4),
  round: () => Array.from({ length: 28 }, (_, i) => [0.5 + Math.cos(i / 28 * Math.PI * 2) * 0.5, 0.5 + Math.sin(i / 28 * Math.PI * 2) * 0.5]),
};
const cutOf = new Map(), shape = k => cutOf.get(k) || (cutOf.set(k, SHAPES[k]()), cutOf.get(k));

export function createSignKit(THREE, { T, atlas = null, bright = 1 } = {}) {
  const U = { night: { value: 0 }, type: { value: T.tex }, shSun: { value: new THREE.Vector3(0.4, 0.8, 0.45) }, time: { value: 0 } }, K = T.EM;
  // ---------------- pieces into arrays
  class Builder {
    constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.a = []; this.c = []; this.d = []; this.q = []; this.r = []; this.ix = []; this.V = 0; this.fonts = new Set(); }
    v(P, N, u, v, l, a, c, d, q, r) { this.p.push(P[0], P[1], P[2]); this.n.push(N[0], N[1], N[2]); this.uv.push(u, v); this.l.push(l[0], l[1], l[2], l[3]); this.a.push(a[0], a[1], a[2], a[3]); this.c.push(c[0], c[1], c[2], c[3] ?? 0); this.d.push(d[0], d[1], d[2], d[3] ?? 0); this.q.push(q[0], q[1], q[2], q[3]); this.r.push(r[0], r[1], r[2], r[3]); return this.V++; }
    sign(o) { return new Sign(this, o); }
    get length() { return this.V; }
  }
  const Z4 = [0, 0, 0, 0], BLACK = [16, 16, 16, 0];
  class Sign {
    // lean: how far it leans to one side, tip: back (radians); bolts: 0 none, 1 on one post, 2 at the corners, 3 on two posts, 4 grommets
    constructor(B, { x, y, z, fx, fz, w, h, seed = 0.5, age = 0.4, cls = 0, lean = 0, tip = 0, bolts = 0, off = 0, shot = 0, lit = 0 }) {
      const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L; this.B = B; this.w = w; this.h = h; const ct = Math.cos(tip), st = Math.sin(tip), cl = Math.cos(lean), sl = Math.sin(lean), r = [fz, 0, -fx], u = [-fx * st, ct, -fz * st], n = [fx * ct, st, fz * ct];
      this.R = [r[0] * cl + u[0] * sl, r[1] * cl + u[1] * sl, r[2] * cl + u[2] * sl]; this.Up = [u[0] * cl - r[0] * sl, u[1] * cl - r[1] * sl, u[2] * cl - r[2] * sl]; this.N = n; this.o = [x + n[0] * off, y, z + n[2] * off]; this.K = [cls, seed, age, bolts + shot * 8]; this.lit = lit; this.z = 0; }
    at(x, y, d = 0) { const { o, R, Up, N } = this, a = x - this.w / 2; return [o[0] + R[0] * a + Up[0] * y + N[0] * d, o[1] + R[1] * a + Up[1] * y + N[1] * d, o[2] + R[2] * a + Up[2] * y + N[2] * d]; }
    a(kind, layer) { return [kind + this.K[0] * 16, layer, this.K[1], this.K[2]]; }
    quad(kind, layer, x0, y0, x1, y1, uv, c, d, q, r, dz = 0, N = this.N) { const { B, w, h } = this, A = this.a(kind, layer), C = [...rgb(c).slice(0, 3), c[3] ?? this.lit * 255], D = [...rgb(d).slice(0, 3), this.K[3]]; const i = [[x0, y0, uv[0], uv[1]], [x1, y0, uv[2], uv[1]], [x1, y1, uv[2], uv[3]], [x0, y1, uv[0], uv[3]]].map(([x, y, u, v]) => B.v(this.at(x, y, dz), N, u, v, [x, y, w, h], A, C, D, q, r)); B.ix.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this; }
    // a plate: bg its colour, line the border's; r corner, bi how far in the border starts, bw its width (metres). part: [x0, y0, x1, y1] for a smaller one laid on it
    plate({ bg = '#ffffff', line = bg, r = 0.02, bi = 0, bw = 0, part = null, layer = 0, back = true, edge = 0, cut = 'soft', dz = 0, warp = 0 } = {}) { const [x0, y0, x1, y1] = part || [0, 0, this.w, this.h]; this.quad(PLATE, layer, x0, y0, x1, y1, [0, 0, 1, 1], bg, line, [r, bi, bw, warp], [x0, y0, x1, y1], dz); if (back && !part) this.back('rect'); if (edge) this.rim('sharp', edge, bg); return this; }
    // a face drawn on the sheet, cut to its outline
    face([X, Y, W, H], S, cut = 'rect', back = true, dz = 0) { const { B, w, h } = this, P = shape(cut), A = this.a(FACE, 0), C = [255, 255, 255, this.lit * 255], D = [0, 0, 0, this.K[3]], i0 = B.V, q = [0, 0, 0, 0]; for (const [u, v] of P) B.v(this.at(u * w, v * h, dz), this.N, (X + 0.75 + u * (W - 1.5)) / S, 1 - (Y + H - 0.75 - v * (H - 1.5)) / S, [u * w, v * h, w, h], A, C, D, q, Z4); for (let i = 1; i < P.length - 1; i++) B.ix.push(i0, i0 + i, i0 + i + 1); if (back) this.back(cut, 0.004, cut === 'cutout' ? [X / S, 1 - (Y + H) / S, W / S, H / S] : null); return this; }
    back(cut = 'rect', t = 0.004, m = null) { const { B, w, h } = this, P = shape(cut), A = this.a(BACK, 0), i0 = B.V, N = this.N.map(v => -v); for (const [u, v] of P) B.v(this.at(u * w, v * h, -t), N, m ? m[0] + u * m[2] : 0, m ? m[1] + v * m[3] : 0, [u * w, v * h, w, h], A, [150, 153, 156, 0], [0, 0, 0, this.K[3]], Z4, Z4); for (let i = 1; i < P.length - 1; i++) B.ix.push(i0, i0 + i + 1, i0 + i); return this; }
    // the plate's edge, t thick (metres), behind the face
    rim(cut = 'rect', t = 0.004, col = '#a9adb0') { const { B, w, h } = this, P = shape(cut), A = this.a(EDGE, 0), C = [...rgb(col).slice(0, 3), 0], D = [0, 0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = (b[1] - a[1]) * h, ey = -(b[0] - a[0]) * w, l = Math.hypot(ex, ey) || 1, N = [0, 1, 2].map(k => (this.R[k] * ex + this.Up[k] * ey) / l), k = [this.at(a[0] * w, a[1] * h), this.at(a[0] * w, a[1] * h, -t), this.at(b[0] * w, b[1] * h, -t), this.at(b[0] * w, b[1] * h)].map((p, j) => B.v(p, N, 0, 0, [(j < 2 ? a : b)[0] * w, (j < 2 ? a : b)[1] * h, w, h], A, C, D, Z4, Z4)); B.ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); } return this; }
    // a box in the sign's own frame: x0..x1, y0..y1, z0..z1 (z out of the face); a cabinet's case, a post, a raceway, a frame
    box(x0, y0, z0, x1, y1, z1, col, cls = null, faces = 63) { const { B, w, h } = this, k0 = this.K[0]; if (cls !== null) this.K[0] = cls; const A = this.a(EDGE, 0), C = [...rgb(col).slice(0, 3), 0], D = [0, 0, 0, 0], X = [x0, x1], Y = [y0, y1], Zz = [z0, z1], neg = v => v.map(q => -q);
      const f = (bit, N, c) => { if (!(faces & bit)) return; const i = c.map(([a, b, e]) => B.v(this.at(X[a], Y[b], Zz[e]), N, 0, 0, [bit & 12 ? Zz[e] : X[a], bit & 48 ? Zz[e] : Y[b], w, h], A, C, D, Z4, Z4)); B.ix.push(i[0], i[1], i[2], i[0], i[2], i[3]); };
      f(1, this.N, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]); f(2, neg(this.N), [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]); f(4, this.R, [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]); f(8, neg(this.R), [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]); f(16, this.Up, [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]); f(32, neg(this.Up), [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]); this.K[0] = k0; return this; }
    // the post it stands on, up from the ground at the sign's foot: 'tube' (galvanised square tube, a hole to the inch), 'round' (aluminium, 2 7/8 in), 'wood' (a 4 by 4)
    post(kind, y1, { x = this.w / 2, y0 = -0.35, z = -0.03, r = 0 } = {}) { const { B, R, N } = this, sq = kind !== 'round', hw = r || (kind === 'tube' ? 0.0222 : kind === 'wood' ? 0.0445 : 0.0365), k0 = this.K[0]; this.K[0] = kind === 'wood' ? 2 : 0; const A = this.a(EDGE, 0), C = [...(kind === 'wood' ? [150, 128, 100] : kind === 'round' ? [176, 180, 182] : [158, 162, 164]), 0], n = sq ? 4 : 10, D = [0, 0, 0, 0], zc = z - (sq ? hw : hw);
      for (let i = 0; i < n; i++) { const a0 = (i - 0.5) / n * Math.PI * 2, a1 = (i + 0.5) / n * Math.PI * 2, am = i / n * Math.PI * 2, k = sq ? hw * Math.SQRT2 : hw, P = (a, y) => this.at(x + Math.sin(a) * k, y, zc + Math.cos(a) * k), Nn = a => [0, 1, 2].map(j => R[j] * Math.sin(a) + N[j] * Math.cos(a)), n0 = Nn(sq ? am : a0), n1 = Nn(sq ? am : a1), u0 = sq ? -hw : (i - 0.5) / n * hw * 6.28, u1 = sq ? hw : (i + 0.5) / n * hw * 6.28, Q = [kind === 'tube' ? 1 : kind === 'wood' ? 2 : 3, hw, 0, 0], v = (p, m, u, y) => B.v(p, m, 0, 0, [u, y, 0.2, y1], A, C, D, Q, Z4), j = [v(P(a0, y0), n0, u0, y0), v(P(a1, y0), n1, u1, y0), v(P(a1, y1), n1, u1, y1), v(P(a0, y1), n0, u0, y1)]; B.ix.push(j[0], j[1], j[2], j[0], j[2], j[3]); }
      { const c = [], Q = [3, hw, 0, 0]; for (let i = 0; i < n; i++) { const a = (i - 0.5) / n * Math.PI * 2, k = sq ? hw * Math.SQRT2 : hw; c.push(B.v(this.at(x + Math.sin(a) * k, y1, zc + Math.cos(a) * k), this.Up, 0, 0, [0, y1, 0.2, y1], A, C, D, Q, Z4)); } for (let i = 1; i < n - 1; i++) B.ix.push(c[0], c[i], c[i + 1]); } this.K[0] = k0; return this; }
    glyph(kind, layer, q, x, y, kx, ky, c, d, p3, dz, arc) { const S = [T.W, T.H], x0 = x + q.ox * kx, y1 = y + q.oy * ky, w = q.w * kx, h = q.h * ky, R = [q.u / S[0], q.v / S[1], (q.u + q.w) / S[0], (q.v + q.h) / S[1]], m = [ky, p3[0] || 0, p3[1] || 0, p3[2] || 0];
      if (!arc) return this.quad(kind, layer, x0, y1 - h, x0 + w, y1, [R[0], R[3], R[2], R[1]], c, d, m, R, dz);
      const { B } = this, A = this.a(kind, layer), C = [...rgb(c).slice(0, 3), c[3] ?? this.lit * 255], D = [...rgb(d).slice(0, 3), this.K[3]], ca = Math.cos(arc[2]), sa = Math.sin(arc[2]), i = [[x0, y1 - h, R[0], R[3]], [x0 + w, y1 - h, R[2], R[3]], [x0 + w, y1, R[2], R[1]], [x0, y1, R[0], R[1]]].map(([a, b, u, v]) => { const X = arc[0] + (a - x) * ca - (b - y) * sa, Y = arc[1] + (a - x) * sa + (b - y) * ca; return B.v(this.at(X, Y, dz), this.N, u, v, [X, Y, this.w, this.h], A, C, D, m, R); }); B.ix.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this; }
    // words. x: the middle (al 'c'), the left ('l') or the right ('r'); y: the base line; cap: the capitals' height; max: no wider; col: ink; out, ow: an outline and its width;
    // as: 'print', 'channel' (depth, ret: its sides), 'neon', 'carve'; bend: a radius, for words on a curve; dead: the letter that has gone dark. far: skip it if it can't be read from there
    text(s, { font = 'road', cap = 0.1, x = this.w / 2, y = 0, al = 'c', col = '#ffffff', max = 0, sp = 0, out = null, ow = 0, as = 'print', depth = 0.1, ret = '#22201e', layer = 2, bend = 0, dead = -1, dz = 0, lit = null, rise = 0 } = {}) {
      this.B.fonts.add(font); const q = T.set(font, s, { cap, sp, max }), x0 = al === 'l' ? x : al === 'r' ? x - q.w : x - q.w / 2, kind = as === 'channel' ? CHANNEL : as === 'neon' ? NEON : as === 'carve' ? CARVE : PRINT, c = [...rgb(col), (lit ?? this.lit) * 255];
      for (const l of q.L) { const px = x0 + l.x, off = l.i === dead ? 1 : 0; let arc = null; if (bend) { const a = -(px - x) / bend; arc = [x + Math.sin(-a) * bend, y + (Math.cos(a) - 1) * bend, a]; } else if (rise) arc = [px, y + (px - x) * rise, Math.atan(rise)]; this.glyph(kind, layer, l.g, px, y, l.kx, l.ky, c, out || ret, kind === CHANNEL || kind === NEON ? [depth, off] : [out ? ow || cap * 0.06 : 0, off], dz, arc); }
      this.last = q; return this; }
    wide(s, o) { return T.set(o.font || 'road', s, o).w; }
    // a picture, s across, its middle at (x, y)
    icon(name, { x = this.w / 2, y = this.h / 2, s = 0.1, col = '#ffffff', out = null, ow = 0, as = 'print', depth = 0.1, ret = '#22201e', layer = 2, dz = 0, lit = null, flip = false, turn = 0 } = {}) { const q = T.icon(name); if (!q) return this; const k = s / q.box, kind = as === 'channel' ? CHANNEL : as === 'neon' ? NEON : as === 'carve' ? CARVE : PRINT, c = [...rgb(col), (lit ?? this.lit) * 255], p3 = kind === CHANNEL || kind === NEON ? [depth, 0] : [out ? ow || s * 0.03 : 0, 0];
      if (turn) { const ca = Math.cos(turn), sa = Math.sin(turn), X = x + (-s / 2) * ca - (-s / 2) * sa, Y = y + (-s / 2) * sa + (-s / 2) * ca; return this.glyph(kind, layer, q, x - s / 2, y - s / 2, k, k, c, out || ret, p3, dz, [X, Y, turn]); }
      if (flip) { const S = [T.W, T.H], w = q.w * k, h = q.h * k; return this.quad(kind, layer, x - w / 2, y - h / 2, x + w / 2, y + h / 2, [(q.u + q.w) / S[0], (q.v + q.h) / S[1], q.u / S[0], q.v / S[1]], c, out || ret, [k, p3[0], p3[1], 0], [q.u / S[0], q.v / S[1], (q.u + q.w) / S[0], (q.v + q.h) / S[1]], dz); }
      return this.glyph(kind, layer, q, x - s / 2, y - s / 2, k, k, c, out || ret, p3, dz); }
  }

  // ---------------- the material
  const make = (map, relief) => { const m = new THREE.MeshStandardMaterial({ map: map || white, roughness: 0.5, metalness: 0, transparent: true, premultipliedAlpha: true, side: THREE.FrontSide }); m.name = relief ? 'sign-letters' : 'signs'; m.userData.patina = { style: 'none', grain: 0.12, dust: 0.25, hair: 0.25, marks: 0.2 }; m.userData.relief = relief;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uSgNight: U.night, uSgType: U.type, uSgSun: U.shSun, uSgTime: U.time });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${relief ? '#define SG_RELIEF\n' : ''}#define SG_EM ${K.toFixed(1)}\n#define SG_PAD ${T.PAD.toFixed(1)}\n#define SG_W ${T.W.toFixed(1)}\n#define SG_H ${T.H.toFixed(1)}\n` + FRAG_PARS)
        .replace('#include <map_fragment>', FRAG_MAIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sgRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sgMetal;')
        .replace('#include <normal_fragment_maps>', `{ vec3 sR = normalize(vSgR), sU = normalize(vSgU); normal = normalize(normal - (sgSlope.x * sR + sgSlope.y * sU) * faceDirection); }\n#include <normal_fragment_maps>`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 q = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.004)); float e = max(q.r, max(q.g, q.b)), k = 0.75, o = e > k ? k + 0.4 * (1.0 - exp((k - e) / 2.0)) : e; reflectedLight.directDiffuse *= mix(1.0, o / max(e, 1e-4), uSgNight); reflectedLight.directSpecular *= mix(1.0, 0.25, uSgNight); }`) // by night your own lamps can't burn the words out: the light is held back, not the colour, so black stays black
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = sgEmit;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb += sgGlow;');
      retro(sh, 'sgRetro'); };
    m.customProgramCacheKey = () => 'signkit4' + (relief ? 'r' : ''); return m; };
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true;
  const mat = make(atlas, false); let rel = null;
  return { T, U, CLS, mat, get relief() { return rel || (rel = make(atlas, true)); }, make, builder: () => new Builder(), setAtlas(t) { mat.map = t; if (rel) rel.map = t; },
    geometry(B) { if (!B.V) return null; const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)), b = (n, a) => g.setAttribute(n, new THREE.BufferAttribute(Uint8Array.from(a, v => Math.max(0, Math.min(255, Math.round(v)))), 4, true)); f('position', B.p, 3); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from({ length: B.V * 4 }, (_, i) => i % 4 < 3 ? Math.round(B.n[(i >> 2) * 3 + i % 4] * 127) : 0), 4, true)); f('uv', B.uv, 2); f('sgL', B.l, 4); f('sgA', B.a, 4); b('sgC', B.c); b('sgD', B.d); f('sgQ', B.q, 4); f('sgR', B.r, 4); g.setIndex(B.V < 65536 ? new THREE.BufferAttribute(new Uint16Array(B.ix), 1) : new THREE.BufferAttribute(new Uint32Array(B.ix), 1)); g.computeBoundingSphere(); return g; },
    mesh(B, { relief = false, name = 'signs', cast = !relief } = {}) { const g = this.geometry(B); if (!g) return null; const m = new THREE.Mesh(g, relief ? this.relief : mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; } };
}

const VERT_PARS = /* glsl */`
attribute vec4 sgL, sgA, sgC, sgD, sgQ, sgR; varying vec4 vSgL, vSgC, vSgD; flat varying vec4 vSgA, vSgQ, vSgBox; varying vec3 vSgR, vSgU, vSgW, vSgN;`;
const VERT_MAIN = /* glsl */`
vSgL = sgL; vSgA = sgA; vSgQ = sgQ; vSgBox = sgR; vSgC = vec4(pow(sgC.rgb, vec3(2.2)), sgC.a); vSgD = vec4(pow(sgD.rgb, vec3(2.2)), sgD.a * 255.0);
{ vec3 gN = normalize((modelMatrix * vec4(normal, 0.0)).xyz), gR = abs(gN.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(gN.z, 0.0, -gN.x)), gU = cross(gN, gR); vSgN = gN; vSgR = (viewMatrix * vec4(gR, 0.0)).xyz; vSgU = (viewMatrix * vec4(gU, 0.0)).xyz;
  vec3 gW = (modelMatrix * vec4(position, 1.0)).xyz; vSgW = gW; transformed += normal * sgA.y * (0.0012 + distance(gW, cameraPosition) * 3.0e-5); }`;
// a cheap, even hash; soft noise; and the same over a few sizes
const FRAG_PARS = /* glsl */`
uniform float uSgNight, uSgTime; uniform sampler2D uSgType; uniform vec3 uSgSun; varying vec4 vSgL, vSgC, vSgD; flat varying vec4 vSgA, vSgQ, vSgBox; varying vec3 vSgR, vSgU, vSgW, vSgN;
float sgRough = 0.5, sgMetal = 0.0, sgRetro = 0.0; vec3 sgEmit = vec3(0.0), sgGlow = vec3(0.0); vec2 sgSlope = vec2(0.0);
float sgH(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float sgN(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(sgH(i), sgH(i + vec2(1.0, 0.0)), f.x), mix(sgH(i + vec2(0.0, 1.0)), sgH(i + vec2(1.0, 1.0)), f.x), f.y); }
float sgF(vec2 p) { return sgN(p) * 0.52 + sgN(p * 2.13 + 7.7) * 0.29 + sgN(p * 4.37 + 3.1) * 0.19; }
// distance to a letter's edge in metres, positive inside. uv: on the sheet
float sgD(vec2 uv) { return (texture2D(uSgType, uv).r * 255.0 - 128.0) * (SG_PAD / 127.0) * vSgQ.x; }
// how much of this pixel an edge at distance d covers
float sgCov(float d, float px) { vec2 g = vec2(dFdx(d), dFdy(d)); float w = clamp(length(g), px * 0.45, px * 1.6); return clamp(d / w + 0.5, 0.0, 1.0); }
float sgBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float sgSeg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 1e-6), 0.0, 1.0)); }
`;
const FRAG_MAIN = /* glsl */`
int sK = int(mod(vSgA.x, 16.0) + 0.5), sC = int(vSgA.x / 16.0 + 0.01); float sSeed = vSgA.z, sAge = vSgA.w, sLit = vSgC.a, sH = sSeed * 977.0;
vec2 sP = vSgL.xy, sS = vSgL.zw, sQ = sP + fract(vec2(sSeed * 61.7, sSeed * 37.3)) * 41.0; // on the sign, in metres; and the same moved about, so that no two signs wear alike
float sPx = max(1e-5, 0.7 * length(vec2(length(dFdx(sP)), length(dFdy(sP))))), sFine = 1.0 - smoothstep(0.0009, 0.004, sPx), sMid = 1.0 - smoothstep(0.004, 0.02, sPx); // a pixel's size here, and what is too fine to draw at it
float sh1 = sgH(vec2(sH, 3.0)), sh2 = sgH(vec2(sH, 5.0)), sh3 = sgH(vec2(sH, 9.0)), sh4 = sgH(vec2(sH, 14.0)), sh5 = sgH(vec2(sH, 21.0));
vec3 sCol = vSgC.rgb; float sA = 1.0, sInk = 0.0; bool sFace = true;
float sTube = 1.0; // a lit cabinet's lamps behind this spot
if (sC == 1) { float n = max(1.0, floor(sS.y / 0.3 + 0.5)), t = sP.y / sS.y * n, k = floor(t), dead = sAge > 0.5 && sh3 > 0.45 && n > 1.5 && k == floor(sh4 * n) ? 0.16 + 0.1 * step(0.86, sgH(vec2(floor(uSgTime * 11.0), k))) : 1.0; sTube = (0.72 + 0.36 * pow(abs(sin((fract(t)) * 3.14159)), 0.7)) * dead * (0.93 + 0.14 * sgH(vec2(k, sH))) * (0.82 + 0.18 * smoothstep(0.0, 0.12, min(sP.x, sS.x - sP.x))); }
if (sK == 4) { vec4 t = texture2D(map, vMapUv); if (t.a < 0.5) discard; sCol = t.rgb; }
else if (sK == 0) { vec2 b0 = vSgBox.xy, b1 = vSgBox.zw; vec2 hf = (b1 - b0) * 0.5; float d = -sgBox(sP - (b0 + b1) * 0.5, hf, vSgQ.x), c = sgCov(d - vSgQ.y, sPx) * sgCov(vSgQ.y + vSgQ.z - d, sPx); if (vSgQ.x > 0.0005) sA = sgCov(d, sPx); if (vSgQ.z > 0.0) sCol = mix(sCol, vSgD.rgb, c); }
else if (sK == 1 || sK == 7) { float d = sgD(vMapUv), far = smoothstep(0.7, 1.6, sPx / (vSgQ.x * SG_EM * 0.09)), ow = vSgQ.y, a = sgCov(d + ow, sPx); a = mix(a, clamp(0.5 + d / (vSgQ.x * SG_PAD) * 1.2, 0.0, 1.0) * 0.85, far); if (a < 0.004) discard; if (ow > 0.0) sCol = mix(vSgD.rgb, sCol, sgCov(d, sPx)); sA = a; sInk = 1.0; // letters
  if (sK == 7) { vec2 e = vec2(1.6) / vec2(SG_W, SG_H), g = vec2(sgD(vMapUv + vec2(e.x, 0.0)) - sgD(vMapUv - vec2(e.x, 0.0)), sgD(vMapUv - vec2(0.0, e.y)) - sgD(vMapUv + vec2(0.0, e.y))) / (3.2 * vSgQ.x); float w = 0.16 * SG_EM * vSgQ.x, v = 1.0 - smoothstep(0.0, w * 0.55, d); sgSlope += -g * 1.05 * v * step(0.0, d); sCol *= mix(1.0, 0.72, v * step(0.0, d) * 0.6); } } // a routed groove: its sides slope down to the middle
else if (sK == 5) { if (vMapUv.x > 0.0 && texture2D(map, vMapUv).a < 0.5) discard; sFace = false; sCol = vec3(0.50, 0.51, 0.52) * (0.86 + 0.2 * sgF(sQ * 9.0)); }
else if (sK == 6) { sFace = false; if (vSgQ.x > 0.5) { sS = vec2(0.2, 3.0); if (vSgQ.x < 1.5) { float ho = sgCov(0.0055 - length(vec2(sP.x, (fract(sP.y / 0.0254) - 0.5) * 0.0254)), sPx), m2 = smoothstep(0.004, 0.009, sPx); sCol *= 1.0 - mix(ho * 0.92, 0.14, m2); sCol *= 0.94 + 0.12 * sgF(sQ * 60.0); }
  float ft = smoothstep(0.45, 0.0, sP.y) * sAge; sCol = mix(sCol, vec3(0.24, 0.15, 0.09), ft * (0.25 + 0.6 * sgF(sQ * 22.0))); } }
#ifdef SG_RELIEF
float sDepth = gl_FragCoord.z;
if (sK == 2 || sK == 3) { // letters that stand off the wall: the line of sight is walked in from the front of the letter to the wall behind it, by the distance to the letter's edge
  vec3 sN = normalize(vSgN), rR = normalize(vec3(sN.z, 0.0, -sN.x)), rU = cross(sN, rR), vD = normalize(vSgW - cameraPosition); float into = max(-dot(vD, sN), 0.05); vec2 sl = vec2(dot(vD, rR), dot(vD, rU)) / into; // sideways, per metre in
  float dep = vSgQ.y, k = 1.0 / (vSgQ.x), t = 0.0, d = sgD(vMapUv); vec2 toUv = vec2(k / SG_W, -k / SG_H), uv = vMapUv; bool hit = d > 0.0; float cov = sgCov(d, sPx), sll = max(length(sl), 1e-3); vec3 tint = vSgC.rgb;
  float on = vSgQ.z > 0.5 ? 0.0 : 1.0; sInk = 1.0;
  if (sK == 3) { // a glass tube: white-hot along its middle, its colour round it, and its light on what is near
    float r = 0.05 * SG_EM * vSgQ.x, x = clamp(d / r, 0.0, 1.0); float day = 1.0 - uSgNight, lit = on * (sLit > 0.0 ? 1.0 : 0.0); sCol = mix(tint * 0.5 + 0.35, tint * 0.8 + 0.1, 0.5); sA = cov; sgSlope = vec2(0.0); sgEmit = lit * mix(tint * 1.8, tint * 1.1 + vec3(1.5), pow(x, 1.6)) * mix(0.75, 1.5, uSgNight) * cov; float g = exp(min(d, 0.0) / (r * 1.5)); sgGlow = lit * tint * g * g * (0.12 + 0.62 * uSgNight) * (1.0 - cov); if (cov < 0.003 && g < 0.03) discard; }
  else { bool side = false; if (!hit) { for (int i = 0; i < 12; i++) { t += max(-d, sPx * 0.4) / sll; if (t >= dep) break; uv = vMapUv + sl * t * toUv; if (uv.x < vSgBox.x || uv.x > vSgBox.z || uv.y < vSgBox.y || uv.y > vSgBox.w) { t = dep; break; } d = sgD(uv); if (d > -sPx * 0.15) { side = true; break; } } }
    vec2 e = vec2(1.0) / vec2(SG_W, SG_H), g = vec2(sgD(uv + vec2(e.x, 0.0)) - sgD(uv - vec2(e.x, 0.0)), sgD(uv - vec2(0.0, e.y)) - sgD(uv + vec2(0.0, e.y))); g = -normalize(g + 1e-7);
    float day = 1.0 - uSgNight, trim = max(0.012, 0.055 * SG_EM * vSgQ.x * 0.35);
    if (hit) { float rim = 1.0 - sgCov(d - trim, sPx); sCol = mix(tint, vSgD.rgb, rim); sA = side ? 1.0 : max(cov, 0.0); sgSlope += -g * rim * 0.35; float led = 0.8 + 0.28 * smoothstep(trim, trim * 4.0, d); sgEmit = on * sLit * tint * led * (1.0 - rim) * uSgNight * 2.1; sFace = rim < 0.5; }
    else if (side) { sCol = vSgD.rgb * mix(0.95, 0.42, t / dep); sA = 1.0; sFace = false; sgSlope = -g * 6.0; sgEmit = vec3(0.0); float zz = t; }
    else { // past the letter: its shadow on the wall by day, its glow there by night
      vec2 wl = sl * dep; vec3 ld = normalize(uSgSun); float into2 = dot(ld, sN); float shd = 0.0; if (into2 > 0.03) { vec2 st = vec2(dot(ld, rR), dot(ld, rU)) / into2; for (int i = 1; i <= 6; i++) { float q = dep * float(i) / 6.0; vec2 w = vMapUv + (wl + st * q) * toUv; if (w.x > vSgBox.x && w.x < vSgBox.z && w.y > vSgBox.y && w.y < vSgBox.w) shd = max(shd, smoothstep(-0.006, 0.006, sgD(w))); } }
      float w0 = sgD(clamp(vMapUv + wl * toUv, vSgBox.xy, vSgBox.zw)), ao = exp(min(w0, 0.0) / (dep * 0.5)); sCol = vec3(0.0); sA = max(shd * 0.62 * day, ao * 0.32); sgGlow = tint * on * sLit * uSgNight * ao * 0.16; sFace = false; t = dep; if (sA < 0.004 && uSgNight < 0.01) discard; }
    if (t > 0.0) { vec4 c = projectionMatrix * viewMatrix * vec4(vSgW + vD * (t / into) + sN * (t >= dep ? 0.004 : 0.0), 1.0); sDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0); }
    if (!hit && !side) { sgRough = 1.0; } } }
gl_FragDepth = sDepth;
#endif
// ---------------- the years
{ float ag = sAge, L = dot(sCol, vec3(0.2126, 0.7152, 0.0722)), edge = min(min(sP.x, sS.x - sP.x), min(sP.y, sS.y - sP.y)); bool plate = sK != 2 && sK != 3;
  sgRough = sC == 1 ? 0.3 : sC == 2 ? 0.72 : sC == 3 ? 0.4 : sC == 4 ? 0.5 : sC == 5 ? 0.9 : sC == 6 ? 0.55 : sC == 7 ? 0.8 : sC == 8 ? 0.85 : sC == 9 ? 0.25 : 0.42; float patch0 = sgF(sQ * 2.3), patch1 = sgF(sQ * 11.0);
  if (sFace) { // sun: the reds go pink, the yellows pale, the blues last; a black goes to grey
    float mx = max(sCol.r, max(sCol.g, sCol.b)) + 1e-4, red = clamp((sCol.r - max(sCol.g, sCol.b)) / mx, 0.0, 1.0), yel = clamp((min(sCol.r, sCol.g) - sCol.b) / mx, 0.0, 1.0) * (1.0 - red), sun = clamp(ag * (0.55 + 0.75 * sh1) * (0.75 + 0.5 * patch0), 0.0, 1.0), k = sun * sun * (0.10 + 0.52 * red + 0.20 * yel) + sun * 0.05;
    vec3 pale = mix(vec3(L), vec3(0.80, 0.76, 0.70), 0.42) + vec3(0.10, 0.02, 0.02) * red; if (sC != 5 && sC != 7) sCol = mix(sCol, pale, clamp(k, 0.0, 0.72)); sCol += vec3(0.022, 0.021, 0.019) * sun; sgRough = min(0.95, sgRough + 0.35 * sun); }
  if (sC == 0 && sFace) { sgRetro = 9.0 * (1.0 - 0.5 * ag); // sheeting: a fine honeycomb close by, and a seam that has lifted
    if (sFine > 0.0) { vec2 h = sP * 330.0; h.x += floor(h.y) * 0.5; vec2 f = abs(fract(h) - 0.5); sCol *= 1.0 - 0.07 * sFine * smoothstep(0.38, 0.5, max(f.x, f.y)); }
    if (ag > 0.6 && sMid > 0.0) { vec2 q = sQ * 46.0 + 0.7 * vec2(sgN(sQ * 90.0), sgN(sQ * 90.0 + 9.0)); float n1 = abs(sgN(q) - 0.5), n2 = abs(sgN(q * 2.3 + 5.0) - 0.5), cz = max(smoothstep(0.035, 0.0, n1), 0.7 * smoothstep(0.045, 0.0, n2)) * smoothstep(0.42, 0.7, patch0) * smoothstep(0.6, 0.95, ag); sCol = mix(sCol, vec3(0.42, 0.38, 0.32) * (0.5 + L), cz * 0.55 * sMid); } } // the oldest have crazed in the sun
  if (sC == 2 && sK == 6 && vSgQ.x > 1.5) { float gr = sgN(vec2(sQ.x * 210.0 + sgN(sQ * vec2(9.0, 2.4)) * 7.0, sQ.y * 5.0)), ck = smoothstep(0.86, 0.95, sgN(vec2(sQ.x * 90.0, sQ.y * 1.7))); sCol = mix(vec3(0.36, 0.30, 0.235), vec3(0.20, 0.155, 0.115), gr) * (1.0 - 0.7 * ck) * mix(vec3(1.06, 0.92, 0.74), vec3(0.98, 1.0, 1.02), sAge); sgRough = 0.88; }
  else if (sC == 2) { // wood: boards, their grain, and paint that has lifted along it
    float bn = max(1.0, floor(sS.y / 0.2 + 0.5)), by = sP.y / sS.y * bn, bk = floor(by), bf = fract(by), gr = sgN(vec2(sQ.x * 5.0 + bk * 17.0, sQ.y * 170.0 + sgN(sQ * vec2(2.4, 9.0)) * 7.0)) * 0.6 + sgN(vec2(sQ.x * 14.0, sQ.y * 420.0)) * 0.4 * sFine + 0.2 * (1.0 - sFine), seam = smoothstep(0.03, 0.0, min(bf, 1.0 - bf)) * step(1.5, bn);
    float lift = smoothstep(0.70 - 0.42 * ag, 0.86 - 0.36 * ag, gr * 0.45 + patch1 * 0.62 + 0.1 * smoothstep(0.1, 0.0, edge)) * (sInk > 0.5 ? 0.75 : 1.0); vec3 bare = mix(vec3(0.33, 0.27, 0.205), vec3(0.17, 0.13, 0.095), gr) * (0.85 + 0.3 * sgH(vec2(bk, sH))); if (sFace) sCol = mix(sCol * (0.86 + 0.24 * gr), bare, lift * smoothstep(0.12, 0.7, ag)); sCol *= 1.0 - 0.6 * seam * (1.0 - sInk * 0.4); sgSlope.y += (gr - 0.5) * 0.22 * sMid * (1.0 - 0.6 * sInk); sgRough = 0.82; }
  if (sC == 3 || sK == 5 || (sK == 6 && sC != 1 && sC != 2)) { // enamel: chips to the primer and the rust under it, most along the edges
    float c = sgF(sQ * 34.0) * 0.62 + sgF(sQ * 9.0) * 0.38, near = smoothstep(0.05, 0.0, edge) * 0.13, t = 0.86 - 0.20 * ag - near * ag, ch = smoothstep(t, t + 0.025, c) * step(0.12, ag), ru = sgF(sQ * 70.0); if (sC == 3) { sCol = mix(sCol, mix(vec3(0.24, 0.085, 0.03), vec3(0.09, 0.035, 0.018), ru), ch); sCol = mix(sCol, sCol * vec3(1.05, 0.72, 0.5), smoothstep(t - 0.05, t, c) * (1.0 - ch) * ag * 0.8); sgRough = mix(sgRough, 0.95, ch); } else if (sC == 0) { sCol *= 0.93 + 0.12 * sgN(sQ * 60.0) * sMid; sgMetal = 0.55; sgRough = 0.5; } }
  if (sC == 4) { float w = sgN(sQ * vec2(3.0, 1.2)) + 0.5 * sgN(sQ * vec2(9.0, 4.0)); sgSlope += vec2(dFdx(w), dFdy(w)) * 0.0 + vec2(cos(sQ.x * 7.0 + w * 5.0) * 0.14, sin(sQ.y * 9.0 + w * 4.0) * 0.06); sCol *= 0.9 + 0.13 * w; if (sFine > 0.0) sCol *= 1.0 - 0.05 * sFine * step(0.5, fract(sP.x * 420.0)) * step(0.5, fract(sP.y * 420.0)); }
  if (sC == 5 && sFace) { float c = patch1 * 0.6 + sgF(sQ * 27.0) * 0.4, k = smoothstep(0.80 - 0.42 * ag, 0.92 - 0.36 * ag, c); sA *= (1.0 - 0.94 * k) * (0.96 - 0.22 * ag); } // paint on a wall wears off where the wall stands proud
  if (sC == 6) sCol *= 1.0 - 0.07 * sMid * smoothstep(0.3, 0.5, abs(fract(sP.x * 210.0) - 0.5)); // twin-wall plastic: its flutes show
  if (sC == 7) { float w = sgF(sQ * vec2(3.0, 5.0)), s = sgN(vec2(sQ.x * 60.0 + sQ.y * 25.0, sQ.y * 5.0)); if (sInk < 0.5) sCol += vec3(0.06) * smoothstep(0.35, 0.8, w * 0.7 + s * 0.4); else sA *= 0.72 + 0.34 * sgN(sQ * 420.0) * sFine + 0.2 * (1.0 - sFine); }
  if (sC == 8) { float gr = sgN(vec2(sQ.x * 6.0, sQ.y * 90.0 + sgN(sQ * 3.0) * 9.0)); if (sInk < 0.5) sCol *= 0.8 + 0.32 * gr; else sA *= clamp(0.8 + 0.5 * sgN(sQ * vec2(60.0, 300.0)), 0.0, 1.0); }
  if (plate && sC != 9) {
    // dust, low down and where rain never gets; lines of dirt the rain has drawn from the top
    float low = smoothstep(min(0.3, sS.y * 0.45), 0.0, sP.y), dust = ag * (0.10 + 0.55 * low * (0.5 + 0.8 * patch1)) * (0.6 + 0.7 * patch0); vec3 dc = vec3(0.34, 0.265, 0.185); sCol = mix(sCol, dc, clamp(dust * (sC == 1 ? 0.4 : 0.62), 0.0, 0.7)); sgRough = mix(sgRough, 0.95, clamp(dust, 0.0, 0.8)); sgRetro *= 1.0 - 0.6 * dust;
    float x = sQ.x * 38.0, run = smoothstep(0.62, 0.92, sgN(vec2(x, sQ.y * 1.1)) * 0.75 + sgN(vec2(x * 2.7, sQ.y * 2.0)) * 0.35), down = smoothstep(sS.y * (0.15 + 0.7 * sgN(vec2(x * 0.4, 3.0))), 0.0, sS.y - sP.y); sCol = mix(sCol, sCol * vec3(0.46, 0.41, 0.35) + 0.008, run * down * ag * (0.25 + 0.35 * sh2) * sMid);
    // bolts, and the rust under them
    int bt = int(mod(vSgD.a, 8.0) + 0.5); if (sK != 6 && bt > 0) { vec2 c = sP; vec2 b = bt == 1 ? vec2(sS.x * 0.5, 0.0) : bt == 3 ? vec2(sS.x * (sP.x < sS.x * 0.5 ? 0.2 : 0.8), 0.0) : vec2(sP.x < sS.x * 0.5 ? min(0.045, sS.x * 0.06) : sS.x - min(0.045, sS.x * 0.06), 0.0); float in1 = bt == 1 || bt == 3 ? min(0.075, sS.y * 0.12) : min(0.045, sS.y * 0.08), top = sS.y - in1; float r = bt == 4 ? 0.012 : 0.0085;
      for (int i = 0; i < 2; i++) { b.y = i == 0 ? top : in1; vec2 e = sP - b; float dd = length(e), wob = (sgN(vec2(sQ.y * 26.0, 5.0 + float(i))) - 0.5) * 0.012, ln = (0.05 + 0.3 * sgH(vec2(sH, 40.0 + float(i) + step(0.5, sP.x / sS.x) * 2.0))) * ag * 1.3, fall = -e.y; float st = step(0.0, fall) * exp(-pow((e.x + wob) / (0.0055 + 0.02 * fall), 2.0)) * clamp(1.0 - fall / max(ln, 0.01), 0.0, 1.0) * (0.55 + 0.6 * sgN(vec2(sQ.x * 260.0, sQ.y * 14.0))), halo = exp(-max(dd - r, 0.0) / 0.005) * 0.5; float ru = clamp((st + halo) * smoothstep(0.22, 0.75, ag), 0.0, 0.92); sCol = mix(sCol, vec3(0.27, 0.095, 0.028), ru); sgRough = mix(sgRough, 0.9, ru); sgRetro *= 1.0 - ru;
        if (sK != 5) { float bo = sgCov(r - dd, sPx); if (bo > 0.0) { vec3 bc = mix(vec3(0.55, 0.56, 0.57), vec3(0.25, 0.10, 0.04), smoothstep(0.35, 0.9, ag) * sgN(sQ * 900.0)); sCol = mix(sCol, bc * (bt == 4 ? smoothstep(0.3, 0.6, dd / r) : 1.0), bo); sgMetal = 0.5 * bo; sgRetro *= 1.0 - bo; sgSlope += -e / r * 0.75 * bo * sFine; } sCol *= 1.0 - 0.5 * smoothstep(r * 1.9, r, length(e + vec2(-0.002, 0.004))) * (1.0 - bo) * sMid; } } }
    // scratches: keys, branches, whoever carried it here
    if (sFine > 0.0 && sFace) { float s = 0.0; for (int i = 0; i < 2; i++) { float z = i == 0 ? 3.1 : 6.3; vec2 q = sQ * z, c = floor(q); for (int j = 0; j < 2; j++) { vec2 k = c + vec2(float(j), 0.0) - vec2(0.0, 0.0); float h = sgH(k + 31.0 * float(i)); if (h > 1.0 - 0.55 * ag) { float a = sgH(k + 7.0) * 6.28; vec2 m = k + vec2(sgH(k + 2.0), sgH(k + 4.0)) - vec2(0.3, 0.0), v = vec2(cos(a), sin(a)) * (0.1 + 0.4 * sgH(k + 9.0)); s = max(s, sgCov(0.0007 - sgSeg(q, m - v, m + v) / z, sPx) * (0.4 + 0.6 * sgN(q * 9.0))); } } } sCol = mix(sCol, vec3(0.62, 0.61, 0.58) * (0.5 + L), s * 0.6 * sFine); }
    // a sticker, or the paper and glue of one somebody scraped at; low or high, off the words
    if (sFace && sC != 1 && sC != 2 && sC != 4 && ag > 0.3 && sh4 > 0.62 && sS.x > 0.25 && sK != 5) { float w = 0.026 + 0.022 * sh3; vec2 c = vec2(mix(w * 1.5, sS.x - w * 1.5, sh2), sh5 > 0.5 ? w * 1.25 + 0.012 : sS.y - w * 1.25 - 0.012), e = sP - c; float a = (sh1 - 0.5) * 0.9; e = mat2(cos(a), -sin(a), sin(a), cos(a)) * e; bool rd = sh3 > 0.6; float d = rd ? w - length(e) : -sgBox(e, vec2(w * 1.25, w * 0.8), 0.004), k = sgCov(d, sPx);
      if (k > 0.0) { float torn = sgF(e * 95.0 + sH); if (sh2 > 0.45) { k *= smoothstep(0.42, 0.52, torn); sCol = mix(sCol, vec3(0.70, 0.67, 0.60) * (0.75 + 0.3 * sgN(e * 500.0)), k * 0.8); sgRough = mix(sgRough, 0.95, k); } else { vec3 c1 = sh1 > 0.66 ? vec3(0.02, 0.24, 0.30) : sh1 > 0.33 ? vec3(0.60, 0.16, 0.03) : vec3(0.03), c2 = vec3(0.78, 0.74, 0.64); float m = rd ? step(0.55, fract(length(e) / w * 2.5 + 0.2)) : step(0.0, e.y - w * 0.25 * sin(e.x / w * 5.0)); k *= 1.0 - smoothstep(0.66, 0.74, torn); sCol = mix(sCol, mix(mix(c1, c2, m), vec3(0.6), 0.25 * ag), k); } sgRetro *= 1.0 - k; } }
    // dents: a pole that was backed into, a branch, a rock; and a crease across
    if (sC == 0 || sC == 3) { for (int i = 0; i < 3; i++) { float h = sgH(vec2(sH, 60.0 + float(i))); if (h > 1.0 - ag * 0.75) { vec2 c = sS * vec2(sgH(vec2(sH, 70.0 + float(i))), sgH(vec2(sH, 80.0 + float(i)))), e = sP - c; float r = 0.018 + 0.05 * sgH(vec2(sH, 90.0 + float(i))); vec2 e2 = e * vec2(1.0, 0.6 + 0.9 * sh1); sgSlope += e2 / r * exp(-dot(e2, e2) / (r * r)) * 0.26; } } if (ag > 0.62 && sh2 > 0.5) { float a = sh3 * 3.14, x2 = dot(sP - sS * 0.5, vec2(cos(a), sin(a))) - (sh4 - 0.5) * 0.4 * sS.x; x2 += 0.012 * (sgN(sP * 14.0) - 0.5); sgSlope += vec2(cos(a), sin(a)) * (0.2 * exp(-x2 * x2 / 0.0005) * smoothstep(-0.004, 0.004, x2) + 0.045 * smoothstep(-0.02, 0.02, x2)); sCol *= 1.0 - 0.35 * sFine * exp(-x2 * x2 / 0.000004) * sgN(sP * 160.0); } }
    // somebody's target practice: a dark dimple, bare metal round it, a little rust
    if (vSgD.a > 7.5 && sK != 6) { for (int i = 0; i < 6; i++) { float h = sgH(vec2(sH, 110.0 + float(i))); if (h > 0.68) continue; vec2 c = sS * (0.12 + 0.76 * vec2(sgH(vec2(sH, 120.0 + float(i))), sgH(vec2(sH, 130.0 + float(i))))), e = sP - c; float dd = length(e), r = 0.0042, ringd = sgCov(0.0125 + 0.004 * sgN(e * 300.0 + h * 9.0) - dd, sPx), hole = sgCov(r - dd, sPx); sCol = mix(sCol, vec3(0.46, 0.45, 0.43), ringd * 0.85); sgSlope += e / 0.012 * 0.9 * ringd * (1.0 - hole) * sMid; float st = step(e.y, 0.0) * exp(-e.x * e.x / 0.00004) * smoothstep(0.09, 0.0, -e.y); sCol = mix(sCol, vec3(0.22, 0.08, 0.03), max(st * 0.65, ringd * 0.4 * smoothstep(0.008, 0.012, dd))); sCol = mix(sCol, vec3(0.012), hole); sgRetro *= 1.0 - ringd; } }
  }
  // a plastic face: hairline cracks, and on the worst a piece gone and the lamps bare behind it
  if (sC == 1 && plate && sK != 6 && ag > 0.66 && sh5 > 0.4) { vec2 c = vec2(sh1 > 0.5 ? sS.x * (0.86 + 0.1 * sh2) : sS.x * (0.04 + 0.1 * sh2), sh3 > 0.5 ? sS.y * 0.12 : sS.y * 0.9), e = sP - c; float r = length(e), a = atan(e.y, e.x), hl = 0.0; float rad = ag > 0.82 ? min(sS.y * 0.2, 0.19) * (0.65 + 0.6 * sgN(vec2(a * 1.9 + 9.0, sH))) : 0.0; for (int i = 0; i < 4; i++) { float b = sgH(vec2(sH, 150.0 + float(i))) * 6.283, l = 0.1 + 0.4 * sgH(vec2(sH, 160.0 + float(i))); vec2 v = vec2(cos(b), sin(b)); float s = dot(e, v), k = abs(dot(e, vec2(-v.y, v.x)) + 0.012 * (sgN(vec2(s * 30.0, float(i))) - 0.5)); hl = max(hl, sgCov(0.0011 - k, sPx) * step(0.0, s) * step(s, l)); } sCol = mix(sCol, vec3(0.05), hl * 0.75);
    if (r < rad) { float t = fract(sP.y / 0.3), tb = smoothstep(0.09, 0.05, abs(t - 0.5)); sCol = mix(vec3(0.045, 0.043, 0.04), vec3(0.7), tb); sLit = 0.0; sgEmit = vec3(1.7, 1.8, 1.75) * tb * uSgNight * step(0.2, sTube); sgRough = 0.8; if (sInk > 0.5) discard; } }
  if (sLit > 0.0 && sFace && sK != 2 && sK != 3) sgEmit = sCol * sLit * uSgNight * 1.55 * sTube;
}
if (sK != 2 || sA >= 0.0) { diffuseColor.rgb = sCol; diffuseColor.a = sA; }
sgSlope = clamp(sgSlope, -8.0, 8.0);
`;
