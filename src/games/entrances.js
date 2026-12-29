// The crew garages in Poway: three buildings of their own, one roll-up door per game, each with a hall behind its doors
// and, at the back of it, a second door on the way down. The doors are up: drive in and games.js takes it from there. They're
// shut (and solid) only while the game server can't be reached, but for the regulars: every so often a car comes down the street, turns in, and
// goes down out of sight.
//   buildGarages()            once, after the world is built
//   updateGarages(dt, open)   every frame: open = the crew garages can be used (the game server, or this browser playing alone)
//   shutDoorNear()            in front of a shut door (the games say why)
//   garageTrigger()           -> { g, G, bay } when the player's car is rolling in through a door, else null
//   garageMarks()             markers for both maps
// The buildings: 'race' a pit building with a control tower, 'hide' a brick parking house with a marquee, 'flight' an
// arched hangar. Built with src/world/setkit.js. Local metres: x across the front, z out to the street, y over the ground
// at the middle door; the front wall is at z = 0, the back at z = -D, the second doors at z = -HALL.
// Where the doors are (defs.js) is the server's business too: the buildings fit round them, never the other way.
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { canvasTex, FONT_D, FONT_U, rng } from './kit.js';
import { hang } from '../world/signboard.js';
import { CLS } from '../world/signkit.js';
import { aged } from '../world/ink.js';

export const GAME_COLORS = { flight: '#ffb020', hide: '#ff4fd8', race0: '#3df2ff', race1: '#7dff6a', race2: '#ff5d3d' };
const LABEL = { flight: 'LONG JUMP', hide: 'HIDE & SEEK', race0: 'CIRCUIT', race1: 'CANYON SPRINT', race2: 'SPEEDWAY' };
const D = 22, HALL = 16, DOOR_H = 5.4, BW = DEFS.BAY_W, SEE = 900, NEAR = 95, OUT = 180;
const VISIT = { race: [['sports', 'sports', 'sedan'], 28, 70], hide: [['sedan', 'suv', 'van'], 35, 85], flight: [['pickup', 'pickup', 'suv'], 40, 95] }; // what turns up, and how many seconds apart
const built = [];
let mats = null;
const hex = c => parseInt(c.slice(1), 16);

