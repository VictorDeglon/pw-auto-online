// The shops' floors, laid out by wave function collapse (src/world/wfc.js): a dining room's tables, chairs and wall benches, a store's shelf runs,
// end displays, islands and racks. Each piece says on its four edges what it needs beside it:
//   a  floor you can walk     o  must have floor beside it (behind a chair, along a shelf)     b  a plain side: floor, or another plain side
//   w  against a wall only    c  a seat's front, m  a table's edge: only the two together     j  the same piece goes on (a long table, a shelf run)     k  a wall bench goes on, or ends at floor or a wall
// A floor counts only if you can walk from the door to every seat and shelf of it.
//   dining(K, { x0, x1, z0, z1, door, keep, look })     store(K, { ... })      K: a room's drawing tools (src/world/interiors.js); keep: [[x0, x1, z0, z1]] already taken
import { collapse } from './wfc.js';
const MEET = { a: 'aobkWGx', o: 'a', b: 'baxWG', w: 'WG', c: 'm', j: 'j', k: 'kaWGx', x: 'xabWG' }; // (W: the room's side walls, G: its glass front; x: something already standing there)
const DARK = 0x1c1b1a, STEEL = 0xa9adb2;

// a piece's own box: u to its right, v ahead of it (dir 0: ahead is toward the glass, 1: right along it, 2: into the room, 3: left)
const turned = (K, x, z, dir) => { const F = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir], R = [-F[1], F[0]]; return (u0, u1, y0, y1, v0, v1, c, T) => { const a = x + u0 * R[0] + v0 * F[0], b = x + u1 * R[0] + v1 * F[0], p = z + u0 * R[1] + v0 * F[1], q = z + u1 * R[1] + v1 * F[1]; K.box(Math.min(a, b), Math.max(a, b), y0, y1, Math.min(p, q), Math.max(p, q), c, T); }; };
const solidAt = (K, x, z, dir, hu, hv, h) => dir % 2 ? K.solid(x - hv, x + hv, z - hu, z + hu, h) : K.solid(x - hu, x + hu, z - hv, z + hv, h);

// how much of the room is used, and the pieces you couldn't walk up to from the door
function reached(w, h, at, start, want) {
  const seen = new Uint8Array(w * h), q = []; for (const [x, y] of start) { const t = at(x, y); if (t && t.id === 'floor' && !seen[y * w + x]) { seen[y * w + x] = 1; q.push([x, y]); } }
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = at(x + a, y + b); if (t && t.id === 'floor' && !seen[(y + b) * w + x + a]) { seen[(y + b) * w + x + a] = 1; q.push([x + a, y + b]); } } }
  let n = 0; const bad = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = at(x, y); if (t.id === 'floor') { if (!seen[y * w + x]) bad.push(y * w + x); continue; } for (let k = 0; k < 4; k++) if (t.s[k] === 'o' && !seen[(y + [-1, 0, 1, 0][k]) * w + x + [0, 1, 0, -1][k]]) bad.push(y * w + x); n += want[t.id] || 0; }
  return { v: n, bad };
}
function lay(K, o, size, tiles, want, weight) {
  const { x0, x1, z0, z1, door, keep = [] } = o, w = Math.floor((x1 - x0) / size + 0.01), h = Math.floor((z1 - z0) / size + 0.01); if (w < 2 || h < 2) return null; const ox = (x0 + x1) / 2 - w * size / 2, oz = z0, cx = x => ox + (x + 0.5) * size, cz = y => oz + (y + 0.5) * size, hit = (x, y) => keep.some(q => q[0] < cx(x) + size * 0.42 && q[1] > cx(x) - size * 0.42 && q[2] < cz(y) + size * 0.42 && q[3] > cz(y) - size * 0.42);
  const wall = { x: Math.abs(ox - x0) < size && x0 < 0.4, X: x1 > K.W - 0.4 }, dc = Math.max(0, Math.min(w - 1, Math.floor((door - ox) / size))), way = x => Math.abs(x - dc) <= (w > 5 ? 1 : 0); // the way in from the door stays open, and the row along the counter
  const pin = (x, y) => hit(x, y) ? ['taken'] : (y < 2 && way(x)) || y === h - 1 || (o.front && y < o.front) ? ['floor'] : null, start = []; for (let x = 0; x < w; x++) if (!hit(x, h - 1)) start.push([x, h - 1]); if (!hit(dc, 0)) start.splice(0, start.length, [dc, 0]);
  const R = collapse({ w, h, tiles: [...tiles, { id: 'taken', s: 'xxxx'.split(''), w: 1 }], meet: MEET, rand: K.r, pin, edge: (x, y, k) => k === 2 ? 'a' : k === 0 ? 'G' : (k === 3 ? wall.x : wall.X) ? 'W' : 'a', weight: (t, x, y) => t.id === 'taken' && !hit(x, y) ? 0 : weight(t, x, y, w, h), score: at => reached(w, h, at, start, want) });
  return R && { ...R, w, h, cx, cz, size, wall, ox };
}

