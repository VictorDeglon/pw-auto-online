// A house's footprint squared up into something a carpenter could frame: its outline in the house's own frame (u along the
// street front, w back into the lot, metres), every wall along one or the other, the jogs too small to be real taken out;
// and the rectangles it's made of, for the roofs.
//   const M = massOf(flat, f)   f: { ax, az, tx, tz, ox, oz } (planYard's front: a corner, along it, out of it)   -> null (a round or skewed house: the shared
//     builder has it) or { P: [[u, w] ...] with the inside on its left, area, rects: [{ u0, u1, w0, w1 }] the biggest first, box }
const area2 = P => { let a = 0; for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a; };
export const inPoly = (P, u, w) => { let c = false; for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) { const a = P[i], b = P[j]; if ((a[1] > w) !== (b[1] > w) && u < (b[0] - a[0]) * (w - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

export function massOf(flat, f, o = {}) {
  const n = flat.length / 2, Q = []; for (let i = 0; i < n; i++) { const x = flat[i * 2] - f.ax, z = flat[i * 2 + 1] - f.az; Q.push([x * f.tx + z * f.tz, -(x * f.ox + z * f.oz)]); }
  let per = 0, off = 0; const E = []; // each wall: along the front (0), into the lot (1); a slanted one is two with a corner outside
  for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % n], du = b[0] - a[0], dw = b[1] - a[1], L = Math.hypot(du, dw); if (L < 0.02) continue; per += L; const k = Math.min(Math.abs(du), Math.abs(dw)) / L;
    if (k < 0.3) E.push({ d: Math.abs(du) >= Math.abs(dw) ? 0 : 1, a, b, L }); else { off += L; const c = [b[0], a[1]], e = [a[0], b[1]], m = area2([a, c, b]) < 0 ? c : e, first = m === c ? 0 : 1; E.push({ d: first, a, b: m, L: Math.abs(first ? dw : du) }, { d: 1 - first, a: m, b, L: Math.abs(first ? du : dw) }); } }
  if (off > per * 0.14 || E.length < 4) return null;
  // runs along the same line become one wall at their mean
  let R = []; for (const e of E) { const l = R[R.length - 1], v = e.d ? (e.a[0] + e.b[0]) / 2 : (e.a[1] + e.b[1]) / 2; if (l && l.d === e.d) { l.v = (l.v * l.L + v * e.L) / (l.L + e.L); l.L += e.L; } else R.push({ d: e.d, v, L: e.L }); }
  if (R.length > 1 && R[0].d === R[R.length - 1].d) { const l = R.pop(); R[0].v = (R[0].v * R[0].L + l.v * l.L) / (R[0].L + l.L); R[0].L += l.L; }
  const MIN = o.min ?? 0.75; for (let guard = 0; guard < 60; guard++) { // a jog shorter than this: the walls it joins made one
    const m = R.length; if (m < 4 || m % 2) return null; if (m === 4) break; let k = -1, s = MIN; for (let i = 0; i < m; i++) { const l = Math.abs(R[(i + 1) % m].v - R[(i + m - 1) % m].v); if (l < s) { s = l; k = i; } } if (k < 0) break;
    const a = R[(k + m - 1) % m], b = R[(k + 1) % m]; a.v = (a.v * a.L + b.v * b.L) / (a.L + b.L); a.L += b.L; const drop = new Set([k, (k + 1) % m]); R = R.filter((_, i) => !drop.has(i)); }
  // lines nearly in line are the same line
  for (const d of [0, 1]) { const L = R.filter(r => r.d === d).sort((a, b) => a.v - b.v); for (let i = 1; i < L.length; i++) if (L[i].v - L[i - 1].v < 0.45) L[i].v = L[i - 1].v; }
  let P = R.map((r, i) => { const q = R[(i + 1) % R.length]; return r.d ? [r.v, q.v] : [q.v, r.v]; }); P = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; }); P = P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return !((Math.abs(a[0] - p[0]) < 1e-6 && Math.abs(b[0] - p[0]) < 1e-6) || (Math.abs(a[1] - p[1]) < 1e-6 && Math.abs(b[1] - p[1]) < 1e-6)); });
  if (P.length < 4) return null; let A = area2(P) / 2; const A0 = Math.abs(area2(Q) / 2); if (A < 0) { P.reverse(); A = -A; } if (Math.abs(A - A0) > A0 * 0.1) return null;
  for (let i = 0; i < P.length; i++) for (let j = i + 2; j < P.length; j++) { if (!i && j === P.length - 1) continue; const a = P[i], b = P[i + 1], c = P[j], d = P[(j + 1) % P.length], lo = Math.min, hi = Math.max; if (lo(a[0], b[0]) < hi(c[0], d[0]) - 1e-6 && hi(a[0], b[0]) > lo(c[0], d[0]) + 1e-6 && lo(a[1], b[1]) < hi(c[1], d[1]) - 1e-6 && hi(a[1], b[1]) > lo(c[1], d[1]) + 1e-6) return null; if (Math.abs(a[0] - b[0]) < 1e-6 !== Math.abs(c[0] - d[0]) < 1e-6) { const [v, h] = Math.abs(a[0] - b[0]) < 1e-6 ? [[a, b], [c, d]] : [[c, d], [a, b]]; const u = v[0][0], w = h[0][1]; if (u > lo(h[0][0], h[1][0]) + 1e-6 && u < hi(h[0][0], h[1][0]) - 1e-6 && w > lo(v[0][1], v[1][1]) + 1e-6 && w < hi(v[0][1], v[1][1]) - 1e-6) return null; } } // (it crosses itself)
  return { P, area: A, rects: rectsOf(P), box: boxOf(P) };
}
export const boxOf = P => { const U = P.map(p => p[0]), V = P.map(p => p[1]); return { u0: Math.min(...U), u1: Math.max(...U), w0: Math.min(...V), w1: Math.max(...V) }; };
// the outline cut into rectangles, the biggest first; each knows which of its sides stand against another (join: { u0, u1, w0, w1 } -> [from, to] lists)
export function rectsOf(P) {
  const U = [...new Set(P.map(p => p[0]))].sort((a, b) => a - b), V = [...new Set(P.map(p => p[1]))].sort((a, b) => a - b), nu = U.length - 1, nw = V.length - 1, C = new Uint8Array(nu * nw), out = [];
  for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) C[j * nu + i] = inPoly(P, (U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2) ? 1 : 0;
  for (;;) { let best = null, bs = 0; for (let j0 = 0; j0 < nw; j0++) for (let i0 = 0; i0 < nu; i0++) { if (!C[j0 * nu + i0]) continue; let i1 = nu; for (let j1 = j0; j1 < nw; j1++) { let i = i0; while (i < i1 && C[j1 * nu + i]) i++; i1 = i; if (i1 === i0) break; const L = U[i1] - U[i0], D = V[j1 + 1] - V[j0], s = L * D * (0.55 + 0.45 * Math.min(1, Math.min(L, D) / 6)); /* (a sliver along the whole front isn't a body) */ if (s > bs) { bs = s; best = [i0, i1, j0, j1 + 1]; } } }
    if (!best) break; const [i0, i1, j0, j1] = best; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) C[j * nu + i] = 0; out.push({ u0: U[i0], u1: U[i1], w0: V[j0], w1: V[j1] }); }
  for (const r of out) { r.join = { u0: [], u1: [], w0: [], w1: [] }; for (const q of out) { if (q === r) continue; const ou = [Math.max(r.u0, q.u0), Math.min(r.u1, q.u1)], ow = [Math.max(r.w0, q.w0), Math.min(r.w1, q.w1)];
    if (ow[1] - ow[0] > 0.05) { if (Math.abs(q.u1 - r.u0) < 1e-6) r.join.u0.push([...ow, q]); if (Math.abs(q.u0 - r.u1) < 1e-6) r.join.u1.push([...ow, q]); } if (ou[1] - ou[0] > 0.05) { if (Math.abs(q.w1 - r.w0) < 1e-6) r.join.w0.push([...ou, q]); if (Math.abs(q.w0 - r.w1) < 1e-6) r.join.w1.push([...ou, q]); } } }
  return out;
}
// the outline less a rectangle at its edge (a porch let into the house), or null if that would cut it in two
export function carve(P, r) {
  const U = [...new Set([...P.map(p => p[0]), r.u0, r.u1])].sort((a, b) => a - b), V = [...new Set([...P.map(p => p[1]), r.w0, r.w1])].sort((a, b) => a - b), nu = U.length - 1, nw = V.length - 1, C = new Uint8Array(nu * nw), at = (i, j) => i >= 0 && j >= 0 && i < nu && j < nw && C[j * nu + i];
  for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const u = (U[i] + U[i + 1]) / 2, w = (V[j] + V[j + 1]) / 2; C[j * nu + i] = inPoly(P, u, w) && !(u > r.u0 && u < r.u1 && w > r.w0 && w < r.w1) ? 1 : 0; }
  return trace(C, U, V, at, nu, nw);
}
export function unionOf(rects) { // rectangles that touch or overlap, as one outline (null if they make more than one)
  const U = [...new Set(rects.flatMap(r => [r.u0, r.u1]))].sort((a, b) => a - b), V = [...new Set(rects.flatMap(r => [r.w0, r.w1]))].sort((a, b) => a - b), nu = U.length - 1, nw = V.length - 1, C = new Uint8Array(nu * nw), at = (i, j) => i >= 0 && j >= 0 && i < nu && j < nw && C[j * nu + i];
  for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const u = (U[i] + U[i + 1]) / 2, w = (V[j] + V[j + 1]) / 2; C[j * nu + i] = rects.some(r => u > r.u0 && u < r.u1 && w > r.w0 && w < r.w1) ? 1 : 0; }
  return trace(C, U, V, at, nu, nw);
}
function trace(C, U, V, at, nu, nw) { // the edge of a set of cells, the inside on its left
  const next = new Map(), k = (i, j) => i * 1000 + j; let count = 0; for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { if (!at(i, j)) continue; const add = (a, b) => { if (next.has(a)) { count = -1e9; } next.set(a, b); count++; };
    if (!at(i, j - 1)) add(k(i, j), k(i + 1, j)); if (!at(i + 1, j)) add(k(i + 1, j), k(i + 1, j + 1)); if (!at(i, j + 1)) add(k(i + 1, j + 1), k(i, j + 1)); if (!at(i - 1, j)) add(k(i, j + 1), k(i, j)); }
  if (count <= 0) return null; const s = next.keys().next().value, out = []; let c = s, g = 0; do { out.push([U[Math.floor(c / 1000)], V[c % 1000]]); c = next.get(c); if (++g > count + 1) return null; } while (c !== s); if (g !== count) return null;
  return out.filter((p, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; return !((Math.abs(a[0] - p[0]) < 1e-6 && Math.abs(b[0] - p[0]) < 1e-6) || (Math.abs(a[1] - p[1]) < 1e-6 && Math.abs(b[1] - p[1]) < 1e-6)); });
}
