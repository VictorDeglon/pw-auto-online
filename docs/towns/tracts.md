# The tracts: Twin Peaks, Rolling Hills, Garden Road

Zones 5, 6 and 7 of `docs/ZONES.md`: about 5,400 buildings, 4,351 of them houses of a family's size, nearly all put up between 1958 and 1990 by
builders who sold four or five plans to a street. This page says what is built there, how a house comes about, what it costs, and what has and hasn't
been looked at.

| File | What it holds |
|---|---|
| `src/world/towns/tracts.js` | the hooks: which rules go where, the years of each part |
| `tracts/types.js` | the sixteen house types: years, roofs, fronts, windows, porches, doors |
| `tracts/mass.js` | the real footprint squared up into something a carpenter could frame |
| `tracts/house.js`, `roof.js`, `extras.js` | a house planned and drawn |
| `tracts/pen.js` | the triangles, and `once()`: never two surfaces in one place |
| `tracts/parts.js`, `trimwork.js`, `life.js` | the 56 near pieces; what people hang on a house and leave about |
| `tracts/yard.js` | the lot: drive, walk, fences, beds, what's kept there |
| `tracts/planting.js` | what grows in front of a house, and where the ground is bare, worn or dry |
| `tracts/slopes.js` | what holds the banks between the lots |
| `tracts/others.js` | schools, portables, flats, shops |
| `tracts/landmarks.js` | the parks, ball fields, school grounds, centre signs, the two summits |
| `tracts/far.js` | a house from past where its parts are drawn |
| `tools/towns/blockgl.mjs` | any real block in the game's own shaders, no browser: walls, walks, asphalt, painted yards, grass, the small things; `--busy N`: where most has piled up |
| `tools/towns/blocksoft.mjs`, `placeshot.mjs` | any real block, or a town's place, drawn without a browser; `--scans`: with the real textures |
| `tools/towns/scans.mjs`, `lawns.mjs`, `garden.mjs` | what those two share: walls and roofs under their scans, painted ground and grass, the game's own plants |
| `tools/towns/tracts/` | the viewers and checks, and `asked.mjs`: the changes to shared files this needs |

## How a house comes about

1. **The footprint is the real one.** Its walls are turned square to the street front, jogs under 75 cm taken out, and the outline cut into rectangles,
   the biggest first. A round or skewed plan is left to the shared builder (198 of the 4,351).
2. **A street is a tract.** Houses within about 230 m share a year, give or take two, and choose among the types sold that year. A type close by counts
   against choosing it again. Over 3,712 pairs of houses within 32 m of each other, 77 share a type and none a type and a wall colour: a house that comes
   out like one in sight of it is planned again.
3. **The plan follows the front.** The garage goes on the wing nearest the street that a drive can reach, the door beside it or in the crook behind, the
   porch let into the corner between. Windows go by room: a wide one for the living room, small and high for baths, a sliding door to the patio.
4. **Sixty years pass.** Repainted or not, vinyl windows or the first aluminium ones, a new garage door, a reroof in flat tile, solar, an added room, a
   patio cover (seven in ten), a swamp cooler, bars, a security door, a dish nobody took down. A house's walls are all one age: just painted, kept,
   tired or let go.
5. **The lot is planned with it** and what stands in it stops you.

### The sixteen types

| Type | Years | Known by |
|---|---|---|
| L ranch | 1958–67 | the garage wing forward, open eaves with rafter tails, brick to the sills |
| rustic ranch | 1959–69 | board and batten, scalloped barge boards, stone |
| storybook ranch | 1957–64 | a steep hip swooping over the front gable, diamond panes, shutters |
| Dutch gable | 1961–72 | little gables let into the hips, wide eaves, a double door |
| post and beam | 1959–70 | a low gable to the street with glass in it, beams running out past the wall, gravel roof |
| long hipped ranch | 1960–74 | one eave line all round, a brick planter |
| two storeys over the garage | 1964–79 | a box with lap siding above and brick below |
| split level | 1962–75 | bedrooms half a flight up over the garage |
| the sweeping roof | 1968–77 | one slope running from the ridge down over the garage |
| two sheds and a clerestory | 1973–82 | plywood siding, a band of glass between two slopes |
| mansard | 1967–77 | a skirt of shingles round a flat deck |
| tile ranch with an arcade | 1972–86 | clay tile, stucco arches, a plank door |
| stucco and tile, one floor | 1979–90 | boxed eaves, foam trim, concrete tile |
| two floors of stucco and tile | 1980–90 | a hipped upper floor set back over the garage |
| half-timbered front | 1968–83 | boards let into stucco, a steep gable |
| long ranch with a full porch | 1955–78 | posts with braces the whole width of the front |

