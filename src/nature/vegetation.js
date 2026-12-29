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

import { pause } from '../pause.js';
import { leafGrain, GRAIN_GLSL, GRAIN_MEAN } from './leafgrain.js';
import { isLeaf, packDepth, packNear } from './packnear.js';
import { crownAO } from './crownao.js';
import { thin, weld } from './thin.js';
import { lodReady } from '../meshlod.js';
import { ROWS, STRIPS_GLSL, cardGeometry, loadStrips, outlineOf } from './strips.js';

export const IGN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

// ---------------------------------------------------------------- loading
// maxTex: the impostor atlases are cut down to this many pixels on their long side (up to 3072 x 3072 each, ~290 MB of
// GPU memory for the set; 1024 on Potato), off the main thread, and their decoded copies let go once they're up.
export async function loadVegetation(THREE, gltfLoader, renderer, base = 'assets/nature/', { maxTex = 0, drop = null } = {}) {
  const [man] = await Promise.all([fetch(base + 'veg.json').then(r => r.json()), loadStrips(THREE, base).catch(e => console.warn('[veg] no outlines: whole cards', e))]);
  if (drop) for (const k of drop) delete man.species[k]; // (drop: species grown in code instead, not downloaded)
  const texLoader = new THREE.TextureLoader();
  const cut = t => { const im = t.image, s = maxTex / Math.max(im.width, im.height); if (!(s < 1) || typeof createImageBitmap === 'undefined') return t;
    return createImageBitmap(im, { resizeWidth: Math.round(im.width * s), resizeHeight: Math.round(im.height * s), resizeQuality: 'high', imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      .then(b => { t.image = b; t.flipY = false; t.onUpdate = () => { t.onUpdate = null; t.image = null; b.close(); }; return t; }, () => t); };
  const tex = (url, srgb) => texLoader.loadAsync(url).then(t => t.image && t.image.decode ? t.image.decode().then(() => t, () => t) : t).then(cut).then(t => { // decoded off the main thread now, not in the frame that uploads it
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; if (srgb) t.userData.cut = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t;
  });
  const species = new Map();
  // the impostor atlases first (they draw every plant); the near meshes arrive in the background, and a species shows
  // them from the moment they're in (Vegetation picks them up)
  await Promise.all(Object.entries(man.species).map(async ([name, sp]) => {
    const [alb, nrm] = await Promise.all([tex(base + sp.atlas + '_alb.webp', true), tex(base + sp.atlas + '_nrm.webp', false)]);
    const rec = { name, ...sp, alb, nrm, lods: sp.variants.map(() => null), hasLod: sp.variants.some(v => v.lod), imps: [] };
    const in_ = sp.variants.map(() => null); let pending = sp.variants.filter(v => v.lod).length, failed = 0;
    sp.variants.forEach((v, i) => { if (v.lod) gltfLoader.loadAsync(base + v.lod).then(g => {
      const lod = mergeLod(THREE, g.scene); if (lod) crownAO(lod.geo); in_[i] = lod; if (!lod) failed++; }).catch(e => { failed++; console.warn('[veg] near model failed:', v.lod, e && e.message || e); })
      .finally(() => { if (--pending) return; // all in: one texture array for the species, then they show (its textures go up now, not in the frame that first draws it)
        rec.lods = in_; try { packNear(THREE, renderer, rec); } catch (e) { console.warn('[veg] not packed:', name, e && e.message || e); }
        lighten(THREE, rec);
        for (const l of rec.lods) if (l && !l.pack) for (const m of l.mats) if (m && m.map) try { renderer.initTexture(m.map); } catch (e) { }
        if (failed && !rec.lods.some(l => l)) noNear(rec); }); });
    species.set(name, rec);
  }));
  return { THREE, species };
}

// the plants grown in code and the scanned ones (speciesFrom), once they and their `near` are set: one texture array and
// one draw a plant instead of one each for its wood and its leaves, and the lighter copies
export async function prepare(THREE, renderer, species) {
  for (const rec of species) { if (!rec.procedural || rec.prepared) continue; rec.prepared = true;
    try { packNear(THREE, renderer, rec, true); } catch (e) { console.warn('[veg] not packed:', rec.name, e && e.message || e); }
    await lighten(THREE, rec); }
}

// a species' near models, made cheaper to draw: shared corners stored once, and a lighter copy (l.thin) for the plants
// further off than thinFrom() (updateNear picks). A model and its copy share their material, so there's no extra program.
export const thinFrom = (near, R) => near != null ? Math.max(8, near * 0.42) : Math.max(16, R * 0.4);
export async function lighten(THREE, rec) {
  await lodReady; // (without WebAssembly only whole leaves are dropped)
  for (const l of rec.lods) { if (!l || l.thin !== undefined || l.geo.groups.length > 1) continue; l.thin = null;
    try { weld(THREE, l.geo); if (!l.geo.boundingBox) l.geo.computeBoundingBox(); const b = l.geo.boundingBox, size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, 0.1);
      const g = thin(THREE, l.geo, 0.36, { cards: !l.geo.attributes.aLay && [].concat(l.mats || l.mat || []).some(m => m && m.alphaTest > 0), error: Math.min(0.02, thinFrom(rec.near, 40) * 0.0015 / size) }); /* what moves stays about a pixel at that distance */ if (g && l.geo.groups.length) g.addGroup(0, g.index.count, l.geo.groups[0].materialIndex); l.thin = g;
    } catch (e) { console.warn('[veg] no lighter copy:', rec.name, e && e.message || e); }
    await pause(); }
}

// a species whose near models all failed keeps its impostors at every distance (they hide inside the near radius, where
// the near mesh takes over: without one the plants vanished as you came up to them)
function noNear(rec) {
  rec.hasLod = false;
  for (const m of rec.imps) { m.uniforms.uNear = { value: 0 }; m.uniforms.uBand = { value: 1e-3 }; }
}
// flatten a GLB scene into one geometry with material groups
export function mergeLod(THREE, root) {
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
    uTime: { value: 0 }, uWindDir: { value: new THREE.Vector2(0.92, 0.39) }, uWind: { value: 1 }, uWindBase: { value: 1 }, uGust: { value: 0.5 }, uNear: { value: 55 }, uBand: { value: 3 }, uFar: { value: 2400 },
    uCam: { value: new THREE.Vector3() }, // where you look from (the shadow pass's own camera is the sun)
    uGrain: { value: leafGrain(THREE) }, uSamples: { value: 4 }, // the leaves' grain (leafgrain.js); how many samples a pixel has (0: none, an edge is there or not)
  };
}

// ---------------------------------------------------------------- the wind
// One wind for the whole map (uWindDir, the way it blows: inland by day, out to sea on a Santa Ana), its gusts rolling across the land as
// waves you can follow from tree to tree. A plant gives to it in three orders:
//   the trunk    bends downwind and rocks about that lean, more the higher up (sway: its species' share)
//   the limbs    each main limb, with all that grows on it, swings on a phase of its own, up and down more than sideways, a willow's whips far
//                more than an oak's limb (aWnd.y: how far this corner swings, set as the tree is grown: src/nature/proctrees.js)
//   the leaves   each sprig flutters about its own foot (aWnd.z), quickly and only a little; a gust sets more of them going
// All of it dies down to a stir in still air. The far cards take the trunk's part alone (it is all that shows from there), the shadows all of it.
//   vec2 windLean(root, hgt, gust): the trunk's shift in world metres a metre of sway      aWnd: limb's phase, its swing, flutter, sprig's phase
export const GUST_GLSL = /* glsl */`
uniform vec2 uWindDir;
float windGust(vec2 r) { float a = dot(r, uWindDir) * 0.021, b = dot(r, vec2(-uWindDir.y, uWindDir.x)) * 0.009; return 0.5 + 0.32 * sin(a - uTime * 1.15 + sin(b) * 1.4) + 0.18 * sin(a * 2.7 - uTime * 1.9 + b * 3.0); }
`; // (the grass uses it too: groundcover.js)
const WIND_GLSL = GUST_GLSL + /* glsl */`
vec2 windLean(vec2 r, float hgt, float gust) {
  float ph = dot(r, vec2(0.13, 0.17)), sw = uWind * uSway * hgt * hgt / (1.0 + hgt) * (0.45 + uGust * 1.1 * gust);
  return (uWindDir * (0.62 + 0.5 * sin(uTime * (1.05 + 0.3 * fract(ph * 1.7)) + ph)) + vec2(-uWindDir.y, uWindDir.x) * 0.34 * sin(uTime * 0.83 + ph * 1.9)) * sw;
}
`;
const SWAY_GLSL = /* glsl */`
attribute vec4 aWnd;
vec3 plantSway(vec3 p, vec3 n, mat4 im, float leaf) { // in the plant's own axes and size
  vec3 X = im[0].xyz, Z = im[2].xyz; float s = max(length(X), 1e-3); X /= s; Z /= s; vec2 r = im[3].xz; float hgt = max(p.y, 0.0), gust = windGust(r), ph = dot(r, vec2(0.13, 0.17));
  vec2 w = windLean(r, hgt, gust), D = uWindDir; vec3 along = vec3(D.x * X.x + D.y * X.z, 0.0, D.x * Z.x + D.y * Z.z), across = vec3(-along.z, 0.0, along.x);
  vec3 o = vec3(w.x * X.x + w.y * X.z, 0.0, w.x * Z.x + w.y * Z.z);
  if (aWnd.w < 0.998) {
    float a = aWnd.x * 18.8496 + ph * 2.3, blow = uWind * (0.25 + 1.15 * uGust * gust), f = aWnd.y * blow * 0.9, slow = 1.0 / (1.0 + aWnd.y * 1.2); // (a long limb swings slower)
    o += f * (along * (0.3 + 0.42 * sin(uTime * 2.1 * slow + a)) + vec3(0.0, 1.0, 0.0) * (0.5 * sin(uTime * 2.7 * slow + a * 1.7) - 0.12) + across * 0.3 * sin(uTime * 1.6 * slow + a * 2.3));
    float b = aWnd.w * 6.2832 * 5.0 + a, busy = smoothstep(0.15, 0.9, blow * (0.6 + 0.4 * sin(uTime * 0.9 + b * 3.1)));
    o += aWnd.z * (0.006 + 0.03 * busy) * (n * sin(uTime * 7.3 + b * 2.0) + across * 0.7 * sin(uTime * 5.9 + b * 3.0) + vec3(0.0, 0.5, 0.0) * sin(uTime * 9.1 + b));
  } else if (leaf > 0.5) o += n * sin(uTime * 6.3 + dot(p, vec3(3.1, 1.7, 2.3)) + ph) * 0.02 * uWind * min(hgt, 1.0);
  return o;
}
`;

