// Renders the game's gun sounds (src/audio/guns.js) to WAV files to listen to, and prints what each is made of: peak,
// how long until it's 20 and 60 dB down, where its energy sits (Hz) at the hit and in the tail, and how tonal it is
// (0 noise .. 1 a pure tone; the old ones had a sine in them).
//   node tools/audio/guns.mjs [out folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderShot, renderClip } from '../../src/audio/guns.js';
const SR = 48000, dir = process.argv[2];
function wav(d) { const b = Buffer.alloc(44 + d.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40); for (let i = 0; i < d.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, d[i])) * 32767 | 0, 44 + i * 2); return b; }
function spec(d, at, n = 2048) { const out = []; for (let k = 1; k < n / 2; k += 2) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const x = (d[at + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), w = 2 * Math.PI * k * i / n; re += x * Math.cos(w); im -= x * Math.sin(w); } out.push([k * SR / n, re * re + im * im]); } return out; }
const cen = S => { let a = 0, b = 0; for (const [f, p] of S) { a += f * p; b += p; } return Math.round(a / (b || 1)); };
const tonal = S => { const t = S.reduce((s, x) => s + x[1], 0), m = Math.max(...S.map(x => x[1])); return (m / (t || 1)).toFixed(2); };
const env = (d, db) => { const w = 480, E = []; for (let i = 0; i + w < d.length; i += w) { let s = 0; for (let j = 0; j < w; j++) s += d[i + j] ** 2; E.push(Math.sqrt(s / w)); } const m = Math.max(...E); let last = 0; E.forEach((e, i) => { if (e > m * 10 ** (-db / 20)) last = i; }); return Math.round((last + 1) * 10); };
if (dir) mkdirSync(dir, { recursive: true });
const rows = [];
for (const id of ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'minigun', 'npc']) for (const q of id === 'minigun' || id === 'npc' ? [false] : [false, true]) { const t0 = performance.now(), d = renderShot(id, q, SR, 1), ms = performance.now() - t0; rows.push({ sound: id + (q ? ' suppressed' : ''), s: +(d.length / SR).toFixed(2), '-20dB ms': env(d, 20), '-60dB ms': env(d, 60), 'hit Hz': cen(spec(d, 0)), 'tail Hz': cen(spec(d, Math.round(0.25 * SR))), tonal: tonal(spec(d, 0)), 'render ms': +ms.toFixed(1) }); if (dir) writeFileSync(`${dir}/${id}${q ? '-q' : ''}.wav`, wav(d)); }
for (const n of ['dry', 'magout', 'magin', 'rack', 'shell', 'draw', 'tube', 'brass', 'hull', 'dirt', 'stone', 'metal', 'flesh', 'ric', 'snap', 'spin', 'mark']) { const d = renderClip(n, SR, 1); rows.push({ sound: n, s: +(d.length / SR).toFixed(2), '-20dB ms': env(d, 20), '-60dB ms': env(d, 60), 'hit Hz': cen(spec(d, 0)), 'tail Hz': '', tonal: tonal(spec(d, 0)), 'render ms': '' }); if (dir) writeFileSync(`${dir}/${n}.wav`, wav(d)); if (d.some(v => !isFinite(v))) console.log('NaN in', n); }
console.table(rows);
