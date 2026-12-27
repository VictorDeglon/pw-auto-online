// Where the ground is too steep to hold soil it is rock: road cuts, canyon walls, the bluffs. Modelled, not painted: upright faces between ledges, blocks standing proud or fallen away along
// the rock's own joints, dust and dry moss on the ledges, dead grass in the cracks. It comes in slowly: from about 34 degrees the soil thins and stones show (src/nature/ground.js draws that),
// from 38 the first ledges stand out of it, past 48 it is all cliff. Two rocks: jointed granite inland; toward the coast the tan sandstone of the mesas, in beds, with bands of cobble.
//   rockAt(rise / run) -> 0..1        how much of the ground there is bare rock: the plants, the grass and the ground's colour ask this too
//   for (const _ of buildCliffs(THREE, { x0, z0, size, chunk, ground(x, z), clear(x, z) -> metres to the nearest thing it must keep off, fine(x, z), sand(x, z) -> 0..1, mat, weeds, due, add(mesh, kind) })) ...
//   cliffMaterial(THREE, U)           U: the granite's scans (src/nature/granite.js). Its cracks are gaps, not lines: the ray of the eye goes down into them, and the sun's (cutAt)
import { GRANITE } from '../nature/granite.js';
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const ROCK_FROM = 0.72, ROCK_ALL = 1.12;
export const rockAt = steep => ss(ROCK_FROM, ROCK_ALL, steep);
// which rock: the mesas' sandstone and cobble west of a line that runs from the coast at Oceanside past Poway to Otay, granite east of it
export const sandAt = (x, z) => { const b = z < 0 ? -500 + z * 0.7 : -500 + z * 0.2375; return 1 - ss(-900, 900, x - b + (n2(x * 0.0012, z * 0.0012, 61) - 0.5) * 3000); };
const h3 = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function n2(x, z, s = 0) { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h3(i, j, s), b = h3(i + 1, j, s), c = h3(i, j + 1, s), d = h3(i + 1, j + 1, s); return a + (b - a) * f + (c + (d - c) * f - a - (b - a) * f) * g; }
function n3(x, y, z) { const k = Math.floor(y); let f = y - k; f = f * f * (3 - 2 * f); return n2(x, z, k * 7 + 11) * (1 - f) + n2(x, z, k * 7 + 18) * f; }
// the joints: two upright sets and the beds. Their numbers count blocks; the fraction is where in the block
const A0 = 0.52, B0 = 1.98, nA = [Math.cos(A0), 0.06, Math.sin(A0)], nB = [Math.cos(B0), -0.09, Math.sin(B0)];
function joints(x, y, z, out) { const w = n2(x * 0.11, z * 0.11, 3) - 0.5, v = n2(x * 0.07 + 40, z * 0.07 + y * 0.09, 5) - 0.5;
  out[0] = (x * nA[0] + y * nA[1] + z * nA[2]) / 2.7 + w * 1.5; out[1] = (x * nB[0] + y * nB[1] + z * nB[2]) / 3.4 + v * 1.7; out[2] = (y + x * 0.07 - z * 0.05) / 2.3 + (n2(x * 0.045, z * 0.045, 9) - 0.5) * 2.2 + 0.18 * w; return out; }

// Where the blocks part, the same in the mesh and in its shader (CUT below): no joint keeps its distance, and the upright ones start afresh in every bed, so they meet it in T's as laid stone does. Everything repeats after 64
const wrap = k => ((k % 64) + 64) % 64, jH = k => { k = wrap(k); const v = (k * k * 13 + k * 27) / 64; return v - Math.floor(v); }, jJ = k => k + (jH(k) - 0.5) * 0.62;
const jC = (x, out) => { const k = Math.floor(x + 0.5), b = jJ(k); if (x < b) { out[0] = x - jJ(k - 1); out[1] = b - x; out[2] = k - 1; } else { out[0] = x - b; out[1] = jJ(k + 1) - x; out[2] = k; } return out; };
const cA = [0, 0, 0], cB = [0, 0, 0], cC = [0, 0, 0];

