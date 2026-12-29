// What time leaves on every surface: grain, hairline scratches, brushed lines, dust that lies on what faces up, runs of rain
// down what stands, finger marks, dried drops, edges rubbed through to what's underneath; and the wet when it rains.
// All of it comes from photographed surfaces (assets/pbr/patina_a.jpg and _b.jpg, packed by tools/textures/patina.py), laid on in
// metres in the object's own space, so it needs no uv and stays put on something that moves. It works on the material's
// colour, roughness, metalness and normal before any light is counted, so sun, sky, lamps and reflections all meet it.
// It patches three's own shader chunks: every MeshStandardMaterial and MeshPhysicalMaterial has it, nobody asks for it.
//   const PATINA = createPatina(THREE, { url, reach: 26, aniso })      once, before anything compiles
//   PATINA.wet.value = 0..1        rain on everything outdoors
// A material that builds its shape in the vertex shader sets vPat (metres, y up) itself after <clipping_planes_vertex>, under #ifdef PATINA.
// Which wear a material gets goes by what it is (styleOf); material.userData.patina says otherwise: false for none, or
// { style: 'paint', dust: 2, indoor: true, ... } to start from a style and change it.
// Off by itself: materials with a shader of their own (they see to their own detail), leaves (alphaTest) and skin (skinned).
export const STYLES = {
  // scratches, dust, grain, brushed lines, marks, runs, edge wear, tile (1: scratches repeat every 0.55 m)
  chrome: { hair: 0.35, dust: 0.35, grain: 0.1, lines: 0, marks: 0.9, runs: 0.2, edge: 0, tile: 1 },
  steel: { hair: 0.5, dust: 0.5, grain: 0.3, lines: 0.9, marks: 0.6, runs: 0.35, edge: 0, tile: 1 },
  galv: { hair: 0.5, dust: 0.7, grain: 0.9, lines: 0.15, marks: 0.3, runs: 0.7, edge: 0, tile: 1.3 },
  metalpaint: { hair: 0.7, dust: 0.8, grain: 0.35, lines: 0, marks: 0.45, runs: 0.7, edge: 1, tile: 1.1 },
  carpaint: { hair: 0.4, dust: 0.55, grain: 0, lines: 0, marks: 0.8, runs: 0.25, edge: 0, tile: 1 },
  plastic: { hair: 0.6, dust: 0.7, grain: 0.35, lines: 0, marks: 0.7, runs: 0.3, edge: 0.35, tile: 1 },
  paint: { hair: 0.4, dust: 0.8, grain: 0.6, lines: 0, marks: 0.35, runs: 0.6, edge: 0.6, tile: 1.4 },
  rough: { hair: 0.15, dust: 1, grain: 1, lines: 0, marks: 0.1, runs: 0.7, edge: 0.3, tile: 1.6 },
  none: { hair: 0, dust: 0, grain: 0, lines: 0, marks: 0, runs: 0, edge: 0, tile: 1 }, // has its own wear, but the rain falls on it too
  glass: { hair: 0.12, dust: 0.45, grain: 0, lines: 0, marks: 1, runs: 0.5, edge: 0, tile: 1 },
};
export function styleOf(m) {
  if (m.transparent && m.opacity < 0.95 || m.transmission > 0) return 'glass';
  if (m.clearcoat > 0.3) return 'carpaint';
  const r = m.roughness, k = m.metalness;
  if (k > 0.62 && !m.vertexColors) return r < 0.24 ? 'chrome' : r < 0.46 ? 'steel' : 'galv';
  if (k > 0.18) return 'metalpaint';
  return r < 0.42 ? 'plastic' : r < 0.78 ? 'paint' : 'rough';
}
const PARS_V = /* glsl */`
#ifdef STANDARD
#define PATINA
varying vec3 vPat;
#endif
`;
const MAIN_V = /* glsl */`
#ifdef STANDARD
{ vec3 pS = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  #ifdef USE_INSTANCING
  pS *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
  vPat = position * pS; }
#endif
`;
const PARS_F = /* glsl */`
#ifdef STANDARD
varying vec3 vPat;
uniform sampler2D uPatA, uPatB; uniform vec4 uPat1, uPat2, uPatG; // uPat1: hair, dust, grain, lines; uPat2: marks, runs, edge, tile; uPatG: wet, reach, material's share of the wet, -
vec4 patCoat = vec4(0.0); // for a clear coat: how dull, how much of it is covered, slope kept
vec3 patBump(vec3 eye, vec3 N, float h, float fd) { vec3 sx = dFdx(eye), sy = dFdy(eye), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1) * fd; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); float gl = length(g), dl = max(abs(det), 1e-20); g *= min(1.0, 0.7 * dl / max(gl, 1e-20)); return normalize(dl * N - g); } // (never steeper than 35 degrees: two pixels apart, a drop's rim would turn the surface over)
#endif
`;
const MAIN_F = /* glsl */`
#ifdef STANDARD
if (uPat2.w > 0.0) {
  vec3 pdx = dFdx(vPat), pdy = dFdy(vPat), pdn = abs(cross(pdx, pdy)), pnx = dFdx(normal), pny = dFdy(normal);
  float pDist = length(vViewPosition), pF = 1.0 - smoothstep(uPatG.y * 0.45, uPatG.y, pDist), pMip = 1.0 - smoothstep(uPatG.y * 0.12, uPatG.y * 0.4, pDist);
  float pUp = (vec4(normal, 0.0) * viewMatrix).y, pWet = uPatG.x * uPatG.z;
  if (pF > 0.0 || pWet > 0.0) {
    // the side of the box it faces: x along, y up on what stands, so runs run down
    vec2 q, qx, qy; if (pdn.y > pdn.x && pdn.y > pdn.z) { q = vPat.xz; qx = pdx.xz; qy = pdy.xz; } else if (pdn.x > pdn.z) { q = vPat.zy; qx = pdx.zy; qy = pdy.zy; } else { q = vPat.xy; qx = pdx.xy; qy = pdy.xy; }
    float tA = 1.0 / (0.55 * uPat2.w), tB = 1.0 / (1.37 * uPat2.w), tC = 1.0 / 5.3;
    vec3 a = textureGrad(uPatA, q * tA, qx * tA, qy * tA).rgb, b = textureGrad(uPatB, q * tB + 0.37, qx * tB, qy * tB).rgb, c = textureGrad(uPatB, q.yx * tC + 0.11, qx.yx * tC, qy.yx * tC).rgb;
    float where = smoothstep(0.12, 0.5, c.r), stands = 1.0 - smoothstep(0.35, 0.75, abs(pUp)), lies = smoothstep(0.25, 0.85, pUp);
    float hair = a.g * uPat1.x * (0.25 + 1.1 * where) * pF, lines = a.r * uPat1.w * pF, grain = (a.b - 0.5) * uPat1.z * pF, marks = b.b * uPat2.x * (0.35 + 0.8 * where) * pF;
    float dust = uPat1.y * pF * (b.r * (0.10 + 0.72 * lies) * (0.45 + 0.9 * where) + 0.10 * lies), run = b.g * uPat2.y * stands * (0.3 + 0.9 * c.g) * pF;
    // an edge is where the surface turns fast: that's what hands, bags and bumpers rub
    float turn = (length(pnx) + length(pny)) / max(length(pdx) + length(pdy), 1e-5), edge = smoothstep(45.0, 160.0, turn) * uPat2.z * pMip;
    float chip = smoothstep(0.58, 0.68, edge * 0.62 + 0.5 * a.g + 0.45 * b.r * edge + 0.3 * grain) * step(0.05, edge);
    float metal = smoothstep(0.15, 0.3, metalnessFactor), lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    #ifdef USE_MAP
    float own = 0.6; // it brings a picture of itself
    #else
    float own = 1.0;
    #endif
    diffuseColor.rgb *= 1.0 + own * grain * (0.34 - 0.18 * metal); roughnessFactor += grain * 0.22;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16 + 0.75 * lum), hair * 0.42 * own * (1.0 - metal * 0.6)); // a scratch in paint or plastic is paler and dull
    roughnessFactor += hair * 0.3 + lines * 0.16 + marks * 0.22 * (1.0 - smoothstep(0.5, 0.8, roughnessFactor));
    diffuseColor.rgb *= 1.0 - lines * 0.12 - marks * 0.05;
    diffuseColor.rgb = mix(diffuseColor.rgb, metal > 0.5 ? mix(vec3(0.42, 0.42, 0.43), vec3(0.20, 0.10, 0.05), smoothstep(0.35, 0.75, b.g)) : vec3(0.30, 0.26, 0.21) * 0.6 + 0.5 * lum, chip * 0.85); // through to steel gone rusty in places, or to the body of the thing
    roughnessFactor = mix(roughnessFactor, 0.55, chip * 0.7);
    diffuseColor.rgb *= 1.0 - run * vec3(0.20, 0.23, 0.27); roughnessFactor += run * 0.14 * (1.0 - roughnessFactor);
    dust = min(dust, 0.85) * (1.0 - 0.9 * pWet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.265, 0.22), dust * 0.62); roughnessFactor = mix(roughnessFactor, 0.93, dust); metalnessFactor *= 1.0 - 0.8 * dust;
    #ifndef OPAQUE
    if (diffuseColor.a < 0.97) diffuseColor.a = min(1.0, diffuseColor.a + dust * 0.35 + run * 0.06 + marks * 0.05);
    #endif
    float bump = (grain * 0.0011 - hair * 0.0006 - lines * 0.00022 + dust * 0.0004 - chip * 0.0007) * pMip;
    // rain: a film on what faces up, beads and runs on what stands; bare rough stuff soaks it up and goes darker
    if (pWet > 0.0) { float soak = smoothstep(0.45, 0.9, roughnessFactor) * (1.0 - metal), film = pWet * (0.35 + 0.65 * smoothstep(-0.2, 0.7, pUp)), bead = smoothstep(0.70, 0.92, b.b) * (1.0 - lies) * (1.0 - soak) * pWet * pF;
      diffuseColor.rgb *= 1.0 - 0.42 * soak * film; roughnessFactor = mix(roughnessFactor, mix(0.07, 0.24, soak) + 0.12 * (1.0 - lies), film * (0.9 - 0.25 * soak)); bump += bead * 0.0005 * pMip; roughnessFactor = mix(roughnessFactor, 0.05, bead); dust *= 1.0 - pWet; }
    roughnessFactor = clamp(roughnessFactor, 0.03, 1.0); diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.0));
    normal = patBump(-vViewPosition, normal, bump, faceDirection); patCoat = vec4(hair * 0.10 + marks * 0.16 + run * 0.06 + dust * 0.5, dust * 0.9, 1.0, 0.0);
  }
}
#endif
`;
const COAT_N = /* glsl */`
#if defined(STANDARD) && defined(USE_CLEARCOAT)
if (patCoat.z > 0.5) clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.6)); // the lacquer has the swirls in it
#endif
`;
const COAT = /* glsl */`
#if defined(STANDARD) && defined(USE_CLEARCOAT)
material.clearcoat *= 1.0 - 0.8 * patCoat.y; material.clearcoatRoughness = min(1.0, material.clearcoatRoughness + patCoat.x);
#endif
`;
export function createPatina(THREE, { url = './assets/pbr/', reach = 26, aniso = 4, load = true } = {}) {
  const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const A = { value: blank(0, 0, 128) }, B = { value: blank(0, 0, 0) }, wet = { value: 0 };
  const ready = !load ? null : Promise.all([['patina_a.jpg', A], ['patina_b.jpg', B]].map(([n, u]) => new THREE.TextureLoader().loadAsync(url + n).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.name = n; u.value.dispose(); u.value = t; }, e => console.warn('[patina]', n, e && e.message))));
  const C = THREE.ShaderChunk, put = (k, s) => { C[k] = C[k] + s; };
  put('clipping_planes_pars_vertex', PARS_V); put('clipping_planes_vertex', MAIN_V); put('clipping_planes_pars_fragment', PARS_F); put('normal_fragment_maps', MAIN_F);
  put('clearcoat_normal_fragment_begin', COAT_N); put('lights_physical_fragment', COAT);
  // (all four written out: a bare Vector4 has w 1, which here is brushed lines at full strength, and every face and lens wore them)
  const none = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)], own = m => {
    const u = m.userData.patina; if (u === false) return none;
    if (!u && (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || m.alphaTest > 0)) return none;
    const s = Object.assign({}, STYLES[u && u.style || styleOf(m)], u || null); return [new THREE.Vector4(s.hair, s.dust, s.grain, s.lines), new THREE.Vector4(s.marks, s.runs, s.edge, s.tile)];
  };
  const base = THREE.Material.prototype.onBuild, G = new THREE.Vector4(0, reach, 1, 0), GI = new THREE.Vector4(0, reach, 0, 0); // GI: indoors, never wet
  THREE.Material.prototype.onBuild = function (object, parameters, r) {
    if (this.isMeshStandardMaterial && parameters.uniforms) {
      const [p1, p2] = object && object.isSkinnedMesh && !this.userData.patina ? none : own(this), u = parameters.uniforms;
      u.uPatA = A; u.uPatB = B; u.uPat1 = { value: p1 }; u.uPat2 = { value: p2 }; u.uPatG = { value: this.userData.patina && this.userData.patina.indoor ? GI : G };
    }
    return base.call(this, object, parameters, r);
  };
  return { ready, A, B, wet: { get value() { return wet.value; }, set value(k) { wet.value = G.x = Math.max(0, Math.min(1, k)); } }, get reach() { return G.y; }, set reach(d) { G.y = GI.y = d; } };
}
