// Real surfaces: scanned PBR materials (assets/pbr: Poly Haven and ambientCG, CC0, fetched by tools/textures/fetch.py)
// and the shader work that makes them read as a lived-in Poway rather than a model:
//  - walls carry a facade: every wall lays out its own openings from its length, height, role (street front, side,
//    back) and the building's type. Houses get windows sized like a house's (white vinyl frames, sliders, blinds and
//    curtains), a sectional garage door and a front door on the street side; shops a storefront of glass between piers
//    under a sign band; big boxes tilt-up panels with an entrance and roll-up doors; offices ribbon windows. Behind the
//    glass is a room (interior mapping: back wall, floor, ceiling, side walls, furniture, a doorway), lit by the day
//    through the window or by its own lamps at night; the glass reflects the sky through the PBR pipeline. Walls weather:
//    splash grime at the foot, streaks under sills, dark corners, shade under the eaves, blotchy paint.
//  - roads: scanned asphalt, sun-bleached in places, newer and darker in others, with cut-in patches.
//  - sidewalks, curbs and driveways: broom-finished concrete in 5 ft slabs with tooled joints, each slab its own tone,
//    a few stains.
//  - roofs: clay barrel tile, flat concrete tile, asphalt shingles (drawn: tab rows with granules), bitumen and gravel.
//   const S = await loadSurfaces(THREE, loadTex)   S.U (uNight, uDayLum, uLit: the share of homes' and shops' windows lit)   S.walls[i] S.road S.side S.roofs.{clay,tile,shingle,flat}
//   wall geometry needs attribute fac = [wall length, wall height, code, seed]; uv = [m along the wall, m above ground]
//   code = style + 8 * role + 32 * (u runs along +T) + 64 * floors (their last three bits) + 512 * garage + 1024 * garage side (1: at u = 0.9) + 2048 * (floors >> 3) (31 at most)
//   style 0 house, 1 shop, 2 big box, 3 office, 4 shed,
//   5 apartment, 6 garage (sectional doors along the street side), 7 townhouse row (a unit every ~6.5 m: a front door
//   each on the street, a garage each behind); role 0 side, 1 street front, 2 back
import { ASPHALT, SPREAD, brokenTexture } from './asphalt.js';
import { vergeMaterial } from './verge.js';
import { retro } from './retro.js';
import { WEAR, WEAR_BUMP, WEAR_PIT, WEAR_SUN, ROAD_WEAR } from './wear.js';
import { LOOKS, FRAME_C, DOOR_C, GAR_C } from './bldgen.js';
export const STYLE = { house: 0, shop: 1, big: 2, office: 3, shed: 4, apartment: 5, garage: 6, row: 7 };
export const ROLE = { side: 0, front: 1, back: 2 };

const SETS = ['asphalt', 'asphalt_old', 'concrete', 'concrete_stain', 'stucco', 'stucco_rough', 'tiltup', 'brick', 'siding',
  'roof_clay', 'roof_tile', 'roof_flat', 'gravel', 'trail', 'wood', 'dg'];
