// Parking lots: painted stalls in every lot OpenStreetMap maps (area kind 2), parked cars that fill them by time of
// day, and traffic that uses them: cars turn in off the street, drive the aisle, pull into a stall and the driver walks
// off; later someone walks back, backs out and drives away into traffic.
//   const PARK = createParking(hooks)   PARK.build(areas)   PARK.update(dt, focus)   PARK.stalls
// hooks: { THREE, paint(x, z, tx, tz, len, wid), onRoad(x, z, m), blocked(x, z, r), nearestRoad(x, z), heightAt,
//          spawnParked(x, z, rot, stall), traffic(near), makeDriverWalk(v, stall), toRail(v), vehicles(), cap, busy(x, z), hour(),
//          surface(poly) (the lot's asphalt), island(x, z, ux, uz, len, wid) (a curbed planter), tree(x, z, rnd), pole(x, z),
//          drive(x0, z0, x1, z1, wid) (the apron from the street into the lot) }
// Each lot is paved; each double row of stalls ends in a curbed, planted island with a tree and a light at each end,
// lights stand down the long rows, and a concrete apron crosses the walk where cars come in from the street.
import { pause } from '../pause.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)
const SW = 2.7, SD = 5.4, AISLE = 7, MODULE = SD * 2 + AISLE;

