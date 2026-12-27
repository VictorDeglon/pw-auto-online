# Old Poway and Poway Road

Zones 2, 3 and 4 of [ZONES.md](../ZONES.md). Code: `src/world/towns/old-poway.js` and `src/world/towns/old-poway/`; trees: `data/towns/old-poway/trees.js`, made by
`tools/towns/old-poway/trees.py`. No downloaded models or textures: everything is built in code on the game's own scans.

## What stands there

| Where | What | File |
|---|---|---|
| Old Poway Park | the station (a closed room at its south end, an open shed on posts north of it, a cross gable with a bay below, name boards on three eaves), its yard with a boiler on show, bins and the water tower | `depot.js`, `yard.js` |
| | the engine barn (three bays of old boards, hall inside with trusses, bench, drums), the railway loop with its spurs, a train of original design | `barn.js`, `rail.js` |
| | hall, bandstand, plaza, museum and two more old houses, pottery, creek and bridge, walks, benches, tables, lamps, market stalls | `parkmap.js`, `green.js`, `park.js` (shared helpers) |
| Midland Road | mercantile with a two-floor porch, two rows of shops with a different front each, packing house with a water tower, clinic, back lot | `shopfronts.js`, `midland.js` |
| Civic centre | library, sheriff's station, city hall, fire station; community centre, pool, courts | `stucco.js`, `civic.js` |
| Poway Road, west to east | tiled arcade (1986) with its pads, timber and steel remodel (2019), mansard (1974), bank with drive-up, filling station, stucco box (1994), folded-roof glass front (1961), drive-through, auto court (1978); each with its own sign and a service side of doors, meters, pipes, bins | `strips.js`, `roadside.js` |
| Everything between | cottages by the old town, low 1958-72 ranches, small centres of six kinds along Poway Road; 355 trees traced from the public aerial, 93 on the verge | `rules.js` |

Shop names and brands are made up; street and place names are real. Shared pieces: `kit.js` (sheet for signs, automatic winding, near/main groups), `mats.js` (wood that peels along the grain, iron that rusts, stepped shingles,
rooms behind glass), `parts.js`, `frame.js`.

## Craft: shopfronts, signs, small timber buildings
- One mesh a material for a whole place, wear carried by the corners (peel, bare, grime, rust), so a street of different fronts stays near 12 to 19 draws.
- Rooms behind glass without geometry: the ray is followed into a box (van Dongen, *Interior Mapping*, 2008).
- A front is made of parts with their own depth: plinth, sill, glazing bars, transom, sign band, cornice. Difference comes from proportion, opening and roof line, not from colour alone.
- The back is built as carefully as the front: doors, vents, meters, downspouts, bins, pallets.

## Craft: light under roofs, and lamps
- A corner carries the share of the sky that reaches it (its colour's alpha; `P.under` for a whole room, `P.roofed` for anything that leans on a wall: porch, awning, canopy, balcony). `P.roofed` works on whatever stands
  under it when the place is finished, whoever built it. Only the materials named in `SKYED` (kit.js) know it.
- Where almost no sky reaches, the hall's own lamps add a little warm light: hardly any by day, some by night.
- Twelve lamps are lit in the shader at once. They are ranked by distance over strength, so strings of weak bulbs don't push the big goosenecks out.

## Craft: a building from old photographs
- The camera of each photograph is worked out by least squares from points whose place is known from the aerial and the survey (ridge ends, posts, rails), several photographs of one building together, sharing its
  measurements. Heights then come from the picture itself. One photograph alone was up to 0.4 m out.
- The game is then drawn from that same camera at the hour whose sun falls the same way, and put beside the photograph.

## Reference
Forms checked against Wikimedia Commons photographs (looked at only, nothing copied into the game): "Heritage Museum", "Old Poway Park Speeder" (CC BY-SA 4.0), "Poway Midland Railroad, November 2024" (CC BY-SA 2.0),
"September 2007" and "Poway midland railroad" (CC BY 2.0), "Poway Depot", "Poway Midland Railroad" (CC BY-SA 3.0). Aerials: USGS NAIP, public domain. Park furniture, paths and track: OpenStreetMap contributors, ODbL.

## Numbers (triangles / draws, `tools/world/townsoft.mjs`)
Library 123,120 / 18, sheriff 49,586 / 14, city hall 53,644 / 14, fire 18,136 / 11, centre 40,768 / 13, pool 51,048 / 16, courts 10,628 / 5; west centre 130,752 / 17, its pads 84,456 / 19, its signs 4,412 / 7, yard 49,000 / 16,
village 36,742 / 16, town 46,044 / 16, star 40,616 / 16, station 14,374 / 11, bank 16,992 / 13, drive-through 15,171 / 15, auto court 26,766 / 14; park green 164,426 / 13 (over the guide of 150,000), barn 58,682 / 12.
No bad numbers in any of them. Frame rate not measured: there is no GPU here.

## What was seen, and where
- **With the real materials, in a browser (`matview.mjs`, flat ground):** the depot by day, dusk and night; the park at 15:30, 16:30, 17:36 and 18:12. Nothing else.
- **Flat light, no textures (`townsoft.mjs`):** every place. The courts were drawn but the pictures not looked at.
- **On the game's real terrain, flat light:** Midland Road only. It sits on the ground.
- **By numbers only:** the rules, over about 4,600 footprints (all 39 replaced footprints matched, no bad roofs); the plants (735, all finite).
- **In the running game:** nothing.

## Not done
- Midland Road, the civic buildings and all of Poway Road with real materials by day, dusk and night, against photographs, and the corrections that will follow. Signs, pumps, menu boards and the bank machine have never been seen lit.
- Park, civic and Poway Road places on the real terrain.
- The streets made by rule have not been seen anywhere.
- The park's porch roofs were lowered after they were last looked at.
- `lots`, `stand` and `skip` returning 'solid' need hooks in shared files. Until they are in, the game's car parks can put cars through the shops, and the replaced buildings may not stop you.
