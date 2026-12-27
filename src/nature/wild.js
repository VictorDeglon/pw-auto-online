// The wild shrubs of the core: Poway's hills as its plant communities, not one shrub everywhere.
//   coastal sage scrub   the dry, south-facing slopes and the low hills: California sagebrush, buckwheat, black and
//                        white sage, deerweed, chaparral yucca, lemonadeberry, prickly pear on the rocky bits
//   chaparral            the north-facing slopes and the higher ground: chamise, scrub oak, ceanothus, manzanita,
//                        toyon, laurel sumac
//   drainages            the creek bottoms: toyon, laurel sumac, scrub oak (the oaks and sycamores are trees)
//   rocky ground         prickly pear, yucca and buckwheat among the boulders
//   grass flats          the odd buckwheat, deerweed or sagebrush in the golden annual grass, most of it open
// Which community a spot is in comes from the vegetation map (src/world/biomes.js), the way the slope faces and how
// steep it is, and how far down in a drainage it lies; how thick it grows from the aerial photo's brush (the cover
// map), broken into stands and gaps. Round the houses the brush is cleared (fuel clearance, ~30 m): nothing wild in a
// yard, only a low plant or two beyond it.
// Every plant is a hash of its place on a fixed world grid, so a spot always grows the same plant whatever order the
// tiles are planted in and wherever the game starts. Nothing is planted where its crown would reach over a road, a
// walk, a driveway, a lot, a pool, a pad or a building (o.keepOut gets the crown's radius).
//   const W = wildPlanner({ veg, cover, groundAt, slopeAt, biome, valley, house, keepOut, density, breathe })
//   await W.plant([x0, z0, x1, z1], cover)   -> instances added (the bounds should be multiples of W.step)

const STEP = 5; // metres between candidate spots

