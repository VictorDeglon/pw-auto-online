// Natural ground surface for the terrain meshes.
//
// The aerial photo (NAIP, ~2.4 m/texel) is the truth for what covers the
// ground, but it is a blurry smear with cars, shadows and treetops baked in. So it is painted over: the shader only
// reads it (blurred) to choose, per pixel, which of these tiled, height-blended PBR layers lies there, each in its
// own colour, and none of the photo's colour shows:
//   soil   decomposed granite (Poly Haven gravelly_sand)        bare tan / grey ground, trails, firebreaks
//   dry    dry annual grass (ambientCG Grass003, tinted by photo) golden hillsides and vacant lots
//   lawn   irrigated turf (ambientCG Grass004)                     bright green yards, parks, fairways
//   litter leaf litter in shade (ambientCG Ground023)              under oaks and chaparral (photo shows canopy)
//   rock   weathered granite (Poly Haven rock_boulder_dry)         steep slopes and bright outcrops, triplanar
//   crack  clay dried and split (ours: tools/nature/bake_cracks.mjs)    bare flats and hollows where puddles stood
//   stony  dirt with stones in it (Poly Haven dry_ground_rocks)    slopes, spurs, washes, worn ground
//   clod   crumbled earth (Poly Haven brown_mud_dry)               between the tussocks and under the brush
//   leaves a floor of dry leaves (Poly Haven dry_decay_leaves)     in the litter
// The last four lie in patches within the soil and the litter. Up close (15 m) the ground has depth: the view sinks into the
// scan's own height (parallax occlusion), its hollows are dark and stones and clods throw small shadows; and it is lumpy, not flat.
// Beyond ~500 m the textures give way to the same layers' colours (far off, dark wild ground takes the colour of the
// chaparral on it). Outside the photo coverage ("outer hills") the same layers are driven by procedural chaparral /
// grassland patches instead of the photo.
import { imagePixels } from '../pixels.js'; import { LEAN, dropPixels } from '../lean.js'; import { press } from '../texpress.js';
import { ERO_U, ERO_GLSL } from '../world/erosion.js';
import { PAINT_U, PAINT_GLSL } from './paint.js';
import { BIOMES, BIOME_LOOK, BIOME_DEBUG } from '../world/biomes.js';

export const GROUND_LAYERS = ['soil', 'dry', 'lawn', 'litter', 'rock', 'sand', 'crack', 'stony', 'clod', 'leaves'];
// linear mean colour of each layer (tools/nature/pack_ground.py), used to turn a layer into a photo-tinted detail
export const MEANS = { soil: [0.2968, 0.1629, 0.0735], dry: [0.0525, 0.0676, 0.0102], lawn: [0.1268, 0.1625, 0.0306], litter: [0.1539, 0.1129, 0.0738], rock: [0.4071, 0.3452, 0.2771], sand: [0.2993, 0.2221, 0.1269], crack: [0.5146, 0.3652, 0.2318], stony: [0.3216, 0.1873, 0.084], clod: [0.1964, 0.12, 0.0541], leaves: [0.1754, 0.0742, 0.0315] };
export const TILE = [2.6, 1.6, 1.4, 1.8, 3.4, 2.4, 2.4, 3.1, 1.5, 1.9]; // metres per texture repeat

async function loadArray(THREE, renderer, url, layers, srgb) {
  const img = await imagePixels(url, LEAN.ground); // decoded and read back in a worker (src/pixels.js)
  const w = img.width, h = img.height / layers;
  const data = new Uint8Array(img.data.buffer);
  const t = new THREE.DataArrayTexture(data, w, h, layers);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true; return press(dropPixels(t));
}

export async function loadGround(THREE, renderer, base = 'assets/nature/') {
  const [alb, nrm] = await Promise.all([
    loadArray(THREE, renderer, base + 'ground_alb.webp', GROUND_LAYERS.length, true),
    loadArray(THREE, renderer, base + 'ground_nrm.webp', GROUND_LAYERS.length, false),
  ]);
  return { alb, nrm };
}

