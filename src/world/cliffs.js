// Where the ground is too steep to hold soil it is rock: road cuts, canyon walls, the bluffs. Modelled, not painted: upright faces between ledges, blocks standing proud or fallen away along
// the rock's own joints, dust and dry moss on the ledges, dead grass in the cracks. It comes in slowly: from about 34 degrees the soil thins and stones show (src/nature/ground.js draws that),
// from 38 the first ledges stand out of it, past 48 it is all cliff. Two rocks: jointed granite inland; toward the coast the tan sandstone of the mesas, in beds, with bands of cobble.
//   rockAt(rise / run) -> 0..1        how much of the ground there is bare rock: the plants, the grass and the ground's colour ask this too
//   for (const _ of buildCliffs(THREE, { x0, z0, size, chunk, ground(x, z), clear(x, z) -> metres to the nearest thing it must keep off, fine(x, z), sand(x, z) -> 0..1, mat, weeds, due, add(mesh, kind) })) ...
//   cliffMaterial(THREE, U)           U: the granite's scans (src/nature/granite.js)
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

export function* buildCliffs(THREE, o) {
  const { x0, z0, size, due } = o, C = 4, N = Math.ceil(size / C), G = new Float32Array((N + 1) * (N + 1)), stats = { cells: 0, tris: 0, weeds: 0 };
  for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) G[j * (N + 1) + i] = o.ground(x0 + i * C, z0 + j * C); if (due()) yield; }
  // how steep each 4 m of it is, the steepest of its corners; blocks of 24 m with any rock in them are built
  const B = 6, NB = Math.ceil(N / B), st = (i, j) => { const k = j * (N + 1) + i; return Math.max(Math.hypot(G[k + 1] - G[k], G[k + N + 1] - G[k]), Math.hypot(G[k + N + 2] - G[k + N + 1], G[k + N + 2] - G[k + 1])) / C; };
  const CH = o.chunk || 500, NC = Math.ceil(size / CH), parts = new Map(), jn = [0, 0, 0], K = new Map();
  const surf = (x, z) => o.ground(x, z);
  for (let bj = 0; bj < NB; bj++) for (let bi = 0; bi < NB; bi++) { let most = 0; for (let j = bj * B; j < Math.min(N, bj * B + B); j++) for (let i = bi * B; i < Math.min(N, bi * B + B); i++) most = Math.max(most, st(i, j)); if (most < ROCK_FROM) continue;
    if (due()) yield; const X0 = x0 + bi * B * C, Z0 = z0 + bj * B * C, W = B * C, fine = !o.fine || o.fine(X0 + W / 2, Z0 + W / 2), S = fine ? 0.5 : 1.2, n = Math.round(W / S), M = n + 3, P = new Float32Array(M * M * 3), Q = new Float32Array(M * M * 5), H = new Float32Array((M + 2) * (M + 2)), hx = (i, j) => H[(j + 1) * (M + 2) + i + 1]; let any = false;
    for (let j = -1; j <= M; j++) for (let i = -1; i <= M; i++) H[(j + 1) * (M + 2) + i + 1] = surf(X0 + (i - 1) * S, Z0 + (j - 1) * S);
    const R = Math.max(1, Math.round(1.6 / S));
    for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) { const x = X0 + (i - 1) * S, z = Z0 + (j - 1) * S, y = hx(i, j), i0 = Math.max(-1, i - R), i1 = Math.min(M, i + R), j0 = Math.max(-1, j - R), j1 = Math.min(M, j + R), gx = (hx(i1, j) - hx(i0, j)) / ((i1 - i0) * S), gz = (hx(i, j1) - hx(i, j0)) / ((j1 - j0) * S), steep = Math.hypot(gx, gz), k = j * M + i;
      let m = rockAt(steep + (n2(x * 0.16, z * 0.16, 21) - 0.5) * 0.34 + (n2(x * 0.5, z * 0.5, 22) - 0.5) * 0.14), far = m > 0 ? o.clear(x, z) : 0; m *= ss(0.5, 2.6, far); const l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l, dx = steep > 0.01 ? -gx / steep : 0, dz = steep > 0.01 ? -gz / steep : 0;
      if (m <= 0.002) { P[k * 3] = x - nx * 0.4; P[k * 3 + 1] = y - 0.45; P[k * 3 + 2] = z - nz * 0.4; Q[k * 5] = 0; joints(x, y, z, jn); Q[k * 5 + 1] = jn[0]; Q[k * 5 + 2] = jn[1]; Q[k * 5 + 3] = jn[2]; Q[k * 5 + 4] = 0.3; continue; } any = true; joints(x, y, z, jn); const sand = o.sand ? o.sand(x, z) : 0;
      const a = Math.floor(jn[0]), b = Math.floor(jn[1]), c = Math.floor(jn[2]), f = jn[2] - c, big = 2.3, amp = ss(0, 0.8, m) * Math.min(1, far / 5 + 0.15);
      // each bed stands upright: its top comes out over its foot, and the next begins back at the slope, a ledge
      const step = f * big / Math.max(0.75, steep) * (0.62 + 0.3 * h3(c, a >> 1, 5)) * (sand > 0.5 ? 0.8 : 1), r = h3(a, b, c), blk = (r - 0.42) * (sand > 0.5 ? 0.5 : 1.15) - (r < 0.1 ? 0.55 : 0), rough = (n3(x * 0.62, y * 0.62, z * 0.62) - 0.5) * 0.62 + (n3(x * 1.7, y * 1.7, z * 1.7) - 0.5) * 0.26, bay = (n2(x * 0.055, z * 0.055, 31) - 0.5) * 1.3;
      const e = Math.min(Math.abs(jn[0] - Math.round(jn[0])) * 2.7, Math.abs(jn[1] - Math.round(jn[1])) * 3.4), groove = -0.22 * (1 - ss(0.1, 0.5, e)) * (sand > 0.5 ? 0.4 : 1), top = f > 0.88 ? -(f - 0.88) * 1.2 : 0, beds = sand > 0.5 ? (Math.abs(((jn[2] * 4) % 1 + 1) % 1 - 0.5) - 0.25) * 0.34 : 0;
      const oh = (step + top) * amp, on = (blk + rough + bay * 0.6 + groove + beds) * amp + (m - 0.5 < 0 ? (m - 0.5) * 0.9 : 0); P[k * 3] = x + dx * oh + nx * on; P[k * 3 + 1] = y + ny * on * 0.8; P[k * 3 + 2] = z + dz * oh + nz * on; Q[k * 5] = m; Q[k * 5 + 1] = jn[0]; Q[k * 5 + 2] = jn[1]; Q[k * 5 + 3] = jn[2]; Q[k * 5 + 4] = r; } if (due()) yield; }
    if (!any) continue; stats.cells++;
    const ci = Math.min(NC - 1, Math.floor((X0 - x0) / CH)), cj = Math.min(NC - 1, Math.floor((Z0 - z0) / CH)), ck = cj * NC + ci; let D = parts.get(ck); if (!D) { const ox = Math.floor(x0 + (ci + 0.5) * CH), oz = Math.floor(z0 + (cj + 0.5) * CH); joints(ox, 0, oz, jn); parts.set(ck, D = { ox, oz, base: jn.map(Math.floor), p: [], n: [], r: [], j: [], i: [], w: [] }); }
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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeBoundingSphere(); return { geo: g, mat: Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }), { name: 'cliff-weeds' }) };
}

