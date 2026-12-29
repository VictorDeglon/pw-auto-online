// The pictures of people in the stands (src/games/crowdcard.js): the crowd's body seen from eight sides in three poses, told apart by part.
//   node tools/world/crowdcards.mjs         writes assets/world/crowd.json
import { BODY, CARD } from '../../src/games/crowdcard.js'; import { writeFileSync } from 'fs'; import { deflateSync } from 'zlib'; import { join, resolve } from 'path'; import { fileURLToPath } from 'url';
const R = resolve(fileURLToPath(import.meta.url), '../../..'), { cw, ch, views, poses } = CARD, W = cw * views, H = ch * poses.length, out = new Uint8Array(W * H * 4), SS = 4;
const rotX = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], rotZ = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]], mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), back = (M, v) => [0, 1, 2].map(j => M[0][j] * v[0] + M[1][j] * v[1] + M[2][j] * v[2]); // (a rotation's inverse is its transpose)
const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
poses.forEach(([fwd, up], p) => { for (let v = 0; v < views; v++) {
  const a = v / views * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], r = [d[2], 0, -d[0]];
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const acc = [0, 0, 0, 0];
    for (let j = 0; j < SS; j++) for (let k = 0; k < SS; k++) { const X = ((x + (k + 0.5) / SS) / cw - 0.5) * CARD.w, Y = (y + (j + 0.5) / SS) / ch * CARD.h, o = [r[0] * X + d[0] * 5, Y, r[2] * X + d[2] * 5]; let best = 1e9, col = -1;
      for (const [w, h, dp, bx, by, bz, part, c] of BODY) { const s = part < 2.5 ? -1 : 1, arm = part === 2 || part === 3, M = arm ? mul(rotZ(s * up), rotX(-fwd)) : I, pv = [s * 0.265, 1.42, 0]; // (as crowd.js VERT_BODY swings them)
        let q = arm ? back(M, o.map((n, i) => n - pv[i])).map((n, i) => n + pv[i]) : o; const e = arm ? back(M, d) : d; q = [q[0] - bx, q[1] - by - h / 2, q[2] - bz]; let t0 = -1e9, t1 = 1e9; const hs = [w / 2, h / 2, dp / 2];
        for (let i = 0; i < 3; i++) { if (Math.abs(e[i]) < 1e-9) { if (Math.abs(q[i]) > hs[i]) t1 = -1e10; continue; } const m = (q[i] - hs[i]) / e[i], n = (q[i] + hs[i]) / e[i]; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        if (t0 <= t1 && t0 < best) { best = t0; col = c; } }
      if (col >= 0) acc[col]++; }
    const o = ((p * ch + y) * W + v * cw + x) * 4; for (let q = 0; q < 4; q++) out[o + q] = Math.round(acc[q] / (SS * SS) * 255); }
} });
writeFileSync(join(R, 'assets/world/crowd.json'), JSON.stringify({ w: W, h: H, rgba: Buffer.from(out).toString('base64') }) + '\n');
poses.forEach((_, p) => { let s = ''; for (let y = ch - 1; y >= 0; y -= 4) { for (let v = 0; v < 4; v++) { for (let x = 0; x < cw; x += 2) { const o = ((p * ch + y) * W + v * cw + x) * 4, b = [0, 1, 2, 3].reduce((m, q) => out[o + q] > out[o + m] ? q : m, 0); s += out[o + b] > 90 ? 'TSbh'[b] : ' '; } s += '|'; } s += '\n'; } if (process.argv.includes('--show')) console.log(s); });
console.log(W + ' x ' + H, (out.length / 1024).toFixed(0) + ' KB in memory,', (deflateSync(out).length / 1024).toFixed(1), 'KB packed');
