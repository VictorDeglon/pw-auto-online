// The near plant models come with a material for every kind of leaf, stalk and bark: a fan palm has 23, and drew 23
// times in the picture and 23 times in the shadows. All they differ in is a colour texture, so a species' textures go
// in one texture array (drawn there once by the GPU, repeats between its variants shared), the layer to use goes on
// the vertices, and a plant is one draw a pass.
//   packNear(THREE, renderer, rec)    rec.lods[i] = { geo, mats } -> { geo, mats: [one], pack: { tex, uArr } }
// aLay per vertex: layer, leaf (1) or wood (0), and for a leaf the size of the texture it came from (for the cut-out's
// mip), for wood how deep its bark is (in 0.1 mm) and whether the texture's alpha is the bark's height (1) or the height is
// taken from its light and dark (0).
export const isLeaf = m => !!m.map && (m.transparent || m.alphaTest > 0 || /leaf|frond|foliage|needle|petal|blade/i.test(m.name || '')); // the leaf cards (their texture has alpha; some GLBs, the palms', mark them opaque: by name, else each card is a solid triangle)

import { LEAN } from '../lean.js'; import { press } from '../texpress.js';
let quad = null;
function blitter(THREE) {
  if (quad) return quad;
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vU; void main() { gl_FragColor = textureLod(map, vU, 0.0); }' }); // linear in, sRGB out: the array is an sRGB one
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; scene.add(mesh);
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  return quad = { scene, mat, cam: new THREE.Camera(), g: cv.getContext('2d', { willReadFrequently: true }) };
}
let dummy = null; const white = THREE => { if (!dummy) { dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dummy.needsUpdate = true; } return dummy; };

