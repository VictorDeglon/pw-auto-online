// The lakes and ponds: their beds, their banks and their water.
//  - the ground. The elevation data stops at the water it saw, and its 12.8 m cells cut the shore in steps, with holes
//    and slabs of hill hanging over the lake. shape() gives every spot near a lake its height by how far it is from the
//    waterline: a bed that shelves off under water, a bank that always rises from it (a beach here, a cut bank there),
//    eased into the hill behind. The terrain cells the waterline runs through are cut finer (refine), so the edge you
//    see is where water meets ground, not an outline.
//  - the shore: a band of wet decomposed granite and mud, darkest at the water, with a line of drift where it last stood
//    higher, and stands of tule reeds in the shallows.
//  - the water: the wind's waves (src/world/waves.js), small and many, the last of them turning in to the shore and lapping at it,
//    gusts crossing as darker patches of ripples, wakes behind boats and rings round swimmers, rings of rain, whitecaps in a blow. It mirrors what stands on the far
//    bank and lets the bed show in the shallows (src/world/waterfx.js); without that copy of the picture, the sky.
//   const L = planLakes(areas, natural)     areas: D.areas (kind 0 = water); natural(x, z): the ground before any lake
//   L.list -> [{ p, y, bb, area }]          L.dist(x, z) -> metres from the waterline (under 0 in the water), FAR away from any
//   L.shape(x, z, h) -> the ground there    L.refine(o) -> the finer cells, see there
//   lakeWaves                               the waves on them (waves.js), null before there is water
//   const W = lakeWater(THREE, scene, L, { WU, normals, grab, ground, facets })     W.update(camera)
//     facets([x0, z0, x1, z1], f): calls f([p00, p10, p01, p11], flip) for each fine facet pair of the terrain in there (flip: split p10-p01)
import { GRAB_GLSL } from './waterfx.js';
import { WAVES_GLSL, WATERS } from './waves.js';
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
const WAVE_GLSL = /* glsl */`
// the last of the waves, turning in to the shore and lapping at it: height and slope at p, d metres from the shore (under 0: over water), w the wind, sh the way to the shore. (The open water's: waves.js)
vec3 lakeLap(vec2 p, float d, float w, float t, vec2 sh) { vec3 r = vec3(0.0);
  float near = smoothstep(-16.0, -3.0, d) * smoothstep(1.0, -1.2, d), k = 1.5, ph = d * k - t * 1.9 + sin(dot(p, vec2(0.11, 0.07))) * 1.4, a = 0.013 * (0.6 + 0.5 * w) * near; // turning in to the shore
  float c = sin(ph); r += vec3((c * abs(c) * 0.5 + c * 0.5) * a, sh * cos(ph) * a * k); return r; }
`;
const NOISE = /* glsl */`
float lH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float lN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lH(i), lH(i + vec2(1, 0)), f.x), mix(lH(i + vec2(0, 1)), lH(i + vec2(1, 1)), f.x), f.y); }
float lF(vec2 p) { return lN(p) * 0.55 + lN(p * 2.13 + 7.3) * 0.3 + lN(p * 4.37 + 1.9) * 0.15; }
`;

