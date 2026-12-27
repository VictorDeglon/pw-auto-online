// What the ring asks of shared files, as exact replacements that say so when the text they stand on has changed:
//   node tools/world/towns/ringasked.mjs [SET ...]                 can each still be made? SET: bark, pools, things, stalls, crowns (all of them if none is named)
//   node tools/world/towns/ringasked.mjs [SET ...] --write [ROOT]  make them, here or in a copy at ROOT
// ringgame.mjs serves them to the running game without writing them anywhere.
// pools: the swimming pools the survey missed, dug like the rest (ring.js, `pools`).   things: small things of streetmodels.js where a town wants them (`things`: the cart corrals)
// bark: a trunk that isn't a painted pipe. The furrows are half as deep again and followed to 18 m; the view is marched along the trunk's own curve, so where the line of sight
// leaves the bark without meeting it there is nothing, and a trunk's outline is as rough as its face; a ridge keeps the sun out of the crack beside it; the cracks are dark
// because no light gets in, not because the photograph's own shadows are printed on them. About thirty lookups within 3 m, a third of that at 10 m, none past 18.
import { readFileSync, writeFileSync } from 'fs'; import { resolve, dirname, join } from 'path'; import { fileURLToPath } from 'url';
const V = 'src/nature/vegetation.js', P = 'src/nature/proctrees.js', I = 'index.html', T = 'src/world/towns/index.js', K = 'src/world/parking.js', N = 'src/nature/placement.js';
export const bark = [
  [P, 'grey: [0, 0.02], gum: [1, 0.005], syc: [2, 0.006], manz: [3, 0.008], brown: [4, 0.012], pine: [5, 0.022], birch: [1, 0.004]', 'grey: [0, 0.03], gum: [1, 0.007], syc: [2, 0.009], manz: [3, 0.011], brown: [4, 0.019], pine: [5, 0.034], birch: [1, 0.005]'],
  [V, 'vec3 barkG = vec3(0.0); vec2 bkA', 'vec3 barkG = vec3(0.0), barkL = vec3(0.0); float barkSun = 1.0, barkAo = 1.0; vec2 bkA'],
  [V, `min(vLay.z * 1e-4, 0.03 / max(length(U), 1e-3)), near = 1.0 - smoothstep(4.0, 9.0, dist);`, `min(vLay.z * 1e-4, 0.045 / max(length(U), 1e-3)), near = 1.0 - smoothstep(9.0, 18.0, dist); `],
  [V, `    vec3 V = normalize(vViewPosition), s = -(V - N * dot(V, N)) / max(dot(V, N), 0.3) * deep * near; vec2 st = vec2(dot(s, U), dot(s, W)) / 9.0; float h = 1.0, was = 1.0, b = BARKH(uv), pb = b;
    for (int i = 0; i < 9 && b < h; i++) { was = h; pb = b; h -= 1.0 / 9.0; uv += st; b = BARKH(uv); }
    float k = (b - h) / max((b - h) + (was - pb), 1e-3); uv -= st * clamp(k, 0.0, 1.0);
  }`, `    vec3 V = normalize(vViewPosition), s = N * dot(V, N) - V; float sl = max(length(s), 1e-3), L = min(sl / max(dot(V, N), 0.05), 5.0), dp = deep * near; s /= sl; vec2 su = vec2(dot(s, U), dot(s, W));
    float kap = min(length((dot(s, r1) * dFdx(N) + dot(s, r2) * dFdy(N)) / det), 40.0), q = 1.0 / (L * L) - 2.0 * kap * dp, X = q > 0.0 ? (1.0 / L - sqrt(q)) / max(kap, 1e-3) : 2.0 / (kap * L); if (kap < 0.02) X = L * dp; // (how the trunk curves away along the line of sight, and how far that runs inside the bark)
    float n = dist < 3.0 ? 20.0 : dist < 8.0 ? 12.0 : 7.0, x = 0.0, h = 1.0, was = 1.0, b = BARKH(uv), pb = b; vec2 u0 = uv; for (int i = 0; i < 20; i++) { if (b >= h || x >= X) break; was = h; pb = b; x += X / n; h = 1.0 - (x / L - 0.5 * kap * x * x) / dp; uv = u0 + su * x; b = BARKH(uv); }
    uv -= su * X / n * clamp((b - h) / max((b - h) + (was - pb), 1e-3), 0.0, 1.0);
  }`],
  [V, `barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * deep * on; float g = length(barkG);`, `barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * deep * on; float fine = 1.0 - smoothstep(2.0, 5.0, dist), grain = 0.0; if (fine > 0.0 && vLay.w > 0.5) { // the wood's own grain, a hand's breadth away
    vec2 q = uv * vec2(3.7, 2.9) + 0.37, d = e * 2.0;
#define BARKF(o) textureGrad(uArr, vec3(q + (o), vLay.x), gx * 3.7, gy * 3.7).a
    grain = BARKF(vec2(0.0)); barkG += (U * (BARKF(vec2(d.x, 0.0)) - grain) / d.x * 3.7 + W * (BARKF(vec2(0.0, d.y)) - grain) / d.y * 2.9) * deep * 0.07 * fine; grain = (grain - 0.5) * fine; }
  if (near > 0.0 && vLay.w > 0.5) { barkL = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float lz = dot(barkL, N); if (lz > 0.03) { vec3 lt = (barkL - N * lz) / max(lz, 0.16) * deep; vec2 lu = vec2(dot(lt, U), dot(lt, W)); float sh = 0.0; for (int i = 1; i <= 6; i++) { float r = float(i) / 6.0 * (1.0 - h0); sh = max(sh, (BARKH(uv + lu * r) - h0 - r) * 3.2 / (0.35 + 2.0 * r)); } barkSun = 1.0 - 0.78 * clamp(sh, 0.0, 1.0) * near * smoothstep(0.03, 0.4, lz); } } // the ridges' shadows in the cracks
  barkAo = vLay.w > 0.5 ? mix(1.0, 0.46 + 0.58 * smoothstep(0.0, 0.6, h0), on) : 1.0; float g = length(barkG) * (vLay.w > 0.5 ? 1.5 : 1.0);`],
  [V, `if (vLay.w > 0.5) t.rgb *= mix(1.0, 0.5 + 0.62 * smoothstep(0.08, 0.62, h0), on);`, `if (vLay.w > 0.5) t.rgb *= mix(1.0, mix(0.5 + 0.62 * smoothstep(0.08, 0.62, h0), 1.12 - 0.22 * h0 + 0.3 * grain, near), on);`],
  [V, `          RE_Direct_Physical(directLight, geometryPosition,`, `          \${pack ? 'if (vLay.y < 0.5) { IncidentLight bl = directLight; if (dot(bl.direction, barkL) > 0.999) bl.color *= barkSun; bl.color *= 0.8 + 0.2 * barkAo; RE_Direct_Physical(bl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); return; }' : ''}
          RE_Direct_Physical(directLight, geometryPosition,`],
  [V, `      .replace('#include <lights_fragment_end>', \`#include <lights_fragment_end>\n`, `      .replace('#include <lights_fragment_end>', \`#include <lights_fragment_end>\n        \${pack ? 'reflectedLight.indirectDiffuse *= barkAo; reflectedLight.indirectSpecular *= barkAo * barkAo;' : ''}\n`],
  [V, `'nearveg11'`, `'nearveg12'`],
];
export const pools = [
  [T, 'export const townStands = ', 'export const townPools = () => TOWNS.flatMap(T => T.pools || []); // swimming pools the map has not got, [[x, z, length, width, turn], ...]: dug and filled like the rest\nexport const townStands = '],
  [I, 'townLots, townStands,', 'townLots, townStands, townPools,'],
  [I, 'if (D.pools) { const P = dedupePools(D.pools);', 'for (const p of townPools()) (D.pools ||= []).push(p);\nif (D.pools) { const P = dedupePools(D.pools);'],
];
export const things = [
  [T, 'export const townLots = ', 'export const townThings = () => TOWNS.flatMap(T => T.things || []); // things of src/world/streetmodels.js in a set place, [[model, x, z, turn, { tint, s, y }], ...]\nexport const townLots = '],
  [I, 'townRebuilt, townClears,', 'townRebuilt, townThings, townClears,'],
  [I, 'PLAN.store(b); LIFE.warm(camera.position.x, camera.position.z);', 'PLAN.store(b); for (const q of townThings()) LIFE.put(...q); LIFE.warm(camera.position.x, camera.position.z);'],
];
export const stalls = [ // the paint in a car park: a row's long line only as far as there are stalls in it (it ran on across the lot, and beyond it wherever a lot isn't a rectangle), and where the cars' noses meet, not across the mouths of the stalls
  [K, `let ra = 1e9, rb = -1e9; // the module's`, `const nose = new Set(); let ra = 1e9, rb = -1e9; // the module's`],
  [K, `const vr = v + side * SD, aisleV`, `const row = new Set(), vr = v + side * SD, aisleV`],
  [K, `H.paint(lx, lz, vx, vz, SD, 0.12);`, `H.paint(lx, lz, vx, vz, SD, 0.12); { const k = Math.round((u - u0 - 1) / SW); row.add(k); nose.add(k); }`],
  [K, `        const [bx, bz] = P((u0 + u1) / 2, side ? vr + SD : vr); // the row's back line (where noses meet)
        if (lot.stalls.length) H.paint(bx, bz, ux, uz, u1 - u0 - 2, 0.12);
      }`, `        for (const k of row) if (!row.has(k + 1)) { const [x, z] = P(u0 + 1 + (k + 1) * SW, vr + SD / 2); H.paint(x, z, vx, vz, SD, 0.12); } // (the last stall of a run has a line on its far side too)
      }
      for (const k of nose) { if (nose.has(k - 1)) continue; let n = k + 1; while (nose.has(n)) n++; const [x, z] = P(u0 + 1 + (k + n) * SW / 2, v + SD); H.paint(x, z, ux, uz, (n - k) * SW, 0.12); } // where the noses meet: one line, as long as the stalls beside it`],
];
export const crowns = [ // a tree beside a building is as big as its place lets it be: its kind's least height (a gum's is 18 m) took no notice of a wall two metres away, and the crown came out through the roof
  [N, `reject: w.reject, water: w.water || null };`, `reject: w.reject, water: w.water || null,
    room(x, z, far) { let m = far; if (!w.cgrid || !w.polys) return m; const seen = new Set(); for (let a = Math.floor((x - far) / w.CELL); a <= Math.floor((x + far) / w.CELL); a++) for (let b = Math.floor((z - far) / w.CELL); b <= Math.floor((z + far) / w.CELL); b++) { const c = w.cgrid.get(w.ckey(a, b)); if (c) for (const i of c.b) { if (seen.has(i)) continue; seen.add(i); const P = w.polys[i], p = P.p; if (!p || x < P.minx - m || x > P.maxx + m || z < P.minz - m || z > P.maxz + m) continue; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { const dx = p[k] - p[j], dz = p[k + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t)); } } } return m; } }; // metres to the nearest building, as far as \`far\``],
  [N, `  const t0 = TINT[want] || TINT[sp] || [1, 1, 1],`, `  if (ctx.room && !low && TREE_SPECIES.has(want)) { const R = V.width * scale * 0.43, d = ctx.room(x, z, R + 0.7) - 0.7; if (d < R) { scale *= Math.max(0, d) / R; if (V.height * scale < Math.min(2.2, 0.6 * (MINH[want] || 4))) return null; } } // (0.7: the eaves)
  const t0 = TINT[want] || TINT[sp] || [1, 1, 1],`],
];
export const SETS = { bark, pools, things, stalls, crowns };
// the files with the asked changes made: { text: Map(file -> text), bad: how many could not be }
export function made(names, root, say = console.log) { const F = new Map(); let bad = 0; for (const n of names) for (const [f, a, b] of SETS[n]) { const s = F.get(f) ?? readFileSync(join(root, f), 'utf8'), k = s.split(a).length - 1; F.set(f, s); if (s.includes(b)) { say(n + ': made already', f); continue; } if (k !== 1) { bad++; say(n + ': CANNOT', f, JSON.stringify(a.slice(0, 80)), k); continue; } F.set(f, s.replace(a, () => b)); } return { text: F, bad }; }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const A = process.argv.slice(2), i = A.indexOf('--write'), root = resolve(i >= 0 && A[i + 1] || join(dirname(fileURLToPath(import.meta.url)), '../../..')), names = A.filter(a => SETS[a]), use = names.length ? names : Object.keys(SETS), { text, bad } = made(use, root); if (i >= 0 && !bad) for (const [f, s] of text) writeFileSync(join(root, f), s); console.log(use.map(n => `${n} ${SETS[n].length}`).join(', '), '-', bad, 'cannot be made', i >= 0 && !bad ? '- written to ' + root : ''); process.exit(bad ? 1 : 0); }
