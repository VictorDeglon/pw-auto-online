// The outer world: everything within 50 km of Poway's hand-built core (beaches, downtown San Diego, Miramar,
// Escondido, the back country), streamed from assets/world (built by tools/world) in 2 km tiles as you move.
//
// A tile arrives as data first: its terrain posts, its roads (graph edges, plus copies of the neighbours' roads that
// reach into it) and a RoadSurface over them (src/world/roadsurface.js, the same road, curb and junction rules as the
// core). Height questions anywhere outside the core photo go to the tile under that point, so the terrain mesh, the
// roads draped on it, wheels, feet and bullets all use one surface. A tile is built (meshes, collision, the road graph
// for traffic and the GPS) once it and its eight neighbours have their data; buildings come from the same footprints
// as their collision polygons, through the core's addBuilding, so what you see is what you hit.
//
//   createOuter(E) -> OUTER   E: engine hooks from index.html (see the bottom of index.html's world setup)
//   OUTER.init()              fetch the tile index (no-op without assets/world)
//   OUTER.update(dt)          stream around the player; builds run a few milliseconds a frame
//   OUTER.terrainAt / meshAt / surfaceAt / onRoad / onAsphalt / carveAt   height and road queries (null / false
//                             when no outer tile answers for that point)
import { landNormals } from './landnormals.js';
import { RoadSurface } from './roadsurface.js';
import { netSteps } from './curves.js';
import { mendPosts } from './posts.js';
import { readGrades } from './grades.js';
import { buildRoadside } from './freeway.js';
import { buildMarks } from './roadmarks.js';
import { fontsReady } from './signfaces.js';
import { buildCliffs, sandAt } from './cliffs.js';
import { fineGround, fineAt, fineMesh, fineSlope } from './fineground.js'; import { createRim } from './rim.js';
import { buildBridges } from './bridges.js';
import { place, lengthOf, cutGrades } from './towns/coast/cuts.js';

// what's built and kept follows the graphics preset's view distance (Potato 750 m .. Ultra 3000 m), measured from you
// to the nearest edge of a tile: built within view + 300 m, data a tile further out (so roads crossing in have heights)
const BUILD_PAD = 300, UNBUILD_PAD = 1500, DATA_PAD = 2300, DROP_PAD = 4500;
const SUB = 4;                   // a tile's meshes are split 4 x 4 (500 m): drawn, detailed and shadowed by distance
const BUDGET = 7;                // ms of tile building per frame
const URGENT = 14, HURRY = 160;  // ... when the ground under you isn't built yet; behind the fast-travel hold
const IDLE = 4;                  // ... on the menu: where you'll start, a little at a time (the menu stays quick)
const STEP = 3;                  // a builder yields after this many ms (one step can't hold up a frame)
let stepT0 = 0;
const due = () => performance.now() - stepT0 > STEP;

