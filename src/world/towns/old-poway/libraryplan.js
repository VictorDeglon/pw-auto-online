// The Poway library's plan, shared by its shell (civic.js) and its inside (libraryroom.js), measured off an aerial photograph and the renovation's pictures.
// Inside, in metres: u north from the south gable's line, v west from behind the front doors, y up from the floor.   U(z), Vv(x): the map's metres to these; X(v), Z(u): back
export const DOORX = -999, BACK = 0.3, SOUTH = 464, W = 38, D = 60.8, H = 9.9;
export const U = z => SOUTH - z, Vv = x => DOORX - BACK - x, X = v => DOORX - BACK - v, Z = u => SOUTH - u;
export const NAVE = { u0: 15.1, u1: 28.1, v0: 2.6, v1: 44.1, eave: 7.5, top: 9.7, bays: 12 }, KIDS = { u0: 31.2, u1: 37.8, v0: 15.1, v1: 41.3, lo: 3.3, hi: 5.3 }, WING = { u0: 2.3, u1: 15.1, u2: 17.4, v0: 27.4, v1: 60.4, mid: 44.1, lo: 3.5, slope: 0.1225 };
export const bay = (NAVE.v1 - NAVE.v0) / NAVE.bays, CLERE = Array.from({ length: NAVE.bays * 4 }, (_, i) => NAVE.v0 + bay * (Math.floor(i / 4) + 0.5) + (i % 4 - 1.5) * 0.62), HIGH = [0.34, 5.9, 7.2]; // four narrow windows a bay: their middles; how wide, from, to
export const wingY = u => WING.lo + WING.slope * (u - WING.u0), kidsY = u => KIDS.hi + (KIDS.lo - KIDS.hi) * (u - KIDS.u0) / (KIDS.u1 - KIDS.u0), naveY = u => NAVE.eave + (NAVE.top - NAVE.eave) * (1 - Math.abs(u - 21.6) / 6.5);
export const WIN = { // [its middle, half as wide, from, to]
  south: [39.3, 43.9, 48.5, 53.0, 57.6].map(v => [v, 1.3, 0.75, 2.85]), west: [[5.3, 1.3, 0.75, 2.85], [10, 1.3, 0.75, 2.85]], teens: [20.2, 23.4, 26.6].map(u => [u, 0.8, 0.5, 2.4]),
  kids: [18.4, 23.3, 28.2, 33.1, 38.0].map(v => [v, 0.95, 0.35, 2.55]), slits: [20.85, 25.75, 30.65, 35.55].map(v => [v, 0.17, 0.75, 2.35]), end: [[34.2, 1.1, 0.9, 2.5]] };
export const WELLS = [48.4, 51.8, 55.2, 58.6], WELL = [0.9, 13.2, 16.6]; // light wells under the dormers: their middles; half as long, from u, to u
export const DOOR = { u: 21.6, half: 0.95, top: 2.3, glass: [17.6, 25.6], head: 2.9 };
