// The film before the game (fifteen seconds, no words), in beats of its track: 138 a minute, 34 beats, 14.78 s. Everything that happens happens on one of these numbers; the pictures (chase.js, range.js, sign.js) and the sound (sound.py) both read them here.
//   0-4   the menu's picture; into the car; the picture becomes the game's own street (it's the same road)        riser
//   4-8   behind it: away on the drop, on the wrong side, round what comes and what's slow; money out of the windows
//   8-12  before it, low: two deputies behind, the traffic parting
//   12-16 they are gone round the bend; the camera stays, a bill comes down, a cowboy takes it out of the air and walks; close on his back
//   16-20 through the range's door behind him; he comes round to the lane, the gun goes round his finger
//   20-24 three rounds on 21 21.5 22; what they hit; smoke off the barrel, a finger to his hat
//   24-28 a man in a dark suit: glasses, the car's lights, in, the door
//   28-31 away, past the camera
//   31-34 the sign where Poway begins, and into it
export const BPM = 138, BEATS = 34, at = k => k * 60 / BPM, beatAt = t => t * BPM / 60, SHOTS = [21, 21.5, 22];
export const SCENES = { art: [0, 4], chase: [4, 16], range: [16, 24], sign: [24, 34] };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hermite = (K, k) => { if (k <= K[0][0]) return [K[0][1], 0]; const n = K.length - 1; if (k >= K[n][0]) return [K[n][1], 0]; let i = 0; while (K[i + 1][0] <= k) i++; const m = j => j <= 0 || j >= n || (K[j + 1][1] - K[j][1]) * (K[j][1] - K[j - 1][1]) <= 0 ? 0 : ((K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]) + (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0])) / 2, h = K[i + 1][0] - K[i][0], t = (k - K[i][0]) / h, a = K[i][1], b = K[i + 1][1], p = m(i) * h, q = m(i + 1) * h, t2 = t * t, t3 = t2 * t; return [(2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * p + (3 * t2 - 2 * t3) * b + (t3 - t2) * q, ((6 * t2 - 6 * t) * a + (3 * t2 - 4 * t + 1) * p + (6 * t - 6 * t2) * b + (3 * t2 - 2 * t) * q) / h]; };
export { hermite };
// ---- who drives where. speed: [[beat, m/s], ...]; off: [[beat, metres right of the road's middle], ...]; s0: metres down the road at beat 0; back: comes the other way; meet: the beat the first car is beside it (s0 follows from that)
export const RUN = {
  hero: { car: 'american-muscle-car', tint: 0x0b0b0d, L: 4.9, W: 2.0, s0: 37.6, speed: [[0, 0], [2.9, 0], [3.5, 6], [4.2, 13], [5.2, 21], [6.4, 26], [8, 29], [12, 33], [17, 36]], off: [[0, -2.6], [3.1, -2.6], [5.6, 0.7], [7.6, -1.25], [9.6, 1.05], [11.5, -1.2], [13.6, 1.5], [17, 2]] },
  cop1: { car: 'dodge-charger-srt-police', L: 5.1, W: 1.95, s0: 6, cop: 1, follow: 1, speed: [[0, 9], [3, 15], [5, 23], [6.5, 27], [8, 29.5], [12, 33], [17, 36]], drift: 0.12, wide: [[7.9, 0], [8.9, 1.15], [9.9, 0.9], [11, 0]] },
  cop2: { car: 'chevrolet-impala-highway-patrol', L: 5.1, W: 2.0, s0: -8, cop: 1, follow: 1, speed: [[0, 11], [3, 17], [5, 23], [6.5, 27], [8, 30], [12, 33], [17, 36]], drift: -0.12, wide: [[7.9, 0], [8.9, -1.2], [9.9, -1.2], [11, 0]] },
  white: { car: '2018-bmw-m5', tint: 0xd8d6cf, L: 4.97, W: 1.9, meet: 5.55, back: 1, speed: [[0, 10], [4, 11], [5, 8], [6.2, 2], [7, 0], [17, 0]], off: [[0, -2.3], [3.9, -2.3], [5.5, -4.0], [6.6, -4.5], [17, -4.5]] },
  slow1: { car: 'chrysler-town-country', tint: 0x5f7487, L: 5.09, W: 1.95, meet: 7.6, speed: [[0, 12.5], [7, 12.5], [9, 9], [17, 10]], off: [[0, 2.2], [7.2, 2.1], [9.4, 3.9], [12, 3.7], [17, 3]] },
  pick: { car: 'free-2010-chevrolet-silverado', tint: 0x7d1f1c, L: 5.84, W: 2.1, meet: 9.6, back: 1, speed: [[0, 13], [8.6, 13], [10, 6], [12, 3], [17, 6]], off: [[0, -2.3], [8.2, -2.3], [10, -4.0], [12, -4.2], [17, -3.8]] },
  slow2: { car: '2025-honda-cr-v', tint: 0xb9bcc0, L: 4.69, W: 1.9, meet: 11.5, speed: [[0, 12.5], [11, 12.5], [13, 9], [17, 9]], off: [[0, 2.2], [11, 2.0], [13.2, 3.8], [17, 3.8]] },
  far: { car: '2017-honda-civic-si', tint: 0x2c4a36, L: 4.52, W: 1.85, meet: 13.7, back: 1, speed: [[0, 12], [12.8, 12], [14.5, 5], [17, 4]], off: [[0, -2.3], [12.4, -2.3], [14.2, -4.0], [17, -4.1]] },
};
// metres driven, from the speeds: made once at 240 a second
const DT = 1 / 240, N = Math.ceil(at(17) / DT) + 2;
for (const n in RUN) { const R = RUN[n]; R.S = new Float64Array(N); let s = 0; for (let i = 0; i < N; i++) { R.S[i] = s; const [v] = hermite(R.speed, beatAt(i * DT)); s += Math.max(0, v) * DT; } R.go = t => { const f = clamp(t / DT, 0, N - 2), i = Math.floor(f); return R.S[i] + (R.S[i + 1] - R.S[i]) * (f - i); }; }
for (const n in RUN) { const R = RUN[n], h = RUN.hero; if (R.meet) R.s0 = h.s0 + h.go(at(R.meet)) + (R.back ? 1 : -1) * R.go(at(R.meet)); }
const crossed = (R, s) => { let a = 0, b = N * DT; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (R.s0 + R.go(m) < s) a = m; else b = m; } return a; }; // when a car was at s
// where a car is at t seconds: { s, off, v, lat (its slide sideways, m/s), acc, side (how hard it turns, m/s2) }
export function where(n, t) { const R = RUN[n], g = R.go(t), s = R.back ? R.s0 - g : R.s0 + g, v = (R.go(t + 0.02) - R.go(t - 0.02)) / 0.04, off1 = u => { const q = R.follow ? (() => { const h = RUN.hero, S = R.s0 + R.go(u), k = S < h.s0 + 0.3 ? -2.6 + 4.4 * (q => q * q * (3 - 2 * q))(Math.max(0, Math.min(1, (h.s0 - S) / 40))) : hermite(h.off, beatAt(crossed(h, S)))[0]; return k + R.drift * Math.sin(u * 2.1 + R.s0) + (R.wide ? hermite(R.wide, beatAt(u))[0] : 0); })() : hermite(R.off, beatAt(u))[0]; return q; };
  const o = off1(t), h = 0.05, a = off1(t - h), b = off1(t + h); return { s, off: o, v, lat: (b - a) / (2 * h), side: (b - 2 * o + a) / (h * h), acc: (R.go(t + 0.1) - 2 * g + R.go(Math.max(0, t - 0.1))) / 0.01, go: g }; }
