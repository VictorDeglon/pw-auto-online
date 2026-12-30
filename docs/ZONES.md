# Zones: rebuilding Poway one place at a time

Each zone is finished before the next is started: built, checked against its list, measured, committed. The numbers come
from the game's own public map data (buildings, trees, pools, streets inside each box); what stands there comes from
public sources, listed at the end. Boxes are in kilometres in the game's own frame: x east, z south.

## The checklist

Every zone gets the same list. A box is ticked only after looking at the place in the running game.

1. **Terrain**: smooth from any angle, no facets, seams or spikes; level lots under houses; cut and fill where roads need it
2. **Ground**: the soil, lawn, gravel, paving and leaf litter that belong there; no ground through a walk or a floor
3. **Plants**: the right community for the slope, its sun and its water; yards planted by the age of the house
4. **Roads**: widths, crowns, curbs, walks, corners, driveways, markings, drains; level joins; no ledges
5. **Houses, one by one**: class, era, roof, material, colour, garage, yard and wear; no two neighbours alike
6. **Landmarks**: what people from here would look for
7. **Signs**: original names and murals; no real makers' marks
8. **Props**: bins, mailboxes, power poles, hydrants, bus stops, fences
9. **Hitboxes**: what stops you is what you see: walls, stairs, trunks, rails, rocks
10. **No overlaps**: `node tools/worldcheck/run.mjs` over the zone, clean
11. **Budget**: draw calls, triangles and memory at its busiest corner no higher than before the zone was rebuilt

## What Poway is like

**Rain** (inches, normals from a station in north Poway): Jan 2.6, Feb 2.8, Mar 1.8, Apr 1.2, May 0.6, Jun 0.0, Jul 0.1,
Aug 0.0, Sep 0.1, Oct 0.6, Nov 1.4, Dec 2.9. About 15 a year, nearly all from November to April. So the hills are green from
January to April, at their best in March, gold by June and grey-brown by September; creeks run in winter and are
pools and dry cobble by summer; leaves are dusty from July until the first rain.

**Warmth** (normals from Escondido, the nearest full station): days near 69 °F in winter and 89 °F in August, nights in the
mid 40s in winter and about 60 °F by June. Mornings are often grey in May and June; autumn brings hot, dry, very clear wind
from the desert.

**When the homes were built** (share of all homes): 1960s 12%, 1970s 37%, 1980s 22%, 1990s 11%, the rest before 1960 or
after 2000. Three quarters are detached houses. About half the city is protected open space.

### What grows where

| Community | Where | What stands there | How it looks |
|---|---|---|---|
| Coastal sage scrub | dry, sunny slopes (south and west), thin soil | California sagebrush, flat-top buckwheat, black sage, white sage, deerweed, goldenbush; laurel sumac and lemonade berry standing above | knee to chest high, soft, grey-green, open ground between; many drop their leaves by late summer |
| Coyote-brush scrub | old cuts, fill slopes, abandoned lots | broom baccharis up to 85% of it, deerweed, buckwheat | bright green brooms, even height, first back on bare ground |
| Southern mixed chaparral | north and east slopes, steep, rocky, granite | chamise, mission manzanita, toyon, scrub oak, wild lilac, mountain mahogany, sugar bush, yucca | head high and closed, dark green, bare earth beneath, boulders through it |
| Coast live oak woodland | canyon bottoms, north feet of slopes | coast live oak, poison oak, toyon, wild rose, deep leaf litter | domed dark crowns that touch, brown litter, few plants below |
| Riparian woodland | creeks: Poway, Rattlesnake, Beeler, Penasquitos | sycamore, willow, cottonwood, mulefat, cattail in the pools, palms and giant reed gone wild | the only bright green in August; sycamores bare by January |
| Grassland | valley floor, gentle slopes, old pasture | wild oats, brome, mustard, filaree, tocalote; a few oaks | green in winter, gold in summer; paths mown through |
| Eucalyptus rows | old ranch lines, road edges | blue gum, red gum, sugar gum | tall, ragged, bark in strips on the ground |
| Old groves | north Poway hills | avocado, citrus, in rows | dark rows on the contour, some dead and grey |
| Yards | with the house | 1960s and 70s: mulberry, liquidambar, juniper, olive, fan palm, lawn; 80s and 90s: queen palm, pepper, bougainvillea, agapanthus; since 2015: gravel, agave, rosemary, artificial lawn | the yard dates the house as well as its roof does |

Weeds count too: tocalote, mustard, stinkwort, fountain grass and tree tobacco on every verge, cut and vacant lot.

## The order

Poway first, from the school outward, then the ring around it, then the county.

