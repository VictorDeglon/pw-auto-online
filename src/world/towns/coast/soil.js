// Bare soil on the coast's banks: loose, stony, grey-brown, with real relief. Two of Poway's own scans (assets/pbr: 'litter', a stony crumb, and 'dirt', the finer soil between) are mixed by their heights, clods are heaped on them, and the shader looks down into it along the eye's
// line, so near you a stone hides what lies behind it and throws its shadow toward the light's far side; it settles into the plain picture between 9 and 16 m. No cracks: that is dried mud, and this is a sandy hillside.
// What lies on it as things (grit, clods, twigs, dry leaves, weeds) is strew.js soilLayer.
//   soilMaterial(THREE, { tex, FRAG, NOISE, LIT, LAMPS })     from kit.js; the mesh's uv: metres / 2.6
const DEEP = 0.05; // metres from the lowest hollow to the top of a clod
export function soilMaterial(THREE, { tex, FRAG, NOISE, LIT, LAMPS }) {
  const T = Object.fromEntries(['litter', 'dirt'].flatMap(n => [['c', true], ['n', false], ['arm', false]].map(([k, s]) => ['t_' + n + '_' + k, { value: tex(`assets/pbr/${n}_${k}`, s) }])));
  return FRAG(new THREE.MeshStandardMaterial({ name: 'coast:soil', color: 0xffffff, roughness: 0.97 }), sh => { Object.assign(sh.uniforms, T);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGu; varying vec3 vWP, vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGu = uv; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vGN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vGu; varying vec3 vWP, vGN; uniform sampler2D t_litter_c, t_litter_n, t_litter_arm, t_dirt_c, t_dirt_n, t_dirt_arm; uniform vec4 uLP[${LAMPS}]; uniform float uKN; vec3 kGrad = vec3(0.0); float kHole = 1.0, kShade = 1.0;
${NOISE}
const mat2 sTurn = mat2(0.86, 0.51, -0.51, 0.86);
// p in metres. where the stony crumb lies; a clod's height; the whole relief, 0 .. 1
float sStony(vec2 p) { return smoothstep(0.3, 0.72, kN(p * 0.83) * 0.55 + kN(p * 2.9 + 7.0) * 0.45); }
float sClod(vec2 p) { float a = kN(p * 7.3), b = kN(p * 19.0 + 3.0); a = 1.0 - abs(2.0 * a - 1.0); return a * a * 0.62 + b * 0.38; }
float sRelief(vec2 p, vec4 g, float m) { float a = clamp((textureGrad(t_litter_arm, p / 1.8, g.xy / 1.8, g.zw / 1.8).r - 0.7) * 3.6, 0.0, 1.0), b = clamp((textureGrad(t_dirt_arm, sTurn * p / 2.3, sTurn * g.xy / 2.3, sTurn * g.zw / 2.3).r - 0.78) * 5.5, 0.0, 1.0); return clamp(mix(b * 0.3 + 0.12, a * 0.62 + 0.06, m) + sClod(p) * mix(0.42, 0.3, m), 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `vec2 kP = vGu * 2.6; vec3 kNw = normalize(vGN); float kD = length(cameraPosition - vWP), kFade = 1.0 - smoothstep(9.0, 16.0, kD), kM = sStony(kP); vec4 kG = vec4(dFdx(kP), dFdy(kP)); float kH = 0.5;
{ vec3 V = (cameraPosition - vWP) / kD, p1 = dFdx(vWP), p2 = dFdy(vWP), q2 = cross(p2, kNw), q1 = cross(kNw, p1), T = q2 * kG.x + q1 * kG.z, B = q2 * kG.y + q1 * kG.w; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14)); T *= im; B *= im; vec3 kSunW = vec3(0.0, 1.0, 0.0);
#if NUM_DIR_LIGHTS > 0
kSunW = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
#endif
  if (kFade > 0.0) { vec3 v = vec3(dot(V, T), dot(V, B), max(dot(V, kNw), 0.2)); float n = floor(mix(13.0, 6.0, v.z)), cur = 0.0, h = 1.0 - sRelief(kP, kG, kM), h0 = h, c0 = 0.0; vec2 st = v.xy / v.z * ${DEEP.toFixed(3)} * kFade / n;
    for (int i = 0; i < 13; i++) { if (cur >= h || float(i) >= n) break; h0 = h; c0 = cur; kP -= st; cur += 1.0 / n; h = 1.0 - sRelief(kP, kG, kM); } { float a = h - cur, b = h0 - c0; kP += st * clamp(a / min(a - b, -1e-4), 0.0, 1.0); } kM = sStony(kP); }
  kH = sRelief(kP, kG, kM); if (kFade > 0.0) { vec3 s = vec3(dot(kSunW, T), dot(kSunW, B), dot(kSunW, kNw)); if (s.z > 0.05) { vec2 sd = s.xy / max(s.z, 0.24) * ${DEEP.toFixed(3)}; float sh = 0.0; for (int i = 1; i <= 4; i++) { float t = float(i) * 0.25 * (1.0 - kH); sh = max(sh, sRelief(kP + sd * t, kG, kM) - kH - t); } kShade = 1.0 - 0.6 * kFade * smoothstep(0.02, 0.2, sh); }
    float e = max(0.004, 0.7 * (abs(kG.x) + abs(kG.z))), c = sClod(kP); vec2 g = vec2(sClod(kP + vec2(e, 0.0)) - c, sClod(kP + vec2(0.0, e)) - c) / e * ${(DEEP * 0.36).toFixed(4)}; g = clamp(g, -1.1, 1.1) * kFade; kGrad = -(T * g.x + B * g.y); }
  vec3 nl = texture2D(t_litter_n, kP / 1.8).xyz * 2.0 - 1.0, nd = texture2D(t_dirt_n, sTurn * kP / 2.3).xyz * 2.0 - 1.0; nd.xy = nd.xy * sTurn; vec2 n2 = mix(nd.xy, nl.xy * 1.5, kM); kGrad += T * n2.x + B * n2.y; }
vec3 kC = mix(texture2D(t_dirt_c, sTurn * kP / 2.3).rgb * vec3(1.18, 1.3, 1.5), texture2D(t_litter_c, kP / 1.8).rgb * vec3(1.06, 1.13, 1.25), kM); kHole = mix(1.0, 0.4 + 0.6 * smoothstep(0.08, 0.5, kH), 0.35 + 0.65 * kFade);
kC *= 0.8 + 0.34 * kN(kP * 0.41 + 3.0) + 0.16 * smoothstep(0.45, 0.8, kH); kC = mix(kC, kC * vec3(0.78, 0.74, 0.62), 0.6 * smoothstep(0.55, 0.8, kN(kP * 1.3 + 9.0))); // darker where leaves have rotted into it
diffuseColor.rgb = kC * mix(0.72, 1.0, kHole);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * kGrad);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= kHole; reflectedLight.directDiffuse *= kShade * mix(1.0, kHole, 0.4);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + LIT); }, 'soil2'); }
