// The map's lines as curves. A mapped street, shore or path is a string of straight pieces, and drawn like that its curbs and its paint
// had a corner every few metres. Here each line becomes the curve its points were read off:
//   - a point in a bend stays where it is, and the line runs through it along the bend's own circle, so the way it goes never jumps
//   - a lone corner between two straights is rounded off (its point goes, by `cut` metres at most; a real street corner, 35 degrees and
//     more, gets the radius a street's corner is built with)
//   - a point that must stay (another street meets there) stays, and the line leaves it and comes back within a few metres
// Straights get no points at all. The curve never leaves the mapped line by more than twice `out` metres, and by `out` except between two points of one bend.
//   smoothLine(p, { lock, prev, next, closed, out, cut, half }) -> { p: [x, z, ...], at: for each point of the old line, its place in the new one }
//     lock(k): 1 the point stays, 2 it stays and is a corner (nothing is rounded there); prev, next: the two points before the first and
//     after the last ([x1, z1, x2, z2], nearest first) where another line carries on; closed: a ring (its last point is not its first);
//     half: how far to its sides the line is drawn (a curb): so many points that even there it is round; corner: the most of a straight a
//     square corner takes (m); fine: 2 makes do with half the points; fair: how far a bend's points may go to even it out (m)
//   smoothNet(lines, { half, fixed, joins, out, cut }) -> the lines of a network, joined where they carry on into each other; see below
const PI = Math.PI, wrap = a => a > PI ? a - 2 * PI : a <= -PI ? a + 2 * PI : a, hyp = Math.hypot, CORNER = 0.61, STEP = 3 * PI / 180;
// how far a curve may turn from one point to the next: 3 degrees, or what keeps a chord within a centimetre of the round at its outer edge
const stepAt = (R, half, fine = 1) => fine * Math.min(0.1, Math.max(STEP, Math.sqrt(0.08 / Math.max(0.5, R + half))));

