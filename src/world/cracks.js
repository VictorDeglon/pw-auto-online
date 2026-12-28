// An open crack as what it is: a V-shaped trench, looked into from where you stand. The line of sight is followed down to the wall or the floor it meets, that spot gets the sun if the sun
// gets down there, and as much sky as it can see; so the far wall shows, one side is lit and the other isn't, and it all shifts as you walk past. For any shader that knows how far it is
// from a crack's middle (src/world/wear.js's roads, src/world/towns/coast/slabs.js's walks).
//   kTrench(d, w, v, su, n, c, dirt)  the colour in there. d: metres from its middle, signed; w: half its width; v: how far the line of sight runs across it (along d's sign) for each
//                                     metre down; su: how far the way to the sun runs across it for each metre up; n: a grain, 0..1; c: the slab's own colour; dirt: what lies at the bottom
//   kTrenchD(d, w, D, f, ...)          the same with its depth D given, and f: how much of the wall's own colour the dirt has left (1: a fresh break; a walk's joint: a third, but for its top as you stand over it)
//   kLip(d, w, su, n)                 what its broken, rounded edges do to the light beside it: times this
export const TRENCH = /* glsl */`
vec3 kTrenchD(float d, float w, float D, float f, float v, float su, float n, vec3 c, vec3 dirt) {
  float m = 0.7 * w / D, sv = v < 0.0 ? -1.0 : 1.0, a = abs(v); d = clamp(d, -0.96 * w, 0.96 * w); v = sv * min(a, 12.0);
  float yF = (w - d * sv) / (a + m), yN = a < m ? (w + d * sv) / (m - a) : 1e3, y = min(min(yF, yN), D), side = yF <= yN ? sv : -sv, wall = y < D * 0.999 ? 1.0 : 0.0, x = d + v * y;
  y *= 0.86 + 0.28 * n; float sun = 1.0 - smoothstep(0.75 * w, 1.15 * w, abs(x + su * y)), nl = mix(1.0, max(0.0, m - side * su) / sqrt(1.0 + m * m), wall), sky = w / sqrt(w * w + 1.1 * y * y);
  vec3 mat = mix(dirt * (0.55 + 0.9 * n), mix(c * vec3(0.8, 0.73, 0.64) * mix(f, 1.0, exp(-y / 0.012) * (1.0 - smoothstep(0.5, 1.6, a))), dirt * (0.4 + 0.6 * f), 0.75 * smoothstep(0.1, 0.8, y / D)) * (0.5 + 0.8 * n), wall) * (1.0 - 0.55 * smoothstep(0.0, 0.7 * D, y));
  return mat * min(0.30 * sky + 0.72 * sun * min(nl, 1.25), 1.35);
}
vec3 kTrench(float d, float w, float v, float su, float n, vec3 c, vec3 dirt) { return kTrenchD(d, w, clamp(w * 2.7, 0.006, 0.05), 1.0, v, su, n, c, dirt); }
float kLip(float d, float w, float su, float n) {
  float b = 0.005 + 0.022 * n * n + 0.35 * w, k = clamp(1.0 - (abs(d) - w) / b, 0.0, 1.0), s = -(d < 0.0 ? -1.0 : 1.0) * clamp(su, -1.4, 1.4); // (the edge leans into the crack: the side across from the sun catches it, the near one turns away)
  return 1.0 + k * (s > 0.0 ? 0.42 * s : 0.5 * s) - 0.08 * k;
}
`;
