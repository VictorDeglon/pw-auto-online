// Somebody behind the till (the bench, the desk) of every room that's open (interiors.js), while the place is: they look up when you come in, say something now and
// then, put their hands up when you point a gun or go for the till, and call the Sheriff if you keep at it. The gun shops' own clerk
// (src/guns/shopkeep.js) with other words. Made when the room behind the door is, gone with it.
//   const STAFF = createStaff({ scene, open() -> the open rooms, within(R, x, z), here(R) -> is it staffed now, robbing() -> are you at the till with bad intent, figure(trade) -> a rig or null, drop(rig), clerk: createClerk's own })
//   STAFF.update(dt, q)   q as createClerk's      STAFF.refuses(R): they won't serve you just now
import { createClerk } from '../guns/shopkeep.js';
const FOOD = /pizza|burger|mexican|wings|sandwich|sweets|asian|indian|cafe/, DESK = /clinic|lobby|counter|office|bank|classroom/, OFF = 30; // OFF: createClerk wants the way in at 0 and the counter further back; here the room says who's inside
const LINES = {
  hello: { shop: ['Hi there. Shout if you need a hand.', 'Morning. Everything\'s where you\'d think.', 'Hey, come on in. It\'s cooler in here.', 'Hi. New stock on the left.'], food: ['Hi! For here or to go?', 'Hey. It\'s all fresh today.', 'Welcome in. Sit anywhere you like.', 'What can I get you?'], desk: ['Good morning. Do you have an appointment?', 'Hello. I\'ll be right with you.', 'Hi. You can sign in right here.', 'Good to see you. How can I help?'] },
  again: ['Back again? Good.', 'Hey, you again.', 'The usual?', 'I thought I knew that car.'], late: ['We\'re open late tonight.', 'Long night?'], dirty: ['Could you put that away in here?', 'Not in here with that, please.'], held: ['Put that away in here, please.', 'You can\'t have that out in here.', 'Hey. Leave that in the car next time.'],
  up: ['Whoa! Okay! Okay!', 'Please don\'t. Take what you want.', 'Easy! Nobody has to get hurt!'], call: ['I\'m calling the Sheriff!', 'I pressed the button. They\'re coming.'], shot: ['Get down! Somebody call 911!', 'Stop! Please stop!'], calm: ['Okay. Okay. Just go.', 'Don\'t ever do that again.'], no: ['No. Leave, please.', 'I\'m not serving you.', 'You need to go.'], hot: ['There are deputies all over the street.', 'Is that siren for you?'], bye: ['Bye now.', 'Take care out there.', 'Have a good one.'],
  idle: ['Hot out there, isn\'t it?', 'They say rain on Sunday. They always say that.', 'Traffic on Poway Road was something today.', 'Take your time.', 'My back is killing me.', 'You from around here?'],
};
// where they stand behind the till q of a room, in room space: the nearest clear bit of floor to half a metre behind it -> { x, z, u (along the counter), v (behind it), free (to the nearest thing), lo, hi: how far they can step either way }; its a is the other way round from q's: a room's turn sends z to (-sin, cos) (roommat.js)
export function standAt(R, q) {
  if (q.min && q.a === undefined) { let b = null; for (const a of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) { const w = standAt(R, { ...q, a }); if (w && (!b || w.k > b.k + 0.2)) b = w; } return b; } // (no till: whichever side of it has room)
  const a = -q.a, s = Math.sin(a), c = Math.cos(a), at = (u, v) => [q.x + c * u + s * v, q.z - s * u + c * v], free = (x, z) => { let d = Math.min(x, R.W - x, z, R.D - z); for (const [a, b, e, f] of R.solids) { const dx = Math.max(a - x, 0, x - b), dz = Math.max(e - z, 0, z - f); d = Math.min(d, Math.hypot(dx, dz) || -Math.min(x - a, b - x, z - e, f - z)); } return d; };
  let best = null; const v0 = q.min || 0.45; for (let v = v0; v < 1.75; v += 0.05) for (let u = -1.2; u < 1.25; u += 0.1) { const [x, z] = at(u, v), f = free(x, z), k = Math.min(f, 0.27) * 12 - Math.abs(v - v0 - 0.15) - Math.abs(u) * 0.8; if (!best || k > best.k + 1e-6) best = { x, z, u, v, a, free: f, k }; }
  if (best.free < 0.12) return null; best.lo = best.hi = best.u; for (const d of [-0.1, 0.1]) for (let u = best.u + d; Math.abs(u) < 0.75 && free(...at(u, best.v)) > 0.2; u += d) if (d < 0) best.lo = u; else best.hi = u; return best;
}
// what they stand at: the till, or in a place without one the bench, the front of the class, or the middle of the room (where errands.js puts what there is to do); nobody in a church or a shed
export const postOf = (R, trade) => R.tills[0] || (R.spots || []).filter(q => /^(teach|work)$/.test(q.what)).map(q => ({ x: q.x, z: q.z, min: 0.9 }))[0] || (/^(office|asian|indian|studio|market)$/.test(trade) ? { x: R.W / 2, z: Math.min(R.D * 0.6, R.D - 1.2), min: 0.9 } : null);
export function createStaff({ scene, open, within, here, robbing = () => false, figure, drop, clerk }) {
  const C = createClerk({ ...clerk, lines: LINES }), on = new Map(); let t = 0;
  const shopOf = R => { const q = postOf(R.room, R.trade), w = q && standAt(R.room, q); if (!w) return null; const by = Math.abs(w.u) > 0.55, a = by ? Math.atan2(w.x - q.x, w.z - q.z) : w.a, v = by ? Math.hypot(w.x - q.x, w.z - q.z) : w.v, u = by ? 0 : w.u, p = R.P(q.x, q.z, 0), b = R.P(q.x + Math.sin(a), q.z + Math.cos(a), 0), e = R.P(q.x + Math.cos(a), q.z - Math.sin(a), 0), vx = b[0] - p[0], vz = b[2] - p[2], rot = Math.atan2(vx, vz), c = Math.cos(rot), s = Math.sin(rot), m = (e[0] - p[0]) * c - (e[2] - p[2]) * s < 0 ? -1 : 1, lo = by ? 0 : w.lo * m, hi = by ? 0 : w.hi * m; // (m: rooms are left-handed) v: from the customer to whoever stands behind it
    return { y: R.fy, rot, c, s, style: FOOD.test(R.trade) ? 'food' : DESK.test(R.trade) ? 'desk' : 'shop', half: 1e3, deep: 1e3, desk: OFF - 0.35, deskV: OFF + v, deskU: u * m, deskLo: Math.min(lo, hi), deskHi: Math.max(lo, hi),
      local: (x, z) => { const dx = x - p[0], dz = z - p[2]; return [dx * c - dz * s, within(R, x, z) ? dx * s + dz * c + OFF : -1]; }, world: (u, v) => [p[0] + u * c + (v - OFF) * s, p[2] - u * s + (v - OFF) * c] }; };
  const leave = (R, D) => { D.removed = true; scene.remove(D.rig.g); drop(D.rig); on.delete(R); };
  return {
    update(dt, q) {
      if ((t -= dt) <= 0) { t = 0.5; const L = open(); for (const [R, D] of on) if (!L.includes(R)) D ? leave(R, D) : on.delete(R);
        for (const R of L) { if (!R.room || !R.room.tills) continue; const want = here(R), D = on.get(R); if (D === null) continue; if (D && !want && !within(R, q.pos.x, q.pos.z)) leave(R, D); // (they go home at closing time, not before your eyes)
          else if (!D && want) { const S = shopOf(R); if (!S) { on.set(R, null); continue; } const rig = figure(R.trade); if (!rig) continue; const n = { rig, shop: S, name: R.store ? R.store.name : '', voice: 0.8 + Math.random() * 0.6, get pos() { return rig.g.position; } }, [x, z] = S.world(S.deskU, S.deskV); rig.g.position.set(x, R.fy, z); rig.g.rotation.y = S.rot + Math.PI; scene.add(rig.g); on.set(R, n); } } }
      for (const [R, D] of on) if (D) { const rob = robbing() && within(R, q.pos.x, q.pos.z); C.update(D, dt, rob ? { ...q, up: true, gun: q.gun || 'hand' } : q); }
    },
    refuses: R => { const D = on.get(R); return !!(D && D.clerk && D.clerk.no > 0); }, get on() { return on; },
  };
}
