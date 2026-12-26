// Poway's granite, grown the way it weathers, into assets/nature/rocks/granite.bin (src/nature/rocks.js reads it):
//   node tools/nature/make_granite.mjs [--out FILE] [--only name,name] [--simplifier PATH/meshopt_simplifier.js]
// The rock (a tonalite) breaks along straight joints; rain rots the corners fastest, so blocks turn to rounded corestones; the sun peels them in shells a
// hand thick; roots and frost split them clean in two. Each stone here is such a history as a distance field: a rounded block, bent by slow noise,
// its corners knocked off flat, shells gone in places with a crisp step where they end, joints opened and rotted, grain at a finger's width. The field
// is meshed (surface nets), and simplified (meshoptimizer, MIT: npm install meshoptimizer anywhere, name it with --simplifier). Normals come from the field.
// The file: 'GRN1', u32 length of a JSON head, the head, then each stone's arrays as the head lists them:
//   { stones: [{ name, kind, fit: [least, most metres across], foot, n, i, hi: { p, a, x }, lo: ... }] }   p: int16 x 3 (over `s`), n: int8 x 3, a: uint8 x 4
//   a: how open to the sky, how deep in a joint, how fresh the face (where a shell or a half came off), 0
import { writeFileSync } from 'fs'; import { resolve } from 'path'; import { pathToFileURL, fileURLToPath } from 'url'; import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
const args = isMainThread ? process.argv.slice(2) : [...workerData.args], take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, OUT = take('--out', 'assets/nature/rocks/granite.bin'), only = take('--only', ''), MS = (await import(pathToFileURL(resolve(take('--simplifier', 'node_modules/meshoptimizer/meshopt_simplifier.js'))))).default; await MS.ready; MS.useExperimentalFeatures = true;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }, smin = (a, b, k) => -smax(-a, -b, k);
// value noise, -1..1
const H = new Float32Array(4096), R0 = rng(77); for (let i = 0; i < 4096; i++) H[i] = R0() * 2 - 1; const hs = (x, y, z) => H[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 7 & 4095];
function no(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hs(i, j, k), hs(i + 1, j, k), u), L(hs(i, j + 1, k), hs(i + 1, j + 1, k), u), v), L(L(hs(i, j, k + 1), hs(i + 1, j, k + 1), u), L(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), u), v), w); }
const fb = (x, y, z, n) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * no(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1; a *= 0.5; } return s; };