export function packNear(THREE, renderer, rec, keepImages = false) { // keepImages: other species may use the same pictures
  const lods = rec.lods.filter(l => l && l.mats.length > 1); if (!lods.length || rec.lods.some(l => l && l.mats.some(m => !m.map || !m.map.image))) return;
  const B = blitter(THREE), layers = [], seen = new Map(); let W = 1, H = 1;
  const layerOf = t => { // the same picture in two variants' files is one layer: told by its look at 16 x 16
    const im = t.image; let k = t.source; // (the grown trees' leaf sheets are raw data, not pictures: the same one is the same source)
    if (!im.data) { B.g.clearRect(0, 0, 16, 16); B.g.drawImage(im, 0, 0, 16, 16); k = im.width + 'x' + im.height + ':' + B.g.getImageData(0, 0, 16, 16).data.join(); }
    let i = seen.get(k); if (i === undefined) { seen.set(k, i = layers.length); layers.push(t); W = Math.max(W, im.width); H = Math.max(H, im.height); } return i; };
  const use = lods.map(l => l.mats.map(m => layerOf(m.map))); if (layers.length > 256) return; const K = Math.max(W, H) > 256 ? LEAN.near : 1; W *= K; H *= K; // (K: at this part of their size, src/lean.js)
  const rt = new THREE.WebGLArrayRenderTarget(W, H, layers.length, { depthBuffer: false }), T = rt.texture;
  T.format = THREE.RGBAFormat; T.type = THREE.UnsignedByteType; T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.anisotropy = 4; T.generateMipmaps = false; T.name = 'near:' + rec.name;
  const was = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
  layers.forEach((t, i) => { B.mat.uniforms.map.value = t; renderer.setRenderTarget(rt, i); renderer.render(B.scene, B.cam); });
  { const gl = renderer.getContext(), tx = renderer.properties.get(T).__webglTexture; renderer.setRenderTarget(null); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, tx); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.state.unbindTexture(); gl.finish(); } // by hand: r160 generates an array target's mipmaps on the wrong binding
  renderer.setRenderTarget(was); renderer.autoClear = ac; B.mat.uniforms.map.value = null;
  press(T, true, rt); const pack = { tex: T, rt, uArr: { value: T } };
  lods.forEach((l, j) => {
    const n = l.geo.attributes.position.count, A = new Uint16Array(n * 4), C = l.geo.attributes.color;
    for (const G of l.geo.groups) { const m = l.mats[G.materialIndex], lay = use[j][G.materialIndex], leaf = isLeaf(m) ? 1 : 0, deep = m.map.userData.deep, w = leaf ? m.map.image.width * K : Math.round((deep || 0.007) * 1e4), h = leaf ? m.map.image.height * K : deep ? 1 + (m.map.userData.bark || 0) : 0, c = m.color;
      for (let i = G.start; i < G.start + G.count; i++) { A[i * 4] = lay; A[i * 4 + 1] = leaf; A[i * 4 + 2] = w; A[i * 4 + 3] = h; if (c.r !== 1 || c.g !== 1 || c.b !== 1) C.setXYZ(i, C.getX(i) * c.r, C.getY(i) * c.g, C.getZ(i) * c.b); } }
    if (!l.geo.attributes.aWnd) { // a scanned plant: its fronds and sprigs swing by how far out from the crown's middle they are, each side on its own phase
      const P = l.geo.attributes.position, W = new Uint8Array(n * 4); let cx = 0, cz = 0, m = 0; for (let i = 0; i < n; i++) if (A[i * 4 + 1]) { cx += P.getX(i); cz += P.getZ(i); m++; } cx /= m || 1; cz /= m || 1;
      for (let i = 0; i < n; i++) { const x = P.getX(i) - cx, z = P.getZ(i) - cz, a = Math.atan2(z, x) / (Math.PI * 2); W[i * 4] = Math.round((a < 0 ? a + 1 : a) * 255); if (A[i * 4 + 1]) { W[i * 4 + 1] = Math.min(255, Math.max(0, Math.hypot(x, z) - 0.25) * 0.07 * 255); W[i * 4 + 2] = 60; } W[i * 4 + 3] = Math.round(((x * 0.37 + z * 0.61 + P.getY(i) * 0.23) % 1 + 1) % 1 * 40); }
      l.geo.setAttribute('aWnd', new THREE.BufferAttribute(W, 4, true)); }
    l.geo.setAttribute('aLay', new THREE.BufferAttribute(A, 4)); l.geo.clearGroups();
    const m = new THREE.MeshStandardMaterial({ map: white(THREE), alphaTest: 0.5, name: 'near:' + rec.name }); l.pack = pack; l.was = l.mats; l.mats = [m];
  });
  for (const l of lods) { for (const m of l.was) { if (m.map) { const im = m.map.image; m.map.dispose(); if (im && im.close && !keepImages) im.close(); m.map = null; } m.dispose(); } delete l.was; }
  return pack;
}

// the shadow pass' material for a packed species: leaves cut out by their layer's alpha, wood solid
// wind: { U, sway, glsl }: they move as the plant does (src/nature/vegetation.js)
export function packDepth(THREE, pack, wind = null) {
  if (pack.depth) return pack.depth; const SW = { value: wind ? wind.sway : 0 };
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: white(THREE), alphaTest: 0.5 });
  m.onBeforeCompile = sh => { sh.uniforms.uArr = pack.uArr; if (wind) { for (const k of ['uTime', 'uWind', 'uWindDir', 'uGust']) sh.uniforms[k] = wind.U[k]; sh.uniforms.uSway = SW; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLay; flat varying vec4 vLay;' + (wind ? '\nuniform float uTime, uWind, uGust, uSway;\n' + wind.glsl : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = aLay;' + (wind ? '\n#ifdef USE_INSTANCING\ntransformed += plantSway(transformed, normal, instanceMatrix, aLay.y);\n#endif' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray; uniform sampler2DArray uArr; flat varying vec4 vLay;')
      .replace('#include <map_fragment>', 'diffuseColor.a = vLay.y > 0.5 ? texture(uArr, vec3(vMapUv, vLay.x)).a : 1.0;'); };
  m.customProgramCacheKey = () => 'nearpack-depth2' + (wind ? 'w' : ''); return pack.depth = m;
}
