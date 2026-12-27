// Heat maps of the room's traffic and people: runs the server's own code (server/nakama/roads.js, traffic.js, peds.js)
// headless, with one player standing still at each of a few thousand spots over the map (a fresh room for each), and
// records where the cars and people are once the population has settled. Writes build/heatmap/heat.json for
// tools/traffic/heatmap-page.mjs.
//   node tools/traffic/heatmap.mjs [--step 160] [--warm 90] [--measure 60] [--workers 2] [--limit N] [--seed 1] [--hour 12] [--out heat.json]
// Per street: cars per km and people per 100 m of sidewalk, averaged over the seconds a player stood close enough to
// see it (cars 300 m, people 120 m). Per spot: how many cars and people were round the player, and how much road and
// sidewalk there was to put them on. People off the sidewalk (at a shop's door or window, in a park) are counted at that
// place instead. The room's hour is held at --hour (its sky clock stopped there) for the whole run.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? +process.argv[i + 1] : d; };
const OPT = { step: arg('step', 160), warm: arg('warm', 90), measure: arg('measure', 60), workers: arg('workers', 2), limit: arg('limit', 0), seed: arg('seed', 1), hour: arg('hour', 12) };
const OUT = (() => { const i = process.argv.indexOf('--out'); return i > 0 ? process.argv[i + 1] : 'heat.json'; })(), SID = 'silverwood';
const R_CAR = 300, R_PED = 120, TICK = 10;

// the server's code in a sandbox of its own, with a seeded Math.random and send() doing nothing
function loadServer(seed) {
  const ctx = vm.createContext({ console });
  const src = ['roads', 'traffic', 'peds'].map(f => fs.readFileSync(path.join(ROOT, 'server/nakama', f + '.js'), 'utf8')).join('\n');
  vm.runInContext('var OP = { TRAFFIC: 36, PEDS: 37 }; function send() {}\n' + src + '\nthis.__ = { trafficTick: trafficTick, pedsTick: pedsTick, trGraph: trGraph, pdWalkable: pdWalkable, pdBusy: pdBusy, TR: TR, PD: PD, sky: typeof trSkyHash === "function" ? trSkyHash : null, places: typeof ROADS.pl === "object" ? { pl: ROADS.pl, pk: ROADS.pk } : null };', ctx);
  if (ctx.__.sky) { const h0 = ctx.__.sky(SID) * 24, t = 20000 * 1440 * 60000 + (((OPT.hour - h0) % 24 + 24) % 24) * 60000; vm.runInContext(`Date.now = function () { return ${t}; };`, ctx); } // the room's sky stopped at --hour
  vm.runInContext(`(function () { var s = ${seed >>> 0}; Math.random = function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; this.__seed = function (v) { s = v | 0; }; })();`, ctx);
  return ctx;
}

// the length of each edge that lies within R of (x, z), from its polyline (decimetres)
function lenWithin(e, x, z, R) {
  const p = e.p, n = p.length / 2; let L = 0;
  for (let k = 1; k < n; k++) {
    const ax = p[k * 2 - 2] / 10, az = p[k * 2 - 1] / 10, bx = p[k * 2] / 10, bz = p[k * 2 + 1] / 10, seg = Math.hypot(bx - ax, bz - az); if (!seg) continue;
    const steps = Math.max(1, Math.ceil(seg / 10)); let inside = 0;
    for (let s = 0; s < steps; s++) { const t = (s + 0.5) / steps; if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < R) inside++; }
    L += seg * inside / steps;
  }
  return L;
}
function edgesNear(G, x, z, R) { // edge ids with any cell within R
  const C = G.C, out = new Set(), r = Math.ceil(R / C);
  const cx = Math.floor(x / C), cz = Math.floor(z / C);
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const c = G.grid[(cx + a) + ',' + (cz + b)]; if (c) for (const i of c) out.add(i); }
  return [...out];
}

