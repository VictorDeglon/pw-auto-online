# Style: how Poway Automobile Online looks

This is the art direction. Keep to it: don't revert a look that's written down here without changing this file first.
The version history is in `CHANGELOG.md`.

## The feel

A crime drama shot in a desert town at golden hour, crossed with a car game: **worn down, but it feels like home.**
Real Poway, at real scale, in sun-baked colour. Nothing toy-like, nothing plastic, nothing perfectly clean.

## Colour

- **Sharp and saturated.** The picture is crisp to the last leaf and full of colour, like a good photo on a clear October afternoon. What it must never
  be: white, milky, hazy up close, or soft. If a picture looks washed out, the light is wrong before the grade is
- **The light has two colours.** The sun is warm (about 4900 K at noon, amber when it's low) and the shade is blue: it is lit by the sky, and by
  what the sun bounces off walls and ground beside it. A white wall is cream in the sun and pale blue in the shade; next to terracotta its shade is
  orange. The sky light keeps half of its own colour (`ENV.sat` in `src/skyenv.js`): shaded concrete is a cool grey, never navy. All the numbers for the hour and the weather: `src/daylight.js`
- **The sun does the work:** a sunlit wall is about four times as bright as the same wall in shade, so everything has a lit side and a dark side, and
  you can still see into the dark side: shade is a colour, never a black hole. The eye adaptation holds the picture together
- **Shadows** (`src/cascades.js`; Medium and up): crisp where a thing stands and softer the further they fall. Poles, wires' posts, signs and people
  all throw one. The sun comes through a crown in round spots
- **The grade** (`src/post.js`, the realistic look's composite, `uGrade`):
  - colour up by about a third where it is dull, by a seventh in the sky, and hardly at all where a warm colour is strong already: paint and plants
    sing, but wood, terracotta and skin stay the colour they are (measured against photographs: they had come out twice as strong as real)
  - highlights a little amber by hue (warm things only: the sky stays blue), shadows a little blue, black near black
  - the grade itself leaves green alone (a hair toward olive, never lime); how dry a plant is comes from the plant (Dry country, below)
  - a filmic S-curve (0.28), no bleach; grain so faint you have to look for it (0.006); a light vignette
- **Poway's own light is a soft, warm gold, at every hour of the day, not only at the golden one.** The sun comes through dry, dusty air and off tan ground,
  so nothing it falls on is neutral grey or white. Measured in a daylight photograph of Twin Peaks and its tracts from the hill above
  (middle values on screen; red over blue in brackets):
  - a sunlit cream wall (248, 225, 204) [1.22]; asphalt in the sun (139, 134, 121) [1.15]; a clay roof (214, 166, 136) [1.57]; a wall in the shade
    (100, 87, 83) [1.20]
  - dry grass on the slopes (191, 146, 108) to (201, 158, 126) [1.6 to 1.8]
  - lawn between olive (127, 124, 79) and, watered in a park, warm green (125, 152, 69) [1.6 to 1.8]; trees a dusty grey-green (77, 82, 68)
  - **How:** the light is the shared one: its sun is warm, and the ground it falls on throws it back on walls in the shade, so they are warm too, while a road in the
    shade sees only sky and stays neutral. Three things are Poway's: a thin band of gold dust low in the sky and in the distance (overhead the sky keeps its
    strong blue), turf with dust in its green, and by day a deepest shade that is about a third more open, because the film curve's toe closes it blue first and a third of the
    shade had no blue left at all: leaves in the shade are a deep, rich green, never black-green or brown. **Its colour stays:** a tenth less, no more. Taking
    out as much as the photograph's dull trees ask for made the whole picture grey.
    It is a hue, not a veil: nothing the sun is on gets paler or softer for it, white trim stays the lightest thing in the picture, black stays near black.
    It gives way at night, and at dusk to the golden hour's own amber.
  - **House paint** in the tracts is cream, sand, butter, peach, tan and dusty sage. Greys lean to stone, blues to dust; no paint is a cold white.
- **Edges** (`src/post.js`, the last pass): smoothed along their length only, then sharpened by contrast (what is flat stays quiet, what is fine gets
  crisp). Nothing is blurred to hide a jag
- **Rays** (`src/rays.js`; Medium and up): from every point of the picture rays are cast through what the camera sees:
  - all round, for how much sky it can see and what colour the things in the way are: corners, eaves and the undersides of cars go dark, and a red
    car reddens the kerb beside it
  - toward the sun, for the thin contact shadow no map is fine enough for: under a kerb's nose, a wiper, a door handle, a leaf on the ground
  - along the mirror, on whatever is smooth (wet asphalt, glass, polished floors, still water): it shows the street that is there, lamps and all.
    It comes in slowly as a road gets wetter, and what is rough shows only what is close to it: damp asphalt is never a pane of glass, dry asphalt mirrors nothing
- **Contact shade** (`src/rays.js`; Medium and up): corners, reveals, under cars, eaves
  and bushes go dark. It takes away sky light, not sun, so a sunlit face keeps about half of it; and light bounces
  between coloured surfaces, so a crease in a terracotta wall goes deep terracotta, never grey.
- **The day sky is a strong blue**, checked against photos of Lake Poway: about (80-105, 135-150, 200-225) on screen overhead,
  easing to a paler blue (155, 190, 220) at the horizon, never grey-white. On a clear day the high cirrus is a few thin
  streaks, not a veil. The lights keep their own, slightly paler sky colour.
- **Light shafts:** from the sun's bright pixels, 28 steps, warm (1, 0.82, 0.58). They fade off screen, at sunset,
  under cloud and at night. Half strength where there's light in the air (below).
- **Depth of field** (High and Ultra): the far field only. Sharp out to three times what you look at (never nearer
  than 70 m), a little soft from there to about six times that: a lens, not a haze, and never in front of you. The
  garage and dealer views focus on the car and let the lot behind go soft, like a car ad.
- **Light in the air** (`src/volumetrics.js`; Medium and up): a mist lying over the land round you, lit by the sun
  only where the shadow map lets it through, so beams stream between trunks, under branches, past roofs and off
  ridges from any angle, glowing toward a low sun (a forward lobe, g 0.7, 0.82 at golden hour) and pale with the
  sky's light in the shade. It pools low (thinning over ~30 m above the ground round you; ~75 m on a misty dawn) and
  drifts with the wind in slow patches (inland on the sea breeze, out to sea on a Santa Ana). How much, by the hour
  and the weather: thickest on a dawn with the marine layer (burnt off by nine), gold at golden hour, faint at a clear
  noon, heavy in fog and rain, dusty on a Santa Ana; under cloud the beams go and the mist stays. By night the moon
  lights it, faintly. It reaches 120 m on Medium and 230 m on High and Ultra (the far shadow cascade).
- **One look, five budgets:** every preset shows the same world in the same light: the same sky, sun, haze, film curve and colour, the same far hills. What a slower computer gives
  up is how much and how fine, never the mood: fewer people and cars, less grass, smaller textures, fewer steps in the clouds. On Potato and Low the shade comes from one soft shadow map of what
  stands still, and people and cars throw a plain soft shadow of their own; the sky's light comes from two colours, and only paint, glass and water mirror it.
- **Distance** (`src/atmos.js`): the air is part of the picture, and each weather has its own. The first fifty metres or so are always
  crisp; behind them every ridge is a step paler and bluer than the one before, never one flat grey, and never a wall. *Clear:* four or five
  separate ridges, the last a blue-grey shape. *Dawn:* mist lies in the low ground, ten or fifteen metres deep, in drifting banks with roofs and treetops
  standing out of it. *Golden hour:* the haze glows amber on the sun's side and stays blue on the other. *Marine layer:* a deck of cloud cuts the hilltops off
  and the street below is grey, soft and clear for a few hundred metres. *Rain:* slate blue, in curtains that cross the hills. *Santa Ana:* hard clear light
  over torn, low tan dust. The land never ends where the streets do: past the end of the view the county goes on
  for 15 km (`src/world/farland.js`), Black Mountain, Palomar and the backcountry ridges standing one behind another, each a little nearer the sky's own colour.
- **Night:** the town's own light carries it. The sky's fill is about a third of the day's and the moon is a faint
  blue-white key (brighter the fuller it is), so headlight pools, street lamps and lit windows are what you see by.
  Windows light by the hour (`LIT_H` in index.html): about 60% of homes' in the evening, fewer from half past ten, a
  few night owls at three, the early risers from five; shops 85% until nine, then a quarter with a light left on. Lit
  rooms are bright enough to bloom. The far proxies (past `LOD_BLD`) carry the same windows on a grid of 3.2 m bays
  and 3 m floors, so a hillside of houses twinkles instead of glowing white.
- **Lamps are lamps** (`src/post.js`, `src/nightlights.js`, `src/world/roommat.js`): every light you can see has a bulb, a tube or a
  lens in it that is far brighter than what it lights, and the eye does the rest:
  - bloom belongs to lights: only what is brighter than white glows (a bulb, a lens, a tail lamp, neon, a lit sign, the sun on chrome or water), in its
    own colour, tight round the source with a wide faint skirt, by day as by night. It never lies over the rest of the picture as a veil: a wall, a cloud
    or a white car doesn't bloom. What's many times brighter also throws a short six-pointed star, a little coloured at its tips
  - street lamps are four kinds, a street at a time: white LED (4000 K) with separate diodes, amber sodium cobra heads, long low-pressure
    boxes, and caged globes on iron posts in the old quarters. Their glass is looked through: by day you can read the bulb, its arc and its
    wire; by night the arc is a thin white-hot core and the glass only glows, never a white plate. They don't come on
    together: each strikes when its own cell says it's dark, stutters, and warms up over some seconds, sodium from a dull pink.
    About one in fifty is failing and cycles. The light they throw does what the bulb does. A few moths at each on warm nights
  - indoors: clear bulbs with a filament you can see, frosted ones, tubes behind their lens, neon in bent glass. Neon hums (a few
    percent) and now and then stutters; in a run-down shop one panel in fifteen or so flickers. Fires move. Everything else is steady: a
    light that moves must have a reason
  - a lamp is modelled as it's made (`src/world/lampwork.js`, `src/world/roomlamps.js`): a canopy or a base plate with its screws, an arm that is
    bent and not jointed, a socket, a shade enamelled white inside with a rolled rim, a bulb with its filament. Never a box with a bright side
  - a house has the lantern its style calls for: a coach lantern on ranch and estate fronts, hammered amber glass on Spanish ones, a straight
    up-and-down tube on modern ones, a barn shade on cottages; a caged jar at side doors. Shops have goosenecks over a painted sign, bronze
    packs over loading doors, the school caged jars by its doors and banks of floodlights that light the grass (they multiply what's there: a
    chalk line stays a chalk line). One house lamp in six is off, one in thirty flickers
  - filaments are warm (2700 K), packs and floodlights cold; a lamp you can walk up to throws its own light on its wall
  - in the towns round Poway the eight nearest lamps are real lights on the buildings (`src/world/towns/ring/lamplight.js`): plaster shows its trowel marks
    and tile its joints under them, moon or no moon. Light painted on is added to a surface, never multiplied with it: five times nothing is dark
- **Everything has been used** (`src/patina.js`; indoors `src/world/roommat.js`): no surface is one flat colour. Every material carries a layer
  scanned from real ones: fine grain, hairline scratches, dust with lint in it, finger marks, what rain has run down, and soil splashed a hand or two up whatever stands in the street. How much depends on what it is:
  brushed steel shows its lines, car paint only hairlines when the sun is near them, galvanised poles their streaks, rubber and stone almost nothing
  but grain. Dust lies on what faces up, scratches change the shine more than the colour, and none of it can be read as a pattern from two metres
  - rain wets it: a film on what faces up, beads on upright metal and glass, dark soaked patches on plaster, wood and concrete
  - cracks are hairlines, pale in plaster, grey in concrete, few: one or two to a wall. Black scribbles are wrong
- **Curved panels are curved** (`src/smooth.js`): a car's door reflects as one sheet; its triangles never show.
- **Leaves let light through:** a leaf lit from behind glows yellow-green, most where you look toward the sun (or a
  street lamp) through it, and only where its light isn't shaded (per light, after the shadow:
  `RE_Direct_Leaf` in `src/nature/vegetation.js`); the whole crown passes on a soft glow toward a low sun, and the far
  stand-ins' thin edges glow the same way. Looking into a golden-hour sun, trees are dark crowns with lit rims.
- **Dust** (`src/fx/dust.js`): forward-scattered motes. Most visible looking into the sun, thicker over dirt than
  lawns, none in rain or at night.
- **Dry country:** it has not rained for months, and it shows everywhere. Leaves are olive, khaki and grey-green with dust on them, never lime; shrubs carry straw
  and rust; yards are half straw, and only a watered park or a fairway still reads green (a tired one). The wind is always up a little and comes in gusts you can
  watch cross a field. It lifts dust (`src/fx/blowdust.js`): low torn sheets running over bare ground and on across the road, a dust devil now and then far out in
  the open, a cloud behind any wheel that leaves the pavement. Sheets are thin (you always see the ground through them), lie low, glow against the sun, and are
  gone in the wet. Dust is a thing in the air, never a veil over the picture: the hills stay sharp behind it.
- **Sharp all the way:** no depth of field in play. Only the showroom softens what is behind the car.
- **World palette:** stucco creams and tans, terracotta and concrete tile, grey sidewalks, mid-grey sun-bleached
  asphalt (darker down the middle of each lane where the oil drips, paler and smoother in the wheel tracks, dusty along the
  gutters; cracks are black but few, long ones with quiet stretches between, never a web over the whole street), golden wild oats, olive chaparral, tan decomposed granite, warm granite boulders. Wild ground is never
  blue-grey (`src/nature/ground.js` warms it). Jacarandas are in leaf, not purple, except in late spring.
- **Groves:** the old avocado and citrus blocks between the houses stand in rows, traced from the aerial photo
  (`src/world/groves.js`): dark, low, leaves hanging to the ground; an unwatered one has gaps and grey, half-bare trees.
  No wild scrub grows inside a block: its floor is deep leaf litter with raked soil showing through.
- **Road banks:** where a main road was cut in or built up, the slope is planted (`src/nature/banks.js`): ice plant and
  gazania in long drifts by the houses, sagebrush, buckwheat and a yucca on the sunny faces, taller green shrubs on the
  shaded ones. A planting runs on for thirty metres or so before it changes. Flat verges are left to weeds.
- **Woods:** where the photo shows closed canopy the trees stand crown to crown (`tools/nature/canopy.py` finds the ones the
  tree survey missed), in stands of mostly one kind: gums along the old roads, live oaks in the draws and on the hills.
- **Long drives:** a house that stands far back has a drive all the way to its street or lane (`src/world/longdrives.js`):
  one car wide, round houses, pools and steep ground, square onto the road, its mailbox at the end. Never a slab that stops
  in the brush. Fences, trails and street walls open where a drive goes through.
- **Trees and what people built** (`src/world/treeways.js`): a tree never stands through a fence, a wall or a roof. Where one grew in a fence line
  the fence gave way: torn right up to the bark, never sawn, the gap no wider than the trunk needed. Broken ends show pale, splintered wood; some boards
  hang or are bent out, vinyl is cracked to points, blocks show their hollows and a bent bar, and what broke off lies in the grass (`src/world/brokenfence.js`).
  The trunk stands in the break, planted well into the ground. A crown beside a building is fitted to the room there is: turned, set smaller, or left out.
