// The county's land past the end of the view, for src/world/farland.js: node tools/world/farland.mjs      -> assets/world/farland.bin.gz
//   a height every 125 m over the whole outer world (every fourth post of the tiles in assets/world/t), decimetres above the sea, row by row, each the step from the one
//   before it; the sea and what lies under it: -500. First two numbers: how many posts across and down.
import { readFileSync, writeFileSync } from 'fs'; import { gunzipSync, gzipSync } from 'zlib'; import { mendPosts } from '../../src/world/posts.js';
const W = 'assets/world/', X = JSON.parse(readFileSync(W + 'index.json')), HN = X.hn, K = 4, N = (HN - 1) / K, w = (X.i1 - X.i0 + 1) * N + 1, d = (X.j1 - X.j0 + 1) * N + 1, H = new Int16Array(w * d).fill(-500);
for (const k in X.tiles) {
  const [i, j] = k.split('_').map(Number), h = JSON.parse(gunzipSync(readFileSync(`${W}t/${k}.json.gz`))).h;
  for (let b = 0; b < HN; b++) for (let a = 1; a < HN; a++) h[b * HN + a] += h[b * HN + a - 1];
  mendPosts(h, HN);
  for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) { const v = h[b * K * HN + a * K]; H[((j - X.j0) * N + b) * w + (i - X.i0) * N + a] = v > 2 ? v : -500; }
}
const out = new Int16Array(H.length + 2); out[0] = w; out[1] = d; for (let k = 0, was = 0; k < H.length; k++) { out[k + 2] = H[k] - was; was = H[k]; }
const z = gzipSync(Buffer.from(out.buffer), { level: 9 }); writeFileSync(W + 'farland.bin.gz', z);
console.log(w, 'x', d, 'highest', (H.reduce((a, b) => Math.max(a, b)) / 10).toFixed(0), 'm;', (z.length / 1024).toFixed(0), 'KB');
