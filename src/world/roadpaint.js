// The paint on a road, from its real cross-section (src/world/lanes.js): what Caltrans and the City of Poway put down.
//   double yellow (detail 22), a turn lane's pair (32: solid outside, broken inside), broken white lane lines (9 up to 40 mph:
//   7 ft in every 24; 12 above: 12 ft in 48) with a marker in every gap, the 8 in solid line beside a turn lane (38), bike lanes
//   (39: 6 in solid, broken where cars cross it to turn) with their rider and arrow, a buffer's bars, edge lines, lane arrows
//   (type I, II, III, IV, VI, VII) and a median's turn lane with its asphalt.
// kit: { groundTri, ribbon, surface(x, z) -> lift }; everything is laid in the chunk's line buffer
import { narrow, inset, turned, lineAt, lineSpan } from './lanes.js';
const TOP = 0.062; // the paint lies on the asphalt (index.html ROAD_TOP): its shader sees to it that nothing pokes through (surfaces.js lineMaterial)
const YEL = [0.85, 0.66, 0.12], WHT = [0.88, 0.88, 0.85];
const PLACE = p => { const n = p.length / 2, c = new Float64Array(n); for (let i = 1; i < n; i++) c[i] = c[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); return c; };
export function createRoadPaint({ groundTri }) {
  let SKIP = null;
  // a line along p at offset off(s) from s0 to s1, in pieces of dash every step (0: solid); smooth round bends (the points' own normals)
  function line(gb, P, s0, s1, off, wid, col, dash = 0, step = 0, lift = TOP) {
    const { p, c, nx, nz } = P, n = c.length, hw = wid / 2; let k = 0;
    const at = (s, o, out) => { while (k < n - 2 && c[k + 1] < s) k++; while (k > 0 && c[k] > s) k--; const f = Math.max(0, Math.min(1, (s - c[k]) / (c[k + 1] - c[k] || 1e-6))), ax = nx[k] + (nx[k + 1] - nx[k]) * f, az = nz[k] + (nz[k + 1] - nz[k]) * f; out[0] = p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * f + ax * o; out[1] = p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * f + az * o; return out; };
    const quad = (a, b) => { if (SKIP) { const m = at((a + b) / 2, off((a + b) / 2), []); if (SKIP(m[0], m[1])) return; } const A = at(a, off(a) - hw, []), B = at(a, off(a) + hw, []), C = at(b, off(b) + hw, []), E = at(b, off(b) - hw, []); const u = [(off(a) - hw) / 7, a / 7], v = [(off(a) + hw) / 7, a / 7], w = [(off(b) + hw) / 7, b / 7], x = [(off(b) - hw) / 7, b / 7]; groundTri(gb, A[0], A[1], B[0], B[1], C[0], C[1], lift, col, u, v, w); groundTri(gb, A[0], A[1], C[0], C[1], E[0], E[1], lift, col, u, w, x); }; // (across and along in sevenths of a metre, as the asphalt's, so its cracks run on through the paint)
    let run = (a, b) => { let i = 0; while (i < n && c[i] <= a + 0.05) i++; let u = a; for (; i < n && c[i] < b - 0.05; i++) { quad(u, c[i]); u = c[i]; } if (b - u > 0.02) quad(u, b); }; if (SKIP && !step) { const r0 = run; run = (a, b) => { for (let s = a; s < b; s += 4) r0(s, Math.min(b, s + 4)); }; } // (in short pieces, so it stops where it should)
    if (!step) { if (s1 - s0 > 0.1) run(s0, s1); return; }
    for (let s = Math.ceil(s0 / step) * step; s + dash <= s1; s += step) run(s, s + dash);
  }
  function along(p) { const n = p.length / 2, c = PLACE(p), nx = new Float64Array(n), nz = new Float64Array(n);
    for (let i = 0; i < n; i++) { let tx = 0, tz = 0; for (const k of [i - 1, i]) if (k >= 0 && k < n - 1) { const dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1], l = Math.hypot(dx, dz) || 1; tx += dx / l; tz += dz / l; } const j = i === 0 ? p.j0 : i === n - 1 ? p.j1 : null; if (j) { tx += j[0]; tz += j[1]; } const l = Math.hypot(tx, tz) || 1; nx[i] = -tz / l; nz[i] = tx / l; }
    return { p, c, nx, nz, L: c[n - 1] }; }
  const pos = (P, s, o) => { const { p, c, nx, nz } = P; let k = 0; while (k < c.length - 2 && c[k + 1] < s) k++; const f = (s - c[k]) / (c[k + 1] - c[k] || 1e-6), ax = nx[k] + (nx[k + 1] - nx[k]) * f, az = nz[k] + (nz[k + 1] - nz[k]) * f; return [p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * f + ax * o, p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * f + az * o, az, -ax]; }; // (x, z, the way the road runs)
  // a painted figure: polygons of [right, ahead] metres round (x, z), facing (tx, tz)
  const fig = (gb, x, z, tx, tz, polys, col, lift = TOP) => { const q = v => [x - tz * v[0] + tx * v[1], z + tx * v[0] + tz * v[1]]; for (const g of polys) { const a = q(g[0]); for (let i = 1; i + 1 < g.length; i++) { const b = q(g[i]), c = q(g[i + 1]); groundTri(gb, a[0], a[1], b[0], b[1], c[0], c[1], lift, col); } } };
  // lane arrows, about 2.5 m long (3.6 for straight ahead)
  const STEM = [[-0.075, -1.2], [0.075, -1.2], [0.075, 0.45], [-0.075, 0.45]], bend = s => [[[0, -1.2], [0.15 * s, -1.2], [0.15 * s, 0.25], [0, 0.4]], [[0, 0.4], [0.15 * s, 0.25], [0.45 * s, 0.25], [0.45 * s, 0.4]], [[0.45 * s, -0.08], [0.95 * s, 0.33], [0.45 * s, 0.74]]];
  const HEAD = [[-0.3, 0.45], [0.3, 0.45], [0, 1.35]], hook = [[[0.28, -1.2], [0.43, -1.2], [0.43, 0.5], [0.28, 0.4]], [[-0.28, 0.4], [0.28, 0.4], [0.43, 0.5], [-0.43, 0.58]], [[-0.28, 0.4], [-0.43, 0.58], [-0.43, -0.2], [-0.28, -0.2]], [[-0.65, -0.2], [-0.05, -0.2], [-0.355, -0.95]]];
  const ARROW = t => { const o = []; if (t.includes('T')) o.push(STEM, HEAD); if (t.includes('L')) o.push(...bend(-1)); if (t.includes('R')) o.push(...bend(1)); if (t === 'U') o.push(...hook); if (t === 'M') o.push([[0.3, -1.4], [0.45, -1.4], [-0.15, 0.7], [-0.3, 0.7]], [[-0.62, 0.45], [0.1, 0.72], [-0.52, 1.5]]); return o; };
  // the bike lane's rider: two wheels, a frame, a rider bent over the bars; and its arrow ahead
  const ring = (cx, cy, r, w) => { const o = [], N = 10; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; o.push([[cx + Math.cos(a) * r, cy + Math.sin(a) * r], [cx + Math.cos(b) * r, cy + Math.sin(b) * r], [cx + Math.cos(b) * (r - w), cy + Math.sin(b) * (r - w)], [cx + Math.cos(a) * (r - w), cy + Math.sin(a) * (r - w)]]); } return o; };
  const bar = (x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = -(y1 - y0) / l * w / 2, b = (x1 - x0) / l * w / 2; return [[x0 + a, y0 + b], [x1 + a, y1 + b], [x1 - a, y1 - b], [x0 - a, y0 - b]]; };
  const BIKER = [...ring(-0.3, -0.35, 0.25, 0.06), ...ring(0.3, -0.35, 0.25, 0.06), bar(-0.3, -0.35, -0.05, -0.35, 0.05), bar(-0.05, -0.35, 0.2, 0.05, 0.05), bar(-0.3, -0.35, -0.12, 0.05, 0.05), bar(-0.12, 0.05, 0.2, 0.05, 0.05), bar(0.2, 0.1, 0.3, -0.35, 0.05), bar(-0.12, 0.12, 0.1, 0.5, 0.13), bar(0.1, 0.48, 0.28, 0.18, 0.06), ...ring(0.2, 0.66, 0.12, 0.12)];
  const CHEV = [[[-0.5, 1.0], [0, 1.45], [0, 1.2], [-0.5, 0.75]], [[0.5, 1.0], [0, 1.45], [0, 1.2], [0.5, 0.75]], [[-0.5, 1.45], [0, 1.9], [0, 1.65], [-0.5, 1.2]], [[0.5, 1.45], [0, 1.9], [0, 1.65], [0.5, 1.2]]];
  const UP = [[[-0.05, 1.1], [0.05, 1.1], [0.05, 2.0], [-0.05, 2.0]], [[-0.22, 2.0], [0.22, 2.0], [0, 2.6]]];
  // p: the road's centre line, close points; X its section; opt: { tp, mph, cuts: [[s0, s1, k]] } where the paint stops: k 1 a junction
  // traffic stops or turns at, 0 only the yellow lines, for a side street that comes in, 2 a cul-de-sac }
  // skip(x, z): true where the paint isn't this road's (a ramp's, where it lies on the freeway it joins)
  function* paint(gb, p, X, opt) {
    SKIP = opt.skip || null; try { yield* paintAll(gb, p, X, opt, () => { SKIP = null; }, () => { SKIP = opt.skip || null; }); } finally { SKIP = null; }
  }
  function* paintAll(gb, p, X, opt, off0, on0) {
    const P = along(p), { L } = P, tp = opt.tp, fast = (opt.mph || 0) > 42, cuts = (opt.cuts || []).slice().sort((m, n) => m[0] - n[0]);
    const open = l => { const o = []; let a = 0, f = 0; for (const [u, v, k] of l) { if (u - a > 1.5) o.push([a, Math.min(u, L), f, k]); if (v > a) { a = v; f = k; } } if (L - a > 1.5) o.push([a, L, f, 0]); return o; }, spans = open(cuts.filter(c => c[2])), mid = open(cuts); // [from, to, what ends it at each end]
    const off = o => tp ? s => inset(tp, s, o) : () => o, ln = (k, o, d = 0) => tp && (tp.m0 || tp.m1) ? s => (lineAt(tp, k, o, s) ?? o) + d : () => o + d, still = s => !tp || (!(tp.m0 && s < tp.l0) && !(tp.m1 && s > tp.L - tp.l1)); // (a line runs on from the next piece's own; none where its lane isn't there yet)
    const D = fast ? [3.66, 14.63] : [2.13, 7.32];
    for (const [a, b] of mid) { X.lines.forEach((q, k) => { const [s0, s1] = lineSpan(tp, k, a, b), o = q.o; if (s1 - s0 < 0.5) return; if (q.k === 'dy') for (const g of [-0.09, 0.09]) line(gb, P, s0, s1, ln(k, o, g), 0.1, YEL); else if (q.k === 'tw') { line(gb, P, s0, s1, ln(k, o, -q.s * 0.08), 0.1, YEL); line(gb, P, s0, s1, ln(k, o, q.s * 0.1), 0.1, YEL, 3.66, 14.63); } }); off0(); yield; on0(); }
    for (const [s0, s1, k0, k1] of spans) {
      const e0 = k0 === 1, e1 = k1 === 1; // does a junction end this stretch?
      X.lines.forEach((q, k) => { const o = q.o, [u, v] = lineSpan(tp, k, s0, s1), f = ln(k, o); if (v - u < 0.5) return;
        if (q.k === 'yl') line(gb, P, u, v, f, 0.1, YEL); else if (q.k === 'wl') line(gb, P, u, v, f, 0.1, WHT); else if (q.k === 'ch') line(gb, P, u, v, f, 0.2, WHT);
        else if (q.k === 'ln') { const long = v > u + 24; if (e1 && long && X.F.length && o > X.cl - 0.1) { line(gb, P, u, v - 15, f, 0.1, WHT, ...D); line(gb, P, v - 15, v, f, 0.1, WHT); } else if (e0 && long && o < X.cl) { line(gb, P, u + 15, v, f, 0.1, WHT, ...D); line(gb, P, u, u + 15, f, 0.1, WHT); } else line(gb, P, u, v, f, 0.1, WHT, ...D); } // solid for the last car lengths before a junction
        else if (q.k === 'bk') { const len = v - u, right = o > X.cl, b = Math.min(30, len * 0.3); // broken where cars cross it to turn right
          if (right && e1 && len > 40) { line(gb, P, u, v - b, f, 0.15, WHT); line(gb, P, v - b, v, f, 0.15, WHT, 1.22, 3.66); } else if (!right && e0 && len > 40) { line(gb, P, u + b, v, f, 0.15, WHT); line(gb, P, u, u + b, f, 0.15, WHT, 1.22, 3.66); } else line(gb, P, u, v, f, 0.15, WHT); }
        else if (q.k === 'bf') for (let s = Math.ceil((u + 4) / 9) * 9; s < v - 4; s += 9) { const [x, z, tx, tz] = pos(P, s, f(s)), h = q.w / 2 - 0.12; fig(gb, x, z, tx, tz, [bar(-h * q.s, -h * 1.2, h * q.s, h * 1.2, 0.12)], WHT); }
      });
      off0(); yield; on0();
      // the lanes' arrows: one a couple of car lengths short of the line, one further back
      const put = (l, d) => { if (!l.t || l.t === 'T') return; const ends = d > 0 ? [e1, s1, -1] : [e0, s0, 1]; if (!ends[0]) return; const len = s1 - s0, ar = ARROW(l.t); if (!ar.length) return;
        for (const back of l.t === 'M' ? [len * 0.35, len * 0.65] : len > 42 ? [7, 28] : len > 12 ? [7] : []) { const s = ends[1] + ends[2] * back; if (!still(s) && l.t !== 'M') continue; const [x, z, tx, tz] = pos(P, s, off(d > 0 ? l.o : -l.o)(s)); fig(gb, x, z, tx * d, tz * d, ar, WHT); } };
      for (const l of X.F) put(l, 1); for (const l of X.B) put(l, -1);
      if (X.pk && X.F.length && e1) X.pk.t.forEach((t, i) => put({ o: -(X.w / 2) - (X.pk.n - i - 0.5) * X.pk.w + 0.1, t }, 1));
      for (const b of X.bikes) { const len = s1 - s0; for (let s = b.d > 0 ? s0 + 9 : s1 - 9, k = 0; k < 12 && (b.d > 0 ? s < s1 - 8 : s > s0 + 8); k++, s += b.d * (b.k === 3 ? 75 : 160)) { if (!still(s)) continue; const [x, z, tx, tz] = pos(P, s, off(b.o)(s)); fig(gb, x, z, tx * b.d, tz * b.d, b.k === 3 ? [...BIKER, ...CHEV] : [...BIKER, ...UP], WHT); if (len < 30) break; } }
      off0(); yield; on0();
    }
  }
  // the turn lane cut into the median on the road's left: its line beside the through lanes (its asphalt: index.html, with the road's)
  function pocketLines(gb, p, X, opt) {
    const P = along(p), { L } = P, k = X.pk, W = opt.width, s1 = L - (opt.L1 || 0), s0 = Math.min(L * 0.4, k.from ? 0 : 15); if (s1 - s0 < 4) return;
    const base = s => -(X.w / 2 - (opt.tp ? narrow(opt.tp, s) : 0)); line(gb, P, s0, s1, base, 0.2, WHT); for (let i = 1; i < k.n; i++) line(gb, P, s0 + 6, s1, s => base(s) - W(s) * i / k.n, 0.1, WHT, 2.13, 7.32);
  }
  // the painted middle of a divided street (RoadSurface.strips): a two-way turn lane, or a double yellow along each side, a single one where they meet
  function strip(gb, q) {
    const P = along(q.p), n = q.w.length, L = P.L; for (let k = 0; k < n; k++) P.c[k] += q.s0; // (its dashes run on from the length before)
    const half = s => { let k = 0; while (k < n - 2 && P.c[k + 1] < s) k++; const f = Math.max(0, Math.min(1, (s - P.c[k]) / (P.c[k + 1] - P.c[k] || 1e-6))); return (q.w[k] + (q.w[k + 1] - q.w[k]) * f) / 2; };
    const a = q.s0 + (q.a === 1 ? 0.8 : 0), b = q.s0 + L - (q.b === 1 ? 0.8 : 0); if (b - a < 1) return;
    const apart = []; for (let k = 0; k < n - 1; k++) { if (Math.min(q.w[k], q.w[k + 1]) < 0.66) continue; const u = Math.max(a, P.c[k]), v = Math.min(b, P.c[k + 1]), l = apart[apart.length - 1]; if (l && u - l[1] < 0.01) l[1] = v; else apart.push([u, v]); } // where there is room for a pair on each side
    for (const g of [-1, 1]) {
      line(gb, P, a, b, s => g * Math.max(0.09, half(s) - 0.05), 0.1, YEL);
      if (q.tw) line(gb, P, a, b, s => g * (half(s) - 0.23), 0.1, YEL, 3.66, 14.63); else for (const [u, v] of apart) if (v > u) line(gb, P, u, v, s => g * (half(s) - 0.23), 0.1, YEL);
    }
    if (q.tw && L > 40) for (const [s, on] of [[a + 9, q.a], [b - 9, q.b]]) if (on) for (const d of [-2.4, 2.4]) { const [x, z, tx, tz] = pos(P, s + d, 0), g = d < 0 ? -1 : 1; fig(gb, x, z, tx * g, tz * g, ARROW('L'), WHT); } // one for each way
  }
  return { paint, pocketLines, strip, fig, line, along, pos, ARROW, turned };
}
