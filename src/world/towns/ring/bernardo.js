// Rancho Bernardo: the office campuses of the eighties and nineties, the big stucco house with its court in the town centre, the swim and tennis club with its walled pool.
import { SITES } from './sites.js';
import { cellsOf, farPlace } from './park.js';
import { office, farOffice } from './office.js';
import { mission, tower, fountain, arcade, CLAY, STUCCO } from './mission.js';
import { nameWall, court, clutter, blockWall, slabSign } from './site.js'; import { SIGNS } from './lots.js';
import { lin, tone, pick, rng } from './kit.js';
import { trough } from './green.js';
import { inPoly } from './tiltup.js';

// ---- the campuses by the freeway: low offices in lawns, the odd glass one
const OFF = { style: (H, r) => H.A > 3200 ? pick(r, ['ribbon', 'grid']) : pick(r, ['ribbon', 'ribbon', 'grid', 'curtain']) };
const lawns = (Y, F, h, r) => { const sg = SIGNS[h.id]; if (sg) slabSign(Y, F, sg[0], sg[1], sg[2], h.name, 15000 + (h.id * 37 % 1900), { col: lin(0xd9cdb6), trim: lin(h.look.accent || h.look.trim), r }); if (h.walk) { const [e, u, d] = h.walk; if (d > 4) for (const s of [-1, 1]) planter(Y, e, u + s * 6.6, 2.4, 2.2, 1.6, h.look.base); if (r() < 0.5 && d > 6) flags(Y, e, u - 7.5, 5.5); } const q = h.E.find(e => e !== h.front && e.L > 14 && !inPoly(...e.at(e.L / 2, 6), h.P)); if (q) clutter(Y, F, q, q.L * 0.3, 3, 'power', r); };
export function planter(Y, e, u, o, w, d, col) { Y.along(e, 0, () => { }); const [x, z] = e.at(u, o), y = Y.C.heightAt(x, z); Y.at(x - Y.C.x, y, z - Y.C.z, e.tx, e.tz, () => { for (const [a, b, c, k] of [[-w, w, -d, -d + 0.18], [-w, w, d - 0.18, d], [-w, -w + 0.18, -d + 0.18, d - 0.18], [w - 0.18, w, -d + 0.18, d - 0.18]]) Y.soft('cast', a, b, -0.4, 0.52, c, k, 0.02, col, true); Y.B.box('gravel', -w + 0.17, w - 0.17, -0.3, 0.42, -d + 0.17, d - 0.17, 0x5a4231); trough(Y, 0.41, w - 0.2, d - 0.2, rng(Math.round(x * 7 + z * 13))); }); }
export function flags(Y, e, u, o) { for (let i = 0; i < 3; i++) { const [x, z] = e.at(u + i * 1.9, o), y = Y.C.heightAt(x, z); Y.at(x - Y.C.x, y, z - Y.C.z, e.tx, e.tz, () => { Y.B.rod('cast', [0, -0.3, 0], [0, 0.16, 0], 0.3, 0xc4bfb2, 16); Y.B.rod('steel', [0, 0.1, 0], [0, i === 1 ? 10.6 : 9.4, 0], 0.075, 0xd0d3d5, 12, 0.035); Y.B.ball('steel', 0, i === 1 ? 10.68 : 9.48, 0, 0.09, 0xcaa24a, 10); const h = i === 1 ? 10.3 : 9.1, c = [0x8a2a24, 0xe9e6dc, 0x24466e][i], n = 7; for (let k = 0; k < n; k++) { const a = k / n * 1.7, b = (k + 1) / n * 1.7, z0 = Math.sin(k * 1.15) * 0.1, z1 = Math.sin((k + 1) * 1.15) * 0.1, d0 = 0.12 * a * a, d1 = 0.12 * b * b; for (const s of [1, -1]) { const V = [[0.07 + a, h - 1.1 - d0, z0 + s * 0.004], [0.07 + b, h - 1.1 - d1, z1 + s * 0.004], [0.07 + b, h - d1, z1 + s * 0.004], [0.07 + a, h - d0, z0 + s * 0.004]]; Y.B.quad('carpet', ...(s > 0 ? V : [V[1], V[0], V[3], V[2]]), [0, 0, s], [a, 0, b, 0, b, 1.1, a, 1.1], c); } } }); } }
export const rbOffices = SITES['rb-offices'], rbCells = cellsOf(rbOffices, { id: 'rb-campus', make: (Y, F, h) => office(Y, F, h, OFF), grounds: lawns, beds: { front: 1, side: 0.95, back: 0.8 }, size: 330 });
export const rbFar = farPlace('rb-campus-far', rbOffices, rbCells, { far: farOffice(OFF) });

// ---- the town centre's great house round its court, and the club
const HOUSE = SITES['rb-center'].filter(s => s[0] === 21002), CLUB = (SITES['rb-inn'] || []).filter(s => s[0] === 17249); // (the inn itself lies north of where the map has streets)
const farMission = (B, H, cx, cz, G) => { const c = lin(STUCCO[H.id % STUCCO.length]), k = lin(CLAY[H.id % CLAY.length]); for (const e of H.E) { const p = e.at(0), q = e.at(e.L), g = Math.min(G(...p), G(...q)) - 0.6; B.quad([p[0] - cx, g, p[1] - cz], [q[0] - cx, g, q[1] - cz], [q[0] - cx, H.top, q[1] - cz], [p[0] - cx, H.top, p[1] - cz], [-e.tz, 0, e.tx], c); } B.tri(H.P.map(p => [p[0] - cx, p[1] - cz]), H.top + 1.2, k); };
export const centre = cellsOf(HOUSE, { id: 'rb-house', make: (Y, F, h) => mission(Y, F, h, { floors: 3, storey: 3.2, roof: 'skirt', col: STUCCO[1], clay: CLAY[0], sides: e => e.L > 17 ? 'balcony' : e.L > 9 ? 'arch' : 'plain' }), grounds() { }, beds: { front: 0, side: 0.6, back: 0.6 }, size: 900 });
export const inn = cellsOf(CLUB, { id: 'rb-club', make: (Y, F, h) => mission(Y, F, h, { floors: 1, storey: 3.9, col: STUCCO[2], clay: CLAY[1], sides: e => e === h.front || e.L > 26 ? 'arcade' : e.L > 13 ? 'balcony' : 'plain' }), grounds() { }, beds: { front: 0, side: 0.8, back: 0.8, skip: e => e.L > 26 }, size: 1200 });
export const missionFar = [farPlace('rb-house-far', HOUSE, centre, { far: farMission }), farPlace('rb-club-far', CLUB, inn, { far: farMission })];
export const taken = [...rbOffices, ...HOUSE, ...CLUB];
