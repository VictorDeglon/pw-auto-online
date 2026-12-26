// the page tools/world/matview.mjs draws (see there)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { smoothPanels } from '/src/smooth.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSky } from '/src/sky.js';
import { createSkyEnv } from '/src/skyenv.js';
import { createPatina, STYLES } from '/src/patina.js';
import { createPost } from '/src/post.js';
import { createBldKit } from '/src/world/bldkit.js';
import { createLamps } from '/src/world/lamps.js';
import { createNightLights } from '/src/nightlights.js';
const { w, h, car, plain } = window.VIEW, renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1500);
renderer.setSize(w, h); document.body.appendChild(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const POST = createPost(THREE, renderer, camera, 3, { msaa: 4 }), SKY = createSky(THREE), U = SKY.U; scene.add(SKY.mesh);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.6), hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8a7b5a, 0.36); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 }); scene.add(sun, sun.target, hemi);
const ENV = createSkyEnv(THREE, renderer, SKY, 256); scene.environment = ENV.texture; const PAT = plain ? null : createPatina(THREE, { url: '/assets/pbr/', reach: 28, aniso: 8 });
const wear = await new THREE.TextureLoader().loadAsync('/assets/pbr/wear.webp'); wear.wrapS = wear.wrapT = THREE.RepeatWrapping; wear.anisotropy = 8;
const std = o => new THREE.MeshStandardMaterial(o), add = (g, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
add(new THREE.BoxGeometry(16, 3.8, 0.3), std({ color: 0xd9cdb8, roughness: 0.92 }), 0, 1.9, -0.15); add(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), std({ color: 0x8f8a80, roughness: 0.93 }), 0, 0, 0);
// the materials, each as a ball on a box with soft corners
const LOOK = { chrome: { color: 0xe8ecef, roughness: 0.1, metalness: 1 }, steel: { color: 0xc4c8cc, roughness: 0.34, metalness: 0.95 }, galv: { color: 0xa9aeb2, roughness: 0.5, metalness: 0.7 }, metalpaint: { color: 0x2f5d46, roughness: 0.45, metalness: 0.35 }, carpaint: { color: 0x7a1418, roughness: 0.38, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 },
  plastic: { color: 0x23272d, roughness: 0.38 }, paint: { color: 0xe4e0d4, roughness: 0.6 }, rough: { color: 0xa79c8c, roughness: 0.93 }, glass: { color: 0x10161a, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.5 } };
