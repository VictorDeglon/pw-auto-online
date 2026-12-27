// The beach round you: a sheet of sand over the lowered ground, shaped by the same bed the sea reads (shore.js), so the swash and the sand under it always agree.
// Three sands by how high they lie and how the sea treats them: where the waves run, flat, smooth, wet and shining; the firm middle; the soft sand over the waves' reach, in lumps. Cobbles where the shore has them. The sheet dips under
// the ground at its rims, so there is no edge to hide. Close round you a finer sheet takes its place, 18 m across, a point every 8 cm by your feet: it is the loose sand of loose.js, that gives way and runs back.
//   const B = createSand(THREE, scene, { WU, sea, tex })     sea: createSea's object (its field and its uniforms); tex: loadSand()
//   B.update(camera)       B.mesh
import { rings, SIZES, RING_GLSL, SEA_GLSL } from './sea.js'; import { createLoose, LOOSE } from './loose.js'; import { TRACK_U } from '../../../nature/ground.js';
export async function loadSand(THREE, loadTex, base = 'assets/towns/coast/') { const T = {}; await Promise.all(['sand_dry', 'sand_pack', 'sand_wet', 'cobble'].flatMap(n => [['c', true], ['n', false]].map(([k, s]) => loadTex(`${base}${n}_${k}.webp`, s).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; (T[n] || (T[n] = {}))[k] = t; })))); return T; }
// what a sand looks like at p: its colour about its own mean, its slope and height. Drawn twice, turned and at another size, so it doesn't repeat
const TWICE = /* glsl */`
vec4 sdTwo(sampler2D c, sampler2D n, vec2 p, float m, vec3 mean, out vec2 sl) { vec2 u = p / m, v = mat2(0.83, 0.56, -0.56, 0.83) * p / (m * 1.37) + 0.31; float k = smoothstep(0.35, 0.65, sN(p / (m * 1.9)));
  vec3 a = texture2D(c, u).rgb, b = texture2D(c, v).rgb, na = texture2D(n, u).rgb, nb = texture2D(n, v).rgb; vec2 sa = na.xy * 2.0 - 1.0, sb = mat2(0.83, -0.56, 0.56, 0.83) * (nb.xy * 2.0 - 1.0); sl = mix(sa, sb, k); return vec4(mix(a, b, k) / mean, mix(na.b, nb.b, k)); }`;
