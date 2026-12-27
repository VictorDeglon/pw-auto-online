// A sidewalk's slabs: what keeps them clean and crisp, and how they crack. The same sums twice: GLSL for the game's walk material (walkway.js weatherWalk puts them in), and in numbers for the pictures drawn without a browser (tools/world/walkbake.mjs).
// A slab breaks once, from joint to joint or off a corner, in one wandering line a few millimetres wide, dark all the way down; a big one may throw a branch. (The scan of a crack web that was used before is an old road's: laid over a slab it left loose dark dashes.)
// It has depth: the shader looks down into it along the eye's line (a wall lit or not, then dark), its lips have crumbled a little, and the two pieces have settled each its own way.
// The curb's rounded edge and the soft foot were once faked here by a bump; roundwalk.js really rolls the edge now, and both together drew two broken black lines along every curb: the fake one is out.
//   crackAt(X, al, id, row, px) -> [how much of a crack, how much of its crumbled lip, which piece: -1, 0, 1]     X metres back from the curb, al metres along inside the slab (0 .. 1.524), id the slab's number, row its street's, px a pixel's size there
export const SLAB = 1.524;
const h2 = (x, y) => { let n = Math.imul(x * 64, 1597334677) ^ Math.imul(y * 64, 3812015801 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wander = (x, s) => (vn(x * 1.3 + 9, s) - 0.5) * 0.36 + (vn(x * 5.1 + 3, s + 7) - 0.5) * 0.085 + (vn(x * 19 + 5, s + 13) - 0.5) * 0.024 + (vn(x * 71 + 1, s + 19) - 0.5) * 0.007;
const line = (d, w, px) => { const q = Math.max(w, 0.7 * px); return (1 - sm(q * 0.55, q, Math.abs(d))) * Math.min(1, 1.25 * w / q); };
export const hashAt = h2, WHOLE = 0.85, CORNER = 0.915, BRANCH = 0.965; // this share of slabs is whole; to the next has a corner off; to the next a line across; the rest a line that forks
export function crackAt(X, al, id, row, px = 0.002) { const h = h2(id + 0.5, row + 3.25), k = h2(id + 7.5, row + 11.25), s = Math.floor(h * 997) + 0.5; if (h < WHOLE) return [0, 0, 0]; let c = 0, d = 0; const add = (e, w) => { c = Math.max(c, line(e, w, px)); d = Math.max(d, 1 - sm(0.004, 0.03, Math.abs(e))); };
  const w = 0.0016 + 0.0034 * vn(X * 3.1, s + 23) + 0.002 * sm(0.96, 1, h), a = 0.5 * SLAB + (k - 0.5) * 0.8 * (X - 1.4) + wander(X, s) * (h > BRANCH ? 1.25 : 0.9), slope = 1 / Math.sqrt(1 + ((k - 0.5) * 0.8) ** 2);
  if (h < CORNER) { const r = 0.35 + 0.55 * k, u = Math.floor(k * 16) % 2 ? al : SLAB - al, b = 0.205 + (r + 0.5 * wander(u, s)) * (1 - u / (0.45 + 0.5 * k)); if (u < 0.45 + 0.5 * k) add((X - b) * 0.72, w); return [c, d, u < 0.45 + 0.5 * k && X < b ? 1 : 0]; } // (a corner broken off, at the curb)
  add((al - a) * slope, w); if (h > BRANCH) { const x0 = 0.6 + 1.3 * k, a0 = 0.5 * SLAB + (k - 0.5) * 0.8 * (x0 - 1.4) + wander(x0, s) * 1.25, t = al - a0; if (t > 0) add((X - x0 - 0.7 * t * (k > 0.5 ? 1 : -1) - 0.6 * (wander(t + 4, s + 31) - wander(4, s + 31))) * 0.8, w * 0.75 * (1 - 0.4 * t)); } return [c, d, al > a ? 1 : -1]; }
export const GLSL = /* glsl */`
float kWander(float x, float s) { return (sVn(vec2(x * 1.3 + 9.0, s)) - 0.5) * 0.36 + (sVn(vec2(x * 5.1 + 3.0, s + 7.0)) - 0.5) * 0.085 + (sVn(vec2(x * 19.0 + 5.0, s + 13.0)) - 0.5) * 0.024 + (sVn(vec2(x * 71.0 + 1.0, s + 19.0)) - 0.5) * 0.007; }
float kLine(float d, float w, float px) { float q = max(w, 0.7 * px); return (1.0 - smoothstep(q * 0.55, q, abs(d))) * min(1.0, 1.25 * w / q); }
void kAdd(inout vec3 r, float e, float w, float px) { r.x = max(r.x, kLine(e, w, px)); r.y = max(r.y, 1.0 - smoothstep(0.004, 0.03, abs(e))); }
vec3 kCrack(float X, float al, float id, float row, float px) { // coast/slabs.js crackAt, sum for sum
  float h = sH21(vec2(id + 0.5, row + 3.25)), k = sH21(vec2(id + 7.5, row + 11.25)), s = floor(h * 997.0) + 0.5; vec3 r = vec3(0.0); if (h < ${WHOLE}) return r;
  float w = 0.0016 + 0.0034 * sVn(vec2(X * 3.1, s + 23.0)) + 0.002 * smoothstep(0.96, 1.0, h), g = (k - 0.5) * 0.8, amp = h > ${BRANCH} ? 1.25 : 0.9, a = ${(0.5 * SLAB).toFixed(3)} + g * (X - 1.4) + kWander(X, s) * amp;
  if (h < ${CORNER}) { float l = 0.45 + 0.5 * k, u = mod(floor(k * 16.0), 2.0) > 0.5 ? al : ${SLAB} - al, b = 0.205 + (0.35 + 0.55 * k + 0.5 * kWander(u, s)) * (1.0 - u / l); if (u < l) { kAdd(r, (X - b) * 0.72, w, px); r.z = X < b ? 1.0 : 0.0; } return r; }
  kAdd(r, (al - a) / sqrt(1.0 + g * g), w, px); r.z = al > a ? 1.0 : -1.0; if (h > ${BRANCH}) { float x0 = 0.6 + 1.3 * k, t = al - (${(0.5 * SLAB).toFixed(3)} + g * (x0 - 1.4) + kWander(x0, s) * 1.25); if (t > 0.0) kAdd(r, (X - x0 - 0.7 * t * (k > 0.5 ? 1.0 : -1.0) - 0.6 * (kWander(t + 4.0, s + 31.0) - kWander(4.0, s + 31.0))) * 0.8, w * 0.75 * (1.0 - 0.4 * t), px); } return r; }
// down into the crack: q where the eye's line meets the top, run how far it goes along the slab for each metre down, su the same for the sun. How much light comes back from in there (0 the dark floor)
float kDeep(vec2 q, vec2 run, vec2 su, float id, float row) { float open = 0.0; for (int i = 1; i <= 3; i++) { float d = i == 1 ? 0.0025 : i == 2 ? 0.006 : 0.013; if (kCrack(q.x + run.x * d, q.y + run.y * d, id, row, 0.0004).x < 0.35) break; open = d; }
  return open > 0.012 ? 0.0 : exp(-open / 0.0035) * (0.1 + 0.34 * clamp(-dot(normalize(run + 1e-4), su), 0.0, 1.4)); } // (the wall you see faces you: it is lit when the sun is behind you)
`;
// the walk shader's own lines, each with what stands there instead (weatherWalk makes them; one that isn't found is left, and named)
const L3 = 'vec3(0.299, 0.587, 0.114)';
export const SWAPS = [
  ['the slab a joint starts', 'float slab = floor(along / len + 0.5 * step(len, 4.0))', 'float slab = floor(along / len)'], // (it changed its tone half a slab off its joints)
  ['grain, not clouds', `float tl = dot(tc.rgb, ${L3}) / uWalkLum`, `float kNr = 1.0 - smoothstep(6.0, 26.0, length(vViewPosition)), tlm = dot(texture2D(map, vMapUv, 5.0).rgb, ${L3}) / uWalkLum, tl = clamp(1.0 + 1.35 * (dot(tc.rgb, ${L3}) / uWalkLum - tlm) + 0.22 * (tlm - 1.0) + kNr * (0.6 * (dot(texture2D(map, vMapUv * 3.73 + 0.31).rgb, ${L3}) / uWalkLum - 1.0) + 0.16 * (wFlake(vWPos.xz, 0.13) - 0.5)), 0.35, 1.7)`],
  ['fewer old stains', 'sl * 0.92, 0.25 * smoothstep(0.55, 0.8,', 'sl * 0.92, 0.1 * smoothstep(0.62, 0.86,'],
  ['one line a crack', /vec2 ck = wCrack\([^;]*;/, 'float kRow = floor(vWPos.x * 0.01) * 5.0; vec3 ck = X >= 0.0 && X < 4.0 ? kCrack(X, along - slab * len, slab, kRow, max(px, gx)) : vec3(0.0);'],
  ['dark to the bottom', /c = mix\(c, !\(pan \|\| face\) && ck\.x > 0\.01[^;]*;/, `float kIn = ck.x > 0.02 && length(V) < 14.0 ? kDeep(vec2(X, along - slab * len), vh / max(-V.y, 0.05), su, slab, kRow) : 0.02; c = mix(c, c0 * vec3(1.0, 0.93, 0.84) * max(kIn, 0.012), ck.x);
              if (ck.z != 0.0) { float kT = sH21(vec2(slab + 3.5, ck.z + 9.0)) - 0.5; c *= 1.0 + 0.07 * kT; gRel += ck.z * 0.011 * (0.4 + abs(kT)) * (along - slab * len - 0.76) + 0.008 * kT * X; } gRel -= 0.0035 * ck.y * ck.y;`], // (each piece a hair out of level, its lip crumbled)
  ['less spalling', '* step(sj, 0.3 + 0.25 * hs)', '* step(sj, 0.2 + 0.16 * hs)'],
  ['less dirt', '* 0.22 + smoothstep(0.62, 0.95, wFlake(vWPos.xz, 7.0)) * 0.2', '* 0.16 + smoothstep(0.7, 0.98, wFlake(vWPos.xz, 7.0)) * 0.1'],
  ['a joint as wide as the tool that made it', 'jw0 = max(0.008 * wide, 0.8 * px)', 'jw0 = max(0.0052 * wide, 0.7 * px)'], ['and paler where it is thinner than a pixel', 'clamp(0.011 * wide / jw0, 0.0, 1.0)', 'clamp(0.0062 * wide / jw0, 0.0, 1.0)'], ['the groove behind the curb', 'float w = max(0.006, 0.8 * gx);', 'float w = max(0.0045, 0.7 * gx);'], ['and paler', 'clamp(0.008 / w, 0.0, 0.8)', 'clamp(0.005 / w, 0.0, 0.8)'],
  ['its shoulders rounded, not cut', '- 0.009 * gJoint;', '- 0.0035 * gJoint; { float kSh = 1.0 - smoothstep(0.0, 0.02, min(j, X >= 0.0 && X < 4.0 ? edge : 1.0)); gRel -= 0.0022 * kSh * kSh; }'],
  ['the face is rolled in the shape itself', 'float r = clamp((hk - 0.9) / 0.1, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));', ''], ['a soft foot', 'gRel += 0.016 * (1.0 - sqrt(max(0.0, 1.0 - q * q)));', 'gRel += 0.008 * q * q;'],
  ['and the top', 'float r = clamp(1.0 - (X - 0.05) / 0.016, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));', ''],
  ['darker joints', 'c *= 1.0 - 0.78 * gJoint;', 'c *= 1.0 - 0.95 * gJoint;'] ];
export function crisp(s) { for (const [what, a, b] of SWAPS) { const t = s.replace(a, () => b); if (t === s) console.warn('[coast] the walk material has changed; left as it was: ' + what); s = t; } return s; }
