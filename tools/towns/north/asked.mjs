// What the north still asks of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the browser page (look.mjs --asked) and the game viewer (gameview.mjs --asked) run with
// them, the game once they're in.
export const PATCHES = [
  // 1. a park's wild hills are wild: the whole of Lake Poway's park (and Blue Sky's, and every canyon reserve) is mapped "park", so its slopes of sage and chamise were planted like a lawn by a playground, with gums, jacarandas and palms.
  //    What the vegetation map calls scrub and the hill makes steeper than a lawn gets what grows on any other hill
  { file: 'src/nature/placement.js', from: "  if (!urban && area !== 1 && area !== 3 && area !== 6 && LOW.has(bk || '')) {", to: "  const wild = area === 1 && !!bk && bk !== 'grass' && LOW.has(bk) && (ctx.slopeAt(x, z, sl), Math.hypot(sl[0], sl[1]) > 0.14); // (a park's hillside)\n  if (!urban && (area !== 1 || wild) && area !== 3 && area !== 6 && LOW.has(bk || '')) {" },
  // 2. a leaf's texture level worked out before the shader branches: read inside `if (leaf)` the level is undefined, and a driver may take a blurred one (every sprig a dark slab)
  { file: 'src/nature/vegetation.js', from: "`#include <clipping_planes_fragment>\\nif (${IGN} >= vNearFade) discard;`", to: "`#include <clipping_planes_fragment>\\n#ifdef USE_MAP\\nlgx = dFdx(vMapUv); lgy = dFdy(vMapUv);\\n#endif\\nif (${IGN} >= vNearFade) discard;`" },
  { file: 'src/nature/vegetation.js', from: "'#include <common>\\nvarying float vNearFade; uniform vec3 uSunDir, uSunCol;'", to: "'#include <common>\\nvarying float vNearFade; uniform vec3 uSunDir, uSunCol; vec2 lgx, lgy;'" },
  { file: 'src/nature/vegetation.js', from: "vec2 dx = dFdx(vMapUv * tsz), dy = dFdy(vMapUv * tsz);", to: "vec2 dx = lgx * tsz, dy = lgy * tsz;" },
  { file: 'src/nature/vegetation.js', from: "t = texture(uArr, vec3(vMapUv, vLay.x));", to: "t = textureGrad(uArr, vec3(vMapUv, vLay.x), lgx, lgy);" },
];
