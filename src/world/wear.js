// Wear, the same for every surface: cracks that are open and dark, crazing, edges knocked back to what's underneath, dirt
// where water leaves it. All of it is read from one map (assets/pbr/wear.webp, drawn by tools/textures/wear.mjs), so it
// costs a texture read or two, and it fades with distance by itself.
//   WEAR            GLSL: put it in the fragment shader's head; the material needs the uniform uWear (S.T.wear.c)
//     wCrack(m, tile, amt)   m: metres on the surface; amt 0..1: how much of it has cracked. x: the open crack, y: the dirt round it
//     wHair(m, tile, amt)    a wall's cracks, thin
//     wCraze(m, tile, amt)   the same for small plates
//     wFlake(m, tile)        0..1, evenly spread: chip where it's under the share you want gone
//     wUnder(k, deep, n)     what a chip shows: k 0 stucco (scratch coat, then brown coat), 1 wood, 2 brick or block, 3 metal
//                            (rust), 4 concrete (its aggregate); deep 0..1; n: grain
//     wHole(m, tile, away, sl, sun, c)   the colour inside a wCrack crack seen at a slant: black at the near lip, its far wall beyond, lit when it faces the sun.
//                            away: the view's way over the surface (unit), sl: how far it runs for each metre down; sun: the sun's way over the surface, times its slant; c: the surface's colour
//     wPit                   0..1, how far down a hole this spot is: set it, and WEAR_PIT (after aomap_fragment) takes the sky's light and gleam away, so a crack is black and not grey
//   WEAR_BUMP       GLSL: wBump(-vViewPosition, normal, h, faceDirection) h: metres, negative is a hole. Real depth, close up
//   ROAD_WEAR       GLSL: how a street has cracked, the same for its asphalt and for the paint on it, so a crack runs on through a line.
//     rWear(wp)              wp: world x, z. x: how old, y: how much the city has sealed, z: 0 on the long quiet stretches, 1 on the bad ones
//     rCracks(wp, ax, al, worn, w, g, tone)   ax: metres left of the street's middle, al: along it; worn 0..1; w: rWear. Returns x: open crack, y: tar poured
//                            in one, z: dirt round it, w: broken plates; g: the slope of the surface there (across, along); tone: what it does to the colour beside
//     rSlope(g, ax, al, wpos)   that slope as a tilt of the world normal
// What each wall layer is made of under its paint: UNDER (src/world/wallarr.js packs it with the layer).
import { TRENCH } from './cracks.js';
export const WEAR = /* glsl */`
uniform sampler2D uWear;
// where a crack runs and where it has stopped: slow waves over metres. The same waves swap two cuts of the map, so none repeats
float wWave(vec2 m) { return 0.5 + 0.5 * sin(m.x * 0.83 + 1.3 * sin(m.y * 0.57)) * sin(m.y * 0.71 + 1.7 + sin(m.x * 0.31)); }
// the texture level a spot is really read at (1024 px a tile): anisotropic filtering goes by the short side, up to 8 to 1, so a
// road running away from you stays far sharper than its long side says
float wFar(vec2 q) { float a = length(dFdx(q)), b = length(dFdy(q)); return max(0.0, log2(max(max(min(a, b), max(a, b) / 8.0) * 1024.0, 1e-6))); }
vec2 wLines(float t, float far, float amt, float n) {
  float on = smoothstep(0.0, 0.3, amt * 1.3 - n), th = mix(0.97, 0.8, clamp(amt, 0.0, 1.0)) + (1.0 - on) * 0.2; th /= 1.0 + 0.13 * far; // it narrows to nothing at its ends; far off the map has blurred it
  return vec2(smoothstep(th - 0.04, th + 0.05, t) / (1.0 + 0.1 * far), smoothstep(th - 0.42, th, t) * 0.55 / (1.0 + 0.5 * far)) * step(0.004, on);
}
vec2 wCrack(vec2 m, float tile, float amt) {
  vec2 q = m / tile; float far = wFar(q), s = smoothstep(0.4, 0.6, wWave(m.yx * 1.7 + 4.0)), t = mix(texture2D(uWear, q).r, texture2D(uWear, vec2(-q.y, q.x) * 0.87 + 0.31).r, s);
  return wLines(t * (1.0 - 0.8 * s * (1.0 - s) * 4.0 * 0.5), far, amt, wWave(m * 1.3));
}
vec2 wCraze(vec2 m, float tile, float amt) { vec2 q = m / tile; float far = wFar(q); return wLines(texture2D(uWear, q).g, far, amt, wWave(m + 7.0)); }
// a wall's cracks: a hair to a few millimetres wide, never a gap (x: the line, y: the damp and dust that have crept out of it)
vec2 wHair(vec2 m, float tile, float amt) { vec2 q = m / tile; float far = wFar(q), n = wWave(m * 1.3), on = smoothstep(0.0, 0.3, amt * 1.3 - n), t = texture2D(uWear, q).r, th = 0.955 - 0.05 * amt + (1.0 - on) * 0.12; return vec2(smoothstep(th - 0.05, th + 0.03, t) / (1.0 + 0.55 * far), smoothstep(th - 0.36, th, t) * 0.4 / (1.0 + 0.6 * far)) * step(0.004, on); }
float wPit = 0.0;
vec3 wHole(vec2 m, float tile, vec2 away, float sl, vec2 sun, vec3 c) {
  vec2 e = away * tile / 800.0, a = (m + e) / tile, b = (m - e) / tile; bool s = wWave(m.yx * 1.7 + 4.0) > 0.5; if (s) { a = vec2(-a.y, a.x) * 0.87 + 0.31; b = vec2(-b.y, b.x) * 0.87 + 0.31; }
  float wall = smoothstep(0.03, 0.34, texture2D(uWear, b).r - texture2D(uWear, a).r) * min(1.0, sl * 1.6), lit = clamp(-dot(away, sun), 0.0, 1.5); // (the mask climbs into the crack at its near lip and falls again at its far one)
  return c * mix(vec3(0.085, 0.07, 0.052), vec3(0.2 + 0.7 * lit), wall);
}
float wFlake(vec2 m, float tile) { return texture2D(uWear, m / tile).b; }
vec3 wUnder(float k, float deep, float n) {
  vec3 a = k < 0.5 ? vec3(0.40, 0.39, 0.37) : k < 1.5 ? vec3(0.45, 0.35, 0.24) : k < 2.5 ? vec3(0.42, 0.21, 0.14) : k < 3.5 ? vec3(0.30, 0.13, 0.05) : vec3(0.43, 0.40, 0.36);
  vec3 b = k < 0.5 ? vec3(0.25, 0.22, 0.19) : k < 1.5 ? vec3(0.25, 0.18, 0.12) : k < 2.5 ? vec3(0.24, 0.12, 0.08) : k < 3.5 ? vec3(0.11, 0.05, 0.03) : vec3(0.26, 0.24, 0.21);
  return mix(a, b, deep) * (0.72 + 0.56 * n);
}
`;
export const WEAR_BUMP = /* glsl */`
vec3 wBump(vec3 eye, vec3 N, float h, float fd) {
  vec3 sx = dFdx(eye), sy = dFdy(eye), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); g *= min(1.0, 0.9 * abs(det) / max(length(g), 1e-20)); return normalize(abs(det) * N - g);
}
`;
export const WEAR_PIT = 'reflectedLight.indirectDiffuse *= 1.0 - 0.7 * wPit; reflectedLight.indirectSpecular *= 1.0 - wPit; reflectedLight.directSpecular *= 1.0 - wPit;';
export const WEAR_SUN = '\n#if NUM_DIR_LIGHTS > 0\nvec3 wSunW = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;\n#else\nvec3 wSunW = vec3(0.0, 1.0, 0.0);\n#endif\n'; // toward the sun, in the world (inside main)
export const ROAD_WEAR = TRENCH + /* glsl */`
vec4 wTr = vec4(0.0, 0.003, 0.0, 0.0); // the crack here (kTrench): how far off its middle, half its width, the way you look across it, the way to the sun across it
vec2 wEye = vec2(0.0), wSunS = vec2(0.0), wWallL = vec2(0.0); // across and along the street: the way you look (metres run for each metre down), the way to the sun; and what rCracks finds: how much of a crack's far wall shows, how sunlit it is
vec3 rWear(vec2 wp) { return vec3(smoothstep(0.3, 0.8, sFbm(wp * 0.012)), smoothstep(0.52, 0.6, sFbm(wp * 0.021 + 9.0)), smoothstep(0.42, 0.62, sFbm(wp * 0.017 + 23.0))); }
// a crack in section, d metres from its middle (signed), half as wide as w: walls falling 45 degrees to a dark floor, its shoulders rounded and ravelled
// over 3 cm; or, sealed, a low bead of tar. px: a pixel's width. x: open, y: tar, z: ravelled shoulder; s: the slope across it
vec2 rFar(float d, float w, float v, float sun) { // the far wall of a groove, seen along v: how high up it you look, and its sun
  float sv = v < 0.0 ? -1.0 : 1.0, deep = max(0.0, w - d * sv) / max(abs(v), 0.05); return vec2(exp(-deep / (w * 1.15 + 0.002)) * smoothstep(0.1, 0.5, abs(v)), clamp(-sv * sun, 0.0, 1.5));
}
vec3 rGroove(float d, float w, float seal, float px, out float s) {
  float a = abs(d), e = max(w, px * 0.75), k = clamp(w / e, 0.28, 1.0), sg = d < 0.0 ? -1.0 : 1.0, in1 = 1.0 - smoothstep(e * mix(0.6, 0.88, clamp(w / px - 1.0, 0.0, 1.0)), e * 1.06, a), sh = (1.0 - smoothstep(w, w + 0.03, a)) * (1.0 - in1);
  s = sg * k * k * mix(0.12 * in1 * smoothstep(0.0, w * 0.35, a) + 0.14 * sh, -0.16 * in1 * a / e, seal); return vec3(in1 * k * (1.0 - seal), in1 * k * seal, sh * (1.0 - seal) * k);
}
vec4 rCracks(vec2 wp, float ax, float al, float worn, vec3 w, out vec2 g, out float tone) {
  float fa = fwidth(al), fx = fwidth(ax), n1 = sVn(vec2(ax * 0.9, al * 0.35) + 31.0), n2 = sVn(vec2(ax * 2.7, al * 2.1) + 7.0), jag = wFlake(vec2(ax, al), 0.37) - 0.5, pop = smoothstep(0.86, 0.97, wFlake(vec2(al, ax), 1.9)), s1, s2;
  // across, every 8 to 14 m, where the winters pull it apart
  float id = floor(al / 11.0), h1 = sH11(id * 3.7 + 1.3), h2 = sH11(id * 5.1 + 8.9), h3 = sH11(id * 9.3 + 2.1), dA = al - (id + 0.25 + 0.5 * h1) * 11.0 - (n1 - 0.5) * 1.5 - (n2 - 0.5) * 0.28 - ax * (h3 - 0.5) * 0.12 + jag * 0.012;
  float onA = step(h2, 0.12 + 0.7 * worn) * (h3 < 0.3 ? step(0.0, ax) : h3 > 0.72 ? step(ax, 0.0) : 1.0);
  // along the seams between the paver's passes, for a stretch and then not
  float k = floor(ax / 3.5 + 0.5), hk = sH11(k * 7.7 + floor(al / 90.0) * 1.9), dL = ax - k * 3.5 - (sVn(vec2(al * 0.4, k * 9.0)) - 0.5) * 0.45 - (n2 - 0.5) * 0.12 + jag * 0.012, onL = smoothstep(0.42, 0.5, sVn(vec2(al * 0.07, k * 5.3 + 2.0)) * 0.7 + worn * 0.35 + (hk - 0.5) * 0.3);
  float seal = step(0.42, sH11(id * 2.3 + floor(sVn(wp * 0.01) * 6.0))), open = 0.7 + 0.9 * jag + 1.6 * pop, wA = mix((0.0095 + 0.013 * n2) * open, 0.03 + 0.016 * n1, seal), wL = mix((0.0085 + 0.011 * n2) * open, 0.027 + 0.015 * n1, step(0.5, w.y));
  vec3 A = rGroove(dA, max(wA, 0.003), seal, fa, s1) * onA, L = rGroove(dL, max(wL, 0.003), step(0.5, w.y), fx, s2) * onL;
  { vec2 fA = rFar(dA, max(wA, 0.003), wEye.y, wSunS.y), fL = rFar(dL, max(wL, 0.003), wEye.x, wSunS.x); wWallL = A.x > L.x ? fA : fL; wTr = A.x > L.x ? vec4(dA, max(wA, 0.003), wEye.y, wSunS.y) : vec4(dL, max(wL, 0.003), wEye.x, wSunS.x); }
  float grime = max((1.0 - smoothstep(wA, wA + 0.16, abs(dA))) * onA * (1.0 - seal), (1.0 - smoothstep(wL, wL + 0.13, abs(dL))) * onL * (1.0 - step(0.5, w.y)));
  g = vec2(s2 * onL, s1 * onA); float sh = max(A.z, L.z); tone = (1.0 - 0.24 * grime) * (1.0 + 0.16 * sh * (0.4 + wFlake(vec2(ax, al), 0.21))); { float kn = wFlake(wp + 0.37, 0.083), nr = 1.0 - smoothstep(0.005, 0.02, max(fa, fx)); tone *= mix(1.0, kLip(dA, max(wA, 0.003), wSunS.y, kn), onA * (1.0 - seal) * nr) * mix(1.0, kLip(dL, max(wL, 0.003), wSunS.x, kn), onL * (1.0 - step(0.5, w.y)) * nr); }
  // the wheel paths of a worn street break into plates
  float wheel = 1.0 - smoothstep(0.25, 0.6, abs(abs(fract(ax / 3.5) - 0.5) - 0.26) * 3.5), plates = wCraze(mat2(0.94, 0.34, -0.34, 0.94) * wp, 2.6, wheel * smoothstep(0.5, 0.75, sFbm(vec2(al * 0.045, k * 3.1) + 5.0)) * worn).x;
  return vec4(max(A.x, L.x), max(A.y, L.y), grime, plates);
}
void rLook(float ax, float al, vec3 wpos, vec3 eye, vec3 sun) { // fills wEye and wSunS
  vec3 px = dFdx(wpos), py = dFdy(wpos), n = cross(px, py); float nn = max(dot(n, n), 1e-20); vec3 a = cross(py, n), b = cross(n, px), gx = (dFdx(ax) * a + dFdy(ax) * b) / nn, gl = (dFdx(al) * a + dFdy(al) * b) / nn, V = wpos - eye; float dn = max(abs(V.y), 0.05 * length(V)), sn = max(sun.y, 0.12);
  wEye = vec2(dot(gx, vec3(V.x, 0.0, V.z)), dot(gl, vec3(V.x, 0.0, V.z))) / dn; wSunS = vec2(dot(gx, vec3(sun.x, 0.0, sun.z)), dot(gl, vec3(sun.x, 0.0, sun.z))) / sn;
}
vec3 rSlope(vec2 g, float ax, float al, vec3 wpos) { // (the way ax and al run, in the world, from how they change over the screen)
  vec3 px = dFdx(wpos), py = dFdy(wpos); vec2 u = vec2(dFdx(ax), dFdy(ax)), v = vec2(dFdx(al), dFdy(al)); float det = u.x * v.y - u.y * v.x; if (abs(det) < 1e-12) return vec3(0.0);
  return -(g.x * (px * v.y - py * v.x) + g.y * (py * u.x - px * u.y)) / det;
}
`;
const W = 1, B = 2, M = 3, C = 4;
export const UNDER = { siding_weathered: W, siding_lap: W, siding_board_batten: W, siding_shiplap_wood: W, wood_fence_cedar: W, trim_paint: W, cedar: W, planks_brown: W, planks_black: W, planks_peeling: W,
  brick: B, brick_painted: B, brick_tan: B, brick_painted_white: B, brick_mixed: B, brick_wash: B, brick_buff: B, brick_thin: B, metal_wall: M, metal_corrugated: M, garage_door_panels: M, metal_galvanized: M, metal_box: M, metal_rust: M,
  tiltup: C, cmu_painted: C, cmu_split_face: C, concrete_panel: C, concrete_smooth: C, concrete_board: C, block_slump: C, stone_ledgestone: C, stone_river_rock: C, stone_dry: C, stone_sand: C, panel_smooth: C };
