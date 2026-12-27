// The light inside the indoor range (src/guns/range.js) for everything in it that isn't the room itself: targets, brass, lead on the trap, signs, whatever is an ordinary three.js material.
// Such a material is lit by the sun and mirrors the open sky wherever it stands, so in a closed room white paper glared and brass on the floor was white. Here the sun and the sky are taken away,
// and what lights it are the room's own rows of lamps: across the stands, behind each baffle, over the trap. Metal shows them as soft streaks. A muzzle's flash still lights it.
//   const L = indoorLight(THREE, { matrix, rows: [[z, y, strength]...], size: [half width, height, depth] })     matrix: the room in the world, its floor at 0, z down range
//   L.patch(material, on)     changes the material and gives it back; on: a uniform { value: 0..1 } if it is only indoors at times (the cases you fire)
const GLSL = n => /* glsl */`
uniform mat4 rlM; uniform vec3 rlRow[${n}]; uniform vec3 rlSize; uniform float rlOn;
#define getDirectionalLightInfo( l, d ) getDirectionalLightInfo( l, d ); d.color *= 1.0 - rlOn
const vec3 rlLamp = vec3(1.0, 0.96, 0.88);
vec3 rlLit(vec3 p, vec3 n) { float e = 0.0; for (int i = 0; i < ${n}; i++) { vec2 d = vec2(rlRow[i].y - p.y, rlRow[i].x - p.z); float q = max(length(d), 0.35), c = max((n.y * d.x + n.z * d.y) / q * 0.9 + 0.1, 0.0); e += rlRow[i].z * c * max(d.x / q, 0.0) / q; } return rlLamp * (e + 0.05 + 0.05 * n.y); }
// what it mirrors: a dark floor, grey walls, a dark roof, and on it the lamps, each row one long soft streak
vec3 rlSee(vec3 p, vec3 v, float r) { vec3 c = mix(vec3(0.035, 0.034, 0.032), vec3(0.075, 0.07, 0.062), smoothstep(-0.35 - r, 0.35 + r, v.y)); float side = abs(v.x) * (1.0 - abs(v.y)); c = mix(c, vec3(0.13, 0.128, 0.12), side * side * smoothstep(rlSize.x * 2.5, 0.0, rlSize.x - abs(p.x)));
  for (int i = 0; i < ${n}; i++) { float h = rlRow[i].y - p.y; if (h * v.y <= 0.0) continue; float t = h / v.y, s = 0.045 + t * r * r * 1.5, z = abs(p.z + v.z * t - rlRow[i].x), x = abs(p.x + v.x * t); c += rlLamp * rlRow[i].z * 2.6 * (0.045 / s) * (1.0 - smoothstep(0.045, 0.045 + 2.0 * s, z)) * (1.0 - smoothstep(rlSize.x, rlSize.x + s * 2.0, x)) * smoothstep(0.02, 0.2, abs(v.y)); } return c; }
`;
const USE = /* glsl */`#include <lights_fragment_maps>
if (rlOn > 0.0) { vec3 wp = (rlM * vec4(cameraPosition + transpose(mat3(viewMatrix)) * -vViewPosition, 1.0)).xyz; mat3 rm = mat3(rlM); vec3 rn = rm * inverseTransformDirection(normal, viewMatrix);
#if defined( RE_IndirectDiffuse )
  irradiance = mix(irradiance, PI * rlLit(wp, rn), rlOn); iblIrradiance *= 1.0 - rlOn;
#endif
#if defined( RE_IndirectSpecular )
  radiance = mix(radiance, rlSee(wp, rm * inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix), material.roughness), rlOn);
#endif
}`;
export function indoorLight(THREE, { matrix, rows, size }) {
  const n = rows.length, U = { rlM: { value: matrix.clone().invert() }, rlRow: { value: rows.map(r => new THREE.Vector3(...r)) }, rlSize: { value: new THREE.Vector3(...size) } }, one = { value: 1 }, done = new WeakSet();
  return { U, patch(m, on = one) {
    if (!m || !m.isMeshStandardMaterial || done.has(m)) return m; done.add(m); const was = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { was.call(this, s, r); Object.assign(s.uniforms, U, { rlOn: on }); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + GLSL(n)).replace('#include <lights_fragment_maps>', USE).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = clamp(reflectedLight.directSpecular, 0.0, 6.0); reflectedLight.indirectSpecular = clamp(reflectedLight.indirectSpecular, 0.0, 6.0);'); }; // one pixel on a sliver of an edge could throw back a thousand lamps, and the glow made a ball of it
    m.customProgramCacheKey = () => key + 'range-light-2/' + n; m.needsUpdate = true; return m; } };
}
