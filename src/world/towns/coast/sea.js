// The sea near you: swell that shoals, stands up and breaks where the bottom says it must, foam that ages, and the swash running up the sand and draining back.
// It takes the place of createOcean in src/world/water.js and answers to the same calls. The shape is a formula of three things only (how far from the shore, which
// wave, where along it), so there is nothing to simulate or store, a swimmer or a board reads the same surface as the graphics card, and every player sees the same wave.
//   - a crest keeps its number from the open sea to the sand. Its height, where it breaks and how far it runs up come from that number and from where along the shore you
//     look: sets of bigger waves, peaks that break first and shoulders that hold
//   - its length shortens with the depth (shallow water: speed = sqrt(g d)), so crests crowd together toward the beach; it breaks when it is as high as 0.78 of the depth
//   - foam is the time since a broken crest went by, cut into a foam map (tools/world/foam.mjs): solid, then holes, a net, threads, gone
//   - the swash is a sheet a few centimetres thick on the sand itself; where it has been, a film mirrors the sky for some seconds, then the sand stays dark for a minute
// Ideas taken from: Peachey 1986 and Fournier and Reeves 1986 (waves that know the depth), Horizon Forbidden West's water talk (crests built as wave fronts, each its own;
// SIGGRAPH Advances 2022), Lagarde's notes on wet surfaces (porous things go dark when wet, and shine).
//   const O = createSea(THREE, scene, { WU, normals, foam, seaLevel, shore, demAt, grab, beach })    foam: assets/towns/coast/foam.webp    beach: water.js's createBeach
//   O.update(camera, t)  O.waveAt(x, z, t) -> { y, s, br, ww, crest }  O.heightAt(x, z, t)  O.shoreDist(x, z)  O.hole()  O.F (the shore round you: shore.js)
import { openAir } from './far.js';
import { mirror } from '../../waterfx.js'; import { LUMPS } from './loose.js';
import { WAVES_GLSL, WATERS } from '../../waves.js';