Object.keys(LOOK).forEach((k, i) => { const o = LOOK[k], m = o.clearcoat ? new THREE.MeshPhysicalMaterial(o) : std(o), x = -6.4 + i * 1.6; add(new RoundedBoxGeometry(0.8, 0.8, 0.8, 4, 0.035), m, x, 0.4, 2.4, 0.35); add(new THREE.SphereGeometry(0.34, 64, 40), m, x, 1.14, 2.4); });
// the lamps on the wall, and what they throw on it
const night = { value: 0 }, time = { value: 0 }, KIT = createBldKit(scene, { reach: () => 200, wear: { value: wear }, night, time }), W = { coach: 'wash0', spanish: 'wash0', updown: 'wash1', barn: 'wash2', jelly: 'wash0', sign: 'wash2', pack: 'wash2' }, it = [];
Object.keys(W).forEach((k, i) => { for (const hi of ['lamp-' + k, W[k]]) it.push({ k: null, hi, x: -7 + i * 2 + 0.013, y: k === 'pack' || k === 'sign' ? 2.5 : 1.9, z: 0.003, ry: 0, sx: 1, sy: 1, sz: 1, c: 0xffffff }); }); KIT.add({ cx: 0, cz: 0, drawn: true }, [], () => it);
// two street lamps: one of each kind, where their districts have them
const list = [], L = createLamps(THREE, std({ color: 0x9aa0a0, roughness: 0.55, metalness: 0.6, vertexColors: false }), { wear: { value: wear }, scene }); scene.traverse(() => { });
for (const [x, z, rot] of [[-9, 6, 0.6], [9, 6, -0.6]]) list.push({ x, y: 0, z, rot }); const NL = createNightLights(THREE, scene, 4, { lamps: L });
// a car, painted as the game paints it (index.html sfMaterial)
if (car !== 'none') try { const g = (await new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/')).loadAsync('/assets/sf/car/' + car)).scene, bb = new THREE.Box3().setFromObject(g), s = bb.getSize(new THREE.Vector3()), k = 4.6 / Math.max(s.x, s.z); g.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (!plain) { o.geometry = smoothPanels(THREE, o.geometry); } const f = m => m.name === 'Body' ? new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, color: 0x8c1a1c, roughness: 0.38, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }) : /^Glass_/.test(m.name) ? new THREE.MeshPhysicalMaterial({ color: 0x0a0d10, roughness: 0.02, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 1.3, transparent: true, opacity: 0.86 }) : m; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); });
  g.scale.setScalar(k); g.rotation.y = 0.9; g.position.set(3, -bb.min.y * k, 7); scene.add(g); } catch (e) { console.warn('no car', e.message); }
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
if (PAT) await PAT.ready;
window.shoot = async (px, py, pz, tx, ty, tz, hour = 14, wet = 0, fov = 50) => { // the light of the hour, as index.html's updateWeather has it
  const t0 = performance.now(), ph = (hour - 6) / 12 * Math.PI, d = new THREE.Vector3(Math.cos(ph), Math.sin(ph) * 0.94, Math.sin(ph) * 0.34).normalize(), sy = d.y, day = sm(-0.08, 0.25, sy), dusk = Math.exp(-sy * sy * 40), n = 1 - day, top = mix(0x05070f, 0x2f6fc4, day).lerp(new THREE.Color(0x5a4a78), dusk * 0.5), hor = mix(0x141a28, 0xb8d2ea, day).lerp(new THREE.Color(0xf0a468), dusk * 0.8), cloud = wet * 0.7; SKY.celestial('2026-06-12', hour, ph);
  const g = mix(0x20242c, 0x9aa4ae, day); top.lerp(g, cloud); hor.lerp(g, cloud); U.top.value.copy(top); U.horizon.value.copy(hor); U.sunDir.value.copy(d); U.cloud.value = cloud; U.night.value = n; U.dusk.value = dusk * (1 - cloud); U.sunCol.value.setRGB(1, 0.85 - dusk * 0.3, 0.6 - dusk * 0.3); if (SKY.air) SKY.air(sy, 1, 0.5, 0);
  const ld = sy > -0.03 ? d : new THREE.Vector3(0.2, 1, 0.35).normalize(); sun.position.copy(ld).multiplyScalar(50); sun.target.position.set(0, 0, 3); sun.position.z += 3; sun.intensity = (day * 3.6 + n * 0.14) * (1 - cloud * 0.72); sun.color.setRGB(1, 0.92 - dusk * 0.32, 0.82 - dusk * 0.55).lerp(new THREE.Color(0x9fb8e8), n);
  hemi.intensity = ((0.12 + day * 1.08) + n * 0.25) * (1 - 0.7 * Math.min(1, day * 2)); ENV.diffuse = 0.34 + 0.56 * cloud; const l = 0.5 * day + 0.02; ENV.setGround(new THREE.Color(l * 0.5, l * 0.45, l * 0.36), new THREE.Color(l * 0.8, l * 0.76, l * 0.66), hor); ENV.refresh();
  renderer.toneMappingExposure = 0.95 + n * 0.6; night.value = sm(0.15, 0.6, n); time.value = 40 + hour; if (PAT) PAT.wet.value = wet; L.day(night.value, 40 + hour, 0);
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); KIT.update(px, pz, 1); const near = (x, z, r) => list.filter(p => Math.hypot(p.x - x, p.z - z) < r); L.dirty(); L.around(px, pz, near); NL.update(camera, n, near, 0.1, 40 + hour, 0);
  for (let i = 0; i < 3; i++) { NL.update(camera, n, near, 0.5, 40 + hour, 0); POST.render(scene, camera, night.value); } const q = new Uint8Array(4); renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, q); return { ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls }; };
window.ready = { styles: Object.keys(STYLES).length, plain };
