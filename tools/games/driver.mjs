// somebody at the wheel for the tests: down the middle of a course, k times as hard as the tyres take
export function driver(G, id, k = 0.9) {
  const D = G.W.DEFS, S = D.courseOf(id), o = D.ARENAS[id].o, n = S.n, at = i => S.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)), V = new Float32Array(n); let i0 = 0;
  for (let i = 0; i < n; i++) { const a = D.tangent(S, at(i - 3), S.closed), b = D.tangent(S, at(i + 3), S.closed), c = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) / 24; V[i] = c > 1e-5 ? Math.min(70, Math.sqrt(8.5 * k / c)) : 70; }
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], S.closed || i < n - 1 ? Math.sqrt(V[(i + 1) % n] ** 2 + 2 * 6 * k * S.step) : 70);
  const f = v => {
    const x = v.pos.x - o[0], z = v.pos.z - o[1]; let best = 1e18; for (let j = 0; j < n; j++) { const d = (S.s[j * 2] - x) ** 2 + (S.s[j * 2 + 1] - z) ** 2; if (d < best) { best = d; i0 = j; } }
    const sp = v.vel.length(), a = at(i0 + Math.round((8 + sp * 0.5) / S.step)), end = !S.closed && i0 > n - 4, t = D.tangent(S, at(i0), S.closed), tx = end ? x + t[0] * 20 : S.s[a * 2], tz = end ? z + t[1] * 20 : S.s[a * 2 + 1];
    let d = Math.atan2(tx - x, tz - z) - v.rotY; d = Math.atan2(Math.sin(d), Math.cos(d)); const lim = V[at(i0 + Math.round(sp * 0.15 / S.step))]; f.off = Math.sqrt(best); f.i = i0;
    return { steer: Math.max(-1, Math.min(1, d * 2.4)), thr: sp > lim + 1 ? -Math.min(1, (sp - lim) / 6) : sp > lim - 1 ? 0.3 : 1 };
  };
  return f;
}
