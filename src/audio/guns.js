// Gunshots, built the way they happen and then played like recordings. Each one is rendered once into a buffer:
//  - the blast: a Friedlander pulse (the pressure jumps, falls through zero and comes back), short for a small round
//    and long for a big one, driving turbulent gas whose high end dies in milliseconds and whose low end hangs on
//  - the bullet's own crack, for rounds faster than sound
//  - the action: the slide or bolt going back and home, struck steel (inharmonic modes), a pump or a bolt worked after
//  - the place: the bounce off the ground, a few slaps off buildings, and a rolling, darkening tail
//  - pushed hard into a soft clip, as a microphone hears one
// Nothing in it is a tone that slides, which is what made the old ones sound like lasers.
//   const B = createGunBank(AC)   B.shot(id, quiet)  B.clip(name)  -> AudioBuffer (each call another take)
//   renderShot(id, quiet, SR, seed) / renderClip(name, SR, seed)   the samples themselves (tools/audio/guns.mjs)
const GUN = { // pop: the pulse's length (ms); body: mix of high, mid and low gas, and how long each lasts (ms); crack: supersonic; act: the action's weight
  pistol: { pop: 0.9, hi: [0.9, 9], mid: [1, 38], lo: [0.7, 95], air: 0.34, tail: 0.75, crack: 0, act: 0.2, at: [0.028, 0.062], drive: 3.4 },
  smg: { pop: 0.75, hi: [0.95, 7], mid: [0.9, 28], lo: [0.5, 70], air: 0.24, tail: 0.5, crack: 0, act: 0.24, at: [0.022, 0.05], drive: 3 },
  shotgun: { pop: 2.4, hi: [0.8, 14], mid: [1.1, 70], lo: [1.25, 190], air: 0.5, tail: 1.15, crack: 0, act: 0, at: [], drive: 4.6, work: [0.34, 0.5] },
  rifle: { pop: 1.15, hi: [1.15, 11], mid: [1, 50], lo: [0.85, 125], air: 0.46, tail: 1.05, crack: 0.8, act: 0.2, at: [0.03, 0.068], drive: 4.4 },
  sniper: { pop: 2, hi: [1.15, 16], mid: [1.1, 80], lo: [1.3, 230], air: 0.7, tail: 1.7, crack: 1, act: 0, at: [], drive: 5.4, work: [0.42, 0.62] },
  minigun: { pop: 0.8, hi: [0.9, 6], mid: [0.9, 24], lo: [0.7, 60], air: 0.16, tail: 0.35, crack: 0.35, act: 0.1, at: [0.012], drive: 3 },
  npc: { pop: 0.95, hi: [0.85, 9], mid: [1, 40], lo: [0.7, 100], air: 0.4, tail: 0.85, crack: 0, act: 0.12, at: [0.03, 0.064], drive: 3.4 },
};
const STEEL = [[1, 1], [1.71, 0.7], [2.43, 0.5], [3.17, 0.42], [4.6, 0.3], [6.1, 0.18]]; // a struck part's modes over its lowest: frequency, loudness
function rng(seed) { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
class LP { constructor(f, SR) { this.a = 1 - Math.exp(-2 * Math.PI * f / SR); this.y = 0; } go(x) { return this.y += (x - this.y) * this.a; } }
function strike(out, SR, t, f, dur, gain, R) { // steel hitting steel: modes, and a grain of noise where they touch
  const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round(dur * 5 * SR)); if (n <= 0) return;
  for (const [m, g] of STEEL) { const w = 2 * Math.PI * f * m * (0.985 + R() * 0.03) / SR, k = 1 / (dur / Math.sqrt(m) * SR), ph = R() * 6; if (w > 2.8) continue; for (let i = 0; i < n; i++) out[i0 + i] += Math.sin(ph + w * i) * Math.exp(-i * k) * g * gain * 0.32 * Math.min(1, i / 12); }
  const lp = new LP(f * 3.2, SR), nk = 1 / (0.0028 * SR); for (let i = 0; i < n && i < SR * 0.02; i++) out[i0 + i] += (lp.go(R() * 2 - 1)) * Math.exp(-i * nk) * gain * 1.5;
}
function rub(out, SR, t, dur, f, gain, R) { // something sliding: a breath of band-passed noise that swells and stops
  const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round(dur * SR)), hi = new LP(f * 1.8, SR), lo = new LP(f * 0.6, SR); for (let i = 0; i < n; i++) { const x = hi.go(R() * 2 - 1), k = i / n; out[i0 + i] += (x - lo.go(x)) * gain * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(k * 90)); }
}
function thud(out, SR, t, dur, f, gain, R) { const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round(dur * 4 * SR)), a = new LP(f, SR), b = new LP(f, SR); for (let i = 0; i < n; i++) out[i0 + i] += b.go(a.go(R() * 2 - 1)) * Math.exp(-i / (dur * SR)) * gain * 4 * Math.min(1, i / 20); }

