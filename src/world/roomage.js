// What a room gathers over the years, modelled: leaves the door let in, gum, a ceiling tile that came down over a leak, cords, conduit,
// a mop and its bucket. (The wear of the surfaces themselves is in the material: src/world/roommat.js.) K.wear, 0..1, says how much.
//   age(K, lamps)     after the room is furnished and has its shell; lamps: the ceiling's, to keep clear of
import { skin as S } from './roommat.js';
import { STEEL, BLACK, DARK, WHITE, RUBBER, TAU } from './roomparts.js';
// the street trees' dead leaves (linear colours, as src/nature/skirts.js has them), dry side and pale side
const DRY = [[0.17, 0.10, 0.045], [0.24, 0.16, 0.08], [0.11, 0.066, 0.032], [0.30, 0.16, 0.055], [0.27, 0.17, 0.09], [0.20, 0.17, 0.07]].map(c => S('leather', c, { bev: 0 }));
const GUM = S('rubber', [0.035, 0.033, 0.031], { bev: 0 }), HOLE = S('acoustic', [0.012, 0.011, 0.010], { bev: 0 }), TILE = S('acoustic', [0.55, 0.47, 0.35], { bev: 0 }), YELLOW = S('plastic', 0xd9a514), STRING = S('linen', 0xb9b2a2), POLE = S('oak', 0xb08a5a), CORD = S('rubber', 0x1a1a1b, { bev: 0 });

// one leaf lying as it dried: an oak's small cupped one, a eucalyptus's long sickle, a sycamore's five points
export function leaf(K, kind, size, skin) {
  const r = K.r, curl = 0.25 + 0.75 * r(), roll = (r() - 0.5) * 0.5;
  if (kind === 2) { const R = size * 0.5, k = r() * 6; K.surf((u, v) => { const a = u * TAU, q = R * v * (0.42 + 0.58 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.7)) * (0.82 + 0.18 * Math.cos(a)); return [Math.sin(a) * q, 0.003 + v * v * R * 0.45 * curl * (0.5 + 0.5 * Math.cos(a * 2 + k)), Math.cos(a) * q]; }, 20, 2, skin); K.tube([[0, 0.003, -R * 0.1], [R * 0.1, 0.006, -R * 0.9]], 0.0012, skin, 3); return; }
  const wd = kind ? size * 0.13 : size * 0.52, sick = kind ? size * (0.25 + 0.25 * r()) : 0; K.surf((u, v) => { const s = 2 * u - 1, t = 2 * v - 1, b = Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, v))), kind ? 0.7 : 0.55); return [s * wd * 0.5 * b + sick * (t * t - 0.5), 0.0025 + (s * s * wd * 0.42 * curl + t * t * size * 0.1 * curl + s * roll * wd * 0.3 + wd * 0.1) * 0.9, t * size * 0.5]; }, 2, 6, skin);
}

