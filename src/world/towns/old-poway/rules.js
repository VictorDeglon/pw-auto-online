// Old Poway by rule: which footprints of the map my own buildings replace, the ground they stand on, the car parks the map lacks, and what
// the streets between them are made of: cottages round the old town, 1960s and 70s homes behind the shops, and along Poway Road a
// different kind of small centre every block or so.
import { PLAZA_LAND } from './plaza.js';
import { GARDEN_LAND } from './librarygarden.js'; import { BEDPOLY as COMMBED } from './commplan.js'; import { PAVEDLAND } from './pavedland.js';
import { PARK_LAND, WALKS } from './parkgrounds.js';
import { BALL_LAND, SOUTHWALKS } from './ballparks.js';
import { IPAI_LAND } from './ipai.js';
import MAP from './parkmap.js';
import { BEDLAND } from './beds.js';
import { LOOP, SPURS } from './rail.js';
import { YARD, STATION } from './yard.js';
import { TYPE } from '../../bldgen.js';
import { CARPARKS, APRONS } from './carparks.js';
import { DEALYARD } from './dealers.js';
import ROADLOT from './roadlots.js'; // outlines of the map that are built on as they are
import TRACED from './traced.js'; // and those it lacks
import { NIGHT_MINE, HILL_MINE, NIGHT_STAND } from './nightland.js'; import { PARISH_MINE, PARISH_STAND } from './parishland.js'; import { MID_MINE, MID_STAND, ELE_MINE, ELE_STAND } from './schoolland.js'; import { OAK_MINE, OAK_STAND, COT_MINE, COT_STAND } from './churchland.js'; import { YARD_STAND, YARD_MINE } from './stoneland.js'; import { LARK_MINE, LARK_STAND } from './larkland.js'; import { RIDGE_MINE, RIDGE_STAND } from './ridgeland.js'; import { CANDLE_MINE, CANDLE_STAND } from './candleland.js'; import { ENGIN_MINE, ENGIN_STAND } from './enginland.js'; import { QUAIL_MINE, QUAIL_STAND } from './quailland.js'; import { FAN_MINE, FAN_STAND } from './fanland.js'; import { HARE_MINE, HARE_STAND } from './hareland.js'; import { MEAD_MINE, MEAD_STAND } from './meadland.js'; import { POM_MINE, POM_STAND } from './pomland.js'; import { TRADE_MINE, TRADE_STAND } from './tradeland.js'; import { BELL_MINE, BELL_STAND } from './bellland.js';
const box = (x0, x1, z0, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
const turned = (cx, cz, t, x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => [cx + x * Math.cos(t) + z * Math.sin(t), cz - x * Math.sin(t) + z * Math.cos(t)]);
const front = (p, q, d, w = 2.2) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L; return [p[0] + nx * w, p[1] + nz * w, q[0] + nx * w, q[1] + nz * w, q[0] - nx * d, q[1] - nz * d, p[0] - nx * d, p[1] - nz * d]; }; // a row of shops from p to q, d deep, with its walk
const way = (pts, w, closed) => { const out = []; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.4) continue; const x = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L, e = 0.4, h = w / 2; out.push([a[0] - x * e - z * h, a[1] - z * e + x * h, b[0] + x * e - z * h, b[1] + z * e + x * h, b[0] + x * e + z * h, b[1] + z * e - x * h, a[0] - x * e + z * h, a[1] - z * e - x * h]); } return out; };