export function* buildCliffs(THREE, o) {
  const { x0, z0, size, due } = o, C = 4, N = Math.ceil(size / C), G = new Float32Array((N + 1) * (N + 1)), stats = { cells: 0, tris: 0, weeds: 0 };
  for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) G[j * (N + 1) + i] = o.ground(x0 + i * C, z0 + j * C); if (due()) yield; }
  // how steep each 4 m of it is, the steepest of its corners; blocks of 24 m with any rock in them are built
  const B = 6, NB = Math.ceil(N / B), st = (i, j) => { const k = j * (N + 1) + i; return Math.max(Math.hypot(G[k + 1] - G[k], G[k + N + 1] - G[k]), Math.hypot(G[k + N + 2] - G[k + N + 1], G[k + N + 2] - G[k + 1])) / C; };
  const CH = o.chunk || 500, NC = Math.ceil(size / CH), parts = new Map(), jn = [0, 0, 0], K = new Map();
  const surf = (x, z) => o.ground(x, z);
  for (let bj = 0; bj < NB; bj++) for (let bi = 0; bi < NB; bi++) { let most = 0; for (let j = bj * B; j < Math.min(N, bj * B + B); j++) for (let i = bi * B; i < Math.min(N, bi * B + B); i++) most = Math.max(most, st(i, j)); if (most < ROCK_FROM) continue;
    if (due()) yield; const X0 = x0 + bi * B * C, Z0 = z0 + bj * B * C, W = B * C, fine = !o.fine || o.fine(X0 + W / 2, Z0 + W / 2), S = fine ? 0.5 : 1.2, n = Math.round(W / S), M = n + 3, P = new Float32Array(M * M * 3), Q = new Float32Array(M * M * 5), R = Math.max(1, Math.round(1.6 / S)), HW = M + 2 * R, H = new Float32Array(HW * HW), hx = (i, j) => H[(j + R) * HW + i + R]; let any = false; // (R past the edge: both sides of a seam work out the same slope there)
    for (let j = -R; j < M + R; j++) for (let i = -R; i < M + R; i++) H[(j + R) * HW + i + R] = surf(X0 + (i - 1) * S, Z0 + (j - 1) * S);
    for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) { const x = X0 + (i - 1) * S, z = Z0 + (j - 1) * S, y = hx(i, j), i0 = i - R, i1 = i + R, j0 = j - R, j1 = j + R, gx = (hx(i1, j) - hx(i0, j)) / ((i1 - i0) * S), gz = (hx(i, j1) - hx(i, j0)) / ((j1 - j0) * S), steep = Math.hypot(gx, gz), k = j * M + i;
      let m = rockAt(steep + (n2(x * 0.16, z * 0.16, 21) - 0.5) * 0.34 + (n2(x * 0.5, z * 0.5, 22) - 0.5) * 0.14), far = m > 0 ? o.clear(x, z) : 0; m *= ss(0.5, 2.6, far); const l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l, dx = steep > 0.01 ? -gx / steep : 0, dz = steep > 0.01 ? -gz / steep : 0;
      if (m <= 0.002) { P[k * 3] = x - nx * 0.4; P[k * 3 + 1] = y - 0.45; P[k * 3 + 2] = z - nz * 0.4; Q[k * 5] = 0; joints(x, y, z, jn); Q[k * 5 + 1] = jn[0]; Q[k * 5 + 2] = jn[1]; Q[k * 5 + 3] = jn[2]; Q[k * 5 + 4] = 0.3; continue; } any = true; joints(x, y, z, jn); const sand = o.sand ? o.sand(x, z) : 0;
      jC(jn[2], cC); const c = cC[2]; jC(jn[0] + jH(c), cA); jC(jn[1] + jH(c + 11), cB); const a = cA[2], b = cB[2], tall = cC[0] + cC[1], f = cC[0] / tall, big = 2.3 * tall, amp = ss(0, 0.8, m) * Math.min(1, far / 5 + 0.15);
      // each bed stands upright: its top comes out over its foot, and the next begins back at the slope, a ledge
      const r = jH(a * 27 + b * 35 + c * 51), step = f * big / Math.max(0.75, steep) * (0.55 + 0.4 * jH(c * 7 + a + 5)) * (sand > 0.5 ? 0.8 : 1), blk = r * (sand > 0.5 ? 0.5 : 1.05) - (r < 0.12 ? 0.4 : 0) + (cA[0] - cA[1]) * (jH(a * 9 + b * 5 + c) - 0.5) * 0.5 + (cB[0] - cB[1]) * (jH(a * 3 + b * 17 + c) - 0.5) * 0.5, rough = (n3(x * 0.62, y * 0.62, z * 0.62) - 0.5) * 0.34 + (n3(x * 1.7, y * 1.7, z * 1.7) - 0.5) * 0.2, bay = (n2(x * 0.055, z * 0.055, 31) - 0.5) * 1.3;
      const e = Math.min(cA[0] * 2.7, cA[1] * 2.7, cB[0] * 3.4, cB[1] * 3.4), groove = -0.16 * (1 - ss(0.1, 0.4, e)) * (sand > 0.5 ? 0.4 : 1), top = f > 0.9 ? -(f - 0.9) * 1.6 : 0, beds = sand > 0.5 ? (Math.abs(((jn[2] * 4) % 1 + 1) % 1 - 0.5) - 0.25) * 0.34 : 0;
      const oh = (step + top) * amp, on0 = 0.42 + blk + rough + bay * 0.5 + groove + beds, on = (on0 > 0.3 ? on0 : 0.3 / (1 + (0.3 - on0) * 2.2)) * amp + (m - 0.5 < 0 ? (m - 0.5) * 0.9 : 0); /* (never back behind the ground: that used to show through as flat patches) */ P[k * 3] = x + dx * oh + nx * on; P[k * 3 + 1] = y + ny * on * 0.8; P[k * 3 + 2] = z + dz * oh + nz * on; Q[k * 5] = m; Q[k * 5 + 1] = jn[0]; Q[k * 5 + 2] = jn[1]; Q[k * 5 + 3] = jn[2]; Q[k * 5 + 4] = r; } if (due()) yield; }
    if (!any) continue; stats.cells++;
    const ci = Math.min(NC - 1, Math.floor((X0 - x0) / CH)), cj = Math.min(NC - 1, Math.floor((Z0 - z0) / CH)), ck = cj * NC + ci; let D = parts.get(ck); if (!D) { const ox = Math.floor(x0 + (ci + 0.5) * CH), oz = Math.floor(z0 + (cj + 0.5) * CH); joints(ox, 0, oz, jn); parts.set(ck, D = { ox, oz, base: jn.map(v => Math.floor(v / 64) * 64), p: [], n: [], r: [], j: [], i: [], w: [] }); }
    const id = new Int32Array(M * M).fill(-1), v3 = k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], at = k => { if (id[k] >= 0) return id[k]; const j = Math.floor(k / M), i = k % M, a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(M - 1, j + 1), L = v3(j * M + a), Rr = v3(j * M + b), U = v3(c * M + i), Dn = v3(d * M + i); let ux = Rr[0] - L[0], uy = Rr[1] - L[1], uz = Rr[2] - L[2], vx = Dn[0] - U[0], vy = Dn[1] - U[1], vz = Dn[2] - U[2], nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // open sky: less where its neighbours stand out past it
      const mx = (L[0] + Rr[0] + U[0] + Dn[0]) / 4 - P[k * 3], my = (L[1] + Rr[1] + U[1] + Dn[1]) / 4 - P[k * 3 + 1], mz = (L[2] + Rr[2] + U[2] + Dn[2]) / 4 - P[k * 3 + 2], cave = (mx * nx + my * ny + mz * nz) / S, sky = Math.max(0.3, Math.min(1, 0.86 - cave * 1.7)) * (0.8 + 0.2 * Math.max(0, ny)), q = D.p.length / 3; D.p.push(P[k * 3] - D.ox, P[k * 3 + 1], P[k * 3 + 2] - D.oz); D.n.push(nx * 127, ny * 127, nz * 127, 0); D.r.push(sky * 255, Q[k * 5] * 255, 255 * (0.12 + 0.55 * Q[k * 5 + 4] * Q[k * 5 + 4]), 255 * (o.sand ? o.sand(P[k * 3], P[k * 3 + 2]) : 0)); D.j.push(Q[k * 5 + 1] - D.base[0], Q[k * 5 + 2] - D.base[1], Q[k * 5 + 3] - D.base[2]);
      if (i > 0 && j > 0 && i < M - 1 && j < M - 1 && ny > 0.62 && Q[k * 5] > 0.4) { const f = h3(Math.round(P[k * 3] * 9), Math.round(P[k * 3 + 2] * 9), 77); if (f < (fine ? 0.22 : 0.3)) D.w.push(P[k * 3] - D.ox, P[k * 3 + 1], P[k * 3 + 2] - D.oz, f * 40); } return (id[k] = q); };
    for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const a = j * M + i, b = a + 1, c = a + M, d = c + 1; if (Q[a * 5] <= 0 && Q[b * 5] <= 0 && Q[c * 5] <= 0 && Q[d * 5] <= 0) continue; const A = at(a), Bb = at(b), Cc = at(c), Dd = at(d); if (Math.abs(P[a * 3 + 1] - P[d * 3 + 1]) < Math.abs(P[b * 3 + 1] - P[c * 3 + 1])) D.i.push(A, Cc, Dd, A, Dd, Bb); else D.i.push(A, Cc, Bb, Bb, Cc, Dd); }
  }
  for (const D of parts.values()) { if (!D.i.length) continue; if (due()) yield; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(D.n), 4, true)); g.setAttribute('aRock', new THREE.BufferAttribute(Uint8Array.from(D.r), 4, true)); g.setAttribute('aJoint', new THREE.Float32BufferAttribute(D.j, 3)); g.setIndex(D.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(D.i, 1) : new THREE.Uint16BufferAttribute(D.i, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, o.mat); m.position.set(D.ox, 0, D.oz); m.name = 'cliffs'; m.castShadow = m.receiveShadow = true; stats.tris += D.i.length / 3; o.add(m, 'rock');
    if (o.weeds && D.w.length) { const n = Math.min(2600, D.w.length / 4), im = new THREE.InstancedMesh(o.weeds.geo, o.weeds.mat, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), jump = D.w.length / 4 / n; for (let i = 0; i < n; i++) { const k = Math.floor(i * jump) * 4, r = D.w[k + 3], f = r - Math.floor(r), e = (r * 7.31) % 1, t = (r * 3.17) % 1; p.set(D.w[k], D.w[k + 1] - 0.03, D.w[k + 2]); q.setFromAxisAngle(up, f * 6.283); s.setScalar(0.45 + 0.95 * e * e); s.y *= 0.7 + 0.6 * t; m4.compose(p, q, s); im.setMatrixAt(i, m4); im.setColorAt(i, col.setRGB(...(t < 0.62 ? [0.62 + 0.2 * e, 0.5 + 0.12 * e, 0.27] : t < 0.85 ? [0.36, 0.33, 0.17] : [0.3, 0.2, 0.12]))); }
      im.position.copy(m.position); im.computeBoundingSphere(); im.name = 'cliff weeds'; im.castShadow = false; im.receiveShadow = true; stats.weeds += n; o.add(im, 'weeds'); } }
  return stats;
}

