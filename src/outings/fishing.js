// Fishing, from any shore, dock or dam where there is water a cast away. E throws the line out; the float sits, twitches when something looks at the bait, and goes
// under when it bites: E again, in time, sets the hook. Then hold E to reel and let go when it runs: too tight and the line snaps, too slack and the hook falls out.
// What lives there is what is stocked and what was always there: largemouth bass, bluegill, sunfish, channel catfish in the warm months, rainbow trout in the cold ones.
// The bigger the rarer; your biggest of each is kept (save.fish), and the tackle shop pays for what it weighs in. Everything goes back in the water.
//   createFishing(H) -> { update(dt), stop(), on }      H: { bar, card, pay, busy }
import { ctx } from '../ctx.js';
import { addInteract } from '../interact.js';
import { bones, reach } from '../humans.js';

// name, how common, pounds from..to, inches at one pound, how it fights, months, colours: back, flank, belly; build: how deep, how thick (parts of its length), markings
export const FISH = [
  ['Bluegill', 30, 0.2, 1.4, 9.5, 0.5, null, ['#3d4a38', '#7c7a45', '#c98a3f'], 0.46, 0.14, 'bars'],
  ['Redear sunfish', 14, 0.3, 2.6, 9.8, 0.6, null, ['#4a5238', '#8b8a58', '#cfc07a'], 0.44, 0.15, 'spots'],
  ['Largemouth bass', 26, 0.8, 11, 11.5, 1, null, ['#38452c', '#7d8a4e', '#d8d6bd'], 0.29, 0.16, 'line'],
  ['Channel catfish', 16, 1, 16, 13.5, 1.15, [4, 10], ['#3f444a', '#6d7277', '#cfcdc4'], 0.2, 0.17, 'cat'],
  ['Rainbow trout', 24, 0.7, 8, 14, 0.95, [10, 4], ['#46553f', '#9aa695', '#dcdcd2'], 0.22, 0.12, 'pink'],
];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, R = Math.random, rand = (a, b) => a + R() * (b - a);
const inSeason = (f, m) => !f[6] || (f[6][0] < f[6][1] ? m >= f[6][0] && m <= f[6][1] : m >= f[6][0] || m <= f[6][1]);
export function pickFish(m = new Date().getMonth(), r = R) { // what takes the bait: a kind, then a weight, small ones far likelier
  const L = FISH.filter(f => inSeason(f, m)); let q = r() * L.reduce((a, f) => a + f[1], 0); const f = L.find(e => (q -= e[1]) <= 0) || L[0], k = Math.pow(r(), 3.2), lb = f[2] + (f[3] - f[2]) * k; return { f, name: f[0], lb, inch: f[4] * Math.cbrt(lb), k };
}