// ---- the map's footprints that my own buildings stand on, by their middle (the mean of their corners); 1: walls all round, so it is solid from the start
const MINE = [[-1863.3, 654.9], [-1168.6, 564.7], [-1151, 570], [-133.5, -1172.3], [-171.6, -1128.2], [-157, -1137.8, 1], [-153.7, -1137.9, 1], [-126.2, -1131.5, 1], [-129.9, -1113.3, 1], [-190.4, -1097.6], [-179.8, -1071.4], [-126.2, -1074.7],
  [-88.3, -1005.8, 1], [-70.2, -1006.3, 1], [-82.5, -1000.5, 1], [-76.9, -971.2, 1], [-88.8, -909.5, 1], [-61.3, -885.5], [-81.9, -1204.2, 1],
  [-73.8, -1256.2, 1], [-70.4, -1289.8, 1], [-77.6, -1318.9, 1], [-156.8, -1310.3, 1],
  [-1055.2, 534.7], [-1041, 441.8], [-704.9, 666.6], [-668.4, 686.2], [-584.1, 637.9], [-217.2, 225.8], [-1271.9, 752.8], [-1202, 737.9], [-1209.4, 696.6],
  [-2979.3, 895.9], [-2976.8, 935.2], [-3038.3, 969.3], [-2904.2, 905], [-2832.6, 841.5, 1], [-2615.2, 944.9, 1], [-2609.2, 927.4], [-2633.2, 868.8, 1], [-2890.2, 1012],
  [-725.2, 462.9, 1], [-663, 327.8, 1], [-665.7, 360.2, 1], [-386.7, 365.4, 1], [-386.8, 357.6], [-124.6, 313.7, 1]];
MINE.push([-164.9, -140.9], [-61.3, -151.2], [-65.9, -135.1], [-142.7, -333.3]); // Midland Road's churches (midchurch.js)
MINE.push([-491.3, -31.9], [-35.1, -90.4], [1046.9, 198.9], [1133.7, 479.2], [1329.3, 452.7], [1356.6, 450.4]); // the side streets' churches and the preschool (sidechurch.js)
MINE.push([-1592.2, 472.7, 1]); // an outline of the shopping centre that stood here before the flats of 6373 and 6374
MINE.push([-1286.3, 583.5], [-1316.3, 739.6], [-1298.2, 736.7]); // the park's shelter (parkgrounds.js), the swim center's north building (swimcenter.js)
MINE.push([-2402.5, 2809.5], [-2454.8, 2830.4], [-2556.7, 2849.6], [-2433.5, 2893.1], [-2346.4, 2941.5]); // the centre at the city line: the shared list has its outlines since (data/corefill.json), mine were traced before it did
MINE.push([-2443, 839.6], [-2387.8, -2236.8], [-2022.7, 699.5]); // second outlines inside the inn, the big store and the diner
MINE.push([-76.3, -147.3], [1363.5, 465.4]); // a yard roof between Midland Road's church halls, a shed behind the preschool: both inside what is built there
MINE.push([-990.2, 404.6], [-968.8, 436.6]); // the pavilion and the bus shelter before the library (librarygarden.js); its east wing, which the map has by itself, as a house
MINE.push(...NIGHT_MINE, ...HILL_MINE, ...PARISH_MINE, ...MID_MINE, ...ELE_MINE, ...OAK_MINE, ...COT_MINE, ...LARK_MINE, ...RIDGE_MINE, ...CANDLE_MINE, ...ENGIN_MINE, ...QUAIL_MINE, ...FAN_MINE, ...HARE_MINE, ...MEAD_MINE, ...POM_MINE, ...TRADE_MINE, ...BELL_MINE, ...YARD_MINE); // the adult school, the church across from it, the parish on the hill behind (nightschool.js, morninghill.js, parish.js)
const OPEN = new Set(['minifuel', 'fuelN', 'fuelE', 'fuelBend', 'fuelC', 'fuelM', 'fuelHill', 'sudsRoof', 'peakFuel', 'espFuel', 'peakShade', 'peakTunnel']); // roofs on posts and a tunnel: you drive in under them, so what the map has there is no wall
for (const k in ROADLOT) MINE.push([...ROADLOT[k].mid, OPEN.has(k) ? 0 : 1]);
// both ends of Poway Road run on past this town's boxes: there the ground under each building of mine is named mine by itself, or the map's own stays standing inside it (townSkips asks whose ground a building's middle is on)
export const SPOTS = MINE.map(([x, z]) => [x - 1.5, z - 1.5, x + 1.5, z + 1.5]);
export const skip = (flat, x, z) => { const m = MINE.find(m => Math.abs(m[0] - x) < 1.5 && Math.abs(m[1] - z) < 1.5); return m ? (m[2] ? 'solid' : true) : false; };

