// How the cars feel, in numbers, no browser: the game's own functions (cut out of index.html, with the drawing and
// sound stubbed) and src/carphys.js on a flat road. Pull, brakes, turning circle, a 90 degree corner at 40 km/h, and
// what a 10, 30 and 60 km/h hit does to a car standing there: parked, yours hit by traffic, yours hit online.
//   node tools/cars/handling.mjs [--src another copy of the game] [--check]     --check: exit 1 if a figure is out of bounds
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const A = process.argv, SRC = resolve(A.includes('--src') ? A[A.indexOf('--src') + 1] : '.'), CHECK = A.includes('--check');
const html = readFileSync(SRC + '/index.html', 'utf8'), CARPHYS = await import(pathToFileURL(SRC + '/src/carphys.js'));
const cat = JSON.parse(readFileSync('assets/sf/catalog.json', 'utf8')).cars;

// ---- the game's functions, as they are in the file
const cut = n => { const i = html.indexOf(`function ${n}(`); if (i < 0) return ''; let k = html.indexOf('{', html.indexOf(')', i)), d = 0; for (; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) break; } return html.slice(i, k + 1); };
const FN = ['carChain', 'carCircles', 'carMass', 'drivePhysics', 'collideCars', 'collideRemoteCars', 'launchCar', 'settleCar', 'settleCar0', 'groundPose', 'groundPose0', 'bodyDrop', 'landClean'];
const quiet = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : quiet, apply: () => 0 });
const G = { CARPHYS, Math, Object, Number, Map, Set, NaN, Infinity, undefined, isFinite, console, vehicles: [], REMOTES: new Map(), player: { inCar: null }, weather: { wet: 0 }, simTime: 0, CARG: 9.81, GRAV: 21, HINT_Y: NaN, HINT_FX: 0, HINT_FZ: 0,
  TAU: Math.PI * 2, clamp: (v, a, b) => v < a ? a : v > b ? b : v, lerp: (a, b, k) => a + (b - a) * k, hyp: Math.hypot, rand: (a, b) => (a + b) / 2, pick: a => a[0], wrapA: a => Math.atan2(Math.sin(a), Math.cos(a)), volAt: () => 0, setTimeout: () => 0, skill: () => 0,
  gh: () => 0, heightAt: () => 0, nearestEdge: () => null, ROADS: { onRoad: () => true }, RAMPS: [], ARENA_X0: 1e9, shake: 0, keys: new Set(), GAMES: {}, damageCar: (v, amt) => { if (v.onHit && amt > 0) v.onHit(); }, netCarHit: v => v.onHit && v.onHit() };
const scope = new Proxy(G, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : quiet, set: (t, k, v) => { t[k] = v; return true; } });
const consts = ['_denv', '_dinp', '_gp'].map(n => (html.match(new RegExp(`const ${n} = [^\\n]*`)) || [''])[0]).join('\n');
const game = new Function('scope', `with (scope) { ${consts}\n${FN.map(cut).join('\n')}\nreturn { ${FN.filter(cut).join(', ')} }; }`)(scope);

class V2 { constructor(x, y) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } length() { return Math.hypot(this.x, this.y); } lengthSq() { return this.x ** 2 + this.y ** 2; } multiplyScalar(k) { this.x *= k; this.y *= k; return this; } }
const PICK = { family: 'volkswagen-passat', suv: '2025-honda-cr-v', old: 'vaz-2105', roadster: 'mazda-miata', sporty: 'toyota-supra-mk4', police: 'dodge-charger-srt-police', supercar: 'lamborghini-huracan' };
function car(kind, x = 0, z = 0, rotY = 0, kmh = 0, o = {}) {
  const e = cat.find(c => c.id.includes(PICK[kind])), P = CARPHYS.makePhys(e.ph, e.t, { L: e.L, W: e.W, H: e.H, wr: e.r });
  const v = { type: e.t, spec: { L: e.L, W: e.W, H: e.H, vmax: P.top, acc: P.acc0 / 3.6, turn: 2 }, m: { L: e.L, W: e.W, H: e.H, wheels: [] }, ph: P, pos: { x, y: 0, z }, rotY, pitch: 0, roll: 0, vel: new V2(Math.sin(rotY) * kmh / 3.6, Math.cos(rotY) * kmh / 3.6), speed: kmh / 3.6,
    health: 100, mode: 'free', driver: 'ai', vy: 0, onRoad: true, air: false, airT: 0, bounces: 0, pitchV: 0, rollV: 0, flipped: false, pull: 1, personality: 0.5, get fx() { return Math.sin(this.rotY); }, get fz() { return Math.cos(this.rotY); } };
  v.base = { ...v.spec }; return Object.assign(v, o);
}
const DT = 1 / 60;
function tick(cars, inp = {}) { // one frame, in the game's order: your car, then every car and its contacts
  CARPHYS.frame(); G.simTime += DT; G.vehicles = cars; const me = G.player.inCar;
  if (me) { game.drivePhysics(me, inp.thr || 0, inp.steer || 0, !!inp.brake, !!inp.hand, DT); game.settleCar(me, DT); }
  for (const v of cars) {
    if (v !== me && v.drive) v.drive(v);
    else if (v !== me && (!v.parked || v.vel.lengthSq() > 0.01 || v.air)) { game.drivePhysics(v, 0, 0, true, false, DT); game.settleCar(v, DT); }
    if (v.mode !== 'rail' || v === me) game.collideCars(v, DT);
    if (v === me && G.REMOTES.size) game.collideRemoteCars(v, DT);
  }
}
const me = (kind, kmh = 0, o) => { const v = car(kind, 0, 0, 0, kmh, { driver: 'player', ...o }); G.player.inCar = v; return v; };
const until = (v, inp, f, max = 40) => { let t = 0; while (t < max) { tick([v], typeof inp === 'function' ? inp(v) : inp); t += DT; if (f(v)) return t; } return NaN; };
const kmh = v => v.vel.length() * 3.6, hold = (k, steer) => v => ({ steer, thr: G.clamp((k + 1 - kmh(v)) * 0.3, 0, 1) });

