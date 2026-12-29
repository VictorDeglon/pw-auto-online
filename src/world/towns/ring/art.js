// Pictures and words on the ring's schools: one drawing (artdata.js, made by tools/world/towns/schoolart.py), used in three ways. Everything is in the frame being built: x along a wall, y up, z out of it.
//   raised(B, M, key, x, y, z, w, o)     plates of cut metal one on another, their edges bevelled, the lowest o.off from the wall; w metres wide, its middle at (x, y)     o: { one: a colour for all of it, deep: 1, off: 0.03 }
//   painted(Y, B, key, x, y, z, w, o)    paint on a wall: it follows the wall's own relief and wears with it (plaster.js)     o: { on: 'block' | 'split' | 'trowel' | 'lace' | 'sand' | 'precast', worn: 0..1, one, wall: [length, height] }
//   coated(Y, B, x0, x1, y0, y1, z, colour, o)   the same paint in a plain band
//   floored(Y, B, key, x, z, a, w, o)    paint on the ground: world x, z, turned by a     o: { up: over the ground, on, worn, one, m: another material, tint: colour -> its colour }
//        o.flat: a height, and x and z are the frame's own: for a level place inside one
//   farOff(B, key, put, w)               flat, without its small parts, for the shape seen from far off: put(u, v, plate) -> [x, y, z], [the way it looks]
//   high(key, w)                         how high it is at that width
import { ART } from './artdata.js';
import { unpack } from './letters.js'; import { coat } from './plaster.js'; import { N, lin, tone } from './kit.js';
const done = new Map();
function art(key) { let q = done.get(key); if (q) return q; const [W, H, L] = ART[key]; done.set(key, q = { W, H, L: L.map(([c, at, s]) => ({ c: lin(c), at, ...unpack(s, W, H) })) }); return q; }
export const high = (key, w) => w * ART[key][1] / ART[key][0], drawn = key => key in ART;
const binOf = (B, m, M) => { let b = B.bins.get(M); if (!b) { B.quad(m, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 1], [0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0]); b = B.bins.get(M); } while (b.e.length < b.p.length / 3 * 4) b.e.push(9, 18, 9, 18); return b; };

export function raised(B, M, key, x, y, z, w, o = {}) {
  const A = art(key), k = w / A.W, n = Math.max(...A.L.map(l => l.at)) + 1, t = (o.deep ?? 1) * Math.min(0.03, Math.max(0.004, w * 0.0062)), b = binOf(B, o.m || 'paint', M), off = o.off ?? 0.03, one = o.one && (Array.isArray(o.one) ? o.one : lin(o.one));
  A.L.forEach((l, i) => { const c = one || l.c, z0 = z + (l.at ? off + l.at * t : 0), z1 = z + off + (l.at + 1) * t, cut = 4 * k, put = (p, h, nx, ny, nz, f) => { b.p.push(x + p[0] * k, y + p[1] * k, h); b.n.push(nx, ny, nz); b.u.push((x + p[0] * k), (y + p[1] * k)); b.c.push(c[0] * f, c[1] * f, c[2] * f); b.e.push(9, 18, 9, 18); }, bev = Math.min(t * 0.45, cut), up = p => z1 - (p[2] ? 0 : bev);
    for (const q of l.T) { const [p, r, s] = q, ux = (r[0] - p[0]) * k, uy = (r[1] - p[1]) * k, uz = up(r) - up(p), vx = (s[0] - p[0]) * k, vy = (s[1] - p[1]) * k, vz = up(s) - up(p); let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1, g = nz < 0 ? -1 : 1; for (const v of g < 0 ? [p, s, r] : q) put(v, up(v), nx * g / L, ny * g / L, nz * g / L, 1); }
    for (const R of l.R) for (let j = 0; j < R.length; j++) { const p = R[j], r = R[(j + 1) % R.length], L = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, nx = (r[1] - p[1]) / L, ny = -(r[0] - p[0]) / L, h = z1 - bev, f = 0.8; /* (the lowest plate's edge goes back to the wall) */ for (const [v, d] of [[p, z0], [r, z0], [r, h], [p, z0], [r, h], [p, h]]) put(v, d, nx, ny, 0, d === z0 ? f * 0.6 : f); } });
  return w * A.H / A.W;
}
// flat shapes, one after another in one draw: what comes later covers what came before, with nothing between them
function lay(b, A, k, place, col, edge) { for (const l of A.L) { const c = col(l.c); for (const [p, r, s] of l.T) { const g = (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]) < 0; for (const v of g ? [p, s, r] : [p, r, s]) { const [P, n, u] = place(v[0] * k, v[1] * k); b.p.push(...P); b.n.push(...n); b.u.push(...u); b.c.push(...c); b.e.push(...edge(u)); } } } }
export function painted(Y, B, key, x, y, z, w, o = {}) {
  const A = art(key), M = Y.C.K.mat(N.coat), t = 1 / (M.userData.tile || 1), b = binOf(B, N.coat, M), one = o.one && lin(o.one), W = o.wall; lay(b, A, w / A.W, (u, v) => [[x + u, y + v, z], [0, 0, 1], [(x + u) * t, (y + v) * t]], c => coat(one || c, o.on || 'block', o.worn ?? 0.4), u => W ? [u[0] / t, W[0], u[1] / t, W[1]] : [9, 18, 9, 18]); return w * A.H / A.W;
}
export function coated(Y, B, x0, x1, y0, y1, z, colour, o = {}) { const c = coat(Array.isArray(colour) ? colour : lin(colour), o.on || 'block', o.worn ?? 0.3), W = o.wall || [18, 18]; B.quad(N.coat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], [x0, y0, x1, y0, x1, y1, x0, y1], c, [x0, x1, W[0], y0, y1, W[1]]); }
export function floored(Y, B, key, x, z, a, w, o = {}) {
  const { C } = Y, A = art(key), flat = o.flat, m = o.m || N.coat, M = C.K.mat(m), t = 1 / (M.userData.tile || 1), b = binOf(B, m, M), c = Math.cos(a), s = Math.sin(a), up = o.up ?? 0.094, one = o.one && lin(o.one), tint = o.tint || (q => coat(q, o.on || 'precast', o.worn ?? 0.6)); /* (seen from above, y of the drawing runs away from you: north is -z) */
  lay(b, A, w / A.W, (u, v) => { const X = x + u * c + v * s, Z = z + u * s - v * c; return [flat === undefined ? [X - C.x, C.heightAt(X, Z) + up, Z - C.z] : [X, flat, Z], [0, 1, 0], [X * t, -Z * t]]; }, q => tint(one || q), () => [9, 18, 9, 18]);
}
export function farOff(B, key, put, n, w, one) { const A = art(key), k = w / A.W, c1 = one && lin(one); for (const l of A.L) for (const [p, r, s] of l.T) { const g = (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]); if (Math.abs(g) * k * k < 0.012) continue; const q = v => put(v[0] * k, v[1] * k, l.at); B.tri3(q(p), q(g < 0 ? s : r), q(g < 0 ? r : s), n, c1 || l.c); } }