// ---- what stands there: nobody parks in it, nothing grows through it
export const STAND = [
  ...[...NIGHT_STAND, ...MID_STAND, ...ELE_STAND, ...OAK_STAND, ...COT_STAND, ...LARK_STAND, ...RIDGE_STAND, ...CANDLE_STAND].map(q => box(...q)), ...YARD_STAND, ...ENGIN_STAND, ...QUAIL_STAND, ...FAN_STAND, ...HARE_STAND, ...MEAD_STAND, ...POM_STAND, ...TRADE_STAND, ...BELL_STAND, ...PARISH_STAND,
  ...PLAZA_LAND, ...PARK_LAND, ...BALL_LAND,
  ...DEALYARD,
  box(-503, -481, -39, -25), box(-47.5, -27, -100.5, -62), box(1016.5, 1075.5, 187, 212), box(1121, 1155, 466, 487), box(1319, 1339.5, 436, 471), box(1339.5, 1369.5, 441.5, 466), // the side streets'
  box(-191, -146, -156, -114.5), box(-85, -41.5, -162, -144.5), box(-86.5, -46, -142, -124.5), box(-155, -127, -352, -326), // Midland Road's churches
  ...Object.values(ROADLOT).map(l => l.poly.flat()), ...Object.values(TRACED).map(l => l.poly.flat()), box(-2603.5, -2588, 861, 876.5), box(-2819, -2803, 859, 866),
  ...[[-171.55, -1128.15, 11, 16], [-157, -1138, 11, 8], [-126.2, -1131.4, 3.6, 5.2], [-129.95, -1113.2, 7, 7.6], [-190.45, -1097.6, 6.4, 6.4]].map(([x, z, a, b]) => box(x - a, x + a, z - b, z + b)), box(-211, -164, -1071, -1054.5), box(-137, -115.5, -1092, -1057), box(-145, -120.5, -1187, -1159.5),
  box(-98, -64.5, -1016, -994), box(-98.8, -67, -993, -946.5), box(-101.8, -81.5, -934, -890.5), box(-70, -45.5, -940, -846), box(-97, -69, -1223, -1168), box(-90.5, -64, -1267.5, -1244), box(-83, -51, -1298.5, -1275.5), box(-90, -53, -1325, -1306), box(-169, -134, -1317.5, -1298.5),
  box(-194, -177.4, 202, 252), box(-252, -194, 201.4, 205.6), box(-252, -240.9, 205.6, 252), // the post office's court, its beds and the cars round it
  box(-1066, -962, 420, 469), box(-1083, -1037, 509, 555), box(-729, -688, 615, 697), box(-690, -650, 672, 702), box(-690, -673.5, 641, 704), box(-676, -667, 662, 673), box(-609, -555.6, 603, 657), turned(-1240, 680, -0.44506, -13.6, 70.6, -9, 58.6), turned(-1309, 764, 0.265, -36, 36, -24, 24), turned(-1272, 649, 0.26, -9.6, 9.6, -18.7, 18.7), turned(-1251.6, 643.6, 0.26, -9.6, 9.6, -18.7, 18.7),
  front([-3059.3, 942.3], [-2936.8, 879.6], 21.5, 2), front([-2927.5, 881.2], [-2890.6, 874.1], 22.5, 2), turned(-2976.8, 935.2, 0.476, -11, 17.5, -12, 14), turned(-2901.5, 905.4, -0.17, -12, 12, -12.5, 14.5), turned(-3036.8, 966.6, 0.49, -14.5, 14.5, -10, 12),
  front([-2848.8, 866.9], [-2806.8, 825.8], 22.5), box(-2860.5, -2855.5, 836.5, 839.5), front([-2904.4, 969.5], [-2895.2, 1007], 15.5), front([-2895.6, 1008.2], [-2894.4, 1039.5], 17.5), box(-2885, -2879, 1044, 1048),
  box(-2654, -2621, 860.5, 887.5), box(-2616, -2591.5, 919, 936), box(-2627.5, -2603, 937, 952.5), box(-2632, -2628.5, 917.5, 922.5),
  front([-714.6, 505.8], [-713.8, 420.4], 21), front([-659.8, 367.6], [-657.4, 305.6], 13.5, 3.2), box(-401.5, -364, 357, 375.5), box(-404, -370, 349, 353.2), front([-112.8, 335.6], [-112, 275.8], 20)];
