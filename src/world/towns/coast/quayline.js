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
// Harbor Drive's walk: [z, x of its back edge, how high that lies over the sea], as the game lays it (tools/world/coastlevels.mjs --line says both). The street is up to half a metre higher than the quay: our ground goes up to it over the last metres (EASE: from where)
const STREET = [[26100, -12915.1, 4.6], [26158, -12915, 4.62], [26180, -12914.4, 4.7], [26205, -12913.7, 4.9], [26230, -12913.7, 4.98], [26300, -12913.85, 5], [26420, -12914.2, 5], [26468, -12914.25, 5], [26472, -12916, 4.85], [26510, -12916.5, 4.85], [26540, -12916.1, 4.85], [26547, -12916, 4.85], [26551, -12914, 4.9], [26580, -12913.6, 4.88], [26620, -12913, 4.82], [26660, -12912.2, 4.98], [26676, -12911.2, 4.95], [26723.9, -12911.2, 4.9], [26724, -12911.5, 4.4], [26753, -12911.5, 4.4], [26753.1, -12902.05, 4.95], [26812, -12901.9, 4.85], [26885, -12902.1, 4.72], [26970, -12902.4, 4.8], [26990, -12902.6, 4.7], [27007, -12902.4, 4.7], [27009, -12901.1, 4.7], [27028, -12901.1, 4.7], [27095, -12901.3, 4.62], [27182, -12901.2, 4.6]];
const onStreet = (z, k) => { let i = 0; while (i + 2 < STREET.length && z > STREET[i + 1][0]) i++; const a = STREET[i], b = STREET[i + 1], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * t; };
export const walkAt = z => onStreet(z, 1), EASE = z => z < 26724 ? -12916.6 : z < 26753 ? -12911.5 : -12906;
export const easeAt = (x, z) => { const a = EASE(z), b = walkAt(z), t = topAt(z); return x <= a || z > 27182 ? t : t + (onStreet(z, 2) - t) * Math.min(1, (x - a) / Math.max(0.05, b - a)); };
// what we pave behind the wall: [x0, x1, z0, z1, what]
// (rooms on the squares with a floor of their own: no paving under it)
export const ROOMS = [[-12915.2, -12907, 26926.2, 26938.1], [-12916, -12906.8, 27059.6, 27070]];
export const FLOORS = [
  [-12927, -12919.6, 26111, 26155, 'walk'], [-12927, -12922.9, 26155, 26212, 'walk'], [-12933, -12926, 26212, 26740.4, 'walk'], [-12933, -12913, 26740.4, 26753, 'walk'],
  [-12933, -12928.8, 26753, 26877.2, 'walk'],
  [-12933, -12906, 26877.2, 26984, 'square'], [-12933, -12906, 27022, 27102, 'square'],
  [-12932, -12921.5, 27182, 27222, 'brick'], [-12942, -12921.5, 27222, 27349, 'brick'],
];
// level ground between those floors and the street, a hand below: the car park along Harbor Drive (the way out of it is the map's, laid over it), a dry garden where it is too narrow to park, and the piers' forecourts, where the map's streets end and DRIVES go on
export const LOTS = [
  [-12922.9, -12916.6, 26155, 26212, 'garden'], [-12926, -12916.6, 26212, 26724, 'stalls'], [-12926, -12911.5, 26724, 26740.4, 'asphalt'],
  [-12913, -12903, 26740.4, 26753, 'corner'], [-12928.8, -12906, 26753, 26877.2, 'slabs'], [-12933, -12906, 26984, 27022, 'slabs'], [-12932, -12906, 27102, 27182, 'slabs'],
];
// the driveways over the forecourts: [z of the middle, half its width, x where it ends, 1 in, -1 out, 0 both]
export const DRIVES = [[26818.9, 3.8, -12933, 1], [26862.7, 3.8, -12933, -1], [27002.4, 5.5, -12933, 0], [27109.2, 3.8, -12932, 1], [27174.8, 3.8, -12932, -1]];
const inB = (b, x, z, m = 0) => x > b[0] - m && x < b[1] + m && z > b[2] - m && z < b[3] + m;
export const pierAt = (x, z, m = 0) => { if (x > -12900 || x < -13260 || z < 26530 || z > 27200) return null; for (const p of PIERS) if (inB(p.b, x, z, m)) return p; return null; };
export const floorAt = (x, z, m = 0) => { if (x > -12880 || x < -12960 || z < Z0 - 20 || z > Z1 + 20) return null; for (const f of FLOORS) if (inB(f, x, z, m)) return f; return null; };
export const lotAt = (x, z, m = 0) => { if (x > -12880 || x < -12960 || z < Z0 || z > Z1) return null; for (const f of LOTS) if (inB(f, x, z, m)) return f; return null; };
// is this mapped street one of the short ways over that ground out to the piers? Its height comes from the land as we level it, not from the map's list, which has it going down the old bank
export const onForecourt = p => { const n = p.length / 2; let k = 0; for (let i = 0; i < 5; i++) { const t = i / 4 * (n - 1), a = Math.min(n - 2, Math.floor(t)), u = t - a, x = p[a * 2] + (p[a * 2 + 2] - p[a * 2]) * u, z = p[a * 2 + 1] + (p[a * 2 + 3] - p[a * 2 + 1]) * u; if (lotAt(x, z, 0.5) || floorAt(x, z)) k++; } return k > 1; };
// how far inland the level ground goes, and over how many metres it eases into the street or the park behind; the ends run on for OVER metres and then ease into the bank
const back = z => z < 27182 ? [walkAt(z), 4] : [-12921, 22], OVER = 10, BED = -9;
const near = (x, z) => x > -13260 && x < -12880 && z > Z0 - 30 && z < Z1 + 30, ends = z => (1 - sm(OVER, OVER + 14, Z0 - z)) * (1 - sm(OVER, OVER + 14, z - Z1));
export function quayLand(x, z, y) {
  if (!near(x, z)) return y; const p = pierAt(x, z, 1.2); if (p && x < faceAt(z) + 0.5) return p.y - 0.05;
  if (x < faceAt(z) - 1.2) return y; const [b, o] = back(z), t = easeAt(Math.min(x, b), z) - 0.05, w = (1 - sm(b, b + o, x)) * ends(z); return y + (t - y) * w; }