function materials() {
  if (mats) return mats;
  const { THREE } = ctx;
  const shutter = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8d939b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) { g.fillStyle = '#6d737b'; g.fillRect(0, y, w, 3); g.fillStyle = '#a7adb5'; g.fillRect(0, y + 4, w, 2); } }, [1, 2]);
  const tunnel = canvasTex(512, 512, (g, w, h) => { // the way down past the second door: a ramp into a lit tunnel
    g.fillStyle = '#07080b'; g.fillRect(0, 0, w, h); const vx = w / 2, vy = h * 0.42;
    for (let i = 0; i < 18; i++) { const k = i / 18, a = 1 - k; g.fillStyle = `rgba(255,190,90,${0.85 * a})`; const y = vy + (h - vy) * Math.pow(a, 1.6) * 0.98, s = 14 * a + 1; for (const q of [-1, 1]) g.fillRect(vx + q * (w * 0.42) * Math.pow(a, 1.6) - s / 2, y - s * 0.3, s, s * 0.35); }
    const gr = g.createRadialGradient(vx, vy, 4, vx, vy, w * 0.5); gr.addColorStop(0, 'rgba(255,170,70,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h); g.lineTo(vx - 6, vy + 4); g.lineTo(vx + 6, vy + 4); g.lineTo(w, h); g.stroke();
    g.fillStyle = '#f0b23a'; for (let i = 0; i < 6; i++) { const a = 1 - i / 6, y = vy + (h - vy) * Math.pow(a, 1.6); g.fillRect(vx - 3 * a - 1, y - 8 * a, 6 * a + 2, 12 * a + 1); }
  });
  const chevron = canvasTex(256, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(240,178,58,.9)'; for (let i = 0; i < 3; i++) { const y = h - 70 - i * (h - 60) / 3; g.beginPath(); g.moveTo(w * 0.18, y + 60); g.lineTo(w * 0.5, y); g.lineTo(w * 0.82, y + 60); g.lineTo(w * 0.82, y + 95); g.lineTo(w * 0.5, y + 35); g.lineTo(w * 0.18, y + 95); g.fill(); } });
  mats = {
    shutter: new THREE.MeshStandardMaterial({ map: shutter, roughness: 0.45, metalness: 0.7 }), tunnel: new THREE.MeshBasicMaterial({ map: tunnel, toneMapped: false }),
    chevron: new THREE.MeshBasicMaterial({ map: chevron, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  };
  return mats;
}

// ---------------------------------------------------------------- one building's frame
function frame(G) {
  const n = G.bays.length, W = Math.max(26, n * 9.5 + 8), c = Math.cos(G.face), s = Math.sin(G.face), xs = G.bays.map((_, i) => (i - (n - 1) / 2) * 9.5), yd = ctx.heightAt(G.x, G.z);
  const F = { G, n, W, c, s, xs, yd, solids: [], world: (lx, lz) => [G.x + lx * c + lz * s, G.z - lx * s + lz * c], local: (x, z) => [(x - G.x) * c - (z - G.z) * s, (x - G.x) * s + (z - G.z) * c] };
  F.h = (lx, lz) => ctx.heightAt(...F.world(lx, lz)) - yd; let lo = 1e9, hi = -1e9; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) { const h = F.h(-W / 2 + i * W / 8, -j * D / 6); lo = Math.min(lo, h); hi = Math.max(hi, h); } F.lo = lo - 1.5; F.hi = hi;
  F.wide = lx => xs.some(x => Math.abs(lx - x) < BW / 2 + 0.4); // in front of a door
  F.solid = (x0, z0, x1, z1, y0, y1) => ctx.addPoly([...F.world(x0, z1), ...F.world(x1, z1), ...F.world(x1, z0), ...F.world(x0, z0)], yd + y0, yd + y1);
  return F;
}
// a floor or a painted strip that lies on the ground, corners in local metres, a lift over it
function lay(F, B, m, x0, x1, z0, z1, lift, col) {
  const nx = Math.max(1, Math.round((x1 - x0) / 3)), nz = Math.max(1, Math.round((z1 - z0) / 3)), p = (i, j) => { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; return [x, F.h(x, z) + lift, z]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = p(i, j + 1), b = p(i + 1, j + 1), c = p(i + 1, j), d = p(i, j); B.sheet(m, a, b, c, d, col, [a[0], -a[2], b[0], -b[2], c[0], -c[2], d[0], -d[2]]); }
}
const board = (K, g, draw, w, h, x, y, z, ry = 0, glow = 0, px = Math.min(200, 1500 / Math.max(w, h))) => { const q = K.sign((c, W, H) => { draw(c, W, H); aged(c, W, H, { age: 0.4, seed: 1 + Math.abs(x * 7 + y * 3) }); }, w, h, px, glow); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return q; };
// the names: src/world/signboard.js. bg null: letters by themselves, off the wall; glow: a lit cabinet, else painted steel
const name = (g, a, bg, fg, w, h, x, y, z, ry = 0, { glow = 0, font = 'poster', age = 0.35 } = {}) => { const q = hang(ctx.THREE, { w, h, seed: (Math.abs(x) * 0.618 + y * 0.37) % 1, age, cls: glow ? CLS.plastic : CLS.enamel, lit: glow, bolts: bg && !glow ? 2 : 0, gap: 0.012, fonts: [font, 'tall'] }, (s, deep) => {
  if (bg) s.plate({ bg, r: 0.03, line: fg, bi: h * 0.05, bw: glow ? 0 : h * 0.016, back: false }); const big = a[1] ? h * 0.4 : h * 0.56, o = { font, cap: big, y: a[1] ? h * 0.42 : (h - big) / 2, max: w * 0.9, col: fg };
  if (bg) s.text(a[0], { ...o, lit: glow }); else deep.text(a[0], { ...o, as: 'channel', depth: 0.05, dz: 0.06, ret: '#20242a' }); if (a[1]) s.text(a[1], { font: 'tall', cap: h * 0.15, y: h * 0.16, max: w * 0.84, col: fg, sp: 0.1 }); }); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return q; };
const neon = (g, t, col, w, h, x, y, z, ry = 0) => { const q = hang(ctx.THREE, { w, h, seed: 0.4, age: 0.2, cls: CLS.plastic, lit: 1, fonts: ['yellow'] }, (s, deep) => deep.text(t, { font: 'yellow', cap: h * 0.5, y: h * 0.25, max: w * 0.9, col, as: 'neon', dz: 0.05 })); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return q; };
const checks = (c, w, h) => { const k = h / 2, n = Math.round(w / k); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#15171b' : '#f3f1ea'; c.fillRect(i * w / n, j * k, w / n + 1, k); } };
const tyres = (B, m, x, z, y, n, r = 0.33, c = 0x1b1c1e) => { for (let i = 0; i < n; i++) B.lathe(m, x, y + i * 0.23, z, [[r * 0.62, 0], [r * 0.95, 0.02], [r, 0.07], [r, 0.15], [r * 0.95, 0.2], [r * 0.62, 0.22]], c, 14); };

// ---------------------------------------------------------------- the three outsides. Each: walls from the ground up to `top`, with the doors left open
function walls(F, B, m, col, top, o = {}) { // the box every one of them starts from: front (doorways cut), sides, back; what stops you
  const { W, lo, xs } = F, t = 0.4, holes = xs.map(x => [x - BW / 2, x + BW / 2, lo, DOOR_H]); B.wall(m, 'x', -W / 2, W / 2, lo, top, -t, 0, [...holes, ...(o.front || [])], col); for (const s of [-1, 1]) B.wall(m, 'z', -D, -t, lo, top, s > 0 ? W / 2 - t : -W / 2, s > 0 ? W / 2 : -W / 2 + t, o.side || [], col); B.wall(m, 'x', -W / 2 + t, W / 2 - t, lo, top, -D, -D + t, [], col);
  const e = [-W / 2, ...xs.flatMap(x => [x - BW / 2, x + BW / 2]), W / 2]; for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > 0.05) F.solid(e[i], -t, e[i + 1], 0, lo, top); for (const x of xs) F.solid(x - BW / 2, -t, x + BW / 2, 0, DOOR_H, top); for (const s of [-1, 1]) F.solid(s > 0 ? W / 2 - t : -W / 2, -D, s > 0 ? W / 2 : -W / 2 + t, 0, lo, top); F.solid(-W / 2, -D, W / 2, -D + t, lo, top);
  for (const x of xs) for (const s of [-1, 1]) { const px = x + s * (BW / 2 + 0.22); B.box('iron', px - 0.09, px + 0.09, F.h(px, 0.35), F.h(px, 0.35) + 1.1, 0.26, 0.44, 0xe0a92c); F.solid(px - 0.12, 0.2, px + 0.12, 0.5, lo, F.hi + 1.1); } // posts that guard the door jambs
}
const OUTSIDE = {
  race(F, B, g, K) { // white panels over a charcoal base, a glass tower at one end, a roof that reaches out over the pit lane
    const { W, lo, xs } = F, top = 8.2, tx0 = -W / 2, tx1 = tx0 + 5.4, TT = 14.6; walls(F, B, 'stucco', 0xe9e7e0, top); B.box('roof', tx1, W / 2 - 0.4, top - 0.5, top - 0.32, -D + 0.4, -0.4, 0xb9b5ab);
    for (let x = tx1; x < W / 2 - 1; x += 3.6) B.box('paint', x - 0.02, x + 0.02, DOOR_H + 0.9, top, 0, 0.012, 0xa7a49b); for (const x of xs) { const q = xs.indexOf(x), c = hex(GAME_COLORS[F.G.bays[q]]); B.box('trim', x - BW / 2 - 0.45, x - BW / 2, lo, DOOR_H + 0.45, 0, 0.16, 0x23272c); B.box('trim', x + BW / 2, x + BW / 2 + 0.45, lo, DOOR_H + 0.45, 0, 0.16, 0x23272c); B.box('trim', x - BW / 2, x + BW / 2, DOOR_H, DOOR_H + 0.45, 0, 0.16, 0x23272c); B.box('glow', x - BW / 2, x + BW / 2, DOOR_H + 0.02, DOOR_H + 0.09, 0.16, 0.19, c); }
    // the tower: three floors of glass over the entrance end, a deck round the top
    B.box('trim', tx0 - 0.1, tx1 + 0.1, top, TT, -6.6, 0.1, 0x23272c); for (const y of [top + 0.5, top + 3.4]) { B.box('dark', tx0 - 0.16, tx1 + 0.16, y, y + 2.5, -6.66, 0.18, 0x27414c); for (let i = 0; i <= 5; i++) { const x = tx0 - 0.17 + i * (tx1 - tx0 + 0.34) / 5; B.box('trim', x - 0.035, x + 0.035, y, y + 2.5, 0.16, 0.22, 0xd9d9d4); } for (let i = 0; i <= 6; i++) { const z = -6.64 + i * 6.8 / 6; for (const x of [tx0 - 0.19, tx1 + 0.13]) B.box('trim', x, x + 0.06, y, y + 2.5, z - 0.035, z + 0.035, 0xd9d9d4); } }
    B.box('trim', tx0 - 0.9, tx1 + 0.9, TT, TT + 0.3, -7.4, 1.0, 0xe9e7e0); B.box('cast', tx0 - 0.8, tx1 + 0.8, top + 3.02, top + 3.16, -7.2, 0.9, 0xb9b5ab); for (const [a, b] of [[[tx0 - 0.75, 0.85], [tx1 + 0.75, 0.85]], [[tx1 + 0.75, 0.85], [tx1 + 0.75, -7.1]], [[tx0 - 0.75, 0.85], [tx0 - 0.75, -7.1]]]) { for (const y of [3.7, 4.2]) B.rod('steel', [a[0], top + y, a[1]], [b[0], top + y, b[1]], 0.025, 0xdcdedf, 6); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.round(L / 1.3); for (let i = 0; i <= k; i++) { const x = a[0] + (b[0] - a[0]) * i / k, z = a[1] + (b[1] - a[1]) * i / k; B.rod('steel', [x, top + 3.16, z], [x, top + 4.2, z], 0.02, 0xdcdedf, 5); } }
    B.rod('steel', [tx0 + 1.2, TT + 0.3, -4], [tx0 + 1.2, TT + 4.2, -4], 0.05, 0xdcdedf, 7, 0.02); for (let i = 0; i < 3; i++) B.box('steel', tx0 + 0.7, tx0 + 1.7, TT + 1.6 + i * 0.8, TT + 1.63 + i * 0.8, -4.02, -3.98, 0xdcdedf); name(g, ['KIRKHAM'], null, '#23272c', 4.6, 0.85, (tx0 + tx1) / 2, top - 1.35, 0.03); board(K, g, checks, 5.4, 0.7, (tx0 + tx1) / 2, top - 0.42, 0.03);
    // the roof over the pit lane, on trusses
    const cz = 5.6, y1 = top + 0.35, y2 = top + 1.25; B.sheet('rib', [tx1 + 0.4, y1, 0], [W / 2 + 0.6, y1, 0], [W / 2 + 0.6, y2, cz], [tx1 + 0.4, y2, cz], 0xdcdedb); B.sheet('rib', [tx1 + 0.4, y2 + 0.14, cz], [W / 2 + 0.6, y2 + 0.14, cz], [W / 2 + 0.6, y1 + 0.14, 0], [tx1 + 0.4, y1 + 0.14, 0], 0xc3302a); B.box('trim', tx1 + 0.4, W / 2 + 0.6, y2 - 0.12, y2 + 0.3, cz, cz + 0.08, 0xc3302a); for (const x of [tx1 + 0.5, ...[0, 1, 2].map(i => tx1 + 5.6 + i * 8.1), W / 2 + 0.4]) { B.rod('steel', [x, y1 - 0.06, 0], [x, y2 - 0.08, cz - 0.1], 0.07, 0xe9e7e0, 7); B.rod('steel', [x, y1 - 1.7, 0.02], [x, y2 - 0.5, cz * 0.72], 0.055, 0xe9e7e0, 7); for (let i = 1; i < 5; i++) { const k = i / 5 * 0.72, z = cz * k; B.rod('steel', [x, y1 - 0.06 + (y2 - y1) * k, z], [x, y1 - 1.7 + (y2 - 0.5 - y1 + 1.7) * i / 5, z], 0.03, 0xe9e7e0, 5); } }
    for (let i = 0; i < 6; i++) { const x = tx1 + 2.6 + i * 4.8; B.box('glow', x - 0.7, x + 0.7, y1 + 0.42, y1 + 0.45, 2.6, 2.78, 0xf7f3e2); }
    { const mx = (tx1 + W / 2) / 2, z = cz - 0.3; name(g, ['KIRKHAM RACEWAY', 'THREE COURSES · DRIVE IN'], '#c3302a', '#f7f3ea', 15.5, 2.1, mx, top + 2.95, z + 0.03, 0, { glow: 1 }); B.box('trim', mx - 7.9, mx + 7.9, top + 1.8, top + 4.1, z - 0.17, z, 0x23272c); // on the pit roof's front edge (behind it, against the wall, the roof hid it from the street)
      for (const s of [-6.5, -2.2, 2.2, 6.5]) { B.rod('steel', [mx + s, top + 1.2, z - 0.1], [mx + s, top + 1.9, z - 0.1], 0.06, 0x8d9296, 6); B.rod('steel', [mx + s, top + 0.88, z - 2.5], [mx + s, top + 3.7, z - 0.17], 0.045, 0x8d9296, 6); } }
    F.G.bays.forEach((b, i) => { name(g, [LABEL[b]], '#15171b', GAME_COLORS[b], BW - 0.6, 0.95, xs[i], DOOR_H + 1.15, 0.05, 0, { glow: 1 }); name(g, [String(i + 1)], null, '#23272c', 1.1, 1.5, xs[i] + BW / 2 + 1.25, 3.4, 0.005); });
    // tyre walls between the lanes
    for (const [i, x] of [xs[0] - BW / 2 - 1.25, (xs[0] + xs[1]) / 2, (xs[1] + xs[2]) / 2, xs[2] + BW / 2 + 1.25].entries()) for (let k = 0; k < 4; k++) { const z = 1.1 + k * 0.7, y = F.h(x, z); tyres(B, 'rubber', x, z, y, 4, 0.33, (i + k) % 2 ? 0xe7e4db : 0xb32c25); if (!k) F.solid(x - 0.36, 0.7, x + 0.36, 3.6, lo, F.hi + 0.95); }
  },
  hide(F, B, g, K) { // a brick parking house: piers that step up to the middle, steel windows, a marquee, a tank on the roof
    const { W, lo } = F, top = 9.4, wn = []; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s * (5.8 + i * 3.6); wn.push([x - 1.35, x + 1.35, 5.9, 8.4]); wn.push([x - 1.35, x + 1.35, 1.6, 4.4]); } wn.push([-3.2, -0.6, 6.9, 8.6], [0.6, 3.2, 6.9, 8.6]); const sd = [[-19, -15.6, 5.9, 8.4], [-13.8, -10.4, 5.9, 8.4], [-8.6, -5.2, 5.9, 8.4]];
    walls(F, B, 'brick', 0xffffff, top, { front: wn, side: sd }); F.panes = wn.filter(w => w[3] < 5); B.box('roof', -W / 2 + 0.4, W / 2 - 0.4, top - 0.7, top - 0.5, -D + 0.4, -0.4, 0x8f8a80); const pane = (x0, x1, y0, y1, z) => { B.box('dark', x0, x1, y0, y1, z - 0.02, z, 0x33454a); for (let k = 0, n = 4; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; B.box('iron', x - 0.025, x + 0.025, y0, y1, z, z + 0.05, 0x2f3a34); } for (let k = 0; k <= 4; k++) { const y = y0 + (y1 - y0) * k / 4; B.box('iron', x0, x1, y - 0.025, y + 0.025, z, z + 0.05, 0x2f3a34); } B.box('cast', x0 - 0.12, x1 + 0.12, y0 - 0.16, y0, z + 0.02, 0.1, 0xc9bfab); };
    for (const w of wn) pane(...w, -0.24); for (const s of [-1, 1]) for (const w of sd) { const x = s * (W / 2 - 0.2); B.box('dark', x - 0.02, x + 0.02, w[2], w[3], w[0], w[1], 0x33454a); for (let k = 0; k <= 4; k++) { const z = w[0] + (w[1] - w[0]) * k / 4, y = w[2] + (w[3] - w[2]) * k / 4; B.box('iron', x - 0.04, x + 0.04, w[2], w[3], z - 0.025, z + 0.025, 0x2f3a34); B.box('iron', x - 0.04, x + 0.04, y - 0.025, y + 0.025, w[0], w[1], 0x2f3a34); } }
    for (const [x, h] of [[-W / 2 + 0.35, top + 0.5], [-7.6, top + 1.1], [-4.1, top + 2.6], [4.1, top + 2.6], [7.6, top + 1.1], [W / 2 - 0.35, top + 0.5]]) { B.box('brick', x - 0.38, x + 0.38, lo, h, 0, 0.3, 0xe2d2c2); B.box('cast', x - 0.46, x + 0.46, h, h + 0.22, -0.1, 0.38, 0xd8cdb8); B.prism('cast', [[x - 0.3, h + 0.22], [x + 0.3, h + 0.22], [x, h + 0.75]], 'z', -0.02, 0.3, 0xd8cdb8); }
    B.box('brick', -4.1, 4.1, top, top + 1.9, -0.4, 0, 0xffffff); B.box('cast', -4.1, 4.1, top + 1.9, top + 2.1, -0.46, 0.08, 0xd8cdb8); for (const s of [-1, 1]) { B.box('brick', s > 0 ? 4.1 : -7.6, s > 0 ? 7.6 : -4.1, top, top + 0.6, -0.4, 0, 0xffffff); B.box('cast', s > 0 ? 4.1 : -7.6, s > 0 ? 7.6 : -4.1, top + 0.6, top + 0.78, -0.46, 0.08, 0xd8cdb8); B.box('cast', s > 0 ? 7.6 : -W / 2, s > 0 ? W / 2 : -7.6, top, top + 0.16, -0.46, 0.08, 0xd8cdb8); }
    // the marquee over the way in, ringed with bulbs
    B.box('trim', -4.6, 4.6, DOOR_H + 0.15, DOOR_H + 1.35, 0, 2.6, 0x7c2230); B.box('trim', -4.7, 4.7, DOOR_H + 1.35, DOOR_H + 1.45, 0, 2.7, 0xd9b45a); B.box('trim', -4.7, 4.7, DOOR_H + 0.05, DOOR_H + 0.15, 0, 2.7, 0xd9b45a); for (let i = 0; i < 24; i++) { const x = -4.5 + i * 9 / 23; for (const y of [DOOR_H + 0.27, DOOR_H + 1.24]) B.ball('glow', x, y, 2.63, 0.055, 0xffdf9a, 6); } for (let i = 0; i < 6; i++) for (const s of [-1, 1]) B.ball('glow', s * 4.63, DOOR_H + 0.27 + (i % 2) * 0.97, 0.3 + Math.floor(i / 2) * 1.05, 0.055, 0xffdf9a, 6); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) B.ball('glow', -3.6 + i * 1.8, DOOR_H + 0.05, 0.5 + j * 0.8, 0.05, 0xffe7b4, 6);
    for (const s of [-4.2, 4.2]) B.rod('iron', [s, DOOR_H + 1.4, 2.4], [s, top + 0.4, 0.1], 0.03, 0x2b2f33, 6); name(g, ['HIDE & SEEK', 'MIDTOWN CREW'], '#f4efe0', '#7c2230', 8.2, 0.86, 0, DOOR_H + 0.755, 2.61, 0, { glow: 1, font: 'slab' });
    // the blade sign
    { const x = W / 2 - 1.6; B.box('trim', x - 0.17, x + 0.17, 4.9, 11.6, 0.3, 1.7, 0x7c2230); for (const y of [5.4, 8.2, 11]) B.rod('iron', [x, y, 0], [x, y, 0.35], 0.05, 0x2b2f33, 6); for (const s of [-1, 1]) board(K, g, (c, w, h) => { c.fillStyle = '#7c2230'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff9be6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${w * 0.86}px ${FONT_D}`; [...'CREW'].forEach((l, i) => c.fillText(l, w / 2, h * (0.15 + i * 0.235))); }, 1.2, 6.3, x + s * 0.18, 8.25, 1.0, s * Math.PI / 2, 1.3); }
    // the fire escape
    { const x0 = -W / 2 + 1.3, x1 = -7.9; for (const y of [5.3]) { B.box('iron', x0, x1, y, y + 0.05, 0.3, 1.5, 0x2b2f33); for (const h of [0.5, 1.0]) { B.rod('iron', [x0, y + h, 1.48], [x1, y + h, 1.48], 0.018, 0x2b2f33, 5); for (const x of [x0, x1]) B.rod('iron', [x, y + h, 0.3], [x, y + h, 1.48], 0.018, 0x2b2f33, 5); } for (let i = 0; i <= 8; i++) { const x = x0 + (x1 - x0) * i / 8; B.rod('iron', [x, y, 1.48], [x, y + 1, 1.48], 0.012, 0x2b2f33, 4); } for (const x of [x0 + 0.3, x1 - 0.3]) B.rod('iron', [x, y - 0.9, 0.3], [x, y, 1.4], 0.025, 0x2b2f33, 5); } for (const q of [0, 0.55]) B.rod('iron', [x0 + 0.5 + q, 2.6, 1.55], [x0 + 0.5 + q, 6.2, 1.55], 0.02, 0x2b2f33, 5); for (let i = 0; i < 9; i++) B.rod('iron', [x0 + 0.5, 2.7 + i * 0.32, 1.55], [x0 + 1.05, 2.7 + i * 0.32, 1.55], 0.012, 0x2b2f33, 4); }
    // the water tank
    { const x = 6.6, z = -12, y = top - 0.5; for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) { B.rod('iron', [x + a, y, z + b], [x + a * 0.9, y + 2.9, z + b * 0.9], 0.07, 0x4a4238, 6); } for (const [a, b, c, d] of [[-1.1, -1.1, 1.1, -1.1], [1.1, -1.1, 1.1, 1.1], [1.1, 1.1, -1.1, 1.1], [-1.1, 1.1, -1.1, -1.1]]) B.rod('iron', [x + a, y + 0.2, z + b], [x + c * 0.9, y + 2.8, z + d * 0.9], 0.025, 0x4a4238, 5); B.post('planks', x, z, y + 2.9, y + 5.9, 1.65, 0x8a6a4c, 22, 1.55); for (const h of [3.1, 4.0, 4.9, 5.7]) B.post('iron', x, z, y + h, y + h + 0.06, 1.68 - (h - 2.9) * 0.033, 0x3a3f42, 22); B.lathe('iron', x, y + 5.9, z, [[1.8, 0], [0.9, 0.7], [0.08, 1.15]], 0x4f5a55, 22); }
    // the mural down the side: the hills at dusk, a car tucked behind an oak
    board(K, g, (c, w, h) => { const R = rng(31), s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2b2a55'); s.addColorStop(0.45, '#b3476a'); s.addColorStop(0.72, '#f0a254'); s.addColorStop(1, '#f6d08a'); c.fillStyle = s; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(w * 0.68, h * 0.6, h * 0.2, 0, 7); c.fill(); for (const [y, a, col] of [[0.62, 0.16, '#7c3b63'], [0.72, 0.12, '#4d2c52'], [0.82, 0.09, '#2c2140']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 40; i++) c.lineTo(w * i / 40, h * (y - a * Math.sin(i * 0.31 + y * 9) * 0.6 - a * R() * 0.12)); c.lineTo(w, h); c.fill(); } const ox = w * 0.24; c.fillStyle = '#171226'; c.fillRect(ox - h * 0.025, h * 0.5, h * 0.05, h * 0.42); for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(ox + (R() - 0.5) * h * 0.75, h * (0.42 + (R() - 0.5) * 0.3), h * (0.07 + R() * 0.07), 0, 7); c.fill(); } const cx = ox + h * 0.16, cy = h * 0.88; c.fillStyle = '#ff4fd8'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - h * 0.1); c.lineTo(cx + h * 0.16, cy - h * 0.12); c.lineTo(cx + h * 0.26, cy - h * 0.21); c.lineTo(cx + h * 0.5, cy - h * 0.21); c.lineTo(cx + h * 0.6, cy - h * 0.11); c.lineTo(cx + h * 0.72, cy - h * 0.08); c.lineTo(cx + h * 0.72, cy); c.fill(); c.fillStyle = '#171226'; for (const q of [0.16, 0.57]) { c.beginPath(); c.arc(cx + h * q, cy, h * 0.065, 0, 7); c.fill(); } }, 13, 4.6, -W / 2 - 0.03, 2.95, -11.5, -Math.PI / 2, 0, 72);
  },
  flight(F, B, g, K) { // a hangar: a barrel roof on ribs, a painted front, a kicker on the grass beside it aimed at the sky
    const { W, lo } = F, base = DOOR_H + 0.7, rise = 4.6, N = 18, arc = i => { const a = Math.PI * i / N; return [-Math.cos(a) * (W / 2), base + Math.sin(a) * rise]; }; F.panes = [[-11.6, -5.4, 1.5, 3.9], [5.4, 11.6, 1.5, 3.9]]; walls(F, B, 'rib', 0xd9d4c4, base, { front: F.panes });
    for (const s of [-1, 1]) { const x0 = s > 0 ? 5.4 : -11.6; B.box('dark', x0, x0 + 6.2, 1.5, 3.9, -0.24, -0.22, 0x3a4c52); for (let i = 0; i <= 5; i++) B.box('trim', x0 + i * 1.24 - 0.035, x0 + i * 1.24 + 0.035, 1.5, 3.9, -0.22, 0.03, 0x2f5a6b); for (const y of [1.5, 2.7, 3.9]) B.box('trim', x0 - 0.05, x0 + 6.25, y - 0.05, y + 0.05, -0.22, 0.05, 0x2f5a6b); }
    const fan = [[W / 2, base]]; for (let i = N; i >= 0; i--) fan.push(arc(i)); fan.shift(); for (const [z0, z1] of [[-0.4, 0], [-D, -D + 0.4]]) B.prism('rib', fan, 'z', z0, z1, 0xd9d4c4); // the curved ends
    for (let i = 0; i < N; i++) { const p = arc(i), q = arc(i + 1), k = 1.028, o = v => [v[0] * k, base + (v[1] - base) * k + 0.05]; const P = o(p), Q = o(q); B.sheet('corr', [P[0], P[1], 0.7], [Q[0], Q[1], 0.7], [Q[0], Q[1], -D - 0.5], [P[0], P[1], -D - 0.5], 0x7f8f93); B.sheet('corr', [p[0], p[1], -D - 0.5], [q[0], q[1], -D - 0.5], [q[0], q[1], 0.7], [p[0], p[1], 0.7], 0xb9b6a8); B.sheet('trim', [p[0], p[1], 0.7], [q[0], q[1], 0.7], [Q[0], Q[1], 0.7], [P[0], P[1], 0.7], 0x2f5a6b); B.sheet('trim', [q[0], q[1], -D - 0.5], [p[0], p[1], -D - 0.5], [P[0], P[1], -D - 0.5], [Q[0], Q[1], -D - 0.5], 0x2f5a6b); }
    board(K, g, (c, w, h) => { c.fillStyle = '#e6dcc2'; c.fillRect(0, 0, w, h); c.fillStyle = '#e08a2c'; c.beginPath(); c.arc(w / 2, h * 1.02, h * 0.92, Math.PI, 0); c.fill(); c.fillStyle = '#2f5a6b'; c.beginPath(); c.moveTo(w * 0.2, h); c.quadraticCurveTo(w * 0.5, h * 0.98, w * 0.64, h * 0.42); c.lineTo(w * 0.7, h * 0.46); c.lineTo(w * 0.7, h); c.fill(); c.save(); c.translate(w * 0.76, h * 0.24); c.rotate(-0.5); c.fillStyle = '#23272c'; c.fillRect(-h * 0.17, -h * 0.05, h * 0.34, h * 0.08); c.fillRect(-h * 0.09, -h * 0.12, h * 0.17, h * 0.08); for (const q of [-0.1, 0.1]) { c.beginPath(); c.arc(h * q, h * 0.045, h * 0.04, 0, 7); c.fill(); } c.restore(); }, 7.2, 3.4, 0, base + 2.35, 0.03); name(g, ['LAKESIDE JUMP CLUB'], null, '#2f5a6b', 11.5, 0.95, 0, DOOR_H + 0.42, 0.122, 0, { age: 0.6 }); B.box('trim', -5.9, 5.9, DOOR_H + 0.02, DOOR_H + 0.86, 0, 0.12, 0xf1ead8);
    B.box('glow', -BW / 2, BW / 2, DOOR_H - 0.1, DOOR_H - 0.03, 0.02, 0.06, hex(GAME_COLORS.flight)); for (const s of [-1, 1]) { B.box('trim', s > 0 ? BW / 2 : -BW / 2 - 0.35, s > 0 ? BW / 2 + 0.35 : -BW / 2, lo, DOOR_H + 0.02, 0, 0.12, 0x2f5a6b); }
    // the windsock
    { const x = W / 2 - 0.9, z = -2, y = base; B.rod('steel', [x, y, z], [x, y + 5.6, z], 0.05, 0xe4e4de, 7); const c = [0xe06a2c, 0xf3efe4]; let p = [x + 0.12, y + 5.4, z + 0.02], r = 0.34; for (let i = 0; i < 6; i++) { const q = [p[0] + 0.42, p[1] - 0.05 - i * 0.025, p[2] + 0.12], r2 = r * 0.88; B.rod('felt', p, q, r, c[i % 2], 12, r2, i === 5); p = q; r = r2; } }
    // the old kicker, planks on a timber frame, to the side of the driveway
    { const x0 = -W / 2 - 0.2, x1 = x0 + 3.6, L = 7.5, H = 2.7, n = 10, z0 = 9.4, f = k => H * Math.pow(k, 1.7), y = F.h((x0 + x1) / 2, 5); if (F.h(x0, 9) < 3 && !F.wide(x1)) { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, za = z0 - a * L, zb = z0 - b * L; B.sheet('planks', [x0, y + f(a) + 0.04, za], [x1, y + f(a) + 0.04, za], [x1, y + f(b) + 0.04, zb], [x0, y + f(b) + 0.04, zb], 0xc39a63); B.sheet('planks', [x0, y + f(b), zb], [x1, y + f(b), zb], [x1, y + f(a), za], [x0, y + f(a), za], 0x8a6a42); if (i % 2) for (const x of [x0 + 0.1, x1 - 0.1]) { B.rod('wood', [x, y - 1, zb], [x, y + f(b), zb], 0.07, 0x8a6238, 4); if (i > 3) B.rod('wood', [x, y + 0.05, zb + 1.4], [x, y + f(b) - 0.1, zb], 0.05, 0x8a6238, 4); } } for (const s of [x0, x1]) { const q = [[s, y + 0.04, z0]]; for (let i = 1; i <= n; i++) q.push([s, y + f(i / n) + 0.05, z0 - i / n * L]); for (let i = 0; i < n; i++) B.rod('wood', q[i], q[i + 1], 0.06, 0xe08a2c, 4); } F.solid(x0, z0 - L - 0.1, x1, z0 - L * 0.45, lo, y + H); } }
  },
};

// ---------------------------------------------------------------- the three halls
const INSIDE = {
  race(F, B, g, K) { // pit boxes: painted lanes, tool walls, tyre racks, a timing desk
    const { W, xs } = F, z0 = -HALL + 0.3, z1 = -0.4, H = 7.5; shellIn(F, B, 0xe4e2dc, H, 0x2a2f35, ['in:epoxy', 0xb4b8ba]); F.G.bays.forEach((b, i) => { const x = xs[i], c = hex(GAME_COLORS[b]); for (const s of [-1, 1]) lay(F, B, 'in:paint', x + s * 3.25 - 0.08, x + s * 3.25 + 0.08, z0, z1, 0.055, c); for (let k = 0; k < 4; k++) for (let j = 0; j < 8; j++) if ((k + j) % 2) lay(F, B, 'in:paint', x - 3.1 + j * 0.775, x - 3.1 + (j + 1) * 0.775, -1.5 - k * 0.4 - 0.4, -1.5 - k * 0.4, 0.055, 0x1a1c1f); for (const s of [-1.6, 1.6]) B.box('glow', x + s - 0.08, x + s + 0.08, H - 0.45, H - 0.38, z0 + 1, z1 - 1, 0xf6f4e8); for (let z = z0 + 1.4; z < z1; z += 3.2) for (const s of [-1.6, 1.6]) B.rod('in:iron', [x + s, H - 0.38, z], [x + s, H, z], 0.01, 0x2b2f33, 4); });
    for (const x of [(xs[0] + xs[1]) / 2, (xs[1] + xs[2]) / 2]) { const y = F.h(x, -8); B.box('in:paint', x - 0.06, x + 0.06, y - 0.3, 3.2, z0 + 2.5, z1 - 3.5, 0x2a2f35); B.box('in:trim', x - 0.08, x + 0.08, 3.2, 3.26, z0 + 2.5, z1 - 3.5, 0xc3302a); F.solid(x - 0.5, z0 + 2.5, x + 0.5, z1 - 3.5, F.lo, y + 3.2); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { const z = -5.6 - k * 2.6, q = x + s * 0.3; chest(B, q, y, z, [0xb32c25, 0x20242a, 0x2c5a8a][k], s); } for (let k = 0; k < 9; k++) { const z = -5 - k * 0.75; B.rod('in:chrome', [x + s * 0.075, 2.1 - (k % 3) * 0.12, z], [x + s * 0.075, 2.5, z], 0.012, 0xcfd3d6, 5); } } }
    // racks of tyres down the far wall
    { const x = W / 2 - 0.8, y = F.h(x, -8); for (let k = 0; k < 3; k++) { const h = y + 0.25 + k * 0.95; for (const q of [-0.32, 0.32]) B.box('in:iron', x + q - 0.03, x + q + 0.03, h, h + 0.05, z0 + 1.6, z1 - 2, 0xc3302a); for (let i = 0; i < 28; i++) { const z = z0 + 1.85 + i * 0.4; if (z > z1 - 2.2) break; B.rod('in:rubber', [x, h + 0.38, z - 0.14], [x, h + 0.38, z + 0.14], 0.34, 0x1d1e20, 14); for (const e of [-0.145, 0.145]) B.rod('in:steel', [x, h + 0.38, z + e - 0.004], [x, h + 0.38, z + e + 0.004], 0.2, i % 3 ? 0xb9bdc0 : 0xd2a83c, 12); } } for (let z = z0 + 1.6; z < z1 - 1.8; z += 2.9) for (const q of [-0.36, 0.36]) B.box('in:iron', x + q - 0.03, x + q + 0.03, y - 0.2, y + 3.0, z - 0.03, z + 0.03, 0x2a2f35); F.solid(x - 0.42, z0 + 1.5, W / 2, z1 - 1.9, F.lo, y + 3); }
    // the timing desk under the tower
    { const x = -W / 2 + 0.45, y = F.h(x + 1, -8); B.box('in:wood', x, x + 0.9, y + 0.86, y + 0.92, -12, -4, 0x3a3f45); B.box('in:paint', x, x + 0.8, y - 0.2, y + 0.86, -11.9, -4.1, 0xe9e7e0); for (let i = 0; i < 5; i++) { const z = -11.2 + i * 1.6; B.box('in:paint', x + 0.3, x + 0.35, y + 1.12, y + 1.68, z - 0.5, z + 0.5, 0x15171b); B.box('glow', x + 0.35, x + 0.354, y + 1.16, y + 1.64, z - 0.46, z + 0.46, [0x2f6f9a, 0x35694a, 0x8a5a2a][i % 3]); B.box('in:rubber', x + 0.5, x + 0.72, y + 0.92, y + 0.945, z - 0.24, z + 0.24, 0x1b1d20); } F.solid(x, -12, x + 0.9, -4, F.lo, y + 1.7); board(K, g, (c, w, h) => { c.fillStyle = '#0d1014'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.font = `600 ${h * 0.11}px ${FONT_U}`; const R = rng(5); ['ROADRUNNER', 'TUMBLEWEED', 'IRON HORSE', 'SAGEBRUSH', 'DUST DEVIL', 'LONE PINE'].forEach((n, i) => { const y0 = h * (0.12 + i * 0.152); c.textAlign = 'left'; c.fillStyle = i ? '#e9e4d6' : '#ffb020'; c.fillText(`${i + 1}   ${n}`, w * 0.06, y0); c.textAlign = 'right'; c.fillText(`1:${(18 + i * 0.7 + R() * 0.4).toFixed(2)}`, w * 0.94, y0); }); }, 5.4, 2.4, -W / 2 + 0.44, 4.4, -8, Math.PI / 2, 1.1); }
    board(K, g, checks, W - 1.4, 0.8, 0, H - 0.75, z0 + 0.06);
  },
  hide(F, B, g, K) { // a parking house: round columns with bright bands, bays full of covered cars, arrows, a booth
    const { W } = F, z0 = -HALL + 0.3, z1 = -0.4, H = 5.9; shellIn(F, B, 0xd8d2c4, H, 0x8f8a7e, ['in:concrete', 0xa9a498]); for (const s of [-1, 1]) { lay(F, B, 'in:paint', s * 3.6 - 0.07, s * 3.6 + 0.07, z0, z1, 0.055, 0xf0c33a); for (const z of [-3.6, -8.2, -12.8]) { const x = s * 4.3, y = F.h(x, z); B.post('in:cast', x, z, y - 0.3, H, 0.32, 0xcfc9bb, 18); B.post('in:paint', x, z, y + 0.5, y + 1.3, 0.33, s > 0 ? 0xff4fd8 : 0x3a8fb0, 18); B.box('in:cast', x - 0.5, x + 0.5, H - 0.4, H, z - 0.5, z + 0.5, 0xcfc9bb); F.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, F.lo, H); } }
    for (const z of [-3.6, -8.2, -12.8]) B.box('in:cast', -W / 2 + 0.4, W / 2 - 0.4, H - 0.35, H, z - 0.22, z + 0.22, 0xc4beb0); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const z = -5.9 - i * 4.6, x = s * 8.4; B.box('glow', x - 1.2, x + 1.2, H - 0.1, H - 0.05, z - 0.06, z + 0.06, 0xf3f6ea); if (i < 2) B.box('glow', -0.9, 0.9, H - 0.1, H - 0.05, z - 0.06, z + 0.06, 0xf3f6ea); }
    // bays across the lane, a car under a cloth in most of them
    const R = rng(77), cloth = [0xb9b4a6, 0x7a8a99, 0x9a5a4a, 0x5d6b55]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -3.6 - i * 4.6 + (i ? 0 : 0.2), zc = z - 2.3; if (i === 0) lay(F, B, 'in:paint', s > 0 ? 5 : -W / 2 + 0.6, s > 0 ? W / 2 - 0.6 : -5, z - 0.06, z + 0.06, 0.055, 0xf3f1ea); if (z - 4.6 > z0) lay(F, B, 'in:paint', s > 0 ? 5 : -W / 2 + 0.6, s > 0 ? W / 2 - 0.6 : -5, z - 4.66, z - 4.54, 0.055, 0xf3f1ea); if (zc < z0 + 1.2 || (s > 0 && i === 2)) continue; covered(F, B, s * 8.9, zc, s, cloth[Math.floor(R() * 4)]); }
    { const x = -W / 2 + 2.0, z = -1.9, y = F.h(x, z); B.box('in:siding', x - 1.2, x + 1.2, y - 0.2, y + 1.0, z - 1, z + 1, 0x7c2230); B.box('glass', x - 1.2, x + 1.2, y + 1.0, y + 2.1, z - 1, z + 1); for (const [a, b] of [[-1.2, -1], [1.2, -1], [1.2, 1], [-1.2, 1]]) B.box('in:trim', x + a - 0.05, x + a + 0.05, y, y + 2.2, z + b - 0.05, z + b + 0.05, 0xd9b45a); B.box('in:trim', x - 1.35, x + 1.35, y + 2.1, y + 2.25, z - 1.15, z + 1.15, 0x7c2230); F.solid(x - 1.25, z - 1.05, x + 1.25, z + 1.05, F.lo, y + 2.2); } // the attendant's booth
    lay(F, B, 'in:paint', -0.14, 0.14, -8, -4, 0.057, 0xf3f1ea); for (let k = 0; k < 6; k++) { const w = 0.75 * (1 - k / 6); lay(F, B, 'in:paint', -w, w, -8 - (k + 1) * 0.2, -8 - k * 0.2, 0.057, 0xf3f1ea); } neon(g, 'Shhh...', '#ff4fd8', 3.4, 1.0, W / 2 - 0.44, 3.4, -13.2, -Math.PI / 2); name(g, ['LEVEL P1', 'SEEKERS COUNT TO THIRTY'], '#7c2230', '#f4efe0', 4.2, 1.1, -W / 2 + 0.44, 4.2, -8.2, Math.PI / 2, { age: 0.5 }); name(g, ['NO HONKING'], '#f0c33a', '#1d1d1b', 2.4, 0.6, W / 2 - 0.44, 3.4, -5.5, -Math.PI / 2, { age: 0.7 });
  },
  flight(F, B, g, K) { // the jump club: trusses under the barrel roof, a workshop, a car half built, the record board
    const { W } = F, z0 = -HALL + 0.3, z1 = -0.4, base = DOOR_H + 0.7, rise = 4.6, H = base + rise; shellIn(F, B, 0xcfc9b6, base, null, ['in:concrete', 0xb3ab9b], H); const N = 12, arc = (i, k) => { const a = Math.PI * i / N; return [-Math.cos(a) * (W / 2 - 0.45) * k, base + Math.sin(a) * (rise - 0.1) * k]; };
    for (let z = -3; z > z0; z -= 4.2) { for (let i = 0; i < N; i++) { const a = arc(i, 0.985), b = arc(i + 1, 0.985), c = arc(i, 0.86), d = arc(i + 1, 0.86); B.rod('in:steel', [a[0], a[1], z], [b[0], b[1], z], 0.06, 0x2f5a6b, 6); B.rod('in:steel', [c[0], c[1], z], [d[0], d[1], z], 0.045, 0x2f5a6b, 6); B.rod('in:steel', [a[0], a[1], z], [d[0], d[1], z], 0.025, 0x2f5a6b, 5); } B.rod('in:steel', [-W / 2 + 0.5, base + 0.05, z], [W / 2 - 0.5, base + 0.05, z], 0.03, 0x2f5a6b, 5); for (const x of [-6.5, 0, 6.5]) { B.rod('in:iron', [x, base + 0.05, z], [x, base - 0.5, z], 0.012, 0x23272c, 4); B.lathe('in:iron', x, base - 0.78, z, [[0.36, 0], [0.2, 0.16], [0.06, 0.28]], 0x2f5a6b, 14); B.ball('glow', x, base - 0.72, z, 0.12, 0xffe9bd, 8); } }
    for (const s of [-3.6, 3.6]) lay(F, B, 'in:paint', s - 0.07, s + 0.07, z0, z1, 0.055, 0xe08a2c); for (let i = 0; i < 7; i++) lay(F, B, 'in:paint', -0.1, 0.1, -2.2 - i * 2, -1.2 - i * 2, 0.056, 0xf1ead8);
    // on stands to the left: a tube-frame jumper, no skin on it yet
    { const x = -8.4, z = -8, y = F.h(x, z) + 0.62, P = [[-0.75, 0, 1.9], [0.75, 0, 1.9], [0.75, 0, -1.9], [-0.75, 0, -1.9]], r = (a, b, q = 0.035, c = 0xe08a2c) => B.rod('in:trim', [x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], q, c, 7); for (let i = 0; i < 4; i++) r(P[i], P[(i + 1) % 4], 0.05); for (const s of [-0.72, 0.72]) { r([s, 0, 1.0], [s * 0.82, 1.15, 0.5]); r([s * 0.82, 1.15, 0.5], [s * 0.82, 1.2, -0.6]); r([s * 0.82, 1.2, -0.6], [s, 0, -1.3]); r([s, 0, 1.9], [s * 0.9, 0.5, 0.75]); r([s * 0.82, 1.2, -0.6], [s, 0, -1.9]); r([s, 0.45, 0.85], [s, 0.45, -0.95]); } for (const z2 of [0.5, -0.6]) r([-0.59, 1.17, z2], [0.59, 1.17, z2]); r([-0.7, 0, 0], [0.7, 0, 0]); B.box('in:iron', x - 0.3, x + 0.3, y + 0.05, y + 0.55, z + 1.0, z + 1.7, 0x5d6368); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.rod('in:chrome', [x + s * 0.2, y + 0.5, z + 1.08 + i * 0.17], [x + s * 0.55, y + 0.75, z + 1.0 + i * 0.17], 0.03, 0xcfd3d6, 7); B.box('in:felt', x - 0.5, x - 0.05, y + 0.08, y + 0.2, z - 0.5, z, 0x23272c); B.box('in:felt', x - 0.5, x - 0.05, y + 0.2, y + 0.85, z - 0.6, z - 0.48, 0x23272c); for (const [a, b] of [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.4], [0.95, -1.4]]) { B.rod('in:rubber', [x + a - 0.15, y, z + b], [x + a + 0.15, y, z + b], 0.42, 0x1d1e20, 16); B.rod('in:steel', [x + a - 0.155, y, z + b], [x + a + 0.155, y, z + b], 0.24, 0xd9dcdf, 12); } for (const [a, b] of [[-0.6, 1.0], [0.6, 1.0], [-0.6, -1.0], [0.6, -1.0]]) B.rod('in:iron', [x + a, y - 0.62, z + b], [x + a, y - 0.04, z + b], 0.09, 0xb32c25, 8, 0.03); F.solid(x - 1.15, z - 2, x + 1.15, z + 2.05, F.lo, y + 1.2); }
    // benches, chests and shelves down the right side
    { const x = W / 2 - 0.45, y = F.h(x - 1, -8); B.box('in:planks', x - 0.85, x, y + 0.88, y + 0.95, -13, -3, 0xb08a5c); for (let z = -12.8; z < -2.8; z += 2.4) for (const q of [-0.78, -0.08]) B.box('in:wood', x + q - 0.05, x + q + 0.05, y - 0.2, y + 0.88, z - 0.05, z + 0.05, 0x7a5a36); B.box('in:mesh', x - 0.03, x - 0.01, y + 1.2, y + 2.6, -12.8, -3.2, 0xa7abac); for (let i = 0; i < 26; i++) { const z = -12.5 + i * 0.36, h = 0.22 + (i * 7 % 5) * 0.06; B.rod('in:chrome', [x - 0.05, y + 2.4 - h, z], [x - 0.05, y + 2.4, z], 0.012, 0xcfd3d6, 5); if (i % 3 === 0) B.rod('in:paint', [x - 0.05, y + 2.4 - h - 0.14, z], [x - 0.05, y + 2.4 - h, z], 0.022, [0xe08a2c, 0x2f5a6b, 0xb32c25][i % 3 + (i % 2)], 7); } F.solid(x - 0.85, -13, x, -3, F.lo, y + 0.95); for (let k = 0; k < 3; k++) chest(B, W / 2 - 3.2, F.h(W / 2 - 3.2, -5 - k * 3), -5 - k * 3, [0xe08a2c, 0x2f5a6b, 0x23272c][k], -1), F.solid(W / 2 - 3.5, -5.55 - k * 3, W / 2 - 2.9, -4.45 - k * 3, F.lo, F.hi + 1.1); }
    for (let k = 0; k < 3; k++) { const x = -W / 2 + 1.1, z = -1.6 - k * 0.8; tyres(B, 'in:rubber', x, z, F.h(x, z), 5, 0.36); } F.solid(-W / 2 + 0.4, -3.6, -W / 2 + 1.5, -1.2, F.lo, F.hi + 1.2);
    board(K, g, (c, w, h) => { c.fillStyle = '#23372f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1ead8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${h * 0.15}px ${FONT_D}`; c.fillText('LONGEST JUMPS', w / 2, h * 0.13); c.font = `600 ${h * 0.1}px ${FONT_U}`; [['1', 'BIG RED PICKUP', '212 m'], ['2', 'THE ICE CREAM VAN', '187 m'], ['3', 'SOMEBODY\'S SEDAN', '171 m'], ['4', 'A SHOPPING CART', '9 m']].forEach((r, i) => { const y = h * (0.34 + i * 0.16); c.textAlign = 'left'; c.fillText(`${r[0]}  ${r[1]}`, w * 0.07, y); c.textAlign = 'right'; c.fillText(r[2], w * 0.93, y); }); }, 4.6, 2.5, -W / 2 + 0.44, 3.4, -8, Math.PI / 2); neon(g, 'Send it', '#ffb020', 4.6, 1.3, 0, base + 1.6, z0 + 0.08);
  },
};
// the lining of a hall: walls, ceiling, floor, the wall at its back with the second doors
function shellIn(F, B, col, H, ceil, floor, HB = H) {
  const { W, lo, xs } = F, x0 = -W / 2 + 0.4, x1 = W / 2 - 0.4, e = 0.02, holes = xs.map(x => [x - BW / 2 + 0.6, x + BW / 2 - 0.6, lo, 4.6]);
  for (const s of [-1, 1]) B.box('in:paint', s > 0 ? x1 - e : x0, s > 0 ? x1 : x0 + e, lo, H, -HALL, -0.4, col); B.wall('in:paint', 'x', x0, x1, lo, H, -HALL, -HALL + 0.3, holes, col); if (HB > H) { const n = 12, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([-Math.cos(a) * (W / 2 - 0.42), H + Math.sin(a) * (HB - H - 0.05)]); } B.prism('in:paint', pts, 'z', -HALL, -HALL + 0.3, col); }
  B.wall('in:paint', 'x', x0, x1, lo, H, -0.42, -0.4 - 1e-3, [...xs.map(x => [x - BW / 2, x + BW / 2, lo, DOOR_H]), ...(F.panes || [])], col); if (ceil !== null) B.box('in:rib', x0, x1, H, H + 0.08, -HALL, -0.4, ceil); lay(F, B, floor[0], x0, x1, -HALL, -0.4, 0.045, floor[1]);
  for (const x of xs) { for (const s of [-1, 1]) { const q = x + s * (BW / 2 - 0.6); B.box('in:trim', q - 0.12, q + 0.12, lo, 4.72, -HALL + 0.3, -HALL + 0.36, 0xe0a92c); B.box('in:cast', s > 0 ? q : q - 0.3, s > 0 ? q + 0.3 : q, lo, 4.6, -D + 0.4, -HALL, 0x55585a); } B.box('in:trim', x - BW / 2 + 0.48, x + BW / 2 - 0.48, 4.6, 4.8, -HALL + 0.3, -HALL + 0.36, 0xe0a92c); B.box('in:cast', x - BW / 2 + 0.6, x + BW / 2 - 0.6, 4.6, 4.7, -D + 0.4, -HALL, 0x55585a); lay(F, B, 'in:concrete', x - BW / 2 + 0.6, x + BW / 2 - 0.6, -D + 0.4, -HALL, 0.045, 0x6a6a68); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.box('glow', x + s * (BW / 2 - 0.62) - 0.02, x + s * (BW / 2 - 0.62) + 0.02, 2.2, 2.3, -HALL - 1.2 - k * 1.7, -HALL - 0.6 - k * 1.7, 0xffbe5a); }
}
function chest(B, x, y, z, c, s) { // a roller cabinet, its drawers to the side s
  B.box('in:trim', x - 0.24, x + 0.24, y + 0.12, y + 1.02, z - 0.5, z + 0.5, c); B.box('in:rubber', x - 0.26, x + 0.26, y + 1.02, y + 1.06, z - 0.52, z + 0.52, 0x1b1d20); for (let k = 0; k < 6; k++) { const q = x + s * 0.245; B.box('in:chrome', Math.min(q, q + s * 0.02), Math.max(q, q + s * 0.02), y + 0.22 + k * 0.14, y + 0.24 + k * 0.14, z - 0.44, z + 0.44, 0xd3d6d8); } for (const [a, b] of [[-0.18, -0.42], [0.18, -0.42], [-0.18, 0.42], [0.18, 0.42]]) B.rod('in:rubber', [x + a - 0.02, y + 0.07, z + b], [x + a + 0.02, y + 0.07, z + b], 0.06, 0x17181a, 8);
}
function covered(F, B, x, z, s, c) { // a car under a cloth, nose to the lane: the cloth over its body, creased and down to the floor
  const y = F.h(x, z), L = 4.5, sec = [[-1, 0.62, 0.55], [-0.86, 0.84, 0.72], [-0.5, 0.94, 0.86], [-0.28, 1.36, 0.8], [0.22, 1.42, 0.8], [0.5, 1.0, 0.88], [0.86, 0.88, 0.8], [1, 0.6, 0.62]], P = sec.map(([k, h, w]) => { const u = x + s * k * -L / 2; return [[u, y + 0.03, z - 1.02], [u, y + h * 0.7, z - 0.98], [u, y + h, z - w], [u, y + h + 0.03, z], [u, y + h, z + w], [u, y + h * 0.7, z + 0.98], [u, y + 0.03, z + 1.02]]; });
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 6; j++) { const a = P[i][j], b = P[i + 1][j], d = P[i + 1][j + 1], e = P[i][j + 1]; if (s < 0) B.sheet('in:felt', a, e, d, b, c); else B.sheet('in:felt', b, d, e, a, c); } for (const [i, f] of [[0, 1], [P.length - 1, 0]]) for (let j = 0; j < 3; j++) { const q = [P[i][j], P[i][6 - j], P[i][5 - j], P[i][j + 1]]; if ((s > 0) === !!f) q.reverse(); B.sheet('in:felt', q[0], q[1], q[2], q[3], c); }
  F.solid(x - L / 2, z - 1.05, x + L / 2, z + 1.05, F.lo, y + 1.4);
}

