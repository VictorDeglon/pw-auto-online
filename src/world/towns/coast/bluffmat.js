// What the sea cliffs are made of: worn sandstone scans over the beds each stretch of coast has (bluff.js ROCKS), by how high in the wall a point lies.
// aRock: how much sand lies there, the wall's height, how much sky it sees, which rock.
import { coastStock } from './kit.js';
const shared = new WeakMap();
export function bluffStock(THREE) {
  if (shared.has(THREE)) return shared.get(THREE); const { FRAG, tex, NOISE, LIT, LAMPS } = coastStock(THREE);
  const rock = FRAG(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), sh => {
    for (const [k, n, s] of [['tRk', 'rockwhite_c', true], ['tRn', 'rockwhite_n'], ['tKc', 'bluff_c', true], ['tKn', 'bluff_n']]) sh.uniforms[k] = { value: tex(n, s) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRock; varying vec4 vRk; varying vec3 vWP, vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = aRock; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vRk; varying vec3 vWP, vWN; uniform sampler2D tRk, tRn, tKc, tKn, tSc, tSn; uniform vec4 uLP[${LAMPS}]; uniform float uKN, uSea; vec3 kDn = vec3(0.0); float kR = 0.95;\n` + NOISE + `
        // a scan laid on from three sides: colour about its own mean in rgb, height in a; its slope added to d
        vec4 kTri(sampler2D c, sampler2D n, vec3 p, vec3 w, vec3 mean, float g, inout vec3 d) { vec4 nx = texture2D(n, p.zy), ny = texture2D(n, p.xz), nz = texture2D(n, p.xy); d += g * (w.x * vec3(0.0, nx.y * 2.0 - 1.0, nx.x * 2.0 - 1.0) + w.y * vec3(ny.x * 2.0 - 1.0, 0.0, ny.y * 2.0 - 1.0) + w.z * vec3(nz.x * 2.0 - 1.0, nz.y * 2.0 - 1.0, 0.0));
          return vec4((texture2D(c, p.zy).rgb * w.x + texture2D(c, p.xz).rgb * w.y + texture2D(c, p.xy).rgb * w.z) / mean, nx.b * w.x + ny.b * w.y + nz.b * w.z); }`)
      .replace('#include <color_fragment>', `vec3 kNw = normalize(vWN), w = pow(abs(kNw), vec3(4.0)); w /= w.x + w.y + w.z; float dist = length(cameraPosition - vWP), lod = smoothstep(90.0, 14.0, dist), y = vWP.y - uSea, kd = vRk.w, up = y / max(vRk.y, 4.0), steep = smoothstep(0.86, 0.55, kNw.y), s = dot(vWP.xz, vec2(-kNw.z, kNw.x) / max(length(kNw.xz), 0.1)); vec2 wq = vWP.xz;
        float wob = (kN(wq / 14.0) - 0.5) + (kN(wq / 4.0) - 0.5) * 0.5, dip = wq.y * 0.012 + wq.x * 0.02, bed = y + dip + wob * 0.7;
        // the scans: a coarse one that carries the cracks at arm's length and across the wall, a fine one for the grain
        vec3 d = vec3(0.0); vec4 big = kTri(tKc, tKn, vWP / 6.1 + 0.37, w, vec3(0.645, 0.365, 0.175), 1.5, d), mid = kTri(tRk, tRn, vWP / 1.7, w, vec3(0.398, 0.337, 0.268), 0.9 * lod, d); vec4 fin = lod > 0.02 ? kTri(tSc, tSn, vWP * 1.45 + 0.2, w, vec3(0.402, 0.28, 0.143), 0.7 * lod * lod, d) : vec4(1.0, 1.0, 1.0, 0.5);
        float tex1 = dot(big.rgb, vec3(0.4)) * 0.45 + dot(mid.rgb, vec3(0.33)) * 0.55;
        // the beds
        float thin = kN(vec2(bed * (kd > 2.5 ? 3.6 : 2.3), dot(wq, vec2(0.03, 0.021)))), thick = kN(vec2(bed * 0.42 + 7.0, dot(wq, vec2(0.006, 0.008)))), fineb = kN(vec2(bed * 11.0, 3.0 + dot(wq, vec2(0.11, 0.07)))); vec3 lo, mi, hi; float e0, e1;
        if (kd < 0.5) { lo = vec3(0.235, 0.215, 0.150); mi = vec3(0.415, 0.290, 0.165); hi = vec3(0.385, 0.215, 0.105); e0 = 0.34; e1 = 0.72; }
        else if (kd < 1.5) { lo = vec3(0.225, 0.205, 0.140); mi = vec3(0.500, 0.390, 0.245); hi = vec3(0.400, 0.195, 0.095); e0 = 0.24; e1 = 0.84; }
        else if (kd < 2.5) { lo = vec3(0.270, 0.205, 0.130); mi = vec3(0.475, 0.375, 0.225); hi = vec3(0.355, 0.215, 0.115); e0 = 0.16; e1 = 0.80; }
        else { lo = vec3(0.245, 0.190, 0.128); mi = vec3(0.365, 0.262, 0.160); hi = vec3(0.365, 0.195, 0.105); e0 = 0.25; e1 = 0.78; }
        float ub = up + wob * 0.05; vec3 c = mix(mix(lo, mi, smoothstep(e0 - 0.03, e0 + 0.03, ub)), hi, smoothstep(e1 - 0.02, e1 + 0.03, ub)); c = mix(c, c.gbr * vec3(1.35, 1.0, 0.9), 0.12 * smoothstep(0.55, 0.7, thick)); c *= mix(1.0, 0.72 + 0.5 * thin, 0.75 * steep) * (0.82 + 0.34 * thick) * mix(1.0, 0.86 + 0.26 * fineb, steep * lod);
        c = mix(c, vec3(0.30, 0.105, 0.045), smoothstep(0.80, 0.90, thin) * steep * 0.5 * step(0.5, kd)); // iron, in a line the ground water left
        c *= mix(vec3(1.0), mid.rgb, 0.65) * mix(vec3(1.0), big.rgb, 0.4) * mix(vec3(1.0), fin.rgb, 0.55 * lod);
        float streak = kN(vec2(s * 1.3, y * 0.09)) * 0.6 + kN(vec2(s * 4.7, y * 0.16 + 3.0)) * 0.4; c *= mix(1.0, 0.66 + 0.55 * streak, steep * 0.7); c = mix(c, hi * 0.9, smoothstep(0.62, 0.8, streak) * steep * smoothstep(0.35, 0.95, up) * 0.45); // the soil above, washed down over it
        float crack = smoothstep(0.40, 0.12, big.a) * 0.55 + smoothstep(0.36, 0.1, mid.a) * 0.5 * lod; c *= 1.0 - clamp(crack, 0.0, 0.8);
        // honeycombs, where salt has eaten the hard sandstone; birds' white on the ledges of La Jolla
        if (kd > 1.5) { vec3 hc = kC(vec2(s * 2.6, y * 3.4) + kN(vec2(s, y)) * 0.8); float hm = smoothstep(0.56, 0.7, kN(vec2(s * 0.23, y * 0.41) + 5.0)) * steep * lod; c *= 1.0 - hm * 0.72 * smoothstep(0.42, 0.14, hc.x); float wh = smoothstep(0.55, 0.72, kN(vec2(s * 0.8, y * 0.13)) * 0.45 + kN(vec2(s * 0.12 + 4.0, y * 0.35)) * 0.55) * smoothstep(0.3, 0.6, up) * smoothstep(0.93, 0.8, up) * step(kd, 2.5); c = mix(c, vec3(0.66, 0.64, 0.58) * (0.8 + 0.3 * mid.a), wh * 0.8 * smoothstep(0.95, 0.6, crack + 0.2)); }
        // on top and on every gentle slope: loose sand, dead grass, the brown of low scrub
        float flatk = smoothstep(0.62, 0.86, kNw.y + (mid.a - 0.5) * 0.3) * smoothstep(3.6, 5.0, y); vec3 so = mix(vec3(0.36, 0.265, 0.165), vec3(0.42, 0.33, 0.22), kN(wq / 5.0)) * mix(vec3(1.0), fin.rgb * mid.rgb, 0.4); so = mix(so, vec3(0.155, 0.135, 0.062), smoothstep(0.42, 0.66, kN(wq / 3.1) * 0.6 + kN(wq / 0.9) * 0.4) * 0.75); so *= 0.8 + 0.4 * kN(wq * 3.1); c = mix(c, so, flatk);
        // the tide's zones on what stands in the sea: dark and slick, green on the flats, a line of black, barnacles gone grey
        float shelf = step(1.5, kd), z1 = y + (kN(wq * 0.9) - 0.5) * 0.8 + (mid.a - 0.5) * 0.5, wet = smoothstep(1.7, 0.7, z1), alg = smoothstep(1.45, 0.9, z1) * smoothstep(0.35, 0.62, kN(wq * 0.7 + 3.0) * 0.6 + kN(wq * 3.3) * 0.4) * smoothstep(0.4, 0.8, kNw.y) * shelf;
        c = mix(c, c * vec3(0.50, 0.49, 0.47), wet); c = mix(c, vec3(0.055, 0.050, 0.030) * (0.7 + 0.8 * mid.a), smoothstep(2.1, 1.4, z1) * smoothstep(0.4, 0.7, kN(vec2(s * 1.7, y * 2.0) + wq * 0.6)) * 0.75); c = mix(c, vec3(0.085, 0.105, 0.022) * (0.6 + 0.9 * fin.a), alg * 0.8); c = mix(c, vec3(0.12, 0.05, 0.03), smoothstep(0.7, 0.8, kN(wq * 1.9 + 11.0)) * smoothstep(0.7, 0.2, z1) * shelf * 0.6);
        float pool = shelf * smoothstep(0.93, 0.975, kNw.y) * smoothstep(0.60, 0.68, kN(wq * 0.45 + 21.0)) * smoothstep(2.0, 1.6, y) * smoothstep(0.5, 0.8, y); c = mix(c, c * vec3(0.35, 0.42, 0.40), pool); kR = mix(mix(0.95, 0.42, wet), 0.04, pool); kDn = d * (1.0 - pool) * mix(1.0, 0.55, flatk);
        // a pocket of sand between the rocks: dry and dimpled above, dark and smooth where the last wave has been
        if (vRk.x > 0.01) { float sk = smoothstep(0.35, 0.65, vRk.x + (mid.a - 0.5) * 0.4), da = smoothstep(1.15, 0.6, y + (kN(wq * 0.6) - 0.5) * 0.5); vec3 sc = vec3(0.43, 0.345, 0.24) * (0.86 + 0.28 * kN(wq * 2.7)) * mix(0.9 + 0.2 * kN(wq * 23.0), 1.0, da) * mix(1.0, 0.5, da); sc *= 1.0 - 0.35 * smoothstep(0.66, 0.8, kN(wq * 7.0)) * (1.0 - da); c = mix(c, sc, sk); kR = mix(kR, mix(0.95, 0.3, da), sk); vec2 fp = vec2(kN(wq * 3.1 + vec2(0.1, 0.0)) - kN(wq * 3.1), kN(wq * 3.1 + vec2(0.0, 0.1)) - kN(wq * 3.1)); kDn = mix(kDn, vec3(-fp.x, 0.0, -fp.y) * 3.2 * (1.0 - da), sk); }
        float ao = mix(vRk.z, 1.0, vRk.x * 0.6); c *= mix(vec3(0.34, 0.36, 0.42), vec3(1.0), smoothstep(0.0, 0.95, ao)); if (ao < 0.3) c *= smoothstep(-0.05, 0.3, ao); diffuseColor.rgb = max(c, vec3(0.004));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kR;').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(kDn, 0.0)).xyz * 1.25);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + LIT); }, 'rock2');
  const R = { rock }; shared.set(THREE, R); return R; }
