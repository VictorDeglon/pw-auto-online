// Car physics: a four-wheel model of each car from what the real one is (tools/sketchfab/roster.mjs: mass, power,
// torque, layout, top speed, gears) and where the model's own wheels are. What it uses (written up in the project doc):
//  - Tyres: a normalised Pacejka "magic formula" curve, F = mu Fz sin(C atan(B s)), C 1.35 and B 2.32 so the peak
//    is at s = 1 and a sliding tyre keeps ~85% of it (a slide is caught, not a skate); s is the combined slip, slip ratio over its peak (~0.1) and slip
//    angle over its peak (~7 deg) taken together, so braking or spinning up eats cornering grip (the friction circle)
//  - Load: the weight on each wheel from the static split (by layout) plus the transfer from braking, accelerating
//    and cornering (m a h / wheelbase, m a h / track, roll stiffness front 64%, as road cars are set up to understeer), through a short lag for the springs;
//    grip grows slower than load (load sensitivity), which is where understeer comes from
//  - Wheels spin on their own (inertia, drive and brake torque, the road's force back): wheelspin, lock-ups and
//    the handbrake slide come out of that; integrated semi-implicitly so a stiff tyre can't blow up
//  - Engine: a torque curve through the car's real peak torque and power, idle to redline, a rev limiter, engine
//    braking; an automatic gearbox (geometric ratios, the top speed in the last gear before the overdrives), a
//    torque converter at pull-away, the time a shift takes; electric cars: one ratio, full torque to base speed
//  - Drivetrain: front, rear or all-wheel drive with the layout's split, open differentials with a little lock
//  - Resistances: aero drag 1/2 rho CdA v^2 (CdA by body, never more than lets the car reach its real top speed),
//    rolling resistance Crr Fz, gravity along a slope
//  - Brakes: front-biased, ABS (not on old cars) letting go of a wheel as it slips past the tyre's peak; the handbrake locks the rears
//  - Aids, on old cars too (a keyboard's throttle is all or nothing): traction control trims power to a spinning wheel;
//    stability control brakes one front wheel when the car yaws faster than it's being steered, and takes power off while
//    the tail is stepping out. Steering for a keyboard: full lock in a quarter of a second, but never past the angle the
//    front tyres pull hardest at, so holding the key down turns the car as tightly as it can go at any speed
//  - Crashes (bump, knock): one impulse where the cars touch, by their weight, with next to no bounce
// How it feels, in numbers, and what a hit does to a car: node tools/cars/handling.mjs --check
//  - Steps of at most 1/120 s (as many as a frame needs), so it behaves the same at 20 fps as at 144.
// Units: metres, seconds, kilograms, newtons, radians. Car frame: f forward (sin yaw, cos yaw), s to the left
// (cos yaw, -sin yaw); a positive yaw rate turns f toward s, a positive steer turns left.

const G = 9.81, RHO = 1.2, H_MAX = 1 / 120, C_SHAPE = 1.35, B_SHAPE = 2.32, CB = C_SHAPE * B_SHAPE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const shape = s => Math.sin(C_SHAPE * Math.atan(B_SHAPE * s));
const RPM = 60 / (2 * Math.PI);
// Top speeds: the real car's up to TOP_K (143 mph), and past that less than half of what's left: these are two-lane roads
// with traffic, not a runway (a 246 mph hypercar does about 189). VCAP: the most any car does, whatever is bolted to it
const TOP_K = 64;
export const VCAP = 92;
export const topOf = t => t > TOP_K ? TOP_K + (t - TOP_K) * 0.45 : t;

// static weight on the front axle, by layout; how the drive splits front:rear
const FRONT = { FF: 0.62, FR: 0.53, F4: 0.56, MR: 0.42, M4: 0.43, RR: 0.39, R4: 0.40, EF: 0.57, ER: 0.48, E4: 0.50 };
const DRIVE = { FF: 1, FR: 0, F4: 0.42, MR: 0, M4: 0.3, RR: 0, R4: 0.3, EF: 1, ER: 0, E4: 0.45 };
const CDA = { sports: 0.62, sedan: 0.68, police: 0.72, suv: 0.98, pickup: 1.12, van: 1.02, bus: 6.5 };

