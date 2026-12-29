// What a person with movements of their own (a clip pack: tools/humans/anim) does with them: gestures over whatever the legs are doing, a gun that sits in the hand
// and spins round its finger, a head that looks before the body turns, small habits when nothing happens, and a way of walking you point somewhere rather than steer.
//   r.hero = hero(r, pack, kit)       pack: { layers: Map(name → clip), facts }   kit: { reach, holdWeapon } of humans.js.   made by makeHuman for an avatar whose entry names "clips"
//   H.before() / H.after(dt)          round the mixer's own update (humans.js does both)
//   H.do('nod', { w, speed, aim })    a gesture now; false if his arms are taken.   H.say(text): the gestures that go with words.   H.stop(name)
//   H.weapon(id, { long, aim, busy }) each frame: which gun he has. Returns the one to show now (null while his hand is still at his belt)
//   H.hold(dir, o)                    each frame while he has one: aimed along dir, or carried (null)
//   H.walk(dt, o)                     each frame on foot: where he's asked to go → how he goes (below).   H.live(dt, o): his habits, for whoever is played
import * as THREE from 'three';
const TAU = 2 * Math.PI, wrap = a => a - TAU * Math.round(a / TAU), sat = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const track = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], u); } return K[K.length - 1][1]; };
const FINGER = /^(Left|Right)Hand/, RIGHT = /^(Bip01_R_|Right)/, LEFT = /^(Bip01_L_|Left)/, TALK = ['say1', 'say2', 'say3', 'easy'], GUNTALK = ['gun_say1', 'gun_say2', 'gun_say3'];
const HABITS = [['neck', 3], ['knuckles', 2], ['jacket', 3], ['jaw', 2], ['hair', 2], ['dust', 1.5], ['watch', 1.5], ['nose', 1.5], ['hip', 2], ['brow', 1]], GUNHABITS = [['gun_look', 2], ['gun_tap', 4], ['neck', 2], ['clench', 2], ['aside', 1.5]], FACES = [['sigh', 2], ['aside', 3], ['clench', 1.5], ['lip', 2], ['smirk', .7]], GOING = [['aside', 1.5], ['hair', 1], ['jacket', 2], ['nose', 1.5], ['watch', 1], ['dust', 1]];
const choose = L => { let s = 0; for (const l of L) s += l[1]; s *= Math.random(); for (const l of L) if ((s -= l[1]) <= 0) return l[0]; return L[0][0]; };
const X1 = new THREE.Vector3(1, 0, 0), I = new THREE.Quaternion(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
export function hero(r, pack, kit) {
  const bone = new Map(); r.inst.traverse(o => { if (o.isBone) bone.set(o.name, o); });
  const n = k => bone.get('Bip01_' + k), F = pack.facts, all = [...bone.values()].filter(b => pack.moved.has(b.name)), was = all.map(b => b.quaternion.clone()), pel = n('Pelvis'), pelWas = pel.position.clone(); let kept = false;
  const spine = ['Spine', 'Spine1', 'Spine2'].map(n), neck = n('Neck'), head = n('Head'), arms = { R: ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(k => n('R_' + k)), L: ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(k => n('L_' + k)) };
  // how a hand lies in its own bone: a gun's barrel along the fingers (z), its top toward the thumb (y), its left side against the palm (x)
  const lie = S => { const N = S === 'R' ? 'Right' : 'Left', g = k => bone.get(`${N}Hand${k}1`).position, d = g('Middle').clone().normalize(), a = g('Index').clone().sub(g('Pinky')); a.addScaledVector(d, -a.dot(d)).normalize(); const p = new THREE.Vector3().crossVectors(a, d); return { d, a, p, q: new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(p, a, d)), at: d.clone().multiplyScalar(.072).addScaledVector(p, S === 'R' ? .026 : -.026) }; };
  const hand = { R: lie('R'), L: lie('L') };
  const lib = new Map(), on = []; // each gesture's curves, made when first wanted; the ones going
  const layer = k => { let l = lib.get(k); if (l || !pack.layers.has(k)) return l; const c = pack.layers.get(k), add = new Set((F[k].add || []).map(b => 'Bip01_' + b)); l = { k, s: F[k].s, face: F[k].face || [], sides: F[k].sides ?? 'R', T: c.tracks.filter(t => t.name.endsWith('.quaternion')).map(t => { const b = t.name.slice(0, -11); return { b: bone.get(b), f: t.createInterpolant(new Float32Array(4)), add: add.has(b), finger: FINGER.test(b), R: RIGHT.test(b), L: LEFT.test(b) }; }).filter(t => t.b) }; lib.set(k, l); return l; };
  const put = (l, t, w, wf, wa = 1) => { for (const x of l.T) { const v = x.f.evaluate(t); Q.set(v[0], v[1], v[2], v[3]).normalize(); if (x.add) { if (w * wa > 0) x.b.quaternion.multiply(Q2.copy(I).slerp(Q, w * wa)); } else x.b.quaternion.slerp(Q, x.finger ? wf : w); } };
  let carry = null, carryW = 0, lowW = 1, carryT = 0, aimW = 0, gun = null, state = 'none', gT = 0, lastAim = -9, want = null, t = 0, habitAt = 6 + Math.random() * 6, faces = {}, talkTill = -9, gazeY = 0, gazeP = 0, twist = 0, face0 = {};
  let yaw = null, v = 0, w = 0, held = 0, pitch = 0, bank = 0, stuck = 0, slow = false, stopT = 0; // walking
  const turned = (b, q, k) => { b.parent.getWorldQuaternion(Q3); b.quaternion.premultiply(Q3).premultiply(Q2.copy(I).slerp(q, k)).premultiply(Q3.invert()); b.updateMatrixWorld(true); };
  const H = {
    facts: F, on, get gun() { return gun; }, get speed() { return v; }, set speed(x) { v = x; }, get turning() { return w; }, get aimW() { return aimW; }, get lean() { return pitch; }, get bank() { return bank; }, get slow() { return slow; }, set slow(x) { slow = x; },
    get low() { return lowW; },
    before() { if (kept) { for (let i = 0; i < all.length; i++) all[i].quaternion.copy(was[i]); pel.position.copy(pelWas); } }, // what was laid over the last frame comes off: the mixer only writes what has changed
    after(dt) {
      t += dt; for (let i = 0; i < all.length; i++) was[i].copy(all[i].quaternion); pelWas.copy(pel.position); kept = true;
      // the chest goes a little of the way the head looks
      if (Math.abs(twist) > .002) for (const b of spine) b.quaternion.multiply(Q.setFromAxisAngle(Y, twist / 3));
      { const o = r.once, busy = o && (!o.hold || F[o.k] && !F[o.k].layer); lowW = sat(lowW + (busy ? -dt / .1 : dt / .22)); if (busy && on.length) H.stop(); } const low = ease(lowW); // (a roll, a climb, getting into a car: his hands are busy, and whatever small thing they were doing is dropped)
      if (carry) { const l = layer(carry); carryW = Math.min(1, carryW + dt * 4.5); if (l && gun) { const arm = ease(carryW) * low * (1 - aimW) * lerp(1, .38, sat((v - 2.4) / 1.5)); put(l, Math.min(l.s, t % l.s), arm, state === 'none' ? 0 : 1); } }
      faces = {};
      for (let i = on.length - 1; i >= 0; i--) {
        const g = on[i], l = g.l; g.t += dt * g.speed; const end = g.off ? 0 : Math.min(1, (l.s - g.t) / .22 / g.speed), goal = g.off ? 0 : g.w * sat(end); g.now += sat(goal - g.now, -dt / .2, dt / (g.fast ? .07 : .16)); if (g.t >= l.s || g.off && g.now <= .001) { on.splice(i, 1); continue; }
        const e = ease(sat(g.now)) * low; put(l, g.t, e, e, 1); if (g.aim) this.toward(g, e);
        for (const [s, a, b, k] of l.face) if (g.t > a && g.t < b) faces[s] = Math.max(faces[s] || 0, k * g.w * Math.min(1, (g.t - a) / .12, (b - g.t) / .2));
      }
      if (r.life) { for (const s in face0) if (!(s in faces)) r.life.mood(s, H.mood[s] || 0); for (const s in faces) r.life.mood(s, Math.max(faces[s], H.mood[s] || 0)); face0 = faces; }
    },
    mood: {}, feel(s, k = 1) { H.mood = { [s]: k }; if (r.life) { r.life.calm(); r.life.mood(s, k); } }, calm() { H.mood = {}; if (r.life) r.life.calm(); },
    // a pointing arm swung to what it means: at most half a right angle off the way he drew it
    toward(g, e) {
      const p = typeof g.aim === 'function' ? g.aim() : g.aim; if (!p) return; r.g.updateMatrixWorld(true); const up = arms.R[1], h = arms.R[3]; up.getWorldPosition(A); h.getWorldPosition(B); C.subVectors(B, A).normalize(); D.subVectors(p, A).normalize(); const k = sat((g.t - .15) / .3) * sat((g.l.s - g.t) / .5), a = C.angleTo(D); if (a < 1e-3) return;
      Q.setFromUnitVectors(C, D); turned(up, Q.clone(), k * e * Math.min(1, .85 / a));
    },
    do(k, o = {}) {
      const l = layer(k); if (!l || r.once && !o.over) return false; const mine = l.sides; if (!o.over) for (const g of on) if (!g.off && (g.k === k || [...mine].some(s => g.l.sides.includes(s)) || !mine && !g.l.sides)) return false; if (o.over) for (const g of on) if ([...mine].some(s => g.l.sides.includes(s)) || !mine && !g.l.sides) g.off = true;
      if (aimW > .1 && mine && !o.over) return false; if (gun && mine.includes('R') && !F[k].gun) return false; on.push({ k, l, t: o.from || 0, w: o.w ?? 1, now: 0, speed: o.speed || 1, aim: o.aim, fast: o.fast }); r.onceK = k; r.onceO = { g: 1 }; r.onceN = (r.onceN || 0) + 1; return true;
    },
    stop(k) { for (const g of on) if (!k || g.k === k) g.off = true; }, doing(k) { return on.find(g => !g.off && (!k || g.k === k)); },
    // words: he starts moving a moment before he speaks, one gesture a sentence or so, never the same twice running
    say(text) { const s = String(text), n = sat(Math.round(s.length / 34), 1, 3); talkTill = t + s.length / 13.5; const L = gun ? GUNTALK : TALK; let k = L[Math.floor(Math.random() * L.length)]; if (k === H.saidLast) k = L[(L.indexOf(k) + 1) % L.length]; H.saidLast = k; if (/^(no|nah|never)\b/i.test(s)) H.do('no', { w: .7 }); else if (/^(yes|yeah|right|fine|ok|sure)\b/i.test(s)) H.do('nod', { w: .8 }); else if (/\b(ma|mama|sorry|thanks|thank you)\b/i.test(s)) H.do(/sorry/i.test(s) ? 'aside' : 'smile', { w: .7 }); else if (/\?$/.test(s)) H.do('doubt', { w: .7 }); else if (/!$/.test(s)) H.do('clench', { w: .8 }); else if (Math.random() < .3) H.do(choose([['smirk', 2], ['aside', 1.5], ['sizeup', 1]]), { w: .75 }); H.more = n - 1; return H.do(k, { w: .8 + Math.random() * .2, speed: .92 + Math.random() * .16 }); },
    // where he looks (radians left and up from the way he stands): eyes and head at once, the chest after them
    look(y, p, dt, chest = 1) { const k = 1 - Math.exp(-dt * 7); gazeY += (sat(y, -1.25, 1.25) - gazeY) * k; gazeP += (sat(p, -.5, .5) - gazeP) * k; twist += (sat(gazeY * .3, -.36, .36) * chest - twist) * (1 - Math.exp(-dt * 4)); if (!r.life) return; const a = r.g.rotation.y + gazeY; r.g.getWorldPosition(A); if (!H.gaze) H.gaze = new THREE.Vector3(); H.gaze.set(A.x + Math.sin(a) * 6 * Math.cos(gazeP), A.y + 1.72 + Math.sin(gazeP) * 6, A.z + Math.cos(a) * 6 * Math.cos(gazeP)); r.life.look(H.gaze); },
    ahead() { gazeY = gazeP = 0; twist = 0; if (r.life) r.life.look(null); },
    // ---- the gun. It comes from the back of his belt and goes round his finger on the way; a long one has no finger to go round
    weapon(id, o = {}) {
      const dt = o.dt || 1 / 60; if (id !== want) { const had = gun; want = id; H.stop('gun_draw'); H.stop('gun_away'); if (id) { gT = 0; state = 'draw'; gun = id; H.long = !!o.long; H.do('gun_draw', { over: true, fast: true, speed: o.long ? .85 : 1 }); carry = 'gun_ready'; carryT = t + 2.2; carryW = 0; } else if (had) { gT = 0; state = 'away'; H.do('gun_away', { over: true, fast: true }); carry = 'gun_ready'; } }
      gT += dt * (H.long ? .85 : 1); aimW = sat(aimW + (o.aim ? dt * (o.fire ? 16 : 8) : -dt * 4.5)); if (o.aim) lastAim = t; const busy = o.aim || o.busy; H.turn = 0;
      if (state === 'draw') { const f = F.gun_draw; if (busy) { state = 'out'; H.stop('gun_draw'); } else if (gT >= f.s) state = 'out'; else { if (!H.long) H.turn = track(f.spin, gT) * Math.PI / 180; if (gT < f.gone[1]) return null; } }
      else if (state === 'away') { const f = F.gun_away; if (gT >= f.gone[0]) { state = 'none'; gun = null; carry = null; carryW = 0; return null; } if (!H.long) H.turn = track(f.spin, gT) * Math.PI / 180; return gun; }
      if (state !== 'out') return state === 'none' ? null : gun; const pose = busy || t - lastAim < 1.6 || t < carryT ? 'gun_ready' : H.slung ? 'gun_shoulder' : 'gun_low'; if (pose !== carry) { carry = pose; carryW = Math.min(carryW, .0); } return gun;
    },
    get drawn() { return state === 'out' || state === 'draw'; },
    hold: (dir, o = {}) => {
      const R = arms.R, L = arms.L; r.g.updateMatrixWorld(true); const g = r.gun;
      if (dir && aimW > 0) { // the aim, as humans.js poses it, taken up over an eighth of a second; the hands turned to the grip
        const k = ease(aimW), S = [spine[2], ...R.slice(1), ...L.slice(1)]; H.q0 = H.q0 || S.map(() => new THREE.Quaternion()); S.forEach((b, i) => H.q0[i].copy(b.quaternion)); kit.holdWeapon(r, dir, o); H.grip('R', D.copy(dir), UP); if (o.twoHand && o.reload === undefined) { const long = (o.grip || 0) >= .15, left = new THREE.Vector3().crossVectors(UP, dir).normalize(), gp = R[3].getWorldPosition(new THREE.Vector3()).add(B.copy(hand.R.at).applyQuaternion(R[3].getWorldQuaternion(Q))); const pt = gp.addScaledVector(dir, long ? o.grip : .018).addScaledVector(UP, long ? -.012 : -.028).addScaledVector(left, long ? 0 : .012); const go = () => H.grip('L', C.copy(dir).addScaledVector(left, long ? -.35 : -.5).normalize(), long ? A.copy(left).multiplyScalar(.9).addScaledVector(UP, .35) : A.copy(UP).addScaledVector(left, .15)); go(); B.copy(hand.L.at).applyQuaternion(L[3].getWorldQuaternion(Q)); pt.sub(B); kit.reach(L[1], L[2], L[3], pt, new THREE.Vector3(0, -1, 0).addScaledVector(left, .5)); go(); }
        S.forEach((b, i) => { Q.copy(b.quaternion); b.quaternion.copy(H.q0[i]).slerp(Q, k); }); const l = layer('gun_ready'); for (const x of l.T) if (x.finger) { const c = x.f.evaluate(0); x.b.quaternion.slerp(Q.set(c[0], c[1], c[2], c[3]), k); } if (o.twoHand) for (const x of l.T) if (x.finger && x.R) { const b = bone.get(x.b.name.replace('Right', 'Left').replace('Middle', 'Index')), b2 = x.b.name.includes('Middle') && bone.get(x.b.name.replace('Right', 'Left')); if (x.b.name.includes('Index')) continue; if (b2) b2.quaternion.slerp(Q.set(x.b.quaternion.x, -x.b.quaternion.y, -x.b.quaternion.z, x.b.quaternion.w), k * .85); if (b) b.quaternion.slerp(Q.set(x.b.quaternion.x, -x.b.quaternion.y, -x.b.quaternion.z, x.b.quaternion.w), k * .8); } r.g.updateMatrixWorld(true);
      } else r.recoil = Math.max(0, (r.recoil || 0) - (o.dt || 1 / 60) * 8);
      // in his palm, whatever the arm is doing
      const h = R[3]; h.getWorldQuaternion(Q); h.getWorldPosition(A); A.add(B.copy(hand.R.at).applyQuaternion(Q)); Q.multiply(hand.R.q);
      if (dir && aimW > .5) { const k = ease(sat(aimW * 2 - 1)); A.lerp(B.copy(A), 1); C.crossVectors(UP, dir).normalize(); B.crossVectors(dir, C); Q.slerp(Q2.setFromRotationMatrix(M.makeBasis(C, B, dir)), k); }
      if (H.turn) { Q2.setFromAxisAngle(X, -H.turn); B.set(0, H.pivot ? H.pivot[0] : .016, H.pivot ? H.pivot[1] : .037); C.copy(B).applyQuaternion(Q2); B.sub(C).applyQuaternion(Q); A.add(B); Q.multiply(Q2); }
      r.g.worldToLocal(A); g.position.copy(A); r.g.getWorldQuaternion(Q3).invert(); g.quaternion.copy(Q3.multiply(Q));
    },
    grip(S, d, up) { const h = arms[S][3], l = hand[S]; B.copy(up).addScaledVector(d, -up.dot(d)).normalize(); const x = new THREE.Vector3().crossVectors(B, d); Q.setFromRotationMatrix(M.makeBasis(x, B, d)).multiply(Q2.copy(l.q).invert()); h.parent.getWorldQuaternion(Q3).invert(); h.quaternion.copy(Q3.multiply(Q)); h.updateMatrixWorld(true); },
    // a hand kept on something while his body goes by it (the top of a wall). k: how much; low: his elbow hangs (at a lock) instead of standing out
    plant(S, p, k = 1, low = 0) { const a = arms[S]; r.g.updateMatrixWorld(true); const q = a.slice(1).map(b => b.quaternion.clone()), h = a[3].getWorldQuaternion(new THREE.Quaternion()), f = r.g.rotation.y, s = S === 'L' ? 1 : -1; kit.reach(a[1], a[2], a[3], p, A.set(Math.cos(f) * .7 * s - Math.sin(f) * .5, .1 - low, -Math.sin(f) * .7 * s - Math.cos(f) * .5).clone()); a[3].parent.getWorldQuaternion(Q3).invert(); a[3].quaternion.copy(Q3.multiply(h)); if (k < 1) a.slice(1).forEach((b, i) => { Q.copy(b.quaternion); b.quaternion.copy(q[i]).slerp(Q, k); }); a[1].updateMatrixWorld(true); },
    handAt(S, out) { return arms[S][3].getWorldPosition(out); },
    // ---- on foot: you say where, he goes there as someone would. ax, az: the way asked for (0, 0: nowhere). run: flat out. clear: nothing and nobody just ahead, so a walk may open into a jog.
    // Returns { x, z: m/s, speed, yaw }. He turns no faster than legs can at that pace, comes off a run into a turn, takes a step or two to stop, and never slides sideways.
    walk(dt, o) {
      if (yaw === null) { yaw = o.yaw; v = o.v0 || 0; w = 0; } if (Math.abs(wrap(yaw - o.yaw)) > .01) yaw = o.yaw;
      const go = o.ax || o.az ? Math.atan2(o.ax, o.az) : null, d = go === null ? 0 : wrap(go - yaw), ad = Math.abs(d); held = go === null ? 0 : held + dt; stuck = o.moved !== undefined && v > .5 && go !== null && o.moved < v * o.dt0 * .25 ? stuck + dt : Math.max(0, stuck - dt * 4);
      const top = o.top || 7.2, k = o.k ?? 1; let goal = go === null ? 0 : (o.run ? top : o.clear && !slow && held > 1.7 ? 3.4 : o.careful ? 1.25 : 1.5) * k; if (o.max) goal = Math.min(goal, o.max);
      if (goal > 1.2) goal = lerp(goal, Math.min(goal, 1.1), ease(sat((ad - .5) / 1.3))); if (ad > 1.9 && v < 1) goal = Math.min(goal, .25); if (stuck > .35) goal = Math.min(goal, .2);
      const up = v < 1.5 ? 4.2 : v < 3.4 ? 4.6 : 6.2, down = v > 4.5 ? 11.5 : v > 2 ? 8 : 5.2, v0 = v; v = goal > v ? Math.min(goal, v + up * dt) : Math.max(goal, v - down * dt);
      const most = v < 1 ? 7.4 : lerp(5.2, 3.1, sat((v - 1.5) / 5)), ask = go === null ? 0 : sat(d * 8.5, -most, most); w += (ask - w) * (1 - Math.exp(-dt * 13)); if (go !== null && ad < Math.abs(w * dt)) { yaw = go; w *= .5; } else yaw = wrap(yaw + w * dt);
      const a = (v - v0) / Math.max(dt, 1e-3); pitch += (sat(a * .014, -.1, .085) - pitch) * (1 - Math.exp(-dt * 7)); bank += (sat(-w * v * .017, -.17, .17) - bank) * (1 - Math.exp(-dt * 8));
      H.d = d; H.go = go; return { x: Math.sin(yaw) * v, z: Math.cos(yaw) * v, speed: v, yaw };
    },
    // ---- into a car and out of it. D: its door (src/cardoor.js) or null; o: { W, H, world(x, y, z, out): a place in the car's room, yaw(): the way it points, rate }. at: where he has to stand to begin (car's room: x, z, turned)
    board(kind, D, o) {
      const f = F[kind], a = o.rate || 1.2, low = sat((1.24 - o.H) / .17) * .36, x0 = (D ? D.skin : o.W / 2 - .02) - .55, z0 = D ? D.hinge[1] - 1 : .1, up = sat(o.H - .98 - low * .3, .17, .95) - f.seat, wide = D ? Math.min(1, 1.12 / (D.hinge[1] - D.edge)) : 1, W = f.way, P = new THREE.Vector3(), place = t => { const i = Math.min(W.length - 1.001, t * 30), n = Math.floor(i), k = i - n; return [0, 1, 2].map(c => lerp(W[n][c], W[n + 1][c], k)); }; let t = 0;
      const J = { kind, s: f.s, at: [x0 + W[0][0], z0 + W[0][1], W[0][2]], end: [x0 + W[W.length - 1][0], z0 + W[W.length - 1][1], W[W.length - 1][2]], get t() { return t; }, get done() { return t >= (kind === 'getin' ? f.door[f.door.length - 2][0] + .06 : f.s - .02); }, get open() { return track(f.door, t) * wide; },
        start() { r.once = null; kit.playOnce(r, kind, { fade: kind === 'getin' ? .16 : 0, hold: true }); },
        // before the body is posed: where he is, how far the door stands open
        step(dt) { t = Math.min(f.s, t + dt * a); const [x, z, y] = place(t), e0 = low * .5, s = ease(sat(kind === 'getin' ? (t - f.sit[0] + e0) / (f.sit[1] - f.sit[0]) : (t - f.sit[0]) / (f.sit[1] - f.sit[0] + e0))), k = kind === 'getin' ? s : 1 - s; J.dy = up * k; J.k = k; o.world(x0 + x, 0, z0 + z + low * .45 * k, P); /* (a low roof: down sooner, further forward and lying back) */ r.g.position.set(P.x, P.y + J.dy, P.z); r.g.rotation.y = o.yaw() + y; if (D) D.open(J.open); const A_ = r.actions[kind]; if (A_ && r.once && r.once.k === kind) { A_.paused = false; A_.timeScale = 0; A_.time = Math.min(t, A_.getClip().duration - 1e-3); } },
        // after: his hand on the door where it really is, the foot still on the road kept there
        touch() { const h = f.hold, b = h[0][0], e = h[h.length - 1][0];
          if (low > 0) { const q = Q3.setFromAxisAngle(X1, -low * J.k); n('Pelvis').quaternion.multiply(q); q.invert(); n('L_Thigh').quaternion.premultiply(q); n('R_Thigh').quaternion.premultiply(q); const u = kind === 'getin' ? t : f.s - t * 1.1, d = low * 1.5 * Math.max(0, 1 - Math.abs(u - .88) / .36); if (d > 0) { Q3.setFromAxisAngle(X1, d); n('Spine').quaternion.multiply(Q3); Q3.setFromAxisAngle(X1, d * .5); n('Spine2').quaternion.multiply(Q3); } r.g.updateMatrixWorld(true); }
          if (D && t > b && t < e) { let i = 0; while (i < h.length - 2 && h[i + 1][0] < t) i++; const u = sat((t - h[i][0]) / (h[i + 1][0] - h[i][0])), g = c => lerp(h[i][c], h[i + 1][c], u); D.at(J.open, g(1), Math.min(D.belt - .03, g(2) + Math.min(0, J.dy) * .6), g(3), P); o.world(P.x, P.y, P.z, P); H.plant('L', P, Math.min(1, (t - b) / .07 + .3, (e - t) / .07)); }
          if (Math.abs(J.dy) > .02 && (kind === 'getin' ? t < f.foot : t > f.foot)) H.stepDown('L', J.dy * (J.dy > 0 ? 1 - ease(sat((kind === 'getin' ? t - f.foot + .3 : f.foot + .3 - t) / .3)) : 1)); } };
      return J;
    },
    stepDown(S, d) { const th = n(S + '_Thigh'), ca = n(S + '_Calf'), ft = n(S + '_Foot'); r.g.updateMatrixWorld(true); const q = ft.getWorldQuaternion(new THREE.Quaternion()), p = ft.getWorldPosition(new THREE.Vector3()); p.y -= d; const y = r.g.rotation.y; kit.reach(th, ca, ft, p, new THREE.Vector3(Math.sin(y), .3, Math.cos(y))); ft.parent.getWorldQuaternion(Q3).invert(); ft.quaternion.copy(Q3.multiply(q)); th.updateMatrixWorld(true); },
    halt() { v = w = pitch = bank = 0; yaw = null; },
    // the small things. o: { still, speed, cam: the way the camera looks (radians), camP, near: { pos, d } of whoever is closest, calm: nothing is happening, talk }
    live(dt, o) {
      if (o.still) H.stillT = (H.stillT || 0) + dt; else H.stillT = 0; let y = 0, p = 0; const c = wrap(o.cam - r.g.rotation.y);
      if (o.look) { y = o.look[0]; p = o.look[1]; } else if (H.go != null && Math.abs(H.d) > .12) y = H.d; else if (o.near && o.near.d < 3.2 && Math.abs(wrap(Math.atan2(o.near.x, o.near.z) - r.g.rotation.y)) < 1.1) { y = wrap(Math.atan2(o.near.x, o.near.z) - r.g.rotation.y); p = -.02; } else if (Math.abs(c) < 1.9) { y = c * (o.still ? .85 : .5); p = (o.camP || 0) * .6; } H.look(y, p, dt, o.still ? 1 : .55);
      if (t < talkTill && H.more > 0 && !on.some(g => g.l.sides)) { H.more--; const L = gun ? GUNTALK : TALK; H.do(L[Math.floor(Math.random() * L.length)], { w: .75 }); }
      if (H.stillT > 0 && r.cur && /^idle/.test(r.cur) && t > (H.idleAt || 0)) { H.idleAt = t + 7 + Math.random() * 8; const L = ['idle', 'idle', 'idle2', 'idle3', 'idle4'].filter(k => k !== r.idleK); r.idleK = L[Math.floor(Math.random() * L.length)]; }
      { const c = o.near && o.near.d < 3 && !r.once && !aimW && t > talkTill; if (c && !H.met && t > (H.meetAt || 0)) { H.meetAt = t + 9 + Math.random() * 8; if (Math.random() < .55) H.do(choose(gun ? [['sizeup', 3], ['chin', 2]] : [['sizeup', 2], ['chin', 2.5], ['nod', 1.5], ['smirk', .6]]), { w: .85 }); } H.met = c; } // (somebody comes near: he takes their measure, or lifts his chin at them)
      if (!o.calm || r.once) { habitAt = Math.max(habitAt, t + 4); return null; } if (t > habitAt && !on.length && t > talkTill) { habitAt = t + (o.still ? 7 + Math.random() * 11 : 16 + Math.random() * 22); const k = choose(o.still ? gun ? GUNHABITS : Math.random() < .4 ? FACES : HABITS : gun ? [['gun_tap', 1]] : GOING); if (gun && Math.random() < .3) H.slung = !H.slung; if (o.speed < 2.4 && H.do(k, { w: .92, speed: .9 + Math.random() * .2 })) return k; } return null;
    }
  };
  return H;
}
