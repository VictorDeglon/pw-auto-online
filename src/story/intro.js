// The intro: a new player's first minute, cut to "Bad Investment". A cowboy shows a businessman what he can do on the indoor
// range, throws him the gun, and the two of them clear out the range's gun wall.
// Everything is written in beats of the song (138 a minute, beat 1 the first downbeat): at(k) is the second beat k falls on.
// assets/music/Bad_Investment_intro.m4a is the song's first chorus, a breath, then its "click, click, flash" and second
// chorus (57 s). What it does, and where:
//   1-17    a voice alone                          they come in; the card; the neon
//   17-33   the bass comes in, one note at a time  a note, a move: the gun, the magazine, the slide, the target going out
//   33      the first drop                         the first shot. The kicks are 33 41 47.5 49 57, a clap on every odd beat
//   62-65   nothing                                what he shot
//   65-81   "click, click, flash ... tick, tick, boom", then almost nothing from 78.7: the gun is in the air
//   81      the second drop                        caught, and fired. Kicks: 81 84 89 92 95.5 97 100 105 108 113 116 121 123.5 124 126
//   129     over
// createIntro(E) -> a show for playShow (src/story/cutscene.js). E: { THREE, scene, camera, R (the indoor range: src/guns/range.js), X
// (src/guns/fx.js), K (src/world/setkit.js), people (src/humans.js), gun(id, fitted), GUNS, tune, createAction, sound: { gun(id, loud),
// clip(name, loud, rate) }, flash(x, y, z, power, seconds), probe(place) -> what metal reflects there (RANGES.probe), volume() 0..1, song: false for no sound }
// E.cut(kit) -> { list, cues, moves, bare }: other shots than these with the same people, hands and guns (the film before the game: tools/story/film). bare: no range about them, only R.P, R.rot and R.light
// Places are in the range's own metres: x across, y up, z in from the front wall (src/guns/range.js R.P); a: which way someone
// faces, 0 down range, a quarter turn is toward +x.
import { handOf, rigArms, rounder } from '../hands.js';
import { living, loose } from './living.js';
import { live } from '../people/life.js';
import { joinSkin, decodeLook, ITEMS } from '../wardrobe.js';
export const SONG = { file: 'assets/music/Bad_Investment_intro.m4a', bpm: 138, first: -0.247, end: 58.2 };
export const at = k => SONG.first + k * 60 / SONG.bpm, beatAt = t => (t - SONG.first) * SONG.bpm / 60;
export const KICKS = [33, 41, 47.5, 49, 57, 81, 84, 89, 92, 95.5, 97, 100, 105, 108, 113, 116, 121, 123.5, 124, 126];
export const CAST = { cowboy: 'Outlaw_Cowboy', suit: ['Business_Male_03', 'shades'], clerk: 'Male_Adult_11' };
const LANE = 2, AWAY = 7, GOLD = { finish: 5, stock: 8 }; // his lane, how far its target hangs, and the gun it's all about: brass, with pearl grips
const HOLD = { pistol: { twoHand: true, grip: 0.06 }, smg: { twoHand: true, grip: 0.2 }, shotgun: { twoHand: true, grip: 0.42 }, rifle: { twoHand: true, grip: 0.38 }, sniper: { twoHand: true, grip: 0.5 } };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = t => 1 - (1 - clamp(t, 0, 1)) ** 3, part = (k, a, b) => clamp((k - a) / (b - a), 0, 1);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), facing = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

// a dollar sign in bullet holes: x to the shooter's right, y up, metres from the middle of the sheet
const S = [[0.105, 0.105], [0.066, 0.155], [0, 0.174], [-0.066, 0.155], [-0.108, 0.108], [-0.096, 0.053], [-0.05, 0.022], [0, 0], [0.05, -0.022], [0.096, -0.053], [0.108, -0.108], [0.066, -0.155], [0, -0.174], [-0.066, -0.155], [-0.105, -0.105]];
const BAR = [[0, 0.088], [0, -0.088], [0, 0.25], [0, -0.25]];
// his shots: the beat each falls on. Fifteen for the S, four for the bar through it
export const SHOTS = [33, 35, 36, 37, 37.5, 38, 39, 41, 43, 45, 47, 49, 49.25, 49.5, 49.75, 51, 53, 55, 57];

