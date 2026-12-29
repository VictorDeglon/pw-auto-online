# The coast

Oceanside to Imperial Beach, La Jolla, Coronado, the bays, and Rancho Santa Fe behind them. The town's register is
`src/world/towns/coast.js`; everything it uses is in `src/world/towns/coast/`, each file with its usage in its header.
What a town may hook into is in `docs/TOWNS.md`.

## How it gets into the game

`hookup.js` hands the coast over in one piece: the land's shape by the shoreline, the sea and the sand in place of the
plain ocean, what lies on the beach, the air. The shared files (outer.js, fineground.js, water.js, index.html and others)
ask it and nothing else of the coast. Those calls are made by `tools/world/coastpatch.mjs`:

- `node tools/world/coastpatch.mjs --patch FILE` writes them as a patch for the shared branch; it says which of its
  replacements no longer find their place. Run it again whenever the shared files move on.
- `--overlay DIR` writes the changed files into a folder, to try the game without touching them.
- A replacement whose new text is in the file already is counted as fitting and left alone, so the same list serves a
  branch that has taken part of it.

The sea lies at 0 in most viewers and at `C.sea` in the game. Anything that works in heights over the sea adds `C.sea`.

## The ground

- `shore.js` says where sea meets land. `near(x, z)` gives the metres to the waterline (+ over the sea), what the shore is
  made of there (1 sand, 2 rock, 3 cobble) and how wide the beach is. The sea, the sand, the ground below and what lies
  on it all read the same bed.
- `bluff.js` gives the cliffs their face back (the height data has a post every 31 m), `bluffmat.js` their rock, sand
  on the talus included. `bluffruns.js` and `ledges.js` are generated.
- `strew.js` lays loose things as things: boulders in heaps under a cliff that is steep enough to drop them, cobbles in
  banks, kelp along the last tide's reach, driftwood, dune grass; on soil clods, grit, twigs and leaves. It goes by the
  place alone, so it is the same each time, and it draws only what is near.
- The cliffs' light is told apart from their colour (`bluffmat.js`: `kSun`, how much sun gets to a point; `kSky`, how much
  sky). A bed that stands out throws its shade down the wall, long at noon and gone in the evening (`kLedges`); buttresses
  and gullies shade each other by where the sun stands (`kGully`); a crack sees neither. Low down, the sunlit beach throws
  warm light back up. Never darken the rock's colour for shade: it would be the same all day.
- A crack is a line: the scan much lower than what lies round it (`kCrack`), and upright joints, each in its own strip of wall with a
  foot and a head, stepping aside at the beds, some forked (`kJoint`), never finer than a pixel so they hold from the
  water. Lines drawn along a noise's contour turned sideways and read as scribble; dark low spots everywhere are noise.
- Nothing on the walls repeats: the beds swell, thin and dip along the coast (`strata.js` `bedLine` for the mesh, `FOLD`
  for the shader: one sum, change both), each patch of wall takes the scans from another place (`kPatch`, `kTriP`), and
  worn, nearly smooth stretches lie between the broken ones.
- `stonemat.js` is the loose stones close up: `breakUp` gives the scanned boulders finer triangles and broken faces,
  `stoneSkin` true depth in each stone's own frame, its grain by the metre. Cobbles come in five shapes.
  A stone sits by the lowest ground under it (`seat` in `strew.js`), or its downhill side hangs in the air.
