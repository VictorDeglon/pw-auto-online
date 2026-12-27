// What the north still asks of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the browser page (look.mjs --asked) and the game viewer (gameview.mjs --asked) run with
// them, the game once they're in.
export const PATCHES = [
  // 1. a park's wild hills are wild: the whole of Lake Poway's park (and Blue Sky's, and every canyon reserve) is mapped "park", so its slopes of sage and chamise were planted like a lawn by a playground, with gums, jacarandas and palms.
  //    What the vegetation map calls scrub and the hill makes steeper than a lawn gets what grows on any other hill
  { file: 'src/nature/placement.js', from: "  if (!urban && area !== 1 && area !== 3 && area !== 6 && LOW.has(bk || '')) {", to: "  const wild = area === 1 && !!bk && bk !== 'grass' && LOW.has(bk) && (ctx.slopeAt(x, z, sl), Math.hypot(sl[0], sl[1]) > 0.14); // (a park's hillside)\n  if (!urban && (area !== 1 || wild) && area !== 3 && area !== 6 && LOW.has(bk || '')) {" },
  // 2. a leaf's texture level worked out before the shader branches: read inside `if (leaf)` the level is undefined, and a driver may take a blurred one (every sprig a dark slab)
  { file: 'src/nature/vegetation.js', from: "`#include <clipping_planes_fragment>\\nif (${IGN} >= vNearFade) discard;`", to: "`#include <clipping_planes_fragment>\\n#ifdef USE_MAP\\nlgx = dFdx(vMapUv); lgy = dFdy(vMapUv);\\n#endif\\nif (${IGN} >= vNearFade) discard;`" },
  { file: 'src/nature/vegetation.js', from: "uniform vec3 uSunDir, uSunCol; uniform float uSamples; vec4 lfG = ", to: "uniform vec3 uSunDir, uSunCol; uniform float uSamples; vec2 lgx, lgy; vec4 lfG = " },
  { file: 'src/nature/vegetation.js', from: "vec2 dx = dFdx(vMapUv * tsz), dy = dFdy(vMapUv * tsz);", to: "vec2 dx = lgx * tsz, dy = lgy * tsz;" },
  { file: 'src/nature/vegetation.js', from: "t = texture(uArr, vec3(vMapUv, vLay.x));", to: "t = textureGrad(uArr, vec3(vMapUv, vLay.x), lgx, lgy);" },
  // 3. brush far off: on the USGS aerial the hills round Lake Poway are nine tenths closed brush, and the photo's limit took a third of it (three quarters on the west hump) for gold grass or soil. In scrub country the limit stands higher; grassland keeps its own
  { file: 'src/nature/ground.js', from: "float wLit = max(1.0 - smoothstep(0.03, 0.055, lum),", to: "float scK = smoothstep(0.5, 0.6, bB.a), wLit = max(1.0 - smoothstep(0.03 + 0.03 * scK, 0.055 + 0.045 * scK, lum)," },
  // 4. painted edges past a few metres: the paint is rubbed off a strip 2 to 4 cm wide, cut out by a fine noise. From about 8 m that strip is a dot or less across, and every corner board, cornice and window frame gets a broken black line.
  //    It goes over to nothing as it gets thinner than a dot
  { file: 'src/world/setkit.js', from: "float sP = vE.y > 1e-4 ? (1.0 - smoothstep(0.0, max(sW, 1e-4), sEd)) * uWr.y : 0.0;", to: "float sPx = max(length(dFdx(vM)), length(dFdy(vM))), sP = vE.y > 1e-4 ? (1.0 - smoothstep(0.0, max(sW, 1e-4), sEd)) * uWr.y * (1.0 - smoothstep(0.22, 0.75, sPx / max(sW, 1e-4))) : 0.0;" },
  // 5. dirt: a flake pattern stretched to 4.3 m made half-metre blots with torn edges, like camouflage on a painted wall. Two slow sizes of it, pulled down the wall as water does, soft-edged, and as much of it on average
  { file: 'src/world/setkit.js', from: "diffuseColor.rgb *= 1.0 - uWr.w * smoothstep(0.5, 0.97, wFlake(vM, 4.3)) * vec3(0.85, 0.95, 1.1);", to: "{ float sD = textureLod(uWear, vec2(vM.x / 2.9, vM.y / 17.0), 4.0).b * 0.55 + textureLod(uWear, vM.yx / 13.0 + 0.41, 4.5).b * 0.45; diffuseColor.rgb *= 1.0 - uWr.w * (0.75 * smoothstep(0.38, 0.72, sD)) * vec3(0.9, 0.97, 1.06); }" },
];
