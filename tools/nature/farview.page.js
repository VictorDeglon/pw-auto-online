// the page tools/nature/farview.mjs draws (see there)
import * as THREE from 'three';
import { PRESETS } from '/src/gfx.js';
import { createSky } from '/src/sky.js';
import { createDaylight } from '/src/daylight.js';
import { createSkyEnv } from '/src/skyenv.js';
import { createAtmosphere } from '/src/atmos.js';
import { createCascades, attachShade, FAR_LAYER } from '/src/cascades.js';
import { createPost } from '/src/post.js';
import { growTrees } from '/src/nature/proctrees.js';
import { Vegetation, natureUniforms, prepare, FAR } from '/src/nature/vegetation.js'; import { loadStrips } from '/src/nature/strips.js';
import { TINT } from '/src/nature/placement.js';
import { patchMirrors } from '/src/rays.js';
import { createLamps } from '/src/world/lamps.js';
import { createNightLights } from '/src/nightlights.js';
const { w, h, gfx, sp, far } = window.VIEW, GFX = PRESETS[gfx], t0 = performance.now(), said = {}, tell = k => { said[k] = Math.round(performance.now() - t0); };
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, stencil: false }); renderer.setSize(w, h); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, w / h, 0.5, 2600); scene.fog = new THREE.Fog(0xbfd4e6, 300, 1500);
patchMirrors(THREE); const ATM = GFX.atmos ? createAtmosphere(THREE) : null;
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8a7b5a, 0.9), sun = new THREE.DirectionalLight(0xfff1d6, 2.2); scene.add(hemi, sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(GFX.shadows, GFX.shadows);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 900 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.08;
const CASC = GFX.csm ? createCascades(THREE, scene, sun, { near: Math.min(2048, GFX.shadows), far: GFX.shadows, ...(GFX.casc || {}) }) : null; if (CASC) CASC.attach(renderer); attachShade(THREE, renderer);
const POST = createPost(THREE, renderer, camera, 3, { msaa: GFX.aa ? GFX.msaa ?? 4 : 0, ao: GFX.ao || 0, dof: GFX.dof || 0, vol: GFX.vol ? { steps: GFX.vol, div: GFX.volDiv || 2, light: () => CASC ? CASC.far : sun } : null });
if (POST.R.sun) { POST.R.sun.near = sun; POST.R.sun.far = CASC ? CASC.far : null; }
const SKYFX = createSky(THREE), DAY = createDaylight(THREE, SKYFX), C = DAY.C; scene.add(SKYFX.mesh); const SKYENV = createSkyEnv(THREE, renderer, SKYFX, GFX.ibl || 128); scene.environment = SKYENV.texture;
const U = natureUniforms(THREE); U.uFar.value = GFX.veg; U.uNear.value = Math.min(90, Math.max(35, GFX.veg / 28)); U.uSamples && (U.uSamples.value = GFX.msaa || 0);
// the street
const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77), tex = (c, a, n = 256, tile = 4) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = 1 - a / 2 + a * rnd(); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, c[k] * v); d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(tile, tile); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const std = (c, a, tile, r = 0.95) => new THREE.MeshStandardMaterial({ map: tex(c, a, 256, tile), roughness: r }), add = (g, m, x, y, z, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; o.layers.enable(FAR_LAYER); scene.add(o); return o; };
const plane = (W, L) => new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
add(plane(2400, 2400), std([128, 116, 78], 0.5, 900), 0, 0, -400, false); const road = std([112, 110, 108], 0.35, 60); add(plane(8, 700), road, 0, 0.02, -310, false); for (const s of [-1, 1]) add(box(1.6, 0.16, 700), std([176, 170, 160], 0.2, 100), s * 5.2, 0.05, -310, false);
const tails = []; { const wall = std([226, 218, 202], 0.08, 3), roof = std([150, 92, 66], 0.4, 8), dark = new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: 0.15, metalness: 0 });
  add(box(9, 3, 14), wall, -15, 1.5, -22); const r = add(new THREE.CylinderGeometry(0.01, 6.4, 2.2, 4, 1).rotateY(Math.PI / 4).scale(1.2, 1, 1.8), roof, -15, 4.0, -22); r.name = 'roof'; for (const z of [-18, -22, -26]) add(box(0.1, 1.2, 1.5), dark, -10.46, 1.7, z, false); add(box(0.6, 0.2, 15), wall, -10.2, 2.95, -22);
  for (const [x, z, c] of [[-3.55, -10.72, 0xff2010], [-2.25, -10.72, 0xff2010]]) { const o = add(box(0.3, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0x300404, emissive: c, emissiveIntensity: 0 }), x, 0.78, z, false); tails.push(o.material); }
  add(box(1.8, 0.75, 4.4), new THREE.MeshPhysicalMaterial({ color: 0xb0100c, roughness: 0.38, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }), -2.9, 0.62, -13); add(box(1.5, 0.6, 2.2), dark, -2.9, 1.25, -13.2); for (const z of [-11.6, -14.4]) for (const x of [-3.7, -2.1]) add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 20).rotateZ(Math.PI / 2), dark, x, 0.33, z);
  for (let k = 0; k < 16; k++) add(box(0.09, 1.1, 0.09), std([140, 112, 84], 0.3, 1), 7.2, 0.55, -8 - k * 1.6); for (const y of [0.45, 0.95]) add(box(0.05, 0.12, 25), std([140, 112, 84], 0.3, 4), 7.2, y, -20); }
