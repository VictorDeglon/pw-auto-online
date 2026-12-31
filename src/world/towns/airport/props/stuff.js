// What the airport's things look like: one material for all of them (twenty-two small scans in two texture arrays, a sheet of prints, a sheet of photographed things), lit as a hall is: soft from the ceiling, dark where things meet, its lamps and windows seen in whatever shines.
//   const S = sheets(THREE)      loads the pictures once, on the first call      stuff(THREE, inside) -> the material      clearStuff(THREE, inside) -> the glass
// aC: the colour as you see it, and how open the spot is (baked: tools/world/airport/models/bake.mjs); aM: which material (+128: takes the copy's own colour), metal and worn edge, own light, roughness
import { MATS, TILE } from './shape.js';
const S = 512, W = 5, N = MATS.length, BUMP = [0, 0.8, 0.8, 0.7, 0.5, 1, 1.5, 1.3, 1.5, 0.9, 0.8, 0.35, 1, 1.4, 1.5, 1.2, 1.4, 1.5, 0.35, 0.8, 1.4, 1]; let TX = null;
export const PW = 2048, PH = 3072; // the prints' sheet, in the points its places are given in
export function sheets(THREE) { if (TX) return TX; const blank = (n, v, srgb) => { const d = new Uint8Array(n * 4).fill(v), t = n > 1 ? new THREE.DataArrayTexture(d, 1, 1, n) : new THREE.DataTexture(d, 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  TX = { uMA: { value: blank(N, 170, true) }, uMN: { value: blank(N, 128) }, uPr: { value: blank(1, 150, true) }, uSc: { value: blank(1, 150, true) }, uSn: { value: blank(1, 128) }, uFill: { value: 0.34 }, uDay: { value: 1 } };
  const file = n => 'assets/towns/airport/' + n, bit = async n => createImageBitmap(await (await fetch(file(n))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), rest = () => new Promise(r => setTimeout(r, 0)), tiles = async (q, fn) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < N; i++) { g.drawImage(q, i % W * S, Math.floor(i / W) * S, S, S, 0, 0, S, S); fn(i * S * S, g.getImageData(0, 0, S, S).data); if (i % 2) await rest(); } };
  const swap = (k, t) => { t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.onUpdate = () => { if (t.isDataArrayTexture) t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; const o = TX[k].value; TX[k].value = t; o.dispose(); };
  const mats = async () => { const A = new Uint8Array(S * S * 4 * N), B = new Uint8Array(S * S * 2 * N), [c, n] = await Promise.all([bit('props_m_c.webp'), bit('props_m_n.webp')]); await tiles(c, (o, d) => A.set(d, o * 4)); await tiles(n, (o, d) => { for (let i = 0; i < S * S; i++) { B[(o + i) * 2] = d[i * 4]; B[(o + i) * 2 + 1] = d[i * 4 + 1]; A[(o + i) * 4 + 3] = d[i * 4 + 2]; } }); for (const [k, D, F, srgb] of [['uMA', A, THREE.RGBAFormat, 1], ['uMN', B, THREE.RGFormat, 0]]) { const t = new THREE.DataArrayTexture(D, S, S, N); t.format = F; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; swap(k, t); } };
  const pic = async (k, n, srgb) => { const t = new THREE.Texture(await bit(n)); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; swap(k, t); };
  TX.ready = Promise.all([mats(), pic('uPr', 'props_p.webp', 1), pic('uSc', 'props_a_c.webp', 1), pic('uSn', 'props_a_n.webp', 0)].map(p => p.catch(e => console.warn('[airport] a sheet is missing:', e && e.message)))); return TX; }
const list = (n, L) => `const float ${n}[${L.length}] = float[${L.length}](${L.map(v => v.toFixed(4)).join(', ')});`;
const VARY = /* glsl */`varying vec4 vC; varying vec4 vK; flat varying float vL; flat varying vec3 vI; varying vec2 vU; varying vec3 vW;`;
const FRAG = /* glsl */`${VARY}
uniform highp sampler2DArray uMA, uMN; uniform sampler2D uPr, uSc, uSn; uniform float uFill, uDay;
${list('TI', TILE.map(t => 1 / t))}
${list('TB', BUMP)}
vec4 kC; vec3 kN; float kR, kAO;
float lamp(float x, float p, float w, float e) { x = abs(fract(x / p) - 0.5) * p; return mix(smoothstep(w + e, max(0.0, w - e), x), w * 2.0 / p, clamp(e / (p * 0.5), 0.0, 1.0)); }
// the hall as a shining thing sees it: rows of lamps in the ceiling, a bright front to one side, a floor (P: from the foot of the thing; r: the way it looks; k: how rough)
vec3 hall(vec3 P, vec3 r, float k) { float up = smoothstep(-0.02, 0.22 + k * 0.4, r.y), dn = smoothstep(0.02, -0.25 - k * 0.4, r.y); vec3 c = mix(mix(vec3(0.34, 0.32, 0.30), vec3(0.40, 0.39, 0.37), up), vec3(0.24, 0.215, 0.185), dn);
  c += vec3(0.75, 0.9, 1.1) * uDay * smoothstep(0.55 - k * 0.6, 0.9, r.z * 0.8 + r.x * 0.6) * smoothstep(0.62 + k * 0.4, 0.3, abs(r.y - 0.18)); c *= 1.0 - 0.35 * smoothstep(0.1 + k * 0.2, 0.0, abs(r.y + 0.02));
  if (r.y > 0.04) { float t = min(40.0, (4.2 - P.y) / r.y), e = 0.02 + k * k * t * 0.9; vec2 h = P.xz + r.xz * t; c += vec3(5.2, 4.8, 4.2) * lamp(h.x + 0.3, 2.4, 0.09, e) * mix(0.82, lamp(h.y, 3.2, 1.3, e), 0.9) * up * exp(-t * 0.05); } return c; }
`;
const shader = (inside, glass) => sh => { Object.assign(sh.uniforms, { uMA: TX.uMA, uMN: TX.uMN, uPr: TX.uPr, uSc: TX.uSc, uSn: TX.uSn, uFill: TX.uFill, uDay: TX.uDay });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC, aM; ${VARY}`).replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
vec3 kO = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
kO = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
#endif
float kH = fract(sin(dot(floor(kO.xz * 20.0), vec2(12.9898, 78.233))) * 43758.5453), kE = mod(aM.y * 255.0 + 0.5, 16.0); vL = floor(aM.x * 255.0 + 0.5); vK = vec4((aM.y * 255.0 - floor(kE)) / 240.0, floor(kE) / 15.0, aM.z, aM.w * 2.0); vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a); vI = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
if (vL > 127.5) vI = instanceColor;
#endif
vL = mod(vL, 128.0); vI *= 0.955 + 0.09 * kH; vU = vL < 29.5 ? uv + kH * 7.0 : vL < 30.5 ? uv / vec2(${PW}.0, ${PH}.0) : uv;
#ifdef USE_INSTANCING
vW = mat3(modelMatrix) * (instanceMatrix * vec4(transformed, 0.0)).xyz + vec3(kH * 9.0, 0.0, kH * 5.0);
#else
vW = mat3(modelMatrix) * transformed;
#endif
`);
  let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <map_fragment>', /* glsl */`
vec2 kx = dFdx(vU), ky = dFdy(vU); int kL = int(vL + 0.5); kN = vec3(0.0, 0.0, 1.0); kAO = vC.a; float sm = 0.0;
if (kL < 30) { float k = TI[kL]; kC = textureGrad(uMA, vec3(vU * k, float(kL)), kx * k, ky * k); kN.xy = (textureGrad(uMN, vec3(vU * k, float(kL)), kx * k, ky * k).xy * 2.0 - 1.0) * TB[kL]; kC.rgb *= 2.5; kR = kC.a; sm = (texture(uMA, vec3(vU * 0.83, 0.0)).a - 0.5) * 7.0; }
else if (kL == 30) { kC = textureGrad(uPr, vU, kx, ky); kR = 0.42; }
else { kC = textureGrad(uSc, vU, kx, ky); vec3 q = textureGrad(uSn, vU, kx, ky).xyz; kN.xy = q.xy * 2.0 - 1.0; kR = q.z; }
kN.y = -kN.y; diffuseColor.rgb = vC.rgb * vI * kC.rgb; float cre = (1.0 - kAO) * (0.75 + 0.25 * clamp(sm, -1.0, 1.0)); diffuseColor.rgb *= 1.0 - vec3(0.30, 0.34, 0.40) * cre * (1.0 - vK.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.025, vK.y * 0.35 * clamp(0.6 + sm * 0.5, 0.0, 1.0));`)
    .replace('#include <color_fragment>', '')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kR * vK.w * (1.0 + 0.10 * clamp(sm, -1.0, 1.0)) + cre * 0.2, 0.045, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vK.x;')
    .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), bp = cross(b, normal), ap = cross(normal, a), T = bp * kx.x + ap * ky.x, B = bp * kx.y + ap * ky.y; float d = max(dot(T, T), dot(B, B)), s = d > 0.0 ? inversesqrt(d) : 0.0; normal = normalize(T * (kN.x * s) + B * (kN.y * s) + normal * sqrt(max(0.05, 1.0 - dot(kN.xy, kN.xy)))); }`)
    .replace('#include <emissivemap_fragment>', inside ? /* glsl */`{ vec3 w = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float l = 0.50 + 0.52 * smoothstep(-0.75, 1.0, w.y) + 0.16 * max(0.0, w.z * 0.8 + w.x * 0.6) * (0.4 + 0.6 * uDay); totalEmissiveRadiance += diffuseColor.rgb * (uFill * l * mix(1.0, 0.18, vK.x) * mix(kAO, 1.0, 0.10)) * (1.0 - vK.z * 0.8); totalEmissiveRadiance += vC.rgb * kC.rgb * vK.z * 0.95; }` : 'totalEmissiveRadiance += vC.rgb * kC.rgb * vK.z * 0.95;')
    .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= kAO${inside ? ' * 0.75' : ''}; reflectedLight.indirectSpecular *= mix(kAO * kAO, 1.0, 0.12)${inside ? ' * 0.12' : ''};` + (inside ? /* glsl */`
{ vec3 V = normalize(vViewPosition), R = normalize((vec4(reflect(-V, normal), 0.0) * viewMatrix).xyz); float k = material.roughness; vec3 F = EnvironmentBRDF(normal, V, material.specularColor, material.specularF90, k); reflectedLight.indirectSpecular += hall(vW, R, k) * F * (uFill * 2.6) * mix(kAO * kAO, 1.0, 0.12) * smoothstep(0.0, 0.14, dot(normal, V)); /* (no sparks along edges turning away) */ }` : ''));
  if (glass) f = f.replace('#include <opaque_fragment>', `{ vec3 s = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float a = clamp(max(s.r, max(s.g, s.b)) + 0.09, 0.0, 1.0); outgoingLight = (s + vC.rgb * 0.035) / a; diffuseColor.a = a; }\n#include <opaque_fragment>`);
  sh.fragmentShader = f; };
const M = new Map(); function made(THREE, inside, glass) { const k = (inside ? 'i' : 'o') + (glass ? 'g' : ''); if (M.has(k)) return M.get(k); sheets(THREE); const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, transparent: !!glass, depthWrite: !glass }); m.onBeforeCompile = shader(inside, glass); m.customProgramCacheKey = () => 'san-prop-' + k; m.name = 'san-prop-' + k; m.userData.keep = true; M.set(k, m); return m; }
export const stuff = (THREE, inside = true) => made(THREE, inside, false), clearStuff = (THREE, inside = true) => made(THREE, inside, true);
// arrays from shape() as a geometry (ao: how open each point is, 0..255)
export function geometry(THREE, b, ao) { const G = new THREE.BufferGeometry(), n = b.p.length / 3; if (ao) for (let i = 0; i < n; i++) b.c[i * 4 + 3] = ao[i]; G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3)); const q = new Int16Array(n * 4); /* (in bytes, a car's paint showed every step) */ for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(b.n[i * 3 + k] * 32767); G.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2)); G.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(b.c), 4, true)); G.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(b.m), 4, true)); G.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), 1)); return G; }
