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
| Community center | `towns/old-poway` | shell | next |
| Sheriff's station | `towns/old-poway` | shell, a porch with glass doors | later: its lobby |
| Fire station 1 | `towns/old-poway` | shell | later: its bays and lobby |
| Post office, the small theater on Poway Road, the ten-screen cinema on Community Road, heritage museum | | not checked yet | |

## Businesses

On the map (in the game under the same name): restaurants 103 (72), fast food 89 (69), hairdressers and beauty 66 (55), cafes 33 (26), banks 28 (20), gas stations 23 (19), convenience 19 (13), supermarkets 17 (12).
Missing from the game's list altogether: dentists 39, gyms 26, clinics 10, hotels 8, dance studios 6.
Shops the map makes have a walk-in room fitted out for their trade (`src/world/interiors.js`), not for that particular shop. Gas stations' stores and offices are still to be checked.

## The library: what it was measured from

| What | From |
|---|---|
| Outline, roofs, the round corner, four dormers, court | USGS/USDA aerial photograph (public domain), 6 cm to a pixel as served; OpenStreetMap's outline |
| Rooms, heights, windows, furniture, colours, lettering, the court's steel canopy | the renovation's published photographs (Davy Architecture), looked at and measured from, none of them kept here |

No floor plan of it is public that I could find. Which room lies where comes from what the photographs show through one another and from the roofs above; sizes of furniture are standard library sizes.
Guessed: the computer room's second door, the doors to offices and study rooms and what is behind them, the length of the stacks, the back of the children's room.
What is different on purpose: all posters, book covers and notices are the game's own.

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

## The camera in narrow places

In the library the camera is closer than 0.6 m behind you for 19.6 % of a walk through every corner of it: 80 % in the holds nook, 43 % just inside the doors, 39 % between the stacks, 4 to 8 % in the wing and the children's room. The aisles are 1.2 m wide, as they are there; moving the checkout stands changed nothing. In city hall it is 9 %.
Making it better is the camera's own work (`src/camera.js`: over the shoulder, or a wider view, when there is a wall behind you), not a room's.

## Building over the map's own outline

The map keeps its own outline of a building as an invisible wall unless the town says it is gone: in `old-poway/rules.js`, `MINE`, a place marked `1` stays solid. Where our building stands on the same outline the doors cut through both. Where it doesn't (city hall: the map has the buildings of before 2002) leave the `1` off, or the old wall stands across the new doors. `ringinside.mjs` walks with the map's walls in place and says "no way into".

## Checking a building

- `node --no-warnings tools/world/towns/ringinside.mjs '^library$' --town old-poway` walks it (about ten seconds): every spot of floor you can get to, walls that let you through, things you see but walk into, things that stop you unseen, the camera behind you. `MAP=plan.png` in front draws it from above.
- `node --no-warnings tools/world/towns/ringgl.mjs library --town old-poway --near 1 --walk --out DIR a:34,1.7,-1,17,2,-4,10.5,70 b@POWAY_LIBRARY:21.6,1.65,2.8,21.6,2.9,30,10.5,75` draws it, `b` in the room's own metres.
