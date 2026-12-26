// What grows where, across the whole box (the core and 50 km round it): one biome per 31.25 m cell, baked by
// tools/world/biome.mjs from the vegetation map of western San Diego County (CDFW BIOS ds2964, SANDAG / AECOM 2012,
// CC BY 4.0), and where that map stops (the mountains east of Julian, the desert edge, Camp Pendleton, Tijuana) from
// the ground itself: height, slope, which way it faces, the creeks the terrain drains into, the buildings on it.
//
// The ground shader (src/nature/ground.js) takes each biome's colours from BIOME_LOOK: the chaparral's canopy, the
// grass, the soil and the rock it stands on, how rocky it is and how thick the scrub. The planting (index.html's
// plantTile for the outer tiles, src/nature/placement.js for the core) takes its species from BIOME_PLANTS.
//   const BM = await loadBiomes(base)     -> { at(x, z) -> id, w, h, x0, z0, cell, data } or null without the bake
//   BIOMES[id] -> key; BIOME[key] -> id

export const BIOMES = [
  'none',       // no data (out of the box)
  'urban',      // built up, ornamental planting
  'grove',      // avocado and citrus groves, vineyards, nurseries on the hills
  'field',      // pasture, hay and row crops on the flats
  'grass',      // annual grassland: wild oats, brome, mustard
  'sage',       // coastal sage scrub: California sagebrush, buckwheat, black and white sage, laurel sumac
  'maritime',   // maritime succulent and bluff scrub: lemonadeberry, prickly pear, coast cholla, San Diego sunflower
  'chamise',    // chamise chaparral
  'chaparral',  // mixed chaparral: mission manzanita, ceanothus, scrub oak, toyon
  'liveoak',    // coast live oak woodland
  'engelmann',  // Engelmann oak woodland and savanna over grass
  'riparian',   // sycamore, cottonwood and willow along the creeks; mule fat, giant reed
  'conifer',    // Jeffrey and Coulter pine, incense cedar, bigcone Douglas-fir (Cuyamaca, Palomar, Julian)
  'blackoak',   // montane hardwood: California black oak, canyon live oak
  'cypress',    // Tecate cypress (Otay Mountain, Guatay)
  'torreypine', // Torrey pine forest (Torrey Pines, Del Mar)
  'eucalyptus', // planted gum groves and windbreaks
  'marsh',      // salt marsh (pickleweed, cordgrass) and freshwater marsh (cattail, bulrush)
  'water',      // open water: the sea, lagoons, reservoirs
  'beach',      // beach and dunes, mudflats
  'rock',       // rock outcrops, eroded bluffs, graded and bare ground
  'wash',       // sandy channels and floodways
  'desert',     // Sonoran desert scrub: creosote, brittlebush, cholla, ocotillo, jojoba
  'pinyon',     // pinyon-juniper and semi-desert chaparral on the desert slopes
  'meadow',     // montane meadows
  'palm',       // fan palm oases
];
export const BIOME = Object.fromEntries(BIOMES.map((k, i) => [k, i]));

