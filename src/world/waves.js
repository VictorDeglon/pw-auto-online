// The waves of all the water: the sea's chop, lakes, ponds, pools, fountains.
//  - the wind sea. Real water has no pattern because it is every wave at once: here all of them, some two hundred thousand, from 30 metres down to
//    4 centimetres, strewn by chance over the spectrum a wind really raises (short ones as steep as long ones, long ones with the wind, short ones every
//    way), each at its own speed, summed on the graphics card by a Fourier transform (Tessendorf, "Simulating Ocean Water"). Three square tiles of
//    different size, turned against each other so no repeat shows. Then the water is pushed together at the crests, which makes them
//    pointed and the troughs flat and wide.
//  - one sea for all: a lake, a pond, a pool are the same wind on less water, so they take less of the long waves (WATERS). It costs the same however
//    much water there is, and nothing when none has been in the picture for a while.
//  - far off, the waves too small to see are not thrown away: how steep they were is kept (the fourth channel), and spreads the light instead.
//    That is why far water is dull and silvery and near water is sharp.
//  - ripples: what moves on the water moves the water. A simulation round you: boats leave a wake and foam, swimmers and drops rings.
//
//   import { createWaves, WAVES_GLSL, WATERS, applyWaves } from './waves.js'
//   const W = createWaves(THREE, renderer, { n: 256 })       n: 128 on weak machines       one for the whole game: WATER.waves
//   W.update(dt, camera, wind)                               wind: 1 a light breeze (5 m/s), 0.2 dead calm, 2 a blow
//   W.drop(x, z, r, power)      W.wake(x, z, vx, vz, width)  something falls in; something moves through it (call every frame; width: a boat's beam, 0.5 a swimmer, 0.2 a duck)
//   W.at(x, z, WATERS.lake) -> height                        for what floats: the longest waves only, close to what is drawn
//   applyWaves(material, W, WATERS.pool)                     a standard material becomes that water
// In a shader of your own: Object.assign(sh.uniforms, W.U(WATERS.lake)); mesh.onBeforeRender must call W.seen(); WAVES_GLSL; then
//   vec4 w = waves(p);                  p: world metres (x, z) -> height, slope x, slope z, steepness lost to distance (add it to the roughness: waveRough)
//   vec4 w = wavesV(p, px);             the same in a vertex shader; px: metres between vertices there
//   vec4 r = ripples(p);                height, slope x, slope z, foam 0..1
//   vec3 n = waveNormal(w.yz + r.yz, V)       V: to the eye, world space       roughness = waveRough(roughness, w.w)
const TAU = Math.PI * 2, G = 9.81, LEN = [61, 13.7, 3.1], TURN = [0.35, 1.32, 2.51], CUT = [0.2, 1.9, 8.2, 1e9], WIND = 2.2, LOOP = 600, PUSH = 1.15; // tiles (m), how each is turned, wave numbers where one hands over to the next
export const WATERS = { // how much of the long, middle and short waves; how patchy the wind lies on it
  sea: [1, 1, 1, 0.5], lake: [0.03, 0.46, 1.1, 0.75], pond: [0, 0.12, 0.6, 0.6], creek: [0, 0.05, 0.5, 0.3], pool: [0, 0.05, 0.36, 0.2], fountain: [0, 0.04, 0.6, 0] };

