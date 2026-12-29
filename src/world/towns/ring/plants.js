// The trees the owners of halls and offices plant: one every so often in the strip before the front, pines and gums round the offices, colour by the sign. (The beds along
// the walls are green.js's; trees seen from the air are in the game already; lawns grow by themselves.)
import { hallOf } from './tiltup.js';
import { SIGNS, LOTS } from './lots.js'; import { LOTS2 } from './lots2.js';
import { WALLS } from './walldata.js';
import { bankPlants } from '../../../nature/banks.js';
import { rng, pick } from './kit.js';
import { ALONG } from './beddata.js';
import { SITES as MESA } from './sites2.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)
export const ringPlants = (halls, offices) => (add, U) => {
  const G = U.heightAt, bed = (H, r, office) => {
    const kind = r(), tree = office ? pick(r, ['pine', 'eucalyptus', 'eucalyptus', 'crape', 'jacaranda']) : pick(r, ['crape', 'jacaranda', 'eucalyptus', 'palm_queen', 'pine', 'olive']);
    for (const e of H.E) { const front = e === H.front; if (H.docks.has(e.i) || e.L < 7 || !front && r() < (office ? 0.15 : 0.55)) continue;
      if (front || office) for (let v = 5 + r() * 5; v < e.L - 3; v += 10 + r() * 9) { if (front && Math.abs(v - e.L / 2) < 6) continue; add(tree, ...e.at(v, (office ? 5 : 3.6) + r() * 2.4), tree === 'crape' ? 3.4 + r() * 1.6 : tree === 'palm_queen' ? 7 + r() * 4 : tree === 'eucalyptus' || tree === 'pine' ? 8 + r() * 8 : 4.5 + r() * 2.5); } }
    const s = SIGNS[H.id]; if (s) { const c = Math.cos(s[2]), n = Math.sin(s[2]); for (let i = 0; i < 26; i++) { const u = (r() - 0.5) * 6.4, v = (r() < 0.5 ? -1 : 1) * (0.75 + r() * 1.3); add(r() < 0.55 ? 'gazania' : 'shrub', s[0] + u * c - v * n, s[1] + u * n + v * c, 0.3 + r() * 0.25); } if (kind < 0.6) for (const q of [-1, 1]) add(pick(r, ['crape', 'palm_queen', 'olive']), s[0] + q * (4.5 + r()) * c + 1.8 * n, s[1] + q * (4.5 + r()) * n - 1.8 * c, 4 + r() * 2.5); }
  };
  for (const s of halls) bed(hallOf(s, G), rng(s[0] * 71 + 9), false); for (const s of offices) bed(hallOf(s, G), rng(s[0] * 71 + 9), true);
};

// Outside the core, where the air survey counted no trees: wherever the photo shows a deep green strip along a building (beddata.js), a row of what is planted in that place,
// a few of another kind, one missing here and there, shrubs under them.
const STREET = { // [the kinds, commonest first], how tall, give or take, how far apart
  utc: [['eucalyptus', 'eucalyptus', 'pine', 'jacaranda'], 13, 6, 9], library: [['eucalyptus'], 19, 6, 7], sorrento: [['eucalyptus', 'sycamore', 'pine'], 11, 5, 10], kearny: [['palm_queen', 'jacaranda', 'crape', 'eucalyptus'], 7, 3, 12], 'miramar-road': [['palm_fan', 'eucalyptus', 'pepper'], 9, 4, 15], 'air-station': [['eucalyptus', 'pine'], 12, 5, 19], 'carmel-valley': [['jacaranda', 'sycamore', 'olive', 'palm_queen'], 7.5, 3, 9], 'scripps-offices': [['eucalyptus', 'eucalyptus', 'eucalyptus', 'pine'], 17, 7, 8] };
export function alongPlants(add, U) {
  let n = 0; for (const k in MESA) { const [kinds, tall, more, gap] = STREET[k] || STREET.kearny; for (const s of MESA[k]) { const A = ALONG[s[0]]; if (!A) continue; const W = A.split(','), H = hallOf(s, () => 0), r = rng(s[0] * 37 + 11), own = kinds[Math.min(kinds.length - 1, r() * r() * kinds.length | 0)];
    for (const e of H.E) { const w = W[e.i] || '', c = e.L / Math.max(1, w.length); if (!w || H.docks.has(e.i)) continue; let next = 2 + r() * gap; for (let u = 1; u < e.L - 1; u += 1.7 + r() * 0.8) { const q = w[Math.min(w.length - 1, u / c | 0)]; if (q !== '2') continue; const at = o => e.at(u, o), door = e === H.front && Math.abs(u - e.L / 2) < 4; if (u > next && !door) { next = u + gap * (0.75 + r() * 0.6); if (r() < 0.92) { const sp = r() < 0.8 ? own : pick(r, kinds), p = at(4.6 + r() * 2); if (!U.offLimits(...p, 0.8)) { add(sp, ...p, Math.max(3, (sp === 'crape' || sp === 'olive' ? 4.6 : tall) + (r() - 0.45) * more)); n++; } } } if (r() < 0.42) { const p = at(3.2 + r() * 2.6); if (!U.offLimits(...p, 0.5)) { add(pick(r, ['shrub', 'shrub', 'bush', 'rosemary', 'gazania']), ...p, 0.35 + r() * 0.6); n++; } } } } } }
  return n;
}

