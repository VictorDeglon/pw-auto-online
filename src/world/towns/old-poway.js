// Old Poway, the civic centre and Poway Road (zones 2, 3, 4 of docs/ZONES.md): what is so here and nowhere else. See docs/TOWNS.md, docs/towns/old-poway.md.
import { preview } from './old-poway/parts.js';
import { raise } from './old-poway/raise.js';
import { depot } from './old-poway/depot.js';
import { loop } from './old-poway/rail.js';
import { train } from './old-poway/trainrun.js';
import { barn } from './old-poway/barn.js';
import { hall, bandstand, plaza, museum, parking, nelson, porter, pottery, walks, market } from './old-poway/green.js';
import { mercantile, rowN, rowS, packing, clinic, lot } from './old-poway/midland.js';
import { libraryRoom } from './old-poway/libraryroom.js';
import { canopy } from './old-poway/librarycourt.js';
import { library, sheriff, fire, centre, pool, courts } from './old-poway/civic.js';
import { cityHall } from './old-poway/cityhall.js';
import { court } from './old-poway/citycourt.js';
import { councilRoom } from './old-poway/councilroom.js';
import { officesRoom } from './old-poway/cityoffices.js';
import { insides } from './ring/inside.js';
import { beds } from './old-poway/beds.js';
import { atLibrary, atCityHall, atSheriff, atFire } from './old-poway/people.js';
import { west, westB, westLot, yard, station, teller, village, town, star, bucks, auto } from './old-poway/roadside.js';
import { skip, look, plan, plants, CLEAR, STAND, LOTS } from './old-poway/rules.js';
import { paint } from './old-poway/worn.js';
import { signs, signsRow } from './old-poway/signs.js';
import { duff } from './old-poway/planting.js';
import * as MAIN from './city/old-poway.js'; // the old main streets of La Mesa, Lemon Grove, El Cajon and Lakeside, built from the same kit
const place = (id, x, z, r, fn, near, main, rooms) => ({ id, x, z, r, near: r + 25, build: C => raise(C, id, [fn].flat(), { near, main, rooms }) });
const PLACES = [{ id: 'depot', x: -126.2, z: -1074.7, r: 260, near: 330, build: C => raise(C, 'depot', [P => depot(P, 0, 0)], {}) },
    { id: 'barn', x: -132.5, z: -1178, r: 300, near: 360, build: C => raise(C, 'barn', [barn], { near: 60 }) },
    { id: 'loop', x: -185, z: -1128, r: 240, near: 300, build: C => raise(C, 'loop', [loop], { near: 125, main: 400 }) },
    { id: 'train', x: -185, z: -1128, r: 280, near: 330, build: train },
    { id: 'hall', x: -150, z: -1126, r: 420, near: 440, build: C => raise(C, 'hall', [hall, porter, nelson, pottery], { near: 60, main: 170 }) },
    { id: 'green', x: -180, z: -1112, r: 260, near: 300, build: C => raise(C, 'green', [bandstand, plaza, walks], { near: 85, main: 260 }) },
    { id: 'museum', x: -187, z: -1064, r: 420, near: 440, build: C => raise(C, 'museum', [museum, parking], { near: 60, main: 180 }) },
    { id: 'market', x: -117, z: -1080, r: 260, near: 300, build: C => raise(C, 'market', [market], { near: 100, main: 260 }) },
    { id: 'signs', x: -126, z: -1105, r: 260, near: 300, build: C => raise(C, 'signs', [signs, P => duff(P, -256, -108, -1240, -1028)], { near: 95, main: 250 }) }, // what is written up about the park and on Midland Road, each with a sheet of pictures of its own
    { id: 'signs-row', x: -92, z: -975, r: 260, near: 300, build: C => raise(C, 'signs-row', [signsRow], { near: 80, main: 240 }) },
    { id: 'mercantile', x: -84, z: -1005, r: 420, near: 440, build: C => raise(C, 'mercantile', [mercantile], { near: 60, main: 180 }) },
    { id: 'row-n', x: -85, z: -969, r: 420, near: 440, build: C => raise(C, 'row-n', [rowN], { near: 55, main: 170 }) },
    { id: 'row-s', x: -92, z: -912, r: 420, near: 440, build: C => raise(C, 'row-s', [rowS], { near: 55, main: 170 }) },
    { id: 'packing', x: -58, z: -894, r: 480, near: 500, build: C => raise(C, 'packing', [packing], { near: 75, main: 200 }) },
    { id: 'clinic', x: -82, z: -1185, r: 420, near: 440, build: C => raise(C, 'clinic', [clinic], { near: 70, main: 190 }) },
    { id: 'lot', x: -74, z: -1082, r: 220, near: 260, build: C => raise(C, 'lot', [lot], { near: 80, main: 220 }) },
    place('library', -1013, 445, 480, [library, P => beds(P, 'library'), atLibrary, (P, C) => { canopy(C); libraryRoom(C, C.libraryFloor, C.libraryMass); }], 70, 210), place('sheriff', -1050, 535, 460, [sheriff, P => beds(P, 'sheriff'), atSheriff], 70, 200), place('city-hall', -700, 655, 460, [cityHall, court, P => beds(P, 'city-hall'), atCityHall, (P, C) => insides(C, [councilRoom(C.councilFloor, C.councilMass), officesRoom(C.officeFloor, C.officeMass)])], 70, 200), place('fire', -588, 630, 440, P => { fire(P); atFire(P); }, 70, 190),
    place('centre', -1227, 726, 440, [centre, P => beds(P, 'centre')], 65, 190), place('pool', -1300, 762, 400, pool, 80, 200), place('courts', -1262, 646, 300, courts, 80, 300),
    // Poway Road, west to east
    place('west', -2998, 911, 460, west, 60, 190, 30), place('west-b', -2940, 925, 460, westB, 65, 190), place('west-signs', -2985, 960, 420, westLot, 90, 420), place('yard', -2828, 846, 460, yard, 60, 190), place('village', -2895, 1003, 460, village, 60, 190),
    place('teller', -2636, 873, 440, teller, 60, 190), place('station', -2615, 935, 440, station, 65, 190), place('town', -714, 463, 480, town, 65, 200), place('star', -658, 336, 460, star, 60, 190), place('bucks', -384, 365, 420, bucks, 60, 190), place('auto', -122, 305, 440, auto, 65, 190)];
