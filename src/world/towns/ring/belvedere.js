// The little pavilion behind the town's name, where you come into Rancho Bernardo's shopping streets: square, four round arches in walls as thick as a forearm, a clay hat on a planked ceiling, a lantern, two benches,
// tile underfoot. The map has a footprint of five and a half metres there and nothing else; the plain builder made a tall grey box of it, right behind the gold letters.
import { yard, lin, tone, N, rng } from './kit.js';
import { archHead, slope, ridge, tileEnds, CLAY, STUCCO } from './mission.js';
import { bench } from './retail.js';
const AT = [-3725.45, -6569.75], A = Math.atan2(-5.4, 1.5), W = 2.72, H = 3.86, TH = 0.46, O = 1.6, TOP = 3.4;
function* pavilion(C) {
  const Y = yard(C), F = yard(C), [x, z] = AT, r = rng(77), X = x - C.x, Z = z - C.z, m = 'adobe', col = lin(STUCCO[0]), clay = lin(CLAY[0]), gs = []; for (const a of [-W, 0, W]) for (const b of [-W, 0, W]) gs.push(C.heightAt(x + a, z + b)); const y = Math.max(...gs) + 0.06, low = Math.min(...gs) - y - 0.3, IN = W - TH, hole = [-O, O, 0, TOP];
  for (let q = 0; q < 4; q++) { const t = A + q * Math.PI / 2; Y.turn(X, y, Z, t, () => F.turn(X, y, Z, t, () => {
    Y.at(0, 0, W, 1, 0, () => F.at(0, 0, W, 1, 0, () => { Y.face(m, -W, W, 0, H, 0, col, [hole], [-W, W, 0, H]); Y.jambs(m, hole, -TH, 0, tone(col, 0.9)); archHead(Y, m, -O, O, TOP, O, -TH, 0, col, 22);
      for (const s of [-1, 1]) { const a = s < 0 ? -W - 0.06 : O - 0.05, b = s < 0 ? -O + 0.05 : W + 0.06; Y.soft(m, a, b, low, 0.42, -TH - 0.05, 0.07, 0.03, tone(col, 0.82), true); Y.soft(m, a + (s < 0 ? 0 : -0.03), b + (s < 0 ? 0.03 : 0), TOP - O - 0.1, TOP - O + 0.06, -TH - 0.03, 0.05, 0.02, tone(col, 0.97)); } /* (feet, and the band the arch springs from) */
      Y.soft(m, -W - 0.14, W + 0.14, H - 0.24, H, -0.05, 0.15, 0.03, tone(col, 0.96)); for (let i = 0; i < 3; i++) if (r() < 0.6) { const u = -W + 0.3 + r() * (2 * W - 1.2), d = 0.4 + r() * 0.5; F.decal('drip', [u, H - 0.25 - d, 0.006], [u + 0.6, H - 0.25 - d, 0.006], [u + 0.6, H - 0.25, 0.006], [u, H - 0.25, 0.006]); } }));
    Y.at(0, 0, -IN, 1, 0, () => { const c = tone(col, 0.62); Y.face(m, -IN, IN, 0, H, 0, c, [hole], null); archHead(Y, m, -O, O, TOP, O, 0, 0, c, 22); }); /* its other side, in the shade */
    const R = W + 0.8, P = 0.05, K = 0.44; slope(Y, [-R, H, R], [R, H, R], [P, H + R * K, P], [-P, H + R * K, P], clay); ridge(Y, [-R, H, R], [0, H + R * K, 0], clay); tileEnds(F, [-R, H, R], [R, H, R], [0, 1], K, clay, r);
    Y.B.quad('planks', [-R, H - 0.02, W], [R, H - 0.02, W], [R, H - 0.02, R], [-R, H - 0.02, R], [0, -1, 0], [0, 0, 2 * R, 0, 2 * R, 0.8, 0, 0.8], 0x8a6a48); for (let u = -R + 0.25; u < R; u += 0.62) Y.B.box('planks', u - 0.05, u + 0.05, H - 0.15, H - 0.02, W, R - 0.12, 0x6b4f33); /* rafters' tails */ })); } yield;
  Y.turn(X, y, Z, A, () => F.turn(X, y, Z, A, () => { Y.B.box(N.slab, -W - 0.35, W + 0.35, low, -0.01, -W - 0.35, W + 0.35, 0xb9b1a0); Y.B.quad('tile', [-W + 0.02, 0.004, W - 0.02], [W - 0.02, 0.004, W - 0.02], [W - 0.02, 0.004, -W + 0.02], [-W + 0.02, 0.004, -W + 0.02], [0, 1, 0], [0, 0, 5.4, 0, 5.4, 5.4, 0, 5.4], tone(lin(0xb07a5a), 0.9));
    Y.B.quad('planks', [-IN, H - 0.12, -IN], [IN, H - 0.12, -IN], [IN, H - 0.12, IN], [-IN, H - 0.12, IN], [0, -1, 0], [0, 0, 4.5, 0, 4.5, 4.5, 0, 4.5], tone(lin(0x8a6a48), 0.5)); for (const u of [-1.3, 0, 1.3]) Y.B.box('planks', u - 0.09, u + 0.09, H - 0.34, H - 0.12, -IN, IN, tone(lin(0x5b4630), 0.8)); Y.lamp('hung', 0, H - 0.36, 0, 0, 1, 1.15);
    Y.B.rod('steel', [0, H + 1.5, 0], [0, H + 2.15, 0], 0.03, 0x3a3127, 8); Y.B.lathe('steel', 0, H + 1.72, 0, [[0.02, 0], [0.1, 0.06], [0.11, 0.12], [0.02, 0.2]], 0x8a7444, 14);
    for (const s of [-1, 1]) F.at(s * 1.15, 0.01, -0.75 * s, 0, s, () => bench(F, { wood: 0x8a6544 }, 1.5)); })); yield;
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const c = Math.cos(A), s = Math.sin(A), at = (u, v) => [x + u * c - v * s, z + u * s + v * c], e = [[O, O], [W, O], [W, W], [O, W]].map(([u, v]) => at(a * u, b * v)); C.solid((a * b < 0 ? e.reverse() : e).flat(), y - 1, y + H); } /* its four corners; you walk between them */
  C.floor([[-W, -W], [W, -W], [W, W], [-W, W]].flatMap(([u, v]) => [x + u * Math.cos(A) - v * Math.sin(A), z + u * Math.sin(A) + v * Math.cos(A)]), y);
  yield* Y.parts(C.group); { const { THREE } = C, g = new THREE.Group(); F.done(g); g.visible = false; C.group.add(g); C.each((dt, k, you) => { g.visible = Math.hypot(you.x - x, you.z - z) < 70; }); }
}
export const belvederePlace = { id: 'rb-belvedere', x: Math.round(AT[0]), z: Math.round(AT[1]), r: 900, near: 1000, build: pavilion }, BELVEDERE = AT;