// ---------------------------------------------------------------- impostor material
// (GFX.far, src/gfx.js) strips: how far the trees' cards are strips along their outline, not a box round it (m; 0: a box everywhere);
// cheap: one picture a pixel and no leaf grain
export const FAR = { strips: 0, cheap: false, people: 80 };
const IMP_VS = /* glsl */`
uniform vec4 uVar[8]; uniform vec2 uBlk[8]; uniform vec2 uBlocks; uniform float uG;
uniform float uNear, uBand, uFar, uTime, uWind, uGust, uSway;
attribute vec4 iPos;   // base x, y, z, rotation about Y
attribute float iS;    // scale
attribute vec4 iTV;    // tint x 128 (r, g, b), variant
varying vec2 vUv0; varying vec2 vUv1; varying vec2 vUv2; varying vec2 vUv3; varying vec4 vW;
varying vec3 vTint; varying float vFade; varying vec3 vBr; varying vec3 vBu; varying vec3 vBf; varying vec4 vCard;
${WIND_GLSL}
#include <fog_pars_vertex>
#ifdef HUG
${STRIPS_GLSL}
#endif
vec3 decodeDir(vec2 f) {
  vec2 ab = (f + 0.5) / uG * 2.0 - 1.0;
  vec3 d = vec3((ab.x + ab.y) * 0.5, 0.0, (ab.x - ab.y) * 0.5); d.y = 1.0 - abs(d.x) - abs(d.z); return normalize(d);
}
vec2 frameUv(vec2 f, vec3 rel, float R, vec2 blk) {
  vec3 d = decodeDir(f); vec3 u = normalize(vec3(0.0, 1.0, 0.0) - d * d.y); vec3 r = cross(u, d);
  vec2 uv = clamp(vec2(dot(rel, r), dot(rel, u)) / (2.0 * R) + 0.5, 0.004, 0.996);
  return (blk + (f + uv) / uG) / uBlocks;
}
#ifdef SUN_SHADOW
uniform vec3 uSunDir, uCam; uniform float uShNear;
#endif
void main() {
  int vi = int(iTV.w + 0.5); vec4 cr = uVar[vi]; float R = cr.w; float s = iS;
  float cs = cos(iPos.w), sn = sin(iPos.w);
  #define ROT(v) vec3(cs * (v).x + sn * (v).z, (v).y, -sn * (v).x + cs * (v).z)
  #define IROT(v) vec3(cs * (v).x - sn * (v).z, (v).y, sn * (v).x + cs * (v).z)
  vec3 cW = iPos.xyz + ROT(cr.xyz) * s; float sunk = 0.0;
  { // out of the picture (or of the shadow map's square): dropped here, before the frames are worked out
    vec4 cc = projectionMatrix * viewMatrix * vec4(cW, 1.0); float m = R * s * 1.3; vec2 e = m * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
    if (s <= 0.0 || abs(cc.x) > cc.w + e.x + m * abs(projectionMatrix[2][3]) || abs(cc.y) > cc.w + e.y + m * abs(projectionMatrix[2][3]) || cc.w < -m) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } }
  #ifdef SUN_SHADOW // the caster: the plant as the sun sees it, from where its near mesh stops casting (uShNear)
  float dBase = distance(uCam, iPos.xyz); vFade = 1.0;
  if (dBase < uShNear || dBase > uFar * clamp(R * s / 3.5, 0.3, 1.0)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec3 toCam = uSunDir;
  #else
  float dBase = distance(cameraPosition, iPos.xyz);
  vFade = smoothstep(uNear, uNear + uBand, dBase);
  // small plants stop drawing sooner: a 2 m shrub is under a pixel long before uFar, and the photo shows it there anyway
  float farD = uFar * clamp(R * s / 3.5, 0.3, 1.0);
  #ifdef HUG
  if (dBase < uPart.x || dBase >= uPart.y) vFade = 0.0; // the other mesh's: strips nearer, the box round it further off
  #endif
  if (vFade <= 0.0 || dBase > farD) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  sunk = smoothstep(farD * 0.86, farD, dBase); // out at the far end it sinks into the ground over the last stretch, never pops (dithered away, a ridge had gnats over it)
  vec3 toCam = normalize(cameraPosition - cW);
  #endif
  vec3 vO = IROT(toCam); vO.y = max(vO.y, 0.0); vO = normalize(vO + vec3(0.0, 1e-4, 0.0));
  vec3 bu = normalize(vec3(0.0, 1.0, 0.0) - vO * vO.y); vec3 br = cross(bu, vO);
  vec3 n = vO / (abs(vO.x) + abs(vO.y) + abs(vO.z));
  vec2 g = clamp((vec2(n.x + n.z, n.x - n.z) * 0.5 + 0.5) * uG - 0.5, 0.0, uG - 1.0);
  #ifdef HUG
  vec2 pc = hug(position, g, vi, dBase * 1.5 / (450.0 * projectionMatrix[1][1] * R * s)); // (a pixel and a half of room, on a picture 900 high)
  #else
  vec2 pc = position.xy;
  #endif
  vec3 rel = (br * pc.x + bu * pc.y) * R;
  #ifdef SUN_SHADOW
  // stood upright: slid along the sun's rays (the shadow on the ground stays the same) until it runs up the trunk. Square
  // to the sun it lay across the plant's own foot, and trunks 26 to 55 m off went black below the crown.
  rel += vO * (pc.y * R * min(vO.y / max(length(vO.xz), 1e-3), 2.6) - 0.05 * R);
  #endif
  vec3 pW = cW + ROT(rel) * s;
  { // the same lean as the near mesh's trunk (so the hand-over doesn't jump)
    float is = 1.0 / max(s, 1e-3), hgt = max(pW.y - iPos.y, 0.0) * is; vec2 w = windLean(iPos.xz, hgt, windGust(iPos.xz)); pW.xz += w * s; }
  pW = mix(pW, iPos.xyz, sunk);
  vec2 f0 = floor(g), fr = g - f0, f1 = min(f0 + 1.0, uG - 1.0);
  vec2 blk = uBlk[vi];
  vUv0 = frameUv(f0, rel, R, blk); vUv1 = frameUv(vec2(f1.x, f0.y), rel, R, blk);
  vUv2 = frameUv(vec2(f0.x, f1.y), rel, R, blk); vUv3 = frameUv(f1, rel, R, blk);
  vW = vec4((1.0 - fr.x) * (1.0 - fr.y), fr.x * (1.0 - fr.y), (1.0 - fr.x) * fr.y, fr.x * fr.y);
  vBr = ROT(br); vBu = ROT(bu); vBf = ROT(vO); vTint = iTV.rgb / 128.0; vCard = vec4(pc * R * s, fract(iPos.xz * 0.37) * 9.0); // (metres on the card, and a start of its own)
  vec4 mvPosition = viewMatrix * vec4(pW, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// Far leaves. The crown's picture from the four nearest of the baked directions used to be mixed: four crowns a little apart, one smooth lump. Here
// every leaf of the grain takes one of them (the nearest most often), tips its own way in the light, has its own tone, and at the rim is there or not.
const IMP_FS = /* glsl */`
uniform sampler2D uAlb; uniform sampler2D uNrm;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform float uTrans, uPremul, uSamples;
varying vec2 vUv0; varying vec2 vUv1; varying vec2 vUv2; varying vec2 vUv3; varying vec4 vW;
varying vec3 vTint; varying float vFade; varying vec3 vBr; varying vec3 vBu; varying vec3 vBf; varying vec4 vCard;
#include <common>
#include <fog_pars_fragment>
${GRAIN_GLSL}
#define GRAIN_MEAN ${GRAIN_MEAN}
void main() {
  if (${IGN} < 1.0 - vFade) discard;   // complement of the near mesh's dither
  vec2 gx = dFdx(vUv0), gy = dFdy(vUv0), px = (abs(gx) + abs(gy)) * vec2(textureSize(uAlb, 0)); float far = log2(max(px.x, px.y)); // (how many of the picture's texels a pixel covers)
  #ifdef CHEAP // Potato and Low: a leaf-sized square takes its view as the leaves do, and all of them are the grain's average leaf
  vec2 cd = fwidth(vCard.xy); float cs = 0.085 * exp2(ceil(max(log2(max(max(cd.x, cd.y) * 4.2 / 0.085, 1e-6)), 0.0)));
  vec4 g = vec4(GRAIN_MEAN); float k = fract(sin(dot(floor((vCard.xy + vCard.zw) / cs), vec2(12.9898, 78.233))) * 43758.5453);
  #else
  vec4 g = leafGrain(vCard.xy + vCard.zw, dFdx(vCard.xy), dFdy(vCard.xy), 0.085); float k = fract(g.r * 5.0 + g.g * 0.5);
  #endif
  vec4 w = vW * vW; w /= w.x + w.y + w.z + w.w; vec2 uvM = vW.x > 0.5 || (vW.x >= vW.y && vW.x >= vW.z && vW.x >= vW.w) ? vUv0 : vW.y >= vW.z && vW.y >= vW.w ? vUv1 : vW.z >= vW.w ? vUv2 : vUv3;
  vec2 uv = k < w.x ? vUv0 : k < w.x + w.y ? vUv1 : k < w.x + w.y + w.z ? vUv2 : vUv3;
  #ifdef CHEAP
  float wood = 0.0;
  #else
  float wood = 1.0 - textureGrad(uNrm, uvM, gx, gy).a; if (wood > 0.5) uv = uvM;
  #endif
  // the trunk and the limbs (and stones) from the nearest alone: whole
  vec4 a = textureGrad(uAlb, uv, gx * 0.62, gy * 0.62), n4 = textureGrad(uNrm, uv, gx * 0.8, gy * 0.8); float leaf = n4.a * (1.0 - step(0.5, wood));
  if (uPremul > .5) a.rgb /= max(a.a, .02); // baked premultiplied (src/nature/proctrees.js): the true leaf colour right to the edge, no dark rim against the sky
  a.a *= 1.0 + 0.22 * max(0.0, far - 0.6); // smaller mips average leaves with gaps: keep the crown's cover, or trees thin out with distance
  a.a += leaf * (g.r - 0.5) * 0.75 * smoothstep(0.02, 0.2, a.a); // where the picture is half leaves, half sky: this leaf or that
  float cov = clamp((a.a - 0.5) / max(fwidth(a.a), 1e-3) + 0.5, 0.0, 1.0);
  if (cov < 0.5) discard; // below this the fringe has no MSAA to soften it and reads as a dark halo
  vec3 nt = n4.xyz * 2.0 - 1.0; vec2 tip = (g.gb - 0.5) * 2.0 * leaf; float thin = 1.0 - clamp(nt.z, 0.0, 1.0); // (thin: near the crown's rim, seen edge on)
  vec3 N0 = normalize(vBr * nt.x + vBu * nt.y + vBf * max(nt.z, 0.05)), N = normalize(N0 + (vBr * tip.x + vBu * tip.y) * 0.75);
  float ndl = dot(N, uSunDir), lit = smoothstep(-0.35, 0.3, dot(N0, uSunDir) + (g.a - 0.6) * 0.7 * leaf); // the crown's own shade starts leaf by leaf, not along a line
  float toSun = max(dot(-vBf, uSunDir), 0.0), thru = pow(toSun, 4.0) * (0.25 + 0.75 * thin);
  vec3 sunny = uSunCol * max(ndl, 0.0) * mix(1.0, lit, leaf), glow = uSunCol * leaf * (uTrans * 1.9 * max(-ndl, 0.0) * mix(0.45, 1.0, lit) + 0.055 + thru * 0.75 * mix(0.35, 1.0, g.r)) * vec3(1.0, 1.05, 0.66); // light through a leaf: yellow-green
  vec3 irr = sunny + glow + mix(uGround, uSky, 0.5 * N.y + 0.5) * mix(1.0, 0.5 + 0.75 * g.a, leaf);
  if (leaf > 0.5) { float lY = dot(a.rgb, vec3(0.2126, 0.7152, 0.0722)), lM = max(max(a.rgb.r, a.rgb.b), 1e-4), lG = smoothstep(0.72, 0.95, a.rgb.g / lM), lS = 1.0 - min(a.rgb.r, min(a.rgb.g, a.rgb.b)) / max(a.rgb.g, lM); a.rgb = mix(a.rgb, lY * vec3(1.19, 1.0, 0.63), lG * (0.58 + 0.36 * smoothstep(0.45, 0.9, lS))) * (1.0 + 0.12 * lG); } a.rgb *= mix(vec3(1.0), (0.62 + 0.76 * g.r) * (0.55 + 0.6 * g.a) * mix(vec3(1.0), vec3(1.12, 1.04, 0.78), smoothstep(0.72, 1.0, g.r)), leaf); // each leaf's own tone, a few yellower
  gl_FragColor = vec4(a.rgb * vTint * irr * RECIPROCAL_PI, cov);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// the same plants in the shadow maps: each a card facing the sun with its silhouette from there (two triangles for a
// tree; its near mesh, ~10k of them, casts only close to you). The card stands where the crown turns from the sun, so
// what's behind it is what the plant shades.
const IMP_SH_FS = /* glsl */`
uniform sampler2D uAlb;
varying vec2 vUv0; varying vec2 vUv1; varying vec2 vUv2; varying vec2 vUv3; varying vec4 vW;
#include <packing>
void main() {
  float a = texture2D(uAlb, vUv0).a * vW.x + texture2D(uAlb, vUv1).a * vW.y + texture2D(uAlb, vUv2).a * vW.z + texture2D(uAlb, vUv3).a * vW.w;
  if (a < 0.42) discard;
  gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
}`;
function impostorShadow(THREE, sp, main, U, near) {
  const m = new THREE.ShaderMaterial({ vertexShader: IMP_VS, fragmentShader: IMP_SH_FS, defines: { SUN_SHADOW: 1, ...(main.defines && main.defines.HUG ? { HUG: 1 } : {}) }, side: THREE.DoubleSide });
  m.uniforms = { ...main.uniforms, uCam: U.uCam, uSunDir: U.uSunDir, uShNear: near }; m.name = 'impostor-shadow'; return m;
}
function impostorMaterial(THREE, sp, U) {
  const V = sp.variants;
  const uVar = Array.from({ length: 8 }, (_, i) => { const v = V[Math.min(i, V.length - 1)]; return new THREE.Vector4(v.center[0], v.center[1], v.center[2], v.radius); });
  const uBlk = Array.from({ length: 8 }, (_, i) => { const v = V[Math.min(i, V.length - 1)]; return new THREE.Vector2(v.block[0], v.block[1]); });
  const m = new THREE.ShaderMaterial({
    vertexShader: IMP_VS, fragmentShader: IMP_FS, defines: FAR.cheap ? { CHEAP: 1 } : {}, fog: true, alphaToCoverage: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
  });
  Object.assign(m.uniforms, U, sp.hasLod || sp.lods.some(l => l) ? (sp.near != null ? { uNear: { value: sp.near } } : {}) : { uNear: { value: 0 }, uBand: { value: 1e-3 } }, { // sp.near: small plants swap to their impostor sooner
    uAlb: { value: sp.alb }, uNrm: { value: sp.nrm }, uVar: { value: uVar }, uBlk: { value: uBlk }, uSway: { value: sp.sway ?? 0.012 },
    uBlocks: { value: new THREE.Vector2(sp.blocks[0], sp.blocks[1]) }, uG: { value: sp.G }, uTrans: { value: sp.trans ?? 0.18 }, uPremul: { value: sp.premul ? 1 : 0 },
  });
  const o = outlineOf(THREE, sp); if (o) { m.defines = { ...m.defines, HUG: 1 }; const at = Array.from({ length: 8 }, (_, i) => o.at[Math.min(i, o.at.length - 1)]); Object.assign(m.uniforms, { uStrips: { value: o.tex }, uStripAt: { value: at }, uPart: { value: new THREE.Vector2(1e-3, 1e9) } }); }
  if (sp.imps) sp.imps.push(m);
  return m;
}
// The same card for plants that are stored nowhere: `head` (GLSL) works out each one from its cell and sets iPos, iS and iTV in place(),
// brushF (how much of it shows) and leaves the rest to the shader above (src/nature/brush.js). -> { mat, depth, shNear }
export const IMPOSTOR = { placed(THREE, sp, U, { n, head, own, shadow, key }) {
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('impostor: no ' + a); return s.replace(a, b); };
  let vs = IMP_VS.replace(/\[8\]/g, `[${n}]`); vs = swap(vs, 'attribute vec4 iPos;', 'vec4 iPos;'); vs = swap(vs, 'attribute float iS;', 'float iS;'); vs = swap(vs, 'attribute vec4 iTV;', 'vec4 iTV;');
  vs = swap(vs, 'void main() {', head + '\nvoid main() {\n  if (!place()) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }');
  vs = swap(vs, 'vec3 toCam = uSunDir;', 'if (brushF < 0.5) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } vec3 toCam = uSunDir;');
  vs = swap(vs, 'vec3 toCam = normalize(cameraPosition - cW);', 'vFade *= brushF; vec3 toCam = normalize(cameraPosition - cW);');
  vs = swap(vs, 'vTint = iTV.rgb / 128.0;', 'vTint = iTV.rgb / 128.0 * mix(0.55, 1.06, clamp((pW.y - iPos.y) / (R * s * 1.15), 0.0, 1.0));'); // down between the others it's dark
  const V = sp.variants, mat = impostorMaterial(THREE, { ...sp, imps: null }, U); mat.vertexShader = vs;
  Object.assign(mat.uniforms, { uVar: { value: V.map(v => new THREE.Vector4(v.center[0], v.center[1], v.center[2], v.radius)) }, uBlk: { value: V.map(v => new THREE.Vector2(v.block[0], v.block[1])) }, uNear: { value: 0 }, uBand: { value: 1e-3 }, uFar: { value: 1e5 }, uCam: U.uCam }, own);
  mat.customProgramCacheKey = () => key; const shNear = { value: 0 }; let depth = null; if (shadow) { depth = impostorShadow(THREE, sp, mat, U, shNear); depth.vertexShader = vs; depth.customProgramCacheKey = () => key + 's'; } return { mat, depth, shNear };
} };

