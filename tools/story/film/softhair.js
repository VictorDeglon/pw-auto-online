// Hair for a film's camera. In the game a strip of hair is thinned by dropping pixels in a fixed lattice (src/people/looks.js: no sorting, any number of heads); one or two metres from a long lens that lattice shows as a grid of dots on brows,
// lashes and a moustache, and pictures added up over an open shutter don't lose it, for it stands still on the screen. Here every strip is drawn twice: its solid middle first, then all of it blended softly over what lies behind.
//   softhair(THREE, root)   once, on a person dress() has been over and before anybody copies it. -> how many meshes it changed
const LATTICE = /\{ float g = fract\(52\.9829189[^\n]*discard; \}/;
const ALPHA = 'diffuseColor.a = vMapUv.y > 0.5 ? diffuseColor.a * (vMapUv.y > 0.625 ? 0.80 : 0.95) : saturate((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.02) + 0.5);';
export function softhair(THREE, root) {
  const strips = []; root.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && (o.material.name || '').split('.')[0] === 'hair' && !o.userData.soft) strips.push(o); });
  for (const o of strips) {
    const m = o.material, make = soft => { const c = m.clone(); c.alphaToCoverage = false; c.transparent = soft; c.depthWrite = !soft; c.forceSinglePass = true;
      c.onBeforeCompile = (s, r) => { m.onBeforeCompile(s, r); if (!LATTICE.test(s.fragmentShader)) console.warn('softhair: looks.js draws hair another way now'); s.fragmentShader = s.fragmentShader.replace(LATTICE, `{ ${ALPHA} ${soft ? 'if (diffuseColor.a < 0.02) discard;' : 'if (diffuseColor.a < 0.7) discard; diffuseColor.a = 1.0;'} }`); };
      c.customProgramCacheKey = () => m.customProgramCacheKey() + (soft ? '-soft' : '-core'); return c; };
    const e = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, make(true)) : new THREE.Mesh(o.geometry, make(true)); o.material = make(false); e.name = o.name + '_soft'; e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); e.castShadow = false; e.receiveShadow = o.receiveShadow; e.frustumCulled = o.frustumCulled; e.renderOrder = o.renderOrder + 1; e.userData.soft = o.userData.soft = true;
    if (o.morphTargetInfluences) { e.morphTargetInfluences = o.morphTargetInfluences; e.morphTargetDictionary = o.morphTargetDictionary; } o.parent.add(e); if (o.isSkinnedMesh) e.bind(o.skeleton, o.bindMatrix);
  } return strips.length;
}
