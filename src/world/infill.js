// The ground between the towns: what the outlines on it are, and the drives, walks, parking, parks, ponds and schools round them, for the north and south edges of the core where poway-data.js has none
// (data/infill.json, made by tools/world/infill.mjs from OpenStreetMap; the outlines themselves: data/corefill.json, tools/world/footprints.py).
//   addInfill(D, J)      after the outlines are on the end of D.buildings: gives those J knows their kind, and puts J's areas on the end of D.areas -> how many it knew
//   infillRoads(R, J)   before applyLanes (src/world/lanes.js): J's private drives, service roads and walks go with the streets data/roads.json adds -> R
//   infillClass(C, D)    data/bclass.json grown to as many as D.buildings has, with what addInfill learnt ('.': nothing known) -> C
//   inNorth(x, z)        the north edge: Rancho Bernardo's, whoever's box it falls in
import { standsIn } from './stands.js';
export const EDGES = { north: [-5969, -8391, 1300, -6641], south: [-5969, 2800, 7461, 3275] };
export const inNorth = (x, z) => { const b = EDGES.north; return x > b[0] && x < b[2] && z > b[1] && z < b[3]; };
export const inEdges = (x, z) => { const b = EDGES.south; return inNorth(x, z) || (x > b[0] && x < b[2] && z > b[1] && z < b[3]); };
const pip = (x, z, f) => { let c = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > z) !== (f[j + 1] > z) && x < (f[j] - f[i]) * (z - f[i + 1]) / (f[j + 1] - f[i + 1]) + f[i]) c = !c; return c; };
const open = f => { const o = new Array(f.length); for (let i = 0; i < f.length; i++) o[i] = f[i] + (i > 1 ? o[i - 2] : 0); for (let i = 0; i < o.length; i++) o[i] /= 10; return o; };
// for the tools: the outlines (F: data/corefill.json) and all this at once, as index.html has them
export function fillCore(D, F, J) { if (F) for (const b of F.b) D.buildings.push([b[0], 0, b.slice(1), 1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0]); return addInfill(D, J); }
const known = new Map(); // index in D.buildings -> [class, levels]
export function addInfill(D, J) {
  if (!J || J.v !== 1 || D.infill) return 0; D.infill = true; for (const [k, f] of J.areas) D.areas.push([k, open(f)]);
  const C = 40, G = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C); for (const w of J.what) { const k = key(w[0] / 10, w[1] / 10); let l = G.get(k); if (!l) G.set(k, l = []); l.push(w); }
  for (let i = D.buildings.length - 1; i >= 0; i--) { const b = D.buildings[i], f = b[2]; if (!inEdges(f[0], f[1])) continue; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < f.length; k += 2) { x0 = Math.min(x0, f[k]); x1 = Math.max(x1, f[k]); z0 = Math.min(z0, f[k + 1]); z1 = Math.max(z1, f[k + 1]); }
    for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C) && !known.has(i); a++) for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) { const w = (G.get(a * 100003 + c) || []).find(w => pip(w[0] / 10, w[1] / 10, f)); if (w) { b[1] = w[2]; if (w[2]) b[3] = 0; known.set(i, [w[3], w[4]]); break; } } }
  return known.size;
}
// a street that has no point where a drive runs into it gets one (junctions are found by the points they share)
export function infillRoads(R, J) {
  if (!R || !J || J.v !== 1 || !J.roads || R.infill) return R; R.infill = true; const A = R.add, n0 = A.roads.length, one = R.recs.push({ f: [''], b: [''], 1: 1 }) - 1, two = R.recs.push({ f: [''], b: [''] }) - 1;
  for (const [t, w, f] of J.roads) { A.roads.push([-1, t, w / 10, open(f), 0]); A.rr.push(t > 5 ? -1 : (w < 55 ? one : two) << 1); }
  const C = 40, G = new Map(); A.roads.forEach((r, i) => { if (r[1] > 5) return; const p = r[3], s = new Set(); for (let k = 0; k + 3 < p.length; k += 2) for (let a = Math.floor((Math.min(p[k], p[k + 2]) - 1) / C); a <= Math.floor((Math.max(p[k], p[k + 2]) + 1) / C); a++) for (let b = Math.floor((Math.min(p[k + 1], p[k + 3]) - 1) / C); b <= Math.floor((Math.max(p[k + 1], p[k + 3]) + 1) / C); b++) s.add(a * 100003 + b); for (const k of s) { let l = G.get(k); if (!l) G.set(k, l = []); l.push(i); } });
  for (let i = n0; i < A.roads.length; i++) { const p = A.roads[i][3]; if (A.roads[i][1] > 5) continue; for (const e of [0, p.length - 2]) { const x = p[e], z = p[e + 1]; for (const j of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) { if (j === i) continue; const o = A.roads[j][3]; let hit = -1, bd = 0.9; for (let k = 0; k + 3 < o.length; k += 2) { const ax = o[k], az = o[k + 1], dx = o[k + 2] - ax, dz = o[k + 3] - az, u = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); if (Math.hypot(ax - x, az - z) < 0.6 || Math.hypot(ax + dx - x, az + dz - z) < 0.6) { hit = -1; break; } const d = Math.hypot(ax + dx * u - x, az + dz * u - z); if (u > 0 && u < 1 && d < bd) { bd = d; hit = k + 2; } } if (hit > 0) o.splice(hit, 0, x, z); } } }
  return R;
}
// what stands where the map says nothing of the building (stands.js), as a capital: it only counts where the shape would have been taken for a home (bldgen.js planBuilding); S: five shops or more under one roof, a row of them and not one big store
const HERE = { church: 'K', classroom: 'E', lobby: 'N', bank: 'B', counter: 'L', market: 'R', retail: 'R', works: 'I', fitness: 'R', studio: 'R', office: 'O', clinic: 'R' }; for (const t of ['pizza', 'burger', 'mexican', 'wings', 'sandwich', 'sweets', 'indian', 'asian', 'cafe']) HERE[t] = 'D';
// the trade there's most of in an outline; big: in a big store only what would be one
export function mainStand(f, big) { const all = standsIn(f), solo = all.length && all.every(p => p.trade === all[0].trade) && /^(hall|church|works)$/.test(all[0].trade), L = all.filter(p => !big || solo || /^(market|retail|fitness)$/.test(p.trade)), n = {}; /* (a counter inside a big store doesn't make the store) */ for (const p of L) n[p.trade] = (n[p.trade] || 0) + 1; return big && n.market ? 'market' : Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null; }
export function infillClass(C, D) { if (!C || !C.cls || C.cls.length > D.buildings.length) return C; C.here = D.buildings.map(b => b[2].length > 5 ? mainStand(b[2]) : null); const n = C.cls.length, m = D.buildings.length - n; if (m) { C.cls += '.'.repeat(m); if (C.lev) C.lev += '0'.repeat(m); if (C.roof) C.roof += '.'.repeat(m); } const cls = [...C.cls], lev = C.lev ? [...C.lev] : null; for (const [i, [c, l]] of known) if (i >= n) { cls[i] = c; if (lev) lev[i] = l.toString(36); } for (let i = 0; i < cls.length; i++) if (D.buildings[i] && D.buildings[i][1] === 2 && /[.rm]/.test(cls[i]) && standsIn(D.buildings[i][2]).length > 4) cls[i] = 'S'; else if (cls[i] === '.' && D.buildings[i]) for (const p of standsIn(D.buildings[i][2])) if (HERE[p.trade]) { cls[i] = HERE[p.trade]; break; } C.cls = cls.join(''); if (lev) C.lev = lev.join(''); return C; }