// How each biome looks, as multipliers on the ground shader's own colours (linear RGB) so Poway's tuned look stays
// the reference: canopy (the scrub and trees seen from off), dry (the grass), soil, rock; and
//   rocky: how readily granite (or sandstone, or varnished desert rock) shows on a slope, 0..1
//   shrub: how much of the ground the scrub covers where there's no photo to say (and its share of the far colour)
//   sage:  the share of grey-green sage among the dark shrubs
//   trees: how much tree canopy shows from off where there's no photo
const L = (canopy, dry, soil, rock, rocky, shrub, sage, trees) => ({ canopy, dry, soil, rock, rocky, shrub, sage, trees });
const GRANITE = [1, 1, 1], SANDSTONE = [1.24, 1.1, 0.86], VARNISH = [0.84, 0.76, 0.68], MOUNTAIN = [0.86, 0.86, 0.86];
export const BIOME_LOOK = {
  none: L([1, 1, 1], [1, 1, 1], [1, 1, 1], GRANITE, 0, 0.5, 0.3, 0), // the ground shader's own look
  urban: L([1, 1.05, 1], [1, 1, 1], [1, 1, 1], GRANITE, 0, 0.3, 0.2, 0.15),
  grove: L([0.78, 1.15, 0.8], [0.9, 1.05, 0.85], [0.78, 0.68, 0.58], GRANITE, 0.05, 0.7, 0, 0.7),
  field: L([1, 1.1, 0.9], [1.1, 1.04, 0.9], [0.86, 0.76, 0.66], GRANITE, 0, 0.03, 0, 0.02),
  grass: L([1, 1, 1], [1.05, 1, 0.94], [1, 1, 1], GRANITE, 0.12, 0.08, 0.4, 0.04),
  sage: L([1.75, 1.62, 1.85], [1.02, 1.0, 0.95], [1.08, 1.04, 0.98], GRANITE, 0.18, 0.62, 0.8, 0.03),
  maritime: L([1.55, 1.6, 1.5], [1.0, 1.05, 0.95], [1.25, 1.18, 1.06], SANDSTONE, 0.4, 0.5, 0.6, 0.02),
  chamise: L([1.02, 0.95, 0.88], [1, 0.98, 0.94], [1, 1, 1], GRANITE, 0.32, 0.86, 0.1, 0.03),
  chaparral: L([0.9, 1.0, 0.95], [1, 1, 1], [0.96, 0.95, 0.95], GRANITE, 0.38, 0.9, 0.12, 0.08),
  liveoak: L([0.84, 1.05, 0.9], [1, 1.02, 0.95], [0.82, 0.74, 0.66], GRANITE, 0.22, 0.8, 0, 0.6),
  engelmann: L([1.1, 1.15, 1.28], [1.06, 1.0, 0.92], [1, 0.96, 0.92], GRANITE, 0.28, 0.32, 0.2, 0.25),
  riparian: L([1.35, 1.95, 1.05], [0.85, 1.12, 0.75], [0.74, 0.68, 0.62], GRANITE, 0.05, 0.85, 0, 0.7),
  conifer: L([0.72, 0.92, 1.0], [0.92, 1.0, 0.86], [0.74, 0.6, 0.52], MOUNTAIN, 0.26, 0.75, 0, 0.65),
  blackoak: L([1.08, 1.3, 0.95], [0.95, 1.02, 0.88], [0.8, 0.68, 0.58], MOUNTAIN, 0.24, 0.8, 0, 0.55),
  cypress: L([0.8, 0.9, 0.86], [1, 1, 0.95], [0.9, 0.86, 0.82], GRANITE, 0.4, 0.82, 0, 0.5),
  torreypine: L([1.1, 1.2, 1.15], [1.0, 1.02, 0.95], [1.32, 1.22, 1.06], SANDSTONE, 0.5, 0.45, 0.4, 0.3),
  eucalyptus: L([1.1, 1.2, 1.25], [0.96, 0.98, 0.9], [0.88, 0.78, 0.68], GRANITE, 0, 0.85, 0, 0.8),
  marsh: L([1.3, 1.4, 1.0], [0.82, 1.02, 0.62], [0.6, 0.58, 0.55], GRANITE, 0, 0.45, 0.2, 0),
  water: L([1.3, 1.4, 1.0], [0.82, 1.02, 0.62], [0.6, 0.58, 0.55], GRANITE, 0, 0.1, 0, 0),
  beach: L([1.4, 1.4, 1.2], [1.2, 1.15, 1.0], [1.5, 1.4, 1.2], SANDSTONE, 0.1, 0.02, 0.4, 0),
  rock: L([1.1, 1.05, 1.0], [1.1, 1.05, 1.0], [1.1, 1.1, 1.1], GRANITE, 1, 0.15, 0.3, 0.02),
  wash: L([1.3, 1.4, 1.1], [1.15, 1.1, 1.0], [1.35, 1.3, 1.2], GRANITE, 0.1, 0.2, 0.4, 0.1),
  desert: L([1.6, 1.5, 1.4], [1.25, 1.2, 1.15], [1.35, 1.3, 1.25], VARNISH, 0.6, 0.22, 0.7, 0),
  pinyon: L([0.95, 1.0, 0.95], [1.12, 1.08, 1.02], [1.15, 1.1, 1.0], VARNISH, 0.7, 0.5, 0.3, 0.25),
  meadow: L([0.9, 1.1, 0.9], [0.75, 1.15, 0.7], [0.8, 0.72, 0.64], MOUNTAIN, 0.05, 0.05, 0, 0.05),
  palm: L([1.35, 1.8, 1.05], [0.9, 1.05, 0.8], [1.1, 1.0, 0.9], VARNISH, 0.3, 0.6, 0, 0.5),
};