// the stretches of a median where its two roads are near enough in height for one to be graded between them; where they part (a ramp climbing away from its freeway) the ground keeps its own bank
function flatParts(m, y) {
  const n = m.L.length / 2, ok = []; let bad = 0; for (let k = 0; k < n; k++) { const a = y(m.L[k * 2], m.L[k * 2 + 1]), b = y(m.R[k * 2], m.R[k * 2 + 1]), w = Math.hypot(m.R[k * 2] - m.L[k * 2], m.R[k * 2 + 1] - m.L[k * 2 + 1]); ok.push(!(Math.abs(a - b) > 0.25 + 0.14 * w)); if (!ok[k]) bad++; }
  if (!bad) return [m]; const out = []; for (let k = 0; k < n; k++) { if (!ok[k]) continue; let e = k; while (e + 1 < n && ok[e + 1]) e++; if (e - k >= 2) out.push(Object.assign({}, m, { L: m.L.slice(k * 2, e * 2 + 2), R: m.R.slice(k * 2, e * 2 + 2) })); k = e; } return out;
}
export function createOuter(E) {
  const { THREE } = E;
  const O = { ready: false, idx: null, tiles: new Map(), building: null, preps: [], stats: { built: 0, data: 0, edges: 0, buildings: 0 }, onBuilt: null, epoch: 0 }; // epoch: goes up as each tile's ground arrives
  let T = 2000, HN = 65, HC = 31.25, I0 = 0, J0 = 0, I1 = -1, J1 = -1;
  const key = (i, j) => i + '_' + j;

  O.init = async () => {
    try {
    O.fill = fetch('assets/world/f/list.json').then(r => r.ok ? r.json() : null).then(l => new Set(l || [])).catch(() => null);
    O.signs = Promise.all([fetch('assets/world/signs.json.gz'), fontsReady()]).then(v => v[0]).then(r => r.ok ? gunzipJSON(r) : null).then(j => j && j.tiles).catch(() => null); // what the freeways' signs say, by tile and road (tools/world/freewaysigns.py)
      const r = await fetch('assets/world/index.json'); if (!r.ok) return false;
      const idx = await r.json(); O.idx = idx;
      T = idx.tile; HN = idx.hn; HC = idx.hcell; I0 = idx.i0; J0 = idx.j0; I1 = idx.i1; J1 = idx.j1;
      O.ready = true; return true;
    } catch (e) { console.warn('[outer] no outer world', e); return false; }
  };
  O.has = (i, j) => !!(O.idx && O.idx.tiles[key(i, j)]);
  O.bounds = () => O.idx && O.idx.bounds;

  // ---------------------------------------------------------------- per-tile height and road queries
  let lastT = null; // height queries come in runs from the same place: check the last tile first
  const tileOf = (x, z) => {
    const L = lastT; if (L && x >= L.x0 && x < L.x0 + T && z >= L.z0 && z < L.z0 + T && O.tiles.get(L.k) === L) return L;
    const t = O.tiles.get(key(Math.floor(x / T), Math.floor(z / T))); if (t) lastT = t; return t;
  };
  function gridAt(t, g, x, z) { // the tile mesh's triangulation: same split as the core terrain (tri3)
    const gx = (x - t.x0) / HC, gz = (z - t.z0) / HC;
    const i = Math.min(HN - 2, Math.max(0, Math.floor(gx))), j = Math.min(HN - 2, Math.max(0, Math.floor(gz)));
    const fx = Math.min(1, Math.max(0, gx - i)), fy = Math.min(1, Math.max(0, gz - j)), k = j * HN + i;
    const h00 = g[k], h10 = g[k + 1], h01 = g[k + HN], h11 = g[k + HN + 1];
    return fx > fy ? h00 + (h10 - h00) * fx + (h11 - h10) * fy : h00 + (h11 - h01) * fx + (h01 - h00) * fy;
  }
  const coast = () => E.coast ? E.coast() : null; // the shore's own land (src/world/towns/coast/hookup.js): beaches, cliffs, the sea's bed
  const RIM = E.rect ? createRim({ rect: E.rect, T, core: E.coreTerrainAt }) : null, rimCell = (t, x, z) => RIM.cell(t.x0 + Math.floor((x - t.x0) / HC) * HC, t.z0 + Math.floor((z - t.z0) / HC) * HC, HC); // t.raw: the tile's own survey, where some of its ground is joined to Poway's
  O.rawAt = (x, z) => { const t = tileOf(x, z); return !t || !t.hN ? null : t.raw && rimCell(t, x, z) ? RIM.at(x, z, (a, b) => gridAt(t, t.raw, a, b)) : gridAt(t, t.hN, x, z); };
  O.terrainAt = (x, z) => { const h = O.rawAt(x, z), S = h === null ? null : coast(); return S ? S.land(x, z, h) : h; };
  O.meshAt = (x, z, feet = false) => { const t = tileOf(x, z), m = t && t.fine ? fineAt(t.fine, HC, x - t.x0, z - t.z0) : t && t.hM ? gridAt(t, t.hM, x, z) : null, S = m === null ? null : coast(); return S ? S.stand(x, z, m, gridAt(t, t.hN, x, z), feet === true) : m; };
  // the natural ground for the road profiles: null where it's an outer tile whose data isn't here yet (the core's coarse
  // fallback is tens of metres off out there; src/world/roadsurface.js makes such a profile provisional instead)
  const natural = (x, z) => { const h = O.terrainAt(x, z); return h !== null ? h : E.inCorePhoto(x, z, 2) || !O.has(Math.floor(x / T), Math.floor(z / T)) ? E.coreTerrainAt(x, z) : null; };
  O.surfaceAt = (x, z) => { const t = tileOf(x, z); return t && t.rs ? t.rs.surfaceAt(x, z, natural) : null; };
  O.tileAt = tileOf; Object.defineProperty(O, "size", { get: () => T });
  O.onRoad = (x, z, m = 0) => { const t = tileOf(x, z); return !!(t && t.rs && t.rs.onRoad(x, z, m)); };
  O.onAsphalt = (x, z, m = 0) => { const t = tileOf(x, z); return !!(t && t.rs && t.rs.onAsphalt(x, z, m)); };
  O.carveAt = (x, z, d) => { const t = tileOf(x, z); return t && t.rs ? t.rs.carveAt(x, z, d) : 0; };
  // bridges and tunnels: the deck at (x, z) for someone at height y (roadsurface.js deckAt), and road ri of a tile's own deck there (paving it)
  O.deckAt = (x, z, out, y, fx, fz) => { const t = tileOf(x, z); return t && t.rs && t.rs.dcells ? t.rs.deckAt(x, z, natural, out, y, fx, fz) : null; };
  O.slopeAt = (x, z, out) => { const t = tileOf(x, z); return !!(t && t.fine) && fineSlope(t.fine, HC, x - t.x0, z - t.z0, out); }; // which way the ground there faces
  O.deckOf = (rs, ri, x, z, out) => rs.deckOf(ri, x, z, natural, out);
  O.apronAt = (x, z, lotAt) => { const t = tileOf(x, z); return t && t.rs && t.fine ? t.rs.apronAt(x, z, natural, O.meshAt, lotAt) : null; }; // the graded strip beside a road, over the ground's mesh
  O.medianTop = (x, z) => { const t = tileOf(x, z); if (!t || !t.built || !t.rs || !t.flat) return null; const M = t.mids && t.mids.medians === t.flat ? t.mids : (t.mids = Object.assign(Object.create(t.rs), { medians: t.flat, _mg: null })); return M.medianTop(x, z, O.surfaceAt, true); }; // the ground between two carriageways, as it was paved
  O.fillTop = (x, z) => { const t = tileOf(x, z); return t && t.built && t.rs ? t.rs.fillTop(x, z, O.surfaceAt, true) : null; };
  O.edgeAt = (x, z) => { const t = tileOf(x, z); if (!t || !t.built || !t.rs) return null; const rs = t.rs, q = rs.query(x, z, {}); return q && rs.roads[q.road][1] <= 5 ? { d: q.d - rs.hw(q.road, q.s), t: rs.roads[q.road][1], curb: !!rs.curb[q.road], deck: !!(rs.spans && rs.spans[q.road] && rs.inSpan(q.road, q.s, 1)) } : null; }; // how far off the nearest road's asphalt, and which kind of road (src/world/verge.js)
  O.curbAt = (x, z) => { const t = tileOf(x, z); if (!t || !t.rs) return false; const q = t.rs.query(x, z, {}); return !!(q && t.rs.curb[q.road]); }; // a town street here?
  O.loadedAt = (x, z) => { const t = tileOf(x, z); return !!(t && t.ready); };
  O.streetAt = (x, z) => { // the named road you're on or next to, from the tile's road surface
    const t = tileOf(x, z); if (!t || !t.rs) return '';
    const q = t.rs.query(x, z, {}); if (!q || q.d - t.roads[q.road][2] / 2 > 25) return '';
    const n = t.roads[q.road][0]; return n >= 0 && t.d ? t.d.names[n] || '' : '';
  };
  // how far round (x, z) the ground is built: to the nearest tile that should be there and isn't yet (max: far enough)
  O.gap = (x, z, max) => { let best = max; for (let j = Math.floor((z - max) / T); j <= Math.floor((z + max) / T); j++) for (let i = Math.floor((x - max) / T); i <= Math.floor((x + max) / T); i++) {
    const t = O.tiles.get(key(i, j)), x0 = i * T, z0 = j * T; if (t && t.built || !O.has(i, j) || E.inCorePhoto(x0, z0, 0) && E.inCorePhoto(x0 + T, z0 + T, 0)) continue; best = Math.min(best, rectDist({ x0, z0 }, { x, z })); } return best; };
  O.builtAt = (x, z) => { const t = tileOf(x, z); return !!(t && t.built) || !O.has(Math.floor(x / T), Math.floor(z / T)); };

  // ---------------------------------------------------------------- streaming
  let scanT = 0, cullT = 0;
  const rectDist = (t, f) => Math.hypot(Math.max(t.x0 - f.x, 0, f.x - t.x0 - T), Math.max(t.z0 - f.z, 0, f.z - t.z0 - T));
  O.update = dt => {
    if (!O.ready) return;
    const f = E.focus(), view = E.view();
    if ((scanT -= dt) <= 0) {
      scanT = 0.5;
      const R = view + DATA_PAD, i0 = Math.floor((f.x - R) / T), i1 = Math.floor((f.x + R) / T), j0 = Math.floor((f.z - R) / T), j1 = Math.floor((f.z + R) / T);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (O.has(i, j) && !O.tiles.has(key(i, j)) && rectDist({ x0: i * T, z0: j * T }, f) < R) fetchTile(i, j);
      for (const t of O.tiles.values()) { // drop what's well out of range
        const d = rectDist(t, f);
        if (d > view + DROP_PAD) unload(t); else if (d > view + UNBUILD_PAD && t.built) unbuild(t);
      }
    }
    // build the nearest tile that's ready (its neighbours' data in, so roads reaching across have their heights)
    if (!O.building) {
      let best = null, bd = 1e9;
      for (const t of O.tiles.values()) {
        if (t.built || !t.ready || t.broken) continue;
        const d = rectDist(t, f); if (d > view + BUILD_PAD) continue;
        let ok = true;
        for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) {
          const n = O.tiles.get(key(t.i + a, t.j + b));
          if (O.has(t.i + a, t.j + b) && !(n && (n.ready || n.failed))) { ok = false; if (!n) fetchTile(t.i + a, t.j + b); break; } // a corner neighbour can be past the data range: ask for it
        }
        if (ok && d < bd) { bd = d; best = t; }
      }
      if (best) { best.job = buildTile(best); O.building = best; best.b0 = performance.now(); best.work = 0; }
    }
    // waiting behind "Loading the area" (fast travel): nearly the whole frame; standing where nothing's built yet: a bit more
    const t0 = performance.now(), budget = E.hurry && E.hurry() ? HURRY : E.idle && E.idle() ? IDLE : O.builtAt(f.x, f.z) ? (E.budget ? E.budget(BUDGET) : BUDGET) : URGENT; // E.budget: what the frame leaves (src/budget.js)
    if (O.preps.length) { // tile data: terrain, road surface, carving (nearest tiles first)
      O.preps.sort((a, b) => rectDist(a, f) - rectDist(b, f));
      while (O.preps.length && performance.now() - t0 < budget * 0.6) { const t = O.preps[0], s0 = stepT0 = performance.now(); const done = O.tiles.get(t.k) !== t || t.prep.next().done; /* (dropped, or dropped and made again under the same name) */ slow('prep:' + (t.phase || ''), performance.now() - s0, t); if (done) { O.preps.shift(); t.prep = null; } }
    }
    if (O.building) { // run the builder for a few milliseconds
      const b = O.building;
      while (performance.now() - t0 < budget) {
        let r; const s0 = stepT0 = performance.now();
        try { r = b.job.next(); } catch (e) { console.error('[outer] tile', b.k, e); E.setSink(null); E.holdPolys(null); unbuild(b); b.broken = true; break; } // one bad tile mustn't stop the frame
        slow('build:' + (b.phase || ''), performance.now() - s0, b); if (r.done) { b.job = null; O.building = null; O.stats.lastBuild = { tile: b.k, wallS: +((performance.now() - b.b0) / 1000).toFixed(1), workMs: Math.round(b.work + performance.now() - t0) }; break; } }
      if (O.building === b) b.work += performance.now() - t0;
    }
    // culling, twice a second: each 500 m piece drawn within view, its small stuff within the detail range, shadows near
    if ((cullT -= dt) <= 0) {
      cullT = 0.5; const lodNear = E.lodNear(), lodFine = E.lodFine ? E.lodFine() : lodNear, lodBld = E.lodBld ? E.lodBld() : 1e9, shNear = E.shadowNear(); let shown = 0;
      for (const t of O.tiles.values()) if (t.subs) for (const sb of t.subs) {
        const d = E.chunkOff(sb, f.x, f.z, T / SUB * 0.71), vis = d < view + 150;
        if (sb.group.visible !== vis || sb.group.matrixWorldAutoUpdate !== vis) { sb.group.visible = sb.group.matrixWorldAutoUpdate = vis; if (!vis) sb.group.updateMatrixWorld(true); } // hidden: out of the matrix pass
        if (!vis) continue; shown++;
        const near = d < lodNear, fine = d < lodFine, bld = d < lodBld && (!sb.L || sb.L.built), sh = d < shNear; if (sb.near === near && sb.fine === fine && sb.bld === bld && sb.sh === sh) continue; sb.near = near; sb.fine = fine; sb.bld = bld; sb.sh = sh;
        for (const m of sb.group.children) { if (m.userData.lod) { if (E.lodVis) E.lodVis(m, near, fine, bld); else m.visible = near; } if (m.userData.cast === undefined) m.userData.cast = m.castShadow; m.castShadow = m.userData.cast && sh; }
      }
      O.stats.shown = shown;
    }
  };
  // a tile's data, ready before anything is drawn: terrain, roads, the road surface
  const tries = new Map(); // tile -> failed downloads so far
  async function fetchTile(i, j) {
    const t = { i, j, k: key(i, j), x0: i * T, z0: j * T, hN: null, hM: null, rs: null, built: false, group: null, subs: null, polys: [], bld: [0, 0], edges: 0 };
    O.tiles.set(t.k, t);
    try {
      const gp = fetch(`assets/world/g/${t.k}.json.gz`).then(r => r.ok ? gunzipJSON(r) : null).catch(() => null); // its roads' heights (tools/world/grades.mjs); without them it works them out itself, and has no bridges
      const r = await fetch(`assets/world/t/${t.k}.json.gz`); if (!r.ok) throw new Error(r.status); t.sg = ((await O.signs) || {})[t.k];
      const fp = ((await O.fill) || new Set()).has(t.k) ? fetch(`assets/world/f/${t.k}.json.gz`).then(r => r.ok ? gunzipJSON(r) : null).catch(() => null) : null; // the houses the map leaves out on its streets (tools/world/footprints.py)
      const d = await gunzipJSON(r), g = await gp, f = await fp; if (!O.tiles.has(t.k)) return; t.gd = g; if (f) { d.b ||= []; for (const b of f.b) d.b.push([b[0] * 0.1, b[2] || 0, b[1], 0, b[3]]); if (f.ar) (d.ar ||= []).push(...f.ar); }
      t.d = d; t.prep = prepare(t); O.preps.push(t); tries.delete(t.k); // run a few milliseconds a frame in update()
    } catch (e) {
      console.warn('[outer] tile', t.k, e); t.failed = true;
      // a flaky connection mustn't leave a hole for good: forget it after a while (2 s, 4 s, ... a minute) and the next scan asks again
      const n = (tries.get(t.k) || 0) + 1; tries.set(t.k, n);
      setTimeout(() => { if (O.tiles.get(t.k) === t) O.tiles.delete(t.k); }, Math.min(60, 2 ** n) * 1000);
    }
  }
  function* prepare(t) {
    if (!t.d) return; // dropped before its turn came
    const d = t.d, x0 = t.x0, z0 = t.z0, s = 0.1; t.phase = 'parse';
    const abs = a => { const out = new Float32Array(a.length); let x = 0, z = 0; for (let k = 0; k < a.length; k += 2) { x += a[k]; z += a[k + 1]; out[k] = x0 + x * s; out[k + 1] = z0 + z * s; } return out; }; // delta-coded decimetres
    for (let j = 0, h = d.h; j < HN; j++) for (let i = 1; i < HN; i++) h[j * HN + i] += h[j * HN + i - 1]; // the posts: steps along each row
    mendPosts(d.h, HN); // (holes in the elevation data)
    // terrain: raw metres -> the game's exaggerated relief; inside the core photo, the core's own ground
    const hN = new Float32Array(HN * HN), own = (a, b) => gridAt(t, t.raw, a, b); t.raw = RIM && RIM.near(x0, z0) ? Float32Array.from(d.h, v => E.exag(v * 0.1) - E.HBASE()) : null;
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
      const x = x0 + i * HC, z = z0 + j * HC, k = j * HN + i;
      hN[k] = E.inCorePhoto(x, z, 2) ? E.coreTerrainAt(x, z) : t.raw ? RIM.at(x, z, own) : E.exag(d.h[k] * 0.1) - E.HBASE();
    }
    t.hN = hN; O.epoch++; { const S = coast(); if (S) { S.raw = O.rawAt; S.road = O.onRoad; S.drop(); } }
    // roads: own edges then context copies, in the core's road format [name, type, width, pts, mph]
    const roads = [];
    let cuts = 0; const from = [], raw = [], pieces = (e, i) => { const p = abs(e[6]), L = E.cutRoad ? E.cutRoad(e[5] >= 0 ? d.names[e[5]] : '', p, e[2]) : null; raw[i] = lengthOf(p); if (!L || L.length === 1 && L[0].length === p.length) { from.push([i, 0, 1]); return [e]; } cuts++; // a street or path that runs onto a floor a town lays itself stops there
      const same = (q, i) => Math.hypot(q[i] - p[i ? p.length - 2 : 0], q[i + 1] - p[i ? p.length - 1 : 1]) < 0.05; return L.map(q => { from.push([i, ...place(p, q)]); const o = e.slice(); o[0] = same(q, 0) ? e[0] : 'c' + t.k + ':' + cuts++; o[1] = same(q, q.length - 2) ? e[1] : 'c' + t.k + ':' + cuts++; o.p = Float32Array.from(q); return o; }); };
    t.edges = (d.e || []).flatMap(pieces).map(e => { const p = e.p || abs(e[6]), X = E.lanesOf ? E.lanesOf(e[2], e[3], e[4], e[7]) : null, w = X ? X.w : E.roadWidth ? E.roadWidth(e[2], e[3] * E.ROAD_SCALE, e[4]) : e[3] * E.ROAD_SCALE, rd = [e[5], e[2], w, Array.from(p), e[7]]; if (X) rd.x = X; roads.push(rd); return { a: e[0], b: e[1], t: e[2], w, x: X || undefined, ow: e[4], name: e[5] >= 0 ? d.names[e[5]] : '', p, mph: e[7], fl: e[8] }; }); if (t.sg) for (const k in t.sg) if (t.edges[k]) { t.edges[k].sg = t.sg[k]; if (t.sg[k][7]) roads[k].pcc = 1; }
    t.ownN = roads.length;
    // the neighbours' streets near the border: as they are where that tile is here already (the copies are rough, up to half a metre off, and a street that lay twice was a bump at every border), else the copy
    const ends = p => [Math.round(p[0]), Math.round(p[1]), Math.round(p[p.length - 2]), Math.round(p[p.length - 1])], real = new Map(), four = (a, b, c, e) => a + ',' + b + ',' + c + ',' + e; t.border = [];
    for (const r of roads) { const p = r[3], e = Math.min(p[0], p[p.length - 2]) - x0 < 90 || x0 + T - Math.max(p[0], p[p.length - 2]) < 90 || Math.min(p[1], p[p.length - 1]) - z0 < 90 || z0 + T - Math.max(p[1], p[p.length - 1]) < 90; if (e) t.border.push([r[2], p.slice()]); }
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const n = (a || b) && O.tiles.get(key(t.i + a, t.j + b)); if (n && n.border) for (const q of n.border) real.set(four(...ends(q[1])), q); }
    const near = (p, q) => { for (let k = 0; k < p.length; k += 2) { let m = 1e9; for (let s = 0; s + 3 < q.length; s += 2) { const ux = q[s + 2] - q[s], uz = q[s + 3] - q[s + 1], u = Math.max(0, Math.min(1, ((p[k] - q[s]) * ux + (p[k + 1] - q[s + 1]) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(q[s] + ux * u - p[k], q[s + 1] + uz * u - p[k + 1])); } if (m > 1.5) return false; } return true; }; // (two streets between the same two corners: the other one isn't it)
    const same = p => { const [a, b, c, e] = ends(p); for (let i = 0; i < 81; i++) { const q = real.get(four(a + i % 3 - 1, b + (i / 3 | 0) % 3 - 1, c + (i / 9 | 0) % 3 - 1, e + (i / 27 | 0) % 3 - 1)); if (q && near(p, q[1])) return q; } return null; };
    for (const x of d.x || []) for (const p of E.cutRoad ? (E.cutRoad('', Array.from(abs(x[2])), x[0]) || [Array.from(abs(x[2]))]).map(l => Array.from(l.p || l)) : [Array.from(abs(x[2]))]) { const q = same(p); roads.push([-1, x[0], q ? q[0] : E.roadWidth ? E.roadWidth(x[0], x[1] * E.ROAD_SCALE, 0) : x[1] * E.ROAD_SCALE, q ? q[1].slice() : p, 0]); }
    // the streets as curves, as in the core (lanes.js roundBends): the ends stay, and the neighbours' roads are in here too, so a street goes over a tile's edge without a kink
    // (drives keep their straight pieces, and the points where they meet a street stay)
    { const pt = (x, z) => Math.round(x * 10) * 4194304 + Math.round(z * 10), pins = new Set(); for (const r of roads) if (r[1] > 5) for (let k = 0; k < r[3].length; k += 2) pins.add(pt(r[3][k], r[3][k + 1]));
      const g = netSteps(roads.map(r => r[1] > 5 ? null : { p: r[3] }), { half: i => roads[i][2] / 2 + 2, more: () => ({ fair: 0.25, fine: 1.4 }), fixed: (x, z) => pins.has(pt(x, z)), joins: (i, j) => (roads[i][1] === 0) === (roads[j][1] === 0) }); let q = g.next(); while (!q.done) { if (due()) yield; q = g.next(); }
      q.value.forEach((q, i) => { if (!q || q.p.length < 4) return; roads[i][3] = q.p; if (i < t.ownN) t.edges[i].p = Float32Array.from(q.p); }); }
    t.roads = roads;
    t.blds = []; for (const b of d.b || []) { t.blds.push([b[0], b[1], Array.from(abs(b[2])), b[3] * 0.1, b[4]]); if (due()) yield; }
    t.areas = (d.ar || []).map(a => [a[0], Array.from(abs(a[1]))]); // parks, parking, school grounds: what's round each building
    yield;
    t.phase = 'paint';
    if (roads.length) { // the road surface, painted a few dozen roads at a time
      const len = p => { let L = 0; for (let k = 0; k + 3 < p.length; k += 2) L += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return L; }, lens = roads.map(r => len(r[3])), read = l => readGrades(t.gd, d, l), G = !t.gd ? null : cuts ? cutGrades(read, lens, from, raw) : read(lens); if (t.gd && !G) console.warn('[outer] heights of another map', t.k); t.gd = null; if (G && E.grade) roads.forEach((r, i) => { const h = E.grade(r[3]); if (h) G.given[i] = Float32Array.from(h, v => v + E.seaLevel()); }); /* (a town's own roads at its own heights: an airport's two decks) */
      const rs = new RoadSurface(roads, t.blds.map(b => [b[0], b[1], b[2]]), { defer: true, bank: true, epoch: () => O.epoch, given: G && G.given, levels: G && Object.keys(G.levels).length ? G.levels : null }); yield;
      for (let k = 0; k < rs.order.length; k++) { rs.paint(rs.order[k]); if (due()) yield; }
      rs.planJunctions(); t.rs = rs; // curb returns at the corners, and where the walks stop
    }
    yield;
    yield* carve(t);
    t.ready = true; O.stats.data++;
  }
  // the ground mesh: natural terrain, pushed under the asphalt and walks
  function* carve(t) {
    const hN = t.hN, x0 = t.x0, z0 = t.z0; t.phase = 'carve'; const hM = hN.slice(), S = coast();
    if (S && S.tile(x0, z0, T)) for (let j = 0; j < HN; j++) { if (due()) yield; for (let i = 0; i < HN; i++) { const x = x0 + i * HC, z = z0 + j * HC; if (!E.inCorePhoto(x, z, 2)) hM[j * HN + i] = S.post(x, z, hN[j * HN + i], HC / 2); } } // under the cliffs' rock, the sand and the piers' heads
    if (t.rs) {
      for (let j = 0; j < HN; j++) {
        if (due()) yield;
        for (let i = 0; i < HN; i++) {
        const x = x0 + i * HC, z = z0 + j * HC;
        if (!t.rs.onRoad(x, z, HC)) continue; // nothing to carve
        let m = Infinity;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { // lowest built surface around this post
          const px = x + a * HC * 0.5, pz = z + b * HC * 0.5; if (!t.rs.onRoad(px, pz, 0.6)) continue;
          const h = t.rs.surfaceAt(px, pz, natural); if (h !== null && h < m) m = h;
        }
        const k = j * HN + i; if (m < Infinity && hM[k] > m - 0.3) hM[k] = m - 0.3;
        }
      }
    }
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = x0 + i * HC, z = z0 + j * HC; if (E.inCorePhoto(x, z, -1)) { const c = E.coreMeshAt(x, z); hM[j * HN + i] = (c !== null ? c : hM[j * HN + i]) - 0.3; } }
    t.hM = hM;
  }

  // ---------------------------------------------------------------- building a tile (a generator: a few ms a frame)
  function* buildTile(t) {
    if (t.rs && (t.rs.hadProv || coast() && coast().tile(t.x0, t.z0, T))) { t.rs.prof = []; t.rs.prov = []; t.rs.hadProv = false; yield* carve(t); } // some road heights were guesses (a neighbour's ground hadn't come): now it has
    t.phase = 'ground'; yield* fineGround(t, { HN, HC, natural, rim: t.raw && ((x, z) => RIM.cell(x, z, HC)), core: (x, z) => { const c = E.inCorePhoto(x, z, -1) ? E.coreMeshAt(x, z) : null; return c !== null && !E.inCorePhoto(x, z, 6) ? c + 0.24 : c; }, due, /* (under Poway's mesh, 30 cm; 6 by its edge, or a slot stands open along it) */ post: coast() && coast().tile(t.x0, t.z0, T) ? (x, z, half) => { const h = O.rawAt(x, z); return h === null ? null : coast().post(x, z, h, half); } : null });
    const d = t.d, g = new THREE.Group(), C = T / SUB; t.group = g; t.phase = 'terrain'; g.matrixAutoUpdate = false; // static: matrices once, not every frame
    const subs = []; for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) { const cx = t.x0 + (a + 0.5) * C, cz = t.z0 + (b + 0.5) * C, sg = new THREE.Group(); sg.matrixAutoUpdate = false; g.add(sg); subs.push({ cx, cz, ch: E.newChunk(cx, cz), group: sg, near: null, sh: null }); }
    if (E.banks) { E.banks.drop(t.banks); t.banks = E.banks.keep(); for (const s of subs) s.ch.banks = t.banks; } // (feet read the banks beside its streets as they are drawn: src/world/banks.js)
    let own = null; const ch = (x, z) => own || subs[Math.min(SUB - 1, Math.max(0, Math.floor((z - t.z0) / C))) * SUB + Math.min(SUB - 1, Math.max(0, Math.floor((x - t.x0) / C)))].ch; // the chunk sink: the piece under (x, z)
    // while this tile's builders run: meshes go to its pieces, and anything solid waits (t.pend) until it's drawn
    t.pend = []; const on = () => { E.setSink(ch, t.tint, t.phase === 'roads' ? O.epoch + 1 : 0); E.holdPolys(t.pend); }, off = () => { E.setSink(null); E.holdPolys(null); };
    // terrain with the tile's photo, one mesh per piece (so pieces out of view or range aren't drawn)
    {
      const LN = landNormals(t.hN, HN, HN, HC, HC, (i, j) => natural(t.x0 + i * HC, t.z0 + j * HC)); // past the rim: the next tile's ground, so the light crosses the seam
      const mat = E.terrainMaterial(); t.mat = mat; const per = (HN - 1) / SUB; t.terrains = [];
      for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) {
        const q = fineMesh(t.fine, a, b, per, { x0: t.x0, z0: t.z0, HC, LN, natural, skip: (x, z) => E.inCorePhoto(x, z, HC) }); if (!q.idx.length) continue; // (skip: the core's own mesh is there)
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(q.nrm, 3)); geo.setIndex(q.idx); geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; subs[b * SUB + a].group.add(mesh); t.terrains.push(mesh);
      }
      if (t.terrains.length) {
        t.terrain = t.terrains[0];
        (O.idx.tiles[t.k] & 4 ? E.loadPhoto(`assets/world/p/${t.k}.webp`) : Promise.resolve(null)).then(tex => {
          if (!tex) { if (t.terrains) { const m2 = E.terrainMaterial(true); for (const m of t.terrains) m.material = m2; t.mat = m2; mat.dispose(); } return; }
          if (!t.group) { tex.dispose(); return; } mat.map = tex; mat.needsUpdate = true; t.photo = tex; E.mapPhoto(t, tex.image); if (t.built && !t.trees) plant(t); });
      }
      // the sea: wherever the ground dips under sea level
      const sea = E.seaLevel(); let wet = false; for (let k = 0; k < HN * HN; k++) if (t.hM[k] < sea + (coast() ? -0.2 : 0.5)) { wet = true; break; }
      if (wet) {
        const geo = new THREE.PlaneGeometry(T, T, 1, 1).rotateX(-Math.PI / 2).translate(t.x0 + T / 2, sea, t.z0 + T / 2);
        const m = new THREE.Mesh(geo, E.seaMat()); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
      }
    }
    E.scene.add(g); // the ground shows now (its heights were already what you stand on); the rest joins it as it's built
    yield;
    // roads: asphalt, sidewalks and curbs, markings (the core's paveRoad), the graph for traffic and the GPS
    t.phase = 'roads'; t.tint = E.tintOf && t.rs ? E.tintOf(t) : null; on(); // (which curbs are painted)
    let n = 0;
    for (const e of t.edges) {
      const rd = t.rs ? { rs: t.rs, ri: n } : null; // its walk, curb and junction cuts: the tile's road surface (own roads come first there)
      if (E.longRoad && E.longRoad(e.p)) { const m = (e.p.length >> 2) * 2, sg = new THREE.Group(); sg.matrixAutoUpdate = false; g.add(sg); subs.push({ cx: e.p[m], cz: e.p[m + 1], reach: E.reachOf(e.p), ch: own = Object.assign(E.newChunk(e.p[m], e.p[m + 1]), { banks: t.banks }), group: sg, near: null, sh: null }); } // (a long one: a piece of its own, by its own distance)
      if (E.paveRoadSteps) { for (const _ of E.paveRoadSteps(e.t, e.w, densify(e.p, 3), rd)) if (due()) { off(); yield; on(); } } // a long road pauses part way
      else E.paveRoad(e.t, e.w, densify(e.p, 3), rd);
      own = null; E.mapRoad(e);
      n++; if (due()) { off(); yield; on(); }
    }
    if (E.paveCorner && t.rs && t.rs.corners) for (const c of t.rs.corners) { // the curb returns of the junctions in this tile
      if (c.x < t.x0 || c.x >= t.x0 + T || c.z < t.z0 || c.z >= t.z0 + T) continue; E.paveCorner(c); if (due()) { off(); yield; on(); } }
    if (E.paveMedian && t.rs && t.rs.medians) for (const m of t.rs.medians) { // the medians whose middle is in this tile
      const k = (m.L.length >> 2) * 2, x = m.L[k], z = m.L[k + 1]; if (x < t.x0 || x >= t.x0 + T || z < t.z0 || z >= t.z0 + T) continue; for (const p of flatParts(m, (x, z) => O.surfaceAt(x, z))) { (t.flat ||= []).push(p); E.paveMedian(p); } if (due()) { off(); yield; on(); } }
    if (E.paveFill && t.rs && t.rs.fills) for (const f of t.rs.fills) { const s = f[f.length >> 1], x = (s[0] + s[2]) / 2, z = (s[1] + s[3]) / 2; if (x < t.x0 || x >= t.x0 + T || z < t.z0 || z >= t.z0 + T) continue; E.paveFill(f); if (due()) { off(); yield; on(); } } // and the asphalt across them
    off();
    t.phase = 'graph'; for (const _ of E.addEdges(t.edges.filter(e => e.t <= 6), t, due)) yield;
    O.stats.edges += t.edges.length;
    yield;
    // street furniture: lamps along the bigger streets, stop signs, signal poles, crosswalk stripes
    t.phase = 'kit'; t.props = { meshes: [], props: [] }; on(); for (const _ of E.streetKit(t, d, t.props, due)) { off(); yield; on(); } off();
    yield;
    // buildings: one footprint makes both the walls you see and the polygon you hit
    t.phase = 'buildings'; on(); t.bld[0] = E.bldCount(); const p0 = E.polyCount(); t.polys = [p0, p0]; t.partial = true; // until done, unbuild drops everything added since p0
    if (t.rs && t.rs.dcells) { // its bridges (src/world/bridges.js): what this tile's own streets carry, and their barriers, solid for whoever is up there
      const own = { add: (m, at) => { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); const c = at || m.geometry.boundingSphere.center; m.updateMatrix(); m.matrixAutoUpdate = false; subs[Math.min(SUB - 1, Math.max(0, Math.floor((c.z - t.z0) / C))) * SUB + Math.min(SUB - 1, Math.max(0, Math.floor((c.x - t.x0) / C)))].group.add(m); } };
      const br = buildBridges(THREE, own, t.rs, { terrainAt: natural, groundAt: (x, z) => O.surfaceAt(x, z) ?? O.meshAt(x, z) ?? natural(x, z), upTo: t.ownN, mat: E.bridgeMat && E.bridgeMat(), openAt: E.openAt }); if (E.addRails) E.addRails(br.rails, br.posts); O.stats.bridges = (O.stats.bridges || 0) + br.count; if (due()) { off(); yield; on(); }
      // what stands along its freeways and highways (src/world/freeway.js); the small things only within the detail range
      t.phase = 'roadside'; const lay = (x, z) => { const s = O.surfaceAt(x, z); if (s !== null && s === s) return s; const g = O.meshAt(x, z) ?? natural(x, z), b = O.apronAt(x, z, null); return b !== null && b > g ? b : g; };
      const RJ = buildRoadside(THREE, t, { add: (m, small) => { if (small) m.userData.lod = 1; own.add(m); }, ground: lay, surface: (x, z) => O.surfaceAt(x, z), onRoad: (x, z, m) => O.onRoad(x, z, m), noses: br.noses, T: E.scans && E.scans(), due, solid: r => E.addRails && E.addRails(r) }); if (E.scans) for (;;) { const r = RJ.next(); if (r.done) { t.side = r.value; break; } off(); yield; on(); } if (t.cones && t.cones.length && E.cones) E.cones(t, t.props);
      if (E.mark) { t.phase = 'marks'; const J = buildMarks(t, { fig: E.mark, clear: (x, z) => !E.inCorePhoto(x, z, -2), due }); for (;;) { const r = J.next(); if (r.done) { t.marks = r.value; break; } off(); yield; on(); } } // arrows, words, shields, reflectors on the roads
      // the rock where it is too steep for soil (src/world/cliffs.js): fine by the roads, coarser out in the canyons
      const K = E.cliffs && E.cliffs(); if (K) { t.phase = 'cliffs'; const by = new Set(), solid = new Set(), rq = {}, key2 = (i, j) => i * 4099 + j;
        for (const e of t.edges) for (let k = 0; k < e.p.length; k += 2) { const a = Math.floor((e.p[k] - t.x0) / 48), b = Math.floor((e.p[k + 1] - t.z0) / 48); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) by.add(key2(a + u, b + v)); }
        for (const b of t.blds) { const p = b[2]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < p.length; k += 2) { u0 = Math.min(u0, p[k]); u1 = Math.max(u1, p[k]); v0 = Math.min(v0, p[k + 1]); v1 = Math.max(v1, p[k + 1]); } for (let u = Math.floor((u0 - 2.5 - t.x0) / 4); u <= Math.floor((u1 + 2.5 - t.x0) / 4); u++) for (let v = Math.floor((v0 - 2.5 - t.z0) / 4); v <= Math.floor((v1 + 2.5 - t.z0) / 4); v++) solid.add(key2(u, v)); }
        const free = (x, z) => { if (solid.has(key2(Math.floor((x - t.x0) / 4), Math.floor((z - t.z0) / 4))) || E.inCorePhoto(x, z) || (coast() && coast().rocky(x, z))) return 0; /* (the cliffs by the sea are the coast's own) */ const q = t.rs.query(x, z, rq); return q ? Math.max(0, rq.d - t.rs.roads[rq.road][2] / 2 - t.rs.sw[rq.road]) : 30; };
        const J = buildCliffs(THREE, { x0: t.x0, z0: t.z0, size: T, chunk: C, ground: lay, mesh: O.meshAt, clear: free, deck: t.rs.dcells ? (x, z) => t.rs.lowestDeck(x, z, natural) : null, fine: (x, z) => by.has(key2(Math.floor((x - t.x0) / 48), Math.floor((z - t.z0) / 48))), sand: sandAt, mat: K.mat, weeds: K.weeds, step: K.step, due, add: (m, k) => { m.userData.lod = k === 'weeds' ? 2 : 1; own.add(m, m.position); } });
        for (;;) { const r = J.next(); if (r.done) { t.rock = r.value; break; } off(); yield; on(); } } }
    n = 0; const CX = E.bldContext ? E.bldContext(t.blds.map(b => b[2]), t.areas) : null;
    const keep = E.lotKeep ? E.lotKeep() : null, lots = []; // every house first, then its yard's walls, clear of the neighbours' doors and drives
    for (const b of t.blds) {
      if (b[2].length < 6) continue;
      const kind = !CX && b[1] === 0 && area(b[2]) > 450 ? 1 : b[1]; // a big "building=yes" is not a house (with surroundings, src/world/bldgen.js tells)
      const rest = E.addBuilding([b[0], kind, b[2], kind === 0 ? 1 : 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0], E.lazyPiece ? 2 : false, CX, b[4], keep); if (rest) lots.push(rest); // drawn from its footprint and surroundings, when it's near (index.html buildLazy); its far proxy now
      n++; if (due()) { off(); yield; on(); }
    }
    for (const f of lots) { f(); if (due()) { off(); yield; on(); } }
    off(); t.bld[1] = E.bldCount(); t.polys = [p0, E.polyCount()]; t.partial = false;
    O.stats.buildings += n;
    yield;
    // meshes, one builder at a time, into their pieces
    // meshes, one builder at a time, off-scene (so nothing shows before it's solid) ...
    t.phase = 'meshes'; t.staging = new THREE.Group();
    for (const sb of subs) { const out = { lod: [], free: true }; sb.stage = new THREE.Group(); t.staging.add(sb.stage); for (const _ of E.meshChunkSteps(sb.ch, sb.stage, out)) yield; sb.lb = sb.ch.lazyB || null; sb.ch = null; }
    // ... then into the scene in the same frame as the walls go solid
    t.phase = 'show';
    for (const sb of subs) { for (const m of sb.stage.children.slice()) { if (m.name === 'apron' && t.mat && t.terrains) { const P = m.geometry.attributes.position, U = m.geometry.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) - t.x0) / T, 1 - (P.getZ(i) - t.z0) / T); U.needsUpdate = true; m.material = t.mat; t.terrains.push(m); } sb.group.add(m); } /* a road's graded strips wear the ground beside them, photo and all: in one of their own they lay along every road as a band */ sb.stage = null; if (sb.lb) E.lazyPiece(sb, sb.lb, T / SUB * 0.71); } t.staging = null; t.subs = subs;
    E.releasePolys(t.pend); t.pend = null; t.built = true; O.stats.built++;
    if (t.photo && !t.trees) plant(t); // trees and brush, read off the photo (when it's in)
    t.phase = '';
    if (O.onBuilt) O.onBuilt(t);
  }
  function plant(t) { // a planting that fails leaves the tile bare; it mustn't stop the tile being built
    if (E.plantTiles && t.photo) { const s0 = performance.now(); try { t.trees = E.plantTiles(t, t.photo.image); } catch (e) { console.warn('[outer] plant', t.k, e); t.trees = false; } slow('plant', performance.now() - s0); }
  }
  O.plantAll = () => { for (const t of O.tiles.values()) if (t.built && !t.trees) plant(t); };
  O.vegNear = (dt, camera) => /* once a frame, just before it's drawn */ { for (const t of O.tiles.values()) { const V = t.trees && t.trees.veg; if (V) { V.follow(dt, camera); V.shadowsFrom(); } } };
  O.seaLevel = () => E.seaLevel();
  function area(p) { let a = 0; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) a += (p[j * 2] + p[i * 2]) * (p[j * 2 + 1] - p[i * 2 + 1]); return Math.abs(a) / 2; }
  function slow(k, ms, t) { const S = O.stats.slow || (O.stats.slow = {}); if (!(ms < (S[k] || 0))) S[k] = Math.round(ms); if (t) { const P = t.ms || (t.ms = {}); P[k] = (P[k] || 0) + ms; } } // worst step of each kind; each tile's time per phase
  async function gunzipJSON(r) { // the tile files are gzipped JSON (a server may have unzipped them already)
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
    return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  function densify(p, step) {
    const out = [p[0], p[1]];
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step));
      for (let k = 1; k <= n; k++) out.push(ax + (bx - ax) * k / n, az + (bz - az) * k / n);
    }
    return out;
  }
  function unbuild(t) {
    if (O.building === t) { // stopped half way: whatever its buildings added so far goes too (no walls without a building)
      O.building = null; t.job = null; E.setSink(null); E.holdPolys(null); t.pend = null;
      if (t.partial) { t.polys = [t.polys[0], E.polyCount()]; t.bld = [t.bld[0], E.bldCount()]; }
    }
    if (E.dropPiece && t.subs) for (const sb of t.subs) E.dropPiece(sb);
    if (E.banks) { E.banks.drop(t.banks); t.banks = null; }
    for (const G of [t.group, t.staging]) if (G) { E.scene.remove(G); G.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    if (t.mat) t.mat.dispose(); if (t.signMat) { t.signMat.map.dispose(); t.signMat.dispose(); t.signMat = null; } if (t.photo) { t.photo.dispose(); E.mapPhoto(t, null); }
    E.dropPolys(t.polys); E.dropBuildings(t.bld);
    if (t.props) E.dropKit(t.props); if (t.trees && E.dropTrees) E.dropTrees(t.trees);
    t.group = null; t.staging = null; t.terrain = null; t.terrains = null; t.subs = null; t.flat = t.mids = null; t.built = false; t.photo = null; t.mat = null; t.props = null; t.trees = null; t.polys = [0, 0]; t.bld = [0, 0];
  }
  O.rebuildAll = () => { for (const t of [...O.tiles.values()]) unload(t); }; // after a lost graphics context: the tiles' vertices were only on the card
  function unload(t) { unbuild(t); O.tiles.delete(t.k); t.rs = null; t.hN = t.hM = t.raw = null; t.fine = null; t.d = null; }
  return O;
}