export function buildGarages() {
  if (built.length || !ctx.setKit) return;
  const { THREE, scene } = ctx, M = materials(), K = ctx.setKit;
  for (const G of DEFS.GARAGES) {
    const F = frame(G), grp = new THREE.Group(), B = K.begin(), doors = []; grp.name = 'venue:' + G.id; grp.position.set(G.x, F.yd, G.z); grp.rotation.y = G.face; OUTSIDE[G.id](F, B, grp, K);
    B.done(grp, { cast: true }); const back = new THREE.Mesh(new THREE.PlaneGeometry(F.W - 1, DOOR_H + 2), new THREE.MeshBasicMaterial({ color: 0x07080a })); back.position.set(0, DOOR_H / 2, -HALL + 0.2); grp.add(back); // until the hall is built: dark behind the doors
    G.bays.forEach((g, i) => {
      const x = F.xs[i], mk = (w, h, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), m); q.position.set(x, h / 2, z); q.castShadow = true; grp.add(q); return q; }, y0 = F.h(x, -0.2), sh = mk(BW, DOOR_H - y0, -0.22, M.shutter), y1 = F.h(x, -HALL), sh2 = mk(BW - 1.2, 4.6 - y1, -HALL + 0.12, M.shutter);
      const poly = (z0, z1, w, top) => { const k = ctx.polys ? ctx.polys.length : -1; F.solid(x - w / 2, z0, x + w / 2, z1, F.lo, top); return ctx.polys ? ctx.polys[k] : null; };
      const t = new THREE.Mesh(new THREE.PlaneGeometry(BW - 1.2, 4.8), M.tunnel); t.position.set(x, 2.3, -D + 0.42); t.visible = false; grp.add(t);
      doors.push({ g, i, x, sh, sh2, h: DOOR_H - y0, h2: 4.6 - y1, tun: t, door: DEFS.bayDoor(G, i), open: 0, open2: 0, allow: false, visit: false, visit2: false, poly: poly(-0.4, 0, BW, DOOR_H), poly2: poly(-HALL, -HALL + 0.3, BW - 1.2, 4.6) });
      const C = K.begin(); lay(F, C, 'paint', x - BW / 2 + 0.6, x + BW / 2 - 0.6, 1, 10, 0.07, 0xffffff); for (const q of C.done(grp, { cast: false }) || []) { const P = q.geometry.attributes.position, U = q.geometry.attributes.uv; for (let k = 0; k < P.count; k++) U.setXY(k, (P.getX(k) - x) / (BW - 1.2) + 0.5, 1 - (P.getZ(k) - 1) / 9); q.material = M.chevron; }
    });
    { const e = [-F.W / 2 + 0.4, ...F.xs.flatMap(x => [x - BW / 2 + 0.6, x + BW / 2 - 0.6]), F.W / 2 - 0.4]; for (let i = 0; i < e.length; i += 2) F.solid(e[i], -D, e[i + 1], -HALL + 0.3, F.lo, DOOR_H); } // the wall at the back of the hall, and the ones beside the way down
    scene.add(grp); grp.updateMatrixWorld(true); grp.traverse(q => { if (!doors.some(d => d.sh === q || d.sh2 === q)) q.matrixAutoUpdate = false; });
    built.push({ G, F, grp, back, doors, W: F.W, hall: null, car: null, wait: 12 + Math.random() * 20 });
    // the halls' furniture stops you from the start, seen or not: built once for its colliders, then drawn when you come near
    const H = K.begin(); const hall = new THREE.Group(); INSIDE[G.id](F, H, hall, K); H.done(hall, { cast: false }); hall.visible = false; grp.add(hall); hall.updateMatrixWorld(true); hall.traverse(q => { q.matrixAutoUpdate = false; if (q.isMesh) q.castShadow = false; }); built[built.length - 1].hall = hall;
  }
}

