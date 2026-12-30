// A shop's bare room: floor, walls and their finishes, base, ceiling with its lamps, the window wall from inside.
//   shell(K, look) -> { lat, pan, lamps, air, over, cove }   (call it last: mirrors and openings asked for with K.mirror are left out of the walls)
// look: { floor: skin, along: boards run into the room, wall: skin, lower: [height, skin, cap skin], back / left / right: that wall's own skin, base: skin,
//   ceil: 'tee' (hung tiles, light panels), 'open' (the roof from below, ducts, track or strip lights), 'flat' (plaster, downlights): src/world/roomceil.js, over: its colour; deck: boards under the roof, beams: across it,
//   hung: that kind of lamp on a cord instead of downlights; roof(K, lamps, down) -> { lat, pan }: its own ceiling and lamps; mat: false, none by the door; bare: true, nothing put about in it by roomdress.js }
import { skin as S } from './roommat.js';
import { BLACK, WHITE } from './roomparts.js';
import { ceiling } from './roomceil.js';

// a wall's rectangle with its openings left out: [[u0, u1, v0, v1]]
function around(w, y0, y1, holes) { let R = [[0, w, y0, y1]]; for (const h of holes) R = R.flatMap(([a, b, c, d]) => { const u0 = Math.max(a, h[0]), u1 = Math.min(b, h[1]), v0 = Math.max(c, h[2]), v1 = Math.min(d, h[3]); if (u0 >= u1 || v0 >= v1) return [[a, b, c, d]]; return [[a, u0, c, d], [u1, b, c, d], [u0, u1, c, v0], [u0, u1, v1, d]].filter(q => q[1] - q[0] > 1e-3 && q[3] - q[2] > 1e-3); }); return R; }

