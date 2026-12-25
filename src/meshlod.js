// Lighter stand-ins for things drawn far away: many triangles in, few out, the shape and its colours kept.
// Uses meshoptimizer's simplifier (vendor/meshopt_simplifier.mjs, 1.3.0, MIT). Without WebAssembly you get the full
// mesh back: heavier, never wrong.
//   await lodReady
//   const g = simplify(THREE, geometry, 300, { error: 0.2 })      error: how far it may move, as a part of the size
//   const g = mergeTinted(THREE, meshes)                          several meshes as one, each material's colour baked in
import { MeshoptSimplifier as M } from '../vendor/meshopt_simplifier.mjs';

export const lodReady = M.supported ? M.ready.catch(() => {}) : Promise.resolve();
let ok = false; lodReady.then(() => { ok = M.supported; });

// position, normal and colour (vertex colour x material colour), not indexed
export function mergeTinted(THREE, meshes, local = false) {
  const parts = meshes.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); if (!g.attributes.normal) g.computeVertexNormals(); if (local) g.applyMatrix4(m.matrixWorld); return [g, m.material.color, m.material.vertexColors]; });
  let n = 0; for (const [g] of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const [g, c, vc] of parts) { const k = g.attributes.position.count, a = vc && g.attributes.color;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < k; i++) { const j = (o + i) * 3; C[j] = c.r * (a ? a.getX(i) : 1); C[j + 1] = c.g * (a ? a.getY(i) : 1); C[j + 2] = c.b * (a ? a.getZ(i) : 1); }
    o += k; g.dispose(); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); return G;
}

// about `tris` triangles of a geometry from mergeTinted (or any with a colour), with only the vertices it still uses
export function simplify(THREE, geo, tris, { error = 0.2, color = 0.3 } = {}) {
  const P = geo.attributes.position, n = P.count, idx = geo.index ? new Uint32Array(geo.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  if (!ok || idx.length <= tris * 3) return geo;
  const C = geo.attributes.color, col = C ? C.array : new Float32Array(n * 3);
  const [out] = M.simplifyWithAttributes(idx, P.array, 3, col, 3, [color, color, color], null, Math.floor(tris) * 3, error, ['Prune', 'Permissive']);
  const [remap, used] = M.compactMesh(out), G = new THREE.BufferGeometry(); // compactMesh renumbers `out` in place
  for (const name of Object.keys(geo.attributes)) { const a = geo.attributes[name], s = a.itemSize, src = a.array, dst = new src.constructor(used * s);
    for (let i = 0; i < n; i++) { const j = remap[i]; if (j !== 0xffffffff) for (let k = 0; k < s; k++) dst[j * s + k] = src[i * s + k]; }
    G.setAttribute(name, new THREE.BufferAttribute(dst, s, a.normalized)); }
  G.setIndex(new THREE.BufferAttribute(used < 65536 ? new Uint16Array(out) : out, 1)); return G;
}

// a shorter index over the same vertices (nothing else changes, so both can share their buffers): at most `keep` of the
// triangles if that stays within `error` (part of the size) and the texture doesn't slide; what it managed otherwise
export function simplifyIndex(geo, keep, error = 0.01, some = null) { // some: only these triangles (an index), not all of them
  const P = geo.attributes.position, U = geo.attributes.uv, n = P.count, idx = some || (geo.index ? new Uint32Array(geo.index.array) : Uint32Array.from({ length: n }, (_, i) => i)); if (!ok) return idx;
  const uv = new Float32Array(n * 2); if (U) for (let i = 0; i < n; i++) { uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); }
  return M.simplifyWithAttributes(idx, P.array, 3, uv, 2, [0.5, 0.5], null, Math.floor(idx.length / 3 * keep) * 3, error, [])[0];
}
