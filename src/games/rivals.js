// The rivals of the race courses: drivers in real cars, with the game's own car physics. Each one
//   follows the racing line (worked out here for the course: the smoothest way round between the edges), as fast as its
//   own car's tyres, brakes and engine and its own skill allow;
//   looks at the cars round it: tows along behind one, picks a side and goes by, keeps a car's width when alongside, lifts
//   when there's no room;
//   has a character (how hard it pushes, how soon it goes for a gap, how often it gets a corner wrong) and a good or bad start.
// The room judges a race by a plan it can work out for itself (DEFS.botAt); the game that drives the rivals tells it how
// many seconds behind that plan each one really is, so their times and places are the ones they drove. In somebody else's
// game (a race being watched) the rivals keep to what the room says.
//   const R = createRivals({ id, S, o, gnd, api, car })   car(B) -> { type, model, tint }: what rival B drives
//   R.start(race)  R.clear()  R.update(dt)   R.list: { u, name, v, s (m past the start line, laps added up), lat, gone, … }
//   R.track(key, car, s0?)  the same for any other car: where it is round the course   R.order()  everyone, the leader first
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { steerTo } from '../drive.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), G = 9.81;

// ---- the racing line: how far right of the middle to be at each sample, and how hard it bends there. The way with the
// least bending in it, found by pulling every point toward the smoothest curve through its neighbours, first far apart
// (the shape of whole corners), then close together
export function racingLine(S, wide) {
  const n = S.n, C = S.closed, cx = i => S.s[i * 2], cz = i => S.s[i * 2 + 1], at = i => C ? ((i % n) + n) % n : clamp(i, 0, n - 1);
  const a = new Float64Array(n), T = []; for (let i = 0; i < n; i++) T.push(DEFS.tangent(S, i, C));
  for (const st of [24, 12, 6, 3, 1]) {
    const m = Math.max(4, C ? Math.round(n / st) : Math.floor((n - 1) / st) + 1), ix = k => C ? Math.round((((k % m) + m) % m) * n / m) % n : Math.min(n - 1, clamp(k, 0, m - 1) * st);
    const px = k => { const i = ix(k); return cx(i) - T[i][1] * a[i]; }, pz = k => { const i = ix(k); return cz(i) + T[i][0] * a[i]; };
    for (let it = 0; it < (st > 3 ? 260 : 120); it++) for (let k = C ? 0 : 2; k < (C ? m : m - 2); k++) {
      const i = ix(k), tx = (4 * (px(k - 1) + px(k + 1)) - px(k - 2) - px(k + 2)) / 6, tz = (4 * (pz(k - 1) + pz(k + 1)) - pz(k - 2) - pz(k + 2)) / 6;
      a[i] = clamp(a[i] + ((-(tx - px(k)) * T[i][1] + (tz - pz(k)) * T[i][0]) * 0.9), -wide, wide);
    }
    if (st > 1) for (let k = 0; k < (C ? m : m - 1); k++) { const i = ix(k), j0 = ix(k + 1), j = j0 > i || !C ? j0 : j0 + n; for (let q = i + 1; q < j; q++) a[at(q)] = a[i] + (a[at(j)] - a[i]) * (q - i) / (j - i); }
  }
  const K = new Float64Array(n), X = i => cx(at(i)) - T[at(i)][1] * a[at(i)], Z = i => cz(at(i)) + T[at(i)][0] * a[at(i)];
  for (let i = 0; i < n; i++) { const ax = X(i) - X(i - 2), az = Z(i) - Z(i - 2), bx = X(i + 2) - X(i), bz = Z(i + 2) - Z(i), l = (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2; K[i] = l > 0.1 ? Math.atan2(az * bx - ax * bz, ax * bx + az * bz) / l : 0; } // + bends left
  return { lat: a, k: K };
}

// what a rival drives: every cup has its own class of car (by how good its drivers are, k), who has which by their number
export const CLASS = [['mazda-miata-mx-5-na-d51fcd', 'honda-civic-type-r-98-free-asset-b9604d', 'lexus-lc-500-3f6118', 'honda-civic-type-r-98-free-asset-b9604d'], ['2021-bmw-m4-competition-d3f07b', 'lexus-lc-500-3f6118', 'free-dodge-challenger-srt-38a1fd', 'bmw-m6-gran-coupe-f13215', '2021-bmw-m4-competition-d3f07b'], ['porsche-911-597734', 'chevrolet-camaro-zl1-4b58ae', 'porsche-911-597734', '2021-bmw-m4-competition-d3f07b']];
export const carOf = (k, c) => { const L = CLASS[k < 0.885 ? 0 : k < 0.965 ? 1 : 2]; return 'sf-' + L[c % L.length]; };
// how fast a good car goes round on that line: m/s at each sample (what the road's rubber and tyre marks are laid by)
export function paceOf(S, line, lat = 11, brk = 8.5) { const n = S.n, C = S.closed, V = new Float32Array(n); for (let i = 0; i < n; i++) V[i] = Math.min(62, Math.sqrt(lat / Math.max(1e-5, Math.abs(line.k[i])))); for (let p = 0; p < 2; p++) for (let i = n - (C ? 1 : 2); i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[(i + 1) % n] ** 2 + 2 * brk * S.step)); return V; }
export function createRivals({ id, S, o, gnd, api, car, line = null }) {
  const n = S.n, STP = S.step, hw = S.hw, C = S.closed, L = n * STP, LEN = C ? L : (n - 1) * STP;
  const T = []; for (let i = 0; i < n; i++) T.push(DEFS.tangent(S, i, C));
  const at = i => C ? ((i % n) + n) % n : clamp(i, 0, n - 1);
  let crest = null; // (made for the first race: a tenth of a second's work)
  const kc = new Float64Array(n); for (let i = 0; i < n; i++) { const a = T[at(i - 3)], b = T[at(i + 3)]; kc[i] = Math.atan2(a[1] * b[0] - a[0] * b[1], a[0] * b[0] + a[1] * b[1]) / (6 * STP); }
  function prepare() {
    if (crest) return; line ||= racingLine(S, hw - 1.7); crest = new Float64Array(n).fill(99);
    if (DEFS.ARENAS[id].ground === 'hills') for (let i = 3; i < n - 3; i++) { const y = j => { const t = T[j], l = line.lat[j]; return gnd(S.s[j * 2] - t[1] * l, S.s[j * 2 + 1] + t[0] * l); }, c = (y(i + 3) - 2 * y(i) + y(i - 3)) / (9 * STP * STP); if (c < -1e-4) crest[i] = Math.sqrt(15 / -c); } // over a crest no faster than keeps the wheels down
  }
  // the course at s metres past the start line, lat metres right of its middle: x, z (of the world), the way it goes
  function along(s, lat, out) {
    let i = s / STP; if (C) i = ((i % n) + n) % n; out = out || [0, 0, 0, 0];
    if (!C && (i < 0 || i > n - 1)) { const e = i < 0 ? 0 : n - 1, t = T[e], d = (i - e) * STP; out[0] = o[0] + S.s[e * 2] + t[0] * d - t[1] * lat; out[1] = o[1] + S.s[e * 2 + 1] + t[1] * d + t[0] * lat; out[2] = t[0]; out[3] = t[1]; return out; }
    const k = Math.floor(i), k2 = at(k + 1), f = i - k, t = T[k], u = T[k2], tx = t[0] + (u[0] - t[0]) * f, tz = t[1] + (u[1] - t[1]) * f;
    out[0] = o[0] + S.s[k * 2] + (S.s[k2 * 2] - S.s[k * 2]) * f - tz * lat; out[1] = o[1] + S.s[k * 2 + 1] + (S.s[k2 * 2 + 1] - S.s[k * 2 + 1]) * f + tx * lat; out[2] = tx; out[3] = tz; return out;
  }
  const val = (A, s) => { const i = C ? (((s / STP) % n) + n) % n : clamp(s / STP, 0, n - 1), k = Math.floor(i), f = i - k; return A[k] + (A[at(k + 1)] - A[k]) * f; };
  // where a car is: s goes on from where it was (laps add up), found near there, or anywhere if it has been moved
  function locate(q, x, z) {
    x -= o[0]; z -= o[1]; let best = 1e18, bi = 0; const i0 = Math.round(q.s / STP), d2 = i => { const k = at(i); return (S.s[k * 2] - x) ** 2 + (S.s[k * 2 + 1] - z) ** 2; };
    for (let i = i0 - 10; i <= i0 + 14; i++) { const d = d2(i); if (d < best) { best = d; bi = i; } }
    if (best > (hw + 30) ** 2) { let b = best; for (let i = 0; i < n; i += 2) { const d = d2(i); if (d < b * 0.5) { b = d; const turn = C ? Math.round((q.s / STP - i) / n) * n : 0; bi = i + turn; best = d; } } }
    if (!C) bi = clamp(bi, 0, n - 1);
    const k = at(bi), t = T[k], dx = x - S.s[k * 2], dz = z - S.s[k * 2 + 1]; q.s = bi * STP + dx * t[0] + dz * t[1]; q.lat = dz * t[0] - dx * t[1]; return q;
  }

  // ---- the pits (a long race: everyone comes in once): how far right of the middle the way in, the lane and the way out are at s metres past the line
  const PL = S.pit, IN = 110, boxAt = i => PL.b0 + (PL.b1 - PL.b0) * (i + 0.5) / DEFS.PIT_N, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function pitWay(s, box, from) { // s: metres past the start line (minus: before it)
    const lane = PL.lat - 1.9, into = ease((s - box + 17) / 12) - ease((s - box - 4) / 11); if (s < PL.a) return from + (lane - from) * ease((s - PL.a + IN) / IN); if (s > PL.b) return lane + (from - lane) * ease((s - PL.b) / IN); return lane + into * 2.8; }
  const list = [], others = new Map(); let t0 = 0, host = false, endT = 0, repT = 0, laps = S.laps;
  const lagOf = B => (api.now() - t0) / 1000 - DEFS.botWhen(id, B.si, B.k, B.s, laps);

  // what this driver in this car can do: the speed to be at round the whole course
  function profile(B) {
    const P = B.v.ph, sk = B.skill, V = B.V || (B.V = new Float32Array(n)), mu = P ? P.mu : 1.1, lat = mu * G * (0.55 + 0.29 * sk), brk = mu * G * (0.42 + 0.32 * sk); B.lat0 = lat; B.brk = brk;
    for (let i = 0; i < n; i++) V[i] = Math.min(90, crest[i], Math.sqrt(lat / Math.max(1e-5, Math.abs(line.k[i]))));
    for (let p = 0; p < (C ? 2 : 1); p++) for (let i = n - (C ? 1 : 2); i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[at(i + 1)] ** 2 + 2 * brk * STP));
  }
  function put(B, s, lat, speed) { // its car, new, on the course
    const w = car(B), p = along(s, lat), v = new ctx.Vehicle(w.type || 'sports', p[0], p[1], Math.atan2(p[2], p[3]), w.tint, w.model);
    v.keep = true; v.driver = 'bot'; v.bot = B; v.mode = 'free'; v.vel.set(p[2] * speed, p[3] * speed); v.speed = speed; v.ai = drive; ctx.settleCar(v);
    B.v = v; B.s = s; B.lat = lat; B.stuck = 0; B.model = v.m.model; profile(B); return v;
  }
  function start(r) {
    clear(); prepare(); t0 = r.t0; laps = r.laps || S.laps; host = !r.h || r.h === api.myId(); endT = 0;
    for (const [u, name, si, k, c] of r.b) {
      const ch = q => { const x = Math.sin(c * 12.9898 + q * 78.233) * 43758.5453; return x - Math.floor(x); }; // its character, the same in every game that watches
      const slot = DEFS.gridSlot(id, si), B = { u, name, si, k, c, skill: clamp((k - 0.78) / 0.27, 0, 1.05), push: ch(1), nerve: ch(2), wild: ch(3), react: 0.12 + 0.45 * ch(4) * (1.2 - k * 0.6), off: 0, side: 0, sideT: 0, err: 0, errT: 0, tow: 0, pitLap: C && PL && r.laps > S.laps ? Math.max(1, Math.round(r.laps / 2 - 0.5 + (ch(5) - 0.5) * 2.2)) : 0, pit: '', done: false, gone: '', wait: 0, best: 0 };
      const row = Math.floor(si / 2), back = 9 + row * 10 + (si % 2) * 5; list.push(B); put(B, -back, (si % 2 ? -1 : 1) * hw * 0.42, 0);
      B.v.pos.x = o[0] + slot[0]; B.v.pos.z = o[1] + slot[1]; B.v.rotY = slot[2]; ctx.settleCar(B.v); B.off = B.lat - val(line.lat, B.s);
    }
  }
  function clear() { for (const B of list) if (B.v && !B.v.removed && B.v !== ctx.player.inCar) B.v.remove(); list.length = 0; others.clear(); t0 = 0; }
  function track(key, v, s0) { // another car: yours, or another player's ({ pos, vel, spec, rotY })
    let q = others.get(key); if (!v) { others.delete(key); return null; }
    if (!q || s0 !== undefined) others.set(key, q = { key, s: s0 ?? 0, lat: 0, v }); q.v = v; locate(q, v.pos.x, v.pos.z); return q;
  }

  // ---- one driver, one step
  const pt = [0, 0, 0, 0];
  function drive(v, dt) {
    const B = v.bot, e = (api.now() - t0) / 1000, sp = v.vel.length(); locate(B, v.pos.x, v.pos.z); B.sp = sp;
    if (B.pitLap && !B.done && !B.pit && B.s > B.pitLap * L + PL.a - IN - 12) B.pit = 'in'; // it comes in at the end of its lap
    if (B.pit && B.pit !== 'over') { pits(v, B, dt, sp); return; }
    if (e < B.react || B.hold) { steerTo(v, v.pos.x + v.fx * 20, v.pos.z + v.fz * 20, dt, { stop: true }); return; }
    const all = [...list, ...others.values()], base = val(line.lat, B.s), half = v.spec.W / 2, room = hw - half - 0.25;
    let vmax = 99, want = 0, tow = 0, lo = -room, hi = room;
    // ---- the cars round it
    let block = null, bd = 1e9;
    for (const q of all) {
      if (q === B || !q.v || q.v.removed || q.gone === 'far') continue; let ds = q.s - B.s; if (C) ds = ((ds % L) + L * 1.5) % L - L / 2; if (Math.abs(ds) > 90 || Math.abs(q.lat) > hw + 6) continue;
      const len = (q.v.spec.L + v.spec.L) / 2, wid = (q.v.spec.W + v.spec.W) / 2, dl = q.lat - B.lat, gap = ds - len, qv = q.v.vel.length() * (q.v.vel.x * v.fx + q.v.vel.y * v.fz >= 0 ? 1 : -1);
      if (Math.abs(ds) < len + 1.2) { // alongside: leave it a car's width
        if (dl > 0) hi = Math.min(hi, q.lat - wid - 0.45); else lo = Math.max(lo, q.lat + wid + 0.45);
        if (Math.abs(dl) < wid && ds > 0) vmax = Math.min(vmax, qv - 1.5);
      } else if (ds > 0) {
        if (gap < 32 && Math.abs(dl) < wid + 0.3 && sp > 25) tow = Math.max(tow, 1 - gap / 34);
        const close = sp - qv, near = gap < 7 + sp * 0.28 || (close > 0 && gap / close < 2.6); if (near && gap < bd) { bd = gap; block = q; }
      }
    }
    B.tow += (tow - B.tow) * Math.min(1, dt * 2); if (v.base) v.spec.acc = v.base.acc * (B.pow || 1) * (1 + 0.16 * B.tow); // in the hole in the air behind a car
    // ---- round the car in front: which side, and whether at all
    B.sideT -= dt;
    if (block) {
      const wid = (block.v.spec.W + v.spec.W) / 2 + 0.55 + (1 - B.nerve) * 0.35, ahead = clamp(bd + 10, 12, 60), bend = val(kc, B.s + ahead), ql = block.lat, qv = block.v.vel.length();
      const L0 = ql - wid, R0 = ql + wid, okL = L0 > -room, okR = R0 < room; // left of it, right of it
      if (B.sideT <= 0 || (B.side < 0 && !okL) || (B.side > 0 && !okR)) {
        const cost = l => Math.abs(l - B.lat) + Math.abs(l - val(line.lat, B.s + ahead)) * 0.5 + (bend > 0.004 ? l : bend < -0.004 ? -l : 0) * 0.35; // near to where it is, near the line, the inside of the next bend (a bend to the left: small lat)
        B.side = okL && (!okR || cost(L0) < cost(R0)) ? -1 : okR ? 1 : 0; B.sideT = 1.3 + 1.2 * (1 - B.nerve);
      }
      const clear = B.side && Math.abs(B.lat - ql) > (block.v.spec.W + v.spec.W) / 2 + 0.2, tight = Math.abs(bend) > 0.012 + 0.01 * B.nerve && bd > 3;
      if (B.side && !tight) want = (B.side < 0 ? Math.min(L0, base) : Math.max(R0, base)) - base; else B.side = 0;
      if (!clear) { const keep = 1.2 + (1 - B.push) * 2 + sp * 0.03; vmax = Math.min(vmax, qv + Math.max(-9, (bd - keep) * (B.side ? 1.5 : 0.9))); } // still behind it: no closer than it likes
    } else if (B.sideT < -0.6) B.side = 0;
    // ---- a corner got wrong now and then: in too fast, or the back steps out and it lifts
    B.errT -= dt; if (B.errT <= 0) { B.errT = 6 + Math.random() * 14; B.err = !B.done && Math.random() < 0.1 + 0.34 * (1 - B.skill) * (0.4 + B.wild) ? 1 : 0; B.errL = (Math.random() - 0.5) * 2.4; }
    if (B.err > 0) { B.err -= dt / 2.6; want += B.errL * Math.min(1, B.err * 2); }
    // ---- to the lane it wants, no faster across than a driver would go
    const goal = clamp(base + want, Math.min(lo, hi), Math.max(lo, hi)) - base, rate = (1.4 + sp * 0.07) * (hi < room || lo > -room ? 1.8 : 1); B.off += clamp(goal - B.off, -rate * dt, rate * dt);
    // ---- how fast: its line's speed; tighter or wider than the line, what that bends
    const look = B.s + sp * 0.06; let lim = val(B.V, look) * (1 + (B.err > 0.3 ? 0.07 : 0));
    if (Math.abs(B.off) > 0.8) { const w = Math.min(1, (Math.abs(B.off) - 0.8) / 2), k = Math.max(Math.abs(val(line.k, look)), Math.abs(val(kc, look)) / Math.max(0.3, 1 + val(kc, look) * (base + B.off)) * 0.92); lim = Math.min(lim, lim + (Math.sqrt(B.lat0 / Math.max(1e-5, k)) - lim) * w); }
    if (!host) { const g = (e - (B.lag || 0)) > 0 ? DEFS.botAt(id, B.si, B.k, e - (B.lag || 0), laps).d - B.s : 0; lim *= clamp(1 + g / 160, 0.6, 1.12); } // somebody else's race: where the room has it
    else lim *= B.band || 1;
    vmax = Math.min(vmax, lim, B.done ? (C ? 26 : Math.max(0, (LEN + 95 - B.s) * 0.45)) : 99);
    // ---- the wheel: toward a point on its lane some way ahead (the nearer, the slower it goes)
    const ld = clamp(3.5 + sp * 0.42, 6, 34), sa = B.s + ld; along(sa, clamp(val(line.lat, sa) + B.off, -hw - 1, hw + 1), pt);
    const diff = wrap(Math.atan2(pt[0] - v.pos.x, pt[1] - v.pos.z) - v.rotY);
    if (sp < 4 || Math.abs(diff) > 0.9 || !v.ph) { steerTo(v, pt[0], pt[1], dt, { maxSpeed: Math.max(4, vmax), lat: 9 }); }
    else {
      const P = v.ph, need = Math.atan2(2 * P.wb * Math.sin(diff), ld) * (1 + sp * sp * 0.0009), can = Math.min(P.dMax, Math.atan(P.wb * P.mu * G * 1.15 / Math.max(1, sp * sp)) + 0.045);
      const over = sp - vmax, thr = over > 0.6 ? -clamp(over / 4, 0.12, 1) : over > -0.8 ? 0.35 : 1, use = Math.abs(need / can), gas = thr > 0 ? thr * clamp(1.5 - use * 0.75, 0.35, 1) * (0.93 + 0.07 * B.skill) : thr;
      ctx.drivePhysics(v, gas, clamp(need / can, -1, 1), false, false, dt); ctx.carHitWorld(v); ctx.settleCar(v, dt);
    }
    // ---- in trouble
    B.stuck = sp < 2.5 && !B.done ? B.stuck + dt : 0; if (B.stuck > 5 || (Math.abs(B.lat) > hw + 26 && !B.done)) B.reset = true;
  }

  // the pit lane: in at the limit, stop on the mark, four tyres and a tank, and away
  function pits(v, B, dt, sp) {
    const s = B.s - B.pitLap * L, box = boxAt(B.si), base = val(line.lat, B.s), to = box - s; let vmax = s < PL.a ? Math.min(val(B.V, B.s), 16 + Math.max(0, PL.a - 15 - s) * 0.24) : s < PL.b ? 16.2 : 60, ld = clamp(4 + sp * 0.4, 5, 24);
    if (B.pit === 'in') { vmax = Math.min(vmax, Math.sqrt(Math.max(0, to - 0.4) * 2 * 4.2) + 0.2); if (to < 1.3 && sp < 5 || to < -3) { B.pit = 'box'; B.pitT = 5.5 + 3 * (1 - B.skill) + Math.random() * 2; } }
    if (B.pit === 'box') { v.vel.multiplyScalar(Math.exp(-dt * 9)); v.speed = v.vel.length(); const lane = PL.lat - 1.9, busy = [...list, ...others.values()].some(q => { if (q === B || !q.v || q.v.removed) return false; const ds = ((q.s - B.s) % L + L * 1.5) % L - L / 2; return ds > -34 && ds < 7 && Math.abs(q.lat - lane) < 2 && (q.v.vel.length() > 1 || ds > -7); }); /* (it waits for a gap in the lane) */ if ((B.pitT -= dt) <= 0 && (!busy || B.pitT < -12)) { B.pit = 'out'; B.fresh = true; v.health = Math.max(v.health, 95); } ctx.settleCar(v, dt); return; }
    for (const q of [...list, ...others.values()]) { if (q === B || !q.v || q.v.removed) continue; let ds = q.s - B.s; ds = ((ds % L) + L * 1.5) % L - L / 2; const len = (q.v.spec.L + v.spec.L) / 2; if (ds > 0 && ds < 40 && Math.abs(q.lat - B.lat) < (q.v.spec.W + v.spec.W) / 2 + 0.25) vmax = Math.min(vmax, q.v.vel.length() + Math.max(-6, (ds - len - 1.5) * 0.9)); }
    if (B.pit === 'out' && s > PL.b + IN) { B.pit = 'over'; B.off = B.lat - base; return; }
    const sa = B.s + ld, lat = pitWay(s + ld, B.pit === 'out' ? -1e4 : box, val(line.lat, sa)); along(sa, B.pit === 'out' && s < box + 12 ? Math.min(PL.lat + 0.9, lat + 2.8 * ease((box + 12 - s - ld) / 12)) : lat, pt); steerTo(v, pt[0], pt[1], dt, { maxSpeed: Math.max(1.2, vmax), lat: 9 });
    B.stuck = 0; B.jam = sp < 0.6 ? (B.jam || 0) + dt : 0; if (B.jam > 14) { B.jam = 0; B.pit = 'over'; B.reset = true; } // (a jam nobody gets out of: back on the track)
  }

  // ---- all of them, once a frame
  function update(dt) {
    if (!list.length) return; if (endT && (endT -= dt) <= 0) { clear(); return; }
    const e = (api.now() - t0) / 1000, f = ctx.focusPos(), me = others.get('me'), out = [];
    for (const B of list) {
      const v = B.v; if (!v || B.gone === 'far') continue;
      if (v === ctx.player.inCar || v.removed || (v.dead && !B.gone)) { if (!B.gone) { B.gone = 'out'; B.goneT = 0; } } // its car's a wreck, or somebody has taken it: out of the race
      if (B.gone) { if ((B.goneT += dt) > 25 && !v.removed && v !== ctx.player.inCar && Math.hypot(v.pos.x - f.x, v.pos.z - f.z) > 130) { v.remove(); B.gone = 'far'; } continue; }
      if (B.reset) { const s = B.s, p = along(s, val(line.lat, s)), seen = Math.hypot(v.pos.x - f.x, v.pos.z - f.z) < 140 && Math.hypot(p[0] - f.x, p[1] - f.z) < 200; if (!seen || (B.wait += dt) > 4) { const h = v.health, was = B.model; v.remove(); B.reset = false; B.wait = 0; put(B, s, val(line.lat, s), 8); B.v.health = Math.max(40, h); if (was !== B.v.m.model) B.model = B.v.m.model; B.off = 0; B.side = 0; B.puts = (B.puts || 0) + 1; } }
      else B.wait = 0;
      // they race you, not the clock: far ahead they ease off a little, far behind they find a little more (never past what the car can do)
      if (me && host) { const g = B.s - me.s, k = clamp((Math.abs(g) - 60) / 300, 0, 1); B.band = 1 - Math.sign(g) * k * (g > 0 ? 0.05 : 0.025); }
      const end = C ? laps * L : LEN; if (!B.done && B.s >= end) { B.done = true; const over = (B.s - end) / Math.max(5, B.sp || 5); B.fin = e - over; repT = 0; }
    }
    if (host && e > 0 && !endT && (repT -= dt) <= 0) { // tell the room how they are getting on
      repT = 0.5; const l = list.map(B => +(B.fin !== undefined ? B.fin - DEFS.botTable(id, B.si, laps).total / B.k : lagOf(B)).toFixed(3)); list.forEach((B, i) => { if (B.gone && B.fin === undefined) out.push(i); });
      api.act('bots', { l, o: out, f: list.map((B, i) => B.fin !== undefined ? i : -1).filter(i => i >= 0) });
    }
  }
  function order() { return [...list.map(B => ({ u: B.u, name: B.name, s: B.s, sp: B.sp || 0, B, out: !!B.gone, fin: B.fin })), ...[...others.values()].map(q => ({ u: q.key, s: q.s, sp: q.v.vel.length(), q, fin: q.fin }))].sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.s - a.s); }
  return { list, others, start, clear, update, track, order, along, locate, pitWay, boxAt, prepare, put, get line() { prepare(); return line; }, val, get on() { return list.length > 0; }, get t0() { return t0; }, end(secs) { if (list.length && !endT) endT = secs; }, lag(l) { if (!host) list.forEach((B, i) => { B.lag = l[i] || 0; }); }, L, LEN };
}