// A car's physics from its catalogue spec (e.ph) or, for anything without one, its kind; T: the built car (m: L, W,
// H, wr and wheels with their positions). Done once per body.
export function makePhys(ph, type, m, lift = 1) {
  const kind = type === 'police' ? 'sedan' : type;
  const D = ph || DEFAULTS[kind] || DEFAULTS.sedan;
  const lay = D.lay || 'FR', ev = lay[0] === 'E', mass = D.m, kw = D.kw, top = topOf(D.top || 50);
  const W = m.W || 1.85, L = m.L || 4.6, H = m.H || 1.45, R = clamp(m.wr || 0.33, 0.26, 0.5);
  // the wheels where the model has them, else where a car of this length would
  let zf = L * 0.31, zr = -L * 0.29, tf = W * 0.84, tr = W * 0.84;
  if (m.wheels && m.wheels.length >= 4) {
    const fw = m.wheels.filter(w => w.front), rw = m.wheels.filter(w => !w.front), P = w => w.piv.position;
    if (fw.length >= 2 && rw.length >= 2) {
      zf = fw.reduce((a, w) => a + P(w).z, 0) / fw.length; zr = rw.reduce((a, w) => a + P(w).z, 0) / rw.length;
      tf = Math.abs(P(fw[0]).x - P(fw[1]).x) || tf; tr = Math.abs(P(rw[0]).x - P(rw[1]).x) || tr;
      if (zf < zr) { const t = zf; zf = zr; zr = t; }
    }
  }
  const wb = Math.max(1.6, zf - zr), wf = FRONT[lay] ?? 0.55;
  const zc = zf - wb * (1 - wf); // the centre of mass along the car: nearer the heavier axle
  const hcg = clamp(0.12 + 0.29 * H, 0.38, 0.95);
  const cvt = !ev && D.g === 1; // a CVT: drawn as ten close ratios that change in no time
  const classic = D.old != null ? !!D.old : !cvt && (D.g || 6) <= 4 && top < 56, aids = !classic; // old: from before ABS, traction and stability control (roster.mjs oldOf)
  const sporty = type === 'sports' || kw / mass > 0.2, RF = 0.64; // RF: the front's share of the roll stiffness
  const mu = kw / mass > 0.27 ? 1.3 : sporty ? 1.2 : kind === 'pickup' || kind === 'van' ? 1.02 : 1.1; // hypercars on semi-slicks, sports tyres, road tyres, truck tyres
  // engine: redline and where peak torque and power sit; a torque curve through both
  const turbo = !ev && D.nm / kw > 1.75;
  const nk = D.nm / kw; // torque for its power: a high-revving engine makes its power with less of it
  const red = ev ? 0 : classic ? 5200 : kind === 'pickup' || kind === 'suv' || kind === 'van' ? 5900 : sporty ? (nk < 1.4 ? 8600 : nk < 1.6 ? 7500 : 6600) : 6500;
  let rP = red * 0.9, rT0 = turbo ? 1900 : red * 0.45, rT1 = turbo ? red * 0.62 : red * 0.62;
  let Tm = D.nm * lift; const P = kw * 1000 * lift;
  if (!ev) { const need = P / (rP / RPM); if (need > Tm) { rP = Math.min(red * 0.97, P / Tm * RPM); if (P / (rP / RPM) > Tm) Tm = P / (rP / RPM); } }
  const TP = ev ? 0 : P / (rP / RPM);
  // drag: the body's, but low enough that the power can push the car to its real top speed (a limiter can cut it)
  const eff = 0.88, Crr = 0.012, vTop = top;
  const cdaMax = (P * eff - Crr * mass * G * vTop) / (0.5 * RHO * vTop ** 3);
  const CdA = clamp(Math.min(CDA[kind] || 0.75, cdaMax > 0 ? cdaMax : 0.3), 0.25, 8);
  // gears: first runs out at about 30% of the top speed; the top speed comes in the last gear before the overdrives
  // (one on a 6- or 7-speed, two on an 8- to 10-speed: they're for cruising), just under the limiter; geometric steps
  // between, and on through the overdrives. Electric: one ratio, the motor's top speed at the car's
  const n = ev ? 1 : cvt ? 10 : Math.max(2, D.g || 6), wTop = vTop / R;
  const motorMax = 15000; // (an EV's top speed is where its motor reaches this: no torque past it)
  const over = ev || cvt ? 0 : n >= 8 ? 2 : n >= 6 ? 1 : 0, nTop = n - over;
  const rTop = ev ? (motorMax / RPM) / wTop : (red * 0.96 / RPM) / wTop, v1 = clamp(vTop * 0.3, 12, 24), r1 = ev ? rTop : (red * 0.97 / RPM) / (v1 / R);
  const step = nTop > 1 ? Math.pow(r1 / rTop, 1 / (nTop - 1)) : 1;
  const gears = []; for (let i = 0; i < n; i++) gears.push(r1 / Math.pow(step, i));
  const rev = gears[0] * 0.95;
  // a slow car is no fun to wait for: past what a car of its kind takes from 0 to 100 km/h, most of the rest is made up
  // with more pull (a 19 s Lada does it in about 11). Its top speed stays its own
  const t100 = zeroTo100(mass, P, Tm, gears, R, eff, DRIVE[lay] ?? 0, wf, mu), par = type === 'sports' ? 5.2 : 7.5;
  if (lift === 1 && t100 > par) return makePhys(ph, type, m, t100 / (par + (t100 - par) * 0.15));
  // brakes: enough to lock every wheel on dry asphalt, about 60:40
  const Tb = mass * G * 1.25 * R;
  return {
    mass, Izz: mass * (L * L + W * W) / 12 * 0.9, wb, zf, zr, zc, tf, tr, hcg, wf, R, mu, lay, ev, drive: DRIVE[lay] ?? 0,
    awd: (DRIVE[lay] ?? 0) > 0 && (DRIVE[lay] ?? 0) < 1, mmax: motorMax, kw, P, Tm, TP, rT0, rT1, rP, red, idle: ev ? 0 : 800, turbo, gears, rev, eff,
    Ie: ev ? 0.06 : clamp(0.08 + mass / 9000, 0.12, 0.35), Iw: clamp(0.6 + R * R * 9, 1.1, 2.4), CdA, Crr, top: vTop,
    Tbf: Tb * 0.6 / 2, Tbr: Tb * 0.4 / 2, Th: mass * G * 0.9 * R, kP: (type === 'pickup' || type === 'van') && kw < 200 ? 0.15 : 0.11, aP: sporty ? 0.105 : 0.13,
    dMax: type === 'sports' ? 0.56 : 0.62, rf: RF, aids, cyl: ev ? 0 : kw < 110 ? 4 : kw < 240 ? 6 : kw < 520 ? 8 : 12, shiftT: ev ? 0 : cvt ? 0.01 : sporty && n >= 7 ? 0.09 : classic ? 0.45 : 0.25, cvt,
    acc0: 100 / t100,
  };
}
// a rough 0-100 km/h time, for the showroom numbers (power and grip limited); acc0 is 100 over it (km/h a second)
function zeroTo100(m, P, Tm, gears, R, eff, drive, wf, mu) {
  let v = 0, t = 0; const dt = 0.02, share = drive === 1 ? wf : drive === 0 ? 1 - wf : 1;
  while (v < 27.78 && t < 40) { const Fp = Math.min(P * eff / Math.max(v, 2), Tm * gears[0] * eff / R), Fg = mu * m * G * share * 1.05; v += (Math.min(Fp, Fg) - 0.5 * 1.2 * 0.7 * v * v) / m * dt; t += dt; }
  return t + 0.3;
}
const DEFAULTS = {
  sedan: { m: 1450, kw: 140, nm: 250, lay: 'FF', top: 58, g: 6 }, suv: { m: 1900, kw: 200, nm: 360, lay: 'F4', top: 56, g: 8 },
  pickup: { m: 2300, kw: 260, nm: 500, lay: 'F4', top: 52, g: 6 }, sports: { m: 1450, kw: 330, nm: 520, lay: 'FR', top: 80, g: 7 },
  van: { m: 2000, kw: 160, nm: 330, lay: 'FF', top: 50, g: 6 }, bus: { m: 12000, kw: 220, nm: 1200, lay: 'FR', top: 28, g: 6 },
};

