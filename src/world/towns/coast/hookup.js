// The coast handed to the game in one piece: the land's shape by the shoreline and the cliffs, the sea and the sand in place of the plain ocean, what the places need to know, the air. The shared files ask this and nothing else of the coast's modules.
//   const COAST = await createCoast({ THREE, sea: () => the sea's level in the game's metres, loadJSON })      null when its data is missing: the game goes on as before
//   COAST.land(x, z, h) -> h      the natural ground (outer.js terrainAt); h: what the height data says there, in the game's metres
//   COAST.post(x, z, h) -> h      a post of the drawn ground (outer.js carve, before the roads): under the cliffs' rock, the sheet of sand and the floors the places lay
//   COAST.stand(x, z, m, h)       what a foot lands on (outer.js meshAt): m the drawn mesh there, h the height data
//   COAST.raw = (x, z) -> h       set by outer.js: the height data itself, null where a tile has not come; COAST.drop() when one does. COAST.road = (x, z, m): on a street or its walk?
//   COAST.tile(x0, z0, T)         is any of this tile the coast's?
//   COAST.wet(points)             does most of this path lie over the sea (footpaths mapped along a pier)?
//   COAST.water(W, { scene, normals, grab, loadTex, groundAt })     takes the place of W.ocean, once its pictures are in
//   COAST.more()                  what C gets on top for build(C): sea, bluffs, below, waveAt, walk
//   COAST.fence(pos)             the wall in the sea, 100 feet out (fence.js), after every step of whoever walks, swims or drives
//   COAST.air(o)                  coastAir (air.js) for where you stand
import { createShore } from './shore.js';
import { createBluffs } from './bluff.js';
import { SHAPES, under, onFloor } from './floors.js';
import { setLots } from './lotland.js';
import { createSea } from './sea.js';
import { createSand, loadSand } from './sand.js';
import { coastAir } from './air.js';
import { createStrew, beachLayers, climbs } from './strew.js'; import { bumps } from './loose.js';
import { loadRocks } from './rocks.js';
import { coastStock } from './kit.js'; import { createFar } from './far.js'; import { createFence } from './fence.js'; import { at as trailAt, near as trailNear } from './trails.js'; import { trailStones } from './trailstones.js';
export async function createCoast({ THREE, sea, loadJSON = u => fetch(u).then(r => r.ok ? r.json() : null) }) {
  const J = await loadJSON('data/towns/coast/shore.json').catch(() => null); if (!J) return null; setLots(await loadJSON('data/towns/coast/lots.json').catch(() => null)); const S = createShore(J), L = createBluffs(S), CELL = 256, REACH = 460, by = new Map();
  // is there a shore round here at all? A look a cell, kept: inland that is the whole job
  const coastal = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 65536 + j; let v = by.get(k); if (v === undefined) by.set(k, v = !!S.near((i + 0.5) * CELL, (j + 0.5) * CELL, CELL * 0.71 + REACH)); return v; };
  const O = { S, L, raw: null, road: null, ocean: null, strew: null, coastal, drop: () => { L.forget(); nodes.clear(); if (O.strew && blind) { blind = false; O.strew.forget(); } } }; let blind = false; /* (something was laid out by a guess at the height) */ L.dem = (x, z) => { const h = O.raw ? O.raw(x, z) : null; return h === null || h === undefined ? null : h - sea(); };
  // the top of the beach as it is drawn: the sheet of sand goes from point to point, 8 m apart (shore.js field), so where the land steps up at a cliff's foot it is not where the land is. Whatever lies in the sand or walks on it goes by this. Over the sea's level; null: not known yet
  const nodes = new Map(), node = (i, j) => { const k = i * 65536 + j; let y = nodes.get(k); if (y !== undefined) return y; const x = i * 8 + 4, z = j * 8 + 4, d = L.dem(x, z), q = S.near(x, z, 260); if (d === null || !q) return null; y = (q.k === 1 || q.k === 3) && q.s < 0 && q.s > -q.w - 24 ? L.bed(x, z, d) : S.ground(x, z, q.s < 0 ? d : 3); if (nodes.size > 30000) nodes.clear(); nodes.set(k, y); return y; };
  L.sheet = (x, z) => { const a = (x - 4) / 8, b = (z - 4) / 8, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, p = node(i, j), q = node(i + 1, j), r = node(i, j + 1), s = node(i + 1, j + 1); return p === null || q === null || r === null || s === null ? null : (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v; };
  O.land = (x, z, h) => { const lo = h - sea() < 3; if (!coastal(x, z) && !lo) return h; const s = sea(); let y = L.land(x, z, h - s); for (const f of SHAPES) y = f(x, z, y); return y + s; }; // (low ground far from the shore may be sea all the same: the height data's water lies anywhere)
  const sand = (x, z) => { const q = S.near(x, z, 220); return q && S.flat(q) ? q : null; };
  O.post = (x, z, h, half = 15.7) => { if (!coastal(x, z)) return h - sea() < 3 ? O.land(x, z, h) : h; const s = sea(), d = h - s; let y = L.under(x, z, d, half); for (const f of SHAPES) y = Math.max(y, f(x, z, y)); if (sand(x, z)) y = Math.min(y, S.ground(x, z, d) - 0.38); return y - under(x, z, half) + s; };
  const rough = (x, z, y) => { const Z = O.ocean && O.ocean.sand && O.ocean.sand.loose, d = Z ? Z.at(x, z) : null; return d === null ? bumps(x, z, y) : d; }; // the lumps of the loose sand, and what feet have made of them
  O.stand = (x, z, m, h) => { if (!coastal(x, z)) return m; const q = S.near(x, z, 220); if (!q) return m; if (S.flat(q) && q.s < 0) { const y = L.sheet(x, z); if (y !== null) return Math.max(m, (L.kindAt(x, z) >= 0 ? Math.max(y, L.over(O.land(x, z, h) - sea(), y)) : y) + rough(x, z, y) + sea()); } if (trailNear(x, z, 9)) return trailAt(x, z, O.land(x, z, h) - sea()) + sea(); /* (every step of it) */ return S.flat(q) || L.kindAt(x, z) >= 0 && q.s > -200 ? Math.max(m, O.land(x, z, h)) : m; };
  O.tile = (x0, z0, T) => { for (let x = x0 + CELL / 2; x < x0 + T; x += CELL) for (let z = z0 + CELL / 2; z < z0 + T; z += CELL) if (coastal(x, z)) return true; return false; };
  O.wet = p => { let n = 0; for (let i = 0; i < p.length; i += 2) { const q = S.near(p[i], p[i + 1], 300); if (q && q.s > 6) n++; } return n * 2 > p.length / 2; };
  O.onFloor = onFloor; O.inland = (x, z) => { if (!coastal(x, z)) { const q = S.near(x, z, 6000); return q ? -q.s : 1e9; } const q = S.near(x, z, 900); return q ? -q.s : 900; };
  O.more = () => ({ sea: sea(), bluffs: L, below: (x, z, m = 0) => under(x, z, m) || (O.road && O.road(x, z, m) ? 0.35 : 0), /* (streets too: the cliffs' rock dives under them, or it lies over every road cut into the hill) */ waveAt: (x, z, t) => O.ocean ? O.ocean.waveAt(x, z, t) : { y: 0, s: 2000, br: 0, ww: 0, crest: 0 } });
  // prints and ruts are pressed into the loose sand itself (loose.js), not only into the picture of it (src/world/tracks.js, which goes on for the sand further off)
  O.tread = T => { const { foot, tyre, update } = T, Z = () => O.ocean && O.ocean.sand && O.ocean.sand.loose; T.foot = (x, z, yaw, left) => { foot(x, z, yaw, left); const q = left ? -0.11 : 0.11; if (Z()) Z().foot(x - Math.cos(yaw) * q, z + Math.sin(yaw) * q, yaw); }; T.tyre = (a, b, c, d, w) => { tyre(a, b, c, d, w); if (Z()) Z().tyre(a, b, c, d, w); }; T.update = (dt, x, z) => { update(dt, x, z); if (O.ocean && O.ocean.sand) O.ocean.sand.follow(x, z); }; return T; };
  // does nothing grow here? The sand from the sea to the foot of what stands behind it; the few plants of the upper beach are ours (strew.js)
  O.bare = (x, z) => { if (!coastal(x, z)) return false; const q = S.near(x, z, 220); return !!q && (S.flat(q) || (q.k === 2 && q.s > -3)); };
  // the brush on the bluffs, for the game's own shrubs (src/nature/brush.js asks spot by spot): wild() says what the land's cover grows; on a cliff by the sea ours goes over it: thick on the rim, clumps down the loose slopes, the wall bare. keep(x, z, r): roads, houses, walks
  const how = { size: 1 }; O.brush = (x, z, out, wild, keep) => { wild(); if (!coastal(x, z)) return; if (O.bare(x, z) && L.kindAt(x, z) < 0) { out[0] = 0; return; } const t = L.brushAt(x, z, how); if (t < 0) return; if (t === 0 || (keep && keep(x, z, 1.5)) || under(x, z, 1.5) > 0) { out[0] = 0; return; } out[0] = Math.min(0.94, t); out[1] = 2.35; out[2] = 0.72 * how.size; out[3] = 0.34; };
  O.rocky = (x, z) => { if (!coastal(x, z)) return false; const q = L.look(x, z); return !!q && q.k >= 0 && q.s > -150; }; // a cliff of ours stands here: no other rock on it (cliffs.js in outer.js)
  O.air = e => coastAir(e); { const hold = createFence({ shore: S, sea }); O.fence = p => coastal(p.x, p.z) || p.y < sea() + 2 ? hold(p) : false; }
  O.water = async (W, { scene, normals, grab, loadTex }) => { const [foam, tex, FJ] = await Promise.all([loadTex('assets/towns/coast/foam.webp', false), loadSand(THREE, loadTex), loadJSON('data/towns/coast/far.json').catch(() => null)]); if (!foam || Object.values(tex).some(t => !t.c)) return false; const old = W.ocean, beach = old.beach;
    const N = createSea(THREE, scene, { WU: W.WU, normals, foam, seaLevel: sea, shore: S, demAt: (x, z) => L.dem(x, z) ?? -8, land: (x, z, d) => L.bed(x, z, d), grab, beach }), B = createSand(THREE, scene, { WU: W.WU, sea: N, tex, bed: (x, z) => { const q = S.near(x, z, 220); return q && (q.k === 1 || q.k === 3) && q.s < 12 ? L.sheet(x, z) : null; } }), up = N.update;
    let D = null; N.onField = F => { if (!beach || !beach.place) return; const M = F.N * F.N; D ||= new Float32Array(M); const at = (i, j) => F.at(F.cx + (i + 0.5 - F.N / 2) * F.C, F.cz + (j + 0.5 - F.N / 2) * F.C); for (let j = 0; j < F.N; j++) for (let i = 0; i < F.N; i++) { const o = at(i, j); D[j * F.N + i] = o ? o.s : 2000; } beach.place(F.cx, F.cz, F.N, F.C, D, sea()); };
    // what lies loose on the beaches: stones under the cliffs, cobbles, driftwood, dune grass
    const lie = (x, z) => { let d = L.dem(x, z); if (d === null) { blind = true; d = 3; } return L.land(x, z, d); }, T = O.strew = beachLayers(createStrew(THREE, scene, { tex: coastStock(THREE).tex, roam: true, name: 'coast:strew', rocks: loadRocks() }), { shore: S, cliff: climbs(S, lie, L.talus), ground: (x, z) => { const y = lie(x, z); const q = sand(x, z), sh = q && q.s < 0 ? L.sheet(x, z) : null, t = sh === null ? y : L.kindAt(x, z) >= 0 ? Math.max(sh, L.over(y, sh)) : sh; return q && t < 3.4 ? t + bumps(x, z, t) : t; }, keep: (x, z) => under(x, z, 0.4) > 0 || !!(O.road && O.road(x, z, 0.6)) });
    trailStones(T, { land: lie });
    const FAR = N.far = FJ ? createFar(THREE, scene, { J: FJ, WU: W.WU, normals, seaLevel: sea, near: () => N.active ? N.mesh : null }) : null;
    N.update = (cam, t) => { up(cam, t); if (FAR) FAR.update(cam); B.update(cam); const p = cam.position, on = coastal(p.x, p.z); T.group.visible = on; if (on) { T.group.position.y = sea(); T.update(cam); } }; N.sand = B; N.beach = beach; scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); W.ocean = O.ocean = N; return true; };
  return O; }
