// What a tract house is drawn with: triangles in the house's own frame (u along the street front, v up from its floor's
// ground line, w back into the lot, metres), kept until the whole house is done and then handed to the chunk's buffers.
//   const G = new Pen(f, g)   f: { ax, az, tx, tz, ox, oz }, g: the ground's height   G.quad(to, skin, a, b, c, d, uvs, n, col, fac)   G.flush(put)
//     to: '' a wall (any skin of src/world/wallarr.js) or a roof's buffer (roofS shingle, roofC clay, roofT flat tile, roofF gravel, roofB membrane), 'wood', 'coping' (near only)
//     n: which way it faces, in the house's frame; put(to, skin, a, b, c, ua, ub, uc, n, col, fac) in the world
import * as THREE from 'three';
export const hex = c => new THREE.Color(c), mul = (c, k) => c.clone().multiplyScalar(k);
export const PLAIN = [1000, 1000, 4, 0.5]; // (the facade shader's plain wall: no window, no grime at the foot, uvs at 500)
export const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export class Pen {
  constructor(f, g) { this.f = f; this.g = g; this.T = []; this.ry = [0, 0]; }
  at(u, v, w) { const f = this.f; return [f.ax + f.tx * u - f.ox * w, this.g + v, f.az + f.tz * u - f.oz * w]; }
  dir(u, v, w) { const f = this.f; return [f.tx * u - f.ox * w, v, f.tz * u - f.oz * w]; }
  tri(to, skin, a, b, c, ua, ub, uc, n, col, fac = PLAIN) { this.T.push([to, skin, a, b, c, ua, ub, uc, n, col, fac]); }
  quad(to, skin, a, b, c, d, uv, n, col, fac) { this.tri(to, skin, a, b, c, uv[0], uv[1], uv[2], n, col, fac); this.tri(to, skin, a, c, d, uv[0], uv[2], uv[3], n, col, fac); }
  // a flat face whose texture is metres along its first edge and across it
  face(to, skin, a, b, c, d, n, col, o = 500) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); this.quad(to, skin, a, b, c, d, [[o, o], [o + L, o], [o + L, o + H], [o, o + H]], n, col); }
  // a piece of timber from p to q, w thick (level) and h deep, hanging under the line p-q or centred on it (o.mid); o.ends: its ends shown, o.no: 't' 'b' faces left out
  beam(p, q, w, h, col, o = {}) {
    const to = o.to || '', skin = o.skin || 'trim_paint', d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d); if (L < 1e-3) return; const D = d.map(x => x / L);
    let s = [D[2], 0, -D[0]]; let l = Math.hypot(s[0], s[2]); if (l < 1e-3) { s = o.side || [1, 0, 0]; l = 1; } s = s.map(x => x / l); const t = [D[1] * s[2] - D[2] * s[1], D[2] * s[0] - D[0] * s[2], D[0] * s[1] - D[1] * s[0]].map(x => -x), up = t[1] < 0 ? t.map(x => -x) : t;
    const a = o.mid ? h / 2 : 0, b = o.mid ? -h / 2 : -h, P = (e, i, j) => [0, 1, 2].map(k => e[k] + s[k] * i * w / 2 + up[k] * j), neg = v => v.map(x => -x), no = o.no || '';
    this.face(to, skin, P(p, 1, b), P(q, 1, b), P(q, 1, a), P(p, 1, a), s, col); this.face(to, skin, P(p, -1, b), P(q, -1, b), P(q, -1, a), P(p, -1, a), neg(s), col);
    if (!no.includes('t')) this.face(to, skin, P(p, -1, a), P(q, -1, a), P(q, 1, a), P(p, 1, a), up, col); if (!no.includes('b')) this.face(to, skin, P(p, -1, b), P(q, -1, b), P(q, 1, b), P(p, 1, b), neg(up), col);
    if (o.ends) { this.face(to, skin, P(p, -1, b), P(p, 1, b), P(p, 1, a), P(p, -1, a), neg(D), col); this.face(to, skin, P(q, -1, b), P(q, 1, b), P(q, 1, a), P(q, -1, a), D, col); }
  }
  // a box standing on v0, u0..u1 by w0..w1; o.no: which faces are left out ('b' bottom by default)
  box(u0, u1, w0, w1, v0, v1, col, o = {}) {
    const to = o.to || '', skin = o.skin || 'trim_paint', no = o.no ?? 'b', top = o.top || col, P = (u, v, w) => [u, v, w];
    if (!no.includes('f')) this.face(to, skin, P(u0, v0, w0), P(u1, v0, w0), P(u1, v1, w0), P(u0, v1, w0), [0, 0, -1], col); if (!no.includes('k')) this.face(to, skin, P(u0, v0, w1), P(u1, v0, w1), P(u1, v1, w1), P(u0, v1, w1), [0, 0, 1], col);
    if (!no.includes('l')) this.face(to, skin, P(u0, v0, w0), P(u0, v0, w1), P(u0, v1, w1), P(u0, v1, w0), [-1, 0, 0], col); if (!no.includes('r')) this.face(to, skin, P(u1, v0, w0), P(u1, v0, w1), P(u1, v1, w1), P(u1, v1, w0), [1, 0, 0], col);
    if (!no.includes('t')) this.face(to, o.topSkin || skin, P(u0, v1, w0), P(u1, v1, w0), P(u1, v1, w1), P(u0, v1, w1), [0, 1, 0], top); if (!no.includes('b')) this.face(to, skin, P(u0, v0, w0), P(u1, v0, w0), P(u1, v0, w1), P(u0, v0, w1), [0, -1, 0], col);
  }
  flush(put) { for (const [to, skin, a, b, c, ua, ub, uc, n, col, fac] of this.T) put(to, skin, this.at(...a), this.at(...b), this.at(...c), ua, ub, uc, this.dir(...n), col, fac); const n = this.T.length; this.T = []; return n; }
}
// the line a fence, a rail or a wall's top runs on over ground that isn't even: g(s) the ground's height s metres along, L the length. The grade as it is, its bumps ironed out (posts go down to
// the ground, the top stays on this): nobody builds a fence that copies every molehill
export function evenLine(g, L, sig = 5) { const n = Math.max(2, Math.ceil(L / 0.7)), Y = Array.from({ length: n + 1 }, (_, i) => g(i / n * L)); let my = 0, k = 0, q = 0; for (const y of Y) my += y / (n + 1); for (let i = 0; i <= n; i++) { const t = i / n - 0.5; k += t * (Y[i] - my); q += t * t; } k /= q; const R = Y.map((y, i) => y - my - k * (i / n - 0.5)), d = L / n, E = R.map((_, i) => { let a = 0, b = 0; for (let j = 0; j <= n; j++) { const w = Math.exp(-(((i - j) * d / sig) ** 2) / 2); a += w * R[j]; b += w; } return my + k * (i / n - 0.5) + a / b; });
  return s => { const t = Math.max(0, Math.min(n, s / L * n)), i = Math.min(n - 1, Math.floor(t)); return E[i] + (E[i + 1] - E[i]) * (t - i); }; }
