# Poway's public places: what you can walk into

The map used is OpenStreetMap (© its contributors, ODbL; already credited in `poway-data.js`). The City's own map viewer states no open licence, so nothing of it is in the repo.
Matched against it on 29 December 2026: 884 named places in and round Poway, laid over the game's list by name and spot (the two agree to half a metre east-west, ten metres north-south).

## Public buildings

"Shell": a modelled building whose doors don't open. "Real rooms": laid out after that very building.

| Place | In the game | Before | Now |
|---|---|---|---|
| Poway library (Civic Center) | `towns/old-poway` | shell, no door on the court | **real rooms, real front** (29 December 2026) |
| Poway High School | `src/campus` | real rooms | the same |
| Center for the Performing Arts | `src/campus` | real rooms: lobby, house, stage, scene shop | the same |
| City hall: the council's chamber, the offices' hall and counters | `towns/old-poway` | shell | **real rooms, real fronts, the court between** (29 December 2026) |
| Community center of 2022 | `towns/old-poway` | shell | **real rooms: lobby, ballroom, mirror room, after the aerial and the builders' own pictures; the offices, some doors and what stands in the ballroom guessed** (29 December 2026) |
| Sheriff's station | `towns/old-poway` | shell, a porch with glass doors | **front, porch and planted court; lobby, report room, interview room, their layout guessed** (29 December 2026) |
| Fire station 1 | `towns/old-poway` | shell, and a wrong one: its bays faced north, and it had a tower | **turned round after the aerial, its apron, court and yard; the engines' hall with its own roll-up door, the lobby; the watch room behind the counter is seen, not entered; what stands where is guessed** (29 December 2026) |
| The ten-screen cinema on Community Road | `towns/old-poway` | shell | **ten auditoriums with their real number of seats; lobby, snack bar and which door leads where guessed** (29 December 2026) |
| Post office on Midland Road | `towns/old-poway` | shell, and a wrong one: a supermarket's tall front | **front, porch with its boxes, roof, belfry and court after photographs and the aerial; the customers' room, its place and windows true, what stands in it guessed** (29 December 2026) |
| The museum in Old Poway Park | `towns/old-poway` | an ordinary shop's room | **the long room after a photograph: its roof, the old store and post office, the oak bench, the desks; the schoolroom, the gallery and what lies in the cases guessed** (29 December 2026) |
| Dance hall in a court of shops on Poway Road | `towns/old-poway` | an ordinary shop's room | **a room made for it, all of it guessed; only the outline is real** (29 December 2026) |
| The small theater on Poway Road | `towns/old-poway` | an ordinary hall behind a shop front | **lobby with its bar, a house of 96 seats, stage with a set on it, crossover, dressing room, dock: the look after published photographs, sizes and layout guessed** (29 December 2026) |

## Businesses

On the map (in the game under the same name): restaurants 103 (72), fast food 89 (69), hairdressers and beauty 66 (55), cafes 33 (26), banks 28 (20), gas stations 23 (19), convenience 19 (13), supermarkets 17 (12).
Missing from the game's list altogether: dentists 39, gyms 26, clinics 10, hotels 8, dance studios 6.
Shops the map makes have a walk-in room fitted out for their trade (`src/world/interiors.js`), not for that particular shop. Gas stations have a store of their own kind (below); offices are still to be checked.

## The library: what it was measured from

| What | From |
|---|---|
| Outline, roofs, the round corner, four dormers, court | USGS/USDA aerial photograph (public domain), 6 cm to a pixel as served; OpenStreetMap's outline |
| Rooms, heights, windows, furniture, colours, lettering, the court's steel canopy | the renovation's published photographs (Davy Architecture), looked at and measured from, none of them kept here |

No floor plan of it is public that I could find. Which room lies where comes from what the photographs show through one another and from the roofs above; sizes of furniture are standard library sizes.
Guessed: the computer room's second door, the doors to offices and study rooms and what is behind them, the length of the stacks, the back of the children's room.
What is different on purpose: all posters, book covers and notices are the game's own.