const f = v => v.toFixed(8), rot = TURN.map(a => [Math.cos(a), Math.sin(a)]);
export const WAVES_GLSL = /* glsl */`
uniform sampler2D uWv0, uWv1, uWv2, uRip; uniform vec4 uWvK, uRipC; uniform float uWvT;
vec4 wvAdd(vec4 a, vec4 s, float k, vec2 r) { return vec4(a.x + s.x * k, a.yz + vec2(r.x * s.y - r.y * s.z, r.y * s.y + r.x * s.z) * k, a.w + max(0.0, s.w - dot(s.yz, s.yz)) * k * k); }
float wvGust(float a, float b) { return clamp(1.0 + uWvK.w * (a * 1.5 + b * 1.1), 0.25, 1.8); } // the wind lies on water in patches: slicks and cat's paws
#define WV_R(i, c, s, l) (mat2(c, -(s), s, c) * p * l)
vec4 wvTile(sampler2D t, vec2 q, float m) { // a tile laid twice, the second time a little larger and shifted, one giving way to the other from place to place: no repeat to see from far off
  if (WV_N < 200.0) return texture2D(t, q);
  vec4 a = texture2D(t, q), b = texture2D(t, q * 0.83 + vec2(0.37, 0.71)); float k = smoothstep(0.35, 0.65, m) * 1.5707963, x = cos(k), y = sin(k); float va = max(0.0, a.w - dot(a.yz, a.yz)), vb = max(0.0, b.w - dot(b.yz, b.yz)); vec3 s = a.xyz * x + b.xyz * y; return vec4(s, dot(s.yz, s.yz) + va * x * x + vb * y * y);
}
vec4 waves(vec2 p) {
  vec2 q0 = WV_R(0, ${f(rot[0][0])}, ${f(rot[0][1])}, ${f(1 / LEN[0])}), q1 = WV_R(1, ${f(rot[1][0])}, ${f(rot[1][1])}, ${f(1 / LEN[1])}), q2 = WV_R(2, ${f(rot[2][0])}, ${f(rot[2][1])}, ${f(1 / LEN[2])});
  float g = wvGust(textureLod(uWv0, p * 0.00071 + uWvT * vec2(0.0011, 0.0004), 2.0).x, textureLod(uWv0, p.yx * 0.0031 - uWvT * vec2(0.0023, 0.0017), 2.0).x); vec4 r = vec4(0.0); vec4 nz = textureLod(uWv0, p.yx * 0.0127 + 0.31, 1.0); float m1 = 0.5 + nz.x * 4.0, m2 = 0.5 + textureLod(uWv0, p * 0.043 + 0.77, 1.0).x * 4.0;
  r = wvAdd(r, texture2D(uWv0, q0), uWvK.x, vec2(${f(rot[0][0])}, ${f(rot[0][1])})); r = wvAdd(r, wvTile(uWv1, q1, m1), uWvK.y * mix(1.0, g, 0.5), vec2(${f(rot[1][0])}, ${f(rot[1][1])})); r = wvAdd(r, wvTile(uWv2, q2, m2), uWvK.z * g, vec2(${f(rot[2][0])}, ${f(rot[2][1])}));
  return r; }
vec4 wavesV(vec2 p, float px) { vec4 r = vec4(0.0); // for vertices: only waves their spacing can carry
  r = wvAdd(r, textureLod(uWv0, WV_R(0, ${f(rot[0][0])}, ${f(rot[0][1])}, ${f(1 / LEN[0])}), log2(max(1.0, px * WV_N * ${f(1 / LEN[0])}))), uWvK.x, vec2(${f(rot[0][0])}, ${f(rot[0][1])}));
  r = wvAdd(r, textureLod(uWv1, WV_R(1, ${f(rot[1][0])}, ${f(rot[1][1])}, ${f(1 / LEN[1])}), log2(max(1.0, px * WV_N * ${f(1 / LEN[1])}))), uWvK.y, vec2(${f(rot[1][0])}, ${f(rot[1][1])})); return r; }
float ripN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(mod(vec4(dot(i, vec2(12.71, 31.17)), dot(i + vec2(1, 0), vec2(12.71, 31.17)), dot(i + vec2(0, 1), vec2(12.71, 31.17)), dot(i + 1.0, vec2(12.71, 31.17))), 6.2831853)) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
vec4 ripples(vec2 p) {
  if (uRipC.w == 0.0) return vec4(0.0); vec2 uv = (p - uRipC.xy) / uRipC.z + 0.5, b = min(uv, 1.0 - uv); float in01 = smoothstep(0.0, 0.06, min(b.x, b.y)); if (in01 <= 0.0) return vec4(0.0);
  float e = uRipC.w, m = 2.0 * e * uRipC.z; vec4 c = texture2D(uRip, uv);
  float lace = ripN(p * 1.3 + c.xx * 2.0) * 0.45 + ripN(p * 4.1 - 3.0) * 0.33 + ripN(p * 11.0 + 7.0) * 0.22; // foam thins out into lace, then into threads
  return vec4(c.x, (texture2D(uRip, uv + vec2(e, 0.0)).x - texture2D(uRip, uv - vec2(e, 0.0)).x) / m, (texture2D(uRip, uv + vec2(0.0, e)).x - texture2D(uRip, uv - vec2(0.0, e)).x) / m, smoothstep(0.82 - 0.75 * c.z, 1.0 - 0.6 * c.z, lace) * smoothstep(0.02, 0.2, c.z)) * in01; }
vec3 waveNormal(vec2 s, vec3 V) { vec3 n = normalize(vec3(-s.x, 1.0, -s.y)); float d = dot(n, V); return d < 0.04 ? normalize(n + V * (0.04 - d) * 1.2) : n; } // the back of a wave is hidden behind its crest
float waveRough(float r, float lost) { return pow(r * r * r * r + lost, 0.25); }
`;