export async function loadSurfaces(THREE, loadTex, base = 'assets/pbr/') {
  const T = {}, STAND = { c: [118, 113, 106], n: [128, 128, 255], arm: [255, 225, 0] }, load = loadTex; // STAND: what a picture that is lost looks like (dusty grey, flat, dull), so the others are still used
  loadTex = (url, srgb) => load(url, srgb).then(t => { if (t) return t; t = new THREE.DataTexture(new Uint8Array([...STAND[/_(\w+)\.webp$/.exec(url)?.[1].split('_').pop()] || [128, 128, 128], 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
  await Promise.all([...SETS.flatMap(n => [['c', true], ['n', false], ['arm', false]].map(([k, srgb]) =>
    loadTex(`${base}${n}_${k}.webp`, srgb).then(t => { (T[n] || (T[n] = {}))[k] = t; }))),
    loadTex(`${base}wear.webp`, false).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; T.wear = { c: t }; }),
    ...[['c', true], ['n', false]].map(([k, srgb]) => loadTex(`${base}lawn_${k}.webp`, srgb).then(t => { (T.lawn || (T.lawn = {}))[k] = t; }))]);
  return createSurfaces(THREE, T);
}

const NOISE = /* glsl */`
float sH11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float sH21(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 64.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float sVn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sH21(i), sH21(i + vec2(1.0, 0.0)), f.x), mix(sH21(i + vec2(0.0, 1.0)), sH21(i + vec2(1.0, 1.0)), f.x), f.y); }
float sFbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * sVn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
${WEAR}
float sRect(vec2 p, vec2 a, vec2 b) { vec2 w = fwidth(p) * 0.75 + 1e-4; vec2 s = smoothstep(a - w, a + w, p) - smoothstep(b - w, b + w, p); return clamp(s.x * s.y, 0.0, 1.0); }
`;

// ---------------------------------------------------------------- facades
const FACADE_VS_HEAD = /* glsl */`
attribute vec4 fac;
flat varying vec4 vFac; varying vec2 vFuv; varying vec3 vWPos; varying vec3 vWN; // flat: a wall's numbers reach every pixel exactly
`;
const FACADE_VS = /* glsl */`
vFac = fac; vFuv = uv; vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);
`;
const FACADE_FS_HEAD = /* glsl */`
flat varying vec4 vFac; varying vec2 vFuv; varying vec3 vWPos; varying vec3 vWN;
uniform float uNight, uDayLum, uPaint, uMapLum; uniform vec2 uLit;
${NOISE}
// what this fragment of wall is
float fGlass = 0.0, fFrame = 0.0, fDoor = 0.0, fMetal = 0.0, fStreak = 0.0, fShade = 0.0, fSill = 0.0, fPanel = 0.0, fCrn = 0.0, fRel = 0.0, fChip = 0.0, fPorch = 0.0;
vec3 fFrameCol = vec3(0.9), fDoorCol = vec3(0.5), fRoom = vec3(0.0);
// a room behind a window (interior mapping): wp = metres from the window's bottom-left, ws = window size,
// sill = window bottom above the floor, ceil = ceiling above the floor, depth; rd = view ray (x along the wall, y up, z in)
// stock on steel shelving, g metres from the unit's bottom left: each shelf its own size of thing, sorted by colour in short runs, gaps where it's sold
const vec3 GOODS[12] = vec3[12](vec3(0.62, 0.55, 0.42), vec3(0.36, 0.23, 0.13), vec3(0.45, 0.07, 0.05), vec3(0.74, 0.72, 0.66), vec3(0.07, 0.13, 0.27), vec3(0.09, 0.2, 0.1), vec3(0.72, 0.42, 0.08), vec3(0.06, 0.06, 0.065), vec3(0.32, 0.4, 0.46), vec3(0.55, 0.3, 0.17), vec3(0.8, 0.78, 0.74), vec3(0.3, 0.33, 0.2)); // cardboard, brown, red, white, navy, green, amber, black, pale blue, terracotta, cream, olive
vec3 sGoods(vec2 g, float id) {
  float r = floor(g.y / 0.4), ry = fract(g.y / 0.4), w = mix(0.09, 0.34, sH11(id * 3.1 + r * 1.7)), k = floor(g.x / w), kx = fract(g.x / w), run = floor(g.x / 0.75);
  float s = sH21(vec2(k + r * 17.0, id)), tall = 0.4 + 0.45 * sH21(vec2(run + r * 5.0, id + 2.0)), far = clamp(fwidth(g.x) / w * 1.4, 0.0, 1.0);
  vec3 hue = GOODS[int(floor(sH21(vec2(run, r * 3.0 + id)) * 11.99))]; hue = mix(hue, GOODS[int(floor(sH21(vec2(k, r + id)) * 11.99))], step(0.72, sH21(vec2(k + 5.0, r + id)))) * (0.7 + 0.5 * s);
  float on = step(0.09, ry) * step(ry, 0.09 + tall) * step(0.07, kx) * step(kx, 0.95) * step(0.07, s);
  vec3 c = mix(vec3(0.42, 0.42, 0.41) * (0.55 + 0.45 * ry), hue * (0.7 + 0.3 * smoothstep(0.0, 0.25, kx) * smoothstep(1.0, 0.75, kx)), mix(on, tall * 0.8, far));
  c = mix(c, vec3(0.78, 0.78, 0.75), step(ry, 0.09)); return mix(c, vec3(0.5), step(abs(fract(g.x / 1.22) - 0.5) * 1.22, 0.018)); // the shelf's lip and its uprights
}
vec3 sRoom(vec2 wp, vec2 ws, float sill, float ceil, float depth, vec3 rd, float id, float shop) {
  rd = normalize(rd + vec3(1e-4)); rd.z = max(rd.z, 0.05);
  float rw = max(ws.x + 1.8, 3.4) + shop * 6.0;
  vec3 lo = vec3((ws.x - rw) * 0.5, -sill, 0.0), hi = vec3((ws.x + rw) * 0.5, ceil - sill, depth), o = vec3(wp, 0.0);
  vec3 t1 = (lo - o) / rd, t2 = (hi - o) / rd, tf = max(t1, t2);
  float t = min(min(tf.x, tf.y), tf.z); vec3 h = o + rd * t;
  vec3 wallC = mix(vec3(0.86, 0.82, 0.74), vec3(0.74, 0.77, 0.8), sH11(id * 5.3)) * (0.8 + 0.2 * sH11(id * 7.7));
  vec3 c;
  if (t >= tf.z - 1e-3) {
    c = wallC;
    float dx = h.x - mix(lo.x + 0.8, hi.x - 0.8, sH11(id * 2.9));
    vec2 g = h.xy - lo.xy;
    if (shop > 1.2) { // an office: desks between low partitions, a screen on each, something framed on the wall
      float k = floor(g.x / 1.9), x = fract(g.x / 1.9) * 1.9; if (g.y < 1.25) c = mix(vec3(0.42, 0.46, 0.5), vec3(0.52, 0.47, 0.4), step(0.5, sH11(id * 2.3))) * (0.9 + 0.1 * step(0.03, x)); if (g.y < 0.74) c = vec3(0.5, 0.42, 0.33) * (0.6 + 0.4 * step(0.7, g.y));
      if (abs(x - 0.95) < 0.27 && abs(g.y - 1.0) < 0.17) c = vec3(0.05, 0.06, 0.08) + vec3(0.1, 0.16, 0.24) * step(0.35, sH11(k + id)); if (abs(g.x - 5.3) < 0.6 && abs(g.y - 1.75) < 0.32) c = mix(vec3(0.5, 0.36, 0.22), vec3(0.25, 0.4, 0.42), sH11(id * 9.1));
    } else if (shop > 0.5) { if (g.y < 2.05) c = sGoods(g, id); else if (g.y > 2.3 && g.y < 2.62) c = mix(vec3(0.16, 0.24, 0.2), vec3(0.42, 0.14, 0.1), sH11(id * 6.1)); // stock along the back wall, a painted band over it
    } else {
      if (abs(dx) < 0.45 && h.y < lo.y + 2.05) c = vec3(0.1, 0.09, 0.08);                         // a doorway to the next room
      else if (abs(dx - 1.4) < 0.4 && abs(h.y - lo.y - 1.55) < 0.28) c = mix(vec3(0.3, 0.35, 0.45), vec3(0.55, 0.42, 0.3), sH11(id)); // a picture
      float fx = h.x - mix(lo.x + 1.0, hi.x - 1.0, sH11(id * 1.7));
      if (abs(fx) < 0.95 && h.y < lo.y + 0.85) c = mix(vec3(0.16, 0.15, 0.14), vec3(0.42, 0.33, 0.25), sH11(id * 4.1)); // a sofa, a bed, a desk
    }
  } else if (t >= tf.y - 1e-3) {
    if (rd.y > 0.0) { c = vec3(0.9, 0.89, 0.86); float lamp = 1.0 - smoothstep(0.1, 0.5, length(h.xz - vec2((lo.x + hi.x) * 0.5, depth * 0.45))); c += lamp * (0.6 + shop); }
    else c = shop > 0.5 ? vec3(0.78, 0.77, 0.74) : mix(vec3(0.4, 0.28, 0.18), vec3(0.55, 0.52, 0.47), sH11(id * 8.3)); // wood or carpet; store tile
  } else c = wallC * 0.82;
  if (shop > 0.5 && shop < 1.2) for (int i = 0; i < 2; i++) { // free-standing shelves in front of it, two rows with aisles between
    float z = depth * (0.62 - 0.27 * float(i)), tz = z / rd.z; if (tz > t) continue; vec2 g = o.xy + rd.xy * tz - lo.xy; if (g.y > 0.0 && g.y < 1.3 && fract(g.x / 4.9 + sH11(id + float(i))) < 0.74) { c = sGoods(g + vec2(0.0, 0.02), id + 3.7 + float(i)); h.z = z; } }
  return c * (1.0 - 0.5 * clamp(h.z / depth, 0.0, 1.0));
}
// one window: frame width fw, frame colour fc, mullions (vertical count), muntin grid; fills the f* globals
void sWin(vec2 p, vec2 a, vec2 b, float fw, vec3 fc, float metal, float mull, float grid, float sill, float ceil, float depth, vec3 rd, float id, float shop) {
  vec2 a2 = a - vec2(0.06, 0.05), b2 = b + vec2(0.06, 0.06);
  { vec2 q = min(abs(p - a), abs(p - b)); fCrn = max(fCrn, 1.0 - smoothstep(0.04, 1.15, length(q))); } // stucco cracks from the corners of its openings
  if (p.x < a2.x - 0.05 || p.x > b2.x + 0.05 || p.y < a2.y - 1.6 || p.y > b2.y + 0.1) return;
  if (p.y < a.y && p.x > a.x && p.x < b.x) fStreak = max(fStreak, (1.0 - smoothstep(0.0, 1.5, a.y - p.y)) * smoothstep(0.45, 0.8, sVn(vec2(p.x * 9.0, id))));
  float outer = sRect(p, a2, b2), opening = sRect(p, a, b);
  fSill = max(fSill, sRect(p, vec2(a.x - 0.1, a.y - 0.07), vec2(b.x + 0.1, a.y)) * (1.0 - opening));
  fShade = max(fShade, (outer - opening) * (p.y > a.y ? 1.0 : 0.0));
  vec2 ia = a + fw, ib = b - fw; float glass = sRect(p, ia, ib);
  if (mull > 0.5) { float cw = (ib.x - ia.x) / (mull + 1.0); float m = abs(fract((p.x - ia.x) / cw + 0.5) - 0.5) * cw; glass *= smoothstep(fw * 0.5, fw * 0.5 + 0.01, m) ; }
  if (grid > 1.5) { vec2 g = min(abs(p - ia - 0.16), abs(p - ib + 0.16)); glass *= smoothstep(0.009, 0.013, min(g.x, g.y)); } else if (grid > 0.5) { vec2 gs = (ib - ia) / vec2((mull + 1.0) * max(1.0, floor((ib.x - ia.x) / (mull + 1.0) / 0.32 + 0.5)), max(1.0, floor((ib.y - ia.y) / 0.36 + 0.5))), g = abs(fract((p - ia) / gs + 0.5) - 0.5) * gs; // each pane divided evenly
    glass *= smoothstep(0.009, 0.013, min(g.x, g.y)); }
  float frame = clamp(opening - glass, 0.0, 1.0);
  if (glass > 0.0) {
    vec2 cell = (p - ia) / max(ib - ia, vec2(0.1));
    vec3 room = sRoom(p - a, b - a, sill, ceil, depth, rd, id, shop);
    float bl = sH11(id * 17.3), cu = sH11(id * 23.1);
    if (shop < 0.5 && bl > 0.5) { float drop = (bl - 0.5) * 1.6; if (cell.y > 1.0 - drop) room = vec3(0.86, 0.83, 0.76) * (0.8 + 0.2 * step(0.45, fract(p.y * 24.0))) * 1.25; } // blinds
    if (shop < 0.5 && cu > 0.62) { float cw = 0.1 + 0.4 * (cu - 0.62); if (cell.x < cw || cell.x > 1.0 - cw) room = mix(vec3(0.75, 0.68, 0.58), vec3(0.45, 0.5, 0.58), sH11(id * 3.7)) * (0.8 + 0.25 * sin(p.x * 40.0)); } // curtains
    float lit = step(sH11(id * 13.7), shop > 0.5 ? uLit.y : uLit.x); /* uLit: the share of homes' and shops' windows lit at this hour */
    vec3 day = room * uDayLum * (shop > 0.5 ? 0.65 : 0.32), night = room * mix(vec3(0.004), vec3(1.0, 0.8, 0.55) * 1.7, lit);
    fRoom = mix(day, night, uNight);
  }
  fGlass = max(fGlass, glass); if (frame > fFrame) { fFrame = frame; fFrameCol = fc; fMetal = metal; }
}
`;
const LK = k => `const float LK_${k[0].toUpperCase()}[16] = float[16](${LOOKS[k].map(v => v.toFixed(3)).join(', ')});`; // a building's look (src/world/bldgen.js)
const lin3 = c => { const q = [c >> 16, c >> 8 & 255, c & 255].map(v => { v /= 255; return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(4); }); return `vec3(${q.join(', ')})`; };
const COLS = (n, L) => `const vec3 ${n}[${L.length}] = vec3[${L.length}](${L.map(lin3).join(', ')});`;
const LOOK_FS = [LK('frame'), LK('grid'), LK('age'), COLS('LK_FC', FRAME_C), COLS('LK_DC', DOOR_C), COLS('LK_GC', GAR_C)].join('\n') + '\nfloat pickN(float w, float k, float b, float n) { return floor(fract(w * k + b) * n); }\n';
const FACADE_FS = /* glsl */`
{
  float fLen = vFac.x, fH = vFac.y, code = vFac.z, seed = vFac.w;
  float style = mod(code, 8.0), role = mod(floor(code / 8.0), 4.0), dirS = mod(floor(code / 32.0), 2.0) * 2.0 - 1.0, floors = max(1.0, mod(floor(code / 64.0), 8.0) + 8.0 * mod(floor(code / 2048.0), 4.0));
  float gBit = mod(floor(code / 512.0), 2.0), gSide = mod(floor(code / 1024.0), 2.0); // the garage the yard planner placed (src/world/yards.js)
  float u = vFuv.x, v = vFuv.y; vec2 p = vec2(u, v);
  vec3 Nw = normalize(vWN), Tw = dirS * normalize(vec3(-Nw.z, 0.0, Nw.x) + vec3(1e-5)), Vd = normalize(vWPos - cameraPosition);
  vec3 rd = vec3(dot(Vd, Tw), Vd.y, -dot(Vd, Nw));
  bool main = role > 0.5 && role < 1.5, front = main || role > 2.5, back = role > 1.5 && role < 2.5; // (3: a street wall beside the main one, windows but no door)
  float wid = seed * 1000.0 + role * 101.0, look = floor(seed * 16.0), own = fract(seed * 16.0); int lk = int(look); // the building's look, the wall's own number
  if (style > 6.5 && (front || back)) { // a townhouse row: the street and back walls are a row of units, each laid out on its own
    float nu = max(1.0, floor(fLen / 6.5 + 0.5)), uw = fLen / nu, ui = clamp(floor(u / uw), 0.0, nu - 1.0);
    u -= ui * uw; p.x = u; fLen = uw; wid += ui * 13.0; gBit = back ? 1.0 : 0.0; gSide = mod(ui, 2.0);
  }
  if (style < 0.5 || (style > 4.5 && style < 5.5) || style > 6.5) { // ---- a house, apartments or townhouses
    float st = max(2.6, fH / floors), fl = clamp(floor(v / st), 0.0, floors - 1.0), vy = v - fl * st;
    vec3 fc = LK_FC[int(LK_F[lk])];
    float gw = fLen > 11.0 ? 4.9 : 2.75, gx0 = gSide > 0.5 ? 0.9 : fLen - 0.9 - gw;
    bool hasG = gBit > 0.5 && ((front && style < 0.5) || (back && style > 6.5));
    float dx0 = hasG ? (gx0 < 1.0 ? min(gx0 + gw + (fLen < 12.5 ? 0.5 : 1.7), fLen - 1.6) : max(gx0 - (fLen < 12.5 ? 1.46 : 2.7), 0.6)) : fLen < 9.497 ? 0.75 : fLen * 0.5 - 0.48; // (a short front: the door to one side, a window beside it)
    bool door = main && fLen > 3.0;
    if (hasG && v < 2.4) { // a sectional garage door
      float gd = sRect(p, vec2(gx0, 0.0), vec2(gx0 + gw, 2.15));
      if (gd > 0.0) { float r = fract(v / 0.5375), pc = gw > 3.0 ? 8.0 : 4.0, c = fract((u - gx0) / (gw / pc));
        float groove = smoothstep(0.0, 0.035, r) * smoothstep(1.0, 0.965, r), panel = 1.0 - 0.12 * (1.0 - sRect(vec2(c, r), vec2(0.08, 0.18), vec2(0.92, 0.82)));
        fDoor = gd; fDoorCol = LK_GC[int(pickN(own, 5.0, 0.13, 6.0))] * (0.72 + 0.28 * groove) * panel; }
      fShade = max(fShade, (sRect(p, vec2(gx0 - 0.12, 0.0), vec2(gx0 + gw + 0.12, 2.27)) - gd) * step(1.0, v));
    }
    if (door && uNight > 0.01 && v < 5.0) { // the porch lanterns (bldgen.js facadeKit hangs them) on the wall beside the door, most of them left on
      vec2 l = p - vec2(dx0 + 1.37, 1.76), m = p - vec2(dx0 - 0.41, 1.76); fPorch = (0.15 / (dot(l, l) + 0.05) + (own > 0.5 ? 0.15 / (dot(m, m) + 0.05) : 0.0)) * step(sH11(seed * 23.7), 0.8) * smoothstep(24.0, 44.0, length(vViewPosition)); } // (near by, each lamp throws its own: bldkit.js)
    if (door && fl < 0.5 && v < 2.35) { // the front door, in a little shadowed recess
      float d = sRect(p, vec2(dx0, 0.0), vec2(dx0 + 0.96, 2.1));
      if (d > 0.0) { vec3 dc = LK_DC[int(pickN(own, 11.0, 0.0, 9.0))];
        float pn = sRect(fract(vec2((u - dx0) / 0.48, v / 0.7)), vec2(0.15), vec2(0.85));
        fDoor = max(fDoor, d); fDoorCol = dc * (0.85 + 0.15 * pn); if (length(p - vec2(dx0 + 0.82, 1.0)) < 0.035) fDoorCol = vec3(0.75, 0.62, 0.3); }
      fShade = max(fShade, sRect(p, vec2(dx0 - 0.1, 0.0), vec2(dx0 + 1.06, 2.2)) - d);
    }
    float n = floor((fLen - 0.6) / (front ? 3.3 : 3.9) + 0.002);
    if (n >= 1.0 && fDoor < 0.5) {
      float sp = fLen / n, k = clamp(floor(u / sp), 0.0, n - 1.0), cx = (k + 0.5) * sp;
      // which windows are which, in whole numbers only so bldgen.js openings() gets the same answer: a wide, tall picture
      // window every third bay of the street front's ground floor, a small high bathroom window now and then on the sides
      // and on the back, a sliding glass door to the yard and wide windows; on the sides, some bays left blank
      float sk = floor(own * 13.0), hp = min(2.6, sp - 0.7) * 0.5; bool pic = front && fl < 0.5 && sp >= 3.2 && mod(k + sk, 3.0) < 0.5 && !(door && cx + hp > dx0 - 0.35 && cx - hp < dx0 + 1.29), bath = !front && !back && n > 1.0 && mod(k * 2.0 + sk + fl, 5.0) < 0.5;
      bool slide = back && fl < 0.5 && style < 0.5 && sp >= 2.9 && abs(k - mod(sk, n)) < 0.5, wide = back && fl < 0.5 && !slide && sp >= 3.4 && mod(k + sk, 2.0) < 0.5, blank = !front && !back && n > 2.0 && mod(k + sk, 4.0) > 2.5;
      float ww = slide ? min(2.4, sp - 0.5) : pic ? min(2.6, sp - 0.7) : wide ? min(2.2, sp - 0.8) : bath ? 0.75 : (front && fl < 0.5) ? 1.8 : 1.5;
      float wh = slide ? 2.05 : pic ? 1.55 : wide ? 1.4 : bath ? 0.7 : fl > 0.5 ? 1.2 : 1.32, sill = (slide ? 0.04 : pic ? 0.62 : wide ? 0.85 : bath ? 1.5 : 0.92) + fl * st;
      vec2 a = vec2(cx - ww * 0.5, sill), b = vec2(cx + ww * 0.5, sill + wh);
      bool blocked = blank || (hasG && fl < 0.5 && b.x > gx0 - 0.4 && a.x < gx0 + gw + 0.4) || (door && fl < 0.5 && b.x > dx0 - 0.35 && a.x < dx0 + 1.29) || b.y > fl * st + st - 0.25;
      if (!blocked) sWin(p, a, b, 0.055, fc, 0.0, pic ? 2.0 : 1.0, LK_G[lk], sill - fl * st, st - 0.1, 3.5 + 2.0 * sH11(wid + k), rd, wid + k + fl * 37.0, 0.0);
    }
  } else if (style < 1.5) { // ---- a shop: storefront on the street, service doors behind
    float floorsUp = floors - 1.0, st0 = min(fH, 4.6);
    if (front) {
      float nb = max(1.0, floor(fLen / 7.2)), bw = fLen / nb, k = floor(u / bw), bu = u - k * bw;
      if (v < 3.15) {
        vec3 fc = own < 0.6 ? vec3(0.07, 0.07, 0.075) : vec3(0.28, 0.22, 0.16);
        float dc = bw * 0.5, isDoor = (abs(bu - dc) < 0.95 && mod(k + floor(own * 7.0), 2.0) < 1.0) ? 1.0 : 0.0;
        vec2 a = vec2(k * bw + 0.4, isDoor > 0.5 && abs(bu - dc) < 0.95 ? 0.02 : 0.45), b = vec2((k + 1.0) * bw - 0.4, 3.05);
        sWin(p, a, b, 0.07, fc, 0.6, isDoor > 0.5 && v < 2.31 ? 0.0 : floor((b.x - a.x) / 1.55), 0.0, a.y, st0, 9.0 + 4.0 * sH11(wid + k), rd, wid + k, 1.0);
        if (isDoor > 0.5 && v < 2.31) { float q = abs(bu - dc); if (q > 0.86 || q < 0.055 || v < 0.24 || v > 2.2) { fFrame = 1.0; fFrameCol = fc; fMetal = 0.6; fGlass = 0.0; } } // a pair of glazed doors
        if (abs(v - 2.35) < 0.04 && p.x > a.x && p.x < b.x) { fFrame = 1.0; fFrameCol = fc; fMetal = 0.6; fGlass = 0.0; } // transom bar
      }
      if (v > 3.2 && v < 4.3) { fPanel = 1.0; } // the sign band
      if (v > 3.05 && v < 3.2) fShade = 1.0;   // the head of the storefront
    } else if (back) {
      float sp = 16.0, k = floor(u / sp), cx = (k + 0.5) * sp;
      float d = sRect(p, vec2(cx - 0.5, 0.0), vec2(cx + 0.5, 2.1));
      if (d > 0.0) { fDoor = d; fDoorCol = vec3(0.55, 0.53, 0.5) * (0.9 + 0.1 * sRect(fract(vec2(u, v * 0.5)), vec2(0.1), vec2(0.9))); fMetal = 0.4; }
    }
    if (floorsUp > 0.5 && v > st0) { // offices or flats upstairs
      float st = (fH - st0) / floorsUp, fl = floor((v - st0) / st), vy = v - st0 - fl * st, sp = 2.4, k = floor(u / sp), cx = (k + 0.5) * sp;
      if (fLen > 3.0) sWin(p, vec2(cx - 0.7, st0 + fl * st + 0.9), vec2(cx + 0.7, st0 + fl * st + 2.4), 0.06, vec3(0.1), 0.6, 0.0, 0.0, 0.9, st - 0.1, 4.0, rd, wid + k + fl * 37.0, 0.0);
    }
  } else if (style < 2.5) { // ---- a big box: tilt-up panels, an entrance, roll-up doors behind
    float j = abs(fract(u / 7.6 + 0.5) - 0.5) * 7.6; fShade = max(fShade, 1.0 - smoothstep(0.015, 0.03, j));
    fShade = max(fShade, (1.0 - smoothstep(0.015, 0.03, abs(v - 1.2))) + (1.0 - smoothstep(0.015, 0.03, abs(v - (fH - 1.4)))));
    if (front && fLen > 14.0) { float cx = gBit > 0.5 ? (u < fLen * 0.5 ? fLen * 0.28 : fLen * 0.72) : fLen * 0.5; // one entrance, or two on a long front (the garage bit says which)
      sWin(p, vec2(cx - 4.5, 0.02), vec2(cx + 4.5, 3.9), 0.08, vec3(0.08), 0.6, 5.0, 0.0, 0.0, 6.0, 14.0, rd, wid, 1.0); if (v > 3.95 && v < 4.6 && abs(u - cx) < 5.2) fPanel = 1.0; }
    if (back) { float sp = 18.0, k = floor(u / sp), cx = (k + 0.5) * sp; float d = sRect(p, vec2(cx - 1.8, 0.0), vec2(cx + 1.8, 4.3));
      if (d > 0.0) { fDoor = d; fDoorCol = vec3(0.62, 0.62, 0.6) * (0.85 + 0.15 * step(0.5, fract(v * 9.0))); fMetal = 0.5; } }
  } else if (style < 3.5) { // ---- an office: ribbon windows over spandrels
    float st = max(3.4, fH / floors), fl = floor(v / st), vy = v - fl * st;
    if (vy > 0.95 && vy < st - 0.5) sWin(p, vec2(0.3, fl * st + 0.95), vec2(fLen - 0.3, fl * st + st - 0.5), 0.05, vec3(0.12, 0.13, 0.14), 0.7, floor((fLen - 0.6) / 1.5), 0.0, 0.95, st - 0.3, 8.0, rd, wid + fl * 37.0 + floor(u / 3.0), 1.5);
  } else if (style > 5.5) { // ---- a garage: sectional doors to the street (one car, two, or a row of them); a side door
    if (front && fLen > 2.4) {
      float nd = fLen < 7.4 ? 1.0 : floor((fLen - 0.3) / 3.2), dw = nd < 1.5 ? (fLen > 5.8 ? 4.9 : min(2.75, fLen - 0.5)) : 2.6, sp = fLen / nd, k = clamp(floor(u / sp), 0.0, nd - 1.0), x0 = k * sp + (sp - dw) * 0.5;
      float gd = sRect(p, vec2(x0, 0.0), vec2(x0 + dw, 2.15));
      if (gd > 0.0) { float r = fract(v / 0.5375), pc = dw > 3.0 ? 8.0 : 4.0, c = fract((u - x0) / (dw / pc));
        float groove = smoothstep(0.0, 0.035, r) * smoothstep(1.0, 0.965, r), panel = 1.0 - 0.12 * (1.0 - sRect(vec2(c, r), vec2(0.08, 0.18), vec2(0.92, 0.82)));
        fDoor = gd; fDoorCol = LK_GC[int(pickN(own, 5.0, 0.13, 6.0))] * (0.72 + 0.28 * groove) * panel; }
      fShade = max(fShade, (sRect(p, vec2(x0 - 0.12, 0.0), vec2(x0 + dw + 0.12, 2.27)) - gd) * step(1.0, v));
    } else if (!front && !back && fLen > 3.2 && pickN(own, 5.3, 0.21, 2.0) < 1.0) {
      float d = sRect(p, vec2(fLen * 0.5 - 0.45, 0.0), vec2(fLen * 0.5 + 0.45, 2.05));
      if (d > 0.0) { fDoor = d; fDoorCol = vec3(0.86, 0.85, 0.8) * (0.85 + 0.15 * sRect(fract(vec2(u * 2.0, v * 0.7)), vec2(0.15), vec2(0.85))); }
    }
  } else { // ---- a shed: a door at most
    if (front) { float d = sRect(p, vec2(fLen * 0.5 - 1.3, 0.0), vec2(fLen * 0.5 + 1.3, 2.1)); if (d > 0.0) { fDoor = d; fDoorCol = vec3(0.85, 0.84, 0.8) * (0.8 + 0.2 * step(0.5, fract(v / 0.53))); } }
  }
  // ---- weathering on the wall itself
  float wall = 1.0 - max(max(fGlass, fFrame), fDoor);
  float splash = 1.0 - smoothstep(0.0, 0.6, v), blot = 0.86 + 0.24 * sFbm(vec2(vFuv.x * 0.3 + seed * 13.0, v * 0.45)), fine = 0.94 + 0.12 * sVn(vec2(vFuv.x * 3.1, v * 2.3));
  float eave = (style < 0.5 || style > 4.5) ? 1.0 - 0.32 * smoothstep(fH - 0.7, fH, v) : 1.0;
  float corner = mix(0.84, 1.0, smoothstep(0.0, 0.45, min(u, fLen - u)));
  vec3 wc = diffuseColor.rgb * blot * fine * eave * corner * (1.0 - 0.22 * fStreak) * (1.0 - 0.35 * fShade);
  wc = mix(wc, wc * vec3(0.78, 0.7, 0.58), splash * 0.75);
  { // wear (src/world/wear.js). Corners get knocked (bins, bikes, the mower, a bumper): the paint goes first, in flakes, then
    // what's under it, most at knee height; the foot of the wall is nicked by the string trimmer; more on a house no one
    // keeps up. Cracks start at the corners of the openings and run; an old wall crazes. Water leaves its streaks under the
    // parapet and the sills, and the damp climbs from the ground.
    float eAge = LK_A[lk], eCe = min(vFuv.x, vFac.x - vFuv.x), eW = (vFac.x > 1.5 && eCe >= 0.0) ? 1.0 - smoothstep(0.012, 0.15, eCe) : 0.0; vec2 wm = vFuv + vec2(seed * 37.0, seed * 11.0);
    eW *= 1.0 - 0.6 * smoothstep(0.5, 2.6, v); eW = max(eW, (1.0 - smoothstep(0.0, 0.16, v)) * 0.65); float eP = eW * (0.2 + 0.42 * eAge), // (most of a wall keeps its paint: age shows in stains and dust before it shows in flakes)
       eN = wFlake(wm, 1.15), eF = wFlake(wm.yx, 0.31);
    eN = eN * 0.8 + eF * 0.2; float eChip = (1.0 - smoothstep(eP - 0.03, eP, eN)) * step(0.002, eW), eDeep = 1.0 - smoothstep(eP * 0.42 - 0.03, eP * 0.42, eN), eRim = (1.0 - smoothstep(eP, eP + 0.07, eN)) * step(0.002, eW) - eChip;
    wc = mix(wc, wUnder(fCls, eDeep, eF), eChip * fPnt); wc *= 1.0 - 0.34 * eRim * fPnt; wc *= 1.0 + 0.14 * eW * (1.0 - fPnt) - 0.45 * eDeep * eChip * (1.0 - fPnt);
    float stiff = fCls < 0.5 || fCls > 3.5 ? 1.0 : fCls > 1.5 && fCls < 2.5 ? 0.34 : 0.0, cA = min(0.42, clamp(eAge * 0.7 - 0.3, 0.02, 0.26) + fCrn * (0.1 + 0.22 * eAge)); // wood and metal don't crack like this
    vec2 ck = wHair(wm, 2.1, cA * stiff); { float cz = wCraze(wm, 2.3, clamp(eAge * 2.0 - 1.7, 0.0, 0.3) * stiff * smoothstep(0.55, 0.8, wFlake(wm, 9.0))).x; ck = max(ck, vec2(0.0, 0.5 * cz)); } // (crazed only here and there, and pale)
    wc *= 1.0 - 0.3 * ck.y; wc = mix(wc, wc * vec3(0.24, 0.21, 0.18), 0.85 * ck.x); wPit = 0.5 * ck.x * wall;
    float run = wFlake(vec2(wm.x * 1.7, wm.y * 0.12), 1.9), under = (style > 0.5 && style < 4.5) ? 1.0 - smoothstep(0.0, 2.6, fH - v) : 0.0; wc *= 1.0 - (0.27 * under * (0.3 + 0.7 * eAge) + 0.2 * fStreak) * smoothstep(0.45, 0.85, run) * vec3(0.9, 1.0, 1.15);
    float damp = 1.0 - smoothstep(0.05, 0.25 + 0.55 * wFlake(vec2(wm.x, 0.3), 5.0), v); wc = mix(wc, wc * vec3(0.72, 0.66, 0.56), damp * 0.5 * (0.35 + 0.65 * eAge));
    fChip = eChip * wall; fRel = -(0.0015 * ck.x + (0.0022 + 0.004 * eDeep) * eChip) * wall;
  }
  wc = mix(wc, vec3(0.9, 0.89, 0.86), fSill * 0.8);
  if (fPanel > 0.5) wc *= 0.82;
  diffuseColor.rgb = mix(diffuseColor.rgb, wc, wall);
  diffuseColor.rgb = mix(diffuseColor.rgb, fFrameCol, fFrame);
  diffuseColor.rgb = mix(diffuseColor.rgb, fDoorCol * (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.3, v)) * (0.6 + 0.4 * sVn(vec2(vFuv.x * 6.0, 1.0)))), fDoor); // scuffed and splashed at the foot
  diffuseColor.rgb *= 1.0 - fGlass; // glass has no diffuse: the room shows through as light, the sky as reflection
}
`;
// Poway's dirt trails and road shoulders (ribbons whose uv.x runs 0..1 across): compacted decomposed granite down the
// middle, two faint worn lines where feet and hooves and bike tyres go, loose sand and granite gravel toward the edges,
// and ragged edges where it gives way to the weeds, not a ruler line.
// the scan of decomposed granite is orange; what lies on Poway's verges and paths is tan (STYLE.md)
const TAN = 'vec3 tanned(vec3 c) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.55) * 1.32; }\n';
function pathMaterial(THREE, T, pathN) {
  const m = new THREE.MeshStandardMaterial({ map: T.dg.c, normalMap: pathN, normalScale: new THREE.Vector2(0.9, 0.9), vertexColors: true, roughness: 1, alphaToCoverage: true,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uGravel = { value: T.trail.c };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying vec2 vPU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPW = (modelMatrix * vec4(position, 1.0)).xyz; vPU = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying vec2 vPU; uniform sampler2D uGravel;\n' + NOISE + TAN)
      .replace('#include <map_fragment>', `
        vec2 wp = vPW.xz; float n = sFbm(wp * 0.55), n2 = sVn(wp * 2.7);
        float e = min(vPU.x, 1.0 - vPU.x) * 2.0 + (n - 0.5) * 0.5;                 // 0 at the ragged edge, ~1 down the middle
        float loose = smoothstep(0.6, 0.12, e);
        vec3 dg = tanned(texture2D(map, wp / 2.2).rgb), gv = texture2D(uGravel, wp / 1.5).rgb;
        vec3 c = mix(dg * 1.06, gv * vec3(1.02, 0.97, 0.9), clamp(loose * 0.75 * (0.5 + n2), 0.0, 1.0));
        float lines = exp(-pow((abs(vPU.x - 0.5) - 0.17) / 0.06, 2.0)) * (0.55 + 0.45 * sVn(wp * vec2(0.3, 0.3)));
        c *= 1.0 - lines * 0.1; c = mix(c, c * vec3(1.06, 1.0, 0.9), 0.35 * (1.0 - n2));
        diffuseColor.rgb *= c;
        diffuseColor.a = clamp((e - 0.1) / max(fwidth(e), 1e-3) + 0.5, 0.0, 1.0); if (diffuseColor.a < 0.02) discard;`);
  };
  m.customProgramCacheKey = () => 'path3';
  return m;
}
// the wall-array variant (src/world/wallarr.js): the layer comes per vertex (aWL), with its own repeat, paint and detail
const ARR_VS_HEAD = 'attribute float aWL; varying float vWL;', ARR_VS = 'vWL = aWL;';
const ARR_FS_HEAD = /* glsl */`
uniform highp sampler2DArray uWA, uWN; uniform vec4 uWL[64]; uniform float uWScans; varying float vWL; // per layer: 1 / metres per repeat, mean luminance, painted, metres of relief (one vec4 each: arrays of floats cost a uniform slot an element on many GPUs)
vec3 wPerturb(vec3 eye, vec3 N, vec3 mapN, vec2 uv, float fd) { // the tangent frame from screen-space derivatives of the uv
  vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 st0 = dFdx(uv), st1 = dFdy(uv);
  vec3 q1p = cross(q1, N), q0p = cross(N, q0), T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
  float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : fd * inversesqrt(det);
  return normalize(T * (mapN.x * sc) + B * (mapN.y * sc) + N * mapN.z);
}`;
const ARR_MAP = /* glsl */`
  float wL = floor(vWL + 0.5); int wI = int(wL); vec4 wP = uWL[wI]; vec2 wUv = vFuv * wP.x, wUv0 = wUv, wD1 = dFdx(wUv), wD2 = dFdy(wUv); float fCls = floor(wP.z * 0.5), fPnt = wP.z - 2.0 * fCls;
  #ifdef WPOM
  { // parallax occlusion: stone, brick, block, siding and corrugations have relief that shifts as you walk past (the
    // detail's alpha is the height), close up only; every map below is read at the displaced uv
    float wd = wP.w * wP.x, dist = length(cameraPosition - vWPos);
    if (wd > 0.0 && dist < 30.0) {
      vec3 dp1 = dFdx(vWPos), dp2 = dFdy(vWPos), Nw = normalize(vWN);
      vec3 p2 = cross(dp2, Nw), p1 = cross(Nw, dp1), T = p2 * wD1.x + p1 * wD2.x, Bt = p2 * wD1.y + p1 * wD2.y;
      float im = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12)); T *= im; Bt *= im;
      vec3 V = normalize(cameraPosition - vWPos), Vt = vec3(dot(V, T), dot(V, Bt), dot(V, Nw));
      float layers = mix(12.0, 5.0, clamp(Vt.z, 0.0, 1.0)), dl = 1.0 / layers, cur = 0.0;
      vec2 dUv = Vt.xy / max(Vt.z, 0.2) * wd / layers, pUv = wUv;
      float h = 1.0 - textureGrad(uWN, vec3(pUv, wL), wD1, wD2).a, hp = h, cp = 0.0;
      for (int i = 0; i < 12; i++) { if (cur >= h || float(i) >= layers) break; hp = h; cp = cur; pUv -= dUv; cur += dl; h = 1.0 - textureGrad(uWN, vec3(pUv, wL), wD1, wD2).a; }
      { float a = h - cur, b = hp - cp, t = a / min(a - b, -1e-4); pUv = mix(pUv, pUv + dUv, clamp(t, 0.0, 1.0)); } // between the last two steps, where the ray crossed
      wUv = mix(wUv, pUv, 1.0 - smoothstep(20.0, 30.0, dist));
    }
  }
  #endif
  vec4 wC = textureGrad(uWA, vec3(wUv, wL), wD1, wD2), wNR = textureGrad(uWN, vec3(wUv, wL), wD1, wD2);
  if (fCls < 0.5 || fCls > 3.5) { // plaster and concrete have no courses to keep: patches of the wall read another part of the photo, a little larger, so its marks never line up in rows
    float hz = vWPos.x + vWPos.z * 0.73, t = smoothstep(0.44, 0.56, sVn(vec2(hz * 0.9, vWPos.y * 1.1) + 31.0) * 0.75 + sVn(vec2(hz * 2.7, vWPos.y * 3.1)) * 0.25); if (t > 0.0) { vec3 q = vec3(vec2(-wUv.x, wUv.y) * 0.81 + vec2(0.37, 0.61), wL); vec2 g1 = vec2(-wD1.x, wD1.y) * 0.81, g2 = vec2(-wD2.x, wD2.y) * 0.81; vec4 n2 = textureGrad(uWN, q, g1, g2); n2.x = 1.0 - n2.x; wC = mix(wC, textureGrad(uWA, q, g1, g2), t); wNR = mix(wNR, n2, t); } }
  float wTl = dot(wC.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb *= mix(wC.rgb * clamp(0.32 / wP.y, 1.0, 2.2), vec3(wTl / wP.y), fPnt); // painted: its relief, the wall's colour; natural: its own, lifted to the town's brightness`;
function facadeMaterial(THREE, set, U, o) {
  const arr = o.arr; // a wall array: no maps of its own, every layer from WA
  if (!arr) for (const k of ['c', 'n', 'arm']) if (set[k]) set[k].repeat.set(1 / o.tile, 1 / o.tile);
  const m = arr ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })
    : new THREE.MeshStandardMaterial({ map: set.c, normalMap: set.n, normalScale: new THREE.Vector2(o.bump ?? 0.8, o.bump ?? 0.8), roughnessMap: set.arm, aoMap: set.arm, aoMapIntensity: 0.6, vertexColors: true, roughness: 1, metalness: 0 });
  m.userData.patina = { style: 'none', grain: 0.45, dust: 0.2, hair: 0.1 }; m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uPaint: { value: o.paint ? 1 : 0 }, uMapLum: { value: o.lum || 0.55 } });
    if (arr) Object.assign(sh.uniforms, { uWA: { value: arr.A }, uWN: { value: arr.N }, uWL: { value: arr.layers }, uWScans: { value: arr.scans } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FACADE_VS_HEAD + (arr ? ARR_VS_HEAD : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FACADE_VS + (arr ? ARR_VS : ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + LOOK_FS + FACADE_FS_HEAD + WEAR_BUMP + (arr ? ARR_FS_HEAD : ''))
      .replace('#include <map_fragment>', arr ? ARR_MAP : `float fPnt = uPaint, fCls = 0.0;
        #ifdef USE_MAP
          vec4 texelColor = texture2D(map, vMapUv); float tl = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb *= mix(texelColor.rgb, vec3(tl / uMapLum), uPaint); // paint: the scan's relief, the house's colour
        #endif`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FACADE_FS)
      .replace('#include <aomap_fragment>', arr ? '{ float ambientOcclusion = mix(1.0, wNR.a, wL < uWScans ? 0.6 : 0.0); reflectedLight.indirectDiffuse *= ambientOcclusion; }\n' + WEAR_PIT : '#include <aomap_fragment>\n' + WEAR_PIT)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${arr ? '\n        roughnessFactor = wNR.b;' : ''}
        roughnessFactor = mix(roughnessFactor, 0.42, fFrame); roughnessFactor = mix(roughnessFactor, 0.5, fDoor); roughnessFactor = mix(roughnessFactor, 0.04, fGlass); roughnessFactor = mix(roughnessFactor, 0.95, fChip);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = max(metalnessFactor, fMetal * max(fFrame, fDoor));`)
      .replace('#include <normal_fragment_maps>', `${arr ? `{ vec3 wN = vec3(wNR.xy * 2. - 1., 0.); wN.y = -wN.y; wN.xy *= 0.9; wN.z = sqrt(max(1. - dot(wN.xy, wN.xy), 0.)); normal = wPerturb(-vViewPosition, normal, wN, wUv0, faceDirection); }` : '#include <normal_fragment_maps>'}
        normal = normalize(mix(normal, nonPerturbedNormal, max(max(fGlass, fFrame), fDoor)));
        { // bullnose corners, as SoCal stucco has: the normal rolls round the last 7 cm of each wall end
          float cu = vFuv.x, cl = vFac.x, ce = min(cu, cl - cu), k = (cl > 1.5 && ce >= 0.) ? 1. - smoothstep(0., .07, ce) : 0.; // real walls only (small boxes and non-facade quads carry other uvs)
          if (k > 0.) { vec3 Nw2 = normalize(vWN); float ds = mod(floor(vFac.z / 32.), 2.) * 2. - 1.; vec3 Tw2 = ds * normalize(vec3(-Nw2.z, 0., Nw2.x) + 1e-5); vec3 ot = Tw2 * (cu < cl - cu ? -1. : 1.); // 'out' is reserved in GLSL 3
            vec3 nv = normalize((viewMatrix * vec4(normalize(Nw2 + ot * k * 1.2), 0.)).xyz); normal = normalize(mix(normal, nv, k * .85)); }
          if (length(vViewPosition) < 26.) normal = wBump(-vViewPosition, normal, fRel, faceDirection); // chips and cracks have depth
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cv = clamp(dot(normalize(cameraPosition - vWPos), normalize(vWN)), 0.0, 1.0), F = 0.04 + 0.96 * pow(1.0 - cv, 5.0);
          totalEmissiveRadiance += fRoom * fGlass * (1.0 - F) + diffuseColor.rgb * vec3(1.0, 0.68, 0.36) * min(fPorch, 1.6) * uNight * (1.0 - fGlass) * 0.6; }`);
  };
  if (arr && o.pom) m.defines = { WPOM: '' };
  m.customProgramCacheKey = () => 'facade13' + (o.paint ? 'p' : '') + (arr ? 'A' : '') + (arr && o.pom ? 'P' : '');
  return m;
}

// ---------------------------------------------------------------- ground: roads, walks, driveways
const GROUND_VS_HEAD = 'varying vec3 vWPos; varying vec2 vGuv;';
const GROUND_VS = 'vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vGuv = uv;';
// Concrete freeway lanes, as Caltrans poured them from the sixties on (Standard Plans P-sheets; I-805, I-5, CA 52): slabs 12, 13, 14 and 15 ft long in turn, their joints sawn a little
// askew across every lane, each slab its own grey; dark down the middle of a lane from forty years of drips, the wheels' two tracks polished; grooves sawn along the road against
// the rain. Some slabs have cracked across and been sealed, some have been broken out and poured new, some joints have spalled and were filled with asphalt
const PCC = `
  float pccJoint(float a, out float id) { const float P = 16.46; float b = floor(a / P), f = a - b * P, s; vec4 e = vec4(3.66, 7.62, 11.89, 16.46); float k = f < e.x ? 0.0 : f < e.y ? 1.0 : f < e.z ? 2.0 : 3.0; id = b * 4.0 + k; vec2 g = k < 0.5 ? vec2(0.0, e.x) : k < 1.5 ? e.xy : k < 2.5 ? e.yz : e.zw; return min(f - g.x, g.y - f); }
  vec3 pccLook(vec2 wp, float u, float al, float dz, float grain) { // u: lanes from the left edge; al: metres along
    float ln = floor(u), x = fract(u) * 3.66, id, j = pccJoint(al + x * 0.166 + ln * 0.61, id), h = sH21(vec2(id, ln + 3.0)), h2 = sH21(vec2(ln * 7.0 + 1.0, id + 31.0)), m = abs(x - 1.83);
    vec3 c = vec3(0.37, 0.358, 0.33) * (0.86 + 0.2 * h) * (0.9 + 0.2 * smoothstep(0.02, 0.12, grain)); float fresh = step(0.955, h2); c = mix(c, vec3(0.47, 0.46, 0.43), fresh * 0.8);
    float run = sFbm(vec2(al * 0.004, ln * 3.1)), drip = exp(-m * m * 5.5) * (0.6 + 0.5 * sVn(vec2(x * 1.4, al * 0.05) + ln * 9.0)), tr = exp(-pow((m - 0.88) * 3.2, 2.0)), st = sVn(vec2(x * 5.0 + ln * 17.0, al * 0.03));
    c *= (1.0 - (0.3 + 0.16 * run) * drip * (1.0 - 0.7 * fresh)) * (1.0 - 0.1 * tr) * (0.95 + 0.1 * st) * (0.92 + 0.16 * sFbm(wp * 0.21)); c *= mix(vec3(1.0), vec3(1.05, 1.0, 0.92), sFbm(wp * 0.008 + 7.0));
    float spot = smoothstep(0.86, 0.95, wFlake(vec2(x, al), 2.7)) * (1.0 - smoothstep(0.35, 0.95, m)); c *= 1.0 - 0.5 * spot; gShine = 0.16 * tr + 0.1 * drip + 0.22 * spot;
    float fa = fwidth(al) + 0.002, fx = fwidth(u) * 3.66 + 0.002, lj = min(x, 3.66 - x), sp = smoothstep(0.55, 0.8, sVn(vec2(x * 7.0, id * 5.3 + ln * 3.0))) * step(0.55, h); // (joints: a sawn line, wider where its lip has broken away)
    float cut = (1.0 - smoothstep(0.004, 0.004 + fa, j - 0.022 * sp)) * min(1.0, 0.016 / fa + 0.25), cutL = (1.0 - smoothstep(0.005, 0.005 + fx, lj)) * min(1.0, 0.018 / fx + 0.25), halo = exp(-j * 16.0) * 0.16 + exp(-lj * 14.0) * 0.12;
    c *= 1.0 - halo; vec3 dirt = vec3(0.035, 0.031, 0.026); c = mix(c, dirt, max(cut, cutL) * 0.92); gSeal = max(cut, cutL) * step(0.4, h) * 0.8;
    if (dz < 140.0 && h2 < 0.17 && fresh < 0.5) { float w = (sFbm(vec2(x * 1.7, id * 9.0)) - 0.5) * 1.3 + (sVn(vec2(x * 9.0, id * 3.0)) - 0.5) * 0.12, d = h2 < 0.1 ? abs(j - 1.7 - w * 0.6) : abs(x - 0.9 - 1.8 * h - (sFbm(vec2(al * 1.3, id)) - 0.5) * 0.9), sealed = step(h, 0.55), fw = max(fa, fx); // a crack across, or down the slab; sealed in black, or open
      float k = (1.0 - smoothstep(0.003 + 0.013 * sealed, 0.003 + 0.013 * sealed + fw, d)) * min(1.0, (0.012 + 0.03 * sealed) / fw + 0.12); c = mix(c, vec3(0.018), k * 0.9); gSeal = max(gSeal, k * sealed); }
    float pat = step(0.982, h) * step(j, 0.5 + 0.2 * sVn(wp * 3.0)) * step(0.4, x) * step(x, 2.9); c = mix(c, vec3(0.06, 0.06, 0.063) * (0.8 + 0.5 * grain * 6.0), pat); // cold mix where a joint let go
    if (dz < 16.0) { float gv = sin(x * 330.7), q = (1.0 - smoothstep(5.0, 16.0, dz)) * (1.0 - smoothstep(0.002, 0.007, fwidth(x))); c *= 1.0 - 0.16 * q * smoothstep(0.55, 0.95, gv) * (1.0 - pat); }
    return c; }
`;
// the road's and the paint's textures go by the spot in the world, not by the strip they are drawn in (src/world/asphalt.js)
const GROUND_UV = '\n#ifdef USE_MAP\nvMapUv = vWPos.xz / 7.0;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv = vWPos.xz / 7.0;\n#endif\n#ifdef USE_ROUGHNESSMAP\nvRoughnessMapUv = vWPos.xz / 7.0;\n#endif\n';
function roadMaterial(THREE, set, old, U) {
  // the road ribbons' uv: metres / 7 from the street's middle and along it; their colour: src/world/asphalt.js seams
  const m = new THREE.MeshStandardMaterial({ map: set.c, normalMap: old.n, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: old.arm, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uOld: { value: old.c }, uGrain: { value: set.c } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + GROUND_VS_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROUND_VS + GROUND_UV);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec2 vGuv;\n' + NOISE + ROAD_WEAR + WEAR_BUMP + ASPHALT + '\nfloat gSeal = 0.0, gPatch = 0.0, gRel = 0.0, gShine = 0.0; vec3 gTilt = vec3(0.0);' + PCC)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.r;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
          vec2 wp = vWPos.xz; float dz = length(vViewPosition), stone; vec3 V = vWPos - cameraPosition; ${WEAR_SUN}
          vec3 c = asScan(wp, dz, stone), rw = rWear(wp); float age = rw.x;           // newer, darker stretches and sun-bleached old ones
          c *= mix(0.80, 1.1, age) * (0.93 + 0.1 * sVn(wp * 0.35));
          bool slab = vGuv.x > 20.0 && vGuv.x < 80.0; // a freeway's lanes of Portland cement concrete (index.html slabs()): vGuv.x = 40 + lanes from the left / 2, .y metres / 7 along
          if (slab) c = pccLook(wp, (vGuv.x - 40.0) * 2.0, vGuv.y * 7.0, dz, dot(texture2D(map, vMapUv * 0.61 + 0.17).rgb, vec3(0.299, 0.587, 0.114)));
          else {
            // sOn: on a street's strip, away from where one piece of it ends or lies beside another (1), or off any (0): there, nothing that goes by the street's own measure
            float sEdge = max(0.0, vColor.g - 2.0), sEnd = max(0.0, vColor.b - 2.0), on = step(1.7, vColor.g), sOn = on * smoothstep(0.05, 0.9, sEdge) * smoothstep(0.3, 4.0, sEnd), sWide = on * smoothstep(0.0, 1.6, sEdge) * smoothstep(0.0, 9.0, sEnd);
            float ax = vGuv.x * 7.0, al = vGuv.y * 7.0, fa = fwidth(al), city = rw.y, quiet = rw.z; // quiet: long stretches have hardly a crack; the bad ones are the exception
            vec2 run = V.xz / max(-V.y, 0.04 * length(V)), sr = wSunW.xz / max(wSunW.y, 0.12);
            // a cut made for a pipe, filled again: as wide as half a lane, square to the street, its edge sealed, the new asphalt darker (or greyer, when that too is old) and sunk a little
            { vec2 cell = vec2(3.5, 23.0), pq = vec2(ax, al) / cell, id = floor(pq), f = (pq - id) * cell; float ph = sH21(id + 7.0), h1 = sH11(ph * 71.0), h2 = sH11(ph * 37.0); if (ph > 0.9 && sOn > 0.01) { vec2 lo = vec2(0.25 + 0.8 * h1, 4.0 + 6.0 * h2), hi = lo + vec2(1.1 + 1.2 * h2, 1.6 + 7.0 * h1), d = min(f - lo, hi - f) + (vec2(sVn(wp * 1.7), sVn(wp * 1.7 + 9.0)) - 0.5) * 0.05; float e = min(d.x, d.y); gPatch = smoothstep(-0.006, 0.012, e) * sOn; float rim = (1.0 - smoothstep(0.015, 0.05 + 0.03 * sVn(wp * 5.0), abs(e))) * sOn; c *= mix(1.0, h1 > 0.45 ? 0.74 + 0.1 * h2 : 1.1, gPatch); c = mix(c, vec3(0.02, 0.019, 0.018), rim * 0.8 * step(0.3, h2)); gSeal = rim * 0.7 * step(0.3, h2); gRel -= 0.007 * gPatch * (1.0 - smoothstep(18.0, 34.0, dz)); } }
            float old = age * (1.0 - gPatch);
            // worn out: the plates part, and where it has gone on for years they come away and the base shows. In the wheels' paths, on the older stretches
            float lp = abs(fract(ax / 3.5) - 0.5) * 3.5, path = mix(0.5, smoothstep(0.35, 0.65, lp) * (1.0 - smoothstep(1.2, 1.6, lp)), sWide), gone = 0.92 * smoothstep(0.57, 0.78, sFbm(wp * 0.055 + 3.0) + 0.16 * (path - 0.5) + 0.12 * (sVn(wp * 0.9) - 0.5)) * smoothstep(0.35, 0.65, old) * smoothstep(0.1, 0.6, quiet); vec3 c1 = c;
            gRel -= asBroke(wp, gone, dz, run, sr, c, wPit);
            // long open cracks, and tar run into some of them by the city; a new patch has none
            vec2 wq = mat2(0.94, 0.34, -0.34, 0.94) * wp, ck = wCrack(wq, 7.3, (old * 0.8 * (1.0 - 0.65 * city) + 0.04) * quiet) * (1.0 - gone);
            float tar = smoothstep(0.52, 0.6, texture2D(uWear, wp.yx / 9.1 + 0.37).r) * city * (0.2 + 0.6 * old) * quiet; gSeal = max(gSeal, tar);
            { vec2 vh = V.xz / max(length(V.xz), 1e-3); mat2 mq = mat2(0.94, 0.34, -0.34, 0.94); vec3 c0 = c; ck *= 1.0 - tar; c *= 1.0 - 0.3 * ck.y; c = mix(c, dz < 45.0 && ck.x > 0.01 ? wHole(wq, 7.3, mq * vh, length(V.xz) / max(-V.y, 0.05), mq * sr, c0) : c0 * 0.12, ck.x * 0.94); wPit = max(wPit, ck.x); c = mix(c, vec3(0.031, 0.029, 0.027), tar * 0.9); }
            gRel += -0.006 * ck.x + 0.0015 * tar;
            // A street cracks the way it was laid (src/world/wear.js ROAD_WEAR). The city pours tar in some of them; where it hasn't, they stand open, their walls catching the sun on one side and shaded on the other
            if (dz < 170.0 && sOn > 0.01) {
              float worn = clamp(old * 0.8 + 0.12, 0.0, 1.0) * (0.35 + 0.65 * quiet) * (1.0 - gPatch), tone; vec2 g; if (dz < 60.0) rLook(ax, al, vWPos, cameraPosition, wSunW); vec4 cr = rCracks(wp, ax, al, worn, vec3(old, city, quiet), g, tone) * sOn * (1.0 - gone); cr.w = 0.0; g *= sOn * (1.0 - gone); tone = mix(1.0, tone, sOn);
              float fill = 0.75 * smoothstep(0.5, 0.85, wFlake(wp, 0.9)); vec3 far = c * (0.16 + 0.6 * wWallL.y); c *= tone; c = mix(c, mix(mix(c1 * 0.07, far, wWallL.x * (1.0 - smoothstep(30.0, 60.0, dz))), vec3(0.1, 0.079, 0.054), fill), 0.95 * cr.x); wPit = max(wPit, cr.x * (1.0 - 0.8 * fill)); c = mix(c, vec3(0.022, 0.021, 0.02), cr.y * 0.95); // (dust and dead grass have filled some)
              gSeal = max(gSeal, cr.y); if (dz < 60.0) gTilt = rSlope(g * (1.0 - smoothstep(30.0, 60.0, dz)), ax, al, vWPos);
            }
            // seen from above every lane has a darker band down its middle (oil) between two paler, polished tracks
            float drip = (1.0 - smoothstep(0.15, 0.62, lp)) * (0.55 + 0.45 * sVn(vec2(ax * 0.6, al * 0.06) + 3.0)), track = smoothstep(0.45, 0.7, lp) * (1.0 - smoothstep(1.05, 1.4, lp)), streak = sVn(vec2(ax * 3.2, al * 0.045) + 11.0) - 0.5, drop = smoothstep(0.9, 0.97, wFlake(vec2(ax, al), 2.3)) * (1.0 - smoothstep(0.3, 0.8, lp)); // (drips where cars stand)
            c *= mix(1.0, (1.0 - 0.15 * drip) * (1.0 + 0.07 * track) * (1.0 + 0.1 * streak) * (1.0 - 0.3 * drop), sWide); gShine = (0.09 * track + 0.03 * drip) * sWide; c *= 1.0 - 0.22 * smoothstep(0.8, 0.97, wFlake(wp, 13.0));
            // no two streets the same: near-neutral new asphalt, brown where the granite dust has got in, a grey that has seen forty summers
            float w1 = sFbm(wp * 0.0045 + 3.0), w2 = sFbm(wp * 0.0032 + 41.0); c *= mix(vec3(1.0, 0.995, 0.985), vec3(1.05, 1.0, 0.92), smoothstep(0.35, 0.65, w1)) * mix(0.82, 1.14, smoothstep(0.32, 0.68, w2));
          }
          diffuseColor.rgb *= c;
        #endif`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + WEAR_PIT).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor, 0.72, 1.0) - gShine, 0.8, gSeal);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (length(vViewPosition) < 36.0) normal = wBump(-vViewPosition, normal, gRel, faceDirection);\nnormal = normalize(normal + mat3(viewMatrix) * gTilt);');
  };
  m.customProgramCacheKey = () => 'road12';
  return m;
}
// what lies on the asphalt: paint (its colour is the vertex colour's), and the iron lids and grates (dark ones). The paint is a skin on that very asphalt: it lies where the asphalt lies (its vertices a couple of millimetres up, and only
// its depth is read as if it lay three centimetres up, so nothing pokes through and nothing slides when you drive past), the stones and cracks under it are the road's own, and where it has worn off you see the road. Its edge is ragged
// and stands up (aEd: src/world/asphalt.js paintEdges). vGuv: metres / 7 across and along, as the asphalt's; 100 and up: a figure
function lineMaterial(THREE, U, set, old) {
  if (!U.uWear.value) return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, normalMap: old.n, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }); m.userData.paint = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uOld: { value: old.c }, uGrain: { value: set.c } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEd; varying vec3 vEd;\n' + GROUND_VS_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvEd = aEd;\n' + GROUND_VS + GROUND_UV)
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ float up = cameraPosition.y - vWPos.y; if (gl_Position.w > 0.3 && up > 0.1) { vec4 q = projectionMatrix * viewMatrix * vec4(mix(vWPos, cameraPosition, min(0.4, 0.03 / up)), 1.0); if (q.w > 0.1) gl_Position.z = q.z / q.w * gl_Position.w; } }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos, vEd; varying vec2 vGuv;\n' + NOISE + ROAD_WEAR + WEAR_BUMP + ASPHALT + '\nfloat gRel = 0.0, gRough = 0.0, gBead = 0.0; vec3 gTilt = vec3(0.0);')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 wp = vWPos.xz + step(200.0, vGuv.x) * vec2(0.71, -0.71) * vWPos.y; vec3 c = diffuseColor.rgb, rw = rWear(wp); float lum = max(c.r, c.g), dz = length(vViewPosition), a = 1.0, px = fwidth(wp.x) + fwidth(wp.y);
          if (lum > 0.4) {
            float stone; asScan(wp, dz, stone); float ax = vGuv.x * 7.0, al = vGuv.y * 7.0, road = step(vGuv.x, 100.0), lp = abs(fract(ax / 3.5) - 0.5) * 3.5, track = mix(0.6, smoothstep(0.4, 0.7, lp) * (1.0 - smoothstep(1.1, 1.5, lp)), road), fade = smoothstep(5.0, 30.0, dz); // (far off, the flakes' average)
            // how thick it still lies: thin where tyres run and where it is old, gone from the tips of the stones first
            float f1 = wFlake(wp, 0.62), f2 = wFlake(wp.yx, 0.17), f3 = wFlake(wp, 5.3), f4 = wFlake(wp, 1.7), f5 = sFbm(wp * 0.21 + 60.0), share = 0.07 + 0.14 * smoothstep(0.35, 0.7, rw.x) * (0.4 + f3) + 0.13 * track * f3 + 0.3 * smoothstep(0.58, 0.74, f5);
            float ed = min(vEd.x, min(vEd.y, vEd.z)) - 0.012 * f1 - 0.007 * f2, coat = f1 * 0.5 + f2 * 0.3 - 0.13 * stone + 0.2 * clamp(ed / 0.05, 0.0, 1.0), skin = smoothstep(-0.02, 0.09, coat - share);
            a = mix(skin, 1.0 - share * 0.62, fade) * smoothstep(-0.5, 0.5, ed / max(px * 0.6, 0.0025));
            vec2 wq = mat2(0.94, 0.34, -0.34, 0.94) * wp, ck = wCrack(wq, 7.3, (rw.x * 0.8 * (1.0 - 0.65 * rw.y) + 0.04) * rw.z); a *= 1.0 - ck.x; // a crack in the street is a crack in its paint
            if (road > 0.5 && dz < 170.0) { vec2 g; float tone; vec4 cr = rCracks(wp, ax, al, clamp(rw.x * 0.8 + 0.12, 0.0, 1.0) * (0.35 + 0.65 * rw.z), rw, g, tone); a *= 1.0 - max(cr.x, 0.7 * cr.y); c *= 1.0 - 0.25 * cr.z; }
            // the years on it: greyed by the sun, a film of rubber and oil dragged along by tyres, dust in the hollows between the stones, drips
            float film = smoothstep(0.4, 0.85, wFlake(vec2(vGuv.x * 9.0, vGuv.y * 1.1) + wp * (1.0 - road) * 0.4, 1.0)), gr = 0.2 + 0.32 * film * (0.4 + 0.6 * track) + 0.3 * smoothstep(0.4, 0.7, sFbm(wp * 0.6 + 21.0)) + 0.14 * f3 + 0.16 * smoothstep(0.0, -0.8, stone);
            c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), 0.1 + 0.14 * rw.x); c *= 0.86 * (0.86 + 0.24 * f4) * (1.0 + 0.16 * stone); c = mix(c, vec3(0.115, 0.1, 0.08), clamp(gr, 0.0, 0.75)); c = mix(c, vec3(0.05), 0.5 * smoothstep(0.86, 0.96, wFlake(wp, 3.1)) * track);
            gRel = 0.0032 * skin * smoothstep(0.0, 0.007, ed); gRough = 0.24 * (1.0 - skin) + 0.12 * gr; gBead = 5.0 * a * (1.0 - gr); // (glass beads in the paint)
          } else { c *= 0.75 + 0.5 * wFlake(wp, 0.5); gRough = -0.12; }
          diffuseColor.rgb = c; diffuseColor.a = a; if (a < 0.01) discard; }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + WEAR_PIT).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gRough, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (length(vViewPosition) < 24.0) normal = wBump(-vViewPosition, normal, gRel, faceDirection);\nnormal = normalize(normal + mat3(viewMatrix) * gTilt);');
    retro(sh, 'gBead');
  };
  m.customProgramCacheKey = () => 'line4'; return m;
}
function walkMaterial(THREE, set, stain, U) {
  for (const s of [set, stain]) for (const k of ['c', 'n', 'arm']) if (s[k]) s[k].repeat.set(1 / 3, 1 / 3);
  const m = new THREE.MeshStandardMaterial({ map: set.c, normalMap: set.n, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: set.arm, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uStain: { value: stain.c }, uWalkLum: { value: avgLum(set.c) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEd; varying vec3 vEd;\n' + GROUND_VS_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvEd = aEd * 65.535;\n' + GROUND_VS);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos, vEd; varying vec2 vGuv; uniform sampler2D uStain; uniform float uWalkLum;\n' + NOISE + WEAR_BUMP + SPREAD + '\nfloat gJoint = 0.0, gRel = 0.0, gWet = 0.0, gGloss = 0.0;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + WEAR_PIT)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
          // vGuv.y: metres along. vGuv.x: metres back from the curb's foot on a walk (4 and up: any other slab); under zero, what else is poured
          // (index.html curbEdge): the gutter pan, a curb's face, a painted curb's face and top, a cross gutter, a ramp's pad of domes
          float X = vGuv.x, along = vGuv.y; bool pan = X < -0.5 && X > -1.9, face = X < -1.9 && X > -3.5, paintF = X < -3.5 && X > -5.5, paintT = X < -5.5 && X > -8.0, xgut = X < -8.0 && X > -20.0;
          float hk = face ? X + 3.0 : paintF ? X + 5.0 : 0.0, m = pan ? -1.0 - X : 9.0, px = max(fwidth(along), 1e-4), len = pan || face ? 4.572 : xgut ? 3.048 : 1.524; // 5 ft slabs, tooled joints, each its own pour; curb and gutter every 15 ft
          float slab = floor(along / len + 0.5 * step(len, 4.0)), j = abs(fract(along / len + (len < 4.0 ? 0.5 : 0.0)) - (len < 4.0 ? 0.5 : 0.0)); j = len < 4.0 ? j * len : min(j, 1.0 - j) * len;
          float wide = mod(slab, 9.0) < 0.5 && X > 0.0 && X < 4.0 ? 1.7 : 1.0, jw0 = max(0.008 * wide, 0.8 * px); gJoint = (1.0 - smoothstep(jw0 * 0.35, jw0, j)) * clamp(0.011 * wide / jw0, 0.0, 1.0); // (a joint thinner than a pixel is a pixel wide and paler, not gone; every ninth is an expansion joint, wider)
          bool top = X >= 0.0 && X < 0.205; float gx = max(fwidth(X), 1e-4), edge = X >= 0.0 && X < 4.0 ? abs(X - 0.205) : 1.0;
          if (X > 0.1 && X < 0.3) { float w = max(0.006, 0.8 * gx); gJoint = max(gJoint, (1.0 - smoothstep(w * 0.4, w, edge)) * clamp(0.008 / w, 0.0, 0.8)); } // the groove behind the curb's top
          vec4 tc = texture2D(map, vMapUv), ts = texture2D(uStain, vMapUv * 0.7 + 0.13);
          float tone = 0.93 + 0.12 * sH11(slab + floor(vWPos.x * 0.01) * 13.0);
          // light broom-finished concrete: the scan's relief at a set albedo (sidewalks read lighter than the asphalt)
          float tl = dot(tc.rgb, vec3(0.299, 0.587, 0.114)) / uWalkLum, sl = dot(ts.rgb, vec3(0.299, 0.587, 0.114)) / uWalkLum;
          vec3 c = vec3(0.5, 0.49, 0.46) * mix(1.0 + (tl - 1.0) * (top ? 0.45 : 0.7), sl * 0.92, 0.25 * smoothstep(0.55, 0.8, sFbm(vWPos.xz * 0.15))) * tone;
          if (X >= 0.205 && X < 4.0) { float br = sin(along * 1650.0 + 0.6 * wFlake(vGuv, 0.6)) * (0.6 + 0.4 * wFlake(vec2(along, X * 0.06), 0.09)) * (1.0 - smoothstep(0.0005, 0.0014, px)); c *= 1.0 + 0.035 * br; gRel += 0.00012 * br; } // broomed straight across, a bristle every 4 mm
          c *= 0.9 + 0.1 * smoothstep(0.0, 0.05, edge) * smoothstep(0.0, 0.05, j);                               // tooled edges
          { // some slabs have cracked right across, roots and trucks; the corners and the joints spall; dirt and moss sit in both
            float hs = sH11(slab * 1.7 + floor(vWPos.x * 0.01) * 5.0), fl = wFlake(vGuv + 3.1, 0.9), sj = fl * 0.75 + wFlake(vGuv.yx, 0.23) * 0.25, jw = 0.005 + 0.016 * smoothstep(0.35, 0.0, sj); vec2 ck = wCrack(vec2(pan || face ? m * 0.6 + hk * 0.15 : X, along) + hs * 40.0, 2.7, (hs > 0.95 ? 0.7 : hs > 0.87 ? 0.3 : 0.0) * (face ? 0.3 : 1.0));
            float sp = (1.0 - smoothstep(jw, jw + 0.012, min(j, edge))) * step(sj, 0.3 + 0.25 * hs); c = mix(c, vec3(0.42, 0.39, 0.35) * (0.7 + 0.5 * fl), sp * 0.7); ${WEAR_SUN} vec3 V = vWPos - cameraPosition; vec2 vX = vec2(dFdx(X), dFdy(X)), vL = vec2(dFdx(along), dFdy(along)); vec3 qx = dFdx(vWPos), qy = dFdy(vWPos), qn = cross(qx, qy); float q2 = max(dot(qn, qn), 1e-20); vec3 ga = cross(qy, qn), gb = cross(qn, qx), gX = (vX.x * ga + vX.y * gb) / q2, gL = (vL.x * ga + vL.y * gb) / q2; // (which way back from the curb and along it run, in the world)
            vec2 vh = vec2(dot(gX, V), dot(gL, V)), su = vec2(dot(gX, wSunW), dot(gL, wSunW)) / max(wSunW.y, 0.12); float vl = max(length(vh), 1e-3); vec3 c0 = c; c *= 1.0 - 0.3 * ck.y;
            c = mix(c, !(pan || face) && ck.x > 0.01 && length(V) < 32.0 ? wHole(vec2(X, along) + hs * 40.0, 2.7, vh / vl, vl / max(-V.y, 0.05), su, c0) : c0 * 0.2, ck.x); wPit = ck.x;
            float dirt = (1.0 - smoothstep(0.0, 0.12, j)) * 0.22 + smoothstep(0.62, 0.95, wFlake(vWPos.xz, 7.0)) * 0.2; c *= 1.0 - dirt; gRel += -0.006 * max(ck.x, sp) - 0.009 * gJoint;
          }
          float n1 = wFlake(vec2(along, hk * 0.3 + X * 0.4), 0.8), n2 = wFlake(vec2(along * 0.3, hk * 0.45 + X), 1.3);
          if (face) { // a curb's face, foot (0) to top (1): its top edge rounded off, chipped to the stones in a few small places,
            // tyres rubbed along it, its foot damp and dirty from the gutter
            c *= vec3(0.97, 0.95, 0.9) * (0.5 + 0.5 * smoothstep(0.0, 0.5, hk + 0.3 * (n1 - 0.5))); c *= 1.0 - 0.07 * smoothstep(0.55, 0.85, wFlake(vec2(along * 1.7, hk * 0.12), 0.8)); float rub = smoothstep(0.6, 0.82, n2) * smoothstep(0.12, 0.35, hk) * (1.0 - smoothstep(0.85, 1.0, hk)); c *= 1.0 - 0.68 * rub;
            float ch = smoothstep(0.0, 0.03, 0.34 * smoothstep(0.5, 1.0, hk) - n1); c = mix(c, vec3(0.36, 0.33, 0.29) * (0.55 + 0.7 * n2), ch * 0.9); gRel -= 0.012 * ch;
            float r = clamp((hk - 0.9) / 0.1, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r))); float q = clamp(1.0 - hk / 0.16, 0.0, 1.0); gRel += 0.016 * (1.0 - sqrt(max(0.0, 1.0 - q * q)));
          }
          if (top) { float r = clamp(1.0 - (X - 0.05) / 0.016, 0.0, 1.0); gRel -= 0.013 * (1.0 - sqrt(max(0.0, 1.0 - r * r))); float ch = smoothstep(0.0, 0.03, 0.3 * (1.0 - smoothstep(0.05, 0.085, X)) - n1); c = mix(c, vec3(0.36, 0.33, 0.29) * (0.55 + 0.7 * n2), ch * 0.9); c *= 1.04; gRel -= 0.01 * ch; }
          if (pan) { // tipped 4 cm toward the curb; along the flow line sand, crushed leaves and the dark line old water left, here and there still wet; at its lip the seam to the asphalt
            gRel -= 0.038 * (1.0 - m / 0.457); float st = wFlake(vec2(along * 0.16, m * 1.4), 1.1), fl = 1.0 - smoothstep(0.02, 0.1 + 0.2 * st, m), sand = (1.0 - smoothstep(0.03, 0.26, m)) * smoothstep(0.45, 0.8, wFlake(vec2(along * 0.4, m + 5.0), 2.9));
            c *= 1.0 - 0.42 * fl; c = mix(c, vec3(0.3, 0.24, 0.165) * (0.7 + 0.6 * wFlake(vWPos.xz, 0.31)), 0.75 * sand); c *= mix(0.55, 1.0, smoothstep(0.0, 0.1, m)); // (and in the shade of the curb)
            gWet = smoothstep(0.66, 0.78, sFbm(vec2(along * 0.021, floor(vWPos.x * 0.004) * 3.0))) * (1.0 - smoothstep(0.05 + 0.06 * st, 0.12 + 0.08 * st, m)); c *= 1.0 - 0.45 * gWet;
            if (asSpread(vWPos.xz, 0.457 - m, 1.0, c, gRel)) discard; // (the road's asphalt laps over it, no two feet alike: src/world/asphalt.js)
          }
          if (xgut) { float o = -10.0 - X, v = abs(o - 1.524); gRel += 0.015 * v; float st = wFlake(vec2(along * 0.16, o * 0.5), 1.1); c *= 1.0 - 0.4 * (1.0 - smoothstep(0.05, 0.25 + 0.5 * st, v)); c *= 1.0 - 0.3 * smoothstep(0.55, 0.85, wFlake(vec2(along, o * 0.12), 3.1)); // tyres have greyed it
            float w = max(0.01, 0.9 * fwidth(o)), e = min(o, 3.05 - o); c *= 1.0 - 0.75 * (1.0 - smoothstep(w * 0.3, w, e)) * clamp(0.016 / w, 0.0, 1.0); if (asSpread(vWPos.xz, e, 0.8, c, gRel)) discard; }
          c = mix(c, vec3(0.13, 0.11, 0.09), 0.62 * gJoint); wPit = max(wPit, 0.45 * gJoint); // (a groove a few millimetres wide with dirt in it: brown, never ink)
          if (paintF || paintT) { // curb paint, coat over coat, each stretch its own years: chipped to the concrete along the edge and in flakes, an older coat's shade where the newest has gone, tyres
            // rubbed black along the face, grit dulling the foot, chalky where the sun has had it; its colour is the vertex colour's
            float yrs = sH11(floor(dot(vWPos.xz, vec2(0.043, 0.061))) + 3.0), k = paintF ? smoothstep(0.55, 1.0, hk) : 1.0 - smoothstep(0.0, 0.05, X + 7.0), a = wFlake(vWPos.xz + vWPos.y, 0.7), b = wFlake(vWPos.zx * 0.4 + vWPos.y, 1.3), f2 = wFlake(vWPos.xz * 1.7 - vWPos.y, 0.31), wear = 0.04 + 0.2 * yrs + (0.22 + 0.22 * yrs) * k;
            float gone = smoothstep(0.0, 0.03, wear - (a * 0.72 + f2 * 0.28)), older = smoothstep(0.0, 0.03, wear + 0.17 - (a * 0.72 + f2 * 0.28)) * (1.0 - gone);
            vec3 pc = diffuseColor.rgb * (paintT ? 1.1 : 1.0) * (0.86 + 0.24 * b); float pl = dot(pc, vec3(0.3, 0.6, 0.1)); pc = mix(pc, vec3(pl) + pc * 0.45, (paintT ? 0.3 : 0.12) * (0.4 + yrs)); pc = mix(pc, pc * 0.62 + vec3(0.05, 0.045, 0.04), older); // (sun-chalked on top; the coat under it)
            float rub = paintF ? smoothstep(0.58, 0.78, n2) * smoothstep(0.12, 0.35, hk) * (1.0 - smoothstep(0.88, 1.0, hk)) : 0.0; pc *= 1.0 - 0.7 * rub; pc = mix(pc, vec3(0.2, 0.17, 0.13), paintF ? 0.5 * (1.0 - smoothstep(0.0, 0.32 + 0.2 * b, hk)) : 0.12 * smoothstep(0.5, 0.9, b));
            diffuseColor.rgb = vec3(1.0); c = mix(pc, c * 0.85, gone); gRel = 0.0018 * (1.0 - gone) - 0.0007 * older; gGloss = 0.3 * (1.0 - gone) * (1.0 - 0.7 * yrs) * (1.0 - rub);
          }
          if (X < -90.0) { // a ramp's warning pad: rows of raised domes 6 cm apart, their colour worn off the tops, dirt between them; far off, their average
            vec2 q = (fract(vec2(-X - 100.0, vGuv.y) / 0.061) - 0.5) * 0.061; float rd = length(q), px = max(fwidth(vGuv.y), fwidth(X)), near = 1.0 - smoothstep(0.012, 0.04, px), dome = 1.0 - smoothstep(0.009, 0.0165 + px * 0.5, rd), wn = wFlake(vWPos.xz, 0.7);
            c = vec3(0.92) * (0.82 + 0.3 * wn) * mix(1.0, 0.62 + 0.38 * smoothstep(0.012, 0.03, abs(rd - 0.014) + dome * 0.03), near); c = mix(c, vec3(0.6, 0.62, 0.75), 0.6 * step(wn, 0.16)); gRel = 0.004 * dome * near; gJoint = 0.0;
          }
          float gum = step(0.985, sH21(floor(vWPos.xz * 3.0))) * (1.0 - smoothstep(0.03, 0.06, length(fract(vWPos.xz * 3.0) - 0.5) / 3.0));
          if (X >= 0.0) c = mix(c, c * 0.45, gum * 0.7);                              // gum and drips
          if (X >= 0.205 && vEd.x + vEd.y + vEd.z > 1e-3) { // where the slab stops the ground doesn't: soil and dead grass lie over its edge by a finger or two, and their dust thins out over a hand's width
            float ed = min(vEd.x, min(vEd.y, vEd.z)), det = dFdx(X) * dFdy(along) - dFdy(X) * dFdx(along), dX = (dFdx(ed) * dFdy(along) - dFdy(ed) * dFdx(along)) / (abs(det) > 1e-12 ? det : 1e-12);
            if (ed > 0.0 && ed < 0.7 && (X >= 4.0 || dX < -0.5)) { // (a street's walk: only its far side; where one piece of it meets the next there is no edge)
              vec2 wp = vWPos.xz; float a = sFbm(wp * 1.3), b = sVn(wp * 5.7), g = sVn(wp * 31.0), bite = 0.01 + 0.022 * smoothstep(0.4, 0.8, a) + 0.008 * b, lay = 1.0 - smoothstep(bite - 0.012, bite + 0.018, ed + (g - 0.5) * 0.02);
              float veil = (1.0 - smoothstep(0.0, 0.2 + 0.2 * a, ed)) * smoothstep(0.15, 0.75, 0.55 * a + 0.25 * b + 0.2 * g) * 0.38; vec3 soil = mix(vec3(0.3, 0.235, 0.105), vec3(0.38, 0.285, 0.175), sVn(wp * 0.8)) * (0.7 + 0.35 * g + 0.2 * b); // dead grass here, bare soil there
              c = mix(c, soil, max(lay * 0.94, veil)); gRel += 0.006 * lay * (0.6 + 0.6 * g); }
          }
          diffuseColor.rgb *= c;
        #endif`);
  };
  { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float dv = length(vViewPosition); if (dv < 60.0) normal = normalize(mix(wBump(-vViewPosition, normal, gRel, faceDirection), normal, smoothstep(36.0, 60.0, dv))); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, gWet); roughnessFactor -= gGloss;'); }; }
  m.customProgramCacheKey = () => 'walk16'; m.userData.paint = 2;
  return m;
}

