// The ring's lamps: the ones the rest of the town has (src/world/lampwork.js), and three more made the same way, for a place built in a yard (kit.js):
//   Y.lamp(kind, x, y, z, nx, nz, k)      in the frame of whatever is being built; (nx, nz) the way out of the wall, k its size
//     on a wall: spanish coach barn updown jelly sign pack      hung: its foot at the point, over it a hook     bulb: under a wire     can: under a ceiling     bed: on a stake in the ground, (nx, nz) the way it looks
//   ... gives back whether it burns: one in fourteen has given out, and draws no light on wall or floor either
// Dark by day, each on at its own moment in the dusk. A bulb is traced behind its glass, forty times as bright as white paper and more, so the picture's bloom and its star of glare take it up (src/post.js).
// The nearest dozen of a kind are the whole thing; farther off a light copy of the same outline, as bright.
import { lampBlocks, farLamps } from '../../lampwork.js';
import { blockMaterial } from '../../blocks.js';
import { lampSet, shine } from './lamplight.js';
export const LAMP = { name: 'set:ring-lamp', customProgramCacheKey: () => '' }; // the bin of a yard the lamps' places are kept in: moved about with everything else that is built there
const KIND = ['spanish', 'coach', 'barn', 'updown', 'jelly', 'sign', 'pack', 'hung', 'bulb', 'can', 'bed'], NEAR = 24, MOST = 14, TAU = Math.PI * 2;
export const lampAt = (B, kind, x, y, z, nx = 0, nz = 1, k = 1, on = true) => { let b = B.bins.get(LAMP); if (!b) B.bins.set(LAMP, b = { p: [], n: [], c: [], u: [], e: [], raw: true }); b.p.push(x, y, z); b.n.push(nx, 0, nz); b.c.push(KIND.indexOf(kind), k, on ? 0 : 1); b.u.push(0, 0); };
// has this one given out? One in fourteen, by its number in the place it belongs to: the same for everyone who comes by
export const burns = C => { const n = C.lampNo = (C.lampNo || 0) + 1, q = Math.sin(C.x * 0.0317 + C.z * 0.0731 + n * 12.9898) * 43758.5453; return q - Math.floor(q) >= 0.07; };

