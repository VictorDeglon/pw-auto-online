// Water that runs: over the lip of a bowl, down in threads, into the water below. All of it is worked out by the graphics chip, from the clock alone: where every thread hangs, how it draws in as it
// gathers speed (9.8 m/s2) and comes apart in beads, the rings where it lands, the drops thrown up. Each surface bends what stands behind it, mirrors the street (what is on screen, marched through
// a copy of the picture: src/world/waterfx.js) and the sky where the screen has nothing, and glints in the sun and the lamps.
//   running(C, x, y, z, { falls: [{ r, y0, y1 }], pools: [{ r, y, hits, n }], seed }) -> group    metres from the place; falls: lip radius, height of the lip and of the water it lands in;
//     pools: a round of water, `hits` how far out the threads land in it, n how many rings to work out
import { createGrab, GRAB_GLSL } from '../../waterfx.js';
import { WAVES_GLSL, WATERS } from '../../waves.js';

export const V0 = 0.28, reach = (r, h) => r + V0 * Math.sqrt(2 * h / 9.8); // how fast it leaves the lip; how far out it is after h metres
const W = { m: null };
const NOISE = /* glsl */`
float wh(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float wn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(wh(i), wh(i + 1.0), f); }
float wn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = i.x + i.y * 57.0; return mix(mix(wh(a), wh(a + 1.0), f.x), mix(wh(a + 57.0), wh(a + 58.0), f.x), f.y); }
float wNet(vec2 p, float t) { float s = 0.0; for (float i = 0.0; i < 2.0; i += 1.0) { vec2 q = p * (9.0 + 5.0 * i) + vec2(t * (0.5 + 0.2 * i), -t * 0.37); q += 0.9 * vec2(wn2(q * 0.7 + t * 0.6), wn2(q * 0.7 + 19.0 - t * 0.5)); s += pow(1.0 - abs(2.0 * wn2(q) - 1.0), 7.0); } return s; }
float wA = 1.0, wFoam = 0.0, wPx = 0.0, wLap = 0.0, wGlow = 0.0; vec2 wS = vec2(0.0);`;