const PAVED = [...[...WALKS, ...SOUTHWALKS].flatMap(([w, ...p]) => way(p, w + 0.3)), ...way(LOOP, 3.4, true), ...SPURS.flatMap(s => way(s, 3.2)), ...MAP.paths.flatMap(([k, ...f]) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); return way(p, 2.4); }),
  Array.from({ length: 16 }, (_, i) => [-154.9 + Math.cos(i / 16 * 6.2832) * 10.2, -1098.4 + Math.sin(i / 16 * 6.2832) * 10.2]).flat(), box(-119.3, -114.4, -1207, -1151), box(-119.3, -114.4, -1146, -1043.5), box(-119.3, -114.4, -1016, -957), box(-620, -606, 617, 635), box(-614, -558.5, 655.6, 668.4), box(-2633.5, -2589, 918, 961)];
// (the plants' map has a point every five metres and grass between two of them: it came up through the floors along the walls, so nothing wild within three metres of what is built)
export const wider = (p, m = 3) => { const n = p.length / 2; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; const s = A > 0 ? 1 : -1, N = i => { const j = (i + 1) % n, x = p[j * 2] - p[i * 2], z = p[j * 2 + 1] - p[i * 2 + 1], l = Math.hypot(x, z) || 1; return [s * z / l, -s * x / l]; }, o = []; for (let i = 0; i < n; i++) { const a = N((i + n - 1) % n), b = N(i), k = m / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]); o.push(+(p[i * 2] + (a[0] + b[0]) * k).toFixed(1), +(p[i * 2 + 1] + (a[1] + b[1]) * k).toFixed(1)); } return o; };
export const CLEAR = [...STAND.map(p => wider(p)), COMMBED, ...PAVEDLAND, ...GARDEN_LAND, ...IPAI_LAND, ...PAVED, ...BEDLAND, YARD, STATION];
// ---- car parks the map doesn't have, off the aerial: behind Midland's shops, and the big one beside the auto court
export const LOTS = [[-64, -1010, -46.5, -1010, -46.5, -940, -68, -940, -68, -852, -98, -852, -98, -889.5, -80.5, -889.5, -80.5, -939, -98, -939, -98, -946, -64, -946], [-110, 268, -52, 268, -52, 376, -72, 376, -72, 353, -140, 353, -140, 337.5, -110, 337.5], ...CARPARKS, ...APRONS];

// ---- the streets between
const pick = (r, list) => { let t = 0; for (const q of list) t += q[1]; r *= t; for (const [k, w] of list) if ((r -= w) <= 0) return k; return list[0][0]; };
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const oldTown = (x, z) => x > -420 && x < 130 && z > -1420 && z < -640, shopRow = (x, z) => { const t = (x + 3150) / 4150, c = x < -2560 ? 940 - (x + 3150) * 0.03 : x < -2160 ? 890 : x < -1720 ? 640 : 392; return t > 0 && t < 1.02 && Math.abs(z - c) < (x < -1720 ? 230 : 190); };
// the kinds of small centre Poway Road is made of, and the years they come from; one kind to a stretch of about 130 m, never the same as next door
const KINDS = ['arcade', 'mansard', 'box', 'sixties', 'timber', 'block'];
const kindAt = (x, z) => { const i = Math.floor(x / 130), j = Math.floor((z + 60) / 170); let k = Math.floor(hash(i, j) * 6), a = Math.floor(hash(i - 1, j) * 6); if (a === k) k = (k + 1 + Math.floor(hash(i, j, 3) * 4)) % 6; return KINDS[k]; };
export function look(o) { const { x, z } = o;
  if (oldTown(x, z)) o.arch = { house: [['cottage', 34], ['bungalow', 34], ['ranch', 27], ['spanish', 5]], strip: [['canvas', 60], ['metal', 40]] };
  else if (z < -100 && x > -900) o.arch = { house: [['ranch', 58], ['bungalow', 14], ['tract', 20], ['spanish', 8]], strip: [['canvas', 50], ['metal', 30], ['tile', 20]] }; // the first tracts, 1958 to 1965
  else o.arch = { house: x < -900 ? [['ranch', 48], ['tract', 36], ['spanish', 10], ['bungalow', 6]] : [['ranch', 42], ['tract', 36], ['bungalow', 12], ['spanish', 10]], strip: [['tile', 34], ['metal', 33], ['canvas', 33]], civicClay: 0.8 }; }
