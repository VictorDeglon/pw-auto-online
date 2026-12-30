// The camera that follows you: over the shoulder on foot, behind the car on the road, and never through anything solid.
// Every frame it starts from the head and sweeps a ball out to where it wants to be, so nothing solid ever stands between the
// two, however fast you turn. It comes in at once when something is in the way and eases back out. In a room it stays in that
// room; through a door it follows you, from the doorway in. No three.js in here (tools/camera/test.mjs runs it in Node).
//
//   const F = createFollow({ cgrid, polys, key, CELL, stamp, treeC, treeDead, trunks(x, z, R, out, n) -> n, ground(x, z, y), ceiling(x, z, y) or null,
//                            vehicles() -> list, blocked(ox, oy, oz, ux, uy, uz, max) -> metres (what players built), cutAway(P, x, z) })
//   F.step(dt, o)   o: { x, y, z the feet or the car, eye metres over that, yaw, pitch, dist, side, lift, r, rate, lag, car: true in one,
//                        mine: the car you're in, aspect, fov, room: null, or { key, lo, hi, same(x, z, y), door metres, slope: true where its
//                        floor climbs } the one you're in, or { open: true, key, same, door } out of doors beside an open one }
//   F.x y z  the place   F.lx ly lz  the way it looks   F.near  a near plane that cuts into nothing   F.gap  metres to the nearest solid
//   F.now  metres to you   F.hide  true: so close that your own body would fill the picture     F.cut()  the next step starts afresh
export const HEAD = 1.62, FOOT = { walk: 2.8, run: 3.3, room: 2.1, aim: 1.6, aimRoom: 1.4, side: 0.52, sideRoom: 0.36, sideAim: 0.48, r: 0.22, lift: 0.02, rest: 0.07 };
// Behind a car: back from its middle by half its length and a bit, over its roof by a hand, so a small car is followed from close by and a bus from further off. rest: how far down it looks when you leave the mouse alone.
export const CAR = { back: 2.6, tall: 0.5, eye: 0.85, over: 0.12, rest: 0.105, speed: 0.045, most: 1.8 };
export const carBack = (S, sp) => S.L / 2 + CAR.back + S.H * CAR.tall + Math.min(CAR.most, sp * CAR.speed), carEye = S => S.H * CAR.eye + CAR.over;
// where your own eyes are in a car, metres ahead of its middle and up: over the bonnet, just before the glass; where there is no bonnet (a van, a bus), at the front of it
export const carSeat = (S, two) => two ? [0.1, S.H + 0.28] : S.H > 1.95 ? [S.L / 2 + 0.06, S.H * 0.7] : [S.L * 0.2, S.H * 0.82];
// the lens by speed: nothing changes in town, it opens on the open road
export const lens = sp => Math.max(0, Math.min(18, (sp - 8) * 0.5));
// what a walk does to a head: up and down with every step, over from foot to foot with every other. go: metres walked, v: metres a second
export function sway(go, v, k, out) { const a = k * Math.min(1, v / 1.4) * (v > 4 ? 0.026 : 0.014), t = go / (v > 4 ? 1.25 : 0.74) * Math.PI; out[0] = Math.sin(t) * a * 0.8; out[1] = -Math.abs(Math.sin(t)) * a + a * 0.5; return out; }
const NEARS = [0.5, 0.34, 0.22, 0.14, 0.09, 0.05], THIN = 0.45;
const inside = (x, z, p) => { let c = false; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };

// how far a ball gets before it touches what players have built (src/world/builder.js: boxes, turned; you walk up a ramp, so that's ground)
export function builtRay(list, ox, oy, oz, ux, uy, uz, max, r) {
  let best = max; for (let i = 0; i < list.length; i++) { const b = list[i]; if (b.dead || b.type === 'ramp') continue; const X = ox - b.pos.x, Z = oz - b.pos.z, R = b.rad + best + r; if (X * X + Z * Z > R * R) continue;
    const c = b.cos, s = b.sin, hw = b.wid / 2 + r, hl = b.len / 2 + r, y0 = b.pos.y - r, y1 = b.pos.y + (b.type === 'balcony' ? 0.28 : b.h) + r; let t0 = -1e9, t1 = best;
    for (let k = 0; k < 3; k++) { const o = k === 0 ? c * X + s * Z : k === 1 ? -s * X + c * Z : oy, d = k === 0 ? c * ux + s * uz : k === 1 ? -s * ux + c * uz : uy, lo = k === 0 ? -hw : k === 1 ? -hl : y0, hi = k === 0 ? hw : k === 1 ? hl : y1; if (d > 1e-9 || d < -1e-9) { let p = (lo - o) / d, q = (hi - o) / d; if (p > q) { const y = p; p = q; q = y; } if (p > t0) t0 = p; if (q < t1) t1 = q; } else if (o < lo || o > hi) t0 = 1e9; if (t0 > t1) break; }
    if (t0 <= t1 && t0 > 0 && t0 < best) best = t0; }
  return best;
}

