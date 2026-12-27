// Builds server/nakama/roads.js: Poway's drivable road graph, compact, for the server-run traffic and people
// (server/nakama/traffic.js, peds.js).
//   node tools/traffic/build-roads.mjs
// From poway-data.js (generated; see its header for sources). Each edge: [a, b, type, width (m, game scale), one-way, mph,
// points as decimetre integers [x0, z0, x1, z1, ...], walk, lanes, lanes back]. Footways and service tracks (type > 5) are left out.
// lanes: the ones driven a -> b, from the driver's left (lanes back: b -> a): [centimetres right of the line, turn letters (src/world/lanes.js),
// for a turn lane cut into the median: its length in metres before the end of the edge]. nt: turns banned there, [edge, node, edge].
// walk = [right, left, busy, school]: where people walk along it, as index.html's road surface draws it
// (src/world/roadsurface.js walkAt; index.html works out the same per edge as walkP / walkN): the offset from the centre
// line in decimetres of the sidewalk on the right of a -> b and on the left, negative for a country trail, 0 for nothing
// to walk on (no sidewalk: most of Poway's quiet streets). busy 0..9: the shops, restaurants, banks and the like people go to
// within 150 m (0: only houses); school 0..9: the schools within 250 m (busy at the bell, empty at night).
// pl, the places people go: [kind (0 shop, 1 food, 2 bank, library, post office, hospital, 3 school), edge, s (dm along
// a -> b), side (1 the right of a -> b, -1 the left), the sidewalk spot in front (x, z dm), the door (x, z dm, just inside
// the wall nearest that spot), 1 if the way from the spot to the door is clear (else they only stop and look), size x10].
// pk, the parks and fields: [edge (-1: no way in from a sidewalk), s, side, the sidewalk spot (x, z), the wander spot the
// way in leads to, size x10, wander spots x, z, ...] (dm): spots well inside it with a clear line between any two.
// Run it again after anything that moves a street or changes its lanes: data/roads.json, src/world/{lanes,curves,roadsurface,trails}.js.
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
// the streets exactly as the game has them (index.html: applyLanes, then the road surface with its bulbs, bridges, paved bits and trails):
// shared with servercheck.mjs, which holds the cars against them. The game's modules are .js without a package.json: a copy with one lets Node load them
export async function gameRoads() {
  const R0 = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), TMP = mkdtempSync(join(tmpdir(), 'gameroads-')); process.on('exit', () => rmSync(TMP, { recursive: true, force: true }));
  cpSync(R0 + '/src', TMP + '/src', { recursive: true }); writeFileSync(TMP + '/package.json', '{"type":"module"}'); const load = f => import(pathToFileURL(join(TMP, f)).href), json = f => JSON.parse(readFileSync(R0 + f, 'utf8'));
  const { applyLanes, densityOf, driveLanes, inset } = await load('src/world/lanes.js'), { roadFitter } = await load('src/world/roadwidth.js'), { RoadSurface } = await load('src/world/roadsurface.js'), { evenGrades } = await load('src/world/towns/coast/evengrade.js'), { findRoadEnds, bulbRoads } = await load('src/world/roadends.js'), { tracedTrails } = await load('src/world/trails.js');
  const src = readFileSync(R0 + '/poway-data.js', 'utf8'), D = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)), LA = applyLanes(D, json('/data/roads.json'), { clear: roadFitter(D.buildings).clear, density: densityOf(D.buildings) });
  const ends = findRoadEnds(D.roads, D.buildings, D.bounds); for (const e of ends) (D.roads[e.ri].ends || (D.roads[e.ri].ends = []))[e.end] = e;
  evenGrades(RoadSurface); const MID = json('/data/medians.json'), RS = new RoadSurface([...D.roads, ...bulbRoads(ends, D.roads)], D.buildings, { levels: json('/data/roadlevels.json').roads, flush: MID.paint, pave: MID.pave }); RS.traced = tracedTrails(D.roads, D.names); RS.planJunctions();
  return { D, LA, RS, driveLanes, inset };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
const { D, LA, RS, driveLanes } = await gameRoads(), roadNo = new Map(D.roads.map((r, i) => [r, i]));

