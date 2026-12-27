// A light line of the open shore for the coast's house rules (src/world/towns/coast/seaside.js), which are asked before any data file has arrived: data/towns/coast/shore.json, only where swell reaches, a point every 240 m.
//   node tools/world/seaside.mjs
import { readFileSync, writeFileSync } from 'fs'; const J = JSON.parse(readFileSync('data/towns/coast/shore.json')), out = [];
J.lines.forEach((L, n) => { let x = L[0], z = L[1], run = [], left = 0; const E = J.e[n], end = () => { if (run.length > 1) out.push(run); run = []; left = 0; }; for (let i = 0; i + 1 < L.length; i += 2) { if (i) { x += L[i]; z += L[i + 1]; left -= Math.hypot(L[i], L[i + 1]) * 0.1; } const open = +(E[i / 2] || 0) >= 3; if (!open) { end(); continue; } if (left <= 0) { run.push([Math.round(x * 0.1), Math.round(z * 0.1)]); left = 240; } } end(); });
if (process.argv[2] === '--look') { console.log(out.length, out.map(r => r.length + ': ' + r[0] + ' .. ' + r.at(-1)).join('\n')); process.exit(0); }
writeFileSync('src/world/towns/coast/seaside.js', `// How far inland somebody stands from the open sea, in metres (1e9: no surf within 6 km). The line: made by tools/world/seaside.mjs from data/towns/coast/shore.json, a point every 240 m of the shore swell reaches.
const LINES = ${JSON.stringify(out)};
const Q = new Map(); for (const L of LINES) for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1]; for (let k = Math.floor((Math.min(a[1], b[1]) - 6000) / 2000); k <= Math.floor((Math.max(a[1], b[1]) + 6000) / 2000); k++) (Q.get(k) || Q.set(k, []).get(k)).push([a[0], a[1], b[0] - a[0], b[1] - a[1]]); }
export function inland(x, z) { let d = 36e6; for (const [a, b, u, v] of Q.get(Math.floor(z / 2000)) || []) { const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))), p = x - a - u * t, q = z - b - v * t; d = Math.min(d, p * p + q * q); } return d >= 36e6 ? 1e9 : Math.sqrt(d); }
`);