const COTTAGE = [0xeee6d2, 0xd9dccb, 0xc9d3d2, 0xe9d3a6, 0xb7c1a6, 0xd6b9a0, 0x9fb1b3, 0xe6dcc6, 0x8a9a86, 0xc98f74], OCHRE = [0xdcc49a, 0xe3d2ae, 0xd2b98e, 0xe8dabb, 0xcfae80, 0xd9b48a], BRICKS = ['brick', 'brick_tan', 'block_slump', 'brick_painted'];
// garden apartments behind the road, 1968 to 1985: a complex is one builder's: the same roof, two colours that go together, the same rails; the buildings of it differ in which colour they got,
// in the band at the foot and in what has been patched and painted since. [walls, second colour, trim, skins, roof]
const FLATS = [
  { c: [0xd8c3a0, 0xb99a74], t: 0x5a4030, s: [['stucco_lace', 60], ['stucco_sand', 40]], r: 'shingle', rail: 0x5a4030 }, // sand and tobacco, brown fascias
  { c: [0xe4d9c0, 0xc6b594], t: 0x6d5a44, s: [['stucco_sand', 70], ['stucco_aged', 30]], r: 'clay', rail: 0x2a2622 }, // cream under red tile, black iron
  { c: [0xb3a284, 0x8f8064], t: 0xd9ceb6, s: [['siding_board_batten', 65], ['stucco_lace', 35]], r: 'shingle', rail: 0x6b5236 }, // boarded, olive drab, the wood ones of 1974
  { c: [0xcfae8a, 0xe2d2b4], t: 0x74553c, s: [['stucco_aged', 40], ['stucco_sand', 60]], r: 'tile', rail: 0x4a3a2c },
  { c: [0xc7c3b0, 0x9aa093], t: 0xece6d6, s: [['stucco_sand', 55], ['siding_lap', 45]], r: 'shingle', rail: 0xe6e0d0 }]; // grey-green, repainted once