// ---------------------------------------------------------------- roofs
// uv on roofs: metres across the slope (x) and up the slope (y) (flat roofs: world x, z)
function roofMaterial(THREE, set, U, o) {
  for (const k of ['c', 'n', 'arm']) if (set && set[k]) set[k].repeat.set(1 / o.tile, 1 / o.tile);
  const m = new THREE.MeshStandardMaterial({ map: set ? set.c : null, normalMap: set ? set.n : null, normalScale: new THREE.Vector2(1, 1), roughnessMap: set ? set.arm : null, aoMap: set ? set.arm : null, vertexColors: true, roughness: o.rough ?? 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uDesat: { value: o.desat || 0 }, uDepth: { value: (o.depth || 0.03) / o.tile }, uTile: { value: o.tiles || 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEd; varying vec3 vEd;\n' + GROUND_VS_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvEd = aEd * 65.535;\n' + GROUND_VS);
    let fs = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec2 vGuv; uniform float uDesat, uDepth, uTile;\n' + NOISE);
    if (o.shingle) fs = fs.replace('#include <map_fragment>', `{ // asphalt shingles: courses of tabs, granules, a slight sun fade
        vec2 q = vGuv / vec2(0.33, 0.143); float row = floor(q.y), off = sH11(row) * 0.5;
        float tab = abs(fract(q.x + off) - 0.5), course = fract(q.y);
        vec2 fw = fwidth(vGuv); float fm = max(fw.x, fw.y), kc = 1.0 - smoothstep(0.03, 0.1, fw.y), kt = 1.0 - smoothstep(0.012, 0.05, fw.x), gran = mix(0.125, sH21(floor(vGuv * 220.0)) * 0.25, 1.0 - smoothstep(0.003, 0.012, fm)) + mix(0.075, sVn(vGuv * 40.0) * 0.15, 1.0 - smoothstep(0.012, 0.04, fm));
        float shade = mix(0.96, mix(0.55, 1.0, smoothstep(0.0, 0.18, course)), kc) * (1.0 - 0.6 * mix(0.018, (1.0 - smoothstep(0.0, 0.012, 0.5 - tab)) * step(0.3, course), kt));
        diffuseColor.rgb *= (0.8 + gran) * shade * mix(1.0, 0.86 + 0.28 * sH11(row * 3.1 + floor(q.x + off)), 1.0 - smoothstep(0.09, 0.3, fm));
        diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.38, 0.82, sVn(vWPos.xz * 0.13 + 5.0)) * smoothstep(0.5, 0.95, wFlake(vec2(vGuv.x * 0.61 + 0.4 * sVn(vec2(vGuv.x * 1.3, 2.0)), vGuv.y * 0.14), 2.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.1, 0.1), 0.55 * smoothstep(0.93, 0.99, wFlake(vGuv, 2.1))); // dark runs, granules worn off
      }`);
    else {
      // parallax occlusion: the scan's AO stands in for height (grooves dark), so barrel tiles have relief that shifts
      // with the view; every map below is read at the displaced uv
      fs = fs.replace('#include <map_fragment>', `vec2 pUv = vec2(0.0);
        #ifdef USE_MAP
        {
          vec3 Nw = normalize(cross(dFdx(vWPos), dFdy(vWPos))); if (dot(Nw, cameraPosition - vWPos) < 0.0) Nw = -Nw;
          vec3 dp1 = dFdx(vWPos), dp2 = dFdy(vWPos); vec2 du1 = dFdx(vMapUv), du2 = dFdy(vMapUv);
          vec3 p2 = cross(dp2, Nw), p1 = cross(Nw, dp1), T = p2 * du1.x + p1 * du2.x, Bt = p2 * du1.y + p1 * du2.y;
          float im = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12)); T *= im; Bt *= im;
          vec3 V = normalize(cameraPosition - vWPos); vec3 Vt = vec3(dot(V, T), dot(V, Bt), dot(V, Nw));
          float dist = length(cameraPosition - vWPos);
          pUv = vMapUv;
          if (dist < 60.0) {
            float layers = mix(14.0, 6.0, clamp(Vt.z, 0.0, 1.0)), dl = 1.0 / layers, cur = 0.0;
            vec2 dUv = Vt.xy / max(Vt.z, 0.15) * uDepth / layers;
            float h = 1.0 - textureGrad(roughnessMap, pUv, du1, du2).r; // explicit gradients: the loop exits per pixel
            for (int i = 0; i < 14; i++) { if (cur >= h || float(i) >= layers) break; pUv -= dUv; h = 1.0 - textureGrad(roughnessMap, pUv, du1, du2).r; cur += dl; }
            pUv = mix(vMapUv, pUv, 1.0 - smoothstep(35.0, 60.0, dist));
          }
          vec4 texelColor = texture2D(map, pUv); float tl = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb *= mix(texelColor.rgb, vec3(tl) * 1.15, uDesat) * (0.88 + 0.2 * sFbm(vWPos.xz * 0.15));
          { vec2 id = floor(vGuv / vec2(0.28, 0.34)); float h = sH21(id + floor(vWPos.xz * 0.02) * 7.0), run = wFlake(vec2(vGuv.x * 1.6, vGuv.y * 0.14), 2.3), l = wFlake(vGuv, 4.7); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8 + 0.42 * h, 0.82 + 0.34 * h, 0.84 + 0.26 * h), uTile); diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.55, 0.95, run); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.64, 0.5), 0.5 * smoothstep(0.78, 0.98, l)); } // no two tiles from one firing; streaks down the slope; lichen
        }
        #endif`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec4 texelRoughness = texture2D(roughnessMap, pUv); roughnessFactor *= texelRoughness.g;
        #endif`)
        .replace('#include <aomap_fragment>', `#ifdef USE_AOMAP
          { float ambientOcclusion = (texture2D(aoMap, pUv).r - 1.0) * aoMapIntensity + 1.0; reflectedLight.indirectDiffuse *= ambientOcclusion; }
        #endif`)
        .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
          { vec3 mapN = texture2D(normalMap, pUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN); }
        #else
          #include <normal_fragment_maps>
        #endif`);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'roof4' + (o.shingle ? 's' : '') + (o.desat || 0);
  return m;
}

// the mean linear luminance of a texture (the facade shader paints with the scan's relief, normalised by this)
function avgLum(t) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.299 * lin(d[i]) + 0.587 * lin(d[i + 1]) + 0.114 * lin(d[i + 2]);
    return Math.max(0.05, s / 256);
  } catch (e) { return 0.3; }
}
// the mean linear colour of a texture
function avgColor(t) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += lin(d[i + k]);
    return m.map(v => Math.max(0.02, v / 256));
  } catch (e) { return [0.3, 0.2, 0.15]; }
}
// every wall in one material over the wall array (src/world/wallarr.js)
export function wallArrayMaterial(THREE, S, WA, pom) { return facadeMaterial(THREE, null, S.U, { arr: WA, pom }); } // pom: the parallax on stone, brick and siding (High and up)
export function createSurfaces(THREE, T) {
  const U = { uNight: { value: 0 }, uDayLum: { value: 1 }, uLit: { value: new THREE.Vector2(0.38, 0.85) }, uWear: { value: T.wear && T.wear.c }, uBroke: { value: brokenTexture(THREE) } };
  const S = { U, T, ready: U.uBroke.value.userData.ready };
  S.walls = [
    facadeMaterial(THREE, T.stucco, U, { tile: 2.6, paint: true, lum: avgLum(T.stucco.c), bump: 1 }),       // 0 houses: painted stucco
    facadeMaterial(THREE, T.stucco_rough, U, { tile: 2.2, paint: true, lum: avgLum(T.stucco_rough.c), bump: 1 }), // 1 shops: rougher stucco
    facadeMaterial(THREE, T.brick, U, { tile: 2.4, bump: 1 }),                                // 2 brick
    facadeMaterial(THREE, T.tiltup, U, { tile: 3.5, paint: true, lum: avgLum(T.tiltup.c), bump: 0.6 }),    // 3 tilt-up concrete
  ];
  S.road = roadMaterial(THREE, T.asphalt, T.asphalt_old, U);
  S.side = walkMaterial(THREE, T.concrete, T.concrete_stain, U); S.line = lineMaterial(THREE, U, T.asphalt, T.asphalt_old);
  S.roofs = {
    clay: roofMaterial(THREE, T.roof_clay, U, { tile: 4.6, depth: 0.07, tiles: 1 }),     // barrel tile: deep courses
    tile: roofMaterial(THREE, T.roof_tile, U, { tile: 4.4, desat: 0.85, depth: 0.035, tiles: 0.8 }),
    shingle: roofMaterial(THREE, null, U, { shingle: true, rough: 0.95 }),
    flat: roofMaterial(THREE, T.roof_flat, U, { tile: 3, desat: 0.6, depth: 0.01 }),
    gravel: roofMaterial(THREE, T.gravel, U, { tile: 2.5, desat: 0.3, depth: 0.015 }),
  };
  // country trails (decomposed granite), post-and-rail fences; uv in metres
  const rep = (set, m) => { for (const k of ['c', 'n', 'arm']) if (set && set[k]) set[k].repeat.set(1 / m, 1 / m); };
  const pathN = T.dg.n.clone(); pathN.repeat.set(1, 1); pathN.wrapS = pathN.wrapT = THREE.RepeatWrapping; pathN.needsUpdate = true;
  rep(T.trail, 2.5); rep(T.dg, 2.2); rep(T.wood, 1.6); rep(T.lawn, 0.9);
  // planting beds and lake shores: decomposed granite (tinted to bark or river rock by the vertex colour)
  S.lip = roofMaterial(THREE, T.gravel, U, { tile: 2.5, desat: 0.3, depth: 0.015 }); Object.assign(S.lip, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }); // loose ground over a walk's edge
  S.trail = new THREE.MeshStandardMaterial({ map: T.dg.c, normalMap: T.dg.n, roughnessMap: T.dg.arm, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  // a bed's bark, a dirt drive, a planted median: none ends on a ruled line. Its outline (aEd, as the paint's) is eaten into by a hand, here and there by a foot, and loose bits lie past that
  S.trail.userData.paint = 2; S.trail.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEd; varying vec3 vEd; varying vec2 vTw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEd = aEd * 65.535; vTw = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEd; varying vec2 vTw;\n' + NOISE + TAN).replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = tanned(diffuseColor.rgb);
  if (vEd.x + vEd.y + vEd.z > 1e-4) { // (all nothing: a mesh that was never measured)
    float ed = min(vEd.x, min(vEd.y, vEd.z)), rag = 0.02 + 0.34 * smoothstep(0.35, 0.75, sFbm(vTw * 0.9)) + 0.11 * sVn(vTw * 6.1); if (ed < rag && sVn(vTw * 23.0) < 0.6 + 0.4 * smoothstep(rag, rag * 0.4, ed)) discard;
    diffuseColor.rgb *= 0.8 + 0.2 * smoothstep(0.0, 0.12, ed - rag); }`); }; S.trail.customProgramCacheKey = () => 'trail-tan2';
  S.path = pathMaterial(THREE, T, pathN); S.verge = vergeMaterial(THREE, T, NOISE, avgLum); // (the edge of a road without a curb: src/world/verge.js)
  S.wood = new THREE.MeshStandardMaterial({ map: T.wood.c, normalMap: T.wood.n, roughnessMap: T.wood.arm, vertexColors: true, roughness: 1 });
  // what a roof material shows on average (linear), so a roof can be tinted to the colour of the real roof in the photo
  const ct = avgColor(T.roof_tile.c), lt = (0.299 * ct[0] + 0.587 * ct[1] + 0.114 * ct[2]) * 1.15;
  S.roofMean = { clay: avgColor(T.roof_clay.c), tile: [lt, lt, lt], shingle: [0.8, 0.8, 0.8] };
  return S;
}
