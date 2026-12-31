# Inside the houses

Every tract house of Twin Peaks, Rolling Hills and Garden Road opens when you come up to it: `src/world/homes`. The rooms are worked out from the house as it was drawn (its footprint,
its windows and doors, its type and year), so a window you see from the street is the window of a room. Nothing is built before you are near, and it goes when you leave.

| File | What it does |
|---|---|
| `index.js` | when a house opens and closes, its doors, its walls and floors to walk on, the storey you're on |
| `plan.js` | the floor plan: a room for every window and door, ways between them, a garage behind the garage door |
| `upstairs.js` | the stair of a two-storey house and the rooms at its head |
| `inside.js` | walls, floors, ceilings, lamps and furniture on that plan, every arm of a room that isn't one rectangle furnished for itself; `mess.js` what lies about |
| `doors.js`, `openings.js` | the doors that move; where the painted panes outside give way to clear glass |
| `life.js`, `people.js` | who lives there and what they're at; their bodies, from the game's own townspeople |

## Upstairs

A stair goes where a straight flight of fourteen steps fits along a wall, leads into a hall with rooms off it, stands clear of doors and windows, and leaves 1.2 m in front of its foot. The
upper plan runs a hall from the stair's head past its well, with bedrooms along it and one or two baths. Where no such place exists the house keeps its ground floor only and its upper windows
stay painted (93 of the 470 two-storey houses). Each storey's walls hold only who is on it (`deck`, index.html `collideCircle`), and the floor under you is asked for with your height
(`HINT_Y`). The upper floor of one house at a time is built, within 12 m on foot, and dropped beyond 24 m.

## Who lives there

`household(seed)` gives a house one to four grown-ups, each with work by day, late or by night, or at home, and a bedtime; the same people every day. `sceneOf(house, when)` says what the
house is like at an hour: who is out, asleep or up, which lamps burn, how many curtains are drawn, whether the television is on. From it come

- the lamps: those on the ceilings while somebody is up and it's dark, those standing about too; one left burning in some empty houses. A switch by every door turns them (E);
- curtains and blinds, drawn as the house is built for you, lit from behind as you see them from the street;
- the people: up to two who are up, on the sofa, at the table, at the sink or a desk; at night those asleep lie under their blankets.

Walk in and one of them asks what you want, tells you to leave, and rings the Sheriff if you stay (a break-in, one star). The timid hide at the far end of the house, the tough go for you,
some are glad of company. Leave in time and they grumble and sit down again; come back within a couple of minutes and they ring at once. At night you wake them: quicker when you run. With a
weapon in your hand nobody argues. Single player only; in a room online the lamps and curtains keep the hours and the houses are empty.

## Checks

- `node tools/world/homecheck.mjs ZONE`: every plan of a neighbourhood. `node tools/world/homerun.mjs ZONE x,z n` walks into the nearest n houses, through every room, up the stair and down
  again, with the game's own walls and floors (`TWO=1` only two-storey ones, `n: 12+24` the twelve after the first 24, `CAM=1` the camera too).
- `node tools/towns/blockgl.mjs --at x,z,45 --homes --out DIR name:px,pz,up,tx,tz,ty,hour,fov ...`: a street with its houses open, or one of their rooms, in the game's own shaders at any hour, without a browser.
- `node --no-warnings tools/towns/tracts/porches.mjs --part 0/6 [--worst 5]`: every porch against the ground it stands in, on the real land with the page's own code: earth over the slab, earth over a front window's sill, which were
  dug free (`gradeFronts` in `index.html`, the low walls round them in `src/world/towns/tracts/yard.js`). `--at 'x,z x,z'` walks them, feet against the slab as drawn. Half a minute and 0.7 GB a sixth.
- `node --no-warnings tools/towns/blocksoft.mjs --at=x,z,26 --land --out DIR name~2,3.2,1.9`: the porch of the house nearest to x,z in plain colours, in 15 s: for finding holes (raw cuts are red), not for showing.
- `node tools/world/homeshot.mjs ZONE x,z --out DIR [--hour 21.5] [--up] view ...`: pictures of the rooms without a browser.

## Locks, and breaking in

`src/world/homes/locks.js`. A front door is locked when nobody is up (19 in 20), after dark with people up (6 in 7) and by day (3 in 5); a garage always, unless it stands open or was forgotten (1 in 17). It is settled
when the house is built, by the house and the date. Stand at a locked door and hold E: the lock with a screwdriver takes 4.5 s, with `ability:lockpick` 2 s; the garage door is forced from below in 6 s, or 3 s. Letting go
or walking off leaves it locked. What you opened stays open to you that day. From inside every door opens. It works online too, where nobody is home.

- It counts as a burglary, seen by whoever is near (`src/police.js`), and the noise wakes some of those asleep and makes those who are up look round (`life.heard`).
- Drawers and benches are the errands' (`src/world/errands.js`). In a house they also put something in the bag for the fence, the first always, three at most a day (`homeFind` in `src/story/crimes.js`); that is what
  the story's "Break into a house" counts, at night. The old break-in at the doorstep is left for houses without rooms.
- Flats (`moveIn` with `plan`) are never locked.
- `LOCKS=1 node --no-warnings tools/world/homerun.mjs twin x,z 5` tries both doors of each house (`homelocks.mjs`); `tools/world/breakin.js` does it in the running game, for a picture.
- The lamps' own glow is set when a house is built (`SWITCH` in `inside.js`), until the room materials know which lamps are on.