// where the complexes and the campuses are (the footprints, grouped by who stands next to whom): middle x, z and how far out; what isn't in one goes by a 150 m square
const COMPLEX = [-2670, 70, 82, -2184, 905, 99, -875, 653, 56, -2652, 657, 63, -1, 62, 105, -897, 545, 34, -792, 547, 34, -630, 88, 58, -707, 226, 26, -1855, 614, 51, 276, 336, 37, -64, 127, 38, -772, -98, 39, -785, -307, 24, -1588, 428, 47, -1691, 227, 36, -46, -169, 23, -653, -268, 24, -698, -332, 24, -208, -434, 32, -1402, 338, 20, 1, -54, 22];
const CAMPUS = [-2699, 237, 80, -1033, 659, 86, -2782, -533, 102, -177, -754, 104];
const groupOf = (L, x, z) => { let b = -1, bd = 1e9; for (let i = 0; i < L.length; i += 3) { const d = Math.hypot(L[i] - x, L[i + 1] - z) - L[i + 2]; if (d < 12 && d < bd) { bd = d; b = i / 3; } } return b; };
// a school of 1955 to 1975: low plastered blocks in one cream or another, slump block at the ends, one colour on every door and window that the whole campus shares, repainted in its own shade here and there
const SCHOOL = [{ c: [0xe4d8bc, 0xd8c8a4, 0xe9e0ca], t: 0x2f5a6e, s: 'stucco_sand' }, { c: [0xdccaa6, 0xe6dabd, 0xcdb890], t: 0x7a2f26, s: 'stucco_lace' }, { c: [0xe8dfc8, 0xd9cdb0, 0xddd3b8], t: 0x3f6248, s: 'plaster_smooth' }, { c: [0xe2d3b0, 0xd4bf96, 0xeae0c8], t: 0x2c4470, s: 'stucco_sand' }];
function school(P, i, h) { const K = SCHOOL[i % SCHOOL.length], R = P.roof; P.wall = 1; P.skin = h(1) < 0.2 ? 'block_slump' : h(1) < 0.32 ? 'stucco_aged' : K.s; P.wallHex = P.skin === 'block_slump' ? 0xc2a884 : K.c[Math.floor(h(2) * 3)]; if (R.form === 'flat') { R.parapet = Math.min(R.parapet || 0.4, 0.4); P.cornice = false; } P.wains = h(3) < 0.35 ? { h: 0.9, skin: 'block_slump' } : null; if (P.trim) { P.trim.win = P.trim.win || 'metal'; P.trim.winC = K.t; if (P.trim.gutter) P.trim.gutter = K.t; } }
function flats(P, x, z, h) { const gi = groupOf(COMPLEX, x, z), cx = gi >= 0 ? gi * 7 + 3 : Math.round(x / 150), cz = gi >= 0 ? gi * 3 + 11 : Math.round(z / 150), K = FLATS[Math.floor(hash(cx * 3.7, cz * 5.1, 31) * FLATS.length)], R = P.roof, two = h(1) < 0.36 ? 1 : 0; P.wall = 1; P.skin = pick(hash(cx, cz, 7 + two), K.s); P.wallHex = K.c[two];
  if (R.form !== 'flat') { R.mat = K.r; R.pitch = K.r === 'clay' ? 0.3 : 0.26 + h(2) * 0.05; R.over = 0.6 + h(3) * 0.25; } else { R.parapet = 0.55; P.cornice = true; }
  P.bands = h(4) < 0.7; P.solar = P.solar && h(5) < 0.3; P.wains = h(6) < 0.34 ? { h: 0.7 + h(7) * 0.25, skin: pick(hash(cx, cz, 9), [['block_slump', 40], ['brick_mixed', 32], ['stone_ledgestone', 28]]) } : null;
  if (P.trim) { P.trim.winC = K.t; P.trim.win = P.trim.win || 'wood'; P.trim.balcony = P.floors > 1 && h(8) < 0.82; P.trim.rail = K.rail; if (R.form !== 'flat') P.trim.gutter = K.t; } }
