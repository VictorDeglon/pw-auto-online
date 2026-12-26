// A town's place on its real land, drawn in a headless browser with the game's own ground, lake, plants, granite, light and materials:
//   ~/…/turn.sh node tools/towns/north/look.mjs north/PLACE | @x,z  [--out DIR] [--w --h] [--limit s] [--near 160] [--plants 620] [--bare] name:px,up,pz,tx,ty,tz[,hour[,fov]] ...
// px,pz and tx,tz are metres from the place (or from x,z); `up` and `ty` are over the ground there (or over the lake). --near: which other places of the town are built
// too; --plants: how far out the hills are planted; --bare: no plants. The land comes from land.mjs beside this: near you every 0.95 m, the hills round it from the game's
// height grid. It isn't the game: no roads, houses or people, and what the game does to its ground close up (bumps, tyre marks) is missing.
import { mkdirSync, writeFileSync } from 'fs'; import { join, resolve } from 'path'; import { openPage, importmap } from '../../viewer.mjs'; import { openLand, three, mod, CACHE } from './land.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, flag = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', '.')), w = +take('--w', 1200), h = +take('--h', 700), limit = +take('--limit', 285), near = +take('--near', 160), plants = +take('--plants', 620), bare = flag('--bare'), who = args.shift(), views = args.filter(a => a.includes(':')); mkdirSync(OUT, { recursive: true });
await three(); const L = await openLand(), { TOWNS } = await mod('src/world/towns/index.js'); let P;
if (who[0] === '@') { const [x, z] = who.slice(1).split(',').map(Number); P = { x, z }; } else { const [t, p] = who.split('/'), T = TOWNS.find(q => q.id === t); P = T.places.find(q => q.id === p); if (!P) throw new Error('no place ' + who); }
const cx = Math.round(P.x), cz = Math.round(P.z), D = L.D, inR = (x, z, r) => Math.abs(x - cx) < r && Math.abs(z - cz) < r, id = String(process.pid), save = (n, a) => writeFileSync(join(CACHE, 'look_' + n), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
// the land: near you on a fine grid, the hills on a coarse one; heights in floats
const N = 400, R = 190, FN = 460, FR = 3680, grid = (n, r, f) => { const a = new Float32Array((n + 1) * (n + 1)); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) a[j * (n + 1) + i] = f(cx - r + i * 2 * r / n, cz - r + j * 2 * r / n); return a; };
save('near.bin', grid(N, R, L.at)); save('far.bin', grid(FN, FR, (x, z) => L.at(x, z)));
const pic = (n, r) => { const a = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = L.photo(cx - r + (i + 0.5) * 2 * r / n, cz - r + (j + 0.5) * 2 * r / n), k = (j * n + i) * 4; a[k] = c[0] * 255; a[k + 1] = c[1] * 255; a[k + 2] = c[2] * 255; a[k + 3] = 255; } return a; };
const PR = plants + 330; save('photo.bin', pic(1000, PR)); save('hills.bin', pic(1840, FR));
const bk = [], BS = 20, bn = Math.ceil(2 * plants / BS), bi = new Uint8Array(bn * bn); for (let j = 0; j < bn; j++) for (let i = 0; i < bn; i++) { const b = L.biome(cx - plants + (i + 0.5) * BS, cz - plants + (j + 0.5) * BS); let k = bk.indexOf(b); if (k < 0) k = bk.push(b) - 1; bi[j * bn + i] = k; } save('biome.bin', bi);
const poly = p => { for (let i = 0; i < p.length; i += 2) if (inR(p[i], p[i + 1], PR)) return true; return false; }, T = D.trees, tr = []; for (let i = 0; i < T.length; i += 4) if (inR(T[i], T[i + 1], plants)) tr.push(T[i], T[i + 1], T[i + 2], T[i + 3]);
const small = { trees: tr, buildings: D.buildings.filter(b => inR(b[2][0], b[2][1], PR)), roads: D.roads.filter(r => poly(r[3])), areas: D.areas.filter(a => poly(a[1]) || a[1].length > 60 && a[0] === 0 && inR(a[1][0], a[1][1], 1600)), houses: (D.houses || []).filter(q => inR(q[0], q[1], PR)), aerial: D.aerial, origin: D.origin };
writeFileSync(join(CACHE, 'look.json'), JSON.stringify({ cx, cz, N, R, FN, FR, PR, plants, bare, near, w, h, who: P.id || '', biome: { bk, BS, bn }, D: small, y: L.at(P.x, P.z) })); void id;
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script type="module" src="/tools/towns/north/look.page.js"></script>`, { w, h, limit });
for (const v of views) { const [n, a] = v.split(':'), r = await V.ev(`shoot(${a})`); await V.shot(join(OUT, n + '.jpg')); V.log(n, JSON.stringify(r)); }
V.quit(0);