export const SEA = { T: 10, H: 1.35, beta: 0.02, size: 1 }; // a winter day: a wave every ten seconds, a bit over a metre high outside
const W = 2 * Math.PI / SEA.T, K0 = W * W / 9.81, KS = 2 * W / Math.sqrt(9.81 * SEA.beta), S0 = 6; // phase = KS sqrt(s + S0) near the shore, K0 s far out
const f = v => v.toFixed(5);
export const SEA_GLSL = /* glsl */`
uniform sampler2D uField; uniform vec3 uFC; uniform float uSea, uHs;
vec4 fieldAt(vec2 p) { return texture2D(uField, (p - uFC.xy) / uFC.z + 0.5); } // the shore: metres to it, the bed's height, the same distance ironed out for the waves, how open
float sH(vec2 p) { uvec2 q = uvec2(ivec2(p)); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float sN(vec2 p) { vec2 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u); return mix(mix(sH(i), sH(i + vec2(1.0, 0.0)), u.x), mix(sH(i + vec2(0.0, 1.0)), sH(i + 1.0), u.x), u.y); }
${LUMPS}float sPh(float s) { return s > 0.0 ? ${f(KS)} * sqrt(s + ${f(S0)}) + ${f(K0)} * s * smoothstep(150.0, 900.0, s) : ${f(KS * Math.sqrt(S0))} + ${f(KS * 0.5 / Math.sqrt(S0))} * s; }
float sWarp(vec2 p) { return 0.8 * sin(dot(p, vec2(0.0031, 0.0083))) + 0.45 * sin(dot(p, vec2(-0.0057, 0.0024)) + 1.7); }
// wave n at the foot q of the shore: its height outside, and how far out it breaks
vec2 sWave(float n, vec2 q, float e) {
  float r = sH(vec2(n, 7.0)), set = 0.74 + 0.36 * sin(n * 0.71 + 1.3 * sin(n * 0.23)), pk = sN(q / 95.0 + vec2(n * 3.0, n * 11.0) + r * 3.0), h = uHs * e * set * (0.72 + 0.5 * r) * (0.5 + 1.0 * pk);
  return vec2(h, 48.0 * h + 16.0 * h * (sN(q / 31.0 + vec2(n * 5.0, 3.0)) - 0.5)); }
// one crest: v how far from it in wave lengths (+ behind, out to sea). -> its height here, and how broken it is
vec2 sCrest(float n, float v, float s, vec2 q, float e) {
  vec2 w = sWave(n, q, e); float st = smoothstep(w.y + 55.0, w.y, s), br = clamp((w.y - s) / (7.0 + 9.0 * w.x), 0.0, 1.0), d = 0.22 + max(s, 0.0) * 0.022;
  float h = mix(w.x * (1.0 + 0.6 * smoothstep(w.y + 120.0, w.y, s)), min(w.x * 1.6, 0.12 + 0.52 * d), smoothstep(0.0, 1.0, br)) * smoothstep(-6.0, 3.0, s);
  float wf = mix(mix(0.17, 0.036, st), 0.03, br), wb = mix(mix(0.17, 0.115, st), 0.2, br), x = v / (v < 0.0 ? wf : wb), c = 2.0 / (exp(x) + exp(-x)); return vec2(h * c * c, br); }
// the surface over the sea's level; fo: (how broken the crest behind, seconds since it went by, how broken the one before it, how near the face of the next)
float seaWave(float s, vec2 q, float e, vec2 p, float t, out vec4 fo) {
  float ph = (sPh(s) + ${f(W)} * t + sWarp(q)) / 6.2831853, n = floor(ph), u = ph - n; vec2 a = sCrest(n, u, s, q, e), b = sCrest(n + 1.0, u - 1.0, s, q, e), c = sCrest(n - 1.0, u + 1.0, s, q, e);
  float y = a.x + b.x + c.x * 0.5 - 0.2 * uHs * e * smoothstep(0.0, 40.0, s), off = smoothstep(160.0, 700.0, s);
  y += (0.35 + 0.65 * off) * smoothstep(10.0, 60.0, s) * (0.17 * uHs * e * sin(dot(p, vec2(0.071, 0.033)) - t * 0.81) + 0.1 * uHs * (0.25 + e) * sin(dot(p, vec2(-0.21, 0.29)) - t * 1.87) + 0.05 * (0.3 + e) * sin(dot(p, vec2(0.55, 0.38)) - t * 2.56));
  fo = vec4(a.y, u * ${f(SEA.T)}, c.y, b.y * smoothstep(-0.075, -0.012, u - 1.0)); return y; }
// the swash at the foot q: x how far up the sand the water stands now (m), y seconds since the sand at s was last under water, z how close its edge is
vec3 sSwash(float s, vec2 q, float e, float t) {
  float ph = (sPh(0.0) + ${f(W)} * t + sWarp(q)) / 6.2831853, n = floor(ph), tau = (ph - n) * ${f(SEA.T)}, X = -30.0, dry = 999.0, wob = 1.6 * (sN(q / 3.1 + n) - 0.5) + 0.5 * (sN(q / 0.7) - 0.5);
  for (float m = 0.0; m < 6.0; m += 1.0) { vec2 w = sWave(n - m, q, e); float R = 2.5 + 9.5 * w.x + wob * min(1.0, w.x * 1.5), a = tau + m * ${f(SEA.T)}, k = a < 3.2 ? (a - 3.2) / 3.2 : (a - 3.2) / 6.0, x = R * (1.0 - k * k); if (m < 2.0) X = max(X, x);
    if (-s < R) { float gone = 3.2 + 6.0 * sqrt(max(0.0, 1.0 + s / R)); dry = min(dry, max(0.0, a - gone)); } }
  return vec3(X, s > -X ? 0.0 : dry, abs(s + X)); }
`;

