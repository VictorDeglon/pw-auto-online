// Turns the aerial canopy detections (D.trees: x, z, sizeKind, radius) into plants of real Poway species.
//
// Ecology (what you actually see around Poway):
//  - Wild hillsides are chaparral (laurel sumac, chamise, scrub oak, toyon) and coastal sage scrub (buckwheat,
//    sagebrush, black sage) on decomposed granite, with prickly pear and chaparral yucca. Not woodland.
//  - Native trees only where there is water: coast live oaks along creek bottoms and canyons.
//  - Eucalyptus groves are planted (old windbreaks); the OSM "wood" polygons around town are mostly those.
//  - In town almost every tree is planted: olives, jacarandas, pepper trees, fan palms, gums, street oaks,
//    plus foundation shrubs and hedges.
// Species missing from the asset manifest fall back to the closest one that exists.

// Out of town the biome map (src/world/biomes.js) says which: the trees of the woodlands it has (live oaks in the
// canyons, sycamores down the creeks, pines in the mountains), the shrubs of its scrub.

import { pause } from '../pause.js';
import { pointInPoly } from '../world/treeFilter.js';
import { BIOME_PLANTS } from '../world/biomes.js';

export const TREE_SPECIES = new Set(['oak', 'olive', 'scruboak', 'slender', 'cypress', 'jacaranda', 'eucalyptus', 'palm_fan', 'palm_date', 'palm_queen', 'pepper', 'citrus', 'avocado', 'pine', 'sycamore', 'willow', 'arroyo', 'birch', 'crape', 'sapling']);
// the biomes whose canopy is trees (elsewhere a big crown in the survey is a tall shrub: scrub oak, laurel sumac)
const WOODS = new Set(['liveoak', 'engelmann', 'riparian', 'conifer', 'blackoak', 'torreypine', 'eucalyptus', 'grove', 'cypress', 'palm']);
// a biome of low, dry growth: no tree stands in it but where water gathers, or where someone lives and planted one
const LOW = new Set(['sage', 'maritime', 'chamise', 'chaparral', 'rock', 'desert', 'grass', 'wash', 'none', 'beach', 'marsh', '']), SHRUB_MAX = 3.8;
const FALLBACK = { willow: 'pepper', arroyo: 'scruboak', birch: 'slender', crape: 'olive', sapling: 'slender', pine: 'oak', sycamore: 'oak', iceplant: 'shrub', shrub: 'chap', bottlebrush: 'shrub', avocado: 'citrus', citrus: 'olive', cypress: 'slender', eucalyptus: 'slender', palm_fan: 'slender', palm_date: 'olive', palm_queen: 'palm_fan', opuntia: 'sage', yucca: 'sage', agave: 'sage', scruboak: 'chapbig', chapbig: 'chap', chap: 'sage', sage: 'scruboak', chamise: 'chap' }; // the scrub oak scan stands in for chaparral and sage until those are baked
// albedo tints (STYLE.md: a true, dusty green, never lime and never yellow-brown; measured against photos of Poway's trees: red about
// three quarters of green in linear light); chaparral reads dark olive, sage grey
export const TINT = {
  oak: [0.59, 0.73, 0.55], olive: [0.84, 0.90, 0.83], scruboak: [0.59, 0.71, 0.53], slender: [0.73, 0.86, 0.70], cypress: [0.69, 0.83, 0.70],
  jacaranda: [0.78, 0.91, 0.85], eucalyptus: [0.86, 0.92, 0.88], palm_fan: [0.80, 0.86, 0.72], palm_date: [0.81, 0.86, 0.74], palm_queen: [0.80, 0.86, 0.74], pepper: [0.80, 0.91, 0.81], /* the scanned palms are a touch lime for SoCal */
  bottlebrush: [0.72, 0.86, 0.74], citrus: [0.72, 0.87, 0.75], avocado: [0.66, 0.84, 0.68], pine: [0.72, 0.84, 0.77], sycamore: [0.81, 0.95, 0.75],
  willow: [0.82, 0.93, 0.76], arroyo: [0.76, 0.86, 0.73], birch: [0.80, 0.92, 0.74], crape: [0.76, 0.87, 0.73], sapling: [0.78, 0.89, 0.73],
  chapbig: [0.81, 0.91, 0.79], chap: [0.80, 0.88, 0.79], sage: [1, 1, 0.97], chamise: [1, 1, 0.96], opuntia: [1, 1, 1], yucca: [1, 1, 1], agave: [1, 1, 1],
};
// max height (m) a species is allowed to reach when scaled to fit the photo canopy
const MAXH = { willow: 15, arroyo: 7.5, birch: 13, crape: 6.5, sapling: 4.2, pine: 34, sycamore: 22, bottlebrush: 2.5, citrus: 6, avocado: 9, oak: 16, olive: 9, scruboak: 6, slender: 12, cypress: 16, jacaranda: 14, eucalyptus: 36, palm_fan: 26, palm_date: 14, palm_queen: 14, pepper: 13, chapbig: 4.2, chap: 3, sage: 1.6, opuntia: 1.6, yucca: 4, agave: 2 };
const MINS = { chap: 1.0 }; // the scans of these are small; never shrink them further
// mature heights (m): a street tree here is usually full grown; the photo's canopy can understate it
const MINH = { willow: 8, arroyo: 3.6, birch: 6.5, crape: 3.4, sapling: 2.2, pine: 10, sycamore: 8, citrus: 3.5, avocado: 4, eucalyptus: 18, oak: 9, olive: 5.5, jacaranda: 9, pepper: 8, slender: 7, cypress: 9, scruboak: 3 };

