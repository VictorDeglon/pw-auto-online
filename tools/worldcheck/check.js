// The world checker: what's wrong with the built world, where, and how badly. Runs in the game page (window.__gtp and
// window.__gtpAudit from index.html; load the page with ?audit so streamed meshes keep their vertices) and returns a
// report: per check a count, the kinds, and the worst places with coordinates. tools/worldcheck/run.mjs runs it headless.
//   const W = await import('/tools/worldcheck/check.js'); const rep = await W.run({ sample: 6 });
//   W.run({ full: true })            every chunk (the GPU checks are ~2-10 s a chunk)
//   W.run({ at: [x, z] })            the chunk round one spot, plus screenshot spots for what it finds
//   W.run({ only: ['roads'] })       some of CHECKS
// The checks (see each one's `about`):
//   roads      centre lines (spikes, kinks, doubled points, self-crossings), widths jumping where a street continues,
//              the height profile (too steep, humps and dips that throw cars), roads far above or below the land
//   steps      ledges in the asphalt (two surfaces meeting at different heights), per chunk on a 1 m grid
//   ground     the ground you see against the ground you stand on (heightAt): sink (drawn over the collision: wheels
//              and feet go into it), float (drawn under it: you stand on air), hole (nothing drawn at all)
//   layers     surfaces on top of each other: the land poking through paving, two different surfaces within 2 cm
//              (they flicker), meshes drawn twice
//   spikes     NaN or runaway vertices, single spikes in the ground, road and walk triangles far off any road
//   buildings  footprints with no building, buildings floating over or sunk into the ground, buildings without detail
//   plants     trees and shrubs on roads, walks, driveways, lots, in buildings, pools or water; grass on paving
//   blur       textures without mipmaps, with low anisotropy on ground seen at a glance, or too coarse for how close
//              you see them; post effects and render scale that soften the picture
//   stand      (only when asked for: --only stand, a few minutes a place, far towns too) you stand on what is drawn and what stops you is
//              there: tools/worldcheck/stand.js at PLACES, one or more in each town
export const CHECKS = ['roads', 'steps', 'ground', 'layers', 'spikes', 'buildings', 'plants', 'blur'];
const PER_CHUNK = new Set(['steps', 'ground', 'layers', 'spikes']);
// the gate a scheduled run fails on: counts over these (spots, not texels)
export const GATE = { 'spikes.nan': 0, 'ground.hole': 0, 'steps.ledge': 0, 'plants.asphalt': 0, 'roads.spike': 0, 'stand.float': 0, 'stand.hole': 0, 'stand.pass': 0, 'stand.ghost': 0, 'stand.body': 0 };
const ALLOW = { float: 0.004, sink: 0.01, hole: 0.002, through: 0.01, pass: 0, ghost: 0.05, body: 0.002 }; // of the spots, trunks and walls looked at: what one place may have before it counts
export const PLACES = [['a tract in Poway', -1821, -4775], ['the high school', 991, -4071], ['a street with islands', -4150, -2190], ['a steep street', -5113, -441], ['Lake Poway', 2662, -5140, 14], ['Umbria Way', 556, -3802], ['Newton', -6180, 29329], ['Berkeley', -720, 22290], ['the homes up north', 752, -30444], ['the works', 11368, -27125], ['the bluffs', -22230, 12104], ['the coast', -23783, -7712]];

const wait = () => new Promise(r => setTimeout(r, 0));
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

// a check's findings: counts by kind, and the worst few spots of each kind (one per 8 m cell, so a long bad strip is
// a handful of entries, not thousands)
class Found {
  constructor(about) { this.about = about; this.by = {}; this.cells = new Map(); this.notes = []; this.area = {}; this.whats = {}; }
  add(kind, x, z, d, what, note, cell = 8) {
    const wk = (what || '').replace(/ \(road \d+\)| \d+$|roads? [\d |]+/g, '').trim() || '-', W = this.whats[kind] || (this.whats[kind] = {}); W[wk] = (W[wk] || 0) + 1;
    const k = kind + ':' + Math.floor(x / cell) + ',' + Math.floor(z / cell), e = this.cells.get(k);
    if (e) { e.n++; if (Math.abs(d) > Math.abs(e.d)) { e.d = d; e.x = x; e.z = z; e.what = what; if (note) e.note = note; } return; }
    this.by[kind] = (this.by[kind] || 0) + 1; this.cells.set(k, { kind, x, z, d, what, note, n: 1 });
  }
  addArea(kind, m2) { this.area[kind] = (this.area[kind] || 0) + m2; }
  out(keep = 30) {
    const all = [...this.cells.values()], kinds = Object.keys(this.by), worst = [];
    for (const k of kinds) all.filter(e => e.kind === k).sort((a, b) => Math.abs(b.d) * Math.sqrt(b.n) - Math.abs(a.d) * Math.sqrt(a.n)).slice(0, Math.max(3, Math.ceil(keep / kinds.length))).forEach(e => worst.push(e));
    worst.sort((a, b) => Math.abs(b.d) * Math.sqrt(b.n) - Math.abs(a.d) * Math.sqrt(a.n));
    const whats = Object.fromEntries(Object.entries(this.whats).map(([k, W]) => [k, Object.fromEntries(Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 8))]));
    return { count: all.length, about: this.about, by: this.by, whats, area: Object.keys(this.area).length ? Object.fromEntries(Object.entries(this.area).map(([k, v]) => [k, Math.round(v)])) : undefined,
      worst: worst.slice(0, keep).map(e => ({ kind: e.kind, what: e.kind + (e.what ? ' ' + e.what : ''), x: Math.round(e.x), z: Math.round(e.z), d: typeof e.d === 'number' ? r2(e.d) : e.d, n: e.n, note: e.note })),
      notes: this.notes.length ? this.notes : undefined };
  }
}

export async function run(opts = {}) {
  const G = window.__gtp, A = window.__gtpAudit; if (!G || !A) throw new Error('needs window.__gtp and window.__gtpAudit (index.html)');
  const t0 = performance.now(), want = new Set(opts.only || CHECKS), say = m => console.log('[worldcheck] ' + m);
  const F = {};
  for (const k of CHECKS) if (want.has(k)) F[k] = null;
  const ctx = makeCtx(G, A);
  // world-wide checks (data and CPU, seconds)
  if (want.has('roads')) { say('roads'); F.roads = await checkRoads(ctx); }
  if (want.has('plants')) { say('plants'); for (let t = 0; t < 240 && !(G.nature && G.nature.treeFilter); t++) await new Promise(r => setTimeout(r, 500)); F.plants = await checkPlants(ctx); }
  if (want.has('buildings')) { say('buildings'); F.buildings = await checkBuildings(ctx); }
  if (want.has('blur')) { say('blur'); F.blur = await checkBlur(ctx); }
  if (opts.only && want.has('stand')) { say('stand'); const { stand } = await import('/tools/worldcheck/stand.js'), S = F.stand = new Found('you stand on what is drawn, and what stops you is there (stand.js)');
    for (const r of await stand(opts.at ? [['here', ...opts.at]] : PLACES, { log: say })) { if (r.late) { S.notes.push(`${r.name}: its ground never came`); continue; } S.notes.push(`${r.name}: ${r.n} spots, float ${r.float}, sink ${r.sink}, hole ${r.hole}, through ${r.through}, body off ${r.body}; ${r.trees} trees ${r.stones} stones, pass ${r.pass}; ${r.edges} walls, ghost ${r.ghost}`);
      for (const k in ALLOW) { const of = k === 'pass' ? r.trees + r.stones : k === 'ghost' ? r.edges : r.n; if (!(r[k] > ALLOW[k] * of)) continue; const w = k === 'body' ? r.apart && { x: r.apart[0], z: r.apart[1], d: r.apart[2] } : (r.worst || []).find(w => w.kind === k), g = (r.ghosts || [])[0]; S.add(k, w ? w.x : g && k === 'ghost' ? g[0] : r.x, w ? w.z : g && k === 'ghost' ? g[1] : r.z, w ? w.d : r[k], `${r.name}: ${r[k]} of ${of}`, w && (w.by || (w.drawn || [])[0]) || ''); } } }
  if (F.stand) F.stand = F.stand.out();
  // chunk by chunk (each built, then looked at from above on the GPU)
  const list = pickChunks(G, A, opts), scope = opts.at ? `the chunk round (${opts.at.join(', ')})` : opts.full ? `all ${list.length} chunks` : `${list.length} of ${ctx.nChunks} chunks (sample ${list.seed})`;
  if ([...PER_CHUNK].some(k => want.has(k))) {
    for (const k of PER_CHUNK) if (want.has(k)) F[k] = F[k] || new Found(ABOUT[k]);
    if (F.layers) poolOverlaps(ctx, F.layers);
    const gpu = makeGPU(G, A);
    try {
      let i = 0;
      for (const ch of list) {
        if (opts.stop && opts.stop()) break;
        say(`chunk ${++i}/${list.length} (${ch.cx}, ${ch.cz})`);
        await checkChunk(ctx, gpu, ch, F, want);
      }
    } finally { gpu.dispose(); }
    if (F.spikes) scanMeshes(ctx, F.spikes, list);
    if (ctx.padTexels && F.ground) F.ground.notes.push(`${Math.round(ctx.padTexels * (A.CHUNK / 512) ** 2)} m² of graded pads not compared (their ground is cut and filled in the ground shader, which the capture doesn't run)`);
    if (ctx.outerLate && F.ground) F.ground.notes.push(`the outer world's tiles were still not built after a minute at ${ctx.outerLate.map(p => '(' + p.join(', ') + ')').join(' ')}: holes there may be that`);
    for (const k of PER_CHUNK) if (F[k] instanceof Found) F[k] = F[k].out();
  }
  const checks = {}; for (const [k, v] of Object.entries(F)) if (v) checks[k] = v;
  const rep = { version: ctx.version, when: new Date().toISOString(), scope, chunks: list.map(c => [c.cx, c.cz]), secs: Math.round((performance.now() - t0) / 1000), checks };
  rep.gate = gate(rep); rep.shots = shotList(rep, opts);
  window.__wcShot = s => shoot(G, s);
  return rep;
}

