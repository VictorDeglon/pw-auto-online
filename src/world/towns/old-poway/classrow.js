// A row of classrooms along one side of a wing (enginschool.js, quailschool.js): every room its own door, a plate with its number, wide glass on both hands of the door, drawings in the glass's place where the little ones are
//   classes({ RED: doors, BRICK: the band under the glass, BG: plates, low: the band's height }) -> rooms(P, [[number, what, fit, from, to], ...], length, how deep, more)     one side for frame.js' house
//   units(P, [[x, z, y], ...])     what cools them, on the roof     way(P, x0, z0, x1, z1, wide, colour)     a covered walk, world metres
import { landing } from './midchurch.js';
import { big, plate, band } from './midschool.js';
import { art } from './grades.js';
const { max, round } = Math, X = (P, x) => x - P.C.x, Z = (P, z) => z - P.C.z, STEEL = 0x9aa0a4;
const WIDE = 15; // a room as wide as this has its door in the middle, two leaves
export const classes = ({ RED, BRICK, BG, low = 0.9 }) => (P, R, L, deep, more) => { const wide = r => r[4] - r[3] > WIDE, dx = r => wide(r) ? (r[3] + r[4]) / 2 : r[3] + 4.2; return {
  win: R.flatMap(r => { const [, , , a, b] = r, w = b - a; return wide(r) ? [big(a + 2), big(a + 5.6), big(b - 5.6), big(b - 2)] : [big(a + 1.7, 2.1), big(b - (w > 9 ? 2.9 : 1.6), w > 9 ? 3 : 1.7)]; }),
  door: R.map(r => [dx(r), { w: wide(r) ? 1.9 : 1.0, ...(wide(r) ? { h: 2.4 } : { panels: 'glass' }), col: RED, walk: { name: r[0] ? `Room ${r[0]} ${r[1]}` : r[1], fit: r[2], x0: r[3], x1: r[4], deep } }]),
  more() { band(P, L, R.map(r => [dx(r), wide(r) ? 1.9 : 1]), low, BRICK); R.forEach((r, i) => { const x = dx(r); landing(P, x, wide(r) ? 1.7 : 1.2); if (r[0]) plate(P, x + (wide(r) ? 1.6 : 1.05), r[0], r[1].toUpperCase(), BG); if (r[2] === 'homeroom' || r[2] === 'crafts') art(P, x + 2.3, 1.2, i + r[0].length * 3); }); more && more(); } }; };
export const units = (P, L) => { for (const [x, z, y] of L) P.unit(x, y, z, 1.7, 1.4, 1.1); };
// a flat steel roof over a walk from (x0, z0) to (x1, z1), w wide, on two rows of posts; it follows the ground bay by bay
export const way = (P, x0, z0, x1, z1, w, c) => { const l = Math.hypot(x1 - x0, z1 - z0), n = max(1, round(l / 5.4)), ux = (x1 - x0) / l, uz = (z1 - z0) / l, V = (s, v) => [X(P, x0 + ux * s - uz * v), Z(P, z0 + uz * s + ux * v)], H = s => P.gy(...V(s, 0)) + 2.82, m = { rough: 0.55, metal: 0.35, rust: 0.14 }; P.ribbon('k:cast', [V(0, 0), V(l / 2, 0), V(l, 0)], w - 0.3, 0xc7bba4, { h: 0.05, cell: 2.4 });
  for (let i = 0; i < n; i++) { const a = l * i / n, b = l * (i + 1) / n, p = V(a, 0), q = V(b, 0); P.board([p[0], H(a), p[1]], [q[0], H(b), q[1]], w, 0.13, 0xd8d6cc, { mat: 'hard', ...m }); for (const s of [-1, 1]) { const e = V(a, s * w / 2), f = V(b, s * w / 2); P.board([e[0], H(a) - 0.01, e[1]], [f[0], H(b) - 0.01, f[1]], 0.05, 0.26, c, { mat: 'hard', ...m }); } }
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const t = Math.min(l - 0.2, Math.max(0.2, l * i / n)), [a, b] = V(t, s * (w / 2 - 0.28)), g = P.gy(a, b); P.rod([a, g - 0.2, b], [a, H(t), b], 0.05, STEEL, { ...m, seg: 9 }); P.lathe(a, g, b, [[0.12, 0], [0.12, 0.05], [0.06, 0.07]], 0x9a9488, { rough: 0.9, seg: 10 }); P.solid([a - 0.06, b - 0.06, a + 0.06, b - 0.06, a + 0.06, b + 0.06, a - 0.06, b + 0.06], g, g + 2.8); } };
