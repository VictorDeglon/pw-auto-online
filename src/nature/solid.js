// What stops you among the plants: every trunk and every stone that is drawn, read from the plants themselves (vegetation.js), so
// what you bump into is what you see. A tree felled, a plant hidden, a tile dropped: it stops nothing any more. Nothing is worked out
// while the game loads: a cell's list when someone first comes near it, a model's shape when something first comes up to one.
//
//   const S = createSolid({ vegs, soft, loose })     vegs() -> the plantings that stand     soft(species, metres high): brush you push through
//     loose(x0, z0, x1, z1, L)                pushes the stones others laid there: { stone, x, y, z, R, E: egg(...) } (the coast's: strew.js), or of a model's own shape, laid(geo, m, x, y, z) (the towns': towns/index.js)
//     nets() -> what the towns' places have of their own, { hit(pos, r, y), ray(...) } (towns/fit.js), or null
//     S.collide(pos, r, y, trees)             moves a circle out of what stands higher than y there -> { x, z, depth } (the way out) or null
//     S.top(x, z)                             the top of the stone at x, z, or -1e9: you stand on that
//     S.ray(ox, oy, oz, ux, uz, slope, max)   metres along the level direction to the first trunk or stone, or Infinity
//     S.trunks(x, z, R, out, n)               writes the trunks' [x, z] within R after the n already there -> how many now (the camera)
//     S.around(x, z, R)                       the list itself, for the checks: { sp, stone, x, y, z, s, a, v }

const CHEST = 1.3, TALL = 1.75, FINE = 96, OUT = { x: 0, z: 0, depth: 0 }, NONE = [];

