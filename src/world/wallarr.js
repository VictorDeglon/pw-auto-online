// Wall materials in one texture array, so a building can be clad in any of them and every wall in a chunk is still one
// mesh and one draw call. The layers are the scanned sets the game already ships (assets/pbr: Poly Haven, CC0) and the
// generated material library (assets/mat, tools/matpack: nothing to credit): smooth, sand, lace and aged stucco, plaster,
// lap siding, board-and-batten, shiplap, red, tan and painted brick, painted and split-face block, ledgestone, river rock,
// tilt-up and smooth concrete, corrugated metal, cedar, garage-door panels. Two arrays: colour (sRGB) and detail (normal
// x, y, roughness, ambient occlusion). The facade shader (src/world/surfaces.js) picks the layer per vertex (aWL).
//   const WA = await createWallArray(THREE, { size: 512, aniso })   WA.id('stucco_lace') -> layer
//   WA.A, WA.N (DataArrayTextures)   WA.inv[layer] (1 / metres per repeat)   WA.mean[layer] (mean linear luminance)
//   WA.paint[layer] (1: painted, the wall colour is the colour and the layer only adds relief; 0: natural, keeps its own)
//   WA.depth[layer] (metres of relief, for the parallax); WA.layers (the four packed as vec4s for the shader); WA.scans: the
//   layers below it are scans, whose detail alpha is their occlusion; the generated ones after have it baked into their
//   colour, and their alpha is a height made from that, for the parallax only
import { UNDER } from './wear.js';
import { press } from '../texpress.js';
const SCANS = [ // name, file stem in assets/pbr, metres per repeat, painted
  ['stucco', 'stucco', 2.6, 1], ['stucco_rough', 'stucco_rough', 2.2, 1], ['tiltup', 'tiltup', 3.5, 1], ['brick', 'brick', 2.4, 0],
  ['brick_painted', 'brick_painted', 2.4, 1], ['siding_weathered', 'siding', 2.0, 0], ['metal_wall', 'metal_wall', 2.0, 1],
  ['block_slump', 'block_slump', 2.4, 1], ['brick_mixed', 'brick_mixed', 2.2, 0], ['brick_wash', 'brick_wash', 2.4, 0], ['brick_buff', 'brick_buff', 1.9, 0], ['brick_thin', 'brick_thin', 2.6, 0],
  ['stone_dry', 'stone_dry', 2.0, 0], ['stone_sand', 'stone_sand', 2.0, 0], ['plaster_earth', 'plaster_earth', 2.4, 0], ['plaster_red', 'plaster_red', 3.0, 0], ['plaster_old', 'plaster_old', 2.8, 1],
  ['cedar', 'cedar', 2.0, 0], ['planks_brown', 'planks_brown', 2.2, 0], ['planks_black', 'planks_black', 2.0, 0], ['planks_peeling', 'planks_peeling', 2.0, 1], ['concrete_board', 'concrete_board', 2.8, 0],
  ['stucco_lace', 'stucco_rough', 1.25, 1], // (a lace coat: the same scan closer up, its islands a few centimetres; the library's drawn one had worms a hand long)
  ['metal_box', 'metal_box', 2.0, 1], ['metal_rust', 'metal_rust', 2.0, 0], ['panel_smooth', 'panel_smooth', 2.2, 1],
];
const GEN = { // the library's layers used on walls (assets/mat/manifest.json), painted or not
  stucco_fine: 1, stucco_sand: 1, stucco_aged: 1, plaster_smooth: 1, siding_lap: 1, siding_board_batten: 1,
  siding_shiplap_wood: 0, brick_tan: 0, brick_painted_white: 1, cmu_painted: 1, cmu_split_face: 0, stone_ledgestone: 0,
  stone_river_rock: 0, concrete_panel: 1, concrete_smooth: 1, metal_corrugated: 1, wood_fence_cedar: 0, trim_paint: 1,
  garage_door_panels: 1, metal_galvanized: 0, solar_panel: 0,
};
// how deep each one's relief is, in metres (the facade shader's parallax: 0 = flat enough to leave alone)
const DEPTH = { block_slump: 0.01, brick_mixed: 0.012, brick_wash: 0.008, brick_buff: 0.014, brick_thin: 0.006, stone_dry: 0.035, stone_sand: 0.02, cedar: 0.005, planks_brown: 0.006, planks_peeling: 0.005, metal_box: 0.03, metal_rust: 0.016, panel_smooth: 0.006,
  stone_ledgestone: 0.035, stone_river_rock: 0.04, cmu_split_face: 0.016, brick: 0.012, brick_tan: 0.012, brick_painted: 0.008,
  brick_painted_white: 0.008, cmu_painted: 0.008, siding_weathered: 0.012, siding_lap: 0.014, siding_board_batten: 0.012, siding_shiplap_wood: 0.008,
  wood_fence_cedar: 0.006, metal_wall: 0.012, metal_corrugated: 0.018, garage_door_panels: 0.01, stucco_lace: 0.004, stucco_rough: 0.005,
  stucco_aged: 0.004, stucco_sand: 0.003, stucco: 0.003, stucco_fine: 0.002 };