- The beds' dark lines are one soft shade, never three on one another, and `kBand` (`bluffmat.js`) lets a stretch of ledges fade into plain wall and come back. Cracks and joints stay dark: they are apart from it.
- What grows on the cliffs is `cliffplants.js`: sagebrush, buckwheat, a berry bush, a dry one and hanging ice plant, on ledges, in gullies, on the gentler slopes and the rim; from 4.8 m up, never on a trail, hardly any on
  a wall or a fan of loose sand. They stand on the rock as it is drawn. The brush on top and behind is the game's own (`brushAt` in `bluff.js` says how thick). It stands on the land, not on the drawn rock: `O.brush` leaves out what would hang, and `O.rock` (hooked up in `index.html`, asked for) makes it look again when a piece of cliff has come. The big ones stand in clumps with their young round them and are laid out to 205 m, the small ones between them only within 85. What they cost (counted in Node at six spots, 4,200 to 8,800 plants each): 9 to 19 draws, 224,000 to 464,000 triangles and 33,000 to 274,000 more in the sharp shadow map. Each is made simpler by its distance over its own size (`sized` in `strew.js`), and only what the shadow map can hold is drawn into it. From about 8 m on (for a bush a metre across) each leaf shape carries a printed sprig of ten leaves (`sprig`), or a bush is a bunch of blades; and leaves are lit by where they sit on the bush, not by which side one sees, or half of them are black. Stones and plants are laid the nearest first; when a piece of cliff comes, only what lies on it is laid again, and the old stays until the new is ready (`forget(box)`). Heights come from the table of the rock as drawn (`L.drawn.at`, the lower of the two ways to cut its square), so nothing grows where no rock is drawn, nor on torn rock (`torn`): between the table's points it can lie a metre lower. At six spots 5,098 plants, the worst 0.22 m off the rock, at most 0.2 s of laying a spot. `coaststones.mjs` counts them.
- The wild grass at a cliff's foot is thinned to tufts that stand apart (`L.footBare` in `bluff.js`, asked through `O.bare`), normal again from about twice the foot's height. `bare` in `src/nature/landcover.js` clears turf, brush and tall grass but keeps the dry ground's share,
  and the grass shader grows dry grass from that alone, on the beaches' sand as well: one line there is asked for (requests.md coast (11), `coastpatch.mjs`). `coastview.page.js` does it for its own pictures and says how many squares it was.
- Near the edge of a drop no stone is put down (`brink` in `strew.js`): the drawn rock stands up to a metre further back
  there than the land it was made of, and a stone would hang in the air.
- Downtown's towers stand on their own streets, not on the height data: it has holes, up to 10 m deep, where a building was
  being dug when it was flown, and an entrance ends up under the ground or metres above it. `tools/world/towerground.json`
  is the ground round each tower as the game grades it, `towers.mjs` sets each on it and writes `PADS`: the land under a
  lobby is level with its sidewalk and fades out over 14 m (`pads` in `floors.js`). Never stop it at the wall: a street's
  bank carries what is missing at its edge over to the land beside it, and a step there came out 3 m high.
- A tower placed by hand is checked against the streets and the aerial photo first; three once stood in a street. After
  moving one: `towers.mjs`, `coastlevels.mjs --floors --write` for its tile, `towers.mjs` again, then `citystreet.mjs`.
- Downtown's bay ends at a wall, not at a beach: the height data lets the land run down into the water over 20 m. `quayline.js`
  has the wall's line, the paving's height, the piers and the floors, and everything that asks about the ground there asks it:
  the land is level to the wall, the bed is 9 m deep right in front of it. The drawn ground's points are 4 or 8 m apart, so
  a line from a point on land to one in the bay sticks out in front of the wall as a wedge of dirt. `quayPost` lowers only the
  points next to the wall, and only so far that this line is under water where it passes it; any more and there is a hole wider
  than the walk. `coastlevels.mjs X,Z --line x0,z0,x1,z1` prints such a section, or several (four numbers each).
- What the sea itself takes for its bed is `shore.js`'s field, 8 m a cell, and on a still shore that is a gentle slope. A dredged place has
  to say so there as well (`dug`, `quayBed`), or the water in front of a wall is drawn as shallows over sand.
- Outside Poway the map's parking lots are not drawn at all: a lot is bare earth until somebody lays it. `LOTS` (`quayline.js`) is the ground
  between the walk and Harbor Drive, `grounds` (`blocks.js`) lays stalls and beds on any outline.
- A street's stored heights (`grades.js`) know nothing of ground we level: on the quay they still ran down the old bank. `onForecourt`
  names the streets that lie on it, `cuts.js` drops their stored heights and they follow the land.
- Whoever asks for a height before a tile is in gets one made up from the middle of the map. `O.brush` (`hookup.js`) therefore grows nothing
  where `O.meshAt` has no answer yet: the brush is laid out 600 m round you, sooner than its ground, and hung over the beach as a sheet in the sky.
