// A tree in a car park or in a walk stands in a bed of its own: a square of curb, earth and bark in it, what blew in, a tuft at a corner. Which trees: wellland.js. For any place: wells(P, id)
import { WELLS } from './wellland.js';
const CURB = 0xc4baa8, EARTH = [0x6b523b, 0x74593f, 0x7d6347];
export const hasWells = id => !!WELLS[id];
export function wells(P, id) { const L = WELLS[id] || []; for (let i = 0; i < L.length; i += 4) { const x = L[i] - P.C.x, z = L[i + 1] - P.C.z, up = L[i + 3] / 100, h = up ? 0.09 : 0.15, a = up ? 0.72 : 0.92, t = up ? 0.09 : 0.14;
  P.at(x, P.gy(x, z) + up, z, L[i + 2] / 57.2958, () => { for (const s of [-1, 1]) { P.box(-a, a, -0.16, h, s < 0 ? -a : a - t, s < 0 ? -a + t : a, CURB, { mat: 'k:cast', skip: 'y-' }); P.box(s < 0 ? -a : a - t, s < 0 ? -a + t : a, -0.16, h, -a + t, a - t, CURB, { mat: 'k:cast', skip: 'y-z+z-' }); }
    P.box(-a + t, a - t, 0, h - 0.045, -a + t, a - t, P.pick(EARTH), { mat: 'dg', skip: 'y-x+x-z+z-' });
    P.near(() => { for (let k = 0; k < 3; k++) if (P.rnd() < 0.6) P.tuft((P.rnd() < 0.5 ? -1 : 1) * (a - t - 0.12), h - 0.05, P.R(-a + t + 0.1, a - t - 0.1), P.rnd() < 0.75 ? 'grass' : 'flowers', P.R(0.5, 0.95)); }); }); } }
