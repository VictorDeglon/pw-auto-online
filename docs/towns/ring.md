# The ring: the planned towns and the Business Park

Zones 12 and 14. Code: `src/world/towns/ring.js` and `src/world/towns/ring/`. Tools: `tools/world/towns/ring*`.

## What stands there
- **Business Park**: 246 tilt-up halls on their real footprints (docks, courts, trailers, signs, slope drains), the sports park.
- **Rancho Bernardo**: 42 offices, the great house in the town centre, the swim and tennis club, the golf course at the Heights (21 greens, 59 bunkers, 56 tees).
- **Community walls and gate monuments** (`walls.js`): ten communities, each with its own wall, on lines traced between the big roads and the first row of houses.
- **Mesa places** (`mesa.js`): Kearny Mesa's strip malls, showrooms and halls, University City's towers and the campus library, Sorrento Valley's labs, Miramar Road, the air station's hangars and control tower, offices at Carmel Valley and Scripps Ranch.
- **House rules** (`rules.js`): roof, paint and cladding for thirteen communities.

## How the data is made
- `ringsites.py`: footprints, fronts and docks. `--outer --sets ringouter.json --to sites2.js` reads the county's tiles instead of the core.
- `ringlots.py`: parking lots traced from public aerial photos. `ringwalls.py TOWN`, then `--join`: walls and monuments. `ringgolf.py`: the course, from OpenStreetMap.

## Not done or not known
- The full game has not been run with any of this. Most of it has only been seen as plain shapes in a software viewer, or only built without drawing.
- The corrected concrete and the night lamps have not been seen in a browser.
- The parking lots (`lots`) and solid footprints need the hooks asked for in the town requests; until then neither works.
- The map has no streets or buildings north of z = -6690, so the inn and its course are not built.
- `plants` reaches the core only: the walls outside it stand without planting.
- Still to make: Carmel Mountain's plaza, the lake at Scripps Ranch, town centre pieces, paved ribbons in the medians.