// one corestone: { c: centre, h: half sizes, r: how round (0..1), turn: [about y, lean x, lean z], seed, chips, shells: metres thick, split: [nx, nz, offset, gap] }
function stone(o) {
  const r = rng(o.seed * 7919 + 13), [ay, lx, lz] = o.turn || [0, 0, 0], ca = Math.cos(ay), sa = Math.sin(ay), cx = Math.cos(lx), sx = Math.sin(lx), cz = Math.cos(lz), sz = Math.sin(lz), [a, b, c] = o.h, m = Math.min(a, b, c), rr = m * (0.3 + 0.7 * (o.r ?? 0.8)), S = o.seed * 3.17;
  const planes = []; for (let i = 0; i < (o.chips ?? 5); i++) { const t = r() * 6.283, y = r() * 1.7 - 0.55, l = Math.hypot(1, y), n = [Math.cos(t) / l, y / l, Math.sin(t) / l], far = 1 / Math.hypot(n[0] / a, n[1] / b, n[2] / c); planes.push([...n, far * (0.72 + r() * 0.2) * (1 + 0.24 * (1 - (o.r ?? 0.8)))]); }
  const joints = []; for (let i = 0; i < (o.joints ?? 1); i++) { const t = r() * 6.283, y = (r() - 0.5) * (r() < 0.5 ? 2.4 : 0.4), l = Math.hypot(1, y); joints.push([Math.cos(t) / l, y / l, Math.sin(t) / l, (r() - 0.5) * m * 0.9, 0.012 + r() * 0.02, 0.1 + r() * 0.22]); }
  return (X, Y, Z, info) => {
    let x = X - o.c[0], y = Y - o.c[1], z = Z - o.c[2]; let t = x * ca - z * sa; z = x * sa + z * ca; x = t; t = y * cx - z * sx; z = y * sx + z * cx; y = t; t = x * cz - y * sz; y = x * sz + y * cz; x = t;
    const w = 0.16 * m; const wx = x + w * no(x * 0.9 / m + S, y * 0.9 / m, z * 0.9 / m) * 1.6, wy = y + w * no(x * 0.9 / m, y * 0.9 / m + S, z * 0.9 / m + 9) * 1.3, wz = z + w * no(x * 0.9 / m + 5, y * 0.9 / m, z * 0.9 / m + S) * 1.6;
    // a rounded block; the roundest are nearly eggs
    const e = o.r ?? 0.8, qx = Math.abs(wx) - a + rr, qy = Math.abs(wy) - b + rr, qz = Math.abs(wz) - c + rr, box = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rr, k0 = Math.hypot(wx / a, wy / b, wz / c), k1 = Math.hypot(wx / (a * a), wy / (b * b), wz / (c * c)) || 1e-6, egg = k0 * (k0 - 1) / k1; let d = box + (egg - box) * e * 0.75, fresh = 0, deep = 0;
    for (const [nx, ny, nz, off] of planes) { const q = nx * x + ny * y + nz * z - off + 0.05 * m * fb(x * 1.4 / m + off * 9, y * 1.4 / m, z * 1.4 / m, 3); if (q > d - 0.02) fresh = Math.max(fresh, sm(-0.02, 0.03, q - d) * 0.6); d = smax(d, q, 0.07 * m); }
    if (o.shells) { // the outer shell gone where a slow noise says so: a step down, crisp at its edge; and again, deeper, in the middle of that
      const q = no(x * 0.75 / m + S, y * 0.75 / m + 3, z * 0.75 / m) + 0.22 * no(x * 2.6 / m, y * 2.6 / m + S, z * 2.6 / m), s = o.shells, up = 0.35 + 0.65 * sm(-0.6, 0.5, y / b); const g1 = sm(0.1, 0.1 + 0.05, q), g2 = sm(0.42, 0.46, q); d += s * up * (g1 + g2 * 0.8); if (Math.abs(d) < 0.12) fresh = Math.max(fresh, g1 * 0.45 + g2 * 0.4); }
    for (const [nx, ny, nz, off, wd, dp] of joints) { const q = Math.abs(nx * x + ny * y + nz * z - off + 0.09 * m * fb(x * 0.9 / m, y * 0.9 / m, z * 0.9 / m + off * 7, 3)), run = sm(-0.35, 0.05, no(x * 1.1 / m + off * 5, y * 1.1 / m, z * 1.1 / m)); const dep = dp * m * run, hole = Math.max(q - wd * (0.6 + 1.1 * sm(-0.1, 0.02, d)) * run, -(d + dep)); if (hole < 0.05) { deep = Math.max(deep, sm(0.03, -0.01, hole)); d = smax(d, -hole, 0.015); } }
    if (o.split) { const [nx, nz, off, gap, side] = o.split, q = nx * x + nz * z + 0.05 * y - off + 0.045 * m * fb(x * 1.6 / m, y * 1.6 / m, z * 1.6 / m + 3, 4) * 2, pl = side > 0 ? gap - q : q + gap; if (pl > d - 0.03) { fresh = Math.max(fresh, sm(-0.03, 0.02, pl - d)); } d = smax(d, pl, 0.022); }
    // rotted hollows on the sides (tafoni), pits, grain
    d += 0.05 * m * Math.max(0, no(x * 1.7 / m + 21, y * 1.2 / m + S, z * 1.7 / m) - 0.35) * 2 * sm(0.4, -0.5, y / b); d -= 0.03 * m * fb(x * 2.3 / m, y * 2.3 / m + S, z * 2.3 / m, 3); d -= 0.007 * fb(x * 9, y * 9, z * 9 + S, 3) * (1 + fresh);
    if (info) { info.fresh = fresh; info.deep = deep; } return d;
  };
}
// a stone that is several: the nearest of them speaks
const many = (list, k = 0.012) => { const F = list.map(stone), A = {}, B = {}; return (x, y, z, info) => { let d = 1e9; for (const f of F) { const q = f(x, y, z, info ? A : undefined); if (q < d && info) { B.fresh = A.fresh; B.deep = A.deep; } d = d > 1e8 ? q : smin(d, q, k); } if (info) { info.fresh = B.fresh; info.deep = B.deep; } return d; }; };
// bedrock at the surface: broad low sheets, one lying on the next, broken along their edges
function sheet(o) { const S = o.seed * 2.3, F = o.flat ?? 2; return (x, y, z, info) => { const u = x / o.a, v = z / o.c, e = Math.hypot(u, v) + 0.17 * no(u * 1.5 + S, v * 1.5, 1) + 0.05 * no(u * 5 + S, v * 5, 4), top = Math.pow(Math.max(0, 1 - Math.min(1, e) ** F), 0.62), dome = o.b * top; let h = dome, fresh = 0, deep = 0;
    const q = no(u * 1.15 + S * 3, v * 1.15 + 7, 2) + 0.16 * no(u * 4, v * 4 + S, 6) + 0.05 * no(u * 13, v * 13, S); // where the upper shells still lie: broad plates with crisp broken edges, thinner toward the rim (they never cut through to the soil)
    for (const [t, s] of o.shells) { const g = sm(t, t + 0.022, q); h -= s * g * Math.min(1, top * 1.35); fresh = Math.max(fresh, g * 0.3 + g * (1 - g) * 2.4); }
    for (const [a, off] of o.joints) { const j = Math.abs(Math.cos(a) * x + Math.sin(a) * z - off * o.a + 0.12 * fb(x * 0.8, z * 0.8, off * 9, 4)), w = 0.012 + 0.03 * sm(0.0, 0.6, no(x * 0.7, z * 0.7, off * 5)), g = sm(w + 0.035, w * 0.4, j); h -= 0.16 * g * top; deep = Math.max(deep, g * sm(0.1, 0.4, top)); }
    h += 0.045 * fb(x * 1.1, z * 1.1, S, 4) + 0.02 * fb(x * 3.4, z * 3.4, S, 3) + 0.008 * fb(x * 10, z * 10, S, 3); if (info) { info.fresh = fresh; info.deep = deep; } const side = (e - 1) * Math.min(o.a, o.c) * 0.8; return smax((y - h) * 0.85, side, 0.06); }; }

