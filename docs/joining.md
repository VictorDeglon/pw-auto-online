# Getting into the game

Everything between the end of the loading screen (or a click on Free roam or a server) and standing in the world with
control. One owner runs it, whatever you picked: `src/arrival.js`.

## The one path

1. **The click.** The film before the game starts at once (below), or the plain cover where there is no film ("Joining Asgard",
   "Loading Poway", a **Back** button after a second). Escape goes back from either. A second click, or a click on another server,
   changes nothing while one is under way.
2. **Two things at the same time**, behind the cover: the room is joined, and the ground where you'll stand is built.
   Your place goes along with the request for the room, so the others see you where you arrive and nowhere before.
3. **You're put down**: where you last were in that kind of game, or at the front gates of Poway High the first time.
   If that exact spot is taken (a wall, a car, a tree, water, a steep bank, another player) it's the nearest free one within 14 m,
   then the nearest sidewalk, then the front gates. In the middle of a road means the nearer sidewalk.
4. **A few frames are drawn behind the cover**, so what they have to load doesn't stutter in your face.
5. **The cover lifts** over 0.3 s, the camera settles in behind you over 0.9 s (not with reduced motion), and you have
   control 0.2 s in. Until then keys do nothing and nothing can hurt you.

## The film before the game

`src/story/opening.js` plays it in the cover's place, every time, from its start: its first picture is the menu's own. The world is built
behind it, and `src/arrival.js` waits for its story to be told (`cover.done()`, 56.05 s in) before step 5, so you have control about
fifty-seven seconds after the click. In detail:

- **The world isn't ready yet:** the last picture, the town's sign, comes slowly nearer for as long as it takes. After 3.5 s it says what it's
  waiting for, with a **Back** button. You never see a half-built world.
- **A click before the town is built** (the menu opens early): the film starts over the loading screen, and the way in takes it over where it
  is. If it has to hold, the loading bar is at its foot. A server that asks for an account first keeps the plain loading screen.
- **No film:** less motion asked for, a browser that can't play it, or a line too slow to have it within 2.5 s of the click: the plain cover.
- **Sound:** the game's own goes down in 0.35 s and comes back over 2.2 s; the film's follows the volumes in Settings.
- **The mouse** is taken on the click: a minute later the browser would want a fresh one. Letting go of it (Escape) is Back.
- The files are `assets/film/opening-*`; the page fetches the one that fits the screen once the menu is there. They are made by
  `tools/story/film` (the menu's picture taken apart by `plates.py` and `dome.py`, the coast road in Node, the range in a page, our song *Bad Investment* cut by `song.py`, `sound.py`, `join.sh`).

### Making the film again

Everything is timed in beats of the song (`cut.js`: 138 a minute, 128 of them; the frames are numbered from beat 0, so parts can be made in any order and a run that is stopped goes on where it was).

1. The menu's picture taken apart: `Z=2 python3 tools/story/film/plates.py build/film2/p2 SHARP.png` (`sharpen.py` makes the sharp one), then `python3 tools/story/film/dome.py build/film2/p2` (its sky, all the way round) and `behind.py MODEL build/film2/p2` (the town and the hills that its palms and its hill hide).
2. The street: `node tools/story/film/coast.mjs --r 260 --out build/film2/final --w 1920 --h 1080 --do FILE`, with `chase.js {"film":"chase","fps":60,"from":0,"to":60,"sub":7}` and
   `sign.js {"film":"sign","fps":60,"from":114,"to":136,"sub":7}` in FILE (about 4 GB at that size, one at a time; `mem.js` in FILE says what it holds, with COUNT=1 in front the chip too).
   Beats 0 to 22 are one take (`start.js`): the picture alone to beat 4, then the same spot in the game, dressed as it was painted, comes through it from the painter's feet down the road until beat 8; the picture's sky, bay and town stay behind it.
   From beat 31 on nobody is cut to: the money leads to the cowboy (`roadman.js`), an old pickup takes him along the coast on its tailgate (`people.js`, `tailgate.js`), and the look goes from him to whoever they pass and back.
   Two places are changed where the lens sees one thing only: in the felt of his hat at 60 (`HATLENS`; the lot goes on with it in `arrive.js`), and in the paint of the sports car's door at 114 (`DOOR` in `sign.js`).
3. The range and the lot: `node tools/story/film/film.mjs --lot --out build/film2/final --w 1920 --h 1080 --sub 7 film:range,60,60,114` (about 3 GB).
4. The sound: `python3 tools/story/film/sound.py build/film/snd film.wav --steps chase.json range.json` (two minutes; the two files say when each boot comes down, and are written beside the frames). Together: `bash tools/story/film/join.sh assets/film/opening-1080.mp4 film.wav 60 DIR ...`, the same for `.webm` and with `SIZE=1280:720`. As shipped: `CRF=27 PRESET=slow` (34 MB), `CRF=46` for the `.webm` and `CRF=26 PRESET=slow` for the small one (20 MB); a page fetches one of them, once.

What the film draws otherwise than the game: walls, curbs, road paint and guardrail without chipped edges or rust, the sun's shadows measured against the ground they fall on so they begin at the foot of what throws them (`clean.mjs`: `CUTS`, `SHADE`; the log's last line says which found their shader line), and past the first hundred metres of water a sea of its own that mirrors the painted sky as far as the horizon (`finish.js`).

