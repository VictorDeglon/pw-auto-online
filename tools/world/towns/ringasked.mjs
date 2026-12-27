// What the ring asks of shared files, as exact replacements that say so when the text they stand on has changed:
//   node tools/world/towns/ringasked.mjs                    can each still be made?
//   node tools/world/towns/ringasked.mjs --write [ROOT]     make them, here or in a copy at ROOT
// bark: a trunk that isn't a painted pipe. The furrows are half as deep again and followed to 18 m; the view is marched along the trunk's own curve, so where the line of sight
// leaves the bark without meeting it there is nothing, and a trunk's outline is as rough as its face; a ridge keeps the sun out of the crack beside it; the cracks are dark
// because no light gets in, not because the photograph's own shadows are printed on them. About thirty lookups within 3 m, a third of that at 10 m, none past 18.
import { readFileSync, writeFileSync } from 'fs'; import { resolve, dirname, join } from 'path'; import { fileURLToPath } from 'url';
const V = 'src/nature/vegetation.js', P = 'src/nature/proctrees.js';
export const ASKED = [
  [P, 'grey: [0, 0.02], gum: [1, 0.005], syc: [2, 0.006], manz: [3, 0.008], brown: [4, 0.012], pine: [5, 0.022], birch: [1, 0.004]', 'grey: [0, 0.03], gum: [1, 0.007], syc: [2, 0.009], manz: [3, 0.011], brown: [4, 0.019], pine: [5, 0.034], birch: [1, 0.005]'],
  [V, 'vec3 barkG = vec3(0.0); vec2 bkA', 'vec3 barkG = vec3(0.0), barkL = vec3(0.0); float barkSun = 1.0, barkAo = 1.0; vec2 bkA'],
  [V, `min(vLay.z * 1e-4, 0.03 / max(length(U), 1e-3)), near = 1.0 - smoothstep(4.0, 9.0, dist);`, `min(vLay.z * 1e-4, 0.045 / max(length(U), 1e-3)), near = 1.0 - smoothstep(9.0, 18.0, dist);`],
  [V, `    vec3 V = normalize(vViewPosition), s = -(V - N * dot(V, N)) / max(dot(V, N), 0.3) * deep * near; vec2 st = vec2(dot(s, U), dot(s, W)) / 9.0; float h = 1.0, was = 1.0, b = BARKH(uv), pb = b;
    for (int i = 0; i < 9 && b < h; i++) { was = h; pb = b; h -= 1.0 / 9.0; uv += st; b = BARKH(uv); }
    float k = (b - h) / max((b - h) + (was - pb), 1e-3); uv -= st * clamp(k, 0.0, 1.0);
  }`, `    vec3 V = normalize(vViewPosition), s = N * dot(V, N) - V; float sl = max(length(s), 1e-3), L = min(sl / max(dot(V, N), 0.05), 5.0), dp = deep * near; s /= sl; vec2 su = vec2(dot(s, U), dot(s, W));
    float kap = min(length((dot(s, r1) * dFdx(N) + dot(s, r2) * dFdy(N)) / det), 40.0), q = 1.0 / (L * L) - 2.0 * kap * dp, X = q > 0.0 ? (1.0 / L - sqrt(q)) / max(kap, 1e-3) : 2.0 / (kap * L); if (kap < 0.02) X = L * dp; // (how the trunk curves away along the line of sight, and how far that runs inside the bark)
    float n = dist < 3.0 ? 20.0 : dist < 8.0 ? 12.0 : 7.0, x = 0.0, h = 1.0, was = 1.0, b = BARKH(uv), pb = b; vec2 u0 = uv; for (int i = 0; i < 20; i++) { if (b >= h || x >= X) break; was = h; pb = b; x += X / n; h = 1.0 - (x / L - 0.5 * kap * x * x) / dp; uv = u0 + su * x; b = BARKH(uv); }
    if (b < h - 0.02 && q <= 0.0 && dist < 12.0) discard;                                    // past the edge: between two ridges, sky
    uv -= su * X / n * clamp((b - h) / max((b - h) + (was - pb), 1e-3), 0.0, 1.0);
  }`],
  [V, `barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * deep * on; float g = length(barkG);`, `barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * deep * on; float fine = 1.0 - smoothstep(2.0, 5.0, dist), grain = 0.0; if (fine > 0.0 && vLay.w > 0.5) { // the wood's own grain, a hand's breadth away
    vec2 q = uv * vec2(3.7, 2.9) + 0.37, d = e * 2.0;
#define BARKF(o) textureGrad(uArr, vec3(q + (o), vLay.x), gx * 3.7, gy * 3.7).a
    grain = BARKF(vec2(0.0)); barkG += (U * (BARKF(vec2(d.x, 0.0)) - grain) / d.x * 3.7 + W * (BARKF(vec2(0.0, d.y)) - grain) / d.y * 2.9) * deep * 0.07 * fine; grain = (grain - 0.5) * fine; }
  if (near > 0.0 && vLay.w > 0.5) { barkL = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float lz = dot(barkL, N); if (lz > 0.03) { vec3 lt = (barkL - N * lz) / max(lz, 0.16) * deep; vec2 lu = vec2(dot(lt, U), dot(lt, W)); float sh = 0.0; for (int i = 1; i <= 6; i++) { float r = float(i) / 6.0 * (1.0 - h0); sh = max(sh, (BARKH(uv + lu * r) - h0 - r) * 5.0 / (0.35 + 2.0 * r)); } barkSun = 1.0 - clamp(sh, 0.0, 1.0) * near; } } // the ridges' shadows in the cracks
  barkAo = vLay.w > 0.5 ? mix(1.0, 0.3 + 0.75 * smoothstep(0.02, 0.7, h0), on) : 1.0; float g = length(barkG);`],
  [V, `if (vLay.w > 0.5) t.rgb *= mix(1.0, 0.5 + 0.62 * smoothstep(0.08, 0.62, h0), on);`, `if (vLay.w > 0.5) t.rgb *= mix(1.0, mix(0.5 + 0.62 * smoothstep(0.08, 0.62, h0), 1.12 - 0.22 * h0 + 0.3 * grain, near), on);`],
  [V, `          RE_Direct_Physical(directLight, geometryPosition,`, `          \${pack ? 'if (vLay.y < 0.5) { IncidentLight bl = directLight; if (dot(bl.direction, barkL) > 0.999) bl.color *= barkSun; bl.color *= 0.6 + 0.4 * barkAo; RE_Direct_Physical(bl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); return; }' : ''}
          RE_Direct_Physical(directLight, geometryPosition,`],
  [V, `      .replace('#include <lights_fragment_end>', \`#include <lights_fragment_end>\n`, `      .replace('#include <lights_fragment_end>', \`#include <lights_fragment_end>\n        \${pack ? 'reflectedLight.indirectDiffuse *= barkAo; reflectedLight.indirectSpecular *= barkAo * barkAo;' : ''}\n`],
  [V, `'nearveg11'`, `'nearveg12'`],
];
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const i = process.argv.indexOf('--write'), root = resolve(i > 0 && process.argv[i + 1] || join(dirname(fileURLToPath(import.meta.url)), '../../..')), T = new Map(); let bad = 0; for (const [f, a, b] of ASKED) { const s = T.get(f) ?? readFileSync(join(root, f), 'utf8'), n = s.split(a).length - 1; if (n !== 1) { bad++; console.log(s.includes(b) ? 'made already' : 'CANNOT', f, JSON.stringify(a.slice(0, 80)), n); T.set(f, s); continue; } T.set(f, s.replace(a, () => b)); } if (i > 0 && !bad) for (const [f, s] of T) writeFileSync(join(root, f), s); console.log(ASKED.length, 'replacements,', bad, 'cannot be made', i > 0 && !bad ? '- written to ' + root : ''); process.exit(bad ? 1 : 0); }
