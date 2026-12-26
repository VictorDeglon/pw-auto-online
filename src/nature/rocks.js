// Granite where the real rock is. Poway's hills are studded with weathered granite: single boulders, piles
// and big slabs (Mt. Woodson, Iron Mountain, the ridges above Lake Poway). tools/nature/detect_boulders.py found them in
// the aerial photo (data/boulders.js: lat, lon, size, confidence); the stones are src/nature/granite.js's, baked into impostors like the trees
// (src/nature/proctrees.js speciesFrom), so tens of thousands of them cost a few draws, with the real ones up close.
//   const lib2 = await loadRocks(THREE, renderer, { near })           -> Map('boulder' -> species): its variants also say kind, fit [least, most metres across], foot
//   const list = await loadBoulders()                                 -> [[lat, lon, size, confidence], ...]
//   const C = createScree(THREE, scene, V, { groundAt, clear })       C.update(x, z) once a frame: what has come off the boulders near you, cobbles and grit round their feet
//   pickStone(species, metres across, rnd, kinds) -> variant index    a kind that comes in that size ('stone', 'tall', 'big', 'bed')
import { speciesFrom } from './proctrees.js';
import { loadGranite } from './granite.js';

export async function loadRocks(THREE, renderer, { base = 'assets/nature/rocks/', near = 110 } = {}) {
  let G; try { G = await loadGranite(THREE, base); } catch (e) { console.warn('[granite]', e); return new Map(); }
  const lib = await speciesFrom(THREE, renderer, { boulder: { trans: 0, sway: 0, list: G.list } }, { cell: 96, clear: [0.45, 0.42, 0.38], gain: 1 }), sp = lib.get('boulder');
  sp.variants.forEach((v, i) => { const s = G.list[i]; v.kind = s.kind; v.fit = s.fit; v.foot = s.foot; v.hull = s.hull; }); sp.near = near; sp.big = true; return lib;
}
export function pickStone(sp, w, rnd, kinds) {
  const V = sp.variants; let n = 0, r = rnd(); const ok = v => (!kinds || kinds.includes(v.kind)) && w >= v.fit[0] * 0.999 && w <= v.fit[1]; for (const v of V) if (ok(v)) n++;
  if (!n) return Math.floor(r * 5); // (smaller than any of them: a cobble is a boulder shrunk)
  r = Math.floor(r * n); for (let i = 0; i < V.length; i++) if (ok(V[i]) && r-- === 0) return i; return 0;
}

export async function loadBoulders(url = 'data/boulders.js') {
  const t = await (await fetch(url)).text();
  const a = t.indexOf('[', t.indexOf('=')), b = t.lastIndexOf(']'); // the array after the assignment (the header comment has brackets too)
  return JSON.parse(t.slice(a, b + 1).replace(/,\s*\]$/, ']'));
}

// Every boulder stands in its own litter: cobbles, broken corners and grit, thickest at its foot and downhill of it. There are 170,000 boulders, so it is only made round
// the ones near you, each by its own place: the same stones are there when you come back.
export function createScree(THREE, scene, V, { groundAt, clear, reach = 30, cap = 700 } = {}) {
  const sp = V.lib.species.get('boulder'); if (!sp) return null; const kinds = [0, 3, 4].filter(i => sp.lods[i]), M = kinds.map(i => { const l = sp.lods[i], m = V.nearMat(l.mats[0], { near: reach, sway: 0 }, l), im = new THREE.InstancedMesh(l.thin || l.geo, m, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = true; im.matrixAutoUpdate = false; im.name = 'scree' + i; im.visible = false; scene.add(im); return im; }), was = [1e9, 1e9], q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  return { meshes: M, update(x, z) { if (!V.order || Math.hypot(x - was[0], z - was[1]) < 4) return; was[0] = x; was[1] = z; const si = V.order.indexOf('boulder'), a = V.inst.get('boulder'), C = V.opts.cell, R = reach + 8, n = M.map(() => 0); if (si < 0 || !a) return;
    for (let gx = Math.floor((x - R) / C); gx <= Math.floor((x + R) / C); gx++) for (let gz = Math.floor((z - R) / C); gz <= Math.floor((z + R) / C); gz++) { const c = V.grid.get(gx * 100000 + gz); if (!c) continue;
      for (let k = 0; k < c.length; k += 2) { if (c[k] !== si) continue; const i = c[k + 1], bx = a.P[i * 4], bz = a.P[i * 4 + 2], sc = a.S[i], v = sp.variants[a.T[i * 4 + 3]]; if (!sc || Math.hypot(bx - x, bz - z) > R) continue; const w = v.width * sc; if (w < 0.8) continue;
        let r = ((Math.floor(bx * 11) * 73856093) ^ (Math.floor(bz * 11) * 19349663)) >>> 0 || 1; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, down = Math.atan2(groundAt(bx, bz - 1.5) - groundAt(bx, bz + 1.5), groundAt(bx - 1.5, bz) - groundAt(bx + 1.5, bz)), N = Math.min(18, Math.round(4 + w * 2.2 * (0.5 + rnd())));
        for (let j = 0; j < N; j++) { const g = Math.floor(rnd() * M.length), t = rnd() < 0.55 ? down + (rnd() - 0.5) * 2 : rnd() * 6.283, f = rnd(), w2 = Math.min(w * 0.3, 0.05 + 0.4 * f * f * f * f + 0.09 * rnd()), d = w * 0.4 + rnd() * rnd() * w * 0.75 + w2 * 0.4, X = bx + Math.cos(t) * d, Z = bz + Math.sin(t) * d, rx = rnd(), ry = rnd(), rz = rnd(), b = 0.84 + rnd() * 0.24; if (n[g] >= cap || (clear && !clear(X, Z, w2))) continue;
          const vv = sp.variants[kinds[g]], sq = w2 / vv.width; e.set((rx - 0.5) * 1.2, ry * 6.283, (rz - 0.5) * 1.2); q.setFromEuler(e); p.set(X, groundAt(X, Z) - vv.height * sq * 0.3, Z); s3.set(sq, sq * (0.7 + rz * 0.35), sq); m4.compose(p, q, s3); m4.toArray(M[g].instanceMatrix.array, n[g] * 16); const K = M[g].instanceColor.array, o = n[g] * 3; K[o] = b; K[o + 1] = b * 0.99; K[o + 2] = b * 0.97; n[g]++; } } }
    M.forEach((m, g) => { m.count = n[g]; m.visible = n[g] > 0; for (const at of [m.instanceMatrix, m.instanceColor]) { at.clearUpdateRanges(); at.addUpdateRange(0, n[g] * at.itemSize); at.needsUpdate = true; } }); } };
}
