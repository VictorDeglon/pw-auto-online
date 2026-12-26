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
