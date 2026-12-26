// Wave function collapse (Gumin 2016), the tiled kind: a floor is a grid of cells, each could be any tile; the cell with the fewest choices left is
// settled, its neighbours lose whatever can't stand beside it, and so on until every cell is one tile. The rules live on the tiles' edges, so
// a layout is never the same twice and never wrong: a chair always faces a table, a shelf always has an aisle along it (src/world/floorplans.js).
//   collapse({ w, h, tiles, meet, edge, pin, weight, rand, tries, score }) -> { at(x, y): the tile, score } or null
//     tiles    [{ id, s: [north, east, south, west] edges, w: how often, turn: 1 | 2 | 4 ways round }]; at most 31 once turned
//     meet     { edge: 'the edges it may stand against' }, one letter each
//     edge     (x, y, side) -> the edge the room itself shows there (side 0..3), at the grid's rim
//     pin      (x, y) -> the ids allowed there, or null
//     weight   (tile, x, y) -> times as likely there
//     score    (at) -> { v: how good a finished floor is, bad: [cells that won't do, y * w + x] }; bad spots are settled again, the best of `keep` floors is kept
// The same rand gives the same floor, so everyone online walks into the same room.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export function collapse({ w, h, tiles, meet, edge = () => null, pin = () => null, weight = () => 1, rand, tries = 8, keep = 3, score = () => ({ v: 0 }) }) {
  const T = []; for (const t of tiles) for (let r = 0; r < (t.turn || 1); r++) T.push({ ...t, r, s: t.s.map((_, k) => t.s[(k - r + 4) % 4]) }); // turned r quarter-turns clockwise
  const n = T.length; if (n > 31) throw new Error('wfc: ' + n + ' tiles'); const all = 2 ** n - 1, fits = (a, b) => (meet[a] || '').includes(b) || (meet[b] || '').includes(a);
  const ok = [0, 1, 2, 3].map(k => T.map(a => T.reduce((m, b, i) => fits(a.s[k], b.s[(k + 2) % 4]) ? m | (1 << i) : m, 0))); // what may stand on side k of tile a
  const first = new Int32Array(w * h), W = new Float32Array(w * h * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; const only = pin(x, y); T.forEach((t, i) => {
    if (only && !only.includes(t.id)) return; for (let k = 0; k < 4; k++) { const X = x + DX[k], Y = y + DY[k]; if (X >= 0 && Y >= 0 && X < w && Y < h) continue; const e = edge(x, y, k); if (e && !fits(t.s[k], e)) return; }
    const v = t.w * weight(t, x, y); if (v > 0) { m |= 1 << i; W[(y * w + x) * n + i] = v; } }); first[y * w + x] = m; if (!m) return null; }
  const D = new Int32Array(w * h), H = new Float32Array(w * h), stack = [], queued = new Uint8Array(w * h);
  const settle = c => { let s = 0, l = 0; for (let i = 0; i < n; i++) if (D[c] & (1 << i)) { const v = W[c * n + i]; s += v; l += v * Math.log(v); } H[c] = Math.log(s) - l / s; }; // how open the choice is
  const push = c => { if (!queued[c]) { queued[c] = 1; stack.push(c); } };
  const spread = () => { while (stack.length) { const c = stack.pop(), x = c % w, y = (c - x) / w; queued[c] = 0; for (let k = 0; k < 4; k++) { const X = x + DX[k], Y = y + DY[k]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; let m = 0; for (let i = 0, d = D[c]; d; i++, d >>>= 1) if (d & 1) m |= ok[k][i];
    const v = D[q] & m; if (v === D[q]) continue; if (!v) { stack.length = 0; queued.fill(0); return false; } D[q] = v; settle(q); push(q); } } return true; };
  // A dead end, or a spot the score turns down: the few cells round it are opened again and settled anew, the rest stays (Merrell's block repair),
  // so a big room doesn't start over for one bad corner.
  const keepD = new Int32Array(w * h), one = v => (v & (v - 1)) === 0;
  const mend = (cells, R) => { for (let c = 0; c < w * h; c++) if (!one(D[c])) D[c] = first[c]; for (const c of cells) { const x = c % w, y = (c - x) / w; for (let j = Math.max(0, y - R); j <= Math.min(h - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(w - 1, x + R); i++) D[j * w + i] = first[j * w + i]; } for (let c = 0; c < w * h; c++) { settle(c); push(c); } return spread(); };
  const reopen = cells => { const was = D.slice(); for (let R = 1 + (rand() < 0.4 ? 1 : 0); R < 5; R++) { D.set(was); if (mend(cells, R)) return true; } return false; };
  let best = null;
  for (let t = 0; t < tries; t++) {
    D.set(first); for (let c = 0; c < w * h; c++) { settle(c); push(c); } if (!spread()) return null; let fine = true, mends = 0; const most = 30 + (w * h >> 2);
    while (fine) { let c = -1, e = 1e9; for (let q = 0; q < w * h; q++) if (!one(D[q])) { const v = H[q] + rand() * 0.02; if (v < e) { e = v; c = q; } }
      if (c < 0) { const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? null : T[31 - Math.clz32(D[y * w + x])], r = score(at), bad = r.bad || []; if (bad.length) { fine = ++mends < most && reopen(bad); continue; } // every cell is one tile
        if (!best || r.v > best.score) { const G = Array.from(D, v => T[31 - Math.clz32(v)]); best = { at: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? null : G[y * w + x], score: r.v, mends }; } break; }
      let s = 0; for (let i = 0; i < n; i++) if (D[c] & (1 << i)) s += W[c * n + i]; let p = rand() * s, i = 0, last = 0; for (; i < n; i++) if (D[c] & (1 << i)) { last = i; if ((p -= W[c * n + i]) <= 0) break; }
      keepD.set(D); D[c] = 1 << Math.min(i, last); settle(c); push(c); if (!spread()) { D.set(keepD); fine = ++mends < most && reopen([c]); } }
    if (best && t >= keep - 1) break;
  }
  return best;
}
