// Sprig sheets for the scrub: grows real species with PolyPlant (https://github.com/henry-luo/polyplant, MIT), cuts eight clippings off each
// plant's outside and draws them into one picture, which src/nature/proctrees.js puts on the bushes' cards. A grown chamise has 157,000
// triangles; its sprigs on cards look the same from a step away for what the drawn ones cost.
//   node tools/nature/pack_sprigs.mjs POLYPLANT OUT [name,name...]      POLYPLANT: a checkout (Node 22; on Node 18 turn its `with { type: 'json' }`
//   into `assert { type: 'json' }` first). Writes OUT/sprig_<name>.png (4 x 2 cells, stem at the foot of each) and OUT/plant_<name>.png (the whole
//   plant, to judge it by). To ship one: convert it to WebP (quality 84, alpha kept) as assets/nature/sprig_<name>.webp and credit it in CREDITS.md.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';
const [, , PP, OUT, only] = process.argv; if (!OUT) { console.error('usage: pack_sprigs.mjs POLYPLANT OUT [names]'); process.exit(2); }
const plant = await import(pathToFileURL(path.resolve(PP, 'src/plant.js')).href);
// id: PolyPlant's preset; L: a clipping's length in metres; w: its half width over its length; tint: linear, over what it paints, towards photographs of Poway's
// hills in winter; set: changes to the preset. (Tried too: its oak, blue gum and pepper, leaves several times life size; photinia, pittosporum and wild lilac, leaves too big or too plain. The game's own stay)
const KINDS = {
  chamise: { id: 277, L: 0.46, w: 0.24, tint: [1.12, 1.02, 0.72], set: { tips: '#74492f' } },
  buckwheat: { id: 960, L: 0.34, w: 0.3, tint: [0.98, 0.94, 0.78], set: { tips: '#7a4229' } },
  blacksage: { id: 964, L: 0.42, w: 0.27, tint: [1.7, 1.5, 1.15], set: { tips: '#54402f' } },
  coyote: { id: 965, L: 0.4, w: 0.27, tint: [0.95, 0.95, 0.85] },
  monkeyflower: { id: 1000, L: 0.4, w: 0.28, tint: [1.15, 1.05, 1.2], set: { tips: '#8d6238' } },
  // the yards
  oleander: { id: 110, L: 0.5, w: 0.27, tint: [1.15, 1.1, 1], set: { leaf: '#5d7845', tips: '#d98ba0' } },
  rosemary: { id: 107, L: 0.36, w: 0.25, tint: [1.15, 1.1, 1] },
  boxwood: { id: 103, L: 0.28, w: 0.3, tint: [1.25, 1.2, 1.1] },
  // no open source grows these two: the nearest in leaf and habit, without their flowers, recoloured
  sagebrush: { id: 107, L: 0.42, w: 0.23, tint: [1.15, 1.1, 1], set: { seed: 77, leaf: '#a2ab8e' } }, // California sagebrush, from rosemary: the same fine needles
  whitesage: { id: 177, L: 0.42, w: 0.27, tint: [1.1, 1.1, 1.08], set: { shape: 'oval', leaf: '#b9c1ab', tips: '#cfd3c0' } }, // from brittlebush
};
const lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), enc = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function png(file, w, h, rgba) {
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = T[(c ^ v) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
// the plant as loose triangles in metres, and which leaf each belongs to (triangles that share a corner), so no leaf is cut in half
function soup(m) {
  const G = []; for (const g of m.groups) for (const M of g.matrices) { const s = g.mesh, n = s.positions.length / 3, p = new Float32Array(n * 3), q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) { p[i * 3 + r] = M[r] * s.positions[i * 3] + M[4 + r] * s.positions[i * 3 + 1] + M[8 + r] * s.positions[i * 3 + 2] + M[12 + r]; q[i * 3 + r] = M[r] * s.normals[i * 3] + M[4 + r] * s.normals[i * 3 + 1] + M[8 + r] * s.normals[i * 3 + 2]; }
    const up = new Int32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; if (g.kind !== 'wood') for (let t = 0; t < s.indices.length; t += 3) { const a = root(s.indices[t]); up[root(s.indices[t + 1])] = a; up[root(s.indices[t + 2])] = a; }
    G.push({ wood: g.kind === 'wood', p, q, uv: s.uvs, col: s.colors, ix: s.indices, root, maps: g.material.maps, cut: g.material.mask ? 255 * (g.material.cutoff ?? 0.5) : -1 }); }
  return G;
}
// draws what keep(group, x, y, z, leaf) lets through, seen along the view F with R to the right and U up from o; k pixels a metre; z 0..1 over depth D for the shade within
function draw(G, W, H, k, o, R, U, F, D, keep, stem) {
  const rgb = new Float32Array(W * H * 3), zb = new Float32Array(W * H).fill(1e9), hit = new Uint8Array(W * H), light = unit([U[0] * 0.8 + F[0] * -0.55 + R[0] * 0.3, U[1] * 0.8 + F[1] * -0.55 + R[1] * 0.3, U[2] * 0.8 + F[2] * -0.55 + R[2] * 0.3]);
  if (stem) stem((x, y, r, c) => { for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(H - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(W - 1, x + r); i++) { const q = (i - x) / r; if (Math.abs(q) > 1) continue; const e = j * W + i, s = 0.55 + 0.45 * Math.sqrt(1 - q * q) - q * 0.15; hit[e] = 1; zb[e] = D * 0.75; for (let c3 = 0; c3 < 3; c3++) rgb[e * 3 + c3] = c[c3] * s; } });
  for (const g of G) { const { p, q, uv, col, ix, maps } = g, A = maps?.albedo, N = maps?.size;
    for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]], cx = (p[v[0] * 3] + p[v[1] * 3] + p[v[2] * 3]) / 3, cy = (p[v[0] * 3 + 1] + p[v[1] * 3 + 1] + p[v[2] * 3 + 1]) / 3, cz = (p[v[0] * 3 + 2] + p[v[1] * 3 + 2] + p[v[2] * 3 + 2]) / 3; if (!keep(g, cx, cy, cz, v[0])) continue;
      const P = v.map(i => { const a = [p[i * 3] - o[0], p[i * 3 + 1] - o[1], p[i * 3 + 2] - o[2]]; return [W / 2 + dot(a, R) * k, H - 2 - dot(a, U) * k, dot(a, F)]; }), ar = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]); if (Math.abs(ar) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0]))), y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5, Y = y + 0.5, b = ((X - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (Y - P[0][1])) / ar, c = ((P[1][0] - P[0][0]) * (Y - P[0][1]) - (X - P[0][0]) * (P[1][1] - P[0][1])) / ar, a = 1 - b - c; if (a < 0 || b < 0 || c < 0) continue;
        const z = a * P[0][2] + b * P[1][2] + c * P[2][2], e = y * W + x; if (z >= zb[e]) continue;
        let r3 = [1, 1, 1]; if (A) { const s = a * uv[v[0] * 2] + b * uv[v[1] * 2] + c * uv[v[2] * 2], w = a * uv[v[0] * 2 + 1] + b * uv[v[1] * 2 + 1] + c * uv[v[2] * 2 + 1], i = (((Math.floor((w - Math.floor(w)) * N) * N) + Math.floor((s - Math.floor(s)) * N)) * 4); if (A[i + 3] < g.cut) continue; r3 = [lin[A[i]], lin[A[i + 1]], lin[A[i + 2]]]; }
        let nl = 0; for (let h = 0; h < 3; h++) nl += (a * q[v[0] * 3 + h] + b * q[v[1] * 3 + h] + c * q[v[2] * 3 + h]) * light[h]; const sh = (0.62 + 0.42 * Math.abs(nl)) * (1.08 - 0.5 * Math.max(0, Math.min(1, z / D + 0.5))); // leaves let light through: both sides are lit; what lies behind is in the others' shade
        zb[e] = z; hit[e] = g.wood ? 1 : 2; for (let h = 0; h < 3; h++) rgb[e * 3 + h] = r3[h] * (a * col[v[0] * 3 + h] + b * col[v[1] * 3 + h] + c * col[v[2] * 3 + h]) * sh; } } }
  return { rgb, hit };
}
function shrink(im, W, H, s, tint, gain, out, ow, ox, oy) { // s x s pixels into one; the share covered becomes the alpha, a little stronger so thin leaves live through the cut
  for (let y = 0; y < H / s; y++) for (let x = 0; x < W / s; x++) { let r = 0, g = 0, b = 0, n = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const e = (y * s + j) * W + x * s + i; if (im.hit[e]) { n++; r += im.rgb[e * 3]; g += im.rgb[e * 3 + 1]; b += im.rgb[e * 3 + 2]; } }
    if (!n) continue; const o = ((oy + y) * ow + ox + x) * 4; out[o] = enc(r / n * tint[0]); out[o + 1] = enc(g / n * tint[1]); out[o + 2] = enc(b / n * tint[2]); out[o + 3] = Math.min(255, Math.round(255 * gain * n / (s * s))); }
}
fs.mkdirSync(OUT, { recursive: true });
for (const name of only ? only.split(',') : Object.keys(KINDS)) {
  const K = KINDS[name], t0 = performance.now(), m = plant.generate(plant.recipe(K.id, K.set)), G = soup(m), hi = m.bounds.max, lo = m.bounds.min, r = rng(K.id), S = 3;
  { const span = Math.max(hi[1], hi[0] - lo[0], hi[2] - lo[2]) * 1.04, im = draw(G, 1200, 1200, 1200 / span, [(hi[0] + lo[0]) / 2, 0, (hi[2] + lo[2]) / 2], [1, 0, 0], [0, 1, 0], [0, 0, -1], hi[2] - lo[2], () => true), o = new Uint8Array(400 * 400 * 4); shrink(im, 1200, 1200, 3, K.tint, 1.3, o, 400, 0, 0); png(path.join(OUT, `plant_${name}.png`), 400, 400, o); }
  const leaves = []; for (const g of G) if (!g.wood) { const sum = new Map(); for (let i = 0; i < g.p.length / 3; i++) { const e = g.root(i); let q = sum.get(e); if (!q) sum.set(e, q = [0, 0, 0, 0]); q[0] += g.p[i * 3]; q[1] += g.p[i * 3 + 1]; q[2] += g.p[i * 3 + 2]; q[3]++; } g.mid = sum; for (const q of sum.values()) { q[0] /= q[3]; q[1] /= q[3]; q[2] /= q[3]; leaves.push(q); } }
  const sheet = new Uint8Array(1024 * 1024 * 4), mid = [(hi[0] + lo[0]) / 2, hi[1] * 0.2, (hi[2] + lo[2]) / 2], fill = [];
  const W = 256 * S, H = 512 * S, k = (H - 8) / K.L;
  const clip = c => { // one clipping: the best of a few tries, the one with the most leaves in it
    let best = null; for (let tr = 0; tr < 8; tr++) { const az = (c + r()) * 0.785, el = 0.35 + r() * 1.0, d = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)]; let tip = null, far = 0; for (const q of leaves) { const a = [q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]], l = Math.hypot(...a), s = dot(a, d) / l; if (s > 0.985 && l > far) { far = l; tip = q; } } if (!tip) continue;
      const U = unit([d[0], d[1] + 0.55, d[2]]), base = [0, 1, 2].map(i => tip[i] - U[i] * K.L * 0.93), inside = (x, y, z) => { const a = [x - base[0], y - base[1], z - base[2]], t = dot(a, U) / K.L; if (t < 0.03 || t > 1) return false; const e = Math.hypot(a[0] - U[0] * t * K.L, a[1] - U[1] * t * K.L, a[2] - U[2] * t * K.L) / K.L; return e < K.w * Math.min(1, 0.3 + 1.7 * t) * (t > 0.75 ? Math.sqrt(1 - ((t - 0.75) / 0.27) ** 2) : 1); };
      let n = 0; for (const q of leaves) if (inside(q[0], q[1], q[2])) n++; if (!best || n > best.n) best = { n, U, base, inside }; }
    const { U, base, inside } = best, a0 = r() * 6.283, h = unit(cross(U, Math.abs(U[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), h2 = cross(U, h), R = [0, 1, 2].map(i => h[i] * Math.cos(a0) + h2[i] * Math.sin(a0)), F = cross(U, R);
    const im = draw(G, W, H, k, base, R, U, F, K.L * K.w * 2, (g, x, y, z, v) => { if (g.wood) return inside(x, y, z); const q = g.mid.get(g.root(v)); return inside(q[0], q[1], q[2]); }); im.n = best.n; return im;
  };
  for (let c = 0; c < 8; c++) { // a cell: clippings one behind the other until it's about as full as a bush's outside looks, on a thin forking stem
    const sum = clip(c), fork = draw([], W, H, k, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], K.L, null, put => { for (const s of [0, -1, 1]) { const bend = s ? s * (0.16 + r() * 0.1) : (r() - 0.5) * 0.08, from = s ? 0.12 + r() * 0.15 : 0; for (let t = from; t < 0.62; t += 0.001) put(W / 2 + bend * H * (t - from) ** 0.8 * 1.3, H - 1 - t * H, (0.0034 * (1 - t) + 0.0004) * (s ? 0.6 : 1) * k, [0.115, 0.078, 0.052]); } }); fill.push(sum.n);
    const under = (b, dark) => { for (let e = 0; e < W * H; e++) if (!sum.hit[e] && b.hit[e]) { sum.hit[e] = b.hit[e]; for (let h = 0; h < 3; h++) sum.rgb[e * 3 + h] = b.rgb[e * 3 + h] * dark; } }, full = () => { let n = 0; for (let e = 0; e < W * H; e += 7) if (sum.hit[e]) n++; return n * 7 / (W * H); };
    for (let q = 1; q < 5 && full() < 0.36; q++) under(clip(c + q * 2.7), 1 - q * 0.13);
    under(fork, 0.9); shrink(sum, W, H, S, K.tint, 1.7, sheet, 1024, (c % 4) * 256, (c >> 2) * 512); }
  png(path.join(OUT, `sprig_${name}.png`), 1024, 1024, sheet); let q = [0, 0, 0, 0]; for (let i = 0; i < sheet.length; i += 4) if (sheet[i + 3] > 128) { q[0] += sheet[i]; q[1] += sheet[i + 1]; q[2] += sheet[i + 2]; q[3]++; }
  console.log(name, m.triangles, 'triangles, leaves a clipping', fill.join(), 'mean', q.slice(0, 3).map(v => Math.round(v / q[3])).join(), 'cover', (q[3] / 1048576).toFixed(2), Math.round(performance.now() - t0), 'ms');
}
