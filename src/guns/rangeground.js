// The ground of the outdoor range (src/guns/range.js): pushed-up earth, trodden earth, wheel tracks, and what grows along the edges nobody treads.
//   const W = airUniforms(THREE)                      the wind and the wet, copied from the game's own once a frame (src/guns/rangelife.js)
//   earthMaterial(THREE, T, W, { rot, fine, patch })  T: the scanned sets (src/world/surfaces.js). patch: laid over the game's ground, its edge torn, not cut
//     attributes: aG = [shot at, grown over, trodden, how much of it there is (patch)], aS = [metres along the slope, metres above its foot]
//   drape(THREE, grid, height, mat)                   a patch over the ground     grassMeshes(THREE, lots, W, Q)   dry oats, mustard and thatch, moved by the wind
// Earth is not a picture stretched over a hill: it's laid on from three sides by the metre, so a steep face has the same grain as a flat one, stones stand up out of it
// (one step of relief), rain has cut rills down it, and where rounds go in it's bald, pale and full of pits. Wet, the pits and ruts fill first.
import { GUST_GLSL } from '../nature/vegetation.js';
export const airUniforms = THREE => ({ uTime: { value: 0 }, uWind: { value: 0.4 }, uWindDir: { value: new THREE.Vector2(0.92, 0.39) }, uGust: { value: 0.5 }, uAir: { value: 1.5 }, uWet: { value: 0 }, uRain: { value: 0 } }); // uAir: metres a second
// the same gust the trees and the grass answer to, worked out here for what is moved by hand
export function gustAt(W, x, z) { const D = W.uWindDir.value, t = W.uTime.value, a = (x * D.x + z * D.y) * 0.021, b = (-x * D.y + z * D.x) * 0.009; return 0.5 + 0.32 * Math.sin(a - t * 1.15 + Math.sin(b) * 1.4) + 0.18 * Math.sin(a * 2.7 - t * 1.9 + b * 3); }

