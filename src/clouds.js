// Clouds with depth. A slab of air from BASE to BASE + THICK metres up, filled from tiling 3D noise and lit by marching
// toward the sun: the method Guerrilla Games published for Horizon Zero Dawn (A. Schneider, "The Real-time Volumetric
// Cloudscapes of Horizon: Zero Dawn", SIGGRAPH 2015), written here from the paper for WebGL 2.
//
// They would cost too much drawn straight into the picture, and don't need to be: clouds are kilometres away, so the
// whole sky changes slowly. They're drawn into a map of the sky (half a sphere, folded into a square) a tile a frame,
// and the sky dome (src/sky.js) looks them up. Each map remembers where and when it was made; looking it up slides it to
// where the wind and you have gone since, and the last two maps are mixed, so nothing jumps when a new one is done.
// The same clouds cast the shadows that cross the ground (a second small map, seen from below; src/post.js).
//   const C = createClouds(THREE, renderer, SKYFX, { size, tiles, steps })
//   C.update(dt, camera)     every frame: one tile       C.hurry()   the weather jumped: catch up in a few frames
//   C.shadow = { tex, uC }   for post.js: uC = centre x, z of the map in the world now, its width in metres, 1 when ready
const BASE = 1400, THICK = 1500, WIND = [8.5, 3.6], SHW = 18000; // metres; metres a second (the onshore breeze); the shadow map's width

const HEAD = /* glsl */`
precision highp float; precision highp sampler3D;
float sat(float x) { return clamp(x, 0., 1.); }
float remap(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }`;

const NOISE = /* glsl */`${HEAD}
varying vec2 vUv; uniform float uZ, uKind;
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973) + .137); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float worley(vec3 p, float f) { // 1 at a cell's centre, falling to 0 between: tiles every 1 (f cells)
  p *= f; vec3 i = floor(p), u = p - i; float m = 1.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 c = vec3(x, y, z), o = h3(mod(i + c, f) + f); vec3 r = c + o - u; m = min(m, dot(r, r)); }
  return 1. - sqrt(m); }
float grad(vec3 p, float f) { // gradient noise, -1..1
  p *= f; vec3 i = floor(p), u = p - i, w = u * u * u * (u * (u * 6. - 15.) + 10.);
  #define G(o) dot(h3(mod(i + o, f) + f * 1.7) * 2. - 1., u - o)
  return mix(mix(mix(G(vec3(0, 0, 0)), G(vec3(1, 0, 0)), w.x), mix(G(vec3(0, 1, 0)), G(vec3(1, 1, 0)), w.x), w.y), mix(mix(G(vec3(0, 0, 1)), G(vec3(1, 0, 1)), w.x), mix(G(vec3(0, 1, 1)), G(vec3(1, 1, 1)), w.x), w.y), w.z); }
float wf(vec3 p, float f) { return worley(p, f) * .625 + worley(p, f * 2.) * .25 + worley(p, f * 4.) * .125; }
void main() {
  vec3 p = vec3(vUv, uZ);
  if (uKind > .5) { gl_FragColor = vec4(wf(p, 2.), wf(p, 4.), wf(p, 8.), 1.); return; }
  float n = 0., a = 1., f = 4.; for (int i = 0; i < 5; i++) { n += a * grad(p, f); f *= 2.; a *= .55; }
  float pf = abs(mix(1., n, .5) * 2. - 1.), g = wf(p, 4.); // billowy: gradient noise folded over, then swelled by the cells
  gl_FragColor = vec4(sat(remap(pf, 0., 1., g, 1.)), g, wf(p, 8.), wf(p, 16.));
}`;