Models that are only in the film, not in the game or in this repo (fetch them again to film it again; `models.mjs` says where they go): *Dodge Charger 1968* by David_Holiday (CC BY 4.0), *Bell UH-1 Iroquois (Huey)* by helijah (Free Standard), *M240B* by unleasharun (CC BY), *CVC helmet* by prashantyadav8010 (CC BY); the road's grain, cracks and depth from ambientCG's Road009C, Asphalt022 and Asphalt026C (CC0). The pickup is the game's own 1968 C-10; its tailgate is sawn loose in the page.

The first frame has to be the menu's picture, to the eye exactly: look at both before anything is shipped. Film one thing at a time: two on the same chip and the browser loses its graphics (`film.mjs` then stops with "failed"; start it again, what is done stays done).

`node tools/story/openingview.mjs --film assets/film/opening-1080.webm` tries all of this with the real arrival on a small page, two minutes.

What starts before the click: at the end of loading the page signs in and opens its connection; opening the server list
starts the ground where an online game begins; pointing at a server warms up its room.

## Every way in

| You | What happens |
|---|---|
| **First visit, Free roam** | Straight in at the front gates. Needs no server and never waits for one. |
| **First visit, Play online** | The server list. Picking one asks for an account; the name is checked while you type. Create, and you're joining that server. |
| **Back again** | Already signed in: pick a server and you're in, where you last were. |
| **Signing in on another computer** | The account's save is loaded, which starts the page again. It remembers the server you picked: the start button says "Join Asgard". The same save as this browser's needs no restart. |
| **A friend's link** | `?join=asgard` (silverwood, elysium, asgard, avalon, vaeloria). The start button says "Join Asgard". |
| **While the world is still loading** | The menu is there early. What you pick starts by itself once the town is built, with the film running meanwhile; **Back to menu** lets go of it. |
| **The connection drops** | You stay where you are and the chat says so. It tries at once, then every 1.4 to 5 s, and right away when the computer is online again. Whoever left meanwhile is gone when you're back. |
| **It stays down** | After 45 s you're at the server list, with the reason. Pick a server and you're back where you were. |
| **Main menu** | At once, also when the server isn't answering. Your place is kept, separately for solo and online. |
| **From one server to another, or to Free roam** | Out of the first one, then the same path. Out of the car, the plane or a passenger seat, on your feet, no deputies after you. |
| **The server is full** | It can't be picked. If it fills up just before your click, the list says so. |
| **Back, or it doesn't work** | The menu, with the reason next to the servers. It stays there until you do something. |

