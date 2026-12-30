// Gun shops you walk into: a building of its own style on each site, real inside (src/world/roomguns.js fits it out). The guns on the wall are
// the game's own models, the one you're looking at turns on the bench, and what stops you is what you see.
//   const G = createGunShops({ THREE, scene, K (src/world/setkit.js), ROOMS (src/world/rooms.js), heightAt, addPoly, gunModel, clear })
//   G.build(site, { name, style, seed })    site: { x, z, rot } from garageSite (its front to the road, +z runs in)
//     -> { name, x, z (the counter), dealer: { x, y, z, rot }, door, y }
//   G.update(dt, pos, night)   shows, builds and drops the insides (a few milliseconds at a time)
//   G.floorAt(x, z)            the floor, the porch and the ramp up to it, or null     G.roomAt(x, z, y), G.clampCam(room, v)
//   S.local(x, z), S.world(u, v), S.desk.., S.bench, S.shelf: where things are, for src/guns/shopkeep.js
//   G.stage(shop, id, fitted)  puts a gun on the bench (null: takes it off)     G.view(shop) where a camera looks at it
// Styles: adobe (a trading post), metal (a steel and timber outfitters), brick (a pawn shop), west (a false front).
// Local metres: x across, z in from the front wall, y over the floor. Seen from the street, +x is to the left.
import { roomMatrix } from './world/rooms.js';
import { GUN_LOOKS, GR, gunroom } from './world/roomguns.js';
import { hang, nameBoard } from './world/signboard.js';
import { CLS } from './world/signkit.js';
export const SHOP = { W: 6.2, D: 12.6, PORCH: 2.0, RAMP: 1.7 };
const { W, D, PORCH, RAMP } = SHOP, T = 0.28, H = 3.3, DOOR = 0.98, DH = 2.35, IN = 48, OUT = 140, SEE = 750, IN_X = W - T - 0.015, IN_Z = T + 0.015; // the room's corner: its x runs the other way, seen from the street left to right

const LOOK = {
  adobe: { wall: ['adobe', 0xc9a077], trim: 0x5b3b25, roof: 4.15 },
  metal: { wall: ['rib', 0x6d7a70], trim: 0x2b3034, roof: 4.3 },
  brick: { wall: ['brick', 0xffffff], trim: 0x2c3a33, roof: 4.7 },
  west: { wall: ['planks', 0xb08a63], trim: 0x4a2f1d, roof: 4.0 },
};
const BENCH = [IN_X - GR.BENCH[0], GR.BENCH[1] + IN_Z];

