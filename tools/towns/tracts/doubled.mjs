// Two surfaces in one place flicker through each other in the game. doubled(tris) -> { area, by: { 'skin + skin': [m2, "x,y,z"] } }   tris: [[name, a, b, c, n], ...], corners in metres, n the way the face looks
// Counted: faces in one plane (within 4 mm), looking the same way, that share more than 0.02 m2.
const clip = (P, a, b) => { const o = [], s = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = s(p), e = s(q); if (d >= 0) o.push(p); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; s += P[i][0] * q[1] - q[0] * P[i][1]; } return s / 2; };
export function doubled(tris) {
  const at = new Map(), R = { area: 0, by: {} };
  for (const [name, a, b, c, n] of tris) {
    const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]); let m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...m) * (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1); if (Math.abs(l) < 1e-5) continue; m = m.map(v => v / l);
    const d = m[0] * a[0] + m[1] * a[1] + m[2] * a[2], k = m.map(v => Math.round(v * 40)).join(), D = Math.round(d / 0.05), ax = Math.abs(m[0]) > 0.6 ? [1, 2] : Math.abs(m[1]) > 0.6 ? [0, 2] : [0, 1], P = [a, b, c].map(p => [p[ax[0]], p[ax[1]]]); if (area(P) < 0) P.reverse();
    for (let i = -1; i <= 1; i++) for (const q of at.get(k + ':' + (D + i)) || []) { if (Math.max(...[a, b, c].map(p => Math.abs(q.m[0] * p[0] + q.m[1] * p[1] + q.m[2] * p[2] - q.d))) > 0.004) continue; let S = P; for (let j = 0; j < 3 && S.length > 2; j++) S = clip(S, q.P[j], q.P[(j + 1) % 3]); const A = S.length > 2 ? Math.abs(area(S)) : 0; if (A < 0.02) continue; const w = [name, q.name].sort().join(' + '), r = R.by[w] ||= [0, a.map(v => v.toFixed(1)).join()]; r[0] += A; R.area += A; }
    const K = k + ':' + D; (at.get(K) || at.set(K, []).get(K)).push({ name, m, d, P });
  }
  return R;
}
