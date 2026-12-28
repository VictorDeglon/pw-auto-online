// Kept lawns. Most of the map is dry and its lawns are tired; a town whose rules want them green has them thick, deep green, cut level every week and trimmed to a line:
// a spade's width of dark soil along every walk, drive, bed and wall, and the grass standing straight up behind it. Rancho Bernardo is one (src/world/towns/ring/rules.js says where).
//   setKept(at, { x0, z0, x1, z1 })   at(x, z) -> whether lawns are kept there. Taken down as one span of x for each of 48 rows, so the shaders can ask without a texture of their own
//   keptAt(x, z)                      the same answer here     lawnYard(cx, cz)   whether the yard of the house in the middle there is a lawn: all of them where they're kept, else about six in ten
//   KEPT_U, KEPT_GLSL                 float keptAt(vec2 p), float keptLawn(vec4 land)   (they come with PAINT_U and PAINT_GLSL of src/nature/paint.js)
// In a kept lawn the paint says something else (paint.js): G is 1 once the spot is painted, B is how far the nearest edge is in metres, less than 0 past it. Between two texels
// that runs in a straight line, so an edge is sharp to a centimetre on a texture of 25.
const N = 48, S = new Float32Array(N * 2), R = [0, 1, 0, 0];
export const KEPT_U = { gKept: { value: S }, gKeptR: { value: R } };
export const KEPT_GLSL = /* glsl */`
uniform vec2 gKept[${N}]; uniform vec4 gKeptR; // each row's first and last x; the first row's z, metres from row to row, on
float keptAt(vec2 p) { float r = (p.y - gKeptR.x) / gKeptR.y; if (gKeptR.z < 0.5 || r < 0.0 || r >= ${N - 1}.0) return 0.0; int i = int(r); vec2 s = mix(gKept[i], gKept[i + 1], r - float(i)); return step(s.x, p.x) * step(p.x, s.y); }
float keptLawn(vec4 land) { return smoothstep(0.46, 0.54, max(land.g, min(land.r, land.a))); } // yard or park, to a line and not a haze
`;
export function setKept(at, { x0, z0, x1, z1, step = 16 }) {
  const dz = (z1 - z0) / (N - 1); let mid = (x0 + x1) / 2; R[0] = z0; R[1] = dz; R[2] = 1;
  for (let i = 0; i < N; i++) { let a = 1e9, b = -1e9; const z = Math.min(z1 - 1, Math.max(z0 + 1, z0 + i * dz)); for (let x = x0 + step / 2; x < x1; x += step) if (at(x, z)) { a = Math.min(a, x - step / 2); b = Math.max(b, x + step / 2); } if (a > b) a = b = mid; else mid = (a + b) / 2; S[i * 2] = a; S[i * 2 + 1] = b; }
}
export function keptAt(x, z) { const r = (z - R[0]) / R[1]; if (!R[2] || !(r >= 0) || r >= N - 1) return false; const i = Math.floor(r), f = r - i; return x >= S[i * 2] + (S[i * 2 + 2] - S[i * 2]) * f && x <= S[i * 2 + 1] + (S[i * 2 + 3] - S[i * 2 + 1]) * f; }
const hsh = v => { const t = Math.sin(v * 12.9898) * 43758.5453; return t - Math.floor(t); };
export const lawnYard = (cx, cz) => keptAt(cx, cz) || hsh(Math.round(cx) * 0.137 + Math.round(cz) * 0.311) < 0.6;
