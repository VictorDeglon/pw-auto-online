// Where Poway's own ground ends and the next tile's begins. Poway's posts stand 12.8 m apart, a tile's 31 m, from another survey, and nothing joined the two: along half of the 53 km line round Poway the ground went up or
// down more than a metre in one straight step (eleven at the worst), and you fell or were lifted as you crossed it. Now a tile's ground is as high as Poway's on the line and comes back to its own survey over REACH metres.
//   createRim({ rect, T, core })     rect: Poway's ground [x0, z0, x1, z1]; T: a tile's side; core(x, z): Poway's bare land. ->
//     near(x, z)                     does the tile that starts there have any ground to change?
//     at(x, z, raw)                  the land outside Poway; raw(x, z): the tile's own survey (all of it, under Poway too)
//     cell(x, z, c)                  the line runs through (or along) that cell, c wide: it needs small triangles, and its land is at(), not what lies straight between its corners
//     inside(x, z, m)                on Poway's ground, m metres in from the line
export const REACH = 260;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), IN = 0.3; // (IN: read a hand's breadth inside: on the line itself Poway's land has no next post)
export function createRim({ rect, T, core }) {
  const [x0, z0, x1, z1] = rect, lo = v => { const t = Math.floor(v / T) * T; return v - t < 60 ? t : v; }, hi = v => { const t = Math.ceil(v / T) * T; return t - v < 60 ? t : v; };
  const R = [lo(x0), lo(z0), hi(x1), hi(z1)]; // where the line runs just inside a tile's border it is moved out to that border: the tiles on both sides have to agree there, and neither can see into the other
  const inside = (x, z, m = 0) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;
  const edge = (x, z) => { const X = clamp(x, x0 + IN, x1 - IN), Z = clamp(z, z0 + IN, z1 - IN), d = Math.hypot(x - X, z - Z), h = core(X, Z); if (d <= IN * 1.5) return h; const g = (h - core(X - (x - X) / d * 20, Z - (z - Z) / d * 20)) / 20; return h + clamp(g, -0.5, 0.5) * d; }; // (between the line and that border: on at Poway's own slope)
  return { R, inside, near: (x, z) => x <= R[2] + REACH && x + T >= R[0] - REACH && z <= R[3] + REACH && z + T >= R[1] - REACH && !(x >= x0 && x + T <= x1 && z >= z0 && z + T <= z1),
    at(x, z, raw) { const X = clamp(x, R[0], R[2]), Z = clamp(z, R[1], R[3]), d = Math.hypot(x - X, z - Z); if (d < 1e-6) return edge(x, z); const h = raw(x, z); if (d >= REACH) return h; const q = 1 - d / REACH; return h + (edge(X, Z) - raw(X, Z)) * q * q * (3 - 2 * q); },
    cell: (x, z, c) => x <= R[2] && x + c >= R[0] && z <= R[3] && z + c >= R[1] && !(x >= x0 && x + c <= x1 && z >= z0 && z + c <= z1) };
}
