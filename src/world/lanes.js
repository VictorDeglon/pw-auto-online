// What each road really looks like across: its lanes each way, turn lanes, bike lanes, middle and paint, from the map
// (data/roads.json, made by tools/world/roadlanes.py from OpenStreetMap). One cross-section per road; the asphalt's width,
// the paint, the medians, the traffic's lanes and the signal heads all come from it, so they can't disagree. Before this the
// width was a guess by road class and the lanes a guess by width: two in three of the main roads had the wrong number of
// lanes, and the two sides of a divided road were drawn so wide that they lay over their own median.
//
// Real sizes (Caltrans, City of Poway standard drawings): lanes 3.3-3.7 m, a turn lane 3.2, a bike lane 1.7 (+ 0.8 buffer),
// a local street 11 m curb to curb with cars parked on both sides, a collector 12.2.
//
//   section(rec, t, { town, sep, room }) -> X:
//     w        curb to curb (m); a turn pocket cut into the median lies outside it (pk)
//     F, B     lanes along the road and against it, from the left of whoever drives them: { o, w, t } (o: the lane's middle, metres
//              right of the road's middle as they drive; t: turn letters U L T R, M merges, '' anything)
//     cl       where the yellow line is, metres right of the middle seen along the road (two-way)
//     lines    the paint: { o, k } seen along the road, + right; k: dy double yellow, tw turn-lane pair (s: which side of it the lane
//              is), yl / wl edge lines, ln lane line, ch solid line beside a turn lane, bk bike lane, bf its buffer
//     bikes    [{ o, d, k }] (d: +1 along the road, -1 against)
//     pk       { n, w }: turn lanes in the median on the left (one-way roads)
//     park     width at each curb where cars park
import { smoothNet } from './curves.js';
const LW = [3.66, 3.55, 3.5, 3.4, 3.3, 3.2], TURN = 3.2, BIKE = 1.7, BUF = 0.8;
const leftOnly = t => t !== '' && /^[UL]+$/.test(t), rightOnly = t => t === 'R';
export function section(rec, t, opt = {}) {
  const { town = false, sep = 0, room = Infinity } = opt, lw = LW[t] ?? 3.3, X = { w: 0, F: [], B: [], cl: 0, lines: [], bikes: [], pk: null, park: 0, o: !!rec.o, t };
  const k = rec.k || [0, 0], bw = v => v === 1 ? BIKE : v === 2 ? BIKE + BUF : 0;
  // widths before anything is squeezed: [left margin, lanes..., right margin]
  if (rec.o) {
    let f = rec.f.slice(), pk = 0;
    while (t >= 1 && t <= 3 && pk < f.length - 1 && leftOnly(f[pk])) pk++;
    const through = f.length - pk, base = through * lw + 0.45 + (bw(k[1]) || 0.6); // does the median have room for the turn lanes?
    if (pk && !(sep > 0 && sep - base - 0.8 >= pk * 2.9)) pk = 0;
    if (pk) { X.pk = { n: pk, w: Math.min(TURN, (sep - base - 0.8) / pk), t: f.slice(0, pk) }; f = f.slice(pk); }
    const ml = rec.l ? (rec.l === 2 ? 0.2 : 0.5) : t === 0 ? (f.length === 1 ? 1.0 : 1.5) : f.length === 1 ? 0.9 : 0.45, mr = bw(k[1]) || (rec.l ? (rec.l === 2 ? 0.3 : 0.9) : t === 0 ? (f.length === 1 ? 2.0 : 2.7) : f.length === 1 && t <= 3 ? 1.8 : town ? 0.6 : 1.2), kl = bw(k[0]);
    let W = f.map(q => leftOnly(q) || rightOnly(q) ? Math.min(lw, TURN + 0.1) : lw), M = [ml + kl, mr];
    const cap = Math.min(room, sep > 0 ? Math.max(sep - 0.7, W.length * 2.75 + 0.5) : Infinity), sum = () => M[0] + M[1] + W.reduce((a, b) => a + b, 0);
    squeeze(W, M, [0.25 + (kl ? 1.2 : 0), k[1] === 1 || k[1] === 2 ? 1.3 : 0.25], cap, sum);
    X.w = sum(); let x = -X.w / 2 + M[0];
    f.forEach((q, i) => { X.F.push({ o: x + W[i] / 2, w: W[i], t: q }); x += W[i]; if (i < f.length - 1) X.lines.push({ o: x, k: rightOnly(f[i + 1]) || leftOnly(q) ? 'ch' : 'ln' }); });
    const l0 = X.F[0].o - X.F[0].w / 2;
    if (kl) X.bikes.push({ o: l0 - 0.1 - Math.min(BIKE, M[0] - 0.3) / 2, d: 1, k: k[0] }), X.lines.push({ o: l0, k: 'bk' });
    if (t === 0 || opt.fast || !town) X.lines.push({ o: l0 - (kl ? M[0] - 0.3 : 0.12), k: 'yl' });
    if (bw(k[1])) side(X, x, M[1], 1, k[1]); else if (t === 0 || opt.fast || !town || M[1] > 1) X.lines.push({ o: x + 0.1, k: 'wl' });
    if (k[1] === 3) X.bikes.push({ o: X.F[X.F.length - 1].o, d: 1, k: 3 });
    X.edge = t === 0 || !town; if (rec.l) { X.link = rec.l; X.lines = X.lines.filter(l => l.k === 'ln' || l.k === 'ch'); }
    return X;
  }
  const f = rec.f, b = rec.b || [''], n = f.length + b.length, one = rec['1'], painted = !rec.n && (t <= 3 ? !one : !!rec.m || n > 2 || !!rec.c), bikes = bw(k[0]) || bw(k[1]);
  let W, M, mid = rec.c ? 3.5 : 0;
  if (one) { W = [2.6, 2.6]; M = town ? [0.4, 0.4] : [0.2, 0.2]; }
  else {
    W = [...b.slice().reverse(), ...f].map(q => leftOnly(q) || rightOnly(q) ? TURN : lw); // seen along the road, from its left curb
    if (t >= 4 && n === 2 && !rec.c) { const want = town ? 11 : 7.4; X.park = town ? 2.1 : 0; W = W.map(() => town ? 3.4 : 3.3); M = [(want - W[0] - W[1]) / 2, 0]; M[1] = M[0]; if (bikes) M = [bw(k[0]) || M[0], bw(k[1]) || M[1]]; }
    else { const m = town ? (t >= 3 && n === 2 && !rec.c ? 2.6 : 0.6) : 1.1; X.park = m > 2 && !bikes ? 2.1 : 0; M = [bw(k[0]) || m, bw(k[1]) || m]; }
  }
  const sum = () => M[0] + M[1] + mid + W.reduce((a, c) => a + c, 0);
  squeeze(W, M, [k[0] === 1 || k[0] === 2 ? 1.2 : 0.2, k[1] === 1 || k[1] === 2 ? 1.2 : 0.2], room, sum); if (M[0] < 2 || M[1] < 2) X.park = 0;
  X.w = sum(); let x = -X.w / 2 + M[0]; const nb = b.length, bk = [];
  for (let i = 0; i < nb; i++) { const j = nb - 1 - i; bk[j] = { o: -(x + W[i] / 2), w: W[i], t: b[j] }; x += W[i]; if (i < nb - 1) X.lines.push({ o: x, k: rightOnly(b[j]) || leftOnly(b[j - 1]) ? 'ch' : 'ln' }); }
  X.B = bk; const c0 = x; x += mid; const c1 = x; X.cl = (c0 + c1) / 2; X.mid = mid;
  for (let i = 0; i < f.length; i++) { X.F.push({ o: x + W[nb + i] / 2, w: W[nb + i], t: f[i] }); x += W[nb + i]; if (i < f.length - 1) X.lines.push({ o: x, k: leftOnly(f[i]) || rightOnly(f[i + 1]) ? 'ch' : 'ln' }); }
  if (painted) { if (mid > 2.6) X.lines.push({ o: c0, k: 'tw', s: 1 }, { o: c1, k: 'tw', s: -1 }); else if (mid > 0.5) X.lines.push({ o: c0, k: 'dy' }, { o: c1, k: 'dy' }); else X.lines.push({ o: X.cl, k: 'dy' }); }
  const r0 = -X.w / 2 + M[0];
  if (bw(k[0])) side(X, r0, M[0], -1, k[0]); if (bw(k[1])) side(X, x, M[1], 1, k[1]);
  if (k[0] === 3) X.bikes.push({ o: -X.B[nb - 1].o, d: -1, k: 3 }); if (k[1] === 3) X.bikes.push({ o: X.F[f.length - 1].o, d: 1, k: 3 });
  X.edge = !town && t <= 3; if (X.edge && painted) { if (!bw(k[0])) X.lines.push({ o: r0 - 0.08, k: 'wl' }); if (!bw(k[1])) X.lines.push({ o: x + 0.08, k: 'wl' }); }
  return X;
}
// a bike lane outside the last lane: the line at x (its lane's edge), m wide in all, on the side sg of the road
function side(X, x, m, sg, k) {
  const buf = k === 2 && m > 2 ? m - BIKE : 0; X.lines.push({ o: x, k: 'bk' }); if (buf) X.lines.push({ o: x + sg * buf, k: 'bk' }, { o: x + sg * buf / 2, k: 'bf', w: buf, s: sg });
  X.bikes.push({ o: x + sg * (buf + (m - buf - 0.35) / 2), d: sg, k });
}
// too wide for where it runs (houses, the other carriageway): the margins give first, then the lanes, evenly
function squeeze(W, M, least, cap, sum) {
  let over = sum() - cap; if (!(over > 0)) return;
  const give = M.map((m, i) => Math.max(0, m - least[i])), g = give[0] + give[1], u = g ? Math.min(1, over / g) : 0; M[0] -= give[0] * u; M[1] -= give[1] * u;
  over = sum() - cap; if (over > 0) { const lanes = W.reduce((a, b) => a + b, 0), q = Math.max(2.7 * W.length / lanes, 1 - over / lanes); for (let i = 0; i < W.length; i++) W[i] *= Math.min(1, q); }
}
// the same section seen the other way along the road
export function turned(X) { return X.back || (X.back = { ...X, F: X.B, B: X.F, cl: -X.cl, lines: X.lines.map(l => ({ ...l, o: -l.o, s: l.s && -l.s })), bikes: X.bikes.map(b => ({ ...b, o: -b.o, d: -b.d })), back: X }); }
// a road the map knows nothing of but a width made from its lanes (the streamed tiles: tools/world/build.py width_of): the lanes back out of it
export function recordFromWidth(t, w, ow) {
  const lw = t === 0 ? 3.7 : t <= 2 ? 3.4 : 3.2, sh = t === 0 ? 3 : t <= 2 ? 1.6 : t <= 4 ? 1 : 0.4, n = Math.max(1, Math.round((w - sh) / lw)), e = k => Array(k).fill('');
  return ow ? { o: 1, f: e(n) } : n === 1 ? { f: e(1), b: e(1), 1: 1 } : { f: e(n >> 1), b: e(n >> 1), ...(n % 2 ? { c: 1 } : {}) };
}