Up close: rafter tails, fascia, gutters with brackets and downspouts with their elbows, frieze vents, plumbing vents, furnace flues, turbines, meters
with their mast, gas meters, hose bibs, porch lights, house numbers, planter walls, chimneys with caps and arrestors, window trim with sills that throw a
shadow, eight kinds of garage door (four sectional, four that tilt). Only on some types: scallops under the barge
boards, a round window in the gable, arched heads over the windows, an iron balcony, the horns of a Japanese ridge, three hot-water panels. One garage in twelve stands open: tracks, torsion springs wound on their shaft, the opener and its rail, a water heater
strapped to the wall, a bench with a pegboard, shelves, a bicycle.

### The lots

In front, one of nine gardens. Where the lawn was kept: clipped (cones beside the windows, lantana between them), mixed shrubs, a sheared hedge, flowers,
or worn out. Where it came out: gravel with yucca and prickly pear, junipers, decomposed granite, bark. A closed band of shrubs follows the wall between the
windows and the edge of most porches, tall things only where there is no glass behind them; the bed's edge bends, heaped a little, with a curb of concrete, brick or
ties. A clipped ball stands by some drives, a row along some side lines, low plants along both sides of some paths, a tree on five lots in six, some in a round
bed of flowers.

Without a lawn the front is laid, from the house's own outline to the sidewalk and half way to each neighbour, with crushed rock (six colours), decomposed granite
or bark: `Y.earth`, a sheet in cells about a metre, drawn under the paving, browner under the tree where leaves lie. The drive and the path have their own thickness down into the ground
(`hem` in `yard.js`): without it one looks under the slab from the street, a black line where it meets the sidewalk. Its plants stand in drifts of one kind, three to nine together, longer along the
street than deep, something tall beside each and stones at its foot; an even scatter reads as bare ground however many there are. The planting has dice of its own, so
planting more never moves a fence. The ground is painted with what sixty years do to it: bare soil under the eaves where the rain
never gets, dry patches the sprinklers miss, the short cut from drive to gate, the corner every car cuts, a hand's breadth of straw beside the concrete. Close up,
grass nobody has edged leans over the drive and the walk.

A fence, a wall's top or a rail runs on the grade with its bumps ironed out (`evenLine` in `pen.js`), its posts down to the ground; block walls stand level and step,
their bays shorter the steeper it is, so never more than two courses at once. Where the door is far from the drive a walk of its own bends out to the street.

Houses from before 1983 have been mended: a patch of shingles or tiles of another year, its ends stepped like the courses, a few tabs the wind has lifted, stucco floated over where a window unit was.

Drives crack along their joints, stain
where the car stands and grow weeds; some are brick, some widened with a strip of gravel for the boat. Fences are split block, slumpstone or cedar that
leans and greys, with a side gate. Behind: patios with lattice or solid covers, table and chairs, a grill, string lights that come on at dusk, trampolines, sheds,
trailers. Bins, bags, meters, the air conditioner, mailbox, mat, pots, hose and hoop come from the shared street kit (`src/world/streetplan.js`); the
lot only says where.

Schools: classroom wings of block or stucco under one deep flat eave, each campus in its own material and trim, with a door and framed windows; portables in
grooved plywood; gyms and halls with blank walls; bands of glass only on two storeys. Flats and row houses keep one builder's colours over a whole
complex. Shops of the seventies get their shingled or tiled mansard and a wainscot.

The banks between Rolling Hills' benches are planted as they were once planted, in whole pieces: ice plant in sheets, rosemary, lantana, a line of
eucalyptus or pine; toward Garden Road and Twin Peaks sage, buckwheat and scrub oak take over, and coast live oaks stand where the graders went round
them. 22,000 plants, the steepest banks first; the rest stays dry grass.

