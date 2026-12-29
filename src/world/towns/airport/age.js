// The terminals have been used for years: the floors dull and scuffed where people walk, stained where they eat, tiles and carpet squares that don't quite match, walls marked by carts up to the hip and by hands above it, ceilings with a leak's ring here and there.
//   const old = yield* age(C, 't1' | 't2' | null)     old(group, stage): the indoor and concrete materials of what stands in group are swapped for worn copies (null: outside, the same wear everywhere)
// Both pictures: tools/world/airport/wear.py. Two texture reads a point and one for the way people take; nothing is drawn twice.
import { load } from './kit.js';
const file = n => new URL(`../../../../assets/towns/airport/${n}.webp`, import.meta.url).href, MADE = new Map(), TEX = new Map(), NOT = /glow|glass|dark|ceiling-/, HARD = /^set:(in:)?(terrazzo|tile|vct|cast|concrete|maple|stone|epoxy)$/;
const tex = (THREE, n, wrap) => { let t = TEX.get(n); if (!t) { t = new THREE.TextureLoader().load(file(n)); if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } t.flipY = false; TEX.set(n, t); } return t; };
// how many pieces a texture's square is laid in (a floor's slabs, carpet squares, ceiling tiles): each a shade of its own
const LAID = { terrazzo: 1, carpet: 2, tile: 8, acoustic: 1, maple: 1 };
const HEAD = /* glsl */`
varying vec3 vAg, vAn; uniform sampler2D tScuff, tTrod; uniform vec4 uTb; uniform vec3 uTl; float agR = 0.0;
float agH(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
`, BODY = (laid, chips) => /* glsl */`#include <color_fragment>
{ float up = vAn.y, lvl = uTl.z > 0.5 && vAg.y > uTl.y - 0.4 ? 1.0 : 0.0, h = vAg.y - (lvl > 0.5 ? uTl.y : uTl.x); vec3 c = diffuseColor.rgb; float far = 1.0 - smoothstep(14.0, 60.0, length(vViewPosition));
  if (up > 0.6 && (h < 0.08 || uTl.z < 0.5)) { // the floor
    vec3 w = vec3(0.25, 0.25, 0.1); if (uTl.z > 0.5) { vec2 q = (vAg.xz - uTb.xy) * uTb.zw; q.y = clamp(q.y, 0.004, 0.996) * 0.5 + lvl * 0.5; w = texture2D(tTrod, q).rgb; }
    vec3 a = texture2D(tScuff, vAg.xz * 0.25).rgb, b = texture2D(tScuff, vec2(vAg.z - vAg.x * 0.31, vAg.x + vAg.z * 0.31) * 0.137 + 0.37).rgb; float cloud = textureLod(tScuff, vAg.xz * 0.021, 5.5).g * 6.0 + textureLod(tScuff, vAg.zx * 0.057 + 0.2, 5.0).g * 5.0, trod = clamp(max(w.r, w.g * 0.8) * (0.7 + 0.5 * cloud), 0.0, 1.0), wet = clamp(w.b * 1.3, 0.0, 1.0);
    ${chips ? 'c = mix(c, diffuseColor.rgb / max(texture2D(map, vMapUv).rgb, vec3(0.05)) * textureLod(map, vMapUv, 9.0).rgb, 0.62);' : ''}
    ${chips ? `if (uTl.z > 0.5) { vec2 g = vec2(vAg.x * 0.961 - vAg.z * 0.276, vAg.x * 0.276 + vAg.z * 0.961); float s = g.y * 0.095 + 0.55 * sin(g.x * 0.047) + 0.22 * sin(g.x * 0.113 + 1.7), e = fwidth(s) + 0.0003, f = fract(s), k = floor(s), d = min(f, 1.0 - f); vec3 t = mod(k, 3.0) < 0.5 ? vec3(0.8, 0.86, 0.88) : mod(k, 3.0) < 1.5 ? vec3(1.0) : vec3(0.9, 0.84, 0.75); c *= t; c = mix(c, vec3(0.42, 0.33, 0.19), (1.0 - smoothstep(0.0005, 0.0005 + e, d)) * 0.8 * far); } // (the slabs are cast in long waves, a strip of brass between two colours)` : ''}
    ${laid ? `float id = agH(vMapUv * ${laid.toFixed(1)} + 7.0); c *= 0.925 + 0.11 * id; if (id > 0.96) c *= vec3(0.86, 0.88, 0.9);` : ''}
    c *= 1.0 - (0.05 + 0.27 * trod) * vec3(0.92, 0.98, 1.1); c *= 1.0 - 0.13 * smoothstep(0.2, 0.75, cloud) * vec3(0.9, 0.98, 1.1);
    c *= 1.0 - (a.g + b.g * 0.7) * (uTl.z > 0.5 ? 0.7 + 1.1 * wet + 0.35 * trod : 0.42) * vec3(0.72, 0.92, 1.12);
    c = mix(c, vec3(0.045, 0.043, 0.042), clamp((a.r + b.r * 0.8) * (0.6 + 0.9 * trod), 0.0, 0.78)); c = mix(c, vec3(0.1, 0.095, 0.09), clamp((a.b + b.b) * (0.6 + 0.6 * trod + 0.6 * wet), 0.0, 0.85) * (0.3 + 0.7 * far));
    agR = 0.2 * trod + 0.25 * a.g * wet - 0.08 * (1.0 - trod); }
  else if (up < -0.6 && h > 2.4) { // the ceiling: tiles of many ages, a ring where it once leaked
    ${laid ? `vec2 t = vMapUv * ${laid.toFixed(1)}; float id = agH(t + 3.0); c *= 0.95 + 0.07 * id; if (id > 0.985) c *= 0.86; float lk = agH(t / 5.0 + 11.0); if (lk > 0.93) { vec2 q = (fract(t / 5.0) - 0.5) * 2.0; float r = length(q) + (textureLod(tScuff, vAg.xz * 0.09, 4.0).g - 0.06) * 2.4, k = 1.0 - smoothstep(0.34, 0.44, r); c *= 1.0 - k * (0.07 + 0.22 * smoothstep(0.22, 0.4, r)) * vec3(0.45, 0.85, 1.4); }` : ''} }
  else if (abs(up) < 0.5 && h > -0.1) { // what stands: carts and cases up to the hip, hands above, dust and mop water at the foot
    vec2 n = normalize(vAn.xz + 1e-5), q = vec2(dot(vAg.xz, vec2(-n.y, n.x)), h); vec3 a = texture2D(tScuff, q * vec2(0.22, 0.3)).rgb, b = texture2D(tScuff, q.yx * vec2(0.41, 0.17) + 0.61).rgb; float low = (1.0 - smoothstep(0.75, 1.15, h)) * smoothstep(0.02, 0.16, h), hand = smoothstep(0.8, 1.0, h) * (1.0 - smoothstep(1.35, 1.7, h)), foot = exp(-max(h, 0.0) * 9.0);
    c *= 1.0 - (0.05 + 0.26 * foot) * vec3(0.92, 0.98, 1.06); c = mix(c, vec3(0.07), clamp((a.r + b.r) * (0.05 + 1.2 * low), 0.0, 0.62)); c *= 1.0 - (a.g * 0.5 + b.g) * (0.03 + 0.45 * low + 0.35 * hand + 0.3 * foot) * vec3(0.7, 0.92, 1.15);
    c *= 0.975 + 0.05 * textureLod(tScuff, q * 0.031 + 0.13, 5.0).g * 8.0; agR = 0.1 * low + 0.12 * (a.g + b.g); }
  else if (up >= 0.5) { vec3 a = texture2D(tScuff, vAg.xz * 0.61 + 0.2).rgb; c *= 1.0 - (0.05 + a.g * 0.5 + a.b * 0.35) * vec3(0.85, 0.97, 1.1); c = mix(c, vec3(0.08), a.r * 0.35); } // tables, seats, the tops of things
  diffuseColor.rgb = c; }`;
export function* age(C, t) {
  const { THREE } = C, s = C.sea ?? 0; let B = null, lv = [0, 0]; if (t) { const q = yield* load('trod_' + t), J = yield* load(t); B = [q.x, q.z, 1 / q.w, 1 / q.h]; lv = J.lv.map(v => v + s); }
  return (g, y = lv[0]) => g.traverse(o => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent || NOT.test(m.name) || !(m.name === 'ceiling' || (t ? /^set:/ : HARD).test(m.name))) return; const key = m.uuid + (t || y.toFixed(1)); let q = MADE.get(key);
    if (!q) { q = m.clone(); q.name = m.name; const f = m.onBeforeCompile, k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : '', n = m.name.replace(/^set:(in:)?/, ''), laid = m.map ? LAID[m.name === 'ceiling' ? 'acoustic' : n] || 0 : 0;
      const U = { tScuff: { value: tex(THREE, 'scuffs', true) }, tTrod: { value: t ? tex(THREE, 'trod_' + t) : null }, uTb: { value: new THREE.Vector4(...(B || [0, 0, 1, 1])) }, uTl: { value: new THREE.Vector3(t ? lv[0] : y, lv[1], t ? 1 : 0) } };
      q.onBeforeCompile = (sh, r) => { if (f) f.call(q, sh, r); Object.assign(sh.uniforms, U); sh.vertexShader = 'varying vec3 vAg, vAn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 agP = vec4(transformed, 1.0); vec3 agN = objectNormal;\n#ifdef USE_INSTANCING\n agP = instanceMatrix * agP; agN = mat3(instanceMatrix) * agN;\n#endif\n vAg = (modelMatrix * agP).xyz; vAn = normalize(mat3(modelMatrix) * agN); }`);
        sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <color_fragment>', BODY(laid, n === 'terrazzo' && m.map)).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + agR, 0.05, 1.0);'); }; q.customProgramCacheKey = () => k0 + '|age' + laid + n; MADE.set(key, q); }
    o.material = q; }); }
