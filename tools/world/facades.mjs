// The far buildings' walls: a sheet of storeys, drawn once from the same rules the walls up close follow (src/world/bldgen.js openings), for index.html farProxy.
//   node tools/world/facades.mjs [--png DIR]        writes assets/world/facades.json (and a picture of the sheet to look at)
// No light and no wall colour are in it, only what's where, so the sun, the fog and either look (src/post.js) treat a far wall as they do a near one:
//   red: glass (dark by day, lit by night), green: something light (a garage door, a frame), blue: how much of the wall's own colour is left (eaves, joints, dark doors)
// One pair of rows a kind of wall: its ground floor and any floor above. Which is which: src/world/farwall.js KINDS.
import { openings } from '../../src/world/bldgen.js'; import { KINDS, W, H } from '../../src/world/farwall.js'; import { writeFileSync } from 'fs'; import { deflateSync } from 'zlib'; import { join, resolve } from 'path'; import { fileURLToPath } from 'url';
const R = resolve(fileURLToPath(import.meta.url), '../../..'), SS = 4, layers = KINDS.length * 2, out = new Uint8Array(W * H * layers * 3);
KINDS.forEach((K, i) => { for (const up of [0, 1]) {
  const st = K.st, acc = new Float32Array(W * H * 3), floors = 2, a = K.draw ? K.draw(up) : [], ops = K.open ? openings({ fH: st * floors, floors, seed: 0.34, gBit: 0, gSide: 1, len: K.len, ...K.open }).filter(o => up ? o.v0 >= st - 0.05 : o.v0 < st - 0.05).map(o => ({ ...o, v0: o.v0 - up * st, v1: o.v1 - up * st })) : [];
  const at = (u, v) => { let g = 0, l = 0, s = v > st - 0.35 && K.eave && (up || !K.tall) ? 0.72 : 1; for (const r of a) if (u >= r[0] && u < r[1] && v >= r[2] && v < r[3]) { g = r[4]; l = r[5]; s = r[6]; }
    for (const o of ops) { if (u < o.u0 || u >= o.u1 || v < o.v0 || v >= o.v1) continue; const f = Math.min(u - o.u0, o.u1 - u, v - o.v0, o.v1 - v);
      if (o.k === 'win' || o.k === 'store' || o.k === 'entry') { const n = Math.max(1, Math.round((o.u1 - o.u0) / (o.k === 'win' ? 0.9 : 1.5))), m = ((u - o.u0) / (o.u1 - o.u0) * n) % 1, q = Math.min(m, 1 - m) * (o.u1 - o.u0) / n; const fr = f < 0.06 || (n > 1 && q < 0.03); if (fr) { g = 0; l = o.k === 'win' ? 1 : 0; s = o.k === 'win' ? 1 : 0.25; } else { g = 1; l = 0; s = 1; } }
      else if (o.k === 'garage' || o.k === 'roll') { g = 0; l = 1; s = ((v - o.v0) / 0.5375) % 1 < 0.06 ? 0.75 : 1; } else { g = 0; l = 0; s = 0.45; } }
    return [g, l, s]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let j = 0; j < SS; j++) for (let k = 0; k < SS; k++) { const c = at((x + (k + 0.5) / SS) / W * K.len, (y + (j + 0.5) / SS) / H * st); for (let q = 0; q < 3; q++) acc[(y * W + x) * 3 + q] += c[q]; }
  const o = (i * 2 + up) * W * H * 3; for (let q = 0; q < acc.length; q++) out[o + q] = Math.round(acc[q] / (SS * SS) * 255);
} });
const f = join(R, 'assets/world/facades.json'); writeFileSync(f, JSON.stringify({ w: W, h: H, layers, kinds: KINDS.map(k => k.name), rgb: Buffer.from(out).toString('base64') }) + '\n');
KINDS.forEach((K, i) => { const m = [0, 1].map(up => { const o = (i * 2 + up) * W * H * 3, s = [0, 0, 0]; for (let q = 0; q < W * H * 3; q++) s[q % 3] += out[o + q]; return s.map(v => (v / (W * H * 255)).toFixed(2)).join(' '); }); console.log(K.name.padEnd(12), 'ground', m[0], ' above', m[1]); });
console.log(f, (JSON.stringify(out.length).length, (out.length / 1024).toFixed(0)) + ' KB in memory,', (deflateSync(out).length / 1024).toFixed(1), 'KB packed');
const p = process.argv.indexOf('--png'); if (p > 0) { // to look at: each kind's upper floor over its ground floor
  const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }, chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), h = Buffer.alloc(4), e = Buffer.alloc(4); h.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([h, b, e]); };
  const rows = []; for (let i = 0; i < KINDS.length; i++) for (const up of [1, 0]) for (let y = H - 1; y >= 0; y--) { rows.push(Buffer.from([0])); const o = ((i * 2 + up) * H + y) * W * 3; rows.push(Buffer.from(out.subarray(o, o + W * 3))); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H * layers, 4); hd[8] = 8; hd[9] = 2; writeFileSync(join(process.argv[p + 1], 'facades.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))])); }
