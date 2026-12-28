# How the game is put together, and what it costs

A map of what owns what, how a frame is made, where time and memory go, and what is worth making faster next.
Numbers come from `node tools/perf/bench.mjs` (see [Measuring](#measuring)).

## What owns what

| Part | Where | Notes |
|---|---|---|
| Boot, main loop, streets, chunks, cars, player, HUD glue | `index.html` (one inline module) | `frame()` → `tick(dt)` → `drawFrame()` → `POST.render` |
| The town's data | `poway-data.js` (generated) | roads, footprints, trees, pools; never edited by hand |
| Town chunks, 400 m | `index.html` `buildLazy`, `planLazy`, `updateChunkVisibility` | ~25 growable buffers (`GB`) a chunk, one mesh a look; far off, one `farProxy` mesh. Two jobs a chunk: streets (`ch.lazy`) out to the view distance, buildings and yards (`ch.lazyB`) only from `LOD_BLD` + 180 m in, where they start to be drawn, dropped again 320 m past that. Outer tiles' chunks wait in the same queue (`LAZY_OUT`, `lazyPiece`, `dropPiece`) |
| Everything past the town, out to 50 km | `src/world/outer.js` | square tiles, each with its own ground, roads, buildings and plants |
| The county past the end of the view, to 15 km | `src/world/farland.js` | one mesh round you, heights from `assets/world/farland.bin.gz` (`tools/world/farland.mjs`); everything else is still culled at the preset's view |
| Things far off | plants `src/nature/strips.js`, building walls `src/world/farwall.js`, crowds `src/games/crowdcard.js` | outlines and small sheets baked by `tools/world/strips.mjs`, `facades.mjs`, `crowdcards.mjs`; they hold shapes and masks, never light, so every look and hour lights them itself. `far` in `src/gfx.js` says how near they start |
| Ground height and what you stand on | `src/world/roadsurface.js`, `src/world/pads.js`, `heightAt` / `coarseMeshAt` | roads graded into the land, house pads cut in; at a junction the through street keeps its surface and the others ease into its edge, blended by one rule that gives the same height whichever road it is asked from (`_surf`), so there is no step where they meet (see Known faults for the few left) |
| Ground look | `src/nature/ground.js`, `src/world/surfaces.js`, `src/world/wallarr.js` | scanned materials in texture arrays, chosen in the shader |
| Trees, shrubs, succulents | `src/nature/placement.js` (which plant where), `vegetation.js` (drawing), `proctrees.js` (grown in code), `packnear.js` | see below |
| Grass, brush, flowers, stones | `src/nature/groundcover.js` | rings of cells that follow the camera |
| Poway High | `src/campus/` | plan, shells, rooms, grounds; its own ground, floors, stairs and collision; rooms are built as you come near |
| Gun shops, crew garages | `src/gunshop.js`, `src/games/entrances.js` | made with the kit in `src/world/setkit.js` |
| Houses and shops | `src/world/bldgen.js`, `roofs.js`, `shops.js`, `interiors.js` | from footprints; walls share one material through `wallarr` |
| Doors, windows, meters and the rest on their walls | `src/world/blocks.js` (30 pieces), `bldkit.js` (drawing) | one material, instanced; see "Near pieces" |
| Wear | `src/world/wear.js`, `assets/pbr/wear.webp` | cracks, chipped corners, grime: one shared map read by walls, roads, walks, roofs and the pieces |
| Cars | `src/sf.js` (models), `src/carphys.js`, `buildCar` / `sfLevel` / `sfLod` | four levels: full, shell, merged, proxy |
| People | `src/humans.js`, `src/wardrobe.js`, `src/people.js` | skinned, ~90 bones each |
| Sky, light, shadows, picture | `src/sky.js`, `skyenv.js`, `atmos.js`, `cascades.js`, `nightlights.js`, `post.js` | two shadow maps: 34 m round you every frame, 300 m every third. Potato and Low (`lite`) show the same picture for less: one shadow map of what stands still, redrawn as you move (`createSunMap`), soft shadows under people and cars (`src/world/contact.js`), sky light from two colours, no multisampling |
| Water | `src/world/water.js` | by kind; the sea has a distance-to-shore field that follows you |
| Collision | building footprints, `addPoly` prisms, `heightAt`, circles for plants and poles | hashed in cells; **not** the drawn triangles |
| Online | `src/online/*`, `server/nakama/*` | rules and client change together |
| Presets | `src/gfx.js`, `src/budget.js` | what each preset turns on; how much of a frame streaming may take |

## How a frame is made

1. **Stream** (`OUTER.update`, `updateLazy`): what's left of 15 ms goes to building tiles and chunks, a slice at a time.
2. **Think**: player, cars, people, police, weather, story, in that order. `PROF` marks time each one.
3. **Gather what's near** (`drawFrame`): the grass and the full plant models for where the camera ended up *this* frame,
   and only those in its picture.
4. **Shadows**: the near map each frame, the far one every third.
5. **Picture**: the scene into an HDR target, then `post.js`.

Rules that keep it cheap:

- The scene itself never updates its matrix (`scene.matrixAutoUpdate = false`), or three recomputes every object in it.
- A subtree out of range sets `matrixWorldAutoUpdate = false` as well as `visible = false`. A car standing still skips its
  own matrices (`calmCar`), and bones with nothing on them are invisible, so passes skip them (`quietBones`).
- An instanced mesh with nothing to draw is hidden: zero instances still cost a draw in every pass.
- See-through two-sided materials draw once (`forceSinglePass`): twice means three rebuilds the material's program key
  twice a draw, every frame.
- Numbers handed to a function that isn't inlined are boxed. In code that runs 100,000 times a second write the maths out.

## Plants

A species is typed arrays (`Plants`: 24 bytes a plant on the GPU) and two pictures of itself:

- **far**: an impostor, a card that shows the nearest of 64 baked views. One draw a species, gathered by 256 m cells
  within reach, nearest first.
- **near**: the full model inside ~55 m (30 m for shrubs). All of its materials are packed into one texture array
  (`packnear.js`), so a plant is one draw a pass, not 23.

Shadows: the full model within 26 m, a card beyond it, seen from the sun but stood upright along the trunk (square to the
sun it shaded its own plant's foot, and trunks 26 to 55 m off went black).

Three faults that made plants black, all fixed: a baked view's copy could be dropped by the driver when its source was
released straight after (now finished first; `speciesFrom`, `packNear`); the baked normals' background was black, so
every leaf edge leaned the wrong way; grown limbs were wound inside out and lit from the far side. Thin crowns keep their
cover in the far pictures and their mips. Scanned plants dim toward the heart of the crown (`crownao.js`, once at load).

## Near pieces

`facadeKit` (`bldgen.js`) lays out a building from the same `openings()` the wall shader paints, so a real door always
stands on the painted one. It gives two lists: plain boxes, kept for the whole reach of the kit, and full-detail pieces,
asked for only when the camera is close and let go when it leaves (`KIT.add(B, items, near)`). A house is about 90
pieces and 7,000 triangles, drawn as one instanced draw a kind. A piece's vertices are tied to an edge of its box plus an
offset in metres, so one window mesh fits every opening without its frame stretching.

What a wall's shader and the layout must agree on (glazing bars, frame and door colours) comes from the wall's seed
through whole-number picks (`pickN`), never a sine hash: that gives different answers on the graphics card.

## Far stand-ins

`src/meshlod.js` makes light versions of heavy models as the game loads (meshoptimizer's simplifier, MIT, in `vendor/`).
Boats in a marina are full within 160 m, 1,500 triangles to 600 m and 320 beyond; driveway trailers are one light mesh
past 45 m.

## What was made faster, ranked by what it gave

Old code against new on the headless benchmark (Medium, 1280 x 720), one after the other on the same four cores of the same
machine. The new code also draws more: bridges, creeks, flocks, grown trees, deeper clouds and more cars about.

| | gates | plaza | tract | ridge | lake | downtown |
|---|---|---|---|---|---|---|
| Draw calls | 1613 → 1290 | 843 → 787 | 752 → 634 | 593 → 448 | 491 → 303 | 1085 → 923 |
| Triangles, millions | 6.85 → 4.12 | 4.61 → 3.49 | 4.95 → 2.83 | 3.89 → 2.73 | 3.28 → 1.65 | 4.46 → 2.89 |
| JavaScript, ms a frame | 63.8 → 56.3 | 47.9 → 49.5 | 38.4 → 37.8 | 34.1 → 34.4 | 24.4 → 24.9 | 44.5 → 48.5 |
| Heap, MB | 2471 → 2189 | 3929 → 3038 | 4334 → 3144 | 3397 → 2815 | 2610 → 2384 | 4506 → 3586 |
| Garbage, KB a frame * | 7267 → 1897 | 9203 → 1221 | 6753 → 1131 | 1185 → 960 | 654 → 410 | 6812 → 1433 |
| Textures, MB * | 2261 → 1942 | 2381 → 2046 | 2330 → 1953 | 2329 → 1963 | 2346 → 1974 | 2359 → 2013 |

\* From an earlier pair of runs, not on pinned cores (it doesn't matter to these two).

**What didn't get better:** JavaScript time is lower only at the gates; elsewhere it's level, and downtown it's 9% higher.
Loading takes 219 s, from 213: growing and baking the plants went from 105 s to 131 s, for more kinds of them.

What was done. Where a gain wasn't measured by itself it says so: it's somewhere in the table above.

| # | What cost | What was done | Where | Gain |
|---|---|---|---|---|
| 1 | Garbage: 7.3 MB a frame, so the collector ran every second or so | Vertices written straight into arrays, no temporary arrays or boxed numbers in the car, road and builder code | `index.html` `GB`, `tri`, `collideCars`; `roadsurface.js` | with row 7, 1.9 MB a frame |
| 2 | Full plant models drawn all round you, a draw for each texture | Only those in the picture; one texture array and one draw a plant; cards cast the shadows past 26 m | `vegetation.js`, `packnear.js` | not measured by itself |
| 3 | Scanned bushes at 27,000 triangles each, twice (picture and shadow) | A lighter copy past 10 m; shared corners stored once. Leaf cards are never merged (they'd turn to shards) | `thin.js`, `meshlod.js` | not measured by itself |
| 4 | Town meshes: six corners a wall face, 64 bytes a corner | Shared corners stored once, small normals; nothing kept in memory after upload | `index.html` `GB.mesh` | 45% smaller |
| 5 | Big textures held as plain pixels | Pressed to BC7 by the graphics chip as each one arrives, and only when it looks the same (36 dB or better; leaf sheets are judged by what shows) | `texpress.js` | a quarter of the memory for each, ~2.2 GB at Medium |
| 6 | Boats and trailers at full detail across a harbor | 1,500 and 320 triangle copies | `harbor.js`, `trailers.js` | not measured by itself |
| 7 | Cars and people that aren't moving still updated ~90 parts each | Standing cars and unused bones are skipped | `calmCar`, `quietBones` | part of the 12 ms of thinking time |
| 8 | A 69 ms hitch every 300 frames inland, looking for the sea | It looks coarsely first and works a millisecond a frame | `water.js` | the hitch is gone |
| 9 | Ground normals worked out from the mesh, with facets and seams to hide | Read from the height grid in the shader, so a coarse mesh shades like a fine one | `ground.js` | for the look; not measured by itself |
| 10 | Grown trees drawn a material at a time | Packed into one draw, like the other plants | `packnear.js` | not measured by itself |

### Still worth doing, best first

1. JavaScript time downtown went up 9%. More cars are about there now (105 against 61 in an earlier pair of runs), which may or
   may not be why: run `--profile` there, old and new.
2. The ground shader reads many textures for every pixel. It can only be judged on a real graphics card (`?stats`).
3. Parked cars: about 90 draws for 124 cars. Far ones of the same model could be one instanced draw.
4. Town chunks: about 170 draws. Rare materials could share one mesh, as the walls already do.
5. Load time: growing and baking plants takes about 130 s on the slow test machine. Baked results could be kept from
   one visit to the next (`src/bakecache.js`).

## Measuring

`node tools/perf/bench.mjs --label after` loads the game headless, goes to six places and writes `build/perf/after.json`;
`--compare before.json after.json` prints the two side by side. `--profile` adds where the time and the garbage come from,
`--repl 9229` leaves the game open to questions, `--shots` draws each view for real.

It counts draws, triangles, programs, GPU memory, JavaScript time, garbage and load time. It can **not** say what the
frame rate is: the machine it runs on draws in software. JavaScript times only compare between runs pinned to the same cores
(`taskset`): that machine has fast and slow ones. Frame rate has to be read on a real graphics card (`?stats`).

## Known faults

- **A few steep junctions.** In the game, 73 of 1,962 junctions still climb more than 20 cm in 25 cm somewhere on their
  asphalt (about one in nine did before), nearly all of them where three or more stubs of 10 to 20 m meet on a slope: their long profiles
  disagree by a metre or two. The answer is to solve the heights of such a cluster together, before the profiles are drawn.
- **Houses on the steepest slopes.** 44 still stack two or three storeys up the hill: a cut there would be over 9.5 m deep.
- **The road list a spot looks through** (`_mixed`) is about 600,000 cells in a `Map`. A flat table would take less memory.
