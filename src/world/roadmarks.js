// What is written and drawn on a road outside Poway besides its lines (src/world/roadpaint.js): Caltrans' pavement markings, laid per tile.
//   on ramps: each lane's arrow from the map's turn:lanes, a limit line at the street, wrong-way arrows, the route's shield with the way it
//   goes where a ramp leads onto a freeway; on freeways: exit-only arrows with ONLY, the carpool lane's diamonds and words, dashes across the
//   mouth of an exit; on streets: SLOW SCHOOL XING by a school (yellow), PED XING before a crossing between junctions, SLOW before a sharp
//   bend, the speed limit; and on everything faster than a side street the raised reflectors in the gaps of the lane lines.
// Words are read from the bottom up, letters stretched about three to one so they look right from a driver's seat.
const WHT = [0.88, 0.88, 0.85], SCH = [0.9, 0.7, 0.1], CLR = [0.96, 0.97, 1], AMB = [0.95, 0.68, 0.12], RED = [0.72, 0.1, 0.08], BLU = [0.07, 0.17, 0.46], GRN = [0.03, 0.3, 0.17];
// a stroke alphabet on a grid of 3 by 5 points: each number pair a point, a space lifts the brush
const GL = { A: '0003142320 0222', B: '00041423120212 12211000', C: '231403011021', D: '00041423211000', E: '24040020 0212', F: '240400 0212', G: '231403011021221222', H: '0004 2024 0222', I: '1014', J: '24211001', K: '0004 240220', L: '040020', M: '0004122420', N: '00042024', O: '01031423211001', P: '000414231202', Q: '01031423211001 1120', R: '000414231202 1220', S: '23140312211001', T: '0424 1410', U: '0401102124', V: '041024', W: '0400122024', X: '0024 0420', Y: '041224 1210', Z: '04240020',
  0: '01031423211001', 1: '031410', 2: '0314230020', 3: '03142312211001', 4: '2024 240121', 5: '24040212211000', 6: '231403011021221202', 7: '042410', 8: '120314231201102112', 9: '01102123140312 1222', '/': '0024' };
const LW = 0.42, GAP = 0.17, TH = 0.098;
export function word(s, h = 2.4, w = 1) { // polygons of [right, ahead], centred, h metres long
  const o = [], k = h / 0.8, n = s.length; let W = 0; const adv = [...s].map(c => c === ' ' ? 0.3 : c === 'I' || c === '1' ? 0.24 : LW); W = adv.reduce((a, b) => a + b, 0) + GAP * (n - 1); let x = -W / 2;
  [...s].forEach((c, i) => { const g = GL[c]; if (g) for (const st of g.split(' ')) for (let q = 0; q + 3 < st.length; q += 2) { const X = v => (c === 'I' || c === '1' ? (+v - 1) / 2 * LW + 0.12 : +v / 2 * LW) + x, Y = v => +v / 4 * (0.8 - TH) + TH / 2; const ax = X(st[q]), ay = Y(st[q + 1]), bx = X(st[q + 2]), by = Y(st[q + 3]), l = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l * TH / 2, uy = (by - ay) / l * TH / 2;
    o.push([[(ax - uy - ux) * w, (ay + ux - uy) * k], [(bx - uy + ux) * w, (by + ux + uy) * k], [(bx + uy + ux) * w, (by - ux + uy) * k], [(ax + uy - ux) * w, (ay - ux - uy) * k]]); } x += adv[i] + GAP; });
  return o; }
