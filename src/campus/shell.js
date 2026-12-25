// The campus buildings' shells and rooms, made from their plans (src/campus/plan.js): outside walls with a thickness,
// openings cut through them, frames and glass, parapets and copings, roofs with what stands on them; inside, each room's
// own faces, floor and ceiling. What stops you comes from the same walls (blocks()), so nothing is solid that isn't drawn
// and nothing drawn lets you through.
import { TYPE, T_OUT, T_IN, inside, area } from './plan.js';

const PAR = 0.5; // a parapet's height over its roof
const GREEN = 0x1f4636, STEEL = 0x8d9296, ALU = 0xb9bdbf;
// each building's paint: walls, base course, band; its roof
export const LOOK = {
  A: [0xd9c9a8, 0x9a8468, 0x7c4a34, 0xcfc8ba], L: [0xd4c2a0, 0x8f7b62, GREEN, 0xc4b79f], B: [0xdccfb4, 0x9a8468, 0x7c4a34, 0xc9bca6], C: [0xd2c3a6, 0x86735c, GREEN, 0xd4cebf], D: [0xcdbb98, 0x86735c, 0x7c4a34, 0xb9ad99],
  E: [0xdacbaa, 0x86735c, GREEN, 0xb7ad9c], F: [0xe0d4ba, 0x9a8468, 0x9b5a3a, 0xe4e2dc], J: [0xc9b694, 0x7d6b55, GREEN, 0xb09f88], H: [0xdbcdb0, 0x9a8468, 0x7c4a34, 0xdedacf], K: [0xc9ad86, 0x7d6b55, GREEN, 0xb7aea0], G: [0xd7c8a8, 0x84725c, GREEN, 0xe6e4dd],
  P: [0xdbcfb3, 0x9a8468, GREEN, 0xb58a6a], U: [0xcfae8a, 0x8a6a50, 0x7c4a34, 0x9f7f63], W: [0xdfd6c2, 0x8f8474, GREEN, 0xf0efec], N: [0xd8c7a4, 0x8a7860, GREEN, 0xb9b3a7], S: [0xd0bf9d, 0x8a7860, GREEN, 0xb4aea2], R: [0xd8c7a4, 0x8a7860, 0x7c4a34, 0xb9b3a7], M: [0xcdbb98, 0x8a7860, GREEN, 0xb9b3a7],
  Q: [0xd8c7a4, 0x8a7860, 0x7c4a34, 0xb4aea2], T: [0xd3bd98, 0x8c7658, 0x5d3a2c, 0xc6b79c],
};
const add = (a, t, s, n, o) => [a[0] + t[0] * s + n[0] * o, a[1] + t[1] * s + n[1] * o];

