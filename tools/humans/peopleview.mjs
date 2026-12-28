// A person by themselves in the game's own light (sky, sun, reflections, tone and glow), drawn in a headless browser in under a minute:
//   node tools/humans/peopleview.mjs --out DIR [--file assets/humans/hero/marco.glb] [--w --h --limit s] [--plain] [--hold FILE] name:shot[,hour[,yaw]] ...
// shot: chest, face, eye, mouth, full, back, hands. yaw turns the person (degrees). --plain leaves src/people/looks.js out, to see what it does. Prints triangles, draws and texture memory.
// moves=walk@1.4+aim@0+run@4[,hour[,yaw[,far[,height looked at[,fov]]]]] in place of a shot: a row of him doing those things, by the game's own code (src/humans.js; what a thing is: moves() in peopleview.page.js).
// --hold FILE: afterwards it keeps the page and does each line of FILE, those already in it first, then those added: more shots, "reload" (the shaders and the .glb read anew from disk), "js ..." or "quit". For trying things without queueing again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), hold = take('--hold', ''), file = take('--file', 'assets/humans/hero/marco.glb'), w = +take('--w', 640), h = +take('--h', 800), limit = +take('--limit', 170), plain = has('--plain'); mkdirSync(OUT, { recursive: true }); if (hold && !existsSync(hold)) writeFileSync(hold, '');
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, file, plain })}</script><script type="module" src="/tools/humans/peopleview.page.js"></script>`, { w, h, limit });
const shoot = async v => { const c = v.indexOf(':'), n = v.slice(0, c), a = v.slice(c + 1), [shot, hour = 15.5, yaw = 0, far = 0, at = 0, fov = 0] = a.split(','); try { const r = await V.ev(shot.startsWith('moves=') ? `moves('${shot.slice(6).replace(/\+/g, ',')}', 2.3, ${+hour}, ${+yaw}, { far: ${+far}, at: ${+at}, fov: ${+fov} })` : `shoot('${shot}', ${+hour}, ${+yaw})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); } catch (e) { V.log(n, 'failed:', String(e).slice(0, 600)); } };
for (const v of args) await shoot(v);
if (hold) { V.log('holding', hold); for (let at = 0; ;) { await new Promise(r => setTimeout(r, 300)); const L = readFileSync(hold, 'utf8').split('\n').slice(0, -1);
  for (; at < L.length; at++) { const s = L[at].trim(); if (!s) continue; if (s === 'quit') { V.quit(0); await new Promise(() => {}); } try { if (s === 'reload') V.log(await V.ev('reload().then(JSON.stringify)')); else if (s.startsWith('js ')) V.log(await V.ev(s.slice(3))); else for (const v of s.split(/\s+/)) await shoot(v); } catch (e) { V.log('failed:', String(e).slice(0, 900)); } V.log('did', at + 1); } } }
V.quit(0);