export function plan(P, o, S) { const { x, z } = o, h = k => hash(x * 0.71, z * 0.53, k + (o.salt || 0) * 5.3);
  if (P.type === TYPE.house) {
    if (oldTown(x, z)) { // cottages of 1900 to 1945: boards, a porch, a steep roof, paint that has had time
      P.garage = P.look === 'ranch' ? 0.6 : 0.12; P.oneCar = true; // (asked for in the notes: src/world/yards.js)
      if (P.look !== 'spanish') { P.skin = pick(h(1), [['siding_lap', 40], ['siding_board_batten', 24], ['planks_peeling', 16], ['stucco_aged', 14], ['siding_weathered', 6]]); if (P.trim) { P.trim.win = 'wood'; P.trim.porch = P.roof.form !== 'flat' && h(2) < 0.72; P.trim.alcove = false; if (h(3) < 0.4) P.trim.shutters = null; } P.solar = P.solar && h(4) < 0.4; P.split = null;
        if (P.roof.form !== 'flat' && P.roof.form !== 'shed') { P.roof.mat = h(5) < 0.24 ? 'metal' : 'shingle'; P.roof.pitch = Math.max(P.roof.pitch, 0.44 + h(6) * 0.2); P.roof.over = 0.35 + h(7) * 0.15; } P.wains = h(8) < 0.18 ? { h: 0.5, skin: 'stone_river_rock' } : null; }
    } else if (P.look === 'ranch' || P.look === 'bungalow') { // 1958 to 1972: long and low, deep eaves, a band of slump block or used brick under the front window
      P.roof.pitch = Math.min(P.roof.pitch, 0.25 + h(1) * 0.07); P.roof.over = Math.max(P.roof.over, 0.65 + h(2) * 0.25); if (P.roof.mat === 'clay') P.roof.mat = 'shingle'; if (!P.wains && h(3) < 0.5) P.wains = { h: 0.75 + h(4) * 0.2, skin: pick(h(5), [['brick_wash', 24], ['brick_mixed', 26], ['stone_ledgestone', 26], ['stone_sand', 24]]) }; }
    return; }
  if (P.type === TYPE.apartment || P.type === TYPE.row) { flats(P, x, z, h); return; }
  if (P.type === TYPE.civic || P.type === TYPE.hall) { const i = groupOf(CAMPUS, x, z); if (i >= 0) school(P, i, h); return; }
  if (P.type !== TYPE.strip && P.type !== TYPE.shop) return;
  const R = P.roof;
  if (oldTown(x, z)) { P.skin = pick(h(1), [['siding_board_batten', 34], ['siding_lap', 26], ['brick', 16], ['planks_peeling', 14], ['stucco_aged', 10]]); if (/^(siding|planks)/.test(P.skin)) { P.wall = 1; P.wallHex = COTTAGE[Math.floor(h(2) * COTTAGE.length)]; } P.mansard = 0; P.awning = h(3) < 0.55 ? 'canvas' : 'metal'; P.raised = h(4) < 0.6 ? 1 : P.raised; P.cornice = true; P.wains = null; return; }
  if (!shopRow(x, z)) return;
  switch (kindAt(x, z)) {
    case 'arcade': P.mansard = 1.5 + h(1) * 0.4; P.awning = null; P.cornice = false; P.wall = 1; P.skin = pick(h(2), [['stucco_lace', 40], ['plaster_smooth', 30], ['stucco_sand', 30]]); P.wallHex = OCHRE[Math.floor(h(3) * 6)]; P.raised = S.L > 34 ? 1 : 0; break;
    case 'mansard': P.mansard = 1.7; P.awning = null; P.cornice = false; P.raised = 0; P.wall = 1; P.skin = pick(h(1), [['block_slump', 60], ['cmu_painted', 40]]); P.wallHex = [0xb29a78, 0xa88d6a, 0xc2ab88][Math.floor(h(2) * 3)]; break;
    case 'box': P.mansard = 0; P.cornice = true; P.raised = S.L > 26 ? 1 : 0; P.awning = h(1) < 0.7 ? 'canvas' : 'metal'; P.wall = 1; P.skin = 'stucco_sand'; P.wallHex = [0xd9b48a, 0xc9a07a, 0xe2cfa6, 0xcf9a76][Math.floor(h(2) * 4)]; P.wains = { h: 0.8, skin: 'stone_ledgestone' }; break;
    case 'sixties': P.mansard = 0; P.cornice = false; P.raised = 0; P.awning = 'metal'; P.wall = 2; P.skin = BRICKS[Math.floor(h(1) * 4)]; if (R.form === 'flat') { R.parapet = 0.35; } P.wallHex = -1; break;
    case 'timber': P.mansard = 0; P.cornice = false; P.raised = h(1) < 0.6 ? 1 : 0; P.awning = 'metal'; P.wall = 1; P.skin = pick(h(2), [['cedar', 45], ['planks_black', 25], ['metal_corrugated', 30]]); P.wallHex = P.skin === 'cedar' ? 0xb98a5c : 0x54585a; P.wains = null; break;
    default: P.mansard = 0; P.cornice = h(1) < 0.4; P.raised = 0; P.awning = h(2) < 0.5 ? 'metal' : null; P.wall = 1; P.skin = 'cmu_painted'; P.wallHex = [0xcabb9a, 0xd8d0ba, 0xb9b4a0, 0x9fae9f][Math.floor(h(3) * 4)]; } }

// ---- what grows there: planting.js
export { plants } from './planting.js';
