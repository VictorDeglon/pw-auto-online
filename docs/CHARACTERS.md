# People

How the people in Poway Automobile Online are to be made: what the big studios do, what of it works in our browser renderer, which tools and scans we may publish, and how the scripts in `tools/humans/people/` turn a small description into a person.

- [What AAA games do](#what-aaa-games-do)
- [What works in three.js 0.160](#what-works-in-threejs-0160)
- [Tools and licences](#tools-and-licences)
- [What we use](#what-we-use)
- [How a person is built](#how-a-person-is-built)
- [What was downloaded](#what-was-downloaded)
- [Rounds](#rounds)

## What AAA games do

### Shape and budgets

A hero is one continuous skin over a scanned or sculpted head, with edge loops round eyes and mouth so that they can close and stretch.

| | Head vertices | Hair vertices | Face joints | Blendshapes |
|---|---|---|---|---|
| MetaHuman LOD0 | 24,000 | 30,000 | 713 | 669 |
| LOD1 | 12,000 | 15,000 | 529 | 0 |
| LOD2 | 6,000 | 10,000 | 397 | 0 |
| LOD3 (where phones start, 2K maps) | 2,500 | 3,000 | 283 | 0 |
| LOD5 | 560 | 500 | 70 | 0 |
| LOD7 | 130 | 100 | 26 | 0 |

Source: [Epic's LOD table](https://dev.epicgames.com/documentation/en-us/metahuman/platform-support-and-lod-specifications-for-metahumans). Kratos in 2018 was about 80,000 polygons, 32,000 of them in the face ([PlayStation Blog](https://blog.playstation.com/2019/12/16/the-polygonal-evolution-of-5-iconic-playstation-characters/)). Digital Ira was about 18,000 triangles with 4K maps ([FaceWorks](https://reedbeta.com/talks/faceworks/gtc-2014-faceworks.pdf)): past a point the realism is in the maps and the light. Horizon Forbidden West made 168 heads and bakes a separate normal map for each LOD ([Game Developer](https://gamedeveloper.com/gdc2022/creating-and-integrating-the-many-faces-of-horizon-forbidden-west)). Figures quoted online for The Last of Us Part II, Uncharted 4 and Red Dead Redemption 2 could not be traced to the studios, so none are given here.

### Skin

- **Shine.** Skin reflects 2.8% head on (index 1.4) ([GPU Gems 3](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch14.html)). One lobe looks like plastic. Two do not: 85% broad, 15% tight for the oil ([Jimenez, GDC 2013](https://www.iryoku.com/downloads/Next-Generation-Character-Rendering-v6.pptx)).
- **Roughness changes over the face.** From measurements ([Weyrich 2006](https://cdfg.csail.mit.edu/pdf/journal/2006-weyrich-analysis-of-human-faces-using-a-measurement-based-skin.pdf)), converted here to game roughness: cheeks .51, nose .47, lips .36, ears .64, lower lid .25.
- **Light under the skin.** Red travels furthest, so shadow edges turn red and pores fill in. Done as a blur of the lit skin ([separable SSS](https://www.iryoku.com/separable-sss/downloads/Separable-Subsurface-Scattering.pdf), [Burley's profile](https://www.advances.realtimerendering.com/s2018/Efficient%20screen%20space%20subsurface%20scattering%20Siggraph%202018.pdf)) or looked up from the skin's curvature ([pre-integrated](https://blog.selfshadow.com/publications/s2013-shading-course/rad/s2013_pbs_rad_notes.pdf)). Ears and nostrils glow by thickness.
- **Detail in layers.** A 4K map for the face, and a tiling map of cells and pores, one tile about 2 cm, for close-ups.
- **Blood moves.** Wrinkle maps blend in with the expression, and so does colour: a pressed lip pales, a raised brow reddens ([Jimenez 2010](https://www.iryoku.com/skincolor/), [MetaHuman's animated maps](https://dev.epicgames.com/documentation/metahuman/metahuman-materials-and-textures?lang=en-US)).

### Eyes

An eyeball is 24 mm across, the cornea a tighter bulge of 7.8 mm radius, the iris 11.7 mm wide and behind it. Games build it in layers: a clear shell with the bulge, an iris seen through it (refracted), a white that is not white, a tear line along the lower lid, and darkening where the lids shade the ball ([Jimenez](https://www.iryoku.com/downloads/Next-Generation-Character-Rendering-v6.pptx), [Naughty Dog, SIGGRAPH 2020](https://s3.amazonaws.com/nd.images/research/2020_siggraph/NaughtyDog_TechArt_TLOU2-final.pptx)). The lid shading matters most: without it a perfect eye stares.

### Hair

Hair is mostly still cards: 500 to 1,000 ribbons, 18,000 to 55,000 triangles, in four or five layers from a dense under-layer to loose strays, with maps for coverage, strand id, depth, root and direction ([80.lv](https://80.lv/articles/making-hair-and-beards-for-aaa-games/), [Epic](https://dev.epicgames.com/documentation/unreal-engine/creating-hair-cards-and-lods-using-hair-card-generator)). It has two highlights, one white and one tinted, both shifted along the strand ([Scheuermann](https://history.siggraph.org/wp-content/uploads/2022/12/2004-Talks-Scheuermann_Practical-Real-Time-Hair-Rendering-and-Shading.pdf), [Karis](https://blog.selfshadow.com/publications/s2016-shading-course/karis/s2016_pbs_epic_hair.pdf)). Self-shadowing is what stops it glowing. Lashes, brows and stubble are bound to the skin so they follow the face ([Unity's digital human](https://github.com/Unity-Technologies/com.unity.demoteam.digital-human)).

### Teeth, cloth, faces

- **Teeth** are ivory, get the eye's wet shine, and are darkened strongly toward the back of the mouth ([Unity, Gawain](https://unity.com/blog/technology/making-of-the-heretic-digital-human-character-gawain)).
- **Clothes** are cut and draped as real patterns, then baked down. Tiling weave plus a wear layer that changes colour, bumps and shine together ([Banishers](https://80.lv/articles/don-t-nod-s-banishers-character-art-workflows-digital-outfits-creation)).
- **Faces** move by blendshapes named after muscles: [ARKit's 52](https://docs.unity3d.com/Packages/com.unity.xr.arkit-face-tracking@1.0/api/UnityEngine.XR.ARKit.ARKitBlendShapeCoefficient.html), and [15 mouth shapes](https://developers.meta.com/horizon/documentation/unity/audio-ovrlipsync-viseme-reference/) for speech. [Rhubarb](https://github.com/DanielSWolf/rhubarb-lip-sync) gets by with nine.

### Crowds

Hitman 2 has up to 1,700 people a level and 700 on screen, with hard caps: 25 at full detail within 7 m, 75 within 15 m, 300 within 22 m ([IO Interactive](https://www.intel.com/content/dam/develop/external/us/en/documents/06-create-a-scalable-and-destructible-world-in-hitman2-807276.pdf)). Variety comes from parts and tints, not from unique people ([MetaHuman crowds](https://dev.epicgames.com/documentation/metahuman/create-metahuman-crowds-in-unreal-engine)).

### What gives a computer person away

Skin without pores. Eyes with no reflection, or with no shade from the lids. A black ring painted round the iris at every distance. White eyeballs and white teeth. Grey shadows in the creases, where skin goes red. One hard shine. A hard shadow edge. A sweaty face from across the street. A hairline like a helmet's edge. Perfect symmetry. Cloth with no thickness at its hems. Everyone blinking together. The rounds below are judged against this list.

## What works in three.js 0.160

| Technique | Here | How, or what stands in |
|---|---|---|
| 2.8% reflection, roughness map, sheen | works | `MeshPhysicalMaterial` with `ior: 1.4` |
| Two shines | works | a second lobe patched into the light loop |
| Light under the skin | works | curvature lookup (pre-integrated); a real blur needs extra passes, only worth it for portraits |
| Ear glow | works | thickness map in the light loop |
| Refracted iris, soft iris edge | works | parallax in the eye's shader. Not `.transmission`: it redraws the scene |
| Lid shadow on the eye | works | darkening baked by angle, moved with the blink |
| Hair cards | works | alpha test plus `alphaToCoverage`, patched, as three discards before coverage |
| Single hairs | no | too much geometry; Blender only |
| Wrinkle and blood maps | works | weights fed from the blendshapes |
| Blendshapes | works | float textures, 32 bytes a vertex a shape, no limit of eight |
| Crowd on one draw call | stands in | skeleton in a texture plus instancing; today each person is their own |
| Ray tracing | no | |

## Tools and licences

The repository and the site are both public, so anything we ship can be downloaded by anyone. That is the first test for every tool.

| Tool | Version | Licence | May we publish it? | Good | Bad |
|---|---|---|---|---|---|
| [GNM Body](https://huggingface.co/google/gnm-v4) | v4 | Apache 2.0 | yes | the most lifelike heads; one mesh with hands, eyes, teeth and tongue; 352 shape and 383 expression controls; edge loops fit for film | no skin maps, no hair, no clothes; eyeballs too large |
| [Vitruvian](https://github.com/seenbuklee/CharMorph-Vitruvian) (for CharMorph) | 1.6.1 | CC0 by its own config | yes, except its sclera and tear corner | photographic 4K skin, light and dark, with pores and age folds | the head is one man's; soft shapes when changed |
| [MPFB2 / MakeHuman](https://static.makehumancommunity.org/mpfb.html) | 2.0.18 | code GPL 3, assets CC0 | yes | runs headless, full wardrobe, one click to a person | faces look like dolls; skin is a flat photograph |
| [Blender Studio base meshes](https://www.blender.org/download/demo-files/) | 1.4.1 | CC0 | yes | a fine sculpted head, clean loops | one head, no controls, no skin |
| [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | light | MIT | yes | scanned faces, 53 expressions | head only, no pores |
| [Meta MHR](https://github.com/facebookresearch/MHR) | 1.2.2 | Apache 2.0 | yes | good bodies | no eyeballs, no teeth |
| [Human Generator](https://www.humgen3d.com/) | 4.0.38 | code GPL 3, content its own | **no** | not run, see below | |
| [MetaHuman](https://www.metahuman.com/) | | Epic's | not safely | the best ready-made people there are | needs Unreal; part of the content is for Unreal only |
| MB-Lab | | AGPL | no | | |
| FLAME, SMPL-X, FaceScape, Digital Emily, paid scans | | research only or no redistribution | no | | |

### Human Generator

- **Price.** [68 USD Personal, 128 USD Commercial](https://www.humgen3d.com/pricing), once. Games need Commercial. It supports Blender 4.2 and later.
- **Trial.** Free, about 270 MB (one human, one outfit, one hairstyle, four poses), sent to an email address. That needs somebody's address, so it was not fetched. The add-on's open code does nothing without its content.
- **Licence.** "License does not allow sharing/selling the digital assets in a way they can be extracted and re-used, this includes any modified digital asset" ([asset licence](https://www.humgen3d.com/docs/faq/human-generator-asset-license)). A model in a public repository can be extracted by anyone, so exported people can't go in this game as it stands. It would take written permission from its makers.
- **What it would add.** Ready hairstyles and outfits, and a face to measure ours against. Good for reference renders, not for anything we ship.

## What we use

GNM for shape, hands, teeth and face movement. Vitruvian's photographed skin, carried over to GNM. Everything else (eyes, lashes, hair, clothes, boots, shaders) is made by our own scripts, with CC0 cloth scans where a weave is wanted. Every part may be published.

One caution. Vitruvian's skin is plainly photographic, and its author declares it CC0. Who the photographs are of, and on what terms they were taken, can't be checked further than that statement. Its sclera and tear-corner maps are marked "Free" and not CC0 by another author, so ours are painted from scratch.

## How a person is built

A person is a JSON file in `tools/humans/people/people/`: age, height, build, face, skin, eyes, hair, clothes, wear. Face and build are asked for in words with a strength in standard deviations (`"jaw_width": 1.2`), solved for the most natural face that has them; the seed decides the rest.

`"masculine"` is separate, and any person can have it from -2 to 2. GNM's own controls reach only about 30% of the difference between a male and a female face, so with them alone every face comes out soft. The rest is a sculpt: the measured difference between Vitruvian's male and female heads (CC0), carried over to GNM with head size taken out.

Words are counted from the average adult of that sex, *after* the sculpt and the build have had their say, so a wide jaw is never added twice. `"build_in_face"` says how much of a broad build also broadens the face (1: all of it, 0.1 for Marco). `"expression"` gives the face at rest a mood from the 68 OpenXR shapes; a blank face looks dead.

```
gnm.py       the base body and its 68 face shapes
measure.py   words to shape: landmarks, measurements, the solve
wrap.py      once: fits GNM over Vitruvian          carry.py  once: resamples the skin
skin.py      tone, sun, blood, freckles, moles, stubble shadow, scars, pores, shine
eyes.py      cornea, iris, white, tear line, tear corner, lashes
hair.py      hair, brows, beard, down: strands combed over the skull
person.py    runs the above for one description
pose.py      puts a built person in a stance and drapes the clothes again
scene.py     Blender: puts the person together, renders the fixed set (stage.py), develop.py finishes the pictures
soft.py      a quick look in seconds without Blender: python3 look.py NAME OUT.jpg
```

**Tone.** The scans come very light and very dark. A tone in between is their product (`light^(1-m) * dark^m`), the way pigment absorbs, and is then brought to the tone asked for. A plain mix of the two turns grey.

**The studio** never changes, so rounds can be compared: one CC0 sky, one sun 34 degrees up from the front left, or open shade; face front, three-quarter and profile at 85 mm, eye, hands, full figure; one exposure and Blender's AgX view.

The denoiser is Intel's Open Image Denoise network. Its own library stops with an illegal instruction on our ARM board, so `denoise.py` runs the published weights in PyTorch.

**Cloth.** `cloth.py` cuts a shell round the body along pattern lines, flattens each piece the way a tailor's pattern lies on a table, and drapes it with its own solver (a jacket takes about 20 seconds). `clothes.py` holds the wardrobe, `weave.py` the maps. As every edge of a flattened piece is a real seam or hem, stitches, puckers and worn edges only need the distance to the nearest edge.

## What was downloaded

All from their makers' own pages, kept outside the repository. Nothing was bought and no account was made.

| What | From | Size | Licence | Used for |
|---|---|---|---|---|
| Blender 5.3.1, ARM build | Debian packages | 1.9 GB unpacked | GPL (renders and exports are ours) | rendering |
| GNM v4 | huggingface.co/google/gnm-v4 | 166 MB | Apache 2.0 | body, hands, teeth, face shapes |
| Vitruvian 1.6.1 | github.com/seenbuklee/CharMorph-Vitruvian | 1.1 GB | CC0 | skin maps |
| Open Image Denoise weights | github.com/RenderKit/oidn-weights | 1.8 MB | Apache 2.0 | clean renders |
| MPFB2 2.0.18 and its asset packs | makehumancommunity.org | 390 MB | GPL code, CC0 assets | comparison |
| Blender Studio base meshes 1.4.1 | blender.org | 51 MB | CC0 | comparison |
| ICT-FaceKit | github.com/ICT-VGL/ICT-FaceKit | see its page | MIT | comparison |
| Meta MHR 1.2.2 | github.com/facebookresearch/MHR | 24 MB | Apache 2.0 | comparison |
| camdeboo_road, goegap_road, suburban_garden | polyhaven.com | 2K skies | CC0 | studio light |
| denim_fabric, denim_fabric_04, ribbed_corduroy, cotton_jersey, brown_leather, fabric_leather_02, rough_linen, scuba_suede | polyhaven.com | 260 MB | CC0 | weaves |

## Rounds

Each round's pictures stay in `~/pw-characters/rounds/`. Every one is rendered from the same cameras in the same light.

### Round 0: the first whole person

Marco, 26: 1.80 m, lean and broad in the shoulder, a sun-browned face, black hair combed back, stubble. Cream henley, rust canvas jacket with a corduroy collar, faded jeans, belt and buckle, roper boots.

What holds up: the shape of the head, the skin's colour and shine, the layered eyes, the folds in the sleeves.

The three worst things:

1. **Hair** is a soft dark cap. No locks, no shine along the strands, a blurred hairline.
2. **Clothes** give themselves away. Seams wander across the sleeves, there is a hole at the shirt's neckline, and the jeans hang without folds at knee and hem.
3. **Eyes** are too amber and too bright for a man with dark brown ones, and the brows are thin.

### Round 1: a more masculine Marco

Asked for: "I want marco to look more masculine".

| Worst thing before | What was done |
|---|---|
| A soft, young face | the male sculpt at 1.8; heavier and lower brow, deeper eyes, squarer jaw, longer and wider chin, thinner lips, leaner cheeks; thicker neck, broader chest and shoulders; thicker and flatter brows, heavy stubble, less blush, more weathering |
| Hair like a soft cap, orange scalp at the hairline | fewer and tighter locks with more wave, a quarter more strands, scalp darkened between the roots |
| Seams wandering, hole at the shirt's neck, amber eyes | seams drawn as clean curves and scraps of pattern merged; shirt closed at the collarbone, with a button placket; irises dark brown |

Also found: the first denim scan is a photograph of finished jeans with a seam down the middle, which repeated as a grid. Replaced by a plain one.

### Round 2: a better-looking Marco

Asked for: "look at what is making him look so ugly and make him look more good looking too". His face was measured against the average man's on the same model:

| | Average man | Round 1 | Now |
|---|---|---|---|
| Jaw width | 116 mm | 133 mm | 122 mm |
| Chin width | 65 mm | 77 mm | 68 mm |
| Face width | 146 mm | 156 mm | 146 mm |
| Mouth width | 52 mm | 58 mm | 54 mm |
| Nose to upper lip | 15 mm | 18 mm | 14 mm |
| Nose width | 35 mm | 38 mm | 34 mm |

| Cause | What was done |
|---|---|
| The broad build was fattening the face, and the male sculpt widened the jaw a second time | both are taken into account before the face is solved; asked and measured values now agree |
| Small, wide-set eyes, wide nose, long upper lip, thin lips | larger eyes set closer, narrower nose with a straighter bridge, shorter upper lip, leaner cheeks |
| Hair a dark smear with a ruler-straight edge | short sides, longer swept top in separate locks, a thinning irregular hairline; pictures are shot twice as large so the noise cleaner can't wipe strands out |
| Skin like wet plastic, stubble down the neck | rougher shine, less oil and redness, heavy stubble trimmed to a neckline |
| Blank stare | brown-hazel eyes, lids slightly narrowed, brows a little drawn, one mouth corner up |
| Belt showing on top of the jacket behind, hem arched up at the back | the sides of the waist no longer count as arm when the hem is cut; the jacket is lifted clear of what is under it |

A first try had full lips, light stubble and yellow eyes. It was handsome but boyish, so it was sent back.

### Round 3: a strict review

An outside review gave round 1 six out of ten: skin like wax, stubble as strokes, hair like a cap, no life, clothes like tubes, and nothing in the game yet.

| Point | State |
|---|---|
| Shine | roughness by zone: forehead, nose and chin about 0.41, cheeks 0.56, broken up by pores and lines |
| Colour | less orange; red at the nose, nostrils and lids; small uneven spots; blue-grey under the stubble |
| Stubble | already dots and 1 to 2 mm hairs; the strokes were a fault of the quick preview (fixed). Now full on chin and lip, thin on the cheek, none on the cheekbone or the lips |
| Hair | fine hairs in front of the line, scalp showing at the parting, more strays, stronger relief between locks, lighter ends |
| Life | one eye narrower, one brow lower, one cheek raised a little |
| Clothes | done in round 4: folds in the jeans, boots with a welt, laces and creases. Still open: the jacket needs weight at pockets and cuffs |

Rendered on 27 December. The stubble, the squint and the uneven spots of colour made the biggest difference so far. The three worst things in it: lips like rubber, brows with a drawn edge, and a white line round the iris.

### Round 4: lips, eyes, stance

| Worst thing before | Cause | What was done |
|---|---|---|
| Lips like pink rubber, sulky | the scan's own lip colour, no lines, no bow, mouth pressed flat | colour near his own skin's, only redder and darker (`lip_natural`); fine lines across; a bow in the upper lip (`lip_bow`, mm); corners up a little |
| Brows with an edge | hairs spread evenly to a border | dense in the middle, thinning out above and below, a few strays |
| White line round the iris | the groove where cornea meets white was so tight that it gathered the sun | a wider foot to the cornea; redder corners, more veins; a soft glint where the sun meets the wet eye |
| Collar like a knitted scarf | a bug: faces turned to point outward kept their picture's old corner order, so every triangle wore a scrambled patch. Pocket flaps too | corners turn with the face; corduroy now runs in ribs |
| Pores wiped out, coloured specks in the stubble | 14 samples a pixel, and a half-size skin map (`--fast`) | 32 samples, full-size maps for anything shown |
| A lock standing out like a wing | long hair combed past the side of the head | short on the narrow side of the parting; any lock reaching past the side of the head is trimmed (`spill`) |
| Standing like a shop dummy | rendered in the shape he is built in | `pose.py` |

**The stance.** `pose.py NAME NEWNAME` bends the body at its joints, carries the clothes along and drapes them again for two thirds of a second, so folds come where the pose makes them. The jacket now feels the belt and the jeans. Forearms turn about their own length and fingers curl about their own knuckles, read off the person's joints, so it works for any body. About 15 seconds.

**Boots and jeans.** The boots were slip-ons without a feature. `boots.py` builds lace-up work boots on one last: shaft, tongue, quarters with eyelets, a vamp that creases where the toes bend, a stitched toe cap, crossed laces, a welt with its row of stitches, sole and stacked heel, all in one mesh with one painted map (`"style": "roper"` still gives the old pair). The jeans' hem is now cut to rise over the instep, slides on a smooth last instead of the laces, and gets a few stacked folds of its own above the boot (`hem`, `stack`, `break`, `folds`). Cloth has no collision with itself, so tucks at the hem are smoothed out after the drape (`untuck`).

`weave.py` paints in two processes: 30 seconds instead of 59, and every map comes out the same byte for byte. `WEAVE_JOBS=1` turns that off.

## The game version

`game.py NAME OUT.glb [--lod 0|1|2]` makes one file from the same folder: shape simplified with meshoptimizer 1.3.0 (MIT, npm), folds, seams and pores baked into normal maps, strands turned into cards that wear pictures of the person's own locks (`cards.py`), bones named as the game's Biped. `src/people/looks.js` patches three.js's standard shader for skin, hair and eyes. `tools/humans/peopleview.mjs` draws the file in the game's own light.

| Budget for one person | Up close | At a distance | Crowd |
|---|---|---|---|
| Triangles | 40,000 | 14,000 | 5,000 |
| Draw calls | 4 | 3 | 2 |
| Bones | 54 | 54 | 54 |
| Textures on the GPU, uncompressed | 45 MB | 12 MB | 3 MB |

Marco, up close: 39,448 triangles (skin 12,621, clothes 16,179, hair 9,984, eyes 664), 29,870 vertices, 4 draws, 54 bones, 44.0 MB of textures, 2.35 MB to download. The first try had 48,596: a hair card now has two to six pieces by its length, and the collar could not be simplified until its picture was mended. For comparison, the outlaws have 18,000 triangles, 1 to 5 draws and 6 to 84 MB. Shadows draw each part once more.

Two tools for trying things quickly: `shadercheck.mjs` compiles the patched shaders in a second without a browser, and `peopleview.mjs --hold FILE` keeps its page open and reads the shaders and the model anew when told to. `persongl.mjs` draws him beside pedestrians with the game's own renderer, sun, shadows and grade in Node, in about ten seconds and 1.6 GB: look there first (`node tools/humans/persongl.mjs --out DIR row:0,5,1.4,.95,15.5,34 side:-75,.8,1.76,1.74`; `--walk 1.4` has him walking).

**A face that moves.** The file carries fifteen face shapes (blink left and right, squint, wide, down, brows up and down, smile, frown, jaw, ee, oo, press, f/v, sneer), 0.35 MB together because only the points that move are stored. `src/people/life.js` plays them: `live(root)` gives blinks, eyes that jump from point to point with the head after them, breath, moods and a mouth that follows words (`say`). `glbface.py FILE.glb OUT.jpg smile blink_l=1+blink_r=1` draws the shapes without a browser.

**First look in a browser** (27 December, the game's own sky, sun and grading). Skin, eyes, clothes and the face shapes worked at once. What did not:

| Seen | Cause | Fix |
|---|---|---|
| Hair in square blocks | every card began in a straight line, and the shader worked out the strand's direction per triangle, so each facet had its own shade | strands start and stop at their own places, the outer ones soonest; the direction comes with the mesh (tangents), smooth along a lock |
| Brows only two thin lines | the card was flat and the ridge of the brow stood through it | five rows across, each laid on the skin |
| Lashes like mascara, blue from the sky | strands too wide; sky mirrored at a flat angle | thinner, partly see-through, no mirror |
| Red band at the edge of shadow, forehead like glass | too much wrap and oil | about half of each |
| White, gappy teeth when he talks | teeth as bright as in daylight, and the body's teeth really stand apart | darker, as inside a mouth; each tooth widened until it meets the next; triangles kept for the ones that show |

The two lower levels (`--lod 1`, `--lod 2`) come to 13,793 and 4,987 triangles, so inside the budget, but both still use 4 draws, and 14.1 and 3.5 MB of textures, a little over it. Coarse layers of clothes get more room between them so that they don't poke through each other. They have only been checked in the small preview, not in a browser.

**In the game's code.** He is the default player (`Hero_Marco` in `assets/humans/outlaws.json`): `src/humans.js` loads the close file first and the two others behind it, and shows one of them by distance (8 and 26 m); `src/people/life.js` moves the face, `src/story/story.js` gives him the words of the subtitles. Whoever isn't near keeps still faces. `peopleview.mjs --moves=...` draws him with the game's own loader and clips.

**Soft edges that never arrived.** Hair, brows and lashes looked cut out with scissors. The shader worked out how much of a pixel each hair covers, but three.js 0.160 sets the alpha of every material that isn't `transparent` back to 1 just before it is written (`OPAQUE`), so the graphics card counted every touched pixel as full. `looks.js` now takes that switch out for hair. Where a pixel has only one sample, hairs cover a share of the pixels instead.

**Hair too short for strips.** Buzz cuts, beards, shaved necks and the first millimetres under longer hair are not cards but fuzz: each point of the skin says where the hairs around it lead and how densely they stand (`_FUZZ`, read off the strands by `cards.fuzz`), and `looks.js` draws ten thin shells over those triangles with a dot for every hair that reaches them. One draw call more, up close only: in the two far levels the same hair is painted into the skin's picture and the skin under it stands out by half its length, so nobody goes bald across the street. Marco has it at his sides and neck; Curtis, shaved and bearded, comes to 29,736 triangles instead of 39,448.

## Marco: who he is, and how that moves

Read from what the story gives him to say and do. He is 26, the younger brother. He left at 19 after a fight and came home to watch Tommy die. He speaks in short dry lines ("Then come collect it yourself." "Skip the first part." "I've never needed to."), never explains himself and never raises his voice but once, at "TOMMY!". With his mother he is gentle ("I'm done promising, Ma.").

So he owns a street by doing little on it:

| What he is | How it shows |
|---|---|
| Sure of himself, in no hurry | long slow steps, wide shoulders and a wide stance, his head level while the rest moves |
| Guarded | chin a little down, hands half closed, weight on one hip; he looks before he turns |
| Says things without words | chin up at somebody, a nod, a hand that waves it off; he points with his chin or whatever is in his hand |
| At ease with a gun, not proud of it | elbow at the hip, wrist loose, muzzle low; he talks with it as others do with a cigarette |
| One bit of show | the gun goes twice round his finger as he draws. Quick, and he doesn't watch it or smile |
| Carries something | rolls his neck, rubs his knuckles, tugs the jacket, a clenched jaw, a look aside, a slow breath out |
| Soft only at home | a real smile when it's his mother he talks to |

What he never does: bounce, rush, flail, wave both arms, grin at strangers, celebrate with more than a nod.

**Guided, not steered.** The keys say where he should go, not what his body does (`src/people/hero.js`). He looks that way first, leans into it, takes a step to get going and one to stop, and can't turn faster than a man of his speed can. Left alone he shifts his weight and finds something to do with his hands. People who come within three metres get measured up or a lifted chin. Talking brings gestures by what is said: a question a doubtful look, "no" a shake of the head, a shout a clenched jaw. W walks, then jogs; Shift sprints; Caps Lock keeps him to a walk; Z points, with Shift he tells them to move along; the rest is in the wheel of gestures.

### His movements

67, in one file of 1.1 MB (`assets/humans/anim/marco.glb`), written by `tools/humans/anim/moves.py` (captured ones) and `acts.py` (posed by hand):

| | |
|---|---|
| Going | walk, stroll, run, sprint, runstart, runstop, idle, idle2, idle3, idle4 |
| Over things | jump, runjump, roll, hop (knee high), vault (hip high), mantle (chest high), climb (up to 2.35 m) |
| Cars | getin, drive, getout |
| Hands and head | nod, no, chin, neck, point, thumbback, come, waveoff, shrug, palms, jaw, nose, knuckles, jacket, hair, dust, hip, watch, brow, chest, easy |
| Face | smirk, sizeup, clench, sigh, aside, smile, laugh, doubt, wince, lip |
| Talking | say1, say2, say3 |
| Gun in hand | gun_draw (the spin), gun_away, gun_low, gun_ready, gun_shoulder, gun_point, gun_there, gun_move, gun_look, gun_tap, gun_say1, gun_say2, gun_say3 |

Gestures lie over whatever his legs do, and those of the face over whatever his hands do, so they mix. What the game must know of a movement (its ground speed, when he leaves the ground, when a hand has hold of something) is in the file beside it (`scene.extras.moves`).

**His walk** is a strong man's chest and arms on two ordinary walkers' legs. `compare.py` films it beside a recorded person, heel strike on heel strike, with the angles of both. At 1.5 m/s his hip, knee and ankle go through 54, 62 and 32 degrees; four recorded walks at 1.1 to 1.8 m/s gave 42 to 66, 47 to 72 and 30 to 45.

**The jacket** isn't bent with his bones: a net of 950 points hangs on him and is moved by its own weight, his body, his speed and the wind (`src/people/coat.js`), and the drawn jacket follows the net. It comes off from the wheel of gestures.

**Doors.** `src/cardoor.js` cuts the driver's door out of any car's own body and hangs it on a hinge; he walks round to it, opens it, sits, and pulls it shut. Other players online still see the plain version.

**Nothing through anything.** `manner.keep_out` poses his real meshes in every frame of a movement and pushes an arm out where a hand or sleeve is inside him; a hand that holds on stays, and the knee under it goes round. `clash.py` then checks every movement as the game plays it, jacket and all:

```
cd tools/humans/anim
PYTHONPATH=../people python moves.py BODY.glb MOCAP_DIR OUT.glb          all his movements (two minutes)
node play.mjs OUT.bin all.mjs [gun] [name ...]                           played by the game's own code, without a browser
python clash.py OUT.bin                                                  what goes through what, by how much, in which frame
python show.py OUT.bin OUT.mp4 --follow --slow 4                         and a film of it
node play.mjs W.bin walk.mjs 9; python compare.py W.bin MOCAP_DIR OUT.mp4     his walk beside a person's
```

It is stricter than an eye: most of what it still lists is a sleeve lying on the jacket or the shirt's tail inside the jeans. Look at the pictures before changing anything.

## The character editor

`tools/character-editor/` is a page: a person to turn round, about a hundred sliders and colour fields in seven tabs, day, evening and studio light, undo, shuffle, five people to start from. *Download character* gives `NAME.character.json`, which is the very description the builder reads. Open it with `python3 -m http.server 8642` at `/tools/character-editor/`, or make a folder that stands alone with `pack.mjs OUT`.

```
python3 from_editor.py NAME.character.json            the full person, as Marco was made (add --fast for a first look)
python3 from_editor.py NAME.character.json --game OUT.glb    and the game file
python3 editor_data.py marco_r4o ../../character-editor/data   the page's data again, after the builder changed (--quick: shape only)
node tools/character-editor/check.mjs --out DIR numbers frames marco:Marco,face,day,24     the page in a headless browser
```

**Why the page can be quick and still tell the truth.** In the builder every measure moves each point of the body along a fixed line, so shapes add up: the page holds 83 such movements and adds them. Skin colour is a product of layers, so the page holds the layers as pictures and multiplies them on the graphics card; a colour slider only changes a number. Hair is grown again by the same rules, with a few locks where the builder draws every strand. Checked on five people: face and body lie within 0.08 mm of the builder's, except 34 points inside the mouth, which are moved on purpose to close the teeth.

**More than measures.** Fourteen shapes come from the CC0 Vitruvian head, read off its surface the way the masculine sculpt is (`measure.MORE`; `"more": {"eye_bags": .5}` in a description): sagging, eye bags, hooded lids, no lid fold, brow bone, cleft chin, double chin, hollow cheeks, jaw corners, Adam's apple, nostrils, flat below the nose, size and lobes of the ears. Age now sinks the face by itself from 36 on (`measure.aged`), so a person of 71 has jowls and not only spots.

**What it cannot show.** Clothes keep the folds of the person they were draped on (the builder drapes them anew).

New in the builder for this: long hair that parts, goes over the ears and lies on neck and shoulders; grey drawn strand by strand; freckles and moles that stay where they are while you change their number (`skin.marks`); bald heads and beards of any length.
