// The street lamps: a tapered steel pole, a bent arm, a cobra head with its lens or its glass bowl, the bulb in it, and how it behaves.
//   const L = createLamps(THREE, poleMaterial)     L.geo.pole / head / glow / halo   L.mat.pole / head / glow / halo   (all drawn instanced, one matrix a lamp)
//   L.day(lights, t)                               0 day .. 1 night, seconds: once a frame
//   L.state(x, z, out) -> { r, g, b, k }           what the lamp standing at (x, z) gives now: its colour and how bright, for the real spot lights (src/nightlights.js)
//   L.wreck(rot)                                   a knocked-down one: the pole and its dark head
// Two kinds, a street at a time: white LED, and amber sodium behind a glass bowl on the streets the city hasn't got to. Each comes on when its own cell says
// so, strikes, stutters and warms up; about one in fifty is worn out and cycles. GLSL and JS read the same numbers, so the road goes dark with its lamp.
const HASH = /* glsl */`
vec2 lpCell(vec2 w) { return mod(floor(w * 0.5 + 0.5), 64.0); }
float lpH(vec2 p, float k) { return fract(p.x * 0.61803 + p.y * 0.75488 + fract(p.x * p.y * 0.0137) + k); }
float lpKind(vec2 w) { vec2 c = mod(floor(w / 190.0 + 0.5), 32.0); return step(0.68, lpH(c, 0.31)); } // 1: sodium
float lpRnd(float n) { n = mod(n, 97.0); return fract(n * n * 0.1731 + n * 0.519); }
vec4 lpState(vec2 w, float n, float t) { // colour, and how bright 0..1
  vec2 p = lpCell(w); float kind = lpKind(w), h = lpH(p, 0.0), h2 = lpH(p, 0.47), th = 0.06 + 0.5 * h, a = clamp((n - th) / 0.05, 0.0, 1.0), warm = clamp((n - th - 0.02) / (kind > 0.5 ? 0.3 : 0.06), 0.0, 1.0);
  if (h2 > 0.98 && a > 0.99) { float c = fract(t / 31.0 + h), up = c / 0.72; a = c > 0.72 ? 0.0 : min(1.0, up * 14.0); warm = min(1.0, up * 2.2); }
  float s = a <= 0.0 ? 0.0 : a >= 1.0 ? 1.0 : step(0.5, lpRnd(floor(t * 13.0) + floor(h * 60.0))) * (0.35 + 0.65 * a); if (h2 > 0.965 && h2 <= 0.98 && a >= 1.0) s *= 1.0 - 0.7 * step(0.93, lpRnd(floor(t * 9.0) + floor(h * 80.0))); // (a loose one)
  vec3 c = kind > 0.5 ? mix(vec3(0.62, 0.20, 0.17), vec3(1.0, 0.47, 0.12), warm) : vec3(1.0, 0.87, 0.70); return vec4(c, s * (kind > 0.5 ? 0.18 + 0.82 * warm : 1.0)); }
`;
import { lampBlocks } from './lampwork.js';
import { blockMaterial } from './blocks.js';
// the few lamps round you are the whole thing, every bolt (lampwork.js: led, sodium); the rest a light copy. Both know the circle they change at (uLampNear: x, z, radius)
const NEAR = 42, CAP = 20;
const fr = v => v - Math.floor(v), md = (v, m) => v - m * Math.floor(v / m), H = (x, y, k) => fr(x * 0.61803 + y * 0.75488 + fr(x * y * 0.0137) + k), R = n => { n = md(n, 97); return fr(n * n * 0.1731 + n * 0.519); };