// ---------------------------------------------------------------- the regulars
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// the way in: up the street on the right-hand side for as far as it runs on, round into the driveway, through both doors
function wayIn(V, d) {
  const { F, G } = V, E = ctx.edges, [dx, dz] = F.world(d.x, 0), ne = ctx.nearestEdge(...F.world(d.x, 10), 60, e => e.t <= 6 && !e.inI); if (!ne) return null;
  let e = E[ne.e], dir = (-ne.tz * -F.s + ne.tx * -F.c) > 0 ? 1 : -1; if (e.ow) dir = 1; const o = { x: 0, z: 0, tx: 0, tz: 0 }, pts = [], lat = e => Math.max(1.6, e.ow ? 0 : e.w / 2 - 2.3); let ei = ne.e, s = ne.d - dir * 13, left = 230;
  while (left > 0) { const L = lat(e); for (; s >= 0 && s <= e.len && left > 0; s -= dir * 5, left -= 5) { ctx.edgePos(e, s, o); const tx = o.tx * dir, tz = o.tz * dir; pts.push([o.x - tz * L, o.z + tx * L]); } if (left <= 0) break; const node = dir > 0 ? e.a : e.b, tx = o.tx * dir, tz = o.tz * dir; let best = null; for (const k of ctx.nodeEdges[node] || []) { const j = typeof k === 'number' ? k : k.e, f = E[j]; if (!f || j === ei || f.t > 6) continue; const dr = f.b === node ? 1 : -1; if (f.ow && dr < 0) continue; const q = { x: 0, z: 0, tx: 0, tz: 0 }; ctx.edgePos(f, dr > 0 ? f.len : 0, q); const dot = q.tx * dr * tx + q.tz * dr * tz; if (dot > 0.8 && (!best || dot > best.dot)) best = { j, dr, dot }; } if (!best) break; ei = best.j; e = E[ei]; dir = best.dr; s = dir > 0 ? e.len - 3 : 3; }
  if (pts.length < 8) return null; pts.reverse(); const a = pts[pts.length - 1], b = pts[pts.length - 2], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = F.world(d.x, 7.5), k = Math.hypot(m[0] - a[0], m[1] - a[1]) * 0.55, c1 = [a[0] + (a[0] - b[0]) / l * k, a[1] + (a[1] - b[1]) / l * k], c2 = [m[0] + F.s * k, m[1] + F.c * k], turn = pts.length; // (the bend: a curve from the lane to the doorway)
  for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push([u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * m[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * m[1]]); } for (const z of [4, 0, -6, -12, -17, -19.4]) pts.push(F.world(d.x, z));
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, len: cum[cum.length - 1], turn: cum[turn - 1], door: cum[pts.length - 5], inner: cum[pts.length - 2] - 1 };
}
const at = (P, s, o) => { let i = 1; while (i < P.cum.length - 1 && P.cum[i] < s) i++; const a = P.pts[i - 1], b = P.pts[i], k = Math.max(0, Math.min(1, (s - P.cum[i - 1]) / (P.cum[i] - P.cum[i - 1] || 1))); o.x = a[0] + (b[0] - a[0]) * k; o.z = a[1] + (b[1] - a[1]) * k; return o; };
const _p = { x: 0, z: 0 }, _q = { x: 0, z: 0 };
function sendCar(V) {
  const d = V.doors[Math.floor(Math.random() * V.doors.length)]; if (d.visit || !ctx.vehicles) return; const P = d.way || (d.way = wayIn(V, d)); if (!P) { V.wait = 1e9; return; }
  const cam = ctx.camera, e = cam.matrixWorld.elements, seen = s => { at(P, s, _p); const x = _p.x - cam.position.x, z = _p.z - cam.position.z, r = Math.hypot(x, z); return r < 45 || (r < 190 && (x * -e[8] + z * -e[10]) / r > 0.35); }; let s = 0; if (seen(0)) { V.wait = 4; return; } // never out of thin air
  while (s < P.turn - 50 && !seen(s + 25)) s += 25; at(P, s, _p); at(P, s + 4, _q); if (ctx.vehicles.some(v => Math.hypot(v.pos.x - _p.x, v.pos.z - _p.z) < 12)) { V.wait = 3; return; }
  const kinds = VISIT[V.G.id][0], v = new ctx.Vehicle(kinds[Math.floor(Math.random() * kinds.length)], _p.x, _p.z, Math.atan2(_q.x - _p.x, _q.z - _p.z)); v.mode = 'free'; v.agent = null; v.driver = 'ai'; v.keep = true; v.react = -1000; v.speed = 11; V.car = { v, P, s, sp: 11, d, stuck: 0 }; v.ai = (v, dt) => step(V, v, dt); ctx.settleCar(v);
}
function step(V, v, dt) { // one of them, on its way in
  const C = V.car; if (!C || C.v !== v) { v.ai = null; v.keep = false; return; } const { P, d } = C, left = P.door - C.s; let want = C.s < P.turn - 30 ? 12 : C.s < P.turn - 8 ? 8 : left > 0 ? 4.6 : 3.4;
  if (left < 45) d.visit = true; if (left < 12) d.visit2 = true; const stop = g => { if (g < 9) want = Math.min(want, Math.max(0, g * 0.9)); }; if (d.open < 0.92) stop(left - v.spec.L / 2 - 1.2); if (d.open2 < 0.92) stop(P.inner - C.s - v.spec.L / 2 - 0.8);
  const fx = Math.sin(v.rotY), fz = Math.cos(v.rotY), look = (x, z, r) => { const ax = x - v.pos.x, az = z - v.pos.z, f = ax * fx + az * fz, w = Math.abs(ax * fz - az * fx); if (f > 0 && f < 14 && w < r) stop(f - v.spec.L / 2 - 2); }; for (const o of ctx.vehicles) if (o !== v && !o.removed) look(o.pos.x, o.pos.z, 1.9); if (!ctx.player.inCar) look(ctx.player.pos.x, ctx.player.pos.z, 1.5);
  C.sp += Math.max(-7 * dt, Math.min(3 * dt, want - C.sp)); if (C.sp < 0.05) C.sp = 0; C.s += C.sp * dt; C.stuck = C.sp < 0.3 ? C.stuck + dt : 0; at(P, C.s, _p); at(P, C.s + 2.4, _q); const r = C.s + 2.4 > P.len ? v.rotY : Math.atan2(_q.x - _p.x, _q.z - _p.z); v.steer = Math.max(-0.5, Math.min(0.5, wrap(r - v.rotY) * 1.5)); v.rotY += wrap(r - v.rotY) * Math.min(1, dt * 5); v.pos.x = _p.x; v.pos.z = _p.z; v.vel.set(Math.sin(v.rotY) * C.sp, Math.cos(v.rotY) * C.sp); v.speed = C.sp; ctx.settleCar(v);
  if (C.s >= P.len - v.spec.L / 2 - 0.2) { C.gone = true; } if (C.stuck > 40 && C.s < P.turn - 10) letGo(V); // boxed in out on the street: it gives up, and drives like anyone else
}
function letGo(V) { const C = V.car; if (!C) return; V.car = null; C.d.visit = C.d.visit2 = false; C.v.ai = null; C.v.keep = false; V.wait = 30; }

