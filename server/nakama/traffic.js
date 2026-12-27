// ---------------------------------------------------------------- traffic: the room runs the cars, players only draw them
// The road graph comes from roads.js (built by tools/traffic/build-roads.mjs). Cars live near players: spawned 140-520 m
// out, dropped once they're 700 m from everyone. How many: the road within 520 m of the player, each kind of road at its
// own number of cars per km (TR_DENS: a few on a country lane, many on Poway Road), by the hour of the room's shared sky
// (TR_DAY: busy at the rushes, near empty at 3 am), up to TR.PER. They're kept to that by kind of road: a car on Poway
// Road is soon gone (fast, and straight out of the area) while one on the side streets dawdles about, so a new car goes
// on the kind that's furthest short (a stretch of it picked by length), and one far off on a kind that has too many goes;
// at a junction a car keeps to the road that carries the most. They keep to one of the road's real lanes
// (the map's, as the game paints them: the turn lanes and the ones cut into a median too), move over for the turn ahead, make no
// turn that's banned there, and go at the road's speed (up to a tenth over), slow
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
    var e = { i: i, a: r[0], b: r[1], t: r[2], w: r[3], ow: r[4], v: r[5] ? r[5] * 0.447 : (TR_SPEED[r[2]] || 12), p: p, cum: cum, len: Math.max(cum[n - 1], 0.1), wk: r[7] || null, bend: [], L: r[8] && r[8].length ? trLanes(r[8]) : null, R: r[9] && r[9].length ? trLanes(r[9]) : null }; // wk: where people walk (tools/traffic/build-roads.mjs)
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
  var ban = {}, nt = ROADS.nt || []; for (var b9 = 0; b9 < nt.length; b9++) ban[nt[b9].join(':')] = 1; // [edge, node, edge] no turn there
  TRG = { edges: edges, adj: adj, ban: ban, grid: grid, C: C, F: F, o: { x: 0, z: 0, tx: 0, tz: 0 }, o2: { x: 0, z: 0, tx: 0, tz: 0 }, o3: { x: 0, z: 0, tx: 0, tz: 0 } }; return TRG; // o*: trPose's scratch (made here at run time: Nakama freezes objects the module makes at load)
}
function trLanes(a) { var o = []; for (var i = 0; i < a.length; i++) o.push({ o: a[i][0] / 100, t: a[i][1] || '', pk: a[i][2] || 0 }); return o; } // pk: how far before the junction a median's turn lane is cut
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
// ---- lanes: e.L along the edge, e.R against it, from the driver's left (roads.js); car.ln the one it's in, car.o how far right of the
// road's line it is (it eases across to its lane)
function trDirLanes(e, d) { var L = d > 0 ? e.L : e.R; if (L) return L; var q = d > 0 ? 'fL' : 'fR'; return e[q] || (e[q] = [{ o: e.ow ? (e.w > 10 ? 2 : 0) : Math.max(1.6, Math.min(3.6, e.w * 0.22)), t: '', pk: 0 }]); } // (a graph with no lanes in it: one, by the width)
function trAllows(L, k, mv) { // src/world/lanes.js laneAllows: may a car in this lane go S, L, R or U
  var t = L[k].t, i; if (t === 'M') return mv === 'S'; if (t) return mv === 'S' ? t.indexOf('T') >= 0 : mv === 'U' ? t.indexOf('U') >= 0 || t.indexOf('L') >= 0 : t.indexOf(mv) >= 0;
  if (mv === 'S') return true; var other = mv === 'U' ? 'L' : mv; for (i = 0; i < L.length; i++) if (L[i].t && L[i].t.indexOf(other) >= 0) return false;
  return mv === 'R' ? k === L.length - 1 : k === 0;
}
function trLaneFor(L, k, mv) { if (k < L.length && trAllows(L, k, mv)) return k; var b = -1, bd = 99, i; for (i = 0; i < L.length; i++) if (trAllows(L, i, mv) && Math.abs(i - k) < bd) { bd = Math.abs(i - k); b = i; } return b < 0 ? Math.min(k, L.length - 1) : b; }
function trLaneAt(L, off, want) { // the lane to come into a road in: the nearest to where the car is (never a median's turn lane); after a turn the near side's
  var b = -1, bd = 1e9, i; for (i = 0; i < L.length; i++) { if (L[i].pk) continue; if (want === 'R') { b = i; continue; } if (want === 'L' || want === 'U') { if (b < 0) b = i; continue; } var d = Math.abs(L[i].o - off); if (d < bd) { bd = d; b = i; } }
  return b < 0 ? 0 : b;
}
function trLanePos(ei, d, s, off, o) { // the point off metres right of edge ei's line, s metres along it as it's driven in direction d (o.tx, o.tz: the way it goes)
  var e = TRG.edges[ei]; trAt(e, d > 0 ? s : e.len - s, o); if (d < 0) { o.tx = -o.tx; o.tz = -o.tz; }
  o.x -= o.tz * off; o.z += o.tx * off; return o;
}
// the turn at the end of this edge: { a: heading change (+ right), v: the speed it's taken at, i: metres along this edge where the arc leaves
// its lane, o: metres along the next where it comes into that one, L: the arc's length, ln, off: the lane there, and the arc itself }. The
// arc runs between the two lanes' own lines, round the point where they cross: into the near lane of a wide road it starts well back
function trTurn(car) {
  var e = TRG.edges[car.e], nx = car.nx; if (!nx) return null; var n = TRG.edges[nx[0]], NL = trDirLanes(n, nx[1]), own = trDirLanes(e, car.d);
  var a = trLanePos(car.e, car.d, e.len, 0, TRG.o2), b = trLanePos(nx[0], nx[1], 0, 0, TRG.o3), ang = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz), A = Math.abs(ang);
  var mv = nx[0] === car.e ? 'U' : ang < -2.5 ? 'U' : ang < -0.6 ? 'L' : ang > 0.6 ? 'R' : 'S', ln = trLaneFor(own, car.ln, mv), off = own[ln].o, nl = trLaneAt(NL, off, mv), no = NL[nl].o;
  var T = { a: ang, v: n.v, i: e.len, o: 0, L: 0, mv: mv, ln: ln, nl: nl, off: off, no: no };
  if (A < 0.2 && mv !== 'U') return T;
  if (mv === 'U' && A > 2.9) { T.v = 3; var w = Math.max(4, off + no); T.i = Math.max(e.len * 0.5, e.len - w * 0.6); T.o = Math.min(n.len * 0.4, w * 0.6); } // round and back: a half circle across the end
  else {
    var left = ang < 0, Rr = Math.min(60, (left ? 12 : 7) * (Math.PI / 2) / A), sn = Math.sin(ang), k1, k2, tl = Rr * Math.tan(Math.min(A, 2.6) / 2); // a left turn swings wider than a right
    var px = b.x - b.tz * no - (a.x - a.tz * off), pz = b.z + b.tx * no - (a.z + a.tx * off); k1 = (px * b.tz - pz * b.tx) / sn; k2 = (px * a.tz - pz * a.tx) / sn; // where the two lanes' lines cross: metres past this edge's end, and past the next one's start
    if (Math.abs(k1) > 30 || Math.abs(k2) > 30) k1 = k2 = 0; if (left) tl = Math.max(tl, k1, -k2);
    T.v = Math.min(n.v, Math.sqrt(TR_ALAT * Rr)); T.i = Math.min(e.len, Math.max(e.len * 0.5, e.len + k1 - tl)); T.o = Math.max(0, Math.min(n.len * 0.45, k2 + tl));
  }
  trLanePos(car.e, car.d, T.i, off, a); trLanePos(nx[0], nx[1], T.o, no, b); T.x0 = a.x; T.z0 = a.z; T.x2 = b.x; T.z2 = b.z; var cr = a.tx * b.tz - a.tz * b.tx, dx = b.x - a.x, dz = b.z - a.z, D = Math.sqrt(dx * dx + dz * dz), u = Math.abs(cr) > 0.15 ? (dx * b.tz - dz * b.tx) / cr : -1;
  if (mv === 'U' && A > 2.9) { T.tx = a.tx; T.tz = a.tz; T.L = Math.max(6, D * 1.6); T.U = Math.max(4, D * 0.9); } // (a bulge past the end: two control points)
  else { if (!(u > 0) || u > D) u = D / 2; T.cx = a.x + a.tx * u; T.cz = a.z + a.tz * u; var v2 = Math.sqrt((b.x - T.cx) * (b.x - T.cx) + (b.z - T.cz) * (b.z - T.cz)); T.L = Math.max(0.5, (2 * D + u + v2) / 3); } // (a quadratic's length, near enough)
  return T;
}
function trPose(car) {
  var T = car.turn;
  if (T && T.L && car.s > T.i) { // on the arc from this lane into the next road's
    var u = Math.min(1, (car.s - T.i) / T.L), w = 1 - u, dx, dz;
    if (T.U) { var ax = T.x0 + T.tx * T.U, az = T.z0 + T.tz * T.U, bx = T.x2 + T.tx * T.U, bz = T.z2 + T.tz * T.U; car.x = w * w * w * T.x0 + 3 * w * w * u * ax + 3 * w * u * u * bx + u * u * u * T.x2; car.z = w * w * w * T.z0 + 3 * w * w * u * az + 3 * w * u * u * bz + u * u * u * T.z2;
      dx = w * w * (ax - T.x0) + 2 * w * u * (bx - ax) + u * u * (T.x2 - bx); dz = w * w * (az - T.z0) + 2 * w * u * (bz - az) + u * u * (T.z2 - bz); }
    else { car.x = w * w * T.x0 + 2 * w * u * T.cx + u * u * T.x2; car.z = w * w * T.z0 + 2 * w * u * T.cz + u * u * T.z2; dx = w * (T.cx - T.x0) + u * (T.x2 - T.cx); dz = w * (T.cz - T.z0) + u * (T.z2 - T.cz); }
    car.r = Math.atan2(dx, dz); return;
  }
  var o = trLanePos(car.e, car.d, car.s, car.o, TRG.o); car.x = o.x; car.z = o.z; car.r = Math.atan2(o.tx, o.tz) - (car.sl || 0); // (sl: the angle it's crossing to another lane at)
}
// which lane it's in, and across to it: over for the turn ahead in good time (into a median's turn lane where that starts), the arc leaves from there
function trSteer(car, e, dt) {
  var L = trDirLanes(e, car.d), T = car.turn, rem = e.len - car.s, was = car.ln; if (car.ln >= L.length) car.ln = L.length - 1;
  if (T && car.ln !== T.ln && !(T.L && car.s > T.i)) { var pk = L[T.ln].pk; if (pk ? rem < pk + 4 : rem < 220) car.ln = T.ln; else if (pk && rem < 220) { var q = T.ln; while (q < L.length - 1 && L[q].pk) q++; car.ln = q; } }
  var go = L[car.ln].o - car.o, most = Math.min(Math.max(car.v, 0) * 0.14, 1.9) * dt, mv = Math.max(-most, Math.min(most, go)); car.o += mv; car.sl = car.v > 1 && dt > 0 ? Math.max(-0.16, Math.min(0.16, mv / dt / car.v)) : 0;
  return was !== car.ln;
}
function trNext(car) { // a turn at the junction ahead, by what each road carries (straight on a bit more); a dead end turns round (unless one-way)
  var e = TRG.edges[car.e], node = car.d > 0 ? e.b : e.a, opts = TRG.adj[node] || [], ch = [], tw = 0, ep = e.p, m = ep.length;
  var hx = car.d > 0 ? ep[m - 2] - ep[m - 4] : ep[0] - ep[2], hz = car.d > 0 ? ep[m - 1] - ep[m - 3] : ep[1] - ep[3], hl = Math.sqrt(hx * hx + hz * hz) || 1;
  for (var i = 0; i < opts.length; i++) {
    var ei = opts[i]; if (ei === car.e) continue; var n = TRG.edges[ei], dir = n.a === node ? 1 : -1; if (n.ow && dir < 0 || TRG.ban[car.e + ':' + node + ':' + ei]) continue;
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
      ty: Math.floor(Math.random() * TR_TYPES.length), ti: Math.floor(Math.random() * 16), md: Math.floor(Math.random() * 8), hp: 100, stop: 0, x: 0, z: 0, r: 0, ln: 0, o: 0, sl: 0 };
    var sL = trDirLanes(e, dd), sf = 0; while (sf < sL.length - 1 && sL[sf].pk) sf++; car.ln = sf + Math.floor(Math.random() * (sL.length - sf)); car.o = sL[car.ln].o; // in any of its lanes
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
  for (id in tr.cars) { car = tr.cars[id]; var key = car.e + ':' + car.d + ':' + car.ln; (lanes[key] || (lanes[key] = [])).push(car); }
  for (var lk in lanes) {
    var list = lanes[lk]; list.sort(trBySpot);
    for (var i = 0; i < list.length; i++) {
      car = list[i]; var e = TRG.edges[car.e], want = e.v * car.k;
      if (car.stop > 0) { car.stop -= dt; want = 0; }
      var ahead = list[i + 1]; if (ahead) want = Math.min(want, Math.max(0, (ahead.s - car.s - 7) * 0.9));
      if (car.nx === undefined) { car.nx = trNext(car); car.turn = trTurn(car); } // the turn ahead is chosen on the way in: it's slowed for in time
      var T = car.turn, toEnd = T ? T.i - car.s : 0;
      if (T) want = Math.min(want, Math.sqrt(T.v * T.v + 2 * TR_DEC * Math.max(0, toEnd))); // slow for the turn
      else want = Math.min(want, Math.sqrt(2 * TR_DEC * Math.max(0, e.len - car.s))); // a one-way dead end: stop at it
      for (var bi = 0; bi < e.bend.length; bi++) { var bd = car.d > 0 ? e.bend[bi][0] - car.s : e.len - e.bend[bi][0] - car.s; if (bd > -4 && bd < 160) want = Math.min(want, Math.sqrt(e.bend[bi][1] * e.bend[bi][1] + 2 * TR_DEC * Math.max(0, bd))); } // and for the bends ahead
      car.v += Math.max(-7 * dt, Math.min(3 * dt, want - car.v)); if (car.v < 0) car.v = 0;
      car.s += car.v * dt;
      trSteer(car, e, dt); if (car.turn && car.turn.L && car.s <= car.turn.i && Math.abs(car.o - car.turn.off) > 0.05 && car.turn.i - car.s < 1.5) { car.o = car.turn.off; } // (the last centimetres before the arc)
      while (car.s > (car.turn ? car.turn.i + car.turn.L : TRG.edges[car.e].len)) {
        T = car.turn; if (!car.nx) { car.s = TRG.edges[car.e].len; car.v = 0; break; }
        var ov = car.s - T.i - T.L, line = trLanePos(car.e, car.d, TRG.edges[car.e].len, T.L ? T.off : car.o, TRG.o), lx = line.x, lz = line.z; car.e = car.nx[0]; car.d = car.nx[1]; car.s = T.o + ov; car.nx = undefined; car.turn = null; car.ln = T.nl;
        if (T.L) car.o = T.no; else { var st = trLanePos(car.e, car.d, 0, 0, TRG.o); car.o = (lz - st.z) * st.tx - (lx - st.x) * st.tz; } // (straight on: it carries on from where it was across the road, and eases into the lane)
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