const FIELD = /* glsl */`${HEAD}
uniform sampler3D tShape, tDetail; uniform vec3 uCam, uSunD; uniform vec2 uWindO; uniform float uCov, uT;
const float R2 = 12742000.; // twice the Earth's radius
float alt(vec3 p) { return p.y + dot(p.xz, p.xz) / R2; } // height above the ground, over the curve (p from the camera's foot)
float weather(vec2 q) { return texture(tShape, vec3(q / 26000., .31 + uT * .00012)).g * .8 + texture(tShape, vec3(q.yx / 9700., .77)).g * .2; } // (more of the small one leaves single balls of cloud about the sky)
float cloudAt(vec3 p, bool fine) { // extinction a metre
  float hf = (alt(p) - ${BASE.toFixed(1)}) / ${THICK.toFixed(1)}; if (hf <= 0. || hf >= 1.) return 0.;
  vec3 q = vec3(p.xz + uCam.xz - uWindO, hf * ${THICK.toFixed(1)}).xzy; q.xz += hf * 260.; // the tops lean downwind
  // the weather: where there's cloud at all, in patches some kilometres across
  float w = weather(q.xz);
  // (few clouds: small patches, each a whole cloud inside a narrow edge, not scraps of big ones)
  // (its outline swells and pinches with the billows, a metre up from the foot more than at it, and narrows toward the top: cut straight up it was a marshmallow)
  float lo = .86 - uCov * .92, few = 1. - smoothstep(.2, .5, uCov); if (w + .12 + .03 * few < lo) return 0.;
  if (few > 0.) { const vec2 o = vec2(1500., 0.); float a = (weather(q.xz + o) + weather(q.xz - o) + weather(q.xz + o.yx) + weather(q.xz - o.yx)) * .25; w += few * min(0., (a + .12 - lo) * 4. + 0.03); // (a scrap with clear sky 800 m to every side of it is no cloud: it goes)
    vec3 l = texture(tShape, q * vec3(1., .8, 1.) / 2700. + .37).gba; float b = l.x * .6 + l.y * .4 - .5; w += few * ((b > 0. ? b * .12 : b * .24) * smoothstep(0., .12, hf) + .012 - .05 * hf); } // (inward more than out: swelling out it left balls of cloud all about)
  float e0 = smoothstep(lo, lo + mix(.11, .32, sat(uCov * 1.8)), w + .12), c = e0 * mix(.74, .97, uCov); if (c <= .01) return 0.;
  // cumulus: flat feet, round shoulders, the bigger the cover the taller; an overcast is a thick low deck
  // (its top comes down to nothing at the patch's edge: a dome; held at half height there it ended in walls, a loaf in the sky)
  float top = mix(.05 + .95 * e0 * (1.6 - .6 * e0), .5, smoothstep(.75, .95, uCov)), g = smoothstep(0., .05, hf) * (1. - smoothstep(top * .35, top, hf));
  vec4 n = texture(tShape, q * vec3(1., .62, 1.) / 6100.); // (stretched upward: a cloud stands on its foot, it isn't a pile of slices)
  float b = sat(remap(n.r, (n.g * .625 + n.b * .25 + n.a * .125) - 1., 1., 0., 1.)) * g;
  b = sat(remap(b, 1. - c, 1., 0., 1.)) * c; if (b <= 0.) return 0.;
  if (fine) { // eaten away at the edges: wisps at the foot, cauliflower above
    vec3 e = texture(tDetail, q / 780. + vec3(0., uT * .004, 0.)).rgb; vec3 e2 = texture(tDetail, q.zxy / 237. + vec3(uT * .007, 0., .4)).rgb; float d = (e.r * .625 + e.g * .25 + e.b * .125) * .68 + (e2.r * .7 + e2.g * .3) * .32; // (lumps 200 m across, and smaller ones on them)
    b = sat(remap(b, mix(1. - d, d, sat(hf * 6.)) * mix(.66, .56, e0), 1., 0., 1.)) * 1.25; } // (deeper at the rim)
  return b * .05 * mix(.6, 1.3, hf);
}`;