// ---------------------------------------------------------------- the ground between: banks, car park edges, the slopes cut and filled to make level pads
// The city asks for a hedge between a car park and what lies next to it, high enough to hide a bumper; where the pad stands above or below its neighbour there is a slope
// instead, planted when it was graded: a mat low down that holds the soil, bushes in it, a gum or a pine every dozen metres. Plantings run on for thirty metres, then change.
const CORE = [[-5969, -8391, -2300, 700], [-1600, 1400, 2200, 3275]], inCore = (x, z) => CORE.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
const SLOPE = [ // [the mat, bushes, trees]
  [['iceplant', 0.24], ['shrub', 'shrub', 'bottlebrush'], ['eucalyptus', 11, 7]], [['gazania', 0.3], ['shrub', 'bush', 'chap'], ['pine', 9, 5]], [['chap', 0.5], ['shrub', 'chap', 'sage'], ['eucalyptus', 12, 7]], [['sage', 0.55], ['chamise', 'sage', 'yucca'], ['pepper', 6, 2.5]], [['iceplant', 0.22], ['chap', 'bush', 'sage'], ['oak', 6, 3]] ];
// (a lot's asphalt is laid four metres past its outline where the ground is level: is a spot on some lot's?)
let LG = null; const paved = (x, z) => { if (!LG) { LG = new Map(); for (const f of [...LOTS, ...LOTS2]) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); } for (let i = Math.floor((a - 5) / 64); i <= Math.floor((c + 5) / 64); i++) for (let j = Math.floor((b - 5) / 64); j <= Math.floor((d + 5) / 64); j++) { const k = i * 100003 + j; (LG.get(k) || LG.set(k, []).get(k)).push(f); } } }
  return (LG.get(Math.floor(x / 64) * 100003 + Math.floor(z / 64)) || []).some(f => { let n = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const dx = f[i] - f[j], dz = f[i + 1] - f[j + 1], t = Math.max(0, Math.min(1, ((x - f[j]) * dx + (z - f[j + 1]) * dz) / (dx * dx + dz * dz || 1))); if (hyp(x - f[j] - dx * t, z - f[j + 1] - dz * t) < 4.35) return true; if (f[i + 1] > z !== f[j + 1] > z && x < dx * (z - f[i + 1]) / dz + f[i]) n = !n; } return n; }); };
export function edgePlants(add, U) {
  const G = U.heightAt, off = U.offLimits || (() => false), n = { hedge: 0, slope: 0, trees: 0, bank: 0 };
  for (const f of [...LOTS, ...LOTS2]) { const N = f.length / 2; let A = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; A += f[i * 2] * f[j * 2 + 1] - f[j * 2] * f[i * 2 + 1]; } const sg = A > 0 ? 1 : -1, r = rng(Math.round(f[0] * 3 + f[1] * 7)), S = SLOPE[r() * SLOPE.length | 0], hedge = r() < 0.6 ? 'shrub' : 'bottlebrush', tall = 0.65 + r() * 0.35; let run = r() < 0.7, tree = 3 + r() * 8;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, ax = f[i * 2], az = f[i * 2 + 1], L = hyp(f[j * 2] - ax, f[j * 2 + 1] - az); if (L < 5) continue; const tx = (f[j * 2] - ax) / L, tz = (f[j * 2 + 1] - az) / L, nx = tz * sg, nz = -tx * sg; // (out of the car park)
      for (let u = 1.2; u < L - 1; u += 1.35 + r() * 0.4) { if (r() < 0.05) run = !run; const at = o => [ax + tx * u + nx * o, az + tz * u + nz * o]; const y0 = G(...at(0.4)), y1 = G(...at(3.2)), up = (y1 - y0) / 2.8, flat = Math.abs(up) < 0.17; if (off(...at(flat ? 4.9 : 1.2), 0.9)) continue; tree -= 1.5;
        if (flat) { if (run) { const p = at(4.9 + (r() - 0.5) * 0.3), h = tall * (0.82 + r() * 0.4); if (!paved(...p)) { add(hedge, ...p, h); n.hedge++; } } continue; } /* (behind the asphalt's curb) */
        for (let o = 0.9, y = y0; o < 24; o += 2.05) { const p = at(o + (r() - 0.5) * 0.9), h = G(...p); if (o > 2 && (h - y) / 2.05 * Math.sign(up) < 0.1 || off(...p, 1.1)) break; y = h; const q = r(); if (q < 0.1) continue; if (q < 0.74) add(S[0][0], ...p, S[0][1] * (0.8 + r() * 0.6)); else add(pick(r, S[1]), ...p, 0.6 + r() * 0.8); n.slope++; if (tree < 0 && o > 2.5 && r() < 0.3) { add(S[2][0], ...at(o + 0.8), S[2][1] + (r() - 0.4) * S[2][2]); n.trees++; tree = 9 + r() * 13; } } } } }
  const D = typeof window !== 'undefined' && window.POWAY_DATA; if (D && D.roads) for (const b of bankPlants({ roads: D.roads, zones: CORE, side: () => [1.7, 0], groundAt: G, homes: (x, z) => WALLED(x, z), max: 45000 })) { add(b.sp, b.x, b.z, b.by === 'w' ? (b.sp === 'iceplant' ? 0.2 + b.s * 0.03 : 0.2 + b.s * 0.25) : b.s); n.bank++; }
  return n;
}
const cells = new Set(); const WALLED = (x, z) => { if (!cells.size) for (const t in WALLS) for (const w of WALLS[t].walls) for (let i = 1; i + 1 < w.length; i += 2) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) cells.add((Math.floor(w[i] / 40) + a) + ',' + (Math.floor(w[i + 1] / 40) + b)); return cells.has(Math.floor(x / 40) + ',' + Math.floor(z / 40)); }; // (houses stand behind a community wall)

