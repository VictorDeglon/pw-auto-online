# Outside technology: what's worth using, and what isn't

Checked on 2026-12-25 against the package registry, each project's repository and Guerrilla's own slides. "Size" is what
a player downloads (compressed) where it was measured. The game runs three.js **0.160** and has no build step, so
anything that needs a newer three.js or React carries that cost.

## How Horizon Zero Dawn does it

The Decima engine is closed: there is nothing to download, and no Guerrilla code or art is used here. Guerrilla has
published how it works, though, and those talks are what this rebuild follows.

| Area | What they do | Source | What we take |
|---|---|---|---|
| Where plants stand | All vegetation is placed by rules from painted and generated 2D maps (about 4 MB a km²): data driven, deterministic, locally stable | [GPU-Based Procedural Placement, GDC 2017](https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn) | One set of rules an ecotope (sage scrub, chaparral, oak woodland, creek, grassland, yard), read from slope, aspect, water, soil and land use |
| Clouds | Raymarched from a 2D weather map plus 3D noise, under 2 ms on a PlayStation 4 | [The Real-time Volumetric Cloudscapes, SIGGRAPH 2015](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn), [Nubis, 2017](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine) | The same method in WebGL2; ours are a flat layer today |
| Leaves and wind | Translucent leaves, trees that move in the wind, grass that tilts when you look down so no gaps show | [Between Tech and Art, GDC 2018](https://www.gdcvault.com/play/1025530) (the talk is behind a login; this row rests on descriptions of it) | Light through leaves is in; wind in layers and the grass tilt are to do |
| Physics | The next game, Horizon Forbidden West, runs on Jolt Physics, which **is** open source | [JoltPhysics](https://github.com/jrouwe/JoltPhysics) | See below |

## In use

| Project | Version | Licence | Why |
|---|---|---|---|
| [three.js](https://threejs.org) | 0.160.0 | MIT | The renderer. Pinned with an integrity hash |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | 1.3.0 | MIT | Lighter copies of boats, trailers and plants as the game loads (`src/meshlod.js`). Only the simplifier, in `vendor/` |

## To adopt

| Project | Version | Licence | Size | Works with 0.160 | What it would do |
|---|---|---|---|---|---|
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics.js) | 1.1.2 | MIT | 0.79 MB | Yes (doesn't use three.js) | Real rigid bodies for falling trees, poles, rubble and knocked-over props, and one shared collision world. The cars keep their own tyre model (`src/carphys.js`). Loaded only when it's first needed |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | 0.10.1 | MIT | 65 KB | Yes (0.159 and up) | Exact hits against detailed buildings such as the new Poway High: stairs, rooms, railings |

Both get a trial first, and stay only if they beat what's there in the benchmark.

## To write ourselves, from the published method

- **Coloured contact shade** (written, `src/post.js`): the multi-bounce curve from Jimenez and others, *Practical Realtime
  Strategies for Accurate Indirect Occlusion* (2016), over the game's own half-resolution occlusion.
- **Volumetric clouds**, at a quarter of the resolution and reused from frame to frame.
  [Cloud Atlas](https://github.com/Michalogene/cloud-atlas) (MIT, WebGL2) is the closest open example to learn from.
- **Terrain** with one smooth set of normals and finer cells near you. No library fits: they generate made-up land, and
  this map is a real place.
- **Plants by ecotope**, as above.

## Looked at and left out

| Project | Why not |
|---|---|
| [@takram/three-atmosphere](https://github.com/takram-design-engineering/three-geospatial) 0.19.1, `three-clouds` 0.7.6 (MIT) | The best open sky there is, but needs three.js 0.170, `postprocessing` and React packages, and is built round a globe. Worth another look if three.js is upgraded |
| [Eanpa Sky](https://github.com/SkyeShark/Eanpa-Sky) (MIT) | Needs WebGPU |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) 6.39.6 (Zlib) | Needs three.js 0.168, and `src/post.js` already covers bloom, exposure, depth of field and grading, tuned to `STYLE.md` |
| [n8ao](https://github.com/N8python/n8ao) 2.1.2 (CC0) | Works from three.js 0.137 up, 104 KB. The game has its own half-resolution ambient occlusion; compare them side by side on a real graphics card before swapping |
| [ez-tree](https://github.com/dgreenheck/ez-tree) 1.1.0 (MIT) | Needs three.js 0.167 and a 24 MB package. The trees grown in `src/nature/proctrees.js` are already limb by limb, and of Poway's own species |
| [Rapier](https://github.com/dimforge/rapier.js) 0.21.0 (Apache-2.0) | Good, but one physics engine is enough, and Jolt is the one Horizon uses |
| [instanced-mesh](https://github.com/agargaro/instanced-mesh) 0.3.16 (MIT) | The game's own plant store already picks what's in view, with less memory a plant |

## Upgrading three.js

From 0.160 to 0.170 the [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) lists little that
touches this game: the scene's sky light moves to `environmentIntensity` (0.163), and `BatchedMesh` and texture copies
change shape. The real cost is that the game patches three's own shader text in many places, and each patch would have
to be checked by eye. Nothing above needs it yet, so it stays on 0.160.
