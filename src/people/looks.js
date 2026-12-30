// How a person made by tools/humans/people looks up close: skin that lets light through, hair lit along its strands, eyes with depth.
// dress(root) finds the materials by name (skin, hair, eye, cloth) and patches three.js's own standard shader, so sun, sky, shadows, lamps and fog stay the game's.
import * as THREE from 'three';
const PARS = '#include <lights_physical_pars_fragment>', SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const put = (s, a, b) => { if (!s.includes(a)) console.warn('people/looks: no ' + a); return s.replace(a, b); };
// The sun's soft shadow (src/cascades.js) reads how a surface slopes off how the shadow map's place changes from pixel to pixel, and follows that slope half a metre out. On triangles a few
// millimetres wide, kilometres from the middle of the map, those differences are mostly rounding, and a body shades itself in rows of fine lines. Here the slope is the smooth surface's own.
// A lamp throws no shadow, so one behind somebody shone through them: a gun's own flash lit the folds on the back of the arms that held it, and both ears. What stands straight behind them, as you see them, gives a tenth.
const BEHIND = 'getPointLightInfo( pointLight, geometryPosition, directLight );', chunk = () => { const C = THREE.ShaderChunk.lights_fragment_begin; if (!C.includes(BEHIND)) console.warn('people/looks: no ' + BEHIND); return C.replace(BEHIND, BEHIND + '\n\t\tdirectLight.color *= mix( 0.1, 1.0, smoothstep( -0.9, -0.3, dot( directLight.direction, geometryViewDir ) ) );'); };
const slope = f => { const C = chunk(), a = 'ax = dFdx( c0 ), ay = dFdy( c0 ), bx = dFdx( c1 ), by = dFdy( c1 )'; if (!C.includes(a)) return f.replace('#include <lights_fragment_begin>', C); // (one plain map: Low, the character editor)
  return f.replace('#include <common>', `#include <common>
#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 2 )
  uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif`).replace('#include <lights_fragment_begin>', C.replace(a, `pS = normalize( cross( nonPerturbedNormal, abs( nonPerturbedNormal.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), pT_ = cross( nonPerturbedNormal, pS ), wS = pS * mat3( viewMatrix ), wT = pT_ * mat3( viewMatrix ), ax = mat3( directionalShadowMatrix[ 0 ] ) * wS, ay = mat3( directionalShadowMatrix[ 0 ] ) * wT, bx = mat3( directionalShadowMatrix[ 1 ] ) * wS, by = mat3( directionalShadowMatrix[ 1 ] ) * wT`)); };
const TAG = (import.meta.url.split('?')[1] || ''); // (a page that loads another version of this file to compare gets that one's shaders, not the first's)
const patch = (m, key, f, v) => { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (old) old.call(m, s, r); s.fragmentShader = slope(f(s.fragmentShader)); if (v) s.vertexShader = v(s.vertexShader); }; m.customProgramCacheKey = () => 'people-' + key + TAG; m.needsUpdate = true; };

