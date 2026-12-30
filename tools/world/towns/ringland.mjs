// The ground, streets and lots the ring's viewers stand on, in Node: Poway's own map in the middle, the county's tiles (assets/world/t) outside it.
//   L.houses(x, z, r) -> the map's own buildings there, [[height, kind, [x, z, ...]], ...]
//   const L = await openRingLand();  L.at(x, z), L.photo(x, z) -> [r, g, b] 0..1, L.map(x, z, r) -> { roads: [{ t, w, p }], lots, flats }, L.mod(file)
import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export async function openRingLand() {
  const dir = join(ROOT, 'tools/world/towns');
  const at = f => pathToFileURL(join(dir, f)).href, { openLand, three, mod } = await import(at('land.mjs')); await three(); const O = await (await import(at('outerland.mjs'))).openOuter(), L = await openLand({ outer: O }), D = L.D; for (const [f, n] of [['stadium', 'stadiumLand'], ['sportspark', 'sportLand']]) { /* (ring.js: land) */ const q = (await mod('src/world/towns/ring/' + f + '.js'))[n]; for (let j = 0; j < L.gh; j++) for (let i = 0; i < L.gw; i++) { const p = L.inv(i * 12.8, j * 12.8); if (p[0] > q.box[0] && p[1] > q.box[1] && p[0] < q.box[2] && p[1] < q.box[3]) L.HG[j * L.gw + i] = q.h(p[0], p[1], L.HG[j * L.gw + i]); } } // (ground a town makes level: `land` in src/world/towns/index.js)
 
  return { ...L, mod, houses(x, z, r) { const S = new Set(), near = p => { for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i] - x) < r && Math.abs(p[i + 1] - z) < r) return true; return false; }; for (const b of D.buildings) if (near(b[2])) S.add(b); for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) { const t = O.tile(x + a, z + b); if (t) for (const q of t.blds) if (near(q[2])) S.add(q); } return [...S]; },
    map(x, z, r) { const hit = p => { for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i] - x) < r && Math.abs(p[i + 1] - z) < r) return true; return false; }, o = { roads: [], lots: [], flats: [] };
    for (const q of D.roads) if (hit(q[3])) o.roads.push({ t: q[1], w: q[2], p: q[3] }); for (const a of D.areas) if (hit(a[1])) (a[0] === 2 ? o.lots : o.flats).push(a[1]);
    const seen = new Set(); for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const X = x + a, Z = z + b, k = Math.floor(X / 2000) + ',' + Math.floor(Z / 2000), t = seen.has(k) ? null : O.tile(X, Z); seen.add(k); if (!t) continue; for (const q of t.roads) if (hit(q[3])) o.roads.push({ t: q[1], w: q[2], p: q[3] }); for (const q of t.areas) if (hit(q[1])) (q[0] === 2 ? o.lots : o.flats).push(q[1]); } return o; } };
}
