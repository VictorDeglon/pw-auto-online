// Poway's tracts, 1955 to 1990: Twin Peaks, Tierra Bonita, Rolling Hills, Arbolitos, Garden Road: zones 5, 6 and 7 (src/world/towns/index.js says what goes here; docs/ZONES.md what stands there)
// Every house is planned on its real footprint as one of the types that were built here in its street's years (tracts/types.js), with sixty years of its own since, and drawn from parts
// (tracts/house.js, roof.js, extras.js; near the camera tracts/parts.js); its lot goes with it (tracts/yard.js). docs/towns/tracts.md has the whole of it.
import * as THREE from 'three';
import { TYPE } from '../bldgen.js'; import { wings } from '../roofs.js'; import { drawHouse, planHouse, FL } from './tracts/house.js'; import { CLAY } from './tracts/types.js'; import { planLot, drawLot, homes, forget, PLANTS, WEAR, EDGES } from './tracts/yard.js'; import { bankPlants } from './tracts/slopes.js'; import { lookOther, planOther } from './tracts/others.js'; import { townBlocks } from './tracts/parts.js'; import { Pen, hex, mul, once } from './tracts/pen.js'; import { farHouse } from './tracts/far.js'; import { moveIn } from '../homes/index.js'; import { PLACES, STONES, TREES, CLEAR, WORN } from './tracts/landmarks.js';
// the years each part was built over, and where it's country: the edges of the zones as boxes, the first that holds a point
const PARTS = [{ b: [-1200, -3000, 1300, -1700], y: [1960, 1986] }, { b: [-3200, -3300, -1200, -600], y: [1972, 1989] }, { b: [1000, -400, 3600, 1300], y: [1959, 1982] }];
const partAt = (x, z) => PARTS.find(p => x >= p.b[0] && x < p.b[2] && z >= p.b[1] && z < p.b[3]) || PARTS[0];
// the aerial photo's word on a roof: clay is clay, else the type's own roofing in the photo's colour (held to what that roofing comes in)
const photoRoof = (H, q) => { if (!q) return null; const mat = q.clay ? 'C' : H.T.roof.mat === 'C' ? 'T' : H.T.roof.mat, mean = q.mean[mat === 'S' ? 'shingle' : 'tile'], k = [0.45, 2.2]; if (mat === 'F' || mat === 'B') return null; const c = hex(0xffffff); if (mat === 'C') { const t = hex(0xa4694f), y = v => 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2], g = Math.min(1.35, Math.max(0.6, y(q.c) / y(t.toArray()))); c.setRGB(...t.toArray().map((v, i) => (v * g * 0.6 + q.c[i] * 0.4) / CLAY[i])); } // (the photo's haze would turn terracotta pink: it says how light, and a part of the hue)
  else if (mat === 'S') { const own = hex(H.T.roof.c ?? 0x6b5c4c), P = own.toArray(), m = q.c.map((v, i) => v * 0.75 + P[i] * 0.25), L = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2], g = Math.min(0.26, Math.max(0.05, L)) / L; c.setRGB(...m.map((v, i) => v * g / mean[i])); } // (shingles give back 5 to 26 % of the light, the photo's median 15: held to that. Kept over 36 % as tiles are, every one of them came out white in the game)
  else c.setRGB(...q.c.map((v, i) => Math.min(k[1], Math.max(k[0], v / mean[i])))); return { mat, rc: c }; };
// what src/world/homes needs to open this one: where its doors are and what they look like (its rooms are planned when you come near)
const settle = (B, H, T, again = null) => { const D = H.doorAt, G = H.gateAt, q = d => d && { u: d.e.a[0] + d.e.T[0] * (d.u0 + d.u1) / 2, w: d.e.a[1] + d.e.T[1] * (d.u0 + d.u1) / 2, nu: d.e.n[0], nw: d.e.n[1], wide: d.u1 - d.u0, k: d.k, c: d.c ?? H.paint.door, two: d.two, p: null, n: null }, Y = B.yard; if (D) moveIn(B, { f: { ...H.f }, y: T.ground + FL, front: q(D), gate: q(G) || null, was: G && G.open || null, year: H.year || 1968, stands: H.stands || null, house: again || (() => Y.house) }); };

