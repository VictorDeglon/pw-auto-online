// The game with nothing drawn: its own cars, their physics and crashes, the crew garages, the room that judges them (in
// this process, as a player with no game server has it), on a clock the test turns. Used by racetest.mjs and the others.
//   const G = await openGame({ log, online })
//   G.car(type, x, z, rot, model)   await G.run(secs, eachFrame)   await G.enter('race0')   G.press('KeyT')
//   G.pilot = v => ({ thr, steer, hand })   G.said: what the player was told ([seconds, kind, text])   G.warned
import { openPage, loader, dom, clock, nothing, ROOT } from './page.mjs';
import { join } from 'path'; import { pathToFileURL } from 'url';

const NETS = `
export const NET = { available: true, ready: true, uid: 'me', server: null, name: 'Tester', skin: '', joinedAt: 0, offset: 0, connected: true, players: new Map() };
const L = new Map(); export function on(ev, cb) { if (!L.has(ev)) L.set(ev, new Set()); L.get(ev).add(cb); return () => L.get(ev).delete(cb); }
export function emit(ev, data) { for (const cb of L.get(ev) || []) { try { cb(data); } catch (e) { console.error('[net]', ev, e); } } }
export function serverNow() { return Date.now(); } export function sendState() { } export async function leave() { NET.server = null; }`;

