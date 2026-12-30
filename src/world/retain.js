// Where two roads run close together at different heights the bank between them has no room: metres of loose earth stood nearly upright.
// Nobody can grade that; there is a wall there. So a graded strip's rows (index.html: apron), wherever they are too steep over a few metres
// of road, become a coping of concrete at the upper edge, an upright face of precast panels, and gentle ground from its foot.
// What is drawn and what you stand on both come from the rows (src/world/banks.js), so they stay one.
//   retain(rows, under, theirs, walk)   walk(x, z): how high the sidewalk is whose back edge the strip starts at, if it has one: the wall stands right at it and its coping is level with it; rows: across the bank, each as many points [x, y, z] from the road outward as the next; under(x, z): the land beneath; theirs(x, z): that is another road's paving (asked just past the upper edge)
//     -> null, or parts in order: { rows, wall }   wall: null, or { cap: k, face: k, tall: metres } the columns of quads (k to k + 1) that are concrete
//   dressWall(THREE, g)   a mesh of such quads (index.html: wallQuad) made ready for bridgeconcrete.js
// Two strips lie between two roads. The upper road's makes the wall; the lower one's only levels its ground, and stands a plain face behind that wall in case it isn't there.
// A bank natural ground fills (a cut into a hill) stays a bank, or is rock (src/world/cliffs.js): the land under it is higher than the wall's foot would be.
const STEEP = 1.25, RUNS_ON = 0.8, SOME = 0.7, TALL = 1.2, LONG = 7, CAP = 0.3, LEAN = 0.05, FOOT = 0.2;
const flat = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
// the steepest stretch of one row: how much it rises (+) or falls (-), from which point to which, and whether it is too steep for earth (st: a bank that only runs on from
// such a one, at forty degrees or more, is held by the same wall)
function stretch(v) { let h = 0, from = 0, to = 0; for (let k = 0; k < v.length - 1;) { let j = k, s = 0; for (; j < v.length - 1; j++) { const dy = v[j + 1][1] - v[j][1]; if (Math.abs(dy) < 0.02 || Math.abs(dy) < RUNS_ON * flat(v[j], v[j + 1]) || s * dy < 0) break; s += dy; } if (Math.abs(s) > Math.abs(h)) { h = s; from = k; to = j; } k = Math.max(j, k + 1); } return { h, from, to, st: Math.abs(h) >= STEEP * flat(v[from], v[to]) }; }
// a strip's first point, level with the walk it lies against (asked a hand's width in from its edge)
function level(v, walk) { const a = v[0], b = v[1], d = flat(a, b) || 1, y = walk(a[0] + (a[0] - b[0]) / d * 0.12, a[2] + (a[2] - b[2]) / d * 0.12); return y > a[1] - 0.05 && y < a[1] + 0.4 ? [a[0], y + 0.004, a[2]] : a; }
export function retain(rows, under, theirs = null, walk = null) {
  const n = rows.length; if (n < 3) return null; const H = rows.map(stretch), runs = [];
  for (let i = 0; i < n;) { const s = Math.sign(H[i].h); if (Math.abs(H[i].h) < SOME) { i++; continue; } let j = i, top = 0, long = 0; for (; j < n && Math.sign(H[j].h) === s && Math.abs(H[j].h) >= SOME; j++) { if (H[j].st) top = Math.max(top, Math.abs(H[j].h)); if (j > i && H[j].st && H[j - 1].st) long += flat(rows[j - 1][0], rows[j][0]); } if (top >= TALL && long >= LONG) runs.push([i, j - 1, s]); i = j; }
  const out = []; let done = 0;
  for (const [i0, i1, s] of runs) { const falls = s < 0, K = rows[0].length; let at = falls ? K : 0; for (let i = i0; i <= i1; i++) at = falls ? walk ? 0 : Math.min(at, H[i].from) : Math.max(at, H[i].to); // the wall's upper edge: one column of points for the whole of it
    const back = !falls && !!theirs && rows.slice(i0, i1 + 1).filter((v, i) => { const q = v[at], f = v[H[i0 + i].from], d = flat(q, f) || 1; return theirs(q[0] + (q[0] - f[0]) / d * 0.4, q[2] + (q[2] - f[2]) / d * 0.4); }).length * 2 > i1 - i0, made = [], tall = []; for (let i = i0; i <= i1; i++) { const v = falls && walk ? [level(rows[i], walk), ...rows[i].slice(1)] : rows[i], top = v[at], foot = v[falls ? H[i].to : H[i].from], d = flat(top, foot), ux = d > 1e-3 ? (foot[0] - top[0]) / d : 0, uz = d > 1e-3 ? (foot[2] - top[2]) / d : 0, c = back ? -0.75 : Math.min(CAP, d * 0.5), e = back ? -0.7 : Math.min(d * 0.8, c + LEAN), sunk = back ? 0.12 : 0;
      const land = (x, z) => (under(x, z) ?? -1e9) + 0.05, X = top[0] + ux * e, Z = top[2] + uz * e, yb = Math.min(top[1] - sunk - 0.02, Math.max(foot[1] + FOOT * (d - e), land(X, Z))), cap = [top[0] + ux * c, top[1] - sunk, top[2] + uz * c], base = [X, yb, Z]; tall.push(top[1] - yb);
      const low = q => { const g = flat(top, q); if (g <= e) return base.slice(); const y = foot[1] + (yb - foot[1]) * Math.max(0, d - g) / Math.max(1e-3, d - e); return [q[0], Math.max(y, Math.min(q[1], land(q[0], q[2]))), q[2]]; };
      made.push(falls ? [...v.slice(0, at + 1), cap, base, ...v.slice(at + 1).map((q, k) => at + 1 + k < H[i].to ? low(q) : q)] : [...v.slice(0, at).map((q, k) => k > H[i].from ? low(q) : q), base, cap, ...v.slice(at).map(q => back ? cap.slice() : q)]); }
    if (Math.max(...tall) < TALL * 0.8) continue; // (the hill itself fills it)
    const plain = v => falls ? [...v.slice(0, at + 1), v[at], v[at], ...v.slice(at + 1)] : [...v.slice(0, at), v[at], v[at], ...v.slice(at)]; // (the row before and the one after run into it: the wall ends in a wing)
    const a = Math.max(done, i0 - 1), b = Math.min(n - 1, i1 + 1); if (a > done) out.push({ rows: rows.slice(done, a + 1), wall: null });
    out.push({ rows: [...(a < i0 ? [plain(rows[a])] : []), ...made, ...(b > i1 ? [plain(rows[b])] : [])], wall: { tall: Math.max(...tall), hidden: back, ...(falls ? { cap: at, face: at + 1 } : { cap: at + 1, face: at }) } }); done = b; }
  if (!out.length) return null; if (done < n - 1) out.push({ rows: rows.slice(done), wall: null }); return out;
}
// What stands on a wall and what stops you there. rows, wall: a part; run: metres along at each row; rail: people walk along the top, so three galvanised rails on posts stand on the coping
//   -> { quads: [[a, b, c, d, normal, metres along at a and b]], spans: [[x0, z0, x1, z1, base, top]] }   spans: a car from below would jump up the step, a person from above step off it.
//   (none is taller than 2.45 m: what is taller passes for a house, and nothing grows within 32 m of one)
const RAIL = [1.05, 0.7, 0.36], POST = 2.4, THICK = 0.024;
export function railing(rows, wall, run, rail) {
  const quads = [], spans = [], P = rows.map(v => [0, 1, 2].map(i => (v[wall.cap][i] + v[wall.cap + 1][i]) / 2)), n = P.length;
  const box = (a, b, up, la, lb) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, t = THICK, nx = up ? 1 : -dz / l, nz = up ? 0 : dx / l, tx = up ? 0 : dx / l, tz = up ? 1 : dz / l; // (up: a post, a its foot, b its head)
    const at = (p, u, v) => up ? [p[0] + nx * u * t + tx * v * t, p[1], p[2] + nz * u * t + tz * v * t] : [p[0] + nx * u * t, p[1] + v * t, p[2] + nz * u * t];
    for (const s of [1, -1]) { quads.push([at(a, s, -1), at(b, s, -1), at(b, s, 1), at(a, s, 1), [nx * s, 0, nz * s], la, lb]); if (up || s > 0) quads.push([at(a, -1, s), at(b, -1, s), at(b, 1, s), at(a, 1, s), up ? [tx * s, 0, tz * s] : [0, s, 0], la, lb]); } };
  const straight = (i, j) => { const a = P[i], b = P[j], l = run[j] - run[i] || 1; for (let k = i + 1; k < j; k++) { const t = (run[k] - run[i]) / l; for (let q = 0; q < 3; q++) if (Math.abs(a[q] + (b[q] - a[q]) * t - P[k][q]) > 0.03) return false; } return true; };
  for (let i = 0; i < n - 1;) { let j = i + 1; while (j < n - 1 && run[j + 1] - run[i] < 6 && straight(i, j + 1)) j++; const a = P[i], b = P[j], l = run[j] - run[i], top = rail ? Math.max(a[1], b[1]) + RAIL[0] : Math.min(a[1], b[1]) - 0.25, foot = Math.min(rows[i][wall.face + (wall.face > wall.cap ? 1 : 0)][1], rows[j][wall.face + (wall.face > wall.cap ? 1 : 0)][1]); // (short pieces in a line are one)
    if (l > 0.02) { if (top - foot > 0.4) spans.push([a[0], a[2], b[0], b[2], Math.max(foot - 0.3, top - 2.45), top]); if (rail) { for (const h of RAIL) box([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], false, run[i], run[j]);
      for (let q = Math.ceil(run[i] / POST) * POST; q < run[j]; q += POST) { const t = (q - run[i]) / l, p = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t); box(p, [p[0], p[1] + RAIL[0], p[2]], true, q, q); } } } i = j; }
  if (rail) { const p = P[n - 1]; box(p, [p[0], p[1] + RAIL[0], p[2]], true, run[n - 1], run[n - 1]); } return { quads, spans };
}
// what wallQuad wrote: texture coordinates kind and metres below the top, colour: metres along, and which tone
const TONE = [[0.6, 0.585, 0.55], [0.5, 0.385, 0.265], [0.44, 0.365, 0.28], [0.53, 0.42, 0.3], [0.42, 0.43, 0.44]]; // concrete; block: tan, a browner one, sand; galvanised steel
export function dressWall(THREE, g) {
  const U = g.attributes.uv, C = g.attributes.color, n = U.count, B = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = TONE[C.getY(i)] || TONE[0]; B[i * 3] = U.getX(i); B[i * 3 + 1] = U.getY(i); B[i * 3 + 2] = C.getX(i); C.setXYZ(i, t[0], t[1], t[2]); }
  g.setAttribute('bk', new THREE.BufferAttribute(B, 3)); g.deleteAttribute('uv'); return g;
}
