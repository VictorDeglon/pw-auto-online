// Runs the room's traffic (server/nakama/traffic.js on server/nakama/roads.js) for a few minutes of game time around a
// player and reports how it drives: speed over the road's limit, speed through bends and turns, how far a car ever is
// from its lane's road (a corner cut across the kerb shows here), and heading snaps between two of the 5 Hz sends.
//   node tools/traffic/servercheck.mjs [traffic.js] [--x 0 --z 0 --min 3]
// With --drawn it holds them against the streets the game draws instead (the road surface itself, its medians, the lanes painted on it, the
// turns banned there), at the morning rush, round eight places at once, about half a minute: this is the one that shows a graph left behind
// by a change to the streets (then: node tools/traffic/build-roads.mjs).
//   node tools/traffic/servercheck.mjs --drawn [--min 3] [--roads another/roads.js] [traffic.js]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; };
const ri = args.indexOf('--roads'), roadsFile = ri >= 0 ? args.splice(ri, 2)[1] : 'server/nakama/roads.js', DRAWN = args.includes('--drawn');
const file = args.find(a => a.endsWith('.js')) || 'server/nakama/traffic.js';
const sb = { Math, Date, JSON, console, OP: { TRAFFIC: 1 }, send() { } };
vm.createContext(sb); vm.runInContext(readFileSync(roadsFile, 'utf8') + '\n' + readFileSync(file, 'utf8') + '\n;this.trGraph = trGraph; this.trafficTick = trafficTick; this.ROADS = ROADS;', sb);
let seed = 7; sb.Math = Object.create(Math); sb.Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; vm.runInContext('Math = this.Math', sb);
const G = sb.trGraph(), E = G.edges;
// distance from a point to an edge's centreline (metres), through the graph's 150 m grid
function offRoad(x, z) {
  let best = 1e9, bw = 0; const cell = (i, j) => G.grid[i + ',' + j] || [];
  const ci = Math.floor(x / G.C), cj = Math.floor(z / G.C);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const ei of cell(i, j)) {
    const e = E[ei], p = e.p; for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k] / 10, az = p[k + 1] / 10, bx = p[k + 2] / 10, bz = p[k + 3] / 10, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d - e.w / 2 < best - bw / 2) { best = d; bw = e.w; }
    }
  }
  return best - bw / 2; // > 0: outside the road's paved width
}
if (DRAWN) {
  const { D, LA, RS, driveLanes, inset } = await (await import('./build-roads.mjs')).gameRoads(), hyp = Math.hypot, CAR = 0.9; // half a car's width
  const pip = (x, z, q) => { let c = false; for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) { const a = q[i * 2 + 1], b = q[j * 2 + 1]; if ((a > z) !== (b > z) && x < (q[j * 2] - q[i * 2]) * (z - a) / (b - a) + q[i * 2]) c = !c; } return c; };
  const mg = new Map(); for (const m of RS.medians) { if (m.paint) continue; const n = m.L.length / 2; for (let k = 0; k + 1 < n; k++) { const q = [m.L[k * 2], m.L[k * 2 + 1], m.L[k * 2 + 2], m.L[k * 2 + 3], m.R[k * 2 + 2], m.R[k * 2 + 3], m.R[k * 2], m.R[k * 2 + 1]], key = Math.floor(q[0] / 40) + ',' + Math.floor(q[1] / 40); if (!mg.has(key)) mg.set(key, []); mg.get(key).push(q); } }
  const onMedian = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of mg.get((Math.floor(x / 40) + a) + ',' + (Math.floor(z / 40) + b)) || []) if (pip(x, z, q)) return true; return false; };
  // the driving network as the game has it, and how far a car going that way is from the middle of the nearest lane painted there
  const eg = new Map(); D.edges.forEach((e, i) => { if (e[2] > 5) return; const p = e[6]; for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.ceil(hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 20) + 1; for (let q = 0; q < n; q++) { const key = Math.floor((p[k] + (p[k + 2] - p[k]) * q / n) / 40) + ',' + Math.floor((p[k + 1] + (p[k + 3] - p[k + 1]) * q / n) / 40); let c = eg.get(key); if (!c) eg.set(key, c = new Set()); c.add(i); } } });
  const laneMiss = (x, z, r) => { let best = 9; const fx = Math.sin(r), fz = Math.cos(r), seen = new Set(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of eg.get((Math.floor(x / 40) + a) + ',' + (Math.floor(z / 40) + b)) || []) { if (seen.has(i)) continue; seen.add(i); const e = D.edges[i], p = e[6], X = LA.edge(i); if (!X) continue;
    for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = hyp(dx, dz) || 1, u = ((x - p[k]) * dx + (z - p[k + 1]) * dz) / l; if (u < -0.3 || u > l + 0.3) continue; const c = (dx * fx + dz * fz) / l; if (Math.abs(c) < 0.9 || (c < 0 && e[4])) continue; const off = ((z - p[k + 1]) * dx - (x - p[k]) * dz) / l * Math.sign(c); if (Math.abs(off) > 30) continue; for (const L of driveLanes(X[0], Math.sign(c))) best = Math.min(best, Math.abs(off - L.o)); } } return best; };
  const spots = [[604, 411], [1066, -4000], [-2600, 900], [-3103, -1526], [-1471, 2271], [1035, -4965], [-4575, 1585], [-2371, -6467]], state = { players: {}, hr: [1e15, 8] }; spots.forEach(([x, z], i) => { state.players['p' + i] = { p: { x, z }, presence: {} }; });
  const bans = new Set((sb.ROADS.nt || []).map(b => b.join(':'))), N = opt('min', 3) * 600, was = new Map(), R = { cars: 0, samples: 0, offAsphalt: 0, wheelsOff: 0, onMedian: 0, inLane: 0, halfMetreOff: 0, metreOff: 0, turning: 0, banned: 0 }, where = new Map(), miss = [];
  for (let tick = 1; tick <= N; tick++) { sb.trafficTick(state, {}, 0.1, tick); if (tick % 4) continue;
    for (const c of Object.values(state.tr.cars)) { R.samples++; const w = was.get(c.id); if (!w) R.cars++; if (w && w[0] !== c.e) { const e = E[w[0]], n = w[1] > 0 ? e.b : e.a; if (bans.has(w[0] + ':' + n + ':' + c.e)) R.banned++; } was.set(c.id, [c.e, c.d]);
      const rx = -Math.cos(c.r), rz = Math.sin(c.r), wl = RS.onAsphalt(c.x + rx * CAR, c.z + rz * CAR, 0), wr = RS.onAsphalt(c.x - rx * CAR, c.z - rz * CAR, 0), md = onMedian(c.x, c.z) || onMedian(c.x + rx * CAR, c.z + rz * CAR) || onMedian(c.x - rx * CAR, c.z - rz * CAR); let bad = false;
      if (!RS.onAsphalt(c.x, c.z, 0)) { R.offAsphalt++; bad = true; } else if (!wl || !wr) { R.wheelsOff++; bad = true; } if (md) { R.onMedian++; bad = true; }
      const T = c.turn; if (T && (T.L ? c.s > T.i : T[2] && c.s > E[c.e].len - T[2])) R.turning++; else { const m = laneMiss(c.x, c.z, c.r); miss.push(m); if (m < 0.5) R.inLane++; else if (m < 1) R.halfMetreOff++; else R.metreOff++; }
      if (bad) { const k = Math.round(c.x / 25) * 25 + ',' + Math.round(c.z / 25) * 25; where.set(k, (where.get(k) || 0) + 1); } } }
  const pc = v => +(100 * v / R.samples).toFixed(2); miss.sort((a, b) => a - b);
  console.log(JSON.stringify({ file, roads: roadsFile, cars: R.cars, samples: R.samples, offAsphaltPct: pc(R.offAsphalt), wheelsOffPct: pc(R.wheelsOff), onMedianPct: pc(R.onMedian), turningPct: pc(R.turning), withinHalfMetreOfLanePct: pc(R.inLane), halfToOneMetrePct: pc(R.halfMetreOff), overOneMetrePct: pc(R.metreOff), medianMissM: +miss[miss.length >> 1].toFixed(2), bannedTurns: R.banned }));
  console.log('worst places:', [...where].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `(${k}) ${n}`).join('  ')); process.exit(0);
}
const px = opt('x', 0), pz = opt('z', 0), state = { players: { a: { p: { x: px, z: pz }, presence: {} } } };
const N = opt('min', 3) * 60 * 10, last = new Map(); let over = 0, samples = 0, out = 0, worstOut = 0, snaps = 0, fastTurn = 0, maxRatio = 0;
for (let tick = 1; tick <= N; tick++) {
  sb.trafficTick(state, {}, 0.1, tick);
  if (tick % 2) continue; // what a player is sent: every other tick
  for (const c of Object.values(state.tr.cars)) {
    const e = E[c.e]; samples++; const r = c.v / e.v; maxRatio = Math.max(maxRatio, r); if (r > 1.12) over++;
    const o = offRoad(c.x, c.z); if (o > 0.3) { out++; worstOut = Math.max(worstOut, o); }
    const L = last.get(c.id); if (L) { let d = Math.abs(c.r - L.r); if (d > Math.PI) d = 2 * Math.PI - d; if (d > 0.9 && c.v > 1) snaps++; const yaw = d / 0.2; if (yaw * c.v > 4.5) fastTurn++; }
    last.set(c.id, { r: c.r });
  }
}
console.log(JSON.stringify({ file, cars: Object.keys(state.tr.cars).length, samples, overLimitPct: +(100 * over / samples).toFixed(2), maxOverLimit: +maxRatio.toFixed(2),
  offRoadPct: +(100 * out / samples).toFixed(2), worstOffRoadM: +worstOut.toFixed(1), headingSnaps: snaps, lateralOver4_5: fastTurn, lateralOverPct: +(100 * fastTurn / samples).toFixed(2) }));
