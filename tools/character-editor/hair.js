// Hair for the character editor, grown in the page: the same walk over the skull as tools/humans/people/hair.py, one path a lock instead of one a strand, and each path becomes a card.
//   const skull = new Skull(points, normals, ears);  skull.fit(points, marks)  after the face or build changed;  grow(skull, style, drape) -> { P, N, T, UV, F }
// The style is the builder's own table (length and height in cm for front, top, crown, side, low side, nape; part, comb, wave, messy, hairline).
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const interp = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };
// chance, but the same every time: a slider must move the hair, not reshuffle it
const R = (() => { let s = 7; const a = new Float32Array(16384); for (let i = 0; i < a.length; i++) { s = s * 48271 % 2147483647; a[i] = s / 2147483647; } return (i, k) => a[(i * 37 + k * 2711) & 16383]; })();
const gauss = (i, k) => (R(i, k) + R(i, k + 1) + R(i, k + 2) + R(i, k + 3) - 2) * 1.73;
const AZ = 112, PO = 72, PMAX = 2.75, NEAR = 8;
export class Skull {
  constructor(P, H, ears) {
    this.n = P.length / 3; this.H = H; this.P = P; this.centre(ears); const dirs = new Float32Array(P.length), C = this.C;
    for (let i = 0; i < this.n; i++) { const x = P[i * 3] - C[0], y = P[i * 3 + 1] - C[1], z = P[i * 3 + 2] - C[2], l = Math.hypot(x, y, z); dirs[i * 3] = x / l; dirs[i * 3 + 1] = y / l; dirs[i * 3 + 2] = z / l; }
    const N = AZ * PO; this.ix = new Uint16Array(N * NEAR); this.w = new Float32Array(N * NEAR); this.r = new Float32Array(N); this.nn = new Float32Array(N * 3); this.ear = new Float32Array(N); this.re = new Float32Array(N); const bd = new Float32Array(NEAR), bi = new Int32Array(NEAR);
    for (let c = 0; c < N; c++) {
      const a = ((c % AZ) + 0.5) / AZ * Math.PI * 2 - Math.PI, p = Math.floor(c / AZ) / (PO - 1) * PMAX, dx = Math.sin(p) * Math.sin(a), dy = Math.cos(p), dz = Math.sin(p) * Math.cos(a); bd.fill(-9); bi.fill(0);
      for (let i = 0; i < this.n; i++) { const d = dx * dirs[i * 3] + dy * dirs[i * 3 + 1] + dz * dirs[i * 3 + 2]; if (d > bd[NEAR - 1]) { let k = NEAR - 1; while (k && bd[k - 1] < d) { bd[k] = bd[k - 1]; bi[k] = bi[k - 1]; k--; } bd[k] = d; bi[k] = i; } }
      let s = 0; for (let k = 0; k < NEAR; k++) { this.ix[c * NEAR + k] = bi[k]; s += this.w[c * NEAR + k] = 1 / (2 - 2 * bd[k] + 0.0022); } for (let k = 0; k < NEAR; k++) this.w[c * NEAR + k] /= s;
      // how far the ear is from here, and how far out it reaches (long hair lies over it)
      let e = 9, far = 0; const q = this.at(P, c, dx, dy, dz); for (let i = 0; i < ears.length; i += 3) { const x = ears[i], y = ears[i + 1], z = ears[i + 2]; e = Math.min(e, Math.hypot(x - q[0], y - q[1], z - q[2])); const ex = x - C[0], ey = y - C[1], ez = z - C[2], l = Math.hypot(ex, ey, ez), g = (ex * dx + ey * dy + ez * dz) / l; if (g > 0.985) far = Math.max(far, (l + 0.002) * (0.86 + 0.14 * smooth(0.985, 0.998, g))); } this.ear[c] = e; this.re[c] = far;
    }
    this.fit(P, ears);
  }
  centre(ears, L27y) { let z = 0, y = 0; for (let i = 0; i < ears.length; i += 3) { z += ears[i + 2]; y += ears[i + 1]; } const n = ears.length / 3; this.C = [0, L27y === undefined ? y / n + 0.012 : L27y + 0.005, z / n - 0.002]; }
  at(P, c, dx, dy, dz) { let r = 0; const C = this.C; for (let k = 0; k < NEAR; k++) { const i = this.ix[c * NEAR + k] * 3; r += this.w[c * NEAR + k] * Math.hypot(P[i] - C[0], P[i + 1] - C[1], P[i + 2] - C[2]); } return [C[0] + dx * r, C[1] + dy * r, C[2] + dz * r]; }
  /** New points for the same skull; L: the 68 marks of the face. */
  fit(P, ears, L) {
    this.P = P; if (L) { this.centre(ears, L[27 * 3 + 1]); this.brow = 0; for (let i = 17; i < 27; i++) this.brow += L[i * 3 + 1] / 10; this.top = -9; for (let i = 0; i < this.n; i++) this.top = Math.max(this.top, P[i * 3 + 1]); this.k = (this.top - L[8 * 3 + 1]) / 0.232; this.chin = L[8 * 3 + 1]; this.back = 9; this.wide = 0; for (let i = 0; i < this.n; i++) { if (P[i * 3 + 1] > L[27 * 3 + 1]) this.back = Math.min(this.back, P[i * 3 + 2]); if (P[i * 3 + 1] > this.brow && P[i * 3 + 1] < this.brow + 0.05) this.wide = Math.max(this.wide, Math.abs(P[i * 3])); } this.mid = [0, L[27 * 3 + 1] + 0.045, (L[27 * 3 + 2] + this.back) / 2]; }
    const C = this.C, rr = new Float32Array(this.n); for (let i = 0; i < this.n; i++) rr[i] = Math.hypot(P[i * 3] - C[0], P[i * 3 + 1] - C[1], P[i * 3 + 2] - C[2]);
    for (let c = 0; c < AZ * PO; c++) { let r = 0, x = 0, y = 0, z = 0; for (let k = c * NEAR; k < c * NEAR + NEAR; k++) { const i = this.ix[k], w = this.w[k]; r += w * rr[i]; x += w * this.H[i * 3]; y += w * this.H[i * 3 + 1]; z += w * this.H[i * 3 + 2]; } const l = Math.hypot(x, y, z); this.r[c] = r; this.nn[c * 3] = x / l; this.nn[c * 3 + 1] = y / l; this.nn[c * 3 + 2] = z / l; }
  }
  /** Puts p on the skull; o gets the point (0..2), its normal (3..5), the ear's distance (6). over: 1 to pass over the ears. */
  surf(px, py, pz, o, over = 0) {
    const C = this.C; let x = px - C[0], y = py - C[1], z = pz - C[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const a = (Math.atan2(x, z) + Math.PI) / (2 * Math.PI) * AZ - 0.5, p = Math.min(PO - 1.001, Math.acos(clamp(y, -1, 1)) / PMAX * (PO - 1)), a0 = Math.floor(a), p0 = Math.floor(p), fa = a - a0, fp = p - p0, A = (a0 + AZ) % AZ, B = (a0 + 1) % AZ; let r = 0, nx = 0, ny = 0, nz = 0, e = 0, re = 0;
    for (let k = 0; k < 4; k++) { const c = (p0 + (k >> 1)) * AZ + (k & 1 ? B : A), w = (k & 1 ? fa : 1 - fa) * (k >> 1 ? fp : 1 - fp); r += w * this.r[c]; re += w * Math.max(this.re[c], this.r[c]); e += w * this.ear[c]; nx += w * this.nn[c * 3]; ny += w * this.nn[c * 3 + 1]; nz += w * this.nn[c * 3 + 2]; }
    if (over) r += (re - r) * over; const m = Math.hypot(nx, ny, nz); o[0] = C[0] + x * r; o[1] = C[1] + y * r; o[2] = C[2] + z * r; o[3] = nx / m; o[4] = ny / m; o[5] = nz / m; o[6] = e; return o;
  }
  az(x, z) { return Math.atan2(Math.abs(x), z - this.C[2]) * 57.2958; }
  /** How far above the hairline a point stands (m). */
  above(x, y, z, st) { const f = st.hairline[0], t = st.hairline[1]; return y - this.brow - interp(this.az(x, z), LX, [5.1 + f, 5.2 + f + t * 0.3, 5.3 + f + t, 4.6 + f + t, 3 + f * 0.5 + t * 0.5, 1.2, -1.4, -3.9, -3.9, -3.6, -5.8, -7.6, -8]) * this.k / 100; }
  mask(x, y, z, st, ear = 1) { const e = 0.0045 * (st.soft || 1), d = this.above(x, y, z, st); return smooth(-e * 0.3, e, d) * smooth(0.0035, 0.007, ear); }
  /** The six values of a style's row over the head. */
  blend(x, y, z, v) { const a = this.az(x, z), h = clamp((y - this.C[1]) / (this.top - this.C[1]), -1.2, 1), fr = smooth(75, 25, a), bk = smooth(100, 150, a), up = smooth(0.45, 0.93, h), lo = smooth(0.38, -0.05, h), top = v[0] * fr + v[1] * (1 - fr) * (1 - bk) + v[2] * bk * (1 - fr), side = v[3] * (1 - lo) + v[4] * lo, q = smooth(0.35, -0.75, h), back = v[2] * (1 - q) + v[5] * q, low = side * (1 - bk) + back * bk, w = Math.max(up, fr * smooth(0.30, 0.62, h)); return top * w + low * (1 - w); }
}
const LX = [0, 14, 28, 40, 50, 57, 63, 68, 96, 108, 122, 140, 180];
/** Which way hair lies at a place: back and off the parting on top, back and down at the sides, down at the back. */
export function comb(x, nx, ny, nz, st, yaw, o) {
  const s = Math.sign(x), top = smooth(0.35, 0.85, ny), back = smooth(0.15, -0.75, nz) * (1 - top * 0.7), sd = clamp(1 - top - back, 0, 1), away = Math.tanh((x - st.part / 100) / 0.018) * st.comb, f = smooth(-0.1, 0.55, nz);
  let vx = top * away - back * s * 0.1, vy = top * 0.55 * f + sd * (-0.62 + 0.35 * f) - back, vz = -top - sd * 0.85 - back * 0.1, d = vx * nx + vy * ny + vz * nz; vx -= nx * d; vy -= ny * d; vz -= nz * d; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
  const bx = ny * vz - nz * vy, by = nz * vx - nx * vz, bz = nx * vy - ny * vx, c = Math.cos(yaw), q = Math.sin(yaw); o[0] = vx * c + bx * q; o[1] = vy * c + by * q; o[2] = vz * c + bz * q; return o;
}
const S = new Float32Array(7), T = new Float32Array(3);
const BIN = 0.03; /** Sorts what hair can lie on by height, so that a path only looks near itself. */
export function shelve(drape) { const D = drape.P; let y0 = 9, y1 = -9; for (let i = 1; i < D.length; i += 3) { y0 = Math.min(y0, D[i]); y1 = Math.max(y1, D[i]); } drape.y0 = y0; drape.rows = Array.from({ length: Math.floor((y1 - y0) / BIN) + 1 }, () => []); for (let i = 0; i < D.length; i += 3) drape.rows[Math.floor((D[i + 1] - y0) / BIN)].push(i); }
/** One path of k points: over the skull, lifted, and where it is long, down past it onto neck and shoulders. */
function walk(sk, st, rx, ry, rz, length, height, yaw, phase, amp, k, drape, P, N, o) {
  const long = smooth(0.13, 0.20, length), step = length / (k - 1), rise = Math.min(height, length * 0.8), lam = Math.max((st.rise || 0.24) * Math.min(length, 0.14), 0.006), wl = st.wave[1] / 100; sk.surf(rx, ry, rz, S, 0); let cx = S[0], cy = S[1], cz = S[2], nx = S[3], ny = S[4], nz = S[5], tx = 0, ty = 0, tz = 0, s = 0, free = false; const under = sk.C[1] - 0.070 * sk.k, sg = Math.sign(rx) || 1, front = sk.az(rx, rz) < 82;
  for (let i = 0; i < k; i++) {
    const u = i / (k - 1); comb(cx, nx, ny, nz, st, yaw * (0.4 + 0.6 * u), T);
    if (long) { // weight: the further along, the more it just hangs; in front it parts round the face
      if (free && Math.abs(cx) > 0.05) { tz += (front ? 0.10 : -0.10); tx -= sg * 0.05; }
      const g = free ? 1 : long * smooth(0.02, 0.11, s) * smooth(0.75, 0.1, ny); let ax = T[0], ay = T[1], az = T[2]; if (!free) { const fr = long * smooth(66, 40, sk.az(cx, cz)) * smooth(sk.brow + 0.075, sk.brow + 0.02, cy); ax += sg * 1.8 * fr; az -= 0.9 * fr; }
      ax *= 1 - g; ay = ay * (1 - g) - g; az *= 1 - g; if (!free) { const d = ax * nx + ay * ny + az * nz; ax -= nx * d; ay -= ny * d; az -= nz * d; } const l = Math.hypot(ax, ay, az) || 1; T[0] = ax / l; T[1] = ay / l; T[2] = az / l;
    }
    if (i) { tx = T[0] * 0.45 + tx * 0.55; ty = T[1] * 0.45 + ty * 0.55; tz = T[2] * 0.45 + tz * 0.55; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; } else { tx = T[0]; ty = T[1]; tz = T[2]; }
    const e = Math.exp(-s / lam), h = rise * (1 - e) * (1 - 0.22 * u * u * (1 - long)), w = amp * smooth(0, 0.035, s) * (0.35 + 0.65 * u), ph = 2 * Math.PI * s / wl + phase, sn = Math.sin(ph) * w, cs = 0.45 * Math.cos(ph * 0.97 + 1) * w, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, a = o + i * 3;
    P[a] = cx + nx * (h + cs) + bx * sn; P[a + 1] = cy + ny * (h + cs) + by * sn; P[a + 2] = cz + nz * (h + cs) + bz * sn; N[a] = nx; N[a + 1] = ny; N[a + 2] = nz; s += step;
    if (!free) {
      const dh = Math.min(0.92, rise / lam * e), f = step * Math.sqrt(clamp(1 - dh * dh, 0.12, 1)); cx += tx * f; cy += ty * f; cz += tz * f;
      if (long && cy < under) { free = true; const l = Math.hypot(nx, nz) || 1; nx = nx / l; nz = nz / l; ny = 0; } else { sk.surf(cx, cy, cz, S, long); cx = S[0]; cy = S[1]; cz = S[2]; nx = S[3]; ny = S[4]; nz = S[5]; }
    } else {
      cx += tx * step; cy += ty * step; cz += tz * step; let b = 0.0036, j = -1; const D = drape.P, r0 = Math.floor((cy - drape.y0) / BIN); for (let r = Math.max(0, r0 - 2); r <= r0 + 2 && r < drape.rows.length; r++) { const row = drape.rows[r]; for (let c = 0; c < row.length; c++) { const q = row[c], y = D[q + 1] - cy, y2 = y * y; if (y2 > b) continue; const x = D[q] - cx - nx * h, z = D[q + 2] - cz - nz * h, d = x * x + y2 + z * z; if (d < b) { b = d; j = q; } } }
      if (j >= 0) { const mx = drape.N[j], my = drape.N[j + 1], mz = drape.N[j + 2], d = (cx + nx * h - D[j]) * mx + (cy - D[j + 1]) * my + (cz + nz * h - D[j + 2]) * mz; if (d < 0.009) { cx += mx * (0.009 - d); cy += my * (0.009 - d); cz += mz * (0.009 - d); const q = tx * mx + ty * my + tz * mz; if (q < 0) { tx -= mx * q; ty -= my * q; tz -= mz * q; } if (my > 0.35) tz += (front ? 1.1 : -1.1) * my; } }
    }
  }
}
/** All of the hair as one mesh of cards. least: hair shorter than this (m) is left to the fuzz. */
export function grow(sk, st, drape, { least = 0.011, thin = 1 } = {}) {
  shelve(drape); const roots = [], max = Math.max(...st.length), m = max > 16 ? 460 : Math.round(clamp(st.locks || 430, 380, 620)), k = max > 16 ? 15 : max > 8 ? 10 : 8;
  for (let i = 0; i < sk.n && roots.length < m; i++) { const x = sk.P[i * 3], y = sk.P[i * 3 + 1], z = sk.P[i * 3 + 2]; if (y < sk.C[1] - 0.09) continue; sk.surf(x, y, z, S); const q = sk.mask(x, y, z, st, S[6]); if (q < 0.25 + 0.5 * R(i, 1) || R(i, 2) > thin) continue; if (st.parting && Math.abs(x - st.part / 100 - 0.0012 * Math.sin(z * 160)) < 0.0024 && z > sk.C[2] + 0.02 && y > sk.brow + 0.045) continue; roots.push(i); }
  const cards = roots.length * 3, P = new Float32Array(cards * k * 6), Nn = new Float32Array(cards * k * 6), Tt = new Float32Array(cards * k * 8), U = new Float32Array(cards * k * 4), F = new Uint32Array(cards * (k - 1) * 6), C = new Float32Array(k * 3), CN = new Float32Array(k * 3), amp0 = st.wave[0] / 100, rel = st.relief || 1, wide = sk.wide + (st.spill === undefined ? 0.05 : st.spill), lng = smooth(14, 22, max); let v = 0, f = 0, made = 0;
  for (const i of roots) {
    const x = sk.P[i * 3], y = sk.P[i * 3 + 1], z = sk.P[i * 3 + 2]; let ln = sk.blend(x, y, z, st.length) / 100, ht = sk.blend(x, y, z, st.height) / 100; const l0 = ln, q = Math.sign(st.part || 1), edge = sk.mask(x, y - 0.006, z, st); ln *= 0.55 + 0.45 * edge; ln *= 1 - (st.temple || 0) * (1 - lng) * smooth(0.036, 0.060, Math.abs(x)) * smooth(-0.01, 0.03, z - sk.C[2]); ln *= 1 - (st.narrow || 0) * (1 - lng) * smooth(-0.004, 0.012, x * q - Math.abs(st.part) / 100); ln = Math.max(ln, Math.min(l0, 0.03)); if (ln < least) continue;
    const parts = 3, brief = smooth(0.045, 0.02, ln), yaw0 = gauss(i, 10) * st.messy + 0.18 * Math.sin(x * 90 + z * 60), ph0 = R(i, 15) * 1.6 + x * 45 + z * 30, lay0 = clamp((R(i, 16) * 0.55 + R(i, 17) * 0.45 - 0.53) * 0.95 * rel + 0.64, 0.08, 1.08 + 0.22 * (rel - 1)), len0 = ln * (0.78 + 0.30 * R(i, 18)), a0 = amp0 * (0.6 + 0.7 * R(i, 19));
    for (let j = 0; j < parts; j++) {
      const id = i * 3 + j, lay = clamp(lay0 * [0.55, 0.85, 1.08][j] + gauss(id, 30) * 0.07, 0.05, 1.5), yaw = yaw0 + gauss(id, 34) * 0.10, dx = gauss(id, 38) * (0.0022 + 0.0028 * brief), dz = gauss(id, 42) * (0.0022 + 0.0028 * brief); let L = len0 * (0.86 + 0.2 * R(id, 46));
      for (let t = 0; t < 4; t++) { walk(sk, st, x + dx, y, z + dz, L, ht * lay, yaw, ph0 + gauss(id, 47) * 0.3, a0, k, drape, C, CN, 0); if (lng > 0.5) break; let far = 0; for (let a = 0; a < k; a++) far = Math.max(far, Math.abs(C[a * 3])); if (far <= wide || L <= 0.016) break; L = Math.max(0.016, L * 0.78); }
      let tile = Math.round(clamp((L - 0.010) / 0.105, 0, 1) * 15 + (R(id, 50) - 0.5) * 4); tile = clamp(tile, 0, 15); const flip = R(id, 51) < 0.5, half = (0.0036 + 0.0042 * R(id, 52)) * (0.82 + 0.25 * smooth(0.02, 0.08, L)) * (1 + 0.7 * lng) * (1 - 0.42 * brief), b = v; let px = 0, py = 0, pz = 0;
      for (let a = 0; a < k; a++) {
        const A = a * 3, B = Math.max(0, a - 1) * 3, D = Math.min(k - 1, a + 1) * 3; let tx = C[D] - C[B], ty = C[D + 1] - C[B + 1], tz = C[D + 2] - C[B + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let ux = C[A] - sk.mid[0], uy = C[A + 1] - sk.mid[1], uz = C[A + 2] - sk.mid[2]; if (uy < -0.06) { const g = smooth(-0.06, -0.12, uy); uy *= 1 - g; } l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
        let sx = ty * uz - tz * uy, sy = tz * ux - tx * uz, sz = tx * uy - ty * ux; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; if (a) { sx = sx * 0.5 + px * 0.5; sy = sy * 0.5 + py * 0.5; sz = sz * 0.5 + pz * 0.5; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; } px = sx; py = sy; pz = sz;
        const u = a / (k - 1), h = half * (0.72 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1))) * (1 - 0.25 * u * u), my = uy * 0.75 + 0.15, ml = Math.hypot(ux * 0.75, my, uz * 0.75);
        for (let e = 0; e < 2; e++) { const g = e ? h : -h, w = v * 3, t4 = v * 4, uu = (e === 0) === flip ? 0.988 : 0.012; P[w] = C[A] + sx * g; P[w + 1] = C[A + 1] + sy * g; P[w + 2] = C[A + 2] + sz * g; Nn[w] = ux * 0.75 / ml; Nn[w + 1] = my / ml; Nn[w + 2] = uz * 0.75 / ml; Tt[t4] = tx; Tt[t4 + 1] = ty; Tt[t4 + 2] = tz; Tt[t4 + 3] = R(id, 53); U[v * 2] = (tile % 8 + uu) / 8; U[v * 2 + 1] = (Math.floor(tile / 8) + 0.012 + u * 0.976) / 4; v++; }
        if (a) { const c = b + (a - 1) * 2; F[f++] = c; F[f++] = c + 1; F[f++] = c + 3; F[f++] = c; F[f++] = c + 3; F[f++] = c + 2; }
      }
      made++;
    }
  }
  return { P: P.subarray(0, v * 3), N: Nn.subarray(0, v * 3), T: Tt.subarray(0, v * 4), UV: U.subarray(0, v * 2), F: F.subarray(0, f), cards: made, long: lng };
}
/** A beard longer than fuzz: short cards from the points where one grows. */
export function beard(P, N, m, length, density, wave) {
  const k = 4, n = Math.min(P.length / 3, Math.round(1500 * clamp(density, 0.2, 1))), A = { P: new Float32Array(n * k * 6), N: new Float32Array(n * k * 6), T: new Float32Array(n * k * 8), UV: new Float32Array(n * k * 4), F: new Uint32Array(n * (k - 1) * 6) }; let v = 0, f = 0; const L0 = length / 100;
  for (let i = 0; i < n; i++) {
    if (R(i, 70) > m[i] * 1.6 * Math.max(1, density)) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let dx = Math.sign(x) * 0.15 + gauss(i, 71) * 0.2, dy = -1, dz = 0.1 + gauss(i, 75) * 0.2, d = dx * nx + dy * ny + dz * nz; dx -= nx * d; dy -= ny * d; dz -= nz * d; let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let rx = nx * 0.5 + dx * 0.8 + gauss(i, 79) * 0.15, ry = ny * 0.5 + dy * 0.8, rz = nz * 0.5 + dz * 0.8 + gauss(i, 83) * 0.15; l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
    const L = L0 * (0.6 + 0.45 * R(i, 87)) * (0.6 + 0.4 * m[i]), half = 0.0026 + 0.0024 * R(i, 88), tile = Math.floor(R(i, 89) * 7), b = v; let sx = ry * nz - rz * ny, sy = rz * nx - rx * nz, sz = rx * ny - ry * nx; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    for (let a = 0; a < k; a++) { const u = a / (k - 1), w = Math.sin(u * L * 180 + i) * wave * 0.0015 * u, qx = x + (rx * u + (dx * 0.5) * u * u) * L + sx * w - nx * 0.0006, qy = y + (ry * u + (dy * 0.5) * u * u) * L + sy * w - ny * 0.0006, qz = z + (rz * u + (dz * 0.5) * u * u) * L + sz * w - nz * 0.0006, tx = rx + dx * u, ty = ry + dy * u, tz = rz + dz * u, tl = Math.hypot(tx, ty, tz), h = half * (1 - 0.35 * u); for (let e = 0; e < 2; e++) { const g = e ? h : -h; A.P[v * 3] = qx + sx * g; A.P[v * 3 + 1] = qy + sy * g; A.P[v * 3 + 2] = qz + sz * g; A.N[v * 3] = nx; A.N[v * 3 + 1] = ny; A.N[v * 3 + 2] = nz; A.T[v * 4] = tx / tl; A.T[v * 4 + 1] = ty / tl; A.T[v * 4 + 2] = tz / tl; A.T[v * 4 + 3] = R(i, 90); A.UV[v * 2] = (tile + (e ? 0.988 : 0.012)) / 8; A.UV[v * 2 + 1] = (0.012 + u * 0.976) / 4; v++; } if (a) { const c = b + (a - 1) * 2; A.F[f++] = c; A.F[f++] = c + 1; A.F[f++] = c + 3; A.F[f++] = c; A.F[f++] = c + 3; A.F[f++] = c + 2; } }
  }
  return { P: A.P.subarray(0, v * 3), N: A.N.subarray(0, v * 3), T: A.T.subarray(0, v * 4), UV: A.UV.subarray(0, v * 2), F: A.F.subarray(0, f) };
}
/** Colour of hair in bulk (linear): from blond at melanin .2 to black at 1, along pigment's own scale (cards.py). */
export function tone(mel, red) { const t = clamp((mel - 0.2) / 0.8, 0, 1), a = [0.36, 0.23, 0.115], b = [0.014, 0.010, 0.0085], q = [1 + 0.45 * red, 1, 1 - 0.25 * red]; return a.map((v, i) => Math.exp(Math.log(v) * (1 - t) + Math.log(b[i]) * t) * q[i]); }
export { smooth, clamp };