export async function openGame({ log = false, online = true, hz = 40, seed = 1, stub = [], give = {}, given = {}, modules = [] } = {}) {
  let s = seed >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // the same race every time
  const page = dom(), C = clock(), warned = [], w0 = console.warn, e0 = console.error; console.warn = (...a) => { warned.push(a.map(String).join(' ')); if (log) w0(...a); }; console.error = (...a) => { warned.push('ERROR ' + a.map(x => x && x.stack || String(x)).join(' ')); e0(...a); };
  loader({ stub: ['src/ui/mapkit.js', 'src/humans.js', 'src/wardrobe.js', 'src/ctx-none.js', ...stub], give: {
    'src/online/net-firebase.js': NETS, 'src/online/nkconfig.js': 'export const probe = async () => ({ cfg: null, ok: false }); export const reachable = async () => false;', 'src/online/remote.js': 'export const REMOTES = new Map();',
    'src/police.js': 'export const police = { wanted: 0 }; export function resetPolice() { }', 'src/online/shown.js': 'export const shownName = s => s; export const shownChat = s => s;', 'src/nature/vegetation.js': 'export const FAR = 0;', 'src/ui/shell.js': 'export const isChatOpen = () => false;', ...give } });
  const imp = f => import(pathToFileURL(join(ROOT, f)).href), THREE = await import('three'), said = [], tell = kind => (...a) => { said.push([C.t / 1000, kind, a.map(x => typeof x === 'string' ? x.replace(/<[^>]*>/g, '') : x).filter(x => x !== '' && x != null).join(' | ')]); if (log) console.log(`  ${(C.t / 1000).toFixed(1)} ${kind}: ${said[said.length - 1][2]}`); };
  const FLAT = !given.heightAt, P = await openPage({ modules: ['src/carphys.js', 'src/drive.js', 'src/ctx.js', 'src/events.js', 'src/games/games.js', ...modules], given: {
    THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 3000), renderer: nothing, GFX: { id: 'high' }, NIGHTL: nothing, FX: nothing, smoke: nothing, fire: nothing, GFXG: nothing, BLAST: nothing, SKIDS: nothing, RUTS: nothing, SCORCH: nothing, S2: null, BLOW: null, GARS: null, HOMES: null, ROADS: null, BUILDER: null, OUTER: nothing, PROF: nothing, POWER: null, HARBOR: null, PILOT: null,
    NATURE: {}, weather: { key: 'clear', wet: 0 }, sfx: nothing, sparks() { }, shards() { }, dentCar() { }, scorchHit: () => null, popWheel() { }, batter() { }, updateDebris() { }, brushOnCar() { }, boundsClamp() { }, carInWater() { }, wheelFx() { }, carPose() { }, notify: tell('note'), big: tell('big'), say() { }, crime() { }, setWanted() { }, zoneHere: () => ({ wealth: 0.5 }), volAt: () => 0, inView: () => false, skill: () => 0, carArmor: () => 1, FRESH_DRIVES: [], PHS: { groundAt: () => null, collide: () => null, updatePHS() { } }, carHitProps() { }, police: { wanted: 0 },
    ...(FLAT ? { heightAt: undefined } : {}), ...given } });
  if (FLAT) { delete P.G.heightAt; const GM = P.mods.get('src/games/games.js'), X0 = GM.ARENA_X0; P.G.heightAt = (x, z) => x > X0 ? GM.arenaGround(x, z) : 0; }
  const g = P.g, N = await imp('src/online/net.js'), GM = P.mods.get('src/games/games.js').GAMES, W = globalThis.__games, ctx = P.mods.get('src/ctx.js').ctx, HUD = (await imp('src/games/hud.js')).HUD;
  // bodies: the sizes and the real cars' numbers are the catalogue's; nothing is loaded
  const SF = (await imp('src/sf.js')).createSF({ load() { } }); await SF.ready; P.G.SF = Object.assign(Object.create(SF), { load: () => new Promise(() => { }), use() { }, drop() { }, tick() { } });
  P.G.buildCar = (type, tint, model) => { let id = model && model.startsWith('sf-') ? SF.resolve(model.slice(3)) : null; if (!id && !g.CAR[type].proc) { const stock = g.CAR[type].model, l = SF.stock(model && !model.startsWith('sf-') ? model : stock[Math.floor(Math.random() * stock.length)]); id = l[Math.floor(Math.random() * l.length)]; }
    const e = id && SF.byId(id) || { L: 1.7, W: 0.6, H: 1.1, r: 0.33 }, grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); P.G.scene.add(grp); return { g: grp, body, L: e.L, W: e.W, H: e.H, wr: e.r, model: id ? 'sf-' + id : '', wheels: [], mats: [], allMats: [], two: g.CAR[type].proc ? { kind: type } : null }; };
  P.G.player = { pos: new THREE.Vector3(), rotY: 0, inCar: null, ride: null, dead: false, health: 100, rig: { g: new THREE.Group(), body: new THREE.Group() }, air: 0, vy: 0, speed: 0, arsenal: {}, weapon: 0, stats: {} };
  P.G.save = given.save || { money: 1500, rep: 0, stats: {}, upgrades: {}, garage: [], boats: [], flags: {} }; P.G.online = online; if (online) N.NET.server = 'local';
  P.G.running = true; P.G.paused = false; const evs = P.mods.get('src/events.js'); P.G.bus = evs.bus || { emit: evs.emit, on: evs.on };
  const cloneCar = (v, x, z, rot) => new g.Vehicle(v.type, x, z, rot, v.tint, v.m.model);
  const names = ['addRamp', 'Vehicle', 'vehicles', 'player', 'drivePhysics', 'carHitWorld', 'settleCar', 'damageCar', 'heightAt', 'focusPos', 'scene', 'camera', 'polys', 'addPoly', 'CAR', 'CAR_TINTS', 'cam', 'keys', 'save', 'bus', 'SF', 'NATURE', 'weather', 'notify', 'big', 'sfx', 'clock', 'carCircles', 'collideCircle', 'launchCar', 'smoke'];
  ctx.THREE = THREE; for (const k of names) Object.defineProperty(ctx, k, { get: () => g[k], set: v => { P.G[k] = v; }, configurable: true, enumerable: true });
  for (const k of ['simTime', 'hour', 'online', 'running', 'paused', 'nightAmount']) Object.defineProperty(ctx, k, { get: () => P.G[k] ?? g[k], set: v => { P.G[k] = v; }, configurable: true });
  Object.assign(ctx, { cloneCar, tone() { }, bodyWhenLoaded() { }, persist() { }, SKY: { lock: false, hour: 12, weather: 'clear' }, peds: [], renderer: nothing, sky: null, noise() { }, canvasTex: () => new THREE.Texture() });
  P.G.nightAmount = 0; P.G.simTime = 0; P.G.peds = ctx.peds;
  for (const k of ['big', 'results', 'hint', 'bar']) { const f = HUD[k]; HUD[k] = function (...a) { if (k === 'big') tell('BIG')(...a.slice(0, 2)); else if (k === 'results') tell('card')(a[0], a[2].map(r => `${r.n} ${r.v}`).join(', ')); else G.hud[k] = a; return f.apply(this, a); }; }
  const G = { P, g, ctx, C, W, GM, N, HUD, SF, THREE, page, said, warned, imp, hud: {}, pilot: null, errors: 0, hz,
    press: k => page.press(k),
    car(type, x, z, rot, model, tint) { const v = new g.Vehicle(type, x, z, rot, tint, model); v.mine = v.keep = true; v.driver = 'player'; g.player.inCar = v; g.player.pos.copy(v.pos); return v; },
    state() { const p = g.player, v = p.inCar; return { x: (v || p).pos.x, y: (v || p).pos.y, z: (v || p).pos.z, r: v ? v.rotY : p.rotY, spd: v ? v.vel.length() : 0, hp: p.health, dead: p.dead ? 1 : 0, car: v ? { type: v.type, tint: 0, model: v.m.model, p: v.pitch, rl: v.roll, dead: v.dead, dim: [v.spec.L / 2, v.spec.W / 2, v.spec.H / 2] } : null }; },
    async frame(dt = 1 / hz) {
      P.G.simTime = g.simTime + dt; await C.step(dt * 1000); if (P.G.CARG === undefined) void g.CARG; P.G.CARG = GM.inside ? 21 : 9.81; // (as frame() has it)
      const v = g.player.inCar; if (v && !v.dead) { const q = G.pilot ? G.pilot(v, dt) || {} : {}; g.drivePhysics(v, q.thr || 0, q.steer || 0, false, !!q.hand, dt); g.carHitWorld(v); g.settleCar(v, dt); g.player.pos.copy(v.pos); g.player.rotY = v.rotY; }
      g.updateVehicles(dt); GM.update(dt); if (online && (G.sendT = (G.sendT || 0) + dt) >= 0.1) { G.sendT = 0; N.sendState(G.state(), ''); }
    },
    async run(secs, each) { const n = Math.round(secs * hz); for (let i = 0; i < n; i++) { await G.frame(); if (each && each(i / hz) === false) return i / hz; } return secs; },
    async enter(id) { const gi = W.DEFS.garageOf(id), d = W.DEFS.bayDoor(gi.G, gi.bay); if (!g.player.inCar) G.car('sports', d.x, d.z, d.rot); const v = g.player.inCar; v.pos.set(d.x, 0, d.z); if (online) N.sendState(G.state(), ''); W.enter(id); await G.run(1.5); return GM.inside === id; },
  };
  GM.init(); return G;
}
