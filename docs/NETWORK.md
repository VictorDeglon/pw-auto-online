# The road network: one map, joined up

How every part of the map connects by road, what is missing, and how to build it: levels, bridges, tunnels, signs, and a
base set of buildings on the outskirts. Real roads first; something invented only where the real data leaves a problem.

**Status: surveyed and designed. Nothing below is built yet.**

## What is there now (surveyed from the game's own data)

- **The streets do hang together.** Outside the core: 38,100 km of streets for cars (classes 0 to 5), 37,500 km of them in one
  piece that also joins the core. All freeways and main roads meet the core's own within half a metre at its border,
  except one side of Pomerado Road in the north (2 m) and one of Route 67 in the south (6.5 m).
- **They have no levels.** 3,275 places outside the core where one road crosses another without a junction, and every one lies
  flat: freeways, ramps and streets cut through each other. The map data marks 3,263 of them as a bridge or a tunnel
  (3,086 one road a bridge, 122 both, 55 a tunnel); 12 have no mark.
  Cause: a tile's edges carry the mark (`e[8]`: 1 bridge, 2 tunnel; copies of neighbours' roads in `x[3]`), but
  `src/world/outer.js` makes its `RoadSurface` without `levels`, and decks (`deckAt`), barriers and
  `src/world/bridges.js` are only asked for in the core.
- **The ring round the core has streets and no houses:** about 1.4 km deep in the north (z -8391 to -6900), 0.5 km in the
  south (z 2800 to 3275). `poway-data.js` has no buildings there; the tiles leave out everything inside the core's bounds.
- **Islands:** 1,856 groups of streets, 612 km, have no road to the rest. 62 of them have more than 300 m of real street. The
  biggest is in Tijuana (93 km), then one at the north edge (49 km). Why is not checked:
  probably the map's edge, and parking aisles and driveways, which the map builder leaves out.
- **Joins to the core for cars: 192.** 51 miss their street by over 15 m, all service roads (the core's ring was filled
  without them). Several streets change width at the border, by up to 8 m (North Brookville Drive, Spring Canyon Road,
  Cypress Canyon Road, I 15 and its express lanes).
- **No signs out there** beyond stop signs, signals and crossings: no guide signs, exits, shields, mile markers or
  billboards. The core has some (`src/world/roadsigns.js`, `guideSigns`).
- **Ground:** a tile's ground has a point every 31 m, only ever pushed down under roads. It can't show an embankment or a cut.

## Heights: solved once, for the whole county

A road's height must be the same whichever tile asks. Two neighbours each solving it from their own copy of the road will not
agree on a bridge or its approaches, so the heights are worked out offline and stored.

`tools/world/grades.mjs` (to write) -> `assets/world/g/<i>_<j>.json.gz`: for each of the tile's edges and copies, in the
tile's order, heights every 12 m or so (centimetres, second differences) and its spans `[from, to, bridge or tunnel, layer]`.
Classes 0 to 5, and any path that is marked. Expected size 3 to 5 MB in all (an estimate).

1. Join edges into streets: at each node the two pieces that carry straight on (as `_street` in `evengrade.js`).
2. Order: freeways, main roads, ramps, side streets. Each street is one line, Whittaker's smoother (`even()` in
   `src/world/towns/coast/evengrade.js`), held to the height of any bigger road it meets.
3. In a bridge or tunnel the land counts for almost nothing, so the line runs straight from end to end.
4. Each crossing: who is above comes from the map's `layer`, then from which one is the bridge. If the gap is short of
   6.9 m (3.6 m for a path) the upper road goes up and the lower one down, about two to one; by the sea only up. Solve
   again; about ten rounds.
5. Steepest allowed: freeway 6 %, ramp 8 %, main road 9 %, collector 12 %, local 17 %. Where a street breaks it, the land counts for less.
6. The 12 crossings with no mark: a freeway gets a bridge over it, two small streets get a junction.
7. Where a street joins the core its last 120 m ease to the core's own height, in the game.