## How long anything may take

| Wait | Limit | Then |
|---|---|---|
| Joining a room | 12 s (one connection gets 5.5 s, then a fresh one is tried) | the server list and the reason |
| Who you are (a returning visit) | 8 s | the same |
| The ground where you'll stand | 12 s, then 6 s for the front gates | the front gates, and a message |
| Your own look | 2.5 s | in anyway; it's put on when it arrives |
| The first frames | 2.5 s | in anyway |
| The film before the game | its story is told at 56 s; 62 s at the very most | in anyway |
| Another player's look | 2.5 s | a stand-in until it's there |
| Player counts in the list | 6 s | "The game server isn't answering. Trying again…" |
| Leaving a room | none: it goes on in the background | |
| A jump across the map (travel menu) | 20 s | back where you were, and a message |

Time in a background tab doesn't count for the ground: the browser slows the page down there.

A trap worth knowing: a browser opens one WebSocket to a server at a time, and nakama-js doesn't close one that is still
connecting. A stuck one therefore blocked every later try for minutes. `dropSocket` in `src/online/net-nakama.js` closes it itself.

## Numbers

Menus and network with a made-up world (`joining.mjs`), from the click, in milliseconds. "Slow line" is 300 ms each way.

| | Before (60 ms) | Now (60 ms) | Now (slow line) |
|---|---|---|---|
| Play online to a list you can pick from | 502 | 428 | 1,304 |
| Create account to in the room | 1,355 | 1,330 | 6,157 |
| Create account to control | 1,357 | 1,587 | 6,418 |
| Server click to control, signed in, a moment after the menu opens | 262 | 492 | 3,356 |
| Server click to control, signed in, at once | 733 | 1,149 | 5,664 |
| Free roam to control, no server | 223 | 314 | 317 |
| Three seconds of building where you'll stand, to control | 269, **into an unbuilt place** | 3,284, covered | 3,315, covered |
| Main menu, and in again | 133, 258 | 7, 500 | 38, 1,459 |
| Main menu, server silent | 10,030 | 21 | 26 |
| A server that never answers | **stuck, over 40 s, and the next click too** | 11,985 to the menu and the reason, next click 620 | 11,974, next click 3,489 |
| Line back, to in the room again | 3,022 (players who left stayed drawn) | 2,269 | 4,178 |

The quarter second more before control is on purpose: the cover's fade and the first frames drawn behind it. The old code gave
control on the first frame, before there was anything to see.

The old code was tried on 18 of the 19 cases, and 12 did not hold: no way back out of a join, a silent server, a place not built in time, an exact spot
somebody already stood on, being seen first at the wrong place, a link to a server, signing in from the server list, and others. All 19 hold now, on both lines.


## Testing it

```bash
node tools/net/joining.mjs                 # the menus, the network, two or more players: 19 cases, 45 seconds, 2.6 GB (--at-once 3: 73 seconds, less)
node tools/net/joining.mjs --lat 300       # the same on a slow line: 80 seconds (--at-once 3: 169)
node tools/net/joining.mjs --only dropped,silent --log --all
node tools/net/arrival.mjs --shots         # the real game, frame by frame, with pictures: minutes, 6 to 10 GB
```

- `joining.mjs` needs nothing else running: it starts the real server module in memory (`server/nakama/devserver.mjs`)
  for each case, behind a line that can be slow, silent or cut (`lab.mjs`), and puts a made-up world behind the game's own menus and
  network code (`joining.page.js`).
- `arrival.mjs` loads the whole town once and goes in again and again: new, back again, Free roam, far out in the county, and saved
  places nobody can stand in (inside a building, in a road, in a parked car, in a lake). It checks where the player stands and when they
  could see and move. `--from <commit>` measures older code.
- In the console, every arrival writes its times: `[arrive] online: built …, placed …, seen …, control …`.
