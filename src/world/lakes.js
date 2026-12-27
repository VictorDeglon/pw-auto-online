// The lakes and ponds: their beds, their banks and their water.
//  - the ground. The elevation data stops at the water it saw, and its 12.8 m cells cut the shore in steps, with holes
//    and slabs of hill hanging over the lake. shape() gives every spot near a lake its height by how far it is from the
//    waterline: a bed that shelves off under water, a bank that always rises from it (a beach here, a cut bank there),
//    eased into the hill behind. The terrain cells the waterline runs through are cut finer (refine), so the edge you
//    see is where water meets ground, not an outline.
//  - the shore: a band of wet decomposed granite and mud, darkest at the water, with a line of drift where it last stood
//    higher, and stands of tule reeds in the shallows.
//  - the water: waves by the wind and the open water before them, small ones turning in to the shore and lapping at it,
//    gusts crossing as darker patches of ripples, rings of rain, whitecaps in a blow. It mirrors what stands on the far
//    bank and lets the bed show in the shallows (src/world/waterfx.js); without that copy of the picture, the sky.
//   const L = planLakes(areas, natural)     areas: D.areas (kind 0 = water); natural(x, z): the ground before any lake
//   L.list -> [{ p, y, bb, area }]          L.dist(x, z) -> metres from the waterline (under 0 in the water), FAR away from any
//   L.shape(x, z, h) -> the ground there    L.refine(o) -> the finer cells, see there
//   const W = lakeWater(THREE, scene, L, { WU, normals, grab, ground, facets })     W.update(camera)
//     facets([x0, z0, x1, z1], f): calls f([p00, p10, p01, p11], flip) for each fine facet pair of the terrain in there (flip: split p10-p01)
import { GRAB_GLSL } from './waterfx.js';
import { smoothLine } from './curves.js';
const RIM = 24, BIN = 16, FAR = 99;

function hh(i, j) { let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hh(i, j), b = hh(i + 1, j), c = hh(i, j + 1), d = hh(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function inside(x, z, p) { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) c = !c; } return c; }

