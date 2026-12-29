// What a gun is made of and how it has been used. One material for the whole gun: each corner of the model carries which finish
// it has (aM.x), how exposed it is (aM.y), how much it is handled (aM.w), and in aP the
// piece's own number, a pattern, and how much soot it gets. The table below says what each finish is: the metal's measured
// colour (linear), how rough, what comes through when it wears, how fast. The wear itself is worked out per pixel, in the gun's
// own metres, from scanned scratches (src/patina.js) and noise, so it stays put when the gun turns. What shades what is looked up in a small
// block of cells (shape.js surface, fill): the corners go dark, a rail is not reflected through its own mount, the sun stops at the sights.
//   const F = createFinish(THREE, { patina, fine, sheet })   patina: createPatina's result (its scans), or null   fine: false on Low and Potato
//   F.material(fin, copy, vox)   fin: the shop's paint (FIN below), copy: 0..7, how this one has worn, vox: F.block(shop.fill(...))     F.id(name)   F.plain(name, fin)  a stock material
//   F.see(POST.R.last, camera)  each frame: reflections of what is on the screen      F.room({...})  the room the guns are in, or null
//   F.hold(k)   1: somebody holds them (their dark shape stands in the metal), 0: nobody
//   F.CELL   where each engraving is on the sheet
// Patterns (aP.y * 255): 1 chequered, 2 stippled, 3 brushed along the gun, 4 turned, 5 moulded grain, 6 engraved, 7 heat colours, 8 knurled
// Wear is in STYLE.md, "Guns".
const T = { // colour, metal, rough, under (0 itself, 1 steel, 2 aluminium, 3 brass, 4 pale wood), how fast it wears, thin colour
  nitride: [[0.108, 0.110, 0.116], 0.94, 0.36, 1, 0.75, [0.2, 0.195, 0.185]], blued: [[0.112, 0.124, 0.158], 1, 0.24, 1, 1, [0.18, 0.14, 0.12]], park: [[0.138, 0.144, 0.134], 0.6, 0.55, 1, 0.8, [0.23, 0.23, 0.22]],
  anod: [[0.088, 0.088, 0.093], 0.78, 0.42, 2, 0.85, [0.26, 0.26, 0.265]], steel: [[0.56, 0.55, 0.52], 1, 0.3, 0, 0.3, [0.5, 0.48, 0.44]], pin: [[0.2, 0.2, 0.2], 1, 0.34, 1, 1, [0.4, 0.39, 0.37]], bright: [[0.62, 0.6, 0.57], 1, 0.2, 0, 0.3, [0.55, 0.53, 0.5]],
  brass: [[0.83, 0.63, 0.27], 1, 0.27, 3, 0.5, [0.55, 0.37, 0.14]], copper: [[0.8, 0.46, 0.3], 1, 0.3, 0, 0.4, [0.5, 0.26, 0.15]], gold: [[1, 0.72, 0.31], 1, 0.19, 1, 0.55, [0.8, 0.6, 0.36]], nickel: [[0.7, 0.64, 0.56], 1, 0.17, 3, 0.35, [0.6, 0.55, 0.48]], alu: [[0.8, 0.81, 0.82], 1, 0.36, 0, 0.4, [0.7, 0.7, 0.71]], lead: [[0.3, 0.31, 0.34], 1, 0.55, 0, 0.3, [0.4, 0.41, 0.44]],
  polymer: [[0.038, 0.038, 0.0395], 0, 0.48, 0, 0.5, [0.043, 0.043, 0.044]], olive: [[0.068, 0.076, 0.044], 0, 0.6, 0, 0.5, [0.1, 0.108, 0.07]], paint: [[0.058, 0.066, 0.038], 0.05, 0.58, 1, 0.95, [0.12, 0.12, 0.1]], tan: [[0.32, 0.235, 0.145], 0.05, 0.55, 1, 0.8, [0.42, 0.33, 0.22]], tanp: [[0.29, 0.215, 0.135], 0, 0.58, 0, 0.5, [0.36, 0.28, 0.19]],
  green: [[0.052, 0.07, 0.042], 0.05, 0.55, 1, 0.85, [0.1, 0.12, 0.085]], greenp: [[0.05, 0.063, 0.038], 0, 0.58, 0, 0.5, [0.085, 0.1, 0.066]], ox: [[0.105, 0.018, 0.015], 0.1, 0.45, 1, 0.85, [0.22, 0.07, 0.055]], ebony: [[0.017, 0.013, 0.011], 0, 0.4, 0, 0.5, [0.04, 0.03, 0.022]],
  graphite: [[0.075, 0.077, 0.08], 0.2, 0.5, 1, 0.8, [0.17, 0.17, 0.17]], brushed: [[0.56, 0.55, 0.53], 1, 0.33, 0, 0.3, [0.5, 0.48, 0.45]], navy: [[0.022, 0.034, 0.066], 0.1, 0.48, 1, 0.85, [0.07, 0.085, 0.12]], bronze: [[0.23, 0.145, 0.075], 0.45, 0.42, 1, 0.8, [0.33, 0.24, 0.15]],
  cased: [[0.42, 0.36, 0.28], 1, 0.27, 1, 0.45, [0.4, 0.38, 0.35], 5], // case-hardened: straw, brown and blue clouds
  camoW: [[0.062, 0.078, 0.04], 0.05, 0.56, 1, 0.8, [0.15, 0.1, 0.055], 4], camoWp: [[0.062, 0.078, 0.04], 0, 0.58, 0, 0.5, [0.15, 0.1, 0.055], 4], camoA: [[0.36, 0.27, 0.17], 0.05, 0.56, 1, 0.8, [0.17, 0.125, 0.075], 4], camoAp: [[0.36, 0.27, 0.17], 0, 0.58, 0, 0.5, [0.17, 0.125, 0.075], 4], // camouflage: its ground, its second colour; the third is the ground, dark
  camoU: [[0.24, 0.245, 0.25], 0.05, 0.54, 1, 0.8, [0.46, 0.46, 0.45], 4], camoUp: [[0.24, 0.245, 0.25], 0, 0.56, 0, 0.5, [0.46, 0.46, 0.45], 4], camoT: [[0.21, 0.165, 0.08], 0.05, 0.56, 1, 0.8, [0.075, 0.095, 0.045], 6], camoTp: [[0.21, 0.165, 0.08], 0, 0.58, 0, 0.5, [0.075, 0.095, 0.045], 6],
  walnut: [[0.178, 0.09, 0.046], 0, 0.44, 4, 0.8, [0.27, 0.155, 0.083]], grip: [[0.155, 0.08, 0.043], 0, 0.44, 4, 0.8, [0.25, 0.145, 0.08], 1.25], pearl: [[0.74, 0.725, 0.67], 0, 0.16, 0, 0.2, [0.6, 0.57, 0.5], 3], rubber: [[0.016, 0.016, 0.0165], 0, 0.86, 0, 0.3, [0.03, 0.03, 0.031]], hole: [[0.0035, 0.0035, 0.004], 0, 0.95, 0, 0, [0.004, 0.004, 0.004]],
  white: [[0.76, 0.75, 0.7], 0, 0.42, 0, 0.6, [0.5, 0.49, 0.45]], red: [[0.55, 0.022, 0.014], 0, 0.35, 0, 0.5, [0.4, 0.05, 0.04]], fibre: [[0.1, 0.62, 0.08], 0, 0.2, 0, 0.1, [0.1, 0.5, 0.08]], lens: [[0.05, 0.035, 0.08], 0.9, 0.035, 0, 0, [0.05, 0.04, 0.08]], hull: [[0.36, 0.018, 0.014], 0, 0.36, 0, 0.4, [0.42, 0.06, 0.05]], cloth: [[0.09, 0.085, 0.06], 0, 0.95, 0, 0.3, [0.13, 0.12, 0.09]],
};
const NAMES = Object.keys(T);
// the shop's paint: which finish each of these turns into (null: as it comes)
const METAL = ['nitride', 'blued', 'park', 'anod', 'paint'], FURN = ['polymer', 'olive', 'walnut', 'grip'];
const FIN = [{}, ['tan', 'tanp'], ['green', 'greenp'], ['nickel', 'polymer'], ['ox', 'polymer'], ['gold', 'ebony'], ['graphite', 'polymer'], ['brushed', 'polymer'], ['navy', 'polymer'], ['bronze', 'polymer'], ['cased', 'walnut'], ['camoW', 'camoWp'], ['camoA', 'camoAp'], ['camoU', 'camoUp'], ['camoT', 'camoTp']];
const CELLS = { cal9: 0, cal12: 1, cal5: 2, cal7: 3, cal40: 4, serial: 5, maker: 6, safe: 7, warn: 8, serial2: 9, lot: 10, arrow: 11, scale: 12, rocket: 13, inst: 14, dots: 15 }, CW = 2, CH = 8; // the sheet: 2 across, 8 down

