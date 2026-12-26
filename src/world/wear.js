// Wear, the same for every surface: cracks that are open and dark, crazing, edges knocked back to what's underneath, dirt
// where water leaves it. All of it is read from one map (assets/pbr/wear.webp, drawn by tools/textures/wear.mjs), so it
// costs a texture read or two, and it fades with distance by itself.
//   WEAR            GLSL: put it in the fragment shader's head; the material needs the uniform uWear (S.T.wear.c)
//     wCrack(m, tile, amt)   m: metres on the surface; amt 0..1: how much of it has cracked. x: the open crack, y: the dirt round it
//     wCraze(m, tile, amt)   the same for small plates
//     wFlake(m, tile)        0..1, evenly spread: chip where it's under the share you want gone
//     wUnder(k, deep, n)     what a chip shows: k 0 stucco (scratch coat, then brown coat), 1 wood, 2 brick or block, 3 metal
//                            (rust), 4 concrete (its aggregate); deep 0..1; n: grain
//   WEAR_BUMP       GLSL: wBump(-vViewPosition, normal, h, faceDirection) h: metres, negative is a hole. Real depth, close up
// What each wall layer is made of under its paint: UNDER (src/world/wallarr.js packs it with the layer).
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
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g);
}
`;
const W = 1, B = 2, M = 3, C = 4;
export const UNDER = { siding_weathered: W, siding_lap: W, siding_board_batten: W, siding_shiplap_wood: W, wood_fence_cedar: W, trim_paint: W, cedar: W, planks_brown: W, planks_black: W, planks_peeling: W,
  brick: B, brick_painted: B, brick_tan: B, brick_painted_white: B, brick_mixed: B, brick_wash: B, brick_buff: B, brick_thin: B, metal_wall: M, metal_corrugated: M, garage_door_panels: M, metal_galvanized: M, metal_box: M, metal_rust: M,
  tiltup: C, cmu_painted: C, cmu_split_face: C, concrete_panel: C, concrete_smooth: C, concrete_board: C, block_slump: C, stone_ledgestone: C, stone_river_rock: C, stone_dry: C, stone_sand: C, panel_smooth: C };
