// How a gun moves: the kick through the hands and the eye, the slide, bolt or pump, trigger and hammer, the magazine in the hand that changes it, the sway of someone
// standing still. Springs, not curves, for what is held; short timed strokes for what is machined. No THREE needed but for the hand: tools/guns/action.mjs runs it in Node.
//   const A = createAction({ THREE, drop(mag, gun), rand })
//   A.fire(G, T, k)   a shot: G src/guns/specs.js GUNS, T tune(), k how well it is held (1 standing, less aiming or crouched)
//   A.step(dt, s)     once a frame, s: { G, T, U (the model's userData), cyc (seconds since the shot), dry (worked by hand, nothing fired), R (the reload), rounds, down (trigger held), aiming, still (0..1) }
//   A.view            { up, side } what the kick and the sway turned the view by in this step      A.arm   what holdWeapon takes as recoil      A.flip   the gun turned up in the hands
//   A.hands(gun, rig, R)   after the arms are posed: the magazine goes with the hand            A.ejectAt(G, U)  seconds from the shot to the case leaving
// The order of a shot (STYLE.md): trigger, hammer, gun back, slide back, case out, slide home. About 60 ms for a pistol.
export class Spring { // w: how stiff (rad/s), z: how damped (1: no overshoot)
  constructor(w, z) { this.w = w; this.z = z; this.x = 0; this.v = 0; }
  // a knock that carries it out to peak and no further
  hit(peak) { const z = this.z, q = Math.sqrt(1 - z * z); this.v += peak * this.w * Math.exp(z / q * Math.atan2(q, z)); }
  step(dt) { const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n, k = this.w * this.w, c = 2 * this.z * this.w; for (let i = 0; i < n; i++) { this.v += (-k * this.x - c * this.v) * h; this.x += this.v * h; } return this.x; }
  set(w, z) { this.w = w; this.z = z; } still() { this.x = this.v = 0; }
}
const ease = t => (t = t < 0 ? 0 : t > 1 ? 1 : t, t * t * (3 - 2 * t)), part = (t, a, b) => (t - a) / (b - a);
// a slide thrown back by the shot and pushed home by its spring: t seconds since, T there and back. 0 home, 1 back
export function slideAt(t, T) { if (t <= 0) return 0; const b = T * 0.4, s = T * 0.46; if (t < b) return Math.sin(Math.PI / 2 * Math.pow(t / b, 0.85)); if (t < s) return 1 - 0.05 * Math.sin(Math.PI * (t - b) / (s - b)); if (t < T) return 1 - Math.pow((t - s) / (T - s), 1.7); const r = t - T; return r < 0.03 ? 0.045 * Math.sin(Math.PI * r / 0.015) * (r < 0.015 ? 1 : 0) : 0; }
// a pump, and a bolt (lift it, back, forward, down): t since it was begun -> [back, lifted]
export const PUMP = 0.27, BOLT = 0.44;
export function pumpAt(t) { return t <= 0 || t >= PUMP ? 0 : t < 0.11 ? ease(t / 0.11) : t < 0.135 ? 1 : 1 - ease(part(t, 0.135, PUMP)); }
export function boltAt(t) { return t <= 0 || t >= BOLT ? [0, 0] : [t < 0.09 ? 0 : t < 0.2 ? ease(part(t, 0.09, 0.2)) : t < 0.23 ? 1 : 1 - ease(part(t, 0.23, 0.35)), t < 0.09 ? ease(t / 0.09) : t < 0.35 ? 1 : 1 - ease(part(t, 0.35, BOLT))]; }
export const cycleOf = (G, cd = 1) => Math.min(0.074, 0.05 + (G.casing ? G.casing[0] : 0.02) * 0.45, Math.max(0.03, cd * 0.86));

