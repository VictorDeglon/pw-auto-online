// What runs along a street or a boundary (a wall's top, a rail, a net's cord) keeps one even line over the land; only its feet follow the ground. Never the higher of the two: that is the zigzag.
//   evenLine(ys, step, wave, slack)     heights every `step` metres, waves shorter than about `wave` metres taken out, never more than `slack` off the ground (as index.html's own)
//   overLand(G, P, bay)                 the same for a line of points [[x, z] ...]: { n: [pieces of each stretch], L, hi: [the highest ground in each piece], at(i, k) } the even height at the k-th joint of stretch i
//   courses(E, h, step)                 the tops of a wall h high built in courses of `step` along such a line: a course up or down where the line has gone one, never up and back within three pieces, never under 0.62 h
import { even } from '../coast/evengrade.js';
export const evenLine = (ys, step, wave = 50, slack = 0.4) => { if (ys.length < 4) return ys; const Y = even(Float64Array.from(ys), new Float64Array(ys.length).fill(1), (1 / (2 * Math.sin(Math.PI * Math.min(step / wave, 0.5)))) ** 4); return Array.from(Y, (v, i) => Math.max(ys[i] - slack, Math.min(ys[i] + slack, v))); };
export function overLand(G, P, bay = 3.66, wave = 50, slack = 0.4) {
  const n = [], ys = [G(...P[0])], from = [0], hi = []; let len = 0, m = 0;
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = P[i], [c, d] = P[i + 1], L = Math.hypot(c - a, d - b), k = Math.max(1, Math.round(L / bay)), g = f => G(a + (c - a) * f, b + (d - b) * f); n.push(k); len += L; m += k; for (let j = 1; j <= k; j++) { ys.push(g(j / k)); hi.push(Math.max(ys[ys.length - 2], g((j - 0.5) / k), ys[ys.length - 1])); } from.push(ys.length - 1); }
  const L = evenLine(ys, len / m, wave, slack); return { n, L, hi, at: (i, k) => L[from[i] + k] };
}
export function courses({ L, hi }, h, step) {
  const N = L.length - 1, t = [], low = i => hi[i] + 0.62 * h, up = v => Math.ceil(v / step - 1e-6) * step; let last = null;
  for (let i = 0; i < N; i++) { const want = (L[i] + L[i + 1]) / 2 + h; if (last === null || Math.abs(want - last) > step * 0.75) last = Math.round(want / step) * step; if (last < low(i)) last = up(low(i)); t.push(last); }
  for (let pass = 0, again = true; again && pass < 60; pass++) { again = false; for (let i = 1; i < N; i++) { if (Math.abs(t[i] - t[i - 1]) < 1e-6) continue; let e = i; while (e + 1 < N && Math.abs(t[e + 1] - t[i]) < 1e-6) e++; if (e + 1 >= N || e - i >= 2) { i = e; continue; } const a = t[i - 1], b = t[e + 1], v = t[i]; if ((v - a) * (b - v) > 0) { i = e; continue; } // (steps on the way up or down are what masons do)
    again = true; const to = v < a ? Math.min(a, b) : Math.max(a, b); let ok = true; for (let q = i; q <= e; q++) ok = ok && to >= low(q); if (ok) for (let q = i; q <= e; q++) t[q] = to; else if (a >= b) t[i - 1] = v; else t[e + 1] = v; i = e; } } // a short tooth comes out: a pit is filled, a peak taken down, or, where the ground needs it, made longer
  return t;
}