// what grows in a crack: a tuft of dead grass, some of it bent over, thin stalks with seed heads standing out of it
export function crackWeeds(THREE) {
  const p = [], n = [], c = [], ix = []; let s = 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (let b = 0; b < 46; b++) { const a = r() * 6.283, stalk = b > 38, h = stalk ? 0.42 + 0.2 * r() : 0.14 + 0.22 * r(), lean = (stalk ? 0.12 : 0.4) + 0.75 * r() * (stalk ? 0.5 : 1), w = stalk ? 0.0022 : 0.0028 + 0.0034 * r(), bx = (r() - 0.5) * 0.13, bz = (r() - 0.5) * 0.13, dx = Math.cos(a), dz = Math.sin(a), k = p.length / 3, SEG = 4;
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, o = lean * h * t * t * 1.3, y = h * t * (1 - 0.32 * lean * t * t), ww = w * (stalk ? (t > 0.72 ? 2.6 * (1.12 - t) * 3 : 1) : 1 - t * 0.92), sh = 0.42 + 0.58 * t; for (const e of [-1, 1]) { p.push(bx + dx * o - dz * ww * e, y, bz + dz * o + dx * ww * e); n.push(dx * 0.25, 0.95, dz * 0.25); c.push(sh, sh * 0.97, sh * 0.9); } if (i < SEG) { const q = k + i * 2; ix.push(q, q + 1, q + 3, q, q + 3, q + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeBoundingSphere(); return { geo: g, mat: Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }), { name: 'cliff-weeds', onBeforeCompile: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); } }) }; // (a blade is as light from behind)
}