- The game's walks are drawn a little nearer than they are (`polygonOffset`). Whatever lies on one within a few centimetres is hidden by it, asphalt and
  paint as well: leave the walk out under such a thing (`strip` does that for `DRIVES`).
- A lobby is built once, on whatever ground is there at the time, and the first ground of a tile is a rough one. `lobbyground.js` holds the highest lasting
  ground under each lobby; `coastlevels.mjs X,Z --floors --keep` writes it, one tile at a time. Do it again after land or streets change.
- `coastview.page.js` draws a street's curb and walk only if enough houses stand along it, so it has to know those outside the picture as well.
- `cut` (`floors.js`) never hands back a street with as many points as it had: `outer.js` counts them to see whether it was cut.
- `loose.js` is the dry sand's own lumps. Feet and wheels press them. Whatever lies on the sand asks `bumps` for them.
- `far.js` is the sea from the near water out to 150 km, with Catalina on it (`data/towns/coast/far.json`, made by
  `tools/world/farsea.mjs` from elevation tiles). The island is drawn one and a half times its height and the earth is
  flat here, so all of it shows. `fence.js` is the wall nobody sees, 100 feet out from the open shore; planes, piers and
  the bays pass.
- `soil.js` is the banks' bare soil, `mats.js` ice plant as a skin over it, `floors.js` and `laid.js` the floors the
  places lay for themselves.
- `cuts.js`: a street the coast cuts short keeps its own stored heights. They go by a street's place in its tile, so
  leaving one out would hand every later street its neighbour's.

## Walks and curbs (every town's)

- `roundwalk.js` draws walks, corners and ramps with a rolled edge and true curves, `curbends.js` closes one curb onto the
  next, `slabs.js` keeps joints clean and dark and cracks some slabs, `walkway.js` does paint, wear and, near the shore
  only, sand; `curbs.js` says which colour a curb has.
- `slabs.js` holds the same sums twice, in GLSL and in numbers for the pictures. Change both.
- These change the shared walk material by finding text in it. If that text moves on, the change is skipped without an
  error, so run `node tools/world/glslcheck.mjs` after every merge: it fails when a place is not found.
- uv.x is metres back from the curb's foot (0 to 0.205 the curb's top, 4 and more a drive), below 0 the gutter, the
  curb's face and the painted parts; uv.y is metres along. A slab is 1.524 m.

## Places

Piers: Oceanside, Scripps, Ocean Beach, Crystal, Imperial Beach (`piers.js`, `piers2.js`). La Jolla Cove (`lajolla.js`),
the rose hotel (`resort.js`), the loading screen's drive (`drive.js`), the boardwalk with its wall and fire rings
(`boardwalk.js`), the wooden coaster (`mission.js`), Coronado's hotel (`coronet.js`). The streets between: `streets.js`,
`blocks.js`, `yards.js`. Real businesses have invented names here.

