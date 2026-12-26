// The north's trails and dirt roads (traced.js): each in pieces of about 110 m, built close by with its cut bank, worn tread, timber and stones, and as a plain pale
// strip in longer pieces out to half a kilometre. What a stretch gets follows the ground: logs across it where it climbs, steps where it is steep, more
// stone the steeper and higher it goes, litter under the oaks.
import { TRACED } from './traced.js';
import { yard, course, clearing, granite, dirtMat, noise, clamp, sm, rng, face } from './kit.js';

// w: metres wide, bank: the cut's height, stony, litter 0..1, ruts: a truck's wheels apart, logs: timber across it where it climbs, steps: where it is steep, big: boulders beside it, one in so many metres
export const PATHS = {
  shoreW: { w: 3, bank: 0.25, stony: 0.25 }, shoreS: { w: 3.2, bank: 0.5, stony: 0.3, ruts: 1.7, logs: 0 }, shoreE: { w: 1.7, bank: 0.55, stony: 0.35, big: 42 }, shoreN: { w: 1.9, bank: 0.5, stony: 0.35, big: 55 },
  woodsonRoad: { w: 3.3, bank: 0.8, stony: 0.45, ruts: 1.7, big: 38, wash: 1 }, woodson: { w: 1.25, bank: 0.6, stony: 0.6, steps: 1, big: 13, wash: 1 }, summitRoad: { w: 3, bank: 0.5, stony: 0.5, big: 20 }, towerRoad: { w: 3.6, bank: 0.8, stony: 0.4, ruts: 1.7, big: 30 },
  sumac: { w: 1.4, bank: 0.5, stony: 0.35, big: 50 }, sumac2: { w: 1.4, bank: 0.5, stony: 0.35, big: 50 }, greenValley: { w: 4, bank: 0.7, stony: 0.3, ruts: 1.75, litter: 0.15, logs: 0 }, creekside: { w: 1.3, bank: 0.3, stony: 0.15, litter: 0.7 }, oakGrove: { w: 1.5, bank: 0.25, stony: 0.1, litter: 0.85 }, outlook: { w: 1.1, bank: 0.5, stony: 0.4, steps: 1 },
  damRoad: { w: 3.6, bank: 0.8, stony: 0.4, ruts: 1.7, big: 45 }, campRoad: { w: 3.4, bank: 0.7, stony: 0.35, ruts: 1.7 }, camp2: { w: 2.6, bank: 0.3, stony: 0.2 }, west1: { w: 1.4, bank: 0.5, stony: 0.35 }, west2: { w: 1.4, bank: 0.5, stony: 0.35 }, overlook: { w: 1.4, bank: 0.5, stony: 0.35 },
  warren: { w: 1.1, bank: 0.55, stony: 0.5, big: 24, steps: 1 }, fry: { w: 1.1, bank: 0.55, stony: 0.5, big: 20, steps: 1 }, oldFry: { w: 1.1, bank: 0.55, stony: 0.55, big: 18, steps: 1 }, coachN: { w: 2.2, bank: 0.6, stony: 0.35, logs: 1 }, ridgeA: { w: 3.2, bank: 0.7, stony: 0.35, ruts: 1.7 }, ridgeB: { w: 3.2, bank: 0.7, stony: 0.35, ruts: 1.7 }, eastRoad: { w: 3.2, bank: 0.7, stony: 0.4, ruts: 1.7, big: 60 },
};
const NEAR = 110, FAR = 560;