function simSpot(ctx, spot) {
  const S = ctx.__, G = S.trGraph(); ctx.__seed(spot.seed);
  const state = { sid: SID, players: { u: { uid: 'u', p: { x: spot.x, y: 0, z: spot.z, r: 0 }, presence: {} } } };
  const total = (OPT.warm + OPT.measure) * TICK, warm = OPT.warm * TICK;
  // what this player can see: the edges and how much of each lies within reach
  const carE = new Map(), pedE = new Map();
  for (const i of edgesNear(G, spot.x, spot.z, R_CAR)) { const L = lenWithin(G.edges[i], spot.x, spot.z, R_CAR); if (L > 1) carE.set(i, L); }
  for (const i of edgesNear(G, spot.x, spot.z, R_PED)) { const e = G.edges[i]; if (!S.pdWalkable(e)) continue; const L = lenWithin(e, spot.x, spot.z, R_PED); if (L > 1) pedE.set(i, L); }
  const carHits = new Map(), pedHits = new Map(), atHits = new Map(); let samples = 0, carsNear = 0, pedsNear = 0, carsAll = 0, pedsAll = 0, pedsWalking = 0, pedsPaused = 0, pedsAt = 0;
  for (let tick = 1; tick <= total; tick++) {
    S.trafficTick(state, null, 1 / TICK, tick); S.pedsTick(state, null, 1 / TICK, tick);
    if (tick <= warm || tick % TICK) continue; // once a second while measuring
    samples++;
    for (const id in state.tr.cars) { const c = state.tr.cars[id]; carsAll++; if (Math.hypot(c.x - spot.x, c.z - spot.z) < R_CAR) { carsNear++; carHits.set(c.e, (carHits.get(c.e) || 0) + 1); } }
    for (const id in state.pd.list) {
      const p = state.pd.list[id]; if (p.st === 2) continue; pedsAll++; if (Math.hypot(p.x - spot.x, p.z - spot.z) >= R_PED) continue;
      pedsNear++; if (p.st === 3) pedsPaused++; else pedsWalking++;
      const at = p.cat ? p.at : null; // at a shop, a school, in a park (else on the sidewalk)
      if (!at && p.e >= 0) pedHits.set(p.e, (pedHits.get(p.e) || 0) + 1);
      else { pedsAt++; const key = at ? (at.w ? 'k' : 'l') + at.i : '?'; atHits.set(key, (atHits.get(key) || 0) + 1); }
    }
  }
  let roadM = 0, walkM = 0; for (const L of carE.values()) roadM += L; for (const L of pedE.values()) walkM += L;
  return {
    i: spot.i, x: spot.x, z: spot.z, n: samples, cars: carsNear / samples, peds: pedsNear / samples, carsRoom: carsAll / samples, pedsRoom: pedsAll / samples,
    paused: pedsPaused / Math.max(1, pedsNear), roadM, walkM, want: state.players.u.pdArea ? state.players.u.pdArea.want : 0,
    carWant: state.players.u.trArea ? state.players.u.trArea.want : 20, at: pedsAt / samples, ah: [...atHits],
    // per edge: [edge, metres in view, hits]; hits/samples is the mean count on the visible part
    ce: [...carE].map(([e, L]) => [e, Math.round(L), carHits.get(e) || 0]), pe: [...pedE].map(([e, L]) => [e, Math.round(L), pedHits.get(e) || 0]),
  };
}

