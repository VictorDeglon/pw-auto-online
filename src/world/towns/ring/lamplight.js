// Lamplight that lights. The eight nearest of the ring's lamps (lamps.js) are real light on everything the kit builds: through the material's own reflection, so stucco shows its trowel marks and tile its
// joints, and as bright whatever the moon does. Lamps farther off, and light on the game's own ground, are painted on (washMaterial): added to what is there, so where two meet they make a sum.
// (Painted light used to multiply what was drawn. Under an arcade on a night without a moon that is next to nothing, and five times nothing is dark.)
//   lit(m) -> m         a kit material that takes the lamps' light, once
//   lampSet(Q)          a place's lamps: Q = { group, x, z, sets } as lamps.js keeps them; forgotten once its group is taken down
//   shine(you, night)   once in a while: who are the nearest
//   washMaterial(THREE, night)     attributes: color = [how far off the lamp is, k, warm + 2 when it lies on ground no lamp here can light], uv = metres from the point under it
const N = 8, REACH = 34, SETS = new Set(), P = new Float32Array(N * 4), C = new Float32Array(N * 4);
export const LIGHT_U = { uLnP: { value: P }, uLnC: { value: C }, uLnY: { value: [0, 0, 0, 0] } }; // place and strength; colour and whether it only shines down; you, and how far the real light goes (0: none burns)
const WARM = [1, 0.66, 0.33], SOFT = [1, 0.78, 0.52], COOL = [0.88, 0.95, 1];
// each kind's light: how bright (candela, near enough), its colour, where the bulb is from the point it hangs by [up, out], and whether a shade keeps it from the wall over it
const KIND = { spanish: [6.5, WARM, -0.06, 0.17, 1], coach: [6.5, WARM, -0.04, 0.13, 1], hung: [8, WARM, 0.15, 0, 1], jelly: [6, SOFT, -0.02, 0.14, 1], barn: [10, SOFT, -0.05, 0.27, 1], sign: [7, SOFT, 0.1, 0.32, 1], updown: [6, SOFT, 0, 0.1, 0], can: [7, SOFT, -0.05, 0, 1], pack: [20, COOL, -0.03, 0.16, 1], bed: [3.6, SOFT, 0.24, 0, 0] };
const GLSL = /* glsl */`
uniform vec4 uLnP[${N}], uLnC[${N}], uLnY;
`, SUM = /* glsl */`
#if defined( RE_Direct )
if (uLnY.w > 0.0) { vec3 lnW = cameraPosition - vViewPosition * mat3(viewMatrix); IncidentLight lnL; lnL.visible = true;
  for (int i = 0; i < ${N}; i++) { vec4 p = uLnP[i]; if (p.w <= 0.0) continue; vec3 d = p.xyz - lnW; float q = dot(d, d); if (q > 144.0) continue; float f = 1.0 - q / 144.0;
    lnL.direction = normalize((viewMatrix * vec4(d, 0.0)).xyz); lnL.color = uLnC[i].rgb * (p.w * f * f / (q + 0.6) * mix(1.0, smoothstep(-1.3, -0.2, d.y), uLnC[i].a));
    RE_Direct( lnL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
#endif
#include <lights_fragment_maps>`; // (before this line, which nobody replaces: walls and floors put their own sun in place of lights_fragment_begin)
export function lit(m) {
  if (!m.isMeshStandardMaterial || m.userData.lampLit) return m; m.userData.lampLit = 1; const f = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => f.toString(); /* (three's own answer would be the function below: one and the same for all) */
  m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); Object.assign(sh.uniforms, LIGHT_U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GLSL).replace('#include <lights_fragment_maps>', SUM); };
  m.customProgramCacheKey = () => key.call(m) + '-lamplit'; return m;
}
export const lampSet = Q => SETS.add(Q);
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let last = -1e9; const near = [];
export function shine(you, night, now = performance.now()) {
  if (now - last < 90) return; last = now; const on = ss(0.12, 0.5, night), Y = LIGHT_U.uLnY.value; near.length = 0; Y[3] = 0; if (on <= 0) return;
  const y = you.y ?? 0; for (const Q of SETS) { if (!Q.group.parent) { SETS.delete(Q); continue; } if (!Q.group.visible) continue; for (const s of Q.sets.values()) { const K = KIND[s.kind]; if (!K || s.out) continue; for (const q of s.at) { const off = K[3] ? Math.max(0.42, K[3]) * s.k : 0 /* a lantern is as wide as its glass, and the wall opposite throws some back: from the bulb itself the wall it hangs on would only be grazed */, a = q.x + Q.x + q.nx * off, b = q.y + K[2] * s.k, c = q.z + Q.z + q.nz * off, d = Math.hypot(a - you.x, (b - y) * 1.4, c - you.z); if (d < REACH) near.push([d, a, b, c, K, s.k]); } } }
  near.sort((a, b) => a[0] - b[0]); const far = near.length > N ? near[N][0] : REACH;
  for (let i = 0; i < N; i++) { const q = near[i], o = i * 4; if (!q) { P[o + 3] = 0; continue; } const [d, a, b, c, K, k] = q; P[o] = a; P[o + 1] = b; P[o + 2] = c; P[o + 3] = K[0] * k * on * (1 - ss(far * 0.7, far, d)); C[o] = K[1][0]; C[o + 1] = K[1][1]; C[o + 2] = K[1][2]; C[o + 3] = K[4]; } // (the last of them fade as the next comes nearer: none goes out with a snap)
  Y[0] = you.x; Y[1] = y; Y[2] = you.z; Y[3] = near.length ? far : 0;
}
export function washMaterial(THREE, night) {
  const w = new THREE.ShaderMaterial({ name: 'ring:wash', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uN: night, uLnY: LIGHT_U.uLnY },
    vertexShader: 'attribute vec3 color; varying vec3 vK, vP; varying vec2 vL; void main() { vK = color; vL = uv; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uN; uniform vec4 uLnY; varying vec3 vK, vP; varying vec2 vL; void main() { float h = vK.r, d2 = dot(vL, vL) / (h * h), l = pow(1.0 + d2, -1.5) * smoothstep(11.0, 6.0, d2), land = step(1.5, vK.b), far = uLnY.w > 0.0 ? smoothstep(uLnY.w * 0.65, uLnY.w, distance(vP, uLnY.xyz)) : 1.0;
      vec3 c = mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.68, 0.34), clamp(vK.b - 2.0 * land, 0.0, 1.0)); /* 0.34 of it comes back, warm: plaster and paving */ gl_FragColor = vec4(c * vec3(0.36, 0.33, 0.29) * 0.3183 * 3.2 * pow(max(vK.g, 1e-4), 0.42) * l * mix(mix(0.25, 1.0, far), 1.0, land) * smoothstep(0.12, 0.5, uN), 0.0); }` });
  w.userData = { tile: 1 }; return w;
}
