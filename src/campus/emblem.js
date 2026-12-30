// Poway High's shield, drawn here and nobody's logo: a helm seen from the front with a fan of a crest, over the two peaks
// the town lies between, a ribbon across the foot. One set of outlines, used two ways: printed (its pieces go on the sign
// kit's sheet beside the letters) and as a thing, cast in relief with chamfered edges, its planes turned to and from the sun.
import { ICONS } from '../world/signtype.js';
// ---- outlines in a box of 100, y down. A path: [x, y] a corner, [cx, cy, x, y] a curve to x, y, [ax, ay, bx, by, x, y] a longer one
const run = (P, n = 7) => { const o = []; let q = null; for (const p of P) { if (p.length === 2) o.push(p); else for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; o.push(p.length === 4 ? [s * s * q[0] + 2 * s * t * p[0] + t * t * p[2], s * s * q[1] + 2 * s * t * p[1] + t * t * p[3]] : [s ** 3 * q[0] + 3 * s * s * t * p[0] + 3 * s * t * t * p[2] + t ** 3 * p[4], s ** 3 * q[1] + 3 * s * s * t * p[1] + 3 * s * t * t * p[3] + t ** 3 * p[5]]); } q = o[o.length - 1]; } return o; };
const flip = P => P.map(p => [100 - p[0], p[1]]).reverse(), both = P => [...P, ...flip(P)];
const edge = both(run([[50, 1.5], [57, 7, 70, 8], [79, 8.6, 88, 5.5], [89.5, 12, 93.5, 17], [96, 46, 90, 66], [84, 84, 50, 99]], 9)).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
// an outline drawn in by w all round (corners mitred, never by more than twice w)
const gap = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
export function inset(P, w) { const s = area(P) > 0 ? 1 : -1, n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, n1 = [-(p[1] - a[1]) / l1 * s, (p[0] - a[0]) / l1 * s], n2 = [-(b[1] - p[1]) / l2 * s, (b[0] - p[0]) / l2 * s], d = 1 + n1[0] * n2[0] + n1[1] * n2[1], k = w / Math.max(d, 0.5); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]; }).filter(q => w < 1 || P.every((a, i) => gap(q, a, P[(i + 1) % n]) > w * 0.97)); } // (where a bend is tighter than w the points that overshoot go)
// everything of P on one side of an upright line
const cut = (P, x0, right) => { const o = [], in1 = p => right ? p[0] >= x0 : p[0] <= x0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (in1(p)) o.push(p); if (in1(p) !== in1(q)) { const t = (x0 - p[0]) / (q[0] - p[0]); o.push([x0, p[1] + (q[1] - p[1]) * t]); } }); return o; };
// P kept inside Q (which bulges outwards where they meet)
const within = (P, Q) => { const s = area(Q) > 0 ? 1 : -1; let o = P; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; if (a[1] < 30 && b[1] < 30) return; const side = p => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * s, r = []; o.forEach((p, j) => { const q = o[(j + 1) % o.length], d = side(p), e = side(q); if (d >= 0) r.push(p); if (d >= 0 !== e >= 0) { const t = d / (d - e); r.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); o = r; }); return o; };
const field = inset(edge, 4.6), line = inset(edge, 7.4), inner = inset(edge, 8.6);
// the helm, its right side; the other is its mirror
const HX = 50, bowl = run([[50, 26], [63, 26, 70.5, 34, 71.5, 46], [50, 38.6]], 8), brow = [[50, 40.4], [72.6, 48.2], [73.4, 53.2], [58.6, 51.4], [54.6, 55.2], [50, 52.6]], nose = [[50, 53.6], [54.2, 56.6], [53.2, 68], [50, 72.6]];
const cheek = run([[73.4, 55], [74, 66], [69, 77.5], [60.5, 86.4], [54.6, 91.5], [53.9, 76.6], [57.6, 68.6], [66.6, 65.8], [70.4, 60.6], [66, 57.2, 60.4, 53.9]], 4), eye = [[55.8, 57.4], [59.6, 53.4], [69.4, 60.4], [66, 64.6], [57.2, 66.8]];
const back = run([[50, 23], [66, 23, 74, 33, 75, 46], [77, 55], [77.4, 67], [71.6, 79.6], [62.4, 89.2], [54, 96.4], [50, 93.4]], 8);
// the crest: blades in a fan, every other one green
const BL = 13, blade = i => { const a0 = Math.PI * (1.045 + 0.91 * i / BL), a1 = Math.PI * (1.045 + 0.91 * (i + 0.93) / BL), am = (a0 + a1) / 2, C = [50, 46], r0 = 24.4, k = 1 - Math.abs(i - (BL - 1) / 2) / BL * 0.5, r1 = 38.5 * (0.86 + 0.14 * k), at = (a, r) => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]; return [at(a0, r0), at(a0, r1 * 0.93), at((a0 + am) / 2, r1 * 0.985), at(am, r1), at((a1 + am) / 2, r1 * 0.985), at(a1, r1 * 0.93), at(a1, r0)]; };
const fan = [...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1.02 + 0.96 * i / 24); return [50 + Math.cos(a) * 40, 46 + Math.sin(a) * 40.4]; }), ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1.98 - 0.96 * i / 24); return [50 + Math.cos(a) * 22.6, 46 + Math.sin(a) * 22.6]; })];
const rib = run([[14, 74.4], [32, 80.2, 50, 80.2], [68, 80.2, 86, 74.4], [86, 86.2], [68, 92, 50, 92], [32, 92, 14, 86.2]], 9), tails = [[[7, 70.6], [17.5, 74.8], [17.5, 85.6], [7, 81.6], [10.6, 76.8]], [[93, 70.6], [82.5, 74.8], [82.5, 85.6], [93, 81.6], [89.4, 76.8]]];
const mir = P => flip(P), HELM = 0.8, up = P => P.map(([x, y]) => [50 + (x - 50) * HELM, 8.6 + (y - 4) * HELM]);
export const C = { WHITE: '#eef0ea', DEEP: '#10352a', FIELD: '#1b5440', LIT: '#246a50', SIL: '#c3cac8', SILD: '#7f8b8a', SILL: '#dde2de', PEAK: '#3f8f6b', PEAKD: '#2a6a50', GREEN: '#2d7a5a' };
// the pieces, back to front: id, colour, how high it stands and how thick (hundredths of the shield's height), how its face is turned (x right, y up); paths: one or more outlines
export const PIECES = [
  { id: 'edge', col: C.WHITE, z: 0, t: 3.2, ch: 0.9, paths: [edge] }, { id: 'line', col: C.DEEP, z: 3.2, t: 0.01, ch: 0, paths: [field] },
  { id: 'fieldL', col: C.FIELD, z: 3.2, t: 0.5, ch: 0.3, paths: [cut(line, 50, false)] }, { id: 'fieldR', col: C.LIT, z: 3.2, t: 0.5, ch: 0.3, paths: [cut(line, 50, true)] },
  { id: 'peakL', col: C.PEAK, z: 3.7, t: 0.9, ch: 0.25, turn: [-0.3, 0.2], paths: [[[5, 76], [27, 46], [24, 58], [29, 66], [25, 84], [5, 84]], [[60, 72], [75, 44.5], [71.6, 58], [77, 67], [72, 84], [58, 86]]].map(P => within(P, inner)) },
  { id: 'peakR', col: C.PEAKD, z: 3.7, t: 0.9, ch: 0.25, turn: [0.3, 0.1], paths: [[[27, 46], [42, 68], [42, 87], [25, 84], [29, 66], [24, 58]], [[75, 44.5], [96, 76], [96, 84], [72, 84], [77, 67], [71.6, 58]]].map(P => within(P, inner)) },
  { id: 'dark', col: C.DEEP, z: 3.7, t: 1.7, ch: 0.3, paths: [up(fan), up(both(back.slice(0, -1)).concat([[50, 93.4]]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05))] },
  { id: 'crestW', col: C.WHITE, z: 5.4, t: 1.5, ch: 0.45, turn: [0, 0.25], paths: Array.from({ length: BL }, (_, i) => i).filter(i => i % 2 === 0).map(i => up(blade(i))) }, { id: 'crestG', col: C.GREEN, z: 5.4, t: 1.1, ch: 0.45, turn: [0, 0.25], paths: Array.from({ length: BL }, (_, i) => i).filter(i => i % 2).map(i => up(blade(i))) },
  { id: 'helmL', col: C.SILL, z: 5.4, t: 2.4, ch: 0.5, turn: [-0.34, 0.16], paths: [up(mir(bowl)), up(mir(cheek))] }, { id: 'helmR', col: C.SILD, z: 5.4, t: 2.4, ch: 0.5, turn: [0.34, 0.1], paths: [up(bowl), up(cheek)] },
  { id: 'browL', col: C.SIL, z: 5.4, t: 3.6, ch: 0.5, turn: [-0.24, 0.3], paths: [up(mir(brow)), up(mir(nose))] }, { id: 'browR', col: '#97a2a0', z: 5.4, t: 3.6, ch: 0.5, turn: [0.24, 0.3], paths: [up(brow), up(nose)] },
  { id: 'tails', col: '#a9b2af', z: 3.4, t: 1.6, ch: 0.3, paths: tails }, { id: 'ribD', col: C.DEEP, z: 5.0, t: 1.0, ch: 0.2, paths: [inset(rib, -1.3)] }, { id: 'rib', col: C.WHITE, z: 6.0, t: 1.0, ch: 0.35, paths: [rib] },
];
const trace = (g, P) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
for (const q of PIECES) ICONS['phs:' + q.id] = g => q.paths.forEach(P => trace(g, P));
export const WORD = { y: 87.6, cap: 7.6, bow: [80.2, 92] }; // where the ribbon's word stands
// The shield printed: h high, its middle at (x, y) on a sign (src/world/signkit.js). word: with its ribbon's word; small ones do without
const FLAT = { edge: 2, tails: 2, line: 3, fieldL: 4, fieldR: 4, peakL: 5, peakR: 5, dark: 6, crestW: 7, crestG: 7, helmL: 7, helmR: 7, browL: 7, browR: 7, ribD: 8, rib: 9 };
export function printed(s, x, y, h, { word = h > 0.45, dz = 0, tone = null, only = null } = {}) { for (const q of PIECES) if (!only || only.includes(q.id)) s.icon('phs:' + q.id, { x, y, s: h, col: tone ? tone(q.col, q.id) : q.col, layer: FLAT[q.id], dz }); if (word && !only) s.text('TITANS', { font: 'bevan', cap: h * 0.062, x, y: y - h * 0.392, max: h * 0.52, sp: 0.06, col: C.DEEP, layer: 10, bend: -h * 1.12, dz }); return s; }
// The shield as a thing, into a set kit's builder: c its middle, on the wall (x, y, z), n out of the wall [x, z]. -> how far its ribbon's face stands off the wall, for the word on it
const hx = c => parseInt(c.slice(1), 16);
export function relief(THREE, B, c, n, h, { deep = 1, mat = 'trim', back = 0 } = {}) {
  const k = h / 100, t = [n[1], -n[0]], V = (p, z) => { const a = (p[0] - 50) * k, o = z * k * deep + back; return [c[0] + t[0] * a + n[0] * o, c[1] + (50 - p[1]) * k, c[2] + t[1] * a + n[1] * o]; }, nm = (x, y, z) => { const l = Math.hypot(x, y, z); return [(t[0] * x + n[0] * z) / l, y / l, (t[1] * x + n[1] * z) / l]; };
  const put = (P, m, col) => { const [a, b, q] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], ok = g[0] * m[0] + g[1] * m[1] + g[2] * m[2] > 0, Q = ok ? P : [...P].reverse(); B.quad(mat, Q[0], Q[1], Q[2], Q[3] || Q[2], m, Q.length > 3 || P.length > 3 ? [0, 0, 0.03, 0, 0.03, 0.03, 0, 0.03] : [Q[0], Q[1], Q[2], Q[2]].flatMap(p => [p[0] * t[0] + p[2] * t[1], p[1]]), col); };
  for (const q of PIECES) { const col = hx(q.col), z0 = q.id === 'edge' ? -back / k / deep : q.z, z1 = q.z + q.t, turn = q.turn || [0, 0]; for (const P0 of q.paths) { const P = area(P0) > 0 ? P0 : [...P0].reverse(), I = q.ch ? inset(P, Math.min(q.ch, 0.95)) : P, L = P.length; // (area > 0 with y down: clockwise as you look at it)
    P.forEach((p, i) => { const e = P[(i + 1) % L], dx = e[0] - p[0], dy = e[1] - p[1], l = Math.hypot(dx, dy); if (l < 0.02) return; const ox = dy / l, oy = dx / l; if (q.t > 0.05) put([V(p, z0), V(e, z0), V(e, z1 - q.ch), V(p, z1 - q.ch)], nm(ox, oy, 0), col); if (q.ch) put([V(p, z1 - q.ch), V(e, z1 - q.ch), V(I[(i + 1) % L], z1), V(I[i], z1)], nm(ox, oy, 1), col); });
    for (const f of THREE.ShapeUtils.triangulateShape(I.map(p => new THREE.Vector2(p[0], p[1])), [])) put(f.map(i => V(I[i], z1)), nm(turn[0], turn[1], 1), col); } }
  return 7.02 * k * deep + back;
}