// ---------------------------------------------------------------- the same in JavaScript, for what floats and swims
const hash = (x, y) => { let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const phase = s => s > 0 ? KS * Math.sqrt(s + S0) + K0 * s * sm(150, 900, s) : KS * Math.sqrt(S0) + KS * 0.5 / Math.sqrt(S0) * s, warp = (x, z) => 0.8 * Math.sin(x * 0.0031 + z * 0.0083) + 0.45 * Math.sin(-x * 0.0057 + z * 0.0024 + 1.7);
function wave(n, x, z, e, H) { const r = hash(n, 7), set = 0.74 + 0.36 * Math.sin(n * 0.71 + 1.3 * Math.sin(n * 0.23)), h = H * e * set * (0.72 + 0.5 * r) * (0.5 + noise(x / 95 + n * 3 + r * 3, z / 95 + n * 11 + r * 3)); return [h, 48 * h + 16 * h * (noise(x / 31 + n * 5, z / 31 + 3) - 0.5)]; }
function crest(n, v, s, x, z, e, H) { const [w0, wy] = wave(n, x, z, e, H), st = sm(wy + 55, wy, s) /* sm runs backwards when a > b, as smoothstep does here */, br = Math.max(0, Math.min(1, (wy - s) / (7 + 9 * w0))), d = 0.22 + Math.max(s, 0) * 0.022;
  const h = mix(w0 * (1 + 0.6 * sm(wy + 120, wy, s)), Math.min(w0 * 1.6, 0.12 + 0.52 * d), sm(0, 1, br)) * sm(-6, 3, s), wf = mix(mix(0.17, 0.036, st), 0.03, br), wb = mix(mix(0.17, 0.115, st), 0.2, br), q = v / (v < 0 ? wf : wb), c = 2 / (Math.exp(q) + Math.exp(-q)); return [h * c * c, br]; }
export function seaAt(s, qx, qz, e, x, z, t, H = SEA.H) { const ph = (phase(s) + W * t + warp(qx, qz)) / (2 * Math.PI), n = Math.floor(ph), u = ph - n, a = crest(n, u, s, qx, qz, e, H), b = crest(n + 1, u - 1, s, qx, qz, e, H), c = crest(n - 1, u + 1, s, qx, qz, e, H), off = sm(160, 700, s);
  const y = a[0] + b[0] + c[0] * 0.5 - 0.2 * H * e * sm(0, 40, s) + (0.35 + 0.65 * off) * sm(10, 60, s) * (0.17 * H * e * Math.sin(x * 0.071 + z * 0.033 - t * 0.81) + 0.1 * H * (0.25 + e) * Math.sin(-x * 0.21 + z * 0.29 - t * 1.87) + 0.05 * (0.3 + e) * Math.sin(x * 0.55 + z * 0.38 - t * 2.56)); return { y, u, br: Math.max(a[1], b[1]), near: b[0] > a[0] ? 1 - u : u }; }

// a square of cells in three sizes, one inside the other: 1 m round you, then 3, then 12, then 48; the rim of each is eased onto the next one's grid, so there is no crack
export const SIZES = [[1, 72], [3, 72], [12, 72], [48, 30]];
export function rings(THREE, sizes = SIZES) {
  const P = [], C = [], I = []; let hole = 0; sizes.forEach(([c, n], li) => { const next = sizes[li + 1] ? sizes[li + 1][0] : c, R = c * n, id = new Map(), at = (i, j) => { const k = i * 4096 + j; let v = id.get(k); if (v === undefined) { v = P.length / 3; id.set(k, v); const x = i * c, z = j * c, e = Math.max(Math.abs(x), Math.abs(z)); P.push(x, 0, z); C.push(next, sizes[li + 1] ? Math.max(0, Math.min(1, (e - R + 4 * next) / (3 * next))) : 0); } return v; };
    for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const mx = Math.max(Math.abs((i + 0.5) * c), Math.abs((j + 0.5) * c)); if (mx < hole) continue; const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); if ((i + j) & 1) I.push(a, d, b, b, d, e); else I.push(a, d, e, a, e, b); } hole = R; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.userData.step = sizes.at(-1)[0]; g.userData.reach = hole; return g; }
export const RING_GLSL = /* glsl */`attribute vec2 aC; vec2 ringXZ(vec3 pos) { return mix(pos.xz, floor(pos.xz / aC.x + 0.5) * aC.x, aC.y); }\n`;

export function createSea(THREE, scene, { WU, normals, foam, seaLevel, shore, demAt, grab, beach = null, land = null, dug = null, Hs = SEA.H }) {
  const F = shore.field({ THREE, demAt, land, dug }), U = { uField: { value: F.tex }, uKinds: { value: F.kinds }, uFC: { value: new THREE.Vector3(1e9, 1e9, F.size) }, uSea: { value: 0 }, uHs: { value: Hs }, uOff: { value: new THREE.Vector2() }, uFoam: { value: foam } };
  const geo = rings(THREE), mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, ior: 1.333, transparent: true, premultipliedAlpha: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  if (foam) { foam.wrapS = foam.wrapT = THREE.RepeatWrapping; foam.anisotropy = 8; }
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, WU, U, { uWN: { value: normals } }, grab.waves.U(WATERS.sea)); openAir(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = min(gl_Position.z, gl_Position.w * 0.999999);'); // (on into the far sea, far.js, however short the view)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWP; varying vec2 vL; uniform vec2 uOff; uniform sampler2D uKinds;\n' + SEA_GLSL + RING_GLSL)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec2 lo = ringXZ(position), xz = lo + modelMatrix[3].xz; vec4 fd = fieldAt(xz); vec4 fo; vec2 gr = vec2(fieldAt(xz + vec2(6.0, 0.0)).b - fieldAt(xz - vec2(6.0, 0.0)).b, fieldAt(xz + vec2(0.0, 6.0)).b - fieldAt(xz - vec2(0.0, 6.0)).b); float gl0 = length(gr); gr = gl0 > 0.01 ? gr / gl0 : vec2(0.0);
        vec2 q = xz - gr * clamp(fd.b, -40.0, 400.0); float y = seaWave(fd.b, q, fd.a, xz, uTime, fo), bed = fd.g;
        vec4 kv = texture2D(uKinds, (xz - uFC.xy) / uFC.z + 0.5); if (fd.r < 22.0 && kv.r > 0.02) { vec3 sw = sSwash(fd.r, q, fd.a, uTime); y = max(y, min(bed, 2.7) + sLumps(xz, bed) + clamp((fd.r + sw.x) * 0.045, 0.014, 0.34)); } else if (kv.g > 0.5 && fd.r < 3.0) y *= smoothstep(-9.0, 3.0, fd.r) * 0.7 + 0.3; // (only sand lets a film run up it; at a rock the sea heaves in place)
        // a crest about to break leans over its own foot
        float lean = fo.w * 0.0 + smoothstep(0.0, 0.5, fo.x) * (1.0 - smoothstep(0.5, 1.0, fo.x)) * exp(-fo.y * 1.6) * max(0.0, y) * 0.5; lo -= gr * lean;
        vec3 transformed = vec3(lo.x, y, lo.y); vL = lo + uOff; vWP = vec3(lo.x + modelMatrix[3].x, uSea + y, lo.y + modelMatrix[3].z);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec2 vL; uniform sampler2D uWN, uFoam, uKinds; uniform float uTime, uWind, uNight, uRain; uniform vec3 uSunDir, uSunCol; float gFoam = 0.0, gFilm = 0.0, gSheet = 0.0, gA = 1.0, gThick = 0.0, gFace = 0.0, gLump = 1.0; vec3 gN = vec3(0.0, 1.0, 0.0); float gLost = 0.0;\n#define WV_N ${grab.waves.n}.0\n` + SEA_GLSL + WAVES_GLSL)
      .replace('#include <color_fragment>', `
        vec2 xz = vWP.xz; vec4 fd = fieldAt(xz), kd = texture2D(uKinds, (xz - uFC.xy) / uFC.z + 0.5); float s = fd.r, sq = fd.b, op = fd.a, bed = fd.g; if (kd.g > 0.5) bed = min(bed, -0.9 - 0.05 * max(s, 0.0)); vec2 gr = vec2(fieldAt(xz + vec2(5.0, 0.0)).b - fieldAt(xz - vec2(5.0, 0.0)).b, fieldAt(xz + vec2(0.0, 5.0)).b - fieldAt(xz - vec2(0.0, 5.0)).b); float gl0 = length(gr); gr = gl0 > 0.01 ? gr / gl0 : vec2(0.0);
        vec2 q = xz - gr * clamp(sq, -40.0, 400.0), al = vec2(-gr.y, gr.x); vec4 fo, f2; float pix = clamp(length(fwidth(vL)), 0.02, 6.0), ds = max(0.3, pix * 0.7), y0 = seaWave(sq, q, op, xz, uTime, fo), y1 = seaWave(sq + ds, q, op, xz + gr * ds, uTime, f2), sl = (y1 - y0) / ds * mix(1.0, 0.22, smoothstep(260.0, 1100.0, length(cameraPosition - vWP))); /* (far off the short waves beat against the picture's own points) */ // the slope across the crest, worked out here so a coarse mesh still shades like a wave
        vec2 lp = vL; float yS = vWP.y - uSea; vec3 sw = vec3(0.0, 0.0, 30.0); /* (further out than the swash there is water all the same: with -30 here a strip 24 to 30 m out was none) */ bool sand = kd.r > 0.35;
        if (s < 24.0) { sw = sSwash(s, q, op, uTime); gSheet = smoothstep(14.0, 4.0, s) * smoothstep(-sw.x - 0.05, -sw.x + 0.25, s); }
        bool under = s > -sw.x; if (kd.g > 0.5 && !sand) { under = true; if (s < -14.0) discard; } if (!under && (!sand || sw.y > 90.0)) discard; if (s < -2.0 && !sand && bed > yS + 0.05) discard;
        gThick = max(0.0, yS - bed); float dist = length(cameraPosition - vWP);
        // small chop: two layers of ripples crossing, running with the water in the swash
        vec2 run = gr * (s < 20.0 ? 0.35 : 0.05) * uTime; vec3 a1 = texture2D(uWN, lp * 0.043 + uTime * vec2(0.013, 0.009)).xyz * 2.0 - 1.0, a1b = texture2D(uWN, mat2(0.8, 0.6, -0.6, 0.8) * lp * 0.0271 - uTime * vec2(0.007, 0.011)).xyz * 2.0 - 1.0, a2 = texture2D(uWN, mat2(0.94, -0.342, 0.342, 0.94) * lp * 0.171 + run * 0.17 - uTime * vec2(0.021, -0.017)).xyz * 2.0 - 1.0, a3 = texture2D(uWN, lp * 0.63 + run * 0.6 + uTime * vec2(0.05, 0.03)).xyz * 2.0 - 1.0;
        float wd = clamp(uWind, 0.35, 1.8); vec4 wv = waves(lp); float wk = mix(1.0, 0.4, gSheet) * smoothstep(-0.02, 0.12, under ? gThick + 0.02 : 0.0); /* the wind's own waves (src/world/waves.js) */ float slick = smoothstep(0.38, 0.66, sN(xz / 61.0 + vec2(uTime * 0.012, 0.0)) * 0.6 + sN(xz / 19.0) * 0.4); wk *= mix(1.0, mix(0.72, 0.30, kd.a), slick) * mix(1.0, 0.62, kd.a); vec2 rp = wv.yz * wk + ripples(xz).yz; gLost = wv.w * wk * wk;
        // foam, by its age
        vec2 dr = lp + vec2(a1.y, -a1.x) * 0.9; vec3 fm = texture2D(uFoam, dr / 7.0 + gr * uTime * 0.004).rgb, fz = texture2D(uFoam, dr.yx / 2.3 + 0.37).rgb; float far = smoothstep(35.0, 220.0, dist);
        float old = fo.x * exp(-fo.y / 4.6), older = fo.z * exp(-(fo.y + ${f(SEA.T)}) / 5.5), net = clamp(max(old * 0.98, older) * (0.75 + 0.5 * sN(q / 11.0 + uTime * 0.02)), 0.0, 1.0), roll = max(fo.w, fo.x * exp(-fo.y * 1.9));
        float cut = 1.0 - net * 0.94, lace = smoothstep(cut - 0.07 - 0.2 * far, cut + 0.07 + 0.2 * far, fm.r) * step(0.02, net), fresh = smoothstep(1.0 - roll * 1.25, 1.12 - roll * 1.05, 0.5 * fm.g + 0.5 * fz.g) * step(0.03, roll);
        float cap = smoothstep(0.86, 0.97, fm.g) * smoothstep(1.1, 1.8, uWind) * smoothstep(80.0, 200.0, s) * smoothstep(0.15, 0.4, yS); // white horses in a blow
        float edge = 0.0; if (s < 24.0) { float rush = smoothstep(0.9 + 0.5 * fz.g, 0.05, sw.z) * step(-sw.x, s + 0.12), veil = smoothstep(0.62, 0.8, fm.r * 0.55 + fz.r * 0.45 + 0.28 * smoothstep(6.0, 0.5, sw.z)) * gSheet * 0.8, left = under ? 0.0 : smoothstep(0.80, 0.9, fz.b) * exp(-sw.y / 6.0) * 0.65; edge = max(rush, max(veil, left)) * smoothstep(0.02, 0.2, op); }
        float rocks = kd.g * smoothstep(9.0, 0.0, s) * op * smoothstep(0.35, 0.75, fm.r * 0.6 + 0.5 * roll + 0.35 * sin(uTime * 0.63 + sN(q / 6.0) * 6.0)); // it never stops working at a rocky foot
        gFoam = clamp(max(max(lace * (0.55 + 0.45 * old), fresh), max(max(edge, rocks), cap)), 0.0, 1.0); gFace = smoothstep(0.25, 0.9, yS) * (1.0 - gFoam) * smoothstep(0.0, 0.16, -sl);
        vec2 fg = (texture2D(uFoam, dr / 7.0 + gr * uTime * 0.004 + vec2(0.004, 0.0)).rg - fm.rg) * vec2(1.0) + (texture2D(uFoam, dr.yx / 2.3 + 0.37 + vec2(0.0, 0.006)).gg - fz.gg) * vec2(0.0, 1.0);
        gN = normalize(vec3(-(gr * sl) - rp * (1.0 - 0.6 * gFoam) + fg * gFoam * 0.9, 1.0).xzy);
        // a heap of bubbles passes light on inside itself: its shaded side is grey, never dark, and it is all lumps
        vec2 lq = lp * 1.7 + gr * uTime * 1.6; float lum = sN(lq) * 0.5 + sN(lq * 2.3 + 4.0) * 0.3 + sN(lq * 5.1) * 0.2; vec2 lg = vec2(sN(lq + vec2(0.25, 0.0)) - sN(lq - vec2(0.25, 0.0)), sN(lq + vec2(0.0, 0.25)) - sN(lq - vec2(0.0, 0.25))); gLump = mix(1.0, 0.62 + 0.62 * lum, roll); gN = normalize(mix(gN, normalize(vec3(-lg.x * roll * 1.6 - gr.x * sl * 0.25, 1.0, -lg.y * roll * 1.6 - gr.y * sl * 0.25)), gFoam * 0.72));
        // the water's own colour: black blue outside, green over the bar, sandy where a wave has stirred it; and how much of the bed it hides
        // The open sea in the main session's own two colours (water.js createOcean); by place then: stirred sand in the surf, La Jolla's clear green over kelp and rock, the bays' olive with eelgrass, a lagoon's brown.
        float still = kd.a, rocky = kd.g, mud = smoothstep(115.0, 8.0, s) * op * (1.0 - still) * (1.0 - 0.75 * rocky); vec3 deep = vec3(0.012, 0.050, 0.070), green = vec3(0.060, 0.170, 0.160), silt = vec3(0.125, 0.140, 0.100), body = mix(deep, green, smoothstep(260.0, 15.0, s) * (0.30 + 0.45 * op) * (1.0 - still));
        body = mix(body, silt, mud * 0.55); float grow = smoothstep(0.42, 0.62, sN(xz / 13.0) * 0.6 + sN(xz / 4.3 + 7.0) * 0.4); body = mix(body, vec3(0.016, 0.062, 0.050), rocky * grow * smoothstep(90.0, 10.0, s) * 0.7); // kelp and dark rock under it
        body = mix(body, mix(vec3(0.013, 0.050, 0.055), mix(vec3(0.058, 0.082, 0.052), vec3(0.020, 0.040, 0.022), grow), smoothstep(-0.2, 1.0, smoothstep(45.0, 2.0, s))), still);
        float cosv = max(0.18, dot(normalize(cameraPosition - vWP), vec3(0.0, 1.0, 0.0))), path = gThick * (1.0 + 0.75 / sqrt(1.0 - (1.0 - cosv * cosv) * 0.5625)); gA = under ? 1.0 - exp(-path * mix(mix(0.55, 0.95, still), 2.1, mud) * smoothstep(-0.02, 0.5, gThick)) : 0.0; /* (cloudy where it breaks: a wave's face is grey-green, only the last film is clear) */
        gFilm = under ? 1.0 : exp(-sw.y / 3.2); float damp = under ? 1.0 : exp(-sw.y / 26.0) * smoothstep(0.0, 0.1, kd.r); // sand the water has left: a mirror, then only dark
        float dark = sand ? 0.52 * damp : 0.0; float a = mix(max(gA, dark * (1.0 - gA)), 1.0, gFoam);
        diffuseColor.rgb = mix(body * gA, vec3(0.80, 0.83, 0.82) * (0.78 + 0.22 * fz.g) * gLump, gFoam); gA = a;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(0.42, mix(0.055, 0.09, smoothstep(40.0, 400.0, dist)), gFilm), 0.72, gFoam); roughnessFactor = min(1.0, roughnessFactor + mix(0.12, 0.05, kd.a * slick) * smoothstep(150.0, 1200.0, dist)); roughnessFactor = mix(roughnessFactor, waveRough(roughnessFactor, gLost), gFilm * (1.0 - gFoam));`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(cameraPosition - vWP); float thru = pow(max(dot(-V, normalize(uSunDir + vec3(0.0, 0.08, 0.0))), 0.0), 3.0); totalEmissiveRadiance += (vec3(0.035, 0.16, 0.12) * gFace * (0.25 + 1.6 * thru) + vec3(0.35, 0.4, 0.38) * gFoam * gLump * (0.10 + 0.22 * thru)) * uSunCol * (1.0 - uNight); } // a wave with the sun behind it is lit from inside`)
      .replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(gA + (1.0 - gA) * (0.02 + 0.98 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0)) * mix(0.35, 1.0, gFilm), 0.0, 1.0);\n#include <opaque_fragment>').replace('#include <premultiplied_alpha_fragment>', '').replace('#include <fog_fragment>', 'gl_FragColor.rgb /= max(gl_FragColor.a, 0.001);\n#include <fog_fragment>\ngl_FragColor.rgb *= gl_FragColor.a;'); // the air lies over what is there, not over what is clear
    mirror(mat, sh, grab, '(1.0 - gFoam) * gFilm'); };
  mat.customProgramCacheKey = () => 'coastsea9';
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.name = 'ocean:near'; mesh.renderOrder = 1; scene.add(mesh);
  const O = { mesh, geo, U, F, active: false, beach, job: null, stale: false, again: false, retry: 0, ready: false }, AN = new THREE.Vector2(1e9, 1e9); // the scans are laid from here, not from the middle of the county: 30 km out a float only holds 4 mm
  const foot = (o, x, z) => { const s = Math.max(-40, Math.min(400, o.q)), q0 = o.q, e = o.e, sd = o.s, b = o.b, sheet = o.sheet; const l = (F.at(x + 6, z) || o).q, r = (F.at(x - 6, z) || o).q, u = (F.at(x, z + 6) || o).q, d = (F.at(x, z - 6) || o).q, gx = l - r, gz = u - d, g = Math.hypot(gx, gz); return { q: q0, s: sd, e, b, sheet, gx: g > 0.01 ? gx / g : 0, gz: g > 0.01 ? gz / g : 0, x: x - (g > 0.01 ? gx / g : 0) * s, z: z - (g > 0.01 ? gz / g : 0) * s }; };
  O.waveAt = (x, z, t) => { const o = F.at(x, z); if (!o) return { y: 0, s: 2000, br: 0, ww: 0, crest: 0 }; const f0 = foot(o, x, z), w = seaAt(f0.q, f0.x, f0.z, f0.e, x, z, t, U.uHs.value); return { y: w.y, s: f0.s, br: w.br, ww: sm(60, 10, f0.s) * f0.e, crest: Math.exp(-w.near * 9), dir: [f0.gx, f0.gz] }; };
  O.heightAt = (x, z, t) => O.active ? seaLevel() + O.waveAt(x, z, t).y : null;
  O.shoreDist = (x, z) => { if (!F.wet) return 2000; const o = F.at(x, z); return o ? o.s : 2000; };
  O.hole = () => O.active ? [mesh.position.x, mesh.position.z, geo.userData.reach - 60, 1] : [0, 0, 0, 0];
  O.update = (cam, t) => { const sea = seaLevel(), p = cam.position; U.uSea.value = sea; O.retry--;
    if (!O.job && O.stale && F.wet && O.retry <= 0) { O.stale = false; O.retry = 30; O.again = true; O.job = F.build(F.cx, F.cz); } // (a tile of the land has come that this was laid out without: the same place again, now by its true heights. Until then the sand lay up to two metres low, what stands in it hung in the air, and the land came up through it with a hard edge)
    if (!O.job && Math.hypot(p.x - F.cx, p.z - F.cz) > 320 && O.retry <= 0) { const cx = Math.round(p.x / F.C) * F.C, cz = Math.round(p.z / F.C) * F.C; O.retry = 30; if (F.any(cx, cz)) { const jump = !F.wet || Math.hypot(cx - F.cx, cz - F.cz) > 900; O.job = F.build(cx, cz); if (jump) { while (!O.job.next().done); O.job = null; O.placed = true; } } else { F.wet = false; F.cx = cx; F.cz = cz; } }
    if (O.job) { const t0 = performance.now(); let r; do r = O.job.next(); while (!r.done && performance.now() - t0 < 1.5); if (r.done) { O.job = null; O.placed = true; } }
    if (O.placed) { O.placed = false; U.uFC.value.set(F.cx, F.cz, F.size); if (O.onField) O.onField(F); O.again = false; }
    O.active = F.wet && p.y - sea < 900; mesh.visible = O.active; if (O.active) { const st = geo.userData.step; mesh.position.set(Math.round(p.x / st) * st, sea, Math.round(p.z / st) * st); if (Math.hypot(p.x - AN.x, p.z - AN.y) > 3000) AN.set(Math.round(p.x / 2048) * 2048, Math.round(p.z / 2048) * 2048); U.uOff.value.set(mesh.position.x - AN.x, mesh.position.z - AN.y); mesh.updateMatrixWorld(); if (beach) beach.update(t, O.waveAt); } };
  return O;
}
