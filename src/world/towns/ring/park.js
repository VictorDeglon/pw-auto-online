// The Business Park: the halls of ring/sites.js in cells you come near one at a time, each hall's small parts (hinges, numbers, oil stains) shown only
// close by, and all of them as plain shapes in one far mesh so nothing is missing from the hills round it.
//   cellsOf(sites, { id, size, extra })  -> places for src/world/towns/index.js     farPlace(id, sites, cells)
import { yard, rng, lin, tone, pick } from './kit.js';
import { hallOf, hall, farHall, inPoly } from './tiltup.js';
import { SIGNS } from './lots.js';
import { DRAINS } from './sites.js';
import { bedsOf, bedPoly, drawBeds } from './green.js';
import { finishTerrace } from './terrace.js';
import { court, mark, tracks, guide, trailer, tractor, clutter, binPen, slabSign, drain, box } from './site.js';

// beds: what bedsOf takes, or a function of the building that gives it (null: none)
const PARK_BEDS = { front: 0.85, side: 0.5, back: 0.2 }, bedsFor = (h, o) => { const q = o.beds === undefined ? PARK_BEDS : typeof o.beds === 'function' ? o.beds(h) : o.beds; return q ? bedsOf(h, q) : []; }, GROUPS = [];
export const bedClears = () => GROUPS.flatMap(([L, o]) => L.flatMap(s => bedsFor(hallOf(s, () => 0), o).map(bedPoly))); // the town's `clear`: no lawn comes up through the bark
export const seen = new Map(); // cell id -> when its near form was last on show (ms)
const now = () => performance.now(), dist = (you, b) => Math.hypot(Math.max(b[0] - you.x, 0, you.x - b[2]), Math.max(b[1] - you.z, 0, you.z - b[3]));

export function cellsOf(sites, o) {
  GROUPS.push([sites, o]);
  const S = o.size || 380, M = new Map(); for (const s of sites) { const f = s[6], n = f.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += f[i * 2] / n; z += f[i * 2 + 1] / n; } const k = Math.floor(x / S) + '_' + Math.floor(z / S); (M.get(k) || M.set(k, []).get(k)).push(s); }
  return [...M].map(([k, L]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of L) for (let i = 0; i < s[6].length; i += 2) { a = Math.min(a, s[6][i]); c = Math.max(c, s[6][i]); b = Math.min(b, s[6][i + 1]); d = Math.max(d, s[6][i + 1]); } const x = Math.round((a + c) / 2), z = Math.round((b + d) / 2), R = Math.hypot(c - a, d - b) / 2; return { id: o.id + k.replace(/-/g, 'm'), x, z, r: R + (o.see || 150), near: R + (o.see || 150) + 40, sites: L, build: C => cell(C, o.id + k.replace(/-/g, 'm'), L, o) }; });
}

function* cell(C, id, L, o) {
  const { THREE } = C, G = C.heightAt, Y = yard(C), fine = [], r = rng(L[0][0] * 31 + 7), H = L.map(s => hallOf(s, G)); (o.halls ||= new Map()); for (const h of H) o.halls.set(h.id, h);
  const bits = new Map(), split = (x, z) => { const k = Math.floor(x / 40) + ',' + Math.floor(z / 40); let q = bits.get(k); if (!q) { q = yard(C); q.box = [x, z, x, z]; q.split = split; bits.set(k, q); } q.box = [Math.min(q.box[0], x), Math.min(q.box[1], z), Math.max(q.box[2], x), Math.max(q.box[3], z)]; return q; }; // (what is small enough to matter only close by, in bits of 40 m)
  const one = o.one ? yard(C) : null, whole = [1e9, 1e9, -1e9, -1e9]; // (o.one: a small cell keeps its small parts in one piece, a third of the draws)
  for (const h of H) { const F = one || yard(C), g = new THREE.Group(); if (!one) F.split = split; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of h.P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } (o.make || hall)(Y, F, h, o); (o.grounds || grounds)(Y, F, h, r, o); if (one) { whole[0] = Math.min(whole[0], a); whole[1] = Math.min(whole[1], b); whole[2] = Math.max(whole[2], c); whole[3] = Math.max(whole[3], d); yield; continue; } F.done(g, { cast: false }); g.visible = false; C.group.add(g); fine.push({ g, box: [a, b, c, d] }); yield; }
  if (one) { const g = new THREE.Group(); one.done(g, { cast: false }); g.visible = false; C.group.add(g); fine.push({ g, box: whole, near: o.fine || 70 }); yield; }
