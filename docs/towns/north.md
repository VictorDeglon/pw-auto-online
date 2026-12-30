# The north: the lake, the mountains, the ranches and the back country

Zones 8, 9, 10, 11 and 13 of [ZONES.md](../ZONES.md), then everything out to Julian and Palomar. Code: `src/world/towns/north.js` and
`src/world/towns/north/`; assets: `assets/towns/north/` (3 MB, licences in its `LICENSE.md`); tools: `tools/towns/north/`.

## What stands there

| Where | What | File |
|---|---|---|
| Lake Poway | boat dock with rental skiffs and pedal boats, concession, fishing float, the earth dam (rock faces, crest rail, spillway under its road), the park above the shore, ranger building, trailhead boards, the camp in the oaks under the dam | `lake.js` |
| Lake Poway's shore | what the trail sees across the lake: a sand shoal with a snag, the bare band the falling water leaves, five skiffs with people, the boom of bleached foam logs, willows and laurel sumac where a photograph has them | `shore.js` |
| Ramona's dam and canyon | rock dam with its roads, crest and valve house (`dams.js`); the boulders the game's own list lacks, each where the USGS aerial shows one, with what broke off at their feet | `dams.js`, `canyon.js` |
| Trails and dirt roads | 63 km in 45 lines: tread, ruts, cut bank, spill, steps where it is steep, logs across it where water would run, half-sunk pebbles, drifts of broken stone, litter under oaks; nothing is laid where a line crosses a street | `paths.js`, `traced.js`, `traced2.js` |
| What lies beside a trail | handfuls of chips, twigs, dead brush, dry grass, the brush's own low shoots, roots across the tread under oaks: a few small models, laid only round you | `trailside.js` |
| Trail signs | routed redwood boards, sheet metal, plastic posts: grained, bleached, streaked, rusted at the bolts, splashed with mud from below | `signs.js` |
| Mount Woodson | the cantilevered ledge near the top, the top and its masts, the mapped boulders as one set with detail by distance, split stones with fresh faces | `woodson.js` |
| Blue Sky and 27 creeks (21.6 km) | cobble and pebble beds, bars, drift wood, fallen trunks, deep litter, the gate, picnic ground, log circle, numbered posts | `creeks.js` |
| Estates and ranches | rock walls, white rail fences, gated entries of five kinds, corrals with shed, trough, hay, horses, water tanks, windmills, tennis courts, 130 blocks of citrus and avocado | `estates.js` |
| Two golf courses | nine striped greens with collars, bunkers with a grass lip on the green's side, tees, flags, 17 cart paths, carts, three ponds with rushes | `golf.js` |
| Ramona, Julian, Fallbrook, Lakeside | main streets of 152 storefronts from one kit: false fronts, brick with a stepped parapet, stucco, adobe, gables; recessed doors, show windows with goods in them, porches, awnings, faded advertisements on the side walls | `mainstreet.js`, `street-data.js` |
| Palomar | the great dome: drum, gallery, ribbed half sphere, two shutters that part at night while the dome turns | `backcountry.js` |
| Cuyamaca | some 2,100 dead trunks, grey or charred, in stands on the slopes; rail fences on the meadows; the park's sign and a board about the 2003 fire | `backcountry.js` |
| Orchards and groves | apples round Julian, citrus and avocado at Valley Center, Fallbrook and San Pasqual (49 blocks); four fruit stands, two of them with a barn; the gum trees at Ramona's western gate | `backcountry.js` |
| Lake Hodges, Mission Trails | the foot bridge's thin ribbon in three spans, the dam of leaning arches between buttresses, the ruined mission dam in its gorge with its look-out | `waterworks.js` |
| The hill country between all of these | 1,755 granite outcrops on knobs and brows with what broke off them, 42 km of gullies with stones, sand, leaves, fallen trunks and their trees, 36 km of narrow tracks from trail to outcrop, 1,600 grey skeletons of brush from the fire of 2007; worked out from the land and the aerial by `make_between.mjs` | `between.js`, `between-data.js` |
| Everything between | which kinds of house stand where, and barns where the map only says "building" | `rules.js` |

All names on boards and shops are made up; place and trail names are real.

## Composing wild land

The part of the craft this town works out for everybody. What the big games say in public is less than what is often repeated about them:

- *Far Cry 5* ([PlayStation Blog](https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/)): recipes that "react to the physical features of the land"; thicker
  forest on slopes "protected from direct sunlight"; species that "fight for the ground"; grass by the soil's damp, laid along the wind. **Taken:** aspect and water first, then species against each other.