export function createLamps(THREE, poleMat, { wear = null, scene = null } = {}) {
  const U = { uLampN: { value: 0 }, uLampT: { value: 0 }, uLampNear: { value: new THREE.Vector3(0, 0, 0) } }, geo = {}, mat = {};
  // ---- the parts. aK: 0 on every lamp, 1 LED only, 2 sodium only; aB: how bright that spot of the lens is
  const P = [], N = [], K = [], Bm = [], I = []; let part = 0, bright = 0;
  const v = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); K.push(part); Bm.push(bright); return P.length / 3 - 1; };
  const loft = (rings, seg, close) => { const base = P.length / 3, n = rings.length; rings.forEach((ring, i) => { for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, q = ring(a); const e = 0.02, q1 = ring(a + e), r2 = rings[Math.min(n - 1, i + 1)](a), r1 = rings[Math.max(0, i - 1)](a), t = [q1[0] - q[0], q1[1] - q[1], q1[2] - q[2]], s = [r2[0] - r1[0], r2[1] - r1[1], r2[2] - r1[2]], c = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], l = Math.hypot(...c) || 1; v(q[0], q[1], q[2], c[0] / l, c[1] / l, c[2] / l); } }); for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; I.push(a, b, d, a, d, c); } if (close) for (const e of [0, n - 1]) { const o = base + e * (seg + 1), m = rings[e](0), w = rings[e](Math.PI), y = e ? 1 : -1, c = v((m[0] + w[0]) / 2, (m[1] + w[1]) / 2, (m[2] + w[2]) / 2, 0, 0, y); for (let k = 0; k < seg; k++) e ? I.push(c, o + k, o + k + 1) : I.push(c, o + k + 1, o + k); } };
  const flush = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.splice(0), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N.splice(0), 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K.splice(0), 1)); g.setAttribute('aB', new THREE.Float32BufferAttribute(Bm.splice(0), 1)); g.setIndex(I.splice(0)); return g; };
  const up = (r, y) => a => [Math.sin(a) * r, y, Math.cos(a) * r], tubeAt = (x, y, z, dy, dz, r) => a => [x + Math.sin(a) * r, y + Math.cos(a) * r * dz, z - Math.cos(a) * r * dy];
  // the light copy, for all but the few nearest: the same outline as lampwork.js's street(), nothing you couldn't see from 40 m
  loft([up(0.3, -0.1), up(0.29, 0.05)], 8, true); loft([up(0.105, 0.05), up(0.096, 1.7), up(0.08, 4.4), up(0.066, 6.74), up(0.004, 6.8)], 8);
  { const arm = []; for (let i = 0; i <= 5; i++) { const t = i / 5, dy = 0.53 * 1.5708 * Math.cos(t * 1.5708), l = Math.hypot(dy, 1.3); arm.push(tubeAt(0, 6.52 + 0.53 * Math.sin(t * 1.5708), 0.07 + 1.3 * t, dy / l, 1.3 / l, 0.0335 - 0.0065 * t)); } loft(arm, 5); }
  const shell = (len, w, h, y0, e) => { const rg = []; for (let i = 0; i <= 7; i++) { const t = Math.sin(i / 7 * 1.5708) ** 0.9, s = i === 7 ? 0.02 : Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), e), W = w * s * (0.55 + 0.45 * Math.min(1, t * 2.6)); rg.push(a => { const c = Math.cos(a), n = Math.sin(a); return [Math.sign(n) * Math.pow(Math.abs(n), 0.8) * W, y0 + (c > 0 ? c * h * s : c * h * 0.3 * s), 1.33 + t * len]; }); } loft(rg, 10, false); };
  part = 2; shell(0.8, 0.178, 0.15, 7.06, 0.44); part = 1; shell(0.74, 0.158, 0.075, 7.07, 0.16); part = 0; geo.pole = flush();
  // the light: sodium's bowl, bright where you look through to the arc tube; LED's plate, its diodes run together
  part = 2; bright = 1; { const rg = []; for (let i = 0; i <= 4; i++) { const t = i / 4, k = Math.cos(t * 1.5708); rg.push(a => [Math.sin(a) * 0.136 * k, 7.01 - 0.115 * Math.sin(t * 1.5708), 1.8 + Math.cos(a) * 0.198 * k]); } loft(rg.reverse(), 10); }
  part = 1; bright = 0.52; loft([a => [Math.sin(a) * 0.001, 7.045, 1.8], a => [Math.max(-1, Math.min(1, Math.sin(a) * 1.415)) * 0.128, 7.046, 1.8 + Math.max(-1, Math.min(1, Math.cos(a) * 1.415)) * 0.212]], 8); bright = 0; geo.head = flush();
  geo.glow = new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2).translate(0, 0.2, 1.8); geo.halo = new THREE.PlaneGeometry(1, 1);

  // ---- what they're drawn with
  const hide = '{ vec2 lw0 = (modelMatrix * instanceMatrix[3]).xz; float lk = lpKind(lw0); if (distance(lw0, uLampNear.xy) < uLampNear.z || aK > 0.5 && abs(aK - 1.0 - lk) > 0.5) transformed = vec3(0.0, 5.0, 0.0); }'; // the other kind's head folds away into the pole
  mat.pole = poleMat.clone(); mat.pole.name = 'lamp-pole'; mat.pole.side = THREE.DoubleSide; mat.pole.userData.patina = { style: 'galv' }; mat.pole.onBeforeCompile = sh => { sh.uniforms.uLampNear = U.uLampNear; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uLampNear; attribute float aK;' + HASH).replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + hide + '\n#endif'); }; mat.pole.customProgramCacheKey = () => 'lamp-pole2';
  const own = { lead: 'uniform float uLampN, uLampT; uniform vec3 uLampNear;' + HASH };
  mat.head = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, name: 'lamp-head' }); mat.head.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK, aB; varying vec4 vLamp; varying vec3 vLn, vLv; varying float vLb;' + own.lead).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 lw = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); mat3 lr = mat3(modelMatrix); vLb = aB;
