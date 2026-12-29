// The bodies of the people who live in the houses (life.js says who, where and what they do): the game's own townspeople, clock and Sheriff.
import { ctx } from '../../ctx.js'; import { HUMANS } from '../../humans.js'; import { witness, crime } from '../../police.js'; import { addInteract } from '../../interact.js'; import { isUnlocked } from '../../story/unlocks.js'; import { homeFind } from '../../story/crimes.js';
export function homePeople() {
  return {
    on: () => !!ctx.Ped && !ctx.online && ctx.running && HUMANS.ready,
    when: () => { const c = ctx.clock; return { hour: ctx.hour ?? 12, day: c && c.date ? c.doy : 0, weekday: c && c.date ? c.weekday : 3, dark: (ctx.nightAmount ?? 0) > 0.35 }; },
    // k: which of the crowd's bodies; the same person every time once they're all in
    make(x, z, k) { const L = HUMANS.pools.civ; if (!L.length) return null; const p = new ctx.Ped(x, z, { look: { kind: 'civ', avatar: L[k % L.length] } }); if (!p.rig.human) { p.remove(); return null; } return p; },
    say: (p, line, kind) => { p.sayCd = 3; ctx.say(p, line, kind); },
    // they get their phone out: a stranger in the house
    call: (p, x, z) => { if (p.callT > 0 || p.reported) return; witness(p, 'burglary', 1, x, z); },
    armed: () => !!(ctx.player && ctx.player.weapon > 0), wanted: () => !!(ctx.police && ctx.police.wanted > 0),
  };
}
// ...and their locks (locks.js): the hold-E bar of the street crimes, the Sheriff, your hands at the door. Online too, where nobody is home.
export function homeLocks() {
  const P = () => ctx.player;
  return {
    addInteract, on: () => ctx.running && !!ctx.holdE && !P().dead && !P().inCar, day: () => (ctx.clock && ctx.clock.date) || 'd', quick: () => isUnlocked('ability:lockpick'),
    when: () => { const c = ctx.clock; return { hour: ctx.hour ?? 12, day: c && c.date ? c.doy : 0, weekday: c && c.date ? c.weekday : 3, dark: (ctx.nightAmount ?? 0) > 0.35 }; },
    hold: q => ctx.holdE({ ...q, online: true }), crime: (x, z) => crime('burglary', x, z, 1),
    // down at the lock: a step to where you work from, your face to the door, both hands on it (index.html draws player.task)
    pose(t) { const p = P(); if (!t) { p.task = null; return; } const k = 1 - Math.exp(-(t.dt || 0.016) * 9); p.pos.x += (t.x - p.pos.x) * k; p.pos.z += (t.z - p.pos.z) * k; p.rotY += Math.atan2(Math.sin(t.rot - p.rotY), Math.cos(t.rot - p.rotY)) * k; p.task = { mode: t.mode, hands: t.hands, grip: t.grip, low: t.low, at: { x: t.lock[0], y: t.lock[1], z: t.lock[2] }, k: t.k }; },
    entered: R => { if (!ctx.online) ctx.notify('<b>You\'re in.</b> Go through the drawers. Quietly.', '', 3600); },
  };
}
// something taken from a house: now and then it's worth carrying to the fence
export const homeFound = R => homeFind('H' + R.seed);
