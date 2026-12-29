# Poway High and the performing arts center

Code in `src/campus/`, checks and pictures in `tools/campus/` and `tools/towns/blockgl.mjs --campus`. Everything is laid out in the campus's own
squared metres: u east, v south, heights from the survey. `toGame(u, v)` turns them into the game's.

| file | what it makes |
| --- | --- |
| `plan.js` | the buildings as grids of rooms, one map a floor; doors, windows and openings follow from them |
| `shell.js` | walls, roofs, frames, glass, ceilings, what stops you; each building's paint (`LOOK`) and glazing (`GLAZE`) |
| `rooms.js`, `boards.js` | furniture, boards and posters, built only when you come near |
| `grounds.js` | what lies where on the ground (`PAINT`), its material, courts, stands, parking, curbs |
| `front.js` | the levels round the theatre (`GRADES`), its north steps, loading docks, tree grates, the quad's trellises |
| `upstairs.js` | the outdoor stair, landing, canopy and drum of the two-storey wing, the bridge, the second stair |
| `signs.js` | the shield, the painted front, the street sign, the theatre's signs and posters, letters, wayfinding, parking plates |
| `index.js` | puts it together, streams the insides, answers the game's questions about floors, walls and lawns |

## Rules

- **Levels.** The ground is a 2 m grid that meets the terrain over its last metres (`RIM`). A building with `graded: true` stands on ground shaped by
  `GRADES`; the others level what is round them. Paving, a floor or a court is `hardAt`: no grass there.
- **Upper floors.** A room of type `terrace` is open air. `ext` puts a door or a gap where the plan's own rules wouldn't, `at` says where along a wall a
  terrace's door goes, `shy` names a side that gets no doors or windows. Anything outdoors you can stand on goes in `steps`, what stops you in `solids`.
- **Glass.** One tint and one frame colour a building, in `GLAZE`, used for its windows, its glass doors and both sides of each. Near you the real
  rooms show through it; from farther off a room is drawn in the glass at the angle you look from. Never a second glass material.
- **Signs.** All on the sign kit, in one or two meshes. The shield is drawn in `signs.js` as shapes on the letter sheet; it is ours, not the
  school's logo. Shows, sponsors and dates are made up.
- **One thing of each.** Shared materials, repeats as instances, what never moves merged into four quarters of the campus.

## Checks

- `node tools/campus/walk.mjs` walks into every room and up every stair, and up each way out of doors (`ways` for those alone; five seconds). Run it
  after any change to the plan, stairs or signs with posts.
- `node --expose-gc --max-old-space-size=420 tools/campus/campusgl.mjs DIR name:u_v,up,tu_tv,ty[,hour[,fov]]` draws the campus by itself in the game's own shaders, fifteen
  seconds for four views, about 2.5 GB: signs, walls, glass, rooms, day or night. One at a time.
- `node tools/towns/blockgl.mjs --campus --at u_v,60 --out DIR name:u_v,up,tu_tv,ty[,hour]` draws it in the game's own shaders on its real land.
  The campus's trees are not in those pictures, nor the street's fences and brush: look at the signs in the game too.

## What the game does that the pictures don't show
- The street front's fence and brush are the game's (`buildCampusFrontage`, `index.html`). `openFront(x, z)` in `index.js` keeps them off
  the front lawns and the theatre, where the signs are. New signs by the street elsewhere need it widened.
- `treeSpots()` may name a plant's form and tint after its kind; the bed along the painted front does (`shrubs()`). No tree stands
  between the street and the painted front, the street sign or the theatre's board: keep it so.
- The game lets a canvas go once the card has it (`packCanvas`, `src/lean.js`) and leaves it one pixel large. Whoever needs its size later
  (posters are hung when a room is built) keeps the size, not the canvas.
