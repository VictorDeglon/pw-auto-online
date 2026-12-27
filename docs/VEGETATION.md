# Vegetation: audit and technical design (phase 1)

The world is an authored garden and a real landscape at once. This page says what the game has, what it lacks measured against the
vegetation specification, how the rest is built, and what "done" means for each phase. The look itself is ruled by `STYLE.md`.

## The engine, and what it can't do
three.js 0.160 on WebGL2. There is instancing, but no indirect draws, no compute, no mesh shaders and no Nanite: what is culled is culled per
chunk on the CPU or by collapsing a vertex in the shader. No subsurface profile either: light through a leaf is one term in the
leaf's own shader. The terrain shader is at its limit of 16 textures. This server has no GPU, so counts (draws, triangles, memory, milliseconds of
script) are measured here and **frame rate is not**: that needs a real machine (`tools/perf/bench.mjs`, `?stats`).

## What is there
| Part | File | How |
|---|---|---|
| Trees and shrubs | `proctrees.js`, `vegetation.js` | 17 grown trees, 31 shrub variants under 7 names; near mesh, then an octahedral impostor, one draw a species; wind in the vertex shader |
| Wild hillsides | `wild.js`, `brush.js`, `biomes.js`, `placement.js` | 26 biomes from the county's vegetation map; density by slope, sun and creek; stored shrubs plus a ring drawn round the camera |
| Turf and tall grass | `groundcover.js` | blades and cards round the camera, two maps (cover, land), mown or wild, clumped, gusts, pressed down where you walk |
| Ground | `ground.js`, `paint.js` | ten splatted layers; painted masks for how much, how long, how healthy, bare dirt (256 m, layers, undo by `raster`/`redo`) |
| Weeds and litter at edges | `settle.js`, `skirts.js` | foxtail, crabgrass, dandelion, sow thistle, cheeseweed, spurge, dead leaves, three climbers; seams of curbs, walls, walks |
| Planted places | `medians.js`, `banks.js`, `yards.js` | mixes for medians, slopes and house fronts |
| Hero scans | `phplants.js`, `thin.js`, `packnear.js` | Poly Haven (CC0) meshes, lightened |

## Against the specification
| Section | Has | Lacks |
|---|---|---|
| 1A city grass | cracks and seams near the camera | utility covers, sign and lamp feet, wheel stops, abandoned lots, drainage strips |
| 1B lawns | one good lawn with mowing | a profile each: premium, park, commercial, sports, golf, neglected, fresh cut, patchy |
| 1C ornamental grasses | none of their own shape | all of them: the biggest gap |
| 1D shrubs | wild ones good; garden ones roundish | clipped hedges, box balls that aren't spheres, thorny, dying, foundation planting, growth stages |
| 1E flowers | mustard, gazania | poppies, lupine, daisies, lavender, verbena, clover, wildflower drifts |
| 1F woodland floor | leaves, branches | moss, ferns, vines, mushrooms, miner's lettuce, poison oak |
| 1G water's edge | bulrush | cattail, sedge, rush, floating leaves, darker wet ground plants |
| 2 pipeline | trees and shrubs seeded | one shared builder for small plants, with growth stage, season and damage as inputs |
| 3 materials | light through leaves, dry and green tints | per species palettes, wet leaves, thickness, dead and dying states for small plants |
| 4 distribution | noise, slope, water, biome | blue noise with clumps, upkeep and damage as inputs, designed beds |
| 5 painting | masks in code | a brush in the game, species and shrub layers, undo and redo you can press, saving to a file |
| 6 behaviour | wind, footsteps in grass | shrubs and tall ornamentals pushed aside, cut/neglected/dead states |
| 7 landscaping | medians, banks | composed fronts, shop beds, park borders, balconies, roofs |
| 8 transitions | skirts, contact, painted edges | mulch and gravel beds with an edge, moss to rock |
| 9 scale | levels, impostors, streaming | small plants' own levels, per chunk budgets |
| 10 presets | county biomes | a named preset with all its rules in one place |
| 11 test scenes | street, room and nature viewers | the six scenes with fixed cameras and counts |

