// The road of a race course, in layers, by where you are on it: metres along (v) and metres right of its middle (u).
//   the asphalt     laid in lanes, in stretches of different ages; joints and cracks run with tar, cuts filled again, stone by stone from the game's scans
//   the racing      rubber on the line the cars take, darkest where they brake and lean; locked-up tyre marks; crumbs of rubber off the line
//   the weather     sun-bleached stretches, dirt dragged in at the edges, oil where cars stand on the grid
//   the paint       edge lines, worn through on the stones and where tyres run
// and beside it the kerbs, the walls with their joints and scuffs, and over all that the marks cars leave while you watch.
//   const R = createTarmac({ id, S, hw, gnd, group, T, line, V, open })   line: racingLine(S) (rivals.js)   open(i, side): no wall here
//   R.wallAt(i, side)   metres from the road's middle to the wall (side: +1 right of travel): further off outside the tight corners, where the gravel is
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { NOISE } from './land.js';

export const WALL = 4.5; // from the asphalt's edge to the wall

export function ribbonGeo({ S, gnd, cols, sel = null, attrs = null, i0 = 0, i1 = null }) { // cols: [metres right of the middle, metres up] across, from left to right
  const { THREE } = ctx, n = S.n, N = i1 ?? (S.closed ? n + 1 : n), pos = [], tr = [], ra = [], idx = [], row = typeof cols === 'function' ? cols : () => cols, C = row(0).length; let run = i0 * S.step;
  for (let i = i0; i < N; i++) {
    const k = ((i % n) + n) % n, t = DEFS.tangent(S, k, S.closed), x = S.s[k * 2], z = S.s[k * 2 + 1], a = attrs ? attrs(k) : null; if (i > i0) { const p = ((i - 1) % n + n) % n; run += Math.hypot(x - S.s[p * 2], z - S.s[p * 2 + 1]); }
    for (const [u, y, fixed] of row(k)) { const px = x - t[1] * u, pz = z + t[0] * u, g = fixed === undefined ? gnd(px, pz) : gnd(x - t[1] * fixed, z + t[0] * fixed); pos.push(px, g + y, pz); tr.push(u, run); if (a) ra.push(...a); }
    if (i > i0 && (!sel || sel(k))) for (let c = 0; c < C - 1; c++) { const q = (i - i0) * C + c; idx.push(q - C, q, q - C + 1, q - C + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(tr, 2)); if (attrs) g.setAttribute('aR', new THREE.Float32BufferAttribute(ra, 4)); g.setIndex(idx); g.computeVertexNormals();
  if (idx.length && g.attributes.normal.getY(idx[0]) < -0.2) { for (let i = 0; i < idx.length; i += 3) { const q = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = q; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}

const patch = (m, key, U, head, map, rough, bump = 'vec3(0.0)', attr = false) => {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aT; varying vec2 vT, vL; varying float vH;${attr ? 'attribute vec4 aR; varying vec4 vR;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvT = aT; vL = position.xz; vH = position.y;${attr ? ' vR = aR;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT, vL; varying float vH;${attr ? 'varying vec4 vR;' : ''}\n${head}\n` + NOISE).replace('#include <map_fragment>', map).replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${rough};`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * ${bump});`);
  };
  m.customProgramCacheKey = () => key; return m;
};

const plain = (color, o = {}) => new ctx.THREE.MeshStandardMaterial({ color, roughness: 0.9, side: ctx.THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }); // (the scans never came)
export function roadMaterial(T, { hw, len, dirt = 0.5, seed = 0, grid = 0 }) {
  if (!T) return plain(0x3b3d40); const { THREE } = ctx, U = { tA: { value: T.asphalt.c }, tO: { value: T.asphalt_old.c }, tN: { value: T.asphalt_old.n }, tW: { value: T.wear ? T.wear.c : null }, uHw: { value: hw }, uLen: { value: len }, uDirt: { value: dirt }, uSd: { value: seed }, uGrid: { value: grid } };
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'raceroad1', U,
    'uniform sampler2D tA, tO, tN, tW; uniform float uHw, uLen, uDirt, uSd, uGrid; float gRo = 0.9; vec2 gNo = vec2(0.0);', /* glsl */`{
    vec2 w = vL, t2 = TURN * w; float u = vT.x, v = vT.y, dz = length(vViewPosition), near = 1.0 - smoothstep(22.0, 90.0, dz), pu = max(fwidth(u), 1e-4), pv = max(fwidth(v), 1e-4), n2 = fb(w * 0.11 + uSd), n3 = fb(w * 0.8 + 3.0);
    // ---- the asphalt: stretches of their own age (some only one side wide), laid in lanes
    float sv = v / 83.0 + 0.22 * sin(v * 0.013 + uSd), id = floor(sv), dj = min(fract(sv), 1.0 - fract(sv)) * 83.0, hA = h21(vec2(id, 3.0 + uSd)), hB = h21(vec2(id, 11.0 + uSd)), lw = uHw * 2.0 / 4.0, lane = floor((u + uHw) / lw), hL = h21(vec2(id, lane + 20.0));
    float age = 0.3 + 0.7 * hA; if (hB > 0.62 && (hB > 0.8 ? u > 0.0 : u < 0.0)) age = 0.12 + 0.2 * hL; age += (hL - 0.5) * 0.1; // 0: this spring's, 1: as old as the track
    vec2 g1 = w / 4.6, g2 = t2 / 4.3 + 0.4; float gm = smoothstep(0.38, 0.62, vn(w * 0.27)); // the stones: that scan's part with no crack in it, there and back
    vec3 sa = mix(texture2D(tA, vec2(0.2 + 0.36 * abs(fract(g1.x) * 2.0 - 1.0), g1.y * 0.76)).rgb, texture2D(tA, vec2(0.2 + 0.36 * abs(fract(g2.x) * 2.0 - 1.0), g2.y * 0.76)).rgb, gm), so = mix(texture2D(tO, w / 6.1).rgb, texture2D(tO, t2 / 7.3 + 0.31).rgb, gm);
    float stone = clamp(lum(sa) / 0.112 - 1.0, -1.0, 2.0) * near; vec3 c = mix(vec3(0.060, 0.061, 0.064), so * vec3(0.585, 0.605, 0.63), age) * (1.0 + 0.55 * stone) * (0.88 + 0.24 * n2);
    float tar = 0.0, ro = 0.93 - 0.05 * (1.0 - age);
    // joints between lanes and between stretches: a seam, tar poured over it by hand on the old ones
    float ju = abs(fract((u + uHw) / lw + 0.5) - 0.5) * lw, wob = (vn(vec2(v * 0.9, lane)) - 0.5) * 0.05, seam = 1.0 - smoothstep(0.012, 0.012 + pu, abs(ju + wob * 0.4)), poured = step(0.45, hL) * smoothstep(0.35, 0.6, age);
    c *= 1.0 - 0.5 * seam * min(1.0, 0.03 / pu + 0.2); tar = max(tar, 0.8 * poured * smoothstep(0.3, 0.5, vn(vec2(v * 0.13, lane + 3.0))) * (1.0 - smoothstep(0.022, 0.034 + pu, abs(ju + wob))) * min(1.0, 0.055 / pu)); tar = max(tar, 0.8 * (1.0 - smoothstep(0.035, 0.05 + pv, abs(dj + (n3 - 0.5) * 0.08))) * min(1.0, 0.08 / pv));
    // cuts and repairs: dark new squares with a sealed edge, some small and by hand
    { vec2 cell = vec2(lw, 27.0), q = vec2(u + uHw, v) / cell, ci = floor(q), f = (q - ci) * cell; float ph = h21(ci + 7.0 + uSd), h1 = h21(ci + 71.0), h2 = h21(ci + 37.0); if (ph > 0.8) { vec2 lo = vec2(0.3 + h1, 3.0 + 9.0 * h2), hi = lo + vec2(1.2 + (lw - 2.0) * h2 * 0.8, ph > 0.93 ? 11.0 : 1.4 + 3.5 * h1), e = min(f - lo, hi - f) + (n3 - 0.5) * 0.05; float d = min(e.x, e.y), in1 = smoothstep(-pu, pu, d);
        c = mix(c, mix(vec3(0.050, 0.050, 0.052), vec3(0.085, 0.083, 0.080), h1) * (1.0 + 0.6 * stone) * (0.85 + 0.3 * n3), in1); age = mix(age, 0.15, in1); tar = max(tar, 0.7 * (1.0 - smoothstep(0.016 + 0.014 * n3, 0.034 + pu, abs(d - 0.01))) * min(1.0, 0.05 / pu) * step(0.35, h2) * smoothstep(0.25, 0.45, vn(w * 0.7 + 30.0))); } }
    // cracks: fine ones all over the old stretches, long ones that somebody has run tar into
    { float oldK = smoothstep(0.62, 0.95, age + (n2 - 0.5) * 0.7); vec3 k1 = texture2D(tW, w / 5.3).rgb, k2 = texture2D(tW, t2 / 8.5 + 0.2).rgb; float cr = smoothstep(0.62, 0.9, k1.g) * oldK * (0.4 + 0.6 * near), sn = smoothstep(0.84, 0.93, k2.g) * smoothstep(0.52, 0.66, vn(w * 0.05 + 80.0)) * smoothstep(0.35, 0.7, age);
      c *= 1.0 - 0.42 * cr; gNo += 0.0; tar = max(tar, sn * 0.75); }
    // ---- the racing: rubber in the line, two tracks in it, streaked the way the cars go
    float brk = vR.y, lean = min(1.0, abs(vR.z)), d = u - vR.x, wide = 1.7 + 1.1 * lean, core = exp(-d * d / (wide * wide)), haze = exp(-d * d / (wide * wide * 6.5)), st = vn(vec2(u * 7.0, v * 0.035)) * 0.6 + vn(vec2(u * 19.0, v * 0.09)) * 0.4, tk = exp(-pow(abs(d) - 0.78, 2.0) * 5.0);
    float rub = clamp(core * (0.34 + 0.34 * brk + 0.3 * lean) * (0.62 + 0.55 * st) + haze * (0.13 + 0.12 * lean) + tk * 0.16 * (0.5 + st), 0.0, 0.92); rub *= 0.75 + 0.35 * age;
    // locked wheels: pairs of black lines that end where the corner begins
    if (brk > 0.12) for (int i = 0; i < 3; i++) { float fi = float(i), L = 31.0 + 9.0 * fi, cv = v / L + fi * 0.37, ci = floor(cv), f = fract(cv) * L, h = h21(vec2(ci, 90.0 + fi)), g = h21(vec2(ci, 130.0 + fi)); if (h > 0.45) { float a0 = 2.0 + 8.0 * g, a1 = a0 + 7.0 + 15.0 * h, x = d - (g - 0.5) * 5.0 - (f - a0) * (h - 0.72) * 0.05, m = min(abs(x - 0.76), abs(x + 0.76) + step(0.86, g) * 9.0), on = smoothstep(a0, a0 + 5.0, f) * (1.0 - smoothstep(a1 - 1.0, a1, f));
        rub = max(rub, on * (1.0 - smoothstep(0.085, 0.13 + pu, m)) * min(1.0, 0.2 / pu) * (0.6 + 0.4 * st) * smoothstep(0.12, 0.4, brk) * 0.92); } }
    c = mix(c, vec3(0.0165, 0.0165, 0.0175) * (1.0 + 0.5 * stone), rub); ro -= 0.15 * rub;
    // off the line in the corners the crumbs: black bits on asphalt nobody sweeps
    float off = smoothstep(2.6, 5.0, abs(d)) * smoothstep(0.1, 0.4, max(lean, brk)); c *= 1.0 + 0.1 * off; if (dz < 30.0) { float cm = smoothstep(0.9, 0.95, vn(w * 47.0) * 0.6 + vn(w * 91.0) * 0.44 + 0.13 * smoothstep(0.45, 0.8, n3)) * off * (1.0 - smoothstep(8.0, 22.0, dz)); c = mix(c, vec3(0.02), 0.75 * cm); }
    // where they line up for the start: oil, and the black of wheels spun
    if (uGrid > 0.5) { float gz = smoothstep(95.0, 80.0, uLen - v) * step(uLen * 0.5, v) + (1.0 - smoothstep(30.0, 60.0, v)); if (gz > 0.0) { float a = smoothstep(0.62, 0.8, vn(w * 0.55 + 15.0)), l = 1.0 - smoothstep(0.1, 0.3, abs(abs(abs(u) - uHw * 0.36) - 0.75)); c = mix(c, vec3(0.02), gz * clamp(0.35 * a + 0.45 * l * vn(vec2(u * 5.0, v * 0.12)), 0.0, 0.7)); ro -= 0.05 * a * gz; } }
    // ---- dirt from the edges, in with the wheels that ran wide
    float edge = uHw - abs(u), du = smoothstep(2.4, 0.0, edge + (n2 - 0.5) * 3.4 + (n3 - 0.5) * 1.2) * uDirt * (1.0 - 0.75 * core); c = mix(c, vec3(0.235, 0.176, 0.108) * (0.75 + 0.5 * n3), du * 0.62); c = mix(c, c * vec3(1.1, 1.02, 0.9), uDirt * 0.5 * smoothstep(0.4, 0.75, n2)); ro = mix(ro, 0.97, du);
    c = mix(c, vec3(0.013, 0.012, 0.012), tar * 0.9 * (1.0 - 0.6 * du)); ro = mix(ro, 0.74, tar * (1.0 - du));
    // ---- the edge lines, thick paint gone from the tops of the stones first
    float le = abs(edge - 0.42) - 0.09, on = 1.0 - smoothstep(-pu * 0.5, pu * 0.5 + 0.004, le + (fract(n3 * 9.0) - 0.5) * 0.012), thin = 0.2 + 0.36 * smoothstep(0.35, 0.7, n3) + 0.5 * clamp(rub * 1.4, 0.0, 1.0) + 0.5 * du; on *= mix(1.0 - 0.5 * thin, smoothstep(thin - 0.12, thin + 0.1, 0.62 - 0.3 * stone + 0.35 * (vn(w * 23.0) - 0.5)), near);
    c = mix(c, vec3(0.60, 0.585, 0.54) * (0.86 + 0.2 * n3) * (1.0 - 0.3 * du), on * (1.0 - tar)); ro = mix(ro, 0.7, on);
    diffuseColor.rgb = c; gRo = clamp(ro, 0.7, 1.0); // (smoother than this it mirrors the blue sky and looks wet)
     if (near > 0.0) gNo = (texture2D(tN, w / 3.1).xy * 2.0 - 1.0) * 1.15 * near * (1.0 - 0.75 * tar) * (1.0 - 0.35 * rub);
  }`, 'gRo', 'vec3(gNo.x, 0.0, -gNo.y)', true);
}

const kerbMaterial = (T, cols) => { if (!T) return plain(cols[0]); const { THREE } = ctx, U = { tC: { value: T.concrete.c }, uC0: { value: new THREE.Color(cols[0]) }, uC1: { value: new THREE.Color(cols[1]) } };
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'racekerb1', U, 'uniform sampler2D tC; uniform vec3 uC0, uC1; float gRo = 0.7;', /* glsl */`{
    float u = abs(vT.x), v = vT.y, pv = max(fwidth(v), 1e-4), dz = length(vViewPosition), a = fract(v / 3.0), e = (0.25 - abs(abs(a - 0.5) - 0.25)) * 3.0, n3 = fb(vL * 1.3), f = vn(vL * 21.0), blk = floor(v / 1.5); vec3 con = texture2D(tC, vL / 2.3).rgb;
    float s = (a < 0.5 ? 1.0 : -1.0) * smoothstep(-pv, pv, min(min(a, 1.0 - a), abs(a - 0.5)) * 3.0 + 1e-4); vec3 p = mix(uC1, uC0, 0.5 + 0.5 * s) * (0.82 + 0.3 * h21(vec2(blk, 5.0))) * (0.8 + 0.35 * n3);
    float inner = 1.0 - smoothstep(0.0, 0.9, vR.w), gone = smoothstep(0.52, 0.72, 0.42 * n3 + 0.3 * f + 0.34 * inner * vR.y); vec3 c = mix(p, con * vec3(0.8, 0.77, 0.72), gone * 0.85);
    float st = vn(vec2(vT.x * 9.0, v * 0.12)); c = mix(c, vec3(0.028), clamp(vR.y * (0.25 + 0.75 * inner) * st * 1.15, 0.0, 0.82)); c = mix(c, vec3(0.24, 0.18, 0.11), smoothstep(0.4, 0.8, vR.w * 0.45 + n3 * 0.55) * 0.55); // rubber toward the road, dirt toward the grass
    float j = min(a, 1.0 - a) * 3.0; c *= 1.0 - 0.5 * (1.0 - smoothstep(0.006, 0.012 + pv, min(j, abs(a - 0.5) * 3.0))) * min(1.0, 0.02 / pv); diffuseColor.rgb = c; gRo = 0.62 + 0.3 * gone;
  }`, 'gRo', 'vec3(0.0)', true); };

const wallMaterial = (T, paint) => { if (!T) return plain(0xb9b4aa); const { THREE } = ctx, U = { tC: { value: T.concrete_stain.c }, uP: { value: new THREE.Color(paint) } };
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide }), 'racewall1', U, 'uniform sampler2D tC; uniform vec3 uP;', /* glsl */`{
    float v = vT.y, h = vR.x, bend = vR.y, pv = max(fwidth(v), 1e-4), pc = floor(v / 4.0), a = fract(v / 4.0) * 4.0, j = min(a, 4.0 - a), hp = h21(vec2(pc, 2.0)), n = fb(vec2(v * 0.7, h * 2.0)), st = vn(vec2(v * 0.33, h * 9.0));
    vec3 c = mix(texture2D(tC, vec2(v / 3.7, (h + vT.x) / 3.0)).rgb, vec3(0.5, 0.48, 0.44), 0.35) * (0.78 + 0.3 * hp); float band = step(0.62, bend) * step(0.5, h); vec3 pt = fract(pc * 0.5) < 0.25 ? uP : vec3(0.66, 0.64, 0.6); c = mix(c, pt * (0.75 + 0.35 * n), band * (1.0 - smoothstep(0.55, 0.75, n * 0.7 + hp * 0.25)));
    c *= 1.0 - 0.8 * (1.0 - smoothstep(0.012, 0.02 + pv, j)) * min(1.0, 0.04 / pv); c *= mix(0.62, 1.0, smoothstep(0.0, 0.3, h + (n - 0.5) * 0.3)); c = mix(c, vec3(0.25, 0.185, 0.115), (1.0 - smoothstep(0.0, 0.28, h + (n - 0.5) * 0.35)) * 0.55); // joints; dirt splashed up from the ground
    c = mix(c, vec3(0.03), smoothstep(0.62, 0.8, st) * smoothstep(0.12, 0.35, h) * (1.0 - smoothstep(0.6, 0.85, h)) * (0.2 + 0.7 * bend)); c *= 1.0 - 0.25 * smoothstep(0.55, 0.8, vn(vec2(v * 3.0, h * 0.4))) * smoothstep(0.3, 1.0, h); diffuseColor.rgb = c; // tyres along it; rain down it
  }`, '0.92', 'vec3(0.0)', true); };

export function createTarmac({ id, S, hw, gnd, group, T, line, V, open, kerbs = [0xb3261e, 0xe9e5da], paint = 0xb3322a, dirt = 0.5, gravel = true }) {
  const { THREE } = ctx, n = S.n, C = S.closed, at = i => C ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)), add = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; Object.assign(q, o); group.add(q); return q; };
  // how hard they brake at each sample (what the line's own speeds say), and how hard they lean; smoothed along the way
  const brk = new Float32Array(n), lean = new Float32Array(n), bend = new Float32Array(n), soft = (A, r) => { const B = A.slice(); for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) s += B[at(i + k)]; A[i] = s / (2 * r + 1); } };
  for (let i = 0; i < n; i++) { const a = V[i], b = V[at(i + 1)]; brk[i] = Math.max(0, Math.min(1, (a * a - b * b) / (2 * S.step) / 7)); lean[i] = Math.max(0, Math.min(1, V[i] * V[i] * Math.abs(line.k[i]) / 9 - 0.15)) * Math.sign(line.k[i] || 1); bend[i] = Math.min(1, Math.abs(line.k[i]) * 70); } soft(brk, 2); soft(lean, 2); soft(bend, 4);
  const out = i => { const k = line.k[i]; return Math.abs(k) < 1e-4 ? 0 : k > 0 ? 1 : -1; }; // (a bend to the left: its outside is on the right)
  // how far off the walls stand: a run of gravel outside the tight corners, as far as the next piece of road leaves room
  const off = { 1: new Float32Array(n).fill(WALL), '-1': new Float32Array(n).fill(WALL) }; if (gravel) for (const s of [1, -1]) { const A = off[s]; for (let i = 0; i < n; i++) { const o = out(i) === s ? Math.max(0, Math.min(1, (bend[i] - 0.3) / 0.35)) : 0; if (!o) continue; const t = DEFS.tangent(S, i, C); let room = 11; for (const e of [6, 12]) { const x = S.s[i * 2] - t[1] * s * (hw + WALL + e), z = S.s[i * 2 + 1] + t[0] * s * (hw + WALL + e); for (let j = 0; j < n; j += 2) { const g = Math.abs(i - j); if (Math.min(g, C ? n - g : g) < 24) continue; if (Math.hypot(S.s[j * 2] - x, S.s[j * 2 + 1] - z) < hw * 1 + WALL + 9) room = Math.min(room, e - 6); } } for (let k = -4; k <= 4; k++) if (open(at(i + k), -s)) room = 0; A[i] = WALL + room * o; } soft(A, 5); soft(A, 3); }
  const wallAt = (i, s) => hw + off[s][at(i)];
  const attrs = i => [line.lat[i], brk[i], lean[i], 0], len = C ? n * S.step : (n - 1) * S.step;
  const road = add(ribbonGeo({ S, gnd, attrs, cols: [-hw, -hw / 2, 0, hw / 2, hw].map(u => [u, 0.06]) }), roadMaterial(T, { hw, len, dirt, seed: id.charCodeAt(4) % 7, grid: 1 }));
  // ---- kerbs: where the cars go over the edge, inside at the apex and outside on the way out. 1.3 m, a slope up of a finger's breadth and a drop behind
  const run = new Float32Array(n), side = i => line.lat[i] > hw - 4.2 ? 1 : line.lat[i] < -(hw - 4.2) ? -1 : 0, has = { 1: new Uint8Array(n), '-1': new Uint8Array(n) };
  for (let i = 0; i < n; i++) { const s = side(i); if (s && bend[i] > 0.36) for (let k = -3; k <= 3; k++) has[s][at(i + k)] = 1; } for (let i = 0; i < n; i++) for (const s of [1, -1]) if (!has[s][i] && bend[i] > 0.75) has[s][i] = 1;
  const km = kerbMaterial(T, kerbs);
  for (const s of [-1, 1]) { const g = ribbonGeo({ S, gnd, sel: i => has[s][i] && has[s][at(i - 1)], cols: [[0, 0.055], [0.22, 0.075], [0.8, 0.095], [1.18, 0.1], [1.3, 0.02]].map(([u, y]) => [s * (hw + u), y]), attrs: i => [0, Math.max(0, 1 - Math.abs(line.lat[i] * s - hw + 1.6) / 3.2) * (0.35 + 0.65 * bend[i]), 0, 0] }), t = g.attributes.aT, r = g.attributes.aR; for (let i = 0; i < t.count; i++) r.setW(i, (Math.abs(t.getX(i)) - hw) / 1.3); if (g.index.count) add(g, km); }
  // ---- walls: concrete in 4 m pieces, 1.1 m high, wider at the foot; painted at the bends
  const wm = wallMaterial(T, paint);
  for (const s of [-1, 1]) {
    const prof = [[-0.3, 0], [-0.26, 0.2], [-0.12, 0.42], [-0.09, 1.1], [0.09, 1.1], [0.12, 0.42], [0.26, 0.2], [0.3, 0]], ar = [], g = ribbonGeo({ S, gnd, sel: i => !(open(i, -s) || open(at(i - 1), -s)), cols: i => prof.map(([u, y]) => [s * wallAt(i, s) + u, y, s * wallAt(i, s)]), attrs: i => [0, bend[i] * (out(i) === s ? 1 : 0.45), 0, 0] });
    const r = g.attributes.aR; for (let i = 0; i < r.count; i++) r.setX(i, prof[i % prof.length][1]); if (g.index.count) { const q = add(g, wm); q.castShadow = true; }
  }
  // ---- a course with two ends: the grid stands on asphalt as well, and past the finish there is a straight to slow down on and a place to turn round, walled at its far end
  const ends = []; if (!C) {
    const piece = (e, d0, d1, w) => { const t = DEFS.tangent(S, e, false), m = Math.round((d1 - d0) / S.step), E = { s: [], n: m + 1, step: S.step, closed: false, hw: w, walls: [], d0, d1 }; for (let k = 0; k <= m; k++) { const d = d0 + (d1 - d0) * k / m; E.s.push(S.s[e * 2] + t[0] * d, S.s[e * 2 + 1] + t[1] * d); } ends.push(E); return E; };
    const pave = (E, lat, b, o) => add(ribbonGeo({ S: E, gnd, attrs: () => [lat, b, 0, 0], cols: [-1, -0.5, 0, 0.5, 1].map(u => [u * E.hw, 0.06]) }), roadMaterial(T, { hw: E.hw, len: (E.n - 1) * S.step, dirt, seed: id.charCodeAt(4) % 7 + 3, ...o }));
    const prof = [[-0.3, 0], [-0.26, 0.2], [-0.12, 0.42], [-0.09, 1.1], [0.09, 1.1], [0.12, 0.42], [0.26, 0.2], [0.3, 0]], wall = (E, at2) => { const g = ribbonGeo({ S: E, gnd, cols: i => prof.map(([u, y]) => [at2(i) + u, y, at2(i)]), attrs: () => [0, 0.2, 0, 0] }), r = g.attributes.aR; for (let i = 0; i < r.count; i++) r.setX(i, prof[i % prof.length][1]); add(g, wm).castShadow = true;
      for (let i = 1; i < E.n; i++) { const q = k => { const t = DEFS.tangent(E, k, false), u = at2(k); return [E.s[k * 2] - t[1] * u, E.s[k * 2 + 1] + t[0] * u]; }; E.walls.push([...q(i - 1), ...q(i)]); } };
    const G = piece(0, -68, 0, hw), O = piece(n - 1, 0, 132, hw), P = piece(n - 1, 132, 184, hw + 13), Z = { s: [], n: 12, step: S.step, closed: false, hw: 0, walls: P.walls };
    pave(G, 0, 0, { grid: 1 }); pave(O, line.lat[n - 1], 0.3, {}); pave(P, 0, 0, { dirt: Math.min(1, dirt + 0.1) });
    // the land close by, where the hills' wide grid leaves room for the strips along the road: before the first metre, past the last, and where the road gets wider
    const N = ends.length, w1 = hw + 15, w2 = P.hw + 15, row = (a, b, m = 6) => Array.from({ length: m + 1 }, (_, i) => a + (b - a) * i / m), cap = (e, d0, d1, cols) => { const E = piece(e, d0, d1, 0); E.land = cols; }; cap(0, -84, -67.6, row(-w1, w1)); cap(n - 1, 183.6, 200, row(-w2, w2)); for (const q of [-1, 1]) cap(n - 1, 116, 133, row(q > 0 ? w1 - 1 : -w2, q > 0 ? w2 : 1 - w1, 3)); ends.land = ends.splice(N);
    for (const q of [-1, 1]) { if (!open(2, -q)) wall(G, () => q * (hw + WALL)); const w0 = wallAt(n - 1, q); wall(O, i => q * (w0 + (hw + WALL - w0) * Math.min(1, i / 8))); }
    { const t = DEFS.tangent(S, n - 1, false), x = S.s[n * 2 - 2] + t[0] * 187, z = S.s[n * 2 - 1] + t[1] * 187, w = P.hw * 0.86; for (let i = 0; i < Z.n; i++) { const u = (i / (Z.n - 1) * 2 - 1) * w, b = 7 * (u / w) ** 2; Z.s.push(x - t[1] * u - t[0] * b, z + t[0] * u - t[1] * b); } wall(Z, () => 0); } // (bent round the end, the way out on both sides)
  }
  return { road, brk, lean, bend, has, out, line, V, wallAt, ends };
}
