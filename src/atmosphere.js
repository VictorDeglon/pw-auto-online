// The colour of a clear sky from the air itself: sunlight scattered by the molecules (Rayleigh: blue most, red least, which is why
// the sky is blue and the low sun red), by the haze (Mie) and thinned by the ozone (which keeps the zenith blue after sunset), once
// along each view ray and then again and again (Hillaire 2020, "A Scalable and Production Ready Sky and Atmosphere Rendering
// Technique", the multiple scattering as one closed sum). The earth's round shadow is in it, so dusk's pink belt over the blue-grey
// shadow rising in the east comes by itself. Worked out on the processor for a small table over the sky, a few rows a frame, and only
// when the sun has moved or the haze changed; src/sky.js looks its colours up. No three.js in here: it runs in Node too.
// A clear sky is ten times as bright at the horizon as overhead; a photo shows about twice (STYLE.md), so the brightness is squeezed.
//   const A = createAtmosphere()      A.step(sy, haze, n) -> true when the table is new (sy: the sine of the sun's height; n: how much this frame)
//   A.now(sy, haze): the whole of it at once (about 0.1 s)
//   A.table: Float32Array W * H * 4 (rgb, mean light 1 over the sky), u = sqrt(angle from the sun's side / pi), v = sqrt(height / 90 deg)
//   A.sun(sy, out): the sun's own colour through the air, brightest channel 1     A.zenith, A.horizon: [r, g, b] of the finished table
const RG = 6360, RT = 6460, BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 3.996e-3, BMX = 4.44e-3, BO = [0.65e-3, 1.881e-3, 0.085e-3]; // per km at sea level
const TW = 96, TH = 24, STEPS = 22;
export const AIR_SIZE = { W: 64, H: 40 };
export function createAtmosphere({ W, H } = AIR_SIZE) {
  const T = new Float32Array(TW * TH * 3), PSI = new Float32Array(16 * 6 * 3), table = new Float32Array(W * H * 4), work = new Float32Array(W * H * 4); let haze = -1, made = NaN, job = null; // haze: what the tables are for; made: the sun's height the table is for
  const out = { table, W, H, zenith: [0.1, 0.3, 1], horizon: [0.6, 0.8, 1], sun, step, now };
  const mie = h => haze * Math.exp(-h / 1.2), ray = h => Math.exp(-h / 8), ozo = h => Math.max(0, 1 - Math.abs(h - 25) / 15);
  const far = (r, mu) => { const b = r * mu; return -b + Math.sqrt(Math.max(0, b * b + RT * RT - r * r)); }, ground = (r, mu) => mu < 0 && r * r * (mu * mu - 1) + RG * RG > 0; // to the top of the air; does the ray meet the earth
  // what's left of the light on its way in from outside, by height and the sine of the angle (denser near level, where it changes fast)
  const muOf = i => { const t = i / (TW - 1) * 2 - 1; return Math.sign(t) * t * t; };
  function* air() {
    for (let j = 0; j < TH; j++) { const h = 100 * (j / (TH - 1)) ** 2, r = RG + h; for (let i = 0; i < TW; i++) { const mu = muOf(i), o = (j * TW + i) * 3; if (ground(r, mu)) { T[o] = T[o + 1] = T[o + 2] = 0; continue; }
      const L = far(r, mu), n = 40; let a = 0, m = 0, z = 0; for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2, t1 = ((k + 1) / n) ** 2, t = L * (t0 + t1) / 2, d = L * (t1 - t0), hh = Math.sqrt(r * r + t * t + 2 * r * t * mu) - RG; a += ray(hh) * d; m += mie(hh) * d; z += ozo(hh) * d; }
      for (let c = 0; c < 3; c++) T[o + c] = Math.exp(-(BR[c] * a + BMX * m + BO[c] * z)); } yield; }
  }
  function thru(h, mu, o) { const u = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 1) / 2 * (TW - 1), v = Math.sqrt(Math.max(0, h) / 100) * (TH - 1), i = Math.min(TW - 2, u | 0), j = Math.min(TH - 2, v | 0), a = u - i, b = v - j, k = (j * TW + i) * 3, p = k + TW * 3;
    for (let c = 0; c < 3; c++) o[c] = (T[k + c] * (1 - a) + T[k + 3 + c] * a) * (1 - b) + (T[p + c] * (1 - a) + T[p + 3 + c] * a) * b; return o; }
  // one ray: light gathered into L, and (f) how much of an even white glow it would scatter on, for the sum of all the later bounces
  const tl = [0, 0, 0], ps = [0, 0, 0];
  function march(h0, dy, cs, sy, n, iso, L, f) {
    const r0 = RG + h0, hit = ground(r0, dy), b = r0 * dy, D = hit ? -b - Math.sqrt(Math.max(0, b * b - r0 * r0 + RG * RG)) : far(r0, dy), pr = iso ? 0.0795775 : 0.0596831 * (1 + cs * cs), g = 0.72, pm = iso ? 0.0795775 : 0.0795775 * (1 - g * g) / (1 + g * g - 2 * g * cs) ** 1.5; let q0 = 1, q1 = 1, q2 = 1;
    for (let k = 0; k < n; k++) { const t0 = (k / n) ** 2, t1 = ((k + 1) / n) ** 2, t = D * (t0 + t1) / 2, d = D * (t1 - t0), r = Math.sqrt(r0 * r0 + t * t + 2 * r0 * t * dy), h = Math.max(0, r - RG), a = ray(h), m = mie(h), z = ozo(h), up = (r0 * sy + t * cs) / r; // up: the sun's height seen from there
      thru(h, up, tl); if (!iso) psi(h, up, ps);
      for (let c = 0; c < 3; c++) { const s = BR[c] * a + BM * m, e = BR[c] * a + BMX * m + BO[c] * z, x = Math.exp(-e * d), q = c === 0 ? q0 : c === 1 ? q1 : q2, w = q * (1 - x) / Math.max(e, 1e-9); L[c] += w * (tl[c] * (BR[c] * a * pr + BM * m * pm) + (iso ? 0 : ps[c] * s)); if (f) f[c] += w * s; if (c === 0) q0 *= x; else if (c === 1) q1 *= x; else q2 *= x; } }
    if (hit) { thru(0, sy, tl); const k = 0.28 / Math.PI * Math.max(0, sy); L[0] += q0 * tl[0] * k * 1.1; L[1] += q1 * tl[1] * k; L[2] += q2 * tl[2] * k * 0.8; } // sunlit ground
  }
  function* bounces() { const HS = [0, 1.5, 5, 12, 30, 80]; for (let j = 0; j < 6; j++) for (let i = 0; i < 16; i++) { const t = i / 15 * 2 - 1, sy = Math.sign(t) * t * t, sh = Math.sqrt(1 - sy * sy), L = [0, 0, 0], f = [0, 0, 0], n = 6; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const y = (a + 0.5) / n * 2 - 1, az = (b + 0.5) / n * Math.PI, x = Math.sqrt(1 - y * y) * Math.cos(az); march(HS[j], y, y * sy + x * sh, sy, 14, true, L, f); }
    for (let c = 0; c < 3; c++) PSI[(j * 16 + i) * 3 + c] = L[c] / (n * n) / (1 - Math.min(0.95, f[c] / (n * n))); if (i & 1) yield; } }
  function psi(h, mu, o) { const HS = [0, 1.5, 5, 12, 30, 80]; let j = 0; while (j < 4 && HS[j + 1] < h) j++; const b = Math.min(1, (h - HS[j]) / (HS[j + 1] - HS[j])), u = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 1) / 2 * 15, i = Math.min(14, u | 0), a = u - i, k = (j * 16 + i) * 3; for (let c = 0; c < 3; c++) o[c] = (PSI[k + c] * (1 - a) + PSI[k + 3 + c] * a) * (1 - b) + (PSI[k + 48 + c] * (1 - a) + PSI[k + 51 + c] * a) * b; return o; }
  function sun(sy, o) { if (haze < 0) now(sy); thru(0.2, Math.max(sy, 0.002), o); const m = Math.max(o[0], o[1], o[2], 1e-6); o[0] /= m; o[1] /= m; o[2] /= m; return o; }
  const POW = 1.15, FLAT = 0.5; // the ratio of each channel to the light as a whole is raised to POW (film deepens colour a little), the light itself to FLAT
  const lum = (a, k) => a[k] * 0.2126 + a[k + 1] * 0.7152 + a[k + 2] * 0.0722;
  function* make(sy, hz) {
    if (hz !== haze) { haze = hz; yield* air(); yield* bounces(); }
    const sh = Math.sqrt(Math.max(0, 1 - sy * sy)), L = [0, 0, 0]; let s = 0, n = 0;
    for (let y = 0; y < H; y++) {
      const el = (y / (H - 1)) ** 2 * Math.PI / 2, dy = Math.sin(el) + 1e-4, dh = Math.cos(el);
      for (let x = 0; x < W; x++) {
        const az = (x / (W - 1)) ** 2 * Math.PI, k = (y * W + x) * 4; L[0] = L[1] = L[2] = 0; march(0.2, dy, dy * sy + dh * sh * Math.cos(az), sy, STEPS, false, L, null);
        const l = lum(L, 0) + 1e-9; for (let c = 0; c < 3; c++) work[k + c] = (L[c] / l) ** POW;
        const m = l ** FLAT, g = m / lum(work, k), w = dh * (y + 0.5) * (x + 0.5); for (let c = 0; c < 3; c++) work[k + c] *= g; s += m * w; n += w; // w: how much of the sky this cell covers
      }
      yield;
    }
    s = n / s; for (let k = 0; k < table.length; k += 4) { for (let c = 0; c < 3; c++) table[k + c] = work[k + c] * s; table[k + 3] = 1; }
    const z = out.zenith, o = out.horizon, a = (H - 1) * W, b = 10 * W; z.fill(0); o.fill(0); for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { z[c] += table[(a + x) * 4 + c] / W; o[c] += table[(b + x) * 4 + c] * (x + 0.5) * 2 / (W * W); } // (the horizon: six degrees up, where the hills end)
    made = sy;
  }
  function step(sy, hz = 1, n = 2) {
    if (!job) { if (Math.abs(sy - made) < (Math.abs(sy) < 0.15 ? 0.0025 : 0.008) && Math.abs(hz - haze) < 0.12) return false; job = make(sy, Math.abs(hz - haze) < 0.12 ? haze : hz); }
    while (n-- > 0) if (job.next().done) { job = null; return true; }
    return false;
  }
  function now(sy, hz = 1) { for (const _ of make(sy, hz)); job = null; return out; }
  return out;
}
