// What grows in the old town and along Poway Road, and where. Three sources, in this order:
//   the photographs (docs/towns/old-poway.md names them): the trees that make their pictures, stood where the solved cameras see them (BY_PHOTO)
//   the aerial: every crown of the park with its width and its colour (data/towns/old-poway/parktrees.js), the single trees of the streets behind (trees.js there)
//   the city's own street tree list (Landscape and Irrigation Design Manual, table 5-1): which kinds stand on which road
// A tree is as tall as a tree of its kind is whose crown is that wide. plants(add): add(species, x, z, height).
import './trees.js';
import { CREEK } from './green.js';
import { LOOP, line } from './rail.js';
import { YARD, depth } from './yard.js';
import PARK from '../../../../data/towns/old-poway/parktrees.js';
import TREES, { VERGE } from '../../../../data/towns/old-poway/trees.js';
import { bedPlants } from './beds.js';
import { commPlants } from './commcenter.js';
import { gardenPlants, inGarden } from './librarygarden.js';
import { ROADTREES } from './roadtrees.js';
import { plazaPlants } from './plaza.js';
import { parkPlants, PARKTREES } from './parkgrounds.js';
import { ipaiPlants } from './ipai.js';
import { schoolPlants } from './schoolland.js'; import { churchPlants } from './churchland.js'; import { larkPlants } from './larkland.js'; import { ridgePlants } from './ridgeland.js'; import { candlePlants } from './candleland.js'; import { enginPlants } from './enginland.js';
import VERGES from './verges.js';
const pick = (r, list) => { let t = 0; for (const q of list) t += q[1]; r *= t; for (const [k, w] of list) if ((r -= w) <= 0) return k; return list[0][0]; };
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const lineD = (L, x, z, close) => { let m = 1e9; for (let i = 0; i < L.length - (close ? 0 : 1); i++) { const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; };
// height for a crown w wide: [height over width, shortest, tallest]
const FORM = { grove: [1.42, 9, 17], cottonwood: [1.75, 9, 19], schinus: [0.98, 6, 10.5], oldpepper: [0.75, 8, 12], oak: [0.92, 5.5, 12], camphor: [1.12, 6, 12], sweetgum: [1.95, 6.5, 13.5], pistache: [1.02, 4.5, 9], plane: [1.5, 7, 14], fernpine: [2.1, 6, 11], eucalyptus: [2.1, 11, 24], arroyo: [0.9, 4, 7], crape: [1.2, 3.4, 6], pine: [2, 10, 22], olive: [0.95, 4, 8], jacaranda: [1.0, 6, 11], palm_queen: [2.4, 8, 12] };
const tall = (sp, r, h) => { const f = FORM[sp] || [1.2, 5, 12]; return Math.max(f[1], Math.min(f[2], 2 * r * f[0])) * (0.93 + h * 0.14); };

// the trees the photographs show, by eye and by the solved cameras: the big pine over the station (w02 sees it past the water tower; a crown 20 m wide lies on that line in the aerial), the
// grey gum at the station's street corner (w02, w11), the pepper that hangs over the barn's fence (w08, w10), the small orange pistache by the rail and the red one behind the tower (w02),
// the dense light-green wall left of the barn's tracks and the tall ones behind it (w10)
export const BY_PHOTO = [['parkpine', -136, -1127, 28], ['eucalyptus', -116.7, -1072.6, 15.5, 1], ['oldpepper', -120.6, -1146.8, 10.6, 1], ['pistache', -144.9, -1049.6, 4.4], ['pistache', -152.6, -1099.8, 5.6],
  ['schinus', -150.2, -1158.6, 8.4], ['cottonwood', -152.4, -1168.4, 13.5, 1], ['oak', -155.8, -1174, 10.5, 1], ['cottonwood', -145.6, -1191.6, 16, 1], ['cottonwood', -139.8, -1199.6, 15, 1], ['grove', -131.4, -1204.6, 14, 1], ['schinus', -145.4, -1126.4, 8.6], ['oldpepper', -119.9, -1047.2, 10.4, 1],
  // (the two sycamores by the yard's tables stand where the early afternoon's sun, behind the camera and to its left, lays their shade over the bare ground: 3.7 m towards +x and -z from under the crown)
  // more of the same company, where the photographs show shade falling or a branch hanging in from outside: beside the yard before the station, over its north end, left of the barn's tracks, behind its roof
  ['oldpepper', -146.4, -1035.6, 10.4, 1], ['grove', -129.4, -1034.6, 14.5, 1], ['grove', -138.4, -1037.8, 15, 1], ['grove', -128, -1040.2, 13.6, 1], ['oak', -121.6, -1035.6, 9.5, 1], ['oldpepper', -127.6, -1098.2, 11.2, 1], ['oldpepper', -145.8, -1147.4, 10.8, 1], ['cottonwood', -148.6, -1174.4, 15.5, 1], ['eucalyptus', -121.8, -1194, 21, 1], ['eucalyptus', -137.4, -1209.4, 23], ['oldpepper', -150.8, -1086, 11.4], ['oak', -149.4, -1070.6, 10.5], ['grove', -153.4, -1058.4, 14.5]];

// Midland Road under its trees: no aerial shows them singly (the crowns close over walk and shops), so they are set as the street has them, big ones a dozen strides apart, never two alike next to each other and never in line:
// peppers first, then camphor, evergreen oak and sweet gum, the kinds the city's manual gives this road. West of the brick walk they stand in the park's own ground; by the shops in wells cut into the paving (wells() draws those)
export const MIDLAND = (() => { const out = [], put = (sp, x, z, h, well) => out.push([sp, x, z, h, 1, well ? 1 : 0]);
  for (const [sp, x, z, h] of [['oldpepper', -121.2, -1204.6, 10.8], ['oak', -121.4, -1154.2, 8.6], ['schinus', -121.6, -1140.2, 9.4], ['oak', -121.4, -1122.8, 10.2], ['schinus', -121.4, -1101.6, 9.2], ['camphor', -121.5, -1055, 9.6],
    ['oldpepper', -121.6, -1011.4, 10.9], ['camphor', -121.2, -999.6, 10.4], ['schinus', -121.9, -989.4, 9.6], ['oak', -121.1, -978.2, 10.8], ['oldpepper', -122, -964.8, 11.3], ['sweetgum', -121, -953.6, 11.6], ['schinus', -121.6, -944.4, 9.3], ['camphor', -121.2, -933, 10.8], ['oldpepper', -122.1, -919.4, 10.6], ['oak', -121.2, -906.4, 11.2], ['schinus', -121.7, -895.8, 9.8], ['sweetgum', -121, -884.6, 12]]) put(sp, x, z, h);
  for (const [sp, x, z, h] of [['schinus', -97.2, -989.4, 9.4], ['camphor', -97.4, -976.2, 9.2], ['oldpepper', -97.3, -961.6, 9.8], ['sweetgum', -97.2, -949.4, 11.4], ['schinus', -98.2, -930.6, 9.0], ['camphor', -98, -918.6, 9.4], ['oldpepper', -98.1, -904, 9.9], ['oak', -98.2, -893.4, 9.2], ['oak', -96.8, -1019.6, 9.6]]) put(sp, x, z, h, 1);
  for (const [sp, x, z, h] of [['oldpepper', -95.9, -1118, 11.2], ['oak', -95.4, -1105.4, 10.6], ['schinus', -95.8, -1091.6, 9.6], ['camphor', -95.2, -1059, 10.4], ['oldpepper', -95.8, -1046.2, 10.8], ['oak', -95.6, -1141.6, 10.8], ['schinus', -95.2, -1154, 9.6], ['oldpepper', -76, -1117, 11.6], ['oak', -60, -1112, 11], ['eucalyptus', -52.4, -1097, 20], ['schinus', -53, -1078, 9.8], ['oldpepper', -54.6, -1058, 11.3], ['cottonwood', -80.2, -1137, 15], ['eucalyptus', -58.6, -1141, 22]]) put(sp, x, z, h);
  return out; })();

// the park, crown by crown. In the aerial an oak is dark and blue-green; a sycamore and a gum are pale and greyish; a pepper, a cottonwood and a camphor are yellow-green
const ofPark = (x, z, r, R, G, B) => { const L = 0.3 * R + 0.59 * G + 0.11 * B, warm = (G - B) / L, grey = (G - R) / L, wet = lineD(CREEK, x, z), h = hash(x, z, 1);
  if (wet < 13) return pick(h, grey < 0.16 ? [['grove', 66], ['cottonwood', 20], ['arroyo', 14]] : [['grove', 40], ['cottonwood', 34], ['arroyo', r < 3.4 ? 40 : 8], ['oak', 14]]);
  if (r > 4.4) return pick(h, L < 58 ? [['oak', 74], ['grove', 16], ['schinus', 10]] : grey < 0.16 ? [['grove', 52], ['oak', 24], ['eucalyptus', 14], ['schinus', 10]] : [['oak', 42], ['schinus', 26], ['grove', 22], ['camphor', 10]]);
  return pick(h, L < 58 ? [['oak', 66], ['schinus', 16], ['camphor', 10], ['pistache', 8]] : warm > 0.36 ? [['schinus', 34], ['camphor', 24], ['oak', 22], ['pistache', 12], ['sweetgum', 8]] : [['oak', 34], ['grove', 30], ['schinus', 18], ['eucalyptus', 8], ['pistache', 10]]); };
// Poway Road, one kind to a stretch as a city plants, and each stretch its own
const ROAD = [['sweetgum', 26], ['crape', 20], ['plane', 22], ['fernpine', 16], ['oak', 16]];
// city hall's court: queen palms in their beds of stones, shade over the walk and by the drive (as the pictures of it show)
const COURT = [['palm_queen', -2886.9, 1136.6, 8.8], ['palm_queen', -2874.2, 1136.8, 8.4], /* (these two: the court before the temple) */ ['palm_queen', -686.8, 673.2, 9.4], ['palm_queen', -686.1, 675.4, 10.2], ['palm_queen', -687.7, 681.6, 9.8], ['palm_queen', -687.4, 683.9, 9], ['palm_queen', -683.4, 654.2, 10], ['camphor', -684, 647.4, 7.6], ['oak', -671.8, 666, 8], ['camphor', -682.6, 696.8, 7.4], ['crape', -676.6, 698.6, 4.8]].map(t => [...t, 1]);
export const inPark = (x, z) => x > -256 && x < -108 && z > -1240 && z < -1028;
// every tree with its crown's half width: rules.js plants them, worn.js wears the ground under them
export const HOLD = new Set(); // set on purpose where the game would clear a wild plant away: in a well, in the yard's own earth (only asphalt is out of bounds then)
export const STANDS = (() => { const out = []; const put = (sp, x, z, h, r) => out.push([sp, x, z, h, r]); for (const [sp, x, z, h, hold] of [...BY_PHOTO, ...MIDLAND, ...COURT]) { put(sp, x, z, h, h / (FORM[sp] || [2.9])[0] / 2); if (hold) HOLD.add(out[out.length - 1]); }
  // before the station the photograph (w02) shows open ground; the shade on it falls from trees beside and behind whoever took it
  const open = (x, z) => x > -139 && x < -121.5 && z > -1062 && z < -1033;
  const free = (x, z, r) => out.every(q => Math.hypot(q[1] - x, q[2] - z) > Math.max(3.2, (q[4] + r) * 0.62));
  for (let i = 0; i < PARK.length; i += 6) { const [x, z, r] = [PARK[i] / 10, PARK[i + 1] / 10, PARK[i + 2] / 10]; if (open(x, z) || depth(YARD, x, z) > -r * 0.6 || !free(x, z, r)) continue; const sp = ofPark(x, z, r, PARK[i + 3], PARK[i + 4], PARK[i + 5]); put(sp, x, z, tall(sp, r, hash(x, z, 2)), r); }
  for (let i = 0; i < TREES.length; i += 3) { const [x, z, r] = [TREES[i] / 10, TREES[i + 1] / 10, TREES[i + 2] / 10]; if (inPark(x, z) || lineD(LOOP, x, z, true) < 2.4) continue; const h = hash(x, z);
    const sp = x > -112 && x < 60 && z < -820 ? (z < -1030 ? pick(h, [['oak', 70], ['camphor', 14], ['schinus', 16]]) : pick(h, [['camphor', 26], ['sweetgum', 26], ['pistache', 22], ['oak', 26]])) : x < -900 && x > -1500 ? pick(h, [['oak', 28], ['sweetgum', 16], ['eucalyptus', 16], ['schinus', 14], ['fernpine', 10], ['pine', 10], ['crape', 6]]) : pick(h, [['schinus', 20], ['oak', 20], ['eucalyptus', 16], ['camphor', 12], ['fernpine', 10], ['palm_queen', 10], ['olive', 7], ['jacaranda', 5]]);
    put(sp, x, z, tall(sp, r, hash(x, z, 2)), r); }
  for (const [sp, x, z, r, k] of [...ROADTREES, ...PARKTREES]) if (k || free(x, z, r)) { put(sp, x, z, tall(sp, r, hash(x, z, 2)), r); HOLD.add(out[out.length - 1]); }
  return out; })();
// the strips behind the walk of Poway Road and Community Road (verges.js), each owner's planted its own way: something clipped along the car park, something low and grey or in flower before it, a stone now and then.
// Nothing over a metre: signs and cars coming out have to be seen. Where the walk ends the game says (offLimits); a bare foot is left at every end.
const STRIP = [ // [the row at the back: kind, how high, how far apart], [what stands before it: kind, how high, share]
  [['shrub', 0.8, 0.8], [['gazania', 0.28, 5], ['agave', 0.5, 2], ['sage', 0.55, 3]]], [['sage', 0.75, 1.05], [['agave', 0.6, 3], ['yucca', 0.8, 1], ['boulder', 0.7, 1], ['gazania', 0.3, 3]]], [['shrub', 0.65, 0.75], [['iceplant', 0.25, 6], ['agave', 0.45, 1]]],
  [['bottlebrush', 0.95, 1.5], [['sage', 0.5, 4], ['gazania', 0.28, 4], ['boulder', 0.55, 1]]], [['yucca', 0.9, 1.7], [['agave', 0.55, 4], ['sage', 0.5, 3], ['boulder', 0.8, 2]]]];
export function vergePlants(add, U) { const off = U && U.offLimits ? U.offLimits : () => false; let n = 0; for (const [ax, az, bx, bz, nx, nz, far] of VERGES) { const l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, S = STRIP[Math.floor(hash(Math.floor((ax + nx * 40) / 95), Math.floor((az + nz * 40) / 95), 7) * STRIP.length)], put = (k, s, d, h) => { const x = ax + tx * s + nx * d, z = az + tz * s + nz * d; if (off(x, z, 0.45)) return; add(k, x, z, h); n++; };
    const foot = s => { let d = 7; while (d < far && off(ax + tx * s + nx * d, az + tz * s + nz * d, 0.5)) d += 0.25; return d; };
    for (let s = 0.5; s < l - 0.3; s += S[0][2]) { const h = hash(ax + s, az, 1), d = far - 0.25 - h * 0.12; if (h < 0.05 || foot(s) > d) continue; put(S[0][0], s + (h - 0.5) * 0.12, d, S[0][1] * (0.86 + hash(s, ax, 2) * 0.26)); } const all = S[1].reduce((t, q) => t + q[2], 0);
    for (let s = 0.8; s < l - 0.5; s += 1.25) { const f = foot(s), d1 = far - 1.0; if (f > d1) continue; for (let d = f + 0.15; d <= d1; d += 1.1) { let h = hash(Math.floor((ax + tx * s) / 2.6), Math.floor((az + tz * s) / 2.6), 3) * all, q = S[1][0]; for (const o of S[1]) if ((h -= o[2]) <= 0) { q = o; break; } const v = hash(ax + s * 3.1, az + d * 7.7, 4); if (v < 0.24) continue; /* (gaps: what died and wasn't replaced) */ put(q[0], s + (v - 0.6) * 0.8, d + (hash(s, d, 5) - 0.5) * 0.4, q[1] * (0.75 + v * 0.45)); } } } return n; }
export function plants(put, U) { gardenPlants(put); const add = (k, x, z, ...o) => inGarden(x, z) ? 0 : put(k, x, z, ...o); /* (the library's garden has its own) */ vergePlants(add, U); bedPlants(add); commPlants(add); plazaPlants(add); parkPlants(add); ipaiPlants(add); schoolPlants(add); churchPlants(add); larkPlants(add); ridgePlants(add); candlePlants(add); enginPlants(add); for (const t of STANDS) add(t[0], t[1], t[2], t[3], HOLD.has(t) ? { med: true } : undefined);
  for (let i = 0; i < VERGE.length; i += 2) { const x = VERGE[i] / 10, z = VERGE[i + 1] / 10, h = hash(x, z), sp = pick(hash(Math.floor(x / 210), 5), ROAD), [k, lo, hi] = FORM[sp]; add(sp, x, z, k && lo + (hi - lo) * (0.3 + h * 0.35)); for (let j = 0; j < 3; j++) add(['agave', 'sage', 'gazania', 'bottlebrush'][Math.floor(hash(x, z, j) * 4)], x + (hash(x, z, j + 5) - 0.5) * 3, z + (hash(x, z, j + 9) - 0.5) * 1.1, 0.4 + hash(x, z, j + 13) * 0.5); } }
// the wells the paved ones stand in, drawn by the place whose paving it is: a curb of old brick on edge, dark earth with its litter, an iron grate gone brown round the trunk
export function wells(P, x0, x1, z0, z1, h = 0.1) { for (const [, x, z, , , well] of MIDLAND) { if (!well || x < x0 || x > x1 || z < z0 || z > z1) continue; const X = x - P.C.x, Z = z - P.C.z, y = P.gy(X, Z) + h, w = 0.72, m = { rough: 0.75, metal: 0.55, rust: 0.8 };
  P.box(X - w, X + w, y - 0.2, y + 0.004, Z - w, Z + w, 0x3d3026, { mat: 'hard', rough: 1, metal: 0, skip: 'y-' }); for (const [a, b, c, d] of [[-w - 0.1, w + 0.1, -w - 0.1, -w], [-w - 0.1, w + 0.1, w, w + 0.1], [-w - 0.1, -w, -w, w], [w, w + 0.1, -w, w]]) P.box(X + a, X + b, y - 0.1, y + 0.022, Z + c, Z + d, 0x8a5a48, { mat: 'k:brick' });
  P.near(() => { for (let i = -7; i <= 7; i++) { const t = i * 0.092, r = 0.36, q = Math.abs(t) < r ? Math.sqrt(r * r - t * t) : 0; for (const [a, b] of q ? [[-w + 0.02, -q], [q, w - 0.02]] : [[-w + 0.02, w - 0.02]]) P.box(X + t - 0.019, X + t + 0.019, y + 0.006, y + 0.024, Z + a, Z + b, 0x4a3a30, m); } for (const s of [-1, 1]) { P.box(X - w, X + w, y + 0.006, y + 0.026, Z + s * (w - 0.02) - 0.02, Z + s * (w - 0.02) + 0.02, 0x4a3a30, m); P.box(X - w, X + w, y + 0.006, y + 0.026, Z + s * 0.38 - 0.02, Z + s * 0.38 + 0.02, 0x4a3a30, m); } P.ring([X, y + 0.018, Z], 0.37, 0.016, 0x4a3a30, 'y', m); P.leaves(X - w, X + w, Z - w, Z + w, 26, { y: y + 0.012 }); }); } }

// ---- what a tree lets fall in a dry autumn and nobody rakes up: a brown shade on the ground, thickest by the trunk, and on it leaves of its own shape. A pepper drops pink husks, a gum its bark in strips
const FALL = { oldpepper: [[0xa88a58, 0x8d7a4a, 0xb0605a, 0xa8504e], 0.014, 0.045], schinus: [[0xa88a58, 0x8d7a4a, 0xb0605a], 0.014, 0.045], eucalyptus: [[0xa8845c, 0x94704a, 0xb59a78, 0x7a5a44], 0.02, 0.13], plane: [[0xa87c48, 0x8f6234, 0xb89258], 0.085, 0.1], cottonwood: [[0xb8964c, 0xa07c3c, 0x8a6a3a], 0.05, 0.06], parkpine: [[0x9a7044, 0x84603a], 0.006, 0.15], grove: [[0x7a5c3a, 0x8c6c44, 0x6a4e34], 0.025, 0.05] };
export function duff(P, x0, x1, z0, z1) { const rails = line(LOOP, true, P.C.heightAt, 1.5), { rnd, R } = P; P.near(() => { for (const [sp, x, z, , r0] of STANDS) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; const [tones, w, l] = FALL[sp] || FALL.grove, r = Math.min(6.5, (r0 || 3) * 1.05), n = Math.min(85, Math.round(r * r * 2.6)), bark = sp === 'eucalyptus'; P.blot(x - P.C.x, z - P.C.z, Math.min(4, r * 0.8), 0x6e5636, 0.42, { h: 0.02 });
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = 0.3 + (r - 0.3) * rnd() ** 0.75, wx = x + Math.cos(a) * d, wz = z + Math.sin(a) * d; if (rails.some(p => Math.abs(p[0] - wx) < 0.75 && Math.abs(p[2] - wz) < 0.75)) continue; const X = wx - P.C.x, Z = wz - P.C.z, y = P.gy(X, Z) + R(0.012, 0.05), t = rnd() * 6.283, L = l * R(0.7, 1.35) * (bark && i % 9 === 0 ? 3.5 : 1), W = w * R(0.8, 1.3) * (bark && i % 9 === 0 ? 1.4 : 1), c = Math.cos(t), s = Math.sin(t), up = R(0.002, 0.022); P.quad('soft', [X - c * L, y, Z - s * L], [X + s * W, y + up, Z - c * W], [X + c * L, y + R(0, 0.02), Z + s * L], [X - s * W, y + up * 0.4, Z + c * W], [0, 1, 0], [0, 0, W, 0, W, L, 0, L], P.tone(P.pick(tones), R(0.75, 1.1)), [0.4, 0, 0.3, rnd()]); } } }); }
