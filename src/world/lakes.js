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
//   const W = lakeWater(THREE, scene, L, { WU, normals, grab, groundAt })     W.update(camera)
import { GRAB_GLSL } from './waterfx.js';
const RIM = 24, BIN = 16, FAR = 99;

function hh(i, j) { let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hh(i, j), b = hh(i + 1, j), c = hh(i, j + 1), d = hh(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function inside(x, z, p) { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) c = !c; } return c; }

export function planLakes(areas, natural) {
  const list = [], bins = new Map(), key = (i, j) => i * 65536 + j;
  for (const a of areas) {
    if (a[0] !== 0) continue; const p = a[1], n = p.length / 2; if (n < 3) continue;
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
  // the distance to the waterline, which isn't the map's straight-sided outline: it wanders a metre or so either way
  function at(x, z) {
    out.d = FAR; out.L = null; const B = bins.get(key(Math.floor(x / BIN), Math.floor(z / BIN))); if (!B) return out;
    for (const b of B) { let d = -FAR; if (b.e) { let m = 1e18; for (let i = 0; i < b.e.length; i += 4) { const ax = b.e[i], az = b.e[i + 1], dx = b.e[i + 2] - ax, dz = b.e[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-6))), q = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2; if (q < m) m = q; }
      d = (inside(x, z, b.L.p) ? -1 : 1) * Math.sqrt(m) + (vn(x / 11, z / 11) - 0.5) * 2.4 + (vn(x / 3.3 + 7, z / 3.3) - 0.5) * 0.8; } if (!out.L || d < out.d) { out.d = d; out.L = b.L; } }
    return out;
  }
  const bed = (L, s) => Math.min(L.deep, s * (0.2 + 0.012 * s)); // s metres out from the waterline: how deep
  function shape(x, z, h) {
    const q = at(x, z), L = q.L, d = q.d; if (!L) return h;
    if (d <= 0) return Math.min(h, L.y - Math.max(0.02, bed(L, -d))); if (d >= RIM) return h;
    const k = vn(x / 38 + 3, z / 38 + 9), lo = L.y + 0.03 + Math.min(d, 5) * (0.09 + 0.16 * k), hi = L.y + 0.12 + d * (0.3 + 1.1 * k * k); // a beach where k is low, a cut bank where it's high
    if (h < lo) return h + (lo - h) * (1 - sst(9, RIM, d));                // land lower than the water beside it (the data's own error, or a dam's far side): banked up
    return h > hi ? h - (h - hi) * (1 - sst(3, 15, d)) : h;                // land standing over it: laid back
  }
  return { list, dist: (x, z) => at(x, z).d, at, shape, bed,
    // the terrain cells the waterline runs through, cut n x n finer. pos(i, j, out) -> world x, z of a post of the grid
    // (fractions too); G, nx, ny: its heights; skip(x, z): not here (a road's own ground). -> Map k -> heights (n + 1)^2
    refine({ G, nx, ny, pos, n = 5, cell, skip }) {
      const M = new Map(), P = [0, 0], lerp = (a, b, t) => a + (b - a) * t;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        pos(i + 0.5, j + 0.5, P); if (Math.abs(at(P[0], P[1]).d) > cell * 0.75 + 4) continue; let bad = false;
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
const WAVES = [[0.42, 0.91, 0.31, 1.75], [-0.18, 0.98, 0.52, 2.26], [0.77, 0.64, 0.83, 2.85], [-0.6, 0.8, 1.37, 3.66]]; // direction, wave number, speed (deep water: w = sqrt(g k))
const WAVE_GLSL = /* glsl */`
// height and slope of the waves at p: d metres from the shore (under 0: over water), w the wind, sh the way to the shore
vec3 lakeWave(vec2 p, float d, float w, float t, vec2 sh) {
  float open = smoothstep(-2.0, -34.0, d), a0 = (0.018 + 0.05 * open) * w; vec3 r = vec3(0.0);
  ${WAVES.map(([x, z, k, s], i) => `{ vec2 q = vec2(${x.toFixed(3)}, ${z.toFixed(3)}); float ph = dot(q, p) * ${k.toFixed(3)} - t * ${s.toFixed(3)} + sin(dot(p, vec2(0.021, -0.017)) * ${(i + 1).toFixed(1)}) * 1.3, a = a0 * ${(1 / (1 + i * 0.75)).toFixed(3)}; r += vec3(sin(ph) * a, q * cos(ph) * a * ${k.toFixed(3)}); }`).join('\n  ')}
  float near = smoothstep(-16.0, -3.0, d) * smoothstep(1.0, -1.2, d), k = 1.5, ph = d * k - t * 1.9 + sin(dot(p, vec2(0.11, 0.07))) * 1.4, a = 0.022 * (0.6 + 0.5 * w) * near; // turning in to the shore
  float c = sin(ph); r += vec3((c * abs(c) * 0.5 + c * 0.5) * a, sh * cos(ph) * a * k); return r; }
`;
const NOISE = /* glsl */`
float lH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float lN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lH(i), lH(i + vec2(1, 0)), f.x), mix(lH(i + vec2(0, 1)), lH(i + vec2(1, 1)), f.x), f.y); }
float lF(vec2 p) { return lN(p) * 0.55 + lN(p * 2.13 + 7.3) * 0.3 + lN(p * 4.37 + 1.9) * 0.15; }
`;

function waterMaterial(THREE, WU, normals, grab) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, envMapIntensity: 1, transparent: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU, grab.U, { uWN: { value: normals } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aD; varying vec3 vD; varying vec3 vWP; uniform float uTime, uWind;\n' + WAVE_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vD = aD; vWP = (modelMatrix * vec4(position, 1.0)).xyz; { float w = smoothstep(260.0, 120.0, distance(vWP, cameraPosition)); if (w > 0.0) transformed.y += lakeWave(vWP.xz, aD.x, uWind, uTime, aD.yz).x * w; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vD; varying vec3 vWP; uniform sampler2D uWN; uniform float uTime, uWind, uDay, uRain;\n' + NOISE + WAVE_GLSL + GRAB_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = vWP.xz; float lDist = vViewPosition.z, w = clamp(uWind, 0.2, 2.2);
        // gusts: patches of ripples crossing with the wind, slicks of still water between them
        float gust = smoothstep(0.3, 0.75, lF(lp * 0.017 - vec2(0.35, 0.9) * uTime * 0.05 * w)), slick = smoothstep(0.62, 0.8, lN(lp * vec2(0.012, 0.045) + 3.7)) * (1.0 - smoothstep(0.9, 1.5, w));
        float rk = (0.35 + 0.85 * gust) * (1.0 - 0.75 * slick) * (0.45 + 0.5 * w) * mix(0.45, 1.0, smoothstep(0.0, -12.0, vD.x)); // (sheltered along the shore)
        vec2 a1 = texture2D(uWN, lp * 0.043 + uTime * vec2(0.011, 0.024) * w).xy * 2.0 - 1.0, a2 = texture2D(uWN, lp * vec2(0.127, 0.113) - uTime * vec2(0.029, -0.041) * w).xy * 2.0 - 1.0, a3 = texture2D(uWN, lp * 0.37 + uTime * vec2(-0.05, 0.062)).xy * 2.0 - 1.0;
        float fd = 1.0 / (1.0 + lDist * 0.006), ff = 1.0 / (1.0 + lDist * 0.03);
        vec2 slope = lakeWave(lp, vD.x, w, uTime, vD.yz).yz * (0.35 + 0.65 * fd) + (a1 * 0.1 + a2 * 0.11 * fd + a3 * 0.09 * ff) * rk;
        if (uRain > 0.01 && lDist < 60.0) for (int i = 0; i < 2; i++) { // rings where the drops land
          vec2 g = lp * (i == 0 ? 2.1 : 3.3) + float(i) * 5.3, c = floor(g), f = fract(g) - 0.5; float h = lH(c + float(i) * 17.0), t = fract(uTime * 1.1 + h * 9.0), q = lH(c + floor(uTime * 1.1 + h * 9.0) * 3.1);
          if (q < uRain) { vec2 o = f - (vec2(lH(c + 3.3), lH(c + 8.1)) - 0.5) * 0.4; float r = length(o), e = (r - t * 0.45) * 38.0; slope += o / max(r, 1e-3) * sin(e) * exp(-e * e * 0.12) * (1.0 - t) * 0.5 * (1.0 - smoothstep(25.0, 60.0, lDist)); } }
        // what's under it: the bed on screen, or by the distance to the shore when there's no copy of the picture
        float depth = vD.x > 0.0 ? 0.03 : max(0.02, -vD.x * (0.2 - 0.012 * vD.x)); vec3 under = vec3(0.1, 0.075, 0.045) * (0.3 + 0.7 * uDay) * (0.75 + 0.5 * lN(lp * 1.7)); float path = depth / max(0.12, abs(normalize(vWP - cameraPosition).y));
        if (uGrab.z > 0.5) { vec4 g = gRefract(slope, lDist); under = g.rgb; path = g.w; }
        vec3 through = exp(-path * vec3(0.95, 0.52, 0.74));                                                    // red goes first, blue in the green water next
        // foam: whitecaps in a blow, and the thin line that comes and goes where the water laps the bank
        float cap = smoothstep(0.66, 0.82, lF(lp * 0.33 - uTime * vec2(0.1, 0.24)) + gust * 0.12) * smoothstep(1.15, 1.9, w) * smoothstep(-8.0, -30.0, vD.x);
        float lap = 0.5 + 0.5 * sin(vD.x * 1.5 - uTime * 1.9 + sin(dot(lp, vec2(0.11, 0.07))) * 1.4), shallow = min(path * 0.35, depth);
        float edge = (1.0 - smoothstep(0.015, 0.07 + 0.09 * lap, shallow)) * smoothstep(0.32, 0.62, lF(lp * 2.3 + vec2(uTime * 0.12, -uTime * 0.09))) * (0.35 + 0.4 * w);
        float foam = clamp(cap * 0.8 + edge * 0.55, 0.0, 0.9);
        diffuseColor.rgb = mix(mix(vec3(0.03, 0.05, 0.036), vec3(0.012, 0.034, 0.034), smoothstep(0.4, 4.0, depth)), vec3(0.8, 0.82, 0.8), foam); // green over the shallows' silt, black-green over the deep`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.04 + 0.05 * rk + min(0.16, lDist * 0.00022), 0.7, foam);') // (far off, the ripples too small to see spread the light)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition); float cv = clamp(dot(normal, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - max(cv, 0.06), 5.0);
          vec3 flat3 = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * 0.45, 1.0, -slope.y * 0.45)), 0.0)).xyz), R = reflect(-V, flat3); // (the marched ray takes less of the ripples: the rest is in the blur of the sky)
          vec4 hit = F > 0.03 ? gReflect(-vViewPosition, R) : vec4(0.0);
          vec3 spec = reflectedLight.directSpecular + mix(reflectedLight.indirectSpecular, hit.rgb * F, hit.a * (1.0 - foam));
          vec3 body = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, T = through * (1.0 - foam) * (1.0 - F);
          outgoingLight = body * (1.0 - T) + under * T + spec; diffuseColor.a = 1.0 - smoothstep(0.0, 1.2, vD.x) * step(uGrab.z, 0.5); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'lake1'; return m;
}