export function planLakes(areas, natural) {
  const list = [], bins = new Map(), key = (i, j) => i * 65536 + j;
  for (const a of areas) {
    if (a[0] !== 0 || a[1].length < 6) continue; // the map's outline is straight pieces; the shore, its beds, the water and whatever asks for the outline later all go by its curve
    const p0 = a[1], m0 = p0.length, shut = Math.hypot(p0[0] - p0[m0 - 2], p0[1] - p0[m0 - 1]) < 0.01, p = a[1] = smoothLine(shut ? p0.slice(0, m0 - 2) : p0, { closed: true, out: 0.6, cut: 1, corner: 6, fine: 2.4 }).p, n = p.length / 2;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, area = 0; for (let i = 0, j = n - 1; i < n; j = i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); z0 = Math.min(z0, p[i * 2 + 1]); z1 = Math.max(z1, p[i * 2 + 1]); area += (p[j * 2] + p[i * 2]) * (p[j * 2 + 1] - p[i * 2 + 1]); }
    // the level: the elevation data lies flat over open water, so the middle of what it says inside is the water it saw
    const hs = [], st = Math.max(2, Math.sqrt((x1 - x0) * (z1 - z0) / 900)); for (let z = z0 + st / 2; z < z1; z += st) for (let x = x0 + st / 2; x < x1; x += st) if (inside(x, z, p)) hs.push(natural(x, z));
    if (!hs.length) for (let i = 0; i < n; i++) hs.push(natural(p[i * 2], p[i * 2 + 1])); hs.sort((u, v) => u - v);
    const rim = []; for (let i = 0; i < n; i++) rim.push(natural(p[i * 2], p[i * 2 + 1])); rim.sort((u, v) => u - v);
    const y = Math.min(hs[hs.length >> 1] + 0.1, rim[Math.floor(rim.length * 0.4)] + 0.6), L = { p, y, bb: [x0, z0, x1, z1], area: Math.abs(area) / 2, n: list.length };
    L.deep = Math.min(7, 0.7 + 0.04 * Math.sqrt(L.area)); list.push(L);
    for (let i = Math.floor((x0 - RIM) / BIN); i <= Math.floor((x1 + RIM) / BIN); i++) for (let j = Math.floor((z0 - RIM) / BIN); j <= Math.floor((z1 + RIM) / BIN); j++) {
      const cx = (i + 0.5) * BIN, cz = (j + 0.5) * BIN, r = RIM + BIN * 0.71, e = [];
      for (let k = 0, m = n - 1; k < n; m = k++) { const ax = p[m * 2], az = p[m * 2 + 1], bx = p[k * 2], bz = p[k * 2 + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / l2)); if (Math.hypot(ax + dx * t - cx, az + dz * t - cz) < r) e.push(ax, az, bx, bz); }
      const inn = !e.length && inside(cx, cz, p); if (!e.length && !inn) continue; const k = key(i, j); let b = bins.get(k); if (!b) bins.set(k, b = []); b.push({ L, e: e.length ? e : null });
    }
  }
  const out = { d: FAR, L: null };
  // the distance to the waterline, which isn't the map's straight-sided outline: it wanders a metre or so either way, in
  // bays no tighter than the ground's facets can follow
  function at(x, z) {
    out.d = FAR; out.L = null; const B = bins.get(key(Math.floor(x / BIN), Math.floor(z / BIN))); if (!B) return out;
    for (const b of B) { let d = -FAR; if (b.e) { let m = 1e18; for (let i = 0; i < b.e.length; i += 4) { const ax = b.e[i], az = b.e[i + 1], dx = b.e[i + 2] - ax, dz = b.e[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-6))), q = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2; if (q < m) m = q; }
      d = (inside(x, z, b.L.p) ? -1 : 1) * Math.sqrt(m) + (vn(x / 13, z / 13) - 0.5) * 2.3 + (vn(x / 6.1 + 7, z / 6.1) - 0.5) * 0.7; } if (!out.L || d < out.d) { out.d = d; out.L = b.L; } }
    return out;
  }
  const bed = (L, s) => Math.min(L.deep, s * (0.2 + 0.012 * s)); // s metres out from the waterline: how deep
  // The ground is drawn in facets a couple of metres wide, and the waterline is where they cut the water: on both sides of it, as far as one
  // facet reaches, the ground runs at one slope (foot, for the spot), so that is where the line is and not up to 40 cm beside it
  const REACH = 2.4, foot = k => 0.1 + 0.09 * k;
  function shape(x, z, h) {
    const q = at(x, z), L = q.L, d = q.d; if (!L) return h;
    if (d <= 0) { const s = -d, t = sst(REACH, REACH * 3, s), f = L.y - s * foot(vn(x / 38 + 3, z / 38 + 9)); return t > 0 ? f + (Math.min(h, L.y - bed(L, s)) - f) * t : f; } if (d >= RIM) return h; // (the land's own data may lie under the water's level right at its edge: a step there drew the shore in teeth)
    const k = vn(x / 38 + 3, z / 38 + 9), e = foot(k), out = Math.max(0, d - REACH), lo = L.y + Math.min(d, REACH) * e + Math.min(out, 2.6) * (0.09 + 0.16 * k), hi = L.y + Math.min(d, REACH) * e + out * (0.3 + 1.1 * k * k); // a beach where k is low, a cut bank where it's high
    if (h < lo) return h + (lo - h) * (1 - sst(9, RIM, d));                // land lower than the water beside it (the data's own error, or a dam's far side): banked up
    return h > hi ? h - (h - hi) * (1 - sst(3, 15, d)) : h;                // land standing over it: laid back
  }
  return { list, dist: (x, z) => at(x, z).d, at, shape, bed,
    // the terrain cells the waterline runs through, cut n x n finer. pos(i, j, out) -> world x, z of a post of the grid
    // (fractions too); G, nx, ny: its heights; skip(x, z): not here (a road's own ground). -> Map k -> heights (n + 1)^2
    refine({ G, nx, ny, pos, n = 7, cell, skip }) {
      const M = new Map(), P = [0, 0], lerp = (a, b, t) => a + (b - a) * t;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        pos(i + 0.5, j + 0.5, P); if (Math.abs(at(P[0], P[1]).d) > cell * 0.75 + 2) continue; let bad = false;
        for (let b = 0; b <= 2 && !bad; b++) for (let a = 0; a <= 2 && !bad; a++) { pos(i + a / 2, j + b / 2, P); bad = skip(P[0], P[1]); } if (!bad) M.set(j * nx + i, null);
      }
      for (const k of M.keys()) {
        const i = k % nx, j = (k - i) / nx, H = new Float32Array((n + 1) * (n + 1)), has = (a, b) => M.has((j + b) * nx + i + a), c00 = G[k], c10 = G[k + 1], c01 = G[k + nx], c11 = G[k + nx + 1];
        for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const u = a / n, v = b / n; let h;
          if ((a === 0 || a === n) && (b === 0 || b === n)) h = b ? (a ? c11 : c01) : a ? c10 : c00;                                   // the grid's own posts
          else if (b === 0 && !has(0, -1)) h = lerp(c00, c10, u); else if (b === n && !has(0, 1)) h = lerp(c01, c11, u); // along a plain cell: its straight edge, no gap
          else if (a === 0 && !has(-1, 0)) h = lerp(c00, c01, v); else if (a === n && !has(1, 0)) h = lerp(c10, c11, v);
          else { pos(i + u, j + v, P); h = shape(P[0], P[1], natural(P[0], P[1])); }
          H[b * (n + 1) + a] = h; }
        M.set(k, H);
      }
      M.n = n; return M;
    } };
}

