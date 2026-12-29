// Who has locked up, and how you get in all the same. A front door is locked when nobody is up, and more often than not when somebody is; a garage always, unless it stands open or was forgotten. Neither opens by itself
// for you then: you stand at it and hold E. The front door's lock is picked at the knob, the garage's door is forced up from below; it takes a few seconds, half of them once you have learned to pick locks, and whoever is
// near sees you at it. From inside everything opens, and stays unlocked behind you. What you have opened stays open to you for the day. In whose house it is locked is your own game's business, as the doors are.
//   const L = createLocks({ on(), when(), day(), quick(), hold(q), addInteract, crime(x, z), pose(task or null), broke(R, k), entered(R) }, { life, place, way, from, sound })    (the game's side of it: homeLocks in people.js)
//   L.held(R, 'front' | 'gate', inside) -> it stays shut (ask when it would open)     L.update(open, you, the house you're in or null)     L.at -> { R, k } the locked door you stand at     L.pick(R, k): open, at once
import { sceneOf } from './life.js';
const hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; }, num = s => { let h = 7; for (const c of String(s)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
export const NEED = { front: [4.5, 2], gate: [6, 3] }; // seconds: with a screwdriver, with picks and the knack
export function createLocks(o, { life, place, way, from, sound }) {
  const mine = new Map(); let cur = null, work = null, it = null; // mine: what you've opened, by house, and on which day
  const opened = R => { const m = mine.get(R.seed); return m && m.day === o.day() ? m : null; };
  // settled when the house is built: who's up at that hour decides
  function of(R) { if (R.locks) return R.locks; if (R.h.plan) return R.locks = { front: false, gate: false }; /* (a flat's stays open: the building's own doors aren't ours) */ const n = sceneOf(R.house, o.when()), d = num(o.day()), m = opened(R) || {}; return R.locks = { front: !m.front && hash(R.seed * 11 + d) < (n.up ? (n.dark ? 0.86 : 0.6) : 0.95), gate: !!R.gate && !m.gate && !R.h.was && hash(R.seed * 23 + d * 3) < 0.94 }; }
  const free = (R, k) => { of(R)[k] = false; const m = opened(R) || { day: o.day() }; m[k] = true; mine.set(R.seed, m); };
  const side = n => [n[1], -n[0]]; // along the door, as its leaves are hung
  // where your hands go and where you stand, in the world
  function task(R, k, you) { const h = R.h, q = h[k], p = place(h, q), n = way(h, q), x = side(n), a = Math.atan2(-n[0], -n[1]), at = (u, y, d) => [p[0] + x[0] * u + n[0] * d, h.y + y, p[1] + x[1] * u + n[1] * d];
    // x runs to your right as you face the door. dir, up: which way a hand points and its back lies (hero.js grip); low: elbows hanging. Measured on the player's own bones (tools/humans/anim/play.mjs): kneeling his head is over his knees, crouching it is 0.6 m before his feet
    const to = (r, y, f) => [x[0] * r - n[0] * f, y, x[1] * r - n[1] * f];
    if (k === 'front') { const l = R.front.g.leaves[0], u = l.s * (q.wide / 2 - l.w + 0.09), y = R.A.front.y0 + 0.97, s = at(u, 0, 0.44); return { mode: 'kneel', low: 1.1, x: s[0], z: s[2], rot: a, lock: at(u, y, -0.05), grip: { R: [to(-0.1, 0, 1), [0, 1, 0]], L: [to(0.3, 0.1, 1), [0, 1, 0]] }, hands: t => [['R', ...at(u + 0.035 + Math.sin(t * 9) * 0.006, y - 0.03 + Math.sin(t * 13) * 0.005, 0.07)], ['L', ...at(u - 0.085, y - 0.1 + Math.sin(t * 5) * 0.003, 0.06)]] }; }
    const v = Math.max(-q.wide / 2 + 0.5, Math.min(q.wide / 2 - 0.5, (you.x - p[0]) * x[0] + (you.z - p[1]) * x[1])), y = R.gate.y0 + 0.34, s = at(v, 0, 0.71); return { mode: 'crouch', low: 0, x: s[0], z: s[2], rot: a, lock: at(v, y, 0), grip: { R: [to(0, -0.4, 1), to(1, 0.2, 0)], L: [to(0, -0.4, 1), to(-1, 0.2, 0)] }, hands: (t, lift = 0) => [['R', ...at(v + 0.24, y + lift, 0.02)], ['L', ...at(v - 0.24, y + lift, 0.02)]] }; }
  const still = () => { if (!work) return; const g = work.R[work.k]; if (g && g.k === 0) g.g.set(0); work = null; o.pose(null); };
  function start() { if (!cur || work) return; const { R, k } = cur, quick = o.quick(), T = task(R, k, cur.you), need = NEED[k][quick ? 1 : 0]; work = { R, k }; let next = 0.25, jolt = 0;
    if (o.hold({ label: k === 'gate' ? (quick ? 'Fishing for the opener\'s release…' : 'Forcing the garage door…') : quick ? 'Picking the lock…' : 'Working the lock with a screwdriver…', need, at: { x: it.x, z: it.z }, r: 2.1, onStop: still,
      tick: (dt, t) => { if (R.gone) return; if (t > next) { next = t + (k === 'gate' ? 0.7 : 0.28) + Math.random() * 0.5; jolt = 1; sound(k === 'gate' ? 'pry' : 'pick', T.lock[0], T.lock[1], T.lock[2]); } jolt = Math.max(0, jolt - dt * (k === 'gate' ? 1.9 : 6));
        const give = k === 'gate' ? 0.012 * t / need + 0.022 * jolt : 0.006 * jolt, g = R[k]; if (g.k === 0) g.g.set(give); o.pose({ ...T, hands: T.hands(t, k === 'gate' ? give * (R.gate.y1 - R.gate.y0) : 0), k: Math.min(1, t * 4), dt }); },
      onDone: () => { still(); sound('unlock', T.lock[0], T.lock[1], T.lock[2]); free(R, k); R.broke = k; life.heard(R, quick ? 0.15 : k === 'gate' ? 0.55 : 0.35); o.crime(it.x, it.z); if (o.broke) o.broke(R, k); } }) === false) work = null; }
  return {
    held(R, k, inside) { const s = of(R); if (!s[k]) return false; if (inside) { free(R, k); return false; } return true; },
    pick(R, k) { free(R, k); R.broke = k; }, of,
    update(open, you, inn) { if (work && !open.includes(work.R)) { work.R.gone = true; work = null; o.pose(null); }
      if (!it) it = o.addInteract({ x: 0, z: 0, r: 2.1, when: () => !!cur && !work && o.on(), label: () => `<b>Locked.</b> ${!cur ? '' : cur.k === 'gate' ? 'Force the garage door' : o.quick() ? 'Pick the lock' : 'Work the lock with a screwdriver'} (hold E)`, onUse: start });
      if (inn && inn.broke && !inn.been) { inn.been = true; if (o.entered) o.entered(inn); } if (work) return; cur = null; if (you.car || inn) return; let bd = 2.1;
      for (const R of open) for (const k of ['front', 'gate']) { const q = R.h[k]; if (!q || !R[k] || !of(R)[k] || !(Math.abs((you.y ?? R.h.y) - R.h.y) < 1.7)) continue; const [out, off] = from(R.h, q, you), w = q.wide / 2, aside = Math.max(0, off - w); if (out < 0 || aside > 0.7) continue; const d = Math.hypot(out, aside); if (d > (k === 'gate' ? 1.5 : 1.9) || d >= bd) continue; bd = d; cur = { R, k, you: { x: you.x, z: you.z } }; const p = place(R.h, q), n = way(R.h, q); it.x = k === 'gate' ? you.x - n[0] * out : p[0]; it.z = k === 'gate' ? you.z - n[1] * out : p[1]; } },
    get at() { return cur; }, get working() { return work; },
  };
}