function* close(C, id, o, i0, i1, extra) {
  yield* granite(C.THREE); const Y = yard(C), c = course(TRACED[id]), R = rng(Math.imul(i0 + 7, 48271) % 2147483646 + 1), stones = [], w = o.w, B = Y.B, X = C.x, Z = C.z; Y.path(c, i0, i1, { ...o, open0: i0 === 0, open1: i1 >= c.length - 1 }); yield;
  let log = 0, big = R() * (o.big || 1), step = null; const H = i => Y.h(c[i].x, c[i].z);
  for (let i = i0 + 2; i < i1 - 2; i++) { const q = c[i], rx = -q.tz, rz = q.tx, j = Math.min(c.length - 1, i + 4), k = Math.max(0, i - 4), grade = (H(j) - H(k)) / ((j - k) * c.step), g = Math.abs(grade), y = Y.h(q.x, q.z), cross = Math.abs(Y.h(q.x + rx * 2, q.z + rz * 2) - Y.h(q.x - rx * 2, q.z - rz * 2)) / 4, rocky = o.stony * (0.35 + 1.6 * sm(0.06, 0.4, Math.max(g, cross)) + 0.6 * noise(q.x * 0.05, q.z * 0.05)), top = y + 0.06 + 0.5 * w * cross * 0.7;
    // cobbles kicked to the sides, some still set in the tread; where it is steep, rock comes through
    for (let n = Math.min(2, rocky * 1.7) * c.step / 0.8; n > 0; n--) { if (R() > n) break; const s = R() < 0.5 ? -1 : 1, f = R(), a = s * (w * 0.36 + R() * R() * (w * 0.25 + 0.75)), m = 0.05 + 0.32 * f * f * f + 0.05 * R(), px = q.x + rx * a + q.tx * R() * 0.8, pz = q.z + rz * a + q.tz * R() * 0.8; stones.push({ x: px, z: pz, w: m, y: Math.abs(a) < w * 0.5 ? top : Y.h(px, pz) + 0.06, sink: m * 0.22, turn: R() * 6.28, tip: [R() * 0.8 - 0.4, R() * 0.8 - 0.4], pick: R() }); }
    if (g > 0.16 && R() < o.stony * (g - 0.1) * 2) { const a = (R() - 0.5) * w * 0.9, m = 0.28 + R() * 0.5; stones.push({ x: q.x + rx * a, z: q.z + rz * a, y: top, w: m, sink: m * 0.27, flat: 0.7, turn: R() * 6.28, tip: [(R() - 0.5) * 0.25, (R() - 0.5) * 0.25], pick: R(), stop: false }); }
    // timber: a log let in across the way where water would run down it; steps where it is a stair
    if (o.steps && g > 0.3) { if (step === null || Math.abs(y - step) > 0.19) { step = y; const up = Math.sign(grade), turn = face(q.tx * up, q.tz * up), n = R(); if (n < 0.62) Y.put(q.x, q.z, turn, b => { const L = w * 1.1 + R() * 0.3; b.box('wood', -L / 2, L / 2, -0.12, 0.13, -0.1, 0.08, 0x7d6248); for (const s of [-1, 1]) b.rod('iron', [s * L * 0.36, -0.2, -0.12], [s * L * 0.36, 0.16, -0.12], 0.012, 0x6a4a38, 5); }, top - 0.02); else for (let s = -1; s <= 1; s++) { const m = w * (0.32 + R() * 0.12); stones.push({ x: q.x + rx * s * w * 0.32, z: q.z + rz * s * w * 0.32, y: top + 0.02, w: m, sink: m * 0.12, flat: 0.55, turn: turn + (R() - 0.5) * 0.7, pick: R(), stop: false }); } } }
    else { step = null; if (o.logs !== 0 && g > 0.09 && i - log > 24 / c.step * (0.13 / g) && !o.ruts) { log = i; const L = w + 0.7; Y.put(q.x, q.z, face(q.tx, q.tz) + 0.45, b => { b.rod('wood', [-L / 2, 0.02, 0], [L / 2, 0.05, 0], 0.095, 0x7a6148, 8, 0.08); for (const s of [-1, 1]) b.rod('wood', [s * L * 0.38, -0.3, 0.1], [s * L * 0.38, 0.13, 0.1], 0.025, 0x8a7356, 5); }, top); } }
    if (o.big && (big -= c.step) < 0) { big = o.big * (0.4 + R() * 1.2); const s = R() < 0.5 ? -1 : 1, m = 1 + 3.4 * R() * R() * (o.big < 20 ? 1.25 : 0.8), a = s * (w / 2 + 0.7 + m * 0.55 + R() * 1.4), px = q.x + rx * a, pz = q.z + rz * a; if (!nearPath(px, pz, m * 0.5 + 0.5, id, i)) { const lo = Math.min(Y.h(px + m * 0.3, pz), Y.h(px - m * 0.3, pz), Y.h(px, pz + m * 0.3), Y.h(px, pz - m * 0.3)); stones.push({ x: px, z: pz, y: lo, w: m, sink: m * 0.06, turn: R() * 6.28, pick: R() }); for (let n = 0; n < 4; n++) { const t = R() * 6.28, d = m * (0.5 + R() * 0.35), v = 0.12 + R() * R() * 0.55; stones.push({ x: px + Math.cos(t) * d, z: pz + Math.sin(t) * d, w: v, sink: v * 0.2, turn: R() * 6.28, pick: R() }); } } }
    if ((i & 31) === 0) yield; }
  if (extra) extra(Y, c, i0, i1, stones, R); Y.rocks(stones, 3.2); yield; Y.done({}); void B; void X; void Z;
}
const nearPath = (x, z, m, id, i) => { const c = course(TRACED[id]); for (let k = Math.max(0, i - 40); k < Math.min(c.length, i + 40); k++) if (Math.hypot(c[k].x - x, c[k].z - z) < m + (PATHS[id].w) / 2) return true; return false; };

