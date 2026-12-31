# San Diego International Airport

The whole airport as it stood at the end of December 2026, measured from public sources and built in the game. Code in
`src/world/towns/airport.js` and `src/world/towns/airport/`, data in `data/towns/airport/`, tools in `tools/world/airport/`.
Every place, shop and airline name on it is invented; the real ones carry marks we don't use.

**How to read the numbers.** Game metres: x east, z south, heights over the sea (the game's sea lies at y = -111.52; relief is drawn 1.12 times
its height, the airport's own levels are used as they are). **M** = measured from a map or a published figure, **P** = read off photographs, **G** = guessed.

## The field

| What | Value | |
|---|---|---|
| Runway 9/27 | 2,865 x 61 m (9,401 x 200 ft), asphalt and concrete, grooved | M |
| Its ends | runway 9 at -15818.4, 24636.7; runway 27 at -13073.8, 25424.0 | M |
| Heights there | thresholds 4.2 m and 5.0 m (13.9 and 16.4 ft), field 5.1 m | M |
| Displaced thresholds | runway 9: 305 m (1,000 ft); runway 27: 552 m (1,810 ft) | M |
| Declared, runway 27 | take-off 2,865 m, landing 2,314 m | M |
| Declared, runway 9 | take-off run 2,524 m, landing 2,219 m | M |
| Markings | precision marks both ends, arrows and chevrons before the thresholds | M, P |
| Lights | edge (white, amber at the end), middle line, touchdown zones, green thresholds, red ends, blue taxiway edges | M |
| Slope lights | runway 9 left 3.30°, runway 27 right 3.50°, four boxes each, white from above and red from below | M |
| Arrestor bed | 96 x 66 m (315 x 218 ft) of crushable blocks, west end | M |
| Taxiways | A, A3-A7, AA7, B, B1, B2, B4-B10, C, C1-C6, D, F, H, J, P, X: 135 lines, 25 holding lines | M |
| Shoulders | green paint 9-10 m wide with yellow bars, round dark sealed or bare ground | P |
| Paving | light concrete on aprons and the west and north taxiways, asphalt on the runway and taxiway B | P |

The field is one plane: `5.1 - 0.00025 (x + 14600) + 0.0005 (z - 25100)`, within 0.5 m of the survey nearly everywhere (`field.js`). Its rim runs down to the land outside.

**Left out:** the approach lights of both runways stand outside the fence, on the neighbours' land and in the boat channel. The edge lights of taxiway C are out of
service in the official notes; ours are lit.

## The terminals

| | Terminal 1 | Terminal 2 |
|---|---|---|
| Footprint | 38,825 m² (M) | West 40,805 m², East 15,365 m² (M) |
| Ground floor | 5.3 m (M ± 0.3) | 5.6 m (M ± 0.3) |
| Departures floor | 11.5 m (G, from the deck outside) | 11.8 m (G, the same) |
| Roof | hall 24 m, concourse 19 m (M: 90 ft at its highest; the rest P) | West 18.5 m, East 18.3 m (M: 12 m tall; P) |
| Gates | 101-122 (M); 122 is closed | East 20-32, West 33-51 (M) |
| Check-in | 50 counters, 35 kiosks (real: 66 and 69, M) | 39 counters, 48 kiosks (G) |
| Security | 16 lanes (real: 13 planned, M; the map draws 17) | 14 lanes in two halls (M, map) |
| Bag belts | 7 (M) | 6 (M, map) |
| Shops and food | 10 shops, 11 kitchens, food hall, terrace (count P, places G) | 22 shops, 15 kitchens, a lounge (M, map) |
| Stairs, escalators, elevators | 3, 6, 2 (M, map) | 5, 9, 5 (M, map) |

**Open today.** Terminal 1's new building opened on 23 September 2025; 21 of its gates are in use, and nine more are planned for 2028. That second part (`phase1b`) is
a building site here too, behind its shut fence, with a crane. The old Terminal 1 is gone. Terminal 2 West dates from 2013, its customs hall from 2018: gates 46-51 take
arrivals from abroad, whose corridor to customs is there behind doors that stay shut. The commuter terminal is gone.

**Inside.** Terminal 2's rooms follow the map room by room. Of Terminal 1 the map has the outline, counters, checkpoint, gates, doors, stairs and two washrooms; the
concourse's shops, kitchens, washrooms, food hall and terrace are our layout, from photographs of the real ones and their published number.

### Every gate

Door: where you leave the building, on the departures floor. Nose: where the aircraft's nose comes to rest. Heading: where it points, from north. Terminal 2's noses and
headings come from the painted lead-in lines (M); Terminal 1's from the ends of its jet bridges (G, within about 3 m). Gate 51's line is mapped the wrong way round and was turned.
"No" aircraft: a neighbour's wing would be in the way, so that stand is empty.

| Gate | Where | Door x, z | Nose x, z | Heading | Aircraft |
|---|---|---|---|---|---|
| 20 | Terminal 2 East | -15356, 25209 | -15373, 25188 | 188° | no |
| 21 | Terminal 2 East | -15419, 25217 | -15420, 25192 | 194° | yes |
| 22 | Terminal 2 East | -15495, 25180 | -15492, 25151 | 247° | yes |
| 23 | Terminal 2 East | -15522, 25147 | -15544, 25155 | 110° | yes |
| 24 | Terminal 2 East | -15505, 25106 | -15488, 25088 | 275° | yes |
| 25 | Terminal 2 East | -15527, 25093 | -15549, 25104 | 97° | yes |
| 26 | Terminal 2 East | -15509, 25073 | -15477, 25043 | 263° | yes |
| 27 | Terminal 2 East | -15551, 25034 | -15573, 25051 | 85° | yes |
| 28 | Terminal 2 East | -15492, 25005 | -15482, 24996 | 255° | yes |
| 29 | Terminal 2 East | -15570, 25013 | -15597, 25021 | 142° | yes |
| 30 | Terminal 2 East | -15495, 24998 | -15489, 24973 | 211° | yes |
| 31 | Terminal 2 East | -15556, 25010 | -15579, 24979 | 169° | yes |
| 32 | Terminal 2 East | -15504, 25003 | -15516, 24990 | 166° | yes |
| 33 | Terminal 2 West | -15607, 25205 | -15634, 25195 | 190° | yes |
| 34 | Terminal 2 West | -15656, 25204 | -15680, 25186 | 199° | yes |
| 35 | Terminal 2 West | -15731, 25186 | -15735, 25164 | 220° | yes |
| 36 | Terminal 2 West | -15768, 25124 | -15759, 25101 | 260° | yes |
| 37 | Terminal 2 West | -15768, 25072 | -15749, 25049 | 266° | yes |
| 38 | Terminal 2 West | -15768, 25032 | -15753, 25008 | 263° | yes |
| 39 | Terminal 2 West | -15756, 24984 | -15748, 24966 | 262° | yes |
| 40 | Terminal 2 West | -15761, 24958 | -15745, 24932 | 232° | yes |
| 41 | Terminal 2 West | -15765, 24952 | -15768, 24931 | 196° | yes |
| 42 | Terminal 2 West | -15782, 24945 | -15800, 24920 | 179° | yes |
| 43 | Terminal 2 West | -15797, 24948 | -15824, 24929 | 140° | yes |
| 44 | Terminal 2 West | -15808, 24958 | -15840, 24962 | 123° | yes |
| 45 | Terminal 2 West | -15813, 24971 | -15829, 24992 | 87° | yes |
| 46 | Terminal 2 West | -15808, 25022 | -15830, 25041 | 85° | yes |
| 47 | Terminal 2 West | -15816, 25093 | -15847, 25104 | 118° | yes |
| 48 | Terminal 2 West | -15892, 25187 | -15907, 25171 | 163° | yes |
| 49 | Terminal 2 West | -15961, 25186 | -15977, 25167 | 182° | yes |
| 50 | Terminal 2 West | -15982, 25179 | -16018, 25158 | 179° | yes |
| 51 | Terminal 2 West | -16015, 25186 | -16079, 25160 | 169° | yes |
| 101 | Terminal 1 | -14438, 25339 | -14416, 25329 | 286° | yes |
| 102 | Terminal 1 | -14439, 25330 | -14429, 25316 | 196° | yes |
| 103 | Terminal 1 | -14458, 25365 | -14430, 25384 | 16° | yes |
| 104 | Terminal 1 | -14462, 25318 | -14476, 25299 | 196° | no |
| 105 | Terminal 1 | -14500, 25353 | -14476, 25371 | 16° | yes |
| 106 | Terminal 1 | -14485, 25311 | -14499, 25293 | 196° | yes |
| 107 | Terminal 1 | -14540, 25341 | -14512, 25362 | 16° | no |
| 108 | Terminal 1 | -14516, 25302 | -14537, 25281 | 196° | yes |
| 109 | Terminal 1 | -14579, 25330 | -14553, 25351 | 16° | yes |
| 110 | Terminal 1 | -14554, 25291 | -14576, 25270 | 196° | yes |
| 111 | Terminal 1 | -14613, 25321 | -14589, 25344 | 16° | no |
| 112 | Terminal 1 | -14593, 25280 | -14614, 25261 | 196° | yes |
| 113 | Terminal 1 | -14644, 25312 | -14624, 25335 | 16° | yes |
| 114 | Terminal 1 | -14640, 25267 | -14662, 25246 | 196° | yes |
| 115 | Terminal 1 | -14679, 25256 | -14699, 25236 | 196° | yes |
| 116 | Terminal 1 | -14718, 25244 | -14738, 25225 | 196° | yes |
| 117 | Terminal 1 | -14759, 25233 | -14780, 25214 | 196° | yes |
| 118 | Terminal 1 | -14814, 25217 | -14839, 25194 | 196° | no |
| 119 | Terminal 1 | -14849, 25207 | -14873, 25184 | 196° | yes |
| 120 | Terminal 1 | -14896, 25193 | -14919, 25171 | 196° | yes |
| 121 | Terminal 1 | -14934, 25183 | -14949, 25157 | 196° | no |
| 122 | Terminal 1 | -14972, 25172 | -14973, 25147 | 196° | closed |

Each has its number inside and on the bridge, seats, a counter, a board with its next flight, a jet bridge you can walk to its end, a stair from there to the apron, and a
painted stand. **Stands without a bridge**, nose x, z (M): W4 (-16165, 25114), W3 (-16173, 25036), W2 (-16167, 24984), 13 (-15977, 24903), 14 (-15979, 24956), 12 (-15966, 24869), 11 (-15932, 24832), N10 (-14000, 24926), N9 (-14046, 24910), N8 (-14089, 24898), N7 (-14131, 24886), N6 (-14173, 24874), N5 (-14215, 24862), N4 (-14257, 24848), N3 (-14300, 24836), N2 (-14342, 24824), N1 (-14401, 24806), 4 (-14017, 24667), 3 (-14076, 24586), 2 (-14134, 24509), 5 (-13958, 24793), 1 (-14210, 24513).

## Roads, curbs, parking

- **Two levels.** Arrivals at the ground floor, departures on a deck at the upper floor's height, at both terminals (outlines M, heights from the survey ± 0.3 m). Curb
  lengths: Terminal 1 departures 270 m, arrivals 360 m (885 and 1,180 ft, M).
- **Parking.** Terminal 1 plaza at -15092, 25360: 32,628 m², five storeys, 5,200 places, five light wells (M). Terminal 2 plaza at -15683, 25377: 29,686 m², three
  levels, 2,900 places, six wells (M). Economy lot at -13945, 24517 and the lots west of Terminal 2 (M).
- **Rental car center** at -13602, 24623: 51,483 m², 16 m tall, spiral ramps near -13717, 24467 and -13461, 24743 (M).

## The other buildings

| What | Where | Size | |
|---|---|---|---|
| Control tower | -14286, 24704 | 40 m, base 4.2 m | M |
| Fire station | -14382, 24723 | 2,145 m² | which building it is: G |
| Field operations | -14469, 24768 | 946 m² | use: G |
| Fuel tanks | -14433, 24648 and -14414, 24614 | 11.9 m radius (M), 14.6 m tall (G) | |
| Cargo | -14275, 24530 | 11 m tall (G) | outline M |
| Private terminal, hangars | -13549, 24930; -13473, 24884; -13377, 24978 | 15 m tall | M |
| Airline support | -14097, 25433 | 9.5 m tall (G) | outline M |
| Utility plant | -15496, 25430 | 12 m tall | M |
| Offices | -16159, 25184 | 29 m (95 ft) tall, six storeys (G) | M |

**Not ours:** the Coast Guard station, the Marine depot, Harbor Island, Pump Station 2, the fire academy.

## The edges

The airport is what its fence holds, and the terminals' own streets, up to but not with North Harbor Drive. Outside it the coast's land, roads and water are left as they are.
Inside it `field.js` gives the land, and the map's roads come in at the heights in `site.js` (`GRADES`).

## What you can do

Park, or take one of the cars, in the garages; ride up to their roofs and watch the field. Walk from either curb to every gate and back, by stairs, escalators or elevators; the signs overhead name the gates that really lie that way. Buy at 1716
counters, shelves, carts and machines: each shop has its own things at its own prices, food is eaten, what can be worn goes on you. Sit down in any seat. 35 kinds of machines and things do something: arcade games, pinball, claw, table football,
massage chairs, a shoe shine, a photo booth, a piano, sleeping pods, chess, telescopes, payphones, a bag scale, a book swap, a lost-property shelf. Drive the baggage tugs (11 m/s). Watch others come and go: one aircraft moves on the taxiways at a time.

**The trip.** A machine or a counter sells you a ticket for a flight on today's board; the boards and the signs lead you to security. Put what you carry in a tray, walk through the arch, and board from half an hour before the flight: you have a seat, it takes off, and
you are back at the gate some hours later. Or buy a pilot's suit at the tailor's, get a badge and go through the crew's entrance: then the aircraft is yours to fly. It is pushed back, green lights lead to runway 27.

**Security.** Officers stand and walk their rounds with their field of view as light on the floor. They mind a weapon in your hand, running, going in at the way out, no ticket, and a captain who doesn't behave like one. The arch hears metal: it beeps, the alarm goes,
and they come after you; get away or be caught, lose the weapon and pay. Any weapon can be dropped or thrown with **G** and picked up again (`src/guns/loose.js`). While they look the other way it can go over the glass to Rey, who waits on the far side; the lockers and the
trays have their own ways. Notices say what is forbidden, and so how it is done; notes in a corner of the screen say the next step. Taking an aircraft without either is theft: three stars.

The halls fill with the timetable: the seats at a gate before its flight, the ropes before security in the morning and at five, tables at mealtimes, a line at the door while a flight boards,
and few people late at night; people stand at the machines and behind the counters. Out on the curbs people wait with their bags, hand them in at the counters under the pavilions, sit on the benches; in the garages they stand at their trunks. Nobody stands within six metres of their double. Within 17 m they are the game's own people, moving; farther off a lighter crowd (`folk.bin`).

**Outside.** People walk between the elevators and doors of both garages and the rental building and the parked cars, up to the roofs, over the three crossings before each terminal (they wait for a
gap in the traffic) and along the curbs, with their cases. Cars of a ride company, Pelican, come to all four curbs: who waits puts the case in, gets in and is driven off; or somebody gets out, takes
the case and walks in at the nearest door. The cars are the game's own: other traffic keeps off them, they brake for people and for you, and you can take one.

## The set

245 things in 403 kinds, `src/world/towns/airport/props/`, for any place in the game: seats, counters, shelves with goods, machines, games, plants, lamps, rugs, art, signs, bags, cleaners' and builders' gear, what stands on the ramp and parked cars. One material and one set of sheets for all of them,
three levels of detail each, their shading baked in.

- Use: `const ST = stock(C)`, `ST.put('armchair', x, y, z, turn, { v: 1, col: 0x6d2430 })` as often as you like, then `yield* ST.build()`. `PROPS[name]` has what it is, its size, its kinds, and whether it hangs on a wall. Under the sky: `stock(C, { inside: false, cast: true })`.
- Look at them: `node tools/world/airport/models/look.mjs` (usage in its header). A new or changed one: `node tools/world/airport/models/bake.mjs NAME`; `--check` says whether the file still fits the code.
- The parked cars are light copies of six of the game's own cars (`assets/sf/CREDITS.md` says who made them, all CC-BY or our own), without makers' badges: `node tools/world/airport/models/carpack.mjs` makes `assets/towns/airport/cars.bin`, then `bake.mjs parkcar`. In a garage's ground floor the six nearest you are swapped for the same car in the same color, to drive.
- `scans.js` takes 54 of its pieces from scanned models (`SCANS.md` there: authors and licences), packed by `scanpack.mjs`.

## Used, not new

Nothing here is new. Floors are dull where people walk and stained where they eat (`trod_t1/t2.webp`: routes from door to door and what stands near, worked out from the plan), scuffed by heels and
wheels, their slabs, carpet squares and ceiling tiles not quite alike; walls are marked by carts up to the hip and by hands above. It stays calm: stains, dust and marks, no flaking.
At the gates what stands on the floor is hand luggage, close to a seat: backpacks, totes, cabin cases, now and then a guitar or a pet in its crate; surfboards and golf bags are handed in downstairs. People leave bags, coats, papers and cups on the seats beside them, trays and crumbs on the tables, napkins round the bins. There are luggage trolleys, wheelchairs, strollers, cleaners' carts,
wet-floor signs, deliveries, a ceiling being mended behind cones, machines with a note on them. Walls carry large pictures, posters, notice boards, old photographs and extinguishers, all invented here.
Cars have dripped oil in their stalls.

## Files and checks

| File | What it makes |
|---|---|
| `site.js`, `field.js` | the ground's heights, what is taken from the map, the roads' heights |
| `paving.js`, `flood.js` | paving, paint, lights, signs; the apron's floodlight |
| `shell.js`, `carry.js`, `inside.js` | the outsides; floors, stairs, escalators, elevators; walls, shops, seats |
| `things.js`, `props/`, `signs.js`, `flights.js` | how big a thing is and how high it hangs; the set (above); signs and boards; the timetable |
| `gates.js`, `planes.js`, `stands.js`, `traffic.js` | bridges and what serves them; the aircraft; where they roll; who comes and goes |
| `who.js`, `folk.js`, `life.js` | who is where at what hour; the light crowd; the people near you, walkers, boarding lines |
| `trade.js`, `play.js`, `seated.js` | what is sold and for how much, sitting down; what machines do; the crowd's sitting poses |
| `trip.js`, `watch.js`, `guard.js`, `hints.js` | tickets, suits, badges, trays, lockers; who sees what and what comes of it; officers, arches, alarm, chase; notices and notes |
| `age.js`, `litter.js` | how worn it is; what people leave about |
| `sound.js`, `board.js` | the halls' murmur, chimes and calls; boarding, tugs |
| `curbs.js`, `front.js`, `others.js` | decks, pavilions, foot bridges; palms, benches, the sculpture, who waits outside; tower, hangars, garages, the lounge for service members, the rest |
| `rides.js` | the ride cars at the curbs, their doors, who gets in and out |

- `node tools/world/airport/check.mjs [t1|t2]`, about 20 s: builds every place, finds what lies out of bounds, then walks from the curbs to every gate, aircraft, apron stair, room and
  back, rides the elevators, and looks for holes and blocked ways.
- `node tools/world/airport/flights.mjs [HOURS]`, about 20 s: hours of traffic; nothing may jump, sink, turn on the spot or come too near a parked aircraft.
- `node tools/world/airport/check.mjs --faces ['^(t1|curb1|gates1)']`, under a minute a part: no two faces in one plane.
- `node tools/world/airport/boardcheck.mjs`, about 30 s: boards every aircraft that is in as its captain, taxies it along the lights and takes off, with the game's own flying; flies once as a passenger and steals one; drives a tug with the game's own driving.
- `node tools/world/airport/hookcheck.mjs`, three seconds: the shared files' questions are answered only at the airport; nothing changes elsewhere. No house of the map's stands in a terminal, on a curb or on the field, and the ground where nothing grows is cut along the map's 2 km tiles (`src/nature/landcover.js` goes by an outline's first point).
- `node tools/world/airport/tradecheck.mjs`, a few seconds: buys everything at every counter, sits in every seat and gets up again, tries every machine.
- `node tools/world/airport/guardcheck.mjs`, half a minute: plays security at each checkpoint: ticket, tray, arch, crew's entrance, throws seen and unseen, the chase.
- `node tools/world/airport/ridecheck.mjs [t1|t2]`, half a minute: ten minutes at each curb with other traffic: cars meet nobody and nothing, people get in and out, nobody walks through anything.
- `tools/world/airport/outways.py`: finds the ways people walk outside, and where a ride may stop (`data/towns/airport/outways.json`). Again after a garage, a curb or a street before the terminals changes; its header shows how.
- `tools/world/airport/fill.py` (part of `furnish.py`): puts the set into the halls and keeps a free way to every room and gate. What is used together stands together, in rows down the middle of a hall or evenly along its walls:
  information by the doors and escalators, trolleys and wrapping at the bag belts, chargers and games at the gates, water by the washrooms, bin and hand gel at the columns, staff's things in one quiet corner.
