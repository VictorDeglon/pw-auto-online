# Old Poway and Poway Road

Zones 2, 3 and 4 of [ZONES.md](../ZONES.md). Code: `src/world/towns/old-poway.js` and `src/world/towns/old-poway/`; trees: `data/towns/old-poway/parktrees.js` and `trees.js`, made by
`tools/towns/old-poway/parktrees.py` and `trees.py`. No downloaded models or textures: everything is built in code on the game's own scans.

## What stands there

| Where | What | File |
|---|---|---|
| Old Poway Park | the station (a closed room at its south end, an open shed on posts north of it, a cross gable with a bay below, name boards on three eaves), its yard with a boiler on show, bins and the water tower | `depot.js`, `yard.js` |
| | the engine barn (three bays of old boards, hall inside with trusses, bench, drums), the railway loop with its spurs, and the train: engine and tender after two photographs (its rods and crossheads move with the wheels), a coach and an open car in varnished orange, a caboose. No maker's or owner's name on any of it | `barn.js`, `rail.js`, `engine.js` |
| | hall, bandstand, plaza, museum and two more old houses, pottery, creek and bridge, walks, benches, tables, lamps, market stalls | `parkmap.js`, `green.js`, `park.js` (shared helpers) |
| Midland Road | mercantile with a two-floor porch, two rows of shops with a different front each, packing house with a water tower, clinic, back lot | `shopfronts.js`, `midland.js` |
| Civic centre | library, sheriff's station, city hall, fire station; community centre, pool, courts | `stucco.js`, `civic.js`, `cityhall.js`, `firestation.js` |
| Poway Road, west to east | tiled arcade (1986) with its pads, timber and steel remodel (2019), mansard (1974), bank with drive-up, filling station, stucco box (1994), folded-roof glass front (1961), drive-through, auto court (1978); each with its own sign and a service side of doors, meters, pipes, bins | `strips.js`, `roadside.js` |
| Poway Road, building by building (29 December) | 202 buildings on the map's own outlines, from Garden Road to the eastern end, with the centers set back by the creek and up Community Road: about 480 shops, nearly every one with a door that opens and a furnished room (one without is a firm's second board or to let); 1,123 trees off the aerial | `roadlots.js` (outlines), `centre.js` (the builder), `roadwest.js`, `roadmid.js`, `roadbend.js`, `roadvillage.js`, `roadcore.js`, `roadeast.js`, `roadend.js`, `roadcreek.js`, `roadnorth.js` (which shop stands where), `walkin.js` (doors and rooms), `roadtrees.js` |
| Community park and Civic Center Drive (29 December) | the swim center (a fifty-metre pool with its diving well, changing rooms, a spray ground), the skate park's bowls, the community center of 2022 with a lobby, a ballroom laid for a wedding and a mirror room, a playground under blue sails, a picnic shelter, a basketball court, walks, the car park's trees in their squares; south of them two ball fields under lights, the small children's lot, the dog park and the walks along the creek | `swimcenter.js`, `washroom.js`, `skatepark.js`, `commcenter.js`, `commrooms.js`, `ballroom.js`, `parkgrounds.js`, `ballparks.js` |
| The plaza by the creek (29 December) | a ten-screen cinema with its lobby, snack bar, hallway and ten auditoriums where six films run; a court with a lawn, umbrellas and bulbs on wires; the drive in from Poway Road between planted beds; a long bed through the car park; the corner of Community Road | `cinema.js`, `films.js`, `auditorium.js`, `plaza.js` |
| Pomerado Road and Twin Peaks Road (30 December) | the shopping centre on its own outlines: a department store, a grocer's, a curved row, two more rows, a bank with lanes, burgers through a window, a bed shop, a grill, a filling station with a wash you drive through, a car wash, a preschool: nineteen buildings, 43 shops with doors, rooms and something to do | `twinpeaks.js` |
| Pomerado Road and Scripps Poway Parkway (30 December) | the south end of the city: a long L of shops, a row at the back of the car park, coffee with a lane round it, fuel, a dentist and fries: five buildings, 21 shops. The map has no outline there: they are traced off the aerial | `traced.js`, `parkway.js` |
| Twin Peaks Road and Espola Road (30 December) | an L of shops round its car park and a corner market with pumps, 9 shops; their names are the ones on the tall sign at the corner | `espola.js` |
| Midland Road and Twin Peaks Road, north side (30 December) | the adult school round its court: the front office where you sign up, two rooms of computers, classrooms, home care with practice beds, a teaching kitchen, clay and paint, sewing, car repair, the hall; behind it the school district's store and print shop; east of it the bus yard with some thirty yellow buses, its barns and its driver school. The school and what it teaches are real, the rooms are made up | `busbays.js` (buses on lifts, tires, a wash, the school's auto shop), `nightschool.js`, `nightrooms.js`, `nightland.js` |
| the south side of the same corner (30 December) | a church (its name made up): a six-sided sanctuary under a skirt of tile, a hall with a nursery and a pantry, a day school of three houses, the car park with its planted islands | `morninghill.js`, `nightland.js` |
| On the hill behind, up the lane from Twin Peaks Road (30 December) | the parish: a church like an old mission, cross-shaped, a lantern over its altar, five copper bells in the front, cloisters with six small rooms round its forecourt; the older church, now the hall with a kitchen, a meeting room and a youth room; the offices cut into the bank with six doors; the thrift shop. Outlines, roofs, paving and trees are the map's and the aerial photograph's; what kind of church it is comes from its architects' own description. Its name, the glass, the painted borders and the altar wall are made up. The hill is graded for it (`land` in `old-poway.js`) | `parish.js`, `parishroom.js`, `parishland.js` |
| Pomerado Road below Poway Road (30 December) | a corner store, a long shed of workshops with a bottle shop at the road, two service blocks with tile round their edge, a church in a flat box: five buildings, 15 shops | `pomerado.js` |
| The dance hall on Poway Road | a lounge with gowns, a herringbone floor, mirrors, chandeliers, a waltz | `dancehall.js`, `dancemusic.js` |
| Everything between | cottages by the old town, low 1958-72 ranches, small centres of six kinds along Poway Road; trees traced from the public aerial, 93 on Poway Road's verge | `rules.js`, `planting.js` |