// the same parts lampwork.js is made of, as much of them as is wanted here
const PAINT = 0, METAL = 1, RUBBER = 2, LIGHT = 5, PANE = 6, LIT = 7, IRON = [0.045, 0.043, 0.041], RUB = [0.025, 0.025, 0.027], PORC = [0.80, 0.78, 0.72], BRASS = [0.60, 0.44, 0.19], BRONZE = [0.085, 0.06, 0.042];
class Bench {
  constructor() { this.a = { position: [], aOff: [], normal: [], color: [], aKey: [] }; this.o = [0, 0, 0]; this.is(IRON); }
  is(c, k = METAL, w = 0.4, b = [0, 0, 0]) { this.c = c; this.k = k; this.w = w; this.b = b; return this; }
  to(x, y, z) { this.o = [x, y, z]; return this; }
  tri(P, N) { const [a, b, c] = P, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = [0, 1, 2].map(i => N[0][i] + N[1][i] + N[2][i]); if (Math.hypot(...g) < 1e-12) return; const s = g[0] * m[0] + g[1] * m[1] + g[2] * m[2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of s) { const l = Math.hypot(...N[i]) || 1, A = this.a; A.aOff.push(P[i][0] + this.o[0], P[i][1] + this.o[1], P[i][2] + this.o[2]); A.normal.push(N[i][0] / l, N[i][1] / l, N[i][2] / l); A.position.push(...(this.k >= PANE ? this.b : [0, 0, 0])); A.color.push(...this.c); A.aKey.push(this.w, 0, this.k); } return this; }
  // turned round y: [[radius, height] ...] going up its outside; flat: that many flat sides
  lathe(pr, seg = 14, flat = false) { for (let i = 0; i + 1 < pr.length; i++) { const [r0, y0] = pr[i], [r1, y1] = pr[i + 1], nr = y1 - y0, ny = r0 - r1; for (let k = 0; k < seg; k++) { const a = k / seg * TAU, b = (k + 1) / seg * TAU, V = (q, r, y) => [Math.sin(q) * r, y, Math.cos(q) * r], n = q => { const t = flat ? (a + b) / 2 : q; return [Math.sin(t) * nr, ny, Math.cos(t) * nr]; };
    this.tri([V(a, r0, y0), V(b, r0, y0), V(b, r1, y1)], [n(a), n(b), n(b)]); this.tri([V(a, r0, y0), V(b, r1, y1), V(a, r1, y1)], [n(a), n(b), n(a)]); } } return this; }
  rod(p, q, r, seg = 6) { const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), t = d.map(v => v / l), h = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u0 = x(t, h), ul = Math.hypot(...u0), u = u0.map(v => v / ul), w = x(t, u);
    for (let k = 0; k < seg; k++) { const N = [k, k + 1].map(i => { const a = i / seg * TAU; return u.map((v, j) => v * Math.cos(a) + w[j] * Math.sin(a)); }), V = (e, i) => e.map((v, j) => v + N[i][j] * r); this.tri([V(p, 0), V(p, 1), V(q, 1)], [N[0], N[1], N[1]]); this.tri([V(p, 0), V(q, 1), V(q, 0)], [N[0], N[1], N[0]]); } return this; }
  done(THREE) { const g = new THREE.BufferGeometry(); for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], 3)); return g; }
}
const NEW = {
  hung() { // six sides of seeded glass in an iron cage, a pointed roof, a ring for its hook; an electric candle inside
    const F = new Bench(), y0 = 0.03, y1 = 0.3, r0 = 0.078, r1 = 0.108, b = [0, 0.145, 0], R = y => r0 + (r1 - r0) * (y - y0) / (y1 - y0);
    F.is(IRON, METAL, 0.7).lathe([[0, -0.034], [0.009, -0.03], [0.012, -0.02], [0.008, -0.012], [0.03, -0.004], [0.088, 0.006], [0.09, 0.022], [0.084, y0]], 6, true).lathe([[0.012, -0.03], [0.012, -0.02]], 8).lathe([[r1 + 0.004, y1 - 0.004], [r1 + 0.034, y1 - 0.002], [r1 + 0.034, y1 + 0.006], [0.062, y1 + 0.052], [0.03, y1 + 0.082], [0.026, y1 + 0.098], [0.034, y1 + 0.102], [0.012, y1 + 0.114], [0.009, y1 + 0.126], [0, y1 + 0.128]], 6, true);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, c = (k + 1) / 6 * TAU, V = (q, y, e = 1.01) => [Math.sin(q) * R(y) * e, y, Math.cos(q) * R(y) * e]; F.rod(V(a, y0), V(a, y1), 0.0062).rod(V(a, y1 - 0.075), V(c, y1 - 0.075), 0.0036, 5).rod(V(a, y0 + 0.004), V(c, y0 + 0.004), 0.005, 5); }
    for (let i = 0; i < 10; i++) { const V = q => [Math.sin(q / 10 * TAU) * 0.017, y1 + 0.146 + Math.cos(q / 10 * TAU) * 0.021, 0]; F.rod(V(i), V(i + 1), 0.0034, 5); }
    F.is([0.34, 0.26, 0.16], LIT, 0, b).lathe([[r1 + 0.002, y1 - 0.006], [0.0, y1 - 0.0055]].reverse(), 6, true).lathe([[r0 - 0.002, y0 + 0.003], [0, y0 + 0.0035]], 6, true); F.is([0.5, 0.034, 0.0155], PANE, 0, b).lathe([[r0, y0], [r1, y1]], 6, true);
    return F.is(PORC, PAINT, 0.1).lathe([[0.0145, y0], [0.0145, 0.104], [0.018, 0.107]], 10); },
  bulb() { // an amber glass bulb in a rubber socket clipped to the wire; hard to break and never all of them out: they are put up new every spring
    const F = new Bench(), b = [0, -0.092, 0]; F.is(RUB, RUBBER, 0.2).lathe([[0.0155, -0.052], [0.0175, -0.047], [0.0165, -0.02], [0.012, -0.008], [0.0125, 0.002], [0.007, 0.009], [0, 0.0095]], 10); F.is(BRASS, METAL, 0.2).lathe([[0.0125, -0.059], [0.0138, -0.0555], [0.0128, -0.052]], 10);
    return F.is([0.5, 0.019, 0.0095], PANE, 0, b).lathe([[0, -0.1405], [0.012, -0.1385], [0.0225, -0.129], [0.0282, -0.114], [0.0275, -0.099], [0.021, -0.08], [0.0145, -0.066], [0.0125, -0.057]], 14); },
  can() { // a short tube under a ceiling, its lamp set back in a bright cone
    const F = new Bench(), b = [0, -0.026, 0]; F.is(BRONZE, METAL, 0.3).lathe([[0.061, -0.0755], [0.066, -0.0775], [0.0705, -0.0755], [0.071, -0.07], [0.071, -0.004], [0.079, -0.003], [0.079, 0.001]], 20);
    F.is([0.66, 0.65, 0.62], LIT, 0, b).lathe([[0.036, -0.03], [0.047, -0.052], [0.061, -0.0755]], 20);
    return F.is([5.2, 4.9, 4.4], LIGHT, 0).lathe([[0, -0.034], [0.036, -0.03]], 14); },
  bed() { // a bronze bullet on a stake, its lens well back under a slanting hood, looking up at what it lights
    const F = new Bench(), s = 0.72, c = 0.694, A = d => [0, 0.105 + s * d, c * d], V = (q, r, d) => { const o = A(d); return [Math.sin(q) * r, o[1] + Math.cos(q) * r * c, o[2] - Math.cos(q) * r * s]; }, ring = (r0, d0, r1, d1, m = 16) => { for (let k = 0; k < m; k++) { const a = k / m * TAU, b = (k + 1) / m * TAU, n = q => { const g = d1 - d0, h = r0 - r1; return [Math.sin(q) * g, Math.cos(q) * g * c + h * s, -Math.cos(q) * g * s + h * c]; }; F.tri([V(a, r0, d0), V(b, r0, d0), V(b, r1, d1)], [n(a), n(b), n(b)]); F.tri([V(a, r0, d0), V(b, r1, d1), V(a, r1, d1)], [n(a), n(b), n(a)]); } };
    F.is(BRONZE, METAL, 0.75).rod([0, -0.2, 0], [0, 0.07, 0], 0.011, 8).lathe([[0.03, -0.02], [0.03, 0.006], [0.012, 0.012]], 10).rod([-0.022, 0.082, 0], [0.022, 0.082, 0], 0.014, 8); ring(0, -0.062, 0.03, -0.05); ring(0.03, -0.05, 0.036, -0.03); ring(0.036, -0.03, 0.038, 0.075); ring(0.038, 0.075, 0.041, 0.078); ring(0.041, 0.078, 0.041, 0.112); ring(0.041, 0.112, 0.037, 0.113); ring(0.037, 0.113, 0.035, 0.07);
    F.is([5.2, 4.7, 3.9], LIGHT, 0); ring(0.035, 0.07, 0, 0.074); return F; },
};
const FAR = { // forty to ninety triangles each
  cage: (y0, y1, r0, r1, z, up) => { const F = new Bench().to(0, 0, z); F.is(IRON).lathe([[0, y0 - 0.02], [r0 * 1.12, y0 - 0.006], [r0 * 1.1, y0]], 6, true).lathe([[r1, y1], [r1 * 1.3, y1], [0.02, y1 + up]], 6, true); F.is([1.6, 0.92, 0.38], LIGHT, 0).lathe([[r0, y0], [r1, y1]], 6, true); if (z) F.to(0, 0, 0).is(IRON).rod([0, 0.165, 0], [0, 0.168, z], 0.008, 4).rod([0, -0.08, 0.004], [0, 0.2, 0.004], 0.018, 4); return F; },
  spanish: () => FAR.cage(-0.175, 0.045, 0.058, 0.082, 0.17, 0.064), coach: () => { const F = FAR.cage(-0.135, 0.055, 0.06, 0.09, 0.13, 0.1); return F; }, hung: () => FAR.cage(0.03, 0.3, 0.078, 0.108, 0, 0.12),
  bulb: () => new Bench().is(RUB, RUBBER, 0).lathe([[0.016, -0.055], [0.013, 0.006]], 5).is([3.2, 1.9, 0.8], LIGHT, 0).lathe([[0, -0.14], [0.026, -0.122], [0.026, -0.098], [0.014, -0.06]], 6),
  can: () => new Bench().is(BRONZE).lathe([[0.071, -0.076], [0.071, 0]], 8).is([2.6, 2.4, 2.1], LIGHT, 0).lathe([[0, -0.074], [0.062, -0.0755]], 8),
  bed: () => new Bench().is(BRONZE).rod([0, -0.2, 0], [0, 0.07, 0], 0.012, 4).rod([0, 0.065, -0.04], [0, 0.18, 0.075], 0.04, 6).is([2.6, 2.3, 1.9], LIGHT, 0).lathe([[0.03, 0.186], [0, 0.19]], 6),
  barn: () => new Bench().is([0.055, 0.06, 0.058]).rod([0, 0, 0], [0, 0.17, 0.1], 0.0105, 4).rod([0, 0.17, 0.1], [0, 0.1, 0.262], 0.0105, 4).to(0, 0.06, 0.262).lathe([[0.128, -0.12], [0.05, -0.05], [0.02, 0.01]], 8).is([3.0, 2.2, 1.4], LIGHT, 0).lathe([[0, -0.108], [0.118, -0.115]], 8),
  updown: () => new Bench().is([0.05, 0.05, 0.052]).to(0, 0, 0.085).lathe([[0.046, -0.1145], [0.046, 0.1145]], 8).is([2.4, 2.2, 1.9], LIGHT, 0).lathe([[0, -0.112], [0.04, -0.1125]], 8).lathe([[0.04, 0.1125], [0, 0.112]], 8),
};
const sized = (THREE, g, k) => { if (k === 1) return g; const q = g.clone(), a = q.attributes; for (const n of ['aOff', 'position']) for (let i = 0; i < a[n].array.length; i++) a[n].array[i] *= k; for (let i = 0; i < a.aKey.count; i++) if (a.aKey.getZ(i) === PANE) { a.color.setY(i, a.color.getY(i) * k); a.color.setZ(i, a.color.getZ(i) * k); } return q; };
const own = (THREE, g, k) => { const q = k === 1 ? g.clone() : sized(THREE, g, k); q.userData = { shared: true }; return q; }; // (kept from one place to the next: src/world/towns/index.js throws the rest away as you leave)
const model = (THREE, S, kind, k, far) => { const m = S.lampKinds || (S.lampKinds = new Map()), id = kind + '|' + k + '|' + far; if (!m.has(id)) m.set(id, own(THREE, far ? FAR[kind] ? FAR[kind]().done(THREE) : farLamps()[kind] : NEW[kind] ? NEW[kind]().done(THREE) : lampBlocks()[kind], k)); return m.get(id); };