// a cubic from A (going ha) to B (going hb) into out, both ends left out
function bezier(out, ax, az, ha, bx, bz, hb, half, fine) {
  const dx = bx - ax, dz = bz - az, L = hyp(dx, dz), h = Math.atan2(dz, dx), a = wrap(ha - h), b = wrap(hb - h), turn = Math.abs(a) + Math.abs(b); if (turn < 0.004 || L < 0.3) return;
  const u = L * 2 / (3 * (1 + Math.cos(Math.min(1.4, turn / 2)))), x1 = ax + Math.cos(ha) * u, z1 = az + Math.sin(ha) * u, x2 = bx - Math.cos(hb) * u, z2 = bz - Math.sin(hb) * u, M = Math.max(8, Math.min(48, Math.ceil(turn / 0.05))), cum = [0]; // (the handle length that makes a circle's arc of it when both ends turn alike)
  const head = t => { const s = 1 - t, vx = s * s * (x1 - ax) + 2 * s * t * (x2 - x1) + t * t * (bx - x2), vz = s * s * (z1 - az) + 2 * s * t * (z2 - z1) + t * t * (bz - z2); return Math.atan2(vz, vx); }; let last = ha; for (let i = 1; i <= M; i++) { const q = head(i / M); cum.push(cum[i - 1] + Math.abs(wrap(q - last))); last = q; }
  const T = cum[M], n = Math.ceil(T / stepAt(L / Math.max(T, 1e-3), half, fine)); for (let k = 1, i = 0; k < n; k++) { const w = T * k / n; while (cum[i + 1] < w) i++; const t = (i + (w - cum[i]) / (cum[i + 1] - cum[i] || 1)) / M, s = 1 - t, c0 = s * s * s, c1 = 3 * s * s * t, c2 = 3 * s * t * t, c3 = t * t * t; out.push(c0 * ax + c1 * x1 + c2 * x2 + c3 * bx, c0 * az + c1 * z1 + c2 * z2 + c3 * bz); }
}
// from A (going ha) to B (going hb), staying within `most` metres of the straight line between them
function span(out, ax, az, ha, bx, bz, hb, half, most, fine) {
  const dx = bx - ax, dz = bz - az, L = hyp(dx, dz); if (L < 0.3) return; const h = Math.atan2(dz, dx), a = wrap(ha - h), b = wrap(hb - h), ta = Math.tan(Math.max(-1.3, Math.min(1.3, a))), tb = Math.tan(Math.max(-1.3, Math.min(1.3, b))); if (Math.abs(a) + Math.abs(b) < 0.004) return;
  let top = 0; for (let i = 1; i < 8; i++) { const t = i / 8; top = Math.max(top, Math.abs(L * (ta * t * (1 - t) * (1 - t) - tb * t * t * (1 - t)))); } if (top <= most) return bezier(out, ax, az, ha, bx, bz, hb, half, fine);
  const ux = dx / L, uz = dz / L, at = (s, o) => [ax + ux * s - uz * o, az + uz * s + ux * o], A = Math.abs(ta), B = Math.abs(tb), arc = a * b < 0 && Math.max(A, B) < 5 * Math.min(A, B); // (o: to the left of the way it goes, the side its heading grows to)
  // a long flat bend: out to `most` beside the straight, along it, and back; else a short lead in at each end
  const o = arc ? Math.min(most, L / (2 / A + 2 / B)) : 0, reach = t => arc ? 2 * o / t : Math.min(L * 0.5, 10, t > 0.002 ? Math.max(most * 4 / t, half * 1.3 * t) : 10), da = reach(A), db = reach(B), P = at(da, o * Math.sign(a)), Q = at(L - db, o * Math.sign(a));
  if (Math.abs(a) > 0.002) { bezier(out, ax, az, ha, P[0], P[1], h, half, fine); out.push(P[0], P[1]); } if (Math.abs(b) > 0.002) { if (L - da - db > 0.3 || Math.abs(a) <= 0.002) out.push(Q[0], Q[1]); bezier(out, Q[0], Q[1], h, bx, bz, hb, half, fine); }
}
export function smoothLine(p0, opt = {}) {
  const { lock = null, prev = null, next = null, closed = false, out: most = 0.5, cut = 0.6, half = 0, corner = 12, fine = 1, fair = 0 } = opt, n0 = p0.length / 2, L0 = k => lock ? lock(k) | 0 : 0;
  // points on top of each other say nothing about the way the line goes: the free ones go
  const V = []; for (let k = 0; k < n0; k++) { const x = p0[k * 2], z = p0[k * 2 + 1], end = !closed && (k === 0 || k === n0 - 1), l = end ? 1 : L0(k), q = V[V.length - 1]; const near = q ? hyp(x - q.x, z - q.z) : 9; if (near < 1.2) { if (!l || (near < 0.12 && q.l)) { if (end && !q.end) { q.x = x; q.z = z; q.end = end; } q.of.push(k); continue; } if (!l) { q.of.push(k); continue; } if (!q.l) { q.of.push(k); q.x = x; q.z = z; q.l = l; q.end = end; continue; } } V.push({ x, z, l, end, of: [k] }); }
  if (closed && V.length > 3) { const a = V[0], b = V[V.length - 1]; if (hyp(a.x - b.x, a.z - b.z) < 1.2 && !b.l) { a.of.push(...b.of); V.pop(); } }
  // a bend tighter than the street is wide (its inner curb would run backwards): its points stand for one corner, and become it
  const turn = i => { const a = V[i - 1], b = V[i], c = V[i + 1]; return a && b && c ? wrap(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x)) : 0; };
  // a jog of a few metres and back is a slip of the map's (no street of this width does it): halfway between
  if (half > 3) for (let k = 1; k + 2 < V.length; k++) { const a = V[k], b = V[k + 1], t = turn(k), u = turn(k + 1); if (a.l || b.l || t * u > 0 || Math.min(Math.abs(t), Math.abs(u)) < 1 || hyp(b.x - a.x, b.z - a.z) > 4) continue; V.splice(k, 2, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, l: 0, end: false, of: a.of.concat(b.of) }); }
  if (half > 0) for (let k = 1; k + 2 < V.length; k++) { if (V[k].l) continue; let e = k, all = turn(k), t = all; if (Math.abs(t) < 0.1) continue;
    while (e + 2 < V.length && !V[e + 1].l) { const u = turn(e + 1); if (u * all <= 0 || Math.abs(u) < 0.1 || hyp(V[e + 1].x - V[e].x, V[e + 1].z - V[e].z) * 2 / Math.abs(u + t) > half + 0.7) break; all += u; t = u; e++; } if (e === k || Math.abs(all) < 0.5 || Math.abs(all) > 2.3) continue;
    const a = V[k - 1], b = V[k], c = V[e], d = V[e + 1], ux = b.x - a.x, uz = b.z - a.z, vx = d.x - c.x, vz = d.z - c.z, D = ux * vz - uz * vx, s = ((c.x - b.x) * vz - (c.z - b.z) * vx) / D, x = b.x + ux * s, z = b.z + uz * s; if (!(s >= 0) || hyp(x - b.x, z - b.z) > 14 || hyp(x - c.x, z - c.z) > 14) continue;
    V.splice(k, e - k + 1, { x, z, l: 0, end: false, of: V.slice(k, e + 1).flatMap(v => v.of) }); }
  // free points close to a real corner that hardly turn themselves take the room its round needs: they go
  if (half > 0) for (let k = 1; k + 1 < V.length; k++) { if (V[k].l || Math.abs(turn(k)) < CORNER) continue; for (const s of [1, -1]) for (let m = 0; m < 3; m++) { const i = k + s, v = V[i], w = V[i + s]; if (!v || !w || v.l || v.end || Math.abs(turn(i)) > 0.2 || hyp(v.x - V[k].x, v.z - V[k].z) > 12) break; const dx = w.x - V[k].x, dz = w.z - V[k].z; if (Math.abs((v.x - V[k].x) * dz - (v.z - V[k].z) * dx) > 0.4 * hyp(dx, dz)) break; V[k].of.push(...v.of); V.splice(i, 1); if (s < 0) k--; } }
  // points read off a map by hand are a few decimetres out, and a curve through all of them pinches at the worst: inside a bend each free one
  // goes where it bends as its neighbours do, by `fair` metres at most
  if (fair > 0) { const len = i => hyp(V[i + 1].x - V[i].x, V[i + 1].z - V[i].z), O = V.map(v => [v.x, v.z]); for (let pass = 0; pass < 6; pass++) for (let k = 2; k + 2 < V.length; k++) { const v = V[k]; if (v.l) continue; const a = turn(k - 1), t = turn(k), b = turn(k + 1), l0 = len(k - 2), l1 = len(k - 1), l2 = len(k), l3 = len(k + 1); if (Math.abs(t) + Math.abs(a) + Math.abs(b) < 0.06 || Math.max(l1, l2) > 60 || Math.max(Math.abs(t), Math.abs(a), Math.abs(b)) > 1.1) continue;
      const D0 = 2 / l1 / (l0 + l1), D1 = (1 / l1 + 1 / l2) * 2 / (l1 + l2), D2 = 2 / l2 / (l2 + l3), e = -0.6 * (2 * t / (l1 + l2) - a / (l0 + l1) - b / (l2 + l3)) / (D1 + (D0 + D2) / 2), dx = V[k + 1].x - V[k - 1].x, dz = V[k + 1].z - V[k - 1].z, l = hyp(dx, dz) || 1; // (e: how far out of the bend, to the right of a left turn)
      let x = v.x + dz / l * e - O[k][0], z = v.z - dx / l * e - O[k][1]; const m = Math.min(1, fair / (hyp(x, z) || 1)); v.x = O[k][0] + x * m; v.z = O[k][1] + z * m; } }
  const n = V.length, at = new Int32Array(n0), out = []; if (n < (closed ? 3 : 2)) return { p: Array.from(p0), at: at.map((_, k) => k) };
  // the ways its pieces go, with those of the lines it carries on from and into
  const X = V.map(v => v.x), Z = V.map(v => v.z), pre = prev ? prev.length / 2 : 0, post = next ? next.length / 2 : 0, px = k => closed ? X[(k % n + n) % n] : k < 0 ? prev[(-k - 1) * 2] : k >= n ? next[(k - n) * 2] : X[k], pz = k => closed ? Z[(k % n + n) % n] : k < 0 ? prev[(-k - 1) * 2 + 1] : k >= n ? next[(k - n) * 2 + 1] : Z[k];
  const has = k => closed || (k >= -pre && k < n + post), H = k => has(k) && has(k + 1) ? Math.atan2(pz(k + 1) - pz(k), px(k + 1) - px(k)) : null, G = k => hyp(px(k + 1) - px(k), pz(k + 1) - pz(k)); // (H(k), G(k): piece k's heading and length, from point k to k + 1)
  const K = V.map((v, k) => {
    const h2 = H(k - 1), h3 = H(k), w = { x0: v.x, z0: v.z, x1: v.x, z1: v.z, in: h2, out: h3, arc: null }; if (h2 === null || h3 === null) return w;
    const th = wrap(h3 - h2), T = Math.abs(th); if (T < 0.003) { w.in = w.out = h2 + th / 2; return w; }
    const h1 = H(k - 2), h4 = H(k + 1), l1 = G(k - 1), l2 = G(k), like = (s, l) => s * th <= 0 || l / 4 * Math.tan((T + Math.abs(s)) / 4) > 2 * most ? 0 : Math.min(1, Math.abs(s) / T), cp = h1 === null ? 0 : like(wrap(h2 - h1), l1), cn = h4 === null ? 0 : like(wrap(h4 - h3), l2); // cp, cn: does the bend go on before, and after? (not where the circle would leave the line too far)
    const bend = Math.max(cp, cn) > 0.35 && T < 1.35; if (v.l === 2 || (v.l && T > CORNER && !bend)) return w;
    if (!v.l && !bend) { // a lone corner: rounded off
      const free = (h, g) => { const u = h === null ? 0 : Math.abs(wrap(g - h)); return T < CORNER ? (u < CORNER ? 0.45 : 0.08) : u < 0.12 ? 0.9 : 0.47; }, hf = T / 2, room = Math.min(l1 * free(h1, h2), l2 * free(h4, h3)), t = T < CORNER ? Math.min(room, 20, cut / Math.tan(T / 4)) : Math.min(room, corner, corner / 3 / Math.tan(T / 4), T > 2.6 ? 3 : Math.max(4, 6.6 * Math.sin(hf) / Math.cos(hf) ** 2)); if (t < 0.4) return w;
      const R = t / Math.tan(hf), c = Math.cos(h2), s = Math.sin(h2), sg = Math.sign(th); w.x0 = v.x - c * t; w.z0 = v.z - s * t; w.x1 = v.x + Math.cos(h3) * t; w.z1 = v.z + Math.sin(h3) * t; const cx = w.x0 - s * sg * R, cz = w.z0 + c * sg * R, m = 2 * Math.ceil(T / stepAt(R, half, fine) / 2); // (an even number of pieces: the old point's place is the middle one)
      w.arc = []; for (let i = 0; i <= m; i++) { const q = h2 + th * i / m; w.arc.push(cx + Math.sin(q) * sg * R, cz - Math.cos(q) * sg * R); } return w; }
    const e = 0.05, f = l1 * (cp + e) / (l1 * (cp + e) + l2 * (cn + e)); w.in = w.out = h2 + th * f; return w; }); // in a bend: the way of the circle through it and its neighbours; where the bend starts or ends, the straight's own way
  const put = k => { const w = K[k], v = V[k]; let i; if (w.arc) { const b = out.length / 2; out.push(...w.arc); i = b + (w.arc.length / 2 - 1) / 2; } else { i = out.length / 2; out.push(v.x, v.z); } for (const o of v.of) at[o] = i; };
  for (let k = 0; k < n; k++) { put(k); if (k === n - 1 && !closed) break; const a = K[k], b = K[(k + 1) % n], h = Math.atan2(b.z0 - a.z1, b.x0 - a.x1), in2 = a.in === a.out && b.in === b.out && !a.arc && !b.arc; span(out, a.x1, a.z1, a.out ?? h, b.x0, b.z0, b.in ?? h, half, in2 ? 2 * most : most, fine); }
  return { p: out, at };
}