// ---- where a street changes width from one piece to the next, the wider piece eases into the narrower one's width over
// TAPER metres instead of stepping. tp: { w2, L, d0, l0, d1, l1 }: how much each half is short of the full half width at
// the road's start and end, and over what length; narrow(tp, s): how much it is short s metres along
export const TAPER = 24;
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const narrow = (tp, s) => (tp.d0 ? tp.d0 * (1 - ease(s / tp.l0)) : 0) + (tp.d1 ? tp.d1 * (1 - ease((tp.L - s) / tp.l1)) : 0);
// a lateral offset o where the road is narrower than it says: the edge comes in all the way, what's nearer the middle less
export const inset = (tp, s, o) => { const n = narrow(tp, s); if (!n) return o; const a = Math.abs(o), e = tp.w2 - 0.6; return o - Math.sign(o) * n * (a >= e ? 1 : a / e); };
const through = l => !l.t || /[TM]/.test(l.t);
function matchLanes(A, B) { // which of B's lanes each of A's becomes (-1: none), where a street goes from one cross-section to the next
  if (A.length === B.length) return A.map((l, i) => i); const a = [], b = [], m = A.map(() => -1); A.forEach((l, i) => through(l) && a.push(i)); B.forEach((l, i) => through(l) && b.push(i)); for (let k = 0; k < Math.min(a.length, b.length); k++) m[a[k]] = b[k]; return m;
}
// where each of X's painted lines comes from (or goes to) in the next piece's section Y, seen the same way along the road; null: it starts here
function matchLines(X, Y) {
  const f = matchLanes(X.F, Y.F), b = matchLanes(X.B, Y.B), nearest = (o, k, side) => { let r = null, d = 1e9; for (const q of Y.lines) if (k.includes(q.k) && (!side || (q.o - Y.cl) * side > 0) && Math.abs(q.o - o) < d) { d = Math.abs(q.o - o); r = q.o; } return r; };
  const edgeOf = (L, m, M, o, sg) => { for (let i = 0; i + 1 < L.length; i++) if (Math.abs(sg * (L[i].o + L[i].w / 2) - o) < 0.25) { const p = m[i], q = m[i + 1]; return p >= 0 && q === p + 1 ? sg * (M[p].o + M[p].w / 2) : null; } return undefined; };
  return X.lines.map(q => { const side = q.o > X.cl ? 1 : -1;
    if (q.k === 'ln' || q.k === 'ch') { let r = edgeOf(X.F, f, Y.F, q.o, 1); if (r === undefined) r = edgeOf(X.B, b, Y.B, q.o, -1); return r === undefined ? null : r; }
    if (q.k === 'dy' || q.k === 'tw') return nearest(q.o, 'dy tw') ?? (Y.o ? null : Y.cl); if (q.k === 'yl') return nearest(q.o, 'yl') ?? (Y.o ? -Y.w / 2 + 0.2 : Y.cl + 0.1);
    if (q.k === 'bk') return nearest(q.o, 'bk', side); if (q.k === 'bf') return nearest(q.o, 'bf', side); return nearest(q.o, 'wl', X.o ? 0 : side) ?? side * (Y.w / 2 - 0.25); });
}
export function planTapers(roads, signals) {
  const at = new Map(), key = (x, z) => Math.round(x * 2) * 1e6 + Math.round(z * 2), wayOff = (p, k, d) => { const x = p[k], z = p[k + 1]; let q = k + d; while (q + d >= 0 && q + d < p.length && Math.hypot(p[q] - x, p[q + 1] - z) < 3) q += d; const dx = p[q] - x, dz = p[q + 1] - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  roads.forEach((r, i) => { if (!r || r[1] > 5 || !r.x) return; const p = r[3], n = p.length; r.tp = r.j0 = r.j1 = null;
    for (const e of [0, 1]) { const k = e ? n - 2 : 0, q = key(p[k], p[k + 1]), d = wayOff(p, k, e ? -2 : 2), b = e ? k - 2 : 2, l = Math.hypot(p[b] - p[k], p[b + 1] - p[k + 1]) || 1; let c = at.get(q); if (!c) at.set(q, c = []); c.push({ i, e, dx: d[0], dz: d[1], sx: (p[b] - p[k]) / l, sz: (p[b + 1] - p[k + 1]) / l }); } }); // (sx, sz: the way of its very last piece)
  roads.forEach((r, i) => { if (!r || r[1] > 5 || !r.x) return; const p = r[3]; for (let k = 2; k < p.length - 2; k += 2) { const c = at.get(key(p[k], p[k + 1])); if (c) { const d = wayOff(p, k, 2); (c.mid || (c.mid = [])).push({ i, dx: d[0], dz: d[1] }); } } });
  const lit = signals && new Set(signals.flatMap(([x, z]) => { const o = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) o.push((Math.floor(x / 12) + a) * 1e5 + Math.floor(z / 12) + b); return o; }));
  let n = 0; const len = p => { let L = 0; for (let k = 0; k + 3 < p.length; k += 2) L += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return L; };
  // road c (at its end) eases by dw (each half: narrower, or wider where dw < 0) into the piece o it meets
  const taper = (c, dw, o) => { const r = roads[c.i], L = len(r[3]), T = r.tp || (r.tp = { w2: r[2] / 2, L, d0: 0, l0: 1, d1: 0, l1: 1, m0: null, m1: null }), Y = roads[o.i].x, same = c.e !== o.e, m = matchLines(r.x, same ? Y : turned(Y)), l = Math.min(TAPER, L * 0.45); if (c.e) { T.d1 = dw; T.l1 = l; T.m1 = m; } else { T.d0 = dw; T.l0 = l; T.m0 = m; } n++; };
  for (const c of at.values()) { const seen = new Set(), P = [], x = roads[c[0].i][3], k0 = c[0].e ? x.length - 2 : 0, light = !!lit && lit.has(Math.floor(x[k0] / 12) * 1e5 + Math.floor(x[k0 + 1] / 12));
    // at a junction with a street of about its own rank (or a signal) a street keeps its full width up to the stop line, and changes across the junction
    const across = (A, B) => { const t = Math.min(roads[A.i][1], roads[B.i][1]); return [...c, ...(c.mid || [])].some(q => q !== A && q !== B && Math.abs(q.dx * A.dx + q.dz * A.dz) < 0.75 && !(roads[q.i].x.link) && (light || (roads[q.i][1] <= 3 && roads[q.i][1] <= t + 1))); };
    // (a T: past it the narrower piece starts as wide as the other and draws in. On the side with no street there is no corner to hide the step: the asphalt stopped square, 40 cm over the dirt)
    const plain = (A, B) => { let s = 0; for (const q of c) if (q !== A && q !== B && !roads[q.i].x.link && Math.abs(q.dx * A.dx + q.dz * A.dz) < 0.75) s |= A.dx * q.dz - A.dz * q.dx > 0 ? 1 : 2; return s !== 3 && !(c.mid || []).some(q => q.i !== A.i && q.i !== B.i); };
    // one road that parts into two carriageways: each starts as wide as the whole road and draws in, so the curbs run on without a step
    for (let a = 0; a < c.length; a++) { const A = roads[c[a].i]; if (A.x.o) continue; const q = c.map((_, b) => b).filter(b => roads[c[b].i].x.o && !roads[c[b].i].x.link && -(c[a].dx * c[b].dx + c[a].dz * c[b].dz) > 0.6), i = q.filter(b => c[b].e === 1), o = q.filter(b => c[b].e === 0); if (i.length !== 1 || o.length !== 1) continue;
      for (const b of [a, i[0], o[0]]) seen.add(b); if (!across(c[a], c[i[0]])) for (const b of [i[0], o[0]]) { const dw = (roads[c[b].i][2] - A[2]) / 2; if (Math.abs(dw) > 0.05) taper(c[b], dw, c[a]); } }
    for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { const A = roads[c[a].i], B = roads[c[b].i], d = -(c[a].dx * c[b].dx + c[a].dz * c[b].dz); if (d > (c[a].i === c[b].i ? 0.3 : 0.8) && !!A.x.o === !!B.x.o) P.push([d + (A[0] === B[0] ? 1 : 0), a, b]); }
    P.sort((u, v) => v[0] - u[0]);
    // (a road that ends where it began, a roundabout's ring, runs on into itself)
    for (const [, a, b] of P) { if (seen.has(a) || seen.has(b)) continue; seen.add(a); seen.add(b); const A = roads[c[a].i], B = roads[c[b].i], dw = (A[2] - B[2]) / 2;
      for (const [p, q] of [[a, b], [b, a]]) roads[c[p].i][c[p].e ? 'j1' : 'j0'] = c[p].e ? [c[q].sx, c[q].sz] : [-c[q].sx, -c[q].sz]; // (the way the next piece runs: both end on the same line across the street, so there's no crack between them)
      for (const [p, q, r] of [[a, b, A], [b, a, B]]) { const o = roads[c[q].i]; if (r.x.pk && o.x.pk && c[p].e === 0 && c[q].e === 1) r.x = { ...r.x, back: null, pk: { ...r.x.pk, from: o.x.pk.n * o.x.pk.w } }; } // a turn lane carried on from the piece before: it's open already
      if (Math.abs(dw) < 0.05) continue; if (across(c[a], c[b])) { if (Math.abs(dw) > 1.5 && !A.x.o && plain(c[a], c[b])) { if (dw > 0) taper(c[b], -dw, c[a]); else taper(c[a], dw, c[b]); } continue; }
      if (dw > 0) taper(c[a], dw, c[b]); else taper(c[b], -dw, c[a]); } }
  // a lane or a drive in two pieces: both end on the same line across it too, or the ground beside it stopped square at each and left a notch up to a metre deep outside the bend
  const L6 = new Map(); roads.forEach((r, i) => { if (!r || r[1] !== 6 || !r[3] || r[3].length < 4) return; const p = r[3], m = p.length; r.j0 = r.j1 = null; for (const e of [0, 1]) { const k = e ? m - 2 : 0, b = e ? k - 2 : 2, q = key(p[k], p[k + 1]), l = Math.hypot(p[b] - p[k], p[b + 1] - p[k + 1]) || 1; let c = L6.get(q); if (!c) L6.set(q, c = []); c.push({ i, e, x: (p[b] - p[k]) / l, z: (p[b + 1] - p[k + 1]) / l }); } });
  for (const [q, c] of L6) { if (c.length !== 2 || c[0].i === c[1].i || at.has(q)) continue; const [a, b] = c; if (a.x * b.x + a.z * b.z > 0.2) continue; for (const [u, v] of [[a, b], [b, a]]) roads[u.i][u.e ? 'j1' : 'j0'] = u.e ? [v.x, v.z] : [-v.x, -v.z]; }
  return n;
}
// where line k of the road's section (its usual offset o) runs s metres along: from the next piece's own line, over the taper. null: it isn't painted there yet
export function lineAt(tp, k, o, s) {
  let a = o; if (tp.m0 && s < tp.l0) { const t = tp.m0[k]; if (t === null) return null; a = t + (a - t) * ease(s / tp.l0); } if (tp.m1 && s > tp.L - tp.l1) { const t = tp.m1[k]; if (t === null) return null; a = t + (a - t) * ease((tp.L - s) / tp.l1); } return a;
}
export function lineSpan(tp, k, s0, s1) { return tp ? [tp.m0 && tp.m0[k] === null ? Math.max(s0, tp.l0) : s0, tp.m1 && tp.m1[k] === null ? Math.min(s1, tp.L - tp.l1) : s1] : [s0, s1]; }