const ABOUT = {
  steps: 'Ledges in the asphalt: neighbouring points 1 m apart, both on the road, whose rise differs from the slope either side of them by more than 12 cm (a steep street rises steadily and is not a ledge; a curb is a walk, not asphalt, so it never counts). d: the ledge in metres.',
  ground: 'The ground drawn against the ground the game stands you on (heightAt), looking straight down at every 0.8 m. sink: drawn above it (wheels and feet go in); float: drawn below it (you stand on air); hole: nothing drawn. d: drawn minus collision, metres.',
  layers: 'Surfaces on top of each other: cover, the land or another ground layer over paving (d: how far over); fight, two different surfaces within 2 cm with no depth offset between them (they flicker; d: the gap); twice, the same mesh drawn twice in the same place; pools, two pools from the map cutting through each other (the whole town; d: centre to centre).',
  spikes: 'nan: vertices that are NaN or thousands of metres out; ground: a lone point of the ground more than 2 m off all its neighbours; stray: road, walk or line triangles standing off any road, a lot or a pool deck (slivers and fans; d: metres past the road\'s edge, 99 none near).',
};

function makeCtx(G, A) {
  const V = (() => { try { return document.querySelector('meta[name=version]')?.content; } catch (e) { return null; } })();
  return { G, A, R: G.ROADS, THREE: G.THREE, version: window.GAME_VERSION || V || '', nChunks: G.chunks.size,
    roadsN: G.ROADS ? G.ROADS.roads.length : 0, D: A.D };
}

function pickChunks(G, A, opts) {
  const S = A.CHUNK, all = [...G.chunks.values()].filter(ch => ch.lazy || ch.lazyB ? ((ch.lazyB || ch.lazy).blds.length || (ch.lazy && ch.lazy.roads.length)) : ch.group.children.length).sort((a, b) => a.cx - b.cx || a.cz - b.cz);
  let list;
  if (opts.at) list = all.filter(ch => Math.abs(opts.at[0] - ch.cx) <= S / 2 && Math.abs(opts.at[1] - ch.cz) <= S / 2).slice(0, 1);
  else if (opts.full) list = all;
  else { // a spread of chunks, a different spread each run: n chunks, stride apart, starting at (seed mod stride)
    const n = Math.min(all.length, opts.sample || 6), stride = Math.max(1, Math.floor(all.length / n)), seed = opts.seed ?? Math.floor(Date.now() / 1200e3);
    list = []; for (let i = 0; i < n; i++) list.push(all[(seed % stride + i * stride) % all.length]); list.seed = seed % stride + '/' + stride;
  }
  if (opts.add) for (const [x, z] of opts.add) { const ch = all.find(c => Math.abs(x - c.cx) <= S / 2 && Math.abs(z - c.cz) <= S / 2); if (ch && !list.includes(ch)) list.push(ch); } // and these spots' chunks
  return list;
}

