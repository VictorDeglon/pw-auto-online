// Walls with a skin: five scanned finishes and one laid of block, each with its depth. Close by your line of sight goes down into them (parallax occlusion), a ridge shades the hollow beside it from the sun, dirt
// lies in what is low; and over metres the wall is as a plasterer left it: not flat, swept by a trowel, made good here and there, a little dirtier where the rain runs.
//   skin(THREE, m, 'trowel')     gives a wall material of the set kit (its uv in metres / m.userData.tile, src/world/setkit.js) one of SKINS, in place of its flat scan; returns m
//   skin(THREE, m, null)         a coat of paint over any of them (art.js): which one a corner of it lies on is SKIN[name] * 2 more in its colour's red, how worn it is ten times that in its green (coat())
//   PLASTER.ready                a promise: the pictures are there (until then the walls are plain)
// The pictures: tools/world/towns/ringwallskin.py (assets/world/ringwall_*.webp, Poly Haven, CC0).
import { imagePixels } from '../../../pixels.js';
import { shadeSun } from './floors.js';
// metres a repeat, how deep it is drawn (m), slopes times, light and dark times, roughness, how much of the hand's waves, how much dirt it keeps
export const SKINS = { trowel: [2.0, 0.006, 0.55, 0.24, 0.86, 1.0, 0.1], lace: [1.8, 0.009, 1.05, 0.65, 0.92, 0.7, 0.22], sand: [2.0, 0.006, 1.2, 0.95, 0.94, 0.6, 0.26], precast: [2.4, 0.007, 1.25, 1.1, 0.88, 0.3, 0.3], split: [2.032, 0.026, 1.5, 0.75, 0.93, 0.15, 0.34], block: [1.6256, 0.009, 1.15, 0.8, 0.8, 0.25, 0.24] };
const NAMES = Object.keys(SKINS), LAID = NAMES.indexOf('split'), PX = 1024, HAND = 8;
export const coat = (c, name, worn = 0.4) => [c[0] + 2 * NAMES.indexOf(name), c[1] + 2 * Math.round(worn * 10), c[2]];
export const PLASTER = { ready: null, sheets: null, read: null }; // read(file) -> { data, width, height }: where there is no Worker (Node), who reads the pictures
let U = null;
function load(THREE) {
  if (U) return U; const arr = (d, s, n) => { const t = new THREE.DataArrayTexture(d, s, s, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = s > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = s > 1; t.anisotropy = s > 1 ? 8 : 1; t.needsUpdate = true; return t; }, flat = [128, 128, 128, 255];
  U = { uWl: { value: arr(new Uint8Array(NAMES.flatMap(() => flat)), 1, NAMES.length) }, uWh: { value: arr(new Uint8Array([128, 128, 128, 90]), 1, 1) } };
  // (four grey pictures side by side -> the four channels, the lowest row first: v runs up a wall)
  const into = (q, d, at) => { for (let y = 0; y < PX; y++) for (let k = 0; k < 4; k++) { let i = ((PX - 1 - y) * q.width + k * PX) * 4, o = (at + y * PX) * 4 + k; for (let x = 0; x < PX; x++, i += 4, o += 4) d[o] = q.data[i]; } };
  const read = PLASTER.read || (typeof Worker === 'undefined' ? null : imagePixels); PLASTER.ready = !read ? Promise.resolve(false) : (async () => { const d = new Uint8Array(PX * PX * 4 * NAMES.length); for (let i = 0; i < NAMES.length; i++) { into(await read(`assets/world/ringwall_${NAMES[i]}.webp`), d, i * PX * PX); await new Promise(ok => setTimeout(ok, 0)); } const h = new Uint8Array(PX * PX * 4); into(await read('assets/world/ringwall_hand.webp'), h, 0); U.uWl.value = arr(d, PX, NAMES.length); U.uWh.value = arr(h, PX, 1); return true; })().catch(e => { console.warn('[ring] wall skins', e); return false; });
  return U;
}
const PARS = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uWl, uWh; WALLS vec3 wT = vec3(1.0, 0.0, 0.0), wB = vec3(0.0, 1.0, 0.0); vec2 wS = vec2(0.0); float wSun = 1.0, wAo = 1.0, wLow = 0.0;
`;
// what the skin does to the paint. uWk: layer, repeats a metre, depth (m), slopes; uWj: light and dark, roughness, the hand, dirt
const BODY = /* glsl */`{
vec3 nN = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), eE = normalize(vViewPosition), p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition), q2 = cross(p2, nN), q1 = cross(nN, p1); vec2 u1 = dFdx(vM), u2 = dFdy(vM);
wT = q2 * u1.x + q1 * u2.x; wB = q2 * u1.y + q1 * u2.y; float sc = inversesqrt(max(max(dot(wT, wT), dot(wB, wB)), 1e-20)); wT *= sc; wB *= sc; vec3 e = vec3(dot(eE, wT), dot(eE, wB), max(0.3, dot(eE, nN))); /* (seen along the wall it would smear into bark) */
float far = length(vViewPosition), amt = 1.0 - smoothstep(8.0, 14.0, far), pick = uWk.x > ${LAID - 1}.5 ? 0.0 : wWave(vM * 0.85 + 11.0) /* (blocks lie in courses: one cut of them) */, k = uWk.y, k2 = k * 0.91; bool two = pick > 0.5; // two cuts of the scan, the second turned upside down, change places in slow waves: no wall repeats (a quarter turn crossed the trowel's strokes with upright ones, and the wall looked scratched)
vec2 a0 = vM * k, a1 = -vM * k2 + 0.37, dx0 = u1 * k, dy0 = u2 * k, dx1 = -u1 * k2, dy1 = -u2 * k2, at = two ? a1 : a0, dx = two ? dx1 : dx0, dy = two ? dy1 : dy0; float hit = 1.0, D = uWk.z;
if (amt > 0.01) { float n = mix(16.0, 6.0, e.z), s = 1.0 / n, y = 1.0, was = 0.0, h = textureGrad(uWl, vec3(at, uWk.x), dx, dy).a; vec2 go = -e.xy / e.z * D * amt * s; go = two ? -go * k2 : go * k;
  for (int i = 0; i < 16; i++) { if (y <= h) break; was = y - h; y -= s; at += go; h = textureGrad(uWl, vec3(at, uWk.x), dx, dy).a; } float bk = clamp((h - y) / max(1e-4, h - y + was), 0.0, 1.0); if (y < 1.0) at -= go * bk; }
