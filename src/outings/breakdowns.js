// Someone stuck at the side of the road: hazard lights, a warning triangle, the driver waiting by the car. Help and they drive on; pass by and they manage somehow.
//   flat      change the wheel: five nuts, E when the needle is in the green
//   battery   bring your car nose to nose, then hold E on the leads until it turns over
//   fuel      fetch a can from the nearest gas station and pour it in
// Where and when come from the clock (nine minutes to a turn, a chance in every kilometre and a half), so everybody online finds the same car in the same place; each of you can help.
import { ctx } from '../ctx.js';
import { addInteract } from '../interact.js';
import { rng } from '../games/kit.js';
const TURN = 9 * 60e3, CELL = 1500, NEAR = 230, GONE = 330, hyp = Math.hypot, KINDS = ['flat', 'flat', 'battery', 'fuel'];
const SAY = {
  flat: ['Flat tire. And I never once learned how to do this.', 'Picked up a nail somewhere on this road.', 'The spare is good. I just can\'t get the nuts tight.'],
  battery: ['It just clicks. Got jumper cables, no car to jump it from.', 'Left the lights on at the overlook. Dead as a rock.'],
  fuel: ['The needle has said empty since Tuesday. Turns out it meant it.', 'I thought I could make it down the hill.'],
};
const THANKS = ['You are a lifesaver. Here.', 'Nobody stops anymore. Thank you.', 'I owe you one. No, really, take it.'], LATE = ['Triple A says two hours.', 'Cars just keep going by.', 'Any second now, right?'];
export function createBreakdowns(H) {
  const { THREE } = ctx, live = new Map(), done = new Set(), o = { x: 0, z: 0, tx: 0, tz: 0 }; let T = 0, act = null, tri = null;
  // who is stuck in this cell, this turn: null or the place, the car and the trouble
  function plan(cx, cz, turn) {
    const R = rng(((cx * 73856093) ^ (cz * 19349663) ^ (turn * 83492791)) >>> 0 || 1); R(); if (R() > 0.42) return null;
    const x = (cx + R()) * CELL, z = (cz + R()) * CELL, kind = KINDS[R() * KINDS.length | 0], a = R(), side = R() < 0.5 ? 1 : -1, type = ['sedan', 'suv', 'pickup', 'sedan'][R() * 4 | 0], tint = ctx.CAR_TINTS[R() * ctx.CAR_TINTS.length | 0], who = R() * 1e6 | 0;
    const q = ctx.nearestEdge(x, z, 420, e => e.t >= 2 && e.t <= 4 && e.len > 70 && !e.inI && e.w >= 7); if (!q) return null; const e = ctx.edges[q.e], sd = e.ow ? 1 : side; ctx.edgePos(e, 24 + a * (e.len - 48), o);
    const off = (e.w / 2 - 0.85) * sd; return { key: `${cx},${cz},${turn}`, kind, type, tint, who, x: o.x - o.tz * off, z: o.z + o.tx * off, dx: o.tx * sd, dz: o.tz * sd, rx: -o.tz * sd, rz: o.tx * sd };
  }
  function triangle() { // the warning triangle: a red frame on a foot, as it stands behind a car that can't move
    if (!tri) { const s = new THREE.Shape(), p = (r, h) => [[-r, 0], [r, 0], [0, h]]; const a = p(0.25, 0.43); s.moveTo(...a[0]); s.lineTo(...a[1]); s.lineTo(...a[2]); s.closePath(); const h = new THREE.Path(); h.moveTo(-0.155, 0.055); h.lineTo(0, 0.325); h.lineTo(0.155, 0.055); h.closePath(); s.holes.push(h);
      tri = { g: new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0.05, 0), f: new THREE.BoxGeometry(0.44, 0.02, 0.12).translate(0, 0.03, 0), m: new THREE.MeshStandardMaterial({ color: 0xc8241a, emissive: 0x7a0d06, emissiveIntensity: 0.7, roughness: 0.35 }), k: new THREE.MeshStandardMaterial({ color: 0x33363a, roughness: 0.8 }) }; }
    const g = new THREE.Group(); g.add(new THREE.Mesh(tri.g, tri.m), new THREE.Mesh(tri.f, tri.k)); g.traverse(m => { m.castShadow = true; }); return g;
  }
  let wheelG = null; const spare = () => { if (!wheelG) wheelG = { t: new THREE.TorusGeometry(0.25, 0.085, 10, 22), h: new THREE.CylinderGeometry(0.18, 0.18, 0.1, 16).rotateX(Math.PI / 2), a: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 }), b: new THREE.MeshStandardMaterial({ color: 0x8e9297, metalness: 0.7, roughness: 0.4 }) }; const g = new THREE.Group(); g.add(new THREE.Mesh(wheelG.t, wheelG.a), new THREE.Mesh(wheelG.h, wheelG.b)); g.traverse(m => { m.castShadow = true; }); return g; };
  function set(P) {
    for (const v of ctx.vehicles.slice()) if (v.parked && !v.mine && !v.ownedId && v !== ctx.player.inCar && hyp(v.pos.x - P.x, v.pos.z - P.z) < 8) v.remove(); // (the curb's own parked cars make room)
    const v = new ctx.Vehicle(P.type, P.x, P.z, Math.atan2(P.dx, P.dz), P.tint); Object.assign(v, { parked: true, mode: 'free', keep: true, stuckHere: true }); ctx.settleCar(v);
    const at = (f, r) => [P.x + P.dx * f + P.rx * r, P.z + P.dz * f + P.rz * r], fr = P.kind === 'flat' ? -1.2 : (v.spec.L || 4.5) / 2 + 0.5, [px, pz] = at(fr, P.kind === 'flat' ? 1.75 : 1.2), p = new ctx.Ped(px, pz, {}); Object.assign(p, { keep: true, state: 'ai', agent: null, personality: 'normal', money: 20, reported: true, ai: idle }); p.rotY = Math.atan2(-P.rx, -P.rz);
    const props = []; { const [x, z] = at(-(v.spec.L / 2 + 14), -0.3), g = triangle(); g.position.set(x, ctx.heightAt(x, z), z); g.rotation.y = Math.atan2(-P.dx, -P.dz); props.push(g); } if (P.kind === 'flat') { const [x, z] = at(-v.spec.L * 0.31, 1.62), g = spare(); g.position.set(x, ctx.heightAt(x, z) + 0.3, z); g.rotation.set(-0.25, Math.atan2(P.rx, P.rz), 0, 'YXZ'); props.push(g); } for (const g of props) ctx.scene.add(g);
    const B = { P, v, p, props, said: 0, t: 0, step: 0, idleT: 8 + Math.random() * 10 }, [ix, iz] = P.kind === 'flat' ? at(-v.spec.L * 0.31, 1.3) : at(v.spec.L / 2 + 0.4, 0.4);
    B.it = addInteract({ x: ix, z: iz, r: P.kind === 'flat' ? 2.6 : 3.2, when: () => !act && !B.done && !ctx.player.inCar && !H.busy() && !v.removed && label(B) !== null, label: () => label(B), onUse: () => use(B) }); live.set(P.key, B); return B;
  }
  const helper = B => { const nx = B.v.pos.x + B.v.fx * (B.v.spec.L / 2 + 1.6), nz = B.v.pos.z + B.v.fz * (B.v.spec.L / 2 + 1.6); return ctx.vehicles.find(c => c !== B.v && !c.dead && !(c.m && c.m.two) && (c.mine || c.ownedId || c === B.last) && hyp(c.pos.x - nx, c.pos.z - nz) < 6.5 && c.vel.length() < 1); };
  function label(B) {
    const k = B.P.kind; if (k === 'flat') return '<b>Flat tire</b>: change the wheel'; if (k === 'battery') return helper(B) ? '<b>Dead battery</b>: hook up the cables' : '<b>Dead battery</b>: park your car nose to nose';
    return B.step === 0 ? '<b>Out of gas</b>: offer to fetch some' : B.step === 2 ? 'Pour it in' : null;
  }
  function use(B) {
    const k = B.P.kind; if (k === 'flat') act = { B, k, n: 0, t: 0, miss: 0 }; else if (k === 'battery') { if (!helper(B)) { ctx.notify('Bring a car over and park it nose to nose with this one.', '', 3500); return; } act = { B, k, v: 0, t: 0 }; }
    else if (B.step === 0) { let s = null, bd = 1e9; for (const q of ctx.POIS) if (q.type === 'fuel') { const d = hyp(q.x - B.P.x, q.z - B.P.z); if (d < bd) { bd = d; s = q; } } if (!s) { finish(B); return; } B.step = 1; B.gas = s; const c = ctx.sidewalkNear(s.x, s.z) || s; ctx.setWaypoint(s.x, s.z); ctx.say(B.p, 'You would? There is a station down the road.'); ctx.notify(`Fetch a can of gas from <b>${s.name}</b>, ${bd > 1000 ? (bd / 1609).toFixed(1) + ' miles' : Math.round(bd) + ' m'} away.`, 'green', 6000);
      B.pump = addInteract({ x: s.x, z: s.z, r: 24, when: () => B.step === 1 && ctx.player.pos && (!ctx.player.inCar || ctx.player.inCar.vel.length() < 2), label: () => 'Fill the can · $6', onUse: () => { if (ctx.save.money < 6) { ctx.notify('Six dollars you don\'t have.', 'red', 2500); return; } ctx.save.money -= 6; B.step = 2; ctx.noise(0.8, 'lowpass', 500, 0.12); ctx.setWaypoint(B.P.x, B.P.z); ctx.notify('Full. Now back to the car.', 'green', 3500); } }); }
    else if (B.step === 2) act = { B, k: 'pour', v: 0, t: 0 };
  }
  function finish(B) {
    B.done = true; act = null; H.bar(null); done.add(B.P.key); if (B.pump) { H.drop(B.pump); B.pump = null; } if (B.P.kind === 'fuel') ctx.clearWaypoint();
    const far = B.P.kind === 'fuel' ? 90 : B.P.kind === 'battery' ? 55 : 45, pay = far + (B.P.who % 5) * 10; ctx.say(B.p, THANKS[B.P.who % THANKS.length]); H.pay(pay, 4, 'help'); ctx.big('BACK ON THE ROAD', `+$${pay} · one stranger fewer at the roadside`, 'pass', 3); B.offT = 2.6; ctx.tone(180, 0.5, 'sawtooth', 0.05, 90);
  }
  function drop(key) { const B = live.get(key); live.delete(key); H.drop(B.it); if (B.pump) H.drop(B.pump); for (const g of B.props) ctx.scene.remove(g); if (!B.p.removed && !B.off) B.p.remove(); if (!B.v.removed && B.v !== ctx.player.inCar && !B.off) B.v.remove(); else B.v.keep = false; if (act && act.B === B) { act = null; H.bar(null); } }
  function idle(p, dt) { if (p.state !== 'ai') return null; const f = ctx.focusPos(), d = hyp(f.x - p.pos.x, f.z - p.pos.z); if (d < 12) { let q = Math.atan2(f.x - p.pos.x, f.z - p.pos.z) - p.rotY; q = Math.atan2(Math.sin(q), Math.cos(q)); p.rotY += q * Math.min(1, dt * 4); } return { speed: 0, mode: d > 16 ? 'phone' : null }; }
  function press() { // E while at it
    if (!act || act.k !== 'flat') return; const n = Math.abs(needle(act.t)) , good = n < 0.17 + (act.miss > 3 ? 0.08 : 0); if (good) { act.n++; act.t += 0.25; ctx.noise(0.12, 'bandpass', 1500 + act.n * 160, 0.14); if (ctx.sfx2) ctx.sfx2.clip('metal', 0.25, 0, 0, 1.6); if (act.n >= 5) finish(act.B); } else { act.miss++; ctx.noise(0.08, 'bandpass', 420, 0.12); }
  }
  const needle = t => Math.sin(t * (2.6 + 0.35 * (act ? act.n : 0)));
  function update(dt) {
    const f = ctx.focusPos(), p = ctx.player; if (p.inCar) { for (const B of live.values()) if (B.P.kind === 'battery') B.last = p.inCar; }
    if ((T -= dt) <= 0) { T = 1; const turn = Math.floor(H.now() / TURN), cx = Math.floor(f.x / CELL), cz = Math.floor(f.z / CELL), want = new Map(); if (!H.away() && ctx.nearestEdge && ctx.edges) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${cx + a},${cz + b},${turn}`; if (done.has(k) || live.has(k)) continue; let P = plans.get(k); if (P === undefined) plans.set(k, P = plan(cx + a, cz + b, turn)); if (P && hyp(P.x - f.x, P.z - f.z) < NEAR && hyp(P.x - f.x, P.z - f.z) > 45) set(P); }
      if (plans.size > 60) for (const k of plans.keys()) if (!k.endsWith(',' + turn)) plans.delete(k);
      for (const [k, B] of live) { const d = hyp(B.P.x - f.x, B.P.z - f.z), busy = B.step > 0 && !B.done; if (d > GONE && !busy || B.v.removed && !B.off || B.v === p.inCar || (!k.endsWith(',' + turn) && d > 120 && !busy)) drop(k); } }
    for (const B of live.values()) {
      const d = hyp(B.P.x - f.x, B.P.z - f.z); B.t += dt; if (!B.done && d < 150 && B.v.m.lights) B.v.m.lights.update({ hazard: true, t: ctx.simTime || B.t, head: 0 });
      if (!B.done && !B.p.removed && B.p.state === 'ai' && d < 15 && !p.inCar) { if (!B.said) { B.said = 1; const L = SAY[B.P.kind]; ctx.say(B.p, L[B.P.who % L.length]); } else if ((B.idleT -= dt) < 0 && !act) { B.idleT = 14 + Math.random() * 14; ctx.say(B.p, LATE[Math.random() * LATE.length | 0]); } }
      if (B.done && !B.off && (B.offT -= dt) <= 0) { B.off = true; if (!B.p.removed) B.p.remove(); for (const g of B.props) ctx.scene.remove(g); if (!B.v.removed) Object.assign(B.v, { parked: false, driver: 'ai', keep: false, resume: 0.8, stuckHere: false }); }
    }
    if (!act) return; const B = act.B; act.t += dt; if (p.dead || p.inCar || H.busy(true) || hyp(p.pos.x - B.it.x, p.pos.z - B.it.z) > 4 || B.v.removed) { act = null; H.bar(null); return; }
    if (act.k === 'flat') H.bar(act.n / 5, { from: 0.5 - 0.085 - (act.miss > 3 ? 0.04 : 0), to: 0.5 + 0.085 + (act.miss > 3 ? 0.04 : 0), mark: 0.5 + needle(act.t) * 0.5, title: `Nut ${Math.min(5, act.n + 1)} of 5`, hint: '<kbd>E</kbd> when the needle is in the green' });
    else { const on = ctx.keys.has('KeyE'), pour = act.k === 'pour'; act.v = Math.max(0, act.v + (on ? dt / (pour ? 3.2 : 3.8) : -dt * 0.5)); H.bar(act.v, { title: pour ? 'A gallon of regular' : 'It turns over...', hint: `Hold <kbd>E</kbd>${pour ? ' to pour' : ' on the leads'}` }); if (on && Math.floor(act.t * (pour ? 5 : 9)) !== act.k2) { act.k2 = Math.floor(act.t * (pour ? 5 : 9)); if (pour) ctx.noise(0.16, 'lowpass', 520, 0.07); else ctx.tone(58 + 30 * act.v + 6 * Math.random(), 0.09, 'sawtooth', 0.05); } if (act.v >= 1) finish(B); }
  }
  const plans = new Map();
  return { update, press, plan, live, get on() { return !!act; }, stop() { act = null; H.bar(null); }, marks: () => [...live.values()].filter(B => !B.done).map(B => ({ x: B.P.x, z: B.P.z })), clear() { for (const k of [...live.keys()]) drop(k); } };
}
