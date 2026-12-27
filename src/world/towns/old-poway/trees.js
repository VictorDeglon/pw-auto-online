// The trees of the old town the rest of the map doesn't have, grown by the same builder as all the others (src/nature/proctrees.js), so the game bakes, plants and sways them like any tree.
// What stands where is the city's own choice: its Landscape and Irrigation Design Manual, table 5-1, names the street trees of each road (Midland: camphor, sweet gum, Chinese pistache, evergreen
// oaks; Poway Road: sweet gum, crape myrtle, London plane, fern pine, coast live oak); the park's own are its heritage list's (a grove of sycamores, one big pine) and its photographs'.
//   sweetgum    liquidambar: a cone of star leaves on one straight trunk; yellow, orange and wine-red together from November
//   pistache    Chinese pistache: a low trunk, an umbrella of feathered leaves; the one tree here that goes truly scarlet
//   camphor     a heavy dome of small, shining, yellow-green leaves on black forking limbs; never bare
//   fernpine    a soft, tight, dark green column of narrow leaves
//   cottonwood  Fremont cottonwood, behind the barn and down the creek: tall, loose, the brightest green there is; gold in December
//   schinus     the park's old California peppers: thin leaflets on strings that hang to head height, light coming through them
//   oldpepper   the oldest of them, planted when the town was: a trunk like a knot, a crown wider than it is tall, strings three metres long, pink with peppercorns from October to February
//   grove       the park's sycamores: one lies half over and forks upright again, one stands and forks at head height; flaking brown at the foot, pale grey above; thin gold in November
//   plane       London plane, the upright street kind
//   parkpine    the big pine over the station: a bare trunk, long limbs, round tufts with sky between them
// Each: { n: shapes, sheet, bark, atlas: its sprigs, make: its build }, as in CROWNS there. Read when the game grows its trees, so the month decides their colour.
import { __crowns } from '../../../nature/proctrees.js';
import { clock } from '../../../clock.js';
const month = () => globalThis.OPMONTH || (clock.date ? clock.month : new Date().getMonth() + 1);
// a season's leaves: tone { b, s, h }, how many are dry, how many new ones are bronze or red (young), how much of the crown is still on it (cover)
const turn = (base, by) => { const m = month(), q = by.find(e => e[0].includes(m)); return q ? { ...base, ...q[1], tone: { ...base.tone, ...(q[1].tone || {}) } } : { cover: 1, ...base }; };

// one crown, many colours: a tree doesn't turn all at once, the top and the sunny side go first. The leaves' own colour times a colour picked by how high and how far out they hang, and by the clump they are in.
const noise = (x, y, z) => { const f = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), w = q => q * q * (3 - 2 * q), a = w(x - i), b = w(y - j), c = w(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(f(i, j, k), f(i + 1, j, k), a), L(f(i, j + 1, k), f(i + 1, j + 1, k), a), b), L(L(f(i, j, k + 1), f(i + 1, j, k + 1), a), L(f(i, j + 1, k + 1), f(i + 1, j + 1, k + 1), a), b), c); };
const paint = (cols, { from = 0, high = 0.5, clump = 1.1, mix = 0.9 } = {}) => B => { const { p, c } = B.g[1]; let lo = 1e9, hi = -1e9, R = 0.1; for (let i = 0; i < p.length; i += 3) { lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); R = Math.max(R, Math.hypot(p[i], p[i + 2])); }
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], t = Math.max(0, Math.min(0.9999, from + high * ((y - lo) / (hi - lo) * 0.65 + Math.hypot(x, z) / R * 0.35) + mix * (noise(x / clump, y / clump, z / clump) - 0.5) + 0.25 * (noise(x * 3, y * 3, z * 3) - 0.5))) * (cols.length - 1), k = Math.floor(t), f = t - k; for (let e = 0; e < 3; e++) c[i + e] *= cols[k][e] + (cols[k + 1][e] - cols[k][e]) * f; } };
// a sycamore's bark: brown and scaling at the foot, pale where it has peeled above
const bark = (B, low, up, h = 4.5) => { const { p, c } = B.g[0]; for (let i = 0; i < p.length; i += 3) { const t = Math.max(0, Math.min(1, (p[i + 1] - 0.6) / h + 0.55 * (noise(p[i] * 2.6, p[i + 1] * 1.1, p[i + 2] * 2.6) - 0.5))); for (let e = 0; e < 3; e++) c[i + e] *= low[e] + (up[e] - low[e]) * t; } };
const fall = (...m) => m.includes(month());

