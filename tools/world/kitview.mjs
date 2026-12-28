// The street kit's pieces (src/world/streetkit.js: streetmodels.js, streetjunk.js) with the game's own street material, sky, sun, shadows and grade, no browser: on the shared WebGL2 for Node (glnode.mjs, whose header says what it needs once).
// A row on a dry yard with a stuccoed wall behind it. Some seconds a picture.
//   node tools/world/kitview.mjs --out DIR [--hour 15] [--w 1400 --h 620] [--gap 2] [--up 1.7 --back 5.2 --fov 40] FILE=name#v,name#v:tint,... ...        e.g.  a=tyres#0,tyres#1,lumber,sofa#1:8a4a3c
import { mkdirSync } from 'node:fs'; import { join, resolve } from 'node:path';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, OUT = resolve(take('--out', '.')), hour = +take('--hour', 15), w = +take('--w', 1400), h = +take('--h', 620), gap = +take('--gap', 2), up = +take('--up', 1.7), back = +take('--back', 5.2), fov = +take('--fov', 40); mkdirSync(OUT, { recursive: true });
const { studio } = await import('./softshot.mjs'), { glstage } = await import('./glshot.mjs'), S = await studio(), G = await glstage(S, { w, h }), { THREE } = S;
const [{ createStreetKit }, { createStreetLife }, { pixels }] = await Promise.all(['streetkit', 'streetlife', 'wallarr'].map(f => S.game(`src/world/${f}.js`)));
const KIT = createStreetKit({ THREE, canvasTex: S.canvasTex }), floor = () => 0;
const mat = (k, o = {}) => { const t = S.T[k], m = new THREE.MeshStandardMaterial({ map: t.c, normalMap: t.n, roughness: 0.95, ...o }); for (const q of [t.c, t.n]) if (q) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8; } return m; };
const plane = (W, H, s, m) => { const g = new THREE.PlaneGeometry(W, H), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * W / s, u.getY(i) * H / s); const o = new THREE.Mesh(g, m); o.receiveShadow = true; G.scene.add(o); return o; };
{ const g = plane(80, 60, 2.4, mat('dirt', { color: 0xe8dcc6 })); g.rotation.x = -Math.PI / 2; const c = plane(80, 1.2, 2, mat('concrete', { color: 0xd8d0c0 })); c.rotation.x = -Math.PI / 2; c.position.set(0, 0.012, 4.1); const b = plane(80, 2.9, 2, mat('stucco', { color: 0xe6d3ae })); b.position.set(0, 1.45, 0); }
await G.shoot({ eye: [0, up, back], at: [0, 0.5, 0], fov, hour, out: null }).catch(() => 0); await new Promise(r => setTimeout(r, 1500)); G.scene.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap']) { const t = o.material[k]; if (t && t.image) t.needsUpdate = true; } });
for (const a of args) { const [file, list] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1).split(',')];
  const LIFE = await createStreetLife({ THREE, scene: G.scene, KIT, sets: n => ['assets/pbr/' + n + '_c.webp', 'assets/pbr/' + n + '_n.webp'], pixels, floor, size: 512, q: 1.6 }); let tr = '';
  list.forEach((n, i) => { const [name, tint] = n.split(':'), M = KIT.get(name), x = (i - (list.length - 1) / 2) * gap; tr += ` ${name} ${Math.round(M.idx.length / 3)}`; const back = Math.max(0.12, -Math.min(...M.p.filter((_, k) => k % 3 === 2))); LIFE.put(name, x, back + 0.05, 0, { tint: tint ? parseInt(tint, 16) : null }); });
  for (let k = 0; k < 40; k++) { G.camera.position.set(0, up, back); LIFE.update(G.camera); } LIFE.warm && LIFE.warm(0, back); for (let k = 0; k < 40; k++) LIFE.update(G.camera);
  await G.shoot({ eye: [0, up, back], at: [0, 0.55, 0.3], fov, hour, out: join(OUT, file + '.jpg') }); console.log(file + ':' + tr); const g = G.scene.getObjectByName('street-life'); g.removeFromParent(); }
process.exit(0);