// how high a post d metres behind the wall may stand if the next one, c further out, lies on the bed: the line between them has to be under water where it passes the wall
const press = (d, c) => d >= c ? 1e9 : (-0.6 - BED * d / c) / (1 - d / c);
export function quayPost(x, z, half = 4) {
  if (!near(x, z)) return null; const c = 2 * half, f = faceAt(z), p = pierAt(x, z), side = p ? Math.min(z - p.b[2], p.b[3] - z) : 0;
  if (x < f) return !p ? (z > Z0 - 4 && z < Z1 - 40 && x > -13245 ? BED : null) : x < f - c ? BED : Math.min(p.y - 0.4, press(side, c)); // (under a pier the ground runs on one cell past the wall and only then drops: no hole before its deck begins)
  if (z < Z0 || z > Z1) return floorAt(x, z) ? topAt(z) - 0.35 : null; const q = floorAt(x, z), on = pierAt(f - 1, z), e = on ? Math.min(z - on.b[2], on.b[3] - z) : 0, h = on && e > half ? 1e9 : press(x - f, c), y = Math.min(h, q || lotAt(x, z) ? topAt(z) - 0.35 : 1e9); return y < 1e8 ? y : null; }
export const quayStand = (x, z) => { if (!near(x, z)) return null; const p = pierAt(x, z); if (p && x < faceAt(z)) return p.y; const f = faceAt(z); if (x < f || z < Z0 - OVER || z > Z1 + OVER) return null; if (floorAt(x, z)) return topAt(z); if (lotAt(x, z)) return topAt(z) - 0.02; if (z > 26155 && z < 27182 && x > EASE(z) - 0.1) return x < walkAt(z) ? easeAt(x, z) : null; return z > Z0 && z < Z1 && x < back(z)[0] && x - f < 17 ? topAt(z) - 0.05 : null; };
export const quayBed = (x, z, y) => { if (x < -13420 || x > -12915 || z < Z0 - 60 || z > Z1 - 30) return y; if (x > faceAt(z) + 12) return y; const w = sm(Z0 - 60, Z0 - 5, z) * (1 - sm(Z1 - 75, Z1 - 30, z)) * (1 - sm(13300, 13420, -x)); return y + (Math.min(y, BED) - y) * w; };
// paths the map draws over the water in front of the wall: the stages the ships lie at have their own planks (harbor.js)
export const quayWater = (x, z) => z > Z0 && z < 27270 && x > -13240 && x < faceAt(z) - 0.2, WATERBOX = [-13240, Z0, -12927, 27270];
export const quaySkip = (cx, cz) => cx < -12935 && cx > -13140 && cz > 26400 && cz < 26536 || cx < -12934 && cx > -12976 && cz > 26551 && cz < 26634 || cx < -12904 && cx > -12926 && (cz > 26923 && cz < 26948 || cz > 27056 && cz < 27081) || cx < -12935 && cx > -13215 && cz > 26755 && cz < 27020; // (and the restaurants on their pier: portside.js; the two flat roofs at the foot of Broadway: pavilion.js; the sheds on the two big piers: cruise.js)
// for laid.js: the outlines, so mapped paths end here, plants keep away and the drawn ground passes below
const poly = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]];
// is this behind Harbor Drive's walk, on the car park or the beds before it? (what citythings.js stood along the street when it had no walk there is left out)
export const offWalk = (x, z) => z > 26155 && z < 26753 && x > -12934 && x < walkAt(z) + 0.15;
export const QUAYLAID = [...FLOORS.map(f => ({ poly: poly(f) })), ...PIERS.map(p => ({ poly: poly(p.b) })), ...LOTS.map(f => ({ poly: poly(f), road: f[4] !== 'slabs' })), ...[[26155, 26724], [26753, 27182]].map(([a, b]) => { const zs = [a, ...STREET.map(s => s[0]).filter(z => z > a && z < b), b], m = (a + b) / 2; return { poly: [[EASE(m), a], ...zs.map(z => [walkAt(z), z]), [EASE(m), b]], road: true }; })];
