// Drives every car of the catalogue through src/carphys.js on a flat, endless road, no browser: 0-100 km/h, 0-60 mph,
// the quarter mile, top speed, 100-0 km/h braking, the most cornering grip on a skidpad, and the same pull at 20 fps
// as at 120 (the steps must not care). Prints a table; --json writes it.
//   node tools/cars/bench.mjs [id or part of one ...] [--json out.json] [--fps 20]
import { readFileSync, writeFileSync } from 'node:fs';
import { makePhys, drive } from '../../src/carphys.js';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const want = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const cat = JSON.parse(readFileSync('assets/sf/catalog.json', 'utf8'));
const cars = cat.cars.filter(e => !want.length || want.some(w => e.id.includes(w)));
const ENV = { mu: 1, crr: 1, power: 1, grip: 1, vmax: 99, slope: 0, player: true, aids: true, brake: 1, gear: 1 };
const mk = () => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0 }, rotY: 0, speed: 0, steer: 0 });
function run(P, v, inp, dt, until, tmax = 120) { let t = 0; while (t < tmax) { drive(v, P, { ...inp, dt }, ENV); t += dt; if (until(v, t)) return t; } return null; }

const rows = [];
for (const e of cars) {
  const P = makePhys(e.ph, e.t, { L: e.L, W: e.W, H: e.H, wr: e.r }), dt = 1 / +(opt('fps') || 60);
  ENV.vmax = P.top + 0.3; // the governor the game sets (env.vmax: the car's real top speed; upgrades raise it)
  // pull away flat out
  let v = mk(); const t100 = run(P, v, { thr: 1, steer: 0 }, dt, v => v.speed >= 27.78);
  v = mk(); const t60 = run(P, v, { thr: 1, steer: 0 }, dt, v => v.speed >= 26.82);
  v = mk(); const tq = run(P, v, { thr: 1, steer: 0 }, dt, v => v.pos.z >= 402.3);
  v = mk(); let last = 0, top = 0; run(P, v, { thr: 1, steer: 0 }, 1 / 30, (v, t) => { if (t % 5 < 1 / 30) { if (v.speed - last < 0.05 && t > 20) return true; last = v.speed; } top = Math.max(top, v.speed); return false; }, 240);
  // 100-0
  v = mk(); run(P, v, { thr: 1, steer: 0 }, dt, v => v.speed >= 27.78); const z0 = v.pos.z; v.vel.x = 0; v.vel.y = 27.78;
  const tb = run(P, v, { thr: 0, steer: 0, brake: true }, dt, v => v.speed <= 0.3, 20); const brake = v.pos.z - z0;
  // skidpad: hold the speed, steer more until the car can't hold the line; the most lateral acceleration it held
  v = mk(); run(P, v, { thr: 1, steer: 0 }, dt, v => v.speed >= 22); let lat = 0;
  for (let k = 0; k < 600; k++) { const sp = v.speed, thr = sp < 22 ? 0.6 : sp > 22.5 ? -0.05 : 0.15; drive(v, P, { thr, steer: Math.min(1, k / 300), dt }, ENV); const a = Math.abs(v.pw.ay); if (k > 30) lat = Math.max(lat, Math.min(a, 20)); /* the car's own lagged sideways acceleration: a yaw rate times speed reads high on a car that spins */ }
  // power-on turn, the keyboard's W+A: from 50 and from 80 km/h, flat out and full lock for 3 s; the most the car's
  // travel turned away from its nose (more than ~25 degrees is a spin)
  const spin = (kmh, mu = 1) => { ENV.mu = mu; const u = mk(); run(P, u, { thr: 1, steer: 0 }, dt, u => u.speed >= kmh / 3.6); let b = 0;
    run(P, u, { thr: 1, steer: 1 }, dt, (u, t) => { const sp = Math.hypot(u.vel.x, u.vel.y); if (sp > 2) { let d = Math.atan2(u.vel.x, u.vel.y) - u.rotY; d = Math.atan2(Math.sin(d), Math.cos(d)); b = Math.max(b, Math.abs(d)); } return t >= 3; }, 4);
    ENV.mu = 1; return Math.round(b * 57.3); };
  const s50 = spin(50), s80 = spin(80), sg = spin(50, 0.65); /* sg: on grass or dirt (the game's off-road grip) */
  // the same pull-away at 20 fps
  v = mk(); const t100s = run(P, v, { thr: 1, steer: 0 }, 1 / 20, v => v.speed >= 27.78);
  rows.push({ id: e.id, t: e.t, kg: e.ph && e.ph.m, kw: e.ph && e.ph.kw, lay: e.ph && e.ph.lay, t100: t100 && +t100.toFixed(1), t60: t60 && +t60.toFixed(1), qm: tq && +tq.toFixed(1),
    top: Math.round(top * 3.6), real: e.ph ? Math.round(e.ph.top * 3.6) : null, brake: +brake.toFixed(1), tb: tb && +tb.toFixed(2), latG: +(lat / 9.81).toFixed(2), s50, s80, sg, d20: t100 && t100s ? +(t100s - t100).toFixed(2) : null });
}
const pad = (s, n) => String(s ?? '-').padEnd(n);
console.log(pad('car', 46), pad('kind', 7), pad('kg', 5), pad('kW', 4), pad('lay', 3), pad('0-100', 6), pad('0-60', 5), pad('1/4mi', 6), pad('top', 4), pad('real', 5), pad('100-0m', 7), pad('lat g', 6), pad('spin50', 7), pad('spin80', 7), pad('grass', 6), '20fps Δ');
for (const r of rows) console.log(pad(r.id.slice(0, 45), 46), pad(r.t, 7), pad(r.kg, 5), pad(r.kw, 4), pad(r.lay, 3), pad(r.t100, 6), pad(r.t60, 5), pad(r.qm, 6), pad(r.top, 4), pad(r.real, 5), pad(r.brake, 7), pad(r.latG, 6), pad(r.s50, 7), pad(r.s80, 7), pad(r.sg, 6), r.d20);
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(rows, null, 1));
