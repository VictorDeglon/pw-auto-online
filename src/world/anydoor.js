// A way into every building. The storefronts of the shopping centres (shops.js) and the houses (homes/) have doors of their own; every other building gets one here, worked out from what it is
// (its plan, bldgen.js): on which wall and where along it, what sort of door, how big a room fits behind it, and what the room is for. Worked out when the building is drawn, so one that is far
// away costs nothing; the room itself is built when you walk up (interiors.js), fitted out by its trade (roomtrades.js, roomplaces.js), and dropped when you leave.
//   entryFor(B, q) -> E or null        q: { fr: wallFrames, roles, g: the ground its facade is laid out from, vt: how high its walls are over that, floors, seeds, gBit, gSide, wallTop, heightAt, other(x, z): in another building, skip: walls that have doors already }
//     E: { i: the wall, f: its frame (x along it to the left as you face it from outside), u, w, h: the door, y: the floor, W, D, H, u0: the room, wins: [[x0, x1, y0, y1]] in the room's metres, trade, door, name, cut: [u0, u1] on the wall as mapped }
//   entryHoles(E) -> the opening for walls()      entryKit(E, near) -> its frame, step and lamp, and near the closed door itself (bldkit.js)      entryClear(E, items): the kit's own pieces that would stand in it left out
//   enter(B, E)   a building with a door, drawn        doorsNear(x, z, r, fn)   fn(store): what interiors.js opens
//   HAND: a place made by hand. handMade({ x, z, r, trade, look, fit, name, door, W, D, H }) -> takes the place of what would be worked out for the building that stands there (docs/interiors.md)
import { openings } from './bldgen.js'; import { moveIn } from './homes/index.js'; import { standsIn } from './stands.js';
const hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return (n ^ n >>> 15) >>> 0; }, hx = c => '#' + c.toString(16).padStart(6, '0');
const pip = (x, z, f) => { let c = false; for (let i = 0, n = f.length, j = n - 2; i < n; j = i, i += 2) { const zi = f[i + 1], zj = f[j + 1]; if ((zi > z) !== (zj > z) && x < (f[j] - f[i]) * (z - zi) / (zj - zi) + f[i]) c = !c; } return c; };

// the doors: hi the block that is the shut one (blocks.js), two: a pair, glass: you see through it
const DOORS = {
  glass: { hi: 'storeDoor', w: 1.84, h: 2.29, two: true, glass: true, c: [0x141415, 0x47382a, 0x8f9294] },
  steel: { hi: 'doorSteel', w: 1.0, h: 2.1, c: [0x5a6468, 0x7a7f80, 0x3f5a4a, 0x8a4a34, 0xb9b4a6, 0x35506a] },
  plank: { hi: 'doorPlank', w: 0.96, h: 2.05, c: [0x8a7f6c, 0x6b4a30, 0x7d2f25, 0x5a6458, 0xd9d2c2] },
  pair: { hi: 'doorPlank', w: 1.84, h: 2.4, two: true, c: [0x5a3a24, 0x6b4a30, 0x7a2f22, 0x4a2c1c] },
  wide: { hi: 'doorFlush', w: 2.6, h: 2.1, two: true, c: [0x8a7f6c, 0x6f6a5c, 0x7d2f25, 0x5a6458] },
  home: { hi: 'door6', w: 0.96, h: 2.05, c: [0x3f5a4a, 0x7d2f25, 0x35506a, 0xd9d2c2, 0x4a3426, 0x8a7f6c] },
  barn: { hi: 'doorPlank', w: 2.9, h: 2.7, two: true, c: [0x8e2f25, 0x6b4a32, 0xe0dacc] },
};
// what stands behind it: the trade, its door, the biggest room (m), how high at most
const FOOD = ['cafe', 'burger', 'pizza', 'mexican', 'sandwich', 'asian'], SHOPS = ['retail', 'market', 'liquor', 'cleaners', 'barber', 'salon', 'phone', 'pets', 'retail'];
const R = (trade, door, W, D, H = 3.6, min = [3, 3.6]) => ({ trade, door, W, D, H, min });
const byTrade = (t, h) => t === 'food' ? R(FOOD[h % FOOD.length], 'glass', 11, 14) : t === 'bank' ? R('bank', 'glass', 12, 13) : t === 'fuel' ? R('market', 'glass', 13, 11) : t === 'clinic' ? R('clinic', 'glass', 11, 13) : t === 'office' ? R('office', 'glass', 10, 13, 3.0) : t === 'church' ? R('church', 'pair', 13, 24, 6.5, [5, 7])
  : t === 'school' ? R('classroom', 'steel', 10, 9, 3.2, [5, 5]) : t === 'hotel' ? R('lobby', 'glass', 14, 12) : t === 'gym' ? R('fitness', 'glass', 15, 18, 4.2) : t === 'works' ? R('works', 'steel', 16, 18, 5.6, [4, 5]) : t === 'fire' || t === 'civic' ? R('counter', 'glass', 12, 12) : null;
