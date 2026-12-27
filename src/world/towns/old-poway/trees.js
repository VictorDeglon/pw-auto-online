// The trees of the old town the rest of the map doesn't have, grown by the same builder as all the others (src/nature/proctrees.js), so the game bakes, plants and sways them like any tree.
// What stands where is the city's own choice: its Landscape and Irrigation Design Manual, table 5-1, names the street trees of each road (Midland: camphor, sweet gum, Chinese pistache, evergreen
// oaks; Poway Road: sweet gum, crape myrtle, London plane, fern pine, coast live oak); the park's own are its heritage list's (a grove of sycamores, one big pine) and its photographs'.
//   sweetgum    liquidambar: a cone of star leaves on one straight trunk; yellow, orange and wine-red together from November
//   pistache    Chinese pistache: a low trunk, an umbrella of feathered leaves; the one tree here that goes truly scarlet
//   camphor     a heavy dome of small, shining, yellow-green leaves on black forking limbs; never bare
//   fernpine    a soft, tight, dark green column of narrow leaves
//   cottonwood  Fremont cottonwood, behind the barn and down the creek: tall, loose, the brightest green there is; gold in December
//   schinus     the park's old California peppers: thin leaflets on strings that hang to head height, light coming through them
// Each: { n: shapes, sheet, bark, atlas: its sprigs, make: its build }, as in CROWNS there. Read when the game grows its trees, so the month decides their colour.
import { __crowns } from '../../../nature/proctrees.js';
import { clock } from '../../../clock.js';
const month = () => globalThis.OPMONTH || (clock.date ? clock.month : new Date().getMonth() + 1);
// a season's leaves: tone { b, s, h }, how many are dry, how many new ones are bronze or red (young), how much of the crown is still on it (cover)
const turn = (base, by) => { const m = month(), q = by.find(e => e[0].includes(m)); return q ? { ...base, ...q[1], tone: { ...base.tone, ...(q[1].tone || {}) } } : { cover: 1, ...base }; };

