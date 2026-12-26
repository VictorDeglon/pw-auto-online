// The shops' rooms by themselves, drawn in a headless browser with the game's own code (src/world/interiors.js) in under a minute.
//   node tools/world/roomview.mjs --out DIR [--w --h --limit s] trade[:WxD[:seed[:plan]]] ...
// trade: a key of ROOM_LOOK (pizza, cafe, market, retail ...); W and D: the bay's width and depth in metres; plan: seen from above, its ceiling left off.
import { mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, OUT = resolve(take('--out', '.')), w = +take('--w', 1100), h = +take('--h', 700), limit = +take('--limit', 120); mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script type="module">
import * as THREE from 'three'; import { createInteriors } from '/src/world/interiors.js';
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(${w}, ${h}); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; document.body.appendChild(R.domElement);
window.shoot = (cat, W, D, seed, plan) => { const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9db4c4); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.5)); const s = new THREE.DirectionalLight(0xfff2dc, 1.1); s.position.set(-3, 6, 8); scene.add(s);
  const bay = { w: { ax: 0, az: 0, ux: 1, uz: 0, nx: 0, nz: 1 }, h: seed, width: W, c: W / 2, depth: D, base: 0, top: 4.4, cat, name: cat, gw: W - 1, gh: 2.9, dc: W * (0.25 + (seed % 7) / 14), dw: 1.8, C: { built: true } }, store = { name: cat, x: W / 2, z: 0, B: {}, bay }, polys = [], t = performance.now();
  const I = createInteriors({ THREE, scene, SHOPS: { stores: [store], paintedGlass() {} }, heightAt: () => 0, addPoly: q => polys.push(q), polys, poly: () => null }); I.update(W / 2, 0.5, true); const ms = performance.now() - t, room = I.open[0]; if (!room) return { cat, none: true }; let tris = 0; room.group.traverse(m => { if (m.geometry) tris += m.geometry.attributes.position.count / 3; });
  const cam = new THREE.PerspectiveCamera(plan ? 40 : 74, ${w / h}, 0.1, 100); if (plan) { cam.position.set(W / 2, Math.max(W, D) * 1.55 + 2, -D / 2); cam.up.set(0, 0, -1); cam.lookAt(W / 2, 0, -D / 2); cam.near = cam.position.y - 2.5; cam.updateProjectionMatrix(); } else { cam.position.set(bay.dc, 1.75, -0.7); cam.lookAt(W * 0.5 + (W / 2 - bay.dc) * 0.5, 1.0, -D * 0.6); } R.render(scene, cam); return { cat, W, D, tris, solids: polys.length, ms: Math.round(ms) }; };
window.ready = { ok: 1 }; </script>`, { w, h, limit });
for (const v of args) { const [cat, size = '8x14', seed = '7', plan] = v.split(':'), [W, D] = size.split('x').map(Number), n = `${cat}-${size}-${seed}${plan ? '-plan' : ''}`; V.log(n, JSON.stringify(await V.ev(`shoot('${cat}', ${W}, ${D}, ${seed}, ${!!plan})`))); await V.shot(join(OUT, n + '.jpg')); }
V.quit(0);
