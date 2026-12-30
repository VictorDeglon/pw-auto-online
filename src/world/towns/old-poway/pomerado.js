// Pomerado Road below Poway Road, its west side: a corner store on its own lot, a long shed of workshops with a bottle shop at the road, two service blocks with tile round their edge, a church in a flat box.
// Outlines are the map's (roadlots.js), roofs and yards the aerial's, the trades the map's; names are made up.
import LOT from './roadlots.js';
import { centre } from './centre.js';
import { vend, bin } from './strips.js';
import { binYard, hydrant, blue, lotLamp, ROOM } from './stucco.js';
import { eave } from './twinpeaks.js';
const R = ROOM, s = (name, bg, fg, f, room, o = {}) => ({ name, bg, fg, f, room, ...o }), X = (P, x) => x - P.C.x, Z = (P, z) => z - P.C.z, { PI } = Math;
const TAN = [0xb29a78, 0xa48c6b, 0xbda584, 0x9a8263, 0xad9472], WALL = 0xd9cbb0, TRIM = 0xb09a78;
export const POM = {
  night: s('NIGHT & DAY MARKET', '#1f5a3a', '#ffffff', 'osw', R.store, { fit: 'market', deep: 10, sub: 'COLD DRINKS · HOT COFFEE' }), torque: s('GOOD TORQUE AUTO', '#1f3a5a', '#ffd23a', 'kan', R.store, { fit: 'works', w: 0.6 }), torqueB: s('BRAKES · CLUTCHES · TUNE-UPS', '#1f3a5a', '#ffd23a', 'osw', R.store, { fit: 'works', drive: 1, w: 1.5 }), tint: s('CLEAN PIPE SMOG', '#e8e4d2', '#8a2418', 'arch', R.store, { fit: 'works', door: 1 }),
  hoagie: s('HALF A HOAGIE', '#b8321f', '#fff0c8', 'rye', R.diner, { fit: 'sandwich', w: 0.9 }), shelf: s('BACK ROAD BOTTLE SHOP', '#2a2622', '#e8b45a', 'kan', R.store, { fit: 'liquor', trade: 'liquor' }), office: s('LONG LEASE STORAGE', '#e8b02a', '#24303a', 'osw', R.office, { fit: 'office', w: 0.8 }),
  gear: s('SECOND GEAR SERVICE CENTER', '#7a1f1a', '#fff0d0', 'osw', R.store, { fit: 'works', w: 0.7 }), gearB: s('FOREIGN & DOMESTIC', '#7a1f1a', '#fff0d0', 'osw', R.store, { fit: 'works', drive: 1, w: 1.4 }), glass: s('GLASS IN AN HOUR', '#1f6aa8', '#ffffff', 'kan', R.store, { fit: 'works', door: 1 }), north: s('TRUE NORTH ALIGNMENT', '#24382e', '#f0e2b0', 'arch', R.store, { fit: 'works', door: 1 }),
  patch: s('PATCH & PUMP TIRES', '#22262a', '#ffe04a', 'kan', R.store, { fit: 'works', trade: 'tyres', w: 0.7 }), patchB: s('TIRES · WHEELS · FLATS FIXED', '#22262a', '#ffe04a', 'osw', R.store, { fit: 'works', trade: 'tyres', drive: 1, w: 1.4 }), seat: s('THREAD & FOAM UPHOLSTERY', '#5a3a24', '#f4e2c0', 'rye', R.store, { fit: 'works', door: 1 }),
  lamp: s('LAMP & TABLE FELLOWSHIP', '#e9e2d0', '#4a3a5a', 'jos', R.office, { fit: 'church', trade: 'church', sub: 'SUNDAY 10 · ALL WELCOME', deep: 16 }) };
const K = POM;
// The land falls two and three metres along these long buildings, so they come down it in sections, each with a floor and a roof of its own: the line across from front p-q to back r-s, part t of the way along (party: how high the next section's roof stands on this one's wall)
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], cutAt = (p, q, r, s, t) => { const c = mix(p, q, t), dot = (a, b) => (b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1]); return [c, mix(r, s, dot(r, c) / dot(r, s))]; } /* (square to the front: a room wants straight walls) */, SKIRT = { tile: TAN, y: 4.1, r: 1.3, e: 0.9 };

// ---- the corner store: a white flat roof, its front to the road, cars before it and at its side
export function nightDay(P) { const q = LOT.pomStore.poly, p = [q[0], q[1], q[2], [q[0][0], q[2][1]]]; centre(P, { poly: p, hw: 4.6, col: 0xe2dcca, trim: 0x1f5a3a, roof: 0xe4e4e0, units: 4, fronts: [{ a: 1, b: 2, type: 'plain', hw: 4.7, can: 0x1f5a3a, trim: 0x1f5a3a, col: 0xe2dcca, shops: [K.night] }], win: { 0: [1, 1.8, 1.4, 1.0] }, back: [3], corner: 0 });
  binYard(P, X(P, -2624.6), Z(P, -188), PI / 2); vend(P, X(P, -2608.6), Z(P, -184.6), 1); bin(P, X(P, -2606.4), P.gy(X(P, -2606.4), Z(P, -194)), Z(P, -194)); hydrant(P, X(P, -2590.5), Z(P, -206)); lotLamp(P, X(P, -2598), Z(P, -178.6), PI, 1); }