// near-mesh material patch, the way Unreal shades foliage: dithered fade-out beyond uNear (the impostor fades in under
// it), wind sway growing with height plus a flutter on the leaves, an anti-aliased alpha cut that keeps its coverage in
// the distance, and two-sided foliage: light coming through the leaves when they're backlit or you look toward the
// sun (or a lamp) through the crown, after its shadow (RE_Direct_Leaf).
// bark up close: the height in its texture (or its light and dark) cut into the wood. Within a few metres the view is
// marched down into the furrows; further out they only turn the light, and are gone by 60 m. barkG: the slope to take from the
// normal, in view space.
const BARK_GLSL = /* glsl */`
// No stretch of a trunk repeats another: the texture is taken at two places of its own, by a slow noise through the wood
// (vWood, the point in the tree), crossing from one pair to the next. A gum's skin is painted on top: long ribbons of old brown bark, blue-grey and cream.
vec3 barkG = vec3(0.0), barkL = vec3(0.0); float barkSun = 1.0, barkAo = 1.0; vec2 bkA = vec2(0.0), bkB = vec2(0.0); float bkM = 0.0, bkLich = 0.0; vec3 bkCol = vec3(0.0);
float bkH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
#define BKH(o) bkH(i + o)
float bkN(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(BKH(vec3(0,0,0)), BKH(vec3(1,0,0)), f.x), mix(BKH(vec3(0,1,0)), BKH(vec3(1,1,0)), f.x), f.y), mix(mix(BKH(vec3(0,0,1)), BKH(vec3(1,0,1)), f.x), mix(BKH(vec3(0,1,1)), BKH(vec3(1,1,1)), f.x), f.y), f.z); }
#define BARKT(q) mix(textureGrad(uArr, vec3((q) + bkA, vLay.x), gx, gy), textureGrad(uArr, vec3((q) + bkB, vLay.x), gx, gy), bkM)
#define BARKH(q) (vLay.y < 0.5 ? vLay.w > 0.5 ? textureGrad(uArr, vec3((q) + (bkM < 0.5 ? bkA : bkB), vLay.x), gx, gy).a : dot(BARKT(q).rgb, vec3(0.5, 1.0, 0.3)) : dot(textureGrad(uArr, vec3(q, vLay.x), gx, gy).rgb, vec3(0.5, 1.0, 0.3)))
vec4 bark(vec2 uv) {
  float dist = length(vViewPosition), on = 1.0 - smoothstep(35.0, 60.0, dist); vec2 gx = dFdx(uv), gy = dFdy(uv);
  { float k = bkN(vWood * vec3(1.7, 1.1, 1.7)) * 7.0, i = floor(k), f = k - i; bkA = fract(vec2(i * 0.377, i * 0.619)); bkB = fract(vec2((i + 1.0) * 0.377, (i + 1.0) * 0.619)); bkM = smoothstep(0.32, 0.68, f); }
  vec3 skin = vec3(1.0); if (vLay.w > 1.5 && vLay.w < 2.5) { // the gum
    float rib = bkN(vWood * vec3(7.0, 0.5, 7.0)) * 0.65 + bkN(vWood * vec3(17.0, 1.3, 17.0) + 9.0) * 0.35, low = 1.0 - smoothstep(0.6, 3.2, vWood.y), pale = bkN(vWood * vec3(2.3, 0.7, 2.3) + 31.0);
    skin = mix(vec3(1.06, 1.03, 0.98), vec3(0.74, 0.78, 0.79), smoothstep(0.42, 0.68, pale)); skin = mix(skin, vec3(0.6, 0.46, 0.33), smoothstep(0.62, 0.7, rib + low * 0.16)); }
  // lichen in grey-green and ochre crusts on the shaded north side of the rough-barked ones, a little moss down by the ground
  float lich = 0.0; if (vLay.w > 0.5 && abs(vLay.w - 2.0) > 0.5 && vLay.w < 6.5) { float north = dot(vNormal * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix[2].xyz) * -1.0, low2 = exp(-max(vWood.y, 0.0) * 0.9);
    lich = smoothstep(0.52, 0.66, bkN(vWood * 5.3 + 3.0) * 0.6 + bkN(vWood * 16.0) * 0.4 + north * 0.1 + low2 * 0.05) * smoothstep(-0.45, 0.6, north) * (vLay.w > 2.5 && vLay.w < 4.5 ? 0.35 : 0.75);
    vec3 crust = mix(vec3(0.33, 0.36, 0.27), vec3(0.42, 0.34, 0.12), smoothstep(0.62, 0.7, bkN(vWood * 3.1 + 40.0))); crust = mix(crust, vec3(0.1, 0.135, 0.035), smoothstep(0.35, 0.75, low2 * (0.55 + 0.45 * north)));
    bkCol = crust; }
  bkLich = lich; if (on <= 0.0) return vec4(mix(BARKT(uv).rgb * skin, bkCol, lich * 0.8), 1.0);
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition), r1 = cross(p2, N), r2 = cross(N, p1); float det = dot(p1, r1); det = abs(det) < 1e-12 ? 1e-12 : det;
  vec3 U = (r1 * gx.x + r2 * gy.x) / det, W = (r1 * gx.y + r2 * gy.y) / det;               // how u and v change a metre along the bark
  float deep = min(vLay.z * 1e-4, 0.045 / max(length(U), 1e-3)), near = 1.0 - smoothstep(9.0, 18.0, dist);  // (a twig's bark is thinner)
  if (near > 0.0 && vLay.w > 0.5) {                                                         // into the furrows
    vec3 V = normalize(vViewPosition), s = N * dot(V, N) - V; float sl = max(length(s), 1e-3), L = min(sl / max(dot(V, N), 0.05), 5.0), dp = deep * near; s /= sl; vec2 su = vec2(dot(s, U), dot(s, W));
    float kap = min(length((dot(s, r1) * dFdx(N) + dot(s, r2) * dFdy(N)) / det), 40.0), q = 1.0 / (L * L) - 2.0 * kap * dp, X = q > 0.0 ? (1.0 / L - sqrt(q)) / max(kap, 1e-3) : 2.0 / (kap * L); if (kap < 0.02) X = L * dp; // (how the trunk curves away along the line of sight, and how far that runs inside the bark)
    float n = dist < 3.0 ? 20.0 : dist < 8.0 ? 12.0 : 7.0, x = 0.0, h = 1.0, was = 1.0, b = BARKH(uv), pb = b; vec2 u0 = uv; for (int i = 0; i < 20; i++) { if (b >= h || x >= X) break; was = h; pb = b; x += X / n; h = 1.0 - (x / L - 0.5 * kap * x * x) / dp; uv = u0 + su * x; b = BARKH(uv); }
    uv -= su * X / n * clamp((b - h) / max((b - h) + (was - pb), 1e-3), 0.0, 1.0);
  }
  vec2 e = max(vec2(1.0 / 512.0, 1.0 / 1024.0), vec2(length(vec2(gx.x, gy.x)), length(vec2(gx.y, gy.y))) * 0.7);
  float h0 = BARKH(uv), hu = BARKH(uv + vec2(e.x, 0.0)), hv = BARKH(uv + vec2(0.0, e.y));
  barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * deep * on; float fine = 1.0 - smoothstep(2.0, 5.0, dist), grain = 0.0; if (fine > 0.0 && vLay.w > 0.5) { // the wood's own grain, a hand's breadth away
    vec2 q = uv * vec2(3.7, 2.9) + 0.37, d = e * 2.0;
#define BARKF(o) textureGrad(uArr, vec3(q + (o), vLay.x), gx * 3.7, gy * 3.7).a
    grain = BARKF(vec2(0.0)); barkG += (U * (BARKF(vec2(d.x, 0.0)) - grain) / d.x * 3.7 + W * (BARKF(vec2(0.0, d.y)) - grain) / d.y * 2.9) * deep * 0.07 * fine; grain = (grain - 0.5) * fine; }
  if (near > 0.0 && vLay.w > 0.5) { barkL = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float lz = dot(barkL, N); if (lz > 0.03) { vec3 lt = (barkL - N * lz) / max(lz, 0.16) * deep; vec2 lu = vec2(dot(lt, U), dot(lt, W)); float sh = 0.0; for (int i = 1; i <= 6; i++) { float r = float(i) / 6.0 * (1.0 - h0); sh = max(sh, (BARKH(uv + lu * r) - h0 - r) * 3.2 / (0.35 + 2.0 * r)); } barkSun = 1.0 - 0.78 * clamp(sh, 0.0, 1.0) * near * smoothstep(0.03, 0.4, lz); } } // the ridges' shadows in the cracks
  barkAo = vLay.w > 0.5 ? mix(1.0, 0.46 + 0.58 * smoothstep(0.0, 0.6, h0), on) : 1.0; float g = length(barkG) * (vLay.w > 0.5 ? 1.5 : 1.0); barkG *= min(1.0, 2.2 / max(g, 1e-3));
  vec4 t = vec4(BARKT(uv).rgb * skin, 1.0); if (vLay.w > 0.5) t.rgb *= mix(1.0, mix(0.5 + 0.62 * smoothstep(0.08, 0.62, h0), 1.12 - 0.22 * h0 + 0.3 * grain, near), on); // dark down in the cracks
  t.rgb = mix(t.rgb, bkCol * (0.72 + 0.5 * h0), bkLich * smoothstep(0.2, 0.5, h0) * 0.85); return t; // (it grows on the ridges)
}
// a leaf's own shape: its veins and curl, read from its light and dark, within 20 m
void leafRelief(vec2 uv) {
  float dist = length(vViewPosition), on = 1.0 - smoothstep(10.0, 20.0, dist); if (on <= 0.0) return; vec2 gx = dFdx(uv), gy = dFdy(uv);
  vec3 N = normalize(vNormal), p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition), r1 = cross(p2, N), r2 = cross(N, p1); float det = dot(p1, r1); det = abs(det) < 1e-12 ? 1e-12 : det;
  vec3 U = (r1 * gx.x + r2 * gy.x) / det, W = (r1 * gx.y + r2 * gy.y) / det; vec2 e = max(1.5 / vLay.zw, vec2(length(vec2(gx.x, gy.x)), length(vec2(gx.y, gy.y))) * 0.7);
  float h0 = BARKH(uv), hu = BARKH(uv + vec2(e.x, 0.0)), hv = BARKH(uv + vec2(0.0, e.y));
  barkG = (U * (hu - h0) / e.x + W * (hv - h0) / e.y) * 0.004 * on; float g = length(barkG); barkG *= min(1.0, 0.7 / max(g, 1e-3));
}
`;
// a leaf on the ground by its outline: u -1 its foot .. 1 its tip, s across (u + 8: five-lobed, a sycamore's); the rib and its veins, the edge gone browner
const FALLEN_GLSL = /* glsl */`
vec4 fallen(vec2 q) { float lob = step(4.0, q.x), u = q.x - 8.0 * lob, s = abs(q.y), w = 0.54 * pow(max(0.0, 1.0 - u * u), 0.75); if (lob > 0.5) { float a = atan(s, u + 0.5), r = length(vec2(u + 0.5, s)); w = s + (0.58 + 0.46 * pow(abs(cos(a * 2.45)), 1.6) - 0.2 * a) * 0.8 - r; }
  float rim = max(0.0, w - s), stem = step(s, 0.02) * step(u, -0.6); if (rim <= 0.0 && stem < 0.5) discard; float rib = 1.0 - smoothstep(0.012, 0.04, s), vein = 1.0 - smoothstep(0.0, 0.14, abs(fract((u - s * 0.9) * 4.5) - 0.5)); return vec4(vec3(1.0) * (0.72 + 0.28 * smoothstep(0.0, 0.12, rim)) * (1.0 + 0.35 * rib + 0.1 * vein), 1.0); }
`;
function patchNear(mat, U, sway, leaf, pack = null) { // pack: leaves and wood in one mesh, the texture by layer (packnear.js)
  const LEAF = pack ? 'vLay.y > 0.5' : 'true';
  const SW = { value: sway };
  mat.onBeforeCompile = sh => {
    for (const k of ['uNear', 'uBand', 'uTime', 'uWind', 'uWindDir', 'uGust', 'uSunDir', 'uSunCol', 'uGrain', 'uSamples']) sh.uniforms[k] = U[k];
    if (pack) sh.uniforms.uArr = pack.uArr;
    sh.uniforms.uSway = SW; // a uniform, not a constant: every species shares the same two programs (each one costs half a second to compile on Windows)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uNear, uBand, uTime, uWind, uGust, uSway; varying float vNearFade;\n${WIND_GLSL}${SWAY_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ipos = vec3(instanceMatrix[3]);
          vNearFade = 1.0 - smoothstep(uNear, uNear + uBand, distance(ipos, cameraPosition));
          transformed += plantSway(transformed, objectNormal, instanceMatrix, ${pack ? 'aLay.y' : leaf ? '1.0' : '0.0'});
        #else
          vNearFade = 1.0;
          #ifdef SKIRT
            vNearFade = 1.0 - smoothstep(24.0, 29.0, distance((modelMatrix * vec4(position, 1.0)).xyz, cameraPosition)); // roots and twigs (skirts.js)
          #endif
        #endif`);
    let fs = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vNearFade; uniform vec3 uSunDir, uSunCol; uniform float uSamples; vec2 lgx, lgy; vec4 lfG = vec4(0.5, 0.5, 0.5, 0.75); float lfOn = 0.0;\n${leaf ? GRAIN_GLSL : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n#ifdef USE_MAP\nlgx = dFdx(vMapUv); lgy = dFdy(vMapUv);\n#endif\nif (${IGN} >= vNearFade) discard;`)
      .replace('#include <normal_fragment_begin>', leaf ? `#include <normal_fragment_begin>
        if (${LEAF}) { normal = normalize(vNormal); // leaf normals point out of the crown on both faces: a flipped back face lit the inside
          vec3 lfU = normalize(cross(vec3(0.0, 1.0, 0.0), normal) + vec3(1e-4, 0.0, 0.0)); normal = normalize(normal + (lfU * (lfG.g - 0.5) + cross(normal, lfU) * (lfG.b - 0.5)) * 1.5 * lfOn); } // and each leaf tips its own way` : '#include <normal_fragment_begin>');
    if (leaf) fs = fs
      .replace('#include <alphatest_fragment>', `if (${LEAF}) { // keep thin leaves from thinning out with the mip level, then cut at 0.5
          vec2 tsz = ${pack ? 'vLay.zw' : 'vec2(textureSize(map, 0))'}; vec2 dx = lgx * tsz, dy = lgy * tsz;
          float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          { vec3 fN = cross(dFdx(vViewPosition), dFdy(vViewPosition)); float fL = length(fN), dist = length(vViewPosition), face = fL > 0.0 ? abs(dot(fN, vViewPosition)) / (fL * dist) : 1.0; // a spray of leaves turned edge on to you is its picture drawn out into streaks: close by it thins and goes, the ones that face you are the bush
            diffuseColor.a *= mix(smoothstep(0.08, 0.42, face), 1.0, smoothstep(14.0, 28.0, dist)); }
          float a0 = diffuseColor.a; diffuseColor.a *= 1.0 + mip * 0.25;
          float cov = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 1e-3) + 0.5, 0.0, 1.0); // alpha to coverage: MSAA-smooth leaf edges
          // further off a twig of leaves is a few pixels and its cut-out one solid lump: there the grain (leafgrain.js) says which leaves are there, so a crown stays
          // feathery and the sky shows through it, and gives each its own tone and tilt
          lfOn = smoothstep(-0.6, 1.2, mip); lfG = leafGrain(vMapUv * tsz, dx, dy, 34.0);
          { float t = a0 * (1.12 + 0.1 * mip) + (lfG.r - 0.5) * 0.7 * smoothstep(0.03, 0.25, a0), c2 = clamp((t - 0.5) / max(fwidth(t), 1e-3) + 0.5, 0.0, 1.0); cov = mix(cov, c2, smoothstep(0.7, 2.0, mip)); }
          if (cov < (uSamples < 1.0 ? 0.5 : 0.02)) discard; // (with one sample a pixel, a faint edge would be drawn solid: every leaf grew a rim and ran into the next)
          diffuseColor.rgb *= mix(vec3(1.0), (0.66 + 0.68 * lfG.r) * (0.6 + 0.54 * lfG.a) * mix(vec3(1.0), vec3(1.1, 1.03, 0.8), smoothstep(0.75, 1.0, lfG.r)), lfOn); { float lY = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), lM = max(max(diffuseColor.rgb.r, diffuseColor.rgb.b), 1e-4), lG = smoothstep(0.72, 0.95, diffuseColor.rgb.g / lM), lS = 1.0 - min(diffuseColor.rgb.r, min(diffuseColor.rgb.g, diffuseColor.rgb.b)) / max(diffuseColor.rgb.g, lM); diffuseColor.rgb = mix(diffuseColor.rgb, lY * vec3(1.19, 1.0, 0.63), lG * (0.58 + 0.36 * smoothstep(0.45, 0.9, lS))) * (1.0 + 0.12 * lG); }
          diffuseColor.a = cov;
        }`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        // light through the leaves, per light and after its shadow (the sun, the moon, a street lamp): a leaf lit from
        // behind glows yellow-green, most where you look toward the light through it (the GDC 2011 fast translucency:
        // the view against the light bent by the normal), and not at all where the crown shades it
        void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
          ${pack ? 'if (vLay.y < 0.5) { IncidentLight bl = directLight; if (dot(bl.direction, barkL) > 0.999) bl.color *= barkSun; bl.color *= 0.8 + 0.2 * barkAo; RE_Direct_Physical(bl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); return; }' : ''}
          RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); if (!(${LEAF})) return;
          vec3 Lt = directLight.direction + geometryNormal * 0.3;
          float back = max(dot(-geometryNormal, directLight.direction), 0.0), thru = pow(clamp(dot(geometryViewDir, -normalize(Lt)), 0.0, 1.0), 5.0);
          reflectedLight.directDiffuse += directLight.color * material.diffuseColor * (back * 0.5 + thru * 1.6 * mix(0.6, 1.0, lfG.r)) * vec3(1.08, 1.0, 0.56) * RECIPROCAL_PI;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        ${pack ? 'reflectedLight.indirectDiffuse *= barkAo; reflectedLight.indirectSpecular *= barkAo * barkAo;' : ''}
        if (${LEAF}) { // and what the whole crown passes on, scattered leaf to leaf: a soft glow toward a low sun even in its own shade
          vec3 Ls = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz), V = normalize(vViewPosition);
          float thru = pow(max(dot(-V, Ls), 0.0), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * (thru * 0.4 + 0.17) * vec3(1.08, 1.0, 0.56) * RECIPROCAL_PI; reflectedLight.indirectDiffuse *= vec3(1.75, 1.8, 1.45); }`); // (and some of it all round: the inside of a crown in the sun is green, not black)
    if (pack) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLay; flat varying vec4 vLay; varying vec3 vWood;').replace('#include <begin_vertex>', 'vLay = aLay; vWood = position;\n#ifdef SKIRT\nvWood.y = 0.3 + position.y * 0.02;\n#endif\n#include <begin_vertex>');
      fs = fs.replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray; uniform sampler2DArray uArr; flat varying vec4 vLay; varying vec3 vWood;')
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${BARK_GLSL}\n${FALLEN_GLSL}`)
        .replace('#include <map_fragment>', '{ vec4 t; if (vLay.y > 0.5) { t = textureGrad(uArr, vec3(vMapUv, vLay.x), lgx, lgy); leafRelief(vMapUv); } else t = vLay.z < 0.5 ? fallen(vMapUv) : bark(vMapUv); diffuseColor *= t; }' /* (vLay.z 0: a fallen leaf, its colour in the vertices) */)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - barkG);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vLay.y > 0.5 ? mix(0.75, 0.56, step(1e-5, dot(barkG, barkG))) : 0.9;');
    }
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'nearveg15' + (pack ? 'pack' : leaf ? 'leaf' : '');
}