for (const h of H) { const B = bedsFor(h, o); if (!B.length) continue; const L = yard(C), g = new THREE.Group(), box = [1e9, 1e9, -1e9, -1e9], q = rng(h.id * 17 + 3); let n = 0; for (const p of h.P) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); } for (let i = 0; i < B.length; i += 4) { n += drawBeds(L, h, B.slice(i, i + 4), q); yield; } if (!n) continue; for (const m of L.done(g)) if (m.name !== 'ring:acoustic') m.castShadow = false; g.visible = false; C.group.add(g); fine.push({ g, box, near: 80 }); yield; } // the planting: green.js
  if (o.drains) { let a = 1e9, b = 1e9; const S = o.size || 380, k = id.slice(o.id.length).replace(/m/g, '-').split('_').map(Number); for (const q of DRAINS[o.drains]) { const m = (q.length >> 2) * 2; if (Math.floor(q[m] / S) !== k[0] || Math.floor(q[m + 1] / S) !== k[1]) continue; const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); drain(Y, P); } yield; } // the concrete ditches along the slopes
  if (o.extra) { const F = yard(C), g = new THREE.Group(), e = o.extra[id] || o.extra.all; if (e) { e(Y, F, r, H, C); F.done(g, { cast: false }); C.group.add(g); fine.push({ g, box: [C.x - 60, C.z - 60, C.x + 60, C.z + 60] }); } }
  for (const q of bits.values()) { const g = new THREE.Group(); q.done(g, { cast: false }); g.visible = false; C.group.add(g); fine.push({ g, box: q.box, near: 52 }); }
  yield; Y.done(C.group); yield* finishTerrace(C); const near = o.fine || 105; C.each((dt, night, you) => { seen.set(id, now()); for (const f of fine) f.g.visible = dist(you, f.box) < (f.near || near) + (f.g.visible ? 8 : 0); });
}