// the engine's torque at this speed and throttle, before the gearbox (N m)
function engineT(P, rpm, thr) {
  if (P.ev) { const w = Math.max(rpm, 1) / RPM; return Math.min(P.Tm, P.P / w) * thr; }
  let T;
  if (rpm <= P.rT0) T = P.Tm * (0.55 + 0.45 * clamp((rpm - P.idle) / Math.max(1, P.rT0 - P.idle), 0, 1));
  else if (rpm <= P.rT1) T = P.Tm;
  else if (rpm <= P.rP) T = P.Tm + (P.TP - P.Tm) * (rpm - P.rT1) / Math.max(1, P.rP - P.rT1);
  else T = P.TP * (1 - 0.35 * clamp((rpm - P.rP) / Math.max(1, P.red - P.rP), 0, 1.5));
  const fric = P.Tm * (0.04 + 0.1 * rpm / P.red); // pumping and friction: engine braking off the throttle
  return T * thr - fric * (1 - thr);
}

// per car: the state the steps carry (wheel speeds, gear, the lagged accelerations)
export function physState(v, P) {
  const sp = v.vel ? v.vel.x * Math.sin(v.rotY) + v.vel.y * Math.cos(v.rotY) : 0, w = sp / P.R;
  let gear = 1; if (!P.ev) { for (let i = 0; i < P.gears.length; i++) if (Math.abs(w) * P.gears[i] * RPM < P.red * 0.7) { gear = i + 1; break; } }
  return { w: [w, w, w, w], gear: sp < -0.5 ? -1 : gear, shift: 0, hold: 0, rpm: P.idle, ax: 0, ay: 0, d: 0, abs: [1, 1, 1, 1], esc: 0, slip: [0, 0, 0, 0], kap: [0, 0, 0, 0], tc: 1, hand: 0 };
}

