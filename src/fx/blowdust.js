// Dust on the wind: low sheets of it running over dry ground, now and then a dust devil out in the open, and what cars and
// running feet throw up off the dirt. One draw call. Every sheet is a card that turns to you about its own upright, torn
// into wisps by noise that streams with the wind, thin where it meets the ground, the camera and its own edges.
//   const D = createBlowDust(THREE, scene, { groundAt, dryAt })     dryAt(x, z): 0 watered or paved .. 1 bare and dry
//   D.puff(x, y, z, vx, vz, size, much)     a burst behind a wheel or a foot (size in metres, much 0..1)
//   D.update(dt, camera, { sunDir, sun, sky, amount, wind, dir })   sun, sky: light on it (linear); wind: 1 a breeze, 2 a blow
export function createBlowDust(THREE, scene, { groundAt, dryAt, sheets = 46, puffs = 90, R = 95 } = {}) {
  const N = sheets + puffs, P = new Float32Array(N * 4), S = new Float32Array(N * 4), K = [];
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(P, 4), aS = new THREE.InstancedBufferAttribute(S, 4); aP.setUsage(THREE.DynamicDrawUsage); aS.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', aP); g.setAttribute('iS', aS); // place + how thick; width, height, seed, kind (0 sheet, 1 devil, 2 puff)
  const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uRun: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, name: 'blowdust',
    vertexShader: /* glsl */`
      attribute vec4 iP, iS; varying vec2 vQ; varying vec4 vS; varying float vA; varying vec3 vW;
      void main() {
        vec3 to = cameraPosition - iP.xyz; to.y = 0.0; float d = max(length(to), 0.01); vec3 r = vec3(to.z, 0.0, -to.x) / d;
        vec3 w = iP.xyz + r * position.x * iS.x + vec3(0.0, (position.y - (iS.w > 1.5 ? 0.5 : 0.04)) * iS.y, 0.0);
        vQ = vec2(position.x * 2.0, position.y); vS = iS; vW = w; vA = iP.w * smoothstep(1.2, 7.0, d); // (never a wall of it in your face)
        gl_Position = iP.w > 0.002 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uRun; uniform vec3 uSun, uSunC, uSky; varying vec2 vQ; varying vec4 vS; varying float vA; varying vec3 vW;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 7.3) * 0.29 + n2(p * 4.3 + 3.1) * 0.16; }
      void main() {
        float s = vS.z * 57.0, a; vec2 q = vQ;
        if (vS.w < 0.5) { // a sheet: long wisps lying over, thickest just above the ground
          float n = fb(vec2(q.x * vS.x * 0.17 + s - uTime * 0.35, q.y * vS.y * 0.9 + s * 1.7 - q.x * 0.35)); float top = 1.0 - smoothstep(0.12, 1.0, q.y + (n - 0.5) * 0.7);
          a = smoothstep(0.34, 0.78, n) * top * smoothstep(0.0, 0.1, q.y) * smoothstep(1.0, 0.35, abs(q.x) + (n - 0.5) * 0.3);
        } else if (vS.w < 1.5) { // a devil: a rope of dust that sways and turns, skirted at the foot
          float y = q.y, x = q.x - (sin(y * 4.0 + uTime * 1.1 + s) * 0.16 + sin(y * 9.0 - uTime * 1.9) * 0.05) * y, w = mix(0.2, 0.62, y * y) + 0.34 * exp(-y * 16.0), e = x / w;
          float n = fb(vec2(asin(clamp(e, -0.99, 0.99)) * 1.5 + uTime * 3.4 + s, y * 9.0 - uTime * 1.5 + e)); a = smoothstep(0.25, 0.8, n + 0.12) * smoothstep(1.0, 0.45, abs(e)) * smoothstep(1.0, 0.55, y) * smoothstep(0.0, 0.03, y) * mix(1.25, 0.5, y);
        } else { vec2 c = vec2(q.x, q.y * 2.0 - 1.0); float n = fb(c * 1.7 + s + vec2(0.0, -uTime * 0.25)); a = smoothstep(1.0, 0.15, length(c) + (n - 0.5) * 0.75) * (0.45 + 0.75 * n) * (1.0 - smoothstep(0.62, 0.98, length(c))); } // (gone before its card's edge, whatever the noise says)
        a *= vA; if (a < 0.004) discard;
        vec3 v = normalize(vW - cameraPosition); float mu = max(dot(v, uSun), 0.0), ph = 0.55 + 1.5 * pow(mu, 5.0); // it glows when you look through it at the sun
        gl_FragColor = vec4(vec3(0.62, 0.49, 0.33) * (uSunC * ph + uSky), min(a, 0.8));
      }` });
  const mesh = new THREE.Mesh(g, m); g.instanceCount = N; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'blowdust'; mesh.castShadow = mesh.receiveShadow = false; scene.add(mesh);
  for (let i = 0; i < N; i++) K.push({ t: 0, T: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, k: 0, w: 1, h: 1, s: Math.random(), kind: i < sheets ? (i === 0 ? 1 : 0) : 2, g: 0 });
  let next = sheets, any = 0; const rnd = (a, b) => a + Math.random() * (b - a);
  function born(p, c, W, dir) { // a new sheet or devil somewhere round you, more of them upwind, only where the ground is dry
    const devil = p.kind === 1, r = devil ? rnd(45, R) : Math.sqrt(Math.random()) * R, a = Math.random() * 6.2832; p.x = c.x + Math.cos(a) * r - dir.x * (devil ? 0 : 14); p.z = c.z + Math.sin(a) * r - dir.y * (devil ? 0 : 14);
    const dry = dryAt(p.x, p.z); p.t = 0; if (Math.random() > dry * (devil ? 0.35 : 1.1)) { p.k = 0; p.T = rnd(0.4, devil ? 9 : 2); return; }
    p.T = devil ? rnd(14, 26) : rnd(3.5, 8); p.k = (devil ? 0.62 : rnd(0.3, 0.62)) * (0.45 + 0.55 * dry); p.w = devil ? rnd(5, 9) : rnd(9, 21); p.h = devil ? rnd(12, 24) : rnd(1.0, 2.7) * (0.7 + 0.35 * W); p.s = Math.random();
    const v = devil ? rnd(1.2, 2.6) : rnd(3.2, 6) * W; p.vx = dir.x * v + rnd(-0.6, 0.6); p.vz = dir.y * v + rnd(-0.6, 0.6); p.y = groundAt(p.x, p.z); p.g = Math.random() * 0.3;
  }
  return { mesh, get count() { return any; },
    puff(x, y, z, vx, vz, size, much = 0.5) { const p = K[next]; next = next + 1 >= N ? sheets : next + 1; p.t = 0; p.T = rnd(1.1, 2.2) * (0.6 + 0.4 * size); p.x = x; p.y = y + size * 0.25; p.z = z; p.vx = vx; p.vz = vz; p.w = size; p.h = size * 0.8; p.k = much; p.s = Math.random(); },
    update(dt, camera, { sunDir, sun, sky, amount = 1, wind = 1, dir }) {
      dt = Math.min(dt, 0.1); const c = camera.position; U.uTime.value = (U.uTime.value + dt * (0.6 + 0.6 * wind)) % 3600; U.uSun.value.copy(sunDir); U.uSunC.value.copy(sun); U.uSky.value.copy(sky); any = 0;
      for (let i = 0; i < N; i++) { const p = K[i], j = i * 4; p.t += dt;
        if (p.t >= p.T) { if (p.kind === 2) p.k = 0; else if (amount > 0.02) born(p, c, wind, dir); else { p.k = 0; p.t = 0; p.T = 1; } }
        if (p.k <= 0) { P[j + 3] = 0; continue; } any++;
        p.x += p.vx * dt; p.z += p.vz * dt; const f = p.t / p.T, env = Math.min(1, f * (p.kind === 2 ? 9 : 3.2)) * Math.min(1, (1 - f) * (p.kind === 2 ? 1.25 : 2.6));
        if (p.kind === 2) { const q = Math.exp(-dt * 2.2); p.vx = p.vx * q + dir.x * wind * 1.4 * (1 - q); p.vz = p.vz * q + dir.y * wind * 1.4 * (1 - q); p.y += dt * 0.32; p.w += dt * 1.25; p.h += dt * 0.95; }
        else { p.g += dt; if (p.g > 0.3) { p.g = 0; const y = groundAt(p.x, p.z); p.y += (y - p.y) * 0.7; } if (Math.hypot(p.x - c.x, p.z - c.z) > R * 1.35) p.t = p.T; }
        const far = p.kind === 2 ? 1 : 1 - Math.min(1, Math.max(0, (Math.hypot(p.x - c.x, p.z - c.z) - R * 0.8) / (R * 0.5)));
        P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = p.k * env * far * (p.kind === 2 ? 1 : amount); S[j] = p.w; S[j + 1] = p.h; S[j + 2] = p.s; S[j + 3] = p.kind;
      }
      mesh.visible = any > 0; aP.needsUpdate = aS.needsUpdate = true;
    } };
}
