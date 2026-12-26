// The ground, streets and lots the ring's viewers stand on, in Node: Poway's own map in the middle, the county's tiles (assets/world/t) outside it.
//   const L = await openRingLand();  L.at(x, z), L.photo(x, z) -> [r, g, b] 0..1, L.map(x, z, r) -> { roads: [{ t, w, p }], lots, flats }, L.mod(file)
import { existsSync } from 'fs'; import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export async function openRingLand() {
  const dir = ['tools/towns/north', 'build/peek/s2'].map(d => join(ROOT, d)).find(d => existsSync(join(d, 'outerland.mjs'))); if (!dir) throw new Error('no land.mjs and outerland.mjs (the north town\'s viewer: tools/towns/north)');
  const at = f => pathToFileURL(join(dir, f)).href, { openLand, three, mod } = await import(at('land.mjs')); await three(); const O = await (await import(at('outerland.mjs'))).openOuter(), L = await openLand({ outer: O }), D = L.D;
  return { ...L, mod, map(x, z, r) { const hit = p => { for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i] - x) < r && Math.abs(p[i + 1] - z) < r) return true; return false; }, o = { roads: [], lots: [], flats: [] };
    for (const q of D.roads) if (hit(q[3])) o.roads.push({ t: q[1], w: q[2], p: q[3] }); for (const a of D.areas) if (hit(a[1])) (a[0] === 2 ? o.lots : o.flats).push(a[1]);
    const seen = new Set(); for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const X = x + a, Z = z + b, k = Math.floor(X / 2000) + ',' + Math.floor(Z / 2000), t = seen.has(k) ? null : O.tile(X, Z); seen.add(k); if (!t) continue; for (const q of t.roads) if (hit(q[3])) o.roads.push({ t: q[1], w: q[2], p: q[3] }); for (const q of t.areas) if (hit(q[1])) (q[0] === 2 ? o.lots : o.flats).push(q[1]); } return o; } };
}