export function createIntro(E) {
  const { THREE, scene, camera, R, X, K, people: H, GUNS, tune, sound } = E, V3 = THREE.Vector3, P = (x, y, z) => R.P(x, y, z), W = p => R.P(p[0], p[1], p[2]), O = P(0, 0, 0), dirW = (x, y, z) => P(x, y, z).sub(O);
  const F = R.F, lx = F.lane(LANE), D = {}; let ui = null, el = null, last = -1, cue = 0, shake = 0, clock = 0, raw = -1, shot = null, cam = null, slow = 1, done = false, blackout = 0, strobe = 0, seed = 1;
  const rand = (a, b) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }; // (the same every time)
  const Z = new V3(0, 0, 1), UP = new V3(0, 1, 0), _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

  // ------------------------------------------------------------------ people
  let people = 0; function person(skin) {
    const r = H.makeHuman(skin); if (!r) return null; r.ownAim = true; r.idleK = 'idle'; const own = new Map(); // their own copy of what they wear, lit by the room's lamps like everything else in here
    r.g.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; const one = q => { if (!own.has(q)) { const c = q.clone(); c.defines = { ...q.defines }; if (Object.hasOwn(q, 'onBeforeCompile')) { c.onBeforeCompile = q.onBeforeCompile; c.customProgramCacheKey = q.customProgramCacheKey; } own.set(q, R.light.patch(c)); }; return own.get(q); }; m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); });
    loose(THREE, r.g); if (!r.life) r.life = live(r.inst, { seed: 11 + people * 7 }); const arms = rigArms(THREE, r.g); if (!(r.proto && r.proto.film)) /* (the film's cowboy is fine enough, and his face moves) */ r.g.traverse(m => { if (m.isSkinnedMesh) m.geometry = rounder(THREE, m.geometry, 2); }); scene.add(r.g); const A = { r, arms, pull: 0, open: 0, x: 0, z: 0, a: 0, v: 0, y: 0, mode: null, aim: null, hand: null, left: null, dir: null, look: null, lookW: 1, gun: null, guns: {}, act: E.createAction({ rand: () => 0.5 }), cyc: 9, turn: 0, rel: null, one: false, own, brass: [] }; A.live = living(THREE, A, H, { seed: 1 + people++ * 2.3 });
    r.gun.visible = false; return A;
  }
  function arm(A, id, fitted) { // what's in their hands
    const key = id && id + JSON.stringify(fitted || {}); for (const k in A.guns) A.guns[k].visible = k === key; A.gun = null; A.r.gun.visible = !!id; if (!id) return;
    const g = A.guns[key] || (A.guns[key] = E.gun(id, { ...(fitted || {}), held: true })); g.visible = true; if (g.parent !== A.r.gun) A.r.gun.add(g); A.gun = { id, g, G: GUNS[id], T: tune(id, fitted || {}), U: g.userData };
  }
  function carry(A, d) { const B = H.bones(A.r), h = A.r.gun; B.rh.getWorldPosition(_v); A.r.g.worldToLocal(_v); h.position.copy(_v); A.r.g.getWorldQuaternion(_q2).invert(); h.quaternion.setFromUnitVectors(Z, _w.copy(d).normalize().applyQuaternion(_q2)); }
  const up = new V3(), left = new V3(), dd = new V3(), g1 = new V3(), g2 = new V3(), pole = new V3();
  function both(A, d) { // arms out, elbows a little bent, the gun just under the eyes, the left hand round the right
    const B = H.bones(A.r), k = A.r.recoil || 0; A.r.g.updateMatrixWorld(true); dd.copy(d); dd.y += k * 0.1; dd.normalize(); left.crossVectors(UP, dd).normalize(); up.crossVectors(dd, left); B.ru.getWorldPosition(g1); B.lu.getWorldPosition(g2); g1.lerp(g2, 0.47); g1.y = Math.max(g1.y, g2.y); g1.addScaledVector(dd, 0.43 - k * 0.05).addScaledVector(UP, 0.105 + k * 0.012).addScaledVector(left, -0.012);
    H.reach(B.ru, B.rf, B.rh, g1, pole.copy(UP).multiplyScalar(-1).addScaledVector(left, -0.55)); g2.copy(g1).addScaledVector(left, 0.062).addScaledVector(up, -0.035).addScaledVector(dd, 0.0); H.reach(B.lu, B.lf, B.lh, g2, pole.copy(UP).multiplyScalar(-1).addScaledVector(left, 0.55)); carry(A, dd); A.r.recoil = Math.max(0, k);
  }
  function hands(A, other) { // each hand closed on what it holds (src/hands.js); other: how the left one does, if it does
    const B = H.bones(A.r), q = A.gun, h = grips(A), U = other === 'under' ? q.U.hand || [HOLD[q.id].grip, -0.03] : null, spin = A.turn && Math.abs(Math.sin(A.turn / 2)) > 0.02; A.r.g.updateMatrixWorld(true); left.set(1, 0, 0).applyQuaternion(A.r.g.getWorldQuaternion(_q));
    if (h.r) { const on = spin ? q.g.parent : q.g; if (spin) h.r.solve(q.g, 'grip'); on.userData.holds ||= q.g.userData.holds; H.reach(B.ru, B.rf, B.rh, h.r.wrist(on, 'grip', null, g1), A.bend ? pole.copy(dirW(...A.bend)) : pole.copy(UP).multiplyScalar(-1).addScaledVector(left, -0.4)); h.r.hold(on, 'grip', null, { pull: spin ? 1 : A.pull, open: spin ? 0.8 : A.open }); }
    if (h.l && other) { A.leftBusy = true; H.reach(B.lu, B.lf, B.lh, h.l.wrist(q.g, other, U, g1), pole.copy(UP).multiplyScalar(-1).addScaledVector(left, 0.3)); h.l.hold(q.g, other, U); }
  }
  const grips = A => { const B = H.bones(A.r); return A.hands || (A.hands = { r: handOf(THREE, B.rh, A.r.g), l: handOf(THREE, B.lh, A.r.g) }); };
  const bent = A => A.bent || (A.bent = (() => { const B = H.bones(A.r), f = n => A.r.inst.getObjectByName(n); return [...A.live.bones, B.sp, B.ru, B.rf, B.rh, B.lu, B.lf, B.lh, f('Bip01_Neck'), f('Bip01_Head'), ...Object.values(grips(A)).flatMap(h => h ? h.bones.slice(1) : [])].filter(Boolean).map(b => ({ b, q: null })); })());
  function pose(A, dt) {
    if (!A) return; const r = A.r, B = H.bones(r); for (const o of bent(A)) if (o.q) o.b.quaternion.copy(o.q); // (a clip that holds a bone still doesn't write it again: turns would pile up)
    r.g.position.copy(P(A.x, 0.013 + A.y, A.z)); r.g.rotation.y = R.rot - A.a; H.animHuman(r, A.v, dt, A.mode === 'up' ? 'hands' : A.mode); for (const o of bent(A)) (o.q || (o.q = new THREE.Quaternion())).copy(o.b.quaternion); if (A.mode === 'up') H.handsUp(r);
    if (A.look) H.glance(r, W(A.look), A.lookW); A.live.before(dt); if (A.also) A.also(A, dt); grips(A); A.leftBusy = false; const q = A.gun;
    if (q) { A.cyc += dt; A.act.step(dt, { G: q.G, T: q.T, U: q.U, cyc: A.cyc, dry: false, R: A.rel, rounds: 5, down: A.cyc < 0.09, aiming: false, still: 1, low: false, cd: 0.1 }); r.recoil = A.act.arm * 1.4; q.g.rotation.set(-(A.act.flip || 0) * 1.5 - A.turn, 0, (A.act.roll || 0) + (A.twist || 0)); }
    if (A.hand) { H.reach(B.ru, B.rf, B.rh, W(A.hand), dirW(...(A.elbow || [0, -1, 0]))); if (q) { carry(A, A.dir ? dirW(...A.dir) : dirW(Math.sin(A.a), -0.2, Math.cos(A.a))); hands(A, null); } }
    else if (q && (A.aim || A.rel)) { B.ru.getWorldPosition(_v); const d = A.aim ? W(A.aim).sub(_v).normalize().addScaledVector(UP, A.drift ? A.drift[1] : 0) : dirW(Math.sin(A.a), -0.12, Math.cos(A.a)).normalize(); if (q.id === 'pistol' && !A.one && !A.hip && !A.rel) both(A, d); else H.holdWeapon(r, d, { ...HOLD[q.id], ...(A.one ? { twoHand: false, pose: 'one' } : A.hip ? { pose: 'hip' } : {}), dt, reload: A.rel ? A.rel.t / A.rel.dur : undefined, well: q.U.well }); hands(A, A.rel || A.left ? null : q.id !== 'pistol' ? 'under' : A.one || A.hip ? null : 'cup'); if (A.act.hands) A.act.hands(q.g, B.lh, A.rel); }
    else if (q) { H.holdWeapon(r, null, { dt }); hands(A, null); }
    if (A.left) H.reach(B.lu, B.lf, B.lh, W(A.left), dirW(...(A.elbowL || [0, -1, 0])));
    if (A.rel && q) A.leftBusy = true; if (A.after) A.after(A, dt); A.live.after(dt); if (A.arms) A.arms.step();
    for (let i = A.brass.length - 1; i >= 0; i--) if ((A.brass[i] -= dt) <= 0) { A.brass.splice(i, 1); const e = q && q.U.eject; if (e) { const p = q.g.localToWorld(_v.copy(e)).clone(), s = new V3(-1, 0, 0).applyQuaternion(q.g.getWorldQuaternion(_q)); X.casing(p, s.multiplyScalar(rand(1.5, 2.4)).add(_w.set(rand(-0.3, 0.3), rand(1.3, 2.1), rand(-0.3, 0.3))), q.G.casing[0], q.G.casing[1], q.G.casing[2] || 0); } }
  }
  const muzzleOf = A => A.gun.g.localToWorld(_v.copy(A.gun.U.muzzle)).clone();
  // one shot, at a place in the room (or along the barrel): flash, kick, brass, and the round goes where it goes
  function fire(A, to, o = {}) {
    if (!A || !A.gun) return; const q = A.gun, m = muzzleOf(A), d = to ? W(to).sub(m).normalize() : new V3(0, 0, 1).applyQuaternion(q.g.getWorldQuaternion(_q)); A.act.fire(q.G, q.T, 1); A.cyc = 0; A.live.kick(o.kick ?? 1); if (q.G.casing) A.brass.push(A.act.ejectAt(q.G, q.U));
    const near = o.near ?? 1; X.muzzle(m, d, q.G.flash * 0.62 * (o.big || 1) * near, false, q.U.device || 'bare', q.g); E.flash(m.x + d.x * 0.6, m.y + d.y * 0.6 + 0.15, m.z + d.z * 0.6, 4 * (o.big || 1) * near, 0.09); shake = Math.max(shake, o.shake ?? 0.5); if (R.life.shot) R.life.shot(); else if (R.shot) R.shot();
    if (o.sheet) { const [i, x, y] = o.sheet, it = sheet(i); it.punch(x, -it.h / 2 + y, 0.0078); it.v += 0.12; it.tv += x * 1.5; }
  }
  // a clean sheet with nothing on it but its lines: what's printed in the middle would hide what he draws
  const blank = i => { const it = sheet(i); it.fresh(); const c = it.m.material.map.image, x = c.getContext('2d'), m = c.width / it.w, cx = c.width / 2, cy = c.height / 2, q = 0.079 * m; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#e2d9c2'; x.fillRect(cx - q, cy - q, q * 2, q * 2); x.strokeStyle = 'rgba(40,70,110,.5)'; for (let j = -3; j <= 3; j++) { x.lineWidth = (j % 2 ? 0.0005 : 0.0011) * m; const t = j * 0.025 * m; x.beginPath(); x.moveTo(cx + t, cy - q); x.lineTo(cx + t, cy + q); x.moveTo(cx - q, cy + t); x.lineTo(cx + q, cy + t); x.stroke(); } it.m.material.map.needsUpdate = true; };
  const sheet = i => R.lanes[i].it, hole = (i, x, y) => { const it = sheet(i), p = it.m.localToWorld(new V3(x, -it.h / 2 + y, 0)), d = p.sub(O), ex = dirW(1, 0, 0), ez = dirW(0, 0, 1); return [d.dot(ex), d.y, d.dot(ez)]; };

  // ------------------------------------------------------------------ what's brought in for it
  function build() {
    const G = D.set = new THREE.Group(); scene.add(G); D.free = []; const put = (x, y, z, a = 0) => { const g = new THREE.Group(); g.position.copy(P(x, y, z)); g.rotation.y = R.rot - a; G.add(g); return g; }, mk = (g, f) => { const B = K.begin(); f(B); B.done(g, { cast: false }); };
    // the wall the range hires its guns from: slatted oak between steel posts, a dark header with the neon on it
    const w = D.wall = put(2.75, 0, 0.045), wide = 1.42; mk(w, B => {
      for (let i = 0; i < 9; i++) B.box('in:maple', -wide, wide, 0.93 + i * 0.155, 0.93 + i * 0.155 + 0.147, 0, 0.022, i % 2 ? 0x74583f : 0x6c513a); B.box('in:steel', -wide, wide, 0.92, 2.34, -0.012, 0, 0x1b1d20);
      for (const x of [-wide - 0.03, 0.12, wide]) B.box('in:steel', x, x + 0.03, 0.86, 2.62, -0.01, 0.05, 0x2a2d31); B.box('in:steel', -wide - 0.04, wide + 0.04, 2.33, 2.64, 0, 0.075, 0x17191c); B.box('in:steel', -wide - 0.02, wide + 0.02, 0.86, 0.92, 0, 0.09, 0x2a2d31); });
    const L = 0.115, let4 = { G: [[L, 0.17], [L * 0.4, 0.2], [-L * 0.6, 0.19], [-L, 0.1], [-L * 0.6, 0.01], [L * 0.4, 0], [L, 0.035], [L, 0.095], [L * 0.25, 0.095]], U: [[-L, 0.2], [-L, 0.07], [-L * 0.55, 0.005], [L * 0.55, 0.005], [L, 0.07], [L, 0.2]], N: [[-L, 0], [-L, 0.1], [-L, 0.2], [0, 0.1], [L, 0], [L, 0.1], [L, 0.2]], S: [[L * 0.9, 0.165], [L * 0.2, 0.2], [-L * 0.7, 0.18], [-L * 0.75, 0.125], [0, 0.1], [L * 0.8, 0.07], [L * 0.75, 0.02], [-L * 0.2, 0], [-L * 0.95, 0.035]] };
    D.neon = K.neon([...'GUNS'].map((c, i) => let4[c].map(([x, y]) => [x + (i - 1.5) * 0.36, y])), 0xff2f92, 0.0085, 2.6); D.neon.position.set(0, 2.385, 0.1); w.add(D.neon); D.glow = D.neon.children[0].material; D.glowC = D.glow.color.clone();
    D.guns = []; const hang = (id, o, x, y, half) => { const g = E.gun(id, o); g.position.set(x, y, 0.062); g.rotation.set(0, Math.PI / 2, 0); w.add(g); mk(w, B => { for (const s of [-half, half]) B.rod('in:iron', [x + s + 0.12, y - 0.03, 0.02], [x + s + 0.12, y - 0.03, 0.085], 0.005, 0x2c2e31, 6); }); D.guns.push(g); return g; };
    hang('rifle', { optic: 1 }, -0.95, 2.14, 0.13); hang('shotgun', {}, -0.95, 1.86, 0.15); hang('rifle', { finish: 1, optic: 2 }, -0.95, 1.58, 0.13); hang('sniper', {}, -0.98, 1.3, 0.16); hang('shotgun', { finish: 4 }, -0.95, 1.05, 0.15);
    hang('smg', {}, 0.42, 2.14, 0.08); hang('smg', { finish: 5 }, 0.42, 1.82, 0.08); hang('smg', { muzzle: 1 }, 0.42, 1.5, 0.08); for (const [i, y] of [[0, 2.16], [1, 1.86], [2, 1.56], [3, 1.24]]) hang('pistol', { finish: [0, 3, 2, 5][i] }, 1.05, y, 0.02); hang('pistol', {}, 0.45, 1.2, 0.02);
    // his briefcase: black leather, steel edges, two latches; the lid turns on its back edge
    const c = D.bag = put(4.12, 0.462, 0.47); mk(c, B => { B.box('in:rubber', -0.235, 0.235, 0, 0.07, -0.17, 0.17, 0x15120f); B.box('in:rubber', -0.222, 0.222, 0.062, 0.074, -0.157, 0.157, 0x6a6862); for (const z of [-0.171, 0.166]) B.box('in:chrome', -0.236, 0.236, 0.066, 0.075, z, z + 0.005, 0xb9bcc0); for (const x of [-0.237, 0.232]) B.box('in:chrome', x, x + 0.005, 0.066, 0.075, -0.17, 0.17, 0xb9bcc0); for (const [x, z, a, b] of [[-0.12, 0.04, 0.075, 0.035], [0.07, 0.05, 0.1, 0.035], [-0.1, -0.075, 0.1, 0.035], [0.1, -0.07, 0.075, 0.035]]) B.box('in:rubber', x - a, x + a, 0.074, 0.0745, z - b, z + b, 0x2a2927); B.rod('in:iron', [-0.06, 0.035, 0.175], [-0.06, 0.035, 0.2], 0.007, 0x222222, 8); B.rod('in:iron', [0.06, 0.035, 0.175], [0.06, 0.035, 0.2], 0.007, 0x222222, 8); B.rod('in:rubber', [-0.065, 0.035, 0.2], [0.065, 0.035, 0.2], 0.011, 0x15120f, 10); });
    const lid = D.lid = new THREE.Group(); lid.position.set(0, 0.076, -0.17); c.add(lid); mk(lid, B => { B.box('in:rubber', -0.235, 0.235, 0, 0.045, 0, 0.34, 0x15120f); B.box('in:rubber', -0.215, 0.215, -0.002, 0, 0.02, 0.32, 0x5b1220); }); D.latch = [-0.14, 0.14].map(x => { const g = new THREE.Group(); g.position.set(x, 0.075, 0.174); c.add(g); mk(g, B => { B.box('in:chrome', -0.022, 0.022, -0.026, 0.022, 0, 0.006, 0xd9dcdf); B.box('in:chrome', -0.012, 0.012, 0.004, 0.018, 0.006, 0.011, 0xeceef0); }); return g; });
    // the card he puts down for it all
    const k = D.card = put(lx + 0.16, 1.0225, 4.86, 0.35); mk(k, B => { B.box('in:gloss', -0.0428, 0.0428, 0, 0.0011, -0.027, 0.027, 0x08080a); B.box('in:chrome', -0.034, -0.022, 0.0011, 0.0013, -0.006, 0.004, 0xd7b25a); B.box('in:chrome', -0.034, 0.012, 0.0011, 0.0013, 0.013, 0.0155, 0xc9a24a); B.box('in:chrome', 0.022, 0.034, 0.0011, 0.0013, -0.018, -0.012, 0xc9a24a); });
    // the camera that watches the room, and the red lamp
    const e = D.eye = put(5.75, 2.42, 0.2, 0.25); mk(e, B => { B.box('in:paint', -0.03, 0.03, 0, 0.16, -0.17, -0.12, 0xb9bab4); B.rod('in:steel', [0, 0.08, -0.12], [0, 0.03, 0], 0.014, 0x8a8d90, 8); }); const h = D.head = new THREE.Group(); h.rotation.x = 0.35; e.add(h); mk(h, B => { B.box('in:paint', -0.045, 0.045, -0.035, 0.045, -0.09, 0.13, 0xd6d5cd); B.box('in:rubber', -0.05, 0.05, 0.045, 0.052, -0.09, 0.16, 0x9a9a94); B.rod('in:rubber', [0, 0.004, 0.13], [0, 0.004, 0.142], 0.03, 0x08090a, 18); });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.1), toneMapped: false })); led.position.set(0.031, 0.031, 0.132); h.add(led); D.led = led;
    const b = put(1.05, 2.5, 0.03); mk(b, B => { B.box('in:paint', -0.07, 0.07, -0.05, 0, 0, 0.12, 0x2a2c2e); }); D.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0x300404, toneMapped: false })); D.beacon.position.set(0, 0.05, 0.06); b.add(D.beacon);
    D.fly = E.gun('pistol', { ...GOLD, held: true }); D.fly.visible = false; scene.add(D.fly); D.toss = E.gun('rifle', { optic: 1, held: true }); D.toss.visible = false; scene.add(D.toss);
    // light on a wall: brightest by what makes it, gone by its edge
    const wash = (hex, w2, h2, x, y, z, a = 0) => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const t = i / 8, v = (1 - t * t) ** 2 / (1 + 5 * t * t); r.addColorStop(t, `rgba(255,255,255,${v.toFixed(3)})`); } q.fillStyle = r; q.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(hex), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.copy(P(x, y, z)); m.rotation.y = R.rot - a; m.renderOrder = 5; G.add(m); return m; };
    D.pink = wash(0x7a1238, 4.4, 2.7, 2.75, 2.25, 0.125); D.red = wash(0xb01208, 4.6, 3.4, 1.3, 2.3, 0.13); D.red2 = wash(0xb01208, 4.2, 3.2, 0.06, 2.2, 0.9, Math.PI / 2); D.red2.material = D.red.material;
    G.updateMatrixWorld(true);
  }
  const lay = (g, x, y, z, turn) => { g.visible = true; g.position.copy(P(x, y, z)); g.quaternion.setFromAxisAngle(UP, R.rot + turn).multiply(_q.setFromAxisAngle(Z, -Math.PI / 2)); }; // on its side
  const flying = (g, p, a, turns) => { g.visible = true; g.position.copy(W(p)); g.quaternion.setFromAxisAngle(UP, R.rot - a).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -turns * Math.PI * 2)); };
  
  // ------------------------------------------------------------------ the shots
  // each: from beat, to beat, { enter(), tick(k, u, dt), cam(k, u) -> [eye, look, fov, roll] }; u goes 0..1 over it
  const C = () => D.cowboy, B = () => D.suit, T = () => D.clerk;
  const stand = (A, x, z, a, mode = null) => { if (A) Object.assign(A, { x, z, a, v: 0, y: 0, mode, aim: null, hand: null, left: null, dir: null, look: null, lookW: 1, rel: null, one: false, hip: false, turn: 0, elbow: null, elbowL: null }); };
  const walk = (A, from, to, k, k0, k1) => { const u = part(k, k0, k1), l = Math.hypot(to[0] - from[0], to[1] - from[1]); A.x = lerp(from[0], to[0], u); A.z = lerp(from[1], to[1], u); A.a = Math.atan2(to[0] - from[0], to[1] - from[1]); A.v = u < 1 ? l / (at(k1) - at(k0)) : 0; };
  const target = [lx, 1.72, 5 + AWAY], home = [lx, 4.2], spot = [2.62, 2.6]; // where he shoots from; where the other one watches from, the guns on the wall behind him
  const shooter = (o = {}) => { const A = C(); stand(A, home[0], home[1], o.hip ? 0 : -0.5); A.one = !o.hip; A.aim = target; // (one hand, side on, as in a duel: his face and the gun both show)
    A.look = target; A.lookW = 0.6; Object.assign(A, o); return A; }, watcher = (mode = 'listen') => { const A = B(); stand(A, spot[0], spot[1], facing([spot[0], 0, spot[1]], [lx, 0, 4.6]), mode); A.look = [lx, 1.62, 4.4]; return A; };
  const seen = [spot[0], 1.68, spot[1]], hung = d => { const L = R.lanes[LANE]; L.v = 0; L.d = L.go = d; }, paper = (k, k0, k1, a, b) => { const L = R.lanes[LANE], d = lerp(a, b, ease(part(k, k0, k1))); L.it.v += clamp((L.d - d) * 0.05, -0.02, 0.02); hung(d); };
  const LIST = [
    // ---- a voice alone
    [0, 7.5, { // boots, across a floor of brass
      enter() { arm(C(), null); arm(B(), null); stand(B(), 8.2, 0.9, 0); stand(T(), 0.95, 2.0, 0.9, 'text'); hung(0.9); lay(D.fly, lx + 0.1, 1.034, 4.8, 1.2); ui.fade(1); ui.card('<small>TIN EAR INDOOR RANGE</small>POWAY, CALIFORNIA'); },
      tick(k) { stand(C(), 0, 0, 0); walk(C(), [6.7, 0.5], [3.95, 3.35], k, -0.6, 7.9); ui.fade(1 - ease(part(k, 0.3, 2.6))); },
      cam() { const A = C(); return [[A.x - 1.25, 0.13, A.z + 1.3], [A.x + 0.1, 0.24, A.z - 0.1], 38, 0.03]; } }],
    [7.5, 9.5, { // the hat, and under it him
      enter() { stand(C(), home[0], 3.75, 0.1); ui.card(null); C().look = [lx + 0.1, 1.2, 5]; },
      cam: (k, u) => [[lx + 0.42 - u * 0.1, 1.44 + u * 0.03, 5.5], [lx - 0.02, 1.64, 3.75], 27] }],
    [9.5, 11, { // "black card"
      enter() { stand(C(), home[0], 3.7, 0); sound.clip('mag', 0.35, 1.5); },
      tick(k) { const u = out(part(k, 9.5, 10.6)); D.card.position.copy(P(lerp(lx + 0.6, lx - 0.12, u), 1.0225, lerp(4.68, 4.84, u))); D.card.rotation.y = R.rot - lerp(2.4, 0.3, u); },
      cam: (k, u) => [[lx + 0.12 - u * 0.05, 1.27, 4.42], [lx - 0.02, 1.02, 4.83], 40, -0.06] }],
    [11, 13, { // "pink lights"
      enter() { stand(B(), 2.55, 1.9, Math.PI, 'look'); },
      cam: (k, u) => [[3.05 - u * 0.1, 1.5, 3.1 - u * 0.12], [2.75, 2.08, 0.1], 48, 0.02] }],
    [13, 15.5, { // the other one: a good suit, dark glasses, indoors
      enter() { stand(C(), home[0], home[1], -2.4); },
      tick(k) { stand(B(), 0, 0, 0); walk(B(), [2.95, 0.95], [2.68, 2.5], k, 12.2, 16.4); B().look = [lx, 1.62, 4.4]; },
      cam: (k, u) => [[3.3 - u * 0.05, 1.5, 4.0], [B().x, 1.58, B().z], 32] }],
    [15.5, 17, { // "ha!"
      enter() { stand(C(), home[0], 3.95, -2.45, 'laugh'); C().look = seen; watcher(); },
      cam: (k, u) => [[lx - 0.62, 1.56, 2.8 + u * 0.05], [lx, 1.6, 3.95], 34] }],
    // ---- the bass, a note at a time
    [17, 18.5, { // the gun
      enter() { shooter({ mode: null, aim: null }); sound.clip('draw', 0.6); arm(C(), 'pistol', GOLD); D.fly.visible = false; },
      tick(k) { const A = C(), u = part(k, 17.05, 17.7); A.hand = mix([lx + 0.12, 1.1, 4.68], [lx + 0.08, 1.38, 4.62], ease(u)); A.elbow = [0.8, -1, -0.3]; A.dir = mix([-0.9, -0.05, 0.5], [-0.35, 0.3, 1], ease(u)); A.look = [lx + 0.08, 1.25, 4.8]; },
      cam: (k, u) => [[lx - 0.38, 1.28 + u * 0.06, 5.2], [lx + 0.04, 1.26 + u * 0.08, 4.6], 38] }],
    [18.5, 21, { // the magazine on 19, the slide on 19.5
      enter() { shooter({ mode: null, aim: null }); C().rel = { t: 0, dur: at(2.56) - at(0), empty: true }; C().look = [lx, 1.3, 4.8]; },
      tick(k) { const A = C(), u = part(k, 17.5, 20.06); if (u < 1) A.rel.t = u * A.rel.dur; else { A.rel = null; A.one = true; A.aim = [lx + 0.1, 1.25, 9]; A.look = [lx, 1.6, 9]; } },
      cam: (k, u) => [[lx + 0.5 - u * 0.05, 1.46, 5.1 + u * 0.05], [lx - 0.02, 1.42, 4.6], 38] }],
    [21, 24, { // the sheet goes out, and takes us with it
      enter() { shooter({ one: true }); C().aim = [lx + 0.2, 0.2, 6]; sound.clip('motor', 0.55); watcher(); },
      tick(k) { paper(k, 20.8, 26, 0.9, AWAY); },
      cam() { const z = 5 + R.lanes[LANE].d; return [[lx - 0.42, 1.86, z + 0.85], [lx + 0.02, 1.6, 4.3], 44]; } }],
    [24, 26, { // he isn't impressed yet
      enter() { watcher('bored'); shooter({ one: true }); C().aim = [lx + 0.2, 0.2, 6]; }, tick(k) { paper(k, 20.8, 26, 0.9, AWAY); },
      cam: (k, u) => [[3.42, 1.55, 3.95], [spot[0], 1.6, spot[1]], 32 - u * 2] }],
    [26, 28, { // up it comes, on 26.5
      enter() { hung(AWAY); shooter(); watcher(); },
      tick(k) { const u = out(part(k, 26.2, 26.9)); C().aim = [lx, lerp(0.3, 1.72, u), lerp(5.6, 12, u)]; },
      cam: (k, u) => [[lx + 0.44, 1.2, 5.75 - u * 0.1], [lx, 1.5, 4.4], 40] }],
    [28, 30, { // along the sights
      enter() { shooter(); C().look = null; }, cam(k, u) { const g = C().gun.g, e = toRoom(g.localToWorld(new V3(-0.004, 0.094, -0.2 + u * 0.02))); return [e, [target[0], target[1] - 0.02, target[2]], 40 - u * 6]; } }],
    [30, 31, { enter() { shooter(); }, cam: () => [[lx + 0.34, 1.5, 6.2], [lx, 1.56, 4.3], 34] }],
    [31, 32, { cam: () => [[lx + 0.22, 1.53, 5.75], [lx, 1.59, 4.3], 30] }],
    [32, 33, { cam: (k, u) => [[lx + 0.13, 1.56, 5.4], [lx, 1.62, 4.3], 27 - u * 3] }],
    // ---- the first drop: he shows what he can do
    [33, 35, { slow: 0.35, cam: (k, u) => [[lx + 0.42, 1.5, 5.6 + u * 0.05], [lx, 1.55, 4.5], 44] }],
    [35, 37, { cam: (k, u) => [[lx + 0.5, 1.66, 3.62 - u * 0.05], [lx - 0.03, 1.58, 6.5], 40] }],
    [37, 40, { cam: (k, u) => [[lx - 0.36, 1.76, 5 + AWAY - 0.95], [lx, 1.72, 5 + AWAY], 38 - u * 3] }],
    [40, 43, { slow: 0.5, enter() { shooter(); watcher(); }, cam: (k, u) => [[lx + 0.55, 1.24 + u * 0.05, 5.35], [lx + 0.05, 1.5, 4.55], 44] }],
    [43, 47, { // he needn't look
      enter() { shooter({ one: true, a: -0.95, look: seen, lookW: 1 }); watcher(); },
      cam: (k, u) => [[lx + 0.28 - u * 0.12, 1.6, 6.0], [lx - 0.05, 1.54, 4.1], 34] }],
    [47, 49, { enter() { watcher('listen'); shooter({ one: true, a: -0.95, look: seen, lookW: 1 }); }, cam: (k, u) => [[3.5, 1.56, 3.85], [spot[0], 1.62, spot[1]], 29 - u * 2] }],
    [49, 51, { enter() { shooter(); }, cam: (k, u) => [[lx + 0.24, 1.3, 5.7], [lx, 1.56, 4.5], 38, -0.05] }],
    [51, 55, { // a turn on the finger between two shots
      enter() { shooter({ one: true }); watcher(); },
      tick(k) { const A = C(), u = part(k, 51.35, 52.65), v = part(k, 53.35, 54.65), s = Math.sin(Math.PI * (u > 0 && u < 1 ? u : v < 1 ? v : 0)); A.turn = (ease(u) * 2 + ease(v) * 3) * Math.PI * 2; A.aim = mix(target, [lx + 0.25, 2.0, 5.6], Math.max(0, s) * 0.8); },
      cam: (k, u) => [[lx + 0.42 - u * 0.1, 1.5, 6.0], [lx + 0.05, 1.52, 4.4], 35] }],
    [55, 57, { enter() { shooter({ hip: true, a: -0.5, look: seen, lookW: 1 }); watcher(); }, cam: (k, u) => [[lx + 0.4, 1.14, 5.8], [lx, 1.4, 4.2], 42] }],
    [57, 59.5, { enter() { shooter(); }, tick(k) { paper(k, 57.6, 62.6, AWAY, 0.62); }, cam() { const z = 5 + R.lanes[LANE].d; return [[lx - 0.3, 1.74, z - 0.95], [lx, 1.72, z], 38]; } }],
    [59.5, 62.4, { // it comes back to them
      enter() { shooter({ mode: null, aim: null }); C().z = 3.95; C().look = [lx, 1.7, 6]; stand(B(), lx - 0.66, 3.6, 0.2); B().look = [lx, 1.7, 6]; sound.clip('motor', 0.45); },
      tick(k) { paper(k, 57.6, 62.6, AWAY, 0.62); }, cam: (k, u) => [[lx - 0.34, 1.72, 2.45], [lx - 0.2, 1.66, 5.8], 42 - u * 5] }],
    [62.4, 64, { // nothing plays. A dollar sign
      enter() { hung(0.62); sound.clip('latch', 0.5); }, cam: (k, u) => [[lx + 0.02, 1.72, 4.56 + u * 0.1], [lx, 1.715, 5.62], 37] }],
    [64, 65, { enter() { B().look = [lx, 1.66, 4.0]; C().look = [lx - 0.66, 1.64, 3.6]; C().a = -0.6; }, cam: (k, u) => [[lx + 0.12, 1.6, 5.3], [lx - 0.4, 1.62, 3.7], 34 - u * 1.5] }],
    // ---- click, click, flash
    [65, 66, { enter() { D.lid.rotation.x = 0; stand(B(), 4.12, 1.06, Math.PI); B().y = -0.66; stand(C(), 3.05, 2.45, Math.PI - 0.15); sound.clip('mag', 0.8, 1.25); }, tick(k) { const u = out(part(k, 65, 65.15)); D.latch[0].rotation.x = -1.9 * u; B().left = [4.35, 0.545, 0.745 + u * 0.03]; B().hand = [3.89, 0.54, 0.77]; }, cam: () => [[4.62, 0.78, 0.98], [4.24, 0.535, 0.62], 34] }],
    [66, 67, { enter() { sound.clip('mag', 0.8, 1.35); }, tick(k) { const u = out(part(k, 66, 66.15)); D.latch[1].rotation.x = -1.9 * u; B().hand = [3.89, 0.545, 0.745 + u * 0.03]; }, cam: () => [[3.62, 0.78, 0.98], [4.0, 0.535, 0.62], 34] }],
    [67, 69, { // the flash off the steel; and nothing in it but the shapes of what they came for
      enter() { sound.clip('shell', 0.6); stand(B(), 2.25, 2.4, Math.PI + 0.2); }, tick(k) { D.lid.rotation.x = -1.75 * out(part(k, 67, 67.5)); ui.flash(0.55 * (1 - part(k, 67, 67.7)) ** 2); }, cam: (k, u) => [[4.12, 1.12 - u * 0.05, 1.12], [4.12, 0.55, 0.42], 42] }],
    [69, 71, { // look at that wall
      enter() { stand(C(), 3.2, 2.45, Math.PI - 0.15); C().look = [2.75, 1.75, 0]; B().look = [2.75, 1.75, 0]; arm(C(), 'pistol', GOLD); }, cam: (k, u) => [[2.7, 1.6, 3.9 - u * 0.35], [2.74, 1.68, 0], 50] }],
    [71, 73, { enter() { C().look = [2.25, 1.68, 2.4]; C().lookW = 1; B().look = [3.2, 1.7, 2.45]; C().a = Math.PI + 0.6; B().a = Math.PI - 0.7; }, cam: (k, u) => [[2.7, 1.6, 0.95 + u * 0.05], [2.72, 1.6, 2.45], 42] }],
    [73, 74, { enter() { sound.clip('mark', 0.5, 1.6); }, cam: () => [[clockAt()[0] + 0.1, clockAt()[1] - 0.06, 0.95], [...clockAt().slice(0, 2), 0], 30] }],
    [74, 75, { // tick: he takes aim, and at what
      enter() { sound.clip('mark', 0.5, 1.6); sound.clip('mag', 0.5, 1.8); stand(C(), 4.3, 2.6, Math.PI - 0.5); C().one = true; C().aim = [5.75, 2.43, 0.24]; C().look = [5.75, 2.43, 0.24]; stand(B(), 2.6, 2.6, 2.2); },
      cam: (k, u) => [[4.95, 1.5, 1.45], [4.42, 1.66, 2.4], 36 - u * 2] }],
    [75, 76.5, { // boom: nobody's watching now
      tick(k) { D.head.rotation.x = 0.35 + 1.0 * out(part(k, 75, 75.5)) + 0.12 * Math.sin((k - 75) * 11) * Math.exp(-(k - 75) * 1.5); D.head.rotation.z = 0.6 * out(part(k, 75, 75.3)); D.led.visible = k < 75; }, cam: () => [[5.4, 2.1, 1.0], [5.75, 2.42, 0.22], 36, 0.05] }],
    [76.5, 78.6, { // the two of them, across the room
      enter() { D.lid.rotation.x = -1.75; stand(C(), 4.85, 2.5, -Math.PI / 2); stand(B(), 2.45, 2.5, Math.PI / 2); C().look = [2.45, 1.68, 2.5]; B().look = [4.85, 1.72, 2.5]; },
      tick(k) { const A = C(), u = ease(part(k, 77.2, 78.0)), v = ease(part(k, 78.0, 78.5)); A.elbow = [0.3, -0.6, 1]; A.hand = mix(mix([4.72, 1.0, 2.76], [5.05, 0.92, 2.8], u), [4.32, 1.42, 2.68], v); A.dir = [-1, lerp(-0.6, 0.5, v), 0]; if (k >= 78.5) release(); },
      cam: (k, u) => [[lx + 0.02, 1.4, 4.5 - u * 0.1], [lx + 0.02, 1.38, 2.5], 50] }],
    [78.6, 80.35, { // in the air, and not a sound
      tick(k) { release(); toss(k); const A = C(); A.elbow = [0.3, -0.6, 1]; A.hand = [4.32, 1.42, 2.68]; reachFor(k); },
      cam(k, u) { const p = path(k); return [[p[0] - 0.12 + u * 0.1, p[1] - 0.2 + u * 0.1, p[2] + 0.78], [p[0] - 0.02, p[1] + 0.01, p[2]], 44, lerp(0.1, -0.06, u)]; } }],
    [80.35, 81, { // caught
      tick(k) { if (k < 80.5) { toss(k); reachFor(k); } else { D.fly.visible = false; if (!B().gun) { caught(); sound.clip('mag', 0.9, 0.9); } const A = B(), u = out(part(k, 80.5, 80.95)); A.hand = null; A.one = true; A.a = lerp(Math.PI / 2, 0.35, u); A.aim = mix([3.6, 1.42, 2.55], [2.95, 1.5, 6.5], u); A.look = A.aim; } },
      cam: () => [[3.5, 1.5, 3.95], [2.6, 1.5, 2.5], 40] }],
    // ---- the second drop: his turn
    [81, 83, { slow: 0.4, enter() { caught(); hung(AWAY); stand(B(), F.lane(1), 4.2, -0.5); B().one = true; B().aim = [F.lane(1), 1.72, 15]; B().look = B().aim; B().lookW = 0.6; stand(C(), 4.4, 2.6, -0.9); }, cam: (k, u) => [[F.lane(1) + 0.42, 1.5, 5.6 + u * 0.05], [F.lane(1), 1.57, 4.5], 44] }],
    [83, 89, { // three lanes, three rounds, and he doesn't stop walking
      tick(k) { const A = B(), n = k < 85 ? 1 : k < 87 ? 2 : 3; stand(A, F.lane(1) + 1.36 * (k - 84) / 2, 3.72, 0, 'aim'); A.r.strafe = 1; A.v = 1.56; const h = hole(n, 0, 0); A.aim = [lerp(A.x, h[0], 0.85), h[1], h[2]]; A.look = A.aim; A.lookW = 0.6; },
      cam: () => { const x = B().x; return [[x + 0.22, 1.52, 6.9], [x - 0.02, 1.5, 3.72], 38]; } }],
    [89, 92, { // the wall
      enter() { B().r.strafe = 0; stand(C(), 3.62, 0.72, Math.PI); stand(B(), 1.86, 0.72, Math.PI); arm(C(), null); arm(B(), null); }, tick(k) { grab(k); }, cam: (k, u) => [[2.85, 1.55, 3.3 - u * 0.4], [2.75, 1.6, 0.05], 50, 0.03 * (u - 0.5)] }],
    [92, 95.5, { // the lamp goes round; the one behind the desk puts his telephone down
      enter() { strobe = 1; sound.clip('beep', 0.4); stand(T(), 0.95, 2.0, 1.0, 'up'); T().look = [2.6, 1.6, 2.4]; stand(C(), 2.35, 2.3, -1.5, 'aim'); arm(C(), 'shotgun', {}); C().aim = [0.95, 1.4, 2.0]; C().hip = true; stand(B(), 8, 3, 0); }, cam: (k, u) => [[3.05 - u * 0.12, 1.46, 3.3], [1.5, 1.36, 2.05], 44] }],
    [95.5, 97, { // packing: a kick a gun
      enter() { D.lid.rotation.x = -1.75; for (const g of D.packed) g.visible = false; stand(C(), 8, 3, 0); }, tick(k) { [95.5, 96, 96.5].forEach((b, i) => { const g = D.packed[i]; if (k >= b) { g.visible = true; g.position.y = 0.092 + 0.3 * (1 - out(part(k, b, b + 0.22))); if (!g.said) { g.said = true; sound.clip('mag', 0.8, 0.8); } } }); }, cam: (k, u) => [[4.12, 1.14, 0.98], [4.12, 0.52, 0.46], 36, 0.08] }],
    [97, 100, { // one across the room
      enter() { D.lid.rotation.x = 0; for (const g of D.packed) g.visible = false; sound.clip('shell', 0.7); stand(C(), 2.5, 2.5, Math.PI / 2); stand(B(), 4.75, 2.5, -Math.PI / 2); B().look = [2.5, 1.68, 2.5]; C().look = [4.75, 1.7, 2.5]; arm(C(), 'shotgun', {}); arm(B(), null); },
      tick(k) { const u = part(k, 97, 98.5), A = C(), S2 = B(); A.left = mix([3.0, 1.3, 2.4], [3.1, 1.6, 2.4], u * 2); if (u < 1) { flying(D.toss, [lerp(3.05, 4.3, u), 1.42 + 2.3 * u * (1 - u), 2.42], Math.PI / 2, u); S2.hand = mix([4.5, 1.1, 2.4], [4.3, 1.45, 2.42], ease(u * 1.6)); } else { if (!S2.gun) { D.toss.visible = false; sound.clip('mag', 0.9, 0.8); arm(S2, 'rifle', { optic: 1 }); } const v = out(part(k, 98.5, 99.4)); S2.hand = null; S2.mode = 'aim'; S2.aim = mix([4.0, 1.1, 2.6], [3.5, 1.9, 5.2], v); S2.a = lerp(-Math.PI / 2, -0.6, v); } },
      cam: () => [[lx, 1.4, 4.45], [lx, 1.44, 2.4], 52] }],
    [100, 101.5, { enter() { stand(C(), 3.4, 2.4, 0.2, 'aim'); C().aim = [3.7, 1.75, 6]; C().cyc = 0; C().act.fire(GUNS.shotgun, C().gun.T, 0.2); sound.clip('rack', 0.9); }, cam: () => [[3.95, 1.46, 3.75], [3.42, 1.5, 2.6], 38] }],
    [101.5, 103, { enter() { stand(B(), 3.4, 2.4, 0.2, 'aim'); B().aim = [3.7, 1.75, 6]; stand(C(), 2.5, 2.2, 0.3); sound.clip('rack', 0.7, 1.15); }, cam: () => [[3.95, 1.5, 3.7], [3.42, 1.54, 2.6], 34] }],
    [103, 105, { // hats and glasses
      enter() { stand(C(), 3.15, 2.4, 0.15); stand(B(), 4.05, 2.4, -0.15); C().look = [3.6, 1.6, 5]; B().look = [3.6, 1.6, 5]; }, cam: (k, u) => [[3.6, 1.48, 4.0 - u * 0.12], [3.6, 1.6, 2.4], 38] }],
    // ---- out, side by side
    [105, 113, { slow: 0.55,
      tick(k) { const u = part(k, 105, 113), x = lerp(1.6, 4.5, u); stand(C(), x, 2.0, Math.PI / 2); stand(B(), x - 0.12, 2.95, Math.PI / 2); C().v = B().v = 1.5; C().look = [9, 1.6, 2.4]; B().look = [9, 1.6, 2.4]; },
      cam: (k, u) => { const x = C().x + lerp(2.6, 2.05, u); return [[x, lerp(0.62, 1.2, u), 2.45], [C().x, lerp(1.28, 1.45, u), 2.47], 46, lerp(-0.02, 0.02, u)]; } }],
    [113, 116, { // they stop. They look at you
      enter() { stand(C(), 4.6, 2.05, Math.PI / 2, 'aim'); stand(B(), 4.5, 2.95, Math.PI / 2, 'aim'); }, tick(k) { const u = out(part(k, 114, 114.7)), e = [6.7, 1.52, 2.5]; for (const [A, z] of [[C(), 2.05], [B(), 2.95]]) { A.aim = [lerp(5.6, e[0], u), lerp(0.5, e[1], u), lerp(z, e[2], u)]; A.look = e; } },
      cam: (k, u) => [[6.72 - u * 0.12, 1.5, 2.5], [4.5, 1.5, 2.5], 42] }],
    [116, 129.5, { // the lights go, and every kick is a shot to see them by
      tick(k) { const e = [6.7, 1.52, 2.5]; C().aim = [e[0], e[1], 2.42]; B().aim = [e[0], e[1], 2.58]; const f = [116, 117, 121, 123.5, 124, 126].reduce((s, b) => k >= b ? Math.max(s, Math.exp(-(k - b) * 2.4)) : s, 0); blackout = 1; ui.fade(clamp(1.05 - f * 1.4, 0, 1)); ui.flash(0.4 * Math.max(0, f - 0.8) / 0.2); ui.words(['POWAY', 'AUTOMOBILE', 'ONLINE'], k < 121 ? 0 : k < 123.5 ? 1 : k < 126 ? 2 : 3); },
      cam: (k, u) => [[6.6 - u * 0.3, 1.5, 2.5], [4.5, 1.5, 2.5], 42] }],
    [129.5, 140, { tick() { ui.fade(1); ui.flash(0); }, cam: () => [[6.3, 1.5, 2.5], [4.5, 1.5, 2.5], 42] }],
  ];
  const clockAt = () => D.clock || (D.clock = (() => { const h = R.life && R.life.hands && R.life.hands[0]; if (!h) return [4.3, 2.4, 0.03]; h.updateWorldMatrix(true, false); return toRoom(h.getWorldPosition(new V3())); })());
  const ex = dirW(1, 0, 0), ez = dirW(0, 0, 1), toRoom = p => { _w.subVectors(p, O); return [_w.dot(ex), _w.y, _w.dot(ez)]; };
  // the throw: let go of on 78.5, caught on 80.5, as high as that long in the air takes
  const path = k => { const u = part(k, 78.5, 80.5), T0 = at(80.5) - at(78.5); return [lerp(4.28, 2.7, u), lerp(1.44, 1.42, u) + 4.9 * T0 * T0 * u * (1 - u) * 0.8, lerp(2.68, 2.56, u)]; };
  function toss(k) { flying(D.fly, path(k), -Math.PI / 2, 2.25 * part(k, 78.5, 80.5) + 0.05); }
  function release() { if (C().gun) { arm(C(), null); sound.clip('throw', 0.5); } }
  function reachFor(k) { const A = B(), u = ease(part(k, 79.2, 80.4)); A.elbow = [0, -1, 0.3]; A.hand = mix([2.55, 1.0, 2.7], [2.7, 1.4, 2.58], u); A.look = path(k); }
  function caught() { D.fly.visible = false; arm(C(), null); arm(B(), 'pistol', GOLD); }
  // each gun off the wall: the beat, which, and who takes it (0 the cowboy's side, 1 the other's)
  const GRABS = [[89, 0, 0], [89.5, 7, 1], [90, 2, 0], [90.5, 6, 1], [91, 3, 0], [91.25, 9, 1], [91.5, 1, 0], [91.75, 10, 1]];
  function grab(k) { // a hand to it before the beat, off its hooks on the beat, and back with it
    for (const side of [0, 1]) { const A = side ? B() : C(), L = GRABS.filter(q => q[2] === side), i = Math.max(0, L.findIndex(q => k < q[0] + 0.42)), last = L.every(q => k >= q[0] + 0.42), q = L[last ? L.length - 1 : i], g = D.guns[q[1]], u = part(k, q[0], q[0] + 0.42), at0 = g.at || (g.at = g.position.clone()), w = [2.75 - at0.x, at0.y, 0.045 + at0.z + 0.05], low = [A.x + (side ? -0.12 : 0.12), 1.02, A.z + 0.02], h = u > 0 ? mix(w, low, ease(u)) : mix(low, w, ease(part(k, q[0] - 0.42, q[0] - 0.04)));
      A.hand = h; A.look = w; if (u > 0) { if (!g.said) { g.said = true; sound.clip('mag', 0.7, 0.85); } g.position.set(2.75 - h[0], h[1], h[2] - 0.09); g.rotation.z = -u * 0.9 * (side ? -1 : 1); if (u >= 1) g.visible = false; } }
    for (const q of GRABS) if (k >= q[0] + 0.42) D.guns[q[1]].visible = false;
  }

  // what happens on a beat, whichever shot it falls in
  const CUES = [
    ...SHOTS.map((k, i) => [k, () => { const A = C(), h = i < 15 ? S[i] : BAR[i - 15], to = hole(LANE, ...h), big = KICKS.includes(k); A.aim = to; A.turn = 0; pose(A, 0); fire(A, to, { near: k >= 28 && k < 30 ? 0.4 : k >= 43 && k < 57 ? 0.6 : 1, big: big ? 1.35 : 1, shake: big ? 1 : 0.45, sheet: [LANE, ...h] }); sound.gun('pistol', big ? 1 : 0.75); }]),
    [11, () => sound.clip('spin', 0.12, 1.6)], [19, () => sound.clip('magin', 0.8)], [19.5, () => sound.clip('rack', 0.8)], [26.5, () => sound.clip('draw', 0.5)],
    [51.4, () => sound.clip('throw', 0.25, 1.4)], [53.4, () => sound.clip('throw', 0.25, 1.4)], [62.9, () => sound.clip('brass', 0.5)], [63.5, () => sound.clip('brass', 0.35)], [64.0, () => sound.clip('brass', 0.2)],
    [75, () => { fire(C(), [5.75, 2.43, 0.3], { shake: 1.2 }); X.impact(P(5.75, 2.42, 0.32), dirW(0, 0, 1), 'metal', dirW(0, 0, -1), 1.4, false); E.flash(...P(5.75, 2.42, 0.5).toArray(), 10, 0.12); sound.gun('pistol', 1); sound.clip('metal', 0.7); }],
    [81, () => { pose(B(), 0); fire(B(), [F.lane(1), 1.72, 15], { big: 1.6, shake: 1.2 }); sound.gun('pistol', 1); }],
    ...[[84, 1], [86, 2], [88, 3]].map(([k, n]) => [k, () => { pose(B(), 0); fire(B(), hole(n, 0, 0), { big: 1.2, shake: 0.6, sheet: [n, 0, 0] }); sound.gun('pistol', 0.9); }]),
    [116, () => volley()], [117, () => volley(0.5)], [121, () => volley()], [123.5, () => volley(0.8)], [124, () => volley(0.8)], [126, () => volley()],
  ].sort((a, b) => a[0] - b[0]);
  function volley(k = 1) { for (const A of [C(), B()]) { pose(A, 0); fire(A, null, { big: 1.5, shake: 1.3 * k }); } sound.gun('shotgun', k); sound.gun('rifle', 0.7 * k); }

  let cut = null; if (E.cut) { cut = E.cut({ THREE, scene, R, X, K, H, D, P, W, C, B, T, dirW, toRoom, stand, walk, shooter, watcher, arm, fire, pose, hole, hung, blank, sheet, muzzleOf, flash: E.flash, sound, lx, home, target, spot, GOLD, GUNS, LANE, AWAY, clamp, lerp, ease, out, part, mix, facing, rand, lay, UP }); LIST.splice(0, 1e9, ...cut.list); CUES.splice(0, 1e9, ...cut.cues.sort((a, b) => a[0] - b[0])); }
  // ------------------------------------------------------------------ the clock and the picture
  const STEPS = [...LIST.map(([a, b, o]) => ({ k: a, a, b, o })), ...CUES.map(([k, f]) => ({ k, f }))].sort((p, q) => p.k - q.k || (p.f ? 1 : 0) - (q.f ? 1 : 0));
  function step(k, dt) { // to beat k; what falls between is done in its order, nothing twice, nothing missed
    while (cue < STEPS.length && STEPS[cue].k <= k) { const s = STEPS[cue++]; if (s.f) s.f(); else { shot = s; slow = s.o.slow || 1; if (s.o.enter) s.o.enter(); if (s.o.tick) s.o.tick(s.k, 0, 0); } }
    if (!shot) return; const u = part(k, shot.a, shot.b), d = Math.min(dt, 0.1) * slow; if (shot.o.tick) shot.o.tick(k, u, d); for (const A of [D.cowboy, D.suit, D.clerk]) pose(A, d);
    if (D.glow && D.beacon) { // the neon: three tries, then it holds; the red lamp turns twice a bar. Their light is painted: a sheet of it over the wall, a little on the people (a real lamp this near burns machined metal white)
      const n = blackout ? 0 : k < 11 ? 0.04 : k < 11.5 ? (Math.floor(k * 16) % 3 ? 0.15 : 1) : k < 11.75 ? 0.2 : 1, s = strobe && !blackout ? Math.max(0, Math.cos((k % 1) * Math.PI * 2)) ** 3 : 0; D.glow.color.copy(D.glowC).multiplyScalar(n); D.beacon.material.color.setRGB(0.2 + s * 9, 0.01 + s * 0.25, 0.01 + s * 0.12);
      D.pink.material.opacity = n; D.red.material.opacity = s; D.pink.visible = n > 0.01; D.red.visible = D.red2.visible = s > 0.01;
      for (const A of [D.cowboy, D.suit, D.clerk]) if (A) { const p = n * 0.05 * clamp(1.6 - A.z * 0.42, 0, 1), q = s * 0.16; for (const m of A.own.values()) if (m.emissive) { if (m.map && m.emissiveMap !== m.map && !m.userData.lit) { m.userData.lit = true; m.emissiveMap = m.map; m.needsUpdate = true; } if (m.userData.lit) { const f = A.fill || 0; m.emissive.setRGB(p + q + f, p * 0.25 + q * 0.06 + f * 0.86, p * 0.5 + q * 0.03 + f * 0.7); m.emissiveIntensity = 1; } } } }
    // the camera: a hand holds it; a shot knocks it; a kick pushes it in
    const [e, l, fov, roll = 0] = shot.o.cam(k, u), t = at(k), a = W(e), b = W(l), n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 2) * 0.4, far = a.distanceTo(b); shake *= Math.exp(-Math.min(dt, 0.1) * 9);
    if (cut && cut.steady) { cam = { pos: [a.x, a.y, a.z], look: [b.x, b.y, b.z], fov, roll, far }; return; }
    a.x += n(1.7, 1) * 0.004; a.y += n(1.3, 2) * 0.004 + shake * n(61, 0) * 0.012; b.x += (n(1.1, 3) * 0.004 + shake * n(53, 1) * 0.011) * far; b.y += (n(1.5, 4) * 0.004 + shake * n(47, 2) * 0.013) * far;
    let push = 0; for (const q of cut ? cut.kicks || [] : KICKS) if (k >= q && k < q + 2) push = Math.exp(-(k - q) * 3.4); cam = { pos: [a.x, a.y, a.z], look: [b.x, b.y, b.z], fov: fov * (1 - 0.045 * push), roll }; cam.far = far;
  }
  const I = {
    set: D, cuts: LIST.map(([a, b]) => [a, b]), get beat() { return beatAt(last); }, get far() { return cam ? cam.far : 5; },
    // everything it needs, behind the cover. true: it can play
    async ready() {
      const skin = s => { if (!Array.isArray(s)) return s; const L = decodeLook(''); L.glasses = [ITEMS.glasses.findIndex(q => q.id === s[1]), 0]; return joinSkin(s[0], L); }; await Promise.all([CAST.cowboy, CAST.suit[0], CAST.clerk].map(n => H.ensureAvatar(n))); if (H.loadExtraClips) await H.loadExtraClips();
      { const q = E.probe && E.probe(P(3.6, 1, 3)); if (q) { D.probe = q; D.lamps = q.glow; q.glow = 9; } } // the lamps in polished brass: seen this close they'd burn it white
      if (!cut || !cut.bare) build(); D.cowboy = person(CAST.cowboy); D.suit = person(skin(CAST.suit)); D.clerk = cut ? null : person(CAST.clerk); if (!D.cowboy || !D.suit) { I.free(); return false; }
      D.packed = cut ? [] : [['pistol', { finish: 2 }, -0.12, 0.05], ['pistol', { finish: 3 }, 0.09, 0.055], ['pistol', { finish: 0, muzzle: 1 }, -0.03, -0.07]].map(([id, o, x, z]) => { const g = E.gun(id, o); g.rotation.set(0, Math.PI / 2, -Math.PI / 2, 'YXZ'); g.position.set(x, 0.092, z); g.visible = false; D.bag.add(g); return g; });
      for (const A of [D.cowboy, D.suit, D.clerk]) if (A) { stand(A, 4, 2.5, 0); for (const m of ['idle', 'walk', 'aim', 'laugh', 'listen', 'bored', 'look', 'text', 'hands', 'talk', ...(cut && cut.moves || [])]) for (let i = 0; i < 40; i++) { H.animHuman(A.r, m === 'walk' ? 1.4 : 0, 0.02, m === 'walk' || m === 'idle' ? null : m); if (A.r.cur === m || i > 3 && A.r.actions[m]) break; } } // every move made now, not in the middle of a bar
      arm(D.cowboy, 'pistol', GOLD); arm(D.cowboy, 'shotgun', {}); arm(D.suit, 'pistol', GOLD); arm(D.suit, 'rifle', { optic: 1 }); arm(D.cowboy, null); arm(D.suit, null);
      D.was = R.lanes.map(L => L.d); if (!cut || !cut.bare) { for (const i of [1, 3]) sheet(i).fresh(); blank(LANE); } if (cut && cut.ready) cut.ready();
      if (E.song !== false) { el = new Audio(); el.preload = 'auto'; el.src = SONG.file; await new Promise(r => { el.oncanplaythrough = el.onerror = r; setTimeout(r, 8000); el.load(); }); }
      return true;
    },
    begin(u) { ui = u; ui.fade(1); I.nudge(); },
    nudge() { if (el && el.paused && !done) { const p = el.play(); if (p && p.catch) p.catch(() => { }); } },
    // the song's own time, smoothed: a player's clock comes in steps. No song (it wouldn't start): the seconds as they go
    at(dt) { if (!el) return clock += dt; el.volume = clamp(E.volume ? E.volume() : 0.8, 0, 1); clock += dt; if (!el.paused && el.currentTime > 0) { const d = el.currentTime - clock; clock = Math.abs(d) > 0.12 ? el.currentTime : clock + d * 0.08; } return clock; },
    update(t, dt) { if (t >= SONG.end) return null; last = t; step(beatAt(t), dt); return cam; }, // (what his glasses mirror is drawn by whoever draws the picture: src/glasses.js near())
    finish() { done = true; if (el) { const a = el; let v = a.volume; const f = setInterval(() => { v -= 0.08; if (v <= 0) { a.pause(); a.removeAttribute('src'); clearInterval(f); } else a.volume = v; }, 40); } if (ui) { ui.fade(1); ui.flash(0); ui.words(null); } I.free(); },
    free() {
      if (D.probe) { D.probe.glow = D.lamps; D.probe = null; }
      for (const A of [D.cowboy, D.suit, D.clerk]) if (A) { scene.remove(A.r.g); H.freeHuman(A.r); for (const m of A.own.values()) m.dispose(); } D.cowboy = D.suit = D.clerk = null; for (const g of [D.set, D.fly, D.toss]) if (g) scene.remove(g);
      if (D.was && D.was.length) for (const i of [1, 2, 3]) sheet(i).fresh(); if (D.was) R.lanes.forEach((L, i) => { L.d = L.go = D.was[i]; L.v = 0; });
    },
  };
  return I;
}
