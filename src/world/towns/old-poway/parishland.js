// The land of the hillside parish north of Twin Peaks Road (parish.js), off the aerial photograph (USGS, public domain) and the map: only numbers, for those who lay the ground, the cars and the plants.
//   PAR { x, z, t, y }: the church's middle, its turn (its front looks south by south-east) and its floor's ground; HALL, WING the same for the old church and the offices
//   parishLand: the hill as it was graded for them, a level shelf under each and banks between, wide enough that the game's ground, a point every 12.8 m, stays out of the rooms (index.js: land)
//   PARISH_MINE PARISH_STAND (rules.js)     PARISH_APRONS (carparks.js)     PARISH_LAWN (worn.js)     PARISH_TREES (roadtrees.js)
export const PAR = { x: 56, z: -2292, t: 0.4423, y: 92.4 }, HALL = { x: 194.6, z: -2195.2, t: 0.3015, y: 89.9 }, WING = { x: 114, z: -2190, t: 0, y: 90.9 };
const max = Math.max, min = Math.min, hyp = Math.hypot;
// into a building's own metres, and out of them
export const into = (A, x, z) => { const a = x - A.x, b = z - A.z, c = Math.cos(A.t), s = Math.sin(A.t); return [a * c - b * s, a * s + b * c]; };
export const out = (A, u, v) => { const c = Math.cos(A.t), s = Math.sin(A.t); return [A.x + u * c + v * s, A.z - u * s + v * c]; };
const past = (u, v, a, b, c, d) => hyp(max(a - u, u - b, 0), max(c - v, v - d, 0));
// [whose metres, u0, u1, v0, v1, level, how far round it is level, up the bank, down the bank]
const SHELF = [[PAR, -21, 18.5, -29, 46, PAR.y, 10, 0.85, 0.6], [PAR, -13, 20, 46, 61, PAR.y - 0.1, 5, 0.8, 0.6], [WING, -30, 31, -14, 2, WING.y, 4, 0.7, 1.6], [HALL, -16.5, 12.6, -23, 8, HALL.y, 5, 0.7, 0.8], [HALL, -7, 5, 8, 20.6, HALL.y, 3.4, 0.7, 0.8]];
export const parishLand = { box: [0, -2352, 232, -2160],
  h(x, z, h) { for (const [A, a, b, c, d, y, m, up, dn] of SHELF) { const [u, v] = into(A, x, z), s = max(0, past(u, v, a, b, c, d) - m); h = min(y + s * up, max(y - s * dn, h)); } return h; },
  own(x, z) { let w = 0; for (const [A, a, b, c, d] of SHELF) { const [u, v] = into(A, x, z); w = max(w, 1 - max(0, min(1, (past(u, v, a, b, c, d) - 3) / 3))); } return w; } }; // (the street's own shelf must not climb into a room)