// ---------------------------------------------------------------- the water
const LAP = [3.1, 2.6]; // what comes in to the shore: two metres from crest to crest (wave number, speed)
// Wind on a lake a few hundred metres across raises small flat waves, a hand to two metres long (deep water: speed = sqrt(g k)), never a swell. They come from all over the windward half, each a sharp crest over a round trough, and each
// pushes the finer ones riding on it aside, so no crest runs straight or far and nothing repeats: water, not corrugated iron. They come and go in patches. Each fades out before it is finer than a dot of the picture; what is lost comes back
// as roughness (z)
const CHOP = Array.from({ length: 11 }, (_, i) => { const k = 6.2832 / (1.75 * 0.79 ** i), a = 1.95 + (((i * 0.618034 + 0.31) % 1) - 0.5) * (1.9 + i * 0.09); return [Math.cos(a), Math.sin(a), k, Math.sqrt(9.81 * k * (1 + (k / 370) ** 2)), (i * 2.399) % 6.2832]; });
const WAVE_GLSL = /* glsl */`
vec3 lakeChop(vec2 p, float w, float t) {
  vec2 fx = dFdx(p), fy = dFdy(p); float dot1 = max(length(fx), length(fy)); vec3 r = vec3(0.0); float g1 = lN(p * 0.075 + vec2(t * 0.03, 40.0)), g2 = lN(p * 0.21 + vec2(9.0, -t * 0.05)), g3 = lN(p * 0.9 + vec2(t * 0.11, 23.0));
  vec2 q = p + (vec2(lN(p * 0.45 + vec2(t * 0.06, 3.0)), lN(p * 0.45 + vec2(31.0, -t * 0.05))) - 0.5) * 1.1;
  ${CHOP.map(([x, z, k, s, f], i) => `{ float see = 1.0 - smoothstep(0.9, 2.4, dot1 * ${k.toFixed(2)}), a = w * ${(0.062 * 0.965 ** i).toFixed(4)} * (0.3 + 1.1 * ${['g1', 'g2', '(1.0 - g1)', 'g3', '(1.0 - g2)', 'g1', '(1.0 - g3)', 'g2', 'g3', '(1.0 - g1)', '(1.0 - g2)'][i]}); r.z += a * a * 0.12 * (1.0 - see); if (see > 0.0) { vec2 d = vec2(${x.toFixed(3)}, ${z.toFixed(3)}); float h = dot(q, d) * ${k.toFixed(3)} - t * ${s.toFixed(3)} + ${f.toFixed(2)}, c = exp(sin(h) - 1.0) * cos(h); r.xy += d * a * see * c; q -= d * c * ${(0.36 / k).toFixed(4)}; } }`).join('\n  ')}
  return r; }
vec2 lakeLap(vec2 p, float d, float w, float t, vec2 sh) { float near = smoothstep(-9.0, -2.0, d) * smoothstep(1.0, -1.2, d), ph = d * ${LAP[0].toFixed(1)} - t * ${LAP[1].toFixed(1)} + sin(dot(p, vec2(0.11, 0.07))) * 1.4 + lN(p * 0.4) * 2.5; return sh * cos(ph) * 0.045 * (0.6 + 0.5 * w) * near; }
// What boats leave behind: Kelvin's wedge, 19.5 degrees to each side whatever the speed. Every wave in it runs with the boat, so its length goes by the boat's speed and the way it runs: k = g / v2 / cos2. At each spot two of them meet,
// one crossing the track, one running out along the arm; two boats' waves simply add, so where wakes cross they build and cancel. Down the middle the screw leaves a smooth lane. A: where, which way; B: speed, bend of its course, beam, how strong
#define WAKES ${8}
uniform vec4 uWkA[WAKES], uWkB[WAKES];
vec4 lakeWakes(vec2 p) { vec4 o = vec4(0.0); vec2 fx = dFdx(p), fy = dFdy(p);
  for (int i = 0; i < WAKES; i++) { vec4 A = uWkA[i], B = uWkB[i]; if (B.w <= 0.0) break; vec2 r = p - A.xy; if (dot(r, r) > 28900.0) continue;
    vec2 f = A.zw, l = vec2(-f.y, f.x); float a = dot(r, f), b = dot(r, l), s = -a, n = b, bend = 0.0;
    if (abs(B.y) > 1e-4) { float R = 1.0 / B.y, g = sign(R); bend = atan(-a, abs(R) - g * b); s = abs(R) * bend; n = R - g * length(vec2(a, b - R)); bend *= g; } // (along the course it came by, not a straight line)
    float an = abs(n); if (s < -1.0 || s > 150.0 || an > 0.37 * s + 2.5) continue;
    float cb = cos(bend), sb = sin(bend); vec2 F = cb * f - sb * l, S = (cb * l + sb * f) * (n < 0.0 ? -1.0 : 1.0); float k0 = 9.81 / (B.x * B.x), sf = max(s, 0.05), h = an / sf, q = sqrt(max(0.0, 1.0 - 8.0 * h * h)), hh = max(min(h, 0.35355), 1e-4);
    float live = smoothstep(1.9, 0.9, abs(bend)) * smoothstep(150.0, 70.0, s) * smoothstep(-0.5, 2.0, s) * B.w, out1 = exp(-max(0.0, h - 0.345) * sf * 2.2), top = (0.11 + 0.05 * min(B.x, 3.0)) * live * out1 * sqrt(5.0 / (sf + 5.0)) / sqrt(q + 0.22);
    for (int e = 0; e < 2; e++) { float tb = (e == 0 ? 1.0 - q : 1.0 + q) / (4.0 * hh), sec2 = 1.0 + tb * tb, c = 1.0 / sqrt(sec2), sn = tb * c, k = k0 * sec2, am = top * (e == 0 ? 0.42 * smoothstep(0.0, 0.22, h) + 0.12 : exp(-0.22 * tb * tb)); vec2 dir = -F * c - S * sn;
      float see = 1.0 - smoothstep(0.7, 2.2, length(vec2(dot(fx, dir), dot(fy, dir))) * k); if (see * am > 0.0005) o.xy += dir * am * see * cos(k * (sf * c - an * sn) + (e == 0 ? 0.8 : -0.8)); }
    float wd = 0.42 * B.z + 0.13 * sqrt(sf), lane = (1.0 - smoothstep(0.55, 1.15, an / wd)) * step(0.0, s) * B.w; o.w = max(o.w, lane * exp(-s / 48.0)); o.z = max(o.z, max(lane * exp(-s / (1.3 * B.x)), (1.0 - smoothstep(0.0, 0.16 + 0.03 * s, abs(an - 0.3 * s - 0.25 * B.z))) * exp(-s / (1.1 * B.x)) * 0.8 * B.w) * smoothstep(1.0, 2.8, B.x)); }
  return o; }
`;
// a boat says every frame where it is: key (any object), its spot, the way it goes (a unit vector), its speed (m/s), how its course bends (1/m, to its left: from (fx, fz) toward (-fz, fx)), its beam (m)
const BOATS = new Map(), WKA = new Float32Array(32), WKB = new Float32Array(32); let NOW = 0, TURN = 0;
export function wake(key, x, z, fx, fz, v, bend = 0, beam = 1.5) { let b = BOATS.get(key); if (!b) BOATS.set(key, b = { v, bend: 0, t: NOW, turn: TURN }); const dt = Math.min(0.2, Math.max(0, NOW - b.t)), e = 1 - Math.exp(-dt / 5), k = Math.max(-0.045, Math.min(0.045, bend)); b.fresh ? (b.v += (v - b.v) * e, b.bend += (k - b.bend) * e) : (b.v = v, b.bend = k, b.fresh = true); b.x = x; b.z = z; b.fx = fx; b.fz = fz; b.beam = beam; b.t = NOW; b.turn = TURN; }
// the same for a boat that only knows where it is: its way, its speed and its bend are read off how it moves
export function trail(key, x, z, dt, beam = 1.5) { let b = BOATS.get(key); if (!b || b.px === undefined || !(dt > 0)) { if (!b) BOATS.set(key, b = { v: 0, bend: 0, t: NOW, turn: TURN, fresh: true, x, z, fx: 0, fz: 1, beam }); b.px = x; b.pz = z; return; } const dx = x - b.px, dz = z - b.pz, l = Math.hypot(dx, dz), v = l / dt; b.px = x; b.pz = z; if (l > 30) return; const go = v > 0.15, fx = go ? dx / l : b.fx, fz = go ? dz / l : b.fz; wake(key, x, z, fx, fz, v, go ? (b.fx * fz - b.fz * fx) / l : 0, beam); }
// how high the wakes stand at a spot (m) and which way they lean there, all but one boat's own: what rocks a boat at anchor
export function wakeAt(x, z, but) { const o = [0, 0, 0]; for (const [key, b] of BOATS) { if (key === but || b.v < 0.4) continue; const dx = x - b.x, dz = z - b.z, s = -(dx * b.fx + dz * b.fz), n = -dx * b.fz + dz * b.fx, an = Math.abs(n); if (s < 1 || s > 150 || an > 0.36 * s + 1) continue; const h = Math.min(0.35355, Math.max(1e-4, an / s)), q = Math.sqrt(Math.max(0, 1 - 8 * h * h)), k0 = 9.81 / (b.v * b.v), tb = (1 + q) / (4 * h), c = 1 / Math.hypot(1, tb), k = k0 * (1 + tb * tb), a = (0.11 + 0.05 * Math.min(b.v, 3)) * Math.sqrt(5 / (s + 5)) * Math.exp(-0.22 * tb * tb) * Math.min(1, (150 - s) / 60), ph = k * (s * c - an * tb * c) - 0.8; o[0] += a / k * Math.sin(ph); const g = a * Math.cos(ph), S = n < 0 ? -1 : 1; o[1] += g * (-b.fx * c + b.fz * S * tb * c); o[2] += g * (-b.fz * c - b.fx * S * tb * c); } return o; }
function wakesFor(eye, t) { if (t < NOW) for (const b of BOATS.values()) b.t = t; NOW = t; TURN++; const L = []; for (const [key, b] of BOATS) { if (TURN - b.turn > 90) { BOATS.delete(key); continue; } /* (nobody has spoken for it for ninety pictures: gone) */ const d = Math.hypot(b.x - eye.x, b.z - eye.z), w = Math.max(0, Math.min(1, (b.v - 0.25) / 0.6)); if (d < 900 && w > 0) L.push([d, b, w]); } L.sort((a, b) => a[0] - b[0]); WKB.fill(0); L.slice(0, 8).forEach(([, b, w], i) => { WKA.set([b.x, b.z, b.fx, b.fz], i * 4); WKB.set([Math.max(0.5, b.v), b.bend, b.beam, w], i * 4); }); }
const NOISE = /* glsl */`
float lH(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float lN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lH(i), lH(i + vec2(1, 0)), f.x), mix(lH(i + vec2(0, 1)), lH(i + vec2(1, 1)), f.x), f.y); }
float lF(vec2 p) { return lN(p) * 0.55 + lN(p * 2.13 + 7.3) * 0.3 + lN(p * 4.37 + 1.9) * 0.15; }
`;

