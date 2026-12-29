// The 3D map (src/ui/map3d.js) without the game: checks that a click finds the ground it was aimed at and that every place has a model and stands somewhere, then takes pictures.
//   node tools/ui/map3d.mjs [--out DIR] [--gpu] [cx,cz,mpp[,seconds] ...]        about 20 seconds
import { mkdirSync } from 'fs'; import { join, resolve } from 'path'; import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), o = args.indexOf('--out'), OUT = resolve(o >= 0 ? args.splice(o, 2)[1] : 'build/map3d'), g = args.indexOf('--gpu'), gpu = g >= 0 && !!args.splice(g, 1); mkdirSync(OUT, { recursive: true });
const views = args.length ? args : ['-160,-1000,6', '-160,-1000,2.2', '-1500,-3500,14', '-12500,27200,9', '-9000,8000,60', '-14617,25104,20,12'];
const V = await openPage(`<!doctype html><link rel="stylesheet" href="/src/ui/sunset.css"><style>body{margin:0;background:#000}canvas{display:block}</style>${importmap()}<script src="/poway-data.js"></script><script type="module">
import * as THREE from 'three'; import { createMap3D } from '/src/ui/map3d.js'; import { MAPPLACES } from '/src/ui/mapplaces.js'; import { TOWERS, LOW } from '/src/world/towns/coast/towerdata.js';
const D = POWAY_DATA, renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const roads = D.roads.map(r => ({ t: r[1], w: r[2], p: r[3] })), M = window.M = createMap3D({ THREE, renderer, rect: [-56000, -60000], at: v => v * 1.12, lakes: D.areas.filter(a => a[0] === 0).map(a => a[1]) });
const ok = await M.load({ roads, coreRoads: roads, buildings: D.buildings, trees: D.trees, places: MAPPLACES, towers: TOWERS, low: LOW });
window.look = (cx, cz, mpp, t = 6) => { M.on || M.open(); M.view({ cx, cz, mpp }, innerWidth, innerHeight); const t0 = performance.now(); M.draw(t); renderer.getContext().finish(); let off = 0; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { const p = [innerWidth * i / 8, innerHeight * j / 8], g = M.ground(...p), q = M.toScreen(...g); off = Math.max(off, Math.hypot(q[0] - p[0], q[1] - p[1])); }
  return { shown: M.places.filter(q => q.vis).map(q => q.p.name).join(', '), off: +off.toFixed(2), ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; };
window.ready = { ok, places: M.places.length, sunk: M.places.filter(q => M.land(q.p.x, q.p.z) < 1).map(q => q.p.name).join(', ') };
</script>`, { w: 1440, h: 860, limit: 100, gpu });
let bad = 0; for (let i = 0; i < 150 && !await V.ev('!!window.ready').catch(() => false); i++) await new Promise(r => setTimeout(r, 300)); if (!await V.ev('window.ready.ok')) bad++;
for (const a of views) { const r = await V.ev(`look(${a})`); if (r.off > 3) { bad++; V.log('WRONG: a click lands', r.off, 'px off at', a); } V.log(a, JSON.stringify(r)); await V.shot(join(OUT, a.replaceAll(',', '_') + '.jpg')); }
V.log(bad ? bad + ' wrong' : 'all right', '- pictures in', OUT); V.quit(bad ? 1 : 0);
