# Poway Automobile Online

Browser game (three.js 0.160 from jsDelivr, pinned with SRI) with online play over Firebase Realtime Database.
README.md covers running, the emulators and the Firebase setup.

- Run: `python3 -m http.server 8642`, open http://localhost:8642/ (`file://` won't load the scripts). Add `?emu=1` to
  use the local Firebase emulators (`npx firebase emulators:start --only auth,database --project demo-pw-auto-online`).
- This repo is public. Never commit personal information: real names, home addresses or house coordinates, school
  schedules tied to a person, machine names, IP addresses, local paths, or credentials. The Firebase web config is
  public by design; service-account keys and CI tokens are not.
- `poway-data.js` is generated data; don't regenerate it by hand.
- World check: `node tools/worldcheck/run.mjs` loads the game headless and reports overlapping layers, road ledges and
  kinks, ground vs collision, spikes, buildings, misplaced plants and blur (usage in its header; `--repl` to probe).
- Road check: `node tools/world/roadcheck.mjs` checks every road's lanes, paint, medians and signs in Node in about ten seconds,
  and draws plans from above (usage in its header). Road data: `data/roads.json`, made by `tools/world/roadlanes.py`.
  After changing road geometry run it with `--bare --write`: it finds the bits of bare ground junctions leave and paves them
  (`data/medians.json`).
- Quick looks, about a minute each instead of ten for the whole game: `node tools/world/streetview.mjs` draws one place's streets,
  `node tools/nature/natureview.mjs` trees, turf and a pond, `node tools/world/roomview.mjs` the shops' rooms, `node tools/world/matview.mjs` lamps, materials and a car by any light, all with the game's own code (usage in their headers).
- Guns and ranges: `node tools/guns/pagetest.mjs` runs the page's own gun code in Node (half a minute), `ranges.mjs` shoots at everything on both ranges, `combos.mjs` tries every mix of parts, `shadercheck.mjs` compiles
  every shader without a browser, `gunview.mjs` and `rangeview.mjs` photograph them (usage in their headers).
- Gunfire on a stage, the page's own gun code with its shaders in Node: `node tools/guns/playgl.mjs --quick` (12 s, 1 GB; `--only flash,walls,ground,close,car,police,room,drive,thrown,soot,rate`; without `--quick` in the game's own light, about 3 GB). `struck.mjs`: every round against a car's panels; `shoptest.mjs`: the gun shops' business and the person behind the counter; `countertest.mjs --dom DIR`: every button at the counter (wants jsdom); `walltest.mjs`: what hangs on the wall; `floors.mjs`: body, feet, camera, keeper and others on the floor of all four shops and both ranges, and nothing there you walk through (20 s); `shopgl.mjs --quick`: the four shops' insides drawn in Node, 25 s and 1 GB; `rangegl.mjs --quick`: the indoor range the same way, 12 s; `tools/audio/heard.mjs`: a shot outdoors, indoors and far off, in numbers.
- Bare ground and landforms in Node, the game's own renderer, 15 s and 2 GB: `node tools/nature/earthgl.mjs` (a dirt lot, a road's edge; `--forms mounds,steps,slip,bar,spoil`). In the running game: `tools/world/landview.js`.
- A soccer ball with real physics (O in the game, `src/world/ball.js`) tests what you bump into: `node tools/worldcheck/onstreet.mjs --balls 60 --part 1/12` rolls it down every street in Node (`--at x,z,120` one place), `tools/worldcheck/balls.js` drops it in the running game against what is drawn.
  With `--double --cut` it finds ground lying over streets and draws a section there; `--at 'x,z,r x,z,r'` takes many places. What is known to be wrong on the map, why, and what was fixed: `docs/faults.md` (add to it).
- People who can be hurt and talked to (`src/harm`, `src/folk`): `node tools/harm/pagetest.mjs body|street` runs the page's own code with real bodies (20 s, under 1 GB), `node tools/harm/harmgl.mjs --light --out DIR` draws wounds, zones and blood in the game's light, `node tools/folk/talktest.mjs` reads thousands of conversations (2 s). In the running game: `tools/harm/live.js` lays seven scenes on one sheet (`pagetest.mjs live` plays them in Node first).
- Pictures without a browser, about twenty seconds each and any number at once: `tools/world/softshot.mjs` (a library; its header shows how) draws what a module
  builds with the real textures, the grown trees, turf, sun shadows and a simple sky. Never show flat-coloured pictures of the game's things.
- A stretch of street with its banks, retaining walls and railings in the game's light, 16 s and 2 GB: `node tools/world/streetsoft.mjs --at x,z,60 --out DIR name:x,z,up,tx,tz,ty,hour` (no houses, trees or cars; the land comes from the last `onstreet.mjs` run).
- The game's own renderer in Node, no browser, half a minute: `node tools/nature/lawngl.mjs` draws a kept front lawn, `node tools/world/towns/ringgl.mjs PLACE` a place of the towns round Poway by day or night
  (usage in their headers; `--walk` opens its shops and halls). About 2 GB each: one at a time.
- Every building's door and room (`src/world/anydoor.js`; how to hand over one made by hand: `docs/interiors.md`; every named place and how far it is: `docs/places.md`): `node tools/world/places.mjs` counts them, `--walk church,flat 3` walks into them, `--write` makes the list again; `tools/world/roomgl.mjs` draws a room, `tools/world/errandcheck.mjs` tries everything that can be done in one; `tools/world/doorwalk.js` walks through doors in the running game (usage in its header).
- Insides of the ring's towns: `node tools/world/towns/ringinside.mjs [REGEX] [--part 0/9]` walks into every shop and office hall in Node, rides the elevators and says what's in the way; `'^library$' --town old-poway` a public building's rooms, from every side (`docs/interiors.md`: which places can be entered, and what they were measured from). A fence a tree has broken: `tools/towns/brokenview.mjs`.
- A real block, streets, houses, yards and what has piled up in them, in the game's own shaders without a browser, about a minute: `node tools/towns/blockgl.mjs --at x,z,55 --busy 3 name=-1,0,14,1.7` (usage in its header; about 3 GB, one at a time).
- The hills' gullies are baked: after roads or buildings change, `node tools/world/erode.mjs` (three and a half minutes; `--try` for one window).
- Online state: `src/online/net.js` (database), `src/online/remote.js` (other players as Peds), `database.rules.json`
  (who may write what). Change the rules and the client together, and test with two emulator clients.
- Getting into the game (menus, joining, where you arrive): `docs/joining.md`. After touching the menus, `src/online/` or `src/arrival.js` run
  `node tools/net/joining.mjs` (two or more players on a scratch server, 45 s; `--lat 300` for a slow line). `node tools/net/arrival.mjs --shots` does it in the real game.
- `.gitattributes` enforces LF.
- The look is written down in `STYLE.md` (grade, UI theme, palette, type, world rules): follow it, and change that
  file before changing the look. Every shipped update bumps `src/version.js` and gets a `CHANGELOG.md` entry
  (minor per day of updates, patch per deploy).