// These houses for any town whose map houses are still plain ones: ...houseTown({ span, mine, oaks }) in its export (yard, draw, col and far of ./index.js), and they are planned, planted, drawn, seen from far off and walked into like the ones here.
//   span(x, z) -> [first, last] year its streets were built; mine(x, z) -> false: leave this one to the shared builder (default: all of them); oaks(x, z) -> did the graders leave oaks
// What their yards plant and wear away is handed over with this town's own (plants and paint, below): the town itself has nothing more to do.
//   kept: () => [[x, z, x, z, ...], ...], ground the town has built on itself (its `clear`): no fence, shed, bed or plant of a yard goes in there; a drive may still cross it to its gate
export function houseTown({ span, mine = () => true, oaks = () => false, kept = null }) {
  let K = null; const C = 8, keeps = (x, z) => { if (!K) { K = new Map(); for (const p of kept()) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } for (let i = Math.floor(a / C); i <= Math.floor(c / C); i++) for (let j = Math.floor(b / C); j <= Math.floor(d / C); j++) { const k = i * 65536 + j, L = K.get(k); if (L) L.push(p); else K.set(k, [p]); } } } // (by squares of 8 m, the first time anybody asks)
    for (const p of K.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []) { let n = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) n = !n; if (n) return true; } return false; };
  const col = B => { const H = B.yard.house, m = H.T.roof.mat; return { wall: hex(H.paint.wall).multiplyScalar(H.paint.k), roof: mul(hex(H.roofC), m === 'F' ? 0.4 : m === 'S' ? 1.3 : 0.95) }; }; // (as they look, the scans' own colour in them)
  return {
    // a house and its lot, planned when it registers
    yard(o, Q) { const { cx: x, cz: z } = o; if (!o.P || o.P.type !== TYPE.house || !mine(x, z)) return null; const Y = planLot({ ...o, span: span(x, z), rural: !!o.rural, oaks: oaks(x, z) }, kept ? { ...Q, kept: keeps } : Q); if (Y) o.P.split = null; return Y; }, // (where a second floor goes is this builder's own choice: the shared plan's raised wing went to the old one, one large house in five)
    // ... and drawn with its chunk. T: see index.js
    draw(B, T) { const Y = B.yard, H = Y.house, G = new Pen(H.f, T.ground), o = drawHouse(H, G, { natural: T.natural, photo: photoRoof(H, T.photo), foot: T.foot, solar: undefined }); const put = once(T.put); G.flush(put); const near = o.near, items = o.items; drawLot(H, Y, { ...T, flat: B.flat, put, near, items }); settle(B, H, T); return { items, near, tops: o.tops.map(t => G.at(...t)) }; },
    col,
    // the house from far off, in its colours (put(a, b, c, colour, normal); y0: where its walls start, in the world)
    far(B, put, y0, ground) { const H = B.yard.house, G = new Pen(H.f, ground), c = col(B); return farHouse(H, G, put, { y0: Math.min(-0.3, y0 - ground), wall: c.wall, roof: c.roof }) > 0; } };
}

// These houses on a yard the shared planner laid out (src/world/yards.js), for a town of thousands: ...fitTown({ span }) gives fits and draw (./index.js). Nothing is planned while the map loads and
// nothing about the lot changes, neither its drive, walk, fences and plants nor what it looks like from far off: when its chunk is drawn the house is planned round the garage door and the front door the yard has.
// What the town's rules made of it stays (the shared plan): how many floors, the roof's kind, slope, overhang and colour, the walls' paint and cladding, a foot of stone. This builder adds the form: wings, porch, windows, trim, chimney, wear, rooms.
//   kept: true: its owners' rules keep it up: no bars, no swamp coolers, no awnings, walls that are painted or clean
const MATS = { clay: 'C', tile: 'T', shingle: 'S', metal: 'B' }, KINDS = { spanish: [['spanish', 'spanish', 'tile80'], ['two80']], tract: [['tile80'], ['two80']], ranch: [['hip', 'tile80', 'farm'], ['two80', 'boxy']], estate: [['tile80', 'spanish'], ['two80']], cottage: [['farm', 'tile80'], ['two80', 'boxy']], bungalow: [['hip', 'ranch'], ['boxy']] };
// the wing the shared builder raises a storey (P.split: the second rectangle of the footprint, 40 m2 or more), in the house's own axes
function highBand(flat, f) { const W = wings(flat, 0.5), q = W && W.rects[1]; if (!q || (q[2] - q[0]) * (q[3] - q[1]) < 40) return null; const b = { u0: 1e9, u1: -1e9, w0: 1e9, w1: -1e9 };
  for (const [u, v] of [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]]) { const x = u * W.ux + v * W.vx - f.ax, z = u * W.uz + v * W.vz - f.az, a = x * f.tx + z * f.tz, d = -(x * f.ox + z * f.oz); b.u0 = Math.min(b.u0, a); b.u1 = Math.max(b.u1, a); b.w0 = Math.min(b.w0, d); b.w1 = Math.max(b.w1, d); } return b; }
