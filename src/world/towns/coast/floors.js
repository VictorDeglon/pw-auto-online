// Where the coast's places lay a floor of their own. The land's drawn surface has to pass below it there, and nothing may grow through it.
//   under(x, z, m) -> how far down to push the drawn ground at (x, z), metres (0: leave it); m: half the spacing of its posts, so the edge between two is clear as well
//   keep(x, z, r)  -> true: no grass, brush or trees within r of here
import { WALKLINE } from './walkline.js';
import { WALK, EAST } from './lajolla.js';
import { COMBER } from './mission.js';
import { DRIVE } from './drive.js';
const LINES = [ // [points, metres of floor on its left, on its right, how far down, bare strip beyond]   left: as WALKLINE's normal, toward the sea
  { P: WALKLINE, a: -6.4, b: 3.2, d: 0.35, bare: 5 }, { P: WALK, a: -1.4, b: 1.4, d: 0.3, bare: 0.5 }, { P: EAST, a: -1.5, b: 1.5, d: 0.3, bare: 0.5 },
].map(L => { const xs = L.P.map(p => p[0]), zs = L.P.map(p => p[1]); return { ...L, box: [Math.min(...xs) - 12, Math.min(...zs) - 12, Math.max(...xs) + 12, Math.max(...zs) + 12] }; });
const BOXES = [[COMBER.x - 48, COMBER.z - 126, COMBER.x + 48, COMBER.z + 126]]; // the ride's own yard: nothing grows among its posts
const off = (L, x, z) => { if (x < L.box[0] || z < L.box[1] || x > L.box[2] || z > L.box[3]) return null; let bd = 400, b = null; const P = L.P; for (let i = 0; i + 1 < P.length; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (z - P[i][1]) * dz) / l2)), u = x - P[i][0] - dx * t, v = z - P[i][1] - dz * t, d = u * u + v * v; if (d < bd) { bd = d; b = (-dz * u + dx * v) / Math.sqrt(l2); } } return b; };
export function under(x, z, m = 0) { for (const L of LINES) { const o = off(L, x, z); if (o !== null && o > L.a - m && o < L.b + m) return L.d; } return 0; }
export function keep(x, z, r = 0) { for (const L of LINES) { const o = off(L, x, z); if (o !== null && o > L.a - r - 0.2 && o < L.b + r + L.bare) return true; } for (const b of BOXES) if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) return true; return !!DRIVE.keep && DRIVE.keep(x, z, r); }
