// The concrete of bridges and retaining walls, by the metre and in the world's own axes, so nothing stretches and pieces run on into each other.
// Each vertex says what it is and how far below the top edge it lies (attribute bk: kind, metres down; a third number, if there is one, is how far along
// the wall it is plus one: a wall that bends in short pieces has no one direction to measure by):
//   0 a face cast against plywood: sheets of 2.4 m, their joints, rows of tie holes; water has run down it from the deck, dark where dust sticks, pale where lime came out
//   1 a retaining wall of precast panels, a metre and a half square, every other column half a panel up, each its own tone, soil washed out of the joints
//   2 a column: steel forms, a ring every 2.4 m; 7 its foot, rolled over with grey paint wherever somebody had sprayed it
//   8 galvanised steel (the tube rail of a ramp)
//   3 a barrier: slip-formed, dark along the top and scuffed black by tyres on the way up
//   5 the top of a deck: plain, worn, sand along it
//   9 a wall of split-face block, eight inches by sixteen, in running bond, each block its own tone, the mortar raked out
//   4 the underside: sheets of plywood, no rain, soot, and square pale patches where the forms were hung
//   bridgeMaterial(THREE, T, U)      T.concrete, T.concrete_stain: the scans (surfaces.js)
const LIB = `
float bH(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float bN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bH(i), bH(i + vec2(1, 0)), f.x), mix(bH(i + vec2(0, 1)), bH(i + vec2(1, 1)), f.x), f.y); }
float bF(vec2 p){ return bN(p) * 0.5 + bN(p * 2.07 + 5.3) * 0.3 + bN(p * 4.3 + 9.1) * 0.2; }
float bLine(float d, float w, float px){ float a = max(w, 0.75 * px); return (1.0 - smoothstep(a * 0.35, a, d)) * clamp(w / a, 0.0, 1.0); }`;
export function bridgeMaterial(THREE, T, U) {
  const set = T.concrete, stain = T.concrete_stain, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.name = 'bridge-concrete';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { bTex: { value: set && set.c }, bStain: { value: stain && stain.c } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bk; varying vec3 vBk; varying vec3 vBp, vBn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBk = bk; vBp = (modelMatrix * vec4(position, 1.0)).xyz; vBn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBk; varying vec3 vBp, vBn; uniform sampler2D bTex, bStain; float bRel = 0.0, bWet = 0.0, bRuf = 0.0;\n' + LIB)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 N = normalize(vBn); float K = floor(vBk.x + 0.5), drop = vBk.y, flatN = smoothstep(0.75, 0.9, abs(N.y)), al = vBk.z > 0.5 ? vBk.z : dot(vBp.xz, normalize(vec2(-N.z, N.x) + 1e-5)); vec2 w = mix(vec2(al, vBp.y), vBp.xz, flatN);
        vec2 px2 = fwidth(w); float px = max(px2.x, px2.y);
        vec3 t0 = texture2D(bTex, w / 3.0).rgb, t1 = texture2D(bTex, w.yx / 7.3 + 0.37).rgb, st = texture2D(bStain, w / 6.1 + 0.13).rgb; vec3 L = vec3(0.3, 0.6, 0.1); float g0 = textureLod(bTex, vec2(0.5), 12.0).g, s0 = textureLod(bStain, vec2(0.5), 12.0).g;
        float tl = dot(t0, L) / max(g0, 0.05), t2 = dot(t1, L) / max(g0, 0.05), sl = dot(st, L) / max(s0, 0.05), big = bF(w * vec2(0.11, 0.17)), mid = bF(w * 0.9);
        vec3 c = diffuseColor.rgb * (0.62 + 0.24 * tl + 0.14 * t2) * mix(1.0, sl, 0.55 * smoothstep(0.35, 0.75, big)) * (0.9 + 0.2 * big);
        if (K < 0.5) { vec2 q = vec2(al, drop); float sheet = floor(q.x / 2.44), jx = abs(fract(q.x / 2.44 + 0.5) - 0.5) * 2.44, jy = abs(fract(q.y / 1.22 + 0.5) - 0.5) * 1.22; c *= 0.965 + 0.07 * bH(vec2(sheet, floor(q.y / 1.22)));
          float j = max(bLine(jx, 0.006, px), bLine(jy, 0.005, px)); c *= 1.0 - 0.35 * j; bRel -= 0.002 * j; vec2 th = vec2(abs(fract(q.x / 0.81 + 0.5) - 0.5) * 0.81, abs(fract(q.y / 0.61) - 0.5) * 0.61); float hole = 1.0 - smoothstep(0.012, 0.018 + px, length(th)); c *= 1.0 - 0.6 * hole * (1.0 - smoothstep(0.01, 0.05, px)); }
        if (K > 0.5 && K < 1.5) { float col = floor(al / 1.5), y = vBp.y + (mod(col, 2.0) > 0.5 ? 0.75 : 0.0), row = floor(y / 1.5); vec2 e = vec2(abs(fract(al / 1.5 + 0.5) - 0.5), abs(fract(y / 1.5 + 0.5) - 0.5)) * 1.5; float d = min(e.x, e.y), hp = bH(vec2(col, row) + 3.1);
          c *= 0.88 + 0.2 * hp; float j = bLine(d, 0.014, px); c *= 1.0 - 0.72 * j; bRel += 0.02 * smoothstep(0.012, 0.045, d); c = mix(c, c * vec3(0.8, 0.68, 0.52), 0.55 * smoothstep(0.5, 0.8, bF(vec2(al * 2.2, y * 0.35))) * (1.0 - smoothstep(0.0, 0.5, e.y)));
          float rib = sin(al * 41.9) * smoothstep(0.07, 0.11, d); bRel += 0.006 * rib * (1.0 - smoothstep(0.02, 0.06, px)); c *= 1.0 + 0.05 * rib * (1.0 - smoothstep(0.02, 0.06, px)); } // (ribbed faces)
        if (K > 1.5 && K < 2.5) { float jy = abs(fract(vBp.y / 2.44 + 0.5) - 0.5) * 2.44; c *= 0.95 + 0.09 * bH(vec2(floor(vBp.y / 2.44), 3.0)); float j = bLine(jy, 0.008, px); c *= 1.0 - 0.3 * j; bRel -= 0.002 * j; }
        if (K > 8.5) { float row = floor(vBp.y / 0.2032), u = al / 0.4064 + 0.5 * mod(row, 2.0), col = floor(u), hb = bH(vec2(col, row) + 7.3); vec2 e = vec2((0.5 - abs(fract(u) - 0.5)) * 0.4064, (0.5 - abs(fract(vBp.y / 0.2032) - 0.5)) * 0.2032); float near = 1.0 - smoothstep(0.012, 0.05, px);
          float rough = bF(vec2(al, vBp.y) * 11.0 + hb * 40.0), fine = bN(vec2(al, vBp.y) * 63.0); c = diffuseColor.rgb * (0.8 + 0.2 * tl) * (0.86 + 0.26 * hb) * (0.9 + 0.2 * big) * mix(1.0, 0.62 + 0.55 * rough + 0.18 * fine, 0.35 + 0.65 * near); // (split rock: every block broken its own way)
          float j = max(bLine(e.x, 0.006, px), bLine(e.y, 0.006, px)); c = mix(c, vec3(dot(c, L)) * 0.62, 0.75 * j); bRel += near * (0.02 * (rough - 0.5) + 0.004 * fine) * (1.0 - j) - 0.008 * j * near;
          float r1 = bN(vec2(al * 2.3, drop * 0.18)), run = smoothstep(0.6, 0.9, r1) * exp(-drop * 0.45); c *= 1.0 - 0.3 * run; float lime = smoothstep(0.78, 0.92, bN(vec2(al * 1.7 + 31.0, drop * 0.4))) * exp(-drop * 0.5); c = mix(c, vec3(0.7, 0.67, 0.6), 0.3 * lime); }
        else if (K > 7.5) { c = diffuseColor.rgb * (0.8 + 0.3 * mid); bRuf = -0.45; }
        else if (K > 6.5) { float y0 = bF(vec2(al * 0.7, vBp.y * 0.9)), pt = smoothstep(0.36, 0.42, y0), older = smoothstep(0.55, 0.6, bF(vec2(al * 0.9 + 7.0, vBp.y * 0.6 + 3.0))); c = mix(c, mix(vec3(0.47, 0.48, 0.47), vec3(0.4, 0.405, 0.41), older) * (0.93 + 0.12 * mid), 0.9 * pt); bRuf = -0.12 * pt; c *= 0.8 + 0.2 * smoothstep(0.1, 0.7, bF(vec2(al * 1.7, vBp.y * 0.4))); }
        else if (K > 4.5) c *= 0.86 + 0.2 * mid;
        else if (K > 3.5) { vec2 cel = w / vec2(1.22, 2.44), id = floor(cel), e = abs(fract(cel + 0.5) - 0.5) * vec2(1.22, 2.44); c *= 0.62 + 0.2 * bH(id + 2.0) + 0.12 * mid; c *= 1.0 - 0.3 * max(bLine(e.x, 0.006, px), bLine(e.y, 0.006, px)); c *= 1.0 - 0.3 * smoothstep(0.5, 0.75, big);
          vec2 pc = w / vec2(5.2, 7.7), pd = abs(fract(pc) - 0.5) * vec2(5.2, 7.7); float pa = step(0.45, bH(floor(pc) + 11.0)) * (1.0 - smoothstep(0.16, 0.17 + px, max(pd.x, pd.y))); c = mix(c, diffuseColor.rgb * 1.25 * (0.85 + 0.3 * mid), 0.75 * pa); }
        else { // the rain: runs down from the top, thin and long, most of them starting at a joint or a drain; fewer the further down
          float r1 = bN(vec2(al * 3.1, drop * 0.16)), r2 = bN(vec2(al * 9.7 + 4.0, drop * 0.3)), run = smoothstep(0.52, 0.86, r1 * 0.68 + r2 * 0.32) * exp(-drop * (K > 0.5 && K < 2.5 ? 0.16 : 0.5)) * (1.0 - flatN); float lime = smoothstep(0.74, 0.9, bN(vec2(al * 2.3 + 31.0, drop * 0.11))) * exp(-drop * 0.45) * (1.0 - flatN);
          c *= 1.0 - 0.5 * run; c = mix(c, vec3(0.78, 0.77, 0.73), 0.35 * lime); c *= 1.0 - 0.28 * (1.0 - smoothstep(0.02, 0.16, drop)) * (0.6 + 0.6 * mid) * (1.0 - 0.5 * flatN); }
        if (K > 2.5 && K < 3.5) { float hgt = 0.86 - drop, rub = smoothstep(0.55, 0.8, bN(vec2(al * 0.35, hgt * 9.0)) * 0.6 + 0.4 * bN(vec2(al * 1.9, hgt * 21.0))) * smoothstep(0.1, 0.22, hgt) * (1.0 - smoothstep(0.4, 0.62, hgt)) * (1.0 - flatN); c *= 1.0 - 0.62 * rub; c *= 0.72 + 0.28 * smoothstep(0.0, 0.2, hgt); float jx = abs(fract(al / 6.1 + 0.5) - 0.5) * 6.1; c *= 1.0 - 0.45 * bLine(jx, 0.008, px); }
        bRel += 0.0035 * (tl - 1.0); diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + bRuf, 0.2, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float dv = length(vViewPosition); if (dv < 70.0) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec2 dh = vec2(dFdx(bRel), dFdy(bRel)); vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); normal = normalize(mix(normalize(abs(dt) * normal - gr), normal, smoothstep(40.0, 70.0, dv))); } }`);
  };
  m.customProgramCacheKey = () => 'bridge-concrete-3';
  return m;
}