// The sky the water sends back, worked out from the dome's own colours (src/sky.js) at four heights, away from the sun, beside it and toward it. The lower presets have no map of the sky to mirror, and where there is one it can lag
// behind (a jump in time, a slow computer): without this the lake shows nothing but its own dark body, and bottle green over the sand
const SKY_H = [0.02, 0.15, 0.4, 1];
function skyLight(THREE, scene) {
  const U = { uLkSky: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) }, uLkSun: { value: new THREE.Vector2(1, 0) } }, f = THREE.DataUtils.fromHalfFloat, mx = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k), clamp = v => Math.max(0, Math.min(1, v)), st = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }; const last = new THREE.Vector3(9, 9, 9); let S = null, n = 0;
  const look = (cs, h) => { const v = k => S[k].value, sy = v('sunDir').y, dusk = v('dusk'), night = v('night'), cloud = v('cloud'), clear = v('uAir').y, top = v('top').toArray(), hor = v('horizon').toArray(); let c = mx(hor, top, Math.pow(h, 0.45 + dusk * 0.25));
    if (clear > 0) { const { data, width: W, height: H } = v('tAir').image, x = Math.sqrt(Math.acos(cs) / Math.PI) * (W - 1), y = Math.sqrt(Math.asin(h) / (Math.PI / 2)) * (H - 1), i = Math.min(W - 2, Math.floor(x)), j = Math.min(H - 2, Math.floor(y)), t = (a, b) => [0, 1, 2].map(k => f(data[(b * W + a) * 4 + k])); c = mx(c, mx(mx(t(i, j), t(i + 1, j), x - i), mx(t(i, j + 1), t(i + 1, j + 1), x - i), y - j).map(q => q * v('uAir').x), clear); }
    const g = clamp(sy * 4 + 0.25), az = cs * 0.5 + 0.5, low = mx([0.85, 0.16, 0.08], [1, 0.42, 0.12], st(0, 0.06, h)), up = mx([1, 0.72, 0.32], top.map((q, k) => q * 0.4 + [0.55, 0.18, 0.42][k] * 0.6), st(0.12, 0.45, h)); let band = mx(low, up, st(0.04, 0.2, h)); band = mx(band, [0.7, 0.17, 0.25], (1 - g) * 0.45 * st(0, 0.3, h));
    c = mx(c, band.map(q => q * 1.25), clamp(dusk * Math.pow(az, 1.6 + 2 * g) * Math.exp(-h * (3.2 - dusk * 1.4)) * 1.35 * (1 - 0.5 * clear)) * (1 - cloud * 0.6)); const town = v('glow') * night * Math.exp(-h * 9) * 0.055 * (1 + cloud * 1.5); return c.map((q, k) => q + [1, 0.6, 0.36][k] * town); };
  return { U, update() { const due = n++ % 10 === 0; if (!S && due) S = (scene.children.find(m => m.material && m.material.uniforms && m.material.uniforms.tAir) || {}).material?.uniforms; if (!S) return; const d = S.sunDir.value; if (!due && d.distanceToSquared(last) < 1e-4) return; last.copy(d); // (at once after a jump in time)
     U.uLkSun.value.set(d.x, d.z); if (U.uLkSun.value.lengthSq() < 1e-6) U.uLkSun.value.set(1, 0); U.uLkSun.value.normalize(); for (let a = 0; a < 3; a++) for (let h = 0; h < 4; h++) U.uLkSky.value[a * 4 + h].fromArray(look(a - 1, SKY_H[h])); } };
}
const SKY_GLSL = /* glsl */`
uniform vec3 uLkSky[12]; uniform vec2 uLkSun;
vec3 lakeSky(vec3 r) { float c = dot(r.xz, uLkSun) / max(length(r.xz), 1e-4), h = max(abs(r.y), 0.02), k = min(abs(c), 1.0), a = clamp((h - 0.02) / 0.13, 0.0, 1.0), b = clamp((h - 0.15) / 0.25, 0.0, 1.0), e = clamp((h - 0.4) / 0.6, 0.0, 1.0);
  vec3 s = mix(mix(mix(uLkSky[4], uLkSky[5], a), uLkSky[6], b), uLkSky[7], e), t = c > 0.0 ? mix(mix(mix(uLkSky[8], uLkSky[9], a), uLkSky[10], b), uLkSky[11], e) : mix(mix(mix(uLkSky[0], uLkSky[1], a), uLkSky[2], b), uLkSky[3], e); return mix(s, t, k * k); }
`;

