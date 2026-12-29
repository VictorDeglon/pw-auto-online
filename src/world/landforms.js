// What the elevation data is too coarse to know: the small shapes of the open land, an arm to a man high, all over the map. Each is one of a kind that really lies there:
//   mounds   the mima mounds of San Diego's mesas: low round heaps of loam, 4 to 12 m across, and between them stony ground where the winter's puddles stand
//   steps    the paths cattle and deer tread along a grassy slope, one over the other, a stride apart: flat to walk on, a short steep bank below each
//   slip     an old landslip: the broken edge it slid from, the lumpy ground it left, its swollen toe
//   bar      the gravel a wash has laid down along its bed, long and low, all cobbles
//   spoil    fill somebody tipped out at the edge of town, truckload beside truckload, and the bank a grader pushed up
// They are laid over the land in its own skin (same shader, same place in it), so there is no edge to see, and by the towns' own hand (src/world/towns/index.js: C.lay), so feet, wheels and what is dropped lie on exactly what is drawn. Nothing is stored: a
// square of G metres has its one from its own place on the map, the same for everybody. They rise from the land and never cut into it.
//   const L = createLandforms({ THREE, land(x, z) -> height, wild(x, z) -> { b: biome, g: 0..1 how much grows wild there } or null: tended or built, free(x, z, m) -> nothing built, paved, wet or trodden within m metres,
//                               town(x, z) -> is a road within 120 m, ready(x, z) -> the ground and what stands on it are there, skin(x, z) -> { uv(x, z), put(mesh) } | null })
//   L.fresh(you) -> places new round you      L.gone(p, you), L.forget(p)      L.at(x, z) -> the height there, or null: none of them      L.cobbles(x, z) -> 0..1
const G = 84, REACH = 250, TAU = Math.PI * 2, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (a, b, c = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z, s = 0) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
// a: metres down the slope from its middle, b: across; -> how far it stands over the land there. da, db: how finely it is drawn; A, B: half its size
export const FORMS = {
  mounds: (r, s, k) => { const M = []; for (let i = 0; i < 40 && M.length < 11; i++) { const a = (r() - 0.5) * 38, b = (r() - 0.5) * 38, R = 2.2 + 3.6 * r() * r() + r(); if (Math.hypot(a, b) + R > 21 || M.some(m => Math.hypot(m[0] - a, m[1] - b) < (m[2] + R) * 0.92)) continue; M.push([a, b, R, R * (0.085 + 0.05 * r()), 0.8 + 0.4 * r(), r() * TAU]); }
    const near = (a, b) => { let h = 0, d1 = 9; for (const [x, y, R, H, e, t] of M) { const c = Math.cos(t), n = Math.sin(t), p = ((a - x) * c + (b - y) * n) * e, q = (-(a - x) * n + (b - y) * c) / e, d = Math.hypot(p, q) / R * (0.9 + 0.2 * noise(a * 0.5 + 9, b * 0.5, k)); d1 = Math.min(d1, d); if (d < 1) h = Math.max(h, H * (1 - d * d) ** 1.25 * (0.88 + 0.24 * noise(a * 1.1, b * 1.1, k))); } return [h, d1]; };
    return { A: 21.5, B: 21.5, da: 0.62, db: 0.62, rise: (a, b) => near(a, b)[0], stony: (a, b) => { const d = near(a, b)[1]; return d > 1 ? 0.75 * (1 - sm(1.7, 2.4, d)) * sm(0.36, 0.6, noise(a * 0.35 + 5, b * 0.35, k + 3)) : 0; } }; },
  steps: (r, s, k) => { const w = 1.5 + 0.9 * r(), A = 11 + 5 * r(), B = 15 + 6 * r(), up = Math.min(0.62, 0.34 + 0.4 * r());
    return { A, B, da: 0.19, db: 0.62, rise: (a, b) => { const in1 = 1 - sm(0.62, 1, Math.hypot(a / A, b / B) + (noise(a * 0.21, b * 0.21, k) - 0.5) * 0.35), t = (a + (noise(b * 0.12 + 3, 0.5, k) - 0.5) * 2.6 + (noise(b * 0.5, a * 0.1, k + 1) - 0.5) * 0.55) / w, i = Math.floor(t), f = t - i, on = sm(0.26, 0.5, noise(b * 0.1 + i * 7.7, i * 3.1, k + 2)), h = s * w * up * (f < 0.8 ? f / 0.8 : 1 - sm(0.8, 1, f)); return h * in1 * on * (0.86 + 0.28 * noise(a * 1.7, b * 1.7, k)); } }; },
  slip: (r, s, k) => { const W = 6.5 + 4.5 * r(), H = 0.75 + 0.65 * r(), A = 15, B = W + 3.5; // the head's edge bows uphill in the middle
    return { A, B, da: 0.3, db: 0.42, rise: (a, b) => { const e = b / W, side = 1 - sm(0.72, 1.02, Math.abs(e) + (noise(a * 0.3, b * 0.3, k) - 0.5) * 0.24), head = -7.2 + 3.4 * e * e + (noise(b * 0.55, 2.2, k) - 0.5) * 1.3, d = a - head;
      const lip = d < 0 ? H * sm(-6.5, -0.15, d) ** 1.6 : H * (1 - sm(0, 0.55 + 0.3 * noise(b, 1, k), d)), foot = 9.6 - 3.2 * e * e + (noise(b * 0.4, 8.8, k) - 0.5) * 2.2, toe = H * 0.78 * sm(foot - 8, foot - 2.2, a) * (1 - sm(foot - 1.3, foot + 0.5, a)), lump = d > 0.4 && a < foot ? (0.12 + 0.5 * noise(a * 0.55, b * 0.55, k + 4) * noise(a * 1.4, b * 1.4, k + 5)) * sm(0.4, 2.5, d) * (1 - sm(foot - 1.6, foot, a)) : 0;
      return (Math.max(lip, toe) + lump * 0.7) * side; }, stony: (a, b) => a > -6 && a < 9 ? 0.35 * noise(a * 0.7, b * 0.7, k) : 0 }; },
  bar: (r, s, k) => { const A = 15 + 6 * r(), w = 1.5 + 1.1 * r(), sway = 1.2 + r(); const mid = a => Math.sin(a * 0.17 + k) * sway; // (along the wash: down the slope)
    return { A, B: w + sway + 1.6, da: 0.6, db: 0.34, rise: (a, b) => { const d = (b - mid(a)) / w; return 0.34 * Math.max(0, 1 - d * d) ** 0.8 * (1 - sm(0.7, 1, Math.abs(a / A))) * (0.6 + 0.7 * noise(a * 0.45, b * 0.9, k)); }, stony: (a, b) => (1 - sm(0.8, 1.9, Math.abs((b - mid(a)) / w))) * (1 - sm(0.8, 1, Math.abs(a / A))) }; },
  spoil: (r, s, k) => { const L = [], n = 3 + (r() * 4 | 0), rows = n > 4 ? 2 : 1; for (let i = 0; i < n; i++) { const R = 1.7 + 1.1 * r(); L.push([(i % rows - (rows - 1) / 2) * 3.7 + (r() - 0.5) * 0.9, (Math.floor(i / rows) - (Math.ceil(n / rows) - 1) / 2) * 3.4 + (r() - 0.5) * 0.9, R, R * (0.44 + 0.1 * r()), r() * TAU]); } const bank = r() < 0.55 ? 5.6 + r() : 0, B = 9.5;
    return { A: 9.5, B, da: 0.3, db: 0.3, rise: (a, b) => { let h = 0; for (const [x, y, R, H, t] of L) { const c = Math.cos(t), q = Math.sin(t), p = (a - x) * c + (b - y) * q, u = -(a - x) * q + (b - y) * c, d = Math.hypot(p * 0.86, u) / R * (0.88 + 0.24 * noise(a * 1.3 + 4, b * 1.3, k)); if (d < 1) { const g = H * (1 - d) * (1 + 0.55 * d); h = Math.max(h, Math.min(g, H * 0.86) + (h > 0 && g > 0 ? Math.min(h, g) * 0.12 : 0)); } } // (tipped earth stands at some 35 degrees, its top slumped round)
      if (bank) { const d = (a - bank - (noise(b * 0.3, 4, k) - 0.5)) / 1.15; h = Math.max(h, 0.62 * Math.max(0, 1 - d * d) * (1 - sm(0.66, 0.95, Math.abs(b / B))) * (0.75 + 0.5 * noise(b * 0.6, a, k))); } return h * (0.9 + 0.2 * noise(a * 2.4, b * 2.4, k + 6)) + (h > 0.05 ? 0.05 * noise(a * 5, b * 5, k) : 0); }, stony: (a, b) => 0.5 * noise(a * 0.6 + 2, b * 0.6, k) }; },
};

