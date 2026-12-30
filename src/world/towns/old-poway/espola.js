// Twin Peaks Road and Espola Road: an L of small shops round their own car park, a corner market with its pumps behind it. Outlines are the map's (roadlots.js), the brown tile and the flat white roofs the aerial's,
// and so is which trade stands where; the names are the tall sign's at the corner (tracts/landmarks.js) and more like them.
import LOT from './roadlots.js';
import { centre, forecourt } from './centre.js';
import { vend, bin } from './strips.js';
import { tileRoof, binYard, hydrant, blue, ROOM } from './stucco.js';
import { eave } from './twinpeaks.js';
const R = ROOM, s = (name, bg, fg, f, room, o = {}) => ({ name, bg, fg, f, room, ...o }), X = (P, x) => x - P.C.x, Z = (P, z) => z - P.C.z, { PI } = Math;
const BROWN = [0x8a6f58, 0x7b614c, 0x987c64, 0x6f5744, 0x84694f, 0x90745c], WALL = 0xe2d8c4, TRIM = 0xb9a88a;
export const ESPOLA = {
  olive: s('OLIVE & LEMON GRILL', '#2f5d50', '#f4e9c8', 'play', R.diner, { fit: 'sandwich', w: 1.2 }), ring: s('DONUTS & COFFEE', '#c8562f', '#fff4dc', 'pop', R.cafe, { fit: 'sweets' }), straw: s('BENT STRAW JUICE', '#e8b83a', '#3a2a5a', 'lil', R.cafe, { fit: 'sweets', w: 0.8 }), fist: s('TWO HAND BURGERS', '#7a1f1a', '#ffe0a0', 'kan', R.diner, { fit: 'burger', w: 1.1 }),
  cleaver: s('BLOCK & CLEAVER', '#3a1c18', '#f2dcc0', 'rye', R.store, { fit: 'market', trade: 'market', sub: 'MEAT · SAUSAGE · SMOKED' }), comal: s('EL COMAL ALTO', '#1f6a5a', '#ffe6a8', 'arch', R.diner, { fit: 'mexican', w: 1.1 }), wash: s('WASH & FOLD', '#2d5f8a', '#ffffff', 'osw', R.store, { fit: 'cleaners' }), bottle: s('SQUARE BOTTLE LIQUOR', '#4a1a2a', '#ffd890', 'kan', R.store, { fit: 'liquor', trade: 'liquor', w: 1.3 }),
  market: s('CORNER MARKET', '#f0e6cc', '#8a2f22', 'osw', R.store, { fit: 'market' }) };
const K = ESPOLA;
export function espolaShops(P) { const q = LOT.espShops.poly, p = [q[10], q[11], q[0], [q[0][0], q[2][1]], q[3], q[4], q[5], q[6], q[7], q[8], q[9]];
  centre(P, { poly: p, hw: 5.2, col: WALL, trim: TRIM, roof: 0xe8e8e4, units: 16, every: 12, tile: BROWN, fronts: [{ a: 9, b: 10, tile: BROWN, type: 'mission', hw: 5.2, shops: [K.bottle, K.wash, K.comal, K.cleaver] }, { a: 10, b: 0, tile: BROWN, type: 'mission', hw: 5.2, shops: [K.fist, K.straw, K.ring, K.olive] }], win: { 0: [3, 1.8, 1.6, 0.9], 8: [2, 1.8, 1.6, 0.9] }, back: [5, 7], room: R.diner, corner: 0, more(P, { pts, hw }) {
    P.wall(pts[0], pts[1], 0, l => tileRoof(P, 2.6, l - 0.1, -4.6, -0.1, hw + 0.02, { type: 'hip', rise: 1.7, over: 0.5, cols: BROWN })); eave(P, pts[0], pts[1], { tile: BROWN, off: [3.6, 0] }); eave(P, pts[8], pts[9], { tile: BROWN, off: [0, 3.6] }); } });
  binYard(P, X(P, 1048), Z(P, -1928), 0, { w: 6 }); hydrant(P, X(P, 1083.6), Z(P, -1951.2)); for (const i of [0, 1]) blue(P, X(P, 1044.6), Z(P, -1953.4 - i * 2.8), PI / 2); }
export function espolaFuel(P) { const q = LOT.espMart.poly, f = LOT.espFuel.mid; forecourt(P, f[0], f[1], 0, { w: 8.6, d: 7.6, rows: 2, name: 'CORNER', bg: '#8a2f22', fg: '#f0e6cc', col: 0x8a2f22 });
  centre(P, { poly: [q[2], q[3], q[0], q[1]], hw: 4.5, col: WALL, trim: 0x8a2f22, roof: 0xdcdad2, units: 4, fronts: [{ a: 0, b: 1, type: 'plain', hw: 4.6, can: 0x8a2f22, trim: 0x8a2f22, col: WALL, shops: [K.market] }], win: { 1: [2, 1.6, 1.4, 0.95] }, back: [2], party: { 3: 4.4 }, corner: 0 });
  P.patch('k:cast', X(P, 1003.4), X(P, 1022.6), Z(P, -1974.6), Z(P, -1965.6), 0xb8b0a2, { h: 0.05, cell: 3 }); vend(P, X(P, 1006), Z(P, -1965.4), 1); bin(P, X(P, 1019.8), P.gy(X(P, 1019.8), Z(P, -1965.6)), Z(P, -1965.6)); binYard(P, X(P, 1000.4), Z(P, -1953), PI / 2); }