// flat colours for the debug view (?dbg=biome) and the bake's preview, sRGB 0..255
export const BIOME_DEBUG = { none: [0, 0, 0], urban: [150, 150, 150], grove: [40, 120, 40], field: [210, 200, 120], grass: [225, 190, 100], sage: [150, 160, 120], maritime: [180, 190, 150],
  chamise: [110, 95, 60], chaparral: [70, 80, 45], liveoak: [30, 80, 30], engelmann: [90, 120, 110], riparian: [40, 200, 60], conifer: [20, 60, 60], blackoak: [70, 130, 50], cypress: [40, 50, 40],
  torreypine: [90, 140, 120], eucalyptus: [100, 150, 160], marsh: [150, 120, 160], water: [40, 80, 160], beach: [240, 230, 190], rock: [200, 190, 180], wash: [230, 210, 170], desert: [220, 170, 120],
  pinyon: [150, 120, 90], meadow: [140, 200, 90], palm: [255, 0, 255] };

// What's planted where the photo shows a tree or a shrub (index.html's plantTile) or the canopy survey found one
// (src/nature/placement.js): [species, weight, [min, max height in m]?]. treeK / brushK scale how many of the photo's
// tree and shrub pixels are planted; tint goes on the species' own. Species a session hasn't loaded fall back
// (placement.js FALLBACK). The towns' street trees are chosen by region, not biome (index.html REGION_TREES).
const P = (trees, brush, treeK = 1, brushK = 1, tint = [1, 1, 1]) => ({ trees, brush, treeK, brushK, tint });
export const BIOME_PLANTS = {
  none: P([['chapbig', 5, [1.8, 3.4]], ['scruboak', 2, [1.8, 3.6]]], [['scruboak', 3], ['chapbig', 2], ['chap', 2]]),
  urban: P([['oak', 4], ['eucalyptus', 3], ['pepper', 2]], [['scruboak', 2], ['chapbig', 1]], 1, 0.6),
  grove: P([['citrus', 8, [4, 7]], ['olive', 2]], [['citrus', 3, [2.5, 4]]], 1.1, 0.6, [0.86, 1.02, 0.86]), // avocados, lemons and oranges in rows
  field: P([['eucalyptus', 4], ['oak', 4], ['pepper', 1]], [['shrub', 1]], 0.5, 0.2),
  grass: P([['oak', 2, [7, 12]], ['chapbig', 5, [1.6, 3]]], [['sage', 3], ['chap', 1], ['opuntia', 1]], 0.4, 0.45), // (a tree in the scrub is a tall shrub: STYLE.md)
  sage: P([['chapbig', 5, [1.8, 3.4]], ['scruboak', 2, [1.8, 3.6]]], [['sage', 10], ['chap', 4], ['chapbig', 2], ['opuntia', 2], ['yucca', 1]], 0.4, 1.1, [1.08, 1.04, 0.95]),
  maritime: P([['chapbig', 5, [1.8, 3.4]], ['scruboak', 2, [1.8, 3.6]]], [['chapbig', 4], ['opuntia', 4], ['sage', 4], ['yucca', 1]], 0.3, 1.0, [1.05, 1.06, 0.98]),
  chamise: P([['scruboak', 5, [1.8, 3.8]], ['chapbig', 4, [1.8, 3.6]], ['chamise', 3, [1.6, 3]]], [['chamise', 8], ['chap', 2], ['chapbig', 2], ['scruboak', 2]], 0.7, 1.2, [0.92, 0.9, 0.84]),
  chaparral: P([['scruboak', 5, [1.8, 3.8]], ['chapbig', 4, [1.8, 3.6]], ['chamise', 3, [1.6, 3]]], [['chamise', 5], ['scruboak', 5], ['chapbig', 3], ['chap', 2]], 0.9, 1.2),
  liveoak: P([['oak', 12], ['sycamore', 1]], [['scruboak', 2], ['chapbig', 2], ['shrub', 1]], 1.25, 0.8),
  engelmann: P([['oak', 12, [8, 14]]], [['sage', 2], ['scruboak', 1]], 1.0, 0.4, [1.04, 1.04, 1.12]), // the Engelmann oak's blue-grey leaves
  riparian: P([['sycamore', 6], ['arroyo', 6, [3.5, 7.5]], ['oak', 4], ['willow', 1, [8, 13]], ['eucalyptus', 1]], [['arroyo', 2, [1.8, 3.4]], ['shrub', 3], ['scruboak', 1], ['chapbig', 1]], 1.3, 1.0, [1.02, 1.08, 0.96]), // arroyo willow in thickets along the water, sycamores over it
  conifer: P([['pine', 12, [16, 32]], ['oak', 3, [9, 16]]], [['chapbig', 2], ['scruboak', 2]], 1.3, 0.7),
  blackoak: P([['oak', 8, [9, 16]], ['pine', 4, [14, 28]]], [['scruboak', 2], ['chapbig', 1]], 1.2, 0.8, [1.04, 1.1, 0.96]),
  cypress: P([['scruboak', 4, [3, 6]], ['cypress', 2, [5, 9]]], [['chap', 3], ['scruboak', 2]], 1.0, 1.1, [0.85, 0.9, 0.84]),
  torreypine: P([['pine', 10, [8, 14]]], [['chap', 3], ['sage', 3], ['chapbig', 2]], 1.2, 0.9),
  eucalyptus: P([['eucalyptus', 12]], [['shrub', 1]], 1.3, 0.4),
  marsh: P([['pepper', 1]], [['shrub', 2, [0.5, 1.2]]], 0.1, 0.5, [1.0, 0.92, 0.78]),
  water: P([], [], 0, 0),
  beach: P([], [['iceplant', 1]], 0, 0.1),
  rock: P([['scruboak', 1, [1.6, 3]]], [['chap', 2], ['yucca', 1], ['opuntia', 1]], 0.3, 0.6),
  wash: P([['sycamore', 2], ['arroyo', 2, [2.5, 5]], ['oak', 1]], [['shrub', 2], ['chapbig', 1]], 0.7, 0.8),
  desert: P([['scruboak', 1, [2, 4]]], [['sage', 4], ['opuntia', 4], ['yucca', 3]], 0.1, 0.9, [1.1, 1.05, 0.88]), // creosote and brittlebush, cholla, ocotillo and agave stand-ins
  pinyon: P([['pine', 4, [4, 8]], ['scruboak', 3]], [['chap', 3], ['yucca', 2], ['opuntia', 1]], 0.8, 0.9, [0.92, 0.96, 0.92]),
  meadow: P([['pine', 2, [16, 28]], ['oak', 1]], [['shrub', 1]], 0.3, 0.2),
  palm: P([['palm_fan', 10]], [['shrub', 2]], 1.2, 0.6),
};

// the baked map: assets/world/biome.json (frame, size) + biome.bin.gz (one byte a cell, rows north to south)
export async function loadBiomes(base = 'assets/world/') {
  try {
    const r = await fetch(base + 'biome.json'); if (!r.ok) return null;
    const M = await r.json(); if (M.names.join() !== BIOMES.join()) { console.warn('[biomes] the bake has other classes: rebuild it'); return null; }
    const b = await fetch(base + 'biome.bin.gz'); if (!b.ok) return null;
    let buf = new Uint8Array(await b.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); // a server may have unzipped it already
    if (buf.length !== M.w * M.h) return null;
    const { x0, z0, cell, w, h } = M, inv = 1 / cell;
    return { x0, z0, cell, w, h, data: buf, at(x, z) { const i = Math.floor((x - x0) * inv), j = Math.floor((z - z0) * inv); return i < 0 || j < 0 || i >= w || j >= h ? 0 : buf[j * w + i]; } };
  } catch (e) { console.warn('[biomes]', e); return null; }
}
