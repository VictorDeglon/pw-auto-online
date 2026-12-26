# Poly Haven nature models

All models in this folder are from Poly Haven (https://polyhaven.com) and are licensed **CC0 1.0** (public domain).
They are baked into the game's vegetation and rock impostor atlases (src/nature/). The leaf textures' alpha is each
model's own Poly Haven Alpha map, put back by `tools/textures/cutouts.py`.

grass_bermuda_01, grass_medium_01, grass_medium_02, shrub_02, shrub_03, shrub_04, wild_rooibos_bush,
crystalline_iceplant, flower_gazania, namaqualand_stones_01, namaqualand_rocks_01, stone_01, rock_07, dry_branches_medium_01

shrub_02, shrub_03, shrub_04, wild_rooibos_bush and crystalline_iceplant are no longer loaded by the game: its shrubs and
ice plant are grown in code (`src/nature/proctrees.js`) with leaf scans from ambientCG (CC0). The files are kept here.