function materials(C) {
  if (W.m) return W; const { THREE } = C, U = W.U = { uT: { value: 0 }, uN: C.night, tGrab: { value: null }, tGrabD: { value: null }, uGP: { value: new THREE.Matrix4() }, uGrab: { value: new THREE.Vector4(0.1, 1000, 0, 22) } };
  let G = null; const sea = C.waves, SEA = sea ? `\n#define WV_N ${sea.n}.0\n${WAVES_GLSL}` : ''; if (sea) Object.assign(U, sea.U(WATERS.fountain)); // (the wind on it, and what falls in: the one set of waves the whole game has)
  const look = (r, scene, camera) => { if (sea) sea.seen(); G ||= createGrab(THREE, r, { steps: 22 }); G.before(r, scene, camera); for (const k in G.U) U[k].value = G.U[k].value; }; // (made when the first of it is drawn: only then is there a renderer to ask)
  const make = (name, rough, vert, vmain, frag, shape, normal, behind) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); m.name = 'ring:' + name; m.userData = { tile: 1, patina: false }; m.onBeforeRender = look;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\n' + vert).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vmain);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT, uN;\n' + frag + NOISE + GRAB_GLSL).replace('#include <color_fragment>', shape).replace('#include <normal_fragment_maps>', normal)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(0.5, roughnessFactor + wPx + 0.5 * wFoam);')
        .replace('#include <emissivemap_fragment>', `{ vec3 wv = normalize(vViewPosition); float wf = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, wv), 0.0, 1.0), 5.0), wz = vViewPosition.z; vec2 wuv = gl_FragCoord.xy / vec2(textureSize(tGrab, 0));\n${behind}\n }`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          { vec4 hit = gReflect(-vViewPosition, reflect(-geometryViewDir, normal)); radiance = mix(radiance, hit.rgb, hit.a); }
          #endif`); };
    m.customProgramCacheKey = () => 'ring-' + name + (sea ? '-w' : ''); return m; };
  // ---- falling. aF: how far round (0..1), metres fallen, the lip's radius, the whole fall; aG: which fountain
  W.m = { fall: make('fall', 0.1, 'attribute vec4 aF; attribute float aG; varying vec4 vF; varying float vG; varying vec3 vT;',
    `vF = aF; vG = aG; { vec2 o = normalize(position.xz); vT = normalize(normalMatrix * vec3(-o.y, 0.0, o.x)); float k = aF.y / aF.w; transformed.xz += o * k * (0.010 * sin(aF.x * 44.0 - uT * 5.0 + aF.y * 9.0) + 0.006 * sin(aF.x * 101.0 + uT * 8.3)); }`,
    'varying vec4 vF; varying float vG; varying vec3 vT;\n',
    `{ float y = max(vF.y, 0.0), q = y / vF.w, round = 6.28319 * vF.z, n = max(5.0, floor(round / 0.036 + 0.5)), sp = round / n, v = sqrt(${(V0 * V0).toFixed(4)} + 19.6 * y), t = uT - (v - ${V0}) / 9.8, x = vF.x * n, px = max(fwidth(vF.x) * round, 1e-4), lip = 1.0 - smoothstep(0.0, 0.10, y), top = -1.0, dry = 1.0; wA = 0.0;
      for (float j = -1.0; j < 1.5; j += 1.0) { float i0 = floor(x) + j, id = mod(i0, n) + vG * 31.0, a = wh(id), b = wh(id * 3.7 + 1.0);
        float flow = (1.0 + 0.42 * cos(6.28319 * i0 / n - 0.7)) * mix(0.2, 1.3, a) * (0.7 + 0.55 * wn(id * 13.1 + t * 0.9)); // more on the side the stone has settled to, and never the same for long
        float c = i0 + 0.5 + (b - 0.5) * 0.7 + (0.10 * sin(t * 2.3 + a * 40.0) + 0.05 * sin(t * 5.1 + b * 40.0)) * smoothstep(0.0, 0.25, q);
        float p1 = t * 69.0 + a * 60.0, p2 = t * 113.0 + b * 60.0, beads = 0.92 * smoothstep(0.06, 0.75, y), w = 0.0122 * sqrt(flow) * pow(${V0} / v, 0.38) * smoothstep(0.30, 0.5, flow);
        w = mix(w, sp * 0.72 * smoothstep(0.1, 0.32, flow), lip * lip) * (1.0 + beads * (0.6 * sin(p1) + 0.4 * sin(p2)));
        float d = (x - c) * sp, e = max(w, px * 0.7), k = clamp((e - abs(d)) / px + 0.5, 0.0, 1.0) * clamp(w / e, 0.0, 1.0); k *= mix(1.0, smoothstep(0.16, 0.62, wn(t * 23.0 + a * 90.0) + 0.35 * wn(t * 61.0 + b * 70.0)), 0.9 * smoothstep(0.12, 0.62, q)); /* (falling, it comes apart: long drops with air between them) */ wA = 1.0 - (1.0 - wA) * (1.0 - k);
        float h = e * e - d * d; if (h > top) { top = h; wS = vec2(clamp(d / e, -0.97, 0.97), beads * 0.45 * (0.6 * cos(p1) + 0.4 * cos(p2))); wPx = 0.12 * clamp(px / max(w, 1e-4) - 0.5, 0.0, 1.0); wFoam = smoothstep(0.22, 1.0, q) * wn(t * 41.0 + a * 50.0) * 0.62; wGlow = a; } }
      wS += lip * vec2(0.22 * sin(x * 7.0 + t * 6.0) + 0.12 * sin(x * 17.0 - t * 9.0), 0.16 * sin(t * 33.0 + x * 2.0) + 0.1 * sin(t * 57.0 - x * 5.0)); if (wA < 0.012) discard; diffuseColor = vec4(vec3(0.80, 0.84, 0.86) * wFoam, wA); }`,
    `{ vec3 wt = normalize(vT), wd = normalize(cross(normalize(vNormal), wt)); normal = normalize(normal * sqrt(max(0.03, 1.0 - wS.x * wS.x)) + wt * wS.x - wd * wS.y); }`,
    `if (uGrab.z > 0.5) { vec2 o = -normal.xy * 0.5 * vec2(uGP[0][0], uGP[1][1]) * 0.05 / max(wz, 0.3); if (gLin(texture2D(tGrabD, wuv + o).r) < wz) o = vec2(0.0); // a thread is a lens: the walk behind it stands bent in it
        totalEmissiveRadiance += min(texture2D(tGrab, wuv + o).rgb, vec3(6.0)) * vec3(0.94, 0.975, 0.985) * (1.0 - wf) * (1.0 - wFoam); } else diffuseColor.a *= 0.22 + wf + 0.6 * wFoam;
      float up = smoothstep(0.12, 0.5, uN) * exp(-1.6 * (vF.w - vF.y)); totalEmissiveRadiance += vec3(1.0, 0.70, 0.38) * up * (0.028 + 0.5 * wS.x * wS.x * wS.x * wS.x + 1.25 * wFoam) * (0.5 + wGlow); // by night the lamp below runs up inside it, to its edges`),
  // ---- lying. aP: metres from the middle; aQ: how far out the threads land, how many of them, which fountain
  pool: make('basin', 0.045, 'attribute vec2 aP; attribute vec3 aQ; varying vec2 vP, vWq; varying vec3 vQ;', 'vP = aP; vQ = aQ; vWq = (modelMatrix * vec4(position, 1.0)).xz;', 'varying vec2 vP, vWq; varying vec3 vQ;\n' + SEA,
    `{ float px = length(fwidth(vP)), fine = 1.0 - smoothstep(0.012, 0.04, px); vec2 g = vec2(0.0);
      for (float i = 0.0; i < 14.0; i += 1.0) { if (i >= vQ.y) break; float a = wh(i + vQ.z * 31.0), b = wh(i * 5.3 + vQ.z * 7.0), an = (i + a * 0.8) / vQ.y * 6.28319; vec2 o = vP - vec2(cos(an), sin(an)) * vQ.x * (0.94 + 0.12 * b); float d = max(length(o), 1e-3), ph = 6.28319 * (d / (0.045 + 0.02 * b) - uT * (4.2 + 2.0 * a)), k = (0.55 + 0.45 * sin(uT * (1.3 + a) + b * 40.0)) * exp(-d * 2.1) / (1.0 + d * 5.0) * smoothstep(0.0, 0.03, d) * fine;
        g += o / d * cos(ph) * k * 0.62; wLap -= sin(ph) * k; if (d < 0.16) { float rag = wn2(o * 95.0 + vec2(uT * 7.0, i * 13.0)) * 0.6 + wn2(o * 210.0 - vec2(i * 7.0, uT * 11.0)) * 0.4; wFoam = max(wFoam, smoothstep(0.42, 0.72, rag + 0.5 * (1.0 - d / 0.075)) * (1.0 - smoothstep(0.05, 0.13, d)) * (0.45 + 0.4 * wn(uT * 9.0 + i * 9.0))); } }
      ${sea ? 'vec4 sw = waves(vWq), sr = ripples(vWq); g += sw.yz * 2.1 + sr.yz; wFoam = max(wFoam, sr.w * 0.8); /* chop, where the rings have crossed one another too often to count */' : `{ vec2 q = vP * 17.0 + vec2(uT * 1.1, -uT * 0.8), e = vec2(0.35, 0.0); float c = wn2(q) + 0.5 * wn2(q * 2.3 - uT * 1.7); g += fine * 0.34 * vec2(wn2(q + e) + 0.5 * wn2((q + e) * 2.3 - uT * 1.7) - c, wn2(q + e.yx) + 0.5 * wn2((q + e.yx) * 2.3 - uT * 1.7) - c); }`} wS = g; wPx = 0.12 * (1.0 - fine); diffuseColor = vec4(vec3(0.80, 0.84, 0.86) * wFoam, 1.0); }`,
    'normal = normalize((viewMatrix * vec4(normalize(vec3(-wS.x, 1.0, -wS.y)), 0.0)).xyz);',
    `if (uGrab.z > 0.5) { vec3 wn0 = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec4 b = gRefract((normal - wn0).xy * 1.9, wz); totalEmissiveRadiance += b.rgb * exp(-min(b.a, 3.0) * vec3(0.62, 0.20, 0.17)) * (1.0 + clamp(wLap * 1.5, -0.4, 1.5) + (0.55 * wNet(vP, uT) - 0.16) * mix(1.0, 0.45, uN)) * (1.0 - wf) * (1.0 - wFoam); } // the floor through it, with the rings' bright nets on it
      else diffuseColor.a = clamp(0.08 + wf + wFoam, 0.0, 1.0);`) };
  // ---- thrown up where it lands: every drop's arc from the clock
  const s = W.m.drops = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, uN: C.night, uS: { value: 700 } }, vertexShader: `attribute vec4 aD; uniform float uT, uS; varying float vA; void main() { float n = floor(uT / aD.x + aD.y), t = fract(uT / aD.x + aD.y) * aD.x, a = fract(sin(n * 12.9 + aD.y * 78.2) * 43758.5); vec3 p = position + normal * aD.w * t * (0.5 + a) + vec3(0.0, aD.z * (0.6 + 0.6 * a) * t - 4.9 * t * t, 0.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float px = 0.0055 * (0.5 + a) * uS / -mv.z; gl_PointSize = clamp(px, 1.0, 9.0); vA = min(1.0, px * px) * step(position.y - 0.004, p.y); }`,
    fragmentShader: 'uniform float uN; varying float vA; void main() { vec2 c = gl_PointCoord * 2.0 - 1.0; float d = dot(c, c); if (d > 1.0 || vA < 0.02) discard; float rim = smoothstep(0.2, 1.0, d), spot = 1.0 - smoothstep(0.0, 0.18, dot(c - vec2(-0.3, -0.4), c - vec2(-0.3, -0.4))); gl_FragColor = vec4(mix(vec3(0.62, 0.70, 0.76) + 1.6 * spot, vec3(0.50, 0.35, 0.19) + vec3(1.2, 0.85, 0.5) * spot, smoothstep(0.12, 0.5, uN)), vA * (0.25 + 0.5 * rim + spot)); }' }); s.name = 'ring:drops'; s.userData = { tile: 1 };
  return W;
}