export function cliffMaterial(THREE, U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 }); m.name = 'cliffs';
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRock; attribute vec3 aJoint; varying vec3 vRp, vRn, vJt; varying vec4 vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp = position; vRn = normal; vRk = aRock; vJt = aJoint;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRp, vRn, vJt; varying vec4 vRk; vec3 rN; float rR, rOpen;
${GRANITE}
// a joint: dark where it is open, its lips worn round. x: how far down in it, yz: which way its near side falls (along the joint's own number)
vec2 crackOf(float v, float per, float wide, float px) { float f = v - floor(v + 0.5), d = abs(f) * per, w = max(wide, px * 0.8); return vec2((1.0 - smoothstep(w * 0.35, w, d)) * min(1.0, wide / max(px * 0.55, 1e-5)), sign(f) * smoothstep(w * 2.6, w * 0.6, d)); }
vec3 cliff(out vec3 n, out float rough, out float open) {
  vec3 p = vRp, wn = normalize(vRn); n = wn; float px = max(length(dFdx(p)), length(dFdy(p))), sand = smoothstep(0.35, 0.65, vRk.w + (gN(p * 0.12) - 0.5) * 0.3), up = 9.0;
  float wv = (gN(p * 1.9) - 0.5) * 0.2 + (gN(p * 6.0) - 0.5) * 0.07; vec3 j = vJt + vec3(wv, wv * 0.8 + 0.03, wv * 0.6); float hk = gN(p * 0.33 + 7.0), hv = gN(p * 0.41 + 19.0);
  // the big joints, wide in places and hairlines in others; and the smaller cracks between them
  vec2 cA = crackOf(j.x, 2.7, mix(0.012, 0.075, smoothstep(0.35, 0.75, hk)), px), cB = crackOf(j.y, 3.4, mix(0.01, 0.06, smoothstep(0.35, 0.75, hv)), px), cC = crackOf(j.z, 2.3, mix(0.02, 0.11, hk), px);
  vec3 j2 = vJt * vec3(3.0, 2.6, 3.0) + (gN(p * 1.1 + 3.0) - 0.5) * 1.3; float g2 = smoothstep(0.5, 0.62, gN(p * 0.7 + 31.0)), g3 = smoothstep(0.45, 0.6, gN(p * 0.6 + 53.0)); vec2 dA = crackOf(j2.x + wv, 0.9, 0.014, px) * g2, dC = crackOf(j2.z + wv * 2.0, 0.76, 0.016, px) * g3;
  float k = max(max(cA.x, cB.x), cC.x), kk = max(k, max(dA.x, dC.x) * 0.8);
  // the scans on it, and what the granite's skin knows of water, lichen, iron and grain (src/nature/granite.js)
  vec3 r = vec3(vRk.x, kk * 0.7, vRk.z); vec3 c = granite(p, n, wn, r, up, vec3(3.0), rough);
  { vec3 sN = n, sb = vec3(0.0), dx = dFdx(p), dy = dFdy(p); vec4 T = gLay(uGc1, uGn1, p, 3.1, wn, 1.3, sb, dx, dy), T2 = gLay(uGc0, uGn0, p.yzx, 1.2, wn.yzx, 0.8, sb, dx.yzx, dy.yzx); float bed = p.y * 1.0 + (gN(p * 0.2) - 0.5) * 1.4, b1 = gN(vec3(p.x * 0.05, bed * 2.3, p.z * 0.05)), b2 = gN(vec3(p.x * 0.3, bed * 11.0, p.z * 0.3)), iron = smoothstep(0.55, 0.8, gN(vec3(p.x * 0.09, bed * 0.8, p.z * 0.09) + 9.0));
    vec3 s = mix(vec3(0.46, 0.355, 0.225), vec3(0.60, 0.50, 0.355), b1); s = mix(s, vec3(0.45, 0.255, 0.125), iron * 0.65); s *= 0.8 + 0.4 * b2; s *= 0.62 + 0.76 * dot(T.rgb, vec3(0.333)) * (0.6 + 0.8 * T2.a);
    // bands of cobble, as the old river left them: rounded, dark or rust, each in its socket
    float band = smoothstep(0.56, 0.63, gN(vec3(p.x * 0.03, bed * 0.42, p.z * 0.03) + 23.0)); if (band > 0.0 && px < 0.09) { vec3 q = p * 5.2 + (gN(p * 2.0) - 0.5) * 0.8, c0 = floor(q), best = vec3(0.0); float dm = 9.0; vec3 idm = vec3(0.0); for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) for (int e = -1; e < 2; e++) { vec3 o = c0 + vec3(a, b, e), h = vec3(gH(o + 0.5), gH(o + 7.5), gH(o + 3.7)), v = q - o - 0.2 - 0.6 * h; float d = length(v * vec3(1.0, 1.35, 1.0)); if (d < dm) { dm = d; best = v; idm = h; } } float rad = 0.34 + 0.22 * idm.x, in1 = (1.0 - smoothstep(rad * 0.86, rad, dm)) * band * smoothstep(0.09, 0.04, px); vec3 cob = mix(mix(vec3(0.26, 0.2, 0.16), vec3(0.42, 0.33, 0.25), idm.y), vec3(0.34, 0.17, 0.1), step(0.75, idm.z)); s = mix(s * (1.0 - 0.55 * band * smoothstep(rad * 1.45, rad * 0.9, dm) * (1.0 - in1)), cob * (0.7 + 0.6 * T2.a), in1); sN = normalize(mix(sN, normalize(wn * 0.7 + normalize(best) * 0.9), in1 * 0.8)); }
    float run = gN(vec3(p.x * 1.7, p.y * 0.22, p.z * 1.7)); s *= 1.0 - 0.34 * smoothstep(0.55, 0.85, run) * (1.0 - smoothstep(0.3, 0.8, wn.y)); c = mix(c, pow(max(s, vec3(0.0)), vec3(1.35)) * 0.86, sand); n = normalize(mix(n, sN, sand)); rough = mix(rough, 0.97, sand); k *= mix(1.0, 0.55, sand); }
  // the warm dust of the dry season on every ledge, soil in the cracks and down the first of the edges, where it goes back under the ground
  float led = smoothstep(0.5, 0.86, wn.y + (gN(p * 2.7) - 0.5) * 0.3), edge = 1.0 - smoothstep(0.25, 0.75, vRk.y + (gN(p * 1.3) - 0.5) * 0.35), dust = max(led * 0.72, edge * 0.85); c = mix(c, vec3(0.30, 0.215, 0.125) * (0.7 + 0.6 * gN(p * 9.0)), dust * (1.0 - k * 0.5));
  // dry moss: cushions along the cracks and on the ledges, thicker to the north, brown at the heart, a little olive where it was last wet
  float m1 = gN(p * 7.0), m2 = gN(p * 23.0), near = max(max(cA.y * cA.y, cB.y * cB.y), max(cC.y * cC.y, led * 0.6)), moss = smoothstep(0.62, 0.8, near * 0.5 + m1 * 0.42 + m2 * 0.16 + max(0.0, -wn.z) * 0.12 + (hk - 0.5) * 0.4) * (1.0 - smoothstep(0.02, 0.12, px) * 0.5); vec3 mc = mix(vec3(0.105, 0.085, 0.035), vec3(0.19, 0.175, 0.07), m2) * (0.7 + 0.6 * gN(p * 61.0)); c = mix(c, mc, moss * 0.85); n = normalize(n + wn * moss * 0.4);
  // its lips turn the light, its depth takes it away
  vec3 jx = normalize(vec3(${nA.map(v => v.toFixed(3)).join(', ')})), jz = normalize(vec3(${nB.map(v => v.toFixed(3)).join(', ')})); n = normalize(n - jx * cA.y * 0.5 * (1.0 - cA.x) - jz * cB.y * 0.5 * (1.0 - cB.x) - vec3(0.0, 1.0, 0.0) * cC.y * 0.55 * (1.0 - cC.x) - jx * dA.y * 0.25 - vec3(0.0, 1.0, 0.0) * dC.y * 0.25);
  c *= mix(vec3(1.0), vec3(0.12, 0.095, 0.07), k * 0.94) * (1.0 - 0.6 * max(dA.x, dC.x)); open = (1.0 - 0.85 * k) * vRk.x; return c; }
`).replace('#include <color_fragment>', 'diffuseColor.rgb = cliff(rN, rR, rOpen);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rR;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(rN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= rOpen; reflectedLight.indirectSpecular *= rOpen; reflectedLight.directDiffuse *= mix(0.55, 1.0, smoothstep(0.1, 0.6, rOpen));'); };
  m.customProgramCacheKey = () => 'cliffs-1'; return m;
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
