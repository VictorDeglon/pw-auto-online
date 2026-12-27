// ---------------------------------------------------------------- people: the room walks them, players only draw them
// Like the traffic (traffic.js, whose road graph and 50 m cells this shares): people live near players, on the sidewalks
// and country trails the game draws (each edge's wk, from tools/traffic/build-roads.mjs: which side has one, how far out,
// how many shops and schools are near) and at the places people go (ROADS.pl: shops, restaurants, banks, schools; pk:
// parks and fields). How many round a player: every 100 m of sidewalk within 170 m at its own number of walkers (a few
// among the houses, many along a street of shops, kids by a school at the bell), plus the people at each place (in and
// out of the shops, standing at a window, waiting at the school gate, strolling in the park), each by the hour of the
// room's sky (shops open 9 to 9, schools at the bell, parks by daylight, hardly anyone at 3 am), up to PER. They're
// kept to it by what they're doing (walking, at a shop, at a school, in a park: someone at a shop is in it or off down
// the street in a few seconds, a walker keeps walking): a new one does what's furthest short, on a stretch of sidewalk
// 40-170 m out, or out of a shop's door (the walk to it is checked clear of buildings when roads.js is built), at the
// window, on the way in, at the school gate, in the park. On the sidewalk they walk at an
// ordinary pace (joggers on the trails), keep to a side that has one (crossing at a corner when theirs runs out), at a
// corner keep to the busier street, and going past a shop now and then stop to look in or walk in (gone inside). In a
// park they walk from spot to spot and stand a while, then leave by the nearest sidewalk. A gunshot (a player's shot
// counter going up) or an explosion near them sends everyone within reach running away from it for a few seconds (into
// the shop, if they're at its door). A player's hit can kill one: the room keeps the body a while and every game sees
// it fall. Five times a second each player gets the people within 200 m: new ones with their look, moving ones as
// numbers, gone ones by id. deploy.sh joins roads.js + traffic.js + peds.js + index.js into one module.
var PD = { PER: 60, MAX: 400, NEAR: 40, FAR: 170, DROP: 240, SEND: 200, EVERY: 2, LOOKS: 64, HITS_PER_S: 15, BODY_S: 30 };
// walkers per 100 m of each sidewalk at the busiest hour: by road type when nothing's near (none on a motorway), on a
// country trail, and for each point of busy (shops) and of school (wk[2], wk[3])
var PD_BASE = [0, 0.2, 0.2, 0.15, 0.12, 0.05], PD_TRAIL = 0.08, PD_SHOP = 0.6, PD_SCHOOL = 0.55;
// the people at each place at the busiest hour: a shop, a restaurant, a bank or library (all times its size, 0.5..2.5),
// a school; a park is its own size (1 for 3000 m2, up to 8)
var PD_AT = [0.8, 0.9, 1, 5];
// how many are out by the hour (0..23): on the street, at the shops, at school, in the parks
var PD_DAY = [
  [0.06, 0.04, 0.03, 0.03, 0.04, 0.1, 0.3, 0.6, 0.75, 0.85, 0.95, 1, 1, 1, 0.95, 0.95, 1, 1, 0.95, 0.8, 0.6, 0.4, 0.22, 0.12],
  [0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.08, 0.3, 0.6, 0.85, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.5, 0.2, 0.08],
  [0, 0, 0, 0, 0, 0, 0, 0.7, 1, 0.3, 0.25, 0.25, 0.25, 0.25, 0.5, 1, 0.4, 0.1, 0, 0, 0, 0, 0, 0],
  [0.02, 0.02, 0.02, 0.02, 0.02, 0.05, 0.3, 0.6, 0.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.5, 0.2, 0.05, 0.02, 0.02]];
