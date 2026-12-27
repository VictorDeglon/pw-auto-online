// The planned shopping centres: Carmel Mountain's long curve of shops with its two eight-sided pavilions and the freight terminal with three red bands behind it,
// and Rancho Bernardo's old town centre, white walls under red tile. Built with ring/retail.js on the footprints of ring/sites3.js.
import { SITES } from './sites3.js';
import { cellsOf, farPlace } from './park.js';
import { hall, farHall, roof, inPoly } from './tiltup.js';
import { office, farOffice } from './office.js';
import { mission, fountain, CLAY, STUCCO } from './mission.js';
import { retail, farRetail, pavilion, LOOKS, kindOf, pot, bench, table } from './retail.js';
import { court, clutter } from './site.js';
import { pylon } from './mesa.js';
import { ROW } from './ink.js'; import { PAVED } from './floors.js'; import { terraceOf, finishTerrace, seatAt } from './terrace.js';
import { N, lin, tone, rng, pick, GLASS } from './kit.js';

const meta = new Map(); for (const k in SITES) if (k !== 'gone') for (const s of SITES[k]) meta.set(s[0], { lot: s[7] || [], near: s[8] || [] });
const TERMINAL = 3025, SHED = new Set([3026, 2895, 2970, 4301, 13851, 27753]), OFFICE = new Set([2939, 2993, 2987, 2998]);
const CM = { look: LOOKS.carmel, meta }, OFF = { style: 'ribbon', floors: 2, look: { skin: 0xd7c7ab, trim: 0x9b5a47, metal: 0x3b423e, glass: 'bronze' } };

// ---- the terminal: a shed of 47,000 square metres, doors down its whole east side, three red bands over the roof that you see from the freeway
function bands(put, H) { const f = H.front, c = [Math.cos(0.29), Math.sin(0.29)]; for (const [x, z, L] of [[-4307, -2644, 154], [-4268, -2706, 160], [-4229, -2783, 144]]) put(x, z, L, c); } // (their middles and lengths, off the aerial)
// blank concrete all round but for the yard side, where it is all doors
const shed = H => { H.kind = 'works'; H.docks = new Set(H.E.filter(e => -e.tz > 0.75 && e.L > 26).map(e => e.i)); for (const i of H.docks) H.depth.set(i, 19); H.look = { ...H.look, base: 0xb9b6ac, band: 0xa9a69d, trim: 0x9c3a33, metal: 0x4b4e50, glass: 'grey' }; if (H.look.accent) H.look.accent = 0xa63a33; return H; };
function terminal(Y, F, H) { const { C } = Y; hall(Y, F, shed(H), {}); const red = lin(0xa63a33), y = H.top; bands((x, z, L, [cx, cz]) => Y.at(x - C.x, y, z - C.z, cx, cz, () => { Y.soft('trim', -L / 2, L / 2, -0.6, 1.5, -4.4, 4.4, 0.06, red); for (let u = -L / 2 + 0.6; u < L / 2; u += 0.6) Y.B.box('trim', u - 0.02, u + 0.02, 1.5, 1.545, -4.38, 4.38, tone(red, 1.08)); for (const s of [-1, 1]) { Y.soft('trim', s * (L / 2 + 2.2) - 2.2, s * (L / 2 + 2.2) + 2.2, 0.1, 1.5, -4.4, 4.4, 0.06, red); } F.decal('drip', [-L / 2, -0.5, 4.41], [-L / 2 + 5, -0.5, 4.41], [-L / 2 + 5, 1.4, 4.41], [-L / 2, 1.4, 4.41]); }), H); return H; }
const farTerminal = (B, H, cx, cz, G) => { farHall(B, shed(H), cx, cz, G); const red = [0.36, 0.045, 0.035]; bands((x, z, L, [c, s]) => { const p = (u, v, y) => [x + c * u - s * v - cx, H.top + y, z + s * u + c * v - cz], l = L / 2 + 4; B.quad(p(-l, 4.4, 1.5), p(l, 4.4, 1.5), p(l, -4.4, 1.5), p(-l, -4.4, 1.5), [0, 1, 0], red); for (const v of [4.4, -4.4]) B.quad(...(v > 0 ? [p(-l, v, -0.6), p(l, v, -0.6), p(l, v, 1.5), p(-l, v, 1.5)] : [p(l, v, -0.6), p(-l, v, -0.6), p(-l, v, 1.5), p(l, v, 1.5)]), [-s * Math.sign(v), 0, c * Math.sign(v)], tone(red, 0.85)); }, H); };