const T = Math.PI, KINDS = {
  // name: [kind, [least, most metres across], where the ground comes to (metres up from its bottom), half-width of the box to mesh, field]
  round1: ['stone', [0.6, 6], 0.56, 1.5, stone({ c: [0, 0.95, 0], h: [1.2, 0.92, 1.02], r: 0.95, turn: [0.4, 0.05, 0.12], seed: 3, chips: 3, shells: 0.05, joints: 0 })],
  round2: ['stone', [0.6, 6], 0.46, 1.5, stone({ c: [0, 0.8, 0], h: [1.35, 0.78, 0.95], r: 0.85, turn: [1.1, 0.1, -0.08], seed: 8, chips: 5, shells: 0.07, joints: 1 })],
  loaf: ['stone', [1, 8], 0.32, 1.7, stone({ c: [0, 0.62, 0], h: [1.5, 0.62, 1.12], r: 0.7, turn: [0.2, 0.02, 0.07], seed: 14, chips: 4, shells: 0.08, joints: 1 })],
  block: ['stone', [0.4, 4], 0.42, 1.45, stone({ c: [0, 0.9, 0], h: [1.12, 0.88, 0.86], r: 0.4, turn: [0.7, 0.12, 0.1], seed: 21, chips: 8, shells: 0.05, joints: 2 })],
  wedge: ['stone', [0.4, 5], 0.38, 1.6, stone({ c: [0, 0.72, 0], h: [1.4, 0.7, 0.8], r: 0.45, turn: [2.2, 0.32, -0.24], seed: 27, chips: 7, shells: 0.06, joints: 1 })],
  tall: ['tall', [1.4, 5], 0.62, 1.95, stone({ c: [0, 1.75, 0], h: [0.92, 1.75, 0.78], r: 0.72, turn: [0.5, 0.06, 0.1], seed: 33, chips: 4, shells: 0.07, joints: 1 })],
  split: ['big', [2, 9], 0.5, 1.9, many([{ c: [-0.12, 0.98, 0], h: [1.5, 0.98, 1.15], r: 0.85, turn: [0.3, 0.0, 0.05], seed: 41, chips: 3, shells: 0.06, joints: 0, split: [1, 0.12, 0.05, 0.02, -1] }, { c: [0.2, 0.92, 0.07], h: [1.5, 0.98, 1.15], r: 0.85, turn: [0.36, 0.03, -0.09], seed: 41, chips: 3, shells: 0.06, joints: 0, split: [1, 0.12, 0.05, 0.05, 1] }])],
  perch: ['big', [2.5, 9], 0.44, 1.9, many([{ c: [0, 0.72, 0], h: [1.55, 0.74, 1.2], r: 0.75, turn: [0.1, 0.0, 0.03], seed: 52, chips: 4, shells: 0.08, joints: 1 }, { c: [0.24, 1.98, -0.05], h: [0.82, 0.62, 0.72], r: 0.92, turn: [1.3, 0.08, 0.14], seed: 55, chips: 3, shells: 0.05, joints: 0 }])],
  tor: ['big', [4, 14], 0.5, 2.35, many([{ c: [-0.85, 0.95, 0.1], h: [1.05, 0.95, 0.95], r: 0.8, turn: [0.3, 0.05, 0.06], seed: 61, chips: 4, shells: 0.07 }, { c: [0.95, 0.8, -0.25], h: [1.0, 0.8, 1.05], r: 0.7, turn: [1.2, -0.06, 0.1], seed: 64, chips: 5, shells: 0.07 }, { c: [0.1, 0.62, 1.12], h: [0.95, 0.6, 0.72], r: 0.8, turn: [2.2, 0.1, 0.05], seed: 67, chips: 4, shells: 0.05 }, { c: [-0.1, 2.12, -0.05], h: [0.95, 0.6, 0.78], r: 0.85, turn: [0.8, 0.12, -0.12], seed: 71, chips: 3, shells: 0.06, joints: 0 }])],
  slab: ['bed', [4, 20], 0.1, 2.6, sheet({ a: 2.35, b: 0.5, c: 1.8, seed: 4, flat: 3, shells: [[-0.1, 0.13], [0.3, 0.11]], joints: [[0.5, 0.1], [2.0, -0.3]] })],
  whale: ['bed', [5, 26], 0.12, 2.6, sheet({ a: 2.4, b: 0.95, c: 1.45, seed: 9, flat: 2.2, shells: [[0.05, 0.1], [0.42, 0.12]], joints: [[1.9, 0.2], [0.35, -0.4], [2.1, -0.35]] })],
};
const HI = { stone: 5200, tall: 5600, big: 9000, bed: 7000 }, LO = 0.12;
function mesh(f, R, N) { // surface nets: a corner in every cell the surface crosses, then drawn onto the field itself
  const s = 2 * R / N, V = new Float32Array((N + 1) ** 3), id = (i, j, k) => (k * (N + 1) + j) * (N + 1) + i, P = [], at = new Int32Array(N ** 3).fill(-1), ci = (i, j, k) => (k * N + j) * N + i, Y0 = -0.25, X = i => i * s - R, Y = j => j * s + Y0;
  for (let k = 0; k <= N; k++) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) V[id(i, j, k)] = i % N && j % N && k % N ? f(X(i), Y(j), X(k)) : 1;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = []; for (let c = 0; c < 8; c++) v.push(V[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]); let m = 0; for (const q of v) if (q < 0) m++; if (!m || m === 8) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; } at[ci(i, j, k)] = P.length / 3; P.push(X(i) + x / n * s, Y(j) + y / n * s, X(k) + z / n * s); }
  const I = [], quad = (a, b, c, d, fl) => { if (fl) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let k = 1; k < N; k++) for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const v = V[id(i, j, k)] < 0; if (v !== V[id(i + 1, j, k)] < 0) quad(at[ci(i, j - 1, k - 1)], at[ci(i, j, k - 1)], at[ci(i, j, k)], at[ci(i, j - 1, k)], v); if (v !== V[id(i, j + 1, k)] < 0) quad(at[ci(i - 1, j, k - 1)], at[ci(i - 1, j, k)], at[ci(i, j, k)], at[ci(i, j, k - 1)], v); if (v !== V[id(i, j, k + 1)] < 0) quad(at[ci(i - 1, j - 1, k)], at[ci(i, j - 1, k)], at[ci(i, j, k)], at[ci(i - 1, j, k)], v); }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}