// one face of a wall: `off` metres along its normal, facing `dir` (1: with the normal), y0..y1, its openings cut out
function face(B, m, w, off, dir, y0, y1, holes, c, s0 = 0, s1 = w.len) {
  if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const N = [w.n[0] * dir, 0, w.n[1] * dir], rh = (w.t[0] * N[2] - w.t[1] * N[0]) > 0; // rh: along t then up turns the right way for this normal
  const hs = holes.filter(h => h.s1 > s0 && h.s0 < s1 && h.y1 > y0 && h.y0 < y1), as = [...new Set([s0, s1, ...hs.flatMap(h => [h.s0, h.s1])])].filter(v => v >= s0 && v <= s1).sort((p, q) => p - q);
  for (let i = 0; i + 1 < as.length; i++) { const a = as[i], b = as[i + 1], mid = (a + b) / 2; if (b - a < 1e-4) continue; let y = y0; const over = hs.filter(h => h.s0 < mid && h.s1 > mid).sort((p, q) => p.y0 - q.y0);
    for (const h of [...over, { y0: y1, y1 }]) { if (h.y0 > y + 1e-4) { const p = add(w.a, w.t, a, w.n, off), q = add(w.a, w.t, b, w.n, off), Y0 = y, Y1 = Math.min(h.y0, y1); if (rh) B.quad(m, [q[0], Y0, q[1]], [p[0], Y0, p[1]], [p[0], Y1, p[1]], [q[0], Y1, q[1]], N, [-b, Y0, -a, Y0, -a, Y1, -b, Y1], c); else B.quad(m, [p[0], Y0, p[1]], [q[0], Y0, q[1]], [q[0], Y1, q[1]], [p[0], Y1, p[1]], N, [a, Y0, b, Y0, b, Y1, a, Y1], c); } y = Math.max(y, h.y1); } }
}
// a slab in a wall's frame: s0..s1 along it, o0..o1 along its normal, y0..y1
export function slab(B, m, w, s0, s1, o0, o1, y0, y1, c) {
  const P = (s, o, y) => { const p = add(w.a, w.t, s, w.n, o); return [p[0], y, p[1]]; }, T = [w.t[0], 0, w.t[1]], N = [w.n[0], 0, w.n[1]], neg = v => v.map(x => -x), rh = (w.t[0] * w.n[1] - w.t[1] * w.n[0]) > 0;
  const q = (a, b, cc, d, n, uv) => rh ? B.quad(m, b, a, d, cc, n, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], c) : B.quad(m, a, b, cc, d, n, uv, c), L = s1 - s0, D = o1 - o0, H = y1 - y0;
  q(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), N, [0, 0, L, 0, L, H, 0, H]); q(P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), neg(N), [0, 0, L, 0, L, H, 0, H]);
  q(P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), T, [0, 0, D, 0, D, H, 0, H]); q(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), neg(T), [0, 0, D, 0, D, H, 0, H]);
  q(P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), [0, 1, 0], [0, 0, L, 0, L, D, 0, D]); q(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), [0, -1, 0], [0, 0, L, 0, L, D, 0, D]);
}
// a flat polygon, up or down
function flat(THREE, B, m, ring, y, up, c, k = 1) {
  const pts = []; for (let i = 0; i < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i], ring[i + 1])); const Y = typeof y === 'function' ? y : () => y;
  if (pts.length === 4) { const P = i => [pts[i].x, Y(pts[i].x, pts[i].y), pts[i].y], o = (area(ring) > 0) === up ? [0, 3, 2, 1] : [0, 1, 2, 3], u = o.flatMap(i => [pts[i].x * k, -pts[i].y * k]); return B.quad(m, P(o[0]), P(o[1]), P(o[2]), P(o[3]), [0, up ? 1 : -1, 0], u, c); }
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) { const [p, q, r] = t.map(i => pts[i]), s = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x), o = (s > 0) === up ? [p, r, q] : [p, q, r], V = o.map(v => [v.x, Y(v.x, v.y), v.y]); B.quad(m, V[0], V[1], V[2], V[2], [0, up ? 1 : -1, 0], [o[0], o[1], o[2], o[2]].flatMap(v => [v.x * k, -v.y * k]), c); }
}
const cen = r => { let u = 0, v = 0; const n = r.ring.length / 2; for (let i = 0; i < n; i++) { u += r.ring[i * 2]; v += r.ring[i * 2 + 1]; } return [u / n, v / n]; };
export function prepare(L) { // which rooms carry another storey
  if (L.ready) return L; for (const r of L.rooms) { const c = cen(r); r.c = c; r.over = !r.fl && L.rooms.some(o => o.fl && o.type !== 'terrace' && inside(c[0], c[1], o.ring)); r.deck = !r.fl && L.rooms.some(o => o.fl && o.type === 'terrace' && inside(c[0], c[1], o.ring)); }
  return (L.ready = L);
}

