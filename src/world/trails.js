// Trails that are really there, traced by road: what roadsurface.js gives a country road by chance, these streets have in
// fact, curb or not. Each: the road's name, the stretch (by z, metres), the side it runs on, its fence.
//   tracedTrails(roads, names) -> Map(road index -> +1 | -1: the side, as ribbon offsets count)
// Espola Road's: decomposed granite, set back from the road behind a lodge-pole fence, on the west side from Mountain Road to
// Willow Ranch Road (City of Poway, Espola Road Safety Improvement Project)
const TRAILS = [{ road: 'Espola Road', z0: -3756, z1: -2405, west: true }];
export function tracedTrails(roads, names) {
  const out = new Map();
  roads.forEach(([nm, , , p], ri) => { const T = p && TRAILS.find(t => names[nm] === t.road); if (!T) return; const n = p.length, z = [p[1], p[n - 1]]; if (Math.min(...z) < T.z0 || Math.max(...z) > T.z1) return;
    out.set(ri, (p[n - 1] - p[1] > 0) === T.west ? 1 : -1); }); // (+1 is the side of (-tz, tx): west, for a road drawn southward)
  return out;
}
