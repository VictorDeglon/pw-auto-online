// The brush on the hills, near and far: a thick cover of the same shrubs the wild planner (wild.js) knows, out to where the land is only
// a picture. Poway's slopes are seven or eight tenths shrub with small tan gaps; planted one by one that would be some thirty million
// plants, so nothing is stored: every plant is worked out from its place on a fixed grid over the world, in the vertex shader, for the
// cells round the camera (placement by density maps on the GPU: Guerrilla's talk on Horizon Zero Dawn, GDC 2017), and the same sum in
// JavaScript puts the real models on the same spots within a few steps of you.
//   near   the grown models, full then lighter (`near` metres: what the species has)
//   A      their impostors (vegetation.js: 8 x 8 views, lit by the sun and sky), every plant
//   B      further out, bigger ones on a wider grid
// Each hand-over is dithered over a wide band, and every plant has its own moment in it, so no ring shows and nothing pops.
// What grows where comes from `field(x, z, out)` (wild.js): how thick, which community, how big, how dry. It is kept with the ground's
// height in one texture round the camera, filled in a row at a time as you move and wrapped round its edges, so a step costs one row.
//   const B = createBrush({ THREE, scene, veg, U, field, groundAt, fine, reach, q, shadow })
//   B.update(camera, ms)   once a frame: move the texture and the models along with you, ms: time it may take
//   B.view(camera)         just before drawing: only the cells in the picture are sent
import { GroundCover } from './groundcover.js';
import { IMPOSTOR, thinFrom } from './vegetation.js';

// the plants: [species, variants (their order in proctrees.js growShrubs), height in metres]
const KIND = {
  sagebrush: ['sage', [0, 1], [0.9, 1.6]], buckwheat: ['sage', [2], [0.6, 1.1]], coyote: ['sage', [3], [0.8, 1.5]], monkey: ['sage', [4], [0.7, 1.2]], whitesage: ['sage', [5], [0.9, 1.5]],
  blacksage: ['sage', [6], [0.9, 1.6]], deerweed: ['sage', [7], [0.6, 1.0]], yucca: ['sage', [8], [1.8, 2.8]],
  chamise: ['chamise', [0, 1], [1.4, 2.6]], ceanothus: ['chamise', [2], [1.5, 2.7]], manzanita: ['chamise', [3, 4], [1.6, 3.0]], toyon: ['chamise', [5], [2.0, 3.6]],
  broom: ['bush', [1], [1.0, 1.8]], golden: ['bush', [2], [0.6, 1.1]], dead: ['bush', [3], [0.6, 1.0]],
};
// what a community is made of, sixteen draws each (Elfin Forest, Lake Poway and Torrey Pines in photographs)
const MIX = [
  { sagebrush: 5, buckwheat: 4, blacksage: 2, whitesage: 1, deerweed: 1, coyote: 1, monkey: 1, dead: 1 }, // coastal sage scrub: the dry, sunny slopes
  { chamise: 7, ceanothus: 3, manzanita: 2, toyon: 1, blacksage: 1, buckwheat: 1, dead: 1 },             // chaparral: the cooler, higher ground
  { buckwheat: 5, deerweed: 3, sagebrush: 3, coyote: 2, golden: 1, dead: 1, yucca: 1 },                  // scattered in the grass
  { coyote: 5, buckwheat: 4, blacksage: 2, sagebrush: 2, golden: 2, monkey: 1 },                         // the sea bluffs: low, dense, clipped by the wind
  { broom: 4, coyote: 4, toyon: 3, monkey: 3, blacksage: 2 },                                            // the drainages
  { buckwheat: 6, yucca: 3, sagebrush: 3, monkey: 2, deerweed: 2 },                                      // among the rocks
];
const CELL = 5; // metres to a texel of the round-you texture

