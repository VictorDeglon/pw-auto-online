// Where turf, brush, wild grass and bare ground lie, anywhere in the world. The core has one map of it, made as the game loads
// (buildCoverMap, groundcover.js); each 2 km tile of the outer world gets its own when its photo is in. The grass and the brush are
// worked out on the GPU from one texture round you, so out there (and near the core's edge) a window is put together from both, 1.5 km
// across, a few rows a frame, and handed over once it is whole. Toward the sea the ground is sand and what grows on it is short.
//   const LC = createLandCover({ THREE, core, bounds, biome, slopeAt, heightAt, sea, clear: () => polygons where nothing grows, ready })
//   LC.add(tile, image)   tile: { k, x0, z0, roads, blds, areas }   LC.drop(tile)
//   LC.at(x, z)           [lawn, brush, dry, tall] 0..255, or null where nothing is known yet     LC.landAt(x, z)   the land use there: yard, park, urban, lawn lot
//   LC.update(x, z, ms)   once a frame; ready(cover) when the grass should read another map
import { buildCoverMap } from './groundcover.js';

const SIZE = 2000, MPP = 4, WIN = 384, EDGE = 360;
// how the sea and the shore change what the photo says: [turf, brush, wild grass, bare ground kept]
const SHORE = { water: [0, 0, 0, 0], beach: [0, 0, 0, 0.12], marsh: [1, 0.2, 0.9, 0.3], maritime: [1, 1, 0.7, 1], torreypine: [1, 0.9, 0.55, 1] };
// how tall wild grass and turf stand there, of what they do inland: salt wind and thin sandy soil
export const COAST_SHORT = { beach: 0.3, maritime: 0.5, torreypine: 0.5, marsh: 0.7 };

