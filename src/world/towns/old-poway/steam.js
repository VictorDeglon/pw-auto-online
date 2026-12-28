// Steam and smoke, puff by puff: each is thrown out once and then finds its own way in the shader (it slows in the air, is carried off by the wind, swells, thins out), so a hundred cost nothing but a few numbers when
// they leave the pipe. Each is a ball of vapour with torn edges, lit by the sun from the side it stands on, bright at its rim when you look toward the sun.
//   const S = createSteam(THREE, group)   S.puff(x, y, z, vx, vy, vz, { life, from, to, dark, k, rise })  metres in the group, metres a second; dark: 0 white steam, 1 oil smoke; k: how thick; S.tick(dt)
const N = 260;
export function createSteam(THREE, group) {
  const g = new THREE.InstancedBufferGeometry(), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const A = at('aP', 4), V = at('aV', 4), S = at('aS', 4), T = at('aT', 2); for (let i = 0; i < N; i++) A.setW(i, -1e4);
  const m = new THREE.ShaderMaterial({ name: 'op:steam', transparent: true, depthWrite: false, lights: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uT: { value: 0 }, uWind: { value: new THREE.Vector3(0.5, 0, 0.22) } }]),
    vertexShader: `uniform float uT; uniform vec3 uWind; attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec2 aT; varying vec2 vQ, vU; varying vec3 vV; varying vec4 vK;
      void main() { float t = uT - aP.w, k = t / aV.w; vQ = position.xy; vU = vQ; vV = vec3(0.0); vK = vec4(0.0); if (t < 0.0 || k > 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        float e = (1.0 - exp(-2.1 * t)) / 2.1, a = aS.w * 6.283 + t * (aS.w - 0.5) * 1.6, c = cos(a), s = sin(a), r = mix(aS.x, aS.y, pow(k, 0.62)); vec3 p = aP.xyz + aV.xyz * e + uWind * (t - e) + vec3(0.0, aT.y * (t - e), 0.0);
        vec4 q = modelViewMatrix * vec4(p, 1.0); q.xy += vQ * r; vU = mat2(c, s, -s, c) * vQ; vV = q.xyz; vK = vec4(aT.x * smoothstep(0.0, 0.07, k) * pow(1.0 - k, 1.5) * smoothstep(0.3, 1.2, -q.z), aS.z, aS.w, k); gl_Position = projectionMatrix * q; }`,
    fragmentShader: `#include <common>
      #include <lights_pars_begin>
      varying vec2 vQ, vU; varying vec3 vV; varying vec4 vK;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() { float r = length(vQ); if (r > 1.0 || vK.x < 0.003) discard; vec2 u = vU * 1.7 + vK.z * 41.0; float w = n2(u * 0.9 + vK.w * 1.4), n = n2(u + w * 1.3 - vK.w * 1.1) * 0.55 + n2(u * 2.3 + w * 1.9) * 0.29 + n2(u * 5.1 - w) * 0.16;
        float a = smoothstep(0.02, 0.62, (1.0 - r) * 1.15 + (n - 0.55) * 1.25 * smoothstep(0.0, 0.5, r)); a *= smoothstep(1.0, 0.8, r); vec3 b = normalize(vec3(vQ + (n - 0.5) * 0.9 * vec2(w - 0.3, 0.6 - w) * 2.0, sqrt(max(0.06, 1.0 - r * r)))), sun = vec3(0.0), sky = ambientLightColor;
        #if NUM_DIR_LIGHTS > 0
          { vec3 d = directionalLights[0].direction, c = directionalLights[0].color; float l = 0.5 + 0.5 * dot(b, d), rim = pow(max(0.0, dot(normalize(vV), d)), 5.0) * (1.0 - a * 0.7); sun = c * (0.12 + 0.88 * l * l + 1.6 * rim); sky += c * vec3(0.10, 0.12, 0.16); }
        #endif
        #if NUM_HEMI_LIGHTS > 0
          { float up = 0.5 + 0.5 * dot(b, hemisphereLights[0].direction); sky += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, up); }
        #endif
        vec3 c = mix(vec3(0.93), vec3(0.17, 0.155, 0.145), vK.y) * (sun + sky) * RECIPROCAL_PI * (0.72 + 0.4 * n); gl_FragColor = vec4(c, clamp(a * vK.x, 0.0, 0.96)); }` });
  const q = new THREE.Mesh(g, m); q.name = 'train:steam'; q.frustumCulled = false; q.renderOrder = 6; Object.defineProperty(q, 'castShadow', { get: () => false, set() { } }); group.add(q); let i = 0, t = 0, busy = -1;
  return { mesh: q, wind: m.uniforms.uWind.value, get n() { return i; },
    puff(x, y, z, vx, vy, vz, o = {}) { const life = (o.life ?? 1.6) * (0.8 + 0.4 * Math.random()), v = (o.wild ?? 0.25) * Math.hypot(vx, vy, vz), R = () => (Math.random() - 0.5) * v; A.setXYZW(i, x, y, z, t); V.setXYZW(i, vx + R(), vy + R(), vz + R(), life); S.setXYZW(i, o.from ?? 0.1, (o.to ?? 0.7) * (0.8 + 0.4 * Math.random()), o.dark ?? 0, Math.random()); T.setXY(i, o.k ?? 0.6, o.rise ?? 0.5); A.needsUpdate = V.needsUpdate = S.needsUpdate = T.needsUpdate = true; i = (i + 1) % N; busy = Math.max(busy, t + life); },
    tick(dt) { t += dt; if (t > 3000) { t -= 3000; busy -= 3000; for (let j = 0; j < N; j++) A.setW(j, A.getW(j) - 3000); A.needsUpdate = true; } m.uniforms.uT.value = t; q.visible = t < busy; } };
}
