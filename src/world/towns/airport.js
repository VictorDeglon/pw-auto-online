// San Diego International: the airfield, both terminals with every gate, the roads' decks and curbs, what stands round them. docs/airport.md has the map, what was measured, what was guessed, and the sources.
// Made from data/towns/airport/*.json and airport/site.js (tools/world/airport/*.py). Its ground is airport/field.js, asked by the coast's hook-up.
import { TAKE, CUT, GRADES, OPEN, BARE } from './airport/site.js'; import { onField } from './airport/field.js';
import { PLACES } from './airport/places.js';
const boxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
const pip = (x, z, p) => { let n = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) n = !n; return n; };
const area = L => { const Q = L.map(p => [boxOf(p), p]); return (x, z) => { for (const [b, p] of Q) if (x > b[0] && z > b[1] && x < b[2] && z < b[3] && pip(x, z, p)) return true; return false; }; };
const taken = area(TAKE), cut = area(CUT), open = area(OPEN), near = (x, z) => x > -16400 && x < -12900 && z > 24300 && z < 25700;
const GR = new Map(GRADES.map(g => [Math.round(g[0]) + ',' + Math.round(g[1]), []])); for (const g of GRADES) GR.get(Math.round(g[0]) + ',' + Math.round(g[1])).push(g);
// a road by its two ends (the map's points and ours are rounded apart: within a metre and a half)
function grade(p) { const n = p.length; if (!near(p[0], p[1])) return null; for (const [x, z, X, Z] of [[p[0], p[1], p[n - 2], p[n - 1]], [p[n - 2], p[n - 1], p[0], p[1]]]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const g of GR.get((Math.round(x) + i) + ',' + (Math.round(z) + j)) || []) if (Math.abs(g[2] - X) < 1.5 && Math.abs(g[3] - Z) < 1.5 && Math.abs(g[0] - x) < 1.5 && Math.abs(g[1] - z) < 1.5) return x === p[0] && z === p[1] ? g[4] : [...g[4]].reverse(); return null; }
// roads and paths of the map in the airfield and on our forecourts are ours to lay: what is left of p outside them
function cutRoad(name, p) { if (![0, p.length - 2].some(i => near(p[i], p[i + 1]))) return [p]; if (GRADES.length && grade(p)) return [p]; const L = []; let c = [];
  const end = () => { if (c.length >= 4) L.push(c); c = []; }; let any = false;
  for (let i = 0; i + 3 < p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 2)); for (let k = i ? 1 : 0; k <= n; k++) { const x = p[i] + (p[i + 2] - p[i]) * k / n, z = p[i + 1] + (p[i + 3] - p[i + 1]) * k / n; if (cut(x, z)) { any = true; end(); } else if (k === 0 || k === n || !c.length || cut(p[i] + (p[i + 2] - p[i]) * (k + 1) / n, p[i + 1] + (p[i + 3] - p[i + 1]) * (k + 1) / n)) c.push(x, z); } }
  end(); return any ? L : [p]; }
export default { id: 'airport', boxes: [[-16240, 24400, -12990, 25600]], skip: (flat, cx, cz) => taken(cx, cz), cutRoad, clear: BARE, openAt: (x, z) => near(x, z) && open(x, z), onFloor: (x, z, m) => onField(x, z, m), grade, places: PLACES };
