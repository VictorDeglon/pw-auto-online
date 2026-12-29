// The way into the world, from the click to having control (docs/joining.md): Free roam and every server go through it.
//   begin(mode, { text, back })   the cover comes up and the place you'll stand is built behind it, at the same time as
//                                 whatever else the caller waits for (joining a room). false: one is already under way.
//   state()                       where you'll stand, for the message that asks for the room, so others see you there
//   enter(put)                    once it's built: put(spot) stands you there, a few frames are drawn behind the cover,
//                                 the cover lifts, the camera settles in behind you, and you have control. -> true, or
//                                 false when it was called off
//   cancel()                      call it off (Back, or the room said no)
//   aim(mode)                     on the menu: where the next game starts, so the world there streams in meanwhile
//   tick()                        every frame; true: the world is still being built, draw nothing
// No wait is open-ended: a place that isn't there in time is swapped for the front gates, which always are.
const now = () => performance.now(), ms = v => Math.round(v) + ' ms', ease = k => 1 - (1 - k) ** 3;
export const LIMITS = { build: 12000, home: 6000, look: 2500, draw: 2500, fade: 200, settle: 900, film: 40000 }; // ms (the cover takes 300 to lift; you have control once it's mostly gone)

// somewhere to stand near (x, z): there if it's free, else the nearest place that is, in rings. ok(x, z): nothing in the
// way and solid ground; others: [{ x, z }] people already standing about. null: nowhere within 14 m.
const ROOM = 1.3;
export function standNear(x, z, ok, others = []) {
  const free = (a, b) => others.every(o => Math.hypot(o.x - a, o.z - b) >= ROOM) && ok(a, b);
  if (free(x, z)) return { x, z };
  for (const r of [1.4, 2.2, 3.2, 4.6, 6.4, 8.6, 11, 14]) {
    const n = Math.max(8, Math.round(r * 3.2)); for (let i = 0; i < n; i++) { const a = (i + (r * 10 % 2) / 2) / n * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (free(px, pz)) return { x: px, z: pz }; }
  }
  return null;
}

// E: cover (src/ui/cover.js) · spot(mode) -> { x, z, rot, ... } where a game of that kind starts · home() the front gates ·
// built(spot) · build(spot) does a slice of building · ok(x, z) · street(x, z) -> { x, z, rot } the nearest sidewalk ·
// step(spot) the spot, off the road if it was left in one · others() the people in the room · look() a promise: your own
// look is on · view(k) the camera on its way in, 0..1 · ground(x, z) · leaving(mode) the game that was running, if any, ends here
export function createArrival(E) {
  const LIM = { ...LIMITS, ...(E.limit ? { build: E.limit } : {}) };
  let id = 0, frames = 0, quick = false, last = 0, opened = 0, wait = null;
  const A = { on: false, held: false, phase: '', mode: '', sp: null, at: null, focus: null, late: false, t: {}, begin, state, enter, cancel, aim, tick };
  const until = async (f, ms, my) => { let left = ms, t = now(); while (my === id && !f()) { const n = now(); if (!document.hidden) left -= n - t; t = n; if (left < 0) return false; await new Promise(r => setTimeout(r, 0)); } return my === id; }; // (a tab in the background builds slowly: that time doesn't count)

  function stand(sp) { // the spot itself, a step aside, the nearest sidewalk, or the front gates
    if (E.step) sp = E.step(sp); const others = E.others ? E.others() : [], q = standNear(sp.x, sp.z, E.ok, others); if (q) return { ...sp, ...q };
    const s = E.street && E.street(sp.x, sp.z), q2 = s && standNear(s.x, s.z, E.ok, others); if (q2) return { ...sp, ...s, ...q2 };
    const h = E.home(), q3 = standNear(h.x, h.z, E.ok, others) || h; return { ...sp, ...h, ...q3 };
  }
  function begin(mode, o = {}) {
    if (A.on) return false;
    if (E.leaving) E.leaving(mode); const my = ++id; Object.assign(A, { on: true, held: true, phase: 'build', mode, late: false, t: { at: now() } }); opened = 0;
    A.sp = E.spot(mode); A.focus = A.sp; A.at = stand(A.sp);
    E.cover.show(o.text || 'Loading the area', o.back ? { back: () => { if (my === id && A.phase === 'build') o.back(); } } : null);
    const look = Promise.resolve(E.look ? E.look() : null).catch(() => { });
    wait = (async () => {
      await new Promise(r => setTimeout(r, 0)); // the cover is up before the first slice of building
      const make = () => { if (E.built(A.sp)) return true; E.build(A.sp); return false; };
      if (!(await until(make, LIM.build, my)) && my === id) { A.late = true; A.sp = { ...E.home(), home: true, car: A.sp.car }; A.focus = A.sp; await until(make, LIM.home, my); }
      if (my !== id) return false; A.t.built = now();
      await Promise.race([look, new Promise(r => setTimeout(r, LIM.look))]); return my === id;
    })();
    return true;
  }
  function state() { return A.at && { x: A.at.x, y: E.ground ? E.ground(A.at.x, A.at.z) : 0, z: A.at.z, r: A.at.rot }; }
  async function enter(put) {
    const my = id; if (!A.on || !(await wait) || my !== id) return false;
    A.at = stand(A.sp); // again: the ground is there now, and so are the others
    A.phase = 'draw'; frames = 0; quick = false; A.t.placed = now(); put(A.at, A.late); E.view(0);
    await until(() => frames >= 4 && (quick || now() - A.t.placed > LIM.draw / 2), LIM.draw, my); if (my !== id) return false; // whatever the first frames there have to load, they load behind the cover
    if (E.cover.done && !(await until(E.cover.done, LIM.film, my)) && my !== id) return false; // the film before the game runs to its end (src/story/opening.js)
    A.phase = 'open'; opened = now(); A.t.seen = opened; E.cover.hide();
    await new Promise(r => setTimeout(r, LIM.fade)); if (my !== id) return false;
    A.on = A.held = false; A.phase = ''; A.focus = null; A.t.control = now();
    const T = A.t; console.info(`[arrive] ${A.mode}: built ${ms(T.built - T.at)}, placed ${ms(T.placed - T.at)}, seen ${ms(T.seen - T.at)}, control ${ms(T.control - T.at)}${A.late ? ' (not there in time: the front gates)' : ''}`); return true;
  }
  function cancel() { id++; const was = A.on; A.on = A.held = false; A.phase = ''; A.focus = null; opened = 0; if (was) E.cover.hide(); }
  function aim(mode) { if (!A.on) A.focus = mode ? E.spot(mode) : null; }
  function tick() {
    if (A.phase === 'build') return true;
    if (A.phase === 'draw') { const t = now(); if (++frames > 2 && t - last < 60) quick = true; last = t; } // settled once a frame comes quickly
    if (opened) { const k = Math.min(1, (now() - opened) / LIM.settle); E.view(ease(k)); if (k >= 1) opened = 0; }
    return false;
  }
  return A;
}