function pip(x, z, f) { let ins = false; const n = f.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = f[i * 2], zi = f[i * 2 + 1], xj = f[j * 2], zj = f[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }
function area(f) { let s = 0; const n = f.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) s += (f[j * 2] + f[i * 2]) * (f[j * 2 + 1] - f[i * 2 + 1]); return Math.abs(s) / 2; }
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function createParking(H) {
  const lots = [], paved = [], stalls = [], grid = new Map(), G = 120, LOOKING = [];
  const gkey = (x, z) => Math.floor(x / G) * 100000 + Math.floor(z / G);
  // ---- layout: rows along the lot's longest edge; back-to-back stall rows with an aisle between each pair
  function layout(poly, li, hand, inside, whose) { // hand: a town's own outline, laid before the map's; inside: the outline it lies in, which is paved already
    const n = poly.length / 2; let best = 0, ux = 1, uz = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = poly[j * 2] - poly[i * 2], dz = poly[j * 2 + 1] - poly[i * 2 + 1], L = hyp(dx, dz); if (L > best) { best = L; ux = dx / L; uz = dz / L; } }
    const bx = poly.filter((_, i) => !(i & 1)), bz = poly.filter((_, i) => i & 1), bx0 = Math.min(...bx), bx1 = Math.max(...bx), bz0 = Math.min(...bz), bz1 = Math.max(...bz), vx = -uz, vz = ux; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let i = 0; i < n; i++) { const u = poly[i * 2] * ux + poly[i * 2 + 1] * uz, v = poly[i * 2] * vx + poly[i * 2 + 1] * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    // two outlines of one car park (the map's and a town's): the one laid first keeps it, the other fills only what is left, an aisle's width off
    const others = paved.filter(q => q.whose !== whose && q.b[0] < bx1 && q.b[2] > bx0 && q.b[1] < bz1 && q.b[3] > bz0), taken = lots.filter(l => l.b[0] < bx1 && l.b[2] > bx0 && l.b[1] < bz1 && l.b[3] > bz0 && l.stalls.some(s => pip(s.x, s.z, poly))).flatMap(l => l.stalls), held = (x, z) => others.some(q => pip(x, z, q.poly)) || taken.some(s => Math.abs(s.x - x) < 9 && Math.abs(s.z - z) < 9 && hyp(s.x - x, s.z - z) < 9);
    const single = hand && v1 - v0 < SD + 2.2 && v1 - v0 > 4.4, SD1 = single ? Math.min(SD, v1 - v0) : SD, mu = single ? 0 : 1, mv = single ? (v1 - v0 - SD1) / 2 : 0.5, um = (u0 + u1) / 2, open = v => { const x = um * ux + v * vx, z = um * uz + v * vz; return inside && pip(x, z, inside) && !lots.some(l => x > l.b[0] - 3 && x < l.b[2] + 3 && z > l.b[1] - 3 && z < l.b[3] + 3 && l.stalls.some(s => hyp(s.x - x, s.z - z) < 3)); }, way = single && !open(v0 - 3.5) && open(v1 + 3.5) ? 1 : 0; // a single row drawn by hand is all stalls, no margin round it; way: the side its cars come from
    const lot = { li, poly, b: [bx0, bz0, bx1, bz1], ux, uz, vx, vz, stalls: [], cx: 0, cz: 0, entry: null }; let cn = 0;
    const P = (u, v) => [u * ux + v * vx, u * uz + v * vz], R = rng(li * 7919 + 13), inLot = (u, v) => { const [x, z] = P(u, v); return pip(x, z, poly) && !H.onRoad(x, z, 0.5) && !H.blocked(x, z, 0.8) && !held(x, z); };
    if (H.surface && !inside) H.surface(poly);
    if (hand === 2) { paved.push({ poly, b: lot.b, whose }); return; }
    for (let v = v0 + mv; v + SD1 <= v1 + 0.01; v += MODULE) {
      const nose = new Set(); let ra = 1e9, rb = -1e9; // the module's stalls along u, both rows: its ends get islands
      for (const side of single ? [way] : [0, 1]) { // the two back-to-back rows of this module; cars nose toward the shared back line
        const row = new Set(), vr = v + (single ? 0 : side * SD), aisleV = side ? vr + SD + AISLE / 2 : vr - AISLE / 2;
        const fits = []; for (let u = u0 + mu; u + SW <= u1 - mu + 0.01; u += SW) {
          const e = 0.05, [cx, cz] = P(u + SW / 2, vr + SD1 / 2);
          fits.push([P(u + e, vr + e), P(u + SW - e, vr + e), P(u + e, vr + SD1 - e), P(u + SW - e, vr + SD1 - e)].every(([x, z]) => pip(x, z, poly)) && !held(cx, cz) && !H.onRoad(cx, cz, 1) && !H.blocked(cx, cz, 1.6));
        }
        if (taken.length || others.length) for (let k = 0; k < fits.length; k++) { let n = k; while (fits[n]) n++; if (n - k < 4) fits.fill(false, k, n); k = n; } // (between another outline's rows: no two or three stalls by themselves in its aisles)
        for (let j = 0, u = u0 + mu; j < fits.length; j++, u += SW) {
          if (!fits[j]) continue; const cu = u + SW / 2, cv = vr + SD1 / 2, [cx, cz] = P(cu, cv);
          const face = side ? -1 : 1; // the direction (along v) the car faces when parked: nose in, toward the back line
          const [ax, az] = P(cu, side ? vr + SD + AISLE / 2 : vr - AISLE / 2);
          const st = { lot, x: cx, z: cz, rot: Math.atan2(vx * face, vz * face), ax, az, car: null, busyT: 0, i: stalls.length };
          stalls.push(st); lot.stalls.push(st); cn++; lot.cx += cx; lot.cz += cz; ra = Math.min(ra, u); rb = Math.max(rb, u + SW);
          const k = gkey(cx, cz); (grid.get(k) || grid.set(k, []).get(k)).push(st);
          // the painted stall: a side line on each edge, plus the back line drawn once per row below
          const [lx, lz] = P(u, cv); H.paint(lx, lz, vx, vz, SD1, 0.12); { const k = Math.round((u - u0 - mu) / SW); row.add(k); nose.add(k); }
        }
        for (const k of row) if (!row.has(k + 1)) { const [x, z] = P(u0 + mu + (k + 1) * SW, vr + SD1 / 2); H.paint(x, z, vx, vz, SD1, 0.12); } // (the last stall of a run has a line on its far side too)
      }
      for (const k of nose) { if (nose.has(k - 1)) continue; let n = k + 1; while (nose.has(n)) n++; const [x, z] = P(u0 + mu + (k + n) * SW / 2, way ? v : v + SD1); H.paint(x, z, ux, uz, (n - k) * SW, 0.12); } // where the noses meet: one line, as long as the stalls beside it
      if (rb > ra && H.island && !single) { // its ends: a curbed island across both rows, a tree and a light in each; lights down a long row
        const vm = v + SD, len = SD * 2 - 0.6;
        for (const ue of [ra - 1.0, rb + 1.0]) if (inLot(ue, v + 0.5) && inLot(ue, v + SD * 2 - 0.5)) { const [ix, iz] = P(ue, vm); H.island(ix, iz, vx, vz, len, 1.7); if (H.tree) H.tree(...P(ue, vm - SD * 0.45), R); if (H.pole) H.pole(...P(ue, vm + SD * 0.55)); }
        if (H.pole) for (let u = ra + 30; u < rb - 15; u += 32) { const [px, pz] = P(u, vm); H.pole(px, pz); }
      }
    }
    if (!cn) return;
    lot.cx /= cn; lot.cz /= cn;
    const rd = H.nearestRoad(lot.cx, lot.cz); if (rd) lot.entry = rd; // where cars come in from the street
    if (rd && H.drive && !inside) { let nx = -rd.tz, nz = rd.tx; if (nx * (lot.cx - rd.x) + nz * (lot.cz - rd.z) < 0) { nx = -nx; nz = -nz; } // the apron in: straight off the curb, across the walk, where the lot meets its street
      let e = 2; for (; e < 12; e += 1) if (pip(rd.x + nx * e, rd.z + nz * e, poly)) break; if (e < 12) lot.apron = true, H.drive(rd.x, rd.z, rd.x + nx * (e + 1), rd.z + nz * (e + 1), 8.5); }
    lots.push(lot);
  }
  // the towns' own outlines ([2, poly, 1], or 2: only paved, and whose) before the map's; those count from 50 m2 (a single row), the map's from 250
  const order = areas => { const l = []; for (const h of [2, 1, 0]) areas.forEach((a, i) => { if (a[0] !== 2 || (a[2] || 0) !== h) return; const s = area(a[1]); if (s > (h ? 50 : 250) && s < 60000) l.push(i); }); return l; };
  const within = (areas, i) => { const p = areas[i][1]; if (!areas[i][2] || area(p) > 700) return null; let x = 0, z = 0; for (let k = 0; k < p.length; k += 2) { x += p[k] * 2 / p.length; z += p[k + 1] * 2 / p.length; } const o = areas.find((a, k) => k !== i && a[0] === 2 && a[2] && pip(x, z, a[1])); return o ? o[1] : null; };
  const api = {
    lots, stalls,
    build(areas) {
      for (const i of order(areas)) layout(areas[i][1], i, areas[i][2] || 0, within(areas, i), areas[i][3]);
      return stalls.length;
    },
    // the same, a few milliseconds at a time between frames (the 15,000 stalls held a fast PC for three seconds)
    async buildAsync(areas, ms = 8) {
      let t = performance.now();
      for (const i of order(areas)) {
        layout(areas[i][1], i, areas[i][2] || 0, within(areas, i), areas[i][3]);
        if (performance.now() - t > ms) { await pause(); t = performance.now(); }
      }
      return stalls.length;
    },
    // stalls outside the lots: driveways (home: full overnight, emptier through the workday; cars pull in from the
    // street and back out) and curbside spaces (kerb: no comings and goings, they fill and empty out of sight).
    // list: [{ x, z, rot, ax, az (where a car turns in from), entry ({ x, z, tx, tz } on the street, or null), home, kerb }]
    addStalls(list) {
      for (const o of list) {
        const st = { i: stalls.length, x: o.x, z: o.z, rot: o.rot, ax: o.ax ?? o.x, az: o.az ?? o.z, home: !!o.home, kerb: !!o.kerb, car: null };
        st.lot = { entry: o.entry || null, stalls: [st], cx: o.x, cz: o.z, home: st.home };
        stalls.push(st); const k = gkey(o.x, o.z); (grid.get(k) || grid.set(k, []).get(k)).push(st);
      }
      return stalls.length;
    },
    // ---- occupancy around the focus: parked cars appear in stalls as you come near, by time of day and how busy the area is
    _t: 0, _arr: 0,
    update(dt, f) {
      findWays(1); this._t -= dt; if (this._t > 0) return; this._t = 0.7;
      const h = H.hour(), day = h > 7 && h < 21 ? 1 : h > 6 && h < 23 ? 0.6 : 0.25;
      const cars = H.vehicles(), parkedHere = cars.filter(v => v.stall && !v.removed).length;
      for (const v of cars) if (v.stall && (v.removed || v.dead || !v.parked && !v.lot)) { if (v.stall.car === v) v.stall.car = null; if (v.removed || v.dead) v.stall = null; } // freed
      const near = [];
      for (let gx = Math.floor((f.x - 260) / G); gx <= Math.floor((f.x + 260) / G); gx++) for (let gz = Math.floor((f.z - 260) / G); gz <= Math.floor((f.z + 260) / G); gz++) { const c = grid.get(gx * 100000 + gz); if (c) near.push(...c); }
      // fill: deterministic per stall and hour, so a lot looks the same when you come back
      let budget = Math.max(0, H.cap - parkedHere);
      for (const st of near) {
        if (budget <= 0) break; if (st.car && !st.car.removed) continue;
        const d = hyp(st.x - f.x, st.z - f.z); if (d < 45 || d > 240) continue; // nobody pops into view next to you
        const want = st.home ? (h < 7 || h >= 20 ? 0.88 : h < 9 || h >= 17 ? 0.62 : 0.38) : st.kerb ? 0.3 + 0.2 * (h < 8 || h >= 18 ? 1 : 0) : day * H.busy(st.x, st.z), r = rng(st.i * 7919 + Math.floor(h))();
        if (r < want) { const v = H.spawnParked(st.x, st.z, st.rot, st); if (v) { st.car = v; v.stall = st; budget--; } }
      }
      // dynamic: now and then a car from traffic turns into a lot near you and parks, or a parked car leaves
      this._arr -= 0.7;
      if (this._arr <= 0 && !(H.still && H.still())) {
        this._arr = 6 + Math.random() * 6;
        const free = near.filter(st => !st.car && st.lot.entry && hyp(st.x - f.x, st.z - f.z) < 180);
        if (free.length && Math.random() < 0.7 * day) { const st = free[Math.floor(Math.random() * free.length)], w = wayTo(st); if (w) this._due = { st, w, t: 28 }; }
        const leavers = near.filter(st => st.car && st.car.parked && !st.car.driver && !st.car.mine && !st.car.keep && st.lot.entry && hyp(st.x - f.x, st.z - f.z) < 160);
        if (leavers.length && Math.random() < 0.5) { const st = leavers[Math.floor(Math.random() * leavers.length)]; if (wayTo(st)) H.walkToCar(st.car); }
      }
      // whoever is coming turns in as they pass the way in (picked from anywhere within reach, they drove at it straight through the houses)
      const due = this._due; if (due) { const { st, w } = due, e = w[0]; if ((due.t -= 0.7) < 0 || st.car) this._due = null; else { const v = H.traffic(e), dx = v && e.x - v.pos.x, dz = v && e.z - v.pos.z; if (v && hyp(dx, dz) < 26 && Math.abs(dx * e.tz - dz * e.tx) < 7 && dx * Math.sin(v.rotY) + dz * Math.cos(v.rotY) > 3) { arrive(v, st, w); this._due = null; } } }
    },
    // per frame for cars on a lot path (called from the vehicle loop)
    step(v, dt) { stepLot(v, dt); },
    depart(v) { depart(v); },
    way: st => wayTo(st), look: ms => findWays(ms), enter(v, st) { const w = wayTo(st); if (w) arrive(v, st, w); return w; }, // (tools/world/carways.mjs asks every lot, and drives there)
  };
  return api;

  // ---- the way between the street and a stall's aisle: over the lot, its apron and as little else as can be, round buildings, walks and the rows of cars. Worked out once a lot, a little a frame, the first
  // time somebody wants in or out. (It was a straight line from the street nearest the lot's middle: with a row of shops between, cars drove through the arcade.)
  function* findWay(lot) {
    const Q = lot.poly, C = 2.4, round = [...paved, ...lots].filter(l => l !== lot && pip(lot.cx, lot.cz, l.poly)); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const l of [lot, ...round]) { x0 = Math.min(x0, l.b[0]); x1 = Math.max(x1, l.b[2]); z0 = Math.min(z0, l.b[1]); z1 = Math.max(z1, l.b[3]); } // (a single row in the middle of a car park: the whole of that)
    x0 -= 45; z0 -= 45; x1 += 45; z1 += 45;
    const W = Math.ceil((x1 - x0) / C), D = Math.ceil((z1 - z0) / C), n = W * D, cost = new Float32Array(n), far = new Float64Array(n), next = new Int32Array(n), cell = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i >= 0 && j >= 0 && i < W && j < D ? j * W + i : -1; }, X = k => x0 + (k % W + 0.5) * C, Z = k => z0 + (Math.floor(k / W) + 0.5) * C; // cost: 0 not asked yet, under 0 shut
    const tar = paved.filter(l => l.b[0] < x1 && l.b[2] > x0 && l.b[1] < z1 && l.b[3] > z0), beside = lots.filter(l => l !== lot && l.poly[0] > x0 - 200 && l.poly[0] < x1 + 200 && l.poly[1] > z0 - 200 && l.poly[1] < z1 + 200);
    for (const l of [lot, ...beside]) for (const st of l.stalls) { const s = Math.sin(st.rot), c = Math.cos(st.rot); for (const a of [-1.9, 0, 1.9]) for (const b of [-0.8, 0.8]) { const k = cell(st.x + s * a + c * b, st.z + c * a - s * b); if (k >= 0) cost[k] = -1; } } yield;
    const ask = k => { if (cost[k]) return cost[k]; const x = X(k), z = Z(k); return cost[k] = H.blocked(x, z, 1.25) ? -1 : H.onRoad(x, z, 0) || pip(x, z, Q) ? 1 : beside.some(l => pip(x, z, l.poly)) || tar.some(l => pip(x, z, l.poly)) ? 1.2 : 5; };
    const heap = [], put = (k, d) => { let i = heap.length; heap.push([d, k]); while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, take = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { const a = i * 2 + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]; let steps = 0;
    const spread = function* (seeds, done) { heap.length = 0; far.fill(1e9); next.fill(-1); for (const k of seeds) if (k >= 0 && far[k]) { far[k] = 0; put(k, 0); } while (heap.length) { const [d, k] = take(); if (d > far[k]) continue; if (done && done(k)) return k; const i = k % W, j = Math.floor(k / W); for (const [a, b, l] of N8) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= D) continue; const q = v * W + u, c = ask(q); if (c < 0 || (l > 1 && (ask(j * W + u) < 0 || ask(v * W + i) < 0))) continue; const e = d + l * c; if (e < far[q]) { far[q] = e; next[q] = k; put(q, e); } } if (!(++steps % 24)) yield; } return -1; };
    let e = lot.apron ? lot.entry : null; if (e) { const k = cell(e.x, e.z); if (k < 0 || ask(k) < 0) e = null; }
    if (!e) { let hit = null; yield* spread(lot.stalls.map(st => cell(st.ax, st.az)), k => { if (cost[k] !== 1 || pip(X(k), Z(k), Q) || !H.onRoad(X(k), Z(k), 0)) return false; const r = H.nearestRoad(X(k), Z(k)); return r && hyp(r.x - X(k), r.z - Z(k)) < 6 && (hit = r); }); e = hit; } // the street reached first over the least open ground
    if (!e) { lot.way = false; lot.entry = null; return; } // (shut in: nobody comes or goes)
    yield* spread([cell(e.x, e.z)]); lot.entry = e; lot.way = { e, next, far, cell, X, Z, C, clear: (x, z, u, v) => { const L = hyp(u - x, v - z), m = Math.ceil(L / 0.8); for (let i = 1; i < m; i++) { const k = cell(x + (u - x) * i / m, z + (v - z) * i / m); if (k < 0 || !(cost[k] > 0) || far[k] > 1e8) return false; } return true; } };
  }
  function findWays(ms) { const t = performance.now(); if (LOOKING.length) do { const L = LOOKING[0]; if ((L.it ||= findWay(L.lot)).next().done) LOOKING.shift(); } while (LOOKING.length && performance.now() - t < ms); }
  // [the way in from the street, then corners to go round], or null: not known yet, or there is none
  function wayTo(st) {
    const lot = st.lot; if (!lot.entry) return null; if (!lot.poly) return [lot.entry]; if (lot.way === undefined) { lot.way = null; LOOKING.push({ lot }); } const w = lot.way; if (!w) return null;
    let k = w.cell(st.ax, st.az); if (k < 0 || w.far[k] > 1e8) return null; const P = []; for (let i = 0; k >= 0 && i < 4000; i++, k = w.next[k]) P.push([w.X(k), w.Z(k)]); P.reverse(); P[0] = [w.e.x, w.e.z]; P.push([st.ax, st.az]);
    const out = [w.e]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !w.clear(...P[i], ...P[j])) j--; if (j < P.length - 1) out.push(P[j]); i = j; } return out;
  }

  // a car follows waypoints: off the street to the lot entrance, along the aisle, nose into the stall
  function arrive(v, st, w) {
    const [e, ...turns] = w; st.car = v; v.stall = st;
    v.lot = { pts: [[e.x, e.z, 7], ...turns.map(p => [...p, 5]), [st.ax, st.az, 4], [st.x, st.z, 1.8]], i: 0, sp: Math.max(4, v.speed || 8), park: true };
    v.mode = 'lot'; v.agent = null;
  }
  function depart(v) {
    const st = v.stall; if (!st || !st.lot.entry) return; const [e, ...turns] = wayTo(st) || [st.lot.entry];
    v.parked = false; v.driver = 'ai';
    v.lot = { pts: [[st.ax, st.az, 2, true], ...turns.reverse().map(p => [...p, 5]), [e.x, e.z, 5], [e.x + e.tx * 12, e.z + e.tz * 12, 8]], i: 0, sp: 0, leave: true };
    v.mode = 'lot';
  }
  function stepLot(v, dt) {
    const L = v.lot; if (!L) return; const pt = L.pts[L.i]; if (!pt) { finish(v); return; }
    const [tx, tz, vmax, rev] = pt, dx = tx - v.pos.x, dz = tz - v.pos.z, d = hyp(dx, dz);
    // don't drive into anyone: wait while a car or a person is right in the way
    let blocked = false; for (const o of H.vehicles()) { if (o === v || o.removed) continue; const ox = o.pos.x - v.pos.x, oz = o.pos.z - v.pos.z, od = hyp(ox, oz); if (od < 6 && (ox * Math.sin(v.rotY) + oz * Math.cos(v.rotY)) * (rev ? -1 : 1) > 1.5 && od > 0.5) { blocked = true; break; } }
    const want = rev ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
    const last = L.i === L.pts.length - 1, target = blocked ? 0 : Math.min(vmax, last && L.park ? Math.max(0.8, d * 0.9) : vmax);
    L.sp += Math.sign(target - L.sp) * Math.min(Math.abs(target - L.sp), dt * 4);
    let turn = ((want - v.rotY + Math.PI * 3) % (Math.PI * 2)) - Math.PI; v.rotY += turn * Math.min(1, dt * (rev ? 2.5 : 3.2));
    const dir = rev ? -1 : 1; v.pos.x += Math.sin(v.rotY) * L.sp * dir * dt; v.pos.z += Math.cos(v.rotY) * L.sp * dir * dt; v.speed = L.sp * dir; v.braking = L.sp < target - 0.2 || target === 0;
    v.vel.set(Math.sin(v.rotY) * L.sp * dir, Math.cos(v.rotY) * L.sp * dir);
    H.settle(v, dt);
    if (d < (last ? 0.6 : 2.2)) L.i++;
    if (L.i >= L.pts.length) finish(v);
  }
  function finish(v) {
    const L = v.lot; v.lot = null; v.vel.set(0, 0); v.speed = 0;
    if (L && L.park) { const st = v.stall; if (st) { v.rotY = st.rot; v.pos.x = st.x; v.pos.z = st.z; } v.mode = 'free'; v.parked = true; H.driverOut(v); }
    else { if (v.stall && v.stall.car === v) v.stall.car = null; v.stall = null; H.toRail(v); }
  }
}