// the game's tick count (frame(), once a tick): a car not driven last tick starts afresh. Counted in ticks, not time, so
// a long frame (a hitch, a page in the background) doesn't throw away its wheel speeds and gear
let TICK = 0;
export function frame() { TICK++; }
// After a hit (a wall, another car, a hard landing) the body's velocity has jumped and the wheels haven't: left alone they'd
// spin on at the old speed with no side grip, and the car would skate. So they take up the road's new speed at once, the
// aids start fresh, and for a moment (S.calm, ~1 s) the crumpled car digs in: the slide and the spin die down fast
export function settleHit(v, hard = 1) {
  const S = v.pw; if (!S || !S.P) return;
  const P = S.P, fx = Math.sin(v.rotY), fz = Math.cos(v.rotY), vf = v.vel.x * fx + v.vel.y * fz, w = vf / P.R;
  for (let i = 0; i < 4; i++) { S.w[i] = w; S.abs[i] = 1; S.kap[i] = 0; }
  S.tc = 1; S.shift = 0; S.ax *= 0.3; S.ay *= 0.3; S.calm = Math.max(S.calm || 0, clamp(hard, 0.3, 1));
  if (!P.ev && S.gear > 0) { let g = 1; for (let i = 0; i < P.gears.length; i++) { g = i + 1; if (Math.abs(w) * P.gears[i] * RPM < P.red * 0.7) break; } S.gear = g; }
}
// Two cars touching at (px, pz), n from a to b: one impulse there, by both cars' weight and how hard it is to turn them, with
// next to no bounce (bodies crumple). a, b: { pos, vel, spec, ph, yawV }; m: their weight. Changes both speeds, adds the
// turn to spinV, and returns the speed they met at (0: already parting).
export function bump(a, ma, b, mb, nx, nz, px, pz) {
  const arm = c => nx * (pz - c.pos.z) - nz * (px - c.pos.x), I = (c, m) => (c.ph && c.ph.Izz) || m * (c.spec.L ** 2 + c.spec.W ** 2) / 12 * 0.9, yaw = c => (c.yawV || 0) + (c.spinV || 0);
  const ca = arm(a), cb = arm(b), Ia = I(a, ma), Ib = I(b, mb), rv = (b.vel.x - a.vel.x) * nx + (b.vel.y - a.vel.y) * nz + yaw(b) * cb - yaw(a) * ca;
  if (rv >= 0) return 0;
  for (const c of [a, b]) if (c.pw && Math.hypot(c.vel.x, c.vel.y) < 1.5) c.pw.park = true; // it was standing: the driver's foot is on the brake, so a knock doesn't send it rolling
  const j = -1.08 * rv / (1 / ma + 1 / mb + ca * ca / Ia + cb * cb / Ib);
  a.vel.x -= j / ma * nx; a.vel.y -= j / ma * nz; b.vel.x += j / mb * nx; b.vel.y += j / mb * nz;
  a.spinV = clamp((a.spinV || 0) - j * ca / Ia, -1.2, 1.2); b.spinV = clamp((b.spinV || 0) + j * cb / Ib, -1.2, 1.2);
  return -rv;
}
// A car another game moves (the room's traffic, another player's) hears of a hit a moment later, and until then its reports
// drive it on through you. So here it takes the hit at once like any car, slides to a stop, and eases back to where they
// say it is once they've had time to answer: after `wait` s, or as soon as it drives on (sp > 1 m/s). o.knock: { x, z, r, vx, vz } to draw
export function knock(o, x, z, r, vel, spin) { o.knock = { x, z, r, vx: vel.x, vz: vel.y, w: spin || 0, t: 0, k: 0 }; }
export function knockStep(o, x, z, r, sp, wait, dt) {
  const K = o.knock; K.t += dt;
  if (!K.k) { const s = Math.hypot(K.vx, K.vz), n = Math.max(0, s - 8 * dt) / (s || 1); K.vx *= n; K.vz *= n; K.x += K.vx * dt; K.z += K.vz * dt; K.r += K.w * dt; K.w *= Math.exp(-4 * dt); }
  if (K.k || (K.t > 0.8 && sp > 1) || K.t > wait) { K.k = Math.min(1, K.k + dt / 1.2); const q = Math.min(1, dt / (1.2 * (1.001 - K.k) + dt)); K.x += (x - K.x) * q; K.z += (z - K.z) * q; K.r += Math.atan2(Math.sin(r - K.r), Math.cos(r - K.r)) * q; }
  if (K.k >= 1) o.knock = null;
  return K;
}
const _F = [0, 0], _w0 = [0, 0, 0, 0];
// One frame of driving. inp: { thr -1..1 (S brakes, then reverses), steer -1..1 (+ left), brake (a held stop),
// hand (handbrake), dt }. env: { mu (surface x weather x tyres), crr, power (x damage, x upgrades), grip, vmax (a
// governor), slope (sin of the pitch, + downhill), player, aids }. Moves v.pos, v.vel, v.rotY; sets v.speed, v.steer.
export function drive(v, P, inp, env) {
  let S = v.pw; if (!S || S.P !== P || S.t < TICK - 1) { S = v.pw = physState(v, P); S.P = P; } // a new body, or back from rails, a cutscene or a teleport (it missed a tick): the wheels start at the road's speed
  S.t = TICK;
  if (v.spinV) { S.r = (S.r || 0) + v.spinV; v.spinV = 0; } // a crash's spin: the tyres take it from here
  if (S.r === undefined) S.r = 0;
  const dt = Math.min(inp.dt, 0.1), n = Math.max(1, Math.ceil(dt / H_MAX - 1e-6)), h = dt / n;
  for (let i = 0; i < n; i++) step(v, P, S, inp, env, h);
  const fx = Math.sin(v.rotY), fz = Math.cos(v.rotY);
  v.speed = v.vel.x * fx + v.vel.y * fz; v.steer = S.d / P.dMax; v.steerA = S.d; v.yawV = S.r;
  v.rpm = S.rpm; v.gear = S.gear;
}