// how near any two of them come, corner to side, over the scene: nothing may touch
export function gaps(t0 = at(3), t1 = at(16)) { const L = Object.keys(RUN), box = (n, t) => { const R = RUN[n], w = where(n, t), y = Math.atan2(w.lat, Math.max(4, w.v)) * (R.back ? -1 : 1), c = Math.cos(y), s = Math.sin(y), a = R.L / 2, b = R.W / 2; return { c: [w.s, w.off], u: [c, s], n: [-s, c], a, b }; }, sat = (A, B) => { let m = -1e9; for (const x of [A.u, A.n, B.u, B.n]) { const d = Math.abs((A.c[0] - B.c[0]) * x[0] + (A.c[1] - B.c[1]) * x[1]), r = q => q.a * Math.abs(q.u[0] * x[0] + q.u[1] * x[1]) + q.b * Math.abs(q.n[0] * x[0] + q.n[1] * x[1]); m = Math.max(m, d - r(A) - r(B)); } return m; }, out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { let m = 1e9, k = 0; for (let t = t0; t < t1; t += 1 / 60) { const d = sat(box(L[i], t), box(L[j], t)); if (d < m) { m = d; k = beatAt(t); } } if (m < 3) out.push([L[i], L[j], +m.toFixed(2), +k.toFixed(2)]); } return out.sort((a, b) => a[2] - b[2]); }
