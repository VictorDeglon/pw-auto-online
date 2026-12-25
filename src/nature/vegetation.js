// Trees, shrubs and succulents.
//
// Every plant has two representations baked offline from a photoscanned / high-detail model (tools/nature/):
//  - an octahedral impostor: 8x8 views over the upper hemisphere (albedo with baked AO + normals). All instances of a
//    species are ONE draw call; the shader picks and blends the 4 nearest views and lights them with the scene's sun
//    and sky, so 300k+ plants cost a few draws.
//  - a near LOD mesh (~5-30k tris for trees, ~1-4k for shrubs) for the plants within `near` metres, with shadows and
//    wind sway. Near meshes and impostors cross-fade with complementary dither over a short band (3 m: with no TAA
//    to resolve it, a wide band showed as a halftone fringe round the crowns).
// Placement (assignPlants) turns the aerial tree detections into species: planted trees in town, chaparral and
// sage scrub in the wild (Poway's hills are shrubland; oaks only along creek bottoms), plus succulents.

export const IGN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

// ---------------------------------------------------------------- loading
// maxTex: the impostor atlases are cut down to this many pixels on their long side (up to 3072 x 3072 each, ~290 MB of
// GPU memory for the set; 1024 on Potato), off the main thread, and their decoded copies let go once they're up.
export async function loadVegetation(THREE, gltfLoader, renderer, base = 'assets/nature/', { maxTex = 0, drop = null } = {}) {
  const man = await (await fetch(base + 'veg.json')).json();
  if (drop) for (const k of drop) delete man.species[k]; // (drop: species grown in code instead, not downloaded)
  const texLoader = new THREE.TextureLoader();
  const cut = t => { const im = t.image, s = maxTex / Math.max(im.width, im.height); if (!(s < 1) || typeof createImageBitmap === 'undefined') return t;
    return createImageBitmap(im, { resizeWidth: Math.round(im.width * s), resizeHeight: Math.round(im.height * s), resizeQuality: 'high', imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      .then(b => { t.image = b; t.flipY = false; t.onUpdate = () => { t.onUpdate = null; t.image = null; b.close(); }; return t; }, () => t); };
  const tex = (url, srgb) => texLoader.loadAsync(url).then(t => t.image && t.image.decode ? t.image.decode().then(() => t, () => t) : t).then(cut).then(t => { // decoded off the main thread now, not in the frame that uploads it
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t;
  });
  const species = new Map();
  // the impostor atlases first (they draw every plant); the near meshes arrive in the background, and a species shows
  // them from the moment they're in (Vegetation picks them up)
  await Promise.all(Object.entries(man.species).map(async ([name, sp]) => {
    const [alb, nrm] = await Promise.all([tex(base + sp.atlas + '_alb.webp', true), tex(base + sp.atlas + '_nrm.webp', false)]);
    const rec = { name, ...sp, alb, nrm, lods: sp.variants.map(() => null), hasLod: sp.variants.some(v => v.lod), imps: [] };
    let pending = sp.variants.filter(v => v.lod).length, failed = 0;
    sp.variants.forEach((v, i) => { if (v.lod) gltfLoader.loadAsync(base + v.lod).then(g => {
      const lod = mergeLod(THREE, g.scene); // its textures go up now, not in the frame that first draws it
      if (lod) for (const m of lod.mats) if (m && m.map) try { renderer.initTexture(m.map); } catch (e) { }
      rec.lods[i] = lod; if (!lod) failed++; }).catch(e => { failed++; console.warn('[veg] near model failed:', v.lod, e && e.message || e); })
      .finally(() => { if (--pending === 0 && failed && !rec.lods.some(l => l)) noNear(rec); }); });
    species.set(name, rec);
  }));
  return { THREE, species };
}

// a species whose near models all failed keeps its impostors at every distance (they hide inside the near radius, where
// the near mesh takes over: without one the plants vanished as you came up to them)
function noNear(rec) {
  rec.hasLod = false;
  for (const m of rec.imps) { m.uniforms.uNear = { value: 0 }; m.uniforms.uBand = { value: 1e-3 }; }
}
// flatten a GLB scene into one geometry with material groups
function mergeLod(THREE, root) {
  root.updateMatrixWorld(true);
  const geos = [], mats = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    for (const k of Object.keys(g.attributes)) { // quantized (KHR_mesh_quantization) or integer attributes -> float, so transforms and merging work
      const a = g.attributes[k]; if (a.array instanceof Float32Array && !a.normalized) continue;
      const f = new Float32Array(a.count * a.itemSize), get = ['getX', 'getY', 'getZ', 'getW'];
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a[get[c]](i);
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    if (g.attributes.color.itemSize === 4) { // RGBA vertex colour -> RGB
      const a = g.attributes.color, c = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { c[i * 3] = a.getX(i); c[i * 3 + 1] = a.getY(i); c[i * 3 + 2] = a.getZ(i); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    geos.push(g.index ? g.toNonIndexed() : g);
    const m = o.material; mats.push(m);
    if (m.map) m.map.channel = 0; // only `uv` survives the merge: a map left on uv1 builds a program that reads a missing attribute and fails to compile
  });
  if (!geos.length) return null;
  // merge by hand into groups (BufferGeometryUtils is not imported here)
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry(); let o = 0;
  geos.forEach((g, i) => {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2);
    C.set(g.attributes.color.array, o * 3);
    geo.addGroup(o, c, i); o += c;
  });
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.computeBoundingSphere();
  return { geo, mats };
}

// ---------------------------------------------------------------- shared uniforms (lights, wind, LOD ranges)
export function natureUniforms(THREE) {
  return {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
    uSky: { value: new THREE.Color(0.5, 0.6, 0.7) }, uGround: { value: new THREE.Color(0.3, 0.28, 0.2) },
    uTime: { value: 0 }, uWind: { value: 1 }, uWindBase: { value: 1 }, uGust: { value: 0.5 }, uNear: { value: 55 }, uBand: { value: 3 }, uFar: { value: 2400 },
  };
}

// ---------------------------------------------------------------- impostor material
const IMP_VS = /* glsl */`
uniform vec4 uVar[8]; uniform vec2 uBlk[8]; uniform vec2 uBlocks; uniform float uG;
uniform float uNear, uBand, uFar, uTime, uWind, uGust, uSway;
attribute vec4 iPos;   // base x, y, z, rotation about Y
attribute vec2 iSV;    // scale, variant
attribute vec3 iTint;
varying vec2 vUv0; varying vec2 vUv1; varying vec2 vUv2; varying vec2 vUv3; varying vec4 vW;
varying vec3 vTint; varying float vFade; varying vec3 vBr; varying vec3 vBu; varying vec3 vBf;
#include <fog_pars_vertex>
vec3 decodeDir(vec2 f) {
  vec2 ab = (f + 0.5) / uG * 2.0 - 1.0;
  vec3 d = vec3((ab.x + ab.y) * 0.5, 0.0, (ab.x - ab.y) * 0.5); d.y = 1.0 - abs(d.x) - abs(d.z); return normalize(d);
}
vec2 frameUv(vec2 f, vec3 rel, float R, vec2 blk) {
  vec3 d = decodeDir(f); vec3 u = normalize(vec3(0.0, 1.0, 0.0) - d * d.y); vec3 r = cross(u, d);
  vec2 uv = clamp(vec2(dot(rel, r), dot(rel, u)) / (2.0 * R) + 0.5, 0.004, 0.996);
  return (blk + (f + uv) / uG) / uBlocks;
}
void main() {
  int vi = int(iSV.y + 0.5); vec4 cr = uVar[vi]; float R = cr.w; float s = iSV.x;
  float cs = cos(iPos.w), sn = sin(iPos.w);
  #define ROT(v) vec3(cs * (v).x + sn * (v).z, (v).y, -sn * (v).x + cs * (v).z)
  #define IROT(v) vec3(cs * (v).x - sn * (v).z, (v).y, sn * (v).x + cs * (v).z)
  vec3 cW = iPos.xyz + ROT(cr.xyz) * s;
  float dBase = distance(cameraPosition, iPos.xyz);
  vFade = smoothstep(uNear, uNear + uBand, dBase);
  // small plants stop drawing sooner: a 2 m shrub is under a pixel long before uFar, and the photo shows it there anyway
  float farD = uFar * clamp(R * s / 3.5, 0.3, 1.0);
  if (vFade <= 0.0 || dBase > farD) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vFade *= 1.0 - smoothstep(farD * 0.86, farD, dBase); // out at the far end it dithers away over the last stretch, never pops
  vec3 toCam = normalize(cameraPosition - cW);
  vec3 vO = IROT(toCam); vO.y = max(vO.y, 0.0); vO = normalize(vO + vec3(0.0, 1e-4, 0.0));
  vec3 bu = normalize(vec3(0.0, 1.0, 0.0) - vO * vO.y); vec3 br = cross(bu, vO);
  vec3 rel = (br * position.x + bu * position.y) * R;
  vec3 pW = cW + ROT(rel) * s;
  { // the same sway as the near mesh (so the hand-over doesn't jump), each plant on its own phase, gusts rolling across the land
    float is = 1.0 / max(s, 1e-3), hgt = max(pW.y - iPos.y, 0.0) * is, ph = dot(iPos.xz, vec2(0.13, 0.17)), wave = 0.5 + 0.5 * sin(dot(iPos.xz, vec2(0.013, 0.007)) - uTime * 1.7);
    float sw = uWind * uSway * hgt * hgt / (1.0 + hgt) * (0.6 + uGust * wave); // in the model's own units and axes, as the mesh does, then turned and scaled like it
    float dx = sin(uTime * 1.3 + ph + hgt * 0.4) * sw, lx = IROT(pW - iPos.xyz).x * is + dx;
    pW += ROT(vec3(dx, 0.0, cos(uTime * 1.1 + ph * 1.3 + lx * 0.4) * sw * 0.7)) * s; }
  vec3 n = vO / (abs(vO.x) + abs(vO.y) + abs(vO.z));
  vec2 g = clamp((vec2(n.x + n.z, n.x - n.z) * 0.5 + 0.5) * uG - 0.5, 0.0, uG - 1.0);
  vec2 f0 = floor(g), fr = g - f0, f1 = min(f0 + 1.0, uG - 1.0);
  vec2 blk = uBlk[vi];
  vUv0 = frameUv(f0, rel, R, blk); vUv1 = frameUv(vec2(f1.x, f0.y), rel, R, blk);
  vUv2 = frameUv(vec2(f0.x, f1.y), rel, R, blk); vUv3 = frameUv(f1, rel, R, blk);
  vW = vec4((1.0 - fr.x) * (1.0 - fr.y), fr.x * (1.0 - fr.y), (1.0 - fr.x) * fr.y, fr.x * fr.y);
  vBr = ROT(br); vBu = ROT(bu); vBf = ROT(vO); vTint = iTint;
  vec4 mvPosition = viewMatrix * vec4(pW, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const IMP_FS = /* glsl */`
uniform sampler2D uAlb; uniform sampler2D uNrm;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform float uTrans, uPremul;
varying vec2 vUv0; varying vec2 vUv1; varying vec2 vUv2; varying vec2 vUv3; varying vec4 vW;
varying vec3 vTint; varying float vFade; varying vec3 vBr; varying vec3 vBu; varying vec3 vBf;
#include <common>
#include <fog_pars_fragment>
void main() {
  if (${IGN} < 1.0 - vFade) discard;   // complement of the near mesh's dither
  vec4 a = texture2D(uAlb, vUv0, -0.6) * vW.x + texture2D(uAlb, vUv1, -0.6) * vW.y + texture2D(uAlb, vUv2, -0.6) * vW.z + texture2D(uAlb, vUv3, -0.6) * vW.w; // a sharper mip: leaves, not a smudge
  if (uPremul > .5) a.rgb /= max(a.a, .02); // baked premultiplied (src/nature/proctrees.js): the true leaf colour right to the edge, no dark rim against the sky
  float cov = clamp((a.a - 0.5) / max(fwidth(a.a), 1e-3) + 0.5, 0.0, 1.0);
  if (cov < 0.5) discard; // below this the fringe has no MSAA to soften it and reads as a dark halo
  vec3 nt = (texture2D(uNrm, vUv0).xyz * vW.x + texture2D(uNrm, vUv1).xyz * vW.y + texture2D(uNrm, vUv2).xyz * vW.z + texture2D(uNrm, vUv3).xyz * vW.w) * 2.0 - 1.0;
  vec3 N = normalize(vBr * nt.x + vBu * nt.y + vBf * max(nt.z, 0.05));
  float ndl = dot(N, uSunDir);
  float thru = pow(max(dot(-vBf, uSunDir), 0.0), 5.0) * (1.0 - 0.6 * abs(dot(N, vBf))); // looking toward the sun through the crown: its thin edges glow most
  vec3 irr = uSunCol * max(ndl, 0.0) + mix(uGround, uSky, 0.5 * N.y + 0.5) + uSunCol * (uTrans * max(-ndl, 0.0) + thru * 0.9) * vec3(1.0, 1.08, 0.55);
  gl_FragColor = vec4(a.rgb * vTint * irr * RECIPROCAL_PI, cov);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function impostorMaterial(THREE, sp, U) {
  const V = sp.variants;
  const uVar = Array.from({ length: 8 }, (_, i) => { const v = V[Math.min(i, V.length - 1)]; return new THREE.Vector4(v.center[0], v.center[1], v.center[2], v.radius); });
  const uBlk = Array.from({ length: 8 }, (_, i) => { const v = V[Math.min(i, V.length - 1)]; return new THREE.Vector2(v.block[0], v.block[1]); });
  const m = new THREE.ShaderMaterial({
    vertexShader: IMP_VS, fragmentShader: IMP_FS, fog: true, alphaToCoverage: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
  });
  Object.assign(m.uniforms, U, sp.hasLod || sp.lods.some(l => l) ? (sp.near != null ? { uNear: { value: sp.near } } : {}) : { uNear: { value: 0 }, uBand: { value: 1e-3 } }, { // sp.near: small plants swap to their impostor sooner
    uAlb: { value: sp.alb }, uNrm: { value: sp.nrm }, uVar: { value: uVar }, uBlk: { value: uBlk }, uSway: { value: sp.sway ?? 0.012 },
    uBlocks: { value: new THREE.Vector2(sp.blocks[0], sp.blocks[1]) }, uG: { value: sp.G }, uTrans: { value: sp.trans ?? 0.18 }, uPremul: { value: sp.premul ? 1 : 0 },
  });
  if (sp.imps) sp.imps.push(m);
  return m;
}

// near-mesh material patch, the way Unreal shades foliage: dithered fade-out beyond uNear (the impostor fades in under
// it), wind sway growing with height plus a flutter on the leaves, an anti-aliased alpha cut that keeps its coverage in
// the distance, and two-sided foliage: light coming through the leaves when they're backlit or you look toward the
// sun (or a lamp) through the crown, after its shadow (RE_Direct_Leaf).
function patchNear(mat, U, sway, leaf) {
  const SW = { value: sway };
  mat.onBeforeCompile = sh => {
    for (const k of ['uNear', 'uBand', 'uTime', 'uWind', 'uGust', 'uSunDir', 'uSunCol']) sh.uniforms[k] = U[k];
    sh.uniforms.uSway = SW; // a uniform, not a constant: every species shares the same two programs (each one costs half a second to compile on Windows)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uNear, uBand, uTime, uWind, uGust, uSway; varying float vNearFade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ipos = vec3(instanceMatrix[3]);
          vNearFade = 1.0 - smoothstep(uNear, uNear + uBand, distance(ipos, cameraPosition));
          float hgt = max(transformed.y, 0.0), ph = dot(ipos.xz, vec2(0.13, 0.17));
          float wave = 0.5 + 0.5 * sin(dot(ipos.xz, vec2(0.013, 0.007)) - uTime * 1.7), sw = uWind * uSway * hgt * hgt / (1.0 + hgt) * (0.6 + uGust * wave); // gusts roll across as waves
          transformed.x += sin(uTime * 1.3 + ph + transformed.y * 0.4) * sw;
          transformed.z += cos(uTime * 1.1 + ph * 1.3 + transformed.x * 0.4) * sw * 0.7;
          ${leaf ? 'transformed += objectNormal * sin(uTime * 6.3 + dot(transformed, vec3(3.1, 1.7, 2.3)) + ph) * 0.025 * uWind * min(hgt, 1.0);' : ''}
        #else
          vNearFade = 1.0;
        #endif`);
    let fs = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNearFade; uniform vec3 uSunDir, uSunCol;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${IGN} >= vNearFade) discard;`)
      .replace('#include <normal_fragment_begin>', leaf ? `#include <normal_fragment_begin>
        normal = normalize(vNormal); // leaf normals point out of the crown on both faces: a flipped back face lit the inside` : '#include <normal_fragment_begin>');
    if (leaf) fs = fs
      .replace('#include <alphatest_fragment>', `{ // keep thin leaves from thinning out with the mip level, then cut at 0.5
          vec2 tsz = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * tsz), dy = dFdy(vMapUv * tsz);
          float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          diffuseColor.a *= 1.0 + mip * 0.25;
          float cov = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 1e-3) + 0.5, 0.0, 1.0); // alpha to coverage: MSAA-smooth leaf edges
          if (cov < 0.02) discard;
          diffuseColor.a = cov;
        }`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        // light through the leaves, per light and after its shadow (the sun, the moon, a street lamp): a leaf lit from
        // behind glows yellow-green, most where you look toward the light through it (the GDC 2011 fast translucency:
        // the view against the light bent by the normal), and not at all where the crown shades it
        void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
          RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          vec3 Lt = directLight.direction + geometryNormal * 0.3;
          float back = max(dot(-geometryNormal, directLight.direction), 0.0), thru = pow(clamp(dot(geometryViewDir, -normalize(Lt)), 0.0, 1.0), 5.0);
          reflectedLight.directDiffuse += directLight.color * material.diffuseColor * (back * 0.35 + thru * 1.4) * vec3(1.0, 1.08, 0.55) * RECIPROCAL_PI;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { // and what the whole crown passes on, scattered leaf to leaf: a soft glow toward a low sun even in its own shade
          vec3 Ls = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz), V = normalize(vViewPosition);
          float thru = pow(max(dot(-V, Ls), 0.0), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * thru * 0.22 * vec3(1.0, 1.08, 0.55) * RECIPROCAL_PI; }`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'nearveg4' + (leaf ? 'leaf' : '');
}

// ---------------------------------------------------------------- the renderer
export class Vegetation {
  constructor(THREE, lib, scene, U, opts = {}) {
    this.THREE = THREE; this.lib = lib; this.scene = scene; this.U = U;
    this.opts = Object.assign({ cell: 64, nearShadows: true, reach: false }, opts);
    // reach (the core's big planting): each species' impostor buffer holds only the cells within its reach of the camera
    // (gather): all the map's 1.7 million were drawn every frame and dropped one by one in the vertex shader past it
    this.reachQ = []; this.reachAt = { x: 1e9, z: 1e9 };
    this.inst = new Map(); // species -> { x: [], y, z, rot, s, v, tr, tg, tb }
    this.near = new Map(); // `${species}/${variant}` -> InstancedMesh
    this.grid = new Map(); // cell -> [species index, instance index, ...]
    this.last = { x: 1e9, z: 1e9, t: -1e9 };
  }
  add(species, x, y, z, rot, s, variant, tint) {
    if (!this.lib.species.has(species)) return false;
    let a = this.inst.get(species);
    if (!a) { a = { x: [], y: [], z: [], rot: [], s: [], v: [], t: [] }; this.inst.set(species, a); }
    a.x.push(x); a.y.push(y); a.z.push(z); a.rot.push(rot); a.s.push(s); a.v.push(variant); a.t.push(tint[0], tint[1], tint[2]);
    return true;
  }
  // knock one plant out (a car drove through it): scale 0 in the impostors and the near meshes. Returns its size.
  hide(species, i) {
    const a = this.inst.get(species); if (!a || a.s[i] === 0) return null;
    const sp = this.lib.species.get(species), V = sp.variants[a.v[i]] || sp.variants[0], out = { h: V.height * a.s[i], w: V.width * a.s[i] };
    a.s[i] = 0;
    const m = this.meshes && this.meshes.get(species), k = this._slot(a, i); if (m && k >= 0) { const at = m.geometry.attributes.iSV; at.array[k * 2] = 0; at.addUpdateRange(k * 2, 1); at.needsUpdate = true; }
    this.last.t = 1e9; // re-gather the near meshes next frame
    return out;
  }
  // put back a plant hide() took out, at its scale s (a shop's room you stood in, its street tree's canopy through the wall)
  unhide(species, i, s) {
    const a = this.inst.get(species); if (!a) return; a.s[i] = s;
    const m = this.meshes && this.meshes.get(species), k = this._slot(a, i); if (m && k >= 0) { const at = m.geometry.attributes.iSV; at.array[k * 2] = s; at.addUpdateRange(k * 2, 1); at.needsUpdate = true; }
    this.last.t = 1e9;
  }
  // the plants standing within r of (x, z) as [species, index, scale, crown width], from the cells flush() filed them in
  around(x, z, r) {
    const C = this.opts.cell, out = [];
    for (let gx = Math.floor((x - r) / C); gx <= Math.floor((x + r) / C); gx++) for (let gz = Math.floor((z - r) / C); gz <= Math.floor((z + r) / C); gz++) {
      const c = this.grid.get(gx * 100000 + gz); if (!c) continue;
      for (let k = 0; k < c.length; k += 2) { const sp = this.order[c[k]], a = this.inst.get(sp), i = c[k + 1]; if (!a.s[i] || Math.hypot(a.x[i] - x, a.z[i] - z) > r) continue; const V = this.lib.species.get(sp).variants; out.push([sp, i, a.s[i], (V[a.v[i]] || V[0]).width * a.s[i], a.x[i], a.z[i]]); }
    }
    return out;
  }
  // one plant as a standalone object at the origin (its own near mesh: same model, materials, size, turn and tint), so a
  // tree a car knocks over falls as the tree you saw. Call before hide(). null when the species has no near mesh.
  standalone(species, i) {
    const a = this.inst.get(species); if (!a || !a.s[i] || !this.order) return null;
    const im = this.near.get(`${this.order.indexOf(species)}/${a.v[i]}`); if (!im) return null;
    const { THREE } = this, one = new THREE.InstancedMesh(im.geometry, im.material, 1); // same shader path as the near meshes
    one.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a.rot[i]), new THREE.Vector3().setScalar(a.s[i])));
    one.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([a.t[i * 3], a.t[i * 3 + 1], a.t[i * 3 + 2]]), 3);
    one.castShadow = im.castShadow; one.layers.mask = im.layers.mask; one.receiveShadow = true; one.frustumCulled = false; one.name = 'fallen:' + species;
    return one;
  }
  count() { let n = 0; for (const a of this.inst.values()) n += a.x.length; return n; }
  // where plant i sits in its species' buffer (with reach on, only the gathered ones are in it): -1 when it isn't
  _slot(a, i) { return !this.opts.reach ? i : a.slot && i < a.slot.length ? a.slot[i] : -1; }
  // how far a species is drawn: the vertex shader's own cut (uFar, sooner for small plants) for its biggest plant
  _reach(name, a) { const V = this.lib.species.get(name).variants; let r = 0; for (const v of V) r = Math.max(r, v.radius || 1); return this.U.uFar.value * Math.min(1, Math.max(0.3, r * (a.maxS || 1) / 3.5)) + 120; } // (+ more than the 90 m you move between gathers)
  // refill one species' buffer with the cells within its reach of (cx, cz)
  _gather(name, cx, cz) {
    const a = this.inst.get(name), m = this.meshes && this.meshes.get(name); if (!a || !m || !a.cells) return;
    const n = a.x.length, g = m.geometry, P = g.attributes.iPos, SV = g.attributes.iSV, T = g.attributes.iTint, R = this._reach(name, a), RC = Vegetation.REACH_CELL;
    if (!a.slot || a.slot.length < n) { const o = a.slot; a.slot = new Int32Array(Math.ceil(n * 1.25)).fill(-1); if (o) a.slot.set(o); }
    if (a.rev) for (let k = 0; k < a.nIn; k++) a.slot[a.rev[k]] = -1;
    if (!a.rev || a.rev.length < P.count) a.rev = new Int32Array(P.count);
    let k = 0; const p = P.array, sv = SV.array, t = T.array;
    for (let gx = Math.floor((cx - R) / RC); gx <= Math.floor((cx + R) / RC); gx++) for (let gz = Math.floor((cz - R) / RC); gz <= Math.floor((cz + R) / RC); gz++) {
      const dx = Math.max(0, Math.abs(cx - (gx + 0.5) * RC) - RC / 2), dz = Math.max(0, Math.abs(cz - (gz + 0.5) * RC) - RC / 2); if (dx * dx + dz * dz > R * R) continue;
      const list = a.cells.get(gx * 100000 + gz); if (!list) continue;
      for (const i of list) {
        p[k * 4] = a.x[i]; p[k * 4 + 1] = a.y[i]; p[k * 4 + 2] = a.z[i]; p[k * 4 + 3] = a.rot[i]; sv[k * 2] = a.s[i]; sv[k * 2 + 1] = a.v[i];
        t[k * 3] = a.t[i * 3]; t[k * 3 + 1] = a.t[i * 3 + 1]; t[k * 3 + 2] = a.t[i * 3 + 2]; a.slot[i] = k; a.rev[k] = i; k++;
      }
    }
    for (const at of [P, SV, T]) { at.clearUpdateRanges(); at.addUpdateRange(0, k * at.itemSize); at.needsUpdate = true; }
    g.instanceCount = k; a.nIn = k;
  }
  // with reach on, once a frame: as you move (or plants arrive), re-gather a species at a time, the biggest first
  reach(cx, cz) {
    if (!this.opts.reach || !this.meshes) return;
    const A = this.reachAt;
    if (Math.hypot(cx - A.x, cz - A.z) > 90) { A.x = cx; A.z = cz; for (const name of this.meshes.keys()) if (!this.reachQ.includes(name)) this.reachQ.push(name); }
    const t0 = performance.now();
    while (this.reachQ.length && performance.now() - t0 < 1.5) this._gather(this.reachQ.shift(), A.x, A.z);
  }
  build() { this.flush(); }
  async buildAsync() { this.flush(true); }
  // Upload what add() has put in since the last flush: plants come in a tile at a time (index.html plantNature), each
  // tile's instances appended to its species' buffers and sent to the GPU as a range, so the trees round you show
  // while the rest of the map is still being planted. hide: new meshes start hidden (shown once their shaders are in).
  // this.added: the meshes this flush created.
  flush(hide) {
    const { THREE } = this; this.added = []; this.order = this.order || []; this.meshes = this.meshes || new Map(); this.done = this.done || new Map();
    for (const [name, a] of this.inst) {
      const n = a.x.length, done = this.done.get(name) || 0; if (n === done) continue;
      let mesh = this.meshes.get(name), si = this.order.indexOf(name);
      if (!mesh) {
        si = this.order.length; this.order.push(name);
        const g = this._geometry(Math.max(512, Math.ceil(n * 1.25)));
        mesh = new THREE.Mesh(g, impostorMaterial(THREE, this.lib.species.get(name), this.U)); mesh.frustumCulled = false; mesh.renderOrder = 1;
        mesh.name = 'impostors:' + name; if (hide) mesh.visible = false; this.scene.add(mesh); this.added.push(mesh); this.meshes.set(name, mesh);
      } else if (n > mesh.geometry.attributes.iPos.count) { // grow: a bigger buffer, the old one dropped
        const old = mesh.geometry, g = this._geometry(Math.ceil(n * 1.5));
        for (const k of ['iPos', 'iSV', 'iTint']) g.attributes[k].array.set(old.attributes[k].array.subarray(0, (this.opts.reach ? a.nIn || 0 : done) * g.attributes[k].itemSize));
        g.instanceCount = this.opts.reach ? a.nIn || 0 : done; mesh.geometry = g; old.dispose();
      }
      if (this.opts.reach) { // filed by cell; the buffer is refilled with what's in reach (gather), not appended
        const RC = Vegetation.REACH_CELL; a.cells = a.cells || new Map(); let ms = a.maxS || 0;
        for (let i = done; i < n; i++) { const k = Math.floor(a.x[i] / RC) * 100000 + Math.floor(a.z[i] / RC); let c = a.cells.get(k); if (!c) a.cells.set(k, c = []); c.push(i); if (a.s[i] > ms) ms = a.s[i]; }
        a.maxS = ms; this.done.set(name, n); if (!this.reachQ.includes(name)) this.reachQ.push(name);
        const C = this.opts.cell;
        for (let i = done; i < n; i++) { const k = Math.floor(a.x[i] / C) * 100000 + Math.floor(a.z[i] / C); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(si, i); }
        this._ensureNear(si, name, hide); continue;
      }
      const g = mesh.geometry, P = g.attributes.iPos, SV = g.attributes.iSV, T = g.attributes.iTint;
      for (let i = done; i < n; i++) {
        P.array[i * 4] = a.x[i]; P.array[i * 4 + 1] = a.y[i]; P.array[i * 4 + 2] = a.z[i]; P.array[i * 4 + 3] = a.rot[i];
        SV.array[i * 2] = a.s[i]; SV.array[i * 2 + 1] = a.v[i]; T.array[i * 3] = a.t[i * 3]; T.array[i * 3 + 1] = a.t[i * 3 + 1]; T.array[i * 3 + 2] = a.t[i * 3 + 2];
      }
      if (done) { P.addUpdateRange(done * 4, (n - done) * 4); SV.addUpdateRange(done * 2, (n - done) * 2); T.addUpdateRange(done * 3, (n - done) * 3); }
      P.needsUpdate = SV.needsUpdate = T.needsUpdate = true; g.instanceCount = n; this.done.set(name, n);
      // spatial grid for the near-LOD gather
      const C = this.opts.cell;
      for (let i = done; i < n; i++) { const k = Math.floor(a.x[i] / C) * 100000 + Math.floor(a.z[i] / C); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(si, i); }
      this._ensureNear(si, name, hide);
    }
    this.last.t = 1e9; // gather the near meshes again next frame
    return this.added;
  }
  _geometry(cap) {
    const { THREE } = this, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('iSV', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2));
    g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); g.instanceCount = 0; return g;
  }
  // near meshes, one InstancedMesh per variant whose LOD has loaded (they load in the background: loadVegetation)
  _ensureNear(si, name, hide) {
    const { THREE } = this, sp = this.lib.species.get(name);
    sp.lods.forEach((lod, v) => {
      const key = `${si}/${v}`; if (!lod || this.near.has(key)) return;
      const mats = lod.mats.map(m0 => {
        const leaf = !!m0.map && (m0.transparent || m0.alphaTest > 0 || /leaf|frond|foliage|needle|petal|blade/i.test(m0.name || '')); // the leaf cards (their texture has alpha; some GLBs, the palms', mark them opaque: by name, else each card is a solid triangle)
        const m = m0.clone(); m.vertexColors = true; m.side = THREE.DoubleSide; m.roughness = leaf ? 0.75 : 0.92; m.metalness = 0;
        m.transparent = false; m.alphaTest = leaf ? 0.5 : 0; m.alphaToCoverage = leaf; m.depthWrite = true; m.envMapIntensity = 0.4; m.normalMap = null;
        m.aoMap = m.roughnessMap = m.metalnessMap = m.emissiveMap = null; // the AO is in the vertex colours; with only a colour map every species shares one leaf and one wood program
        patchNear(m, sp.near != null ? { ...this.U, uNear: { value: sp.near } } : this.U, sp.sway ?? 0.012, leaf); return m;
      });
      const im = new THREE.InstancedMesh(lod.geo, mats, 64); im.count = 0; im.frustumCulled = false;
      im.castShadow = this.opts.nearShadows; im.receiveShadow = true; im.name = `near:${name}/${v}`;
      if (this.opts.farLayer != null && sp.near == null) im.layers.enable(this.opts.farLayer); // a tree (not a shrub, which hands over by 30 m) shadows the far cascade too
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(64 * 3), 3);
      if (hide) im.visible = false; this.scene.add(im); this.near.set(key, im); if (this.added) this.added.push(im);
    });
  }
  // gather plants within the near radius into the near InstancedMeshes (cheap; runs when the camera moved)
  updateNear(cx, cz) {
    const { THREE } = this, R = this.U.uNear.value + this.U.uBand.value + 2, C = this.opts.cell, R2 = R * R;
    if (!this.order) return; // not built yet
    if (this.order.some(n => this.lib.species.get(n).lods.some((l, v) => l && !this.near.has(`${this.order.indexOf(n)}/${v}`)))) this.order.forEach((n, si) => this._ensureNear(si, n));
    const r2 = this.order.map(n => { const sp = this.lib.species.get(n); return sp && sp.near != null ? (sp.near + this.U.uBand.value + 2) ** 2 : R2; });
    const lists = new Map();
    for (let gx = Math.floor((cx - R) / C); gx <= Math.floor((cx + R) / C); gx++)
      for (let gz = Math.floor((cz - R) / C); gz <= Math.floor((cz + R) / C); gz++) {
        const c = this.grid.get(gx * 100000 + gz); if (!c) continue;
        for (let k = 0; k < c.length; k += 2) {
          const si = c[k], i = c[k + 1], a = this.inst.get(this.order[si]);
          const dx = a.x[i] - cx, dz = a.z[i] - cz; if (dx * dx + dz * dz > r2[si]) continue;
          const key = `${si}/${a.v[i]}`; if (!this.near.has(key)) continue;
          let l = lists.get(key); if (!l) lists.set(key, l = []); l.push(i);
        }
      }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [key, im] of this.near) {
      const l = lists.get(key) || [];
      if (l.length > im.instanceMatrix.count) { // grow
        const cap = Math.ceil(l.length * 1.5); const old = im;
        const nim = new THREE.InstancedMesh(old.geometry, old.material, cap); nim.frustumCulled = false; nim.castShadow = old.castShadow; nim.layers.mask = old.layers.mask; nim.receiveShadow = true; nim.name = old.name;
        nim.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        this.scene.remove(old); this.scene.add(nim); this.near.set(key, nim); old.dispose?.();
      }
      const m = this.near.get(key), a = this.inst.get(this.order[+key.split('/')[0]]);
      l.forEach((i, j) => {
        q.setFromAxisAngle(up, a.rot[i]); m4.compose(v.set(a.x[i], a.y[i], a.z[i]), q, s.setScalar(a.s[i])); m.setMatrixAt(j, m4);
        m.instanceColor.setXYZ(j, a.t[i * 3], a.t[i * 3 + 1], a.t[i * 3 + 2]);
      });
      m.count = l.length; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      if (l.length) m.layers.enable(0); else m.layers.disable(0); // an empty one stays out of both passes (three would still bind its program and uniforms to draw zero plants)
    }
  }
  update(dt, camera, sun, hemi) {
    const U = this.U; U.uTime.value += dt;
    { // wind comes in gusts: a slow swell (incommensurate sines), the trees lean harder and the grass waves run faster
      const t = U.uTime.value, g = Math.max(0, Math.min(1, 0.5 + 0.28 * Math.sin(t * 0.31) + 0.18 * Math.sin(t * 0.73 + 1.3) + 0.12 * Math.sin(t * 1.91 + 0.4)));
      U.uGust.value = g; U.uWind.value = U.uWindBase.value * (0.6 + 0.7 * g);
    }
    U.uSunDir.value.subVectors(sun.position, sun.target.position).normalize();
    U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
    U.uSky.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.uGround.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
    const p = camera.position, L = this.last; L.t += dt;
    if (Math.hypot(p.x - L.x, p.z - L.z) > 6 || L.t > 2) { this.updateNear(p.x, p.z); L.x = p.x; L.z = p.z; L.t = 0; }
    this.reach(p.x, p.z);
  }
}
Vegetation.REACH_CELL = 256; // m: the cells the reach gathers whole
