// The ground of the hide and seek streets, painted by where it lies in the grid (defs.js HS): no picture of it, so it is as sharp under your feet as from the roof.
//   the street     asphalt of different ages lane by lane, joints and cracks run with tar, trenches and squares filled again, wheel tracks, oil, manholes, a concrete gutter with its drains, worn paint
//   the sidewalk   concrete poured in squares, some newer, gum and stains on them, a kerb with its paint (red by the corners, yellow and green where goods come and people stop), yellow bumps at the crossings
//   the blocks     parking lots, alleys, the parks' grass and paths, the plaza's paving
// Everything in the arena's own metres (land.js says why).
//   cityGround({ group, T, holes, kinds, spots })   T: the scans (setkit.js); kinds: 'bx,bz' -> what the block is; spots: trees' rings and the like in the parks: [x, z, r]
import { ctx } from '../../ctx.js';
import { DEFS } from '../defs.js';
import { NOISE } from '../land.js';

const H = DEFS.HS, HW = H.hw, K = DEFS.KERB, S0 = DEFS.hsStreet(0), S1 = DEFS.hsStreet(H.n - 1), P = H.pitch, SPAN = 700, NB = H.n - 1;
export const CODE = { city: 0, park: 1, lot: 2, plaza: 3, tower: 4 };