// ---------------------------------------------------------------- how the ground has been used (src/nature/paint.js)
export function ringPaint(P) {
  for (const f of [...LOTS, ...LOTS2]) { const N = f.length / 2, r = rng(Math.round(f[0] * 5 + f[1] * 11)); let A = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; A += f[i * 2] * f[j * 2 + 1] - f[j * 2] * f[i * 2 + 1]; } const sg = A > 0 ? 1 : -1;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, k = (i + 2) % N, a = [f[i * 2], f[i * 2 + 1]], b = [f[j * 2], f[j * 2 + 1]], c = [f[k * 2], f[k * 2 + 1]], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 9) continue; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = tz * sg, nz = -tx * sg;
      P.brush([a[0] + tx + nx * 0.7, a[1] + tz + nz * 0.7, b[0] - tx + nx * 0.7, b[1] - tz + nz * 0.7], 0.75, [-0.35, -0.3, -0.35, 0.3], { soft: 0.7, rag: 0.5, freq: 0.7, grit: 0.5 }); // the edge by the curb: hot, trodden, first to dry
      if (r() < 0.3) { const u = L * (0.2 + r() * 0.6), l = 4 + r() * 5, s = (r() - 0.5) * 4; P.brush([a[0] + tx * u, a[1] + tz * u, a[0] + tx * (u + s * 0.5) + nx * l * 0.5, a[1] + tz * (u + s * 0.5) + nz * l * 0.5, a[0] + tx * (u + s) + nx * l, a[1] + tz * (u + s) + nz * l], 0.42, [-1, -0.8, -0.3, 0.95], { soft: 0.45, rag: 0.4, freq: 1.1, grit: 0.2 }); } // where people step over to the street
      if (r() < 0.22) { const u = L * r(); P.brush([a[0] + tx * u + nx * 2.4, a[1] + tz * u + nz * 2.4], 1.4 + r() * 1.6, [0.4, 0.75, 0.8, 0], { soft: 0.8, rag: 0.6, freq: 0.9, grit: 0.2 }); } // a sprinkler that leaks
      const l2 = hyp(c[0] - b[0], c[1] - b[1]); if (l2 > 9 && r() < 0.25) { const x = (c[0] - b[0]) / l2, z = (c[1] - b[1]) / l2; P.brush([b[0] - tx * 2.6 + nx, b[1] - tz * 2.6 + nz, b[0] + (nx + z * sg) * 0.9, b[1] + (nz - x * sg) * 0.9, b[0] + x * 2.6 + z * sg, b[1] + z * 2.6 - x * sg], 0.7, [-0.9, -0.7, -0.4, 0.85], { soft: 0.5, rag: 0.45, freq: 1.0, grit: 0.35 }); } } } // tyres and feet cut the corner
  for (const t in WALLS) for (const w of WALLS[t].walls) { const p = []; for (let i = 1; i + 1 < w.length; i += 2) p.push(w[i], w[i + 1]); if (p.length > 3) P.brush(p, 0.9, [0.3, 0.7, 0.1, 0.05], { soft: 0.8, rag: 0.5, freq: 0.8, grit: 0.4 }); } // no mower reaches the foot of a wall
}
