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

## Not done

- By hand: a gateway sign and avenue in City Heights and North Park, Third Avenue in Chula Vista, downtown's blocks under 45 m, roof tanks and bare rebar in Tijuana.
- The districts' names are not on the map screen yet.