// what the map says is in it (stands.js): the trade there's most of
function mapped(f, big) { const all = standsIn(f), solo = all.length && all.every(p => p.trade === all[0].trade) && /^(hall|church|works)$/.test(all[0].trade), L = all.filter(p => !big || solo || /^(market|retail|fitness)$/.test(p.trade)), n = {}; /* (a counter inside a big store doesn't make the store) */ for (const p of L) n[p.trade] = (n[p.trade] || 0) + 1; const t = big && n.market ? 'market' : Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (!t) return null;
  const as = { church: 'church', classroom: 'school', lobby: 'hotel', fitness: 'gym', works: 'works', clinic: 'clinic', office: 'office', bank: 'bank', counter: 'civic' }[t]; return as ? byTrade(as) : t === 'hall' ? R('hall', 'pair', 14, 18, 5, [4.5, 5]) : big && /market|retail/.test(t) ? R(t, 'glass', 26, 24, 4.2) : R(t, 'glass', 11, 14); }
export function placeOf(P, h, f) {
  const T = P.type, t = P.sign && P.sign.trade, K = f && !/^(shed|barn|greenhouse|garage|apartment|house|row|hotel|church)$/.test(T) && mapped(f, T === 'bigbox'); if (K) return K;
  if (T === 'shop' || T === 'strip') return byTrade(t, h) || R(SHOPS[h % SHOPS.length], 'glass', 10, 14);
  if (T === 'bigbox') return R(h % 3 ? 'market' : 'retail', 'glass', 26, 24, 4.2);
  if (T === 'warehouse') return P.sub === 'gym' ? byTrade('gym') : byTrade('works');
  if (T === 'office') return byTrade(t === 'clinic' || t === 'bank' ? t : 'office');
  if (T === 'civic') return P.sub === 'school' || t === 'school' ? byTrade('school') : t === 'clinic' || t === 'office' ? byTrade(t) : byTrade('civic');
  if (T === 'church') return byTrade('church'); if (T === 'hall') return P.sub === 'gym' ? byTrade('gym') : R('hall', 'pair', 14, 18, 5, [4.5, 5]); if (T === 'hotel') return byTrade('hotel');
  if (T === 'shed') return R('shed', 'wide', 6, 7, 2.6, [1.8, 1.8]); if (T === 'barn') return R('barn', 'barn', 14, 16, 5.2, [4, 5]); if (T === 'greenhouse') return R('greenhouse', 'wide', 9, 16, 3.2, [2.4, 3]);
  if (T === 'apartment') return R('flat', 'home', 10, 9.5, 2.6, [4.4, 5]); if (T === 'garage') return R('garage', 'plank', 7, 7, 2.6, [2.2, 2.4]); // (a flat has the rooms of a house: homes/)
  return null; }

// what a session has made by hand for one building
const HAND = []; export function handMade(q) { HAND.push(q); }
const handAt = B => HAND.find(q => Math.hypot(B.cx - q.x, B.cz - q.z) < (q.r || 60) && pip(q.x, q.z, B.flat));