// the outside of a building into B; its glass into G (one mesh a building: src/campus/index.js turns it clear up close)
export function shell(THREE, b, L, B, G) {
  prepare(L); const [wall, base, band, roof] = LOOK[b.id], y = b.y, rough = b.id === 'T' ? 'adobe' : 'stucco', shift = h => ({ ...h, y0: h.y0, y1: h.y1 });
  for (const w of L.walls) { const r = w.left, o = w.right, fy = y + r.y;
    if (!o) { // outdoors
      if (r.type === 'terrace') { slab(B, rough, w, 0, w.len, -0.2, 0, fy - 0.3, fy + 0.7, wall); rail(B, w, fy + 0.7, 0.42); continue; }
      const top = y + r.top + (r.over ? 0 : PAR), H = w.holes.map(h => shift({ ...h, y0: h.y0 + fy, y1: h.y1 + fy }));
      if (r.fl === 0) { face(B, rough, w, 0, 1, fy + 0.62, top, H, wall); face(B, 'concrete', w, 0.035, 1, fy - 0.9, fy + 0.6, H, base); slabTop(B, w, 0, w.len, 0, 0.035, fy + 0.6, H, base); } else face(B, rough, w, 0, 1, fy, top, H, wall);
      if (!r.over) { slab(B, 'trim', w, -0.02, w.len + 0.02, -0.3, 0.05, top, top + 0.06, band); face(B, rough, w, -0.27, -1, y + r.top, top, [], wall); const by = y + r.top - 0.42; slab(B, 'paint', w, 0, w.len, 0, 0.03, by, by + 0.3, band); }
      for (const h of w.holes) opening(B, G, w, h, fy, r, T_OUT);
    } else if (r.fl === o.fl) { const a = r.over || r.deck ? 1e3 : r.top, c = o.over || o.deck ? 1e3 : o.top; // where a tall room stands over a low roof
      const open = r.type === 'terrace' || o.type === 'terrace';
      if (open) { const t = r.type === 'terrace' ? r : o, q = t === r ? o : r, dir = t === r ? -1 : 1, H = w.holes.map(h => ({ ...h, y0: h.y0 + fy, y1: h.y1 + fy })); if (q.type === 'terrace') continue; const W2 = dir > 0 ? w : { ...w, n: [-w.n[0], -w.n[1]] }; face(B, rough, W2, 0, 1, fy, y + q.top + PAR, H, wall); slab(B, 'trim', W2, 0, w.len, -0.3, 0.05, y + q.top + PAR, y + q.top + PAR + 0.06, band); for (const h of w.holes) opening(B, G, W2, h, fy, q, T_OUT); continue; }
      if (Math.abs(a - c) > 0.3 && Math.min(a, c) < 900) { const hiLeft = a > c, W2 = hiLeft ? w : { ...w, n: [-w.n[0], -w.n[1]] }, lo = y + Math.min(a, c), hi = y + Math.max(hiLeft ? r.top : o.top); face(B, rough, W2, 0, 1, lo, hi + PAR, [], wall); slab(B, 'trim', W2, 0, w.len, -0.3, 0.05, hi + PAR, hi + PAR + 0.06, band); face(B, rough, W2, -0.27, -1, hi, hi + PAR, [], wall); } }
  }
  for (const r of L.rooms) { if (r.over || r.type === 'terrace') continue; if (r.deck) { flat(THREE, B, 'concrete', r.ring, y + b.fh, true, 0xc9a88a); continue; } flat(THREE, B, 'flat', r.ring, y + r.top, true, roof); }
}
function slabTop(B, w, s0, s1, o0, o1, y, holes, c) { const hs = holes.filter(h => h.y0 < y && h.y1 > y).sort((p, q) => p.s0 - q.s0); let s = s0; for (const h of [...hs, { s0: s1, s1 }]) { if (h.s0 > s + 0.01) { const a = add(w.a, w.t, s, w.n, o0), b = add(w.a, w.t, h.s0, w.n, o0), cc = add(w.a, w.t, h.s0, w.n, o1), d = add(w.a, w.t, s, w.n, o1), rh = (w.t[0] * w.n[1] - w.t[1] * w.n[0]) > 0, q = rh ? [a, d, cc, b] : [a, b, cc, d]; const V = q.map(p => [p[0], y, p[1]]); B.quad('concrete', ...(rh ? [V[0], V[1], V[2], V[3]].reverse() : [V[0], V[1], V[2], V[3]].reverse()), [0, 1, 0], [0, 0, 1, 0, 1, 0.1, 0, 0.1], c); } s = Math.max(s, h.s1); } }
function rail(B, w, y, h) { for (const e of [0.45, 1]) slab(B, 'iron', w, 0, w.len, -0.12, -0.08, y + h * e - 0.02, y + h * e + 0.02, 0x2c3134); const n = Math.max(1, Math.round(w.len / 1.5)); for (let i = 0; i <= n; i++) slab(B, 'iron', w, Math.min(w.len - 0.04, i / n * w.len), Math.min(w.len, i / n * w.len + 0.04), -0.12, -0.08, y, y + h, 0x2c3134); }
// frame, sill and glass of a window; frame and glazed top light of a door
function opening(B, G, w, h, fy, r, T) {
  const y0 = fy + h.y0, y1 = fy + h.y1, f = 0.055, a = h.s0, b = h.s1, col = r.type === 'lobby' || r.type === 'cafe' ? 0x4a4f52 : ALU;
  // the wall's cut edges, plastered like its face
  const rv = (s0, s1, yy0, yy1, side) => { const d = side === 's' ? 0.004 : 0; slab(B, 'stucco', w, s0 - d, s1 + d, -T, 0, yy0, yy1, 0xcfc3a9); };
  rv(a - 0.012, a, y0, y1, 's'); rv(b, b + 0.012, y0, y1, 's'); rv(a, b, y1, y1 + 0.012); if (h.k === 'win') rv(a, b, y0 - 0.012, y0);
  if (h.k === 'win') {
    const o0 = -0.17, o1 = -0.11; slab(B, 'trim', w, a, a + f, o0, o1, y0, y1, col); slab(B, 'trim', w, b - f, b, o0, o1, y0, y1, col); slab(B, 'trim', w, a, b, o0, o1, y0, y0 + f, col); slab(B, 'trim', w, a, b, o0, o1, y1 - f, y1, col);
    const tall = y1 - y0 > 1.9; if (tall) slab(B, 'trim', w, a, b, o0, o1, fy + 2.18, fy + 2.18 + f, col); else if (b - a > 1.25) slab(B, 'trim', w, (a + b) / 2 - f / 2, (a + b) / 2 + f / 2, o0, o1, y0, y1, col);
    slab(B, 'concrete', w, a - 0.06, b + 0.06, -0.1, 0.06, y0 - 0.07, y0, 0xc9c2b4); pane(G, w, a + f, b - f, -0.14, y0 + f, y1 - f);
  } else if (h.k === 'roll') { slab(B, 'rib', w, a, b, -0.16, -0.1, y0, y1, 0x9aa39c); for (const s of [a, b - 0.09]) slab(B, 'trim', w, s, s + 0.09, -0.2, -0.04, y0, y1, GREEN); slab(B, 'trim', w, a, b, -0.2, -0.02, y1 - 0.22, y1, GREEN);
  } else { const j = 0.06; for (const s of [a, b - j]) slab(B, 'trim', w, s, s + j, -0.2, -0.05, y0, y1, GREEN); slab(B, 'trim', w, a, b, -0.2, -0.05, y1 - j, y1, GREEN); slab(B, 'steel', w, a, b, -0.24, 0.02, y0, y0 + 0.012, 0x8b8f92); }
}
function pane(G, w, s0, s1, o, y0, y1) { const p = add(w.a, w.t, s0, w.n, o), q = add(w.a, w.t, s1, w.n, o), rh = (w.t[0] * w.n[1] - w.t[1] * w.n[0]) > 0, N = [w.n[0], 0, w.n[1]], c = [1, 1, 1]; if (rh) G.quad('glass', [q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], N, [0, 0, 1, 0, 1, 1, 0, 1], c); else G.quad('glass', [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], N, [0, 0, 1, 0, 1, 1, 0, 1], c); }

