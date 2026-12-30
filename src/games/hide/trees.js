// The street trees and the parks' trees of the hide and seek streets: the game's own (src/nature/vegetation.js), out here 80 km from town.
//   const P = plantTrees({ group, o, list })     list: [species, x, y, z, how tall, dice 0..1 (1 and up: that kind of it, the first is 1), turn] in the arena's metres      P.update(dt) each frame
// The game's plants stand at their place in the world; that far out a float counts in steps of 8 mm, and a trunk beside you would tremble as you turn. So the near ones
// are kept in the arena's own metres under a mesh that is itself moved out (Arena below); the far ones, flat cards, stay as they are.
import { ctx } from '../../ctx.js';

export function plantTrees({ group, o, list }) {
  const { THREE } = ctx, NAT = ctx.NATURE; let veg = null, wait = 0, solo = null, seen = true;
  const make = async () => { const { Vegetation } = await import('../../nature/vegetation.js');
    class Arena extends Vegetation {
      nearMat(m0, sp, lod) { const m = super.nearMat(m0, sp, lod), f = m.onBeforeCompile, k = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('vec3 ipos = vec3(instanceMatrix[3]);', 'vec3 ipos = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;'); }; m.customProgramCacheKey = () => k() + 'arena'; return m; }
      _fillNear(m, a, A, B) { const q = super._fillNear(m, a, A, B), M = q.instanceMatrix.array; for (let i = 0; i < q.count; i++) { M[i * 16 + 12] -= o[0]; M[i * 16 + 14] -= o[1]; } if (q.position.x !== o[0] || q.position.z !== o[1]) { q.position.set(o[0], 0, o[1]); q.updateMatrix(); } return q; } }
    const home = new THREE.Group(); home.position.set(-o[0], 0, -o[1]); group.add(home); // (its children are in the world's metres again)
    const V = new Arena(THREE, NAT.lib, home, NAT.U, {}); let n = 0;
    for (const [sp0, x, y, z, h, v, turn] of list) { const sp = (h < 1.6 ? [sp0, 'sage'] : [sp0, 'slender', 'olive', 'oak']).find(s => NAT.lib.species.has(s)), L = sp && NAT.lib.species.get(sp); if (!L || !L.variants || !L.variants.length) continue; const vi = Math.min(L.variants.length - 1, v < 1 ? Math.floor(v * L.variants.length) : v - 1), k = 0.92 + ((v * 97) % 1) * 0.12; if (V.add(sp, o[0] + x, y - 0.03, o[1] + z, turn, h / Math.max(0.2, L.variants[vi].height), vi, [k, k * 1.02, k * 0.96])) n++; }
    V.build(); veg = V; home.visible = seen; veg.home = home; return n; };
  // without the game's plants (a picture made in Node): the same trees, grown one of a kind and set out as they are
  const lone = async () => { solo = []; const { growOne, GROWN } = await import('../../nature/proctrees.js'), by = new Map(); for (const q of list) { const v = q[5] >= 1 ? q[5] - 1 : q[5] < 0.5 ? 0 : 1, k = q[0] + v; if (!by.has(k)) by.set(k, []); by.get(k).push(q); } for (const [k, L] of by) { if (!GROWN.has(k.slice(0, -1))) continue; const g = await growOne(THREE, k.slice(0, -1), +k.slice(-1), { base: 'assets/pbr/atlas/', month: 6 }); g.geo.computeBoundingBox(); const h = g.geo.boundingBox.max.y, im = new THREE.InstancedMesh(g.geo, g.mats, L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(); L.forEach(([, x, y, z, H, , turn], i) => im.setMatrixAt(i, M.compose(p.set(x, y - 0.03, z), Q.setFromAxisAngle(up, turn), s.setScalar(H / h)))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); solo.push(im); } };
  return { lone, show(v) { seen = v; if (veg) veg.home.visible = v; if (solo) for (const m of solo) m.visible = v; }, update(dt) { if (veg) { if (!seen) return; veg.follow(dt, ctx.camera); veg.shadowsFrom(); return; } if (NAT && NAT.lib && NAT.U && wait <= 0) { wait = 5; make().catch(e => console.warn('[hide] no trees', e)); } else wait -= dt; }, get veg() { return veg; } };
}