// the town's lamp material with its bulbs as hot as bulbs are; which of them are out is said by `burns`, not by it
const hot = (m, on) => { const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => { f(sh, r); sh.vertexShader = sh.vertexShader.replace('step(0.16, q)', '1.0').replace('step(0.03, q)', '1.0'); sh.fragmentShader = sh.fragmentShader.replace('vOn.a * 2.2', 'vOn.a * 6.0').replace('b.x * (rib > 0.5 ? 9.0 : 14.0) + b.y * 1.5', 'b.x * (rib > 0.5 ? 22.0 : 48.0) + b.y * 2.1'); }; m.customProgramCacheKey = () => key.call(m) + '-hot' + on; m.name = 'ring:lamp'; return m; };
// the lamps of a place, whichever of its yards they were put up in: two meshes a kind, handed out again as you walk
export function hangLamps(C, B, S) {
  const b = B.bins.get(LAMP); if (!b) return; B.bins.delete(LAMP); const Q = C.ringLamps || (C.ringLamps = street(C, S));
  for (let i = 0; i < b.p.length; i += 3) { const kind = KIND[b.c[i]], k = b.c[i + 1], out = b.c[i + 2] > 0.5, id = kind + '|' + k + (out ? '|out' : ''), l = Math.hypot(b.n[i], b.n[i + 2]) || 1; let s = Q.sets.get(id); if (!s) Q.sets.set(id, s = { kind, k, out, at: [] }); s.at.push({ x: b.p[i], y: b.p[i + 1], z: b.p[i + 2], nx: b.n[i] / l, nz: b.n[i + 2] / l, d: 0 }); } Q.stale = true;
}
function street(C, S) {
  const { THREE, K, group } = C, time = S.lampTime || (S.lampTime = { value: 0 }), mat = S.lampMat || (S.lampMat = hot(blockMaterial({ value: K.T && K.T.wear ? K.T.wear.c : null }, C.night, time), 1)), dead = S.lampDead || (S.lampDead = hot(blockMaterial({ value: K.T && K.T.wear ? K.T.wear.c : null }, { value: 0 }, time), 0)), Q = { sets: new Map(), stale: true, group, x: C.x, z: C.z }, M = new THREE.Matrix4(); let was = [1e9, 1e9]; lampSet(Q);
  const put = () => { const ball = new THREE.Box3(), v = new THREE.Vector3(); for (const s of Q.sets.values()) for (const q of s.at) ball.expandByPoint(v.set(q.x, q.y, q.z)); const round = ball.getBoundingSphere(new THREE.Sphere()); round.radius += 1;
    for (const s of Q.sets.values()) for (const far of [0, 1]) { const k = far ? 'B' : 'A'; if (s[k]) { group.remove(s[k]); s[k].dispose(); } const m = s[k] = new THREE.InstancedMesh(model(THREE, S, s.kind, s.k, far), s.out ? dead : mat, far ? s.at.length : Math.min(MOST, s.at.length)); m.name = 'ring:lamp:' + s.kind + (far ? ':far' : ''); m.boundingSphere = round; m.receiveShadow = true; group.add(m); } Q.stale = false; };
  const deal = (x, y, z) => { was = [x, z]; for (const s of Q.sets.values()) { for (const q of s.at) q.d = Math.hypot(q.x - x, q.y - y, q.z - z); s.at.sort((p, q) => p.d - q.d); let a = 0, n = 0; const most = Math.min(MOST, s.at.length); for (const q of s.at) { M.set(q.nz, 0, q.nx, q.x, 0, 1, 0, q.y, -q.nx, 0, q.nz, q.z, 0, 0, 0, 1); if (q.d < NEAR && a < most) s.A.setMatrixAt(a++, M); else s.B.setMatrixAt(n++, M); }
    for (const [m, c] of [[s.A, a], [s.B, n]]) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; } } };
  C.each((dt, n, you) => { time.value = performance.now() / 1000 % 3600; if (!you) return; shine(you, n); const x = you.x - C.x, z = you.z - C.z; if (Q.stale) { put(); was = [1e9, 1e9]; } if (Math.hypot(x - was[0], z - was[1]) > 3) deal(x, you.y ?? 0, z); }); return Q;
}
