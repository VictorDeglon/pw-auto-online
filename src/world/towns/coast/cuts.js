// A tile's streets where the coast has cut some of them (a walk ends at a pier's head, a path over the sea is left out): the stored road heights (src/world/grades.js) are kept by a street's place in the tile's list,
// so each piece has to find the street it came from and take its own part of that one's heights, bridges and walls.
//   place(p, q) -> [a, b]       where the piece q lies along the street p, as fractions of its length
//                               and whether the street lies on ground we have levelled: then its stored heights are not used
//   cutGrades(read, lens, from, raw)      read(lens) -> { given, levels } or null: readGrades for the streets as the map has them; lens: the lengths of the streets as they are now, the tile's own first;
//                               from: for each of its own [the map's street, a, b]; raw: the lengths of the map's streets, straight from point to point
import { onForecourt } from './quayline.js'; import { onMoleWay } from './southline.js';
const STEP = 3;
export const lengthOf = p => { let L = 0; for (let k = 0; k + 3 < p.length; k += 2) L += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return L; };
export function place(p, q) { const L = lengthOf(p) || 1, at = (x, z) => { let b = 1e9, w = 0, s = 0; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz), t = l ? Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / (l * l))) : 0, d = Math.hypot(p[k] + dx * t - x, p[k + 1] + dz * t - z); if (d < b - 1e-6) { b = d; w = s + l * t; } s += l; } return w / L; }, a = at(q[0], q[1]), b = at(q[q.length - 2], q[q.length - 1]); return [a, a <= b ? b : 1, onForecourt(p) || onMoleWay(p)]; } // (a ring closes where it began)
export function cutGrades(read, lens, from, raw) {
  const own = from.length, L = raw.slice(); from.forEach(([i, a, b], k) => { if (a === 0 && b === 1) L[i] = lens[k]; }); const G = read([...L, ...lens.slice(own)]); if (!G) return null;
  const given = [], levels = {}, off = own - raw.length;
  from.forEach(([i, a, b, own], k) => { if (own) { given[k] = null; return; } /* (a way over the quay: quayline.js) */ const P = G.given[i], V = G.levels[i], whole = a === 0 && b === 1; if (whole) { given[k] = P; if (V) levels[k] = V; return; }
    if (!P) given[k] = null; else { const K = Math.max(1, Math.round(lens[k] / STEP)), n = P.length - 1, O = given[k] = new Float32Array(K + 1); for (let q = 0; q <= K; q++) { const x = (a + (b - a) * q / K) * n, j = Math.min(n - 1, Math.floor(x)); O[q] = P[j] + (P[j + 1] - P[j]) * (x - j); } }
    if (V) { const s = lens[k] / ((b - a) * L[i] || 1), l = V.map(([u, v, ...r]) => [Math.max(0, (u - a * L[i]) * s), Math.min(lens[k], (v - a * L[i]) * s), ...r]).filter(q => q[1] - q[0] > 0.5); if (l.length) levels[k] = l; } });
  for (let k = own; k < lens.length; k++) { given[k] = G.given[k - off]; if (G.levels[k - off]) levels[k] = G.levels[k - off]; } return { given, levels }; }