// peppercorns: no two in a bunch alike, deep red in its shade, pink, pale where the light takes them, a few still green. (The drawing asks its colour once for each: map)
const CORNS = [[232, 104, 134], [226, 92, 120], [236, 122, 146], [168, 48, 70], [138, 40, 58], [244, 170, 180], [150, 148, 84]], corns = () => { let n = 0; return Object.assign([226, 98, 128], { map: f => { const h = Math.sin(++n * 91.7) * 43758.5453, u = h - Math.floor(h); return CORNS[Math.floor(u * u * 0.35 * CORNS.length + u * 0.65 * CORNS.length) % CORNS.length].map(f); } }); };

const T = {
  sweetgum: { n: 2, sheet: 'leaf_sycamore', bark: 'grey', trans: 0.35, sway: 0.013,
    leaves: () => turn({ len: 0.55, leaf: 0.092, n: 13, ang: 0.8, sides: 2, stemLen: 0.78, tone: { b: 1.5, s: 1.15, h: -14 }, dry: 0.02 }, [[[11, 12], { tone: { b: 1.75, s: 1.9, h: -62 }, dry: 0.16, young: 1, n: 11, cover: 0.8 }], [[1], { tone: { b: 1.5, s: 1.7, h: -74 }, dry: 0.5, young: 1, n: 9, cover: 0.34 }], [[2], { dry: 0.8, n: 5, cover: 0.1 }], [[3, 4], { tone: { b: 1.75, s: 1.3, h: -8 }, cover: 0.85 }], [[10], { tone: { b: 1.55, s: 1.3, h: -28 }, dry: 0.06, young: 0.7 }]]),
    make: (r, i) => ({ stems: { n: 1, lean: 0.03 },
      lv: [{ len: [9.6, 11.5][i], r0: 0.2, segs: 7, sides: 9, wig: 0.05, taper: 0.14, kids: 22, s0: 0.2, s1: 0.985, spread: 1.0, outK: 0.25, upK: 0.22, rr: 0.42, flare: 1.35, short: 0.5, lead: false },
        { len: 3.2, segs: 4, sides: 5, wig: 0.22, up: 0.09, grav: 0.07, taper: 0.4, kids: 7, s0: 0.18, s1: 1, spread: 0.72, outK: 0.2, ratio: 0.42, rr: 0.5, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.28, up: 0.04, grav: 0.1, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.1 }],
      env: { c: [0, [4.6, 5.4][i], 0], rx: [2.7, 2.5][i] * (0.92 + r() * 0.16), ru: [5.6, 6.6][i], rl: [3.0, 3.6][i], lump: 0.26 },
      spray: { len: 0.55, ang: 0.75, droop: 0.1, face: 0.62, cover: 1.25 }, flute: 0.12, scars: 3, gaps: 0.14, bend: 0.45, core: 0.5, after: fall(10, 11, 12, 1) ? paint([[0.62, 0.86, 0.6], [0.98, 1.06, 0.7], [1.05, 0.82, 0.6], [0.95, 0.44, 0.42], [0.52, 0.17, 0.27]], { from: [0.12, -0.02][i], high: 0.62, clump: 1.0, mix: 1.0 }) : null }) },
  pistache: { n: 1, sheet: 'leaf_willow', bark: 'grey', trans: 0.35, sway: 0.013,
    leaves: () => turn({ len: 0.62, kind: 'pinnate', leaf: 0.23, n: 9, ang: 0.75, sides: 1, stemLen: 0.7, pairs: 7, leaflet: 0.066, la: 0.95, narrow: 1.5, tone: { b: 1.05, s: 1.3, h: -14 }, dry: 0.02 }, [[[11, 12], { tone: { b: 1.5, s: 2.5, h: -60 }, dry: 0.1, cover: 0.78 }], [[1, 2], { dry: 0.9, n: 3, cover: 0.05 }], [[3, 4], { tone: { b: 1.4, s: 1.6, h: -18 }, cover: 0.8 }], [[10], { tone: { b: 1.2, s: 1.8, h: -40 }, dry: 0.06 }]]),
    make: r => ({ stems: { n: 1, lean: 0.09 },
      lv: [{ len: 2.1, r0: 0.2, segs: 3, sides: 9, wig: 0.2, taper: 0.75, kids: 5, s0: 0.75, s1: 1, spread: 0.72, outK: 0.45, upK: 0.2, rr: 0.66, flare: 1.3 },
        { len: 3.9, segs: 4, sides: 7, wig: 0.34, up: 0.07, grav: 0.05, taper: 0.4, kids: 7, s0: 0.25, s1: 0.96, spread: 0.72, outK: 0.25, upK: 0.12, ratio: 0.5, rr: 0.52 },
        { segs: 3, sides: 4, wig: 0.32, up: 0.03, grav: 0.08, taper: 0.42, kids: 5, s0: 0.25, s1: 1, spread: 0.78, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.2 }],
      env: { c: [0, 4.5, 0], rx: 3.9 * (0.94 + r() * 0.12), ru: 2.7, rl: 1.9, lump: 0.32 },
      spray: { len: 0.62, ang: 0.75, droop: 0.2, face: 0.7, cover: 1.25 }, flute: 0.12, scars: 4, snags: 1, gaps: 0.16, after: fall(10, 11, 12) ? paint([[0.86, 0.95, 0.7], [1.0, 0.72, 0.5], [0.95, 0.4, 0.3], [0.74, 0.2, 0.2]], { from: 0.12, high: 0.7, mix: 0.8 }) : null }) },
  camphor: { n: 1, sheet: 'leafset022', bark: 'brown', trans: 0.28, sway: 0.009,
    leaves: () => turn({ len: 0.5, leaf: 0.082, n: 19, ang: 0.82, sides: 3, stemLen: 0.75, narrow: 0.95, tone: { b: 0.86, s: 0.78, h: -10 }, dry: 0.03, young: 0.1 }, [[[3, 4], { tone: { b: 1.08, s: 0.95, h: -14 }, young: 0.8, dry: 0.1 }]]),
    make: r => ({ stems: { n: 1, lean: 0.06 },
      lv: [{ len: 2.2, r0: 0.42, segs: 4, sides: 11, wig: 0.22, taper: 0.76, kids: 5, s0: 0.68, s1: 1, spread: 0.68, outK: 0.4, upK: 0.25, rr: 0.66, flare: 1.5 },
        { len: 5.8, segs: 5, sides: 8, wig: 0.36, up: 0.08, grav: 0.04, taper: 0.4, kids: 7, s0: 0.25, s1: 0.96, spread: 0.68, outK: 0.2, upK: 0.15, ratio: 0.48, rr: 0.52 },
        { segs: 3, sides: 5, wig: 0.32, up: 0.05, grav: 0.07, taper: 0.4, kids: 6, s0: 0.22, s1: 1, spread: 0.76, upK: 0.08, ratio: 0.46, rr: 0.55, spray: true, spray0: 0.7 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.3 }],
      env: { c: [0, 6.0, 0], rx: 5.0 * (0.94 + r() * 0.12), ru: 4.0, rl: 2.9, lump: 0.42 },
      spray: { len: 0.7, ang: 0.75, droop: 0.12, face: 0.62, cover: 1.55 }, flute: 0.26, scars: 5, snags: 2, gaps: 0.12, core: 1.1 }) },
  fernpine: { n: 1, sheet: 'leaf_willow', bark: 'grey', trans: 0.2, sway: 0.012,
    leaves: () => turn({ len: 0.42, leaf: 0.075, n: 34, ang: 0.7, sides: 4, stemLen: 0.8, narrow: 0.6, tone: { b: 0.82, s: 1.0, h: -10 }, dry: 0.01, young: 0.05 }, [[[3, 4, 5], { tone: { b: 1.05, s: 1.15, h: -14 } }]]),
    make: r => ({ stems: { n: 1, lean: 0.03 },
      lv: [{ len: 7.4, r0: 0.19, segs: 6, sides: 8, wig: 0.08, taper: 0.2, kids: 20, s0: 0.14, s1: 0.98, spread: 0.7, outK: 0.2, upK: 0.45, rr: 0.42, flare: 1.25, short: 0.4, lead: false },
        { len: 2.4, segs: 4, sides: 4, wig: 0.26, up: 0.14, grav: 0.05, taper: 0.4, kids: 8, s0: 0.15, s1: 1, spread: 0.6, upK: 0.15, ratio: 0.44, rr: 0.5, spray: true, spray0: 0.35 },
        { segs: 2, sides: 3, wig: 0.26, up: 0.03, grav: 0.14, taper: 0.5, minLen: 0.14, spray: true, spray0: 0.05 }],
      env: { c: [0, 4.4, 0], rx: 1.9 * (0.94 + r() * 0.12), ru: 4.0, rl: 3.3, lump: 0.22 },
      spray: { len: 0.45, ang: 0.6, droop: 0.22, face: 0.45, cover: 1.7 }, flute: 0.1, scars: 1, gaps: 0.05, core: 1.0, bend: 0.5 }) },
  cottonwood: { n: 2, sheet: 'leafset024', bark: 'grey', trans: 0.42, sway: 0.018,
    leaves: () => turn({ len: 0.55, leaf: 0.066, n: 15, ang: 0.85, sides: 2, stemLen: 0.74, narrow: 1.05, tone: { b: 1.18, s: 0.86, h: -12 }, dry: 0.02 }, [[[12, 1], { tone: { b: 1.45, s: 1.5, h: -46 }, dry: 0.12, cover: 0.7 }], [[2], { dry: 0.7, n: 6, cover: 0.12 }], [[3, 4], { tone: { b: 1.3, s: 1.05, h: -14 }, cover: 0.8 }], [[11], { tone: { b: 1.3, s: 1.15, h: -28 }, dry: 0.05, cover: 0.95 }]]),
    make: (r, i) => ({ stems: { n: 1, lean: [0.05, 0.1][i] },
      lv: [{ len: [12.5, 10.5][i], r0: 0.36, segs: 6, sides: 10, wig: 0.12, taper: 0.22, kids: 13, s0: 0.2, s1: 0.97, spread: 0.62, outK: 0.3, upK: 0.4, rr: 0.52, flare: 1.4, short: 0.35 },
        { len: 5.6, segs: 5, sides: 6, wig: 0.3, up: 0.12, grav: 0.04, taper: 0.38, kids: 7, s0: 0.22, s1: 0.98, spread: 0.6, outK: 0.15, upK: 0.2, ratio: 0.42, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.06, grav: 0.08, taper: 0.42, kids: 5, s0: 0.22, s1: 1, spread: 0.7, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.4 },
        { segs: 2, sides: 3, wig: 0.28, grav: 0.14, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.15 }],
      env: { c: [0, [8.4, 7.2][i], 0], rx: [3.9, 4.5][i] * (0.92 + r() * 0.16), ru: [7.0, 5.8][i], rl: [6.0, 5.0][i], lump: 0.42 },
      spray: { len: 0.62, ang: 0.72, droop: 0.2, face: 0.55, cover: 1.15 }, flute: 0.2, scars: 4, snags: 3, gaps: 0.2, limber: 1.4, core: 0.5 }) },
  schinus: { n: 2, sheet: 'leaf_willow', bark: 'grey', trans: 0.45, sway: 0.02,
    leaves: () => turn({ len: 0.8, kind: 'pinnate', leaf: 0.27, n: 9, ang: 0.42, sides: 1, stemLen: 0.74, stem: 'rgb(128,126,74)', stemW: 3, pairs: 13, leaflet: 0.05, la: 0.92, narrow: 0.75, tone: { b: 1.42, s: 1.55, h: -20 }, dry: 0.02, heads: { cells: [4, 6], len: 0.15, col: corns() }, berries: { cells: [5, 6, 7], col: corns() } }, [[[6, 7, 8], { heads: null, berries: { cells: [7], col: [196, 170, 110] } }]]),
    make: (r, i) => ({ stems: { n: 1, lean: [0.14, 0.24][i] },
      lv: [{ len: [2.3, 1.8][i], r0: 0.42, segs: 4, sides: 11, wig: 0.38, taper: 0.72, kids: 5, s0: 0.55, s1: 1, spread: 0.8, outK: 0.45, upK: 0.2, rr: 0.66, flare: 1.4 },
        { len: 5.4, segs: 5, sides: 7, wig: 0.36, up: 0.13, grav: 0.16, taper: 0.4, kids: 7, s0: 0.2, s1: 0.96, spread: 0.72, outK: 0.3, upK: 0.12, ratio: 0.5, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.02, grav: 0.32, taper: 0.45, kids: 8, s0: 0.12, s1: 1, spread: 0.7, ratio: 0.6, rr: 0.5 },
        { len: 2.3, segs: 4, sides: 3, wig: 0.16, grav: 1.05, taper: 0.5, minLen: 0.5, clip: false, spray: true, spray0: 0.05 }],
      env: { c: [0, 5.9, 0], rx: 5.0, ru: 2.7, rl: 3.4, lump: 0.4 },
      spray: { len: 0.8, ang: 0.3, droop: 1.5, face: 0.05, cover: 1.15, gapMin: 0.2 }, flute: 0.42, scars: 7, snags: 2, gaps: 0.26, limber: 1.6, floor: 1.5, bend: 0.35 }) },
  oldpepper: { n: 2, sheet: 'leaf_willow', bark: 'grey', trans: 0.45, sway: 0.022,
    // its peppercorns hang in loose cones from the ends of the strings (heads), a few higher up (berries)
    leaves: () => turn({ len: 0.8, kind: 'pinnate', leaf: 0.27, n: 10, ang: 0.42, sides: 1, stemLen: 0.7, stem: 'rgb(128,126,74)', stemW: 3, pairs: 13, leaflet: 0.05, la: 0.92, narrow: 0.72, tone: { b: 1.36, s: 1.5, h: -18 }, dry: 0.02, heads: { cells: [1, 3, 4, 6, 7], len: 0.17, col: corns() }, berries: { cells: [2, 3, 5, 6, 7], col: corns() } }, [[[6, 7, 8], { heads: { cells: [4, 7], len: 0.16, col: [206, 190, 128] }, berries: { cells: [7], col: [196, 170, 110] } }]]),
    make: (r, i) => ({ stems: { n: 1, lean: [0.2, 0.36][i] },
      lv: [{ len: [2.6, 2.2][i], r0: 0.62, segs: 5, sides: 12, wig: 0.42, taper: 0.74, kids: 6, s0: 0.5, s1: 1, spread: 0.92, outK: 0.55, upK: 0.12, rr: 0.66, flare: 1.55 },
        { len: 7.6, segs: 6, sides: 7, wig: 0.42, up: 0.12, grav: 0.13, taper: 0.22, kids: 9, s0: 0.2, s1: 0.98, spray: true, spray0: 0.6, spread: 0.78, outK: 0.36, upK: 0.1, ratio: 0.5, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.32, up: 0.02, grav: 0.3, taper: 0.45, kids: 8, s0: 0.12, s1: 1, spread: 0.74, ratio: 0.52, rr: 0.34, spray: true, spray0: 0.02 },
        { len: 2.9, segs: 4, sides: 3, wig: 0.16, grav: 1.1, taper: 0.5, minLen: 0.6, clip: false, spray: true, spray0: 0.04 }],
      env: { c: [0, [6.9, 6.5][i], 0], rx: [7.0, 7.6][i], ru: [3.4, 3.0][i], rl: 4.2, lump: 0.5 },
      spray: { len: 0.85, ang: 0.3, droop: 1.35, face: 0.12, cover: 1.2, gapMin: 0.2 }, flute: 0.5, scars: 10, snags: 3, gaps: 0.24, limber: 1.7, floor: 1.7, bend: 0.4,
      after: fall(10, 11, 12, 1, 2) ? paint([[0.86, 0.98, 0.84], [1, 1, 0.96], [1.06, 0.99, 0.9], [1.3, 0.88, 0.9]], { from: 0.1, high: 0.3, clump: 0.9, mix: 1.1 }) : null }) },
  grove: { n: 2, sheet: 'leaf_sycamore', bark: 'syc', trans: 0.42, sway: 0.014,
    leaves: () => turn({ len: 0.85, leaf: 0.17, n: 7, ang: 0.75, sides: 2, stemLen: 0.75, tone: { b: 1.35, s: 1.0, h: -14 }, dry: 0.04 }, [[[11, 12], { tone: { b: 1.75, s: 1.7, h: -48 }, dry: 0.3, n: 6, cover: 0.62 }], [[1], { tone: { b: 1.6, s: 1.4, h: -50 }, dry: 0.65, n: 5, cover: 0.3 }], [[2], { dry: 0.8, n: 4, cover: 0.12 }], [[3, 4], { tone: { b: 1.6, s: 1.2, h: -14 }, dry: 0, cover: 0.8 }], [[9, 10], { tone: { b: 1.5, s: 1.2, h: -24 }, dry: 0.14, cover: 0.92 }]]),
    make: (r, i) => ({ stems: { n: 1, lean: [0.98, 0.2][i] },
      lv: [{ len: [3.7, 2.7][i], r0: [0.36, 0.34][i], segs: 6, sides: 11, wig: [0.34, 0.22][i], up: [0.2, 0.02][i], taper: 0.74, kids: [3, 3][i], s0: [0.5, 0.62][i], s1: 1, spread: [0.6, 0.55][i], outK: [0.05, 0.35][i], upK: [0.95, 0.5][i], rr: 0.74, flare: 1.35 },
        { len: [8.8, 9.8][i], segs: 8, sides: 8, wig: 0.5, up: 0.2, grav: 0.03, taper: 0.34, kids: 11, s0: 0.2, s1: 0.97, spread: 0.7, outK: 0.25, upK: 0.18, ratio: 0.4, rr: 0.46 },
        { segs: 4, sides: 5, wig: 0.42, up: 0.06, grav: 0.1, taper: 0.4, kids: 6, s0: 0.25, s1: 1, spread: 0.8, ratio: 0.5, rr: 0.52, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.14, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.25 }],
      env: { c: [0, [8.6, 8.4][i], 0], rx: [6.6, 5.6][i] * (0.94 + r() * 0.12), ru: [5.0, 5.8][i], rl: [5.2, 5.0][i], lump: 0.5 },
      spray: { len: 0.85, ang: 0.75, droop: 0.22, face: 0.55, cover: 1.15 }, flute: 0.08, scars: 7, snags: 4, gaps: 0.2, core: 0.6,
      after: B => { bark(B, [0.56, 0.46, 0.36], [0.86, 0.83, 0.77], 6); if (fall(10, 11, 12, 1)) paint([[0.62, 0.86, 0.55], [0.95, 1.05, 0.62], [1.08, 0.95, 0.6], [1.0, 0.66, 0.42], [0.72, 0.42, 0.28]], { from: 0.1, high: 0.5, clump: 1.3, mix: 0.95 })(B); } }) },
  plane: { n: 1, sheet: 'leaf_sycamore', bark: 'syc', trans: 0.32, sway: 0.013,
    leaves: () => turn({ len: 0.7, leaf: 0.135, n: 9, ang: 0.75, sides: 2, stemLen: 0.75, tone: { b: 1.25, s: 0.95, h: -10 }, dry: 0.03 }, [[[11, 12], { tone: { b: 1.55, s: 1.35, h: -36 }, dry: 0.38, n: 8, cover: 0.8 }], [[1], { dry: 0.85, n: 5, cover: 0.25 }], [[2], { dry: 0.9, n: 3, cover: 0.05 }], [[3, 4], { tone: { b: 1.5, s: 1.15, h: -12 }, cover: 0.85 }]]),
    make: r => ({ stems: { n: 1, lean: 0.03 },
      lv: [{ len: 9.4, r0: 0.24, segs: 6, sides: 9, wig: 0.07, taper: 0.2, kids: 15, s0: 0.27, s1: 0.98, spread: 0.72, outK: 0.25, upK: 0.42, rr: 0.46, flare: 1.3, short: 0.45, lead: false },
        { len: 4.3, segs: 5, sides: 6, wig: 0.28, up: 0.12, grav: 0.05, taper: 0.4, kids: 7, s0: 0.2, s1: 1, spread: 0.68, outK: 0.2, upK: 0.12, ratio: 0.44, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.05, grav: 0.1, taper: 0.45, kids: 4, s0: 0.25, s1: 1, spread: 0.75, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.35 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.15 }],
      env: { c: [0, 6.9, 0], rx: 3.5 * (0.94 + r() * 0.12), ru: 4.6, rl: 3.9, lump: 0.3 },
      spray: { len: 0.7, ang: 0.75, droop: 0.15, face: 0.6, cover: 1.2 }, flute: 0.06, scars: 4, snags: 1, gaps: 0.14, core: 0.6,
      after: B => { bark(B, [0.66, 0.58, 0.46], [0.86, 0.84, 0.74], 3); if (fall(11, 12)) paint([[0.7, 0.92, 0.6], [1, 1, 0.7], [1.0, 0.78, 0.55], [0.72, 0.5, 0.36]], { from: 0.1, high: 0.5, mix: 0.9 })(B); } }) },
  parkpine: { n: 1, sheet: 'leaf_willow', bark: 'grey', trans: 0.14, sway: 0.01,
    leaves: () => ({ cover: 1, len: 1.0, leaf: 0.2, n: 74, ang: 0.75, sides: 5, stemLen: 0.7, narrow: 0.2, tone: { b: 1.22, s: 1.05, h: 6 }, dry: 0.05 }),
    make: r => ({ stems: { n: 1, lean: 0.05 },
      lv: [{ len: 24, r0: 0.55, segs: 9, sides: 11, wig: 0.1, taper: 0.16, kids: 15, s0: 0.3, s1: 0.97, spread: 1.32, outK: 0.75, upK: -0.05, rr: 0.42, flare: 1.35, short: 0.2, lead: false },
        { len: 9.6, segs: 6, sides: 6, wig: 0.42, up: 0.04, grav: 0.12, out: 0.12, taper: 0.34, kids: 9, s0: 0.38, s1: 1, spread: 0.95, outK: 0.45, upK: 0.25, ratio: 0.32, rr: 0.46 },
        { segs: 3, sides: 4, wig: 0.35, up: 0.2, grav: 0.02, taper: 0.45, kids: 6, s0: 0.3, s1: 1, spread: 1.05, upK: 0.3, ratio: 0.45, rr: 0.55, spray: true, spray0: 0.35 },
        { segs: 2, sides: 3, wig: 0.2, up: 0.2, grav: 0.02, taper: 0.5, minLen: 0.25, spray: true, spray0: 0.15 }],
      env: { c: [0, 16.5, 0], rx: 9.4 * (0.95 + r() * 0.1), ru: 9.4, rl: 10.5, lump: 0.6 },
      spray: { len: 1.15, ang: 1.0, droop: -0.1, face: 0.45, cover: 4 }, flute: 0.05, scars: 5, snags: 9, gaps: 0.12, core: 0.3, after: B => bark(B, [0.74, 0.6, 0.48], [0.92, 0.76, 0.62], 12) }) },
};
export const NEW = Object.keys(T);
for (const k of NEW) if (!__crowns.CROWNS[k]) { const { leaves, make, ...o } = T[k]; __crowns.CROWNS[k] = { ...o, get atlas() { return leaves(); }, make: (r, i) => { const P = make(r, i); P.spray.cover *= leaves().cover ?? 1; return P; } }; }
