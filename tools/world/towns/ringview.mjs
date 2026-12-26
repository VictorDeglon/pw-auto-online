// A place of the ring drawn by a headless browser with the game's own materials, sky, reflections, wear and glow, on its real slopes, with the streets, lots and planted
// ground round it painted flat from the map (no trees, no cars: those are the game's). About a minute for four pictures, on a machine without a graphics card.
//   node tools/world/towns/ringview.mjs ring/PLACE --out DIR [--w 1280 --h 760 --limit 280] [--round 120] name:px,up,pz,tx,ty,tz[,hour[,fov[,wet]]] ...
// px, pz, tx, tz: metres from the place's x, z; up, ty: metres over the ground there. --round M: neighbours whose own ground comes this near are drawn too.
import { mkdirSync, writeFileSync, existsSync } from 'fs'; import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
import { openPage, importmap } from '../../viewer.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const OUT = resolve(take('--out', '.')), w = +take('--w', 1280), h = +take('--h', 760), limit = +take('--limit', 280), round = +take('--round', 120), who = args.shift(); mkdirSync(OUT, { recursive: true }); mkdirSync(join(ROOT, 'build/cache'), { recursive: true });
const { openRingLand } = await import('./ringland.mjs'), L = await openRingLand(), { TOWNS } = await L.mod('src/world/towns/index.js'), [id, pl] = who.split('/'), T = TOWNS.find(t => t.id === id), P = T && T.places.find(p => p.id === pl); if (!P) { console.log('no such place; there are:', (T ? T.places : []).map(p => p.id).join(' ')); process.exit(1); }
const R = Math.min(420, P.r + 60), N = 2 * Math.ceil(R / 3) + 1, st = 2 * R / (N - 1), H = [], x0 = P.x - R, z0 = P.z - R; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H.push(+L.at(x0 + i * st, z0 + j * st).toFixed(3));
const far = [], FN = 81, FS = 90; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = P.x + (i - 40) * FS, z = P.z + (j - 40) * FS; far.push(+(L.at(x, z)).toFixed(1)); }
const C = []; const cn = 256; for (let j = 0; j < cn; j++) for (let i = 0; i < cn; i++) { const q = L.photo(x0 + (i + .5) / cn * 2 * R, z0 + (j + .5) / cn * 2 * R); C.push(q[0] * 255 | 0, q[1] * 255 | 0, q[2] * 255 | 0); }
const near = f => { for (let i = 0; i < f.length; i += 2) if (Math.abs(f[i] - P.x) < R + 60 && Math.abs(f[i + 1] - P.z) < R + 60) return true; return false; }, M = L.map(P.x, P.z, R + 60);
writeFileSync(join(ROOT, 'build/cache/ringview.json'), JSON.stringify({ x0, z0, st, N, H, FN, FS, far, cn, C, R, roads: M.roads.filter(r => near(r.p)), lots: [...M.lots, ...(T.lots || [])].filter(near), flats: M.flats.filter(near) }));
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, id, place: pl, round })}</script><script type="module" src="/tools/world/towns/ringview.page.js"></script>`, { w, h, limit });
for (const v of args) { const k = v.indexOf(':'), n = v.slice(0, k), a = v.slice(k + 1), r = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