const QUAD = 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', HEAD = 'precision highp float; precision highp int; precision highp sampler2D;\n';
export function createWaves(THREE, renderer, { n = 256, size = 96, field = 384, seed = 7 } = {}) {
  const gl = renderer.getContext(), full = !!gl.getExtension('EXT_color_buffer_float'), N = n, C = LEN.length, logN = Math.log2(N);
  // the spectrum: amplitude by chance round what the wind gives each wave
  let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(TAU * rnd());
  const spec = (kx, kz, c) => { const k = Math.hypot(kx, kz); if (k < CUT[c] || k >= CUT[c + 1] || k > Math.PI * N / LEN[c] * 0.92) return 0; // k^-4: every length as steep as the next; no waves longer than some 30 m; the shortest damped by the water's skin
    const th = Math.atan2(kz, kx) + TURN[c] - WIND, tight = 1 + 5 / (1 + k * 0.8), d = Math.pow(Math.abs(Math.cos(th / 2)), 2 * tight); return Math.exp(-1.25 * (0.28 / k) ** 2 - (k / 190) ** 2) * k ** -4 * (d + 0.03) / (0.35 + 0.65 / Math.sqrt(tight)); };
  const h0 = [], S0 = new Float32Array(C * N * N * 4); let mss = 0;
  for (let c = 0; c < C; c++) { const dk = TAU / LEN[c], a = new Float32Array(N * N * 2); h0.push(a);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const kx = (i < N / 2 ? i : i - N) * dk, kz = (j < N / 2 ? j : j - N) * dk, s = spec(kx, kz, c) * dk * dk, o = (j * N + i) * 2, r = Math.sqrt(s / 2) / Math.SQRT2; a[o] = gauss() * r; a[o + 1] = gauss() * r; mss += (kx * kx + kz * kz) * s; } }
  const unit = 1 / Math.sqrt(mss), big = [];
  for (let c = 0; c < C; c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = h0[c], o = (j * N + i) * 2, m = (((N - j) % N) * N + ((N - i) % N)) * 2, t = (j * N * C + c * N + i) * 4; S0[t] = a[o] * unit; S0[t + 1] = a[o + 1] * unit; S0[t + 2] = a[m] * unit; S0[t + 3] = -a[m + 1] * unit;
    if (c < 2) { const dk = TAU / LEN[c], kx = (i < N / 2 ? i : i - N) * dk, kz = (j < N / 2 ? j : j - N) * dk, A = 2 * Math.hypot(a[o], a[o + 1]) * unit; if (A > (c ? 0.0035 : 0.03)) big.push([A, c, kx * rot[c][0] - kz * rot[c][1], kx * rot[c][1] + kz * rot[c][0], omega(Math.hypot(kx, kz)), Math.atan2(a[o + 1], a[o])]); } }
  big.sort((a, b) => b[0] - a[0]); const LONG = [0, 1].map(c => big.filter(b => b[1] === c).slice(0, 24));
  function omega(k) { return Math.round(Math.sqrt(G * k + 7.4e-5 * k ** 3) * LOOP / TAU) * TAU / LOOP; }
  const tex0 = new THREE.DataTexture(S0, N * C, N, THREE.RGBAFormat, THREE.FloatType); tex0.needsUpdate = true;
  const mk = () => { const t = new THREE.WebGLMultipleRenderTargets(N * C, N, 2, { type: full ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false }); return t; };
  let A = mk(), B = mk(); const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const out = LEN.map(() => { const t = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso, depthBuffer: false, stencilBuffer: false }); return t; });
  const raw = (uniforms, frag) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: HEAD + QUAD, fragmentShader: HEAD + frag });
  const grow = raw({ uH: { value: tex0 }, uT: { value: 0 }, uA: { value: 1 } }, `uniform sampler2D uH; uniform float uT, uA; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
    void main() { ivec2 x = ivec2(gl_FragCoord.xy); int c = x.x / ${N}; vec2 q = vec2(x.x - c * ${N}, x.y); vec4 h = texelFetch(uH, x, 0) * uA; float L = c == 0 ? ${f(LEN[0])} : c == 1 ? ${f(LEN[1])} : ${f(LEN[2])};
      vec2 k = (q - step(${(N / 2).toFixed(1)}, q) * ${N.toFixed(1)}) * 6.28318531 / L; float kl = max(length(k), 1e-4), w = floor(sqrt(9.81 * kl + 7.4e-5 * kl * kl * kl) * ${f(LOOP / TAU)} + 0.5), a = fract(w * uT / ${LOOP.toFixed(1)}) * 6.28318531, s = sin(a), e = cos(a);
      vec2 H = vec2(h.x * e + h.y * s, h.y * e - h.x * s) + vec2(h.z * e - h.w * s, h.w * e + h.z * s), I = vec2(-H.y, H.x); // height, and the same a quarter turn on
      vec2 Dx = I * k.x / kl, Dz = I * k.y / kl, Sx = I * k.x, Sz = I * k.y, xx = -H * k.x * k.x / kl, zz = -H * k.y * k.y / kl, xz = -H * k.x * k.y / kl;
      o0 = vec4(H + vec2(-Dx.y, Dx.x), Dz + vec2(-Sx.y, Sx.x)); o1 = vec4(Sz + vec2(-xx.y, xx.x), zz + vec2(-xz.y, xz.x)); }`);
  const fly = raw({ a0: { value: null }, a1: { value: null }, uS: { value: 2 }, uV: { value: 0 } }, `uniform sampler2D a0, a1; uniform int uS, uV; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
    vec4 mul(vec2 w, vec4 b) { return vec4(w.x * b.x - w.y * b.y, w.x * b.y + w.y * b.x, w.x * b.z - w.y * b.w, w.x * b.w + w.y * b.z); }
    void main() { ivec2 x = ivec2(gl_FragCoord.xy); int c = x.x / ${N}, i = uV == 1 ? x.y : x.x - c * ${N}, h = uS / 2, e = (i / uS) * h + i % h; ivec2 p = uV == 1 ? ivec2(x.x, e) : ivec2(c * ${N} + e, x.y), q = p + (uV == 1 ? ivec2(0, ${N / 2}) : ivec2(${N / 2}, 0));
      float t = 6.28318531 * float(i % uS) / float(uS); vec2 w = vec2(cos(t), sin(t)); o0 = texelFetch(a0, p, 0) + mul(w, texelFetch(a0, q, 0)); o1 = texelFetch(a1, p, 0) + mul(w, texelFetch(a1, q, 0)); }`);
  const lay = raw({ a0: { value: null }, a1: { value: null }, uC: { value: 0 }, uL: { value: 1 } }, `uniform sampler2D a0, a1; uniform int uC; uniform float uL; out vec4 o;
    vec4 at(sampler2D t, vec2 p) { p -= 0.5; vec2 i = floor(p), f = p - i; ivec2 a = ivec2(i) & ${N - 1}, b = (a + 1) & ${N - 1}, s = ivec2(uC * ${N}, 0); return mix(mix(texelFetch(t, a + s, 0), texelFetch(t, ivec2(b.x, a.y) + s, 0), f.x), mix(texelFetch(t, ivec2(a.x, b.y) + s, 0), texelFetch(t, b + s, 0), f.x), f.y); }
    void main() { vec2 x = gl_FragCoord.xy, u = x; float m = ${N.toFixed(1)} / uL * ${PUSH}; for (int i = 0; i < 4; i++) u = x - at(a0, u).yz * m; // which water has been pushed here
      vec4 p = at(a0, u), q = at(a1, u); float a = 1.0 + ${PUSH} * q.y, d = 1.0 + ${PUSH} * q.z, b = ${PUSH} * q.w, det = max(0.22, a * d - b * b); vec2 s = vec2(d * p.w - b * q.x, a * q.x - b * p.w) / det; s *= min(1.0, 1.4 / max(length(s), 1e-3)); o = vec4(p.x, s, dot(s, s)); }`);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), grow); quad.frustumCulled = false; scene.add(quad);
  const T = { value: 0 }, RIP = { uRip: { value: null }, uRipC: { value: new THREE.Vector4(0, 0, size, 0) } }, W = { n: N, out, wind: 1, amp: 0, time: T, awake: 0 };
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const keep = fn => { const t = renderer.getRenderTarget(), f0 = renderer.getActiveCubeFace(), m0 = renderer.getActiveMipmapLevel(), ac = renderer.autoClear, xr = renderer.xr.enabled, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; fn(); renderer.setRenderTarget(t, f0, m0); renderer.autoClear = ac; renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = sh; };
  // half the sum a frame (along, then across): the water moves 30 times a second and every frame costs the same
  let half = 0; const flyBy = v => { for (let s = 2; s <= N; s *= 2) { fly.uniforms.a0.value = A.texture[0]; fly.uniforms.a1.value = A.texture[1]; fly.uniforms.uS.value = s; fly.uniforms.uV.value = v; draw(fly, B); [A, B] = [B, A]; } };
  const along = () => { grow.uniforms.uT.value = T.value % LOOP; grow.uniforms.uA.value = W.amp = Math.sqrt(0.0022 + 0.0245 * Math.max(0.05, W.wind)); draw(grow, A); flyBy(0); }; // how steep a wind makes water: Cox and Munk, who measured it from the sun's glitter
  const across = () => { flyBy(1); lay.uniforms.a0.value = A.texture[0]; lay.uniforms.a1.value = A.texture[1]; for (let c = 0; c < C; c++) { lay.uniforms.uC.value = c; lay.uniforms.uL.value = LEN[c]; draw(lay, out[c]); } };
  W.compute = () => { keep(() => { along(); across(); }); half = 0; };
  W.seen = () => { W.awake = 60; };
  W.U = kind => ({ uWv0: { value: out[0].texture }, uWv1: { value: out[1].texture }, uWv2: { value: out[2].texture }, uWvK: { value: new THREE.Vector4(...(kind || WATERS.lake)) }, uWvT: T, ...RIP });
  W.at = (x, z, kind = WATERS.lake) => { let y = 0; const t = T.value % LOOP; for (let c = 0; c < 2; c++) { if (!kind[c]) continue; let s = 0; for (const b of LONG[c]) s += b[0] * Math.cos(b[2] * x + b[3] * z - b[4] * t + b[5]); y += s * kind[c]; } return y * W.amp; };

  // ---- what moves on the water moves it: height, its speed, foam, on a square round you
  const max = 24, cell = size / field, P0 = [], P1 = [], list = []; for (let i = 0; i < max; i++) { P0.push(new THREE.Vector4()); P1.push(new THREE.Vector4()); }
  const mr = () => new THREE.WebGLRenderTarget(field, field, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  let ra = null, rb = null, cx = 0, cz = 0, quiet = 1e9, left = 0;
  const rip = raw({ tex: { value: null }, off: { value: new THREE.Vector2() }, mid: { value: new THREE.Vector2() }, num: { value: 0 }, P0: { value: P0 }, P1: { value: P1 }, dt: { value: 1 / 60 } }, `uniform sampler2D tex; uniform vec2 off, mid; uniform int num; uniform vec4 P0[${max}], P1[${max}]; uniform float dt; out vec4 o;
    void main() { const float e = ${f(1 / field)}, C = ${f(cell)}; vec2 v0 = gl_FragCoord.xy * e, u = v0 + off; vec4 c = texture(tex, u), l = texture(tex, u - vec2(e, 0.0)), r = texture(tex, u + vec2(e, 0.0)), d = texture(tex, u - vec2(0.0, e)), t = texture(tex, u + vec2(0.0, e));
      if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) c = l = r = d = t = vec4(0.0);
      float lap = (l.x + r.x + d.x + t.x - 4.0 * c.x) / (C * C), h = c.x, v = c.y + lap * 7.5 * dt, m = mix(c.z, (l.z + r.z + d.z + t.z) * 0.25, 0.1) * (1.0 - 0.11 * dt); vec2 p = mid + (v0 - 0.5) * ${f(size)};
      for (int i = 0; i < ${max}; i++) { if (i >= num) break; vec2 s = P0[i].zw - P0[i].xy, q = p - P0[i].xy; float g = length(q - s * clamp(dot(q, s) / max(dot(s, s), 1e-6), 0.0, 1.0)) / P1[i].x, k = exp(-g * g * 2.0); v -= P1[i].y * k * (1.0 - g * g); m = max(m, P1[i].z * smoothstep(1.5, 0.2, g)); }
      v *= 1.0 - 0.6 * dt; h = (h + v * dt) * (1.0 - 0.3 * dt); vec2 b = min(v0, 1.0 - v0); float in01 = smoothstep(0.0, 0.05, min(b.x, b.y)); o = vec4(clamp(h, -0.8, 0.8) * in01, clamp(v, -6.0, 6.0) * in01, m * in01, 1.0); }`);
  W.drop = (x, z, r = 0.3, power = 1, foam = 0) => { list.push([x, z, x, z, Math.max(r, cell * 1.7), power * 4, foam]); };
  W.wake = (x, z, vx, vz, width = 1.8, dt = 1 / 60) => { const v = Math.hypot(vx, vz); if (v < 0.15) return; list.push([x - vx * dt, z - vz * dt, x, z, Math.max(width * 0.5, cell * 1.4), Math.min(4, 0.22 * v) * Math.min(1.4, 0.5 + width * 0.35), width > 1 ? Math.min(1, Math.max(0, (v - 1.5) / 5)) : 0]); };
  const move = (dt, e) => { const near = list.filter(s => Math.abs(s[2] - e.x) < size / 2 && Math.abs(s[3] - e.z) < size / 2); list.length = 0; quiet = near.length ? 0 : quiet + dt; const rc = RIP.uRipC.value;
    if (quiet > 26) { rc.w = 0; return; } const fresh = !ra || !rc.w; if (!ra) { ra = mr(); rb = mr(); }
    const X = Math.round(e.x / cell) * cell, Z = Math.round(e.z / cell) * cell; let ox = fresh ? 9 : (X - cx) / size, oz = fresh ? 9 : (Z - cz) / size; cx = X; cz = Z; left = Math.min(left + dt, 3 / 60);
    near.sort((p, q) => Math.hypot(p[2] - e.x, p[3] - e.z) - Math.hypot(q[2] - e.x, q[3] - e.z)); const m = rip.uniforms, k = Math.min(max, near.length); for (let i = 0; i < k; i++) { const s = near[i]; P0[i].set(s[0], s[1], s[2], s[3]); P1[i].set(s[4], s[5], s[6], 0); } m.mid.value.set(cx, cz);
    keep(() => { let first = true; while (left >= 1 / 60 || (first && (k || ox || oz))) { m.num.value = first ? k : 0; m.off.value.set(ox, oz); m.dt.value = left >= 1 / 60 ? 1 / 60 : 1e-5; m.tex.value = ra.texture; draw(rip, rb); [ra, rb] = [rb, ra]; left = Math.max(0, left - 1 / 60); ox = oz = 0; first = false; } }); RIP.uRip.value = ra.texture; rc.set(cx, cz, size, 1 / field); };
  W.update = (dt, camera, wind = 1) => { T.value += dt; W.wind += (Math.min(2.4, wind) - W.wind) * Math.min(1, dt * 0.5); move(dt, camera.position); if (W.awake > 0) { W.awake--; keep(half ? across : along); half ^= 1; } };
  W.dispose = () => { for (const t of [A, B, ...out, ra, rb]) t && t.dispose(); tex0.dispose(); for (const m of [grow, fly, lay, rip]) m.dispose(); };
  W.compute(); return W;
}

// a standard or physical material becomes this water: its shape, its foam, its shine. amount: GLSL of the world point wP, how much of the waves reaches here
export function applyWaves(mat, W, kind = WATERS.pool, { amount = '1.0', foam = [0.86, 0.89, 0.88] } = {}) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey, U = W.U(kind); mat.userData.waves = U;
  mat.onBeforeCompile = (sh, r) => { if (was) was.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWvP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWvP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWvP;\n#define WV_N ${W.n}.0\n${WAVES_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec2 wP = vWvP.xz; vec4 wW = waves(wP), wR = ripples(wP); { float wA = ${amount}; wW *= vec4(vec3(wA), wA * wA); } diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${foam.join()}), wR.w * 0.85);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(waveRough(roughnessFactor, wW.w), 0.75, wR.w);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(waveNormal(wW.yz + wR.yz, normalize(cameraPosition - vWvP)), 0.0)).xyz);'); };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|waves2' + amount; mat.needsUpdate = true; return mat;
}
