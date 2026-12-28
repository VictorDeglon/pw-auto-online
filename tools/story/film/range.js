// Beats 15 to 24 at the range: up to its door on his heels, in, the gun round his finger and over his shoulder, three rounds, and a finger to his hat.
// Given to createIntro as E.cut (src/story/intro.js), so the people, hands, guns and their sounds are the ones of the game. Places: metres in the room, x across, y up, z in from the front wall (outside it is less than nought)
import { SHOTS } from './cut.js';
export const DOOR = 6.905;
export const rangeCut = (o = {}) => I => {
  const { D, P, R, X, C, B, stand, walk, shooter, arm, fire, pose, hung, sound, lx, home, target, GOLD, LANE, AWAY, clamp, lerp, ease, out, part, mix, hole, muzzleOf, THREE, dirW, toRoom, lay } = I, V3 = THREE.Vector3, v = new V3(), w = new V3(), SX = lx, floor = z => { const [, f, L] = R.ramp, q = z + 0.295; return q >= 0 ? 0 : f * Math.min(1, -q / L); }, lane = [SX, 1.72, 5 + AWAY];
  const HOLES = [[0.004, 0.022], [0.021, -0.008], [-0.017, -0.011]], back = (A, d, y, side = 0) => [A.x - Math.sin(A.a) * d + side, A.y + y, A.z - Math.cos(A.a) * d], bump = (k, a, b, c) => k < b ? ease((k - a) / (b - a)) : 1 - ease((k - b) / (c - b)), still = [0, 0, 0];
  const pull = k => { let p = 0.25 * ease((k - 20.2) / 0.3); for (const s of SHOTS) p = Math.max(p, k < s ? ease((k - s + 0.3) / 0.28) : 1 - 0.55 * ease((k - s - 0.05) / 0.15)); return k > 22.4 ? 1 - ease((k - 22.4) / 0.3) : p; };
  const smokeFrom = (A, k, dt) => { if (!A.gun || !(dt > 0) || k < 21.05) return; const m = muzzleOf(A).clone(); X.heat = Math.max(X.heat, k > 22 ? 1 : 0.7); for (let i = 0; i < 3; i++) X.barrelSmoke(m, dt, 'bare'); if (k > 22.72 && k < 23.05) { const d = dirW(0.12, 0.16, 1); X.puff(m.x, m.y + 0.004, m.z, d.x * 1.1, 0.2, d.z * 1.1, 0.7, 0.008, 0.11, 0.66, 0.67, 0.7, 0.1, 0.9); } };
  const toHat = (k, a, b, c, d) => (A, dt) => { // two fingers to the brim, and the hat goes with them
    const u = ease((k() - a) / (b - a)) * (1 - ease((k() - c) / (d - c))); if (u <= 0.001) return; A.live.brim(v, 0.125); const al = dirW(0.34, 0.9, -0.05).normalize(), into = dirW(0.9, -0.3, -0.35).normalize(), wr = v.clone().addScaledVector(al, -0.165).addScaledVector(dirW(-1, 0, 0.1), 0.03), h = new V3(); A.live.B.lh.getWorldPosition(h); h.lerp(wr, u); h.addScaledVector(dirW(-0.5, 0, 0.7), 0.16 * Math.sin(Math.PI * u)); I.H.reach(A.live.B.lu, A.live.B.lf, A.live.B.lh, h, dirW(-0.45 * u, -1, 0.1 - 0.35 * (1 - u))); if (u > 0.3) { A.hands.l.face(dirW(0.1, 0.2, 1).lerp(al, clamp(u * 1.6 - 0.5, 0, 1)).normalize(), into); A.hands.l.rest({ curl: 0.1, each: [0.25, 0.02, 0.0, 0.45, 0.6], spread: 0.02 }); A.leftBusy = true; } };
  let K = 0; const list = [
    [13, 16.45, { // on his heels: his back is all there is, then it goes away from us and there's the place
      enter() { arm(C(), null); arm(B(), null); stand(B(), 2.2, -40, 0); hung(AWAY); C().curl = 0.42; },
      tick(k) { const A = C(); stand(A, 0, 0, 0); walk(A, [DOOR + 0.02, -3.9], [DOOR + 0.02, 0.5], k, 13.5, 18.5); A.y = floor(A.z); A.look = [DOOR - 0.5, 1.75, A.z + 4]; A.lookW = 0.4; A.flex = bump(k, 15.3, 15.6, 16.0); },
      cam(k) { const A = C(), u = ease((k - 14.95) / 1.15), d = lerp(0.3, 2.35, u); return [back(A, d, lerp(1.24, 1.12, u), lerp(0.02, 0.62, u)), [A.x + lerp(0, -0.42, u), A.y + lerp(1.24, 1.62, u), A.z + lerp(0.2, 1.2, u)], lerp(52, 58, u), lerp(0, 0.02, u)]; } }],
    [16.45, 18, { // inside, from the lanes: he comes out of the dusk in the door behind him
      enter() { stand(C(), 0, 0, 0); C().y = 0; D.fly.visible = false; },
      tick(k) { const A = C(); stand(A, 0, 0, 0); walk(A, [SX + 0.62, 2.55], [SX, home[1]], k, 16.2, 18.15); A.look = [SX + 0.1, 1.5, 7]; A.lookW = 0.7; A.tap = 0; A.flex = bump(k, 17.1, 17.45, 17.75); A.curl = 0.4; },
      cam: (k, u) => [[SX + 0.46 - u * 0.08, 1.13 + u * 0.05, 5.62 - u * 0.12], [SX + 0.02, 1.42 + u * 0.06, 3.6], 44 - u * 4, -0.02] }],
    [18, 19.32, { // out of the holster and round his finger
      enter() { shooter({ mode: null, aim: null, a: -0.25 }); arm(C(), 'pistol', GOLD); D.fly.visible = false; },
      tick(k) { const A = C(), u = ease(part(k, 18, 18.42)), s = part(k, 18.22, 19.3); A.hand = mix([SX + 0.26, 0.96, 4.18], [SX + 0.13, 1.27, 4.62], u); A.hand[1] += 0.016 * Math.sin(s * 19) * Math.sin(Math.PI * s); A.elbow = [0.7, -1, -0.4]; A.dir = mix([0.1, -1, 0.35], [-0.12, 0.12, 1], u); A.turn = Math.PI * 2 * 3 * (s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) ** 2); A.look = [SX + 0.12, 1.25, 4.8]; A.lookW = 0.85; A.tap = 0; },
      cam: (k, u) => [[SX + 0.62 - u * 0.1, 1.2 + u * 0.05, 5.32], [SX + 0.07, 1.3 + u * 0.05, 4.5], 36, 0.03 - u * 0.05] }],
    [19.32, 20.05, { // up past his ear, over once, and it's in his hand again
      enter() { arm(C(), null); D.fly.visible = true; },
      tick(k) { const A = C(), a = [SX + 0.13, 1.3, 4.64], b = [SX + 0.1, 1.4, 4.66], u = part(k, 19.32, 19.88); A.elbow = [0.7, -1, -0.4];
        if (u < 1) { const h = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + 1.15 * u * (1 - u), lerp(a[2], b[2], u)]; D.fly.position.copy(P(...h)); D.fly.quaternion.setFromAxisAngle(I.UP, R.rot + 0.12).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -u * Math.PI * 4)); A.hand = [h[0] + 0.004, lerp(a[1], b[1], u) - 0.05 * Math.sin(Math.PI * u), h[2] - 0.02]; A.flex = Math.sin(Math.PI * u) * 0.8; A.look = h; A.lookW = 0.9; } else { if (!A.gun) { D.fly.visible = false; arm(A, 'pistol', GOLD); A.flex = 0; } const q = out(part(k, 19.88, 20.05)); A.hand = b; A.dir = mix([-0.12, 0.12, 1], [-0.05, 0.1, 1], q); A.look = lane; } },
      cam: (k, u) => [[SX + 0.5, 1.28 + u * 0.05, 5.55], [SX + 0.02, 1.5, 4.4], 42, -0.03] }],
    [20.05, 21, { // nothing moves but the barrel, and one finger
      enter() { shooter({ one: true }); }, tick(k) { const A = C(), u = out(part(k, 20.0, 20.4)); A.aim = [SX, lerp(0.7, 1.72, u), lerp(6.4, 12, u)]; A.hush = ease((k - 20.3) / 0.3); A.pull = pull(k); A.curl = 0.3; A.tap = bump(k, 20.35, 20.6, 20.85) * 0.8; },
      cam: (k, u) => [[SX + 0.3 - u * 0.05, 1.5 + u * 0.02, 5.95 - u * 0.12], [SX - 0.02, 1.56, 4.3], 34 - u * 3, 0.01] }],
    [21, 21.5, { tick(k, u, dt) { C().pull = pull(k); smokeFrom(C(), k, dt); }, cam: (k, u) => [[SX + 0.42, 1.5, 5.62 + u * 0.04], [SX, 1.55, 4.5], 44] }],
    [21.5, 22, { tick(k, u, dt) { C().pull = pull(k); smokeFrom(C(), k, dt); }, cam: (k, u) => [[SX + 0.56, 1.64, 3.72 - u * 0.04], [SX - 0.03, 1.55, 6.3], 42, -0.03] }],
    [22, 22.62, { tick(k, u, dt) { C().pull = pull(k); smokeFrom(C(), k, dt); }, cam: (k, u) => [[SX - 0.3 + u * 0.05, 1.75, 5 + AWAY - 0.86 + u * 0.05], [SX, 1.715, 5 + AWAY], 38 - u * 2] }],
    [22.62, 24, { // he blows it off, and wishes us a good evening
      enter() { shooter({ one: true, mode: null }); C().aim = null; }, tick(k, u, dt) { const A = C(), q = ease(part(k, 22.45, 22.95)), z = ease(part(k, 23.25, 23.75)); A.pull = 0; A.hush = 0; A.elbow = [0.35 - 0.2 * z, -1, -0.3 - 0.7 * z]; A.hand = mix(mix([SX + 0.16, 1.42, 4.75], [SX + 0.1, 1.43, 4.52], q), [SX + 0.27, 0.99, 4.3], z); A.dir = mix(mix([0, 0.1, 1], [-0.16, 1, 0.42], q), [0.1, -0.2, 1], z); A.look = k < 23.2 ? [SX + 0.08, 1.55, 4.9] : [SX + 0.2, 1.5, 6.4]; A.lookW = 1; A.a = -0.35; A.tilt = 0.17 * bump(k, 23.35, 23.62, 23.95); A.after = toHat(() => K, 23.0, 23.34, 23.72, 24.2); K = k; if (k < 23.1) smokeFrom(A, k, dt); },
      cam(k, u) { const s = ease((k - 23.66) / 0.34) ** 2; return [[SX + 0.36 - u * 0.1, 1.5, 5.5 - u * 0.12], [SX + 0.02 + s * 1.7, 1.57, 4.3 + s * 0.6], 33, -0.01]; } }],
  ];
  const cues = SHOTS.map((k, i) => [k, () => { const A = C(), to = hole(LANE, ...HOLES[i]); A.aim = to; A.pull = 1; pose(A, 0); fire(A, to, { big: 1.2, shake: 0.9, sheet: [LANE, ...HOLES[i]] }); sound.gun('pistol', 1); }]);
  const ready = () => { const row = R.light.U.rlRow.value[0]; row.x = 3.75; row.z = 1.5; const key = new THREE.PointLight(0xffd6ac, 1.7, 4.5, 1.5); key.position.copy(P(SX - 1.15, 1.95, 6.0)); I.scene.add(key); const rim = new THREE.PointLight(0xff5a86, 1.1, 3.2, 1.6); rim.position.copy(P(SX + 0.95, 2.05, 2.7)); I.scene.add(rim); }; // (the lamp right over him burnt his arms white: it stands behind him, and a soft one looks him in the face)
  return { list, cues, ready, kicks: SHOTS, moves: ['stroll'] };
};
