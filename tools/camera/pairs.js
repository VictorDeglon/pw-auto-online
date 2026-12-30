// The camera that follows you, in the running game: you or your car somewhere, the picture as you'd have it on the screen, with today's
// numbers and with those from before 29 December, one after the other at the same spot.
//   const E = await import(new URL('tools/camera/pairs.js', location.href)); await E.eye(x, z, rot, { old: true, view: 1, car: 'sedan', hour: 15, pitch: 0.07, turn: 0 })
//   rot: which way you face; turn: how far round you the camera stands; view: 0 over the shoulder, 1 your own eyes, 2 further back; aim: true
// Needs tools/perf/page.js and views.js in the page (tools/perf/bench.mjs --list puts them there); the picture is taken after it answers.
import { FOOT, CAR } from '../../src/camera.js';
import { T } from '../../src/settings.js';
const NOW = { foot: { ...FOOT }, car: { ...CAR }, fov: T.fov, sway: T.sway };
export function old(on, S) { // the numbers of before: 3.7 m back, 2.2 m up and a 56 degree lens
  Object.assign(FOOT, on ? { walk: 3.7, run: 4.3, room: 2.25, aim: 1.95, aimRoom: 1.6, side: 0.42, sideRoom: 0.34, sideAim: 0.5, lift: 0.1, rest: 0.12 } : NOW.foot);
  Object.assign(CAR, on && S ? { back: 7.8 + Math.max(0, S.L - 5.2) * 0.7 - S.L / 2 - S.H * CAR.tall, eye: 0, over: 2, rest: 0.22 } : NOW.car); T.fov = on ? 56 : NOW.fov; T.sway = on ? 0 : NOW.sway;
}
export async function eye(x, z, rot, o = {}) {
  const g = window.__gtp, b = window.__bench, c = g.cam; old(false);
  await window.__close.view(x - Math.sin(rot) * 3, z - Math.cos(rot) * 3, x + Math.sin(rot) * 20, z + Math.cos(rot) * 20, { hour: o.hour ?? 15, up: 1.7 }); // everything there first
  window.__hold = null; g.placeAt({ x, z, rot }); g.player.rotY = rot; let v = null;
  if (o.car) { v = new g.Vehicle(o.car, x, z, rot); v.keep = true; g.player.inCar = v; v.driver = 'player'; v.mode = 'free'; v.mine = true; g.player.rig.g.visible = false; c.dist = v.m && v.m.two ? 4.6 : 9; }
  old(!!o.old, v && v.spec); c.view = o.view || 0; if (o.aim) g.gun.press(false, true);
  const hold = () => { c.yaw = rot + Math.PI + (o.turn || 0); c.pitch = o.pitch ?? (o.car ? CAR.rest : FOOT.rest); c.lastMouse = 1e9; g.hour = o.hour ?? 15; };
  for (let i = 0; i < 30; i++) { hold(); b.step(3); } hold(); const C = window.__gtpCam.FOLLOW; if (o.aim) g.gun.press(false, false);
  return JSON.stringify({ old: !!o.old, view: c.view, back: +C.now.toFixed(2), up: +(C.y - (v ? v.pos.y : g.player.pos.y)).toFixed(2), near: C.near, gap: +C.gap.toFixed(2), at: [x, z] });
}
// everything back as it was, the car gone
export function done() { const g = window.__gtp, v = g.player.inCar; old(false); g.cam.view = 0; g.cam.lastMouse = -10; if (v) { g.player.inCar = null; v.driver = null; v.remove(); g.player.rig.g.visible = true; } return 'ok'; }