// palms grow to their species' height, whatever the model's own: Mexican fan palms tower over the houses
const PALMH = { palm_fan: [10, 22], palm_date: [7, 13], palm_queen: [8, 13] };
export function palmScale(sp, V, rnd) { const h = PALMH[sp] || PALMH.palm_fan; return (h[0] + (h[1] - h[0]) * rnd()) / Math.max(1, V.height); }

// a species this session has, or the nearest stand-in for it (FALLBACK), or null
export function resolveSpecies(lib, n) { let k = n, guard = 0; while (!lib.species.has(k) && FALLBACK[k] && guard++ < 4) k = FALLBACK[k]; return lib.species.has(k) ? k : null; }
export function pickW(rnd, table) { // [[name, weight], ...]
  let t = 0; for (const e of table) t += e[1];
  let r = rnd() * t; for (const e of table) { r -= e[1]; if (r <= 0) return e[0]; }
  return table[table.length - 1][0];
}

const CONTEXTS = new WeakMap(); // one per world description: the valley map and the building grid take a second to build
export function makeContext(D, w) {
  let c = CONTEXTS.get(w); if (!c) CONTEXTS.set(w, c = buildContext(D, w)); return c;
}
// metres from (x, z) to the nearest building, as far as `far`; w: { polys, cgrid, ckey, CELL }, the solid shapes by square (index.html); what is lower than `over` doesn't count
export function roomIn(w) {
  return (x, z, far, over = -1e9) => { let m = far; if (!w.cgrid || !w.polys) return m; const seen = new Set(); for (let a = Math.floor((x - far) / w.CELL); a <= Math.floor((x + far) / w.CELL); a++) for (let b = Math.floor((z - far) / w.CELL); b <= Math.floor((z + far) / w.CELL); b++) { const c = w.cgrid.get(w.ckey(a, b)); if (c) for (const i of c.b) { if (seen.has(i)) continue; seen.add(i); const P = w.polys[i], p = P.p; if (!p || P.wall || P.top < over || x < P.minx - m || x > P.maxx + m || z < P.minz - m || z > P.maxz + m) continue; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { const dx = p[k] - p[j], dz = p[k + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t)); } } } return m; };
}
function buildContext(D, w) {
  // built-up density: building centroids on a 50 m grid, summed over 150 m boxes
  const BG = 50, bg = new Map();
  for (const b of D.buildings) { const p = b[2]; let x = 0, z = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { x += p[i * 2]; z += p[i * 2 + 1]; } const k = Math.floor(x / n / BG) * 100000 + Math.floor(z / n / BG); bg.set(k, (bg.get(k) || 0) + 1); }
  const built = (x, z) => { const gx = Math.floor(x / BG), gz = Math.floor(z / BG); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += bg.get((gx + a) * 100000 + gz + b) || 0; return s; };
  // valley depth: height minus the mean over ~220 m, on a 40 m grid (negative = creek bottom / canyon floor)
  const VG = 40; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < D.trees.length; i += 4) { x0 = Math.min(x0, D.trees[i]); x1 = Math.max(x1, D.trees[i]); z0 = Math.min(z0, D.trees[i + 1]); z1 = Math.max(z1, D.trees[i + 1]); }
  x0 -= 200; z0 -= 200; x1 += 200; z1 += 200;
  const nx = Math.ceil((x1 - x0) / VG) + 1, nz = Math.ceil((z1 - z0) / VG) + 1;
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = w.heightAt(x0 + i * VG, z0 + j * VG);
  const blur = (src, r) => { // separable box blur
    const a = new Float32Array(src.length), b = new Float32Array(src.length);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const ii = i + k; if (ii < 0 || ii >= nx) continue; s += src[j * nx + ii]; c++; } a[j * nx + i] = s / c; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const jj = j + k; if (jj < 0 || jj >= nz) continue; s += a[jj * nx + i]; c++; } b[j * nx + i] = s / c; }
    return b;
  };
  const M = blur(H, 3);
  const valley = (x, z) => { const i = Math.round((x - x0) / VG), j = Math.round((z - z0) / VG); if (i < 0 || j < 0 || i >= nx || j >= nz) return 0; return H[j * nx + i] - M[j * nx + i]; };
  const areaKind = (x, z) => {
    const c = w.areaBins.get(w.ckey(Math.floor(x / w.AB), Math.floor(z / w.AB))); if (!c) return -1;
    for (const ai of c.a) { const A = w.areas[ai]; if (A.k !== 0 && pointInPoly(x, z, A.p)) return A.k; }
    return -1;
  };
  return { built, valley, areaKind, biome: w.biome || null, heightAt: w.groundAt || w.heightAt, slopeAt: w.slopeAt, reject: w.reject, water: w.water || null,
    room: roomIn(w) };
}