const FINE = [[0.08, 36], [0.16, 36], [0.32, 28]], EDGE = 0.32 * 28;
export function createSand(THREE, scene, { WU, sea, tex, bed = null }) { // bed(x, z): the sand's smooth height, for the loose sand; without it there is none
  const Z = bed ? createLoose(THREE, { bed }) : null, PU = { uPatch: { value: new THREE.Vector4(1e9, 1e9, 0, 0) }, uLoose: { value: Z ? Z.tex : null } }, OFF = { value: new THREE.Vector2() };
  const geo = rings(THREE, SIZES.slice(0, 3)) /* the sea's own mesh, so the film of a spent wave lies on the sand and never in it */, make = fine => { const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }); if (fine) mat.defines = { ...mat.defines, FINE: 1 };
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, WU, sea.U, PU, TRACK_U, fine ? { uOff: OFF } : null); for (const [k, v] of Object.entries({ tDc: tex.sand_dry.c, tDn: tex.sand_dry.n, tPc: tex.sand_pack.c, tPn: tex.sand_pack.n, tWc: tex.sand_wet.c, tWn: tex.sand_wet.n, tCc: tex.cobble.c, tCn: tex.cobble.n })) sh.uniforms[k] = { value: v };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec2 vL; uniform vec2 uOff; uniform vec4 uPatch; uniform sampler2D uKinds, uLoose, tDn;\n' + SEA_GLSL + RING_GLSL)
      .replace('#include <beginnormal_vertex>', `vec2 lo = ringXZ(position), xz = lo + modelMatrix[3].xz; vec4 fd = fieldAt(xz); float e1 = 5.0; vec3 objectNormal = normalize(vec3(fieldAt(xz - vec2(e1, 0.0)).g - fieldAt(xz + vec2(e1, 0.0)).g, 2.0 * e1, fieldAt(xz - vec2(0.0, e1)).g - fieldAt(xz + vec2(0.0, e1)).g));`)
      .replace('#include <begin_vertex>', `float k = texture2D(uKinds, (xz - uFC.xy) / uFC.z + 0.5).r, lump = 0.0; vL = lo + uOff;
        #ifdef FINE
        { vec2 e2 = abs(xz - uPatch.xy), i = floor(xz), f = xz - i; float e = max(e2.x, e2.y), rim = smoothstep(uPatch.z - 2.2, uPatch.z - 0.8, e); // at its rim it is what the wide sheet is there: straight from metre to metre
          vec2 H = textureLod(uLoose, vL / ${LOOSE.N * LOOSE.C}, 0.0).rg; float lin = rim > 0.0 ? mix(mix(sLumps(i, fd.g), sLumps(i + vec2(1.0, 0.0), fd.g), f.x), mix(sLumps(i + vec2(0.0, 1.0), fd.g), sLumps(i + 1.0, fd.g), f.x), f.y) : 0.0;
          float scan = (textureLod(tDn, vL / 3.4, 4.6).b - 0.5) * 0.075 * sLoose(fd.g) * (1.0 - min(1.0, H.g * 1.5)); lump = mix(H.r + scan, lin, rim) - 0.12 * smoothstep(uPatch.z - 0.45, uPatch.z, e); }
        #else
        lump = sLumps(xz, fd.g);
        #endif
        float y = fd.g + lump - (1.0 - smoothstep(0.25, 0.8, k)) * 0.7; if (k < 0.004 || abs(xz.x - uFC.x) > uFC.z * 0.49 || abs(xz.y - uFC.y) > uFC.z * 0.49) y = -400.0;
        vec3 transformed = vec3(lo.x, y, lo.y); vWP = vec3(xz.x, uSea + y, xz.y);`);
    sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', '#if defined( USE_SHADOWMAP )\n worldPosition.y += max(0.0, 0.05 - lump); // shadows as on the smooth beach: its dimples dip toward what lies buried under it\n#endif\n#include <shadowmap_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec2 vL; uniform vec4 uPatch, gTrkWin; uniform sampler2D uLoose, gTrk, uKinds, tDc, tDn, tPc, tPn, tWc, tWn, tCc, tCn; uniform float uTime, uRain; vec3 gN; float gR = 0.95;\n` + SEA_GLSL + TWICE)
      .replace('#include <color_fragment>', `
        vec2 wp = vWP.xz, xz = vL;
        #ifndef FINE
        if (uPatch.w > 0.5 && max(abs(wp.x - uPatch.x), abs(wp.y - uPatch.y)) < uPatch.z - 0.5) discard; // the finer sheet lies here
        #endif
        vec4 fd = fieldAt(wp); float h = fd.g, dist = length(cameraPosition - vWP), wob = (sN(xz / 9.0) - 0.5) * 0.5 + (sN(xz / 2.3) - 0.5) * 0.22; vec4 kd = texture2D(uKinds, (wp - uFC.xy) / uFC.z + 0.5);
        float soft = smoothstep(1.05, 1.75, h + wob), firm = smoothstep(0.35, 0.95, h + wob * 0.7), damp = 1.0 - smoothstep(0.55, 1.12, h + wob * 0.55); damp = max(damp, uRain);
        vec2 s1, s2, s3, s4; vec4 w = sdTwo(tWc, tWn, xz, 2.0, vec3(0.151, 0.119, 0.075), s1), p = sdTwo(tPc, tPn, xz, 1.8, vec3(0.294, 0.218, 0.125), s2), d = sdTwo(tDc, tDn, xz, 3.4, vec3(0.149, 0.118, 0.078), s3);
        vec3 c = mix(vec3(1.0) + (w.rgb - 1.0) * 0.6, p.rgb, firm); c = mix(c, vec3(1.0) + (d.rgb - 1.0) * 0.7, soft); vec2 sl = mix(s1 * 0.14, s2 * 0.45, firm); sl = mix(sl, s3 * 1.5, soft); float ht = mix(mix(0.5, p.a, firm), d.a, soft);
        // ribs the backwash has left along the foot of the beach, a few centimetres apart, and grains that catch the light
        vec2 g = vec2(fieldAt(wp + vec2(5.0, 0.0)).b - fieldAt(wp - vec2(5.0, 0.0)).b, fieldAt(wp + vec2(0.0, 5.0)).b - fieldAt(wp - vec2(0.0, 5.0)).b); g /= max(length(g), 0.01);
        float near = smoothstep(26.0, 6.0, dist), rb = sin((dot(xz, g) + (sN(xz / 0.8) - 0.5) * 0.22) * 78.0) * smoothstep(0.62, 0.8, sN(xz / 6.0 + 4.0)) * (1.0 - firm) * near; sl += g * rb * 0.03;
        vec3 dry = vec3(0.442, 0.386, 0.303), tone = dry * (0.9 + 0.22 * sN(xz / 17.0)) * mix(1.0, 0.9 + 0.2 * sN(xz / 0.31), near); // Southern California's: pale, a bit pink, dark flecks of mica and ironsand in lines the water sorted
        float fleck = smoothstep(0.62, 0.95, sN(vec2(dot(xz, g) * 2.6, dot(xz, vec2(-g.y, g.x)) * 0.35) + sN(xz / 3.0) * 1.5)) * (1.0 - soft) * mix(0.10, 0.26, firm); tone = mix(tone, vec3(0.12, 0.105, 0.09), fleck);
        c *= tone * mix(1.0, 0.68 + 0.55 * ht, soft * 0.8 + 0.15); 
        if (kd.b > 0.02 || h > 1.2) { vec4 q = sdTwo(tCc, tCn, xz, 2.17, vec3(1.0), s4); float ck = max(smoothstep(0.35, 0.8, kd.b + (sN(xz / 7.0) - 0.5) * 0.6), 0.0); c = mix(c, q.rgb * 1.5, ck); sl = mix(sl, s4 * 1.4, ck); }
        // the lumps' own slopes, their hollows, and the shade they throw: from the loose sand's heights close by, from the lumps' sum further out
        vec2 rg = vec2(0.0); float hol = 0.0, lit = 1.0, turned = 0.0;
        #ifdef FINE
        { vec2 uv = xz / ${LOOSE.N * LOOSE.C}, H = texture2D(uLoose, uv).rg; const float T = 1.0 / ${LOOSE.N}.0; rg = vec2(texture2D(uLoose, uv + vec2(T, 0.0)).r - texture2D(uLoose, uv - vec2(T, 0.0)).r, texture2D(uLoose, uv + vec2(0.0, T)).r - texture2D(uLoose, uv - vec2(0.0, T)).r) / ${2 * LOOSE.C}; turned = H.g; hol = (H.r - textureLod(uLoose, uv, 2.6).r) * 7.0 + (H.r - textureLod(uLoose, uv, 4.2).r) * 1.6;
          #if NUM_DIR_LIGHTS > 0
          vec3 L = directionalLights[0].direction; float lb = -1.0; for (int i = 0; i < NUM_DIR_LIGHTS; i++) { float e = dot(directionalLights[i].color, vec3(1.0)); if (e > lb) { lb = e; L = directionalLights[i].direction; } } L = normalize((vec4(L, 0.0) * viewMatrix).xyz);
          if (L.y > 0.02) { float l = length(L.xz), up = L.y / max(l, 0.05), m = 0.0; vec2 d = L.xz / max(l, 0.05); for (int i = 1; i <= 9; i++) { float t = 0.03 * pow(float(i), 1.7); m = max(m, (textureLod(uLoose, uv + d * t / ${LOOSE.N * LOOSE.C}, 0.0).r - H.r - t * up) / (0.02 + 0.10 * t)); } lit = 1.0 - smoothstep(0.0, 1.0, m); }
          #endif
        }
        #else
        if (h > 1.15 && dist < 170.0) { float l0 = sLumps(wp, h); rg = vec2(sLumps(wp + vec2(0.22, 0.0), h) - l0, sLumps(wp + vec2(0.0, 0.22), h) - l0) / 0.22; hol = l0 * 0.9; }
        if (gTrkWin.w > 0.5 && dist < 90.0) { vec2 u = (wp - gTrkWin.xy) / gTrkWin.z; if (min(u.x, u.y) > 0.002 && max(u.x, u.y) < 0.998) { vec2 t0 = texture2D(gTrk, u).rg; const float T = 1.0 / 1024.0; vec2 tx = texture2D(gTrk, u + vec2(T, 0.0)).rg - t0, tz = texture2D(gTrk, u + vec2(0.0, T)).rg - t0; float dp = 0.03 + 0.05 * sLoose(h); rg += vec2(tx.g * 0.6 - tx.r, tz.g * 0.6 - tz.r) * dp / 0.1875; hol -= t0.r * 0.5; } }
        #endif
        sl *= 1.0 - 0.6 * min(1.0, turned); c *= mix(1.0, 0.88, min(1.0, turned) * soft) * (1.0 + clamp(hol, -0.42, 0.10)) * mix(0.46, 1.0, lit);
        float shine = 1.0 - smoothstep(0.30, 0.95, h + wob * 0.4); c *= mix(1.0, 0.5, damp); gR = mix(0.96, mix(0.58, 0.27, shine), damp); sl *= mix(1.0, 0.5, damp) * mix(0.45, 1.0, smoothstep(140.0, 15.0, dist));
        diffuseColor.rgb = c; gN = normalize(vec3(sl.x - 1.35 * rg.x, 1.35, -sl.y - 1.35 * rg.y)); float gAO = mix(1.0, 0.72 + 0.28 * smoothstep(0.2, 0.7, ht), soft); diffuseColor.rgb *= gAO;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', '{ vec3 b = normalize((vec4(normal, 0.0) * viewMatrix).xyz); normal = normalize((viewMatrix * vec4(normalize(b * gN.y + vec3(gN.x, 0.0, gN.z)), 0.0)).xyz); }'); };
  mat.customProgramCacheKey = () => 'coastsand3' + (fine ? 'f' : ''); return mat; };
  const near = Z ? new THREE.Mesh(rings(THREE, FINE), make(true)) : null; if (near) { near.frustumCulled = false; near.receiveShadow = true; near.visible = false; near.name = 'coast:loose'; scene.add(near); }
  const mesh = new THREE.Mesh(geo, make(false)); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'coast:sand'; scene.add(mesh);
  let you = null, last = 0;
  return { mesh, near, loose: Z, follow(x, z) { you = { x, z, t: performance.now() }; }, update(cam) { mesh.visible = sea.active; if (near) near.visible = false; PU.uPatch.value.w = 0; if (!sea.active) return; const m = sea.mesh.position; mesh.position.copy(m); mesh.updateMatrixWorld();
    if (!Z) return; const now = performance.now(), p = cam.position; let x = p.x, z = p.z; if (you && now - you.t < 1000) { x = you.x; z = you.z; } else { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; x -= e[8] / l * 5; z -= e[10] / l * 5; } // (round you, or before the camera when it is on its own)
    if (Math.hypot(p.x - x, p.z - z) > 40 || p.y - m.y > 40) return; Z.move(x, z); Z.step(last ? (now - last) / 1000 : 0.016); last = now; const X = Math.round(x / 0.32) * 0.32, Y = Math.round(z / 0.32) * 0.32; near.position.set(X, m.y, Y); near.updateMatrixWorld(); near.visible = true; OFF.value.set(sea.U.uOff.value.x + X - m.x, sea.U.uOff.value.y + Y - m.z); PU.uPatch.value.set(X, Y, EDGE, 1); } };
}
