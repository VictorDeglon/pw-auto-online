// The coast: Oceanside to Imperial Beach, La Jolla, Coronado, the bays, and Rancho Santa Fe behind it. What the hooks are: docs/TOWNS.md. What is here: docs/towns/coast.md.
import { oceanside, OCEANSIDE, scripps, SCRIPPS } from './coast/piers.js';
import { oceanBeach, OB, crystal, CRYSTAL, imperial, IMPERIAL, pierSkip } from './coast/piers2.js';
import { cove, covePlants, COVE } from './coast/lajolla.js';
import { RUNS } from './coast/bluffruns.js';
import { cliffs, CAVES } from './coast/cliffs.js';
import { comber, COMBER, missionSkip } from './coast/mission.js';
import { walkRun, walkPlants, WALKRUNS, fireRings, RINGSITES } from './coast/boardwalk.js';
import { under, keep } from './coast/floors.js';
import { sunsetDrive, drivePlants, driveSkip, DRIVE } from './coast/drive.js';
const at = (P, s) => { const l = Math.hypot(P.ux, P.uz), p = [P.ox + P.ux / l * s, P.oz + P.uz / l * s]; return { x: p[0], z: p[1] }; };
export default {
  id: 'coast', regions: ['point-loma', 'ocean-beach', 'mission-beach', 'mission-bay', 'pacific-beach', 'la-jolla', 'torrey-pines', 'del-mar', 'solana-beach', 'rancho-santa-fe', 'encinitas', 'carlsbad', 'oceanside', 'camp-pendleton', 'coronado', 'imperial-beach', 'pacific'],
  skipRoad: name => name === 'Ocean Front Walk', // the walk is built here, wall, sand and all
  skip: (flat, cx, cz) => driveSkip(cx, cz) || pierSkip(cx, cz) || missionSkip(flat, cx, cz),
  plants(add, U) { drivePlants(add, U); covePlants(add, U); walkPlants(add); },
  under, keep, // where the drawn ground passes below a floor of ours, and where nothing grows (floors.js; outer.js and the planters have to ask, see requests.md)
  cars: [DRIVE.car], // parked for whoever finds the spot (asked for in requests.md; the viewer draws it)
  places: [
    { id: 'oceanside-pier', ...at(OCEANSIDE, 190), r: 1500, near: 1300, build: oceanside },
    { id: 'scripps-pier', ...at(SCRIPPS, 160), r: 1500, near: 1300, build: scripps },
    { id: 'ob-pier', ...at(OB, 260), r: 1600, near: 1400, build: oceanBeach },
    { id: 'crystal-pier', ...at(CRYSTAL, 110), r: 1300, near: 1100, build: crystal },
    { id: 'imperial-pier', ...at(IMPERIAL, 220), r: 1500, near: 1300, build: imperial },
    { id: 'sunset-drive', ...at(DRIVE, 110), r: 700, near: 600, build: sunsetDrive },
    { id: 'la-jolla-cove', ...COVE, r: 620, near: 420, build: cove },
    ...WALKRUNS.map(w => ({ id: 'walk-' + w.i, x: w.x, z: w.z, r: 560, near: 330, build: C => walkRun(C, w) })),
    ...RINGSITES.map(q => ({ ...q, r: 700, near: 460, build: fireRings })),
    { id: 'comber', ...COMBER, r: 1500, near: 520, build: comber },
    // the sea cliffs, 240 m at a time: a coarse wall far off, the real one as you come near (needs the game to hand over C.bluffs, see requests.md)
    ...RUNS.map((q, i) => ({ id: 'cliff-' + i, x: q[3], z: q[4], r: 1900, near: 1800, build: C => cliffs(C, q, CAVES) })),
  ],
};