function handling(kind) {
  let v = me(kind); const t50 = until(v, { thr: 1 }, v => kmh(v) >= 50); v = me(kind); const t100 = until(v, { thr: 1 }, v => kmh(v) >= 100);
  v = me(kind, 100); const z = v.pos.z; until(v, { thr: -1 }, v => v.speed < 0.3); const stop = v.pos.z - z;
  v = me(kind, 10); until(v, hold(10, 1), v => Math.abs(v.rotY) > Math.PI); let xs = [v.pos.x]; until(v, hold(10, 1), v => { xs.push(v.pos.x); return Math.abs(v.rotY) > 3 * Math.PI; }); const circle = Math.max(...xs) - Math.min(...xs) + v.spec.W;
  const corner = k => { v = me(kind, k); return until(v, hold(k, 1), v => Math.abs(v.rotY) >= Math.PI / 2, 12); };
  v = me(kind, 40); const c40w = until(v, { thr: 1, steer: 1 }, v => Math.abs(v.rotY) >= Math.PI / 2, 12); // both keys down, as people drive
  const answer = k => { v = me(kind, k); const r = []; until(v, hold(k, 1), v => { r.push(Math.abs(v.yawV)); return r.length > 90; }); const top = Math.max(...r); return r.findIndex(x => x > top * 0.8) * DT; }; // from the key to 80% of the turn
  v = me(kind, 110); let slip = 0; until(v, { thr: 1, steer: 1 }, v => { slip = Math.max(slip, Math.abs(G.wrapA(Math.atan2(v.vel.x, v.vel.y) - v.rotY))); return false; }, 3); // full lock, foot down: a slide past ~25 degrees is a spin
  return { t50, t100, stop, circle, c40: corner(40), c40w, c70: corner(70), a40: answer(40), a100: answer(100), slip: slip * 57.3 };
}
// src/online/traffic.js and remote.js: just hit here, it stops on this screen before the other game has answered
function heard(c, sp, wait) { if (!c.knock) return; const K = CARPHYS.knockStep(c, c.pos.x, c.pos.z, c.rotY || 0, sp, wait, DT); c.pos.x = K.x; c.pos.z = K.z; if (c.vel) c.rotY = K.r; if (!K.k) { if (c.vel) c.vel.set(K.vx, K.vz); else { c.vx = K.vx; c.vz = K.vz; } } }
// a hit: `how` from behind, into the side, or on the rear corner; returns how far the hit car ends from where it stood,
// the most it rose, how far it turned
function hit(kind, by, k, how, scene) {
  G.REMOTES.clear(); G.player.inCar = null;
  const B = car(kind, 0, 0, 0, 0, scene === 'parked' ? { driver: null, parked: true } : { driver: 'player' }); if (scene !== 'parked') G.player.inCar = B;
  const side = how === 'side', V = k / 3.6, S = car(by, how === 'corner' ? 1.1 : side ? -4.6 : 0, side ? 0.6 : -6.5, side ? Math.PI / 2 : 0, k); let list = [B, S], hitAt = 0; const room = { x: S.pos.x, z: S.pos.z, r: S.rotY }; // room: where the other game says it is
  if (scene === 'traffic' || scene === 'parked') { S.mode = 'rail'; S.speed = V; S.drive = v => { if (v.mode !== 'rail') { game.drivePhysics(v, 0, 0, true, false, DT); game.settleCar(v, DT); return; } v.pos.x += v.fx * V * DT; v.pos.z += v.fz * V * DT; v.vel.set(0, 0); }; } // on its rails until it touches something
  if (scene === 'online traffic') { S.mode = 'net'; S.net = 1; S.onHit = () => { hitAt = hitAt || G.simTime; }; S.drive = v => { const s = hitAt && G.simTime - hitAt > 0.35 ? Math.min(V * 0.2, 1.5) * Math.max(0, 1 - (G.simTime - hitAt - 0.35) * 2) : V; room.x += Math.sin(room.r) * s * DT; room.z += Math.cos(room.r) * s * DT; v.speed = s; v.vel.set(Math.sin(room.r) * s, Math.cos(room.r) * s); v.pos.x = room.x; v.pos.z = room.z; v.rotY = room.r; heard(v, s, 10); }; } // where the room says: it hears of the hit and stops the car, a third of a second late here
  if (scene === 'online player') { // drawn from their reports, a quarter second late: their game stops them, this one sees it after
    const g = { position: S.pos, rotation: { y: S.rotY } }, c = { g, W: S.spec.W, L: S.spec.L, H: S.spec.H, vx: S.vel.x, vz: S.vel.y }; G.REMOTES.set(1, { car: c, st: { car: {}, spd: V, r: S.rotY } }); list = [B];
    S.step = () => { const gap = Math.hypot(S.pos.x - B.pos.x, S.pos.z - B.pos.z); if (!hitAt && (c.knock || gap < (side ? (S.spec.L + B.spec.W) / 2 : (S.spec.L + B.spec.L) / 2))) hitAt = G.simTime; const s = hitAt && G.simTime - hitAt > 0.25 ? Math.max(0, V * 0.46 - (G.simTime - hitAt - 0.25) * 9) : V; c.vx = Math.sin(room.r) * s; c.vz = Math.cos(room.r) * s; room.x += c.vx * DT; room.z += c.vz * DT; g.position.x = room.x; g.position.z = room.z; g.rotation.y = room.r; c.pos = g.position; heard(c, 0, 0.6); if (c.knock) g.rotation.y = c.knock.r; };
  }
  let y = 0, top = 0, w = 0; for (let t = 0; t < 8; t += DT) { if (S.step) S.step(); tick(list); y = Math.max(y, B.pos.y); top = Math.max(top, kmh(B)); w += Math.abs(B.yawV || 0) * DT; }
  G.REMOTES.clear(); return { m: Math.hypot(B.pos.x, B.pos.z), y, deg: Math.abs(G.wrapA(B.rotY)) * 57.3, top };
}

