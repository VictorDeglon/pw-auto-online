// The small plants in the world (docs/VEGETATION.md): grown by grow.js and species.js, put where plan.js says, drawn here.
//   const F = createFlora({ THREE, scene, U, groundAt, plan, q, month, shadow })
//     U: natureUniforms (vegetation.js): one wind and one clock for everything that grows; groundAt(x, z): the ground as drawn
//     plan(i, j, put): a generator that plants one square of CELL m: put(name, x, z, { s, turn, age, health, dry, tint, seed, y }) and yields now and then
//   F.update(camera, ms, now)   each frame: plants squares a few milliseconds at a time, grows shapes, hands each level what is in view
//   F.stats                      { plants, drawn, tris, draws }
// An instance is a place, a turn, a size, the slope it stands on, a tint and how dry it is; the shader leans it on the slope, so nothing hangs over a bank or sinks into it. Four levels
// a shape, each made of the same leaves (fewer, wider), cross-faded by a dither. WebGL has no indirect draws: what is behind you is left out on the CPU, a few times a second.
import { GUST_GLSL } from '../vegetation.js';
import { PRESS_U, PRESS_GLSL } from '../press.js';
import { SPECIES, grow, sizeOf, reachOf, budgetOf } from './species.js';
import { geometry } from './grow.js';
export const CELL = 16, NEAR = [7, 18, 42, 92]; // to how far each level goes, metres, for a plant 40 cm across; others in proportion to their size (reachOf)
const VAR = [3, 3, 2, 1], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VS = /* glsl */`
attribute vec4 aK, iP, iQ, iC, iD; uniform vec4 uLod; uniform vec3 uCam; uniform float uTime, uWind, uGust;
varying vec4 vF; varying vec4 vC2;
${GUST_GLSL}${PRESS_GLSL}
vec3 floraN(vec3 n) { float a = iP.w, c = cos(a), s = sin(a); return normalize(vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z) - vec3(iQ.y, 0.0, iQ.z) * n.y * 0.6); }
vec3 flora(vec3 p, vec3 n) { // iP: place, turn; iQ: size, slope x and z, how far off its levels reach; iD: stiffness, a number of its own, wet
  float a = iP.w, c = cos(a), s = sin(a), sz = iQ.x; p *= sz; p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); vec3 root = iP.xyz; float d = distance(uCam, root) / iQ.w, h = max(p.y, 0.0), own = iD.y * 6.2832, give = aK.x * (1.25 - iD.x);
  vF = vec4(smoothstep(uLod.x, uLod.y, d), smoothstep(uLod.z, uLod.w, d), aK.y, aK.w);
  p.y += dot(p.xz, iQ.yz); // it stands on the slope with its whole foot
  float gu = windGust(root.xz), blow = uWind * (0.3 + 1.2 * uGust * gu), near = 1.0 - smoothstep(14.0, 60.0, d * iQ.w); vec2 D = uWindDir, X = vec2(-D.y, D.x);
  vec2 push = D * (0.42 + 0.38 * sin(uTime * (1.5 + iD.y) + own + dot(root.xz, vec2(0.4, 0.3)))) + X * 0.24 * sin(uTime * 1.15 + own * 2.0); // the whole plant leans and rocks
  push += near * 0.3 * (D * sin(uTime * (3.2 + aK.z * 2.0) + aK.z * 41.0) + X * cos(uTime * (2.7 + aK.z * 1.6) + aK.z * 57.0)); // each leaf on its own
  push *= blow * give * min(h, 1.6) * 0.62; vec3 q = p; q.xz += push; q.y -= dot(push, push) / max(h * 2.4, 0.05);
  q += n * (near * (1.0 - smoothstep(6.0, 16.0, d * iQ.w)) * aK.y * give * 0.004 * blow * sin(uTime * 9.0 + aK.z * 80.0)); // and trembles
  vec3 pr = pressAt(root.xz + p.xz * 0.6); float dn = pr.z * (1.0 - 0.75 * iD.x) * smoothstep(0.0, 0.12, h); q.xz += pr.xy * dn * h * 0.85; q.y = mix(q.y, q.y * 0.22 + 0.01, dn);
  return root + q; }`;
