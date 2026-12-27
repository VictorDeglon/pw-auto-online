// The beach round you: a sheet of sand over the lowered ground, shaped by the same bed the sea reads (shore.js), so the swash and the sand under it always agree.
// Four sands by how high they lie and how the sea treats them: the low-tide flat, packed hard, smooth and damp; the ribbed sand at its foot; the firm middle with
// footprints; the soft, trodden, dimpled sand on the berm. Cobbles where the shore has them. The sheet dips under the ground at its rims, so there is no edge to hide.
//   const B = createSand(THREE, scene, { WU, sea, tex })     sea: createSea's object (its field and its uniforms); tex: loadSand()
//   B.update(camera)       B.mesh
import { rings, SIZES, RING_GLSL, SEA_GLSL } from './sea.js';
export async function loadSand(THREE, loadTex, base = 'assets/towns/coast/') { const T = {}; await Promise.all(['sand_dry', 'sand_pack', 'sand_wet', 'cobble'].flatMap(n => [['c', true], ['n', false]].map(([k, s]) => loadTex(`${base}${n}_${k}.webp`, s).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; (T[n] || (T[n] = {}))[k] = t; })))); return T; }
// what a sand looks like at p: its colour about its own mean, its slope and height. Drawn twice, turned and at another size, so it doesn't repeat
const TWICE = /* glsl */`
vec4 sdTwo(sampler2D c, sampler2D n, vec2 p, float m, vec3 mean, out vec2 sl) { vec2 u = p / m, v = mat2(0.83, 0.56, -0.56, 0.83) * p / (m * 1.37) + 0.31; float k = smoothstep(0.35, 0.65, sN(p / (m * 1.9)));
  vec3 a = texture2D(c, u).rgb, b = texture2D(c, v).rgb, na = texture2D(n, u).rgb, nb = texture2D(n, v).rgb; vec2 sa = na.xy * 2.0 - 1.0, sb = mat2(0.83, -0.56, 0.56, 0.83) * (nb.xy * 2.0 - 1.0); sl = mix(sa, sb, k); return vec4(mix(a, b, k) / mean, mix(na.b, nb.b, k)); }`;
