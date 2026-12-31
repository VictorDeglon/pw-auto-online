// The land round the raceways: one ground, painted from the game's own scans by what lies there. No photo of it exists, so a mask says
// (1 m or so a pixel): how far from the road's edge, where the gravel traps are, where it is worn bare, where someone waters.
//   landMask({ S, hw, b, trap, bare, green })   trap(i, side) 0..1 for sample i of the course (side +1 left of travel)   -> { tex, rect, at(x, z) }
//   landMaterial(T, mask)                        T: the game's surfaces (setkit.js)
//   NOISE                                        GLSL shared with the road (tarmac.js)
// Everything is worked out in the arena's own metres (a position before it is moved out to the arena, 100 km east): there floats still count millimetres.
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';

export const NOISE = /* glsl */`
float h21(vec2 p) { uvec2 q = uvec2(ivec2(p)); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 p) { return 0.55 * vn(p) + 0.29 * vn(p * 2.07 + 17.1) + 0.16 * vn(p * 4.3 + 5.7); }
const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);
float vn3(vec3 p) { float k = floor(p.z), f = p.z - k; f = f * f * (3.0 - 2.0 * f); return mix(vn(p.xy + k * 37.0), vn(p.xy + (k + 1.0) * 37.0), f); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
export const CLUMP = (x, z) => Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017 - 0.7) + Math.sin(x * 0.047 - z * 0.039) * 0.6; // where the brush stands together (the ground under it is darker: the same sum in landMaterial)
export const NEAR = -4, FAR = 28; // metres from the road's edge the mask can tell apart

export function landMask({ S, hw, b, trap = () => 0, bare = [], green = [], ends = [] }) { // ends: what is paved before the start and past the finish (tarmac.js)
  const { THREE } = ctx, m = 60, x0 = b[0] - m, z0 = b[1] - m, w = b[2] - b[0] + m * 2, h = b[3] - b[1] + m * 2, px = Math.max(1, Math.max(w, h) / 1024), nx = Math.ceil(w / px), nz = Math.ceil(h / px), D = new Uint8Array(nx * nz * 4);
  for (let i = 0; i < nx * nz; i++) D[i * 4] = 255;
  const course = (S, hw, trap) => { const n = S.n, reach = hw + FAR, segs = S.closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n, ax = S.s[i * 2], az = S.s[i * 2 + 1], ex = S.s[j * 2] - ax, ez = S.s[j * 2 + 1] - az, l2 = ex * ex + ez * ez, L = Math.sqrt(l2), tl = trap(i, 1), tr = trap(i, -1);
    const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ex) - reach - x0) / px)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, ax + ex) + reach - x0) / px)), k0 = Math.max(0, Math.floor((Math.min(az, az + ez) - reach - z0) / px)), k1 = Math.min(nz - 1, Math.ceil((Math.max(az, az + ez) + reach - z0) / px));
    for (let k = k0; k <= k1; k++) for (let q = i0; q <= i1; q++) {
      const x = x0 + (q + 0.5) * px - ax, z = z0 + (k + 0.5) * px - az, t = Math.max(0, Math.min(1, (x * ex + z * ez) / l2)), d = Math.hypot(x - ex * t, z - ez * t) - hw; if (d > FAR) continue; const o = (k * nx + q) * 4, v = Math.max(0, Math.round((d - NEAR) / (FAR - NEAR) * 255));
      if (v < D[o]) { D[o] = v; const left = (x * ez - z * ex) / L > 0, T = left ? tl : tr; D[o + 1] = Math.round(255 * T * Math.min(1, Math.max(0, (FAR * 0.5 - d) / 3))); }
    }
  } };
  course(S, hw, trap); for (const E of ends) { const m = E.n - 1, q = Math.min(Math.round(E.hw / E.step), m >> 1), a = E.d0 === 0 ? 0 : q, b = E.d1 === 0 ? m : m - q; course({ s: E.s.slice(a * 2, b * 2 + 2), n: b - a + 1, step: E.step, closed: false }, E.hw, () => 0); } // (drawn round at its ends, so it stops that much short)
  const lay = (list, c) => { for (const [cx, cz, hx, hz, ry = 0, soft = 6, v = 1] of list) { const R = Math.hypot(hx, hz) + soft, cs = Math.cos(ry), sn = Math.sin(ry); for (let k = Math.max(0, Math.floor((cz - R - z0) / px)); k < Math.min(nz, (cz + R - z0) / px); k++) for (let q = Math.max(0, Math.floor((cx - R - x0) / px)); q < Math.min(nx, (cx + R - x0) / px); q++) {
    const x = x0 + (q + 0.5) * px - cx, z = z0 + (k + 0.5) * px - cz, u = Math.abs(x * cs - z * sn) - hx, w2 = Math.abs(x * sn + z * cs) - hz, d = Math.max(u, w2), o = (k * nx + q) * 4 + c; if (d < soft) D[o] = Math.max(D[o], Math.round(255 * v * Math.min(1, 1 - d / soft))); } } }; // [x, z, half sizes, turn, how soft its edge, how much]
  lay(bare, 2); lay(green, 3);
  const tex = new THREE.DataTexture(D, nx, nz, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, rect: [x0, z0, nx * px, nz * px], at: (x, z) => { const q = Math.floor((x - x0) / px), k = Math.floor((z - z0) / px); if (q < 0 || k < 0 || q >= nx || k >= nz) return [FAR, 0, 0, 0]; const o = (k * nx + q) * 4; return [D[o] / 255 * (FAR - NEAR) + NEAR, D[o + 1] / 255, D[o + 2] / 255, D[o + 3] / 255]; } };
}

// strip: true for the strip along the road (hills): the wide mesh leaves out what the strip draws
// way: a dirt lane along x where the mask says bare (the jump club): packed, dusty, wheel tracks end to end
export function landMaterial(T, mask, { strip = false, cut = -0.5, seed = 0, way = false } = {}) {
  const { THREE } = ctx, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, polygonOffset: strip, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const U = { uMask: { value: mask.tex }, uRect: { value: mask.rect }, uCut: { value: cut }, uSeed: { value: seed }, tG: { value: T.lawn.c }, tGn: { value: T.lawn.n }, tD: { value: T.dg.c }, tDn: { value: T.dg.n }, tR: { value: T.gravel.c }, tRn: { value: T.gravel.n }, tS: { value: T.trail.c }, tSn: { value: T.trail.n } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vL; uniform sampler2D uMask, tG, tGn, tD, tDn, tR, tRn, tS, tSn; uniform vec4 uRect; uniform float uCut, uSeed; vec2 lN = vec2(0.0); float lR = 1.0;\n` + NOISE)
      .replace('#include <map_fragment>', /* glsl */`{
        vec2 w = vL, t2 = TURN * w; float dz = length(vViewPosition), near = 1.0 - smoothstep(35.0, 120.0, dz); vec4 k = texture2D(uMask, (w - uRect.xy) / uRect.zw); float sd = k.r * ${(FAR - NEAR).toFixed(1)} + ${NEAR.toFixed(1)}; if (sd < uCut) discard;
        vec2 s = w + uSeed; float n1 = fb(s * 0.0125), n2 = fb(s * 0.075 + 7.0), n3 = fb(s * 0.62 + 3.0), fine = vn(s * 5.0);
        // how much of each lies here: every edge breaks up into the next one clump by clump
        float trap = smoothstep(0.4, 0.56, k.g + (n3 - 0.5) * 0.4), worn = 1.0 - smoothstep(0.6, 6.5, sd + (n2 - 0.5) * 7.0 + (n3 - 0.5) * 2.5), bare = smoothstep(0.42, 0.62, n1 * 0.42 + n2 * 0.4 + n3 * 0.16 + k.b * 0.6 - 0.02);
        worn *= 1.0 - 0.85 * smoothstep(0.3, 0.7, k.a); bare = clamp(max(bare * (1.0 - k.a), worn), 0.0, 1.0); float wet = smoothstep(0.4, 0.7, k.a + (n3 - 0.5) * 0.35) * (1.0 - worn), mown = 1.0 - smoothstep(12.0, 22.0, sd + (n2 - 0.5) * 5.0);
        // dry grass: the turf scan's blades, bleached to straw; greyer and thinner where the soil is poor, a green weed here and there
        vec4 ga = texture2D(tG, w / 1.7), gb = texture2D(tG, t2 / 2.3 + 0.3); float gm = smoothstep(0.35, 0.65, vn(s * 0.31)), gl = lum(mix(ga.rgb, gb.rgb, gm)) / 0.147;
        vec3 straw = mix(vec3(0.325, 0.232, 0.112), vec3(0.235, 0.187, 0.112), smoothstep(0.3, 0.7, n2)); straw = mix(straw, vec3(0.36, 0.275, 0.15), smoothstep(0.55, 0.8, n3) * 0.6); straw = mix(straw, vec3(0.13, 0.128, 0.058), smoothstep(0.6, 0.95, vn(s * 0.21 + 40.0) + (n3 - 0.5) * 0.55 + (fine - 0.5) * 0.25) * 0.5 * (1.0 - 0.6 * mown));
        vec3 grass = straw * mix(1.0, 0.3 + 0.7 * gl, 0.35 + 0.55 * near); float dry = smoothstep(0.38, 0.66, n2 * 0.5 + vn(s * 0.23 + 21.0) * 0.3 + n3 * 0.2), mow = 0.93 + 0.14 * smoothstep(-0.25, 0.25, sin(sd * 2.1)); grass = mix(grass, mix(mix(vec3(0.088, 0.103, 0.036), vec3(0.145, 0.138, 0.056), n3), straw * 0.82, dry * 0.75) * mow * mix(1.0, 0.3 + 0.7 * gl, 0.4 + 0.6 * near), wet); /* the lawn by the pits: watered when somebody thinks of it, mown along the road */
        // bare ground: decomposed granite, stonier in places
        float st = smoothstep(0.45, 0.6, vn(s * 0.17 + 9.0) * 0.7 + n3 * 0.3); vec3 da = texture2D(tD, w / 3.1).rgb, db = texture2D(tD, t2 / 4.3 + 0.2).rgb, so = mix(da, db, gm) * vec3(0.98, 1.1, 1.38), sg = texture2D(tS, t2 / 2.9).rgb * vec3(1.04, 1.0, 0.94); so = mix(so, sg, st); so *= 0.86 + 0.28 * n2; so = mix(so, vec3(lum(so)) * vec3(1.18, 1.0, 0.78), 0.35);
        // wheels have gone through it: two dark lines and pale dust between, along the road
        float rut = (smoothstep(0.35, 0.0, abs(sd - 1.5 - (n2 - 0.5) * 1.6)) + smoothstep(0.35, 0.0, abs(sd - 3.1 - (n2 - 0.5) * 1.6))) * worn * smoothstep(0.35, 0.6, vn(s * 0.03 + 60.0)); so *= 1.0 - 0.3 * rut;
        ${way ? `float on = smoothstep(0.45, 0.8, k.b + (n3 - 0.5) * 0.5 + (n2 - 0.5) * 0.25), tz = w.y + 0.5 * sin(w.x * 0.012 + w.y * 0.05), tk = smoothstep(0.52, 0.7, vn(vec2(w.x * 0.011 + 3.0, tz * 1.9))) * (0.5 + 0.5 * vn(vec2(w.x * 0.05, tz * 3.0))), du = smoothstep(0.45, 0.75, vn(vec2(w.x * 0.03 + 9.0, tz * 0.7 + 30.0)));
        so = mix(so, so * vec3(0.86, 0.76, 0.64) * (1.0 - 0.34 * tk) * (1.0 + 0.3 * du), on); bare = max(bare, on);` : ''}
        // gravel traps, raked along the bend
        vec3 gr = mix(texture2D(tR, w / 1.9).rgb, texture2D(tR, t2 / 2.6).rgb, gm) * vec3(0.86, 0.8, 0.72); float rk = sin(sd * 11.0 + n3 * 1.5), rakeOn = near * trap * 0.7; gr *= (0.86 + 0.2 * n3) * (1.0 + 0.16 * rk * rakeOn); gr = mix(gr, so, 0.35 * smoothstep(0.5, 0.75, n2));
        float gh = clamp(bare + (0.62 - gl * 0.5) * 0.5 * near * step(0.02, bare) * (1.0 - bare), 0.0, 1.0); gh = smoothstep(0.35, 0.65, gh); // (a blade stands over the soil round it)
        float cl = sin(w.x * 0.021 + 1.3) * cos(w.y * 0.017 - 0.7) + sin(w.x * 0.047 - w.y * 0.039) * 0.6, m2 = vn(s * 0.23 + 21.0), lit = smoothstep(0.3, 1.25, cl + (n3 - 0.5) * 1.1 + (n2 - 0.5) * 1.5 + (m2 - 0.5) * 1.3) * smoothstep(8.0, 14.0, sd) * (1.0 - k.b); // litter under the brush
        vec3 c = mix(grass, so, gh); c = mix(c, vec3(0.115, 0.092, 0.058) * (0.7 + 0.6 * n3), 0.6 * lit); float away = smoothstep(170.0, 900.0, dz), dn = smoothstep(0.34, 0.72, n1 * 0.55 + n2 * 0.3 + 0.12 * cl + 0.16) * 0.55 + 0.38 * away, bu = smoothstep(-0.04, 0.12, dn - 0.12 - 0.8 * (0.55 * m2 + 0.45 * n3)) * smoothstep(90.0, 260.0, dz) * smoothstep(9.0, 16.0, sd) * (1.0 - k.b) * (1.0 - wet); c = mix(c, vec3(0.098, 0.09, 0.05) * (0.7 + 0.7 * n3), bu * 0.75); /* past the bushes that stand there: from far off and low down brush hides the ground between */ c = mix(c, gr, trap); c *= 0.9 + 0.2 * n1;
        diffuseColor.rgb = c; if (near > 0.0) { vec2 a = texture2D(tGn, w / 1.7).xy * 2.0 - 1.0, d = mix(texture2D(tDn, w / 3.1).xy, texture2D(tSn, t2 / 2.9).xy, st) * 2.0 - 1.0, r = texture2D(tRn, w / 1.9).xy * 2.0 - 1.0; lN = mix(mix(a * 1.1, d * 1.2, gh), r * 1.2, trap) * near; }
        lR = mix(0.97, 0.9, trap);
      }`)
      .replace('#include <fog_fragment>', '{ vec3 clearAir = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(clearAir, gl_FragColor.rgb, mix(1.0, 0.36, smoothstep(120.0, 700.0, length(vViewPosition)))); }') // (the plain never thins out more than the hills that stand behind it)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * vec3(lN.x, 0.0, -lN.y));');
  };
  m.customProgramCacheKey = () => way ? 'raceland5way' : 'raceland5'; return m;
}