export const WHY = {}; const no = k => { WHY[k] = (WHY[k] || 0) + 1; WHY.last = (WHY.last || '') + k + ' '; }; // why walls were turned down (tools/world/places.mjs)
// (where nothing fits, once more with a single door and a small room behind it)
export function entryFor(B, q) { return entryOf(B, q) || entryOf(B, q, true); }
function entryOf(B, q, small) {
  const P = B.plan, { fr, roles, g, heightAt } = q, h = hash(Math.round(B.cx * 4) * 73856093 ^ Math.round(B.cz * 4) * 19349663), hand = handAt(B), S0 = placeOf(P, h, B.flat), S = hand ? { ...(S0 || byTrade('civic')), ...hand, min: [3, 3.6] } : S0 && small ? { ...S0, door: ['wide', 'barn', 'pair'].includes(S0.door) ? 'plank' : S0.trade === 'flat' ? 'home' : 'steel', min: S0.trade === 'flat' ? [4.05, 4.05] : [1.9, 1.9] } : S0; if (!S) return null; if (hand && hand.own) return null; // (own: that session draws the whole building and its door itself)
  const d = DOORS[S.door], rank = r => r === 1 ? 0 : r === 3 ? 1 : r === 0 ? 2 : 3, cw = B.flat.length > 5 && wind(B.flat) > 0; let best = null;
  const walls = fr.filter(f => f.len > d.w * 0.55 + 0.7 && !(q.skip && q.skip.has(f.i))).sort((a, b) => rank(roles[a.i]) - rank(roles[b.i]) || b.len - a.len)
    .slice(0, small ? 12 : 6); for (const f0 of walls) {
    const L = f0.len, f = cw ? { ...f0, ax: f0.ax + f0.tx * L, az: f0.az + f0.tz * L, tx: -f0.tx, tz: -f0.tz } : f0, flip = u => cw ? L - u : u, w = Math.min(d.w, L - 0.6), ops = openings({ style: P.style, role: roles[f0.i] || 0, len: L, fH: q.vt, floors: q.floors, seed: q.seeds[f0.i], gBit: q.gBit[f0.i], gSide: q.gSide });
    const at = [], painted = ops.find(o => o.k === 'door' || o.k === 'entry') || ops.filter(o => o.k === 'store' && o.door).sort((a, b) => Math.abs((a.u0 + a.u1) / 2 - L / 2) - Math.abs((b.u0 + b.u1) / 2 - L / 2))[0]; if (hand && hand.at) at.push((hand.at[0] - f.ax) * f.tx + (hand.at[1] - f.az) * f.tz);
    if (painted) at.push(flip(painted.door ? (painted.door[0] + painted.door[1]) / 2 : (painted.u0 + painted.u1) / 2)); else for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) at.push(L * t);
    for (const u of at) { if (u < w / 2 + 0.25 || u > L - w / 2 - 0.25 || (P.type === 'garage' && ops.some(o => o.k === 'garage' && flip(u) > o.u0 - w / 2 - 0.15 && flip(u) < o.u1 + w / 2 + 0.15))) { no('narrow'); continue; } const X = (a, b) => f.ax + f.tx * a - f.ox * b, Z = (a, b) => f.az + f.tz * a - f.oz * b, yf = heightAt(X(u, -0.7), Z(u, -0.7));
      if (q.other(X(u, -1.5), Z(u, -1.5))) { no('neighbour'); continue; } if (Math.abs(heightAt(X(u, -2), Z(u, -2)) - yf) > 0.7 || Math.abs(heightAt(X(u - w / 2, -0.7), Z(u - w / 2, -0.7)) - yf) > 0.3 || Math.abs(heightAt(X(u + w / 2, -0.7), Z(u + w / 2, -0.7)) - yf) > 0.3) { no('steep'); continue; }
      const r = roomBehind(B.flat, X, Z, u, w, L, S, yf, heightAt); if (!r) { no('shallow'); continue; } const top = P.roof.form === 'flat' ? Math.min(q.wallTop, B.top) - 0.35 : q.wallTop - 0.02, st = q.floors > 1 ? (P.style === 3 ? Math.max(3.4, q.vt / q.floors) : Math.max(2.6, q.vt / q.floors)) - 0.3 : 99, H = Math.min(S.H, top - r.y, storey(g, st, r.y) - r.y), dh = Math.min(d.h, H - 0.06); if (dh < 1.95) { no('low'); continue; }
      const score = Math.min(r.W * r.D, 160) - rank(roles[f0.i]) * 30; if (best && score <= best.score) continue; best = { score, i: f0.i, f, u, w, h: dh, y: r.y, yf, W: r.W, D: r.D, H, u0: r.u0, X, Z, ops, flip, S, d, hand };
    }
    if (best && best.score > 40) break; }
  if (!best) return null; const E = best, c = E.d.c[h % E.d.c.length]; Object.assign(E, { trade: S.trade, door: S.door, col: c, seed: h, name: (hand && hand.name) || (P.sign && P.sign.name) || '', hi: E.d.hi, two: !!E.d.two, glass: !!E.d.glass, cut: [E.flip(E.u - E.w / 2), E.flip(E.u + E.w / 2)].sort((a, b) => a - b) }); E.wins = windowsOf(E, P, g, q); return E;
}
// the ceiling over a floor at y: a building on a slope is come into on whichever storey the ground reaches there
const storey = (g, st, y) => { let c = g + st; while (c - y < 2.3 && st > 1) c += st + 0.3; return c; };
const wind = f => { let S = 0; for (let i = 0, n = f.length / 2; i < n; i++) { const j = (i + 1) % n; S += f[i * 2] * f[j * 2 + 1] - f[j * 2] * f[i * 2 + 1]; } return S; };
// the biggest room behind a door: how far you can go in from each half metre of the wall before you come out of the building or up against the hill, then the best rectangle that has the door in it
function roomBehind(flat, X, Z, u, w, L, S, yf, heightAt) {
  const s = 0.5, n = Math.floor(L / s), deep = new Float32Array(n), lim = S.D + 0.7; for (let k = Math.max(0, Math.floor((u - S.W) / s)); k < Math.min(n, (u + S.W) / s); k++) { const a = (k + 0.5) * s; let v = 0.35; for (; v < lim; v += s) { const x = X(a, v), z = Z(a, v); if (!pip(x, z, flat) || heightAt(x, z) > yf + 0.32) break; } deep[k] = v - s + 0.2; }
  const a = Math.max(0, Math.floor((u - w / 2 - 0.2) / s)), b = Math.min(n - 1, Math.floor((u + w / 2 + 0.2) / s)); let lo = 1e9, best = null; for (let k = a; k <= b; k++) lo = Math.min(lo, deep[k]); if (lo - 0.5 < S.min[1]) return null;
  for (let D = Math.min(lo, lim); D - 0.5 >= S.min[1]; D -= 0.5) { let p = a, r = b; for (;;) { const cp = p > 0 && deep[p - 1] >= D, cr = r < n - 1 && deep[r + 1] >= D; if ((r - p + 1) * s >= S.W || (!cp && !cr)) break; if (cp && (!cr || a - p <= r - b)) p--; else r++; } const W = (r - p + 1) * s - 0.3, d = D - 0.5; if (W < S.min[0]) continue; const score = W * d * (W > d * 2.4 || d > W * 2.6 ? 0.7 : 1); if (!best || score > best.score) best = { score, W, D: d, u0: p * s + 0.15 }; }
  if (!best) return null; let gm = yf; const nx = Math.ceil(best.W / 0.8), nz = Math.ceil(best.D / 0.8); for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { const x = best.u0 + best.W * i / nx, z = 0.3 + best.D * k / nz; gm = Math.max(gm, heightAt(X(x, z), Z(x, z))); } best.y = Math.max(yf + 0.03, gm + 0.04); // (closer than a metre: at two or three the ground came up through the floor between them)
   return best; }
