// Do the trunks and stones stop you where you see them (src/nature/solid.js)? Every grown tree and every stone of the game, set down turned
// and sized as the game does, and walked into from sixteen sides, shot at, and stood on; measured against the model's own triangles.
//   node tools/nature/solidcheck.mjs [--v]     about a minute, no browser; fails when more than one in a hundred is more than 12 cm out (2 % of its width for the biggest stones)
import { readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { studio } from '../world/softshot.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), say = process.argv.includes('--v'), MAX = 0.12, R = 0.35;
const S = await studio(), { THREE } = S, { createSolid } = await S.game('src/nature/solid.js'), { growOne } = await S.game('src/nature/proctrees.js'), { readGranite } = await S.game('src/nature/granite.js');
const species = new Map(), order = [], inst = new Map(), grid = new Map(), kinds = ['oak', 'sycamore', 'eucalyptus', 'pepper', 'olive', 'jacaranda', 'willow', 'birch', 'crape'];
const buf = readFileSync(join(ROOT, 'assets/nature/rocks/granite.bin')), stones = readGranite(THREE, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
const put = (sp, lods, variants, list) => { species.set(sp, { lods, variants }); const A = { P: [], S: [], T: [] }; list.forEach((p, i) => { A.P.push(p.x, p.y, p.z, p.a); A.S.push(p.s); A.T.push(0, 0, 0, p.v); A.maxS = Math.max(A.maxS || 0, p.s); const k = Math.floor(p.x / 64) * 100000 + Math.floor(p.z / 64); (grid.get(k) || grid.set(k, []).get(k)).push(order.length, i); }); order.push(sp); inst.set(sp, A); };
const box = g => { g.computeBoundingBox(); const b = g.boundingBox; return { height: b.max.y, width: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) }; };
put('boulder', stones.map(s => ({ geo: s.geo, mats: [] })), stones.map(s => ({ ...box(s.geo), foot: s.foot })), stones.flatMap((s, v) => s.fit.map((w, k) => ({ x: v * 70 + 7, y: 40 - s.foot * w / box(s.geo).width, z: k * 70 - 300, a: v * 1.7 + k, s: w / box(s.geo).width, v }))));
let row = 0; for (const sp of kinds) { const L = []; for (let v = 0; v < 2; v++) L.push(await growOne(THREE, sp, v, { base: 'assets/pbr/atlas/', month: 6 })); const V = L.map(l => box(l.geo)); put(sp, L, V, L.map((l, v) => ({ x: v * 40, y: 40, z: 100 + row * 40, a: v * 2.1 + row, s: 0.8 + v * 0.35, v }))); row++; }
const V = { grid, order, inst, lib: { species }, opts: { cell: 64 } }, Q = createSolid({ vegs: () => [V], soft: () => false }), ray = new THREE.Raycaster(), bad = [], worst = { trunk: 0, stone: 0, top: 0, shot: 0 }; let n = 0;
// the model's own triangles between two heights over its foot, as they stand: how near they come to (x, z)
const meshOf = (e, geo) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(e.x, e.y, e.z); m.rotation.y = e.a; m.scale.setScalar(e.s); m.updateMatrixWorld(); return m; };
const woodOnly = lod => { const g = new THREE.BufferGeometry(); g.setAttribute('position', lod.geo.attributes.position); const q = lod.geo.groups[0]; g.setIndex(lod.geo.index ? [...lod.geo.index.array.slice(q.start, q.start + q.count)] : Array.from({ length: q.count }, (_, i) => q.start + i)); return g; };
for (const e of [...order.flatMap(sp => { const A = inst.get(sp); return A.S.map((s, i) => ({ sp, stone: sp === 'boulder', x: A.P[i * 4], y: A.P[i * 4 + 1], z: A.P[i * 4 + 2], a: A.P[i * 4 + 3], s, v: A.T[i * 4 + 3] })); })]) {
  const lod = species.get(e.sp).lods[e.v], m = meshOf(e, e.stone ? lod.geo : woodOnly(lod)), M = species.get(e.sp).variants[e.v], ground = e.stone ? e.y + M.foot * e.s : e.y, tell = (k, d, what) => { worst[k] = Math.max(worst[k], Math.abs(d)); if (Math.abs(d) > (e.stone ? Math.max(MAX, M.width * e.s * 0.02) : MAX)) bad.push(`${e.sp} ${e.v} at ${e.s.toFixed(2)}: ${what} ${d.toFixed(2)} m`); else if (say) console.log(e.sp, e.v, what, d.toFixed(3)); };
  if (!e.stone) { const W = Q.wood(Q.around(e.x, e.z, 1).find(q => q.x === e.x)), c = W[0] || [e.x, e.z, 0.1]; for (let k = 0; k < 24; k++) { // stood anywhere round the trunk: how near the bark is, and whether that stops you
    const a = k * 2.4, d = 0.1 + k / 24 * (c[2] + 0.6), p = { x: c[0] + Math.cos(a) * d, z: c[1] + Math.sin(a) * d }, was = { ...p }; let near = 9; for (let j = 0; j < 32; j++) { const b = j / 32 * Math.PI * 2; ray.set(new THREE.Vector3(p.x, e.y + 1.3, p.z), new THREE.Vector3(Math.cos(b), 0, Math.sin(b))); const h = ray.intersectObject(m)[0]; if (h) near = Math.min(near, h.distance); }
    const hit = Q.collide(p, R, e.y), moved = Math.hypot(p.x - was.x, p.z - was.z); n++; if (d > c[2]) tell('trunk', hit ? Math.min(0, R - near) || Math.max(0, R - near - moved) : Math.max(0, R - near), `${d.toFixed(2)} from its middle: bark ${near.toFixed(2)} away, ${hit ? 'pushed ' + moved.toFixed(2) : 'not stopped'}, out by`); }
    if (!W.length) bad.push(`${e.sp} ${e.v}: no trunk`); else if (say) console.log(e.sp, e.v, 'stems', W.map(w => w[2].toFixed(2)).join(' ')); continue; }
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), far = M.width * e.s + 2; n++;
    // walked in: from the far side toward the middle, 5 cm at a time, till it stops you
    const p = { x: 0, y: ground, z: 0 }; let stop = 0; for (let d = far; d > 0; d -= 0.05) { p.x = e.x + ux * d; p.z = e.z + uz * d; if (Q.collide(p, R, ground + 0.45)) { stop = d; break; } }
    // and what is seen: the first of it met on that way, at any height from the knee (what you step over) to the head
    let seen = 0; for (let y = 0.46; y < 2.2; y += 0.1) for (const o of [-0.35, 0, 0.35]) { const w = o * R; ray.set(new THREE.Vector3(e.x + ux * far - uz * w, ground + y, e.z + uz * far + ux * w), new THREE.Vector3(-ux, 0, -uz)); const h = ray.intersectObject(m)[0]; if (h && h.distance < far) seen = Math.max(seen, far - h.distance); }
    if (seen > 0.02 || stop) tell('stone', (stop ? stop - R : 0) - seen, `from ${Math.round(a * 57.3)}° stopped at ${(stop - R).toFixed(2)}, seen at ${seen.toFixed(2)}, out by`);
    if (M.height * e.s > 1.2 + M.foot * e.s) { const y = ground + 0.9, h1 = (ray.set(new THREE.Vector3(e.x + ux * far, y, e.z + uz * far), new THREE.Vector3(-ux, 0, -uz)), ray.intersectObject(m)[0]), t = Q.ray(e.x + ux * far, y, e.z + uz * far, -ux, -uz, 0, far); if (h1 && h1.distance < far) tell('shot', t - h1.distance, `a shot from ${Math.round(a * 57.3)}° out by`); }
  }
  for (let k = 0; k < 12; k++) { const a = k * 2.4, d = Math.sqrt(k / 12) * M.width * e.s * 0.36, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; ray.set(new THREE.Vector3(x, e.y + 60, z), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObject(m)[0]; if (h) tell('top', Q.top(x, z) - h.point.y, `its top at ${x.toFixed(1)},${z.toFixed(1)} out by`); }
}
console.log(`${n} walks into ${order.reduce((s, sp) => s + inst.get(sp).S.length, 0)} plants and stones. Worst: trunks ${worst.trunk.toFixed(2)}, stones ${worst.stone.toFixed(2)}, their tops ${worst.top.toFixed(2)}, shots ${worst.shot.toFixed(2)} m. Over ${MAX}: ${bad.length}`);
for (const b of bad.slice(0, 30)) console.log('  ' + b); process.exit(bad.length > n / 100 ? 1 : 0); // (a line of sight may slip through a crack)
