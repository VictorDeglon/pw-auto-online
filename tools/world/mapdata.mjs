// What the 3D map (src/ui/map3d.js) needs of the whole county, thinned to what a map that small can show: data/map3d.json.
//   node tools/world/mapdata.mjs        about fifteen seconds; run it again when assets/world/t, assets/world/farland.bin.gz or data/towns/coast/{shore,far}.json change
// roads: [[class (0-2), x, z, dx, dz, ...], ...] freeways and main roads, in tens of metres, each point after the first as the step from the one before
// shore: at every post of farland.bin.gz, row by row, how far the water's edge is, + over the sea, in tens of metres, at most 40; 99: a lake. Runs [value, how many, ...]
import { writeFileSync, readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { county, gameModules, ROOT } from './county.mjs';
const C = await county({ paths: false }), ways = C.E.filter(e => e.t <= 2 && !(e.f & 2)), ends = new Map(), used = new Set(), out = [];
const key = (n, e) => e.t + ':' + n; for (const e of ways) for (const n of [e.a, e.b]) { const k = key(n, e); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(e); }
const flip = p => { const o = []; for (let k = p.length - 2; k >= 0; k -= 2) o.push(p[k], p[k + 1]); return o; };
const thin = (p, tol) => { // Douglas-Peucker
  const keep = new Set([0, p.length / 2 - 1]), st = [[0, p.length / 2 - 1]];
  while (st.length) { const [a, b] = st.pop(), ax = p[a * 2], az = p[a * 2 + 1], dx = p[b * 2] - ax, dz = p[b * 2 + 1] - az, l = dx * dx + dz * dz; let m = -1, d = tol; for (let k = a + 1; k < b; k++) { const t = l ? Math.max(0, Math.min(1, ((p[k * 2] - ax) * dx + (p[k * 2 + 1] - az) * dz) / l)) : 0, q = Math.hypot(p[k * 2] - ax - t * dx, p[k * 2 + 1] - az - t * dz); if (q > d) { d = q; m = k; } } if (m > 0) { keep.add(m); st.push([a, m], [m, b]); } }
  return [...keep].sort((a, b) => a - b).flatMap(k => [p[k * 2], p[k * 2 + 1]]);
};
for (const e0 of ways) { if (used.has(e0)) continue; used.add(e0); let p = Array.from(e0.p), a = e0.a, b = e0.b;
  for (const back of [false, true]) for (;;) { const n = back ? a : b, L = ends.get(key(n, e0)), e = L.length === 2 && L.find(q => !used.has(q)); if (!e) break; used.add(e); const q = e.a === n ? Array.from(e.p) : flip(e.p), m = e.a === n ? e.b : e.a; if (back) { p = [...flip(q), ...p.slice(2)]; a = m; } else { p = [...p, ...q.slice(2)]; b = m; } }
  const t = thin(p, 22), r = [e0.t]; let x = 0, z = 0; for (let k = 0; k < t.length; k += 2) { const X = Math.round(t[k] / 10), Z = Math.round(t[k + 1] / 10); if (k && X === x && Z === z) continue; r.push(X - x, Z - z); x = X; z = Z; } if (r.length > 4) out.push(r); }
const json = f => JSON.parse(readFileSync(ROOT + '/' + f)), S = (await gameModules()('src/world/towns/coast/shore.js')).createShore(json('data/towns/coast/shore.json')), X = json('assets/world/index.json'), b = gunzipSync(readFileSync(ROOT + '/assets/world/farland.bin.gz')), d = new Int16Array(b.buffer, b.byteOffset, b.length / 2), W = d[0], N = W * d[1], F = new Int8Array(N);
const A = json('data/towns/coast/far.json'), M = A.size, [ax, az, bx, bz] = A.bounds, wet = new Uint8Array(M * M); { let o = 0, v = 1; for (const n of A.mask) { wet.fill(v, o, o + n); o += n; v ^= 1; } } // sea or land away from the shore (tools/world/farsea.mjs)
for (let k = 0, v = 0; k < N; k++) { v += d[k + 2]; const x = X.i0 * X.tile + k % W * 125, z = X.j0 * X.tile + Math.floor(k / W) * 125, q = v > 1500 ? null : S.near(x, z, 400), cell = (a, lo, hi) => Math.max(0, Math.min(M - 1, Math.floor((a - lo) / (hi - lo) * M))); F[k] = q ? Math.round(q.s / 10) || (q.s > 0 ? 1 : -1) : wet[cell(z, az, bz) * M + cell(x, ax, bx)] ? 40 : -40; }
// lakes: the heights lie level over open water. A stretch of squares, each level to 0.6 m, that keeps to 0.6 m in all (1 m for a wide one), above the coast's own flats
const H = new Int16Array(N), level = new Uint8Array(N); for (let k = 0, v = 0; k < N; k++) H[k] = v += d[k + 2]; for (let k = 0; k < N - W; k++) { const q = [H[k], H[k + 1], H[k + W], H[k + W + 1]]; level[k] = k % W < W - 1 && H[k] > 200 && Math.max(...q) - Math.min(...q) <= 6; }
for (let k = 0; k < N; k++) { if (!level[k]) continue; level[k] = 0; const c = [k]; for (let i = 0; i < c.length; i++) for (const q of [c[i] - 1, c[i] + 1, c[i] - W, c[i] + W]) if (level[q]) { level[q] = 0; c.push(q); } const h = c.map(q => H[q]); if (c.length > 6 && Math.max(...h) - Math.min(...h) <= (c.length > 40 ? 10 : 6)) for (const q of c) for (const n of [q, q + 1, q + W, q + W + 1]) F[n] = 99; }
const shore = []; for (let k = 0; k < N; k++) { const v = F[k]; if (shore.at(-2) === v) shore[shore.length - 1]++; else shore.push(v, 1); }
const text = JSON.stringify({ roads: out, shore }); writeFileSync(ROOT + '/data/map3d.json', text); console.log(out.length + ' roads, ' + out.reduce((s, r) => s + (r.length - 1) / 2, 0) + ' points from ' + ways.length + ' streets; ' + shore.length / 2 + ' runs of shore; ' + Math.round(text.length / 1024) + ' KB');
