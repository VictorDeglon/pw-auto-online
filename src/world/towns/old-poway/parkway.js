// Where Pomerado Road meets Scripps Poway Parkway, at the south end of the city: a long L of shops under brown tile, a row at the back of the car park, a coffee house with a lane round it,
// fuel, and a small building with a dentist. The map has none of them: outlines off the aerial (traced.js). Which trade stands where is the map's; the names are made up.
import LOT from './traced.js';
import { centre, forecourt } from './centre.js';
import { vend, bin } from './strips.js';
import { tileRoof, binYard, hydrant, bollards, blue, ROOM } from './stucco.js';
import { hatch } from './roadmid.js';
import { eave, turret, pavilion } from './twinpeaks.js';
const R = ROOM, s = (name, bg, fg, f, room, o = {}) => ({ name, bg, fg, f, room, ...o }), X = (P, x) => x - P.C.x, Z = (P, z) => z - P.C.z, { PI, atan2 } = Math, turnOf = (p, q) => atan2(-(q[1] - p[1]), q[0] - p[0]);
const BROWN = [0x8d7b69, 0x7f6e5e, 0x998775, 0x746455, 0x86745f, 0x907a64], SAND = 0xdccdb2, TRIM = 0xc2b294;
export const LINE = {
  nose: s('WET NOSE ANIMAL CLINIC', '#2f5a6a', '#fff4d8', 'lil', R.office, { fit: 'clinic', tower: 1, sub: 'DOGS · CATS · RABBITS' }), starch: s('STARCH & PRESS', '#e8ecee', '#2a4a7a', 'jos', R.store, { fit: 'cleaners', w: 0.8 }), ply: s('TWO-PLY PIZZA', '#8a2418', '#ffe6b0', 'pop', R.diner, { fit: 'pizza', w: 1.1 }), chalk: s('CHALK DUST TUTORING', '#24382e', '#f4f0dc', 'kan', R.office, { fit: 'classroom', w: 1.1 }), cuticle: s('Quiet Hands Nails', '#f2dfe2', '#7a2a4a', 'lob', R.salon, { fit: 'nails', w: 0.8 }), key: s('SPARE KEY REALTY', '#3a3f45', '#f0e2c0', 'play', R.office, { fit: 'office', w: 0.9 }),
  ladle: s('Big Ladle Kitchen', '#7a4a1f', '#ffeec8', 'lob', R.diner, { fit: 'cafe', w: 1.3 }), dose: s('PARKWAY PHARMACY', '#f2f4f2', '#1f6a3a', 'osw', R.store, { fit: 'pharmacy' }), pour: s('SLOW POUR BREWING', '#2a2622', '#e8a03a', 'rye', R.diner, { fit: 'wings', sub: 'TAPROOM' }),
  plate: s('EXTRA PLATE FITNESS', '#1f2226', '#e8e23a', 'kan', R.salon, { fit: 'fitness', w: 1.6 }), foil: s('FOIL & FIRE BURRITOS', '#c8541f', '#fff0c0', 'arch', R.diner, { fit: 'mexican', w: 0.9 }), land: s('SOFT LANDING JUDO', '#f0ead9', '#24304a', 'jos', R.salon, { fit: 'studio' }), fold: s('STEAM & FOLD DUMPLINGS', '#7a1f24', '#f8dfa0', 'lil', R.diner, { fit: 'asian' }),
  tide: s('LITTLE TIDE SUSHI', '#24404a', '#ffd8c0', 'jos', R.diner, { fit: 'sushi' }), look: s('FIRST LOOK ULTRASOUND', '#e6eef0', '#3a5a8a', 'jos', R.office, { fit: 'clinic' }), knot: s('LOOSE KNOT MASSAGE', '#4a5a48', '#f4ecd8', 'play', R.salon, { fit: 'spa' }),
  loop: s('ONE MORE CUP', '#2f4a3a', '#f6ead0', 'play', R.cafe, { fit: 'cafe', sub: 'COFFEE · DRIVE THRU', col: SAND, foot: 'k:stone', frame: 0x2b2624, porch: 0x5a4636, eave: 0x5a4636, win: [2.4, 2.0, 0.6] }), fuel: s('CITY LINE MART', '#c8302a', '#ffffff', 'kan', R.store, { fit: 'market', deep: 11 }),
  fry: s('THE LUCKY FRY', '#e8b02a', '#7a1f1a', 'pop', R.diner, { fit: 'burger', w: 1.3 }), pad: s('LAST SUITE INSURANCE', '#dfe2e0', '#24405a', 'osw', R.office, { fit: 'office', w: 0.8 }), giant: s('GENTLE GIANT DENTAL', '#e4eef0', '#2a6a7a', 'jos', R.office, { fit: 'clinic' }) };
const K = LINE;