## Design
All of it goes in `src/nature/flora/`, beside what works; nothing working is replaced until its successor has been looked at.

- **`grow.js`**, the pipeline. Every plant is real leaf geometry (opaque, two-sided): no cards with holes up close, so no sorting, no shimmer and
  crisp silhouettes. Forms: *tuft* (arching blades with a fold, dark root, tan tip, dead thatch), *plume* and *spike* heads, *rosette*,
  *leafy stem*, *flower head* (daisy, cup, spike, ball, bell), *mat*, *frond*, *bush* (branches, then twigs, then leaves in clusters), *hedge* (a clipped
  bush), *reed*, *pad*, *moss*. Inputs: seed, growth stage 0..1, season, health, how long since it was cut.
- **`species.js`**, about sixty profiles: form, sizes, a palette of its own (root, mid, tip, dead, flower; dry and wet), stiffness, how it clumps, which ground it wants, months in
  flower. Everything in it grows in San Diego County, wild or planted.
- **`flora.js`**, the runtime. An instance is a place, a turn, a size, the ground's slope, a tint, dryness and wetness, not a matrix. Each species
  variant has levels made by leaving leaves out in a fixed order and growing the rest, so shape and colour hold. About 2,000 to 6,000
  triangles to 8 m, 700 to 20 m, 150 to 45 m, then a silhouette, cross-faded by dither, then the ground's own colour. Same gusts
  (`GUST_GLSL`) and footprints (`press.js`) as the turf.
- **`plan.js`**, who grows where. Density fields first (moisture, sun, slope, upkeep, distance to road, wall and water), then blue-noise points thinned by clump
  noise per species, then exclusions: paving, walls, doors, indoors. **Designed beds** are the other half: a bed is an outline, a
  profile (tall at the back or the middle, a body, an edge, ground cover, mulch) and odd-numbered groups, not scattered points.
- **`painter.js`**, the brush. In the game, behind a key: size, strength, soft edge, erase, smooth; layers for density, species, height, colour, shrubs,
  flowers, ground cover, moisture, upkeep, exclusion, season, overgrowth; a preview of any layer over the ground; undo and redo; saved as `data/flora/*.json`.
  What a hand painted wins over what a rule placed.

## Presets, mapped to the real county
| Asked for | Here |
|---|---|
| modern city | downtown San Diego, La Jolla village |
| suburban neighbourhood | Poway's tracts, Rancho Bernardo, Peñasquitos |
| commercial district | Poway Road, the shopping centres |
| public park | Poway Community Park, Lake Poway, Old Poway Park |
| abandoned urban | the empty lots and strips behind Poway Road |
| rural farmland | the groves and horse country of north Poway, Ramona |
| open meadow, dry grassland | annual grassland; it is gold from May to December |
| temperate forest, dense woodland | coast live oak woodland |
| mountain terrain | Woodson, Iron Mountain; pine and black oak in the east |
| riverbank, wetland | Peñasquitos and Poway creeks; the lagoons |
| tropical | does not grow here wild: planted resort gardens and palm courts only |
| autumn forest | black oak and sycamore in November, liquidambar streets |

## Budgets (High)
| | Triangles in view | Draws | Memory |
|---|---|---|---|
| Small plants | 600,000 | 70 | 40 MB, atlas and levels |
| Turf | as now | as now | as now |
| Script | 1 ms a frame placing, spread out | | |
Low halves the reach and drops every species' first level; Potato draws none.

## Test scenes
City sidewalk, a premium house front, a park, an abandoned lot, oak woodland, a creek bank. Each has three fixed cameras (close, middle, wide), three
lights (noon, late, overcast), one gust, one person walking through, and prints its counts. A scene passes beside photographs of the real thing, not by itself.

## Phases
A phase is done when its pictures have been judged, not when it compiles.
1. Audit and design: this page.
2. `grow.js` and `species.js`: city weeds, lawn plants, ornamental grasses. 3. Materials. 4. `plan.js`. 5. `painter.js`.
6. Shrubs, flowers, ground cover. 7. Landscaping profiles. 8. Wind, footsteps, states. 9. Levels and streaming. 10. Presets and polish.
