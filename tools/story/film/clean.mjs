// The film's surfaces are cleaner than the game's: seen this near and this sharp, a chipped edge reads as a torn one.  clean(gl): from here on every shader the page or the stage compiles goes through CUTS; cut(): which of them found their line
export const CUTS = [ // what it is, how it reads in the game's shader, how in the film
  ['a wall keeps its paint at its edges (surfaces.js, facades)', 'float eP = eW * (0.2 + 0.42 * eAge)', 'float eP = 0.0 * eW * (0.2 + 0.42 * eAge)'],
  ['and so does what is built from the kit (setkit.js)', 'sChip = (1.0 - smoothstep(sP - 0.04, sP, sN)) * step(0.004, sP);', 'sChip = 0.0;'], ['without the shadow of a chip', 'sRim = (1.0 - smoothstep(sP, sP + 0.08, sN)) * step(0.004, sP) - sChip;', 'sRim = 0.0;'],
  ['paint on the road has a straight edge (surfaces.js, lineMaterial)', '- 0.012 * f1 - 0.007 * f2', '- 0.002'],
  ['and lies flat', 'gRel = 0.0032 * skin', 'gRel = 0.0 * skin'],
  ['the asphalt ends in a line at the gutter (asphalt.js, asSpread)', 'run = max(0.0, run + 0.034 * (mid - 0.5) + 0.03 * (lump - 0.5) + 0.022 * (a - 0.5) + 0.012 * (b - 0.5) * near) * most;', 'run = 0.03 * most;'],
  ['as thick all along', 'w = 0.01 + 0.012 * lump; if (s > w * mix(0.8, 0.25 + 1.3 * b, near) + 0.35 * px)', 'w = 0.016; if (s > w * 0.8 + 0.35 * px)'],
  ["a curb's face is whole (surfaces.js, walks)", '0.34 * smoothstep(0.5, 1.0, hk) - n1', '-1.0'], ['and its top', '0.3 * (1.0 - smoothstep(0.05, 0.085, X)) - n1', '-1.0'], ["and the slabs' corners", 'step(sj, 0.3 + 0.25 * hs)', '0.0'],
  ['its broken edge catches no light', 'rel = mix(rel, 0.0012 + 0.009 * sqrt(max(0.0, 1.0 - (1.0 - up) * (1.0 - up))) + 0.003 * (b - 0.5) * near, on)', 'rel = mix(rel, 0.0012, on)'],
  ["a curb's edge is bevelled, not rolled: the roll's end is upright and glints", 'r = clamp((hk - 0.9) / 0.1, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));', 'r = clamp((hk - 0.9) / 0.1, 0.0, 1.0); gRel -= 0.003 * r;'], ['from above too', 'r = clamp(1.0 - (X - 0.05) / 0.016, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));', 'r = clamp(1.0 - (X - 0.05) / 0.016, 0.0, 1.0); gRel -= 0.003 * r;'],
  ["a joint is drawn, not cut", '- 0.009 * gJoint', '- 0.0 * gJoint'],
  ["the guardrail is steel without scabs of rust (towns/coast/depth.js)", 'sp = smoothstep(0.80 - 0.17 * salt, 0.85 - 0.15 * salt, sc) * near, rim = smoothstep(0.74 - 0.17 * salt, 0.81 - 0.17 * salt, sc) * (1.0 - sp) * near;', 'sp = 0.0, rim = 0.0;'], ['and its pits do not sparkle in a sun this low', 'kRel = -0.0004 * smoothstep(0.35, 0.05, pit) + 0.0011 * sp * (0.6 + 0.8 * pit) + 0.0004 * rim + 0.0012 * (dent - 0.5) * 0.4;', 'kRel = 0.0;'],
  ['paint on timber has not lifted', 'gone = smoothstep(-0.01, 0.02, lost - fl) * near, lift = smoothstep(-0.05, -0.012, lost - fl) * (1.0 - gone) * near;', 'gone = 0.0, lift = 0.0;'],
];
// The street's sun stands seven degrees up. three's shadow is let go of its caster by a margin, and along the ground that is half a metre: a man and a post stood beside their shadows.  Here each look into the map is held against the plane of the
// surface it falls on, at the middle of the texel it reads (src/cascades.js does it for a sun higher up), so a shadow begins at the foot of what throws it and softens the further it falls.  SPAN: how wide, high and deep the map is, in metres (shoot.js sets it so); radius: a turn of the spiral, another for every picture of a frame
export const SPAN = [124, 76, 419];
export const shade = span => [["a shadow begins at the foot of what throws it", 'float getShadow( sampler2D shadowMap, vec2 shadowMapSize,', `float sunSoft( sampler2D map, vec3 c, vec2 size, float turn ) {
  vec3 dx = dFdx(c), dy = dFdy(c), D = vec3(${span.map(v => v.toFixed(1)).join(', ')}); vec2 e = abs(c.xy - 0.5); if (max(e.x, e.y) > 0.4985 || c.z >= 1.0) return 1.0;
  float det = dx.x * dy.y - dx.y * dy.x; vec2 sl = abs(det) > 1e-18 ? vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / det : vec2(0.0); float st = length(sl * D.z / D.xy); if (st > 14.0) { sl *= 14.0 / st; st = 14.0; }
  float eps = (0.018 + 0.0035 * st) / D.z, a0 = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + turn), n = 0.0, zb = 0.0;
  for (int i = 0; i < 10; i++) { float q = float(i), a = q * 2.39996323 + a0; vec2 p = (floor((c.xy + vec2(cos(a), sin(a)) * (q / 10.0) * 0.36 / D.xy) * size) + 0.5) / size; float d = unpackRGBAToDepth(texture2D(map, p)); if (d < c.z + dot(p - c.xy, sl) - eps) { n += 1.0; zb += d; } }
  if (n < 0.5) return 1.0; float r = clamp((c.z - zb / n) * D.z * 0.006, 0.03, 0.36), s = 0.0;
  for (int i = 0; i < 16; i++) { float q = float(i), a = q * 2.39996323 - a0; vec2 p = (floor((c.xy + vec2(cos(a), sin(a)) * sqrt((q + 0.5) / 16.0) * r / D.xy) * size) + 0.5) / size; s += step(c.z + dot(p - c.xy, sl) - eps, unpackRGBAToDepth(texture2D(map, p))); }
  return s / 16.0; }
float getShadow( sampler2D shadowMap, vec2 shadowMapSize,`], ['and is that', 'shadowCoord.z += shadowBias;', 'return sunSoft(shadowMap, shadowCoord.xyz, shadowMapSize, shadowRadius);']]; export const SHADE = shade(SPAN); // (the range's page has a smaller map: 44 by 44 by 199)
const met = new Set(); export const cut = () => [...CUTS, ...SHADE].map(([n]) => [n, met.has(n)]);
export function clean(gl, cuts = CUTS) { const was = gl.shaderSource; gl.shaderSource = function (s, t) { for (const [n, a, b] of cuts) if (t.includes(a)) { met.add(n); t = t.replace(a, b); } return was.call(this, s, t); }; }
// The game scatters what it can't afford to work out for every point (the soft edges of shadows, thinned hair, leaves that come and go) by a pattern that stands still on the screen. One picture hides it; a frame added up from several shows it, for it is the same in all of them:
// a weave over skin in half shade.  stir(gl): the pattern can be moved; stirred(i): and is, for the i-th picture of a frame
let J = [0, 0]; const WEAVE = /dot\(\s*(gl_FragCoord\.xy|p|floor\(p\))\s*,\s*vec2\(\s*0?\.06711056/g;
export const stirred = i => { J = i > 0 ? [i * 5.588238 % 64, i * 11.13 % 64] : [0, 0]; };
export function stir(gl) {
  const src = gl.shaderSource, use = gl.useProgram, at = new Map(); gl.shaderSource = function (s, t) { if (t.includes('gl_FragCoord') && t.includes('06711056') && t.includes('precision highp float;')) t = t.replace(WEAVE, (_, v) => `dot(${v} + filmJ, vec2(.06711056`).replace('precision highp float;', 'precision highp float;\nuniform highp vec2 filmJ;'); return src.call(this, s, t); };
  gl.useProgram = function (p) { use.call(this, p); if (!p) return; let l = at.get(p); if (l === undefined) at.set(p, l = this.getUniformLocation(p, 'filmJ')); if (l) this.uniform2f(l, J[0], J[1]); }; }
