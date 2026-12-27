// The front yards of the beach towns. The game plans a yard for every house (src/world/yards.js planYard: drive, walk, beds against the wall, fences, bins, a tree); this makes it the coast's:
// lawn is the exception a street from the sand, so gravel, decomposed granite or river rock fill the ground between the wall and the sidewalk, planted with what stands salt wind and no water.
//   coastYard(Y, { region, x, z, seed, look, inland }, H, rnd)     H as planYard's: { onRoad, inside }. Changes Y in place: Y.beds and Y.bed (drawn by the game with a mow curb), Y.shrubs, Y.tree, and Y.plants [[species, x, z, metres high]]
// Handed over in requests.md: called where the house registers, right after planYard; Y.plants, Y.shrubs and Y.tree planted on the outer tiles too, which today plant none.
import { beachTown } from './where.js';
const pick = (r, L) => { let t = 0; for (const e of L) t += e[1]; let q = r() * t; for (const e of L) if ((q -= e[1]) <= 0) return e; return L[0]; };
// [weight of a planted yard against a lawn, what covers it (0 bark, 1 decomposed granite, 2 river rock), what grows in it [species, weight, low, high], a hedge along the walk, the front tree [species, weight, low, high]]
const DRY = [['yucca', 5, 0.7, 1.3], ['sage', 6, 0.6, 1.1], ['shrub', 4, 0.5, 0.9], ['opuntia', 1.5, 0.7, 1.3], ['bottlebrush', 1, 1.2, 2.0]], SOFT = [['shrub', 8, 0.5, 1.0], ['sage', 3, 0.6, 1.0], ['yucca', 2, 0.7, 1.1], ['bottlebrush', 1.5, 1.4, 2.4]], NEAT = [['shrub', 12, 0.5, 0.95], ['yucca', 1.5, 0.8, 1.2]];
const PALMS = [['palm_queen', 5, 6, 10], ['palm_fan', 4, 9, 17], ['palm_date', 1, 5, 9]], TREES = [...PALMS, ['olive', 3, 4, 6.5], ['citrus', 2, 2.6, 3.8], ['crape', 2, 3.6, 5.5], ['jacaranda', 1.5, 6, 9]], WIND = [['cypress', 3, 6, 10], ['pine', 4, 7, 13], ['olive', 3, 4, 6.5], ['eucalyptus', 1, 12, 18], ...PALMS];
const Q = {
  'oceanside': [0.55, [1, 1, 2, 0], DRY, 0.05, TREES], 'carlsbad': [0.45, [1, 0, 2], SOFT, 0.12, TREES], 'encinitas': [0.7, [1, 1, 0, 2], DRY, 0.1, WIND], 'solana-beach': [0.6, [1, 0, 2], SOFT, 0.15, WIND], 'del-mar': [0.6, [1, 0, 0], SOFT, 0.25, WIND],
  'la-jolla': [0.4, [0, 0, 2, 1], NEAT, 0.42, [...PALMS, ['olive', 3, 4, 6.5], ['slender', 2, 5, 9], ['citrus', 1.5, 2.6, 3.8]]], 'pacific-beach': [0.68, [1, 2, 2, 0], DRY, 0.06, TREES], 'mission-beach': [0.92, [2, 2, 1], DRY, 0.04, PALMS], 'ocean-beach': [0.74, [1, 1, 2, 0], DRY, 0.05, TREES],
  'point-loma': [0.42, [0, 1, 2], SOFT, 0.3, WIND], 'coronado': [0.22, [0, 0, 2], NEAT, 0.5, [...PALMS, ['olive', 2, 4, 6.5], ['slender', 1, 5, 8], ['citrus', 1.5, 2.6, 3.8], ['pine', 1, 8, 14]]], 'imperial-beach': [0.55, [1, 1, 2], DRY, 0.03, PALMS], 'rancho-santa-fe': [0.3, [0, 1], NEAT, 0.35, [['olive', 5, 4.5, 7.5], ['citrus', 3, 2.8, 4], ['pepper', 2, 7, 11], ['eucalyptus', 2, 14, 24], ['slender', 2, 6, 10]]],
};
export function coastYard(Y, o, H, rnd) {
  const T = Q[beachTown(o.x, o.z, o.region)]; if (!Y || !T) return Y; const F = Y.f, fl = Y.len, G = Y.gar, pt = (u, d) => [F.ax + F.tx * u + F.ox * d, F.az + F.tz * u + F.oz * d], clear = p => !H.inside(p[0], p[1]) && !H.onRoad(p[0], p[1]);
  const reach = u => { for (let d = 0.6; d < 16; d += 0.3) { const p = pt(u, d); if (H.onRoad(p[0], p[1])) return d - 0.35; if (H.inside(p[0], p[1])) return 0; } return 0; }; // how far out the lot goes before the sidewalk
  Y.plants = []; const put = (e, u, d, k = 1) => { const p = pt(u, d); if (clear(p)) Y.plants.push([e[0], p[0], p[1], (e[2] + (e[3] - e[2]) * rnd()) * k]); };
  // the ground between: along the front, what the drive and the walk leave
  const cut = [[Y.door - 0.3, Y.door + 1.26]]; if (G && Y.drive) cut.push([G.gx0 - 0.5, G.gx0 + G.gw + 0.5]); if (Y.walk2) cut.push([Math.min(Y.door, G.gx0), Math.max(Y.door + 1, G.gx0 + G.gw)]); cut.sort((a, b) => a[0] - b[0]);
  const bays = []; let u = -0.9; for (const [a, b] of [...cut, [fl + 0.9, 1e9]]) { if (a - u > 1.3) bays.push([u, a]); u = Math.max(u, b); }
  const planted = rnd() < Math.min(0.96, T[0] + (o.inland !== undefined && o.inland < 150 ? 0.2 : 0)), cover = T[1][Math.floor(rnd() * T[1].length)], hedge = rnd() < T[3], wide = [];
  if (planted) Y.bed = cover;
  for (const [a, b] of bays) { const da = reach(a + 0.15), db = reach(b - 0.15), dm = reach((a + b) / 2); if (da < 2 || db < 2 || dm < Math.min(da, db) - 1) continue; wide.push([a, b, da, db]); const at = (s, t) => [a + 0.1 + (b - a - 0.2) * s, t * (da + (db - da) * s)];
    if (planted) { const quad = [pt(a + 0.05, 1.16), pt(b - 0.05, 1.16), pt(b - 0.05, db), pt(a + 0.05, da)]; if (quad.every(clear)) { Y.beds.push(quad); // (the bed against the wall is the game's own, 1.15 deep)
      const A = (b - a) * (da + db) / 2, n = Math.min(14, Math.round(A / 3.1 * (0.6 + 0.6 * rnd()))), main = pick(rnd, T[2]), two = pick(rnd, T[2]); let tries = 0; const had = []; // two kinds in drifts and a few of anything, not one of each
      for (let k = 0; k < n && tries < 60; tries++) { const s = rnd(), t = 0.24 + 0.68 * rnd(), [x, d] = at(s, t); if (had.some(q => Math.hypot(q[0] - x, q[1] - d) < 0.85)) continue; had.push([x, d]); const e = rnd() < 0.2 ? pick(rnd, T[2]) : s + 0.3 * (rnd() - 0.5) < 0.5 ? main : two; put(e, x, d, t > 0.75 ? 0.75 : 1); k++; } } }
    if (hedge) { const h = 0.75 + 0.45 * rnd(), n = Math.floor((b - a) / 0.62); for (let k = 0; k <= n; k++) { const s = (k + 0.5) / (n + 1), d = da + (db - da) * s - 0.45; if (d > 1.8) { const p = pt(a + (b - a) * s, d); if (clear(p)) Y.plants.push(['shrub', p[0], p[1], h * (0.94 + 0.12 * rnd()), 1]); } } } } // clipped, one plant into the next (5th: of one kind, boxwood)
  // the front tree: the widest bay's, off the paving; a pair of palms where there's the room
  Y.tree = null; wide.sort((p, q) => (q[1] - q[0]) * (q[2] + q[3]) - (p[1] - p[0]) * (p[2] + p[3])); const w = wide[0]; if (w && rnd() < 0.72 && (w[2] + w[3]) / 2 > 2.6) { const e = pick(rnd, T[4]), d = (w[2] + w[3]) / 2 * (0.5 + 0.16 * rnd()), m = (w[0] + w[1]) / 2; if (e[0].startsWith('palm') && w[1] - w[0] > 5 && rnd() < 0.45) { put(e, m - 1.9, d); put(e, m + 1.7, d * 1.05); } else put(e, m + (rnd() - 0.5) * 0.8, d); }
  return Y; }
