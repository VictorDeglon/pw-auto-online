// A person by themselves in the game's own light (sky, sun, reflections, tone and glow), drawn in a headless browser in about a minute:
//   node tools/humans/peopleview.mjs --out DIR [--file assets/humans/hero/marco.glb] [--w --h --limit s] [--plain] name:shot[,hour[,yaw]] ...
// shot: chest, face, eye, full, back, hands. yaw turns the person (degrees). --plain leaves src/people/looks.js out, to see what it does. Prints triangles, draws and texture memory.
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), file = take('--file', 'assets/humans/hero/marco.glb'), w = +take('--w', 640), h = +take('--h', 800), limit = +take('--limit', 170), plain = has('--plain'); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, file, plain })}</script><script type="module" src="/tools/humans/peopleview.page.js"></script>`, { w, h, limit });
for (const v of args) { const [n, a] = v.split(':'), [shot, hour = 15.5, yaw = 0] = a.split(','), r = await V.ev(`shoot('${shot}', ${+hour}, ${+yaw})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
