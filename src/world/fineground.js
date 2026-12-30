// The ground of an outer tile where roads run over it (docs/NETWORK.md "Ground that follows"). A tile's posts stand 31 m apart: too far to show a bank, a cutting or
// the bed of a street. So every cell a road touches is divided, 4 by 4 (8 m), or 8 by 8 (4 m) where the road stands well off the land, and each point takes the built
// height there: the road's bed, the bank that eases it into the land, or the land. The mesh, feet and wheels all read these same points.
//   yield* fineGround(t, o)     t: the tile { x0, z0, hN, rs }; o: { HN, HC, natural(x, z), core(x, z) (the height of the core's own mesh there, or null), rim(x, z) (does that cell lie on the line where Poway's ground begins: small triangles; src/world/rim.js), due(), post(x, z, half) (how low the ground has to lie there, its next points 2 half away: something of a town's lies over it; or null) }; sets t.fine
//   fineAt(F, HC, x - x0, z - z0)       the height of the drawn ground
//   fineMesh(F, a, b, per, o)   the triangles of one square piece (per cells a side, piece a, b): { pos, nrm, uv, idx }
// Points are kept eight to a cell, side by side (R); a cell uses every one, every second one, or its corners only.
const R = 8, CARVE = 0.5;
export function* fineGround(t, o) {
  const { HN, HC } = o, n = HN - 1, W = n * R + 1, d = HC / R, rs = t.rs, S = new Uint8Array(n * n).fill(1), B = new Float32Array(W * W).fill(NaN), H = new Float32Array(W * W).fill(NaN), at = new Uint8Array(W * W); // B: built, before it is pressed down under the asphalt; at: 2 on a road or beside one, 4 moved off the land (8, 16: looked at)
  const look = (u, v) => { const k = v * W + u; if (at[k] & 8) return k; at[k] = 8; const x = t.x0 + u * d, z = t.z0 + v * d, g = o.natural(x, z), dk = deck[Math.min(n - 1, v / R | 0) * n + Math.min(n - 1, u / R | 0)] ? rs.lowestDeck(x, z, o.natural) : Infinity; let h = rs ? rs.surfaceAt(x, z, o.natural) : null; if (h === null || !(h === h)) { if (!(dk < 1e6) || g === null) return k; h = g; }
    if (dk - 0.5 < h) { h = dk - 0.5; at[k] |= 4; } /* (never up through a bridge) */ if (dk < 1e6) at[k] |= 32; B[k] = h; if (rs.onRoad(x, z, 6)) at[k] |= 2; if (g !== null && Math.abs(h - g) > 0.25) at[k] |= 4; H[k] = h - rs.carveAt(x, z, CARVE); return k; };
  const deck = new Uint8Array(n * n); if (rs && rs.dlist) for (const q of rs.dlist.keys()) { const i = Math.floor((rs.x0 + (q % rs.nx + 0.5) * 4 - t.x0) / HC), j = Math.floor((rs.z0 + (Math.floor(q / rs.nx) + 0.5) * 4 - t.z0) / HC); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n) deck[(j + b) * n + i + a] = 1; } // the cells with a bridge about
  // where: every second point of every cell with a road about
  for (let j = 0; j < n; j++) { if (o.due()) yield; for (let i = 0; i < n; i++) { let f = 0, off = 0, lo = 1e9, hi = -1e9; const cx = t.x0 + (i + 0.5) * HC, cz = t.z0 + (j + 0.5) * HC; if (o.rim && o.rim(cx - HC / 2, cz - HC / 2)) { S[j * n + i] = 8; continue; } if (!rs || !(deck[j * n + i] || rs.onRoad(cx, cz, HC * 0.72 + 30))) continue;
    for (let b = 0; b <= R; b += 2) for (let a = 0; a <= R; a += 2) { const k = look(i * R + a, j * R + b); f |= at[k]; if (B[k] === B[k]) { const g = o.natural(t.x0 + (i * R + a) * d, t.z0 + (j * R + b) * d); if (g !== null) off = Math.max(off, Math.abs(B[k] - g)); if (at[k] & 2) { lo = Math.min(lo, B[k]); hi = Math.max(hi, B[k]); } } }
    if (f & 38) S[j * n + i] = off > 1.6 || hi - lo > 5 ? 8 : 4; } }
  for (let j = 0; j < n; j++) { if (o.due()) yield; for (let i = 0; i < n; i++) { const s = S[j * n + i]; if (s === 1 || !rs) continue; const r = R / s; for (let b = 0; b <= R; b += r) for (let a = 0; a <= R; a += r) look(i * R + a, j * R + b); } }
  // every point a cell uses has a height: the built one, else the land; the core's own mesh where it is that one's ground
  for (let j = 0; j < n; j++) { if (o.due()) yield; for (let i = 0; i < n; i++) { if (o.post && o.due()) yield; const r = R / S[j * n + i]; for (let b = 0; b <= R; b += r) for (let a = 0; a <= R; a += r) { const u = i * R + a, v = j * R + b, k = v * W + u; if (at[k] & 16) continue; at[k] |= 16; const c = o.core(t.x0 + u * d, t.z0 + v * d); if (c !== null) { H[k] = c - 0.3; continue; } const g = o.natural(t.x0 + u * d, t.z0 + v * d); if (!(H[k] === H[k])) H[k] = g ?? 0;
      if (o.post) { let q = r; if (a === 0 && i) q = Math.max(q, R / S[j * n + i - 1]); if (a === R && i + 1 < n) q = Math.max(q, R / S[j * n + i + 1]); if (b === 0 && j) q = Math.max(q, R / S[j * n - n + i]); if (b === R && j + 1 < n) q = Math.max(q, R / S[j * n + n + i]); const p = o.post(t.x0 + u * d, t.z0 + v * d, q * d / 2); if (p !== null) H[k] = Math.min(H[k], p + (B[k] === B[k] && g !== null ? Math.max(0, B[k] - g) : 0)); } } } }
  // between its points the ground is flat triangles: where one would stand above the asphalt (two carriageways at different heights, a street cut into a hill) its corners come down, each by its share
  if (rs) for (let go = 0; go < 2; go++) for (let j = 0; j < n; j++) { if (o.due()) yield; for (let i = 0; i < n; i++) { const s = S[j * n + i]; if (s === 1) continue; const r = R / s;
    for (let b = 0; b < R; b += r) for (let a = 0; a < R; a += r) { const k = (j * R + b) * W + i * R + a, K = [k, k + r, k + r * W, k + r * W + r], on = (at[K[0]] | at[K[1]] | at[K[2]] | at[K[3]]) & 2; if (!on) continue; const m0 = Math.min(H[K[0]], H[K[1]], H[K[2]], H[K[3]]), m1 = Math.max(H[K[0]], H[K[1]], H[K[2]], H[K[3]]); if (m1 - m0 < 0.3) continue;
      for (const [fx, fz] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75], [0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25], [0.5, 0.02], [0.02, 0.5], [0.5, 0.98], [0.98, 0.5]]) { const x = t.x0 + (i * R + a + fx * r) * d, z = t.z0 + (j * R + b + fz * r) * d; if (!rs.onRoad(x, z, 0.2)) continue; const h = rs.surfaceAt(x, z, o.natural); if (!(h === h)) continue;
        const w = fx > fz ? [1 - fx, fx - fz, 0, fz] : [1 - fz, 0, fz - fx, fx], y = w[0] * H[K[0]] + w[1] * H[K[1]] + w[2] * H[K[2]] + w[3] * H[K[3]], e = y - (h - 0.06); if (e <= 0) continue; const q = w[0] ** 2 + w[1] ** 2 + w[2] ** 2 + w[3] ** 2; for (let c = 0; c < 4; c++) H[K[c]] -= w[c] * e / q; } } } }
  // where a cell meets a coarser one, its edge runs straight between that one's points
  const seam = (k, st, a, b) => { const r = R / b; for (let c = 0; c < R; c += r) for (let q = R / a; q < r; q += R / a) H[k + (c + q) * st] = H[k + c * st] + (H[k + (c + r) * st] - H[k + c * st]) * q / r; }; // (from the point k on, st apart: a cell a fine, beside one b fine)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = S[j * n + i]; if (i + 1 < n) { const q = S[j * n + i + 1]; if (q !== s) seam(j * R * W + (i + 1) * R, W, Math.max(q, s), Math.min(q, s)); } if (j + 1 < n) { const q = S[(j + 1) * n + i]; if (q !== s) seam((j + 1) * R * W + i * R, 1, Math.max(q, s), Math.min(q, s)); } }
  t.fine = { S, H, B, n, W };
}
export function fineAt(F, HC, x, z) {
  const { S, H, n, W } = F, gx = x / HC, gz = z / HC, i = Math.min(n - 1, Math.max(0, Math.floor(gx))), j = Math.min(n - 1, Math.max(0, Math.floor(gz))), s = S[j * n + i], r = R / s;
  const px = Math.min(1, Math.max(0, gx - i)) * s, pz = Math.min(1, Math.max(0, gz - j)) * s, a = Math.min(s - 1, Math.floor(px)), b = Math.min(s - 1, Math.floor(pz)), fx = px - a, fz = pz - b, k = (j * R + b * r) * W + i * R + a * r, h00 = H[k], h11 = H[k + r * W + r];
  return fx > fz ? h00 + (H[k + r] - h00) * fx + (h11 - H[k + r]) * fz : h00 + (h11 - H[k + r * W]) * fx + (H[k + r * W] - h00) * fz;
}
// which way the built ground faces at a point, as fineMesh lights it (before it is pressed down): a strip laid over the ground takes the same, so no edge shows where the two meet
export function fineSlope(F, HC, x, z, out) {
  const { S, H, B, n, W } = F, b = (x, z) => { const gx = x / HC, gz = z / HC, i = Math.min(n - 1, Math.max(0, Math.floor(gx))), j = Math.min(n - 1, Math.max(0, Math.floor(gz))), s = S[j * n + i], r = R / s, px = Math.min(1, Math.max(0, gx - i)) * s, pz = Math.min(1, Math.max(0, gz - j)) * s, a = Math.min(s - 1, Math.floor(px)), c = Math.min(s - 1, Math.floor(pz)), k = (j * R + c * r) * W + i * R + a * r, fx = px - a, fz = pz - c, h = q => B[q] === B[q] ? B[q] : H[q];
    return (h(k) * (1 - fx) + h(k + r) * fx) * (1 - fz) + (h(k + r * W) * (1 - fx) + h(k + r * W + r) * fx) * fz; };
  const i = Math.min(n - 1, Math.max(0, Math.floor(x / HC))), j = Math.min(n - 1, Math.max(0, Math.floor(z / HC))), e = HC / S[j * n + i]; if (S[j * n + i] < 2) return false;
  const sx = (b(x + e, z) - b(x - e, z)) / (2 * e), sz = (b(x, z + e) - b(x, z - e)) / (2 * e), l = 1 / Math.sqrt(1 + sx * sx + sz * sz); if (!(l > 0)) return false; out[0] = -sx * l; out[1] = l; out[2] = -sz * l; return true;
}
// o: { x0, z0, HC, HN, LN (landNormals of the posts), natural, skip(x, z) -> no ground of ours in that cell, hole(x, z) -> none in that triangle (a tunnel's mouth) }
export function fineMesh(F, a, b, per, o) {
  const { S, H, B, n, W } = F, d = o.HC / R, pos = [], nrm = [], uv = [], idx = [], at = new Map(), N = [0, 1, 0];
  const bh = (u, v) => { if (u >= 0 && v >= 0 && u < W && v < W) { const h = B[v * W + u]; if (h === h) return h; } return o.natural(o.x0 + u * d, o.z0 + v * d); };
  const vert = (u, v, r) => { const k = v * W + u; let q = at.get(k); if (q !== undefined) return q; at.set(k, q = pos.length / 3); const x = o.x0 + u * d, z = o.z0 + v * d; pos.push(x, H[k], z); uv.push(u / (W - 1), 1 - v / (W - 1));
    if (r === R) o.LN.at(u / R, v / R, N, 0); else { const x0 = bh(u - r, v), x1 = bh(u + r, v), z0 = bh(u, v - r), z1 = bh(u, v + r), c = bh(u, v) ?? H[k], sx = ((x1 ?? c) - (x0 ?? c)) / (2 * r * d), sz = ((z1 ?? c) - (z0 ?? c)) / (2 * r * d), l = 1 / Math.sqrt(1 + sx * sx + sz * sz); N[0] = -sx * l; N[1] = l; N[2] = -sz * l; }
    nrm.push(N[0], N[1], N[2]); return q; };
  for (let j = b * per; j < (b + 1) * per; j++) for (let i = a * per; i < (a + 1) * per; i++) { if (o.skip(o.x0 + (i + 0.5) * o.HC, o.z0 + (j + 0.5) * o.HC)) continue; const s = S[j * n + i], r = R / s;
    for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const U = i * R + u * r, V = j * R + v * r, x = o.x0 + U * d, z = o.z0 + V * d, e = r * d, h0 = o.hole && s > 1 && o.hole(x + e * 0.67, z + e * 0.33), h1 = o.hole && s > 1 && o.hole(x + e * 0.33, z + e * 0.67);
      if (h0 && h1) continue; const p0 = vert(U, V, r), p1 = vert(U + r, V, r), p2 = vert(U, V + r, r), p3 = vert(U + r, V + r, r); if (!h0) idx.push(p0, p3, p1); if (!h1) idx.push(p0, p2, p3); }
    // the tile's rim: a hem hanging down from it, so where the next tile's ground is drawn coarser no sky shows between the two
    const hem = (u, v, du, dv, flip) => { for (let q = 0; q < s; q++) { const A = [u + du * q * r, v + dv * q * r], C = [A[0] + du * r, A[1] + dv * r], ia = vert(A[0], A[1], r), ic = vert(C[0], C[1], r), m = pos.length / 3; for (const w of [ia, ic]) { pos.push(pos[w * 3], pos[w * 3 + 1] - 2.5, pos[w * 3 + 2]); nrm.push(nrm[w * 3], nrm[w * 3 + 1], nrm[w * 3 + 2]); uv.push(uv[w * 2], uv[w * 2 + 1]); } if (flip) idx.push(ia, m, m + 1, ia, m + 1, ic); else idx.push(ia, m + 1, m, ia, ic, m + 1); } };
    if (i === 0) hem(0, j * R, 0, 1, true); if (i === n - 1) hem(W - 1, j * R, 0, 1, false); if (j === 0) hem(i * R, 0, 1, 0, false); if (j === n - 1) hem(i * R, W - 1, 1, 0, true); }
  return { pos, nrm, uv, idx };
}
