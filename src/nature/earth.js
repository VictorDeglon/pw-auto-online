// Earth you could pick up: clods, crumbs, broken granite and pebbles, dead straw and fresh mounds lying on the bare ground round you, modelled, everywhere on the map. The ground's own shader
// (src/nature/ground.js) draws the soil as a surface; this is what lies on it and stands out of it, in the same soil's colour at that spot, and thickest where that shader has clods and stones.
//   const E = createEarth({ THREE, scene, layers, heightAt, stuff, U, q })
//     layers           { alb, nrm, users } of ground.js: the pieces wear the same scans        U   vegetation.js natureUniforms
//     heightAt(x, z)   the ground you stand on        stuff(x, z, o)   what may lie there: o.e earth 0..1, o.s stones 0..1 (up to 2: crushed rock beside a road, a wash's cobbles; past 1 they lie close, patch or no patch)
//   E.update(camera, ms)     once a frame: takes the ground's heights round you, nearest first, for at most ms milliseconds        E.view(camera)   just before it is drawn
// The heights: a square of N x N spots, M metres apart, that goes with you and is written over at its edges only (a torus), because the grass's own height map (2.6 m to a texel) would leave a pebble hanging or
// buried. Every spot carries its own address, so one that isn't measured yet shows nothing; and all of them are measured again in turn (REDO a frame), so ground that is built later is found.
import { GroundCover } from './groundcover.js'; import { NOISE_GLSL, BIO_GLSL, BIO_U, MEANS, TILE } from './ground.js';