// The lines of a network ([{ p, t }], t: its class) where they share points: a point another line has is kept, and where two lines end on
// each other and go the same way (the map cuts a street at every change of its name or its lanes) the curve runs on from one into the other
//   half(i): how far to its sides line i is drawn; more(i): line i's own options (corner, fine, ...); fixed(x, z): keep this point too; gives(i, j): where they share a point and line i turns a
//   corner there, line j comes along to the rounded corner (a drive into a street's bend)
//   -> [{ p, at }] (null: the line stays as it is); .moved: [[x, z, x now, z now], ...]
const key = (x, z) => Math.round(x * 10) * 4194304 + Math.round(z * 10);
export function smoothNet(lines, o) { const g = netSteps(lines, o); for (;;) { const r = g.next(); if (r.done) return r.value; } }
// the same, a line at a time: it yields after each, and returns them all
export function* netSteps(lines, { half = () => 0, more = null, fixed = null, gives = null, joins = () => true, out, cut } = {}) {
  const at = new Map(), ends = new Map(); lines.forEach((l, i) => { if (!l) return; const p = l.p, n = p.length; for (let k = 0; k < n; k += 2) { const q = key(p[k], p[k + 1]), v = at.get(q); if (!v) at.set(q, [i]); else if (!(k && v[v.length - 1] === i && q === key(p[k - 2], p[k - 1]))) v.push(i); }
    if (n >= 4) for (const e of [0, 1]) { const q = key(p[e ? n - 2 : 0], p[e ? n - 1 : 1]); let c = ends.get(q); if (!c) ends.set(q, c = []); c.push([i, e]); } });
  const leg = (i, e, d) => { const p = lines[i].p, n = p.length, a = e ? n - 2 : 0; let k = a; const s = e ? -2 : 2; do k += s; while (k + s >= 0 && k + s < n && hyp(p[k] - p[a], p[k + 1] - p[a + 1]) < d); const x = p[k] - p[a], z = p[k + 1] - p[a + 1], l = hyp(x, z) || 1; return [x / l, z / l, k]; };
  const mate = new Map(); for (const c of ends.values()) { if (c.length < 2) continue; const P = []; for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { if (!joins(c[a][0], c[b][0])) continue; const u = leg(...c[a], 1.5), v = leg(...c[b], 1.5), d = -(u[0] * v[0] + u[1] * v[1]); if (d > 0.5) P.push([d, a, b]); } P.sort((x, y) => y[0] - x[0]); const used = new Set(); for (const [, a, b] of P) { if (used.has(a) || used.has(b)) continue; used.add(a); used.add(b); mate.set(c[a][0] * 2 + c[a][1], c[b]); mate.set(c[b][0] * 2 + c[b][1], c[a]); } }
  // the two points a line's mate goes on with, nearest first
  const on = m => { if (!m) return null; const p = lines[m[0]].p, n = p.length, s = m[1] ? -2 : 2, a = m[1] ? n - 2 : 0, o = []; let x = p[a], z = p[a + 1]; for (let k = a + s; k >= 0 && k < n && o.length < 4; k += s) if (hyp(p[k] - x, p[k + 1] - z) >= 1.2) { x = p[k]; z = p[k + 1]; o.push(x, z); } return o.length ? o : null; };
  const moved = [], res = [], one = (l, i) => { if (!l || l.p.length < 4) return null; const p = l.p, n = p.length, soft = [], lock = k => { const x = p[k * 2], z = p[k * 2 + 1], v = at.get(key(x, z)); if (v.length < 2) return fixed && fixed(x, z) ? 1 : 0;
      if (gives && k && k * 2 < n - 2 && v.every(j => j === i || gives(i, j))) { const a = Math.atan2(z - p[k * 2 - 1], x - p[k * 2 - 2]), b = Math.atan2(p[k * 2 + 3] - z, p[k * 2 + 2] - x); if (Math.abs(wrap(b - a)) > 0.26) { soft.push(k); return 0; } } return 1; };
    const q = smoothLine(p, { lock, prev: on(mate.get(i * 2)), next: on(mate.get(i * 2 + 1)), half: half(i), out, cut, ...(more && more(i)) }); for (const k of new Set(soft)) { const u = q.at[k] * 2; if (hyp(q.p[u] - p[k * 2], q.p[u + 1] - p[k * 2 + 1]) > 0.05) moved.push([p[k * 2], p[k * 2 + 1], q.p[u], q.p[u + 1]]); } return q; };
  for (let i = 0; i < lines.length; i++) { res.push(one(lines[i], i)); yield; } res.moved = moved; return res;
}