const move = (P, x, y, kx = 1, ky = kx) => P.map(p => p.map(v => [v[0] * kx + x, v[1] * ky + y]));
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const bend = s => [box(-0.075, -1.2, 0.075, 0.3), [[-0.075 * s, 0.25], [0.075 * s, 0.25], [0.45 * s, 0.4], [0.45 * s, 0.58], [0, 0.45]], [[0.45 * s, 0.05], [0.98 * s, 0.49], [0.45 * s, 0.93]]], ahead = [box(-0.075, -1.2, 0.075, 0.45), [[-0.3, 0.45], [0.3, 0.45], [0, 1.35]]];
const merge = s => [[[-0.3 * s, -1.4], [-0.45 * s, -1.4], [0.15 * s, 0.7], [0.3 * s, 0.7]], [[0.62 * s, 0.45], [-0.1 * s, 0.72], [0.52 * s, 1.5]]]; // (s 1: over to the right)
const turnMark = v => { const o = []; if (!v || v === 'none') return o; const q = v.split(';'); if (q.includes('merge_to_left')) return merge(-1); if (q.includes('merge_to_right')) return merge(1); if (q.includes('through')) o.push(...ahead); if (q.some(a => /left|reverse/.test(a))) o.push(...bend(-1)); if (q.some(a => /right/.test(a))) o.push(...bend(1)); return o; };
const WRONG = [box(-0.1, -3.6, 0.1, 1.6), [[-0.52, 1.6], [0.52, 1.6], [0, 3.6]]]; // type V: 24 ft, on an exit ramp, with the traffic
const diamond = (() => { const o = [], A = [[0, -1.83], [0.5, 0], [0, 1.83], [-0.5, 0]], B = A.map(v => [v[0] * 0.66, v[1] * 0.8]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.push([A[i], A[j], B[j], B[i]]); } return o; })();
// a route's shield, as long as three of its widths: rim, field, number, each a hair over the last
function shield(route) { const [k, n] = route.split(' '), P = k === 'I' ? [[0, -0.5], [0.34, -0.26], [0.48, 0.06], [0.46, 0.3], [0.36, 0.48], [0.18, 0.42], [0, 0.48], [-0.18, 0.42], [-0.36, 0.48], [-0.46, 0.3], [-0.48, 0.06], [-0.34, -0.26]] : [[0, -0.46], [0.24, -0.44], [0.42, -0.3], [0.48, -0.08], [0.4, 0.14], [0.2, 0.3], [0, 0.5], [-0.2, 0.3], [-0.4, 0.14], [-0.48, -0.08], [-0.42, -0.3], [-0.24, -0.44]];
  const S = f => [P.map(v => [v[0] * 1.9 * f, v[1] * 5.2 * f])], num = word(n, 1.9, n.length > 2 ? 0.8 : 1.1); return [[S(1), WHT, 0.082], [S(0.9), k === 'I' ? BLU : GRN, 0.089], ...(k === 'I' ? [[[[[-0.78, 1.32], [0.78, 1.32], [0.6, 2.2], [0.3, 1.95], [0, 2.24], [-0.3, 1.95], [-0.6, 2.2]]], RED, 0.096]] : []), [move(num, 0, k === 'I' ? -1.0 : -1.15), WHT, 0.096]]; }