function waterMaterial(THREE, WU, normals, grab, skyU) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, envMapIntensity: 1, transparent: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU, grab.U, grab.waves.U(WATERS.lake), skyU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec4 vD; varying vec3 vWP; uniform float uTime, uWind;\n#define WV_N ' + grab.waves.n + '.0\n' + WAVE_GLSL + WAVES_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vD = aD; vWP = (modelMatrix * vec4(position, 1.0)).xyz; { float w = smoothstep(260.0, 120.0, distance(vWP, cameraPosition)); if (w > 0.0) { vec3 l = lakeLap(vWP.xz, aD.x, uWind * (0.4 + 0.6 * aD.w), uTime, aD.yz); transformed.y += (l.x + (wavesV(vWP.xz, 5.0).x + ripples(vWP.xz).x * 0.6) * smoothstep(0.0, -10.0, aD.x)) * w; } }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vD; varying vec3 vWP; uniform float uTime, uWind, uDay, uRain;\n#define WV_N ' + grab.waves.n + '.0\n' + NOISE + WAVE_GLSL + WAVES_GLSL + GRAB_GLSL + SKY_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = vWP.xz; float lDist = vViewPosition.z, w = clamp(uWind * (0.45 + 0.55 * vD.w), 0.12, 2.2);
        // the wind's waves, all of them (waves.js), smaller in the lee of the shore and on a pond, with slicks of still water between; and what boats, swimmers and drops have set going
        float gust = smoothstep(0.3, 0.75, lF(lp * 0.017 - vec2(0.35, 0.9) * uTime * 0.05 * w)), slick = smoothstep(0.62, 0.8, lN(lp * vec2(0.012, 0.045) + 3.7)) * (1.0 - smoothstep(0.9, 1.5, w));
        float rk = (0.75 + 0.35 * gust) * (1.0 - 0.45 * slick) * mix(0.55, 1.0, vD.w) * mix(0.4, 1.0, smoothstep(0.0, -14.0, vD.x)); vec4 wv = waves(lp), rp = ripples(lp); wv *= vec4(vec3(rk), rk * rk);
        vec2 slope = lakeLap(lp, vD.x, w, uTime, vD.yz).yz / (1.0 + lDist * 0.01) + wv.yz + rp.yz;
        if (uRain > 0.01 && lDist < 60.0) for (int i = 0; i < 2; i++) { // rings where the drops land
          vec2 g = lp * (i == 0 ? 2.1 : 3.3) + float(i) * 5.3, c = floor(g), f = fract(g) - 0.5; float h = lH(c + float(i) * 17.0), t = fract(uTime * 1.1 + h * 9.0), q = lH(c + floor(uTime * 1.1 + h * 9.0) * 3.1);
          if (q < uRain) { vec2 o = f - (vec2(lH(c + 3.3), lH(c + 8.1)) - 0.5) * 0.4; float r = length(o), e = (r - t * 0.45) * 38.0; slope += o / max(r, 1e-3) * sin(e) * exp(-e * e * 0.12) * (1.0 - t) * 0.5 * (1.0 - smoothstep(25.0, 60.0, lDist)); } }
        // what's under it: the bed on screen, or by the distance to the shore when there's no copy of the picture
        float depth = vD.x > 0.0 ? 0.03 : max(0.02, -vD.x * (0.2 - 0.012 * vD.x)); vec3 under = vec3(0.1, 0.075, 0.045) * (0.3 + 0.7 * uDay) * (0.75 + 0.5 * lN(lp * 1.7)); float path = depth / max(0.12, abs(normalize(vWP - cameraPosition).y));
        if (uGrab.z > 0.5) { // how deep it is under the spot you see. Further out than the terrain's fine cells, by the distance to the shore: what is drawn under it ends in steps there; a shelf or a shoal you can see stays what it is
          vec4 g = gRefract(slope, lDist); under = g.rgb; float seen = g.w / lDist * abs(vWP.y - cameraPosition.y); depth = max(seen, 0.0) + min(max(depth - seen, 0.0), 5.0) * smoothstep(-2.5, -7.5, vD.x + (lF(lp * 0.13 + 6.0) - 0.5) * 3.0) * smoothstep(1.7, 3.3, seen); }
        // light bends down as it goes in: from the bank you look into the water far more steeply than at it, so sand under half a metre shows from wherever you stand
        float dn = abs(normalize(vWP - cameraPosition).y), bent = sqrt(1.0 - (1.0 - dn * dn) / 1.777); path = depth * (1.0 / bent + 1.1); // (there and back: the sun's way in, and yours)
        { // the sun through the waves: each crest is a lens and each trough spreads the light, so a net of bright lines swims over the bed with the very waves above it, sharp a foot down, gone two metres down
          float cd = max(length(dFdx(lp)), length(dFdy(lp))), on = smoothstep(0.02, 0.16, depth) * exp(-depth * 0.9) * (1.0 - smoothstep(0.04, 0.13, cd)) * uDay * (1.0 - uRain);
          if (on > 0.004) { const float e = 0.07; float a = 0.62 * depth / e; vec2 c = lp + vec2(0.3, 0.5) * depth, w0 = waves(c).yz, wx = waves(c + vec2(e, 0.0)).yz - w0, wz = waves(c + vec2(0.0, e)).yz - w0;
            float J = (1.0 + a * wx.x) * (1.0 + a * wz.y) - a * a * wx.y * wz.x; under *= mix(1.0, clamp(1.0 / max(abs(J), 0.24), 0.62, 3.0), on * 0.8); } }
        vec3 through = exp(-path * mix(vec3(1.25, 1.0, 1.75), vec3(0.6, 0.35, 0.29), vD.w));                    // a pond is full of silt and tannin (blue goes first); the reservoir is clear: red goes first, so its sand turns olive, then teal, then is lost in the blue
        // foam: whitecaps in a blow, and the thin line that comes and goes where the water laps the bank
        float cap = smoothstep(0.66, 0.82, lF(lp * 0.33 - uTime * vec2(0.1, 0.24)) + gust * 0.12) * smoothstep(1.15, 1.9, w) * smoothstep(-8.0, -30.0, vD.x);
        float lap = 0.5 + 0.5 * sin(vD.x * 1.5 - uTime * 1.9 + sin(dot(lp, vec2(0.11, 0.07))) * 1.4), shallow = depth;
        float bub = smoothstep(0.35, 0.75, lN(lp * 38.0 + uTime * 0.3)) * 0.6 + smoothstep(0.45, 0.8, lN(lp * 91.0 - uTime * 0.2)) * 0.4;
        float edge = (1.0 - smoothstep(0.004, 0.014 + 0.022 * lap, shallow)) * smoothstep(0.38, 0.66, lF(lp * 1.7 + vec2(uTime * 0.12, -uTime * 0.09))) * bub * w * (0.25 + 0.75 * vD.w);
        float foam = clamp(max(cap * 0.8 + edge * 0.6, rp.w * 0.85), 0.0, 0.85);
        diffuseColor.rgb = mix(mix(mix(vec3(0.036, 0.038, 0.018), vec3(0.03, 0.056, 0.05), vD.w), mix(vec3(0.014, 0.02, 0.011), vec3(0.015, 0.04, 0.058), vD.w), smoothstep(0.3, 3.4, depth)), vec3(0.62, 0.62, 0.58), foam); // what the water itself sends back: a dull teal over the shelf, grey-blue over the deep (a pond: silt, then black-green)`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(waveRough(0.05, wv.w), 0.7, foam);') // (far off, the waves too small to see spread the light)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(waveNormal(slope, normalize(cameraPosition - vWP)), 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
        { // water the wind has roughened is no mirror. Of its waves you see the sides that face you, so it shows sky from higher up than a mirror would, less of it at a low angle, and the far bank only as a tall soft smear
          vec3 V = normalize(vViewPosition), Vw = normalize(cameraPosition - vWP); float cv = clamp(dot(normal, V), 0.03, 1.0), rough2 = wv.w * (1.0 - foam), s1 = sqrt(rough2), F = 0.02 + 0.98 * pow(1.0 - cv, 5.0 * exp(-2.69 * s1)) / (1.0 + 22.7 * s1 * sqrt(s1)); // (the mean over the waves too small to see: Bruneton, Neyret and Holzschuch 2010)
          float flatV = length(Vw.xz), lift = min(0.5 * rough2 * flatV / max(Vw.y, 0.02), 0.9 * s1); vec3 toMe = vec3(Vw.x, 0.0, Vw.z) / max(flatV, 1e-3);
          vec3 seenN = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y) + toMe * lift), 0.0)).xyz), flat3 = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * 0.45, 1.0, -slope.y * 0.45) + toMe * lift * 0.35), 0.0)).xyz), R = reflect(-V, flat3); // (the marched ray takes less of the ripples: the rest is in the smear)
          vec3 sky = lakeSky(reflect(-Vw, normalize(vec3(-slope.x, 1.0, -slope.y) + toMe * lift)));
          #if defined(USE_ENVMAP) && defined(STANDARD)
          sky = max(sky, getIBLRadiance(V, seenN, waveRough(0.05, rough2 * 0.5))); // (with its clouds)
          #endif
          sky *= F;
          vec4 hit = F > 0.03 ? gSmear(-vViewPosition, R, s1 * 1.5 + min(0.12, 0.7 * length(fwidth(slope)))) : vec4(0.0);
          vec3 spec = reflectedLight.directSpecular + mix(sky, hit.rgb * F, hit.a * (1.0 - foam));
          vec3 body = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, T = through * (1.0 - foam) * (1.0 - F);
          outgoingLight = body * (1.0 - T) + under * T + spec; diffuseColor.a = 1.0 - smoothstep(0.0, 1.2, vD.x) * step(uGrab.z, 0.5); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'lake6'; return m;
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

export let lakeWaves = null; // the waves the lakes lie under, once there is water: for what a town sets afloat (its wake, how it rides)
export function lakeWater(THREE, scene, L, o) {
  lakeWaves = o.grab.waves;
  const light = skyLight(THREE, scene), mat = waterMaterial(THREE, o.WU, o.normals, o.grab, light.U), shoreMat = shoreMaterial(THREE, o.WU, o.ground), reedGeo = reedGeometry(THREE), meshes = [], reeds = [];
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
  return { mat, shoreMat, meshes, reeds, update(camera) { light.update(); for (const m of reeds) m.visible = m.boundingSphere.center.distanceTo(camera.position) < 260; } };
}
