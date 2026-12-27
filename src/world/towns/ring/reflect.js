// What the glass sees: the street behind you, the cars going by, the trees, the building across the lot, in the windows as you pass them.
// scene.environment (src/skyenv.js) is the sky over a bare plain, the same for everything; this is a cube of the world round the viewer, one face at a time, one every
// frame or two, and only while something that reflects is in the picture. Three cubes take turns: two are shown, the older fading into the newer, while the third is drawn,
// so nothing ever samples what it is drawing into and nothing jumps when you walk.
//   reflects(mat, C, { at: GLSL for how much, rough })      a standard material mirrors the cube in place of the sky (its own roughness blurs it)
//   watch(mesh, C)                                          tells the probe that this mesh is on show (and lends it the renderer)
//   probeOf(C).forced = true                                a viewer's: every tick draws a face, whatever it costs
//   C.each(probeOf(C).tick)                                 once a place; a second call in the same frame does nothing
// It costs a sixth of the near scene's draws in the frames it draws a face. It times itself and draws less often, or stops, when that is too much for the machine.
// It never runs when the picture goes straight to the screen (the plain look): every shader would be built a second time for it.
// The sky is not drawn into it: where the cube is empty the glass keeps the sky it had, which is the real one overhead.
const SIZE = 160, FAR = 260, SKIP = /^(ocean|lake|creek|sf-shade|lampfield:pitch|clouds)/, cache = new WeakMap();
const left = o => SKIP.test(o.name) || o.userData.noProbe /* (what would see itself: your own car) */ || o.isMesh && o.geometry && (o.geometry.isInstancedBufferGeometry && o.geometry.instanceCount > 3000 && !/^impostors/.test(o.name) /* grass, blade by blade */ || o.geometry.type === 'SphereGeometry' && o.material.isShaderMaterial /* the sky's dome */);
export const PROBE_GLSL = /* glsl */`uniform samplerCube tPa, tPb; uniform vec4 uPa, uPb, uPm; // the two cubes' eyes (w: is there one), and how far from a to b, the ground's height, how much of it all
vec4 pLook(samplerCube t, vec3 eye, vec3 p, vec3 r, float lod) { // a cube is right only for its own eye: go out along the ray to where the street is, and look there from the eye
  float d = 42.0; if (r.y < -0.02) d = min(d, max(0.4, (p.y - uPm.y) / -r.y)); vec4 c = textureLod(t, p + r * d - eye, lod); return vec4(min(c.rgb, vec3(24.0)), clamp(c.a, 0.0, 1.0)); }
vec4 pSee(vec3 p, vec3 r, float rough) { // its light (already dimmed by how much of it there is), and how much of the sky it hides
  if (uPm.z < 0.004) return vec4(0.0); float l = rough * 6.5; vec4 b = pLook(tPb, uPb.xyz, p, r, l); if (uPm.x < 0.999 && uPa.w > 0.5) b = mix(pLook(tPa, uPa.xyz, p, r, l), b, uPm.x); return b * uPm.z; }
`;
export function probeOf(C) {
  const { THREE, K } = C; let q = cache.get(K); if (q) return q; const none = new THREE.CubeTexture(); // (an empty one until there is a picture; uPm.z keeps it from being looked at)
  const U = { tPa: { value: none }, tPb: { value: none }, uPa: { value: new THREE.Vector4() }, uPb: { value: new THREE.Vector4() }, uPm: { value: new THREE.Vector4(1, 0, 0, 0) } };
  let rt = null, cam = null, R = null, S = null, seen = -1e9, last = -1, face = 0, back = 2, a = -1, b = -1, wait = 0, cost = 0, off = 0, made = 0, eye = null; const hidden = [], clr = new THREE.Color(), here = new THREE.Vector3(), none0 = new THREE.Color(0), st = { faces: 0, ms: 0, every: 1, off: false };
  const now = () => performance.now();
  function start() { rt = [0, 1, 2].map(() => new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); cam = new THREE.CubeCamera(0.4, FAR, rt[0]); cam.coordinateSystem = R.coordinateSystem; cam.updateCoordinateSystem(); eye = rt.map(() => new THREE.Vector3()); }
  function draw(i) { // one face of the cube being made
    const t = rt[back], sm = R.shadowMap, was = [R.getRenderTarget(), R.getActiveCubeFace(), R.getActiveMipmapLevel(), sm.autoUpdate, sm.needsUpdate, S.matrixWorldAutoUpdate, R.xr.enabled], on = U.uPm.value.z, ca = R.getClearAlpha(); R.getClearColor(clr); t.texture.generateMipmaps = i === 5; // (its smaller copies once, when all six are in)
    hidden.length = 0; for (const o of S.children) if (o.visible && left(o)) { o.visible = false; hidden.push(o); }
    sm.autoUpdate = false; sm.needsUpdate = false; S.matrixWorldAutoUpdate = false; R.xr.enabled = false; try { R.setRenderTarget(t, i); R.setClearColor(none0, 0); R.render(S, cam.children[i]); } finally { R.setClearColor(clr, ca); for (const o of hidden) o.visible = true; [, , , sm.autoUpdate, sm.needsUpdate, S.matrixWorldAutoUpdate, R.xr.enabled] = was; U.uPm.value.z = on; R.setRenderTarget(was[0], was[1], was[2]); }
  }
  q = { U, stats: st,
    seen(r, s, c) { if (!c.isPerspectiveCamera || c.parent === cam && cam) return; if (!r.getRenderTarget()) { off = now() + 4000; return; } R = r; S = s; seen = now(); here.setFromMatrixPosition(c.matrixWorld); },
    tick(dt, night, you) {
      const t = now(); if (t - last < 4) return; last = t; if (q.forced) { wait = 0; seen = t; } const m = U.uPm.value; if (b >= 0) { m.x = Math.min(1, m.x + dt / 0.35); } const live = R && t - seen < 260 && t > off; m.z = Math.max(0, Math.min(1, m.z + (live && b >= 0 ? dt / 0.5 : -dt / 0.8))); st.off = t <= off;
      if (!live || !you) { face = 0; return; } if (wait-- > 0) return; if (!rt) start();
      if (face === 0) { cam.position.copy(here); cam.updateMatrixWorld(true); eye[back].copy(cam.position); m.y = C.heightAt(you.x, you.z); }
      try { draw(face); } catch (e) { console.warn('[ring] no reflections', e); off = Infinity; return; } const ms = now() - t; cost = cost ? cost * 0.9 + ms * 0.1 : ms; st.faces++; st.ms = cost; made++;
      // a face is meant to stay under two milliseconds of a frame: dearer ones come less often, and after a fair try far too dear ones not at all for a while
      wait = st.every = cost < 1.6 ? 1 : cost < 3 ? 2 : cost < 6 ? 5 : 11; if (made > 24 && cost > 14 && !q.forced) { off = t + 30000; made = 0; cost = 0; }
      if (++face === 6) { face = 0; a = b; b = back; back = [0, 1, 2].find(i => i !== a && i !== b); U.tPa.value = a < 0 ? none : rt[a].texture; U.tPb.value = rt[b].texture; if (a >= 0) U.uPa.value.set(eye[a].x, eye[a].y, eye[a].z, 1); U.uPb.value.set(eye[b].x, eye[b].y, eye[b].z, 1); m.x = a < 0 ? 1 : 0; }
    },
    dispose() { if (rt) for (const x of rt) x.dispose(); rt = null; a = b = -1; back = 2; face = 0; U.tPa.value = U.tPb.value = none; } };
  cache.set(K, q); return q;
}
// p: the world position's name if the shader has one of its own; how: GLSL, how much of the mirror there is here (0..1)
export function reflects(mat, C, { how = '1.0', p = null } = {}) {
  const { U } = probeOf(C), was = mat.onBeforeCompile, key = mat.customProgramCacheKey; mat.onBeforeCompile = (sh, r) => { was.call(mat, sh, r); Object.assign(sh.uniforms, U); const at = p || 'vPw';
    if (!p) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPw = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (p ? '' : 'varying vec3 vPw;\n') + PROBE_GLSL).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
      { float pk = ${how}; if (pk > 0.02) { vec4 hit = pSee(${at}, inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix), material.roughness); radiance = radiance * (1.0 - hit.a * pk) + hit.rgb * pk;
        #ifdef USE_CLEARCOAT
          { vec4 cc = pSee(${at}, inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix), material.clearcoatRoughness); clearcoatRadiance = clearcoatRadiance * (1.0 - cc.a * pk) + cc.rgb * pk; } // a car's lacquer
        #endif
      } }
      #endif`); }; mat.customProgramCacheKey = () => key.call(mat) + '-probe' + (p || '') + how; return mat;
}
export const watch = (mesh, C) => { const q = probeOf(C); mesh.onBeforeRender = (r, s, c) => q.seen(r, s, c); };