// one detection i (radius r) to a plant: picks the species, size and tint and adds it to veg. rnd: random numbers for this
// tree. Returns [species, instance index, is a tree] or null.
export function plantOne(D, i, r, ctx, veg, rnd) {
  const T = D.trees, x = T[i * 4], z = T[i * 4 + 1], kind = T[i * 4 + 2], sl = [0, 0];
  if (ctx.reject && ctx.reject(x, z)) return null; // on a road, sidewalk or shoulder
  const resolve = n => resolveSpecies(veg.lib, n);
  const urban = ctx.built(x, z) >= 3, area = ctx.areaKind(x, z), bk = ctx.biome ? ctx.biome(x, z) : '', BP = BIOME_PLANTS[bk];
  let sp, bt = null, low = false; // bt: the biome's tint; low: a shrub, whatever the size of the crown
  const wild = area === 1 && !!bk && bk !== 'grass' && LOW.has(bk) && (ctx.slopeAt(x, z, sl), Math.hypot(sl[0], sl[1]) > 0.14); // (a park's hillside)
  if (!urban && (area !== 1 || wild) && area !== 3 && area !== 6 && LOW.has(bk || '')) { // scrub and grass (STYLE.md: no trees in the scrub)
    const v = ctx.valley(x, z); ctx.slopeAt(x, z, sl); const steep = Math.hypot(sl[0], sl[1]), crown = kind !== 3 && r > 1.9, near = ctx.water ? ctx.water(x, z) : 1e9, water = (v < -4 || near < 12) && steep < 0.5; if (BP) bt = BP.tint;
    if (crown && water) sp = pickW(rnd, near < 12 ? [['arroyo', 7], ['sycamore', 2], ['oak', 1]] : v < -8 ? [['oak', 6], ['sycamore', 4], ['arroyo', 4]] : [['oak', 7], ['sycamore', 1], ['scruboak', 2], ['arroyo', 1]]);          // the creek bottoms and draws
    else if (crown && r > 2.6 && ctx.built(x, z) >= 1) sp = pickW(rnd, [['pepper', 4], ['eucalyptus', 4], ['oak', 4], ['olive', 2]]);        // round a ranch
    else if (crown && bk === 'grass' && r > 3.4 && steep < 0.3 && v < 0) sp = 'oak';                                                         // a lone oak in the hollow of a pasture
    else { low = true; sp = r > 1.3 ? pickW(rnd, bk === 'sage' || bk === 'maritime' || bk === 'grass' ? [['chapbig', 6], ['chap', 4], ['scruboak', 1]] : [['chapbig', 4], ['scruboak', 5], ['chamise', 3]]) : pickW(rnd, BP && BP.brush.length ? BP.brush : [['chap', 40], ['sage', 34], ['chapbig', 14], ['opuntia', 8], ['yucca', 4]]); }
  } else
  if (kind === 4) { // the woods, read off the photo (data/canopy.json): stands of one kind, gums along the old roads, oaks in the draws and on the hills
    const s = Math.sin(Math.floor(x / 58) * 127.1 + Math.floor(z / 58) * 311.7) * 43758.5453, st = s - Math.floor(s), low = ctx.valley(x, z) < -3; if (BP && !urban) bt = BP.tint;
    sp = pickW(rnd, bk === 'chamise' || bk === 'sage' ? [['scruboak', 5], ['oak', 3], ['chapbig', 4]] : low ? [['oak', 7], ['sycamore', 2], ['eucalyptus', 1]] : st < 0.45 ? [['eucalyptus', 8], ['oak', 1], ['pepper', 1]] : st < 0.8 ? [['oak', 7], ['pepper', 2], ['olive', 1]] : [['pepper', 4], ['eucalyptus', 3], ['oak', 3]]);
  } else if (area === 6) sp = pickW(rnd, [['eucalyptus', 6], ['oak', 3], ['scruboak', 1]]);              // groves (kind 2 is parking: nothing grows there)
  else if (urban || area === 1 || area === 3) {                                                     // planted
    const near = ctx.water ? ctx.water(x, z) : 1e9;
    if (near < 16 && kind !== 3) sp = pickW(rnd, r > 1.6 ? [['willow', 6], ['sycamore', 3], ['oak', 1]] : [['birch', 3], ['arroyo', 2], ['sapling', 1]]); // round a park's pond
    else if (kind === 3) sp = pickW(rnd, [['chap', 5], ['olive', 2], ['slender', 1], ['agave', 1]]);
    else if (kind === 0) sp = pickW(rnd, r < 1.2 ? [['sapling', 9], ['crape', 5], ['citrus', 5], ['slender', 3], ['olive', 3]] : [['crape', 13], ['birch', 6], ['olive', 15], ['jacaranda', 13], ['slender', 5], ['palm_fan', 18], ['pepper', 12], ['oak', 10], ['scruboak', 6], ['eucalyptus', 6], ['palm_date', 6], ['palm_queen', 7], ['citrus', 6]]);
    else sp = pickW(rnd, [['oak', 24], ['jacaranda', 16], ['eucalyptus', 26], ['pepper', 14], ['scruboak', 6], ['olive', 6], ['palm_fan', 8]]);
  } else {                                                                                          // wild
    const v = ctx.valley(x, z); ctx.slopeAt(x, z, sl); const steep = Math.hypot(sl[0], sl[1]);
    if (BP) bt = BP.tint;
    if (BP && WOODS.has(bk) && kind !== 3 && BP.trees.length) sp = pickW(rnd, BP.trees);           // a woodland's own trees
    else if (BP && kind === 3 && BP.brush.length) sp = pickW(rnd, BP.brush);                        // the scrub's own shrubs
    else if (v < -6 && steep < 0.35 && kind !== 3) sp = pickW(rnd, [['oak', 7], ['sycamore', 2], ['arroyo', 2], ['scruboak', 2], ['chapbig', 1]]); // creek bottoms
    else if (kind === 3) sp = pickW(rnd, [['chap', 40], ['sage', 34], ['chapbig', 14], ['opuntia', 8], ['yucca', 4]]);
    else if (kind === 0) sp = pickW(rnd, [['chapbig', 55], ['chap', 30], ['scruboak', 12], ['oak', 3]]);
    else sp = pickW(rnd, [['chapbig', 55], ['scruboak', 30], ['oak', 15]]);
  }
  const want = sp; sp = resolve(sp); if (!sp) return null; // shrubs drawn with a stand-in scan stay drive-through
  const lib = veg.lib.species.get(sp), vi = Math.floor(rnd() * lib.variants.length), V = lib.variants[vi];
  let scale = TREE_SPECIES.has(sp) && sp.startsWith('palm') ? palmScale(want, V, rnd) : (2 * r) / Math.max(0.3, V.width);
  scale = Math.min(scale, (low ? Math.min(SHRUB_MAX, MAXH[want] || SHRUB_MAX) : MAXH[want] || MAXH[sp] || 12) / Math.max(0.3, V.height));
  if (!low && MINH[want] && TREE_SPECIES.has(want)) scale = Math.max(scale, (MINH[want] * (0.85 + rnd() * 0.5)) / Math.max(0.3, V.height));
  scale = Math.max(scale, MINS[sp] || 0.5) * (0.92 + rnd() * 0.16);
  if ((low || !TREE_SPECIES.has(want)) && ctx.reject && ctx.reject(x, z, V.width * scale * 0.5 + 0.3)) return null; // a shrub's crown mustn't reach over a road or a walk
  if (!low && TREE_SPECIES.has(want)) { scale = fitCrown(ctx, sp, V, x, z, scale, Math.min(2.2, 0.6 * (MINH[want] || 4))); if (!scale) return null; }
  const t0 = TINT[want] || TINT[sp] || [1, 1, 1], tint = bt ? [t0[0] * bt[0], t0[1] * bt[1], t0[2] * bt[2]] : t0, b = 0.88 + rnd() * 0.24, h = rnd() * 0.08 - 0.04;
  const y = rootY(ctx.heightAt, x, z, sp, scale, V) - 0.08 * scale;
  const instIdx = veg.n(sp);
  veg.add(sp, x, y, z, rnd() * Math.PI * 2, scale, vi, [tint[0] * b * (1 + h), tint[1] * b, tint[2] * b * (1 - h)]);
  return [sp, instIdx, !low && TREE_SPECIES.has(want)];
}
// a tree beside a house grows no wider than the room it has: its scale, less where the crown would go through a roof, or 0 when what is left is under `least` metres high. A palm's crown may
// stand over a roof it clears (0.7: the eaves)
export function fitCrown(ctx, sp, V, x, z, scale, least = 2.2) {
  if (!ctx.room || !TREE_SPECIES.has(sp)) return scale; const R = V.width * scale * 0.43, H = V.height * scale, d = ctx.room(x, z, R + 0.7, sp.startsWith('palm') ? ctx.heightAt(x, z) + H * 0.62 : -1e9) - 0.7; if (d >= R) return scale;
  const s = scale * Math.max(0, d) / R; return V.height * s < least ? 0 : s;
}
// where a plant's foot goes: the lowest ground under its trunk, so no trunk stands on air on a slope. A palm's trunk
// can lean out from its model's origin, and a scan can start a little above it or stand on the roots it was dug up with (a palm's skirt of them is 0.3 to 0.5 m high: it goes under, and the swell of the
// trunk with it, so it comes out of the ground as a palm does). SUNK: how much of a model's height that is
export const SUNK = { jacaranda: 0.035, palm_queen: 0.036, palm_fan: 0.036, palm_date: 0.024 };
export function rootY(groundAt, x, z, sp, scale, V) {
  const palm = sp.startsWith('palm'), H = V ? V.height * scale : 6, R = Math.min(2, Math.max(0.35, palm ? H * 0.1 : Math.min(H * 0.04, 0.9)));
  let y = groundAt(x, z); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; y = Math.min(y, groundAt(x + Math.cos(a) * R, z + Math.sin(a) * R)); }
  return y - (SUNK[sp] || 0) * H;
}
// random numbers of one tree, the same whatever order the trees are planted in
export function treeRandom(i, seed = 1234) { let s = (i * 2654435761 + seed) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// returns { trees: [x, z, ...] for collision, counts }
const idle = pause;
export async function assignPlants(D, filt, ctx, veg, seed = 1234) { // async: it yields to the game every few ms
  let tY = performance.now(); const counts = {}, trees = [], refs = [], n = D.trees.length / 4;
  for (let i = 0; i < n; i++) {
    if ((i & 511) === 0 && performance.now() - tY > 6) { await idle(); tY = performance.now(); }
    if (filt.action[i]) continue;
    const got = plantOne(D, i, filt.radius[i], ctx, veg, treeRandom(i, seed)); if (!got) continue;
    counts[got[0]] = (counts[got[0]] || 0) + 1;
    if (got[2]) { trees.push(D.trees[i * 4], D.trees[i * 4 + 1]); refs.push([got[0], got[1]]); }
  }
  return { trees, refs, counts };
}