export function createGunShops({ THREE, scene, K, ROOMS, heightAt, addPoly, gunModel, clear }) {
  const list = []; let job = null, scan = 0; const fits = gunroom(gunModel);
  const local = (S, x, z) => { const dx = x - S.cx, dz = z - S.cz; return [dx * S.c - dz * S.s, dx * S.s + dz * S.c]; };
  const world = (S, lx, lz) => [S.cx + S.c * lx + S.s * lz, S.cz - S.s * lx + S.c * lz];

  function build(site, o) {
    const S = { name: o.name, style: LOOK[o.style] ? o.style : 'metal', L: LOOK[o.style] || LOOK.metal, seed: o.seed || 1, cx: site.x, cz: site.z, rot: site.rot, c: Math.cos(site.rot), s: Math.sin(site.rot), inside: null, gun: null, turn: 0 };
    let hi = -1e9, lo = 1e9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 8; j++) { const h = heightAt(...world(S, -W + i * W / 3, -0.2 + j * (D + 0.2) / 8)); hi = Math.max(hi, h); lo = Math.min(lo, h); }
    S.y = hi + 0.06; S.low = lo - S.y - 0.5; const [rx, rz] = world(S, 0, -PORCH - RAMP); S.foot = heightAt(rx, rz) - S.y;
    const g = S.group = new THREE.Group(); g.position.set(S.cx, S.y, S.cz); g.rotation.y = S.rot; g.name = 'gunshop:' + o.name;
    const B = K.begin(); outside(S, B, g); B.done(g, { cast: true });
    { const F = K.begin(); for (const w of windows(S)) F.box('dark', w[0], w[1], w[2], w[3], 0.12, 0.14, 0x10161c); S.far = new THREE.Group(); F.done(S.far, { cast: false }); g.add(S.far); }
    scene.add(g); g.updateMatrixWorld(true); g.traverse(q => { q.matrixAutoUpdate = false; });
    // what stops you: walls with the doorway left open, the counters, the bench, the posts
    const solid = (x0, z0, x1, z1, y0, y1) => addPoly([...world(S, x0, z0), ...world(S, x1, z0), ...world(S, x1, z1), ...world(S, x0, z1)], S.y + y0, S.y + y1), R = S.L.roof, low = S.low;
    solid(-W, 0, -DOOR, T, low, R); solid(DOOR, 0, W, T, low, R); solid(-W, 0, -W + T, D, low, R); solid(W - T, 0, W, D, low, R); solid(-W, D - T, W, D, low, R); for (const s of [-1, 1]) { const x = s * (DOOR + 0.055); solid(x - 0.03, T, x + 0.03, T + DOOR - 0.04, 0, DH); } // (and the two leaves of the door, standing open)
    S.solid = solid; for (const [x, z, r] of S.posts) solid(x - r, z - r, x + r, z + r, low, 2.8); for (const [x0, z0, x1, z1, h] of S.rails) solid(x0, z0, x1, z1, 0, h);
    if (clear) clear([...world(S, -W - 1.5, -PORCH - RAMP - 1), ...world(S, W + 1.5, -PORCH - RAMP - 1), ...world(S, W + 1.5, D + 1.5), ...world(S, -W - 1.5, D + 1.5)]);
    const [x, z] = world(S, -0.6, 9.2), [dx, dz] = world(S, -0.6, 11.35), door = world(S, 0, -PORCH - RAMP - 1); S.madeOf = (part, p) => madeOf(S, part, p); Object.assign(S, { local: (x2, z2) => local(S, x2, z2), world: (u, v) => world(S, u, v), half: W - T, deep: D - T, desk: 9.68 + IN_Z, deskV: 11.35, deskU: -0.6, deskLo: IN_X - 10.4, deskHi: IN_X - 3.3, /* the counter's front, and where its keeper walks */ bench: world(S, IN_X - GR.W + 1.35, 6.35 + IN_Z), shelf: world(S, IN_X - 3.15, 7.1 + IN_Z), /* where you stand at the smith's bench, and at the ammunition */ x, z, dealer: { x: dx, y: S.y, z: dz, rot: S.rot + Math.PI }, door }); list.push(S); return S;
  }

  // ---------------------------------------------------------------- outside
  const windows = S => S.style === 'brick' ? [[-5.3, -1.9, 0.7, 2.75], [1.9, 5.3, 0.7, 2.75]] : S.style === 'metal' ? [[-5.2, -2.2, 0.9, 2.6], [2.2, 5.2, 0.9, 2.6]] : [[-4.5, -2.5, 0.95, 2.25], [2.5, 4.5, 0.95, 2.25]];
  function outside(S, B, g) {
    const { L } = S, [m, c] = L.wall, R = L.roof, low = S.low, wins = windows(S), tr = L.trim; S.posts = []; S.rails = [];
    const front = S.style === 'west' ? 6.1 : S.style === 'brick' ? 5.2 : R;
    B.wall(m, 'x', -W, W, low, front, 0, T, [[-DOOR, DOOR, 0, DH], ...wins.map(w => [w[0], w[1], w[2], w[3]])], c); for (const s of [-1, 1]) B.wall(m, 'z', T, D, low, R, s > 0 ? W - T : -W, s > 0 ? W : -W + T, [], c); B.wall(m, 'x', -W + T, W - T, low, R, D - T, D, [], c);
    if (front > R) B.box('paint', -W, W, R, front, T, T + 0.06, 0x6f6455); // the back of the false front, over the roof
    B.box('roof', -W + T, W - T, H + 0.35, H + 0.5, T, D - T, 0xb8b2a4); B.box('steel', -2.6, -1.2, H + 0.5, H + 1.35, 8, 9.2, 0xb9bdbb); B.box('rib', -2.5, -1.3, H + 1.35, H + 1.4, 8.1, 9.1, 0x8d9296);
    for (const w of wins) { const f = 0.07; for (const [x0, x1, y0, y1] of [[w[0] - f, w[1] + f, w[2] - f, w[2]], [w[0] - f, w[1] + f, w[3], w[3] + f], [w[0] - f, w[0], w[2], w[3]], [w[1], w[1] + f, w[2], w[3]]]) B.box('paint', x0, x1, y0, y1, -0.03, 0.12, tr); for (let i = 1, n = Math.round((w[1] - w[0]) / 1.1); i < n; i++) { const x = w[0] + (w[1] - w[0]) * i / n; B.box('paint', x - 0.025, x + 0.025, w[2], w[3], 0.03, 0.1, tr); }
      B.box('glass', w[0], w[1], w[2], w[3], 0.06, 0.075); for (let x = w[0] + 0.14; x < w[1]; x += 0.16) B.rod('iron', [x, w[2], 0.18], [x, w[3], 0.18], 0.008, 0x1c1f22, 5); for (const y of [w[2] + 0.5, w[3] - 0.5]) B.rod('iron', [w[0], y, 0.18], [w[1], y, 0.18], 0.01, 0x1c1f22, 5); } // bars inside the glass
    // the doors stand open, against the wall inside
    for (const s of [-1, 1]) { const x = s * (DOOR + 0.03); B.box('paint', Math.min(x, x + s * 0.05), Math.max(x, x + s * 0.05), 0.02, DH - 0.03, T, T + DOOR - 0.04, tr); B.box('glass', Math.min(x - s * 0.004, x + s * 0.054), Math.max(x - s * 0.004, x + s * 0.054), 1.0, DH - 0.35, T + 0.16, T + DOOR - 0.2); B.rod('chrome', [x - s * 0.06, 0.9, T + DOOR - 0.16], [x - s * 0.06, 1.35, T + DOOR - 0.16], 0.012, 0xd9dcdf, 6); }
    B.box('paint', -DOOR - 0.09, -DOOR, 0, DH + 0.09, -0.03, T + 0.02, tr); B.box('paint', DOOR, DOOR + 0.09, 0, DH + 0.09, -0.03, T + 0.02, tr); B.box('paint', -DOOR, DOOR, DH, DH + 0.09, -0.03, T + 0.02, tr);
    B.box('cast', -W + T, W - T, low, -0.03, T, D - T, 0x8f897d); // a bare slab until the room is built (update): you'd see the dirt outside
    // the porch and its ramp
    const deck = S.style === 'west' ? 'planks' : 'cast', dc = S.style === 'west' ? 0xa58058 : S.style === 'adobe' ? 0xb98d6a : 0xbdb8ac, pw = S.style === 'metal' || S.style === 'brick' ? 2.6 : W;
    B.box(deck, -pw, pw, low, 0, -PORCH, 0, dc); { const f = S.foot, a = -PORCH - RAMP; B.sheet('cast', [-1.5, f - 0.02, a], [-1.5, 0, -PORCH], [1.5, 0, -PORCH], [1.5, f - 0.02, a], 0xc4bfb3); for (const s of [-1.5, 1.5]) { const q = [[s, f - 0.4, a], [s, f - 0.02, a], [s, 0, -PORCH], [s, f - 0.4, -PORCH]]; B.sheet('cast', ...(s > 0 ? q : q.reverse()), 0xaaa599); } }
    const post = (x, z, r, mat, col, top) => { B.box(mat, x - r, x + r, low, top, z - r, z + r, col); S.posts.push([x, z, r + 0.02]); };
    const name = S.name.toUpperCase();
    ({
      adobe() { // thick walls battered at the foot, a stepped parapet, log beams, a timber porch
        for (const s of [-1, 1]) B.prism(m, [[s * W, low], [s * (W + 0.22), low], [s * W, 2.6]], 'z', 0, D, c); B.prism(m, [[-W, R], [-W, R + 0.45], [-W + 1.3, R + 0.45], [-W + 1.6, R + 0.2], [-2.6, R + 0.2], [-2.2, R + 0.75], [2.2, R + 0.75], [2.6, R + 0.2], [W - 1.6, R + 0.2], [W - 1.3, R + 0.45], [W, R + 0.45], [W, R]], 'z', 0, T + 0.06, c);
        for (let i = 0; i < 9; i++) { const x = -W + 0.7 + i * (2 * W - 1.4) / 8; B.rod('wood', [x, R - 0.42, 0.1], [x, R - 0.42, -0.5], 0.09, 0x7a5232, 10); } for (const x of [-W + 0.35, -2.1, 2.1, W - 0.35]) { B.post('wood', x, -PORCH + 0.25, low, 2.5, 0.12, 0x7a5232, 12); S.posts.push([x, -PORCH + 0.25, 0.13]); B.box('wood', x - 0.45, x + 0.45, 2.5, 2.68, -PORCH + 0.13, -PORCH + 0.37, 0x6b4527); }
        B.box('wood', -W, W, 2.68, 2.92, -PORCH + 0.11, -PORCH + 0.39, 0x6b4527); for (let i = 0; i < 13; i++) { const x = -W + 0.3 + i * (2 * W - 0.6) / 12; B.rod('wood', [x, 3.02, 0], [x, 2.98, -PORCH - 0.25], 0.06, 0x7a5232, 8); } B.sheet('planks', [-W, 3.05, -PORCH - 0.2], [-W, 3.12, 0], [W, 3.12, 0], [W, 3.05, -PORCH - 0.2], 0x8a6440); B.sheet('planks', [W, 3.04, -PORCH - 0.2], [W, 3.11, 0], [-W, 3.11, 0], [-W, 3.04, -PORCH - 0.2], 0x8a6440);
        for (const [x, n] of [[-1.55, 13], [1.55, 13]]) for (let i = 0; i < n; i++) B.ball('paint', x + Math.sin(i * 2.4) * 0.05, 2.2 - i * 0.055, -0.08, 0.045, [0x9a2b1c, 0xb23a20, 0x7c1f16][i % 3], 6); for (const x of [-5.3, 5.3]) { B.lathe('clay', x, 0, -0.75, [[0.16, 0], [0.27, 0.16], [0.3, 0.36], [0.22, 0.52], [0.25, 0.58]], 0xb4663f, 14); for (let k = 0; k < 7; k++) { const a = k * 0.9; B.rod('paint', [x, 0.5, -0.75], [x + Math.cos(a) * 0.3, 1.05 + (k % 3) * 0.12, -0.75 + Math.sin(a) * 0.3], 0.028, 0x5f7a55, 5, 0.004); } }
        board(S, g, B, name, 'TRADING POST · ARMS · AMMUNITION', 4.6, 0.95, [0, R + 0.18, -0.05], '#4a2d1a', '#e8cf9f', 'holt', 0x5b3b25, 'wood');
      },
      metal() { // ribbed steel over a concrete foot, a heavy timber entry
        B.box('cast', -W - 0.04, W + 0.04, low, 0.85, -0.05, 0, 0xa9a598); B.box('cast', -W - 0.05, -W, low, 0.85, -0.05, D, 0xa9a598); B.box('cast', W, W + 0.05, low, 0.85, -0.05, D, 0xa9a598); B.sheet('rib', [-W - 0.5, R + 0.95, -0.6], [-W - 0.5, R - 0.15, D + 0.4], [W + 0.5, R - 0.15, D + 0.4], [W + 0.5, R + 0.95, -0.6], 0x464e4c); B.sheet('rib', [W + 0.5, R + 0.9, -0.6], [W + 0.5, R - 0.2, D + 0.4], [-W - 0.5, R - 0.2, D + 0.4], [-W - 0.5, R + 0.9, -0.6], 0x8b918e);
        for (const s of [-1, 1]) B.prism(m, [[0, R], [0, R + 0.88], [D, R]], 'x', s > 0 ? W - 0.06 : -W, s > 0 ? W : -W + 0.06, c); B.box(m, -W, W, R, R + 0.86, 0, 0.06, c); B.box('trim', -W - 0.5, W + 0.5, R + 0.74, R + 0.98, -0.66, -0.6, 0x2b3034);
        for (const x of [-2.2, 2.2]) { B.box('brick', x - 0.3, x + 0.3, low, 0.95, -PORCH + 0.1, -PORCH + 0.7, 0xb8a894); post(x, -PORCH + 0.4, 0.14, 'wood', 0x8a6238, 3.05); S.posts.push([x, -PORCH + 0.4, 0.31]); B.rod('wood', [x, 2.2, -PORCH + 0.4], [x * 0.55, 3.0, -PORCH + 0.4], 0.075, 0x8a6238, 4); B.box('wood', x - 0.13, x + 0.13, 3.05, 3.3, -PORCH - 0.35, 0, 0x8a6238); } B.box('wood', -2.7, 2.7, 3.0, 3.28, -PORCH + 0.27, -PORCH + 0.53, 0x8a6238);
        for (const s of [-1, 1]) { const q = [[0, 4.25, -PORCH - 0.5], [0, 4.25, 0.02], [s * 3.0, 3.25, 0.02], [s * 3.0, 3.25, -PORCH - 0.5]]; B.sheet('rib', ...(s > 0 ? q : q.slice().reverse()), 0x464e4c); const d = q.map(p => [p[0], p[1] - 0.05, p[2]]); B.sheet('planks', ...(s > 0 ? d.reverse() : d), 0x9a7448); B.rod('wood', [0, 4.1, -PORCH + 0.4], [s * 2.6, 3.24, -PORCH + 0.4], 0.09, 0x8a6238, 4); } B.rod('wood', [0, 3.2, -PORCH + 0.4], [0, 4.1, -PORCH + 0.4], 0.08, 0x8a6238, 4);
        B.box('slat', W - 0.02, W + 0.03, 0, 3.0, 7, 10, 0xb9bcb8); board(S, g, B, name, 'FIREARMS · OPTICS · GUNSMITH', 3.7, 0.74, [0, 3.66, -PORCH - 0.56], /* on the front of the entry: on the wall its gable hid it */ '#14181a', '#e9e4d6', 'tall', 0x14181a, 'cabinet');
      },
      brick() { // a shopfront: big panes, a striped awning, a cornice, a sign that sticks out
        B.box('cast', -W - 0.12, W + 0.12, front, front + 0.16, -0.14, T + 0.1, 0xb7ad99); B.box('brick', -W, W, front - 0.42, front - 0.3, -0.07, 0, 0xd8cabb); for (let i = 0; i < 25; i++) { const x = -W + 0.25 + i * (2 * W - 0.5) / 24; B.box('brick', x - 0.09, x + 0.09, front - 0.3, front, -0.09, 0, 0xd8cabb); } B.box('cast', -W, W, 0.52, 0.64, -0.08, 0, 0xb7ad99); for (const x of [-W + 0.2, W - 0.2]) B.box('brick', x - 0.2, x + 0.2, low, front - 0.42, -0.08, 0, 0xe8dccf);
        const n = 22, a = -5.6, wd = 11.2 / n; for (let i = 0; i < n; i++) { const x0 = a + i * wd, x1 = x0 + wd, col = i % 2 ? 0xe9e2d2 : 0x2f5a44; B.sheet('felt', [x1, 3.35, 0], [x1, 2.85, -1.15], [x0, 2.85, -1.15], [x0, 3.35, 0], col); B.sheet('felt', [x0, 3.34, 0], [x0, 2.84, -1.15], [x1, 2.84, -1.15], [x1, 3.34, 0], col); B.sheet('felt', [x1, 2.85, -1.15], [x1, 2.62, -1.16], [x0, 2.62, -1.16], [x0, 2.85, -1.15], col); B.sheet('felt', [x0, 2.85, -1.145], [x0, 2.62, -1.155], [x1, 2.62, -1.155], [x1, 2.85, -1.145], col); } for (const x of [-5.6, -1.4, 1.4, 5.6]) B.rod('iron', [x, 2.4, 0], [x, 2.84, -1.13], 0.014, 0x23272a, 5);
        board(S, g, B, name, 'WE BUY · SELL · TRADE', 5.6, 0.95, [0, 4.1, -0.06], '#1f3a2e', '#f0dfae', 'slab', 0x2c3a33, 'enamel'); // and the blade sign
        B.box('steel', W - 0.12, W - 0.04, 3.4, 5.6, -1.25, -0.2, 0x1f3a2e); for (const y of [3.6, 5.4]) B.rod('iron', [W - 0.08, y, 0], [W - 0.08, y, -0.25], 0.03, 0x23272a, 6); for (const s of [-1, 1]) { const q = hang(THREE, { w: 1.0, h: 2.1, seed: 0.37 + s * 0.2, age: 0.5, cls: CLS.plastic, lit: 1, fonts: ['slab'] }, p => { p.plate({ bg: '#1f3a2e', line: '#f0dfae', r: 0.03, bi: 0.05, bw: 0.025, back: false }); ['P', 'A', 'W', 'N'].forEach((l, i) => p.text(l, { font: 'slab', cap: 0.34, y: 2.1 * (1 - 0.16 - i * 0.227) - 0.17, col: '#f0dfae' })); }); q.position.set(W - 0.08 + s * 0.045, 4.5, -0.725); q.rotation.y = s * Math.PI / 2; g.add(q); }
      },
      west() { // a plank false front over a boardwalk
        B.prism('planks', [[-W, front], [-W, front + 0.35], [-3.4, front + 0.35], [-3.4, front + 0.9], [3.4, front + 0.9], [3.4, front + 0.35], [W, front + 0.35], [W, front]], 'z', 0, T, c); for (const [x0, x1, y] of [[-W - 0.1, -3.4, front + 0.35], [-3.5, 3.5, front + 0.9], [3.4, W + 0.1, front + 0.35]]) B.box('wood', x0, x1, y, y + 0.12, -0.14, T + 0.05, L.trim); for (const x of [-W, W - 0.14]) B.box('wood', x, x + 0.14, low, front + 0.35, -0.05, 0, L.trim);
        for (const x of [-W + 0.15, -3.1, -1.6, 1.6, 3.1, W - 0.15]) post(x, -PORCH + 0.15, 0.07, 'wood', 0x6b4527, 2.75); B.box('wood', -W, W, 2.75, 2.93, -PORCH + 0.05, -PORCH + 0.25, 0x6b4527); B.sheet('corr', [W + 0.1, 2.93, -PORCH - 0.15], [-W - 0.1, 2.93, -PORCH - 0.15], [-W - 0.1, 3.55, 0], [W + 0.1, 3.55, 0], 0xa58d78); B.sheet('planks', [-W - 0.1, 2.9, -PORCH - 0.15], [W + 0.1, 2.9, -PORCH - 0.15], [W + 0.1, 3.52, 0], [-W - 0.1, 3.52, 0], 0x7d5c3c);
        for (const s of [-1, 1]) { const a = s * 1.67, b = s * (W - 0.22), x0 = Math.min(a, b), x1 = Math.max(a, b); for (const y of [0.45, 0.95]) B.box('wood', x0, x1, y, y + 0.08, -PORCH + 0.12, -PORCH + 0.18, 0x6b4527); for (let x = x0 + 0.2; x < x1; x += 0.3) B.box('wood', x - 0.02, x + 0.02, 0.1, 0.95, -PORCH + 0.13, -PORCH + 0.17, 0x7a5232); S.rails.push([x0, -PORCH + 0.08, x1, -PORCH + 0.22, 1.05]); }
        for (const [x, z] of [[-5.4, -0.55], [-4.75, -0.5]]) { B.lathe('wood', x, 0, z, [[0.24, 0], [0.31, 0.25], [0.32, 0.45], [0.31, 0.65], [0.24, 0.9]], 0x8a6238, 16); for (const y of [0.16, 0.74]) B.post('iron', x, z, y, y + 0.05, 0.312, 0x3a3f42, 16); } S.rails.push([-5.75, -0.9, -4.4, -0.2, 0.9]); { const x = 5.1, r = 0.55, z = -0.1; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832; B.rod('wood', [x + Math.cos(a) * r, r + 0.02 + Math.sin(a) * r, z], [x + Math.cos(b) * r, r + 0.02 + Math.sin(b) * r, z], 0.035, 0x7a5232, 5); } for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; B.rod('wood', [x, r + 0.02, z], [x + Math.cos(a) * r, r + 0.02 + Math.sin(a) * r, z], 0.018, 0x7a5232, 5); } B.rod('iron', [x, r + 0.02, z - 0.1], [x, r + 0.02, z + 0.08], 0.07, 0x3a3f42, 10); }
        board(S, g, B, name, 'GUNS · AMMUNITION · FEED', 6.4, 1.25, [0, 4.65, -0.05], '#5a2a1a', '#f1dcae', 'rye', L.trim, 'wood');
      },
    })[S.style]();
    for (const x of [-DOOR - 0.5, DOOR + 0.5]) { B.box('iron', x - 0.06, x + 0.06, 2.35, 2.45, -0.12, 0, 0x23272a); B.lathe('iron', x, 2.12, -0.16, [[0.13, 0], [0.1, 0.16], [0.04, 0.23]], 0x23272a, 10); B.ball('glow', x, 2.14, -0.16, 0.05, 0xffe0a8, 8); } // lamps by the door
  }
  function board(S, g, B, name, sub, w, h, [x, y, z], bg, fg, face, frame, look) { // (src/world/signboard.js)
    B.box('wood', x - w / 2 - 0.07, x + w / 2 + 0.07, y - h / 2 - 0.07, y + h / 2 + 0.07, z - 0.05, z + 0.03, frame); const q = nameBoard(THREE, { name, sub, w, h, bg, fg, face, look, seed: S.seed * 0.618 + Math.abs(S.cx) * 0.137 });
    q.position.set(x, y, z - 0.055); q.rotation.y = Math.PI; g.add(q);
  }

  // ---------------------------------------------------------------- inside
  function* fit(S) {
    const wins = windows(S).map(w => [IN_X - w[1], IN_X - w[0], w[2], w[3]]).sort((a, b) => a[0] - b[0]), o = world(S, IN_X, IN_Z), look = GUN_LOOKS[S.style], turn = new THREE.Matrix4().makeRotationY(S.rot).setPosition(S.cx, S.y, S.cz), m = roomMatrix(THREE, [o[0], S.y + 0.004, o[1]], -S.c, S.s, -S.s, -S.c);
    const R = yield* ROOMS.build({ ...GR, look, fit: fits, seed: S.seed * 7919 + 13, b: { h: S.seed }, openings: wins, door: IN_X, dw: DOOR * 2, dh: DH, matrix: turn.clone().invert().multiply(m), world: m, name: 'gunshop:inside' });
    if (!S.stopped) { S.stopped = true; for (const [x0, x1, z0, z1, h] of R.solids) S.solid(IN_X - x1, z0 + IN_Z, IN_X - x0, z1 + IN_Z, 0, h); } // (it's fitted out the same way every time)
    R.group.visible = false; S.group.add(R.group); R.group.updateMatrixWorld(true); S.inside = R; if (S.want) stage(S, ...S.want);
  }
  function drop(S) { if (!S.inside) return; if (S.gun) S.gun.free(); S.gun = null; ROOMS.free(S.inside); S.inside = null; }

  // ---------------------------------------------------------------- the bench
  function stage(S, id, fitted) { // the chosen gun as it is in your hands, turned about its middle, in the room's own light (probe below)
    if (S.gun) { S.gun.free(); S.gun = null; } S.want = id ? [id, fitted] : null; if (!id || !S.inside) return;
    const { foul = 0, ...on } = fitted || {}, q = gunModel(id, { ...on, held: true, copy: 0 }), box = new THREE.Box3().setFromObject(q), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), k = Math.min(1.35, 0.95 / Math.max(s.z, 0.2)) * (s.z < 0.35 ? 1.6 : 1), g = new THREE.Group(), U = q.userData;
    q.position.copy(c).negate(); const h = new THREE.Group(); h.scale.setScalar(k); h.add(q); g.add(h); scene.add(g); const [x, z] = world(S, BENCH[0], BENCH[1]), [ex, ez] = world(S, BENCH[0], BENCH[1] - 1), face = Math.atan2(z - ez, ex - x);
    S.gun = { set(turn) { g.position.set(x, S.y + S.gunY, z); g.rotation.y = face + turn; }, free() { scene.remove(g); }, g, dirt(v) { if (U.material) U.material.userData.u.uFoul.value = v; } }; S.gun.dirt(foul); S.gunY = 1.02 + s.y * k * 0.5 + 0.09; S.long = Math.max(s.z, s.y) * k;
    // where each mount is, from the gun's middle: what the camera goes to when you choose a part for it
    const at = (z, y) => [(z - c.z) * k, (y - c.y) * k], m = U.muzzle || c, b = box; S.mounts = { muzzle: at(m.z - 0.02, m.y), barrel: at(m.z - 0.12, m.y), optic: U.sight ? at(U.sight[1] + 0.09, U.sight[0]) : at(c.z, b.max.y), grip: U.hand ? at(U.hand[0], U.hand[1]) : at(c.z, b.min.y), laser: U.hand ? at(U.hand[0] + 0.03, m.y) : at(m.z * 0.7, m.y - 0.03), mag: U.well ? at(U.well.z, U.well.y) : at(0.1, 0), stock: at(id === 'pistol' ? -0.02 : b.min.z + 0.12, id === 'pistol' ? -0.03 : m.y - 0.02) }; spin(S);
  }
  const spin = S => S.gun.set(S.turn);
  const _v = new THREE.Vector3(), _e = new THREE.Vector3();
  function view(S, dist = 1, look = null, near = 0) { // from the door's side of the bench, over its edge; near (0..1): how far it has gone to a mount of the gun
    const [x, z] = world(S, BENCH[0], BENCH[1]), d = Math.max(0.62, (S.long || 0.7) * 1.25) * dist * (1 - 0.46 * near), [ex, ez] = world(S, BENCH[0] + 0.28 * d, BENCH[1] - d), y = S.y + (S.gun ? S.gunY : 1.2), m = near > 0 && look && S.gun ? look : [0, 0], a = S.gun ? S.gun.g.rotation.y : 0, dx = Math.sin(a) * m[0] * near, dz = Math.cos(a) * m[0] * near, dy = m[1] * near; return { at: _v.set(x + dx, y + dy, z + dz), eye: _e.set(ex + dx, y + dy + (0.24 - 0.08 * near) * d + 0.03, ez + dz), d };
  }
  // the room as the guns see it (src/guns/finish.js room): its size, what its walls send out, its lamps in two rows
  // what a round meets in here: the floor, the ceiling, the walls (one of them brick at the pawn shop), and the counters, glass above and wood below
  const MADE = { adobe: ['tile', 'wood', 'plaster'], metal: ['block', 'metal', 'plaster'], brick: ['tile', 'plaster', 'plaster'], west: ['wood', 'wood', 'wood'] };
  function madeOf(S, part, p) { const M = MADE[S.style] || MADE.metal; if (part === 'floor') return M[0]; if (part === 'ceiling') return M[1]; const [u, v] = local(S, p.x, p.z); if (Math.abs(u) > W - T - 0.25 || v < T + 0.25 || v > D - T - 0.25) return S.style === 'brick' && u < -W + T + 0.25 ? 'block' : M[2]; return p.y - S.y > 0.72 ? 'glass' : 'wood'; }
  const TINT = { adobe: [0.36, 0.3, 0.22], metal: [0.27, 0.28, 0.28], brick: [0.3, 0.25, 0.21], west: [0.27, 0.2, 0.14] };
  function probe(S) { if (S.probe) return S.probe; const [x, z] = world(S, 0, D / 2), t = TINT[S.style] || TINT.metal; return (S.probe = { matrix: new THREE.Matrix4().makeRotationY(S.rot).setPosition(x, S.y + H / 2, z), size: [2 * W, H, D], wall: t, floor: t.map(v => v * 0.55), ceil: t.map(v => v * 1.15), lamps: [[-W * 0.5, -D * 0.22, 0.3, 0.6], [W * 0.5, -D * 0.22, 0.3, 0.6], [-W * 0.5, D * 0.2, 0.3, 0.6], [W * 0.5, D * 0.2, 0.3, 0.6], [0, -D * 0.02, 0.3, 0.6]], glow: 5 }); }

  // ---------------------------------------------------------------- every frame, and where you stand
  function update(dt, pos) {
    ROOMS.step(3); if (job && ROOMS.ready) { const t = performance.now(); while (performance.now() - t < 3) { const q = job.it.next(); if (q.value === 'wait') break; if (q.done) { job = null; scan = 0; break; } } }
    for (const S of list) if (S.gun) spin(S);
    if ((scan -= dt) > 0) return; scan = 0.2;
    for (const S of list) { const d = Math.hypot(pos.x - S.x, pos.z - S.z), on = d < SEE; if (S.group.visible !== on) { S.group.visible = on; S.group.matrixWorldAutoUpdate = on; } if (!on) { if (S.inside) drop(S); continue; } if (!S.inside && d < IN + 40) ROOMS.want(); if (!S.inside && !job && d < IN + 12) job = { S, it: fit(S) }; else if (S.inside && d > OUT && !S.gun) drop(S); if (S.inside) S.inside.group.visible = d < IN + 20; S.far.visible = !(S.inside && S.inside.group.visible); }
  }
  const near = (x, z) => { for (const S of list) { const dx = x - S.cx, dz = z - S.cz; if (dx * dx + dz * dz < 400) return S; } return null; };
  function floorAt(x, z) { const S = near(x, z); if (!S) return null; const [u, v] = local(S, x, z), wide = S.style === 'metal' || S.style === 'brick' ? 2.6 : W; if (Math.abs(u) <= W && v >= 0 && v <= D) return S.y; if (Math.abs(u) <= wide && v >= -PORCH && v < 0) return S.y; if (Math.abs(u) <= 1.5 && v < -PORCH && v > -PORCH - RAMP) return S.y + S.foot * (-PORCH - v) / RAMP; return null; }
  function roomAt(x, z, y) { const S = near(x, z); if (!S) return null; const [u, v] = local(S, x, z); return Math.abs(u) < W - T && v > T * 0.5 && v < D - T && (y === undefined || (y > S.y - 1 && y < S.y + H)) ? S : null; }
  function clampCam(S, v) { v.y = Math.max(S.y + 0.3, Math.min(S.y + H - 0.25, v.y)); }
  return { build, update, floorAt, roomAt, clampCam, stage, view, probe, list, H };
}