// ---- the town's data with the map's lanes in it: D as poway-data.js has it, R data/roads.json; clear(want, least, walk, pts): how
// wide the buildings along a road let it be. Fills D.roads[i][2] and .x, adds the streets D lacks, and returns
//   { edge(i): [section along edge i, its width], bans, stats }

// Where one street runs on into another round a bend (a tract's streets change name at the corner), each used to end square and
// the outside of the bend lay open. The last metres of both are bent into one curve, wide enough for the walk inside it, and
// they meet in its middle; the driving network's lines and their node go with them. -> how many
function roundElbows(D) {
  const at = new Map(), key = (x, z) => Math.round(x * 2) * 1e6 + Math.round(z * 2), hyp = Math.hypot, len = p => { let L = 0; for (let k = 0; k + 3 < p.length; k += 2) L += hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return L; };
  D.roads.forEach((r, i) => { if (r[1] < 1 || r[1] > 5) return; const p = r[3], n = p.length - 2; for (let k = 0; k <= n; k += 2) { const q = key(p[k], p[k + 1]); let c = at.get(q); if (!c) at.set(q, c = { e: [], mid: 0 }); if (k === 0 || k === n) c.e.push([i, k > 0]); else c.mid++; } });
  // the point d metres from line p's end, and the line with everything after it turned into the half curve [q1, q2, q3]
  const back = (p, last, d) => { let k = last ? p.length - 2 : 0; const s = last ? -2 : 2; for (;;) { const l = hyp(p[k + s] - p[k], p[k + s + 1] - p[k + 1]); if (l >= d) return { k: k + s, x: p[k] + (p[k + s] - p[k]) * d / l, z: p[k + 1] + (p[k + s + 1] - p[k + 1]) * d / l }; d -= l; k += s; } };
  const bend = (p, last, A, C) => { if (last) p.splice(A.k + 2, p.length, A.x, A.z, ...C.flat()); else p.splice(0, A.k, ...C.slice().reverse().flat(), A.x, A.z); };
  const nodes = new Map(); for (let i = 0; i < D.nodes.length; i += 2) nodes.set(key(D.nodes[i], D.nodes[i + 1]), i / 2); let n = 0, ends = null;
  for (const [q, c] of at) { if (c.e.length !== 2 || c.mid || c.e[0][0] === c.e[1][0]) continue; const P = c.e.map(([i]) => D.roads[i][3]), L = Math.min(...P.map(len)); if (L < 7) continue;
    const k0 = c.e[0][1] ? P[0].length - 2 : 0, X = P[0][k0], Z = P[0][k0 + 1], u = P.map((p, j) => { const b = back(p, c.e[j][1], 3); return [(b.x - X) / 3, (b.z - Z) / 3]; }), turn = Math.acos(Math.max(-1, Math.min(1, -(u[0][0] * u[1][0] + u[0][1] * u[1][1])))); if (turn < 0.62 || turn > 2.3) continue;
    const h = turn / 2; let d = Math.min(12, L * 0.45, Math.max(4, 6.6 * Math.sin(h) / Math.cos(h) ** 2)), E = null; const node = nodes.get(q);
    if (node !== undefined) { if (!ends) { ends = new Map(); D.edges.forEach((e, i) => { for (const w of [0, 1]) { let l = ends.get(e[w]); if (!l) ends.set(e[w], l = []); l.push([i, w === 1]); } }); } const l = ends.get(node) || []; if (l.length === 2 && l[0][0] !== l[1][0]) { E = l; d = Math.min(d, ...l.map(([i]) => len(D.edges[i][6]) * 0.45)); } }
    if (d < 3) continue; const half = (A, B) => { const M = [(A.x + 2 * X + B.x) / 4, (A.z + 2 * Z + B.z) / 4], m = [(A.x + X) / 2, (A.z + Z) / 2]; return [1, 2, 3, 4, 5, 6, 7, 8].map(k => k / 8).map(t => [A.x * (1 - t) ** 2 + 2 * m[0] * t * (1 - t) + M[0] * t * t, A.z * (1 - t) ** 2 + 2 * m[1] * t * (1 - t) + M[1] * t * t]); };
    const round = list => { const A = list.map(([p, last]) => back(p, last, d)), C = [half(A[0], A[1]), half(A[1], A[0])]; list.forEach(([p, last], j) => bend(p, last, A[j], C[j])); return C[0].at(-1); };
    const M = round(c.e.map(([, last], j) => [P[j], last])); if (E) { round(E.map(([i, last]) => [D.edges[i][6], last])); D.nodes[node * 2] = M[0]; D.nodes[node * 2 + 1] = M[1]; } n++; }
  return n;
}
// The map's streets are strings of straight pieces: here every one of them becomes the curve it stands for (src/world/curves.js), and the
// driving network's lines with it, point for point, so the traffic, the paint and the curbs still follow one line. A road's bridges are
// given in metres along the old line: r.warp has both, [along the old line, along the new, ...] (roadsurface.js). -> { points, before, off }
const STREET = { fair: 0.25 }, DRIVE = { corner: 4.5, fine: 1.8, out: 0.35, cut: 0.4 }; // (a drive or a car park's aisle keeps to its line, and is narrow: fewer points do)
function roundBends(D) {
  const roads = D.roads, seg = new Map(), key = (x, z) => Math.round(x * 100) * 16777216 + Math.round(z * 100), nodes = new Set(), before = roads.reduce((n, r) => n + r[3].length / 2, 0); for (let i = 0; i < D.nodes.length; i += 2) nodes.add(key(D.nodes[i], D.nodes[i + 1]));
  roads.forEach((r, i) => { const p = r[3]; for (let k = 0; k + 3 < p.length; k += 2) { const q = key(p[k], p[k + 1]); let l = seg.get(q); if (!l) seg.set(q, l = []); l.push(i, k / 2); } });
  const S = smoothNet(roads.map(r => ({ p: r[3] })), { half: i => roads[i][2] / 2 + 2, more: i => roads[i][1] > 5 ? DRIVE : STREET, joins: (i, j) => (roads[i][1] > 5) === (roads[j][1] > 5) && (roads[i][1] === 0) === (roads[j][1] === 0), gives: (i, j) => roads[j][1] > 5 && roads[i][1] <= 5, fixed: (x, z) => nodes.has(key(x, z)) });
  // a piece of the driving network lies on a road's own points: from point k of road i to the next, either way
  const piece = (ax, az, bx, bz) => { for (const [x, z, u, v, back] of [[ax, az, bx, bz, false], [bx, bz, ax, az, true]]) { const l = seg.get(key(x, z)); if (l) for (let m = 0; m < l.length; m += 2) { const p = roads[l[m]][3], k = l[m + 1]; if (Math.abs(p[k * 2 + 2] - u) < 0.02 && Math.abs(p[k * 2 + 3] - v) < 0.02) return [l[m], k, back]; } } return null; };
  for (const e of D.edges) { const p = e[6], o = [p[0], p[1]]; let hit = true; for (let k = 0; k + 3 < p.length; k += 2) { const h = piece(p[k], p[k + 1], p[k + 2], p[k + 3]), s = h && S[h[0]]; if (!s) { o.push(p[k + 2], p[k + 3]); hit = false; continue; }
      const a = s.at[h[1]], b = s.at[h[1] + 1]; if (k === 0) { const u = (h[2] ? b : a) * 2; o[0] = s.p[u]; o[1] = s.p[u + 1]; } if (h[2]) for (let u = b - 1; u >= a; u--) o.push(s.p[u * 2], s.p[u * 2 + 1]); else for (let u = a + 1; u <= b; u++) o.push(s.p[u * 2], s.p[u * 2 + 1]); } if (hit || o.length > p.length) e[6] = o; if (e[6].length < 4) e[6] = p; }
  const run = p => { const c = [0]; for (let k = 2; k < p.length; k += 2) c.push(c[c.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1])); return c; }; let points = 0, off = 0;
  roads.forEach((r, i) => { const s = S[i]; if (!s) return; if (s.p.length !== r[3].length) { const a = run(r[3]), b = run(s.p); r.warp = a.flatMap((v, k) => [v, b[s.at[k]]]); } for (let k = 0; k < s.at.length; k++) off = Math.max(off, Math.hypot(s.p[s.at[k] * 2] - r[3][k * 2], s.p[s.at[k] * 2 + 1] - r[3][k * 2 + 1])); r[3] = s.p; points += s.p.length / 2; });
  if (S.moved.length) { const to = new Map(S.moved.map(([x, z, u, v]) => [key(x, z), [u, v]])), mv = (p, k) => { const t = to.get(key(p[k], p[k + 1])); if (t) { p[k] = t[0]; p[k + 1] = t[1]; } }; for (const r of roads) if (r[1] > 5) for (let k = 0; k < r[3].length; k += 2) mv(r[3], k); for (let k = 0; k < D.nodes.length; k += 2) mv(D.nodes, k); for (const e of D.edges) { mv(e[6], 0); mv(e[6], e[6].length - 2); } }
  return { points, before, off, moved: S.moved.length };
}
// metres along a road's old line to metres along its curve
export function warped(r, s) { const w = r && r.warp; if (!w) return s; let k = 0; while (k + 4 < w.length && w[k + 2] < s) k += 2; const a = w[k], b = w[k + 2] - a; return b > 0 ? w[k + 1] + (w[k + 3] - w[k + 1]) * (s - a) / b : w[k + 1]; }
export function applyLanes(D, R, { clear, density }) {
  const A = R.add, nR = D.roads.length, nE = D.edges.length;
  for (const [i, v] of Object.entries(R.fix || {})) D.names[i] = v;
  D.names.push(...A.names); D.nodes.push(...A.nodes);
  for (const r of A.roads) D.roads.push(r); for (const e of A.edges) D.edges.push(e);
  for (const [i, e, x, z] of R.ends || []) { const r = D.roads[i]; if (!r) continue; if (e) r[3].push(x, z); else r[3].unshift(x, z); } // (ends that stopped a few metres short of the piece they belong to: bare earth lay across the lanes. tools/world/roadcheck.mjs --ends)
  const er = [...R.edges, ...A.er], rr = [...R.roads, ...A.rr];
  // a new street that meets an old one in its middle: the old road gets a point there (junctions are found by the points they share)
  const box = new Float64Array(nR * 4); for (let j = 0; j < nR; j++) { const o = D.roads[j][3]; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < o.length; k += 2) { if (o[k] < x0) x0 = o[k]; if (o[k] > x1) x1 = o[k]; if (o[k + 1] < z0) z0 = o[k + 1]; if (o[k + 1] > z1) z1 = o[k + 1]; } box[j * 4] = x0 - 0.6; box[j * 4 + 1] = z0 - 0.6; box[j * 4 + 2] = x1 + 0.6; box[j * 4 + 3] = z1 + 0.6; } // (only the roads whose box the end is in: a few of thousands)
  for (const r of A.roads) { if (r[1] > 5) continue; const p = r[3]; for (const e of [0, p.length - 2]) { const x = p[e], z = p[e + 1]; for (let j = 0; j < nR; j++) { if (x < box[j * 4] || z < box[j * 4 + 1] || x > box[j * 4 + 2] || z > box[j * 4 + 3]) continue; const q = D.roads[j], o = q[3]; if (q[1] > 5) continue; let hit = -1;
    for (let k = 0; k + 3 < o.length; k += 2) { const ax = o[k], az = o[k + 1], dx = o[k + 2] - ax, dz = o[k + 3] - az; if (Math.hypot(ax - x, az - z) < 0.6 || Math.hypot(ax + dx - x, az + dz - z) < 0.6) { hit = -1; break; } const u = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); if (u > 0 && u < 1 && Math.hypot(ax + dx * u - x, az + dz * u - z) < 0.5) hit = k + 2; }
    if (hit > 0) o.splice(hit, 0, x, z); } } }
  // and the old edge is cut there
  const cut = new Map(); for (const [e, k, n, put] of A.split) { let l = cut.get(e); if (!l) cut.set(e, l = []); l.push([k, n, put]); } // (put: its line has no point there yet)
  const moved = new Map(); // (edge, its far node) -> the new piece, for the turn bans
  for (const [ei, l] of cut) { const E = D.edges[ei], p = E[6], end = E[1]; l.sort((a, b) => a[0] - b[0]); let more = 0; for (const c of l) { c[0] += more; if (c[2]) { p.splice(c[0], 0, D.nodes[c[1] * 2], D.nodes[c[1] * 2 + 1]); more += 2; } } let from = ei, k0 = l[0][0]; const pieces = []; E[6] = p.slice(0, k0 + 2); E[1] = l[0][1];
    l.forEach(([k, n], q) => { const k1 = q + 1 < l.length ? l[q + 1][0] : p.length - 2, b = q + 1 < l.length ? l[q + 1][1] : end; pieces.push(D.edges.length); er[D.edges.length] = er[ei]; D.edges.push([n, b, E[2], E[3], E[4], E[5], p.slice(k, k1 + 2), E[7], E[8]]); });
    moved.set(ei * 131072 + end, pieces[pieces.length - 1]); }
  const stats = { roads: 0, added: A.roads.length, squeezed: 0, pockets: 0, elbows: roundElbows(D), bends: roundBends(D) };
  D.roads.forEach((r, i) => { const v = rr[i]; if (r[1] > 5) return; const base = v >= 0 ? R.recs[v >> 1] : { f: [''], b: [''] }, t = r[1], p = r[3], m = (p.length >> 2) * 2, s = base.s;
    const dens = Math.max(density(p[m], p[m + 1]), density(p[0], p[1]), density(p[p.length - 2], p[p.length - 1])), town = t >= 1 && (dens >= 2.5 || (t <= 2 && dens >= 1.2) || !!(s && (s[0] || s[1]))), opt = { town, sep: R.sep[i] || 0, fast: (r[4] || 0) >= 50, room: (R.slim || {})[i] }; // (slim: a small street so close beside another road that at its full width no strip would be left between them)
    let X = section(base, t, opt); if (clear) { const w = clear(X.w, (X.F.length + X.B.length) * 2.7 + 0.4, t <= 2 ? 3.1 : 2.6, p); if (w < X.w - 0.01) { X = section(base, t, { ...opt, room: w }); stats.squeezed++; } }
    if (v >= 0 && (v & 1)) X = turned(X); r[2] = X.w; r.x = X; r.town = town; r.rec = base; stats.roads++; if (X.pk) stats.pockets++; });
  if (R.isl) stats.islands = bowApart(D, R.isl, er); // (the two halves of a divided road part for a wider island, where there is room: tools/world/islands.mjs)
  stats.tapers = planTapers(D.roads, R.signals);
  const edge = i => { const v = er[i]; if (!(v >= 0)) return null; const r = D.roads[v >> 1]; return r.x ? [v & 1 ? turned(r.x) : r.x, r[2], r] : null; };
  const bans = R.bans.map(([f, n, g, k]) => [moved.get(f * 131072 + n) ?? f, n, moved.get(g * 131072 + n) ?? g, k]);
  for (const k of ['stops', 'yields', 'signals', 'meters', 'crossings', 'bumps', 'speeds']) D[k] = R[k];
  lotLanes(D);
  return { edge, bans, stats, nR, nE };
}
// the lanes that lie in a parking lot for most of their length: r.lot = 1 (they keep to the lot's own ground: roadsurface.js _smooth)
function lotLanes(D) {
  const G = new Map(), key = (x, z) => Math.floor(x / 64) * 100003 + Math.floor(z / 64);
  for (const a of D.areas || []) { if (a[0] !== 2) continue; const q = a[1]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    for (let x = Math.floor(x0 / 64); x <= Math.floor(x1 / 64); x++) for (let z = Math.floor(z0 / 64); z <= Math.floor(z1 / 64); z++) { const k = x * 100003 + z; let l = G.get(k); if (!l) G.set(k, l = []); l.push(q); } }
  const inLot = (x, z) => { const l = G.get(key(x, z)); return !!l && l.some(q => { let n = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > z !== q[j + 1] > z && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) n = !n; return n; }); };
  for (const r of D.roads) { if (r[1] !== 6) continue; const p = r[3]; let L = 0, on = 0; for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz), m = Math.max(1, Math.round(l / 6)); L += l; for (let a = 0; a < m; a++) { const t = (a + 0.5) / m; if (inLot(p[k - 2] + dx * t, p[k - 1] + dz * t)) on += l / m; } } if (L && on > L / 2) r.lot = 1; }
}
// A divided road's half drawn aside (isl: { road: [[metres along it, metres to its right], ...] }), its traffic's lines and the points they join at with it. Nothing moves at a crossing, a bridge or an end.
export function bowApart(D, isl, er) {
  const of = new Map(), moved = new Map(); let n = 0; er.forEach((v, e) => { if (v >= 0 && isl[v >> 1] && D.edges[e]) { let l = of.get(v >> 1); if (!l) of.set(v >> 1, l = []); l.push(e); } });
  for (const key in isl) { const i = +key, r = D.roads[i], l = isl[key]; if (!r || !r[3]) continue; const p = r[3], S = [0]; for (let k = 2; k < p.length; k += 2) S.push(S[S.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1])); const len = S[S.length - 1], N = S.length; if (Math.abs(len - l[l.length - 1][0]) > 3) continue; // (made for another line)
    const w = s => { let k = 1; while (k < l.length - 1 && l[k][0] < s) k++; const [a, u] = l[k - 1], [b, v] = l[k]; return u + (v - u) * Math.max(0, Math.min(1, (s - a) / (b - a || 1))); }, tan = k => { const a = Math.max(0, k - 1), b = Math.min(N - 1, k + 1), x = p[b * 2] - p[a * 2], z = p[b * 2 + 1] - p[a * 2 + 1], q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
    const put = s => { let k = 1; while (k < N - 1 && S[k] < s) k++; const f = Math.max(0, Math.min(1, (s - S[k - 1]) / (S[k] - S[k - 1] || 1))), a = tan(k - 1), b = tan(k); let x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; const q = Math.hypot(x, z) || 1, m = w(s); x /= q; z /= q; return [s, p[k * 2 - 2] + (p[k * 2] - p[k * 2 - 2]) * f - z * m, p[k * 2 - 1] + (p[k * 2 + 1] - p[k * 2 - 1]) * f + x * m, m]; };
    const all = [...S.map(s => put(s))]; for (const [s] of l) if (w(s) > 0.02 && !S.some(v => Math.abs(v - s) < 2)) all.push(put(s)); all.sort((a, b) => a[0] - b[0]);
    const find = (x, z) => { let b = 1e9, bs = 0; for (let k = 1; k < N; k++) { const ax = p[k * 2 - 2], az = p[k * 2 - 1], dx = p[k * 2] - ax, dz = p[k * 2 + 1] - az, f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * f - x, az + dz * f - z); if (d < b - 0.01) { b = d; bs = S[k - 1] + (S[k] - S[k - 1]) * f; } } return [bs, b]; };
    for (const e of of.get(i) || []) { const E = D.edges[e], q = E[6], [a, da] = find(q[0], q[1]), [b, db] = find(q[q.length - 2], q[q.length - 1]); if (da > 1.5 || db > 1.5 || Math.abs(a - b) < 1) continue; const lo = Math.min(a, b), hi = Math.max(a, b), A = put(a), B = put(b), mid = all.filter(v => v[0] > lo + 0.5 && v[0] < hi - 0.5); if (a > b) mid.reverse(); E[6] = [A[1], A[2], ...mid.flatMap(v => [v[1], v[2]]), B[1], B[2]];
      if (A[3] > 0.01) moved.set(E[0], [A[1], A[2]]); if (B[3] > 0.01) moved.set(E[1], [B[1], B[2]]); }
    r[3] = all.flatMap(v => [v[1], v[2]]); n++; }
  for (const [k, [x, z]] of moved) { D.nodes[k * 2] = x; D.nodes[k * 2 + 1] = z; } if (moved.size) for (const E of D.edges) { const q = E[6], a = moved.get(E[0]), b = moved.get(E[1]); if (a) { q[0] = a[0]; q[1] = a[1]; } if (b) { q[q.length - 2] = b[0]; q[q.length - 1] = b[1]; } }
  return n;
}
// how built-up a place is: footprint area within ~150 m, in houses of 250 m2 (as src/world/roadsurface.js counts it, which decides the curbs)
export function densityOf(buildings, BG = 50) {
  const bg = new Map();
  for (const b of buildings) { const p = b[2], n = p.length / 2; let x = 0, z = 0, A = 0; for (let i = 0, j = n - 1; i < n; j = i++) { x += p[i * 2]; z += p[i * 2 + 1]; A += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; }
    const k = Math.floor(x / n / BG) * 100000 + Math.floor(z / n / BG); bg.set(k, (bg.get(k) || 0) + Math.max(0.3, Math.abs(A) / 2 / 250)); }
  return (x, z) => { const gx = Math.floor(x / BG), gz = Math.floor(z / BG); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += bg.get((gx + a) * 100000 + gz + b) || 0; return s; };
}

