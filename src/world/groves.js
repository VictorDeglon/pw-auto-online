// The old avocado and citrus groves between the houses: rows, not a scatter. The tree survey finds single crowns and misses
// them, so each block is traced from the aerial photo (USGS NAIP, public domain): its edge, which way its rows run, how far
// apart the rows and the trees in them stand, what grows there and how well it is kept. A tended block is whole; an old one
// has gaps, stumped trees, and some gone grey for want of water.
//   groveTrees()   -> [{ x, z, sp: 'avocado' | 'citrus', h (metres), v (the variant: 2 a dying avocado, -1 any), t (tint) }]
//   inGrove(x, z)  -> true inside a block (no wild scrub, no survey tree there)
const KEPT = 1, OLD = 0.72, POOR = 0.5;
// [edge (x, z pairs, metres), row direction (x, z), rows apart, trees apart, species, how kept]
export const GROVES = [
  // Zone 1, Poway High and Espola Road
  [[1431, -4146, 1449, -4148, 1476, -4141, 1509, -4129, 1509, -4092, 1480, -4083, 1449, -4079, 1445, -4042, 1432, -4042], [0.88, 0.47], 5.8, 5.2, 'avocado', OLD],
  [[1404, -3955, 1431, -3955, 1433, -3903, 1406, -3902], [1, 0.08], 5.4, 5.0, 'avocado', OLD],
  [[1704, -4014, 1722, -4014, 1771, -3924, 1771, -3914, 1707, -3914], [1, 0.04], 7.0, 5.4, 'avocado', POOR],
  [[1602, -3801, 1632, -3775, 1631, -3748, 1622, -3731, 1588, -3724, 1575, -3741, 1568, -3774, 1585, -3789], [0.79, 0.61], 5.9, 5.2, 'avocado', OLD],
  [[1590, -3677, 1668, -3680, 1668, -3641, 1590, -3641], [1, 0], 6.4, 5.6, 'avocado', POOR],
  [[1868, -3774, 1898, -3780, 1898, -3642, 1853, -3642, 1853, -3664, 1857, -3700, 1868, -3722], [0, 1], 6.2, 5.6, 'avocado', KEPT],
  [[1805, -3757, 1833, -3767, 1832, -3735, 1827, -3732, 1805, -3738], [0, 1], 6.2, 5.6, 'avocado', KEPT],
  [[1778, -3688, 1792, -3688, 1792, -3648, 1778, -3648], [1, 0], 5.6, 4.6, 'citrus', OLD],
  [[167, -4786, 199, -4786, 199, -4757, 167, -4757], [0, 1], 6.0, 5.4, 'citrus', KEPT],
  [[155, -4752, 173, -4752, 173, -4712, 155, -4712], [0, 1], 5.6, 5.0, 'citrus', OLD],
  [[182, -4676, 207, -4676, 207, -4651, 182, -4651], [0, 1], 5.2, 4.6, 'citrus', KEPT],
  [[100, -4634, 232, -4634, 212, -4612, 176, -4601, 100, -4601], [1, 0], 6.6, 5.0, 'avocado', OLD],
  [[142, -4692, 226, -4697, 226, -4682, 100, -4681], [1, 0], 6.4, 5.0, 'citrus', OLD],
  [[256, -3984, 299, -3984, 299, -3946, 264, -3932], [1, 0.05], 6.4, 5.4, 'avocado', POOR],
];
const pip = (x, z, p) => { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if (zi > z !== zj > z && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) c = !c; } return c; };
const BOX = GROVES.map(([p]) => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[2] = Math.max(b[2], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[3] = Math.max(b[3], p[i + 1]); } return b; });
export function inGrove(x, z) { for (let g = 0; g < GROVES.length; g++) { const b = BOX[g]; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && pip(x, z, GROVES[g][0])) return true; } return false; }
const hash = (a, b, c) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c + 1, 83492791); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function groveTrees() {
  const out = [];
  GROVES.forEach(([p, d, row, gap, sp, kept], g) => {
    const L = Math.hypot(d[0], d[1]), ux = d[0] / L, uz = d[1] / L, b = BOX[g], cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, R = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2, nr = Math.ceil(R / row), nt = Math.ceil(R / gap);
    for (let i = -nr; i <= nr; i++) { const bow = (hash(i, g, 1) - 0.5) * 0.5; // (a row never runs dead straight)
      for (let j = -nt; j <= nt; j++) { const u = j * gap + (i & 1 ? gap / 2 : 0) + (hash(i, j, 2 + g) - 0.5) * 0.7, v = i * row + bow + Math.sin(j * 0.35 + i) * 0.35 + (hash(i, j, 40 + g) - 0.5) * 0.4, x = cx + ux * u - uz * v, z = cz + uz * u + ux * v;
        if (!pip(x, z, p)) continue; const a = hash(i, j, 80 + g), s = hash(i, j, 120 + g), t = hash(i, j, 160 + g);
        if (a > kept + 0.2 * kept * (1 - kept) + (kept === KEPT ? -0.03 : 0.16)) continue; // gone: a gap in the row
        const dying = sp === 'avocado' && s > 0.55 + 0.45 * kept, stump = !dying && kept < 1 && t < 0.22; // (stumped: cut back hard, growing again as a low round bush)
        const h = sp === 'citrus' ? 2.6 + 1.3 * s : dying ? 3.6 + 2.2 * t : stump ? 2.2 + 0.9 * s : (kept === KEPT ? 5.4 : 4.2) + 2.2 * s, m = 0.9 + 0.2 * t;
        out.push({ x, z, sp, h, v: sp === 'avocado' ? (dying ? 2 : t < 0.5 ? 0 : 1) : -1, t: dying ? [1.22 * m, 1.02 * m, 0.72 * m] : kept < 1 ? [1.06 * m, 1.0 * m, 0.84 * m] : [0.96 * m, 1.0 * m, 0.88 * m] }); }
    }
  });
  return out;
}
