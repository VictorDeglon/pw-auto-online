// Trail rides at Lake Poway: two bikes on a rack by the marina, a clock, and pairs of flags along the trail. The shore run goes along the south shore; the loop goes all the
// way round the lake, over the dam's end and back. Your best time of each is kept (save.rides), and a medal pays once.
//   createTrailRide(H) -> { update(dt), stop() }
import { ctx } from '../ctx.js';
import { addInteract } from '../interact.js';
import { TRACED } from '../world/towns/north/traced.js';
const hyp = Math.hypot, join = names => { const P = []; for (const n of names) { let L = []; const q = TRACED[n]; for (let i = 0; i < q.length; i += 2) L.push([q[i], q[i + 1]]); if (P.length) { const e = P[P.length - 1], d = p => hyp(p[0] - e[0], p[1] - e[1]); if (d(L[L.length - 1]) < d(L[0])) L.reverse(); } for (const p of L) if (!P.length || hyp(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 1) P.push(p); } return P; };
export const RIDES = [ // name, trails end to end, metres to ride (null: all), pace for gold / silver / bronze (m/s), prize
  { id: 'shore', name: 'The shore run', trails: ['shoreW', 'shoreS'], len: 1300, pace: [10, 8, 6], pay: [120, 70, 40] },
  { id: 'loop', name: 'The lake loop', trails: ['shoreW', 'shoreS', 'shoreE', 'shoreN'], len: null, pace: [9.4, 7.6, 5.6], pay: [320, 190, 100] },
];
const MEDAL = ['Gold', 'Silver', 'Bronze'], RACK = [2003.5, -5150.5], clockOf = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export function course(D) { // gates every 70 m or so: [x, z, the way on, metres from the start]
  const P = join(D.trails), out = []; let s = 0, next = 0, total = 0; for (let i = 1; i < P.length; i++) total += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const L = Math.min(D.len || 1e9, total - 6), n = Math.max(3, Math.round(L / 70)), step = L / n; next = step;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = hyp(b[0] - a[0], b[1] - a[1]); while (next <= s + l + 1e-6 && out.length < n) { const t = (next - s) / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1]), next]); next += step; } s += l; }
  return { gates: out, len: L, start: P[0], rot: Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]) };
}
export function createTrailRide(H) {
  const { THREE } = ctx, C = new Map(); let rack = null, items = [], ride = null, T = 0; const best = () => (ctx.save.rides ||= {}), of = D => { let c = C.get(D.id); if (!c) C.set(D.id, c = course(D)); return c; };
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  function sign(text, sub) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 0.04), mat(0xffffff, { map: ctx.canvasTex(512, 224, (g, w, h) => { g.fillStyle = '#5a4029'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${i % 2 ? '30,18,8' : '140,104,66'},.12)`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 3); } g.fillStyle = '#efe3c4'; g.textAlign = 'center'; g.font = '700 62px Georgia, serif'; g.fillText(text, w / 2, 96); g.font = '600 38px Georgia, serif'; g.fillText(sub, w / 2, 164); }) })); m.castShadow = true; return m; }
  function build() { // the rack: a rail on two posts, bikes leaning on it, the two rides' names over it
    const [x, z] = RACK, y = ctx.heightAt(x, z), c = of(RIDES[0]), g = new THREE.Group(), wood = mat(0x7a6248), rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.6, 8).rotateZ(Math.PI / 2).translate(0, 0.85, 0), wood); g.add(rail); for (const s of [-1.7, 0, 1.7]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, s ? 2.15 : 1.1, 8).translate(s, s ? 0.95 : 0.4, 0), wood));
    RIDES.forEach((D, i) => { const S = sign(D.name, `${(of(D).len / 1609).toFixed(1)} miles`); S.position.set(i ? 0.9 : -0.9, 1.72, 0.05); g.add(S); }); g.traverse(m => { m.castShadow = true; m.receiveShadow = true; }); g.position.set(x, y, z); g.rotation.y = c.rot + Math.PI; ctx.scene.add(g); const ry = g.rotation.y, at = (r, f) => [x + Math.cos(ry) * r + Math.sin(ry) * f, z - Math.sin(ry) * r + Math.cos(ry) * f], bikes = [];
    for (let i = 0; i < 3; i++) { const [bx, bz] = at(-1.2 + i * 1.2, -0.75), v = new ctx.Vehicle('bike', bx, bz, ry + 0.06 * (i - 1)); Object.assign(v, { parked: true, mode: 'free', keep: true, rack: true }); ctx.settleCar(v); bikes.push(v); }
    RIDES.forEach((D, i) => { const [ix, iz] = at(i ? 0.95 : -0.95, 0.9); items.push(addInteract({ x: ix, z: iz, r: 1.5, when: () => !ride && !ctx.player.inCar && !H.busy(), label: () => { const b = best()[D.id]; return `<b>${D.name}</b>, ${(of(D).len / 1609).toFixed(1)} miles by bike${b ? ` · best ${clockOf(b)}` : ''}`; }, onUse: () => start(D) })); }); rack = { g, bikes };
  }
  function unbuild() { for (const i of items) H.drop(i); items = []; ctx.scene.remove(rack.g); for (const v of rack.bikes) if (!v.removed && v !== ctx.player.inCar) v.remove(); rack = null; }
  // the flags: two at every gate, the next pair in ember, the ones behind you gone
  function flags(c) {
    const cloth = new THREE.PlaneGeometry(0.42, 0.26, 4, 1).translate(0.23, 1.32, 0), pole = new THREE.CylinderGeometry(0.012, 0.016, 1.55, 6).translate(0, 0.7, 0), n = c.gates.length * 2, A = new THREE.InstancedMesh(cloth, mat(0xffffff, { side: THREE.DoubleSide }), n), B = new THREE.InstancedMesh(pole, mat(0xd8d4c8), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    c.gates.forEach(([x, z, rot], i) => { for (const s of [-1, 1]) { const k = i * 2 + (s > 0 ? 1 : 0), fx = x + Math.cos(rot) * 1.7 * s, fz = z - Math.sin(rot) * 1.7 * s; p.set(fx, ctx.heightAt(fx, fz), fz); M.compose(p, q.setFromAxisAngle(up, rot + (s > 0 ? 0 : Math.PI)), one); A.setMatrixAt(k, M); B.setMatrixAt(k, M); A.setColorAt(k, col.set(i === c.gates.length - 1 ? 0xf2efe6 : 0x2f6d9c)); } });
    for (const m of [A, B]) { m.castShadow = true; m.frustumCulled = false; ctx.scene.add(m); } return { A, B, col, mark(i) { for (const k of [i * 2, i * 2 + 1]) if (k < n) A.setColorAt(k, col.set(0xe8902a)); if (i) for (const k of [i * 2 - 2, i * 2 - 1]) A.setColorAt(k, col.set(0x4e8a4c)); A.instanceColor.needsUpdate = true; }, drop() { for (const m of [A, B]) { ctx.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } } };
  }
  function start(D) {
    const c = of(D), [x, z] = c.start, v = new ctx.Vehicle('bike', x, z, c.rot); Object.assign(v, { parked: false, mode: 'free', keep: true }); ctx.settleCar(v); const P = ctx.player.pos; P.x = x + 0.8 * Math.cos(c.rot); P.z = z - 0.8 * Math.sin(c.rot); P.y = ctx.heightAt(P.x, P.z); ctx.player.rotY = c.rot; ctx.cam.yaw = c.rot + Math.PI; ctx.toggleCar(); if (ctx.player.inCar !== v) { v.remove(); ctx.notify('The bike is stuck in the rack. Try again.', '', 2500); return; }
    ride = { D, c, v, i: 0, t: -3, off: 0, n: 4, F: flags(c), line: c.gates.length }; ride.F.mark(0); ctx.big(D.name.toUpperCase(), 'Between the flags. Mind the walkers', 'pass', 2.6);
  }
  function stop(why) { if (!ride) return; const r = ride; ride = null; r.F.drop(); H.bar(null); r.v.keep = false; r.v.parked = ctx.player.inCar !== r.v; ctx.clearWaypoint(); if (why) ctx.notify(why, '', 3000); }
  function finish() {
    const { D, c, t } = ride, was = best()[D.id], rec = !was || t < was, m = D.pace.findIndex(p => t <= c.len / p), had = (best()[D.id + 'M'] ?? 9); if (rec) best()[D.id] = Math.round(t * 10) / 10; let pay = 0; if (m >= 0 && m < had) { pay = D.pay[m] - (had < 9 ? D.pay[had] : 0); best()[D.id + 'M'] = m; }
    ctx.big(m >= 0 ? `${MEDAL[m].toUpperCase()}` : 'HOME', `${clockOf(t)}${rec ? was ? ` · ${clockOf(was - t)} faster than before` : '' : ` · best ${clockOf(was)}`}${pay ? ` · +$${pay}` : ''}`, 'pass', 4); H.pay(pay, 2, 'ride'); stop(); if (m !== 0) { const k = m < 0 ? 2 : m - 1; ctx.notify(`${MEDAL[k]} takes ${clockOf(c.len / D.pace[k])}.`, '', 4000); }
  }
  function update(dt) {
    const f = ctx.focusPos(); if ((T -= dt) <= 0) { T = 0.6; const d = hyp(f.x - RACK[0], f.z - RACK[1]); if (!rack && d < 170 && !H.away()) build(); else if (rack && d > 230) unbuild(); } if (!ride) return;
    const r = ride, v = r.v, g = r.c.gates[r.i]; if (r.t < 0) { v.vel.set(0, 0); v.speed = 0; const n = Math.ceil(-r.t); if (n !== r.n && n > 0) { r.n = n; ctx.tone(520, 0.12, 'square', 0.05); } H.bar(0, { plain: true, title: String(Math.max(1, n)), hint: 'Wait for it' }); r.t += dt; if (r.t >= 0) { r.t = 0; ctx.tone(1040, 0.35, 'square', 0.06); ctx.big('GO', '', 'pass', 0.8); } return; }
    r.t += dt; r.off = ctx.player.inCar === v ? 0 : r.off + dt; const d = hyp(g[0] - f.x, g[1] - f.z); if (ctx.player.dead || r.off > 25 || d > 190 || v.dead || v.removed) { stop(r.off > 25 ? 'You left the bike. Ride over.' : 'Off the trail. Ride over.'); return; }
    const al = (f.x - g[0]) * Math.sin(g[2]) + (f.z - g[1]) * Math.cos(g[2]); if (d < 3.4 || d < 9 && al > 0) { r.i++; ctx.tone(700 + 40 * (r.i % 5), 0.09, 'triangle', 0.08); if (r.i >= r.c.gates.length) { finish(); return; } r.F.mark(r.i); const q = r.c.gates[Math.min(r.c.gates.length - 1, r.i + 1)]; ctx.setWaypoint && r.i % 4 === 1 && (ride.mark = q); }
    H.bar(r.i / r.c.gates.length, { title: clockOf(r.t), hint: r.off > 0 ? `Back on the bike: ${Math.ceil(25 - r.off)}` : `${Math.max(0, (r.c.len - (g[3] - d)) / 1609).toFixed(1)} miles to go${best()[r.D.id] ? ` · best ${clockOf(best()[r.D.id])}` : ''}` });
  }
  return { update, stop, start, get on() { return !!ride; }, get ride() { return ride; }, marks: () => ride ? [{ x: ride.c.gates[ride.i][0], z: ride.c.gates[ride.i][1] }] : [], home: () => rack ? [] : [{ x: RACK[0], z: RACK[1] }] };
}
