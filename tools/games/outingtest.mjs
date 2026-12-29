// The outings (src/outings) from start to end with the game's own code, no browser: fish are hooked and landed, lost and snapped; a wheel changed, a battery jumped, gas fetched; a
// trail ridden between the flags on a real bike; a car shown at the meet. A made-up street, lake and lot; every E goes through the game's own prompt.
//   node tools/games/outingtest.mjs [fish flat battery fuel ride meet] [--log]
import { openGame } from './game.mjs';
const args = process.argv.slice(2), LOG = args.includes('--log'), only = args.filter(a => !a.startsWith('--')), B = { v: null, o: {}, card: null };
globalThis.__panel = B;
const PANEL = 'const Q = globalThis.__panel; export const bar = (v, o = {}) => { Q.v = v; Q.o = o; }; export const card = o => { if (o) Q.card = o; }; export const tickPanel = () => { };';
const G = await openGame({ log: LOG, online: false, seed: 5, give: { 'src/outings/panel.js': PANEL } });
const { ctx, g, THREE } = G, I = await G.imp('src/interact.js'), { OUTINGS } = await G.imp('src/outings/outings.js'), L = OUTINGS.parts, save = g.save;
let bad = 0;
const wrong = t => { bad++; console.log('  WRONG: ' + t); }, is = (t, a, b) => { if (a !== b) wrong(`${t}: ${a}, should be ${b}`); }, ok = (t, a) => { if (!a) wrong(t); };

// ---- a place: one straight street along x, a lake past z = 30, a gas station, a lot
const E = { t: 3, len: 2000, w: 12, a: 0, b: 1, pts: [-1000, 0, 1000, 0], cum: [0, 2000] }, said = [];
class Ped {
  constructor(x, z) { this.pos = new THREE.Vector3(x, 0, z); this.rotY = 0; this.rig = { g: new THREE.Group() }; ctx.peds.push(this); }
  remove() { this.removed = true; const i = ctx.peds.indexOf(this); if (i >= 0) ctx.peds.splice(i, 1); }
}
let way = null; const P = g.player;
Object.assign(ctx, {
  Ped, edges: [E], POIS: [{ type: 'fuel', name: 'Test Gas', x: 700, z: 20 }], D: { areas: [[2, [-60, -300, 60, -300, 60, -220, -60, -220]]] },
  nearestEdge: (x, z, d, f) => Math.abs(z) < d && Math.abs(x) < 1000 && (!f || f(E)) ? { e: 0, d: x + 1000, x, z: 0, tx: 1, tz: 0, dist: Math.abs(z) } : null,
  edgePos: (e, d, o) => Object.assign(o, { x: d - 1000, z: 0, tx: 1, tz: 0 }), sidewalkNear: (x, z) => ({ x, z }), setWaypoint: (x, z) => { way = [x, z]; }, clearWaypoint: () => { way = null; }, say: (p, t) => said.push(t), spawnPickup() { },
  lakeAt: (x, z) => z > 30 && z < 400 && x < 900 ? { d: (z - 30) * 0.2, y: -0.4 } : null,
  toggleCar() {
    if (P.inCar) { P.pos.copy(P.inCar.pos); P.pos.x += 1.5; P.inCar.driver = null; P.inCar = null; return; }
    const v = g.vehicles.filter(c => Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z) < 4.5).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; if (v) { P.inCar = v; v.driver = 'player'; }
  },
});
const foot = (x, z) => { if (P.inCar) { P.inCar.driver = null; P.inCar = null; } P.pos.set(x, 0, z); };
const step = (secs, each) => G.run(secs, t => { I.updateInteract(); return each ? each(t) : undefined; });
const pressE = async () => { const on = L.fish.on || L.help.on || L.meet.on; G.press('KeyE'); if (on) return true; I.updateInteract(); return I.useInteract(); };
const hold = on => on ? ctx.keys.add('KeyE') : ctx.keys.delete('KeyE');
const part = async (name, f) => {
  if (only.length && !only.includes(name)) return; const m = save.money, w = G.warned.length; await f(); hold(false);
  for (const t of G.warned.slice(w)) wrong('warning: ' + t.slice(0, 200)); console.log(`${name}: earned $${Math.round(save.money - m)}`);
};

await part('fish', async () => {
  foot(0, 27); ctx.cam.yaw = Math.PI; await step(1); let landed = 0, lost = 0, snapped = 0;
  for (let k = 0; k < 14 && landed < 6; k++) { // the second cast is left to the fish, the third is reeled without ever letting go
    ok('no prompt at the water', await pressE()); ok('no line out', L.fish.on); let end = '', was = '';
    await step(90, () => {
      const F = L.fish.F; if (!F.on) { end = 'off'; return false; } if (F.state === 'show') { end = 'landed'; return false; }
      if (F.state === 'bite' && k !== 1) { hold(false); G.press('KeyE'); } else if (F.state === 'fight') hold(k === 2 ? true : B.v < (F.run ? 0.3 : 0.7)); else hold(false);
      if (k === 1 && F.state === 'wait' && was === 'bite') { end = 'missed'; return false; } was = F.state;
    });
    hold(false); if (end === 'landed') { landed++; await step(5.2); is('the line comes in after the catch', L.fish.on, false); } else if (k === 2) snapped++; else lost++;
    if (end === 'missed') { await pressE(); is('E reels in', L.fish.on, false); } await step(0.6);
  }
  console.log(`  ${landed} landed, ${lost} lost, ${snapped} snapped;`, JSON.stringify(save.fish)); ok('hardly anything landed in fourteen casts', landed >= 4); is('reeling without a stop snaps it', snapped, 1);
  foot(0, 10); await step(1); ok('a prompt with no water by', !(await pressE())); foot(0, 27); await step(1); await pressE(); await step(2); P.pos.z = 20; await step(0.3); is('walking off ends it', L.fish.on, false);
});

