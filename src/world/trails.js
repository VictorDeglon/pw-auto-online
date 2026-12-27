// Trails that are really there, traced by road: what roadsurface.js gives a country road by chance, these streets have in
// fact, curb or not. Each: the road's name, the stretch (by z, metres), the side it runs on, its fence.
//   tracedTrails(roads, names) -> Map(road index -> +1 | -1: the side, as ribbon offsets count)
// Espola Road's: decomposed granite, set back from the road behind a lodge-pole fence, on the west side from Mountain Road to
// Willow Ranch Road (City of Poway, Espola Road Safety Improvement Project)
// Past the school: a path of the same stuff winds through the grass on the east side, no fence (USGS aerial photo)
// How a trail lies, across it (d, metres from its middle; half its width hw) and along it (s): what a landscape spline does in Unreal, a
// width and a soft fall at each side with one curve for both the height and the paint. Feet, hooves and tyres have worn it into a shallow
// trough with two lines a little deeper, what they throw out lies along the edges in a low, broken bank, and that sinks into the ground.
//   treadAt(d, s, hw, seed) -> [metres above the ground, how light]
const hs = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, wob = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hs(i) * (1 - u) + hs(i + 1) * u; }, ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function treadAt(d, s, hw, seed = 0) {
  const sd = d < 0 ? 31.7 : 0, a = Math.abs(d) + (wob(s * 0.55 + sd + seed) - 0.5) * 0.3 * ease(hw * 0.5, hw, Math.abs(d)), bank = wob(s * 0.8 + sd * 3 + seed * 2), line = Math.exp(-(((a - hw * 0.34) / (hw * 0.12)) ** 2));
  const bowl = 0.022 + 0.03 * ease(0.1 * hw, hw * 0.9, a) - 0.013 * line, up = (0.025 + 0.06 * bank) * ease(hw * 0.78, hw * 1.02, a), down = ease(hw * 1.02, hw * 1.38, a), lump = (wob(s * 2.7 + d * 1.9 + seed) - 0.5) * 0.014;
  return [(bowl + up + lump) * (1 - down) - 0.05 * down, 1 - 0.09 * line - 0.12 * ease(hw * 0.75, hw, a) * (1 - bank * 0.6) + 0.04 * (1 - ease(0, hw * 0.3, a))];
}
export const TREAD_D = [-1.38, -1.18, -1.02, -0.86, -0.6, -0.34, 0, 0.34, 0.6, 0.86, 1.02, 1.18, 1.38];
const TRAILS = [{ road: 'Espola Road', z0: -3756, z1: -2405, west: true }, { road: 'Espola Road', z0: -4620, z1: -3925, west: false, bare: true }];
export function tracedTrails(roads, names) {
  const out = new Map(); out.bare = new Set(); // (bare: those with no fence)
  roads.forEach((r, ri) => { const [nm, , , p] = r; if (!p) return; const n = p.length, lo = Math.min(p[1], p[n - 1]), hi = Math.max(p[1], p[n - 1]), T = TRAILS.find(t => names[nm] === t.road && lo >= t.z0 && hi <= t.z1); if (!T) return;
    if (r.x && r.x.o && (p[n - 1] - p[1] > 0) !== T.west) return; // half of a divided street: its other side is the median
    if (T.bare) out.bare.add(ri);
    out.set(ri, (p[n - 1] - p[1] > 0) === T.west ? 1 : -1); }); // (+1 is the side of (-tz, tx): west, for a road drawn southward)
  return out;
}
