// Body panels that shine as one curved sheet. Many downloaded models carry a normal for each flat face, so a door shows its triangles as soon as it reflects
// anything. smoothPanels(THREE, geometry) gives every corner the mean of the faces round it that turn less than `crease` away from its own (each counted by its
// corner's angle and its size), so a panel is smooth and its folds, gaps and edges stay sharp.
//   smoothPanels(THREE, geometry, crease = 34)   -> the geometry, with new normals, if it was faceted; as it came if its own normals were good already
export function smoothPanels(THREE, g, crease = 34, force = false) {
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, m = g.index ? g.index.count : n; if (m < 60 || g.morphAttributes.position) return g;
  const V = new Uint32Array(m), X = new Float32Array(n * 3), M = new Float32Array(n * 3); if (g.index) V.set(g.index.array); else for (let i = 0; i < m; i++) V[i] = i;
  for (let i = 0, k = 0; i < n; i++, k += 3) { X[k] = P.getX(i); X[k + 1] = P.getY(i); X[k + 2] = P.getZ(i); if (N) { M[k] = N.getX(i); M[k + 1] = N.getY(i); M[k + 2] = N.getZ(i); } }
  // each face's own normal, and how much it counts at each of its corners
  const F = new Float32Array(m), W = new Float32Array(m), L = new Float64Array(3), E = new Float64Array(9);
  for (let t = 0; t < m; t += 3) {
    for (let k = 0; k < 3; k++) { const a = V[t + k] * 3, b = V[t + (k + 1) % 3] * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2]; E[k * 3] = x; E[k * 3 + 1] = y; E[k * 3 + 2] = z; L[k] = Math.sqrt(x * x + y * y + z * z) || 1e-9; }
    const x = E[1] * E[5] - E[2] * E[4], y = E[2] * E[3] - E[0] * E[5], z = E[0] * E[4] - E[1] * E[3], a = Math.sqrt(x * x + y * y + z * z), s = a > 1e-12 ? 1 / a : 0, r = Math.sqrt(a); F[t] = x * s; F[t + 1] = y * s; F[t + 2] = z * s;
    if (s) for (let k = 0; k < 3; k++) { const p = k * 3, o = (k + 2) % 3 * 3, c = -(E[p] * E[o] + E[p + 1] * E[o + 1] + E[p + 2] * E[o + 2]) / (L[k] * L[(k + 2) % 3]); W[t + k] = Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) * r; } }
  if (N && !force) { let own = 0; for (let i = 0; i < m; i++) { const f = i - i % 3, v = V[i] * 3; if (M[v] * F[f] + M[v + 1] * F[f + 1] + M[v + 2] * F[f + 2] > 0.99995) own++; } if (own < m * 0.3) return g; } // few of its normals are just their face's: it's smooth already
  // corners that stand on the same spot (to a tenth of a millimetre), and the list of them for each spot
  let cap = 1; while (cap < n * 2) cap <<= 1; const H = new Int32Array(cap).fill(-1), id = new Int32Array(n), Q = new Int32Array(n * 3); let ids = 0; for (let i = 0; i < n * 3; i++) Q[i] = Math.round(X[i] * 1e4);
  for (let i = 0; i < n; i++) { const a = Q[i * 3], b = Q[i * 3 + 1], c = Q[i * 3 + 2]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); h = (h ^ (h >>> 15)) & (cap - 1); for (;;) { const k = H[h]; if (k < 0) { H[h] = i; id[i] = ids++; break; } if (Q[k * 3] === a && Q[k * 3 + 1] === b && Q[k * 3 + 2] === c) { id[i] = id[k]; break; } h = (h + 1) & (cap - 1); } }
  const st = new Int32Array(ids + 1), ls = new Int32Array(m); for (let i = 0; i < m; i++) st[id[V[i]] + 1]++; for (let i = 0; i < ids; i++) st[i + 1] += st[i]; const fill = st.slice(0, ids); for (let i = 0; i < m; i++) ls[fill[id[V[i]]]++] = i;
  const lim = Math.cos(crease * Math.PI / 180), O = new Float32Array(m * 3); let bent = 0, seen = 0;
  for (let i = 0; i < m; i++) { const f = i - i % 3, p = id[V[i]], fx = F[f], fy = F[f + 1], fz = F[f + 2]; let x = 0, y = 0, z = 0, many = false; for (let k = st[p], e = st[p + 1]; k < e; k++) { const j = ls[k], h = j - j % 3, d = fx * F[h] + fy * F[h + 1] + fz * F[h + 2]; if (d < lim) continue; if (d < 0.9998) many = true; x += F[h] * W[j]; y += F[h + 1] * W[j]; z += F[h + 2] * W[j]; }
    const l = Math.sqrt(x * x + y * y + z * z), o = i * 3; if (l > 1e-12) { O[o] = x / l; O[o + 1] = y / l; O[o + 2] = z / l; } else { O[o] = fx; O[o + 1] = fy; O[o + 2] = fz; } if (many) { seen++; const v = V[i] * 3; if (M[v] * fx + M[v + 1] * fy + M[v + 2] * fz > 0.99995) bent++; } }
  if (N && !force && (seen < 30 || bent < seen * 0.3)) return g; // (flat faces have their face's normal by right: only bends tell)
  // one vertex for each corner that needs its own: a vertex keeps a list of the normals it was given
  const idx = new Uint32Array(m), head = new Int32Array(n).fill(-1), next = new Int32Array(m), src = new Int32Array(m); let c = 0;
  for (let i = 0; i < m; i++) { const v = V[i], o = i * 3; let e = head[v]; while (e >= 0) { const s = src[e] * 3; if (O[s] * O[o] + O[s + 1] * O[o + 1] + O[s + 2] * O[o + 2] > 0.99999) break; e = next[e]; } if (e < 0) { e = c++; src[e] = i; next[e] = head[v]; head[v] = e; } idx[i] = e; }
  const out = new THREE.BufferGeometry(); out.name = g.name; out.userData = g.userData; for (const [name, A] of Object.entries(g.attributes)) { if (name === 'normal') continue; const s = A.itemSize, mix = A.isInterleavedBufferAttribute, d = new (mix ? Float32Array : A.array.constructor)(c * s); for (let i = 0; i < c; i++) { const v = V[src[i]]; for (let k = 0; k < s; k++) d[i * s + k] = mix ? A.getComponent(v, k) : A.array[v * s + k]; } out.setAttribute(name, new THREE.BufferAttribute(d, s, !mix && A.normalized)); }
  const nn = new Float32Array(c * 3); for (let i = 0; i < c; i++) { const o = src[i] * 3; nn[i * 3] = O[o]; nn[i * 3 + 1] = O[o + 1]; nn[i * 3 + 2] = O[o + 2]; } out.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); out.setIndex(new THREE.BufferAttribute(c > 65535 ? idx : Uint16Array.from(idx), 1)); return out;
}
