// The county past the end of the view: every ridge out to about 16 km in one mesh and one draw, so the land goes on into the haze instead of ending where
// the streets do. Heights every 125 m (assets/world/farland.bin.gz, made by tools/world/farland.mjs) read in the vertex shader, coloured by the county's photo.
// It also stands in for ground whose tile isn't built yet, so there is never a hole. What else is drawn doesn't change: the camera sees further, but
// everything else is still left out where it was (cull), so this costs the one draw.
//   const FARLAND = createFarLand(THREE, scene, camera, { rect, at, fine })      rect: the county's bounds [x0, z0, x1, z1]; at(raw metres) -> the game's height; fine: twice as many triangles
//   FARLAND.load(img)                  once, when there's time: the heights (img: the county's photo)
//   FARLAND.update(x, z, gap)          once a frame; gap: how far the real ground reaches round (x, z)
//   FARLAND.reach / .cull              how far it goes / past how many metres everything else is left out
const STEP = 125, SEA = -50;
export function createFarLand(THREE, scene, camera, { rect, at, fine = true }) {
  const n = fine ? 128 : 64, FL = { ready: false, reach: n * STEP * (fine ? 1 : 2) - 1000, cull: 0, mesh: null };
  const U = { uH: { value: null }, uRect: { value: new THREE.Vector4(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]) }, uUp: { value: new THREE.Vector2(at(0), at(1) - at(0)) }, uMid: { value: new THREE.Vector3() } };
  // squares round you, each ring of cells twice as big as the last: the posts where two rings meet take the middle of the bigger ring's, so there is no crack
  function grid() {
    const P = [], I = []; for (let L = 0; L < (fine ? 2 : 3); L++) {
      const s = STEP << L, h = n / 2, a = P.length / 4, w = n + 1; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) P.push(i * s, j * s, Math.abs(j) === h && i & 1 ? s : 0, Math.abs(i) === h && j & 1 ? s : 0);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (L && i >= n / 4 && i < n * 3 / 4 && j >= n / 4 && j < n * 3 / 4) continue; const k = a + j * w + i; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.length / 4 * 3), 3)); g.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(P), 4)); g.setIndex(I); return g;
  }
  FL.load = async img => {
    const r = await fetch('assets/world/farland.bin.gz'); if (!r.ok) throw new Error('farland ' + r.status);
    let b = await r.arrayBuffer(); if (new Uint16Array(b, 0, 1)[0] === 0x8b1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // (a server may have unzipped it already)
    const d = new Int16Array(b), w = d[0], h = d[1], F = new Float32Array(w * h); for (let k = 0, v = 0; k < F.length; k++) F[k] = (v += d[k + 2]) * 0.1;
    const tH = U.uH.value = new THREE.DataTexture(F, w, h, THREE.RedFormat, THREE.FloatType); tH.needsUpdate = true; tH.onUpdate = () => { tH.image = { data: null, width: w, height: h }; }; // (the card has it now)
    const map = new THREE.Texture(img); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ name: 'farland', map, roughness: 1 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aAt; uniform highp sampler2D uH; uniform vec4 uRect; uniform vec2 uUp; uniform vec3 uMid; varying vec3 vL;
float rawAt(vec2 p) { ivec2 q = ivec2(floor((p - uRect.xy) / ${STEP}.0 + 0.5)), n = textureSize(uH, 0); return q.x < 0 || q.y < 0 || q.x >= n.x || q.y >= n.y ? ${SEA}.0 : texelFetch(uH, q, 0).r; }
float rawOn(vec2 p, vec2 e) { return e.x + e.y > 0.0 ? 0.5 * (rawAt(p + e) + rawAt(p - e)) : rawAt(p); }`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vec2 fp = aAt.xy + uMid.xy; vMapUv = (fp - uRect.xy) / uRect.zw;')
        .replace('#include <beginnormal_vertex>', `float fh = rawOn(fp, aAt.zw); vec3 objectNormal = normalize(vec3((rawAt(fp - vec2(${STEP}.0, 0.0)) - rawAt(fp + vec2(${STEP}.0, 0.0))) * uUp.y, ${STEP * 2}.0, (rawAt(fp - vec2(0.0, ${STEP}.0)) - rawAt(fp + vec2(0.0, ${STEP}.0))) * uUp.y));`)
        .replace('#include <begin_vertex>', 'vL = vec3(fp, fh); vec3 transformed = vec3(fp.x, uUp.x + uUp.y * fh - mix(16.0, 2.0, smoothstep(0.0, 2000.0, length(aAt.xy) - uMid.z)), fp.y); /* (a little under the real ground where they meet) */');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMid; uniform vec2 uYou; varying vec3 vL;').replace('#include <clipping_planes_fragment>', 'if (vL.z < 0.2 || distance(vL.xy, uYou) < uMid.z) discard;'); s.uniforms.uYou = { value: you }; };
    m.customProgramCacheKey = () => 'farland';
    const mesh = FL.mesh = new THREE.Mesh(grid(), m); mesh.name = 'farland'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.matrixAutoUpdate = false; scene.add(mesh); FL.ready = true; // (after everything else: most of it is hidden)
  };
  const you = new THREE.Vector2();
  FL.update = (x, z, gap) => { you.set(x, z); U.uMid.value.set(Math.round(x / 1000) * 1000, Math.round(z / 1000) * 1000, gap); };
  // everything else is left out where it was: the main camera's last plane, for culling only, stands at cull
  let cut = 0; const F = THREE.Frustum.prototype, set = F.setFromProjectionMatrix, before = scene.onBeforeRender;
  F.setFromProjectionMatrix = function (m, c) { set.call(this, m, c); if (cut > 0) { this.planes[4].constant -= cut; cut = 0; } return this; };
  scene.onBeforeRender = function (r, s, cam, rt) { before.call(this, r, s, cam, rt); cut = cam === camera && FL.cull ? camera.far - FL.cull : 0; };
  return FL;
}
