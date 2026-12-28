// Trees and what people built round them. The map's trees come off the aerial photo and the fences off the lots, and neither knew of the other: trunks stood in the
// boards. A tree is older than most fences, so a big one in the line has broken it: a gap with snapped boards or fallen blocks, or boards cut round the trunk, or a
// patch somebody nailed on. A small one, or one that only brushes the line, stands a little further off it instead.
//   treeWays(T, homes, o)    once the lots are planned and nothing is drawn: T the trees [x, z, kind, radius] * n, moved where they must; homes: [{ yard, pad }]; o: { blocked(x, z): no room for a
//                            trunk, from: first tree, breaks: false = only move, lines: [[x0, z0, x1, z1]] walls that never break } -> { broken, moved }
//                            A broken run of yard.fences gets .gaps = [{ s, g, r, side, k }]: s metres along it, g half the gap, r the trunk's radius, side the side the tree leans in from, k 0..1 its luck
//   spansOf(f, s0, L)        the stretches of a run that still stand, [[from, to, gap at its start, gap at its end]]
//   splinters(G, end, h)     what is left of the boards beside a gap: [{ s, w, h, lean, cut }], s from the gap outward. rubble(G, n): blocks on the ground [{ s, d, a, tilt }]
const C = 12, TREE = 8, SOFT = new Set(['wood', 'vinyl', 'rail']), HARD = new Set(['block', 'pilaster', 'inner']);
const fr = v => v - Math.floor(v), rnd = (x, z, k) => fr(Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const trunkOf = (kind, r) => kind === 3 ? 0.08 : clamp(0.05 + 0.07 * r, 0.1, 0.42); // a trunk's radius by its crown's

export function treeWays(T, homes, o = {}) {
  const G = new Map(), n = T.length / 4, out = { broken: 0, moved: 0 }, key = (a, b) => a * 100003 + b, breaks = o.breaks !== false;
  const line = (x0, z0, x1, z1, f, Y) => { const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.4) return; const e = { x: x0, z: z0, tx: (x1 - x0) / L, tz: (z1 - z0) / L, L, f, Y }; for (let a = Math.floor((Math.min(x0, x1) - 1.5) / C); a <= Math.floor((Math.max(x0, x1) + 1.5) / C); a++) for (let b = Math.floor((Math.min(z0, z1) - 1.5) / C); b <= Math.floor((Math.max(z0, z1) + 1.5) / C); b++) { const k = key(a, b), l = G.get(k); if (l) l.push(e); else G.set(k, [e]); } };
  for (const B of homes || []) { if (!B) continue; const Y = B.yard; if (Y && Y.fences) for (const f of Y.fences) line(f[0], f[1], f[2], f[3], f, Y); if (B.pad && B.pad.walls) for (const w of B.pad.walls) line(w.ax, w.az, w.ax + w.tx * w.len, w.az + w.tz * w.len, null, null); }
  for (const q of o.lines || []) line(q[0], q[1], q[2], q[3], null, null);
  if (!G.size) return out;
  // the trees near a line, and who stands beside them: of two trunks too close the larger crown stays (src/world/treeFilter.js), and a tree that goes breaks nothing
  const near = [], N = new Map(); for (let i = o.from || 0; i < n; i++) { const x = T[i * 4], z = T[i * 4 + 1]; if (!G.has(key(Math.floor(x / C), Math.floor(z / C)))) continue; near.push(i); const k = key(Math.floor(x / TREE), Math.floor(z / TREE)), l = N.get(k); if (l) l.push(i); else N.set(k, [i]); }
  const goes = i => { const x = T[i * 4], z = T[i * 4 + 1], r = T[i * 4 + 3] || 3, a = Math.floor(x / TREE), b = Math.floor(z / TREE); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (const j of N.get(key(a + p, b + q)) || []) { const s = T[j * 4 + 3] || 3; if (j !== i && (s > r || (s === r && j < i)) && Math.hypot(T[j * 4] - x, T[j * 4 + 1] - z) < 0.6 * (r + s)) return true; } return false; };
  const nearest = (x, z) => { let b = null, bd = 1.5; for (const e of G.get(key(Math.floor(x / C), Math.floor(z / C))) || []) { const s = clamp((x - e.x) * e.tx + (z - e.z) * e.tz, 0, e.L), px = x - e.x - e.tx * s, pz = z - e.z - e.tz * s, d = Math.hypot(px, pz); if (d < bd) { bd = d; b = { e, s, d, side: px * -e.tz + pz * e.tx >= 0 ? 1 : -1 }; } } return b; };
  for (const i of near) {
    const kind = T[i * 4 + 2], r = T[i * 4 + 3] || 3, tr = trunkOf(kind, r), want = tr + (kind === 3 || r < 1.3 ? clamp(r * 0.75, 0.35, 1) : 0.3); let x = T[i * 4], z = T[i * 4 + 1], q = nearest(x, z); if (!q || q.d >= want) continue;
    const may = breaks && q.e.f && (SOFT.has(q.e.Y.fk) || HARD.has(q.e.Y.fk || 'block')), room = () => q.s > (q.e.f[4] ? 1.7 : 0.5) && q.s < q.e.L - 0.5 && !(q.e.f.gaps || []).some(g => Math.abs(g.s - q.s) < 3.5);
    const snap = () => { const k = rnd(x, z, 1), g = { s: q.s, g: 0, r: tr, side: q.side, k: rnd(x, z, 2) }; g.g = tr + (styleOf(g) === 'snapped' ? 0.14 + 0.24 * k : 0.07 + 0.06 * k); (q.e.f.gaps ||= []).push(g); q.e.f.gaps.sort((a, b) => a.s - b.s); out.broken++; };
    if (o.blocked && o.blocked(x, z)) continue; // (it won't be planted)
    if (may && kind !== 3 && r >= 2 && q.d < tr + 0.1 && room()) { if (!goes(i)) snap(); continue; }
    let ok = false; for (const s of [q.side, -q.side]) { let u = x, v = z, p = q, w = s; for (let t = 0; t < 3 && p && p.d < want - 0.01; t++) { const e = p.e, m = want + 0.02; u = e.x + e.tx * p.s - e.tz * w * m; v = e.z + e.tz * p.s + e.tx * w * m; p = nearest(u, v); if (p) w = p.side; } /* (out of one line into the next at a corner) */ if ((!p || p.d >= want - 0.05) && !(o.blocked && o.blocked(u, v))) { T[i * 4] = Math.round(u * 100) / 100; T[i * 4 + 1] = Math.round(v * 100) / 100; out.moved++; ok = true; break; } }
    if (!ok && may && q.d < tr + 0.1 && room() && !goes(i)) snap(); // nowhere else to stand
  }
  return out;
}
export function spansOf(f, s0, L) {
  const o = []; let a = s0, A = null; for (const g of f.gaps || []) { const e = g.s - g.g, b = g.s + g.g; if (b <= s0) continue; if (e - a > 0.02) o.push([a, e, A, g]); a = Math.max(a, b); A = g; } if (L - a > 0.02) o.push([a, L, A, null]); return o;
}
// k < 0.5: snapped as the trunk grew; < 0.75: cut round it with a saw; else a patch of new boards nailed over the hole
export const styleOf = g => g.k < 0.5 ? 'snapped' : g.k < 0.75 ? 'cut' : 'patched';
export function splinters(g, end, h) {
  const st = styleOf(g), n = st === 'snapped' ? 4 + Math.floor(fr(g.k * 31.7 + end) * 3) : 3, o = []; let s = 0;
  for (let i = 0; i < n; i++) { const q = fr(g.k * 97.3 + i * 0.618 + end * 0.37), w = 0.13 + 0.02 * q, t = i / n; if (st === 'snapped' && i < n - 1 && q > 0.86) { s += w + 0.012; continue; } // (one gone altogether)
    o.push({ s, w, h: st === 'snapped' ? h * clamp(0.24 + 0.75 * t + (q - 0.5) * 0.42, 0.14, 1) : h * (st === 'cut' ? 1 : 0.97 + 0.03 * q), lean: st === 'snapped' ? (1 - t) * (0.1 + 0.3 * q) : 0, cut: st !== 'snapped' || t > 0.85 ? 0 : 0.06 + 0.16 * q }); s += w + 0.012; }
  return o;
}
export function rubble(g, n = 4) { const o = []; for (let i = 0; i < n; i++) { const q = k => fr(g.k * (53.1 + k * 17.7) + i * 0.618 + k * 0.29); o.push({ s: (q(1) - 0.5) * (g.g * 2 + 0.9), d: -g.side * (0.22 + 0.55 * q(2)), a: q(3) * 3.14, tilt: (q(4) - 0.5) * 0.5 }); } return o; }