// metres a repeat for the finishes whose own file has them too coarse: a sand coat's grain is a grain (the library's size made it 1 cm)
const SIZE = { stucco_aged: 1.5, stucco_sand: 1.1, stucco_fine: 1.1, plaster_smooth: 1.6 };
// how much of its relief each finish keeps: a knock-down coat stands a few mm off the wall, and at the scans' full strength a low
// sun made scales of it from across the street
const RELIEF = { stucco_lace: 0.8, stucco_rough: 0.7, stucco_aged: 0.7, plaster_old: 0.7 };
const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });

export async function pixels(url, size, cell) { // an image (or one cell of a 4 x 4 sheet) as size x size RGBA bytes
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  if (cell) { const w = bmp.width / 4, h = bmp.height / 4; g.drawImage(bmp, cell[0] * w, cell[1] * h, w, h, 0, 0, size, size); }
  else g.drawImage(bmp, 0, 0, size, size);
  bmp.close(); return g.getImageData(0, 0, size, size).data;
}

export async function createWallArray(THREE, { size = 512, aniso = 8, pbr = 'assets/pbr/', mat = 'assets/mat/' } = {}) {
  const manifest = await (await fetch(mat + 'manifest.json')).json();
  const gen = manifest.layers.map((l, i) => ({ ...l, i })).filter(l => l.id in GEN);
  const n = SCANS.length + gen.length, px = size * size * 4;
  let A = new Uint8Array(n * px), N = new Uint8Array(n * px); const inv = new Float32Array(64), mean = new Float32Array(64), paint = new Float32Array(64), depth = new Float32Array(64), ids = new Map(), under = [];
  const put = (k, name, tile, painted, alb, nrm, arm) => {
    A.set(alb, k * px); ids.set(name, k); under[k] = UNDER[name] || 0; inv[k] = 1 / tile; paint[k] = painted; depth[k] = DEPTH[name] || 0;
    const o = k * px, rl = RELIEF[name] ?? 1; let s = 0, m = 0;
    for (let i = 0; i < px; i += 4) {
      N[o + i] = 128 + (nrm[i] - 128) * rl; N[o + i + 1] = 128 + (nrm[i + 1] - 128) * rl; N[o + i + 2] = arm ? arm[i + 1] : nrm[i + 2]; N[o + i + 3] = arm ? arm[i] : 255;
      if ((i & 60) === 0) { s += 0.2126 * LIN[alb[i]] + 0.7152 * LIN[alb[i + 1]] + 0.0722 * LIN[alb[i + 2]]; m++; }
    }
    mean[k] = Math.max(0.03, s / m);
    if (!arm && depth[k]) { // a height for the parallax from the colour's baked occlusion: the faces up, the joints and grooves down
      const mk = mean[k] * 1.7;
      for (let i = 0; i < px; i += 4) N[o + i + 3] = Math.round(255 * Math.sqrt(Math.min(1, (0.2126 * LIN[alb[i]] + 0.7152 * LIN[alb[i + 1]] + 0.0722 * LIN[alb[i + 2]]) / mk)));
    }
  };
  let k = 0;
  await Promise.all(SCANS.map(async ([name, stem, tile, painted], j) => {
    const [c, nn, arm] = await Promise.all(['c', 'n', 'arm'].map(t => pixels(`${pbr}${stem}_${t}.webp`, size)));
    put(j, name, tile, painted, c, nn, arm);
  }));
  k = SCANS.length;
  const sheetCell = i => [i % 4, Math.floor(i / 4) % 4], sheetOf = i => Math.floor(i / 16), ms = manifest.sizes.albedo.includes(size) ? size : manifest.sizes.albedo[0];
  for (const l of gen) {
    const [c, nr] = await Promise.all([pixels(`${mat}${ms}/albedo${sheetOf(l.i)}.webp`, size, sheetCell(l.i)), pixels(`${mat}512/nr${sheetOf(l.i)}.webp`, size, sheetCell(l.i))]);
    put(k++, l.id, SIZE[l.id] || l.tile, GEN[l.id], c, nr, null);
  }
  const tex = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, size, size, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // the copy on the graphics card is all that's needed
    t.needsUpdate = true; return press(t);
  };
  const layers = []; for (let i = 0; i < 64; i++) layers.push(new THREE.Vector4(inv[i], mean[i] || 1, paint[i] + 2 * (under[i] || 0), depth[i]));
  const tA = tex(A, true), tN = tex(N, false); A = N = null; // (id() below shares their scope: held here, they'd stay for good)
  return { A: tA, N: tN, inv, mean, paint, depth, layers, scans: SCANS.length, ids, count: n, id: name => ids.get(name) ?? 0 };
}
