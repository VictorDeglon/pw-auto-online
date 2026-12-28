# The outer world (50 km around Poway)

Built by `tools/world/` (see its README for how). The game's credits name the same sources.

| Files | Made from | Licence |
| --- | --- | --- |
| `t/*.json.gz` (roads, buildings, areas, signals, stop signs, crossings, lamps, trees), `index.json` (places) | OpenStreetMap, through the Geofabrik Southern California extract and the Overpass API | © OpenStreetMap contributors, Open Database License (ODbL 1.0, https://opendatacommons.org/licenses/odbl/). These tiles are a derived database under the same licence. |
| `t/*.json.gz` (terrain heights) | AWS Terrain Tiles (Mapzen terrarium, z13), which in this area come from USGS 3DEP | public dataset; USGS data is public domain |
| `p/*.webp`, `overview.jpg` | USGS Imagery Only (NAIP), z15 | public domain |
| `rooms_c.webp`, `rooms_n.webp` (what shops' rooms are made of; packed by `tools/world/roommats.py`) | Poly Haven, https://polyhaven.com: walls, veneers, floors, leather, linen, carpet, brick, concrete, tiles, rubber, ceiling plaster (`ceiling_interior`); steel, zinc, pressed tin, vinyl, both ceiling tiles, terrazzo, quartz, card and plastic are drawn by that tool | CC0 |
| `cloth.bin` (clothes and curtains, draped by `tools/world/roomcloth.mjs`) | our own; the weaves in `rooms_*.webp` are Poly Haven's cotton_jersey, denim_fabric_04, ribbed_corduroy and jersey_melange (photography colormass, processing Rico Cilliers) | CC0 |
| `ringsigns_c.webp`, `ringsigns_n.webp`, `ringsigns_m.webp` (the shop signs, parking plates, banners and gate names of the town centre; drawn by `tools/world/towns/ringsigns.py`) | our own drawings, every name on them made up; lettered with Cinzel, Cormorant SC, Playfair Display, Marcellus, Tangerine and Overpass from Google Fonts, https://github.com/google/fonts | Our drawings: as the rest of this repository. The typefaces: SIL Open Font License 1.1 (only pictures of the letters are here, no font files) |
| `ringwall_trowel.webp`, `ringwall_lace.webp`, `ringwall_sand.webp`, `ringwall_precast.webp` (the skins of the ring towns' walls: slopes, light and dark, depth; packed by `tools/world/towns/ringwallskin.py`) | Poly Haven, https://polyhaven.com: Patterned Clay Plaster and Plastered Wall (Amal Kumar), White Stucco 02 (Dimitrios Savva), Plastered Wall 05 (Charlotte Baglioni), Granular Concrete (Dario Barresi, Michael Jenkins) | CC0 |
| `ringwall_hand.webp` (what a plasterer's hand and the years do over metres; same tool) | our own | same as this repository |
| `plants.bin`, `plants_c.webp`, `plants_n.webp` (house plants) | Poly Haven's plant models; leaves from photographs of a fiddle-leaf fig (Pradip Krishen, inaturalist.org/photos/253039647; Ben Pritchard, inaturalist.org/photos/236975769 and 236975803), a pothos (Rocky Ordoñez, inaturalist.org/photos/183832764), a ZZ plant (Martin Tlustos, inaturalist.org/photos/315175202) and a monstera (Josué Mora Salas, wordpress.org/photos/photo/7506b1ff67); snake plant and palm leaves are drawn by us | CC0 |
| `biome.json`, `biome.bin.gz` (what grows where) | California Department of Fish and Wildlife, Vegetation - Western San Diego County [ds2964] (prepared by AECOM for SANDAG, 2012), Biogeographic Information and Observation System (BIOS), retrieved 2026-11-04 from https://wildlife.ca.gov/Data/BIOS; past its edge, the terrain heights and OpenStreetMap areas and buildings above | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) for the vegetation map; the OpenStreetMap part under the ODbL as above |

Changes: OpenStreetMap ways and footprints were cut to 2 km tiles, simplified, and stored as game coordinates;
photos were reprojected to the same tiles and re-encoded; the vegetation map's communities were grouped into the
game's 26 biomes and sampled at 31.25 m cell centres, and the cells it doesn't cover were classed from the ground.

`f/` and `data/corefill.json`: building outlines from Microsoft's Global ML Building Footprints and US Building Footprints, ODbL
(https://github.com/microsoft/GlobalMLBuildingFootprints, https://github.com/microsoft/USBuildingFootprints), placed by `tools/world/footprints.py`.