// Never two surfaces in one place: they flicker through each other as the camera moves. A house is put together from wings, porches and rooms that share walls and slopes, so what is drawn a second
// time in a plane is cut away where the same stuff already lies; another stuff over it (a trim board, a chimney's cap) comes 5 mm out. Undersides of slabs on the ground are left out.
const cutBy = (P, a, b, keep) => { const o = [], n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], s = r => ((b[0] - a[0]) * (r[1] - a[1]) - (b[1] - a[1]) * (r[0] - a[0])) * keep, e = s(p), f = s(q); if (e >= 0) o.push(p); if ((e > 0 && f < 0) || (e < 0 && f > 0)) { const t = e / (e - f); o.push(p.map((v, k) => v + (q[k] - v) * t)); } } return o; };
const areaOf = P => { let s = 0; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export function once(put) { const seen = new Map();
  return (to, skin, a, b, c, ua, ub, uc, n, col, fac) => {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; // (a sliver of nothing)
    const s = nx * n[0] + ny * n[1] + nz * n[2] < 0 ? -1 / l : 1 / l; nx *= s; ny *= s; nz *= s; if (ny < -0.9 && to === 'side') return; if (l < 0.03) return put(to, skin, a, b, c, ua, ub, uc, n, col, fac);
    const ax = Math.abs(nx) > 0.6 ? 0 : Math.abs(ny) > 0.6 ? 1 : 2, i = ax === 0 ? 1 : 0, j = ax === 2 ? 1 : 2, d = nx * a[0] + ny * a[1] + nz * a[2], D = Math.round(d / 0.02), N = Math.round(nx * 24) + 25 + 64 * (Math.round(ny * 24) + 25) + 4096 * (Math.round(nz * 24) + 25), mat = to + '|' + skin;
    const many = Array.isArray(col), K = e => many ? [col[e].r, col[e].g, col[e].b] : []; let P = [[a[i], a[j], ...a, ...ua, ...K(0)], [b[i], b[j], ...b, ...ub, ...K(1)], [c[i], c[j], ...c, ...uc, ...K(2)]]; if (areaOf(P) < 0) P.reverse(); const me = { mat, nx, ny, nz, d, P, out: 0 }, x0 = Math.min(P[0][0], P[1][0], P[2][0]), x1 = Math.max(P[0][0], P[1][0], P[2][0]), y0 = Math.min(P[0][1], P[1][1], P[2][1]), y1 = Math.max(P[0][1], P[1][1], P[2][1]); me.b = [x0, y0, x1, y1]; let L = [P], cut = false;
    for (let e = -1; e <= 1; e++) for (const q of seen.get(N + '/' + (D + e)) || []) { if (q.b[0] >= x1 || q.b[2] <= x0 || q.b[1] >= y1 || q.b[3] <= y0) continue; let off = 0; for (const p of P) off = Math.max(off, Math.abs(q.nx * p[2] + q.ny * p[3] + q.nz * p[4] - q.d)); if (off > 0.0045) continue; const Q = q.P;
      if (q.mat !== mat) { let R = P; for (let k = 0; k < 3 && R.length > 2; k++) R = cutBy(R, Q[k], Q[(k + 1) % 3], 1); if (R.length > 2 && areaOf(R) > 0.004) me.out = Math.max(me.out, q.out + 0.006 - (d - q.d)); continue; }
      const M = []; for (const p of L) { let R = p; const O = []; for (let k = 0; k < 3 && R.length > 2; k++) { const w = cutBy(R, Q[k], Q[(k + 1) % 3], -1); if (w.length > 2 && areaOf(w) > 5e-4) O.push(w); R = cutBy(R, Q[k], Q[(k + 1) % 3], 1); } if (R.length > 2 && areaOf(R) > 0.002) { M.push(...O); cut = true; } else M.push(p); } L = M; if (!L.length) return; }
    const k = N + '/' + D; (seen.get(k) || seen.set(k, []).get(k)).push(me); const o = me.out, X = p => [p[2] + nx * o, p[3] + ny * o, p[4] + nz * o]; if (!cut) return o ? put(to, skin, a.map((v, e) => v + [nx, ny, nz][e] * o), b.map((v, e) => v + [nx, ny, nz][e] * o), c.map((v, e) => v + [nx, ny, nz][e] * o), ua, ub, uc, n, col, fac) : put(to, skin, a, b, c, ua, ub, uc, n, col, fac);
    for (const p of L) for (let e = 1; e + 1 < p.length; e++) { const A = p[0], B = p[e], C = p[e + 1]; put(to, skin, X(A), X(B), X(C), A.slice(5, 7), B.slice(5, 7), C.slice(5, 7), n, many ? [A, B, C].map(q => { const o = { ...col[0] }; o.r = q[7]; o.g = q[8]; o.b = q[9]; return o; }) : col, fac); } }; }
