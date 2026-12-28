// Trees, turf and a pond by themselves, drawn in a headless browser with the game's own code (src/nature, src/world/lakes.js)
// in about a minute: for working on bark, grass, water and banks without loading the map.
//   node tools/nature/natureview.mjs --out DIR [--sp oak,birch:2@8/-46/1.2] [--month 6] [--scrub] [--hills] [--press: tyre and foot tracks on the lawn] [--kept: Rancho Bernardo's lawn (src/nature/kept.js) from x = -30 to 0, with a drive, a walk, a bed and a tree's ring cut into it] [--w --h --limit s] name:px,pz,up,tx,tz,ty[,hour[,fov]] ...
// The place (natureview.page.js): a yard's lawn west of x = 0, a playing field east of it, a pond of 60 x 44 m at (0, -70), the trees in a
// row along z = 0 from x = -12, 6 m apart, or where you say (species:variant@x/z/scale; wild ground is north of z = -38); with --scrub, every bush of the hills and the yards west
// of the pond, nine kinds to a row, the rows at z = -58, -69 and -80, from x = -40 going west. px,pz stands `up` metres over the ground and looks at tx,tz, `ty` over it.
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const hl = args.indexOf('--hills'), hills = hl >= 0 && !!args.splice(hl, 1); const pr = args.indexOf('--press'), press = pr >= 0 && !!args.splice(pr, 1); const kl = args.indexOf('--kept'), kept = kl >= 0 && !!args.splice(kl, 1); const sc = args.indexOf('--scrub'), scrub = sc >= 0 && !!args.splice(sc, 1); const OUT = resolve(take('--out', '.')), w = +take('--w', 1100), h = +take('--h', 700), limit = +take('--limit', 150), month = +take('--month', 6), rocks = take('--rocks', ''), sp = take('--sp', 'eucalyptus,sycamore,pepper'), views = args.filter(a => a.includes(':')); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, scrub, hills, press, kept, month, rocks, sp: sp.split(',').filter(Boolean) })}</script><script type="module" src="/tools/nature/natureview.page.js"></script>`, { w, h, limit });
for (const v of views) { const [n, a] = v.split(':'), r = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
