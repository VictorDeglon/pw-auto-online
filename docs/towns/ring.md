# The ring: the planned towns and the Business Park

Zones 12 and 14, and the other planned places in `ring.js`'s `regions`. Code: `src/world/towns/ring.js` and `src/world/towns/ring/`. Tools: `tools/world/towns/ring*`.

## What stands there
- **Business Park**: 246 tilt-up halls on their real footprints (docks, courts, trailers, signs, slope drains), the sports park.
- **Rancho Bernardo**: 42 offices, the great house in the town centre, the old town centre with its arcades (their floors follow the street) and, behind it, a brick walk between the shops (`paseo.js`: tiled fountain, painted signs, awnings, lamps that light the ground, a food cart, the market's name on a beam), the swim club with its pool deck, twelve shuffleboard lanes between two tiled shelters and the bare bowling green, the golf course at the Heights (21 greens, 59 bunkers, 56 tees).
- **Carmel Mountain's plaza**: shop rows, big stores, pads, two eight-sided pavilions, the square and its fountain, the freight terminal with its doors and trucks, the blue curved wall over the west mall's door, the small green, 67 cart corrals on real stalls.
- **The lake above Scripps Ranch** (Miramar Reservoir): water, dam, intake tower, dock and hire hut, three coves; the water works beside it (the covered reservoir with its solar panels, the filters, the settling tanks).
- **Ball courts**: 395 tennis, pickleball and basketball courts in 217 yards, from the map, painted in the colours the air photo shows.
- **Community walls and gate monuments** (`walls.js`): ten communities, each with its own wall, on lines traced between the big roads and the first row of houses, planted at the foot. Tops keep one even line over the land (`even.js`), a course up or down where it has gone one, never up and straight back: `ringwalls.mjs` counts it on all 2,809 of them.
- **Mesa places** (`mesa.js`): Kearny Mesa's strip malls, showrooms and halls, University City's towers and the campus library, Sorrento Valley's labs, Miramar Road, the air station's hangars and control tower, offices at Carmel Valley and Scripps Ranch.
- **House rules** (`rules.js`): roof, paint and cladding for thirteen communities.

## What grows
| Where | How | How many |
| --- | --- | --- |
| Beds along the walls of 1,123 buildings (`green.js`) | The air photo decides, 5 m of wall at a time (`beddata.js`): green gets a bed, bare earth a dry one, paving nothing. Bark, a curb in short lengths, a tall row, a low row, something to look at every few metres; a few dead | 46 km of wall green, 7 km bare earth |
| The foot of the community walls (`walls.js`) | hedge, low row, creeping fig, weeds; built within 85 m of you | all ten |
| Hedges round car parks, slopes between pads, road banks (`plants.js`) | a mat that holds the soil, bushes, a gum or pine every dozen metres | 95,000 in the core |
| Beside the mesa buildings, outside the core (`plants.js`) | trees and shrubs in the deep green strips, by the place: gums at the library and Scripps, sycamores at Sorrento, palms on Miramar Road | 17,000 |
| The ground itself (`ringPaint`) | short cuts from lot to door, dry edges, the bare ring at a tree | 6,900 strokes |

Leaves are 8 scanned sprigs and 5 drawn blades on one sheet; they sway. Close beds are real leaves, the planting system's shrubs take over beyond.

## What things are made of
- The shared scans (`setkit.js`), plus the ring's own: precast panels with joints and form ties, poured slabs, stucco, coloured glass with rooms behind it, lettering, decals.
- Drawn dot by dot, colour and relief from one sum (`drawn.js`): herringbone pavers, ramp domes, awning cloth, court acrylic. No scan of these was to be had.
- Wear with a cause (`kit.js`): paint chalks where the sun is, rain streaks from the top of a wall, dirt at its foot, rust at the edges of iron, moss and soot on tiles.

## Patio furniture and paved floors (any town may use them)
- **`ring/patio/index.js`**: 16 chairs, 8 benches, tables, picnic tables, umbrellas, loungers, heaters, awnings, banners. `X = mixer(seed)`, `S = X.next('coffee')` gives a shop its own way of furnishing and does not repeat a colour near by; `P.set(x, y, z, S, { umbrella: true })` puts down a table with its chairs. Usage is at the top of the file.
- Nothing is put into anything else: `P.block`, `P.wall` and `P.eave` say what stands there already, and a piece that finds no room is left out. `patiocheck.mjs PLACE` tests it in cells of 2 cm.
- Cloth is made of threads that hang under their own weight (`cloth.js`); within 15 m it moves in the wind.
- Wood weathers by the piece, from oiled to silver, and by the board within it.
- Three copies of each piece: to 12 m, to 27 m, to 120 m.
- **`ring/floors.js`**: 15 patterns (bricks, setts, flagstone, slate, saltillo, hexagons, pebbles, boards, broomed concrete, pool deck, ramp domes) in one material and one draw. `pave('basket', 0x977160, 'plum')` makes the vertex colour, `floorMesh(THREE, [...])` lays any outline. The shader looks down into the joints and shades them. The pictures take 15.7 MB plus their smaller copies, made in a worker.
- Brick and clay are kept dull on purpose: fired clay in the sun is nearer brown than red.
- To look: `patioview.mjs VIEW` without a browser (joints there are real bumps, not the shader's), `patiolive.mjs VIEW` in one.
- Deeper tree bark is a request, not applied: `ringasked.mjs` (seen in a browser on oak, pepper and gum: good).

## Lamps (`lamps.js`)
- `Y.lamp(kind, x, y, z, nx, nz, k)` in the frame being built. `spanish coach barn updown jelly sign pack` are the game's own (`src/world/lampwork.js`); `hung` (an iron lantern on a rod), `bulb` (under a wire) and `can` (under a ceiling) are made the same way here. The nearest 14 of a kind within 24 m are whole, the rest a light copy.
- `bed`: a bullet on a stake in a flower bed, looking up; (nx, nz) is the way it looks, not the way out of a wall. Two on each side of a gate's name (`signs.js`, `gate`): the kit's plants in the bed take its light too.
- A bulb is traced behind its glass at some forty times white (three times what the shared lamps have), and that is what the picture's bloom takes up. A flat shape a little over white (what all of these were) does not bloom. What glows with no bulb to see is `Y.B` material `glow`; its red says how: over 1.4 it burns by day too, under 0.6 a lit panel, between them a lens, grey by day and five times as bright at night.
- One lamp in fourteen is out, by its number in its place. `Y.lamp` gives back whether it burns: `if (Y.lamp(...)) Y.pour(...)`. (Asking again by position went wrong: a hand's breadth between lamp and light, and a dead lamp lit its wall.)
- The eight nearest lamps are real lights (`lamplight.js`): every material the kit builds takes them through its own reflection (`lit`), so relief shows. Its `KIND` table holds how bright each kind is. A wall lantern's light stands 42 cm off its wall, or it would only graze it. The game's own ground can't take them.
- Light from lamps farther off, and on the game's own ground (`land: 1`), is `Y.wash` sheets, added to what is there: `Y.pour` over the floor under a lamp, `Y.beam` on the wall it hangs on (it fades out before its own edge). Keep a sheet within a centimetre of the floor and its depth offset small: both draw it over the foot of whatever stands behind it. They add up: under a row of lamps keep each near 0.13, a wall near 0.3.
- Geometry kept from one place to the next has `userData.shared`, or the game frees it as you leave.
- `storage.js`: two yards of self-storage (`storeClear`: their ground), what waits there for summer, and eight metal sheds.
- `school.js`: the schools, 60 buildings and their covered walks, and the fire station (footprints: `schooldata.js`), the courts between them; the five little brown-roofed ones by the mission kit.
- `stadium.js`: the high school's track, field and stands; `stadiumLand` makes the ground under them level (`land` in `ring.js`).
- `ring/curbs.js`, `ring/curbdata.js`: the curbs along Rancho Bernardo's drives and round its parking lots, 86 km of them, in patches of 256 m drawn within 170 m of you. Baked by `node --no-warnings tools/world/towns/ringcurbs.mjs` (half a minute; again after the streets, lots or paved courts there change): none across a mouth, before a home's garage or up a bank
- `ring/isledata.js` (same baker): the asphalt laid four metres past each of those lots, cleared of what the air photo has growing there; 77 planter beds down the strips two lots share (curb, bark, low plants in rows, a tree every nine metres); 536 trees that stood on the asphalt, now in a bed or just behind the curb. The ring's hedges along a level lot stand behind its asphalt too (`edgePlants`).
- `ring/floodlit.js`: the ground under floodlights at night (the high school's stadium, the sports park): a sheet that multiplies what is drawn there. Two sheets over each other burn like neon: give the big one a `hole` where the small one lies. `floodwall` lights the boards round a pitch.
- `ring/turf.js`: artificial turf (blades, rubber crumb, rolls laid turn about, dust), drawn by the kit's cloth wherever its colour comes from `turf(colour)`; uv in metres.
- `belvedere.js`: the open pavilion behind the town centre's name (footprint 16205).
- `carpark.js`: the four parking decks by the freeway (2077, 2117 under solar panels, 2164, 2404): open concrete levels with stalls in rows, ramps, a tower with a lit P; the lowest floor follows the ground where that is higher, and the way in is where the street is level with it. `stalled.js`: the cars on them, three light shapes in instances (scenery, nobody drives them; fewer by night), and the light of the decks' tubes.
- `tanks.js`: two water tanks and a covered reservoir on the hills over the houses.

## Reflections (`reflect.js`)
Glass, steel, chrome, terrazzo and the lake mirror what is round you: a cube of the scene, 160 px a side, one face a frame, from where the camera is, only near places. Where it is empty the sky shows as before. It times itself and thins out when a face costs too much.

## How the data is made
- `ringsites.py`: footprints, fronts and docks. `--outer --sets ringouter.json --to sites2.js` reads the county's tiles instead of the core. `ringshops.json`: the shopping centres. `--sets ringsites-tech.json --to sites4.js`: the technology park west of the freeway (offices, halls) and the clay roofs east of it, named one by one (`only`), a tower and its podium cut from one outline (`split`), a footprint the map has twice (`gone`). `--sets ringsites-homes.json --to sites5.js`: condominiums, flats, clubs, and the offices, halls and stores that stand alone (the plain builder took a hundred of the homes for shops). `ringwalks.mjs --write` after either.
- `ringlots.py`: parking lots traced from public aerial photos. `ringwalls.py TOWN`, then `--join`: walls and monuments. `ringgolf.py`: the course, from OpenStreetMap.
- `ringbeds.mjs`: what lies along each wall. Asphalt and lawn overlap in colour, so it goes by green against brightness, and most of a cell's points must agree.
- `ringcourts.mjs`: the courts, told apart by size. `ringthings.mjs`: the cart corrals, on stalls laid out by the game's own `parking.js`.

## Looking at it
- `ringshot.mjs PLACE name:x,up,z,tx,ty,tz,hour,fov`: a textured picture in Node, no browser, by day only. It does not draw what a material's own shader adds: rooms behind glass, reflections, rain streaks, waves, slab joints.
- `ringgl.mjs PLACE name:x,up,z,tx,ty,tz,hour,fov`: the game's own renderer in Node, half a minute, no browser, by night too: every shader, the lamps' light, glass, fountain. The ground is plain paving and the car park or street round the place is missing. `LAMPS=1` lists which lamps burn.
- `ringview.mjs ring/PLACE --out DIR ...`: the browser, for those; `--round 200` for the buildings round it.
  Swimming pools near by are dug and filled with the game's own code (`ringpools.page.js`); before 27 December the green in such pictures was the lawn, seen through the deck's hole.
  `--game` puts the game's own light loops, haze and shadow maps in; `--try FILE` runs a list of [name, script, undo script] on the page and draws each view again after it: the quick way to ask which light or map is at fault.
- `ringgame.mjs --out DIR --at PLACE ...`: the running game, with what the ring asks of shared code laid over it. `--under x,z/x,z`: what lies over what at a spot. It also names shaders that do not link: the game hides those, and their things are simply not drawn. Needs 12 GB free, five to eight minutes; run nothing at all beside it, not even a build check: under 2 GB free it stops itself (exit 3).
- `ringglsl.mjs`: puts every material's shader through a real compiler, once as the viewers have it and once with what the game patches into three.js. Run it after touching a shader: paving that looked right in both viewers was missing in the game, because the game's cascades add sun code outside three's own loop.
- `ringbuild.mjs [--part 0/3]`: builds all 946 places and names the ones that fail; `--lamps` lists the lamps. `ringwalls.mjs`: the walls' tops, in numbers. `patiocheck.mjs PLACE`: does any furniture touch.
- `ringsquares.mjs`: writes the two maps below from `ringseen.json`.

## What was looked at
<!-- squares -->
Core, squares of 250 m (first column: z of the square's north side; the map starts at x = -6000). 667 squares, 2 looked at in a browser (#), 4 in the textured viewer only (+), 661 not yet (.)
```
 -8500 ..
 -8250 ..     ...
 -8000 ..   .......
 -7750 .. ..........
 -7500 .. ...........
 -7250 ..............
 -7000 ..............
 -6750 .........#....
 -6500 ............#.
 -6250 ..............
 -6000 ...............
 -5750 ................
 -5500 ................
 -5250 ...............
 -5000 ...............
 -4750 ..............
 -4500 ..............
 -4250 ..............
 -4000 ..............
 -3750 ...............
 -3500 ...............
 -3250 ...........
 -3000 ...........
 -2750 ...........
 -2500 .......+...
 -2250 .....+.....
 -2000 ...........
 -1750 ...........
 -1500 .........
 -1250 ........
 -1000 ........
  -750 ........
  -500 ........
  -250 ........
     0 ........
   250 ........
   500 ..........
   750  .........
  1000   ........
  1250 ...........       ...............
  1500 ...........      ................
  1750 ...........      ................
  2000 ............     ....+...........
  2250 ............     ....+...........
  2500 .............   .................
  2750 .............   .................
  3000 ............     ................
```

Outside the core, squares of 1 km (first column: z of the square's north side; the map starts at x = -19000). 174 squares, 0 looked at in a browser (#), 0 in the textured viewer only (+), 174 not yet (.)
```
 -9000           ...
 -8000          ....
 -7000          ....
 -6000           ...
 -5000             .
 -4000             .
 -3000             .
 -2000             .
 -1000             .
     0 ...
  1000 ....
  2000 ....        .
  3000 ....   .... ....
  4000  .    .........
  5000   ...  ........
  6000  ....  ... ....
  7000 .....  .... ..
  8000 ....  ......
  9000 ....  ......
 10000 ....  ......
 11000 ....  ......
 12000  ....  .....
 13000  .....  ......
 14000  .....  .......
 15000  .....   ......
 16000   ...       ..
```
<!-- /squares -->

## Not done or not known
- The full game has been run twice, by day, before the paving was mended: the walk's and the pool's floors, now mended, have not been seen in it since. The flat of the clay roofs is far too dark there, and right in the one-place viewer, also with `--game`: so it is neither the light loops nor the haze nor the shadow maps by themselves. Why is not known yet.
- The lake's waves, the moving cloth and the fountain's falling water have not been seen. The shaders compile offline (30 materials), as the viewer and as the game have them.
- The lamps (3,570 of them) have been looked at by night in the one-place viewer, on the walk, at an arcade and at a mall; nowhere in the full game, and not in the other places.
- The weathered wood and the duller brick have not been drawn yet.
- Waiting on shared code (`build/towns/requests.md`, ring 2 to 6): the empty strip north of z = -6690, where the inn and its course are; reflections on cars and house windows; swimming and boats on the lake; blue courts dug as swimming pools (51 of them); the two missing pools; putting out the corrals.
- The wavy paved ribbon in Rancho Bernardo's medians is not built: the shared median planting would grow through it.
- Mira Mesa, Clairemont and Tierrasanta have house rules, walls and courts, and no landmarks of their own.

## Rancho Bernardo's walls, walks and signs (27 December)
- **Arches** (`mission.js`, `arcade`): piers 62 cm deep, two orders (the inner one stands 17 cm back), a keystone, rafters all the way up under the roof. `Y.gloom` (`kit.js`) darkens what was built under a roof on piers by how much sky each corner sees through the openings: call `Y.since()` before, `Y.gloom(from, at)` after. `Y.fade` is a quad with a colour a corner.
- **Relief** (`trim.js`): `mould`, `archBand`, `windowDress`, `dress` (plinth, buttresses, frieze, clay vents, downpipes), `apron` (walk with curb, gutter, ramp), `forecourt` and `walkway` before the offices. Where an office's walk leads is worked out by `tools/world/towns/ringwalks.mjs` (`walkdata.js`).
- **Signs** (`signs.js`, material `ring:sign`): carved, painted, gilded and lightly aged by `tools/world/towns/ringsigns.py` into `assets/world/ringsigns_*.webp`; every name is made up. `blade` hangs one on an arm, `hang` under a ceiling, `over` puts a long board over a door, `plate` and `number` are small, `gate` is an entrance monument.
- **Trees and roofs** (`roofs.js`): `tools/world/towns/ringtrees.mjs --write` lists the map's trees that would come through a roof of ours (`treecut.js`); they go, or are planted again as small as their place asks. What the towns plant themselves goes through `fitted`. Run it again after buildings or arcades change.
- **Running water** (`water.js`, `running`): the walk's fountain, all of it in shaders: threads that come apart as they fall, rings, foam, chop, reflections of what is on screen and of the sky, sun glints. The software viewer leaves it out; look at it with `ringview.mjs`.
- **Walls** (`plaster.js`): four scanned finishes with their depth, made by `tools/world/towns/ringwallskin.py`: `'adobe'` hand trowelled (most of the town centre), `'stucco'` dashed, `N.sand` floated with sand, `N.panel` cast concrete. Within 14 m the line of sight goes down into the relief and ridges shade hollows from the sun; two cuts of each scan change places in slow waves, and a sheet of 8 m carries what is slower: trowel sweeps, patches, dirt. `mission({ mat })` picks one; left alone, a building's number does. The software viewer bakes them flat with their slopes (`wallsoft.mjs`), without the parallax.
- **Gold letters** (`letters.js`, material `N.gold`): what the signs show in gold stands out as cast metal with bevelled faces, in the painted letters' own outlines: names, marks and flourishes on the blades and boards, the name at the way in (now on dark stone), and the communities' names on their walls. Shapes: `ringsigns.py FONTS --letters` (`tools/world/towns/ringletters.py`, needs fonttools and shapely 2.1) into `letterdata.js`. `named` is a board for a shop with no carved one.

## Insides you can walk into (28 December)

- **The arcade shops** (`inside.js`): every shop behind Rancho Bernardo's arcades has the game's own furnished room (`src/world/rooms.js`), fitted out by its trade, which its name tells (`tradeOf`). It is built when somebody comes within 12 m, a few milliseconds a frame, two at most, and goes when they're 20 m off. What was painted behind the glass is folded away meanwhile (`fold`), the building opens for whoever walks in (`C.cut`), and the door is a leaf on hinges with a closer and a bell. The same shop has the same room for everybody.
- **The office halls** (`lobby.js`): offices with two floors or more whose ground lies no higher than their floor have a hall two storeys high behind the way in: sliding doors, a desk under the firm's name, a stair, a gallery, and a glass elevator that rides. `lobbyOf` says whether there's room and what gives way (`boxes`); `office()` asks through `hall:` and leaves its front open there (`H.gate`). The elevator is a small machine of states in `move`: it comes when you stand before it, waits while somebody is in the doorway, rides once you're in, and goes back by itself with anyone who stays. Its pull stays under 1.2 m/s2; the car's floor is a `C.floor` piece whose height moves.
- **More rooms of other kinds**: an item with `kit: T => ({ build*, show, close, move })` in the list for `insides(C, list)`; its head says what the fields mean.
- **The camera in a room** (`C.room({ inside, lo, hi, slope, view })`): `index.html`'s `camRoom` hands it to `src/camera.js`, which keeps it between that floor and that ceiling and off every wall. `view` says where in the room it may be: in a hall it stays on your side of the gallery's floor.
- **Walls with a height** (`C.solid(flat, y0, y1, true)`): stop only who stands at that height, for a gallery over a hall.
- **Satin metal** (`PAT.satin` in `src/world/roommat.js`): brushed so fine that a wall of it is calm; plain `'steel'` shows its strokes and suits small things.
- **Tools**: `ringinside.mjs` walks into every one of them with the game's own rules, along the walls, up in the elevator and down the stair, with the game's camera behind it, and names what is wrong. `ringgl.mjs PLACE --walk` photographs them (`name@SHOP:` in the shop's own metres).

## The schools' names, mascots and signs (29 December)

Every school has a made-up name, a mascot and colours (`SET` and `GATES` in `school.js`): Lomas Verdes High School (Coyotes), Granite Creek Middle School (Hawks), Sycamore Glen (Foxes), Quail Hollow (the Covey), Live Oak Knoll (Owls), Copper Canyon (Bobcats), Manzanita Mesa (Roadrunners) and Canyon Wren (Wrens) elementary schools, Little Acorns Preschool, and Fire Station 58.

- **One drawing, three ways** (`art.js`): mascots and words are stacks of coloured plates drawn in `tools/world/towns/schoolart.py` and kept as shapes in `artdata.js`. `raised` cuts them from metal, plate on plate with bevelled edges, standing off the wall; `painted` lays them on a wall as paint; `floored` stencils them on the ground, or dyes them into the stadium's turf. `farOff` is the flat shape for the far copy of a school, so a name doesn't appear out of nothing.
- **Paint that knows its wall** (`N.coat`, `plaster.js`): paint lies in the relief of the wall under it (`coat(colour, 'block' | 'split' | ..., worn)`), is thin on what stands out and has flaked there, and lets the block show through.
- **Block walls** (`'cmu'` smooth painted block, `N.split` split face): scans with depth like the plaster ones. Schools stand on split block to the sill; the big halls are block to the eave.
- **Printed things** (`schoolsigns.js`, `N.board`, drawn by `tools/world/towns/schoolsigns.py`): notices, room numbers, rest-room signs, vinyl banners, posters, boards with slide-in letters, a map of the campus, sponsors on the scoreboard. Colour, slopes and wear on one sheet, fetched when the first school is built.
- **Which wall says what**: `FRONT` in `school.js`, by building and wall. **Gate signs**: `GATES`; what is posted along the drives: `POSTS`.
- To change a word or a mascot: edit the drawing, run the tool with a folder of the typefaces (its header says which), look at `--look`.

## The ground between the towns (27 December)

The core had streets and nothing on them north of z -6641 and south of z 2800: the northern third of Rancho Bernardo and the edge toward Scripps Ranch. Now 6,300 buildings stand there on their real outlines.

- **Outlines**: `data/corefill.json` (`tools/world/footprints.py`, seen from the air). They don't say what a building is.
- **What each is, and the ground round it**: `data/infill.json`, made by `tools/world/infill.mjs` from OpenStreetMap: about 400 of the outlines are flats, terraces, shops, offices, halls, schools, churches or the inn; the rest are houses. Also 20 ponds, 63 parks and pitches, 42 school grounds and fairways, 75 car parks (41 mapped, 34 laid round their own lanes), 88 km of private drives and service roads and 45 km of walks (`tools/world/infillways.py` first, needs shapely), joined to the streets where they meet; no traffic drives on them. `src/world/infill.js` puts them on the ends of `D.buildings` and `D.areas` and grows `data/bclass.json` to match. After the outlines change, run `infill.mjs DIR --write` again.
- **The houses** are the tracts' (`tracts/yard.js`, `planLot`), in the years 1974 to 1989, asked for by `yard` in `ring.js`. The north edge is Rancho Bernardo's whoever's box it falls in (`inNorth`).
- **Golf**: the inn's course and Oaks North, 60 greens (`ringgolf.py --add`); their ponds are lakes of the game's own.

### The sports park's pitches (29 December)

- The two caged pitches stand on one level pad at 132.6 m (`sportLand` in `sportspark.js`, handed on by `ring.js` as `land`). The survey's ground falls 1.1 m across them; before, the turf was a slab over that slope, so people stood in it to their knees and weeds came up through it. Its `own` keeps the street above from banking the ground up to itself over the pitches (30 m of it, 70 cm deep on the turf in the running game; the ring's own test tools leave the roads' banks out, so they never showed it). It holds 12 m past the boards, because the drawn ground has a point only every 12.8 m.
- The map's own outlines of the hub, two dugouts and four small roofs are left out (`sportTaken`): the hub is built by hand, and the map's version stood inside it with its windows lit. Where the four roofs were, there are open shade shelters with a table.
- Each pitch has a gate in its north side: one leaf shut, one standing open.
- Floodlight (`floodlit.js`): a sheet that multiplies what is under it, so no surface may be lit through two of them: all sheets go into the depth first, and only the foremost at a pixel is drawn (`once`). Where walls stand on a sheet's edge pass `snug: true` (hardly pulled towards the eye) and cut the walls out with `hole`; keep the sheet at one height.

- **The ball fields' outfields (30 December)**: in the running game bushes and straw stood in them, because the clearing stopped 44 to 53 m from the plate and the ground there counts as wild wherever the air photo isn't bright green. `mown` in `sportspark.js` lays grass from the game's lawn scan (`ring:outfield`): the mower's bands, burnt patches, thin where the fielders stand, a ragged edge over the dirt; it ends 3.6 m short of the fence, where the photo shows a strip of pale dirt. `SPORT_CLEAR` now reaches 5 m past the fence and over the bare ground between the fields (`out`: how far past each foul line). The infield's dirt has the photo's own colour, and three sizes of its scan over each other so that no tile shows.

- **The ball fields' ground (30 December)**: seen in the running game with its grass in, bushes gone, but one outfield's fence stood out of sight. A street levels 14 m beside itself and eases out over 16 more, and had pulled that outfield down 3 to 4 m; the ring's test tools leave the streets out. `sportLand` now grades all three (`graded`: metres past the nearest fence; a fall of 8 cm in 10 m, 8.5 m past the fence, then a bank) and its `own` keeps the streets off. The fence's top keeps the graded level (`lo`), so it is taller where the ground still drops away.

### The rest of the school grounds (29 December)

The map has 74 more outlines round the schools, which the game made glass-fronted shops of. Sorted by what the air photos show (`MORE` and `GONE` in `schooldata.js`; what each is stands beside it):

- **Slices**: the student union's roof is in the map a second time, in eight pieces. They only go. Six outlines by the foxes are neighbours' houses and stay.
- **Buildings like the rest** (no kind): the high school's library, music and art blocks in the big court, science along the car park, the snack bar with its shutters (`bar` in `FRONT`), kitchens, wings, the covey's office. `'hall'`: under one pyramid. `'tent'`: under a row of them, a gutter between (the gym's south side).
- **Portable classrooms** (`'port'`, `'sun'` with panels on the roof; `portable.js`): grooved plywood on a skirt, a tin roof falling to the back, the heat pump on the back wall, a landing with steps and a ramp you can walk up. `frontOf` picks the end with the door: open before it, turned to the school, not over a slope. `'box'`: containers. `'shade'`: the owls' lunch roof. `'walk'`: a roof on posts.
- Nothing small may stand in a lot, a street, a wall or under a tree: the coyote on the ground, the paw prints and five posts were moved for that.
- `N.sand` is the sand plaster's own name in the kit. It used to take the place of `'asphalt'`, so every yard and pad asked for in asphalt came out as pale plaster; asphalt is asphalt now (it has no `white`: a tint of 0xb0b0ac gives a road's grey).
- Seen in the running game on 29 December: the pitches' turf lies on top, by day and at night. The hills' brush is kept on a map of 5 m squares, and a square whose middle is outside a clearing still reaches 3.5 m into it: anything that must stay free of shrubs asks for 5 m round it (`SPORT_CLEAR`). The slabs' stains were hard and dark; they are soft and faint now (`JOINTS` in `kit.js`). `ringgl.mjs` draws with the real wear picture now; before, walls and floors came out newer there than in the game.