Downtown's bayfront is `quay.js`: the wall, the paving and the four piers are one place seen across the bay (`quay`), the
lamps, rails, benches, boards and booths one place per 92 m (`quay-1` ...), the landing and the boats another (`quay-boats`),
the car park along Harbor Drive six (`quay-lot-1` ...), and beds where it is too narrow to park (`quay-garden`).
The museum's ships were houses on the map (`quaySkip` leaves them out); their stages are `harbor.js`'s.
Of the ships `ships.js` has the iron bark so far: her hull from three functions (`stem`, `stern`, `half`: half her width at a height), masts and
yards from a table. You go aboard over the gangway. The floats the ships are boarded
from are `STAGES` in `quay.js`.
The steam ferry is `ferry.js`: a double-ender 85 m long, `ship-ferry` the ship seen across the bay, `ship-ferry-2` rails, boats, benches and lines. You go
aboard over the gangway onto the open deck at her shore end; her cabins are shut.
The restaurants on the timber pier are `portside.js` (`harborside` the shell, `harborside-2` terraces, stair, kiosk, doors and signs, `harborside-3` the
rooms): the roof is one curve (`arc`, `under`), the dome an icosahedron split four ways and cut off at the floor (`geodesic`). You can walk through the
dining room, up the stair, over the deck and into the dome. Its names are made up; the map's own house there is left out by `quaySkip`.
Either side of the ferry lie `museum.js`'s two ships: `ship-ray`, a black submarine 46 m long, bow to the walk, and `ship-alder`, a steam yacht 40 m long, stern to the walk
(`-2` of each: rails, gangway, lines, signal flags, lamps, the board on the walk). Both decks can be walked, neither has rooms inside. Names and histories are made up. A hull is one
function, half its width at (z, y); `skin` lays plates over it and `onSkin` puts ports, slots and letters on it. The map's other three berths (x -13109 to -12986, z 26410 to 26421) are still open water.
The two flat roofs of 21 by 24 m on the squares at the foot of Broadway are `pavilion.js`: folded white steel on leaning legs, a visitors' desk under the north one, a glass cafe under the
south one. The map's houses there are left out by `quaySkip`. Their rooms have floors of their own, so `ROOMS`
(`quayline.js`) keeps the walk out from under them: the walk is drawn a little nearer than it is and hides what lies a few centimetres over it.
The two big piers are `cruise.js`, after a free aerial photo: `cruise-liner` a ship of 290 m along B Street Pier (seen from 2.6 km; `wide` is half her width, the
functions `floorY`, `aftOf`, `foreOf` say how high each deck is and how far it goes), `cruise-terminal` the white shed with a ticket hall you can walk into, `cruise-apron` trailers,
containers, masts and lanes between the two, `cruise-pierhall` the blue hall with the saw roof on Broadway Pier. You can't go aboard; the pier hall is shut. All names are made up.
The carrier's own pier is `navypier.js`: her visitors' car park, `navy-lot` paint, booth and masts, `navy-cars-1` ... the cars. Those, and `quay-cars-1` ... behind the walk (`stood` in `quay.js`),
are the light cars of `../ring/stalled.js` through `standCars`. They are plain up close, so both leave some stalls empty (`freeStalls`) and `coast.js` hands them out as `stalls` for the game's own cars.

Two things that go wrong without a word, both met here: a sign sheet that is full leaves out the signs that come after (the console says `sheet full`: give it a bigger sheet or fewer pixels a
metre), and a sheet with a doubled corner, a triangle, had no direction to face when the doubled one came first (`pens` in `finish.js` now turns it round).

Harbor Drive meets all this at a height of its own: `STREET` (`quayline.js`) lists where the back edge of its walk lies and how high, read off the built
road with `coastlevels.mjs --line`, `EASE` is where our level ground ends, and between the two `quay.js` lays a slope (`seam`), beds along the car park,
or a low wall where there is no room. The map's streets out to the piers end at `EASE`; `DRIVES` go on from there as asphalt between flush bands.
After Harbor Drive changes, measure `STREET` again.

### South of the carrier

`southline.js` holds the numbers of this shore, from the carrier's stern to the convention centre: the edge as one line (`at(s, d)`: metres along
it, metres inland; `edge(x, z)` the other way round), the marks where one stretch ends (`MARK`), what the walk is laid with (`WALKS`), and what is
levelled (`MOLE`, `VILLAGE`, `EASTSIDE`). What asks for a height gets it from there: the ground under it, the bed in front, streets that run on the
mole (`onMoleWay`: the level stored for them lay half a metre too low), and which mapped houses are left out because one of ours stands there.

| file | what it builds |
| --- | --- |
| `rockshore.js` | the bank of loose rock (scanned stones near, one mesh far), kerbs, walk, rail, lamps |
| `village.js` | 27 shops and the mole's three houses, cut from their mapped outlines (`COTS`), one of five ways of building each; signs, awnings, tubs, lanes |
| `carousel.js` | a pavilion and 34 carved horses that turn; the horses are made by `tools/world/coasthorse.mjs` |
| `tunaharbor.js` | the fishing mole: docks, pier, 16 work boats, nets, traps, market, car park, the restaurant's court and deck, the park |
| `housemat.js` | field stone with depth |