// ---- where the row turns: paved, a fountain, seats round it, the directory
const nearest = (x, z, L) => L.reduce((b, s) => { const f = s[6]; let d = 1e9; for (let i = 0; i < f.length; i += 2) d = Math.min(d, Math.hypot(f[i] - x, f[i + 1] - z)); return d < b[0] ? [d, s] : b; }, [1e9, null])[1];
const PAV = [[-4044.2, -2548.6, 8.8, 0.29], [-4069, -2474.4, 8.8, 0.29]], SQUARE = [-4090, -2342, 11];
export function disc(Y, x, z, R, col, up, mat, R0 = 0) { const G = Y.C.heightAt, n = 36, m = Math.max(1, Math.round((R - R0) / 2.4)), c = Array.isArray(col) ? col : lin(col); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = -i / n * 6.2832, b = -(i + 1) / n * 6.2832, r0 = R0 + (R - R0) * j / m, r1 = R0 + (R - R0) * (j + 1) / m, p = (r, t) => { const X = x + Math.cos(t) * r, Z = z + Math.sin(t) * r; return [X - Y.C.x, G(X, Z) + up, Z - Y.C.z]; }, q = [p(r0, a), p(r1, a), p(r1, b), p(r0, b)]; Y.B.quad(mat, q[0], q[1], q[2], q[3], [0, 1, 0], q.flatMap(v => [v[0], -v[2]]), c); } }
function* square(C) { const { yard } = yield* kitOf(), Y = yard(C), F = yard(C), r = rng(77), [x, z, R] = SQUARE, K = LOOKS.carmel; disc(Y, x, z, R - 0.75, PAVED.square.walk, 0.1, N.paver, 4.55); disc(Y, x, z, R, PAVED.square.ring, 0.1, N.paver, R - 0.75); disc(Y, x, z, 4.55, PAVED.square.ring, 0.1, N.paver); fountain(Y, x, z, 2.7); yield; const T = terraceOf(C), P = T.P; P.block(x - C.x, z - C.z, 3.1); for (const [k, v] of [[0.3, 1], [2.35, 1], [4.45, 1.1]]) { const X = x + Math.cos(k) * 7.2 * v, Z = z + Math.sin(k) * 7.2 * v, y = C.heightAt(X, Z) + 0.11; P.block(X - C.x, Z - C.z, 0.62); Y.at(X - C.x, y, Z - C.z, 1, 0, () => F.at(X - C.x, y, Z - C.z, 1, 0, () => pot(Y, F, r, K, 1.3))); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.9 + (r() - 0.5) * 0.3, X = x + Math.cos(a) * 4.15 - C.x, Z = z + Math.sin(a) * 4.15 - C.z, [k, v] = i === 3 ? T.spare : T.bench; P.bench(k, X, C.heightAt(X + C.x, Z + C.z) + 0.11, Z, Math.atan2(-Math.cos(a), -Math.sin(a)) + (r() - 0.5) * 0.12, v); }
  const way = T.X.next('coffee'), way2 = T.X.next('sweet'); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.55 + (r() - 0.5) * 0.35, q = 7.6 + r() * 1.7, X = x + Math.cos(a) * q - C.x, Z = z + Math.sin(a) * q - C.z; P.set(X, C.heightAt(X + C.x, Z + C.z) + 0.11, Z, a > 1.2 && a < 4.4 ? way : way2, { umbrella: r() < 0.75, room: { reach: 0.5 } }); } yield* finishTerrace(C);
  const g = new C.THREE.Group(); Y.done(C.group); F.done(g, { cast: false }); C.group.add(g); C.each((dt, n, you) => { g.visible = Math.hypot(you.x - x, you.z - z) < 80; }); }
const kitOf = function* () { return { yard: (yield 0) || YARD }; }; import { yard as YARD } from './kit.js';