- `node tools/world/airport/reach.mjs RAW.bin...`, half a minute (RAW: from `ground.mjs`): everything that stands reaches down to the land the game draws round it.
- `node tools/world/airport/ground.mjs` and `groundcheck.mjs`: the game's own ground, streets and decks round the airport against ours.
- `node tools/world/airport/check.mjs --build --heavy --faces '^t1b$'`: what takes the triangles in one part.
- `python3 tools/world/airport/wear.py` (after `terminals.py`): where the floors are trodden and stained; `node tools/world/airport/folk.mjs`: the lighter crowd.
- `bash tools/world/airport/make.sh`: all the data again.
- Pictures: `node tools/towns/placegl.mjs airport/field,t1,... --with tools/world/airport/withgame.mjs --at -14600,25050 --out DIR name:...` (the land outside is not in them).

## Not finished

- Seen in the running game: Terminal 1's forecourt by day only. What ties it in: `src/world/towns/index.js` (the town, its roads' heights, where a deck has no barrier, a hall's lamps), `outer.js`, `bridges.js`, `coast/hookup.js` (the field's ground) and `index.html`.
- Not built: the solar roofs over the economy lot and Terminal 2's lots (the game itself paves, stripes and fills those lots).
- Left by the ground check: before Terminal 2 the curb is 28 cm high for some ten metres round -15775, 25251, where 15 is meant. Edges of the streets' walks run up to a metre or two
  under the floors of Terminal 2 and the garages, out of sight.