// ---- a dining room
const SEATS = [
  { id: 'floor', s: ['a', 'a', 'a', 'a'], w: 2.2 }, { id: 'chair', s: ['c', 'b', 'o', 'b'], w: 1.2, turn: 4 }, { id: 'bench', s: ['c', 'k', 'w', 'k'], w: 3, turn: 4 }, // a chair looks at its table; a bench has its back to the wall
  { id: 'table', s: ['m', 'b', 'm', 'b'], w: 2.2, turn: 2 }, { id: 'tableEnd', s: ['m', 'b', 'm', 'j'], w: 0.8, turn: 4 }, { id: 'tableMid', s: ['m', 'j', 'm', 'j'], w: 0.35, turn: 2 }, // for two; the ends and middle of a long one
  { id: 'plant', s: ['b', 'b', 'w', 'b'], w: 0.3, turn: 4 }, { id: 'bin', s: ['o', 'b', 'w', 'b'], w: 0.12, turn: 4 },
];
export function dining(K, o) {
  // every room has its own beat: which way most of its tables stand, and which rows they fall in
  const L = o.look, across = K.r() < 0.5, p4 = Math.floor(K.r() * 4), p2 = Math.floor(K.r() * 2), beat = (t, x, y) => { const a = ((across ? x : y) + p4) % 4, b = ((across ? y : x) + p2) % 2, one = t.id === 'chair', d = across ? [1, 3] : [2, 0]; if (t.id === 'floor') return a === 3 || b ? 3 : 0.8; if (!one && !t.id.startsWith('table')) return 1;
    if (b && !(t.id !== 'table' && t.id.startsWith('table'))) return 0.12; return one ? (a === 0 && t.r === d[0]) || (a === 2 && t.r === d[1]) ? 5 : 0.12 : a === 1 && t.r % 2 === (across ? 1 : 0) ? 5 : 0.2; };
  const F = lay(K, o, 0.78, SEATS.filter(t => !(o.none || []).includes(t.id)), { chair: 1, bench: 1.15, table: 0.6, tableEnd: 0.8, tableMid: 0.7, plant: 0.4, bin: 0.3 }, (t, x, y, w) => { const by = L.bench && (x < 3 || x > w - 4); return t.id === 'bench' ? 3 * (L.bench ?? 1) : (by ? 1 : beat(t, x, y)) * (t.id === 'tableMid' || t.id === 'tableEnd' ? L.long ?? 0.5 : 1); }); if (!F) return null;
  let seats = 0; for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const t = F.at(x, y), X = F.cx(x), Z = F.cz(y), B = turned(K, X, Z, t.r), S = F.size / 2;
    if (t.id === 'chair') { seats++; chair(K, X, Z, t.r, L.chair[(x * 7 + y * 3) % L.chair.length], L.frame ?? DARK); }
    else if (t.id === 'bench') { seats++; const c = L.seat; B(-S, S, 0, 0.36, -S + 0.02, S - 0.2, L.wood); B(-S, S, 0.36, 0.47, -S + 0.02, S - 0.14, c); B(-S, S, 0.47, 1.06, -S + 0.02, -S + 0.14, c); B(-S, S, 1.06, 1.1, -S + 0.01, -S + 0.17, L.wood); B(-0.006, 0.006, 0.5, 1.04, -S + 0.139, -S + 0.146, DARK); solidAt(K, X, Z, t.r, S, S - 0.16, 0.47); }
    else if (t.id.startsWith('table')) { const l = t.s[(t.r + 3) % 4] === 'j' ? S : 0.34, r = t.s[(t.r + 1) % 4] === 'j' ? S : 0.34, lone = t.id === 'table'; // (its own left and right)
      if (lone && L.round) { K.cyl(X, Z, 0.715, 0.75, 0.36, L.top, 20); K.cyl(X, Z, 0, 0.03, 0.22, DARK, 14); } else { B(-l, r, 0.71, 0.75, -0.36, 0.36, L.top); B(-l, r, 0.69, 0.71, -0.33, 0.33, L.wood); if (l < S || r < S) B(-0.26, 0.26, 0, 0.03, -0.26, 0.26, DARK); } K.cyl(X, Z, 0.03, 0.7, 0.035, DARK, 8);
      settings(K, B, L, lone); if (L.lamp && (lone || t.id === 'tableEnd') && (x + y) % 2 === 0) { K.cyl(X, Z, 1.95, 2.12, 0.15, L.lamp, 12); K.cyl(X, Z, 1.93, 1.95, 0.12, 0xffe2b0, 12, K.L); K.box(X - 0.006, X + 0.006, 2.12, K.H - 0.03, Z - 0.006, Z + 0.006, DARK); }
      solidAt(K, X, Z, t.r, 0.34, 0.34, 0.75); }
    else if (t.id === 'plant') { K.plant(X, Z, 1.1 + K.r() * 0.6); K.solid(X - 0.2, X + 0.2, Z - 0.2, Z + 0.2, 0.9); }
    else if (t.id === 'bin') { B(-0.3, 0.3, 0, 1.08, -S + 0.02, S - 0.3, L.wood); B(-0.32, 0.32, 1.08, 1.12, -S + 0.02, S - 0.28, 0x2a2a2a); B(-0.17, 0.17, 0.78, 0.98, S - 0.302, S - 0.296, 0x111111); for (let q = 0; q < 5; q++) B(-0.24, 0.2, 1.12 + q * 0.022, 1.137 + q * 0.022, -0.3, 0.04, 0x7a2a22); solidAt(K, X, Z, t.r, 0.3, S - 0.1, 1.1); } }
  return { seats, F };
}
function chair(K, x, z, dir, c, frame) { // tucked a little under the table it faces
  const B = turned(K, x, z, dir), v = 0.1; B(-0.2, 0.2, 0.44, 0.475, v - 0.2, v + 0.2, c); for (const u of [-0.185, 0.185]) { B(u - 0.014, u + 0.014, 0, 0.44, v + 0.16, v + 0.19, frame); B(u - 0.014, u + 0.014, 0, 0.88, v - 0.2, v - 0.17, frame); B(u - 0.008, u + 0.008, 0.16, 0.18, v - 0.17, v + 0.16, frame); }
  B(-0.2, 0.2, 0.74, 0.88, v - 0.2, v - 0.172, c); B(-0.18, 0.18, 0.58, 0.64, v - 0.198, v - 0.178, c); B(-0.17, 0.17, 0.4, 0.44, v - 0.18, v + 0.18, frame);
}
function settings(K, B, L, lone) { // what stands on a table
  const p = K.r(); if (L.laid) { for (const s of [-1, 1]) { B(-0.11, 0.11, 0.75, 0.758, s * 0.22 - 0.1, s * 0.22 + 0.1, 0xf4f1ea); B(0.14, 0.18, 0.75, 0.756, s * 0.22 - 0.09, s * 0.22 + 0.09, 0xd9d4ca); B(-0.18, -0.14, 0.75, 0.85, s * 0.12 - 0.02, s * 0.12 + 0.02, 0xcfe0e6); } }
  B(-0.05, 0.05, 0.75, 0.86, -0.05, 0.03, p < 0.5 ? STEEL : 0x3a2a20); B(0.07, 0.1, 0.75, 0.85, -0.03, 0, 0xb5321b); B(0.11, 0.14, 0.75, 0.84, -0.03, 0, 0xd8b23a); if (!lone || p > 0.6) return; if (p < 0.25) { B(-0.27, -0.13, 0.75, 0.757, 0.08, 0.28, 0xf4f1ea); B(-0.24, -0.17, 0.757, 0.86, -0.2, -0.13, 0xf2f2f2); } // a menu left out, a cup
}

