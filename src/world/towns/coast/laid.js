// Ground the coast's big places lay for themselves, each an outline in the world and the height of its floor over the sea: courts, terraces, aprons, platforms.
// floors.js asks here what to keep clear of plants and mapped paths; the land itself is cut away or filled to just below the floor.
import { inPoly } from './parts.js';
import { CORALINA } from './resort.js'; import { QUAYLAID, quayWater, WATERBOX } from './quayline.js'; import { walkAtSouth, laidSouth, southWater, SOUTHBOX } from './southline.js';
const all = [...CORALINA.laid, ...QUAYLAID].map(q => { const x = q.poly.map(p => p[0]), z = q.poly.map(p => p[1]); return { ...q, b: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)] }; });
const at = (x, z, m) => { for (const q of all) if (x > q.b[0] - m && x < q.b[2] + m && z > q.b[1] - m && z < q.b[3] + m && inPoly(x, z, q.poly, m)) return q; return null; };
export const laidAt = (x, z, m = 0) => !!at(x, z, m) || walkAtSouth(x, z, m) || laidSouth(x, z, m);
export const laidBoxes = [...all.map(q => q.b), WATERBOX, SOUTHBOX];
export const laidOurs = (x, z) => { const q = at(x, z, 0); return !!q && !q.road || quayWater(x, z) || walkAtSouth(x, z) || laidSouth(x, z) || southWater(x, z); }; // (road: the mapped streets that cross it stay)
export const laidLand = (x, z, y) => { const q = at(x, z, 1.2); if (!q || q.y === undefined) return y; const Y = typeof q.y === 'function' ? q.y(x, z) : q.y; return q.fill ? Y - 0.32 : Math.min(y, Y - 0.32); };
