// Runs the room's traffic (server/nakama/traffic.js on server/nakama/roads.js) for a few minutes of game time around a
// player and reports how it drives: speed over the road's limit, speed through bends and turns, how far a car ever is
// from its lane's road (a corner cut across the kerb shows here), and heading snaps between two of the 5 Hz sends.
//   node tools/traffic/servercheck.mjs [traffic.js] [--x 0 --z 0 --min 3]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; };
const file = args.find(a => a.endsWith('.js')) || 'server/nakama/traffic.js';
const sb = { Math, Date, JSON, console, OP: { TRAFFIC: 1 }, send() { } };
vm.createContext(sb); vm.runInContext(readFileSync('server/nakama/roads.js', 'utf8') + '\n' + readFileSync(file, 'utf8') + '\n;this.trGraph = trGraph; this.trafficTick = trafficTick; this.ROADS = ROADS;', sb);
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
