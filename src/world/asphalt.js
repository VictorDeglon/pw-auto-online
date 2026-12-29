// The asphalt itself, for the road and for the paint on it (src/world/surfaces.js roadMaterial, lineMaterial): one surface over the whole map.
//   ASPHALT             GLSL. asScan(wp, dz) the stone and binder at a spot of the world: no street, no piece of a street, has a grain of its own, so two that lie side by side are one surface
//                       asBroke(wp, ...) worn-out asphalt with its depth: plates come apart, some of them gone, down to the rock under it, ray-marched
//   brokenTexture(THREE)   the plates and holes: r how far down a gap or a settled plate is, g how deep a hole, b a tone for each plate, a the stones in the holes. 2.4 m, repeats
//   seams(gb)           what the road's vertices say in their colour (r: its shade; g: 2 + metres to the edge of its piece; b: 2 + metres to its end): a street's own cracks fade out before either
//   SPREAD              GLSL. where the asphalt laps over the concrete beside it: no paver stops on a line, the hot mix runs on over the gutter's lip by a finger here and a hand there, thins out and drops crumbs. The road lies on under
//                       the gutter (index.html), so the concrete's shader leaves itself out there and the road's own stones show; it draws only the mat's rounded rim, its shade, the crumbs and the film of oil before it
//   paintEdges(gb)      for the paint: how far each corner of a triangle is from the figure's outline (three edges, m), so its edge can be ragged and stand up
import { pause } from '../pause.js';
export const ASPHALT = /* glsl */`
uniform sampler2D uOld, uGrain, uBroke;
vec3 asScan(vec2 wp, float dz, out float stone) { // two goes at the scan, turned and shifted, each where the other isn't; stone: how much lighter or darker the stones are than the mean, -1..1
  float k = smoothstep(0.38, 0.62, sFbm(wp * 0.09 + 5.0)); vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * wp;
  vec3 c = mix(texture2D(uOld, wp / 7.0).rgb, texture2D(uOld, q / 8.3 + 0.31).rgb, k); float l = dot(c, vec3(0.3, 0.6, 0.1));
  vec2 g1 = wp / 5.4, g2 = q / 5.1 + 0.4; vec3 ga = texture2D(uGrain, vec2(0.2 + 0.36 * abs(fract(g1.x) * 2.0 - 1.0), g1.y * 0.76)).rgb, gb = texture2D(uGrain, vec2(0.2 + 0.36 * abs(fract(g2.x) * 2.0 - 1.0), g2.y * 0.76)).rgb; // (the part of that scan with no crack in it, there and back)
  stone = clamp((dot(mix(ga, gb, k), vec3(0.333)) / 0.1 - 1.0), -1.0, 2.0) * (1.0 - smoothstep(20.0, 70.0, dz)); return mix(vec3(l), c, 0.5) * vec3(0.735, 0.74, 0.76) * (1.0 + 0.4 * stone);
}
float asDeep(vec2 uv, vec2 dx, vec2 dy, float gaps, float holes) { vec4 t = textureGrad(uBroke, uv, dx, dy); return 0.014 * t.r * gaps + 0.034 * t.g * holes; }
// k: how far gone the asphalt is here, 0..1. c: its colour, changed. Returns how deep the spot you see lies (m). run: how far you look along the ground for each metre down; sun: the same for the sun
float asBroke(vec2 wp, float k, float dz, vec2 run, vec2 sun, inout vec3 c, inout float pit) {
  vec2 dx = dFdx(wp) / 2.4, dy = dFdy(wp) / 2.4; if (k < 0.01) return 0.0; float gaps = smoothstep(0.0, 0.5, k), holes = smoothstep(0.86, 1.0, k), far = smoothstep(20.0, 30.0, dz);
  if (far > 0.99) { vec4 t = textureGrad(uBroke, wp / 2.4, dx, dy); c *= 1.0 - (0.5 * t.r * gaps + 0.35 * t.g * holes) * 0.8; return 0.0; }
  const float D = 0.05; run = run / max(1.0, length(run) / 9.0); float t = 0.0, st = D / 12.0, h = 0.0; vec2 o = wp;
  for (int i = 0; i < 12; i++) { h = asDeep(o / 2.4, dx, dy, gaps, holes); if (t >= h) break; t += st; o = wp + run * t; }
  float a = max(0.0, t - st), b = t; for (int i = 0; i < 4; i++) { float m = (a + b) * 0.5; if (m >= asDeep((wp + run * m) / 2.4, dx, dy, gaps, holes)) b = m; else a = m; } t = b; o = wp + run * t;
  vec4 s = textureGrad(uBroke, o / 2.4, dx, dy); float hole = s.g * holes, sh = 0.0; sun = sun / max(1.0, length(sun) / 6.0);
  for (int i = 1; i < 6; i++) { float u = t * float(i) / 6.0; sh = max(sh, (t - u - asDeep((o + sun * u) / 2.4, dx, dy, gaps, holes)) * 260.0); } sh = clamp(sh, 0.0, 1.0) * step(0.0015, t);
  vec3 rock = mix(vec3(0.085, 0.074, 0.062), vec3(0.23, 0.21, 0.185), s.a) * (0.75 + 0.5 * s.b), e = c * mix(1.0, 0.8 + 0.4 * s.b, gaps * (1.0 - far)); // (each plate has weathered in its own way; under them the crushed rock of the base)
  e = mix(e, rock, smoothstep(0.35, 0.75, hole)); e = mix(e, e * 0.3 + vec3(0.008, 0.006, 0.004), smoothstep(0.15, 0.7, s.r) * gaps * (1.0 - smoothstep(0.35, 0.75, hole)) * 0.85); // (dirt in the gaps)
  e *= 1.0 - 0.62 * sh; c = mix(e, c * (1.0 - 0.3 * gaps), far); pit = max(pit, clamp(t / 0.02, 0.0, 1.0) * 0.6 * (1.0 - far)); return t * (1.0 - far);
}
`;
export const SPREAD = /* glsl */`
// d: metres from the concrete's edge, inward; wp: where in the world. c, rel: the concrete's colour and relief, changed. True: the asphalt covers it
bool asSpread(vec2 wp, float d, float most, inout vec3 c, inout float rel) {
  float px = max(fwidth(d), 1e-4), near = 1.0 - smoothstep(0.006, 0.03, px); if (d > 0.22 + px) return false;
  float slow = sVn(wp * 0.7 + 3.0), mid = sVn(wp * 3.1 + 17.0), lump = sVn(wp * 11.0 + 5.0), a = wFlake(wp, 0.43), b = wFlake(wp.yx + 0.37, 0.12), g = wFlake(wp + 0.21, 0.31);
  float run = 0.022 + 0.045 * smoothstep(0.2, 0.85, slow) * (0.45 + 0.8 * mid) + 0.07 * smoothstep(0.68, 0.95, mid) * smoothstep(0.35, 0.7, slow); // (mostly two or three fingers; now and then a tongue as wide as a hand)
  run = max(0.0, run + 0.034 * (mid - 0.5) + 0.03 * (lump - 0.5) + 0.022 * (a - 0.5) + 0.012 * (b - 0.5) * near) * most;
  float s = run - d, w = 0.01 + 0.012 * lump; if (s > w * mix(0.8, 0.25 + 1.3 * b, near) + 0.35 * px) return true;
  vec3 mat = vec3(0.24, 0.226, 0.21) * mix(1.0, 0.62 + 0.8 * b, near); float on = smoothstep(-0.5 * px - 0.001, 0.5 * px + 0.001, s), up = clamp(s / w, 0.0, 1.0), out0 = max(-s, 0.0);
  float reach = 0.03 + 0.075 * slow * mid + 0.025 * a, thin = 1.0 - clamp(out0 / reach, 0.0, 1.0); // before the mat a skim of its fines, thinner and thinner, lying in the concrete's pores; and crumbs
  float skim = smoothstep(0.0, 0.16, thin * 1.15 - 0.25 - 0.75 * mix(0.5, g * 0.55 + b * 0.45, near)), bit = smoothstep(0.0, 0.05, b * 0.62 + a * 0.38 - 0.7 - 0.22 * out0 / 0.1) * near;
  c *= 1.0 - 0.2 * thin; c = mix(c, vec3(0.25, 0.2, 0.135) * (0.7 + 0.6 * a), 0.4 * thin * smoothstep(0.5, 0.75, mid)); // (the film of oil, and dust caught against it)
  c = mix(c, mat * 0.92, 0.85 * skim); c = mix(c, mat, 0.3 * thin * (1.0 - near)); c = mix(c, mat * (0.45 + 0.6 * g), bit); rel += 0.0012 * skim + 0.0035 * bit; c *= 1.0 - (0.12 + 0.2 * near) * (1.0 - smoothstep(0.0, 0.006 + px, out0)) * (1.0 - on);
  c = mix(c, mat * mix(0.94, 0.66 + 0.34 * up, near), on); rel = mix(rel, 0.0012 + 0.009 * sqrt(max(0.0, 1.0 - (1.0 - up) * (1.0 - up))) + 0.003 * (b - 0.5) * near, on); return false;
}
`;
export function brokenTexture(THREE, N = 512) {
  const T = 2.4, G = 15, px = T / N, cell = T / G, rnd = (i, j, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(j + 1, 668265263) ^ Math.imul(k + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }, md = (v, n) => ((v % n) + n) % n, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const noise = (x, y, n, k) => { const X = x / T * n, Y = y / T * n, i = Math.floor(X), j = Math.floor(Y), f = sm(0, 1, X - i), g = sm(0, 1, Y - j), r = (a, b) => rnd(md(i + a, n), md(j + b, n), k); return (r(0, 0) * (1 - f) + r(1, 0) * f) * (1 - g) + (r(0, 1) * (1 - f) + r(1, 1) * f) * g; };
  const cells = (x, y, n, k, o) => { const w = T / n, X = x / w, Y = y / w, i = Math.floor(X), j = Math.floor(Y); let d1 = 1e9, d2 = 1e9, a = 0, b = 0, ax = 0, ay = 0; const P = []; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const u = md(i + p, n), v = md(j + q, n), cx = i + p + 0.12 + 0.76 * rnd(u, v, k), cy = j + q + 0.12 + 0.76 * rnd(u, v, k + 1), d = (cx - X) ** 2 + (cy - Y) ** 2; P.push(cx, cy); if (d < d1) { d1 = d; ax = cx; ay = cy; a = u; b = v; } }
    for (let q = 0; q < P.length; q += 2) { const ex = P[q] - ax, ey = P[q + 1] - ay, l = Math.hypot(ex, ey); if (l > 1e-6) d2 = Math.min(d2, ((P[q] + ax) / 2 - X) * ex / l + ((P[q + 1] + ay) / 2 - Y) * ey / l); } o[0] = d2 * w; o[1] = a; o[2] = b; o[3] = Math.sqrt(d1) * w; return o; }; // (metres to the edge, which cell, metres to its middle)
  const D = new Uint8Array(N * N * 4), A = [0, 0, 0, 0], S = [0, 0, 0, 0], row = j => { for (let i = 0; i < N; i++) { const x = (i + 0.5) * px, y = (j + 0.5) * px, wx = (noise(x, y, 40, 3) - 0.5) * 0.05 + (noise(x, y, 120, 4) - 0.5) * 0.02, wy = (noise(x, y, 40, 5) - 0.5) * 0.05 + (noise(x, y, 120, 6) - 0.5) * 0.02; cells(x + wx, y + wy, G, 11, A);
    const id = rnd(A[1], A[2], 21), wide = 0.0024 + 0.0045 * noise(x, y, 9, 8), gap = 1 - sm(wide * 0.5, wide * 2.4, A[0]), sunk = 0.28 * rnd(A[1], A[2], 22) ** 2, lost = sm(0.5, 0.62, noise(x, y, 4, 31) * 0.72 + id * 0.36), rag = A[0] + (noise(x, y, 90, 9) - 0.5) * 0.012; cells(x, y, 104, 41, S);
    const stone = Math.max(0, 1 - (S[3] / 0.015) ** 2) * (0.4 + 0.6 * rnd(S[1], S[2], 43)), hole = lost * sm(-0.004, 0.02, rag + (lost > 0.98 ? 0.03 : 0)) * (0.82 + 0.18 * noise(x, y, 20, 12) - 0.24 * stone), o = (j * N + i) * 4; // (two lost plates side by side are one hole)
    D[o] = Math.round(255 * Math.min(1, Math.max(gap, sunk))); D[o + 1] = Math.round(255 * Math.max(0, Math.min(1, hole))); D[o + 2] = Math.round(255 * rnd(A[1], A[2], 23)); D[o + 3] = Math.round(255 * stone * (0.5 + 0.5 * rnd(S[1], S[2], 44))); } };
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  t.userData.ready = (async () => { for (let j = 0; j < N; j++) { row(j); if (j % 12 === 11) await pause(); } t.needsUpdate = true; })(); return t; // (a few rows at a time: whole asphalt till then)
}
// after a street's strip is laid (index.html ribbon): from: the first of its vertices; hw: half the asphalt's width there (m); s0, L: where along its piece the strip's uv began and how long it is
export function seams(gb, from, hw, s0, L) { const U = gb.uv.a, C = gb.c.a; for (let i = from, n = gb.p.length / 3; i < n; i++) { const a = U[i * 2 + 1] * 7 - s0; C[i * 3 + 1] = 2 + Math.max(0, hw - Math.abs(U[i * 2] * 7)); C[i * 3 + 2] = 2 + Math.max(0, Math.min(30, a, L - a)); } }
export function paintEdges(gb) { // (tables of plain numbers: every sidewalk and slab goes through here while the streets stream in, and Maps took five times as long)
  const P = gb.p.a, V = gb.p.length / 3, E = new Float32Array(V * 3).fill(9), id = new Int32Array(V); let size = 16; while (size < V * 2) size *= 2; const mask = size - 1;
  const QX = new Int32Array(V), QZ = new Int32Array(V), at = new Int32Array(size).fill(-1); let n = 0;
  for (let i = 0; i < V; i++) { const x = Math.round(P[i * 3] * 400), z = Math.round(P[i * 3 + 2] * 400); let h = Math.imul(x, 73856093) ^ Math.imul(z, 19349663); h = (h ^ (h >>> 15)) & mask; while (at[h] >= 0 && (QX[at[h]] !== x || QZ[at[h]] !== z)) h = (h + 1) & mask; if (at[h] < 0) { QX[n] = x; QZ[n] = z; at[h] = n; id[i] = n++; } else id[i] = at[h]; }
  const A = new Int32Array(size).fill(-1), B = new Int32Array(size), N = new Int32Array(size), slot = new Int32Array(V).fill(-1); // (one side per corner: at most V of them)
  const steep = i => { const a = i * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2], y = uz * vx - ux * vz, x = uy * vz - uz * vy, z = ux * vy - uy * vx; return y * y < 0.25 * (x * x + y * y + z * z); }; // a slab's skirt down into the ground: the slab ends where it starts
  for (let i = 0, up = true; i < V; i++) { if (i % 3 === 0) up = !steep(i); if (!up) continue; let a = id[i], b = id[i % 3 === 2 ? i - 2 : i + 1]; if (a > b) { const t = a; a = b; b = t; } let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ (h >>> 15)) & mask; while (A[h] >= 0 && (A[h] !== a || B[h] !== b)) h = (h + 1) & mask; A[h] = a; B[h] = b; N[h]++; slot[i] = h; }
  for (let a = 0; a < V; a++) { if (slot[a] < 0 || N[slot[a]] !== 1) continue; const e = a % 3, t = a - e, b = t + (e + 1) % 3, c = t + (e + 2) % 3, ex = P[b * 3] - P[a * 3], ez = P[b * 3 + 2] - P[a * 3 + 2], l = Math.hypot(ex, ez); E[a * 3 + e] = E[b * 3 + e] = 0; E[c * 3 + e] = l > 1e-4 ? Math.abs(ex * (P[c * 3 + 2] - P[a * 3 + 2]) - ez * (P[c * 3] - P[a * 3])) / l : 9; }
  return E;
}
