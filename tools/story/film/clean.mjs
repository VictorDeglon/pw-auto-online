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
];
const met = new Set(); export const cut = () => CUTS.map(([n]) => [n, met.has(n)]);
export function clean(gl) { const was = gl.shaderSource; gl.shaderSource = function (s, t) { for (const [n, a, b] of CUTS) if (t.includes(a)) { met.add(n); t = t.replace(a, b); } return was.call(this, s, t); }; }