Shop names and brands are made up; street and place names are real. Shared pieces: `kit.js` (sheet for signs, automatic winding, near/main groups), `mats.js` (wood that peels along the grain, iron that rusts, stepped shingles,
rooms behind glass), `parts.js`, `frame.js`.

## Craft: shopfronts, signs, small timber buildings
- One mesh a material for a whole place, wear carried by the corners (peel, bare, grime, rust), so a street of different fronts stays near 12 to 19 draws.
- From far off a room is a picture: the ray is followed into a box (van Dongen, *Interior Mapping*, 2008). Up close it is a room (below).
- A front is made of parts with their own depth: plinth, sill, glazing bars, transom, sign band, cornice. Difference comes from proportion, opening and roof line, not from colour alone.
- The back is built as carefully as the front: doors, vents, meters, downspouts, bins, pallets.

## Craft: rooms behind the glass
- Asked for on 27 December: no fake interior drawn on top of a worn front. So within the near distance (up to 36 m, from the street side) every shop front has a real room four and a half to six metres deep (`inside.js`), built of the same boards, plaster and iron as the outside and worn as much: planks rubbed pale on the way in and one of them out, lino with squares missing, a dado, plaster gone to its laths, a ceiling with a stain, a door marked STAFF. Six trades (store, cafe, diner, office, salon, dress shop) and an empty unit with a ladder and a sheet over something. Small windows and glazed doors have a shallow one: curtains, a blind come down on one side, a pot on the sill (`nook`).
- Farther off the old picture of a room takes over: `P.mid` is shown exactly when `P.near` is not. They swap a front at a time.
- The glass is clear (`P.pane`): dust in the corners, a wiped patch, runs, and the street opposite mirrored more the flatter you look at it. It adds its light, so it needs no second picture of the scene.
- A room costs no lamp. Each corner knows its share of the street's sky and what the room's own lamps give it (`P.indoors`, attribute `aL`), worked out when it is built. One lamp in most rooms is dead.
- "Less empty" (28 December): on top of its furniture each room gathers what thirty years leave (`fill.js`): along the walls (crates, sacks, barrels, a stove, a piano, a jukebox, dryers, filing, sofas, suitcases), on them (clock, coats on hooks, a cork board, tools, plates, hats, pictures), hung from the ceiling, and in the middle (bins of fruit, heaped tables, tables somebody just left, a ring of clothes). `inside.js` marks what is taken (`mark`), so nothing stands in anything else and the way in from the door stays clear. `build/op/fillmap.mjs` counts it: 4 to 13 things along the walls and 5 to 11 on them a room, a quarter to half of the floor taken.
- The room is the one the sign promises (`trades.js`, 28 December): a bookshop's shelves hold only books, a record shop has bins of sleeves and covers on the wall, a cycle shop a bicycle on the floor and wheels hung up, and so on for eighteen trades (pawn, clocks, tack, shoes, market, tailor, fabric, flowers, saloon, tattoo, barber, sweets, antiques, music, hardware). The main streets hand the trade over with the shop (`trade`); elsewhere it is read from the name on the board. A trade says which room it starts from, what its shelves hold (`goods`, drawn by `row` in `inside.js`) and what stands and hangs about (`wall`, `mid`, `hang`, `up`).
- Nothing hung in rows: hats, plates, clocks and covers are each off their place by a hand's breadth, and now and then one is missing. A hole in the plaster has a ragged edge and is rare (one wall in five).
- Until 28 December the side walls of every room faced outward, so what each trade had on them stood behind the wall and the walls were lit from the wrong side: that was most of why rooms looked bare and dark. `P.wall(p, q)` looks to the right of the way it runs. `build/op/side.mjs` counts corners outside the room.
- What pays for it: a face that looks away from every corner of its window can never be seen, so it isn't kept (`P.indoors(light, fn, corners)`, `sift` in `kit.js`). Full rooms cost about what the bare ones did.
- Bills on the glass (`papers.js`): two to five a pane, thick by the door and thin away from it, crooked, faded, a foot curling; some torn off, some only the tape. The house's words in old gold leaf, now and then a crack with tape along it.
- At night the bulbs are tungsten gold (1, 0.6, 0.25), by day paler. What lies on the walk (joints, cracks, gum) is drawn in the walk's own concrete: in the general material the lamps lit the joints and not the walk round them, and they glowed like wires.
- A long centre gets the lean kind (`lean`): dropped ceiling, big lino, boxed goods. 14 rooms of the full kind were 100,000 triangles.

