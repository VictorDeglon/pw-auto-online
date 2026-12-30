// A row of classrooms along one side of a wing (enginschool.js, quailschool.js): every room its own door, a plate with its number, wide glass on both hands of the door, drawings in the glass's place where the little ones are
//   classes({ RED: doors, BRICK: the band under the glass, BG: plates, low: the band's height }) -> rooms(P, [[number, what, fit, from, to], ...], length, how deep, more)     one side for frame.js' house
//   units(P, [[x, z, y], ...])     what cools them, on the roof
import { landing } from './midchurch.js';
import { big, plate, band } from './midschool.js';
import { art } from './grades.js';
const WIDE = 15; // a room as wide as this has its door in the middle, two leaves
export const classes = ({ RED, BRICK, BG, low = 0.9 }) => (P, R, L, deep, more) => { const wide = r => r[4] - r[3] > WIDE, dx = r => wide(r) ? (r[3] + r[4]) / 2 : r[3] + 4.2; return {
  win: R.flatMap(r => { const [, , , a, b] = r, w = b - a; return wide(r) ? [big(a + 2), big(a + 5.6), big(b - 5.6), big(b - 2)] : [big(a + 1.7, 2.1), big(b - (w > 9 ? 2.9 : 1.6), w > 9 ? 3 : 1.7)]; }),
  door: R.map(r => [dx(r), { w: wide(r) ? 1.9 : 1.0, ...(wide(r) ? { h: 2.4 } : { panels: 'glass' }), col: RED, walk: { name: r[0] ? `Room ${r[0]} ${r[1]}` : r[1], fit: r[2], x0: r[3], x1: r[4], deep } }]),
  more() { band(P, L, R.map(r => [dx(r), wide(r) ? 1.9 : 1]), low, BRICK); R.forEach((r, i) => { const x = dx(r); landing(P, x, wide(r) ? 1.7 : 1.2); if (r[0]) plate(P, x + (wide(r) ? 1.6 : 1.05), r[0], r[1].toUpperCase(), BG); if (r[2] === 'homeroom' || r[2] === 'crafts') art(P, x + 2.3, 1.2, i + r[0].length * 3); }); more && more(); } }; };
export const units = (P, L) => { for (const [x, z, y] of L) P.unit(x, y, z, 1.7, 1.4, 1.1); };
