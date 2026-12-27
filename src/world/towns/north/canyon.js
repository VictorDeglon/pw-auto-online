// The canyon round Ramona's dam: its hillsides are strewn with pale granite, the game sets some from data/boulders.js, these are the rest that the USGS aerial (NAIP, public domain) shows.
import { yard, granite } from './kit.js'; import { RAMONA_STONES } from './dam-data.js'; import { RAM } from './dams.js';
const h1 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
export const stoneList = () => { const S = RAMONA_STONES, st = []; for (let i = 0; i < S.length; i += 3) { const x = S[i], z = S[i + 1], w = S[i + 2], u = h1(x, z), v = h1(z, x + 3), t = u * 6.283;
    st.push({ x, z, w, sink: w * (0.1 + v * 0.08), flat: 0.72 + v * 0.35, turn: t, pick: u });
    // what broke off it lies at its foot, mostly downhill of it; the photo is too coarse to show these
    const n = w > 4 ? 4 : w > 2.6 ? 3 : 2; for (let k = 0; k < n; k++) { const a = t + k * 2.1 + v, d = w * 0.5 + 0.3 + h1(x + k, z) * w * 0.55, s = 0.35 + h1(z + k, x) ** 2 * w * 0.28; st.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, w: s, sink: s * 0.16, turn: a * 3, pick: h1(x + k * 7, z) }); } } return st; };
function* stones(C) { yield* granite(C.THREE); const Y = yard(C); yield* Y.field(stoneList(), { faces: 45000, mid: 60000, least: 0.0095 }); Y.done({}); }
export const CANYON = [{ id: 'ramona-stones', x: (RAM.box[0] + RAM.box[2]) / 2, z: -7020, r: 560, near: 1100, build: stones }];