### Dry fronts: gravel, granite, bark

`drawLot` lays them from the house to the sidewalk. **Whose ground a spot is** the nearest footprint decides (`ownGround`), and the sheet is cut along that line: before, two fronts on a bend or a corner lay over each other, one dry front in five, and showed as hard-edged shards. Where the
ground meets concrete it lies over the edge in a ragged lip, a hand wide here and nothing there, with loose stones or chips on it (`pebA` to `chipF` in `parts.js`, near the camera only). The larger stones are the hills' own scanned granite. `alike.mjs` counts what still lies over a neighbour's.
The lip has a layer of its own (`put('lip', ...)`, asked.mjs 25): walks and drives are drawn a little nearer than they are, so in the game nothing a centimetre above them showed, though it did in the browser-free pictures, which know no such offset.

**A court in front of a sunken door** (`src/world/pads.js` `cutIn`, asked.mjs 26): the wall along its front ran straight across the front path, at up to 939 of the 4,126 homes (counted on the bare height grid, level lots not taken off). It opens at the door now, with steps where the ground beyond is lower; 11 are left, where another wall of the same court meets the path at a corner.

### On the street

`tracts/curbside.js` puts a lot's own marks on its street. A number is painted on the curb beside the drive, on about 86 % of houses, and the same number stands on the wall. **Every number is made up**, counted along the street from above the range
the city uses, so none is anybody's address. Under half the lots have a pipe through the curb that drains the yard, with its stain down to the gutter. Both find the curb by where the ground drops, so there is nothing where a street has none.

### The colour: a soft, warm gold