export function updateGarages(dt, open) {
  const f = ctx.focusPos ? ctx.focusPos() : ctx.player.pos, pp = ctx.player.inCar ? ctx.player.inCar.pos : ctx.player.pos;
  for (const V of built) {
    const r = Math.hypot(f.x - V.G.x, f.z - V.G.z), on = r < SEE; if (V.grp.visible !== on) V.grp.visible = on; if (!on) { if (V.car) { V.car.v.remove(); V.car = null; for (const d of V.doors) d.visit = d.visit2 = false; } continue; }
    const [lx, lz] = V.F.local(pp.x, pp.z), within = Math.abs(lx) < V.W / 2 && lz < 0.8 && lz > -D; let any = false;
    for (const d of V.doors) {
      d.allow = open; const mine = within && Math.abs(lx - d.x) < 9, want = open || d.visit || (mine && d.open > 0.05) ? 1 : 0, w2 = d.visit2 || (open && mine) ? 1 : 0; if (d.open !== want) d.open += Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), dt * 0.5); if (d.open2 !== w2) d.open2 += Math.sign(w2 - d.open2) * Math.min(Math.abs(w2 - d.open2), dt * 0.7);
      d.sh.scale.y = 1 - d.open * 0.94; d.sh.position.y = DOOR_H - d.h * d.sh.scale.y / 2; d.sh2.scale.y = 1 - d.open2 * 0.94; d.sh2.position.y = 4.6 - d.h2 * d.sh2.scale.y / 2; // they roll up into the lintel
      if (d.poly) d.poly.dead = d.open > 0.9; if (d.poly2) d.poly2.dead = d.open2 > 0.9; d.tun.visible = d.open2 > 0.02; if (d.open > 0.02) any = true;
    }
    const show = r < NEAR || (any && r < OUT); if (V.hall && V.hall.visible !== show) { V.hall.visible = show; V.back.visible = !show; }
    const C = V.car; if (C) { if (C.v.removed || C.v.dead || C.v.driver !== 'ai' || C.v === ctx.player.inCar || C.v.crashed) letGo(V); else if (C.gone) { C.v.ai = null; C.d.visit2 = false; if (C.d.open2 < 0.05) { C.v.remove(); C.d.visit = false; V.car = null; const q = VISIT[V.G.id]; V.wait = q[1] + Math.random() * (q[2] - q[1]); } else { C.v.vel.set(0, 0); C.v.speed = 0; } } } // the door comes down behind it, and it's gone
    else if (r < 170 && !ctx.paused && (V.wait -= dt) <= 0) sendCar(V);
  }
  hintT = Math.max(0, hintT - dt);
}
let hintT = 0;
// in front of a shut door (within 14 m, on the street side): the games say why it's shut
export function shutDoorNear() {
  const p = ctx.player, pos = p.inCar ? p.inCar.pos : p.pos;
  for (const B of built) for (const d of B.doors) {
    if (d.allow) continue;
    const dx = Math.sin(d.door.rot), dz = Math.cos(d.door.rot), u = (pos.x - d.door.x) * dx + (pos.z - d.door.z) * dz, w = (pos.x - d.door.x) * dz - (pos.z - d.door.z) * dx;
    if (u > -14 && u < 1 && Math.abs(w) < BW) return true;
  }
  return false;
}
// the player's car rolling in through an open door, at least 2.5 m inside
export function garageTrigger() {
  const p = ctx.player, v = p.inCar;
  for (const B of built) for (const d of B.doors) {
    if (!d.allow || d.open < 0.9) continue;
    const pos = v ? v.pos : p.pos, dx = Math.sin(d.door.rot), dz = Math.cos(d.door.rot);
    const u = (pos.x - d.door.x) * dx + (pos.z - d.door.z) * dz, w = (pos.x - d.door.x) * dz - (pos.z - d.door.z) * dx;
    if (u < 2.5 || u > D - 3 || Math.abs(w) > BW / 2 + 0.5) continue;
    if (!v) { if (!hintT) { ctx.notify('Crew garages are drive-in: bring a car.', '', 2500); hintT = 6; } return null; }
    if (v.vel.x * dx + v.vel.y * dz < 1) continue; // rolling in, not backing out (or being put out after a game)
    return { g: d.g, G: B.G, bay: d.i, door: d.door };
  }
  return null;
}
export function garageMarks() {
  return DEFS.GARAGES.map(G => ({ kind: 'icon', pri: 3, x: G.x, z: G.z, glyph: 'crew', color: 'ember', label: `${G.name} · ${G.bays.map(g => DEFS.ARENAS[g].name).join(', ')}`, group: 'crew', plural: 'crew garages', always: true }));
}
