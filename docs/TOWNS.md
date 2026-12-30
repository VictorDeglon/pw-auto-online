# The towns: how each place gets built

The map is split between a few builders so that every town ends up with its own buildings, planting and landmarks. This
page is what they share. `docs/ZONES.md` says what stands where and holds the checklist; `STYLE.md` is the look.

## Who has what

| File | Places | Leads on (the part of the craft it works out for everybody) |
|---|---|---|
| (shared files) | Poway High and Espola Road; ground, rock, roads, rooms, lamps, trees | the base every town stands on |
| `src/world/towns/espola.js` | the houses round Poway High and along Espola Road (built as the tracts' are) | |
| `src/world/towns/old-poway.js` | Old Poway, Midland Road, Poway Road: zones 2, 3, 4 | shopfronts, signs, street furniture, small old timber buildings |
| `src/world/towns/tracts.js` | Twin Peaks, Tierra Bonita, Rolling Hills, Arbolitos, Garden Road: zones 5, 6, 7 | houses from parts, yards, garages, fences, what 60 years do to a tract home |
| `src/world/towns/north.js` | Green Valley, North Poway, Old Coach, Lake Poway, Mount Woodson, High Valley, Sycamore Canyon; the back country to Julian: zones 8 to 11, 13 | wild land: plants by slope and water, outcrops, trails, ranches, creeks |
| `src/world/towns/ring.js` | Business Park, Rancho Bernardo, Carmel Mountain, Sabre Springs, Peñasquitos, Scripps Ranch, 4S Ranch and the other planned towns: zones 12, 14 | tile-roofed planned streets, slopes and medians, tilt-ups, offices, malls |
| `src/world/towns/coast.js` | Oceanside to Imperial Beach, Rancho Santa Fe, Coronado | sea, sand, bluffs, piers, beach cottages, coastal fog and light |
| `src/world/towns/airport.js` | San Diego International: the field, both terminals, their streets and curbs ([airport.md](airport.md)) | crowds that follow a timetable, halls with shops, an apron and its aircraft |
| `src/world/towns/city.js` | downtown, the old streetcar neighbourhoods, the South Bay, the inland cities | tall buildings, murals, dense streets, the night |

## Rules

1. **Work in your own file(s).** `src/world/towns/<yours>.js`, and more under `src/world/towns/<yours>/`; data in `data/towns/<yours>/`,
   pictures and models in `assets/towns/<yours>/`. The head of `src/world/towns/index.js` lists every hook. A change to a shared file
   (`index.html`, `src/world/*.js`, `src/nature/*`) is asked for in the notes folder, not made: two people in one shared file lose each other's work.
2. **Reference first, then build.** Public photos, aerials and maps of the real place, their pages listed with licence. Then how the big open-world
   games make that kind of thing (talks, papers, breakdowns), one idea at a time, written down in the notes with the link: what is taken, what a
   browser can't do and what stands in for it. Never assets, maps, textures or code out of a commercial game.
3. **Hero places before filler.** Three to six places a person from there would look for, modelled properly; then rules that make the rest of the
   town right by itself (`look`, `plan`, `plants`), so no street is left as it was.
4. **Closed, joined, weighted.** No open backs, no floating or sunk parts, no two faces in one plane, soft corners on anything you can walk up to
   (a bevel or a rounded edge that catches light), smooth curves by angle and size, not by a fixed count of sides.
5. **Nothing is plain.** Every surface has a scanned or drawn material with its grain; metal and plastic carry light scratches, dust and dried
   water marks where they would; walls stain under sills and at the foot; cracks are dark inside and have depth; plants and dirt meet the wall.
   Vary by the piece. Never a flat colour, never a placeholder.
6. **Lights are things.** A lamp has a bulb, a holder and a shade, and lights what is near it. Every screen glows and shows something believable.
7. **Signs, murals, shop names are original.** No real makers' or shops' marks. Real place and street names are fine.
8. **Public repo.** No real people's names, home addresses or house coordinates, school timetables, machine names, addresses of machines, local paths
   or credentials, in code, docs, commits or picture names.
9. **What stops you is what you see.** `solid()` for everything you can't walk through; stairs, ramps and floors that carry you.
10. **Budget.** A place: one mesh a material, at most about 12 draws and 150,000 triangles close by for a hero place, a fraction of it past 80 m, nothing past `r`;
    textures through the shared kit. No frame rate is claimed: this machine has no graphics card.
11. **Say what is so.** Built, seen (and where), measured, not checked. A box in `ZONES.md` is ticked only after looking at the place in the running game.

## Looking at it

- `node tools/world/townsoft.mjs <town>/<place> --out DIR name:px,py,pz,tx,ty,tz[,hour[,fov]] ...`: two seconds, no browser: forms, sizes, colours, sun; prints triangles, draws, what floats.
- `node tools/world/matview.mjs --town <town>/<place> --out DIR name:...`: the real materials, sky, glow, any hour, rain; about a minute, one browser.
- `node tools/world/streetview.mjs`, `tools/nature/natureview.mjs`, `tools/world/roomview.mjs`: streets, plants, rooms by themselves.
- The whole game takes about ten minutes to load without a graphics card: gather everything you want to see into one run.

One browser at a time on the shared machine, at low priority, and never beside the scheduled world check: the notes folder has a script that waits its turn.