const grad = (f, x, y, z, e) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map(v => v / l); };
// one stone: its two levels as arrays
function make(name) { const [kind, fit, foot, R, f] = KINDS[name];
  const t0 = Date.now(), N = 88; let M = mesh(f, R, N); const lv = {}; const P = M.P;
  for (let v = 0; v < P.length; v += 3) for (let k = 0; k < 2; k++) { const d = f(P[v], P[v + 1], P[v + 2]), g = grad(f, P[v], P[v + 1], P[v + 2], 0.01); const q = Math.max(-0.03, Math.min(0.03, d)) * 0.8; P[v] -= g[0] * q; P[v + 1] -= g[1] * q; P[v + 2] -= g[2] * q; }
  let I = M.I; { const keep = []; for (let t = 0; t < I.length; t += 3) if (Math.max(P[I[t] * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]) > foot - 0.2) keep.push(I[t], I[t + 1], I[t + 2]); I = new Uint32Array(keep); } // (what lies deep in the ground nobody sees)
  let s = 0, x0 = 1e9, x1 = -1e9, y1 = -1e9; for (let v = 0; v < P.length; v++) s = Math.max(s, Math.abs(P[v]));
  const NN = new Float32Array(P.length); for (let v = 0; v < P.length; v += 3) { const g = grad(f, P[v], P[v + 1], P[v + 2], 0.03); NN[v] = g[0]; NN[v + 1] = g[1]; NN[v + 2] = g[2]; } // (a crease costs as much to lose as a bump)
  for (const [lod, want] of [['hi', HI[kind]], ['lo', Math.round(HI[kind] * LO)]]) {
    const [J] = MS.simplifyWithAttributes(I, P, 3, NN, 3, [0.35, 0.35, 0.35], null, want * 3, 0.2), map = new Int32Array(P.length / 3).fill(-1), use = []; for (const v of J) if (map[v] < 0) { map[v] = use.length; use.push(v); }
    const p = new Int16Array(use.length * 3), n = new Int8Array(use.length * 3), a = new Uint8Array(use.length * 4), ix = Uint16Array.from(J, v => map[v]), info = {};
    use.forEach((v, i) => { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], g = grad(f, x, y, z, lod === 'hi' ? 0.032 : 0.07); for (let k = 0; k < 3; k++) { p[i * 3 + k] = Math.round(P[v * 3 + k] / s * 32767); n[i * 3 + k] = Math.round(g[k] * 127); } f(x, y, z, info); let ao = 0; for (const q of [0.05, 0.12, 0.25, 0.5]) { const d = f(x + g[0] * q, y + g[1] * q, z + g[2] * q); ao += Math.max(0, q - d) / q * 0.4; } const gy = Math.max(0, 0.35 - (y - foot)) / 0.35 * 0.35 * (1 - g[1] * 0.5); // the ground takes some sky too
      a[i * 4] = Math.round(255 * Math.max(0.08, 1 - ao - gy)); a[i * 4 + 1] = Math.round(255 * Math.min(1, info.deep)); a[i * 4 + 2] = Math.round(255 * Math.min(1, info.fresh)); if (lod === 'hi') { x0 = Math.min(x0, x, z); x1 = Math.max(x1, x, z); y1 = Math.max(y1, y); } });
    lv[lod] = { v: use.length, t: ix.length / 3, p, n, a, i: ix };
  }
  return { name, kind, fit, foot, s, lv, note: `${name.padEnd(8)} ${kind.padEnd(6)} raw ${M.I.length / 3} hi ${lv.hi.t} lo ${lv.lo.t} across ${(x1 - x0).toFixed(2)} high ${y1.toFixed(2)} ${Date.now() - t0} ms` };
}
if (!isMainThread) { for (const n of workerData.names) parentPort.postMessage(make(n)); } else {
  const names = Object.keys(KINDS).filter(n => !only || only.split(',').includes(n)), got = new Map(), W = Math.min(5, names.length);
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const k = new Worker(fileURLToPath(import.meta.url), { workerData: { args: process.argv.slice(2), names: names.filter((_, i) => i % W === w) } }); k.on('message', m => { got.set(m.name, m); console.log(m.note); }); k.on('error', no); k.on('exit', ok); })));
  const head = { stones: [] }, parts = []; let bytes = 0; const add = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; parts.push(b, Buffer.alloc(pad)); const o = bytes; bytes += b.length + pad; return o; };
  for (const n of names) { const { note, lv, ...m } = got.get(n), o = {}; for (const k in lv) { const l = lv[k]; o[k] = { v: l.v, t: l.t, p: add(l.p), n: add(l.n), a: add(l.a), i: add(l.i) }; } head.stones.push({ ...m, ...o }); }
  const js = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - js.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(js.length + pad.length); writeFileSync(OUT, Buffer.concat([Buffer.from('GRN1'), len, js, pad, ...parts])); console.log(OUT, Math.round((8 + js.length + bytes) / 1024), 'kB');
}