var PDG = null;
function pdWalkable(e) { return e.wk ? !!(e.wk[0] || e.wk[1]) : e.t >= 1 && e.t <= 6; }
function pdBusy(e) { return e.wk ? e.wk[2] : 3; } // 0..9: shops
function pdSchool(e) { return e.wk ? e.wk[3] || 0 : 0; } // 0..9: schools
function pdSideOk(e, ab) { return !e.wk || !!e.wk[ab > 0 ? 0 : 1]; } // ab: +1 the right of a -> b, -1 the left
function pdOff(e, ab) { // the middle of the sidewalk or trail on that side
  if (e.wk) { var v = e.wk[ab > 0 ? 0 : 1] || e.wk[ab > 0 ? 1 : 0]; return Math.abs(v) / 10; }
  return e.t === 6 ? 0.6 : e.w / 2 + 1.3;
}
function pdDens(e, f) { // walkers per 100 m of this edge (both sides) at hour factors f
  if (!pdWalkable(e)) return 0; var wk = e.wk, n = 0, d = 0;
  for (var sd = 0; sd < 2; sd++) { var v = wk ? wk[sd] : 1; if (!v) continue; n++; d += v < 0 ? PD_TRAIL * f[0] : PD_BASE[e.t] * f[0]; }
  return d + n * (PD_SHOP * pdBusy(e) * f[1] + PD_SCHOOL * pdSchool(e) * f[2]);
}
function pdGrid() { // (once, at run time) the places, the parks, and each 50 m cell's sidewalk by kind: [base, busy, school] metres-weights
  if (PDG) return PDG; trGraph(); var F = TRG.F, E = TRG.edges, fk, cell, i;
  for (fk in F) {
    cell = F[fk]; cell.w = [0, 0, 0];
    for (i = 0; i < cell.p.length; i++) {
      var pc = cell.p[i], e = E[pc[0]]; if (!pdWalkable(e)) continue; var L = (pc[2] - pc[1]) / 100, wk = e.wk, n = 0;
      for (var sd = 0; sd < 2; sd++) { var v = wk ? wk[sd] : 1; if (!v) continue; n++; cell.w[0] += L * (v < 0 ? PD_TRAIL : PD_BASE[e.t]); }
      cell.w[1] += L * n * PD_SHOP * pdBusy(e); cell.w[2] += L * n * PD_SCHOOL * pdSchool(e);
    }
  }
  var pl = [], pk = [], epl = {}, R = ROADS.pl || [], K = ROADS.pk || [];
  for (i = 0; i < R.length; i++) {
    var r = R[i], q = { i: i, kind: r[0], e: r[1], s: r[2] / 10, ab: r[3], ax: r[4] / 10, az: r[5] / 10, dx: r[6] / 10, dz: r[7] / 10, reach: r[8], size: r[9] / 10 };
    pl.push(q); fk = trCell(Math.floor(q.ax / TR.CELL), Math.floor(q.az / TR.CELL)); cell = F[fk] || (F[fk] = { p: [], c: 0, w: [0, 0, 0] }); (cell.pl || (cell.pl = [])).push(q);
    if (q.reach && q.kind < 3) (epl[q.e] || (epl[q.e] = [])).push(q); // walked past: looked in or walked into
  }
  for (i = 0; i < K.length; i++) {
    var k = K[i], w = []; for (var j = 7; j < k.length; j++) w.push(k[j] / 10);
    var g = { i: i, e: k[0], s: k[1] / 10, ab: k[2], ax: k[3] / 10, az: k[4] / 10, k: k[5], size: k[6] / 10, w: w };
    pk.push(g); fk = trCell(Math.floor(w[0] / TR.CELL), Math.floor(w[1] / TR.CELL)); cell = F[fk] || (F[fk] = { p: [], c: 0, w: [0, 0, 0] }); (cell.pk || (cell.pk = [])).push(g);
  }
  PDG = { pl: pl, pk: pk, epl: epl }; return PDG;
}
function pdHourF(h) { return [trDay(PD_DAY[0], h), trDay(PD_DAY[1], h), trDay(PD_DAY[2], h), trDay(PD_DAY[3], h)]; }
function pdAtW(q, f) { return q.kind === 3 ? PD_AT[3] * f[2] : PD_AT[q.kind] * q.size * f[1]; } // the people at a place
function pdCat(q) { return q.w ? 3 : q.kind === 3 ? 2 : 1; }
function pdArea(P, h) { // how many people round this player (within 170 m), and where new ones may come: sidewalk 40-170 m out, places
  var C = TR.CELL, cx = Math.floor(P.p.x / C), cz = Math.floor(P.p.z / C), hq = Math.floor(h * 4), A = P.pdArea;
  if (A && A.cx === cx && A.cz === cz && A.hq === hq) return A;
  var f = pdHourF(h), r = Math.ceil(PD.FAR / C), tt = [0, 0, 0, 0], aw = 0, cw = [], cells = [], ap = [0, 0, 0, 0], cp = [[], [], [], []], at = [[], [], [], []];
  for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) {
    var d = Math.sqrt(a * a + b * b) * C; if (d > PD.FAR) continue; var cell = TRG.F[trCell(cx + a, cz + b)]; if (!cell) continue;
    var w = cell.w[0] * f[0] + cell.w[1] * f[1] + cell.w[2] * f[2]; tt[0] += w; if (w > 0 && d >= PD.NEAR) { aw += w; cw.push(aw); cells.push(cell); }
    var i, x, q, c;
    if (cell.pl) for (i = 0; i < cell.pl.length; i++) { q = cell.pl[i]; x = pdAtW(q, f); if (x > 0) { c = pdCat(q); tt[c] += x; ap[c] += x; cp[c].push(ap[c]); at[c].push(q); } }
    if (cell.pk) for (i = 0; i < cell.pk.length; i++) { q = cell.pk[i]; x = q.size * f[3]; if (x > 0) { tt[3] += x; ap[3] += x; cp[3].push(ap[3]); at[3].push(q); } }
  }
  var raw = tt[0] + tt[1] + tt[2] + tt[3], k = raw > PD.PER ? PD.PER / raw : 1, want = raw * k; want = Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0);
  for (var t = 0; t < 4; t++) tt[t] *= k; // the people wanted at each
  A = P.pdArea = { cx: cx, cz: cz, hq: hq, f: f, want: want, raw: raw, tt: tt, aw: aw, cw: cw, cells: cells, ap: ap, cp: cp, at: at }; return A;
}
function pdPose(p) {
  var e = TRG.edges[p.e]; if (!pdSideOk(e, p.side * p.d)) p.side = -p.side; // no sidewalk on this side: they crossed at the corner
  var o = trAt(e, p.d > 0 ? p.s : e.len - p.s, TRG.o), tx = p.d > 0 ? o.tx : -o.tx, tz = p.d > 0 ? o.tz : -o.tz, off = pdOff(e, p.side * p.d) * p.side;
  p.x = o.x - tz * off; p.z = o.z + tx * off; p.r = Math.atan2(tx, tz);
}
function pdNext(p, away, f) { // the way on at the corner ahead, the busier street more often; running from something, the way that leads furthest from it
  var e = TRG.edges[p.e], node = p.d > 0 ? e.b : e.a, opts = TRG.adj[node] || [], ch = [];
  for (var i = 0; i < opts.length; i++) {
    var ei = opts[i]; if (ei === p.e) continue; var n = TRG.edges[ei]; if (!pdWalkable(n)) continue;
    ch.push([ei, n.a === node ? 1 : -1]);
  }
  if (!ch.length) return [p.e, -p.d];
  if (away) { var best = ch[0], bd = -1e9; for (var j = 0; j < ch.length; j++) { var m = TRG.edges[ch[j][0]], far = trAt(m, ch[j][1] > 0 ? m.len : 0, TRG.o), d = Math.hypot(far.x - away[0], far.z - away[1]); if (d > bd) { bd = d; best = ch[j]; } } return best; }
  var tot = 0, w = []; for (var q = 0; q < ch.length; q++) { w.push(0.1 + pdDens(TRG.edges[ch[q][0]], f)); tot += w[q]; }
  var r = Math.random() * tot; for (q = 0; q < ch.length; q++) { r -= w[q]; if (r <= 0) return ch[q]; } return ch[ch.length - 1];
}
function pdNew(pd, x, z, vw) {
  return { id: ++pd.seq, e: -1, d: 1, s: 0, side: 1, look: Math.floor(Math.random() * PD.LOOKS), vw: vw || 1.05 + Math.random() * 0.4, v: 0, st: 0, t: 0, hp: 100, x: x, z: z, r: 0,
    go: null, then: null, pause: 0, join: null, door: null, at: null, park: null, wj: -1, legs: 0, cat: 0 }; // m/s: an ordinary walk; cat: 0 walking, 1 at a shop, 2 at a school, 3 in a park
}
function pdClear(players, x, z, R) { for (var k in players) { var P = players[k]; if (P.p && Math.hypot(P.p.x - x, P.p.z - z) < R) return false; } return true; }
function pdOnEdge(p, ei, sab, ab, dir) { // onto the sidewalk at s (along a -> b) on side ab, walking either way
  var e = TRG.edges[ei]; p.e = ei; p.d = dir || (Math.random() < 0.5 ? 1 : -1); p.s = p.d > 0 ? sab : e.len - sab; p.side = ab * p.d; p.go = null; p.park = null; pdPose(p);
}
function pdGo(p, pts, then, pause) { p.go = { q: pts, i: 0 }; p.then = then; p.pause = pause || 0; p.e = -1; p.st = p.st === 1 ? 1 : 0; if (p.st === 0) p.v = p.vw; }
function pdFace(p, x, z) { p.r = Math.atan2(x - p.x, z - p.z); }
function pdStand(p, t, then) { p.st = 3; p.t = t; p.v = 0; p.then = then; }
function pdSpawnWalk(pd, A, players) { // on a stretch of sidewalk 40-170 m out, by its walkers
  if (!A.cells.length) return null;
  var cell = A.cells[trPick(A.cw, A.aw)], f = A.f, tot = 0, i, pc, ws = [];
  for (i = 0; i < cell.p.length; i++) { pc = cell.p[i]; var x = (pc[2] - pc[1]) / 100 * pdDens(TRG.edges[pc[0]], f); ws.push(x); tot += x; }
  var r = Math.random() * tot; for (i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) break; } pc = cell.p[Math.min(i, ws.length - 1)];
  var e = TRG.edges[pc[0]], ab = pdSideOk(e, 1) && (!pdSideOk(e, -1) || Math.random() < 0.5) ? 1 : -1, trail = e.wk && e.wk[ab > 0 ? 0 : 1] < 0;
  var p = pdNew(pd, 0, 0, trail && Math.random() < 0.3 ? 2.5 + Math.random() * 0.6 : 0); // a jogger on a trail
  pdOnEdge(p, pc[0], pc[1] + Math.random() * (pc[2] - pc[1]), ab);
  if (!pdClear(players, p.x, p.z, PD.NEAR * 0.75)) return null;
  p.v = p.vw; return p;
}
function pdSpawnAt(pd, q, players) { // at a place: out of the door, at the window, on the way in, at the school gate, in the park
  var p, u = Math.random();
  if (q.w) { // a park: at one of its spots, strolling
    var n = q.w.length / 2, j = Math.floor(Math.random() * n), x = q.w[j * 2], z = q.w[j * 2 + 1];
    if (!pdClear(players, x, z, PD.NEAR * 0.75)) return null;
    p = pdNew(pd, x, z, 0.9 + Math.random() * 0.4); p.park = q; p.at = q; p.cat = 3; p.wj = j; p.legs = 2 + Math.floor(Math.random() * 4); p.r = Math.random() * 6.28;
    pdStand(p, 2 + Math.random() * 20, 'wander'); return p;
  }
  var fx = q.ax - q.dx, fz = q.az - q.dz, fl = Math.sqrt(fx * fx + fz * fz) || 1; fx /= fl; fz /= fl; // the way out from the door
  if (q.kind === 3 && u < 0.6 || !q.reach) { // standing on the sidewalk in front: the school gate, or a window they can't walk up to
    p = pdNew(pd, 0, 0); var e = TRG.edges[q.e], sj = Math.max(0, Math.min(e.len, q.s + (Math.random() - 0.5) * (q.kind === 3 ? 14 : 5)));
    pdOnEdge(p, q.e, sj, q.ab); if (!pdClear(players, p.x, p.z, PD.NEAR * 0.75)) return null;
    p.at = q; p.cat = pdCat(q); pdFace(p, q.dx, q.dz); pdStand(p, q.kind === 3 ? 15 + Math.random() * 45 : 6 + Math.random() * 18, null); return p;
  }
  if (u < 0.55 || q.kind === 3) { // out of the door, out to the sidewalk and on
    if (!pdClear(players, q.dx, q.dz, 4)) return null;
    p = pdNew(pd, q.dx, q.dz); p.door = p.at = q; p.cat = pdCat(q); pdGo(p, [q.ax, q.az], 'edge'); p.join = [q.e, q.s, q.ab]; pdFace(p, q.ax, q.az); return p;
  }
  if (u < 0.8) { // at the window, a step out from the wall; then in, or back to the sidewalk and on
    var side = (Math.random() - 0.5) * 5, wx = q.dx + fx * 1.6 - fz * side, wz = q.dz + fz * 1.6 + fx * side;
    if (!pdClear(players, wx, wz, PD.NEAR * 0.75)) return null;
    p = pdNew(pd, wx, wz); p.door = p.at = q; p.cat = 1; p.join = [q.e, q.s, q.ab]; pdFace(p, q.dx - fx * 3 - fz * side, q.dz - fz * 3 + fx * side);
    pdStand(p, 8 + Math.random() * 22, Math.random() < 0.5 ? 'door' : 'out'); return p;
  }
  var t = Math.random() * 0.7, ox = q.ax + (q.dx - q.ax) * t, oz = q.az + (q.dz - q.az) * t; // on the way in: across the lot to the door
  if (!pdClear(players, ox, oz, PD.NEAR * 0.75)) return null;
  p = pdNew(pd, ox, oz); p.door = p.at = q; p.cat = 1; pdGo(p, [q.dx, q.dz], 'in', 0.5 + Math.random() * 0.8); pdFace(p, q.dx, q.dz); return p;
}
function pdDo(pd, p, what) { // what they do next (when a walk off the sidewalk ends, or they've stood long enough)
  var q;
  if (what === 'in') { delete pd.list[p.id]; pd.n--; return; } // gone inside
  if (what === 'edge') { pdOnEdge(p, p.join[0], p.join[1], p.join[2]); p.join = null; p.door = p.at = null; p.cat = 0; p.st = 0; p.v = p.vw; return; }
  if (what === 'door') { q = p.door; pdGo(p, [q.dx, q.dz], 'in', 0.4 + Math.random() * 0.6); return; }
  if (what === 'out') { q = p.door; pdGo(p, [q.ax, q.az], 'edge'); return; }
  if (what === 'wander') { // a park: to another spot and stand a while; or, enough of it, out by the way in
    var g = p.park, n = g.w.length / 2;
    if (--p.legs <= 0 && g.e >= 0) { p.join = [g.e, g.s, g.ab]; pdGo(p, [g.w[g.k * 2], g.w[g.k * 2 + 1], g.ax, g.az], 'edge'); return; }
    var j = Math.floor(Math.random() * n); if (j === p.wj) j = (j + 1) % n; p.wj = j;
    pdGo(p, [g.w[j * 2] + (Math.random() - 0.5) * 4, g.w[j * 2 + 1] + (Math.random() - 0.5) * 4], 'stand'); p.park = g; return;
  }
  if (what === 'stand') { pdStand(p, 5 + Math.random() * 35, 'wander'); return; }
  p.st = 0; p.v = p.vw; if (p.e >= 0) { p.at = null; p.cat = 0; } // stood still a moment (at the school gate, a window): on their way again
}
function pdGoStep(pd, p, dt) { // walking straight to the next point off the sidewalk
  var g = p.go, step = p.v * dt;
  while (g && step > 0) {
    var tx = g.q[g.i * 2], tz = g.q[g.i * 2 + 1], dx = tx - p.x, dz = tz - p.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > step) { p.x += dx / d * step; p.z += dz / d * step; p.r = Math.atan2(dx, dz); return; }
    p.x = tx; p.z = tz; step -= d; if (++g.i * 2 < g.q.length) continue;
    p.go = null; g = null; var then = p.then; p.then = null;
    if (p.pause > 0 && p.st !== 1) { pdStand(p, p.pause, then); p.pause = 0; return; }
    pdDo(pd, p, then); return;
  }
}
function pdScare(pd, x, z, R) { // run from (x, z) for a few seconds: along the sidewalk the way that takes them away, into the shop at hand, across the park
  for (var id in pd.list) {
    var p = pd.list[id]; if (p.st === 2) continue; var d = Math.hypot(p.x - x, p.z - z); if (d > R) continue;
    var run = 4.2 + Math.random() * 1.4;
    if (p.e < 0) { // off the sidewalk
      if (p.door) { pdGo(p, [p.door.dx, p.door.dz], 'in'); }
      else if (p.park) { var g = p.park, bj = 0, bd = -1; for (var j = 0; j < g.w.length / 2; j++) { var dj = Math.hypot(g.w[j * 2] - x, g.w[j * 2 + 1] - z); if (dj > bd) { bd = dj; bj = j; } } pdGo(p, [g.w[bj * 2], g.w[bj * 2 + 1]], 'stand'); }
      else continue;
      p.st = 1; p.t = 6 + Math.random() * 5; p.v = run; p.from = [x, z]; continue;
    }
    var e = TRG.edges[p.e], o = trAt(e, p.d > 0 ? p.s : e.len - p.s, TRG.o), tx = p.d > 0 ? o.tx : -o.tx, tz = p.d > 0 ? o.tz : -o.tz;
    if (tx * (p.x - x) + tz * (p.z - z) < 0) { p.d = -p.d; p.s = e.len - p.s; p.side = -p.side; } // turn round: away from it (same sidewalk)
    p.st = 1; p.t = 6 + Math.random() * 5; p.v = run; p.from = [x, z]; p.then = null; p.at = null; p.cat = 0; // (off from the school gate or the window: walking now)
  }
}
function pedsTick(state, dispatcher, dt, tick) {
  trGraph(); pdGrid();
  var pd = state.pd || (state.pd = { list: {}, n: 0, seq: 0 }), players = state.players, id, p, k, P, hr = trHour(state), f = pdHourF(hr);
  // what frightens them: a player's shot counter going up, the explosions the players report (index.js OP.EVENT)
  for (k in players) { P = players[k]; if (!P.p) continue; var sh = P.p.shots | 0; if (P.pdShots !== undefined && sh !== P.pdShots) pdScare(pd, P.p.x, P.p.z, 45); P.pdShots = sh; }
  if (state.pdBooms) { for (var b = 0; b < state.pdBooms.length; b++) pdScare(pd, state.pdBooms[b][0], state.pdBooms[b][1], state.pdBooms[b][2]); state.pdBooms = null; }
  for (id in pd.list) {
    p = pd.list[id];
    if (p.st === 2) { p.t -= dt; if (p.t <= 0) { delete pd.list[id]; pd.n--; } continue; } // a body, for a while
    if (p.st === 3) { p.t -= dt; if (p.t <= 0) { var then = p.then; p.then = null; pdDo(pd, p, then); } continue; } // standing: then on with what they were doing
    if (p.st === 1) { p.t -= dt; if (p.t <= 0) { p.st = 0; p.v = p.vw; p.from = null; } }
    else if (!p.go && Math.random() < dt / 40) { pdStand(p, 2 + Math.random() * 5, null); continue; } // now and then a pause
    if (p.go) { pdGoStep(pd, p, dt); continue; }
    var s0 = p.s; p.s += p.v * dt;
    var shops = p.st === 0 && PDG.epl[p.e];
    if (shops) { // going past a shop on their side: now and then they stop to look in, or walk in
      var e = TRG.edges[p.e], ab = p.side * p.d, sa = p.d > 0 ? s0 : e.len - s0, sb = p.d > 0 ? Math.min(p.s, e.len) : e.len - Math.min(p.s, e.len), done = false;
      for (var j = 0; j < shops.length && !done; j++) {
        var q = shops[j]; if (q.ab !== ab || (q.s - sa) * (q.s - sb) > 0) continue; var u = Math.random(), pin = 0.18 * f[1] * Math.min(1.5, q.size);
        if (u < pin) { p.door = p.at = q; p.cat = 1; pdGo(p, [q.dx, q.dz], 'in', 0.5 + Math.random() * 0.7); done = true; }
        else if (u < pin + 0.08 * f[1]) { pdPose(p); pdFace(p, q.dx, q.dz); pdStand(p, 3 + Math.random() * 8, null); done = true; }
      }
      if (done) continue;
    }
    var guard = 0;
    while (p.s > TRG.edges[p.e].len && guard++ < 4) { var ov = p.s - TRG.edges[p.e].len, nx = pdNext(p, p.st === 1 ? p.from : null, f); p.e = nx[0]; p.d = nx[1]; p.s = ov; }
    pdPose(p);
  }
  // population: drop the ones nobody is near, top up round each player
  for (id in pd.list) {
    p = pd.list[id]; var near = false;
    for (k in players) { P = players[k]; if (P.p && Math.hypot(P.p.x - p.x, P.p.z - p.z) < PD.DROP) { near = true; break; } }
    if (!near) { delete pd.list[id]; pd.n--; }
  }
  if (tick % 3 === 0) for (k in players) {
    P = players[k]; if (!P.p || P.p.ak) continue; var cnt = 0, cc = [0, 0, 0, 0], c; // ak: flying: nobody to walk past up there
    for (id in pd.list) { p = pd.list[id]; if (p.st !== 2 && Math.hypot(P.p.x - p.x, P.p.z - p.z) < PD.FAR) { cnt++; cc[p.cat]++; } }
    var A = pdArea(P, hr); if (cnt >= A.want || pd.n >= PD.MAX) continue;
    var tw = 0, w = [0, 0, 0, 0]; for (c = 0; c < 4; c++) { w[c] = Math.max(0, A.tt[c] - cc[c]); tw += w[c]; } // what's furthest short
    if (!tw) for (c = 0; c < 4; c++) { w[c] = A.tt[c]; tw += w[c]; }
    var rr = Math.random() * tw; for (c = 0; c < 3; c++) { rr -= w[c]; if (rr <= 0) break; }
    var np = c === 0 ? pdSpawnWalk(pd, A, players) : A.at[c].length ? pdSpawnAt(pd, A.at[c][trPick(A.cp[c], A.ap[c])], players) : null;
    if (np) { pd.list[np.id] = np; pd.n++; }
  }
  // send: each player the people round them
  if (tick % PD.EVERY !== 0) return;
  for (k in players) {
    P = players[k]; if (!P.p) continue; var known = P.pk || (P.pk = {}), mov = [], neu = [], gone = [], seen = {};
    for (id in pd.list) {
      p = pd.list[id]; if (Math.hypot(P.p.x - p.x, P.p.z - p.z) > PD.SEND) continue; seen[id] = 1;
      if (!known[id]) { known[id] = 1; neu.push([p.id, p.look]); }
      mov.push([p.id, Math.round(p.x * 10), Math.round(p.z * 10), Math.round(p.r * 100), p.st, Math.round(p.v * 10)]);
    }
    for (id in known) if (!seen[id]) { gone.push(+id); delete known[id]; }
    if (mov.length || gone.length) send(dispatcher, OP.PEDS, { t: Date.now(), n: neu, c: mov, g: gone }, [P.presence]);
  }
}
function onPedHit(state, P, q) { // a player hurt one of the room's people: enough kills them, and everyone near runs
  var pd = state.pd, p = pd && pd.list[q.id | 0], now = Date.now(); if (!p || p.st === 2 || !P.p || P.dead) return;
  P.phWin = (P.phWin || []).filter(function (t) { return now - t < 1000; }); if (P.phWin.length >= PD.HITS_PER_S) return; P.phWin.push(now);
  if (Math.hypot(P.p.x - p.x, P.p.z - p.z) > 260) return; // the longest gun's reach, with some slack
  p.hp -= Math.max(0, Math.min(300, +q.d || 0));
  if (p.hp <= 0) { p.st = 2; p.t = PD.BODY_S; p.v = 0; p.go = null; pdScare(pd, p.x, p.z, 35); }
  else if (p.st !== 1) pdScare(pd, p.x, p.z, 20);
}