- **Kept lawns** (`src/nature/kept.js`): Rancho Bernardo waters, feeds and mows. Its lawns are thick tall fescue, a deep green (never lime), cut level,
  with the mower's passes in them and a spade's cut along every walk, drive and bed: a dark finger-wide trench, then grass. No clover, no worn
  patches, no dry edges; one blade in a hundred has gone to straw. The rest of the map keeps the dry lawns described below.
- **Trails that are really there** (`src/world/trails.js`) run where they run in life: Espola Road's is decomposed granite on
  the west side behind a lodge-pole fence. Elsewhere country roads get one by chance.
- **Trail markers:** a squared timber post where each trail meets a street, a rider, a walker and a bicycle cut in it.
- **Bark:** each patch has one tone (its red, green and blue move together). Blue gum is cream and blue-grey with long
  brown ribbons hanging on; sycamore is tan and grey plates on chalk white. No seam goes round a trunk.
- **Chain link** is thin wire you see through: blended, never cut out, and it casts no shadow of its own.
- **A tree belongs to its spot** (`src/nature/skirts.js`): near you, roots run out from the foot of an old trunk and sink into the soil; its own
  leaves lie round it, folded and curled, in its own colours and the month's, with twigs; the soil is darker against the bark; grass thins
  under the crown and stands unmown in a ring at the trunk. In a paved place it has a well of mulch instead. Lichen grows on the north side of rough bark.
- **Wind has one direction and one gust** (`GUST_GLSL`, `WIND_GLSL` in `vegetation.js`): it crosses the land as a wave, and grass, brush and
  trees answer the same one. A trunk leans a little downwind, limbs sway each at their own pace, leaves flutter. On a calm day only the leaves
  move; in a storm the limbs do. Nothing swings like a pendulum.
- **More kinds:** willows hang over ponds, arroyo willow fills the washes, white birch and crape myrtle stand in yards and in town, and
  young trees are saplings tied to two stakes. Birch, crape myrtle and sycamore turn and thin out by the month; oak, olive, gum, pepper and citrus never do.
- **Trees, leaf by leaf:** the broadleaf trees (olive, coast live oak, scrub oak, lemon and orange, young street trees,
  jacaranda, California pepper, blue gum, western sycamore) are grown limb by limb (`crown` in
  `src/nature/proctrees.js`): trunk, limbs, branches and twigs out to the skin of a lobed crown, and on the twigs sprays
  of real-size scanned leaves (or compound leaves built from their leaflets), every leaf its own shape with sky between,
  so the limbs show through. Close by you never see a spray from its edge, where its picture is drawn out into streaks: it thins and goes, and the ones that face you are the bush. A crown is nearly black inside and bright only at its sunny top and rim (in a photo half of a tree is in
  its own shade). Each species has its habit: an
  olive's silver-grey leaves on a gnarled, often many-stemmed trunk; a live oak low and wider than it's tall, dark;
  a pepper tree's curtain of hanging twigs with pink berries in winter; a gum's open clumps of hanging leaves high on a
  pale trunk; a sycamore's big lobed leaves going over to tan in winter; citrus dense and dark with fruit. Palms,
  Italian cypress, bottlebrush, yucca, prickly pear and the chaparral are real models (Sketchfab's PlantCatalog and
  others, `assets/nature/CREDITS.md`); pines are grown in code. Palms stand at their species' height.

## UI (`src/ui/sunset.css`, `src/ui/palette.js`, `src/ui/icons.js`)

Golden hour over Poway, seen through smoked glass. The sunset art and the town carry the drama; the interface is quiet,
dark glass and warm type, and it gets out of the way while you play. The western comes through in the type and the
horizon line, not in leather, wood, badges or emoji.

- **Quiet and segmented.** Every screen is built from segments: plain blocks that hold one thing each, so the eye
  reads the layout before the words.
  - **Embedded, not floating.** Three depths, all flat colour: the **plate** (plum glass: dusk over night), **wells**
    set into it (darker night, a soft inner shadow under the top edge and a faint bone lip along the bottom, 10 px
    corners), and **keys** (buttons, and the chosen tab, row or option) raised a hair out of their well: dusk with a
    light top edge. Rows in a well share their edges, split by bone hairlines at about 6%, never gaps; groups are
    separate wells 16–20 px apart, each with a small dust caption above it. Nothing has a drop shadow lifting it off
    the plate, and nothing floats as a card on its own.
  - **Pressing pushes in:** a key pressed goes into its well (an inner shadow and 1 px down), at once.
  - **One voice at a time:** one heading per screen, one accent at most, the rest bone and dust. Secondary lines
    (what an entry does, a price, a count) are dust and smaller, and a list shows them only where you'd choose by them.
  - **Small type:** headings 26 px, rows 17 px, body 15 px, captions 11 px tracked caps. Nothing shouts.
  - **The chosen thing is raised, not lit:** the selected row, tab or option is a key (dusk, light top edge) with bone
    type; hover is a faint bone wash. Ember marks only what's on or yours (a toggle that's on, the primary action, your own name).
  - **Less on screen:** taglines, attributions and rarely used actions live one level down (Credits, Settings), not on
    the menu.
  - **Few words:** a label is a word or two ("Voices", "Clean chat", "New game"). No line explaining a setting, a
    screen or a preset unless getting it wrong costs you something (resetting a save). No subtitles under headings.
    A row's right side holds a value (a count, a preset, a key), not a description. Long reading (the story, the
    crimes, how to play) sits behind its own tab in the pause card, one tab at a time.

- **Palette: nine colours, and nothing else.** Every colour the interface draws (CSS, SVG, the canvas maps, toasts,
  badges) is one of these, at full strength or with transparency:

  | Name | Hex | Job |
  |---|---|---|
  | night | `#1a1220` | plum-black glass, scrims, shadows (the interface has no black) |
  | dusk | `#3a2338` | raised surfaces, tracks, empty bars |
  | bone | `#f5e9d3` | text, icons, hairlines (the interface has no white) |
  | dust | `#b9a48c` | secondary text, places on the maps, what's off or locked |
  | ember | `#ff7a2e` | the one accent: what you act on, what's yours, what's on |
  | flare | `#ffc46b` | what's chosen or focused, highlights, the objective |
  | cash | `#9bd16e` | money coming in, success; nothing else is green |
  | blood | `#e5483b` | damage, danger, wanted, failure, errors |
  | siren | `#5b8cff` | the police and nothing else |

  Transparency steps in use: hairlines bone 12% and 22%, washes ember 10%, glass night 72–88%, scrims night 55–90%.
  Achievement tiers are dust, bone, flare and ember (bronze, silver, gold, top). Radio stations, map places and
  categories are told apart by name and icon, not by a colour each.
- **Where colours live:** `src/ui/sunset.css` `:root` is the only place a UI colour is written as a value (each as
  `--name` and `--name-rgb`). CSS uses `var(--name)` or `rgb(var(--name-rgb) / .5)`; JavaScript that draws (canvas,
  SVG strings) uses `src/ui/palette.js`. `node tools/ui/palette-check.mjs` fails on any other colour in the interface.
  The world's own colours (paint, buildings, skin, sky, textures) aren't interface and aren't checked.
- **Type:**
  - **Mr Dafoe** (brush script) for the wordmark only: "Poway" over "AUTOMOBILE ONLINE"
  - **Barlow**, uppercase and widely tracked (about .3em), for the small captions the loading screen and the corners use;
    never as a label over every heading
  - **Barlow Condensed** for everything you read: headings in sentence case, buttons, lists, the HUD, the cheat sheet
    (no monospace)
  - **Anton** for numbers that must read at a glance (money, speed), with tabular figures
  - **Ultra** (slab poster) for WASTED and BUSTED only: the wanted-poster moment
- **Icons** (`src/ui/icons.js`): one drawn line set on a 24 px grid, 1.75 px stroke, round caps and joins, in
  `currentColor`, filled only for small dots and the lit wanted stars. The same paths draw on the canvas maps (`Path2D`). No emoji and no
  Unicode symbols as icons anywhere (no ★ ☠ 🔒 ⚡). Icons go where they help you scan (the maps, achievements, the
  wanted level, locks); notes, buttons and menus are words.
- **The horizon:** one ornament, a hairline running transparent to ember to flare to transparent, like the sun on the
  sea. It underlines the wordmark, tops a dialog and is the loading bar; nowhere else. Nothing else decorates: no coloured side bars, no glows, no gradients on text.
- **Panels are slabs, flush with the screen:** the menu is one full-height plate down the left edge, the nav rail and
  the open screen side by side in it, split by a groove (a dark line with a faint light line beside it). The pause
  card is the same slab; the garage, the gun shop and the car dealer are slabs down the right edge, what's for sale in the space left of
  them.
  Dialogs and fast travel are plates over a scrim, 12 px corners, their lists one well each. Talking to somebody is a plate without a scrim (People, below).
  **Buttons** are keys with 8 px corners: the primary action a solid ember key with night text, the rest dusk keys;
  menu entries are rows in a well; a row of actions (the pause card's) is a well holding its keys. **Tabs:** a
  segmented control, a well track with the chosen segment a key. **Inputs, toggle tracks and slider tracks** are
  small wells; a toggle that's on fills ember. **Settings:** one row per setting in grouped wells, the label left and
  the control right. **Long lists and grids** (servers, presets, achievements, people): cells sharing one well, split
  by hairlines; the chosen cell a key; filters as a segmented control.
- **Settings:** nine short sections behind one row of tabs (Graphics, Picture, World, People and cars, Camera and mouse, Sound, On screen, Time and weather, Progress), one section on
  screen at a time. Whatever has an amount is a slider from 1 to 10, and 5 is the game as this file describes it, marked by a notch on the track; whatever is there or not is a switch. A
  change shows at once (opened from a paused game, the menu steps aside while a slider moves, leaving that row and the world); the few that need a new load say so and bring up Apply. A row that does nothing right now is dimmed and says why. A new setting is one line in `src/settings.js`.
- **HUD: quiet until it matters, in segments.** On screen all the time: the minimap with its thin bone ring, and one
  small glass segment top right with the clock and money. Each other block (the wanted stars, the weapon, the street
  and the dash, the job or waypoint) is its own small segment that shows when it changes or applies, then fades:
  - the street name on a new street, for six seconds
  - the wanted stars only while you're wanted
  - the weapon when you switch, and while you carry a gun
  - money changes as a short cash or blood delta beside the total
  - no strip of key hints: the prompt for what's in front of you carries its key, and the full list is in Controls.
    New players get the key strip for their first three visits, fading after twenty seconds.
  - HUD segments are small inset gauges, as if set into the glass: night at about 66%, an inner shadow under the top
    edge, a faint lower lip, 8 px corners and small type; never outlined text
  - notes top left: night glass slips, the horizon on top in the note's tone (ember, cash, blood, siren); words only
  - your parked car (the one you last left the game in) carries a dust marker until you get back in: a small dust
    chevron with "Your car" and the distance, drawn over the world like the players' markers, and a dust car dot on
    the minimap. Dust, because it's yours but idle; it never competes with the objective's flare.
- **Motion and response:** pressing anything shows at once (under 80 ms); hover eases in 120 ms; screens, dialogs,
  panes and notes come in over 200 ms (fade and an 8 px rise or slide) and leave over 140 ms; ease-out
  (`--ease`), never a bounce, spin or overshoot. The one authored moment is an achievement: the horizon draws across
  and the emblem fades up. The loading art's slow push stays. Everything honours `prefers-reduced-motion`.
- **Arriving: the HUD comes together out of sand** (`src/ui/sand.js`), once each time you enter a game, in 1.4 s: grains in the hills' tan blow in from the side of the
  screen a piece hangs on, settle in a low heap under it, and climb from the bottom up into its letters, icons and map. Only the pieces' opacity changes. It is the one
  flourish of its size in the interface: nothing else uses it. With less motion asked for the HUD just fades in.
- **The film before the game** (`src/story/opening.js`, made by `tools/story/film`): from the click into any game to the world. It opens on the menu's picture, not on a copy
  that fades: the picture itself comes alive (palms, sea, clouds, the car's lamps) and then becomes the place it shows. The same spot stands in the game (the coast's drive), dressed for it as it was painted (palms, low sun, wet road, deep blacks), and it comes through the paint from the painter's feet down the road, while the picture's sky, bay and town stay behind it. No smoke over the picture, no fade, no cut before the car is well away. Every shot after that stands under
  that picture's sky, painted on all the way round (`dome.py`), with the sea under it mirroring that sky to the horizon, in its low amber sun and its palette, dark for dark and light for light (`finish.js`); it ends on the
  town's sign. Nobody in it turns up from nowhere: one person leads to the next inside one look, and a place is only changed where the lens sees nothing but one thing (felt, a vest's back, paint). No bars, no titles; our own song *Bad Investment*, every cut on its beat (138 a minute) and each scene as long as it needs. A shutter open half a frame:
  speed smears, but every picture is crisp, and it is never open across a cut. Seen this near nothing has a chipped edge (`clean.mjs`). Its cars, people, street and room are
  the game's own, drawn by the game's own code. Nothing else in the interface is a film, and nothing covers it but the words of a long wait.
- **No jitter:** motion is transform and opacity only, never width, height, margin or top. Nothing changes size on
  hover or when chosen. Numbers that tick (clock, money, speed, counts) use tabular figures. When a block joins or
  leaves a stack (a HUD segment, a note), the others glide to their new place (`src/ui/motion.js` `flip`), they never
  jump. A status line keeps its space while its text changes. The HUD writes to the page only when a value changes,
  and one-off effects use `el.animate()`, never a forced reflow.