// a packed model's bark for what isn't an instance of it: the roots and twigs laid on the ground round its trees (skirts.js)
export function skirtMaterial(THREE, U, rec, v) {
  const lod = rec.lods[v]; if (!lod || !lod.pack) return null; if (lod.pack.skirt) return lod.pack.skirt;
  const m = lod.mats[0].clone(); m.vertexColors = true; m.side = THREE.DoubleSide; m.roughness = 0.92; m.metalness = 0; m.alphaTest = 0.5; m.alphaToCoverage = true; m.envMapIntensity = 0.4; m.defines = { ...m.defines, SKIRT: 1 };
  patchNear(m, U, 0, true, lod.pack); m.name = 'skirt:' + rec.name; return lod.pack.skirt = m;
}

// ---------------------------------------------------------------- the renderer
// One species' plants in typed arrays that grow by half as they fill (the map holds 1.7 million: as plain arrays they
// were ~150 MB of heap). P: x, y, z, turn; S: scale (0: knocked out); T: tint x 128 (r, g, b), variant. n of them.
class Plants {
  constructor() { this.n = 0; this.P = new Float32Array(256 * 4); this.S = new Float32Array(256); this.T = new Uint8Array(256 * 4); this.maxS = 0; this.cells = null; this.nIn = 0; this.at = null; this.rings = null; }
  push(x, y, z, rot, s, v, t) {
    if (this.n === this.S.length) { const cap = Math.ceil(this.n * 1.5), P = new Float32Array(cap * 4), S = new Float32Array(cap), T = new Uint8Array(cap * 4); P.set(this.P); S.set(this.S); T.set(this.T); this.P = P; this.S = S; this.T = T; }
    const i = this.n++, k = i * 4, P = this.P, T = this.T; P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = rot; this.S[i] = s; if (s > this.maxS) this.maxS = s;
    T[k] = Math.min(255, t[0] * 128 + 0.5); T[k + 1] = Math.min(255, t[1] * 128 + 0.5); T[k + 2] = Math.min(255, t[2] * 128 + 0.5); T[k + 3] = v;
  }
}
const VIEW_PAD = 14, VIEW_TURN = Math.cos(0.2); // m a plant may stand outside the picture and still be gathered; the turn (11 degrees) after which the near plants are gathered again
export class Vegetation {
  constructor(THREE, lib, scene, U, opts = {}) {
    this.THREE = THREE; this.lib = lib; this.scene = scene; this.U = U;
    // shadowNear: how far a near mesh casts its own shadow; past it the plant's card facing the sun does (impostorShadow)
    this.opts = Object.assign({ cell: 64, nearShadows: true, reach: false, shadowNear: 26 }, opts);
    // reach (the core's big planting): each species' impostor buffer holds only the cells within its reach of the camera
    // (gather): all the map's 1.7 million were drawn every frame and dropped one by one in the vertex shader past it
    this.reachQ = []; this.reachAt = { x: 1e9, z: 1e9 };
    this.inst = new Map(); // species -> Plants
    this.near = new Map(); // `${species}/${variant}` -> InstancedMesh
    this.nearOf = []; // the same meshes by species index, then variant
    this.thinOf = []; // their lighter copies for the middle distance (lighten), the same way
    this.grid = new Map(); // cell -> [species index, instance index, ...]
    this.last = { x: 1e9, z: 1e9, fx: 0, fz: 0, t: -1e9 };
  }
  // how many of a species are planted (the next add's index)
  n(species) { const a = this.inst.get(species); return a ? a.n : 0; }
  add(species, x, y, z, rot, s, variant, tint) {
    let a = this.inst.get(species);
    if (!a) { if (!this.lib.species.has(species)) return false; this.inst.set(species, a = new Plants()); }
    a.push(x, y, z, rot, s, variant, tint); return true;
  }
  // knock one plant out (a car drove through it): scale 0 in the impostors and the near meshes. Returns its size.
  hide(species, i) {
    const a = this.inst.get(species); if (!a || a.S[i] === 0) return null;
    const sp = this.lib.species.get(species), V = sp.variants[a.T[i * 4 + 3]] || sp.variants[0], out = { h: V.height * a.S[i], w: V.width * a.S[i] };
    this._scale(species, a, i, 0); return out;
  }
  // put back a plant hide() took out, at its scale s (a shop's room you stood in, its street tree's canopy through the wall)
  unhide(species, i, s) { const a = this.inst.get(species); if (a) this._scale(species, a, i, s); }
  _scale(species, a, i, s) {
    a.S[i] = s; const m = this.meshes && this.meshes.get(species), k = this._slot(a, i);
    if (m && k >= 0) { const at = m.geometry.attributes.iS; at.array[k] = s; at.addUpdateRange(k, 1); at.needsUpdate = true; }
    this.last.t = 1e9; // re-gather the near meshes next frame
  }
  // the plants standing within r of (x, z) as [species, index, scale, crown width, x, z], from the cells flush() filed them in
  around(x, z, r) {
    const C = this.opts.cell, out = [];
    for (let gx = Math.floor((x - r) / C); gx <= Math.floor((x + r) / C); gx++) for (let gz = Math.floor((z - r) / C); gz <= Math.floor((z + r) / C); gz++) {
      const c = this.grid.get(gx * 100000 + gz); if (!c) continue;
      for (let k = 0; k < c.length; k += 2) { const sp = this.order[c[k]], a = this.inst.get(sp), i = c[k + 1], px = a.P[i * 4], pz = a.P[i * 4 + 2]; if (!a.S[i] || Math.hypot(px - x, pz - z) > r) continue; const V = this.lib.species.get(sp).variants; out.push([sp, i, a.S[i], (V[a.T[i * 4 + 3]] || V[0]).width * a.S[i], px, pz]); }
    }
    return out;
  }
  // one plant as a standalone object at the origin (its own near mesh: same model, materials, size, turn and tint), so a
  // tree a car knocks over falls as the tree you saw. Call before hide(). null when the species has no near mesh.
  standalone(species, i) {
    const a = this.inst.get(species); if (!a || !a.S[i] || !this.order) return null;
    const im = this.near.get(`${this.order.indexOf(species)}/${a.T[i * 4 + 3]}`); if (!im) return null;
    const { THREE } = this, one = new THREE.InstancedMesh(im.geometry, im.material, 1); // same shader path as the near meshes
    one.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a.P[i * 4 + 3]), new THREE.Vector3().setScalar(a.S[i])));
    one.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([a.T[i * 4] / 128, a.T[i * 4 + 1] / 128, a.T[i * 4 + 2] / 128]), 3);
    one.customDepthMaterial = im.customDepthMaterial; one.castShadow = this.opts.nearShadows; one.layers.mask = im.layers.mask | 1; one.receiveShadow = true; one.frustumCulled = false; one.name = 'fallen:' + species;
    return one;
  }
  // every mesh it has in the scene, and taking them all out (the near models stay: they belong to the library, and other tiles draw them)
  all() { const L = [...(this.meshes || new Map()).values(), ...this.near.values()]; for (const T of this.thinOf) if (T) for (const m of T) if (m) L.push(m); return L; }
  dispose() { for (const m of (this.meshes || new Map()).values()) m.geometry.dispose(); for (const m of this.all()) { this.scene.remove(m); if (m.isInstancedMesh) m.dispose(); } }
  count() { let n = 0; for (const a of this.inst.values()) n += a.n; return n; }
  // where plant i sits in its species' buffer (with reach on, only the gathered ones are in it): -1 when it isn't
  _slot(a, i) {
    if (!this.opts.reach) return i; if (!a.at) return -1;
    const RC = Vegetation.REACH_CELL, key = Math.floor(a.P[i * 4] / RC) * 100000 + Math.floor(a.P[i * 4 + 2] / RC), k0 = a.at.get(key); if (k0 === undefined) return -1;
    const j = a.cells.get(key).indexOf(i); return j < 0 || k0 + j >= a.nIn ? -1 : k0 + j;
  }
  // how far a species is drawn: the vertex shader's own cut (uFar, sooner for small plants) for its biggest plant
  _reach(name, a) { const V = this.lib.species.get(name).variants; let r = 0; for (const v of V) r = Math.max(r, v.radius || 1); return this.U.uFar.value * Math.min(1, Math.max(0.3, r * (a.maxS || 1) / 3.5)) + 120; } // (+ more than the 90 m you move between gathers)
  // refill one species' buffer with the cells within its reach of (cx, cz), the nearest first: what's in front is drawn
  // before what it hides, and the shadow maps take just the front of the buffer (rings: a cell's distance, where it ends)
  _gather(name, cx, cz) {
    const a = this.inst.get(name), m = this.meshes && this.meshes.get(name); if (!a || !m || !a.cells) return;
    const R = this._reach(name, a), RC = Vegetation.REACH_CELL, L = []; let need = 0;
    for (let gx = Math.floor((cx - R) / RC); gx <= Math.floor((cx + R) / RC); gx++) for (let gz = Math.floor((cz - R) / RC); gz <= Math.floor((cz + R) / RC); gz++) {
      const dx = Math.max(0, Math.abs(cx - (gx + 0.5) * RC) - RC / 2), dz = Math.max(0, Math.abs(cz - (gz + 0.5) * RC) - RC / 2), d = dx * dx + dz * dz; if (d > R * R) continue;
      const key = gx * 100000 + gz, list = a.cells.get(key); if (list) { L.push([d, key, list]); need += list.length; }
    }
    L.sort((p, q) => p[0] - q[0]);
    if (need > m.geometry.attributes.iS.count) this._swap(m, this._geometry(Math.ceil(need * 1.3), m)); // sized for what's in reach, not for the map
    const g = m.geometry, { iPos: P, iS: S, iTV: T } = g.attributes, p = P.array, s = S.array, t = new Uint32Array(T.array.buffer), aP = a.P, aS = a.S, aT = new Uint32Array(a.T.buffer);
    let k = 0; a.at = new Map(); a.rings = new Float32Array(L.length * 2);
    for (let c = 0; c < L.length; c++) {
      const list = L[c][2]; a.at.set(L[c][1], k);
      for (let q = 0; q < list.length; q++, k++) { const i = list[q], i4 = i * 4, k4 = k * 4; p[k4] = aP[i4]; p[k4 + 1] = aP[i4 + 1]; p[k4 + 2] = aP[i4 + 2]; p[k4 + 3] = aP[i4 + 3]; s[k] = aS[i]; t[k] = aT[i]; }
      a.rings[c * 2] = Math.sqrt(L[c][0]); a.rings[c * 2 + 1] = k;
    }
    for (const at of [P, S, T]) { at.clearUpdateRanges(); at.addUpdateRange(0, k * at.itemSize); at.needsUpdate = true; }
    g.instanceCount = k; a.nIn = k; if (g.strips) { let q = 0; for (let c = 0; c < L.length && a.rings[c * 2] <= FAR.strips + 95; c++) q = a.rings[c * 2 + 1]; g.strips.instanceCount = q; } // (+ more than you move between gathers)
  }
  // with reach on, once a frame: as you move (or plants arrive), re-gather a species at a time, the biggest first
  reach(cx, cz) {
    if (!this.opts.reach || !this.meshes) return;
    const A = this.reachAt;
    if (Math.hypot(cx - A.x, cz - A.z) > 90) { A.x = cx; A.z = cz; for (const name of this.meshes.keys()) if (!this.reachQ.includes(name)) this.reachQ.push(name); }
    if (!this.reachQ.length) return; const t0 = performance.now();
    while (this.reachQ.length && performance.now() - t0 < 1.5) this._gather(this.reachQ.shift(), A.x, A.z);
  }
  build() { this.flush(); }
  async buildAsync() { this.flush(true); }
  // Upload what add() has put in since the last flush: plants come in a tile at a time (index.html plantNature), each
  // tile's instances appended to its species' buffers and sent to the GPU as a range, so the trees round you show
  // while the rest of the map is still being planted. hide: new meshes start hidden (shown once their shaders are in).
  // this.added: the meshes this flush created.
  flush(hide) {
    const { THREE } = this, reach = this.opts.reach; this.added = []; this.order = this.order || []; this.meshes = this.meshes || new Map(); this.done = this.done || new Map();
    for (const [name, a] of this.inst) {
      const n = a.n, done = this.done.get(name) || 0; if (n === done) continue;
      let mesh = this.meshes.get(name), si = this.order.indexOf(name);
      if (!mesh) { si = this.order.length; this.order.push(name); mesh = this._impostors(name, a, reach ? 512 : n); if (hide) mesh.visible = false; this.scene.add(mesh); this.added.push(mesh); this.meshes.set(name, mesh); }
      else if (!reach && n > mesh.geometry.attributes.iS.count) { // grow: a bigger buffer, the old one dropped
        const old = mesh.geometry, g = this._geometry(Math.ceil(n * 1.5), mesh);
        for (const k of ['iPos', 'iS', 'iTV']) g.attributes[k].array.set(old.attributes[k].array.subarray(0, done * g.attributes[k].itemSize));
        this._swap(mesh, g);
      }
      if (reach) { // filed by cell; the buffer is refilled with what's in reach (gather), not appended
        const RC = Vegetation.REACH_CELL; a.cells = a.cells || new Map();
        for (let i = done; i < n; i++) { const k = Math.floor(a.P[i * 4] / RC) * 100000 + Math.floor(a.P[i * 4 + 2] / RC); let c = a.cells.get(k); if (!c) a.cells.set(k, c = []); c.push(i); }
        if (!this.reachQ.includes(name)) this.reachQ.push(name);
      } else {
        const g = mesh.geometry, { iPos: P, iS: S, iTV: T } = g.attributes;
        P.array.set(a.P.subarray(done * 4, n * 4), done * 4); S.array.set(a.S.subarray(done, n), done); T.array.set(a.T.subarray(done * 4, n * 4), done * 4);
        if (done) { P.addUpdateRange(done * 4, (n - done) * 4); S.addUpdateRange(done, n - done); T.addUpdateRange(done * 4, (n - done) * 4); }
        P.needsUpdate = S.needsUpdate = T.needsUpdate = true; g.instanceCount = n; this._bound(name, a, g); mesh.frustumCulled = true; if (g.strips) { g.strips.instanceCount = n; mesh.userData.strips.frustumCulled = true; }
      }
      this.done.set(name, n);
      const C = this.opts.cell; // the cells the near meshes are gathered from
      for (let i = done; i < n; i++) { const k = Math.floor(a.P[i * 4] / C) * 100000 + Math.floor(a.P[i * 4 + 2] / C); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(si, i); }
      this._ensureNear(si, name, hide);
    }
    this.last.t = 1e9; // gather the near meshes again next frame
    return this.added;
  }
  // one species' impostors: all of them one draw, and one more in each shadow map for the ones that reach it
  _impostors(name, a, cap) {
    const { THREE, U } = this, sp = this.lib.species.get(name), mat = impostorMaterial(THREE, sp, U), tree = sp.near == null || sp.big, hug = !!(mat.defines && mat.defines.HUG), mesh = new THREE.Mesh(undefined, mat); mesh.userData.hug = hug;
    if (hug && tree && FAR.strips) { // the same plants again, nearer: the card as strips
      const m = mesh.userData.strips = new THREE.Mesh(undefined, impostorMaterial(THREE, sp, U)); m.material.uniforms.uPart.value.set(0, FAR.strips); mat.uniforms.uPart.value.set(FAR.strips, 1e9);
      m.name = 'strips:' + name; m.renderOrder = 1; m.frustumCulled = m.castShadow = m.matrixAutoUpdate = false; mesh.add(m); }
    this._swap(mesh, this._geometry(Math.max(512, cap), mesh));
    mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'impostors:' + name;
    if (this.opts.nearShadows && !sp.noShadow) {
      const near = { value: 0 }; mesh.castShadow = true; mat.shadowSide = THREE.DoubleSide; mesh.customDepthMaterial = impostorShadow(THREE, sp, mat, U, near); mesh.userData.shNear = near;
      if (this.opts.farLayer != null && (sp.near == null || sp.big)) mesh.layers.enable(this.opts.farLayer); // a tree (not a shrub) shadows the far cascade too
      mesh.onBeforeRender = () => { if (a.rings) mesh.geometry.instanceCount = a.nIn; };
      mesh.onBeforeShadow = (r, o, cam, sc) => { // only the cells its square can take in: longer on the ground when the sun is low
        const R = a.rings; if (!R) return; const h = (sc.right - sc.left) / 2, D = h * (0.6 + 1.45 / Math.max(0.3, U.uSunDir.value.y)) + 95; let k = 0;
        for (let c = 0; c < R.length && R[c] <= D; c += 2) k = R[c + 1]; mesh.geometry.instanceCount = k; };
    }
    return mesh;
  }
  _swap(mesh, g) { const old = mesh.geometry; mesh.geometry = g; if (mesh.userData.strips) mesh.userData.strips.geometry = g.strips; if (old) { if (old.strips) old.strips.dispose(); old.dispose(); } }
  _geometry(cap, mesh) {
    const { THREE } = this, g = new THREE.InstancedBufferGeometry(), hug = mesh.userData.hug, card = (g, rows) => { const c = cardGeometry(THREE, rows); g.setAttribute('position', c.P); g.setIndex(c.I); };
    if (hug) card(g, 1); else { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); }
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    g.setAttribute('iTV', new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4)); g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    if (mesh.userData.strips) { const s = g.strips = new THREE.InstancedBufferGeometry(); card(s, ROWS); for (const k of ['iPos', 'iS', 'iTV']) s.setAttribute(k, g.attributes[k]); s.instanceCount = 0; s.boundingSphere = g.boundingSphere; }
    return g; // (three would work one out from the card's four corners)
  }
  _bound(name, a, g) { // the sphere round a tile's plants of one kind
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, r = 0; const P = a.P;
    for (let i = 0, k = 0; i < a.n; i++, k += 4) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    for (const v of this.lib.species.get(name).variants) r = Math.max(r, (v.radius || 1) * 2); r *= a.maxS || 1;
    g.boundingSphere.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.boundingSphere.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + r;
  }
  // a near model's material: the kit's own, with the fade between levels and the wind
  nearMat(m0, sp, lod) { const { THREE } = this;
        const leaf = !!lod.pack || isLeaf(m0);
        const m = m0.clone(); m.vertexColors = true; m.side = THREE.DoubleSide; m.roughness = leaf ? 0.75 : 0.92; m.metalness = 0;
        m.transparent = false; m.alphaTest = leaf ? 0.5 : 0; m.alphaToCoverage = leaf; m.depthWrite = true; m.envMapIntensity = 0.4; m.normalMap = null;
        m.aoMap = m.roughnessMap = m.metalnessMap = m.emissiveMap = null; // the AO is in the vertex colours; with only a colour map every species shares one leaf and one wood program
        patchNear(m, sp.near != null ? { ...this.U, uNear: { value: sp.near } } : this.U, sp.sway ?? 0.012, leaf, lod.pack);
        if (m0.userData.over) { const under = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = sh => { under(sh); m0.userData.over(sh); }; m.customProgramCacheKey = () => key() + m0.userData.overKey; m.side = THREE.FrontSide; m.envMapIntensity = 1; } // a skin of its own (granite.js)
        return m;
  }
  // near meshes, one InstancedMesh per variant whose LOD has loaded (they load in the background: loadVegetation)
  _ensureNear(si, name, hide) {
    const { THREE } = this, sp = this.lib.species.get(name), of = this.nearOf[si] || (this.nearOf[si] = []); let made = false;
    sp.lods.forEach((lod, v) => {
      if (!lod || of[v]) return; made = true;
      const mats = lod.mats.map(m0 => this.nearMat(m0, sp, lod));
      const im = this._nearMesh(lod.geo, lod.pack ? mats[0] : mats, 64, `near:${name}/${v}`); if (lod.pack) im.customDepthMaterial = packDepth(THREE, lod.pack, { U: this.U, sway: sp.sway ?? 0.012, glsl: WIND_GLSL + SWAY_GLSL });
      if (this.opts.farLayer != null && (sp.near == null || sp.big)) im.layers.enable(this.opts.farLayer); // a tree (not a shrub, which hands over by 30 m) shadows the far cascade too
      if (hide) im.visible = false; this.scene.add(im); of[v] = im; this.near.set(`${si}/${v}`, im); if (this.added) this.added.push(im);
    });
    return made;
  }
  // the lighter copy's mesh, made when first needed (the copies come in after the full models)
  _thin(si, v, m) {
    const T = this.thinOf[si] || (this.thinOf[si] = []); if (T[v]) return T[v]; const l = this.lib.species.get(this.order[si]).lods[v]; if (!l || !l.thin) return null;
    const t = T[v] = this._nearMesh(l.thin, m.material, 64, m.name.replace('near:', 'mid:')); t.customDepthMaterial = m.customDepthMaterial; t.layers.mask = m.layers.mask; t.visible = m.visible; t.matrixAutoUpdate = false; this.scene.add(t); return t;
  }
  // its instances: first the ones close enough to cast their own shadows (nSh of them), then the rest of those in view
  _nearMesh(geo, mats, cap, name) {
    const { THREE } = this, im = new THREE.InstancedMesh(geo, mats, cap); im.count = 0; im.frustumCulled = false; im.castShadow = this.opts.nearShadows; im.receiveShadow = true; im.name = name;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.nAll = im.nSh = 0;
    im.onBeforeRender = () => { im.count = im.nAll; }; im.onBeforeShadow = () => { im.count = im.nSh; }; return im;
  }
  // gather plants within the near radius into the near InstancedMeshes (cheap; runs when the camera moved or turned).
  // view: [forward x, forward z, cos of the picture's half width on the ground], null for all round
  updateNear(cx, cz, view = this.view) {
    let far = this.U.uNear.value; for (const n of this.order || []) far = Math.max(far, this.lib.species.get(n).near || 0); /* (boulders keep their model further out than trees) */ const U = this.U, band = U.uBand.value + 4, R = far + band, R0 = U.uNear.value + band, C = this.opts.cell, S2 = (this.opts.shadowNear + 7) ** 2; // (+ more than you move between gathers: no plant is ever left without a shadow)
    if (!this.order) return; // not built yet
    const lists = this._lists || (this._lists = []), r2 = this._r2 || (this._r2 = []), t2 = this._t2 || (this._t2 = []);
    for (let si = 0; si < this.order.length; si++) {
      const name = this.order[si], sp = this.lib.species.get(name); if (sp.lods.some((l, v) => l && !(this.nearOf[si] && this.nearOf[si][v]))) this._ensureNear(si, name);
      r2[si] = (sp && sp.near != null ? sp.near + band : R0) ** 2; t2[si] = thinFrom(sp && sp.near, U.uNear.value) ** 2; const L = lists[si] || (lists[si] = []); for (const l of L) if (l) for (const k of l) k.length = 0;
    }
    for (let gx = Math.floor((cx - R) / C); gx <= Math.floor((cx + R) / C); gx++)
      for (let gz = Math.floor((cz - R) / C); gz <= Math.floor((cz + R) / C); gz++) {
        const c = this.grid.get(gx * 100000 + gz); if (!c) continue;
        for (let k = 0; k < c.length; k += 2) {
          const si = c[k], i = c[k + 1], a = this.inst.get(this.order[si]), dx = a.P[i * 4] - cx, dz = a.P[i * 4 + 2] - cz, d2 = dx * dx + dz * dz; if (d2 > r2[si] || !a.S[i]) continue;
          const own = d2 < S2; if (!own && view && dx * view[0] + dz * view[1] + VIEW_PAD < Math.sqrt(d2) * view[2]) continue; // behind you, and its card casts its shadow
          const v = a.T[i * 4 + 3], of = this.nearOf[si]; if (!of || !of[v]) continue;
          const L = lists[si]; (L[v] || (L[v] = [[], [], [], []]))[(own ? 0 : 1) + (d2 > t2[si] && this._thin(si, v, of[v]) ? 2 : 0)].push(i); // close: the full model; further: the lighter one
        }
      }
    for (let si = 0; si < this.nearOf.length; si++) { const of = this.nearOf[si]; if (!of) continue; const a = this.inst.get(this.order[si]);
      for (let v = 0; v < of.length; v++) { if (!of[v]) continue; const L = lists[si][v], T = this.thinOf[si];
        const m = this._fillNear(of[v], a, L && L[0], L && L[1]); if (m !== of[v]) { of[v] = m; this.near.set(`${si}/${v}`, m); }
        if (T && T[v]) { T[v] = this._fillNear(T[v], a, L && L[2], L && L[3]); T[v].visible = of[v].visible; } // (made while loading, it starts hidden with the full model, and is shown with it)
      } }
  }
  // the plants of one mesh: A cast their own shadows, B are only in view. Returns the mesh (a bigger one when it was full)
  _fillNear(m, a, A, B) {
    const n = A ? A.length + B.length : 0;
    if (n > m.instanceMatrix.count) { // grow
      const o = m; m = this._nearMesh(o.geometry, o.material, Math.ceil(n * 1.5), o.name); m.customDepthMaterial = o.customDepthMaterial; m.castShadow = o.castShadow; m.layers.mask = o.layers.mask; m.visible = o.visible; m.matrixAutoUpdate = o.matrixAutoUpdate;
      this.scene.remove(o); this.scene.add(m); o.dispose();
    }
    if (n) {
      const M = m.instanceMatrix.array, K = m.instanceColor.array; let j = 0;
      for (let w = 0; w < 2; w++) { const l = w ? B : A; for (let x = 0; x < l.length; x++) {
        const i = l[x], q = i * 4, s = a.S[i], c = Math.cos(a.P[q + 3]) * s, w = Math.sin(a.P[q + 3]) * s, o = j * 16;
        M[o] = c; M[o + 1] = 0; M[o + 2] = -w; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = w; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = a.P[q]; M[o + 13] = a.P[q + 1]; M[o + 14] = a.P[q + 2]; M[o + 15] = 1;
        K[j * 3] = a.T[q] / 128; K[j * 3 + 1] = a.T[q + 1] / 128; K[j * 3 + 2] = a.T[q + 2] / 128; j++;
      } }
      for (const at of [m.instanceMatrix, m.instanceColor]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
    }
    m.count = m.nAll = n; m.nSh = A ? A.length : 0;
    m.castShadow = this.opts.nearShadows && m.nSh > 0;
    if (n) m.layers.enable(0); else m.layers.disable(0); // an empty one stays out of both passes (three would still bind its program and uniforms to draw zero plants)
    return m;
  }
  // the camera's heading on the ground and how wide its picture is there (looking steeply down, all round)
  _view(camera) {
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], h = Math.hypot(fx, fz), V = this._v || (this._v = [0, 0, 0]); if (h < 0.3) return null;
    const tv = Math.tan(camera.fov * Math.PI / 360), k = h - tv * Math.abs(fy); if (k <= 0.05) return null;
    const half = Math.atan2(tv * camera.aspect, k) + 0.3; if (half > 2.6) return null; // + the turn that gathers them again, and some
    V[0] = fx / h; V[1] = fz / h; V[2] = Math.cos(half); return V;
  }
  // once a frame, just before it's drawn: gather again when you've moved 6 m or turned 11 degrees (every 2 s too, for models still loading)
  follow(dt, camera) {
    const p = camera.position, L = this.last, V = this._view(camera); this.U.uCam.value.copy(p); const fx = V ? V[0] : 0, fz = V ? V[1] : 0; L.t += dt;
    if (Math.hypot(p.x - L.x, p.z - L.z) > 6 || L.t > 2 || (V ? fx * L.fx + fz * L.fz < VIEW_TURN : L.fx || L.fz)) { this.view = V; this.updateNear(p.x, p.z, V); L.x = p.x; L.z = p.z; L.fx = fx; L.fz = fz; L.t = 0; }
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
    const p = camera.position; this.last.t += dt; this.reach(p.x, p.z); this.shadowsFrom();
    if (this.meshes) for (const m of this.meshes.values()) { const s = m.userData.strips; if (s) s.visible = s.geometry.instanceCount > 0 && s.geometry.boundingSphere.distanceToPoint(p) < FAR.strips; }
  }
  // each species' cards take over casting where its near mesh stops (from right here for one with no near mesh yet)
  shadowsFrom() { if (this.meshes) for (const m of this.meshes.values()) if (m.userData.shNear) m.userData.shNear.value = Math.min(this.opts.shadowNear, m.material.uniforms.uNear.value); }
}
Vegetation.REACH_CELL = 256; // m: the cells the reach gathers whole