// what each kind of room is finished in: floor [material, colour], walls [paint, wainscot or null, its height], ceiling
const FIN = {
  class: ['vct', 0xd8d2c4, 0xece6d8, null], lab: ['vct', 0xc3c8c6, 0xe6e8e4, null], comp: ['carpet', 0x59646c, 0xe3e4e2, null], art: ['epoxy', 0xb9b2a4, 0xf0ece2, null], shop: ['epoxy', 0xa9aba6, 0xdcdcd4, 0x5d6d63], music: ['carpet', 0x5a4a44, 0xe4dccb, 0xa27c56], dance: ['wood', 0xd2a673, 0xeae4d6, null],
  weights: ['rubber', 0x35383a, 0xe6e4de, GREEN], gym: ['wood', 0xdcb27c, 0xe9e2d0, GREEN], lockers: ['tile', 0xb4b0a4, 0xe8e6dd, 0x7c8f84], cafe: ['epoxy', 0xc6b79c, 0xefe6d2, GREEN], kitchen: ['tile', 0xa8553c, 0xf2f2ee, 0xe9e9e4], library: ['carpet', 0x4e6058, 0xece4d2, null],
  office: ['carpet', 0x6a665c, 0xe9e3d5, null], reception: ['tile', 0xb9a58a, 0xeee6d5, 0xa27c56], staff: ['carpet', 0x6f6558, 0xe9e3d5, null], meeting: ['carpet', 0x55606a, 0xe9e3d5, null], boys: ['tile', 0x9fa6a4, 0xefefe9, 0x8ea6b0], girls: ['tile', 0xa8a39e, 0xefefe9, 0xb9a3a0], store: ['epoxy', 0xa3a29c, 0xd9d7cf, null], plant: ['epoxy', 0x8f908c, 0xc9c8c2, null],
  hall: ['vct', 0xcdc5b2, 0xe9e1cf, 0xc2b08f], lobby: ['terrazzo', 0xcfc4b2, 0xefe7d8, 0xa27c56], house: ['carpet', 0x4b2a2c, 0x8a5f42, 0x3a2a26], stage: ['wood', 0x3c332c, 0x17181a, null], back: ['wood', 0x6a5a48, 0x2a2b2d, null], stairs: ['epoxy', 0xb1aca0, 0xe9e1cf, null], terrace: ['concrete', 0xcaa98c, 0xd8c7a4, null],
};
export const finish = t => FIN[t] || FIN.class;
// a room's own faces into B; floorY(u, v): its floor where it isn't flat
export function room(THREE, b, L, r, B) {
  prepare(L); if (r.type === 'terrace') return; const [fm, fc, wc, wain] = finish(r.type), fy = b.y + r.y, cy = fy + r.h, wh = r.type === 'gym' ? 2.4 : r.type === 'house' ? 1.2 : 1.05, top = r.up ? fy + r.h : cy;
  for (const w of L.walls) { if (w.left !== r && w.right !== r) continue; const mine = w.left === r, ext = !w.right || (w.left.type === 'terrace') !== (w.right.type === 'terrace'), off = mine ? (ext ? -T_OUT : -T_IN / 2) : (ext ? T_OUT : T_IN / 2), dir = mine ? -1 : 1, H = w.holes.map(h => ({ ...h, y0: h.y0 + fy, y1: h.y1 + fy }));
    if (wain) { face(B, 'in:paint', w, off, dir, fy, fy + wh, H, wain); face(B, 'in:paint', w, off, dir, fy + wh, cy, H, wc); } else face(B, 'in:paint', w, off, dir, fy, cy, H, wc);
    const o1 = off + dir * 0.014; let s = 0; for (const h of [...w.holes.filter(h => h.k !== 'win').sort((p, q) => p.s0 - q.s0), { s0: w.len, s1: w.len }]) { if (h.s0 > s + 0.05) slab(B, 'in:paint', w, s, h.s0, Math.min(off, o1), Math.max(off, o1), fy, fy + 0.1, r.type === 'gym' ? 0x222625 : 0x4a4743); s = Math.max(s, h.s1); } // the cove base
    if (!ext && mine) for (const h of w.holes) { const j = h.k === 'open' ? 'in:paint' : 'in:trim', c = h.k === 'open' ? wc : 0x3c5a4b, e = T_IN / 2 + 0.012; if (h.k === 'win') continue; slab(B, j, w, h.s0, h.s0 + 0.05, -e, e, fy, fy + h.y1, c); slab(B, j, w, h.s1 - 0.05, h.s1, -e, e, fy, fy + h.y1, c); slab(B, j, w, h.s0, h.s1, -e, e, fy + h.y1 - 0.05, fy + h.y1, c); } }
  if (r.type !== 'stairs' || !r.fl) flat(THREE, B, 'in:' + fm, r.ring, r.floor ? (u, v) => b.y + r.floor(u, v) : fy + 0.004, true, fc);
  if (r.type === 'stairs' && !r.fl && r.over) return; // (the stair well goes on up)
  const bare = r.type === 'gym' || r.type === 'shop' || r.type === 'back' || r.type === 'stage' || r.type === 'plant'; flat(THREE, B, bare ? 'in:rib' : r.type === 'house' ? 'in:paint' : 'in:acoustic', r.ring, cy, false, r.type === 'stage' || r.type === 'back' ? 0x2b2c2e : r.type === 'house' ? 0x57392b : bare ? 0xd4d4cd : 0xf1efe8);
  lights(B, b, r, cy, bare);
}
function lights(B, b, r, cy, bare) { if (r.type === 'stage' || r.type === 'house') return; const q = box(r.ring), nu = Math.max(1, Math.round((q[2] - q[0]) / (bare ? 5.5 : 3.0))), nv = Math.max(1, Math.round((q[3] - q[1]) / (bare ? 5.5 : 3.0)));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = q[0] + (i + 0.5) / nu * (q[2] - q[0]), v = q[1] + (j + 0.5) / nv * (q[3] - q[1]); if (!inside(u - 0.7, v, r.ring) || !inside(u + 0.7, v, r.ring)) continue; const y = bare ? cy - 0.9 : cy - 0.012; if (bare) B.box('in:trim', u - 0.62, u + 0.62, y, y + 0.09, v - 0.18, v + 0.18, 0xd8dadb); B.box('glow', u - 0.58, u + 0.58, y - 0.012, y, v - 0.28 * (bare ? 0.5 : 1), v + 0.28 * (bare ? 0.5 : 1), 0xfff4e2); } }
export const box = f => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); } return [a, b, c, d]; };

