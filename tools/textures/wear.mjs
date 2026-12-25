// Draws assets/pbr/wear.webp, the one map every worn surface in the game reads (src/world/wear.js): 1024 x 1024, tiling.
//   R  long cracks that wander, fork and thin out: 1 down the middle of a crack, falling to 0 some 14 px away, so a shader
//      sets how wide they are open (and how far the dirt round them reaches) with a threshold
//   G  crazing: the small plates old asphalt and tired stucco break into, the same way
//   B  flakes: what chips off an edge first. Evened out, so a threshold of 0.3 is 30% of the surface
//   node tools/textures/wear.mjs        (needs Python with Pillow for the WebP)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/pbr/wear.webp'), N = 1024, REACH = 14;
let sd = 20251; const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const grid = (n, s) => { sd = s; return Float32Array.from({ length: n * n }, rnd); }, G = new Map();
function vn(x, y, n, s) { // value noise that repeats every n cells
  const k = n + ':' + s; let g = G.get(k); if (!g) G.set(k, g = grid(n, s)); const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = h * h * h * (h * (h * 6 - 15) + 10), q = (a, b) => g[((b % n + n) % n) * n + (a % n + n) % n];
  return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
}
const fbm = (u, v, n, o, s) => { let a = 0.5, r = 0, t = 0; for (let k = 0; k < o; k++) { r += a * vn(u * n, v * n, n, s + k); t += a; a *= 0.5; n *= 2; } return r / t; };

// ---- R: cracks that walk. Each stamps its distance field as it goes: width w (0..1) makes the middle flat-topped
const R = new Float32Array(N * N), put = (x, y, w) => { const r = REACH, X = Math.floor(x), Y = Math.floor(y); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(X + i + 0.5 - x, Y + j + 0.5 - y), v = Math.max(0, 1 - Math.max(0, d - 1.1 * w) / r) * (0.55 + 0.45 * w); const k = ((Y + j) % N + N) % N * N + ((X + i) % N + N) % N; if (v > R[k]) R[k] = v; } };
function walk(x, y, a0, len, w, depth) { // holds its course, wanders a little either side of it, and kinks where it meets a stone
  const s0 = rnd() * 1000; let off = 0, jag = 0, seg = 0; for (let t = 0; t < len; t += 1) {
    const k = 1 - t / len, open = w * Math.pow(k, 0.45) * (0.45 + 0.9 * vn(t * 0.045 + s0, depth * 3.1, 64, 71)); if (--seg <= 0) { seg = 4 + rnd() * 17; jag = (rnd() - 0.5) * 1.25; if (rnd() < 0.12) jag *= 1.7; } off += (rnd() - 0.5) * 0.05 - off * 0.012; const a = a0 + off * 1.6 + jag;
    x += Math.cos(a); y += Math.sin(a); put(x, y, Math.min(1, open)); if (depth < 3 && k > 0.12 && rnd() < (depth ? 0.004 : 0.0062)) walk(x, y, a0 + off + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.75), len * k * (0.2 + rnd() * 0.45), open * 0.68, depth + 1);
  }
}
sd = 7741; for (let i = 0; i < 9; i++) walk(rnd() * N, rnd() * N, (i % 3 ? 0 : 1.5708) + (rnd() - 0.5) * 1.1 + (rnd() < 0.5 ? Math.PI : 0), 420 + rnd() * 900, 0.6 + rnd() * 0.4, 0); for (let i = 0; i < 16; i++) walk(rnd() * N, rnd() * N, rnd() * 6.283, 70 + rnd() * 190, 0.22 + rnd() * 0.3, 1);

// ---- G: plates. The edges of warped cells at two sizes, some of them healed over
const C = new Float32Array(N * N), cells = (n, s) => { sd = s; const P = Array.from({ length: n * n }, () => [rnd(), rnd(), rnd()]); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), L = []; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const p = P[((j + b) % n + n) % n * n + ((i + a) % n + n) % n], px = i + a + 0.02 + p[0] * 0.96, py = j + b + 0.02 + p[1] * 0.96; L.push([Math.hypot(px - x, py - y), px, py, p[2]]); } L.sort((a, b) => a[0] - b[0]); const A = L[0]; let best = 1e9, id = 0; for (let k = 1; k < 6; k++) { const B = L[k], dx = B[1] - A[1], dy = B[2] - A[2], l = Math.hypot(dx, dy) || 1, d = ((A[1] + B[1]) / 2 - x) * dx / l + ((A[2] + B[2]) / 2 - y) * dy / l; if (d < best) { best = d; id = (A[3] + B[3]) % 1; } } return [best / n * N, id]; }; };
const c1 = cells(11, 5), c2 = cells(27, 9); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, w1 = (fbm(u, v, 12, 4, 200) - 0.5) * 0.05, w2 = (fbm(u, v, 12, 4, 300) - 0.5) * 0.05, w3 = (fbm(u, v, 48, 2, 340) - 0.5) * 0.012, a = c1(u + w1 + w3, v + w2 - w3), b = c2(u + w2 + w3, v + w1 + w3); const k1 = a[1] < 0.14 ? 0.45 : 1, k2 = b[1] < 0.3 ? 0.3 : 0.78; C[y * N + x] = Math.max(Math.max(0, 1 - a[0] / REACH) * k1, Math.max(0, 1 - b[0] / (REACH * 0.62)) * k2); }

// ---- B: flakes. Hard-edged lobes at three sizes with grain in them, evened to a flat spread
const F = new Float32Array(N * N), f1 = cells(34, 21), f2 = cells(88, 22); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, q = (fbm(u, v, 24, 3, 400) - 0.5) * 0.03, a = f1(u + q, v - q), b = f2(u - q, v + q); F[y * N + x] = fbm(u, v, 9, 5, 500) * 1.15 + a[1] * 0.3 + b[1] * 0.14 + fbm(u, v, 128, 2, 600) * 0.16; }
{ const o = Array.from(F.keys()).sort((a, b) => F[a] - F[b]); for (let i = 0; i < o.length; i++) F[o[i]] = i / o.length; }

const px = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) { px[i * 3] = Math.round(R[i] * 255); px[i * 3 + 1] = Math.round(C[i] * 255); px[i * 3 + 2] = Math.round(F[i] * 255); }
const td = fs.mkdtempSync(path.join(os.tmpdir(), 'wear-')), raw = path.join(td, 'w.rgb'); fs.writeFileSync(raw, px);
const r = spawnSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nImage.frombytes('RGB', (${N}, ${N}), open(sys.argv[1], 'rb').read()).save(sys.argv[2], quality=92, method=6)`, raw, OUT], { stdio: 'inherit' }); fs.unlinkSync(raw); fs.rmdirSync(td);
if (r.status) process.exit(r.status); console.log(path.relative(process.cwd(), OUT), Math.round(fs.statSync(OUT).size / 1024) + ' KB');
