// What of the airport is built when you come near, and from where. Each a file of its own in this folder.
import { buildField } from './paving.js'; import { shellOf } from './shell.js'; import { curbOf } from './curbs.js'; import { buildNorth, buildSouth, garageT, buildRental } from './others.js';
import { full } from './kit.js'; import { gatesOf } from './gates.js'; import { insideOf } from './inside.js'; import { frontOf } from './front.js';
// the zones of the insides: [terminal, id, x, z, how far it reaches] as tools/world/airport/shells.py has them
const ZONES = [['t1', 't1a', -14945, 25224, 91], ['t1', 't1b', -14825, 25259, 95], ['t1', 't1c', -14682, 25279, 97], ['t1', 't1d', -14522, 25325, 98], ['t2', 't2a', -15945, 25215, 82], ['t2', 't2b', -15756, 25190, 132], ['t2', 't2c', -15793, 25036, 99], ['t2', 't2d', -15495, 25207, 153], ['t2', 't2e', -15531, 25078, 92]];
const L = [{ id: 'field', x: -14600, z: 25050, r: 2600, near: 2700, build: buildField }, { id: 't1', x: -14750, z: 25265, r: 1500, near: 1600, build: shellOf('t1') }, { id: 't2', x: -15690, z: 25150, r: 1500, near: 1600, build: shellOf('t2') },
  { id: 'north', x: -13960, z: 24740, r: 1500, near: 1600, build: buildNorth }, { id: 'south', x: -15160, z: 25300, r: 1500, near: 1600, build: buildSouth },
  { id: 'curb1', x: -14940, z: 25305, r: 700, near: 800, build: curbOf('t1') }, { id: 'curb2', x: -15640, z: 25280, r: 700, near: 800, build: curbOf('t2') },
  { id: 'front1', x: -14920, z: 25305, r: 330, near: 400, build: frontOf('t1') }, { id: 'front2', x: -15640, z: 25272, r: 330, near: 400, build: frontOf('t2') },
  { id: 'garage1', x: -15092, z: 25360, r: 900, near: 1000, build: garageT('t1') }, { id: 'garage2', x: -15683, z: 25377, r: 900, near: 1000, build: garageT('t2') }, { id: 'rental', x: -13602, z: 24623, r: 1100, near: 1200, build: buildRental },
  { id: 'gates1', x: -14690, z: 25200, r: 1300, near: 1400, build: gatesOf('t1') }, { id: 'gates2', x: -15640, z: 25090, r: 1300, near: 1400, build: gatesOf('t2') }, { id: 'apron', x: -13900, z: 24850, r: 1300, near: 1400, build: gatesOf('') },
  ...ZONES.map(([t, id, x, z, r]) => ({ id, x, z, r: r + 130, near: r + 170, build: insideOf(t, id) }))];
export const PLACES = L.map(p => ({ ...p, build: C => p.build(full(C)) }));