// what stops you: each wall between its doorways, as [flat (u, v) outline, base, top, upstairs]
export function blocks(b, L) {
  const out = []; for (const w of L.walls) { const r = w.left, ext = !w.right || (w.left.type === 'terrace') !== (w.right.type === 'terrace'), low = r.type === 'terrace' && !w.right, o0 = ext ? -T_OUT : -T_IN / 2, o1 = ext ? 0.03 : T_IN / 2, fy = b.y + r.y, two = b.floors === 2;
    const top = low ? fy + 1.12 : fy + (two && !r.fl ? b.fh - 0.15 : w.right ? Math.min(Math.max(r.h, w.right.h), 9) : r.top - r.y + PAR); let s = 0;
    for (const h of [...w.holes.filter(h => h.k === 'door' || h.k === 'open').sort((p, q) => p.s0 - q.s0), { s0: w.len, s1: w.len }]) { if (h.s0 > s + 0.04) { const e = ext ? 0 : 0.02, a = add(w.a, w.t, s - (s === 0 ? e : 0), w.n, o0), c = add(w.a, w.t, h.s0, w.n, o0), d = add(w.a, w.t, h.s0, w.n, o1), f = add(w.a, w.t, s - (s === 0 ? e : 0), w.n, o1); out.push([[...a, ...c, ...d, ...f], fy - (r.fl ? 0 : 0.5), top, r.fl]); } s = Math.max(s, h.s1); } }
  return out;
}