| # | Zone | Box (x, z) | What the map holds |
|---|---|---|---|
| 1 | Poway High and Espola Road | 0.1..1.9, -5.3..-3.6 | 680 buildings, 154 pools, 8,500 trees |
| 2 | Old Poway and Midland Road | -0.9..0.6, -1.7..-0.1 | 1,604 buildings, 108 pools |
| 3 | Poway Road east (civic centre) | -0.9..1.0, -0.1..1.2 | 1,094 buildings, 71 shops and offices |
| 4 | Poway Road west | -3.2..-0.9, -0.6..1.0 | 1,956 buildings, 103 shops and offices |
| 5 | Twin Peaks and Tierra Bonita | -1.2..1.3, -3.0..-1.7 | 1,252 buildings, 180 pools |
| 6 | Rolling Hills and Arbolitos | -3.2..-1.2, -3.3..-0.6 | 2,533 buildings, 207 pools |
| 7 | Garden Road | 1.0..3.6, -0.4..1.3 | 1,646 buildings, 101 pools |
| 8 | Green Valley and Stoneridge | -1.6..0.1, -5.6..-3.5 | 737 buildings, 136 pools |
| 9 | North Poway, Valle Verde, Old Coach | -1.6..1.3, -8.4..-5.6 | 868 buildings, 287 pools |
| 10 | Lake Poway and Mount Woodson | 1.3..7.4, -7.0..-4.2 | 292 buildings, 15,800 trees |
| 11 | High Valley | 2.4..5.4, -4.2..-0.6 | 322 buildings, 19,700 trees |
| 12 | Business Park | -1.6..2.2, 1.4..3.3 | 347 buildings, 206 over 700 m² |
| 13 | Sycamore Canyon | 2.2..6.5, 1.3..3.3 | 80 buildings, 16,900 trees |
| 14 | The ring: Rancho Bernardo, Carmel Mountain, Sabre Springs, Penasquitos, Scripps Ranch, 4S Ranch | west and south edges | about 12,000 buildings |
| 15+ | The county, by kind of place: beach towns, downtown, working neighbourhoods, old money, back country | outer tiles | streamed |

### 1. Poway High and Espola Road

- **What's there:** the high school, on a graded shelf above Espola Road: seven buildings when it was dedicated in November 1961,
  among avocado groves; rebuilt by 2008 with more than 18 buildings, the performing arts centre, auto and wood shops,
  a stadium. Around it, custom homes on half-acre and larger lots (typical footprint 390 m²), orchard rows still between some
  of them, trails along the road.
- **Terrain:** the school's shelves with planted banks between; the hills rise to the east toward the lake.
- **Plants:** sage scrub on the banks facing south, oaks in the draws, eucalyptus and pepper by the road, avocado rows.
- **Do:** take out today's campus and build it again: every building from its public footprint and height, with real rooms,
  corridors, stairs and rails, doors that open, and collision from the same data; stadium, courts, pool, lots, lunch court.
- **The school, done so far:** 20 buildings and 201 rooms on two floors, 280 doors, two staircases, the theatre with its sloping
  floor and stage, the gym, library, shops, labs, pool, courts, stadium, lots and lunch court, on ground from the public
  survey. `node tools/campus/walk.mjs` walks into every room and up every stair with the game's own collision.
- **Against the 2023 aerial, done so far:** Espola Road's middle is paint, not a planted median, from end to end (a two-way turn
  lane by the school, double yellows north of it); the dirt path on its east side; 35 arrays of solar panels on nine of the
  school's roofs.
- **The houses, one by one, done:** 362 of the 445 on the streets round the school have a plan, rooms, a yard and wear of their own
  (`docs/towns/tracts.md`); the rest are sheds, garages and shapes no house has. Checked in Node; still to be seen in the running game.
- **Still to do here:** the avocado rows; the banks along the road; signs; a look on foot at every side.

### 2. Old Poway and Midland Road

- **What's there:** the old town: Old Poway Park with its small railroad, hall and gazebo, the shops along Midland, then the
  first tracts and older cottages. Small houses (typical 206 m²), short streets, big trees.
- **Terrain:** nearly flat valley floor, Rattlesnake Creek through it.
- **Plants:** sycamore and oak by the creek, mature street trees, lawns, some front yards gone to gravel.
- **Landmarks:** the park, the train and its barn, the veterans' park, the elementary school.

### 3. Poway Road east

- **What's there:** the civic centre and library, the community park and pool, the sheriff's station, the fire station, big shops with
  deep parking lots, small strip centres from the 1960s to the 80s, apartments behind.