// which of them suits a spot: c the land there { s: metres down a metre along, hollow: how far it dips below the ground 9 m to either side, b: biome, town }, h: luck 0..1
export function formFor({ s, hollow, b, town }, h) {
  const grassy = /^(grass|field|meadow|engelmann|sage|liveoak|rock)$/.test(b), brush = /^(sage|maritime|chamise|chaparral|desert|pinyon|wash|cypress|torreypine)$/.test(b); if (!grassy && !brush && b !== 'urban' && b !== 'eucalyptus') return null;
  if (s < 0.09 && town && b !== 'liveoak' && b !== 'meadow' && h < 0.4) return 'spoil';
  if (b === 'urban' || b === 'eucalyptus') return null;
  if (hollow > 0.45 && s < 0.2 && h < 0.8) return 'bar';
  if (s < 0.065) return h < 0.75 && hollow < 0.4 ? 'mounds' : null;
  if (s > 0.2 && s < 0.62) return grassy && h < 0.62 ? 'steps' : h > 0.3 && h < 0.86 && s > 0.24 && s < 0.55 && hollow < 0.8 ? 'slip' : null;
  return null;
}

export function createLandforms(o) {
  const { THREE } = o, cells = new Map(), ON = new Map(), key = (i, j) => i * 65536 + j, L = { id: 'land', cells, stats: { asked: 0, made: 0 } };
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296), seen = new Map();
  // the square's own: a few tries at a spot, the first that suits; null when none does
  L.plan = (i, j) => { L.stats.asked++; for (let t = 0; t < 4; t++) { const x = (i + 0.2 + 0.6 * hash(i, j, t * 3 + 1)) * G, z = (j + 0.2 + 0.6 * hash(i, j, t * 3 + 2)) * G, w = o.wild(x, z); if (!w || w.g < 0.25) continue;
      const y = o.land(x, z), e = 9, gx = (o.land(x + e, z) - o.land(x - e, z)) / (2 * e), gz = (o.land(x, z + e) - o.land(x, z - e)) / (2 * e), s = Math.hypot(gx, gz); let da = s > 0.02 ? [-gx / s, -gz / s] : [Math.cos(hash(i, j, 5) * TAU), Math.sin(hash(i, j, 5) * TAU)];
      const across = q => (o.land(x - da[1] * q, z + da[0] * q) + o.land(x + da[1] * q, z - da[0] * q)) / 2 - y, k = formFor({ s, hollow: across(9), b: w.b, town: o.town(x, z) }, hash(i, j, 7 + t)); if (!k) continue;
      const seed = Math.floor(hash(i, j, 9) * 1e6), F = FORMS[k](rng(seed + 1), Math.max(s, 0.05), seed % 997), at = (a, b) => [x + da[0] * a - da[1] * b, z + da[1] * a + da[0] * b]; let ok = o.free(x, z, 3); // every part of it on free, wild land
      for (let q = 0; q < 12 && ok; q++) { const c = Math.cos(q / 12 * TAU), n = Math.sin(q / 12 * TAU), r = Math.max(Math.abs(c), Math.abs(n)), p = at(F.A * c / r, F.B * n / r), m = at(F.A * 0.5 * c / r, F.B * 0.5 * n / r), v = o.wild(...p); ok = !!v && v.g > 0.1 && o.free(p[0], p[1], 4) && o.free(m[0], m[1], 4) && Math.abs(o.land(...p) - y) < 1.2 + s * 1.5 * Math.hypot(F.A, F.B); }
      if (!ok) continue; return { k, x, z, da, F, s, seed }; } return null; };
  L.fresh = you => { const out = [], ci = Math.floor(you.x / G), cj = Math.floor(you.z / G), n = Math.ceil(REACH / G); let left = 5; for (let d = 0; d <= n && left; d++) for (let i = ci - d; i <= ci + d && left; i++) for (let j = cj - d; j <= cj + d && left; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== d) continue; const k = key(i, j); if (cells.has(k) || !o.ready((i + 0.5) * G, (j + 0.5) * G)) continue; left--; const P = L.plan(i, j); cells.set(k, P); if (P) { const p = { id: `${P.k}_${i}_${j}`, x: P.x, z: P.z, r: 210, near: REACH, k, build: C => build(C, P) }; seen.set(k, p); out.push(p); } }
    if (cells.size > 400) for (const k of cells.keys()) { const i = Math.round(k / 65536); if (Math.abs(i - ci) > n + 3 && !seen.has(k)) cells.delete(k); } return out; };
  L.gone = (p, you) => Math.hypot(p.x - you.x, p.z - you.z) > REACH + 160; L.forget = p => { cells.delete(p.k); seen.delete(p.k); };
  function* build(C, P) {
    const { F, da } = P, skin = o.skin(P.x, P.z); if (!skin) return; const na = Math.ceil(F.A * 2 / F.da), nb = Math.ceil(F.B * 2 / F.db), W = nb + 1, n = (na + 1) * W, H = new Float32Array(n), Y = new Float32Array(n), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), at = (a, b) => [P.x + da[0] * a - da[1] * b, P.z + da[1] * a + da[0] * b];
    for (let i = 0; i <= na; i++) { for (let j = 0; j <= nb; j++) { const k = i * W + j, a = -F.A + i * F.da, b = -F.B + j * F.db, [x, z] = at(a, b), h = i && j && i < na && j < nb ? F.rise(a, b) : 0; H[k] = h; Y[k] = o.land(x, z) + h - 0.05 * (1 - sm(0, 0.07, h)); pos[k * 3] = x - C.x; pos[k * 3 + 1] = Y[k]; pos[k * 3 + 2] = z - C.z; const t = skin.uv(x, z); uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1]; } if (i % 3 === 2) yield; }
    for (let i = 0; i <= na; i++) { for (let j = 0; j <= nb; j++) { const k = i * W + j, i0 = Math.max(0, i - 1), i1 = Math.min(na, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nb, j + 1), ga = (Y[i1 * W + j] - Y[i0 * W + j]) / ((i1 - i0) * F.da), gb = (Y[i * W + j1] - Y[i * W + j0]) / ((j1 - j0) * F.db), x = -(da[0] * ga - da[1] * gb), z = -(da[1] * ga + da[0] * gb), l = Math.hypot(x, 1, z); nrm[k * 3] = x / l; nrm[k * 3 + 1] = 1 / l; nrm[k * 3 + 2] = z / l; } if (i % 20 === 19) yield; }
    const I = [], on = new Uint8Array(na * nb); for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if (Math.max(H[a], H[b], H[c], H[d]) < 0.012) continue; on[i * nb + j] = 1; I.push(a, b, d, a, d, c); } // (a across x b along: up)
    if (!I.length) return; { const a = I[0] * 3, b = I[1] * 3, c = I[2] * 3, ux = pos[b] - pos[a], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vz = pos[c + 2] - pos[a + 2]; if (uz * vx - ux * vz < 0) for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g); m.receiveShadow = m.castShadow = true; m.name = 'landform:' + P.k; const off = skin.put(m); C.group.add(m); L.stats.made++;
    // the height of the very triangle drawn there
    const local = (x, z) => { const dx = x - P.x, dz = z - P.z; return [dx * da[0] + dz * da[1], -dx * da[1] + dz * da[0]]; }, high = (x, z) => { const [a, b] = local(x, z), u = (a + F.A) / F.da, v = (b + F.B) / F.db, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= na || j >= nb || !on[i * nb + j]) return null; const f = u - i, t = v - j, k = i * W + j; return t > f ? Y[k] + (Y[k + 1] - Y[k]) * t + (Y[k + W + 1] - Y[k + 1]) * f : Y[k] + (Y[k + W] - Y[k]) * f + (Y[k + W + 1] - Y[k + W]) * t; };
    const R = Math.hypot(F.A, F.B), box = [P.x - R, P.z - R, P.x + R, P.z + R], me = { box, high, stony: F.stony ? (x, z) => { const [a, b] = local(x, z); return Math.abs(a) < F.A && Math.abs(b) < F.B ? F.stony(a, b) : 0; } : null }; if (C.lay) C.lay({ box, at: high }); ON.set(P, me); C.group.userData.left = () => { ON.delete(P); if (off) off(); };
  }
  L.build = build; const inside = (B, x, z) => x > B[0] && x < B[2] && z > B[1] && z < B[3];
  L.at = (x, z) => { let h = null; for (const m of ON.values()) if (inside(m.box, x, z)) { const y = m.high(x, z); if (y !== null && (h === null || y > h)) h = y; } return h; };
  L.cobbles = (x, z) => { let c = 0; for (const m of ON.values()) if (m.stony && inside(m.box, x, z)) c = Math.max(c, m.stony(x, z)); return c; };
  return L;
}
