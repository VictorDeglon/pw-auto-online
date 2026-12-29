// What grows in the raised medians of the town's divided roads: decomposed granite or bark between the curbs, drifts of low
// planting that need little water, taller shrubs in the middle, and a row of trees where the median is wide enough for them; where
// it is wider still (tools/world/islands.mjs) bigger trees in a loose double row, something flowering between them, sages and toyon
// waist high down the middle and a few boulders set into the ground.
// Nothing tall near a median's end or a turn lane's mouth: drivers have to see across it.
//   medianGround(m) -> { bark, tint: [r, g, b] }                   the ground of one piece (index.html paveMedian)
//   medianPlants(medians, most, tree) -> { low: [{ x, z, sp, s, by, t, med }], trees: [[species, x, z, 0, null, true]] }   low: metres high ('h') or across ('w')
const hash = (a, b, c) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c + 1, 83492791); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const CELL = 900; // a stretch about this long was planted in one go and looks it
const LOW = [ // [species, share, sized by, from, spread]: planted in drifts, a few metres of one kind and then the next, with strays of the others
  [['gazania', 0.3, 'w', 0.55, 0.35], ['sage', 0.28, 'h', 0.5, 0.4], ['iceplant', 0.24, 'w', 1.4, 0.8], ['bush', 0.18, 'h', 0.45, 0.45]],
  [['iceplant', 0.46, 'w', 1.5, 0.9], ['shrub', 0.28, 'h', 0.6, 0.45], ['gazania', 0.16, 'w', 0.55, 0.3], ['yucca', 0.1, 'h', 0.7, 0.5]],
  [['shrub', 0.36, 'h', 0.6, 0.5], ['bush', 0.26, 'h', 0.5, 0.45], ['iceplant', 0.24, 'w', 1.4, 0.7], ['yucca', 0.14, 'h', 0.7, 0.6]],
  [['sage', 0.4, 'h', 0.55, 0.45], ['yucca', 0.14, 'h', 0.7, 0.6], ['gazania', 0.22, 'w', 0.55, 0.35], ['chamise', 0.24, 'h', 0.6, 0.4]],
  [['sage', 0.34, 'h', 0.5, 0.5], ['opuntia', 0.1, 'h', 0.7, 0.5], ['chamise', 0.26, 'h', 0.6, 0.45], ['iceplant', 0.3, 'w', 1.3, 0.8]] ];
const TREES = ['jacaranda', 'pepper', 'eucalyptus', 'olive', 'jacaranda', 'oak'];
const ACCENT = { jacaranda: 'olive', pepper: 'crape', eucalyptus: 'crape', olive: 'palm_queen', oak: 'crape' }; // what stands between the big ones
const planted = m => m.town && m.t !== 0 && m.usual >= 1.9;
const mid = (m, k) => [(m.L[k * 2] + m.R[k * 2]) / 2, (m.L[k * 2 + 1] + m.R[k * 2 + 1]) / 2];
const styleOf = m => { const [x, z] = mid(m, m.gap.length >> 1), a = Math.floor(x / CELL), b = Math.floor(z / CELL); return { bark: hash(a, b, 1) < 0.45, mix: LOW[Math.floor(hash(a, b, 2) * LOW.length)], tree: TREES[Math.floor(hash(a, b, 3) * TREES.length)], v: hash(a, b, 4) }; };

export function medianGround(m) { const s = styleOf(m), k = 0.92 + s.v * 0.12; return { bark: s.bark, tint: s.bark ? [0.56 * k, 0.43 * k, 0.34 * k] : [0.98 * k, 0.92 * k, 0.83 * k] }; }