function shoreMaterial(THREE, WU) { // the band the water has worked: laid over the ground's own colour, clear at its upper edge
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying vec3 vWP; uniform float uTime, uWind;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = vWP.xz; float big = lF(lp * 0.21), fine = lF(lp * 3.1), wide = 1.6 + 3.6 * lN(lp * 0.05 + 4.0), s = vS + (big - 0.5) * 1.2;
        float dry = smoothstep(wide * 0.35, wide, s), run = 0.35 + 0.18 * sin(uTime * 1.9 * 0.5 + lp.x * 0.13 + lp.y * 0.09), wet = 1.0 - smoothstep(run, run + 0.9 + big, s);
        float stone = smoothstep(0.66, 0.74, lN(lp * 5.3)) * smoothstep(0.35, 0.6, big), grit = lH(floor(lp * 55.0));
        vec3 dg = mix(vec3(0.3, 0.235, 0.165), vec3(0.4, 0.33, 0.245), fine) * (0.86 + 0.28 * grit), mud = vec3(0.115, 0.09, 0.062) * (0.8 + 0.4 * fine);
        vec3 c = mix(dg, mud, smoothstep(0.55, 0.35, big) * (1.0 - dry)); c = mix(c, vec3(0.34, 0.33, 0.31) * (0.7 + 0.5 * lH(floor(lp * 5.3))), stone);
        float drift = (1.0 - smoothstep(0.1, 0.45, abs(s - wide * 0.62 - (lN(lp * 0.4) - 0.5)))) * smoothstep(0.45, 0.6, lF(lp * vec2(1.7, 2.3))); c = mix(c, vec3(0.09, 0.07, 0.045), drift * 0.75); // reeds, bark and twigs left by higher water
        c *= mix(1.0, 0.46, wet); diffuseColor.rgb = c; diffuseColor.a = (1.0 - smoothstep(wide * 0.7, wide * 1.15, s + (fine - 0.5) * 0.9)) * smoothstep(-5.5, -2.5, vS);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.95, 0.32, wet * (1.0 - stone * 0.4));');
  };
  m.customProgramCacheKey = () => 'shore1'; return m;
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
  const mat = waterMaterial(THREE, o.WU, o.normals, o.grab), shoreMat = shoreMaterial(THREE, o.WU), reedGeo = reedGeometry(THREE), meshes = [], reeds = [];
  const reedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  reedMat.onBeforeCompile = sh => { sh.uniforms.uTime = o.WU.uTime; sh.uniforms.uWind = o.WU.uWind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 b = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = position.y * position.y * 0.035 * uWind; transformed.xz += vec2(sin(uTime * 1.7 + b.x * 0.4 + b.z * 0.3), cos(uTime * 1.3 + b.z * 0.5)) * k; }`); }; reedMat.customProgramCacheKey = () => 'tule1';
  const mesh = (P, attr, I, mt, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const n = new Float32Array(P.length); for (let k = 1; k < n.length; k += 3) n[k] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); for (const [k, a, s] of attr) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mt); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = true; scene.add(m); meshes.push(m); return m; };
  for (const q of L.list) {
    // the surface: a grid of 4 m posts, a little past the waterline (the bank covers its edge), each with its distance to the shore and the way there
    const S = 4, [x0, z0, x1, z1] = q.bb, i0 = Math.floor((x0 - 6) / S), j0 = Math.floor((z0 - 6) / S), nx = Math.ceil((x1 + 6) / S) - i0 + 1, nz = Math.ceil((z1 + 6) / S) - j0 + 1, D = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = L.at((i0 + i) * S, (j0 + j) * S); D[j * nx + i] = a.L === q ? a.d : FAR; }
    const id = new Int32Array(nx * nz).fill(-1), P = [], A = [], I = [], put = (i, j) => { const k = j * nx + i; if (id[k] >= 0) return id[k]; const d = v => Math.max(-FAR, Math.min(FAR, D[v])), gx = d(k + (i < nx - 1 ? 1 : 0)) - d(k - (i ? 1 : 0)), gz = d(k + (j < nz - 1 ? nx : 0)) - d(k - (j ? nx : 0)), l = Math.hypot(gx, gz) || 1; P.push((i0 + i) * S, q.y, (j0 + j) * S); A.push(Math.max(-60, Math.min(12, D[k])), gx / l, gz / l); return id[k] = P.length / 3 - 1; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, m = Math.min(D[k], D[k + 1], D[k + nx], D[k + nx + 1]); if (m > 0.4) continue; const a = put(i, j), b = put(i + 1, j), c = put(i, j + 1), d = put(i + 1, j + 1); I.push(a, c, b, b, c, d); }
    if (I.length) { const m = q.mesh = mesh(P, [['aD', A, 3]], I, mat, 'lake'); m.renderOrder = -1; m.onBeforeRender = o.grab.before; }
    // the shore: 1.6 m posts laid on the ground from just under water to a few metres up the bank
    { const S = 1.6, i0 = Math.floor((x0 - 9) / S), j0 = Math.floor((z0 - 9) / S), nx = Math.ceil((x1 + 9) / S) - i0 + 1, nz = Math.ceil((z1 + 9) / S) - j0 + 1, id = new Map(), P = [], A = [], I = [], dv = new Map(), dd = (i, j) => { const k = j * nx + i; let v = dv.get(k); if (v === undefined) { const a = L.at((i0 + i) * S, (j0 + j) * S); dv.set(k, v = a.L === q ? a.d : FAR); } return v; };
      const put = (i, j) => { const k = j * nx + i; let v = id.get(k); if (v === undefined) { const x = (i0 + i) * S, z = (j0 + j) * S; P.push(x, o.groundAt(x, z) + 0.02, z); A.push(dd(i, j)); id.set(k, v = P.length / 3 - 1); } return v; };
      for (let j = 0; j < nz - 1; j += 4) for (let i = 0; i < nx - 1; i += 4) { if (Math.abs(dd(i + 2, j + 2)) > 13) continue; for (let b = j; b < Math.min(nz - 1, j + 4); b++) for (let a = i; a < Math.min(nx - 1, i + 4); a++) { const m = [dd(a, b), dd(a + 1, b), dd(a, b + 1), dd(a + 1, b + 1)]; if (Math.min(...m) > 6.5 || Math.max(...m) < -5.5) continue; if (o.skip && o.skip((i0 + a + 0.5) * S, (j0 + b + 0.5) * S)) continue; const v = [put(a, b), put(a + 1, b), put(a, b + 1), put(a + 1, b + 1)]; I.push(v[0], v[3], v[1], v[0], v[2], v[3]); } }
      if (I.length) { const m = mesh(P, [['aS', A, 1]], I, shoreMat, 'shore'); m.geometry.computeVertexNormals(); m.renderOrder = -2; } }
    // the reeds: stands in the quiet stretches, thickest just out from the bank
    { const sp = new Map(), S = 0.9; for (let i = Math.floor((x0 - 3) / S); i <= (x1 + 3) / S; i++) for (let j = Math.floor((z0 - 3) / S); j <= (z1 + 3) / S; j++) { const x = (i + hh(i, j)) * S, z = (j + hh(j + 91, i)) * S, st = vn(x / 27 + 40, z / 27); if (st < 0.6) continue; const a = L.at(x, z); if (a.L !== q || a.d > 0.5 || a.d < -2.6 || hh(i + 5, j + 3) > (st - 0.6) * 3.2) continue; const k = Math.floor(x / 90) * 4096 + Math.floor(z / 90); let l = sp.get(k); if (!l) sp.set(k, l = []); l.push([x, Math.max(L.shape(x, z, 1e6), q.y - 0.8) - 0.05, z, hh(i, j + 7)]); }
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
      for (const l of sp.values()) { const m = new THREE.InstancedMesh(reedGeo, reedMat, l.length); l.forEach(([x, y, z, h], i) => { const s = 0.75 + h * 0.6; M.compose(v.set(x, y, z), Q.setFromAxisAngle(up, h * 40), sc.set(s * 1.1, s, s * 1.1)); m.setMatrixAt(i, M); }); m.computeBoundingSphere(); m.name = 'tules'; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); reeds.push(m); } }
  }
  return { mat, shoreMat, meshes, reeds, update(camera) { for (const m of reeds) m.visible = m.boundingSphere.center.distanceTo(camera.position) < 260; } };
}