// ===================================================================== roads (the data and the built surface)
async function checkRoads(ctx) {
  const { R, G } = ctx, f = new Found('Centre lines: spike (the line doubles back on itself, over 150°), kink (over 70° between two short pieces: the ribbon folds), dup (two points within 5 cm), cross (a road crossing itself). width: a street that continues under the same name and kind with its width jumping by over 40%. Profile (every 4 m): steep (over 25% grade), hump/dip (the grade changes by over 15% within 8 m: cars take off or bottom out), high/low (the road over 6 m above or below the land under it, past what a bridge or its approach is raised on purpose). Levels: clear (a bridge deck with under 4.6 m of headroom over the road crossing under it; d: the headroom), level (two roads crossing with no junction and no bridge: driven at grade where the real ones pass over each other; d: their height difference). d: degrees, metres, or the grade.');
  if (!R) { f.notes.push('no ROADS'); return f.out(); }
  const roads = R.roads, n = Math.min(roads.length, ctx.D.roads.length + 2000), ends = new Map(), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
  for (let i = 0; i < n; i++) {
    const r = roads[i]; if (!r) continue; const p = r[3], m = p.length / 2, name = r.name || (ctx.D.names && ctx.D.names[r[0]]) || '#' + i, what = `${name} (road ${i})`;
    for (let k = 0; k < m - 1; k++) { const L = Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]); if (L < 0.05) f.add('dup', p[k * 2], p[k * 2 + 1], L, what); }
    for (let k = 1; k < m - 1; k++) {
      const ax = p[k * 2] - p[k * 2 - 2], az = p[k * 2 + 1] - p[k * 2 - 1], bx = p[k * 2 + 2] - p[k * 2], bz = p[k * 2 + 3] - p[k * 2 + 1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la < 0.05 || lb < 0.05) continue;
      const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)))) * 180 / Math.PI;
      if (turn > 150) f.add('spike', p[k * 2], p[k * 2 + 1], Math.round(turn), what, `pieces ${r1(la)} and ${r1(lb)} m`);
      else if (turn > 70 && Math.min(la, lb) < r[2] * 0.75) f.add('kink', p[k * 2], p[k * 2 + 1], Math.round(turn), what, `pieces ${r1(la)} and ${r1(lb)} m, ${r1(r[2])} m wide`);
    }
    if (m < 64) for (let a = 0; a < m - 3; a++) for (let b = a + 2; b < m - 1; b++) { // a road crossing itself (short roads: the long ones are highways and loops)
      const P = segX(p[a * 2], p[a * 2 + 1], p[a * 2 + 2], p[a * 2 + 3], p[b * 2], p[b * 2 + 1], p[b * 2 + 2], p[b * 2 + 3]);
      if (P && !(b === m - 2 && a === 0 && Math.hypot(p[0] - p[m * 2 - 2], p[1] - p[m * 2 - 1]) < 0.5)) f.add('cross', P[0], P[1], 1, what);
    }
    for (const e of [0, m - 1]) { const k = key(p[e * 2], p[e * 2 + 1]); (ends.get(k) || ends.set(k, []).get(k)).push(i); }
    // the height profile along the centre line
    if (!R.len || !(R.len[i] > 12)) continue;
    const L = R.len[i], step = 4, hs = [];
    for (let s = 0; s <= L; s += step) hs.push(R.profileAt(i, s, G.terrainAt));
    if (hs.some(h => !(h === h))) continue; // its ground isn't here (an outer tile not loaded)
    const pt = s => { let cum = 0; for (let k = 0; k < m - 1; k++) { const sl = Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]); if (cum + sl >= s || k === m - 2) { const t = sl ? Math.min(1, (s - cum) / sl) : 0; return [p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * t, p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * t]; } cum += sl; } return [p[0], p[1]]; };
    for (let j = 1; j < hs.length; j++) {
      const g = (hs[j] - hs[j - 1]) / step;
      if (Math.abs(g) > 0.25 && r[1] !== 6) { const [x, z] = pt(j * step); f.add('steep', x, z, r2(g), what); }
      if (j >= 2) { const g0 = (hs[j - 1] - hs[j - 2]) / step, dg = g - g0; if (Math.abs(dg) > 0.15) { const [x, z] = pt((j - 1) * step); f.add(dg > 0 ? 'dip' : 'hump', x, z, r2(dg), what); } }
    }
    for (let s = 0; s <= L; s += 12) {
      const [x, z] = pt(s), h = R.profileAt(i, s, G.terrainAt), t = G.terrainAt(x, z); if (t === null || !(h === h)) continue;
      const LF = R.LIFT && R.LIFT.get(i), lift = LF ? LF[Math.min(LF.length - 1, Math.round(s / 4))] : 0; // (raised on purpose: a bridge and its approach fill)
      if (Math.abs(h - t - lift) > 6 && !nearBridge(R, i, x, z)) f.add(h - lift > t ? 'high' : 'low', x, z, r1(h - t - lift), what);
    }
    if ((i & 255) === 255) await wait();
  }
  // a street that carries on (same name and kind, end to end) with a sudden change of width
  for (const L of ends.values()) if (L.length === 2) {
    const [a, b] = L.map(i => roads[i]); if (a[0] !== b[0] || a[1] !== b[1]) continue;
    const wa = a[2], wb = b[2]; if (Math.abs(wa - wb) / Math.min(wa, wb) > 0.4) { const p = a[3], e = key(p[0], p[1]) === key(b[3][0], b[3][1]) || key(p[0], p[1]) === key(b[3][b[3].length - 2], b[3][b[3].length - 1]) ? 0 : p.length - 2; f.add('width', p[e], p[e + 1], r1(wb - wa), `${(ctx.D.names && ctx.D.names[a[0]]) || ''} (roads ${L.join(', ')})`, `${r1(wa)} m to ${r1(wb)} m`); }
  }
  // levels: roads crossing (not meeting at a shared point): one should be a bridge over the other, with headroom
  if (R.spans) { const C = 50, grid = new Map(), seg = [];
    roads.forEach((r, i) => { if (!r || r[1] === 6 || !(r[0] >= -1)) return; const p = r[3]; let cum = 0;
      for (let k = 0; k < p.length - 2; k += 2) { const L = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), id = seg.length; seg.push([i, p[k], p[k + 1], p[k + 2], p[k + 3], cum]); cum += L;
        for (let gx = Math.floor(Math.min(p[k], p[k + 2]) / C); gx <= Math.floor(Math.max(p[k], p[k + 2]) / C); gx++) for (let gz = Math.floor(Math.min(p[k + 1], p[k + 3]) / C); gz <= Math.floor(Math.max(p[k + 1], p[k + 3]) / C); gz++) { const g = gx + ',' + gz; let l = grid.get(g); if (!l) grid.set(g, l = []); l.push(id); } } });
    const seen = new Set();
    for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
      const A = seg[l[a]], B = seg[l[b]]; if (A[0] === B[0]) continue; const pk = l[a] < l[b] ? l[a] + ':' + l[b] : l[b] + ':' + l[a]; if (seen.has(pk)) continue; seen.add(pk);
      const X = segX(A[1], A[2], A[3], A[4], B[1], B[2], B[3], B[4]); if (!X) continue;
      if ([A, B].some(S => [[S[1], S[2]], [S[3], S[4]]].some(([px, pz]) => Math.hypot(px - X[0], pz - X[1]) < 1.5))) continue; // (at a shared point: a junction drawn as a crossing)
      const ra = roads[A[0]], rb = roads[B[0]]; if (ra[0] >= 0 && ra[0] === rb[0]) continue;
      const sa = A[5] + Math.hypot(X[0] - A[1], X[1] - A[2]), sb = B[5] + Math.hypot(X[0] - B[1], X[1] - B[2]);
      const da = R.inSpan(A[0], sa, 1), db = R.inSpan(B[0], sb, 1), ha = R.profileAt(A[0], sa, G.terrainAt), hb = R.profileAt(B[0], sb, G.terrainAt); if (!(ha === ha && hb === hb)) continue;
      const nm = roads => roads.map(r => (r[0] >= 0 && ctx.D.names ? ctx.D.names[r[0]] : '#')).join(' / ');
      if (da !== db) { const room = (da ? ha - hb : hb - ha) - 1.5; if (room < 4.6) f.add('clear', X[0], X[1], r1(room), 'clear ' + nm([ra, rb]) + ` (roads ${A[0]}, ${B[0]})`); }
      else if (!da) f.add('level', X[0], X[1], r1(Math.abs(ha - hb)), 'level ' + nm([ra, rb]) + ` (roads ${A[0]}, ${B[0]})`);
    } }
  f.notes.push(`${n} roads checked`);
  return f.out(40);
}
function nearBridge(R, i, x, z) { // a road over or under another one there (an overpass): its height is meant to differ from the land
  const q = R.query(x, z, {}); return q && q.road !== i;
}
function segX(ax, az, bx, bz, cx, cz, dx, dz) {
  const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [ax + (bx - ax) * t, az + (bz - az) * t] : null;
}