In the game: `RoadSurface` takes the finished lines and spans (`opts.given`), skips its own lifts for them, and `profileAt` answers
from them. `outer.js` gets `deckAt`; `outerRoads()` in index.html asks it after the core; `paveRoadSteps` leaves walks and curbs off
the decks of any surface, not only the core's; `buildBridges` runs a tile at a time and its barriers go into the collision.

## Ground that follows

Ground cells where the road stands more than about 0.8 m off the land are cut finer (8 by 8, 4 m; 16 by 16 at a tunnel mouth) with the
built height at each point, edges matched to the coarse neighbours, and `meshAt` answers the same. Where two roads run side by side at different heights: a retaining wall,
not a slope. An embankment over about 9 m: a longer bridge instead.

## Bridges and tunnels

- Box girders as now, but the spans grow with the height: 26 m between columns for a street, up to 110 m for a high one.
- Known bridges get their own shape and height: the Coronado bay bridge (about 61 m clear, a long curve), the Pine Valley bridge, the
  Lilac Road arch over I 15. Check each against a public source first.
- Tunnels: 42 pieces are marked, 6 of them footpaths. Most are short lids under a street or a freeway. A tunnel is the
  mirror of a deck: you are in it only while your height is between its floor and 5.5 m above. It needs a portal, a lined
  tube, lamps, reflectors and a hole in the ground mesh.
- An invented tunnel only where a hill stands more than about 16 m over an even grade for more than 60 m.

## Signs, markers, billboards

Exit numbers (625 of 1,036 mapped exits), 20 mapped mile markers, and where signs say each ramp goes (4,721 tagged ways) are in the public map data. Guide
signs before each exit and at the gore, route shields, speed limits, curve and grade warnings, clearance on low bridges, bridge
names, reflectors and delineators, postmiles. Billboards along freeways and entries to towns, with original names only.
Sidewalks and curbs only where it is built up (`RoadSurface` decides by how dense the houses are): country roads keep a dirt shoulder.

## The outskirts: a base set to build on

- **The ring:** its real footprints (OpenStreetMap, ODbL) as buildings of the core, before the road surface is made, so that
  `src/world/pads.js` levels each lot and streets there get their walks.
- **Along the new links and the last streets of each town:** levelled lots with a drive and a base building each: storage, farm
  sheds, a petrol station, a motel, a nursery, workshops. A list in `data/`, so a town's session can take one over.
- **The land in between (done 2026-12-28):** `node tools/world/outskirts.mjs --write` lays small makeshift grids on flat, open, unprotected land with
  no street or building of its own: 111 of them, 156 km of streets joined to real roads at real junctions, 4,137 base buildings (homes, workshops,
  storage, farms, a motel or a petrol station by the main road), some lots left empty; the ground under each is one gentle plane. `--clear` takes
  them out again. A town's session that wants one over takes the tile's `gr` out and designs the place. Then `grades.mjs --write`.
- **Empty real streets (done 2026-12-28):** `tools/world/footprints.py` puts the real outline of every house on the county's streets
  (`assets/world/f/`, `data/corefill.json`; Microsoft's open building outlines, ODbL), 466,485 of them.
- **The map's edge:** a road that runs out gets a proper end: a turnaround, a barrier, a sign; freeways a crossover back.

## Order of work

1. `grades.mjs` and its check (clearance at all 3,275 crossings, slopes, equal heights at every tile border).
2. The game's side: given heights, decks, barriers, finer ground. One stretch first, a freeway junction near the core, looked at in pictures.
3. Tunnels. 4. Width changes at the border, service roads, islands worth joining. 5. The ring's houses. 6. Signs and billboards. 7. Lots
on the outskirts and the map's edge. 8. Drive the main routes offline (bumps, gaps, clearance), then in the running game.

Source: © OpenStreetMap contributors, ODbL.
