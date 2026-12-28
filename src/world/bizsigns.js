// Business signs: every business or institution the map names as one (src/world/bldgen.js plan.sign: its made-up name
// and trade) that isn't a storefront in a centre (src/world/shops.js has those) wears its name on its street front, made
// the way such a place makes one (src/world/shopsigns.js), and a church, a school, a motel or a clinic has a board of its
// own by the street, with letters somebody changes on Mondays. STYLE.md, Buildings.
//
// They are kept with the street's signs (src/world/streetsigns.js), square by square: made as you come near, whole within
// reading distance, plain farther off, gone behind you.
//   createBizSigns({ streets, shop, kit, spotOf, plot }) -> { add(B), drop(B), wake(B), forget(B) }
//   streets(), shop(), kit(): the street signs, the shop signs and the kit, or null while they aren't there yet (kept waiting: call flush() then)
//   spotOf(B) -> { x, y, z, nx, nz, w, h } the sign's centre, its facing and size, or null (no wall for it)
//   plot(x, z, reach) -> { x, y, z, fx, fz } a spot beside the street, or null
import { hash2 } from './signkit.js'; import { styleOf } from './shopsigns.js';
const BOARD = new Set(['church', 'school', 'hotel', 'clinic', 'civic', 'fire']);
export function createBizSigns({ streets, shop, kit, spotOf, plot }) {
  let wait = []; const at = new Map(), hex = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
  function put(B) { const S = streets(), sg = B.plan.sign, L = []; L.push(S.put({ x: B.cx, z: B.cz }, (P, nr, R) => { if (B.dead || B.shopWalls || B.signs) return; const Q = shop(); if (!kit().T.ready(Q.fonts)) return false; if (B.signSpot === undefined) B.signSpot = spotOf(B) || null; const q = B.signSpot; if (!q) return;
      const big = Math.min(q.h, 1.7), seed = (sg.r * 7.31 + hash2(q.x, q.z, 1)) % 1; Q.fascia(P, R, { name: sg.name, trade: sg.trade, style: styleOf(B.cx, B.cz), x: q.x + q.nx * 0.03, y: q.y - big / 2, z: q.z + q.nz * 0.03, fx: q.nx, fz: q.nz, w: q.w, h: big, big, gap: 0.03, seed, age: S.ageOf(q.x, q.z, 2) * 0.9, wall: hex(B.col ?? 0xd8c8a8) }); }));
    if (BOARD.has(sg.trade) && hash2(B.cx, B.cz, 13) < 0.7) { let m; L.push(S.put({ x: B.cx, z: B.cz }, (P, nr, R) => { if (B.dead || B.shopWalls) return; const Q = shop(); if (!kit().T.ready(Q.fonts)) return false; if (m === undefined) m = plot(B.cx, B.cz, 85); if (!m) return; Q.reader(P, R, { ...m, name: sg.name, trade: sg.trade, style: styleOf(m.x, m.z), seed: hash2(m.x, m.z, 3), age: S.ageOf(m.x, m.z, 5) }); })); }
    at.set(B, L); }
  return { add(B) { if (streets()) put(B); else wait.push(B); }, flush() { const L = wait; wait = []; for (const B of L) if (!B.gone) put(B); },
    drop(B) { const L = at.get(B); if (L) streets().touch(L); }, wake(B) { this.drop(B); }, forget(B) { const L = at.get(B); if (L) { streets().remove(L); at.delete(B); } }, get count() { return at.size + wait.length; } };
}