const NOISE = /* glsl */`
float eh(vec2 p) { uvec2 u = uvec2(ivec2(floor(p + 0.5))) * uvec2(1597334677u, 3812015801u); return float(((u.x ^ u.y) * 1597334677u) >> 8) / 16777216.0; }
float en(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(eh(i), eh(i + vec2(1.0, 0.0)), f.x), mix(eh(i + vec2(0.0, 1.0)), eh(i + vec2(1.0, 1.0)), f.x), f.y); }
float ef(vec2 p) { return en(p) * 0.55 + en(p * 2.3 + 3.1) * 0.28 + en(p * 5.1 + 7.7) * 0.17; }
`;
const EARTH = NOISE + /* glsl */`
uniform sampler2D eA, eAn, eAr, eB, eBn; uniform float uWet, uRain, uTime; uniform vec2 uRot;
varying vec4 vG; varying vec2 vS; varying vec3 vEp, vEn, vEv;
float eH = 0.0, eQ = 0.0, eR = 1.0, eSt = 0.0, eM = 0.0; vec3 eO = vec3(0.0), eGn = vec3(0.0, 0.0, 1.0);
vec3 eW3(vec3 n) { vec3 w = abs(n); w = w * w * w * w; w /= w.x + w.y + w.z; w = max(w - 0.04, 0.0); return w / (w.x + w.y + w.z); }
vec4 eT(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 w, float k) { vec4 s = vec4(0.0); if (w.y > 0.0) s += w.y * textureGrad(t, p.xz * k, dx.xz * k, dy.xz * k); if (w.x > 0.0) s += w.x * textureGrad(t, p.zy * k, dx.zy * k, dy.zy * k); if (w.z > 0.0) s += w.z * textureGrad(t, p.xy * k, dx.xy * k, dy.xy * k); return s; }
vec3 eTn(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 w, float k) { vec3 o = vec3(0.0); vec2 q; if (w.y > 0.0) { q = textureGrad(t, p.xz * k, dx.xz * k, dy.xz * k).xy * 2.0 - 1.0; o += w.y * vec3(q.x, 0.0, q.y); } if (w.x > 0.0) { q = textureGrad(t, p.zy * k, dx.zy * k, dy.zy * k).xy * 2.0 - 1.0; o += w.x * vec3(0.0, q.y, q.x); } if (w.z > 0.0) { q = textureGrad(t, p.xy * k, dx.xy * k, dy.xy * k).xy * 2.0 - 1.0; o += w.z * vec3(q.x, q.y, 0.0); } return o; }
// pits: each a bowl with the earth it threw up lying round it
float ePit(vec2 p) { vec2 i = floor(p), f = fract(p); float h = 0.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)), c = i + g; float r = mix(0.16, 0.46, eh(c + 3.3)), q = length(g + 0.2 + 0.6 * vec2(eh(c), eh(c + 7.7)) - f) / r; if (q < 1.6) h += r * (min(q * q - 1.0, 0.0) + 0.3 * exp(-pow((q - 1.06) / 0.17, 2.0))); } return h; }
// drops landing in a puddle: rings that open and die
vec2 eRing(vec2 p) { vec2 g = vec2(0.0); for (int i = 0; i < 2; i++) { vec2 q = p * (6.0 + 3.7 * float(i)) + 5.3 * float(i), c = floor(q), f = fract(q) - 0.5; float h = eh(c), t = uTime * 1.3 + h * 7.0, a = fract(t), n = floor(t); vec2 o = f - (vec2(eh(c + n + 1.3), eh(c + n + 2.7)) - 0.5) * 0.5; float d = length(o), w = (d - a * 0.42) * 34.0; g += step(eh(c + n), uRain) * o / max(d, 1e-3) * sin(w) * exp(-w * w * 0.09) * (1.0 - a); } return g; }
`;
const EARTH_COL = /* glsl */`
{ vec3 n0 = normalize(vEn), w = eW3(n0), p = vEp, dx = dFdx(vEp), dy = dFdy(vEp); float far = length(vViewPosition), close = 1.0 - smoothstep(26.0, 70.0, far), steep = 1.0 - smoothstep(0.86, 0.985, n0.y); eSt = steep;
#ifdef EARTH_FINE
  if (far < 24.0 && steep < 0.98) { vec3 v = normalize(vEv); float d = max(dot(v, n0), 0.35), h = eT(eB, p, dx, dy, w, 0.62).g; p -= (v - n0 * dot(v, n0)) / d * (h - 0.35) * 0.05 * (1.0 - vG.z * 0.7) * (1.0 - smoothstep(12.0, 24.0, far)) * (1.0 - steep); } // (not on a bank: you look along it, and the stones tore into steps)
#endif
  vec3 a = eT(eA, p, dx, dy, w, 0.42).rgb, b = eT(eB, p, dx, dy, w, 0.62).rgb, am = max(textureLod(eA, vec2(0.5), 9.0).rgb, 0.03), bm = max(textureLod(eB, vec2(0.5), 9.0).rgb, 0.03); vec4 arm = eT(eAr, p, dx, dy, w, 0.42);
  float big = ef(vEp.xz * 0.31 + vEp.y * 0.2), run = 0.0; // stones lie in drifts, and gather where water has run
  if (steep > 0.02) { float u = vS.x * 1.55 + 0.7 * en(vec2(vS.x * 0.7, vS.y * 0.9)); run = (1.0 - smoothstep(0.0, 0.2, abs(en(vec2(u, vS.y * 0.33 + 4.0)) - 0.5))) * steep * smoothstep(0.05, 0.5, vS.y) * (1.0 - 0.7 * vG.x); }
  float k = smoothstep(0.42, 0.66, big + 0.5 * (b.g / bm.g - 1.0) * 0.4 + run * 0.35 - vG.z * 0.22); vec3 t = mix(clamp(a / am, 0.3, 2.2), clamp(b / bm, 0.25, 2.4), k), c = vColor.rgb * t * (0.8 + 0.42 * big) * mix(1.0, arm.r, 0.75);
  float g = smoothstep(0.35, 0.75, vG.y + (ef(vEp.xz * 1.9 + 11.0) - 0.5) * 0.7); c = mix(c, vec3(0.25, 0.192, 0.098) * (0.4 + 0.75 * t) * (0.7 + 0.6 * en(vEp.xz * 7.0)), g * (0.5 + 0.35 * en(vEp.xz * 2.7 + 5.0))); // last year's grass, lying flat
  if (vG.x > 0.03 && close > 0.0) { float s = vG.x * close; eH += (ePit(vS * 6.5) * 0.11 + ePit(vS * 2.6 + 9.0) * 0.17) * s; }
  c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.2, 1.02, 0.8) * 1.12 + 0.01, vG.x * (0.45 + 0.4 * en(vS * 1.7))); c *= clamp(1.0 + eH * 7.5, 0.42, 1.14); // where they go in: fresh, pale, and dark down the holes
  eH -= run * 0.045 * close; c *= 1.0 - 0.3 * run; eH += (k * (b.g / bm.g - 1.0) * 0.012 + (en(vEp.xz * 11.0) - 0.5) * 0.004) * (1.0 - vG.z * 0.6) * close;
  c = mix(c, c * 1.1 + 0.008, vG.z * 0.6); if (uWet > 0.01) { vec2 pw = vEp.xz * 0.5 + vec2(en(vEp.xz * 1.1 + 2.0), en(vEp.zx * 1.1 + 8.0)) * 0.5; float low = vG.z * vG.z * 0.36 + clamp(-eH * 9.0, 0.0, 0.4), flood = uWet * 0.6 - 0.84 + low + 1.05 * (0.5 - ef(pw + 5.0)) + 0.05 * (a.g / am.g - 1.0), flat1 = smoothstep(0.965, 0.992, n0.y); eQ = smoothstep(0.0, 0.05, flood) * flat1; eM = smoothstep(-0.2, 0.0, flood) * flat1 * smoothstep(0.1, 0.5, uWet); c *= mix(mix(1.0, 0.52, uWet) * (1.0 - 0.3 * eM), 0.28, eQ); } // wet earth is half as light; water stands in the ruts, the pits and the low spots, not everywhere, with dark mud round it (eM)
  eR = mix(mix(0.97, 0.78, vG.z), arm.g, 0.4); eR = mix(eR, 0.62, uWet * 0.6); eR = mix(eR, 0.42, eM * 0.7); eR = mix(eR, 0.035, eQ);
  eO = mix(eTn(eAn, p, dx, dy, w, 0.42), eTn(eBn, p, dx, dy, w, 0.62), k) * (0.95 - 0.45 * vG.z) * (1.0 - eQ); diffuseColor.rgb = c;
#ifdef EARTH_PATCH
  float al = smoothstep(0.34, 0.6, vG.w + (ef(vEp.xz * 1.7) - 0.5) * 0.8 * (1.0 - vG.w * 0.5)); if (al < 0.01) discard; diffuseColor.a = al;
#endif
}
`;
const EARTH_NRM = /* glsl */`#include <normal_fragment_maps>
eGn = nonPerturbedNormal;
{ vec2 rg = eQ > 0.01 && uRain > 0.02 ? eRing(vEp.xz) * 0.3 * eQ : vec2(0.0); vec3 l = eO + vec3(rg.x, 0.0, rg.y); l = vec3(uRot.x * l.x + uRot.y * l.z, l.y, -uRot.y * l.x + uRot.x * l.z); normal = normalize(normal + (viewMatrix * vec4(l, 0.0)).xyz);
  vec3 x = dFdx(-vViewPosition), y = dFdy(-vViewPosition), c1 = cross(y, normal), c2 = cross(normal, x); float d = dot(x, c1) * faceDirection, h = eH * (1.0 - eQ); normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * c1 + dFdy(h) * c2)); }
`;
// a bank the sun only just skims: every clod stands in the next one's shade, so the light goes out across it evenly, not stone by stone
const EARTH_SUN = /* glsl */`#include <lights_physical_pars_fragment>
void eDirect(const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) { IncidentLight l = light; l.color *= mix(1.0, smoothstep(0.0, 0.34, dot(eGn, l.direction)), eSt); RE_Direct_Physical(l, p, n, v, cn, m, r); }
#undef RE_Direct
#define RE_Direct eDirect
`;
export function earthMaterial(THREE, T, W, { rot = 0, fine = true, patch = false } = {}) {
  const one = (...c) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.needsUpdate = true; return t; }, A = T.trail || {}, B = T.gravel || {}, flat = one(128, 128, 255), grey = one(128, 128, 128);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: patch, depthWrite: !patch, polygonOffset: patch, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }); m.userData.patina = { style: 'none' }; m.name = 'range:earth'; if (fine) m.defines.EARTH_FINE = 1; if (patch) m.defines.EARTH_PATCH = 1;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { eA: { value: A.c || grey }, eAn: { value: A.n || flat }, eAr: { value: A.arm || one(255, 230, 0) }, eB: { value: B.c || grey }, eBn: { value: B.n || flat }, uWet: W.uWet, uRain: W.uRain, uTime: W.uTime, uRot: { value: new THREE.Vector2(Math.cos(rot), Math.sin(rot)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; attribute vec2 aS; varying vec4 vG; varying vec2 vS; varying vec3 vEp, vEn, vEv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG; vS = aS; vEp = position; vEn = normal; vEv = transpose(mat3(modelMatrix)) * (cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + EARTH).replace('#include <color_fragment>', EARTH_COL).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = eR;').replace('#include <normal_fragment_maps>', EARTH_NRM).replace('#include <lights_physical_pars_fragment>', EARTH_SUN); };
  m.customProgramCacheKey = () => 'range-earth-6' + (fine ? 'f' : '') + (patch ? 'p' : ''); return m;
}

// a patch laid over the ground: rows of points, each [x, z, trodden, how much], joined up; a little above it, and drawn a little toward you. A part can lie on something of its own (rows.on(x, z))
export function drape(THREE, parts, ground, mat, tone = [0.345, 0.262, 0.17]) {
  const P = [], C = [], G = [], S = [], I = [], N = []; for (const rows of parts) { const n = rows[0].length, o = P.length / 3, height = rows.on || ground; for (const r of rows) for (const [x, z, t, a, g = 0, k = 1] of r) { const e = 0.3; P.push(x, height(x, z) + 0.022, z); C.push(tone[0] * k, tone[1] * k, tone[2] * k); G.push(0, g, t, a); S.push(x, 0); const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz); N.push(nx / l, 2 * e / l, nz / l); }
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) { const a = o + j * n + i, b = a + 1, c = a + n, d = c + 1, ux = P[b * 3] - P[a * 3], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vz = P[c * 3 + 2] - P[a * 3 + 2]; if (Math.max(G[a * 4 + 3], G[b * 4 + 3], G[c * 4 + 3], G[d * 4 + 3]) < 0.02) continue; if (uz * vx - ux * vz > 0) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('aG', G, 4); f('aS', S, 2); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; return m;
}

// ---------------------------------------------------------------- what grows there. A tuft is a dozen blades, each its own height and lean; where it stands it answers the wind at its foot
const KINDS = { // blades, height, how far they lean out, width at the foot, colours at the foot and the tip, a head of seed
  oats: { n: 11, h: [0.34, 0.72], lean: 0.34, w: 0.0052, foot: [0.2, 0.17, 0.08], tip: [0.62, 0.5, 0.27], head: 0.055, r: 0.05 },
  thatch: { n: 13, h: [0.09, 0.24], lean: 0.75, w: 0.005, foot: [0.19, 0.18, 0.075], tip: [0.5, 0.42, 0.21], head: 0, r: 0.09 },
  mustard: { n: 5, h: [0.55, 1.05], lean: 0.26, w: 0.0065, foot: [0.2, 0.13, 0.07], tip: [0.42, 0.29, 0.16], head: 0.02, r: 0.035, twigs: 5 },
};
function tuft(THREE, K, seed, light = false) { // light: what you see of one from ten metres: half the blades, twice as wide, one bend, a seed head apiece
  let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647, P = [], N = [], C = [], A = [], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const strip = (pts, w0, w1, c0, c1, ph, top) => { for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, a = r() * 0.6, sx = -dz / l * Math.cos(a) + dx / l * Math.sin(a), sz = dx / l * Math.cos(a) + dz / l * Math.sin(a), W = t => w0 + (w1 - w0) * t, put = (o, k, t) => { P.push(o[0] + sx * W(t) * k, o[1], o[2] + sz * W(t) * k); const nx = dx / l * 0.45 + sx * k * 0.5, nz = dz / l * 0.45 + sz * k * 0.5, m = Math.hypot(nx, 1, nz); N.push(nx / m, 1 / m, nz / m); C.push(...mix(c0, c1, t)); A.push(Math.max(0, o[1]), ph, top ? 1 : 0); };
    put(p, -1, t0); put(p, 1, t0); put(q, 1, t1); if (W(t1) > 1e-4) { put(p, -1, t0); put(q, 1, t1); put(q, -1, t1); } } };
  const n = light ? Math.max(4, Math.round(K.n * 0.5)) : K.n, wd = light ? K.w * 1.75 : K.w; for (let i = 0; i < n; i++) { const a = (i + r()) / n * 6.283, H = K.h[0] + (K.h[1] - K.h[0]) * r(), L = K.lean * H * (0.35 + r()), x = Math.cos(a) * K.r * r(), z = Math.sin(a) * K.r * r(), at = t => [x + Math.cos(a) * L * t * t, H * (t - 0.22 * K.lean * t * t), z + Math.sin(a) * L * t * t], v = 0.75 + 0.5 * r(), foot = K.foot.map(c => c * v), tip = K.tip.map(c => c * v), ph = r();
    if (light) { strip([0, 0.55, 1].map(at), wd, 0, foot, tip, ph); if (K.head && !K.twigs) { const p = at(0.86), b = a + (r() - 0.5) * 3, d = K.head * 1.5; strip([[p[0], p[1] + d * 0.25, p[2]], [p[0] + Math.cos(b) * d * 0.55, p[1] - d * 0.6, p[2] + Math.sin(b) * d * 0.55]], 0.0095, 0, tip, tip.map(c => c * 1.18), ph, 1); } if (K.twigs) for (let k = 0; k < 3; k++) { const p = at(0.5 + 0.18 * k), b = a + k * 2.4, d = H * 0.3 * (0.65 - 0.18 * k + 0.2); strip([p, [p[0] + Math.cos(b) * d, p[1] + d * 1.3, p[2] + Math.sin(b) * d]], wd * 0.55, 0, tip, tip, ph, 1); } continue; }
    strip([0, 0.36, 0.7, 1].map(at), K.w, K.head ? K.w * 0.35 : 0, foot, tip, ph); if (K.head && !K.twigs) for (let k = 0; k < 3; k++) { const t = 0.8 + k * 0.095, p = at(t), b = a + (r() - 0.5) * 3, d = K.head * (0.7 + r() * 0.5); strip([p, [p[0] + Math.cos(b) * d * 0.55, p[1] - d * 0.7, p[2] + Math.sin(b) * d * 0.55]], 0.0036, 0.0006, tip, tip.map(c => c * 1.18), ph, 1); } // the seed hangs off the top on threads
    if (K.twigs) for (let k = 0; k < K.twigs; k++) { const t = 0.42 + 0.55 * k / K.twigs, p = at(t), b = a + k * 2.4, d = H * 0.3 * (1.15 - t); strip([p, [p[0] + Math.cos(b) * d, p[1] + d * 1.3, p[2] + Math.sin(b) * d]], K.w * 0.5, K.w * 0.22, tip, tip, ph, 1); } }
  const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('aW', A, 3); return g;
}
function grassMaterial(THREE, W) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }); m.userData.patina = false; m.name = 'range:grass';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: W.uTime, uWind: W.uWind, uGust: W.uGust, uWindDir: W.uWindDir, uWet: W.uWet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW; uniform float uTime, uWind, uGust;' + GUST_GLSL).replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
{ mat4 gM = modelMatrix * instanceMatrix; vec2 r = gM[3].xz; float s2 = dot(gM[0].xyz, gM[0].xyz), g = windGust(r), blow = uWind * (0.3 + 1.2 * uGust * g), h = aW.x, ph = aW.y * 6.283 + dot(r, vec2(3.1, 1.7)); // a stalk leans with the gust and shivers in it
  vec3 o = vec3(uWindDir.x, 0.0, uWindDir.y) * h * h * (0.55 * blow + 0.35 * blow * sin(uTime * (3.1 + aW.y * 1.7) + ph)) + vec3(-uWindDir.y, 0.0, uWindDir.x) * h * 0.09 * blow * sin(uTime * 6.7 + ph * 1.7); o.y -= dot(o.xz, o.xz) / max(h, 0.08) * 0.4; o += aW.z * 0.006 * blow * vec3(sin(uTime * 13.0 + ph * 3.0), cos(uTime * 11.0 + ph * 5.0), sin(uTime * 9.0 + ph));
  transformed += (transpose(mat3(gM)) * o) / s2; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.35 * uWet;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  { float b = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * b * 0.22; } // a dry blade glows with the sun behind it
#endif`); };
  m.customProgramCacheKey = () => 'range-grass-1'; return m;
}
// lots: [[{ kind, x, y, z, s, turn }]...]. Two shapes of each kind: whole tufts within a dozen metres of you, light ones past that, thinner on the ground the further off, none where a stalk is less than a pixel.
//   -> { meshes, update(x, z), tris() }      x, z: where you are, in the lots' own metres; the lists are filled anew when you have gone a metre and a half. They are drawn in four strips down the range, so what's behind you isn't
const NEAR = { oats: 11, thatch: 7, mustard: 14 }, FAR = { oats: 105, thatch: 46, mustard: 150 };
export function grassMeshes(THREE, lots, W, Q, seed = 7) {
  const mat = grassMaterial(THREE, W), geo = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), F = [], meshes = [], was = [1e9, 1e9], strips = [[], [], [], []]; let i = seed; for (const lot of lots) for (const a of lot) strips[a.z < -2 ? 0 : a.z < 24 ? 1 : a.z < 66 ? 2 : 3].push(a);
  for (const lot of strips) for (const k in KINDS) { const L = lot.filter(a => a.kind === k), n = L.length; if (!n) continue; let g = geo.get(k); if (!g) geo.set(k, g = [tuft(THREE, KINDS[k], (i += 977)), tuft(THREE, KINDS[k], i + 31, true)]);
    const X = new Float32Array(n * 16), C = new Float32Array(n * 3), r = new Float32Array(n), at = new Float32Array(n * 3); L.forEach((a, j) => { q.setFromEuler(e.set((a.tx || 0), a.turn, (a.tz || 0))); M.compose(p.set(a.x, a.y, a.z), q, s.set(a.s, a.s * (a.h || 1), a.s)).toArray(X, j * 16); const v = a.v ?? 1; c.setRGB(v, v * (a.green ? 1.12 : 1), v * (a.green ? 0.8 : 1)).toArray(C, j * 3); at.set([a.x, a.y, a.z], j * 3); r[j] = (j * 0.61803) % 1; });
    const m = g.map((G, j) => { const o = new THREE.InstancedMesh(G, mat, n); o.name = 'range:' + k + (j ? ' far' : ''); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor.setUsage(THREE.DynamicDrawUsage); o.receiveShadow = true; o.castShadow = Q > 1.1 && !j && k !== 'thatch'; o.count = 0; o.visible = false; o.boundingSphere = new THREE.Sphere(); meshes.push(o); return o; }); F.push({ k, n, X, C, r, at, m }); }
  const box = [0, 1].map(() => [new THREE.Vector3(), new THREE.Vector3()]);
  return { meshes, tris: () => meshes.reduce((n, m) => n + m.count * m.geometry.attributes.position.count / 3, 0), update(x, z) { if (Math.hypot(x - was[0], z - was[1]) < 1.5) return; was[0] = x; was[1] = z;
    for (const { k, n, X, C, r, at, m } of F) { const near = NEAR[k] * (Q > 0.7 ? 1 : 0.6), end = FAR[k], N = [0, 0]; for (const b of box) { b[0].setScalar(1e9); b[1].setScalar(-1e9); }
      for (let j = 0; j < n; j++) { const a = at[j * 3], b = at[j * 3 + 2], d = Math.hypot(a - x, b - z); if (d > end || d > near && r[j] > 1.12 - 0.85 * (d - near) / (end - near)) continue; const l = d < near * (0.85 + 0.3 * r[j]) ? 0 : 1, o = N[l]++, A = m[l].instanceMatrix.array, B = m[l].instanceColor.array; for (let i = 0; i < 16; i++) A[o * 16 + i] = X[j * 16 + i]; for (let i = 0; i < 3; i++) B[o * 3 + i] = C[j * 3 + i]; p.set(a, at[j * 3 + 1], b); box[l][0].min(p); box[l][1].max(p); }
      m.forEach((o, l) => { o.count = N[l]; o.visible = N[l] > 0; if (!N[l]) return; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; const S = o.boundingSphere; S.center.addVectors(...box[l]).multiplyScalar(0.5); S.radius = box[l][0].distanceTo(box[l][1]) / 2 + 1.5; }); } } };
}
