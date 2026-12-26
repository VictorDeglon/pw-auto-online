// The planned towns round Poway (Rancho Bernardo, Carmel Mountain, Sabre Springs, Peñasquitos, Scripps and 4S Ranch) and the Business Park: zones 12 and 14.
// (src/world/towns/index.js says what goes here; docs/ZONES.md what stands there; docs/towns/ring.md how it was made.) The parts are in ring/:
//   kit.js surfaces, glass with rooms behind it, lettering   tiltup.js concrete halls   site.js yards, trailers, walls, drains   park.js the Business Park in cells
//   sites.js the footprints (tools/world/towns/ringsites.py writes it)
import { SITES } from './ring/sites.js';
import { cellsOf, farPlace } from './ring/park.js';
import { rbCells, rbFar, centre, inn, missionFar, taken } from './ring/bernardo.js';
import { ringPlants } from './ring/plants.js';
import { LOTS } from './ring/lots.js';
import { sportspark, SPORT_CLEAR } from './ring/sportspark.js';

const HILL = 9; // (three warehouses newer than the ground survey: the map still has a hill where they stand, so they stay as the game makes them)
const park = SITES.park.filter(s => s[3] - s[2] < HILL), parkCells = cellsOf(park, { id: 'park', drains: 'park' }), mine = new Set();
const key = (x, z) => Math.round(x) + ',' + Math.round(z); for (const s of [...park, ...taken]) { const f = s[6]; for (let i = 0; i < f.length; i += 2) mine.add(key(f[i], f[i + 1])); }

export default {
  id: 'ring', boxes: [[-1600, 1400, 2200, 3300]],
  regions: ['south-poway', 'sportspark', 'highland-ranch', 'rancho-bernardo', 'bernardo-heights', 'high-country', 'westwood', 'rolling-hills', 'cm-plaza', 'carmel-mountain', 'sabre-springs', 'penasquitos', 'scripps-ranch', 'mira-mesa', 'miramar', 'kearny-mesa', 'utc', 'sorrento-valley', 'carmel-valley', 'tierrasanta', 'clairemont'],
  // a footprint is ours if its corners are (tidying dropped a few and rounded the rest, so most of them is enough). 'solid': what stands there stops you like the building did
  skip: flat => { let k = 0; const n = flat.length / 2; for (let i = 0; i < n; i++) { const x = Math.round(flat[i * 2]), z = Math.round(flat[i * 2 + 1]); let on = false; for (let a = -1; a < 2 && !on; a++) for (let b = -1; b < 2 && !on; b++) on = mine.has((x + a) + ',' + (z + b)); if (on) k++; } return k >= 3 && k > n * 0.45 ? 'solid' : false; },
  clear: [...SPORT_CLEAR], lots: LOTS, // (parking the map lacks, traced from the air: tools/world/towns/ringlots.py)
  plants: ringPlants(park, SITES['rb-offices']),
  places: [...parkCells, sportspark, farPlace('park-far', park, parkCells), ...rbCells, rbFar, ...centre, ...inn, ...missionFar],
};
