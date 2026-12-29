// Community Road north of Poway Road: a superstore of seventeen thousand square meters behind its car park, and before it a corner of small places: two kitchens and a phone shop, two floors of offices, an urgent care, a gym.
// On the map's outlines (roadlots.js), each with the trade the map gives it; the names are made up. The gym is not on the map: its outline is read off the aerial photograph. centre.js draws them, walkin.js opens them.
import LOT from './roadlots.js';
import { centre } from './centre.js';
import { pylon } from './strips.js';
import { binYard, ROOM, lotLamp, hydrant } from './stucco.js';
const R = ROOM, s = (name, bg, fg, f, room, o = {}) => ({ name, bg, fg, f, room, ...o }), X = (P, x) => x - P.C.x, Z = (P, z) => z - P.C.z, dp = (v, deep) => v.map(o => ({ ...o, deep }));
export const NORTH = {
  food: s('BIG VALLEY MARKET HALL', '#1f5a3a', '#fff2d0', 'osw', R.store, { fit: 'market', gate: 15, acc: 0x9a4a34, col: 0xd6c09a, sub: 'BREAD · FRUIT · PHARMACY', deep: 30 }), home: s('BIG VALLEY HOME', '#1f5a3a', '#fff2d0', 'osw', R.store, { fit: 'retail', trade: 'doityourself', gate: 14, acc: 0x9a4a34, col: 0xd6c09a, sub: 'TOOLS · TOYS · TIRES', deep: 28 }), plants: s('BIG VALLEY GARDEN', '#2f7a3a', '#fff2d0', 'osw', R.store, { fit: 'greenhouse', deep: 18, at: 0.4 }),
  tire: s('BIG VALLEY TIRE & BATTERY', '#1f5a3a', '#fff2d0', 'osw', R.store, { fit: 'works', deep: 14 }),
  thai: s('PADDLE FAN NOODLES', '#7a2418', '#ffe0a0', 'kan', R.diner, { fit: 'asian' }), cell: s('CAN YOU HEAR ME', '#1f4a8a', '#ffffff', 'jos', R.store, { fit: 'phone' }), grill: s('TRES HERMANAS GRILL', '#c8501f', '#fff0c0', 'yel', R.diner, { fit: 'mexican' }), vac: s('FOR LEASE', '#e8e0cc', '#a8281f', 'osw', R.store, { let: 1 }),
  county: s('COUNTY FAMILY OFFICE', '#24405a', '#ffffff', 'jos', R.office, { fit: 'counter' }), brace: s('BRACE YOURSELF ORTHODONTICS', '#e4ece8', '#1f5a6a', 'jos', R.office, { fit: 'clinic' }), knee: s('KNEE DEEP PHYSICAL THERAPY', '#3a6a5a', '#ffffff', 'jos', R.office, { fit: 'fitness' }), rain: s('RAINY DAY INSURANCE', '#24508a', '#ffe8b0', 'osw', R.office, { fit: 'office' }), algebra: s('THE ALGEBRA ATTIC', '#e8b02a', '#2a1c14', 'arch', R.office, { fit: 'classroom' }),
  ouch: s('SHORT WAIT URGENT CARE', '#a8241f', '#ffffff', 'osw', R.office, { fit: 'clinic' }), gym: s('SWEAT EQUITY', '#1c1c1e', '#ffb02a', 'osw', R.office, { fit: 'fitness', gate: 13, acc: 0x2a2c30, col: 0xb8b2a4, sub: 'GYM · OPEN LATE', deep: 24 }) };