- **The big map has no key:** every place shows its own icon, and a sidebar down the left lists the kinds (jobs,
  garages, gun shops, hospitals, parks, food…), each row its icon (drawn by the map's own code) and a word. Click a row
  to hide or show that kind; "All" brings everything back; the choice is remembered. Missions, your job, the waypoint
  and the route always show. On a phone the sidebar folds to a Filter button.
- **The big map is a model on a table** (`src/ui/map3d.js`): the county cut in flat facets, twice as steep as it is, under a
  low sun from the west, seen from the south at a fixed tilt; north stays up and it never turns. Nine palette colours and
  no photo, texture or cast shadow: land dust to bone, its shade dusk, sea and lakes dusk with a bone shoreline and rings
  drawn off it, contour lines, freeways and big roads flare, streets bone, houses plain bone blocks, trees and lawns cash.
  Very little detail on purpose: a freeway is a ribbon and a house is a box.
  - *Toys:* every place somebody modeled stands on it as a toy of itself (`src/ui/mapplaces.js`), a few boxes with one
    ember or blood part, never smaller than can be read, with its name over it and no icon. A new modeled place gets a row there.
  - *What moves:* light planes take off from the airstrips, a jet from the airport, helicopters from the hospital and
    the carrier, a train rounds the depot, boats. Nothing else: no traffic, no people.
  - Settings > On screen > 3D map switches to the flat map, which keeps the photo and the sector grid; it also stands
    in while the model loads or when it can't. The minimap is always flat.
- **The world holds still behind menus:** while the main menu, the pause card, the big map, the shop, the cheat sheet
  or fast travel covers the view, the town keeps running but stops drawing (the last frame stays), so menus answer at
  once and the glass blur costs nothing.
- **Every input:** each screen works with mouse, keyboard, gamepad and touch. Focus is a 2 px flare ring, 3 px out.
  Arrows or the D-pad / left stick move focus to the nearest control in that direction; Enter or A presses; Escape or B
  goes back; Start pauses; LB / RB switch tabs. On touch screens targets are at least 44 px and nothing depends on
  hover.
- **Cursors:** a slim bone arrow, and a small ember spur rowel over anything you can click.
- **The wordmark:** the brush-script "Poway" over tracked "AUTOMOBILE ONLINE" replaces the licence plate on the loading
  screen, the menu and the pause card. `assets/brand/logo.png` and `assets/brand/favicon.png` stay for the tab and
  link previews.
- **Loading screen:** the sunset drive (`assets/ui/sunset-drive.webp`): a muscle car on the coast road at sundown,
  palms, the pier and the mountains. The wordmark top left, "SUN. DUST. OPPORTUNITY." top right, the tip, the status and
  the horizon-line progress bar bottom left, "POWAY, CA" and the version bottom right. The art drifts in slowly (a
  Ken Burns push); the menu reuses it, darkened on the left. The menu doesn't wait for the town: Enter works as soon as
  the page does, and the horizon line carries on at the foot of the menu. A game picked before the town is there brings
  the loading screen back, under the film before the game, and starts by itself once it is.

## World rules

- Real scale: people 1.75 m, cars their real size, roads their real width.
- **The camera (`src/camera.js`) stands in the world, not over it.** Its eye is as high as a person's: 1.8 m on foot, 2.2 m behind
  a car (it was 2.7 and 4.1, and streets looked like a model of themselves). Near: 2.8 m behind your shoulder, 2.1 m in a room, 1.6 m
  aiming; behind a car half its length and 3.3 m, so a small car is followed from close by. The lens is 50° (56° in a room, 58°
  through your own eyes): a house stands as tall as from the sidewalk. It opens with speed only from 30 km/h up, 18° at most.
  Left alone it comes back to looking level, down a hill along the hill, and you can look up to the tops of trees and towers.
  V: over the shoulder, through your own eyes (over the bonnet in a car), further back; the choice is kept. A step's weight and a
  car's lean are small (1.4 cm, 2° at most), off for whoever asks for less motion, and in Settings.
- It's a ball swept out from your head, so nothing solid is ever between you two; it's in the room you're in and follows you
  through doors. `node tools/camera/test.mjs --numbers` checks it and says how things are framed; `tools/camera/pairs.js` takes the
  same place with the old numbers and the new.
- **Roads are the real ones, lane for lane** (`data/roads.json` from OpenStreetMap, `tools/world/roadlanes.py`; `src/world/lanes.js`).
  One cross-section per road decides its width, paint, medians, turn lanes, the traffic's lanes and the signal heads, so they
  can't disagree. Where the map doesn't say, it goes by the street's class; nothing wider than fits between the houses.
  - paint (`src/world/roadpaint.js`), as Caltrans and the city do it: double yellow in the middle; a turn lane's pair, solid outside and
    broken inside; broken white between lanes (2.1 m in 7.3, on fast roads 3.7 in 14.6), solid the last 15 m before a junction; a wide
    white line beside a turn lane; arrows in turn lanes; bike lanes with their rider, broken where cars cross them to turn; edge lines
    on country roads and freeways. A residential street has no paint at all, unless the map says so
  - a divided road has its median, with round ends and the turn lanes cut into it; a street that narrows eases over 24 m
  - where the two halves of a street are parted only by paint (`data/medians.json`, read off the aerial: all of Espola Road, the
    east end of Poway Road, parts of Community and Twin Peaks) the strip between is flush asphalt: a two-way turn lane from
    2.6 m wide (yellow, solid outside and broken inside, a pair of arrows at its ends), two double yellows when narrower
  - a median in town is never narrower than 0.7 m; a bit of bare ground a junction leaves (under 22 m², or between two medians'
    ends) is paved, while a roundabout keeps its round island whole (`node tools/world/roadcheck.mjs --bare`)
  - a median under 1.9 m is concrete; a wider one in town is planted (`src/nature/medians.js`): tan gravel or bark, never lawn, with low
    drought-hardy plants in drifts and a row of trees from 2.6 m; nothing tall within 14 m of its ends, no tree within 24
  - where there is room the two halves of a divided road in town bow apart between crossings (`tools/world/islands.mjs` into `data/roads.json`
    `isl`), a stretch more, a stretch less, some not at all, up to 7.6 m; never faster than one metre in twenty-two, back together 10 to 46 m before
    a crossing, bridge or end. A wide island is a small dry garden: big trees in a loose double row, something flowering or a queen palm between
    them, sages and toyon waist high down the middle, low plants along the curbs, a few boulders sunk into the ground
  - nothing stands in a median but its plants, its KEEP RIGHT sign and the signals: hydrants, lamps, poles, boxes and painted curbs
    keep to the outer curb. No walk crosses one, a drive stops at the edge of the street, and the gaps between the two halves of a
    divided street are asphalt, never bare dirt
  - sign faces (`src/world/signfaces.js`) are built from Caltrans' own drawings (California Sign Specifications, dot.ca.gov), in inches,
    never drawn by eye: Overpass for the highway alphabet, 16/12 in letters on freeway boards, 2 in borders on the very edge, true shields.
    Overhead: the exit's number boxed inside the board's top right corner, black on yellow ONLY over a lane that must leave, a white
    arrow down over each lane that goes on, all boards on one truss the same height. What they say comes from OpenStreetMap
    (`tools/world/freewaysigns.py`). See them all: `node tools/world/signsheet.mjs`. Other road things the same way: find the State's,
    the FHWA's or the City's drawing first, then build to its measure
  - freeways also carry (`src/world/roadmarks.js`, `roadwork.js`, `freeway.js`): lane arrows and ONLY, painted route shields, raised
    markers, chevrons in the wedges, white posts before a gore, exit speeds, shoulder closures (signs, cones, drums, K-rail, arrow board),
    billboards of our own design where the map has them
  - signs (`src/world/roadsigns.js`) stand on the right of the traffic they're for: stops with ALL WAY where they are, yields, speed
    limits where they change, the turns a junction bans, KEEP RIGHT at a median's end, route markers, green signs at the ramps
  - crosswalks only where the map has one: two white lines, or bars; yellow by a school
- Every placed thing has a reason:
  - signs face the traffic they're for; each face has had its own years in the sun (a little faded, dusty, streaked under its
    bolts); at night sign faces and lane lines shine back in your own headlights, as sheeting and glass beads do, and in nobody else's
  - red curbs before stops, at hydrants and at signals
  - **Retaining walls** (`src/world/retain.js`): earth never stands steeper than about fifty degrees beside a street. Where two roads run too close together for a bank, a wall holds the
    upper one: tall ones and those along big roads are precast concrete panels with fine ribs, straight joints and rain streaks from the top; low ones by the houses are split-faced block, tan or sand,
    in running bond. Each has a poured coping level with what is behind it, and a galvanised pipe railing 1.05 m high wherever a walk runs along the top
  - a wheelchair ramp in the middle of every town corner with room for one: 1 in 10 down to the gutter, flared sides, a pad
    of raised domes at its foot (yellow on most, brick red on some, none on the oldest)
  - curbs are poured as the San Diego regional standard drawings have them (G-2, G-3): 15 cm high, the face leaning back a third
    of that, its top edge rounded off, a trowelled 15 cm top with a groove behind it, then the walk; an 18 in concrete gutter pan
    tipped toward the curb. The asphalt meets it in a nearly straight line, uneven by a finger and no more, thinning into its fines and crumbs (`src/world/asphalt.js` SPREAD).
    Concrete is clean and true: long straight edges, crisp joints, an even broom finish. Soil lies over a walk's back edge by a finger or two in an even band, never in waves; curbs keep their line and their faces are clean, rubbed by tyres only on the odd stretch. Joints every 5 ft across a walk, every 15 ft in curb and
    gutter. A joint is a slot over two
    fingers deep, near black inside and still a dark line at the end of the block; it is straight and as narrow as the tool that made it (12 mm), its lips whole, a little dirt on them, and only its far wall's top
    takes the sun as you stand over it (`src/world/cracks.js` kTrenchD). Sand, leaves and a dark line of old water lie along the flow line. A median's curb leans back more and has no gutter
  - a walk is level from its curb to its back edge, never leaning toward a lot or an alley beside it, and no ground shows
    through it; its curb stands the same height over the gutter all along. The road is never level with the walk but at ramps and drives
  - every house's drive cuts the curb (G-14): from a 1 in lip at the gutter up to the walk's height in its first metre, with a 0.9 m
    flare each side, and the walk level behind; a service road crosses the walk level with the gutter. With no curb, a drive runs on over the shoulder to the asphalt
  - where a side street climbs away from the one it meets, a 10 ft concrete cross gutter carries the water over its mouth (G-12),
    filled out to the curb returns on both sides
  - storm drains are slots in the curb's face under a concrete deck with a steel edge and a lid. Red, yellow and white curbs are
    painted on the face and the top, never on the gutter, and wear off along the edge
  - yellow loading zones by shops; white passenger zones at schools
  - roads are flat to drive (`tools/world/check/bumps.mjs`): no ledge, ridge or dip over 3 cm where streets meet, on a bend or in a cul-de-sac;
    a crest or a dip is long enough for the speed driven there
  - asphalt is one surface (`src/world/asphalt.js`): its grain, stains and colour are measured in the world, not along each strip, so nothing
    shows where two pieces meet. Here and there it is worn out: broken into plates with real gaps, sunk and shaded by the sun, a few holes
    down to the base. About one part in a hundred, mostly in the wheel tracks; the rest is whole
  - paint lies on the stones: it never floats, shifts or shines through as you pass. It is worn where wheels cross it (the road shows through,
    not a paler paint), its edges are ragged, and a grey film of rubber and dust covers it, more in some places than others
  - a side street's crown flattens out as it reaches the street it joins, and meets it at the gutter, level: no bump, no dip
  - street sweeping signs on curbed residential streets
  - no furniture, lamps or plants in the road, nor loose in parking lots: a lot's own lights stand on concrete bases
    at its row ends and down long rows, its trees in curbed islands
- People walk only where there's a sidewalk or trail. The crowd wears everyday clothes; uniforms only where they work.
- Birds go about as Poway's do in winter: starlings in flocks on lawns, parks and fields (and in murmurations at dusk),
  pigeons on the paving in town, crows in a loose few, hawks soaring alone over the open land. A flock goes up all at
  once when you come close, shoot or honk, wheels, and comes down somewhere out of your way. None at night.
- Everything outdoors has been there a while, and shows it the same way (`src/world/wear.js`, one map for all of it):
  - corners and edges are knocked back in flakes to what's underneath: stucco to its grey scratch coat and brown coat,
    paint to bare wood, metal to rust, concrete to its stones. Only true corners: never a seam between two pieces
    or a run down the middle of a wall. Paint holds on nearly all of a wall, and of the doors, sills, frames and chairs before it (a tenth bare at a worn edge, not a fifth): the flakes keep to the last hand's width of a corner and the foot; years show in stains, dust and what's been left lying about
  - cracks are thin, open and dark, with dirt round them, never grey lines. They have depth: the bottom is black, the far wall
    catches the sun and the near one doesn't, and nothing shines or mirrors the sky down inside them. Soil is different:
    Poway's ground is packed sandy earth, crumbs and small stones. It doesn't split into plates; only where a puddle has dried is there a faint net of fine cracks
  - a plaster wall's cracks are hairs, a few to a house: they start at the corners of windows and doors, run, fork and stop. No wall is crazed all over, and no two
    patches of plaster show the same marks in rows. Wood and metal don't crack like this
  - asphalt cracks the way paving does: across the street every ten metres or so, and along it where two passes of the
    paver met. Some are open and black, some sealed with a wide black band of tar; old streets have broken plates in
    the wheel paths and a trench patch with sealed edges where a pipe went in. A new street has a few of the first kind
    and nothing else, and no two streets are the same age or quite the same grey. One sidewalk slab in eight
    has cracked, most right across, in a hairline; curbs are rubbed by tyres and damp at the foot, with a small chip here and there and hardly ever a bite; roofs have dark runs down the slope and no two tiles from one firing
  - about a quarter of the houses are badly kept, a quarter look new, the rest are in between.
  - nothing in the game is a stand-in and nothing is factory-new: every surface is modelled, then aged by what happens to
    it (feet, hands, chairs, water, sun, roots), and the plants have moved in where a real one would let them
- **Bare ground is modelled, not only painted** (`src/nature/earth.js`): clods, crumbs, pebbles, broken stone, dead straw, a gopher's mound, a squirrel's burrow, within twenty
  metres of you, in the soil's own colour and sunk into it: nothing lies on the dirt as on a table, and no piece is round and dark like a berry; its shaded side takes light from the ground.
  They gather where the ground's own pattern has clods or stones, thin out under grass, and leave paving, lawns and floors clean.
- **A road without a curb ends in crumbs, never on a line**: its broken edge, crushed rock with a few stones thrown back on the asphalt, that rock thinning into the soil's own colour, then
  dirt and straw. The asphalt itself stays flat.
- **Open land has its small shapes** (`src/world/landforms.js`): low mounds with stony ground between, cattle steps along a grassy slope, an old slip with its broken edge and toe, a wash's
  gravel bar, fill tipped at the edge of town. They only rise from the land, run into it without a seam, carry feet and wheels as drawn, and keep off roads, trails and lots. Grass
  stands short where it is trodden and not at all on gravel or tipped earth.
- **No ruled lines in the ground** (`src/campus/grounds.js`, `SURF.trail` in `src/world/surfaces.js`): where two soft things meet (lawn, bark, bare soil, clay) the line wanders
  by up to 40 cm, in slow bends with small bites out of them. Only what is poured keeps a straight edge, and even there turf and bark lie over it by a hand, the turf goes thin and dry
  before it ends, and soil thins out over the slab for about a metre. Beds, dirt drives and planted medians are eaten into along their outline in the same way.
- **Nature takes the edges:** weeds and grass in the joints of walks, lots and gutters, more where no one walks; leaves
  blown into corners, along curbs and in at open doors; bougainvillea, creeping fig and ivy up some walls, with the
  brown marks where some was pulled off; moss and algae on the north side where a sprinkler hits it; soil splashed up
  the foot of a wall. It thins to nothing on the lanes and paths people use.
- **Office halls** (`src/world/towns/ring/lobby.js`): two storeys of quiet, solid stuff: honed stone, one big wall of stone, one of upright walnut
  or oak slats, satin metal in one tone, one leather, one rug. Never glossy, never red wood, never a green sofa. By day the sun comes in stripes through
  the frames, at night warm rings and small lamps carry it and the firm's name glows. Whatever moves has weight: doors slow before they shut,
  the elevator starts softly, creeps in and settles on its ropes, its counterweight passes, and each has its own sound.
- **Indoors ages by use** (`src/world/roommat.js`, the same wear map), as much as the trade would: a bank or a spa a
  little, a pizza place, a liquor store or a repair shop a lot (`wear` in `LOOKS`), and no two shops the same:
  - floors: the finish is dull and worn along the way from the door to the counter and still shines under the tables;
    dirt lies along the walls and round legs; heel marks; concrete is cracked and stained, a tile here and there has
    split across, grout goes dark, wood is scratched and grey where the varnish has gone
  - walls: shoe marks at the foot, a rubbed band at chair height, hands round the door, hairline cracks in the plaster,
    paint chipped to white gypsum on the corners, a patch that doesn't quite match
  - ceilings: a few tiles with a brown-rimmed water stain (rare, and rarer on plaster than on tiles), dust fanned out round the vents.
    No ceiling is one flat sheet: tiles, ribbed deck on joists, boards or trowelled plaster, each with its fittings. A black one is sprayed dark grey, never pure black
  - furniture: edges rubbed back to bare wood, chipboard or steel, seats creased and crazed, tops ringed and scratched, dust on
    whatever's too high to wipe; steel and glass have fingermarks. What's for sale is new
  - leaves, grit and dust lie inside the door
