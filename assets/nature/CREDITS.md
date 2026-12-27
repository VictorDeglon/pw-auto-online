# Sketchfab plants

These trees and plants in `imp/` and `lod/` come from Sketchfab under **CC BY 4.0**
(https://creativecommons.org/licenses/by/4.0/): credit the author, commercial use allowed. Each was changed for the
game by `tools/nature/bake_sf.sh`: centred, baked into an impostor atlas (`bake_impostor.py`, 8 x 8 views at 192 px)
and cut down to a near mesh (`fit_plant.py`: decimated, ambient occlusion in its vertex colours, textures at 256-512 px).
The PlantCatalog models are e-on software's PlantCatalog exports; the oak is by massive-graphisme, the cypress by
ElectroNick.

| Files | Species in the game | Model | Author |
| --- | --- | --- | --- |
| `imp/palm_fan_*`, `lod/palm_fan_a.glb` | Mexican fan palm | [Realistic HD Mexican fan palm (7/10)](https://sketchfab.com/3d-models/none-5ee9ceea537543c9ba18350f945dad9e) | PlantCatalog |
| `imp/palm_fan_*`, `lod/palm_fan_c.glb` | Mexican fan palm, in its skirt | [Realistic HD Mexican fan palm (2/10)](https://sketchfab.com/3d-models/none-3914b6105cd34f54b37181426b167e4c) | PlantCatalog |
| `imp/palm_fan_*`, `lod/palm_fan_d.glb` | California fan palm | [Realistic HD California fan palm (23/25)](https://sketchfab.com/3d-models/none-40f72588e90a428abd3bdf206c0e21d6) | PlantCatalog |
| `imp/palm_fan_*`, `lod/palm_fan_b.glb` | Mexican fan palm | [Realistic HD Mexican fan palm (8/10)](https://sketchfab.com/3d-models/none-00bd2ea54eb1405bb056eac3f1e14673) | PlantCatalog |
| `imp/palm_date_*`, `lod/palm_date_a.glb` | Canary Island date palm | [Realistic HD Canary Island date palm (25/40)](https://sketchfab.com/3d-models/none-2b4a6b2b78164048a7fde77c7387735d) | PlantCatalog |
| `imp/palm_date_*`, `lod/palm_date_b.glb` | Canary Island date palm | [Realistic HD Canary Island date palm (40/40)](https://sketchfab.com/3d-models/none-53cb8ec923ec431bb8884479c4570ecb) | PlantCatalog |
| `imp/palm_queen_*`, `lod/palm_queen_a.glb` | date palm (for the queen palms) | [Realistic HD Date palm (53/78)](https://sketchfab.com/3d-models/none-a8706e6ce8f94f26a97329c2f7610384) | PlantCatalog |
| `imp/palm_queen_*`, `lod/palm_queen_b.glb` | date palm (for the queen palms) | [Realistic HD Date palm (12/78)](https://sketchfab.com/3d-models/none-28fb3114ae82495e859ae3cfda213d19) | PlantCatalog |
| `imp/oak_*`, `lod/oak_a.glb` | oak | [Oak tree](https://sketchfab.com/3d-models/none-3dc59560f2d24345bdbe65c44636453b) | massive-graphisme |
| `imp/cypress_*`, `lod/cypress_a.glb` | Italian cypress | [Cypress tree](https://sketchfab.com/3d-models/none-249d8cb553a8469e9d645713f8e96ed1) | ElectroNick |
| `imp/bottlebrush_*`, `lod/bottlebrush_a.glb` | bottlebrush | [Realistic HD Bottlebrush laevis (7/20)](https://sketchfab.com/3d-models/none-3c3f5fd64a584b838deeabd204b0dbc3) | PlantCatalog |
| `imp/bottlebrush_*`, `lod/bottlebrush_b.glb` | bottlebrush | [Realistic HD Bottlebrush rigidus (3/20)](https://sketchfab.com/3d-models/none-9e7c67d7a5c641ad8e9621719d0bacac) | PlantCatalog |
| `imp/citrus_*`, `lod/citrus_a.glb` | lemon tree | [Realistic HD Lemon tree (11/30)](https://sketchfab.com/3d-models/none-20190e9590724a81945cd7dbccbc2f1d) | PlantCatalog |
| `imp/citrus_*`, `lod/citrus_b.glb` | orange tree | [Realistic HD Sour orange (26/30)](https://sketchfab.com/3d-models/none-cde1925862cf403a84c8a4a409f9b2af) | PlantCatalog |
| `imp/yucca_*`, `lod/yucca_a.glb` | spineless yucca | [Realistic HD Spineless yucca (2/30)](https://sketchfab.com/3d-models/none-266f99b6664348e8a2df538d67f8494e) | PlantCatalog |
| `imp/yucca_*`, `lod/yucca_b.glb` | spineless yucca | [Realistic HD Spineless yucca (28/30)](https://sketchfab.com/3d-models/none-4c979638fb514601ba1207814d1e54c8) | PlantCatalog |
| `imp/opuntia_*`, `lod/opuntia_a.glb` | prickly pear | [Realistic HD Barbary fig (23/54)](https://sketchfab.com/3d-models/none-fcedb45ec316450f96309ace6b636195) | PlantCatalog |
| `imp/opuntia_*`, `lod/opuntia_b.glb` | prickly pear | [Realistic HD Barbary fig (36/54)](https://sketchfab.com/3d-models/none-1bf72033680c41508b1ae259b6d61e65) | PlantCatalog |

# Bark and leaves

`bark.webp` is packed and recoloured by `tools/nature/pack_bark.py` from:

| Bark | Source | Licence |
| --- | --- | --- |
| oak, olive, pepper (`bark_willow_02`), blue gum (`eucalyptus_bark`), pines (`pine_bark`) | [Poly Haven](https://polyhaven.com) | CC0 |
| sycamore (`american_sycamore`), scrub stems (`sagebrush_branch`) | [SeedThree](https://github.com/SkyeShark/SeedThree) by SkyeShark | MIT |
| manzanita (a red, peeling bark) | [higgs-foliage](https://github.com/jalexiscv/higgs-foliage) by jalexiscv | MIT |

`../pbr/atlas/leaf_sycamore_*` and `leaf_willow_*` (the oleanders' leaves) are SeedThree's leaf sheets (MIT), cut to 512 px and toned
down. SeedThree says some of its pictures were made with an image generator; the others come from CC0 photographs.

# Scrub sprigs

`sprig_*.webp` (chamise, buckwheat, black sage, coyote brush, monkeyflower, oleander, rosemary, boxwood; California sagebrush from its rosemary and white
sage from its brittlebush, recoloured) are clippings of plants grown with
[PolyPlant](https://github.com/henry-luo/polyplant) by Henry Luo (MIT), which ports [TreeGen](https://github.com/SamG-Coder/ProcThreeTree) by SamG-Coder
and contributors (MIT), drawn into pictures by `tools/nature/pack_sprigs.mjs`. Both licences: `LICENSE-bark-leaves.md`.

# Ground

`ground_alb.webp` (colour, height in its alpha) and `ground_nrm.webp` stack ten layers, all **CC0**, packed by `tools/nature/pack_ground.py` and
`tools/nature/pack_ground_more.py`:

| Layer | Source |
| --- | --- |
| soil, boulder rock, beach sand | [Poly Haven](https://polyhaven.com) `gravelly_sand`, `rock_boulder_dry`, `dense_sand` |
| dry grass, lawn, litter | [ambientCG](https://ambientcg.com) `Grass003`, `Grass004`, `Ground023` |
| cracked clay | ours, `tools/nature/bake_cracks.mjs`; its fine grain from Poly Haven `dry_ground_01` |
| stony dirt, clods, fallen leaves | Poly Haven `dry_ground_rocks`, `brown_mud_dry`, `dry_decay_leaves` |

# Granite

`rocks/granite.bin` holds eleven stones sculpted by `tools/nature/make_granite.mjs` (ours), cut down with
[meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine (MIT; a build tool, not shipped). Their skins, `rocks/granite0_*` and
`rocks/granite1_*`, are Poly Haven's `rock_boulder_dry` and `rock_face_03` (**CC0**), made seamless and grey by `tools/nature/pack_granite.py`.