function at(pts, d) { // the point d metres along a polyline (game metres), with its direction
  let L = 0;
  for (let k = 0; k < pts.length - 2; k += 2) {
    const ax = pts[k], az = pts[k + 1], bx = pts[k + 2], bz = pts[k + 3], s = Math.hypot(bx - ax, bz - az);
    if (L + s >= d || k === pts.length - 4) { const t = s ? Math.min(1, Math.max(0, (d - L) / s)) : 0; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / (s || 1), tz: (bz - az) / (s || 1) }; }
    L += s;
  }
  return { x: pts[0], z: pts[1], tx: 1, tz: 0 };
}
let nWalk = 0, nTrail = 0, nNone = 0;
function walkOf(t, w, pts) {
  let L = 0; for (let k = 0; k < pts.length - 2; k += 2) L += Math.hypot(pts[k + 2] - pts[k], pts[k + 3] - pts[k + 1]);
  let right = 0, left = 0;
  for (const f of [0.3, 0.5, 0.7]) {
    const o = at(pts, L * f);
    for (const sd of [1, -1]) {
      const d = w / 2 + 1.0, hit = RS.walkAt(o.x - o.tz * d * sd, o.z + o.tx * d * sd); if (!hit) continue;
      const v = Math.round(hit.off * 10) * (hit.kind === 'trail' ? -1 : 1);
      if (sd > 0) right = right || v; else left = left || v;
    }
  }
  if (right > 0 || left > 0) nWalk++; else if (right || left) nTrail++; else nNone++;
  return [right, left, 0, 0];
}

// a curve has a point every half metre or so: as many as it takes to stay within 8 cm of it
function thin(p, tol = 0.08) {
  const keep = new Uint8Array(p.length / 2), st = [[0, p.length / 2 - 1]]; keep[0] = keep[p.length / 2 - 1] = 1;
  while (st.length) { const [a, b] = st.pop(), ax = p[a * 2], az = p[a * 2 + 1], dx = p[b * 2] - ax, dz = p[b * 2 + 1] - az, l2 = dx * dx + dz * dz || 1e-9; let bd = tol, bi = -1;
    for (let k = a + 1; k < b; k++) { const u = Math.max(0, Math.min(1, ((p[k * 2] - ax) * dx + (p[k * 2 + 1] - az) * dz) / l2)), d = Math.hypot(p[k * 2] - ax - dx * u, p[k * 2 + 1] - az - dz * u); if (d > bd) { bd = d; bi = k; } } if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); } }
  const o = []; for (let k = 0; k < keep.length; k++) if (keep[k]) o.push(p[k * 2], p[k * 2 + 1]); return o;
}
// the lanes driven in one direction; a median's turn lane only on the stretch where it's cut, before the junction it serves
function lanesOf(X, dir, pts) {
  if (!X) return [];
  const e = dir > 0 ? pts.length - 2 : 0, ri = roadNo.get(X[2]), L = [];
  for (const l of driveLanes(X[0], dir)) { let pk = 0; if (l.pk) { const q = RS._near(ri, pts[e], pts[e + 1], {}), back = q.s > RS.len[ri] / 2 ? -1 : 1; while (pk < 120 && RS.pocketW(ri, q.s + back * (pk + 6)) > l.w * 0.8 * X[0].pk.n) pk += 3; if (pk < 9) continue; }
    L.push(pk ? [Math.round(l.o * 100), l.t, pk] : [Math.round(l.o * 100), l.t]); }
  return L;
}
const out = [], num = new Map(); let nLanes = 0;
D.edges.forEach((e, i) => {
  const [a, b, t, w, ow, , pts, mph] = e; if (t > 5) return;
  const X = LA.edge(i), W = X ? X[1] : w * 1.15; num.set(i, out.length); const lf = lanesOf(X, 1, pts), lb = ow ? [] : lanesOf(X, -1, pts); nLanes += lf.length + lb.length;
  out.push([a, b, t, Math.round(W * 10) / 10, ow ? 1 : 0, mph || 0, thin(pts).map(v => Math.round(v * 10)), walkOf(t, W, pts), lf, lb]);
});
const nt = LA.bans.filter(([f, , g]) => num.has(f) && num.has(g)).map(([f, n, g]) => [num.get(f), n, num.get(g)]);