// ===================================================================== plants
async function checkPlants(ctx) {
  const { G, A, R } = ctx, f = new Found('Planted where nothing grows. Trees and shrubs (their trunk): asphalt (on a carriageway), walk (a sidewalk or shoulder), lot (a parking lot), building (the trunk inside the walls by over 20 cm), pool, water, drive (a yard\'s paving or a shop\'s apron), pad (wild brush, stones or boulders on a graded yard). Grass (the ground cover map, as the grass shader reads it): grass-paved, tufts on asphalt or walks; grass-building, on a footprint. d: for plants the distance into it (m), for grass the cover density (0-1).');
  const V = G.nature && G.nature.veg, polys = A.polys, D = ctx.D, pools = D.pools || [], water = (D.areas || []).filter(a => a.k === 0 || a[0] === 0);
  // a yard's paving (src/world/yards.js): driveway, walks, the step at the door; not its planting beds (they're in PLANT_CLEAR too)
  const drive = []; for (const b of G.BLD || []) { const Y = b && b.yard; if (Y) for (const q of [Y.drive, Y.walk, Y.walk2, Y.stoop]) if (q) drive.push(q.flat()); }
  const poolBins = bin(pools.map(p => ({ p, bb: [p[0] - p[2], p[1] - p[2], p[0] + p[2], p[1] + p[2]] })), 40);
  const waterL = (D.areas || []).map(a => Array.isArray(a) ? { k: a[0], p: a[1] } : a).filter(a => a && a.k === 0 && a.p).map(a => ({ p: a.p, bb: bbox(a.p) }));
  const waterBins = bin(waterL, 200), driveBins = drive.length ? bin(drive.map(p => ({ p, bb: bbox(p) })), 32) : null;
  let n = 0;
  const test = (x, z, sp, tall) => {
    n++;
    if (R) { const q = R.query(x, z, {}); if (q) { const w2 = R.roads[q.road][2] / 2, sw = R.sw[q.road];
      if (q.d < w2 - 0.2 || R.inFillet(x, z)) return f.add('asphalt', x, z, r1(w2 - q.d), sp);
      if (q.d < w2 + sw - 0.2 && R.curb[q.road]) return f.add('walk', x, z, r1(w2 + sw - q.d), sp); } }
    if (A.inParkingLot(x, z)) return f.add('lot', x, z, 0, sp);
    const bi = inBuilding(A, x, z, -0.2); if (bi >= 0) return f.add('building', x, z, r1(edgeDist(x, z, A.polys[bi].p)), sp, 'building ' + bi);
    for (const e of poolBins.get(binKey(x, z, 40)) || []) { const p = e.p, c = Math.cos(-p[4]), s = Math.sin(-p[4]), dx = x - p[0], dz = z - p[1], u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < p[2] / 2 + 0.3 && Math.abs(v) < p[3] / 2 + 0.3) return f.add('pool', x, z, 0, sp); }
    for (const e of waterBins.get(binKey(x, z, 200)) || []) if (inBB(e.bb, x, z) && pip(x, z, e.p)) return f.add('water', x, z, 0, sp);
    if (driveBins) for (const e of driveBins.get(binKey(x, z, 32)) || []) if (inBB(e.bb, x, z) && pip(x, z, e.p)) return f.add('drive', x, z, 0, sp);
  };
  // the map's trees the game keeps (its own filter, src/world/treeFilter.js: what it plants, whether or not that tile is planted yet)
  const TF = G.nature && G.nature.treeFilter, T = D.trees; let nt = 0;
  if (TF && T) { for (let i = 0, m = T.length / 4; i < m; i++) { if (!TF.keep(i) || (G.offLimits && G.offLimits(T[i * 4], T[i * 4 + 1]))) continue; /* (plantOne passes over those: src/nature/placement.js) */ nt++; test(T[i * 4], T[i * 4 + 1], 'tree'); if ((i & 8191) === 8191) await wait(); } }
  else f.notes.push('no tree filter exposed (NATURE.treeFilter): the map trees were not checked');
  // the houses' own planting (foundation shrubs, a yard tree, the pads' plants) and the shops' planters
  const GA = A.GARDEN || [], skip = G.nature && G.nature.yardBlocked; let ns = 0; // (the ones the planting passes over: index.html yardBlocked)
  for (const [sp, x, z] of GA) { if (skip && skip(x, z)) { ns++; continue; } test(x, z, sp + ' (yard)'); }
  if (skip) f.notes.push(`${ns} yard plants the planting passes over (on paving, in a lot, a pool or a building) not counted`);
  // whatever is planted so far (the scatter of brush, stones and flowers is only in these; planting streams in after load)
  const WILD = /^(scruboak|bush|chap|chapbig|boulder|pebbles|stone|branches|opuntia)$/, PADS = A.PADS; let np = 0;
  if (V && V.inst) { let k = 0; for (const [sp, a] of V.inst) { for (let i = 0; i < a.n; i++) { if (a.S[i] === 0) continue; np++; const x = a.P[i * 4], z = a.P[i * 4 + 2]; test(x, z, sp);
      if (WILD.test(sp) && PADS && PADS.at(x, z) !== null) f.add('pad', x, z, 0, sp, 'wild planting on a graded yard');
      if ((++k & 16383) === 0) await wait(); } } }
  // grass: the cover map, read the way the grass shader reads it (bilinear, 4 m texels), on the asphalt and walks
  const C = G.nature && G.nature.cover;
  if (C && C.at && R) {
    const mpp = C.sx / ((C.tex && C.tex.image && C.tex.image.width) || 1), dat = C.tex && C.tex.image && C.tex.image.data, W = C.tex.image.width, H = C.tex.image.height;
    const cov = (x, z) => { const u = (x - C.x0) / mpp - 0.5, v = (z - C.z0) / mpp - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; let s = 0;
      for (const [a, b, w] of [[0, 0, (1 - fu) * (1 - fv)], [1, 0, fu * (1 - fv)], [0, 1, (1 - fu) * fv], [1, 1, fu * fv]]) { const ii = Math.min(W - 1, Math.max(0, i + a)), jj = Math.min(H - 1, Math.max(0, j + b)), o = (jj * W + ii) * 4; s += w * Math.max(dat[o], dat[o + 1], dat[o + 3]); } return s / 255; };
    let pts = 0;
    for (let ri = 0; ri < Math.min(R.roads.length, D.roads.length); ri++) {
      const r = R.roads[ri], p = r[3], w2 = r[2] / 2; if (r[1] === 6) continue;
      for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = Math.hypot(dx, dz); if (!L) continue; const tx = dx / L, tz = dz / L;
        for (let s = 0; s < L; s += 6) for (const o of [0, w2 * 0.6]) { const x = p[k] + tx * s - tz * o, z = p[k + 1] + tz * s + tx * o; pts++; if (!R.onAsphalt(x, z)) continue; const c = cov(x, z); if (c > 0.25) f.add('grass-paved', x, z, r2(c), 'cover map'); } }
      if ((ri & 511) === 511) await wait();
    }
    f.notes.push(`grass: ${pts} points on the streets read from the cover map`);
  }
  f.notes.push(`${nt} map trees the game keeps, ${GA.length} yard plants and ${np} planted so far checked` + (drive.length ? `; ${drive.length} yard paving pieces` : ' (no yards found on BLD: drive not checked)'));
  return f.out(40);
}

// ===================================================================== buildings
async function checkBuildings(ctx) {
  const { G, A, D } = ctx, f = new Found('missing: a footprint in the map data with no building in the game (the campus and a few demolished ones excepted); float: the bottom of the walls over the ground under a corner (a gap you can see under the house; d: metres); sunk: the floor more than 4 m under the ground at a corner, with no pad cut for it (a storey buried in the hill; d: metres); plain: a building with no plan (bldgen.js), drawn as a box with no windows or doors. ');
  const BLD = G.BLD; let built = 0, n = 0;
  const have = new Set(); for (const b of BLD) if (b) have.add(b.i);
  if (D.buildings) { const phs = window.__gtp && window.__gtp.PHS; let miss = 0; for (let i = 0; i < D.buildings.length; i++) if (!have.has(i)) miss++; if (miss) f.notes.push(`${miss} of ${D.buildings.length} map footprints have no BLD entry (houses are BLD entries too; the campus and the airports' own models replace some)`); }
  for (const b of BLD) {
    if (!b || b.dead || !b.flat || b.flat.length < 6) continue; n++;
    if (b.drawn || (b.ranges && b.ranges.some(r => r && r.length))) built++;
    const p = b.flat, m = p.length / 2; let lo = Infinity, hi = -Infinity, lx = 0, lz = 0, hx = 0, hz = 0;
    for (let k = 0; k < m; k++) { const g = G.groundAt(p[k * 2], p[k * 2 + 1]); if (g < lo) { lo = g; lx = p[k * 2]; lz = p[k * 2 + 1]; } if (g > hi) { hi = g; hx = p[k * 2]; hz = p[k * 2 + 1]; } }
    if (!(lo === lo)) continue;
    const what = `${b.plan && b.plan.type || 'building'} ${b.i}`;
    if (b.base > lo + 0.12) f.add('float', lx, lz, r2(b.base - lo), what, `walls start ${r2(b.base - lo)} m over the ground at this corner`);
    const floor = b.ground ?? b.base; if (floor < hi - 4 && !b.pad) f.add('sunk', hx, hz, r2(floor - hi), what, `floor ${r1(hi - floor)} m under the ground at this corner (${r1(hi - lo)} m of slope across it)`);
    if (!b.plan && b.top - b.base > 2.5) f.add('plain', b.cx, b.cz, r1(b.top - b.base), what, 'no plan: a box with no windows or doors');
    if ((n & 2047) === 2047) await wait();
  }
  f.notes.push(`${n} buildings checked (${built} built so far)`);
  return f.out(40);
}