- Security has 16 lanes at Terminal 1, the real one 13.

## Sources

| Source | Used for | Licence |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org), taken on 29 December 2026 | outlines, rooms, gates, stands, taxiways, roads, fences | ODbL 1.0, © OpenStreetMap contributors; what is made from it in `data/towns/airport/` is under the same licence |
| [USGS / USDA NAIP aerials](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip) | paint, paving, roofs, what stands where | public domain |
| [AirNav, KSAN](https://www.airnav.com/airport/KSAN), FAA data of 24 December 2026 | runway, lights, distances, frequencies | FAA data, public domain; the page looked at only |
| [San Diego International Airport](https://www.san.org) and its [New T1](https://newt1.com) pages | what opened when, counts of gates, counters, lanes, belts | looked at only |
| [Wikipedia](https://en.wikipedia.org/wiki/San_Diego_International_Airport) | history, terminals | CC BY-SA 4.0, facts only |
| [Gensler](https://www.gensler.com), press photographs | how Terminal 1 looks inside and out | looked at, none kept |
| Aircraft model | `assets/aircraft/LICENSE.md` | CC BY 3.0 |
| People, near and far (`assets/towns/airport/folk.bin` is made from the same) | Microsoft Rocketbox | MIT |
| Scanned models, [Poly Haven](https://polyhaven.com) | `scans.bin`; every one with its author in `tools/world/airport/models/SCANS.md` | CC0 |
| Scanned materials, [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) (named in `tools/world/airport/models/mats.py`) | `props_m_c/n.webp`: wood, leather, wool, metal, stone, rubber, paper | CC0 |
| Pictures made with an AI model (FLUX), 24 | posters, screens, labels in `props_p.webp` and `props_a_c.webp` | AI-generated for this game |