#ifdef USE_INSTANCING
      ${hide} lw = modelMatrix * instanceMatrix[3]; lr = mat3(modelMatrix) * mat3(instanceMatrix); vLamp = lpState(lw.xz, uLampN, uLampT); vLamp.a += step(1.5, aK) * 2.0; vLn = lr * normal; vLv = cameraPosition - (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
      vLamp = vec4(0.0); vLn = normal; vLv = vec3(0.0, 1.0, 0.0);
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLamp; varying vec3 vLn, vLv; varying float vLb;').replace('#include <map_fragment>', `float bowl = step(1.5, vLamp.a), lk = vLamp.a - 2.0 * bowl, fc = abs(dot(normalize(vLn), normalize(vLv))), core = bowl > 0.5 ? 0.16 + 1.5 * pow(fc, 5.0) : vLb; // the arc tube behind the glass
      diffuseColor.rgb = mix(vec3(0.30, 0.31, 0.32) * (0.5 + 0.5 * fc), vLamp.rgb * 26.0 * core, lk);`); }; mat.head.customProgramCacheKey = () => 'lamp-head2';
  mat.glow = (tex) => { const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, name: 'lamp-glow' }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;' + own.lead).replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec4 s = lpState((modelMatrix * instanceMatrix[3]).xz, uLampN, uLampT); vLamp = s.rgb * s.a; }\n#else\nvLamp = vec3(1.0);\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a; diffuseColor.rgb *= vLamp;'); }; m.customProgramCacheKey = () => 'lamp-glow1'; return m; };
  const wrecks = new Map(); mat.dead = new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.3 });
  const street = { U, glsl: own.lead, hide: 'if (distance(iw.xz, uLampNear.xy) >= uLampNear.z) transformed = vec3(0.0, -60.0, 0.0);', on: 'vOn = lpState(iw.xz, uLampN, uLampT);', key: 'street' };
  // the air round the bulb, lit: always turned to you, a little bigger the damper the air (uHaze)
  U.uHaze = { value: 0.3 }; mat.halo = new THREE.ShaderMaterial({ name: 'lamp-halo', uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uLampN, uLampT, uHaze; varying vec2 vQ; varying vec3 vC;\n#include <common>\n${HASH}
void main() { mat4 m = modelMatrix * instanceMatrix; vec4 s = lpState(m[3].xz, uLampN, uLampT); vec3 c = (m * vec4(0.0, 6.99, 1.8, 1.0)).xyz, to = cameraPosition - c; float d = length(to), low = smoothstep(-0.25, 0.35, to.y / d * -1.0); vec4 p = viewMatrix * vec4(c + to / d * 0.35, 1.0); float r = (0.9 + 2.2 * uHaze) * (1.0 + 0.006 * d); vQ = position.xy * 2.0; vC = s.rgb * s.a * (0.35 + 0.65 * low) * (0.35 + 1.3 * uHaze) * step(0.001, s.a); p.xy += position.xy * 2.0 * r * step(0.001, s.a) * step(0.5, m[0][0] * m[0][0] + m[0][2] * m[0][2]); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC;\n#include <common>\nvoid main() { float r = length(vQ); if (r > 1.0) discard; float g = (1.0 - r) * (1.0 - r); gl_FragColor = vec4(vC * (0.10 * g + 0.55 * g * g * g * g + 1.6 * pow(g, 14.0)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });

  let night = 0, time = 0, was = [1e9, 1e9], stale = true; const near = wear && scene ? ['led', 'sodium'].map(k => { const m = new THREE.InstancedMesh(lampBlocks()[k], blockMaterial(wear, U.uLampN, U.uLampT, street), CAP); m.name = 'lamps-near:' + k; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; scene.add(m); return m; }) : null;
  if (near) near[1].material = near[0].material; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _1 = new THREE.Vector3(1, 1, 1), _u = new THREE.Vector3(0, 1, 0);
  return {
    geo, mat, U, near, dirty() { stale = true; },
    // list(x, z, r) -> the lamps standing within r [{ x, y, z, rot }]: looked up again when you have moved a few metres
    around(x, z, list, reach = NEAR) { if (!near || !stale && Math.hypot(x - was[0], z - was[1]) < 5) return; was = [x, z]; stale = false; let R = reach; const L = list(x, z, R + 12).map(l => [Math.hypot(l.x - x, l.z - z), l]).sort((a, b) => a[0] - b[0]); if (L.length > CAP) { R = Math.max(0, L[CAP][0] - 6); L.length = CAP; } const n = [0, 0]; // (all of those inside the circle have to be here, also after the next few steps)
      for (const [, l] of L) { const k = H(md(Math.floor(l.x / 190 + 0.5), 32), md(Math.floor(l.z / 190 + 0.5), 32), 0.31) >= 0.68 ? 1 : 0; near[k].setMatrixAt(n[k]++, _m.compose(_p.set(l.x, l.y, l.z), _q.setFromAxisAngle(_u, l.rot), _1)); } near.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); U.uLampNear.value.set(x, z, R); },
    day(lights, t, haze) { night = U.uLampN.value = lights; time = U.uLampT.value = t % 3100; if (haze !== undefined) U.uHaze.value = haze; },
    state(x, z, o = {}) { const px = md(Math.floor(x * 0.5 + 0.5), 64), pz = md(Math.floor(z * 0.5 + 0.5), 64), na = H(md(Math.floor(x / 190 + 0.5), 32), md(Math.floor(z / 190 + 0.5), 32), 0.31) >= 0.68, h = H(px, pz, 0), h2 = H(px, pz, 0.47), th = 0.06 + 0.5 * h, cl = v => Math.max(0, Math.min(1, v)); let a = cl((night - th) / 0.05), w = cl((night - th - 0.02) / (na ? 0.3 : 0.06));
      if (h2 > 0.98 && a > 0.99) { const c = fr(time / 31 + h), u = c / 0.72; a = c > 0.72 ? 0 : Math.min(1, u * 14); w = Math.min(1, u * 2.2); } let s = a <= 0 ? 0 : a >= 1 ? 1 : (R(Math.floor(time * 13) + Math.floor(h * 60)) >= 0.5 ? 1 : 0) * (0.35 + 0.65 * a); if (h2 > 0.965 && h2 <= 0.98 && a >= 1 && R(Math.floor(time * 9) + Math.floor(h * 80)) >= 0.93) s *= 0.3;
      if (na) { o.r = 0.62 + 0.38 * w; o.g = 0.20 + 0.27 * w; o.b = 0.17 - 0.05 * w; } else { o.r = 1; o.g = 0.87; o.b = 0.7; } o.k = s * (na ? 0.18 + 0.82 * w : 1); return o; },
    wreck(x, z) { const g = new THREE.Group(); for (const [a, m] of [[geo.pole, poleMat], [geo.head, mat.dead]]) { const k = H(md(Math.floor(x / 190 + 0.5), 32), md(Math.floor(z / 190 + 0.5), 32), 0.31) >= 0.68 ? 2 : 1, key = k + (m === poleMat ? 'p' : 'h'); let q = wrecks.get(key); if (!q) { const I = a.index.array, A = a.attributes.aK.array, J = []; for (let i = 0; i < I.length; i += 3) if (!A[I[i]] || A[I[i]] === k) J.push(I[i], I[i + 1], I[i + 2]); q = a.clone(); q.setIndex(J); wrecks.set(key, q); } g.add(new THREE.Mesh(q, m)); } return g; },
  };
}

// The moths: a few at each of the nearest lit lamps, round and round the bulb, white where they pass close to it
export function createMoths(THREE, scene, { lamps = 3, each = 11 } = {}) {
  const n = lamps * each, P = new Float32Array(n * 6 * 3), S = new Float32Array(n * 6 * 4), g = new THREE.BufferGeometry(); let a = 1; const r = () => (a = (a * 16807 + 11) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const s = [r(), r(), r(), Math.floor(i / each)]; for (let k = 0; k < 6; k++) { const o = i * 6 + k, w = k < 3 ? -1 : 1, q = [[0, 0.5], [1, 0.15], [0, -0.45]][k % 3]; P.set([w * q[0], 0, q[1]], o * 3); S.set(s, o * 4); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const at = Array.from({ length: lamps }, () => new THREE.Vector4(0, -999, 0, 0)), col = Array.from({ length: lamps }, () => new THREE.Vector3()), U = { uT: { value: 0 }, uAt: { value: at }, uCol: { value: col }, uMany: { value: 0.4 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'moths', side: THREE.DoubleSide, uniforms: U, vertexShader: `attribute vec4 aS; uniform float uT, uMany; uniform vec4 uAt[${lamps}]; uniform vec3 uCol[${lamps}]; varying vec3 vC;\n#include <common>
vec3 fly(float t) { float a = t * (1.6 + 2.4 * aS.y) * (aS.x > 0.5 ? 1.0 : -1.0) + aS.x * 40.0, r = 0.22 + 0.75 * aS.z * (0.6 + 0.4 * sin(t * 0.7 + aS.y * 20.0)); return vec3(cos(a) * r + 0.11 * sin(t * 7.1 + aS.z * 30.0), -0.12 + 0.3 * sin(a * 0.63 + aS.y * 9.0) + 0.09 * sin(t * 9.3 + aS.x * 50.0), sin(a) * r * 0.8 + 0.11 * cos(t * 6.3 + aS.x * 30.0)); }
void main() { int i = int(aS.w); vec4 L = uAt[i]; vec3 p = fly(uT), d = normalize(fly(uT + 0.02) - p + 1e-4), s = normalize(cross(d, vec3(0.0, 1.0, 0.0)) + 1e-4), u = cross(s, d); float flap = sin(uT * 70.0 + aS.x * 90.0), size = 0.011 + 0.01 * aS.z; vC = uCol[i] * (0.25 / (0.05 + dot(p, p))) * (0.35 + 0.65 * abs(flap)); vec3 q = L.xyz + p + (s * position.x * (1.0 - 0.35 * abs(flap)) + u * abs(position.x) * flap * 0.8 + d * position.z) * size * step(aS.y, uMany) * L.w; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
    fragmentShader: `varying vec3 vC;\n#include <common>\nvoid main() { gl_FragColor = vec4(vC * vec3(0.8, 0.74, 0.64), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.name = 'moths'; m.frustumCulled = false; m.visible = false; scene.add(m);
  // list: [{ x, y, z (the bulb), r, g, b, k }] nearest first
  return { mesh: m, update(list, t, many) { let on = false; for (let i = 0; i < lamps; i++) { const q = list[i], ok = q && q.k > 0.5 && q.near; at[i].set(ok ? q.x : 0, ok ? q.y : -999, ok ? q.z : 0, ok ? 1 : 0); if (ok) { on = true; col[i].set(q.r * q.k, q.g * q.k, q.b * q.k); } } U.uT.value = t % 1000; U.uMany.value = many; m.visible = on && many > 0.02; } };
}
