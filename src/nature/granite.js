// Poway's granite: eleven stones grown the way the rock weathers (tools/nature/make_granite.mjs: rounded corestones, split pairs, standing slabs, perched
// boulders, tors, bedrock sheets) under one skin made from scans of real rock (tools/nature/pack_granite.py), laid on from the three sides in metres,
// so a pebble and a boulder have the same grain. What it adds by the metre: dark run-off streaks down the steep sides, pale and orange lichen on the tops
// and the north, salt-and-pepper grain up close (more on the fresh faces, where a shell came off), soil splashed up the foot, joints near black inside.
//   const G = await loadGranite(THREE, base)   G.list: [{ name, kind, fit, foot, geo, lo, mats: [material] }]   a vertex carries aRock: sky, depth in a joint, freshness
export const GRANITE = /* glsl */`
uniform sampler2D uGc0, uGn0, uGc1, uGn1;
float gH(vec3 p) { uvec3 q = uvec3(ivec3(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u ^ q.z * 2798796415u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float gN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gH(i), gH(i + vec3(1, 0, 0)), f.x), mix(gH(i + vec3(0, 1, 0)), gH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(gH(i + vec3(0, 0, 1)), gH(i + vec3(1, 0, 1)), f.x), mix(gH(i + vec3(0, 1, 1)), gH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// a scan laid on from the sides that face it (one or two, three only at a corner): its colour (about its mean), its normal bent into n, its height
vec4 gLay(sampler2D c, sampler2D nm, vec3 p, float per, vec3 n, float deep, inout vec3 bent, vec3 dx, vec3 dy) {
  vec3 w = n * n; w *= w; w *= w; w /= w.x + w.y + w.z; w = max(w - 0.03, 0.0); w /= w.x + w.y + w.z; p /= per; dx /= per; dy /= per; vec4 A = vec4(0.0);
  #define GP(k, i, j, o) if (w[k] > 0.0) { vec2 u = vec2(p[i], p[j]) + o, ux = vec2(dx[i], dx[j]), uy = vec2(dy[i], dy[j]); vec4 t = textureGrad(nm, u, ux, uy); A += vec4(textureGrad(c, u, ux, uy).rgb, t.b) * w[k]; vec2 q = (t.xy * 2.0 - 1.0) * deep * w[k]; bent[i] += q.x; bent[j] += q.y; }
  GP(0, 1, 2, 0.0) GP(1, 2, 0, 0.37) GP(2, 0, 1, 0.71)
  return A; }
// p: metres on the stone, n: its normal, wn: that in the world, r: aRock, up: metres over the ground line. Gives colour (linear), n bent, roughness
vec3 granite(vec3 p, inout vec3 n, vec3 wn, vec3 r, float up, vec3 id, out float rough) {
  vec3 dx = dFdx(p), dy = dFdy(p), b = vec3(0.0), n0 = n; float px = max(length(dx), length(dy)); vec4 W = gLay(uGc0, uGn0, p, 2.3, n0, 1.1, b, dx, dy); vec3 b1 = vec3(0.0); vec4 F = gLay(uGc1, uGn1, p.zxy + id, 1.7, n0.zxy, 1.5, b1, dx.zxy, dy.zxy); b1 = b1.yzx;
  float m = gN(p * 0.45 + id), q = gN(p * 2.1 + id.yzx), fr = smoothstep(0.3, 0.62, r.z + (F.a - 0.5) * 0.7 + (q - 0.5) * 0.3), steep = 1.0 - smoothstep(0.25, 0.8, abs(wn.y));
  vec3 c = mix(vec3(0.60, 0.575, 0.535), vec3(0.67, 0.63, 0.565), fr) + (W.rgb - 0.5) * mix(0.95, 0.35, fr) + (F.rgb - 0.5) * mix(0.25, 0.8, fr); c *= mix(0.86, 1.07, m); c += vec3(0.035, 0.008, -0.03) * smoothstep(0.55, 0.85, gN(p * 0.8 + id.zxy)); // iron in it, here and there
  float run = gN(vec3(p.x * 2.6, p.y * 0.32, p.z * 2.6) + id), fine = gN(vec3(p.x * 9.0, p.y * 0.8, p.z * 9.0)); run = smoothstep(0.52, 0.8, run * 0.75 + fine * 0.3) * steep * (1.0 - 0.75 * fr); c *= mix(vec3(1.0), vec3(0.50, 0.49, 0.50), run * 0.9); // water has run here
  float top = smoothstep(-0.1, 0.6, wn.y - wn.z * 0.55), l1 = smoothstep(0.60, 0.66, gN(p * 3.4 + id) * 0.62 + (W.a - 0.5) * 0.5 + q * 0.34), rag = (gN(p * 41.0) - 0.5) * 0.2 + (gN(p * 97.0) - 0.5) * 0.14 + (F.a - 0.5) * 0.3, l2 = smoothstep(0.68, 0.8, gN(p * 11.0) * 0.8 + q * 0.26 + rag), l3 = smoothstep(0.66, 0.84, gN(p * 15.0 + 7.0) * 0.72 + m * 0.24 + rag * 1.3); // (crusts, ragged to the last millimetre)
  float on = (1.0 - fr) * (0.25 + 0.75 * top) * (1.0 - r.y); c = mix(c, vec3(0.655, 0.675, 0.575) + (W.rgb - 0.5) * 0.7, l1 * on * 0.7 * smoothstep(0.35, 0.6, m)); c = mix(c, vec3(0.71, 0.49, 0.22) + (F.rgb - 0.5) * 0.5, l2 * on * 0.75 * smoothstep(0.5, 0.75, gN(p * 0.7 + 4.0))); c = mix(c, vec3(0.21, 0.205, 0.2) + (F.rgb - 0.5) * 0.3, l3 * on * 0.62);
  float g = 1.0 - smoothstep(0.0012, 0.0045, px); if (g > 0.0) { float s = gN(p * 210.0 + 3.0), s2 = gN(p * 120.0 + 9.0); g *= mix(0.35, 1.0, fr); c = mix(c, vec3(0.13, 0.125, 0.12), smoothstep(0.70, 0.82, s) * 0.55 * g); c += vec3(0.09) * smoothstep(0.66, 0.8, s2) * g - 0.035 * smoothstep(0.34, 0.2, s2) * g; } // mica and feldspar
  float sp = gN(p * 3.1 + 5.0), soil = smoothstep(0.42, 0.0, up + (sp - 0.5) * 0.5 + (F.a - 0.5) * 0.25), dust = smoothstep(0.75, 0.98, wn.y) * smoothstep(0.5, 0.25, W.a) * 0.5; c = mix(c, vec3(0.50, 0.415, 0.315) * (0.8 + 0.4 * W.a), max(soil * 0.8, dust));
  c = pow(max(c, vec3(0.02)), vec3(2.2)); float pit = smoothstep(0.44, 0.16, F.a) * mix(0.35, 0.75, fr) + smoothstep(0.36, 0.12, W.a) * 0.4; c *= 1.0 - 0.7 * min(1.0, pit); float dk = smoothstep(0.1, 0.75, r.y); c *= mix(vec3(1.0), vec3(0.10, 0.085, 0.07), dk); // down in a joint: near black
  n = normalize(n0 + b * mix(1.0, 0.5, fr) + b1 * mix(0.35, 1.0, fr)); rough = clamp(0.93 - 0.16 * fr - 0.1 * run, 0.6, 1.0); return c; }
`;
// its scans, loaded once: the boulders wear them, and the cliffs (src/world/cliffs.js)
let SCANS = null;
export function graniteScans(THREE, base = 'assets/nature/rocks/') {
  if (SCANS) return SCANS; const tl = new THREE.TextureLoader(), wait = [], tex = f => { let ok, no; wait.push(new Promise((a, b) => { ok = a; no = b; })); const t = tl.load(base + f + '.webp', ok, undefined, no); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
  const U = { uGc0: { value: tex('granite0_c') }, uGn0: { value: tex('granite0_n') }, uGc1: { value: tex('granite1_c') }, uGn1: { value: tex('granite1_n') } }, ready = Promise.all(wait); ready.catch(() => {}); return (SCANS = { U, ready });
}
export async function loadGranite(THREE, base = 'assets/nature/rocks/') {
  const S = graniteScans(THREE, base), U = S.U, [buf] = await Promise.all([fetch(base + 'granite.bin').then(r => { if (!r.ok) throw new Error('granite.bin ' + r.status); return r.arrayBuffer(); }), S.ready]);
  return { U, list: readGranite(THREE, buf).map(s => ({ ...s, mats: [skin(THREE, U, s.foot)] })) };
}
export function readGranite(THREE, buf) { // the file's stones, standing on y = 0, their ground line at foot
  const n = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), o = 8 + n;
  return H.stones.map(s => { const geo = l => { const g = new THREE.BufferGeometry(), P = new Int16Array(buf, o + l.p, l.v * 3), p = new Float32Array(l.v * 3); for (let i = 0; i < p.length; i++) p[i] = P[i] / 32767 * s.s; const A = new Uint8Array(buf, o + l.a, l.v * 4);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + l.n, l.v * 3), 3, true)); g.setAttribute('aRock', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(l.v * 2), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(l.v * 3).fill(255), 3, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + l.i, l.t * 3), 1)); return g; }, hi = geo(s.hi), lo = geo(s.lo); hi.computeBoundingBox(); const b = hi.boundingBox, dy = Math.min(s.foot, b.min.y), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    for (const g of [hi, lo]) { g.translate(-cx, -dy, -cz); g.computeBoundingBox(); g.computeBoundingSphere(); g.addGroup(0, g.index.count, 0); } return { name: s.name, kind: s.kind, fit: s.fit, foot: s.foot - dy, geo: hi, lo, hull: hull(lo, s.foot - dy) }; });
}
function hull(g, foot) { // twelve sides round what stands from the ground to a little over your knees: what stops you
  const P = g.attributes.position, h = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; let r = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i) - foot; if (y < -0.1 || y > 1.1) continue; const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z); if (d > r && Math.abs(Math.atan2(Math.sin(Math.atan2(z, x) - a), Math.cos(Math.atan2(z, x) - a))) < 0.32) r = d; } h.push(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94); } return h; }