const DITHER = /* glsl */`{ float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (ign >= vF.x + 0.001 && vF.x < 0.999 || ign < vF.y) discard; }`;
export function floraMaterial(THREE, U, level, lod) {
  const uLod = { value: lod }, hook = (sh, depth) => {
    for (const k of ['uTime', 'uWind', 'uWindDir', 'uGust', 'uCam']) sh.uniforms[k] = U[k]; Object.assign(sh.uniforms, PRESS_U); sh.uniforms.uLod = uLod;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <begin_vertex>', `vC2 = vec4(iC.rgb * 2.0, iC.a); vec3 transformed = flora(position, floraN(normal)); if (vF.y > 0.999 || vF.x < 0.001) transformed = vec3(0.0, -1e5, 0.0);`);
    if (!depth) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = floraN(normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF; varying vec4 vC2;').replace(depth ? '#include <map_fragment>' : '#include <color_fragment>', depth ? DITHER : `${DITHER}
      vec3 fc = vColor * vC2.rgb; { float leafy = vF.w < 0.4 ? 1.0 : vF.w > 0.6 ? 0.5 : 0.12, l = dot(fc, vec3(0.3, 0.6, 0.1)), dry = clamp(vC2.a * 0.8 + 0.28, 0.0, 1.0) * leafy * mix(0.55, 1.0, vF.z); fc = mix(fc, l * vec3(1.62, 1.22, 0.66), dry); float gr = smoothstep(0.85, 1.15, fc.g / max(max(fc.r, fc.b), 1e-4)); fc = mix(fc, dot(fc, vec3(0.3, 0.6, 0.1)) * vec3(1.2, 1.02, 0.6), gr * 0.6 * leafy); } diffuseColor.rgb *= fc;`);
    if (depth) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (!gl_FrontFacing) { normal = normalize(vNormal); } // (both sides of a leaf take the light of the crown it is in)')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
      { float thin = vF.w < 0.1 ? 0.6 : vF.w < 0.4 ? 0.08 : vF.w < 0.6 ? 0.75 : 0.35; vec3 L = directLight.direction, V = normalize(vViewPosition); float back = max(0.0, -dot(normal, L)) * 0.55 + pow(max(0.0, dot(-V, L)), 5.0) * 0.8; // the sun through it: yellower than the light off it, most of all when you look towards it
        reflectedLight.directDiffuse += directLight.color * back * thin * vec3(1.3, 1.2, 0.5) * BRDF_Lambert(diffuseColor.rgb); }
#endif`);
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.8, side: THREE.DoubleSide, name: 'flora' + level }); m.onBeforeCompile = s => hook(s, false); m.customProgramCacheKey = () => 'flora2';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => hook(s, true); d.customProgramCacheKey = () => 'flora-depth1'; m.userData.depth = d; m.userData.leaf = true; m.userData.lod = uLod; return m;
}
export function createFlora({ THREE, scene, U, groundAt, plan, q = 1, month = 5, shadow = true, reach = 1 }) {
  const K = q * reach, FADE = 0.16, L = NEAR.map((f, i) => [i ? NEAR[i - 1] * (1 - FADE) : -2, i ? NEAR[i - 1] : -1, f * (1 - FADE), f]), MAT = L.map((l, i) => floraMaterial(THREE, U, i, new THREE.Vector4(...l))), first = q < 0.5 ? 1 : 0;
  if (first) MAT[1].userData.lod.value.set(-2, -1, L[1][2], L[1][3]);
  const kinds = new Map(), cells = new Map(), jobs = [], shapes = []; let job = null, last = [1e9, 1e9, 9, 0], plants = 0, dirty = false; const S0 = { plants: 0, drawn: 0, tris: 0, draws: 0 };
  // one shape at one level: its mesh and room for its instances. Grown when first wanted, a level a frame
  function shape(name, v, l) { const T = kinds.get(name) || kinds.set(name, { S: SPECIES[name], sh: [] }).get(name), k = v * 4 + l; if (!T.sh[k]) { T.sh[k] = { name, v, l, n: 0, cap: 0, mesh: null, wait: true }; shapes.push(T.sh[k]); } return T.sh[k]; }
  const seeds = new Map(); function build(s) { const id = s.name + s.v; let P = seeds.get(id); if (!P) { if (seeds.size > 6) seeds.delete(seeds.keys().next().value); seeds.set(id, P = grow(s.name.split(':')[0], s.v + 1, { month, ...(FORM[s.name.split(':')[1]] || {}) })); } const m = P.fit(s.l, budgetOf(P0(s.name))[s.l]), g0 = geometry(THREE, m), g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); g.instanceCount = 0; s.tris = m.i.length / 3; const M = new THREE.Mesh(g, MAT[s.l]); M.name = 'flora:' + id + ':' + s.l; M.frustumCulled = false; M.matrixAutoUpdate = false; M.receiveShadow = true; M.castShadow = shadow && s.l < 2 && sizeOf(P0(s.name)) > 0.3; M.customDepthMaterial = MAT[s.l].userData.depth; M.visible = false; s.mesh = M; s.wait = false; room(s, 16); scene.add(M); }
  const P0 = n => SPECIES[n.split(':')[0]];
  function room(s, n) { const c = s.cap = Math.max(16, Math.ceil(n * 1.4)), g = s.mesh.geometry, A = (k, T, z) => { const a = new THREE.InstancedBufferAttribute(new T(c * 4), 4, z); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; if (s.a) g.dispose(); s.a = [A('iP', Float32Array, false), A('iQ', Float32Array, false), A('iC', Uint8Array, true), A('iD', Uint8Array, true)]; }
  // ---- planting a square
  function* sow(e) { const x0 = e.i * CELL, z0 = e.j * CELL, out = new Map(); const put = (name, x, z, o = {}) => { const S = P0(name); if (!S) return; const w = Math.max(0.06, S.r * 0.6), y = o.y ?? groundAt(x, z), sx = clamp((groundAt(x + w, z) - groundAt(x - w, z)) / (2 * w), -1.2, 1.2), sz = clamp((groundAt(x, z + w) - groundAt(x, z - w)) / (2 * w), -1.2, 1.2), t = o.tint || [1, 1, 1], f = ((x * 12.9898 + z * 78.233) % 1 + 1) % 1; let l = out.get(name); if (!l) out.set(name, l = []); const s = (o.s ?? 1) * (0.82 + 0.36 * ((f * 7.13) % 1)); l.push(x, y - 0.006, z, o.turn ?? f * 6.2832 * 3, s, sx, sz, reachOf(S) * clamp(s, 0.6, 1.5) * K, clamp(t[0] * 127.5, 0, 255) | 0, clamp(t[1] * 127.5, 0, 255) | 0, clamp(t[2] * 127.5, 0, 255) | 0, clamp(o.dry ?? 0, 0, 1) * 255 | 0, S.stiff * 255 | 0, f * 255 | 0, (o.wet ?? 0) * 255 | 0, o.v ?? (f * 97 | 0)); plants++; };
    yield* plan(e.i, e.j, put); e.lots = [...out].map(([name, a]) => ({ name, a: new Float32Array(a), far: reachOf(P0(name)) * 1.5 * K * NEAR[3] })).sort((a, b) => b.far - a.far); e.done = true; dirty = true; }
  const N0 = 16, R0 = K * NEAR[3] * 5 ** 0.7;
  function want(x, z) { const r = Math.min(260, R0), keep = new Set(); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z); if (d > r) continue; const k = i + ',' + j; keep.add(k); if (!cells.has(k)) { const e = { i, j }; cells.set(k, e); jobs.push(e); } } for (const [k, e] of cells) if (!keep.has(k) && Math.hypot((e.i + 0.5) * CELL - x, (e.j + 0.5) * CELL - z) > r + CELL * 2) { e.gone = true; if (e.lots) for (const l of e.lots) plants -= l.a.length / N0; cells.delete(k); } jobs.sort((a, b) => Math.hypot((b.i + 0.5) * CELL - x, (b.j + 0.5) * CELL - z) - Math.hypot((a.i + 0.5) * CELL - x, (a.j + 0.5) * CELL - z)); }
  // ---- who is drawn: every plant in front of you (and those close behind, for their shadows), at the level its distance asks for, at two while they change over
  function deal(c, fx, fz, half) { for (const s of shapes) s.n = 0; const lists = new Map(), cosH = Math.cos(Math.min(3, half)); for (const e of cells.values()) { if (!e.lots) continue; const mx = (e.i + 0.5) * CELL - c.x, mz = (e.j + 0.5) * CELL - c.z, md = Math.hypot(mx, mz); if (md > 24 && (mx * fx + mz * fz) / md < Math.cos(Math.min(3.1, half + 11.4 / md))) continue; for (const l of e.lots) { if (md - 11.4 > l.far) break; const a = l.a; for (let k = 0; k < a.length; k += N0) { const dx = a[k] - c.x, dy = a[k + 1] - c.y, dz = a[k + 2] - c.z, D = Math.hypot(dx, dy, dz), d = D / a[k + 7]; if (d > NEAR[3]) continue; const h = Math.hypot(dx, dz); if (h > 9 && (dx * fx + dz * fz) / h < cosH) continue; for (let v = first; v < 4; v++) { if (d < (v > first ? L[v][0] : -9) - 2 / a[k + 7] || d > L[v][3] + 2 / a[k + 7]) continue; const s = shape(l.name, a[k + 15] % VAR[v], v); let q = lists.get(s); if (!q) lists.set(s, q = []); q.push(a, k); } } } }
    let drawn = 0, tris = 0, draws = 0; for (const s of shapes) { const q = lists.get(s), n = q ? q.length / 2 : 0; if (!s.mesh) continue; if (n > s.cap) room(s, n); const [A, B, C, D] = s.a; for (let i = 0; i < n; i++) { const a = q[i * 2], k = q[i * 2 + 1], o = i * 4; for (let j = 0; j < 4; j++) { A.array[o + j] = a[k + j]; B.array[o + j] = a[k + 4 + j]; C.array[o + j] = a[k + 8 + j]; } D.array[o] = a[k + 12]; D.array[o + 1] = a[k + 13]; D.array[o + 2] = a[k + 14]; } for (const t of s.a) { t.updateRange.count = n * 4; t.needsUpdate = n > 0; } s.mesh.geometry.instanceCount = n; s.mesh.visible = n > 0; s.n = n; drawn += n; tris += n * s.tris; if (n) draws++; } Object.assign(S0, { plants, drawn, tris: Math.round(tris), draws }); }
  let next = 0; const dir = new THREE.Vector3();
  return {
    stats: S0, cells, shapes, MAT, get busy() { return !!job || jobs.length > 0 || shapes.some(s => s.wait); },
    replant(x0, z0, x1, z1) { for (const [k, e] of cells) if (e.i * CELL < x1 && (e.i + 1) * CELL > x0 && e.j * CELL < z1 && (e.j + 1) * CELL > z0) { e.gone = true; if (e.lots) for (const l of e.lots) plants -= l.a.length / N0; const n = { i: e.i, j: e.j, lots: e.lots }; if (n.lots) for (const l of n.lots) plants += l.a.length / N0; cells.set(k, n); jobs.push(n); } }, // (the old ones stay up till the new are in)
    update(camera, ms = 1.5, now = performance.now()) { const c = camera.position; if (Math.hypot(c.x - last[0], c.z - last[1]) > 6) { last[0] = c.x; last[1] = c.z; want(c.x, c.z); dirty = true; }
      const t0 = performance.now(); while (performance.now() - t0 < ms) { if (!job) { const e = jobs.pop(); if (!e) break; if (e.gone) continue; job = sow(e); job.e = e; } if (job.next().done) job = null; }
      if (performance.now() - t0 < ms) { const s = shapes.find(q => q.wait); if (s) { build(s); dirty = true; } }
      camera.getWorldDirection(dir); const yaw = Math.atan2(dir.z, dir.x), turn = Math.abs(Math.atan2(Math.sin(yaw - last[2]), Math.cos(yaw - last[2]))), moved = Math.hypot(c.x - last[3], c.z - (last[4] || 0)); if ((dirty || turn > 0.1 || moved > 1.5) && now > next) { next = now + 90; dirty = false; last[2] = yaw; last[3] = c.x; last[4] = c.z; const half = Math.atan(Math.tan((camera.fov || 60) * Math.PI / 360) * (camera.aspect || 1.8)) + 0.3; deal(c, Math.cos(yaw), Math.sin(yaw), Math.abs(dir.y) > 0.8 ? 3.1 : half); } },
    dispose() { for (const s of shapes) if (s.mesh) { scene.remove(s.mesh); s.mesh.geometry.dispose(); } shapes.length = 0; kinds.clear(); cells.clear(); jobs.length = 0; for (const m of MAT) { m.userData.depth.dispose(); m.dispose(); } },
  };
}
// a species in another state: 'fountain:cut', 'hedge:end', 'hedge:tall', 'lantana:dying', 'boxball:young'
export const FORM = { cut: { cut: 0.12 }, end: { ends: true }, tall: { tall: 1.5, wide: 0.65 }, dying: { health: 0.35 }, dead: { health: 0, bloom: 0 }, young: { age: 0.35 }, dry: { health: 0.6 }, red: { red: 1 } };
