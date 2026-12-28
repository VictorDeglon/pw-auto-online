// A jacket that is worn, not painted on: a net of about a thousand points hangs on the body, held at the collar and the shoulders, loose at the
// hem, the fronts and the sleeves; it keeps the cloth's lengths, so it folds and swings where a skinned one would stretch with the limbs.
//   const C = coat(r)   r: a rig (humans.js) whose file has a net (tools/humans/people/net.py); null if it has none
//   C.update(dt, wind)  after everything has posed the body this frame; wind: THREE.Vector3, m/s, or nothing.   C.wear(false) takes it off, C.reset() after a jump elsewhere
// The physics: small steps of position-based dynamics (Macklin 2019) about the pose the skeleton gives: the pull of the earth is only what differs from
// standing up, the body's own acceleration throws it, the air pushes on it, and every point has a longest way it may stray and a depth it can't go below.
import * as THREE from 'three';
const STEPS = 4, V = new THREE.Vector3();
// pairs of points (A) kept as far apart as they were cut (L); w: 1 free, 0 held; a: how much they give
function keepApart(P, A, L, w, a) {
  for (let c = 0, k = 0, n = L.length; c < n; c++, k += 2) { const i = A[k], j = A[k + 1], wi = w[i], wj = w[j], q = wi + wj; if (q === 0) continue; const p = i * 3, o = j * 3, x = P[p] - P[o], y = P[p + 1] - P[o + 1], z = P[p + 2] - P[o + 2], d = Math.sqrt(x * x + y * y + z * z) + 1e-9, f = (d - L[c]) / (d * (q + a)), g = f * wi, h = f * wj; P[p] -= x * g; P[p + 1] -= y * g; P[p + 2] -= z * g; P[o] += x * h; P[o + 1] += y * h; P[o + 2] += z * h; }
}
// points kept outside a limb (p: its two ends, rad: its half width)
function outside(P, list, p, rad) {
  const ax = p[0], ay = p[1], az = p[2], dx = p[3] - ax, dy = p[4] - ay, dz = p[5] - az, L = 1 / (dx * dx + dy * dy + dz * dz + 1e-9), R = rad * rad;
  for (let k = 0; k < list.length; k++) { const j = list[k] * 3, x = P[j] - ax, y = P[j + 1] - ay, z = P[j + 2] - az; let t = (x * dx + y * dy + z * dz) * L; t = t < 0 ? 0 : t > 1 ? 1 : t; const X = x - dx * t, Y = y - dy * t, Z = z - dz * t, d = X * X + Y * Y + Z * Z; if (d < R && d > 1e-8) { const q = rad / Math.sqrt(d) - 1; P[j] += X * q; P[j + 1] += Y * q; P[j + 2] += Z * q; } }
}
// the garment's points from the net's (P, its normals N): ci which three, cb where between them and how far off
function follow(A, m, ci, cs, cb, P, N) {
  for (let i = 0, j = 0, c = 0; i < m; i++, j += 3, c += cs) { const a = ci[c] * 3, b = ci[c + 1] * 3, d = ci[c + 2] * 3, v = cb[j], w = cb[j + 1], t = cb[j + 2], u = 1 - v - w; A[j] = u * (P[a] + N[a] * t) + v * (P[b] + N[b] * t) + w * (P[d] + N[d] * t); A[j + 1] = u * (P[a + 1] + N[a + 1] * t) + v * (P[b + 1] + N[b + 1] * t) + w * (P[d + 1] + N[d + 1] * t); A[j + 2] = u * (P[a + 2] + N[a + 2] * t) + v * (P[b + 2] + N[b + 2] * t) + w * (P[d + 2] + N[d + 2] * t); }
}
// and which way it faces there: idx, its triangles by welded points; weld, whose point each one shares
function faces(A, B, idx, weld, m) {
  B.fill(0); for (let f = 0, n = idx.length; f < n; f += 3) { const a = idx[f], b = idx[f + 1], c = idx[f + 2], X = A[a], Y = A[a + 1], Z = A[a + 2], ux = A[b] - X, uy = A[b + 1] - Y, uz = A[b + 2] - Z, vx = A[c] - X, vy = A[c + 1] - Y, vz = A[c + 2] - Z, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; B[a] += x; B[a + 1] += y; B[a + 2] += z; B[b] += x; B[b + 1] += y; B[b + 2] += z; B[c] += x; B[c + 1] += y; B[c + 2] += z; }
  for (let i = 0, j = 0; i < m; i++, j += 3) { const w = weld[i]; if (w !== i) { B[j] = B[w * 3]; B[j + 1] = B[w * 3 + 1]; B[j + 2] = B[w * 3 + 2]; continue; } const x = B[j], y = B[j + 1], z = B[j + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-20); B[j] = x * l; B[j + 1] = y * l; B[j + 2] = z * l; }
}
// the net's own: F its triangles (times three)
function normals(X, F, o) {
  o.fill(0); for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2], ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; o[a] += x; o[a + 1] += y; o[a + 2] += z; o[b] += x; o[b + 1] += y; o[b + 2] += z; o[c] += x; o[c + 1] += y; o[c + 2] += z; }
  for (let i = 0; i < o.length; i += 3) { const x = o[i], y = o[i + 1], z = o[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-20); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; }
}
// the net where the skeleton alone would put it (T), and what the earth pulls there more than it did where the jacket was cut (g)
function skinned(n, rest, ji, jw, M, T, g) {
  for (let i = 0, j = 0, q = 0; i < n; i++, j += 3) { const x = rest[j], y = rest[j + 1], z = rest[j + 2]; let X = 0, Y = 0, Z = 0, a = 0, b = 0, c = 0; for (let k = 0; k < 4; k++, q++) { const w = jw[q]; if (w === 0) continue; const o = ji[q] * 12, d = w * M[o + 3], e = w * M[o + 4], f = w * M[o + 5]; X += w * (M[o] * x + M[o + 6] * z + M[o + 9]) + d * y; Y += w * (M[o + 1] * x + M[o + 7] * z + M[o + 10]) + e * y; Z += w * (M[o + 2] * x + M[o + 8] * z + M[o + 11]) + f * y; a += d; b += e; c += f; } T[j] = X; T[j + 1] = Y; T[j + 2] = Z; g[j] = 9.8 * a; g[j + 1] = 9.8 * (b - 1); g[j + 2] = 9.8 * c; }
}
export function coat(r) {
  let net = null, jac = null; const all = [], open = [];
  r.inst.traverse(o => { if (!o.isSkinnedMesh) return; if (o.name === 'net') net = o; else if (o.name === 'jacket') { all.push(o); if (!o.userData.level) jac = o; } if (o.userData.open && o.geometry.index) open.push(o); });
  let worn = true; const cover = () => { for (const o of open) o.geometry.setDrawRange(0, worn ? o.userData.open : Infinity); }; cover();
  if (!net || !jac || !jac.geometry.attributes._ci) return all.length ? { update() {}, reset() {}, wear(v) { worn = !!v; cover(); for (const o of all) o.userData.off = !worn; }, get worn() { return worn; }, mesh: null } : null;
  net.parent.remove(net); if (r.tiers) r.tiers = r.tiers.filter(o => o !== net); const G = net.geometry, n = G.attributes.position.count, rest = Float32Array.from(G.attributes.position.array), F = G.index.array, nf = F.length / 3, JI = G.attributes.skinIndex, JW = G.attributes.skinWeight, free = G.attributes._free.array, back = G.attributes._back ? G.attributes._back.array : null, sk = jac.skeleton, nb = sk.bones.length;
  const ji = new Uint8Array(n * 4), jw = new Float32Array(n * 4), loose = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) { ji[i * 4 + k] = JI.getComponent(i, k); s += jw[i * 4 + k] = JW.getComponent(i, k); } for (let k = 0; k < 4; k++) jw[i * 4 + k] /= s || 1; loose[i] = free[i] < 0.004 ? 0 : 1; }
  const names = sk.bones.map(b => b.name), armOf = i => { let s = 0; for (let k = 0; k < 4; k++) if (/(Up|Fo|El|Wr|Hand|Sh$)/.test(names[ji[i * 4 + k]])) s += jw[i * 4 + k]; return s; }, body = []; for (let i = 0; i < n; i++) if (loose[i] && armOf(i) < 0.3) body.push(i);
  // edges, and the pairs of points across each edge (they keep it from creasing like paper)
  const E = new Map(), ed = [], be = []; for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const a = F[f * 3 + k], b = F[f * 3 + (k + 1) % 3], c = F[f * 3 + (k + 2) % 3], key = a < b ? a * 65536 + b : b * 65536 + a; if (E.has(key)) be.push(E.get(key), c); else { E.set(key, c); ed.push(a, b); } }
  const len = p => { const o = new Float32Array(p.length / 2); for (let i = 0; i < o.length; i++) { const a = p[i * 2] * 3, b = p[i * 2 + 1] * 3; o[i] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]); } return o; };
  const ea = Uint16Array.from(ed), ba = Uint16Array.from(be), el = len(ea), bl = len(ba);
  const T = new Float32Array(n * 3), T0 = new Float32Array(n * 3), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), N = new Float32Array(n * 3), gx = new Float32Array(n * 3), M = new Float64Array(nb * 12), O = new THREE.Vector3(1e9, 0, 0), vel = new THREE.Vector3(), acc = new THREE.Vector3(); let fresh = true;
  // the jacket drawn from the net
  const g = jac.geometry, m = g.attributes.position.count, ci = g.attributes._ci.array, cs = g.attributes._ci.itemSize, cb = g.attributes._cb.array, geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(m * 3), 3).setUsage(THREE.DynamicDrawUsage), nor = new THREE.BufferAttribute(new Float32Array(m * 3), 3).setUsage(THREE.DynamicDrawUsage), weld = new Uint16Array(m), F3 = Uint16Array.from(F, x => x * 3);
  { const by = new Map(), p = g.attributes.position; for (let i = 0; i < m; i++) { const k = Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4); if (!by.has(k)) by.set(k, i); weld[i] = by.get(k); } }
  const idx = Uint32Array.from(g.index.array, x => weld[x] * 3); let odd = 0;
  geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('uv', g.attributes.uv); geo.setIndex(g.index); const mesh = new THREE.Mesh(geo, jac.material); mesh.name = 'coat'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.updateMatrixWorld = function () { this.matrixWorld.makeTranslation(O.x, O.y, O.z); }; r.g.add(mesh); jac.userData.off = true; jac.visible = false;
  const seg = (a, b) => ({ a: r.inst.getObjectByName(a), b: r.inst.getObjectByName(b), p: new Float64Array(6) }), thighs = ['L', 'R'].map(s => seg(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`)), arms = ['L', 'R'].map(s => seg(`Bip01_${s}_Forearm`, `Bip01_${s}_Hand`)), caps = [...thighs.map(c => [c, 0.098]), ...arms.map(c => [c, 0.056])];
  const api = {
    mesh, get worn() { return worn; }, reset() { fresh = true; }, points: P, target: T, free,
    wear(v) { worn = !!v; cover(); for (const o of all) o.userData.off = o === jac || !worn; mesh.visible = worn; fresh = true; for (const o of all) if (o !== jac && r.level === o.userData.level) o.visible = worn; },
    update(dt, wind) {
      if (!worn || r.level > 0 || !r.g.parent) { mesh.visible = false; fresh = true; return; } mesh.visible = true; dt = Math.min(dt, 1 / 20); if (!(dt > 0)) return;
      const at = r.g.position, jump = V.subVectors(at, O).length(); if (jump > 1.5) fresh = true; // somewhere else altogether
      r.g.updateMatrixWorld(true); O.copy(at); r.g.getWorldPosition(O);
      for (let i = 0; i < nb; i++) { const a = sk.bones[i].matrixWorld.elements, b = sk.boneInverses[i].elements; for (let c = 0; c < 4; c++) for (let q = 0; q < 3; q++) M[i * 12 + c * 3 + q] = a[q] * b[c * 4] + a[4 + q] * b[c * 4 + 1] + a[8 + q] * b[c * 4 + 2] + (c === 3 ? a[12 + q] - (q === 0 ? O.x : q === 1 ? O.y : O.z) : 0); }
      T0.set(T);
      skinned(n, rest, ji, jw, M, T, gx);
      normals(T, F3, N); const first = fresh; if (fresh) { fresh = false; P.set(T); Q.set(T); T0.set(T); vel.set(0, 0, 0); acc.set(0, 0, 0); V.set(0, 0, 0); }
      const v2x = V.x / dt, v2y = V.y / dt, v2z = V.z / dt, cl = (a, b) => Math.max(-b, Math.min(b, a)); acc.set(cl((v2x - vel.x) / dt, 14), cl((v2y - vel.y) / dt, 14), cl((v2z - vel.z) / dt, 14)).multiplyScalar(0.55); vel.set(v2x, v2y, v2z);
      const ax = (wind ? wind.x : 0) - cl(vel.x, 9), ay = (wind ? wind.y : 0) - cl(vel.y, 9), az = (wind ? wind.z : 0) - cl(vel.z, 9);
      for (const [c] of caps) { let q = c.a.matrixWorld.elements; c.p[0] = q[12] - O.x; c.p[1] = q[13] - O.y; c.p[2] = q[14] - O.z; q = c.b.matrixWorld.elements; c.p[3] = q[12] - O.x; c.p[4] = q[13] - O.y; c.p[5] = q[14] - O.z; }
      const h = dt / STEPS, h2 = h * h, damp = Math.exp(-h * 3.2), pull = 1 - Math.exp(-h * 5), stiff = 1 - Math.exp(-h * 60), aS = 2e-8 / h2, aB = 6e-6 / h2;
      for (let s = 1; s <= STEPS; s++) { const u = s / STEPS;
        for (let i = 0, j = 0; i < n; i++, j += 3) { const tx = T0[j] + (T[j] - T0[j]) * u, ty = T0[j + 1] + (T[j + 1] - T0[j + 1]) * u, tz = T0[j + 2] + (T[j + 2] - T0[j + 2]) * u; if (!loose[i]) { P[j] = Q[j] = tx; P[j + 1] = Q[j + 1] = ty; P[j + 2] = Q[j + 2] = tz; continue; }
          const x = P[j], y = P[j + 1], z = P[j + 2], nx = N[j], ny = N[j + 1], nz = N[j + 2], blow = (ax * nx + ay * ny + az * nz) * 0.9, k = pull + (stiff - pull) * Math.max(0, 1 - free[i] / 0.03); let X = x + (x - Q[j]) * damp + (gx[j] - acc.x + nx * blow) * h2, Y = y + (y - Q[j + 1]) * damp + (gx[j + 1] - acc.y + ny * blow) * h2, Z = z + (z - Q[j + 2]) * damp + (gx[j + 2] - acc.z + nz * blow) * h2;
          Q[j] = x; Q[j + 1] = y; Q[j + 2] = z; P[j] = X + (tx - X) * k; P[j + 1] = Y + (ty - Y) * k; P[j + 2] = Z + (tz - Z) * k; }
        keepApart(P, ea, el, loose, aS); if (s & 1) keepApart(P, ba, bl, loose, aB);
        for (let k = 0; k < caps.length; k++) outside(P, body, caps[k][0].p, caps[k][1]);
        for (let i = 0, j = 0; i < n; i++, j += 3) { if (!loose[i]) continue; const tx = T0[j] + (T[j] - T0[j]) * u, ty = T0[j + 1] + (T[j + 1] - T0[j + 1]) * u, tz = T0[j + 2] + (T[j + 2] - T0[j + 2]) * u; let x = P[j] - tx, y = P[j + 1] - ty, z = P[j + 2] - tz; const b = back ? back[i] : 0.006, q = x * N[j] + y * N[j + 1] + z * N[j + 2]; if (q < -b) { x -= N[j] * (q + b); y -= N[j + 1] * (q + b); z -= N[j + 2] * (q + b); } const d = x * x + y * y + z * z, f = free[i]; if (d > f * f) { const k = f / Math.sqrt(d); x *= k; y *= k; z *= k; } P[j] = tx + x; P[j + 1] = ty + y; P[j + 2] = tz + z; }
      }
      normals(P, F3, N); follow(pos.array, m, ci, cs, cb, P, N); if (first || (odd ^= 1)) { faces(pos.array, nor.array, idx, weld, m); nor.needsUpdate = true; } // (which way it faces, every other frame)
      pos.needsUpdate = true;
    },
  };
  return api;
}
