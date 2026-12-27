// Surfaces and lamps by themselves, drawn in a headless browser with the game's own sky, reflections, wear and glow, in about a minute:
// a wall with every house lamp on it, the materials of src/patina.js on balls and boxes, a car, two street lamps.
//   node tools/world/matview.mjs --out DIR [--w --h --limit s] [--plain] [--car FILE.glb] name:px,py,pz,tx,ty,tz[,hour[,wet[,fov]]] ...
// --town ID/PLACE draws that place of src/world/towns/ID.js instead of the wall, on flat ground, its x, z at the middle (0, 0); --yard M paves M metres round it.
// --road concrete|asphalt draws four lanes of freeway instead, running north (-z) from (0, 0).
// --plain leaves src/patina.js out, to see what it does. The wall stands along z = 0 from x = -8 to 8, its lamps 1.9 m up from x = -7, 2 m apart; the balls and boxes in front
// of it at z = 2.4 from x = -6.4, 1.6 m apart (the order of STYLES), the car at (3, 7), the street lamps at x = -9 and 9, z = 6.
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), w = +take('--w', 1280), h = +take('--h', 760), limit = +take('--limit', 170), car = take('--car', '1965-ford-mustang-7e93cc.glb'), plain = has('--plain'), town = take('--town', ''), yard = +take('--yard', 0), road = take('--road', ''); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, car, plain, town, yard, road })}</script><script type="module" src="/tools/world/matview.page.js"></script>`, { w, h, limit });
for (const v of args) { const [n, a] = v.split(':'), r = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
