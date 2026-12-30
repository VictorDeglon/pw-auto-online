// Road-aware ground height.
//
// The terrain is a 12.8 m height grid; roads were draped on it as ribbons whose two edges sat at different terrain
// heights, so a road along a swale became a tilted plane bridging the dip while its centre line (and the wheels of
// every car) sampled the lower terrain under it: markings vanished into the asphalt and cars sank through it. Here
// the road surface is defined once, from the centre-line terrain profile, and `surfaceAt` is folded into the game's
// `heightAt`, so physics, the asphalt ribbon, markings, curbs and the carved terrain all agree.
//
// Cross-section (d = lateral distance from the centre line, w = asphalt width):
//   |d| <= w/2                 asphalt, falling CROWN from the centre line to the gutters
//   w/2 < |d| <= w/2 + sw      sidewalk / shoulder: flat; +0.15 m curb if the road has a curb, level otherwise
//   ... + FLAT                 road bed: a level bench 0.1 m under the walk. The coarse terrain mesh has 12.8 m
//                              triangles, so any vertex near a road that kept its natural height tilted a triangle
//                              up through the asphalt (markings fading up close, grass and slopes poking through).
//   ... + band                 cut / fill slope back to the natural terrain
// Which roads get a curb and sidewalk is decided from building density (rural north Poway has dirt shoulders).
//
// Where streets meet, one of them has the junction (the one that runs through, then the wider: _planNodes) and keeps its
// surface to its asphalt's edge; the others come in at that edge and ease into their own crown over JOIN metres (_surf).
// Which street a point is on is worked out for the point itself there, not for its 4 m cell. Before, nearly every
// junction had a step of 10 cm or more somewhere on its asphalt (a crown meeting a gutter, or a raised walk over the mouth).
//
// The terrain function may answer null where the ground isn't known yet (the outer world's tiles stream in: a road
// reaching into a tile whose data hasn't arrived). A profile built then fills the gap from the nearest known ground
// and is provisional: it's built again once more ground has arrived (opts.epoch() changes), as is any profile pinned
// to it. Before this, such a profile kept whatever the fallback guessed (80 m off in places) for good, and every side
// street pinned to it rose to meet it: ramps that threw cars into the air.

import { narrow, TAPER, warped } from './lanes.js';
import { even } from './towns/coast/evengrade.js'; // (the line that bends least)
import { retain, railing } from './retain.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)

const CELL = 4;      // raster cell (m); the raster only decides WHICH road a point belongs to, distances are exact. Where two roads' asphalt
// reaches into one cell the point itself decides (_pick): by cells, a side street's mouth was partly the main road's raised walk
const EDGE = 0.01;    // the curb line itself is the gutter's (m): what's drawn along it, asphalt and gutter, asks for points right on it, and rounding sent 4 in 10 up onto the walk
const FLARE = 0.9;   // beside a drive's mouth the walk comes down to it over this much (m): the standard's 3 ft wings
export const APRON_L = 1.0, LIP = 0.025; // a house's drive climbs from its 1 in lip at the gutter to the walk's height in its first metre; the walk behind that stays level
const JOIN = 15, MIX_R = 5; // where two streets meet, the one that gives way eases into the other's edge over its last JOIN metres; roads that only pass each other (carriageways side by side, a ramp along a road) over MIX_R (_surf)
const MIX = JOIN;    // how far off its asphalt a road is still looked at for that (m; no less than JOIN, or its say would end at a cell's edge): which roads those are is kept by raster cell
const LV = 4.5; // how wide the road round a junction is levelled (m): _surf
const FLATTEN = 40; // m over which a road loses its crown before a bridge
const BELL = new Float64Array(49); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) BELL[(i + 3) * 7 + j + 3] = Math.exp(-(i * i + j * j) * CELL * CELL / (2 * LV * LV)); // (each cell's say in it)
const CREST = 2; // the crown is round this far each side of the middle (m)
export const CROWN = 0.02, CURB_H = 0.15, LIFT = 0.0, FLAT = 14, BENCH = 0; // a 2% crown sheds water to the gutters; a real 15 cm curb where the road has one; the walk and the bench behind it sit up at curb height
const APRON_C = [0, 1.5, 4.5, 9, 14]; // a curbed street's graded strip behind the walk (apronRings: the others')
const SEGS = 16; // _query: a road longer than this many segments is searched block by block
const PSTEP = 4, PSIGMA = 20; // long-profile sample spacing and smoothing (m): roads ride over the 12.8 m terrain facets
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const crownAt = d => CROWN * (d < CREST ? d * d / (2 * CREST) : d - CREST / 2); // how far the asphalt lies below its middle, d metres off it: a crown rolled round, not two planes with a ridge between (felt by whoever crossed it)
// a road's profile: samples evenly spaced from its start to its very end, PSTEP or a little less apart. (They were every PSTEP
// and one more at the end, a few centimetres on, read everywhere as a whole step: 321 streets ended in a bump, a metre of
// hill climbed in the last hand's width.) profN: how many; stepOf: how far apart; pidx: a distance along it as an index
const profN = L => Math.max(2, Math.ceil(L / PSTEP) + 1), stepOf = L => L / (profN(L) - 1) || PSTEP;
const pidx = (n, L, s) => L > 0 ? Math.max(0, Math.min(1, s / L)) * (n - 1) : 0;
// the smoothing by class: a parkway is graded in long even grades, a lane follows the land more closely, a drive closer still
const SIGMA = [48, 36, 32, 28, 24, 22, 16];
const LOT_SG = 6; // a lane inside a parking lot (r.lot, lanes.js) lies on the lot: smoothed like a street it rode up to 4 m over it
const CAP = 4.5; // ...but a smoothed grade stays within this (m) of the land under it (_smooth)
// bridges (opts.levels): a deck clears a road under it by CLEAR over that road's surface (5.1 m of headroom, the deck's
// 1.2 m and some to spare); its approaches climb to it at RAMP_G, never over less than RAMP_MIN
const CLEAR = 6.9, CLEAR_PATH = 3.6, RAMP_G = 0.055, RAMP_MIN = 30, DECK_EDGE = 0.9;

function segClosest(px, pz, ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  out.x = ax + dx * t; out.z = az + dz * t; out.t = t; return out;
}

// the point s metres along polyline p ([x, z, ...]), into out ([x, z]); and the way it runs there (out[2], out[3])
// where segments ab and cd cross (inside both, not at an end): [x, z, t along ab, u along cd], else null
function segX(ax, az, bx, bz, cx, cz, dx, dz) {
  const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [ax + (bx - ax) * t, az + (bz - az) * t, t, u] : null;
}
const CUM = new WeakMap(); // how far along each corner of a line is: walked once, not for every point asked for
function pointAlong(p, s, out) {
  let c = CUM.get(p); if (!c || c.length !== p.length >> 1) { c = new Float64Array(p.length >> 1); for (let k = 2; k < p.length; k += 2) c[k >> 1] = c[(k >> 1) - 1] + hyp(p[k] - p[k - 2], p[k + 1] - p[k - 1]); CUM.set(p, c); }
  if (c.length < 2) { out[0] = p[0]; out[1] = p[1]; out[2] = 1; out[3] = 0; return out; }
  let a = 0, b = c.length - 2; while (a < b) { const m = (a + b) >> 1; if (c[m + 1] >= s) b = m; else a = m + 1; }
  const k = a * 2, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = hyp(dx, dz), f = L ? Math.max(0, Math.min(1, (s - c[a]) / L)) : 0;
  out[0] = p[k] + dx * f; out[1] = p[k + 1] + dz * f; out[2] = L ? dx / L : 1; out[3] = L ? dz / L : 0; return out;
}

// a median's end in town: rounded, as they're poured (the chains drawn in to a half circle over the last metres). end 0 the start, 1 the end
function nose(r, end) {
  const n = r.gap.length, k = end ? n - 1 : 0, o = end ? n - 2 : 1; if (n < 2) return; const P = c => [c[k * 2], c[k * 2 + 1]], Q = c => [c[o * 2], c[o * 2 + 1]], a = P(r.L), b = P(r.R), a1 = Q(r.L), b1 = Q(r.R);
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let dx = mx - (a1[0] + b1[0]) / 2, dz = mz - (a1[1] + b1[1]) / 2; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; const hw = hyp(b[0] - a[0], b[1] - a[1]) / 2, d = Math.min(hw, 1.6), L = [], R = [], G = [];
  const N = Math.max(5, Math.min(14, Math.ceil(Math.PI / 2 / Math.sqrt(0.08 / Math.max(0.3, hw))))), F = []; for (let i = 1; i < N; i++) F.push(90 * i / N); F.push(88.5); // (round to a centimetre)
  for (const f of F) { const c = Math.cos(f * Math.PI / 180), s = Math.sin(f * Math.PI / 180), x = mx + dx * d * s, z = mz + dz * d * s; L.push([x + (a[0] - mx) * c, z + (a[1] - mz) * c]); R.push([x + (b[0] - mx) * c, z + (b[1] - mz) * c]); G.push(r.gap[k] * c); }
  if (end) { r.L.push(...L.flat()); r.R.push(...R.flat()); r.gap.push(...G); } else { r.L.unshift(...L.reverse().flat()); r.R.unshift(...R.reverse().flat()); r.gap.unshift(...G.reverse()); }
}

// a point of a median's outline (a: its side, b: the other) moved e metres in, square to its own edge there: straight across to the other side it came out beyond it where the end is round. For what is drawn (index.html paveMedian) and for the feet
function medianIn(a, b, k, e, out = [0, 0]) {
  const n = a.length / 2; let x = 0, z = 0, c = 0; for (let j = Math.max(0, k - 1); j <= Math.min(n - 2, k); j++) { const u = a[j * 2 + 2] - a[j * 2], v = a[j * 2 + 3] - a[j * 2 + 1], l = hyp(u, v); if (l < 1e-6) continue; x += v / l; z -= u / l; c++; }
  const l = hyp(x, z) || 1, s = ((a[k * 2] - b[k * 2]) * x + (a[k * 2 + 1] - b[k * 2 + 1]) * z < 0 ? -1 : 1) / l, w = Math.min(1.4, c / l) * e; out[0] = a[k * 2] - x * s * w; out[1] = a[k * 2 + 1] - z * s * w; out[2] = x * s; out[3] = z * s; return out; // (and the way the curb looks there)
}
// the road's height at a point on a median's outline, where at() may already be up on its curb: asphalt laid up to one climbed it
const besideCurb = (at, x, z) => { const h = at(x, z), m = Math.min(at(x + 0.06, z), at(x - 0.06, z), at(x, z + 0.06), at(x, z - 0.06)); return h - m > 0.06 ? m : h; };

