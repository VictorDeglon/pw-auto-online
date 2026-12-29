// The shops' floors, laid out by wave function collapse (src/world/wfc.js): a dining room's tables, chairs and wall benches, a store's shelf runs,
// end displays, islands and racks. Each piece says on its four edges what it needs beside it:
//   a  floor you can walk     o  must have floor beside it (behind a chair, along a shelf)     b  a plain side: floor, or another plain side
//   w  against a wall only    c  a seat's front, m  a table's edge: only the two together     j  the same piece goes on (a long table, a shelf run)     k  a wall bench goes on, or ends at floor or a wall
// A floor counts only if you can walk from the door to every seat and shelf of it.
//   dining(K, { x0, x1, z0, z1, door, keep, look })     store(K, { ... })      K: a room's drawing tools (src/world/interiors.js); keep: [[x0, x1, z0, z1]] already taken
import { collapse } from './wfc.js';
const MEET = { a: 'aobkWGx', o: 'a', b: 'baxWG', w: 'WG', c: 'm', j: 'j', k: 'kaWGx', x: 'xabWG' }; // (W: the room's side walls, G: its glass front; x: something already standing there)

// how much of the room is used, and the pieces you couldn't walk up to from the door
function reached(w, h, at, start, want) {
  const seen = new Uint8Array(w * h), q = []; for (const [x, y] of start) { const t = at(x, y); if (t && t.id === 'floor' && !seen[y * w + x]) { seen[y * w + x] = 1; q.push([x, y]); } }
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = at(x + a, y + b); if (t && t.id === 'floor' && !seen[(y + b) * w + x + a]) { seen[(y + b) * w + x + a] = 1; q.push([x + a, y + b]); } } }
  let n = 0; const bad = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = at(x, y); if (t.id === 'floor') { if (!seen[y * w + x]) bad.push(y * w + x); continue; } for (let k = 0; k < 4; k++) if (t.s[k] === 'o' && !seen[(y + [-1, 0, 1, 0][k]) * w + x + [0, 1, 0, -1][k]]) bad.push(y * w + x); n += want[t.id] || 0; }
  return { v: n, bad };
}
function lay(K, o, size, tiles, want, weight) {
  const { x0, x1, z0, z1, door } = o, keep = [...(o.keep || []), ...(K.keep || [])] /* (K.keep: what the room itself wants left clear) */, w = Math.floor((x1 - x0) / size + 0.01), h = Math.floor((z1 - z0) / size + 0.01); if (w < 2 || h < 2) return null; const ox = (x0 + x1) / 2 - w * size / 2, oz = z0, cx = x => ox + (x + 0.5) * size, cz = y => oz + (y + 0.5) * size, hit = (x, y) => keep.some(q => q[0] < cx(x) + size * 0.42 && q[1] > cx(x) - size * 0.42 && q[2] < cz(y) + size * 0.42 && q[3] > cz(y) - size * 0.42);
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
export function* dining(K, o) {
  // every room has its own beat: which way most of its tables stand, and which rows they fall in
  const L = o.look, across = K.r() < 0.5, p4 = Math.floor(K.r() * 4), p2 = Math.floor(K.r() * 2), beat = (t, x, y) => { const a = ((across ? x : y) + p4) % 4, b = ((across ? y : x) + p2) % 2, one = t.id === 'chair', d = across ? [1, 3] : [2, 0]; if (t.id === 'floor') return a === 3 || b ? 3 : 0.8; if (!one && !t.id.startsWith('table')) return 1;
    if (b && !(t.id !== 'table' && t.id.startsWith('table'))) return 0.12; return one ? (a === 0 && t.r === d[0]) || (a === 2 && t.r === d[1]) ? 5 : 0.12 : a === 1 && t.r % 2 === (across ? 1 : 0) ? 5 : 0.2; };
  const F = lay(K, o, 0.78, SEATS.filter(t => !(o.none || []).includes(t.id)), { chair: 1, bench: 1.15, table: 0.6, tableEnd: 0.8, tableMid: 0.7, plant: 0.4, bin: 0.3 }, (t, x, y, w) => { const by = L.bench && (x < 3 || x > w - 4); return t.id === 'bench' ? 3 * (L.bench ?? 1) : (by ? 1 : beat(t, x, y)) * (t.id === 'tableMid' || t.id === 'tableEnd' ? L.long ?? 0.5 : 1); }); if (!F) return null; yield;
  const S = F.size / 2; let seats = 0, n = 0; for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const t = F.at(x, y), X = F.cx(x), Z = F.cz(y); if (t.id === 'floor' || t.id === 'taken') continue; if (++n % 8 === 0) yield;
    if (t.id === 'chair') { seats++; K.at(X + (K.r() - 0.5) * 0.05, Z + (K.r() - 0.5) * 0.05, t.r + (K.r() - 0.5) * 0.12, () => K.at(0, -0.08, 0, () => K.chair(L.style, L.chairs[(x * 7 + y * 3) % L.chairs.length], L.frame))); } // tucked a little under its table, never quite square to it
    else if (t.id === 'bench') { seats++; K.at(X, Z, t.r, () => { K.booth(F.size, L.seat, L.wood, { pat: L.tuft }); K.solid(-S, S, -S + 0.2, S, 0.47); }); }
    else if (t.id.startsWith('table')) { const l = t.s[(t.r + 3) % 4] === 'j', q = t.s[(t.r + 1) % 4] === 'j'; K.at(X, Z, t.r, () => { if (!l && !q) K.table(L.round ? 0.72 : 0.7, L.round ? 0.72 : 0.7, L.top, { round: L.round, base: L.foot }); else { K.box(l ? -S : -0.34, q ? S : 0.34, 0.718, 0.75, -0.38, 0.38, L.top, { under: true }); if (!(l && q)) for (const b of [-1, 1]) { const e = l ? 0.27 : -0.27; K.box(e - 0.03, e + 0.03, 0, 0.718, b * 0.31 - 0.03, b * 0.31 + 0.03, L.wood); } K.box(l ? -S : -0.27, q ? S : 0.27, 0.64, 0.718, -0.015, 0.015, L.wood); K.solid(-S + 0.05, S - 0.05, -0.34, 0.34, 0.75); } L.set && L.set(K, 0.75, !l && !q); });
      if (L.lamp && ((!l && !q) || !(l && q)) && (x + y) % 2 === 0) K.pendant(X, Z, L.lampY || 1.95, L.lamp, L.lampKind); }
    else if (t.id === 'plant') K.at(X, Z, t.r, () => K.at(0, 0.06, 0, () => K.plant(undefined, 1.2 + K.r() * 0.6, L.pot)));
    else if (t.id === 'bin') K.at(X, Z, t.r, () => K.at(0, S - 0.28, 0, () => K.bin(L.wood))); }
  // the walls over it: pictures, lamps between them, no two alike
  if (L.art) for (const [side, on] of [[0, F.wall.x], [1, F.wall.X]]) { if (!on) continue; let z = 0.6 + K.r() * 0.7, i = 0; while (z < o.z1 - 0.7) { const w = 0.42 + K.r() * 0.5, h = K.r() < 0.6 ? w : w * 1.3; if (z + w > o.z1 - 0.2) break; const taken = K.hung.find(q => q[0] === side && q[1] < z + w && q[2] > z); if (taken) { z = taken[2] + 0.1; continue; } K.at(side ? K.W : 0, z + w / 2, side ? 3 : 1, () => { if (L.sconce && i % 2) K.at(0, -0.4, 0, () => K.at(0, 0, 0, () => K.sconce(1.85))); else K.picture(K.pick(L.art), w, h, 1.78, L.frameC || K.S('walnut', 0x3a281c), i % 3 ? 0.04 : 0); }); z += w + 0.35 + K.r() * 0.9; i++; } }
  return { seats, F };
}

