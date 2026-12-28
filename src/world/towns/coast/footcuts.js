// The stretches of mapped footpaths that would hang over a cliff's edge once graded (footline.js, made by tools/world/footcuts.mjs): the coast leaves them out (floors.js cut), the aerial photograph shows them all the same.
//   hangs(name, x, z)      hangsIn(name, box) is there any in it      bare(true): as if there were none (the tool itself)
import { HANGS } from './footline.js';
const R = 4.6, G = 8, by = new Map(), key = (i, j) => i * 65536 + j; let off = false;
for (const n in HANGS) { const c = new Map(), P = HANGS[n]; for (let q = 0; q < P.length; q += 2) { const k = key(Math.floor(P[q] / G), Math.floor(P[q + 1] / G)); if (!c.has(k)) c.set(k, []); c.get(k).push(P[q], P[q + 1]); } by.set(n, c); }
export const bare = v => { off = v; };
export function hangs(name, x, z) { const c = off ? null : by.get(name || ''); if (!c) return false; const i = Math.floor(x / G), j = Math.floor(z / G); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const L = c.get(key(i + a, j + b)); if (L) for (let q = 0; q < L.length; q += 2) if ((L[q] - x) ** 2 + (L[q + 1] - z) ** 2 < R * R) return true; } return false; }
export function hangsIn(name, b) { const P = off ? null : HANGS[name || '']; if (!P) return false; for (let q = 0; q < P.length; q += 2) if (P[q] > b[0] - R && P[q] < b[2] + R && P[q + 1] > b[1] - R && P[q + 1] < b[3] + R) return true; return false; }