export function cliffMaterial(THREE, U, { sink = 16, sun = 7 } = {}) { // sink, sun: how many steps the eye's ray and the sun's take into the clefts (fewer on weak machines)
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 }); m.name = 'cliffs'; m.defines = { ...m.defines, SINK: sink, SUNK: sun };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRock; attribute vec3 aJoint; varying vec3 vRp, vRn, vJt, vEye; varying vec4 vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = cameraPosition - modelMatrix[3].xyz; vRp = position; vRn = normal; vRk = aRock; vJt = aJoint;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
varying vec3 vRp, vRn, vJt; varying vec4 vRk; varying vec3 vEye; vec3 rN; float rR, rOpen, rLit = 1.0;
${GRANITE}
// The joints cut into it: how far down the rock lies at J (the joints' own numbers), in metres. Blocks stand at their own depth and lean their own way; between them clefts, open or shut, their lips rounded or broken off (chip); in some blocks a
// crack that runs out before it gets across. sn: how squarely each set of joints cuts this face (along it there is nothing to see); w0: a pixel's width, what is finer fades. lev: the block's own face, without the clefts
const mat3 JM = mat3(${nA.map((v, i) => [v / 2.7, nB[i] / 3.4, [0.07, 1, -0.05][i] / 2.3].map(q => q.toFixed(5)).join(', ')).join(', ')});
float jH(float k) { k = mod(k, 64.0); return fract((k * k * 13.0 + k * 27.0) / 64.0); }
float jJ(float k) { return k + (jH(k) - 0.5) * 0.62; }
vec3 jC(float x) { float k = floor(x + 0.5), b = jJ(k); return x < b ? vec3(x - jJ(k - 1.0), b - x, k - 1.0) : vec3(x - b, jJ(k + 1.0) - x, k); }
float cleft(float d, float o, float fill, float lip) { float w = mix(0.003, 0.042, o * o), D = mix(0.035, 0.34, o) * fill, r = lip * (0.5 + o); if (d < w) return D; float q = 1.0 - clamp((d - w) / r, 0.0, 1.0); return min(D, r * (1.0 - sqrt(max(0.0, 1.0 - q * q)))); }
float cutAt(vec3 J, vec3 sn, float chip, float fill, float soft, out float lev) {
  vec3 C = jC(J.z), A = jC(J.x + jH(C.z)), B = jC(J.y + jH(C.z + 11.0)); float id = A.z * 27.0 + B.z * 35.0 + C.z * 51.0, r = jH(id + 9.0), r2 = jH(id * 3.0 + 4.0), r3 = jH(id * 5.0 + 1.0);
  lev = (0.015 + 0.10 * r + 0.045 * (1.0 + clamp((A.x - A.y) * (r2 - 0.5) * 2.0 + (B.x - B.y) * (r3 - 0.5) * 2.0 + (C.x - C.y) * (r - 0.5) * 1.6, -1.0, 1.0))) * mix(1.0, 0.35, soft);
  vec3 d = vec3(min(A.x, A.y) * 2.7, min(B.x, B.y) * 3.4, min(C.x, C.y) * 2.3) / max(sn, 0.25) + chip, o = vec3(jH((A.x < A.y ? A.z : A.z + 1.0) * 5.0 + C.z * 3.0 + 17.0), jH((B.x < B.y ? B.z : B.z + 1.0) * 9.0 + C.z * 5.0 + 31.0), jH((C.x < C.y ? C.z : C.z + 1.0) * 7.0 + 2.0) * 0.8 + 0.2); o = smoothstep(vec3(0.2), vec3(1.0), o) * smoothstep(vec3(0.25), vec3(0.5), sn); float lip = mix(0.05, 0.11, r2);
  float h = max(max(cleft(d.x, o.x, fill, lip), cleft(d.y, o.y, fill, lip)), cleft(d.z, o.z, fill, lip));
  if (r3 > 0.42) { float a = r * 6.283, u = (A.x - A.y) * 1.35 * cos(a) + (B.x - B.y) * 1.7 * sin(a) + (C.x - C.y) * 1.15 * (r2 - 0.5) * 1.6, v = (B.x - B.y) * 1.7 * cos(a) - (A.x - A.y) * 1.35 * sin(a) + (C.x - C.y) * 0.8; u += 0.09 * step(0.0, v) - 0.05 * step(0.55, v) + (r2 - 0.5) * 0.7; h = max(h, cleft(abs(u) + chip * 0.7, 0.34 * smoothstep(0.9, -0.2, v + (r - 0.5) * 0.8), fill, 0.03)); }
  return lev + h; }