function waterMaterial(THREE, WU, normals, grab) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, envMapIntensity: 1, transparent: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU, grab.U, { uWN: { value: normals }, uWkA: { value: WKA }, uWkB: { value: WKB } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec4 vD; varying vec3 vWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vD = aD; vWP = (modelMatrix * vec4(position, 1.0)).xyz; // (waves this small are all in how the light falls: a net of four metres can't lift them)`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vD; varying vec3 vWP; uniform sampler2D uWN; uniform float uTime, uWind, uDay, uRain;\n' + NOISE + WAVE_GLSL + GRAB_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = vWP.xz; float lDist = vViewPosition.z, w = clamp(uWind * (0.45 + 0.55 * vD.w), 0.12, 2.2);
        // gusts: patches of ripples crossing with the wind, slicks of still water between them
        float gust = smoothstep(0.3, 0.75, lF(lp * 0.017 - vec2(0.35, 0.9) * uTime * 0.05 * w)), slick = smoothstep(0.62, 0.8, lN(lp * vec2(0.012, 0.045) + 3.7)) * (1.0 - smoothstep(0.9, 1.5, w));
        float rk = (0.35 + 0.85 * gust) * (1.0 - 0.75 * slick) * (0.45 + 0.5 * w) * mix(0.45, 1.0, smoothstep(0.0, -12.0, vD.x)); // (sheltered along the shore)
        vec4 wk = lakeWakes(lp); rk *= 1.0 - 0.8 * wk.w; // (the lane behind a boat lies smooth)
        vec2 a1 = texture2D(uWN, lp * vec2(0.155, 0.23) + uTime * vec2(0.021, 0.047) * w).xy * 2.0 - 1.0, a2 = texture2D(uWN, lp * vec2(0.37, 0.52) - uTime * vec2(0.053, -0.094) * w).xy * 2.0 - 1.0, a3 = texture2D(uWN, lp.yx * 0.93 + uTime * vec2(-0.12, 0.15)).xy * 2.0 - 1.0; // (tiles of 6, 2 and 1 m: ripples of a hand to half a metre)
        float fd = 1.0 / (1.0 + lDist * 0.004), ff = 1.0 / (1.0 + lDist * 0.02); vec3 ch = lakeChop(lp, rk, uTime);
        vec2 slope = ch.xy + lakeLap(lp, vD.x, w, uTime, vD.yz) + (a1 * 0.03 + a2 * 0.045 * fd + a3 * 0.05 * ff) * rk + wk.xy;
        if (uRain > 0.01 && lDist < 60.0) for (int i = 0; i < 2; i++) { // rings where the drops land
          vec2 g = lp * (i == 0 ? 2.1 : 3.3) + float(i) * 5.3, c = floor(g), f = fract(g) - 0.5; float h = lH(c + float(i) * 17.0), t = fract(uTime * 1.1 + h * 9.0), q = lH(c + floor(uTime * 1.1 + h * 9.0) * 3.1);
          if (q < uRain) { vec2 o = f - (vec2(lH(c + 3.3), lH(c + 8.1)) - 0.5) * 0.4; float r = length(o), e = (r - t * 0.45) * 38.0; slope += o / max(r, 1e-3) * sin(e) * exp(-e * e * 0.12) * (1.0 - t) * 0.5 * (1.0 - smoothstep(25.0, 60.0, lDist)); } }
        // what's under it: the bed on screen, or by the distance to the shore when there's no copy of the picture
        float depth = vD.x > 0.0 ? 0.03 : max(0.02, -vD.x * (0.2 - 0.012 * vD.x)); vec3 under = vec3(0.1, 0.075, 0.045) * (0.3 + 0.7 * uDay) * (0.75 + 0.5 * lN(lp * 1.7)); float path = depth / max(0.12, abs(normalize(vWP - cameraPosition).y));
        if (uGrab.z > 0.5) { vec4 g = gRefract(slope, lDist); under = g.rgb; path = max(g.w, path * smoothstep(-3.0, -9.0, vD.x + (lF(lp * 0.13 + 6.0) - 0.5) * 5.0)); } // (the shelf along the bank ends where the terrain's fine cells do, in steps of twelve metres: by there the water is deep whatever is drawn under it)
        vec3 through = exp(-path * mix(vec3(1.25, 1.0, 1.75), vec3(0.95, 0.55, 0.78), vD.w));                    // a pond is full of silt and tannin (blue goes first), the reservoir clearer (red does)
        // foam: whitecaps in a blow, and the thin line that comes and goes where the water laps the bank
        float cap = smoothstep(0.66, 0.82, lF(lp * 0.33 - uTime * vec2(0.1, 0.24)) + gust * 0.12) * smoothstep(1.15, 1.9, w) * smoothstep(-8.0, -30.0, vD.x);
        float lap = 0.5 + 0.5 * sin(vD.x * ${LAP[0].toFixed(1)} - uTime * ${LAP[1].toFixed(1)} + sin(dot(lp, vec2(0.11, 0.07))) * 1.4 + lN(lp * 0.4) * 2.5), shallow = min(path * 0.35, depth);
        float bub = smoothstep(0.35, 0.75, lN(lp * 38.0 + uTime * 0.3)) * 0.6 + smoothstep(0.45, 0.8, lN(lp * 91.0 - uTime * 0.2)) * 0.4;
        float edge = (1.0 - smoothstep(0.004, 0.014 + 0.022 * lap, shallow)) * smoothstep(0.38, 0.66, lF(lp * 1.7 + vec2(uTime * 0.12, -uTime * 0.09))) * bub * w * (0.25 + 0.75 * vD.w);
        float churn = wk.z * smoothstep(0.62 - 0.5 * wk.z, 0.9 - 0.4 * wk.z, lN(lp * 5.0) * 0.5 + bub * 0.6), foam = clamp(cap * 0.8 + edge * 0.6 + churn * 0.75, 0.0, 0.8);
        diffuseColor.rgb = mix(mix(mix(vec3(0.036, 0.038, 0.018), vec3(0.024, 0.036, 0.026), vD.w), mix(vec3(0.014, 0.02, 0.011), vec3(0.009, 0.024, 0.026), vD.w), smoothstep(0.4, 4.0, depth)), vec3(0.62, 0.62, 0.58), foam); // green over the shallows' silt, black-green over the deep`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.04 + 0.05 * rk + min(0.16, lDist * 0.00022) + min(0.1, ch.z * 14.0), 0.7, foam);') // (far off, the ripples too small to see spread the light)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition); float cv = clamp(dot(normal, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - max(cv, 0.06), 5.0);
          vec3 flat3 = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * 0.45, 1.0, -slope.y * 0.45)), 0.0)).xyz), R = reflect(-V, flat3); // (the marched ray takes less of the ripples: the rest is in the blur of the sky)
          float calm = 1.0 - smoothstep(0.00015, 0.0011, ch.z); vec4 hit = F > 0.03 && calm > 0.0 ? gReflect(-vViewPosition, R) : vec4(0.0); hit.a *= calm; // (where the ripples are too fine to draw they still scatter what the water mirrors: only a slick shows the far shore)
          vec3 spec = reflectedLight.directSpecular + mix(reflectedLight.indirectSpecular, hit.rgb * F, hit.a * (1.0 - foam));
          vec3 body = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, T = through * (1.0 - foam) * (1.0 - F);
          outgoingLight = body * (1.0 - T) + under * T + spec; diffuseColor.a = 1.0 - smoothstep(0.0, 1.2, vD.x) * step(uGrab.z, 0.5); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'lake3'; return m;
}

