// Letters of cast metal: the gold of the town centre's signs, and the names on its walls, as shapes with bevelled faces that stand out from the board and take the light side by side.
//   cast(B, key, w, z, o)      a sign's gold, over its painted board: w the whole drawing's width, round (0, 0) of the frame being built, z where it starts, looking along +z
//   words(B, key, x, y, z, w)  a name by itself, its letters w metres wide in all, round (x, y)          has(key)
//   goldMaterial(THREE, C)     what they are made of (kit.js gives it to N.gold)          o: { metal: GOLD | BRONZE, deep: how far they stand out, times, lit: by night a lamp at its foot shines up at it }
// The shapes: tools/world/towns/ringletters.py, from the drawings of ringsigns.py.
import { LETTERS } from './letterdata.js';
import { reflects } from './reflect.js';
export const GOLD = [1.0, 0.71, 0.29], BRONZE = [0.80, 0.50, 0.26], has = k => k in LETTERS;
const done = new Map();
function shapes(key) { // -> triangles as [x, y, step] three by three with their slopes, and the rim's edges, in dots from the drawing's middle
  let q = done.get(key); if (q) return q; const [W, H, thick, steps, s] = LETTERS[key]; done.set(key, q = { W, H, thick, Z: [0, ...steps], ...unpack(s, W, H) }); return q;
}
export function unpack(s, W, H) { // the numbers of ringletters.py -> T, R, and how far left and right they go
  const b = atob(s); let i = 0; const n = () => { let v = 0, k = 1, c; do { c = b.charCodeAt(i++); v += (c & 127) * k; k *= 128; } while (c > 127); return v & 1 ? -(v + 1) / 2 : v / 2; };
  const V = [], T = [], R = []; let x = 0, y = 0, a = 0; for (let k = n(); k--;) { x += n(); y += n(); V.push([x / 16 - W / 2, y / 16 - H / 2, n()]); } for (let k = n(); k--;) { const t = []; for (let j = 0; j < 3; j++) t.push(V[a += n()]); T.push(t); } let lo = 1e9, hi = -1e9; for (let k = n(); k--;) { const w = []; for (let m = n(); m--;) w.push(V[a += n()]); R.push(w); for (const p of w) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); } }
  return { T, R, lo, hi };
}
export function cast(B, m, M, key, w, z, o = {}) {
  const q = shapes(key), k = w / q.W, f = (o.deep ?? 1) * k, c = o.metal || GOLD, on = o.lit ? 2 : 0, X = o.x || 0, Y = o.y || 0, h0 = q.thick * k * (o.stand ?? 1); let b = B.bins.get(M); if (!b) { B.quad(m, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 1], [0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0]); b = B.bins.get(M); }
  const put = (p, h, nx, ny, nz, t) => { b.p.push(X + p[0] * k, Y + p[1] * k, z + h); b.n.push(nx, ny, nz); b.u.push(X + p[0] * k, Y + p[1] * k); b.c.push(c[0] * t + on, c[1] * t, c[2] * t); };
  for (const [p, r, s] of q.T) { const a = q.Z[p[2]] * f, d = q.Z[r[2]] * f, e = q.Z[s[2]] * f, ux = (r[0] - p[0]) * k, uy = (r[1] - p[1]) * k, uz = d - a, vx = (s[0] - p[0]) * k, vy = (s[1] - p[1]) * k, vz = e - a; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, s1 = nz < 0 ? -1 : 1; nx *= s1 / l; ny *= s1 / l; nz *= s1 / l; const V = nz * s1 < 0 ? [[p, a], [s, e], [r, d]] : [[p, a], [r, d], [s, e]]; for (const [g, h] of V) put(g, h0 + h, nx, ny, nz, g[2] ? 1 : 0.8); }
  if (h0 > 0) for (const w0 of q.R) for (let i = 0; i < w0.length; i++) { const p = w0[i], r = w0[(i + 1) % w0.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, nx = (r[1] - p[1]) / l, ny = -(r[0] - p[0]) / l; for (const [g, h, t] of [[p, 0, 0.42], [r, 0, 0.42], [r, h0, 0.78], [p, 0, 0.42], [r, h0, 0.78], [p, h0, 0.78]]) put(g, h, nx, ny, 0, t); }
}
export function words(B, m, M, key, x, y, z, w, o = {}) { const q = shapes(key), k = w / (q.hi - q.lo); cast(B, m, M, key, q.W * k, z, { ...o, x: x - (q.hi + q.lo) / 2 * k, y }); return k * q.H; }
export function goldMaterial(THREE, C) { // leaf on metal: bright, a little uneven, the red size showing where hands and weather have been at an edge, dust in the foot of a letter
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.24, envMapIntensity: 1.35 }); m.name = 'ring:gold'; m.userData = { tile: 1, patina: false };
  m.onBeforeCompile = sh => { sh.uniforms.uN = C.night; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGo = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vGo; uniform float uN; float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', 'float gOn = step(1.5, vColor.r); diffuseColor.rgb *= vColor.rgb - vec3(2.0 * gOn, 0.0, 0.0);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.62, 0.52, 0.42) * gOn * smoothstep(0.12, 0.5, uN) * (0.62 - 0.5 * inverseTransformDirection(normal, viewMatrix).y);')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
{ float a = gNoise(vGo * 46.0 + 7.0), b = gNoise(vGo * 170.0), c = gNoise(vGo * 9.0 + 3.0); roughnessFactor = clamp(0.17 + 0.16 * a * c + 0.05 * b, 0.08, 1.0); float rub = smoothstep(0.80, 0.9, a * 0.62 + b * 0.38) * smoothstep(0.35, 0.7, c); diffuseColor.rgb = mix(diffuseColor.rgb * (0.94 + 0.12 * c), vec3(0.30, 0.10, 0.05), rub * 0.6); metalnessFactor = 0.84 - 0.5 * rub; /* (a lamp close by lights the leaf itself, not only a spot on it) */ roughnessFactor = mix(roughnessFactor, 0.6, rub); }`); };
  const leaf = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { leaf(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 dl = reflectedLight.directSpecular + reflectedLight.directDiffuse; float top = max(dl.r, max(dl.g, dl.b)), cap = mix(9.0, 0.5, smoothstep(0.12, 0.5, uN)), k = top > cap ? (cap + (top - cap) * 0.04) / top : 1.0; reflectedLight.directSpecular *= k; reflectedLight.directDiffuse *= k; } /* (a lamp a hand's width over a board made one glare of its name) */
#if defined(RE_IndirectDiffuse)
{ vec3 lit = irradiance; /* leaf is never a true mirror: where all it could mirror is dark asphalt it still shows its own colour, by the light that falls on it (it went black in the shade) */
#if defined(USE_ENVMAP) && defined(STANDARD)
  lit += iblIrradiance;
#endif
  reflectedLight.indirectSpecular += max(vec3(0.0), diffuseColor.rgb * lit * RECIPROCAL_PI * 1.5 - reflectedLight.indirectSpecular * 0.6); }
#endif`); };
  m.customProgramCacheKey = () => 'ring-gold3'; return reflects(m, C, {});
}