- **Terrain:** flat; Poway Creek along the south.
- **Do:** strip centres that differ (arcade, mansard, tile, stucco box, new timber and steel), real lot layouts, sign pylons with original names,
  one of the walk-in gun shops and one garage.

### 4. Poway Road west

- **What's there:** more shops, banks and fuel by Pomerado Road; 1960s and 70s tracts either side (typical 226 m²).
- **Terrain:** low hills on both sides, houses stepped up them.

### 5. Twin Peaks and Tierra Bonita

- **What's there:** 1970s and 80s tracts, a middle and an elementary school, a small shopping corner, larger lots to the east
  with horses.
- **Terrain:** the twin hills themselves, bare rock at the top.

### 6. Rolling Hills and Arbolitos

- **What's there:** the densest homes in Poway: 1970s and 80s tracts on curving streets and cul-de-sacs (typical 218 m²), the shopping centre by
  Pomerado and Twin Peaks, the ball fields.
- **Terrain:** rolling, every street on its own bench with a planted slope behind.

### 7. Garden Road

- **What's there:** 1960s and 70s ranch houses, one storey (the lowest average in town), oaks left standing between them; the canyon
  road out past the park.
- **Terrain:** the valley narrowing into Sycamore Canyon; scrub straight behind the back fences.

### 8. Green Valley and Stoneridge

- **What's there:** custom homes on an acre or so (typical 405 m²), long drives, white fences, tennis courts, citrus.
- **Terrain:** round hills with boulders; houses on cut pads with rock walls.

### 9. North Poway, Valle Verde, Old Coach

- **What's there:** 1970s tracts by the park, then gated estates and the golf country up Old Coach; the reserve with the
  county's best oak and riparian canyon.
- **Terrain:** big slopes and the creek canyon; the aqueduct's service road on the contour.

### 10. Lake Poway and Mount Woodson

- **What's there:** the lake behind its earth dam, dock and boats, lawn, camp, and the trail to the rock at the top of the mountain.
- **Terrain:** the steepest and rockiest in the city; granite boulders as big as houses.
- **Plants:** chaparral on the north faces, sage scrub on the south, regrown since the fire of 2007.

### 11. High Valley

- **What's there:** ranch houses and estates on dirt and gravel drives, corrals, water tanks, pines; Poway Road climbing to the 67.
- **Terrain:** a hanging valley with oak draws.

### 12. Business Park

- **What's there:** tilt-up concrete buildings from the late 1980s on, up to twelve metres high, loading docks, big flat pads cut from
  the mesa; the sports park.
- **Terrain:** made ground: level pads, long even slopes with rows of drains.
- **Done so far:** the gun shop (a steel outfitters) and the raceway's building; neither seen on its site yet.
- **Do:** check both on their sites, trucks at the docks.

### 13. Sycamore Canyon

- **What's there:** open space, a few ranches, power lines and their dirt roads.
- **Terrain:** steep sided canyon, cobble in the bed.

### 14 and beyond

The ring is mostly planned towns from the 1970s to the 2000s with tile roofs and planted medians; each gets its own list
when Poway is done. The county follows by kind of place (`src/world/zones.js`), since its tiles are built from footprints as you
travel: the rules get better first, then the landmarks one at a time.

## Before the zones: the shared parts

Terrain shading from the height grid, ground by soil and use, plants by the table above, light and weather to match the month, houses by era,
and one set of shapes for everything you can touch.

## Sources

- Rain: [climate-charts.com, Poway 3.2NE](https://climate-charts.com/USA-Stations/CA/US1CASD0012.html) (NOAA normals)
- Warmth: [climate-zone.com, Poway](https://www.climate-zone.com/climate/us/poway/) (NOAA normals 1991-2020, Escondido)
- Plant communities: [a biological survey in south Poway, 2024](https://sandiego.gov/sites/default/files/2024-07/dsd_appendix-b-poway-biological-technical-report.pdf);
  [Blue Sky Ecological Reserve](https://wildlife.ca.gov/Lands/Places-to-Visit/Blue-Sky-ER)
- Age of homes: [Point2Homes, Poway](https://www.point2homes.com/US/Neighborhood/CA/Poway-Demographics.html) (its own source isn't given)
- Open space: [KPBS, 2025](https://www.kpbs.org/news/economy/2025/08/07/poway-is-a-paradise-of-single-family-zoning-and-protected-open-space)
- The school: [Titan Museum](https://powayhighalumni.squarespace.com/museum)
- Zone descriptions without a source above (eras of single neighbourhoods, landmarks) are general knowledge and get checked against public
  imagery and records when the zone is started.