**Its garden on Poway Road** (`src/world/towns/old-poway/librarygarden.js`): the widened walk, the square pavilion and the small shelter beside it, the red walk to the court, the loops of gravel, the swale and the slanting walk over the
corner lot are measured off the same aerial; OpenStreetMap has the two roofs as one outline (the game had put a made-up building on it). An aerial shows only roofs and crowns, so what holds the roofs up, the benches, lamps, signs and
which plant stands where are designed: the library's own plaster, stone and timber, and the native scrub the game grows on its hills. No page about the garden was found.

## City hall: what it was measured from

| What | From |
|---|---|
| Outlines, roofs, wells of machines, arcades, court, beds, terrace | USGS/USDA aerial photograph (public domain); OpenStreetMap's outlines were the older buildings', so these stand where the photograph has them |
| Fronts, court, pergola, planters, the chamber from inside | four photographs the civil engineer shows of the finished work (ma-engr.com), looked at and measured from, none kept here |
| Sizes | the notice of the ground-breaking (Tradeline, December 2002): offices 50,400 sq ft on two floors, council 5,800 sq ft on one, the City Clerk on the first floor |

The council's chamber follows its photograph: five bays, low aisles, cloth panels under a row of small panes, timber hips tied with rods, bowls of light, a horseshoe of oak battens under dark stone, screens let into it.
**Guessed**, because no plan or photograph of them is public: the council's lobby and side room, and everything inside the offices (a hall under the middle roof the aerial shows, development services on one side of it, customer services on the other, as such buildings are laid out). Upstairs is staff's and can't be reached.
What is different on purpose: the real fronts carry people's names, ours say CITY OFFICES and CITY COUNCIL CHAMBERS; the figure in the court is our own (someone letting a dove go), as are the seal, the notices and the pictures.
`cityplan.js` holds the measures both the shells and the rooms are built from. `publicroom.js` is what the public buildings' rooms share: walls with arches, timber hips, tiled ceilings, slate, hinged doors.

## The sheriff's station: what it was measured from

| What | From |
|---|---|
| Outline, roofs, porch between two wings, planted court, carport, walled yard | USGS/USDA aerial photograph (public domain) |
| That interview rooms open off a main one, that there is a holding area | the county's yearly inspection reports, 2015 to 2023 (sdcourt.ca.gov) |

**Guessed**, because no plan or photograph of it is public: everything inside. A public lobby, a counter behind glass with records at work beyond it, a room for reports and one for interviews, as published guides for such stations have them. The rest is staff's and can't be reached.
The story uses its front and the yard behind it (`src/story/places.js`: `sheriff`, `impound`): both stay open.
What can be done there: give the room a `trade` in its list (`publicroom.js` hands it on with the rest `errands.js` asks for) and mark the counter with `K.spot('civic', x, z)` on the public's side. A `K.till` has its far side, where the clerk stands (`staff.js`), at its own +z: `ringinside.mjs` says so when somebody would stand among the public, or can't get to a spot.
A near window of the shell (`P.win`) builds a little box of a room behind its pane, which doesn't fold away when the real room opens: give it `nook: 0`.

## Fire station 1: what it was measured from

`firestation.js` (outside), `firebay.js` (the engines' hall), `firelobby.js` (lobby and watch room), `firetruck.js` (the engines), all in `src/world/towns/old-poway`.

- **The plan** is off the USGS aerial (public domain), on a 10 m grid: four bays, 18 m by 24.6 m, with doors on both sides, east onto Community Road and west to the yard; low rooms north of them; two storeys to the south-west; a rounded room on the south-east corner by the public's door; a planted court by the crossing.
- **From the city's papers**: here since 1980; part of it has two floors (a stair was replaced); an engine, a medic ambulance, a wildland engine and a reserve engine live here.
- **How a hall like this is fitted out** is from the published guide for fire stations, UFC 4-730-10 (2006): bays 4.4 m apart, doors 4.27 m high, painted block, a drain under each engine, hoses that carry off the exhaust, cord reels, a lamp by each door, open wire lockers 61 cm square; a watch desk that sees both the public's door and the apron.
- **Guessed**: every colour, the signs, the canopy, where each thing stands inside, the crew's names (nobody's). No photograph of the front was found, and no plan of this building is public.
- **The road lies about 80 cm below the bays' floor**: the apron is one plane falling 4.5 %, so there is no step at any door; the lobby's floor lies 20 cm lower than the hall's.
- **A roll-up door** in the room kit: `door.roll` = its number of panels (`roomKit` in `publicroom.js`). It opens for somebody on foot within 6 m, not for a car.

