// Builds server/nakama/roads.js: Poway's drivable road graph, compact, for the server-run traffic and people
// (server/nakama/traffic.js, peds.js).
//   node tools/traffic/build-roads.mjs
// From poway-data.js (generated; see its header for sources). Each edge: [a, b, type, width (m, game scale), one-way, mph,
// points as decimetre integers [x0, z0, x1, z1, ...], walk]. Footways and service tracks (type > 5) are left out.
// walk = [right, left, busy]: where people walk along it, as index.html's road surface draws it (src/world/roadsurface.js
// walkAt; index.html works out the same per edge as walkP / walkN): the offset from the centre line in decimetres of the
// sidewalk on the right of a -> b and on the left, negative for a country trail, 0 for nothing to walk on (no sidewalk:
// most of Poway's quiet streets). busy 0..9: how many people are out walking there, from the street's kind and the
// shops, schools and offices along it (big footprints), so a dead-end among houses sees a dog walker, Poway Road a crowd.
import { readFileSync, writeFileSync } from 'node:fs';
import { roadFitter } from '../../src/world/roadwidth.js';
import { RoadSurface } from '../../src/world/roadsurface.js';
import { findRoadEnds, bulbRoads } from '../../src/world/roadends.js';
const src = readFileSync(new URL('../../poway-data.js', import.meta.url), 'utf8');
const D = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const ROAD_SCALE = 1.15; // index.html
const fit = roadFitter(D.buildings); // the same widths index.html draws

// the drawn roads as index.html fits them (its one-way pass, then the cul-de-sac bulbs), for the road surface
{
  const byName = new Map();
  for (const e of D.edges) { const p = e[6], k = (p.length >> 2) * 2; let g = byName.get(e[5]); if (!g) byName.set(e[5], g = []); g.push([p[k], p[k + 1], e[4] ? 1 : 0]); }
  for (const r of D.roads) {
    const p = r[3], k = (p.length >> 2) * 2, g = byName.get(r[0]); let ow = 0, bd = 1e9;
    if (g && r[0] >= 0) for (const [x, z, o] of g) { const d = (x - p[k]) ** 2 + (z - p[k + 1]) ** 2; if (d < bd) { bd = d; ow = o; } }
    r[2] = fit(r[1], r[2] * ROAD_SCALE, ow, p);
  }
}
const ends = findRoadEnds(D.roads, D.buildings, D.bounds); for (const e of ends) (D.roads[e.ri].ends || (D.roads[e.ri].ends = []))[e.end] = e;
const RS = new RoadSurface([...D.roads, ...bulbRoads(ends, D.roads)], D.buildings);
if (RS.planJunctions) RS.planJunctions();

// shops, schools, offices: footprint area of the big buildings (over 600 m2) per 50 m cell
const BG = 50, big = new Map();
for (const b of D.buildings) {
  const p = b[2], n = p.length / 2; let x = 0, z = 0, A = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) { x += p[i * 2]; z += p[i * 2 + 1]; A += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; }
  A = Math.abs(A) / 2; if (A < 600) continue;
  const k = Math.floor(x / n / BG) * 100000 + Math.floor(z / n / BG); big.set(k, (big.get(k) || 0) + A);
}
const bigNear = (x, z) => { const gx = Math.floor(x / BG), gz = Math.floor(z / BG); let s = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) s += big.get((gx + a) * 100000 + gz + b) || 0; return s; };

function at(pts, d) { // the point d metres along a polyline (game metres), with its direction
  let L = 0;
  for (let k = 0; k < pts.length - 2; k += 2) {
    const ax = pts[k], az = pts[k + 1], bx = pts[k + 2], bz = pts[k + 3], s = Math.hypot(bx - ax, bz - az);
    if (L + s >= d || k === pts.length - 4) { const t = s ? Math.min(1, Math.max(0, (d - L) / s)) : 0; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / (s || 1), tz: (bz - az) / (s || 1) }; }
    L += s;
  }
  return { x: pts[0], z: pts[1], tx: 1, tz: 0 };
}
const TYPE_BUSY = [0, 5, 4, 3, 2, 1]; // by road type (1 the biggest streets .. 5 residential)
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
  const m = at(pts, L / 2), shops = Math.min(4, bigNear(m.x, m.z) / 6000);
  const busy = right || left ? Math.max(1, Math.min(9, Math.round(TYPE_BUSY[t] + shops * (right > 0 || left > 0 ? 1 : 0.3)))) : 0;
  if (right > 0 || left > 0) nWalk++; else if (right || left) nTrail++; else nNone++;
  return [right, left, busy];
}

const out = [];
for (const e of D.edges) {
  const [a, b, t, w, ow, , pts, mph] = e; if (t > 5) continue;
  const W = fit(t, w * ROAD_SCALE, ow, pts); // as wide as index.html draws them
  out.push([a, b, t, Math.round(W * 10) / 10, ow ? 1 : 0, mph || 0, pts.map(v => Math.round(v * 10)), walkOf(t, W, pts)]);
}
const body = `// generated by tools/traffic/build-roads.mjs from poway-data.js (OpenStreetMap contributors, ODbL). Don't edit by hand.\nvar ROADS = ${JSON.stringify({ e: out })};\n`;
writeFileSync(new URL('../../server/nakama/roads.js', import.meta.url), body);
console.log(`${out.length} edges, ${(body.length / 1024).toFixed(0)} KB; people walk along ${nWalk} (sidewalks) and ${nTrail} (trails), not ${nNone}`);