// ---- what the traffic drives by: the lanes of an edge in one direction (dir +1 along it, -1 against), the median's turn lanes first
export function driveLanes(X, dir) {
  const Y = dir < 0 ? turned(X) : X; if (Y.drive) return Y.drive; const L = [];
  if (Y.pk && Y.F.length) Y.pk.t.forEach((t, i) => L.push({ o: -Y.w / 2 - (Y.pk.n - i - 0.5) * Y.pk.w + 0.1, w: Y.pk.w, t, pk: true }));
  L.push(...(Y.F.length ? Y.F : Y.B.map(l => ({ ...l, o: -l.o })))); return (Y.drive = L);
}
// may a car in a lane with these arrows make this move (S, L, R, U)? With no arrows: the leftmost lane turns left, the rightmost right, all go straight
export function laneAllows(L, k, mv) {
  const t = L[k].t; if (t === 'M') return mv === 'S'; if (t) return mv === 'S' ? t.includes('T') : mv === 'U' ? t.includes('U') || t.includes('L') : t.includes(mv);
  if (mv === 'S') return true; const other = mv === 'U' ? 'L' : mv; if (L.some(l => l.t && l.t.includes(other))) return false; // (another lane has the arrow for it)
  return mv === 'R' ? k === L.length - 1 : k === 0;
}
// the lane for a move, the nearest to the one the car is in; -1: the one it's in will do
export function laneFor(L, k, mv) { if (laneAllows(L, k, mv)) return -1; let b = -1, bd = 99; for (let i = 0; i < L.length; i++) if (laneAllows(L, i, mv) && Math.abs(i - k) < bd) { bd = Math.abs(i - k); b = i; } return b; }
