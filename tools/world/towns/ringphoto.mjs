// The game's own aerial picture of a piece of Poway's map as raw pixels, a metre each, r g b, for the Python that traces things on it (ringaisles.py).
//   node --no-warnings tools/world/towns/ringphoto.mjs x0 z0 x1 z1 FILE
import { writeFileSync } from 'fs'; import { openRingLand } from './ringland.mjs';
const [x0, z0, x1, z1] = process.argv.slice(2, 6).map(Number), L = await openRingLand(), W = x1 - x0, H = z1 - z0, B = Buffer.alloc(W * H * 3); let o = 0;
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = L.photo(x0 + i + 0.5, z0 + j + 0.5); for (let k = 0; k < 3; k++) B[o++] = Math.max(0, Math.min(255, p[k] * 255)); }
writeFileSync(process.argv[6], B); process.exit(0);