// ---- a store's floor
const GOODS = [
  { id: 'floor', s: ['a', 'a', 'a', 'a'], w: 3 }, { id: 'runEnd', s: ['o', 'o', 'j', 'o'], w: 1, turn: 4 }, { id: 'run', s: ['j', 'o', 'j', 'o'], w: 4, turn: 2 }, // a shelf run: stocked both sides, a display at each end
  { id: 'island', s: ['o', 'o', 'o', 'o'], w: 0.35 }, { id: 'rack', s: ['o', 'o', 'o', 'o'], w: 0.35 }, { id: 'wallbay', s: ['o', 'k', 'w', 'k'], w: 6, turn: 4 }, { id: 'stack', s: ['o', 'b', 'w', 'b'], w: 0.3, turn: 4 },
];
export function* store(K, o) {
  const L = o.look, size = L.size || 1.02, F = lay(K, { ...o, front: 1 }, size, GOODS.filter(t => !(o.none || []).includes(t.id)), { runEnd: 1, run: 1.2, island: 1, rack: 0.9, wallbay: 0.6, stack: 0.3 }, (t, x, y, w, h) => {
    const run = t.id === 'run' || t.id === 'runEnd'; const lane = (x + 1) % (L.lane || 2) !== 0 || x === 0 || x === w - 1, cross = h > 9 && y === (h >> 1); if (run && t.r % 2) return 0; if (run) return lane || cross ? 0 : t.id === 'run' ? 3 : 1; if (t.id === 'floor') return lane ? 1 : cross ? 9 : 0.3; if ((t.id === 'island' || t.id === 'rack') && lane) return 0; if (t.id === 'stack') return 0.5; if (t.id === 'island') return (y < 3 ? 3 : 0.6) * (L.island ?? 1); return t.id === 'rack' ? L.rack ?? 1 : 1; }); if (!F) return null; yield; // (the runs stand in line from the glass inward, a cross aisle halfway down a long room)
  const S = size / 2, H = L.h ?? 1.55; let faces = 0; const signs = new Set();
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const t = F.at(x, y), X = F.cx(x), Z = F.cz(y); if (t.id === 'floor' || t.id === 'taken') continue; yield;
    if (t.id === 'run' || t.id === 'runEnd') { faces += 2; const end = t.id === 'runEnd', e = end ? endDir(t) : 0; // the end's own display takes the last of it
      K.at(X, Z - e * 0.19, 1, () => K.shelving(end ? size - 0.38 : size, H, { both: true, d: 0.42, ...L.stock, nosolid: 1 })); if (end) K.at(X, Z + e * (S - 0.38), e < 0 ? 0 : 2, () => (L.end || (() => K.endcap(0.84, H)))(K)); K.solid(X - 0.42, X + 0.42, Z - S, Z + S, H);
      if (L.aisles && e < 0 && !signs.has(x) && signs.size < 4) { signs.add(x); const n = 'sign.aisle' + signs.size; for (const q of [-0.4, 0.4]) K.tube([[X + q, 2.75, Z], [X + q, K.H - 0.02, Z]], 0.003, K.S('steel', 0xcccccc), 4); K.box(X - 0.5, X + 0.5, 2.28, 2.78, Z - 0.012, Z + 0.012, K.S('plastic', 0x27303a)); K.print(X, 2.53, Z - 0.0135, 0, 0.98, 0.49, K.art(n)); K.print(X, 2.53, Z + 0.0135, 2, 0.98, 0.49, K.art(n)); } }
    else if (t.id === 'wallbay') { faces++; K.at(X, Z, t.r, () => K.at(0, S, 0, () => (L.wallbay ? L.wallbay(K, size) : K.shelving(size, 2.1, { d: 0.42, ...L.stock })))); }
    else if (t.id === 'island') { faces++; K.at(X, Z, 0, () => L.table(K)); }
    else if (t.id === 'rack') { faces++; K.at(X, Z, K.r() * 4, () => L.rail(K)); K.solid(X - 0.36, X + 0.36, Z - 0.36, Z + 0.36, 1.35); }
    else if (t.id === 'stack') K.at(X, Z, t.r, () => K.at(0, S - 0.26, 0, () => (L.stack || K.crateStack)(K))); }
  return { faces, F };
}
// a run's open end looks the way opposite the side it's joined on: -1 the glass, 1 into the room
const endDir = t => t.s[0] === 'j' ? 1 : -1;
