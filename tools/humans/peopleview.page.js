// the page tools/humans/peopleview.mjs draws (see there). The light is the game's: src/daylight.js, its two shadow maps, its rays through the picture, as index.html's updateWeather
// sets them on a clear day; and he stands where the game puts him, kilometres from the middle of the map (what is wrong there and not at 0, 0 shows only so).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSky } from '/src/sky.js';
import { createSkyEnv } from '/src/skyenv.js';
import { createPost } from '/src/post.js';
import { createDaylight } from '/src/daylight.js';
import { createCascades } from '/src/cascades.js';
import { patchMirrors } from '/src/rays.js';
const { w, h, plain } = window.VIEW, renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, w / h, 0.5, 2600);
renderer.setSize(w, h); document.body.appendChild(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const POST = createPost(THREE, renderer, camera, 3, { msaa: 4, ao: 10 }), SKY = createSky(THREE), U = SKY.U; scene.add(SKY.mesh);
const AT = new THREE.Vector3(991, 120, -4071), world = new THREE.Group(); world.position.copy(AT); scene.add(world); scene.fog = new THREE.Fog(0xbfd4e6, 1300, 2600);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.6), hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8a7b5a, 0.36); sun.castShadow = true; scene.add(sun, sun.target, hemi);
const CASC = createCascades(THREE, scene, sun, { near: 2048, far: 2048 }), DAY = createDaylight(THREE, SKY), WEATHER = { cloud: 0.05, rain: 0, fog: 0, haze: 0, storm: 0 }, POSTR = POST.R; CASC.attach(renderer); patchMirrors(THREE); if (POSTR) { POSTR.sun.near = sun; POSTR.sun.far = CASC.far; }
const ENV = createSkyEnv(THREE, renderer, SKY, 256); scene.environment = ENV.texture; const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8b7a5e, roughness: 0.95 })); ground.receiveShadow = true; world.add(ground);
let root = null, SHOT = null, info = {}; const who = new THREE.Group(); world.add(who);
const bone = n => root.getObjectByName(n), turn = (n, x, y, z) => { const b = bone(n); if (b) b.rotation.set(x, y, z); };
// the file and the shaders, read anew each time (so a held page can try a change)
window.reload = async () => {
  if (root) { who.remove(root); root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } }); }
  const now = '?t=' + Date.now(), { dress } = await import((window.LOOKS || '/src/people/looks.js') + now), { live } = await import('/src/people/life.js' + now); root = (await new GLTFLoader().loadAsync('/' + window.VIEW.file + now)).scene; who.add(root); let tris = 0, draws = 0, tex = new Set(); const parts = {};
  root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; draws++; tris += parts[o.name] = o.geometry.index.count / 3; o.material.envMapIntensity = 0.5; for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) tex.add(o.material[k].source.data); });
  if (!plain) dress(root); stance(); aim(); window.life = live(root, { seed: 3 });
  return info = { file: window.VIEW.file, tris, parts, draws, textures: tex.size, gpuMB: +([...tex].reduce((s, t) => s + t.width * t.height * 16 / 3, 0) / 1e6).toFixed(1), bones: root.getObjectByProperty('isSkinnedMesh', true).skeleton.bones.length };
};
function stance() { // a quiet one: arms down, weight on one leg
  turn('Bip01_L_UpperArm', 0.06, 0, -0.62); turn('Bip01_R_UpperArm', 0.06, 0, 0.60); turn('Bip01_L_Forearm', -0.18, 0.1, -0.06); turn('Bip01_R_Forearm', -0.22, -0.1, 0.06); turn('Bip01_Head', 0.02, 0.05, 0.025); turn('Bip01_Neck', 0.03, 0.04, 0); turn('Bip01_Spine2', 0, -0.03, -0.012);
  for (const s of ['Left', 'Right']) for (const [f, a] of [['Index', 0.22], ['Middle', 0.3], ['Ring', 0.36], ['Pinky', 0.4]]) for (const i of [1, 2, 3]) turn(`${s}Hand${f}${i}`, 0.05, 0, (s === 'Left' ? -1 : 1) * a * (i === 1 ? 0.7 : 1));
}
// a face held for a picture: face({ smile: 0.5, blink_l: 1 }); run(seconds) lets him live that long
window.face = o => root.traverse(m => { if (m.isMesh && m.morphTargetDictionary) for (const n in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary[n]] = o[n] || 0; });
window.run = (s, fps = 60) => { for (let i = 0; i < s * fps; i++) window.life.update(1 / fps); return JSON.stringify(window.life.shapes); };
let head;
function aim() { who.rotation.y = 0; world.updateMatrixWorld(true); const at = n => bone(n).getWorldPosition(new THREE.Vector3()).sub(AT), eye = at('EyeL'), hand = at('Bip01_R_Hand'); head = at('Bip01_Head');
  SHOT = { chest: [[0, eye.y - 0.10, 0.02], 0.62, 24], face: [[0, eye.y - 0.025, 0.05], 0.33, 18], eye: [[eye.x, eye.y, eye.z], 0.07, 14], mouth: [[0, eye.y - 0.075, eye.z], 0.09, 14], full: [[0, 0.93, 0], 2.05, 30], back: [[0, 0.93, 0], 2.05, 30], hands: [[hand.x, hand.y - 0.07, hand.z], 0.34, 20] }; }
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _sky = new THREE.Color(), _gN = new THREE.Color(), _gF = new THREE.Color(), ALB = new THREE.Color('#6a5640');
function light(hour) { // the hour's sun, sky and reflections, once the camera stands
  const ph = (hour - 6) / 12 * Math.PI, d = new THREE.Vector3(Math.cos(ph), Math.sin(ph) * 0.94, Math.sin(ph) * 0.34).normalize(), { day, night, top, hor } = DAY.sky(d, WEATHER);
  DAY.lamps(sun, hemi, WEATHER, {}); ENV.diffuse = DAY.ambient(hemi, WEATHER); _sky.copy(hor).lerp(top, 0.4).multiplyScalar(Math.PI * 0.85); _gN.copy(sun.color).multiplyScalar(sun.intensity * Math.max(d.y, 0) * 0.52).add(_sky).multiply(ALB).multiplyScalar(1 / Math.PI); _gF.copy(_gN).lerp(hor, 0.35);
  ENV.setGround(_gN, _gF, hor); ENV.refresh(); renderer.toneMappingExposure = 0.95 + night * 0.6; scene.fog.color.copy(hor); POST.U.uDusk.value = U.dusk.value; CASC.update(camera, d); if (POSTR) { POSTR.sun.dir.copy(d); POSTR.sun.k = Math.min(1, sun.intensity / 2.4); }
}
const draw = t0 => { for (let i = 0; i < 3; i++) POST.render(scene, camera, 0); const q = new Uint8Array(4); renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, q); return { ms: Math.round(performance.now() - t0) }; };
window.shoot = async (shot, hour, yaw) => {
  const t0 = performance.now(); who.visible = true; for (const r of row) world.remove(r.g);
  who.rotation.y = THREE.MathUtils.degToRad(yaw + (shot === 'back' ? 180 : 0)); who.updateMatrixWorld(true); const [t, high, fov] = SHOT[shot], c = new THREE.Vector3(...t).applyAxisAngle(new THREE.Vector3(0, 1, 0), who.rotation.y).add(AT), dist = high / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)); camera.fov = fov; camera.near = Math.min(0.5, dist * 0.6); camera.updateProjectionMatrix(); camera.position.set(c.x, c.y + dist * 0.02, c.z + dist); camera.lookAt(c); camera.updateMatrixWorld(); light(hour);
  return draw(t0);
};
// The same person moved by the game's own code (src/humans.js): a row of them, each doing one thing for some seconds: moves('walk@1.4,aim@0,run@4', seconds, hour, yaw, { far, face, skin, up, at, fov }); 'Male_Adult_01=walk@1.4' is somebody else
// a thing: a mode of animHuman ('' none, 'talk', 'dance' ...) or 'once:roll', @ its speed in m/s. far: how many metres off the camera stands (the levels of detail). face: only the head of the first
let H = null, row = [];
window.moves = async (list, secs = 2.3, hour = 15.5, yaw = 0, o = {}) => {
  const t0 = performance.now(), skin = o.skin || 'Hero_Marco'; if (!H) { H = await import('/src/humans.js'); await H.loadHumans({ player: skin, crowd: false }); await H.loadExtraClips(); } const names = list.split(',').map(s => s.includes('=') ? s.split('=')[0] : skin); list = list.split(',').map(s => s.split('=').pop()).join(','); for (const n of new Set(names)) await H.ensureAvatar(n); H.HUMANS.view = { scene, camera }; who.visible = false; for (const r of row) { world.remove(r.g); H.freeHuman(r); }
  const L = list.split(','); row = L.map((s, i) => { const r = H.makeHuman(names[i], {}); r.g.position.x = (i - (L.length - 1) / 2) * 1.15; r.g.rotation.y = THREE.MathUtils.degToRad(yaw); world.add(r.g); return r; });
  const half = L.length * 0.575, asp = w / h, far = o.far || Math.max(half / asp, 1.02) / Math.tan(THREE.MathUtils.degToRad(12)); camera.fov = o.fov || 24; camera.updateProjectionMatrix(); camera.near = 0.5; camera.updateProjectionMatrix(); camera.position.set(AT.x, AT.y + 0.95 + (o.up || 0), AT.z + far); camera.lookAt(AT.x, AT.y + (o.at || 0.95), AT.z); camera.updateMatrixWorld();
  if (o.say) for (const r of row) H.speak(r, o.say);
  for (let i = 0; i < secs * 60; i++) L.forEach((s, j) => { const [m, v = 0] = s.split('@'), r = row[j]; if (m.startsWith('once:')) { if (!i) H.playOnce(r, m.slice(5), { hold: true }); H.animHuman(r, +v, 1 / 60, null); } else H.animHuman(r, +v, 1 / 60, m || null); });
  if (o.face) { const p = row[0].inst.getObjectByName('Bip01_Head').getWorldPosition(new THREE.Vector3()); camera.fov = 18; camera.updateProjectionMatrix(); camera.position.set(p.x, p.y + 0.05, p.z + 1.25); camera.lookAt(p.x, p.y + 0.05, p.z); camera.updateMatrixWorld(); } light(hour);
  const seen = row.map((r, i) => { let t = 0, d = 0; r.g.traverse(m => { if (m.isMesh && m.visible) { d++; t += m.geometry.index ? m.geometry.index.count / 3 : 0; } }); const f = n => +r.inst.getObjectByName(n).getWorldPosition(new THREE.Vector3()).sub(AT).y.toFixed(3); return `${L[i]}: level ${r.level}, playing ${r.cur}, ${t} triangles in ${d}, toes ${f('Bip01_L_Toe0')} ${f('Bip01_R_Toe0')}, head ${f('Bip01_Head')}`; }); return { ...draw(t0), seen };
};
window.V = { THREE, scene, camera, sun, POST, CASC, DAY, ENV, world, get root() { return root; }, get row() { return row; } }; // (for trying things from a held page)
await window.reload(); window.ready = info;