export function createSand(THREE, scene, { WU, sea, tex }) {
  const geo = rings(THREE, SIZES.slice(0, 3)) /* the sea's own mesh, so the film of a spent wave lies on the sand and never in it */, mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, WU, sea.U); for (const [k, v] of Object.entries({ tDc: tex.sand_dry.c, tDn: tex.sand_dry.n, tPc: tex.sand_pack.c, tPn: tex.sand_pack.n, tWc: tex.sand_wet.c, tWn: tex.sand_wet.n, tCc: tex.cobble.c, tCn: tex.cobble.n })) sh.uniforms[k] = { value: v };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec2 vL; uniform vec2 uOff; uniform sampler2D uKinds;\n' + SEA_GLSL + RING_GLSL)
      .replace('#include <beginnormal_vertex>', `vec2 lo = ringXZ(position), xz = lo + modelMatrix[3].xz; vec4 fd = fieldAt(xz); float e1 = 5.0; vec3 objectNormal = normalize(vec3(fieldAt(xz - vec2(e1, 0.0)).g - fieldAt(xz + vec2(e1, 0.0)).g, 2.0 * e1, fieldAt(xz - vec2(0.0, e1)).g - fieldAt(xz + vec2(0.0, e1)).g));`)
      .replace('#include <begin_vertex>', `float k = texture2D(uKinds, (xz - uFC.xy) / uFC.z + 0.5).r, dry = smoothstep(0.7, 1.5, fd.g); float lump = (sN(xz / 5.2) - 0.5) * 0.16 + (sN(xz / 1.7 + 9.0) - 0.5) * 0.07; // wind and feet
        float y = fd.g + lump * dry - (1.0 - smoothstep(0.25, 0.8, k)) * 0.7; if (k < 0.004 || abs(xz.x - uFC.x) > uFC.z * 0.49 || abs(xz.y - uFC.y) > uFC.z * 0.49) y = -400.0;
        vec3 transformed = vec3(lo.x, y, lo.y); vL = lo + uOff; vWP = vec3(xz.x, uSea + y, xz.y);`);
    sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', '#if defined( USE_SHADOWMAP )\n worldPosition.y += max(0.0, 0.05 - lump * dry); // shadows as on the smooth beach: its dimples dip toward what lies buried under it\n#endif\n#include <shadowmap_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec2 vL; uniform sampler2D uKinds, tDc, tDn, tPc, tPn, tWc, tWn, tCc, tCn; uniform float uTime, uRain; vec3 gN; float gR = 0.95;\n` + SEA_GLSL + TWICE)
      .replace('#include <color_fragment>', `
        vec2 wp = vWP.xz, xz = vL; vec4 fd = fieldAt(wp); float h = fd.g, dist = length(cameraPosition - vWP), wob = (sN(xz / 9.0) - 0.5) * 0.5 + (sN(xz / 2.3) - 0.5) * 0.22; vec4 kd = texture2D(uKinds, (wp - uFC.xy) / uFC.z + 0.5);
        float soft = smoothstep(1.05, 1.75, h + wob), firm = smoothstep(0.35, 0.95, h + wob * 0.7), damp = 1.0 - smoothstep(0.55, 1.12, h + wob * 0.55); damp = max(damp, uRain);
        vec2 s1, s2, s3, s4; vec4 w = sdTwo(tWc, tWn, xz, 2.0, vec3(0.151, 0.119, 0.075), s1), p = sdTwo(tPc, tPn, xz, 1.8, vec3(0.294, 0.218, 0.125), s2), d = sdTwo(tDc, tDn, xz, 3.4, vec3(0.149, 0.118, 0.078), s3);
        vec3 c = mix(vec3(1.0) + (w.rgb - 1.0) * 0.6, p.rgb, firm); c = mix(c, vec3(1.0) + (d.rgb - 1.0) * 0.7, soft); vec2 sl = mix(s1 * 0.5, s2 * 0.9, firm); sl = mix(sl, s3 * 1.5, soft); float ht = mix(mix(0.5, p.a, firm), d.a, soft);
        // ribs the backwash has left along the foot of the beach, a few centimetres apart, and grains that catch the light
        vec2 g = vec2(fieldAt(wp + vec2(5.0, 0.0)).b - fieldAt(wp - vec2(5.0, 0.0)).b, fieldAt(wp + vec2(0.0, 5.0)).b - fieldAt(wp - vec2(0.0, 5.0)).b); g /= max(length(g), 0.01);
        float near = smoothstep(26.0, 6.0, dist), rb = sin((dot(xz, g) + (sN(xz / 0.8) - 0.5) * 0.22) * 78.0) * smoothstep(0.62, 0.8, sN(xz / 6.0 + 4.0)) * (1.0 - firm) * near; sl += g * rb * 0.16;
        vec3 dry = vec3(0.442, 0.386, 0.303), tone = dry * (0.9 + 0.22 * sN(xz / 17.0)) * mix(1.0, 0.9 + 0.2 * sN(xz / 0.31), near); // Southern California's: pale, a bit pink, dark flecks of mica and ironsand in lines the water sorted
        float fleck = smoothstep(0.62, 0.95, sN(vec2(dot(xz, g) * 2.6, dot(xz, vec2(-g.y, g.x)) * 0.35) + sN(xz / 3.0) * 1.5)) * (1.0 - soft) * 0.3; tone = mix(tone, vec3(0.12, 0.105, 0.09), fleck);
        c *= tone * mix(1.0, 0.68 + 0.55 * ht, soft * 0.8 + 0.15); 
        if (kd.b > 0.02 || h > 1.2) { vec4 q = sdTwo(tCc, tCn, xz, 2.17, vec3(1.0), s4); float ck = max(smoothstep(0.35, 0.8, kd.b + (sN(xz / 7.0) - 0.5) * 0.6), 0.0); c = mix(c, q.rgb * 1.5, ck); sl = mix(sl, s4 * 1.4, ck); }
        c *= mix(1.0, 0.5, damp); gR = mix(0.96, 0.62, damp); sl *= mix(1.0, 0.6, damp) * mix(0.45, 1.0, smoothstep(140.0, 15.0, dist));
        diffuseColor.rgb = c; gN = normalize(vec3(sl.x, 1.35, -sl.y)); float gAO = mix(1.0, 0.72 + 0.28 * smoothstep(0.2, 0.7, ht), soft); diffuseColor.rgb *= gAO;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', '{ vec3 b = normalize((vec4(normal, 0.0) * viewMatrix).xyz); normal = normalize((viewMatrix * vec4(normalize(b * gN.y + vec3(gN.x, 0.0, gN.z)), 0.0)).xyz); }'); };
  mat.customProgramCacheKey = () => 'coastsand2';
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'coast:sand'; scene.add(mesh);
  return { mesh, update(cam) { mesh.visible = sea.active; if (!sea.active) return; const m = sea.mesh.position; mesh.position.copy(m); mesh.updateMatrixWorld(); } };
}