- No two neighbours match. Before a house is drawn it is compared with every one within 48 m (style, roof form, material
  and colour, wall and finish, storeys, garage, wear); if it comes out more than half like one of them it is thrown
  again and the least alike of six is kept. The houses either side and behind don't share a wall colour, and the materials are mixed:
  creams and tans lead, as they do here, then sage, clay, ochre, slate, terracotta, charcoal and white; stucco of six
  kinds, lap and board-and-batten siding, slump block, brick of seven kinds, dry stone, cedar and weathered planks.
  A lace coat's islands are a few centimetres across and a few millimetres thick, from the scan: from the street a wall reads as plain, not as crawling with shapes.
- Surfaces are scanned PBR (assets/pbr, CC0) with wear: grime at the foot of walls, streaks under sills, patched
  asphalt, stained slabs. Painted corners are chipped to the grey scratch coat at knee and bumper height (more on a
  house no one keeps up), the foot of the wall nicked by the trimmer, the doors scuffed at the bottom; natural brick and
  stone rub paler at the arris. Stone, brick, block, siding and corrugated metal have real relief close up (parallax on
  High and Ultra): the mortar and the laps sit back and shift as you pass.

## Detail by preset (`src/gfx.js`)

- Every preset looks the same up close. What changes with the preset is how far detail reaches (`lod`: car detail
  steps, street furniture, cars at all), grass and ground-detail density, the view distance, shadow and texture sizes
  (impostor atlases 1024/1536/2048 px on Potato/Low/Medium, full size above; the street-sign sheet 2048 px on Medium
  and below), how fine the light in the air is (none on Potato and Low; 12 steps at quarter resolution on Medium, 18
  and 26 at half on High and Ultra), and how many people and cars are about.
- On top of the preset, the grass grows thicker out of spare time: a machine whose frames arrive on time at full
  render scale grows a second set of tufts in the lawn, wild grass and brush, near rings and far, up to twice the
  preset's density. It grows in slowly, tuft by tuft rising out of the ground, and sinks back at the first sustained
  late frames; it never costs frames per second (uncapped, it only takes the time a frame waits for the screen).
  `?stats` shows how much is in.
- Every preset aims for 60 fps and none renders under HD: the drawing buffer keeps at least 720 rows (the screen's own
  pixels on a smaller window). With nothing picked in Settings the preset follows the computer: one that can't hold 60
  at that floor steps down a preset (with a note saying so), and one with plenty of headroom gets a step back up next
  time. Laptops on a phone's chip (Apple A-series) start on Low.
