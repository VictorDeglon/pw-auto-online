// What the tract houses still ask of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the viewers run with them, the game once they're
// in. The hooks for a town's own house and lot, the membrane roofs, the shingles and the lamps' wash (1 to 8) went in with 387d928.
export const PATCHES = [
  // 9. tiles at their true size: the clay scan has some 25 tiles across and 12 courses, the concrete one 16 and 13; at 2.2 and 2.0 m a repeat a tile was 9 to 12 cm wide. The shader's own tone per tile (0.28 by 0.34 m) now falls on the scan's tiles
  { file: 'src/world/surfaces.js', from: "clay: roofMaterial(THREE, T.roof_clay, U, { tile: 2.2,", to: "clay: roofMaterial(THREE, T.roof_clay, U, { tile: 4.6," },
  { file: 'src/world/surfaces.js', from: "tile: roofMaterial(THREE, T.roof_tile, U, { tile: 2.0,", to: "tile: roofMaterial(THREE, T.roof_tile, U, { tile: 4.4," },
  // 10. the street kit's mat and pots at a door that stands back from the frame's line (Y.doorD: where the door is out from it, under 0 behind, a town's own lots say)
  { file: 'src/world/streetplan.js', from: "const py = H.porch(B), P = pt(Y.door + 0.48, 0.5);", to: "const py = H.porch(B), dd = Y.doorD || 0, P = pt(Y.door + 0.48, dd + 0.5);" },
  { file: 'src/world/streetplan.js', from: "put('pots', ...pt(Y.door - 0.05, 0.42), r() * 6,", to: "put('pots', ...pt(Y.door - 0.05, dd + 0.42), r() * 6," },
  { file: 'src/world/streetplan.js', from: "...pt(Y.door + 0.95, 0.55), out + 0.3,", to: "...pt(Y.door + 0.95, dd + 0.55), out + 0.3," },
  // 10b. a town's own lot may leave its bins, bags, meters, air conditioner, mailbox and chairs to the street kit (Y.byKit): the tract lots do, they only say where
  { file: 'src/world/streetplan.js', from: "const own = !!Y.own;", to: "const own = !!Y.own && !Y.byKit;" },
  { file: 'src/world/streetplan.js', from: "if (!own) { const u = G && !G.side ? Y.len + 0.03 : -0.03,", to: "if (!own && Y.meters) put('meters', Y.meters[0], Y.meters[1], Y.meters[2], {}); else if (!own) { const u = G && !G.side ? Y.len + 0.03 : -0.03," }, // (a lot that knows which stretch of its side wall is free)
  // 11. a town's plants can say which form of a species (src/nature/proctrees.js growShrubs: shrub 0 hawthorn, 1 boxwood, 2 oleander, 3 rosemary, 4 lantana, 5 bougainvillea, 6 pittosporum, 7 photinia): plants(add) -> add('shrub', x, z, high, { v: 4 })
  { file: 'index.html', from: "const vi = Math.floor(u[0] * L.variants.length), GV = L.variants[vi], sc = g.s /", to: "const vi = g.v >= 0 ? g.v % L.variants.length : Math.floor(u[0] * L.variants.length), GV = L.variants[vi], sc = g.s /" },
  { file: 'index.html', from: "if (V.add(sp, g.x, groundAt(g.x, g.z) - 0.05, g.z, u[1] * TAU, sc, vi, g.t || [1, 1, 1])) counts.set", to: "if (V.add(sp, g.x, groundAt(g.x, g.z) - 0.05, g.z, g.a ?? u[1] * TAU, sc, vi, g.t || [1, 1, 1])) counts.set" }, // (a: turned that way, a hedge along its wall)
  // 12. shrubs kept in shape with shears, a species of their own: 'clipped' 0 a cone, 1 a ball, 2 a block of hedge a metre long
  { file: 'index.html', from: "'chamise', 'shrub', 'bush', 'iceplant']; /* sage", to: "'chamise', 'shrub', 'bush', 'iceplant', 'clipped']; /* sage" },
  { file: 'src/nature/proctrees.js', from: "    if (E.flat != null && y > E.flat * ru) return false;", to: "    if (E.clip) { const t = (y + rl) / (ru + rl), a = Math.hypot(x, z) / rx; return t > 0 && t < 1 && (E.clip === 'cone' ? a <= Math.min(1, 0.7 + t * 2.4) * Math.pow(1 - t, 0.6) : Math.pow(Math.abs(x / rx), 7) + Math.pow(Math.abs(z / rz), 7) + Math.pow(Math.abs(t * 2 - 1), 7) <= 1); }\n    if (E.flat != null && y > E.flat * ru) return false;" },
  { file: 'src/nature/proctrees.js', from: "rl: (H - L) * 0.46, lump: 0.32,", to: "rl: (H - L) * 0.46, lump: o.lump ?? 0.32, clip: o.clip, rz: o.rz," },
  { file: 'src/nature/proctrees.js', from: "  ];\n  const base = opts.base || 'assets/pbr/atlas/', T = { bark: await barkMat(THREE, base, 'brown'),", to: `    // kept in shape with shears
    { sp: 'clipped', form: { h: 1.5, w: 0.86, stems: 11, stemR: 0.012, up: true, sz: 0.2, cover: 3.4, clip: 'cone' }, tex: { grown: 'rosemary', leaf: 'needle', col: [[96, 118, 50], [112, 134, 58], [84, 104, 44]], stem: 'rgb(110,92,62)', stemW: 0.004, stems: 4, spread: 0.2, size: 0.021, leaves: 460 } },
    { sp: 'clipped', form: { h: 1.2, w: 1.35, stems: 12, stemR: 0.013, sz: 0.2, cover: 3.4, lump: 0.05 }, tex: { grown: 'boxwood', leaf: 'round', col: [[84, 112, 46], [100, 128, 54], [118, 142, 62]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.06, leaves: 210, sheet: 'leafset002', dark: 0.95 } },
    { sp: 'clipped', form: { h: 0.8, w: 1.04, stems: 14, stemR: 0.011, sz: 0.18, cover: 3.2, clip: 'box', rz: 0.62 }, tex: { grown: 'boxwood', leaf: 'round', col: [[70, 98, 46], [84, 112, 52], [98, 124, 60]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.06, leaves: 210, sheet: 'leafset002', dark: 0.85 } },
  ];
  const base = opts.base || 'assets/pbr/atlas/', T = { bark: await barkMat(THREE, base, 'brown'),` },
  { file: 'src/nature/proctrees.js', from: "bottlebrush: { trans: 0.2, sway: 0.014, list: [] }, iceplant: { trans: 0.18, sway: 0.002, list: [] } };", to: "bottlebrush: { trans: 0.2, sway: 0.014, list: [] }, iceplant: { trans: 0.18, sway: 0.002, list: [] }, clipped: { trans: 0.14, sway: 0.003, list: [] } };" },
];