// ---- 1. the long L: one tiled roof along the drive, round the corner and down to the south end, a flat white one behind it
export function lineLong(P) { const roof = (pts, i, j, hw, x0 = 0.2, x1 = 0.2) => P.wall(pts[i], pts[j], 0, l => tileRoof(P, x0, l - x1, -8.4, -3.1, hw + 0.05, { type: 'hip', rise: 2.1, over: 0.5, cols: BROWN }));
  const C = centre(P, { poly: LOT.lineLong.poly, hw: 5.4, col: SAND, trim: TRIM, roof: 0xe6e5e0, units: 18, every: 13, tile: BROWN, fronts: [
    { a: 0, b: 1, tile: BROWN, type: 'mission', hw: 5.4, groups: [{ len: 27, shops: [K.cuticle, K.starch, K.ply] }, { len: 28.7, shops: [K.chalk, K.key] }] }, { a: 11, b: 12, tile: BROWN, type: 'mission', hw: 5.4, shops: [K.ladle, K.dose, K.pour] },
    { a: 12, b: 13, tile: BROWN, type: 'mission', hw: 5.4, shops: [K.plate, K.foil, K.land, K.fold] }, { a: 15, b: 0, tile: BROWN, type: 'mission', hw: 5.6, shops: [K.nose] }], back: [4, 5, 6, 7], win: {}, room: R.store, corner: 0, more(P, { pts, hw }) {
    roof(pts, 0, 1, hw, 3); roof(pts, 11, 12, hw); roof(pts, 12, 13, hw, 1.5); roof(pts, 15, 0, hw, 0.2, 2); eave(P, pts[1], pts[2], { tile: BROWN, off: [3.6, 0] }); eave(P, pts[10], pts[11], { tile: BROWN, off: [0, 3.6] }); } });
  pavilion(P, C.F[3].G[0], 0.5, 6.6, { tile: BROWN, col: SAND, h: 7.2, shop: K.nose }); binYard(P, X(P, -2437), Z(P, 2898.5), 2.2, { w: 6 }); hydrant(P, X(P, -2482.5), Z(P, 2862)); }

// ---- 2. the row at the back of the car park: sushi, a clinic, and somebody who sees to your shoulders
export function lineWest(P) { const C = centre(P, { poly: LOT.lineWest.poly, hw: 5.2, col: SAND, trim: TRIM, roof: 0xe6e5e0, units: 9, every: 12, tile: BROWN, fronts: [{ a: 3, b: 4, tile: BROWN, type: 'mission', hw: 5.3, shops: [K.tide] }, { a: 4, b: 5, tile: BROWN, type: 'mission', hw: 5.3, shops: [K.look] }, { a: 5, b: 0, tile: BROWN, type: 'mission', hw: 5.3, shops: [K.knot] }], back: [1], win: { 0: [3, 1.6, 1.4, 1.0] }, room: R.office, corner: 0, more(P, { pts, hw }) {
    for (const [i, j] of [[3, 4], [4, 5], [5, 0]]) P.wall(pts[i], pts[j], 0, l => tileRoof(P, 0.2, l - 0.2, -8.2, -3.1, hw + 0.05, { type: 'hip', rise: 2.0, over: 0.5, cols: BROWN })); eave(P, pts[2], pts[3], { tile: BROWN, off: [0, 3.6] }); eave(P, pts[0], pts[1], { tile: BROWN, off: [3.6, 0] }); } });
  binYard(P, X(P, -2543.2), Z(P, 2832.4), 0.24); }