export function createLandCover({ THREE, core, bounds, biome, slopeAt, heightAt, sea = -1e9, bare = null, clear = () => [], ready }) { // bare(x, z): nothing grows there, whatever the photo says (the beaches, spot by spot: many are narrower than a biome's cell)
  const tiles = new Map(), key = (x, z) => Math.floor(x / SIZE) + ',' + Math.floor(z / SIZE), B = bounds;
  const inCore = (x, z, m = 0) => x >= B[0] + m && x <= B[2] - m && z >= B[1] + m && z <= B[3] - m;
  const at = (x, z) => { if (core && inCore(x, z)) return core.at(x, z); const t = tiles.get(key(x, z)); return t && t.c ? t.c.at(x, z) : null; };
  const landOf = c => (x, z) => { const i = Math.floor((x - c.x0) / c.mpp), j = Math.floor((z - c.z0) / c.mpp); return !c.land || i < 0 || j < 0 || i >= c.W || j >= c.H ? null : c.land.subarray((j * c.W + i) * 4, (j * c.W + i) * 4 + 4); }, landAt = (x, z) => { const c = core && inCore(x, z) ? core : (tiles.get(key(x, z)) || {}).c; return c ? (c.landAt ||= landOf(c))(x, z) : null; };
  // ---- a tile's own map
  let chain = Promise.resolve();
  function add(t, img) {
    const e = { t, c: null, dead: false }; tiles.set(key(t.x0 + 1, t.z0 + 1), e);
    chain = chain.then(async () => {
      if (e.dead) return; const c = await buildCoverMap(THREE, { bounds: [t.x0, t.z0, t.x0 + SIZE, t.z0 + SIZE], pad: 0, mpp: MPP, drawAerial: g => g.drawImage(img, t.x0, t.z0, SIZE, SIZE), slopeAt,
        roads: t.roads || [], buildings: t.blds || [], houses: [], pools: [], areas: t.areas || [], exclude: clear().filter(p => p[0] > t.x0 - 60 && p[0] < t.x0 + SIZE + 60 && p[1] > t.z0 - 60 && p[1] < t.z0 + SIZE + 60) }); if (e.dead) return;
      const { data: O, land: L, W, H } = c, q = 4; for (let j = 0; j < H; j += q) { if (!(j & 31)) await new Promise(r => setTimeout(r)); for (let i = 0; i < W; i += q) {
        const x = t.x0 + (i + q / 2) * MPP, z = t.z0 + (j + q / 2) * MPP, wet = heightAt(x, z) < sea + 0.5, k = wet ? SHORE.water : SHORE[biome(x, z)]; if (!k) continue;
        for (let b = j; b < j + q && b < H; b++) for (let a = i; a < i + q && a < W; a++) { const n = (b * W + a) * 4; O[n] *= k[0]; O[n + 1] *= k[1]; O[n + 3] *= k[2]; O[n + 2] *= k[3]; if (!k[0]) L[n] = L[n + 1] = 0; } } }
      if (bare) for (let j = 0; j < H; j++) { if (!(j & 3)) await new Promise(r => setTimeout(r)); if (e.dead) return; for (let i = 0; i < W; i++) if (bare(t.x0 + (i + 0.5) * MPP, t.z0 + (j + 0.5) * MPP)) { const n = (j * W + i) * 4; O[n] = O[n + 1] = O[n + 3] = 0; L[n] = L[n + 1] = 0; } }
      e.c = c; if (near(t)) stale = true;
    }).catch(err => console.warn('[nature] cover', t.k, err));
    return chain;
  }
  function drop(t) { const k = key(t.x0 + 1, t.z0 + 1), e = tiles.get(k); if (e && e.t === t) { e.dead = true; tiles.delete(k); } }
  // ---- the window round you: two of each texture, one shown while the other is filled
  const mk = () => { const T = () => { const x = new THREE.DataTexture(new Uint8Array(WIN * WIN * 4), WIN, WIN, THREE.RGBAFormat, THREE.UnsignedByteType); x.magFilter = x.minFilter = THREE.LinearFilter; return x; }, w = { tex: T(), landTex: T(), x0: 0, z0: 0, sx: WIN * MPP, sz: WIN * MPP, mpp: MPP, pad: 0, at }; return w; };
  let A = null, C = null, cur = core, job = null, stale = false, cx = 1e9, cz = 1e9; const half = WIN * MPP / 2;
  const near = t => Math.abs(t.x0 + SIZE / 2 - cx) < SIZE / 2 + half && Math.abs(t.z0 + SIZE / 2 - cz) < SIZE / 2 + half;
  const give = c => { if (cur !== c) { cur = c; ready(c); } };
  function row(w, j) { // one line of the window, from whatever lies under it
    const z = w.z0 + (j + 0.5) * MPP, D = w.tex.image.data, L = w.landTex.image.data; let o = j * WIN * 4;
    for (let i = 0; i < WIN;) {
      const x = w.x0 + (i + 0.5) * MPP, c = inCore(x, z) ? core : (tiles.get(key(x, z)) || {}).c, stop = inCore(x, z) ? B[2] : x < B[0] && z >= B[1] && z <= B[3] ? Math.min(B[0], (Math.floor(x / SIZE) + 1) * SIZE) : (Math.floor(x / SIZE) + 1) * SIZE;
      const n = Math.max(1, Math.min(WIN - i, Math.ceil((stop - x) / MPP)));
      if (!c) { D.fill(0, o, o + n * 4); L.fill(0, o, o + n * 4); } else { const jj = Math.min(c.H - 1, Math.floor((z - c.z0) / c.mpp)); for (let a = 0; a < n; a++) { const ii = Math.min(c.W - 1, Math.max(0, Math.floor((x + a * MPP - c.x0) / c.mpp))), s = (jj * c.W + ii) * 4, d = o + a * 4; for (let b = 0; b < 4; b++) { D[d + b] = c.data[s + b]; L[d + b] = c.land[s + b]; } } }
      i += n; o += n * 4;
    }
  }
  function update(x, z, ms = 0.8) {
    if (core && inCore(x, z, EDGE)) { job = null; give(core); return; } // deep in the core its own map does
    if (!job && (Math.hypot(x - cx, z - cz) > 240 || stale)) { stale = false; if (!A) { A = mk(); C = mk(); } const w = cur === A ? C : A; cx = x; cz = z; w.x0 = Math.floor((x - half) / MPP) * MPP; w.z0 = Math.floor((z - half) / MPP) * MPP; job = { w, j: 0 }; }
    if (job) { const t0 = performance.now(); while (job.j < WIN && performance.now() - t0 < ms) row(job.w, job.j++); if (job.j >= WIN) { const w = job.w; job = null; w.tex.needsUpdate = w.landTex.needsUpdate = true; give(w); } }
  }
  return { at, landAt, add, drop, update, tiles, get cover() { return cur; }, get busy() { return !!job; } };
}