// ---- a store's floor
const GOODS = [
  { id: 'floor', s: ['a', 'a', 'a', 'a'], w: 3 }, { id: 'runEnd', s: ['o', 'o', 'j', 'o'], w: 1, turn: 4 }, { id: 'run', s: ['j', 'o', 'j', 'o'], w: 4, turn: 2 }, // a shelf run: stocked both sides, a display at each end
  { id: 'island', s: ['o', 'o', 'o', 'o'], w: 0.35 }, { id: 'rack', s: ['o', 'o', 'o', 'o'], w: 0.35 }, { id: 'wallbay', s: ['o', 'k', 'w', 'k'], w: 6, turn: 4 }, { id: 'stack', s: ['o', 'b', 'w', 'b'], w: 0.3, turn: 4 },
];
export function store(K, o) {
  const L = o.look, size = L.size || 1.02, F = lay(K, { ...o, front: 1 }, size, GOODS.filter(t => !(o.none || []).includes(t.id)), { runEnd: 1, run: 1.2, island: 1, rack: 0.9, wallbay: 0.6, stack: 0.3 }, (t, x, y, w, h) => {
    const run = t.id === 'run' || t.id === 'runEnd'; const lane = (x + 1) % (L.lane || 2) !== 0 || x === 0 || x === w - 1, cross = h > 9 && y === (h >> 1); if (run && t.r % 2) return 0; if (run) return lane || cross ? 0 : t.id === 'run' ? 3 : 1; if (t.id === 'floor') return lane ? 1 : cross ? 9 : 0.3; if ((t.id === 'island' || t.id === 'rack') && lane) return 0; if (t.id === 'stack') return 0.5; if (t.id === 'island') return (y < 3 ? 3 : 0.6) * (L.island ?? 1); return t.id === 'rack' ? L.rack ?? 1 : 1; }); if (!F) return null; // (the runs stand in line from the glass inward, a cross aisle halfway down a long room)
  const S = size / 2, H = L.h ?? 1.55; let faces = 0;
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const t = F.at(x, y), X = F.cx(x), Z = F.cz(y), B = turned(K, X, Z, t.r);
    if (t.id === 'run' || t.id === 'runEnd') { faces += 2; const end = t.id === 'runEnd', far = end ? S - 0.3 : S; // the end's own display takes the last of it
      B(-0.42, 0.42, 0, 0.12, -S, far, 0x3a3a3a); B(-0.02, 0.02, 0.12, H, -S, far, 0xdcd8d0); for (const y2 of [0.12, 0.5, 0.86, 1.2, 1.54, 1.88]) { if (y2 > H - 0.22) break; const top = y2 < 0.2, d = top ? 0.42 : 0.36; for (const s of [-1, 1]) { const lo = s < 0 ? -d : 0.02, hi = s < 0 ? -0.02 : d; B(lo, hi, y2, y2 + 0.022, -S, far, 0xc9c4ba); B(s < 0 ? -d - 0.004 : d, s < 0 ? -d : d + 0.004, y2 - 0.012, y2 + 0.026, -S, far, 0xf5f2e6); goods(K, B, s, y2 + 0.022, d, -S, far, L); } } // the shelves, the price strip along each, what's on them
      if (end) { B(-0.4, 0.4, 0, 0.14, far, S - 0.02, 0x3a3a3a); B(-0.4, 0.4, 0.14, H + 0.12, far, far + 0.03, 0xdcd8d0); const c = K.hue(K.r(), 0.62, 0.42); for (const y2 of [0.14, 0.52, 0.9]) { B(-0.4, 0.4, y2, y2 + 0.02, far, S - 0.02, 0xc9c4ba); for (let q = 0; q < 6; q++) B(-0.38 + q * 0.127, -0.27 + q * 0.127, y2 + 0.02, y2 + 0.27, far + 0.05, S - 0.05, q % 2 ? c : c.map(v => Math.min(1, v * 1.35))); } B(-0.4, 0.4, H + 0.02, H + 0.28, far + 0.031, far + 0.04, 0xd8262c); B(-0.3, 0.3, H + 0.1, H + 0.2, far + 0.041, far + 0.044, 0xffffff); }
      solidAt(K, X, Z, t.r, 0.42, S, H); }
    else if (t.id === 'wallbay') { faces++; B(-S, S, 0, 0.1, -S, -S + 0.42, 0x3a3a3a); B(-S, S, 0.1, 2.15, -S, -S + 0.03, 0xdcd8d0); for (const y2 of [0.1, 0.5, 0.88, 1.24, 1.6, 1.92]) { B(-S, S, y2, y2 + 0.022, -S, -S + 0.38, 0xc9c4ba); B(-S, S, y2 - 0.012, y2 + 0.026, -S + 0.38, -S + 0.384, 0xf5f2e6); let u = -S + 0.02; while (u < S - 0.06) { const wd = 0.07 + K.r() * 0.13, n = 1 + Math.floor(K.r() * 3), c = tint(K, L), hh = 0.14 + K.r() * 0.15; for (let q = 0; q < n && u + wd < S; q++, u += wd + 0.008) B(u, u + wd, y2 + 0.022, y2 + 0.022 + hh, -S + 0.05, -S + 0.34, c); u += 0.015; } } B(-S + 0.03, S - 0.03, 2.15, 2.42, -S, -S + 0.05, L.sign ?? 0x2a3a4a); K.r() < 0.5 && B(-S * 0.6, S * 0.6, 2.22, 2.34, -S + 0.05, -S + 0.055, 0xf2f0ea); K.solid(...edgeBox(X, Z, t.r, S, 0.42), 2.2); }
    else if (t.id === 'island') { faces++; const c = L.wood ?? 0x8a6a48; B(-0.42, 0.42, 0.7, 0.75, -0.42, 0.42, c); for (const u of [-0.38, 0.38]) for (const v of [-0.38, 0.38]) B(u - 0.03, u + 0.03, 0, 0.7, v - 0.03, v + 0.03, c); B(-0.36, 0.36, 0.2, 0.23, -0.36, 0.36, c); // a display table, folded or stacked goods in rows
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = tint(K, L), n = 2 + Math.floor(K.r() * 5); for (let k = 0; k < n; k++) B(-0.38 + i * 0.27, -0.16 + i * 0.27, 0.75 + k * 0.034, 0.781 + k * 0.034, -0.38 + j * 0.27, -0.16 + j * 0.27, k % 2 ? q : q.map(v => v * 0.88)); } solidAt(K, X, Z, 0, 0.42, 0.42, 0.75); }
    else if (t.id === 'rack') { faces++; K.cyl(X, Z, 0, 0.03, 0.3, STEEL, 14); K.cyl(X, Z, 0.03, 1.36, 0.02, STEEL, 8); for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = k % 5 ? tint.last : tint(K, L); K.quad(K.G, K.P(X + c * 0.1, Z + s * 0.1, 0.62), K.P(X + c * 0.42, Z + s * 0.42, 0.58), K.P(X + c * 0.4, Z + s * 0.4, 1.28), K.P(X + c * 0.1, Z + s * 0.1, 1.31), K.N(-s, c), q); } K.cyl(X, Z, 1.32, 1.35, 0.34, STEEL, 16); solidAt(K, X, Z, 0, 0.34, 0.34, 1.35); } // a round rail of clothes
    else if (t.id === 'stack') { for (let k = 0; k < 3 + (K.r() * 3 | 0); k++) { const q = (K.r() - 0.5) * 0.05; B(-0.34 + q, 0.34 + q, k * 0.27, k * 0.27 + 0.26, -S + 0.04, -S + 0.6, [0.56 + K.r() * 0.08, 0.44 + K.r() * 0.05, 0.3]); B(-0.05 + q, 0.05 + q, k * 0.27 + 0.262, k * 0.27 + 0.264, -S + 0.04, -S + 0.6, 0xcbb58a); } K.solid(...edgeBox(X, Z, t.r, 0.34, 0.6), 0.9); } } // cartons not put away yet
  return { faces, F };
}
// the box of depth d along a piece's back edge: x0, x1, z0, z1
const edgeBox = (x, z, dir, s, d) => { const S = 0.51; return dir === 0 ? [x - s, x + s, z + S - d, z + S] : dir === 2 ? [x - s, x + s, z - S, z - S + d] : dir === 1 ? [x - S, x - S + d, z - s, z + s] : [x + S - d, x + S, z - s, z + s]; };
function tint(K, L) { const p = L.goods; let c; if (p) { const q = p[Math.floor(K.r() * p.length)]; c = K.rgb(q).map(v => Math.min(1, v * (0.8 + K.r() * 0.4))); } else c = K.hue(K.r(), 0.25 + K.r() * 0.45, 0.3 + K.r() * 0.35); return tint.last = c; }
function goods(K, B, s, y, d, v0, v1, L) { let v = v0 + 0.015; while (v < v1 - 0.05) { const wd = 0.06 + K.r() * 0.12, n = 1 + Math.floor(K.r() * 4), c = tint(K, L), hh = 0.12 + K.r() * 0.17, deep = 0.1 + K.r() * 0.06, bottle = K.r() < (L.bottles ?? 0.2); for (let q = 0; q < n && v + wd < v1; q++, v += wd + 0.006) { if (K.r() < 0.05) continue; B(s < 0 ? -d + 0.015 : d - 0.015 - deep * 2, s < 0 ? -d + 0.015 + deep * 2 : d - 0.015, y, y + hh * (bottle ? 0.72 : 1), v, v + wd, c); if (bottle) B(s * (d - 0.015 - deep) - 0.018, s * (d - 0.015 - deep) + 0.018, y + hh * 0.72, y + hh, v + wd / 2 - 0.018, v + wd / 2 + 0.018, c.map(q2 => q2 * 0.7)); } v += 0.02; } }