// a wood's cross-section at height h of a model: a circle for each stem, [x, z, r] in its own metres
export function stems(lod, h) {
  const g = lod.geo, P = g.attributes.position, lay = g.attributes.aLay, ix = g.index, mats = [].concat(lod.mats || lod.mat || []), up = [], pt = new Map(), box = [];
  const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const at = (x, z) => { const k = Math.round(x * 80) * 100003 + Math.round(z * 80); let i = pt.get(k); if (i === undefined) { pt.set(k, i = up.length); up.push(i); box.push([x, x, z, z]); } return i; };
  const cut = (i, j) => { const a = P.getY(i), b = P.getY(j), t = (h - a) / (b - a); return at(P.getX(i) + (P.getX(j) - P.getX(i)) * t, P.getZ(i) + (P.getZ(j) - P.getZ(i)) * t); };
  const all = ix ? ix.count : P.count, runs = !lay && g.groups.length ? g.groups.filter(q => { const m = mats[q.materialIndex] || mats[0]; return !(m && m.alphaTest > 0); }) : !lay && mats.some(m => m && m.alphaTest > 0) ? [] : [{ start: 0, count: all }];
  for (const q of runs) for (let k = q.start, e = Math.min(all, q.start + q.count); k + 2 < e; k += 3) {
    const a = ix ? ix.getX(k) : k; if (lay && lay.getY(a) > 0) continue; const b = ix ? ix.getX(k + 1) : k + 1, c = ix ? ix.getX(k + 2) : k + 2, A = P.getY(a) > h, B = P.getY(b) > h, C = P.getY(c) > h; if (A === B && B === C) continue;
    const [i, j, l] = A === B ? [c, a, b] : A === C ? [b, a, c] : [a, b, c], p = root(cut(i, j)), r = root(cut(i, l)); if (p !== r) up[p] = r;
  }
  const O = new Map(); box.forEach((b, i) => { const r = root(i), o = O.get(r); if (!o) O.set(r, [...b]); else { o[0] = Math.min(o[0], b[0]); o[1] = Math.max(o[1], b[1]); o[2] = Math.min(o[2], b[2]); o[3] = Math.max(o[3], b[3]); } });
  return [...O.values()].map(b => [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[1] - b[0] + b[3] - b[2]) / 4]);
}
// a stone from above and from below: its top and its underside at each of N x N places
export function relief(g, N = FINE) {
  const P = g.attributes.position, ix = g.index; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, x0 = b.min.x, z0 = b.min.z, kx = (N - 1) / (b.max.x - x0), kz = (N - 1) / (b.max.z - z0), H = new Float32Array(N * N).fill(-1e9), B = new Float32Array(N * N).fill(1e9), up = new Int8Array(N * N), dn = new Int8Array(N * N);
  for (let k = 0; k < ix.count; k += 3) { const i = ix.getX(k), j = ix.getX(k + 1), l = ix.getX(k + 2), ax = (P.getX(i) - x0) * kx, az = (P.getZ(i) - z0) * kz, bx = (P.getX(j) - x0) * kx, bz = (P.getZ(j) - z0) * kz, cx = (P.getX(l) - x0) * kx, cz = (P.getZ(l) - z0) * kz, D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-9) continue;
    for (let v = Math.ceil(Math.min(az, bz, cz) - 1e-6), V = Math.min(N - 1, Math.floor(Math.max(az, bz, cz) + 1e-6)); v <= V; v++) for (let u = Math.ceil(Math.min(ax, bx, cx) - 1e-6), U = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx) + 1e-6)); u <= U; u++) {
      const p = ((u - ax) * (cz - az) - (cx - ax) * (v - az)) / D, q = ((bx - ax) * (v - az) - (u - ax) * (bz - az)) / D; if (p < -1e-4 || q < -1e-4 || p + q > 1.0001) continue; const y = P.getY(i) + (P.getY(j) - P.getY(i)) * p + (P.getY(l) - P.getY(i)) * q; const w = v * N + u; if (y > H[w]) { H[w] = y; up[w] = Math.sign(D); } if (y < B[w]) { B[w] = y; dn[w] = Math.sign(D); } } }
  for (let w = 0; w < N * N; w++) if (dn[w] && dn[w] === up[w]) B[w] = -1e8; // (its lowest face looks up like its top: solid to the ground; the models have no floor)
  return { H, B, x0, z0, kx, kz, N };
}
// a stone of a model's own shape as somebody set it: m, a Matrix4's elements (turned, tipped and squashed as may be), at x, y, z in the world; y: the ground it stands on. What it looks like from above is worked out when
// someone first comes up to it, 8 cm to the step
export function laid(geo, m, x, y, z, R) { return { stone: true, sp: 'stone', x, y, z, R, s: 1, a: 0, v: 0, geo, m, M: LAID, A: ONE, i: 0, T: null }; }
const LAID = { foot: 0 }, ONE = { S: [1] };
function shapeOf(e) { const m = e.m, P = e.geo.attributes.position, n = P.count, p = new Float32Array(n * 3), ix = e.geo.index; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), X = m[0] * x + m[4] * y + m[8] * z, Z = m[2] * x + m[6] * y + m[10] * z; p[i * 3] = X; p[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13] - e.y; p[i * 3 + 2] = Z; if (X < a) a = X; if (X > c) c = X; if (Z < b) b = Z; if (Z > d) d = Z; }
  return relief({ attributes: { position: { count: n, getX: i => p[i * 3], getY: i => p[i * 3 + 1], getZ: i => p[i * 3 + 2] } }, index: ix || { count: n, getX: i => i }, boundingBox: { min: { x: a, z: b }, max: { x: c, z: d } } }, Math.max(12, Math.min(64, Math.ceil(Math.max(c - a, d - b) / 0.08)))); }

// a stone by its size and the way it lies, as an egg: m, the turn and the size of half of it (a Matrix4's elements); -> what topOf wants of it
export function egg(m) { const q = (i, j) => m[i] * m[j] + m[4 + i] * m[4 + j] + m[8 + i] * m[8 + j], a = q(0, 0), b = q(0, 1), c = q(0, 2), d = q(1, 1), e = q(1, 2), f = q(2, 2), A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, D = a * A + b * B + c * C || 1e-9; return [A / D, B / D, C / D, (a * f - c * c) / D, (b * c - a * e) / D, (a * d - b * b) / D]; } // (x'Qx = 1: xx, xy, xz, yy, yz, zz)