// ---- the plaza's cells
const PYLONS = [[-3829, -2478, 1.05], [-4312, -2169, 2.7], [-4474, -2300, 1.35], [-3800, -2632, 1.45]];
const makeCM = (Y, F, H) => H.id === TERMINAL ? terminal(Y, F, H) : SHED.has(H.id) ? hall(Y, F, H) : OFFICE.has(H.id) ? office(Y, F, H, OFF) : retail(Y, F, H, CM);
const farCM = (B, H, cx, cz, G) => H.id === TERMINAL ? farTerminal(B, H, cx, cz, G) : SHED.has(H.id) ? farHall(B, H, cx, cz, G) : OFFICE.has(H.id) ? farOffice(OFF)(B, H, cx, cz, G) : farRetail(CM)(B, H, cx, cz, G);
const cm = SITES['cm-plaza'].filter(s => s[0] !== TERMINAL && s[0] !== 4237), term = SITES['cm-plaza'].filter(s => s[0] === TERMINAL);
// shop fronts are paved: only walls that look over no car park and lean on nobody have a bed
const offLot = k => H => { const M = meta.get(H.id); return { front: k, side: k, back: k * 0.6, skip: e => M && (M.lot[e.i] > 0 || M.near[e.i] > 0.2) }; };
const cmCells = cellsOf(cm, { id: 'cm-plaza', size: 150, see: 135, one: true, make: makeCM, grounds() { }, beds: offLot(0.8) }), termCells = cellsOf(term, { id: 'cm-freight', size: 900, see: 160, make: makeCM });
const small = (id, x, z, R, build) => ({ id, x: Math.round(x), z: Math.round(z), r: R, near: R + 50, build });
const things = [small('cm-square', SQUARE[0], SQUARE[1], 190, square), ...PAV.map(([x, z, R, a], i) => small('cm-pavilion' + i, x, z, 900, C => { const Y = YARD(C), F = YARD(C), s = nearest(x, z, cm), h = 10.2; pavilion(Y, F, x, z, { R, a, look: LOOKS.carmel, h, base: C.heightAt(x + 14, z + 6) + 0.1 }); const g = new C.THREE.Group(); Y.done(C.group); F.done(g, { cast: false }); C.group.add(g); C.each((dt, n, you) => { g.visible = Math.hypot(you.x - x, you.z - z) < 140; }); })),
  ...PYLONS.map(([x, z, a], i) => small('cm-pylon' + i, x, z, 330, C => { const Y = YARD(C), F = YARD(C); pylon(Y, F, x, z, a, rng(i * 91 + 7), { n: 6 }); Y.done(C.group); F.done(C.group, { cast: false }); }))];