export function running(C, x, y, z, { falls = [], pools = [], seed = 1 }) {
  const { THREE } = C, M = materials(C).m, g = new THREE.Group(), A = (geo, k, a, n) => geo.setAttribute(k, new THREE.Float32BufferAttribute(a, n)), add = (geo, m, name, order) => { const o = new (m === M.drops ? THREE.Points : THREE.Mesh)(geo, m); o.name = 'ring:' + name; o.renderOrder = order; o.receiveShadow = m !== M.drops; g.add(o); return o; }; g.position.set(x, y, z); g.name = 'running water';
  for (const [i, { r, y: py, hits, n = 10 }] of pools.entries()) { const P = [0, py, 0], Q = [0, 0], N = [0, 1, 0], X = [], K = 48; for (let k = 0; k <= K; k++) { const a = k / K * 6.28319; P.push(Math.cos(a) * r, py, Math.sin(a) * r); Q.push(Math.cos(a) * r, Math.sin(a) * r); N.push(0, 1, 0); if (k) X.push(0, k + 1, k); } const geo = new THREE.BufferGeometry(); A(geo, 'position', P, 3); A(geo, 'normal', N, 3); A(geo, 'aP', Q, 2); A(geo, 'aQ', Q.flatMap((v, k) => k % 2 ? [] : [hits, n, seed + i]), 3); geo.setIndex(X); add(geo, M.pool, 'basin', 4); }
  const D = { p: [], n: [], d: [] }; let s = seed * 97.3; const rnd = () => { s = Math.sin(s * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
  for (const [i, { r, y0, y1 }] of falls.entries()) { const H = y0 - y1, T = Math.sqrt(2 * H / 9.8), K = Math.max(28, Math.round(r * 150)), R = 13, P = [], N = [], F = [], S = [], X = []; for (let j = 0; j <= R; j++) { const t = j ? (j - 1) / (R - 1) * T : 0, h = 4.9 * t * t, rr = j ? r + V0 * t : Math.max(0.002, r - 0.045), v = Math.hypot(V0, 9.8 * t), nr = 9.8 * t / v, nu = V0 / v; for (let k = 0; k <= K; k++) { const a = k / K * 6.28319, c = Math.cos(a), e = Math.sin(a); P.push(c * rr, y0 - h, e * rr); N.push(c * nr, nu, e * nr); F.push(k / K, h, r, H); S.push(seed + i * 3); if (j && k) { const q = j * (K + 1) + k; X.push(q, q - 1, q - K - 1, q - 1, q - K - 2, q - K - 1); } } }
    const geo = new THREE.BufferGeometry(); A(geo, 'position', P, 3); A(geo, 'normal', N, 3); A(geo, 'aF', F, 4); A(geo, 'aG', S, 1); geo.setIndex(X); add(geo, M.fall, 'fall', 5);
    const out = reach(r, H), m = Math.round(out * 90); for (let k = 0; k < m; k++) { const a = rnd() * 6.28319, b = a + (rnd() - 0.5) * 2.4, w = rnd() < 0.3 ? -1 : 1, q = out + (rnd() - 0.5) * 0.05; D.p.push(Math.cos(a) * q, y1 + 0.004, Math.sin(a) * q); D.n.push(Math.cos(b) * w, 0, Math.sin(b) * w); D.d.push(0.16 + rnd() * 0.16, rnd(), (0.5 + rnd() * 0.75) * Math.min(1, 0.45 + H * 0.5), 0.12 + rnd() * 0.4); } }
  { const geo = new THREE.BufferGeometry(); A(geo, 'position', D.p, 3); A(geo, 'normal', D.n, 3); A(geo, 'aD', D.d, 4); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); add(geo, M.drops, 'drops', 6); }
  C.group.add(g); C.each((dt, n, you) => { W.U.uT.value = performance.now() / 1000 % 3600; if (you) g.visible = Math.hypot(you.x - C.x - x, you.z - C.z - z) < 110; }); return g;
}