// ===================================================================== blur
async function checkBlur(ctx) {
  const { G, A, THREE } = ctx, f = new Found('nomips: a texture with no mipmaps (it shimmers, or a filter blurs it). aniso: anisotropy under 8 on the ground, roads and walks (smeared a few metres out). coarse: a road, walk, path or lot surface with fewer than 48 texels a metre where its triangles are (d: texels per metre). post: the finished picture against the same frame drawn plain (d: how much of the fine detail survives, 1 = all). Notes: texel density of each ground surface.');
  const R = G.renderer, max = R.capabilities.getMaxAnisotropy(), SU = A.SURF() || {};
  const ground = new Map([[A.M.road, 'road'], [A.M.side, 'walk'], [SU.road, 'road'], [SU.side, 'walk'], [SU.path, 'path'], [SU.trail, 'trail'], [A.M.outer, 'outer land'], [A.M.coping, 'pool coping']].filter(e => e[0]));
  for (const m of [].concat(A.M.terrain || [])) if (m && m.isMaterial) ground.set(m, 'land (aerial photo)');
  const seen = new Set(), dens = new Map(); // material kind -> texels per metre samples
  const tpm = (o, t) => { // texels per metre on this mesh's triangles (its UVs against its world size), a few hundred triangles sampled
    const g = o.geometry, pa = g.attributes.position, uv = g.attributes.uv; if (!pa || !pa.array || !uv || !uv.array) return null;
    const ix = g.index && g.index.array, nt = (ix ? ix.length : pa.count) / 3, w = t.image.width * t.repeat.x, h = t.image.height * t.repeat.y, sc = o.matrixWorld.getMaxScaleOnAxis(), out = [];
    for (let k = 0, st = Math.max(1, Math.floor(nt / 300)); k < nt; k += st) {
      const a = ix ? ix[k * 3] : k * 3, b = ix ? ix[k * 3 + 1] : k * 3 + 1, c = ix ? ix[k * 3 + 2] : k * 3 + 2;
      const ax = pa.getX(a), ay = pa.getY(a), az = pa.getZ(a), e1 = [pa.getX(b) - ax, pa.getY(b) - ay, pa.getZ(b) - az], e2 = [pa.getX(c) - ax, pa.getY(c) - ay, pa.getZ(c) - az];
      const wa = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2 * sc * sc; if (wa < 0.05) continue;
      const u0 = uv.getX(a), v0 = uv.getY(a), ua = Math.abs((uv.getX(b) - u0) * (uv.getY(c) - v0) - (uv.getX(c) - u0) * (uv.getY(b) - v0)) / 2 * w * h; if (!(ua > 0)) continue;
      out.push(Math.sqrt(ua / wa));
    }
    return out;
  };
  G.scene.traverse(o => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const kind = ground.get(m) || (/^(Ground|Field|Track|Court)/.test(o.name || '') || /Terrain_Ortho|Asphalt|Concrete/.test(m.name || '') ? 'campus ' + (m.name || 'ground') : null);
      for (const k of ['map', 'normalMap', 'roughnessMap']) {
        const t = m[k]; if (!t || !t.isTexture || !t.image || !(t.image.width > 0)) continue;
        if (!seen.has(t)) { seen.add(t); const w = t.image.width, h = t.image.height, mips = t.generateMipmaps || (t.mipmaps && t.mipmaps.length > 1) || t.isCompressedTexture;
          const wantsMips = t.minFilter === THREE.LinearMipmapLinearFilter || t.minFilter === THREE.LinearMipmapNearestFilter || t.minFilter === THREE.NearestMipmapLinearFilter || t.minFilter === THREE.NearestMipmapNearestFilter;
          if (wantsMips && !mips && Math.max(w, h) >= 256) f.add('nomips', 0, seen.size * 8, 0, `${k} on ${kind || m.name || m.type} ${w}x${h}`);
          if (kind && k === 'map' && t.anisotropy < Math.min(8, max)) f.add('aniso', 0, seen.size * 8, t.anisotropy, `${kind} ${w}x${h}`); }
        if (kind && k === 'map' && t.repeat && t.wrapS !== undefined) { const v = tpm(o, t); if (v && v.length) { const L = dens.get(kind) || dens.set(kind, []).get(kind); for (const x of v) L.push(x); } }
      }
    }
  });
  for (const [kind, v] of dens) { v.sort((a, b) => a - b); const med = v[v.length >> 1]; f.notes.push(`${kind}: ${Math.round(med)} texels a metre (median of ${v.length} triangles)`);
    if (/road|walk|path|trail|coping/.test(kind) && med < 48) f.add('coarse', 0, 0, Math.round(med), kind); }
  // the post effects: the town drawn through them and drawn plain, from the same camera; detail = mean |Laplacian| over contrast
  try {
    const P = G.POST, cam = G.camera, gl = R.getContext(), W = R.domElement.width, H = R.domElement.height, px = new Uint8Array(W * H * 4);
    const detail = () => { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0, s2 = 0, lap = 0, n = 0;
      for (let y = Math.floor(H * 0.2); y < H * 0.8; y += 2) for (let x = Math.floor(W * 0.2); x < W * 0.8; x += 2) { const L = i => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2], i = (y * W + x) * 4, c = L(i);
        s += c; s2 += c * c; lap += Math.abs(4 * c - L(i - 4) - L(i + 4) - L(i - W * 4) - L(i + W * 4)); n++; }
      const sd = Math.sqrt(Math.max(1e-6, s2 / n - (s / n) ** 2)); return lap / n / sd; };
    R.setRenderTarget(null); P.render(G.scene, cam, 0); const post = detail();
    R.setRenderTarget(null); R.render(G.scene, cam); const plain = detail(); P.render(G.scene, cam, 0);
    const ratio = r2(post / plain); f.notes.push(`post effects keep ${Math.round(ratio * 100)}% of the plain frame's fine detail (measured on the menu's view of the town)`);
    if (ratio < 0.75) f.add('post', cam.position.x, cam.position.z, ratio, 'post effects', 'the finished picture is softer than the plain frame');
  } catch (e) { f.notes.push('post effects not measured: ' + e.message); }
  const pr = R.getPixelRatio(), gfx = A.GFX ? A.GFX() : null;
  f.notes.push(`${seen.size} textures; anisotropy up to ${max}; pixel ratio ${pr}; drawing buffer ${R.domElement.width}x${R.domElement.height}` + (gfx ? `; preset ${gfx.id}: render scale ${gfx.scale}, dynamic floor ${gfx.minScale}, msaa ${gfx.msaa || 0}` : ''));
  if (gfx && gfx.dynamic && gfx.minScale < 1) f.notes.push(`dynamic resolution may drop the render scale to ${gfx.minScale} on ${gfx.id} (never under 720 rows) when the frame rate falls: soft on a slow machine by design`);
  return f.out(30);
}

// ===================================================================== one chunk: steps, ground, layers, spikes
async function checkChunk(ctx, gpu, ch, F, want) {
  const { G, A, R } = ctx, S = A.CHUNK, x0 = ch.cx - S / 2, z0 = ch.cz - S / 2;
  G.player.pos.set(ch.cx, G.heightAt(ch.cx, ch.cz), ch.cz); A.updateChunkVisibility(ch.cx, ch.cz);
  await G.buildNear(ch.cx, ch.cz, 320); await wait(); A.updateChunkVisibility(ch.cx, ch.cz); await wait();
  // the outer world's tiles (src/world/outer.js) stream round the player a few ms a frame: wait for the ones under this
  // chunk (else their ground reads as holes, and the core's terrain under them as floating)
  const O = G.OUTER, pts = [[ch.cx, ch.cz], [x0, z0], [x0 + S, z0], [x0, z0 + S], [x0 + S, z0 + S]];
  if (O && O.builtAt) { const t0 = performance.now(); while (!pts.every(([x, z]) => O.builtAt(x, z)) && performance.now() - t0 < 60e3) { O.update(0.016); await wait(); }
    if (!pts.every(([x, z]) => O.builtAt(x, z))) (ctx.outerLate = ctx.outerLate || []).push([ch.cx, ch.cz]); }
  // steps: ledges in the asphalt
  if (F.steps && R) {
    const N = S, h = new Float32Array((N + 1) * (N + 1)).fill(NaN);
    for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) { const x = x0 + i, z = z0 + j; if (R.onAsphalt(x, z, -0.3)) h[j * (N + 1) + i] = G.heightAt(x, z); } if ((j & 63) === 63) await wait(); }
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = h[j * (N + 1) + i]; if (!(a === a)) continue;
      for (const [di, dj] of [[1, 0], [0, 1]]) { if (i + di > N || j + dj > N) continue; const b = h[(j + dj) * (N + 1) + i + di]; if (!(b === b)) continue;
        // the rise against the slope either side of it (a steep street rises steadily; a ledge rises at once)
        const hp = i - di >= 0 && j - dj >= 0 ? h[(j - dj) * (N + 1) + i - di] : NaN, hn = i + 2 * di <= N && j + 2 * dj <= N ? h[(j + 2 * dj) * (N + 1) + i + 2 * di] : NaN;
        const sl = [hp === hp ? a - hp : NaN, hn === hn ? hn - b : NaN].filter(v => v === v), d = (b - a) - (sl.length ? sl.reduce((u, v) => u + v, 0) / sl.length : 0);
        if (Math.abs(d) > 0.12) { const x = x0 + i + di / 2, z = z0 + j + dj / 2, qa = R.query(x0 + i, z0 + j, {}), qb = R.query(x0 + i + di, z0 + j + dj, {});
          F.steps.add(Math.abs(d) > 0.3 ? 'ledge' : 'step', x, z, r2(d), qa && qb && qa.road !== qb.road ? `roads ${qa.road} | ${qb.road}` : qa ? `road ${qa.road}` : ''); } } }
  }
  // ground (drawn vs collision) and layers (on the GPU)
  if (F.ground || F.layers) await gpu.chunk(ctx, ch, F);
  // spikes in the ground: a lone point far off all its neighbours (2 m grid)
  if (F.spikes) {
    const N = S / 2, g = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) g[j * (N + 1) + i] = G.groundAt(x0 + i * 2, z0 + j * 2);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const v = g[j * (N + 1) + i]; if (!(v === v) || !isFinite(v) || Math.abs(v) > 5000) { F.spikes.add('nan', x0 + i * 2, z0 + j * 2, 999, 'groundAt'); continue; }
      if (i < 1 || j < 1 || i >= N || j >= N) continue; const nb = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) nb.push(g[(j + b) * (N + 1) + i + a]);
      nb.sort((p, q) => p - q); const lo = nb[0], hi = nb[7], med = (nb[3] + nb[4]) / 2;
      if ((v > hi + 2 && v - med > 2.5) || (v < lo - 2 && med - v > 2.5)) F.spikes.add('ground', x0 + i * 2, z0 + j * 2, r1(v - med), 'groundAt', `neighbours ${r1(lo)} to ${r1(hi)}`); }
    strayRibbons(ctx, ch, F.spikes);
  }
}