const N = 160, M = 0.25, REDO = 48, hash = (a, b, c = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

// ---- the pieces: eight of earth, eight of stone, each a ball of detail d worn and broken into shape. A table: x, y, z and how deep in a hollow a point lies; under it their normals
const noise3 = (x, y, z, s) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), h = (a, b, c) => hash(i + a + (k + c) * 57, j + b, s), m = (a, b, t) => a + (b - a) * t; return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w); };
export function pieces(THREE, d) {
  let g = new THREE.IcosahedronGeometry(1, d); const seen = new Map(), at = [], idx = [], P = g.attributes.position; // (three's comes with every triangle's corners apart: joined again)
  for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], k = v.map(q => Math.round(q * 1e3)).join(); if (!seen.has(k)) { seen.set(k, at.length); at.push(v); } idx.push(seen.get(k)); } g.dispose(); g = null;
  const V = at.length, T = new Float32Array(V * 32 * 4), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let s = 0; s < 16; s++) { const earth = s < 8, cuts = Array.from({ length: earth ? 9 : 11 }, (_, k) => [new THREE.Vector3(hash(s, k, 1) - 0.5, hash(s, k, 2) - 0.5, hash(s, k, 3) - 0.5).normalize(), (earth ? 0.42 : 0.4) + 0.38 * hash(s, k, 4)]), sx = 0.85 + 0.75 * hash(s, 1, 9), sy = (earth ? 0.5 : 0.45) + 0.35 * hash(s, 2, 9), pts = [];
    for (const v of at) { n.set(...v); let r = 1; if (earth) r = 0.5 + 0.8 * noise3(v[0] * 1.5 + 9, v[1] * 1.5 + 9, v[2] * 1.5 + 9, s) + 0.5 * noise3(v[0] * 3.7 + 20, v[1] * 3.7 + 20, v[2] * 3.7 + 20, s + 40) - 0.15; else r = 0.93 + 0.14 * noise3(v[0] * 3 + 9, v[1] * 3 + 9, v[2] * 3 + 9, s);
      n.multiplyScalar(r); for (const [c, h] of cuts) { const o = n.dot(c) - h; if (o > 0) n.addScaledVector(c, -o * (earth ? 0.9 : 0.96)); } pts.push([n.x * sx, n.y * sy, n.z, r]); }
    const nrm = pts.map(() => new THREE.Vector3()); for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [idx[i], idx[i + 1], idx[i + 2]].map(k => pts[k]); a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); a.cross(b); for (let k = 0; k < 3; k++) nrm[idx[i + k]].add(a); }
    pts.forEach((p, i) => { nrm[i].normalize(); T.set([p[0], p[1], p[2], earth ? Math.min(1, Math.max(0, (p[3] - 0.55) * 1.6)) : 1], (s * V + i) * 4); T.set([nrm[i].x, nrm[i].y, nrm[i].z, 0], ((s + 16) * V + i) * 4); }); }
  const tex = new THREE.DataTexture(T, V, 32, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return { V, idx, tex };
}
const ball = (THREE, d) => { const S = pieces(THREE, d), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(S.V * 3), 3)); g.setIndex(S.idx); g.userData.shapes = S.tex; return g; };
// a stem of dead grass lying down: a strip of four bits, bent (x along it, z -1 | 1 across)
const straw = THREE => { const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= 4; i++) { P.push(i / 4 - 0.5, 0, -1, i / 4 - 0.5, 0, 1); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
// a mound: rings round its middle (x the way round, y how far out 0..1)
const mound = THREE => { const g = new THREE.InstancedBufferGeometry(), P = [], I = [], A = 26, R = 9; for (let r = 0; r <= R; r++) for (let a = 0; a < A; a++) { P.push(a / A * Math.PI * 2, r / R, 0); if (r) { const p = (r - 1) * A + a, q = (r - 1) * A + (a + 1) % A; I.push(p, q, q + A, p, q + A, p + A); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };

const HEAD = /* glsl */`
uniform highp sampler2D uCells, eF, eV; uniform ivec4 uRun; uniform vec2 uBase, eMid; uniform vec4 eL, eS; uniform float eWet; // eL: metres to a cell, how far out, which kind of thing, how many (1: as many as there are cells); eS: smallest, largest, how much rarer the large are, how deep they sit
varying vec3 vEC; varying vec3 vEO; varying vec3 vEN; varying vec4 vEK; // colour; where on the piece (metres); its normal there; [height over the ground in its own size, stone 1 | earth 0, hollow, fresh]
${NOISE_GLSL}
`;
const FIELD = /* glsl */`
vec4 eAt(ivec2 c) { vec4 t = texelFetch(eF, ((c % ${N}) + ${N}) % ${N}, 0); if (abs(t.a - float((c.x & 4095) * 4096 + (c.y & 4095))) > 0.5) t = vec4(t.r, -9.0, -9.0, -1.0); return t; } // (not measured yet: nothing lies there)
vec4 eGround(vec2 p, out vec3 n) { vec2 q = p / ${M.toFixed(4)}; ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); vec4 a = eAt(i), b = eAt(i + ivec2(1, 0)), c = eAt(i + ivec2(0, 1)), d = eAt(i + ivec2(1, 1)); n = normalize(vec3((a.r + c.r - b.r - d.r) * 0.5, ${M.toFixed(4)}, (a.r + b.r - c.r - d.r) * 0.5)); return min(a.a, min(b.a, min(c.a, d.a))) < -0.5 ? vec4(a.r, -9.0, -9.0, 0.0) : mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
`;
const BODY = /* glsl */`
  int ci = gl_InstanceID < uRun.x ? gl_InstanceID : uRun.x + (gl_InstanceID - uRun.x + uRun.y) % uRun.z;
  vec2 cell = uBase + texelFetch(uCells, ivec2(ci % uRun.w, ci / uRun.w), 0).rg, hc = cell + eL.z * 37.0;
  float h1 = gHash(hc), h2 = gHash(hc + 17.31), h3 = gHash(hc + 41.77), h4 = gHash(hc + 73.13), h5 = gHash(hc + 91.7), h6 = gHash(hc + 113.3);
  vec2 wp = (cell + vec2(h1, h2)) * eL.x; float big = eS.x + (eS.y - eS.x) * pow(h4, eS.z);
  #if KIND == 0 // what broke off a clod lies round it: small pieces are drawn in toward a scatter of middles
  { float cs = eL.x * 5.0; vec2 q = floor(wp / cs), o = (q + 0.2 + 0.6 * vec2(gHash(q + 5.1), gHash(q + 31.7))) * cs; wp += (o - wp) * 0.45 * h6 * step(0.35, gHash(q + 61.0)); }
  #endif
  float dist = distance(wp, cameraPosition.xz), fade = 1.0 - smoothstep(eL.y * 0.62, eL.y, dist + h6 * eL.y * 0.2);
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0); if (fade < 0.02) return;
  { vec2 f2 = -vec2(viewMatrix[0].z, viewMatrix[2].z); float fl = length(f2); if (fl > 0.5 && dot(wp - cameraPosition.xz, f2 / fl) < -1.0) return; } // behind you
  vec3 gn; vec4 g = eGround(wp, gn); if (g.g + g.b < 0.02) return;
  // the ground shader's own patches of clods and of stones (kClod, kStony there)
  float steep = 1.0 - gn.y, rise = length(gn.xz) / max(gn.y, 0.05), macro = gFbm2(wp * 0.013), macro2 = gFbm2(wp * 0.045 + 5.1);
  float clod = max(smoothstep(0.36, 0.56, gNoise(wp * 0.61 + 80.0)), smoothstep(0.12, 0.5, rise)), stony = smoothstep(0.47, 0.6, gFbm2(wp * 0.15 + 33.1) + (gNoise(wp * 0.9 + 3.0) - 0.5) * 0.24 + smoothstep(0.02, 0.2, steep) * 0.2), close = clamp(g.b - 1.0, 0.0, 1.0), knot = gNoise(wp * 2.3 + 7.0);
  float nE = max(g.g, 0.0) * mix(0.36, 1.0, clod) * smoothstep(0.1, 0.45, knot + clod * 0.25), nS = clamp(g.b, 0.0, 1.0) * mix(mix(0.2, 0.9, stony) * smoothstep(0.2, 0.6, knot + stony * 0.3), 1.0, close);
`;
const PIECE = /* glsl */`
  float all = min(1.0, nE + nS) * eL.w, keep = all - h3; if (keep <= 0.0) return;
  bool stone = h5 * (nE + nS) < nS; int kind = int(h6 * 7.99) + (stone ? 8 : 0); float sz = big * (stone ? mix(0.9, 0.72, close) : 1.0) * smoothstep(0.0, 0.12 * all + 0.01, keep) * fade;
  vec4 s = texelFetch(eV, ivec2(gl_VertexID, kind), 0); vec3 sn = texelFetch(eV, ivec2(gl_VertexID, kind + 16), 0).xyz;
  float a = h1 * 6.2832, b = (h2 - 0.5) * 0.9, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b); mat3 T = mat3(ca, 0.0, -sa, 0.0, 1.0, 0.0, sa, 0.0, ca) * mat3(1.0, 0.0, 0.0, 0.0, cb, sb, 0.0, -sb, cb);
  vec3 p = T * s.xyz, nn = T * sn; float over = p.y; p *= sz; p.y += sz * (0.5 - eS.w * (0.75 + 0.5 * h3)); // sunk in: nothing lies on the ground as on a table
  p.y -= dot(p.xz, gn.xz) / max(gn.y, 0.3) * 1.0; vec3 transformed = vec3(wp.x + p.x, g.r + p.y, wp.y + p.z); // along the slope
  vEO = s.xyz * sz + h4 * 7.0; vEN = sn; vEK = vec4(clamp((over + 0.5 - eS.w * 0.6) * 1.1, 0.0, 1.0), stone ? 1.0 : 0.0, s.a, h5); vNormal = normalize(normalMatrix * nn);
  bioLook(wp); vec3 soil = gSoil(wp, macro, macro2) * bC.rgb * mix(vec3(1.0), vec3(1.0, 0.93, 0.88), smoothstep(0.04, 0.16, steep));
  if (stone) { float t = gHash(hc + 7.7), mesa = 1.0 - smoothstep(-900.0, 900.0, wp.x + 500.0 - wp.y * (wp.y < 0.0 ? 0.7 : 0.2375)); vec3 r = mix(vec3(0.36, 0.305, 0.24), vec3(0.42, 0.335, 0.225), mesa); r = mix(r, vec3(0.255, 0.235, 0.21), step(0.72, t) * 0.8); r = mix(r, vec3(0.52, 0.47, 0.4), step(t, 0.09)); vEC = mix(r, soil * 1.12, 0.3 + 0.2 * h2) * (0.8 + 0.4 * h6); }
  else vEC = soil * mix(0.86, 1.2, h2) * mix(vec3(1.0), vec3(1.04, 0.97, 0.88), h6);
  vEC *= mix(1.0, 0.62, eWet);
`;
const STRAW = /* glsl */`
  float keep = max(g.g, clamp(g.b, 0.0, 1.0) * 0.4) * smoothstep(0.42, 0.7, gNoise(wp * 0.37 + 21.0) * 0.6 + gNoise(wp * 1.9 + 4.0) * 0.4) * (1.0 - close * 0.7) * eL.w - h3; if (keep <= 0.0) return;
  float len = big * smoothstep(0.0, 0.06, keep), a = h1 * 6.2832, t = position.x, bend = (h2 - 0.5) * 0.9; vec2 d = vec2(cos(a), sin(a)), e = vec2(-d.y, d.x), o = d * t * len + e * (bend * (t * t - 0.1) * len);
  float w = max(mix(0.0011, 0.0019, h5) * (1.0 - 0.6 * abs(t)), dist * 0.00045); vec3 n2; vec4 g2 = eGround(wp + o, n2); if (g2.g < -1.0) return;
  o += e * position.z * w; vec3 transformed = vec3(wp.x + o.x, g2.r + 0.003 + 0.02 * h4 * h4 * (0.25 - t * t) * 4.0 + step(0.8, h6) * 0.02 * (t + 0.5), wp.y + o.y);
  vEO = vec3(t * len, 0.0, position.z) + h4 * 7.0; vEN = vec3(0.0, 1.0, 0.0); vEK = vec4(1.0, 2.0, 1.0, h5); vNormal = normalize(normalMatrix * normalize(gn + vec3(e.x, 0.0, e.y) * position.z * 0.45));
  vEC = mix(mix(vec3(0.4, 0.31, 0.155), vec3(0.5, 0.42, 0.26), h2), vec3(0.3, 0.25, 0.18), step(0.75, h6)) * (0.75 + 0.4 * h5) * mix(1.0, 0.66, eWet);
`;
// a pocket gopher's mound: a fan of fine fresh earth thrown to one side of its plugged hole, several in a line; and here and there a ground squirrel's burrow, open, its heap before the door
const MOUND = /* glsl */`
  float run = gNoise(wp * 0.09 + 41.0) * 0.65 + gNoise(wp * 0.31 + 3.0) * 0.35, keep = g.g * smoothstep(0.56, 0.66, run) * (1.0 - smoothstep(0.2, 0.45, rise)) * eL.w - h3; if (keep <= 0.0) return;
  float R = big * smoothstep(0.0, 0.05, keep) * fade, th = position.x, r = position.y, face = h1 * 6.2832, side = cos(th - face), burrow = step(0.78, h6);
  float edge = R * (0.78 + 0.3 * side + 0.22 * (gNoise(vec2(cos(th), sin(th)) * 1.7 + hc) - 0.5)); vec2 o = vec2(cos(th), sin(th)) * edge * r; vec3 n2; vec4 g2 = eGround(wp + o, n2); if (g2.g < -1.0) return;
  #define HEAP(q) (R * mix(0.3, 0.22, burrow) * (pow(max(0.0, 1.0 - dot((q) - vec2(cos(face), sin(face)) * R * 0.2, (q) - vec2(cos(face), sin(face)) * R * 0.2) / (R * R * 0.95)), 1.35) + (gNoise((wp + (q)) * 26.0) - 0.5) * 0.16 * (1.0 - r * r) + (gNoise((wp + (q)) * 61.0) - 0.5) * 0.07) - mix(0.05, 0.4, burrow) * R * exp(-dot((q) + vec2(cos(face), sin(face)) * R * 0.42, (q) + vec2(cos(face), sin(face)) * R * 0.42) / (R * R * 0.03)))
  float ex = 0.012, y0 = max(HEAP(o), 0.004), yx = max(HEAP(o + vec2(ex, 0.0)), 0.004), yz = max(HEAP(o + vec2(0.0, ex)), 0.004), rim = 1.0 - smoothstep(0.86, 1.0, r); vec3 transformed = vec3(wp.x + o.x, g2.r + y0 * rim - 0.012 * r, wp.y + o.y);
  vec3 nn = normalize(n2 + vec3(y0 - yx, 0.0, y0 - yz) / ex * rim * 0.9); vEO = vec3(o.x, y0, o.y) + h4 * 7.0; vEN = vec3(0.0, 1.0, 0.0); vNormal = normalize(normalMatrix * nn); bioLook(wp);
  float hole = burrow * exp(-dot(o + vec2(cos(face), sin(face)) * R * 0.42, o + vec2(cos(face), sin(face)) * R * 0.42) / (R * R * 0.022)); vEK = vec4(1.0 - hole * 0.97, 0.0, 1.0, 1.0);
  vEC = gSoil(wp, macro, macro2) * bC.rgb * mix(vec3(0.8, 0.7, 0.6), vec3(1.05, 1.0, 0.93), h2 * 0.7) * mix(1.0, 0.62, eWet);
`;
const FRAG = /* glsl */`
  { // the scan from the side that faces it, at a clod's own scale; its light and shade on the piece's colour
    vec3 an = abs(vEN), dx = dFdx(vEO), dy = dFdy(vEO); float stone = vEK.y; int k = stone > 0.5 ? 4 : 8; vec2 uv, ux, uy; float s = (stone > 0.5 ? 2.6 : 2.2) / (stone > 0.5 ? ${TILE[4].toFixed(2)} : ${TILE[8].toFixed(2)});
    if (an.y > max(an.x, an.z)) { uv = vEO.xz; ux = dx.xz; uy = dy.xz; } else if (an.x > an.z) { uv = vEO.zy; ux = dx.zy; uy = dy.zy; } else { uv = vEO.xy; ux = dx.xy; uy = dy.xy; }
    vec3 col = vEC; float sky = mix(0.42, 1.0, smoothstep(0.0, 0.4, vEK.x));
    if (stone < 1.5) { vec3 t = textureGrad(eAlb, vec3(uv * s, float(k)), ux * s, uy * s).rgb / (stone > 0.5 ? eMean4 : eMean8); float l = dot(t, vec3(0.2126, 0.7152, 0.0722)); t = mix(vec3(l), t, 0.35) * (min(l, 1.35) / max(l, 1e-3)); col *= mix(vec3(1.0), t, 0.85); eBend = (textureGrad(eNrm, vec3(uv * s, float(k)), ux * s, uy * s).xy * 2.0 - 1.0) * (stone > 0.5 ? 0.9 : 1.3);
      sky *= stone > 0.5 ? 1.0 : mix(0.66, 1.05, vEK.z); if (stone > 0.5) col = mix(col, vEC * vec3(0.98, 0.86, 0.7), (1.0 - smoothstep(0.15, 0.6, vEK.x)) * 0.6); // soil splashed up a stone's foot
      #if KIND == 2
        sky = mix(0.03, 1.0, vEK.x);
      #endif
    } else col *= 0.86 + 0.28 * fract(vEO.x * 40.0);
    diffuseColor.rgb = col * mix(1.0, sky, KIND == 2 ? 1.0 : 0.35); eSky = sky; } // (the sky light is dimmed on its own, below: both together made black berries of them)
`;

export function createEarth({ THREE, scene, layers, heightAt, stuff, U, q = 1 }) {
  const F = new Float32Array(N * N * 4).fill(-9), tex = new THREE.DataTexture(F, N, N, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const order = []; for (let j = -N / 2; j < N / 2; j++) for (let i = -N / 2; i < N / 2; i++) order.push([i, j, i * i + j * j]); order.sort((a, b) => a[2] - b[2]); const O = new Int16Array(order.flatMap(v => [v[0], v[1]])), NO = order.length;
  const key = (i, j) => (i & 4095) * 4096 + (j & 4095), wrap = i => ((i % N) + N) % N, out = { e: 0, s: 0 }, shared = { eF: { value: tex }, eWet: { value: 0 }, eAlb: { value: layers.alb }, eNrm: { value: layers.nrm }, eMean4: { value: new THREE.Vector3(...MEANS.rock) }, eMean8: { value: new THREE.Vector3(...MEANS.clod) } };
  const own = { gAlb: shared.eAlb, gNrm: shared.eNrm }; (layers.layerUsers ||= []).push(own); // (when the real scans come in after the stand-in, setGround puts them here too)
  const k = 1 / Math.sqrt(Math.max(0.2, q)), L = [ // grit, pebbles and crumbs, clods and broken rock, the odd lump; straw; mounds
    { kind: 0, s: 0.08 * k, R: 4.6, lo: 0.0026, hi: 0.0095, rare: 1.7, sink: 0.42, n: 1, geo: ball(THREE, 0) }, { kind: 0, s: 0.15 * k, R: 10, lo: 0.007, hi: 0.026, rare: 2, sink: 0.4, n: 0.95, geo: ball(THREE, 1) },
    { kind: 0, s: 0.36 * k, R: 17.5, lo: 0.018, hi: 0.07, rare: 2.4, sink: 0.42, n: 1, geo: ball(THREE, 1) }, { kind: 0, s: 1.05 * k, R: 19, lo: 0.05, hi: 0.15, rare: 3.4, sink: 0.55, n: 0.42, geo: ball(THREE, 2) },
    { kind: 1, s: 0.1 * k, R: 7, lo: 0.03, hi: 0.13, rare: 1.6, sink: 0, n: 0.9, geo: straw(THREE) }, { kind: 2, s: 1.3, R: 19, lo: 0.17, hi: 0.36, rare: 1.5, sink: 0, n: 0.6, geo: mound(THREE) }];
  const group = new THREE.Group(); group.name = 'earth';
  L.forEach((l, li) => {
    const C = Math.ceil(2 * l.R / l.s), hi = l.R / l.s + 1.5, list = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = i - C / 2, z = j - C / 2; if (Math.hypot(x + 0.5, z + 0.5) <= hi) list.push(Math.floor(x), Math.floor(z)); } GroundCover.prototype.orderCells.call({ THREE }, l, list);
    l.U = { ...shared, uCells: { value: l.tex }, uRun: { value: l.run }, uBase: { value: new THREE.Vector2() }, eL: { value: new THREE.Vector4(l.s, l.R, li + 1, l.n) }, eS: { value: new THREE.Vector4(l.lo, l.hi, l.rare, l.sink) }, eV: { value: l.geo.userData.shapes || null }, ...BIO_U };
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: l.kind === 0 ? THREE.FrontSide : THREE.DoubleSide, transparent: true }); m.defines = { ...m.defines, KIND: l.kind }; m.name = 'earth';
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, l.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + BIO_GLSL + FIELD).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', BODY + [PIECE, STRAW, MOUND][l.kind])
        // the strips laid on the ground (a road's crushed rock, a dirt drive) are drawn a few pixels nearer than they are, and hid every pebble on them: so are these, by as much. (And drawn after them: they are see-through, hence renderOrder)
        .replace('#include <project_vertex>', '#include <project_vertex>\n{ float near = min(0.45, 0.004 * dist * dist / clamp(cameraPosition.y - transformed.y, 0.4, 3.0)), z = mvPosition.z + near; gl_Position.z = (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / -z * gl_Position.w; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEC; varying vec3 vEO; varying vec3 vEN; varying vec4 vEK; uniform highp sampler2DArray eAlb, eNrm; uniform vec3 eMean4, eMean8; vec2 eBend = vec2(0.0); float eSky = 1.0;').replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\n' + (l.kind === 0 ? '{ vec3 f = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(f, normal) < 0.0) f = -f; normal = normalize(mix(normal, f, vEK.y > 0.5 ? 0.62 : 0.55)); }\n' : '') + 'normal = normalize(normal + vec3(eBend, 0.0) * 0.55); vec3 nonPerturbedNormal = normal;')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= eSky; reflectedLight.indirectSpecular *= eSky * 0.6;\n#if NUM_DIR_LIGHTS > 0\n{ vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); reflectedLight.indirectDiffuse += BRDF_Lambert(material.diffuseColor) * directionalLights[0].color * max(0.0, dot(directionalLights[0].direction, up)) * vec3(0.34, 0.27, 0.19) * (0.5 - 0.5 * dot(normal, up)); } // the lit ground lights their shaded sides: dry soil throws a quarter of the sun back up\n#endif'); };
    m.customProgramCacheKey = () => 'earth3' + l.kind; const mesh = new THREE.Mesh(l.geo, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.renderOrder = -0.8; mesh.name = 'earth:' + ['ball', 'straw', 'mound'][l.kind] + li; group.add(mesh); l.mesh = mesh;
  });
  scene.add(group);
  let ci = 1e9, cj = 1e9, at = 0, again = 0, fresh = 0, some = false; const S = { spots: 0, ms: 0, on: true };
  const measure = (i, j) => { const x = i * M, z = j * M, w = (wrap(j) * N + wrap(i)) * 4; out.e = out.s = 0; const y = heightAt(x, z); if (y === null || y !== y) { F[w + 1] = F[w + 2] = 0; } else { stuff(x, z, out, y); if (F[w] !== y || F[w + 1] !== out.e || F[w + 2] !== out.s) some = true; F[w] = y; F[w + 1] = out.e; F[w + 2] = out.s; } F[w + 3] = key(i, j); S.spots++; };
  return { group, layers: L, stats: S, uniforms: shared, field: F,
    update(camera, ms = 0.8) {
      const p = camera.position, i0 = Math.round(p.x / M), j0 = Math.round(p.z / M), t0 = performance.now(); for (const l of L) l.U.uBase.value.set(Math.floor(p.x / l.s), Math.floor(p.z / l.s));
      if (Math.abs(i0 - ci) + Math.abs(j0 - cj) >= 3) { ci = i0; cj = j0; at = 0; }
      for (let n = 0; at < NO; at++) { const i = ci + O[at * 2], j = cj + O[at * 2 + 1]; if (F[(wrap(j) * N + wrap(i)) * 4 + 3] === key(i, j)) continue; measure(i, j); fresh++; some = true; if (++n % 12 === 0 && performance.now() - t0 > ms) { at++; break; } }
      if (at >= NO) for (let n = 0; n < REDO; n++) { again = (again + 1) % NO; measure(ci + O[again * 2], cj + O[again * 2 + 1]); }
      if (some && (at >= NO || fresh > 160)) { tex.needsUpdate = true; fresh = 0; some = false; } S.ms = performance.now() - t0; },
    view(camera) { const w = (wrap(cj) * N + wrap(ci)) * 4; group.visible = S.on && !(camera.position.y - F[w] > 24); /* (from the air none of it shows) */ if (group.visible) GroundCover.prototype.view.call({ layers: L }, camera); },
  };
}