const LAMPS = createLamps(THREE, new THREE.MeshStandardMaterial({ color: 0x9aa0a0, roughness: 0.5, metalness: 0.6 }), {}), posts = [-6, -36, -66, -96, -136, -176, -216].map((z, i) => ({ x: i % 2 ? -4.7 : 4.7, y: 0.13, z, rot: i % 2 ? Math.PI / 2 : -Math.PI / 2 })), lampM = []; { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,220,160,1)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const glow = LAMPS.mat.glow(new THREE.CanvasTexture(c)), m4 = new THREE.Matrix4();
  for (const [g2, m] of [[LAMPS.geo.pole, LAMPS.mat.pole], [LAMPS.geo.head, LAMPS.mat.head], [LAMPS.geo.glow, glow], [LAMPS.geo.halo, LAMPS.mat.halo]]) { const o = new THREE.InstancedMesh(g2, m, posts.length); posts.forEach((p, i) => o.setMatrixAt(i, m4.makeRotationY(p.rot).setPosition(p.x, p.y, p.z))); o.frustumCulled = false; o.castShadow = m === LAMPS.mat.pole; o.receiveShadow = o.castShadow; o.layers.enable(FAR_LAYER); scene.add(o); lampM.push(o); } lampM.glow = glow; }
const NL = createNightLights(THREE, scene, 4, { lamps: LAMPS, moths: false }), near = (x, z, r) => posts.filter(p => Math.hypot(p.x - x, p.z - z) < r).map(p => ({ ...p })), night3 = new THREE.Vector3(0.2, 1, 0.35).normalize();
tell('street');
// the trees: every kind at every distance, on both sides
Object.assign(FAR, GFX.far, far); if (!FAR.whole) await loadStrips(THREE, '/assets/nature/'); // (--far '{"whole":true}': square cards, as before)
const all = ['oak', 'olive', 'scruboak', 'slender', 'cypress', 'jacaranda', 'eucalyptus', 'palm_fan', 'palm_date', 'palm_queen', 'pepper', 'citrus', 'avocado', 'pine', 'sycamore', 'willow', 'arroyo', 'birch', 'crape', 'sapling', 'chapbig', 'chap'];
const lib = { species: await growTrees(THREE, renderer, '/assets/pbr/atlas/', { skip: new Set(all.filter(k => !sp.includes(k))), detail: { medium: 0.8 }[gfx] || 1, month: 6 }) }; tell('grown');
await prepare(THREE, renderer, lib.species.values()); tell('ready');
const veg = new Vegetation(THREE, lib, scene, U, { farLayer: FAR_LAYER }), HT = { eucalyptus: 22, oak: 11, pepper: 9, sycamore: 15, jacaranda: 10, crape: 5, pine: 20, olive: 7 };
{ let k = 0; for (const s of [-1, 1]) for (const [d, x] of [[9, 9], [20, 10], [33, 9.5], [46, 11], [60, 9], [76, 10], [92, 12], [110, 9], [130, 10], [155, 12], [180, 9], [210, 11], [245, 10], [285, 13], [330, 10], [380, 12], [440, 10], [510, 12], [590, 10]]) {
  const name = sp[(k * 5 + (s > 0 ? 2 : 0)) % sp.length], V = lib.species.get(name); k++; if (s < 0 && d > 12 && d < 34) continue; const v = k % V.variants.length, S = (HT[name] || 10) / V.variants[v].height * (0.85 + 0.3 * rnd()), t = TINT[name] || [1, 1, 1], b = 0.92 + 0.16 * rnd(); veg.add(name, s * x, -0.05, -d, rnd() * 6.28, S, v, [t[0] * b, t[1] * b, t[2] * b]); }
  for (let q = 0; q < 240; q++) { const name = sp[q % sp.length], V = lib.species.get(name), v = q % V.variants.length, a = (rnd() - 0.5) * 2.2, d = 180 + rnd() * 700; if (Math.abs(Math.sin(a) * d) < 24) continue; const t = TINT[name] || [1, 1, 1]; veg.add(name, Math.sin(a) * d, -0.05, -Math.cos(a) * d, rnd() * 6.28, (HT[name] || 10) / V.variants[v].height * (0.8 + 0.4 * rnd()), v, t); } }
