// Where the sea meets the land, for everything on the coast: the sea (sea.js), the beach you walk on (sand.js), the ground under both, and the places built there.
// The height data has no shoreline in it (its water lies anywhere from 4 m under the sea to 3 m over it), so all of them go by OpenStreetMap's line instead
// (data/towns/coast/shore.json, made by tools/world/shore.mjs), and by one beach profile drawn from it.
//   const S = createShore(json)
//   S.near(x, z, r) -> { s, k, e, w, a }     s: metres to the water's edge, + over the sea, - on the land; k: 0 still water, 1 sand, 2 rock, 3 cobble;
//                                            e: how open to the swell, 0..1; w: how wide the beach is; a: metres along the shore. null: no shore within r
//   S.ground(x, z, dem) -> height over the sea's level, dem: what the height data says there (over the sea's level too)
//   S.field({ THREE, demAt, land, dug }) -> F         the same round you, on a grid of 8 m, as the GPU reads it:  F.build(cx, cz) (a generator), F.at(x, z), F.tex, F.kinds
const KM = 128;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// the bed and the beach, metres over the mean sea, by the distance s from the water's edge; a: along the shore (cusps, every 30 m or so, where the swash has cut them)
export function beachHeight(s, a, e) {
  if (s > 0) { const bar = Math.exp(-(((s - 62) / 20) ** 2)) * 0.55 * e; return -(s < 14 ? s / 14 : 1 + (s - 14) * 0.021) - (s > 14 ? Math.exp(-(((s - 30) / 12) ** 2)) * 0.45 * e * sm(14, 24, s) : 0) + bar; }
  const u = -s, cusp = Math.sin(a * 0.2094 + 0.7 * Math.sin(a * 0.031)) * sm(3, 12, u) * (1 - sm(18, 30, u)) * 0.17 * e;
  return Math.min(u / 11.5, 1.95 + (u - 22) * 0.012) * (u < 26 ? 1 : 1) + cusp - (u > 20 ? Math.exp(-(((u - 34) / 9) ** 2)) * 0.16 : 0); // a berm where the winter's highest swash stops, a shallow trough behind it
}

