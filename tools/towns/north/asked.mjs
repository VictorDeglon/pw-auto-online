// What the north still asks of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the browser page (look.mjs --asked) and the game viewer (gameview.mjs --asked) run with
// them, the game once they're in.
export const PATCHES = [
  // 1. a park's wild hills are wild: the whole of Lake Poway's park (and Blue Sky's, and every canyon reserve) is mapped "park", so its slopes of sage and chamise were planted like a lawn by a playground, with gums, jacarandas and palms.
  //    What the vegetation map calls scrub and the hill makes steeper than a lawn gets what grows on any other hill
  { file: 'src/nature/placement.js', from: "  if (!urban && area !== 1 && area !== 3 && area !== 6 && LOW.has(bk || '')) {", to: "  const wild = area === 1 && !!bk && bk !== 'grass' && LOW.has(bk) && (ctx.slopeAt(x, z, sl), Math.hypot(sl[0], sl[1]) > 0.14); // (a park's hillside)\n  if (!urban && (area !== 1 || wild) && area !== 3 && area !== 6 && LOW.has(bk || '')) {" },
];