const SKYMAP = /* glsl */`${FIELD}
varying vec2 vUv;
uniform vec3 uTop, uHor, uMoonD, uTown; uniform float uNight, uDusk, uMoonK, uRain, uGolden;
float hg(float c, float g) { float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (k * sqrt(k)) * .0796; }
float hit(float y, float h) { float a = (1. - y * y) / R2; return 2. * h / (y + sqrt(y * y + 4. * a * h)); } // how far along the ray it climbs h metres
void main() {
  vec2 t = vUv * 2. - 1., o = vec2(t.x + t.y, t.x - t.y) * .5; vec3 d = normalize(vec3(o.x, max(0., 1. - abs(o.x) - abs(o.y)), o.y));
  float t0 = hit(d.y, ${BASE.toFixed(1)} - uCam.y), t1 = hit(d.y, ${(BASE + THICK).toFixed(1)} - uCam.y); gl_FragColor = vec4(0.);
  if (t0 > 70000.) return;
  float len = min(t1 - t0, 11000.), n = mix(44., float(STEPS), sat(len / 7000.)), dt = len / n;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); // each texel starts a different part of a step in: no rings
  bool day = uSunD.y > -.05; vec3 L = day ? uSunD : uMoonD; L = normalize(vec3(L.x, max(L.y, .06), L.z)); float mu = dot(d, L);
  // the light through the cloud: once scattered, and twice more softer and wider (it has bounced about inside)
  float p0 = mix(hg(mu, -.18), hg(mu, .72), .62), p1 = mix(hg(mu, -.09), hg(mu, .36), .62), p2 = mix(hg(mu, -.04), hg(mu, .18), .62);
  vec3 sun = mix(vec3(1.02, 1., .96), mix(vec3(1., .62, .3), vec3(1., .36, .28), 1. - uGolden), uDusk) * 19.;
  if (!day) sun = vec3(.62, .7, .9) * uMoonK * 3.2; else sun *= 1. - uNight * .9;
  sun *= 1. - .6 * uRain;
  vec3 aT = mix(uHor, uTop, .45) * (1. - .45 * uRain), aB = uHor * .62 * (1. - .4 * uRain); // sky light from above, and what the ground sends back
  vec3 col = vec3(0.); float T = 1., tw = 0., ts = 0.; float x = t0 + dt * j;
  float st = dt, in0 = 0.; // (a small cloud is no wider than a step: from the first bit of one it goes back a step and on in quarters, until it is well out again; in whole steps every cloud was combed upright)
  for (int i = 0; i < STEPS * 2; i++) { if (x > t0 + len || T < .012) break;
    vec3 p = vec3(0., uCam.y, 0.) + d * x; float s = cloudAt(p, st < dt);
    if (st == dt) { if (s > 0.) { x = max(t0, x - dt * .75); st = dt * .25; in0 = x + dt * 1.5; } else x += dt; continue; }
    if (s > 0.) in0 = x + dt; else if (x > in0) { st = dt; x += dt * .5; continue; }
    if (s > 0.) {
      float od = 0., r = 26., last = 0.; for (int k = 0; k < 5; k++) { od += cloudAt(p + L * (last + r * .5), k < 2) * r; last += r; r *= 2.05; }
      float hf = sat((alt(p) - ${BASE.toFixed(1)}) / ${THICK.toFixed(1)});
      vec3 li = sun * (p0 * exp(-od) + .55 * p1 * exp(-od * .4) + .32 * p2 * exp(-od * .13)) * (1. - .55 * exp(-s * 90.)); // the last: thin rims scatter less back
      li += mix(aB, aT, sqrt(hf)) * .8 + uTown * exp(-hf * 5.);
      float e = exp(-s * st); col += T * li * (1. - e); T *= e; tw += x * (1. - e) * T; ts += (1. - e) * T; }
    x += st; }
  if (T > .995) return;
  float dist = ts > 0. ? tw / ts : t0, air = 1. - exp(-dist / 34000.), a = (1. - T) * (1. - smoothstep(38000., 70000., t0));
  col = mix(col, uHor * (1. - T), air); // the air between
  gl_FragColor = vec4(col * (a / max(1. - T, 1e-4)), a);
}`;