// ---------------------------------------------------------------- the places people go
let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pip = (x, z, q) => { let c = false; for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) { const xi = q[i * 2], zi = q[i * 2 + 1], xj = q[j * 2], zj = q[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const polyArea = q => { let A = 0; for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) A += q[j * 2] * q[i * 2 + 1] - q[i * 2] * q[j * 2 + 1]; return Math.abs(A) / 2; };
function nearestOnPoly(x, z, q) { // the closest point of the outline to (x, z)
  let best = null, bd = 1e18;
  for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) {
    const ax = q[j * 2], az = q[j * 2 + 1], bx = q[i * 2], bz = q[i * 2 + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * u, pz = az + dz * u, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd) { bd = d; best = [px, pz]; }
  }
  return { x: best[0], z: best[1], d: Math.sqrt(bd) };
}
// a 25 m grid of whatever stands in the way (buildings, water) and one of the edges people walk along
const G = 25, gk = (x, z) => Math.floor(x / G) * 100000 + Math.floor(z / G);
function binPolys(list) { const m = new Map(); list.forEach((q, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, q[k]); x1 = Math.max(x1, q[k]); z0 = Math.min(z0, q[k + 1]); z1 = Math.max(z1, q[k + 1]); } for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) { const k = gx * 100000 + gz; (m.get(k) || m.set(k, []).get(k)).push(i); } }); return m; }
const bPolys = D.buildings.map(b => b[2]), bBins = binPolys(bPolys), water = D.areas.filter(a => a[0] === 0).map(a => a[1]), wBins = binPolys(water);
const inPolys = (x, z, polys, bins, skip) => { for (const i of bins.get(gk(x, z)) || []) if (i !== skip && pip(x, z, polys[i])) return i; return -1; };
const blocked = (x, z, skip) => inPolys(x, z, bPolys, bBins, skip) >= 0 || inPolys(x, z, water, wBins, -1) >= 0;
const clearLine = (ax, az, bx, bz, skip, step = 1) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step)); for (let i = 1; i < n; i++) { const t = i / n; if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, skip)) return false; } return true; };
const eBins = new Map(), cum = out.map(r => { const p = r[6], c = [0]; for (let k = 2; k < p.length; k += 2) c.push(c[c.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) / 10); return c; });
out.forEach((r, i) => { if (!r[7][0] && !r[7][1]) return; const p = r[6]; for (let k = 0; k < p.length; k += 2) { const n = p.length / 2, steps = k + 2 < p.length ? Math.ceil(Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 10 / G) + 1 : 1; for (let s = 0; s < steps; s++) { const t = s / steps, x = (p[k] + (k + 2 < p.length ? (p[k + 2] - p[k]) * t : 0)) / 10, z = (p[k + 1] + (k + 2 < p.length ? (p[k + 3] - p[k + 1]) * t : 0)) / 10, key = gk(x, z), c = eBins.get(key) || eBins.set(key, []).get(key); if (c[c.length - 1] !== i) c.push(i); } } });
function nearestWalk(x, z, maxD) { // the sidewalk (or trail) on the near side of the closest street: { ei, s, ab, x, z, d }
  let best = null; const r = Math.ceil(maxD / G), cx = Math.floor(x / G), cz = Math.floor(z / G), seen = new Set();
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const ei of eBins.get((cx + a) * 100000 + cz + b) || []) {
    if (seen.has(ei)) continue; seen.add(ei); const p = out[ei][6], wk = out[ei][7], C = cum[ei];
    for (let k = 0; k + 2 < p.length; k += 2) {
      const ax = p[k] / 10, az = p[k + 1] / 10, bx = p[k + 2] / 10, bz = p[k + 3] / 10, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const tx = dx / L, tz = dz / L, u = Math.max(0, Math.min(L, (x - ax) * tx + (z - az) * tz)), qx = ax + tx * u, qz = az + tz * u;
      const ab = (x - qx) * -tz + (z - qz) * tx > 0 ? 1 : -1, off = wk[ab > 0 ? 0 : 1]; if (!off) continue; // no sidewalk on this side of it
      const sx = qx - tz * ab * Math.abs(off) / 10, sz = qz + tx * ab * Math.abs(off) / 10, d = Math.hypot(sx - x, sz - z);
      if (d < maxD && (!best || d < best.d)) best = { ei, s: C[k / 2] + u, ab, x: sx, z: sz, d };
    }
  }
  return best;
}
const KIND = { shop: 0, restaurant: 1, fast_food: 1, cafe: 1, bank: 2, post_office: 2, library: 2, hospital: 2, school: 3 };
const pl = []; let nReach = 0, nNoWalk = 0;
for (const [name, k, x, z] of D.pois) {
  const kind = KIND[k]; if (kind === undefined) continue;
  let bi = inPolys(x, z, bPolys, bBins, -1), size = 0.6;
  if (bi < 0) { let bd = kind === 3 ? 60 : 30; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const i of bBins.get((Math.floor(x / G) + a) * 100000 + Math.floor(z / G) + b) || []) { const n = nearestOnPoly(x, z, bPolys[i]); if (n.d < bd) { bd = n.d; bi = i; } } }
  if (bi >= 0) size = Math.max(0.5, Math.min(2.5, Math.sqrt(polyArea(bPolys[bi]) / 1500)));
  const w = nearestWalk(x, z, kind === 3 ? 160 : 110); if (!w) { nNoWalk++; continue; }
  let dx = x, dz = z, reach = 0;
  if (bi >= 0) { const n = nearestOnPoly(w.x, w.z, bPolys[bi]), L = Math.hypot(n.x - w.x, n.z - w.z) || 1; dx = n.x + (n.x - w.x) / L * 0.6; dz = n.z + (n.z - w.z) / L * 0.6; }
  const L = Math.hypot(dx - w.x, dz - w.z);
  if (L > 2 && L < 95 && clearLine(w.x, w.z, dx - (dx - w.x) / L * 1.2, dz - (dz - w.z) / L * 1.2, bi)) { reach = 1; nReach++; }
  pl.push([kind, w.ei, Math.round(w.s * 10), w.ab, Math.round(w.x * 10), Math.round(w.z * 10), Math.round(dx * 10), Math.round(dz * 10), reach, Math.round((kind === 3 ? 1 : size) * 10)]);
}
const pk = []; let nParkIn = 0;
for (const [kind, q] of D.areas) {
  if (kind !== 1 && kind !== 3) continue; const A = polyArea(q); if (A < 2500) continue;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, q[k]); x1 = Math.max(x1, q[k]); z0 = Math.min(z0, q[k + 1]); z1 = Math.max(z1, q[k + 1]); }
  const inside = (x, z) => pip(x, z, q) && !blocked(x, z, -1) && nearestOnPoly(x, z, q).d > 4;
  const lineIn = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 3)); for (let i = 1; i < n; i++) { const t = i / n; if (!inside(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; };
  const W = [];
  for (let tries = 0; tries < 240 && W.length < 6; tries++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!inside(x, z)) continue;
    let ok = true; for (const [wx, wz] of W) if (Math.hypot(wx - x, wz - z) < 12 || !lineIn(wx, wz, x, z)) { ok = false; break; } if (ok) W.push([x, z]);
  }
  if (W.length < 2) continue;
  let acc = null, k = 0; W.forEach(([x, z], i) => { const w = nearestWalk(x, z, 70); if (w && (!acc || w.d < acc.d) && clearLine(w.x, w.z, x, z, -1, 1.5)) { acc = w; k = i; } });
  if (acc) nParkIn++;
  const size = Math.min(A > 150000 ? 3 : 8, A / (kind === 3 ? 2000 : 3000));
  pk.push([acc ? acc.ei : -1, acc ? Math.round(acc.s * 10) : 0, acc ? acc.ab : 0, acc ? Math.round(acc.x * 10) : 0, acc ? Math.round(acc.z * 10) : 0, k, Math.round(size * 10), ...W.flat().map(v => Math.round(v * 10))]);
}

