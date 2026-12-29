# The city between the towns

Everything on the map that no town has built by hand: downtown's lower blocks, the working neighbourhoods, the inland and southern suburbs, the back country's built-up parts, and Tijuana.
It stands on a plain grid of districts, each with a name, an age and a set of rules. A district is the makeshift: where somebody builds a real place, it takes over inside its own bounds.

| what | where |
| --- | --- |
| the names, and how far each reaches | `src/world/towns/city/districts.js` |
| what each is built of, by its age: house types, roofs, walls, colours, heights, bars, awnings | `src/world/towns/city/rules.js` |
| the lots in front | `src/world/towns/city/yards.js` |
| places built by hand | `src/world/towns/city/<place>.js`, listed in `city.js` `places` |

A look at the whole grid, and who has no rules: `node tools/world/citygrid.mjs --png OUT --list`.

## Yards

It is dry country, and most of these lots get no more water than the sky gives. Every age has its own shares of seven kinds (`Q` in `yards.js`): kept lawn, thirsty lawn, dead lawn, bare dirt, gravel or
decomposed granite, bark, and poured concrete. The old working neighbourhoods are half dead lawn and dirt, two in five fenced along the walk, a car's tracks across one in four. The tracts of the 1990s and
after are gravel, bark and thirsty lawn, seldom fenced. Tijuana is dirt and concrete behind a wall, seven in ten.

Wear follows use: a path from the drive to the door, a trodden strip by the walk, wheel tracks and an oil spot where a car stands, weeds along the wall and the walk where nobody steps, a green clump that never died.
The strokes go to the shared ground painter (`src/nature/paint.js`), so the soil and the blades agree. A lot's strokes are laid once and stay when its tile comes back.

Walks and slabs are poured 8 cm proud of the lot, with edges (`index.html` `pave`): on dirt there is no grass to hide a floating one.

## What piles up

Nobody's yard is as tidy as a plan. `src/world/streetjunk.js` has the models (tyres, lumber on two blocks, an old door against the wall, a dead washer, a sofa somebody hopes to give away, a kettle barbecue, a tarp with a block on it, fallen fronds) and says where a house keeps them: along the free side wall, beside the door, on the ground in front, now and then at the curb.

- **How much** is one number for each kind of neighbourhood (`MESS` in `city/yards.js`, the town hook `mess`): the estates 0.05, postwar streets 0.5, City Heights and Barrio Logan 0.75, the works 0.88, Tijuana 1. Poway's own tracts have 0.22, its back roads 0.55.
- **Tijuana keeps other things:** gas cylinders, water jugs, cement in sacks, sand in a heap, blocks and steel for the next room, a painted drum for the trash. No wheeled bins, mailboxes, hydrants or realtors' signs there.
- **It reaches the outer map** because the planner takes in each tile's streets and houses as they arrive (`PLAN.grow()`), and a square is left empty until its tile stands. San Diego's streets got their bins, lids, hydrants, litter and hoses the same way: before this they had none.
- **Pictures:** `node tools/world/kitview.mjs --out DIR a=tyres#0,sofa#1:7a5a40` draws single pieces with the game's own material; `node tools/towns/blocksoft.mjs --at x,z,95 --scans --busy 4,6.5 --out DIR` finds the four spots in a street where most has piled up.

## The avenues under the names

`src/world/towns/city/avenues.js` builds the shops along ten avenues and two of their cross streets: University in Hillcrest, North Park and City Heights, Fifth and 30th, Adams Avenue twice, Park Boulevard, the Gaslamp's Fifth, Logan Avenue, El Cajon Boulevard, Third Avenue in Chula Vista. 244 fronts, 505 shops, every name made up.
Every front stands where the map has it: `node tools/towns/city/mains.mjs --streets tools/towns/city/avenues.json --to src/world/towns/city/avenues-data.js --tall 12 --sides` reads them (what is over 12 m stays the game's own). It also measures how far off the curb is, so lamps, bins and trees stay behind it, and moves a front back that would leave no walk.
The builder is `streets.js` (`streets(DATA, TOWN, { trades, shops, row })`), grown out of the one the four old main streets have and made of Old Poway's kit; `sheets.js` keeps the painted signs' sheets small and takes them off the graphics card when nobody is near; `avenues.js` holds what makes each street itself: words, trades, walls, crowns, awnings, how many upper floors, how many empty, how many lit signs.
`murals.js` paints the side walls the map leaves in view (3 m clear or more): twelve pictures on one shared sheet, faded adverts on the Gaslamp's brick, a lowrider in Barrio Logan, lemons in Chula Vista.
To look at a stretch: `node tools/towns/placegl.mjs city/PLACE,PLACE,... --at x,z --road az,half --turned --out DIR name:across,up,along,...` (ten seconds, the game's own shaders, day or night).

## Roofs over the line

`src/world/towns/city/roofs.js` says what stands on each flat roof in Tijuana: a water tank on a stand of blocks with its pipe (three houses in four), the columns' steel left standing for the next floor (two in five), a wash line, a gas cylinder, spare blocks.
`rules.js` hangs it on the plan as `P.atop(flat, top)`; the page passes what it returns to the shared kit (`src/world/bldkit.js`, which gained the kinds `drum` and `bars`), so everything is instanced and only there near the camera. About nineteen pieces a roof.
Any other town can set `P.atop` the same way.

## Names on the map

The big map writes the neighbourhoods between the towns (`districts.js` BETWEEN) under the towns' own names: smaller, without the bar, the wide ones first, and only where no name stands already.

## Names over the avenues

`src/world/towns/city/gateways.js`. San Diego's neighbourhoods hang their names across the main street; so do these, each near the crossing the real one hangs at:

| Name | Over | How it hangs |
|---|---|---|
| Hillcrest | University Avenue at Fifth | two poles and a cable |
| North Park | University Avenue at 30th | two poles and a cable |
| Normal Heights | Adams Avenue at Felton | two poles and a cable |
| Kensington | Adams Avenue at Marlborough | two poles and a cable |
| University Heights | Park Boulevard at Meade | two poles and a cable, with the ostrich and the trolley |
| The Boulevard | El Cajon Boulevard at Utah | two poles and a cable |
| City Heights | University Avenue at 43rd | an arch of pipe |
| Barrio Logan | Chicano Park Boulevard at National | an arch of pipe |
| Gaslamp Quarter | Fifth Avenue between K and L | an iron arch, letter by letter, a globe on each post |
| Third Avenue Village | Third Avenue at E Street, Chula Vista | an iron arch |
| El Reloj | Avenida Revolución at Primera, Tijuana | sixty metres of steel, a clock hung in it on guys |

- **Where they stand** comes from the map: `node tools/towns/city/gates.mjs` looks past each crossing for the first spot where both posts are on the walk, off every lane and clear of houses and corners. Run it again if the roads there change.
- **A letter is one set of strokes**, used twice: painted on the sheet metal and bent in glass in front of it. One tube in thirty has gone out. The lowest cabinet is 5.7 m over the road.
- **Makeshift:** the cabinets' outlines, colours and lettering, the poles, and how the arch's steel is panelled. They follow the manner of their year, not a drawing.
- **Pictures:** `node tools/towns/placegl.mjs city/gate-hillcrest --road AZ,HALF --turned --out DIR day:2,1.6,-15,0,5.9,0,15,60`, the game's own shaders, sky and bloom, by day or night, in about ten seconds and without a browser. It draws any town's place.

## Not done

- By hand: downtown's blocks under 45 m away from Fifth Avenue; Chicano Park's painted pillars.
- The names on the big map are counted in Node, not yet seen drawn.