//   style(T, x, z, P): the place's last word on the type (./tracts/types.js), P the shared plan
export function fitTown({ span, kept = false, on = () => true, style = null }) {
  const LAST = new Map(), plan = B => { if (LAST.has(B)) return LAST.get(B); const P = B.plan, Y = B.yard, R = P.roof, K = KINDS[P.look], G = Y.gar, d = Y.drive; let H = null;
    if (K && MATS[R.mat] && /^(hip|gable|cross)$/.test(R.form)) { const band = P.floors < 2 && P.split ? highBand(B.flat, Y.f) : null, wing = !!band, fl = P.floors >= 2 || wing ? 2 : 1, L = K[wing ? 0 : fl - 1], /* (split: its second wing stands a storey higher) */ type = L[Math.floor(B.seed * 7919) % L.length];
      H = planHouse({ flat: B.flat, f: Y.f, seed: B.seed, floors: fl, x: B.cx, z: B.cz, span: span(B.cx, B.cz), type, fit: { gar: G && { u0: G.gx0, w: G.gw, len: d ? Math.hypot(d[3][0] - d[0][0], d[3][1] - d[0][1]) : 6 }, door: Y.door + 0.005 }, as: {
        type(T) { const all = R.gables === 'all'; Object.assign(T.roof, { form: R.form === 'hip' ? 'hip' : R.form === 'gable' || all ? 'gable' : 'hip', wing: R.form === 'hip' ? 'hip' : 'gable', pitch: R.pitch, over: R.over, mat: MATS[R.mat] }); if (P.skin) { T.wall = kept && /peel/.test(P.skin) ? 'siding_board_batten' : P.skin; T.upper = ''; if (/shiplap|board|lap|cedar/.test(T.roof.gable || '')) T.roof.gable = ''; } T.front = P.wains ? { skin: P.wains.skin, h: P.wains.h, on: 'all' } : null; if (wing) { T.up = 'wing'; T.band = band; delete T.y2; } if (style) style(T, B.cx, B.cz, P); },
        look(H) { const m = H.mods, r = H.sk % 97 / 97; H.T.roof.mat = MATS[R.mat]; if (R.col >= 0) { H.roofC = R.col; H.asIs = true; } Object.assign(H.paint, { wall: P.wallHex, k: 1 }); { const W = wings(B.flat, 0.5); if (W) H.T.roof.most = R.pitch * Math.max(...W.rects.map(q => Math.min(q[2] - q[0], q[3] - q[1]))) / 2 + 0.2; } /* (no ridge stands higher over its walls than the shared one: trees are clear of that) */ m.add = false; m.open = r < 0.04; if (kept) { H.kept = true; m.bars = m.cooler = m.awn = m.turbine = false; H.wallLook = [12, 8, 14, 1, 11, 13][H.sk % 6]; H.edge = 1; } } } });
      if (H) { const b = Y.fences.filter(f => !f[4]).map(f => Math.hypot(f[2] - f[0], f[3] - f[1]) + 0.9 - H.box.w1); H.back = b.length ? Math.max(0, Math.min(...b)) : 0; } } // (how deep the back yard is, by its side fences: a patio cover wants the room)
    LAST.set(B, H); if (LAST.size > 40) LAST.delete(LAST.keys().next().value); return H; };
  return { houseOf: plan, fits: B => !!(B.plan && B.plan.type === TYPE.house && B.yard.f && on(B.cx, B.cz) && plan(B)),
    draw(B, T) { const H = plan(B), G = new Pen(H.f, T.ground), o = drawHouse(H, G, { natural: T.natural, photo: photoRoof(H, T.photo), foot: T.foot, solar: undefined }); G.flush(once(T.put)); settle(B, H, T, () => plan(B)); return { items: o.items, near: o.near, tops: o.tops.map(t => G.at(...t)) }; } };
}

export default {
  id: 'tracts', boxes: PARTS.map(p => p.b), rebuilt: PARTS.map(p => p.b),
  regions: ['starridge', 'silverset', 'twin-peaks', 'meadowbrook', 'arbolitos', 'garden-road', 'poway-oaks', 'pomerado'],
  ...houseTown({ span: (x, z) => partAt(x, z).y, oaks: (x, z) => partAt(x, z) === PARTS[2] }),
  blocks: townBlocks,
  look(o, S) { lookOther(o, S); }, plan(P, o, S) { planOther(P, o, S); },
  // the yards' own planting, the oaks and pines the parks were given, and what holds the banks between the lots
  plants(add, U) { for (const [sp, x, z, h, o] of PLANTS) add(sp, x, z, h, o); for (const [sp, x, z, h, o] of TREES) add(sp, x, z, h, o); for (const [x, z, w] of STONES) add('boulder', x, z, w, { kinds: w > 3.5 ? ['big', 'bed', 'tall'] : ['stone', 'tall'] }); if (U && U.heightAt) for (const [sp, x, z, h] of bankPlants(homes(), U, (x, z) => PARTS.findIndex(p => x >= p.b[0] && x < p.b[2] && z >= p.b[1] && z < p.b[3]))) add(sp, x, z, h); forget(); },
  paint(P) { for (const L of [WORN, WEAR]) for (const [pts, r, k, o] of L) P.brush(pts, r, k, o); if (P.edge) for (const e of EDGES) P.edge(...e); WEAR.length = EDGES.length = 0; }, // the grass worn round tables, benches, swings and dugouts; the lots' bare foot of the wall, short cuts and dry parts
  clear: CLEAR, places: PLACES,
  skip(flat, x, z) { return Math.hypot(x + 2399.4, z + 1998.5) < 3; }, // (mapped as a building: the play tower of the mini park, built there as one)
};
