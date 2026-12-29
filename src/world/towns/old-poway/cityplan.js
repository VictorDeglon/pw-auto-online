// City hall's plan, shared by its shells (cityhall.js) and its insides (councilroom.js, cityoffices.js), measured off an aerial photograph and an engineer's pictures of the finished buildings.
// Each building in its own metres: u along its front from the left end as you face it, v in from the front wall's inner face (BACK behind the outer), y up from its floor.
export const BACK = 0.3;
// ---- the council chamber, turned to the drive: a lobby behind an arcade, the high room five bays long with a low aisle either side, closed back rooms
const A = 0.7983, d = [Math.cos(A), Math.sin(A)];
export const COUNCIL = { x: -677.45 + 10.3 * d[1], z: 676.8 - 10.3 * d[0], tx: -d[1], tz: d[0], turn: Math.PI * 1.5 - A, W: 20.6, D: 21.7, H: 9, deep: 31.2 };
export const LOB = { u0: 5.3, u1: 15.3, v1: 8.4, y: 3.2, side: [0.3, 5.1, 1.9, 8.2], high: [5.85, 14.75, 0.55, 7.35, 5.45, 6.9] };
export const CH = { u0: 3.2, u1: 17.7, a: 6.1, b: 14.8, v0: 8.7, v1: 21.7, low: 2.75, eave: 6.0, top: 8.2, bays: 5, mid: 10.45 };
export const bay = (CH.v1 - CH.v0) / CH.bays, bays = Array.from({ length: CH.bays }, (_, i) => CH.v0 + bay * (i + 0.5));
export const hipY = (u, v) => CH.eave + (CH.top - CH.eave) * Math.min(1, Math.max(0, Math.min(u - CH.a, CH.b - u, v - CH.v0, CH.v1 - v)) / ((CH.b - CH.a) / 2));
export const CWIN = { // [its middle, half as wide, from, to]
  clere: bays.map(v => [v, 1.08, 5.22, 5.84]), gable: [7.6, 10.45, 13.3].map(u => [u, 1.2, 5.22, 5.84]), ne: bays.map(v => [v, 1.0, 0.45, 2.5]), sw: [bays[0], bays[4]].map(v => [v, 1.0, 0.45, 2.5]), out: bays.slice(1, 4).map(v => [v, 0.86, 0, 2.3]),
  front: [[6.67, 0.75, 0.75, 2.45], [9.2, 0.62, 0, 2.45], [14.28, 0.75, 0.75, 2.45]], room: [[2.7, 1.3, 0.85, 2.45]], lob: [7.6, 10.3, 13].map(u => [u, 1.2, 4.62, 5.24]), lobside: [2.3, 5.6].map(v => [v, 1.25, 4.62, 5.24]) };
export const CDOOR = { u: 11.74, half: 0.95, spring: 2.05, top: 2.05, glass: [10.7, 12.8], head: 3.05, hinged: 1, at: -0.16 };
export const DOORS = { u: 10.45, half: 0.95, h: 2.15 }; // from the lobby into the chamber
export const ZONES = [[LOB.u0, LOB.u1, -BACK, LOB.v1 + 0.02, (u, v) => u > LOB.high[0] && u < LOB.high[1] && v > LOB.high[2] && v < LOB.high[3] ? LOB.high[4] : LOB.y, 'the lobby'], [LOB.side[0], LOB.side[1] + 0.22, LOB.side[2], LOB.side[3], () => 2.75, 'the side room'], [CH.a - 0.2, CH.b + 0.2, CH.v0 - 0.32, CH.v1, (u, v) => hipY(u, v), 'the chamber'], [CH.u0, CH.a - 0.2, CH.v0, CH.v1, () => CH.low, 'the north aisle'], [CH.b + 0.2, CH.u1, CH.v0, CH.v1, () => CH.low, 'the south aisle']];
export const CARCH = [[6.67, 1.75], [9.2, 1.95], [11.74, 1.95], [14.28, 1.75]].map(([u, w]) => [u, w, 2.95 - w / 2]); // the arcade's arches: middle, width, where they spring

// ---- the city's offices: only what the public comes to. An arcade, a low way in, the hall two floors high under its own timber roof, a hall of counters either side; the rest is staff's
export const OFFICE = { x: -691.6, z: 680, tx: 0, tz: -1, W: 30, D: 19.2, H: 10 };
export const WAY = { u0: 10.6, u1: 19.4, v0: 0.9, v1: 3.9, y: 3.5 }, HALL = { u0: 10.5, u1: 19.4, v0: 4.2, v1: 18.2, eave: 7.6, top: 9.5, over: 16.5, deck: 3.95 }, NORTH = { u0: 19.6, u1: 29.6, v0: 0, v1: 13.6, y: 2.85, counter: 24.4 }, SOUTH = { u0: 0.9, u1: 10.3, v0: 0, v1: 13.6, y: 2.85, counter: 5.7 }, CASED = [6.2, 12.6, 2.6]; // (the openings from the hall into those two: from v, to v, how high)
export const OARCH = [[11.2, 1.0], [13.4, 2.4], [16.4, 2.4], [18.6, 1.0]].map(([u, w]) => [u, w, w > 2 ? 2.05 : 2.2]), ODOOR = { u: 13.6, half: 1.0, spring: 2.1, top: 2.1, glass: [12.4, 14.8], head: 3.1, hinged: 1, at: 0.74 };
export const OWIN = { side: [[11.55, 0.62, 0, 2.45], [18.35, 0.62, 0, 2.45]], shut: 16.2, north: [22.09, 27.06].map(u => [u, 1.6, 0.8, 2.7]), south: [3.2, 7.9].map(u => [u, 1.6, 0.8, 2.7]), high: [12.2, 14.95, 17.7].map(u => [u, 1.1, 5.0, 6.9]) };
export const OZONES = [[WAY.u0, WAY.u1, WAY.v0 - 0.55, HALL.v0 + 0.05, () => WAY.y, 'the way in'], [HALL.u0, HALL.u1, HALL.v0, HALL.v1, (u, v) => v > HALL.over ? 3.5 : HALL.eave, 'the hall'], [HALL.u1 - 0.05, NORTH.u1, NORTH.v0, NORTH.v1, () => NORTH.y, 'development services'], [SOUTH.u0, HALL.u0 + 0.05, SOUTH.v0, SOUTH.v1, () => SOUTH.y, 'customer services']];
