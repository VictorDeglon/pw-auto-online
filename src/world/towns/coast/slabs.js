// A sidewalk's slabs: what keeps them clean and crisp, and how they crack. The same sums twice: GLSL for the game's walk material (walkway.js weatherWalk puts them in), and in numbers for the pictures drawn without a browser (tools/world/walkbake.mjs).
// A slab breaks once, from joint to joint or off a corner, in one wandering line a few millimetres wide, dark all the way down; a big one may throw a branch. (The scan of a crack web that was used before is an old road's: laid over a slab it left loose dark dashes.)
//   crackAt(X, al, id, row, px) -> [how much of a crack, how much dirt beside it]     X metres back from the curb, al metres along inside the slab (0 .. 1.524), id the slab's number, row its street's, px a pixel's size there
export const SLAB = 1.524;
const h2 = (x, y) => { let n = Math.imul(x * 64, 1597334677) ^ Math.imul(y * 64, 3812015801 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wander = (x, s) => (vn(x * 1.3 + 9, s) - 0.5) * 0.36 + (vn(x * 5.1 + 3, s + 7) - 0.5) * 0.085 + (vn(x * 19 + 5, s + 13) - 0.5) * 0.024 + (vn(x * 71 + 1, s + 19) - 0.5) * 0.007;
const line = (d, w, px) => { const q = Math.max(w, 0.7 * px); return (1 - sm(q * 0.55, q, Math.abs(d))) * Math.min(1, 1.25 * w / q); };
export const hashAt = h2;
export function crackAt(X, al, id, row, px = 0.002) { const h = h2(id + 0.5, row + 3.25), k = h2(id + 7.5, row + 11.25), s = Math.floor(h * 997) + 0.5; if (h < 0.80) return [0, 0]; let c = 0, d = 0; const add = (e, w) => { c = Math.max(c, line(e, w, px)); d = Math.max(d, 1 - sm(0.004, 0.03, Math.abs(e))); };
  const w = 0.0016 + 0.0034 * vn(X * 3.1, s + 23) + 0.002 * sm(0.96, 1, h), a = 0.5 * SLAB + (k - 0.5) * 0.8 * (X - 1.4) + wander(X, s) * (h > 0.955 ? 1.25 : 0.9), slope = 1 / Math.sqrt(1 + ((k - 0.5) * 0.8) ** 2);
  if (h < 0.90) { const r = 0.35 + 0.55 * k, u = Math.floor(k * 16) % 2 ? al : SLAB - al, b = 0.205 + (r + 0.5 * wander(u, s)) * (1 - u / (0.45 + 0.5 * k)); if (u < 0.45 + 0.5 * k) add((X - b) * 0.72, w); return [c, d]; } // (a corner broken off, at the curb)
  add((al - a) * slope, w); if (h > 0.955) { const x0 = 0.6 + 1.3 * k, a0 = 0.5 * SLAB + (k - 0.5) * 0.8 * (x0 - 1.4) + wander(x0, s) * 1.25, t = al - a0; if (t > 0) add((X - x0 - 0.7 * t * (k > 0.5 ? 1 : -1) - 0.6 * (wander(t + 4, s + 31) - wander(4, s + 31))) * 0.8, w * 0.75 * (1 - 0.4 * t)); } return [c, d]; }
export const GLSL = /* glsl */`
float kWander(float x, float s) { return (sVn(vec2(x * 1.3 + 9.0, s)) - 0.5) * 0.36 + (sVn(vec2(x * 5.1 + 3.0, s + 7.0)) - 0.5) * 0.085 + (sVn(vec2(x * 19.0 + 5.0, s + 13.0)) - 0.5) * 0.024 + (sVn(vec2(x * 71.0 + 1.0, s + 19.0)) - 0.5) * 0.007; }
float kLine(float d, float w, float px) { float q = max(w, 0.7 * px); return (1.0 - smoothstep(q * 0.55, q, abs(d))) * min(1.0, 1.25 * w / q); }
void kAdd(inout vec2 r, float e, float w, float px) { r.x = max(r.x, kLine(e, w, px)); r.y = max(r.y, 1.0 - smoothstep(0.004, 0.03, abs(e))); }
vec2 kCrack(float X, float al, float id, float row, float px) { // coast/slabs.js crackAt, sum for sum
  float h = sH21(vec2(id + 0.5, row + 3.25)), k = sH21(vec2(id + 7.5, row + 11.25)), s = floor(h * 997.0) + 0.5; vec2 r = vec2(0.0); if (h < 0.80) return r;
  float w = 0.0016 + 0.0034 * sVn(vec2(X * 3.1, s + 23.0)) + 0.002 * smoothstep(0.96, 1.0, h), g = (k - 0.5) * 0.8, amp = h > 0.955 ? 1.25 : 0.9, a = ${(0.5 * SLAB).toFixed(3)} + g * (X - 1.4) + kWander(X, s) * amp;
  if (h < 0.90) { float l = 0.45 + 0.5 * k, u = mod(floor(k * 16.0), 2.0) > 0.5 ? al : ${SLAB} - al, b = 0.205 + (0.35 + 0.55 * k + 0.5 * kWander(u, s)) * (1.0 - u / l); if (u < l) kAdd(r, (X - b) * 0.72, w, px); return r; }
  kAdd(r, (al - a) / sqrt(1.0 + g * g), w, px); if (h > 0.955) { float x0 = 0.6 + 1.3 * k, t = al - (${(0.5 * SLAB).toFixed(3)} + g * (x0 - 1.4) + kWander(x0, s) * 1.25); if (t > 0.0) kAdd(r, (X - x0 - 0.7 * t * (k > 0.5 ? 1.0 : -1.0) - 0.6 * (kWander(t + 4.0, s + 31.0) - kWander(4.0, s + 31.0))) * 0.8, w * 0.75 * (1.0 - 0.4 * t), px); } return r; }
`;
// the walk shader's own lines, each with what stands there instead (weatherWalk makes them; one that isn't found is left, and named)
const L3 = 'vec3(0.299, 0.587, 0.114)';
export const SWAPS = [
  ['the slab a joint starts', 'float slab = floor(along / len + 0.5 * step(len, 4.0))', 'float slab = floor(along / len)'], // (it changed its tone half a slab off its joints)
  ['grain, not clouds', `float tl = dot(tc.rgb, ${L3}) / uWalkLum`, `float kNr = 1.0 - smoothstep(6.0, 26.0, length(vViewPosition)), tlm = dot(texture2D(map, vMapUv, 5.0).rgb, ${L3}) / uWalkLum, tl = clamp(1.0 + 1.35 * (dot(tc.rgb, ${L3}) / uWalkLum - tlm) + 0.22 * (tlm - 1.0) + kNr * (0.6 * (dot(texture2D(map, vMapUv * 3.73 + 0.31).rgb, ${L3}) / uWalkLum - 1.0) + 0.16 * (wFlake(vWPos.xz, 0.13) - 0.5)), 0.35, 1.7)`],
  ['fewer old stains', 'sl * 0.92, 0.25 * smoothstep(0.55, 0.8,', 'sl * 0.92, 0.1 * smoothstep(0.62, 0.86,'],
  ['one line a crack', /vec2 ck = wCrack\([^;]*;/, 'vec2 ck = X >= 0.0 && X < 4.0 ? kCrack(X, along - slab * len, slab, floor(vWPos.x * 0.01) * 5.0, max(px, gx)) : vec2(0.0);'],
  ['dark to the bottom', /c = mix\(c, !\(pan \|\| face\) && ck\.x > 0\.01[^;]*;/, 'c = mix(c, c0 * 0.018, ck.x);'],
  ['less spalling', '* step(sj, 0.3 + 0.25 * hs)', '* step(sj, 0.2 + 0.16 * hs)'],
  ['less dirt', '* 0.22 + smoothstep(0.62, 0.95, wFlake(vWPos.xz, 7.0)) * 0.2', '* 0.16 + smoothstep(0.7, 0.98, wFlake(vWPos.xz, 7.0)) * 0.1'],
  ['darker joints', 'c *= 1.0 - 0.78 * gJoint;', 'c *= 1.0 - 0.94 * gJoint;'] ];
export function crisp(s) { for (const [what, a, b] of SWAPS) { const t = s.replace(a, () => b); if (t === s) console.warn('[coast] the walk material has changed; left as it was: ' + what); s = t; } return s; }