export function createFishing(H) {
  const { THREE } = ctx, up = new THREE.Vector3(0, 1, 0), hand = new THREE.Vector3(), tip = new THREE.Vector3(), dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), pole = new THREE.Vector3();
  const F = { on: false, state: '', t: 0, x: 0, z: 0, y: 0, d: 0, fish: null }; let spot = null, look = 0, rod = null, line = null, float = null, prize = null, bend = 0, tense = 0;
  const save = () => (ctx.save.fish ||= { n: 0, best: {} });
  // ---- the rod: cork, a reel, a blank that bends more toward its tip; built once
  const NR = 12, NS = 6, LEN = 2.1;
  function build() {
    if (rod) return; const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NR + 1) * NS * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NR + 1) * NS * 3), 3)); const C = new Float32Array((NR + 1) * NS * 3);
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) { const c = i < 2 ? [0.42, 0.27, 0.15] : i % 3 === 0 ? [0.35, 0.36, 0.38] : [0.035, 0.05, 0.045]; C.set(c, (i * NS + j) * 3); if (i < NR) { const p = i * NS + j, q = i * NS + (j + 1) % NS; idx.push(p, q, p + NS, q, q + NS, p + NS); } }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(idx); rod = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })); rod.castShadow = true; rod.frustumCulled = false;
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.8, roughness: 0.35 })); rod.reel = reel;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 3), 3)); line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xdfe6e4, transparent: true, opacity: 0.55 })); line.frustumCulled = false;
    float = new THREE.Group(); const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 }); float.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 7, 0, 6.2832, 0, Math.PI / 2), m(0xd23a2a)), new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 7, 0, 6.2832, Math.PI / 2, Math.PI / 2), m(0xf2efe6)), new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6).translate(0, 0.09, 0), m(0xe8b03a)));
  }
  const show = on => { build(); for (const o of [rod, rod.reel, line, float]) if (on) ctx.scene.add(o); else ctx.scene.remove(o); };
  // ---- the fish: a body lofted along its length, fins, its own colours; made for each catch and dropped after
  function model({ f, inch }) {
    const L = inch * 0.0254, [back, flank, belly] = f[7].map(c => new THREE.Color(c)), D = f[8] * L / 2, W = f[9] * L / 2, P = [], C = [], I = [], n = 16, m = 12, c = new THREE.Color(), kind = f[10], prof = t => Math.pow(Math.sin(Math.PI * clamp(Math.pow(t, 0.72) * 0.94 + 0.03, 0, 1)), 0.8) * (1 - 0.35 * t) * 1.12 + 0.05;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, q = j / m * Math.PI * 2, r = prof(t), y = Math.cos(q), s = Math.sin(q); P.push(s * W * r, y * D * r - 0.12 * D * (kind === 'cat' ? 1 : 0) * t, (0.46 - t * 0.82) * L); c.copy(flank).lerp(back, clamp(y * 1.4 - 0.15, 0, 1)).lerp(belly, clamp(-y * 1.5 - 0.2, 0, 1));
      const u = Math.sin(t * 40) * Math.sin(q * 5); if (kind === 'bars' && Math.sin(t * 34) > 0.45 && y > -0.35) c.multiplyScalar(0.72); if (kind === 'spots' && u > 0.5) c.multiplyScalar(0.8); if (kind === 'line' && Math.abs(y) < 0.2 + 0.1 * Math.sin(t * 60)) c.multiplyScalar(0.42); if (kind === 'pink') { if (Math.abs(y) < 0.26) c.lerp(new THREE.Color('#c86f6c'), 0.6); if (y > 0.1 && u > 0.55) c.multiplyScalar(0.4); } C.push(c.r, c.g, c.b); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j; I.push(p, p + 1, p + m + 1, p + 1, p + m + 2, p + m + 1); }
    const fin = pts => { const o = P.length / 3; for (const p of pts) { P.push(p[0] * L, p[1] * L, p[2] * L); c.copy(back).lerp(flank, 0.4); C.push(c.r, c.g, c.b); } for (let i = 1; i < pts.length - 1; i++) I.push(o, o + i, o + i + 1, o, o + i + 1, o + i); }, h = f[8] / 2, w = f[9] / 2;
    fin([[0, 0, -0.34], [0, h * 0.95, -0.54], [0, 0.02, -0.47], [0, -h * 0.95, -0.54]]); fin([[0, h * 0.8, 0.18], [0, h * 1.35, 0.1], [0, h * 1.25, -0.08], [0, h * 0.62, -0.16]]); fin([[0, -h * 0.6, -0.08], [0, -h * 1.1, -0.16], [0, -h * 0.4, -0.24]]); for (const s of [-1, 1]) fin([[s * w * 0.9, -h * 0.2, 0.2], [s * w * 1.9, -h * 0.75, 0.08], [s * w * 0.95, -h * 0.45, 0.12]]);
    if (kind === 'cat') for (const s of [-1, 1]) fin([[s * w * 0.7, -h * 0.1, 0.44], [s * w * 2.6, -h * 0.9, 0.34], [s * w * 0.7, -h * 0.16, 0.42]]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const M = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.12 })); M.castShadow = true;
    const e = new THREE.MeshStandardMaterial({ color: 0x0c0b08, roughness: 0.1 }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(L * 0.017, 8, 6), e); q.position.set(s * w * 0.62 * L, h * 0.28 * L, 0.36 * L); M.add(q); } return M;
  }
  const drop = (x, z, r, p) => { const W = ctx.waves && ctx.waves(); if (W && W.drop) W.drop(x, z, r, p); }, clip = (n, v = 0.6, r = 1) => { if (n === 'splash') { ctx.noise(0.42, 'bandpass', 950 * r, 0.24 * v); ctx.noise(0.25, 'highpass', 2600, 0.08 * v, 0.05); } else if (n === 'whoosh') ctx.noise(0.3, 'bandpass', 760 * r, 0.16 * v); else if (ctx.sfx2) ctx.sfx2.clip(n, v, 0, 0, r); }, click = () => { if (ctx.sfx2) ctx.sfx2.ui('tick'); };
  // the nearest water a cast away, the way you look
  function find() {
    const p = ctx.player.pos, L = ctx.lakeAt, yaw = ctx.cam.yaw, sx = -Math.sin(yaw), sz = -Math.cos(yaw); if (!L) return null; const here = L(p.x, p.z); if (here && here.d > 0.35 && p.y < here.y + 0.15) return null; // (standing in it)
    let first = 0; for (let d = 1; d <= 14; d += 1) { const w = L(p.x + sx * d, p.z + sz * d); if (w && w.d > 0.05) { first ||= d; if (d >= first + 5 && w.d > 0.6 && p.y - w.y < 9) return { x: p.x + sx * d, z: p.z + sz * d, y: w.y }; } else if (first) return null; if (!first && d > 6) return null; } return null;
  }
  const it = addInteract({ x: 0, z: 0, r: 3, when: () => !!spot && !F.on && !ctx.player.inCar && !H.busy(), label: () => { const s = ctx.save.fish; return `Cast a line${s && s.n ? ` · ${s.n} caught` : ''}`; }, onUse: start });
  function start() {
    if (!spot || F.on) return; Object.assign(F, { on: true, state: 'cast', t: 0, x: spot.x + rand(-1, 1), z: spot.z + rand(-1, 1), y: spot.y, fish: null }); const p = ctx.player.pos; F.px = p.x; F.pz = p.z; bend = tense = 0; show(true); clip('whoosh', 0.35, 1.3); F.calls = 0;
  }
  function stop(why) { if (!F.on) return; F.on = false; F.state = ''; show(false); H.bar(null); if (prize) { ctx.scene.remove(prize); prize.geometry.dispose(); prize = null; } if (why) ctx.notify(why, '', 2600); }
  function wait() { F.state = 'wait'; F.t = 0; F.bite = rand(3.5, 13); F.nib = F.bite - rand(1.2, 3); F.dip = 0; }
  function press() { // E while a line is out
    if (F.state === 'wait') { if (F.t > F.nib - 0.2) { ctx.notify('Too soon: it only had a look.', '', 2200); wait(); } else stop('You reel in. Nothing this time.'); }
    else if (F.state === 'bite') { F.state = 'fight'; F.t = 0; F.fish = pickFish(); F.D = Math.hypot(F.x - ctx.player.pos.x, F.z - ctx.player.pos.z); F.left = F.D; tense = 0.4; F.might = 1; F.run = 0; F.next = rand(0.8, 2); F.slack = 0; F.tight = 0; clip('splash', 0.5); drop(F.x, F.z, 0.35, 2.5); }
    else if (F.state === 'show' && F.t > 0.8) { again(); }
  }
  function again() { const f = F.fish; if (prize) { drop(F.x, F.z, 0.4, 2.5); clip('splash', 0.5); ctx.scene.remove(prize); prize.geometry.dispose(); prize = null; } H.card(null); F.on = false; F.state = ''; show(false); H.bar(null); return f; }
  function land() {
    const f = F.fish, s = save(), was = s.best[f.name] || 0, best = f.lb > was, first = !was; s.n++; if (best) s.best[f.name] = Math.round(f.lb * 100) / 100; const pay = Math.round(8 + f.lb * 7 + (first ? 25 : best ? 15 : 0));
    F.state = 'show'; F.t = 0; prize = model(f); ctx.scene.add(prize); clip('splash', 0.6); H.bar(null);
    H.card({ over: first ? 'New on your list' : best ? 'Your biggest yet' : 'Caught', title: f.name, lines: [`<b>${f.lb.toFixed(1)} lb</b> · ${Math.round(f.inch)} inches${was && !best ? ` · your best ${was.toFixed(1)} lb` : ''}`, `The tackle shop pays <b>$${pay}</b>`] }, 4.6); H.pay(pay, 1, 'fish');
  }
  // ---- arms, rod and line, after the game has posed everybody
  function pose(dt) {
    const p = ctx.player, r = p.rig, st = F.state, face = Math.atan2(F.x - p.pos.x, F.z - p.pos.z); let q = face - p.rotY; q = Math.atan2(Math.sin(q), Math.cos(q)); p.rotY += q * Math.min(1, dt * 8); const sx = Math.sin(p.rotY), sz = Math.cos(p.rotY), cast = st === 'cast' ? F.t / 0.75 : 1;
    const lift = st === 'cast' ? (cast < 0.55 ? 0.6 + 2.0 * Math.sin(cast / 0.55 * 1.5708) : 2.6 - 1.9 * Math.min(1, (cast - 0.55) / 0.3)) : st === 'show' ? 1.25 : 0.62 + 0.3 * tense + 0.5 * (st === 'fight' && F.pull ? 0.5 + 0.5 * Math.sin(F.t * 7) : 0) * 0.3; bend += ((st === 'fight' ? 0.25 + tense * 1.15 : st === 'show' ? 0.35 : st === 'bite' ? 0.2 : 0.05) - bend) * Math.min(1, dt * 9);
    let B = null; try { B = r.inst ? bones(r) : null; } catch (e) { } r.g.updateMatrixWorld(true); a.set(p.pos.x + sx * 0.36 - sz * 0.13, p.pos.y + 1.05 + (st === 'cast' && cast < 0.6 ? 0.4 * cast : 0) + 0.12 * tense, p.pos.z + sz * 0.36 + sx * 0.13);
    if (B && B.ru && B.rf && B.rh) { reach(B.ru, B.rf, B.rh, a, pole.set(-sz * 0.6, -1, sx * 0.6)); if (B.lu && B.lf && B.lh) { b.set(a.x + sx * 0.1 + sz * 0.03, a.y - 0.05, a.z + sz * 0.1 - sx * 0.03); if (st === 'fight' && F.pull) { b.x += Math.cos(F.t * 14) * 0.03 * sx; b.y += Math.sin(F.t * 14) * 0.03; } reach(B.lu, B.lf, B.lh, b, pole.set(sz * 0.6, -1, -sx * 0.6)); } r.g.updateMatrixWorld(true); B.rh.getWorldPosition(hand); } else hand.copy(a);
    // the rod, ring by ring, bending down toward the pull
    const G = rod.geometry, P = G.attributes.position.array, N = G.attributes.normal.array; let ang = lift, x = 0, y = 0; const rx = sz, rz = -sx; // (across)
    for (let i = 0; i <= NR; i++) { const t = i / NR, w = (i < 2 ? 0.014 : 0.0062 * (1 - t) + 0.0016), dx = Math.cos(ang), dy = Math.sin(ang); for (let j = 0; j < NS; j++) { const k = j / NS * 6.2832, c = Math.cos(k), s = Math.sin(k), o = (i * NS + j) * 3, nf = -dy * s, ny = dx * s; N[o] = nf * sx + c * rx; N[o + 1] = ny; N[o + 2] = nf * sz + c * rz; P[o] = hand.x + (x - 0.25) * sx + N[o] * w; P[o + 1] = hand.y + y - 0.25 * Math.sin(lift) + N[o + 1] * w; P[o + 2] = hand.z + (x - 0.25) * sz + N[o + 2] * w; } if (i === NR) tip.set(hand.x + (x - 0.25) * sx, hand.y + y - 0.25 * Math.sin(lift), hand.z + (x - 0.25) * sz); x += dx * LEN / NR; y += dy * LEN / NR; ang -= bend * (0.02 + 0.24 * t * t); }
    G.attributes.position.needsUpdate = G.attributes.normal.needsUpdate = true; rod.reel.position.set(hand.x + sx * 0.06, hand.y - 0.045, hand.z + sz * 0.06); rod.reel.rotation.set(0, p.rotY, 0); if (st === 'fight' && F.pull) rod.reel.rotateX(F.t * 14);
    // the float and the line to it
    const w = ctx.simTime || 0; if (st === 'cast') { const k = clamp((cast - 0.6) / 0.4, 0, 1); float.position.set(tip.x + (F.x - tip.x) * k, tip.y + (F.y - tip.y) * k + Math.sin(k * Math.PI) * 2.2, tip.z + (F.z - tip.z) * k); } else if (st === 'show') { float.position.set(tip.x, tip.y - 0.35, tip.z); } else float.position.set(F.x, F.y + 0.012 * Math.sin(w * 2.1) + 0.01 * Math.sin(w * 3.7 + 1) - F.dip, F.z);
    if (st === 'wait' || st === 'bite') float.rotation.set(0.16 * Math.sin(w * 1.7) + F.dip * 3, 0, 0.12 * Math.sin(w * 1.3)); const E = prize ? b.set(tip.x, tip.y - 0.75, tip.z) : float.position, A = line.geometry.attributes.position, sag = st === 'fight' ? 0.5 * (1 - tense) : st === 'show' ? 0 : 0.9; for (let i = 0; i < 20; i++) { const t = i / 19; A.setXYZ(i, tip.x + (E.x - tip.x) * t, Math.max(F.y + 0.01 - 0.2 * F.dip - (prize ? 9 : 0), tip.y + (E.y - tip.y) * t - sag * 4 * t * (1 - t) * 0.5), tip.z + (E.z - tip.z) * t); } A.needsUpdate = true;
    if (prize) { const L = F.fish.inch * 0.0254; prize.position.set(tip.x, tip.y - 0.75 - L * 0.46, tip.z); const k = Math.exp(-F.t * 0.7); prize.rotation.set(-Math.PI / 2 + 0.05 * Math.sin(F.t * 3), p.rotY + Math.PI / 2 + 0.5 * Math.sin(F.t * 1.6) + 0.35 * k * Math.sin(F.t * 21), 0, 'YXZ'); }
  }
  function update(dt) {
    if (!F.on) { if ((look -= dt) > 0) return; look = 0.3; const p = ctx.player; spot = p.inCar || p.dead || p.inPlane || H.busy() ? null : find(); if (spot) { it.x = p.pos.x; it.z = p.pos.z; } return; }
    const p = ctx.player; F.t += dt; if (p.dead || p.inCar || H.busy(true)) { stop(); return; } if (Math.hypot(p.pos.x - F.px, p.pos.z - F.pz) > 1.6) { stop('You walk off and the line comes in.'); return; }
    if (F.state === 'cast' && F.t > 0.75) { drop(F.x, F.z, 0.3, 1.6); clip('drip', 0.9); wait(); }
    else if (F.state === 'wait') { const n = F.t > F.nib && Math.sin(F.t * 9) > 0.7; F.dip += ((n ? 0.05 : 0) - F.dip) * Math.min(1, dt * 14); if (n && !F.was) drop(F.x, F.z, 0.12, 0.5); F.was = n; H.bar(0, { plain: true, title: '', hint: F.t > F.nib ? 'Something is looking at it. Wait until it goes under.' : 'Watch the float. <kbd>E</kbd> to reel in.' }); if (F.t > F.bite) { F.state = 'bite'; F.t = 0; clip('drip', 1, 0.7); drop(F.x, F.z, 0.25, 1.5); } }
    else if (F.state === 'bite') { F.dip = 0.12 + 0.03 * Math.sin(F.t * 20); H.bar(1 - F.t / 1.25, { title: 'Bite!', hint: '<kbd>E</kbd> now', hot: true }); if (F.t > 1.25) { ctx.notify('It took the bait and left.', '', 2400); wait(); } }
    else if (F.state === 'fight') {
      const f = F.fish, big = f.f[5] * (0.55 + 0.75 * f.k); F.pull = ctx.keys.has('KeyE'); if ((F.next -= dt) <= 0) { F.run = F.run > 0 ? 0 : 1; F.next = F.run ? rand(0.7, 1.5) * (0.6 + 0.6 * F.might) : rand(1.1, 2.6); if (F.run) { clip('splash', 0.3, 1.2); drop(F.x, F.z, 0.3, 2); } }
      const run = F.run * (0.35 + 0.65 * F.might) * big; tense = clamp(tense + (F.pull ? 0.24 + run * 1.05 : -0.62 + run * 0.62) * dt, 0, 1.02); F.left += (F.pull ? -(2.1 - 1.3 * run) : run * 2.4) * dt; F.left = Math.min(F.left, F.D + 9); F.might = Math.max(0, F.might - dt * (F.pull ? 0.085 : 0.04)); if (F.pull && Math.floor(F.t * 9) !== F.tk) { F.tk = Math.floor(F.t * 9); click(); }
      const dx = F.x - p.pos.x, dz = F.z - p.pos.z, L = Math.hypot(dx, dz) || 1, near = Math.max(1.3, F.left), sw = Math.sin(F.t * 0.9 + f.lb) * 0.9 * dt * (0.3 + run); F.x = p.pos.x + dx / L * near - dz / L * sw; F.z = p.pos.z + dz / L * near + dx / L * sw; F.dip = 0.1; if (R() < dt * (1 + 5 * run)) drop(F.x, F.z, 0.25, 1.2);
      F.tight = tense >= 1 ? F.tight + dt : 0; F.slack = tense <= 0.02 ? F.slack + dt : 0; H.bar(tense, { from: 0.22, to: 0.8, title: `${Math.max(0, F.left - 1.3).toFixed(0)} m`, hint: F.run ? 'It runs: let go!' : 'Hold <kbd>E</kbd> to reel', hot: tense > 0.8 });
      if (F.tight > 0.22) { clip('snap', 0.5); stop('The line snapped. That one was heavy.'); return; } if (F.slack > 1.9) { stop('Too slack: it shook the hook.'); return; } if (F.left <= 1.35) land();
    } else if (F.state === 'show' && F.t > 4.6) { again(); return; }
    if (F.on) pose(dt);
  }
  return { update, stop, press, F, get on() { return F.on; }, model, find };
}
