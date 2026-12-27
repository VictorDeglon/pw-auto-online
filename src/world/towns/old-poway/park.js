// Two things the park's buildings share: how a wall is cut round its openings, and a gable standing over an eave.
// Walls are [x, z] corners walked with the house on the left.
import { C } from './parts.js';
const rect = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export { rect };

// a gable of its own standing over an eave, on a bench whose x runs along that eave and whose +z looks out: half width hw, slope gs, over a roof of slope sl; Z: the eave
export function crossGable(P, Z, ye, hw, gs, sl, o = {}) {
  const pr = o.pr ?? 0.35, yg = ye + hw * gs, back = (yg - ye) / sl, col = o.col, tr = o.trim, up = 0.035, n1 = P.nrm([-gs, 1, 0]), n2 = P.nrm([gs, 1, 0]);
  P.slope([-hw, ye + up, Z], [-hw, ye + up, Z + pr], [0, yg + up, Z + pr], [0, yg + up, Z - back], col, { under: 1 }); P.slope([hw, ye + up, Z + pr], [hw, ye + up, Z], [0, yg + up, Z - back], [0, yg + up, Z + pr], col, { under: 1 }); P.caps([0, yg + up, Z + pr], [0, yg + up, Z - back + 0.1], n2, n1, col);
  for (const s of [-1, 1]) { P.board([s * (hw + 0.03), ye - 0.06, Z + pr + 0.014], [0, yg - 0.045, Z + pr + 0.014], 0.026, 0.19, tr, { peel: 0.55, up: P.nrm([s * gs, 1, 0]) }); P.near(() => P.board([s * hw, ye + up + 0.03, Z - 0.02], [0, yg + up + 0.03, Z - back], 0.12, 0.004, C.galv, { rough: 0.4, metal: 0.8, rust: 0.3, up: P.nrm([-s * gs * 0.5, 1, sl * 0.5]) })); }
}

export const cuts = (a, b, open, y0, y1) => { let L = [[a, b]]; for (const o of open) if (o.y0 < y1 - 1e-3 && o.y1 > y0 + 1e-3) L = L.flatMap(([p, q]) => o.x1 <= p || o.x0 >= q ? [[p, q]] : [[p, o.x0], [o.x1, q]].filter(s => s[1] - s[0] > 0.01)); return L; };
