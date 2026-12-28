// Poway High School, laid out: every building room by room, true to its real footprint and roof heights.
//
// Footprints come from OpenStreetMap, roof and floor levels from the 2024 USGS lidar, the grounds from the county's
// aerial photo (tools/phs/data). What's inside is made up: real plans of a school aren't published, and don't belong in
// a game. Frame: metres squared to the campus (u east along the buildings, v south), turned THETA from true north;
// levels are lidar metres above the sea (src/campus/index.js fits them to the game's ground).
//
// A building is a grid of named cells: `cols` widths from u0, `rows` depths from v0, `map` the room in each cell (a name
// in several cells is one room; '.' is outside). `poly` adds rooms that aren't rectangles. From that, layout() works out
// everything else: which walls are outside, which part two rooms, where doors and windows go, what stops you.
export const THETA = 1.5384086855816903 * Math.PI / 180;
export const T_OUT = 0.26, T_IN = 0.14; // wall thicknesses

// room types: what they're for decides doors, windows and furniture (src/campus/rooms.js)
//   win: [sill, head, share of the wall that's glass]   out: a door of its own to the outside   w: its width
export const TYPE = {
  class: { win: [0.95, 2.45, 0.62], out: 1, w: 1.0 }, lab: { win: [1.25, 2.45, 0.55], out: 1, w: 1.0 }, comp: { win: [1.25, 2.45, 0.5], out: 1, w: 1.0 }, art: { win: [0.8, 2.7, 0.75], out: 1, w: 1.9 },
  shop: { win: [2.2, 3.1, 0.6], out: 1, w: 3.6, roll: 1 }, music: { win: [1.9, 2.7, 0.4], out: 1, w: 1.9 }, dance: { win: [2.0, 2.9, 0.6], out: 1, w: 1.9 }, weights: { win: [1.2, 2.8, 0.6], out: 1, w: 1.9 },
  gym: { win: null, out: 2, w: 1.9 }, lockers: { win: null, out: 1, w: 1.0 }, cafe: { win: [0.5, 3.0, 0.85], out: 3, w: 1.9 }, kitchen: { win: [1.4, 2.3, 0.3], out: 1, w: 1.0 },
  library: { win: [0.7, 3.0, 0.8], out: 1, w: 1.9 }, office: { win: [0.95, 2.4, 0.6], out: 0 }, reception: { win: [0.3, 2.7, 0.8], out: 1, w: 1.9 }, staff: { win: [0.95, 2.4, 0.5], out: 0 }, meeting: { win: [0.95, 2.4, 0.6], out: 0 },
  boys: { win: [2.05, 2.5, 0.3], out: 1, w: 1.0, single: 1 }, girls: { win: [2.05, 2.5, 0.3], out: 1, w: 1.0, single: 1 }, store: { win: null, out: 0 }, plant: { win: null, out: 1, w: 1.0 },
  hall: { win: null, out: 9, w: 1.9 }, lobby: { win: [0.15, 3.4, 0.92], out: 3, w: 1.9 }, house: { win: null, out: 0 }, stage: { win: null, out: 0 }, back: { win: null, out: 1, w: 2.6, roll: 1 }, stairs: { win: [0.9, 2.6, 0.5], out: 1, w: 1.0 }, terrace: { win: null, out: 0, open: 1 },
};

