// The planned towns round Poway (Rancho Bernardo, Carmel Mountain, Sabre Springs, Peñasquitos, Scripps and 4S Ranch) and the Business Park: zones 12 and 14.
// (src/world/towns/index.js says what goes here; docs/ZONES.md what stands there; docs/towns/ring.md how it was made.) The parts are in ring/:
//   kit.js surfaces, glass with rooms behind it, lettering   tiltup.js concrete halls   site.js yards, trailers, walls, drains   park.js the Business Park in cells
//   sites.js the footprints (tools/world/towns/ringsites.py writes it)
import { SITES } from './ring/sites.js';
import { cellsOf, farPlace, bedClears } from './ring/park.js';
import { rbCells, rbFar, centre, inn, missionFar, taken, campusPaved } from './ring/bernardo.js';
import { communityWalls, wallPlants } from './ring/walls.js';
import { golfPlaces, golfClear } from './ring/golf.js';
import { courtPlaces, courtClear } from './ring/courts.js';
import { lakePlaces } from './ring/lake.js';
import { homePlaces, homesTaken } from './ring/homes.js'; import { tankPlaces, tankClear, TANK_AT } from './ring/tanks.js'; import { deckPlaces, decksTaken } from './ring/carpark.js'; import { belvederePlace, BELVEDERE } from './ring/belvedere.js';
import { storePlaces, storeClear, stored } from './ring/storage.js'; import { schoolPlaces, schoolTaken, schoolClear, schoolTrees, schoolGone, walked } from './ring/school.js'; import { stadium, stadiumLand, stadiumClear, stadiumTaken } from './ring/stadium.js';
import { techPlaces, techTaken, techGone, techOffices, techHalls, techPaved } from './ring/tech.js';
import { mesaPlaces, mesaTaken, TOWER } from './ring/mesa.js';
import { plazaPlaces, plazaTaken, plazaGone, plazaStand, plazaClear, gateTrees, plazaRoofs } from './ring/plaza.js';
import { roofsOf, fitted, treeClear, refit } from './ring/roofs.js';
import { morePlaces, morePools, moreClear, moreTrees, morePaint } from './ring/more.js';
import { THINGS, CORRALS } from './ring/things.js';
import { look, plan, FOURS } from './ring/rules.js';
import { paseoTrees } from './ring/paseo.js';
import { curbPlaces, marginClear, isleTrees } from './ring/curbs.js'; import { ringPlants, edgePlants, alongPlants, ringPaint } from './ring/plants.js';
import { LOTS } from './ring/lots.js'; import { LOTS2 } from './ring/lots2.js';
import { sportspark, SPORT_CLEAR, sportLand, sportTaken } from './ring/sportspark.js';
import tracts from './tracts.js'; import { inEdges } from '../infill.js'; import { TYPE } from '../bldgen.js'; import { planLot } from './tracts/yard.js'; import { planned } from './tracts/planned.js';

const HILL = 9; // (three warehouses newer than the ground survey: the map still has a hill where they stand, so they stay as the game makes them)
const park = SITES.park.filter(s => s[3] - s[2] < HILL), parkCells = cellsOf(park, { id: 'park', drains: 'park' }), mine = new Set();
const gone = [...techGone, ...plazaGone].map(f => { let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i] / f.length * 2; z += f[i + 1] / f.length * 2; } return [x, z, f]; });
const key = (x, z) => Math.round(x) + ',' + Math.round(z); for (const s of [...park, ...taken, ...techTaken, ...homesTaken, ...decksTaken, ...schoolTaken, ...mesaTaken, ...plazaTaken]) { const f = s[6]; for (let i = 0; i < f.length; i += 2) mine.add(key(f[i], f[i + 1])); }