const V = NORTH;
// ---- the superstore: two portals under brown stone, the garden behind its fence at the north end, thirty-four machines on the roof, docks at the back
export function bigValley(P) { const p = LOT.bigValley.poly;
  centre(P, { poly: [0, 1, 2, 7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map(i => p[i]), hw: 8.7, col: 0xd9c7a4, trim: 0xb89a72, units: 34, roof: 0xd9d8d4, every: 16,
    fronts: [{ a: 0, b: 1, type: 'plain', hw: 6.4, K: 'cmu', col: 0xcbb692, trim: 0x2f5a3a, groups: [{ len: 26, hw: 6.4, shops: [V.plants] }, { len: 17.2, hw: 8.0, shops: [V.tire] }] }, { a: 2, b: 3, type: 'market', hw: 9.0, shops: [V.food] }, { a: 6, b: 7, type: 'market', hw: 9.0, shops: [V.home] }],
    win: { 4: [6, 2.6, 1.0, 5.6] }, back: [10, 11, 12, 13, 14, 15, 16], corner: 0 });
  binYard(P, X(P, -190), Z(P, 40), Math.PI / 2); hydrant(P, X(P, -318), Z(P, 176)); }
// ---- the corner: a pavilion with cut corners on the street, and behind it the offices along the side street
export function paddle(P) { centre(P, { poly: LOT.paddle.poly, hw: 5.8, col: 0xdcc6a0, trim: 0xb86a48, units: 5, fronts: [{ a: 0, b: 1, type: 'mission', hw: 5.8, shops: dp([{ ...V.grill, w: 1.4 }, V.vac], 13) }, { a: 2, b: 3, type: 'mission', hw: 5.8, shops: dp([V.cell], 9) }, { a: 4, b: 5, type: 'mission', hw: 5.8, shops: dp([{ ...V.thai, w: 1.4 }, V.vac], 8) }], win: { 1: [1, 2.6, 2.0, 0.6], 3: [1, 2.6, 2.0, 0.6] }, back: [5], corner: 0, towers: [{ a: 1, b: 2, h: 7.4, out: 0.3 }] }); }
export function longWalk(P) { const p = LOT.longWalk.poly, u = LOT.urgent.poly;
  centre(P, { poly: [p[0], p[1], p[14], p[15], p[16], p[17], p[30]], hw: 8.1, col: 0xdccdb0, trim: 0xb86a48, units: 9, fronts: [{ a: 1, b: 2, type: 'flats', hw: 8.1, shops: dp([V.county, V.rain, V.brace, V.algebra, V.knee], 12) }], win: { 0: [3, 1.7, 1.5, 1.0, 2, 3.4], 3: [2, 1.7, 1.5, 1.0, 2, 3.4], 5: [12, 1.7, 1.5, 1.0, 2, 3.4] }, corner: 0 });
  centre(P, { poly: [u[1], u[2], u[4], u[5], u[8], u[11], u[12], u[13]].map(q => [q[0], q[1]]), hw: 4.6, col: 0xe0d6c0, trim: 0xa8241f, units: 3, fronts: [{ a: 1, b: 3, type: 'plain', hw: 4.9, trim: 0xa8241f, col: 0xe0d6c0, shops: dp([V.ouch], 13) }], win: { 4: [3, 1.8, 1.5, 0.9], 7: [3, 1.8, 1.5, 0.9], 6: [3, 1.6, 1.4, 1.0] }, corner: 0 }); hydrant(P, X(P, -507), Z(P, 30)); }
const GYM = [[-474, 31], [-474, 66.5], [-428.5, 66.5], [-428.5, 31]];
export function gym(P) { centre(P, { poly: GYM, hw: 7.6, K: 'cmu', col: 0xb8b2a4, trim: 0x2a2c30, roof: 0x4c4e52, units: 9, fronts: [{ a: 1, b: 2, type: 'market', hw: 7.6, shops: [V.gym] }], win: { 2: [5, 2.4, 1.2, 4.4], 0: [5, 2.4, 1.2, 4.4] }, back: [3], corner: 0 }); }
// ---- the car park: lamps down its rows, the board by the road
export function northLot(P) { for (const [x, z] of [[-480, 90], [-480, 125], [-450, 90], [-450, 125], [-415, 90], [-415, 125], [-415, 55], [-380, 60], [-380, 95], [-380, 130], [-345, 45], [-345, 80], [-345, 115], [-345, 150]]) lotLamp(P, X(P, x), Z(P, z), 0, 2); pylon.tall(P, X(P, -503.5), Z(P, 158), Math.PI / 2, 'Big Valley Center', [V.food, V.grill, V.gym, V.thai, V.ouch]); }