// a median is never narrower than its own two curbs (beside a turn lane the room between the halves can shrink to nothing)
function atLeast(r, w) {
  const { L, R, gap } = r, n = gap.length; for (let k = 0; k < n; k++) { if (gap[k] >= w) continue; const i = Math.max(0, k - 1) * 2, j = Math.min(n - 1, k + 1) * 2, dx = L[j] + R[j] - L[i] - R[i], dz = L[j + 1] + R[j + 1] - L[i + 1] - R[i + 1], l = hyp(dx, dz) || 1, x = (L[k * 2] + R[k * 2]) / 2, z = (L[k * 2 + 1] + R[k * 2 + 1]) / 2;
    const s = (L[k * 2] - x) * -dz + (L[k * 2 + 1] - z) * dx < 0 ? -1 : 1, ox = -dz / l * s * w / 2, oz = dx / l * s * w / 2; L[k * 2] = x + ox; L[k * 2 + 1] = z + oz; R[k * 2] = x - ox; R[k * 2 + 1] = z - oz; gap[k] = w; }
}
const inMedian = (m, x, z) => { let c = false; const n = m.L.length / 2, N = n * 2, px = k => k < n ? m.L[k * 2] : m.R[(N - 1 - k) * 2], pz = k => k < n ? m.L[k * 2 + 1] : m.R[(N - 1 - k) * 2 + 1]; for (let i = 0, j = N - 1; i < N; j = i++) if ((pz(i) > z) !== (pz(j) > z) && x < (px(j) - px(i)) * (z - pz(i)) / (pz(j) - pz(i)) + px(i)) c = !c; return c; };
// What the surface keeps per cell, in typed arrays by blocks of 64 x 64 cells made when first written: a Map of a million cells is slow to look into, and took a quarter of the game's memory.
// Pairs: cell -> undefined, two roads packed in a number (a * 65536 + b), or a list of three or more
class Pairs {
  constructor(nx, nz) { this.nx = nx; this.px = (nx >> 6) + 1; this.pg = new Array(this.px * ((nz >> 6) + 1)).fill(null); this.lists = new Map(); this.size = 0; }
  get(o) { const z = Math.floor(o / this.nx), x = o - z * this.nx, P = this.pg[(z >> 6) * this.px + (x >> 6)]; if (P === null) return undefined; const v = P[(z & 63) << 6 | x & 63]; return v === 0 ? undefined : v === 4294967295 ? this.lists.get(o) : v; }
  set(o, v) { const z = Math.floor(o / this.nx), x = o - z * this.nx, k = (z >> 6) * this.px + (x >> 6), P = this.pg[k] || (this.pg[k] = new Uint32Array(4096)), i = (z & 63) << 6 | x & 63; if (P[i] === 0) this.size++; if (typeof v === 'number') P[i] = v; else { P[i] = 4294967295; this.lists.set(o, v); } }
  each(f) { this.pg.forEach((P, k) => { if (!P) return; const X = (k % this.px) << 6, Z = Math.floor(k / this.px) << 6; for (let i = 0; i < 4096; i++) if (P[i]) { const o = (Z + (i >> 6)) * this.nx + X + (i & 63); f(o, P[i] === 4294967295 ? this.lists.get(o) : P[i]); } }); }
}
// Bits: a set of cells
class Bits { constructor(n) { this.b = new Uint8Array((n >> 3) + 1); } add(o) { this.b[o >> 3] |= 1 << (o & 7); } has(o) { return o >= 0 && (this.b[o >> 3] & 1 << (o & 7)) !== 0; } }
// Spots: cell -> its road (0: not asked yet, 65535: none) and a height
class Spots {
  constructor(nx, nz) { this.px = (nx >> 6) + 1; const n = this.px * ((nz >> 6) + 1); this.R = new Array(n).fill(null); this.H = new Array(n).fill(null); this.size = 0; }
  put(x, z, r, h) { const k = (z >> 6) * this.px + (x >> 6), i = (z & 63) << 6 | x & 63; if (!this.R[k]) { this.R[k] = new Uint16Array(4096); this.H[k] = new Float64Array(4096); } this.R[k][i] = r; this.H[k][i] = h; this.size++; }
}
// Planes: (cell, road) -> three numbers; a hash with open addressing. at() gives the slot (-1: not there), V the numbers (NaN first: known to have none)
class Planes {
  constructor(bits = 12) { this.size = 0; this._make(bits); }
  _make(bits) { const n = 1 << bits; this.bits = bits; this.mask = n - 1; this.O = new Int32Array(n); this.K = new Uint16Array(n); this.V = new Float64Array(n * 3); }
  at(o, r) { const O = this.O, K = this.K, m = this.mask, k = o + 1; let i = (Math.imul(k, 0x9E3779B1) ^ Math.imul(r + 1, 0x85EBCA6B)) >>> (32 - this.bits); while (O[i] !== 0) { if (O[i] === k && K[i] === r) return i; i = i + 1 & m; } return -1; }
  put(o, r, a, b, c) { if (this.size * 5 > this.mask * 3) { const { O, K, V } = this; this._make(this.bits + 1); for (let i = 0; i < O.length; i++) if (O[i]) this._put(O[i], K[i], V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); } this.size++; return this._put(o + 1, r, a, b, c); }
  _put(k, r, a, b, c) { const m = this.mask; let i = (Math.imul(k, 0x9E3779B1) ^ Math.imul(r + 1, 0x85EBCA6B)) >>> (32 - this.bits); while (this.O[i] !== 0) i = i + 1 & m; this.O[i] = k; this.K[i] = r; const V = this.V; V[i * 3] = a; V[i * 3 + 1] = b; V[i * 3 + 2] = c; return i; }
}
// given (opts.given): roads whose heights are worked out beforehand (src/world/grades.js: the outer tiles). They keep them: no smoothing, no lift, no pin; the
// paths and drives between them, which have none, come in at theirs. Their bridges, and tunnels ('t', a layer under 0: like a deck, but the ground lies over it), come with them.
export class RoadSurface {
  // roads: D.roads ([nameIdx, type, width, pts, mph]); buildings: D.buildings
  constructor(roads, buildings, opts = {}) {
    this.roads = roads; this.bank = !!opts.bank; this.shelf = this.bank ? 1.2 : FLAT; this.band = opts.band ?? (this.bank ? 26 : 16); /* (bank: the outer tiles: the land keeps its shape beside a road, _bank) */ this.flush = opts.flush && opts.flush.length ? { lines: opts.flush, grid: null } : null; this.pave = opts.pave || []; this.own = opts.own || null; /* (own(x, z), 0 to 1: ground a town has made for itself, a stadium under a bank: no road's shelf lies over it) */ // (data/medians.json: flush, where a divided street's middle is only painted; pave, the bare bits its junctions leave, [x0, z0, x1, z1] in tenths of a metre)
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const r of roads) { const p = r[3]; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); } }
    this.x0 = x0 - 40; this.z0 = z0 - 40;
    this.nx = Math.ceil((x1 + 40 - this.x0) / CELL); this.nz = Math.ceil((z1 + 40 - this.z0) / CELL);
    this.cells = new Uint16Array(this.nx * this.nz); // road index + 1, 0 = none
    this.score = new Float32Array(this.nx * this.nz).fill(1e9); // metres past the owner's asphalt edge (< 0: on it)
    // per road: sidewalk width (0 = dirt shoulder), curb flag
    // how built-up a place is: building footprint area within ~150 m, in houses (250 m2 each). A count of buildings made
    // downtown and the business parks (a few huge buildings a block) country roads, with dirt shoulders and trails.
    const BG = 50, bg = new Map();
    for (const b of buildings) {
      const p = b[2], n = p.length / 2; let x = 0, z = 0, A = 0; for (let i = 0, j = n - 1; i < n; j = i++) { x += p[i * 2]; z += p[i * 2 + 1]; A += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; }
      const k = Math.floor(x / n / BG) * 100000 + Math.floor(z / n / BG); bg.set(k, (bg.get(k) || 0) + Math.max(0.3, Math.abs(A) / 2 / 250));
    }
    const built = (x, z) => { const gx = Math.floor(x / BG), gz = Math.floor(z / BG); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += bg.get((gx + a) * 100000 + gz + b) || 0; return s; };
    const n = roads.length; this.sw = new Float32Array(n); this.curb = new Uint8Array(n); this.len = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [, t, w, p] = roads[i]; let L = 0;
      for (let k = 0; k < p.length - 2; k += 2) L += hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]);
      this.len[i] = L;
      const m = p.length >> 1, mid = m >> 1, dens = Math.max(built(p[mid * 2], p[mid * 2 + 1]), built(p[0], p[1]), built(p[m * 2 - 2], p[m * 2 - 1])); // the busiest of its ends and middle
      if (t === 6) { this.sw[i] = 0.6; this.curb[i] = 0; }                                  // driveways / service: a hair of shoulder
      else if (t === 0) { this.sw[i] = 3.0; this.curb[i] = 0; }                             // highway: paved shoulder, no curb
      else if (roads[i].x && roads[i].x.link) { this.sw[i] = roads[i].x.link === 2 ? 0.3 : 1.2; this.curb[i] = roads[i].town ? 1 : 0; } // a turn's own lane, in a median or round a corner's island: a curb, no walk
      else if (roads[i].town !== undefined ? roads[i].town : dens >= 2.5 || (t <= 2 && dens >= 1.2)) { this.sw[i] = t <= 2 ? 3.0 : t === 3 ? 2.4 : 2.0; this.curb[i] = 1; } // town: curb, gutter, sidewalk
      else { this.sw[i] = t <= 3 ? 2.0 : 1.2; this.curb[i] = 0; }                           // rural: dirt shoulder
    }
    // bridges: the stretches OpenStreetMap marks as one ([s0, s1] metres along), merged and kept inside the road
    this.spans = new Array(n).fill(null); this.dcells = null; this.given = opts.given || null; if (this.given) this.LIFT = new Map(); // (none to work out)
    if (opts.levels) {
      for (const [k, list] of Object.entries(opts.levels)) { const i = +k; if (!(i < n) || !roads[i]) continue;
        const sp = list.filter(v => (v[3] === 'b' && v[2] >= 1) || (this.given && (v[3] === 't' || v[3] === 'w'))).map(v => [Math.max(0, warped(roads[i], v[0])), Math.min(this.len[i], warped(roads[i], v[1])), v[2], v[3]]).filter(v => v[1] - v[0] >= 4).sort((a, b) => a[0] - b[0]);
        const m = []; for (const v of sp) { const l = m[m.length - 1]; if (l && v[0] <= l[1] + 2 && l[3] === v[3]) { l[1] = Math.max(l[1], v[1]); l[2] = Math.max(l[2], v[2]); } else m.push(v); } // ([s0, s1, OSM layer, 'b' a bridge, 't' a tunnel, 'w' on a fill between two walls])
        if (m.length) this.spans[i] = m; }
      this._extendSpans(); // (a road that is all bridge: a shoulder and a barrier, no curb; a long road keeps its walks off the deck)
      // a short stretch between two bridge pieces of the same way (over a median, at a joint the map split) is deck too
      const endDeck = (j, e) => { const sj = this.spans[j]; return !!sj && (e ? sj[sj.length - 1][1] >= this.len[j] - 1 : sj[0][0] <= 1); };
      for (let i = 0; i < n; i++) { if (this.spans[i] || !roads[i] || !(this.len[i] <= 45)) continue;
        const a = this._cont(i, 0), b = this._cont(i, 1);
        if (a >= 0 && b >= 0 && endDeck(a >> 1, a & 1) && endDeck(b >> 1, b & 1)) this.spans[i] = [[0, this.len[i], Math.min(this.spans[a >> 1][0][2], this.spans[b >> 1][0][2]), 'b']]; }
      // a deck stopping within a metre of its road's end (everything else counts it as reaching the end) reaches it: a
      // gap of a few tenths left a sliver of ground road at the joint, and no deck drawn there
      for (let i = 0; i < n; i++) { const m = this.spans[i]; if (!m) continue; if (m[0][0] <= 1) m[0][0] = 0; if (m[m.length - 1][1] >= this.len[i] - 1) m[m.length - 1][1] = this.len[i]; }
      for (let i = 0; i < n; i++) { const m = this.spans[i], t = roads[i] && roads[i][1]; // (a road that is all bridge: a shoulder and a barrier, no curb; a long road keeps its walks off the deck)
        if (m && m.length === 1 && m[0][0] <= 1 && m[0][1] >= this.len[i] - 1) { this.sw[i] = t === 0 ? 3.0 : t <= 2 ? 2.0 : t === 6 ? 0.6 : 1.2; this.curb[i] = 0; } }
      this.dcells = new Uint8Array(this.nx * this.nz); this.dlist = new Map(); // (any deck here; and which: decks cross over decks)
    }
    this._mixed = new Pairs(this.nx, this.nz); this._multi = new Pairs(this.nx, this.nz); this._ties = new Pairs(this.nx, this.nz); this._planNodes(); this._planFolds(); // (cells more than one road counts in: a pair packed in a number, or a list. _ties: two roads' asphalt reaches in; _multi: and where the walk of one reaches into a cell nearer to another, or a street's walk dipped to the lane's level beside a lane)
    // paint corridors, narrow roads first so wider ones win the overlaps
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => roads[a][2] - roads[b][2] || this.len[b] - this.len[a]);
    if (opts.defer) this.order = order; // the caller paints them (a few at a time: src/world/outer.js)
    else for (const i of order) this.paint(i);
    this.epoch = opts.epoch || null; this.prof = []; this.prov = []; this.hadProv = false; // provisional profiles: the epoch they were built in
    this.lvMax = Infinity; this._q = { road: -1, d: 0, cx: 0, cz: 0, tx: 0, tz: 0, s: 0, x: NaN, z: NaN }; this._c = { x: 0, z: 0, t: 0 }; this._blk = new WeakMap();
  }
  // ---------------------------------------------------------------- junctions
  // Where streets meet (they share a point: OpenStreetMap ways end on each other's middles as often as at each other's
  // ends), each corner between two neighbouring legs gets a curb return: a quarter circle of radius R tangent to both
  // curb lines, centred in the block. Each street's walk, curb and gutter stop where the return starts (cuts[ri][+1|-1]:
  // arclength intervals, sides as ribbon offsets count), its lines a crosswalk short of the junction (cuts[ri][0]), and
  // the fillet between the old square corner and the return is asphalt (surfaceAt, onAsphalt). corners: what to draw.
  // is (x, z) in a median?
  medianAt(x, z) {
    if (!this._mg) { const g = this._mg = new Map(); (this.medians || []).forEach((m, n) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of [m.L, m.R]) for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); } for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++) for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) { const k = i * 100003 + j; let l = g.get(k); if (!l) g.set(k, l = []); l.push(n); } }); }
    const l = this._mg.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)); return !!l && l.some(n => inMedian(this.medians[n], x, z));
  }
  // how high the ground between two carriageways lies at (x, z) as it is drawn (index.html paveMedian: flat from one edge to the other), without its thickness; null off it. at(x, z): the road surface; keep: its corners won't change any more
  medianTop(x, z, at, keep) {
    if (!this._mg) this.medianAt(x, z); const l = this._mg.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)); if (!l) return null;
    let best = null, rim = null; for (const i of l) { const m = this.medians[i], L = m.L, R = m.R, n = L.length / 2, e = m.town && m.t !== 0 ? m.usual < 1.9 ? 0.1 : 0.26 : 0; // (inside its curbs)
      const P = (k, a, b) => medianIn(a, b, k, e), H = keep ? m.top ||= new Float32Array(n * 2).fill(NaN) : null, y = (k, s, p) => { const j = k * 2 + s; if (H && H[j] === H[j]) return H[j]; const h = at(p[0], p[1]); if (H) H[j] = h; return h; };
      for (let k = 0; k < n - 1; k++) { if (Math.min(L[k * 2], L[k * 2 + 2], R[k * 2], R[k * 2 + 2]) > x || Math.max(L[k * 2], L[k * 2 + 2], R[k * 2], R[k * 2 + 2]) < x || Math.min(L[k * 2 + 1], L[k * 2 + 3], R[k * 2 + 1], R[k * 2 + 3]) > z || Math.max(L[k * 2 + 1], L[k * 2 + 3], R[k * 2 + 1], R[k * 2 + 3]) < z) continue; if (e) rim = m;
        const a = P(k, L, R), c = P(k + 1, R, L); for (const [q, s, v] of [[P(k + 1, L, R), k + 1, 0], [P(k, R, L), k, 1]]) { const ux = q[0] - a[0], uz = q[1] - a[1], vx = c[0] - a[0], vz = c[1] - a[1], D = ux * vz - uz * vx; if (Math.abs(D) < 1e-6) continue; const f = ((x - a[0]) * vz - (z - a[1]) * vx) / D, g = ((z - a[1]) * ux - (x - a[0]) * uz) / D; if (f < -1e-6 || g < -1e-6 || f + g > 1.000001) continue; const h = y(k, 0, a), t = h + (y(s, v, q) - h) * f + (y(k + 1, 1, c) - h) * g; if (best === null || t > best) best = t; } } }
    return best === null && rim && inMedian(rim, x, z) ? at(x, z) : best; // (on the curb round it: where the carriageway stops short of that, feet fell to the hillside under it, 1.3 m down)
  }
  medianIn(a, b, k, e) { return medianIn(a, b, k, e); } besideCurb(at, x, z) { return besideCurb(at, x, z); } // (for index.html paveMedian and paveFill)
  // the same for the asphalt between two roads (the wedge a ramp leaves by, a street through a median: fills, index.html paveFill)
  fillTop(x, z, at, keep) { const f = this.fills; if (!f || !f.length) return null; if (this._ff !== f) { this._ff = f; this._ft = Object.assign(Object.create(this), { _mg: null, medians: f.map(q => ({ L: q.flatMap(r => [r[0], r[1]]), R: q.flatMap(r => [r[2], r[3]]), t: 0 })) }); } return this._ft.medianTop(x, z, (a, b) => besideCurb(at, a, b), keep); }
  // is (x, z) on the asphalt of a street (not a drive), m metres wider? (not: a road that doesn't count.) A bridge's deck overhead doesn't
  onStreet(x, z, m = 0, not = -1) { return this.streetAt(x, z, m, not) >= 0; }
  streetAt(x, z, m = 0, not = -1) { // (its number, or -1)
    const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL); if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz) return -1;
    const o = gz * this.nx + gx, a = this.cells[o] - 1; if (a < 0) return -1; const M = this._multi.get(o), q = this._qs || (this._qs = {}), one = j => { const r = j === not ? null : this.roads[j]; if (!r || r[1] < 0 || r[1] > 5) return false; this._near(j, x, z, q); return q.d < this.hw(j, q.s) + m && !this.bare(q) && !(this.spans && this.spans[j] && this.inSpan(j, q.s, -0.5)); };
    if (M === undefined) return one(a) ? a : -1; if (typeof M === 'number') { const u = M % 65536, v = Math.floor(M / 65536); return one(u) ? u : one(v) ? v : -1; } for (const j of M) if (one(j)) return j; return -1;
  }
  // the stretches of line p that lie on a street's asphalt: a drive's concrete stops at the street's edge, half a metre in under its gutter
  // (hw: half its width; one that runs along the edge of a road with no curb, or leaves a street's end, keeps the half that sticks out: that was a hole 2 m deep on Old Coach Road)
  driveOff(p, hw = 0) {
    const out = []; let s = 0, on = -1; for (let k = 0; k + 3 < p.length; k += 2) { const l = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(l / 0.4)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = p[k] + (p[k + 2] - p[k]) * f, z = p[k + 1] + (p[k + 3] - p[k + 1]) * f, ox = -(p[k + 3] - p[k + 1]) / (l || 1) * hw, oz = (p[k + 2] - p[k]) / (l || 1) * hw, j = this.streetAt(x, z, -0.5), q = this._qs, w = j < 0 ? 0 : this.hw(j, q.s), by = j >= 0 && hw > 0 && (!this.curb[j] && Math.abs(oz * q.tx - ox * q.tz) > 0.8 * hw || q.s < w || q.s > this.len[j] - w), hit = j >= 0 && (!by || [1, -1].every(e => this.onStreet(x + ox * e, z + oz * e, 0.3) || this.inFillet(x + ox * e, z + oz * e))), at = s + l * i / n; if (hit && on < 0) on = at; else if (!hit && on >= 0) { out.push([on, at]); on = -1; } } s += l; }
    if (on >= 0) out.push([on, s + 1]); if (out.length && out[0][0] < 0.01) out[0][0] = -1; return out;
  }
  // What all those cuts leave of a walk can be a scrap a metre or two long, out on the asphalt of the junction (208 of them, most under a
  // pedestrian signal): those go too. A short piece that isn't on asphalt stays: it joins two corners
  _dropStubs() {
    let n = 0; this.roads.forEach((r, i) => { const C = this.cuts[i]; if (!C || !r || r[1] < 1 || r[1] > 5 || !r[3] || !this.curb[i] || !(this.sw[i] > 0)) return; const p = r[3], L = this.len[i];
      for (const sd of [1, -1]) { const cs = C[sd > 0 ? '1' : '-1'], runs = []; let a = 0; for (const [u, v] of cs) { if (u > a + 0.01) runs.push([a, Math.min(u, L)]); a = Math.max(a, v); } if (L > a + 0.01) runs.push([a, L]);
        for (const [u, v] of runs) { if (v - u >= 7 || v <= u) continue; let hit = 0; for (const f of [0.1, 0.5, 0.9]) { const s = u + (v - u) * f; let q = 0, k = 0; for (; k + 5 < p.length; k += 2) { const l = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]); if (q + l >= s) break; q += l; }
            const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = hyp(dx, dz) || 1, o = (this.hw(i, s) + this.sw[i] * 0.5) * sd, x = p[k] + dx / l * (s - q) - dz / l * o, z = p[k + 1] + dz / l * (s - q) + dx / l * o; if (this.onAsphalt(x, z) || this.medianAt(x, z) || this.fillAt(x, z)) hit++; }
          if (hit >= 2 || (hit && v - u < 2)) { cs.push([u - 0.01, v + 0.01]); n++; } }
        cs.sort((x, y) => x[0] - y[0]); const out = []; for (const iv of cs) { const last = out[out.length - 1]; if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]); else out.push(iv); } C[sd > 0 ? '1' : '-1'] = out; } }); return n;
  }
  // A walk stops for its street's corner, and some corners don't reach it (two streets that meet at a sharp angle, a corner with no walk of its own, the strip between two carriageways): a hole in
  // the ground you stood over, since all else has a walk there. There it goes on. Found beforehand (tools/world/roadcheck.mjs --bare), kept with the patches: [road, side, from, to, the road's length]
  _rewalk() {
    for (const q of this.pave) { if (q.length !== 5) continue; const [i, sd, a, b, L] = q, C = this.cuts[i], k = sd > 0 ? '1' : '-1'; if (!C || Math.abs(this.len[i] - L) > 0.5) continue;
      C[k] = C[k].flatMap(([u, v]) => v <= a || u >= b ? [[u, v]] : [[u, a], [b, v]].filter(w => w[1] - w[0] > 0.3)); }
  }
  // No walk where there's no room for one: across a median, or on another street's asphalt (a corner too sharp for a curb return, the
  // two halves of a divided street a metre apart). Every 2 m, its middle and its back edge.
  _trimWalks(cut) {
    let n = 0; this.roads.forEach((r, i) => { if (!r || r[1] < 1 || r[1] > 5 || !r[3] || !this.curb[i] || !(this.sw[i] > 0)) return; const p = r[3], sw = this.sw[i], C = this.cuts[i]; for (const sd of [1, -1]) { let s0 = 0, on = -1; const had = C ? C[sd > 0 ? '1' : '-1'].slice() : [];
      for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = hyp(dx, dz); if (l < 0.01) continue; const nx = -dz / l * sd, nz = dx / l * sd;
        for (let d = (2 - s0 % 2) % 2; d < l; d += 2) { const s = s0 + d; let hit = false; if (!had.some(v => s > v[0] && s < v[1])) { const x = p[k] + dx / l * d, z = p[k + 1] + dz / l * d, h = this.hw(i, s); for (const o of [sw * 0.5, sw - 0.3]) if (this.onStreet(x + nx * (h + o), z + nz * (h + o), -0.25, i) || this.medianAt(x + nx * (h + o), z + nz * (h + o)) || this.fillAt(x + nx * (h + o), z + nz * (h + o))) { hit = true; break; } }
          if (hit) { if (on < 0) on = s; } else if (on >= 0) { cut(i, sd > 0 ? '1' : '-1', on - 1, s - 1); n += s - on; on = -1; } } s0 += l; }
      if (on >= 0) { cut(i, sd > 0 ? '1' : '-1', on - 1, s0 + 1); n += s0 - on; } } }); return n;
  }
  // does a corner's walk lie in the roadway: on another carriageway, a median or the paving across one? (A turn lane that leaves its road
  // inside the median meets it like a street would, and got a kerbed corner in the middle of Poway Road.) Then only its asphalt is laid.
  _inRoadway(c) {
    if (this.onStreet(c.cx, c.cz, 2.5)) return true; // (its middle is a kerb return's radius from its own two streets: a third one closer than that, and it's the tip of the island between the halves of a divided side street)
    const a0 = Math.atan2(c.ta[1] - c.cz, c.ta[0] - c.cx); let da = Math.atan2(c.tb[1] - c.cz, c.tb[0] - c.cx) - a0, hit = 0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    for (const f of [0.15, 0.5, 0.85]) { const a = a0 + da * f, r = Math.max(0.3, c.R - Math.min(c.sw, 2) * 0.6), x = c.cx + Math.cos(a) * r, z = c.cz + Math.sin(a) * r, q = this.query(x, z);
      if ((q && this.roads[q.road][1] <= 5 && q.d < this.hw(q.road, q.s) - 0.3) || this.fillAt(x, z) || this.pocketAt(x, z, 0) || this.medianAt(x, z)) hit++; }
    return hit >= 2;
  }
  // Two junctions a few metres apart (a street that splits in two just short of the one it meets) each round off the same corner, and one
  // return lay over the other, out in the road. The blunter of the two goes, with what it cut from the walks: they run on to meet
  _oneCorner(corners, cuts) {
    const G = 24, g = new Map(), key = (x, z) => Math.floor(x / G) * 100003 + Math.floor(z / G); for (const c of corners) { if (!c.town) continue; const k = key(c.cx, c.cz); let l = g.get(k); if (!l) g.set(k, l = []); l.push(c); }
    const arc = c => { const a0 = Math.atan2(c.ta[1] - c.cz, c.ta[0] - c.cx); let da = Math.atan2(c.tb[1] - c.cz, c.tb[0] - c.cx) - a0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; return [a0, da]; };
    const inside = (d, x, z) => { const dx = x - d.cx, dz = z - d.cz, r = hyp(dx, dz); if (r < d.R - d.sw - 0.1 || r > hyp(d.qx - d.cx, d.qz - d.cz)) return false; const [a0, da] = arc(d); let a = Math.atan2(dz, dx) - a0; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return da > 0 ? a > 0 && a < da : a < 0 && a > da; };
    let n = 0; for (const c of corners) { if (!c.town || c.th < 1.9) continue; const [a0, da] = arc(c); let hit = false; for (let i = -1; i <= 1 && !hit; i++) for (let j = -1; j <= 1 && !hit; j++) for (const d of g.get(key(c.cx + i * G, c.cz + j * G)) || []) { if (d === c || d.off || d.th > c.th - 0.05 || (d.x === c.x && d.z === c.z)) continue; for (const f of [0.02, 0.5, 0.98]) for (const r of [c.R, c.R - c.sw * 0.5]) { const a = a0 + da * f; if (inside(d, c.cx + Math.cos(a) * r, c.cz + Math.sin(a) * r)) { hit = true; break; } } if (hit) break; }
      if (hit) { c.off = true; n++; for (const [i, side, v] of c.cs) { const l = cuts[i][side], k = l.indexOf(v); if (k >= 0) l.splice(k, 1); } } }
    let o = 0; for (const c of corners) { delete c.cs; if (!c.off) corners[o++] = c; } corners.length = o; this.doubled = n;
  }
  // Where a residential street comes in between two curb returns: the ends of the line its cross gutter follows (index.html crossGutter lays it, if the
  // ground falls the right way). Kept on the first of the two corners as xg
  _planCross() {
    const by = new Map(); let n = 0; for (const c of this.corners) { if (!c.town || c.flat) continue; const k = c.x.toFixed(1) + ',' + c.z.toFixed(1); let l = by.get(k); if (!l) by.set(k, l = []); l.push(c); }
    for (const l of by.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const c = l[i], d = l[j]; for (const s of [c.ra, c.rb]) { if (c.xg || (s !== d.ra && s !== d.rb) || this.roads[s][1] !== 4) continue;
      const mc = s === c.ra ? c.tb : c.ta, md = s === d.ra ? d.tb : d.ta, o1 = s === c.ra ? c.rb : c.ra, o2 = s === d.ra ? d.rb : d.ra; if (o1 === s || o2 === s || this.roads[o1][1] < 3 || this.roads[o2][1] < 3) continue;
      const n1 = [(c.cx - mc[0]) / c.R, (c.cz - mc[1]) / c.R], n2 = [(d.cx - md[0]) / d.R, (d.cz - md[1]) / d.R], L = hyp(md[0] - mc[0], md[1] - mc[1]); if (L < 8 || L > 40 || n1[0] * n2[0] + n1[1] * n2[1] < 0.97 || Math.abs((md[0] - mc[0]) * n1[0] + (md[1] - mc[1]) * n1[1]) > 0.4) continue; // (both on the same straight side of the street it comes out on)
      c.xg = { a: mc, b: md, R1: c.R, R2: d.R, n1, n2 }; n++; } }
    return n;
  }
  // The curb return of radius R between legs A and B of the junction at (x, z) (planJunctions), tangent to both curbs where it leaves them: from
  // the straight answer (its ends sA and sB metres along them) by a few rounds of taking each leg's line where the return meets it. posAt(i, s, o): the point s metres along
  // road i. -> { cx, cz, sA, sB, th, ta, tb, qx, qz (where the two curbs cross) }, null where they give none
  _tangentCorner(x, z, A, B, sA, sB, R, posAt) {
    if (sA < 0.5 || sB < 0.5) return null; const o = [0, 0], line = (P, d) => { // P's line d metres out from the junction: a point, the way it goes (outward), half the street's width there
      d = Math.max(0.05, Math.min(d, (P.sg > 0 ? P.L - P.s : P.s) - 0.05)); const h = Math.min(0.8, d); posAt(P.i, P.s + P.sg * (d - h), o); const ax = o[0], az = o[1]; posAt(P.i, P.s + P.sg * (d + h), o); const l = hyp(o[0] - ax, o[1] - az) || 1, dx = (o[0] - ax) / l, dz = (o[1] - az) / l; posAt(P.i, P.s + P.sg * d, o); return { x: o[0], z: o[1], dx, dz, d, w: this.hw(P.i, P.s + P.sg * d) }; };
    // where the lines e and f metres in from a's and b's middle lines cross (B lies to A's side at +90 degrees)
    const cross = (a, b, e, f) => { const s = a.dx * b.dz - a.dz * b.dx; if (s < 0.2) return null; const ax = a.x - a.dz * e, az = a.z + a.dx * e, bx = b.x + b.dz * f, bz = b.z - b.dx * f, t = ((bx - ax) * b.dz - (bz - az) * b.dx) / s; return [ax + a.dx * t, az + a.dz * t]; };
    let a, b, c = null; for (let n = 0; n < 12; n++) { a = line(A, sA); b = line(B, sB); c = cross(a, b, a.w + R, b.w + R); if (!c) return null; const u = (c[0] - a.x) * a.dx + (c[1] - a.z) * a.dz, v = (c[0] - b.x) * b.dx + (c[1] - b.z) * b.dz; if (a.d + u < 0.3 || b.d + v < 0.3 || a.d + u > 45 || b.d + v > 45 || a.d + u > A.L * 0.9 || b.d + v > B.L * 0.9) return null; sA = a.d + u; sB = b.d + v; if (Math.abs(u) + Math.abs(v) < 0.004) break; }
    const th = Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz); if (th > Math.PI * 0.94) return null; let q = null, p = Math.max(0.05, sA - R), r = Math.max(0.05, sB - R); // (the crossing of the curbs themselves, which bend with their streets)
    for (let n = 0; n < 8; n++) { const e = line(A, p), f = line(B, r); q = cross(e, f, e.w, f.w); if (!q) return null; p = Math.max(0.05, Math.min(sA, e.d + (q[0] - e.x) * e.dx + (q[1] - e.z) * e.dz)); r = Math.max(0.05, Math.min(sB, f.d + (q[0] - f.x) * f.dx + (q[1] - f.z) * f.dz)); }
    const [cx, cz] = c; return { cx, cz, sA, sB, th, ta: [cx + a.dz * R, cz - a.dx * R], tb: [cx - b.dz * R, cz + b.dx * R], qx: q[0], qz: q[1] };
  }
  // The corners planJunctions missed: where two divided streets cross, the pieces in the middle are ten metres long, too short for a return to run into, and the corner was left ragged, dirt up to
  // where the lanes happened to end. From such a piece on to the street it leads to, round the outside of the junction, and the return is laid between the two streets that really meet there.
  _farCorners(missed, LEGS, key, posAt, cut) {
    const roads = this.roads, had = new Set(), rest = P => P.sg > 0 ? P.L - P.s : P.s; let n = 0;
    const on = (P, turn, via, at) => { for (let h = 0; h < 4 && rest(P) < 14; h++) { via.push(P.i); const p = roads[P.i][3], k = P.sg > 0 ? p.length - 2 : 0; at.push([p[k], p[k + 1]]); const L = LEGS.get(key(p[k], p[k + 1])); if (!L) return null; const j = L.findIndex(q => q.i === P.i && q.sg === -P.sg); if (j < 0 || L.length < 2) return null; P = L[(j - turn + L.length) % L.length]; if (via.includes(P.i)) return null; } return P; };
    for (const [A0, B0, x, z, R0] of missed) { const via = [], a = [], b = [], A = on(A0, 1, via, a), B = A && on(B0, -1, via, b); if (!A || !B || A.i === B.i || !via.length || via.includes(A.i) || via.includes(B.i)) continue; const id = A.i + ',' + A.sg + ',' + B.i + ',' + B.sg; if (had.has(id)) continue;
      let T = null, R = R0; for (const r of [Math.min(R0, 9), 5, 10, 14, 20, 3]) { /* (between two wide streets a tight one would begin before either does) */ T = this._tangentCorner(x, z, A, B, Math.min(12, rest(A) * 0.6), Math.min(12, rest(B) * 0.6), r, posAt); if (T) { R = r; break; } } if (!T || hyp(T.qx - x, T.qz - z) > 30 || hyp(T.cx - x, T.cz - z) > 45) continue; had.add(id);
      const cs = []; for (const [P, sP] of [[A, T.sA], [B, T.sB]]) { const o = [0, 0]; posAt(P.i, P.s, o); const tx = P.dx * P.sg, tz = P.dz * P.sg, side = (T.cx - o[0]) * -tz + (T.cz - o[1]) * tx > 0 ? '1' : '-1'; cs.push([P.i, side, cut(P.i, side, P.sg > 0 ? P.s : P.s - sP, P.sg > 0 ? P.s + sP : P.s)]); }
      for (const i of via) { const p = roads[i][3], e = p.length - 2, side = (T.cx - p[0]) * -(p[e + 1] - p[1]) + (T.cz - p[1]) * (p[e] - p[0]) > 0 ? '1' : '-1'; cut(i, side, 0, this.len[i]); } // (no walk of its own along the piece in between)
      const c = { x, z, cx: T.cx, cz: T.cz, R, qx: x, qz: z, ta: T.ta, tb: T.tb, town: !!(this.curb[A.i] && this.curb[B.i]), sw: Math.min(this.sw[A.i], this.sw[B.i]), ra: A.i, rb: B.i, th: T.th, cs, in: [...a.reverse(), [x, z], ...b] }; this.corners.push(c); this.planRamp(c); n++; } // (in: from the one street's end to the other's along the pieces between: its asphalt reaches in to that line, or what lies between is bare)
    return n;
  }
  planJunctions() {
    const roads = this.roads, at = new Map(), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2), cum = [];
    roads.forEach((r, i) => {
      const t = r[1]; if (t < 1 || t > 5 || !r[3]) return; const p = r[3], n = p.length / 2, c = cum[i] = new Float32Array(n);
      for (let k = 0; k < n; k++) { if (k) c[k] = c[k - 1] + hyp(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); const kk = key(p[k * 2], p[k * 2 + 1]); let l = at.get(kk); if (!l) at.set(kk, l = []); l.push([i, k]); }
    });
    const posAt = (i, s, o) => { const p = roads[i][3], c = cum[i], n = c.length; s = Math.max(0, Math.min(c[n - 1], s)); let k = 0; while (k < n - 2 && c[k + 1] < s) k++; const L = c[k + 1] - c[k] || 1e-3, f = (s - c[k]) / L; o[0] = p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * f; o[1] = p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * f; return o; };
    const meets = this.meets = [], cuts = this.cuts = [], corners = this.corners = [], o = [0, 0];
    const cut = (i, side, a, b) => { const c = cuts[i] || (cuts[i] = { '1': [], '-1': [], '0': [] }), v = [a, b]; c[side].push(v); return v; };
    const LEGS = new Map(), missed = []; // (missed: corners one of whose legs is only the few metres that tie a wide junction's streets together)
    for (const inc of at.values()) {
      if (inc.length < 2 || inc.every(q => q[0] === inc[0][0])) continue;
      const [i0, k0] = inc[0], x = roads[i0][3][k0 * 2], z = roads[i0][3][k0 * 2 + 1], legs = [];
      for (const [i, k] of inc) {
        const s = cum[i][k], L = cum[i][cum[i].length - 1];
        for (const sg of [-1, 1]) { // the way along the road from here: its direction over the first 6 m
          if ((sg < 0 && s < 0.5) || (sg > 0 && s > L - 0.5)) continue;
          posAt(i, s + sg * Math.min(6, sg < 0 ? s : L - s), o); const dx = o[0] - x, dz = o[1] - z, l = hyp(dx, dz); if (l < 0.3) continue;
          legs.push({ i, s, sg, dx: dx / l, dz: dz / l, w: this.hw(i, s) * 2, a: Math.atan2(dz, dx), L });
        }
      }
      legs.sort((p, q) => p.a - q.a); LEGS.set(key(x, z), legs); if (legs.length < 3) continue;
      for (const A of legs) { // lines stop a crosswalk short of the other streets
        let ow = 0; for (const B of legs) if (B.i !== A.i) ow = Math.max(ow, B.w); if (!ow) continue;
        const d = ow / 2 + 4.6; cut(A.i, 0, A.sg > 0 ? A.s : A.s - d, A.sg > 0 ? A.s + d : A.s);
        // for the paint: where it is along the road, which way it leaves it, half the crossing street's width, and whether the road only passes a lesser street here
        const on = legs.some(B => B !== A && B.dx * A.dx + B.dz * A.dz < -0.8 && roads[B.i][1] === roads[A.i][1]), least = legs.every(B => roads[B.i][1] > roads[A.i][1] || (Math.abs(B.dx * A.dx + B.dz * A.dz) > 0.8));
        (meets[A.i] || (meets[A.i] = [])).push({ s: A.s, sg: A.sg, r: ow / 2, thru: on && least });
      }
      for (let a = 0; a < legs.length; a++) {
        const A = legs[a], B = legs[(a + 1) % legs.length];
        let th = B.a - A.a; if (th <= 0) th += Math.PI * 2; if (th > Math.PI * 0.92 || th < 0.25) continue; // a straight side of a through street, or a sliver
        if (A.i === B.i && th > Math.PI * 0.75) continue; // one street bending a little through the junction
        const town = this.curb[A.i] || this.curb[B.i], t = Math.min(roads[A.i][1], roads[B.i][1]);
        let R = town ? (t <= 2 ? 7 : t === 3 ? 6 : 4.5) : 3; const sn = Math.sin(th), cs0 = Math.cos(th), a2 = A.w / 2, b2 = B.w / 2, along = (r, p, q) => (q + r + (p + r) * cs0) / sn; // (along: how far out along p's street a return of radius r begins)
        // a narrow street that bends into a wide one: so small a return began past the wide one's end, and left a hole there. It's drawn out until it begins a step along both
        if (Math.min(along(R, a2, b2), along(R, b2, a2)) < 0.6) { const r = (0.6 * sn - Math.min(b2 + a2 * cs0, a2 + b2 * cs0)) / (1 + cs0), u = along(r, a2, b2), v = along(r, b2, a2); if (r < 60 && u < 45 && v < 45 && u < A.L * 0.9 && v < B.L * 0.9) R = r; }
        const dA = a2 + R, dB = b2 + R;
        let cx = x + (dB * A.dx + dA * B.dx) / sn, cz = z + (dB * A.dz + dA * B.dz) / sn;
        let sA = (cx - x) * A.dx + (cz - z) * A.dz, sB = (cx - x) * B.dx + (cz - z) * B.dz;
        if (sA > 45 || sB > 45 || sA > A.L * 0.9 || sB > B.L * 0.9) { if (sA > A.L * 0.9 || sB > B.L * 0.9) missed.push([A, B, x, z, R]); continue; } // too sharp an angle, or a stub
        // a street that bends away from the junction: the return has to run into its curb where it starts, not into the line its first metres
        // point along (the two stood up to a metre apart, or met at an angle)
        const T = this._tangentCorner(x, z, A, B, sA, sB, R, posAt); if (T) { cx = T.cx; cz = T.cz; sA = T.sA; sB = T.sB; th = T.th; }
        const cs = []; for (const [P, sP] of [[A, sA], [B, sB]]) { // the side of P's road (as ribbon offsets count) the corner is on
          const tx = P.dx * P.sg, tz = P.dz * P.sg, side = (cx - x) * -tz + (cz - z) * tx > 0 ? '1' : '-1';
          cs.push([P.i, side, cut(P.i, side, P.sg > 0 ? P.s : P.s - sP, P.sg > 0 ? P.s + sP : P.s)]);
        }
        const q = 1 / sn; let qx = x + (B.w / 2 * A.dx + A.w / 2 * B.dx) * q, qz = z + (B.w / 2 * A.dz + A.w / 2 * B.dz) * q; // where the two curb lines met
        const ta = T ? T.ta : [x + A.dx * sA + (cx - x - A.dx * sA) * (A.w / 2) / dA, z + A.dz * sA + (cz - z - A.dz * sA) * (A.w / 2) / dA];
        const tb = T ? T.tb : [x + B.dx * sB + (cx - x - B.dx * sB) * (B.w / 2) / dB, z + B.dz * sB + (cz - z - B.dz * sB) * (B.w / 2) / dB]; if (T) { qx = T.qx; qz = T.qz; }
        if (R > 8) { const l = hyp(x - qx, z - qz), f = l ? Math.min(1, 2 / l) : 0; qx += (x - qx) * f; qz += (z - qz) * f; } // (drawn out along a shallow bend: the asphalt up to it reaches well under both streets', or a slot stays along the curb)
        corners.push({ x, z, cx, cz, R, qx, qz, ta, tb, town: !!(this.curb[A.i] && this.curb[B.i]), sw: Math.min(this.sw[A.i], this.sw[B.i]), ra: A.i, rb: B.i, th, cs }); this.planRamp(corners[corners.length - 1]);
      }
    }
    this.far = this._farCorners(missed, LEGS, key, posAt, cut);
    this._oneCorner(corners, cuts);
    this._walksOff = true; this.planMedians(); this._walksOff = false; // (its cuts are merged with the junctions'; a median opens a little wide of the lane that goes through it: _pick)
    this.flat = 0; for (const c of corners) if (c.town && this._inRoadway(c)) { c.town = false; c.ramp = null; c.flat = true; this.flat++; }
    this.trimmed = this._trimWalks(cut);
    for (const c of cuts) if (c) for (const k in c) { // merge each side's intervals
      const l = c[k].sort((p, q) => p[0] - q[0]), out = []; for (const iv of l) { const last = out[out.length - 1]; if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]); else out.push(iv.slice()); } c[k] = out;
    }
    this.stubs = this._dropStubs(); this._rewalk(); this.crossed = this._planCross();
    const grid = this._cg = new Map(); // the corners by 16 m cell, for the height and asphalt queries
    corners.forEach((c, n) => { const xs = [c.qx, c.ta[0], c.tb[0], c.cx], zs = [c.qz, c.ta[1], c.tb[1], c.cz]; for (const q of c.in || []) { xs.push(q[0]); zs.push(q[1]); } if (c.ramp) for (const s of [1, -1]) { const a = c.R - c.ramp.L; xs.push(c.cx + c.ramp.ux * a - c.ramp.uz * s * 1.5); zs.push(c.cz + c.ramp.uz * a + c.ramp.ux * s * 1.5); }
      for (let gx = Math.floor(Math.min(...xs) / 16); gx <= Math.floor(Math.max(...xs) / 16); gx++) for (let gz = Math.floor(Math.min(...zs) / 16); gz <= Math.floor(Math.max(...zs) / 16); gz++) { const k = gx * 100003 + gz; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(n); } });
    this._ready = true; this._n8 = null; return corners.length;
  }
  // ---------------------------------------------------------------- medians
  // A divided road is two carriageways in the data (and a frontage road runs beside the main one). Where two big roads
  // run side by side 0.6-18 m apart, the strip between them is a median: raised behind curbs in town (concrete when it's
  // narrow, planted when it's wide), a concrete barrier down the middle of a freeway's. Each road's walk on that side is
  // cut along it (cuts); medians: { L, R: edge chains [x, z, ...] along each carriageway's asphalt edge, gap: widths,
  // t: the smaller road type, town }.
  planMedians() {
    const roads = this.roads, out = this.medians = [], all = [], cuts = this.cuts || (this.cuts = []), q = {}; this._planPockets();
    const cut = (i, side, a, b) => { const c = cuts[i] || (cuts[i] = { '1': [], '-1': [], '0': [] }); c[side].push([Math.min(a, b), Math.max(a, b)]); };
    const owner = (x, z) => { const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL); return gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz ? -1 : this.cells[gz * this.nx + gx] - 1; };
    roads.forEach((r, i) => { if (r && r.x && r.x.pk && this._pg) cut(i, '-1', 0, this.len[i]); }); // no walk along a turn lane
    const half = r => r[1] >= 0 && (r[1] <= 3 || (r[1] === 4 && !!r.x && !!r.x.o)); // (a small street only where the map draws it as two one-way halves: the planted island at the way in to a neighbourhood)
    const left = (ri, s, side) => side < 0 ? this.pocketW(ri, s) : 0; // (a turn lane is on its driver's left: the ribbon's negative side)
    for (let i = 0; i < roads.length; i++) {
      if (!roads[i] || !half(roads[i]) || !roads[i][3]) continue; const small = roads[i][1] > 3;
      const p = roads[i][3], runs = new Map(), last = { '1': -1, '-1': -1 }; let acc = 0;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k], az = p[k + 1], L = hyp(p[k + 2] - ax, p[k + 3] - az); if (L < 0.01) continue; const tx = (p[k + 2] - ax) / L, tz = (p[k + 3] - az) / L, nx = -tz, nz = tx;
        for (let s = (4 - acc % 4) % 4; s < L; s += 4) {
          const x = ax + tx * s, z = az + tz * s, at = acc + s, h = this.hw(i, at);
          for (const sg of [1, -1]) {
            for (let d = 0.5; d <= 20; d += 1) {
              const px = x + nx * sg * (h + d), pz = z + nz * sg * (h + d); if (owner(px, pz) < 0 || !this._query(px, pz, q)) continue; let j = q.road; if (j === i) continue;
              if (this.spans && last[sg] >= 0 && Math.abs(q.tx * tx + q.tz * tz) < 0.9 && this.inSpan(j, q.s, 3) && !this.inSpan(i, at, 1)) { j = last[sg]; this._near(j, px, pz, q); } // a bridge crosses above: the other side is still the one it was // (a cell both roads reach into: whichever the point itself is nearer)
              if (roads[j] && roads[j][1] === 6 && q.d < this.hw(j, q.s) && Math.abs(q.tx * tx + q.tz * tz) < 0.75 && !(this.spans && this.inSpan(j, q.s, 2))) { for (const [key, r] of runs) if (((key >> 1) & 1) === (sg > 0 ? 1 : 0)) r.shut = true; break; } // a drive or a crossover goes through: the median is open there
              if (!roads[j]) break; const hj = half(roads[j]), mate = hj && !((small || roads[j][1] > 3) && roads[i][0] !== roads[j][0]); if ((hj && j < i) || (!mate && (d > 2 || roads[j][1] > 5))) break; // (each pair once, from the lower index. No mate: some other street, whose asphalt may lie right against it, with a slot under a metre wide between them)
              if (Math.abs(q.tx * tx + q.tz * tz) < 0.9) break;
              const wj = this.hw(j, q.s), sj = (x - q.cx) * -q.tz + (z - q.cz) * q.tx > 0 ? 1 : -1, bare = hyp(q.cx - x, q.cz - z) - h - wj; // (sj: the median's side of road j)
              if (bare > 18 || (!mate && (bare > 1 || bare < 0.03)) || q.s < 0.02 || q.s > this.len[j] - 0.02) break;
              last[sg] = j; let a = left(i, at, sg), b = left(j, q.s, sj); const touch = bare < (mate ? 0.4 : 1); // side by side with no room between: no median, and no walk between them either
              if (!touch && bare - a - b < 0.35) { const u = Math.max(0, bare - 0.35) / (a + b); a *= u; b *= u; }
              const key = (j * 2 + (sg > 0 ? 1 : 0)) * 2 + (touch ? 1 : 0); let r = runs.get(key);
              if (!r || r.shut || at - r.s1 > 5) { if (r) all.push(r); runs.set(key, r = { a: [tx, tz], along: q.tx * tx + q.tz * tz, i, j, sg, sj, touch, s0: at, s1: at, j0: q.s, j1: q.s, L: [], R: [], gap: [] }); }
              r.s1 = at; r.b = [tx, tz]; r.j1 = q.s; const e = h + a, f = wj + b; r.L.push(x + nx * sg * e, z + nz * sg * e); r.R.push(q.cx - q.tz * sj * f, q.cz + q.tx * sj * f); r.gap.push(bare - a - b);
              break;
            }
          }
        }
        acc += L;
      }
      for (const r of runs.values()) all.push(r);
    }
    this._joinMedians(all, out, cut); return out.length;
  }
  // The map cuts a street into pieces, and a median with it: stretches that follow on from each other are one median, and where a
  // street crosses between two of them (or the two sides come together) the strip is asphalt: fills, [[Lx, Lz, Rx, Rz], ...] across it
  _joinMedians(all, out, cut) {
    const roads = this.roads, G = 80, grid = new Map(), ends = [], q = {}, fills = this.fills = []; this.strips = []; this._fg = null;
    for (const r of all) { const n = r.gap.length; r.t = Math.min(roads[r.i][1], roads[r.j][1]); r.same = !!(roads[r.i].x && roads[r.i].x.o && roads[r.j].x && roads[r.j].x.o) && r.along > 0; r.town = !!(this.curb[r.i] || this.curb[r.j]); r.link = !!((roads[r.i].x && roads[r.i].x.link) || (roads[r.j].x && roads[r.j].x.link)); r.to = [null, null];
      for (const e of [0, 1]) { const k = e ? n - 1 : 0, E = { r, e, x: (r.L[k * 2] + r.R[k * 2]) / 2, z: (r.L[k * 2 + 1] + r.R[k * 2 + 1]) / 2, ux: e ? r.b[0] : -r.a[0], uz: e ? r.b[1] : -r.a[1], g: Math.max(0, r.gap[k]), used: false }; ends.push(E); const g = Math.floor(E.x / G) * 100003 + Math.floor(E.z / G); let l = grid.get(g); if (!l) grid.set(g, l = []); l.push(E); } }
    const pairs = []; for (const A of ends) { const gx = Math.floor(A.x / G), gz = Math.floor(A.z / G); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const B of grid.get((gx + a) * 100003 + gz + b) || []) { if (B.r === A.r || (A.r.i === B.r.i && A.r.j === B.r.j && A.e === B.e) || A.ux * B.ux + A.uz * B.uz > -0.85) continue; const dx = B.x - A.x, dz = B.z - A.z, l = hyp(dx, dz); if (l > 78 || (l > 4 && ((dx * A.ux + dz * A.uz) / l < 0.88 || (dx * B.ux + dz * B.uz) / l > -0.88))) continue; if (l > 0 || A.r.i <= B.r.i) pairs.push([l, A, B, l + 3 * Math.abs(A.g - B.g) + (A.r.touch !== B.r.touch ? 4 : 0)]); } }
    pairs.sort((a, b) => a[3] - b[3]); // the nearest, and of about the same width: not some turn lane that crosses the gap
    for (const [l, A, B] of pairs) { if (A.used || B.used) continue; let cross = false, over = false; for (let k = 1; k < l && !cross; k++) { const x = A.x + (B.x - A.x) * k / l, z = A.z + (B.z - A.z) * k / l, h = this._query(x, z, q); const c = !!h && q.d <= this.hw(q.road, q.s) && roads[q.road][1] <= 6 && (Math.abs(q.tx * A.ux + q.tz * A.uz) < 0.75 || q.d < this.hw(q.road, q.s) - 0.4); if (c && this.spans && this.inSpan(q.road, q.s, 3)) over = true; else cross = c; } // (a turn lane mapped as a road of its own slants through; over: a bridge crosses above, and the median runs on under it)
      if (this.spans && [A.r.i, A.r.j, B.r.i, B.r.j].some(i => this.spans[i] && this.inSpan(i, this._near(i, (A.x + B.x) / 2, (A.z + B.z) / 2, q).s, 2))) { if (l <= 78) { A.used = B.used = true; (A.r.deck || (A.r.deck = []))[A.e] = (B.r.deck || (B.r.deck = []))[B.e] = true; } continue; } // two bridges side by side: the road under them isn't in their way, and there's nothing to pave between them
      if ((cross && l > 45) || (!cross && !over && l > 16)) continue; A.used = B.used = true; A.r.tied = B.r.tied = true; const plain = !cross && !A.r.touch && !B.r.touch;
      if (plain) { A.r.to[A.e] = B; B.r.to[B.e] = A; } else this._fill(A, B, fills); }
    for (const A of ends) { if (A.used || A.r.touch) continue; let b = null, bd = 16; const gx = Math.floor(A.x / G), gz = Math.floor(A.z / G); // an end left over a few metres short of the next median, whose own end is taken: paved too
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const B of grid.get((gx + i) * 100003 + gz + j) || []) { if (B.r === A.r || A.ux * B.ux + A.uz * B.uz > -0.75) continue; const dx = B.x - A.x, dz = B.z - A.z, l = hyp(dx, dz); if (l < bd && l > 0.5 && (dx * A.ux + dz * A.uz) / l > 0.75) { bd = l; b = B; } } if (b) { A.used = true; A.r.tied = true; this._fill(A, b, fills); } }
    for (const r of all) { const m = r.tied ? 5 : 3, n = r.gap.length - 1, a = r.gap[0] > 7 ? 0.3 : m, b = r.gap[n] > 7 ? 0.3 : m; if (r.tied || r.s1 - r.s0 >= 7) { cut(r.i, r.sg > 0 ? '1' : '-1', r.s0 - a, r.s1 + b); cut(r.j, r.sj > 0 ? '1' : '-1', r.j0 + (r.j1 < r.j0 ? a : -a), r.j1 + (r.j1 < r.j0 ? -b : b)); /* (where it begins wide there's room for both walks up to it: cut short of it they left a hole) */ } // no walks along it
      if (r.touch && r.gap.length > 1 && r.s1 - r.s0 >= 7) { const f = []; for (let k = 0; k < r.gap.length; k++) f.push(this._across(r, k)); if (r.same && r.t === 0) f.gore = r.a; fills.push(f); } } // (gore: the wedge where a ramp leaves or joins; the way its traffic runs)
    const done = new Set();
    for (const r0 of all) { if (r0.touch || done.has(r0)) continue; let r = r0, e = 0; for (let g = 0; g < 999 && r.to[e]; g++) { const N = r.to[e]; if (N.r === r0) break; r = N.r; e = 1 - N.e; } // back to where it starts: (r, e) its first end
      const m = { L: [], R: [], gap: [], t: r.t, town: false, link: false, i: r.i, j: r.j, same: r.same, dir: r.a }; let tied = false, r1 = r, dk0 = !!(r.deck && r.deck[e]), dk1 = false; // (dk0, dk1: it ends at a bridge)
      for (let c = r, a = e; c && !done.has(c);) { done.add(c); tied = tied || !!c.tied; m.town = m.town || c.town; m.link = m.link || c.link; m.t = Math.min(m.t, c.t); let L = c.L, R = c.R, g = c.gap; if (a) { const rv = p => { const o = []; for (let k = p.length - 2; k >= 0; k -= 2) o.push(p[k], p[k + 1]); return o; }; [L, R] = [rv(R), rv(L)]; g = g.slice().reverse(); }
        const n = m.L.length; if (n) { const d = (p, o) => hyp(p[n - 2] - o[0], p[n - 1] - o[1]); if (d(m.L, L) + d(m.R, R) > d(m.L, R) + d(m.R, L)) [L, R] = [R, L];
          if (n > 2) { const M = (P, Q, k) => [(P[k] + Q[k]) / 2, (P[k + 1] + Q[k + 1]) / 2], q = M(m.L, m.R, n - 2), o = M(m.L, m.R, n - 4), l = hyp(q[0] - o[0], q[1] - o[1]) || 1; let k = 0; for (; k + 1 < g.length; k++) { const v = M(L, R, k * 2); if (((v[0] - q[0]) * (q[0] - o[0]) + (v[1] - q[1]) * (q[1] - o[1])) / l > 0.5) break; } if (k) { L = L.slice(k * 2); R = R.slice(k * 2); g = g.slice(k); } } // (two stretches can overlap by a few metres: the next one goes on from where this one ends, not back over it)
          this._between(m, L, R, [r1.i, r1.j, c.i, c.j]); } r1 = c; m.L.push(...L); m.R.push(...R); m.gap.push(...g); dk1 = !!(c.deck && c.deck[1 - a]); const N = c.to[1 - a]; if (N) { c = N.r; a = N.e; } else c = null; }
      let len = 0; for (let k = 0; k + 3 < m.L.length; k += 2) len += hyp(m.L[k + 2] - m.L[k], m.L[k + 3] - m.L[k + 1]);
      if (len < 7) { if (tied && m.gap.length > 1) { const f = []; for (let k = 0; k < m.gap.length; k++) f.push(this._across(m, k)); if (m.same && m.t === 0) f.gore = m.dir; fills.push(f); } continue; } // too short to be one: where two roads brush past each other, or paved over
      // where the aerial shows only paint between the two halves (data/medians.json) there is no median: asphalt, flush, between the yellow lines
      const N0 = m.gap.length, paint = new Uint8Array(N0); if (this.flush) { for (let k = 0; k < N0; k++) paint[k] = this._isFlush((m.L[k * 2] + m.R[k * 2]) / 2, (m.L[k * 2 + 1] + m.R[k * 2 + 1]) / 2) ? 1 : 0; for (let k = 0; k < N0;) { let e = k; while (e < N0 && paint[e] === paint[k]) e++; if (e - k < 4 && e - k < N0) paint.fill(k ? paint[k - 1] : paint[e], k, e); k = e; } }
      for (let u0 = 0; u0 < N0;) { let e = u0; while (e < N0 && paint[e] === paint[u0]) e++; const u1 = Math.min(N0 - 1, e), k0 = u0; u0 = e;
        if (paint[k0]) { const f = []; for (let k = Math.max(0, k0 - 1); k <= u1; k++) f.push(this._across(m, k)); if (f.length > 1) { fills.push(f); this._strip(m, k0, e); } continue; }
        const c = { ...m, L: m.L.slice(k0 * 2, e * 2), R: m.R.slice(k0 * 2, e * 2), gap: m.gap.slice(k0, e) }; if (c.gap.length < 2) continue; const d0 = k0 === 0 && dk0, d1 = e === N0 && dk1;
        if (c.town && c.t > 0) { atLeast(c, 0.7); nose(c, 0); nose(c, 1); }
        // in lengths of about 100 m, each drawn with the ground round it; a, b: whether the median ends there
        const N = c.gap.length, G2 = c.gap.slice().sort((a, b) => a - b), Q = Math.max(1, Math.round(N / 26)); for (let k = 0; k < Q; k++) { const u = Math.round(k * (N - 1) / Q), v = Math.round((k + 1) * (N - 1) / Q); out.push({ ...c, L: c.L.slice(u * 2, v * 2 + 2), R: c.R.slice(u * 2, v * 2 + 2), gap: c.gap.slice(u, v + 1), a: k === 0 && !d0, b: k === Q - 1 && !d1, usual: G2[N >> 2], most: G2[N - 1] }); } } }
    this._fillGaps(fills);
    for (const q of this.pave) { if (q.length !== 4) continue; const [x0, z0, x1, z1] = q.map(v => v / 10); fills.push([[x0, z0, x1, z0], [x0, z1, x1, z1]]); }
    for (let k = fills.length - 1; k >= 0; k--) { const f = fills[k]; if (f.length > 34) { const o = []; for (let u = 0; u < f.length - 1; u += 26) { const q = f.slice(u, u + 27); if (f.gore) q.gore = f.gore; o.push(q); } fills.splice(k, 1, ...o); } }
    const g = new Map(); fills.forEach((f, n) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of f) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); z0 = Math.min(z0, s[1], s[3]); z1 = Math.max(z1, s[1], s[3]); } for (let gx = Math.floor(x0 / 16); gx <= Math.floor(x1 / 16); gx++) for (let gz = Math.floor(z0 / 16); gz <= Math.floor(z1 / 16); gz++) { const k = gx * 100003 + gz; let l = g.get(k); if (!l) g.set(k, l = []); l.push(n); } }); this._fg = g.size ? g : null;
  }
  // Where the two halves of a divided street come together, or end at the street they meet, there is a wedge or a strip too short for a
  // median: paved too (it was bare dirt in the middle of the junction). From each half across to the other, where no median is
  _fillGaps(fills) {
    let n = 0; this.roads.forEach((r, i) => { if (!r || r[1] < 1 || r[1] > 4 || !r.x || !r.x.o || r.x.link || !r[3]) return; const p = r[3]; let s0 = 0, run = null; const end = () => { if (run) { const f = run.map(v => v.slice(0, 4)), on = (v, d) => { const q = [v[0] + v[4] * d, v[1] + v[5] * d, v[2] + v[4] * d, v[3] + v[5] * d]; return [q, this.medianAt((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)]; }; // (a little further at both ends: into the street, or in under the round end of the median, where the ground is the median's)
          for (const e of [0, 1]) { const v = run[e ? run.length - 1 : 0], d = e ? 1 : -1; let [q, m] = on(v, d * 1.5); if (!m) { const w = on(v, d * 2.6); if (w[1]) [q, m] = w; } if (e) f.push(q); else f.unshift(q); f[e ? 'b' : 'a'] = m ? 1 : 0; } fills.push(f); n++; } run = null; };
      for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = hyp(dx, dz); if (l < 0.01) continue; const tx = dx / l, tz = dz / l;
        for (let d = (1.5 - s0 % 1.5) % 1.5; d < l; d += 1.5) { const s = s0 + d, h = this.hw(i, s), x = p[k] + tx * d, z = p[k + 1] + tz * d, at = o => [x + tz * (h + o), z - tx * (h + o)]; let row = null; // (the other half is on its left)
          if (!(this.spans && this.spans[i] && this.inSpan(i, s, 1))) for (let o = 0.2; o < 9; o += 0.5) { const [ax, az] = at(o); if (this.medianAt(ax, az)) break; const j = this.streetAt(ax, az, 0, i); if (j < 0) continue; if (o > 0.3 && i < j && this.roads[j][0] === r[0] && this.roads[j].x && this.roads[j].x.o && Math.abs(tx * this._qs.tx + tz * this._qs.tz) > 0.5) row = [...at(-0.5), ...at(o + 0.4), tx, tz]; break; }
          if (row) (run || (run = [])).push(row); else end(); } s0 += l; } end(); });
    this.gaps = n;
  }
  // from a median's last sample to the first of the stretch that follows it: along the carriageways' own edges, not straight across
  _between(m, L, R, roads) {
    const n = m.L.length, ax = m.L[n - 2], az = m.L[n - 1], bx = m.R[n - 2], bz = m.R[n - 1], x0 = (ax + bx) / 2, z0 = (az + bz) / 2, x1 = (L[0] + R[0]) / 2, z1 = (L[1] + R[1]) / 2, l = hyp(x1 - x0, z1 - z0), K = Math.floor(l / 2); if (K < 2) return;
    const dx = (x1 - x0) / l, dz = (z1 - z0) / l, sl = (ax - x0) * -dz + (az - z0) * dx > 0 ? 1 : -1, q = {}; // (sl: which side L is on)
    for (let k = 1; k < K; k++) { const x = x0 + (x1 - x0) * k / K, z = z0 + (z1 - z0) * k / K, best = [null, null], bd = [9, 9];
      for (const i of new Set(roads)) { this._near(i, x, z, q); if (q.s < 0.02 || q.s > this.len[i] - 0.02 || Math.abs(q.tx * dx + q.tz * dz) < 0.9) continue; const left = (x - q.cx) * q.tz - (z - q.cz) * q.tx > 0, h = this.hw(i, q.s) + (left ? this.pocketW(i, q.s) : 0), d = q.d - h; if (d < -0.5 || q.d < 0.1) continue;
        const ex = q.cx + (x - q.cx) / q.d * h, ez = q.cz + (z - q.cz) / q.d * h, sd = ((q.cx - x) * -dz + (q.cz - z) * dx > 0 ? 1 : -1) === sl ? 0 : 1; if (d < bd[sd]) { bd[sd] = d; best[sd] = [ex, ez]; } }
      if (!best[0] || !best[1]) continue; const g = hyp(best[0][0] - best[1][0], best[0][1] - best[1][1]); if (g < 0.35) continue; m.L.push(...best[0]); m.R.push(...best[1]); m.gap.push(g); }
  }
  _strip(m, k0, k1) { // the yellow lines of a painted middle, samples k0..k1 of m, in lengths of about 100 m: { p: its middle, w: its width there, tw: a two-way turn lane, s0: metres from the strip's start, a, b: 1 it ends there, 2 its kind changes }
    const n = k1 - k0; if (n < 3) return; const p = [], w = []; for (let k = k0; k < k1; k++) { p.push((m.L[k * 2] + m.R[k * 2]) / 2, (m.L[k * 2 + 1] + m.R[k * 2 + 1]) / 2); let s = 0, c = 0; for (let j = Math.max(k0, k - 2); j <= Math.min(k1 - 1, k + 2); j++) { s += Math.max(0, m.gap[j]); c++; } w.push(s / c); }
    const tw = w.map(v => v >= 2.6 ? 1 : 0); for (let u = 0; u < n;) { let v = u; while (v < n && tw[v] === tw[u]) v++; if (tw[u] && v - u < 10) tw.fill(0, u, v); u = v; } // (a turn lane is 40 m long or more)
    let s0 = 0; for (let u = 0; u < n - 1;) { let v = u + 1; while (v < n - 1 && tw[v] === tw[u] && v - u < 26) v++; const q = p.slice(u * 2, v * 2 + 2); this.strips.push({ p: q, w: w.slice(u, v + 1), tw: !!tw[u], s0, a: u === 0 ? 1 : tw[u - 1] !== tw[u] ? 2 : 0, b: v === n - 1 ? 1 : tw[v] !== tw[u] ? 2 : 0 }); for (let k = 0; k + 3 < q.length; k += 2) s0 += hyp(q[k + 2] - q[k], q[k + 3] - q[k + 1]); u = v; }
  }
  _isFlush(x, z) { const F = this.flush; if (!F.grid) { F.grid = new Map(); for (const p of F.lines) for (let k = 0; k + 3 < p.length; k += 2) { const L = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(L / 4)); for (let i = 0; i <= n; i++) { const a = p[k] + (p[k + 2] - p[k]) * i / n, b = p[k + 1] + (p[k + 3] - p[k + 1]) * i / n, g = Math.floor(a / 8) * 100003 + Math.floor(b / 8); let l = F.grid.get(g); if (!l) F.grid.set(g, l = []); l.push(a, b); } } }
    const gx = Math.floor(x / 8), gz = Math.floor(z / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = F.grid.get((gx + i) * 100003 + gz + j); if (l) for (let k = 0; k < l.length; k += 2) if (hyp(l[k] - x, l[k + 1] - z) < 5) return true; } return false; } // is this spot of a divided street's middle only painted?
  _across(r, k) { const ax = r.L[k * 2], az = r.L[k * 2 + 1], bx = r.R[k * 2], bz = r.R[k * 2 + 1], g = Math.max(0.01, hyp(bx - ax, bz - az)), u = 0.5 / g; return [ax - (bx - ax) * u, az - (bz - az) * u, bx + (bx - ax) * u, bz + (bz - az) * u]; } // across the strip at sample k, half a metre into the asphalt on both sides
  // the roundabouts, [x, z, radius]: one-way pieces that run on to the left, round to where they began, all about as far from their middle
  _rings() {
    const from = new Map(), key = (x, z) => Math.round(x) * 100003 + Math.round(z), out = [], R = this.roads, ok = i => R[i] && R[i][3] && R[i][1] > 0 && R[i][1] < 6 && R[i].x && R[i].x.o && !R[i].x.link && this.len[i] < 170;
    R.forEach((r, i) => { if (ok(i)) { const k = key(r[3][0], r[3][1]); let l = from.get(k); if (!l) from.set(k, l = []); l.push(i); } });
    for (const i of [...from.values()].flat()) { const pts = [], seen = [i], start = key(R[i][3][0], R[i][3][1]); let c = i, L = 0, home = false;
      for (let g = 0; g < 10 && c >= 0 && L < 170; g++) { const p = R[c][3], n = p.length; pts.push(...p); L += this.len[c]; const k = key(p[n - 2], p[n - 1]); if (k === start) { home = true; break; } const hx = p[n - 2] - p[n - 4], hz = p[n - 1] - p[n - 3]; let best = -9; c = -1;
        for (const j of from.get(k) || []) { if (seen.includes(j)) continue; const q = R[j][3], ux = q[2] - q[0], uz = q[3] - q[1], a = Math.atan2(hz * ux - hx * uz, hx * ux + hz * uz); if (a > best && a < 2.4) { best = a; c = j; } } if (c >= 0) seen.push(c); }
      if (!home || pts.length < 12) continue; let x = 0, z = 0; for (let k = 0; k < pts.length; k += 2) { x += pts[k]; z += pts[k + 1]; } x /= pts.length / 2; z /= pts.length / 2; const d = []; for (let k = 0; k < pts.length; k += 2) d.push(hyp(pts[k] - x, pts[k + 1] - z)); const m = d.reduce((s, v) => s + v, 0) / d.length;
      if (m > 4 && m < 22 && d.every(v => v > m * 0.7 && v < m * 1.35) && !out.some(o => hyp(o[0] - x, o[1] - z) < 4)) out.push([x, z, m]); }
    return out;
  }
  _fill(A, B, fills) { if (!this.rings) this.rings = this._rings(); const ex = B.x - A.x, ez = B.z - A.z, el = ex * ex + ez * ez || 1; if (this.rings.some(([x, z, r]) => { const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / el)); return hyp(A.x + ex * t - x, A.z + ez * t - z) < r * 0.6; })) return; // (not through the middle of a roundabout)
    const side = E => this._across(E.r, E.e ? E.r.gap.length - 1 : 0), a = side(A); let b = side(B); if (hyp(a[0] - b[0], a[1] - b[1]) + hyp(a[2] - b[2], a[3] - b[3]) > hyp(a[0] - b[2], a[1] - b[3]) + hyp(a[2] - b[0], a[3] - b[1])) b = [b[2], b[3], b[0], b[1]];
    const l = Math.max(0.01, hyp(a[0] - b[0], a[1] - b[1])), tip = (E, c) => E.r.touch || !E.r.town || E.r.t < 1 ? 0 : Math.min(l * 0.4, 1.6, Math.max(0, hyp(c[0] - c[2], c[1] - c[3]) - 1) / 2), ta = tip(A, a), tb = tip(B, b), n = Math.max(1, Math.ceil((l - ta - tb) / 4)), f = [], roads = this.roads, q = {};
    // between the ends the strip reaches to the carriageways on both sides, whatever turn lanes slant through it
    const main = [...new Set([A.r.i, A.r.j, B.r.i, B.r.j])].filter(i => !(roads[i].x && roads[i].x.link)), wide = v => { const x = (v[0] + v[2]) / 2, z = (v[1] + v[3]) / 2, vx = v[2] - v[0], vz = v[3] - v[1], g = hyp(vx, vz) || 1, best = [null, null], bd = [12, 12]; for (const i of main) { this._near(i, x, z, q); if (q.s < 0.02 || q.s > this.len[i] - 0.02 || q.d < 0.1 || Math.abs(q.tx * vx + q.tz * vz) / g > 0.5) continue; const h = this.hw(i, q.s), d = q.d - h, sd = (q.cx - x) * vx + (q.cz - z) * vz > 0 ? 1 : 0; if (d > 0 && d < bd[sd]) { bd[sd] = d; best[sd] = [q.cx + (x - q.cx) / q.d * (h - 0.5), q.cz + (z - q.cz) / q.d * (h - 0.5)]; } }
      for (const sd of [0, 1]) if (best[sd] && hyp(best[sd][0] - x, best[sd][1] - z) > g / 2) { v[sd * 2] = best[sd][0]; v[sd * 2 + 1] = best[sd][1]; } return v; };
    const at = s => { const v = a.map((c, i) => c + (b[i] - c) * s / l); f.push(s > ta + 0.01 && s < l - tb - 0.01 ? wide(v) : v); }; // (a median's round end lies over the first metre or so: drawn under it, but the ground there is the median's)
    if (ta > 0) at(0); for (let k = 0; k <= n; k++) at(ta + (l - ta - tb) * k / n); if (tb > 0) at(l); f.a = ta > 0 ? 1 : 0; f.b = tb > 0 ? 1 : 0; fills.push(f); }
  // on the asphalt between two carriageways where there's no median
  fillAt(x, z) {
    const g = this._fg; if (!g) return false; const l = g.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!l) return false; const tri = (ax, az, bx, bz, cx, cz) => { const a = (bx - ax) * (z - az) - (bz - az) * (x - ax), b = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), c = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0); };
    for (const n of l) { const f = this.fills[n]; for (let k = f.a || 0; k + 1 < f.length - (f.b || 0); k++) { const a = f[k], b = f[k + 1]; if (tri(a[0], a[1], b[0], b[1], b[2], b[3]) || tri(a[0], a[1], b[2], b[3], a[2], a[3])) return true; } }
    return false;
  }
  // The wheelchair ramp in the middle of a town corner: hw to each side of the corner's middle line the walk comes down to
  // the gutter over L metres, with a flare fl wide beside it (three planes, as they're poured). None where the corner is
  // too tight for one. (ux, uz): from the return's centre out to the street. Drawn by index.html paveCorner
  planRamp(c) {
    if (!c.town || c.sw < 1.9) return;
    const a0 = Math.atan2(c.ta[1] - c.cz, c.ta[0] - c.cx); let da = Math.atan2(c.tb[1] - c.cz, c.tb[0] - c.cx) - a0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    const L = Math.min(1.5, c.sw - 0.45), hw = 0.61, fl = 0.9, inner = (hw + fl) / Math.max(0.1, c.R - c.sw + 0.06); if (inner > 0.97 || Math.asin(inner) + 0.06 > Math.abs(da) / 2) return;
    c.ramp = { ux: Math.cos(a0 + da / 2), uz: Math.sin(a0 + da / 2), L, hw, fl };
  }
  // How far below its height a street's walk is where a drive crosses it, and in the flares beside. out: metres from the
  // curb. A service road crosses level with the gutter, and the ground behind the walk eases back up over 2 m; a house's
  // drive has the usual cut: an apron over the first metre from the curb, the walk level behind it
  mouthDrop(ri, q, out) {
    const M = this.mouths.get(ri); if (!M) return 0; const round = this.len[ri] < 1, sw = this.sw[ri]; let v = 0, L = M;
    if (!round) { let B = M.bins; if (!B) { B = M.bins = new Map(); for (const m of M) for (let k = Math.floor((m.s - m.hw - FLARE) / 8), e = Math.floor((m.s + m.hw + FLARE) / 8); k <= e; k++) { const l = B.get(k); if (l) l.push(m); else B.set(k, [m]); } } L = B.get(Math.floor(q.s / 8)); if (!L) return 0; }
    for (const m of L) {
      let ds; if (round && m.ux !== undefined) { /* a circle's drive; a lane's mouth on a stub of street under a metre long has no direction */ const dx = q.x - q.cx, dz = q.z - q.cz; if (dx * m.ux + dz * m.uz < 0) continue; ds = Math.abs(dx * m.uz - dz * m.ux) - m.hw; } else { ds = Math.abs(q.s - m.s) - m.hw; if (m.side && ((q.x - q.cx) * -q.tz + (q.z - q.cz) * q.tx) * m.side < 0) continue; }
      if (ds >= FLARE) continue; const k = m.cut ? 1 - out / Math.min(sw, APRON_L) : out > sw ? 1 - (out - sw) / 2 : 1; if (k > 0) v = Math.max(v, (m.cut ? CURB_H - LIP : CURB_H) * Math.min(1, k) * (1 - Math.max(0, ds) / FLARE));
    }
    return v;
  }
  // is (x, z), just behind a curb, where the walk comes down to a drive?
  mouthAt(x, z) { const q = this.query(x, z); return !!q && !!this.curb[q.road] && this.mouthDrop(q.road, q, Math.max(0, q.d - this.hw(q.road, q.s))) > 0.03; }
  // A house's drive that comes down to a curbed street: the curb cut. (x, z): where its middle meets the back of the walk,
  // (dx, dz) its way out, hw half its width; cut 0: across level with the gutter, as into a car park. False where a corner or the street's end has no room for one
  addDrive(x, z, dx, dz, hw, cut = 1) {
    const q = this.query(x, z); if (!q || !this.curb[q.road]) return false; const ri = q.road, nx = x - q.cx, nz = z - q.cz, l = hyp(nx, nz); if (l < 0.5) return false;
    const c = Math.abs(dx * nx + dz * nz) / l; if (c < 0.35) return false; const h = hw / c, round = this.len[ri] < 1, side = Math.sign(nx * -q.tz + nz * q.tx) || 1;
    if (!round) { if (q.s - h - FLARE < 0.2 || q.s + h + FLARE > this.len[ri] - 0.2) return false; const J = this.cuts && this.cuts[ri]; if (J) for (const g of J[side > 0 ? '1' : '-1'] || []) if (q.s + h + FLARE > g[0] && q.s - h - FLARE < g[1]) return false; }
    let M = this.mouths.get(ri); if (!M) this.mouths.set(ri, M = []); M.bins = null; const m = { s: q.s, hw: h, side: round ? 0 : side, cut, ux: nx / l, uz: nz / l }; M.push(m); return m;
  }
  // A street's centre line with points where the walk on side sg starts to come down to each drive, and where it is down
  // (index.html paveRoadSteps). behind: only the service roads', which the ground behind the walk follows too
  withMouths(ri, p, sg = 0, behind = false) {
    const M = this.mouths.get(ri); if (!M || this.len[ri] < 1) return p; const ss = []; for (const m of M) if (!(sg && m.side && m.side !== sg) && !(behind && m.cut)) ss.push(m.s - m.hw - FLARE, m.s - m.hw, m.s + m.hw, m.s + m.hw + FLARE); if (!ss.length) return p; ss.sort((a, b) => a - b);
    const out = [p[0], p[1]]; out.tp = p.tp; out.s0 = p.s0; out.j0 = p.j0; out.j1 = p.j1; let s = 0, k = 0; for (let i = 0; i < p.length - 2; i += 2) { const L = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]); let last = 0; while (k < ss.length && ss[k] < s + L - 0.05) { const f = ss[k++] - s; if (f < last + 0.05) continue; last = f; out.push(p[i] + (p[i + 2] - p[i]) * f / L, p[i + 1] + (p[i + 3] - p[i + 1]) * f / L); } out.push(p[i + 2], p[i + 3]); s += L; }
    return out;
  }
  // the angles round a cul-de-sac's bulb where its walk starts and stops coming down to each drive
  bulbStops(ri) { const M = this.mouths.get(ri), o = []; if (M) { const r = this.roads[ri][2] / 2 + 0.03; for (const m of M) { const a = Math.atan2(m.uz, m.ux); for (const v of [m.hw, m.hw + FLARE]) if (v < r) { const d = Math.asin(v / r); o.push(a - d, a + d); } } } return o; }
  // how far below the walk's height a corner's ramp is at (x, z); 0 off a ramp
  rampDrop(x, z) {
    const g = this._cg; if (!g) return 0; const l = g.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!l) return 0;
    for (const n of l) {
      const c = this.corners[n], q = c.ramp; if (!q) continue; const dx = x - c.cx, dz = z - c.cz; if (dx * q.ux + dz * q.uz < 0) continue;
      const d = c.R - Math.sqrt(dx * dx + dz * dz), w = Math.abs(dz * q.ux - dx * q.uz); if (d < -0.05 || d > q.L || w > q.hw + q.fl) continue;
      const v = (CURB_H - 0.012) * (1 - Math.max(0, d) / q.L - Math.max(0, w - q.hw) / q.fl); if (v > 0) return v;
    }
    return 0;
  }
  // in a corner's fillet: between where the curb lines used to meet and the curb return (asphalt now)
  inFillet(x, z) {
    const g = this._cg; if (!g) return false; const l = g.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!l) return false;
    for (const n of l) {
      const c = this.corners[n]; if ((x - c.cx) ** 2 + (z - c.cz) ** 2 <= (c.R - EDGE) ** 2) continue;
      const s1 = (c.ta[0] - c.qx) * (z - c.qz) - (c.ta[1] - c.qz) * (x - c.qx), s2 = (c.tb[0] - c.ta[0]) * (z - c.ta[1]) - (c.tb[1] - c.ta[1]) * (x - c.ta[0]), s3 = (c.qx - c.tb[0]) * (z - c.tb[1]) - (c.qz - c.tb[1]) * (x - c.tb[0]);
      if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
      if (c.in) { const P = [c.tb, c.ta, ...c.in]; let hit = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) hit = !hit; if (hit) return true; }
    }
    return false;
  }
  // a cell belongs to the road whose asphalt it is on (the wider one at a crossing), else the one whose asphalt edge is
  // nearest, so a long bench never swallows a parallel street and a wide walk never takes the asphalt of the carriageway
  // beside it (score: metres past this road's asphalt edge, negative on it)
  paint(i) {
    const p = this.roads[i][3], w2 = this.roads[i][2] / 2, edge = w2 + this.sw[i], r = edge + this.shelf + this.band + CELL, sp = this.spans && this.spans[i];
    // where it meets a deck its ground ends square (a round end would lie out over the road under the bridge's end)
    const dEnd = e => { if (!this.dcells) return false; const c = this._cont(i, e); if (c < 0) return false; const j = c >> 1, sj = this.spans[j]; return !!sj && ((c & 1) ? sj[sj.length - 1][1] >= this.len[j] - 1 : sj[0][0] <= 1); };
    const cut0 = dEnd(0), cut1 = dEnd(1), last = p.length - 4;
    // (a bend's points are half a metre apart: painted by stretches straight to 5 cm, as each one goes over every cell of the corridor)
    if (!sp) { for (let k = 0, e; k < p.length - 2; k = e) { e = k + 2; while (e < p.length - 2 && this._straight(p, k, e + 2, 0.05)) e += 2; this._paintSeg(i, p[k], p[k + 1], p[e], p[e + 1], w2 + (e > k + 2 ? 0.05 : 0), r, this.cells, this.score, k === 0 && cut0, e - 2 === last && cut1); } return; }
    // a road with a bridge: its ground stretches as any road, its deck into the deck raster (asphalt, shoulder and
    // barrier only: what's beside and under it belongs to the ground and the road below)
    for (let k = 0, cum = 0; k < p.length - 2; k += 2) {
      const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3], L = hyp(bx - ax, bz - az); if (!(L > 0)) continue;
      const at = s => [ax + (bx - ax) * (s - cum) / L, az + (bz - az) * (s - cum) / L]; let s0 = cum;
      for (const [d0, d1] of sp) { if (d1 <= cum || d0 >= cum + L) continue;
        const a = Math.max(cum, d0), b = Math.min(cum + L, d1);
        if (a > s0) { const P = at(s0), Q = at(a); this._paintSeg(i, P[0], P[1], Q[0], Q[1], w2, r, this.cells, this.score, s0 > cum || (k === 0 && cut0), true); }
        const P = at(a), Q = at(b); this._paintDeck(i, P[0], P[1], Q[0], Q[1], edge + DECK_EDGE + CELL); s0 = b; }
      if (s0 < cum + L) { const P = at(s0); this._paintSeg(i, P[0], P[1], bx, bz, w2, r, this.cells, this.score, s0 > cum, k === last && cut1); }
      cum += L;
    }
  }
  // is polyline p from point a to b (indices) within e metres of the straight between them, and no longer than 24 m?
  _straight(p, a, b, e) {
    const dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], L = hyp(dx, dz); if (L > 24 || L < 0.01) return false;
    for (let k = a + 2; k < b; k += 2) { const x = p[k] - p[a], z = p[k + 1] - p[a + 1], t = (x * dx + z * dz) / L; if (t < 0 || t > L || Math.abs(x * dz - z * dx) > e * L) return false; }
    return true;
  }
  // every road's centre-line pieces on a 50 m grid (for the crossings)
  _xgrid() {
    if (this._xg) return this._xg; const C = 50, grid = new Map(), seg = [];
    for (let j = 0; j < this.roads.length; j++) { const r = this.roads[j]; if (!r) continue; const p = r[3]; let cum = 0;
      for (let k = 0; k < p.length - 2; k += 2) { const L = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]), id = seg.length / 7; if (!(L > 0)) continue; seg.push(j, p[k], p[k + 1], p[k + 2], p[k + 3], cum, L); cum += L;
        for (let gx = Math.floor(Math.min(p[k], p[k + 2]) / C); gx <= Math.floor(Math.max(p[k], p[k + 2]) / C); gx++) for (let gz = Math.floor(Math.min(p[k + 1], p[k + 3]) / C); gz <= Math.floor(Math.max(p[k + 1], p[k + 3]) / C); gz++) { const g = gx * 65536 + gz; let l = grid.get(g); if (!l) grid.set(g, l = []); l.push(id); } } }
    return (this._xg = { C, grid, seg });
  }
  // the roads whose centre lines cross road ri's between a and b metres along it, not at a shared point (a junction) and
  // not its own street: [s along ri, road j, s along j, sine of the angle between them]. Crossing with no junction is
  // passing over or under (OSM joins every crossing at grade)
  _crossings(ri, a, b) {
    const { C, grid, seg } = this._xgrid(), out = [], r = this.roads[ri], p = r[3], seen = new Set(); let cum = 0;
    for (let k = 0; k < p.length - 2; k += 2) { const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3], L = hyp(bx - ax, bz - az), c0 = cum; cum += L;
      if (!(L > 0) || c0 > b || cum < a) continue;
      for (let gx = Math.floor(Math.min(ax, bx) / C); gx <= Math.floor(Math.max(ax, bx) / C); gx++) for (let gz = Math.floor(Math.min(az, bz) / C); gz <= Math.floor(Math.max(az, bz) / C); gz++)
        for (const id of grid.get(gx * 65536 + gz) || []) { if (seen.has(id)) continue; seen.add(id); const B = id * 7, j = seg[B]; if (j === ri) continue;
          const rj = this.roads[j]; if (rj[0] >= 0 && rj[0] === r[0]) continue;
          const X = segX(ax, az, bx, bz, seg[B + 1], seg[B + 2], seg[B + 3], seg[B + 4]); if (!X) continue;
          const s = c0 + X[2] * L; if (s < a || s > b) continue; const Lj = seg[B + 6];
          out.push([s, j, seg[B + 5] + X[3] * Lj, Math.abs(((bx - ax) * (seg[B + 4] - seg[B + 2]) - (bz - az) * (seg[B + 3] - seg[B + 1])) / (L * Lj))]); } }
    return out;
  }
  // a deck reaches past whatever passes under it, over its shoulders and a margin (the map's bridge often stops at the
  // lower road's edge, or short of it): on along the road, and into the next piece where it runs out
  _extendSpans() {
    const orig = this.spans.map(v => v && v.map(q => q.slice())), inOrig = (j, s) => !!orig[j] && orig[j].some(v => s >= v[0] - 2 && s <= v[1] + 2);
    const add = (j, a, b, l, kd = 'b') => { a = Math.max(0, a); b = Math.min(this.len[j], b); if (!(b - a >= 1)) return; const sp = (this.spans[j] || []).concat([[a, b, l, kd]]).sort((u, v) => u[0] - v[0]), m = [];
      for (const v of sp) { const q = m[m.length - 1]; if (q && v[0] <= q[1] + 2 && (q[3] === v[3] || v[1] <= q[1])) { q[1] = Math.max(q[1], v[1]); q[2] = Math.max(q[2], v[2]); } else if (q && v[0] < q[1]) { if (v[3] === 'w') m.push([q[1], v[1], v[2], v[3]]); else { q[1] = Math.max(q[0], v[0]); m.push(v.slice()); } } else m.push(v.slice()); } this.spans[j] = m; };
    let ext = 0;
    for (let i = 0; i < orig.length; i++) { if (!orig[i]) continue;
      for (const [s0, s1, l, kd] of orig[i]) if (kd !== 'w') for (const [s, j, sj, sn] of this._crossings(i, s0 - 30, s1 + 30)) {
        if (inOrig(j, sj)) continue; // (that one's the bridge, over this one)
        const hw = (this.roads[j][2] / 2 + this.sw[j] + 1.5) / Math.max(0.35, sn), a = Math.min(s0, s - hw), b = Math.max(s1, s + hw);
        if (a < s0 - 0.5 || b > s1 + 0.5) ext++; add(i, a, b, l, kd);
        if (a < 0) { const c = this._cont(i, 0); if (c >= 0) { const k = c >> 1, L = this.len[k]; if (c & 1) add(k, L + a, L, l, kd); else add(k, 0, -a, l, kd); } }
        if (b > this.len[i]) { const c = this._cont(i, 1), m = b - this.len[i]; if (c >= 0) { const k = c >> 1, L = this.len[k]; if (c & 1) add(k, L - m, L, l, kd); else add(k, 0, m, l, kd); } }
      } }
    this.spanExt = ext;
  }
  _paintDeck(i, ax, az, bx, bz, r) {
    const gx0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - this.x0) / CELL)), gx1 = Math.min(this.nx - 1, Math.floor((Math.max(ax, bx) + r - this.x0) / CELL));
    const gz0 = Math.max(0, Math.floor((Math.min(az, bz) - r - this.z0) / CELL)), gz1 = Math.min(this.nz - 1, Math.floor((Math.max(az, bz) + r - this.z0) / CELL)), c = this._c;
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const x = this.x0 + (gx + 0.5) * CELL, z = this.z0 + (gz + 0.5) * CELL; segClosest(x, z, ax, az, bx, bz, c);
      if (hyp(c.x - x, c.z - z) > r) continue; const o = gz * this.nx + gx; this.dcells[o] = 1;
      let l = this.dlist.get(o); if (!l) this.dlist.set(o, l = []); if (!l.includes(i)) l.push(i); }
  }
  _paintSeg(i, ax, az, bx, bz, w2, r, cells, score, cutA = false, cutB = false) { // cut: that end square
    { this._n8 = null;
      const gx0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - this.x0) / CELL)), gx1 = Math.min(this.nx - 1, Math.floor((Math.max(ax, bx) + r - this.x0) / CELL));
      const gz0 = Math.max(0, Math.floor((Math.min(az, bz) - r - this.z0) / CELL)), gz1 = Math.min(this.nz - 1, Math.floor((Math.max(az, bz) + r - this.z0) / CELL));
      if (!this._c) this._c = { x: 0, z: 0, t: 0 }; const kin = this.curb[i] ? this._adj.get(i) : null, /* (two streets that meet: a corner rounds their walks) */ reach = (this.curb[i] ? this.sw[i] + 0.4 : 0) + CELL * 0.71, sx = bx - ax, sz = bz - az, L2 = sx * sx + sz * sz, r2 = r * r; // (segClosest written out: millions of cells)
      for (let gz = gz0; gz <= gz1; gz++) { const z = this.z0 + (gz + 0.5) * CELL; let ta = 0, tb = 1; if (Math.abs(sz) > 1e-6) { ta = (z - r - az) / sz; tb = (z + r - az) / sz; if (ta > tb) { const h = ta; ta = tb; tb = h; } ta = Math.max(0, ta - 1e-6); tb = Math.min(1, tb + 1e-6); } const xa = ax + sx * ta, xb = ax + sx * tb, X0 = Math.max(gx0, Math.floor((Math.min(xa, xb) - r - this.x0) / CELL)), X1 = Math.min(gx1, Math.floor((Math.max(xa, xb) + r - this.x0) / CELL)); // (the row's own stretch of the piece)
        for (let gx = X0; gx <= X1; gx++) {
        const x = this.x0 + (gx + 0.5) * CELL; let t = L2 ? ((x - ax) * sx + (z - az) * sz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const hx = ax + sx * t - x, hz = az + sz * t - z, d2 = hx * hx + hz * hz; if (d2 > r2 || (cutA && t <= 1e-6) || (cutB && t >= 1 - 1e-6)) continue; const d = Math.sqrt(d2);
        const sc = d - w2, o = gz * this.nx + gx;
        if (sc < MIX + CELL * 0.71) { const M = this._mixed, pr = cells[o] - 1, m = M.get(o); if (m === undefined) { if (pr >= 0 && pr !== i && score[o] < MIX + CELL * 0.71) M.set(o, pr * 65536 + i); } else if (typeof m === 'number') { const a = Math.floor(m / 65536), b = m % 65536; if (a !== i && b !== i) M.set(o, [a, b, i]); } else if (!m.includes(i)) m.push(i); }
        const won = sc < score[o] || (sc < 0 && score[o] < 0); const pr = cells[o] - 1; if (pr >= 0 && pr !== i && (sc < reach || (won && score[o] < 6.3))) { const M = this._multi, m = M.get(o); if (m === undefined) { if ((sc < CELL * 0.71 && score[o] < CELL * 0.71) || (!(kin && this.curb[pr] && kin.has(pr)) && (sc < reach || score[o] < (this.curb[pr] ? this.sw[pr] + 0.4 : 0) + CELL * 0.71))) M.set(o, pr * 65536 + i); } else if (typeof m === 'number') { const a = Math.floor(m / 65536), b = m % 65536; if (a !== i && b !== i) M.set(o, [a, b, i]); } else if (!m.includes(i)) m.push(i); }
        if (sc < CELL * 0.71) { const M = this._ties, m = M.get(o); if (m === undefined) { if (pr >= 0 && pr !== i && score[o] < CELL * 0.71) M.set(o, pr * 65536 + i); } else if (typeof m === 'number') { const a = Math.floor(m / 65536), b = m % 65536; if (a !== i && b !== i) M.set(o, [a, b, i]); } else if (!m.includes(i)) m.push(i); }
        if (won) { score[o] = sc; cells[o] = i + 1; }
      } }
    }
  }
  // nearest road at (x, z) within its corridor: fills and returns this._q, or null
  // (the last answer is kept for the same spot: heightAt asks onRoad, then surfaceAt, there. It is kept per object, and
  // index.html's ROADS is an Object.create of this one that shares its _q: a query on either moves _q, so a kept answer
  // counts only while _q still holds its spot; else the wrapper's kept answer was the last ring point's road, not this)
  query(x, z, out) {
    if (!out && x === this._lx && z === this._lz && (this._lr === null || (this._lr.x === x && this._lr.z === z))) return this._lr;
    const r = this._query(x, z, out);
    if (!out) { this._lx = x; this._lz = z; this._lr = r; }
    return r;
  }
  _query(x, z, out) {
    const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL);
    if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz) return null;
    const o = gz * this.nx + gx; let ri = this.cells[o] - 1; if (ri < 0 || !this.roads[ri]) return null; // (an outer tile's road list can change under its raster)
    const M = this._multi.get(o); if (M !== undefined) ri = this._pick(M, ri, x, z);
    const q = this._near(ri, x, z, out || this._q);
    if (this.spans[ri] && this.inSpan(ri, q.s, -0.5)) return null; // under its own deck: the ground (or the road below) there
    const r = this.roads[ri][2] / 2 + this.sw[ri] + this.shelf + this.band;
    return q.d <= r ? q : null;
  }
  // which of the roads whose asphalt reaches into its cell a point belongs to: the one it's on (of two, the one that has the
  // junction: _dom; of two pieces of one street, the one that isn't past its end), else the one whose edge is nearest
  _pick(M, ri, x, z) {
    const q = this._qp || (this._qp = {}), pair = typeof M === 'number', n = pair ? 2 : M.length; let best = -1, bs = 1e9, bk = 1e9, bc = false;
    if (this._ties.get(Math.floor((z - this.z0) / CELL) * this.nx + Math.floor((x - this.x0) / CELL)) === undefined) { this._near(ri, x, z, q); if (q.d < this.hw(ri, q.s) && !(this.spans[ri] && this.inSpan(ri, q.s, -0.5))) return ri; } // (only a walk reaches in from beside: on the asphalt there's nothing to weigh)
    for (let k = 0; k < n; k++) {
      const j = pair ? (k ? M % 65536 : Math.floor(M / 65536)) : M[k]; if (!this.roads[j]) continue;
      this._near(j, x, z, q); if (this.spans[j] && this.inSpan(j, q.s, -0.5)) continue;
      const sc = q.d - this.hw(j, q.s), rk = sc < 0 ? sc - 50 : sc - (this.curb[j] ? this.sw[j] : 0), cap = this._past(j, q); // (rk: off the asphalt a street's walk is its own, however near a lane (class 6) runs beside it)
      if (best < 0 || (sc < 0 && bs < 0 ? (cap !== bc && this._over.has(j * 65536 + best) === this._over.has(best * 65536 + j) ? bc : this._dom(j, best)) : !this._walksOff && (this.roads[j][1] === 6) !== (this.roads[best][1] === 6) ? rk < bk : sc < bs)) { best = j; bs = sc; bk = rk; bc = cap; }
    }
    return best < 0 ? ri : best;
  }
  _past(j, q) { return this.len[j] > 1 && (q.s < 0.01 || q.s > this.len[j] - 0.01) && Math.abs((q.x - q.cx) * q.tx + (q.z - q.cz) * q.tz) > 0.02; } // out past road j's end (a bulb is all end: it has none)
  // is q's spot out past the end of its road, where nothing of it is laid? A wide street that stops on a narrow one's middle line reaches out past its far side, a dead end all round.
  // (Not where it goes on in another piece, nor a bulb.) query, surfaceAt and onRoad count it as road
  bare(q) { return this._past(q.road, q) && Math.abs((q.x - q.cx) * q.tx + (q.z - q.cz) * q.tz) > 0.3 && this._cont(q.road, q.s > this.len[q.road] / 2 ? 1 : 0) < 0; }
  // the road whose asphalt or walk is really laid at (x, z) or nearest it: as query, but for such ends; null if none is near
  laidBy(x, z, out) {
    const q = this.query(x, z, out); if (!q || !this.bare(q)) return q; const r = q.road; let j0 = -1, bs = 1e9; const o = this._qb || (this._qb = {});
    for (const j of this._stripsBy(x, z) || []) { if (j === r) continue; this._near(j, x, z, o); if (this.bare(o) || (this.spans[j] && this.inSpan(j, o.s, -0.5))) continue; const e = o.d - this.hw(j, o.s) - this.sw[j]; if (e < bs) { bs = e; j0 = j; } }
    return j0 < 0 ? null : this._near(j0, x, z, out || o);
  }
  // nothing laid at (x, z), though onRoad has it on a road
  bareAt(x, z, m = 0) { const q = this.query(x, z); if (!q) return false; if (!this.bare(q)) return this._unlaid(q, x, z); if (this.inFillet(x, z) || this.fillAt(x, z) || this._curls(q.road, q.s, x, z, this.sw[q.road] + m)) return false; const o = this.laidBy(x, z, this._ql2 || (this._ql2 = {})); return !o || o.d > this.hw(o.road, o.s) + this.sw[o.road] + m || this._unlaid({ ...o }, x, z); }
  // where q's road has nothing laid and no other has: beside it where its walk is left out (for a corner, a median), a sliver between two streets too narrow for one; and outside the
  // bend where it goes on in another piece at an angle, both cut off square (j0, j1: the seams that aren't, lanes.js). You stood on a walk, or a road, that isn't there
  _unlaid({ road: i, s, d, cx, cz, tx, tz }, x, z) {
    const cut = (j, s, sd) => { const C = this.len[j] > 1 && this.cuts && this.cuts[j]; return !!C && C[sd > 0 ? '1' : '-1'].some(v => s > v[0] && s < v[1]); };
    const gone = (j, q) => this._past(j, q) && Math.abs((q.x - q.cx) * q.tx + (q.z - q.cz) * q.tz) > 0.05 && !this.roads[j][q.s > this.len[j] / 2 ? 'j1' : 'j0'];
    if (!gone(i, { x, z, s, cx, cz, tx, tz }) && (d <= this.hw(i, s) + EDGE || !this.curb[i] || !cut(i, s, (x - cx) * -tz + (z - cz) * tx))) return false;
    if (this.medianAt(x, z) || this.inFillet(x, z) || this.fillAt(x, z) || this.pocketAt(x, z) || this._inWedge(x, z)) return false;
    const o = this._qu || (this._qu = {}); for (const j of this._stripsBy(x, z) || []) { if (j === i) continue; this._near(j, x, z, o); const w = this.hw(j, o.s); if (!gone(j, o) && (o.d <= w + EDGE || (o.d <= w + this.sw[j] + 3 && !cut(j, o.s, (x - o.cx) * -o.tz + (z - o.cz) * o.tx)))) return false; } // (3: behind another street's walk lies its shelf)
    return !this._curls(i, s, x, z, EDGE);
  }
  // does road i lie over (x, z) with an earlier stretch of its own, where it curls round past its own end (s: that end)? w: how far out from its asphalt still counts
  _curls(i, s, x, z, w) {
    const p = this.roads[i][3], L = this.len[i], n = p.length; if (!(L > 1) || n < 8 || (s > 0.5 && s < L - 0.5)) return false;
    for (let d = s > 1 ? -2 : 2, k = d < 0 ? n - 2 : 0, run = 0; k + d >= 0 && k + d < n && run < 120; k += d) { const dx = p[k + d] - p[k], dz = p[k + d + 1] - p[k + 1], l = hyp(dx, dz); if (!l) continue; const t = ((x - p[k]) * dx + (z - p[k + 1]) * dz) / l; if (t >= 0 && t <= l && Math.abs((x - p[k]) * dz - (z - p[k + 1]) * dx) / l <= this.hw(i, d < 0 ? L - run - t : run + t) + w) return true; run += l; }
    return false;
  }
  // in the wedge a corner fills: its gutter, the walk that goes round it and the ground behind, which is drawn from that walk's height
  _inWedge(x, z) {
    const L = this._cg && this._cg.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!L) return false; const w = v => Math.atan2(Math.sin(v), Math.cos(v));
    return L.some(n => { const c = this.corners[n], r = hyp(x - c.cx, z - c.cz); if (r > c.R + 0.8) return false; const a0 = Math.atan2(c.ta[1] - c.cz, c.ta[0] - c.cx), da = w(Math.atan2(c.tb[1] - c.cz, c.tb[0] - c.cx) - a0), at = w(Math.atan2(z - c.cz, x - c.cx) - a0); return da > 0 ? at >= 0 && at <= da : at <= 0 && at >= da; });
  }
  // road a has the junction, b gives way: the one that runs through where the other ends (in one piece, or on into the next piece of
  // its street), then the wider, then the first in the list
  _dom(a, b) { const C = this._dc, i = a * 31 + b & 4095, k = a * 65536 + b; if (C.k[i] === k) return C.v[i] === 1; const r = this._dom0(a, b); C.k[i] = k; C.v[i] = r ? 1 : 0; return r; } // (kept: the same few pairs are asked about at every spot of a junction)
  _dom0(a, b) { const G = this.given; if (G && !G[a] !== !G[b]) return !!G[a]; const o = this._over.has(a * 65536 + b); if (o !== this._over.has(b * 65536 + a)) return o; const la = this._link(a), lb = this._link(b); if (la !== lb) return lb; const wa = this._wide(a), wb = this._wide(b); return wa !== wb ? wa > wb : a < b; }
  _wide(i) { const r = this.roads[i]; return r[1] === 6 ? r[2] * 0.01 : r.x && r.x.o && r[1] < 4 ? r[2] * 2 : r[2]; } // (a drive never has the junction before a street, however wide; one half of a divided road counts as the whole)
  _link(i) { const K = this._links || (this._links = []); if (K[i] === undefined) K[i] = this.len[i] > 1 && this.len[i] < 14 && this._next(i, 0) < 0 && this._next(i, 1) < 0; return K[i]; } // a few metres of asphalt from one carriageway across to the other: it lies as they do, however wide
  // the points roads share: which of two streets runs through (_over), where one gives way in its middle (_mids), and to whom at its
  // ends (_gives[ri][end]: the roads it gives way to there, its own street's next piece left out)
  _planNodes() {
    this._pls = null; this._dc = { k: new Float64Array(4096).fill(-1), v: new Uint8Array(4096) };
    const at = new Map(), roads = this.roads; this._over = new Set(); this._mids = new Map(); this._meet = new Map(); // (_meet: where two roads meet, and how far from there their asphalt lies close: [x, z, metres, ...])
    roads.forEach((r, i) => { const p = r && r[3]; if (!p) return; const n = p.length / 2; let s = 0;
      for (let k = 0; k < n; k++) { if (k) s += hyp(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); const kk = Math.round(p[k * 2] * 2) * 1e6 + Math.round(p[k * 2 + 1] * 2); let l = at.get(kk); if (!l) at.set(kk, l = []);
        const a = k ? k - 1 : 0, b = k ? k : 1, dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], dl = hyp(dx, dz) || 1, sg = k ? -1 : 1; l.push({ i, s, k, mid: k > 0 && k < n - 1, thru: false, end: k ? 1 : 0, dx: dx / dl * sg, dz: dz / dl * sg }); } }); // (dx, dz: the way it leaves the point)
    this._gives = new Map(); const jl = [];
    this.mouths = new Map(); // where drives and service roads cross a street's walk: [{ s along the street, hw half its width there, side +1, -1 or 0 both }]
    const mouth = (a, b) => { if (roads[b.i][1] !== 6 || roads[a.i][1] === 6 || !this.curb[a.i]) return; const f = a.s > 0 ? -1 : 1, tx = a.dx * f, tz = a.dz * f, v = b.dx * -tz + b.dz * tx; if (Math.abs(v) < 0.3) return;
      let m = this.mouths.get(a.i); if (!m) this.mouths.set(a.i, m = []); m.push({ s: a.s, hw: roads[b.i][2] / 2 / Math.abs(v), side: b.mid ? 0 : Math.sign(v) }); };
    this._adj = new Map(); for (const l of at.values()) for (const a of l) for (const b of l) if (a.i !== b.i) { let k = this._adj.get(a.i); if (!k) this._adj.set(a.i, k = new Set()); k.add(b.i); }
    { const E = new Map(), k = (x, z) => Math.floor(x / 32) * 65536 + Math.floor(z / 32), tie = (a, b) => { let s = this._adj.get(a); if (!s) this._adj.set(a, s = new Set()); s.add(b); }; for (const l of at.values()) for (const a of l) if (!a.mid && this.len[a.i] > 1) { const p = roads[a.i][3], x = p[a.k * 2], z = p[a.k * 2 + 1], g = k(x, z); let e = E.get(g); if (!e) E.set(g, e = []); e.push(a.i, x, z); }
      roads.forEach((r, i) => { if (!r || !r[3] || this.len[i] > 1) return; const x = r[3][0], z = r[3][1]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const e = E.get(k(x + u * 32, z + v * 32)); if (e) for (let q = 0; q < e.length; q += 3) if (e[q] !== i && hyp(e[q + 1] - x, e[q + 2] - z) < r[2] / 2 + 2) { const j = e[q], K = i < j ? i * 65536 + j : j * 65536 + i; tie(i, j); tie(j, i); if (!this._meet.has(K)) this._meet.set(K, [x, z, (r[2] + roads[j][2]) / 2 + JOIN]); } } }); } // (a cul-de-sac's bulb and its street, whose end lies somewhere in it)
    for (const l of at.values()) { if (l.length < 2) continue;
      for (const a of l) if (!(this.len[a.i] > 1)) for (const b of l) if (b.i !== a.i) this._meet.set(a.i < b.i ? a.i * 65536 + b.i : b.i * 65536 + a.i, [roads[a.i][3][0], roads[a.i][3][1], (roads[a.i][2] + roads[b.i][2]) / 2 + JOIN]); // (a cul-de-sac's bulb and its street)
      // the streets here, each with its pieces; the one that runs through goes first, then the wider, then the first in the list. By
      // street, not piece by piece: at a four-way of equals each piece could outrank the next one round
      const G = []; for (const a of l) { if (a.g) continue; const g = a.g = { m: [a], thru: a.mid, w: this._wide(a.i), i: a.i }; for (const b of l) if (!b.g && b.i === a.i) { b.g = g; g.m.push(b); } G.push(g); }
      const fit = (a, b) => { const wa = roads[a.i][2], wb = roads[b.i][2]; return -(a.dx * b.dx + a.dz * b.dz) * Math.min(wa, wb) / Math.max(wa, wb); }, two = []; // pieces that end here and carry on into each other: the straightest and most alike first
      for (const g of G) for (const h of G) if (g !== h && g.i < h.i && g.m.length === 1 && h.m.length === 1 && !g.thru && !h.thru && this._goesOn(g.m[0], h.m[0])) two.push([fit(g.m[0], h.m[0]), g, h]);
      two.sort((p, q) => q[0] - p[0]); for (const [, g, h] of two) { if (g.gone || h.gone || g.thru || h.thru) continue; g.m.push(h.m[0]); g.thru = true; g.w = Math.max(g.w, h.w); g.i = Math.min(g.i, h.i); h.gone = true; }
      for (let k = G.length - 1; k >= 0; k--) if (G[k].gone) G.splice(k, 1);
      G.sort((a, b) => (b.thru - a.thru) || (b.w - a.w) || (a.i - b.i));
      for (let x = 0; x < G.length; x++) for (let y = x + 1; y < G.length; y++) for (const a of G[x].m) for (const b of G[y].m) if (a.i !== b.i) { this._over.add(a.i * 65536 + b.i); mouth(a, b); const k = a.i < b.i ? a.i * 65536 + b.i : b.i * 65536 + a.i, m = this._meet.get(k) || [], p = roads[a.i][3], e = a.k * 2, sn = Math.abs(a.dx * b.dz - a.dz * b.dx); m.push(p[e], p[e + 1], Math.min(160, ((roads[a.i][2] + roads[b.i][2]) / 2 + JOIN) / Math.max(0.1, sn))); this._meet.set(k, m); }
      for (let y = 1; y < G.length; y++) for (const b of G[y].m) jl.push([b, G.slice(0, y).flatMap(g => g.m)]); }
    for (const [b, up] of jl) { const js = []; let sn = 1; for (const a of up) if (a.i !== b.i && !js.includes(a.i)) { js.push(a.i); sn = Math.min(sn, Math.abs(a.dx * b.dz - a.dz * b.dx)); } if (!js.length) continue;
        const r = Math.min(160, (Math.max(...js.map(j => roads[j][2])) / 2 + roads[b.i][2] / 2 + JOIN) / Math.max(0.1, sn)) + 4;
        if (!b.mid) { let e = this._gives.get(b.i); if (!e) this._gives.set(b.i, e = [null, null]); e[b.end] = { js, r }; continue; }
        let m = this._mids.get(b.i); if (!m) this._mids.set(b.i, m = []); if (!m.some(v => Math.abs(v.s - b.s) < 1)) m.push({ s: b.s, js, r }); }
    // a street that stops on the asphalt of another of its class, short of the point they'd share: the other one runs through, however narrow (Salida del Sol climbed three metres to the end of a side street)
    if (!this.given) { const { C, grid, seg } = this._xgrid(); this._xg = null; roads.forEach((r, i) => { if (!r || !r[3] || (r[1] !== 4 && r[1] !== 5) || this.len[i] < 14) return; const p = r[3]; for (const e of [0, p.length - 2]) for (const id of grid.get(Math.floor(p[e] / C) * 65536 + Math.floor(p[e + 1] / C)) || []) {
          const k = id * 7, j = seg[k], q = roads[j]; if (j === i || q[1] !== r[1] || q[2] >= r[2] || this._meet.has(i < j ? i * 65536 + j : j * 65536 + i)) continue; const ux = seg[k + 3] - seg[k + 1], uz = seg[k + 4] - seg[k + 2], t = Math.max(0, Math.min(1, ((p[e] - seg[k + 1]) * ux + (p[e + 1] - seg[k + 2]) * uz) / (ux * ux + uz * uz))), s = seg[k + 5] + seg[k + 6] * t;
          if (s > 14 && s < this.len[j] - 14 && hyp(p[e] - seg[k + 1] - ux * t, p[e + 1] - seg[k + 2] - uz * t) < q[2] / 2) this._over.add(j * 65536 + i); } }); }
  }
  _goesOn(a, b) { const wa = this.roads[a.i][2], wb = this.roads[b.i][2]; return a.dx * b.dx + a.dz * b.dz < -0.8 && Math.min(wa, wb) > Math.max(wa, wb) * 0.45; } // one street in two pieces
  spanAt(ri, s, margin = 0) { const sp = this.spans[ri]; if (sp) for (const v of sp) if (s >= v[0] - margin && s <= v[1] + margin) return v; return null; }
  lowestDeck(x, z, terrainAt) { // the lowest deck over the ground at (x, z), or Infinity
    if (!this.dcells) return Infinity; const l = this.dlist.get(this.dcellAt(x, z)); let h = Infinity; if (l) for (const ri of l) { const q = this.deckOf(ri, x, z, terrainAt, this._ql || (this._ql = {})); if (q && !q.tube && q.h < h) h = q.h; } return h; }
  // within (margin m of) one of road ri's bridge spans at s metres along
  inSpan(ri, s, margin = 0) { const sp = this.spans[ri]; if (sp) for (const v of sp) if (s >= v[0] - margin && s <= v[1] + margin) return true; return false; }
  // the nearest point of road ri to (x, z): fills q { road, d, cx, cz, tx, tz, s, x, z }
  _near(ri, x, z, q) {
    const p = this.roads[ri][3], c = this._c; let best = 1e9, along = 0, cum = 0; q.x = NaN; // (in the middle of moving: no spot)
    if (p.length > 2 * SEGS + 2) { // a long road: only the blocks of segments whose box is nearer than the best so far (same answer)
      const B = this._blocks(p), bb = B.bb, cs = B.cum; let bk = -1;
      for (let b = 0, k0 = 0; k0 < p.length - 2; b++, k0 += 2 * SEGS) {
        const ox = Math.max(bb[b * 4] - x, 0, x - bb[b * 4 + 2]), oz = Math.max(bb[b * 4 + 1] - z, 0, z - bb[b * 4 + 3]);
        if (ox * ox + oz * oz > best * (1 + 1e-9) + 1e-9) continue;
        for (let k = k0, k1 = Math.min(p.length - 2, k0 + 2 * SEGS); k < k1; k += 2) {
          const ax = p[k], az = p[k + 1], sx = p[k + 2] - ax, sz = p[k + 3] - az, L2 = sx * sx + sz * sz; let t = L2 ? ((x - ax) * sx + (z - az) * sz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; // (segClosest, written out: called, its six numbers are boxed each time, and this runs a hundred thousand times a second)
          const hx = ax + sx * t, hz = az + sz * t, d = (hx - x) * (hx - x) + (hz - z) * (hz - z);
          if (d < best) { best = d; bk = k; q.cx = hx; q.cz = hz; along = t; }
        }
      }
      if (bk >= 0) { const L = hyp(p[bk + 2] - p[bk], p[bk + 3] - p[bk + 1]); q.tx = (p[bk + 2] - p[bk]) / (L || 1); q.tz = (p[bk + 3] - p[bk + 1]) / (L || 1); q.k = bk; q.c0 = cs[bk >> 1]; along = q.c0 + along * L; }
    } else for (let k = 0; k < p.length - 2; k += 2) {
      const ax = p[k], az = p[k + 1], sx = p[k + 2] - ax, sz = p[k + 3] - az, L2 = sx * sx + sz * sz; let t = L2 ? ((x - ax) * sx + (z - az) * sz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const hx = ax + sx * t, hz = az + sz * t, d = (hx - x) * (hx - x) + (hz - z) * (hz - z), L = Math.sqrt(L2);
      if (d < best) { best = d; q.cx = hx; q.cz = hz; q.tx = sx / (L || 1); q.tz = sz / (L || 1); q.k = k; q.c0 = cum; along = cum + t * L; }
      cum += L;
    }
    q.road = ri; q.d = Math.sqrt(best); q.s = along; q.x = x; q.z = z;
    return q;
  }
  // how far along road ri (x, z) is, for its height: read between the lines that split each corner in two, so it runs on evenly round a bend. (The nearest point jumps from one straight piece to the next on the
  // inside of every corner, 20 cm at three degrees, and on a steep street that was a ledge.) q: from _near
  _along1(ri, q, x, z) { const p = this.roads[ri][3], k = q.k, n = p.length; if (!(k >= 0) || k + 3 >= n || n < 6) return q.s; const ux = p[k + 2] - p[k], uz = p[k + 3] - p[k + 1], L = Math.sqrt(ux * ux + uz * uz); if (!(L > 0)) return q.s;
    const cut = (o, vx, vz) => { const l = Math.sqrt(vx * vx + vz * vz) || 1, bx = ux / L + vx / l, bz = uz / L + vz / l, m = Math.sqrt(bx * bx + bz * bz); return m > 0.5 ? ((x - p[o]) * bx + (z - p[o + 1]) * bz) / m : NaN; };
    const a = k ? cut(k, p[k] - p[k - 2], p[k + 1] - p[k - 1]) : ((x - p[k]) * ux + (z - p[k + 1]) * uz) / L, b = k + 5 < n ? cut(k + 2, p[k + 4] - p[k + 2], p[k + 5] - p[k + 3]) : ((x - p[k + 2]) * ux + (z - p[k + 3]) * uz) / L;
    if (!(a - b > 1e-4) || !(a > -2) || !(b < 2)) return q.s; return q.c0 + L * Math.max(0, Math.min(1, a / (a - b))); }
  // the bridge deck at (x, z) (its asphalt, shoulder or barrier) for whoever is asking: y, their height (they're on the
  // highest deck they're up at: over 2.5 m under its top they're below it), or, with no height, (fx, fz) the way they
  // face (a car just placed runs along its deck); neither: the highest. this._qd (or out) with h, its height; else null
  dcellAt(x, z) { const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL); return gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz ? -1 : gz * this.nx + gx; }
  deckAt(x, z, terrainAt, out, y = NaN, fx = 0, fz = 0) {
    if (!this.dcells) return null;
    const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL);
    if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz) return null;
    const o = gz * this.nx + gx; if (!this.dcells[o]) return null;
    const l = this.dlist.get(o), q = out || this._qd || (this._qd = {}), C = this._qc || (this._qc = []); let nc = 0, best = null, bh = -Infinity, bd = 0.85;
    for (const ri of l) { const t = C[nc] || (C[nc] = {}); if (!this.deckOf(ri, x, z, terrainAt, t)) continue; nc++;
      const ok = t.tube ? (y === y ? y > t.h - 2.5 && y < t.h + 4.6 && t.h > bh : (fx || fz) && Math.abs(fx * t.tx + fz * t.tz) > bd) // (a tunnel: whoever is down in it, not who walks over it)
        : y === y ? y > t.h - 2.5 && t.h > bh : fx || fz ? Math.abs(fx * t.tx + fz * t.tz) > bd : t.h > bh;
      if (ok) { best = t; bh = t.h; if (y !== y && (fx || fz)) bd = Math.abs(fx * t.tx + fz * t.tz); } }
    if (!best) return null;
    // two decks side by side (the carriageways) overlap by their shoulders and are drawn as one, cut at the line halfway
    // between their centre lines (src/world/bridges.js): there it's the nearer one's deck, not the higher by a few tenths
    let pick = best;
    for (let k = 0; k < nc; k++) { const t = C[k]; if (t === best || !(Math.abs(t.h - best.h) < 1.0) || !(t.d < pick.d)) continue;
      if (y === y ? !(y > t.h - 2.5) : (fx || fz) && !(Math.abs(fx * t.tx + fz * t.tz) > 0.85)) continue; pick = t; }
    return Object.assign(q, pick);
  }
  // how far out from its middle the deck of road ri goes at s, to its left as drawn (k 0: the offset (-tz, tx)) or its right (1): lanes, shoulder and barrier, but never out over the lanes of a road that runs
  // beside it a little lower or higher (a ramp coming down along its freeway): there its barrier stands at the lanes' own edge. Kept every four metres. (k 2, 3: how far apart in height the two are on that side, 9 if nothing is there)
  deckEdge(ri, s, k, terrainAt) { const w2 = this.roads[ri][2] / 2, full = w2 + this.sw[ri] + DECK_EDGE; if (terrainAt) this._dt = terrainAt; else terrainAt = this._dt; if (!terrainAt) return full;
    const M = this._trim || (this._trim = new Map()); let T = M.get(ri); if (T === undefined) { M.set(ri, null); T = null; const L = this.len[ri], n = Math.max(2, Math.ceil(L / 4) + 1), E = [new Float32Array(n).fill(full), new Float32Array(n).fill(full), new Float32Array(n).fill(9), new Float32Array(n).fill(9)], o = [0, 0, 0, 0], g = {}; let hit = false;
      const { C, grid, seg } = this._xgrid(); for (let i = 0; i < n; i++) { const at = L * i / (n - 1), sp = this.spanAt(ri, at, 4); if (!sp || sp[2] < 0 || sp[3] === 'w') continue; { const p = this.roads[ri][3]; let c = 0; for (let q = 0; q + 3 < p.length; q += 2) { const dx = p[q + 2] - p[q], dz = p[q + 3] - p[q + 1], l = hyp(dx, dz) || 1e-6; if (c + l >= at || q + 5 > p.length) { const f = Math.max(0, Math.min(1, (at - c) / l)); o[0] = p[q] + dx * f; o[1] = p[q + 1] + dz * f; o[2] = dx / l; o[3] = dz / l; break; } c += l; } } const near = new Set(), gx = Math.floor(o[0] / C), gz = Math.floor(o[1] / C); for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) for (const id of grid.get(a * 65536 + b) || []) near.add(seg[id * 7]);
        near.delete(ri); if (!near.size) continue; const h = this.profileAt(ri, at, terrainAt); if (!(h === h)) continue;
        for (const j of near) { if (!this.roads[j] || this.roads[j][1] > 5) continue; for (const e of [0, 1]) for (let u = w2 + 0.2; u <= full + 0.2; u += 0.4) { const sg = e ? -1 : 1; this._near(j, o[0] - o[3] * u * sg, o[1] + o[2] * u * sg, g); const w = this.hw(j, g.s); if (g.d > w || g.s < 0.05 || g.s > this.len[j] - 0.05) continue; const d = Math.abs(h - this.profileAt(j, g.s, terrainAt)); if (d > 0.03 && d < CLEAR - 1) { E[e][i] = Math.min(E[e][i], Math.max(w2 + 0.15, u - (w - g.d))); E[e + 2][i] = Math.min(E[e + 2][i], d); hit = true; } break; } } }
      if (hit) { T = E.map(v => Float32Array.from(v, (_, i) => Math.min(v[i], v[Math.max(0, i - 1)], v[Math.min(n - 1, i + 1)]))); } M.set(ri, T); }
    if (k > 1) return T ? T[k][Math.max(0, Math.min(T[k].length - 1, Math.round(s / this.len[ri] * (T[k].length - 1))))] : 9; if (!T) return full; const v = T[k], x = Math.max(0, Math.min(v.length - 1.001, s / this.len[ri] * (v.length - 1))), i = Math.floor(x); return v[i] + (v[i + 1] - v[i]) * (x - i); }
  // the deck of road ri at (x, z), as deckAt; null off it
  deckOf(ri, x, z, terrainAt, out, where = false) { // (where: only whether and where, no height)
    if (!this.spans[ri]) return null;
    const q = this._near(ri, x, z, out || this._qd || (this._qd = {}));
    if (q.d > this.roads[ri][2] / 2 + this.sw[ri] + DECK_EDGE || !this.inSpan(ri, q.s, CELL / 2 + 0.5)) return null; if (q.d > this.roads[ri][2] / 2 + 0.1 && q.d > this.deckEdge(ri, q.s, (x - q.cx) * -q.tz + (z - q.cz) * q.tx > 0 ? 0 : 1, terrainAt)) return null; // (half a cell past its ends: the ground's raster stops a cell short, square, and the two meet level)
    const ax = (x - q.cx) * q.tx + (z - q.cz) * q.tz; if ((q.s < 0.01 && ax < -(CELL / 2 + 0.5)) || (q.s > this.len[ri] - 0.01 && ax > CELL / 2 + 0.5)) return null; // (out past the road's end: the deck ends square)
    q.tube = this.spans[ri][0][2] < 0; q.road = ri; if (where) return q;
    q.h = this.profileAt(ri, this._along1(ri, q, x, z), terrainAt); const L = this.len[ri], e = q.s > L - 0.01 ? 1 : 0; if (L > 2 && (e ? ax > 0 : q.s < 0.01 && ax < 0)) { const c = this._cont(ri, e), b = Math.min(4, L / 2), out = Math.abs(ax), h1 = c >= 0 && this.len[c >> 1] > out ? this.profileAt(c >> 1, c & 1 ? this.len[c >> 1] - out : out, terrainAt) : NaN; q.h = h1 === h1 && Math.abs(h1 - q.h) < 0.5 ? h1 : q.h + Math.max(-0.12, Math.min(0.12, (q.h - this.profileAt(ri, e ? L - b : b, terrainAt)) / b)) * out; } // (past its end it lies as the road that meets it does, or keeps its slope)
    if (q.h === q.h) { const M = this._deckInto(ri); if (M.length) { const t = this._qi || (this._qi = {}); let w = 0, hm = 0, be = 1e9; // (a ramp that joins on the bridge: it comes to lie as the road it joins does, over fourteen metres)
      for (const m of M) { this._near(m, x, z, t); if (!this.inSpan(m, t.s, 1)) continue; const e = t.d - this.roads[m][2] / 2; if (!(e < 14) || !(e < be)) continue; const L2 = this.len[m], over = t.s < 0.01 || t.s > L2 - 0.01 ? Math.abs((x - t.cx) * t.tx + (z - t.cz) * t.tz) : 0; if (over > 5) continue;
        const h = this.profileAt(m, this._along1(m, t, x, z), terrainAt); if (!(Math.abs(h - q.h) < 1.5)) continue; be = e; hm = h; w = (1 - ease(Math.max(0, e) / 14)) * (1 - ease(over / 5)); }
      if (w > 0) q.h += (hm - q.h) * w; } }
    return q.h === q.h ? q : null;
  }
  // the bridges road ri's own deck joins and gives way to: they share a point of the map, and it isn't the same street going on
  _deckInto(ri) { const C = this._dinto || (this._dinto = new Map()); let M = C.get(ri); if (M) return M; M = []; C.set(ri, M); if (!this._adj) return M; const on = [this._cont(ri, 0) >> 1, this._cont(ri, 1) >> 1];
    for (const m of new Set(this._adj.get(ri) || [])) if (m !== ri && !on.includes(m) && this.spans[m] && this.spans[m][0][2] >= 0 && this.roads[m][1] <= 5 && this._dom(m, ri)) M.push(m); return M; }
  // a long road's segments in blocks of SEGS, each block's bounding box, and the length along the road at each point
  // (summed in the same order as _query's own loop, so the answers are the same to the last bit)
  _blocks(p) {
    let B = this._blk.get(p); if (B) return B;
    const nb = Math.ceil((p.length / 2 - 1) / SEGS), bb = new Float64Array(nb * 4), cs = new Float64Array(p.length / 2); let cum = 0;
    for (let b = 0; b < nb; b++) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let k = b * 2 * SEGS, k1 = Math.min(p.length - 2, k + 2 * SEGS); k <= k1; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
      bb.set([x0, z0, x1, z1], b * 4); }
    for (let k = 0; k < p.length - 2; k += 2) { cs[k >> 1] = cum; const sx = p[k + 2] - p[k], sz = p[k + 3] - p[k + 1]; cum += Math.sqrt(sx * sx + sz * sz); }
    this._blk.set(p, B = { bb, cum: cs }); return B;
  }
  // half the asphalt's width s metres along road ri: narrower where it eases into a narrower piece of its street (src/world/lanes.js)
  hw(ri, s) { const r = this.roads[ri], T = r.tp; return T ? r[2] / 2 - narrow(T, s) : r[2] / 2; }
  // the turn lanes cut into the medians (roads[i].x.pk): how wide road ri's is s metres along, 0 where it has none. It opens over the
  // first metres of its piece, unless the piece before had one
  pocketW(ri, s) {
    const r = this.roads[ri], k = r.x && r.x.pk; if (!k || s < 0 || s > this.len[ri]) return 0;
    const W = k.n * k.w, a = k.from || 0, l = Math.min(TAPER, this.len[ri] * 0.4), u = Math.max(0, Math.min(1, s / l)); return a + (W - a) * u * u * (3 - 2 * u);
  }
  _planPockets() {
    const g = new Map(); this.pockets = 0;
    this.roads.forEach((r, i) => { const k = r && r.x && r.x.pk; if (!k || !r.x.F.length || !(this.len[i] > 8)) return; const p = r[3], m = r[2] / 2 + k.n * k.w + 1; this.pockets++; const seen = new Set();
      for (let j = 0; j + 3 < p.length; j += 2) { const L = hyp(p[j + 2] - p[j], p[j + 3] - p[j + 1]), n = Math.max(1, Math.ceil(L / 8)); for (let q = 0; q <= n; q++) { const x = p[j] + (p[j + 2] - p[j]) * q / n, z = p[j + 1] + (p[j + 3] - p[j + 1]) * q / n;
        for (let gx = Math.floor((x - m) / 16); gx <= Math.floor((x + m) / 16); gx++) for (let gz = Math.floor((z - m) / 16); gz <= Math.floor((z + m) / 16); gz++) { const c = gx * 100003 + gz; if (seen.has(c)) continue; seen.add(c); let l = g.get(c); if (!l) g.set(c, l = []); l.push(i); } } } });
    this._pg = g.size ? g : null;
  }
  // in a median's turn lane (m: or within m of it): where that is along its road ({ road, d, s, cx, cz, tx, tz }), else null
  pocketAt(x, z, m = 0) {
    const g = this._pg; if (!g) return null; const l = g.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (!l) return null;
    for (const ri of l) { const q = this._near(ri, x, z, this._qk || (this._qk = {})), o = (x - q.cx) * q.tz - (z - q.cz) * q.tx, w2 = this.hw(ri, q.s); // (o: metres left of the middle)
      if (o < w2 - EDGE || q.s <= 0.01 || q.s >= this.len[ri] - 0.01) continue; const w = this.pocketW(ri, q.s); if (w > 0.05 && o <= w2 + w + m) return q; }
    return null;
  }
  // on (or within margin m of) driveable asphalt
  onAsphalt(x, z, margin = 0) {
    const q = this.query(x, z); return !!q && (q.d <= this.hw(q.road, q.s) + margin || this.inFillet(x, z) || !!this.pocketAt(x, z, margin) || this.fillAt(x, z));
  }
  // surely more than m metres off any asphalt (a turn lane's and a paved gap's too): read from the raster, so most "is there a road here?" need no distances at all. false: it has to be worked out
  _off(x, z, m) { const N = this._n8 || this._far(), gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL); return gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz || N[gz * this.nx + gx] * 0.25 > m + CELL * 0.7072; }
  _far() { const S = this.score, N = this._n8 = new Uint8Array(S.length); this.swMax = 0; for (let i = 0; i < this.sw.length; i++) if (this.sw[i] > this.swMax) this.swMax = this.sw[i]; for (let i = 0; i < N.length; i++) { const v = S[i]; N[i] = v <= 0 ? 0 : v >= 63.5 ? 255 : v * 4; }
    if (this.dcells) for (let i = 0; i < N.length; i++) if (this.dcells[i]) N[i] = 0; /* (at a bridge's end) */ for (const g of [this._pg, this._fg]) if (g) for (const k of g.keys()) { const a = Math.round(k / 100003), b = k - a * 100003, x0 = Math.max(0, Math.floor((a * 16 - this.x0) / CELL)), x1 = Math.min(this.nx - 1, Math.floor((a * 16 + 16 - this.x0) / CELL)), z0 = Math.max(0, Math.floor((b * 16 - this.z0) / CELL)), z1 = Math.min(this.nz - 1, Math.floor((b * 16 + 16 - this.z0) / CELL)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) N[z * this.nx + x] = 0; } return N; }
  // on asphalt, sidewalk or shoulder
  onRoad(x, z, margin = 0) {
    if (this._ready && this._off(x, z, this.swMax + margin)) return false; const q = this.query(x, z); return !!q && (q.d <= this.hw(q.road, q.s) + this.sw[q.road] + margin || !!this.pocketAt(x, z, margin) || this.fillAt(x, z));
  }
  // behind a curbed sidewalk: the graded ground (the bench at walk height, then the slope back to the hills), which the
  // coarse terrain mesh can't follow (it's held under the asphalt); null elsewhere
  benchAt(x, z, terrainAt) {
    const q = this.query(x, z); if (!q || !this.curb[q.road]) return null;
    if (q.d <= this.hw(q.road, q.s) + this.sw[q.road]) return null;
    return this.surfaceAt(x, z, terrainAt);
  }
  // The graded ground beside a road (drawn by index.html apron()): rings out from where the road's own surface ends
  // (the back of a curbed walk; under the asphalt's edge where there is no curb, so a country road's shoulder and a
  // service road's edge sit on it rather than over the trench the terrain mesh is carved into under every road). The
  // first ring is at the road bed's height, the last under the terrain mesh, the ones between at the bed where that
  // stands clearly over the mesh and well under the mesh where it doesn't (so they cross in a line, not a band): so the strip never lies in the mesh's plane
  // (the two fought, a shimmer along every curbed street) and no road edge stands over a ditch. It stops short of other
  // paving (apronStop). apronAt answers the height of the same strip at a point, so what you stand on is what is drawn.
  apronRings(ri) { const sw = this.sw[ri], t = this.roads[ri][1]; return this.curb[ri] ? (this.shelf ? [0, 1.5, 3.5, 6.5] : APRON_C) : t === 6 ? [0, sw + 0.2, sw + 1.2, sw + 3] : [0, sw + 0.3, sw + 1.5, sw + 4, sw + 8]; }
  apronEdge(ri, s) { const w2 = s === undefined ? this.roads[ri][2] / 2 : this.hw(ri, s); return this.curb[ri] ? w2 + this.sw[ri] - 0.05 : w2 - 0.1; }
  hasApron(ri) { const t = this.roads[ri][1]; return t >= 0 && t <= 6; }
  retain(rows, under, ri, top) { return retain(rows, under, (x, z) => { const q = this.query(x, z, this._qr || (this._qr = {})); return !!q && q.road !== ri && this.hasApron(q.road) && q.d < this.hw(q.road, q.s) + this.sw[q.road] + 0.6; }, this.curb[ri] ? top : null); } // (where a strip is too steep to be one)
  railing(rows, wall, run, rail) { return railing(rows, wall, run, rail); }
  apronY(k, n, b, m, curb) { // ring k of n: b the built surface there, m the terrain mesh (null: none)
    if (b === null || b === undefined) return m; if (k === 0) return b + (curb ? 0.055 : 0.01); if (m === null || m === undefined) return b;
    return k === n - 1 || (!this.shelf && b <= m + 0.1) ? m - 0.5 : b; // well under, not just: a shallow crossing is a band where the two fight
  }
  // where road ri's strip stops (drawn up to the ring before): on another road's paving (its asphalt, walk or shoulder),
  // a corner's fillet, or a parking lot (lotAt: index.html lays a lot on the terrain mesh itself, so the strip over it
  // would hide it and stand you above it)
  apronStop(x, z, ri, lotAt) {
    if (!this._ready || !this._off(x, z, this.swMax + 0.3)) { const q = this.query(x, z, this._qs || (this._qs = {})); // (its own object: the caller's query stays put)
      if (q && q.road !== ri && q.d <= this.hw(q.road, q.s) + this.sw[q.road] + 0.3 && !this.bare(q)) return true; if (this.pocketAt(x, z, 0.3)) return true; }
    return this.inFillet(x, z) || (!!lotAt && lotAt(x, z) ? 2 : false); // (2: it runs down to the lot's own ground there, the terrain mesh)
  }
  // a strip that is stopped runs on to the very edge of what stops it (the ground between two carriageways, or a road and its frontage road): how far out that is
  apronCut(px, pz, ux, uz, R, j, ri, lotAt) { let a = R[j - 1] + 0.05, b = R[j]; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (this.apronStop(px + ux * m, pz + uz * m, ri, lotAt)) b = m; else a = m; } return a; } // (px, pz: where the strip starts, ux, uz: the way out)
  apronAt(x, z, terrainAt, meshAt, lotAt) {
    if (this._ready && this._off(x, z, this.swMax + 14.2)) return null; const q = this.query(x, z), r0 = q ? q.road : -1; let h = q && !this._past(r0, q) ? this._stripAt(q, x, z, terrainAt, meshAt, lotAt) : null;
    const L = this._ready ? this._stripsBy(x, z) : null; if (L) for (const j of L) { if (j === r0) continue; const o = this._near(j, x, z, this._qb || (this._qb = {})); if (this._past(j, o) || (this.spans[j] && this.inSpan(j, o.s, 0))) continue; const g = this._stripAt(o, x, z, terrainAt, meshAt, lotAt); if (g !== null && (h === null || g > h)) h = g; } // (two roads side by side, or one that meets another: the strip that is drawn on top)
    return h;
  }
  // the roads whose strips may reach into the 16 m block round (x, z), kept once asked for; null where there is only one
  _stripsBy(x, z) {
    if (this._byAt !== this._n8) { this._by = new Map(); this._byAt = this._n8; } const bx = Math.floor(x / 16), bz = Math.floor(z / 16), k = bx * 1e6 + bz; let L = this._by.get(k); if (L !== undefined) return L;
    const s = new Set(), i0 = Math.max(0, Math.floor((bx * 16 - 15 - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((bx * 16 + 31 - this.x0) / CELL)), j0 = Math.max(0, Math.floor((bz * 16 - 15 - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((bz * 16 + 31 - this.z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const r = this.cells[j * this.nx + i] - 1; if (r >= 0 && this.roads[r] && this.hasApron(r)) s.add(r); }
    this._by.set(k, L = s.size > 1 ? [...s] : null); return L;
  }
  _stripAt(q, x, z, terrainAt, meshAt, lotAt) {
    const ri = q.road; if (!this.hasApron(ri)) return null;
    const R = this.apronRings(ri), dd = q.d - this.apronEdge(ri, q.s); if (dd < 0 || dd > R[R.length - 1]) return null;
    { const J = this.len[ri] > 1 && this.cuts && this.cuts[ri], C = J && J[(x - q.cx) * -q.tz + (z - q.cz) * q.tx > 0 ? '1' : '-1'], v = q.s; if (C) for (const c of C) if (v > c[0] && v < c[1]) { if (this.medianAt(x, z) || !this._inWedge(x, z)) return null; break; } } // (between two carriageways no strip is laid, but the ground there; at a corner, the corner's own)
    const cx = q.cx, cz = q.cz, d = q.d || 1, ux = (x - cx) / d, uz = (z - cz) / d, e = this.apronEdge(ri, q.s), curb = !!this.curb[ri]; // (copied: the calls below move this._q)
    let k = 0; while (k < R.length - 2 && dd > R[k + 1]) k++;
    let cut = -1, st; for (let j = 1; j <= k + 1 && cut < 0; j++) if ((st = this.apronStop(cx + ux * (e + R[j]), cz + uz * (e + R[j]), ri, lotAt))) { cut = this.apronCut(cx + ux * e, cz + uz * e, ux, uz, R, j, ri, lotAt); if (dd > cut) return null; k = j - 1; } // stopped on the way out: no strip here
    const at = j => { const px = cx + ux * (e + R[j]), pz = cz + uz * (e + R[j]); return this.apronY(j, R.length, this.surfaceAt(px, pz, terrainAt) ?? terrainAt(px, pz), meshAt(px, pz), curb); };
    if (cut >= 0) { const px = cx + ux * (e + cut), pz = cz + uz * (e + cut), h = (st === 2 ? meshAt(px, pz) : null) ?? this.surfaceAt(px, pz, terrainAt) ?? terrainAt(px, pz), a = at(k); return h === null || a === null ? null : a + (h + 0.04 - a) * (dd - R[k]) / Math.max(0.01, cut - R[k]); }
    const a = at(k), b = at(k + 1); if (a === null || b === null || a === undefined || b === undefined) return null;
    const f = (dd - R[k]) / (R[k + 1] - R[k]); return a + (b - a) * f;
  }
  // Poway's multi-use trails: decomposed granite with a post-and-rail fence along one side of most country roads.
  // +1: on the road's positive side (as ribbon offsets count), -1 the other, 0 none
  trailSide(ri) {
    if (this.traced && this.traced.has(ri)) return this.traced.get(ri); // a real one (src/world/trails.js)
    const t = this.roads[ri][1]; if (this.curb[ri] || t < 1 || t > 4 || this.len[ri] < 60) return 0;
    const h = Math.sin(ri * 12.9898 + 0.7) * 43758.5453, f = h - Math.floor(h); return f < 0.6 ? (f < 0.3 ? 1 : -1) : 0;
  }
  // on a trail, or within m of it
  onTrail(x, z, m = 0) {
    const q = this.query(x, z, this._qt || (this._qt = {})); if (!q) return false; const ts = this.trailSide(q.road), o = this.hw(q.road, q.s) + this.sw[q.road];
    return !!ts && q.d > o - m && q.d < o + 3 + m && Math.sign((x - q.cx) * -q.tz + (z - q.cz) * q.tx) === ts;
  }
  // what a person may walk on at (x, z) by a road: { kind: 'walk' | 'trail', off (from the centre line) } or null
  walkAt(x, z) {
    const q = this.query(x, z, {}); if (!q) return null; const ri = q.road, w2 = this.hw(ri, q.s), sw = this.sw[ri];
    if (this.curb[ri] && !(q.d > w2 + sw + 0.2 && this.traced && this.traced.has(ri))) return q.d > w2 - 0.5 && q.d <= w2 + sw + 0.5 ? { kind: 'walk', off: w2 + sw / 2 } : null;
    const ts = this.trailSide(ri); if (!ts) return null;
    const side = Math.sign((x - q.cx) * -q.tz + (z - q.cz) * q.tx); if (side !== ts) return null;
    return q.d > w2 && q.d <= w2 + sw + 2.8 ? { kind: 'trail', off: w2 + sw + 1.4 } : null;
  }
  // road ri's own surface at (x, z): its crown out to the asphalt's edge, level past that. q: where that is along it. Inside a
  // sharp bend, between both arms' heights
  _own(ri, q, x, z, terrainAt) {
    const w2 = this.hw(ri, q.s), L = this.len[ri]; let hc = this.profileAt(ri, this._along1(ri, q, x, z), terrainAt) + LIFT; if (!(hc === hc)) return hc;
    if (L > 1 && (q.s < 0.01 || q.s > L - 0.01)) { const over = (x - q.cx) * q.tx + (z - q.cz) * q.tz, b = Math.min(3, L / 2); if (q.s < 0.01 ? over < 0 : over > 0) { const h1 = this.profileAt(ri, q.s < 0.01 ? b : L - b, terrainAt), g = (q.s < 0.01 ? h1 - hc + LIFT : hc - LIFT - h1) / b; hc += Math.max(-0.2, Math.min(0.2, g)) * Math.max(-6, Math.min(6, over)); } } // (past its end it keeps its slope: held level there, the next piece of the street began with a stair)
    const cd = this._past(ri, q) ? Math.abs((x - q.cx) * -q.tz + (z - q.cz) * q.tx) : q.d, cr = this._oc = crownAt(Math.min(w2, cd)) * (this.dcells ? this._crowned(ri, q.s) : 1), h = hc - cr; // (past its end it runs on straight, no dome)
    const F = this.folds[ri]; if (F) { let H = 0, W = 0; for (const f of F) { const d2 = (x - f.x) ** 2 + (z - f.z) ** 2; if (d2 >= f.r * f.r) continue; const near = 1 - ease((Math.sqrt(d2) - f.r + 6) / 6), P = f.at || (f.at = this._along(ri, f.s, f.r + 10)); // (as far from the bend as its arms' asphalt overlaps, and gone six metres on)
        for (let k = 0; k < P.length; k += 3) { const u = near * (1 - ease((hyp(P[k] - x, P[k + 1] - z) - q.d) / 5)); if (u > 0) { H += u * this.profileAt(ri, P[k + 2], terrainAt); W += u; } } }
      if (W > 0 && H === H) { const k = Math.min(1, W); return h + k * (H / W + LIFT - hc); } } // (the mean of the road's heights all round the bend, the nearer the more: inside it no spot is one arm's alone, and nothing flips from one to the other)
    return h;
  }
  // the road surface at (x, z), its curb left out, where road ri is the one the spot belongs to (q: where on it). Every road near
  // has a say, and how much depends only on where the spot is: full on its own asphalt, gone MIX_R off it; and where a road that
  // has the junction is near, the others give way to it, all the way at its asphalt's edge (over JOIN where the two meet, a short
  // way where they only pass). So the height is the same whichever road one asks from, and nothing steps where they meet
  _raw(ri, q, x, z, terrainAt) {
    const gx = Math.floor((x - this.x0) / CELL), gz = Math.floor((z - this.z0) / CELL), M = gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz ? undefined : this._mixed.get(gz * this.nx + gx), me = this._own(ri, q, x, z, terrainAt), mc = this._rc = this._oc; let C = 0;
    if (M === undefined || !(me === me) || (this.spans[ri] && this.inSpan(ri, q.s, 1))) return me;
    const pair = typeof M === 'number', A = this._mx || (this._mx = { j: new Int32Array(256), m: new Float64Array(256), on: new Float64Array(256), h: new Float64Array(256), w: new Float64Array(256), c: new Float64Array(256), g: new Float64Array(256) }), { j: AJ, m: Am, on: Ao, h: Ah, w: Aw, c: Ac, g: Ag } = A, qs = this._mq || (this._mq = []); let n = 0, H = 0, W = 0, key = 0;
    for (let k = -1, K = pair ? 2 : M.length; k < K; k++) { const j = k < 0 ? ri : pair ? (k ? M % 65536 : Math.floor(M / 65536)) : M[k]; if ((k >= 0 && j === ri) || !this.roads[j]) continue;
      const qj = k < 0 ? q : this._near(j, x, z, qs[n] || (qs[n] = {})); if (k >= 0 && this.spans[j] && this.inSpan(j, qj.s, 1)) continue; // (a bridge and what's under it: not one surface)
      const h = k < 0 ? me : this._own(j, qj, x, z, terrainAt); if (!(h === h)) continue; Ah[n] = h; Ac[n] = k < 0 ? mc : this._oc;
      AJ[n] = j; Am[n] = qj.d - this.hw(j, qj.s); const over = this.len[j] > 1 && (qj.s < 0.01 || qj.s > this.len[j] - 0.01) ? Math.abs((x - qj.cx) * qj.tx + (z - qj.cz) * qj.tz) : 0; Ao[n] = 1 - ease(over / 5); key = Math.imul(key, 31) + j | 0; n++; } // (past its end a road is soon gone: the next piece has it)
    if (n === 1) return me; for (let a = 0; a < n; a++) Aw[a] = (1 - ease(Am[a] / MIX_R)) * Ao[a] + 1e-3 * Math.exp(-Math.max(0, Am[a])) + 1e-9;
    const PL = this._yield(n, key), ord = PL.ord, to = PL.to, met = PL.met;
    // What a road gives up goes to the roads it gives way to, each its share: so nothing jumps where one more road comes within reach
    for (let o = 0; o < n; o++) { const e = ord[o], T = to[o], N = met[o]; if (T.length) { let g = 0, G = 0; for (let t = 0; t < T.length; t++) { const b = T[t], v = (1 - ease(Am[b] / this._reach(N[t], x, z))) * Ao[b] * 0.9999; Ag[b] = v; g = Math.max(g, v); G += v; } // (g: to the one that asks most: the two halves of a street through are one street)
        if (G > 0) { const m = Aw[e] * g; Aw[e] -= m; for (let t = 0; t < T.length; t++) { const b = T[t]; if (Ag[b] > 0) Aw[b] += m * Ag[b] / G; } } } H += Aw[e] * Ah[e]; C += Aw[e] * Ac[e]; W += Aw[e]; }
    let k = this.dcells ? this._crowned(ri, q.s) : 1; if (k < 1) { let own = Ao[0]; for (let a = 1; a < n; a++) own = Math.min(own, ease(1 - Ao[a] + Math.max(0, Am[a]) / 2)); k = 1 - (1 - k) * own; } /* (not on another road's asphalt, nor past its own end: there it's a junction as any) */ this._rc = mc + (C / W - mc) * k; return me + (H / W - me) * k; // (up to a bridge a road comes to lie as its deck does: whatever runs beside it has no say left there)
  }
  // The order the roads at a spot give way in, and to whom (indices into _mx): whoever none of the others left gives way to goes first (by how many come before it alone, a road could be done with before the one that was to
  // give way to it, and that one then kept its height). It hangs on the roads alone, not on the spot: worked out once for each set of them (n roads in _mx.j, key their hash)
  _yield(n, key) {
    const C = this._pls || (this._pls = new Array(2048).fill(null)), J = this._mx.j, i = (key ^ key >>> 11) & 2047, was = C[i]; if (was !== null && was.n === n) { let a = 0; while (a < n && was.J[a] === J[a]) a++; if (a === n) return was; }
    const up = new Int32Array(n), dn = new Int32Array(n), ord = [], to = [], met = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (this._dom(J[a], J[b])) { up[b]++; dn[a]++; } else { up[a]++; dn[b]++; }
    for (let left = n; left > 0; left--) { let e = -1; for (let a = 0; a < n; a++) if (up[a] >= 0 && (e < 0 || dn[a] < dn[e] || (dn[a] === dn[e] && up[a] > up[e]))) e = a; const T = []; for (let b = 0; b < n; b++) if (b !== e && up[b] >= 0 && this._dom(J[b], J[e])) { dn[b]--; if (up[e] > 0) T.push(b); } ord.push(e); to.push(T); met.push(T.map(b => this._meet.get(Math.min(J[e], J[b]) * 65536 + Math.max(J[e], J[b])))); up[e] = -1; }
    return C[i] = { n, J: J.slice(0, n), ord, to, met };
  }
  // The same, levelled. However well each road's own line and its give and take are worked out, five streets, a drive and a bulb in one spot leave a ledge somewhere, and a road is laid by a paver nine metres long: where
  // roads meet, the height is what a plane through all the asphalt near that hangs together with this road says (in a bell of LV metres), and only a centimetre of what each spot had of its own. The crown goes on after
  _surf(ri, q, x, z, terrainAt) {
    const raw = this._raw(ri, q, x, z, terrainAt); if (!(raw === raw) || !this._adj || (this.spans[ri] && this.inSpan(ri, q.s, 1))) return raw;
    const flat = raw + this._rc, u = (x - this.x0) / CELL - 0.5, v = (z - this.z0) / CELL - 0.5, a = Math.round(u), b = Math.round(v), any = this._bent || this._lvAll(), o0 = b * this.nx + a, t = u - a, r = v - b, ep = this.epoch ? this.epoch() : 0; let e = 0;
    if (!(any.has(o0) || any.has(o0 - 1) || any.has(o0 + 1) || any.has(o0 - this.nx) || any.has(o0 + this.nx) || any.has(o0 - this.nx - 1) || any.has(o0 - this.nx + 1) || any.has(o0 + this.nx - 1) || any.has(o0 + this.nx + 1))) return raw;
    if (!this._lv || this._lvE !== ep || this._lv.size > this.lvMax) { this._lv = new Planes(); this._ln = new Spots(this.nx, this.nz); if (this._lvE !== ep) this._trim = null; this._lvE = ep; }
    for (let i = -1; i <= 1; i++) { const wx = i ? 0.5 * (0.5 + i * t) ** 2 : 0.75 - t * t; for (let j = -1; j <= 1; j++) { const k = this._level(a + i, b + j, ri, terrainAt) * 3; if (k < 0) continue; const F = this._lv.V, f0 = F[k]; if (f0 === f0) e += wx * (j ? 0.5 * (0.5 + j * r) ** 2 : 0.75 - r * r) * (flat - f0 - F[k + 1] * (t - i) - F[k + 2] * (r - j)); } }
    if (this.dcells) e *= this._crowned(ri, q.s); // (at a bridge's end the road is as high as its deck)
    return raw - (e > 0.01 ? e - 0.01 : e < -0.01 ? e + 0.01 : 0);
  }
  // the plane levelled round a cell's middle, asked from road ri: its slot in _lv.V (its height there, how much it rises a cell on in x, in z; NaN: nothing to level there); -1: off the map
  _level(gx, gz, ri, terrainAt) {
    if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz) return -1; const o = gz * this.nx + gx, was = this._lv.at(o, ri); if (was >= 0) return was;
    if (this._bent.has(o)) { const kin = this._kin(ri), N = this._ln, x0 = Math.max(0, gx - 3), x1 = Math.min(this.nx - 1, gx + 3), z0 = Math.max(0, gz - 3), z1 = Math.min(this.nz - 1, gz + 3); let W = 0, X = 0, Z = 0, H = 0, XX = 0, ZZ = 0, XZ = 0, XH = 0, ZH = 0, my = NaN, lo = 1e9, hi = -1e9, own = false;
      for (let pass = 0; pass < 2; pass++) { let last = -1, mine = false;
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const i = x - gx, j = z - gz, k = (z >> 6) * N.px + (x >> 6), c = (z & 63) << 6 | x & 63; let R = N.R[k], n = R === null ? 0 : R[c]; if (n === 0) { this._spot(x, z, terrainAt); R = N.R[k]; n = R[c]; } if (n === 65535) continue; if (n !== last) { last = n; mine = kin.has(n - 1); } if (!mine) continue;
        const h = N.H[k][c]; if (pass) { if (Math.abs(h - my) > 3.2) continue; } else { if (h < lo) lo = h; if (h > hi) hi = h; if (n - 1 === ri) own = true; } const w = BELL[(i + 3) * 7 + j + 3]; W += w; X += w * i; Z += w * j; H += w * h; XX += w * i * i; ZZ += w * j * j; XZ += w * i * j; XH += w * i * h; ZH += w * j * h; }
        if (pass || !this.dcells || (own && hi - lo <= 3.2) || hi < lo) break; my = this.profileAt(ri, this._near(ri, this.x0 + (gx + 0.5) * CELL, this.z0 + (gz + 0.5) * CELL, this._lq || (this._lq = {})).s, terrainAt); { const k = (gz >> 6) * N.px + (gx >> 6), c = (gz & 63) << 6 | gx & 63, R = N.R[k]; if (R !== null && R[c] !== 0 && R[c] !== 65535 && Math.abs(N.H[k][c] - my) <= 3.2) my = N.H[k][c]; } /* (the spot's own height, whichever road asks) */ if (Math.max(hi - my, my - lo) <= 3.2) break; W = X = Z = H = XX = ZZ = XZ = XH = ZH = 0; } // (once more with only the asphalt at its own level: the street under the bridge would tip the plane)
      if (W > 0.6) { X /= W; Z /= W; H /= W; XX = XX / W - X * X + 0.02; ZZ = ZZ / W - Z * Z + 0.02; XZ = XZ / W - X * Z; XH = XH / W - X * H; ZH = ZH / W - Z * H; const D = XX * ZZ - XZ * XZ, sx = (XH * ZZ - ZH * XZ) / D, sz = (ZH * XX - XH * XZ) / D; return this._lv.put(o, ri, H - sx * X - sz * Z, sx, sz); } }
    return this._lv.put(o, ri, NaN, 0, 0);
  }
  // the asphalt at a cell's middle, into _ln: its road, its height without the crown
  _spot(gx, gz, terrainAt) { const x = this.x0 + (gx + 0.5) * CELL, z = this.z0 + (gz + 0.5) * CELL, q = this.query(x, z, this._qs || (this._qs = {})), N = this._ln;
    if (q && q.d < this.hw(q.road, q.s) + 0.5 && !(this.spans[q.road] && this.inSpan(q.road, q.s, 1))) { const ri = q.road, h = this._raw(ri, q, x, z, terrainAt); if (h === h) { N.put(gx, gz, ri + 1, h + this._rc); return; } } N.put(gx, gz, 65535, 0); }
  _lvAll() { const S = this._bent = new Bits(this.nx * this.nz); this._mixed.each(o => S.add(o)); for (const F of this.folds) if (F) for (const f of F) { const R = Math.ceil(f.r / CELL), a = Math.floor((f.x - this.x0) / CELL), b = Math.floor((f.z - this.z0) / CELL); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (i * i + j * j <= R * R && a + i >= 0 && b + j >= 0 && a + i < this.nx && b + j < this.nz) S.add((b + j) * this.nx + a + i); } return S; } // where the road is levelled: where roads meet, and in sharp bends
  // the game is built: what was kept for building it can go (it's worked out again, for the few spots near you), and never grows that big again
  lighten() { this._lv = this._ln = null; this.lvMax = 60000; if (this._n8) this.score = null; } // (score: only painting needs it)
  _kin(ri) { const K = this._kins || (this._kins = new Map()); let k = K.get(ri); if (!k) { K.set(ri, k = new Set([ri])); for (const a of this._adj.get(ri) || []) { k.add(a); for (const b of this._adj.get(a) || []) k.add(b); } for (const a of this._touching().get(ri) || []) { k.add(a); for (const b of this._adj.get(a) || []) k.add(b); } } return k; } // the roads that hang together with it: those it meets, and those they meet; and those whose asphalt runs into its own with no point of the map shared (a carriageway laid beside its line)
  _touching() { if (this._tch) return this._tch; const T = this._tch = new Map(), done = new Set(), tie = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (done.has(k)) return; done.add(k); for (const [u, v] of [[a, b], [b, a]]) { let l = T.get(u); if (!l) T.set(u, l = []); l.push(v); } };
    this._ties.each((o, v) => { if (typeof v === 'number') tie(Math.floor(v / 65536), v % 65536); else for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) tie(v[i], v[j]); }); return T; }
  // how far off a road's asphalt another begins to give way to it at (x, z), L where the two meet (_meet): JOIN round the point where they meet, MIX_R where they only pass
  _reach(L, x, z) { if (!L) return MIX_R; let k = 0; for (let a = 0; a < L.length; a += 3) k = Math.max(k, 1 - ease((hyp(x - L[a], z - L[a + 1]) - L[a + 2]) / 15)); return MIX_R + (JOIN - MIX_R) * k; }
  // the bends so sharp that the asphalt inside them belongs to both arms: { x, z its middle, s how far along the road, r how far from there the arms' asphalt overlaps, and six metres }. A bend may be one corner or many small ones
  _planFolds() {
    this.folds = new Array(this.roads.length).fill(null);
    this.roads.forEach((r, i) => { const p = r && r[3]; if (!p || p.length < 6) return; const n = p.length / 2, w2 = r[2] / 2; let f = null, c = null, s = 0, la = 0;
      const done = () => { if (c && Math.abs(c.a) > 0.2) { const o = [0, 0, 0, 0], m = (c.s0 + c.s1) / 2; pointAlong(p, m, o); (f || (f = [])).push({ x: o[0], z: o[1], s: m, r: (c.s1 - c.s0) / 2 + (w2 + JOIN * 0.7) * Math.min(4, 1 / Math.max(0.05, Math.cos(Math.min(3.1, Math.abs(c.a)) / 2))) + 6, at: null }); } c = null; };
      for (let k = 1; k < n - 1; k++) { const ax = p[k * 2] - p[k * 2 - 2], az = p[k * 2 + 1] - p[k * 2 - 1], bx = p[k * 2 + 2] - p[k * 2], bz = p[k * 2 + 3] - p[k * 2 + 1], a = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); la = hyp(ax, az); s += la; if (Math.abs(a) < 0.35 && (Math.abs(a) < 0.01 || Math.min(la, 6) + Math.min(hyp(bx, bz), 6) > Math.abs(a) * 2 * Math.max(w2 * 1.8, w2 + JOIN * 0.7))) continue; // (gentler than that: each spot inside it, as far off as another street still listens to this one, has one nearest place)
       
        if (c && (s - c.s1 > w2 * 1.2 || c.a * a < 0)) done(); if (c) { c.a += a; c.s1 = s; } else c = { a, s0: s, s1: s }; } done();
      if (f) this.folds[i] = f; });
  }
  // road ri every metre from s - R to s + R: [x, z, s, ...]
  _along(ri, s, R) { const o = [0, 0, 0, 0], out = [], p = this.roads[ri][3], a = Math.max(0, s - R), b = Math.min(this.len[ri], s + R), n = Math.max(1, Math.ceil(b - a)); for (let k = 0; k <= n; k++) { const t = a + (b - a) * k / n; pointAlong(p, t, o); out.push(o[0], o[1], t); } return out; }
  // The level a curb, its walk and the ground behind are built from at (x, z): the gutter's, straight across from there. So a walk
  // is level from curb to back and its curb the same height all along, whatever lies behind it (it used to take its height from a
  // blend of every road near, and leaned toward a car park's lane or an alley lower down). Round a corner it is the return's gutter,
  // straight out from its centre. Behind the walk it eases into that blend (h) over 2.5 m; so it does in a median, and close by
  // another street's asphalt where no corner is rounded off
  _beside(ri, q, x, z, terrainAt, h) {
    const w2 = this.hw(ri, q.s), g = this._bq || (this._bq = {}); let k = 1, e = q.d - w2, sw = this.sw[ri], gx = 0, gz = 0, ring = false;
    const l = this._cg && this._cg.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16));
    if (l) for (const n of l) { const c = this.corners[n]; if (!c.town) continue; const dx = x - c.cx, dz = z - c.cz, r = Math.sqrt(dx * dx + dz * dz); if (r > c.R) continue;
      const ax = c.ta[0] - c.cx, az = c.ta[1] - c.cz, bx = c.tb[0] - c.cx, bz = c.tb[1] - c.cz, D = ax * bz - az * bx; if (Math.abs(D) < 1e-3 || (dx * bz - dz * bx) / D < 0 || (ax * dz - az * dx) / D < 0) continue;
      if (r < 0.05) return h; gx = c.cx + dx / r * c.R; gz = c.cz + dz / r * c.R; e = c.R - r; sw = c.sw; k = ease(r / Math.min(1.2, c.R)); ring = true; break; }
    if (!ring) { if (q.d < 0.05 || this.medianAt(x, z)) return h; const f = w2 / q.d; gx = q.cx + (x - q.cx) * f; gz = q.cz + (z - q.cz) * f;
      const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL), M = cx < 0 || cz < 0 || cx >= this.nx || cz >= this.nz ? undefined : this._mixed.get(cz * this.nx + cx);
      if (M !== undefined) { const pair = typeof M === 'number', o = this._bn || (this._bn = {}); for (let i = 0, K = pair ? 2 : M.length; i < K; i++) { const j = pair ? (i ? M % 65536 : Math.floor(M / 65536)) : M[i]; if (j === ri || !this.roads[j] || this.roads[j][1] > 5) continue;
        this._near(j, x, z, o); if (o.s < 0.01 || o.s > this.len[j] - 0.01) continue; const m = o.d - this.hw(j, o.s); if (m < 3) k = Math.min(k, ease((m - 0.4) / 2.6)); } } }
    if (e > sw) k *= 1 - ease((e - sw) / 2.5); if (k <= 0) return h;
    let own = ri, qg = g; if (ring) { qg = this.query(gx, gz, g); if (!qg) return h; own = qg.road; } else { Object.assign(g, q); g.d = w2; g.x = gx; g.z = gz; }
    const v = this._surf(own, qg, gx, gz, terrainAt); return v === v ? v * k + h * (1 - k) : h;
  }
  // height of the built surface at (x, z) given the natural terrain function; null when off any corridor
  surfaceAt(x, z, terrainAt) {
    const q = this.query(x, z); if (!q) return null;
    const w2 = this.hw(q.road, q.s), sw = this.sw[q.road];
    const ri = q.road, d = q.d, h = this._surf(ri, q, x, z, terrainAt); if (!(h === h)) return null; // a road whose ground hasn't arrived
    if (d <= w2 + EDGE) return h;
    if (d <= w2 + sw + 8 && this.inFillet(x, z)) return h; // a corner rounded off: asphalt to the curb return
    if (this._fg && this.fillAt(x, z)) return h; // paved between two carriageways
    const pk = this._pg && this.pocketAt(x, z); if (pk) return this._surf(pk.road, pk, x, z, terrainAt); // a turn lane cut into the median
    const walk = this.curb[ri] ? this._beside(ri, q, x, z, terrainAt, h) + CURB_H : h;
    const rd = this.curb[ri] ? Math.max(this.rampDrop(x, z), this.mouthDrop(ri, q, d - w2)) : 0;
    if (q.d <= w2 + sw) return walk - rd;
    const bed = walk - BENCH - rd;
    const own = this.own ? this.own(x, z) : 0; if (q.d <= w2 + sw + this.shelf && !(own > 0)) return bed; if (this.bank) return this._bank(ri, q, x, z, bed, terrainAt);
    const t = Math.max(0, Math.min(1, (q.d - w2 - sw - FLAT) / this.band)), s = Math.max(own, t * t * (3 - 2 * t)), n = terrainAt(x, z);
    return n === null || n === undefined ? bed : bed + (n - bed) * s;
  }
  // The ground beside a road, on land that keeps its own shape: at the road's edge it is as far above or below the land there as the road was built (its fill or its
  // cut), and that goes out in a bank of about 1 in 2, back to the land as it lies. Between two roads each has its say, the nearer the more, so a hillside street stands over the one below it on
  // one slope from walk to walk, not on two shelves with a cliff between. ri, q: the nearest road; bed: the ground at its walk's back
  _bank(ri, q, x, z, bed, terrainAt) {
    const n0 = terrainAt(x, z); if (n0 === null || n0 === undefined) return bed; const { C, grid, seg } = this._xgrid(), B = this._bk || (this._bk = { stamp: new Int32Array(seg.length / 7), t: 0, best: new Map(), pool: [], n: 0 }), M = B.best; M.clear(); B.t++; B.n = 0;
    const gx = Math.floor(x / C), gz = Math.floor(z / C), FULL = this.band + this.shelf;
    for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) { const l = grid.get(a * 65536 + b); if (l) for (const id of l) { if (B.stamp[id] === B.t) continue; B.stamp[id] = B.t; const o = id * 7, j = seg[o], ux = seg[o + 3] - seg[o + 1], uz = seg[o + 4] - seg[o + 2], t = Math.max(0, Math.min(1, ((x - seg[o + 1]) * ux + (z - seg[o + 2]) * uz) / (ux * ux + uz * uz || 1))), px = seg[o + 1] + ux * t, pz = seg[o + 2] + uz * t, d = hyp(x - px, z - pz), m = M.get(j);
      if (d > this.roads[j][2] / 2 + this.sw[j] + FULL || (m && m[0] <= d)) continue; const s = seg[o + 5] + seg[o + 6] * t; const w = this.spans[j] ? this.spanAt(j, s, 0.5) : null; if (w && w[3] !== 'w') continue; if (m) { m[0] = d; m[1] = px; m[2] = pz; m[3] = s; m[4] = !!w; } else { const a = B.pool[B.n] || (B.pool[B.n] = [0, 0, 0, 0, false]); B.n++; a[0] = d; a[1] = px; a[2] = pz; a[3] = s; a[4] = !!w; M.set(j, a); } } }
    let H = 0, W = 0; if (!M.has(ri)) M.set(ri, [q.d, q.cx, q.cz, q.s]);
    for (const [j, [d, px, pz, s, wall]] of M) { const hw = this.hw(j, s), e = hw + this.sw[j] + this.shelf; let off = Math.max(0, d - e), k = d > 0.01 ? Math.min(1, e / d) : 1, ex = px + (x - px) * k, ez = pz + (z - pz) * k;
      if (s < 0.01 || s > this.len[j] - 0.01) { const p = this.roads[j][3], n = p.length, f = s < 0.01, ax = f ? p[0] - p[2] : p[n - 2] - p[n - 4], az = f ? p[1] - p[3] : p[n - 1] - p[n - 3], l = hyp(ax, az) || 1, a = ((x - px) * ax + (z - pz) * az) / l, b = ((x - px) * -az + (z - pz) * ax) / l, a1 = Math.min(a, this.shelf), b1 = Math.max(-e, Math.min(e, b)); // past its end: that ends square, across the road
        if (a > 0) { off = hyp(a - a1, b - b1); ex = px + (ax * a1 - az * b1) / l; ez = pz + (az * a1 + ax * b1) / l; } }
      const n1 = terrainAt(ex, ez); if (n1 === null || n1 === undefined) continue;
      const h = j === ri ? bed : this.profileAt(j, s, terrainAt) - crownAt(hw) + (this.curb[j] ? CURB_H : 0); if (!(h === h)) continue; const dl = h - n1; if (wall && dl > -0.2) continue; const /* (a walled road's fill stays between its walls; its cutting is a slope like any) */ L = Math.min(this.band, Math.max(5, 2.7 * Math.abs(dl))), w = 1 / (off * off + 0.05); W += w; if (off < L) H += w * dl * (1 - ease(off / L)); }
    return W > 0 ? n0 + H / W : bed;
  }
  // smoothed centre-line height at distance s along road ri (built on first use from the natural terrain)
  profileAt(ri, s, terrainAt) {
    const G = this.given && this.given[ri]; if (G) { const n = G.length, x = Math.min(n - 1.001, pidx(n, this.len[ri], s)), i = Math.floor(x); return G[i] + (G[i + 1] - G[i]) * (x - i); }
    let P = (this.prof || (this.prof = []))[ri];
    if (P && this.prov[ri] !== undefined && this.prov[ri] !== this.epoch()) P = null; // built short of ground that may be here now
    if (!P) {
      const p = this.roads[ri][3], S0 = this._smooth(ri, terrainAt), n = S0.P.length, miss = S0.miss, st = stepOf(this.len[ri]);
      const unk = this.unk || (this.unk = []); unk[ri] = S0.U;
      if (S0.none) { // none of its ground is here: no height at all (surfaceAt answers null, nothing pins to it)
        this.prof[ri] = S0.P; this.prov[ri] = this.epoch ? this.epoch() : undefined; this.hadProv = true; return NaN;
      }
      P = Float32Array.from(S0.P);
      this.prof[ri] = P; this.prov[ri] = miss && this.epoch ? this.epoch() : undefined; if (miss) this.hadProv = true;
      const tw = this._twin(ri, P, terrainAt, S0.T); if (tw) this._cap(P, tw.lo, S0.SG, tw.hi, st); // (the twin's correction can lift it back off the land: held over the lower of the two carriageways' land, which both of them see, so they stay together)
      if (this.dcells) { const LF = this._lifts(terrainAt).get(ri); if (LF) for (let i = 0; i < n; i++) P[i] += LF[Math.min(LF.length - 1, i)]; } // bridges and their approaches
      // junctions: each road was smoothed on its own, so where a side street meets a bigger road their heights
      // disagreed and the surface stepped (metres, on hills) where ownership switched. Pin each end to the height of
      // the road it runs into and taper the correction back along the street.
      const pins = []; if (!this.pins) this.pins = []; this.pins[ri] = null; // (pins: where this street gives way to another, for _surf)
      const mids = this._mids.get(ri); if (mids) for (const v of mids) { // it runs through a bigger road: brought to that road's edge height there, eased out both ways
        const sp = this.spans && this.spans[ri]; if (sp && sp.some(b => v.s > b[0] - 1 && v.s < b[1] + 1)) continue; // (on its own deck: over it, not through it)
        const o = [0, 0, 0, 0]; pointAlong(p, v.s, o); const j = v.js[0], qj = this._near(j, o[0], o[1], {}); if (this.spans[j] && this.inSpan(j, qj.s, 1)) continue;
        const tg = this.profileAt(j, qj.s, terrainAt) - crownAt(this.roads[j][2] / 2), x = Math.min(n - 1.001, pidx(n, this.len[ri], v.s)), i0 = Math.floor(x), cur = P[i0] + (P[i0 + 1] - P[i0]) * (x - i0); if (!(tg === tg)) continue;
        const room = [Math.min(40, Math.max(12, v.s)), Math.min(40, Math.max(12, this.len[ri] - v.s))], stop = s => { const k = s > v.s ? 1 : 0; room[k] = Math.min(room[k], Math.max(PSTEP, Math.abs(s - v.s))); }; // (each way: as far as the next road it runs through, where that one's height holds, or its own deck)
        for (const u of mids) if (u !== v) stop(u.s); if (sp) for (const b of sp) { stop(b[0]); stop(b[1]); }
        for (let i = Math.max(0, Math.ceil((v.s - room[0]) / st)); i < n && i * st < v.s + room[1]; i++) { const t = Math.abs(i * st - v.s) / room[i * st > v.s ? 1 : 0], w = 1 - t * t * (3 - 2 * t); P[i] += (tg - cur) * w; }
        if (this.prov[j] !== undefined) { this.prov[ri] = this.prov[j]; this.hadProv = true; }
        pins.push(v); }
      const pinL = Math.min(40, Math.max(this.len[ri] * 0.45, Math.min(this.len[ri], 16))); // (no shorter than 16 m, or the whole piece: tighter threw a hump)
      for (const end of [0, 1]) {
        const ex = end ? p[p.length - 2] : p[0], ez = end ? p[p.length - 1] : p[1], E = (this._gives.get(ri) || [])[end];
        if (E && !(this.dcells && !this.given && this._deckEnd(ri, end))) { const js = E.js.filter(j => !this.spans[j] || !this.inSpan(j, this._near(j, ex, ez, {}).s, 1)); if (js.length) pins.push({ s: end ? this.len[ri] : 0, js, r: E.r }); }
        if (this.dcells && !this.given && this._deckEnd(ri, end)) continue; // a bridge's end and the approach meeting it: both carry the deck's height already (_lifts); the ground there is the road under it
        let q = this.query(ex, ez, {}); // own object: the caller is still holding this._q
        if (q && q.road === ri) { // its own cell (two the same width, end to side): the road just past its end, if any
          const n2 = p.length, ox = end ? p[n2 - 2] - p[n2 - 4] : p[0] - p[2], oz = end ? p[n2 - 1] - p[n2 - 3] : p[1] - p[3], ol = hyp(ox, oz) || 1;
          q = this.query(ex + ox / ol * (CELL + 1), ez + oz / ol * (CELL + 1), {}); if (q && q.road === ri) q = null; }
        if (this.given) { const g = this._givenEnd(ri, end, ex, ez); if (g) q = g; } // (a road with its height given meets it here, on a bridge's end maybe: that height)
        if (!q) continue;
        const oj = q.road, dom = this._dom(oj, ri);
        if (!dom || q.d > this.roads[oj][2] / 2 + this.sw[oj] + 2) continue;
        // the next piece of the same street (they meet end to end in a line): centre to centre. Any other road: this one comes in at its edge
        const pj = this.roads[oj][3], nj = pj.length, e1 = hyp(pj[nj - 2] - ex, pj[nj - 1] - ez) < 1.5, e0 = hyp(pj[0] - ex, pj[1] - ez) < 1.5;
        const dx = end ? p[p.length - 2] - p[p.length - 4] : p[0] - p[2], dz = end ? p[p.length - 1] - p[p.length - 3] : p[1] - p[3], jx = e1 ? pj[nj - 2] - pj[nj - 4] : pj[0] - pj[2], jz = e1 ? pj[nj - 1] - pj[nj - 3] : pj[1] - pj[3];
        const cont = (e0 || e1) && this.len[oj] > 1 && dx * jx + dz * jz < -0.8 * hyp(dx, dz) * hyp(jx, jz), low = cont ? 0 : crownAt(this.roads[oj][2] / 2);
        const sj = q.s, target = this.profileAt(oj, sj, terrainAt) - low, cur = end ? P[n - 1] : P[0];
        if (this.prov[oj] !== undefined) { this.prov[ri] = this.prov[oj]; this.hadProv = true; } // pinned to a guess: build again with it
        const U = this.unk[oj]; if (!(target === target) || (U && U[Math.min(U.length - 1, Math.round(pidx(U.length, this.len[oj], sj)))])) continue; // its ground there isn't here yet
        // the street's run inside the other road (to the far side of its walk) takes that road's height outright, and so
        // does the first point past it (the other road's height carried on along its way: the switch from one surface to
        // the other falls between the two, so they meet level); only then does it taper back to its own. Pinned at the
        // end alone, a side street climbing off a main road met it 0.4 m high at the curb line.
        let dh = target - cur, k0 = 0;
        const sp = this.spans && this.spans[ri], room = !sp ? Infinity : end ? this.len[ri] - sp[sp.length - 1][1] : sp[0][0]; // (metres to its own deck: the lift has that, no pin reaches onto it)
        { const o = [0, 0, 0, 0], o2 = [0, 0, 0, 0], qq = {}, Lj = this.len[oj]; let ls = sj, lx = ex, lz = ez;
          for (let k = 0; k < n && k * st <= 60; k++) {
            const i = end ? n - 1 - k : k, ti = Math.min(i * st, this.len[ri]); if ((end ? this.len[ri] - ti : ti) > room) break; pointAlong(p, ti, o);
            const q2 = this.query(o[0], o[1], qq), inside = !!q2 && q2.road === oj;
            let s2 = inside ? q2.s : (pointAlong(this.roads[oj][3], ls, o2), ls + (o[0] - lx) * o2[2] + (o[1] - lz) * o2[3]);
            s2 = Math.max(0, Math.min(Lj, s2));
            const h = this.profileAt(oj, s2, terrainAt) - low; if (!(h === h)) break;
            dh = h - P[i]; P[i] = h; k0 = k + 1; ls = s2; lx = o[0]; lz = o[1];
            if (!inside) break;
          } }
        if (!cont && !(this._gives.get(ri) || [])[end]) pins.push({ s: end ? this.len[ri] : 0, js: [oj], r: k0 * st + JOIN + this.roads[ri][2] + 4 }); // (they share no point: a cul-de-sac's bulb, a drive that stops at the asphalt)
        // and the grade: the taper starts at the held stretch's slope (dh + g d), not its own, so there is no break in
        // grade where the hold ends (one was a hump or dip that threw cars on every hillside junction)
        let g = 0;
        if (k0 >= 2 && k0 < n && pinL >= 16) { const ia = end ? n - k0 : k0 - 1, ib = end ? n - k0 + 1 : k0 - 2, ic = end ? n - 1 - k0 : k0;
          g = Math.max(-0.3, Math.min(0.3, (P[ia] - P[ib]) / st - (P[ic] - (P[ia] - dh)) / st)); }
        if (Math.abs(dh) < 0.01 && Math.abs(g) < 0.005) continue;
        const pl = Math.min(pinL, Math.max(PSTEP, room - k0 * st)); // (eased out before its deck starts)
        for (let k = k0; k < n; k++) { const i = end ? n - 1 - k : k, dist = (k - k0 + (k0 ? 1 : 0)) * st; if (dist > pl) break; const t = dist / pl, w = 1 - t * t * (3 - 2 * t); P[i] += (dh + g * dist) * w; } // (none held: the end itself takes the whole correction)
      }
      if (this.len[ri] > 40 && n > 3 && hyp(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 1.5) { // a street that comes back to its own start: one height there, and level through it
        const m = (P[0] + P[n - 1]) / 2, a = m - P[0], b = m - P[n - 1], L = Math.min(60, this.len[ri] * 0.45); for (let i = 0; i < n; i++) { const s = i * st, e = Math.max(0, this.len[ri] - s); if (s < L) P[i] += a * (1 - ease(s / L)); if (e < L) P[i] += b * (1 - ease(e / L)); } }
      this.pins[ri] = pins.length ? pins : null;
    }
    const x = Math.min(P.length - 1.001, pidx(P.length, this.len[ri], s)), i = Math.floor(x);
    return P[i] + (P[i + 1] - P[i]) * (x - i);
  }
  // the centre line's terrain profile, smoothed (PSIGMA), with no junction pins and no twin: { P, miss, U, none }.
  // The map splits a street into pieces at every junction and change (Springbrook Drive in 25 m bits): smoothed one by
  // one, each piece's profile bent away from its neighbour's at their shared end, metres apart on a hill. So the
  // smoothing reads on past each end into the same street's next pieces (_ext), and two pieces agree where they meet.
  _smooth(ri, terrainAt) {
    const p = this.roads[ri][3], n = profN(this.len[ri]), st = stepOf(this.len[ri]), SG = this.roads[ri].lot ? LOT_SG : SIGMA[this.roads[ri][1]] ?? PSIGMA, R = Math.ceil(SG * 2 / PSTEP);
    const pre = this._ext(ri, 0, R * PSTEP).reverse(), post = this._ext(ri, 1, R * PSTEP), m = pre.length + n + post.length, raw = new Float32Array(m);
    const ter = (x, z) => { const h = terrainAt(x, z); return h === null || h === undefined ? NaN : h; };
    let miss = 0, emiss = 0, k = 0, cum = 0, segL = hyp(p[2] - p[0], p[3] - p[1]);
    for (let i = 0; i < pre.length; i++) { const h = ter(pre[i][0], pre[i][1]); raw[i] = h; if (h !== h) emiss++; } // (h itself: a Float32Array slot never equals most numbers put in it)
    for (let i = 0; i < n; i++) {
      const t = Math.min(i * st, this.len[ri]);
      while (t > cum + segL && k < p.length - 4) { cum += segL; k += 2; segL = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]); }
      const f = segL ? (t - cum) / segL : 0;
      const h = ter(p[k] + (p[k + 2] - p[k]) * f, p[k + 1] + (p[k + 3] - p[k + 1]) * f); raw[pre.length + i] = h; if (h !== h) miss++;
    }
    for (let i = 0; i < post.length; i++) { const h = ter(post[i][0], post[i][1]); raw[pre.length + n + i] = h; if (h !== h) emiss++; }
    if (miss === n) return { P: new Float32Array(n).fill(NaN), miss, U: undefined, none: true };
    let U;
    if (miss) { U = new Uint8Array(n); for (let i = 0; i < n; i++) U[i] = raw[pre.length + i] === raw[pre.length + i] ? 0 : 1; }
    if (miss || emiss) { // some of it isn't here yet: carry the nearest known height across the gap (both ways)
      let last = NaN; for (let i = 0; i < m; i++) if (raw[i] === raw[i]) last = raw[i]; else raw[i] = last;
      last = NaN; for (let i = m - 1; i >= 0; i--) if (raw[i] === raw[i]) last = raw[i]; else raw[i] = last;
    }
    const P = new Float32Array(n);
    const b = pre.length, L = this.len[ri], pos = q => q < b ? (q - b) * PSTEP : q < b + n ? (q - b) * st : L + (q - b - n + 1) * PSTEP; // (where a sample is along the road: its neighbours' go on every PSTEP; each counts for the length it stands for)
    for (let i = 0; i < n; i++) { let a = 0, w = 0; const x = i * st, lim = SG * 2 + 0.01; for (const d of [-1, 1]) for (let q = b + i + (d > 0 ? 1 : 0); ; q += d) { const dx = pos(q) - x; if (Math.abs(dx) > lim) break; const g = Math.exp(-0.5 * (dx / SG) ** 2) * (pos(q + 1) - pos(q - 1)); a += raw[Math.min(m - 1, Math.max(0, q))] * g; w += g; } P[i] = a / w; }
    const T = raw.slice(pre.length, pre.length + n); this._cap(P, T, SG, T, st);
    return { P, miss: miss + emiss, U, none: false, T, SG };
  }
  // a long even grade, held within CAP of the land T under it: smoothed over 36 m, Scripps Poway Parkway rode 8 m over a
  // canyon with nothing under it (no bridge, no fill drawn). The excess is taken back under a Gaussian as wide as the
  // smoothing SG round each place it's over (the envelope of them all), so the grade bends gently into it, no hump
  _cap(P, T, SG, T2 = T, st = PSTEP) { // (T2: the land it may not sink under by more than CAP, when that's another line)
    const n = P.length, W = Math.ceil(SG * 3 / st); let E = null;
    for (let i = 0; i < n; i++) { const dv = P[i] - T[i], du = P[i] - T2[i], c = dv > CAP ? CAP - dv : du < -CAP ? -CAP - du : 0; if (!c) continue;
      if (!E) E = [new Float32Array(n), new Float32Array(n)]; // (down, up)
      for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) { const g = c * Math.exp(-0.5 * ((j - i) * st / SG) ** 2); if (g < E[0][j]) E[0][j] = g; if (g > E[1][j]) E[1][j] = g; } }
    if (E) for (let i = 0; i < n; i++) P[i] += E[0][i] + E[1][i];
  }
  // where road ri's end (0: its start, 1: its finish) carries on as the same street (same name and kind, the way on
  // nearest straight ahead): (next road * 2 + which of its ends touches), or -1
  _next(ri, end) {
    if (!this._ends || this._endsN !== this.roads.length) {
      const m = this._ends = new Map(); this._endsN = this.roads.length;
      this.roads.forEach((r, i) => { if (!r || !(r[0] >= -1) || !r[3] || r[3].length < 4) return; const p = r[3];
        for (const e of [0, 1]) { const k = Math.round((e ? p[p.length - 2] : p[0]) * 2) + ',' + Math.round((e ? p[p.length - 1] : p[1]) * 2); let l = m.get(k); if (!l) m.set(k, l = []); l.push(i * 2 + e); } });
    }
    const r = this.roads[ri]; if (!r || !(r[0] >= -1) || !r[3] || r[3].length < 4) return -1; // (-1: unnamed, which carries on too)
    const p = r[3], n = p.length, ex = end ? p[n - 2] : p[0], ez = end ? p[n - 1] : p[1];
    const ox = end ? p[n - 2] - p[n - 4] : p[0] - p[2], oz = end ? p[n - 1] - p[n - 3] : p[1] - p[3], ol = hyp(ox, oz) || 1; // out of ri
    let best = -1, bd = r[0] >= 0 ? 0.5 : 0.8; // (no sharper than 60 degrees; unnamed pieces, 37: nearly straight on)
    for (const c of this._ends.get(Math.round(ex * 2) + ',' + Math.round(ez * 2)) || []) {
      const j = c >> 1, e = c & 1, q = this.roads[j]; if (j === ri || !q || q[0] !== r[0] || q[1] !== r[1] || !(this.len[j] > 0)) continue;
      const qp = q[3], qm = qp.length, ix = e ? qp[qm - 4] - qp[qm - 2] : qp[2] - qp[0], iz = e ? qp[qm - 3] - qp[qm - 1] : qp[3] - qp[1]; // into j
      const d = (ox * ix + oz * iz) / (ol * (hyp(ix, iz) || 1)); if (d > bd) { bd = d; best = c; }
    }
    return best;
  }
  // the centre line carried on past ri's end into the same street's next pieces: points every PSTEP, need metres of them
  _ext(ri, end, need) {
    const out = [], seen = new Set([ri]), o = [0, 0, 0, 0]; let cur = ri, e = end, carry = 0;
    while (out.length * PSTEP < need) {
      const c = this._next(cur, e); if (c < 0) break; const j = c >> 1, je = c & 1; if (seen.has(j)) break; seen.add(j);
      const q = this.roads[j][3], L = this.len[j]; let last = -1;
      for (let t = PSTEP - carry; t <= L && out.length * PSTEP < need; t += PSTEP) { pointAlong(q, je ? L - t : t, o); out.push([o[0], o[1]]); last = t; }
      carry = last < 0 ? carry + L : L - last; cur = j; e = 1 - je; // (carry: how far the last point is behind this end)
    }
    return out;
  }
  // ---------------------------------------------------------------- bridges
  // whether road ri's end (0 start, 1 finish) is a bridge's end: its own span reaches it, or a road meeting it there
  // has its span reaching that point
  _givenEnd(ri, end, x, z) { // the widest road with its height given that road ri's end is on
    if (!this._ends || this._endsN !== this.roads.length) this._next(ri, end); let b = -1; const see = j => { if (j !== ri && this.given[j] && this.roads[j] && (b < 0 || this.roads[j][2] > this.roads[b][2])) b = j; };
    for (const c of this._ends.get(Math.round(x * 2) + ',' + Math.round(z * 2)) || []) see(c >> 1); const E = (this._gives.get(ri) || [])[end]; if (E) E.js.forEach(see);
    if (b < 0) return null; const q = this._near(b, x, z, { road: b }); q.road = b; return q.d < 3 ? q : null;
  }
  // how much of its crown road ri has at s: a bridge's deck is flat across, so on the FLATTEN metres up to one the crown goes (else the outer lanes met the deck 20 cm low)
  _crowned(ri, s) {
    let F = (this._flats || (this._flats = [])); if (F.n !== this.roads.length) { F = this._flats = []; F.n = this.roads.length; } let f = F[ri];
    if (f === undefined) { f = null; const L = this.len[ri], put = (a, b) => (f || (f = [])).push(a, b); for (const v of this.spans[ri] || []) put(v[0], v[1]);
      for (const e of [0, 1]) { if (this._deckEnd(ri, e)) { put(e ? L : 0, e ? L : 0); continue; } let d = 0, c = this._cont(ri, e), seen = 0; while (c >= 0 && d < FLATTEN && seen++ < 6) { const j = c >> 1, k = c & 1, sj = this.spans[j]; if (sj) { d += k ? this.len[j] - sj[sj.length - 1][1] : sj[0][0]; put(e ? L + d : -d, e ? L + d : -d); break; } d += this.len[j]; if (this._deckEnd(j, 1 - k)) { put(e ? L + d : -d, e ? L + d : -d); break; } c = this._cont(j, 1 - k); } }
      F[ri] = f; }
    if (!f) return 1; let d = FLATTEN; for (let k = 0; k < f.length; k += 2) d = Math.min(d, Math.max(0, f[k] - s, s - f[k + 1])); return d >= FLATTEN ? 1 : ease(d / FLATTEN);
  }
  // the decks road ri lies on while it is paved: its own, and one it runs on into at either end (for its last two metres the ground's raster is that deck's already, and no street has a height there); null: none
  decks(ri) { const C = this._decks || (this._decks = new Map()); let l = C.get(ri); if (l !== undefined) return l; l = []; if (this.spans && this.dcells) { if (this.spans[ri]) l.push(ri);
    for (const e of [0, 1]) { const c = this._cont(ri, e), j = c >> 1, sj = c < 0 ? null : this.spans[j]; if (sj && (c & 1 ? sj[sj.length - 1][1] >= this.len[j] - 1 : sj[0][0] <= 1)) l.push(j); } } C.set(ri, l = l.length ? l : null); return l; }
  _deckEnd(ri, end) {
    const L = this.len[ri], sp = this.spans[ri];
    if (sp && (end ? sp[sp.length - 1][1] >= L - 1 : sp[0][0] <= 1)) return true;
    if (!this._ends || this._endsN !== this.roads.length) this._next(ri, end); // (builds the ends map)
    const p = this.roads[ri][3], n = p.length, k = Math.round((end ? p[n - 2] : p[0]) * 2) + ',' + Math.round((end ? p[n - 1] : p[1]) * 2);
    for (const c of this._ends.get(k) || []) { const j = c >> 1, e = c & 1, sj = this.spans[j]; if (j === ri || !sj) continue;
      if (e ? sj[sj.length - 1][1] >= this.len[j] - 1 : sj[0][0] <= 1) return true; }
    return false;
  }
  // where road ri's end carries on: the same street (_next), else the road meeting it there running most nearly
  // straight on (a ramp's bridge whose approach is tagged otherwise); (road * 2 + its end) or -1
  _cont(ri, end) {
    const c = this._next(ri, end); if (c >= 0) return c;
    const p = this.roads[ri][3], n = p.length, k = Math.round((end ? p[n - 2] : p[0]) * 2) + ',' + Math.round((end ? p[n - 1] : p[1]) * 2);
    const ox = end ? p[n - 2] - p[n - 4] : p[0] - p[2], oz = end ? p[n - 1] - p[n - 3] : p[1] - p[3], ol = hyp(ox, oz) || 1;
    let best = -1, bd = 0.8;
    for (const c2 of this._ends.get(k) || []) { const j = c2 >> 1, e = c2 & 1, q = this.roads[j]; if (j === ri || !q || !(this.len[j] > 0) || q[1] === 6 && this.roads[ri][1] !== 6) continue;
      const qp = q[3], qm = qp.length, ix = e ? qp[qm - 4] - qp[qm - 2] : qp[2] - qp[0], iz = e ? qp[qm - 3] - qp[qm - 1] : qp[3] - qp[1];
      const d = (ox * ix + oz * iz) / (ol * (hyp(ix, iz) || 1)); if (d > bd) { bd = d; best = c2; } }
    return best;
  }
  // How far each road is raised off its smoothed land, every PSTEP (Map road -> Float32Array), built once: each span
  // raised to clear what runs under it (CLEAR over that road's own grade) and held straight between its abutments
  // where the land sags; then ramps down from each end along the road and on into the same street's next pieces.
  _lifts(terrainAt) {
    if (this.LIFT) return this.LIFT;
    const LIFT = this.LIFT = new Map(), nat = new Map(), o = [0, 0, 0, 0], qq = {};
    const natOf = j => { let P = nat.get(j); if (!P) { const S0 = this._smooth(j, terrainAt); P = Float32Array.from(S0.P); // (what profileAt adds the lift to: its own profile, its twin's correction, the cap)
      if (!S0.none) { const tw = this._twin(j, P, terrainAt, S0.T); if (tw) this._cap(P, tw.lo, S0.SG, tw.hi, stepOf(this.len[j])); } nat.set(j, P); } return P; };
    const at = (j, P, s) => { const x = Math.min(P.length - 1.001, pidx(P.length, this.len[j], s)), i = Math.floor(x); return P[i] + (P[i + 1] - P[i]) * (x - i); };
    const arr = j => { let A = LIFT.get(j); if (!A) LIFT.set(j, A = new Float32Array(profN(this.len[j]))); return A; };
    const put = (j, s, h) => { const A = arr(j), x0 = pidx(A.length, this.len[j], s), x = Math.abs(x0 - Math.round(x0)) < 0.01 ? Math.round(x0) : x0 /* (on a sample but for the rounding: that one's alone, or its neighbour got it too and the deck went up and down from one to the next) */, i0 = Math.min(A.length - 1, Math.floor(x)), i1 = Math.min(A.length - 1, Math.ceil(x)); if (h > A[i0]) A[i0] = h; if (h > A[i1]) A[i1] = h; }; // (both samples round it: what's read between them is no less)
    const ramp = (j, end, h0, skip, add = null) => { // (add: a Set; the falloff is added on, once a sample, instead of kept as the most) // down from h0, skip metres in from road j's end (0 its start), walking away from that end over R metres, on into the next pieces
      const R = Math.max(RAMP_MIN, h0 / RAMP_G); let d = 0, cur = j, e = end, first = true, seen = new Set();
      while (d < R && cur >= 0 && !seen.has(cur)) { seen.add(cur); const L = this.len[cur];
        const t0 = first ? skip : 0, nt = Math.max(1, Math.ceil((L - t0) / PSTEP)); // (evenly to the far end, both ends included: every sample gets its share)
        for (let k = 0; k <= nt; k++) { const t = t0 + (L - t0) * k / nt, dd = d + t - t0; if (dd > R) break; const f = dd / R, w = 1 - f * f * (3 - 2 * f), sx = e ? L - t : t;
          if (!add) { put(cur, sx, h0 * w); continue; } const A = arr(cur), ii = Math.min(A.length - 1, Math.round(pidx(A.length, L, sx))), key = cur * 4096 + ii; if (!add.has(key)) { add.add(key); A[ii] += h0 * w; } }
        d += L - (first ? skip : 0); first = false; const c = this._cont(cur, 1 - e); if (c < 0) break; cur = c >> 1; e = c & 1; } // (out past the far end, into the next piece from the end it touches)
    };
    let nb = 0, raised = 0; const todo = []; this.liftWhy = new Map(); // (why: what each was raised over, for the checker and the REPL)
    for (let ri = 0; ri < this.roads.length; ri++) for (const v of this.spans[ri] || []) todo.push([ri, v]); // spans, the lower layers first (what runs over a deck clears its final height)
    todo.sort((a, b) => a[1][2] - b[1][2]);
    // what passes under a span: every other road whose centre line crosses this one's inside it (not at a shared point,
    // which is a junction), at its own height there: its natural profile, or a deck of a lower layer at its final height
    // (the lower layers are done first); a deck of the same layer or above crosses over this one, or OSM has them wrong
    const layerAt = (j, s) => { let l = -1; for (const v of this.spans[j] || []) if (s >= v[0] - 0.5 && s <= v[1] + 0.5) l = Math.max(l, v[2]); return l; };
    const under = (ri, s0, s1, layer) => { const out = [];
      for (const [s, j, sj] of this._crossings(ri, s0 - 1, s1 + 1)) { const lj = layerAt(j, sj); if (lj >= layer) continue;
        const LJ = lj >= 0 ? LIFT.get(j) : null, h = at(j, natOf(j), sj) + (LJ ? at(j, LJ, sj) : 0); out.push([s, h + (this.roads[j][1] === 6 ? CLEAR_PATH : CLEAR), j]); }
      return out; };
    for (const [ri, [s0, s1, layer]] of todo) { const r = this.roads[ri], N = natOf(ri), p = r[3];
      { nb++;
        const hA = at(ri, N, s0), hB = at(ri, N, s1); let E = 0, why = null;
        for (const [s, top, j] of under(ri, s0, s1, layer)) { // (top: the height this deck's road must stand at there)
          const base = Math.max(hA + (hB - hA) * (s - s0) / Math.max(1, s1 - s0), at(ri, N, s));
          if (top - base > E) { E = top - base; why = [this.spans[j] ? 'deck' : 'road', j, +s.toFixed(0)]; } }
        if (E > 0) this.liftWhy.set(ri, [+E.toFixed(1), ...why]);
        if (E > 0) raised++;
        const ns = Math.max(1, Math.ceil((s1 - s0) / PSTEP)); // (evenly, both ends included: a deck not a whole number of samples long kept its last one at the land's height, a step at the joint)
        for (let k = 0; k <= ns; k++) { const s = s0 + (s1 - s0) * k / ns, base = Math.max(hA + (hB - hA) * (s - s0) / Math.max(1, s1 - s0), at(ri, N, s)); put(ri, s, base + E - at(ri, N, s)); }
        const LA = Math.max(0, E), LB = Math.max(0, E); // (at the abutments the base is the land itself)
        if (LA > 0.05) { if (s0 > PSTEP) ramp(ri, 1, LA, this.len[ri] - s0); else { const c = this._cont(ri, 0); if (c >= 0) ramp(c >> 1, c & 1, LA, 0); } }
        if (LB > 0.05) { if (s1 < this.len[ri] - PSTEP) ramp(ri, 0, LB, s1); else { const c = this._cont(ri, 1); if (c >= 0) ramp(c >> 1, c & 1, LB, 0); } }
      } }
    // where one deck piece runs on into the next (the map split the bridge), each was raised on its own: level the joint,
    // the lower one brought up to the higher and eased back along it
    let joints = 0;
    const endOn = (j, e) => { const sj = this.spans[j]; return !!sj && (e ? sj[sj.length - 1][1] >= this.len[j] - 1 : sj[0][0] <= 1); };
    const hAt = (j, s) => at(j, natOf(j), s) + (LIFT.get(j) ? at(j, LIFT.get(j), s) : 0);
    const bump = (j, e, dh) => ramp(j, e, dh, 0, new Set()); // (on along it and the pieces past it, as a ramp)
    if (!this._ends || this._endsN !== this.roads.length) this._next(0, 0); // (builds the ends map)
    const meets = (i, e) => { const p = this.roads[i][3], n = p.length, k = Math.round((e ? p[n - 2] : p[0]) * 2) + ',' + Math.round((e ? p[n - 1] : p[1]) * 2), out = new Set(this._ends.get(k) || []), c = this._cont(i, e); if (c >= 0) out.add(c); out.delete(i * 2 + e); return out; };
    const endS = (j, e) => e ? this.len[j] : 0;
    for (let i = 0; i < this.roads.length; i++) for (const e of [0, 1]) { if (!endOn(i, e)) continue; for (const c of meets(i, e)) { const j = c >> 1, ej = c & 1; if (j <= i || !endOn(j, ej)) continue;
      const d = hAt(i, endS(i, e)) - hAt(j, endS(j, ej)); if (!(Math.abs(d) > 0.02)) continue; joints++;
      if (d > 0) bump(j, ej, d); else bump(i, e, -d); } }
    // and where a deck ends on the ground, every road meeting it there (the street carrying on, a side street at the
    // junction) is brought to the deck's height, up or down, eased back along its way: profileAt doesn't pin them there
    // (the land under a deck end is the road beneath it), and each piece's own smoothing and twin left them apart
    let met = 0; const shifted = new Set();
    for (let i = 0; i < this.roads.length; i++) for (const e of [0, 1]) { if (!endOn(i, e)) continue; const hd = hAt(i, endS(i, e)); for (const c of meets(i, e)) { const j = c >> 1, ej = c & 1; if (endOn(j, ej) || shifted.has(c)) continue;
      shifted.add(c); const d = hd - hAt(j, endS(j, ej)); if (!(Math.abs(d) > 0.02) || Math.abs(d) > 4) continue; met++; bump(j, ej, d); } } // (more than 4 m apart: not the same level, OSM's tagging; left as it was)
    // and two that run side by side on a bridge or its ramps with their lanes over one another, nearly level (a ramp leaving, a carriageway in two pieces): one height there, the lower brought up, eased out both ways
    // Solved together, not one after the other (raising each to its neighbour's height pushed the next one up again, and the decks crept a metre higher): every spot where two such roads lie over one another, and every joint, says
    // "the same height"; no deck comes down below what it has to clear; and what a road changes by, it changes by over 150 m, bending as little as it can
    let level = 0, off = 0; const LIFT0 = new Map([...LIFT].map(([j, A]) => [j, A.slice()])); if (!this.given) { const TIE = new Map(), { C, grid, seg } = this._xgrid(), g = {}, tie = (a, sa, b, sb) => { let T = TIE.get(a); if (!T) TIE.set(a, T = []); T.push([sa, b, sb]); };
      for (const i of this.roads.keys()) { if (!this.roads[i] || this.roads[i][1] > 5 || !(this.len[i] > 1) || !(LIFT.has(i) || (this.spans[i] && this.spans[i][0][2] >= 0))) continue; const L = this.len[i], n = Math.max(1, Math.ceil(L / PSTEP)), p = this.roads[i][3];
        for (let k = 0; k <= n; k++) { const s = L * k / n; pointAlong(p, s, o); const near = new Set(), gx = Math.floor(o[0] / C), gz = Math.floor(o[1] / C); for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) for (const id of grid.get(a * 65536 + b) || []) near.add(seg[id * 7]); near.delete(i);
          for (const j of near) { if (!this.roads[j] || this.roads[j][1] > 5 || !(this.len[j] > 1)) continue; this._near(j, o[0], o[1], g); const both = this.inSpan(i, s, 1) && this.inSpan(j, g.s, 1), along = Math.abs(g.tx * o[2] + g.tz * o[3]) > 0.8; if (g.d > this.hw(i, s) + this.hw(j, g.s) + (along ? 0.6 : -0.3) || g.s < 0.05 || g.s > this.len[j] - 0.05 || !(along || both)) continue;
            const up = hAt(i, s) - hAt(j, g.s); if (!(Math.abs(up) < (along ? 3 : 1.6))) continue; const free = r => this.roads[r][1] === 0 && !this.inSpan(r, r === i ? s : g.s, 1) && !(LIFT0.has(r) && at(r, LIFT0.get(r), r === i ? s : g.s) > 0.3); if (Math.abs(up) > 0.6 && (free(i) || free(j))) continue; // (a ramp coming down onto its freeway: the freeway stays)
            tie(i, s, j, g.s); tie(j, g.s, i, s); } } }
      const all = new Set(TIE.keys()); for (let ring = 0; ring < 2; ring++) for (const j of [...all]) for (const e of [0, 1]) for (const c of meets(j, e)) if (this.roads[c >> 1] && this.roads[c >> 1][1] <= 5 && this.len[c >> 1] > 1) all.add(c >> 1);
      for (const j of all) for (const e of [0, 1]) for (const c of meets(j, e)) if (all.has(c >> 1) && Math.abs(hAt(j, endS(j, e)) - hAt(c >> 1, endS(c >> 1, c & 1))) < 4) tie(j, endS(j, e), c >> 1, endS(c >> 1, c & 1));
      const X = new Map(); for (const j of all) { const n = profN(this.len[j]), st = this.len[j] / Math.max(1, n - 1), H = new Float64Array(n), S = new Uint8Array(n); for (let k = 0; k < n; k++) { H[k] = hAt(j, k * st); const w = this.spanAt(j, k * st, 1); if (w && w[2] >= 0) S[k] = 1; } X.set(j, { n, st, H, S, c: new Float64Array(n), low: new Uint8Array(n), lam: (1 / (2 * Math.sin(Math.PI * Math.min(st, 40) / 150))) ** 4 }); }
      const now = (x, L, s) => { const u = Math.min(x.n - 1.001, Math.max(0, pidx(x.n, L, s))), i = Math.floor(u), f = u - i; return (x.H[i] + x.c[i]) * (1 - f) + (x.H[i + 1] + x.c[i + 1]) * f; };
      for (let it = 0; it < 40; it++) { off = 0; for (const [j, x] of X) { const W = new Float64Array(x.n).fill(1), D = new Float64Array(x.n), T = TIE.get(j) || []; if (x.n < 2) continue;
        for (const [s, b, sb] of T) { const y = X.get(b); if (!y || y.n < 2) continue; const u = Math.min(x.n - 1, Math.max(0, pidx(x.n, this.len[j], s))), k = Math.round(u), t = now(y, this.len[b], sb) - now(x, this.len[j], s) + x.c[k]; if (it) off = Math.max(off, Math.abs(t - x.c[k])); D[k] += 6000 * t; W[k] += 6000; }
        for (let k = 0; k < x.n; k++) { if (x.S[k] && x.c[k] < -0.02) x.low[k] = 1; else if (x.low[k] && W[k] > 2 && D[k] > 0) x.low[k] = 0; /* (let go as soon as its neighbour asks it up) */ if (x.low[k]) W[k] += 20000; D[k] /= W[k]; } x.c = x.n < 3 ? D : even(D, W, x.lam); } if (it > 3 && off < 0.012) break; }
      for (const [j, x] of X) { let any = false; for (let k = 0; k < x.n; k++) if (Math.abs(x.c[k]) > 0.004) any = true; if (!any) continue; level++; const A = arr(j); for (let k = 0; k < x.n; k++) A[k] += x.c[k]; } }
    this.liftStats = { bridges: nb, raised, roads: LIFT.size, joints, met, level, off: +off.toFixed(3) };
    return LIFT;
  }
  // A divided road is two ways, one per direction, each smoothed on its own: where they ran side by side their surfaces
  // sat at different heights (up to a metre on a slope), a ledge across the asphalt where one carriageway's ground
  // gave way to the other's, and cars climbing it. Each carriageway takes the mean of its own profile and its twin's
  // (the same-named way running alongside, the other direction): both come out the same, so they meet level.
  _twin(ri, P, terrainAt, T) { // T: its land; answers null, or { lo, hi } the lower and higher of the two carriageways' land
    const r = this.roads[ri]; if (!r || !(r[0] >= 0) || r[1] > 5 || this.len[ri] < 20) return;
    if (!this.byName) { this.byName = new Map(); this.roads.forEach((q, i) => { if (q && q[0] >= 0 && q[1] <= 5) (this.byName.get(q[0]) || this.byName.set(q[0], []).get(q[0])).push(i); }); }
    const sib = (this.byName.get(r[0]) || []).filter(j => j !== ri && this.len[j] >= 20); if (!sib.length) return;
    const rawOf = this._rawC || (this._rawC = new Map()), raw = j => { let c = rawOf.get(j); if (!c || (c.e !== undefined && c.e !== this.epoch())) rawOf.set(j, c = (o => ({ P: o.P, T: o.T, e: o.miss && this.epoch ? this.epoch() : undefined, none: o.none }))(this._smooth(j, terrainAt))); return c; };
    const p = r[3], n = P.length, st = stepOf(this.len[ri]), c = { x: 0, z: 0, t: 0 }, w = r[2], C = new Float32Array(n), lo = T ? Float32Array.from(T) : null, hi = T ? Float32Array.from(T) : null;
    const boxes = sib.map(j => { const q = this.roads[j][3]; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, q[k]); x1 = Math.max(x1, q[k]); z0 = Math.min(z0, q[k + 1]); z1 = Math.max(z1, q[k + 1]); } return [x0, z0, x1, z1]; });
    let k = 0, cum = 0, segL = hyp(p[2] - p[0], p[3] - p[1]), any = false;
    for (let i = 0; i < n; i++) {
      const t = Math.min(i * st, this.len[ri]);
      while (t > cum + segL && k < p.length - 4) { cum += segL; k += 2; segL = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]); }
      const f = segL ? (t - cum) / segL : 0, x = p[k] + (p[k + 2] - p[k]) * f, z = p[k + 1] + (p[k + 3] - p[k + 1]) * f, tx = (p[k + 2] - p[k]) / (segL || 1), tz = (p[k + 3] - p[k + 1]) / (segL || 1);
      let best = null;
      for (let b = 0; b < sib.length; b++) {
        const j = sib[b], wj = this.roads[j][2], reach = (w + wj) / 2 + 16, bb = boxes[b];
        if (x < bb[0] - reach || x > bb[2] + reach || z < bb[1] - reach || z > bb[3] + reach) continue;
        const q = this.roads[j][3]; let bd = reach, bs = 0, btx = 0, btz = 0, bx = 0, bz = 0, qc = 0;
        for (let m = 0; m < q.length - 2; m += 2) { const L = hyp(q[m + 2] - q[m], q[m + 3] - q[m + 1]); segClosest(x, z, q[m], q[m + 1], q[m + 2], q[m + 3], c);
          const d = hyp(c.x - x, c.z - z); if (d < bd) { bd = d; bs = qc + c.t * L; bx = c.x; bz = c.z; btx = (q[m + 2] - q[m]) / (L || 1); btz = (q[m + 3] - q[m + 1]) / (L || 1); } qc += L; }
        if (bd >= reach || Math.abs(tx * btx + tz * btz) < 0.8) continue; // running the same line (either direction)...
        if (bd > 2 && Math.abs((bx - x) * tx + (bz - z) * tz) > 0.5 * bd) continue; // ...alongside, not on ahead (the street carrying on)
        if (!best || bd < best.d) best = { j, d: bd, s: bs, reach };
      }
      if (!best) continue;
      const R0 = raw(best.j); if (R0.none) continue;
      const xs = Math.min(R0.P.length - 1.001, pidx(R0.P.length, this.len[best.j], best.s)), xi = Math.floor(xs), hj = R0.P[xi] + (R0.P[xi + 1] - R0.P[xi]) * (xs - xi);
      if (!(hj === hj)) continue;
      const wgt = Math.min(1, (best.reach - best.d) / 6); // fading out where the two part
      C[i] = (hj - P[i]) * 0.5 * wgt; any = true;
      if (lo && R0.T) { const tj = R0.T[xi] + (R0.T[xi + 1] - R0.T[xi]) * (xs - xi); if (tj === tj) { lo[i] = T[i] + Math.min(0, tj - T[i]) * wgt; hi[i] = T[i] + Math.max(0, tj - T[i]) * wgt; } }
      if (R0.e !== undefined) { this.prov[ri] = R0.e; this.hadProv = true; }
    }
    // the correction smoothed along the road like the profile itself: where a sibling ends, or the two part, it
    // fades over tens of metres (added as found, it threw a hump where it switched on and off)
    if (any) { const R = Math.ceil(PSIGMA * 2 / st), S = new Float32Array(n);
      for (let i = 0; i < n; i++) { let a = 0, ws = 0; for (let j = Math.max(-R, -i); j <= R && i + j < n; j++) { const g = Math.exp(-0.5 * (j * st / PSIGMA) ** 2); a += C[i + j] * g; ws += g; } S[i] = a / ws; }
      for (let i = 0; i < n; i++) P[i] += S[i]; }
    return any && lo ? { lo, hi } : null;
  }
  // how far to push the terrain mesh down under the built surface so nothing pokes through it
  // (only under the asphalt and walk: the bench beyond is the visible ground, so the mesh matches heightAt there)
  carveAt(x, z, depth = 0.35) {
    if (this._ready && this._off(x, z, this.swMax + 14.2)) return 0; const q = this.query(x, z); if (!q) return 0;
    const edge = this.hw(q.road, q.s) + this.sw[q.road];
    if (q.d <= edge) return depth;
    if (this.shelf && this.hasApron(q.road)) { const R = this.apronRings(q.road), n = R.length, e = this.apronEdge(q.road, q.s), a = e + R[n - 2] + 0.4, b = e + R[n - 1] - 0.4; return q.d <= a ? depth : Math.max(0, depth * (1 - (q.d - a) / (b - a))); } // (outside Poway the mesh lies low under the whole graded strip, which carries the bank's true shape)
    return Math.max(0, depth * (1 - (q.d - edge) / 1.5));
  }
}
