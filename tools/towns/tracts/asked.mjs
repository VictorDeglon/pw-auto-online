// What the tract houses ask of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the viewers run with them, the game once they're in.
export const PATCHES = [
  // 1. the near kit takes a town's own pieces, and a piece that brings its own matrix (a rafter, a panel on a slope)
  { file: 'src/world/bldkit.js', from: "Object.entries(blocks())", to: "Object.entries({ ...blocks(), ...(o.blocks ? o.blocks() : {}) })" },
  { file: 'src/world/bldkit.js', from: "it.m = new Float32Array(m4.compose(p, q, s).elements);", to: "it.m ||= new Float32Array(m4.compose(p, q, s).elements);" },
  // 2. a town plans a house's lot and draws house and lot itself
  { file: 'src/world/towns/index.js', from: "export const townRebuilt =", to: `// yard(o, Q): the lot of a building about to register, in the format of src/world/yards.js with own: true, or null (then the shared planner's); draw(B, T): that building into its chunk -> { items, near, tops } or null; col(B): its colours far off; blocks(): pieces for the near kit
export function townYard(o, Q) { const T = townAt(o.cx, o.cz); if (T && T.yard) try { const Y = T.yard(o, Q); if (Y) Y.T = T; return Y; } catch (e) { say(T, 'yard', e); } return null; }
export function townDraw(B, H) { const T = B.yard.T; try { return T.draw(B, H); } catch (e) { say(T, 'draw', e); } return null; }
export function townCol(B) { const Y = B.yard; if (Y && Y.own && Y.T.col) try { return Y.T.col(B); } catch (e) { say(Y.T, 'col', e); } return null; }
export function townFar(B, put, y0, ground) { const Y = B.yard; if (Y && Y.own && Y.T.far) try { return Y.T.far(B, put, y0, ground); } catch (e) { say(Y.T, 'far', e); } return false; }
export const townBlocks = () => Object.assign({}, ...TOWNS.map(T => T.blocks ? T.blocks() : {}));
export const townRebuilt =` },
  { file: 'index.html', from: "import { createTowns, townLook,", to: "import { createTowns, townYard, townDraw, townCol, townFar, townBlocks, townLook," },
  { file: 'index.html', from: "    B.yard = planYard(flat, B.roles, { onRoad: (x, z) => ROADS.onRoad(x, z, 0), inside: ROAD_FIT.inside, level: builtAt }, mulberry(Math.floor(B.seed * 1e6) + 11));", to: `    B.yard = townYard({ flat, roles: B.roles, cx, cz, h, P, seed: B.seed, rural: (zoneHere(cx, cz) || {}).kind === 'rural' }, { onRoad: (x, z) => ROADS.onRoad(x, z, 0), inside: ROAD_FIT.inside, level: builtAt }) || planYard(flat, B.roles, { onRoad: (x, z) => ROADS.onRoad(x, z, 0), inside: ROAD_FIT.inside, level: builtAt }, mulberry(Math.floor(B.seed * 1e6) + 11));
    { const c = townCol(B); if (c) { B.wallC = wallC = c.wall; B.roofC = c.roof; B.col = wallC.getHex(); } }` },
  { file: 'index.html', from: "        Y.fk = fenceKind(", to: "        Y.fk ||= fenceKind(" },
  { file: 'index.html', from: "      for (const sh of Y.shrubs) GARDEN.push(['scruboak'", to: "      for (const [q, hi] of Y.solids || []) { const y = yAt(q[0], q[1]); addPoly(q, y - 0.3, y + hi); } // what a town keeps in a yard: a boat, a shed, a hoop's pole\n      for (const sh of Y.shrubs) GARDEN.push(['scruboak'" },
  { file: 'index.html', from: "  const pc = roofPhotoColor(B); let form = RF.form,", to: `  if (B.yard && B.yard.own && WALLARR && ch.wall[0].b && !B.low) { // a town's own house and lot (src/world/towns/index.js)
    const w = ch.wall[0], L0 = w.L, sv = FAC, kit = townDraw(B, { ground: g, foot: g - base, photo: (c => c && { c, clay: isClay(c), mean: SURF.roofMean })(roofPhotoColor(B)), natural: s => WALLARR.paint[WALLARR.id(s)] === 0, drape: drapeAt, gone: f => BROKEN.has(fenceKey(f[0], f[1])),
      put: (to, skin, a, b, c, ua, ub, uc, n, col, fac) => { const s = to ? ch[to] : w, k = Array.isArray(col); if (!to) { s.L = WALLARR.id(skin); FAC = fac; } tri(s, a, b, c, k ? col[0] : col, k ? col[1] : col, k ? col[2] : col, ua, ub, uc, n[0], n[1], n[2]); } });
    w.L = L0; FAC = sv; if (kit) { for (const [x, y, z] of kit.tops) chimneyAt(x, y, z); drawYard(ch, B); if (!B.kit && KIT_REACH) { B.kit = true; theKit().add(B, kit.items, () => kit.near); } return; } }
  const pc = roofPhotoColor(B); let form = RF.form,` },
  { file: 'index.html', from: "if (!B.kit && KIT_REACH) { B.kit = true; (BKIT || (BKIT = createBldKit(scene, { reach: () => KIT_REACH, wear: { value: SURF && SURF.T.wear && SURF.T.wear.c }, night: SURF && SURF.U.uNight, time: LAMPS && LAMPS.U.uLampT }))).add(B,", to: "if (!B.kit && KIT_REACH) { B.kit = true; theKit().add(B," },
  { file: 'index.html', from: "let BKIT = null; const KIT_REACH =", to: "let BKIT = null; const theKit = () => BKIT || (BKIT = createBldKit(scene, { reach: () => KIT_REACH, blocks: townBlocks, wear: { value: SURF && SURF.T.wear && SURF.T.wear.c }, night: SURF && SURF.U.uNight, time: LAMPS && LAMPS.U.uLampT })), KIT_REACH =" },
  // 3. a lot a town draws: drawYard leaves it the paving, the beds, the garage's lamps and what stands about; the steps and walls of a slope stay its own
  { file: 'index.html', from: "  if (Y.drive) { if (dirt && ch.trail)", to: "  if (Y.own) { /* (drawn with the house) */ } else { if (Y.drive) { if (dirt && ch.trail)" },
  { file: 'index.html', from: "if (Y.walk2) pave(Y.walk2, conc);", to: "if (Y.walk2) pave(Y.walk2, conc); }" },
  { file: 'index.html', from: "  for (const q of Y.beds) {\n    pave(q, BED", to: "  if (!Y.own) for (const q of Y.beds) {\n    pave(q, BED" },
  { file: 'index.html', from: "    } else obox(ch.wall[3], mx, mz, F.tx, F.tz, 0.78, 0.65, y - 0.3, y + 0.17, CONC);", to: "    } else if (!Y.own) obox(ch.wall[3], mx, mz, F.tx, F.tz, 0.78, 0.65, y - 0.3, y + 0.17, CONC);" },
  { file: 'index.html', from: "  if (Y.gar) { // a trim header", to: "  if (Y.gar && !Y.own) { // a trim header" },
  { file: 'index.html', from: "  for (const f of Y.fences) { if (BROKEN", to: "  if (!Y.own) for (const f of Y.fences) { if (BROKEN" },
  // 4. from past LOD_BLD a town's house keeps its own roofs
  { file: 'index.html', from: "  if (!B.canopy) farProxy(chunkAt(cx, cz).far, flat,", to: "  const farGb = B.canopy ? null : chunkAt(cx, cz).far; if (farGb && !townFar(B, (a, b, c, col, n) => tri(farGb, a, b, c, col, col, col, null, null, null, n[0], n[1], n[2]), Math.min(mn, B.base + 0.6) - 0.3, B.ground ?? base + 0.6)) farProxy(farGb, flat," },
  // 5. a town's stones can say which of the sculpted ones will do: plants(add) -> add('boulder', x, z, metres across, { kinds, sunk })
  { file: 'src/world/towns/index.js', from: "T.plants((sp, x, z, h) => add({ x, z, sp, s: h, by: 'h' }), U)", to: "T.plants((sp, x, z, h, more) => add({ x, z, sp, s: h, by: 'h', ...more }), U)" },
  // 6. the light a lamp throws on its wall: LAMP_ON (blocks.js) reads aKey, which this shader never declared, so it did not compile (seen in the browser; not a tract matter)
  { file: 'src/world/bldkit.js', from: "vertexShader: `attribute float aW; uniform float uKN, uKT;", to: "vertexShader: `attribute float aW; attribute vec3 aKey; uniform float uKN, uKT;" },
  // 7. shingles: the dark runs repeated every 1.44 m across every roof in the game, and read as waves; now wider apart, bent, and only on parts of some roofs (seen in the browser)
  { file: 'src/world/surfaces.js', from: "diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.55, 0.95, wFlake(vec2(vGuv.x * 1.6, vGuv.y * 0.14), 2.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.1, 0.1)", to: "diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.38, 0.82, sVn(vWPos.xz * 0.13 + 5.0)) * smoothstep(0.5, 0.95, wFlake(vec2(vGuv.x * 0.61 + 0.4 * sVn(vec2(vGuv.x * 1.3, 2.0)), vGuv.y * 0.14), 2.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.1, 0.1)" },
  // 8. membrane roofs, flat and pitched: white times a scan whose mean is 0.045 is black; what lies on them here is pale grey and tan cap sheet
  { file: 'index.html', from: "rcol = hex(0xffffff).multiplyScalar(0.85 + P.r2 * 0.2);", to: "rcol = mat === 'membrane' ? hex(0xb4afa3).multiplyScalar((0.7 + P.r2 * 0.35) / 0.045) : hex(0xffffff).multiplyScalar(0.85 + P.r2 * 0.2);" },
  { file: 'index.html', from: "    else if (mat === 'tile') rc = new THREE.Color(...rc.toArray()", to: "    else if (mat === 'membrane') rc = rc.clone().lerp(hex(0xb4afa3), 0.75).multiplyScalar(1 / 0.045); // (the scan is nearly black: 0.045)\n    else if (mat === 'tile') rc = new THREE.Color(...rc.toArray()" },
  // 9. tiles at their true size: the clay scan has some 25 tiles across and 12 courses, the concrete one 16 and 13; at 2.2 and 2.0 m a repeat a tile was 9 to 12 cm wide. The shader's own tone per tile (0.28 by 0.34 m) now falls on the scan's tiles
  { file: 'src/world/surfaces.js', from: "clay: roofMaterial(THREE, T.roof_clay, U, { tile: 2.2,", to: "clay: roofMaterial(THREE, T.roof_clay, U, { tile: 4.6," },
  { file: 'src/world/surfaces.js', from: "tile: roofMaterial(THREE, T.roof_tile, U, { tile: 2.0,", to: "tile: roofMaterial(THREE, T.roof_tile, U, { tile: 4.4," },
  // 10. the street kit's mat and pots at a door that stands back from the frame's line (Y.doorD: how far behind it, a town's own lots say)
  { file: 'src/world/streetplan.js', from: "const py = H.porch(B), P = pt(Y.door + 0.48, 0.5);", to: "const py = H.porch(B), dd = Y.doorD || 0, P = pt(Y.door + 0.48, dd + 0.5);" },
  { file: 'src/world/streetplan.js', from: "put('pots', ...pt(Y.door - 0.05, 0.42), r() * 6,", to: "put('pots', ...pt(Y.door - 0.05, dd + 0.42), r() * 6," },
  { file: 'src/world/streetplan.js', from: "...pt(Y.door + 0.95, 0.55), out + 0.3,", to: "...pt(Y.door + 0.95, dd + 0.55), out + 0.3," },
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