const COMMON = /* glsl */`
uniform sampler2D tA, tO, tN, tW, tC, tCn, tS; float gRo = 0.9; vec2 gNo = vec2(0.0);
float line1(float d, float w, float p) { return (1.0 - smoothstep(w - p * 0.5, w + p * 0.5 + 0.003, abs(d))) * min(1.0, 2.0 * w / p + 0.15); }
float band(float x, float a, float b, float p) { return smoothstep(a - p * 0.5, a + p * 0.5 + 1e-4, x) - smoothstep(b - p * 0.5, b + p * 0.5 + 1e-4, x); }
// asphalt, stone by stone: age 0 this spring's, 1 as old as the street
vec3 asphalt(vec2 w, float age, float near, float n2, out float stone) { vec2 t2 = TURN * w, g1 = w / 4.6, g2 = t2 / 4.3 + 0.4; float gm = smoothstep(0.38, 0.62, vn(w * 0.27));
  vec3 sa = mix(texture2D(tA, vec2(0.2 + 0.36 * abs(fract(g1.x) * 2.0 - 1.0), g1.y * 0.76)).rgb, texture2D(tA, vec2(0.2 + 0.36 * abs(fract(g2.x) * 2.0 - 1.0), g2.y * 0.76)).rgb, gm), so = mix(texture2D(tO, w / 6.1).rgb, texture2D(tO, t2 / 7.3 + 0.31).rgb, gm);
  stone = clamp(lum(sa) / 0.112 - 1.0, -1.0, 2.0) * near; return mix(vec3(0.060, 0.061, 0.064), so * vec3(0.585, 0.605, 0.63), age) * (1.0 + 0.55 * stone) * (0.88 + 0.24 * n2); }
float cracks(vec2 w, float age, float n2, float near, out float run) { vec3 k1 = texture2D(tW, w / 5.3).rgb, k2 = texture2D(tW, (TURN * w) / 8.5 + 0.2).rgb; run = smoothstep(0.80, 0.90, k2.g) * smoothstep(0.42, 0.58, vn(w * 0.05 + 80.0)) * smoothstep(0.35, 0.7, age); return smoothstep(0.62, 0.9, k1.g) * smoothstep(0.55, 0.9, age + (n2 - 0.5) * 0.7) * (0.4 + 0.6 * near); }
const float TAR = 0.013;
vec3 castC(vec2 u) { vec3 t = texture2D(tC, u).rgb / 0.0885; return mix(vec3(1.0), mix(vec3(lum(t)), t, 0.6), 0.75) * 0.42; }
`;
const STREET = /* glsl */`{
  vec2 p = vP.xz, si = clamp(floor((p + ${(-S0).toFixed(1)}) / ${P.toFixed(1)} + 0.5), 0.0, ${NB.toFixed(1)}), d = p - (si * ${P.toFixed(1)} - ${(-S0).toFixed(1)}), ad = abs(d), fw = max(fwidth(p), vec2(1e-4)), qc = ${(HW + 4.5).toFixed(1)} - ad;
  bool ns = ad.x < ad.y; float dz = length(vViewPosition), near = 1.0 - smoothstep(22.0, 90.0, dz), u = ns ? d.x : d.y, v = ns ? p.y : p.x, al = ns ? d.y : d.x, au = abs(u), aa = abs(al), pu = ns ? fw.x : fw.y, pv = ns ? fw.y : fw.x, sid = ns ? si.x : si.y + 10.0;
  float J = max(ad.x, ad.y) < ${HW.toFixed(1)} ? 1.0 : 0.0, sd = qc.x > 0.0 && qc.y > 0.0 ? length(qc) - 4.5 : ${HW.toFixed(1)} - min(ad.x, ad.y), n2 = fb(p * 0.11), n3 = fb(p * 0.8 + 3.0), way = ns ? -sign(u) : sign(u); // way: which way along v the cars go on this side
  float blk = floor((v + ${(-S0).toFixed(1)}) / ${P.toFixed(1)}), st = floor((v + sid * 17.0) / 46.7), lane = floor((clamp(u, -12.99, 12.99) + 15.0) / 5.0), hL = h21(vec2(st, lane + sid * 9.0)), hB = h21(vec2(blk, sid + 40.0)), hA = h21(vec2(st, sid + 60.0));
  // how old: whole blocks laid anew, single lanes, the junctions on their own
  float age = J > 0.5 ? 0.35 + 0.6 * h21(si + 5.0) : hB > 0.74 ? 0.16 + 0.12 * hL : 0.42 + 0.5 * hA; if (J < 0.5 && hL > 0.8) age = 0.12 + 0.2 * hA; age = clamp(age + (n2 - 0.5) * 0.12, 0.05, 1.0);
  float stone, run, tar = 0.0, ro = 0.93 - 0.05 * (1.0 - age); vec3 c = asphalt(p, age, near, n2, stone);
  float wear = (1.0 - J) * step(au, 10.0), lu = abs(abs(au - 5.0) - 2.5), trk = exp(-pow(lu - 0.82, 2.0) * 9.0) * wear; // how far from the middle of a lane; where the wheels go
  // the joints between lanes, tar poured over the old ones by hand; where one stretch ends
  { float wob = (vn(vec2(v * 0.9, lane)) - 0.5) * 0.05, j = min(min(au, abs(au - 5.0)), abs(au - 10.0)); c *= 1.0 - 0.45 * (1.0 - J) * (1.0 - smoothstep(0.012, 0.012 + pu, j)) * min(1.0, 0.03 / pu + 0.2);
    float pour = step(0.5, h21(vec2(st, floor(u / 5.0 + 0.5) + 30.0))) * smoothstep(0.35, 0.6, age); tar = max(tar, 0.85 * (1.0 - J) * pour * smoothstep(0.3, 0.5, vn(vec2(v * 0.13, lane + 3.0))) * line1(j + wob, 0.028, pu)); float e = abs(fract((v + sid * 17.0) / 46.7 + 0.5) - 0.5) * 46.7; tar = max(tar, 0.8 * (1.0 - J) * line1(e + (n3 - 0.5) * 0.08, 0.04, pv)); }
  // trenches dug across for pipes, squares dug for valves, all filled again
  { float cl = 23.0, k = floor((v + sid * 7.0) / cl), f = fract((v + sid * 7.0) / cl) * cl, h1 = h21(vec2(k, sid + 71.0)), h2 = h21(vec2(k, sid + 37.0)); float x0 = -13.0 + 13.0 * step(0.5, h2), x1 = x0 + 13.0 * (1.0 + step(0.78, h2)), y0 = 3.0 + 12.0 * h1, y1 = y0 + 0.7 + 0.9 * h2; if (h1 > 0.80) { x0 = floor(h2 * 5.0) * 4.2 - 9.5; x1 = x0 + 1.6 + 2.2 * h2; y1 = y0 + 1.6 + 5.0 * fract(h2 * 7.0); }
    if ((h1 < 0.26 || h1 > 0.80) && J < 0.5) { vec2 e = min(vec2(u - x0, f - y0), vec2(x1 - u, y1 - f)) + (n3 - 0.5) * 0.05; float m = min(e.x, e.y), in1 = smoothstep(-pv, pv, m); vec3 fresh = mix(vec3(0.047, 0.047, 0.049), vec3(0.09, 0.088, 0.085), fract(h1 * 13.0)) * (1.0 + 0.6 * stone) * (0.85 + 0.3 * n3); c = mix(c, fresh, in1); age = mix(age, 0.15, in1); tar = max(tar, 0.75 * line1(m - 0.01, 0.026, pv) * smoothstep(0.25, 0.45, vn(p * 0.7 + 30.0))); } }
  if (J > 0.5) { vec2 q = d / 6.5, ci = floor(q) + si * 5.0, f = fract(q) * 6.5; float h1 = h21(ci + 11.0); if (h1 > 0.78) { vec2 lo = vec2(0.4 + h1, 0.8), e = min(f - lo, vec2(2.4 + 3.0 * fract(h1 * 9.0), 5.4) - f) + (n3 - 0.5) * 0.05; float m = min(e.x, e.y), in1 = smoothstep(-pu, pu, m); c = mix(c, vec3(0.058, 0.057, 0.058) * (1.0 + 0.6 * stone) * (0.85 + 0.3 * n3), in1); age = mix(age, 0.15, in1); tar = max(tar, 0.7 * line1(m, 0.025, pu)); } }
  c *= 1.0 - 0.42 * cracks(p, age, n2, near, run); tar = max(tar, run * 0.75);
  // tyres: two tracks polished dark in every lane, oil dripped between them, thickest where they wait; turning ones all over the junctions
  float wait1 = smoothstep(60.0, 19.0, aa) * step(way * al, 0.0), str = vn(vec2(u * 7.0, v * 0.05)) * 0.6 + vn(vec2(u * 19.0, v * 0.13)) * 0.4; float rub = trk * (0.26 + 0.34 * wait1) * (0.5 + st * 0.0 + str) + J * 0.22 * (0.5 + str) + exp(-lu * lu * 9.0) * wear * (0.10 + 0.42 * wait1) * (0.4 + 0.9 * vn(vec2(u * 3.0, v * 0.4)));
  { float q = abs(length(ad - 13.0 - 4.5 * 0.0 - vec2(6.5)) - 13.5); rub += 0.22 * J * exp(-q * q * 5.0) * (0.4 + str); } c = mix(c, vec3(0.0175) * (1.0 + 0.5 * stone), clamp(rub, 0.0, 0.8)); ro -= 0.12 * rub;
  // the parking lanes: what stands there drips
  if (au > 10.0 && J < 0.5) { vec2 q = vec2(v / 6.7, step(0.0, u) + sid), f = vec2(fract(q.x) - 0.5, 0.0) * 6.7; float h = h21(vec2(floor(q.x), q.y + 90.0)), r = length(vec2(f.x - (h - 0.5) * 1.6 - 1.2 * way, au - 11.5 - (h - 0.5) * 0.5) * vec2(1.0, 1.25)) + (n3 - 0.5) * 0.45; float oil = smoothstep(0.62, 0.12, r) * step(0.3, h); c = mix(c, vec3(0.016, 0.015, 0.014), 0.75 * oil); ro -= 0.10 * oil; }
  // lids: a storm drain's, a gas valve's, in the asphalt with a ring of newer stuff round them
  if (dz < 80.0 && J < 0.5) { float k = floor((v + sid * 11.0) / 31.0), h = h21(vec2(k, sid + 130.0)), h2 = fract(h * 17.0); vec2 q = vec2(u - (floor(h2 * 4.0) * 5.0 - 7.5 + 1.7 * (h - 0.5)), fract((v + sid * 11.0) / 31.0) * 31.0 - 6.0 - 19.0 * h); float r = length(q), big = step(0.35, h2), R = mix(0.12, 0.34, big), pr = pu + 0.004;
    if (r < 1.4) { c = mix(c, vec3(0.052) * (1.0 + 0.5 * stone), 0.8 * smoothstep(R + 0.42, R + 0.36, r + (n3 - 0.5) * 0.1)); float lid = smoothstep(R + pr, R - pr, r), ribs = smoothstep(0.25, 0.6, abs(sin(q.x * 62.0)) * abs(sin(q.y * 62.0))) * (1.0 - smoothstep(0.004, 0.02, pr)); vec3 iron = mix(vec3(0.075, 0.062, 0.052), vec3(0.15, 0.14, 0.135), ribs) * (0.7 + 0.6 * n3); c = mix(c, iron, lid); c *= 1.0 - 0.75 * line1(r - R - 0.012, 0.012, pr); ro = mix(ro, 0.62, lid * 0.6); tar *= 1.0 - lid; } }
  // ---- the paint, gone from the tops of the stones first and where the tyres run
  float pt = 0.0, yl = 0.0; { float open1 = step(18.4, aa) * (1.0 - J);
    yl = line1(au - 0.17, 0.055, pu) * open1; pt = line1(au - 5.0, 0.055, pu) * open1 * max(step(aa, 33.0), band(fract(v / 12.0) * 12.0, 1.0, 4.0, pv)); // the middle; the lanes: dashes, one line where you must keep yours
    pt = max(pt, open1 * step(25.0, aa) * step(aa, 66.0) * max(line1(abs(fract(v / 6.7) - 0.5) * 6.7, 0.05, pv) * band(au, 10.35, 12.35, pu), line1(au - 10.4, 0.05, pu) * step(abs(fract(v / 6.7) - 0.5) * 6.7, 0.45))); // where to park
    pt = max(pt, (1.0 - J) * band(aa, 17.85, 18.35, pv) * step(way * al, 0.0) * step(au, 10.0) * step(0.3, au)); // stop here
    pt = max(pt, (1.0 - J) * band(aa, 13.35, 16.65, pv) * band(fract(u / 1.2 + 0.5) * 1.2, 0.3, 0.9, pu) * step(au, 12.2)); // cross here
    float gone = 0.14 + 0.42 * smoothstep(0.35, 0.7, n3) + 0.55 * clamp(trk * 0.9 + rub * 0.7, 0.0, 1.0) + 0.25 * (h21(vec2(blk, sid + 7.0)) - 0.4), keep = mix(1.0 - 0.55 * gone, smoothstep(gone - 0.12, gone + 0.1, 0.62 - 0.3 * stone + 0.35 * (vn(p * 23.0) - 0.5)), near);
    float dirty = 1.0 - 0.35 * clamp(rub, 0.0, 1.0); c = mix(c, vec3(0.56, 0.55, 0.51) * (0.84 + 0.22 * n3) * dirty, pt * keep * (1.0 - tar)); c = mix(c, vec3(0.60, 0.345, 0.045) * (0.84 + 0.22 * n3) * dirty, yl * keep * (1.0 - tar)); ro = mix(ro, 0.72, max(pt, yl) * keep); }
  // ---- the gutter: a strip of concrete that carries the water, dark with what it brings; a grate before each corner
  { float g = smoothstep(0.60 + pu, 0.60 - pu, sd), run2 = ns || J > 0.5 ? p.y : p.x, jt = abs(fract(run2 / 3.0) - 0.5) * 3.0; vec3 con = castC(p / 2.3) * vec3(0.62, 0.59, 0.54); con *= 1.0 - 0.6 * line1(jt, 0.008, pv); float mud = smoothstep(0.62, 0.0, sd + (n3 - 0.5) * 0.35); con = mix(con, vec3(0.085, 0.072, 0.056), mud * 0.62); c = mix(c, con, g); tar *= 1.0 - g; ro = mix(ro, 0.9, g); c *= 1.0 - 0.7 * line1(sd - 0.6, 0.010, pu);
    float lit = smoothstep(0.76, 0.84, vn(p * 9.0) * 0.55 + vn(p * 23.0) * 0.35 + 0.22 * mud) * mud * step(dz, 40.0); c = mix(c, mix(vec3(0.20, 0.13, 0.06), vec3(0.33, 0.27, 0.16), h21(floor(p * 23.0))), lit * 0.8);
    vec2 q = vec2(aa - 21.0, au - 12.62); if (J < 0.5 && abs(q.x) < 0.55 && abs(q.y) < 0.32 && way * al < 0.0) { float b = smoothstep(0.2, 0.45, abs(fract(q.x / 0.075) - 0.5) * 2.0 - 0.1); c = mix(vec3(0.012), vec3(0.11, 0.095, 0.08), mix(b, 0.55, smoothstep(0.02, 0.06, pv))); if (abs(q.x) > 0.5 || abs(q.y) > 0.27) c = vec3(0.10, 0.085, 0.07); } }
  { float du = smoothstep(0.42, 0.78, n2) * 0.35; c = mix(c, c * vec3(1.12, 1.03, 0.9), du); } c = mix(c, vec3(TAR, TAR * 0.95, TAR * 0.95), tar * 0.9); ro = mix(ro, 0.74, tar);
  diffuseColor.rgb = c; gRo = clamp(ro, 0.7, 1.0); if (near > 0.0) gNo = (texture2D(tN, p / 3.1).xy * 2.0 - 1.0) * 1.1 * near * (1.0 - 0.75 * tar) * (1.0 - 0.3 * clamp(rub, 0.0, 1.0));
}`;
const WALK = /* glsl */`{
  vec2 p = vP.xz, si = clamp(floor((p + ${(-S0).toFixed(1)}) / ${P.toFixed(1)} + 0.5), 0.0, ${NB.toFixed(1)}), d = p - (si * ${P.toFixed(1)} - ${(-S0).toFixed(1)}), ad = abs(d), fw = max(fwidth(p), vec2(1e-4)), qc = ${(HW + 4.5).toFixed(1)} - ad;
  bool ns = ad.x < ad.y; float px = max(fw.x, fw.y), dz = length(vViewPosition), near = 1.0 - smoothstep(18.0, 70.0, dz), dep = -(qc.x > 0.0 && qc.y > 0.0 ? length(qc) - 4.5 : ${HW.toFixed(1)} - min(ad.x, ad.y)), al = max(ad.x, ad.y), run = ns ? p.y : p.x, n2 = fb(p * 0.13 + 9.0), n3 = fb(p * 0.9 + 1.0), n4 = vn(p * 11.0);
  vec2 bi = floor((p + ${(-S0).toFixed(1)}) / ${P.toFixed(1)}), q = p - ((bi + 0.5) * ${P.toFixed(1)} - ${(-S0).toFixed(1)}), aq = abs(q); bool inside = bi.x > -0.5 && bi.y > -0.5 && bi.x < ${(NB - 0.5).toFixed(1)} && bi.y < ${(NB - 0.5).toFixed(1)}; int kind = inside ? int(uKind[int(bi.y) * ${NB} + int(bi.x)] + 0.5) : 0;
  vec3 con = castC(p / 2.6), c; float ro = 0.93, rel = 0.6; float side = ns ? sign(d.x) + si.x * 3.0 : sign(d.y) + si.y * 3.0 + 40.0, zone = h21(vec2(floor((run + ${(-S0).toFixed(1)}) / ${P.toFixed(1)}), side + 9.0)); bool corner = max(qc.x, qc.y) > 0.0 && min(qc.x, qc.y) > 0.0;
  float cross1 = corner && (abs(ad.x - 15.0) < 1.0 || abs(ad.y - 15.0) < 1.0) ? 1.0 : 0.0;
  float edge = kind == 0 ? 6.05 : 4.0;
  if (vNy < 0.5 || dep < 0.17) { // the kerb: poured with the gutter, chipped by wheels, its paint worn to the concrete
    float jt = abs(fract(run / 3.0) - 0.5) * 3.0, low = clamp(vP.y / ${K.toFixed(2)}, 0.0, 1.0); c = con * vec3(0.80, 0.77, 0.71) * (0.82 + 0.3 * n3) * (1.0 - 0.6 * line1(jt, 0.008, px)); vec3 col = vec3(0.0); float on = 0.0;
    if (al < ${(HW + 11).toFixed(1)} && cross1 < 0.5) { col = vec3(0.42, 0.045, 0.03); on = 1.0; } else if (al > 26.0 && al < 40.0 && zone < 0.24) { col = vec3(0.60, 0.36, 0.04); on = 1.0; } else if (al > 26.0 && al < 36.0 && zone > 0.86) { col = vec3(0.06, 0.26, 0.10); on = 1.0; } else if (al > 26.0 && al < 38.0 && zone > 0.72 && zone < 0.8) { col = vec3(0.60, 0.59, 0.55); on = 1.0; }
    float gone = smoothstep(0.48, 0.62, 0.55 * n3 + 0.32 * n4 + 0.16 * (1.0 - low)); c = mix(c, col * (0.8 + 0.35 * n3), on * (1.0 - gone * 0.9)); float sc = smoothstep(0.55, 0.75, vn(vec2(run * 0.7, 3.0 + side))) * smoothstep(0.35, 0.7, vn(vec2(run * 7.0, low * 3.0))) * step(vNy, 0.5); c = mix(c, vec3(0.045), sc * 0.7); c = mix(c, vec3(0.075, 0.064, 0.05), (vNy < 0.5 ? (1.0 - low) * 0.6 : 0.12) + 0.0); ro = 0.85;
  } else if (dep < edge || !inside) { // the sidewalk, right up to the walls
    bvec2 e = lessThan(ad, vec2(17.0)); vec2 g = vec2(e.x ? (ad.x - 13.17) / 1.277 : p.x / 1.5, e.y ? (ad.y - 13.17) / 1.277 : p.y / 1.5), cs = vec2(e.x ? 1.277 : 1.5, e.y ? 1.277 : 1.5), id = floor(g) + si * 31.0 + sign(d) * 7.0, f = (0.5 - abs(fract(g) - 0.5)) * cs; float j = min(f.x, f.y), h = h21(id + 3.0), pour = h21(floor(id / vec2(3.0, 4.0)) + 60.0);
    float lap = pour > 0.86 ? 1.0 : 0.0; c = con * mix(vec3(0.72, 0.69, 0.63), vec3(0.92, 0.89, 0.83), lap) * (0.90 + 0.18 * h) * (0.86 + 0.28 * n2); vec3 st = texture2D(tS, p / 4.3 + h * 0.0).rgb; c *= mix(vec3(1.0), mix(vec3(lum(st)), st, 0.4) / max(lum(textureLod(tS, vec2(0.5), 12.0).rgb), 0.05), 0.40 * (1.0 - lap)); c *= 1.0 + 0.10 * line1(j - 0.035, 0.022, px); c *= 1.0 - 0.62 * line1(j, 0.008, px); // a tooled edge, the joint
    float gum = 0.0; if (dz < 24.0) { vec2 w = p / 0.31, w0 = floor(w); float hh = h21(w0 + 77.0); vec2 o = vec2(h21(w0 + 5.0), h21(w0 + 15.0)) * 0.7 + 0.15; float r = length((fract(w) - o) * vec2(1.0, 0.8 + 0.4 * hh)) * 0.31; gum = step(0.72, hh) * smoothstep(0.011 + 0.014 * fract(hh * 31.0) + px, 0.008 + 0.012 * fract(hh * 31.0), r) * (1.0 - smoothstep(12.0, 24.0, dz)); } c = mix(c, vec3(0.055, 0.052, 0.05), gum * 0.8);
    float k = smoothstep(0.80, 0.93, texture2D(tW, p / 6.7 + 0.13).g) * step(0.45, h) * (1.0 - lap); c *= 1.0 - 0.65 * k; float spill = smoothstep(0.62, 0.80, vn(p * 0.55 + 21.0) * 0.7 + vn(p * 1.9) * 0.3); c = mix(c, c * vec3(0.52, 0.48, 0.44), spill * 0.6);
    c = mix(c, vec3(0.10, 0.088, 0.07), 0.38 * smoothstep(edge - (kind == 0 ? 2.2 : 0.9), edge, dep + (n3 - 0.5) * 0.9) + 0.25 * smoothstep(0.7, 0.17, dep + (n3 - 0.5) * 0.3)); // dirt along the walls and behind the kerb
    vec2 dg = vec2(qc.x + qc.y, qc.x - qc.y) * 0.7071; if (corner && dg.x > 3.24 && dg.x < 4.15 && abs(dg.y) < 0.76) { vec2 dm = dg / 0.06, dv = fract(dm) - 0.5; float b = smoothstep(0.36, 0.22, length(dv)) * (1.0 - smoothstep(0.008, 0.03, px)); c = vec3(0.62, 0.40, 0.04) * (0.62 + 0.22 * b + 0.3 * n3) * (1.0 - 0.45 * smoothstep(0.5, 0.75, n3 * 0.6 + n4 * 0.4)); if (near > 0.0) gNo = dv * b * 1.6 * (1.0 - smoothstep(0.004, 0.02, px)); ro = 0.8; rel = 0.0; }
  } else if (kind == 3) { // the plaza: granite in rings round the fountain, brick laid between, joints full of sand
    float r = length(q), a = atan(q.y, q.x), ringw = 1.2, m = smoothstep(33.0 - px, 33.0 + px, r); vec2 g = vec2(r / 0.62, a * floor(r / 0.62 + 0.5) * 0.62 / 0.95), sz = vec2(0.62, 0.95); float dark = step(0.5, fract(r / 7.44 + 0.05)) ; if (r < 33.0) { g.y += 0.5 * mod(floor(g.x), 2.0); } else { g = q / vec2(0.62, 0.62); sz = vec2(0.62); vec2 c4 = abs(fract(q / 9.3 + 0.5) - 0.5) * 9.3; dark = step(min(c4.x, c4.y), 0.31); }
    vec2 id = floor(g), f = (0.5 - abs(fract(g) - 0.5)) * sz; float j = min(f.x, f.y), h = h21(id + 200.0), sp = vn(p * 95.0) * 0.6 + vn(p * 190.0) * 0.4; vec3 lite = vec3(0.43, 0.385, 0.32), dk = vec3(0.19, 0.175, 0.165), rose = vec3(0.36, 0.235, 0.18); float lp = r < 33.0 ? floor(mod(r / 7.44 + 0.05, 1.0) * 3.0) : (dark > 0.5 ? 1.0 : 0.0); c = lp < 0.5 ? lite : lp < 1.5 ? dk : rose; if (r >= 33.0 && dark < 0.5) c = mix(lite, rose, step(0.82, h));
    c *= (0.84 + 0.30 * h) * mix(1.0, 0.72 + 0.56 * sp, near) * (0.86 + 0.28 * n2); c = mix(c, vec3(0.16, 0.14, 0.11), line1(j, 0.006, px) * 0.8); c *= 1.0 - 0.35 * smoothstep(0.6, 0.85, vn(p * 0.5 + 60.0) * 0.6 + n3 * 0.4); c *= mix(1.0, castC(p / 3.1).r / 0.42, 0.35); ro = 0.8; rel = 0.25;
    float gum = 0.0; if (dz < 20.0) { vec2 w = p / 0.37, w0 = floor(w); float hh = h21(w0 + 177.0); gum = step(0.80, hh) * smoothstep(0.022, 0.012, length(fract(w) - vec2(h21(w0), h21(w0 + 9.0)) * 0.7 - 0.15) * 0.37); } c = mix(c, vec3(0.06), gum * 0.7);
  } else if (kind == 1) { // a park: grass that is not all green, paths of packed gravel, bare earth where people cut the corner
    float r = length(q), pathd = min(min(aq.x, aq.y) - 3.0, min(abs(r - 24.0) - 1.6, r - 9.0)) + (n3 - 0.5) * 0.10, path = smoothstep(0.02 + px, -0.02 - px, pathd); vec3 dg = texture2D(tG, p / 2.0).rgb * vec3(1.02, 0.93, 0.80) * (0.85 + 0.3 * n2);
    vec3 lw = mix(texture2D(tL, p / 1.6).rgb, texture2D(tL, (TURN * p) / 2.3 + 0.4).rgb, smoothstep(0.35, 0.65, vn(p * 0.4))); float dry = smoothstep(0.36, 0.74, fb(p * 0.09 + 31.0) * 0.72 + n3 * 0.28), bare = smoothstep(1.1, 0.0, pathd + (n3 - 0.5) * 1.5) * 0.75; for (int i = 0; i < ${'uSPOTN'}; i++) { vec3 s = uSpot[i]; if (abs(p.x - s.x) < 4.0 && abs(p.y - s.y) < 4.0) bare = max(bare, smoothstep(s.z + 0.35, s.z - 0.35, length(p - s.xy) + (n3 - 0.5) * 0.9)); }
    c = lw * vec3(0.62, 0.66, 0.46) * (0.84 + 0.32 * n2); c = mix(c, vec3(lum(lw)) * vec3(1.55, 1.24, 0.70), dry * 0.68); vec3 soil = texture2D(tG, p / 1.3 + 0.3).rgb * vec3(0.50, 0.41, 0.31); soil = mix(soil, vec3(0.055, 0.038, 0.024) * (0.6 + 1.1 * vn(p * 31.0)), 0.45); c = mix(c, soil, bare); c = mix(c, dg, path); c *= 1.0 - 0.45 * line1(pathd - 0.03, 0.05, px); c = mix(c, c * 0.72, smoothstep(0.62, 0.8, vn(p * 2.2)) * path * 0.5); ro = 0.97; rel = 0.8;
    if (dep < 4.28) { c = con * vec3(0.78, 0.74, 0.68) * (0.85 + 0.3 * n3); ro = 0.9; }
  } else { // a lot, or an alley and what lies under the buildings: old asphalt nobody looks after
    bool lot = kind == 2; float stone, run2, age = clamp((lot ? 0.55 : 0.8) + (n2 - 0.5) * 0.5, 0.1, 1.0); c = asphalt(p + 40.0, age, near, n2, stone); float tar = 0.0;
    { vec2 cl = vec2(9.0, 12.0), w = (p + 3.0) / cl, ci = floor(w), f = fract(w) * cl; float h1 = h21(ci + 300.0); if (h1 > 0.66) { vec2 e = min(f - vec2(1.0 + h1), vec2(4.0 + 3.0 * fract(h1 * 9.0), 3.0 + 7.0 * fract(h1 * 17.0)) - f) + (n3 - 0.5) * 0.12; float m = min(e.x, e.y), in1 = smoothstep(-px, px, m); c = mix(c, vec3(0.055, 0.054, 0.055) * (1.0 + 0.6 * stone), in1); age = mix(age, 0.15, in1); tar = 0.7 * line1(m, 0.03, px); } }
    c *= 1.0 - 0.5 * cracks(p + 11.0, age + 0.15, n2, near, run2); tar = max(tar, run2 * 0.8); float oil = smoothstep(0.66, 0.84, vn(p * 0.8 + 11.0) * 0.6 + vn(p * 2.3) * 0.4);
    if (lot) { float row = min(abs(aq.y - 44.0), abs(aq.y - 4.0) + step(8.0, aq.y) * 99.0), inrow = step(row, 2.75), su = fract((q.x + 49.0) / 3.4) - 0.5; oil = max(oil, smoothstep(0.8, 0.2, length(vec2(su * 3.4, row - 0.9)) + (n3 - 0.5) * 0.7) * inrow * step(0.35, h21(vec2(floor((q.x + 49.0) / 3.4), sign(q.y) * floor(aq.y / 10.0)))));
      float keep = smoothstep(0.30, 0.52, 0.85 - 0.55 * n3 - 0.28 * stone * near + 0.2 * (n4 - 0.5)) * 0.85, pt = line1((0.5 - abs(su)) * 3.4, 0.05, px) * inrow * step(aq.x, 50.8); pt = max(pt, line1(aq.y, 0.05, px) * step(aq.x, 50.8) * 0.0); if (dep < 4.3) { c = con * vec3(0.74, 0.70, 0.64) * (0.85 + 0.3 * n3); tar = 0.0; pt = 0.0; } c = mix(c, vec3(0.016), 0.6 * oil); c = mix(c, vec3(0.52, 0.51, 0.47), pt * keep);
      vec2 ar = vec2(abs(aq.y - 22.0), abs(fract(q.x / 18.0) - 0.5) * 18.0); if (aq.x < 45.0) { float sg = sign(q.y), ax = (fract(q.x / 18.0) - 0.5) * 18.0 * sg, a1 = max(band(ax, -1.4, 0.6, px) * step(ar.x, 0.09), step(ar.x, (1.5 - ax) * 0.42) * band(ax, 0.6, 1.5, px)); c = mix(c, vec3(0.52, 0.51, 0.47), a1 * keep); } }
    else { c = mix(c, vec3(0.018, 0.017, 0.015), 0.55 * oil); c *= 0.86; c = mix(c, vec3(0.11, 0.095, 0.075), 0.35 * smoothstep(0.45, 0.8, n3)); }
    c = mix(c, vec3(TAR), tar * 0.9); ro = 0.92 - 0.1 * oil; rel = 0.0; if (near > 0.0) gNo = (texture2D(tN, p / 3.1).xy * 2.0 - 1.0) * near;
  }
  diffuseColor.rgb = c; gRo = clamp(ro, 0.7, 1.0); if (rel > 0.0 && near > 0.0) gNo += (texture2D(tCn, p / 2.6).xy * 2.0 - 1.0) * rel * near;
}`;

