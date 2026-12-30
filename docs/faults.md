# Known faults on the map

What was wrong, why, and whether it is fixed. Places are x, z in the game's metres. "Measured" means checked in Node with the page's own code
(`tools/worldcheck/onstreet.mjs`, `tools/world/roadcheck.mjs`); "seen" means looked at in the running game. Add to it, and take nothing off: a fault that comes back is easier to find here.

| Place | Fault | Cause | State |
|---|---|---|---|
| -2183, -2231 (Twin Peaks Road and Ted Williams Parkway) and 90 more, most of them in Sabre Springs | ragged corner, bare dirt where asphalt belongs; no curved curb | the corner planner gave up where the streets of a wide junction are tied together by pieces a few metres long | fixed (`roadsurface.js` `_farCorners`), measured |
| every lane and drive without a curb on a hillside | the hill lay over the lane, up to 1.2 m | only streets with a curb held the ground down beside them | fixed (`index.html` `walkEdges`), measured |
| wherever two streets meet at a narrow angle | a tongue of dirt over the asphalt, a flicker of ground through it | the graded strip behind the walk ran on at the walk's height | fixed (`tuck`), measured |
| the ends of graded banks | the bank ended in the air, you looked in under it | no closing row | fixed (`apron`), measured |
| 2504, 3271 (Via Santa Pradera) | 10 m of street missing where Poway meets the next tile | the map data stopped at the edge | there again since the streets of 28 December; 7.4 m wide for those 10 m, 11 m beyond |
| -5099, -1990 | guy wires ending in the air | the anchor is laid on the pole's own level, the hill falls away | fixed (`power.js`), not seen |
| -4632, 1905 (creek under Springbrook Drive) | hard white patches | foam was drawn as paint | seen: thin threads of foam now |
| -4600, 1876 (Springbrook Drive's bridge) | the bank at the deck's end is bare earth, nothing grows there | graded strips carry no plants | open, small |
| -3924, -5366 | two streets 7 m apart, one 1.1 m higher: the walk slopes 36 degrees where you stand on it level (feet 80 cm in the air) | their walks overlap; the height changes owner in one step | open: needs `surfaceAt` |
| -5028, -953; 3030, -3879; 1507, -1093; 1530, -1092 | near-upright bank between two streets close together | the same | open: needs `surfaceAt` |
| -4308, -6319; -5685, -7109 | at the tip of a service drive on a steep bank three spots a hand wide where nothing is drawn under you; along the drive's bend the asphalt is up to 19 cm under your feet | the drive's middle and its two edges are straight between its points, the ground you stand on is not | open, small |
| -4080, -6856 | the freeway's dirt median lies up to 40 cm over the edge of the carriageway beside it | the two sides stand at different heights and the median reaches 1.5 m over the lower one | open, rare (32 of 829,000 spots) |
| -642, 1975 | a path 90 cm over a bank | a path under a bridge's end | open, small |
| -4236, -5422 | freeway asphalt drawn up to 22 cm under your feet for a few metres | two carriageways of the junction overlap at different heights | open |
| 1631, -1551 and 31 more cul-de-sacs, nine of them turned right round | the walk ran across the street's mouth, and a hole stood open at the other side of the circle | the opening was put straight behind the street's end, not where the street comes in | fixed (`roadends.js` `in`), measured |
| -4751, 3047; -3351, 3181; 287, -6991 and 23 more | a few metres of walk missing on one side of a street that bends into its circle | both sides were cut back by the same length | fixed (`roadends.js` `side`), measured |
| -2388, 2838; -4369, -7090; -4432, -7014; -5738, 1315 | petrol stations with a shop and no pumps | the roof's outline was there, nothing said it was a roof over pumps | fixed (`bldgen.js` `PUMPS`), not seen |
| -4332, -4321 | asphalt up to 14 cm over your feet where a small ring road touches a cul-de-sac | two levels meet inside one circle | open, small |
| all along the line round Poway (x -5978 and 8361, z -8995 and 3206), 53 km: 6884, 3206; -4828, 3205; -1419, 3206; 8361, 237 … | the ground went up or down in one straight step, more than a metre along half of it, eleven at the worst | Poway's ground and the next tile's come from two surveys, posts 12.8 m and 31 m apart; nothing joined them | fixed (`src/world/rim.js`), measured: `node tools/world/check/bumps.mjs -1418,3400 --rim` |
| -1040, -8067 | a small step in the ground | not yet known | open, small |
| -5096, -1991; 904, 1254; -754, -4708; -821, 1196 and wherever two roads run close together at different heights | metres of loose earth standing at 60 to 75 degrees between them | the graded strip was squeezed into the room there was | a retaining wall there now, with a railing where people walk (`src/world/retain.js`), measured and drawn in Node (`tools/world/streetsoft.mjs`), not seen in the running game |
| every big tree: -2776, -3783 (the eucalyptus by the gym) | dark slabs sticking out of the ground at the foot of the trunk | its roots began outside the bark between the trunk's ridges, cut off square and open | fixed (`src/nature/skirts.js`), measured and drawn in Node |
| the edge of every town's clearing | shrubs up to 3.5 m inside it | the brush asked about the middle of each 5 m square only | fixed (`index.html` `TOWN_CLEAR.square`), measured |
| 890 to 897, -6872 | the path's paving lies up to 1.5 m under the edge of the street beside it, a few spots | the two overlap in the map at different heights | open: it needs the roads' own heights |
| -5655, -1625 | two streets side by side, their walks touching, one 0.8 m above the other | each road keeps its own profile | open: the same |

## Seen in the running game, 30 December

| where | what you see | why | state |
|---|---|---|---|
| -5088, -1984, and hundreds of places like it | a trench beside a lane, a sharp ridge in front of it, a low wall hanging down into it | the drawn ground's triangles are 12.8 m wide and are pressed down until no street is under them: beside a wall or a steep bank whole corners sink 1 to 3.5 m too far, and strips and walls hang down to them. In four windows of the map 1 to 10 % of the open ground within 17 m of a street is drawn more than 1 m too low | being fixed: `tools/world/steepcells.mjs` works out where the grid lies wrong, and it is put right with the gullies' map (`erosion.js`); not baked yet, not seen |
| -6900, 1805 | a hole at the joint of two bridges, a concrete edge across the lanes, yellow barrels above the road | two decks of different height meet | open |
| the whole map | men in the street walk with the right hand up beside the ear | the clip pack's plain walk is one with a phone | fixed (`src/humans.js` `ALIAS`: men swagger), not seen |
| -2318, 2899 (Pomerado Road); -3235, -6907 (Rancho Bernardo Road); 21 more, most of them drives between the towns | a strip of bare earth 1 to 6 m wide across the lanes, or a drive that stops just short of its street (the shopping corner at Scripps Poway Parkway: the slips from Pomerado Road) | the map's pieces come from two dates and the short piece between them got lost; the surface under your wheels was there, the drawn asphalt was not | fixed (`tools/world/roadcheck.mjs --ends --write` finds and joins them: `ends` in data/roads.json); seen in plans from above, not in the game. 12 drives with a building on the gap stay cut |
| 1374, 1396; 124, 1556 | cattle steps can't be seen | tall grass stood over them | fixed (`landforms.js` `mow`: trodden short on the paths, growing back towards the edge), not seen |
| all over the county outside Poway: 3,475 places where pieces of road meet, 1,014 of them over 30 cm between roads for cars (-12081, 7324 was 5.6 m) | a step across the road | the heights were solved street by street: a short piece between two junctions kept to one of them only, a street that comes back to its own junction wasn't held there, and the limit on slopes pulled ends off their junction | fixed (`tools/world/grades.mjs`, heights written again), measured: one left, 14 cm at -3891, 3278 |
| -282, 38149 (East Palomar Street's ramp); -12081, 7324 (Collective Way) | a link of 5 to 9 m as steep as a wall between two roads at different heights (it was a step before) | the ramp below should climb to the bridge along its whole length; it doesn't know that it ends there. 57 pieces for cars are steeper than 30 % and steeper than before | open |
