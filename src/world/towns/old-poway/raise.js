// How a place of the kit is put up while you drive by: a little at a time, so that no picture has to wait for it (../index.js gives each place three milliseconds a picture). All at one go a shop row takes one to two seconds.
//   *raise(C, id, parts, o)   parts: functions of (P, C), one after another; whatever they put off with P.later() (a shop, a room) comes next, a piece at a time, and P.finish(o) turns it all into meshes
// The painted signs wait for their letters (at most two and a half seconds), are painted once, and their sheet is cut to size; it leaves the graphics card when the place is dropped.
import { partsFor } from './parts.js';
import { lettered, signs } from '../city/sheets.js';
import { walkIns } from './walkin.js';
export function* raise(C, id, parts, o = {}) {
  const P = partsFor(C, id); P.slow = !C.all; while (!lettered(P)) yield; P.redrawn = true;
  for (const f of parts) { f(P, C); yield; }
  yield* P.finish(o); if (P.WALK) yield* walkIns(C, P); if (C.spot) for (const [what, x, y, z] of P.SPOTS || []) C.spot(what, x + C.x, y, z + C.z); /* (the bench works in the place's own metres, the game's spots in the map's) */ if (!globalThis.process?.versions?.node) signs(C);
}
