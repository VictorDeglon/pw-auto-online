// The shops' own furniture, out of the patio library: which shop puts what outside, and where on its walk it may stand.
//   const T = terraceOf(C)                      a place's pieces (made once); T.P the library's placer, T.X its mixer, T.name(list) the next name nobody near has
//   wallIn(C, e, d)                             tells it of a wall (canopies keep off it) and the kerb d metres out
//   outside(S, a, b, d, name)                   what stands before a shop from a to b along S.e
//   awn(S, x0, x1, y, z)                        a cloth awning over its glass
//   yield* finishTerrace(C)                     at the end of a place's build
import { patioOf, patioKit, mixer, kindOf } from './patio/index.js';
import { rng, pick } from './kit.js';
import { ROW } from './ink.js';
export const FOOD = ROW.filter(n => kindOf(n));
// a centre buys its benches once, and replaces a broken one with what the yard has
const BENCH = [['park', { w: 1.8 }], ['strap', { w: 1.75, a: 0x24382f }], ['garden', { w: 1.6 }], ['mesh', { w: 1.8, b: 0x31566b }], ['wave', { w: 1.8 }], ['strap', { w: 1.75, a: 0x26282a }], ['block', { w: 1.8 }], ['plastic', { w: 1.8 }], ['park', { w: 1.6, a: 0x26352f, b: 0x7a5636 }], ['precast', { w: 1.8 }]];
export function terraceOf(C) { if (C.terrace) return C.terrace; const s = Math.abs(Math.round(C.x * 7 + C.z * 13)), r = rng(s), used = []; const T = C.terrace = { P: patioOf(C), X: mixer(s), r, bench: BENCH[s % BENCH.length], spare: BENCH[(s * 7 + 3) % BENCH.length], style: new Map(),
  name(list) { const n = list.find(q => !used.includes(q)) || list[Math.floor(r() * list.length)]; used.push(n); if (used.length >= list.length - 2) used.splice(0, 8); return n; } }; return T; }
// a shop's own way of furnishing, the same at its front, its side and in its awning
export const styleOf = (C, name) => { const T = terraceOf(C); let S = T.style.get(name); if (!S) T.style.set(name, S = T.X.next(kindOf(name) || 'mall')); return S; };
const out = e => Math.atan2(-e.tz, e.tx), at = (C, e, u, o) => { const [x, z] = e.at(u, o); return [x - C.x, z - C.z]; };
export function wallIn(C, e, d) { const P = terraceOf(C).P, h = e.L + 0.01; P.wall(...at(C, e, -0.2, 0.17), ...at(C, e, h, 0.17), 0.34, 3); P.eave(...at(C, e, -0.2, 0.85), ...at(C, e, h, 0.85), 0.85); if (d) P.wall(...at(C, e, -0.2, d), ...at(C, e, h, d), 0.12, 0.3); }
export const hold = (C, e, u, o, r) => terraceOf(C).P.block(...at(C, e, u, o), r); // (something of ours stands there)
export function seatAt(C, e, u, o, y, turn = 0, spare = false) { const T = terraceOf(C), [k, v] = spare || T.r() < 0.12 ? T.spare : T.bench, [x, z] = at(C, e, u, o); return T.P.bench(k, x, y, z, out(e) + turn, v); }
export function outside(S, a, b, d, name) { const { C, e, H } = S, T = terraceOf(C), { P, r } = T, food = kindOf(name), way = styleOf(C, name), y = (u, o) => C.heightAt(...e.at(u, o)) + 0.1, ramp = u => Math.abs(u - e.L / 2) < 2.3; let n = 0;
  if (food || r() < 0.08) { const want = Math.max(1, Math.min(food ? 4 : 1, Math.floor((b - a - 1.4) / 2.1))), deep = d - (d > 4.6 ? 1.75 : 1.4); for (let i = 0; i < want; i++) { const u = a + 1.3 + (b - a - 2.6) * (want > 1 ? i / (want - 1) : 0.5) + (r() - 0.5) * 0.5, o = deep + (r() - 0.5) * 0.35; if (ramp(u)) continue; const [x, z] = at(C, e, u, o); if (P.set(x, y(u, o), z, way, { umbrella: d > 4 ? r() < 0.72 : false, chairs: d > 4.4 ? undefined : 2, turn: out(e) + (r() < 0.6 ? 0 : 0.785) + (r() - 0.5) * 0.3, room: { reach: 0.4 } })) n++; }
    if (food && (way.kind === 'inn' || way.kind === 'grill' || way.kind === 'pizza') && r() < 0.5) { const [x, z] = at(C, e, b - 0.9, deep); P.heater(x, y(b - 0.9, deep), z); } return n; }
  if (r() < 0.34) { const u = (a + b) / 2 + (r() - 0.5) * 2, o = r() < 0.7 ? d - 0.8 : 0.95; if (!ramp(u)) { const q = seatAt(C, e, u, o, y(u, o), o > 1 && r() < 0.6 ? Math.PI : 0); if (q) n++; } } return n; }
// do two four-cornered pieces of ground overlap (no line between them parallel to any side)
const crosses = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], nx = q[1] - p[1], nz = p[0] - q[0], f = Q => Q.map(v => (v[0] - p[0]) * nx + (v[1] - p[1]) * nz), a = f(A), b = f(B); if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false; } return true; };
export function awn(S, x0, x1, y, z, name) { const { C, e, H } = S, T = terraceOf(C), me = [[x0 - 0.06, 0], [x1 + 0.06, 0], [x1 + 0.06, 1.62], [x0 - 0.06, 1.62]].map(([a, o]) => e.at(a, z + o)); T.awns ||= []; if (T.awns.some(A => crosses(A, me))) return null; T.awns.push(me); const w = styleOf(C, name || S.H.id + '/' + Math.round(x0)), look = { ...(T.r() < 0.8 ? w.main : w.second), fade: 0.15 + T.r() * 0.45 }, [x, q] = at(C, e, x0, z), v = { w: x1 - x0, y: y + 0.92, drop: 0.92 + T.r() * 0.12, out: 1.2 + T.r() * 0.25, val: look.val ? look.val + 0.06 : T.r() < 0.6 ? 0.22 : 0.08 }; if (look.stuff === undefined && !look.alt && T.r() < 0.35) Object.assign(look, { stuff: 'stripe', b: 0xeae4d4 }); T.P.awning(x, H.FL, q, out(e), v, look); return v; }
// a place to eat with ground of its own: tables along a wall, inside its rail
export function terrace(S, name, d0 = 1.55, step = 2.55) { const { C, e } = S, T = terraceOf(C), way = styleOf(C, name), r = T.r; let n = 0; for (let u = 1.1; u < e.L - 0.8; u += step * (0.88 + r() * 0.3)) { const o = d0 + (r() - 0.5) * 0.4, [x, z] = at(C, e, u, o); if (T.P.set(x, C.heightAt(...e.at(u, o)) + 0.1, z, way, { umbrella: r() < 0.75, turn: out(e) + (r() < 0.5 ? 0 : 0.785) + (r() - 0.5) * 0.35, room: { reach: 0.35 } })) n++; } return n; }
export function* finishTerrace(C) { if (!C.terrace) return; yield* patioKit(); yield* C.terrace.P.done(); }