export function createSolid({ vegs, soft, loose, nets }) {
  const cut = new WeakMap(), rel = new WeakMap(), L = []; // models' shapes; the list gathered last
  function cellOf(V, k) { // the trunks and stones of one of a planting's cells
    const c = V.grid.get(k); if (!c) return NONE; const S = V.solid || (V.solid = new Map()), was = S.get(k); if (was && was.n === c.length) return was;
    const o = []; o.n = c.length; S.set(k, o);
    for (let q = 0; q < c.length; q += 2) { const sp = V.order[c[q]], i = c[q + 1], A = V.inst.get(sp), lib = V.lib.species.get(sp), v = A.T[i * 4 + 3], M = lib.variants[v] || lib.variants[0], s = A.S[i], stone = sp === 'boulder'; if (!s || (stone ? (M.height - M.foot) * s < 0.18 : soft(sp, M.height * s))) continue;
      o.push({ sp, stone, A, i, lib, v, M, s, a: A.P[i * 4 + 3], x: A.P[i * 4], y: A.P[i * 4 + 1], z: A.P[i * 4 + 2], R: stone ? Math.hypot(M.width, M.width) * 0.5 * s : 1.6, W: null }); }
    return o;
  }
  const wide = V => { const A = V.inst.get('boulder'), sp = A && V.lib.species.get('boulder'); return sp ? Math.max(2, (A.maxS || 1) * (sp.widest ||= Math.max(...sp.variants.map(v => v.width))) * 0.71) : 2; }; // the furthest out anything of a planting's reaches
  function gather(x0, z0, x1, z1) { // what may reach into a box
    L.length = 0; for (const V of vegs()) { if (!V || !V.order) continue; const C = V.opts.cell, m = wide(V);
      for (let gx = Math.floor((x0 - m) / C); gx <= Math.floor((x1 + m) / C); gx++) for (let gz = Math.floor((z0 - m) / C); gz <= Math.floor((z1 + m) / C); gz++) for (const e of cellOf(V, gx * 100000 + gz)) if (e.x + e.R > x0 && e.x - e.R < x1 && e.z + e.R > z0 && e.z - e.R < z1 && e.A.S[e.i]) L.push(e); }
    if (loose) loose(x0, z0, x1, z1, L); return L;
  }
  function wood(e) { // its stems where they stand, [x, z, r]; until the model is in, one as thick as such a tree is
    if (e.W) return e.W; const lod = e.lib.lods && e.lib.lods[e.v], tall = e.M.height * e.s, c = Math.cos(e.a), s = Math.sin(e.a); if (!lod) return [[e.x, e.z, Math.min(0.45, 0.05 + tall * 0.014)]];
    const b = Math.round(Math.log2(e.s) * 5); let m = cut.get(lod); if (!m) cut.set(lod, m = new Map()); let q = m.get(b); if (!q) m.set(b, q = stems(lod, CHEST / 2 ** (b / 5)));
    e.W = q.filter(w => w[2] * e.s > 0.035).sort((p, w) => w[2] - p[2]).slice(0, 6).map(w => [e.x + (w[0] * c + w[1] * s) * e.s, e.z + (w[1] * c - w[0] * s) * e.s, w[2] * e.s]);
    e.R = e.W.reduce((r, w) => Math.max(r, Math.hypot(w[0] - e.x, w[1] - e.z) + w[2]), 0); e.up = e.y + tall * (e.sp.startsWith('palm') ? 0.94 : 0.45); return e.W;
  }
  function topOf(e, x, z, under) { // -1e9 off it; under: its underside, 1e9 off it
    if (e.E) { const [xx, xy, xz, yy, yz, zz] = e.E, X = x - e.x, Z = z - e.z, b = (xy * X + yz * Z) / yy, w = b * b - (xx * X * X + 2 * xz * X * Z + zz * Z * Z - 1) / yy; return w < 0 ? under ? 1e9 : -1e9 : e.y - b + (under ? -1 : 1) * Math.sqrt(w); }
    let T = e.geo ? e.T || (e.T = shapeOf(e)) : rel.get(e.M); if (!T) { const lod = e.lib.lods && e.lib.lods[e.v]; if (!lod) return under ? 1e9 : -1e9; rel.set(e.M, T = relief(lod.geo)); }
    const N = T.N, X = (x - e.x) / e.s, Z = (z - e.z) / e.s, c = Math.cos(e.a), s = Math.sin(e.a), u = (X * c - Z * s - T.x0) * T.kx, v = (X * s + Z * c - T.z0) * T.kz; if (u < 0 || v < 0 || u > N - 1 || v > N - 1) return under ? 1e9 : -1e9;
    if (under) { const y = T.B[Math.round(v) * N + Math.round(u)]; return y < 1e8 ? y < -1e7 ? -1e9 : e.y + y * e.s : 1e9; }
    const i = Math.min(N - 2, Math.floor(u)), j = Math.min(N - 2, Math.floor(v)), f = u - i, g = v - j, k = j * N + i, H = T.H, a = H[k], b = H[k + 1], d = H[k + N], h = H[k + N + 1], y = Math.min(a, b, d, h) > -1e8 ? (a * (1 - f) + b * f) * (1 - g) + (d * (1 - f) + h * f) * g : H[Math.round(v) * N + Math.round(u)];
    return y > -1e8 ? e.y + y * e.s : -1e9;
  }
  return {
    around: (x, z, R) => gather(x - R, z - R, x + R, z + R).slice(), wood, topOf,
    top(x, z) { let y = -1e9; for (const e of gather(x, z, x, z)) if (e.stone) y = Math.max(y, topOf(e, x, z)); return y; },
    collide(pos, r, y, trees = true) {
      let hit = null; for (const e of gather(pos.x - r, pos.z - r, pos.x + r, pos.z + r)) {
        const dx = pos.x - e.x, dz = pos.z - e.z, d = Math.hypot(dx, dz) || 1e-6; if (d > e.R + r) continue;
        if (e.stone) { const ux = dx / d, uz = dz / d, lo = Math.max(y ?? -1e9, e.E ? e.y : e.y + e.M.foot * e.s), hi = y === undefined ? 1e9 : lo + TALL, b = r * 0.35; // in along the way you came, to where it stands up in front of you (a body wide)
          const at = (o, w) => { const X = e.x + ux * o - uz * w, Z = e.z + uz * o + ux * w; return topOf(e, X, Z) > lo && topOf(e, X, Z, true) < hi; };
          let o = Math.min(e.R, d + 0.05); while (o > 0 && !at(o, 0) && !at(o, b) && !at(o, -b)) o -= 0.04; if (o <= 0 || d >= o + r) continue; pos.x = e.x + ux * (o + r); pos.z = e.z + uz * (o + r); hit = OUT; hit.x = ux; hit.z = uz; hit.depth = o + r - d; continue; }
        if (!trees) continue; for (let k = 0; k < 2; k++) for (const w of wood(e)) { /* twice: out of one stem may be into the next */ if (y > (e.up ?? e.y + 6)) break; const wx = pos.x - w[0], wz = pos.z - w[1], q = Math.hypot(wx, wz), rr = r + w[2]; if (q < rr && q > 1e-4) { pos.x = w[0] + wx / q * rr; pos.z = w[1] + wz / q * rr; hit = OUT; hit.x = wx / q; hit.z = wz / q; hit.depth = rr - q; } }
      } const T = nets && nets(), q = T ? T.hit(pos, r, y) : null; return q || hit;
    },
    ray(ox, oy, oz, ux, uz, slope, max) {
      let best = Infinity; const m = Math.min(max, 900); // (further out nothing is drawn that a shot could find)
      for (let s = 0; s < m && s < best; s += 60) { const l = Math.min(60, m - s), ax = ox + ux * s, az = oz + uz * s, bx = ax + ux * l, bz = az + uz * l;
        for (const e of gather(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) {
          const t = (e.x - ox) * ux + (e.z - oz) * uz, off = Math.abs((e.x - ox) * uz - (e.z - oz) * ux); if (off > e.R || t + e.R < 0 || t - e.R > best) continue;
          if (e.stone) { const half = Math.sqrt(e.R * e.R - off * off), end = Math.min(t + half, best, max); for (let q = Math.max(0, t - half); q < end; q += 0.06) { const X = ox + ux * q, Z = oz + uz * q, y = oy + slope * q; if (y < topOf(e, X, Z) && y > topOf(e, X, Z, true)) { best = q; break; } } continue; }
          for (const w of wood(e)) { const p = (w[0] - ox) * ux + (w[1] - oz) * uz, h = Math.abs((w[0] - ox) * uz - (w[1] - oz) * ux); if (h >= w[2]) continue; const q = p - Math.sqrt(w[2] * w[2] - h * h), y = oy + slope * q; if (q > 0 && q < best && y > e.y - 0.5 && y < (e.up ?? e.y + 6)) best = q; }
        } }
      const T = nets && nets(); if (T) best = Math.min(best, T.ray(ox, oy, oz, ux, uz, slope, Math.min(best, m)));
      return best <= max ? best : Infinity;
    },
    trunks(x, z, R, out, n = 0) { for (const e of gather(x - R, z - R, x + R, z + R)) if (!e.stone) for (const w of wood(e)) { out[n * 2] = w[0]; out[n * 2 + 1] = w[1]; n++; } return n; },
  };
}