## Post office: what it was measured from

`postoffice.js` (outside, porch, court), `postroom.js` (the customers' room), both in `src/world/towns/old-poway`.

- **The outline and the roof** (a skirt of metal round a flat roof with 6 by 4 skylights), the belfry's place, the court with its two planters and the slanted parking are off the USGS aerial (public domain).
- **The front** is measured from three public photographs of 2010 and 2012 on waymarking.com, looked at and not copied: eleven gaps of 2.44 m between twelve piers of slump block, which gates stood open, a rafter every 1.22 m, the lettering's style. That page also says where things are: the customers' room is small and in the north-east corner, the rest of the front is a porch behind a fence, with the boxes in it.
- **Counter and writing desks** follow the federal rules for public counters (Access Board, ABA 904 and 902.3): a stretch no higher than 91 cm, writing tops between 71 and 86 cm.
- **Guessed**: how deep the porch is (4 m), which boxes hang where, everything that stands in the customers' room, the west side. The plaque by the name and the weathervane are ours.

## The museum: what it was measured from

- **One photograph** of the long room, looking west along its ridge, on the museum's own page
  (https://collie-indigo-tak8.squarespace.com/museum; looked at, not kept here): knotty pine boards, rafters with a boarded ceiling on them, the post at the ridge, black duct, white pipes,
  tracks of lamps, white fans; at the end a copy of the old store and post office in grey boards with red-brown frames under a row of clay tiles, its long counter before it; right, desks topped
  with glass, a stand of cards, a clock, the alarm's red box, boxes on the wall, an ox yoke; and the bench made of one oak trunk.
- **What else it has** (a schoolroom, a wall that tells the valley's story, a mural in six periods, a shop) is in a listing: https://www.sandiegoreader.com/places/heritage-museum/. No plan and no sizes
  are public. The outline is the game's building; where these stand, and the wing being theirs, is guessed.
- The mural's six pictures, the boards' words, the signs and everything in the cases are made for the game. The society's name and sign are not copied.
- `src/world/towns/old-poway/museumroom.js`. The building's middle door and windows give way to the room (its `boxes`), the wall between the long room and the wing is open in `green.js`.

## The small theater: what it was measured from

- **Its walls** are the shop's own: the third unit of the oak center, 17.45 m wide, the whole depth of the building behind it (about 24 m, off the map's outline), 5.2 m to the roof.
- **The look** is from photographs the theater has published on its own pages (https://www.powpac.org/, https://www.powpac.org/plan-your-visit/) and in the local paper
  (https://patch.com/california/poway/best-entertainment-venue-in-poway-powpac); looked at, not kept here: a black open roof with joists and a grid of pipes, lamps with leaves on them, a low dark stage, a room of
  painted flats with a chair rail, doors, a yellow arch and a window, red seats, stepped black partitions, a big mirror in a black frame, a cream lobby with a jar on the counter.
- **From its visitors' page**: snacks, coffee and wine in the lobby at the interval; here since 1996.
- **Guessed**: how many seats (96, six rows of sixteen, 53 cm apart, rows 95 cm apart and 18 cm up), the stage's size and height (36 cm), where every room lies, everything on the set. The building's elevator isn't there. Its name, its plays and posters are ours.
- `src/world/towns/old-poway/playhouse.js`, opened by `walkin.js` as any shop on the road. A fit there may leave `K.floors` ([[x0, x1, z0, z1, height]]: risers, a stage), a shop's entry may say how `high` its room is, and a look may be `bare` (nothing put about in it) with its own `cells` of light.
- Check: `node --no-warnings tools/world/towns/ringinside.mjs '^live-oak$' --town old-poway --shop playhouse`; draw: `ringgl.mjs live-oak ... a@THE_LANTERN_PLAYHOUSE:...`.

## Gas stations' stores: what they were measured from

- **One plan**: a station's store in San Diego, 55 by 30 ft, drawn for the city's hearing HO-24-004 (2024), attachment 10
  (https://www.sandiego.gov/sites/default/files/2024-02/HO-24-004%20604%20Dennery%20Road.pdf). From it: the cashier's station 9 ft 5 deep along a side wall with its back bar, candy under the counter and
  tickets by the glass; a coffee island with ice cream at its end, 4 ft away; shelves with a rack at each end; nine cooler doors along the back, then hot food, rollers, donuts and fountain on one counter;
  sandwiches, freezer, cash machine and drinks on the far wall; racks under the windows; aisles of 3 ft 6 to 4 ft 2.
- **No plan or photograph of a station's store in Poway was found.** Every station in the game has this one kind, stretched to its own walls (9 to 18 m wide): more rows and lengths of shelves in a bigger one, no island in a small one.
- **Guessed**: colours (three sets), heights, what is on the shelves. The goods and signs are ours.
- **Shops behind a covered walk** (`strips.js`, `walkin.js` `roofed`): the map's own outline of a building reaches to the edge of its roof and stood there as a wall nobody saw. It opens along the walk when you come near; the town's own walls and posts stay.
- `src/world/roomfuel.js` (trade `station`), used by `anydoor.js` for every station on the map and by eight stores along Poway Road.

## The camera in narrow places

In the library the camera is closer than 0.6 m behind you for 19.6 % of a walk through every corner of it: 80 % in the holds nook, 43 % just inside the doors, 39 % between the stacks, 4 to 8 % in the wing and the children's room. The aisles are 1.2 m wide, as they are there; moving the checkout stands changed nothing. In city hall it is 9 %.
Making it better is the camera's own work (`src/camera.js`: over the shoulder, or a wider view, when there is a wall behind you), not a room's.

## Building over the map's own outline

The map keeps its own outline of a building as an invisible wall unless the town says it is gone: in `old-poway/rules.js`, `MINE`, a place marked `1` stays solid. Where our building stands on the same outline the doors cut through both. Where it doesn't (city hall: the map has the buildings of before 2002) leave the `1` off, or the old wall stands across the new doors. `ringinside.mjs` walks with the map's walls in place and says "no way into".

## Every other building: worked out, and how to hand over one made by hand

Tens of thousands of buildings can't be made by hand, so `src/world/anydoor.js` works out a door and a room for each from what it is: its kind and shape (`data/bclass.json`, `bldgen.js`), and what the map has there (`stands.js`: trades and spots, no names). It is worked out as the building is drawn, and the room is built as you walk up and dropped when you leave (`interiors.js`; flats go through `src/world/homes`), so a building far away costs nothing.

- **Which places are done**: `docs/places.md`, made by `node tools/world/places.mjs --write`.
- **What a room looks like**: by trade, `PLACE_LOOKS` and `PLACE_FIT` in `roomplaces.js` (church, classroom, works, clinic, lobby, counter, hall, shed, barn, greenhouse, garage), `LOOKS` and `FIT` in `roomtrades.js` (shops, food, offices, banks).
- **What you can do in it**: `src/world/errands.js`: `TILL` by trade, for whoever stands behind a till, and `SPOT` by what the room calls a spot. A fit-out says where with `K.spot('heal', x, z)`; a new sort of errand is one line in `SPOT`.
- **Out of doors** (`src/world/outspots.js`): the pumps under a station's canopy, the cash machine at a bank's front and the soda machines by the shops work the same way. A shop front's are in its bay's `spots`; a town puts its own with `C.spot('pump', x, y, z)`.
- **Who stands behind the till**: `src/world/staff.js` puts somebody at a room's first `K.till` (without one: by the bench, the front of the class, or in the middle of an office or a restaurant), on the nearest clear floor behind it, for as long as the room is open and the place is. Leave them 0.6 m between the till and what's behind it (solid things count: `K.solid`). They greet you, mind a drawn gun, put their hands up when the till is robbed, call the Sheriff if it goes on, and won't serve you for a while after.

A building made by hand takes the place of the worked-out one. Three ways, from the least work to the most:

1. **Its own room behind the game's door.** In your town's module, once, before buildings are drawn:

   ```js
   import { handMade } from '../../anydoor.js';
   handMade({ x: -1234, z: 567, trade: 'clinic', name: 'Garden Road Clinic', W: 14, D: 18, H: 3.2, door: 'glass', at: [-1240.5, 561], look: MY_LOOK, fit: myFit });
   ```

   `x, z` is any point inside the building's outline. The rest may be left out: `trade` decides what can be done there, `W, D, H` are the most the room may measure (it is cut to what fits behind the wall), `door` one of `DOORS` in `anydoor.js`, `at` where on the wall the door goes, `look` and `fit` as those in `roomplaces.js` (`function* fit(K)`).
2. **Its own building.** Add `own: true`: no door and no room are made for it, and your module draws the lot, as `src/world/towns/old-poway` does the library.
3. **Only what's done there.** Rooms of your own can have errands too: give `createErrands`' `rooms` list a module with `roomAt(x, z)` whose room has `tills`, `spots` and `P`, as `interiors.js` has.

Then add a line to `tools/world/placesdone.mjs` and run `node tools/world/places.mjs --write`.

To see and check one, each under a minute, one at a time:

- `node tools/world/places.mjs --at x,z`: the building there, its door and its room. `--doors church`: every door of a kind.
- `node tools/world/places.mjs --walk church,flat 3`: walks into three of each, through the door, to every counter and spot, and out again.
- A flat's front door may be locked, by the same rule as a house's (`src/world/homes/locks.js`: who is up, the hour, the day). Hold E to pick it; from inside it always opens. `LOCKS=1 node tools/world/places.mjs --walk flat 8` tries that; a script that walks in by itself opens it first with `HOMES.locks.pick(R, 'front')`, as `tools/world/doorwalk.js` does.
- `uOn` in `src/world/roommat.js` says which lamps' own faces are lit (x: on the ceiling and behind drawn curtains, y: standing about). It is 1, 1 unless somebody sets it; only homes do.
- `node --no-warnings tools/world/roomgl.mjs --out DIR clinic:14x18`: a picture of such a room.
- `node tools/world/errandcheck.mjs`: every errand tried once.

## Checking a building

- `node --no-warnings tools/world/towns/ringinside.mjs '^library$' --town old-poway` walks it (about ten seconds): every spot of floor you can get to, walls that let you through, things you see but walk into, things that stop you unseen, the camera behind you. `MAP=plan.png` in front draws it from above. On the room's entry, `soft: [[u, v, r]]` names what you brush past (leaves, steps) and `outs: [[u, v, r]]` its other doors that open; the walk then also asks that you can get to each of them.
- `node --no-warnings tools/world/towns/ringgl.mjs library --town old-poway --near 1 --walk --out DIR a:34,1.7,-1,17,2,-4,10.5,70 b@POWAY_LIBRARY:21.6,1.65,2.8,21.6,2.9,30,10.5,75` draws it, `b` in the room's own metres.

Curtains, tied back, drawn or stirred, are one mesh to a room, folded in the shader from how much cloth there is and how far it is drawn (`src/world/homes/curtains.js`); `node tools/world/homegl.mjs twin x,z --out DIR a:0:1:sun b:1:0.5:near` draws a house's windows in the game's shaders (20 s, 1.7 GB) and says how far they swing.