export function renderShot(id, quiet, SR, seed = 1) {
  const G = GUN[id] || GUN.pistol, R = rng(seed + id.length * 977), len = quiet ? 0.7 : 0.35 + G.tail, N = Math.round(len * SR), dry = new Float32Array(N);
  const vary = (x, k = 0.08) => x * (1 - k + R() * 2 * k), pop = vary(G.pop) / 1000 * SR, hp = new LP(quiet ? 900 : 5200, SR), m1 = new LP(quiet ? 700 : 1900, SR), m2 = new LP(320, SR), l1 = new LP(210, SR), l2 = new LP(150, SR);
  const [hg, ht] = G.hi, [mg, mt] = G.mid, [lg, lt] = G.lo, kh = 1 / (vary(ht) / 1000 * SR), km = 1 / (vary(mt) / 1000 * SR), kl = 1 / (vary(lt) / 1000 * SR), q = quiet ? 0.16 : 1;
  for (let i = 0; i < N; i++) {
    const x = R() * 2 - 1, u = i / pop; let y = 0;
    if (u < 9) y += (1 - u) * Math.exp(-1.1 * u) * (quiet ? 0.18 : 1.5) * Math.min(1, i / 2); // the pressure pulse
    const h = x - hp.go(x), mm = m1.go(x), mid = mm - m2.go(mm), low = l2.go(l1.go(x));
    y += h * hg * q * q * Math.exp(-i * kh) * 0.9 + mid * mg * (quiet ? 0.5 : 1) * Math.exp(-i * km) * 2.1 + low * lg * (quiet ? 0.4 : 1) * Math.exp(-i * kl) * 9 * Math.min(1, i / (0.002 * SR));
    dry[i] += y;
  }
  if (G.crack && !quiet) { const i0 = Math.round(0.0035 * SR), w = Math.round(0.0004 * SR); for (let i = 0; i < w && i0 + i < N; i++) dry[i0 + i] += (1 - 2 * i / w) * 1.4 * G.crack; for (let i = 0; i < 0.012 * SR && i0 + i < N; i++) dry[i0 + i] += (R() * 2 - 1) * 0.5 * G.crack * Math.exp(-i / (0.003 * SR)); } // the bullet, breaking the sound barrier
  const drive = quiet ? 1.6 : G.drive; for (let i = 0; i < N; i++) dry[i] = Math.tanh(dry[i] * drive * 0.55) * 0.92;
  // the place: ground bounce, slaps, tail
  const out = new Float32Array(N); out.set(dry); const wet = quiet ? 0.12 : G.air;
  const slap = (t, g, f) => { const d = Math.round(t * SR), lp = new LP(f, SR); for (let i = 0; i + d < N && i < SR * 0.12; i++) out[i + d] += lp.go(dry[i]) * g; };
  slap(vary(0.0052), 0.42 * (quiet ? 0.4 : 1), 5200); slap(vary(0.041, 0.3), wet * 0.62, 2600); slap(vary(0.083, 0.3), wet * 0.45, 1900); slap(vary(0.137, 0.3), wet * 0.34, 1500); slap(vary(0.21, 0.25), wet * 0.24, 1100);
  { let c = 3200, y = 0, y2 = 0; const tau = G.tail * 0.24 * SR; for (let i = Math.round(0.012 * SR); i < N; i++) { const k = i / N; if (i % 64 === 0) c = 380 + 3000 * Math.exp(-k * 6); const a = 1 - Math.exp(-2 * Math.PI * c / SR); y += ((R() * 2 - 1) - y) * a; y2 += (y - y2) * a; out[i] += y2 * wet * 0.85 * Math.exp(-i / tau) * Math.min(1, i / (0.05 * SR)) * (1 - k); } }
  // the action
  for (const t of G.at) strike(out, SR, vary(t, 0.06), 1350 + R() * 420, 0.014, G.act * (quiet ? 1.7 : 1), R);
  if (id === 'shotgun') { rub(out, SR, vary(G.work[0]), 0.07, 1500, 0.22, R); strike(out, SR, G.work[0] + 0.065, 820, 0.02, 0.3, R); rub(out, SR, G.work[1], 0.06, 1700, 0.2, R); strike(out, SR, G.work[1] + 0.055, 980, 0.022, 0.36, R); }
  if (id === 'sniper') { strike(out, SR, G.work[0], 1500, 0.012, 0.2, R); rub(out, SR, G.work[0] + 0.03, 0.08, 2100, 0.16, R); strike(out, SR, G.work[0] + 0.11, 1150, 0.018, 0.26, R); rub(out, SR, G.work[1], 0.07, 2300, 0.15, R); strike(out, SR, G.work[1] + 0.075, 1250, 0.02, 0.3, R); }
  let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(out[i])); const g = (quiet ? 0.34 : 0.97) / pk; for (let i = 0; i < N; i++) out[i] *= g * Math.min(1, (N - i) / (0.02 * SR)); return out;
}
// the small sounds of handling one, and of where the bullets go
const CLIPS = {
  scrub: [0.3, (o, S, R) => { rub(o, S, 0.004, 0.13, 3400, 0.3, R); rub(o, S, 0.14, 0.12, 2900, 0.24, R); }], // a stiff brush, there and back
  dry: [0.12, (o, S, R) => { strike(o, S, 0.002, 2100, 0.006, 0.5, R); strike(o, S, 0.012, 1500, 0.006, 0.25, R); }],
  magout: [0.4, (o, S, R) => { strike(o, S, 0.004, 1700, 0.008, 0.4, R); rub(o, S, 0.03, 0.12, 1300, 0.34, R); thud(o, S, 0.15, 0.02, 420, 0.3, R); }],
  magin: [0.4, (o, S, R) => { rub(o, S, 0.0, 0.09, 1500, 0.3, R); strike(o, S, 0.092, 900, 0.012, 0.6, R); thud(o, S, 0.09, 0.022, 380, 0.6, R); }],
  rack: [0.45, (o, S, R) => { rub(o, S, 0.0, 0.07, 2200, 0.32, R); strike(o, S, 0.068, 1300, 0.014, 0.42, R); rub(o, S, 0.12, 0.05, 2600, 0.24, R); strike(o, S, 0.165, 1050, 0.02, 0.7, R); thud(o, S, 0.165, 0.018, 500, 0.4, R); }],
  shell: [0.3, (o, S, R) => { rub(o, S, 0.0, 0.07, 1100, 0.34, R); strike(o, S, 0.075, 1250, 0.009, 0.42, R); thud(o, S, 0.07, 0.014, 600, 0.3, R); }],
  draw: [0.35, (o, S, R) => { rub(o, S, 0.0, 0.16, 800, 0.26, R); strike(o, S, 0.13, 1500, 0.009, 0.22, R); }],
  tube: [0.6, (o, S, R) => { rub(o, S, 0.0, 0.2, 700, 0.36, R); strike(o, S, 0.21, 620, 0.03, 0.6, R); thud(o, S, 0.2, 0.03, 300, 0.7, R); }],
  brass: [0.5, (o, S, R) => { const f = 3300 + R() * 1300; let t = 0.002, g = 0.5; for (let k = 0; k < 5; k++) { strike(o, S, t, f * (0.97 + R() * 0.06), 0.024, g, R); t += 0.11 * Math.pow(0.66, k) + R() * 0.02; g *= 0.55; } }],
  hull: [0.35, (o, S, R) => { let t = 0.002, g = 0.6; for (let k = 0; k < 3; k++) { thud(o, S, t, 0.008, 1500, g, R); t += 0.1 * Math.pow(0.6, k); g *= 0.5; } }], // a plastic shotgun hull
  dirt: [0.3, (o, S, R) => { thud(o, S, 0.001, 0.03, 700, 1, R); for (let k = 0; k < 9; k++) thud(o, S, 0.05 + R() * 0.17, 0.003, 2500, 0.16 * R(), R); }],
  stone: [0.4, (o, S, R) => { thud(o, S, 0.001, 0.012, 3000, 1, R); thud(o, S, 0.001, 0.03, 600, 0.6, R); for (let k = 0; k < 12; k++) thud(o, S, 0.04 + R() * 0.26, 0.003, 3800, 0.2 * R(), R); }],
  metal: [0.5, (o, S, R) => { thud(o, S, 0.001, 0.006, 4000, 0.7, R); strike(o, S, 0.001, 520 + R() * 420, 0.05, 0.9, R); }],
  flesh: [0.25, (o, S, R) => { thud(o, S, 0.001, 0.02, 480, 1, R); rub(o, S, 0.006, 0.05, 900, 0.4, R); }],
  ric: [0.6, (o, S, R) => { // off something hard: a tumbling slug's flutter, noise not a note
    thud(o, S, 0.001, 0.006, 4200, 0.6, R); const f0 = 1700 + R() * 900, hz = 46 + R() * 40; let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / S, f = f0 * (1 - 0.32 * t / 0.6) * (1 + 0.05 * Math.sin(t * hz * 6.28)), r = 0.986, w = 2 * Math.PI * f / S, y = (R() * 2 - 1) * 0.06 + 2 * r * Math.cos(w) * a - r * r * b; b = a; a = y; o[i] += y * Math.exp(-t * 8) * Math.min(1, t / 0.02) * 0.6; } }],
  snap: [0.22, (o, S, R) => { const w = Math.round(0.0005 * S); for (let i = 0; i < w; i++) o[i] += (1 - 2 * i / w); const lp = new LP(6000, S); for (let i = 0; i < o.length; i++) o[i] += lp.go(R() * 2 - 1) * 0.7 * Math.exp(-i / (0.006 * S)); rub(o, S, 0.004, 0.12, 3600, 0.24, R); }], // a round going past your ear
  spin: [0.6, (o, S, R) => { let p = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length; p += (60 + 230 * k) / S; o[i] += (((p % 1) * 2 - 1) * 0.12 + Math.sin(p * 6.283 * 3) * 0.1 + (R() * 2 - 1) * 0.05) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 12); } }],
  // the ranges (src/guns/range.js). Hung steel sings for a second or two on the odd tones of a disc; small plates and tins are short and higher
  gong: [2.6, (o, S, R) => { const f = 410 * (0.97 + R() * 0.06); thud(o, S, 0.001, 0.004, 5200, 0.8, R); for (const [m, g, d] of [[1, 0.8, 0.62], [1.73, 0.5, 0.5], [2.33, 0.62, 0.42], [3.91, 0.4, 0.26], [4.11, 0.3, 0.3], [6.3, 0.3, 0.15], [8.72, 0.18, 0.08]]) { const w = 2 * Math.PI * f * m / S, b = 1 + 0.0018 * R(), k = 1 / (d * S), ph = R() * 6; for (let i = 0; i < o.length; i++) o[i] += (Math.sin(ph + w * i) + 0.6 * Math.sin(w * b * i)) * Math.exp(-i * k) * g * 0.34 * Math.min(1, i / 14); } }],
  plate: [1.1, (o, S, R) => { const f = 930 * (0.95 + R() * 0.1); thud(o, S, 0.001, 0.004, 5600, 1, R); for (const [m, g, d] of [[1, 0.7, 0.17], [1.71, 0.55, 0.15], [2.36, 0.6, 0.12], [3.88, 0.4, 0.07], [5.2, 0.3, 0.045]]) { const w = 2 * Math.PI * f * m / S, k = 1 / (d * S), ph = R() * 6; if (w > 2.8) continue; for (let i = 0; i < o.length; i++) o[i] += Math.sin(ph + w * i) * Math.exp(-i * k) * g * 0.42 * Math.min(1, i / 10); } }],
  trap: [0.5, (o, S, R) => { thud(o, S, 0.001, 0.01, 2600, 1, R); strike(o, S, 0.001, 300 + R() * 90, 0.05, 0.6, R); for (let k = 0; k < 14; k++) strike(o, S, 0.04 + R() * 0.3, 1900 + R() * 2400, 0.006, 0.09 * R(), R); }], // hard plate at a slant, and the bits running down into the slot
  paper: [0.09, (o, S, R) => { thud(o, S, 0.001, 0.003, 3400, 1, R); rub(o, S, 0.003, 0.03, 3000, 0.3, R); }], tin: [0.4, (o, S, R) => { thud(o, S, 0.001, 0.004, 4200, 0.8, R); strike(o, S, 0.001, 1180 + R() * 300, 0.02, 0.8, R); strike(o, S, 0.012 + R() * 0.02, 1700 + R() * 500, 0.012, 0.4, R); }],
  wood: [0.35, (o, S, R) => { thud(o, S, 0.001, 0.008, 1500, 1, R); thud(o, S, 0.001, 0.02, 420, 0.7, R); for (let k = 0; k < 7; k++) thud(o, S, 0.02 + R() * 0.2, 0.002, 3200, 0.22 * R(), R); }], crack: [0.7, (o, S, R) => { for (let k = 0; k < 26; k++) { const t = 0.001 + Math.pow(R(), 1.6) * 0.42; thud(o, S, t, 0.002 + R() * 0.004, 1200 + R() * 3000, 0.7 * (1 - t), R); } thud(o, S, 0.4, 0.03, 260, 0.9, R); }],
  clay: [0.45, (o, S, R) => { thud(o, S, 0.001, 0.007, 3600, 1, R); for (let k = 0; k < 22; k++) strike(o, S, 0.004 + Math.pow(R(), 2) * 0.3, 1500 + R() * 2200, 0.004, 0.28 * R(), R); }], glassy: [0.7, (o, S, R) => { thud(o, S, 0.001, 0.004, 6500, 1, R); for (let k = 0; k < 34; k++) strike(o, S, 0.002 + Math.pow(R(), 1.7) * 0.5, 2700 + R() * 2600, 0.012, 0.3 * R(), R); }],
  melon: [0.4, (o, S, R) => { thud(o, S, 0.001, 0.03, 380, 1, R); rub(o, S, 0.004, 0.13, 900, 0.7, R); for (let k = 0; k < 9; k++) thud(o, S, 0.09 + R() * 0.26, 0.012, 600, 0.2 * R(), R); }], latch: [0.25, (o, S, R) => { strike(o, S, 0.002, 900, 0.012, 0.7, R); thud(o, S, 0.002, 0.014, 500, 0.6, R); strike(o, S, 0.05, 1300, 0.007, 0.3, R); }],
  thrower: [0.6, (o, S, R) => { strike(o, S, 0.002, 520, 0.03, 0.9, R); thud(o, S, 0.002, 0.03, 300, 1, R); for (let i = 0; i < S * 0.4; i++) { const t = i / S; o[i + Math.round(0.02 * S)] += Math.sin(6.283 * (92 + 60 * Math.exp(-t * 14)) * t) * Math.exp(-t * 11) * 0.5; } }], // an arm on a spring
  motor: [1.9, (o, S, R) => { let p = 0, a = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length, u = Math.min(1, k * 7) * Math.min(1, (1 - k) * 6); p += (96 + 118 * u) / S; a += ((R() * 2 - 1) - a) * 0.2; o[i] += (((p % 1) * 2 - 1) * 0.16 + Math.sin(p * 6.283 * 7.02) * 0.09 + a * 0.3) * u * (0.8 + 0.2 * Math.sin(i / S * 71)); } }], beep: [0.36, (o, S) => { for (let i = 0; i < o.length; i++) { const t = i / S; o[i] = Math.tanh(Math.sin(6.283 * 2350 * t) * 2.2) * 0.6 * Math.min(1, t * 400) * (t < 0.3 ? 1 : Math.exp(-(t - 0.3) * 120)); } }],
  drip: [0.09, (o, S, R) => { const f0 = 1300 + R() * 900; let p = 0; for (let i = 0; i < o.length; i++) { const t = i / S; p += f0 * (1 + 9 * t) / S; o[i] += Math.sin(p * 6.2832) * Math.exp(-t * 70) * Math.min(1, t * 900) * 0.7; } thud(o, S, 0.0005, 0.004, 3200, 0.35, R); }], tick: [0.05, (o, S, R) => { thud(o, S, 0.001, 0.004, 3600, 0.7, R); thud(o, S, 0.012 + R() * 0.01, 0.006, 2100, 0.3, R); }], // a drop landing; the starter of a tired tube
  mark: [0.06, (o, S, R) => { thud(o, S, 0.001, 0.005, 2600, 1, R); }], // the hit marker: a dry tick
};
export function renderClip(name, SR, seed = 1) { const C = CLIPS[name] || CLIPS.dry, o = new Float32Array(Math.round(C[0] * SR)), R = rng(seed * 31 + name.length * 7 + name.charCodeAt(0)); C[1](o, SR, R); let pk = 1e-6; for (const v of o) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] = o[i] / pk * 0.9 * Math.min(1, (o.length - i) / (0.006 * SR)); return o; }

export function createGunBank(AC) {
  const SR = AC.sampleRate, bank = new Map(), TAKES = 3;
  const take = (key, make) => { let B = bank.get(key); if (!B) bank.set(key, B = { t: [], n: 0 }); if (B.t.length < TAKES) { const d = make(B.t.length + 1), b = AC.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); B.t.push(b); return b; } return B.t[B.n++ % TAKES]; };
  return {
    shot: (id, quiet) => take(id + (quiet ? '-q' : ''), s => renderShot(id, quiet, SR, s)), clip: name => take(name, s => renderClip(name, SR, s)),
    warm(id, quiet) { const k = id + (quiet ? '-q' : ''), B = bank.get(k); if (GUN[id] && (!B || B.t.length < TAKES)) this.shot(id, quiet); }, // one take now, so the first shot doesn't wait for it
  };
}