// The band the water has worked, laid on the terrain's own facets over the ground's colour and clear at its upper edge: scanned
// decomposed granite, mud that dries into plates, pebbles sorted by size toward the water, a line of drift where it last stood higher.
// aS: metres from the waterline (under 0: in it), metres over the water. ground: the scanned layers (src/nature/ground.js)
function shoreMaterial(THREE, WU, ground) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8, envMapIntensity: 0.6 });
  const U = { gAlb: { value: ground.alb }, gNrm: { value: ground.nrm } }; (ground.layerUsers || (ground.layerUsers = [])).push(U);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU, { gAlb: U.gAlb, gNrm: U.gNrm });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS; varying vec2 vS; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        precision mediump sampler2DArray; uniform sampler2DArray gAlb, gNrm; varying vec2 vS; varying vec3 vWP; uniform float uTime, uWind; vec3 shN; float shR, shAO;
        ${NOISE}
        vec2 lH2(vec2 p) { return vec2(lH(p), lH(p + 31.7)); }
        // rounded stones a cell of the grid each, where there is one: xy the way its face leans, z how high it stands (0: none), w its own number
        vec4 pebbles(vec2 p, float some) { vec4 o = vec4(0.0); vec2 c = floor(p), f = p - c; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), k = c + g; float n = lH(k + 5.1); if (n > some) continue;
            vec2 d = g + 0.25 + 0.5 * lH2(k) - f; float a = n * 40.0, R = 0.2 + 0.28 * lH(k + 9.7); d = vec2(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x) * vec2(1.0, 1.25 + 0.5 * lH(k + 2.2)); float r = length(d) / R * (1.0 + 0.12 * sin(atan(d.y, d.x) * 3.0 + n * 50.0)), h = sqrt(max(0.0, 1.0 - r * r)) * R; if (h > o.z) o = vec4(vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y) * -1.0 / R, h, lH(k + 77.0)); } return o; }
        // the plates of dried mud: how far from the nearest crack (0: in it), and the plate's number
        vec2 plates(vec2 p) { vec2 c = floor(p), f = p - c; float a = 9.0, b = 9.0, n = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), d = g + lH2(c + g) * 0.86 - f; float r = dot(d, d); if (r < a) { b = a; a = r; n = lH(c + g + 3.0); } else if (r < b) b = r; } return vec2(sqrt(b) - sqrt(a), n); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = vWP.xz; float lDist = vViewPosition.z, near = 1.0 - smoothstep(16.0, 34.0, lDist), big = lF(lp * 0.21), fine = lF(lp * 3.1), wide = 1.8 + 3.4 * lN(lp * 0.05 + 4.0), s = vS.x + (big - 0.5) * 1.2, up = vS.y;
        float run = 0.025 + 0.03 * uWind * (0.5 + 0.5 * sin(uTime * 0.95 + lp.x * 0.13 + lp.y * 0.09)), wet = 1.0 - smoothstep(run, run + 0.07 + 0.12 * big, up), damp = 1.0 - smoothstep(0.1, 0.42, up + (fine - 0.5) * 0.16);
        // scanned sand and soil, each turned to the colours of Poway's own: pale tan where dry, grey-brown silt in the hollows
        vec2 q1 = lp / 2.4, q2 = lp * mat2(0.8, -0.6, 0.6, 0.8) / 1.7; vec3 sa = texture(gAlb, vec3(q1, 5.0)).rgb / vec3(0.2993, 0.2221, 0.1269), so = texture(gAlb, vec3(q2, 0.0)).rgb / vec3(0.2968, 0.1629, 0.0735);
        float mud = smoothstep(0.56, 0.4, big) * (1.0 - smoothstep(wide * 0.45, wide * 0.95, s)); vec3 c = mix(sa * vec3(0.345, 0.275, 0.2), so * vec3(0.2, 0.158, 0.112), mud) * (0.85 + 0.3 * fine);
        vec3 nt = mix(texture(gNrm, vec3(q1, 5.0)).xyz, texture(gNrm, vec3(q2, 0.0)).xyz, mud) * 2.0 - 1.0; shN = vec3(nt.x, 0.0, nt.y) * 0.9; shR = 0.95; shAO = 1.0;
        if (near > 0.0) { // cracked where the mud has dried
          vec2 pl = plates(lp * 6.5 + (vec2(lN(lp * 9.0), lN(lp * 9.0 + 4.0)) - 0.5) * 0.7); float dryMud = mud * smoothstep(0.55, 0.05, damp) * near, ck = (1.0 - smoothstep(0.02, 0.09, pl.x)) * dryMud; c *= mix(1.0, 0.88 + 0.3 * pl.y, dryMud); c = mix(c, c * 0.22, ck); shAO *= 1.0 - 0.5 * ck; }
        // the drift line: reeds, bark and leaves left where the water last stood higher
        vec4 L = texture(gAlb, vec3(lp / 1.3, 3.0)); float dr = (1.0 - smoothstep(0.08, 0.5, abs(s - wide * 0.62 - (lN(lp * 0.4) - 0.5)))) * smoothstep(0.35, 0.62, lF(lp * vec2(1.7, 2.3))), dl = smoothstep(0.0, 0.2, L.a - (1.0 - dr * 1.15)); c = mix(c, L.rgb * 0.8, dl);
        // pebbles, washed clean and thickest at the water's edge, half sunk
        float bed2 = smoothstep(0.42, 0.62, lN(lp * 0.33 + 11.0)) * (1.0 - smoothstep(0.4, wide * 0.8, s)) * (1.0 - dl);
        if (near > 0.0 && bed2 > 0.02) for (int i = 0; i < 2; i++) { float sc = i == 0 ? 24.0 : 8.0; vec4 b = pebbles(lp * sc + float(i) * 7.3, bed2 * (i == 0 ? 0.75 : 0.42)); float on = smoothstep(0.03, 0.09, b.z) * near; shAO *= 1.0 - 0.45 * near * smoothstep(0.0, 0.03, b.z) * (1.0 - on);
          vec3 g = mix(vec3(0.3, 0.285, 0.265), vec3(0.36, 0.3, 0.235), fract(b.w * 7.0)) * (0.55 + 0.75 * b.w) * (0.8 + 0.4 * lH(floor(lp * 260.0))); g = mix(g, vec3(0.46, 0.44, 0.41), step(0.93, b.w)); c = mix(c, g, on); shN = mix(shN, vec3(b.x, 0.0, b.y) * -0.85, on); shR = mix(shR, 0.72, on); }
        c = mix(c, c * vec3(0.62, 0.72, 0.42), (1.0 - smoothstep(0.0, 0.05, abs(up - 0.01))) * 0.5); // the green line of algae at the water
        c *= mix(1.0, 0.62, max(damp * 0.7, wet)) * mix(1.0, 0.72, wet); shR = mix(shR, 0.3 + 0.25 * fine, wet); diffuseColor.rgb = c; diffuseColor.a = (1.0 - smoothstep(wide * 0.6, wide * 1.2, s + (fine - 0.5) * 1.6)) * smoothstep(-5.5, -2.5, vS.x);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = shR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * shN * (1.0 - smoothstep(20.0, 90.0, vViewPosition.z)));')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= shAO; reflectedLight.directDiffuse *= 0.5 + 0.5 * shAO;');
  };
  m.customProgramCacheKey = () => 'shore2'; return m;
}

