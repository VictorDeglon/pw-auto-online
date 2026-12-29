// The airport's ground: the airfield is one plane from fence to fence, each terminal's floor and forecourt level (site.js PADS), and the land round them runs up or down to meet them. The coast's hook-up (../coast/hookup.js) asks,
// where the game makes and stands on its ground (src/world/outer.js). Heights over the sea, metres. No imports but site.js: it is there before anything is drawn.
//   fieldLand(x, z, h) -> h        the natural ground, h as it was         fieldPost(x, z, half) -> h or null     the drawn ground's points: well under our paving, however far apart they are
//   fieldStand(x, z, m) -> h or null   what feet, wheels and hulls stand on: the paving itself      fieldIn(x0, z0, T)   is any of this tile ours?     plane(x, z)   the airfield's own height
import { PADS } from './site.js';
export const plane = (x, z) => 5.1 - 2.5e-4 * (x + 14600) + 5e-4 * (z - 25100);
export const RIM = 4.8, DROP = 2.4, UNDER = 0.8, LAND = 0.6;       // the paving's edge is a bank, one down in two out, until it is in the ground: how wide, how deep; how far under the paving the ground lies, and the land next to it
const EASE = 42, C = 24;                                            // the land comes to it over so many metres; a look a cell, kept
const L = PADS.map(([p, y]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return { p, y, a, b, c, d, far: new Map() }; });
const BOX = [Math.min(...L.map(q => q.a)) - EASE - 24, Math.min(...L.map(q => q.b)) - EASE - 24, Math.max(...L.map(q => q.c)) + EASE + 24, Math.max(...L.map(q => q.d)) + EASE + 24];
const near = (x, z) => x > BOX[0] && z > BOX[1] && x < BOX[2] && z < BOX[3];
function exact(p, x, z) { let n = false, m = 1e18; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], bx = p[i], bz = p[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), dx = ax + ux * t - x, dz = az + uz * t - z, d = dx * dx + dz * dz; if (d < m) m = d; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) n = !n; } return n ? -Math.sqrt(m) : Math.sqrt(m); }
// metres outside a pad, under 0 inside it
export function off(k, x, z) { const q = L[k], R = EASE + 26; if (x < q.a - R || z < q.b - R || x > q.c + R || z > q.d + R) return 1e3; const i = Math.floor(x / C), j = Math.floor(z / C), key = i * 65536 + j; let f = q.far.get(key); if (f === undefined) { const s = exact(q.p, (i + 0.5) * C, (j + 0.5) * C); q.far.set(key, f = s < -C * 0.71 || s > R + C * 0.71 ? s : 0); } return f || exact(q.p, x, z); } // (deep inside or far off: the side is all that counts)
const level = (k, x, z) => L[k].y ?? plane(x, z), smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const at = (x, z) => { let b = -1, s = 1e3; for (let k = L.length - 1; k >= 0; k--) { const d = off(k, x, z); if (d <= 0) return { k, s: d }; if (d < s) { s = d; b = k; } } return { k: b, s }; }; // (a terminal's own floor before the field)
export function fieldLand(x, z, h) { if (!near(x, z)) return h; const { k, s } = at(x, z); if (s >= EASE + 2) return h; let y = 0, w = 0; for (let i = 0; i < L.length; i++) { const d = i === k ? s : off(i, x, z), v = 1 / (0.5 + Math.max(0, d)) ** 2; if (d < EASE + 2) { y += level(i, x, z) * v; w += v; } } y = s <= 0 ? level(k, x, z) : y / w; return h + (y - LAND - h) * (1 - smooth((s - RIM) / (EASE - RIM))); }
export function fieldPost(x, z, half = 4) { if (!near(x, z)) return null; const { k, s } = at(x, z); return s < half * 1.42 + 0.7 ? level(k, x, z) - UNDER : null; }
export function fieldStand(x, z, m) { if (!near(x, z)) return null; const { k, s } = at(x, z); return s <= 0 ? level(k, x, z) : L[k].y === null && s < RIM ? Math.max(m, level(k, x, z) - DROP * s / RIM) : null; }
export const fieldIn = (x0, z0, T) => x0 < BOX[2] && z0 < BOX[3] && x0 + T > BOX[0] && z0 + T > BOX[1];
export const onField = (x, z, m = 0) => { if (!near(x, z)) return false; const { s } = at(x, z); return s < m; };