- **What must go when a room opens.** Behind each pane of a window or a glazed door stands a little painted room, 1.3 to 1.9 m deep (`littleRoom`, inside.js), whatever wall it is in. Each is remembered by itself (`P.NOOKS`), and one that reaches
  into a room you can walk into goes with everything in it; so does the part of a corner neighbour's painted shop that lies in here (walkin.js `parts`). Every triangle counts how many open rooms want it gone, so two rooms can share one.
  Until 29 December this was judged by where a triangle begins, and the boxes of every restaurant and bank stayed standing round the door inside. To find such things: open each room, stand in it, and cut every visible triangle of the building into small
  pieces: is one of them inside? 13 rooms of the hand-made public kind aside, 600-odd shops are clean, but for beams over a front and a pier or two in a corner. The same check found porch lanterns hung in the middle of three churches' naves.
- **Cars drive in up a ramp.** Every workshop's bay has one from its slab to the lot (strips.js `ramp`).

Two rooms are open at once on the whole road, and rooms round a corner may overlap. Whichever door you are nearer to (by two metres) has it: the farthest open room closes, in whatever place it stands, and so does a neighbour whose room reaches into this one, unless you are inside it. Before this a shop stayed shut while the one round its corner was still open behind you.

## Craft: a real road, building by building
- **The outline is the map's.** `node tools/towns/old-poway/roadlots.mjs` takes the footprints named in its list `WHICH` and writes `roadlots.js`; with numbers behind it, it prints an outline with the length of every edge. A new building is one number in `WHICH`, one `centre(P, {...})` and one `place(...)` line in `old-poway.js`; `rules.js` then takes the map's own building away by itself.
- **`centre(P, S)`**: outlines run so that the outside is on your right. `fronts: [{ a, b, type, shops | groups }]` says which corners a shop front runs between and in which style (`TYPE`: mission, mansard, arcade, market, plain, auto, bistro, flats, lodge and more), `win` which walls have windows, `back` which is the service side, `party` which leans on a neighbour. The trade behind each door is the one the map has there; the name is made up.
- **Steps.** The road runs down hill, the player climbs no more than 0.7 m, and a long centre on one level ends up on a wall. So each group of shops stands on its own level (`step: 0` keeps one), `stoop` in `strips.js` gives every door steps as wide as it needs, handrails from four risers up, and a rail along the walk where it is higher than half a metre. A shop is not done until somebody has walked up to it.
- **The door you see is the door that swings** (`walkin.js`): its own triangles are taken out of the front and hung on a hinge, and the painted room gives way to one of the game's furnished rooms (`rooms.js`), as deep as the building allows. Two rooms at most stand at once on the whole road. What can be done there comes from `errands.js`.
- **Trees come off the aerial**: green, darker than a lawn, rounder than a shadow, outside every footprint; then looked over by eye. Kinds by size, after the city's list for this road.
- **Old Poway's own buildings** (`frame.js` `house`) open the same way: a door of a side takes `walk: { name, fit, x0, x1, deep }`, where x0 and x1 are the stretch of that side its room lies behind. Give it steps from the ground up to the sill (`P.steps`, with a landing), or it can't be reached. The hall is walked into as it is drawn, with nothing taken out.
- **Cars are sold** at ten lots (`dealers.js`): where the seller stands, the turntable, where a bought car waits. The game takes the list from the town's `dealers` once `src/dealers.js` asks for it.
- **Midland Road's three churches** are in `midchurch.js`: a nave, a hall with coffee, classrooms, an office.
- **The side streets' four churches and a preschool** are in `sidechurch.js`, built the same way.
- **Car parks the map lacks** are in `carparks.js`, drawn round what is paved in the aerial, along the driveways the map does have. Without one the game lays grass and dirt before a shop. Look at the driveways before calling a dark block a roof: one "building" was fresh asphalt.
- **Ground that is a place** (`plaza.js`): `lay(P, outline, xs, zs, up, pick)` cuts an outline by a grid and paves each piece as `pick(i, j)` says, `curb` runs round it (with openings and ramps), `bed` is a planted island: earth, bark, edge, stones, a dry creek. What an outline leaves of a square can have a dent in it: it is cut into triangles properly, or bites are missing. A lawn inside a court is left out of `STAND`, or no grass grows in it.
- **Planting along the road.** `verges.js` (made by `tools/towns/old-poway/verges.mjs` in a second, from the map alone) lists the free strips between the walk and the car parks, 2.2 km of them; `vergePlants` gives each stretch of about 95 m one owner's taste: a clipped row at the back, agave, sage, gazania or stones before it, gaps where something died. Nothing over a metre. Where the walk ends the game says (`offLimits`), as the lanes there are not the map's.
- **An outline list is written whole.** `roadlots.mjs` writes every outline again from `WHICH`, so one added by hand is lost the next time. Where a front counts its corners from another one than the map does, say so in `FIRST`.
- **Where the map has no outline** although a shop is listed there (the city's own list of buildings ends at its border): trace it off the aerial into `traced.js`, outside on your right. `data/infill.json` may well have the drives and the car park already: look there before laying one.
- **A roof on posts is not a wall.** A map building that gives way to one of ours still stops you (`skip` returns 'solid'): right for a shop, wrong for a canopy, a car wash's tunnel or a sail. Those go into `OPEN` in `rules.js`. Seven filling stations on Poway Road could not be driven under until 30 December for that reason.
- **Tile in other colours**: `tile: [colours]` on a centre or on one front (`twinpeaks.js`: SLATE, GREY). `eave` runs a skirt of tile along a side; where a covered walk is open at its end it has to begin behind it (`off`), or it hangs in the air. A gate tower hides the name behind it: give that shop `tower: 1` and the tower `shop`.
- **A car park with diagonal aisles** is one narrow outline between every two aisles, not one big one: rows follow an outline's longest edge, and a big one lays its rows across the drives. The islands at their ends are ours (`PEAKISLES`), their trees in `roadtrees.js`.
- **A long building on a slope comes down it in sections** (`cutAt` in `pomerado.js`): one `centre()` for each two or three shops, cut square to the front, `party` for the wall between. One floor for fifty metres of falling ground leaves the last bay a metre and a half up in the air.
- **Use the map's whole outline.** Leave out a jog and the sides lean against the front: a painted room then sticks out through the side wall and a roof laid along the side cuts across the front's names.
- **A roof behind a wall with names on it** starts 0.6 m behind that wall (`z1` -3.1 for a mission front), or its edge cuts their tops off.
- **Where a ramp goes up** (`ramp` in `strips.js` notes it in `P.RAMPS`) `stoop` lays neither step nor rail, and nothing stands before a bay.
- **Errands in rooms made by hand**: `K.spot('film' | 'popcorn' | 'classes' | 'dance', 0, -0.75)` before the counter; what they do is a line each in `errands.js`.
- What to run after a change: the walk to every door on the real ground, every door opened and shut again (is the front whole afterwards?), and from each door round the furniture to a counter with something to do.

- **The hill has to be told about the room.** The game's ground is a point every 12.8 m with straight lines between, and it knows nothing of the pads real lots were cut to: along Poway Road it ran through the back of 177 of 749 rooms, over half a metre deep in 41. `tools/towns/old-poway/roomground.mjs` builds every place, holds each floor against that ground and writes `roomground.js`: the ground is cut out under those rooms and lies 5 cm under the floor for feet and camera (`--look` checks all of them in two seconds). Run it after a new building or when roads or land change. Where a whole house stood buried and no street is near, the hill itself is cut back (`hillcuts.js`); where a street runs right behind, the building stays set into the slope, as it does in Poway.
- **A bed beside a mapped car park** is paved over: the game lays asphalt four metres past the edge of every one. `beds.js` lists those as `RAISED`: they stand 15 cm up between curbs, and their shrubs are planted with `med`, which lets them through.

## Craft: light enough, and no stop in the picture
- **A little at a time.** A place goes up in turns (`raise.js`): its shops, walls, roofs, rooms and single things are put off with `P.later(fn)`, each a turn of its own; then `P.finish` turns them into meshes, also in turns. At one go a row took one to two seconds in Node; now nearly every turn is under 20 ms, the longest (a barn roof, first growth of a plant) 100 to 240. What builds inside `P.later` must not hand a value to what comes after it, and rolls its own numbers.
- **The same place every visit.** A sign is painted on the first visit only, so its painting rolls numbers of its own (from its key) and never takes the place's. `signs(C)` cuts the sheet to size once the place stands: a sign asked for later would stay blank.
- **Rooms in fronts.** Rooms are grouped for each 30 m or so of one front (`P.front`) and show only from the street before them, up to 36 m off (30 at the west centre); beyond that, the picture of a room stands in. Inside: fewer facets, no caps on thin rods, no shadows.
- **One plain shape throws the shadows.** Each level has one stand-in, its corners welded, on the shadow layer both sun maps draw; nothing else of a place casts. Before, buildings here threw no shadow past 34 m and every material was drawn into the near map again.
- Roof tiles show their round ends only in the row at the eave; hanging signs' scrolls and chains, café chairs and bulbs are near only.

## Craft: how worn
- Wear was turned down twice on request (paint "coming off way too much, same with the bricks"). `AGE` in `mats.js` is one dial for all of it: paint, brick, rust, signs, stains. Dark paint gives way to dark wood; pale chips on a black front read as noise.
- A picture tool that shades in its own code must be checked against the shader line by line whenever the shader changes. Ours was three rounds behind and showed twice the wear the game had.

## Craft: water
- The fountain, the pool, the creek and the horse trough take the game's one set of waves (`water.js`, `src/world/waves.js`) as soon as the game hands them over (`C.waves`); until then they lie still.

## Craft: the train
- It runs its loop to a timetable (`trainrun.js`): everybody online sees it at the same place. It waits at the station, eases away, whistles for the crossings and eases in again. Rods, crossheads, valve gear, bell, air pump, brakes, lamps and the wigwags at the crossings move; steam and smoke come from where the engine makes them (`steam.js`), and the sounds are made, not recorded (`trainsound.js`).

## Craft: light under roofs, and lamps
- A corner carries the share of the sky that reaches it (its colour's alpha; `P.under` for a whole room, `P.roofed` for anything that leans on a wall: porch, awning, canopy, balcony). `P.roofed` works on whatever stands
  under it when the place is finished, whoever built it. Only the materials named in `SKYED` (kit.js) know it.
- Where almost no sky reaches, the hall's own lamps add a little warm light: hardly any by day, some by night.
- Twelve lamps are lit in the shader at once. They are ranked by distance over strength, so strings of weak bulbs don't push the big goosenecks out.

## Craft: a building from old photographs
- The camera of each photograph is worked out by least squares from points whose place is known from the aerial and the survey (ridge ends, posts, rails), several photographs of one building together, sharing its
  measurements. Heights then come from the picture itself. One photograph alone was up to 0.4 m out.
- The game is then drawn from that same camera at the hour whose sun falls the same way, and put beside the photograph.

## Craft: what grows, and where
- Three sources, in this order (`planting.js`): the photographs, for the trees that make their pictures (the big pine over the station, the grey gum at its corner, the pepper over the barn's fence), stood by the solved
  cameras; the aerial, for every crown of the park with its width and colour (169 of them: a crown is ground that is greener than red and blue and darker than a lawn; largest circle first); the city's street tree list,
  for which kinds stand on Midland and on Poway Road, one kind to a stretch.
- Colour in the aerial says the kind: an oak is dark and blue-green, a sycamore or gum pale and greyish, a pepper or cottonwood yellow-green. Within 13 m of the creek it is sycamore, cottonwood and willow.
- A tree is as tall as one of its kind is whose crown is that wide (`FORM`). Nine kinds are the town's own (`trees.js`); their leaves turn with the month.
- Where a photograph shows open ground, no crown is planted, whatever the aerial says: before the station it is bare, but it lies in the shade of trees beside and behind whoever took the picture, and those stand
  (a tall sycamore, two oaks, two old peppers).
- Midland Road is a street under trees, and no aerial shows them singly: their crowns close over walk and shops. `MIDLAND` sets them as the street has them, 41 large ones a dozen strides apart, no two alike side by side
  and none in line: peppers first, then camphor, evergreen oak and sweet gum. By the shops they stand in wells in the paving, with a curb of old brick and an iron grate (`wells`).
- `oldpepper` is the town's signature: a leaning trunk like a knot, a crown fifteen metres wide on ten and a half of height, strings hanging to head height over roofs, walks and yard, pink with peppercorns from October to February.
  The peppercorns hang in loose cones from the strings' ends, no two in a bunch the same colour (`corns`); the leaves stay green, only a little warmer near the top.
- A tree on purpose in ground the town has cleared (paving, a yard) is added with `med: true`; without it the game drops it silently.
- Small plants by the station's rail and the barn's fence are the game's leaf-by-leaf ones (`verdure.js`): the full plant within 75 m, a thin one inside it farther off.

## Craft: colour
- The same point measured in the photograph and in the running game, from the same camera: sunlit redwood boards 0.35 saturation against 0.83 (and much lighter in the photograph), yard ground 0.17 to 0.40 against 0.58, the far hill 0.26 against 0.28. Sun, sky and
  grade each add colour, so what is painted here has to be duller than what is seen: `CHROMA` in `mats.js`, one number a material. If the shared light changes, change those and nothing else.

## Craft: surfaces with depth, and no repeat

What makes a surface look flat is that its colour, its height and its light do not belong together, and what makes it look cheap is that the eye finds the tile. `tools/towns/old-poway/surfaces.py` draws colour and height as one thing; `mats.js` uses them together.

- **Boards.** Eight planks, each 0.3 m by 2.4 m: flat sawn, quarter sawn and side cut, with rings, knots, splits and saw marks. Every board takes one of them at its own height, either way round, leans a degree or two of its own, and keeps its own tone. Paint fills the grain but not all of it, so the grain still shows in raking light. Paint is lost in a few places and first along the edges; the crackle is mostly relief, hardly a line. (An earlier version showed one scan with crossing scratches on every board and chips all over: it read as scratched, not old.)
- **Ground.** `relief(o)`: the look goes on into the height until it meets it, so a stone stands up and hides what is behind it; from there it is followed toward the sun, so stones and ridges shade each other (`oSun`, the sun's light only). Slow waves number the ground into patches, each number has its own cut and turn of the map, and where two meet the higher grain wins, so no tile comes back. Hollows and rises of two to three centimetres are in the mesh itself, and loose stones of two to five centimetres are real and throw real shadows, more of them at the edges where nobody walks.
- **Bricks underfoot.** The map only has the brick's face and joint. Its colour comes from the brick's place in the world, so no pattern of colours comes round again.
- **Walls.** Plaster, block and concrete get waves of the trowel in height and in tone; plaster's scan is mixed with itself turned a quarter, so its repeat is lost.
- All of it fades out with distance (parallax by 20 m, shade by 38 m).
- Shade is not blue. Lit by the sky alone, grey rock and concrete turned lilac; each ground carries what the boards and the tan earth throw back into it (`shade` in `relief`, the platform's in `calm`).
- **Track.** The rail is 14 cm high with a head 8 cm wide, heavier than so small a railway needs, because a lighter one reads as wire from ten metres. Sleepers are half sunk in the rock with their tops clear. No grass grows in the
  track or for a stride beside it: the crew keeps it clean, and tufts between the rails read as neglect of the game, not of the line.

## Reference
Forms checked against Wikimedia Commons photographs (looked at only, nothing copied into the game): "Heritage Museum", "Old Poway Park Speeder" (CC BY-SA 4.0), "Poway Midland Railroad, November 2024" (CC BY-SA 2.0),
"September 2007" and "Poway midland railroad" (CC BY 2.0), "Poway Depot", "Poway Midland Railroad" (CC BY-SA 3.0). Aerials: USGS NAIP, public domain. Park furniture, paths and track: OpenStreetMap contributors, ODbL.

## Numbers (triangles / draws a place; the guide is 150,000 / 12)
Built one by one in Node on the real land, 28 December, all 117 places, no bad numbers. The first figure is everything but the pictures of rooms, never all drawn at once.
west 220,533 / 55, green 163,141 / 16, row-s 161,248 / 34, depot 145,403 / 19, row-n 142,807 / 34, hall 133,375 / 17, library 128,366 / 21, market 125,738 / 10, yard 123,997 / 29, west-b 118,576 / 33, barn 116,940 / 21, packing 115,728 / 13, star 115,520 / 30, town 113,846 / 35, village 93,830 / 36, city-hall 76,480 / 21, mercantile 75,277 / 20, train 73,671 / 62, loop 69,560 / 6, museum 65,256 / 16, sheriff 61,877 / 21, pool 52,098 / 18, centre 49,503 / 20, clinic 48,412 / 16, auto 43,508 / 29, fire 38,280 / 18, signs 30,173 / 10, station 27,443 / 16, teller 18,648 / 17, bucks 16,178 / 16, lot 12,222 / 12, courts 10,642 / 7, signs-row 10,414 / 8, arch-elcajon 8,684 / 6, big-lemon 6,393 / 10, west-signs 3,982 / 7, clock-lamesa 2,112 / 2, sign-lakeside 1,332 / 5.
La Mesa: 17 places, 102,956 on average, the fullest 162,719. Lemon Grove: 27, 65,170, 137,902. El Cajon: 21, 72,845, 143,651. Lakeside: 14, 76,494, 179,479.

Drawn at once, by the game's own switching, walking about before the place (the most / on average within 50 m / from 127 m off):
west 196,881 / 149,056 / 59,850 (it was about 269,000 at every spot within 60 m), row-s 163,338 / 115,829 / 50,702, green 163,141 / 163,141 / 123,530, lamesa-2 161,854 / 106,557 / 43,984, lakeside-10 158,719 / 118,977 / 58,848, lamesa-13 151,453 / 101,186 / 42,228, row-n 143,669 / 110,208 / 47,740, library 128,415 / 128,415 / 74,026, star 115,356 / 71,184 / 16,748. For shadows, four draws a place.
Over on triangles: the west centre from right before its middle, the park green everywhere, four more by a hair at their worst spot. Over on draws: nearly all; rooms by fronts added some. Frame rate not measured.

## What was seen, and where
- **In the running game (a real graphics chip, afternoon light, 27 December):** the station from the places of three photographs, the barn from two, the barn at night, the train, Midland Road's north row, the library's back. The shapes of the station and the barn match their photographs closely. The shade under eaves was far too dark and blue, paint peeled evenly like camouflage, the yard was too orange, the lamps by the barn's name threw almost no light.
- **Without a browser, with the real scans, sun and shadows (the software renderer):** what was corrected after that: the barn's front with its new name board, the new engine and the orange cars, City Hall's entrance, the sheriff's arcade, the fire station, the bank, both shop rows, the library.
- **Written after both and not seen yet:** sunlight thrown back into shade, the stronger lamps and how they are picked, the calmer yard ground (shader changes: all of the town's materials compile in Node with the game's own patches in three.js, but no browser has drawn them), how much calmer the stucco's dirt is there.
- **By numbers only:** every other place on Poway Road, the park's hall, green and museum with the new materials; the rules over about 4,600 footprints.

- **In the running game again (27 December, the shared light with its warm sun, day, dusk and night):** the station, the barn, Midland Road's shops. Ground, boards, doors and rock are close to the photographs now, the
  fountain grass stands by the rail. **No tree was drawn in any of these pictures**, so the new planting has only been seen in the software renderer. At night the barn's name board stays dark under its lamps; the shade on the
  station's floor is too blue; the engine's front is too pale.
- **29 December, in the game's own shaders in Node, no browser:** the community center in and out, the dance hall, the cinema, the playground (this one in the software renderer). **Not in the running game yet:** the pool, the bowls (they need the ground hooks of request 18), the cinema, the center, the dance hall, the plaza, the park. Not seen in any picture yet: the plaza after its paving, the picnic shelter, the basketball court, the planted strips, the ball fields, the tot lot, the dog park. The music has never been listened to.
- **Without a browser (28 December, the slimmer places):** the west centre and Midland Road's north row before and after, side by side: buildings, signs, tiles and shadows the same, goods in the rooms arranged differently. The folded-roof row (star) with real rooms behind its slanted glass, by day and night; the pawn shop, barber, diner and Poway Road's rooms. **None of it in the running game yet:** the stand-in shadows, rooms coming and going at 36 m, the sheets cut to size and a place going up in turns have not been seen by a browser.

- **29 December, evening: the last three named places on Poway Road's list.** Roofs, trees, stalls, walks and arrows are off the public aerial (USGS NAIP), outlines off the map. Guessed, because nobody's picture of them could be used:
  - *The temple on Oak Knoll Road*: walls, windows, doorway, words, and everything inside. A golden dome was approved for the site in 2001; from the air there is none, so there is none here: a steep brown shingle roof with a flatter cap,
    as the aerial shows it, over an outline with a many-sided end. Orange shows at the court's west corner, where the flag now stands. No scripture is written out, there is no till, and nothing in it can be robbed.
  - *The oil change*: the red-tiled corner, the screen wall, the stalls and the three painted arrows are the aerial's; colours, name and the workshop are made up. Its open bay is a way in (strips.js 'auto' with `drive`, walkin.js `bays`).
  - *The sushi place*: tile roofs over two wings, a flat white one behind, the garden along the road and the big tree at its west corner are the aerial's; front, name and the bar inside are made up.
  - Checked without a browser: drawn outside and in, walked (the temple with ringinside.mjs, the shops' doors with a tool of its own), 265 of the map's buildings give way to hand-made ones and none stays. Not yet seen in the running game.

## Not done
- Guests in the community center beyond its staff.
- The rule-made flats: openings really cut and the lowest rows stepped with the hill (the building generator is shared).
- Sixty-four doors along Poway Road stand on bare ground instead of a walk.
- Roofs you could see from the hills are plain on most of the small centres.
- The car washes wash nothing yet: an errand for them has to go into `src/world/errands.js`, which is shared.
