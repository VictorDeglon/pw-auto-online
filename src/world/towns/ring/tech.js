// The technology park west of Rancho Bernardo's freeway: 44 offices of precast and glass and 31 concrete halls, on the footprints of ring/sites4.js,
// and the offices and halls that stand by themselves in the other towns (ring/sites5.js).
// (tools/world/towns/ringsites-tech.json names them one by one; the clay roofs of the same file, east of the freeway, go up with the town centre: plaza.js)
import { SITES } from './sites4.js'; import { SITES as MORE } from './sites5.js';
import { cellsOf } from './park.js'; import { farBy } from './homes.js';
import { office, farOffice } from './office.js';
import { insides } from './inside.js'; import { lobbyOf } from './lobby.js';
import { OFF, lawns, pavedOf } from './bernardo.js';

export const techOffices = [...SITES['rb-tech'], ...MORE['more-offices']], techHalls = [...SITES['rb-works'], ...MORE['more-halls']];
// A company that came as one campus has one hand in all its houses: the tower by the lawn with its podium and its laboratory, the three along the parkway
const HOUSE = { tower: { skin: 0xdcd9d1, trim: 0xb9b4a8, metal: 0x2b3136, glass: 'blue' }, park: { skin: 0xd9cdb8, trim: 0xefe7d8, metal: 0x2f2a25, glass: 'bronze' }, plant: { skin: 0xe2dfd7, trim: 0x8fa3ad, metal: 0x23282c, glass: 'grey' } };
const ONE = { 904665: [HOUSE.tower, 'curtain', 8], 914665: [HOUSE.tower, 'grid', 2], 924665: [HOUSE.tower, 'ribbon', 3], 4663: [HOUSE.park, 'ribbon'], 4664: [HOUSE.park, 'ribbon'], 4666: [HOUSE.park, 'grid'], 4667: [HOUSE.park, 'ribbon'], 4596: [HOUSE.plant, 'lab', 2], 4597: [HOUSE.plant, 'lab', 2], 4599: [HOUSE.plant, 'curtain', 2], 4593: [HOUSE.plant, 'lab', 2], 4642: [HOUSE.plant, 'curtain', 2] };
const optOf = H => { const q = ONE[H.id]; return q ? { look: q[0], style: q[1], ...(q[2] ? { floors: q[2] } : {}) } : OFF; };
const cells = cellsOf(techOffices, { id: 'rb-tech', make: (Y, F, h) => { const H = office(Y, F, h, { ...optOf(h), hall: lobbyOf }); if (H && H.hall) insides(Y.C, [{ ...H.hall, mass: H.mass }]); return H; }, grounds: lawns, beds: { front: 1, side: 0.95, back: 0.8 }, size: 330 });
const works = cellsOf(techHalls, { id: 'rb-works', size: 300 });
export const techPlaces = [...cells, ...farBy('rb-tech', cells, { see: 5000, far: (B, H, cx, cz, G) => farOffice(optOf(H))(B, H, cx, cz, G) }, 2600), ...works, ...farBy('rb-works', works, { see: 5000 }, 2600)];
export const techPaved = pavedOf(techOffices);
export const techGone = SITES.gone; // (the map's own outlines of what stands there in parts now)
export const techTaken = [...techOffices, ...techHalls, ...SITES.gone.map(f => [0, 0, 0, 0, 0, [], f])];