// busy and school, per street people walk along: the places within reach of the middle and the two quarters of it
const PG = 150, pBins = new Map(); pl.forEach((p, i) => { const k = Math.floor(p[6] / 10 / PG) * 100000 + Math.floor(p[7] / 10 / PG); (pBins.get(k) || pBins.set(k, []).get(k)).push(i); });
const PULL = [1, 1, 1.5];
for (const r of out) {
  const wk = r[7]; if (!wk[0] && !wk[1]) continue; const pts = r[6].map(v => v / 10); let L = 0; for (let k = 0; k + 2 < pts.length; k += 2) L += Math.hypot(pts[k + 2] - pts[k], pts[k + 3] - pts[k + 1]);
  let shop = 0, school = 0;
  for (const f of [0.25, 0.5, 0.75]) {
    const o = at(pts, L * f), cx = Math.floor(o.x / PG), cz = Math.floor(o.z / PG);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const i of pBins.get((cx + a) * 100000 + cz + b) || []) {
      const p = pl[i], d = Math.hypot(p[6] / 10 - o.x, p[7] / 10 - o.z);
      if (p[0] === 3) { if (d < 250) school += 3 * (1 - d / 250) / 3; } else if (d < 150) shop += PULL[p[0]] * p[9] / 10 * (1 - d / 150) / 3;
    }
  }
  wk[2] = Math.min(9, Math.round(3 * Math.log(1 + shop))); wk[3] = Math.min(9, Math.round(3 * Math.log(1 + school)));
}

const body = `// generated by tools/traffic/build-roads.mjs from poway-data.js and data/roads.json (OpenStreetMap contributors, ODbL). Don't edit by hand.\nvar ROADS = ${JSON.stringify({ e: out, pl, pk, nt })};\n`;
writeFileSync(new URL('../../server/nakama/roads.js', import.meta.url), body);
const busyN = [0, 0, 0, 0]; for (const r of out) if (r[7][0] || r[7][1]) busyN[r[7][2] === 0 ? 0 : r[7][2] < 3 ? 1 : r[7][2] < 6 ? 2 : 3]++;
console.log(`${out.length} edges, ${(body.length / 1024).toFixed(0)} KB; people walk along ${nWalk} (sidewalks) and ${nTrail} (trails), not ${nNone}`);
console.log(`${pl.length} places (${nReach} with a clear way to the door; ${nNoWalk} with no sidewalk near), ${pk.length} parks and fields (${nParkIn} with a way in); busy 0 / 1-2 / 3-5 / 6-9: ${busyN.join(' / ')}`);
console.log(`${nLanes} lanes, ${nt.length} banned turns, ${out.reduce((n, r) => n + r[6].length / 2, 0)} points`);
}