function hh(i, j, s) { // a hash of a grid cell, 0..1
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(s | 0, 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vn(x, z, s) { // value noise, 0..1
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hh(i, j, s), b = hh(i + 1, j, s), c = hh(i, j + 1, s), d = hh(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the plants: [species, variants (null: any), height range in metres, tint, low (allowed in a fuel-clearance zone)]
// (the variants of the grown species, in the order growShrubs lists them in src/nature/proctrees.js)
const PL = {
  sagebrush: ['sage', [0, 1], [0.8, 1.6], [1, 1, 0.97], 1],
  buckwheat: ['sage', [2], [0.5, 1.1], [1, 0.98, 0.95], 1],
  coyote: ['sage', [3], [0.8, 1.6], [1, 1, 0.96], 0],
  monkey: ['sage', [4], [0.7, 1.2], [1, 1, 0.96], 1],
  whitesage: ['sage', [5], [0.8, 1.5], [1, 1, 1], 0],
  blacksage: ['sage', [6], [0.8, 1.4], [1, 1, 0.96], 0],
  deerweed: ['sage', [7], [0.5, 1.0], [1.02, 1, 0.94], 1],
  yucca: ['sage', [8], [1.6, 3.0], [1, 1, 1], 1],
  chamise: ['chamise', [0, 1], [1.2, 2.8], [1, 1, 0.95], 0],
  ceanothus: ['chamise', [2], [1.4, 2.8], [1, 1, 0.95], 0],
  manzanita: ['chamise', [3, 4], [1.6, 3.4], [1, 1, 1], 0],
  toyon: ['chamise', [5], [2.2, 4.0], [1, 1, 0.95], 0],
  scruboak: ['scruboak', null, [1.6, 3.6], [0.8, 0.86, 0.66], 0],
  laurel: ['chapbig', null, [1.6, 3.6], [0.92, 0.96, 0.78], 0],
  lemonade: ['chap', null, [1.0, 2.2], [0.92, 0.95, 0.84], 0],
  pear: ['opuntia', null, [0.7, 1.5], [0.95, 0.97, 0.88], 1],
};
const COMM = { // each community's plants and their shares
  sage: [['sagebrush', 30], ['buckwheat', 26], ['blacksage', 10], ['whitesage', 6], ['deerweed', 8], ['monkey', 5], ['coyote', 4], ['lemonade', 7], ['laurel', 4], ['yucca', 4], ['pear', 3]],
  chap: [['chamise', 42], ['scruboak', 16], ['ceanothus', 12], ['manzanita', 10], ['laurel', 8], ['toyon', 6], ['yucca', 3], ['buckwheat', 3]],
  wet: [['laurel', 30], ['toyon', 22], ['scruboak', 18], ['lemonade', 10], ['blacksage', 10], ['coyote', 12], ['monkey', 6]],
  rock: [['pear', 34], ['yucca', 26], ['buckwheat', 26], ['sagebrush', 14]],
  grass: [['buckwheat', 34], ['deerweed', 28], ['sagebrush', 24], ['pear', 8], ['yucca', 6]],
  clear: [['buckwheat', 40], ['deerweed', 30], ['sagebrush', 25], ['pear', 5]], // round the houses: low and sparse
};
// how thick each biome's brush grows (on top of the photo's), and how far its slopes lean to chaparral (0 sage, 1 chap)
const BIO = {
  sage: [1, 0.15], maritime: [1, 0.1], chamise: [1.1, 0.85], chaparral: [1.15, 0.8], cypress: [1, 0.8], pinyon: [0.8, 0.6],
  grass: [0.3, 0.1], field: [0.15, 0.1], engelmann: [0.35, 0.3], liveoak: [0.6, 0.6], riparian: [0.8, 0.5], wash: [0.5, 0.3],
  rock: [0.7, 0.3], desert: [0.6, 0], urban: [0.45, 0.3], none: [0.6, 0.4], grove: [0.1, 0.2], eucalyptus: [0.3, 0.3],
  conifer: [0.7, 0.8], blackoak: [0.7, 0.7], meadow: [0.1, 0], torreypine: [0.8, 0.3], marsh: [0, 0], water: [0, 0], beach: [0, 0], palm: [0.2, 0],
};
const pickW = (list, r) => { let s = 0; for (const e of list) s += e[1]; let t = r * s; for (const e of list) { t -= e[1]; if (t <= 0) return e[0]; } return list[list.length - 1][0]; };

export function wildPlanner(o) {
  const veg = o.veg, lib = veg.lib.species, G = [0, 0], K = 0.23 * (o.density ?? 1); // K: about half a million plants over the core at density 1
  const has = k => lib.has(PL[k][0]);
  const comms = {}; for (const [k, list] of Object.entries(COMM)) comms[k] = list.filter(e => has(e[0])); // only what's loaded
  const stats = { planted: 0, cleared: 0, kept: 0, by: {} };
  const choose = (comm, x, z, i, j, h) => { // a stand's dominant plant (an 18 m cell's), with others mixed in
    const list = comms[comm]; if (!list || !list.length) return null;
    if (h < 0.62) { const si = Math.floor((x + 9 * hh(Math.floor(z / 18), 7, 3)) / 18), sj = Math.floor(z / 18); return pickW(list, hh(si, sj, 11 + comm.length)); }
    return pickW(list, hh(i, j, 5));
  };
  // How the brush grows at a spot, for the shrubs drawn round you out to the far hills (src/nature/brush.js). c: the cover there (lawn, brush,
  // dry, tall, 0..255). out: how thick 0..1, community (0 sage and chaparral, 1 grass, 2 sea bluff, 3 drainage, 4 rock) + its lean to
  // chaparral, how big, how dry. A Poway hillside is seven or eight tenths shrub, with small tan gaps; the south faces are the thinner ones
  function field(x, z, c, out) {
    out[0] = 0; if (!c) return; const lawn = c[0] / 255, brush = c[1] / 255, dry = c[2] / 255, tall = c[3] / 255; if (lawn > 0.3) return;
    const hs = o.house ? o.house(x, z) : 0; if (hs >= 2) return; const bk = o.biome ? o.biome(x, z) : 'none', B = BIO[bk] || BIO.none; if (B[0] < 0.05) return;
    const scrub = B[0] >= 0.75, k = vn(x * 0.021, z * 0.021, 31) * 0.55 + vn(x * 0.07, z * 0.07, 32) * 0.3 + vn(x * 0.21, z * 0.21, 33) * 0.15; // stands, and the clearings between them
    let d = Math.max(sstep(0.03, 0.3, brush), scrub ? 0.55 * sstep(0.04, 0.2, Math.max(dry, tall)) : 0) * (0.3 + 0.72 * sstep(0.27, 0.46, k)) * Math.min(1, B[0] * 1.05); if (d < 0.02) return;
    o.slopeAt(x, z, G); const steep = Math.hypot(G[0], G[1]), south = steep > 0.02 ? -G[1] / steep * Math.min(1, steep / 0.15) : 0; d *= (1 - 0.22 * Math.max(0, south)) * (1 - 0.96 * sstep(0.52, 0.95, steep)); // (past that it is rock: src/world/cliffs.js)
    const wet = sstep(-3, -12, o.valley ? o.valley(x, z) : 0), sea = bk === 'maritime' || bk === 'beach' || bk === 'torreypine', r = hh(Math.floor(x / 5), Math.floor(z / 5), 34);
    const comm = sea ? 2 : bk === 'grass' || bk === 'field' || bk === 'engelmann' || bk === 'meadow' ? 1 : (steep > 0.55 || bk === 'rock') && r < 0.5 ? 4 : wet > 0.35 && r < wet || bk === 'riparian' || bk === 'wash' ? 3 : 0;
    out[1] = comm + Math.max(0, Math.min(0.97, B[1] - south * 0.45 + (vn(x * 0.012, z * 0.012, 23) - 0.5) * 0.5));
    out[2] = (0.78 + 0.5 * k) * (sea ? 0.55 : comm === 1 ? 0.8 : comm === 3 ? 1.12 : 1) * (hs ? 0.6 : 1) * (1 - 0.25 * Math.max(0, south)); out[3] = Math.min(1, dry * (0.6 + 0.4 * Math.max(0, south))); if (hs) d *= 0.25; // (cleared round a house)
    if (o.keepOut(x, z, 1.5)) return; out[0] = Math.min(0.94, d);
  }
  async function plant(b, cover = o.cover) { // (cover: the cover map, when it's built after the planner)
    let n = 0, it = 0;
    for (let j = Math.floor(b[1] / STEP); j < Math.ceil(b[3] / STEP); j++) for (let i = Math.floor(b[0] / STEP); i < Math.ceil(b[2] / STEP); i++) {
      if ((++it & 511) === 0 && o.breathe) await o.breathe();
      const x = (i + hh(i, j, 1)) * STEP, z = (j + hh(i, j, 2)) * STEP;
      const c = cover.at(x, z); if (!c) continue;
      const lawn = c[0] / 255, brush = c[1] / 255, dry = c[2] / 255, tall = c[3] / 255; if (lawn > 0.45) continue; // a lawn, a park, a field: kept
      const hs = o.house ? o.house(x, z) : 0; if (hs >= 2) continue; // in a yard
      // how thick: the photo's brush, in stands and gaps
      const k = vn(x * 0.04, z * 0.04, 21) * 0.65 + vn(x * 0.13, z * 0.13, 22) * 0.35;
      let d = sstep(0.06, 0.55, brush) * (0.12 + 1.5 * sstep(0.28, 0.75, k)) + tall * 0.04;
      const a = hh(i, j, 3); if (a > d * K) continue; // (quick out before the slower questions below)
      const bk = o.biome ? o.biome(x, z) : 'none', B = BIO[bk] || BIO.none; d *= B[0]; if (a > d * K) continue;
      o.slopeAt(x, z, G); const steep = Math.hypot(G[0], G[1]), south = steep > 0.02 ? -G[1] / steep * Math.min(1, steep / 0.15) : 0; // +z is south: a slope down to the south faces it
      const v = o.valley ? o.valley(x, z) : 0, wet = sstep(-3, -12, v), rocky = Math.max(sstep(0.55, 1.0, steep), bk === 'rock' ? 0.6 : 0, (1 - brush) * (1 - tall) * 0.35 * sstep(0.2, 0.5, steep));
      let comm;
      if (hs >= 1) { comm = 'clear'; if (a > d * K * 0.3) { stats.cleared++; continue; } } // fuel clearance: thinned to low plants
      else if (bk === 'grass' || bk === 'field' || bk === 'engelmann' || bk === 'meadow') comm = rocky > hh(i, j, 6) ? 'rock' : 'grass';
      else if (rocky > 0.3 && rocky > hh(i, j, 6) * 1.4) comm = 'rock';
      else if (wet > 0.35 && wet > hh(i, j, 6) || bk === 'riparian' || bk === 'wash') comm = 'wet';
      else { // sage or chaparral: the biome's lean, pushed by the way the slope faces, in patches with mixed edges
        const pc = Math.max(0, Math.min(1, B[1] - south * 0.45 + (vn(x * 0.012, z * 0.012, 23) - 0.5) * 0.5));
        comm = vn(x * 0.025, z * 0.025, 24) * 0.55 + hh(i, j, 6) * 0.45 < pc ? 'chap' : 'sage';
      }
      const name = choose(comm, x, z, i, j, hh(i, j, 4)); if (!name) continue;
      const P = PL[name], sp = lib.get(P[0]); if (!sp) continue;
      const vi = P[1] ? P[1][Math.floor(hh(i, j, 7) * P[1].length)] : Math.floor(hh(i, j, 7) * sp.variants.length), V = sp.variants[vi]; if (!V) continue;
      const hgt = (P[2][0] + (P[2][1] - P[2][0]) * hh(i, j, 8)) * (comm === 'clear' || comm === 'grass' ? 0.8 : 0.75 + 0.5 * k) * (1 - 0.3 * rocky), s = hgt / Math.max(0.2, V.height), cr = Math.max(0.3, V.width * s * 0.5);
      if (o.keepOut(x, z, cr)) { stats.kept++; continue; }
      // on a slope the downhill side mustn't hang over the ground: stand on the lowest ground under the crown's middle
      let y = o.groundAt(x, z); const rr = cr * 0.45; for (const [dx, dz] of [[rr, 0], [-rr, 0], [0, rr], [0, -rr]]) y = Math.min(y, o.groundAt(x + dx, z + dz));
      const br = 0.86 + hh(i, j, 9) * 0.24, T = P[3], tint = [T[0] * br * (1 + dry * 0.12), T[1] * br * (1 - dry * 0.02), T[2] * br * (1 - dry * 0.14)]; // dry ground: a little browner
      if (!veg.add(P[0], x, y - 0.06 * hgt, z, hh(i, j, 10) * Math.PI * 2, s, vi, tint)) continue;
      n++; stats.by[name] = (stats.by[name] || 0) + 1;
    }
    stats.planted += n; return n;
  }
  return { plant, field, step: STEP, stats };
}
