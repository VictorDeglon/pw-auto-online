// the page tools/humans/peopleview.mjs draws (see there); the light of an hour is index.html's updateWeather, as in tools/world/matview.page.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSky } from '/src/sky.js';
import { createSkyEnv } from '/src/skyenv.js';
import { createPost } from '/src/post.js';
const { w, h, plain } = window.VIEW, renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, w / h, 0.05, 1500);
renderer.setSize(w, h); document.body.appendChild(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const POST = createPost(THREE, renderer, camera, 3, { msaa: 4 }), SKY = createSky(THREE), U = SKY.U; scene.add(SKY.mesh);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.6), hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8a7b5a, 0.36); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.006; Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 1, far: 120 }); scene.add(sun, sun.target, hemi);
const ENV = createSkyEnv(THREE, renderer, SKY, 256); scene.environment = ENV.texture; const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8b7a5e, roughness: 0.95 })); ground.receiveShadow = true; scene.add(ground);
let root = null, SHOT = null, info = {}; const who = new THREE.Group(); scene.add(who);
const bone = n => root.getObjectByName(n), turn = (n, x, y, z) => { const b = bone(n); if (b) b.rotation.set(x, y, z); };
// the file and the shaders, read anew each time (so a held page can try a change)
window.reload = async () => {
  if (root) { who.remove(root); root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } }); }
  const now = '?t=' + Date.now(), { dress } = await import('/src/people/looks.js' + now), { live } = await import('/src/people/life.js' + now); root = (await new GLTFLoader().loadAsync('/' + window.VIEW.file + now)).scene; who.add(root); let tris = 0, draws = 0, tex = new Set(); const parts = {};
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
function aim() { root.updateMatrixWorld(true); const at = n => bone(n).getWorldPosition(new THREE.Vector3()), eye = at('EyeL'), hand = at('Bip01_R_Hand'); head = at('Bip01_Head');
  SHOT = { chest: [[0, eye.y - 0.10, 0.02], 0.62, 24], face: [[0, eye.y - 0.025, 0.05], 0.33, 18], eye: [[eye.x, eye.y, eye.z], 0.07, 14], mouth: [[0, eye.y - 0.075, eye.z], 0.09, 14], full: [[0, 0.93, 0], 2.05, 30], back: [[0, 0.93, 0], 2.05, 30], hands: [[hand.x, hand.y - 0.07, hand.z], 0.34, 20] }; }
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function light(hour, y, half) { // the hour's sun, sky and reflections; the shadows fall within `half` metres of a point y up
  const ph = (hour - 6) / 12 * Math.PI, d = new THREE.Vector3(Math.cos(ph), Math.sin(ph) * 0.94, Math.sin(ph) * 0.34).normalize(), sy = d.y, day = sm(-0.08, 0.25, sy), dusk = Math.exp(-sy * sy * 40), n = 1 - day, cloud = 0.12, top = mix(0x05070f, 0x2f6fc4, day).lerp(new THREE.Color(0x5a4a78), dusk * 0.5), hor = mix(0x141a26, 0xbdd6ea, day).lerp(new THREE.Color(0xf0a868), dusk * 0.7), g = mix(0x20242c, 0x9aa4ae, day);
  top.lerp(g, cloud); hor.lerp(g, cloud); U.top.value.copy(top); U.horizon.value.copy(hor); U.sunDir.value.copy(d); U.cloud.value = cloud; U.night.value = n; U.dusk.value = dusk * (1 - cloud); U.sunCol.value.setRGB(1, 0.85 - dusk * 0.3, 0.6 - dusk * 0.3); if (SKY.air) SKY.air(sy, 1, 0.5, 0);
  sun.position.copy(d).multiplyScalar(50); sun.target.position.set(0, y, 0); sun.position.y += y; Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); sun.shadow.camera.updateProjectionMatrix();
  sun.intensity = (day * 3.6 + n * 0.14) * (1 - cloud * 0.72); sun.color.setRGB(1, 0.92 - dusk * 0.32, 0.82 - dusk * 0.55).lerp(new THREE.Color(0x9fb8e8), n); hemi.intensity = ((0.12 + day * 1.08) + n * 0.25) * (1 - 0.7 * Math.min(1, day * 2)); ENV.diffuse = 0.34 + 0.56 * cloud; const l = 0.5 * day + 0.02; ENV.setGround(new THREE.Color(l * 0.5, l * 0.45, l * 0.36), new THREE.Color(l * 0.8, l * 0.76, l * 0.66), hor); ENV.refresh(); renderer.toneMappingExposure = 0.95 + n * 0.6;
}
const draw = t0 => { for (let i = 0; i < 3; i++) POST.render(scene, camera, 0); const q = new Uint8Array(4); renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, q); return { ms: Math.round(performance.now() - t0) }; };
window.shoot = async (shot, hour, yaw) => {
  const t0 = performance.now(), whole = shot === 'full' || shot === 'back'; light(hour, whole ? 0.95 : head.y, whole ? 1.2 : 0.55);
  who.rotation.y = THREE.MathUtils.degToRad(yaw + (shot === 'back' ? 180 : 0)); who.updateMatrixWorld(true); const [t, high, fov] = SHOT[shot], c = new THREE.Vector3(...t).applyAxisAngle(new THREE.Vector3(0, 1, 0), who.rotation.y), dist = high / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(c.x, c.y + dist * 0.02, c.z + dist); camera.lookAt(c); camera.updateMatrixWorld();
  return draw(t0);
};
// The same person moved by the game's own code (src/humans.js): a row of them, each doing one thing for some seconds: moves('walk@1.4,aim@0,run@4', seconds, hour, yaw, { far, face, skin, up })
// a thing: a mode of animHuman ('' none, 'talk', 'dance' ...) or 'once:roll', @ its speed in m/s. far: how many metres off the camera stands (the levels of detail). face: only the head of the first
let H = null, row = [];
window.moves = async (list, secs = 2.3, hour = 15.5, yaw = 0, o = {}) => {
  const t0 = performance.now(), skin = o.skin || 'Hero_Marco'; if (!H) { H = await import('/src/humans.js'); await H.loadHumans({ player: skin, crowd: false }); await H.loadExtraClips(); } await H.ensureAvatar(skin); H.HUMANS.view = { scene, camera }; who.visible = false; for (const r of row) { scene.remove(r.g); H.freeHuman(r); }
  const L = list.split(','); row = L.map((s, i) => { const r = H.makeHuman(skin, {}); r.g.position.x = (i - (L.length - 1) / 2) * 1.15; r.g.rotation.y = THREE.MathUtils.degToRad(yaw); scene.add(r.g); return r; });
  const half = L.length * 0.575, asp = w / h, far = o.far || Math.max(half / asp, 1.02) / Math.tan(THREE.MathUtils.degToRad(12)); camera.fov = o.fov || 24; camera.updateProjectionMatrix(); camera.position.set(0, 0.95 + (o.up || 0), far); camera.lookAt(0, 0.95, 0); camera.updateMatrixWorld();
  if (o.say) for (const r of row) H.speak(r, o.say);
  for (let i = 0; i < secs * 60; i++) L.forEach((s, j) => { const [m, v = 0] = s.split('@'), r = row[j]; if (m.startsWith('once:')) { if (!i) H.playOnce(r, m.slice(5), { hold: true }); H.animHuman(r, +v, 1 / 60, null); } else H.animHuman(r, +v, 1 / 60, m || null); });
  if (o.face) { const p = row[0].inst.getObjectByName('Bip01_Head').getWorldPosition(new THREE.Vector3()); camera.fov = 18; camera.updateProjectionMatrix(); camera.position.set(p.x, p.y + 0.05, p.z + 1.25); camera.lookAt(p.x, p.y + 0.05, p.z); light(hour, p.y, 0.55); } else light(hour, 0.95, Math.max(1.3, half + 0.4));
  const seen = row.map((r, i) => { let t = 0, d = 0; r.g.traverse(m => { if (m.isMesh && m.visible) { d++; t += m.geometry.index ? m.geometry.index.count / 3 : 0; } }); const f = n => +r.inst.getObjectByName(n).getWorldPosition(new THREE.Vector3()).y.toFixed(3); return `${L[i]}: level ${r.level}, playing ${r.cur}, ${t} triangles in ${d}, toes ${f('Bip01_L_Toe0')} ${f('Bip01_R_Toe0')}, head ${f('Bip01_Head')}`; }); return { ...draw(t0), seen };
};
await window.reload(); window.ready = info;