const len = p => { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); return L; };
function at(p, s, o) { let a = 0; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (!(l > 0)) continue; if (a + l >= s || k + 5 > p.length) { const f = Math.max(0, Math.min(1, (s - a) / l)); o[0] = p[k] + dx * f; o[1] = p[k + 1] + dz * f; o[2] = dx / l; o[3] = dz / l; return o; } a += l; } return o; }
const hash = (x, z) => { let n = Math.imul(Math.round(x * 3) | 0, 374761393) ^ Math.imul(Math.round(z * 3) | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

// t: the tile (edges, rs, areas, d); o: { fig(road, its surface, x, z, tx, tz, polys, colour, lift), onRoad(x, z, margin), clear(x, z): ours to paint, due }
export function* buildMarks(t, o) {
  const E = t.edges, rs = t.rs, q4 = [0, 0, 0, 0], st = { arrows: 0, words: 0, shields: 0, diamonds: 0, dots: 0, lines: 0 }; if (!E || !rs) return st;
  const secs = i => { const r = rs.roads[i]; return (r && r.x) || null; }, from = new Map(), into = new Map(), add = (m, k, i) => { let l = m.get(k); if (!l) m.set(k, l = []); l.push(i); };
  E.forEach((e, i) => { if (e.t > 5) return; e.L = e.L || len(e.p); add(from, e.a, i); add(into, e.b, i); if (!e.ow) { add(from, e.b, i); add(into, e.a, i); } });
  // a figure at s along edge e, off to its right, read by who drives dir
  const mine = (x, z) => !o.clear || o.clear(x, z);
  const put = (i, s, off, polys, col, dir = 1, lift) => { const e = E[i]; if (s < 0 || s > e.L) return false; at(e.p, s, q4); const [x, z, tx, tz] = q4, px = x - tz * off, pz = z + tx * off; if (!mine(px, pz)) return false; o.fig(i, rs, px, pz, tx * dir, tz * dir, polys, col, lift); return true; };
  const say = (i, s, off, lines, col, dir, h, step) => { let n = 0; lines.forEach((w, k) => { if (put(i, s + dir * k * step, off, word(w, h), col, dir)) n++; }); st.words += n; };
  const main = e => e.t === 0 && !!(e.route || (e.sg && e.sg[0])), ramp = e => e.t === 0 && e.ow && !main(e);
  for (let i = 0; i < E.length; i++) { const e = E[i], X = e.t <= 5 ? secs(i) : null; if (!X || !X.F.length || e.L < 12) continue; if (o.due()) yield; const sg = e.sg || [], L = e.L;
    const T = sg[5] ? sg[5].split('|') : null, nF = X.F.length;
    if (e.t === 0 && e.ow) {
      const k = main(e) ? 1.7 : 1.15, src = (into.get(e.a) || []).filter(j => j !== i).map(j => E[j]), dst = (from.get(e.b) || []).filter(j => j !== i).map(j => E[j]), toStreet = dst.some(f => f.t > 0 && f.t <= 5) && !dst.some(main), fromStreet = src.some(f => f.t > 0 && f.t <= 5);
      if (T) X.F.forEach((l, n) => { const v = T.length === nF ? T[n] : T[Math.round(n * (T.length - 1) / Math.max(1, nF - 1))], A = turnMark(v); if (!A.length) return; const P = move(A, 0, 0, k * 1.0, k * 1.35), only = main(e) && /^slight_right$|^right$/.test(v);
        for (const back of toStreet ? [9, 34] : [30, 95, 190]) { if (back > L - 6) continue; if (put(i, L - back, l.o, P, WHT)) st.arrows++; if (only) say(i, L - back - 13, l.o, ['ONLY'], WHT, 1, 3.2, 0); } });
      if (toStreet && L > 30) { const a = X.F[0].o - X.F[0].w / 2 + 0.1, b = X.F[nF - 1].o + X.F[nF - 1].w / 2 - 0.1, back = 3.2; if (put(i, L - back, (a + b) / 2, [box(-(b - a) / 2, -0.2, (b - a) / 2, 0.2)], WHT)) st.lines++; for (const s of [L - 52, L - 110]) if (s > 25) for (const l of X.F) if (put(i, s, l.o, WRONG, WHT)) { st.arrows++; for (const u of [-1.2, 0, 1.2]) put(i, s + 5.2, l.o + u, [box(-0.06, -0.06, 0.06, 0.06)], RED, 1, 0.095); } }
      // onto a freeway: its shield and the way it goes, one a lane where the ramp is wide enough to choose
      const rl = (sg[2] || []).map(v => /^((?:I|CA|US) \d+)(?: (North|South|East|West))?/.exec(v)).find(Boolean); if (rl && !main(e) && L > 60 && (fromStreet || nF > 1 || src.some(main))) { const s0 = Math.min(38, L * 0.3); for (const l of X.F) { let ok = false; for (const [P, c, lift] of shield(rl[1])) ok = put(i, s0 + 7, l.o, P, c, 1, lift) || ok; if (ok) { st.shields++; if (rl[2]) say(i, s0 - 1.5, l.o, [rl[2].toUpperCase()], WHT, 1, 2.4, 0); } } }
      // the carpool lane: a diamond every 60 m or so, its words now and then
      if (sg[4] && nF > 1) for (let n = 0; n < nF; n++) if (sg[4] >> n & 1) for (let s = 20, c = 0; s < L - 8; s += main(e) ? 73 : 40, c++) { if (put(i, s, X.F[n].o, diamond, WHT)) st.diamonds++; if (c % 5 === 1 || (c === 0 && L < 90)) say(i, s + 12, X.F[n].o, ['CARPOOL', 'ONLY'], WHT, 1, 2.6, 9); }
      // across the mouth of an exit the through lanes' edge goes on as short, wide dashes
      if (ramp(e) && src.some(f => f.t === 0)) { const thru = (from.get(e.a) || []).find(j => j !== i && main(E[j])); if (thru !== undefined) { const Y = secs(thru), f = E[thru]; if (Y) { const r = Y.F[Y.F.length - 1], x = r.o + r.w / 2 + 0.1; for (let s = 1; s < Math.min(f.L, 150); s += 4.57) { at(f.p, s, q4); const px = q4[0] - q4[3] * (x + 1.6), pz = q4[1] + q4[2] * (x + 1.6), z = rs.query(px, pz, {}); if (!z || z.road !== i || z.d > e.w / 2) { if (s > 12) break; continue; } if (put(thru, s + 0.5, x, [box(-0.1, -0.46, 0.1, 0.46)], WHT)) st.lines++; } } } }
    } else if (e.t >= 1) {
      const dirs = e.ow ? [1] : [1, -1], of = d => (d > 0 ? X.F : X.B).map(l => d > 0 ? l.o : -l.o), h0 = hash(e.p[0], e.p[1]);
      const near = (s, d) => d > 0 ? s : L - s; // metres driven since the start of the edge
      let school = false; at(e.p, L / 2, q4); const mx = q4[0], mz = q4[1]; if (e.t >= 2 && L > 80) for (const a of t.areas || []) { if (a[0] !== 3) continue; const p = a[1]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); } if (x1 - x0 > 60 && mx > x0 - 25 && mx < x1 + 25 && mz > z0 - 25 && mz < z1 + 25) { school = true; break; } }
      if (school) for (const d of dirs) for (const u of of(d)) say(i, near(24, d), u, ['SLOW', 'SCHOOL', 'XING'], SCH, d, 2.4, 6.5);
      else if (e.mph >= 30 && e.t <= 4 && L > 150 && h0 < 0.34) for (const d of dirs) for (const u of of(d)) say(i, near(38, d), u, [String(e.mph)], WHT, d, 2.4, 0);
      if (e.t >= 2 && !school && L > 110 && (e.mph || 30) >= 25) { // SLOW before a sharp bend
        const step = 12, dir = []; for (let s = 0; s <= L; s += step) { at(e.p, s, q4); dir.push(Math.atan2(q4[3], q4[2])); } const sharp = k => { let a = Math.abs(dir[Math.min(dir.length - 1, k + 2)] - dir[k]); if (a > Math.PI) a = 2 * Math.PI - a; return a > 0.75; };
        for (const d of dirs) { let last = -1e9; for (let c = 0; c < dir.length - 2; c++) { const k = d > 0 ? c : dir.length - 3 - c; if (!sharp(k)) continue; const s = (d > 0 ? k : k + 2) * step - d * 48, v = d > 0 ? s : L - s; if (v > 22 && v - last > 160) { for (const u of of(d)) say(i, s, u, ['SLOW'], WHT, d, 2.4, 0); last = v; } } } }
    }
    if (o.due()) yield;
    // reflectors: clear in the gaps of the lane lines, amber along a median's yellow line, a pair in a double yellow one
    if (e.t <= 3 && L > 25) for (const q of X.lines) { if (q.k !== 'ln' && q.k !== 'dy' && !(q.k === 'yl' && e.t === 0)) continue; const fast = (e.mph || 0) > 42 || e.t === 0, step = q.k === 'ln' ? (fast ? 14.63 : 14.64) : 14.63, a = q.k === 'ln' ? (fast ? 9.15 : 4.73) : 7.3; for (let s = Math.ceil(12 / step) * step + a; s < L - 12; s += step) { if (put(i, s, q.o, q.k === 'dy' ? [box(-0.05, -0.05, 0.05, 0.05)] : [box(-0.055, -0.05, 0.055, 0.05)], q.k === 'ln' ? CLR : AMB, 1, 0.094)) st.dots++; } if (o.due()) yield; }
  }
  // PED XING, before a crossing that is not at a junction
  for (const q of (t.d && t.d.cr) || []) { if (o.due()) yield; const x = t.x0 + q[0] * 0.1, z = t.z0 + q[1] * 0.1, h = rs.query(x, z, {}); if (!h || !(h.d < 6) || !E[h.road] || E[h.road].t < 1 || E[h.road].t > 4) continue; const i = h.road, e = E[i], X = secs(i), s = h.s; if (!X || !(s > 34) || !(s < e.L - 34)) continue; for (const d of e.ow ? [1] : [1, -1]) for (const l of d > 0 ? X.F : X.B) say(i, s - d * 26, d > 0 ? l.o : -l.o, ['PED', 'XING'], WHT, d, 2.4, 6); }
  return st;
}
