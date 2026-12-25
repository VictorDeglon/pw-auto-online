// ---------------------------------------------------------------- traffic: the room runs the cars, players only draw them
// The road graph comes from roads.js (built by tools/traffic/build-roads.mjs). Cars live near players: spawned 140-520 m
// out, dropped once they're 700 m from everyone. How many: the road within 520 m of the player, each kind of road at its
// own number of cars per km (TR_DENS: a few on a country lane, many on Poway Road), by the hour of the room's shared sky
// (TR_DAY: busy at the rushes, near empty at 3 am), up to TR.PER. They're kept to that by kind of road: a car on Poway
// Road is soon gone (fast, and straight out of the area) while one on the side streets dawdles about, so a new car goes
// on the kind that's furthest short (a stretch of it picked by length), and one far off on a kind that has too many goes;
// at a junction a car keeps to the road that carries the most. They keep to their lane at the road's speed (up to a tenth over), slow
// for bends to what a driver takes them at (sqrt of ~2.8 m/s² times the radius) and for turns to 10-13 mph, braking for
// both ahead of time; through a turn they follow an arc from their lane into the next road's lane (the client draws
// what it's sent five times a second: a snap at the corner cut across the kerb). They keep their distance and pick a
// turn by how much each road carries. Five times a second each player gets the cars within 560 m: new ones with
// their look, moving ones as numbers, gone ones by id. A player's hit stops a car (and can wreck it); a player who takes a
// car gets it for their own game and it leaves the traffic. deploy.sh joins roads.js + traffic.js + index.js into one module.
var TR = { PER: 36, MAX: 200, NEAR: 140, FAR: 520, DROP: 700, SEND: 560, EVERY: 2, HITS_PER_S: 12, CELL: 50 };
// cars per km at the busiest hour, by road type: motorway, Poway Road and the like, secondary, tertiary, residential,
// service (a one-way carriageway gets 0.6 of it; a residential road with no sidewalk, a country lane, 0.3 a km)
var TR_DENS = [20, 14, 9, 5, 0.8, 0.2];
// how much of that is out, by the hour (0..23; between two hours, in between)
var TR_DAY = [0.25, 0.18, 0.12, 0.1, 0.12, 0.3, 0.6, 0.95, 1, 0.8, 0.7, 0.75, 0.8, 0.78, 0.8, 0.9, 1, 1, 0.9, 0.7, 0.55, 0.45, 0.38, 0.3];
var TR_SPEED = [29, 20, 17, 14, 11, 7]; // m/s by road type (index.html SPEED_T)
var TR_TYPES = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'pickup', 'van', 'sports', 'bus']; // the client gets the index
var TR_ALAT = 2.8, TR_DEC = 2.5; // m/s²: the sideways pull drivers take bends at, and how hard they slow for them
var TRG = null;
function trGraph() {
  if (TRG) return TRG;
  var E = ROADS.e, edges = [], adj = {}, grid = {}, C = 150;
  for (var i = 0; i < E.length; i++) {
    var r = E[i], p = r[6], n = p.length / 2, cum = [0];
    for (var k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot((p[k * 2] - p[k * 2 - 2]) / 10, (p[k * 2 + 1] - p[k * 2 - 1]) / 10));
    var e = { i: i, a: r[0], b: r[1], t: r[2], w: r[3], ow: r[4], v: r[5] ? r[5] * 0.447 : (TR_SPEED[r[2]] || 12), p: p, cum: cum, len: Math.max(cum[n - 1], 0.1), wk: r[7] || null, bend: [] }; // wk: where people walk (tools/traffic/build-roads.mjs)
    for (var k3 = 1; k3 < n - 1; k3++) { // the bends: [distance along, the speed it's taken at], from the heading change over the two segments either side
      var ax = p[k3 * 2] - p[k3 * 2 - 2], az = p[k3 * 2 + 1] - p[k3 * 2 - 1], bx = p[k3 * 2 + 2] - p[k3 * 2], bz = p[k3 * 2 + 3] - p[k3 * 2 + 1];
      var ang = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); if (ang < 0.04) continue;
      var Rr = ((cum[k3] - cum[k3 - 1]) + (cum[k3 + 1] - cum[k3])) / 2 / ang, vc = Math.sqrt(TR_ALAT * Rr); if (vc < e.v * 1.1) e.bend.push([cum[k3], vc]);
    }
    var wk = e.wk, cd = TR_DENS[e.t] || 0; if (e.t === 4 && !(wk && (wk[0] > 0 || wk[1] > 0))) cd = 0.3; if (e.ow) cd *= 0.6;
    e.cd = cd; e.fl = cd * e.v; // cars per km at the busiest hour; what it carries (per km times speed: a junction's turn goes by it)
    edges.push(e); (adj[e.a] || (adj[e.a] = [])).push(i); (adj[e.b] || (adj[e.b] = [])).push(i);
    for (var k2 = 0; k2 < n; k2++) { var key = Math.floor(p[k2 * 2] / 10 / C) + ',' + Math.floor(p[k2 * 2 + 1] / 10 / C), c = grid[key] || (grid[key] = []); if (c[c.length - 1] !== i) c.push(i); }
  }
  // the fine grid: each edge cut into the stretches that fall in each 50 m cell, [edge, from, to] (metres along a -> b),
  // with the cell's cars (per km at the busiest hour, summed); the people (peds.js) add theirs to the same cells
  var F = {}, FC = TR.CELL; // a cell: { p: stretches, c: cars, ct: cars by road type }
  for (var i2 = 0; i2 < edges.length; i2++) {
    var g = edges[i2], gp = g.p, gc = g.cum, last = null, lastK = null;
    for (var k4 = 1; k4 < gc.length; k4++) {
      var L4 = gc[k4] - gc[k4 - 1], ns = Math.max(1, Math.ceil(L4 / 25));
      for (var j4 = 0; j4 < ns; j4++) {
        var s0 = gc[k4 - 1] + L4 * j4 / ns, s1 = gc[k4 - 1] + L4 * (j4 + 1) / ns, u = (j4 + 0.5) / ns;
        var fx = (gp[k4 * 2 - 2] + (gp[k4 * 2] - gp[k4 * 2 - 2]) * u) / 10, fz = (gp[k4 * 2 - 1] + (gp[k4 * 2 + 1] - gp[k4 * 2 - 1]) * u) / 10, fk = trCell(Math.floor(fx / FC), Math.floor(fz / FC));
        if (last && lastK === fk) { last[2] = s1; continue; }
        var cell = F[fk] || (F[fk] = { p: [], c: 0, ct: [0, 0, 0, 0, 0, 0] }); last = [i2, s0, s1]; lastK = fk; cell.p.push(last);
      }
    }
  }
  for (var fk2 in F) { var fc = F[fk2]; for (var q = 0; q < fc.p.length; q++) { var qe = edges[fc.p[q][0]], qc = (fc.p[q][2] - fc.p[q][1]) / 1000 * qe.cd; fc.c += qc; fc.ct[qe.t] += qc; } }
  TRG = { edges: edges, adj: adj, grid: grid, C: C, F: F, o: { x: 0, z: 0, tx: 0, tz: 0 }, o2: { x: 0, z: 0, tx: 0, tz: 0 }, o3: { x: 0, z: 0, tx: 0, tz: 0 } }; return TRG; // o*: trPose's scratch (made here at run time: Nakama freezes objects the module makes at load)
}
function trCell(cx, cz) { return (cx + 4096) * 8192 + cz + 4096; }
function trImul(a, b) { var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff; return (al * bl + (((ah * bl + al * bh) << 16) >>> 0)) | 0; }
function trSkyHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = trImul(h ^ s.charCodeAt(i), 16777619); h = trImul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 12)) >>> 0) / 4294967296; } // index.html skyHash
function trHour(state) { // the hour in this room's sky: one game hour a real minute, each room at its own time (index.html sharedSky)
  var t = Date.now(); if (!state.hr || t - state.hr[0] > 2000) state.hr = [t, (t / 60000 + trSkyHash(String(state.sid || '')) * 24) % 24];
  return state.hr[1];
}
function trDay(T, h) { var i = Math.floor(h) % 24, f = h - Math.floor(h); return T[i] + (T[(i + 1) % 24] - T[i]) * f; }
function trArea(P, h) { // the cars this player should have round them by road type, and where new ones may go (cells 140-520 m out)
  var C = TR.CELL, cx = Math.floor(P.p.x / C), cz = Math.floor(P.p.z / C), hq = Math.floor(h * 4), A = P.trArea;
  if (A && A.cx === cx && A.cz === cz && A.hq === hq) return A;
  var f = trDay(TR_DAY, h), r = Math.ceil(TR.FAR / C), tot = 0, tt = [0, 0, 0, 0, 0, 0], acc = [0, 0, 0, 0, 0, 0], cum = [[], [], [], [], [], []], cells = [[], [], [], [], [], []], t;
  for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) {
    var d = Math.sqrt(a * a + b * b) * C; if (d > TR.FAR) continue; var cell = TRG.F[trCell(cx + a, cz + b)]; if (!cell || !cell.c) continue;
    tot += cell.c; for (t = 0; t < 6; t++) { var ct = cell.ct[t]; if (!ct) continue; tt[t] += ct; if (d >= TR.NEAR) { acc[t] += ct; cum[t].push(acc[t]); cells[t].push(cell); } }
  }
  var raw = tot * f, k = raw > TR.PER ? TR.PER / raw : 1, want = raw * k; want = Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0);
  for (t = 0; t < 6; t++) tt[t] *= f * k; // the cars wanted on each kind
  A = P.trArea = { cx: cx, cz: cz, hq: hq, want: want, raw: raw, tt: tt, acc: acc, cum: cum, cells: cells }; return A;
}
function trPick(cum, acc) { var r = Math.random() * acc, lo = 0, hi = cum.length - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return lo; }
function trAt(e, d, o) {
  d = Math.max(0, Math.min(e.len, d)); var c = e.cum, lo = 0, hi = c.length - 1;
  while (hi - lo > 1) { var m = (lo + hi) >> 1; if (c[m] <= d) lo = m; else hi = m; }
  var p = e.p, L = (c[hi] - c[lo]) || 0.001, t = (d - c[lo]) / L, ax = p[lo * 2] / 10, az = p[lo * 2 + 1] / 10, bx = p[hi * 2] / 10, bz = p[hi * 2 + 1] / 10, l = Math.hypot(bx - ax, bz - az) || 1;
  o.x = ax + (bx - ax) * t; o.z = az + (bz - az) * t; o.tx = (bx - ax) / l; o.tz = (bz - az) / l; return o;
}
function trLane(e) { return e.ow ? (e.w > 10 ? 2 : 0) : Math.max(1.6, Math.min(3.6, e.w * 0.22)); } // index.html laneOff
function trLanePos(ei, d, s, o) { // the lane's point s metres along edge ei driven in direction d (o.tx, o.tz: the way it goes)
  var e = TRG.edges[ei]; trAt(e, d > 0 ? s : e.len - s, o); if (d < 0) { o.tx = -o.tx; o.tz = -o.tz; }
  var off = trLane(e); o.x -= o.tz * off; o.z += o.tx * off; return o;
}
function trTurn(car) { // the turn at the end of this edge: [heading change (+ right), the speed it's taken at, arc metres on each side]
  var e = TRG.edges[car.e], nx = car.nx; if (!nx) return null;
  var a = trLanePos(car.e, car.d, e.len, TRG.o2), b = trLanePos(nx[0], nx[1], 0, TRG.o3), ang = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
  if (nx[0] === car.e) return [Math.PI, 3, 0]; // turning round at a dead end
  var A = Math.abs(ang); if (A < 0.2) return [ang, TRG.edges[nx[0]].v, 0];
  var left = ang < 0, Rr = Math.min(60, (left ? 12 : 7) * (Math.PI / 2) / A); // a left turn swings wider than a right
  var B = Math.max(0, Math.min(Rr * Math.tan(Math.min(A, 2.6) / 2), e.len * 0.4, TRG.edges[nx[0]].len * 0.4, 9));
  return [ang, Math.min(TRG.edges[nx[0]].v, Math.sqrt(TR_ALAT * Rr)), B];
}
function trPose(car) {
  var e = TRG.edges[car.e], B = car.turn ? car.turn[2] : 0;
  if (B > 0 && car.s > e.len - B) { // on the arc into the next road: from the lane B before the corner, round it, to the next lane B after
    var u = Math.min(1, (car.s - (e.len - B)) / (2 * B)), p0 = trLanePos(car.e, car.d, e.len - B, TRG.o), x0 = p0.x, z0 = p0.z;
    var pe = trLanePos(car.e, car.d, e.len, TRG.o2), ex = pe.x, ez = pe.z, p2 = trLanePos(car.nx[0], car.nx[1], B, TRG.o3), x2 = p2.x, z2 = p2.z, ps = trLanePos(car.nx[0], car.nx[1], 0, TRG.o2);
    var cx = (ex + ps.x) / 2, cz = (ez + ps.z) / 2, w = 1 - u;
    car.x = w * w * x0 + 2 * w * u * cx + u * u * x2; car.z = w * w * z0 + 2 * w * u * cz + u * u * z2;
    car.r = Math.atan2(2 * w * (cx - x0) + 2 * u * (x2 - cx), 2 * w * (cz - z0) + 2 * u * (z2 - cz)); return;
  }
  var o = trLanePos(car.e, car.d, car.s, TRG.o); car.x = o.x; car.z = o.z; car.r = Math.atan2(o.tx, o.tz);
}
function trNext(car) { // a turn at the junction ahead, by what each road carries (straight on a bit more); a dead end turns round (unless one-way)
  var e = TRG.edges[car.e], node = car.d > 0 ? e.b : e.a, opts = TRG.adj[node] || [], ch = [], tw = 0, ep = e.p, m = ep.length;
  var hx = car.d > 0 ? ep[m - 2] - ep[m - 4] : ep[0] - ep[2], hz = car.d > 0 ? ep[m - 1] - ep[m - 3] : ep[1] - ep[3], hl = Math.sqrt(hx * hx + hz * hz) || 1;
  for (var i = 0; i < opts.length; i++) {
    var ei = opts[i]; if (ei === car.e) continue; var n = TRG.edges[ei], dir = n.a === node ? 1 : -1; if (n.ow && dir < 0) continue;
    var np = n.p, nm = np.length, nx = dir > 0 ? np[2] - np[0] : np[nm - 4] - np[nm - 2], nz = dir > 0 ? np[3] - np[1] : np[nm - 3] - np[nm - 1], cs = (hx * nx + hz * nz) / hl / (Math.sqrt(nx * nx + nz * nz) || 1);
    var w = (n.fl + 0.5) * (cs > 0.85 ? 1.6 : 1); ch.push([ei, dir, w]); tw += w;
  }
  if (!ch.length) return e.ow ? null : [car.e, -car.d];
  var r = Math.random() * tw; for (var j = 0; j < ch.length; j++) { r -= ch[j][2]; if (r <= 0) return ch[j]; } return ch[0];
}
function trSpawn(tr, A, players, t) { // on a stretch of road of type t 140-520 m out, picked by length
  if (!A.cells[t].length) return null;
  for (var tries = 0; tries < 6; tries++) {
    var cell = A.cells[t][trPick(A.cum[t], A.acc[t])], r = Math.random() * cell.ct[t], pc = null;
    for (var q = 0; q < cell.p.length; q++) { pc = cell.p[q]; var pe = TRG.edges[pc[0]]; if (pe.t !== t) continue; r -= (pc[2] - pc[1]) / 1000 * pe.cd; if (r <= 0) break; }
    var ei = pc[0], e = TRG.edges[ei], sab = pc[1] + Math.random() * (pc[2] - pc[1]), dd = e.ow || Math.random() < 0.5 ? 1 : -1;
    var car = { id: ++tr.seq, e: ei, d: dd, s: dd > 0 ? sab : e.len - sab, v: 0, k: 0.88 + Math.random() * 0.2, // k: how this driver takes the limit (each road's own: it was the first road's for life, so a car from a 45 mph road did 45 down every side street)
      ty: Math.floor(Math.random() * TR_TYPES.length), ti: Math.floor(Math.random() * 16), md: Math.floor(Math.random() * 8), hp: 100, stop: 0, x: 0, z: 0, r: 0 };
    if (TR_TYPES[car.ty] === 'bus' && e.t > 3) car.ty = 0; // buses keep to the bigger roads
    trPose(car);
    var close = false; for (var k in players) { var P = players[k]; if (P.p && Math.hypot(P.p.x - car.x, P.p.z - car.z) < TR.NEAR * 0.8) { close = true; break; } }
    if (close) continue;
    car.v = e.v * car.k * 0.7; tr.cars[car.id] = car; tr.n++; return car;
  }
  return null;
}
function trafficTick(state, dispatcher, dt, tick) {
  trGraph();
  var tr = state.tr || (state.tr = { cars: {}, n: 0, seq: 0, booms: [] }), players = state.players, id, car, k, P;
  // drive: cars on the same road and direction keep their distance from the one ahead
  var lanes = {};
  for (id in tr.cars) { car = tr.cars[id]; var key = car.e + ':' + car.d; (lanes[key] || (lanes[key] = [])).push(car); }
  for (var lk in lanes) {
    var list = lanes[lk]; list.sort(trBySpot);
    for (var i = 0; i < list.length; i++) {
      car = list[i]; var e = TRG.edges[car.e], want = e.v * car.k;
      if (car.stop > 0) { car.stop -= dt; want = 0; }
      var ahead = list[i + 1]; if (ahead) want = Math.min(want, Math.max(0, (ahead.s - car.s - 7) * 0.9));
      if (car.nx === undefined) { car.nx = trNext(car); car.turn = trTurn(car); } // the turn ahead is chosen on the way in: it's slowed for in time
      var T = car.turn, B = T ? T[2] : 0, toEnd = e.len - B - car.s;
      if (T) want = Math.min(want, Math.sqrt(T[1] * T[1] + 2 * TR_DEC * Math.max(0, toEnd))); // slow for the turn
      else want = Math.min(want, Math.sqrt(2 * TR_DEC * Math.max(0, e.len - car.s))); // a one-way dead end: stop at it
      for (var bi = 0; bi < e.bend.length; bi++) { var bd = car.d > 0 ? e.bend[bi][0] - car.s : e.len - e.bend[bi][0] - car.s; if (bd > -4 && bd < 160) want = Math.min(want, Math.sqrt(e.bend[bi][1] * e.bend[bi][1] + 2 * TR_DEC * Math.max(0, bd))); } // and for the bends ahead
      car.v += Math.max(-7 * dt, Math.min(3 * dt, want - car.v)); if (car.v < 0) car.v = 0;
      car.s += car.v * dt;
      while (car.s > TRG.edges[car.e].len + (car.turn ? car.turn[2] : 0)) {
        var ov = car.s - TRG.edges[car.e].len, nx = car.nx;
        if (!nx) { car.s = TRG.edges[car.e].len; car.v = 0; break; }
        car.e = nx[0]; car.d = nx[1]; car.s = ov; car.nx = undefined; car.turn = null;
        car.nx = trNext(car); car.turn = trTurn(car);
      }
      trPose(car);
    }
  }
  // population: drop cars nobody is near, top up around each player
  for (id in tr.cars) {
    car = tr.cars[id]; var near = false;
    for (k in players) { P = players[k]; if (P.p && Math.hypot(P.p.x - car.x, P.p.z - car.z) < TR.DROP) { near = true; break; } }
    if (!near) { delete tr.cars[id]; tr.n--; }
  }
  if (tick % 5 === 0) {
    var hr = trHour(state);
    for (k in players) {
      P = players[k]; if (!P.p) continue; var cnt = 0, A = trArea(P, hr), ct = [0, 0, 0, 0, 0, 0], far = [null, null, null, null, null, null], fd = [0, 0, 0, 0, 0, 0], t;
      for (id in tr.cars) { car = tr.cars[id]; var cd2 = Math.hypot(P.p.x - car.x, P.p.z - car.z), et = TRG.edges[car.e].t; if (cd2 < TR.FAR) { cnt++; ct[et]++; } if (cd2 > 420 && cd2 > fd[et]) { fd[et] = cd2; far[et] = car; } }
      if (cnt < A.want && tr.n < TR.MAX) { // the kind of road furthest short
        var tw = 0, w = [0, 0, 0, 0, 0, 0]; for (t = 0; t < 6; t++) { w[t] = Math.max(0, A.tt[t] - ct[t]); tw += w[t]; }
        if (!tw) for (t = 0; t < 6; t++) { w[t] = A.tt[t]; tw += w[t]; }
        var rr = Math.random() * tw; for (t = 0; t < 5; t++) { rr -= w[t]; if (rr <= 0) break; }
        trSpawn(tr, A, players, t);
      } else { // too many on a kind (they drove into the side streets, night fell, they drove out of town): one far off goes
        var bt = -1, bx = 0; for (t = 0; t < 6; t++) { var ex = ct[t] - A.tt[t] * 1.3 - 1; if (far[t] && ex > bx) { bx = ex; bt = t; } }
        if (bt < 0 && cnt > A.want * 1.3 + 2) for (t = 0; t < 6; t++) if (far[t] && (bt < 0 || fd[t] > fd[bt])) bt = t;
        var gone = bt >= 0 ? far[bt] : null, keep = false;
        if (gone) for (var k5 in players) { var Q = players[k5]; if (Q !== P && Q.p && Math.hypot(Q.p.x - gone.x, Q.p.z - gone.z) < 420) { keep = true; break; } }
        if (gone && !keep) { delete tr.cars[gone.id]; tr.n--; }
      }
    }
  }
  // send: each player the cars around them
  if (tick % TR.EVERY !== 0) return;
  var booms = tr.booms; tr.booms = [];
  for (k in players) {
    P = players[k]; if (!P.p) continue; var known = P.tk || (P.tk = {}), mov = [], neu = [], gone = [], seen = {};
    for (id in tr.cars) {
      car = tr.cars[id]; if (Math.hypot(P.p.x - car.x, P.p.z - car.z) > TR.SEND) continue; seen[id] = 1;
      if (!known[id]) { known[id] = 1; neu.push([car.id, car.ty, car.ti, car.md]); }
      mov.push([car.id, Math.round(car.x * 10), Math.round(car.z * 10), Math.round(car.r * 100), Math.round(car.v * 10)]);
    }
    for (id in known) if (!seen[id]) { gone.push(+id); delete known[id]; }
    var bm = []; for (var b = 0; b < booms.length; b++) if (Math.hypot(P.p.x - booms[b][1], P.p.z - booms[b][2]) < TR.SEND) bm.push(booms[b]);
    if (mov.length || gone.length || bm.length) send(dispatcher, OP.TRAFFIC, { t: Date.now(), n: neu, c: mov, g: gone, x: bm }, [P.presence]);
  }
}
function trBySpot(a, b) { return a.s - b.s; }
function onCarHit(state, P, q) { // a player's car or gun hit a traffic car: it stops, and enough damage wrecks it
  var tr = state.tr, car = tr && tr.cars[q.id | 0], now = Date.now(); if (!car || !P.p || P.dead) return;
  P.thWin = (P.thWin || []).filter(function (t) { return now - t < 1000; }); if (P.thWin.length >= TR.HITS_PER_S) return; P.thWin.push(now);
  if (Math.hypot(P.p.x - car.x, P.p.z - car.z) > 60) return;
  var dmg = Math.max(0, Math.min(150, +q.d || 0)); car.hp -= dmg; car.stop = Math.max(car.stop, 2 + Math.min(5, dmg / 15)); car.v = Math.min(car.v * 0.2, 1.5); // a hit stops it
  if (car.hp <= 0) { tr.booms.push([car.id, car.x, car.z, car.r, car.ty, car.ti, car.md]); delete tr.cars[car.id]; tr.n--; }
}
function onCarTake(state, P, q) { // a player took this car: it's theirs now, out of the traffic for everyone
  var tr = state.tr, car = tr && tr.cars[q.id | 0]; if (!car || !P.p || P.dead) return;
  if (Math.hypot(P.p.x - car.x, P.p.z - car.z) > 12) return;
  delete tr.cars[car.id]; tr.n--;
}