const bh = (i, j, k) => { let n = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801 | 0) ^ Math.imul(k, 2654435761 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
const HASH = /* glsl */`
float bh(ivec2 c, int k) { uint n = uint(c.x) * 1597334677u ^ uint(c.y) * 3812015801u ^ uint(k) * 2654435761u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
`;
const PLACE = n => HASH + /* glsl */`
uniform highp sampler2D uCells, uLandW, uHgt; uniform ivec4 uRun; uniform vec4 uWin; uniform vec2 uBase; uniform float uS, uIn0, uIn1, uOut0, uOut1, uGrow, uWN; uniform vec4 uHg; uniform vec2 uDim[${n}]; uniform vec4 uMix[24];
#ifdef SUN_SHADOW
#define EYE uCam
#else
#define EYE cameraPosition
#endif
float brushF = 1.0, brushY = 1.0;
vec4 landW(ivec2 t) { return texelFetch(uLandW, t - int(uWN) * ivec2(floor(vec2(t) / uWN)), 0); }
float fineH(vec2 w) { vec2 t = (w - uHg.xy) / uHg.z, i = floor(t), f = t - i; ivec2 a = ivec2(i); return mix(mix(texelFetch(uHgt, a, 0).r, texelFetch(uHgt, a + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uHgt, a + ivec2(0, 1), 0).r, texelFetch(uHgt, a + ivec2(1, 1), 0).r, f.x), f.y); }
bool place() {
  int ci = gl_InstanceID < uRun.x ? gl_InstanceID : uRun.x + (gl_InstanceID - uRun.x + uRun.y) % uRun.z;
  ivec2 c = ivec2(uBase) + ivec2(texelFetch(uCells, ivec2(ci % uRun.w, ci / uRun.w), 0).rg);
  vec2 wp = (vec2(c) + 0.5 + (vec2(bh(c, 1), bh(c, 2)) - 0.5) * 0.92) * uS; float d = distance(wp, EYE.xz), turn = bh(c, 9);
  // its own moment in each hand-over
  float w0 = (uIn1 - uIn0) * 0.3, w1 = (uOut1 - uOut0) * 0.3, a0 = uIn0 + (uIn1 - uIn0 - w0) * turn, a1 = uOut0 + (uOut1 - uOut0 - w1) * turn;
  brushF = (uIn1 > 0.0 ? smoothstep(a0, a0 + w0, d) : 1.0) * (1.0 - smoothstep(a1, a1 + w1, d)); if (brushF <= 0.0) return false;
  vec2 t = wp / ${CELL.toFixed(1)} - 0.5; ivec2 i = ivec2(floor(t)), w = ivec2(uWin.xy), w2 = ivec2(uWin.zw); vec2 f = t - vec2(i); if (i.x < w.x || i.y < w.y || i.x + 1 >= w2.x || i.y + 1 >= w2.y) return false;
  vec4 A = landW(i), B = landW(i + ivec2(1, 0)), C = landW(i + ivec2(0, 1)), D = landW(i + 1), M = f.x > 0.5 ? (f.y > 0.5 ? D : B) : (f.y > 0.5 ? C : A);
  float thick = mix(mix(A.g, B.g, f.x), mix(C.g, D.g, f.x), f.y); if (bh(c, 3) >= thick || M.g <= 0.0) return false;
  float comm = floor(M.b), lean = fract(M.b) * 1.02, size = floor(M.a) / 32.0, dry = fract(M.a) * 1.02;
  ivec2 st = ivec2(floor((wp + 9.0 * vec2(bh(ivec2(floor(wp.yx / 14.0)), 7), bh(ivec2(floor(wp.yx / 14.0)), 8))) / 14.0)); // the stand it's in: one kind has most of it
  float own = bh(c, 4); int mx = comm < 0.5 ? (bh(st, 5) * 0.6 + bh(c, 6) * 0.4 < lean ? 1 : 0) : int(comm) + 1, k = int((own < 0.55 ? bh(st, 11 + mx) : bh(c, 5)) * 16.0) + mx * 16;
  int v = int(uMix[k / 4][k % 4] * 32.0 + (uMix[k / 4][k % 4] > 0.0 ? 0.01 : 0.0)); float pick = fract(uMix[k / 4][k % 4] * 32.0); if (pick > 0.2 && own > 0.5) v++; // (two shapes of it)
  float s = mix(uDim[v].x, uDim[v].y, bh(c, 8)) * size * uGrow, high = mix(mix(A.r, B.r, f.x), mix(C.r, D.r, f.x), f.y), steep = length(vec2(B.r - A.r, C.r - A.r)) / ${CELL.toFixed(1)}, R = uVar[v].w * s;
  { vec2 q = abs(wp - uHg.xy - uHg.z * uHg.w * 0.5); if (max(q.x, q.y) < uHg.z * (uHg.w * 0.5 - 2.0)) high = fineH(wp); }
  iPos = vec4(wp.x, high - 0.05 - R * 0.06 - min(steep, 0.9) * R * 0.42, wp.y, bh(c, 10) * 6.2831853); iS = s;
  float br = 0.84 + 0.3 * bh(c, 12); iTV = vec4(vec3(br * (1.0 + dry * 0.12), br * (1.0 - dry * 0.02), br * (1.0 - dry * 0.14)) * 128.0, float(v)); return true;
}
`;

// JavaScript's copy of place(): for the models near you
function placer(S, D, dims, mixes, land) {
  const o = { x: 0, z: 0, v: 0, s: 0, turn: 0, tint: [1, 1, 1], steep: 0 };
  return (i, j) => {
    const x = (i + 0.5 + (bh(i, j, 1) - 0.5) * 0.92) * S, z = (j + 0.5 + (bh(i, j, 2) - 0.5) * 0.92) * S, tx = x / CELL - 0.5, tz = z / CELL - 0.5, a = Math.floor(tx), b = Math.floor(tz), fx = tx - a, fz = tz - b;
    const A = land(a, b), B = land(a + 1, b), C = land(a, b + 1), E = land(a + 1, b + 1); if (A < 0 || B < 0 || C < 0 || E < 0) return null;
    const M = fx > 0.5 ? (fz > 0.5 ? E : B) : (fz > 0.5 ? C : A), th = (D[A + 1] * (1 - fx) + D[B + 1] * fx) * (1 - fz) + (D[C + 1] * (1 - fx) + D[E + 1] * fx) * fz; if (bh(i, j, 3) >= th || D[M + 1] <= 0) return null;
    const fr = v => v - Math.floor(v), comm = Math.floor(D[M + 2]), lean = fr(D[M + 2]) * 1.02, size = Math.floor(D[M + 3]) / 32, dry = fr(D[M + 3]) * 1.02, gx = Math.floor(z / 14), gz = Math.floor(x / 14), si = Math.floor((x + 9 * bh(gx, gz, 7)) / 14), sj = Math.floor((z + 9 * bh(gx, gz, 8)) / 14);
    const own = bh(i, j, 4), mx = comm < 0.5 ? (bh(si, sj, 5) * 0.6 + bh(i, j, 6) * 0.4 < lean ? 1 : 0) : comm + 1, q = mixes[Math.floor((own < 0.55 ? bh(si, sj, 11 + mx) : bh(i, j, 5)) * 16) + mx * 16]; let v = q[0]; if (q[1] && own > 0.5) v++;
    o.x = x; o.z = z; o.v = v; o.s = (dims[v][0] + (dims[v][1] - dims[v][0]) * bh(i, j, 8)) * size; o.turn = bh(i, j, 10) * 6.2831853; o.steep = Math.min(0.9, Math.hypot(D[B] - D[A], D[C] - D[A]) / CELL);
    const br = 0.84 + 0.3 * bh(i, j, 12); o.tint[0] = br * (1 + dry * 0.12); o.tint[1] = br * (1 - dry * 0.02); o.tint[2] = br * (1 - dry * 0.14); return o;
  };
}

export function createBrush({ THREE, scene, veg, U, field, groundAt, fine, reach = 560, q = 1, shadow = true, farLayer = null }) {
  const lib = veg.lib.species, first = lib.get('sage'); if (!first || !first.alb) return null;
  // the species that share one atlas, as one list of variants
  const vars = [], dims = [], at = {}; for (const [k, [sp, vs, h]] of Object.entries(KIND)) { const r = lib.get(sp); if (!r || r.alb !== first.alb || !vs.every(v => r.variants[v])) continue; at[k] = [vars.length, vs.length > 1 ? 1 : 0]; for (const v of vs) { const V = r.variants[v]; vars.push({ ...V, sp: r, v }); dims.push([h[0] / Math.max(0.2, V.height), h[1] / Math.max(0.2, V.height)]); } }
  if (!vars.length) return null;
  const mixes = []; for (const m of MIX) { const l = []; for (const [k, n] of Object.entries(m)) if (at[k]) for (let i = 0; i < n; i++) l.push(at[k]); if (!l.length) l.push([0, 0]); for (let i = 0; i < 16; i++) mixes.push(l[Math.floor(i * l.length / 16)]); }
  const mixU = Array.from({ length: 24 }, (_, i) => new THREE.Vector4(...[0, 1, 2, 3].map(k => (mixes[i * 4 + k][0] + (mixes[i * 4 + k][1] ? 0.5 : 0.02)) / 32)));
  // the land round you: height, how thick, community + lean, size + dryness
  const N = Math.ceil((reach + 45) * 2 / CELL / 8) * 8, D = new Float32Array(N * N * 4), tex = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const W = { x0: 0, z0: 0, x1: 0, z1: 0 }, win = new THREE.Vector4(0, 0, 0, 0), mod = v => ((v % N) + N) % N, f4 = [0, 0, 1, 0];
  const land = (i, j) => i < W.x0 || j < W.z0 || i >= W.x1 || j >= W.z1 ? -1 : (mod(j) * N + mod(i)) * 4;
  const fill = (i, j) => { const k = (mod(j) * N + mod(i)) * 4, x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; f4[0] = 0; f4[1] = 0; f4[2] = 1; f4[3] = 0; field(x, z, f4); D[k] = groundAt(x, z); D[k + 1] = f4[0]; D[k + 2] = f4[1]; D[k + 3] = Math.round(Math.min(2, f4[2]) * 32) + Math.min(0.97, f4[3] * 0.97); };
  // one row or column more on the side that is furthest behind; true when there is nothing to do
  const step = (cx, cz) => {
    const H = N / 2, tx0 = cx - H, tz0 = cz - H, tx1 = cx + H, tz1 = cz + H; if (W.x1 <= W.x0 || cx < W.x0 - 4 || cz < W.z0 - 4 || cx >= W.x1 + 4 || cz >= W.z1 + 4) { W.x0 = cx; W.x1 = cx + 1; W.z0 = cz; W.z1 = cz + 1; fill(cx, cz); return false; }
    const g = [W.x0 - tx0, tx1 - W.x1, W.z0 - tz0, tz1 - W.z1], m = Math.max(...g); if (m <= 0) return true; const s = g.indexOf(m);
    if (s === 0) { if (W.x1 - W.x0 >= N) W.x1--; W.x0--; for (let j = W.z0; j < W.z1; j++) fill(W.x0, j); } else if (s === 1) { if (W.x1 - W.x0 >= N) W.x0++; for (let j = W.z0; j < W.z1; j++) fill(W.x1, j); W.x1++; }
    else if (s === 2) { if (W.z1 - W.z0 >= N) W.z1--; W.z0--; for (let i = W.x0; i < W.x1; i++) fill(i, W.z0); } else { if (W.z1 - W.z0 >= N) W.z0++; for (let i = W.x0; i < W.x1; i++) fill(i, W.z1); W.z1++; }
    return false;
  };
  // the rings
  const near = first.near ?? 22, band = 7, S0 = 1.7 / Math.sqrt(Math.min(1.2, Math.max(0.35, q))), RA = Math.min(190, reach * 0.62), rings = [
    { s: S0, R: RA, in0: near, in1: near + band, out0: RA * 0.7, out1: RA, grow: 1 }, { s: S0 * 1.65, R: reach, in0: RA * 0.7, in1: RA, out0: reach * 0.72, out1: reach, grow: 1.4 }];
  if (shadow) rings.push({ s: S0, R: 78, in0: 0, in1: 0, out0: 58, out1: 78, grow: 1, cast: true });
  const V8 = { variants: vars, alb: first.alb, nrm: first.nrm, G: first.G, blocks: first.blocks, trans: 0.18, sway: 0.012, premul: first.premul, near: 0, lods: [], hasLod: true };
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const shared = { uLandW: { value: tex }, uWin: { value: win }, uWN: { value: N }, uMix: { value: mixU }, uDim: { value: dims.map(d => new THREE.Vector2(d[0], d[1])) }, uHgt: fine.uHgt, uHg: fine.uHg };
  const head = PLACE(vars.length);
  for (const L of rings) {
    const n = Math.ceil(2 * L.R / L.s), lo = Math.max(0, (L.in0 - 2 * L.s) / L.s), hi = L.R / L.s + 1.5, list = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i - (n >> 1), z = j - (n >> 1), d = Math.hypot(x + 0.5, z + 0.5); if (d >= lo && d <= hi) list.push(x, z); }
    L.geo = quad(); GroundCover.prototype.orderCells.call({ THREE }, L, list); L.base = new THREE.Vector2();
    const own = { ...shared, uCells: { value: L.tex }, uRun: { value: L.run }, uBase: { value: L.base }, uS: { value: L.s }, uIn0: { value: L.in0 }, uIn1: { value: L.in1 }, uOut0: { value: L.out0 }, uOut1: { value: L.out1 }, uGrow: { value: L.grow } };
    const M = IMPOSTOR.placed(THREE, V8, U, { n: vars.length, head, own, shadow: !!L.cast, key: 'brush1' }); L.shNear = M.shNear;
    const m = L.mesh = new THREE.Mesh(L.geo, M.mat); m.frustumCulled = false; m.renderOrder = 1; m.receiveShadow = false; m.matrixAutoUpdate = false; m.name = L.cast ? 'brush:shadows' : L.grow > 1 ? 'brush:far' : 'brush:mid';
    if (L.cast) { m.castShadow = true; m.customDepthMaterial = M.depth; M.mat.shadowSide = THREE.DoubleSide; if (farLayer != null) m.layers.enable(farLayer); m.onBeforeRender = () => { L.geo.instanceCount = 0; }; m.onBeforeShadow = () => { L.geo.instanceCount = L.n; }; } // (draws nothing itself)
    scene.add(m);
  }
  // the models near you
  const nears = new Map(), last = { x: 1e9, z: 1e9, fx: 0, fz: 0, n: -1 }, put = placer(S0, D, dims, mixes, land), M = new Float32Array(16);
  const nearOf = (v, thin) => { const k = v * 2 + (thin ? 1 : 0); let e = nears.get(k); if (e) return e; const V = vars[v], lod = V.sp.lods[V.v]; if (!lod || (thin && !lod.thin)) return null; const si = veg.order ? veg.order.indexOf(V.sp.name) : -1, have = si >= 0 && veg.nearOf[si] && veg.nearOf[si][V.v]; // (its material is the one the planted ones have)
    const mat = have ? have.material : (V.sp.brushMat || (V.sp.brushMat = {}))[V.v] || (V.sp.brushMat[V.v] = (m => lod.pack ? m[0] : m)(lod.mats.map(m0 => veg.nearMat(m0, V.sp, lod))));
    e = { m: veg._nearMesh(thin ? lod.thin : lod.geo, mat, 48, 'near:brush/' + v), a: [], b: [] }; if (have) e.m.customDepthMaterial = have.customDepthMaterial; e.m.matrixAutoUpdate = false; scene.add(e.m); nears.set(k, e); return e; };
  function gather(cx, cz, view) {
    for (const e of nears.values()) { e.a.length = 0; e.b.length = 0; } const R = near + band, r2 = (R + 3) ** 2, n = Math.ceil((R + 3) / S0), bi = Math.floor(cx / S0), bj = Math.floor(cz / S0), t2 = thinFrom(near, U.uNear.value) ** 2; let count = 0;
    for (let j = bj - n; j <= bj + n; j++) for (let i = bi - n; i <= bi + n; i++) {
      const P = put(i, j); if (!P) continue; const dx = P.x - cx, dz = P.z - cz, d2 = dx * dx + dz * dz; if (d2 > r2) continue; const own = d2 < 144; if (!own && view && dx * view[0] + dz * view[1] + 6 < Math.sqrt(d2) * view[2]) continue;
      const e = (d2 > t2 && nearOf(P.v, true)) || nearOf(P.v, false); if (!e) continue; const Rr = vars[P.v].radius * P.s, y = groundAt(P.x, P.z) - 0.05 - Rr * 0.06 - P.steep * Rr * 0.42; (own || d2 < 700 ? e.a : e.b).push(P.x, y, P.z, P.turn, P.s, P.tint[0], P.tint[1], P.tint[2]); count++; }
    for (const e of nears.values()) { const na = e.a.length / 8, k = na + e.b.length / 8; let m = e.m; if (k > m.instanceMatrix.count) { const o = m; m = e.m = veg._nearMesh(o.geometry, o.material, Math.ceil(k * 1.5), o.name); m.customDepthMaterial = o.customDepthMaterial; m.matrixAutoUpdate = false; m.visible = o.visible; scene.remove(o); scene.add(m); o.dispose(); }
      const X = m.instanceMatrix.array, K = m.instanceColor.array; let w = 0; for (const l of [e.a, e.b]) for (let i = 0; i < l.length; i += 8, w++) { const s = l[i + 4], c = Math.cos(l[i + 3]) * s, n2 = Math.sin(l[i + 3]) * s; M[0] = c; M[1] = 0; M[2] = -n2; M[3] = 0; M[4] = 0; M[5] = s; M[6] = 0; M[7] = 0; M[8] = n2; M[9] = 0; M[10] = c; M[11] = 0; M[12] = l[i]; M[13] = l[i + 1]; M[14] = l[i + 2]; M[15] = 1; X.set(M, w * 16); K[w * 3] = l[i + 5]; K[w * 3 + 1] = l[i + 6]; K[w * 3 + 2] = l[i + 7]; }
      if (k) for (const at2 of [m.instanceMatrix, m.instanceColor]) { at2.clearUpdateRanges(); at2.addUpdateRange(0, k * at2.itemSize); at2.needsUpdate = true; }
      m.count = m.nAll = k; m.nSh = na; m.castShadow = veg.opts.nearShadows !== false && na > 0; if (k) m.layers.enable(0); else m.layers.disable(0); }
    B.near = count;
  }
  const redo = []; let dirty = 0, on = true; const B = { rings, tex, win: W, N, near: 0, D, land, put, S0,
    update(camera, ms = 1.2) {
      const p = camera.position, cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), t0 = performance.now(); let grew = false;
      for (let k = 0; k < 4000; k++) { if (step(cx, cz)) break; grew = true; dirty++; if (performance.now() - t0 > ms) break; }
      while (!grew && redo.length && performance.now() - t0 < ms) { const r = redo[0], j = Math.max(r[1], W.z0); if (j >= Math.min(r[3], W.z1)) { redo.shift(); dirty++; continue; } for (let i = Math.max(r[0], W.x0), e = Math.min(r[2], W.x1); i < e; i++) fill(i, j); r[1] = j + 1; } // (a square to work out again: in place, so nothing goes while it waits)
      if (dirty && (!grew || dirty > 5)) { dirty = 0; tex.needsUpdate = true; win.set(W.x0, W.z0, W.x1, W.z1); last.x = 1e9; } // (the texture and what of it is good go up together)
      for (const L of rings) { L.base.set(Math.floor(p.x / L.s), Math.floor(p.z / L.s)); if (L.shNear) L.shNear.value = near; }
      return grew;
    },
    view(camera) {
      GroundCover.prototype.view.call({ layers: rings.filter(L => !L.cast) }, camera); if (!on) return; const p = camera.position, V = veg._view ? veg._view(camera) : null, fx = V ? V[0] : 0, fz = V ? V[1] : 0, ready = vars.reduce((n, v) => n + (v.sp.lods[v.v] ? 1 : 0), 0);
      if (Math.hypot(p.x - last.x, p.z - last.z) > 2.5 || ready !== last.n || (V ? fx * last.fx + fz * last.fz < 0.98 : last.fx || last.fz)) { gather(p.x, p.z, V); last.x = p.x; last.z = p.z; last.fx = fx; last.fz = fz; last.n = ready; }
    },
    // the cover in a square of the world has changed (an outer tile's is in): what of it is round you is worked out again
    refresh(x0, z0, x1, z1) { if (x1 / CELL > W.x0 && x0 / CELL < W.x1 && z1 / CELL > W.z0 && z0 / CELL < W.z1) redo.push([Math.floor(x0 / CELL), Math.floor(z0 / CELL), Math.ceil(x1 / CELL), Math.ceil(z1 / CELL)]); },
    setVisible(v) { on = v; for (const L of rings) L.mesh.visible = v; for (const e of nears.values()) e.m.visible = v; if (v) last.x = 1e9; },
    meshes: rings.map(L => L.mesh),
  };
  return B;
}