A boat is one function of its length, its sort (troller, seiner, crabber) and its colours; `FLEET` says where each lies. The hull is a skin over
stations (`skin` in `museum.js`), so whatever is fixed to it asks `onSkin` for its place. The big restaurant stands half over the bank, as the map
has it, on piles; the bay walk stops on either side and goes round by the court. Nets are one draped skin whose meshes the finish shader draws (`net`).
Every name on a boat, a sign and the memorial is made up.

## Trails and bones

Three ways down the bluffs, each from OpenStreetMap's line (© OpenStreetMap contributors, ODbL), baked into
`trailline.js` by `tools/world/trails.mjs`:

- the Beach Trail at Torrey Pines: timber and steel steps, down to Flat Rock and its pools (`flatrock.js`);
- the Gliderport trail to Black's Beach: a worn path, steps of driftwood where it is steep;
- the Ho Chi Minh Trail: a slot in the sandstone with steps cut in it, a gully with a plank over it, a rope at the last
  drop.

What hikers write of them gave the order of things on the way down. The look of the steps and rails, the colours and the
slot's exact size are our guess: no photograph confirmed them.

- `trails.js` cuts the way into the land (`shape`), says how high a foot stands (`at`) and which mapped paths it replaces
  (`on`).
- `trailmesh.js` draws a strip of rock 12 m to each side, fine enough for the steps. The big cliff mesh goes under it and
  comes up to meet it at its edge (`low` in `bluff.js`). A change to one needs the other.
- `trailstones.js` lays what has come off the banks.

`bones.js` is the skeleton on the empty beach north of the Gliderport: eleven metres of an animal that never lived. A
bone is stiff and lies at the height of the sand under its middle.

- Mapped footpaths: the game grades each one level across with a bank of its own. `src/world/towns/coast/footline.js` lists the stretches the coast leaves out (`floors.js` `cut`): paths mapped straight down a cliff, and paths that moved the ground under one of our trails. `tools/world/footcuts.mjs` finds them (`--part 1/4` … `--join`); what it cannot see (it grades the paths itself, the game has stored heights for some) is listed by hand as `SEEN` in `footcuts.js`; so far only the bluffs from Torrey Pines to La Jolla Farms are done.
- `tools/world/coastground.js` now grades as `src/world/outer.js` does (`bank: true`). Before, the coast's pictures showed banks 8 to 15 m high beside paths that the game never had.
- Flat Rock stands as high as in the photograph (a man's height over the wet sand), its walls in beds; the corner toward the beach is broken down and is the way up.

## Checks

| what | how |
| --- | --- |
| every shader compiles, every change found its place | `tools/world/glslcheck.mjs` (needs glslangValidator) |
| solids and floors at the right height over the sea | `tools/world/coastsea.mjs` |
| a tile with the coast in it: ground through streets, and the coast's meshes lying over one | `tools/world/coastlevels.mjs x,z --over` (`--most N`: how many to list) |
| every lobby of a downtown tile: a way in, no earth through its floor | `tools/world/coastlevels.mjs x,z --floors` (half a minute) |
| the sand's sheet against the rock under it: ledges, rock showing through | `tools/world/coastrim.mjs "x,z"` |
| stones that hang in the air, a trail's path under the cliff mesh | `tools/world/coaststones.mjs` (all three trails, fifteen seconds) |
| faces turned inside out, faces that flicker | `tools/world/coastfaces.mjs`, `tools/world/coastclash.mjs` |
| roads after a change to curbs or corners | `tools/world/roadcheck.mjs` |
| a picture without a browser | `tools/world/coastshot.mjs` |

`coastgl.mjs --at x,z --places a,b name:dx,+h,dz,tdx,+th,tdz,hour,fov` is the game's own shaders without a browser, half a minute and 3 GB. It
lays its ground finer than the game does: whether a post of the drawn ground sticks out of a wall
is for `coastlevels.mjs --line`.

`coastshot.mjs` draws with the game's own geometry but stands in for some shaders, so the border of wet and dry sand,
the foam and the walks' finish have to be judged in the browser.

## Not begun

The Gliderport's field, Torrey pines as trees, Mission Bay's lawns, Coronado's ferry landing, Del Mar, the railway, Encinitas, Carlsbad
and Rancho Santa Fe's village.