// tree(x, z, h) (optional): the big tree a region plants there, h a number 0..1 that is the same all along one stretch
export function medianPlants(medians, max = 14000, tree = null) {
  const low = [], trees = [];
  for (const m of medians) { if (!planted(m)) continue; const S = styleOf(m), n = m.gap.length, cum = [0]; if (tree) { const [x, z] = mid(m, n >> 1); S.tree = tree(x, z, hash(Math.floor(x / CELL), Math.floor(z / CELL), 6)) || S.tree; } for (let k = 1; k < n; k++) { const [ax, az] = mid(m, k - 1), [bx, bz] = mid(m, k); cum.push(cum[k - 1] + Math.hypot(bx - ax, bz - az)); }
    const len = cum[n - 1]; if (len < 5) continue; const at = s => { let k = 1; while (k < n - 1 && cum[k] < s) k++; const f = Math.max(0, Math.min(1, (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1))), q = (c, i) => c[(k - 1) * 2 + i] * (1 - f) + c[k * 2 + i] * f; return { lx: q(m.L, 0), lz: q(m.L, 1), rx: q(m.R, 0), rz: q(m.R, 1), w: m.gap[k - 1] * (1 - f) + m.gap[k] * f }; };
    const end = s => Math.min(m.a ? s : 1e9, m.b ? len - s : 1e9); // metres to where the median stops
    for (let s = 1.2; s < len; s += 1.9) { const q = at(s); if (q.w < 1.5 || end(s) < 3) continue; const rows = q.w < 2.7 ? 1 : q.w < 4.2 ? 2 : q.w < 5.8 ? 3 : 4;
      for (let j = 0; j < rows; j++) { const X = Math.round(q.lx * 4), Z = Math.round(q.lz * 4), r = c => hash(X, Z, c * 5 + j); if (r(1) > 0.86) continue; // (a gap now and then: one died and was not replaced)
        const drift = Math.floor((s + j * 2.3) / (5 + S.v * 4)); let u = r(9) < 0.78 ? hash(Math.floor(q.lx / 40) * 31 + drift, Math.floor(q.lz / 40), 40 + (rows > 2 ? j : 0)) : r(2), e = S.mix[0]; for (const c of S.mix) { if ((u -= c[1]) < 0) { e = c; break; } } if (end(s) < 14 && e[2] === 'h' && e[3] + e[4] > 0.8) e = S.mix.find(c => c[2] === 'w') || ['gazania', 1, 'w', 0.4, 0.3];
        const heart = rows > 2 && j > 0 && j < rows - 1 && end(s) > 16, stone = heart && r(7) > 0.93; if (stone) e = ['boulder', 0, 'h', 0.35, 0.5]; else if (heart && e[2] === 'h' && r(8) < 0.5) e = [e[0], 0, 'h', e[3] + 0.35, e[4] + 0.3]; // (taller in the heart of a wide one)
        const room = 0.62 / q.w, f = rows === 1 ? 0.5 + (r(3) - 0.5) * Math.max(0, 1 - 2 * room) * 0.7 : room + (1 - 2 * room) * (j + 0.2 + r(3) * 0.6) / rows, o = (r(4) - 0.5) * 1.2, dx = (q.lz - q.rz) / q.w, dz = (q.rx - q.lx) / q.w, v = 0.88 + r(6) * 0.18;
        low.push({ x: q.lx + (q.rx - q.lx) * f + dx * o, z: q.lz + (q.rz - q.lz) * f + dz * o, sp: e[0], by: e[2], s: e[3] + r(5) * e[4], t: [v, v, v * 0.95], med: true }); } }
    for (let s = 8 + S.v * 6, k = 0; s < len; k++) { const q = at(s), [x, z] = [(q.lx + q.rx) / 2, (q.lz + q.rz) / 2]; if (q.w >= 2.6 && end(s) > 24) { const wide = q.w >= 5.2, h = c => hash(Math.round(x), Math.round(z), c), dx = (q.rx - q.lx) / q.w, dz = (q.rz - q.lz) / q.w, o = wide ? (k % 2 ? 1 : -1) * (0.35 + h(10) * 0.25) * (q.w / 2 - 1.3) : (h(10) - 0.5) * 0.5; trees.push([S.tree, x + dx * o, z + dz * o, 0, null, true]);
        if (wide && h(11) < 0.6 && end(s + 7) > 24) { const v = at(Math.min(len, s + 7)), a = (v.lx + v.rx) / 2 - dx * o * 0.9, b = (v.lz + v.rz) / 2 - dz * o * 0.9; if (v.w >= 4.4) trees.push([ACCENT[S.tree] || 'crape', a, b, 0, null, true]); } }
      s += (q.w >= 5.2 ? 11 : 14) + hash(Math.round(x), Math.round(z), 9) * 6; } }
  if (low.length > max) { const k = low.length / max; return { low: low.filter((_, i) => Math.floor(i / k) !== Math.floor((i - 1) / k)), trees, cut: low.length - max }; }
  return { low, trees };
}
