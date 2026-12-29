// Artificial turf: what a pitch is laid with. Blades of two greens standing in black rubber crumb, looked down into from above and along from afar; rolls fifteen feet wide laid turn and turn about, so one shines and the
// next is dull; the seams between them; dust trodden in. Painted lines are the same blades, painted.
//   turf(colour) -> the colour for B.quad('carpet', ...) that makes it turf      (its uv in metres along the field and across it)
//   turfed(material) -> the kit's cloth, taught to draw it      (colours of 2 and more are turf: the rest stays cloth)
import { lin } from './kit.js';
export const turf = c => (Array.isArray(c) ? c : lin(c)).map(v => v + 2);
const FNS = `
float tfH(vec2 p) { p = fract(p * vec2(0.1031, 0.1173)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
float tfN(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(tfH(i), tfH(i + vec2(1.0, 0.0)), f.x), mix(tfH(i + vec2(0.0, 1.0)), tfH(i + 1.0), f.x), f.y); }`;
const MAIN = (rep) => `
if (vColor.r > 1.5) { vec2 p = vMapUv * ${rep.toFixed(4)}; vec3 own = vColor.rgb - 2.0, V = normalize(vViewPosition), q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(p), s1 = dFdy(p); float px = max(length(s0), length(s1)), nv = clamp(abs(dot(V, normalize(vNormal))), 0.0, 1.0), det = s0.x * s1.y - s0.y * s1.x;
  vec3 across = (q1 * s0.x - q0 * s1.x) * sign(det); float lay = -dot(V, across / max(length(across), 1e-6)); /* (which way the blades lean: across the field, away and back) */
  float roll = floor(p.x / 4.572 + 0.5), way = mod(roll, 2.0) * 2.0 - 1.0, edge = abs(fract(p.x / 4.572 + 0.5) - 0.5) * 4.572; edge = 2.286 - edge;
  float a1 = 1.0 - smoothstep(0.003, 0.011, px), a2 = 1.0 - smoothstep(0.007, 0.026, px), a3 = 1.0 - smoothstep(0.06, 0.25, px); vec2 w = vec2(tfN(p * 9.0), tfN(p * 9.0 + 31.0)) - 0.5;
  float b1 = tfN((p + w * 0.05) * vec2(260.0, 62.0)), b2 = tfN((mat2(0.77, 0.64, -0.64, 0.77) * p - w * 0.06) * vec2(230.0, 54.0) + 7.0), blade = mix(0.5, max(b1, b2) * 0.95 - 0.12, a1), tuft = mix(0.5, tfN(p * 58.0 + w * 2.0), a2), clump = mix(0.5, tfN(p * 7.3 + w) * 0.62 + tfN(p * 21.0 - w) * 0.38, a3), wide = tfN(p * 0.62 + 3.0), far = tfN(p * vec2(0.11, 0.16) + 11.0);
  float down = smoothstep(0.12, 0.8, nv), gap = smoothstep(0.52, 0.2, blade * 0.62 + tuft * 0.38) * mix(0.35, 1.0, down) * mix(0.75, 1.15, wide);
  vec3 c = own * (0.62 + 0.52 * blade + 0.22 * tuft) * (0.8 + 0.4 * clump) * (0.9 + 0.2 * far); c = mix(c, c * vec3(1.3, 1.08, 0.8), smoothstep(0.5, 0.9, b2) * 0.55 * a1); /* (a second green, yellower) */
  c *= mix(1.16, 0.84, down) * (1.0 + 0.2 * way * lay * (1.0 - 0.6 * nv)); c = mix(c, vec3(0.019, 0.018, 0.017), min(0.86, gap) * (own.r > 0.3 ? 0.55 : 1.0)); c = mix(c, vec3(0.26, 0.215, 0.145), 0.13 * smoothstep(0.2, 1.0, wide * 0.55 + far * 0.3 + clump * 0.15)); /* (dust) */
  c *= 1.0 - 0.2 * (1.0 - smoothstep(0.004, 0.014 + px, edge)) * (1.0 - smoothstep(0.02, 0.08, px)); diffuseColor.rgb = c; roughnessFactor = 0.86; }
`;
export function turfed(m) { const was = m.onBeforeCompile, key = m.customProgramCacheKey, rep = 0.6; m.onBeforeCompile = (sh, r) => { was(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FNS).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + MAIN(rep)); }; m.customProgramCacheKey = () => key.call(m) + '-turf'; return m; }
