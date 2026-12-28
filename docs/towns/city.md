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

- By hand: the avenues under the signs in City Heights and North Park, Third Avenue's shops in Chula Vista, downtown's blocks under 45 m, roof tanks and bare rebar in Tijuana.
- The districts' names are not on the map screen yet.