export const PARISH_MINE = [[57.8, -2284.8], [54.2, -2254.1], [84, -2267.5], [58, -2265.9], [71.8, -2272.1], [73.8, -2292.2], [55.6, -2315.7], [73.6, -2250.2], [197.1, -2189.5], [114.1, -2182.9], [64.5, -2190.3]];
const quad = (A, a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]].flatMap(([u, v]) => out(A, u, v));
export const PARISH_STAND = [quad(PAR, -21.6, 19, -29.4, 62), quad(HALL, -16.6, 14.6, -20.6, 21), quad(HALL, -0.7, 5.4, 20.8, 34), [86, -2212, 146, -2189, 146, -2172.4, 88, -2172.4, 82.4, -2184, 82.4, -2202], [51, -2200, 76, -2200, 76, -2184, 51, -2184]];
// the fire lane round the church's west side and its plaza, the way over to the hall: asphalt nobody parks on
const strip = (p, w) => { const n = p.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / l * w / 2, z = (b[0] - a[0]) / l * w / 2; L.push(p[i][0] + x, p[i][1] + z); R.unshift(p[i][0] - x, p[i][1] - z); } const r = []; for (let i = 0; i < R.length; i += 2) r.push(R[i], R[i + 1]); return [...L, ...r]; };
export const LANE = [[24.4, -2303], [25.6, -2290], [28, -2274], [31.4, -2258], [36, -2243.6], [43.4, -2232.4], [53.4, -2224.8], [66, -2220.8], [79, -2220.4], [90, -2224.4], [97.6, -2233], [100.8, -2243], [103.4, -2254.6]];
export const PROMENADE = [[93, -2216.4], [106, -2208.4], [122, -2200.6], [140, -2193.6], [158, -2188.4], [174.6, -2186.4]];
export const PARISH_APRONS = [Object.assign(strip(LANE, 5.6), { rim: 0.4 })]; // (rim: a lane is as wide as it's drawn, without the four metres paved round a car park)
export const PARISH_LAWN = [[2.6, ...out(PAR, -15.6, 3.6), ...out(PAR, -15.6, 12)], [2.6, ...out(PAR, 13, 3.6), ...out(PAR, 13, 12)], [2.2, 71.6, -2174.4, 57, -2174.6]];
// [kind, x, z, half its width, 1: whatever the game would clear away there]
const at = (k, A, u, v, r) => { const [x, z] = out(A, u, v); return [k, +x.toFixed(1), +z.toFixed(1), r, 1]; };
export const PARISH_TREES = [at('oldpepper', PAR, 13.2, 7.8, 4.4), at('schinus', PAR, -16, 7.8, 3.4), at('crape', PAR, -8.2, 48.4, 1.7), at('crape', PAR, 5.4, 48.4, 1.7), at('oak', PAR, -18, 52, 3.8), at('schinus', PAR, 24, 40, 3), at('schinus', PAR, 24.4, 30, 3), at('fernpine', PAR, 24, 20, 2.6), at('oak', PAR, 24.6, -6, 3.6), at('oak', PAR, 22, -22, 4),
  at('fernpine', PAR, -25, 36, 2.4), at('fernpine', PAR, -25, 26, 2.4), at('schinus', PAR, -8, -34.6, 3.2), at('oak', PAR, 6, -36, 4),
  ['crape', 79.6, -2243.4, 1.6, 1], ['crape', 72.8, -2240, 1.6, 1], ['oldpepper', 45, -2248, 3.8, 1], ['oak', 112, -2244, 5.4, 1], ['oak', 125, -2232, 6.4, 1], ['oak', 138, -2240, 5.6, 1], ['oak', 150, -2222, 6, 1], ['oak', 161, -2210, 5.6, 1], ['oak', 118, -2220, 4.6, 1], ['oak', 136, -2215, 5, 1], ['oak', 163, -2196, 4.2, 1],
  ['oldpepper', 182, -2167, 3.8, 1], ['camphor', 184, -2168.4, 3.2, 1], ['schinus', 221, -2167, 3, 1], ['oak', 168, -2151, 5, 1], ['oak', 172.4, -2140, 4.2, 1], ['oak', 217, -2139, 4.6, 1], ['pistache', 188.4, -2131.6, 2.4, 1], ['pistache', 188.4, -2122.8, 2.4, 1], ['pistache', 188.4, -2112.6, 2.2, 1], ['pistache', 188.4, -2104, 2.6, 1], ['pistache', 188.4, -2095.6, 2.2, 1], ['pistache', 188.4, -2086.8, 2.2, 1],
  ['camphor', 188.6, -2068, 3, 1], ['camphor', 206, -2068, 3, 1], ['camphor', 220.4, -2068.4, 3.4, 1], ['pistache', 205.4, -2086.6, 2.2, 1], ['pistache', 205.4, -2108.6, 2.2, 1], ['fernpine', 60, -2169.6, 2.4, 1], ['fernpine', 82, -2169.4, 2.4, 1], ['fernpine', 98, -2165.2, 2.6, 1], ['fernpine', 112, -2165.5, 2.6, 1], ['fernpine', 127, -2165.3, 2.6, 1], ['fernpine', 142, -2165.4, 2.6, 1]];
