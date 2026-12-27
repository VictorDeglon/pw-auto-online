// Sea foam, drawn once and kept: assets/towns/coast/foam.webp, 1024 x 1024 for 7 m, repeating. Every channel is a height map to be cut at a threshold, so foam can age:
// cut low it covers everything, cut higher it opens into holes, then a net, then threads, as real foam does while it drains.
//   R  the net left behind a wave (cells of 0.2 to 0.9 m, their walls stretched and torn)    G  fresh foam: packed bubbles and clots    B  streaks and small bubbles, for the backwash
//   node tools/world/foam.mjs        (about half a minute; needs python3 with Pillow to press it)
import { writeFileSync, mkdirSync } from 'fs';
import { spawnSync } from 'child_process';
const N = 1024, TAU = Math.PI * 2;
const h = (x, y, s) => { let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801 | 0) ^ Math.imul(s, 2246822519 | 0); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 8) / 16777216; };
const wrap = (a, m) => ((a % m) + m) % m;
const vn = (x, y, m, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => h(wrap(p, m), wrap(r, m), s); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
const fbm = (x, y, m, s, n = 4) => { let t = 0, a = 0.5, w = 0; for (let k = 0; k < n; k++) { t += a * vn(x, y, m, s + k); w += a; x *= 2; y *= 2; m *= 2; a *= 0.5; } return t / w; };
// how near the wall between two cells: 1 on it, 0 in the middle of a hole
const wall = (x, y, m, s, j = 0.95) => { const i = Math.floor(x), k = Math.floor(y); let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = wrap(i + p, m), Y = wrap(k + q, m), dx = i + p + 0.5 + (h(X, Y, s) - 0.5) * j - x, dy = k + q + 0.5 + (h(X, Y, s + 7) - 0.5) * j - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [1 - Math.min(1, (b - a) * 1.5), a]; };
const out = Buffer.alloc(N * N * 3), hist = [new Uint32Array(1024), new Uint32Array(1024), new Uint32Array(1024)], F = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const u = i / N, v = j / N, wx = (fbm(u * 6, v * 6, 6, 11) - 0.5) * 0.17 + (vn(u * 22, v * 22, 22, 15) - 0.5) * 0.018, wy = (fbm(u * 6, v * 6, 6, 31) - 0.5) * 0.17 + (vn(u * 22, v * 22, 22, 35) - 0.5) * 0.018, x = u + wx, y = v + wy;
  const A = wall(x * 9, y * 9, 9, 3)[0], B = wall(x * 21, y * 21, 21, 5)[0], C = wall(x * 52, y * 52, 52, 9)[0], big = fbm(u * 4, v * 4, 4, 51, 3), fine = vn(u * 190, v * 190, 190, 61);
  const net = Math.max(A * A * 1.0, B * B * (0.35 + 0.75 * big), C * C * (0.1 + 0.55 * big)) * (0.75 + 0.35 * fine) + (big - 0.5) * 0.55;
  const bub = wall(u * 120, v * 120, 120, 13)[1], clot = fbm(x * 14, y * 14, 14, 71, 5), fresh = 0.62 * clot + 0.28 * (1 - Math.min(1, bub * 1.5)) + 0.24 * fine + 0.2 * (big - 0.5);
  const run = fbm(x * 40, y * 7, 1e6, 81, 4), st = vn(wrap(u * 64 + wx * 40, 64), v * 9 + wy * 6, 64, 91), specks = Math.pow(1 - Math.min(1, wall(u * 84, v * 84, 84, 17)[1] * 1.9), 2);
  const k = j * N + i; F[0][k] = net; F[1][k] = fresh; F[2][k] = 0.55 * st + 0.2 * (vn(u * 150, v * 22, 1e6, 93)) + 0.5 * specks * (0.4 + big);
}
// each channel spread out evenly over 0..255: a threshold of 0.3 then leaves seven tenths of the surface white
for (let c = 0; c < 3; c++) { let lo = 1e9, hi = -1e9; for (const v of F[c]) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const q = v => Math.min(1023, Math.floor((v - lo) / (hi - lo) * 1024)); for (const v of F[c]) hist[c][q(v)]++; let s = 0; const cum = Array.from(hist[c], n => (s += n) / (N * N)); for (let k = 0; k < N * N; k++) out[k * 3 + c] = Math.round(255 * cum[q(F[c][k])]); }
mkdirSync('assets/towns/coast', { recursive: true }); const ppm = process.env.TMPDIR || 'build'; mkdirSync(ppm, { recursive: true }); writeFileSync(ppm + '/foam.ppm', Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`), out]));
const r = spawnSync('python3', ['-I', '-c', 'import sys, os; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], quality=82, method=6); print(os.path.getsize(sys.argv[2]) // 1024, "KB")', ppm + '/foam.ppm', 'assets/towns/coast/foam.webp']); console.log(String(r.stdout) + String(r.stderr));