- *Ghost of Tsushima* ([PlayStation Blog](https://blog.playstation.com/2020/07/09/crafting-the-world-of-tsushima/)): "limiting the types of foliage in biomes", and less noise in the textures. **Taken:** one plant rules a stand; two or
  three others are guests. A hillside of everything everywhere reads as noise.
- *Horizon Zero Dawn* ([slides](https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf)): placement worked out on the GPU. The slides were too big to open here, so nothing is quoted from them.

What decides a spot, in this order (angles and distances by eye, from photographs and the aerial). Each question can only narrow what the one before it left:

1. **Water.** Metres above and beside the nearest channel. In it: bare cobble, willow at the edge. On the bar: sycamore, leaning over the bed. First bench: coast live oak, crowns touching, 6 to 9 m apart with gaps by
   noise. Foot of the hill: toyon and scrub oak. Above 10 m over the bed the creek has no say.
2. **Sun.** North faces: chaparral closed to eight tenths, darker, taller, few gaps. South faces: sage and buckwheat, knee high, tan ground showing between. The line between the two follows the ridge, never a straight edge.
3. **Slope.** Under 6 degrees: grass, single oaks. 6 to 30: brush. Over 30: brush thins and rock shows. Over 40: rock with plants only in its cracks.
4. **Rock.** Boulders sit where the ridge narrows and on spurs, big ones first, then their children downhill of them, then grit. A boulder sheds water: the ring at its foot is the greenest on a dry slope.
5. **People and fire.** 30 m of cleared ground round a house; a trail's downhill side open, its cut bank above; burned slopes keep standing trunks with waist-high regrowth between.

And how it reads:

| From | What the eye wants | What does it here |
|---|---|---|
| 5 m | the ground's own story: litter under this tree, pebbles in this rut, a stone sunk into the soil and not lying on it | ragged patches of litter and grit (`Y.blots`), stones sunk by a fifth of their width, tread and bank as separate materials |
| 50 m | stands and gaps, one plant ruling each; silhouettes against the next slope; a line that leads (trail, fence, creek) | 18 m stands in `src/nature/wild.js`; trails as a plain pale strip out to half a kilometre |
| 1 km | tone, not plants: dark north faces, tan south faces, pale rock on the skyline, the dark thread of each creek | the brush drawn by the GPU to 560 m, the aerial photo beyond it, boulders with three far shapes that keep their outline |

Mistakes made here, so that nobody repeats them: boulders simplified by clustering turned into mushrooms on the skyline (keep the widest ring at the ground); trails traced from the map ran over streets;
a rock face laid on a height grid let the ground through at every hollow (lift it by how hollow the ground is, `hollow()` in `lake.js`).

## The whole on one grid

`node tools/towns/north/between.mjs` lays Green Valley to Mount Woodson out in squares of 250 m and says what stands in each. Before `between.js`, 77 of 352 squares held nothing of their own and 88 only a trail or a road; now none is empty.
What fills them is found, not strewn: water runs down the real slopes until four hectares drain through a cell, and there a gully begins; granite shows where the ground stands out from what is round it, most where the aerial is pale;
a track leaves the nearest trail and goes round the hill the way a deer does. After a trail, a dam or a lake is added, run `make_between.mjs` again.

## Numbers

Triangles and draws of these places alone, counted in Node by `tools/towns/north/census.mjs` (no graphics card here, so no frame rate is claimed). "Round you" is the worst spot, everything drawn from there.

| Places | Round you at most |
|---|---|
| Lake Poway's dam, counted 28 December (32,445 stones on the two dams, each a third in the heap) | 464,000 triangles, 67 draws, and 139,000 more for the shadows near you (that morning 650,000, 61 and 283,000) |
| Ramona's dam and its boulders, the same day | 377,000 triangles, 63 draws, and 87,000 for shadows (that morning 473,000, 58 and 226,000). A stone is cut as fine as it is large to the eye, one that a finer cut stands for is no longer drawn below it, and fine stones throw the shadow of their plain cut |
| Woodson: ledge, top, trail | 500,000 triangles, 82 draws (it was 2.36 million and 249) |
| Creeks | 205,000 triangles, 41 draws |
| Estates, corrals, High Valley | 212,000 triangles, 167 draws |
| Golf | 44,000 triangles, 142 draws |
| Ramona's main street | 212,000 triangles, 196 draws, 34 MB |
| Cuyamaca | 194,000 triangles, 55 draws |

## Sources and licences

- Trails, creeks, fences, bunkers, cart paths, ponds, the lines of the bridge and the dams: OpenStreetMap, (c) OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright), through the Overpass API.
- Aerial photos looked at, not shipped: USGS [The National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map), NAIP, public domain.
- The lake: [City of Poway](https://poway.org/739/Lake-Poway), its [boats](https://ca-poway.civicplus.com/967/Boating) and [concession](https://poway.org/432/Concession), [Wikipedia](https://en.wikipedia.org/wiki/Lake_Poway). The ledge: [Wikipedia](https://en.wikipedia.org/wiki/Potato_Chip_Rock).
- Scans, all CC0, Poly Haven: [leaves](https://polyhaven.com/a/forest_leaves_04), [river pebbles](https://polyhaven.com/a/ganges_river_pebbles).
- Corrals, courts, walls and gates are placed where the aerial shows something like them; their kind is a guess. Nothing about owners is known or used.

## A trail has no edge

From photographs of trails in the same brush a few miles off (Wikimedia Commons, CC0: "Trail Along a Chaparral Hillside - Del Dios Highlands Preserve" 2 to 10, "Chaparral Beside the Trail - Del Dios Highlands Preserve" 1 to 3 and
"... - Elfin Forest" 1 and 2):

- Bare earth goes over into chips and twigs, those into low shoots, those into the brush, all within a metre. Nowhere is there a line, and it is never the same twice.
- The tread is not even: water has cut rills, boots have worn a hollow, stones stick out by a third of their height, most of them along the sides where feet and water leave them.
- Stone lies in drifts, with stretches of none between, and carries the trail's own dust.
- What grows at the edge is one kind for some way, then another: monkeyflower on the cool side, buckwheat and sagebrush on the dry one.
- It has not rained for months: over half of what `planting.js` sets stands dry (straw, rust, or grey and dead, in patches), the glossy tall bushes are few and keep to the gullies and the north faces. Dryness comes from the kind and
  its tint, never from a leaf colour of this town's own.

So the sheet of dirt thins out grain by grain and is gone before its own rim (`dirtMat`: whatever the noise says, nothing is left at the edge of the mesh; before, its straight sides showed as shapes in the ground). `Y.path` gives back
its own surface, and everything beside it lies on that. `sheetcheck.mjs` asks at 4.4 million spots whether the hill comes through: 25,327 before, 737 now (0.02 %), the deepest of them by 15 cm at a single spot of one path (leaving out two spots at z = 3275, where the inner land's data end and the check has no ground to compare with).

Where the hill falls away beside the tread its outer edge used to end like a curb: one straight roll of dirt for half a kilometre. A real bench slumps. So on that side the edge wanders by a third of a metre, drops a hand where a
bite has gone out of it, and rounds over into the slope over a metre or more (`Y.path`, `side`); grass, shoots and stones that grow below stand up over it and break what line is left (`trailside`, `brim`).

**Round a place** (a trailhead, a table, a camp, a summit) `scatter(Y, spots, keep)` lays the same things: bare in the middle where people stand, grit in drifts, twigs all over, grass and shoots toward the rim, dead brush where
somebody dragged it. It keeps clear of everything solid that stands there. `Y.blots`, the bare ground under it, is cut as fine as the hill (0.7 m) and never has a round outline.

**Open vessels.** The set kit's `lathe` caps the last ring, so every tank, pail, fire ring and tyre whose profile went over a rim and down again had a lid. `paints()` in `kit.js` knows such a profile (`vessel`) and draws rim, inner
wall and floor (`cup`).

## How it was looked at, and what is left

Three ways: the studio without a browser (`tools/towns/north/shot.mjs` over `tools/world/softshot.mjs`: real scans, grown trees, sun shadows; a material's own shader is stood in for), one place in the browser with the game's own
code (`tools/towns/north/look.mjs`), and the running game (`tools/towns/gameview.mjs`). Checks that run in Node, each about a minute: `census.mjs` (triangles, draws; `--round ID` for what is really drawn from a spot, and for the shadows there), `evencheck.mjs`
(rails, fences and walls on an even line), `walkcheck.mjs` (steps in the old streets' walks), `stonecheck.mjs` (no stone hangs in the air), `squares.mjs` (what stands in each 250 m square).

**A fault of the page, not of the game (found 27 December):** the shared plants gather their full models in `follow()`, and `look.page.js` did not call it. Every tree, set shrub and shared boulder within 55 m of the camera was missing from
its pictures, while the soil heaped round the boulders lay there as flat ovals. Pictures of Lake Poway, the ledge, the yard and Julian made before then lack them.

**Seen in the browser on 27 December:** Lake Poway from the trail (five rounds beside its photograph, not finished), the thin ledge on Mount Woodson, a horse yard, Julian's first corner. Julian and the yard had stopped on two errors before;
both load clean. **Not yet seen in the running game:** any of it.

**What the browser showed that the studio could not.** The yard's ground turned to black specks past six metres: its relief was read 4 mm apart at any distance (`yardShader`, now read over a dot of the picture and gone where a dot is
wider than a clod). Painted trim had a broken black line along every edge, and painted walls half-metre blots like camouflage: both from the shared kit's wear, fixed there since (what this town asks of shared files goes in `asked.mjs`; the list is empty now).

**Stones.** Each leans with its slope and goes down until its underside touches and a third of its height is buried (`settle` in `kit.js`, `bed` in `dams.js`). Before, 15,397 of 85,587 failed. After: 0 of 26,776 on Mount Woodson, Iron
Mountain and Lake Poway with its dam; 2 of 50,509 on half the trails. Then the rest: 0 of 74,343 along the creeks, 0 of 16,444 on Ramona's dam, 2 of 50,306 on the other half of the trails (pebbles of 10 and
30 cm, a quarter buried where it should be a third). All 1,062 places at once: 5 of 229,514 wrong, all small cobbles; they go a little deeper now: 0 wrong.

**Seen in the browser, 27 December** (one place at a time, `look.mjs --asked`):

- Lake Poway's dam from the trail, nine rounds beside "Mount Woodson Trail and Lake Poway 09.jpg" (Wikimedia Commons). Willow, slope, trail, beach, boats, boom and brightness agree with the photograph. The hills are too gold (blue is a
  third to a half too low, from the shared grade), the ripples one even train of waves.
- Trails in Blue Sky, on Mount Woodson and above Lake Poway: no edge shows, stones, shoots and grass stand in and beside them; a who-yields sign with its wear.
- Ramona's dam from across the canyon: sound, its road benched over it. Its rock was one even sheet and the fill bare; both changed since.
- The thin ledge on Mount Woodson: level and rooted. A pasture with cattle (its tank had a lid: open now), a corral, Julian's first corner (the page draws a plain street there, so how lots meet asphalt is judged in the game only).

**Seen in the running game, 27 December** (one run, no errors): Lake Poway, the canyon under Ramona's dam, the ledge. Too much blue haze on the far hills, and the depth of field left whole pictures soft.

**The lake alone, in three seconds** (`node tools/towns/north/lakelook.mjs name:x,up,z,tx,ty,tz,hour,fov`, offsets from the lakeside trail): the shared water with its waves, the bed, the far hills and a hire boat, by the game's own shaders in
Node. Its water was matched to "Mount Woodson Trail and Lake Poway 09.jpg" by measuring both: the colours are in STYLE.md under Lakes. A picture from the running game once showed the water nearly black: it had no sky to mirror. The two lower presets never have a map of the sky, and on the higher ones it can be missing or hours behind, so the lake now works out the sky's light for itself from the dome's colours (`skyLight` in `src/world/lakes.js`) and takes whichever is brighter. `--plain` draws it as the lower presets do, `--stale 5` with a map still at night.

**Seen in the studio only:** the scatter round trailheads, camp, picnic ground, shelter, stage stop and Iron Mountain; the open fire rings and tanks; the earth shoulders of Ramona's service road.

**What went wrong on the way, so that it isn't repeated**

- The browser page never drew the full plants, set shrubs and boulders within 55 m: they are gathered in the vegetation's `follow()`, which the page did not call. Every earlier picture lacked them, and the bare ovals of soil under them looked
  like a fault of the ground.
- "Rocks in the air" at Ramona's dam: the camera stood under the dam's own face. The game's ground there is the canyon; the dam stands over it. Stand where `ramonaLand` and the ground agree.
- The porches of the old main streets asked for a coach lamp, which the lamp field cannot place: in the game the place would have stopped half built. `census.mjs` fails on a lamp the field does not know.

**Left, in this order**

1. The scatter round the places, and Julian's lots, in the running game.
2. What the north asks of the shared files (`tools/towns/north/asked.mjs`, `requests.md` north 7): litter without red islands, leaves' texture level, wild park hillsides, far brush, edge wear, dirt on walls, cliffs off cleared ground.
3. 31 squares of 250 m with nothing of the north's own: private service roads and single houses (`squares.mjs --bare 40`).
4. The numbers: Lake Poway's dam 329,000 triangles and 56 draws with you on it, Ramona's 365,000 and 59, Julian's main street 504,000 and 154 round you. The street is over the budget.

**Walked, 30 December.** `feelcheck.mjs --walk all --part i/12` walks every trail, dock, float, dam and bridge there and back with the page's own rules (feet 0.45 m up, stones stepped over) and says where you are held up, pushed aside or
fall; `--walk x,z,x2,z2` one line, `PROBE=` the heights across it, `WHO='x,z'` what stands in the way by name. It stopped on the boat dock at the very spot the running game did, so it can be trusted. A stone 0.9 m wide and more moves
out from a trail until you can walk past it (`aside` in `kit.js`). 117 lines, 36 km on foot, 30 December: nothing on the docks, dams and shore; left are stone steps of half a metre on four trails and one steep stair on Mount Woodson (4252, -5026) you step round.