export function age(K, lamps) {
  const { M, W, D, H, r, at, box, lathe, tube, surf } = K, L = K.look, w = K.wear, door = K.door ?? W / 2, food = /pizza|burger|mexican|wings|sandwich|sweets|asian|indian|cafe|market|liquor|cleaners|pets/.test(K.b.cat || '');
  const clear = (x, z, m = 0.05) => x > m && x < W - m && z > m && z < D - m && !K.solids.some(s => x > s[0] - m && x < s[1] + m && z > s[2] - m && z < s[3] + m);
  // leaves: thick in the doorway, a few carried further in, the rest pushed into the front corners and along the walls
  for (let i = 0, n = Math.round((4 + w * 34) * (0.5 + r())); i < n; i++) { const q = r(); let x, z; if (q < 0.55) { z = 0.08 - Math.log(1 - r() * 0.97) * 0.55; x = door + (r() - 0.5) * (K.dw + z * 1.3); } else if (q < 0.85) { x = r() < 0.5 ? 0.05 + r() * r() * 0.5 : W - 0.05 - r() * r() * 0.5; z = 0.05 + r() * r() * 1.3; } else { x = r() < 0.5 ? 0.03 + r() * 0.09 : W - 0.03 - r() * 0.09; z = r() * D * 0.6; }
    if (!clear(x, z, 0.02)) continue; const kind = r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2, size = kind === 0 ? 0.035 + r() * 0.025 : kind === 1 ? 0.1 + r() * 0.07 : 0.08 + r() * 0.07; M.at(x, (Math.abs(x - door) < K.dw / 2 + 0.1 && z < 1.5 && z > 0.2 ? 0.012 : 0.001), z, r() * TAU, () => leaf(K, kind, size, K.pick(DRY))); }
  // gum trodden flat
  if (L.floor.name !== 'carpet') for (let i = 0, n = Math.round(w * w * 16 * r()); i < n; i++) { const x = door + (r() - 0.5) * 3, z = 0.4 + r() * D * 0.6; if (clear(x, z, 0.1)) { const R = 0.008 + r() * 0.009, a = r(); surf((u, v) => [x + Math.sin(u * TAU) * v * R * (1 + 0.3 * Math.sin(u * TAU * 2 + a * 9)), 0.0016 - v * v * 0.0012, z + Math.cos(u * TAU) * v * R], 9, 1, GUM); } }
  // a tile that got wet and let go: the dark over it, its two halves hanging, a cable down through the hole
  if ((L.ceil || 'tee') === 'tee' && w > 0.5 && r() < w * 0.75) { const q = 0.61, nx = Math.floor(W / q), nz = Math.floor(D / q), ox = (W - nx * q) / 2, oz = (D - nz * q) / 2; for (let t = 0; t < 30; t++) { const x = ox + Math.floor(r() * nx) * q, z = oz + (2 + Math.floor(r() * (nz - 2))) * q, cx = x + q / 2, cz = z + q / 2; if (cx > W - 0.4 || lamps.some(l => Math.abs(l.x - cx) < 0.62 && Math.abs(l.z - cz) < 1.0)) continue;
    const a = 0.0125, y = H - 0.0012, drop = 0.1 + r() * 0.2, gap = 0.24 + r() * 0.2; M.face(x + a, y, z + a, [1, 0, 0], [0, 0, 1], q - 2 * a, q - 2 * a, [0, -1, 0], HOLE, 0.1); for (const e of [0, 1]) { const h = (y0, y1) => surf((u, v) => { const zz = e ? q - a - v * (q * 0.5) * (e ? 1 : 1) : a + v * (q * gap); return [x + a + u * (q - 2 * a), y0 + (y1 - y0) * v * v - Math.sin(u * 7 + e) * 0.006 * v, z + zz]; }, 6, 3, TILE); if (e) h(H - 0.006, H - 0.006 - drop); else h(H - 0.006, H - 0.02); }
    tube([[cx + 0.1, H, cz], [cx + 0.11, H - 0.12, cz + 0.02], [cx + 0.05, H - 0.2, cz + 0.03], [cx - 0.06, H - 0.13, cz], [cx - 0.08, H, cz - 0.03]], 0.004, CORD, 5); break; } }
  // a cord down the wall and along the skirting, clipped here and there
  for (const s of [0, 1]) if (r() < 0.25 + w * 0.6) { const x = s ? W - 0.012 : 0.012, z0 = D * (0.25 + r() * 0.35), len = 1 + r() * 2.2, P = [[x, 0.38, z0], [x, 0.24, z0 + 0.02], [x + (s ? -0.012 : 0.012), 0.118, z0 + 0.05]]; for (let q = 0.3; q < len; q += 0.35) P.push([x + (s ? -0.01 : 0.01), 0.112 + (r() - 0.5) * 0.012, z0 + q]); if (z0 + len < D - 0.1) tube(P, 0.0034, r() < 0.5 ? CORD : WHITE, 5); }
  // conduit up the back wall to the ceiling, its straps and box
  if (w > 0.35) { const n = 1 + Math.floor(r() * 2.4), x0 = W * (r() < 0.5 ? 0.06 : 0.9); for (let i = 0; i < n; i++) { const x = x0 + i * 0.045, z = D - 0.016; tube([[x, 1.32, z], [x, H - 0.01, z]], 0.0105, STEEL, 8); for (let y = 1.7; y < H; y += 0.8) box(x - 0.022, x + 0.022, y - 0.008, y + 0.008, D - 0.03, D, STEEL); } box(x0 - 0.05, x0 + 0.05 + (n - 1) * 0.045, 1.2, 1.34, D - 0.052, D, S('steel', 0xb4b7b9)); }
  // the mop in its bucket, against a wall at the back
  if (food && w > 0.45 && r() < 0.75) for (let t = 0; t < 40; t++) { const s = r() < 0.5, x = s ? 0.34 : W - 0.34, z = D * (0.55 + r() * 0.4); if (!clear(x, z, 0.27)) continue; at(x, z, s ? 1 : 3, () => bucket(K, r() < 0.5)); break; }
}