const SHADOW = /* glsl */`${FIELD}
varying vec2 vUv;
void main() { // from the foot of the clouds up toward the sun: how much gets through
  vec3 L = normalize(vec3(uSunD.x, max(uSunD.y, .12), uSunD.z)), p = vec3((vUv - .5) * ${SHW.toFixed(1)}, 0.).xzy; p.y = ${BASE.toFixed(1)} - dot(p.xz, p.xz) / R2;
  float od = 0., dt = ${THICK.toFixed(1)} / L.y / 10.; for (int i = 0; i < 10; i++) od += cloudAt(p + L * dt * (float(i) + .5), false) * dt;
  gl_FragColor = vec4(exp(-od * .6), 0., 0., 1.);
}`;

export function createClouds(THREE, renderer, SKYFX, o = {}) {
  const S = o.size || 1024, TN = o.tiles || 6, STEPS = o.steps || 64, U0 = SKYFX.U, CELLS = TN * TN;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const scene = new THREE.Scene(); scene.add(quad); scene.matrixWorldAutoUpdate = false; const cam = new THREE.Camera();
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mk = (fs, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, ...(defines ? { defines } : {}), depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  function draw(m, rt, layer = 0) { const was = renderer.getRenderTarget(), ac = renderer.autoClear, xr = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; quad.material = m; renderer.setRenderTarget(rt, layer); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = xr; }
  // the noise, made once by the card
  const made = []; // (to make again if the card forgets everything)
  function noise(N, kind) {
    const rt = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false }), t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false; t.name = 'clouds:' + (kind ? 'detail' : 'shape');
    const fill = () => { const m = mk(NOISE, { uZ: { value: 0 }, uKind: { value: kind } }); for (let z = 0; z < N; z++) { m.uniforms.uZ.value = (z + 0.5) / N; draw(m, rt, z); } m.dispose(); }; fill(); made.push(fill); return t; }
  const field = { tShape: { value: noise(96, 0) }, tDetail: { value: noise(32, 1) }, uCam: { value: new THREE.Vector3() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uWindO: { value: new THREE.Vector2() }, uCov: { value: 0 }, uT: { value: 0 } };
  const sky = mk(SKYMAP, { ...field, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMoonD: { value: new THREE.Vector3() }, uTown: { value: new THREE.Color() }, uNight: { value: 0 }, uDusk: { value: 0 }, uMoonK: { value: 0 }, uRain: { value: 0 }, uGolden: { value: 1 } }, { STEPS });
  const shad = mk(SHADOW, { ...field });
  const map = (w, type) => { const rt = new THREE.WebGLRenderTarget(w, w, { depthBuffer: false, type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); return { rt, x: 0, z: 0, wx: 0, wz: 0 }; };
  const maps = [0, 1, 2].map(() => map(S, THREE.HalfFloatType)), sh = [0, 1].map(() => map(512, THREE.UnsignedByteType));
  let done = 0, cell = -1, rush = 0, k = 0, t = 0; const wind = new THREE.Vector2(), Q = sky.uniforms;
  // sky.js reads: the older and newer map, how far each has slid since it was made, how much of the newer (x) and whether there are any (y)
  Object.assign(U0, { tCloudA: { value: maps[0].rt.texture }, tCloudB: { value: maps[0].rt.texture }, uCloudO: { value: new THREE.Vector4() }, uCloudK: { value: new THREE.Vector2(0, 0) } });
  const shadow = { tex: { value: sh[0].rt.texture }, uC: { value: new THREE.Vector4(0, 0, SHW, 0) } };
  // what a whole map is made from, fixed at its first tile, so its tiles match
  function begin(camera) {
    const m = maps[2]; m.x = camera.position.x; m.z = camera.position.z; m.wx = wind.x; m.wz = wind.y;
    const cloud = U0.cloud.value, time = U0.time.value, fair = 0.09 * Math.sin(time * 0.0071) + 0.06 * Math.sin(time * 0.0173 + 1.3); // fair weather isn't fixed: cumulus build and thin out over the minutes
    Q.uCam.value.set(m.x, Math.max(0, Math.min(BASE * 0.6, camera.position.y)), m.z); Q.uWindO.value.copy(wind); Q.uT.value = time; { const c = Math.min(1, Math.max(0, cloud + Math.max(0, fair + 0.05) * (1 - cloud))), u = Math.min(1, Math.max(0, (c - 0.6) / 0.3)); Q.uCov.value = c * (0.78 + 0.22 * u * u * (3 - 2 * u)); } // "cloudy" (0.6) keeps blue between its clouds
    Q.uSunD.value.copy(U0.sunDir.value); Q.uMoonD.value.copy(U0.moonDir.value); Q.uTop.value.copy(U0.top.value); Q.uHor.value.copy(U0.horizon.value);
    Q.uNight.value = U0.night.value; Q.uDusk.value = U0.dusk.value; Q.uRain.value = U0.rain.value; const my = Math.min(1, Math.max(0, (U0.moonDir.value.y + 0.05) / 0.15)); Q.uMoonK.value = U0.moonLit.value * my * my * (3 - 2 * my) * U0.night.value;
    Q.uTown.value.setRGB(1, 0.6, 0.36).multiplyScalar(U0.glow.value * U0.night.value * 0.06); Q.uGolden.value = Math.min(1, Math.max(0, U0.sunDir.value.y * 4 + 0.25));
  }
  function tile(i) { const rt = maps[2].rt, a = Math.floor(S / TN), x = i % TN, y = Math.floor(i / TN); rt.scissorTest = true; rt.scissor.set(x * a, y * a, x === TN - 1 ? S - x * a : a, y === TN - 1 ? S - y * a : a); draw(sky, rt); }
  function update(dt, camera) {
    t += dt; wind.x += WIND[0] * dt; wind.y += WIND[1] * dt;
    if (done && Q.uSunD.value.dot(U0.sunDir.value) < 0.985) { rush = 1; cell = -1; } // (the clock jumped, ten degrees of sun or more: last night's clouds would hang dark in the morning)
    for (let n = rush > 0 || !done ? 4 : 1; n > 0; n--) {
      if (cell < 0) { begin(camera); cell = 0; }
      if (cell === CELLS) { // the last step of a round: the shadows, then everything changes over
        const s = sh[1]; s.x = maps[2].x; s.z = maps[2].z; s.wx = maps[2].wx; s.wz = maps[2].wz; draw(shad, s.rt); sh.reverse(); shadow.tex.value = sh[0].rt.texture;
        const [a, b, c] = maps; maps[0] = b; maps[1] = c; maps[2] = a; done++; k = done < 2 || rush > 0 ? 1 : 0; if (rush > 0) rush--; cell = -1; continue; }
      tile(cell++); }
    if (!done) return;
    for (const m of [...maps, ...sh]) if (Math.abs(camera.position.x - m.x) > 3000 || Math.abs(camera.position.z - m.z) > 3000) { m.x = camera.position.x; m.z = camera.position.z; } // carried across the county: the same sky stands over the new place until it's drawn again
    k = Math.min(1, k + 1 / (CELLS + 1));
    const A = done < 2 ? maps[1] : maps[0], B = maps[1], px = camera.position.x, pz = camera.position.z;
    U0.tCloudA.value = A.rt.texture; U0.tCloudB.value = B.rt.texture; U0.uCloudK.value.set(k, Math.min(1, U0.uCloudK.value.y + dt * 2));
    U0.uCloudO.value.set(px - A.x - (wind.x - A.wx), pz - A.z - (wind.y - A.wz), px - B.x - (wind.x - B.wx), pz - B.z - (wind.y - B.wz));
    const s = sh[0]; shadow.uC.value.set(s.x + wind.x - s.wx, s.z + wind.y - s.wz, SHW, 1);
  }
  return { update, shadow, on: true, rebuild: () => { for (const f of made) f(); done = 0; cell = -1; k = 0; U0.uCloudK.value.set(0, 0); shadow.uC.value.w = 0; }, hurry: () => { if (done) { rush = 1; cell = -1; } }, get ready() { return done > 0; }, get rounds() { return done; }, BASE, compile: () => [sky, shad], maps };
}