// the windows its front wall shows, seen from inside
function windowsOf(E, P, g, q) { const y = g - E.y, st = Math.max(3.4, q.vt / q.floors), L = E.f.len, R = P.style === 3 ? [[0.3, L - 0.3, 0.95, st - 0.5]] : E.ops.filter(o => (o.k === 'win' && !o.fl) || o.k === 'store' || o.k === 'entry').map(o => [...[E.flip(o.u0), E.flip(o.u1)].sort((a, b) => a - b), o.v0, o.v1]), dl = E.u - E.w / 2 - 0.3, dr = E.u + E.w / 2 + 0.3, out = [];
  for (const [a, b, c, d] of R) for (const [p, r] of b < dl || a > dr ? [[a, b]] : [[a, dl], [dr, b]]) { const x0 = Math.max(0.3, p - E.u0), x1 = Math.min(E.W - 0.3, r - E.u0), y0 = Math.max(0.25, c + y), y1 = Math.min(E.H - 0.25, d + y); if (x1 - x0 > 0.45 && y1 - y0 > 0.4) out.push([x0, x1, y0, y1]); } return out.sort((a, b) => (b[1] - b[0]) * (b[3] - b[2]) - (a[1] - a[0]) * (a[3] - a[2])).slice(0, 6); }

export const entryHoles = (E, g) => ({ u0: E.cut[0], u1: E.cut[1], v0: E.y - g, v1: E.y - g + E.h, d: 0.25, paint: E.glass ? '#1d2224' : hx(E.col) });
const inIt = (E, b) => { const x = b.x - E.f.ax, z = b.z - E.f.az, u = x * E.f.tx + z * E.f.tz, o = Math.abs(x * E.f.ox + z * E.f.oz); return o < 1.0 && Math.abs(u - E.u) < E.w / 2 + 0.16 && b.y < E.y + E.h - 0.05; };
export const entryClear = (E, items) => items.filter(b => !inIt(E, b) || b.sx > E.w + 1.5);
export function entryKit(E, near) {
  const { f, u, w, h, y } = E, out = [], ry = Math.atan2(f.ox, f.oz), add = (k, hi, du, v, d, sx, sy, sz, c) => out.push({ k, hi, x: f.ax + f.tx * (u + du) + f.ox * d, y: y + v, z: f.az + f.tz * (u + du) + f.oz * d, ry, sx, sy, sz, c });
  if (near) { add(null, E.hi, 0, 0.01, -0.12, w, h - 0.01, 1, E.col); if (E.glass) { add(null, 'lamp-updown', w / 2 + 0.42, 1.95, 0.005, 1, 1, 1, 0xffffff); add(null, 'wash1', w / 2 + 0.42, 1.95, 0.005, 1, 1, 1, 0xffffff); } else if (!(E.trade === 'flat' && E.ops.some(o => o.k === 'door'))) { /* (a painted front door has its lamp already, bldkit.js) */ const lamp = E.door === 'pair' ? ['lamp-coach', 'wash0'] : ['lamp-barn', 'wash2']; for (const s of E.door === 'pair' ? [-1, 1] : [0]) for (const k of lamp) add(null, k, s * (w / 2 + 0.4), s ? 1.85 : h + 0.32, 0.005, 1, 1, 1, 0xffffff); } return out; }
  const t = E.glass ? 0.07 : 0.11, k = E.glass ? 'metal' : 'box', hi = E.glass ? 'boardM' : 'board', c = E.glass ? E.col : E.door === 'steel' ? 0x6f7274 : 0xd9d2c2; for (const s of [-1, 1]) add(k, hi, s * (w / 2 + t / 2 - 0.01), 0, 0.02, t, h + t, 0.08, c); add(k, hi, 0, h - 0.01, 0.02, w + t * 2, t, 0.08, c);
  if (E.y - E.yf > 0.06) add('box', 'board', 0, E.yf - E.y - 0.05, 0.35, w + 0.5, E.y - E.yf + 0.04, 0.72, 0xa9a59b); // a step up to it
  if (E.glass) { const cw = w + 1.5; add('metal', 'boardM', 0, h + 0.3, 0.6, cw, 0.12, 1.2, E.col); for (const s of [-1, 1]) add('metal', 'boardM', s * (cw / 2 - 0.12), h + 0.42, 0.5, 0.03, 0.5, 0.03, E.col); } // a flat canopy over the way in
  return out; }