if (!isMainThread) {
  const ctx = loadServer(1);
  for (const spot of workerData.spots) parentPort.postMessage(simSpot(ctx, spot));
  parentPort.postMessage(null);
} else {
  const t0 = Date.now(), ctx = loadServer(1), G = ctx.__.trGraph();
  // the spots: a grid over the map, each moved to the nearest road point within 80 m (spots with none are skipped)
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const e of G.edges) for (let k = 0; k < e.p.length; k += 2) { const x = e.p[k] / 10, z = e.p[k + 1] / 10; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const spots = [];
  for (let gx = x0; gx <= x1; gx += OPT.step) for (let gz = z0; gz <= z1; gz += OPT.step) {
    let best = null, bd = 80;
    for (const i of edgesNear(G, gx, gz, 80)) { const p = G.edges[i].p; for (let k = 0; k < p.length; k += 2) { const d = Math.hypot(p[k] / 10 - gx, p[k + 1] / 10 - gz); if (d < bd) { bd = d; best = [p[k] / 10, p[k + 1] / 10]; } } }
    if (best) spots.push({ i: spots.length, x: best[0], z: best[1], seed: (OPT.seed * 7919 + spots.length * 104729) | 0 });
  }
  const run = OPT.limit ? spots.filter((_, i) => i % Math.ceil(spots.length / OPT.limit) === 0) : spots;
  console.log(`${G.edges.length} edges; ${spots.length} spots at ${OPT.step} m; simulating ${run.length} (${OPT.warm} s to settle, ${OPT.measure} s measured) on ${OPT.workers} workers`);
  const parts = Array.from({ length: OPT.workers }, () => []); run.forEach((s, i) => parts[i % OPT.workers].push(s));
  const results = []; let done = 0, live = parts.length;
  await new Promise(res => { for (const p of parts) {
    const w = new Worker(new URL(import.meta.url), { workerData: { spots: p }, argv: process.argv.slice(2) });
    w.on('message', m => { if (m === null) { if (!--live) res(); return; } results.push(m); if (++done % 100 === 0) console.log(`  ${done}/${run.length}  ${((Date.now() - t0) / 1000).toFixed(0)} s`); });
    w.on('error', e => { console.error(e); process.exit(1); });
  } });
  results.sort((a, b) => a.i - b.i);
  // per edge: the mean count on it while in view, over every spot that saw it, per km (cars) or per 100 m (people)
  const S = ctx.__, edges = G.edges.map(e => ({ cS: 0, cL: 0, pS: 0, pL: 0 })), at = new Map();
  for (const r of results) {
    for (const [e, L, h] of r.ce) { edges[e].cS += h / r.n; edges[e].cL += L; }
    for (const [e, L, h] of r.pe) { edges[e].pS += h / r.n; edges[e].pL += L; }
    for (const [k, h] of r.ah) { const a = at.get(k) || at.set(k, { s: 0, n: 0 }).get(k); a.s += h / r.n; }
  }
  // per place: the mean number of people at it (off the sidewalk), over the spots that saw it (it within R_PED)
  const PLs = S.places ? S.places.pl : [], PKs = S.places ? S.places.pk : [];
  const seenBy = (x, z) => results.filter(r => Math.hypot(r.x - x, r.z - z) < R_PED).length;
  const places = PLs.map((q, i) => { const n = seenBy(q[6] / 10, q[7] / 10), a = at.get('l' + i); return [q[0], Math.round(q[6] / 10), Math.round(q[7] / 10), n ? +((a ? a.s : 0) / n).toFixed(2) : null, n]; })
    .concat(PKs.map((g, i) => { const x = g[7] / 10, z = g[8] / 10, n = seenBy(x, z), a = at.get('k' + i); return [4, Math.round(x), Math.round(z), n ? +((a ? a.s : 0) / n).toFixed(2) : null, n]; }));
  const out = {
    made: new Date().toISOString(), opt: OPT, rCar: R_CAR, rPed: R_PED, TR: S.TR, PD: S.PD,
    edges: G.edges.map((e, i) => { const q = edges[i]; return [e.t, e.wk ? e.wk[2] : 0, S.pdWalkable(e) ? 1 : 0, Math.round(e.len), q.cL ? +(q.cS / q.cL * 1000).toFixed(2) : null, q.pL ? +(q.pS / q.pL * 100).toFixed(3) : null, Math.round(q.cL), Math.round(q.pL)]; }),
    spots: results.map(r => [Math.round(r.x), Math.round(r.z), +r.cars.toFixed(2), +r.peds.toFixed(2), Math.round(r.roadM), Math.round(r.walkM), +r.carsRoom.toFixed(1), +r.pedsRoom.toFixed(1), r.want, +r.paused.toFixed(2), r.carWant, +r.at.toFixed(2)]),
    places, // [kind (0 shop, 1 food, 2 civic, 3 school, 4 park), x, z, mean people there while in view, spots that saw it]
  };
  fs.mkdirSync(path.join(ROOT, 'build/heatmap'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'build/heatmap', OUT), JSON.stringify(out));
  console.log(`wrote build/heatmap/${OUT}: ${results.length} spots in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