// 1x1 stand-in layers (each layer's mean colour, flat normals) so the terrain can be drawn before loadGround finishes:
// with the mean as the layer colour the detail term is 1 and the ground shows the plain photo colour
export function groundStandIn(THREE) {
  const n = GROUND_LAYERS.length, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
  const srgb = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  GROUND_LAYERS.forEach((k, i) => { a.set([...MEANS[k].map(srgb), 128], i * 4); b.set([128, 128, 255, 255], i * 4); });
  const tex = (data, srgbSpace) => {
    const t = new THREE.DataArrayTexture(data, 1, 1, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    if (srgbSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  return { alb: tex(a, true), nrm: tex(b, false), users: [] };
}
// swap the real layers in for the stand-ins on every material already using this ground (no shader rebuild)
export function setGround(ground, real) {
  const old = [ground.alb, ground.nrm];
  ground.alb = real.alb; ground.nrm = real.nrm;
  for (const u of [...(ground.users || []), ...(ground.layerUsers || [])]) { u.gAlb.value = real.alb; u.gNrm.value = real.nrm; } // layerUsers: who borrows the layers alone (lakes' shores, tree wells); users have the whole patch: edge, tint, land
  for (const u of ground.users2 || []) { u.cmAlb.value = real.alb; u.cmNrm.value = real.nrm; } // (the campus: src/campus/grounds.js)
  for (const t of old) if (t && t !== real.alb && t !== real.nrm) t.dispose();
}

// shared GLSL: noise + the layer sampler
export const NOISE_GLSL = /* glsl */`
// (an arithmetic hash, not sin's: the ground runs some fifty of these a pixel)
float gHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); } // (whole numbers: the usual fract() hash runs out of digits a few kilometres from the middle of the map, and the noise broke into rectangles)
float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
float gFbm2(vec2 p) { return 0.5 * gNoise(p) + 0.25 * gNoise(p * 2.03 + 17.1) + 0.09375; }
// decomposed granite: tan, redder or paler in places (macro: gFbm2(p * 0.013), macro2: gFbm2(p * 0.045 + 5.1); the biome's own colour comes on top). The clods lying on it take the same (earth.js)
vec3 gSoil(vec2 p, float macro, float macro2) { return mix(vec3(0.30, 0.22, 0.13), mix(vec3(0.25, 0.165, 0.09), vec3(0.34, 0.275, 0.185), macro2), smoothstep(0.3, 0.7, gFbm2(p * 0.021 + 2.3))) * (0.88 + 0.24 * macro); }
`;
const COMMON = /* glsl */`
uniform highp sampler2DArray gAlb; uniform highp sampler2DArray gNrm;
uniform vec3 gMean[10]; uniform float gTile[10]; uniform float gPhotoBias; uniform float gNear; uniform float gFar; uniform float gProcedural; uniform float gDetail; uniform float gRelief;
uniform float gEdgeOn; uniform vec4 gEdge; uniform float gEdgeW; uniform float gTintOn;
uniform sampler2D gLand; uniform float gLandOn; uniform vec4 gLandR;
#ifndef USE_MAP // (ground with no photo of its own: its colours from the map's middle, nothing painted)
uniform sampler2D gTint;
vec4 paintAt(vec2 p) { return vec4(0.0); } float keptAt(vec2 p) { return 0.0; } float keptLawn(vec4 land) { return 0.0; }
#else
${PAINT_GLSL}
#endif
#ifdef CORE_LAND
${ERO_GLSL}
float gWash; float gCut; // how much water runs here; how far the ground is cut below the hillside round it (src/world/erosion.js)
#else // (the map's middle has no beach, and the shader no room for one texture more)
uniform sampler2D gShore; uniform vec4 gShoreR; uniform float gSea;
#endif
varying vec3 vWp; varying vec3 vWn;
${NOISE_GLSL}// far off the fine octaves only shimmer: gOct (set per pixel from the distance) drops them, their mean kept
int gOct = 4;
float gFbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * (i < gOct ? gNoise(p) : 0.5); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
// the broad tints (soil, straw, worn lawn, outcrop clumps): two octaves, the rest's mean (they never showed finer)
// what the rain has cut into a slope: rills running straight down it, joining into gullies (the wave runs across the fall of the land; each finer octave turns with the walls of
// the one before). g: the slope, metres up a metre along x and z; out: x how high (-1 the gully's floor, 1 the spur), yz its slope. No map and no mesh needed: for the land outside Poway, whose gullies aren't baked
vec3 gRill1(vec2 p, vec2 dir) { vec2 i = floor(p), f = p - i; vec3 v = vec3(0.0); float ws = 0.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = vec2(a, b), h = vec2(gHash(i + o), gHash(i + o + 37.3)), q = f - o - 0.25 - 0.5 * h; float d = dot(q, q), w = max(0.0, 1.0 - d * 0.62); w *= w * w; float t = dot(q, dir) * 6.2832 + h.x * 1.7; ws += w; v += vec3(cos(t), -sin(t) * dir) * w; }
  return v / max(ws, 1e-3); }
vec4 gRills(vec2 p, vec2 g, float dd) { float k = length(g), on = smoothstep(0.09, 0.3, k); if (on < 0.01) return vec4(0.0); vec2 across = vec2(g.y, -g.x) / k; vec4 o = vec4(0.0); float cell = 64.0, a = 1.0, st = 0.29 * min(1.0, 0.45 + k); vec2 dir = across * 1.15;
  for (int i = 0; i < 4; i++) { float seen = 1.0 - smoothstep(cell * 22.0, cell * 46.0, dd); if (seen < 0.01) break; vec3 r = gRill1(p / cell + float(i) * 13.7, dir); float cut = 1.0 - pow(max(0.0, 1.0 - (0.5 + 0.5 * r.x)), 1.6); /* narrow floors, broad spurs */
    o += vec4(r.x * a, r.yz * st, cut * a) * seen; st *= 0.86; dir = normalize(across + vec2(r.z, -r.y) * 0.16 + 1e-4) * 1.2; cell *= 0.42; a *= 0.52; }
  return o * on; }
// planar sample on the ground plane; a second, rotated sample at 3.7x scale hides tiling. Further out the fine sample
// averages away to a flat colour, so the coarse one's relief is laid over it (its light and shade, and its normal),
// growing with distance: the ground keeps its clumps, stones and ruts out to the edge of the detail range.
vec2 gDx, gDy; // how far xz moves to the next pixel (kept from before any branch, and from before the view sank in)
float gCav;    // the last layer's hollows: 1 on top, darker down between the stones
const mat2 gTurn = mat2(0.8, -0.6, 0.6, 0.8);
float gScale2(int k) { return k == 2 ? 0.83 : k == 1 ? 0.6 : k == 6 ? 0.8 : k == 9 ? 0.75 : k == 8 ? 0.7 : 0.78; } // the second copy, turned and a little larger, that breaks up the tiling: hardly over life size (at 0.27 pebbles were as big as a fist, and blurred)
const float gCoarse = 0.27; // and a third, for the relief of the ground far off, where the fine ones average out
float gPick(int k, vec2 xz) { float n = gNoise(xz * 0.11 + float(k) * 7.3); return k == 6 ? smoothstep(0.485, 0.515, n) : smoothstep(0.35, 0.65, n); } // (one set of cracks or the other, never both)
// a scan over its own mean, to lay on another colour: its bright stones held back (chips stood out white as plastic), its hues muted to s
vec3 gTone(vec3 d, float s) { float l = dot(d, vec3(0.2126, 0.7152, 0.0722)), o = max(l - 1.0, 0.0); d *= (min(l, 1.0) + o / (1.0 + o * 1.5)) / max(l, 1e-3); return mix(vec3(dot(d, vec3(0.2126, 0.7152, 0.0722))), d, s); }
vec4 gLayer(int k, vec2 xz, out vec3 nTS) {
  float it = 1.0 / gTile[k], s2 = gScale2(k), fk = float(k); mat2 R = gTurn * s2;
  vec2 uv = vec2(xz.x, -xz.y) * it, ux = vec2(gDx.x, -gDx.y) * it, uy = vec2(gDy.x, -gDy.y) * it, uv2 = R * uv + 0.31, vx = R * ux, vy = R * uy;
  vec4 a = textureGrad(gAlb, vec3(uv, fk), ux, uy), b = textureGrad(gAlb, vec3(uv2, fk), vx, vy);
  float m = gPick(k, xz), dist = length(vWp - cameraPosition);
  vec3 na = textureGrad(gNrm, vec3(uv, fk), ux, uy).xyz * 2.0 - 1.0, nb = textureGrad(gNrm, vec3(uv2, fk), vx, vy).xyz * 2.0 - 1.0;
  vec4 c = mix(a, b, m); vec3 n = mix(na, nb, m); gCav = 1.0;
  if (dist < 40.0) { float hb = mix(textureLod(gAlb, vec3(uv, fk), 4.6).a, textureLod(gAlb, vec3(uv2, fk), 4.6).a, m); gCav = 1.0 - clamp((hb - c.a) * 1.9, 0.0, 0.72) * (1.0 - smoothstep(20.0, 40.0, dist)); }
  float far = smoothstep(12.0, 60.0, dist);
  if (far > 0.0) { // the coarse sample's relief over the averaged-out fine one
    mat2 Q = gTurn * gCoarse; vec2 uv3 = Q * uv + 0.67; b = textureGrad(gAlb, vec3(uv3, fk), Q * ux, Q * uy); nb = textureGrad(gNrm, vec3(uv3, fk), Q * ux, Q * uy).xyz * 2.0 - 1.0;
    float lb = dot(b.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(dot(gMean[k], vec3(0.2126, 0.7152, 0.0722)), 1e-3);
    c.rgb *= mix(1.0, clamp(lb, 0.55, 1.6), far * 0.85);
    n = mix(n, nb, far * 0.6);
  }
  nTS = normalize(vec3(n.xy * 1.5, n.z)); // a little deeper than the scans: the ground reads as relief, not paint
  return c;
}
// the view sinking into a layer's height. V: toward the camera, D: metres from its tops to its bottoms. -> the shift in xz, and (z) how
// much sun reaches there past what stands round it (L: toward the sun)
vec3 gSink(int k, vec2 xz, vec3 V, vec3 N, float D, vec3 L) {
  float it = 1.0 / gTile[k], fk = float(k), m = gPick(k, xz); mat2 R = m > 0.5 ? gTurn * gScale2(k) : mat2(1.0, 0.0, 0.0, 1.0); vec2 o = vec2(m > 0.5 ? 0.31 : 0.0);
  vec2 ux = R * (vec2(gDx.x, -gDx.y) * it), uy = R * (vec2(gDy.x, -gDy.y) * it); if (m > 0.5) D *= min(2.2, 1.0 / gScale2(k));
  #define GH(q) textureGrad(gAlb, vec3(R * (vec2((q).x, -(q).y) * it) + o, fk), ux, uy).a
  float vn = max(dot(V, N), 0.22); D *= 0.22 + 0.78 * smoothstep(0.1, 0.5, dot(V, N)); /* (looked along the ground a flat scan can only smear: there the modelled earth stands up instead, src/nature/earth.js) */ vec2 T = (V - N * dot(V, N)).xz / vn * D; const float NS = 12.0; float d = 0.0, g = 0.0, p = 1.0 - GH(xz), q = p, e = 0.0;
  for (int i = 0; i < 12; i++) { if (d >= q) break; e = d; p = q; d += 1.0 / NS; q = 1.0 - GH(xz - T * d); }
  { float a = p - e, b = d - q, t = d > 0.0 ? clamp(a / max(a + b, 1e-4), 0.0, 1.0) : 0.0; g = mix(e, d, t); }
  vec2 at = xz - T * g; float lit = 1.0, h0 = 1.0 - g; vec2 S = L.xz / max(L.y, 0.2) * D * g;
  if (L.y > 0.02 && g > 0.04) { float oc = 0.0; for (int i = 1; i <= 5; i++) { float t = float(i) / 5.0; oc = max(oc, GH(at + S * t) - (h0 + (1.0 - h0) * t)); } lit = 1.0 - smoothstep(0.02, 0.22, oc); }
  return vec3(-T * g, lit);
}
// lumps and hollows of a stride or two, metres
float gHum(vec2 p) { return gNoise(p * 0.61 + 3.3) * 0.105 + gNoise(p * 1.73 + 8.1) * 0.05 + gNoise(p * 4.7 + 1.9) * 0.017; }
// triplanar granite for slopes; returns colour+height, world-space normal in nW
vec4 gRock(vec3 p, vec3 N, out vec3 nW) {
  vec3 w = pow(abs(N), vec3(4.0)); w /= (w.x + w.y + w.z);
  float s = 1.0 / gTile[4];
  vec4 cx = texture(gAlb, vec3(vec2(p.z, p.y) * s, 4.0)), cy = texture(gAlb, vec3(vec2(p.x, -p.z) * s, 4.0)), cz = texture(gAlb, vec3(vec2(p.x, p.y) * s, 4.0));
  vec3 tx = texture(gNrm, vec3(vec2(p.z, p.y) * s, 4.0)).xyz * 2.0 - 1.0, ty = texture(gNrm, vec3(vec2(p.x, -p.z) * s, 4.0)).xyz * 2.0 - 1.0, tz = texture(gNrm, vec3(vec2(p.x, p.y) * s, 4.0)).xyz * 2.0 - 1.0;
  // whiteout-style: swizzle tangent normals into world axes
  vec3 nx = vec3(tx.z * sign(N.x), tx.y, tx.x) , ny = vec3(ty.x, ty.z * sign(N.y), ty.y), nz = vec3(tz.x, tz.y, tz.z * sign(N.z));
  nW = normalize(nx * w.x + ny * w.y + nz * w.z + N * 0.5);
  return cx * w.x + cy * w.y + cz * w.z;
}
`;

// The photo's edge: the photo terrain fades into the procedural ground along a ragged line within about
// edgeW..2*edgeW of its rectangle, and (after setGroundTint) the procedural ground near the photo takes the photo's
// own colours, fading back to its stock palette a few km out, so there is no seam where the two meet.
export function setGroundTint(ground, tex, rect) {
  for (const u of ground.users || []) { u.gTint.value = tex; u.gTintOn.value = 1; u.gEdge.value = rect; }
}
// land use (src/nature/groundcover.js buildCoverMap: landTex): yards are a lawn or a dry garden of decomposed granite
// and mulch beds, parks and fields are turf, whatever grey the photo shows there. rect: [x0, z0, width, depth]
export function setGroundLand(ground, tex, rect) {
  for (const u of ground.users || []) { u.gLand.value = tex; u.gLandOn.value = 1; u.gLandR.value = rect; }
}

// Holes in the ground where the pools are: the terrain mesh's 4 m cells can't be cut round a 7 m pool, so the ground
// (and the grass on it) skips its fragments inside each pool, looked up from a grid texture (RGBA8: two pool numbers
// per 16 m cell) and a table of the pools' rectangles. The pool's coping and deck cover the cut's edge.
//   setPoolHoles(pools, cell)   pools: [[x, z, w, d, angle]]
// turf: the colour of a lawn at p (linear), one function for the ground and for the blades standing on it, so the two never
// part. field: 1 on parks and playing fields, 0 in a yard; look: the view's direction over the ground; dist: metres off.
// Yards differ: dark fescue, bright rye, and here and there Bermuda gone tan and dormant for the winter. Clover and
// broad-leaved weeds in round patches, straw where the sprinklers miss, dark rings where they drip. Mown in stripes, wide
// on a field and faint in a yard: blades laid away from you catch the sky, blades laid toward you show their shade.
export const TURF_GLSL = /* glsl */`
float tfH(vec2 p) { uvec2 q = uvec2(ivec2(p)); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) * (1.0 / 16777216.0); }
float tfN(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(tfH(i), tfH(i + vec2(1.0, 0.0)), f.x), mix(tfH(i + vec2(0.0, 1.0)), tfH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 tfT(vec2 p, float s, float o) { return vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * s + o; } // each octave turned against the last, so the noise's own squares never line up
// how high the grass stands at p, 0..1: tufts a hand across, humps a stride across, swells a few strides across; each fades into its average before it is finer than a pixel
float tfStand(vec2 p, float dist) {
  vec2 q = p + (vec2(tfN(tfT(p, 3.1, 5.0)), tfN(tfT(p, 3.3, 47.0))) - 0.5) * 0.11;
  float a = tfN(tfT(q, 11.7, 2.7)) * 0.6 + tfN(tfT(q, 23.0, 9.1)) * 0.4, b = tfN(tfT(q, 3.7, 17.1)), c = tfN(tfT(p, 0.61, 33.9));
  return smoothstep(0.22, 0.78, mix(a, 0.5, smoothstep(6.0, 20.0, dist)) * 0.5 + mix(b, 0.5, smoothstep(20.0, 60.0, dist)) * 0.28 + c * 0.22);
}
float tfClover(vec2 p, float field) { return smoothstep(0.57, 0.72, tfN(tfT(p, 0.72, 15.3)) + (tfN(tfT(p, 5.1, 4.4)) - 0.5) * 0.34) * (1.0 - 0.7 * field); } // round patches of it, ragged at the edge
// sun: the way to it over the ground, longer the lower it stands; pick: 0..1, this blade's own luck (0.5 where blades are too far to tell apart); h: tfStand there
// a kept lawn (src/nature/kept.js): one tall fescue, fed and watered all year and cut every week. Deep green, even, the mower's passes in it; and still no carpet: a blade in sixty has gone to straw, a little of it is paler
vec3 turfKept(vec2 p, vec2 look, float dist, vec2 sun, float pick, float h) {
  float big = tfN(tfT(p, 0.11, 21.3)), mid = tfN(tfT(p, 0.55, 3.7)), w = 0.56, s = p.x / w + (mid - 0.5) * 0.07, up = smoothstep(-0.2, 0.2, sin(s * 3.14159)) * 2.0 - 1.0;
  vec3 c = mix(vec3(0.063, 0.113, 0.047), vec3(0.106, 0.166, 0.074), smoothstep(0.08, 0.92, pick * 0.78 + mid * 0.22));
  c = mix(c, vec3(0.134, 0.172, 0.082), smoothstep(0.62, 0.9, big + (pick - 0.5) * 0.4) * 0.4); c = mix(c, vec3(0.235, 0.215, 0.12), step(0.988, pick) * 0.5);
  c *= 1.0 + up * -look.y * 0.11 * (1.0 - smoothstep(26.0, 80.0, dist)); // laid up the strip, then back down it
  float sl = length(sun), lee = tfStand(p + sun / max(sl, 0.01) * 0.06, dist) - h; c *= (1.0 + (h - 0.6) * 0.5) * (1.0 - clamp(lee * min(sl, 1.6) * 0.45, -0.14, 0.26));
  return c * (0.94 + 0.12 * big);
}
vec3 turf(vec2 p, float field, vec2 look, float dist, vec2 sun, float pick, float h, float well) { // well: how it does here, -1 straw .. 1 lush (paint.js); 2: a kept lawn
  if (well > 1.5) return turfKept(p, look, dist, sun, pick, h);
  float lot = tfN(p * 0.036 + 40.1), big = tfN(tfT(p, 0.13, 21.3)), mid = tfN(tfT(p, 0.62, 3.7)), kin = tfN(tfT(p, 0.9, 61.7));
  // a watered lawn in the sun is a warm green, near (115, 140, 65) in photographs of Poway's parks; those are the more even, the yards each their own
  vec3 c = mix(vec3(0.186, 0.226, 0.126), vec3(0.22, 0.256, 0.144), smoothstep(0.3, 0.7, mix(lot, 0.55, field * 0.6) + (big - 0.5) * 0.3));
  // never one grass: fine blue-green fescue, broad yellow-green rye, pale creeping Bermuda, blade by blade through each other, one kind or another thicker in places
  float k = kin * 0.5 + pick * 0.75 - 0.125;
  c = mix(c, vec3(0.14, 0.192, 0.112), smoothstep(0.54, 0.66, k) * 0.75); c = mix(c, vec3(0.252, 0.28, 0.15), smoothstep(0.42, 0.3, k) * 0.72); c = mix(c, vec3(0.25, 0.262, 0.12), smoothstep(0.2, 0.12, k) * 0.7);
  c = mix(c, mix(vec3(0.3, 0.25, 0.125), vec3(0.2, 0.22, 0.075), smoothstep(0.35, 0.7, mid)), smoothstep(0.76, 0.9, lot + (big - 0.5) * 0.25 + (pick - 0.5) * 0.1) * (1.0 - field) * 0.75);
  c = mix(c, vec3(0.092, 0.17, 0.058), tfClover(p, field) * 0.7);
  c = mix(c, vec3(0.3, 0.25, 0.122), smoothstep(0.62, 0.95, big + (pick - 0.5) * 0.5) * mix(0.5, 0.16, field)); // straw where the sprinklers miss
  c = mix(c, mix(vec3(0.315, 0.262, 0.13), vec3(0.235, 0.232, 0.088), smoothstep(0.75, 0.2, -well + (pick - 0.5) * 0.7)), smoothstep(0.06, 0.8, -well + (pick - 0.5) * 0.35) * 0.85); // it yellows blade by blade, then goes to straw
  c = mix(c, vec3(0.088, 0.186, 0.048), smoothstep(0.05, 0.95, well + (pick - 0.5) * 0.2) * 0.7); // well fed and watered: deep, blue-green
  float w = mix(0.55, 1.9, field), a = mix(1.571, 0.35, field); vec2 along = vec2(cos(a), sin(a)), over = vec2(-along.y, along.x);
  float s = dot(p, over) / w + (mid - 0.5) * 0.12, up = smoothstep(-0.25, 0.25, sin(s * 3.14159)) * 2.0 - 1.0; // laid up the strip, then back down it
  c *= 1.0 + up * dot(look, along) * mix(0.05, 0.13, field) * (1.0 - smoothstep(w * 35.0, w * 110.0, dist));
  // its relief: the hollows between tufts and humps lie in shade, their sunny sides catch the light, the far sides don't
  float sl = length(sun), lee = tfStand(p + sun / max(sl, 0.01) * 0.06, dist) - h, amp = mix(1.0, 0.75, field);
  c *= (1.0 + (h - 0.58) * 0.7 * amp) * (1.0 - clamp(lee * min(sl, 1.6) * 0.7, -0.22, 0.42) * amp);
  // a dry year: most yards are watered twice a week at best. Straw comes through everywhere, in drifts the sprinklers don't reach, and dust lies in the green; parks hold out longer
  float dr = clamp(smoothstep(0.3, 0.72, big * 0.55 + lot * 0.45 + (pick - 0.5) * 0.28 - well * 0.3) * mix(0.8, 0.42, field) + mix(0.22, 0.1, field), 0.0, 0.92), tl = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(mix(c, tl * vec3(1.14, 1.02, 0.6), 0.45), mix(vec3(0.33, 0.268, 0.148), vec3(0.262, 0.205, 0.112), mid) * (0.55 + tl * 2.0), dr);
  return c * (0.92 + 0.16 * big);
}
`;
export const BLADES_ON = { value: 0 }; // 1 where lawns are drawn as blades (groundcover.js sets it): what shows between them is then their shade
// An Apple chip takes 16 pictures in a fragment shader and refuses one with more: no ground at all, and no word of it but
// in the console. So what is only read texel by texel (the pools' cut-outs, the pads, the biomes: RGBA8; the pools' and the
// pads' tables: floats) lies side by side in two pictures, not five. tools/perf/samplers.js counts them.
//   lay('holes' | 'pads' | 'bio', THREE, { data, w, h })      lay('holeT' | 'padT', ...)     put in, or replaced
export const GRID_U = { gGrid: { value: null }, gTable: { value: null }, gGridA: { value: [0, 0, 0, 0] }, gGridB: { value: [0, 0, 0, 0] } }; // where each starts: A holes (x, y), biomes (x, y); B pads (x, y), the two tables' first rows
const GRID_GLSL = /* glsl */`
#ifndef GRID_GLSL
#define GRID_GLSL
uniform highp sampler2D gGrid; uniform highp sampler2D gTable; uniform vec4 gGridA, gGridB;
#endif
`;
const laid = {};
function lay(name, THREE, piece) {
  laid[name] = piece; const flat = !name.endsWith('T'), none = { w: 0, h: 0 }, [a, b, c] = flat ? [laid.bio || none, laid.pads || none, laid.holes || none] : [laid.holeT || none, none, laid.padT || none]; // (a, b side by side, c under them; the pads on their side, which packs close)
  const W = Math.max(a.w + b.h, c.w), top = Math.max(a.h, b.w), H = top + c.h, all = new (flat ? Uint8Array : Float32Array)(W * H * 4);
  const put = (p, y) => { for (let j = 0; j < p.h; j++) all.set(p.data.subarray(j * p.w * 4, (j + 1) * p.w * 4), (y + j) * W * 4); }; put(a, 0); put(c, top);
  if (b.w) { const from = new Uint32Array(b.data.buffer, b.data.byteOffset, b.w * b.h), to = new Uint32Array(all.buffer); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) to[x * W + a.w + y] = from[y * b.w + x]; }
  const t = new THREE.DataTexture(all, W, H, THREE.RGBAFormat, flat ? THREE.UnsignedByteType : THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; t.name = flat ? 'ground:grids' : 'ground:tables';
  const U = GRID_U[flat ? 'gGrid' : 'gTable'], B = GRID_U.gGridB.value; if (U.value) U.value.dispose(); U.value = dropPixels(t); if (flat) { GRID_U.gGridA.value = [0, top, 0, 0]; GRID_U.gGridB.value = [a.w, 0, B[2], B[3]]; } else GRID_U.gGridB.value = [B[0], B[1], 0, top];
}
export const HOLE_U = { ...GRID_U, gHoleR: { value: [0, 0, 16, 0] }, gHoleOn: { value: 0 } };
// tracks pressed into soft sand (src/world/tracks.js): a texture following the player, R the dent, G the sand pushed up
// beside it; the ground darkens in the dents and takes their slopes
// the beaches (src/world/water.js keeps them current): the ocean's field of signed distance to the waterline round
// you (+ over the sea, - on land), its centre and size (x, z, size, on), and the sea level; sand lies where it says
export const SHORE_U = { gShore: { value: null }, gShoreR: { value: [0, 0, 1, 0] }, gSea: { value: 0 } };
export const TRACK_U = { gTrk: { value: null }, gTrkWin: { value: [0, 0, 1, 0] } };
const TRACK_GLSL = /* glsl */`
uniform sampler2D gTrk; uniform vec4 gTrkWin;
vec2 trkAt(vec2 p) { vec2 uv = (p - gTrkWin.xy) / gTrkWin.z; if (gTrkWin.w < 0.5 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec2(0.0); return texture2D(gTrk, uv).rg; }
float trkH(vec2 p) { vec2 t = trkAt(p); return (t.g * 0.7 - t.r) * 0.1; } // metres: down in the rut, up on its berm`;
export const HOLE_GLSL = GRID_GLSL + /* glsl */`
uniform vec4 gHoleR; uniform float gHoleOn;
float poolHole(vec2 p, float m) { // m: extra margin (the grass also keeps off the deck)
  if (gHoleOn < 0.5) return 0.0;
  vec2 g = (p - gHoleR.xy) / gHoleR.z; if (g.x < 0.0 || g.y < 0.0 || g.x >= gHoleR.w || g.y >= gHoleR.w) return 0.0;
  vec4 c = floor(texelFetch(gGrid, ivec2(g) + ivec2(gGridA.xy), 0) * 255.0 + 0.5);
  for (int k = 0; k < 2; k++) {
    float id = (k == 0 ? c.r * 256.0 + c.g : c.b * 256.0 + c.a) - 1.0; if (id < 0.0) continue;
    int t = int(id) * 2; vec4 a = texelFetch(gTable, ivec2(t % 1024, t / 1024 + int(gGridB.z)), 0), b = texelFetch(gTable, ivec2((t + 1) % 1024, (t + 1) / 1024 + int(gGridB.z)), 0);
    if (m > 1.0 && b.z > 0.5) continue; // (the grass: this place has a ground of its own)
    vec2 d = p - a.xy, l = vec2(d.x * b.x + d.y * b.y, -d.x * b.y + d.y * b.x);
    if (abs(l.x) < a.z + m && abs(l.y) < a.w + m) return 1.0;
  }
  return 0.0;
}`;
// A house whose rooms you can walk into (src/world/homes): the hill it was set into stops at its walls. No texture: two houses at most, HOLES boxes each, nothing to do while none is open
//   setHomeHoles([{ at: [x, z], t: [tx, tz], o: [ox, oz], boxes: [[x0, x1, z0, z1]] }])   a place in it (u, v) is at + t u - o v
export const HOLES = 12, HOME_U = { gHomeN: { value: [0, 0] }, gHomeA: { value: [0, 0, 1, 0, 0, 0, 1, 0] }, gHomeO: { value: [0, 1, 0, 1] }, gHomeB: { value: new Array(HOLES * 8).fill(0) } };
export function setHomeHoles(L) { const N = [0, 0]; L.slice(0, 2).forEach((h, i) => { N[i] = Math.min(HOLES, h.boxes.length); HOME_U.gHomeA.value.splice(i * 4, 4, h.at[0], h.at[1], h.t[0], h.t[1]); HOME_U.gHomeO.value.splice(i * 2, 2, h.o[0], h.o[1]); h.boxes.slice(0, HOLES).forEach((b, k) => HOME_U.gHomeB.value.splice((i * HOLES + k) * 4, 4, ...b)); }); HOME_U.gHomeN.value = N; }
export const HOME_GLSL = /* glsl */`
uniform vec2 gHomeN; uniform vec4 gHomeA[2]; uniform vec2 gHomeO[2]; uniform vec4 gHomeB[${HOLES * 2}];
float homeHole(vec2 p, float m) { // m: that much round it as well
  if (gHomeN.x + gHomeN.y < 0.5) return 0.0;
  for (int i = 0; i < 2; i++) { float n = i == 0 ? gHomeN.x : gHomeN.y; vec2 d = p - gHomeA[i].xy; if (n < 0.5 || dot(d, d) > 3600.0) continue; vec2 q = vec2(dot(d, gHomeA[i].zw), -dot(d, gHomeO[i]));
    for (int k = 0; k < ${HOLES}; k++) { if (float(k) >= n) break; vec4 b = gHomeB[i * ${HOLES} + k]; if (q.x > b.x - m && q.x < b.y + m && q.y > b.z - m && q.y < b.w + m) return 1.0; } }
  return 0.0;
}
float homeHole(vec2 p) { return homeHole(p, 0.0); }`;
// Graded pads (src/world/pads.js): inside a pad the ground keeps only what lies at the pad's level (its top, added to
// the terrain tile under it); the hill cut away for it and the slope it's filled out over are skipped. Steep
// ground too (where the hill jumps at a lot's wall every other of its triangles runs up through the wall's face, a row
// of points), but for the last 6 cm: what stands on the pad's very edge stays. A grid texture (RGBA8 texels, two pad numbers each, up
// to four texels a 16 m cell) and a table of the pads (centre, half sizes, along, level, rounded corners).
//   setPadCuts(THREE, PADS.cuts())
export const PAD_U = { ...GRID_U, gPadR: { value: [0, 0, 16, 0] }, gPadN: { value: [0, 0, 2] }, gPadOn: { value: 0 } };
export const PAD_GLSL = GRID_GLSL + /* glsl */`
uniform vec4 gPadR; uniform vec3 gPadN; uniform float gPadOn;
float padCut(vec3 p, vec3 n) { // 1: inside a pad, and not at its level
  if (gPadOn < 0.5) return 0.0; float edge = normalize(n).y < 0.3 ? 0.06 : 0.0; // (steep: what stands on a pad's edge stays)
  vec2 g = (p.xz - gPadR.xy) / gPadR.z; if (g.x < 0.0 || g.y < 0.0 || g.x >= gPadN.x || g.y >= gPadN.y) return 0.0;
  ivec2 c = ivec2(g);
  int W = int(gPadN.z);
  for (int h = 0; h < 4; h++) {
    if (h >= W) break;
    vec4 e = floor(texelFetch(gGrid, ivec2(c.y, c.x * W + h) + ivec2(gGridB.xy), 0) * 255.0 + 0.5);
    for (int k = 0; k < 2; k++) {
      float id = (k == 0 ? e.r * 256.0 + e.g : e.b * 256.0 + e.a) - 1.0; if (id < 0.0) return 0.0;
      int t = int(id) * 2; vec4 a = texelFetch(gTable, ivec2(t % 1024, t / 1024 + int(gGridB.w)), 0), b = texelFetch(gTable, ivec2((t + 1) % 1024, (t + 1) / 1024 + int(gGridB.w)), 0);
      vec2 d = p.xz - a.xy, l = vec2(dot(d, b.xy), d.x * b.y - d.y * b.x);
      float in0 = min(a.z - abs(l.x), a.w - abs(l.y)); if (in0 <= -edge) continue; if (in0 < edge) return 0.0;
      if (b.w < 0.0) { // an apron: a height at each corner (src/world/pads.js cuts)
        float v = -b.w - 1.0, v2 = floor(v / 256.0), h3 = floor(v / 65536.0), h2 = v2 - h3 * 256.0, h1 = v - v2 * 256.0; vec2 s = l / a.zw * 0.5 + 0.5;
        return abs(p.y - b.z - 0.02 * mix(mix(0.0, h1 - 128.0, s.x), mix(h3 - 128.0, h2 - 128.0, s.x), s.y)) > 0.05 ? 1.0 : 0.0; }
      float m = floor(b.w / 16.0), r = b.w - m * 16.0; // a rounded corner: radius r, the corners in the bits of m
      if (r > 0.0) { vec2 e = abs(l) - (a.zw - r); float bit = (l.x > 0.0 ? 1.0 : 0.0) + (l.y > 0.0 ? 2.0 : 0.0);
        if (e.x > 0.0 && e.y > 0.0 && mod(floor(m / exp2(bit)), 2.0) > 0.5) { float o = length(e) - r; if (o > edge) continue; if (o > -edge) return 0.0; } }
      return abs(p.y - b.z) > 0.03 ? 1.0 : 0.0;
    }
  }
  return 0.0;
}`;
export function setPadCuts(THREE, { grid, nx, nz, slots, rect, table }) {
  lay('pads', THREE, { data: grid, w: nx * slots / 2, h: nz }); lay('padT', THREE, { data: table, w: 1024, h: table.length / 4096 });
  PAD_U.gPadR.value = [rect[0], rect[1], rect[2], 0]; PAD_U.gPadN.value = [nx, nz, slots / 2]; PAD_U.gPadOn.value = 1;
}
export function setPoolHoles(THREE, pools, cell = 16, margin = 0.3) {
  if (!pools.length) return;
  let x0 = 1e9, z0 = 1e9; for (const p of pools) { x0 = Math.min(x0, p[0] - 40); z0 = Math.min(z0, p[1] - 40); }
  const N = 1024, G = new Uint8Array(N * N * 4), P = new Float32Array(1024 * Math.ceil(pools.length * 2 / 1024) * 4);
  pools.forEach(([x, z, w, d, a, own], i) => { // own: a place with its own ground (the school), where grass may grow
    const c = Math.cos(a), s = Math.sin(a), hw = w / 2 + margin, hd = d / 2 + margin;
    P.set([x, z, hw, hd, c, s, own ? 1 : 0, 0], i * 8);
    const ex = Math.abs(c) * hw + Math.abs(s) * hd + 1.8, ez = Math.abs(s) * hw + Math.abs(c) * hd + 1.8, id = i + 1; // + the deck, for the grass
    for (let gz = Math.floor((z - ez - z0) / cell); gz <= Math.floor((z + ez - z0) / cell); gz++) for (let gx = Math.floor((x - ex - x0) / cell); gx <= Math.floor((x + ex - x0) / cell); gx++) {
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue; const o = (gz * N + gx) * 4;
      if (!G[o] && !G[o + 1]) { G[o] = id >> 8; G[o + 1] = id & 255; } else if (!G[o + 2] && !G[o + 3]) { G[o + 2] = id >> 8; G[o + 3] = id & 255; }
    }
  });
  lay('holes', THREE, { data: G, w: N, h: N }); lay('holeT', THREE, { data: P, w: 1024, h: P.length / 4096 });
  HOLE_U.gHoleR.value = [x0, z0, cell, N]; HOLE_U.gHoleOn.value = 1;
}

// What grows where (src/world/biomes.js): the biome map and each biome's look in one RGBA8 texture (the terrain is
// near the 16-texture limit): four cells' biome numbers a texel, then one more row holding the looks, five texels a
// biome (canopy tint + rocky, grass tint + shrub, soil tint + sage, rock tint + trees, the debug colour; tints / 2.5).
//   setBiomes(THREE, BM, { half })   BM: loadBiomes(); half: every other cell (62.5 m), for the light presets
//   BIO_U.gBioDbg.value = 1 | 2      ?dbg=biome (each biome flat), ?dbg=slope (red rock, green grass, blue scrub)
export const BIO_U = { ...GRID_U, gBioR: { value: [0, 0, 1, 0] }, gBioN: { value: [1, 1] }, gBioDbg: { value: 0 } };
export function setBiomes(THREE, BM, { half = false } = {}) {
  let { w, h, data, cell } = BM;
  if (half) { const w2 = w >> 1, h2 = h >> 1, d2 = new Uint8Array(w2 * h2); for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) d2[j * w2 + i] = data[j * 2 * w + i * 2]; w = w2; h = h2; data = d2; cell *= 2; }
  const tw = Math.max(Math.ceil(w / 4), BIOMES.length * 5), buf = new Uint8Array(tw * (h + 1) * 4), q = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < h; j++) buf.set(data.subarray(j * w, (j + 1) * w), j * tw * 4);
  BIOMES.forEach((k, id) => {
    const L = BIOME_LOOK[k], o = (h * tw + id * 5) * 4, t = c => c.map(v => q(v / 2.5));
    buf.set([...t(L.canopy), q(L.rocky), ...t(L.dry), q(L.shrub), ...t(L.soil), q(L.sage), ...t(L.rock), q(L.trees), ...BIOME_DEBUG[k], 255], o);
  });
  lay('bio', THREE, { data: buf, w: tw, h: h + 1 });
  BIO_U.gBioR.value = [BM.x0, BM.z0, cell, 1]; BIO_U.gBioN.value = [w, h];
}
export const BIO_GLSL = GRID_GLSL + /* glsl */`
uniform vec4 gBioR; uniform vec2 gBioN; uniform float gBioDbg;
vec4 bA, bB, bC, bD; vec3 bE; // the look here: canopy + rocky, grass + shrub, soil + sage, rock + trees, debug colour
int bioAt(ivec2 c) {
  c = clamp(c, ivec2(0), ivec2(gBioN) - 1); vec4 t = texelFetch(gGrid, ivec2(c.x >> 2, c.y) + ivec2(gGridA.zw), 0); int k = c.x & 3;
  return int((k == 0 ? t.r : k == 1 ? t.g : k == 2 ? t.b : t.a) * 255.0 + 0.5);
}
// two cells a little apart along noise-warped lines, averaged: a biome's edge frays and wanders over ~80 m, never
// following the cells
void bioLook(vec2 p) {
  bA = vec4(1, 1, 1, 0); bB = vec4(1, 1, 1, 0.5); bC = vec4(1, 1, 1, 0.3); bD = vec4(1, 1, 1, 0); bE = vec3(0.0);
  if (gBioR.w < 0.5) return;
  vec2 q = (p - gBioR.xy) / gBioR.z, wv = (vec2(gNoise(p * 0.021), gNoise(p * 0.021 + 7.7)) * 2.0 + vec2(gNoise(p * 0.09 + 3.1), gNoise(p * 0.09 + 9.4)) * 0.7 - 1.35) * (31.25 / gBioR.z);
  vec4 a = vec4(0), b = vec4(0), c = vec4(0), d = vec4(0), e = vec4(0); int row = int(gBioN.y);
  for (int s = 0; s < 2; s++) {
    int id = bioAt(ivec2(floor(q + (s == 0 ? wv : vec2(0.5) - wv * 0.6)))) * 5;
    a += texelFetch(gGrid, ivec2(id, row) + ivec2(gGridA.zw), 0); b += texelFetch(gGrid, ivec2(id + 1, row) + ivec2(gGridA.zw), 0); c += texelFetch(gGrid, ivec2(id + 2, row) + ivec2(gGridA.zw), 0);
    d += texelFetch(gGrid, ivec2(id + 3, row) + ivec2(gGridA.zw), 0); e += texelFetch(gGrid, ivec2(id + 4, row) + ivec2(gGridA.zw), 0);
  }
  const vec4 K = vec4(1.25, 1.25, 1.25, 0.5); bA = a * K; bB = b * K; bC = c * K; bD = d * K; bE = e.rgb * 0.5;
}`;

// the far relief (the scrub canopy's lumps, the thatch's tussocks): off on the lowest presets. setGroundRelief(ground, on)
export const GROUND_RELIEF = { on: 1 };

// onBeforeCompile patch for MeshStandardMaterial terrain. opts: { photoBias, procedural, edge: [x0, z0, x1, z1], edgeW }
// edge: the photo's rectangle in world x/z, for the photo terrain (see setGroundTint)
export function groundPatch(ground, opts = {}) {
  const uniforms = {
    gAlb: { value: ground.alb }, gNrm: { value: ground.nrm },
    gMean: { value: GROUND_LAYERS.flatMap(k => MEANS[k]) },
    gTile: { value: TILE }, gPhotoBias: { value: opts.photoBias ?? 1.5 }, gNear: { value: opts.near ?? 140 }, gFar: { value: opts.far ?? 520 }, // detail out to here: nearer, the photo's smear showed past the first street
    gProcedural: { value: opts.procedural ? 1 : 0 }, gDetail: { value: opts.detail ?? 1 }, gRelief: { value: GROUND_RELIEF.on },
    gEdgeOn: { value: opts.edge ? 1 : 0 }, gEdge: { value: opts.edge || [0, 0, 0, 0] }, gEdgeW: { value: opts.edgeW ?? 300 }, gTint: { value: null }, gTintOn: { value: 0 },
    gLand: { value: null }, gLandOn: { value: 0 }, gLandR: { value: [0, 0, 1, 1] }, gBlades: BLADES_ON, ...PAINT_U, ...HOLE_U, ...HOME_U, ...PAD_U, ...TRACK_U, ...SHORE_U, ...BIO_U, ...ERO_U, gTileAt: { value: opts.tileAt || [0, 0] },
  };
  (ground.users || (ground.users = [])).push(uniforms); // so setGround can swap the layers in later
  return sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COMMON + '\nvec3 gNormalW; float gF; float gSandWet; uniform float gBlades; float gPit = 0.0; /* how far down a crack or between two stones: no gleam, little sky */\n' + HOLE_GLSL + HOME_GLSL + PAD_GLSL + TRACK_GLSL + BIO_GLSL + TURF_GLSL)
      .replace('#include <map_fragment>', /* glsl */`
      if (poolHole(vWp.xz, 0.0) > 0.5) discard; // a pool here (setPoolHoles)
      if (homeHole(vWp.xz) > 0.5) discard; // an open house's floor (setHomeHoles)
      if (padCut(vWp, vWn) > 0.5) discard; // cut away or filled over for a graded pad (setPadCuts)
      #ifdef CORE_LAND
        vec2 gCell = (gTileAt + vec2(vMapUv.x, 1.0 - vMapUv.y)) * 320.0; // 320 cells to a photo tile
        #ifdef LAID // a landform over the land (src/world/landforms.js): all of it, wherever the grids are
        #elif defined(CLIPMAP) // the nested grids: this photo tile's part of them, and only the cells the rain reached
          if (vMapUv.x < 0.0 || vMapUv.y < 0.0 || vMapUv.x > 1.0 || vMapUv.y > 1.0 || !eroOn(gCell)) discard;
          #ifndef CLIPFINE // and none of what the finest of them draw
            if (gCell.x > gFine.x && gCell.y > gFine.y && gCell.x < gFine.z && gCell.y < gFine.w) discard;
          #endif
        #else // the tile's own mesh: all but those (a hair inside their edge, so nothing shows between the two)
          if (gEroN.z > 0.5) { vec2 a = gCell - 0.003, b = gCell + 0.003; if (a.x > gClip.x && a.y > gClip.y && b.x < gClip.z && b.y < gClip.w && eroOn(a) && eroOn(b) && eroOn(vec2(a.x, b.y)) && eroOn(vec2(b.x, a.y))) discard; }
        #endif
      #endif
      #include <map_fragment>
      {
        vec3 Nw = normalize(vWn); gDx = dFdx(vWp.xz); gDy = dFdy(vWp.xz);
        #ifdef CORE_LAND // the gullies turn the light, near and far, whichever mesh is under them
          gWash = 0.0; gCut = 0.0; if (gEroN.z > 0.5) { vec2 f = gCell * 4.0; vec2 eg = vec2(eroHill(f + vec2(1.0, 0.0)) - eroHill(f - vec2(1.0, 0.0)), eroHill(f + vec2(0.0, 1.0)) - eroHill(f - vec2(0.0, 1.0))) / 6.4;
            #ifndef LAID // (its own normals have the gullies in them)
            Nw = normalize(Nw - vec3(eg.x, 0.0, eg.y) * max(Nw.y, 0.3));
            #endif
            gCut = clamp(-eroHill(f) / 1.6, -0.5, 1.0); gWash = max(0.0, texture2D(gEro, (f + 0.5) / gEroN.xy).g - 0.008); }
        #endif
        #ifdef CLIPFINE
          Nw = normalize(Nw - vec3(vMic.x, 0.0, vMic.y) * max(Nw.y, 0.3)); // the bumps of the finest grids
        #endif
        float dd = length(vWp - cameraPosition);
        #ifndef CORE_LAND
          float cutO = 0.0; { vec4 rl = gRills(vWp.xz, -Nw.xz / max(Nw.y, 0.2), dd); Nw = normalize(Nw - vec3(rl.y, 0.0, rl.z) * max(Nw.y, 0.3)); cutO = clamp(-rl.x * 0.62, -0.5, 1.0); }
        #endif
        gOct = dd > 1400.0 ? 2 : dd > 450.0 ? 3 : 4;
        bioLook(vWp.xz); // what grows here (setBiomes)
        gF = (1.0 - smoothstep(gNear, gFar, dd)) * gDetail;     // 1 near the camera, 0 far away
        vec3 photo = diffuseColor.rgb;
        vec3 soft = photo;
        #ifdef USE_MAP
          vec2 mUv = vMapUv;
          #ifndef CORE_LAND // out here the photo is coarse (4 m a pixel, more far off): read through a wavering lens, or its squares show in what grows where
            { float px = 1.0 / float(textureSize(map, 0).x); mUv += (vec2(gNoise(vWp.xz * 0.19), gNoise(vWp.xz * 0.19 + 31.7)) + vec2(gNoise(vWp.xz * 0.63 + 5.0), gNoise(vWp.xz * 0.63 + 47.0)) * 0.45 - 0.725) * 2.3 * px; }
          #endif
          soft = texture2D(map, mUv, gPhotoBias).rgb;          // photo with its pixel smear blurred out
        #endif
        float macro = gFbm2(vWp.xz * 0.013);
        float pW = gProcedural;                                   // 1: no photo here
        if (gEdgeOn > 0.5) {                                      // near the photo's edge: fade into the procedural ground
          vec2 q = vWp.xz; float ed = min(min(q.x - gEdge.x, gEdge.z - q.x), min(q.y - gEdge.y, gEdge.w - q.y));
          if (ed < 2.2 * gEdgeW) { ed -= gFbm(q * 0.0011) * gEdgeW; pW = 1.0 - smoothstep(0.1 * gEdgeW, gEdgeW, ed); } // the noise only pushes inward: fully procedural at the seam
        }
        if (pW > 0.001) {                                         // chaparral / grassland mosaic
          // north-facing and steeper slopes carry denser chaparral, like the real hills around Poway
          // (and the biome sets how much scrub there is, and its colours; tree canopy clumps where it has trees)
          float shrub = smoothstep(0.40, 0.60, gFbm(vWp.xz * 0.02) + 0.18 * smoothstep(0.05, 0.35, 1.0 - Nw.y) + 0.12 * (-Nw.z) + (bB.a - 0.5) * 0.9);
          vec3 chap = vec3(0.034, 0.040, 0.024) * bA.rgb, grass = vec3(0.150, 0.112, 0.060) * bB.rgb;
          vec3 proc = mix(grass, chap, shrub) * (0.75 + 0.5 * gFbm(vWp.xz * 0.11));
          proc = mix(proc, chap * 0.7, smoothstep(0.55, 0.65, gNoise(vWp.xz * 0.07 + 2.2) + bD.a * 0.45 - 0.2) * min(1.0, bD.a * 1.5));
          #ifndef USE_MAP
          if (gTintOn > 0.5) {                                    // near the photo: its colours, with the mosaic's light and shade
            vec2 q = vWp.xz, uv = clamp((q - gEdge.xy) / (gEdge.zw - gEdge.xy), 0.0, 1.0);
            vec3 tc = texture2D(gTint, vec2(uv.x, 1.0 - uv.y)).rgb;
            float outside = length(max(max(gEdge.xy - q, q - gEdge.zw), 0.0));
            float pl = dot(proc, vec3(0.2126, 0.7152, 0.0722)) / dot(mix(grass, chap, 0.45), vec3(0.2126, 0.7152, 0.0722));
            proc = mix(proc, tc * mix(1.0, pl, 0.5), 1.0 - smoothstep(500.0, 4500.0, outside));
          }
          #endif
          soft = mix(soft, proc, pW); photo = mix(photo, proc, pW);
        }
        { // the photo's odd hues (teal, violet: pool covers, tarps, processing) become earth: blue never beats the red-green mean
          float rg = (soft.r + soft.g) * 0.5; if (soft.b > rg * 0.92) { float k = clamp((soft.b - rg * 0.92) / max(soft.b, 1e-4) * 2.0, 0.0, 1.0); vec3 earth = vec3(rg * 1.08, rg, rg * 0.82); soft = mix(soft, earth, k); photo = mix(photo, earth * (dot(photo, vec3(0.333)) / max(dot(earth, vec3(0.333)), 1e-4)), k); }
        }
        float lum = dot(soft, vec3(0.2126, 0.7152, 0.0722));
        float green = (soft.g - max(soft.r, soft.b)) / (lum + 0.02);
        float yellow = ((soft.r + soft.g) * 0.5 - soft.b) / (lum + 0.02);
        { // no line on the land runs clean: one kind of ground breaks up into the next plant by plant, clump by clump
          float j = (gNoise(vWp.xz * 0.47 + 5.5) - 0.5) * 0.55 + (gNoise(vWp.xz * 0.13 + 9.1) - 0.5) * 0.5; if (dd < 500.0) j += (gNoise(vWp.xz * 1.6 + 2.2) - 0.5) * 0.35; lum *= 1.0 + j * 0.85; green += j * 0.035; }
        float rise = length(Nw.xz) / max(Nw.y, 0.05), thin = smoothstep(0.42, 0.8, rise + (gFbm2(vWp.xz * 0.12 + 71.0) - 0.5) * 0.3); // metres up in one across; and how far the soil has thinned on it: stones first, then the rock itself (the cliffs, src/world/cliffs.js, stand where rise passes 0.72)
        float steep = smoothstep(0.6, 1.0, rise + (gFbm2(vWp.xz * 0.16 + 13.0) - 0.5) * 0.42);
        if (gLandOn > 0.5) { float built = texture2D(gLand, (vWp.xz - gLandR.xy) / gLandR.zw).b; steep *= 1.0 - 0.92 * built; thin *= 1.0 - 0.6 * built; } // among streets and yards a short steep bit is a graded bank of earth or the dip behind a curb, never bedrock
        // layer weights from the photo (thresholds calibrated on the NAIP tiles, tools/nature/README.md):
        // lawn = bright saturated green; litter = dark or olive (chaparral, oak canopy, shade);
        // dry grass = golden mid-tones; soil = bright or grey (trails, graded lots, DG yards);
        // rock = steep, or bright neutral spots on slopes (granite outcrops)
        float wLawn = smoothstep(0.10, 0.20, green) * smoothstep(0.065, 0.095, lum);
        #ifndef CORE_LAND // out here no map of the lawns: one is broad, level and green all over (a park, a golf course); any other bright green is a treetop or a bush
        { float gA = green;
          #ifdef USE_MAP
            vec3 av = texture2D(map, vMapUv, 4.6).rgb; gA = (av.g - max(av.r, av.b)) / (dot(av, vec3(0.2126, 0.7152, 0.0722)) + 0.02);
          #endif
          wLawn *= smoothstep(0.05, 0.12, gA) * (1.0 - smoothstep(0.08, 0.2, rise)); }
        #endif
        float scK = smoothstep(0.5, 0.6, bB.a), wLit = max(1.0 - smoothstep(0.03 + 0.03 * scK, 0.055 + 0.045 * scK, lum), smoothstep(0.03, 0.12, green) * (1.0 - smoothstep(0.06, 0.085, lum) * smoothstep(0.02, 0.06, wLawn + 0.06 * (1.0 - smoothstep(0.1, 0.2, green))))) * (1.0 - wLawn);
        float wDry = smoothstep(0.14, 0.24, yellow + 0.1 * (macro - 0.5)) * smoothstep(0.05, 0.075, lum) * (1.0 - smoothstep(0.14, 0.19, lum))
                   * (1.0 - smoothstep(0.04, 0.1, green)) * (1.0 - wLawn) * (1.0 - wLit);
        float wSoil = max(0.0, 1.0 - wLawn - wLit - wDry);
        float wRock = max(steep, smoothstep(0.24, 0.36, lum) * (1.0 - smoothstep(0.08, 0.2, yellow)) * smoothstep(0.06, 0.2, 1.0 - Nw.y) * (1.0 - wLawn));
        // outcrops in clumps across the slopes, as many as the biome is rocky (granite through the chaparral, sandstone
        // in the bluffs, the boulder piles of the desert slopes)
        wRock = max(wRock, smoothstep(0.0, 0.07, gFbm2(vWp.xz * 0.03 + 4.4) + gNoise(vWp.xz * 0.21) * 0.12 - (0.92 - 0.36 * bA.a)) * smoothstep(0.05, 0.3, 1.0 - Nw.y) * step(0.01, bA.a) * (1.0 - wLawn));
        float wSand = 0.0, sdShore = 1e4; gSandWet = 0.0;
        #ifndef CORE_LAND
        if (gShoreR.w > 0.5) { // the beach: low ground within ~60 m of the waterline, bright in the photo, not a rock face
          vec2 suv = (vWp.xz - gShoreR.xy) / gShoreR.z + 0.5;
          if (suv.x > 0.0 && suv.y > 0.0 && suv.x < 1.0 && suv.y < 1.0) {
            float sd = texture2D(gShore, suv).r, above = vWp.y - gSea; sdShore = sd;
            wSand = smoothstep(-95.0, -50.0, sd) * (1.0 - smoothstep(8.0, 15.0, above)) * smoothstep(0.035, 0.07, lum) * (1.0 - steep);
          }
        }
        #endif
        wRock *= 1.0 - wSand;
        vec4 w = vec4(wSoil, wDry, wLawn, wLit) * (1.0 - wRock);
        { float t = thin * (1.0 - wLawn) * 0.8; w.x += (w.y + w.w) * t; w.y *= 1.0 - t; w.w *= 1.0 - t; } // too steep to hold a plant's soil: bare earth and stones
        w = mix(w, vec4(1.0, 0.0, 0.0, 0.0), wSand); // on the beach the soil layer is sand
        float washK = 0.0, dampK = 0.0;
        #ifdef CORE_LAND // where the rain runs: a gully's floor is washed sand and gravel, its sides and the hollows hold the deepest brush, the spurs between are thin
          washK = smoothstep(0.4, 0.66, gWash + (gNoise(vWp.xz * 0.35) - 0.5) * 0.16) * (1.0 - wLawn); dampK = smoothstep(0.08, 0.6, gCut) * (1.0 - washK) * (1.0 - wLawn);
          w.w += dampK * 0.55 * (1.0 - wRock); w.x += smoothstep(0.06, 0.3, -gCut) * 0.3 * (1.0 - wRock) * (1.0 - wLawn); w = mix(w, vec4(1.0, 0.0, 0.0, 0.0), washK * 0.85); wRock *= 1.0 - washK * 0.7;
        #else // the gullies are deep in brush, the spurs between them thin and pale
          { float wild = (1.0 - wRock) * (1.0 - wLawn) * (1.0 - wSand); dampK = smoothstep(0.1, 0.7, cutO) * wild; float sp = smoothstep(0.08, 0.4, -cutO) * wild; w.w += dampK * 0.6; w.w *= 1.0 - sp * 0.5; w.y *= 1.0 - dampK * 0.6; w.x += sp * 0.32; }
        #endif
        float lawnZ = 0.0, xeri = 0.0, mulch = 0.0, field = 0.0, kept = keptAt(vWp.xz), cut = 0.0; // kept: a lawn cut level and edged (kept.js); cut: the spade's trench along its edges, and what lies past it
        if (gLandOn > 0.5 && all(lessThan(abs((vWp.xz - gLandR.xy) / gLandR.zw - 0.5), vec2(0.5)))) { // tended ground: lawn yards, parks and fields; dry gardens of granite and mulch
          vec2 warp = vec2(gFbm2(vWp.xz * 0.33) - 0.5, gFbm2(vWp.xz * 0.33 + 7.3) - 0.5) * 2.4 * (1.0 - 0.8 * kept); // ragged, not ruled: lawns and gardens fray at their edges
          vec4 land = texture2D(gLand, (vWp.xz + warp - gLandR.xy) / gLandR.zw);
          float lawnLot = step(0.5, land.a);
          float astray = w.z * (1.0 - min(1.0, land.r + land.g + smoothstep(0.05, 0.25, land.b))); w.z -= astray; w.w += astray * 0.75; w.y += astray * 0.25; // bright green away from any yard or park is a treetop in the sun, not a lawn
          field = smoothstep(0.3, 0.6, land.g); lawnZ = max(land.g, land.r * lawnLot); xeri = land.r * (1.0 - lawnLot) * (1.0 - land.g); if (kept > 0.5) { lawnZ = keptLawn(land); xeri = 0.0; wRock *= 1.0 - lawnZ; }
          float orch = smoothstep(0.1, 0.2, land.a) * (1.0 - smoothstep(0.3, 0.45, land.a)) * (1.0 - smoothstep(0.3, 0.7, (land.r + land.g) / max(land.a, 0.01))); // (a lawn's own edge passes through the same values, but with land.r beside it) an orchard's floor: deep leaf litter, raked soil showing through
          w = mix(w, vec4(0.62, 0.0, 0.0, 0.38) + vec4(-0.5, 0.0, 0.0, 0.5) * smoothstep(0.38, 0.6, gFbm2(vWp.xz * 0.24 + 17.0)), orch * (1.0 - wRock));
          float wear = smoothstep(0.6, 0.78, gFbm2(vWp.xz * 0.21 + 3.7)) * (1.0 - land.g * 0.6) * (1.0 - kept); // worn and dried-out patches in the lawns
          xeri = max(xeri, lawnZ * wear * 0.7); lawnZ *= 1.0 - wear * 0.7;
          mulch = smoothstep(0.42, 0.62, gFbm2(vWp.xz * 0.28 + lawnLot * 31.0));
          w = mix(w, vec4(1.0 - mulch, 0.0, 0.0, mulch), xeri * (1.0 - wRock));
          w = mix(w, vec4(0.0, 0.0, 1.0, 0.0), lawnZ * (1.0 - wRock));
        }
        // what was painted here (src/nature/paint.js): where the turf is worn it's earth, thatch at its edges; a run through the wild grass is trodden bare
        vec4 pt = dd < 130.0 ? paintAt(vWp.xz) : vec4(0.0); if (kept > 0.5) { cut = step(0.5, pt.y) * lawnZ * (1.0 - smoothstep(0.03, 0.05, pt.z + (gNoise(vWp.xz * 31.0) - 0.5) * 0.022)) * (1.0 - smoothstep(60.0, 90.0, dd)); w = mix(w, vec4(0.35, 0.0, 0.0, 0.65), cut); pt = vec4(0.0); } float bare = clamp(pt.w + max(0.0, -pt.x) * 0.3, 0.0, 1.0); bare = smoothstep(0.22, 0.72, bare + (gNoise(vWp.xz * 6.3) - 0.5) * 0.36 + (gNoise(vWp.xz * 17.0 + 4.0) - 0.5) * 0.2) * (1.0 - wRock); float lawnBare = bare * lawnZ, dent = smoothstep(0.1, 0.3, -pt.z) * step(0.02, pt.w), rim = dent * smoothstep(0.1, 0.34, pt.w) * (1.0 - smoothstep(0.5, 0.86, pt.w)); // (dent: trodden or driven in, so it lies lower, with a soft fall at each side; rim: the loose stuff pushed to its edges)
        if (bare > 0.0) { w = mix(w, vec4(0.86, 0.1, 0.0, 0.04), bare * max(lawnZ, step(0.01, pt.w) * (1.0 - xeri))); if (pt.w > 0.02) { float e = 0.16, k = mix(0.055, -0.095, dent) * (1.0 - smoothstep(20.0, 60.0, dd)); Nw = normalize(Nw + vec3(pt.w - paintAt(vWp.xz + vec2(e, 0.0)).w, 0.0, pt.w - paintAt(vWp.xz + vec2(0.0, e)).w) / e * k); } } // (loose earth stands up a little: a gopher's mound)
        float hollow = 0.0;
        #ifdef CORE_LAND
          hollow = gCut;
        #endif
        #ifndef CORE_LAND
          hollow = cutO * 0.5;
        #endif
        { float br = smoothstep(0.57, 0.68, gFbm2(vWp.xz * 0.29 + 5.7) + (gNoise(vWp.xz * 1.1 + 2.0) - 0.5) * 0.16) * w.y * 0.7; w.y -= br; w.x += br; } // the thatch is worn through in places
        // which dirt it is: split clay on the flats and in the hollows, stones on spurs and in washes, crumbs between the plants and on every slope (the stony scan has fine cracks in it: not on a bank)
        float kCrack = 0.4 * smoothstep(0.04, 0.2, hollow) * smoothstep(0.7, 0.88, gFbm2(vWp.xz * 0.083 + 61.3) + (gNoise(vWp.xz * 0.47 + 12.9) - 0.5) * 0.2 + clamp(hollow, 0.0, 0.4) * 0.6) * (1.0 - smoothstep(0.012, 0.07, 1.0 - Nw.y)) * (1.0 - xeri) * (1.0 - washK) * (1.0 - wSand);
        float kStony = smoothstep(0.47, 0.6, gFbm2(vWp.xz * 0.15 + 33.1) + (gNoise(vWp.xz * 0.9 + 3.0) - 0.5) * 0.24 + smoothstep(0.02, 0.2, 1.0 - Nw.y) * 0.2 + washK * 0.5) * (1.0 - smoothstep(0.1, 0.4, rise)) * 0.7 * (1.0 - kCrack) * (1.0 - wSand) * (1.0 - xeri * 0.6);
        float kClod = max(smoothstep(0.06, 0.45, w.w + w.y * 0.8) * smoothstep(0.36, 0.56, gNoise(vWp.xz * 0.61 + 80.0)), smoothstep(0.12, 0.5, rise) * smoothstep(0.2, 0.5, gFbm2(vWp.xz * 0.21 + 14.0))) * (1.0 - kCrack) * (1.0 - kStony) * (1.0 - wSand) * (1.0 - xeri);
        { float crumb = bare * smoothstep(0.72, 0.95, pt.w) * (1.0 - dent), tread = dent * smoothstep(0.55, 0.9, pt.w); kClod = max(kClod * (1.0 - tread), max(crumb * 0.9, rim * smoothstep(0.34, 0.6, gNoise(vWp.xz * 2.3 + 7.0)))); kStony = max(kStony * (1.0 - bare * 0.7), rim * smoothstep(0.42, 0.66, gNoise(vWp.xz * 1.7 + 19.0))); kCrack = max(kCrack * (1.0 - crumb), lawnBare * smoothstep(0.55, 0.8, gNoise(vWp.xz * 0.9 + 51.0)) * (1.0 - crumb) * (1.0 - dent) * 0.35); } // fresh crumbs where it was thrown up; a path is packed smooth, its crumbs and stones at the edges
        float kLeaf = smoothstep(0.42, 0.6, gNoise(vWp.xz * 0.43 + 27.0) + (gNoise(vWp.xz * 1.9) - 0.5) * 0.3);
        // the painted ground: every layer in its own colour, near and far. The photo only says which layer goes where
        // (its colours, shadows, cars and smears never show), so nothing of it seeps through at any distance.
        float macro2 = gFbm2(vWp.xz * 0.045 + 5.1), urb = 0.0;
        if (gLandOn > 0.5) urb = texture2D(gLand, (vWp.xz - gLandR.xy) / gLandR.zw).b;
        vec3 cSoil = gSoil(vWp.xz, macro, macro2) * bC.rgb; // decomposed granite: tan, redder or paler in places (the biome's soil)
        cSoil *= mix(vec3(1.0), vec3(1.0, 0.93, 0.88), smoothstep(0.04, 0.16, 1.0 - Nw.y) * (1.0 - lawnZ) * (1.0 - xeri)); // redder on the slopes, where the granite weathers fresh
        cSoil = mix(cSoil, vec3(0.46, 0.36, 0.24) * (0.88 + 0.24 * macro), wSand); // beach sand
        cSoil = mix(cSoil, vec3(0.37, 0.295, 0.2) * (0.86 + 0.28 * gNoise(vWp.xz * 1.3)), washK * 0.8); // a wash's pale grit
        cSoil *= mix(vec3(1.0), vec3(1.2, 1.24, 1.3), kCrack * 0.85) * mix(1.0, 0.74, kClod) * (1.0 + 0.13 * dent * smoothstep(0.6, 0.95, pt.w) - 0.2 * rim); // clay bakes pale, crumbs lie dark
        float greenish = smoothstep(0.55, 0.8, macro2), pale = smoothstep(0.62, 0.85, gFbm2(vWp.xz * 0.06 + 9.7));
        vec3 cDry = mix(mix(vec3(0.27, 0.182, 0.092), vec3(0.155, 0.138, 0.066), greenish), vec3(0.35, 0.262, 0.148), pale * (1.0 - greenish)) * (0.85 + 0.3 * macro) * bB.rgb; // golden thatch, olive where it's greener, straw in the sun
        vec3 cLawn = vec3(0.0); if (w.z > 0.0) { vec2 look = vWp.xz - cameraPosition.xz; vec2 sH = vec2(0.6, 0.3);
          #if NUM_DIR_LIGHTS > 0
            vec3 sW = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz; sH = sW.xz / max(sW.y, 0.2);
          #endif
          cLawn = turf(vWp.xz, field, look / max(length(look), 0.5), dd, sH, mix(tfN(tfT(vWp.xz, 47.0, 3.0)), 0.5, smoothstep(5.0, 22.0, dd)), kept > 0.5 ? mix(tfStand(vWp.xz, dd), 0.62, 0.65) : clamp(tfStand(vWp.xz, dd) + pt.y * 0.28, 0.0, 1.0), kept > 0.5 ? 2.0 : pt.z); 
          #ifndef CORE_LAND // watered ground along a freeway or a park's edge: iceplant and tired grass, more olive than a kept lawn, dry in places
            if (kept < 0.5) cLawn = mix(cLawn * vec3(1.0, 0.7, 0.9), cDry, 0.25 + 0.5 * smoothstep(0.45, 0.7, gFbm2(vWp.xz * 0.09 + 21.0)));
          #endif
        }
        float chapK = smoothstep(25.0, 220.0, dd) * (1.0 - urb) * (1.0 - xeri) * (1.0 - lawnZ); // past the first few metres, dark wild ground is the chaparral standing on it, not its litter
        // the scrub seen from off: a lumpy canopy, dark in the gaps between the shrubs, grey-green sage among them
        // (the biome says how much sage and its colours: grey-green coastal sage, olive-black chamise, blue-green pines)
        float canopy = gFbm(vWp.xz * 0.45 + 3.1), sT = 0.71 - (bC.a - 0.3) * 0.6, sageK = smoothstep(sT - 0.09, sT + 0.09, gNoise(vWp.xz * 0.21 + 1.7));
        // (and its lie: thin and rusty on the sun's side, the soil showing in the gaps; dark, green and closed on the north faces)
        float south = clamp(dot(Nw.xz, vec2(-0.45, 0.89)) * 2.6 + 0.45, 0.0, 1.0), rustK = smoothstep(0.42, 0.66, gFbm2(vWp.xz * 0.017 + 31.0) * 0.55 + gNoise(vWp.xz * 0.31 + 2.9) * 0.42);
        vec3 chapC = mix(vec3(0.052, 0.054, 0.03), vec3(0.112, 0.112, 0.076), sageK * 0.7); chapC = mix(chapC, vec3(0.138, 0.112, 0.074), rustK * mix(0.25, 0.7, south));
        chapC = mix(chapC, vec3(0.05, 0.06, 0.03), dampK * 0.55); // greener and closed where the water lingers
        chapC *= (0.8 + 0.4 * macro2) * mix(0.55, 1.3, smoothstep(0.25, 0.72, canopy)) * bA.rgb;
        chapC = mix(chapC, cSoil * vec3(0.82, 0.78, 0.73), (1.0 - smoothstep(0.24, 0.5, canopy)) * mix(0.2, 0.9, south));
        vec3 cLitFar = mix(gMean[3] * vec3(0.78, 0.86, 0.92), chapC, chapK);
        vec3 cRock = gMean[4] * vec3(1.04, 1.03, 1.0) * (0.9 + 0.2 * macro) * mix(vec3(dot(bD.rgb, vec3(0.333))), bD.rgb, 0.6); // (tan, as Poway's granite weathers: a neutral grey reads as blue slate beside this soil)
        { float bx = vWp.z < 0.0 ? -500.0 + vWp.z * 0.7 : -500.0 + vWp.z * 0.2375; cRock = mix(cRock, vec3(0.37, 0.265, 0.15) * (0.82 + 0.36 * gNoise(vec2(vWp.x * 0.02 + vWp.z * 0.02, vWp.y * 1.7))), (1.0 - smoothstep(-900.0, 900.0, vWp.x - bx)) * 0.85); } // the mesas' sandstone, west of the granite (cliffs.js sandAt)
        vec3 col = (w.x * cSoil + w.y * cDry + w.z * cLawn + w.w * cLitFar + wRock * cRock) / max(w.x + w.y + w.z + w.w + wRock, 1e-3);
        if (dd < 220.0) { // lumpy, everywhere but on tended turf and sand
          float hk = (1.0 - lawnZ) * (1.0 - wSand) * (1.0 - urb * 0.5) * (1.0 - smoothstep(90.0, 220.0, dd));
          #ifdef CLIPFINE
            hk *= 0.45; // (the finest grids have their own)
          #endif
          if (hk > 0.02) { float e = 0.09 + dd * 0.004, h0 = gHum(vWp.xz), hx = gHum(vWp.xz + vec2(e, 0.0)), hz = gHum(vWp.xz + vec2(0.0, e)); Nw = normalize(Nw + vec3(h0 - hx, 0.0, h0 - hz) / e * hk); col *= mix(1.0, 0.8 + 2.3 * h0, hk); }
        }
        gNormalW = Nw;
        if (gF > 0.002) {
          vec3 n0, n1, n2, n3, nR; vec4 L0 = vec4(0), L1 = vec4(0), L2 = vec4(0), L3 = vec4(0), LR = vec4(0);
          n0 = n1 = n2 = n3 = vec3(0, 0, 1); nR = Nw; vec2 pp = vWp.xz; float sunK = 1.0, v0 = 1.0, v1 = 1.0, v3 = 1.0;
          float sinkF = (1.0 - smoothstep(9.0, 17.0, dd)) * gRelief;
          if (sinkF > 0.01) { // up close the view sinks into whichever of them lies thickest here
            float s0 = w.x * (1.0 - wSand * 0.5), c6 = s0 * kCrack, c7 = s0 * kStony, c8 = s0 * kClod, c0 = s0 * (1.0 - kCrack) * (1.0 - kStony) * (1.0 - kClod), c9 = w.w * kLeaf, c3 = w.w - c9, best = max(max(max(c0, c3), max(c6, c7)), max(c8, c9));
            if (best > 0.2 && best > max(w.z, wRock)) { int k = best == c6 ? 6 : best == c7 ? 7 : best == c8 ? 8 : best == c9 ? 9 : best == c3 ? 3 : 0; float D = k == 6 ? 0.03 : k == 7 ? 0.05 : k == 8 ? 0.045 : k == 9 ? 0.03 : k == 3 ? 0.035 : 0.014;
              vec3 V = normalize(cameraPosition - vWp), L = vec3(0.3, 0.8, 0.5);
              #if NUM_DIR_LIGHTS > 0
                L = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
              #endif
              vec3 q = gSink(k, pp, V, Nw, D * sinkF * smoothstep(0.2, 0.5, best), L); pp += q.xy; sunK = mix(1.0, q.z, sinkF); }
          }
          vec3 sC = vec3(0.0);
          if (w.x > 0.01) { L0 = wSand < 0.99 ? gLayer(0, pp, n0) : vec4(0); v0 = gCav; if (wSand > 0.01) { vec3 nS; vec4 S = gLayer(5, pp, nS); L0 = mix(L0, S, wSand); n0 = normalize(mix(n0, nS, wSand)); }
            sC = cSoil * gTone(L0.rgb / mix(gMean[0], gMean[5], wSand), 0.45);
            #define DIRT(K, kk, sat) if (kk > 0.01) { vec3 nk; vec4 Lk = gLayer(K, pp, nk); float t = clamp((kk * 2.0 - 1.0 + (Lk.a - L0.a) * 0.6) * 3.0 + 0.5, 0.0, 1.0); sC = mix(sC, cSoil * gTone(Lk.rgb / gMean[K], sat), t); L0.a = mix(L0.a, Lk.a, t); n0 = normalize(mix(n0, nk, t)); v0 = mix(v0, gCav, t); }
            DIRT(8, kClod, 0.8) DIRT(7, kStony, 0.6) DIRT(6, kCrack, 0.7)
            if (kCrack > 0.01) { float dk = kCrack * (1.0 - smoothstep(24.0, 60.0, dd) * 0.5); float up = smoothstep(0.16, 0.52, L0.a); sC *= mix(1.0, mix(0.28, 1.0, up), dk); gPit = dk * (1.0 - up); } } // the cracks go down into the dark
          if (w.y > 0.01) { L1 = gLayer(1, pp, n1); v1 = gCav; }
          if (w.z > 0.01) L2 = gLayer(2, pp, n2);
          if (w.w > 0.01) { L3 = gLayer(3, pp, n3); v3 = gCav; float kl = kLeaf * (1.0 - xeri); if (kl > 0.01) { vec3 nk; vec4 Lk = gLayer(9, pp, nk); float t = clamp((kl * 2.0 - 1.0 + (gNoise(pp * 2.7 + 5.0) - 0.5) * 0.8) * 0.8 + (Lk.a - L3.a) * 1.3 + 0.5, 0.0, 1.0); vec3 mL = gMean[9]; /* (the mean goes grey with them: divided by the old red one they came out slate blue) */ { float g = dot(Lk.rgb, vec3(0.3, 0.55, 0.15)); Lk.rgb = mix(g * vec3(1.16, 0.98, 0.76), Lk.rgb, 0.22); mL = mix(dot(gMean[9], vec3(0.3, 0.55, 0.15)) * vec3(1.16, 0.98, 0.76), gMean[9], 0.22); } /* oak and brush drop grey-brown leaves here, not a red autumn's */ L3 = mix(L3, vec4(mix(Lk.rgb / mL * gMean[3], Lk.rgb * vec3(0.86, 1.02, 1.12), 0.33), Lk.a), t); n3 = normalize(mix(n3, nk, t)); v3 = mix(v3, gCav, t); } }
          if (wRock > 0.01) LR = gRock(vWp, Nw, nR);
          // height blend: the layer whose texture stands higher wins at the transition
          vec4 h4 = vec4(L0.a, L1.a, L2.a, L3.a) * 0.6 + w * 1.0; float hr = LR.a * 0.6 + wRock;
          float top = max(max(max(h4.x, h4.y), max(h4.z, h4.w)), hr) - 0.25;
          vec4 b = max(h4 - top, 0.0) * step(0.01, w); float br = max(hr - top, 0.0) * step(0.01, wRock);
          float bs = b.x + b.y + b.z + b.w + br + 1e-4; b /= bs; br /= bs;
          // each layer's texture over its own colour: the texture divided by its mean colour adds the structure
          vec3 dD = L1.rgb / gMean[1], dL = L2.rgb / gMean[2], dR = LR.rgb / gMean[4];
          float lumD = dot(dD, vec3(0.2126, 0.7152, 0.0722)), lumL = dot(dL, vec3(0.2126, 0.7152, 0.0722));
          vec3 cTurf = mix(mix(vec3(0.15, 0.12, 0.06), cLawn * vec3(0.8, 0.7, 0.75), max(0.35 + 0.5 * field, kept * 0.9)), cLawn, smoothstep(0.12, 0.34, L2.a)) * mix(0.62, 1.1, smoothstep(0.1, 0.5, L2.a)) * mix(1.0, mix(0.5, 1.0, smoothstep(4.0, 26.0, dd)), gBlades); // (under real blades it is dark down there) // the brown thatch down between the blades, in their shade
          vec3 near = b.x * sC * v0 + b.y * cDry * v1 * mix(vec3(lumD), dD, 0.25) + b.z * cTurf * pow(max(lumL, 0.05), 0.75) * mix(vec3(1.0), clamp(dL / max(lumL, 0.05), 0.7, 1.35), 0.25) + br * cRock * mix(vec3(dot(dR, vec3(0.333))), dR, 0.4);
          near += b.w * v3 * mix(L3.rgb * 0.85, cLitFar, chapK); // leaf litter and mulch in their own colour
          near *= mix(1.0, 0.42 + 0.58 * sunK, 1.0 - b.z - br); // the small shadows of stones and clods, and of a crack's own lip
          col = mix(col, near, gF); gPit = max(gPit, 0.8 * (1.0 - v0) * b.x + 0.5 * (1.0 - v3) * b.w) * gF;
          vec3 nT = normalize(n0 * b.x + n1 * b.y + n2 * b.z + n3 * b.w + vec3(0, 0, 1) * br);
          vec3 T = normalize(vec3(Nw.y, -Nw.x, 0.0)), B = normalize(vec3(0.0, -Nw.z, Nw.y));
          vec3 nGround = normalize(T * nT.x + B * nT.y + Nw * nT.z);
          gNormalW = normalize(mix(Nw, normalize(nGround * (1.0 - br) + nR * br), gF));
        }
        diffuseColor.rgb = col * (1.0 - 0.5 * cut);
        { float afar = smoothstep(90.0, 620.0, dd) * (1.0 - urb) * (1.0 - wSand) * (1.0 - clamp(w.z, 0.0, 1.0)) * (1.0 - lawnZ); // the wild hills from afar: grey-brown brush, pale granite between it
          float cliff = clamp(wRock, 0.0, 1.0) * smoothstep(50.0, 240.0, dd) * (1.0 - urb); if (max(afar, cliff) > 0.0) { float gran = smoothstep(-900.0, 900.0, vWp.x + 500.0 - vWp.z * (vWp.z < 0.0 ? 0.7 : 0.2375)), lit = dot(col, vec3(0.2126, 0.7152, 0.0722)), crop = smoothstep(0.58, 0.72, gFbm2(vWp.xz * 0.055 + 90.0) * 0.6 + gNoise(vWp.xz * 0.23 + 8.0) * 0.4 + min(0.1, rise * 0.16));
            vec3 g = mix(col, lit * mix(vec3(1.14, 0.985, 0.77), vec3(1.24, 0.98, 0.6), smoothstep(400.0, 1300.0, dd)), mix(0.4, 0.74, gran)); g = mix(g, mix(vec3(0.235, 0.203, 0.178), vec3(0.098, 0.09, 0.064), smoothstep(0.4, 0.6, gFbm2(vWp.xz * 0.11 + 47.0))) * (0.85 + 0.3 * macro), clamp(wRock, 0.0, 1.0) * 0.86 * gran);
            g = mix(g, vec3(0.33, 0.302, 0.28) * (0.8 + 0.4 * macro), crop * 0.5 * gran * (1.0 - clamp(wRock, 0.0, 1.0))); diffuseColor.rgb = mix(col, g, max(afar, cliff)); } }
        { // relief where there's no texture to give it: the scrub canopy's lumps (about a metre), the thatch's tussocks, lit by the sun
          float kC = chapK * w.w, kD = w.y * smoothstep(60.0, 300.0, dd), fade = (1.0 - smoothstep(900.0, 2200.0, dd)) * gRelief;
          if ((kC + kD) * fade > 0.03) {
            float hgt = canopy * 1.2 * kC + gFbm(vWp.xz * 0.9 + 7.7) * 0.25 * kD;
            vec3 dpx = dFdx(vWp), dpy = dFdy(vWp), r1 = cross(dpy, Nw), r2 = cross(Nw, dpx); float det = dot(dpx, r1);
            vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
            gNormalW = normalize(mix(gNormalW, normalize(abs(det) * Nw - grad), clamp((kC + kD) * fade, 0.0, 1.0)));
            diffuseColor.rgb *= mix(1.0, 0.86 + 0.28 * gFbm(vWp.xz * 0.9 + 7.7), kD * fade);
          }
        }
        if (gBioDbg > 0.5) diffuseColor.rgb = gBioDbg < 1.5 ? pow(bE, vec3(2.2)) * 0.6 : vec3(wRock, (w.y + w.z) * (1.0 - wRock), w.w * (1.0 - wRock)) * 0.4;
        if (wSand > 0.01 && gF > 0.002) { // the beach up close: lumps and wind ripples in the dry sand; dark, damp, glossy sand where the waves reach
          vec2 p = vWp.xz; float wet = smoothstep(-14.0, -3.0, sdShore), e = 0.35;
          #define SANDH(q) (gFbm((q) * 0.55) * 0.5 + gFbm((q) * 2.3) * 0.12 + 0.03 * sin(dot(q, vec2(5.1, 2.3)) + 3.0 * gNoise((q) * 0.7)) * (1.0 - wet))
          float h0 = SANDH(p), hx = SANDH(p + vec2(e, 0.0)), hz = SANDH(p + vec2(0.0, e));
          gNormalW = normalize(gNormalW + vec3(h0 - hx, 0.0, h0 - hz) / e * wSand * gF * (1.0 - wet * 0.7));
          diffuseColor.rgb *= mix(1.0, 0.62, wet * wSand); gSandWet = wet * wSand;
        }
        if (gTrkWin.w > 0.5) { // tracks in the sand: darker, damper sand in the dents, the slopes of ruts and berms in the normal
          vec2 tk = trkAt(vWp.xz); diffuseColor.rgb *= 1.0 - tk.r * 0.45 + tk.g * 0.1;
          float e = gTrkWin.z / 1024.0, h0 = trkH(vWp.xz), hx = trkH(vWp.xz + vec2(e, 0.0)), hz = trkH(vWp.xz + vec2(0.0, e));
          gNormalW = normalize(gNormalW + vec3(h0 - hx, 0.0, h0 - hz) / e);
        }
      }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(gNormalW, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= 1.0 - 0.6 * gPit; reflectedLight.indirectSpecular *= 1.0 - gPit; reflectedLight.directSpecular *= 1.0 - gPit;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, gSandWet); // wet sand shines');
  };
}