export function shell(K, L) {
  const { M, W, D, H, lathe } = K;
  // the floor
  const fl = L.floor; if (L.along) M.face(0, 0, 0, [0, 0, 1], [1, 0, 0], D, W, [0, 1, 0], fl, 0.1); else M.face(0, 0, 0, [1, 0, 0], [0, 0, 1], W, D, [0, 1, 0], fl, 0.1);
  // the walls. side: 0 left, 1 right, 2 back. u runs to the reader's right
  const walls = [[0, D, (u, v) => [0, v, u], [0, 0, 1], [1, 0, 0], L.left, 'L'], [1, D, (u, v) => [W, v, D - u], [0, 0, -1], [-1, 0, 0], L.right, 'R'], [2, W, (u, v) => [u, v, D], [1, 0, 0], [0, 0, -1], L.back, 'B']];
  for (const [i, w, P, T, N, own, key] of walls) { const holes = K.holes.filter(h => h.side === key).map(h => key === 'R' ? [D - h.b, D - h.a, h.y0, h.y1] : [h.a, h.b, h.y0, h.y1]), low = L.lower && !(own && L.ownFull !== false) ? L.lower[0] : 0;
    const put = (y0, y1, sk) => { for (const [a, b, c, d] of around(w, y0, y1, holes)) { const p = P(a, c); M.face(p[0], p[1], p[2], T, [0, 1, 0], b - a, d - c, N, sk, 0.2, a, c); } }; if (low) put(0, low, L.lower[1]); put(low, H, own || L.wall);
    const bar = (y0, y1, d, sk) => { if (key === 'L') M.box(0, d, y0, y1, 0, D, sk); else if (key === 'R') M.box(W - d, W, y0, y1, 0, D, sk); else M.box(0, W, y0, y1, D - d, D, sk); }; bar(0, 0.1, 0.014, L.base || BLACK); if (low) bar(low - 0.02, low + 0.03, 0.028, L.lower[2] || L.base || BLACK); }
  if (K.openings) wallFront(K, L); else if (K.win) glassFront(K, L);
  if (K.door !== undefined && L.mat !== false) K.at(K.door, 0.85, 0, () => K.mat(Math.min(K.dw + 0.1, 1.9), 1.2, L.mat ?? 0x2b2c2d));
  // the ceiling and its lamps
  const lamps = [], ceil = L.ceil || 'tee', down = (sk, u0 = 0, v0 = 0, y = H) => M.face(0, y, 0, [1, 0, 0], [0, 0, 1], W, D, [0, -1, 0], sk, 0.3, u0, v0), { lat, pan, air = [], over = L.over ?? 0xf1efea, cove } = L.roof ? L.roof(K, lamps, down) : ceiling(K, L, lamps); // (a place that builds its own roof: src/world/roomauto.js)
  { const x = W - 0.35, z = D - 0.35, y = ceil === 'open' ? Math.min(H - 0.34, 3.2) : H; lathe(x, z, [[0, y - 0.09], [0.04, y - 0.075], [0.055, y - 0.035], [0.055, y - 0.03]], S('glaze', 0x101214), 12); lathe(x, z, [[0.07, y - 0.03], [0.07, y]], WHITE, 14); } // the camera's dome
  return { lat, pan, lamps, air, over, cove };
}
// a glass storefront from inside: the piers beside the glass, the wall over it, the sill, the frames
function glassFront(K, L) {
  const { M, W, H } = K;
  const [x0, x1, yb, yt] = K.win, fr = L.frame || S('steel', 0x8a8c8e); if (x0 > 0.02) M.box(0, x0, 0, H, -0.27, 0, L.wall); if (x1 < W - 0.02) M.box(x1, W, 0, H, -0.27, 0, L.wall); if (yt < H - 0.02) M.box(x0, x1, yt, H, -0.27, 0, L.wall, { under: true });
  const np = Math.max(2, Math.round((x1 - x0) / 1.6)), dl = K.door - K.dw / 2, dr = K.door + K.dw / 2; for (let k = 0; k <= np; k++) { const x = x0 + k * (x1 - x0) / np; if (x < dl - 0.05 || x > dr + 0.05) M.box(x - 0.03, x + 0.03, Math.max(0, yb - 0.4), yt, -0.27, -0.14, fr); } for (const [a, b] of [[x0, dl], [dr, x1]]) if (b - a > 0.1) { M.box(a, b, Math.max(0, yb - 0.4), yb + 0.02, -0.27, -0.12, fr); M.box(a, b, yb + 1.9, yb + 1.96, -0.27, -0.16, fr); } for (const x of [dl, dr]) M.box(x - 0.035, x + 0.035, 0, yt, -0.27, -0.13, fr); M.box(dl, dr, 2.16, 2.26, -0.27, -0.13, fr, { under: true });
}
// a front wall with windows and a door in it: the wall round them, their casings, a stool under each window
function wallFront(K, L) {
  const { M, W, H } = K, dl = K.door - K.dw / 2, dr = K.door + K.dw / 2, holes = [...K.openings, [dl, dr, 0, K.dh]].map(q => [W - q[1], W - q[0], q[2], q[3]]), low = L.lower ? L.lower[0] : 0, tr = L.casing || L.base || BLACK;
  const put = (y0, y1, sk) => { for (const [a, b, c, d] of around(W, y0, y1, holes)) M.face(W - a, c, 0, [-1, 0, 0], [0, 1, 0], b - a, d - c, [0, 0, 1], sk, 0.2, a, c); }; if (low) put(0, low, L.lower[1]); put(low, H, L.front || L.wall);
  for (const [a, b] of [[0, dl - 0.1], [dr + 0.1, W]]) { M.box(a, b, 0, 0.1, 0, 0.014, L.base || BLACK); if (low) for (const [p, q] of K.openings.reduce((R, o) => R.flatMap(([u, v]) => o[2] > low + 0.05 || o[1] <= u || o[0] >= v ? [[u, v]] : [[u, o[0] - 0.1], [o[1] + 0.1, v]].filter(e => e[1] > e[0])), [[a, b]])) M.box(p, q, low - 0.02, low + 0.03, 0, 0.028, L.lower[2] || L.base || BLACK); }
  M.face(dl, 0, -0.3, [1, 0, 0], [0, 0, 1], dr - dl, 0.3, [0, 1, 0], L.floor, 0.1); for (const [a, b, c, d, sill] of [...K.openings.map(o => [...o, 1]), [dl, dr, 0, K.dh, 0]]) { M.box(a - 0.09, a, c, d + 0.09, 0, 0.022, tr); M.box(b, b + 0.09, c, d + 0.09, 0, 0.022, tr); M.box(a, b, d, d + 0.09, 0, 0.022, tr); if (sill) { M.box(a - 0.12, b + 0.12, c - 0.035, c, -0.02, 0.09, tr); M.box(a - 0.09, b + 0.09, c - 0.12, c - 0.035, 0, 0.018, tr); } }
}
