// The light by the sea. Inland the air is dry and the shadows deep; on the coast salt hangs in the lowest hundred metres, the sea and the pale sand throw light back up into every
// shadow, the horizon is milky by day and burns longer at sunset, and on many mornings the cloud comes in off the water as fog and goes again by noon.
//   coastAir({ inland, y, hour, sy, day, dusk, night, cloud, fog }) -> what to multiply or add, all of it nothing at all far from the sea:
//     k 0..1 how much of the coast this is     turbid: added to the clear sky's haze (sky.js air())     fill: x the sky's share of the light     up: x the light from below, with its colour upC
//     haze: + haze density, a metre            hazeScale: x how high it lies      glow: x the glow round the sun      warm 0..1: how far the sun leans to amber      marine 0..1: + the game's fog
//     expose: x the exposure
// inland: metres from the water's edge (over the sea: 0 or less). y: metres over the sea. hour: 0..24; sy: how high the sun stands, -1..1
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function coastAir({ inland = 1e9, y = 0, hour = 12, sy = 1, day = 1, dusk = 0, night = 0, cloud = 0, fog = 0, layer = 0 }) {
  const k = 1 - sm(900, 5200, inland), sand = 1 - sm(40, 420, inland), low = 1 - sm(60, 260, y), clear = 1 - Math.max(cloud * 0.8, fog), morning = sm(4.5, 6.5, hour) * (1 - sm(9.2, 11.6, hour));
  return { k, turbid: k * (1.5 + 2.2 * dusk) * clear, fill: 1 + k * (0.26 + 0.22 * sand) * day, up: 1 + k * (0.35 + 0.9 * sand) * day, upC: [0.62, 0.565, 0.47], // (sand: pale and a little pink)
    haze: k * low * (0.00016 + 0.00018 * dusk + 0.00008 * night), hazeScale: 1 - 0.4 * k, glow: 1 + k * (0.18 + 0.75 * dusk), warm: k * dusk * 0.35, marine: k * low * layer * morning * (1 - fog), expose: 1 + k * (0.03 * day - 0.02 * dusk) };
}