function skin(THREE, U, foot) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), uFoot = { value: foot };
  // over the near plants' own patch (vegetation.js patchNear): the fade between levels stays its business
  m.userData.over = sh => { Object.assign(sh.uniforms, U, { uFoot });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRock; uniform float uFoot; varying vec3 vRp, vRn, vRk; varying float vUp; flat varying vec3 vRid; flat varying mat3 vRm;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nfloat rS = 1.0; mat3 rM = mat3(1.0); vRid = vec3(0.0);\n#ifdef USE_INSTANCING\nrS = length(instanceMatrix[1].xyz); rM = mat3(instanceMatrix) / rS; vRid = fract(instanceMatrix[3].xyz * vec3(0.137, 0.0, 0.211)) * 37.0;\n#endif\nvRp = position * rS; vRn = normal; vRk = aRock.xyz; vUp = (position.y - uFoot) * rS; vRm = mat3(modelMatrix) * rM;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp, vRn, vRk; varying float vUp; flat varying vec3 vRid; flat varying mat3 vRm; vec3 rN; float rR;\n' + GRANITE)
      .replace('#include <color_fragment>', 'rN = normalize(vRn); diffuseColor.rgb = granite(vRp, rN, normalize(vRm * rN), vRk, vUp, vRid, rR);\n#include <color_fragment>')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vRm * rN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vRk.x * (0.4 + 0.6 * vRk.x); reflectedLight.indirectSpecular *= vRk.x; reflectedLight.directDiffuse *= mix(1.0, smoothstep(0.0, 0.5, vRk.x), 0.6);'); };
  m.userData.overKey = 'granite2';
  // its colour alone, for the far picture (proctrees.js speciesFrom); there the shade of its hollows is painted in
  m.userData.bake = () => new THREE.ShaderMaterial({ uniforms: { ...U, uFoot }, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aRock; uniform float uFoot; varying vec3 vRp, vRn, vRk; varying float vUp; void main() { vRp = position * 1.3; vRn = normal; vRk = aRock.xyz; vUp = (position.y - uFoot) * 1.3; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vRp, vRn, vRk; varying float vUp;\n' + GRANITE + 'void main() { float r; vec3 n = normalize(vRn), c = granite(vRp, n, n, vRk, vUp, vec3(5.0), r); gl_FragColor = vec4(c * (0.35 + 0.65 * vRk.x), 1.0); }' });
  return m;
}
