// The ground between the towns: what the outlines on it are, and the parking, parks, ponds and schools round them, for the north and south edges of the core where poway-data.js has none
// (data/infill.json, made by tools/world/infill.mjs from OpenStreetMap; the outlines themselves: data/corefill.json, tools/world/footprints.py).
//   addInfill(D, J)      after the outlines are on the end of D.buildings: gives those J knows their kind, and puts J's areas on the end of D.areas -> how many it knew
//   infillClass(C, D)    data/bclass.json grown to as many as D.buildings has, with what addInfill learnt ('.': nothing known) -> C
//   inNorth(x, z)        the north edge: Rancho Bernardo's, whoever's box it falls in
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
export function infillClass(C, D) { if (!C || !C.cls || C.cls.length > D.buildings.length) return C; const n = C.cls.length, m = D.buildings.length - n; if (m) { C.cls += '.'.repeat(m); if (C.lev) C.lev += '0'.repeat(m); if (C.roof) C.roof += '.'.repeat(m); } const cls = [...C.cls], lev = C.lev ? [...C.lev] : null; for (const [i, [c, l]] of known) if (i >= n) { cls[i] = c; if (lev) lev[i] = l.toString(36); } C.cls = cls.join(''); if (lev) C.lev = lev.join(''); return C; }
