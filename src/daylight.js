// How bright the sun, the sky and the shade are, by the hour and the weather: the one place those numbers live (STYLE.md, "Sun and
// shade"). index.html asks every frame; tools/nature/farview.mjs draws its test street with the same light.
//   const DAY = createDaylight(THREE, SKYFX)      SKYFX: src/sky.js
//   DAY.sky(sunDir, weather)                      -> DAY.L { day, dusk, night, top, hor, litTop, litHor }: how far into the day it is and the sky's colours; sets the sky's own
//   DAY.lamps(sun, hemi, weather, { moonLit, moonUp, flash })     the key light and the fill
//   DAY.ambient(hemi, weather)                    -> how much of the sky map lights the shade, and the fill stepped back for it (Medium and up: src/skyenv.js)
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function createDaylight(THREE, SKYFX) {
  const hex = s => new THREE.Color(s), U = SKYFX.U, _c = new THREE.Color(), _d = new THREE.Color(), rgb = [1, 1, 1];
  const C = {
    dayTop: hex('#1a56b8'), dayHor: hex('#93bde3'), litTop: hex('#3f86d6'), litHor: hex('#c4dcef'), /* lit: the paler sky the lights are tinted by */ duskTop: hex('#4f4683'), duskHor: hex('#f09a55'), nightTop: hex('#070d1d'), nightHor: hex('#1b263b'), // dusk: violet overhead, orange at the horizon (STYLE.md)
    grayTop: hex('#6d7680'), grayHor: hex('#a9b0b6'), hazeHor: hex('#d9b98a'), warmFill: hex('#f4e6d2'), moon: hex('#a9bde8'), nightSky: hex('#6f86bf'), nightGround: hex('#4a3b2c'),
  };
  const L = { day: 1, dusk: 0, night: 0, top: new THREE.Color(), hor: new THREE.Color(), litTop: new THREE.Color(), litHor: new THREE.Color() };
  const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  return { C, L,
    sky(sunDir, w) {
      const sy = sunDir.y, day = L.day = smooth(-0.08, 0.25, sy), dusk = L.dusk = Math.exp(-sy * sy * 40) * (1 - w.cloud * 0.7); L.night = 1 - day;
      const top = L.top.copy(C.nightTop).lerp(C.dayTop, day).lerp(C.duskTop, dusk * 0.5).lerp(_c.copy(C.grayTop).multiplyScalar(0.15 + 0.85 * day), w.cloud * 0.85);
      const hor = L.hor.copy(C.nightHor).lerp(C.dayHor, day).lerp(C.duskHor, dusk * 0.8).lerp(_c.copy(C.grayHor).multiplyScalar(0.15 + 0.85 * day), Math.max(w.cloud * 0.8, w.fog)).lerp(C.hazeHor, w.haze * 0.5 * day);
      const dayK = day * (1 - w.cloud * 0.8) * (1 - dusk * 0.8); L.litTop.copy(top).add(_c.copy(C.litTop).sub(C.dayTop).multiplyScalar(dayK)); L.litHor.copy(hor).add(_c.copy(C.litHor).sub(C.dayHor).multiplyScalar(dayK * (1 - w.fog) * (1 - w.haze * 0.5))); // (what the sky was before it was made as blue as it is in the photos)
      { // the clear sky's own colours (src/atmosphere.js): as bright as the palette says for the hour, giving way to it under cloud, in fog and at night
        const l = (lum(top) * 0.6 + lum(hor) * 0.23) * (1 + 0.5 * day * (1 - dusk)), k = smooth(-0.17, -0.05, sy) * (1 - smooth(0.15, 0.8, w.cloud)) * (1 - w.fog);
        SKYFX.air(sy, 1 + w.haze * 5, l, k); const z = SKYFX.A.horizon; hor.lerp(_c.setRGB(z[0] * l, z[1] * l, z[2] * l), k * 0.85); const g = lum(hor) * 1.08; hor.lerp(_c.setRGB(g * 1.19, g * 0.97, g * 0.69), 0.28 * day * (1 - dusk) * (1 - w.cloud) * (1 - w.fog)); /* the dust's gold (src/sky.js) */ }
      U.top.value.copy(top); U.horizon.value.copy(hor); U.sunDir.value.copy(sunDir); U.cloud.value = w.cloud; U.night.value = L.night; U.rain.value = w.rain; U.fog.value = w.fog;
      U.sunCol.value.setRGB(1, 0.85 - dusk * 0.3, 0.6 - dusk * 0.3); U.dusk.value = smooth(-0.12, 0.02, sy) * (1 - smooth(0.05, 0.32, sy)) * (1 - w.cloud * 0.6) * (1 - w.fog * 0.6);
      return L;
    },
    lamps(sun, hemi, w, { moonLit = 0, moonUp = 0, flash = 0 } = {}) {
      const { day, dusk, night } = L, sy = U.sunDir.value.y, key = 0.12 + 0.4 * moonLit * moonUp;
      sun.intensity = (day * 4.1 + night * key) * (1 - w.cloud * 0.72) * smooth(0, 0.05, Math.abs(sy + 0.03)) + flash * 2;
      sun.color.setRGB(1, 0.87 - dusk * 0.3, 0.68 - dusk * 0.46); if (sy > 0) { const a = SKYFX.A.sun(sy, rgb); sun.color.lerp(_c.setRGB(a[0], a[1], a[2]), 0.45); } sun.color.lerp(C.moon, night); // half by rule, half what the air lets through; amber, low and long at golden hour; blue-white moonlight
      // fill: the sky by day; at night a faint moonlit blue from above and the town's warm light bouncing up from below, about a third of
      // the day's, so the lamps, lit windows and headlights carry the street (it used to be the day's)
      hemi.intensity = (0.12 + day * 1.08) * (1 - w.cloud * 0.15) + night * (0.2 + 0.2 * moonLit * moonUp + 0.1 * w.cloud) + flash * 3;
      hemi.color.copy(L.litHor).lerp(C.warmFill, 0.2).lerp(C.nightSky, night); hemi.groundColor.setRGB(0.45 * (0.2 + day), 0.4 * (0.2 + day), 0.3 * (0.2 + day)).lerp(C.nightGround, night); // the sky, softened by light bounced off warm ground and walls
    },
    // sky light: a fraction of the map under a clear sky (the sun does the rest), most of it when it's grey. The hemisphere fill steps back
    // as soon as the sun is up (golden hour included: the low sun gives it its contrast); by night the map is near black and the fill carries on
    ambient(hemi, w) { hemi.intensity *= lerp(1, 0.3, Math.min(1, L.day * 2) * (1 - w.cloud * 0.35)); return 0.44 + 0.46 * w.cloud; },
  };
}