const T = {
  sweetgum: { n: 2, sheet: 'leaf_sycamore', bark: 'grey', trans: 0.35, sway: 0.013,
    leaves: () => turn({ len: 0.55, leaf: 0.092, n: 13, ang: 0.8, sides: 2, stemLen: 0.78, tone: { b: 1.5, s: 1.15, h: -14 }, dry: 0.02 }, [[[11, 12], { tone: { b: 1.75, s: 1.9, h: -62 }, dry: 0.16, young: 1, n: 11, cover: 0.8 }], [[1], { tone: { b: 1.5, s: 1.7, h: -74 }, dry: 0.5, young: 1, n: 9, cover: 0.34 }], [[2], { dry: 0.8, n: 5, cover: 0.1 }], [[3, 4], { tone: { b: 1.75, s: 1.3, h: -8 }, cover: 0.85 }], [[10], { tone: { b: 1.55, s: 1.3, h: -28 }, dry: 0.06, young: 0.7 }]]),
    make: (r, i) => ({ stems: { n: 1, lean: 0.03 },
      lv: [{ len: [9.6, 11.5][i], r0: 0.2, segs: 7, sides: 9, wig: 0.05, taper: 0.14, kids: 22, s0: 0.2, s1: 0.985, spread: 1.0, outK: 0.25, upK: 0.22, rr: 0.42, flare: 1.35, short: 0.5, lead: false },
        { len: 3.2, segs: 4, sides: 5, wig: 0.22, up: 0.09, grav: 0.07, taper: 0.4, kids: 7, s0: 0.18, s1: 1, spread: 0.72, outK: 0.2, ratio: 0.42, rr: 0.5, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.28, up: 0.04, grav: 0.1, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.1 }],
      env: { c: [0, [4.6, 5.4][i], 0], rx: [2.7, 2.5][i] * (0.92 + r() * 0.16), ru: [5.6, 6.6][i], rl: [3.0, 3.6][i], lump: 0.26 },
      spray: { len: 0.55, ang: 0.75, droop: 0.1, face: 0.62, cover: 1.25 }, flute: 0.12, scars: 3, gaps: 0.14, bend: 0.45, core: 0.5 }) },
  pistache: { n: 1, sheet: 'leaf_willow', bark: 'grey', trans: 0.35, sway: 0.013,
    leaves: () => turn({ len: 0.62, kind: 'pinnate', leaf: 0.23, n: 9, ang: 0.75, sides: 1, stemLen: 0.7, pairs: 7, leaflet: 0.066, la: 0.95, narrow: 1.5, tone: { b: 1.05, s: 1.3, h: -14 }, dry: 0.02 }, [[[11, 12], { tone: { b: 1.35, s: 3.4, h: -88 }, dry: 0.12, cover: 0.75 }], [[1, 2], { dry: 0.9, n: 3, cover: 0.05 }], [[3, 4], { tone: { b: 1.4, s: 1.6, h: -18 }, cover: 0.8 }], [[10], { tone: { b: 1.2, s: 1.8, h: -40 }, dry: 0.06 }]]),
    make: r => ({ stems: { n: 1, lean: 0.09 },
      lv: [{ len: 2.1, r0: 0.2, segs: 3, sides: 9, wig: 0.2, taper: 0.75, kids: 5, s0: 0.75, s1: 1, spread: 0.72, outK: 0.45, upK: 0.2, rr: 0.66, flare: 1.3 },
        { len: 3.9, segs: 4, sides: 7, wig: 0.34, up: 0.07, grav: 0.05, taper: 0.4, kids: 7, s0: 0.25, s1: 0.96, spread: 0.72, outK: 0.25, upK: 0.12, ratio: 0.5, rr: 0.52 },
        { segs: 3, sides: 4, wig: 0.32, up: 0.03, grav: 0.08, taper: 0.42, kids: 5, s0: 0.25, s1: 1, spread: 0.78, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.2 }],
      env: { c: [0, 4.5, 0], rx: 3.9 * (0.94 + r() * 0.12), ru: 2.7, rl: 1.9, lump: 0.32 },
      spray: { len: 0.62, ang: 0.75, droop: 0.2, face: 0.7, cover: 1.25 }, flute: 0.12, scars: 4, snags: 1, gaps: 0.16 }) },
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
    leaves: () => turn({ len: 0.8, kind: 'pinnate', leaf: 0.27, n: 9, ang: 0.42, sides: 1, stemLen: 0.86, stem: 'rgb(128,126,74)', stemW: 3, pairs: 15, leaflet: 0.05, la: 0.92, narrow: 0.95, tone: { b: 1.42, s: 1.55, h: -20 }, dry: 0.02, berries: { cells: [6, 7], col: [188, 84, 84] } }, [[[6, 7, 8], { berries: { cells: [7], col: [196, 170, 110] } }]]),
    make: (r, i) => ({ stems: { n: 1, lean: [0.14, 0.24][i] },
      lv: [{ len: [2.3, 1.8][i], r0: 0.42, segs: 4, sides: 11, wig: 0.38, taper: 0.72, kids: 5, s0: 0.55, s1: 1, spread: 0.8, outK: 0.45, upK: 0.2, rr: 0.66, flare: 1.4 },
        { len: 5.4, segs: 5, sides: 7, wig: 0.36, up: 0.13, grav: 0.16, taper: 0.4, kids: 7, s0: 0.2, s1: 0.96, spread: 0.72, outK: 0.3, upK: 0.12, ratio: 0.5, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.02, grav: 0.32, taper: 0.45, kids: 8, s0: 0.12, s1: 1, spread: 0.7, ratio: 0.6, rr: 0.5 },
        { len: 2.3, segs: 4, sides: 3, wig: 0.16, grav: 1.05, taper: 0.5, minLen: 0.5, clip: false, spray: true, spray0: 0.05 }],
      env: { c: [0, 5.9, 0], rx: 5.0, ru: 2.7, rl: 3.4, lump: 0.4 },
      spray: { len: 0.8, ang: 0.3, droop: 1.5, face: 0.05, cover: 1.15, gapMin: 0.2 }, flute: 0.42, scars: 7, snags: 2, gaps: 0.26, limber: 1.6, floor: 1.5, bend: 0.35 }) },
};
export const NEW = Object.keys(T);
for (const k of NEW) if (!__crowns.CROWNS[k]) { const { leaves, make, ...o } = T[k]; __crowns.CROWNS[k] = { ...o, get atlas() { return leaves(); }, make: (r, i) => { const P = make(r, i); P.spray.cover *= leaves().cover ?? 1; return P; } }; }
