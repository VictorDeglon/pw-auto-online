// the page tools/nature/natureview.mjs draws (see there)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { growOne, growShrubs } from '/src/nature/proctrees.js';
import { packNear } from '/src/nature/packnear.js';
import { Vegetation, natureUniforms, skirtMaterial } from '/src/nature/vegetation.js';
import { createSkirts } from '/src/nature/skirts.js';
import { TINT } from '/src/nature/placement.js';
import { loadGround, groundPatch, setGroundLand } from '/src/nature/ground.js';
import { GroundCover, loadCards } from '/src/nature/groundcover.js';
import { grassCard } from '/src/nature/phplants.js';
import { planLakes, lakeWater } from '/src/world/lakes.js';
import { createGrab } from '/src/world/waterfx.js';
import { createWater } from '/src/world/water.js';
import { patchSkyLight } from '/src/skyenv.js';
patchSkyLight(THREE).DIFF.value = 0.34; // (the sky's light as the game has it at noon: src/skyenv.js, index.html updateAtmos)
const { w, h, sp } = window.VIEW, scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(w, h); document.body.appendChild(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// the frame as src/post.js has it: drawn into a target with depth, then toned onto the screen
const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
const out = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, depthTest: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(t, u).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); out.frustumCulled = false; const oscene = new THREE.Scene(); oscene.add(out);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
// sun, sky, and the sky as an environment
const sunDir = new THREE.Vector3(), sun = new THREE.DirectionalLight(0xfff0dc, 3.6), dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: sunDir } }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 p; uniform vec3 s; void main() { vec3 d = normalize(p); float y = max(d.y, 0.0); vec3 c = mix(vec3(0.62, 0.74, 0.88), vec3(0.09, 0.22, 0.52), pow(y, 0.55)); if (d.y < 0.0) c = vec3(0.2, 0.17, 0.12); float k = max(dot(d, s), 0.0); c += vec3(1.0, 0.85, 0.6) * (pow(k, 40.0) * 0.5 + pow(k, 1500.0) * 40.0); gl_FragColor = vec4(c, 1.0); }' }));
scene.add(dome, sun, sun.target, new THREE.HemisphereLight(0xdde4ea, 0xbdb29b, 0.36)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 220 });
const pm = new THREE.PMREMGenerator(renderer), env = new Map(), U = natureUniforms(THREE); U.uNear.value = 400; U.uWind.value = 1;
// the land: flat turf, rising behind the pond; the pond as the game cuts it
const natural = (x, z) => 20 + (z < -40 ? 0.8 * Math.sin(x / 17) + 0.7 : 0.8 * Math.sin(x / 17) * Math.max(0, -z - 20) / 20) + Math.max(0, -z - 95) * 0.28, pond = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, k = 1 + 0.16 * Math.sin(a * 3 + 1); pond.push(Math.cos(a) * 30 * k, -70 + Math.sin(a) * 22 * k); }
const L = planLakes([[0, pond]], natural), land = (x, z) => L.shape(x, z, natural(x, z));
const ground = await loadGround(THREE, renderer), R = 160, N = 400, gm = new THREE.MeshStandardMaterial({ map: photo(), roughness: 1 }), gg = new THREE.PlaneGeometry(R * 2, R * 2, N, N); gg.rotateX(-Math.PI / 2);
{ const P = gg.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, land(P.getX(i), P.getZ(i))); gg.computeVertexNormals(); }
// the height of the mesh itself, as the game asks its own (water laid against the land it is drawn over must agree with it)
function at(x, z) { const P = gg.attributes.position, s = 2 * R / N, u = (x + R) / s, v = (z + R) / s, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N || j >= N) return land(x, z); const a = u - i, b = v - j, y = (p, q) => P.getY(q * (N + 1) + p), h00 = y(i, j), h11 = y(i + 1, j + 1), h01 = y(i, j + 1), h10 = y(i + 1, j); return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); }
// what the aerial photo says: straw, but bare dirt east of x = 14 behind the lawns, scrub west of x = -60
function photo() { const n = 64, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * 320 - 160, z = 160 - (j + 0.5) / n * 320, c = z < -38 && x > 14 ? [0.3, 0.255, 0.215] : z < -38 && x < -60 ? [0.04, 0.045, 0.028] : [0.2, 0.15, 0.08]; d.set([...c.map(v => 255 * v), 255], (j * n + i) * 4); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function solid(c) { const t = new THREE.DataTexture(new Uint8Array([...c.map(v => 255 * v), 255]), 1, 1); t.needsUpdate = true; return t; }
gm.onBeforeCompile = groundPatch(ground, {}); const gmesh = new THREE.Mesh(gg, gm); gmesh.receiveShadow = true; scene.add(gmesh);
// what the cover map says: turf south of z = -38 (a yard to the west, a field to the east), wild grass round the pond
const G = 80, C = new Uint8Array(G * G * 4), D = new Uint8Array(G * G * 4); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = -R + (i + 0.5) * 4, z = -R + (j + 0.5) * 4, k = (j * G + i) * 4, turf = z > -38, d = L.dist(x, z); if (turf) { C[k] = 255; D[k] = x < 0 ? 255 : 0; D[k + 1] = x < 0 ? 0 : 255; D[k + 3] = 255; C[k + 2] = 15; } else if (d > 3 && x > 14) { C[k + 2] = 25; C[k + 3] = 30; } else if (d > 3) { C[k + 2] = 200; C[k + 3] = 190; C[k + 1] = 40; } }
const map = d => { const t = new THREE.DataTexture(d, G, G); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, cover = { tex: map(C), landTex: map(D), x0: -R, z0: -R, sx: 2 * R, sz: 2 * R, mpp: 4 };
setGroundLand(ground, cover.landTex, [-R, -R, 2 * R, 2 * R]);
const gl = new GLTFLoader(), cards = await loadCards(THREE, '/assets/pbr/atlas/', { tall: await grassCard(THREE, gl, renderer, ['grass_medium_01', 'grass_medium_02'], 512, 256, '/assets/nature/polyhaven/').catch(e => null), lawn: await grassCard(THREE, gl, renderer, 'grass_bermuda_01', 512, 256, '/assets/nature/polyhaven/', 46).catch(e => null) });
const GC = new GroundCover(THREE, scene, { ...cover, sx: 2 * R, sz: 2 * R }, at, U, { quality: 1, cards }); GC.shared.uSkyAmb.value.setRGB(0.29, 0.38, 0.52); for (const l of GC.layers) l.U.uCov.value.set(-R - 300, -R - 300, 2 * R + 600, 2 * R + 600);
{ // (the cover map's 300 m of margin, which the grass keeps out of)
  const pad = d => { const n = 230, o = new Uint8Array(n * n * 4); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) for (let k = 0; k < 4; k++) o[((j + 75) * n + i + 75) * 4 + k] = d[(j * G + i) * 4 + k]; const t = new THREE.DataTexture(o, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, a = pad(C), b = pad(D); for (const l of GC.layers) { l.U.uCover.value = a; l.U.uLand.value = b; } }
// the water
const normals = (() => { const N = 128, d = new Uint8Array(N * N * 4), ws = []; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 14; i++) { const m = Math.floor(r() * 13) - 6, n = Math.floor(r() * 13) - 6 || 1; ws.push([m, n, r() * 6.28, 0.9 / (1 + i * 0.3)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, b = 0; for (const [m, n, p, k] of ws) { const c = Math.cos(6.2832 * (m * x + n * y) / N + p) * k; a += c * m * 0.08; b += c * n * 0.08; } const l = Math.hypot(a, b, 1), k = (y * N + x) * 4; d[k] = (-a / l * 0.5 + 0.5) * 255; d[k + 1] = (-b / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const grab = createGrab(THREE, renderer, { steps: 26 }), W = createWater(THREE, scene, { normals, grab, seaLevel: () => -500, groundAt: at, free: () => true }), LW = lakeWater(THREE, scene, L, { WU: W.WU, normals, grab, ground, facets: (bb, f) => { const s = 2 * R / N, P = gg.attributes.position, v = (i, j) => { const k = j * (N + 1) + i; return [P.getX(k), P.getY(k), P.getZ(k)]; }, a = x => Math.max(0, Math.floor((x + R) / s)), b = x => Math.min(N - 1, Math.floor((x + R) / s)); for (let j = a(bb[1]); j <= b(bb[3]); j++) for (let i = a(bb[0]); i <= b(bb[2]); i++) f([v(i, j), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1)], true); } });
{ const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 8).rotateX(-Math.PI / 2), W.pool.water); p.position.set(-24, at(-24, 14) + 0.12, 14); p.updateMatrixWorld(); scene.add(p); } // (a sheet of pool water, for its shader)
// the trees, near models as the game draws them
const lib = { species: new Map() }, veg = { THREE, lib, nearOf: [], near: new Map(), U, opts: {}, scene, order: [] }; for (const k of ['_ensureNear', '_nearMesh']) veg[k] = Vegetation.prototype[k];
let made = 0; const put = (name, geo, mats, sway, spots) => { const rec = { name, sway, lods: [{ geo, mats }] }, i = made++; packNear(THREE, renderer, rec); lib.species.set(name, rec); veg._ensureNear(i, name, false); const m = veg.near.get(i + '/0'), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  m.nAll = m.nSh = m.count = spots.length; spots.forEach(([x, z, s, a], k) => { m.setMatrixAt(k, M.compose(new THREE.Vector3(x, at(x, z) - 0.05, z), q.setFromAxisAngle(Y, a), new THREE.Vector3(s, s, s))); m.setColorAt(k, new THREE.Color(1, 1, 1)); }); m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; };
// species:variant@x/z/scale: a species' trees share a record, as in the game, so the roots and leaves on the ground (skirts.js) find them
veg.inst = new Map(); { const by = new Map(), month = window.VIEW.month || 6; sp.forEach((q, i) => { const [k, at0] = q.split('@'), [name, v] = k.split(':'), [x, z, s] = (at0 || (-12 + i * 6) + '/0/1').split('/').map(Number); if (!by.has(name)) by.set(name, []); by.get(name).push([x, z, s || 1, i * 2.4, +v || 0]); });
  for (const [name, spots] of by) { const rec = { name, sway: 0.012, lods: [] }, si = made++; for (const p of spots) if (!rec.lods[p[4]]) { const T = await growOne(THREE, name, p[4], { base: '/assets/pbr/atlas/', month }); rec.lods[p[4]] = { geo: T.geo, mats: T.mats }; T.geo.computeBoundingBox(); }
    for (let v = 0; v < rec.lods.length; v++) rec.lods[v] = rec.lods[v] || null; rec.w = rec.lods.map(l => l ? l.geo.boundingBox.max.x - l.geo.boundingBox.min.x : 0); packNear(THREE, renderer, rec); lib.species.set(name, rec); veg._ensureNear(si, name, false);
    const a = { n: spots.length, P: new Float32Array(spots.length * 4), S: new Float32Array(spots.length), T: new Uint8Array(spots.length * 4).fill(128) }; veg.inst.set(name, a);
    spots.forEach(([x, z, s, t, v], i) => { a.P.set([x, at(x, z) - 0.05, z, t], i * 4); a.S[i] = s; a.T[i * 4 + 3] = v; });
    rec.lods.forEach((l, v) => { const m = veg.near.get(si + '/' + v); if (!m) return; const mine = spots.filter(p => p[4] === v), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); m.nAll = m.nSh = m.count = mine.length;
      mine.forEach(([x, z, s, t], k) => { m.setMatrixAt(k, M.compose(new THREE.Vector3(x, at(x, z) - 0.05, z), q.setFromAxisAngle(Y, t), new THREE.Vector3(s, s, s))); m.setColorAt(k, new THREE.Color(...(TINT[name] || [1, 1, 1]))); }); m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; }); }
  veg.around = (x, z, r) => { const o = []; for (const [k, a] of veg.inst) for (let i = 0; i < a.n; i++) if (Math.hypot(a.P[i * 4] - x, a.P[i * 4 + 2] - z) < r) o.push([k, i, a.S[i], lib.species.get(k).w[a.T[i * 4 + 3]] * a.S[i], a.P[i * 4], a.P[i * 4 + 2]]); return o; }; }
const SK = createSkirts({ THREE, scene, veg, near: (k, v) => skirtMaterial(THREE, U, lib.species.get(k), v), ground, groundAt: at, open: (x, z) => L.dist(x, z) > 0.3, tended: (x, z) => z > -38 ? 1 : 0, month: window.VIEW.month || 6, q: 1 }); GC.shared.uTrunk.value = SK.trunks;
if (window.VIEW.scrub) { const S = await growShrubs(THREE, renderer, { base: '/assets/pbr/atlas/', raw: true }), all = [...S.sage.list.map((v, i) => ['sage' + i, v]), ...S.chamise.list.map((v, i) => ['chamise' + i, v]), ...S.shrub.list.map((v, i) => ['yard' + i, v])]; // the scrub, then the yards' shrubs: a column of each kind, three deep, nine kinds to a row
  all.forEach(([n, v], i) => put(n, v.geo, v.mats, 0.012, [0, 1, 2].map(k => [-40 - (i % 9) * 3.1 - k * 0.5, -58 - Math.floor(i / 9) * 11 - k * 3.2, 0.9 + ((i * 7 + k * 3) % 5) * 0.05, i + k * 2.1]))); window.scrub = all.map(a => a[0] + ' ' + a[1].geo.index.count / 3); }
window.shoot = (px, pz, up, tx, tz, ty, hour = 15, fov = 55) => {
  const a = (hour - 6) / 12 * Math.PI, c = new THREE.PerspectiveCamera(fov, w / h, 0.1, 2500); sunDir.set(Math.cos(a), Math.max(0.12, Math.sin(a) * 0.85), 0.45).normalize();
  if (!env.has(hour)) { const s = new THREE.Scene(); s.add(dome); env.set(hour, pm.fromScene(s, 0, 1, 3000).texture); scene.add(dome); } scene.environment = env.get(hour);
  c.position.set(px, Math.max(at(px, pz), L.list[0].y - 9) + up, pz); c.lookAt(tx, at(tx, tz) + ty, tz); c.updateMatrixWorld(); const f = new THREE.Vector3(px + (tx - px) * 0.5, at(px, pz), pz + (tz - pz) * 0.5); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(sunDir, 110);
  U.uSunDir.value.copy(sunDir); U.uSunCol.value.copy(sun.color).multiplyScalar(3.6); U.uTime.value = window.VIEW.time || 3; U.uCam.value.copy(c.position); W.update(3, c, { sunDir, sunCol: U.uSunCol.value, night: 0, day: 1, wind: 0.8, rain: 0 }); LW.update(c); SK.update(9, c); while (SK.left()) SK.update(0, c); GC.update(c); GC.view(c);
  renderer.setRenderTarget(rt); renderer.render(scene, c); const n = renderer.info.render.triangles; renderer.setRenderTarget(null); renderer.render(oscene, c); renderer.getContext().finish(); return { n, grab: grab.stats };
};
window.S = { THREE, scene, L, veg, GC, W, LW, SK }; window.ready = { lakes: L.list.map(l => +l.y.toFixed(2)), trees: sp, scrub: window.scrub };