// ---- 3. coffee, with a lane round its north and east sides, two square turrets and a patio in the sun
export function lineCafe(P) { const p = LOT.lineCafe.poly; centre(P, { poly: p, hw: 4.8, col: SAND, trim: 0x5a4636, roof: 0xe6e5e0, units: 5, fronts: [{ a: 2, b: 3, type: 'bistro', hw: 4.9, shops: [K.loop] }], win: { 1: [3, 1.8, 1.8, 0.8], 0: [2, 1.5, 1.4, 1.0] }, room: R.diner, corner: 0, more(P, { pts, hw }) { hatch(P, pts, 3, 0.55, 0x2f4a3a); const t = turnOf(pts[2], pts[3]); turret(P, X(P, -2446.6), Z(P, 2822.2), t, 4.6, hw - 0.6, 1.9, { tile: BROWN, col: SAND }); turret(P, X(P, -2450), Z(P, 2831), t, 5.2, hw - 0.6, 2.3, { tile: BROWN, col: SAND }); } });
  // the board at the bend of the lane
  P.at(X(P, -2446.6), P.gy(X(P, -2446.6), Z(P, 2811.5)), Z(P, 2811.5), -0.25, () => { P.box(-1.2, 1.2, -0.3, 0.35, -0.28, 0.28, 0xb7a487, { mat: 'k:stone' }); P.box(-1.15, 1.15, 0.35, 2.2, -0.14, 0.14, 0x2b2624, { rough: 0.5, metal: 0.3 }); P.sign('cupboard', 0, 1.3, 0.15, 2.1, 1.55, (g, W, H) => { g.fillStyle = '#f6ead0'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f4a3a'; g.fillRect(0, 0, W, H * 0.17); P.text(g, 'ORDER HERE', W / 2, H * 0.09, W * 0.8, H * 0.12, P.F.osw, '#f6ead0'); [['House Drip', '2.75'], ['Oat Latte', '5.25'], ['Cold Brew', '4.50'], ['Hot Cocoa', '3.95'], ['Egg Sandwich', '6.25'], ['Banana Bread', '3.50']].forEach(([a, b], i) => { const y = H * (0.26 + i * 0.125); P.text(g, a, W * 0.36, y, W * 0.6, H * 0.09, P.F.jos, '#3a2a1c'); P.text(g, b, W * 0.84, y, W * 0.2, H * 0.09, P.F.osw, '#2f4a3a'); }); }, { t: 0.03, glow: 0.7 }); P.solid([-1.2, -0.28, 1.2, -0.28, 1.2, 0.28, -1.2, 0.28], -0.3, 2.2); }); }

// ---- 4. fuel at the corner: the shop at the back, one long roof before it
export function lineFuel(P) { const p = LOT.lineMart.poly; forecourt(P, -2386.5, 2837.5, 0.29, { w: 25, d: 10.6, rows: 3, name: 'CITY LINE', bg: '#c8302a', fg: '#ffffff', col: 0xc8302a });
  centre(P, { poly: p, hw: 4.6, col: 0xe4dccb, trim: 0xc8302a, roof: 0xd9d8d2, units: 4, fronts: [{ a: 2, b: 3, type: 'plain', hw: 4.7, can: 0xc8302a, trim: 0xc8302a, col: 0xe4dccb, shops: [K.fuel] }], win: { 3: [2, 1.6, 1.4, 0.95] }, back: [0], corner: 0, more(P, { pts, hw }) { turret(P, X(P, -2396.6), Z(P, 2811.6), turnOf(pts[2], pts[3]), 4.4, hw - 0.6, 1.7, { tile: BROWN, col: 0xe4dccb }); } });
  // between the shop and the pumps the ground is concrete
  P.at(X(P, -2391.4), 0, Z(P, 2822), 0.29, () => P.patch('k:cast', -12, 12, -8, 8, 0xb8b0a2, { h: 0.05, cell: 3 })); binYard(P, X(P, -2411.7), Z(P, 2809), 0.29); bin(P, X(P, -2400), P.gy(X(P, -2400), Z(P, 2819)), Z(P, 2819)); P.at(X(P, -2402.2), 0, Z(P, 2817.6), 0.29, () => vend(P, 0, 0, 0)); bollards(P, [X(P, -2399), Z(P, 2818.6)], [X(P, -2385), Z(P, 2814.3)], 5); hydrant(P, X(P, -2367.5), Z(P, 2849)); }

// ---- 5. the small one by Pomerado Road: fries at one end, a dentist at the other
export function lineEast(P) { centre(P, { poly: LOT.lineEast.poly, hw: 5.0, col: SAND, trim: TRIM, roof: 0xe6e5e0, units: 6, every: 12, tile: BROWN, fronts: [{ a: 0, b: 1, tile: BROWN, type: 'mission', hw: 5.1, shops: [K.giant] }, { a: 2, b: 3, tile: BROWN, type: 'mission', hw: 5.1, shops: [K.pad, K.fry] }], win: { 3: [3, 1.8, 1.6, 0.85], 4: [6, 1.6, 1.4, 0.95], 5: [2, 1.6, 1.4, 0.95] }, room: R.diner, corner: 0, more(P, { pts, hw }) {
    P.wall(pts[2], pts[3], 0, l => tileRoof(P, 0.2, l - 0.2, -13.2, -3.1, hw + 0.05, { type: 'hip', rise: 2.4, over: 0.5, cols: BROWN })); P.wall(pts[0], pts[1], 0, l => tileRoof(P, 0.2, l + 1.2, -15.5, -3.1, hw + 0.05, { type: 'hip', rise: 2.8, over: 0.5, cols: BROWN })); eave(P, pts[3], pts[4], { tile: BROWN, off: [3.6, 0] }); eave(P, pts[4], pts[5], { tile: BROWN }); } });
  binYard(P, X(P, -2368), Z(P, 2944), -PI / 2); for (const i of [0, 1]) blue(P, X(P, -2336 + i * 2.8), Z(P, 2921.6 - i * 0.8), 0.28); }
