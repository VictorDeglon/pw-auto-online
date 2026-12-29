// The coast: Oceanside to Imperial Beach, La Jolla, Coronado, the bays, and Rancho Santa Fe behind it. What the hooks are: docs/TOWNS.md. What is here: docs/towns/coast.md.
import { oceanside, OCEANSIDE, scripps, SCRIPPS } from './coast/piers.js';
import { oceanBeach, OB, crystal, CRYSTAL, imperial, IMPERIAL, pierSkip } from './coast/piers2.js';
import { cove, covePlants, COVE } from './coast/lajolla.js';
import { RUNS } from './coast/bluffruns.js';
import { cliffs, CAVES } from './coast/cliffs.js';
import { comber, COMBER, missionSkip } from './coast/mission.js';
import { walkRun, walkPlants, WALKRUNS, fireRings, RINGSITES } from './coast/boardwalk.js';
import { BOXES } from './coast/boxes.js';
import { coastYard } from './coast/yards.js';
import { under, keep, ours, cut, onFloor, SHAPES, level } from './coast/floors.js';
import { coronet, coronetPlants, coronetSkip, CORONET } from './coast/coronet.js';
import { coralina, coralinaPlants, coralinaSkip, CORALINA } from './coast/resort.js';
import { gather, fewer } from './coast/kit.js';
import { deepen } from './coast/depth.js';
import { BLOCKS } from './coast/blocks.js';
import { coastLook, coastPlan } from './coast/streets.js';
import { trailPlace } from './coast/trailmesh.js'; import { LINES as TRAILS } from './coast/trails.js';
import { bones, BONES } from './coast/bones.js';
import { TUNAPLACES, moleTrees, tunaStalls } from './coast/tunaharbor.js'; import { CAROUSELPLACES } from './coast/carousel.js'; import { VILLAGEPLACES, villageTrees } from './coast/village.js'; import { FERRYPLACES } from './coast/ferry.js'; import { PORTPLACES } from './coast/portside.js'; import { MUSEUMPLACES } from './coast/museum.js'; import { PAVILIONS } from './coast/pavilion.js'; import { CRUISEPLACES } from './coast/cruise.js'; import { NAVYPLACES, freeStalls as navyStalls } from './coast/navypier.js'; import { TOWERPLACES, TOWERBOXES, towerSkip } from './coast/towers.js'; import { LOBBYPLACES } from './coast/lobby.js'; import { BASEPLACES } from './coast/towerbase.js'; import { STREETPLACES } from './coast/citystreet.js'; import { ARCHPLACES } from './coast/arch.js'; import { CARRIERPLACES, carrierSkip } from './coast/carrier.js'; import { BALLPARKPLACES, ballparkSkip, ballparkPlants } from './coast/ballpark.js'; import { TREES } from './coast/citypaving.js'; import { PAVED } from './coast/citypave.js'; import { THINGS } from './coast/citythings.js'; import { freeStalls as quayStalls, QUAYPLACES, LOTPLACES, QUAYTREES, QUAYTHINGS } from './coast/quay.js'; import { quaySkip, offWalk } from './coast/quayline.js'; import { southSkip } from './coast/southline.js'; import { SHOREPLACES } from './coast/rockshore.js'; import { SHIPPLACES } from './coast/ships.js';
import { sunsetDrive, drivePlants, driveSkip, DRIVE } from './coast/drive.js';
const at = (P, s) => { const l = Math.hypot(P.ux, P.uz), p = [P.ox + P.ux / l * s, P.oz + P.uz / l * s]; return { x: p[0], z: p[1] }; };
const one = (build, as) => function* (C) { if (as) C = Object.assign(Object.create(C), { K: fewer(C.K, as) }); const it = build(C); if (it && it.next) yield* it; yield* gather(C); deepen(C.THREE, C.group); }; // built, then one mesh a material, then given its depth
export default {
  id: 'coast', boxes: [...BOXES, ...TOWERBOXES], // (shore streets no neighbourhood names)
  regions: ['point-loma', 'ocean-beach', 'mission-beach', 'mission-bay', 'pacific-beach', 'la-jolla', 'torrey-pines', 'del-mar', 'solana-beach', 'rancho-santa-fe', 'encinitas', 'carlsbad', 'oceanside', 'camp-pendleton', 'coronado', 'imperial-beach', 'pacific'],
  stalls: () => [...quayStalls(), ...navyStalls(), ...tunaStalls()], // spaces kept free for the game's own cars, as PARK.addStalls takes them (requests.md, coast (15))
  look: coastLook, plan: coastPlan, // what each beach town builds, paints and lets the salt have (streets.js)
  dress: coastYard, // (Y, o, H, rnd): the front yard the game has just planned for a house, made the coast's (asked for in requests.md; `yard`, the game's hook of that sort, replaces the plan and draws the whole lot itself)
  shapes: [level, ...SHAPES], onFloor, // the ground at the piers' heads; is there a floor of ours at (x, z)
  cutRoad: cut, // (name, points) -> [points, ...]: a street or path runs up to the floors laid here and stops there; [] when all of it is ours
  skipRoad: ours, // (name, points): the boardwalk, the pier decks and the Cove's walk are laid here, wall, sand and all
  skip: (flat, cx, cz) => driveSkip(cx, cz) || towerSkip(cx, cz) || carrierSkip(cx, cz) || ballparkSkip(cx, cz) || pierSkip(cx, cz) || missionSkip(flat, cx, cz) || coronetSkip(flat, cx, cz) || coralinaSkip(cx, cz) || quaySkip(cx, cz) || southSkip(cx, cz),
  plants(add, U) { drivePlants(add, U); covePlants(add, U); walkPlants(add); coronetPlants(add); coralinaPlants(add); for (const [sp, x, z, h] of [...TREES, ...QUAYTREES, ...villageTrees(), ...moleTrees()]) add(sp, x, z, h); ballparkPlants(add); /* downtown's street trees */ },
  clear: PAVED, // downtown is paved from its sidewalks to its walls (citypave.js)
  under, keep, // where the drawn ground passes below a floor of ours, and where nothing grows (floors.js; outer.js and the planters have to ask, see requests.md)
  cars: [DRIVE.car], // parked for whoever finds the spot (asked for in requests.md; the viewer draws it)
  things: [...THINGS.filter(t => !offWalk(t[1], t[2])), ...QUAYTHINGS], // and its bins, racks, bus stops and what lies in its gutters: the game's own street models (citythings.js)
  places: [
    { id: 'oceanside-pier', ...at(OCEANSIDE, 190), r: 1500, near: 1300, build: one(oceanside) },
    { id: 'scripps-pier', ...at(SCRIPPS, 160), r: 1500, near: 1300, build: one(scripps) },
    { id: 'ob-pier', ...at(OB, 260), r: 1600, near: 1400, build: one(oceanBeach) },
    { id: 'crystal-pier', ...at(CRYSTAL, 110), r: 1300, near: 1100, build: one(crystal) },
    { id: 'imperial-pier', ...at(IMPERIAL, 220), r: 1500, near: 1300, build: one(imperial) },
    { id: 'sunset-drive', ...at(DRIVE, 110), r: 700, near: 600, build: one(sunsetDrive, { rubber: 'felt', leather: 'felt', iron: 'steel', chrome: 'steel', paint: 'trim', gloss: 'trim', dark: 'trim', gravel: 'cast', clay: 'cast', wood: 'planks', 'in:maple': 'in:planks', 'in:wood': 'in:planks', 'in:trim': 'in:paint', 'in:leather': 'in:felt' }) },
    { id: 'la-jolla-cove', ...COVE, r: 620, near: 420, build: one(cove, { carpet: 'felt', rubber: 'felt', 'in:gloss': 'trim', 'in:paint': 'trim', paint: 'trim', roof: 'wood', siding: 'wood', planks: 'wood', iron: 'steel' }) },
    ...WALKRUNS.map(w => ({ id: 'walk-' + w.i, x: w.x, z: w.z, r: 560, near: 330, build: one(C => walkRun(C, w)) })),
    ...RINGSITES.map(q => ({ ...q, r: 700, near: 460, build: one(fireRings) })),
    ...BLOCKS.map(b => ({ ...b, r: 330, near: 290, build: one(b.build, { iron: 'steel', leather: 'gloss', rubber: 'dark' }) })), // the car parks, shop fronts and beds of every block (blocks.js)
    { id: 'comber', ...COMBER, r: 1500, near: 520, build: one(comber, { rubber: 'leather', gloss: 'trim', chrome: 'steel', iron: 'steel', roof: 'siding' }) },
    { id: 'coronet', ...CORONET, r: 1700, near: 900, build: one(coronet, { iron: 'steel', brick: 'brick' }) },
    { id: 'coralina', x: CORALINA.x, z: CORALINA.z, r: 1100, near: 520, build: one(coralina, { chrome: 'steel', iron: 'steel', paint: 'trim' }) },
    ...TRAILS.map((t, i) => { const m = t.point(t.len / 2); return { id: 'trail-' + t.id, x: m.x, z: m.z, r: 760, near: 640, build: one(trailPlace(i), { iron: 'steel' }) }; }), // the trails down to Black's and Torrey Pines beach (trails.js)
    { id: 'bones', x: BONES.x, z: BONES.z, r: 460, near: 340, build: one(bones) }, // something odd on the empty beach (bones.js)
    ...TOWERPLACES.map(t => ({ ...t, build: one(t.build) })), // downtown's towers close by; from afar they are one mesh (towers.js)
    ...BALLPARKPLACES, // the ballpark (ballpark.js)
    ...LOTPLACES.map(b => ({ ...b, r: 330, near: 290, build: one(b.build, { iron: 'steel', leather: 'gloss', rubber: 'dark' }) })), // the car park behind the quay
    ...[...QUAYPLACES, ...SHIPPLACES, ...FERRYPLACES, ...PORTPLACES, ...MUSEUMPLACES, ...PAVILIONS, ...CRUISEPLACES, ...NAVYPLACES, ...SHOREPLACES, ...VILLAGEPLACES, ...CAROUSELPLACES, ...TUNAPLACES].map(p => ({ ...p, build: one(p.build) })), // the quay, its walk and its piers (quay.js), the old ships there (ships.js, ferry.js)
    ...CARRIERPLACES, // the aircraft carrier at Navy Pier (carrier.js)
    ...ARCHPLACES, // the arch over Fifth Avenue (arch.js)
    ...STREETPLACES, // downtown's meters, lamps, banners, street names, parking signs, carts (citystreet.js)
    ...BASEPLACES, // the foot of each: shopfronts, stone, steel doors, the way down to the cars (towerbase.js)
    ...LOBBYPLACES, // the way into each: canopy, doors that move, the lobby (lobby.js)
    // the sea cliffs, 240 m at a time: a coarse wall far off, the real one as you come near (needs the game to hand over C.bluffs, see requests.md)
    ...RUNS.map((q, i) => ({ id: 'cliff-' + i, x: q[3], z: q[4], r: 1900, near: 1800, build: C => cliffs(C, q, CAVES) })),
  ],
};
