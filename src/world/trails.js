// Trails that are really there, traced by road: what roadsurface.js gives a country road by chance, these streets have in
// fact, curb or not. Each: the road's name, the stretch (by z, metres), the side it runs on, its fence.
//   tracedTrails(roads, names) -> Map(road index -> +1 | -1: the side, as ribbon offsets count)
// Espola Road's: decomposed granite, set back from the road behind a lodge-pole fence, on the west side from Mountain Road to
// Willow Ranch Road (City of Poway, Espola Road Safety Improvement Project)
// Past the school: a path of the same stuff winds through the grass on the east side, no fence (USGS aerial photo)
const TRAILS = [{ road: 'Espola Road', z0: -3756, z1: -2405, west: true }, { road: 'Espola Road', z0: -4620, z1: -3925, west: false, bare: true }];
export function tracedTrails(roads, names) {
  const out = new Map(); out.bare = new Set(); // (bare: those with no fence)
  roads.forEach((r, ri) => { const [nm, , , p] = r; if (!p) return; const n = p.length, lo = Math.min(p[1], p[n - 1]), hi = Math.max(p[1], p[n - 1]), T = TRAILS.find(t => names[nm] === t.road && lo >= t.z0 && hi <= t.z1); if (!T) return;
    if (r.x && r.x.o && (p[n - 1] - p[1] > 0) !== T.west) return; // half of a divided street: its other side is the median
    if (T.bare) out.bare.add(ri);
    out.set(ri, (p[n - 1] - p[1] > 0) === T.west ? 1 : -1); }); // (+1 is the side of (-tz, tx): west, for a road drawn southward)
  return out;
}