export function createFollow(w) {
  const F = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: -1, near: 0.5, gap: 9, now: 3, hide: false, sweeps: 0 };
  const L = []; let n = 0; const C = []; let cars = 0; // the solids and the cars around you this frame
  let fresh = true, bx = 0, by = 0, bz = 0, fy = 0, eye = HEAD, D = FOOT.walk, side = FOOT.side, s = 0, held = 0, px = 0, pz = 0, vx = 0, vz = 0, spin = 0, lastYaw = 0, here = 0, roomKey, nearHold = 0, nearI = 0, trees = 0; const T = [];
  // what stands within R of (x, z)
  function gather(x, z, R, mine) {
    n = 0; trees = 0; cars = 0; const st = w.stamp(), S = w.CELL, x0 = Math.floor((x - R) / S), x1 = Math.floor((x + R) / S), z0 = Math.floor((z - R) / S), z1 = Math.floor((z + R) / S);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const c = w.cgrid.get(w.key(gx, gz)); if (!c) continue; const b = c.b, t = c.t;
      for (let i = 0; i < b.length; i++) { const P = w.polys[b[i]]; if (P.stamp === st) continue; P.stamp = st; if (P.dead || P.gone || P.maxx < x - R || P.minx > x + R || P.maxz < z - R || P.minz > z + R) continue; L[n++] = P; }
      if (t && w.treeC) for (let i = 0; i < t.length; i++) { const k = t[i], tx = w.treeC[k * 2], tz = w.treeC[k * 2 + 1]; if (Math.abs(tx - x) > R || Math.abs(tz - z) > R || (w.treeDead && w.treeDead.has(k))) continue; T[trees * 2] = tx; T[trees * 2 + 1] = tz; trees++; }
    }
    if (w.trunks) trees = w.trunks(x, z, R, T, trees);
    const V = w.vehicles ? w.vehicles() : null; if (V) for (let k = 0; k < V.length; k++) { const v = V[k]; if (v === mine || !v.pos || !v.spec) continue; const q = R + v.spec.L / 2; if (Math.abs(v.pos.x - x) < q && Math.abs(v.pos.z - z) < q) C[cars++] = v; }
  }
  const thin = (P, room) => !room && P.maxx - P.minx < THIN && P.maxz - P.minz < THIN; // a post in the open: the camera may look past it, but never stands in it
  // how far a ball of radius r gets from (ox, oy, oz) along the unit vector u, up to max
  function sweep(ox, oy, oz, ux, uy, uz, max, r, room) {
    F.sweeps++; let best = max; const h2 = ux * ux + uz * uz;
    for (let k = 0; k < n; k++) {
      const P = L[k]; if (thin(P, room)) continue; const lo = P.base - r, hi = P.top + r; let t0 = 0, t1 = best;
      if (uy > 1e-6) { t0 = (lo - oy) / uy; t1 = (hi - oy) / uy; } else if (uy < -1e-6) { t0 = (hi - oy) / uy; t1 = (lo - oy) / uy; } else if (oy < lo || oy > hi) continue;
      if (t0 < 0) t0 = 0; if (t1 > best) t1 = best; if (t0 > t1) continue; const p = P.p, m = p.length;
      if (t0 > 0) { const x = ox + ux * t0, z = oz + uz * t0; if (x > P.minx && x < P.maxx && z > P.minz && z < P.maxz && inside(x, z, p) && !(P.cut && w.cutAway(P, x, z))) { best = t0; continue; } } // onto its roof, or up against its underside
      if (h2 < 1e-9) continue;
      { let a = 0, b = t1; if (ux > 1e-9 || ux < -1e-9) { const q0 = (P.minx - r - ox) / ux, q1 = (P.maxx + r - ox) / ux; a = Math.max(a, Math.min(q0, q1)); b = Math.min(b, Math.max(q0, q1)); } else if (ox < P.minx - r || ox > P.maxx + r) continue;
        if (uz > 1e-9 || uz < -1e-9) { const q0 = (P.minz - r - oz) / uz, q1 = (P.maxz + r - oz) / uz; a = Math.max(a, Math.min(q0, q1)); b = Math.min(b, Math.max(q0, q1)); } else if (oz < P.minz - r || oz > P.maxz + r) continue; if (a > b) continue; }
      for (let i = 0, j = m - 2; i < m; j = i, i += 2) {
        const ax = p[j], az = p[j + 1]; let ex = p[i] - ax, ez = p[i + 1] - az; const l = Math.sqrt(ex * ex + ez * ez); const wx = ox - ax, wz = oz - az; let hit = Infinity;
        if (l > 1e-6) { ex /= l; ez /= l; const q = wx * -ez + wz * ex, dq = ux * -ez + uz * ex, g = wx * ex + wz * ez, dg = ux * ex + uz * ez; let a, b; // the flat of it
          if (dq > 1e-9 || dq < -1e-9) { a = (-r - q) / dq; b = (r - q) / dq; if (a > b) { const y = a; a = b; b = y; } } else if (q < r && q > -r) { a = -Infinity; b = Infinity; } else { a = 1; b = 0; }
          if (dg > 1e-9 || dg < -1e-9) { let c = -g / dg, d = (l - g) / dg; if (c > d) { const y = c; c = d; d = y; } if (c > a) a = c; if (d < b) b = d; } else if (g < 0 || g > l) { a = 1; b = 0; }
          if (a <= b && b >= t0) { const t = a > t0 ? a : t0; if (t <= t1 && t <= b && !(t <= 0 && q * dq > 0)) hit = t; } }
        { const B = wx * ux + wz * uz, C = wx * wx + wz * wz - r * r, S = B * B - h2 * C; if (S > 0) { const R = Math.sqrt(S), a = (-B - R) / h2, b = (-B + R) / h2; if (b >= t0) { const t = a > t0 ? a : t0; if (t <= t1 && t <= b && !(t <= 0 && B > 0) && t < hit) hit = t; } } } // its corner
        if (hit < best && !(P.cut && w.cutAway(P, ox + ux * hit, oz + uz * hit)) && !(P.step && w.topAt && oy + uy * hit > w.topAt(P, ox + ux * hit, oz + uz * hit) + r)) best = hit < 0 ? 0 : hit;
      }
    }
    for (let k = 0; k < cars; k++) { const v = C[k]; if (Math.abs(v.speed || 0) > 0.6) continue; const t = box(v, ox, oy, oz, ux, uy, uz, best, r); if (t < best) best = t; } // (one that drives past is only kept out of: clear())
    return best;
  }
  function box(v, ox, oy, oz, ux, uy, uz, max, r) { // a car: its box, turned the way it stands
    const fx = v.fx ?? Math.sin(v.rotY || 0), fz = v.fz ?? Math.cos(v.rotY || 0), dx = ox - v.pos.x, dz = oz - v.pos.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, da = ux * fx + uz * fz, db = ux * fz - uz * fx, hl = v.spec.L / 2 + r, hw = v.spec.W / 2 + r, y0 = v.pos.y - r, y1 = v.pos.y + (v.spec.H || 1.5) + r;
    if (a > -hl && a < hl && b > -hw && b < hw && oy > y0 && oy < y1) return max; let t0 = 0, t1 = max; // (already in it: you're getting in or out)
    for (let k = 0; k < 3; k++) { const o = k === 0 ? a : k === 1 ? b : oy, d = k === 0 ? da : k === 1 ? db : uy, lo = k === 0 ? -hl : k === 1 ? -hw : y0, hi = k === 0 ? hl : k === 1 ? hw : y1; if (d > 1e-9 || d < -1e-9) { let p = (lo - o) / d, q = (hi - o) / d; if (p > q) { const y = p; p = q; q = y; } if (p > t0) t0 = p; if (q < t1) t1 = q; } else if (o < lo || o > hi) return max; if (t0 > t1) return max; }
    return t0;
  }
  // the ground (and a deck overhead): how far along before it comes within r
  function land(ox, oy, oz, ux, uy, uz, max, r, far, feet) {
    const m = Math.min(12, Math.max(3, Math.ceil(max / (far ? 1.3 : 0.7)))), at = t => oy + uy * t - w.ground(ox + ux * t, oz + uz * t, feet) - r;
    if (at(max) > 1.3 && at(max * 0.5) > 1.3) return max; let prev = Math.max(0.05, oy - w.ground(ox, oz, feet) - r), a = 0;
    for (let k = 1; k <= m; k++) { const t = max * k / m, g = at(t); if (g < 0) { let lo = a, hi = t; for (let i = 0; i < 4; i++) { const q = (lo + hi) / 2; if (at(q) < 0) hi = q; else lo = q; } return lo; } prev = g; a = t; } return prev >= 0 ? max : a;
  }
  // never standing in a post, a trunk or a car that drives by: back to where it would touch
  function clear(ox, oy, oz, ux, uy, uz, d, r, room) {
    for (let again = 0; again < 2; again++) { const x = ox + ux * d, y = oy + uy * d, z = oz + uz * d; let to = d;
      const round = (cx, cz, R) => { const ax = ox - cx, az = oz - cz, qx = x - cx, qz = z - cz; if (qx * qx + qz * qz >= R * R) return; const h2 = ux * ux + uz * uz, B = ax * ux + az * uz, S = B * B - h2 * (ax * ax + az * az - R * R); if (S <= 0 || h2 < 1e-9) return; const t = (-B - Math.sqrt(S)) / h2; if (t < to) to = Math.max(0, t); };
      if (!room) for (let k = 0; k < n; k++) { const P = L[k]; if (!thin(P, room) || y > P.top + r || y < P.base - r) continue; round((P.minx + P.maxx) / 2, (P.minz + P.maxz) / 2, Math.max(P.maxx - P.minx, P.maxz - P.minz) / 2 + r); }
      for (let k = 0; k < trees; k++) round(T[k * 2], T[k * 2 + 1], 0.35 + r);
      for (let k = 0; k < cars; k++) { const v = C[k]; if (Math.abs(v.speed || 0) <= 0.6) continue; const dx = v.pos.x - x, dz = v.pos.z - z, R = v.spec.L / 2 + r + 1; if (dx * dx + dz * dz > R * R) continue;
        const fx = v.fx ?? 0, fz = v.fz ?? 1, a = -(dx * fx + dz * fz), b = -(dx * fz - dz * fx); if (Math.abs(a) < v.spec.L / 2 + r && Math.abs(b) < v.spec.W / 2 + r && y < v.pos.y + (v.spec.H || 1.5) + r && y > v.pos.y - r) { const t = box(v, ox, oy, oz, ux, uy, uz, d, r); if (t < to) to = t; } }
      if (to >= d) break; d = to; }
    return d;
  }
  // metres from (x, y, z) to the nearest solid thing, looked for within 1.2 m
  function room2(x, y, z) {
    let g = 1.2; for (let k = 0; k < n; k++) { const P = L[k]; if (y < P.base - g || y > P.top + g || x < P.minx - g || x > P.maxx + g || z < P.minz - g || z > P.maxz + g) continue; const p = P.p, m = p.length; const dy = y > P.top ? y - P.top : y < P.base ? P.base - y : 0;
      if (dy && inside(x, z, p)) { if (dy < g) g = dy; continue; }
      for (let i = 0, j = m - 2; i < m; j = i, i += 2) { const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, l = ex * ex + ez * ez; let t = l ? ((x - ax) * ex + (z - az) * ez) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + ex * t - x, qz = az + ez * t - z, d = Math.sqrt(qx * qx + qz * qz + dy * dy); if (d < g && !(P.cut && w.cutAway(P, ax + ex * t, az + ez * t))) g = d; } }
    for (let k = 0; k < trees; k++) { const d = Math.hypot(T[k * 2] - x, T[k * 2 + 1] - z) - 0.35; if (d < g) g = d; } return g;
  }
  // this frame's line: from the head (hx, hy, hz), unit (ux, uy, uz), len long; X, Y, Z the whole way there. hard: as far as it gets, soft: as far as it had better
  let hx = 0, hy = 0, hz = 0, X = 0, Y = 0, Z = 0, len = 1, ux = 0, uy = 0, uz = 1, hard = 0, soft = 0, top = 0;
  const aimLine = () => { len = Math.sqrt(X * X + Y * Y + Z * Z) || 1e-6; ux = X / len; uy = Y / len; uz = Z / len; };
  // over a door there is wall: the line ducks under it instead of stopping there
  function duck(far, r, inn) { const y0 = Y; Y = (top - hy) * len / far; aimLine(); let t = sweep(hx, hy, hz, ux, uy, uz, len, r, inn); if (!inn) t = land(hx, hy, hz, ux, uy, uz, t, 0.28, false, fy); if (t < hard + 0.05) { Y = y0; aimLine(); return; } hard = soft = t; }
  // how far along the line leaves the room
  function exit(room) { let lo = 0, hi = hard; const m = Math.max(3, Math.ceil(hard / 0.3)); for (let k = 1; k <= m; k++) { const t = hard * k / m; if (!room.same(hx + ux * t, hz + uz * t, hy + uy * t)) { hi = t; break; } lo = t; } for (let k = 0; k < 4; k++) { const q = (lo + hi) / 2; if (room.same(hx + ux * q, hz + uz * q, hy + uy * q)) lo = q; else hi = q; } return lo; }
  F.cut = () => { fresh = true; };
  F.sweep = (ox, oy, oz, x, y, z, r = 0.01, room = true) => { const dx = x - ox, dy = y - oy, dz = z - oz, l = Math.hypot(dx, dy, dz) || 1e-6; gather(ox, oz, l + 1, null); return sweep(ox, oy, oz, dx / l, dy / l, dz / l, l, r, room) / l; }; // (tests: 1 when nothing is in the way)
  F.step = (dt, o) => {
    const e = k => 1 - Math.exp(-dt * k), car = !!o.car, r = o.r || FOOT.r, room = o.room || null, inn = room && !room.open ? room : null; F.sweeps = 0; here = room && room.key === roomKey ? here + dt : 0; roomKey = room ? room.key : undefined; // (here: how long you've been in it)
    const jump = Math.abs(o.x - px) + Math.abs(o.z - pz) > (car ? 25 : 4) || Math.abs(o.y - fy) > (car ? 12 : 2.5); if (fresh || jump) { bx = o.x; bz = o.z; fy = o.y; eye = o.eye; D = o.dist; side = o.side; vx = vz = 0; s = 1e3; px = o.x; pz = o.z; by = fy + eye; }
    if (dt > 0) { const k = e(10); vx += ((o.x - px) / dt - vx) * k; vz += ((o.z - pz) / dt - vz) * k; } px = o.x; pz = o.z; if (dt > 0) { let a = (o.yaw - lastYaw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; else if (a < -Math.PI) a += Math.PI * 2; spin += (a / dt - spin) * e(20); } lastYaw = o.yaw; if (fresh || jump) spin = 0;
    // the head: its real place, but for the bounce of a kerb or a stair
    fy += (o.y - fy) * e(car ? 30 : 13); { const m = car ? 0.25 : 0.34; if (o.y - fy > m) fy = o.y - m; else if (fy - o.y > m) fy = o.y + m; } eye += (o.eye - eye) * e(9); hx = o.x; hy = fy + eye; hz = o.z;
    D += (o.dist - D) * e(o.dist < D ? 9 : 4.5); side += (o.side - side) * e(8);
    // what it hangs from trails a little behind the head
    { const k = e(o.rate), m = o.lag; bx += (hx - bx) * k; by += (hy - by) * e(o.rate * 1.4); bz += (hz - bz) * k; const dx = bx - hx, dy = by - hy, dz = bz - hz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > m) { const q = m / d; bx = hx + dx * q; by = hy + dy * q; bz = hz + dz * q; } }
    const cp = Math.cos(o.pitch), dx = Math.sin(o.yaw) * cp, dy = Math.sin(o.pitch), dz = Math.cos(o.yaw) * cp, rx = Math.cos(o.yaw), rz = -Math.sin(o.yaw);
    gather(hx, hz, D + 1.8, o.mine); if (side > 0.02) { const a = sweep(hx, hy, hz, rx, 0, rz, side, r, inn); if (a < side) side = a; } // (beside a wall it comes in over your head, not up against you)
    const tx = bx + rx * side, tz = bz + rz * side, ty = by + o.lift; let ex = tx + dx * D, ey = ty + dy * D, ez = tz + dz * D;
    if (inn) { const hi = room.hi - r, lo = room.lo + r; if (ey > hi) ey = Math.max(hi, Math.min(hy, room.hi - 0.05)); if (ey < lo) ey = lo; }
    { const a = car ? hx - ex : tx - ex, b = car ? hy + o.lift - ey : ty - ey, c = car ? hz - ez : tz - ez, l = Math.sqrt(a * a + b * b + c * c) || 1; F.lx = a / l; F.ly = b / l; F.lz = c / l; }
    X = ex - hx; Y = ey - hy; Z = ez - hz; aimLine();
    hard = sweep(hx, hy, hz, ux, uy, uz, len, r, inn);
    if (w.blocked) { const t = w.blocked(hx, hy, hz, ux, uy, uz, hard + r); if (t - r < hard) hard = Math.max(0, t - r); }
    if (!inn || inn.slope) { hard = land(hx, hy, hz, ux, uy, uz, hard, inn ? 0.2 : 0.28, car, fy); if (w.ceiling && !inn && uy > 1e-3) for (let k = 2; k > 0; k--) { const t = hard * k / 2, c = w.ceiling(hx + ux * t, hz + uz * t, fy); if (c !== null && c - r > hy && hy + uy * hard > c - r) hard = Math.max(0, (c - r - hy) / uy); } } // (a bridge overhead)
    soft = hard; top = room ? (inn ? room.lo : fy) + 2.02 - r : 0; const low = room && !car && hy < top;
    if (low && hard < len - 0.05 && hard > 0.05 && hy + uy * hard > top - 0.04 && !room.same(ex, ez, ey)) duck(Math.min(len, hard + 0.7), r, inn);
    if (room && !room.same(hx + ux * hard, hz + uz * hard, hy + uy * hard)) { // it would stand outside the room you're in: to the doorway while you're in it yourself, then in after you
      const lo = exit(room), into = Math.max(0, lo - r), past = lo > (here > 0.6 ? 0.75 : room.door || 1.1), far = Math.min(len, lo + 0.7);
      if (!car && hy + uy * far > top) { if (low && (!past || s > into + 0.02)) { const was = hard; hard = 0; duck(far, r, inn); if (past || hard < 0.1) soft = Math.min(hard, into); else if (hard > was + 1) soft = hard; } else hard = soft = into; }
      else if (past) soft = Math.min(soft, into); }
    // feelers: where the way you're turning, and the way you're walking, will have it in a moment. They bring it in before it has to jump
    if (len > 0.8) {
      const a = Math.max(-0.4, Math.min(0.4, spin * 0.16)); if (a > 0.03 || a < -0.03) { const c = Math.cos(a), q = Math.sin(a), t = sweep(hx, hy, hz, ux * c + uz * q, uy, uz * c - ux * q, hard, r, inn); if (t < hard) soft = Math.min(soft, hard - (hard - t) * 0.6); }
      const v = Math.sqrt(vx * vx + vz * vz); if (v > 0.8) { const k = Math.min(0.2, (car ? 3 : 0.8) / v), g = v * k; if (sweep(hx, hy, hz, vx / v, 0, vz / v, g, 0.1, inn) >= g) { const a = sweep(hx + vx * k, hy, hz + vz * k, ux, uy, uz, hard, r, inn); if (a < hard) soft = Math.min(soft, hard - (hard - a) * 0.8); } }
    }
    if (fresh || jump) s = Math.min(s, soft); fresh = false; if (s > len) s = len;
    if (s > hard) { if (s - hard > 0.05) held = 0.12; s = hard; } if (soft < s) s += (soft - s) * e(inn ? 9 : 7); else if (held > 0) held -= dt; else s += (soft - s) * e(inn ? 4 : 3.2); if (len - s < 0.004 && soft >= len) s = len;
    s = clear(hx, hy, hz, ux, uy, uz, s, r, inn); if (s > hard) s = hard;
    F.x = hx + ux * s; F.y = hy + uy * s; F.z = hz + uz * s; F.now = Math.max(0, (hx - F.x) * F.lx + (hy - F.y) * F.ly + (hz - F.z) * F.lz);
    F.hide = !car && s < (F.hide ? 0.62 : 0.52); F.head = hy;
    // the near plane: its corners stay on this side of whatever is closest
    let g = room2(F.x, F.y, F.z); if (inn && !inn.slope) g = Math.min(g, inn.hi - F.y, F.y - inn.lo); else { const h = F.y - w.ground(F.x, F.z, fy); if (h < g) g = Math.max(0.1, h); } F.gap = g;
    const h = Math.tan(o.fov * Math.PI / 360), want = g / Math.sqrt(1 + h * h * (1 + o.aspect * o.aspect)) * 0.94; let i = 0; while (i < NEARS.length - 1 && NEARS[i] > want) i++;
    if (i > nearI) { nearI = i; nearHold = 0.35; } else if (i < nearI) { nearHold -= dt; if (nearHold <= 0) { nearI--; nearHold = 0.1; } } else nearHold = 0.35; F.near = NEARS[nearI];
  };
  return F;
}