veg.flush();
const low = new THREE.Vector3(), weather = { cloud: 0.06, rain: 0, fog: 0, haze: 0, storm: 0 }, sunDir = new THREE.Vector3(), vegHemi = { color: new THREE.Color(), groundColor: new THREE.Color(), intensity: 1 }, c1 = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color(), hz = new THREE.Color(), sky = new THREE.Color(), GA = new THREE.Color('#6a5640');
function light(hour, dt) { // index.html updateWeather and updateAtmos, for a clear day
  const ph = (hour - 6) / 12 * Math.PI; sunDir.set(Math.cos(ph), Math.sin(ph) * 0.94, Math.sin(ph) * 0.34).normalize(); const L = DAY.sky(sunDir, weather); sunDir.y < -0.03 && (low.copy(sunDir), sunDir.copy(night3)); DAY.lamps(sun, hemi, weather, {}); scene.fog.color.copy(L.hor).lerp(c1.set('#e98a52'), SKYFX.U.dusk.value * 0.35); scene.fog.far = GFX.view; scene.fog.near = GFX.view * 0.5; POST.U.uDusk.value = SKYFX.U.dusk.value;
  vegHemi.color.copy(hemi.color); vegHemi.groundColor.copy(hemi.groundColor); vegHemi.intensity = hemi.intensity; SKYENV.diffuse = DAY.ambient(hemi, weather);
  sky.copy(L.hor).lerp(L.top, 0.4).multiplyScalar(Math.PI * 0.85); c1.copy(sun.color).multiplyScalar(sun.intensity * Math.max(sunDir.y, 0) * 0.52).add(sky).multiply(GA).multiplyScalar(1 / Math.PI); c2.copy(c1).lerp(L.hor, 0.35); SKYENV.setGround(c1, c2, L.hor);
  if (ATM) { const fc = scene.fog.color, l = fc.r * 0.2126 + fc.g * 0.7152 + fc.b * 0.0722; hz.copy(fc).lerp(sky.setScalar(l), 0.12); c3.copy(fc).lerp(L.top, 0.3 + 0.12 * L.day); c1.copy(sun.color).multiplyScalar(sun.intensity * 0.12); const D = SKYFX.U.dusk.value;
    ATM.update({ sunDir, sunCol: c1, haze: hz, air: c3, hazeDensity: 0.00026 + D * 0.0003, hazeScale: 150, airDensity: 0.0002, glow: 1 + 0.35 * D, mieG: 0.72 + D * 0.08, clear: 60, bank: ATM.weather(dt, { fog: 0, rain: 0, haze: 0, cloud: weather.cloud, dawn: 0, dusk: D, night: L.night }, camera.position.x, camera.position.z, () => 0, { x: 0.9, z: 0.4, speed: 3 }, hz, C.hazeHor) }); }
  const VOL = POST.R && POST.R.VOL; if (VOL) { const V = VOL.U, gold = SKYFX.U.dusk.value; V.uMed.value.set(0.0005 + 0.0015 * gold, 1 / (30 + 25 * gold), -6, CASC ? CASC.reach || 230 : 120); V.uSunDir.value.copy(sunDir); V.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity); V.uAmb.value.copy(hz).multiplyScalar(0.32); V.uG.value = 0.7 + 0.12 * gold; }
  const f = camera.position; sun.position.set(f.x + sunDir.x * 300, sunDir.y * 300 + 20, f.z + sunDir.z * 300); sun.target.position.set(f.x, 0, f.z); if (CASC) CASC.update(camera, sunDir); if (POST.R.sun) { POST.R.sun.dir.copy(sunDir); POST.R.sun.k = Math.min(1, sun.intensity / 2.4); } LAMPS.day(L.night, 100, 0.15); lampM.glow.opacity = L.night * 0.35; NL.update(camera, L.night, near, 1, 100); for (const m of tails) m.emissiveIntensity = (S.tail ?? 6) * (0.25 + L.night);
  const v = new THREE.Vector3().copy(camera.position).addScaledVector(sunDir, 3000).project(camera), off = Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 1); POST.U.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, (v.z < 1 ? 1 : 0) * Math.max(0, 1 - off * 1.4) * Math.min(1, Math.max(0, (sunDir.y + 0.02) / 0.14)));
  POST.U.uCloudSh.value.w = 0; renderer.toneMappingExposure = 0.95 + L.night * 0.6; }
window.S = {}; let was = null; window.shoot = (px, up, pz, tx, ty, tz, hour = 15, fov = 56) => { const t1 = performance.now(); camera.fov = fov; camera.position.set(px, up, pz); camera.lookAt(tx, ty, tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  light(hour, 0.1); if (was !== hour) { SKYENV.refresh(); was = hour; } for (let k = 0; k < 3; k++) { light(hour, 0.016); veg.update(k ? 0.016 : 3, camera, sun, vegHemi); veg.follow(k ? 0.016 : 3, camera); if (k === 1 && POST.R) POST.R.reset(); POST.render(scene, camera, DAY.L.night); } renderer.getContext().finish();
  return { ms: Math.round(performance.now() - t1), tris: renderer.info.render.triangles, ev: POST.debug().ev, sun: +sun.intensity.toFixed(2), hemi: +hemi.intensity.toFixed(2) }; };
window.S = { wet: k => { road.roughness = 0.9 - 0.72 * k; road.color.setScalar(1 - 0.35 * k); }, THREE, scene, camera, renderer, sun, hemi, POST, DAY, SKYENV, CASC, veg, U, lib }; window.ready = said;