// ---- the doors there are, by where they stand
const CELL = 64, at = new Map(), key = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
// a flat's outline and openings, for the planner of the houses (homes/plan.js): its street wall at z = 0
const flatPlan = E => ({ P: [[0, 0], [E.W, 0], [E.W, E.D], [0, E.D]], u0: E.u0, w0: 0, seed: E.seed % 9973 + 7, ops: [{ k: 'door', d: 0.12, x: E.u - E.u0, z: 0, w: E.w, y0: 0, y1: E.h, nx: 0, nz: -1 }, ...E.wins.filter(q => q[3] - q[2] > 0.5).map(([a, b, c, d]) => ({ k: 'win', d: 0.1, x: (a + b) / 2, z: 0, w: b - a, y0: c, y1: Math.min(d, 2.3), nx: 0, nz: -1 }))] });
export function enter(B, E) { if (B.way) return; if (E.trade === 'flat') { B.way = { name: 'flat', E }; moveIn(B, { f: E.f, y: E.y, front: { u: E.u, w: 0, nu: 0, nw: -1, wide: E.w, k: E.hi, c: E.col, two: false }, gate: null, year: 1962 + E.seed % 50, seed: E.seed, plan: () => flatPlan(E), area: { x: (E.u0 + E.W / 2), z: E.D / 2, hu: E.W / 2, hv: E.D / 2 } }); return; }
  const { f, u } = E, x = f.ax + f.tx * u + f.ox * 0.6, z = f.az + f.tz * u + f.oz * 0.6, S = B.way = { name: E.name || E.trade, x, z, B, E, bay: { B, C: { built: true }, w: { ax: f.ax, az: f.az, ux: f.tx, uz: f.tz, nx: f.ox, nz: f.oz, L: f.len }, c: u, dc: u, dw: E.w, dh: E.h, width: E.W, depth: E.D, base: E.y, top: E.y + E.H, h: E.seed, cat: E.trade, name: E.name, room: { u0: E.u0, W: E.W, D: E.D, H: E.H, fy: E.y }, wins: E.wins, leaf: { hi: E.hi, two: E.two, glass: E.glass, c: E.col }, look: E.hand && E.hand.look, fit: E.hand && E.hand.fit } }; const k = key(x, z); let c = at.get(k); if (!c) at.set(k, c = []); c.push(S); }
export function doorsNear(x, z, r, fn) { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const c = at.get(i * 100003 + j); if (c) for (let n = c.length - 1; n >= 0; n--) { const s = c[n]; if (s.B.gone) c.splice(n, 1); else fn(s); } } }