const f = (x, n = 1) => (Number.isFinite(x) ? x.toFixed(n) : '-').padStart(7), bad = [];
console.log('car       0-50 s 0-100 s 100-0 m circle m  90°@40 gas down  90°@70  key@40 key@100  slide°');
const LIM = { family: 8.5, suv: 8.5, old: 13, roadster: 7.5, sporty: 6, police: 6, supercar: 3.3 };
for (const k in PICK) { const r = handling(k); console.log(k.padEnd(9), f(r.t50), f(r.t100), f(r.stop), f(r.circle), f(r.c40, 2), f(r.c40w, 2).padStart(8), f(r.c70, 2), f(r.a40, 2), f(r.a100, 2), f(r.slip, 0));
  if (r.t100 > LIM[k]) bad.push(`${k}: 0-100 in ${r.t100.toFixed(1)} s`); if (r.stop > 42) bad.push(`${k}: stops in ${r.stop.toFixed(0)} m`); if (r.circle > 12) bad.push(`${k}: turning circle ${r.circle.toFixed(1)} m`); if (!(r.c40 < 1.7)) bad.push(`${k}: 90 degrees at 40 km/h takes ${r.c40.toFixed(2)} s`); if (r.a40 > 0.3) bad.push(`${k}: slow to answer the wheel`); if (r.slip > 25) bad.push(`${k}: spins at 110 km/h`); }
console.log('\na standing family car, hit by a family car (last block: by an SUV)      moved m, rose m, turned °, thrown to km/h');
const MOVE = { 10: 0.6, 30: 3, 60: 7 }, TURN = { 10: 6, 30: 25, 60: 60 }; // about what a car with its brakes on slides in life
for (const [scene, by] of [['parked', 'family'], ['traffic', 'family'], ['online traffic', 'family'], ['online player', 'family'], ['traffic', 'suv']]) for (const how of ['behind', 'side', 'corner'])
  console.log((scene + ', ' + how + (by === 'suv' ? ', SUV' : '')).padEnd(28), [10, 30, 60].map(k => { const r = hit('family', by, k, how, scene); if (r.m > MOVE[k] + (scene === 'online player' ? 1 : 0) /* their car comes on until their game has heard */ || r.y > 0.05 || r.deg > TURN[k]) bad.push(`${scene} ${how} ${k} km/h: moved ${r.m.toFixed(1)} m, rose ${r.y.toFixed(2)} m, turned ${r.deg.toFixed(0)}°`); return `${k}:` + f(r.m) + f(r.y, 2) + f(r.deg, 0) + f(r.top, 0); }).join('  |'));
if (CHECK) { console.log(bad.length ? '\nout of bounds:\n  ' + bad.join('\n  ') : '\nall within bounds'); process.exit(bad.length ? 1 : 0); }
