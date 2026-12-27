// The coast by itself, drawn in a headless browser with the game's own sky, air, reflections and glow: the map's real ground and its photo, shaped by the shoreline,
// the game's own ground, turf, brush, streets and houses on it, the sea and the beach of src/world/towns/coast, and any of the coast's places.
//   node tools/world/coastview.mjs --at X,Z --out DIR [--places a,b] [--r 1600] [--w --h --limit s] name:px,py,pz,tx,ty,tz[,hour[,fov[,fog[,time[,wind]]]]] ...
// px, pz, tx, tz: metres east and south of --at. py, ty: metres over the sea, or over the ground there with a + before them. fog 0..1. time: seconds, to catch a wave.
// --axis UX,UZ: px, pz are then metres along that direction and to its right (a pier's s and t), tx, tz too. --bare leaves out houses and roads, --nograss turf and brush; --houses 130: how far out houses are built. Through turn.sh, in the background.
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
import { townCode } from './coastcode.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), w = +take('--w', 1280), h = +take('--h', 720), limit = +take('--limit', 280), at = take('--at', '-32661,-25876').split(',').map(Number), places = take('--places', ''), r = +take('--r', 1600), bare = has('--bare'), houses = +take('--houses', 130), grass = !has('--nograss'), axis = take('--axis', '1,0').split(',').map(Number); mkdirSync(OUT, { recursive: true }); const TC = bare ? null : townCode();
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, at, places, r, bare, axis, houses, grass })}</script>${bare ? '' : `<script type="module">${TC.imports}\nwindow.buildTown = async E => {${TC.body}\n};</script>`}<script type="module" src="/tools/world/coastview.page.js"></script>`, { w, h, limit });
for (const v of args) { const k = v.indexOf(':'), n = v.slice(0, k), a = v.slice(k + 1).split(',').map(s => JSON.stringify(s)).join(','); try { const q = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(q)); } catch (e) { V.log(n, 'failed', e.message.slice(0, 600)); } }
V.quit(0);
