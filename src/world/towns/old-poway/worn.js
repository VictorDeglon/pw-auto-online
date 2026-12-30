// The ground as people have worn it, for the painter (src/nature/paint.js): each mark has its cause. P.brush(points, radius, [how much grass, how long, how well, bare dirt], { soft, rag, freq, grit, ring }).
import { ipaiPaint } from './ipai.js';
import { PLAZA_LAWN } from './plaza.js';
import { NIGHT_LAWN, HILL_LAWN } from './nightland.js'; import { PARISH_LAWN } from './parishland.js'; import { MID_LAWN, MID_TURF, ELE_TURF } from './schoolland.js'; import { CHURCH_LAWN } from './churchland.js'; import { LARK_LAWN } from './larkland.js'; import { CANDLE_LAWN } from './candleland.js'; import { ENGIN_LAWN } from './enginland.js'; import { QUAIL_LAWN } from './quailland.js'; import { FAN_LAWN } from './fanland.js'; import { HARE_LAWN } from './hareland.js'; import { MEAD_LAWN } from './meadland.js'; import { POM_LAWN } from './pomland.js'; import { TRADE_LAWN } from './tradeland.js'; import { BELL_LAWN } from './bellland.js';
import MAP from './parkmap.js';
import { STANDS } from './planting.js';
import { LOOP, SPURS } from './rail.js';
import { CREEK } from './green.js';
const inPark = (x, z) => x > -245 && x < -108 && z > -1235 && z < -1040;
export function paint(P) { ipaiPaint(P);
  // the lawns of the plaza by the creek, watered every night and mown on Thursdays
  for (const [r, ...p] of [...PLAZA_LAWN, ...NIGHT_LAWN, ...HILL_LAWN, ...CHURCH_LAWN, ...LARK_LAWN, ...CANDLE_LAWN, ...ENGIN_LAWN, ...QUAIL_LAWN, ...FAN_LAWN, ...HARE_LAWN, ...MEAD_LAWN, ...POM_LAWN, ...TRADE_LAWN, ...BELL_LAWN, ...PARISH_LAWN, ...MID_LAWN, ...MID_TURF, ...ELE_TURF]) P.brush(p, r, [1, 0.1, 0.9, -1], { soft: 0.35, rag: 0.15 });
  // where feet rest: two bare strips by every table, a scuff before every bench, a black ring round the barbecues, wear at the bins
  MAP.tables.forEach(([x, z], i) => { const a = i * 1.7; for (const s of [-1, 1]) P.brush([x - Math.sin(a) * 0.75 * s - Math.cos(a) * 0.7, z - Math.cos(a) * 0.75 * s + Math.sin(a) * 0.7, x - Math.sin(a) * 0.75 * s + Math.cos(a) * 0.7, z - Math.cos(a) * 0.75 * s - Math.sin(a) * 0.7], 0.55, [-0.8, -0.8, -0.5, 0.75], { soft: 0.7, rag: 0.5, grit: 0.35 }); P.brush([x, z], 2.1, [-0.25, -0.5, -0.35, 0.1], { soft: 1, rag: 0.4 }); });
  for (const [x, z] of MAP.benches) P.brush([x, z], 0.95, [-0.7, -0.7, -0.4, 0.6], { soft: 0.8, rag: 0.5, grit: 0.3 });
  for (const [x, z] of MAP.bbq) { P.brush([x, z], 1.35, [-0.9, -0.9, -0.8, 0.85], { soft: 0.5, rag: 0.4 }); P.brush([x, z], 2.4, [-0.3, -0.5, -0.5, 0.2], { soft: 0.9, rag: 0.5, ring: 0.9 }); }
  for (const [x, z] of MAP.bins || []) P.brush([x, z], 0.8, [-0.6, -0.6, -0.3, 0.55], { soft: 0.8, rag: 0.5 });
  // a tap that drips: mud at its foot, the greenest grass in the park round it, a tongue of it down the slope
  for (const [x, z] of MAP.fountains) { P.brush([x, z, x + 1.4, z + 2.2], 1.3, [0.2, 0.7, 1, 0], { soft: 0.9, rag: 0.4 }); P.brush([x, z], 0.6, [-0.7, -0.4, 0.4, 0.7], { soft: 0.6 }); }
  // corners cut: where a path turns sharply people go straight across the inside of it
  for (const [, ...f] of MAP.paths) for (let i = 2; i + 3 < f.length; i += 2) { const a = [f[i] - f[i - 2], f[i + 1] - f[i - 1]], b = [f[i + 2] - f[i], f[i + 3] - f[i + 1]], la = Math.hypot(...a), lb = Math.hypot(...b); if (la < 3.5 || lb < 3.5) continue; const c = (a[0] * b[0] + a[1] * b[1]) / la / lb; if (c > 0.72) continue; const d = Math.min(5, la * 0.5, lb * 0.5); P.brush([f[i] - a[0] / la * d, f[i + 1] - a[1] / la * d, f[i] + b[0] / lb * d, f[i + 1] + b[1] / lb * d], 0.6, [-0.7, -0.8, -0.5, 0.6], { soft: 0.8, rag: 0.5, grit: 0.3 }); }
  // the ways nobody laid: platform to the tables, hall to the bandstand, museum round its back to the bins, bridge to the lawn, barn doors to the turntable end
  for (const [r, ...p] of [[0.55, -133, -1064, -137, -1052, -131, -1046], [0.6, -164, -1118, -174, -1108, -184, -1100], [0.5, -164, -1072, -158, -1076, -154, -1088], [0.55, -183, -1158, -190, -1149, -198, -1143], [0.7, -131, -1159, -128, -1150, -124, -1140], [0.5, -205, -1129, -200, -1140, -191, -1148]]) P.brush(p, r, [-0.7, -0.85, -0.55, 0.62], { soft: 0.75, rag: 0.55, freq: 1.2, grit: 0.35 });
  // along the track: ballast thrown out, oil, the crew keeps it clean: no grass in it, nor for a stride each side
  const L = LOOP.flat(); P.brush([...L, L[0], L[1]], 2.7, [-1, -1, -0.8, 0.7], { soft: 0.25, rag: 0.2, grit: 0.3 }); for (const s of SPURS) P.brush(s.flat(), 2.7, [-1, -1, -0.8, 0.7], { soft: 0.25, rag: 0.2, grit: 0.3 });
  // the creek's banks stay wet: long and dark
  P.brush(CREEK.flat(), 4.2, [0.35, 0.95, 0.75, 0], { soft: 0.7, rag: 0.5, freq: 0.9 });
  // under the big trees: shade, roots and their own litter; the grass gives up toward the trunk
  for (const [, x, z, , r] of STANDS) { if (!inPark(x, z) && !(x > -1330 && x < -1180 && z > 610 && z < 800)) continue; P.brush([x, z], Math.min(5.5, r * 0.85), [-0.5, -0.35, -0.3, 0.22], { soft: 1, rag: 0.4 }); P.brush([x, z], 0.9, [-0.9, -0.7, -0.6, 0.8], { soft: 0.7, rag: 0.4 }); }
  // market mornings: vans on the grass beside the boards, two ruts each
  for (const z of [-1140, -1128, -1096, -1084]) for (const s of [-0.8, 0.8]) P.brush([-113.6, z + s, -109, z + s + 0.6], 0.28, [-0.7, -0.8, -0.4, 0.65], { soft: 0.6, rag: 0.4, grit: 0.2 });
  // Poway Road: a trodden line behind every row of shops, tyres over the corner of a bed, the bare foot of each sign
  for (const [r, ...p] of [[1.6, -3066, 915, -2946, 854], [1.5, -2934, 856, -2888, 848], [1.6, -2866, 846, -2824, 806], [1.5, -738, 503, -737, 422], [1.3, -675, 365, -673, 306], [1.4, -135, 334, -134, 277]]) P.brush(p, r, [-0.7, -0.4, -0.6, 0.55], { soft: 0.7, rag: 0.6, freq: 0.8, grit: 0.35 });
  for (const [x, z] of [[-2985, 960], [-2925, 977], [-2790, 910], [-704, 408.5], [-652, 372.4], [-105.4, 382], [-2630.2, 920]]) P.brush([x, z], 2.4, [-0.5, -0.3, -0.6, 0.35], { soft: 0.8, rag: 0.5, ring: 1.2 });
  // the bus stops' verge, and the short way from the corner to the library and across to the pool
  for (const [r, ...p] of [[0.65, -1008, 478, -1024, 492, -1043, 507], [0.7, -1236, 690, -1250, 672, -1262, 667], [0.6, -604, 660, -622, 668, -646, 676]]) P.brush(p, r, [-0.75, -0.8, -0.5, 0.65], { soft: 0.75, rag: 0.5, grit: 0.3 });
}
