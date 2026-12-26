# The outer world (50 km around Poway)

Built by `tools/world/` (see its README for how). The game's credits name the same sources.

| Files | Made from | Licence |
| --- | --- | --- |
| `t/*.json.gz` (roads, buildings, areas, signals, stop signs, crossings, lamps, trees), `index.json` (places) | OpenStreetMap, through the Geofabrik Southern California extract and the Overpass API | © OpenStreetMap contributors, Open Database License (ODbL 1.0, https://opendatacommons.org/licenses/odbl/). These tiles are a derived database under the same licence. |
| `t/*.json.gz` (terrain heights) | AWS Terrain Tiles (Mapzen terrarium, z13), which in this area come from USGS 3DEP | public dataset; USGS data is public domain |
| `p/*.webp`, `overview.jpg` | USGS Imagery Only (NAIP), z15 | public domain |
| `rooms_c.webp`, `rooms_n.webp` (what shops' rooms are made of; packed by `tools/world/roommats.py`) | Poly Haven, https://polyhaven.com: walls, veneers, floors, leather, linen, carpet, brick, concrete, tiles, rubber, ceiling plaster (`ceiling_interior`); steel, zinc, pressed tin, vinyl, both ceiling tiles, terrazzo, quartz, card and plastic are drawn by that tool | CC0 |
| `biome.json`, `biome.bin.gz` (what grows where) | California Department of Fish and Wildlife, Vegetation - Western San Diego County [ds2964] (prepared by AECOM for SANDAG, 2012), Biogeographic Information and Observation System (BIOS), retrieved 2026-11-04 from https://wildlife.ca.gov/Data/BIOS; past its edge, the terrain heights and OpenStreetMap areas and buildings above | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) for the vegetation map; the OpenStreetMap part under the ODbL as above |

Changes: OpenStreetMap ways and footprints were cut to 2 km tiles, simplified, and stored as game coordinates;
photos were reprojected to the same tiles and re-encoded; the vegetation map's communities were grouped into the
game's 26 biomes and sampled at 31.25 m cell centres, and the cells it doesn't cover were classed from the ground.