// road, walk and line triangles in this chunk standing off any road corridor (fans and slivers)
function strayRibbons(ctx, ch, f) {
  const { G, A, R } = ctx; if (!R) return;
  const S = A.CHUNK, x0 = ch.cx - S / 2, z0 = ch.cz - S / 2, SU = A.SURF() || {}, mats = new Map([[A.M.road, 'road'], [SU.road, 'road'], [A.M.side, 'walk'], [SU.side, 'walk'], [A.M.line, 'line']].filter(e => e[0]));
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  ch.group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !mats.has(o.material)) return; const g = o.geometry, pa = g.attributes.position; if (!pa || !pa.array) return;
    o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, ix = g.index && g.index.array, nt = (ix ? ix.length : pa.count) / 3, kind = mats.get(o.material);
    for (let t = 0; t < nt; t++) {
      for (let c = 0; c < 3; c++) { const k = ix ? ix[t * 3 + c] : t * 3 + c, x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k); v[c * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[c * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[c * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      const cx = (v[0] + v[3] + v[6]) / 3, cz = (v[2] + v[5] + v[8]) / 3; if (cx < x0 || cx >= x0 + S || cz < z0 || cz >= z0 + S) continue;
      const area = Math.abs((v[3] - v[0]) * (v[8] - v[2]) - (v[6] - v[0]) * (v[5] - v[2])) / 2; if (area < 0.5) continue;
      if (R.onRoad(cx, cz, 2.5) || A.inParkingLot(cx, cz) || nearPool(ctx, cx, cz, 4)) continue;
      const q = R.query(cx, cz, {}), off = q ? r1(q.d - R.roads[q.road][2] / 2 - R.sw[q.road]) : 99;
      f.add('stray', cx, cz, off, kind, `${r1(area)} m² triangle ${off === 99 ? 'with no road near' : off + ' m past the road\'s edge'}`);
    }
  });
}

function nearPool(ctx, x, z, m) {
  const P = ctx.poolBins || (ctx.poolBins = bin((ctx.D.pools || []).map(p => ({ p, bb: [p[0] - p[2] - 6, p[1] - p[2] - 6, p[0] + p[2] + 6, p[1] + p[2] + 6] })), 40));
  for (const e of P.get(binKey(x, z, 40)) || []) { const p = e.p, c = Math.cos(-p[4]), s = Math.sin(-p[4]), u = (x - p[0]) * c - (z - p[1]) * s, v = (x - p[0]) * s + (z - p[1]) * c; if (Math.abs(u) < p[2] / 2 + m && Math.abs(v) < p[3] / 2 + m) return true; }
  return false;
}
// two pools from the map data overlapping (an aerial detection twice, or two that touch): one cuts through the other
function poolOverlaps(ctx, f) {
  const pools = ctx.D.pools || [], B = bin(pools.map((p, i) => ({ p, i, bb: [p[0] - p[2], p[1] - p[2], p[0] + p[2], p[1] + p[2]] })), 40), seen = new Set();
  const corners = (p, m = 0) => { const c = Math.cos(p[4]), s = Math.sin(p[4]), out = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = a * Math.max(0, p[2] / 2 - m), v = b * Math.max(0, p[3] / 2 - m); out.push(p[0] + u * c - v * s, p[1] + u * s + v * c); } return out; };
  for (const L of B.values()) for (const a of L) for (const b of L) { if (a.i >= b.i) continue; const k = a.i + ',' + b.i; if (seen.has(k)) continue; seen.add(k);
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) > (Math.hypot(a.p[2], a.p[3]) + Math.hypot(b.p[2], b.p[3])) / 2) continue;
    const ca = corners(a.p, 0.05), cb = corners(b.p, 0.05); if (satOverlap(ca, cb)) /* (over 5 cm: less is tracing noise, src/world/pools.js keeps both) */ f.add('pools', (a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, r1(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1])), `pools ${a.i} and ${b.i}`, 'two pools cut through each other'); }
}
function satOverlap(A, B) { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, nx = -(P[j * 2 + 1] - P[i * 2 + 1]), nz = P[j * 2] - P[i * 2]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let k = 0; k < 4; k++) { const da = A[k * 2] * nx + A[k * 2 + 1] * nz, db = B[k * 2] * nx + B[k * 2 + 1] * nz; a0 = Math.min(a0, da); a1 = Math.max(a1, da); b0 = Math.min(b0, db); b1 = Math.max(b1, db); }
  if (a1 <= b0 + 1e-3 || b1 <= a0 + 1e-3) return false; } return true; }
// every mesh in the chunks checked: NaN or runaway vertices; the same mesh twice in the same place
function scanMeshes(ctx, f, list) {
  const { G, A } = ctx, S = A.CHUNK, near = (x, z) => list.some(ch => Math.abs(x - ch.cx) < S && Math.abs(z - ch.cz) < S), sig = new Map();
  G.scene.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return; const pa = o.geometry.attributes.position; if (!pa || !pa.array || !pa.count) return;
    o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, ox = e[12], oz = e[14];
    const bs = o.geometry.boundingSphere; const cx = bs ? bs.center.x + ox : ox, cz = bs ? bs.center.z + oz : oz;
    if (!near(cx, cz) && !(bs && bs.radius > 3000)) return;
    const a = pa.array, st = pa.isInterleavedBufferAttribute ? pa.data.stride : 3, off = pa.isInterleavedBufferAttribute ? pa.offset : 0; let bad = 0, far = 0;
    for (let i = 0; i < pa.count; i++) { const x = a[i * st + off], y = a[i * st + off + 1], z = a[i * st + off + 2]; if (!(x === x && y === y && z === z) || !isFinite(x + y + z)) bad++; else if (Math.abs(y * e[5] + e[13]) > 9000) far++; }
    let p = o; while (p && !p.name) p = p.parent; const what = (p && p.name || o.material.name || o.material.type || '').slice(0, 30);
    if (bad) f.add('nan', cx, cz, bad, what, `${bad} of ${pa.count} vertices not numbers`);
    if (far && !/sky|sea|ocean|far|horizon|cloud/i.test(what)) f.add('nan', cx, cz, far, what, `${far} vertices over 9 km up or down`);
    if (o.visible && !o.isInstancedMesh) { const k = o.geometry.uuid + '|' + o.material.uuid + '|' + e.map(v => Math.round(v * 100)).join(','); const prev = sig.get(k); if (prev && prev !== o) { f.add('twice', cx, cz, pa.count, what, 'the same mesh twice in one place'); } else sig.set(k, o); }
  });
}