export function createFinish(THREE, { patina = null, fine = true } = {}) {
  const id = n => Math.max(0, NAMES.indexOf(n));
  fine = fine && !!patina;
  // the engraving sheet: r how deep it is cut, g white filling, b red filling
  const sheet = (() => {
    const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; x.textAlign = 'left';
    const at = (k, f) => { const i = CELLS[k], w = W / CW, h = H / CH; x.save(); x.beginPath(); x.rect((i % CW) * w, Math.floor(i / CW) * h, w, h); x.clip(); x.translate((i % CW) * w, Math.floor(i / CW) * h); f(w, h); x.restore(); }, line = (s, px, y, font = '700', col = '#f00', w = 480) => { x.fillStyle = col; x.font = `${font} ${px}px "Barlow Condensed", "Roboto Condensed", "Arial Narrow", sans-serif`; x.fillText(s, 14, y, w); };
    at('cal9', () => { line('CAL. 9 MM  ·  4.7 IN', 58, 66); }); at('cal12', () => { line('12 GA.  2¾ & 3 IN.  MOD.', 54, 66); }); at('cal5', () => { line('5.5 MM   1:8', 62, 66); }); at('cal7', () => { line('7.6 MM  MATCH  1:11', 58, 66); }); at('cal40', () => { line('40 MM  ·  LOW PRESSURE', 56, 66); });
    at('serial', () => { line('PV 0417 226', 74, 66, '600'); }); at('serial2', () => { line('PV 1108 953', 74, 66, '600'); }); at('lot', () => { line('LOT 22-117   ▽ 4', 54, 66); });
    at('maker', () => { line('STAGECOACH ARMS CO.', 56, 44); line('RAMONA GRADE, CALIF.', 40, 96, '500'); }); at('warn', () => { line('READ MANUAL BEFORE USE', 42, 44, '500'); line('KEEP POINTED DOWNRANGE', 42, 92, '500'); });
    at('safe', () => { line('SAFE', 60, 36, '700', '#ff0'); line('FIRE', 60, 96, '700', '#f0f'); }); at('arrow', () => { x.fillStyle = '#ff0'; x.beginPath(); x.moveTo(20, 64); x.lineTo(120, 20); x.lineTo(120, 46); x.lineTo(300, 46); x.lineTo(300, 82); x.lineTo(120, 82); x.lineTo(120, 108); x.fill(); });
    at('scale', (w) => { x.fillStyle = '#ff0'; for (let i = 0; i < 30; i++) x.fillRect(12 + i * (w - 24) / 30, 24, 4, i % 5 ? 34 : 62); line('0', 34, 106, '600', '#ff0'); x.fillText('5', 98, 106); x.fillText('10', 176, 106); x.fillText('15', 256, 106); x.fillText('20', 336, 106); }); at('rocket', () => { line('ROCKET, PRACTICE, INERT', 46, 40, '700', '#ff0'); line('LOT 9-31   MFD 03-19', 40, 92, '600', '#ff0'); }); at('inst', () => { line('1 PULL PIN  2 RAISE SIGHT  3 CLEAR BACK', 30, 40, '600', '#ff0'); line('BACK BLAST 30 M', 46, 90, '700', '#f0f'); }); at('dots', () => { x.fillStyle = '#ff0'; x.beginPath(); x.arc(64, 64, 34, 0, 7); x.fill(); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
  })();
  const CELL = {}; for (const k in CELLS) { const i = CELLS[k], u = (i % CW) / CW, v = 1 - (Math.floor(i / CW) + 1) / CH; CELL[k] = [u, v, u + 1 / CW, v + 1 / CH]; }

  // the finishes as a small picture: a column each, its rows colour and metal, rough and under and wear and grain, thin colour
  const tables = new Map();
  function table(fin) {
    let t = tables.get(fin); if (t) return t; const F = fin ? FIN[fin] : null, N = NAMES.length, D = new Float32Array(N * 12); NAMES.forEach((n, i) => { const q = T[F && METAL.includes(n) ? F[0] : F && FURN.includes(n) ? F[1] : n]; D.set([...q[0], q[1]], i * 4); D.set([q[2], q[3], q[4], q[6] ? q[6] : q === T.walnut ? 1 : q === T.rubber || q[1] < 0.02 && q !== T.white && q !== T.red ? 2 : 0], (N + i) * 4); D.set([...q[5], 0], (2 * N + i) * 4); });
    t = new THREE.DataTexture(D, N, 3, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; tables.set(fin, t); return t;
  }
  const PV = /* glsl */`#include <common>
attribute vec4 aM, aP; flat varying int gK; varying vec4 gE, gU; varying vec3 gP, gN, gV;`;
  const MV = /* glsl */`#include <begin_vertex>
{ gK = int(aM.x * 255.0 + 0.5); gE = vec4(aM.yzw, aP.z); gP = position; gN = normal; gU = vec4(uv, aP.y * 255.0, aP.x); gV = (vec4(-(modelViewMatrix * vec4(position, 1.0)).xyz, 0.0) * modelViewMatrix).xyz; }`;
  const PF = /* glsl */`#include <common>
uniform sampler2D uSheet; uniform highp sampler2D uTab; uniform vec4 uUse; uniform float uHot, uFoul; uniform mediump sampler3D uVox; uniform vec4 uVoxAt; uniform vec3 uVoxN; uniform mat4 modelViewMatrix; uniform sampler2D uLast; uniform vec4 uLastK; uniform vec4 uRoom; uniform mat4 uRoomM; uniform vec3 uRoomC[3]; uniform vec4 uRoomL[6]; flat varying int gK; varying vec4 gE, gU; varying vec3 gP, gN, gV; uniform vec4 uHold; uniform vec3 uSelf; float gAO = 1.0, gRO = 1.0, gAnis = 0.0, gOil = 0.0, gFilmA = 0.022; vec3 gTan = vec3(0.0, 0.0, 1.0), gBent = vec3(0.0), gShine = vec3(0.0), gLens = vec3(0.0), gTube = vec3(0.0); float gCell(vec3 p, float l) { return textureLod(uVox, (p - uVoxAt.xyz) * uVoxAt.w / uVoxN, l).r; } // uUse: how worn, its own offsets, oil
float gh(vec3 p) { uvec3 u = uvec3(ivec3(floor(p + 0.5))) * uvec3(1597334677u, 3812015801u, 2798796415u); return float(((u.x ^ u.y ^ u.z) * 1597334677u) >> 8) / 16777216.0; }
float gn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gh(i), gh(i + vec3(1, 0, 0)), f.x), mix(gh(i + vec3(0, 1, 0)), gh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(gh(i + vec3(0, 0, 1)), gh(i + vec3(1, 0, 1)), f.x), mix(gh(i + vec3(0, 1, 1)), gh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// a room round the gun: walls where they are, lamps as soft bright strips on its ceiling. rough: how far their edges are smeared
// what the room's lamps throw on a face at w that looks along n (both in the world); way: where most of it comes from
vec3 gRoomLit(vec3 w, vec3 n, out vec3 way) { vec3 p = (uRoomM * vec4(w, 1.0)).xyz, m = mat3(uRoomM) * n, to = vec3(0.0, 1e-4, 0.0); float e = 0.0; for (int i = 0; i < 6; i++) { vec4 l = abs(vec4(0.0, 0.0, uRoomL[i].zw)) + vec4(uRoomL[i].xy, 0.0, 0.0); if (l.w == 0.0) continue; vec3 L = vec3(l.x, uRoom.y - 0.03, l.y) - p; float q = max(dot(L, L), 0.09); L /= sqrt(q); float c = max(dot(m, L) * 0.94 + 0.06, 0.0) * max(L.y, 0.0) * 4.0 * l.z * l.w / q; e += c; to += L * c; } way = normalize(transpose(mat3(uRoomM)) * to); return vec3(1.0, 0.95, 0.86) * e * uRoom.w; }
vec3 gRoomSee(vec3 w, vec3 d, float rough) { vec3 p = (uRoomM * vec4(w, 1.0)).xyz, v = mat3(uRoomM) * d, hs = vec3(uRoom.x, uRoom.y, uRoom.z), a = max((hs * sign(v) - p) / (abs(v) + 1e-4) * sign(v), vec3(1e-3)); a = (hs - p * sign(v)) / (abs(v) + 1e-4); float t = min(a.x, min(a.y, a.z)); vec3 h = p + v * t; float up = smoothstep(-0.12 - rough, 0.12 + rough, v.y - 0.25 * (1.0 - rough)), dn = smoothstep(-0.12 - rough, 0.12 + rough, -v.y - 0.25 * (1.0 - rough)); vec3 c = mix(mix(uRoomC[0], uRoomC[2], up), uRoomC[1], dn) * (0.75 + 0.25 * smoothstep(-hs.y, hs.y, h.y));
  if (v.y > 0.0) { float tc = (hs.y - p.y) / (v.y + 1e-3); vec2 q = p.xz + v.xz * tc; float s = 0.03 + tc * rough * rough * 1.6; for (int i = 0; i < 6; i++) { vec4 L = uRoomL[i]; if (L.w == 0.0) continue; vec2 e = abs(q - L.xy) - abs(vec2(L.z, L.w)), k = 1.0 - smoothstep(vec2(-s), vec2(s), e); vec2 sz = min(vec2(1.0), abs(vec2(L.z, L.w)) / s); c += k.x * k.y * sz.x * sz.y * uRoom.w * vec3(1.0, 0.97, 0.91) * smoothstep(0.02, 0.2, v.y); } } return c; }
vec2 gFace(vec3 P, vec3 an) { return an.x > an.y && an.x > an.z ? P.zy : an.y > an.z ? P.zx : P.xy; }
float gRelief(vec3 P, vec3 an, int pat) { if (pat == 2) return smoothstep(0.32, 0.74, gn(P * 900.0 + 7.0)); vec2 q = gFace(P, an), d = vec2(q.x + q.y * 0.62, q.x - q.y * 0.62) * (pat == 8 ? 900.0 : 620.0), t = abs(fract(d) - 0.5) * 2.0; float c = min(t.x, t.y); return pat == 8 ? smoothstep(0.0, 0.7, c) : min(1.0, c * 1.25); }
vec3 gBump(vec3 eye, vec3 n, float h, float fd) { vec3 sx = dFdx(eye), sy = dFdy(eye), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * fd; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); float gl = length(g), dl = max(abs(det), 1e-20); g *= min(1.0, 1.1 * dl / max(gl, 1e-20)); return normalize(dl * n - g); }`;
  const MF = /* glsl */`{ vec4 gC = texelFetch(uTab, ivec2(gK, 0), 0), gR = texelFetch(uTab, ivec2(gK, 1), 0), gT = texelFetch(uTab, ivec2(gK, 2), 0); vec3 P = gP + uUse.yzw * 0.37, an = abs(gN); int pat = int(gU.z + 0.5); float px = length(fwidth(gP)) + 1e-7, kF = 1.0 - smoothstep(0.0004, 0.0016, px), edge = clamp(gE.x, 0.0, 1.0), ao = 1.0, rub = clamp(gE.z, 0.0, 1.0), soot = clamp(gE.w, 0.0, 1.0), wood = step(0.5, gR.w) * step(gR.w, 1.5), poly = step(1.5, gR.w) * step(gR.w, 2.5), h = 0.0;
  float sunk = 0.0; vec3 vO = normalize(gV); float nvO = max(dot(vO, gN), 0.14); bool near = px < 0.00055; // relief close by is seen into: the ray goes on under the surface until it meets the pattern's height
#ifdef GUN_FINE
  if (near && (pat == 1 || pat == 8 || pat == 2)) { float D = pat == 2 ? 0.00034 : pat == 8 ? 0.00042 : 0.00055; vec3 dv = -vO / nvO * D / 7.0, p1 = P; float z = 0.0, z0 = 0.0, d0 = 0.0; for (int i = 0; i < 8; i++) { float g = 1.0 - gRelief(p1, an, pat); if (z >= g) { float a = z - g, b = d0 - z0; float k = a / max(a + b, 1e-4); p1 -= dv * k; z -= k / 7.0; break; } z0 = z; d0 = g; p1 += dv; z += 1.0 / 7.0; } P = p1; sunk = clamp(z, 0.0, 1.0); }
#endif
  // the face it lies on: s along the gun where there is one, so brushing and scratches run with it
  vec2 q = an.x > an.y && an.x > an.z ? P.zy : an.y > an.z ? P.zx : P.xy, dqx = dFdx(an.x > an.y && an.x > an.z ? gP.zy : an.y > an.z ? gP.zx : gP.xy), dqy = dFdy(an.x > an.y && an.x > an.z ? gP.zy : an.y > an.z ? gP.zx : gP.xy);
  float big = gn(P * 38.0), mid = gn(P * 160.0 + 3.1), small = gn(P * 700.0);
#ifdef GUN_FINE
  vec3 sA = textureGrad(uPatA, q * 5.2 + gU.w, dqx * 5.2, dqy * 5.2).rgb, sB = textureGrad(uPatB, q.yx * 3.1 + gU.w * 0.7, dqx.yx * 3.1, dqy.yx * 3.1).rgb;
#else
  vec3 sA = vec3(0.12, 0.1 * step(0.8, mid), 0.5), sB = vec3(0.2, 0.2, 0.2 * big);
#endif
  { float o1 = gCell(gP + gN * 0.0042, 0.6), o2 = gCell(gP + gN * 0.0095, 1.7), o3 = gCell(gP + gN * 0.021, 2.7); ao = (1.0 - 0.62 * smoothstep(0.3, 0.95, o1)) * (1.0 - 0.6 * smoothstep(0.22, 0.85, o2)) * (1.0 - 0.45 * smoothstep(0.12, 0.75, o3)); // three cells ever further out and bigger: a wide cone along the normal
    vec3 rd = reflect(-normalize(gV), gN), r0 = gP + gN * 0.003; float up1 = clamp(dot(rd, gN), 0.0, 1.0), lift = 0.34 * (1.0 - up1); gRO = (1.0 - 0.8 * smoothstep(0.3 + lift, 0.95, gCell(r0 + rd * 0.006, 0.5))) * (1.0 - 0.75 * smoothstep(0.26 + lift, 0.95, gCell(r0 + rd * 0.015, 1.4))) * (1.0 - 0.6 * smoothstep(0.2 + lift, 0.9, gCell(r0 + rd * 0.034, 2.4))); } // (lift: a ray that skims a flat passes through half full cells of its own)
  vec3 col = gC.rgb; float metal = gC.w, rough = gR.x, use = uUse.x;
  if (wood > 0.5) { // solid timber: the rings of a trunk that lies a little askew to the gun, pores and fibres along the grain
    if (gR.w > 1.1) P = vec3(P.x, P.z * 0.965 - P.y * 0.262, P.y * 0.965 + P.z * 0.262); // a pistol's panels: the grain runs down the grip, not along the barrel
    vec3 w = vec3(P.x * 1.0 + 0.012 * sin(P.z * 7.0) + 0.05, P.y + 0.021 * sin(P.z * 4.3 + 1.0) + 0.3 * P.x, P.z); float ring = length(w.xy - vec2(-0.09, -0.115)) * 210.0 + gn(P * vec3(60.0, 60.0, 9.0)) * 2.4 + gn(P * vec3(150.0, 150.0, 14.0)) * 0.7, r = fract(ring), late = smoothstep(0.25, 0.9, r) * (1.0 - smoothstep(0.93, 1.0, r)), tone = gh(vec3(floor(ring), 3.0, 7.0));
    float fib = gn(P * vec3(2600.0, 2600.0, 70.0)), pore = smoothstep(0.72, 0.86, gn(P * vec3(2100.0, 2100.0, 120.0) + 9.0)) * (1.0 - late * 0.6), fig = gn(P * vec3(30.0, 30.0, 85.0) + 5.0);
    col = mix(col * 1.2, col * 0.56, late * (0.3 + 0.7 * tone) * (1.0 - 0.45 * smoothstep(0.0004, 0.0016, px))); col *= 0.82 + 0.36 * fib * kF + 0.18 * (1.0 - kF); col = mix(col, col * vec3(0.36, 0.3, 0.27), pore * 0.75 * kF); col *= 0.86 + 0.3 * fig + 0.2 * (big - 0.5); h -= pore * 0.00006 + (fib - 0.5) * 0.00002; rough += 0.1 * pore + 0.1 * (fib - 0.5);
  }
  if (gR.w > 2.5) { // the shop's fancier work: 3 pearl, 4 camouflage, 5 case-hardened, 6 tiger stripe
    if (gR.w < 3.5) { float f = gn(P * vec3(90.0, 60.0, 60.0) + gn(P * 45.0) * 3.0); col *= 0.86 + 0.2 * f; col = mix(col, col * mix(vec3(1.0, 0.9, 0.92), vec3(0.88, 1.0, 0.98), f), 0.7); }
    else if (gR.w < 4.5) { float a1 = gn(P * vec3(34.0, 40.0, 22.0)) * 0.7 + gn(P * 95.0) * 0.3, a2 = gn(P * vec3(38.0, 44.0, 25.0) + 17.0) * 0.7 + gn(P * 105.0 + 5.0) * 0.3; col = mix(col, gT.rgb, smoothstep(0.52, 0.53 + px * 60.0, a1)); col = mix(col, gC.rgb * 0.24, smoothstep(0.58, 0.59 + px * 60.0, a2)); }
    else if (gR.w < 5.5) { float f = gn(P * 42.0 + gn(P * 85.0) * 1.6) * 0.75 + gn(P * 190.0) * 0.25; col = mix(vec3(0.5, 0.42, 0.29), vec3(0.3, 0.15, 0.12), smoothstep(0.3, 0.46, f)); col = mix(col, vec3(0.1, 0.17, 0.33), smoothstep(0.46, 0.58, f)); col = mix(col, vec3(0.34, 0.38, 0.4), smoothstep(0.62, 0.78, f)); }
    else { float f = gn(vec3(P.x * 20.0, P.y * 95.0, P.z * 17.0) + gn(P * 48.0) * 1.5), g2 = gn(vec3(P.x * 20.0, P.y * 80.0, P.z * 15.0) + 31.0 + gn(P * 40.0)); col = mix(col, gT.rgb, smoothstep(0.55, 0.56 + px * 60.0, g2)); col = mix(col, gC.rgb * 0.13, smoothstep(0.54, 0.55 + px * 60.0, f)); } }
  if (gR.x > 0.36 && gR.x < 0.62 && metal > 0.3 && pat == 0) { float g = gn(P * 1900.0) * 0.6 + small * 0.4; h += (g - 0.5) * 0.000045 * kF; rough += (g - 0.5) * 0.1 * kF; } // blasted before it was blacked: a fine dry grain
  if (poly > 0.5) { float g = small * 0.6 + gn(P * 1500.0) * 0.4; h += (g - 0.5) * 0.00005 * kF * (1.0 - 0.75 * rub); rough += (g - 0.5) * 0.12 * kF; } // moulded: a fine sand grain, polished off where it is held
  if (pat == 1 || pat == 8) { float f = pat == 8 ? 900.0 : 620.0; vec2 d = vec2(q.x + q.y * 0.62, q.x - q.y * 0.62) * f, t = abs(fract(d) - 0.5) * 2.0; float k = 1.0 - smoothstep(0.35, 1.1, f * px), c = min(t.x, t.y); h += c * 0.00042 * k; ao *= mix(0.8, 0.32 + 0.68 * smoothstep(0.0, 0.6, c), k); rough += 0.06 + 0.12 * sunk + 0.13 * (1.0 - k); edge = max(edge, smoothstep(0.75, 1.0, c) * 0.55 * k); }
  if (pat == 2) { float s2 = gn(P * 900.0 + 7.0); h += smoothstep(0.32, 0.74, s2) * 0.0003 * kF; ao *= mix(0.88, 0.5 + 0.5 * smoothstep(0.3, 0.7, s2), kF); rough += 0.08 + 0.1 * (1.0 - kF); }
  if (pat == 3 || pat == 4) { float s3 = (pat == 4 ? gP.z : an.x > an.y ? P.y : P.x), l = gn(vec3(s3 * 5200.0, pat == 4 ? 0.0 : P.z * 24.0, gU.w * 9.0)) * 0.6 + gn(vec3(s3 * 12000.0, pat == 4 ? 1.0 : P.z * 40.0, 2.0)) * 0.4, k = 1.0 - smoothstep(0.00006, 0.00035, px); h += (l - 0.5) * 0.000018 * k; rough += (l - 0.5) * 0.16 * k + 0.05 * (1.0 - k); col *= 1.0 + (l - 0.5) * 0.14 * k; }
  // wear: thin first, then through to what is under it. High where it is exposed or handled; scanned scratches and a slow noise break it up
  float brk = gn(P * vec3(260.0, 260.0, 95.0) + 21.0), w0 = edge * edge * (0.36 + 0.3 * brk) + rub * 0.26 + (big - 0.5) * 0.66 + (mid - 0.5) * 0.42 + sA.g * 0.14 + (use - 0.5) * 0.62; w0 *= gR.z * smoothstep(0.0, 0.35, edge * 0.75 + rub * 0.75) ; float soft = 0.05 + px * 40.0;
  float thin = smoothstep(0.34, 0.66, w0), bare = smoothstep(0.75 - soft, 0.82 + soft, w0 + (small - 0.5) * 0.26 + (brk - 0.5) * 0.2), scr = sA.g * smoothstep(0.35, 0.75, big + 0.35 * use) * kF; int under = int(gR.y + 0.5);
  col = mix(col, gT.rgb, thin * 0.62 * (1.0 - wood * 0.3)); rough += thin * (poly > 0.5 ? -0.16 : wood > 0.5 ? 0.12 : 0.05);
  if (under > 0) { vec3 u = under == 1 ? vec3(0.45, 0.437, 0.415) : under == 2 ? vec3(0.62, 0.625, 0.63) : under == 3 ? vec3(0.72, 0.52, 0.24) : vec3(0.36, 0.215, 0.115); float um = under == 4 ? 0.0 : 1.0, sc = under == 4 ? 0.0 : smoothstep(0.55, 0.95, scr * (0.7 + 0.6 * thin)) * 0.55, b = max(bare, sc); u *= (0.86 + 0.2 * small) * (0.7 + 0.3 * smoothstep(0.7, 0.95, w0)); col = mix(col, u, b); metal = mix(metal, um, b); rough = mix(rough, under == 4 ? 0.62 : 0.34 + 0.16 * mid, b); h -= bare * 0.00002; }
  // tarnish on brass, copper and silver: brown where nothing rubs
  if (metal > 0.9 && under != 1 && under != 2) { float tn = smoothstep(0.4, 0.75, big * 0.6 + mid * 0.4 + (1.0 - ao) * 0.5 - edge * 0.35 - rub * 0.2); col = mix(col, gT.rgb, tn * 0.45); rough += tn * 0.12; }
  if (pat == 7) { float t = clamp((gU.x), 0.0, 1.0) + (mid - 0.5) * 0.12; vec3 hc = mix(vec3(0.56, 0.5, 0.4), vec3(0.62, 0.4, 0.16), smoothstep(0.1, 0.35, t)); hc = mix(hc, vec3(0.34, 0.13, 0.2), smoothstep(0.35, 0.55, t)); hc = mix(hc, vec3(0.1, 0.16, 0.36), smoothstep(0.55, 0.75, t)); hc = mix(hc, vec3(0.22, 0.27, 0.32), smoothstep(0.75, 1.0, t)); col = mix(col, hc, 0.75 * (1.0 - bare * 0.5)); metal = 1.0; }
  float eng = 0.0; if (pat == 6) { vec2 euv = gU.xy; vec2 du = dFdx(gU.xy), dv2 = dFdy(gU.xy); vec3 px1 = dFdx(gP), py1 = dFdy(gP), vt = vO - gN * dot(vO, gN); float ga = dot(px1, px1), gb = dot(px1, py1), gc = dot(py1, py1), gd = max(ga * gc - gb * gb, 1e-24), gp = dot(vt, px1), gq = dot(vt, py1); vec2 slide = (du * (gp * gc - gq * gb) + dv2 * (gq * ga - gp * gb)) / gd / nvO * 0.00016; vec3 t = textureGrad(uSheet, euv, du, dv2).rgb; if (near) { float z = 0.0; for (int i = 0; i < 4; i++) { float d1 = textureGrad(uSheet, euv - slide * z, du, dv2).r; if (z >= d1) break; z += 0.25; } t = textureGrad(uSheet, euv - slide * z, du, dv2).rgb; } eng = t.r; float w = max(t.g, t.b) * step(0.35, gn(P * 420.0) + 0.45 - 0.3 * use); col = mix(col, mix(vec3(0.008), t.b > t.g ? vec3(0.5, 0.02, 0.015) : vec3(0.7, 0.69, 0.64), w), eng * 0.94); metal *= 1.0 - eng; rough = mix(rough, 0.6, eng); h -= eng * 0.00009; ao *= 1.0 - 0.3 * eng; }
  // soot round the port and the muzzle, oil in the seams, dust in the corners and on what faces up, finger marks in the shine
  float s4 = clamp(soot * (0.55 + 0.9 * big) * (1.0 + 0.9 * uFoul) - 0.12 + (mid - 0.5) * 0.35 * soot + uFoul * (1.0 - edge) * smoothstep(0.42, 0.75, big * 0.6 + mid * 0.5) * 0.5, 0.0, 1.0); /* uFoul: how long since it was cleaned: more of it at the port and the muzzle, and smears where nothing rubs them off */ col = mix(col, vec3(0.013, 0.0125, 0.012), s4 * 0.86); metal *= 1.0 - 0.8 * s4; rough = mix(rough, 0.82, s4 * 0.8);
  float seam = smoothstep(0.75, 0.3, ao); if (poly < 0.5 && wood < 0.5) { col *= 1.0 - 0.35 * seam; rough = mix(rough, rough * 0.72, seam * 0.7); }
  float upw = (vec4(normal, 0.0) * viewMatrix).y, dust = (sB.r * 0.5 + 0.3) * (0.1 * smoothstep(0.3, 0.9, upw) + 0.42 * smoothstep(0.62, 0.25, ao)) * (0.4 + 0.9 * use) * smoothstep(0.35, 0.7, big + 0.2); col = mix(col, vec3(0.27, 0.235, 0.19), dust * 0.55); rough = mix(rough, 0.9, dust * 0.8); metal *= 1.0 - 0.7 * dust;
  float marks = sB.b * (0.35 + 0.65 * smoothstep(0.35, 0.65, gn(P * 24.0 + 5.0))); rough += marks * 0.13 * (1.0 - smoothstep(0.4, 0.75, rough)) + (sA.b - 0.5) * 0.12 + scr * 0.1 + (big - 0.5) * 0.09; h -= scr * 0.00003 + (1.0 - smoothstep(0.3, 0.7, mid)) * 0.000006 * metal; col *= 0.94 + 0.12 * mid;
  // glass with a tube behind it: what is a little behind shifts as you move. The ring that holds the next glass, its wall, and far down the small bright round of daylight
  if (gK == ${id('lens')}) { float tilt = pow(1.0 - clamp(dot(vO, gN), 0.0, 1.0), 1.6); col = mix(vec3(0.06, 0.022, 0.1), vec3(0.022, 0.085, 0.045), tilt + 0.35 * (big - 0.5)); rough = 0.03 + 0.05 * marks; scr = 0.0;
    if (pat == 9) { vec2 q = gU.xy, m = -vO.xy / max(abs(vO.z), 0.2) / 1.4; float r1 = length(q + m * 0.5), r2 = length(q + m * 1.3), r3 = length(q + m * 6.0), ring = smoothstep(0.78, 0.8, r1), wall = smoothstep(0.6, 0.63, r2); gLens = vec3(1.0, (1.0 - ring) * (1.0 - wall) * (1.0 - smoothstep(0.24, 0.34, r3)), 1.0 - ring); gTube = vec3(0.012) * (1.0 - ring) * wall * (0.6 + 0.4 * smoothstep(0.4, 0.6, abs(fract(r2 * 9.0) - 0.5) * 2.0)) + vec3(0.05) * smoothstep(0.79, 0.81, r1) * (1.0 - smoothstep(0.82, 0.9, r1)) + vec3(0.02) * smoothstep(0.86, 0.92, r1); } }
  if (uHot > 0.0) { float hz = uHot * smoothstep(0.35, 0.8, soot); totalEmissiveRadiance += vec3(1.0, 0.13, 0.02) * hz * hz * 0.5; }
  diffuseColor.rgb = max(col, vec3(0.0)); roughnessFactor = clamp(rough + 0.25 * smoothstep(0.0003, 0.003, px) * metal * 0.4, 0.05, 1.0); metalnessFactor = clamp(metal, 0.0, 1.0); vec3 n0 = normal; normal = gBump(-vViewPosition, normal, h, faceDirection); gAO = clamp(ao, 0.0, 1.0); float gRag;
  { vec3 dn = normal - n0, nx = dFdx(normal), ny = dFdy(normal); gRag = min(0.25 * (dot(nx, nx) + dot(ny, ny)) + 0.6 * dot(dn, dn) * smoothstep(0.00008, 0.0006, px) + 0.09 * edge * smoothstep(0.0002, 0.0011, px), 0.2); gRag = max(gRag, 0.0); float a2 = roughnessFactor * roughnessFactor; roughnessFactor = sqrt(sqrt(min(a2 * a2 + gRag, 1.0))); } // slopes finer than a pixel are roughness, not glitter. (gE is held to 0..1 above: with several samples a pixel an edge is read a hair outside its triangle, an exposed corner came out below nothing, and the root of that made dots thousands of times too bright: the gun burnt white)
  { bool turned = pat == 4; vec3 td = turned ? cross(vec3(0.0, 0.0, 1.0), gN) : an.z > 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0); td = (modelViewMatrix * vec4(td, 0.0)).xyz; td -= normal * dot(normal, td); float tl = length(td), clean = (1.0 - s4) * (1.0 - dust); gTan = tl > 1e-4 ? td / tl : vec3(0.0); gAnis = tl > 1e-4 ? metal * clean * (pat == 3 || turned ? 0.78 : gR.x < 0.37 ? 0.42 : 0.18) : 0.0; // which way it was cut
    gOil = poly > 0.5 ? 0.12 * rub : gR.x > 0.8 || metal < 0.02 && wood < 0.5 ? 0.0 : clean * (wood > 0.5 ? 0.5 : 0.42 + 0.33 * seam + 0.5 * (big - 0.5)); gOil = gLens.x > 0.0 ? 0.0 : clamp(gOil * (1.0 - 0.5 * scr), 0.0, 1.0); gFilmA = 0.014 + 0.03 * marks + 0.02 * (1.0 - kF); gFilmA = sqrt(gFilmA * gFilmA + gRag); } }
#include <normal_fragment_maps>`; // (the rain of src/patina.js lies over it)
  // light on machined and oiled metal: a highlight drawn out across the cutter's lines (gAnis, along gTan), and the thin sharp shine of the oil over it (gOil)
  const GD = /* glsl */`#include <lights_physical_pars_fragment>
float gFilm(float c) { return 0.04 + 0.96 * pow(1.0 - c, 5.0); }
// (a muzzle flash is a ball of gas a hand or two across, not a point: right beside it the light stops growing, or the slide goes white. The sun is far below the 8; indoors the eye is open wider, and there is no sun)
void gDirect(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 N, const in vec3 V, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial m, inout ReflectedLight r) {
  vec3 L = directLight.direction; float nl = saturate(dot(N, L)); if (nl <= 0.0) return; float hot = max(directLight.color.r, max(directLight.color.g, directLight.color.b)), lim = uRoom.x > 0.0 ? 1.8 : 8.0, over = max(hot - lim, 0.0); vec3 ir = nl * directLight.color * (over > 0.0 ? (lim + over / (1.0 + over / lim)) / hot : 1.0), H = normalize(L + V), sp; float vh = saturate(dot(V, H)), nh = saturate(dot(N, H)), nv = saturate(dot(N, V)) + 1e-4, a = max(m.roughness * m.roughness, 0.0025); r.directDiffuse += ir * BRDF_Lambert(m.diffuseColor);
  if (gAnis > 0.01) { vec3 b = cross(N, gTan); float at = max(a * (1.0 - gAnis), 0.002), ab = min(a * (1.0 + gAnis), 1.0), x = dot(gTan, H) / at, y = dot(b, H) / ab, d = x * x + y * y + nh * nh; sp = F_Schlick(m.specularColor, m.specularF90, vh) * min(RECIPROCAL_PI / max(at * ab * d * d, 1e-6), 400.0) * 0.5 / (nl * length(vec3(at * dot(gTan, V), ab * dot(b, V), nv)) + nv * length(vec3(at * dot(gTan, L), ab * dot(b, L), nl)) + 1e-4); }
  else sp = BRDF_GGX(L, V, N, m);
  if (gOil > 0.01) { float f = gOil * gFilm(vh); sp = sp * (1.0 - f) + f * min(D_GGX(gFilmA, nh), 400.0) * V_GGX_SmithCorrelated(gFilmA, nl, nv); }
  r.directSpecular += ir * sp; }
#undef RE_Direct
#define RE_Direct gDirect`;
  // what the corners keep back, they give in the colour of the parts round them
  const AF = /* glsl */`#include <aomap_fragment>
{ float nv = saturate(dot(geometryNormal, geometryViewDir)), so = clamp(pow(nv + gAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + gAO, 0.0, 1.0), oc = min(so, mix(gRO, 1.0, 0.06)); vec3 al = material.diffuseColor, near = (irradiance + iblIrradiance) * RECIPROCAL_PI * uSelf;
#if NUM_DIR_LIGHTS > 0
  near += directionalLights[0].color * uSelf * 0.07;
#endif
  reflectedLight.indirectDiffuse *= max(vec3(gAO), ((gAO * (2.0404 * al - 0.3324) + (-4.7951 * al + 0.6417)) * gAO + (2.7552 * al + 0.6903)) * gAO); reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * oc + material.specularColor * near * (1.0 - oc) + gShine * oc; }`;
  // what it reflects: the room it is in, or the sky (three's own), and in its glancing sides what is on the screen behind it; whoever holds it stands in the way
  const RF = () => /* glsl */`{ vec3 at = cross(gTan, geometryViewDir), bn = cross(at, gTan); float k = gAnis * saturate(5.0 * material.roughness) * 0.6; gBent = k > 0.005 ? normalize(mix(geometryNormal, normalize(bn + geometryNormal * 1e-3), k)) : geometryNormal; }
${THREE.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\(\s*geometryViewDir,\s*geometryNormal,\s*material\.roughness\s*\)/, 'getIBLRadiance( geometryViewDir, gBent, material.roughness )')}
#ifdef RE_IndirectSpecular
{ vec3 r0 = reflect(-geometryViewDir, geometryNormal), rv = reflect(-geometryViewDir, gBent); rv = normalize(mix(rv, gBent, material.roughness * material.roughness)); vec3 rw = inverseTransformDirection(rv, viewMatrix), nw = inverseTransformDirection(geometryNormal, viewMatrix); float film = gOil * gFilm(saturate(dot(geometryNormal, geometryViewDir))); vec3 sharp = vec3(0.0);
#ifndef USE_ENVMAP
#if NUM_HEMI_LIGHTS > 0
  radiance += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, smoothstep(-0.12 - material.roughness * 0.5, 0.12 + material.roughness * 0.5, rw.y)) * 1.4; sharp = radiance;
#endif
#elif defined(GUN_FINE)
  if (film > 0.004 && uRoom.x <= 0.0) sharp = getIBLRadiance(geometryViewDir, geometryNormal, 0.16);
#else
  sharp = radiance;
#endif
  if (uRoom.x > 0.0) { vec3 wp = cameraPosition + transpose(mat3(viewMatrix)) * -vViewPosition; radiance = gRoomSee(wp, rw, material.roughness); if (film > 0.004) sharp = gRoomSee(wp, inverseTransformDirection(r0, viewMatrix), 0.14); iblIrradiance = PI * mix(mix(uRoomC[0], uRoomC[1], smoothstep(0.1, -0.9, nw.y)), uRoomC[2], smoothstep(-0.3, 0.9, nw.y)); vec3 way, lit = gRoomLit(wp, nw, way);
#ifdef GUN_FINE
    { vec3 ld = normalize((viewMatrix * vec4(way, 0.0) * modelViewMatrix).xyz), l0 = gP + gN * 0.0034; float s = 1.0, d = 0.006; for (int i = 0; i < 5; i++) { s *= 1.0 - 0.8 * smoothstep(0.2, 0.9, gCell(l0 + ld * d, 0.6 + float(i) * 0.4)); d *= 1.75; } lit *= mix(0.25, 1.0, s); } // its own parts stand in the lamps' light
#endif
    iblIrradiance += lit; }
  if (uLastK.x > 0.0 && rv.z < -0.02) { vec2 s = rv.xy * uLastK.yz / -rv.z, e = smoothstep(vec2(1.0), vec2(0.72), abs(s)); float k = e.x * e.y * smoothstep(0.02, 0.3, -rv.z) * uLastK.w; vec2 q = s * 0.5 + 0.5, b = vec2(0.6, 1.0) * (0.004 + 0.05 * material.roughness), b2 = vec2(-b.y, b.x); vec3 seen = (min(texture2D(uLast, q).rgb, 30.0) * 2.0 + min(texture2D(uLast, q + b).rgb, 30.0) + min(texture2D(uLast, q - b).rgb, 30.0) + min(texture2D(uLast, q + b2).rgb, 30.0) + min(texture2D(uLast, q - b2).rgb, 30.0)) / 6.0 * uLastK.x; radiance = mix(radiance, seen, k); sharp = mix(sharp, seen, k); }
  if (uHold.w > 0.0) { vec3 d = normalize((vec4(rv, 0.0) * modelViewMatrix).xyz); vec2 c = uHold.xy - gP.xz; float dd = max(dot(d.xz, d.xz), 1e-3), t = dot(c, d.xz) / dd, y = gP.y + d.y * t, k = uHold.w * step(0.0, t) * (1.0 - smoothstep(uHold.z * 0.55, uHold.z * 1.2 + material.roughness * 0.3, length(c - d.xz * t))) * smoothstep(0.6, 0.3, y); vec3 dim = (irradiance + iblIrradiance) * 0.035; radiance = mix(radiance, dim, k); sharp = mix(sharp, dim, k); float away = 1.0 - 0.4 * uHold.w * saturate(dot(normalize(vec3(c.x, 0.0, c.y)), gN)); irradiance *= away; iblIrradiance *= away; }
  gShine = sharp * film; radiance *= 1.0 - film;
#ifdef GUN_FINE
  if (gLens.x > 0.0) { // the glasses behind the first throw it back too, each in its own colour: one flat, one hollow; and straight down the tube there is light
    vec3 ax = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0)); if (dot(ax, geometryViewDir) < 0.0) ax = -ax; vec3 n1 = normalize(mix(geometryNormal, ax, 0.85)), n2 = normalize(2.6 * dot(geometryNormal, ax) * ax - geometryNormal), n3 = normalize(cross(geometryViewDir, vec3(0.31, 0.9, 0.2))), a1, a2, a3;
    if (uRoom.x > 0.0) { vec3 wp = cameraPosition + transpose(mat3(viewMatrix)) * -vViewPosition; a1 = gRoomSee(wp, inverseTransformDirection(reflect(-geometryViewDir, n1), viewMatrix), 0.1); a2 = gRoomSee(wp, inverseTransformDirection(reflect(-geometryViewDir, n2), viewMatrix), 0.14); a3 = gRoomSee(wp, inverseTransformDirection(-geometryViewDir, viewMatrix), 0.3); }
#ifdef USE_ENVMAP
    else { a1 = getIBLRadiance(geometryViewDir, n1, 0.1); a2 = getIBLRadiance(geometryViewDir, n2, 0.14); a3 = getIBLRadiance(geometryViewDir, n3, 0.25); }
#else
    else { a1 = a2 = a3 = radiance; }
#endif
    gShine += (a1 * vec3(0.055, 0.03, 0.012) + a2 * vec3(0.012, 0.05, 0.03)) * gLens.z + a3 * vec3(0.5, 0.52, 0.42) * gLens.y + gTube * (irradiance + iblIrradiance); }
#endif
  }
#endif`;
  // the sun (the first lamp far off) is followed through the cells: soft where the gun shades itself
  // (three's own loop over the suns counts them; the shadows' code for one or two maps, src/cascades.js, names the first outright and has no count to ask for: asked there, the shader doesn't compile and the gun isn't drawn)
  const SELF = `
		{ vec3 ld = normalize((vec4(directLight.direction, 0.0) * modelViewMatrix).xyz), l0 = gP + gN * 0.0034; float s = 1.0, d = 0.004; if (dot(gN, ld) > 0.0) for (int i = 0; i < 7; i++) { s *= 1.0 - smoothstep(0.25, 0.85, gCell(l0 + ld * d, float(i) * 0.24)); d *= 1.5; } directLight.color *= s; }
`, LF = THREE.ShaderChunk.lights_fragment_begin.replace(/directionalLights\[\s*(\w+)\s*\];\s*getDirectionalLightInfo\(\s*directionalLight,\s*directLight\s*\);/g, (m, i) => m + (i === '0' ? SELF : `
#if UNROLLED_LOOP_INDEX == 0${SELF}#endif
`));

  let blocks = 0; const mats = new Map(), USE = [0.42, 0.3, 0.56, 0.36, 0.5, 0.66, 0.24, 0.47];
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; const seen = { uLast: { value: black }, uLastK: { value: new THREE.Vector4() }, uRoom: { value: new THREE.Vector4() }, uHold: { value: new THREE.Vector4() }, uRoomM: { value: new THREE.Matrix4() }, uRoomC: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }, uRoomL: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } };
  const none = block({ data: new Uint8Array(1), n: [1, 1, 1], lo: [-9, -9, -9], cell: 1 });
  function block(v) { const t = new THREE.Data3DTexture(v.data, ...v.n); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = v.n[0] > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = v.n[0] > 1; t.unpackAlignment = 1; t.needsUpdate = true; return { tex: t, at: new THREE.Vector4(...v.lo, 1 / v.cell), n: new THREE.Vector3(...v.n), id: v.n[0] > 1 ? ++blocks : 0 }; }
  const self = fin => { const q = T[fin ? FIN[fin][0] : 'nitride'][0], f = fin ? FIN[fin][1] : 'polymer', w = (T[f] || T.polymer)[0]; return new THREE.Color(q[0] * 0.65 + w[0] * 0.35 + 0.03, q[1] * 0.65 + w[1] * 0.35 + 0.03, q[2] * 0.65 + w[2] * 0.35 + 0.03); }; // the colour its parts throw on each other
  function material(fin = 0, copy = 0, vox = none) {
    const k = vox.id * 1024 + fin * 8 + (copy & 7); let m = mats.get(k); if (m) return m;
    m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 }); m.name = 'gun'; if (fine) m.defines.GUN_FINE = 1; m.userData.patina = { style: 'none' }; m.envMapIntensity = 1.25;
    const u = m.userData.u = { uTab: { value: table(fin) }, uSheet: { value: sheet }, uUse: { value: new THREE.Vector4(USE[copy & 7], copy * 0.73, copy * 1.31, copy * 0.41) }, uHot: { value: 0 }, uFoul: { value: 0 }, uSelf: { value: self(fin) }, uVox: { value: vox.tex }, uVoxAt: { value: vox.at }, uVoxN: { value: vox.n }, ...seen };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', PV).replace('#include <begin_vertex>', MV); s.fragmentShader = s.fragmentShader.replace('#include <common>', PF).replace('#include <normal_fragment_maps>', MF).replace('#include <lights_fragment_begin>', LF).replace('#include <lights_fragment_maps>', RF()).replace('#include <lights_physical_pars_fragment>', GD).replace('#include <aomap_fragment>', AF); };
    m.customProgramCacheKey = () => 'gun-finish-15' + (fine ? 'f' : ''); mats.set(k, m); return m;
  }
  // once a frame: what is on the screen (POST.R.last, the frame before) and the camera it was seen with; null: nothing
  function see(last, cam, k = 0.85) { const K = seen.uLastK.value; if (!last || !cam) { K.x = 0; return; } seen.uLast.value = last.tex; const e = cam.projectionMatrix.elements; K.set(last.k, e[0], e[5], k); }
  // the room the guns are in, or null: { matrix (room to world, its origin in the middle), size [w, h, d], wall, floor, ceil (what they send out, linear), lamps [[x, z, half width, half length]...] on the ceiling, glow }
  function room(q) { const R = seen.uRoom.value; if (!q) { R.x = 0; return; } R.set(q.size[0] / 2, q.size[1] / 2, q.size[2] / 2, q.glow ?? 6); seen.uRoomM.value.copy(q.matrix).invert(); seen.uRoomC.value[0].setRGB(...q.wall); seen.uRoomC.value[1].setRGB(...q.floor); seen.uRoomC.value[2].setRGB(...q.ceil); seen.uRoomL.value.forEach((v, i) => { const l = q.lamps[i]; if (l) v.set(...l); else v.set(0, 0, 0, 0); }); }
  // somebody holds them: a body behind and a little to the left, in the gun's own metres; k 0: they lie on a bench
  function hold(k = 1, x = 0.1, z = -0.44, r = 0.21) { seen.uHold.value.set(x, z, r, k); }
  // stock materials of the same colours, for whoever puts the guns into a light of its own (src/world/roommodel.js)
  const plains = new Map(); let grain = null;
  function plain(name, fin = 0) {
    const F = fin ? FIN[fin] : null, n = F && METAL.includes(name) ? F[0] : F && FURN.includes(name) ? F[1] : name; let m = plains.get(n); if (m) return m; const q = T[n] || T.steel; m = new THREE.MeshStandardMaterial({ roughness: q[2], metalness: q[1] }); m.color.setRGB(...q[0]); m.name = n;
    if (n === 'walnut') { if (!grain) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, 4, 4); grain = new THREE.CanvasTexture(c); } m.map = grain; } plains.set(n, m); return m;
  }
  function drop(vox) { if (!vox.id) return; for (const [k, m] of mats) if ((k / 1024 | 0) === vox.id) { m.dispose(); mats.delete(k); } vox.tex.dispose(); } // a gun nobody has any more
  return { id, material, see, room, hold, block, drop, plain, CELL, NAMES, table: T, sheet, glsl: { PV, MV, PF, MF, AF, RF, GD } };
}
export { FIN, NAMES };
