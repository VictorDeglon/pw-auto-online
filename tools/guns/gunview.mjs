// The guns photographed: close up, in the game's own sky, reflections, scanned scratches and grading, in a headless browser, about a minute.
//   node tools/guns/gunview.mjs --out DIR [--w --h --limit s] [--low] name:gun[+att],yaw,pitch,dist[,z,y[,hour[,fov[,copy[,held]]]]] ...
//     yaw 90 its left side, -90 its right, 0 from the front, 180 from behind; dist in metres from the point z, y of the gun (default its middle)
//     att: a letter and a number each: b barrel, m muzzle, o sight, g grip, l side rail, x magazine, s stock, f finish, as in o3m1s2      hour: 13 day, 18.2 dusk, 22 night under a lamp, -1 indoors
// --low draws them as Low and Potato do: no scans, no reflections of the sky.
import { mkdirSync } from 'fs'; import { join, resolve } from 'path'; import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', 'build/guns')), w = +take('--w', 1280), h = +take('--h', 760), limit = +take('--limit', 200), low = has('--low'); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0;background:#000}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, low })}</script><script type="module" src="/tools/guns/gunview.page.js"></script>`, { w, h, limit });
for (const v of args) { const i = v.indexOf(':'), n = v.slice(0, i), a = v.slice(i + 1).split(','), r = await V.ev(`shoot(${JSON.stringify(a[0])}, ${a.slice(1).join(', ')})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