vec4 t = textureGrad(uWl, vec3(at, uWk.x), dx, dy); vec2 sl = (t.rg * 2.0 - 1.0) * (two ? -1.0 : 1.0);
#if NUM_DIR_LIGHTS > 0
if (amt > 0.01) { vec3 L = directionalLights[0].direction, l = vec3(dot(L, wT), dot(L, wB), dot(L, nN)); if (l.z > 0.02) { vec2 g = l.xy / max(l.z, 0.14) * D; g = two ? -g * k2 : g * k; float sh = 0.0; for (int i = 1; i <= 5; i++) { float r = float(i) / 5.0 * (1.0 - t.a), hh = textureGrad(uWl, vec3(at + g * r, uWk.x), dx, dy).a; sh = max(sh, (hh - t.a - r) * 4.0 / (0.4 + 2.0 * r)); } wSun = 1.0 - clamp(sh, 0.0, 1.0) * amt; } }
#endif
float w = smoothstep(0.42, 0.58, pick), mx = two ? 1.0 - w : w; if (mx > 0.004) { vec4 o = textureGrad(uWl, vec3(two ? a0 : a1, uWk.x), two ? dx0 : dx1, two ? dy0 : dy1); vec2 so = (o.rg * 2.0 - 1.0) * (two ? 1.0 : -1.0); t = mix(t, o, mx); sl = mix(sl, so, mx); }
vec4 hd = texture(uWh, vec3(vM / ${HAND.toFixed(1)}, 0.0)); vec2 hs = (hd.gb - 0.5) * 0.25; wS = sl * uWk.w - hs * uWj.z * 1.4; wLow = 1.0 - t.a;
float dirt = smoothstep(0.42, 0.86, hd.a), foot = exp(-vE.z * 1.6) * step(0.4, vE.w), lit = 1.0 + (t.b * 2.0 - 1.0) * 1.7 * uWj.x; diffuseColor.rgb *= clamp(lit, 0.6, 1.5) * (1.0 + (hd.r - 0.5) * (0.35 + 0.65 * uWj.z));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.60, 0.50, 0.39), clamp(uWj.w * wLow * (0.42 + 0.9 * dirt + 0.7 * foot), 0.0, 0.9)); // what blows about stays in the hollows
wAo = 1.0 - 0.36 * wLow * wLow * (0.35 + 0.65 * amt); }
`;
// paint on it: thin on the ridges, never got to the bottom of a joint, gone in flakes where the wall moves or a ball has hit it, chalky toward the top, and the wall's own light and dark show through
const COAT = /* glsl */`{ vec3 pC = vec3(vColor.r - 2.0 * uWk.x, vColor.g - 2.0 * wCoat, vColor.b); float pW = wCoat * 0.1, pF = wFlake(vM * 1.3 + 3.3, 0.37), pB = wFlake(vM + 8.0, 2.9), pS = wFlake(vM.yx * 1.1 + 1.7, 0.11), pL = dot(pC, vec3(0.2126, 0.7152, 0.0722));
  pC = mix(pC, pC * 0.66 + pL * 0.34 + 0.02, clamp(0.25 + 0.6 * pW * pB + 0.1 * step(0.4, vE.w) * clamp(vE.z / 5.0, 0.0, 1.0), 0.0, 1.0)); diffuseColor.rgb *= pC * (0.94 + 0.12 * pB);
  float pD = smoothstep(0.55, 0.9, wLow + 0.3 * (pS - 0.5)) * (0.35 + 0.65 * pW), pG = smoothstep(0.95 - 0.42 * pW, 1.02 - 0.36 * pW, 0.62 * pF + 0.38 * pB + 0.16 * (pS - 0.5)), pR = (1.0 - wLow) * smoothstep(0.62, 0.9, pF * 0.5 + pS * 0.5) * pW; diffuseColor.a *= 0.965 * (1.0 - 0.8 * pD) * (1.0 - 0.92 * pG) * (1.0 - 0.45 * pR); }`;
export function skin(THREE, m, name) {
  const K = q => new THREE.Vector4(NAMES.indexOf(q), 1 / SKINS[q][0], SKINS[q][1], SKINS[q][2]), J = q => new THREE.Vector4(...SKINS[q].slice(3)), S = load(THREE), was = m.onBeforeCompile, key = m.customProgramCacheKey, uWk = { value: name ? K(name) : NAMES.map(K) }, uWj = { value: name ? J(name) : NAMES.map(J) }; m.map = m.normalMap = m.roughnessMap = m.bumpMap = null; m.roughness = 1; m.userData = { ...m.userData, wall: name || 'block' };
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, name ? { uWl: S.uWl, uWh: S.uWh, uWk, uWj } : { uWl: S.uWl, uWh: S.uWh, uWkA: uWk, uWjA: uWj }); let f = sh.fragmentShader; if (!f.includes('uniform sampler2D uWear')) return; const a = f.indexOf('#ifdef USE_MAP\n vec4 mTex'), b = f.indexOf('#endif', a); if (a > 0) f = f.slice(0, a) + '#include <map_fragment>' + f.slice(b + 6);
    f = f.replace('wUnder(uWr.x, sDeep, sF)', 'mix(diffuseColor.rgb * vec3(0.84, 0.81, 0.76), wUnder(uWr.x, sDeep, sF) * vec3(1.0, 0.9, 0.76), 0.3)').replace('- (0.0012 + 0.0025 * sDeep) * sChip;', '- (0.0005 + 0.0009 * sDeep) * sChip;'); /* a chip shows the coat under the paint, much the same mud: grey and as deep as the kit has them, they glittered blue in the shade */
    f = f.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>' + PARS.replace('WALLS', name ? 'uniform vec4 uWk, uWj;' : `uniform vec4 uWkA[${NAMES.length}], uWjA[${NAMES.length}]; vec4 uWk, uWj; float wCoat = 0.0;`)).replace('#include <map_fragment>', name ? BODY : '{ int wl = int(floor(vColor.r * 0.5 + 0.02)); uWk = uWkA[wl]; uWj = uWjA[wl]; wCoat = floor(vColor.g * 0.5 + 0.02); }\n' + BODY).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(uWj.y + 0.1 * wLow, 0.0, 1.0);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (wT * wS.x + wB * wS.y) * (1.0 - 0.6 * sChip));')
      .replace('#include <lights_fragment_begin>', shadeSun(THREE.ShaderChunk.lights_fragment_begin, 'wSun')).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= wAo; reflectedLight.indirectSpecular *= wAo; reflectedLight.directDiffuse *= 0.6 + 0.4 * wAo;'); if (!name) f = f.replace('#include <color_fragment>', COAT); sh.fragmentShader = f; };
  m.customProgramCacheKey = () => key.call(m) + (name ? '-skin' : '-coat'); return m;
}
