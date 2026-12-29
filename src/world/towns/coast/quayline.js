// Downtown's bayfront in numbers: where the quay's wall stands, how high the ground lies behind it and where the three big piers go out. Nothing is drawn here (quay.js does that); the land, the feet, the sea's bed and the plants all ask this one file.
// The height data lets the land run down to the water over 20 m like a beach, with the street 4.7 m up and the walk half way down a bank of dirt. It is a quay: level to the edge, then a wall. The waterline is OpenStreetMap's (ODbL), which is dead straight here.
//   topAt(z)            the paving's height over the sea        WALLS, PIERS, FLOORS   (below)
//   quayLand(x, z, y)   the land: level from the wall to the street's edge (one of floors.js SHAPES)
//   quayPost(x, z, half) -> y or null   the drawn ground's posts, 2 half apart: far under our paving next to the wall, or the triangle that runs from a post on land to one in the bay sticks out through the wall as a wedge of dirt
//   quayStand(x, z)     -> y or null    what carries you          quayBed(x, z, y)   the bay's bed: deep right up to the wall
//   quayWater(x, z), WATERBOX   mapped paths that hang over the bay: not laid
//   quaySkip(cx, cz)    footprints not to be built: the map's houses out on the water there are the museum's ships
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TOP = [[26120, 4.5], [26700, 4.45], [26860, 4.38], [27105, 4.35], [27181, 4.3], [27340, 3.95]];
export const topAt = z => { let i = 0; while (i + 2 < TOP.length && z > TOP[i + 1][0]) i++; const [a, b] = [TOP[i], TOP[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
export const Z0 = 26120, Z1 = 27340;
// the wall, north to south: [x of its face, from z, to z]; the bay is to the west
export const WALLS = [[-12927, 26120, 26212], [-12933, 26212, 26753], [-12933, 26753, 27105], [-12932, 27105, 27222], [-12942, 27222, 27340]];
export const faceAt = z => { for (const w of WALLS) if (z >= w[1] && z < w[2]) return w[0]; return z < Z0 ? WALLS[0][0] : WALLS.at(-1)[0]; };
// the piers, decks on piles: [x0, x1, z0, z1], what lies on them
export const PIERS = [
  { id: 'oyster', b: [-12976, -12933, 26551, 26634], on: 'boards' },   // the restaurants over the water
  { id: 'bstreet', b: [-13234, -12933, 26753, 26875], on: 'concrete' }, // the cruise ships' terminal
  { id: 'broadway', b: [-13237, -12933, 26983, 27023], on: 'concrete' },
  { id: 'navy', b: [-13235, -12932, 27105, 27181], on: 'asphalt' },    // where the carrier lies
].map(p => ({ ...p, y: topAt(p.id === 'navy' ? 27120 : (p.b[2] + p.b[3]) / 2) }));
// what we pave behind the wall: [x0, x1, z0, z1, what]. The gaps are the driveways out to the piers and the lots, which the map lays itself
export const FLOORS = [
  [-12927, -12919.6, 26111, 26155, 'walk'], [-12927, -12922.9, 26155, 26212, 'walk'], [-12933, -12926, 26212, 26740.4, 'walk'], [-12933, -12913, 26740.4, 26753, 'walk'],
  [-12933, -12928.8, 26753, 26812, 'walk'], [-12933, -12928.9, 26826, 26856, 'walk'], [-12933, -12925.3, 26870, 26877.2, 'walk'],
  [-12933, -12902, 26877.2, 26984, 'square'], [-12933, -12902, 27022, 27102, 'square'],
  [-12932, -12921.5, 27182, 27222, 'brick'], [-12942, -12921.5, 27222, 27349, 'brick'],
];
// level ground between those floors and the street, a hand below the streets the map lays over it: the car park along Harbor Drive, the piers' forecourts, a dry garden where it is too narrow to park
export const LOTS = [
  [-12922.9, -12913, 26155, 26212, 'garden'], [-12926, -12912.6, 26212, 26724, 'stalls'], [-12926, -12910, 26724, 26740.4, 'asphalt'],
  [-12913, -12903, 26740.4, 26753, 'slabs'], [-12928.8, -12903, 26753, 26870, 'slabs'], [-12925.3, -12903, 26870, 26877.2, 'slabs'], [-12933, -12903, 26984, 27022, 'slabs'], [-12932, -12903, 27102, 27182, 'slabs'],
];
const inB = (b, x, z, m = 0) => x > b[0] - m && x < b[1] + m && z > b[2] - m && z < b[3] + m;
export const pierAt = (x, z, m = 0) => { if (x > -12900 || x < -13260 || z < 26530 || z > 27200) return null; for (const p of PIERS) if (inB(p.b, x, z, m)) return p; return null; };
export const floorAt = (x, z, m = 0) => { if (x > -12880 || x < -12960 || z < Z0 - 20 || z > Z1 + 20) return null; for (const f of FLOORS) if (inB(f, x, z, m)) return f; return null; };
export const lotAt = (x, z, m = 0) => { if (x > -12880 || x < -12960 || z < Z0 || z > Z1) return null; for (const f of LOTS) if (inB(f, x, z, m)) return f; return null; };
// is this mapped street one of the short ways over that ground out to the piers? Its height comes from the land as we level it, not from the map's list, which has it going down the old bank
export const onForecourt = p => { const n = p.length / 2; let k = 0; for (let i = 0; i < 5; i++) { const t = i / 4 * (n - 1), a = Math.min(n - 2, Math.floor(t)), u = t - a, x = p[a * 2] + (p[a * 2 + 2] - p[a * 2]) * u, z = p[a * 2 + 1] + (p[a * 2 + 3] - p[a * 2 + 1]) * u; if (lotAt(x, z, 0.5) || floorAt(x, z)) k++; } return k > 1; };
// how far inland the level ground goes, and over how many metres it eases into the street or the park behind; the ends run on for OVER metres and then ease into the bank
const back = z => z < 26740 ? [-12912.5, 4] : z < 27105 ? [-12902, 4] : z < 27182 ? [-12901, 4] : [-12921, 22], OVER = 10, BED = -9;
const near = (x, z) => x > -13260 && x < -12880 && z > Z0 - 30 && z < Z1 + 30, ends = z => (1 - sm(OVER, OVER + 14, Z0 - z)) * (1 - sm(OVER, OVER + 14, z - Z1));
export function quayLand(x, z, y) {
  if (!near(x, z)) return y; const p = pierAt(x, z, 1.2); if (p && x < faceAt(z) + 0.5) return p.y - 0.05;
  if (x < faceAt(z) - 1.2) return y; const [b, o] = back(z), t = topAt(z) - 0.05, w = (1 - sm(b, b + o, x)) * ends(z); return y + (t - y) * w; }
// how high a post d metres behind the wall may stand if the next one, c further out, lies on the bed: the line between them has to be under water where it passes the wall
const press = (d, c) => d >= c ? 1e9 : (-0.6 - BED * d / c) / (1 - d / c);
export function quayPost(x, z, half = 4) {
  if (!near(x, z)) return null; const c = 2 * half, f = faceAt(z), p = pierAt(x, z), side = p ? Math.min(z - p.b[2], p.b[3] - z) : 0;
  if (x < f) return !p ? (z > Z0 - 4 && z < Z1 - 40 && x > -13245 ? BED : null) : x < f - c ? BED : Math.min(p.y - 0.4, press(side, c)); // (under a pier the ground runs on one cell past the wall and only then drops: no hole before its deck begins)
  if (z < Z0 || z > Z1) return floorAt(x, z) ? topAt(z) - 0.35 : null; const q = floorAt(x, z), on = pierAt(f - 1, z), e = on ? Math.min(z - on.b[2], on.b[3] - z) : 0, h = on && e > half ? 1e9 : press(x - f, c), y = Math.min(h, q || lotAt(x, z) ? topAt(z) - 0.35 : 1e9); return y < 1e8 ? y : null; }
export const quayStand = (x, z) => { if (!near(x, z)) return null; const p = pierAt(x, z); if (p && x < faceAt(z)) return p.y; const f = faceAt(z); if (x < f || z < Z0 - OVER || z > Z1 + OVER) return null; if (floorAt(x, z)) return topAt(z); if (lotAt(x, z) && x < back(z)[0]) return topAt(z) - 0.02; return z > Z0 && z < Z1 && x < back(z)[0] && x - f < 17 ? topAt(z) - 0.05 : null; };
export const quayBed = (x, z, y) => { if (x < -13420 || x > -12915 || z < Z0 - 60 || z > Z1 - 30) return y; if (x > faceAt(z) + 12) return y; const w = sm(Z0 - 60, Z0 - 5, z) * (1 - sm(Z1 - 75, Z1 - 30, z)) * (1 - sm(13300, 13420, -x)); return y + (Math.min(y, BED) - y) * w; };
// paths the map draws over the water in front of the wall: the stages the ships lie at have their own planks (harbor.js)
export const quayWater = (x, z) => z > Z0 && z < 27270 && x > -13240 && x < faceAt(z) - 0.2, WATERBOX = [-13240, Z0, -12927, 27270];
export const quaySkip = (cx, cz) => cx < -12935 && cx > -13140 && cz > 26400 && cz < 26536;
// for laid.js: the outlines, so mapped paths end here, plants keep away and the drawn ground passes below
const poly = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]];
export const QUAYLAID = [...FLOORS.map(f => ({ poly: poly(f) })), ...PIERS.map(p => ({ poly: poly(p.b) })), ...LOTS.map(f => ({ poly: poly(f), road: true }))];