const rep = (n, v) => Array(n).fill(v), flip = f => { const o = []; for (let i = f.length - 2; i >= 0; i -= 2) o.push(f[i], f[i + 1]); return o; };
const HOUSE = Array.from({ length: 13 }, (_, i) => i < 11 ? [i, i + 1 / 3, i + 2 / 3] : [i]).flat().map(i => { const t = -Math.PI / 2 + i / 12 * Math.PI; return [340 + Math.cos(t) * 13.5, -105.45 + Math.sin(t) * 13.15]; }).flat(); // the auditorium's round back wall, north to south, in pieces of a metre (all but the last, which has the lobby's doors in it)
// the lobby's glass front: a circle through its two ends and its middle, in lengths of three metres
const CURVE = (() => { const [[ax, ay], [bx, by], [cx, cy]] = [[369.9, -112.9], [360.8, -93.8], [348.1, -83.4]], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), q = [ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy], u = (q[0] * (by - cy) + q[1] * (cy - ay) + q[2] * (ay - by)) / d, v = (q[0] * (cx - bx) + q[1] * (ax - cx) + q[2] * (bx - ax)) / d, r = Math.hypot(ax - u, ay - v), a = Math.atan2(ay - v, ax - u), e = Math.atan2(cy - v, cx - u); return Array.from({ length: 11 }, (_, i) => { const t = a + (e - a) * (i + 1) / 12; return [u + Math.cos(t) * r, v + Math.sin(t) * r]; }).flat(); })();
const BAY = [182.6, -203.4, 184.6, -203.4, 189.2, -198.4, 188.6, -194.4, 184.8, -191, 182.6, -191];
export const BUILDINGS = [
  { id: 'A', name: 'Administration', y: 244.25, u0: 329.4, v0: -301.6, cols: [7.6, 2.6, 5.6, 4.0], rows: [5.1, 5.5, 5, 5, 6, 5, 5, 6, 8], ceil: 2.75, top: 3.45,
    map: [['A101', 'hall', 'A110', '.'], ['A101', 'hall', 'A110', 'A110'], ['A102', 'hall', 'A111', 'A111'], ['A103', 'hall', 'A112', 'A112'], ['boys', 'hall', 'A113', 'A113'], ['girls', 'hall', 'A114', 'A114'], ['A104', 'hall', 'A115', 'A115'], ['A105', 'hall', 'A116', 'A116'], ['front', 'front', 'front', 'front']],
    types: { A101: 'staff', A102: 'store', A103: 'office', A104: 'office', A105: 'office', A110: 'meeting', A111: 'office', A112: 'office', A113: 'office', A114: 'office', A115: 'office', A116: 'office', front: 'reception' } },
  { id: 'L', name: 'Counseling', y: 244.35, u0: 331.5, v0: -242.75, cols: [10.4, 3, 15.8], rows: [8.5, 8.5, 8.5, 8.5], ceil: 3.0, top: 4.2, shy: [1, 0], // (its street side is a painted wall: src/campus/signs.js)
    map: [['L1', 'hall', 'L4'], ['L2', 'hall', 'L4'], ['L3', 'hall', 'L5'], ['desk', 'desk', 'L5']],
    types: { L1: 'office', L2: 'office', L3: 'meeting', L4: 'comp', L5: 'class', desk: 'reception' } },
  { id: 'B', name: 'Mathematics', y: 244.2, u0: 329.3, v0: -200.3, cols: [12, 12], rows: [10, 10, 10, 7, 10, 10, 10], ceil: 2.75, top: 3.45,
    map: [['B1', 'B7'], ['B2', 'B8'], ['B3', 'B9'], ['boys', 'girls'], ['B4', 'B10'], ['B5', 'B11'], ['B6', 'B12']], all: 'class' },
  { id: 'C', name: 'Science', y: 244.25, u0: 297.2, v0: -192.65, cols: [10.4, 4.2, 10.4], rows: [11, 11, 7.2, 11, 11.0, 8.05], ceil: 3.0, top: 4.6,
    map: [['C1', 'hall', 'C6'], ['C2', 'hall', 'C7'], ['boys', 'hall', 'girls'], ['C3', 'hall', 'C8'], ['C4', 'hall', 'C9'], ['.', 'C5', 'C5']], cut: 1,
    types: { C1: 'lab', C2: 'lab', C3: 'lab', C4: 'lab', C5: 'class', C6: 'lab', C7: 'lab', C8: 'lab', C9: 'lab' } },
  { id: 'D', name: 'English', y: 244.25, u0: 254.35, v0: -183, cols: [12.3, 3.2, 4.2, 12.3], rows: rep(5, 10.12), ceil: 3.0, top: 4.6,
    map: [['D1', 'hall', 'work', 'D6'], ['D2', 'hall', 'boys', 'D7'], ['D3', 'hall', 'girls', 'D8'], ['D4', 'hall', 'plant', 'D9'], ['D5', 'hall', 'books', 'D10']], all: 'class', types: { work: 'staff', plant: 'plant', books: 'store' } },
  { id: 'E', name: 'History', y: 244.3, u0: 217.4, v0: -182.95, cols: [12.3, 4.2, 3.2, 12.3], rows: rep(5, 10.12), ceil: 3.0, top: 4.6,
    map: [['E1', 'work', 'hall', 'E6'], ['E2', 'boys', 'hall', 'E7'], ['E3', 'girls', 'hall', 'E8'], ['E4', 'plant', 'hall', 'E9'], ['E5', 'books', 'hall', 'E10']], all: 'class', types: { work: 'staff', plant: 'plant', books: 'store' } },
  { id: 'F', name: 'Visual arts', y: 244.25, u0: 216.1, v0: -218.8, cols: [11, 11, 11.4], rows: [12.8, 4.8, 12.8], ceil: 3.4, top: 4.5,
    map: [['F1', 'F2', 'F3'], ['hall', 'hall', 'hall'], ['F4', 'store', 'F5']], all: 'art', types: { store: 'store', F2: 'comp' } },
  { id: 'J', name: 'Engineering', y: 244.25, u0: 254.35, v0: -219, cols: [11.3, 11.3, 11.4], rows: [12.8, 4.8, 12.8], ceil: 3.2, top: 4.6,
    map: [['J1', 'J2', 'J3'], ['hall', 'hall', 'hall'], ['J4', 'J5', 'J6']], all: 'comp', types: { J3: 'lab', J4: 'class' } },
  { id: 'H', name: 'World languages', y: 244.25, u0: 222.5, v0: -255.65, cols: [10.4, 10.4, 10.4, 6.6, 7.1, 10.4, 10.4], rows: [11.85, 11.85], ceil: 2.75, top: 3.5,
    map: [['H1', 'H2', 'H3', 'boys', 'work', 'H4', 'H5'], ['H6', 'H7', 'H8', 'girls', 'work', 'H9', 'H10']], all: 'class', types: { work: 'staff' } },
  { id: 'K', name: 'Student union', y: 243.55, u0: 271.8, v0: -319.1, cols: [9.6, 6.7, 14.3, 12.8, 7.3], rows: [8, 9.7, 8, 7.4, 10.7, 15.8], ceil: 3.6, top: 5.4,
    map: [['asb', 'asb', 'kitchen', 'kitchen', '.'], ['asb', 'asb', 'kitchen', 'kitchen', 'cold'], ['shopk', 'shopk', 'kitchen', 'kitchen', 'dock'], ['.', 'serve', 'serve', 'serve', 'dock'], ['.', '.', 'cafe', 'cafe', 'cafe'], ['.', '.', 'cafe', 'cafe', 'cafe']], cut: 1,
    types: { asb: 'meeting', kitchen: 'kitchen', cold: 'store', shopk: 'reception', dock: 'store', serve: 'hall', cafe: 'cafe' }, links: [['kitchen', 'cold'], ['kitchen', 'dock'], ['serve', 'cafe', 6]],
    poly: { foyer: ['hall', [281.4, -333.5, 284.3, -333.5, 291.7, -330.2, 291.7, -319.1, 281.4, -319.1]] } },
  { id: 'G', name: 'Gymnasium', y: 243.1, u0: 212.6, v0: -341.9, cols: [9.6, 8.8, 3.7, 5.7, 3.3, 19.4, 2.6], rows: [5.6, 11.6, 11.5, 11.6, 5.2, 11.9], ceil: 3.0, top: 3.8,
    map: [['team', 'team', 'gear', 'gear', '.', '.', '.'], ['blk', 'blk', 'hall', 'court', 'court', 'court', 'court'], ['train', 'laundry', 'hall', 'court', 'court', 'court', 'court'], ['glk', 'glk', 'hall', 'court', 'court', 'court', 'court'], ['coach', 'film', 'hall', 'lobbyg', 'lobbyg', 'lobbyg', '.'], ['coach', 'film', 'hall', 'trophy', 'trophy', '.', '.']],
    types: { team: 'lockers', gear: 'store', blk: 'lockers', glk: 'lockers', train: 'weights', laundry: 'store', coach: 'office', film: 'class', court: 'gym', lobbyg: 'lobby', trophy: 'meeting' }, high: { court: [8.0, 9.4] }, links: [['team', 'gear', 1.9]] },
  { id: 'P', name: 'Pool house', y: 242.95, u0: 165.6, v0: -290.1, cols: [4.6, 6.7], rows: [6.0, 5.8, 5.8], ceil: 2.5, top: 3.0,
    map: [['boys', 'pumps'], ['girls', 'pumps'], ['.', 'guard']], types: { pumps: 'plant', guard: 'office' } },
  { id: 'U', name: 'Health and dance', y: 242.8, u0: 214.7, v0: -371.7, cols: [10.4, 10.4, 12.7], rows: [18], ceil: 3.4, top: 4.8, map: [['U1', 'U2', 'U3']], types: { U1: 'class', U2: 'class', U3: 'dance' }, high: { U3: [4.6, 7.2] } },
  { id: 'W', name: 'Strength and wrestling', y: 242.4, u0: 141.2, v0: -353.5, cols: [11, 14, 12.7, 3.8, 5.2], rows: [4.9, 3.4, 13.5, 3.5], ceil: 3.4, top: 4.4,
    map: [['W1', 'boys', 'girls', '.', '.'], ['W1', 'boys', 'girls', 'mats', '.'], ['W1', 'W2', 'W3', 'W3', 'W3'], ['.', 'W2', 'W3', 'W3', 'W3']], types: { W1: 'class', W2: 'weights', W3: 'dance', mats: 'store' }, high: { W2: [5.2, 6.2], W3: [5.2, 6.2] }, links: [['mats', 'W3', 1.9]] },
  // the two-storey building on the west side, its two roof terraces, the shops at its north end and the wing to the patio
  { id: 'N', name: 'Library and commons', y: 245.05, u0: 127.2, v0: -257, cols: [6.2, 2.8, 6.2, 6.6, 3.6], rows: [7.4, 7.4, 11.6, 9.2, 9.4, 7, 9.8, 12.2], ceil: 3.2, top: 8.4, floors: 2, fh: 4.05, win: { class: [0.8, 2.75, 0.84], lab: [1.0, 2.75, 0.8], library: [0.5, 3.0, 0.92] },
    map: [['N101', 'hall', 'N111', 'N111', 'N111'], ['N101', 'hall', 'N111', 'N111', 'N111'], ['N102', 'hall', 'N112', 'N112', 'N112'], ['N103', 'hall', 'st1', 'media', 'media'], ['N104', 'hall', 'lib', 'lib', 'lib'], ['boys', 'hall', 'lib', 'lib', 'lib'], ['girls', 'hall', 'lib', 'lib', 'lib'], ['N105', 'hall', 'lib', 'lib', 'lib']],
    map2: [['N201', 'hall2', 'N211', 'N211', 'N211'], ['N201', 'hall2', 'N211', 'N211', 'N211'], ['N202', 'hall2', 'N212', 'ter1', 'ter1'], ['N203', 'hall2', 'st1b', 'N213', 'ter3'], ['N204', 'hall2', 'N214', 'N214', 'ter3'], ['boys2', 'hall2', 'N215', 'ter2', 'ter2'], ['girls2', 'hall2', 'N215', 'ter2', 'ter2'], ['N205', 'hall2', 'N216', 'N216', 'N216']],
    // doors that go where the plan's own rules wouldn't put them: [room, the wall's u or v, where along it, width, kind]; `at`: where a terrace's door stands
    ext: [['ter3', 'u', 152.6, -220.2, 12.8, 'gap'], ['ter2', 'u', 152.6, -201.2, 2.2, 'gap'], ['N216', 'u', 152.6, -187.2, 1.0, 'door']], at: { 'ter3|N214': -213.6, 'ter3|N213': -224.6 },
    types: { N101: 'class', N102: 'class', N103: 'class', N104: 'class', N105: 'office', N111: 'class', N112: 'lab', st1: 'stairs', media: 'meeting', lib: 'library', N201: 'class', N202: 'class', N203: 'class', N204: 'class', N205: 'staff', N211: 'class', N212: 'class', N213: 'comp', N214: 'class', N215: 'class', N216: 'class', st1b: 'stairs', ter1: 'terrace', ter2: 'terrace', ter3: 'terrace', hall2: 'hall', boys2: 'boys', girls2: 'girls' } },
  { id: 'S', name: 'Career shops', y: 245.0, u0: 121.1, v0: -286.6, cols: [13, 12.9, 6.0], rows: [5.2, 23.0, 1.4], ceil: 3.7, top: 4.6,
    map: [['S1', 'S2', '.'], ['S1', 'S2', 'S3'], ['S1', 'S2', '.']], types: { S1: 'shop', S2: 'shop', S3: 'store' }, links: [['S2', 'S3']] },
  { id: 'R', name: 'Patio wing', y: 245.05, u0: 153.2, v0: -213.1, cols: [9.2, 9.0, 11.2], rows: [10.4, 3.0, 10.4], ceil: 3.2, top: 8.4, floors: 2, fh: 4.05, win: { class: [0.8, 2.75, 0.84], lab: [1.0, 2.75, 0.8], meeting: [0.6, 2.85, 0.94] }, shy: [-1, 0],
    ext: [['R201', 'v', -213.1, 155.3, 1.0, 'door'], ['hall2', 'u', 153.2, -201.2, 1.9, 'door']], poly: { bay1: ['meeting', BAY], bay2: ['meeting', BAY, null, 1] }, // (the six-sided end; `shy`: no doors or windows on that side, N stands right against it)
    map: [['R101', 'R102', 'st2'], ['hall', 'hall', 'hall'], ['R103', 'R104', 'R105']], map2: [['R201', 'R202', 'st2b'], ['hall2', 'hall2', 'hall2'], ['R203', 'R204', 'R205']], all: 'class', types: { st2: 'stairs', st2b: 'stairs', hall2: 'hall', R102: 'lab', R202: 'lab' } },
  { id: 'M', name: 'Music and drama', y: 245.0, u0: 185.1, v0: -184.1, cols: [11.4, 3.0, 8.7], rows: [9.2, 9.0, 8.9], ceil: 4.6, top: 8.2,
    map: [['M1', 'hall', 'M2'], ['M1', 'hall', 'M3'], ['M4', 'hall', 'M4b']], types: { M1: 'music', M2: 'office', M3: 'store', M4: 'music', M4b: 'staff' } },
  { id: 'Q', name: 'Reading rooms', y: 245.05, ceil: 4.2, top: 7.0, u0: 172.2, v0: -151.4, cols: [24.2], rows: [17.3], map: [['Q3']], types: { Q3: 'music' },
    poly: { Q1: ['library', [134.1, -179.6, 146.7, -177.0, 156.0, -170.0, 158.9, -167.3, 152.7, -161.8, 147.3, -155.5, 145.7, -151.9, 143.0, -153.5, 135.1, -161.4, 134.0, -166]],
      Q2: ['dance', [147.1, -150.4, 153.9, -154.3, 157.1, -157.5, 160.3, -163.8, 163.0, -162.8, 172.2, -154.6, 172.2, -134.1, 160.5, -134.1, 160.1, -139.9, 157.3, -139.8]] } },
  // the performing arts center: loading yard, scene shop, stage under its fly tower, the house with its curved back wall, the lobby round it
  { id: 'T', name: 'Performing arts center', y: 247, graded: true, deep: 2.4, u0: 273.5, v0: -117.9, cols: [7, 12.8, 11.7, 16.5], rows: [12.1, 13.5], ceil: 3.0, top: 3.5, out: { lobby: 1 }, glass: 0.35, // (glass: windows only in walls that look this far east)
    ext: [['lobby', 'uv', [348.1, -81.5], 0, 1.9, 'door'], ['lobby', 'uv', [364.6, -99.5], 0, 1.9, 'door'], ['lobby', 'uv', [357.6, -90.4], 0, 1.9, 'door']],
    map: [['dress', 'scene', 'wings', 'stage'], ['.', '.', 'wings', 'stage']], types: { dress: 'staff', scene: 'back', wings: 'back', stage: 'stage' },
    high: { scene: [7.6, 8.2], wings: [7.6, 8.2], stage: [18, 20] },
    poly: { house: ['house', [...HOUSE, 321.5, -92.3, 321.5, -118.6], [13, 14.9]],
      lobby: ['lobby', [321.5, -92.3, ...flip(HOUSE).slice(0, 52), 351.3, -117.2, 360.5, -117.2, 360.4, -112.9, 369.9, -112.9, ...CURVE, 348.1, -83.4, 348.1, -79.6, 325.1, -79.7, 325.1, -86.9, 321.5, -86.9], [8.2, 9.3]],
      green: ['meeting', [273.1, -92.3, 273.1, -85.7, 284.3, -81.9, 295, -80.6, 295, -92.3], [3.0, 3.5]], costume: ['staff', [295, -92.3, 295, -80.6, 317.8, -79.7, 317.8, -86.9, 321.5, -86.9, 321.5, -92.3], [3.0, 3.5]] }, links: [['stage', 'house', 13.5], ['house', 'lobby', 1.9], ['wings', 'stage', 6], ['wings', 'scene', 3], ['wings', 'costume', 1.9], ['costume', 'green', 1.9], ['costume', 'lobby', 1.9], ['scene', 'dress', 1.0]] },
];