function reedGeometry(THREE) { // a clump of tules: round green stems a centimetre or two thick, leaning out, brown at the foot, each tapering to a point with a loose brown tuft hanging just under it
  const P = [], N = [], C = [], I = []; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let b = 0; b < 26; b++) {
    const a = r() * 6.2832, d = Math.sqrt(r()) * 0.36, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.95 + r() * 1.1, lean = 0.06 + r() * r() * 0.5, la = a + (r() - 0.5) * 1.5, w = 0.0055 + r() * 0.0045, f = r() * 6.2832, dead = r() < 0.26, o = P.length / 3, m = 5, bent = dead && r() < 0.4 ? 0.55 + r() * 0.2 : 9;
    const at = t => { const k = Math.min(t, bent), over = Math.max(0, t - bent); return [x + Math.cos(la) * (lean * k * k * h + over * h * 0.85), h * k * (1 - lean * 0.2 * k) - over * h * 0.45, z + Math.sin(la) * (lean * k * k * h + over * h * 0.85)]; }; // (a dead one may be broken over)
    const put = (p, k, q, nx) => { for (const e of [-1, 1]) { P.push(p[0] + Math.cos(f) * k * e, p[1], p[2] + Math.sin(f) * k * e); N.push(-Math.sin(f) * 0.5 + Math.cos(f) * e * 0.6, 0.6, Math.cos(f) * 0.5 + Math.sin(f) * e * 0.6); C.push(...q); } };
    for (let i = 0; i <= m; i++) { const t = i / m; put(at(t), w * (1 - t * 0.35) * (i === m ? 0.12 : 1), t < 0.15 ? [0.16, 0.13, 0.065] : dead ? [0.36, 0.285, 0.16] : [0.075 + 0.075 * t, 0.125 + 0.085 * t, 0.045 + 0.015 * t]); }
    for (let i = 0; i < m; i++) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    if (r() < 0.75) for (let c = 0; c < 4; c++) { const p = at(0.95 - c * 0.012), g = r() * 6.2832, l = 0.03 + r() * 0.035, k = P.length / 3, q = [0.2 + r() * 0.08, 0.115 + r() * 0.04, 0.055]; // the seed heads
      for (const [u, v] of [[0, 0], [0.5, -0.0065], [0.5, 0.0065], [1, 0]]) { P.push(p[0] + Math.cos(g) * l * u * 0.7 - Math.sin(g) * v, p[1] - l * u * u * 0.9, p[2] + Math.sin(g) * l * u * 0.7 + Math.cos(g) * v); N.push(Math.cos(g) * 0.4, 0.8, Math.sin(g) * 0.4); C.push(...q); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

// granite along the banks: a boulder or a few together every so often, some with their feet in the water, more on the big lakes' wild shores.
// clear(x, z, r): nothing there. -> [{ sp: 'boulder', x, z, s (metres across), by: 'w' }], for the plants' planner (index.html SETPLANTS)
export function shoreStones(L, clear) {
  const out = [];
  for (const q of L.list) { if (q.area < 900) continue; const p = q.p, n = p.length / 2, wild = q.area > 40000 ? 1 : 0.45; let s = 0;
    for (let k = 0, m = n - 1; k < n; m = k++) { const ax = p[m * 2], az = p[m * 2 + 1], dx = p[k * 2] - ax, dz = p[k * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 0.1) continue;
      for (; s < l; s += 5.5) { const x = ax + dx * s / l, z = az + dz * s / l, i = Math.round(x * 3), j = Math.round(z * 3), thick = vn(x / 31 + 60, z / 31); if (hh(i, j) > wild * (thick - 0.3) * 1.1) continue;
        for (let c = 0, N = 1 + Math.floor(hh(i + 3, j) * 3.4); c < N; c++) { const a = hh(i + c, j + 17) * 6.2832, r = c ? 0.8 + hh(i + c, j + 29) * 1.7 : 0, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, d = L.at(X, Z).d, w = (0.45 + 1.5 * hh(i + c, j + 41) ** 2) * (c ? 0.7 : 1.15) * (0.7 + 0.5 * wild);
          if (d < -1.6 || d > 3.5 || (clear && !clear(X, Z, w * 0.5 + 0.3))) continue; out.push({ sp: 'boulder', x: X, z: Z, s: w, by: 'w' }); } }
      s -= l; } }
  return out;
}

export function lakeWater(THREE, scene, L, o) {
  const mat = waterMaterial(THREE, o.WU, o.normals, o.grab), shoreMat = shoreMaterial(THREE, o.WU, o.ground), reedGeo = reedGeometry(THREE), meshes = [], reeds = [];
  const reedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  reedMat.onBeforeCompile = sh => { sh.uniforms.uTime = o.WU.uTime; sh.uniforms.uWind = o.WU.uWind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 b = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = position.y * position.y * 0.035 * uWind; transformed.xz += vec2(sin(uTime * 1.7 + b.x * 0.4 + b.z * 0.3), cos(uTime * 1.3 + b.z * 0.5)) * k; }`); }; reedMat.customProgramCacheKey = () => 'tule1';
  const mesh = (P, attr, I, mt, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const n = new Float32Array(P.length); for (let k = 1; k < n.length; k += 3) n[k] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); for (const [k, a, s] of attr) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mt); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = true; scene.add(m); meshes.push(m); return m; };
  for (const q of L.list) {
    // the surface: a grid of 4 m posts, a little past the waterline (the bank covers its edge), each with its distance to the shore and the way there
    const S = 4, [x0, z0, x1, z1] = q.bb, i0 = Math.floor((x0 - 6) / S), j0 = Math.floor((z0 - 6) / S), nx = Math.ceil((x1 + 6) / S) - i0 + 1, nz = Math.ceil((z1 + 6) / S) - j0 + 1, D = new Float32Array(nx * nz), open = sst(3.6, 5.3, Math.log10(q.area)); // (4,000 m2: a pond; 200,000: the reservoir)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = L.at((i0 + i) * S, (j0 + j) * S); D[j * nx + i] = a.L === q ? a.d : FAR; }
    const id = new Int32Array(nx * nz).fill(-1), P = [], A = [], I = [], put = (i, j) => { const k = j * nx + i; if (id[k] >= 0) return id[k]; const d = v => Math.max(-FAR, Math.min(FAR, D[v])), gx = d(k + (i < nx - 1 ? 1 : 0)) - d(k - (i ? 1 : 0)), gz = d(k + (j < nz - 1 ? nx : 0)) - d(k - (j ? nx : 0)), l = Math.hypot(gx, gz) || 1; P.push((i0 + i) * S, q.y, (j0 + j) * S); A.push(Math.max(-60, Math.min(12, D[k])), gx / l, gz / l, open); return id[k] = P.length / 3 - 1; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, m = Math.min(D[k], D[k + 1], D[k + nx], D[k + nx + 1]); if (m > 0.4) continue; const a = put(i, j), b = put(i + 1, j), c = put(i, j + 1), d = put(i + 1, j + 1); I.push(a, c, b, b, c, d); }
    if (I.length) { const m = q.mesh = mesh(P, [['aD', A, 4]], I, mat, 'lake'); m.renderOrder = -1; m.onBeforeRender = o.grab.before; }
    // the shore: the terrain's own facets from just under water to a few metres up the bank, so neither shows through the other
    { const P = [], A = [], I = [], id = new Map(), v = [0, 0, 0, 0], put = p => { const k = Math.round(p[0] * 50) * 4194304 + Math.round(p[2] * 50); let e = id.get(k); if (e === undefined) { const a = L.at(p[0], p[2]); P.push(p[0], p[1] + 0.012, p[2]); A.push(a.L === q ? a.d : FAR, p[1] - q.y); id.set(k, e = P.length / 3 - 1); } return e; };
      o.facets([x0 - 9, z0 - 9, x1 + 9, z1 + 9], (p, flip) => { const cx = (p[0][0] + p[3][0]) / 2, cz = (p[0][2] + p[3][2]) / 2, a = L.at(cx, cz); if (a.L !== q || a.d > 9 || a.d < -7.5 || (o.skip && o.skip(cx, cz))) return; for (let k = 0; k < 4; k++) v[k] = put(p[k]); flip ? I.push(v[0], v[2], v[1], v[1], v[2], v[3]) : I.push(v[0], v[3], v[1], v[0], v[2], v[3]); });
      if (I.length) { const m = mesh(P, [['aS', A, 2]], I, shoreMat, 'shore'); m.geometry.computeVertexNormals(); m.renderOrder = -2; } }
    // the reeds: stands in the quiet stretches, thickest just out from the bank
    { const sp = new Map(), S = 0.9; for (let i = Math.floor((x0 - 3) / S); i <= (x1 + 3) / S; i++) for (let j = Math.floor((z0 - 3) / S); j <= (z1 + 3) / S; j++) { const x = (i + hh(i, j)) * S, z = (j + hh(j + 91, i)) * S, st = vn(x / 27 + 40, z / 27); if (st < 0.6) continue; const a = L.at(x, z); if (a.L !== q || a.d > 0.5 || a.d < -2.6 || hh(i + 5, j + 3) > (st - 0.6) * 3.2) continue; const k = Math.floor(x / 90) * 4096 + Math.floor(z / 90); let l = sp.get(k); if (!l) sp.set(k, l = []); l.push([x, Math.max(L.shape(x, z, 1e6), q.y - 0.8) - 0.05, z, hh(i, j + 7)]); }
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
      for (const l of sp.values()) { const m = new THREE.InstancedMesh(reedGeo, reedMat, l.length); l.forEach(([x, y, z, h], i) => { const s = 0.75 + h * 0.6; M.compose(v.set(x, y, z), Q.setFromAxisAngle(up, h * 40), sc.set(s * 1.1, s, s * 1.1)); m.setMatrixAt(i, M); }); m.computeBoundingSphere(); m.name = 'tules'; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); reeds.push(m); } }
  }
  return { mat, shoreMat, meshes, reeds, update(camera) { wakesFor(camera.position, o.WU.uTime.value); for (const m of reeds) m.visible = m.boundingSphere.center.distanceTo(camera.position) < 260; } };
}