function material(T, body, key, extra = {}, head = '', spots = 1) {
  const { THREE } = ctx, m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const U = { tA: { value: T.asphalt.c }, tO: { value: T.asphalt_old.c }, tN: { value: T.asphalt_old.n }, tW: { value: T.wear.c }, tC: { value: T.concrete.c }, tCn: { value: T.concrete.n }, tS: { value: T.concrete_stain.c }, ...extra };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying float vNy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNy = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying float vNy;\n${NOISE}\n${COMMON}\n${head}`).replace('#include <map_fragment>', body.replace('uSPOTN', String(spots))).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRo;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vNy > 0.5) normal = normalize(normal + mat3(viewMatrix) * vec3(gNo.x, 0.0, -gNo.y));'); };
  m.customProgramCacheKey = () => key + spots; return m;
}

export function cityGround({ group, T, holes, kinds, spots = [] }) {
  const { THREE } = ctx, add = (g, m) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; group.add(q); return q; }, ok = T && T.asphalt && T.wear && T.concrete_stain, plain = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.93 });
  // ---- the streets: one flat sheet under everything, with the garage's tunnels cut out
  { const sh = new THREE.Shape(); sh.moveTo(-SPAN, SPAN); sh.lineTo(SPAN, SPAN); sh.lineTo(SPAN, -SPAN); sh.lineTo(-SPAN, -SPAN); sh.closePath(); for (const h of holes) { const q = new THREE.Path(); h.forEach(([x, z], i) => i ? q.lineTo(x, -z) : q.moveTo(x, -z)); q.closePath(); sh.holes.push(q); }
    add(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), ok ? material(T, STREET, 'hs-street1') : plain(0x3c3e41)); }
  // ---- the blocks: each a slab with a kerb round it, run down where defs.js says
  const pos = [], nor = [], tri = (a, b, c, n) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; if (X * n[0] + Y * n[1] + Z * n[2] < 0) [b, c] = [c, b]; for (const q of [a, b, c]) { pos.push(...q); nor.push(...n); } }, quad = (a, b, c, d, n) => { tri(a, b, c, n); tri(a, c, d, n); };
  const RAD = 4.5, W = DEFS.hsWalk, low = (x, z, nx, nz) => W(x + nx * 0.7, z + nz * 0.7) < K * 0.8; // is the kerb down here?
  function slab(x0, z0, x1, z1, round) { // round: [NW, NE, SE, SW] corners to round; an edge past the city has no kerb
    const E = [], edge = (x, z, nx, nz, kerb) => E.push([x, z, nx, nz, kerb]), out = 600;
    const run = (ax, az, bx, bz, nx, nz) => { const L = Math.hypot(bx - ax, bz - az), kerb = !(Math.abs(ax) > out && Math.abs(bx) > out || Math.abs(az) > out && Math.abs(bz) > out), cut = [0, L]; if (kerb) { for (const d of DEFS.hsDrops) for (const v of nx ? [d[1], d[3]] : [d[0], d[2]]) for (const e of [-0.35, 0.35]) { const s = nx ? (v + e - az) * Math.sign(bz - az) : (v + e - ax) * Math.sign(bx - ax); if (s > 0 && s < L) cut.push(s); } } cut.sort((p, q) => p - q);
      for (const s of cut) edge(ax + (bx - ax) * s / L, az + (bz - az) * s / L, nx, nz, kerb); };
    const arc = (cx, cz, a0) => { for (let i = 1; i < 12; i++) { const a = a0 + i / 12 * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); edge(cx + c * RAD, cz + s * RAD, -c, -s, true); } }, r = round.map(k => k ? RAD : 0);
    run(x0 + r[0], z0, x1 - r[1], z0, 0, 1); if (r[1]) arc(x1 - RAD, z0 + RAD, -Math.PI / 2); run(x1, z0 + r[1], x1, z1 - r[2], -1, 0); if (r[2]) arc(x1 - RAD, z1 - RAD, 0); run(x1 - r[2], z1, x0 + r[3], z1, 0, -1); if (r[3]) arc(x0 + RAD, z1 - RAD, Math.PI / 2); run(x0, z1 - r[3], x0, z0 + r[0], 1, 0); if (r[0]) arc(x0 + RAD, z0 + RAD, Math.PI);
    const ring = E.map(([x, z, nx, nz, kerb]) => { if (!kerb) return [[x, 0, z], [x, K, z], [x, K, z], [x, K, z], nx, nz]; const dn = low(x, z, nx, nz), at = (q, y) => [x + nx * q, y, z + nz * q]; return [at(0, 0), at(0.02, dn ? 0.012 : K - 0.012), at(dn ? 0.2 : 0.035, dn ? K / 7 : K), at(1.4, K), nx, nz]; });
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; if (Math.hypot(a[0][0] - b[0][0], a[0][2] - b[0][2]) < 1e-3 && a[4] === b[4]) continue; const n = [-(a[4] + b[4]) / 2, 0.02, -(a[5] + b[5]) / 2]; quad(a[0], b[0], b[1], a[1], n); quad(a[1], b[1], b[2], a[2], [n[0] * 0.5, 0.8, n[2] * 0.5]); quad(a[2], b[2], b[3], a[3], [0, 1, 0]); }
    const F = THREE.ShapeUtils.triangulateShape(ring.map(q => new THREE.Vector2(q[3][0], q[3][2])).filter((q, i, A) => { const o = A[(i + 1) % A.length]; return Math.hypot(q.x - o.x, q.y - o.y) > 1e-3; }), []), V = ring.map(q => q[3]).filter((q, i, A) => { const o = A[(i + 1) % A.length]; return Math.hypot(q[0] - o[0], q[2] - o[2]) > 1e-3; }); for (const [a, b, c] of F) tri(V[a], V[b], V[c], [0, 1, 0]);
  }
  const mouth = 7.6, at = b => b < 0 ? -SPAN : DEFS.hsStreet(b) + HW, to = b => b >= NB ? SPAN : DEFS.hsStreet(b + 1) - HW;
  for (let bx = -1; bx <= NB; bx++) for (let bz = -1; bz <= NB; bz++) { const x0 = at(bx), x1 = to(bx), z0 = at(bz), z1 = to(bz), W0 = bx >= 0, E0 = bx < NB, N0 = bz >= 0, S2 = bz < NB, c = (x0 + x1) / 2;
    if (bz === NB && Math.abs(Math.abs(c) - P / 2) < 1) { slab(x0, z0, c - mouth, z1, [1, 0, 0, 0]); slab(c + mouth, z0, x1, z1, [0, 1, 0, 0]); continue; } // (the tunnels' mouths are down at the street's height)
    slab(x0, z0, x1, z1, [W0 && N0, E0 && N0, E0 && S2, W0 && S2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const code = new Float32Array(NB * NB); for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) code[bz * NB + bx] = CODE[kinds[bx + ',' + bz]] || 0;
  const sp = spots.length ? spots.map(s => new THREE.Vector3(...s)) : [new THREE.Vector3(1e6, 1e6, 0)];
  return add(g, ok ? material(T, WALK, 'hs-walk1', { uKind: { value: code }, uSpot: { value: sp }, tL: { value: (T.lawn || T.dg).c }, tG: { value: T.dg.c } }, `uniform float uKind[${NB * NB}]; uniform vec3 uSpot[${sp.length}]; uniform sampler2D tL, tG;`, sp.length) : plain(0xa7a39a));
}
