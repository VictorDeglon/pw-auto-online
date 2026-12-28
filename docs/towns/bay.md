# The bayfront, Old Town and downtown's towers

Built so far (work in progress): downtown's towers.

- `tools/world/towers.mjs` makes `src/world/towns/coast/towerdata.js`: outlines and most heights from the map (OpenStreetMap, ODbL), missing heights from the published list of the city's tallest buildings, places and shapes the map has only as a podium read by hand off the USGS aerial photo (public domain). Also 1,190 low blocks for the view from over the water.
- `towers.js`: all 129 as one mesh, drawn to 17 km (made by `far.js`); `TOWERPLACES` add ledges, piers, mullions, balconies and rails close by; `towerSkip` takes the map's own block away and keeps its collision.
- `towermat.js`: the facade shader (floors, bays, panes, rooms, blinds, lit windows, stains).

Checked in Node: 37,702 triangles, no bad corners, no face turned the wrong way, every shader compiles.
Not checked: no picture has been drawn yet, nor the running game; the colours, the crowns and the near pieces have not been compared with a photo. The hand-placed towers (`HAND` with an outline of their own) have no collision above the map's podium, and any podium they stand on is still the map's.

Next: the picture from the bay beside a photo, then the street; then Broadway Pier, the cruise terminal, the carrier museum, the convention centre, the ballpark, the depot, the County building, the murals under the bridge, the shipyards, National City; then Old Town's plaza.