const stuck = async kind => { // go on through the turns until somebody has this trouble on our street
  for (let k = 0; k < 400; k++) {
    const p = [L.help.plan(0, 0, k), L.help.plan(-1, 0, k)].find(q => q && q.kind === kind && Math.abs(q.x) < 750); if (!p) continue;
    L.help.clear(); OUTINGS.H.now = () => (k + 0.5) * 9 * 60e3; foot(p.x + 100, p.z); await step(2.2); for (const B1 of L.help.live.values()) if (B1.P.kind === kind) return B1;
  } wrong('nobody with this trouble in 400 turns: ' + kind); return null;
};
const gone = v => { const i = g.vehicles.indexOf(v); if (i >= 0) g.vehicles.splice(i, 1); v.driver = null; }; // (this street has no road map for a car to drive off on)
await part('flat', async () => {
  const S = await stuck('flat'); if (!S) return; foot(S.it.x, S.it.z); await step(1.2); ok('the driver says nothing', said.length); ok('no prompt at the wheel', await pressE()); let n = 0;
  await step(40, () => { if (!L.help.on) return false; if (B.o.mark > B.o.from + 0.02 && B.o.mark < B.o.to - 0.02 && ++n % 2) G.press('KeyE'); }); is('the wheel is on', S.done, true);
  await step(4.5, () => S.v.driver !== 'ai'); is('the driver got in', S.p.removed, true); is('the car is on its way', S.v.driver, 'ai'); gone(S.v); await step(0.5); ok('asked again', !(await pressE()));
});
await part('battery', async () => {
  const S = await stuck('battery'); if (!S) return; foot(S.it.x, S.it.z); await step(0.6); await pressE(); is('jumped with no car there', L.help.on, false);
  const v = S.v; G.car('sedan', v.pos.x + v.fx * 5.6, v.pos.z + v.fz * 5.6, v.rotY + Math.PI); await step(1.5); foot(S.it.x, S.it.z); await step(0.6); ok('no prompt', await pressE()); is('at the leads', L.help.on, true); hold(true); await step(6, () => !S.done); hold(false); is('it runs', S.done, true); gone(S.v);
});
await part('fuel', async () => {
  const S = await stuck('fuel'); if (!S) return; foot(S.it.x, S.it.z); await step(0.6); await pressE(); is('off to the station', S.step, 1); ok('no way shown', way); foot(690, 18); await step(1.5); ok('the car is forgotten while you are away', L.help.live.size);
  await pressE(); is('the can is full', S.step, 2); foot(S.it.x, S.it.z); await step(1); await pressE(); hold(true); await step(5, () => !S.done); hold(false); is('it runs', S.done, true); gone(S.v);
});
await part('ride', async () => {
  const D = (await G.imp('src/outings/trailride.js')).RIDES[0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); foot(2003.5, -5148); await step(1.5); L.ride.start(D); ok('not on the bike', L.ride.on && P.inCar); const c = L.ride.ride.c; let t = 0;
  G.pilot = v => { const q = L.ride.ride; if (!q) return {}; const n = q.c.gates[q.i], e = wrap(Math.atan2(n[0] - v.pos.x, n[1] - v.pos.z) - v.rotY); return { thr: Math.abs(e) > 1 ? 0.3 : 1, steer: Math.max(-1, Math.min(1, e * 2)) }; };
  await step(420, s => { t = s; return L.ride.on; }); G.pilot = null; is('still riding', L.ride.on, false); ok('no time kept', save.rides && save.rides.shore); console.log('  ', t.toFixed(0), 's,', JSON.stringify(save.rides), 'medals at', D.pace.map(p => Math.round(c.len / p)).join(', '));
});
await part('meet', async () => {
  foot(0, -255); ctx.hour = 20; await step(3); const M = L.meet.now; ok('no meet in the evening', M); if (!M) return; console.log(`  ${M.cars.length} cars, ${M.people.length} people`);
  const v = G.car('sports', M.yours.x, M.yours.z, M.yours.rot); v.ownedId = 'x'; await step(1); ok('no prompt in the space', await pressE()); is('showing', L.meet.on, true); let last = false;
  await step(60, () => { if (!L.meet.on) return false; const mid = (B.o.from + B.o.to) / 2, want = B.v < mid - 0.03 && B.o.title !== 'Let them hear it'; if (want !== last) hold(last = want); });
  is('still showing', L.meet.on, false); ok('no place kept', save.meet && save.meet.shows === 1); console.log('  ', JSON.stringify(save.meet)); ok('shown twice', !(await pressE())); ctx.hour = 3; foot(0, 0); await step(3); is('still there at three', L.meet.now, null);
});
console.log(bad ? `${bad} wrong` : 'all well'); process.exit(bad ? 1 : 0);