export const roofs = [...[...park, ...taken, ...techTaken, ...homesTaken, ...decksTaken, ...schoolTaken, ...mesaTaken, ...plazaTaken].map(s => s[6]), ...plazaRoofs], roofDist = roofsOf(roofs);
export default {
  id: 'ring', land: [stadiumLand, sportLand], boxes: [[-1600, 1400, 2200, 3300], FOURS], look, plan,
  regions: ['south-poway', 'sportspark', 'highland-ranch', 'rancho-bernardo', 'bernardo-heights', 'high-country', 'westwood', 'rolling-hills', 'cm-plaza', 'carmel-mountain', 'sabre-springs', 'penasquitos', 'scripps-ranch', 'mira-mesa', 'miramar', 'kearny-mesa', 'utc', 'sorrento-valley', 'carmel-valley', 'tierrasanta', 'clairemont'],
  // a footprint is ours if its corners are (tidying dropped a few and rounded the rest, so most of them is enough). 'solid': what stands there stops you like the building did
  skip: (flat, cx, cz) => { if (Math.hypot(cx - TOWER[0], cz - TOWER[1]) < 6) return 'solid'; for (const [x, z] of [...stadiumTaken, ...sportTaken, ...schoolGone]) if (Math.abs(flat[0] - x) < 0.3 && Math.abs(flat[1] - z) < 0.3) return true; for (const q of [...TANK_AT, BELVEDERE]) if (Math.hypot(cx - q[0], cz - q[1]) < 5) return true; if (stored(cx, cz) || walked(cx, cz, flat)) return true; for (const g of gone) if (Math.abs(g[0] - cx) < 12 && Math.abs(g[1] - cz) < 12 && g[2].length > 5) { let k = 0; const f = g[2], n = flat.length / 2; for (let i = 0; i < n; i++) for (let j = 0; j < f.length; j += 2) if (Math.abs(f[j] - flat[i * 2]) < 1.1 && Math.abs(f[j + 1] - flat[i * 2 + 1]) < 1.1) { k++; break; } if (k >= 3 && k > n * 0.45) return true; } /* (one outline of the map where several houses of ours stand, with open ground between them: each has walls of its own) */ let k = 0; const n = flat.length / 2; for (let i = 0; i < n; i++) { const x = Math.round(flat[i * 2]), z = Math.round(flat[i * 2 + 1]); let on = false; for (let a = -1; a < 2 && !on; a++) for (let b = -1; b < 2 && !on; b++) on = mine.has((x + a) + ',' + (z + b)); if (on) k++; } return k >= 3 && k > n * 0.45 ? 'solid' : false; },
  clear: [...SPORT_CLEAR, ...golfClear(), ...bedClears(), ...courtClear(), ...plazaClear, ...campusPaved, ...techPaved, ...treeClear(), ...moreClear, ...tankClear, ...storeClear, ...schoolClear, ...stadiumClear, ...marginClear], lots: [...LOTS, ...LOTS2], stand: [...plazaStand, ...campusPaved, ...techPaved, ...CORRALS], pools: morePools, things: THINGS, // (parking the map lacks, traced from the air: tools/world/towns/ringlots.py and ringaisles.py)
  plants: (put, U) => { const add = fitted(put, roofDist); refit(put); ringPlants([...park, ...techHalls], [...SITES['rb-offices'], ...techOffices])(add, U); wallPlants(add, U); edgePlants(add, U); alongPlants(add, U); moreTrees(add); paseoTrees(add); schoolTrees(add); isleTrees(add); gateTrees(add); },
  paint: P => { ringPaint(P); morePaint(P); },
  // the houses the core never had, along its north and south edges (src/world/infill.js): planned and drawn by the tracts' house kit, in the years Rancho Bernardo and its neighbours were built
  yard(o, Q) { if (!o.P || o.P.type !== TYPE.house || !inEdges(o.cx, o.cz)) return null; const Y = planLot({ ...o, span: o.cz < 0 ? [1974, 1989] : [1978, 1990], rural: !!o.rural }, Q); if (Y) o.P.split = null; return Y; }, fits: planned.fits, houseOf: planned.houseOf, draw: (B, T) => (B.yard.own ? tracts : planned).draw(B, T), col: B => tracts.col(B), far: (B, put, y0, ground) => tracts.far(B, put, y0, ground),
  places: [...parkCells, sportspark, farPlace('park-far', park, parkCells), ...rbCells, rbFar, ...techPlaces, ...homePlaces, ...tankPlaces, ...deckPlaces, ...storePlaces, ...schoolPlaces, stadium, belvederePlace, ...centre, ...inn, ...missionFar, ...mesaPlaces, ...plazaPlaces, ...golfPlaces(), ...lakePlaces, ...courtPlaces(), ...morePlaces, ...curbPlaces, ...communityWalls()],
};
