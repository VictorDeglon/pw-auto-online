// The banks along the main roads: where a road was cut into a hill or carried over a dip, what was planted to hold the
// slope. By the houses it is ice plant and gazania in long drifts, put in with the tract; on the sunny faces nobody waters,
// sagebrush and buckwheat with a yucca or a prickly pear; on the shaded ones, taller green shrubs. Flat verges stay as they are.
//   bankPlants({ roads, zones, side(ri) -> [curb to the back of the walk, trail side], groundAt, homes(x, z) }) -> [{ x, z, sp, s, by: 'h' | 'w', t }]
//   s: metres high, or across where by is 'w'. The caller keeps them off roads, walls, yards and paving.
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)
const hash = (a, b, c) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c + 1, 83492791); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const drift = (s, k, len = 34) => { const i = Math.floor(s / len), f = s / len - i, e = f * f * (3 - 2 * f); return hash(i, k, 5) * (1 - e) + hash(i + 1, k, 5) * e; }; // smooth along the road: a planting runs on, then changes
const MIX = {
  mat: [['iceplant', 0.7, 'w', 1.7, 1.3], ['gazania', 0.2, 'w', 0.4, 0.3], ['shrub', 0.06, 'h', 0.7, 0.6], ['bottlebrush', 0.04, 'h', 1.2, 1]],
  sun: [['sage', 0.5, 'h', 0.6, 0.6], ['chamise', 0.18, 'h', 0.8, 0.7], ['bush', 0.24, 'h', 0.5, 0.5], ['yucca', 0.03, 'h', 0.8, 0.7], ['opuntia', 0.05, 'h', 0.7, 0.6]],
  shade: [['shrub', 0.34, 'h', 1, 0.9], ['bush', 0.26, 'h', 0.7, 0.6], ['chap', 0.2, 'h', 1.1, 1], ['iceplant', 0.2, 'w', 1.5, 1.2]] };
const KEEP = { mat: 0.86, sun: 0.52, shade: 0.5 };

export function bankPlants({ roads, zones, side, groundAt, homes, max = 9000 }) {
  const out = [], STEP = 1.9, OFF = [0.7, 2.2, 3.9, 5.8, 8, 10.6];
  for (let ri = 0; ri < roads.length; ri++) { const [, t, w, p] = roads[ri]; if (t !== 2 && t !== 3) continue; let along = 0; const [walk, trail] = side(ri);
    for (let k = 0; k + 3 < p.length; k += 2) { const ax = p[k], az = p[k + 1], L = hyp(p[k + 2] - ax, p[k + 3] - az); if (L < 0.5) continue; const tx = (p[k + 2] - ax) / L, tz = (p[k + 3] - az) / L;
      if (zones.some(b => Math.max(ax, p[k + 2]) > b[0] && Math.min(ax, p[k + 2]) < b[2] && Math.max(az, p[k + 3]) > b[1] && Math.min(az, p[k + 3]) < b[3])) for (let s = 0; s < L; s += STEP) for (const sg of [1, -1]) {
        const cx = ax + tx * s, cz = az + tz * s, nx = -tz * sg, nz = tx * sg, o0 = w / 2 + walk + (trail === sg ? 3.3 : 0), a = along + s, thin = 0.65 + 0.7 * drift(a + 9, ri * 2 + 77, 9), mats = drift(a, ri * 2 + (sg > 0 ? 1 : 0)) < 0.62; let road = null;
        for (let j = 0; j < OFF.length; j++) { const r = q => hash(Math.floor(cx * 10), Math.floor(cz * 10), q * 7 + j * 2 + (sg > 0 ? 1 : 0)), o = o0 + OFF[j] + (r(1) - 0.5) * 1.3, l = (r(2) - 0.5) * 1.6; if (r(3) > KEEP[mats ? 'mat' : 'sun'] * thin) continue; /* (none here whatever the slope: the heights are the slow part) */ const x = cx + nx * o + tx * l, z = cz + nz * o + tz * l; if (!zones.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3])) continue;
          const g1 = groundAt(x - nx * 1.4, z - nz * 1.4), g2 = groundAt(x + nx * 1.4, z + nz * 1.4), fall = (g2 - g1) / 2.8; if (Math.abs(fall) < 0.15 || Math.abs(fall) > 1.6 || Math.abs(g2 - (road ??= groundAt(cx, cz))) > 14) continue; // a slope, up or down from the road, and not a cliff
          const dn = fall > 0 ? -1 : 1, faceS = nz * dn * 0.8 - nx * dn * 0.6; // which way it faces: down the slope; south and west bake
          const kind = mats && homes(x, z) ? 'mat' : faceS > -0.15 ? 'sun' : 'shade'; if (r(3) > KEEP[kind] * thin) continue;
          let q = r(4), m = MIX[kind][0]; for (const e of MIX[kind]) { if ((q -= e[1]) < 0) { m = e; break; } } const v = 0.86 + r(6) * 0.2; out.push({ x, z, sp: m[0], by: m[2], s: m[3] + r(5) * m[4], t: m[0] === 'iceplant' ? [v, v * 1.02, v * 0.92] : [v, v, v * 0.95] }); if (out.length >= max) return out; } }
      along += L; } }
  return out;
}
