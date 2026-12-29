// Is a place outside Poway set down on the ground as it will stay? (src/world/towns/settled.js, index.js) The town builder with tiles that come in slowly, no browser, a second:   node tools/world/towns/settled.mjs
import { groundWatch, groundUnder, moved } from '../../../src/world/towns/settled.js';
let bad = 0; const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? 'right  ' : 'WRONG  ') + what + (ok ? '' : ': ' + JSON.stringify(got) + ', not ' + JSON.stringify(want))); };
const T = 2000, tiles = new Map(), you = { x: 1000, z: 1000 }, all = new Set(['0_0', '1_0', '3_0', '0_1']), at = (x, z) => tiles.get(Math.floor(x / T) + '_' + Math.floor(z / T));
const O = { ready: true, idx: { tile: T }, tiles, meshAt: (x, z) => at(x, z) ? (at(x, z).built ? 5.2 : 5) : null, builtAt: (x, z) => !!(at(x, z) && at(x, z).built) || !all.has(Math.floor(x / T) + '_' + Math.floor(z / T)) };
const ready = groundWatch({ outer: () => O, core: x => x < 0, focus: () => you, view: () => 1100 });
is('nothing has come: wait', ready(1000, 1000), 0); tiles.set('0_0', { built: false });
is('only the posts have come, and you stand there: wait', ready(1000, 1000), 0); tiles.get('0_0').built = true;
is('the ground stands: go', ready(1000, 1000), 2);
is('it reaches into the next tile, which is still to come: wait', ready(1970, 1000), 0); tiles.set('1_0', { failed: true });
is('the next tile will never come: go', ready(1970, 1000), 2); tiles.set('3_0', { built: false });
is('five kilometres off, only posts: go by them, look again', ready(7000, 1000), 1); you.x = 6000;
is('you have come nearer, it is being built: wait', ready(7000, 1000), 0); tiles.get('3_0').broken = true;
is('its building failed: go by the posts', ready(7000, 1000), 2);
is('Poway’s own ground: go', ready(-500, 1000), 2);
is('at the edge of the world, no tile beyond: go', ready(1000, 10), 2);
const flat = groundUnder(() => 5, 0, 0); is('20 cm higher counts as moved', moved(flat, groundUnder(() => 5.2, 0, 0)), true); is('2 cm does not', moved(flat, groundUnder(() => 5.02, 0, 0)), false);
console.log(bad ? bad + ' wrong' : 'all as it should be'); process.exit(bad ? 1 : 0);
