# Old Poway and Poway Road

Zones 2, 3 and 4 of [ZONES.md](../ZONES.md). Code: `src/world/towns/old-poway.js` and `src/world/towns/old-poway/`; trees: `data/towns/old-poway/trees.js`, made by
`tools/towns/old-poway/trees.py`. No downloaded models or textures: everything is built in code on the game's own scans.

## What stands there

| Where | What | File |
|---|---|---|
| Old Poway Park | the station (a closed room at its south end, an open shed on posts north of it, a cross gable with a bay below, name boards on three eaves), its yard with a boiler on show, bins and the water tower | `depot.js`, `yard.js` |
| | the engine barn (three bays of old boards, hall inside with trusses, bench, drums), the railway loop with its spurs, and the train: engine and tender after two photographs (its rods and crossheads move with the wheels), a coach and an open car in varnished orange, a caboose. No maker's or owner's name on any of it | `barn.js`, `rail.js`, `engine.js` |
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

## Numbers (triangles / draws a place; the guide is 150,000 / 12)
Built one by one in Node on the real land, 27 December, with no bad numbers in any of the 32:
depot 107,130 / 16, barn 116,138 / 16, loop 78,564 / 7, train 60,658 / 33 (every car its own meshes), hall 129,904 / 17, park green 167,046 / 14, museum 58,680 / 15, market 143,134 / 10, mercantile 59,644 / 12, north row 88,032 / 19, south row 85,160 / 19, packing house 108,568 / 12, clinic 41,786 / 15, lot 11,286 / 12;
library 148,089 / 20, sheriff 67,756 / 18, city hall 80,790 / 19, fire 30,652 / 14, centre 58,125 / 17, pool 56,186 / 17, courts 9,452 / 6; west centre 156,934 / 20, its pads 108,676 / 21, its signs 4,412 / 7, yard 80,972 / 17, village 50,124 / 18, bank 18,518 / 17, station 25,270 / 15, town 63,864 / 17, star 49,778 / 18, drive-through 16,249 / 15, auto court 31,642 / 16.
Over on triangles: the park green and the west centre. Over on draws: nearly all, by a few. Frame rate not measured.

## What was seen, and where
- **In the running game (a real graphics chip, afternoon light, 27 December):** the station from the places of three photographs, the barn from two, the barn at night, the train, Midland Road's north row, the library's back. The shapes of the station and the barn match their photographs closely. The shade under eaves was far too dark and blue, paint peeled evenly like camouflage, the yard was too orange, the lamps by the barn's name threw almost no light.
- **Without a browser, with the real scans, sun and shadows (the software renderer):** what was corrected after that: the barn's front with its new name board, the new engine and the orange cars, City Hall's entrance, the sheriff's arcade, the fire station, the bank, both shop rows, the library.
- **Written after both and not seen yet:** sunlight thrown back into shade, the stronger lamps and how they are picked, the calmer yard ground (shader changes: all of the town's materials compile in Node with the game's own patches in three.js, but no browser has drawn them), how much calmer the stucco's dirt is there. The software renderer draws cloth grey (awnings, hoses): that is the renderer, the game has their colours.
- **By numbers only:** every other place on Poway Road, the park's hall, green and museum with the new materials; the rules over about 4,600 footprints.

## Not done
- Round three of the barn and the station beside their photographs in the running game; dusk and night after the lamp changes.
- Poway Road's places in the running game: none has been looked at there.
- The rule-made flats: openings really cut and the lowest rows stepped with the hill (the building generator is shared).
- Wild plants grow on the rails and in the yard until the one line asked for in the shared notes is in `index.html`.
- `lots`, `stand` and `skip` returning 'solid' need hooks in shared files. Until they are in, the game's car parks can put cars through the shops, and the replaced buildings may not stop you.