// ===================================================================== the GPU side: looking straight down on a chunk
function makeGPU(G, A) {
  const THREE = G.THREE, R = G.renderer, N = 512, S = A.CHUNK;
  if (!R.extensions.get('EXT_color_buffer_float')) throw new Error('needs EXT_color_buffer_float');
  const rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, 9000); cam.up.set(0, 0, -1); cam.layers.set(29);
  const hTex = new THREE.DataTexture(new Float32Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.FloatType); hTex.minFilter = hTex.magFilter = THREE.NearestFilter;
  const U = { uId: { value: 0 }, uMode: { value: 0 }, uH: { value: hTex }, uBox: { value: new THREE.Vector4() }, uHi: { value: 0.45 } };
  // mode 0: the top surface. mode 1: the top surface facing up (normal y over 0.7) no higher than uHi over the collision
  // height in uH (the ground you'd stand on, not a roof or a bench). Out: (y, mesh id, normal y, 1)
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 vW; uniform float uId, uMode, uHi; uniform sampler2D uH; uniform vec4 uBox;
      void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        if (uMode > 0.5) { if (abs(n.y) < 0.7) discard; vec4 h = texture2D(uH, (vW.xz - uBox.xy) / uBox.zw); if (h.a < 0.5 || vW.y > h.r + uHi) discard; }
        gl_FragColor = vec4(vW.y, uId, abs(n.y), 1.0); }` });
  const curb = () => { const c = G.curb && G.curb.cars; return !c ? [] : c.values ? [...c.values()] : [...c]; };
  const vehG = () => new Set([...G.vehicles.map(v => v.m && v.m.g), ...curb().map(v => v && (v.m && v.m.g || v.g || v.isObject3D && v))].filter(Boolean));
  const skip = /^(near|impostors|groundcover|sky|Tyre marks|kit|lamps|mailboxes|sign-poles|moored|trailer|power|shop:|Sky|clouds|rain|dust|vol)/;
  // the meshes over this chunk that are drawn now (chunk LOD set for its centre), not moving things or plants
  function meshesOver(cx, cz) {
    const x0 = cx - S / 2, z0 = cz - S / 2, out = [], dyn = vehG(), peds = new Set(G.peds.map(p => p.rig && p.rig.g));
    const visit = (o, vis) => {
      if (!o.visible || dyn.has(o) || peds.has(o) || (o.name && skip.test(o.name))) return;
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry && o.material && !Array.isArray(o.material) && !o.material.isShaderMaterial || (o.isMesh && o.material && o.material.isShaderMaterial && /terrain|ground/i.test(o.material.name || o.name || ''))) {
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.updateWorldMatrix(true, false);
        const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
        if (r < 6000 && !(c.x + r < x0 || c.x - r > x0 + S || c.z + r < z0 || c.z - r > z0 + S) && !(o.material.transparent && o.material.opacity < 0.5) && o.material.visible !== false && o.material.colorWrite !== false) out.push(o);
      }
      for (const k of o.children) visit(k, vis);
    };
    visit(G.scene, true); return out;
  }
  function capture(meshes, cx, cz, mode) {
    const px = new Float32Array(N * N * 4); if (!meshes.length) return px;
    const keep = meshes.map(o => [o, o.frustumCulled, o.onBeforeRender]);
    meshes.forEach((o, k) => { o.layers.enable(29); o.frustumCulled = false; o.onBeforeRender = () => { U.uId.value = k + 1; mat.uniformsNeedUpdate = true; }; });
    const scn = G.scene, prev = { rt: R.getRenderTarget(), ov: scn.overrideMaterial, bg: scn.background, fog: scn.fog, ac: R.autoClear, sm: R.shadowMap.autoUpdate, col: R.getClearColor(new THREE.Color()), a: R.getClearAlpha() };
    cam.position.set(cx, 5000, cz); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld(); U.uMode.value = mode;
    scn.overrideMaterial = mat; scn.background = null; scn.fog = null; R.shadowMap.autoUpdate = false; R.autoClear = true;
    try { R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scn, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, px); }
    finally {
      R.setRenderTarget(prev.rt); scn.overrideMaterial = prev.ov; scn.background = prev.bg; scn.fog = prev.fog; R.autoClear = prev.ac; R.shadowMap.autoUpdate = prev.sm; R.setClearColor(prev.col, prev.a);
      for (const [o, fc, ob] of keep) { o.layers.disable(29); o.frustumCulled = fc; o.onBeforeRender = ob; }
    }
    // GL rows run bottom up and the image's top is north (z0): flip so row j is z0 + (j + 0.5) * S / N
    const flip = new Float32Array(N * N * 4); for (let y = 0; y < N; y++) flip.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
    return flip;
  }
  return {
    dispose() { rt.dispose(); hTex.dispose(); mat.dispose(); },
    async chunk(ctx, ch, F) {
      const { A, R: RD } = ctx, cx = ch.cx, cz = ch.cz, x0 = cx - S / 2, z0 = cz - S / 2, T = S / N, at = i => [x0 + ((i % N) + 0.5) * T, z0 + (Math.floor(i / N) + 0.5) * T];
      const meshes = meshesOver(cx, cz), names = matNames(A), nm = o => meshName(names, o);
      // the collision height at every texel, and where not to compare (in a building, a pool, water)
      const hd = hTex.image.data, skipT = new Uint8Array(N * N), pools = ctx.D.pools || [];
      // (under a bridge, what's drawn on top is its deck: what you'd land on from above, the deck's top; its barriers stand
      // over the deck by design and aren't compared)
      const dq = {};
      for (let i = 0; i < N * N; i++) { const [x, z] = at(i); hd[i * 4] = G.heightAt(x, z); hd[i * 4 + 3] = 1;
        const q = RD && RD.dcells && RD.deckAt(x, z, G.terrainAt, dq, 1e9); if (q) { hd[i * 4] = Math.max(hd[i * 4], q.h + 0.06); if (q.d > RD.roads[q.road][2] / 2 + RD.sw[q.road] - 0.7) skipT[i] = 1; }
        if ((i & 32767) === 32767) await wait(); }
      // (and the graded pads: the ground shader cuts the hill away and fills the slope out to a pad's level, src/nature/ground.js
      // padCut, which a capture with its own material can't reproduce; a pad's ground is compared nowhere else, so say so)
      const PD = A.PADS; let nPad = 0;
      for (let i = 0; i < N * N; i++) { const [x, z] = at(i); if (inBuilding(A, x, z, -0.4) >= 0 || A.onSand && A.onSand(x, z) === 'water') skipT[i] = 1; else if (PD && PD.at(x, z) !== null) { skipT[i] = 1; nPad++; } }
      if (nPad) ctx.padTexels = (ctx.padTexels || 0) + nPad;
      for (const p of pools) { if (Math.abs(p[0] - cx) > S / 2 + 20 || Math.abs(p[1] - cz) > S / 2 + 20) continue; const r = Math.hypot(p[2], p[3]) / 2 + 1, c = Math.cos(-p[4]), s = Math.sin(-p[4]);
        for (let z = p[1] - r; z <= p[1] + r; z += T) for (let x = p[0] - r; x <= p[0] + r; x += T) { const u = (x - p[0]) * c - (z - p[1]) * s, v = (x - p[0]) * s + (z - p[1]) * c; if (Math.abs(u) < p[2] / 2 + 0.8 && Math.abs(v) < p[3] / 2 + 0.8) { const i = Math.floor((x - x0) / T), j = Math.floor((z - z0) / T); if (i >= 0 && j >= 0 && i < N && j < N) skipT[j * N + i] = 1; } } }
      for (const L of (G.LAKES || [])) { const p = L.poly || L.p || L; if (!Array.isArray(p) && !(p instanceof Float32Array)) continue; const bb = bbox(p); if (bb[2] < x0 || bb[0] > x0 + S || bb[3] < z0 || bb[1] > z0 + S) continue; for (let i = 0; i < N * N; i++) { const [x, z] = at(i); if (inBB(bb, x, z) && pip(x, z, p)) skipT[i] = 1; } }
      hTex.needsUpdate = true; U.uBox.value.set(x0, z0, S, S);
      if (F.ground) {
        const top = capture(meshes, cx, cz, 1);
        for (let i = 0; i < N * N; i++) { if (skipT[i]) continue; const [x, z] = at(i), H = hd[i * 4];
          if (top[i * 4 + 3] < 0.5) { F.ground.add('hole', x, z, -9, '', 'nothing drawn here'); F.ground.addArea('hole', T * T); continue; }
          const d = top[i * 4] - H, o = meshes[top[i * 4 + 1] - 1];
          if (d > 0.12) { F.ground.add('sink', x, z, r2(d), nm(o)); F.ground.addArea('sink', T * T); }
          else if (d < -0.15) { F.ground.add('float', x, z, r2(d), nm(o), RD && RD.onRoad(x, z) ? 'on a road' : ''); F.ground.addArea('float', T * T); } }
      }
      if (F.layers) {
        // the land (or any ground layer) over paving: the paving alone, then everything that isn't paving
        const SU = A.SURF() || {}, paved = new Set([A.M.road, A.M.side, SU.road, SU.side, SU.path, SU.trail, A.M.line].filter(Boolean));
        const pv = meshes.filter(o => paved.has(o.material)), rest = meshes.filter(o => !paved.has(o.material));
        const hP = capture(pv, cx, cz, 1), hR = capture(rest, cx, cz, 1);
        for (let i = 0; i < N * N; i++) { if (skipT[i] || hP[i * 4 + 3] < 0.5 || hR[i * 4 + 3] < 0.5) continue; const d = hR[i * 4] - hP[i * 4];
          if (d > 0.03 && d < 0.45) { const [x, z] = at(i), o = rest[hR[i * 4 + 1] - 1]; F.layers.add('cover', x, z, r2(d), nm(o) + ' over ' + nm(pv[hP[i * 4 + 1] - 1])); F.layers.addArea('cover', T * T); } }
        // two different surfaces within 2 cm: each of the biggest layers against all the others
        const top = capture(meshes, cx, cz, 1), byId = new Map();
        for (let i = 0; i < N * N; i++) if (top[i * 4 + 3] > 0.5) { const id = top[i * 4 + 1]; byId.set(id, (byId.get(id) || 0) + 1); }
        for (const [id] of [...byId.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
          const me = meshes[id - 1], others = meshes.filter(o => o !== me), h2 = capture(others, cx, cz, 1);
          for (let i = 0; i < N * N; i++) { if (skipT[i] || top[i * 4 + 3] < 0.5 || top[i * 4 + 1] !== id || h2[i * 4 + 3] < 0.5) continue;
            const d = top[i * 4] - h2[i * 4], o = others[h2[i * 4 + 1] - 1]; if (d < 0 || d >= 0.02 || !o) continue;
            if (offsetOf(me.material) !== offsetOf(o.material) || me.renderOrder !== o.renderOrder) continue; // a depth offset or a draw order decides between them
            const same = me.material === o.material, [x, z] = at(i); F.layers.add(same ? 'fight-same' : 'fight', x, z, r2(d), nm(me) + ' / ' + nm(o)); F.layers.addArea(same ? 'fight-same' : 'fight', T * T); }
        }
      }
    },
  };
}
const offsetOf = m => m.polygonOffset ? m.polygonOffsetFactor + ',' + m.polygonOffsetUnits : '0';

// ===================================================================== shots of the worst places
function shotList(rep, opts) {
  if (!opts.shots) return undefined; const out = [], seen = new Set();
  for (const [k, c] of Object.entries(rep.checks)) for (const w of (c.worst || []).slice(0, opts.at ? 3 : 1)) { if (!(w.x || w.z)) continue; const key = Math.round(w.x / 20) + ',' + Math.round(w.z / 20); if (seen.has(key)) continue; seen.add(key); out.push({ file: `${k}-${w.kind}-${w.x}_${w.z}.jpg`.replace(/[^\w.-]/g, '_'), x: w.x, z: w.z, what: w.what }); }
  return out.slice(0, opts.at ? 10 : 8);
}
// stand at (x, z) in free roam and look down at it from 14 m (the runner screenshots the page afterwards)
async function shoot(G, s) {
  const go = document.getElementById('bootgo'), boot = document.getElementById('boot'); if (go && !go.hidden && boot && !boot.hidden) { go.click(); await new Promise(r => setTimeout(r, 900)); }
  if (!document.getElementById('menu').hidden) { document.getElementById('play').click(); await new Promise(r => setTimeout(r, 1500)); } // free roam
  G.setPaused(false); G.hour = s.hour ?? 13; if (G.player.inCar) G.toggleCar();
  const x = s.x, z = s.z; await G.buildNear(x, z, 200);
  for (let i = 0; i < 60; i++) { G.player.pos.set(x, G.heightAt(x, z), z); G.step(1, 0.05); await new Promise(r => setTimeout(r, 60)); } // (and the planting, which streams outward from you, reaches here)
  G.cam.yaw = s.yaw ?? 0.6; G.cam.pitch = s.pitch ?? 0.75; G.cam.dist = s.dist ?? 14;
  for (let i = 0; i < 6; i++) { G.player.pos.set(x, G.heightAt(x, z), z); G.step(1, 0.02); }
  G.step(1, 0.0001); return G.renderer.domElement.toDataURL('image/jpeg', 0.85);
}

// ===================================================================== helpers
function gate(rep) {
  const bad = [];
  for (const [k, lim] of Object.entries(GATE)) { const [c, kind] = k.split('.'), n = rep.checks[c] && rep.checks[c].by && rep.checks[c].by[kind] || 0; if (n > lim) bad.push(`${k} ${n}`); }
  return { fail: bad.join(', ') || null, limits: GATE };
}
function matNames(A) {
  const m = new Map(), add = (v, k) => { if (v && v.isMaterial && !m.has(v)) m.set(v, k); };
  for (const [k, v] of Object.entries(A.M)) { if (Array.isArray(v)) v.forEach((x, i) => add(x, `M.${k}`)); else add(v, 'M.' + k); }
  const SU = A.SURF(); if (SU) for (const [k, v] of Object.entries(SU)) add(v, 'SURF.' + k);
  return m;
}
function meshName(names, o) {
  if (!o) return '?'; const n = names.get(o.material); if (n) return n;
  let p = o; while (p && !p.name) p = p.parent; return ((p && p.name ? p.name.split(/[:]/)[0].slice(0, 22) : '') + ' ' + (o.material.name || o.material.type).slice(0, 22)).trim();
}
function inBuilding(A, x, z, pad = 0) { // the building whose collision polygon (over 2.5 m tall) holds (x, z), grown by pad metres; -1 if none
  const c = A.cgrid.get(A.ckey(Math.floor(x / A.CELL), Math.floor(z / A.CELL))); if (!c || !c.b) return -1;
  for (const bi of c.b) { const P = A.polys[bi]; if (!P || P.dead || x < P.minx - pad || x > P.maxx + pad || z < P.minz - pad || z > P.maxz + pad) continue;
    if (P.top - P.base <= 2.5) continue; const inside = A.pip(x, z, P.p);
    if (pad >= 0 ? inside || (pad > 0 && edgeDist(x, z, P.p) < pad) : inside && edgeDist(x, z, P.p) > -pad) return bi; }
  return -1;
}
function edgeDist(x, z, p) { let d = 1e9; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = p[j * 2], az = p[j * 2 + 1], bx = p[i * 2], bz = p[i * 2 + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d; }
function pip(x, z, p) { let inside = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; } return inside; }
function bbox(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
const inBB = (bb, x, z) => x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3];
const binKey = (x, z, s) => Math.floor(x / s) * 100000 + Math.floor(z / s);
function bin(items, s) { const m = new Map(); for (const e of items) { const [a, b, c, d] = e.bb; for (let i = Math.floor(a / s); i <= Math.floor(c / s); i++) for (let j = Math.floor(b / s); j <= Math.floor(d / s); j++) { const k = i * 100000 + j; (m.get(k) || m.set(k, []).get(k)).push(e); } } return m; }