const R2 = v => Math.round(v * 100) / 100;
export const area = p => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
export const inside = (u, v, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > v) !== (p[j + 1] > v) && u < (p[j] - p[i]) * (v - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }

// a building's rooms, walls and openings
//   rooms: [{ id, type, fl, y (its floor), h (its ceiling over it), top (its roof), ring (anticlockwise seen from above), rect }]
//   walls: [{ a: [u, v], t: [tu, tv], n: [nu, nv] (out of `left`), len, left, right (rooms or null: outdoors), y0, y1, holes }]
//     holes: [{ s0, s1, y0, y1, k: 'door' | 'win' | 'open' | 'roll', id }] along the wall, heights over the floor
export function layout(b) {
  if (b.done) return b.done; const rooms = [], by = new Map();
  const add = (id, type, fl, ring, hi, rect) => { if (area(ring) < 0) { const r = []; for (let i = ring.length - 2; i >= 0; i -= 2) r.push(ring[i], ring[i + 1]); ring = r; }
    const h = hi ? hi[0] : b.ceil, top = hi ? hi[1] : type === 'terrace' ? b.fh * fl : b.floors === 2 && fl === 0 ? b.fh : b.top, r = { id, type, fl, y: fl * (b.fh || 0), h, top, ring: ring.map(R2), rect, seed: hash(b.id + id), b }; rooms.push(r); by.set(id, r); };
  for (const [fl, map] of [[0, b.map], [1, b.map2]]) { if (!map) continue; const box = new Map();
    let v = b.v0; map.forEach((row, j) => { let u = b.u0; row.forEach((id, i) => { if (id !== '.') { const q = box.get(id), c = [u, v, u + b.cols[i], v + b.rows[j]]; if (!q) box.set(id, c); else { q[0] = Math.min(q[0], c[0]); q[1] = Math.min(q[1], c[1]); q[2] = Math.max(q[2], c[2]); q[3] = Math.max(q[3], c[3]); } } u += b.cols[i]; }); v += b.rows[j]; });
    for (const [id, q] of box) { const t = (b.types && b.types[id]) || (TYPE[id] ? id : b.all); if (!TYPE[t]) throw new Error('campus: ' + b.id + ' ' + id + ' has no type'); add(id, t, fl, [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]], b.high && b.high[id], q); } }
  for (const [id, [t, ring, hi, fl = 0]] of Object.entries(b.poly || {})) add(id, t, fl, ring.slice(), hi, null);
  // every edge of every room on the line it lies on; along each line, what's on either side of each stretch
  const lines = new Map();
  for (const r of rooms) for (let i = 0, n = r.ring.length; i < n; i += 2) {
    const au = r.ring[i], av = r.ring[i + 1], bu = r.ring[(i + 2) % n], bv = r.ring[(i + 3) % n], L = Math.hypot(bu - au, bv - av); if (L < 0.02) continue;
    let tu = (bu - au) / L, tv = (bv - av) / L, fwd = 1; if (tu < -1e-6 || (Math.abs(tu) <= 1e-6 && tv < 0)) { tu = -tu; tv = -tv; fwd = 0; }
    const d = au * tv - av * tu, k = r.fl + '|' + Math.round(Math.atan2(tv, tu) * 200) + '|'; let ln = null; for (const e of [0, -1, 1]) { const q = lines.get(k + (Math.round(d * 5) + e)); if (q && Math.abs(q.d - d) < 0.12) { ln = q; break; } }
    if (!ln) lines.set(k + Math.round(d * 5), ln = { fl: r.fl, tu, tv, d, e: [] }); const s0 = au * tu + av * tv, s1 = bu * tu + bv * tv; ln.e.push({ s0: Math.min(s0, s1), s1: Math.max(s0, s1), r, fwd });
  }
  const walls = [];
  for (const ln of lines.values()) { const cut = [...new Set(ln.e.flatMap(e => [R2(e.s0), R2(e.s1)]))].sort((p, q) => p - q); let cur = null;
    for (let i = 0; i + 1 < cut.length; i++) { const m = (cut[i] + cut[i + 1]) / 2; if (cut[i + 1] - cut[i] < 0.05) continue; let P = null, Q = null; for (const e of ln.e) if (e.s0 < m && e.s1 > m) { if (e.fwd) P = e.r; else Q = e.r; } // P: the room whose ring runs along the line's way
      if (!P && !Q) { cur = null; continue; } if (cur && cur.P === P && cur.Q === Q && Math.abs(cur.s1 - cut[i]) < 0.06) { cur.s1 = cut[i + 1]; continue; }
      cur = { P, Q, s0: cut[i], s1: cut[i + 1], ln }; walls.push(cur); } }
  // anticlockwise in (u, v) with v down: the room lies to the right of its edge's way seen on a map with v up; n points out of it
  const W = walls.map(w => { const { ln } = w, left = w.P || w.Q, sg = w.P ? 1 : -1, a = [ln.tu * w.s0 + ln.tv * ln.d, ln.tv * w.s0 - ln.tu * ln.d]; return { a, t: [ln.tu, ln.tv], n: [ln.tv * sg, -ln.tu * sg], len: w.s1 - w.s0, left, right: w.P ? w.Q : null, fl: ln.fl, holes: [], b }; }).filter(w => !(w.right && w.left.type === 'terrace' && w.right.type === 'terrace')); // (nothing stands between two terraces)
  open(b, rooms, by, W); return (b.done = { rooms, by, walls: W });
}
const free = (w, s0, s1, m = 0.25) => s0 > 0.3 && s1 < w.len - 0.3 && !w.holes.some(h => s0 < h.s1 + m && s1 > h.s0 - m);
function put(w, s, width, k, y0, y1) { const s0 = s - width / 2, s1 = s + width / 2; if (!free(w, s0, s1)) return null; const h = { s0, s1, y0, y1, k }; w.holes.push(h); return h; }
function open(b, rooms, by, W) {
  const DH = 2.13, between = (p, q) => W.filter(w => (w.left === p && w.right === q) || (w.left === q && w.right === p)).sort((x, y) => y.len - x.len);
  // what the plan asks for
  for (const [p, q, w = 1.0] of b.links || []) { const c = between(by.get(p), by.get(q))[0]; if (!c) throw new Error(`campus: ${b.id} ${p} and ${q} don't meet`); const g = Math.min(w, c.len - 0.8), h = p === 'stage' ? 7.2 : g > 2.4 ? 3.0 : DH; put(c, c.len / 2, g, g > 2.4 ? 'open' : 'door', 0, h); }
  for (const [id, ax, at, mid, width, k] of b.ext || []) { if (ax === 'uv') { let best = null, s = 0; for (const w of W) { if (w.left !== by.get(id) || w.right || w.len < width + 0.7) continue; const t = (at[0] - w.a[0]) * w.t[0] + (at[1] - w.a[1]) * w.t[1], d = Math.hypot(w.a[0] + w.t[0] * w.len / 2 - at[0], w.a[1] + w.t[1] * w.len / 2 - at[1]); if (t > 0 && t < w.len && (!best || d < s)) { best = w; s = d; } } if (!best || !put(best, best.len / 2, width, k, 0, DH)) throw new Error(`campus: ${b.id} ${id} has no wall there`); continue; } const i = ax === 'u' ? 0 : 1, r = by.get(id), w = W.find(w => w.left === r && !w.right && Math.abs(w.t[i]) < 0.01 && Math.abs(w.a[i] - at) < 0.2 && (mid - w.a[1 - i]) * w.t[1 - i] > 0 && (mid - w.a[1 - i]) * w.t[1 - i] < w.len); if (!w || !put(w, (mid - w.a[1 - i]) * w.t[1 - i], width, k, 0, k === 'gap' ? 9 : DH)) throw new Error(`campus: ${b.id} ${id} has no wall there`); }
  // a stair hall and its upper landing, a hall and every room along it, the terraces
  const HALL = new Set(['hall', 'lobby', 'reception', 'stairs']), hallish = r => r && HALL.has(r.type);
  for (const r of rooms) { if (r.type === 'hall' || r.type === 'stage' || r.type === 'house') continue; const linked = (b.links || []).some(l => l[0] === r.id || l[1] === r.id); if (linked && r.type !== 'lobby') continue;
    const c = W.filter(w => (w.left === r && hallish(w.right)) || (w.right === r && hallish(w.left))).filter(w => w.len > 1.7).sort((x, y) => (y.left.type === 'hall' || (y.right && y.right.type === 'hall')) - (x.left.type === 'hall' || (x.right && x.right.type === 'hall')) || y.len - x.len);
    if (r.type === 'terrace') { for (const w of W.filter(w => (w.left === r) !== (w.right === r) && w.right && w.len > 2.4)) { const at = b.at && b.at[r.id + '|' + (w.left === r ? w.right : w.left).id], i = Math.abs(w.t[0]) > 0.5 ? 0 : 1; put(w, at === undefined ? w.len / 2 : (at - w.a[i]) * w.t[i], 1.9, 'door', 0, DH); } continue; }
    if (c[0]) { const wide = r.type === 'reception' || r.type === 'gym' || r.type === 'cafe' || r.type === 'library' || r.type === 'lobby' || r.type === 'dance'; const w = c[0], g = wide && w.len > 2.8 ? 1.9 : 1.0; put(w, w.len > 5 ? (r.seed < 0.5 ? 1.35 : w.len - 1.35) : w.len / 2, g, 'door', 0, DH); } }
  // halls meet
  for (const w of W) if (w.right && w.left.type === 'hall' && w.right.type === 'hall' && w.len > 2.2) put(w, w.len / 2, 1.9, 'open', 0, 2.4);
  // doors to the outside, then glass in what's left; a room still without one gets the best wall it has
  const shut = r => !W.some(w => (w.left === r || w.right === r) && w.holes.length), own = r => W.filter(w => (w.left === r || w.right === r) && w.len > 1.7).sort((x, y) => !!x.right - !!y.right || y.len - x.len);
  for (const r of rooms) if (shut(r) && !(TYPE[r.type].out && r.fl === 0 && W.some(w => w.left === r && !w.right && w.len > 2))) { const w = own(r).filter(w => r.fl === 0 || w.right)[0]; if (w) put(w, w.len < 4 ? w.len / 2 : 1.35, 1.0, 'door', 0, DH); }
  for (const r of rooms) { const T = TYPE[r.type], ext = W.filter(w => w.left === r && !w.right && !(b.shy && w.n[0] * b.shy[0] + w.n[1] * b.shy[1] > 0.9)).sort((x, y) => y.len - x.len); if (!ext.length) continue;
    if (r.fl === 0 && T.out) { let n = (b.out && b.out[r.type]) ?? T.out, H = T.roll ? 3.2 : DH; const seen = r.type === 'hall' ? ext.filter(w => w.len < 5) : ext; if (r.type === 'hall') n = seen.length;
      for (const w of seen) { if (n <= 0) break; if (w.len < T.w + 0.7) continue; const s = r.type === 'hall' || r.type === 'cafe' || r.type === 'lobby' || r.type === 'reception' || T.roll ? w.len / 2 : r.seed < 0.5 ? 0.45 + T.w / 2 : w.len - 0.45 - T.w / 2; if (put(w, s, T.w, T.roll ? 'roll' : 'door', 0, Math.min(H, r.h - 0.2))) { n--; if (T.roll) put(w, w.len / 2 + T.w / 2 + 1.4, 1.0, 'door', 0, DH); } } }
    if (T.win) for (const w of ext) windows(r, w, (b.win && b.win[r.type]) || T.win); }
}
function windows(r, w, [sill, head, share]) { // even panes in each clear stretch of wall
  if (r.b.glass !== undefined) { if (w.n[0] < r.b.glass) return; const top = r.h - 0.55, D = w.holes.filter(h => h.k === 'door').sort((a, b) => a.s0 - b.s0); let s = 0.05; // a glass wall, floor to soffit, over its doors too
    for (const d of [...D, { s0: w.len - 0.05, s1: w.len - 0.05 }]) { if (d.s0 > s + 0.1) w.holes.push({ s0: s, s1: d.s0, y0: 0.1, y1: top, k: 'win', wall: 1 }); if (d.y1) w.holes.push({ s0: d.s0, s1: d.s1, y0: d.y1, y1: top, k: 'win', wall: 1 }); s = d.s1; } w.holes.sort((a, b) => a.s0 - b.s0 || a.y0 - b.y0); return; }
  const big = r.type === 'lobby' || r.type === 'cafe' || r.type === 'reception' || r.type === 'library', step = big ? 2.4 : 1.8, top = Math.min(head * (r.h > 4 && big ? r.h / 3.6 : 1), r.h - 0.25);
  const ds = [{ s0: 0, s1: 0.35 }, ...w.holes.slice().sort((a, b) => a.s0 - b.s0), { s0: w.len - 0.35, s1: w.len }];
  for (let i = 0; i + 1 < ds.length; i++) { const a = ds[i].s1 + 0.3, b = ds[i + 1].s0 - 0.3, L = b - a; if (L < 1.1) continue; const use = Math.min(L, Math.max(1.1, L * share)), n = Math.max(1, Math.round(use / step)), g = use / n, s0 = (a + b) / 2 - use / 2;
    for (let k = 0; k < n; k++) w.holes.push({ s0: s0 + k * g + 0.05, s1: s0 + (k + 1) * g - 0.05, y0: sill, y1: top, k: 'win' }); }
  w.holes.sort((a, b) => a.s0 - b.s0);
}
// what stands on the roofs, from bumps in the lidar: [u, v, length, width, height]
export const UNITS = [[342.0,-179.9,3.0,2.2,1.4],[340.3,-175.5,1.2,0.8,0.9],[343.5,-172.6,2.6,1.9,1.6],[342.1,-165.2,2.5,2.1,1.4],[343.6,-157.9,3.1,2.3,1.4],[342.2,-154.2,2.7,2.3,1.4],[345.1,-147.7,2.0,2.0,1.2],[342.4,-142.4,3.0,2.4,1.4],[343.8,-138.0,3.0,2.0,1.5],[357.9,-241.1,3.6,2.2,1.9],[333.1,-241.1,1.0,1.0,1.3],[333.4,-300.2,1.6,0.9,1.9],[335.9,-287.5,4.2,1.5,1.9],[347.2,-285.1,2.7,2.2,1.1],[337.0,-281.4,2.6,2.3,1.5],[346.3,-271.2,1.2,0.8,0.7],[347.4,-268.8,2.7,2.3,1.3],[346.7,-265.3,3.0,1.0,1.9],[266.5,-243.6,2.6,2.3,1.3],[276.9,-243.7,2.5,2.0,1.3],[256.3,-243.7,2.6,2.2,1.4],[231.5,-242.0,4.2,2.4,1.3],[239.1,-242.1,4.2,2.4,1.4],[245.6,-241.8,2.6,2.2,1.4],[276.9,-240.8,2.7,2.3,1.4],[266.3,-240.6,2.7,2.0,1.3],[256.2,-240.5,2.6,2.3,1.3],[234.1,-190.9,4.2,2.4,1.8],[260.0,-200.3,1.5,1.0,1.7],[261.9,-198.5,2.0,1.0,1.1],[265.3,-198.2,3.5,2.4,1.9],[312.2,-160.0,4.2,2.4,1.9],[313.3,-155.1,2.7,1.6,1.4],[309.8,-153.9,3.7,2.4,1.8],[289.2,-323.3,2.6,2.3,1.6],[283.2,-318.4,2.5,1.1,0.7],[312.4,-317.1,3.5,1.6,1.4],[289.3,-315.1,3.4,2.4,1.7],[300.7,-311.4,2.5,1.5,1.3],[291.6,-308.2,4.2,1.5,1.4],[295.7,-307.5,4.2,2.4,1.4],[301.3,-306.7,4.2,2.4,1.9],[296.7,-301.6,1.0,1.0,1.3],[283.8,-301.0,1.6,1.1,0.7],[316.3,-293.8,2.1,1.5,0.7],[317.8,-291.7,1.6,1.2,0.8],[300.3,-264.4,2.5,1.9,0.7],[142.4,-349.6,2.5,1.0,1.9],[142.8,-346.0,1.5,1.0,0.7],[146.7,-341.2,4.2,2.4,1.1],[142.7,-342.5,1.5,1.0,0.9]];
// solar panels on the roofs, [u0, v0, u1, v1] of each array, read off the county's 2023 aerial: rows running east and west
export const PANELS = {E: [[219.7,-181.2,231.3,-173.7],[240.2,-178.7,248.0,-173.7],[219.8,-173.0,233.3,-160.0],[235.0,-173.0,248.3,-160.0],[219.8,-158.3,225.0,-133.7],[243.3,-158.3,248.3,-134.2]], D: [[257.0,-173.0,270.0,-162.5],[271.7,-173.0,285.3,-162.8],[276.7,-179.2,285.3,-173.7],[257.0,-162.5,261.7,-135.8],[261.7,-162.5,264.2,-155.0],[277.5,-162.5,285.3,-153.0]], C: [[301.2,-189.5,321.2,-181.2],[301.2,-180.5,321.2,-175.3],[316.2,-175.3,321.2,-168.0],[300.3,-161.7,305.3,-153.3],[314.7,-164.7,321.2,-149.5]], F: [[218.8,-215.0,232.2,-206.3],[235.0,-215.0,248.3,-203.8],[243.7,-202.0,248.3,-189.5]], J: [[271.7,-216.3,287.0,-206.3],[268.7,-203.8,287.0,-188.8],[257.5,-191.7,267.5,-189.2]], H: [[224.7,-252.5,253.3,-249.5],[256.2,-252.5,281.3,-249.8],[284.7,-252.0,286.3,-245.3],[226.2,-239.8,251.2,-232.2],[255.5,-239.8,287.8,-232.2]], K: [[303.7,-308.3,317.7,-296.7],[281.7,-297.3,300.0,-278.7],[305.0,-287.8,317.7,-272.5],[300.3,-271.2,321.2,-259.2],[289.3,-265.3,298.0,-259.2]], R: [[155.3,-207.8,176.3,-190.3]], M: [[191.7,-177.5,205.3,-157.5]]};
