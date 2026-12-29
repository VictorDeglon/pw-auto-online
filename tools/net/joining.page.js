// The page side of tools/net/joining.mjs: the game's real menus, network code and other-player code with a made-up world
// (flat ground, one street, stick people) instead of the town. window.G is what the tests look at.
//   ?rejoin=ms  how long a lost connection is tried for (45 s in the game)
//   ?cash=n     a save with money in it, and the real cloud save (src/online/cloud.js)
//   ?build=ms   how long the ground where you arrive takes to be built      ?at=x,z,rot   where this player last was online
const Q = new URLSearchParams(location.search);
if (Q.get('at')) { const [x, z, r] = Q.get('at').split(',').map(Number); try { if (!localStorage.getItem('jt-at')) localStorage.setItem('jt-at', JSON.stringify({ x, z, rot: r || 0 })); } catch (e) { } }
import * as THREE from 'three';
import * as SHELL from '/src/ui/shell.js';
import { NET, ACCOUNT, sendState } from '/src/online/net.js';
import { ctx } from '/src/ctx.js';
import { HUMANS } from '/src/humans.js';
import { initRemotes, updateRemotes, clearRemotes, syncRemotes, REMOTES } from '/src/online/remote.js';
import { initAccount } from '/src/ui/account.js';
import { COVER } from '/src/ui/cover.js';
import * as CLOUD from '/src/online/cloud.js';
const AR = await import('/src/arrival.js').catch(() => null), $ = id => document.getElementById(id); // (no arrival.js: the game as it was, for the numbers before)
const G = window.G = { NET, ACCOUNT, REMOTES, COVER, running: false, paused: false, online: false, starts: [], notes: [], seen: [], pos: { x: 0, y: 0, z: 0 }, rot: 0, control: false, moved: 0, builds: 0 };
const HOME = { x: 5, z: 40, rot: Math.PI / 2 }, SOLO = { x: -900, z: 300, rot: 0 }, T = window.__t;
const store = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const spot = mode => { const s = mode === 'online' ? store('jt-at') : SOLO; return s ? { ...s } : { ...HOME, first: true }; };
Object.assign(G.pos, { x: SOLO.x, z: SOLO.z });
if (+Q.get('rejoin') && NET.limits) NET.limits.rejoin = +Q.get('rejoin');
HUMANS.ready = true; HUMANS.player = 'Male_Adult_18';
class Ped { constructor(x, z, o) { this.pos = new THREE.Vector3(x, 0, z); this.look = o.look; this.rotY = 0; this.state = 'walk'; this.rig = { g: new THREE.Group(), human: false }; scene.add(this.rig.g); G.seen.push({ t: performance.now(), x, z, avatar: o.look.avatar, p: this }); } remove() { this.removed = true; scene.remove(this.rig.g); } }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 2000);
Object.assign(ctx, { THREE, scene, camera, Ped, notify: t => G.notes.push(String(t).replace(/<[^>]+>/g, '')), CAR: {} });
initRemotes();
const state = () => ({ x: G.pos.x, y: G.pos.y, z: G.pos.z, r: G.rot, spd: 0, hp: 100, w: '', dead: 0, shots: 0, car: null });
let builtAt = 0; const buildMs = +(Q.get('build') || 0), built = () => !buildMs || (builtAt && performance.now() - builtAt > buildMs);
const ARRIVE = G.ARRIVE = AR ? AR.createArrival({ cover: COVER, spot, home: () => ({ ...HOME }), built: sp => sp.home || built(), build: () => { G.builds++; if (!builtAt) builtAt = performance.now(); }, limit: +(Q.get('limit') || 0) || undefined,
  ok: (x, z) => Math.abs(x) > 4, others: () => [...NET.players.values()].filter(p => p.p).map(p => p.p), ground: () => 0, view: () => { } }) : null;
function place(sp) { Object.assign(G.pos, { x: sp.x, z: sp.z }); G.rot = sp.rot; T.mark('placed'); }
function play(on) { SHELL.hideMenu(); G.online = on; G.running = true; G.paused = false; }
async function startOnline(sid, name) {
  G.starts.push('online:' + sid); T.mark('joined');
  if (!ARRIVE) { clearRemotes(); syncRemotes(); play(true); place(spot('online')); sendState(state()); T.mark('control'); G.control = true; return; }
  const ok = await ARRIVE.enter(sp => { syncRemotes(); play(true); place(sp); sendState(state()); }); if (ok) { T.mark('control'); G.control = true; }
}
async function startOffline() {
  G.starts.push('solo');
  if (!ARRIVE) { play(false); place(spot('solo')); T.mark('control'); G.control = true; return; }
  if (!ARRIVE.begin('solo', { back: () => ARRIVE.cancel() })) return; const ok = await ARRIVE.enter(sp => { play(false); place(sp); }); if (ok) { T.mark('control'); G.control = true; }
}
const keep = () => { if (G.online && G.running) try { localStorage.setItem('jt-at', JSON.stringify({ x: G.pos.x, z: G.pos.z, rot: G.rot })); } catch (e) { } };
function gone() { if (!G.online || NET.server) return; clearRemotes(); G.online = G.running = G.paused = false; }
async function toMenu(scr) { if (ARRIVE) ARRIVE.cancel(); keep(); G.control = false; if (G.online) { await SHELL.leaveServer(); clearRemotes(); G.online = false; } G.running = false; SHELL.showMenu(scr); T.mark('menu', true); }
G.toMenu = toMenu; G.keep = keep; G.state = state; G.walk = (dx, dz) => { G.pos.x += dx; G.pos.z += dz; };
let last = performance.now(); (function loop() { requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (ARRIVE && ARRIVE.tick(dt)) return; if (!G.running) return; updateRemotes(dt); scene.updateMatrixWorld(); })();
setInterval(() => { if (G.running && G.online) sendState(state()); }, 66);
SHELL.initShell({ THREE, gfx: { id: 'high', pick: 'high' }, ready: () => true, state, startOnline, startOffline, toMenu, toMenuScreen: n => SHELL.openScreen(n), wear: async () => true, cheat: () => false, credits() { }, arrive: ARRIVE, gone, playing: () => G.running, resume: () => { SHELL.hideMenu(); G.paused = false; },
  closet: { money: () => 0, spend: () => false, ach: () => false, level: () => 1, wardrobe: () => ({ owned: {}, look: '' }), persist() { } }, blur: () => true, setBlur() { }, voices: () => true, setVoices() { }, fps: () => 60, setFps() { }, notify() { }, look: () => 3, setLook() { }, sens: () => 1, setSens() { }, sky: () => ({}), setSky() { }, weathers: () => [], });
// ?cash=n: this computer has a save with that much money, kept as the game keeps it (index.html, persist); signing in loads the account's, which starts the page again
const SAVE = 'pw-auto-online-v3'; G.save = store(SAVE) || { money: +(Q.get('cash') || 0) }; G.CLOUD = CLOUD;
const persist = () => { if (!Q.get('cash') || CLOUD.restarting) return; G.save.savedAt = Date.now(); localStorage.setItem(SAVE, JSON.stringify(G.save)); }; persist(); addEventListener('pagehide', persist);
initAccount({ notify() { }, afterCreate: async () => { if (Q.get('cash')) await CLOUD.push(true); }, afterSignIn: async () => { if (Q.get('cash')) await CLOUD.afterSignIn(); } });
$('play').disabled = false; $('play').addEventListener('click', () => startOffline());
SHELL.bootDone('Welcome to Poway'); G.ready = true;
