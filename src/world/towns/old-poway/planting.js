// What grows in the old town and along Poway Road, and where. Three sources, in this order:
//   the photographs (docs/towns/old-poway.md names them): the trees that make their pictures, stood where the solved cameras see them (BY_PHOTO)
//   the aerial: every crown of the park with its width and its colour (data/towns/old-poway/parktrees.js), the single trees of the streets behind (trees.js there)
//   the city's own street tree list (Landscape and Irrigation Design Manual, table 5-1): which kinds stand on which road
// A tree is as tall as a tree of its kind is whose crown is that wide. plants(add): add(species, x, z, height).
import './trees.js';
import { CREEK } from './green.js';
import { LOOP } from './rail.js';
import { YARD, depth } from './yard.js';
import PARK from '../../../../data/towns/old-poway/parktrees.js';
import TREES, { VERGE } from '../../../../data/towns/old-poway/trees.js';
import { bedPlants } from './beds.js';
const pick = (r, list) => { let t = 0; for (const q of list) t += q[1]; r *= t; for (const [k, w] of list) if ((r -= w) <= 0) return k; return list[0][0]; };
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const lineD = (L, x, z, close) => { let m = 1e9; for (let i = 0; i < L.length - (close ? 0 : 1); i++) { const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; };
// height for a crown w wide: [height over width, shortest, tallest]
const FORM = { grove: [1.42, 9, 17], cottonwood: [1.75, 9, 19], schinus: [0.98, 6, 10.5], oak: [0.92, 5.5, 12], camphor: [1.12, 6, 12], sweetgum: [1.95, 6.5, 13.5], pistache: [1.02, 4.5, 9], plane: [1.5, 7, 14], fernpine: [2.1, 6, 11], eucalyptus: [2.1, 11, 24], arroyo: [0.9, 4, 7], crape: [1.2, 3.4, 6], pine: [2, 10, 22], olive: [0.95, 4, 8], jacaranda: [1.0, 6, 11], palm_queen: [2.4, 8, 12] };
const tall = (sp, r, h) => { const f = FORM[sp] || [1.2, 5, 12]; return Math.max(f[1], Math.min(f[2], 2 * r * f[0])) * (0.93 + h * 0.14); };

// the trees the photographs show, by eye and by the solved cameras: the big pine over the station (w02 sees it past the water tower; a crown 20 m wide lies on that line in the aerial), the
// grey gum at the station's street corner (w02, w11), the pepper that hangs over the barn's fence (w08, w10), the small orange pistache by the rail and the red one behind the tower (w02),
// the dense light-green wall left of the barn's tracks and the tall ones behind it (w10)
export const BY_PHOTO = [['parkpine', -136, -1127, 28], ['eucalyptus', -116.7, -1072.6, 15.5], ['schinus', -121.4, -1147.6, 9.2], ['pistache', -144.9, -1049.6, 4.4], ['pistache', -152.6, -1099.8, 5.6],
  ['schinus', -150.2, -1158.6, 8.4], ['cottonwood', -152.4, -1168.4, 13.5], ['oak', -155.8, -1174, 10.5], ['cottonwood', -145.6, -1191.6, 16], ['cottonwood', -139.8, -1199.6, 15], ['grove', -131.4, -1204.6, 14], ['schinus', -145.4, -1126.4, 8.6], ['schinus', -117.4, -1045.6, 9]];

// the park, crown by crown. In the aerial an oak is dark and blue-green; a sycamore and a gum are pale and greyish; a pepper, a cottonwood and a camphor are yellow-green
const ofPark = (x, z, r, R, G, B) => { const L = 0.3 * R + 0.59 * G + 0.11 * B, warm = (G - B) / L, grey = (G - R) / L, wet = lineD(CREEK, x, z), h = hash(x, z, 1);
  if (wet < 13) return pick(h, grey < 0.16 ? [['grove', 66], ['cottonwood', 20], ['arroyo', 14]] : [['grove', 40], ['cottonwood', 34], ['arroyo', r < 3.4 ? 40 : 8], ['oak', 14]]);
  if (r > 4.4) return pick(h, L < 58 ? [['oak', 74], ['grove', 16], ['schinus', 10]] : grey < 0.16 ? [['grove', 52], ['oak', 24], ['eucalyptus', 14], ['schinus', 10]] : [['oak', 42], ['schinus', 26], ['grove', 22], ['camphor', 10]]);
  return pick(h, L < 58 ? [['oak', 66], ['schinus', 16], ['camphor', 10], ['pistache', 8]] : warm > 0.36 ? [['schinus', 34], ['camphor', 24], ['oak', 22], ['pistache', 12], ['sweetgum', 8]] : [['oak', 34], ['grove', 30], ['schinus', 18], ['eucalyptus', 8], ['pistache', 10]]); };
// Poway Road, one kind to a stretch as a city plants, and each stretch its own
const ROAD = [['sweetgum', 26], ['crape', 20], ['plane', 22], ['fernpine', 16], ['oak', 16]];
export const inPark = (x, z) => x > -256 && x < -108 && z > -1240 && z < -1028;
// every tree with its crown's half width: rules.js plants them, worn.js wears the ground under them
export const STANDS = (() => { const out = []; const put = (sp, x, z, h, r) => out.push([sp, x, z, h, r]); for (const [sp, x, z, h] of BY_PHOTO) put(sp, x, z, h, h / (FORM[sp] || [2.9])[0] / 2);
  // before the station the photograph (w02) shows open ground; the shade on it falls from trees beside and behind whoever took it
  const open = (x, z) => x > -139 && x < -121.5 && z > -1062 && z < -1033;
  const free = (x, z, r) => out.every(q => Math.hypot(q[1] - x, q[2] - z) > Math.max(3.2, (q[4] + r) * 0.62));
  for (let i = 0; i < PARK.length; i += 6) { const [x, z, r] = [PARK[i] / 10, PARK[i + 1] / 10, PARK[i + 2] / 10]; if (open(x, z) || depth(YARD, x, z) > -r * 0.6 || !free(x, z, r)) continue; const sp = ofPark(x, z, r, PARK[i + 3], PARK[i + 4], PARK[i + 5]); put(sp, x, z, tall(sp, r, hash(x, z, 2)), r); }
  for (let i = 0; i < TREES.length; i += 3) { const [x, z, r] = [TREES[i] / 10, TREES[i + 1] / 10, TREES[i + 2] / 10]; if (inPark(x, z) || lineD(LOOP, x, z, true) < 2.4) continue; const h = hash(x, z);
    const sp = x > -112 && x < 60 && z < -820 ? (z < -1030 ? pick(h, [['oak', 70], ['camphor', 14], ['schinus', 16]]) : pick(h, [['camphor', 26], ['sweetgum', 26], ['pistache', 22], ['oak', 26]])) : x < -900 && x > -1500 ? pick(h, [['oak', 28], ['sweetgum', 16], ['eucalyptus', 16], ['schinus', 14], ['fernpine', 10], ['pine', 10], ['crape', 6]]) : pick(h, [['schinus', 20], ['oak', 20], ['eucalyptus', 16], ['camphor', 12], ['fernpine', 10], ['palm_queen', 10], ['olive', 7], ['jacaranda', 5]]);
    put(sp, x, z, tall(sp, r, hash(x, z, 2)), r); }
  return out; })();
export function plants(add) { bedPlants(add); for (const [sp, x, z, h] of STANDS) add(sp, x, z, h);
  for (let i = 0; i < VERGE.length; i += 2) { const x = VERGE[i] / 10, z = VERGE[i + 1] / 10, h = hash(x, z), sp = pick(hash(Math.floor(x / 210), 5), ROAD), [k, lo, hi] = FORM[sp]; add(sp, x, z, k && lo + (hi - lo) * (0.3 + h * 0.35)); for (let j = 0; j < 3; j++) add(['agave', 'sage', 'gazania', 'bottlebrush'][Math.floor(hash(x, z, j) * 4)], x + (hash(x, z, j + 5) - 0.5) * 3, z + (hash(x, z, j + 9) - 0.5) * 1.1, 0.4 + hash(x, z, j + 13) * 0.5); } }