function bucket(K, sign) { // a janitor's: a tapered yellow tub on casters, its wringer, the mop standing in it with its head in the grey water
  const { surf, tube, lathe, box, r } = K, sq = (a, p) => Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), p), sn = (a, p) => Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), p);
  const wall = (rx0, rz0, rx1, rz1, y0, y1, c) => surf((u, v) => { const a = u * TAU; return [sq(a, 0.55) * (rx0 + (rx1 - rx0) * v), y0 + (y1 - y0) * v, sn(a, 0.55) * (rz0 + (rz1 - rz0) * v)]; }, 24, 2, c);
  wall(0.15, 0.115, 0.19, 0.145, 0.07, 0.36, YELLOW); wall(0.19, 0.145, 0.205, 0.158, 0.36, 0.362, YELLOW); wall(0.205, 0.158, 0.204, 0.157, 0.362, 0.345, YELLOW); surf((u, v) => { const a = u * TAU; return [sq(a, 0.55) * v * 0.172, 0.23, sn(a, 0.55) * v * 0.131]; }, 24, 1, S('glaze', [0.11, 0.10, 0.085], { bev: 0 })); surf((u, v) => { const a = u * TAU; return [sq(a, 0.55) * v * 0.15, 0.07, sn(a, 0.55) * v * 0.115]; }, 24, 1, YELLOW);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.cyl(a * 0.12, b * 0.085, 0.052, 0.072, 0.016, STEEL, 8); tube([[a * 0.12 - 0.008, 0.025, b * 0.085], [a * 0.12 + 0.008, 0.025, b * 0.085]], 0.0245, RUBBER, 12); }
  box(-0.02, 0.16, 0.36, 0.43, -0.12, 0.12, YELLOW); box(0.0, 0.14, 0.432, 0.436, -0.1, 0.1, DARK); tube([[0.15, 0.4, 0.125], [0.17, 0.55, 0.14], [0.1, 0.78, 0.15]], 0.011, STEEL, 7); tube([[0.12, 0.76, 0.15], [0.07, 0.83, 0.152]], 0.016, BLACK, 7);
  tube([[-0.09, 0.3, 0.0], [-0.13, 1.42, 0.235]], 0.0125, POLE, 8); box(-0.17, -0.02, 0.32, 0.355, -0.02, 0.025, S('plastic', 0x2f5f9a)); for (let i = 0; i < 26; i++) { const x = -0.165 + (i % 13) * 0.0115, s = i < 13 ? -1 : 1, d = 0.03 + r() * 0.05; tube([[x, 0.325, s * 0.012], [x + (r() - 0.5) * 0.02, 0.28, s * (0.02 + d * 0.5)], [x + (r() - 0.5) * 0.04, 0.215, s * d]], 0.0042, STRING, 4); }
  K.solid(-0.2, 0.2, -0.16, 0.2, 0.9); K.occlude(-0.18, 0.18, 0.06, 0.36, -0.13, 0.13);
  if (sign) K.at(0.0, -0.62, 0.2 + r() * 0.5, () => { for (const s of [-1, 1]) surf((u, v) => [(0.5 - u) * (0.29 - 0.12 * v), 0.012 + v * 0.6, s * (0.15 * (1 - v) + 0.008)], 1, 1, YELLOW); for (const s of [-1, 1]) for (const a of [-0.05, 0.05]) surf((u, v) => [(0.5 - u) * 0.02 + a * (1 - v), 0.14 + v * 0.2, s * (0.15 * (1 - (0.14 + v * 0.2 - 0.012) / 0.6) + 0.0095)], 1, 1, BLACK); tube([[-0.05, 0.6, 0], [0, 0.635, 0], [0.05, 0.6, 0]], 0.006, YELLOW, 5); });
}
