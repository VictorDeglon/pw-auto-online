// Where the coast's places lay a floor of their own. The land's drawn surface has to pass below it there, and nothing may grow through it.
//   under(x, z, m) -> how far down to push the drawn ground at (x, z), metres (0: leave it); m: half the spacing of its posts, so the edge between two is clear as well
//   ours(name, p)  -> true: this mapped street or path (p: x, z, x, z ...) is one we lay ourselves, so it is not paved twice: most of it lies on a floor of ours
//   keep(x, z, r)  -> true: no grass, brush or trees within r of here
import { WALKLINE } from './walkline.js';
import { WALK, EAST } from './lajolla.js';
import { COMBER } from './mission.js';
import { DRIVE, WALL } from './drive.js';
import { coronetFloor, coronetYard } from './coronet.js';
import { OCEANSIDE, SCRIPPS } from './piers.js';
import { OB, CRYSTAL, IMPERIAL } from './piers2.js';
const LINES = [ // [points, metres of floor on its left, on its right, how far down, bare strip beyond]   left: as WALKLINE's normal, toward the sea
  { P: WALKLINE, a: -6.4, b: 3.2, d: 0.35, bare: 5 }, { P: WALK, a: -1.4, b: 1.4, d: 0.3, bare: 0.5 }, { P: EAST, a: -1.5, b: 1.5, d: 0.3, bare: 0.5 },
].map(L => { const xs = L.P.map(p => p[0]), zs = L.P.map(p => p[1]); return { ...L, box: [Math.min(...xs) - 12, Math.min(...zs) - 12, Math.max(...xs) + 12, Math.max(...zs) + 12] }; });
const BOXES = [[COMBER.x - 48, COMBER.z - 126, COMBER.x + 48, COMBER.z + 126]]; // the ride's own yard: nothing grows among its posts
const off = (L, x, z) => { if (x < L.box[0] || z < L.box[1] || x > L.box[2] || z > L.box[3]) return null; let bd = 400, b = null; const P = L.P; for (let i = 0; i + 1 < P.length; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (z - P[i][1]) * dz) / l2)), u = x - P[i][0] - dx * t, v = z - P[i][1] - dz * t, d = u * u + v * v; if (d < bd) { bd = d; b = (-dz * u + dx * v) / Math.sqrt(l2); } } return b; };
export function under(x, z, m = 0) { for (const L of LINES) { const o = off(L, x, z); if (o !== null && o > L.a - m && o < L.b + m) return L.d; } return coronetFloor(x, z, m) ? 0.3 : 0; }
export function keep(x, z, r = 0) { for (const L of LINES) { const o = off(L, x, z); if (o !== null && o > L.a - r - 0.2 && o < L.b + r + L.bare) return true; } for (const b of BOXES) if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) return true; return coronetFloor(x, z, r) || (!!DRIVE.keep && DRIVE.keep(x, z, r)); }
const st = (P, x, z) => { const l = Math.hypot(P.ux, P.uz), a = x - P.ox, b = z - P.oz; return [(a * P.ux + b * P.uz) / l, (-a * P.uz + b * P.ux) / l]; }, DECKS = [[OCEANSIDE, 0, 640, 8], [SCRIPPS, -14, 360, 6], [OB, -50, 620, 9], [CRYSTAL, -24, 280, 9], [IMPERIAL, -24, 500, 9]];
const laid = (x, z) => { for (const L of LINES) { const o = off(L, x, z); if (o !== null && o > L.a - 1.6 && o < L.b + 1.6) return true; } for (const [P, a, b, w] of DECKS) { const [s, t] = st(P, x, z); if (s > a && s < b && Math.abs(t) < w) return true; } return false; };
export function ours(name, p) { let n = 0, m = 0, ride = 0, bank = 0, yard = 0; for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), k = Math.max(1, Math.ceil(l / 2)); for (let j = 0; j < k; j++) { const x = p[i] + (p[i + 2] - p[i]) * (j + 0.5) / k, z = p[i + 1] + (p[i + 3] - p[i + 1]) * (j + 0.5) / k, w = l / k; n += w; if (laid(x, z)) m += w; if (coronetYard(x, z)) yard += w; if (Math.abs(x - COMBER.x) < 40 && Math.abs(z - COMBER.z) < 118) ride += w; const [s, t] = st(DRIVE, x, z); if (s > WALL[0] && s < WALL[1] && t < -7.6 && t > -34) bank += w; } } return m > n * 0.55 || (!name && (ride > 12 || bank > 8 || yard > n * 0.6 || yard > 14)); }
