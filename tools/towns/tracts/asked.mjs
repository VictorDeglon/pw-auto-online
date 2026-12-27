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
  { file: 'index.html', from: "  if (Y.mail) { // a mailbox", to: "  if (Y.mail && !Y.own) { // a mailbox" },
  { file: 'index.html', from: "  for (const f of Y.fences) { if (BROKEN", to: "  if (!Y.own) for (const f of Y.fences) { if (BROKEN" },
  { file: 'index.html', from: "  if (Y.ac) box3(ch.wall[3]", to: "  if (!Y.own) { if (Y.ac) box3(ch.wall[3]" },
  { file: 'index.html', from: "z, 0.58, 1.05, 0.68, hex(BIN_COLORS[k]));", to: "z, 0.58, 1.05, 0.68, hex(BIN_COLORS[k])); }" },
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
];