// ---- Rancho Bernardo's town centre: tile on every edge, arches at the walk
const RBS = [...SITES['rb-town'], ...SITES['rb-court']], RBE = SITES['rb-east'], RB = { look: LOOKS.bernardo, meta };
const small2 = H => H.A > 1300 ? 1 : 0, makeRB = (Y, F, H) => { const M = meta.get(H.id); return mission(Y, F, H, { floors: H.tall > 7.6 ? 2 : 1, storey: H.tall > 7.6 ? 3.5 : 4.3, col: pick(rng(H.id), STUCCO), clay: CLAY[H.id % 4], roof: H.A > 700 ? 'skirt' : undefined, sides: e => (M.near[e.i] || 0) > 0.6 ? 'blank' : e === H.front || M.lot[e.i] ? (e.L > 9 ? 'arcade' : 'plain') : e.L > 15 && small2(H) ? 'arch' : 'plain' }); };
const farRB = (B, H, cx, cz, G) => { const c = lin(pick(rng(H.id), STUCCO)), k = lin(CLAY[H.id % 4]), y = H.FL + (H.tall > 7.6 ? 7.25 : 4.55); for (const e of H.E) { const p = e.at(0), q = e.at(e.L), g = Math.min(G(...p), G(...q)) - 0.6, a = e.at(0.3, -2.8), b = e.at(e.L - 0.3, -2.8); B.quad([p[0] - cx, g, p[1] - cz], [q[0] - cx, g, q[1] - cz], [q[0] - cx, y, q[1] - cz], [p[0] - cx, y, p[1] - cz], [-e.tz, 0, e.tx], c); B.quad([p[0] - cx, y, p[1] - cz], [q[0] - cx, y, q[1] - cz], [b[0] - cx, y + 1.5, b[1] - cz], [a[0] - cx, y + 1.5, a[1] - cz], [-e.tz * 0.4, 0.9, e.tx * 0.4], k); } B.tri(H.P.map(p => [p[0] - cx, p[1] - cz]), y + 0.5, lin(0xd4d3cd)); };
const rbCells = cellsOf(RBS, { id: 'rb-town', size: 140, see: 140, one: true, make: makeRB, grounds: rbGrounds, beds: offLot(0.9) }), eastCells = cellsOf(RBE, { id: 'rb-east', size: 400, see: 150, one: true, make: (Y, F, H) => retail(Y, F, H, RB), grounds() { }, beds: offLot(0.8) });
function rbGrounds(Y, F, h, r) { const e = h.front, K = LOOKS.bernardo, M = meta.get(h.id), names = [...ROW].sort(() => r() - 0.5); let ni = 0;
  for (const v of h.E) if (v.L > 9 && (v === e || M.lot[v.i]) && !(M.near[v.i] > 0.6)) Y.along(v, h.FL, () => F.along(v, h.FL, () => { for (let u = 4.2; u < v.L - 2; u += 7.4) { const k = names[ni++ % names.length], c = lin(pick(r, [0x3b2a1e, 0x23382c, 0x2b3446, 0x4a2320])), hh = 1.5 * 64 / (k.length > 9 ? 640 : 640) * 1.0, w = 1.5; F.B.rod('iron', [u, 2.98, 1.55], [u, 3.35, 1.55], 0.012, 0x1d1a17, 5); F.B.rod('iron', [u, 2.98, 1.0], [u, 2.98, 2.35], 0.016, 0x1d1a17, 6); Y.B.box('planks', u - 0.028, u + 0.028, 2.5, 2.93, 0.82, 2.5, c); for (const s of [-1, 1]) F.at(u + s * 0.031, 2.71 - hh * 0.5, 1.66, 0, -s, () => F.ink(k, -w / 2, 0, 0.0, w, { col: '#f0dcae' })); // a board hung across the walk
    if (r() < 0.6) { const q = names[(ni + 7) % names.length]; Y.ink(q, u + 1.6, 2.82, 0.03, 2.3, { deep: 0.04, lit: false, col: '#3a2a1c' }); } } }));
  for (let u = 2.5; u < e.L - 1; u += 6 + r() * 5) { const [x, z] = e.at(u, 5.6); if (Math.abs(Y.C.heightAt(...e.at(u, 4)) - h.FL) > 0.4 || inPoly(x, z, h.P)) continue; const y = Y.C.heightAt(x, z) + 0.05; Y.at(x - Y.C.x, y, z - Y.C.z, e.tx, e.tz, () => F.at(x - Y.C.x, y, z - Y.C.z, e.tx, e.tz, () => { if (r() < 0.6) pot(Y, F, r, K); else seatAt(Y.C, e, u, 5.6, y, r() < 0.5 ? Math.PI : 0); })); } const q = h.E.find(v => v !== e && v.L > 9 && !(meta.get(h.id).near[v.i] > 0.3)); if (q) clutter(Y, F, q, 2.4, 1.4, 'power', r); }
export const plazaPlaces = [...cmCells, farPlace('cm-plaza-far', cm, cmCells, { far: farCM }), ...termCells, farPlace('cm-freight-far', term, termCells, { far: farCM }), ...things, ...rbCells, farPlace('rb-town-far', RBS, rbCells, { far: farRB }), ...eastCells, farPlace('rb-east-far', RBE, eastCells, { far: farRetail(RB) })];
export const plazaTaken = [...cm, ...term, ...RBS, ...RBE, ...(SITES.gone || []).map(f => [0, 0, 0, 0, 0, [], f])];
export const plazaStand = [...PAV.map(([x, z, R]) => ring8(x, z, R)), ring8(SQUARE[0], SQUARE[1], SQUARE[2]), ...PYLONS.map(([x, z]) => ring8(x, z, 2.4))];
function ring8(x, z, R) { return Array.from({ length: 8 }, (_, i) => [x + Math.cos(-i * 0.785) * R, z + Math.sin(-i * 0.785) * R]).flat().map(v => +v.toFixed(1)); }