// several places at once, for the drawing tools only
const together = (id, x, z, ids) => ({ id: id + '-all', x, z, r: 900, build(C) { for (const p of PLACES.filter(p => ids.includes(p.id))) { const group = new C.THREE.Group(); group.position.set(p.x - x, 0, p.z - z); C.group.add(group); const it = p.build({ ...C, group, x: p.x, z: p.z, all: true }); if (it && it.next) while (!it.next().done); } } });
export default {
  id: 'old-poway',
  boxes: [[-900, -1700, 600, -100], [-3200, -600, -900, 1000], [-900, -100, 1000, 1200], ...MAIN.BOXES],
  regions: ['old-poway', 'town-center', 'civic-center'],
  look: (o, S) => MAIN.onMain(o.x, o.z) ? undefined : look(o, S), plan: (P, o, S) => MAIN.onMain(o.x, o.z) ? P : plan(P, o, S), skip: (f, x, z) => MAIN.skip(f, x, z) || skip(f, x, z),
  plants: (add, U) => { plants(add, U); MAIN.plants(add); }, paint,
  clear: [...CLEAR, ...MAIN.STANDS], stand: [...STAND, ...MAIN.STANDS], lots: LOTS, // (stand: the game's car parks lay no stall there; lots: car parks the map lacks. Both asked for in the notes, harmless until then)
  places: [...PLACES, ...MAIN.PLACES, ...(preview() ? [together('midland', -84, -960, ['mercantile', 'row-n', 'row-s', 'packing', 'market', 'signs-row']), together('park', -165, -1100, ['depot', 'barn', 'loop', 'train', 'hall', 'green', 'museum', 'market', 'signs']), together('road', -658, 380, ['town', 'star', 'bucks', 'auto']), together('west', -2850, 930, ['west', 'west-b', 'west-signs', 'yard', 'village', 'teller', 'station']), together('civic', -1000, 500, ['library', 'sheriff', 'city-hall', 'fire', 'centre', 'pool', 'courts'])] : [])],
};