- Nothing is drawn that can't be seen: the town behind the main menu's painting, street furniture past its distance,
  empty instanced meshes, a shop's room until you're at its door (7 m), plants beyond their reach (each species'
  far stand-ins are gathered round you, not the whole map's every frame).
- Distance detail, so the frame stays light: scanned shrubs hand over to their stand-ins at 22 m (14 m on Potato and
  Low, 30 m on Ultra), trees at 50-85 m; the fine wild grass runs to 60 m and its coarse ring beyond; pool copings and
  road markings go at 200-560 m by preset, sidewalks and facade detail at 380-1400 m; past 260-950 m by preset
  a building is its far proxy (its footprint raised in its wall colour with its own row of windows and doors, under a cap in its roof's; no windows on Potato); people
  are drawn to 80-200 m; the detailed power poles reach 130-150 m (towers 520-620 m), stand-ins beyond. The far shadow
  cascade (34-300 m, High and Ultra) carries only the buildings and the trees; cars, people, poles and signs shadow
  the near one.

## Buildings (`src/world/bldgen.js`, `src/world/roofs.js`, the facade shader in `src/world/surfaces.js`)

- Every building is generated from its footprint: its shape (area, the smallest rectangle round it and how much of it
  the footprint fills, how square its corners are, how many wings), the map's kind, height and roof colour, what's round
  it (how built-up, a parking lot, school grounds, a park, a mapped shop, restaurant, bank or fire station at its door),
  the street it faces and the zone decide what it is and how it's built, in Poway and out in the county alike. Its looks
  come from a hash of where it stands, never a random pick, so every player sees the same town.
- **The local look:** each Poway neighbourhood and each county zone has its own mix. Tract stucco (concrete tile hips)
  in Starridge, Twin Peaks and Espola; ranch houses in Old Poway and Silverset; Spanish revival (low clay hips and cross
  gables, white and cream stucco) and ranch on Green Valley's and Valle Verde's big lots; Spanish and modern in the rich
  coastal places; steep shingle cottages and modern boxes in the beach towns; small stucco bungalows in the working
  neighbourhoods. Out of town, big lots lean Spanish and ranch. The big 1980s estate houses on Poway's acre lots (big
  tract and ranch footprints, more where it's sparse): cross gables in flat concrete tile, light stucco, white trim,
  often a two-storey wing, chimneys, a covered patio out back. A big footprint with many corners standing in open
  ground is a custom home, not flats or a shop, however large; a small box beside homes is their garage or shed.
- **Houses:** hip roofs mostly, low ranch gables, cross gables over L and T plans; clay barrel tile low-pitched with
  short eaves, concrete tile and shingle with deeper ones; a few flat-roofed modern houses with a thin roof slab over
  deep eaves (more of them in La Jolla, the beach towns and downtown). Where the aerial photo shows the roof, its
  material and colour win. A single-storey house whose height was guessed low is still a house (windows, a door, a
  yard), not a shed. Some have a stucco chimney chase about a metre wide up a side or back wall, capped, with a spark
  arrestor, rising 0.7 m past the roof within 3 m of it (and no further). A gable end has rake boards and a soffit up
  its slopes, never a fascia across it. A tile roof with no photo over it takes its palette colour as it should look,
  not darkened by the scan.
- **Depth on houses:** windows and doors sit in the wall, with reveals; some have an entry alcove. The front gets a
  picture window or two, the back a slider and wide windows, the sides small bath windows and blank stretches. A
  two-storey wing over a single-storey house has its own roof, the same kind as the rest (gables with gables, hips with
  hips), and many estates a deck with a rail across its gable end. Solar arrays sit on the sunniest big slope (south,
  then west, never north; where the aerial photo shows the roof, it decides), skylights on another. Covered patios on
  posts over the back slider; a weep screed at the foot of stucco; vents in the gable ends.
- **Garages and sheds:** a detached garage shows sectional doors to the street (one car, two, or a row of them); a shed
  gets a shed roof.
- **Townhouses:** long two- and three-storey rows, a front door per unit on the street side and a garage each behind.
- **Apartments:** garden apartments are two or three storeys under pitched concrete tile; the big and tall ones are flat
  behind a parapet with a cornice and floor bands.
- **Shops:** flat behind a parapet. Strip malls (long and shallow) carry a clay tile mansard on the street side, or a
  painted metal canopy, or canvas awnings over the storefront bays, and some a raised parapet over the middle. Small pads
  get a tile mansard all round, or a low clay hip roof.
- **Storefronts:** every store the map puts in a shopping centre has its own bay on its real building, on the wall
  nearest where the map puts it (never a party wall), sized by its trade (`src/world/shops.js`): aluminium or bronze
  mullions, a kickplate, a transom, a single or double door with push bars and the hours on the glass, the sign
  (channel letters, or a lit cabinet with gooseneck lamps; a chain's parody mark), an awning in the sign's colour or a
  lit soffit, and through the glass the trade's own room. The trade dresses the front: a patio with a rail and
  umbrellas, bistro tables and a bike rack, a menu A-frame, a barber pole, an ATM, an ice chest, carts, produce bins,
  window neon. The rest of a centre's fronts take made-up local tenants and the odd vacancy, never a real business's
  name. No hand-built shop box stands over the map's own buildings. A strip centre's walk ends in a red fire-lane curb.
  A storefront opens only where the ground before it is level with its walk (never onto a bank of earth): a store the
  map puts by a banked wall moves to the building's level side. Signs are set in real typefaces by trade (scripts for
  salons and nail bars, serifs for banks and offices, rounded and slab faces for food, heavy sans for stores and gyms;
  `FACES` in src/world/shops.js), never the browser's plain Arial.
- **Shop floors** (`src/world/floorplans.js`): no two rooms are laid out alike. Chairs face their tables, benches back onto the walls, shelf
  runs stand in line with a display at each end and a cross aisle in a long store, and a clear way leads from the door to every seat and shelf.
- **A room is lit by its own lamps, unevenly** (`roommat.js` bake, `roomparts.js` K.fitting): light falls in pools, brightest under each lamp, and is let go
  between them and into the corners; fill from walls and floor is there to be felt, not seen. No two lamps match: one a little weaker, one warmer because
  its tube was changed last year, in a worn room one dim or dead. Whites stay under the shoulder of the curve: enamel, tiles and paper are never blown out.
- **Muck** (`roommat.js`, "how it has aged"): dirt gathers where a mop or a cloth doesn't get: joints, corners, under counters, round feet. A film lies where
  people walk, with the arcs a mop dried in, heel marks, old spills with their rim; hands leave grease at doors, edges and switches. Floor tiles each lie a hair
  off level and differ in tone, one or two replaced. Nothing plastic, painted or tiled shines like new: a gleam is broken by smears, or it's wiped daily.
- **Leather and vinyl have been sat on**: gathers run in from every seam, long folds cross the seat, the middle is polished and faded, fine cracks open along the
  folds and show the pale backing, dirt sits along the welt, now and then a strip of tape.
- **No copies** (`roomparts.js` K.loose, K.askew, K.sway): what is one of a row is still its own: 1 to 4 cm out of line, 1 to 7 degrees turned, its colour a little
  faded, its seat pumped to another height, other things on its counter. Frames hang half a degree off, a lamp on its cord isn't plumb. Never enough to notice, always enough to miss.
- **What's for sale is loose** (`src/world/roomgoods.js`, `roomlive.js`): every packet, tin, bottle and folded shirt is its own thing, put down by hand:
  a few leaning, turned, fallen over or pushed to the back, a gap where somebody took one, a pile that has slumped; how much by the trade (`mess`:
  a bank hardly, a clothes shop a lot). Walk into a shelf or shoot it and what you hit falls and lies where it lands. Never a row of copies.
- **Cloth is cloth** (`roomcloth.js`, `roomwear.js`): shirts, dresses, jeans and curtains are draped by a simulation, woven or knitted from scans, creased,
  hemmed, printed with designs of our own; they swing along the rail when you brush past.
- **People work there** (`roomdress.js`): a cork board gone over with notes, posters held by tape, coats on hooks, a step stool, a carton half
  unpacked in the aisle, a hand truck, a broom, a cup by the till. Nothing stands where people walk.
- **Shop interiors** (`src/world/interiors.js`): walk up to a storefront and its room is built behind the glass, the glass
  turns clear, and you walk in through the door. A ceiling of tiles and light panels, a stockroom wall at the back with
  its door and EXIT light, racks of boxes behind it. The trade furnishes the room to its full depth: a pizza or burger
  place's booths and tables up to the counter and menu boards with the kitchen behind; a café's bar, espresso machine
  and pastry case; a barber's chairs at mirrors down both walls and the waiting row by the window; a nail salon's
  pedicure thrones down one wall and manicure tables with lamps and polish, the polish wall at the back; a bank's
  teller line, queue rope, bankers' glass offices, check desk, armchairs and ATM; a market's gondolas, coolers and
  checkouts; a liquor store's coolers, wine aisles and the till with the lottery sign; a gym's treadmills, benches and
  cable machines; a yoga or dance studio's mats, mirror wall and barre; a martial-arts school's puzzle mats, heavy bags
  and belt rack; an office's reception, waiting chairs and desks. Trees in front don't grow through the walls while
  you're inside. The floor is level with the walk (a step up at the door at most); where the building is cut into a
  slope the room ends at the hill, and a room too shallow to walk into keeps its painted view.
- **Big boxes and warehouses:** a big box's doors face its parking lot (the long wall with the most lot in front of it,
  the nearest counting most), wherever the street is; never a wall another building stands against; with no lot mapped,
  the long wall facing the most open ground. A supercenter: stucco, tilt-up or concrete panels over a split-face block
  base, pilasters, an accent band, a raised tower with a vestibule and canopy over each entrance (two on a long front:
  grocery and home), bollards. A warehouse club: corrugated metal over a tall split-face base, two accent bands, one
  entrance. A supermarket (Sprouts, Ralphs, Vons, Trader Joe's...) is a grocery anchor: one entrance, a big box's front.
  The store's mapped name decides which (Costco, Sam's Club: a club; Walmart, Target: a supercenter), else a guess; a
  mapped store is a big box even with no lot mapped, and it wins the footprint's name over the shops inside it. A known
  chain wears its own colours (band, tower, bollards) and its parody sign on the tower (`src/world/plazas/brands.js`:
  Tarjet, Walmark, Costko...). Big stores the map has only as an unlabelled footprint are named in
  `MAPLESS_STORES` (src/world/bldgen.js), never drawn as a separate box over the map's buildings. Rooftop units;
  roll-up doors and dock seals behind. A warehouse is plain.
- **Offices and civic buildings:** offices have ribbon windows, floor bands, a cornice and rooftop units. Civic buildings
  are low clay hips over deep eaves, or a school's flat roof over deep eaves along the walks; a hall has a steep gable.
- **What each building is** (`data/bclass.json`, from OpenStreetMap's tags by `tools/world/coretags.py`): where the map
  says what a building is, that wins over the guess from its shape, and so do its storeys and roof shape where mapped.
  A house is a house at any size; apartments, townhouses, garages, sheds and carports are built as such; shops,
  restaurants, banks and gas stations as shops; offices and clinics as offices; schools, fire stations and civic halls
  as civic buildings; and churches, hotels, parking structures, canopies, industrial sheds, greenhouses, barns and gyms
  each have their own build (below). A footprint the map says nothing about (most of Poway's) keeps the shape rules.
- **Churches:** a steep gable over the nave, stucco or brick, and a square bell tower at the street end of the front
  rising well past the ridge, capped with a low pyramid and a cross.
- **Hotels:** two to four storeys of stucco with floor bands and a cornice behind a parapet, or under concrete tile hips
  when low; a regular grid of windows, no balconies.
- **Parking structures:** open decks, no windows: a concrete spandrel about a metre tall at every level (one every
  3.1 m) with the dark open floor showing between, and a parapet round the top deck.
- **Petrol stations** (`src/world/forecourt.js`): under a station's canopy stand pump islands with their pumps, hoses, lit displays and
  bollards, on concrete with oil and tyre marks; lights in the soffit, the brand's band round the canopy, air and water, the tanks' lids and
  vents, a price sign by the street. All five brands are made up.
- **Canopies and carports:** a roof on posts and no walls, that you drive and walk under: a gas station's canopy is a
  deep white fascia about 5 m up on square columns; a carport or a school's walk cover a thin metal roof 2.6 to 3 m up
  on slim posts.
- **Industrial:** corrugated metal or tilt-up sheds behind a low parapet, roll-up doors and rooftop units.
- **Greenhouses:** pale glass walls under a low glass gable in a white frame. **Barns:** board-and-batten in barn red,
  brown or white under a metal gable. **Gyms and sports halls:** tall tilt-up walls under a low metal roof.
- **Every sign is made, not printed** (`src/world/signkit.js`, `streetsigns.js`, `shopsigns.js`; one board by itself: `signboard.js`): letters stand off the wall
  on their pins with their own shadow, wood is routed, sheet steel bends, neon is a tube. Anything still painted on a canvas uses `FACE` and `ink()`
  (`src/world/ink.js`), so no sign is ever blurred or in a machine's own font.
  - a sign's age is its place times what it is made of and who keeps it: stop, speed and school signs hardly age, a bank's and a clinic's are kept,
    a liquor store's, a workshop's and a watch sign's are not. Faded, streaked under the bolts, stickered, bent, and always readable
  - by night neither a lit face nor sheeting in your headlights outshines its own words
  - along the way (`src/world/wayside.js`, the whole county): a warning as far ahead as the State asks before a real bend or dip, arrows on the outside of a
    tight one, limits, parking plates down main streets, watch signs where people live, deer, rocks and fire season in the back country, a city's name at its line
- **Business signs** (`src/world/bizsigns.js`): every business that isn't a storefront in a centre (those have their
  own, `src/world/shops.js`) wears its name: channel letters or a lit cabinet over its door, on its street front, in a
  face chosen by trade (as storefronts are). The names are made up and sound local (an invented place word with the
  trade: "Sagebrush Kitchen", "Blue Oak Savings", "Ashby & Vance Dental"), never a real business's name, mark or colours.
- **Cladding** (`src/world/wallarr.js`): walls are clad by the local look and the type, from one texture array of real
  materials: smooth, sand-finish, lace and aged stucco, smooth plaster, lap siding, board-and-batten, shiplap, red, tan
  and painted brick, painted and split-face block, tilt-up and smooth concrete, corrugated metal. Tracts are stucco;
  Spanish houses lace stucco or plaster; ranch houses board-and-batten, lap siding, stucco or painted brick; beach
  cottages siding; strip malls rough stucco, painted block or brick; big boxes and warehouses tilt-up, panels, block or
  metal. Some street fronts carry a knee-high wainscot of ledgestone, river rock or tan brick, capped, the cap broken at
  the doors. Trim is
  painted wood. Natural materials (brick, stone, block, wood) keep their own colour with only a hint of the paint.
- **Fittings** (`facadeKit` in `src/world/bldgen.js`, fitted round the openings the facade shader paints, laid out by the
  same rules): window surrounds by look (foam on tracts, deep stucco on Spanish houses, painted wood on ranch houses,
  cottages and bungalows, a thin dark metal frame on modern ones); louvred shutters on many ranch houses and cottages;
  wrought-iron rejas on Spanish front windows; door casings; jambs beside garage doors; storefronts framed in black or
  bronze aluminium with a transom; gutters and downspouts in white, beige or brown under pitched eaves; front porches
  (a shed roof in the house's own roofing on painted posts) on ranch houses, cottages and bungalows, never in front of
  the garage; balconies with iron or white rails on garden apartments. The small pieces are instanced near the camera;
  porches and balcony slabs are part of the town's meshes.
- Canvas is sun-faded and deep (forest, oxblood, navy, sand, rust, charcoal, plum, khaki); canopies are painted metal
  (bronze, charcoal, white, brown). Awnings and canopies are only drawn near (with the sidewalks).

## Building blocks (`src/world/blocks.js`, `src/world/bldkit.js`)

- Within about 50 m (Medium; 34 to 86 m by preset) a building is put together from pieces made in full detail: windows
  with a frame, sashes, latch, glazing bars and weep holes; sloped sills with a drip; front doors of four kinds
  (six-panel, craftsman with lights, boards with a long steel pull, planks with iron straps), each with hinges, a
  threshold and real hardware; sectional garage doors, some with lights, some carriage-house, some ribbed; ogee gutters,
  ribbed downspouts with elbows and straps; the electric panel, the gas meter, a hose bib with its hose, the dryer's
  vent, lanterns by the door.
- Shops, workshops and big boxes: glazed aluminium double doors with pulls, closers and a threshold; hollow steel service
  doors in pressed frames with a kick plate and a caged light over them; roll-up doors with curved slats, guides and a
  hood; a shop building's switchgear on its pad out back; docks with black seals and bumpers.
- A piece keeps its real profile at any size: a bigger window has more glass, never a fatter frame.
- Farther off a plain box or the wall's own shader stands in, at the same place, size and colour, so nothing jumps.
- A house has one look: the same window frames on every wall (white vinyl, almond, bronze or black), glazing bars or
  none, and how well it's kept. Its style picks from the looks that suit it.
- Lanterns come on at dusk (four houses in five) and throw a warm pool on the wall by the door.

## Gun shops (`src/gunshop.js`)

- A building you walk into, never a dealer on the sidewalk. Four kinds, so no two near each other match: an adobe trading post
  (battered walls, log beams, a timber porch), a steel outfitters (ribbed walls over a concrete foot, a heavy timber entry), a
  brick pawn shop (big barred panes, a green and cream awning, a sign that sticks out), a western false front over a boardwalk.
- Inside: a glass counter with handguns on felt, a wall of long guns on pegs, shelves of ammunition, a gunsmith's bench, safes,
  coats, targets. The guns are the game's own models; no real maker's name or mark. The names over the doors are made up.
- The gun you're looking at turns on the bench in the middle of the floor, sharp against a soft room, as a car does in the garage.
- **What hangs there is what they sell** (TRADE in `src/guns/shopkeep.js`): rifles and scopes at the outfitters, shotguns, odd pieces and a few empty pegs at the pawn shop, a bit of everything next to the range,
  launchers at the surplus store. Black, graphite, bare steel, tan and green, now and then a bronze or nickel one; red and gold are for a gun somebody ordered, not for the wall.
- **Somebody works there.** Whoever stands behind the counter walks along it with you, says a word about what you look at, and puts their hands up when a gun is pointed at them. A gun you have shot a lot is grey in its
  corners, and a brush takes that off a stroke at a time.
- Light in pools: the wall of guns and the glass cases are the brightest things in the room, nothing in it burns out to white, and a dark shop stays dark between its lamps.

## Guns (`src/guns/`)

Tried out on paper, steel and clay. On things a hit shows dust, chips, splinters, sparks and holes; what it does to a person is under Harm, below.

- **Machined, not moulded in one piece.** Every edge is broken by a small chamfer that catches the light; slides have cut serrations, an
  ejection port with the bolt or barrel hood and a round showing in it, a front and a rear sight with dots; receivers have pins, screws with
  slots or hex sockets, a selector, a magazine catch, sling loops. Magazines show their top rounds and have witness holes. Triggers,
  hammers, slides, bolts, pumps and magazines are parts of their own and move. All original designs: no real maker's name, model, logo or
  copied trade dress. The small engraving (calibre, serial number, a made-up maker) is cut into the metal, filled with old oil, never white print.
- **Metals are their measured colours** (linear reflectance): steel 0.56 0.55 0.52, nickel 0.70 0.64 0.56, aluminium 0.91 0.92 0.92, brass 0.91 0.78 0.42,
  gold 1.0 0.72 0.31, copper 0.95 0.64 0.54, lead 0.63 0.64 0.69. What we see of a gun is mostly what's on the metal:
  - *blued* steel: a dark blue-black mirror gone soft (roughness 0.22 to 0.35), plum-brown where it thins
  - *black oxide and nitride*: near-black, satin (0.4 to 0.5); *parkerized*: grey-green, dry, almost no shine (0.6 to 0.7)
  - *anodized aluminium*: flat black or tan with a grey sheen, silver where it's cut through
  - *bare steel*: brushed along the part or turned round it, straw and blue heat colours only near a muzzle
  - *nickel* warm and bright, *gold plate* deep yellow and never evenly shiny, *brass* yellow going brown where hands don't rub it
  - *polymer*: charcoal, not black, with a fine moulded grain; no metal shine, it goes glossy where it is held
  - *walnut*: solid timber (its grain runs through the part, rings show where it is cut), oiled, darker round the grip, dented, pale at a bruise
  - *rubber*: dull, dusty
- **Wear has a reason.** The finish goes first where something rubs: slide and muzzle edges and the front sight (a holster), the mag well's
  mouth, the bolt's track, the charging handle, under a sling loop, the high corners of a receiver. First it thins and goes brown or grey, then bright metal
  shows in a narrow broken line, never a clean stripe along a whole edge. Carbon greys the port, the bolt face and the muzzle; oil darkens the
  seams; dust sits in corners and serrations; finger marks and hairlines show only in the reflection. A flat stays mostly whole. Each copy is
  worn a little differently, from nearly new to old. A dark gun is never one flat black.
- **Built from parts.** A gun is a body with mounts, and each mount takes one of several real parts: barrels, muzzles, sights, a grip or bipod
  underneath, a side rail, magazines, stocks (`src/guns/specs.js` SLOTS). A part is clamped, screwed or threaded on where you can see it, sits
  flush, and changes how the gun handles for a reason you can read. Nothing overlaps, floats or stands in the sights: `tools/guns/combos.mjs`
  tries every combination, and two parts that can't go together are never offered together.
- **Paint is paint.** The shop's finishes are a coat on the metal with its own sheen, worn through where hands and holsters rub: tan, forest, graphite,
  navy, bronze, oxblood; nickel, bare steel, brass; case-hardened steel in brown and blue clouds; four camouflages with soft, sprayed edges
  that run on across the gun's parts. Rubber, glass and bare steel stay what they are.
- **Metal shows what is round it.** Outdoors the sky, the land and the line between them; what is on the screen behind the gun shows in its
  glancing sides; indoors the lamps run along it as long soft streaks. A corner reflects the corner beside it, not the sky. Without a
  reflection a dark gun is a hole in the picture, so even Low gets a plain sky and ground.
- **How light falls on a gun.** A black gun is dark grey steel that throws back a tenth of the sky, never a hole. On ground, brushed and turned metal
  the highlight is drawn out across the cutter's lines, not a round spot. A film of oil lies over the metal and over oiled walnut: a second, sharp,
  faint shine on top of the soft one, strongest at a glancing angle, gone where there is dust or soot. In corners the parts light each other with
  their own colour instead of going black. Whoever holds it stands in its reflection, so the back of a gun is darker than the front. Coated glass
  turns from violet to green as it tilts. Indoors each lamp lights wood and plastic from where it hangs, and a sight or a stock throws a soft shadow
  on the part below it. Bright wear is grey steel with a soft edge, not chalk.
- **Sights are for looking through.** A red-dot is an open frame with a coated pane: clear from behind, red and gold from the front. A scope has glass at both
  ends with a dark tube, a second glass and a small round of daylight behind it. It sits as low as its front bell allows, in round rings on a claw; bells swell out
  of the tube in one soft curve; knobs are grooved, marked and slotted. `gunsoft.mjs --check` looks through every one from both ends.
- **Through a scope** (`src/guns/scopeview.js`): only a gun with glass on it shows this. A round picture with a dark, slightly coloured edge inside a black eyepiece; marks as
  fine as hairs, true in mils, each scope with its own; a small lit point. The shade slides in when you turn fast or fire, and opens as the eye comes to the glass.
- **Triggers** are hollow at the front where the finger lies, the tip curling forward, crowned or ribbed, a narrower web behind, hung on the pin you can
  see, through a slot in the frame, with 5 mm of room under the tip.
- **Relief is depth, not print.** Chequering, knurling, stippling and engraving are seen into from the side: the near walls hide the far ones and the
  bottoms go dark with oil and dust. Cast and blasted parts have a fine grain, milled ones their cutter's passes, and scratches are grooves.
- **It moves on springs.** A shot drives the gun back into the hands and up about the grip in under 20 ms, and it comes back past the middle once and
  settles: quick and light for a small calibre, slow and heavy for a big one. The slide is back and home in about 60 ms, the trigger, hammer, case
  and slide keep their order. Empty, it locks open. Standing still, it breathes and sways a little.
- **Muzzle fire is burning gas** (drawn on the GPU): a white-yellow core that lasts a frame, a dull red disc a hand's width out, then
  orange gas that rolls and is gone in two or three frames. Its colour comes from its temperature (1600 K at the muzzle, 2500 K where it burns in
  the air). Its shape comes from the muzzle: a ball from a bare barrel, three to five thin tongues from a flash hider, two
  sideways fans from a brake, almost nothing from a suppressor. No two are alike, one shot in four shows hardly any. Never a drawn star, never a
  cartoon tongue. By day it is small and pale; at night it lights what's near for a frame or two.
- **A blast is one body of burning gas and soot**, not balls: white-hot for two or three frames, then it rolls over itself, goes orange in the folds and black outside,
  and is smoke within a second. It rises, leans with the wind and thins out from its edges in. It throws clods and a few burning pieces that trail smoke, and a skirt of
  dust in the colour of the ground runs out under it. On water there is hardly any fire: a white column goes up, stands for a moment and falls back as rain. No outline,
  no shining bubble, no cubes.
- **Smoke is thin**, blue-grey against dark, warm where the sun is in it; it leaves fast, stops within a metre and drifts with the wind. A hot barrel trails a
  thread of it and the air over it shakes. Sparks are few, short and straight. No edge of it is ever straight, it doesn't stop at a wall in a line, and indoors it takes the light of the
  room's lamps and hangs where it is: no sun, no wind.
- **Brass** leaves spinning, glints, rings when it lands, rolls and lies there. Rifle cases have a neck and a shoulder, shotgun hulls are ribbed
  plastic with a brass head.
- **Every material answers a bullet its own way:** paper a small grey-rimmed hole with a tear or two; painted steel a round splash of bare grey metal with
  paint gone in a ring; concrete a pale crater, dust and chips; wood a dark hole with pale splinters along the grain; sheet metal a dent
  with a bright lip; glass a hole in a web of cracks; dirt a ragged brown spout, knee to waist high, and a dish with a
  crumbled lip; water a thin white spout. Dust leaves the hole as one burst, thick at the hole and drawn out in streaks, never as separate balls. Holes are at real size (a hand's width at
  most), so they are found by looking, not seen from across the street.
- **Ranges** (`src/guns/range.js`, what stands about in `rangekit.js`, what moves in `rangelife.js`): used places, looked after by people with more time than money, made of the same
  scans, weather and light as the rest of Poway. The names are made up.
  - *Outdoors, the ground:* pushed-up earth, stones in it, no stretched texture on a slope; bald and pitted where the rounds go in, dry oats and mustard on the backs and along
    every edge nobody treads; a trodden apron, a path down range worn into two tracks, gravel where the roof drips. Rain darkens it and stands in the ruts.
  - *Outdoors, the place:* a timber and rusty steel roof over worn concrete, benches with carved edges and carpet on them, sandbags, a spotting scope on its tripod, ammunition boxes,
    staples and target paper under a stone, a notice board, a shed, a water tank, a wire fence with a gate, tyres and sleepers, plates with their paint shot off, distance boards that don't stand quite straight.
    Timber is silver-brown, never black; the slab is stained and dirt has blown onto it; no two roof sheets are the same rust, one is fibreglass and lets a green light through; every bench has its own seat,
    one of them on its side. What is shot at has been shot at before: old holes under tape, plywood round the paper peppered, plates grey in the middle and rusty at the rim, the banks behind them eaten hollow.
  - *Outdoors, depth:* the range is a draw between granite, not a field. From the bench you look past something at every distance: scrap and a bank of tyres at twenty metres, a car under its tarp, knolls that step in
    from the left and the right by turns, each with its own boulders and a tree behind it, down to the big stones either side of the last bank. The lanes between stay open: nothing taller than a knee stands in a line of fire.
    Rocks lie in the ground, never on it: soil splashed up their feet, small ones gathered round big ones, grass where the mower can't go. The same few scans never show the same side twice in one view.
    The first step down range is near the line: tyres half in the ground, low backs of granite the grader went round, a planter at each end of the slab.
    Nothing is in a row. Things lie where they were dropped, rolled or kicked: in clumps with bare ground between, a loner far from the rest, no two the same way up or dug in to the same depth. Only what people line up on purpose stands straight: benches, the steel, the wire fence.
    All the granite is one granite: grey-tan, no stone near white.
  - *Outdoors, scrap:* what people drag out to a range because it was free. Tyres hold up the earth (courses that have slumped, gaps, some rolled off), a stove, a television, drums, a bed frame and wheel rims lie thickest in one corner and thin out down range, each shot at from the line and rusting from the holes;
    dust on everything that lies flat, weeds through whatever has a hole in it. Strewn at random, but off the paths and out of every line of fire. No real makers' marks.
    It is dry and it shows: gusts lift dust off the yard and the banks, thin veils of it hang over the lanes and drift through with the wind, and on a warm day a dust devil gets up now and then and wanders off. None of it in the wet. Rain turns the ground dark: water stands in the ruts, the pits and the low spots with mud round it, never over all of it.
  - *Signs, on both ranges:* painted by hand, a long time ago, on something: planks, plywood, sheet steel, a drum lid. Sign-painter's faces by what the sign is for (a fat western slab for the name, a brush script, narrow capitals
    for rules, stencils with their bridges for numbers), letters that don't quite sit on one line, strokes of the brush in the ground coat. Every place has its own mark, drawn for it (the outdoor club's: a quail on a branch of buckwheat before
    a broken clay; the indoor one's: a tin can in ear muffs). Then the years: colours faded towards the top, paint gone along edges, grain and knots first, on steel as chips with rust in them that has run; old paint of an earlier sign
    showing through; bolts, their rust, bullet holes. Paint has thickness: its broken edge catches the light. Never a clean print, never one flat colour, and still easy to read from where you'd stand (`src/guns/rangesigns.js`).
  - *Outdoors, what grows:* live oaks at the edges and over the tables, laurel sumac, sage and buckwheat behind the banks and between the rocks: the map's own plants. None in a lane, none on a face that is shot at.
  - *Outdoors, what moves:* everything answers the one wind of the map (a hot-range flag, a ribbon on a stake at each distance so a shooter can read it, the shade cloth, paper at its corners,
    grass, the cups on the mast, the rules board on its chains), gusts lift dust off the bare ground, and in a strong wind a tumbleweed comes through. Rain runs off the roof in a row of drops and drips on after it.
    At night caged lamps burn under the roof. Hawks, ground squirrels and small birds are the map's own, and leave when it gets loud.
  - *Indoors, the room:* soft foam wedges, torn at hand height, a square gone here and there; six stands, each left by somebody else; brass in drifts where it falls; light in pools under the lamps and grey between them, no wall or floor down range ever white; everything in there is lit by those lamps and mirrors them alone, never the sun or the sky (`src/guns/rangelight.js`): paper is warm white, brass is brass, the trap is dark; down range a grey painted slab with sawn joints; a shelf with dents, ply baffles full of holes, lead-grey streaks on the trap, conduit, red sprinkler pipe, an exit sign, a wash basin for the lead, posters,
    bins, racks of target paper. Black scuffs behind every lane, brass where it rolled.
  - *Indoors, what moves:* the air goes down range all day: ribbons on the grille stream in it, smoke hangs in the lamplight after a string of shots and clears in ten seconds, paper sways. A small screen at each lane
    shows its target; the clock tells the game's time; one tube is tired and flickers.
  - Low and Potato have the same places with less on them: fewer cases, chips, tufts and puffs, no haze, no shimmer.

## Harm (`src/harm/`)

What happens to people who are shot, run over or blown up. Adults only: nobody under age is ever among those who can be hurt.

- **Where it hits is what it does.** The head and the heart kill at once; everything else injures, in its own way: a leg makes them limp or go down, an arm drops what it held, the belly bends them over, and a wound bleeds until it clots
  or they do. One round from good health never kills in yellow.
- **Red and yellow.** While you aim at someone their body shows it, softly, over their own clothes: red (`#ff2a1f`) where a hit kills, yellow (`#ffc21a`) where it injures. The cross and the mark of a hit use the same two. A switch in
  Settings turns the colour on the body off.
- **Blood is dark.** Fresh it is nearly black where it is thick, deep red at a thin edge, wet and sharp in the light; in two minutes it is brown and dull. Never bright, never pink, never glowing at night: it is lit like the ground it lies on.
- It goes where it would go: drops fly on and leave longer marks the flatter they land, a pool spreads slowly from under whoever lies still and runs downhill, a wall gets a blot with threads running down, shoes and tyres carry it on and leave less
  each time. Holes stay where the round went in, on skin, shirt and jacket; the way out is bigger than the way in.
- **A body falls like a body.** No clip: joints that bend the right way, weight, the ground, walls. A car takes the legs, the hips come up over the hood, the shoulders land on the windshield; they ride there while it holds its speed, slide off when it
  brakes or turns, and go over the roof when it is fast. Only a blast close by or a hundred kilometres an hour takes a limb.
- Who is down and still alive moves, says so, and can be helped. A hand goes to the wound. Who can't stand on a leg turns over and drags themselves off on their elbows, away from whoever did it, and leaves a smear.
- **People help.** Somebody close by runs over, kneels and presses on the wound while another calls it in; medics come running within half a minute. You can kneel and do it yourself. Nobody comes while there is still shooting. A body makes whoever finds it stop
  short, a hand to the mouth, and call.
- **Nobody is hurt on the school's grounds.** Everybody there is grown up (they work there or visit), and whatever you do they get out of the way: no wound, no fall, no colour on the body.

## People (`src/folk/`)

- Everybody on the street is somebody: a name, work, a way of talking, something going on in their life that moves on by the next time you meet, and an opinion of you. Whom you talked to you can meet again near the same place; whoever died does not come back for a week.
- What they say is short, plain and theirs, and it is about here: the heat, the hill, the avocados, what happened round the corner five minutes ago. Nobody explains the game, nobody makes a speech, nobody says the same thing twice in a talk.
- They say what they saw. They fear a drawn gun, they remember being hurt and being helped, and they may call it in.
- **Talking** (`src/social.js`): no menu, no scrim, no pause. One plate low in the middle of the screen: who it is, small in dust ("A stranger" until they have told you their name), what they say, and under it a well of up to six answers, each with its number, the chosen one a
  dusk key. The mouse goes on looking round; numbers, wheel and E, a click or a finger answer; walking off ends it.
- Standing about they do what people do: look at a phone, make a call, look round. Some of them go in at a real door and are gone.

## Garages (`src/garage.js`)

- Where you keep, mend and tune your cars is a real shop, and no two are one kind: ribbed steel on a concrete foot, painted block with a
  thin canopy (1962), a red barn of boards and battens under a rusting gambrel roof, a cedar and white boat house at the lake, an old brick motor
  works with a stepped parapet and its ghost sign. Each has a painted board with its own name, lamps over it, yellow bollards, a meter, tyres and pallets left outside.
- You drive in up a short poured ramp onto a level slab; the slatted door rolls up as you come near. The floor never follows the hill.
- Inside is a working shop: a lift, benches, tool chests, an engine on its stand, drums, a parts counter. Oil on the floor, the paint worn along the
  way in. The room's own lamps light the car, by day and by night. No turntable, no glowing ring, no LED strips.

## Crew garages (`src/games/entrances.js`)

- Each one is its own building, told apart from the end of the street by its outline: the raceway a white pit building with a
  glass control tower and a red roof reaching out over the lane; hide and seek a brick parking house with stepped piers, a
  marquee ringed with bulbs, a water tank and a mural; the jump club an arched hangar with a painted sunburst, a windsock and an
  old plank kicker beside the drive.
- Behind the doors is a lit hall fitted out for what goes on there (pit boxes, parked cars under cloths, a workshop), and at its
  back a second door on the way down. The game's own colour (`GAME_COLORS`) marks each door and nothing else.
- Cars come and go: every minute or so one turns in off the street, both doors roll up for it, and it goes down out of sight. It
  never appears or disappears in view.

### The hide and seek streets (`src/games/hide/`)

- A downtown of about 1910 to 1980 that people still use, not a model of one: brick with stone sills and fire escapes, cast stone, pale stucco, glass and metal,
  side by side; the tall ones step back. Floors, bays and doors have true sizes. A window is set into its wall and has a room behind it, some with the blinds down.
- Street level is shops: each with its own board (invented names only), goods, a door set back; a few have cloth awnings, a hung sign, or the shutter down with paint on it.
- The road is old asphalt as in town (lanes of different ages, tar, patches, oil where cars wait), with worn paint: double yellow, parking stalls, stop bars, crossings.
  Kerbs are 13 cm high and run down at crossings, alleys and lots. The sidewalk is pale concrete poured in squares, some newer, cracked and spotted with gum, right up to the walls.
- Trees stand in iron grates, a kind to a street. Lamps, signals (flashing amber: the traffic here never stops), meters, bins, benches and hydrants keep to the strip behind the kerb;
  2.9 m in from it the way is always clear. Alleys hold skips, sacks and crates along their walls, never in the middle: cars hide there.
- What you would bump into is solid, and nothing else is. Nothing solid stands in a lane, a parking lane or a way in (`node tools/games/hidetest.mjs`).
- Small things are drawn only near you, at 0.6 of the distance on the light settings; behind it all the buildings stay.
- Every building can be entered and climbed: between its shops is a front door under a lit metal canopy, with the building's name over it, a hall, an elevator and a door out onto the roof. There are four
  halls (`lobby.js`: cast stone with walnut and quartz, brick with green tiles, white with oak and concrete, and a narrow one), kept clean: light wear on the walls, none of it peeling. From across the street a hall
  is painted on the glass; the real one is built when you come near (at most two stand at a time, `ways.js`).
- Roofs (`roofs.js`) are flat grey felt in laid sheets behind a parapet, with machines, vents and tanks. People use them: boards with an old sofa and a table under strings of lamps, beds of herbs and small lemon trees,
  solar panels, what workmen left, a painted H on the tallest. A strip from the elevator's door is always clear, and nobody walks off by accident: the parapet is solid. (`node tools/games/rooftest.mjs`)

### Kirkham Raceway's tracks (`src/games/tarmac.js`, `land.js`, `trackside.js`, `pits.js`)

- The road first. It is old asphalt laid in lanes, in stretches of different ages: sun-bleached, newer and darker, cut open and
  filled again, its joints and cracks run with tar. Over that lies the racing: a dark, dull band of rubber on the line the cars
  take (never wet: nothing on a dry road mirrors the sky), darkest where they brake and lean, locked-up tyre marks ending at the corners, crumbs of rubber and dust off the line,
  dirt dragged in at the edges. White edge lines and red and white kerbs, the paint worn through where tyres run.
- Round it the back country: straw-coloured dry grass, bare tan ground along the edge where cars have run wide, raked gravel
  outside the tight corners, grey-green brush further off, golden hills with dark chaparral behind. Green only where someone waters:
  the strip before the pits. Never a lawn all over, and even that strip
  goes to straw in places. Far off the brush closes up; the plain is never hazier than the hills behind it, or it reads as a lake.
- One ground, never two: nothing is drawn under the road, and the land's own mesh stops where the strip beside the road begins.
- Concrete walls in 4 m pieces, scuffed by tyres at the corners; a catch fence where people stand behind; boards of the town's
  own made-up firms. The pits: white walls, a red roof, team colours one to a bay.
- Things that move are few and far: flags, balloons over the hills, marshals, the crowd.
- The stands: steel columns behind the last row, a rail before the first, the raceway's own cloth along the front, faded and dusty.
  People have round limbs, hands and shoes, near and far; everyday clothes, white, grey and denim as often as a colour.

### Things to join in with (`src/outings/`)

- They happen out in the world whether you come or not: a car broken down on the shoulder with its hazards on, a meet in a lot after
  dark, bikes by the trail, fish in the lake. No marker in the air: you see the thing itself, a mark on the map, and a line of text at hand.
- One small panel at the bottom while you do it, in the game's own type: a bar, a mark to hit, one line saying what to press.

## Poway High (`src/campus/`)

- Built from public footprints, survey heights and aerial photos, not from a bought model. Every building is hollow: you
  can walk into every room, and what stops you is what you see.
- **School colors:** green (`#2a6148`; signs `#1f4636`) and gray (`#c9cfcc`), with warm off-white and tan stucco for the walls
  and a darker band along the foot. No other bright paint outside except the courts and the track.
- **The front** on Espola Road is painted the school's green: a wall standing out of the counseling building with the name on it, a band either side. The
  school's shield is ours (a helm over the two peaks), white, silver and green, the same drawing everywhere; never the real logo.
- **Two floors** where the real ones have two: the way up is an open concrete stair with galvanised rails to a landing under a green steel canopy, a ribbed
  silver drum behind it. The theatre is tan plaster round a curved wall of glass two floors high, with a gallery behind it.
- **Glass:** one tint and one frame color a building, the same from inside and out, near and far (`GLAZE` in `src/campus/shell.js`).
- **Outside:** low, flat-roofed classroom buildings with a painted band under the parapet, steel-framed windows in strips,
  green doors, covered walks on thin steel posts along the doors, downspouts, caged lamps by each door, rooftop units where
  the survey shows them. Each building has its letter and name in school lettering, each room its number by the door.
- **Ground:** pale scored concrete with a wide joint every few metres, newer pours a shade lighter; bark and low, dry-climate
  planting in the beds (sage, ice plant, gazania, bottlebrush); lawns only where the photos show lawn. The track is a dusty
  brick red, never orange; the field is striped in two close greens.
- **Inside:** light walls with a dark rubber base, speckled tile or carpet, a hung ceiling with panel lights. Furniture says what
  the room is for: a board and rows, pods or a horseshoe of desks; lab benches and hoods; saws and lifts; music risers.
  Posters, boards and banners are our own drawings: no real sponsors, students or staff named, no real class schedules.
- **Stairs** have a rail on every open side and are closed in underneath; you never see or walk into the back of a flight.
- Doors open by themselves for whoever walks up. A building's glass clears, and its inside is built, as you come near.

## The small things of a street (`src/world/streetkit.js`, `streetmodels.js`, `streetlife.js`, `streetplan.js`)

- **No bare street.** Every length of street has what a real one has: manholes, valve covers and utility lids, oil where
  cars park, the utilities' paint, what's been dropped in the gutter. Every house has its bins, meters, mailbox and AC unit,
  and some of what people leave about: a mat, pots, a hose, a hoop, chairs, a scooter. Every shop front has something on
  its walk, and behind the shops stand the skip, pallets, crates and boxes.
- **Placed by reason, not by dice alone:** bins at the garage corner or at the curb on collection day; litter thick by shops
  and main roads, thin on quiet streets, next to none in the country; trolleys at a grocer's, racks at a cycle shop. A door,
  a drive and a walk stay clear. The same spot always has the same things.
- **Yards collect things** (`src/world/streetjunk.js`): tyres, lumber, a dead washer, a sofa at the curb. How much goes by the neighbourhood, from almost
  nothing on an estate to a street its own people are still building in Tijuana. A few things against a wall, never a dump.
- **Nothing soft is geometric.** Bags slump on a flat foot, fold and are tied in a knot; paper is crumpled, cans are
  crushed, boxes sag and their flaps hang, bins are warped and grimy with lids that don't quite shut. No straight edge or
  flat face on anything that's thrown away.
- **Everything is worn:** paint lost at the edges to primer or rust, dirt at the foot, a scanned surface under the colour.
  Colours are faded, never pure.
- **Every name is invented,** and printed on one sheet (`streetkit.js`). No real maker, shop or utility.
- **Cost:** one material for all of it, one draw for each kind at each of three levels of detail, fading in and out by dither.

## Water (`src/world/water.js`)

- **Waves** (`src/world/waves.js`, one for all the water): never a pattern you can see, never a few big rollers on a small lake. The wind raises waves of
  every length at once, short ones as steep as long ones; crests pointed, troughs wide and flat. How much of the long ones a water gets goes by its size
  (`WATERS`: a pool only wrinkles, Lake Poway has many small flat waves, the sea all of them on top of its swell). The wind lies on it in patches. Far water
  is dull silver, near water sharp; the sun breaks up into glitter. Boats leave a wake and a trail of foam that thins into lace, swimmers and drops leave rings.
- **Pools:** clear as glass: a white plaster shell, a 15 cm band of blue mosaic tile at the waterline, a shallow end
  with steps sloping to the deep end; the water itself is a Fresnel mirror over the shell, which turns turquoise with
  depth and carries the sun's caustics. Some are lit at night. Cast coping, a light concrete deck, the ground and grass
  cut out round each pool (`setPoolHoles`, `src/nature/ground.js`).
- **Lakes** (`src/world/lakes.js`): under many small flat waves the colour of the sky a good way up, deeper and greyer than the sky itself. In a photograph from the
  hill above Lake Poway's spit the water is (75, 129, 181) at the far side and (78, 131, 181) nearer by, under a sky of (177, 217, 240) low down: never near black, never
  turquoise. Wind-roughened water is no mirror: hills lie in it as a soft smear, or not at all at noon, never as a sharp picture and never as dots.
  At the edge it is clear: the sand itself with the sun's net of light on it, then a dull olive-teal at a metre, then lost in the blue by three, with no line anywhere
  and never emerald. Waves cross it with the wind, smaller in the
  lee and near the shore, with gusts darkening it in patches and calm slicks between them; whitecaps when it blows, rings
  where rain lands, foam lapping along the edge. The land always meets the water in a bank: the ground slopes down
  under it with no gap, step or water standing proud. From the water out: the bed seen through clear shallows, wet dark
  decomposed granite and mud, stones, a drift line of dry reed and twigs, then brush. Never lawn to the waterline.
  Tules stand in the shallows in patches, granite boulders here and there along the bank.
- **Water mirrors what is there** (`src/world/waterfx.js`): the far bank, the trees, a boat, the lights at night, broken up
  by the ripples; where nothing on screen answers, the sky. Lakes, creeks, pools and the sea alike.
- **The sea:** swell lines up with the shore (it reads the distance to land), builds, breaks and runs up the sand as
  whitewater; Pacific blue-black offshore, green over the sand. Beaches get lifeguard towers, umbrellas, towels, boards.
- **Fountains:** tiered cast stone, water sheeting off each bowl, a jet, spray, on a round paved court.
- **Creeks** (`src/world/streams.js`, traced from the terrain by `src/world/streamtrace.js` into `data/streams.json`):
  they run in the valley bottoms where the land drains, not where a map says, and go under roads and lots through
  culverts. Clear tea-brown water, olive-dark where it's deepest, the sand and cobbles of the bed showing at the edges,
  a band of dark wet sand either side and no grass in the bed. The ripples run downstream on a flow map, faster down
  steep stretches, where it breaks into a lace of grey-white bubbles with the dark water in its holes (never a solid
  white patch) and throws spray. Seasonal like the real ones: full after the winter
  rains, by late summer a thread of water and pools in a dry bed.

## Streets, edges and nature

- Streets end the way Poway's do: cul-de-sacs among houses, barricades with END markers elsewhere (`src/world/roadends.js`).
  A cul-de-sac's circle is as big as the houses round it leave room for, with its walk and a bit of yard, never through a
  house or another street; where even a small one won't fit there's a barricade.
- **What leads to a front door is laid out before the lots are:** every house's front walk, porch, steps and drive are kept
  clear, and each lot is fitted round its neighbours' (`lotKeep`, `src/world/pads.js`), so no yard or retaining wall ever
  stands across a door, a drive, a house or a street.
- **A garage has a drive** a car can use, however short, or the house has no garage on the street (nor has one where a
  street close by climbs across the door).
- **A drive meets its garage square:** the last stretch before the door is graded to the sill (`apron`), with a low concrete
  edge where the ground beside it is lower. A front door above the ground has a stoop with steps you walk up; one below it
  has a path cut down to it.
- House fronts have depth: stoops, beds with mow curbs, sills, trim, lanterns, mailboxes, curb cuts, side gates.
- Hillside lots are graded, never a house on stilts down the slope: the house and its side and back yards sit on a
  level terrace at the height where the driveway meets the garage (the front yard keeps its grade); a steep back yard
  steps down (or up) in up to three terraces, no wall between them over 2.4 m, every one reached by stairs, every side
  yard by a gate (with steps where the ground beyond is higher or lower). A pool sits whole on one terrace, and its deck stops where the terrace does. Walls along
  the lot lines, stepped down the slope, hold up to 3 m of ground (more only to keep a pool level), with the fence over
  the higher side by neighbourhood: stuccoed block, block with pilasters, stone pillars with cast caps, wood boards,
  white vinyl, a split rail in the country; open wrought iron on the side with the view. Some lots round a corner in a
  curved wall. Shrubs line the walls inside, a tree stands in a back corner. Side-yard walls stop half way to the
  neighbour's house.
- Main roads with houses backing onto them get tan split-face block walls with pilasters; country roads get white
  ranch fences; estates get stone pillars and open iron gates.
- Every yard is fenced to suit its house, on level lots as on graded ones: cedar boards on posts (new, stained, redwood, silver
  with age), slumpstone, split-face or stuccoed block with a cap and often pilasters, white or almond vinyl, stone, split rail out
  in the country. No plain slab walls. The side gate stands open.
- **Parking lots** (`src/world/parking.js`): paved in asphalt cut along the ground mesh's own triangles and laid on it,
  with 4 m round each lot, so no grass, photo or strip of ground shows through or between lots; the banks beyond are
  planted in ice plant; stalls painted; each double row of stalls ends in a curbed bark island with a tree and a light;
  lights down long rows; a concrete apron straight off the curb where a lot meets its street. The drive aisles the map
  draws through a lot are asphalt like the lot, never a house driveway's concrete.
- Trails are decomposed granite (`SURF.path`): compacted down the middle, loose at ragged edges, stones along them.
- **A path lies in the ground, never on it** (`treadAt` in `src/world/trails.js`, `path()` in `src/nature/paint.js`): one line with a width and
  a soft fall at each side, as a landscape spline has, and everything goes by the distance from it. The tread is worn into a shallow trough, bare,
  pale and smooth; what's kicked out of it lies along the edges as crumbs and stones in a low, broken bank; beside that the grass grows
  longer, since nobody treads or mows there. A track that's driven has two ruts and short grass between. No path has a straight edge.
- Roads are graded like real ones (`src/world/roadsurface.js`): long, smooth grades (a parkway or arterial evened out
  over a longer stretch than a hillside street, a lane or a drive), never a roller coaster over every bump of the
  land, and never more than a few metres off it (no road rides over a canyon on nothing); every road, curbed or not,
  stands on a graded strip of ground that runs from its edge back down (or up) to the land, so no edge of asphalt,
  shoulder or walk ever floats over the land or sinks into it. Where roads meet, or run close by each other, they are
  one surface: the lesser one eases into the greater over its last 10 m, and there is no step anywhere on the asphalt. The strip stops short of other paving (another road's
  asphalt, walk or shoulder, a corner, a parking lot) and never lies over it; a house's drive and walks lie on it.
- **Bridges** (`src/world/bridges.js`, `data/roadlevels.json`): roads are at the level the map gives them. An overpass
  stands high enough for a truck under it (6.9 m over the road beneath, 3.6 m over a path), level across its span and
  easing down to the land over at least 30 m at each end, where it meets the street carrying on and any side street
  at the same height. Caltrans-style: a grey concrete box-girder deck 1.5 m deep with a plain fascia, a sloped type 60
  barrier along each edge (one in the middle where two decks run side by side), bents of round columns under a cap
  beam every 26 m or so (never on the asphalt beneath), and a seat-type abutment where it lands. A creek bridge is the
  same, low over the water.
- The aerial photo never shows on the ground (`src/nature/ground.js`): it only decides which ground lies where. Each
  ground is painted in its own colour, near and far: tan decomposed granite, golden thatch (olive where it's greener,
  straw in the sun), lawn, leaf litter and bark mulch, warm granite, beach sand. Past the first few metres, dark wild
  ground takes the colours of the brush standing on it, and from off the hills read as they do in photos of Lake Poway and Iron Mountain:
  a warm brown-tan on the whole, not a grey-green. South and west faces are the thinner: olive brush, rust-brown where the
  buckwheat and chamise have gone to seed, reddish granite soil showing in every gap. North faces are darker, greener and closed.
  Granite is pale grey, hardly tan, in clumps and slabs.
- Ground never shows bare and flat: lawns are dense, wild ground is golden oats and brome (knee to thigh high, and
  some on every patch of natural ground, not only where the photo reads as grass), bushes in clumped stands, pebbles
  and stones; lawn and garden edges fray and lawns have worn patches. It is the dry season: the wild grass is cured
  straw, gold and red-tan (brome lower and redder, oats taller and paler), green only down the drainages, and it grows
  thick, in clumps: each clump shares its height, its lean and its tone, and where the ground is thin there are fewer
  clumps, never lone hairs. Bare decomposed granite shows between the drifts, on steep rocky ground and under thick
  scrub. Plants part round you and your car only a little: a gentle lean
  within a metre or so, never a flattened circle. The grass runs on past the near ring in
  coarser rings of wider tufts (lawn to ~55 m, where a blade is under a pixel and the ground has its colour; wild grass to ~300 m on High), so it never ends in a circle round you.
  Grass grows only where plants may: never on roads, tracks, courts or lots, nor up through a drive, a walk or steps.
  Round a house the brush is cleared, as the fire code asks: stubble by the walls, half height across the lot. No growth
  stands in rows. Lawns are watered ground in yards, parks and fields; bright green anywhere else is a treetop.
- **Grass is blades, not cards** (`bladeTuft`, `groundcover.js`): all of a lawn, out to where a blade is under a pixel (whole ones to about 10 m, then
  one triangle each, wider and fewer), and wild ground to 20 m. Every blade is its own strip, tapered, bent and leaning its own way, a few millimetres wide, each a little lighter or darker than the next, dark at the
  root, glowing with the sun behind it. Wild oats stand over the rest on thin stalks with spikelets hanging from them. On wild ground
  the scanned cards take over further out, grown in as the blades sink. Off on Low, which keeps its cards. No fans, no stars, no flat-bottomed cut-outs.
- **Turf** has one colour for the ground and the blades on it (`TURF_GLSL`, `ground.js`), so no tuft stands out from the lawn
  it grows in. In the sun it is a warm green, about (122, 132, 64) on screen, dusty, as in photographs of Poway's parks. **A park or a playing
  field is clean and crisp**: cropped to five or six centimetres, unbroken, with a faint mowing stripe, worn only at a goal mouth or
  under a tree. **Crisp is not flat: no lawn is ever one green sheet.** Blue-green fescue, yellow-green rye and pale Bermuda grow blade by blade
  through each other, one kind thicker here and another there. The turf stands in tufts a hand across and humps a stride across: the hollows
  between lie in shade, the sunny sides catch the light, and the lower the sun the longer that shade. It is dark down between the
  blades and bright at their tips. Yards have the most character: dark fescue, bright rye, and a few of Bermuda gone tan for the winter. In each: round
  patches of clover with white heads, dandelions and small yellow daisies (few in a park), straw where the sprinklers miss, light shining
  through the blades against the sun. The variety is fine and mixed, never blobs or camouflage. Over that lies what use has done to it, painted by rule as an artist would by hand (`src/nature/paint.js`): short cuts worn to the earth, goal mouths, dry clipped edges along paving, darker rings round a leaking sprinkler, dog spots, gopher mounds, longer grass against walls. It is mown in stripes, 1.9 m wide on parks and playing fields (and shorter there), faint
  in a yard: light where the blades lie away from you, dark where they lie toward you. Turf stops where it is too steep
  to mow (parks past about 15 degrees, yards past about 25). Lawns are scanned Bermuda grass
  tufts; the wild grass mixes two scanned clumps with scanned dry stalks and brome rising out of it (golden seed heads).
  Gazania (yellow and orange daisies) in beds round some foundation shrubs and among the ice plant on lot and freeway
  banks. Grass and the ground's pebbles, stones and dead
  branches grow denser on stronger presets (Medium and up denser than before 0.12.3), and the grass up to twice as
  dense again where the machine has time to spare (Detail by preset); none is drawn behind the camera.
  Near you (~25 m) the bare ground carries scanned stones and dead twigs lying on it, thickest where it's bare.
- A school campus meets its street behind a galvanized chain-link fence at the back of the sidewalk, with brush and
  bigger shrubs behind it, never bare dirt; where the street has room for it, the curb in front is lined with parked cars.
- Nobody parks where there's no room between the lane and the curb (Espola and Poway Roads have none), at a painted
  curb, a drive, a corner or a signal; never a wheel on the walk.
- Where you start: on foot, never in a car. A first game (solo or online) starts at Poway High's front gates by the
  flagpoles, facing the school; after that, solo and online each put you back where you last were in that mode (kept
  apart, so a server never moves your solo game). The car you left in is parked at the curb beside you.
- Parked cars along the curbs are the same for every player: each space's car, its model and paint come from a hash
  of where the space is, never a random pick.
- Trees: coast live oaks at their real size (wider than tall); leaves bright where the sun reaches, dark deep in the
  crown; real meshes out to ~85 m on High. Leaves are dry-season: dusty olive, grey-green and a touch brown, never
  lime or emerald (lawns and irrigated yards are the only bright greens). Every trunk is rooted: it stands on the
  lowest ground under its foot, so on a slope it goes into the hill rather than floating over it.
- **Wild shrubs** (`src/nature/wild.js`): the real plant communities, not one shrub everywhere. Coastal sage scrub
  (grey-green California sagebrush, buckwheat with rust-brown seed heads, silver white sage, black sage, deerweed,
  chaparral yucca rosettes) on the dry south faces and the low hills; chaparral (olive-black chamise with rust flower
  heads, dark ceanothus, red-barked manzanita, scrub oak, toyon with its winter berries, laurel sumac, lemonadeberry) on
  north faces and higher up; oaks, toyon and laurel sumac down the drainages; prickly pear and yucca on rocky ground;
  golden grass and bare dirt on the flats. Each grows in patches of its own kind.
  **The hills are covered** (`src/nature/brush.js`): seven or eight tenths of a brushy slope is shrub, waist to head high, with small tan gaps and
  the odd clearing, the south faces a little thinner, as in photographs of the Elfin Forest and Lake Poway; and it goes on that thick to the far
  ridges, never a sprinkle of dots. On the sea bluffs it is low, dense and dark, clipped by the wind, with sand showing between. Brush is cleared back ~30 m round houses (fuel clearance), and nothing wild grows
  on roads, walks, driveways, lots, pools, pads or inside a property's walls and fences; no shrub's crown hangs over a
  sidewalk. Where a plant stands is a hash of where it is: the same plants in the same places every visit.
  Each is grown from its stems to sprigs of real-size leaves (`growShrubs`, `CROWNS` in `src/nature/proctrees.js`):
  laurel sumac a fresh green dome to the ground, its leaves folded along a red midrib, bronze at the tips, dry
  rust-brown flower heads on top; lemonade berry lower, wider, darker; manzanita grey-green on red limbs. A plant looks
  the same near and far: same colour, same light, no black crowns and no lime ones.
- **Leaves are not flat paint**: up close each is modelled by its own light and shade, waxy side to the sun, glowing yellow-green
  against it; further off the crown as a whole has its lit side and its dark heart.
- **Bark has depth.** Every grown tree wears a scanned bark in its own colour (`tools/nature/pack_bark.py`): oak, olive and
  pepper grey-brown and furrowed; blue gum smooth cream and blue-grey under hanging brown ribbons; sycamore chalk white
  with grey and tan plates; pine cinnamon plates; manzanita dark mahogany and peeling, never a painted red; scrub stems stringy. Its height map cuts the
  furrows up to 2 cm deep near you (`vegetation.js`): they shift as you walk past, are darker inside, and take the sun
  on their edges. The bark goes a whole number of times round a trunk: no seam.
- **The scrub is real species**: chamise, buckwheat, the sages, coyote brush and monkeyflower are clippings of grown plants
  (`tools/nature/pack_sprigs.mjs`), as are oleander, rosemary and boxwood in the yards; the rest are drawn to match them: true leaf shapes, forking twigs, light in front and shade
  behind. It is winter: chamise and buckwheat carry last summer's flower heads dried rust-brown, black sage its dark seed
  balls; coyote brush is the bright green one. Nothing blooms white or lilac before spring
- **No trees in the scrub**: on sage scrub, chaparral, grass and rock the dark crowns in the photo are shrubs (laurel sumac, scrub oak, toyon,
  lemonade berry), under 4 m. A tree grows wild only where water gathers: live oaks down the draws and canyon floors, sycamores along the
  creeks, and in the woodlands the vegetation map shows. Eucalyptus, pepper and pine are there because someone planted them: by a house, a
  ranch or an old road, never alone on a ridge.
- **Wild grass** stays wild: oats and brome on hills, banks, verges out of town and vacant lots. None in a yard: a front yard is a
  mown lawn or a dry garden of gravel, granite or bark with a few plants in it.
- **Yard shrubs** (`growShrubs`, species `shrub`): what people here plant. Indian hawthorn, boxwood, oleander, rosemary,
  lantana, bougainvillea, variegated pittosporum, red-tip photinia; a house has two kinds along its front, not one of each.
  Coyote brush, broom baccharis, goldenbush and last year's dry brush (`bush`) on roadsides and old cuts; ice plant is a mat.
  Nothing is planted on a walk or indoors, and a crown keeps clear of both.
- **Houses on slopes**: level with their street side. A lot is graded flat where it can be (`src/world/pads.js`); where it
  can't, the house alone is cut into the hill at its front's level (`cutIn`), with a metre of path round it and a
  retaining wall behind, and keeps the storeys it has. Only where the cut would be over 9.5 m does it step up the hill.
  Where the ground falls away it shows lower levels with windows (`hillside`), never a tall blank wall. Every house has one front door, on its main street wall, and windows beside it.
- **Shade is never black**: contact shade stops at 42% of the sky's light.
- **Nothing floats**: every car and person has a soft dark patch on the ground under it (`src/world/contact.js`), on every
  preset. Where people and cars are left out of the sun's map (Low, Potato) it is stronger, and a soft shadow lies away from the sun; it softens and fades as a car leaves the ground.
- **Rain shaped the hills** (`data/erosion.webp`, `src/world/erosion.js`): every open slope is cut by ravines, gullies and rills that branch
  and join downhill, over the measured shape and never more than 2.4 m from it. A gully's floor is pale washed grit, its sides hold
  the greenest, closest brush, the spurs between are thin and bare. The ground shows no triangles, near or far. Yards, lots, roads
  and lawns are smooth: none of it reaches them.
- **Granite:** boulders are weathered grey-tan granite, never orange; on rocky hillsides they lie in piles and
  clusters round the big ones the photo shows, with decomposed granite and stones round their feet. Each is a sculpted stone in a
  scanned skin, split along its joints, with lichen on top and soil stain at its foot. None floats or balances on its edge: it sits a fifth or more
  in the ground, the soil banked up against it, cobbles and gravel fallen round it. Bare dirt shows in
  footpaths, firebreaks and the clearings in the scrub.
- **Nothing pops:** grass, plants, rocks and ground layers keep their places at every distance; distant plants fade
  out over a band (dithered), never vanish at a line; grass thins by shrinking into the ground, not by blinking out;
  a shrub's model, its card and the further card trade places through a dither over several metres, each plant at its own moment;
  no two ground layers lie in the same plane (no flicker).
- **What grows where** (`src/world/biomes.js`, baked by `tools/world/biome.mjs`): the whole box, core and 50 km round
  it, follows the real plant communities, from the vegetation map of western San Diego County (CDFW ds2964) and,
  past its edge, from the ground (height, slope, the way it faces, the creeks it drains to, the rain shadow east of
  the mountains). Grey-green coastal sage scrub on the south faces and toward the sea, lemonadeberry and prickly pear
  on the bluffs; olive-black chamise and mixed chaparral on the hills, densest on north faces, with granite showing
  through; coast live oaks in the canyons, blue-grey Engelmann oaks over golden grass in the high valleys (Ramona,
  Warner Springs); bright sycamores and willows down every creek; avocado and citrus groves on the north county hills;
  Torrey pines at Torrey Pines; Jeffrey and Coulter pine with black oak on Palomar, Cuyamaca and round Julian, meadows
  in their flats; pinyon and juniper on the slopes dropping east, desert scrub on the Borrego side. The ground
  under each takes its colour: sandy and pale toward the coast (sandstone, not granite, in its bluffs), tan granite
  inland, darker loam and needles under the pines, pale and varnished on the desert side. Biome edges fray and wander;
  they never follow the 31 m cells. `?dbg=biome` paints each biome flat, `?dbg=slope` the ground's rock / grass /
  scrub split.
- **Steep ground is rock** (`src/world/cliffs.js`): from about 34 degrees the soil thins and stones show, from 38 the first ledges stand out,
  past 48 it is all cliff: upright faces, ledges, blocks along the rock's joints, modelled. Granite inland, tan sandstone with bands of
  cobble toward the coast. Shrubs, trees and grass thin out over the same range; on the rock itself only dry moss and dead tufts in the cracks.
- **The weather is San Diego's** (`climate` in `src/clock.js`): rain is rare and falls from November to March, hardly ever from May to
  September; grey mornings in May and June, burnt off by eleven; Santa Anas from October to January. The hills green only faintly in March.
- **Freeway roadsides** (`src/world/freeway.js`): what the signs say is what the real ones say (`assets/world/signs.json.gz`, from OpenStreetMap):
  exit numbers, routes, streets. Guard rail where the bank falls away, sound walls before houses, chain link at the outer edge only.
- Everything outdoors moves in the wind, each plant on its own phase, with gusts rolling across the land as waves:
  grass, shrubs and trees near and far (the far trees sway like the near ones, so the hand-over doesn't jump).
- Fences and walls are physical: cars smash through wood fences easily and block walls only fast, and pay for it.
- The sky moves: clouds billow and drift, fair-weather cumulus come and go, and their shadows cross the ground.
- A fair-weather cloud is one whole cloud with billows on it, white in the sun, grey only underneath: no loose balls of cloud about it, no straight sides, no combed streaks.
- Clouds have depth from Medium up (`src/clouds.js`): cumulus stand on flat feet 1.4 km up, a kilometre and a half tall at
  most, soft wisps below and cauliflower heads above, bright where the sun gets in and never darker than a blue-grey
  underneath by day. Fair days have a few, with miles of blue between; the marine layer and rain are a low, even deck. Far
  ones sink into the haze. By night the moon rims them and the towns warm their bellies.
- Dusk is violet overhead and orange at the horizon (`C.duskTop`, `C.duskHor` in index.html), with pink-lit clouds.
- Palms are never ruler-straight: fan palms lean and curve back up, at mixed heights, some trimmed to a boot of leaf
  bases, some in their skirts of dead fronds (`src/nature/proctrees.js`).

## Entries (`src/world/entries.js`)
- Where a neighbourhood's street leaves a main road its name stands on one corner, clear of the walk: a stucco wall
  between two piers, stepped ledgestone, a dressed granite boulder, or a plank under a ranch beam, turn about so no two
  in a row match. Stucco has hairline cracks and splashed soil at its foot, granite has lichen. A bed at its foot. Names
  are made up. After dark the lettering is dimly lit, as from a lamp in the bed.
- One stall sells avocados on the flattest verge of a zone's main road: a plank counter, a faded awning, crates, a cash box.

## The water works (`src/world/waterworks.js`)
- Above the school: welded steel tanks on ring walls, chalked cream paint with rust run down from the seams, a caged
  ladder and a rail at the hatch; open concrete basins with water a little under the walls; a reservoir under a tan
  floating cover with troughs where rain gathers; chain link round it, open at its roads.

## Power lines (`src/world/power.js`)

- Transmission lines go where OpenStreetMap has them (`assets/world/power.json`, `tools/world/power.py`); street lines
  only along rural and estate roads, because Poway's tracts are fed underground.
- Every structure is modelled to its hardware: weathered wood with checks and old staples, crossarms with braces and
  through-bolts, pin and post insulators, transformers with cutouts, guys with yellow guards, lattice with X-bracing.
- Wires sag (more on long spans) and are never thinner than a pixel; aluminium reads grey against the sky, not white.

## Boats, marinas and the beach (`src/world/boatmodels.js`, `harbor.js`, `surf.js`)

- Hulls are lofted (deep V aft, fine entry, chines, flare), never boxes. White gelcoat is the norm; navy, red and
  green hulls are the exception. Bottom paint below the waterline.
- Marinas come from the mapped docks; the bigger the slip, the bigger the boat; boats bob out of step with each other.
- Beaches have surf rental shacks by the towers, boards stuck in the sand, boards on car roofs in the beach towns.
- Sand is soft: ruts and footprints, fading over a couple of minutes.

## Sketchfab models (`src/sf.js`, `src/world/sfplace.js`, `assets/sf`)

- Found and fitted by `tools/sketchfab/` (real size, standing on the ground, the front to +z) and credited on the
  menu's Credits screen and in `assets/sf/CREDITS.md`. CC0, CC BY, CC BY-SA and CC BY-NC only, so no ads or paid
  items while BY-NC models are in the game. No game or film rips, no real people, no brand storefronts.
- Cars: every car in the game is a high-poly Sketchfab car (at least ~45k triangles in the source, its wheels its own,
  `tools/sketchfab/roster.mjs`); the old stock bodies and the low-poly models are gone, and a name that meant one (a
  save, a mission, the room) now means the high-poly car that took its place. Each is its real car's length and has
  its numbers (mass, power, torque, drivetrain, gears, top speed: `src/carphys.js`). A street fills with the cars
  common on Southern California roads, nicer ones where the money is; classics and imports now and then; concept,
  race and military cars only at the dealers. Buses are minivans until there's a high-poly bus. The dealers sell every
  one under a made-up showroom name (`tools/sketchfab/names.mjs`): a maker that sounds a little like the real one, a
  word from the desert or the coast, the year. Real makers and models are named in the credits only. They keep their
  own materials except the paint (it takes the car's colour, clear-coated), the glass (the game's) and the lamps (lit
  at night, the tail lamps bright under braking); their untextured parts are sorted by what they are, chrome (mirror
  bright), satin metal, rubber and black plastic (dark, rough, no shine), gloss and plain plastic. On the road a car
  sits on its springs: nose down under the brakes, squatting as it pulls away, leaning out of a turn (an SUV more than
  a sports car); its wheels turn at their own speed (a locked or spinning one shows) and the fronts steer at their
  real angle. Further off a
  car keeps its shape and colours for less: past ~70 m no cabin or badges, past ~110 m its paint and everything else as
  one piece in each part's own average colour, past ~170 m a lofted stand-in of its own profile in its paint colour
  (dark glass band, dark tyres), past ~560 m not drawn (all longer on High and Ultra, shorter on Low and Potato).
- Tyres on the ground (every car, other players' too): near-black rubber marks on paving and parking lots only where
  a tyre slides or locks (a hard stop marks all four from the start), fading over 45 s; brown ruts in the dirt, a
  minute; white smoke only in a hard slide; tan dust off the pavement, thicker in a slide, none in the rain.
- The rest fills in what the code doesn't build or grow: street furniture by neighbourhood, people at work by their
  door (uniforms only there), everyday people standing about where it's busy, the club strip's doormen and crowd, a
  place's own vehicle (fire truck, ambulance, school bus), garden plants (citrus, olive, bird of paradise, agave,
  yucca, prickly pear). Never palms, gums, live oaks or cypress (grown in code), and nothing the beach code already
  lays out (umbrellas, towels, boards).

## The club (`src/world/club.js`)

- The Velvet Javelina, a cabaret lounge on open ground by the Carmel Mountain Plaza club strip: dark stucco, the name
  in pink script neon over a canopy, a doorman in a suit and shades at a velvet rope, a paved apron to the street.
- Inside it's lit only by what glows: stage-lip strips, coloured beams through the haze, the bar's back-lit shelf, a
  disco ball. A pleated red curtain behind a black gloss stage, a DJ booth, booths and high-tops.
- The dancers dance in their party outfits. Nobody undresses, whatever the settings.

## Two wheels (`src/twowheel.js`)

- Beach cruisers, step-through scooters and rental kick scooters; the rider is the player's own avatar, posed on the
  saddle with feet on the pedals and hands on the grips (`ride()` in `src/humans.js`), leaning into turns.

## What people wear (`src/wardrobe.js`)

- Hats, glasses, things round the neck and on the back are built in code at real size: matte cloth and felt, metal
  that keeps its colour where there's no sky to mirror, no logos. Colours come from small named palettes, muted except
  safety colours and the lei.
- Each is fitted to the person from their own mesh and moves with them: a hat on the skull (over the hair, not a bun),
  glasses just clear of the brows, chains and leis along the collar, straps over the shoulders and across the chest,
  packs flat on the back.
- Whoever already has something on their head or over their eyes (a hood, a keffiyeh or hijab, a uniform cap or
  helmet, a mask, a visor, their own glasses) keeps it: no hat or glasses goes over it.
- Height and build change a body by a few percent, never into a caricature.
- Everyday things cost cash; the flashy and the job-related come with an achievement or a career level, and uniforms
  with the work they stand for.

## Zones (`src/world/zones.js`)

The county by money and character: rich (La Jolla, Del Mar, Rancho Santa Fe, Coronado, Fairbanks Ranch), comfortable
(north Poway's Green Valley and High Valley, Rancho Bernardo, Scripps Ranch, Carmel Valley, Point Loma), downtown,
beach towns, working neighbourhoods (Barrio Logan, City Heights, National City, El Cajon, Escondido, Chula Vista), and
the back country. A zone sets the car mix, cash and loot, and the police presence (more patrols in rich areas and
downtown).

## Sound

- The main theme (*Descent into Luxury*) owns the menus: main menu after the loading screen, and the pause screen.
  Going into the world never drops to silence or a beep: the theme crossfades into an exploring song (theme out over
  about three seconds while the song comes up under it), and joining a server keeps the theme playing until you're in.
- On foot the game's exploring songs take turns with silence, so the place can be heard: birds and a hawk by day,
  crickets and coyotes at night, wind gusts outdoors. In a car it's the radio; a supercar comes on to *Out of Pocket*.
- A shot is layers: the action, the crack, the body, then the place answering (a valley rolls for a second, an indoor range slaps back hard and short). Steel
  rings at its size's own pitch, brass tinkles late. On a range the ear muffs are on: the crack goes, the thump and the ring stay.
  In any other room the walls and the ceiling answer within a few hundredths of a second and it is over, sooner in a small room; from indoors a shot outside is a dull thump (`tools/audio/heard.mjs` measures it).
- Thunder follows lightning by the speed of sound. Rain and wind are muffled indoors and in cars.