// Seen flat against the sun every surface turns into a mirror in three.js. Cloth and stubble are full of holes and don't: a leather shoulder went pale as skin, short dark hair went grey.
const DULL = (face, edge) => `material.specularColor *= ${face.toFixed(2)}; material.specularF90 = ${edge.toFixed(2)};\n    #include <lights_fragment_begin>`;
// Skin: red light travels furthest under it, so red wraps past the edge of shadow and ignores the pores, blue does neither; two shines (skin and the oil on it); ears glow with the sun behind them (the map's blue channel).
function skin(m) {
  m.envMapIntensity = 0.5;
  patch(m, 'skin', f => put(put(f, PARS, `${PARS}
    vec3 pplN; float pplThin;
    void RE_Direct_Skin(${SIG}) {
      vec3 L = directLight.direction; float nd = dot(geometryNormal, L), ng = dot(pplN, L); vec3 n = mix(vec3(ng), vec3(nd), vec3(0.35, 0.75, 0.9)), w = vec3(0.095, 0.055, 0.04), d = clamp((n + w) / (1.0 + w), 0.0, 1.0);
      reflectedLight.directDiffuse += (d + vec3(0.9, 0.16, 0.05) * pplThin * pow(saturate(dot(geometryViewDir, -normalize(L + pplN * 0.35))), 2.5) * 0.8) * directLight.color * BRDF_Lambert(material.diffuseColor);
      PhysicalMaterial oil = material; oil.roughness = max(0.26, material.roughness * 0.78); vec3 s = BRDF_GGX(L, geometryViewDir, geometryNormal, material) * 0.62 + BRDF_GGX(L, geometryViewDir, normalize(geometryNormal + pplN), oil) * 0.10;
      reflectedLight.directSpecular += saturate(nd) * directLight.color * s;
    }
    #undef RE_Direct
    #define RE_Direct RE_Direct_Skin`), '#include <lights_fragment_begin>', `material.diffuseColor = mix(vec3(dot(material.diffuseColor, vec3(0.2126, 0.7152, 0.0722))), material.diffuseColor, 0.86) * 1.34; pplN = nonPerturbedNormal; pplThin = texelRoughness.b; material.specularColor *= 0.8;
    #include <lights_fragment_begin>`));
}
// How many samples a pixel of the picture being drawn has: with several, a hair covers a share of them (alphaToCoverage); with one, a share of the pixels.
const many = r => { const gl = r.getContext(); let own = -1; return { get value() { const t = r.getRenderTarget(); return (t ? t.samples > 0 : (own < 0 ? own = gl.getParameter(gl.SAMPLES) : own) > 1) ? 1 : 0; } }; };
// Hair: a strand shines in a ring round itself, not at a point: a pale ring from its surface and a wider one tinted by its inside, shifted apart (Kajiya, Marschner). The strand's direction comes with the mesh (its tangents), smooth along a lock.
function hair(m) {
  m.envMapIntensity = 0.5; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.forceSinglePass = true;
  patch(m, 'hair', f => put(put(put(put(f, '#include <opaque_fragment>', '#undef OPAQUE\n#include <opaque_fragment>'), PARS, // (three.js would call every pixel solid here)
     `${PARS}
    uniform float pplMany; varying vec3 vStrand; vec3 pplT; float pplR;
    void RE_Direct_Hair(${SIG}) {
      vec3 L = directLight.direction, H = normalize(L + geometryViewDir), N = geometryNormal; float tl = dot(pplT, L), sh = (pplR - 0.5) * 0.22, a = dot(normalize(pplT + N * (0.07 + sh)), H), b = dot(normalize(pplT - N * (0.12 - sh)), H);
      float s1 = pow(max(0.0, 1.0 - a * a), 55.0), s2 = pow(max(0.0, 1.0 - b * b), 11.0), wrap = saturate((dot(N, L) + 0.35) / 1.35), side = sqrt(max(0.0, 1.0 - tl * tl));
      reflectedLight.directDiffuse += directLight.color * material.diffuseColor * RECIPROCAL_PI * (vMapUv.y > 0.5 ? 0.9 : 1.0) * wrap * (0.35 + 0.65 * side);
      reflectedLight.directSpecular += directLight.color * wrap * (vec3(0.018) * s1 + material.diffuseColor * 0.55 * s2) * (0.55 + 0.9 * pplR) * (vMapUv.y > 0.5 ? 0.06 : 1.0);
    }
    #undef RE_Direct
    #define RE_Direct RE_Direct_Hair`), '#include <alphatest_fragment>', `{ float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; diffuseColor.a = vMapUv.y > 0.5 ? saturate(diffuseColor.a * (vMapUv.y > 0.625 ? 0.80 : 0.95) + g * 0.24 * step(0.06, diffuseColor.a)) : saturate((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.02) + 0.5 + g * 0.2); if (diffuseColor.a < (pplMany > 0.5 ? 0.04 : 0.5 + g * 0.9)) discard; }`), '#include <lights_fragment_begin>', `{ pplT = normalize(vStrand - normal * dot(vStrand, normal) + 1e-6); pplR = fract(sin(floor(vMapUv.x * 700.0) * 12.9898) * 43758.5453); }
    material.specularColor *= vMapUv.y > 0.5 ? 0.02 : 0.35; material.specularF90 = vMapUv.y > 0.5 ? 0.0 : 0.35;
    #include <lights_fragment_begin>`), v => put(put(v, '#include <common>', `#include <common>
    attribute vec4 tangent; varying vec3 vStrand;`), '#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
    { vec4 st = vec4(tangent.xyz, 0.0);
    #ifdef USE_SKINNING
    st = skinMatrix * st;
    #endif
    vStrand = normalMatrix * st.xyz; }`)); const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); s.uniforms.pplMany = r ? many(r) : { value: 1 }; };
}
// Eyes: the iris lies behind the clear bulge in front, so its picture slides as you look from the side; the wet surface mirrors sun and sky. Vertex colour: the shade of the lids.
function eye(m) {
  m.envMapIntensity = 0.9;
  patch(m, 'eye', f => put(put(f, '#include <map_fragment>', `vec2 euv = vMapUv; float er = length(euv - 0.5) * 2.0 * 75.0, em = 1.0 - smoothstep(19.0, 24.0, er);
    { vec3 N = normalize(vNormal), q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 u0 = dFdx(vMapUv), u1 = dFdy(vMapUv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * u0.x + b * u1.x, B = a * u0.y + b * u1.y; float k = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12); vec3 V = normalize(vViewPosition); vec2 v = vec2(dot(V, T), dot(V, B)) * k; euv -= v / max(0.45, dot(V, N)) * 0.030 * em; }
    vec4 sampledDiffuseColor = texture2D(map, euv); diffuseColor *= sampledDiffuseColor; diffuseColor.rgb *= mix(1.0, 1.25, em);`), '#include <lights_fragment_end>', `#include <lights_fragment_end>
    reflectedLight.indirectSpecular *= vColor.r * vColor.r; reflectedLight.directSpecular *= smoothstep(0.15, 0.7, vColor.r);`));
}
// Hair too short for strips (a shaved neck, a beard, the first millimetres of all the rest): ten thin shells over the skin, each with a dot for every hair that reaches it.
// Where the hairs lead and how densely they stand comes with the skin's points (_fuzz, made by tools/humans/people/cards.py), their colour with its material.
const SHELLS = 10;
export function fuzz(skin) {
  const s = skin.geometry, A = s.attributes._fuzz, M = skin.material, H = M.userData.hair; if (!A || !H) return null;
  const g = new THREE.InstancedBufferGeometry(), I = s.index.array, P = s.attributes.position, U = s.attributes.uv, keep = []; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.morphAttributes = s.morphAttributes; g.morphTargetsRelative = s.morphTargetsRelative;
  let area = 0, flat = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), wide = M.map.image.width, high = M.map.image.height; // how large a dot of the skin's picture is: the hairs stand 0.45 mm apart whatever its size
  for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i], I[i + 1], I[i + 2]]; if (A.getW(x) + A.getW(y) + A.getW(z) < 0.05) continue; keep.push(x, y, z); a.fromBufferAttribute(P, x); b.fromBufferAttribute(P, y).sub(a); c.fromBufferAttribute(P, z).sub(a); area += b.cross(c).length(); flat += Math.abs((U.getX(y) - U.getX(x)) * (U.getY(z) - U.getY(x)) - (U.getX(z) - U.getX(x)) * (U.getY(y) - U.getY(x))); }
  if (!keep.length || !flat) return null; g.setIndex(keep); g.instanceCount = SHELLS; g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SHELLS }, (_, i) => (i + 0.6) / SHELLS), 1)); const n = Math.sqrt(area / (flat * wide * high)) / 0.00045;
  const m = new THREE.MeshStandardMaterial({ name: 'fuzz', map: M.map, roughness: 0.6, metalness: 0, envMapIntensity: 0.3, transparent: true, depthWrite: true }), u = { f_col: { value: new THREE.Vector3(...H) }, f_grey: { value: M.userData.grey || 0 }, f_n: { value: new THREE.Vector2(wide * n, high * n) } };
  patch(m, 'fuzz', f => put(put(put(f, '#include <common>', '#include <common>\nuniform vec3 f_col; uniform vec2 f_n; uniform float f_grey; varying float vShell, vDen;'), '#include <map_fragment>', `{ vec2 q = vMapUv * f_n, c = floor(q); vec3 r = fract(sin(vec3(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.13)), dot(c, vec2(73.16, 52.24)))) * 43758.5453); float d = length(q - c - 0.5 - (r.xy - 0.5) * 0.5), px = fwidth(q.x) + fwidth(q.y), far = smoothstep(0.7, 1.8, px);
      float hair = (1.0 - smoothstep(0.26, 0.42, d + 0.16 * vShell)) * step(vShell, 0.55 + 0.45 * r.z) * step(fract(r.x * 7.31 + r.y), vDen * 1.1); diffuseColor.a = mix(hair, 0.42 * clamp(vDen, 0.0, 1.0) * (1.0 - 0.7 * vShell), far); if (diffuseColor.a < 0.05) discard; diffuseColor.rgb = mix(f_col, vec3(0.34, 0.33, 0.315), step(r.y, f_grey)) * (0.3 + 0.7 * vShell); }`), '#include <lights_fragment_begin>', DULL(0.3, 0.12)),
    v => put(put(v, '#include <common>', '#include <common>\nattribute vec4 _fuzz; attribute float shell; varying float vShell, vDen;'), '#include <begin_vertex>', `#include <begin_vertex>
      { float l = length(_fuzz.xyz) * ${(0.0127).toFixed(4)}; vShell = shell; vDen = _fuzz.w; transformed += normalize(normal * 0.8 + _fuzz.xyz / max(length(_fuzz.xyz), 1e-4) * (0.35 + 0.5 * shell)) * l * shell; }`));
  const old = m.onBeforeCompile; m.onBeforeCompile = (x, r) => { old(x, r); Object.assign(x.uniforms, u); }; const o = new THREE.SkinnedMesh(g, m); o.name = 'fuzz'; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; return o;
}
const HOW = { skin, hair, eye, cloth: m => { m.envMapIntensity = 0.5; patch(m, 'cloth', f => put(f, '#include <lights_fragment_begin>', DULL(0.6, 0.3))); } };
export function dress(root) { const done = new Set(), short = []; root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const n = (m.name || '').split('.')[0]; if (!done.has(m) && HOW[n]) { done.add(m); HOW[n](m); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8; } } if (o.name === 'eyes') o.castShadow = false; if (o.isSkinnedMesh && o.geometry.attributes._fuzz) short.push(o); }); for (const o of short) { const f = fuzz(o); if (f) { o.parent.add(f); f.bind(o.skeleton, o.bindMatrix); } } return done.size; }
