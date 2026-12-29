// The concrete curbs along Rancho Bernardo's drives, between the asphalt and the kept lawn: cast in lengths of three metres that have moved a little since, their front edge rounded and knocked about,
// tyres rubbed along them where cars turn in, a stretch painted red now and then where the fire engines stand. Where they run: ring/curbdata.js (tools/world/towns/ringcurbs.mjs).
//   curbPlaces
import { CURBS } from './curbdata.js';
import { yard, N, lin, tone, rng, pick } from './kit.js';

const S = 256, H = 0.135, W = 0.075, RED = lin(0xa8402f), GREY = [0xb9b3a5, 0xb2ac9f, 0xbdb6a6, 0xaaa598];
function runs() { // each cell's: [the points, the lane on their left (local -z)], long ones cut where they pass 60 m
  const M = new Map(); for (const q of CURBS) { let P = []; for (let i = 1, x = 0, z = 0; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; P.push([x / 100, z / 100]); } if (q[0] < 0) P.reverse();
    const cuts = []; let part = [P[0]], l = 0; for (let i = 1; i < P.length; i++) { part.push(P[i]); l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l > 60 && i + 1 < P.length) { cuts.push(part); part = [P[i]]; l = 0; } } if (part.length > 1) cuts.push(part);
    cuts.forEach((p, i) => { const m = p[p.length >> 1], k = Math.floor(m[0] / S) + '_' + Math.floor(m[1] / S); let c = M.get(k); if (!c) M.set(k, c = []); c.push({ p, first: i === 0, last: i === cuts.length - 1, before: i ? cuts[i - 1][cuts[i - 1].length - 2] : null, after: i + 1 < cuts.length ? cuts[i + 1][1] : null }); }); }
  return M; }
function curb(Y, F, q, r) {
  const { C } = Y, { p: P } = q, n = P.length, dir = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  const D = P.map((p, i) => { const a = i ? dir(P[i - 1], p) : q.before ? dir(q.before, p) : dir(p, P[1]), b = i + 1 < n ? dir(p, P[i + 1]) : q.after ? dir(p, q.after) : dir(P[i - 1], p), x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1, c = Math.max(0.5, (x * b[0] + z * b[1]) / l); return [-z / l / c, x / l / c]; }); /* out from the lane, mitred */
  let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const red = q.first && q.last && len > 14 && len < 60 && r() < 0.1, base = lin(pick(r, GREY)), age = 0.86 + r() * 0.16; let s = 0;
  for (let i = 0; i + 1 < n; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(L / 3)), t = dir(P[i], P[i + 1]), at = (u, o, y) => { const X = ax + (bx - ax) * u, Z = az + (bz - az) * u, nx = D[i][0] + (D[i + 1][0] - D[i][0]) * u, nz = D[i][1] + (D[i + 1][1] - D[i][1]) * u; return [X + nx * o - C.x, y, Z + nz * o - C.z]; }, ground = u => C.heightAt(ax + (bx - ax) * u, az + (bz - az) * u);
    for (let k = 0; k < m; k++) { const joint = L / m > 1.2 ? 0.004 / L : 0, u0 = k / m + (k ? joint : 0), u1 = (k + 1) / m - (k + 1 < m ? joint : 0), g0 = ground(u0), g1 = ground(u1), s0 = s + L * u0, s1 = s + L * u1, j = (r() - 0.5) * 0.012, o = (r() - 0.5) * 0.01, nose = (e, d) => e ? Math.min(1, 0.12 + d / 0.7) : 1, off = r() * 7;
      const cuts = [u0]; if (q.first && s0 < 0.01 && s1 > 0.8) cuts.push(u0 + 0.62 / L); if (q.last && len - s1 < 0.01 && s1 - s0 > 1.6) cuts.push(u1 - 0.62 / L); cuts.push(u1); /* (its ends run down to the asphalt) */
      const c = red ? tone(RED, (0.82 + r() * 0.3) * age) : tone(base, (0.92 + r() * 0.14) * age), worn = r() < 0.16, rub = !red && r() < 0.14;
      for (let h = 0; h + 1 < cuts.length; h++) { const a = cuts[h], b = cuts[h + 1], ga = g0 + (g1 - g0) * (a - u0) / (u1 - u0), gb = g0 + (g1 - g0) * (b - u0) / (u1 - u0), sa = s + L * a, sb = s + L * b, ha = H * nose(q.first, sa) * nose(q.last, len - sa) + j, hb = H * nose(q.first, sb) * nose(q.last, len - sb) + j, z = -W + o, bev = worn ? 0.034 : 0.02;
        const V = (u, zz, y) => at(u, zz, y), nf = [t[1], 0, -t[0]], cf = rub ? tone(c, 0.62) : tone(c, 0.93);
        Y.B.quad('concrete', V(b, z - 0.012, gb - 0.05), V(a, z - 0.012, ga - 0.05), V(a, z, ga + ha - bev), V(b, z, gb + hb - bev), nf, [sb + off, 0, sa + off, 0, sa + off, ha, sb + off, hb], cf);
        Y.B.quad('concrete', V(b, z, gb + hb - bev), V(a, z, ga + ha - bev), V(a, z + bev, ga + ha), V(b, z + bev, gb + hb), [nf[0] * 0.7, 0.71, nf[2] * 0.7], [sb + off, 0.1, sa + off, 0.1, sa + off, 0.13, sb + off, 0.13], tone(c, worn ? 1.12 : 1.05));
        Y.B.quad('concrete', V(b, z + bev, gb + hb), V(a, z + bev, ga + ha), V(a, W + o, ga + ha - 0.004), V(b, W + o, gb + hb - 0.004), [0, 1, 0], [sb + off, 0.2, sa + off, 0.2, sa + off, 0.34, sb + off, 0.34], c);
        Y.B.quad('concrete', V(a, W + o, ga - 0.12), V(b, W + o, gb - 0.12), V(b, W + o, gb + hb - 0.004), V(a, W + o, ga + ha - 0.004), [-nf[0], 0, -nf[2]], [sa + off, 0, sb + off, 0, sb + off, 0.2, sa + off, 0.2], tone(c, 0.86)); }
      if (r() < 0.05 && s1 - s0 > 2) { const u = u0 + (u1 - u0) * (0.25 + r() * 0.5), g = ground(u), w = 0.2 + r() * 0.3, du = w / L; F.decal('oil', at(u - du, -W + 0.012, g + H + 0.006 + j), at(u + du, -W + 0.012, g + H + 0.006 + j), at(u + du, W, g + H + 0.004 + j), at(u - du, W, g + H + 0.004 + j), [0.75, 0.7, 0.62]); } }
    s += L; } }
export const curbPlaces = [...runs()].map(([k, L]) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const q of L) for (const [x, z] of q.p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } const x = Math.round((b[0] + b[2]) / 2), z = Math.round((b[1] + b[3]) / 2), R = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
  return { id: 'curbs-' + k.replace(/-/g, 'm'), x, z, r: R + 170, near: R + 210, *build(C) { const Y = yard(C), F = Y, r = rng(x * 13 + z); let n = 0; for (const q of L) { curb(Y, F, q, r); if (++n % 6 === 0) yield; } yield* Y.parts(C.group, { cast: false }); } }; });