// the same path from far off: a strip of two quads a step, its rim as ragged; the near piece lies over it
function strip(C, id, o, i0, i1) { const Y = yard(C), c = course(TRACED[id]), p = [], uv = [], col = [], ix = []; let r = 0; for (let i = i0; i <= i1; i += 4) { const q = c[Math.min(i, c.length - 1)], w = o.w * 0.5 + 0.45, base = p.length / 3; for (const [a, e] of [[-w, 0], [-w * 0.55, 1], [w * 0.55, 1], [w, 0]]) { const x = q.x - q.tz * a, z = q.z + q.tx * a; p.push(x, Y.h(x, z) + (e ? 0.03 : -0.02), z); uv.push(a / o.w, q.s); col.push((o.litter || 0) * 0.6, o.stony * 0.7, e); } if (r++) for (let j = 0; j < 3; j++) ix.push(base - 4 + j, base - 3 + j, base + 1 + j, base - 4 + j, base + 1 + j, base + j); }
  Y.skin(dirtMat(C.THREE, C.K.T), p, uv, col, ix, 'path-far'); }

const EXTRA = {}; // id -> what else stands along one path: fn(Y, course, i0, i1, stones, rnd), set by the files that build those places
export const along = (id, fn) => { (EXTRA[id] ||= []).push(fn); };
export function pathPlaces() { const out = []; for (const [id, o] of Object.entries(PATHS)) { if (!TRACED[id]) continue; const c = course(TRACED[id]); for (const [len, far] of [[NEAR, 0], [FAR, 1]]) { const n = Math.max(1, Math.round(c.len / len)), per = Math.ceil((c.length - 1) / n); for (let k = 0; k < n; k++) { const i0 = k * per, i1 = Math.min(c.length - 1, i0 + per), m = c[(i0 + i1) >> 1]; if (i1 - i0 < 3) continue; let r = 0; for (let i = i0; i <= i1; i += 8) r = Math.max(r, Math.hypot(c[i].x - m.x, c[i].z - m.z));
        out.push(far ? { id: `far-${id}-${k}`, x: m.x, z: m.z, r: r + 360, near: r + 400, build: C => strip(C, id, o, i0, i1) } : { id: `path-${id}-${k}`, x: m.x, z: m.z, r: r + 95, near: r + 130, build: C => close(C, id, o, i0, i1, EXTRA[id] ? (...a) => EXTRA[id].forEach(f => f(...a)) : null) }); } } } return out; }
export const pathClear = () => Object.entries(PATHS).flatMap(([id, o]) => TRACED[id] ? clearing(TRACED[id], o.w + 0.9, 20) : []);
void clamp;
