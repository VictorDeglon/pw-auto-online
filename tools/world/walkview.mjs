// The coast's walks, curbs, curb paint and kit materials close up, by themselves, in a headless browser: a short street with Poway's sidewalk (src/world/towns/coast/walkway.js), red, yellow, green and bare curb, one stretch broken, and
// a row of panels and posts in the kit's materials behind it, each beside the same one without src/world/towns/coast/depth.js. Quick: no sky, no trees, no town.
//   node tools/world/walkview.mjs --out DIR [--w --h --limit s] [--inland]      name:px,py,pz,tx,ty,tz[,hour[,fov]] ...    x along the curb 0..24, the street at z > 0, the walk at z < 0. --inland: no sand
import { mkdirSync } from 'fs'; import { join, resolve } from 'path'; import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), w = +take('--w', 960), h = +take('--h', 540), limit = +take('--limit', 200), inland = has('--inland'); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, inland })}</script><script type="module" src="/tools/world/walkview.page.js"></script>`, { w, h, limit });
for (const v of args) { const [n, a] = v.split(':'), r = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