Poway's light is in `STYLE.md` (Colour), with the values measured in a photograph of Twin Peaks. The houses' part of it is `PAINT` in `types.js`: cream, sand, butter, peach, tan and dusty sage, greys that lean to stone and blues to dust, no cold white. What all of
Poway shares is asked for in `tools/towns/tracts/asked.mjs`: 19 (gold dust low in the sky), 20 (by day the deepest shade a third more open and less coloured) and 21 (turf dustier). They sit inside the shared sharp and saturated look; in the sun only dark paint and turf change, everything light stays as it was.
Walls in the shade were never blue in the game: the light thrown back off the ground is warm already (a garage door there is (115, 108, 73), the photograph's (100, 87, 83)). A change that warmed the sky's light in the shade (18) made them too yellow and was taken out again.
`node tools/towns/lightcheck.mjs [--asked tools/towns/tracts/asked.mjs]` prints walls, roofs, road, turf and sky in the sun as the game would show them beside the photographs' colours, in half a second; **shade can only be measured in a picture of the running game**.
`tools/towns/gamelook.mjs` is the game's own film curve, eye and grade for pictures made without a browser; `blocksoft.mjs --scans --plain` draws a street without the gold.

## The landmarks

- **Twin Peaks**: 82 stones of the game's own sculpted granite set into the two summits, the largest where the rock is bare, smaller down the slopes; the middle and
  elementary schools' grounds (courts with their hoops, backstops, bleachers, lunch shelters, play structures, racks, flagpoles, brick name walls); the
  shopping corner's sign and its tables.
- **Rolling Hills and Arbolitos**: the lit ball fields (goals, a skinned infield with backstop and dugout, 24 flood lamps on six poles), the shopping
  centre's two signs, three small parks.
- **Where the parks' things stand** was read off the aerial photo: two playgrounds had been put by the map's label, one across the park's path and one half in a
  building. Their paths are traced from the same photo and poured (`walk` in `landmarks.js`: panels a metre and a half long, a dark joint, no blade or tree in them).
- **Everywhere**: play structures and swings stand in wood chips inside a poured curb, dug hollow where feet land and kicked over the edge; a ball field's clay (three of them) is one
  shape, skin, mound and cut-outs, its rim ragged and sunk into the turf, with a plate, a rubber and what is left of the chalk.
- **Garden Road**: the park under the oaks (shelter, tables, grills, play structure, swings that move), and the canyon's mouth with its map board, split rails and
  boulders.

Town and school signs: weathered stucco on a stone or brick foot between two piers under pyramid caps, a drip under every coping, a scored curb round them and
a bed of lantana, rosemary, yucca and sage. Chain link is woven (50 mm diamonds, each wire over one and under the next) and blended, so it turns to a grey
veil far off instead of breaking up.

Business names on the signs are made up; the names of places and schools are the real ones.

## Never two surfaces in one place

A house is put together from wings, porches and rooms that share walls and slopes. Two faces in one plane flicker through each other as the camera moves: dark bands
across a roof. Counted on 136 Garden Road lots, every one had some, 176 m2 of it shingle roof. Now every face goes through `once()` (`pen.js`): what already lies there in the same stuff is cut
away, another stuff over it comes 6 mm out, undersides of slabs are left out. `doubled.mjs` counts what is left, and `alike.mjs` prints it: 0.1 to 0.4 m2 in 135 to 285 lots, a gate's boards on
their frame.

## What it costs

| | |
|---|---|
| A house with its lot to 420 m (medium) | 1,880 triangles in the chunk's own buffers (the house 610 of them), no draw of its own |
| ... to 165 m | 50 instanced items |
| ... within 50 m | 250 near pieces, instanced |
| Plants | 32 a lot, 133,000 in all, instanced with the rest of the town's (the map has 1.7 million) |
| Painted ground | 17,500 brushes, read by place |
| A house farther off | 27 triangles (the flat-lidded block it replaces: 19) |
| Near kit of a 70 m view | 140,000 to 280,000 triangles, all towns' pieces together |
| The pieces, once | 56 |
| A lot kept in memory | 7 KB (a planned house is 14 KB more, so it is planned again when drawn; the same to the last window, checked on all 4,153) |
| Planning a lot | 1.4 ms on the ARM server, up to 4 times that under load, all of it while the map loads |
| Drawing a house and its lot | 15 to 30 ms there, inside the lazy chunks |
| A park, school ground or sign | 7 to 21 draws, 80 to 41,000 triangles, only within its radius |

No frame rate is given: there is no GPU on the machine these were made on.

## Another town's houses

`...houseTown({ span, mine, oaks, kept })` from `tracts.js` in a town's export makes its map houses these: planned, planted, drawn, seen from far off and walked into (`src/world/homes/`). `span(x, z)` gives the years its streets were built, `mine(x, z)` leaves a house to
the shared builder, `kept()` gives ground (polygons) where no fence, shed or plant of a yard may stand: a gate, a court, a corral. What the yards plant and wear away goes in with this town's `plants` and `paint`. Lines asked of a town that isn't ours wait in `tools/towns/tracts/asked.mjs`; `apply.mjs` puts them in.

| Town | Houses planned | Left out |
|---|---|---|
| Old Poway and Poway Road (`old-poway.js`) | 2,812 | what its own files draw |
| Poway High and Espola Road (`espola.js`) | 362 of 445 | sheds and garages, a few shapes no house has |

What the map has right before a front (a garage, a neighbour's wall) moves the front door to open ground. 23 doors in some 7,500 still look at a wall within 1.3 m: the map leaves no more room there.

A lot costs more than a plain one: about 1.6 to 2.3 ms while the map loads instead of 0.3 to 0.4 (in Node, on one machine), 14 KB until everything is planted, and 7.2 KB instead of 3.7 for good. It also plants some thirty small things. For Old Poway's 2,812 houses that is some
4 s of loading, 10 MB kept, 39 MB more at the peak and 80,000 plants (`PLAIN=1` and `alike.mjs old|west|road` count them again).

## Sources

Read for what was built when, and what to look for:

- *Tract Housing in California, 1945–1973: A Context for National Register Evaluation*, California Department of Transportation, 2011 (state publication; its
  photographs were looked at, not used): the types, their years, what tells them apart.
- City of San Diego: Mira Mesa historic context statement (draft, 2022), University community survey report (2022), Clairemont historic context statement (2025):
  the same builders' years in the valleys next door, contemporary, mansard and styled ranches.
- Looked at beside these pictures, not used in the game: photographs of ranch houses on Wikimedia Commons (`RANCHHOUSE2.JPG`, `RANCHHOUSE6.JPG`, `RANCHHOUSE8.JPG`, public domain).
- The game's own map data: OpenStreetMap footprints and names (ODbL), USGS elevation and the aerial photograph the roofs take their colour from.

For the craft: Embark Studios on building THE FINALS' houses in Houdini (sidefx.com, 2026): a block-out gives the shape, one node adds each part, decals hide the joins.
Taken from it: the footprint decides the mass and every part only asks the mass where it may stand. What a browser can't do is one mesh a house, so parts are
instanced and thinned with distance.

No photograph, scan or model was added for these zones: every surface is one of the game's own.

Two houses in some 3,400 (one in the north, one in Twin Peaks) have a wing nobody can get into: it hangs on the rest by a neck a metre wide.

### On a yard the shared planner made

For a town of thousands of houses even that is too much at loading. `...fitTown({ span, kept, on })` from `tracts.js` gives it `fits` and `draw` instead: the yard, drive, fences, plants and the far block stay the shared builder's, nothing is planned at load, and the house is
planned (half a millisecond) when its street is drawn, round the garage door and the front door that yard has. The town's rules keep the say over floors, the raised wing, the roof (kind, slope, overhang, colour), paint, cladding and a foot of stone. These parts add windows, porch, eaves, chimney and rooms.
`kept: true`: no bars, coolers, awnings or peeling boards. A house whose shape doesn't fit stays the shared builder's. `index.html` asks `townFits(B)`. The planned towns do it through `src/world/towns/tracts/planned.js`, where `OPEN` lists the places that have it. `style()` there is a place's last word: Carmel Mountain, Highland Ranch and Rolling Hills get a round window over the front door (or in the gable of a one-floor house), Sabre Springs lap siding to the street and in the gables where its rules clad the house in it.

| Place | Houses fitted | 49 lots drawn | The roof's top beside the shared one |
|---|---|---|---|
| Westwood | 731 of 738 | 135,000 triangles, 12.1 MB (plain: 143,000, 12.8); the near pieces about 45,000 triangles more in one view | 0.3 m lower in the middle case, 0.9 lower to 0.5 higher |

### What you bump into

The walls people and cars meet are the map's outline, whoever draws the house; indoors, the plan's own walls. What stands outside that outline is listed by `drawHouse` in `H.stands` (a chimney's breast, the piers of an arched porch, a brick planter, a room added at the back) and made solid by `src/world/homes` when
somebody first comes within 40 m. Thin posts of porches and patio covers let you through.

A stair or a sofa must never shut a room off. `footing()` in `src/world/homes/plan.js` asks whether a body 35 cm round still gets from every door of a room to every other; the furniture asks it for each piece, and since 30 December the stair does too when it picks its place (8 houses in Poway and 14 in the planned towns had a flight whose rail closed the way round a corner; one in Sabre Springs has no place for a stair now and keeps its upper floor shut). Where no flight fits between the doors from room to room, those doors make way: `stairOf()` looks again without them and plans the ground floor once more round the stair (`keep` in `planHome()`), the rooms as they were. In Poway 590 of 612 two-storey houses have a way up since then, 475 before; the other 22 still have none (why, house by house, hasn't been looked at), and their upper floor can only be seen from outside. The lamp by a front door hangs on bare wall, never over the narrow light beside it.

### What the first pictures of the insides showed (30 December)

- **Rain pipes.** `pipes()` in `house.js`: a pipe stands at the wall's corner and ends on the ground, or on the lower roof under it. It keeps clear of windows, doors, garage doors and lamps, else it goes to the other end of the gutter or is left out. Before that one house in six had a pipe standing in its garage or a room (upper gutters went straight down through the floor below). House numbers keep clear of the pipes (`H.pipes`).
- **Grass on the floor.** The cover map is too coarse for a house's walls. The tufts ask `homeHole()` (`src/nature/ground.js`), which knows the floors of the houses open to walk into, and stay out.
- **Lamps.** Switched off, a shade is cloth or milk glass lit by the room, not black (`roommat.js`). `burn()` in `homes/life.js` sets a room's lamps and what is left without them: moonlight at night, plain daylight by day. Whose lamps light you is asked by the floor you are on, not by the height of the eye: at 1.65 m that used to count as upstairs, and at night you stood in a lit room as a black shape. `homerun.mjs` checks it.

## Checks

```
node tools/towns/tracts/housesoft.mjs --stats --zone twin --every 4     # houses planned and drawn, triangles, bad numbers
node tools/towns/tracts/housesoft.mjs --out DIR --type ranch,hip --view front name     # look at types (also --far, --mods open,cooler)
node tools/towns/tracts/alike.mjs [twin|roll|gard|old|west|road|espola]  # neighbours alike, what the lots hold; draws every seventh whole; --find lists the houses that fit
node tools/towns/tracts/fitted.mjs westwood [--every 3]                # a planned town's houses on the yards they have: how many fit, roofs and outline beside the shared builder's
node tools/world/homerun.mjs ZONE|planned:PLACE x,z 5                    # round five houses from outside, then in and through every room (LOCKS=1: break in)
node tools/towns/blocksoft.mjs --at=X,Z,70 --asked tools/towns/tracts/asked.mjs --out DIR name=1,6,15,3,15.5     # a real block, no browser
node tools/towns/blocksoft.mjs --scans ...the same...                    # with the real scans, plants, street things, painted ground, soft shadows; no browser; daylight only
node tools/towns/placeshot.mjs tracts/PLACE --out DIR name:px,py,pz,tx,ty,tz,hour      # a park, a school ground, a sign the same way
node tools/towns/blockview.mjs --at=X,Z,70 --asked tools/towns/tracts/asked.mjs --out DIR --pose a:1,6,15,1.7,15.5     # the same with real materials
node tools/towns/tracts/apply.mjs                                        # do the shared-file changes still fit?
```

## What was looked at, and what was not

- **With the real scans, grown plants, turf, road and shadows, without a browser** (`blocksoft.mjs --scans`, `placeshot.mjs`), by day only: four different neighbouring houses on Garden Road with their
  street, along it and from across it; one ranch in Twin Peaks; the Garden Road park's sign (lettered on both sides) and playground; the Arbolitos ball field. In these pictures the ground beside built things lies too low
  (a dark ledge round the clay, a slit at the drive's edge): that was the viewer, corrected since and not drawn again.
- **In flat software viewers** (shapes and shadow only): all sixteen types from front, side and back, one block in each zone, all thirteen places.
- **By count**: every house of the three zones planned, one lot in seven drawn whole with every piece and number checked, surfaces in one place, neighbours alike; every place built, no bad numbers.
- **In the running game** (`tools/towns/gameview.mjs`), with every change in `asked.mjs`: house fronts in all three towns, a street in Twin Peaks along its walk, the gravel, granite and bark fronts, the Twin Peaks corner's tables, a yard drain and a number on the curb
  close up, one street at dusk and one at night. They showed what no viewer had, and each of these was changed after: a front path running through the walls of a sunken door's cut, bars across the curb's number, rows of black chips on garage doors, a coffee
  place's tables off the level of the shops' walk, and about one house in ten (one in seven in Twin Peaks) drawn by the shared builder on a bare yard: the large ones the shared plan had given a raised wing. `alike.mjs` now plans with the shared plan, so its count of houses "left to the shared builder" is the game's.
- **Not seen at all**: the schools, flats and shops under their rules.

## Left to do

- Lawns still end in a line at the concrete from ten metres; the grass beyond the parks is empty to the horizon.
- Sidewalks, their cracks and the rolled curb are the coast's shared ones (`slabs.js`, `walkway.js`, `curbs.js`), here in their version of c83d7386. A shopping centre's walk is still the plain one of `shops.js`, and burns out white in the sun.
- A house on ground that falls more than a storey across it (99 at most, 4 % in Twin Peaks, 1 to 2 % elsewhere) gets lower rooms from the shared builder (`index.html` `hillside`), and with them its plain walls: `drawHouse` has no lower floor yet.
- Tree leaves are large and angular close up: the new plant builder (`docs/VEGETATION.md`) belongs to the world branch and is not in the game yet.
- Clover on the pitches.
- A school, a complex of flats and a shopping centre under their rules.
- Thin the Garden Road park from 20 draws toward 12; exposed roof beams (vigas), entry porticoes and balconies are planned by some types and not drawn.
