# Where these came from

All photo scans are from Poly Haven (https://polyhaven.com), released under CC0 (public domain). `tools/textures/coast.py` fetches and packs them:
`_c` colour, `_n` normal in red and green with the height in blue, `_arm` shade, roughness, metal.

| Files | Poly Haven id |
| --- | --- |
| `sand_dry_*` | sand_03 |
| `sand_pack_*` | dense_sand |
| `sand_wet_*` | damp_beach_sand |
| `cobble_*` | low_tide_rocks |
| `sandstone_*` | worn_rock_natural_01 |
| `bluff_*` | sandstone_cracks |
| `reef_*` | seaside_rock |
| `rockwhite_*` | rock_boulder_dry |
| `crumble_*` | excavated_soil_wall |
| `sand_loose_*` | gravelly_sand |
| `strata_*` | cliff_side |
| `rocks_*`, `rocks.bin` | namaqualand_boulder_02, _03, _04, _05, _06, namaqualand_boulders_01, coast_rocks_05, sand_rocks_small_01 |
| `rust_*` | rusty_metal_04 |
| `beam_*` | rough_wood |

`rocks.bin` holds the scans' own shapes, cut down by `tools/world/coastrocks.mjs` with [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT; a build tool); `rocks_c.webp` and `rocks_n.webp` their pictures side by side. The small height grid in
`src/world/towns/coast/strata.js` is `cliff_side`'s height map, made coarse.

`foam.webp` is made by `tools/world/foam.mjs` (ours, no source picture).

The shoreline in `data/towns/coast/shore.json` is made by `tools/world/shore.mjs` from OpenStreetMap, © OpenStreetMap contributors, under the Open Database License
(https://www.openstreetmap.org/copyright).

`icemat_c.webp` and `icemat_n.webp` are made by `tools/world/coastmats.mjs` from our own modelled leaves (ours, no source picture).

## `finish_c.webp`, `finish_n.webp`

Photo scans from ambientCG (https://ambientcg.com), released under CC0 (public domain), packed into two strips by `tools/textures/finish.py`:
Fabric030, Fabric061, Fabric066, Leather026, Carpet012, Plastic013A, Plastic012A, Metal009, Metal055A, Metal007, PaintedPlaster017, Wood051, Wood049, Paper001, Cardboard004, Rubber004, Terrazzo013, Terrazzo005, Marble012, Marble016, Travertine009, PaintedMetal012, PavingStones137, PavingStones126A, PaintedMetal004, Scratches005, Fingerprints009, SurfaceImperfections015, SurfaceImperfections013, Leaking005.

- `carousel.bin`: the three carved horses of the carousel, modelled for this game by `tools/world/coasthorse.mjs`; no outside source.