// what lies round a hall: slabs at the docks, trailers on some, the marks trucks leave, bins, power, a path to the door, its name by the street
function grounds(Y, F, h, r, o) {
  const { C } = Y, G = C.heightAt, others = (x, z) => inPoly(x, z, h.P), names = ['NORTHLINE', 'OCOTILLO FOODS', 'PALISADE', null, null];
  for (const q of h.court || []) { const e = q.e, d = (h.depth.get(e.i) || 9), w = G(...e.at(e.L / 2, 1)); court(Y, F, e, 0.05, e.L - 0.05, 0.03, d, pick(r, [0xa19d92, 0x99958b, 0xa8a499]));
    const m = rng(h.id * 131 + e.i), D = [...q.docks].sort((a, b) => a[0] - b[0]); let last = -99, left = D.length; const led = m() < 0.6, parked = D.length > 1 ? 1 + (m() * D.length * 0.5 | 0) : m() < 0.5 ? 1 : 0; let need = parked; for (const [x, g] of D) { if (led) for (const s of [-1.55, 1.55]) guide(F, e, x + s, 0.7, Math.min(d - 0.6, 11), m); const [X, Z] = e.at(x, 0.36), y = h.FL + g, L = d > 17 ? pick(r, [14.6, 14.6, 16.1]) : d > 11 ? 8.6 : 0; for (let k = m() * 2.6 | 0; k >= 0; k--) { const q = 0.7 + m() * m() * 2.6; mark(F, e, m() < 0.5 ? 'oil' : 'oil2', x + (m() - 0.5) * 1.6, 0.5 + m() * (k ? d * 0.6 : 2.4), q, q * (0.9 + m() * 0.5)); } for (let k = 1 + m() * 1.8 | 0; k > 0; k--) tracks(F, e, x + (m() - 0.5) * 0.7, 1.2 + m() * 2, d + m() * 5, 0.098 + k * 0.002); if (d > 15) { mark(F, e, 'oil2', x, 9 + r() * 3, 1.7, 2.2); if (r() < 0.6) mark(F, e, r() < 0.5 ? 'arc' : 'tyre', x + 2, d - 8, 7, 7, [1, 1, 1], 0.1); }
      const here = need > 0 && m() < need / left; left--; if (L && x - last > 3.4 && here) { need--; last = x; const kind = pick(r, ['van', 'van', 'van', 'reefer', 'box']), on = d > 22 && r() < 0.3, t = { kind, len: L, r, on, name: kind === 'box' ? null : pick(r, names) }, yy = Math.max(G(X, Z), G(...e.at(x, L * 0.8))) + 0.09; Y.at(X - C.x, yy, Z - C.z, e.tx, e.tz, () => F.at(X - C.x, yy, Z - C.z, e.tx, e.tz, () => trailer(Y, F, t))); C.solid(box(e, x, 0.36 + L / 2, 1.3, L / 2), y - 0.3, y + 4.1); if (on) { const [tx, tz] = e.at(x, 0.36 + L - 1.6), ty = G(...e.at(x, 0.36 + L + 1)) + 0.09; Y.at(tx - C.x, ty, tz - C.z, e.tx, e.tz, () => F.at(tx - C.x, ty, tz - C.z, e.tx, e.tz, () => tractor(Y, F, { r }))); C.solid(box(e, x, 0.36 + L + 2.2, 1.3, 3.0), ty - 0.3, ty + 3.6); } } }
    if (q.free) { const u = q.free > e.L / 2 ? Math.min(e.L - 3.4, q.free + 1.5) : Math.max(3.4, q.free - 1.5), far = D.length && D.every(p => Math.abs(p[0] - u) > 4.4); if (far) { clutter(Y, F, e, u, 2.6, pick(r, ['pallets', 'drums', 'pallets']), r); } } if (d > 13) binPen(Y, F, e, q.docks.length && q.docks[0][0] < e.L / 2 ? e.L - 2.6 : 2.6, d - 2.0, h.look.base, r); if (r() < 0.6 && D.length > 1) clutter(Y, F, e, (D[0][0] + D[1][0]) / 2, 5.2, 'cones', r); if (d > 9) clutter(Y, F, e, q.free > e.L / 2 ? 2.2 : e.L - 2.2, d > 13 ? 3.2 : 5, 'power', r); }
  for (const q of h.court || []) { const d = h.depth.get(q.e.i) || 9; court(Y, F, q.e, -1, q.e.L + 1, d, d + 9.5, 0xe4e1da, 0.07, 'asphalt'); } // the yard the trucks turn in
  for (const [e, u] of (h.entries || []).slice(0, 5)) { const d = Math.min(7, clearOf(h, e, u, C)); if (d > 1.6) court(Y, F, e, u - 1.7, u + 1.7, 0.03, d, 0xc2beb3, 0.075); } // the walk to the door
  const g = SIGNS[h.id]; if (g) slabSign(Y, F, g[0], g[1], g[2], h.name, 10000 + (h.id * 37 % 4200) - h.id % 5, { col: r() < 0.6 ? tone(h.look.base, 1) : lin(0x8e8a80), trim: lin(h.look.accent || h.look.trim), r });
}
const clearOf = (h, e, u, C) => { let d = 1; while (d < 8 && !inPoly(...e.at(u, d + 0.5), h.P)) d += 1; return d; };

// ---------------------------------------------------------------- the far form of them all
export function farPlace(id, sites, cells, o = {}) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of sites) { const f = s[6]; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); } } const x = Math.round((a + c) / 2), z = Math.round((b + d) / 2), R = Math.hypot(c - a, d - b) / 2;
  return { id, x, z, r: R + (o.see || 6500), near: R + (o.see || 6500) + 100, far: true, *build(C) {
    const { THREE } = C, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), L = []; m.name = 'ring:far'; m.userData.patina = false;
    for (const q of cells) { const P = [], N = [], K = [], B = { quad(p0, p1, p2, p3, n, k) { for (const p of [p0, p1, p2, p0, p2, p3]) { P.push(...p); N.push(...n); K.push(...k); } }, tri(pts, y, k) { for (const t of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), [])) { const T = t.map(i => pts[i]), up = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]) < 0; for (const p of up ? T : [T[0], T[2], T[1]]) { P.push(p[0], y, p[1]); N.push(0, 1, 0); K.push(...k); } } } };
      for (const s of q.sites) (o.far || farHall)(B, hallOf(s, C.heightAt), C.x, C.z, C.heightAt); if (q.far) q.far(B, C); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(N, v => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(K, v => Math.min(255, Math.round(v * 255))), 3, true)); const w = new THREE.Mesh(g, m); w.name = 'ring:far ' + q.id; w.castShadow = false; w.receiveShadow = true; C.group.add(w); L.push([w, q.id]); yield; }
    C.each(() => { const t = now(); for (const [w, k] of L) w.visible = !(t - (seen.get(k) ?? -1e9) < 250); }); } };
}