function step(v, P, S, inp, env, h) {
  const m = P.mass, th = v.rotY, fx = Math.sin(th), fz = Math.cos(th), sx = fz, sz = -fx;
  const vx = v.vel.x, vz = v.vel.y, vf = vx * fx + vz * fz, vs = vx * sx + vz * sz, sp = Math.hypot(vx, vz);
  const town = inp.hand ? 0 : clamp((25 - sp) / 12, 0, 1), muS = P.mu * env.mu * env.grip * (1 + 0.25 * town), muF = inp.hand ? 1 : 1.03 + 0.1 * town; // up to 90 km/h a little more grip than the real tyres have, the front ones most: from a camera behind the car, the real figure reads as slow
  // ---- pedals and the gear lever: S brakes, and once stopped reverses; W does the same the other way round
  let thr = inp.thr;
  if (S.gear > 0 && thr < 0 && vf < 0.6 && !inp.brake) S.gear = -1;
  else if (S.gear < 0 && thr > 0 && vf > -0.6) S.gear = 1;
  let acc = S.gear > 0 ? Math.max(thr, 0) : Math.max(-thr, 0), brk = S.gear > 0 ? Math.max(-thr, 0) : Math.max(thr, 0);
  if (S.park && (Math.abs(thr) > 0.02 || (sp < 0.1 && Math.abs(S.r) < 0.05))) S.park = false;
  if (inp.brake || S.park) { brk = 1; acc = 0; }
  else if (env.player && acc < 0.02 && brk < 0.02 && Math.abs(vf) < 0.4) brk = 0.3; // your foot on the brake at a standstill
  if (Math.abs(vf) > env.vmax || (S.gear < 0 && vf < -12)) acc = 0; // a governor (the game's own speed caps; reverse never past ~27 mph)
  // ---- steering: what you ask for, limited by speed to about what the front tyres can turn the car with
  // (and never further past the way the front axle is moving than its tyres pull hardest at: turned more, they only plow)
  const bf = Math.sign(inp.steer) * Math.atan2(vs + (P.zf - P.zc) * S.r, Math.max(Math.abs(vf), 3)) * (vf < 0 ? -1 : 1);
  const lim = Math.min(P.dMax, Math.atan(P.wb * Math.max(0.3, muS) * G * 1.15 / Math.max(vf * vf, 1)) + 0.045, vf < 0 ? 9 : Math.max(0.06, bf + P.aP * 1.05));
  const want = clamp(inp.steer, -1, 1) * (inp.hand ? Math.min(P.dMax, lim * 1.3) : lim), rate = (Math.abs(want) < Math.abs(S.d) ? 4.2 : 2.6) * (env.player ? 1 : 1.6);
  S.d += clamp(want - S.d, -rate * h, rate * h);
  // ---- load on each wheel: static, plus the lagged transfer from braking, accelerating and cornering
  const zf = P.zf - P.zc, zr = P.zr - P.zc, Wt = m * G, lx = m * S.ax * P.hcg / P.wb, ly = m * S.ay * P.hcg;
  const Ff = Wt * P.wf - lx, Fr = Wt * (1 - P.wf) + lx, lyf = ly * P.rf / P.tf, lyr = ly * (1 - P.rf) / P.tr;
  // wheels: 0 front-left, 1 front-right, 2 rear-left, 3 rear-right (left = +s); a left turn (ay > 0) loads the right
  const Fz = [Math.max(0, Ff / 2 - lyf), Math.max(0, Ff / 2 + lyf), Math.max(0, Fr / 2 - lyr), Math.max(0, Fr / 2 + lyr)];
  const L0 = [P.zf - P.zc, P.zf - P.zc, P.zr - P.zc, P.zr - P.zc], U0 = [P.tf / 2, -P.tf / 2, P.tr / 2, -P.tr / 2];
  const dl = S.d > 0 ? [1.07, 0.94] : [0.94, 1.07]; // Ackermann: the inside wheel turns more
  // ---- engine and gearbox
  const drv = P.drive, nd = drv > 0 && drv < 1 ? 4 : 2, isD = i => drv === 1 ? i < 2 : drv === 0 ? i >= 2 : true;
  let wd = 0; for (let i = 0; i < 4; i++) if (isD(i)) wd += S.w[i]; wd /= nd;
  const ratio = (S.gear < 0 ? -P.rev : P.gears[Math.min(S.gear, P.gears.length) - 1]) * (env.gear || 1); // gear < 1: taller gearing (engine upgrades raise the top speed)
  let Tout = 0, rpmW = Math.abs(wd * ratio) * RPM;
  if (S.shift > 0) S.shift -= h;
  if (P.ev) {
    S.rpm = rpmW; let T = engineT(P, Math.max(rpmW, 300), acc);
    if (rpmW > P.mmax) T = Math.min(T, 0); // the motor's limit: an electric car's top speed
    if (acc < 0.05 && Math.abs(vf) > 2 && !brk) T = -P.Tm * 0.12; // lift off: regenerative braking
    else if (acc < 0.05 && !brk && Math.abs(vf) < 2 && !env.player) T = P.Tm * 0.05; // creep (not yours: let go of the keys and it stays put)
    Tout = T * (S.gear < 0 ? -1 : 1);
  } else {
    // pull-away: the torque converter lets the engine run up to its stall speed and multiplies its torque
    const stall = P.idle + acc * (P.rT0 * 1.1 - P.idle);
    let rpm = rpmW, mult = 1;
    if (rpmW < stall) { rpm = stall; mult = 1 + 0.9 * (1 - rpmW / stall); }
    let T;
    if (S.shift > 0) T = 0;
    else if (acc < 0.02 && !brk && Math.abs(vf) < 2.5 && !env.player) T = P.Tm * 0.07; // an automatic in drive creeps (yours doesn't: on a keyboard, letting go means stay)
    else T = engineT(P, Math.max(rpm, P.idle), acc) * (rpmW < stall ? Math.max(mult, acc > 0.02 ? 1 : 0) : 1);
    if (rpmW < stall && acc < 0.02) T = Math.max(T, 0); // the converter slips: no engine braking near standstill
    if (rpm > P.red) T = Math.min(T, -P.Tm * 0.1); // the limiter
    S.rpm += (Math.max(rpm, P.idle) - S.rpm) * Math.min(1, h * 18);
    Tout = T * (S.gear < 0 ? -1 : 1);
    // the automatic: up near the limiter at full throttle (sooner when cruising), down when it lugs or you floor it
    // (up only once the road's speed is near the shift too, down by the road's speed alone, and not straight after going
    // up: a spinning tyre doesn't make it hunt between gears)
    if (S.hold > 0) S.hold -= h;
    if (S.gear > 0 && S.shift <= 0) {
      const up = P.red * (0.55 + 0.42 * acc), lo = P.red * (0.28 + 0.22 * acc), rpmV = Math.abs(vf / P.R * ratio) * RPM;
      if (S.gear < P.gears.length && rpmW > up && rpmV > up * 0.8) { S.gear++; S.shift = P.shiftT; S.hold = P.cvt ? 0.1 : 1.2; }
      else if (S.gear > 1 && rpmV < lo && (S.hold <= 0 || rpmV < P.idle * 1.2)) { const nr = Math.abs(vf / P.R * P.gears[S.gear - 2] * (env.gear || 1)) * RPM; if (nr < P.red * 0.9) { S.gear--; S.shift = P.shiftT * 0.7; } }
    }
  }
  // traction control: less power while a driven wheel spins up
  if (env.aids && acc > 0) {
    let k = 0; for (let i = 0; i < 4; i++) if (isD(i)) k = Math.max(k, S.kap[i] * Math.sign(Tout || 1));
    const over = k / P.kP - 1.15; // the slip it holds: a little past the peak, where the tyre pulls hardest
    S.tc = over > 0 ? Math.max(0.08, S.tc - h * (4 + over * 40)) : Math.min(1, S.tc + h * 2.5);
  } else S.tc = 1;
  // ---- stability control: brake the outside front when the car yaws more than the steering asks (or less), and
  // when the tail is stepping out (yawing past what the steering asks, or the car sliding sideways past ~6 degrees)
  // take power off too, as real systems do: full throttle and full lock is then a fast corner, not a spin
  let escL = 0, escR = 0;
  if (env.aids && !inp.hand && Math.abs(vf) > 3) {
    const rRef = vf * Math.tan(S.d) / (P.wb + 0.0025 * vf * vf), rMax = muS * G / Math.max(Math.abs(vf), 1);
    const want = clamp(rRef, -rMax, rMax), err = S.r - want;
    if (Math.abs(err) > 0.12) { const k = clamp((Math.abs(err) - 0.12) * 2.5, 0, 1) * P.Tbf * 0.8; if (err * want < 0 && Math.abs(S.r) < Math.abs(want)) { } else if (err > 0) escR = k; else escL = k; } // turning left too fast: brake the right front (too slowly: nothing, those tyres are busy turning)
    const dir = Math.sign(want || S.r), out = -dir * Math.atan2(vs, Math.abs(vf)); // the slide toward the outside of the turn (a car going round slowly points outside its travel the other way)
    const over = Math.abs(S.r) > Math.abs(want) && S.r * want >= 0 ? Math.abs(err) - 0.1 : 0, cut = clamp(Math.max(over * 3, (out - 0.1) * 5), 0, 0.85);
    if (cut > 0 && acc > 0) S.tc = Math.min(S.tc, 1 - cut);
  }
  const Tw = Tout * Math.abs(ratio) * P.eff * env.power * S.tc; // at the driven wheels, all together
  const Ie = !P.ev && S.shift <= 0 ? P.Ie * ratio * ratio * P.eff / nd : 0;
  // ---- each wheel: its slip, the tyre's force, and its own spin
  let FX = 0, FZw = 0, MZ = 0, skidF = 0, skidR = 0, lock = 0;
  const wl = S.w, w0 = _w0; for (let i = 0; i < 4; i++) w0[i] = wl[i]; // the diff's lock reads both wheels as they were (in turn, one side would see the other's new speed and the car would yaw on its own)
  for (let i = 0; i < 4; i++) {
    const front = i < 2, l = L0[i], u = U0[i];
    const d = front ? S.d * dl[i] : 0, cd = Math.cos(d), sd = Math.sin(d);
    const fwx = cd * fx + sd * sx, fwz = cd * fz + sd * sz, swx = cd * sx - sd * fx, swz = cd * sz - sd * fz;
    const px = vx + S.r * (l * sx - u * fx), pz = vz + S.r * (l * sz - u * fz); // the hub's velocity
    const wvx = px * fwx + pz * fwz, wvy = px * swx + pz * swz;
    const fzi = Fz[i], mui = muS * (front ? muF : 1) * (1.12 - 0.12 * fzi / Math.max(1, m * G / 4)); // grip grows slower than load
    const kp = P.kP, ap = P.aP, Vx = Math.max(Math.abs(wvx), 3), Vy = Math.max(Math.abs(wvx), 4);
    const tany = wvy / Vy;
    const force = w => { // longitudinal and lateral force at wheel speed w (out: _F)
      const kap = (w * P.R - wvx) / Vx, sxn = kap / kp, syn = tany / ap, s = Math.hypot(sxn, syn);
      if (s < 1e-6) { _F[0] = mui * fzi * CB * sxn; _F[1] = -mui * fzi * CB * syn; return kap; }
      const F = mui * fzi * shape(Math.min(s, 6)); _F[0] = F * sxn / s; _F[1] = -F * syn / s; return kap;
    };
    // torques on the wheel: drive (open diff, a little lock between the two), brakes, rolling resistance
    let Td = 0; if (isD(i)) { const share = drv > 0 && drv < 1 ? (front ? drv : 1 - drv) / 2 : 0.5; Td = Tw * share; const o = i ^ 1; if (isD(o)) Td += (w0[o] - w0[i]) * (P.lay[0] === 'M' || P.lay === 'FR' || P.lay === 'RR' ? 60 : 25); }
    let Tb = brk * (front ? P.Tbf : P.Tbr) * env.brake * S.abs[i] + (i === 0 ? escL : i === 1 ? escR : 0);
    if (!front && inp.hand) Tb += P.Th;
    const I = P.Iw + (isD(i) ? Ie : 0);
    const k0 = force(wl[i]), F0 = _F[0]; force(wl[i] + 0.5); const kS = Math.max(0, (_F[0] - F0) / 0.5) * P.R; // the tyre's stiffness against the spin
    const Trr = P.Crr * env.crr * fzi * P.R * Math.sign(wl[i]) * Math.min(1, Math.abs(wl[i]) * 2);
    let w1 = wl[i] + h * (Td - P.R * F0 - Trr) / (I + h * kS);
    const dB = h * Tb / (I + h * kS);
    if (Math.abs(w1) <= dB) w1 = 0; else w1 -= Math.sign(w1) * dB;
    wl[i] = w1;
    const kap = force(w1); S.kap[i] = kap; let Fx = _F[0], Fy = _F[1];
    // ABS: a wheel that starts to lock is let go, then the pressure comes back
    if (P.aids && brk > 0 && !(inp.hand && !front) && Math.abs(wvx) > 1.5 && kap < -kp * 1.12) S.abs[i] = Math.max(0.25, S.abs[i] - h * (12 + (-kap / kp - 1.12) * 60)); else S.abs[i] = Math.min(1, S.abs[i] + h * 7);
    if (fzi <= 0) { Fx = 0; Fy = 0; }
    const sl = Math.hypot(kap / kp, tany / ap); S.slip[i] = sl;
    if (sl > 1.6 && Math.abs(wvx) + Math.abs(wvy) > 2) { if (front) skidF = Math.max(skidF, sl); else skidR = Math.max(skidR, sl); }
    if (w1 === 0 && Math.abs(wvx) > 2) lock++;
    // into the world, and its turn on the body about the centre of mass
    const Wx = Fx * fwx + Fy * swx, Wz = Fx * fwz + Fy * swz; FX += Wx; FZw += Wz;
    const Ff_ = Wx * fx + Wz * fz, Fs_ = Wx * sx + Wz * sz; MZ += l * Fs_ - u * Ff_;
  }
  // ---- drag, slope
  const dr = 0.5 * RHO * P.CdA * sp; FX -= dr * vx; FZw -= dr * vz;
  const gl = m * G * env.slope; FX += gl * fx; FZw += gl * fz;
  if (S.calm > 0) { // just been hit: digging in sideways (up to ~0.5 g on top of the tyres), the spin dying down
    const c = S.calm, a = -clamp(vs * 4, -5 * env.mu, 5 * env.mu) * c; FX += m * a * sx; FZw += m * a * sz; S.r *= Math.exp(-h * 2.5 * c); S.calm = Math.max(0, c - h * 0.9);
  }
  // ---- integrate: the centre of mass and the yaw
  const ax = FX / m, az = FZw / m;
  v.vel.x += ax * h; v.vel.y += az * h; S.r += MZ / (P.Izz * (inp.hand ? 1.1 : 0.65)) * h; /* (turns in quicker than its weight says, but not into a handbrake slide; a crash's spin goes by the whole of it, in bump) */
  // at a near standstill with the brakes on, stop dead (no creeping on a hill)
  if ((brk > 0.5 || inp.hand) && Math.hypot(v.vel.x, v.vel.y) < 0.08 && acc < 0.05) { v.vel.x = v.vel.y = 0; S.r *= 0.5; }
  v.rotY += S.r * h;
  const zc = P.zc; v.pos.x += (v.vel.x - zc * S.r * sx) * h; v.pos.z += (v.vel.y - zc * S.r * sz) * h;
  // the springs' lag on the load transfer (and the body's lean, which follows the same numbers)
  const k = Math.min(1, h / 0.09);
  S.ax += ((ax * fx + az * fz) - gl / m - S.ax) * k; S.ay += ((ax * sx + az * sz) - S.ay) * k;
  S.skidF = skidF; S.skidR = skidR; S.lock = lock; S.brk = brk;
}

// what the tyres are doing, for the marks, smoke and screech: 1 rear sliding, 2 front sliding; and how hard (0..1)
export function skidOf(v) {
  const S = v.pw; if (!S) return [0, 0];
  let mask = 0, k = 0;
  if (S.skidR > 1.6) { mask |= 1; k = Math.max(k, (S.skidR - 1.6) / 2.5); }
  if (S.skidF > 1.6) { mask |= 2; k = Math.max(k, (S.skidF - 1.6) / 2.5); }
  if (S.lock >= 2) { mask |= 3; k = Math.max(k, 0.6); }
  return [mask, Math.min(1, k)];
}