// ---- the long shed: bays along its south side, the bottle shop and a counter for sandwiches at the road end
export function longShed(P) { const p = LOT.pomShed.poly, [aS, aN] = cutAt(p[1], p[2], p[0], p[4], 0.415), [bS, bN] = cutAt(p[1], p[2], p[0], p[4], 0.62), o = { hw: 5.6, col: WALL, trim: 0x5a6066, roof: 0xe4e4e0, every: 14, corner: 0 }, auto = { type: 'auto', hw: 5.6, col: WALL, band: 0x1f3a5a };
  centre(P, { ...o, poly: [p[1], aS, aN, p[0]], units: 4, fronts: [{ a: 0, b: 1, ...auto, shops: [K.torque, K.torqueB] }], party: { 1: 4.6 }, back: [2] });
  centre(P, { ...o, poly: [aS, bS, bN, aN], units: 2, fronts: [{ a: 0, b: 1, ...auto, off: -1, shops: [K.tint] }], party: { 1: 5.0, 3: 9 }, back: [2] });
  centre(P, { ...o, poly: [bS, p[2], p[3], p[4], bN], units: 3, fronts: [{ a: 0, b: 1, groups: [K.office, K.hoagie, K.shelf].map(q => ({ type: 'plain', hw: 5.4, len: (q.w ?? 1) * 8, col: 0xe2d6bc, can: 0x7a2a1c, trim: 0x7a2a1c, shops: [q] })) }], win: { 2: [2, 1.6, 1.4, 1.0], 3: [2, 1.4, 0.9, 2.6] }, party: { 4: 9 } });
  binYard(P, X(P, -2660.4), Z(P, -58), PI / 2); }

// ---- two service blocks, tile round the edge of flat roofs; bays to one side, windows to the other
export function gearBlock(P) { const p = LOT.pomGear.poly, [cS, cN] = cutAt(p[0], p[1], p[3], p[2], 0.51), o = { hw: 5.6, col: 0xdccba8, trim: TRIM, roof: 0xe0dcd0, units: 4, every: 14, tile: TAN, corner: 0 }, auto = { a: 0, b: 1, type: 'auto', hw: 5.6, col: 0xdccba8, band: 0x7a1f1a };
  centre(P, { ...o, poly: [p[0], cS, cN, p[3]], fronts: [{ ...auto, shops: [K.gear, K.gearB] }], win: { 2: [4, 1.6, 1.3, 1.0], 3: [3, 1.6, 1.4, 1.0] }, party: { 1: 4.8 }, more(P, { pts }) { eave(P, pts[2], pts[3], { ...SKIRT, off: [0.9, 0] }); eave(P, pts[3], pts[0], SKIRT); } });
  centre(P, { ...o, poly: [cS, p[1], p[2], cN], fronts: [{ ...auto, off: -1, shops: [K.glass, K.north] }], win: { 1: [3, 1.6, 1.4, 1.0], 2: [4, 1.6, 1.3, 1.0] }, party: { 3: 9 }, more(P, { pts }) { eave(P, pts[1], pts[2], SKIRT); eave(P, pts[2], pts[3], { ...SKIRT, off: [0, 0.9] }); } });
  binYard(P, X(P, -2660.6), Z(P, 2), PI / 2); for (const i of [0, 1]) blue(P, X(P, -2604.6), Z(P, 3.4 - i * 2.8), PI / 2); }
export function patchBlock(P) { const p = LOT.pomPatch.poly, [cN, cS] = cutAt(p[3], p[0], p[2], p[1], 0.66), o = { hw: 5.6, col: 0xdccba8, trim: TRIM, roof: 0xe0dcd0, units: 4, every: 14, tile: TAN, corner: 0 }, auto = { type: 'auto', hw: 5.6, col: 0xdccba8, band: 0x22262a };
  centre(P, { ...o, poly: [p[3], cN, cS, p[2]], fronts: [{ a: 0, b: 1, ...auto, shops: [K.patch, K.patchB] }], win: { 2: [6, 1.6, 1.3, 1.0], 3: [2, 1.6, 1.4, 1.0] }, party: { 1: 9 }, more(P, { pts }) { eave(P, pts[2], pts[3], { ...SKIRT, off: [0.9, 0] }); eave(P, pts[3], pts[0], SKIRT); } });
  centre(P, { ...o, poly: [cN, p[0], p[1], cS], units: 2, fronts: [{ a: 0, b: 1, ...auto, off: -1, shops: [K.seat] }], win: { 1: [2, 1.6, 1.4, 1.0], 2: [3, 1.6, 1.3, 1.0] }, party: { 3: 4.6 }, more(P, { pts }) { eave(P, pts[1], pts[2], SKIRT); eave(P, pts[2], pts[3], { ...SKIRT, off: [0, 0.9] }); } }); }

// ---- the church: a plain white-roofed box somebody gave a tall front
export function lampTable(P) { centre(P, { poly: LOT.pomChurch.poly, hw: 5.4, col: 0xe6dfcf, trim: 0x8a7a94, roof: 0xe6e6e2, units: 5, fronts: [{ a: 3, b: 4, type: 'plain', hw: 6.2, can: 0x4a3a5a, trim: 0x4a3a5a, col: 0xe6dfcf, shops: [K.lamp] }], win: { 1: [3, 1.0, 2.0, 0.9], 2: [4, 1.0, 2.0, 0.9], 4: [3, 1.0, 2.0, 0.9] }, back: [0], room: R.office, corner: 0 });
  P.at(X(P, -2588), P.gy(X(P, -2588), Z(P, 52)), Z(P, 52), PI / 2, () => { P.rod([0, 0, 0], [0, 7.4, 0], 0.07, 0x8a7a94, { rough: 0.45, metal: 0.5 }); P.rod([-0.9, 5.9, 0], [0.9, 5.9, 0], 0.07, 0x8a7a94, { rough: 0.45, metal: 0.5 }); P.box(-0.4, 0.4, -0.3, 0.35, -0.4, 0.4, 0xb7a487, { mat: 'k:stone' }); P.solid([-0.4, -0.4, 0.4, -0.4, 0.4, 0.4, -0.4, 0.4], -0.3, 2); }); }
