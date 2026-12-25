# How the game is put together, and what it costs

A map of what owns what, how a frame is made, where time and memory go, and what is worth making faster next.
Numbers come from `node tools/perf/bench.mjs` (see [Measuring](#measuring)).

## What owns what

| Part | Where | Notes |
|---|---|---|
| Boot, main loop, streets, chunks, cars, player, HUD glue | `index.html` (one inline module) | `frame()` → `tick(dt)` → `drawFrame()` → `POST.render` |
| The town's data | `poway-data.js` (generated) | roads, footprints, trees, pools; never edited by hand |
| Town chunks, 400 m | `index.html` `buildLazy`, `planLazy`, `updateChunkVisibility` | ~25 growable buffers (`GB`) a chunk, one mesh a look; far off, one `farProxy` mesh |
| Everything past the town, out to 50 km | `src/world/outer.js` | square tiles, each with its own ground, roads, buildings and plants |
| Ground height and what you stand on | `src/world/roadsurface.js`, `src/world/pads.js`, `heightAt` / `coarseMeshAt` | roads graded into the land, house pads cut in |
| Ground look | `src/nature/ground.js`, `src/world/surfaces.js`, `src/world/wallarr.js` | scanned materials in texture arrays, chosen in the shader |
| Trees, shrubs, succulents | `src/nature/placement.js` (which plant where), `vegetation.js` (drawing), `proctrees.js` (grown in code), `packnear.js` | see below |
| Grass, brush, flowers, stones | `src/nature/groundcover.js` | rings of cells that follow the camera |
| Houses and shops | `src/world/bldgen.js`, `roofs.js`, `shops.js`, `interiors.js` | from footprints; walls share one material through `wallarr` |
| Cars | `src/sf.js` (models), `src/carphys.js`, `buildCar` / `sfLevel` / `sfLod` | four levels: full, shell, merged, proxy |
| People | `src/humans.js`, `src/wardrobe.js`, `src/people.js` | skinned, ~90 bones each |
| Sky, light, shadows, picture | `src/sky.js`, `skyenv.js`, `atmos.js`, `cascades.js`, `nightlights.js`, `post.js` | two shadow maps: 34 m round you every frame, 300 m every third |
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

Shadows: the full model within 26 m, a card turned to the sun beyond it.

## Far stand-ins

`src/meshlod.js` makes light versions of heavy models as the game loads (meshoptimizer's simplifier, MIT, in `vendor/`).
Boats in a marina are full within 160 m, 1,500 triangles to 600 m and 320 beyond; driveway trailers are one light mesh
past 45 m.

## What was made faster, ranked by what it gave

Measured on the headless benchmark (Medium, 1280 x 720), at the school gates unless it says otherwise.

| # | What cost | What was done | Where | Gain |
|---|---|---|---|---|
| 1 | Garbage: 7.3 MB a frame, so the collector ran every second or so | Vertices written straight into arrays, no temporary arrays or boxed numbers in the car, road and builder code | `index.html` `GB`, `tri`, `collideCars`; `roadsurface.js` | 0.4 MB a frame |
| 2 | Full plant models drawn all round you, a draw for each texture | Only those in the picture; one texture array and one draw a plant; cards cast the shadows past 26 m | `vegetation.js`, `packnear.js` | about 250 draws |
| 3 | Scanned bushes at 27,000 triangles each, twice (picture and shadow) | A lighter copy past 10 m; shared corners stored once | `thin.js`, `meshlod.js` | TBD |
| 4 | Town meshes: six corners a wall face, 64 bytes a corner | Shared corners stored once, small normals; nothing kept in memory after upload | `index.html` `GB.mesh` | 45% smaller |
| 5 | Big textures held as plain pixels | Pressed to BC7 in a worker once the town is up, and only when it looks the same (36 dB or better) | `texpress.js` | a quarter of the memory for each |
| 6 | Boats and trailers at full detail across a harbor | 1,500 and 320 triangle copies | `harbor.js`, `trailers.js` | downtown: TBD |
| 7 | Cars and people that aren't moving still updated ~90 parts each | Standing cars and unused bones are skipped | `calmCar`, `quietBones` | part of the 12 ms of thinking time |
| 8 | A 69 ms hitch every 300 frames inland, looking for the sea | It looks coarsely first and works a millisecond a frame | `water.js` | the hitch is gone |

### Still worth doing, best first

1. The ground shader reads many textures for every pixel. It can only be judged on a real graphics card (`?stats`).
2. Parked cars: about 90 draws for 124 cars. Far ones of the same model could be one instanced draw.
3. Town chunks: about 170 draws. Rare materials could share one mesh, as the walls already do.
4. Load time: growing and baking plants takes about 100 s on the slow test machine. Baked results could be kept from
   one visit to the next (`src/bakecache.js`).

## Measuring

`node tools/perf/bench.mjs --label after` loads the game headless, goes to six places and writes `build/perf/after.json`;
`--compare before.json after.json` prints the two side by side. `--profile` adds where the time and the garbage come from,
`--repl 9229` leaves the game open to questions, `--shots` draws each view for real.

It counts draws, triangles, programs, GPU memory, JavaScript time, garbage and load time. It can **not** say what the
frame rate is: the machine it runs on draws in software. Frame rate has to be read on a real graphics card (`?stats`).
