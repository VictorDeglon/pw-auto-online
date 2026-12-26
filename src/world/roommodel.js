// The game's own models (guns) put into a room's mesh, so they stand in its light: each of their materials becomes the nearest of the room's.
//   putModel(M, group, X, Z, p, k)   its left side (+x) along X, its front (+z) along Z, its origin at p, k times its size (room space: rooms.js)
import { skin as S } from './roommat.js';
const FROM = new Map();
export function like(m) {
  let s = FROM.get(m); if (s) return s; const c = [m.color.r, m.color.g, m.color.b], o = { nokey: 1, bev: 0 };
  if (Math.max(...c) > 1) s = S('lit', 0xff4a2a, { lit: 3 }); else if (m.map) s = S('walnut', 0x8a5230, { bev: 0 }); // (what glows; what has a wood picture)
  else if (m.metalness > 0.6 && m.roughness > 0.1) s = S('steel', c.map(v => Math.min(1, v * 1.9 + 0.012)), o); else s = S(m.roughness < 0.1 ? 'glaze' : m.roughness > 0.9 ? 'rubber' : 'plastic', c.map(v => v * 1.15 + 0.004), o);
  FROM.set(m, s); return s;
}
export function putModel(M, g, X, Z, p, k = 1) {
  g.updateMatrixWorld(true); g.traverse(q => { if (!q.isMesh || q.material.blending === 2) return; const G = q.geometry.clone().applyMatrix4(q.matrixWorld); M.mesh(G, X, Z, p, k, like(q.material)); G.dispose(); }); // (blending 2: a laser's beam)
}