export function createShore(J) {
  const ax = [], az = [], bx = [], bz = [], K = [], E = [], W = [], A = [], nx = [], nz = [], first = [], last = [];
  J.lines.forEach((L, li) => { const P = []; let x = 0, z = 0; for (let i = 0; i < L.length; i += 2) { x += L[i]; z += L[i + 1]; P.push([x / 10, z / 10]); } const i0 = ax.length, loop = P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1]; let run = li * 100000;
    for (let i = 0; i + 1 < P.length; i++) { const [p, q] = [P[i], P[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6; ax.push(p[0]); az.push(p[1]); bx.push(q[0]); bz.push(q[1]); K.push(+J.k[li][i]); E.push([+J.e[li][i] / 9, +J.e[li][i + 1] / 9]); W.push([J.w[li][i], J.w[li][i + 1]]); A.push(run); run += l; nx.push(-(q[1] - p[1]) / l); nz.push((q[0] - p[0]) / l); first.push(i ? ax.length - 2 : loop ? -2 : -1); last.push(i + 2 < P.length ? ax.length : loop ? i0 : -1); }
    if (loop) first[i0] = ax.length - 1; });
  const raw = J.lines.map(L => { const P = []; let x = 0, z = 0; for (let i = 0; i < L.length; i += 2) { x += L[i]; z += L[i + 1]; P.push([x / 10, z / 10]); } return P; }); // the lines themselves (bluff.js follows them)
  const n = ax.length, G = new Map(), key = (i, j) => i * 65536 + j;
  for (let i = 0; i < n; i++) for (let u = Math.floor(Math.min(ax[i], bx[i]) / KM); u <= Math.floor(Math.max(ax[i], bx[i]) / KM); u++) for (let v = Math.floor(Math.min(az[i], bz[i]) / KM); v <= Math.floor(Math.max(az[i], bz[i]) / KM); v++) { const k = key(u, v); let c = G.get(k); if (!c) G.set(k, c = []); c.push(i); }
  let T = 0; // how far along the segment the last answer lay
  const d2 = (i, x, z) => { const dx = bx[i] - ax[i], dz = bz[i] - az[i], l = dx * dx + dz * dz; T = l ? ((x - ax[i]) * dx + (z - az[i]) * dz) / l : 0; T = T < 0 ? 0 : T > 1 ? 1 : T; const u = ax[i] + dx * T - x, v = az[i] + dz * T - z; return u * u + v * v; };
  function side(i, x, z) { // which side of the shore: at a corner, by both segments that meet there
    d2(i, x, z); let u = nx[i], v = nz[i]; const j = T === 0 ? first[i] : T === 1 ? last[i] : -1; if (j >= 0) { u += nx[j]; v += nz[j]; } const px = ax[i] + (bx[i] - ax[i]) * T, pz = az[i] + (bz[i] - az[i]) * T; return (x - px) * u + (z - pz) * v >= 0 ? 1 : -1; }
  function seg(x, z, r) { let b = -1, bd = r * r; const R = Math.ceil(r / KM), I = Math.floor(x / KM), Jj = Math.floor(z / KM);
    for (let q = 0; q <= R; q++) { if (b >= 0 && Math.sqrt(bd) < (q - 1) * KM) break; for (let u = I - q; u <= I + q; u++) for (let v = Jj - q; v <= Jj + q; v += (u === I - q || u === I + q) ? 1 : Math.max(1, 2 * q)) for (const i of G.get(key(u, v)) || []) { const d = d2(i, x, z); if (d < bd) { bd = d; b = i; } } } return b; }
  const say = (i, x, z) => { const s = side(i, x, z) * Math.sqrt(d2(i, x, z)); return { i, s, k: K[i], e: mix(E[i][0], E[i][1], T), w: Math.max(K[i] === 1 ? 26 : 0, mix(W[i][0], W[i][1], T)), a: A[i] + T * Math.hypot(bx[i] - ax[i], bz[i] - az[i]) }; };
  const DRY = new Map(), dry = (x, z) => { const u = Math.floor(x / 512), v = Math.floor(z / 512), k = u * 65536 + v; let d = DRY.get(k); if (d === undefined) { const i = seg((u + 0.5) * 512, (v + 0.5) * 512, 7000); DRY.set(k, d = (i < 0 ? 7000 : Math.sqrt(d2(i, (u + 0.5) * 512, (v + 0.5) * 512))) - 363); } return d; }; // no shore is nearer than this to anything in its 512 m square
  const near = (x, z, r = 400) => { if (r <= 6600 && dry(x, z) > r) return null; const i = seg(x, z, r); return i < 0 ? null : say(i, x, z); };
  function height(q, dem) { const { s, k, e, w, a } = q, u = -s;
    if (k === 1 || k === 3) { const b = beachHeight(s, a, e) + (k === 3 && u > 0 ? 0.35 * sm(2, 14, u) : 0); return s > 0 ? b : mix(b, Math.max(dem, 1.2), sm(w * 0.62, w, u)); }
    if (k === 2) return s > 0 ? -0.35 - Math.min(s, 40) * 0.075 - Math.max(0, s - 40) * 0.02 : Math.max(dem, Math.min(0.35 + u * 0.09, 1.3));
    return s > 0 ? -0.9 - Math.min(s, 30) * 0.09 : Math.max(dem, 0.8); }
  // no shore within 150 m: then all of its 64 m square lies on one side of it. The height data has hills ten metres high out at sea in places (off Carlsbad), left over from how it was made
  const FAR = new Map(), out = (x, z) => { const k = Math.floor(x / 64) * 65536 + Math.floor(z / 64); let v = FAR.get(k); if (v === undefined) { const q = near(x, z, 2600); v = !!q && q.s > 0; if (FAR.size > 60000) FAR.clear(); FAR.set(k, v); } return v; };
  function ground(x, z, dem) { const low = dem < 3; const q = near(x, z, low ? 1800 : 150) || (!low && out(x, z) ? near(x, z, 2700) : null); return q ? height(q, dem) : dem; } // (low ground far from any shore may still be sea: look further)
  const flat = q => q && (q.k === 1 || q.k === 3) && q.s > -q.w && q.s < 70; // where sand.js draws the beach itself

  // ---------------------------------------------------------------- round you, for the GPU
  function field({ THREE, demAt, land = null, dug = null }) { // land: the ground as the cliffs leave it (bluff.js), so the sand ends against their feet; dug(x, z, y): the bed where it has been dredged, up to a wall (quayline.js)
    const N = 256, C = 8, M = N * N, X = new Uint16Array(M * 4), Y = new Uint8Array(M * 4), H = THREE.DataUtils.toHalfFloat, fd = { S: new Float32Array(M), Q: new Float32Array(M), B: new Float32Array(M), E: new Float32Array(M), K: new Float32Array(M) };
    const tex = new THREE.DataTexture(X, N, N, THREE.RGBAFormat, THREE.HalfFloatType), kinds = new THREE.DataTexture(Y, N, N, THREE.RGBAFormat); for (const t of [tex, kinds]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; }
    const F = { tex, kinds, N, C, size: N * C, cx: 1e9, cz: 1e9, wet: false };
    const blur = (A0, r) => { const A1 = new Float32Array(M), A2 = new Float32Array(M), w = 2 * r + 1; for (const [a, b, st, ln] of [[A0, A1, 1, N], [A1, A2, N, 1]]) for (let j = 0; j < N; j++) { const o = j * ln; let sum = 0; const g = i => a[o + Math.max(0, Math.min(N - 1, i)) * st]; for (let i = -r; i <= r; i++) sum += g(i); for (let i = 0; i < N; i++) { b[o + i * st] = sum / w; sum += g(i + r + 1) - g(i - r); } } return A2; };
    F.any = (cx, cz) => { const q = near(cx, cz, N * C * 0.72); return !!q; };
    F.build = function* (cx, cz) {
      const I = new Int32Array(M).fill(-1), D = new Float32Array(M).fill(1e12), x0 = cx - N * C / 2 + C / 2, z0 = cz - N * C / 2 + C / 2, S = new Float32Array(M), B = new Float32Array(M), Ex = new Float32Array(M), Kd = new Float32Array(M);
      // each cell's nearest piece of shore: found by looking near the line, then handed on from cell to cell
      const put = (k, i, x, z) => { const d = d2(i, x, z); if (d < D[k]) { D[k] = d; I[k] = i; } }, seen = new Set();
      for (let u = Math.floor((x0 - 40) / KM); u <= Math.floor((x0 + N * C + 40) / KM); u++) for (let v = Math.floor((z0 - 40) / KM); v <= Math.floor((z0 + N * C + 40) / KM); v++) for (const i of G.get(key(u, v)) || []) { if (seen.has(i)) continue; seen.add(i); const l = Math.hypot(bx[i] - ax[i], bz[i] - az[i]), m = Math.ceil(l / C) + 1; for (let q = 0; q <= m; q++) { const p = Math.round((ax[i] + (bx[i] - ax[i]) * q / m - x0) / C), o = Math.round((az[i] + (bz[i] - az[i]) * q / m - z0) / C); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const P = Math.max(0, Math.min(N - 1, p + a)), O = Math.max(0, Math.min(N - 1, o + b)); put(O * N + P, i, x0 + P * C, z0 + O * C); } } }
      F.wet = seen.size > 0; if (!F.wet) { F.cx = cx; F.cz = cz; return; } yield;
      for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const k = j * N + i, x = x0 + i * C, z = z0 + j * C; if (i && I[k - 1] >= 0) put(k, I[k - 1], x, z); if (j) { if (I[k - N] >= 0) put(k, I[k - N], x, z); if (i && I[k - N - 1] >= 0) put(k, I[k - N - 1], x, z); if (i < N - 1 && I[k - N + 1] >= 0) put(k, I[k - N + 1], x, z); } } if (!(j & 31)) yield; }
        for (let j = N - 1; j >= 0; j--) { for (let i = N - 1; i >= 0; i--) { const k = j * N + i, x = x0 + i * C, z = z0 + j * C; if (i < N - 1 && I[k + 1] >= 0) put(k, I[k + 1], x, z); if (j < N - 1) { if (I[k + N] >= 0) put(k, I[k + N], x, z); if (i < N - 1 && I[k + N + 1] >= 0) put(k, I[k + N + 1], x, z); if (i && I[k + N - 1] >= 0) put(k, I[k + N - 1], x, z); } } if (!(j & 31)) yield; } }
      for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const k = j * N + i, x = x0 + i * C, z = z0 + j * C, q = say(I[k], x, z), dem = q.s < 0 && q.s > -260 ? demAt(x, z) ?? 3 : 3; S[k] = Math.max(-900, Math.min(2000, q.s)); B[k] = height(q, dem); if (land && (q.k === 1 || q.k === 3) && q.s < 0 && q.s > -q.w - 24) B[k] = land(x, z, dem); /* (hookup.js L.sheet says the same to everyone else) */ if (dug) B[k] = dug(x, z, B[k]); Ex[k] = q.e; Kd[k] = q.k; const sh = flat(q); Y[k * 4] = sh ? 255 : 0; Y[k * 4 + 1] = q.k === 2 ? 255 : 0; Y[k * 4 + 2] = q.k === 3 ? 255 : 0; Y[k * 4 + 3] = q.k === 0 ? 255 : 0; } if (!(j & 7)) yield; }
      const b1 = blur(blur(S, 2), 2); yield; const b2 = blur(blur(S, 9), 9); yield; const eb = blur(blur(Ex, 6), 6); yield; // out at sea the crests run straighter than the shore does
      const Q = new Float32Array(M); for (let k = 0; k < M; k++) { const s = S[k]; Q[k] = mix(mix(s, b1[k], sm(8, 60, s)), b2[k], sm(80, 300, s)); X[k * 4] = H(s); X[k * 4 + 1] = H(Math.max(-60, Math.min(400, B[k]))); X[k * 4 + 2] = H(Q[k]); X[k * 4 + 3] = H(eb[k]); }
      Object.assign(fd, { S, Q, B, E: eb, K: Kd }); tex.needsUpdate = kinds.needsUpdate = true; F.cx = cx; F.cz = cz;
    };
    const O = { s: 2000, b: -20, q: 2000, e: 0, k: 0 }; F.at = (x, z) => { const fx = (x - F.cx) / C + N / 2 - 0.5, fz = (z - F.cz) / C + N / 2 - 0.5; if (!(fx >= 0 && fz >= 0 && fx < N - 1 && fz < N - 1) || !F.wet) return null; const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i, L = A0 => (A0[k] * (1 - u) + A0[k + 1] * u) * (1 - v) + (A0[k + N] * (1 - u) + A0[k + N + 1] * u) * v; O.s = L(fd.S); O.b = L(fd.B); O.q = L(fd.Q); O.e = L(fd.E); O.k = fd.K[(fz + 0.5 | 0) * N + (fx + 0.5 | 0)]; O.sheet = Y[((fz + 0.5 | 0) * N + (fx + 0.5 | 0)) * 4] > 0; return O; };
    return F;
  }
  return { near, ground, height, flat, field, count: n, lines: raw };
}