vec3 cliff(out vec3 n, out float rough, out float open) {
  vec3 p = vRp, dpx = dFdx(p), dpy = dFdy(p), wn = normalize(vRn); float px = max(length(dpx), length(dpy)), sand = smoothstep(0.35, 0.65, vRk.w + (gN(p * 0.12) - 0.5) * 0.3), up = 9.0, hk = gN(p * 0.33 + 7.0);
  vec3 gn = cross(dpx, dpy); gn *= sign(dot(gn, wn)) / max(length(gn), 1e-9); vec3 ln = normalize(mix(wn, gn, 0.6)); // the face as it is, not as it is smoothed: the scans lie on this one, or they'd be dragged out in streaks over every lip
  // look into it: the eye's ray goes on down until it meets the rock (near only: past some thirty metres a cleft is a line)
  vec3 V = normalize(p - vEye), J0 = vJt, jx = normalize(vec3(${nA.map(v => v.toFixed(3)).join(', ')})), jz = normalize(vec3(${nB.map(v => v.toFixed(3)).join(', ')})), dt = vec3(dot(wn, jx), dot(wn, jz), wn.y), sn = sqrt(max(vec3(0.0), 1.0 - dt * dt));
  float near = 1.0 - smoothstep(0.022, 0.05, px), rag = gN(p * 5.3) * 0.6 + gN(p * 17.0) * 0.4 - 0.5, chip = rag * 0.075, fill = 0.35 + 0.95 * smoothstep(0.25, 0.7, hk), lev = 0.0, s = 0.0, lit = 1.0, down = max(-dot(V, wn), 0.22), h = 0.0;
  if (near > 0.0) { vec3 step1 = V / down, JV = JM * step1; float a = 0.0, ha = 0.0, b = 0.0; for (int i = 1; i <= SINK; i++) { float f = float(i) / float(SINK); b = 0.5 * f * mix(f, 1.0, 0.25); h = cutAt(J0 + JV * b, sn, chip, fill, sand, lev); if (h < b) break; a = b; ha = h; } for (int i = 0; i < 3; i++) { float m = (a + b) * 0.5; h = cutAt(J0 + JV * m, sn, chip, fill, sand, lev); if (h < m) b = m; else a = m; } s = min(b, 0.5) * near; p += step1 * s; J0 += JV * s; }
  // the way it faces there: down the walls of a cleft, over its lip, the block's own lean
  vec3 T = normalize(abs(wn.y) < 0.9 ? cross(wn, vec3(0.0, 1.0, 0.0)) : vec3(1.0, 0.0, 0.0)), Bt = cross(wn, T); float e = max(0.006, px * 0.8), l1; h = cutAt(J0, sn, chip, fill, sand, lev); float lv = lev, hu = cutAt(J0 + JM * T * e, sn, chip, fill, sand, l1) - h, hv = cutAt(J0 + JM * Bt * e, sn, chip, fill, sand, l1) - h, hu2 = h - cutAt(J0 - JM * T * e, sn, chip, fill, sand, l1), hv2 = h - cutAt(J0 - JM * Bt * e, sn, chip, fill, sand, l1);
  vec2 gr = vec2(abs(hu) > abs(hu2) ? hu : hu2, abs(hv) > abs(hv2) ? hv : hv2) / e; float gl = length(gr); gr *= min(gl, 2.6) / max(gl, 1e-4) * mix(0.55, 1.0, near); vec3 cn = normalize(wn + T * gr.x + Bt * gr.y);
  // and does the sun get down there
  #if NUM_DIR_LIGHTS > 0
  if (near > 0.0) { vec3 L = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz; float ln2 = dot(L, wn); if (ln2 > 0.02 && SUNK > 0) { vec3 JL = JM * L; float most = 0.0; for (int i = 1; i <= SUNK; i++) { float t = 0.42 * pow(float(i) / float(SUNK), 1.7), q = h - t * ln2; if (q < 0.0) break; most = max(most, (q - cutAt(J0 + JL * t, sn, chip, fill, sand, l1)) / (0.012 + t * 0.12)); } lit = 1.0 - near * smoothstep(0.0, 1.0, most); } }
  lit *= smoothstep(0.0, 0.3, dot((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz, wn)); // a face turning away from the sun loses it slowly: the shadow map only makes dots there
  #endif
  float deep = max(0.0, h - lv), k = smoothstep(0.03, 0.16, deep) * mix(clamp(0.03 / px, 0.0, 1.0), 1.0, near), kk = smoothstep(0.012, 0.09, deep); n = cn; ln = normalize(mix(ln, cn, 0.5 * kk));
  // the scans on it, and what the granite's skin knows of water, lichen, iron and grain (src/nature/granite.js)
  vec3 r = vec3(vRk.x, 0.0, vRk.z), nl = ln, c = granite(p, nl, ln, r, up, vec3(3.0), rough); n = normalize(n + (nl - ln)); // (its scans on the face as it lies; their grain bent into the way it faces)
  { vec3 sN = cn, sb = vec3(0.0); vec4 T = gLay(uGc1, uGn1, p, 3.1, ln, 1.3, sb, dpx, dpy); vec3 sb2 = vec3(0.0); vec4 T2 = gLay(uGc0, uGn0, p.yzx, 1.2, ln.yzx, 0.8, sb2, dpx.yzx, dpy.yzx); sN = normalize(sN + sb + sb2.zxy); float bed = p.y * 1.0 + (gN(p * 0.2) - 0.5) * 1.4, b1 = gN(vec3(p.x * 0.05, bed * 2.3, p.z * 0.05)), b2 = gN(vec3(p.x * 0.3, bed * 11.0, p.z * 0.3)), iron = smoothstep(0.55, 0.8, gN(vec3(p.x * 0.09, bed * 0.8, p.z * 0.09) + 9.0));
    vec3 s = mix(vec3(0.46, 0.355, 0.225), vec3(0.60, 0.50, 0.355), b1); s = mix(s, vec3(0.45, 0.255, 0.125), iron * 0.65); s *= 0.8 + 0.4 * b2; s *= 0.62 + 0.76 * dot(T.rgb, vec3(0.333)) * (0.6 + 0.8 * T2.a);
    float grit = gN(p * 31.0), peb = smoothstep(0.66, 0.8, gN(p * 14.0)) * smoothstep(0.5, 0.62, gN(vec3(p.x * 0.05, bed * 0.42, p.z * 0.05) + 23.0)) * (1.0 - smoothstep(0.02, 0.07, px)); s *= 0.93 + 0.14 * grit; s = mix(s, s * vec3(0.74, 0.68, 0.64), peb * 0.6); // grit, and pebbles in some of the beds
    float run = gN(vec3(p.x * 1.7, p.y * 0.22, p.z * 1.7)); s *= 1.0 - 0.34 * smoothstep(0.55, 0.85, run) * (1.0 - smoothstep(0.3, 0.8, wn.y)); c = mix(c, pow(max(s, vec3(0.0)), vec3(1.35)) * 0.86, sand); n = normalize(mix(n, sN, sand)); rough = mix(rough, 0.97, sand); }
  // the warm dust of the dry season on every ledge, soil in the cracks and down the first of the edges, where it goes back under the ground
  float led = smoothstep(0.5, 0.86, wn.y + (gN(p * 2.7) - 0.5) * 0.3), edge = 1.0 - smoothstep(0.25, 0.75, vRk.y + (gN(p * 1.3) - 0.5) * 0.35), dust = max(led * 0.72, edge * 0.85); c = mix(c, vec3(0.30, 0.215, 0.125) * (0.7 + 0.6 * gN(p * 9.0)), dust * (1.0 - k * 0.5));
  // dry moss: cushions along the cracks and on the ledges, thicker to the north, brown at the heart, a little olive where it was last wet
  float m1 = gN(p * 7.0), m2 = gN(p * 23.0), byCleft = smoothstep(0.004, 0.03, deep) * (1.0 - smoothstep(0.06, 0.14, deep)), moss = smoothstep(0.62, 0.8, max(byCleft, led * 0.6) * 0.5 + m1 * 0.42 + m2 * 0.16 + max(0.0, -wn.z) * 0.12 + (hk - 0.5) * 0.4) * (1.0 - smoothstep(0.02, 0.12, px) * 0.5); vec3 mc = mix(vec3(0.12, 0.088, 0.045), vec3(0.2, 0.165, 0.085), m2) * (0.7 + 0.6 * gN(p * 61.0)); c = mix(c, mc, moss * 0.6); n = normalize(n + wn * moss * 0.4);
  // down in a cleft: soil blown in, less sky the deeper; no paint: what is dark there is dark because no light gets in
  c = mix(c, vec3(0.17, 0.12, 0.07) * (0.7 + 0.6 * m2), k * 0.6 * smoothstep(0.3, 1.0, fill)); open = vRk.x * (1.0 - 0.82 * smoothstep(0.015, 0.2, deep)); rLit = lit; return c; }
`).replace('#include <color_fragment>', 'diffuseColor.rgb = cliff(rN, rR, rOpen);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rR;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(rN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= rOpen; reflectedLight.indirectSpecular *= rOpen; reflectedLight.directDiffuse *= rLit; reflectedLight.directSpecular *= rLit;'); };
  m.customProgramCacheKey = () => 'cliffs-3'; return m;
}

// The same for Poway itself, in squares of half a kilometre round you, built a few milliseconds a frame, nearest first
//   const F = createCliffField(THREE, { scene, bounds: [x0, z0, x1, z1], ground, clear, fine, sand, mat, weeds, reach })      F.update(x, z, ms)
export function createCliffField(THREE, o) {
  const S = 500, [bx0, bz0, bx1, bz1] = o.bounds, i0 = Math.ceil(bx0 / S), i1 = Math.floor(bx1 / S) - 1, j0 = Math.ceil(bz0 / S), j1 = Math.floor(bz1 / S) - 1, done = new Map(), F = { done, tris: 0, group: new THREE.Group() }; let job = null, end = 0, look = 0; F.group.name = 'cliffs'; F.group.matrixAutoUpdate = false; o.scene.add(F.group);
  const dist = (i, j, x, z) => Math.hypot(Math.max(0, i * S - x, x - (i + 1) * S), Math.max(0, j * S - z, z - (j + 1) * S));
  F.update = (x, z, ms = 2) => { end = performance.now() + ms;
    if (--look < 0) { look = 20; const R = o.reach; for (const [k, t] of done) { const d = dist(t.i, t.j, x, z); for (const m of t.list) m.visible = d < (m.name === 'cliffs' ? R : R * 0.3); if (d > R * 2 && t !== job) { for (const m of t.list) { F.group.remove(m); if (m.name === 'cliffs') m.geometry.dispose(); else m.dispose(); } F.tris -= t.tris || 0; done.delete(k); } }
      if (!job) { let best = null, bd = R; for (let j = Math.max(j0, Math.floor((z - R) / S)); j <= Math.min(j1, Math.floor((z + R) / S)); j++) for (let i = Math.max(i0, Math.floor((x - R) / S)); i <= Math.min(i1, Math.floor((x + R) / S)); i++) { const d = dist(i, j, x, z) + 0.001 * Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z); if (d < bd && !done.has(i + '_' + j)) { bd = d; best = [i, j]; } }
        if (best) { const [i, j] = best; job = { i, j, list: [] }; done.set(i + '_' + j, job); const T = job; T.J = buildCliffs(THREE, { x0: i * S, z0: j * S, size: S, chunk: S, ground: o.ground, clear: o.clear, fine: o.fine, sand: o.sand, mat: o.mat, weeds: o.weeds, due: () => performance.now() > end, add: m => { m.updateMatrix(); m.matrixAutoUpdate = false; T.list.push(m); } }); } } }
    while (job && performance.now() < end) { const r = job.J.next(); if (r.done) { job.J = null; job.tris = r.value.tris; F.tris += r.value.tris; for (const m of job.list) F.group.add(m); job = null; look = 0; } } };
  return F;
}
