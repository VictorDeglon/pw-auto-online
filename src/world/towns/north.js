// North Poway, its estates and ranches, the lake, the mountains and the canyons: zones 8, 9, 10, 11 and 13 (src/world/towns/index.js says what goes here; docs/ZONES.md what
// stands there; docs/towns/north.md what is built, from what, and what is left). The places are in north/: paths.js (30 km of trails and dirt roads), lake.js (Lake Poway), woodson.js (Mount Woodson's
// rocks and masts).
import { pathPlaces, pathClear } from './north/paths.js'; import { garageGround } from '../../games/defs.js';
import { LAKE, lakeSkips, lakeClear, lakeFloors } from './north/lake.js';
import { ESTATES, estateClear, estatePlants } from './north/estates.js';
import { SKY, skyClear, creekPlants } from './north/creeks.js';
import { BACK, backSkips, backClear, backPlants } from './north/backcountry.js';
import { SHORE, shoreClear, viewClear } from './north/shore.js';
import { DAMS, damClear, damLand, damLakes } from './north/dams.js'; import { CANYON } from './north/canyon.js';
import { WATERWORKS, waterClear } from './north/waterworks.js';
import { GOLF, golfClear } from './north/golf.js';
import { PASTURE, pastureClear, pasturePlants, pasturePaint } from './north/pasture.js';
import { ROADSIDE, roadsideClear, roadsidePaint } from './north/roadside.js';
import { RANCHYARDS, RANGELOT, ranchyardClear, ranchyardPaint } from './north/ranchyards.js';
import { look, plan } from './north/rules.js';
import { northPlants } from './north/planting.js';
import { northPaint } from './north/worn.js';
import { WOODSON, woodsonClear } from './north/woodson.js';
import { IRON, ironClear } from './north/iron.js';
import { roofSkips } from './north/roofstones.js';
import { BETWEEN, betweenClear, betweenPaint } from './north/between.js';

const clear = [...lakeClear(), ...shoreClear(), ...damClear(), ...woodsonClear(), ...ironClear(), ...estateClear(), ...skyClear(), ...backClear(), ...golfClear(), ...pastureClear(), ...ranchyardClear(), ...roadsideClear(), ...waterClear(), ...pathClear(), ...betweenClear()];
export default {
  id: 'north', boxes: [[-1600, -5600, 100, -3500], [-1600, -8400, 1300, -5600], [1300, -7000, 7500, -4200], [2400, -4200, 5400, -600], [2200, 1300, 6500, 3300]],
  regions: ['green-valley', 'valle-verde', 'lake-poway', 'iron-mountain', 'blue-sky', 'mt-woodson', 'sycamore', 'ramona', 'julian', 'palomar', 'cuyamaca', 'alpine', 'lakeside', 'fallbrook', 'valley-center', 'safari-park', 'lake-hodges', 'mission-trails', 'backcountry', 'county'],
  look, plan, fit: true,
  skip: (flat, cx, cz) => lakeSkips(cx, cz) || backSkips(cx, cz) || roofSkips(cx, cz),
  land: damLand, lakes: damLakes, onFloor: lakeFloors,
  clear: [...clear, ...viewClear(), ...garageGround()], // (the raceway's, the crew's and the jump club's garages: weeds stood in their halls)
  plants: (add, U) => { estatePlants(add, U); creekPlants(add, U); backPlants(add); pasturePlants(add); northPlants(add, U, clear); },
  paint: P => { northPaint(P); pasturePaint(P); ranchyardPaint(P); roadsidePaint(P); betweenPaint(P); },
  places: [...LAKE, ...SHORE, ...DAMS, ...CANYON, ...WOODSON, ...IRON, ...ESTATES, ...SKY, ...BACK, ...PASTURE, ...RANCHYARDS, ...RANGELOT, ...ROADSIDE, ...GOLF, ...WATERWORKS, ...pathPlaces(), ...BETWEEN],
};