export function createAction({ THREE = null, drop = null, rand = Math.random } = {}) {
  const up = new Spring(18, 0.52), side = new Spring(16, 0.5), back = new Spring(58, 0.42), flip = new Spring(44, 0.4), roll = new Spring(40, 0.38), trig = new Spring(90, 0.9), view = { up: 0, side: 0 }; let drift = 0, seenUp = 0, seenSide = 0, clock = rand() * 90, sx = 0, sy = 0, arm = 0, held = null, home = null, dropped = null, last = '';
  const V = () => (THREE ? new THREE.Vector3() : null), _p = V(), _o = V(), _a = V();
  function fire(G, T, k = 1) { // small and quick for a small round, slow and heavy for a big one
    const w = 7 + G.settle * 1.35, j = 0.85 + rand() * 0.3, kick = T.kick * k; up.set(w, 0.5); side.set(w * 0.9, 0.48); back.set(w * 3.1, 0.42); flip.set(w * 2.3, 0.38); roll.set(w * 2.1, 0.36);
    up.hit(G.up * kick * j * 1.15); drift += G.up * kick * j * 0.28; side.hit((rand() * 2 - 1) * G.side * T.side * kick * 1.3); back.hit(Math.min(1, 0.22 + G.up * 13) * (0.5 + 0.5 * T.kick) * (0.9 + rand() * 0.2)); flip.hit(Math.min(0.2, 0.012 + G.up * 2.1) * kick); roll.hit((rand() - 0.38) * Math.min(0.09, G.up * 1.6) * kick);
  }
  function step(dt, s) {
    const { G, T, U, R } = s; clock += dt; view.up = view.side = 0;
    { const d = drift * Math.min(1, dt * 22); drift -= d; const u = up.step(dt), q = side.step(dt); view.up = u - seenUp + d; view.side = q - seenSide; seenUp = u; seenSide = q; }
    arm = back.step(dt); flip.step(dt); roll.step(dt);
    // breath and sway: slow, never the same twice; less crouched or with something to steady it, more on the move
    { const a = s.aiming && G ? 0.00105 * (T.aim || 1) * (1 + G.up * 7) * (1 + 1.6 * (1 - (s.still ?? 1))) * (s.low ? 0.6 : 1) : 0, x = a * (Math.sin(clock * 0.83) * 0.6 + Math.sin(clock * 1.93 + 1.3) * 0.3 + Math.sin(clock * 5.1 + 0.4) * 0.09), y = a * (Math.sin(clock * 1.38) * 0.85 + Math.sin(clock * 2.71 + 2) * 0.22 + Math.sin(clock * 6.3) * 0.07); view.up += y - sy; view.side += x - sx; sx = x; sy = y; }
    if (!U || !G) return;
    const t = s.cyc - (G.cycle && !s.dry ? G.cycle : 0), empty = G.mag && s.rounds <= 0 && !(R && R.t / R.dur > 0.84); let k = 0, lift = 0;
    if (U.lift) [k, lift] = boltAt(t); else if (U.pump) k = pumpAt(t); else if (!s.dry) k = slideAt(s.cyc, cycleOf(G, s.cd));
    if (!U.lift && !U.pump && R && !R.shell && R.empty) { const q = R.t / R.dur; k = q < 0.8 ? 1 : 1 - Math.pow(Math.min(1, (q - 0.8) / 0.045), 1.7); } else if (empty && !G.cycle && !U.barrels && (k > 0.9 || s.cyc > cycleOf(G, s.cd) * 0.4)) k = 1; // the last one: it stays open
    if (U.slide) { U.slide.position.z = -U.travel * k; if (U.lift) { const y = U.lift[0], a = U.lift[1] * lift, c = Math.cos(a), n = Math.sin(a); U.slide.rotation.z = a; U.slide.position.x = y * n; U.slide.position.y = y - y * c; } }
    if (U.charge) { if (U.pump) U.charge.position.z = -U.travel * U.follow * k; else { const q = R && R.empty ? R.t / R.dur : 0, h = q > 0.68 && q < 0.86 ? (q < 0.78 ? ease(part(q, 0.68, 0.78)) : 1 - Math.pow(part(q, 0.78, 0.86), 1.6)) : 0; U.charge.position.z = -U.travel * (U.follow || 1) * h; } }
    trig.x += ((s.down ? 1 : 0) - trig.x) * Math.min(1, dt * (s.down ? 60 : 22)); if (U.trigger) U.trigger.rotation.x = (U.pull || 0.2) * trig.x; if (U.hammer) U.hammer.rotation.x = (U.cock || 0.6) * (s.cyc < 0.012 ? 0 : Math.min(1, s.cyc < 0.2 && !s.dry ? Math.max(k * 1.6, s.cyc > 0.045 ? 1 : 0) : 1));
    if (U.chamber) U.chamber.visible = k < 0.12 && !empty; if (U.rounds) U.rounds.visible = !(s.rounds <= 1 && !R);
    A.back = k;
  }
  // the magazine: let go of, or carried to the belt; a full one comes back in the hand, meets the well and is pushed home. The hand is where holdWeapon (src/humans.js) put it
  function hands(gun, hand, R) {
    const U = gun && gun.userData, m = U && U.mag; if (!m || !_p) return; const id = U.id; if (!R || R.shell || id === 'rpg' || id === 'gl') { if (held) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.visible = true; held = home = null; } last = ''; return; }
    const q = R.t / R.dur; if (held !== R) { held = R; home = null; dropped = false; last = ''; } if (q < 0.1) return; hand.getWorldPosition(_p); gun.worldToLocal(_p); if (!home) home = _p.clone();
    _o.copy(_p).sub(home); const ax = U.axis || _a.set(0, -1, 0), along = _o.dot(ax), off = Math.max(0, Math.min(1, (along - 0.05) / 0.07)); // the first 5 cm it can only slide in its well
    if (q >= 0.6) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.visible = true; return; }
    if (R.empty && q < 0.37) { if (!dropped && q > 0.115) { dropped = true; if (drop) drop(m, gun); } m.visible = !dropped; return; }
    m.visible = !(q > 0.34 && q < 0.4); const w = q > 0.52 ? 1 - ease(part(q, 0.52, 0.585)) : 1; m.position.copy(ax).multiplyScalar(Math.max(0, Math.min(along, 0.3))).lerp(_o, off).multiplyScalar(w); m.rotation.set(0.3 * off * w, 0, 0.5 * off * w);
  }
  const A = { fire, step, hands, view, back: 0, get arm() { return arm; }, get flip() { return flip.x; }, get roll() { return roll.x; }, ejectAt: (G, U) => (G.cycle ? G.cycle + (U && U.lift ? 0.17 : 0.09) : cycleOf(G) * 0.38), still() { for (const s of [up, side, back, flip, roll]) s.still(); drift = seenUp = seenSide = arm = 0; }, get quiet() { return Math.abs(back.x) + Math.abs(flip.x) < 1e-3; } };
  return A;
}
