// The cloth at a house's windows and round its tubs: how it hangs, how it is drawn, how it moves. All of a room's cloth is one mesh: each half of a pair is an instance of one grid, and the shader folds it from how
// much cloth there is and how much of the rod it covers: pushed aside it stands in deep narrow folds, drawn it lies in wide shallow ones, and either way it's the same cloth (its length across is kept). It is pinched or
// threaded at the heading, falls less evenly toward the hem, lets the light through where the window is behind it, darker where it lies double, and swings when somebody brushes past, a door opens, or it is drawn.
//   inside.js: K.cloth.push({ x, z (its outer end on the rod), dx, dz (along the rod, over the window), nx, nz (into the room), top, low, half (how much of the rod it covers when drawn), min (pushed aside), cloth (how wide it lies flat),
//                             c (its skin), seed, head (how deep its folds are at the heading), even (0..1), full (it reaches the floor), tie, thin (what light it lets through), k (drawn 0..1), win: { x, z, a, y0, y1 } or null, kind })
//   const C = hangCloth(THREE, room, list)      C.step(dt, t, movers [{ x, z, vx, vz }], gusts [{ x, z, k }])      C.near(x, z) -> a pair within reach or null      C.draw(pair, 0..1, at once)      C.hours(drawn, at once)
const NU = 88, NV = 11, hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
let grid = null; const gridOf = THREE => { if (grid) return grid; const P = new Float32Array((NU + 1) * (NV + 1) * 3), I = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = j * (NU + 1) + i, v = j / NV; P[k * 3] = i / NU; P[k * 3 + 1] = v < 1 ? v * (0.55 + 0.45 * v) : 1; if (i < NU && j < NV) I.push(k, k + 1, k + NU + 2, k, k + NU + 2, k + NU + 1); } return grid = { pos: new THREE.BufferAttribute(P, 3), idx: new THREE.BufferAttribute(new Uint16Array(I), 1) }; }; // (closer together near the heading, where it is gathered)

const HEAD = `
attribute vec4 iA, iB, iC, iD, iE, iF, iG; // its end on the rod (x, z), the rod's height, the hem's; along the rod, into the room; its colour, how many folds; how much of the rod it covers, how far it's tied back, where somebody touches it and how deep; swing into the room, along the rod, ripple, stretched toward its leading edge; the window behind it (from, to, along the rod; its foot and head); how wide it lies flat, its own number, folds at the heading, thin (+10: to the floor)
varying vec4 vWin, vFold; flat varying vec4 vWay; flat varying vec2 vAl;
float cn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 h = fract(sin(vec2(i, i + 1.0) * 12.9898 + 4.1) * 4375.85); return mix(h.x, h.y, f); }
vec4 clothAt(float u, float v) { // along the rod, up, into the room (from the rod), how far forward this fold is (-1..1)
  float H = iA.z - iA.w, tv = (v - 0.6) / (v < 0.6 ? 0.34 : 0.17), nar = 1.0 - iD.y * exp(-tv * tv), s = iD.x * nar, n = iC.w, sd = iG.y, st = iE.w, uu = clamp(u, 0.0, 1.0);
  float lam = s / n * max((1.0 + st) * pow(max(uu, 0.02), st), 0.12), r = max(iG.x / n / lam, 1.03), A = min(lam * 0.25 * sqrt(r * r - 1.0), 0.062); // the cloth in one fold is as long as it was: the narrower the deeper
  float irr = smoothstep(0.0, 0.75, v) * (iG.z > 0.8 ? 0.45 : 1.0), k = 0.74 + 0.5 * cn(u * n * 0.83 + sd * 7.0), ph = 6.28318 * (n * u + 0.5 * irr * (cn(u * n * 0.6 + sd) - 0.5) + 0.16 * v * sin(sd + u * 4.0)) + sd, w = sin(ph), sub = sin(ph * 0.5 + sd * 3.0);
  float f = mix(w, w * 0.76 + sub * 0.42, irr * 0.85), z = A * f * mix(iG.z, k * 1.12, smoothstep(0.0, 0.16, v)), x = s * pow(uu, 1.0 + st) - min(lam * 0.24, 0.02) * smoothstep(1.4, 3.2, r) * sin(2.0 * ph) * smoothstep(0.02, 0.2, v);
  if (iG.w > 9.0) z += 0.02 * smoothstep(0.955, 1.0, v) * (0.6 + sub); // it breaks on the floor
  float d = pow(v, 1.35); z += iE.x * d + iE.z * v * (0.62 * sin(4.2 * v - uTime * 3.1 + u * 2.6 + sd) + 0.38 * sin(8.3 * v - uTime * 5.3 + u * 6.1 + sd * 2.0)); x += iE.y * d * (0.25 + 0.75 * u); float c = (x - iD.z) / 0.19; z -= iD.w * exp(-c * c) * smoothstep(0.02, 0.3, v);
  z = z < -0.022 ? -0.022 - 0.022 * (1.0 - exp((z + 0.022) / 0.022)) : z; // (the sill, the blind and the wall are behind it)
  return vec4(x, iA.z + 0.022 - v * (H + 0.022) - 0.011 * pow(1.0 - v, 9.0) * (0.5 + 0.5 * cos(ph)) + min(0.5 * (iE.x * iE.x + iE.y * iE.y) * d / H, 0.05), z, f); }
vec3 roomOf(vec4 p) { return vec3(iA.x + iB.x * p.x + iB.z * p.z, p.y, iA.y + iB.y * p.x + iB.w * p.z); }
void main() {
  float u = position.x, v = position.y, e = 0.0022, H = iA.z - iA.w; vec4 p = clothAt(u, v), pu = clothAt(u + (u > 0.5 ? -e : e), v), pv = clothAt(u, v + (v > 0.5 ? -0.02 : 0.02)); vR = roomOf(p); vec3 tu = (roomOf(pu) - vR) * (u > 0.5 ? -1.0 : 1.0), tv = (roomOf(pv) - vR) * (v > 0.5 ? -1.0 : 1.0);
  vT = normalize(tu + vec3(1e-7)); vN = normalize(cross(tu, tv)); vS = 1.0; vCl = vec3(1.0, 0.0, 1.0); vPr = vec4(0.0); vF = vec4(u * iG.x + 0.1, v * H + 0.1, iG.x + 0.2, H + 0.2); vTint = iC.rgb;
  int m = CLOTH; vM = uMt[m]; vMean = uMc[m]; vMean.w = fract(iG.y * 0.37) * 2.0 - 1.0; vW = uAge[m]; vK = vec4(float(CLOTH), 0.0, 0.0, 20.0); vCell = vec4(-9.0, 0.0, 0.0, 0.0);
  vEye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz); vWin = vec4(p.x - iF.x, iF.y - p.x, vR.y - iF.z, iF.w - vR.y); vFold = vec4(p.w, v * H, u * iG.x, p.z); vAl = iB.xy; vWay = vec4(iB.zw, H, iG.w > 9.0 ? iG.w - 10.0 : iG.w);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vR, 1.0);
}`;
const TAIL = `
#undef vN
#undef vS
#undef vCl
varying vec4 vWin, vFold; flat varying vec4 vWay; flat varying vec2 vAl;
void main() {
  vec3 eye = normalize(vEye - vR), way = vec3(vWay.x, 0.0, vWay.y); cN = normalize(vN); bool turned = dot(cN, eye) < 0.0; if (turned) cN = -cN; cS = turned ? -1.0 : 1.0; bool in_ = dot(eye, way) > 0.0;
  float deep = in_ ? vFold.x : -vFold.x; cCl = vec3(mix(0.5, 1.0, smoothstep(-1.0, 0.45, deep)), 0.0, 1.0); roomMain();
  // what comes through: once through the cloth face on, a longer way at a fold's side, twice at its hems and its heading. From the room it's the day behind it, where the window is; from the street what the lamps throw on its other side
  float nv = max(abs(dot(cN, eye)), 0.14), dbl = 1.0 + smoothstep(vWay.z - 0.085, vWay.z - 0.08, vFold.y) + 1.4 * (1.0 - smoothstep(0.07, 0.075, vFold.y)) + smoothstep(vF.z - 0.24, vF.z - 0.236, vFold.z), T = pow(vWay.w, 0.55 + 0.45 * dbl / nv) , w = 0.05;
  vec3 back; if (in_) { float open_ = smoothstep(-w, w, vWin.x) * smoothstep(-w, w, vWin.y) * smoothstep(-w, w, vWin.z) * smoothstep(-w, w, vWin.w), dn = -dot(uSunD, way), sun = 0.0; back = uSkyC * 0.55 * open_;
    if (dn > 0.04 && uSunD.y > 0.01) { float t = (vFold.w + 0.22) / dn, a = t * dot(uSunD.xz, vAl), b = t * uSunD.y, q = 0.006; sun = smoothstep(-q, q, vWin.x + a) * smoothstep(-q, q, vWin.y - a) * smoothstep(-q, q, vWin.z + b) * smoothstep(-q, q, vWin.w - b) * (1.0 - smoothstep(2.44, 2.56, vR.y + b + uSunD.y / dn * 0.55)); } back += uSunC * sun * (0.35 + 0.65 * max(dot(-cN, uSunD), 0.0)); } // (under the eaves, through the glass)
  else back = lightOf(cube(clamp(vR + way * 0.22, vec3(0.05), uDim - 0.05), way)) * 2.6;
  gl_FragColor.rgb += back * T * pow(vTint, vec3(in_ ? 1.25 : 0.9));
}`;

let warned = false;
function clothMaterial(THREE, room, id) {
  const m = room.mats.moving(new THREE.Matrix4()), at = m.vertexShader.indexOf('void main() {'), line = m.fragmentShader.indexOf('flat varying vec4 vM'), end = m.fragmentShader.indexOf('\n', line); if (at < 0 || line < 0 || !m.fragmentShader.includes('void main() {')) { if (!warned) console.warn('[homes] the rooms\' shader has changed: no curtains'); warned = true; m.dispose(); return null; }
  m.name = 'cloth'; m.defines = { CLOTH: id }; m.side = THREE.DoubleSide; m.vertexShader = m.vertexShader.slice(0, at) + HEAD; m.fragmentShader = m.fragmentShader.slice(0, end + 1) + 'vec3 cN, cCl; float cS;\n#define vN cN\n#define vS cS\n#define vCl cCl\n' + m.fragmentShader.slice(end + 1).replace(/void main\(\) \{/g, 'void roomMain() {') + TAIL; return m; }

export function hangCloth(THREE, room, list) {
  const n = list ? list.length : 0, U = room.mats.U; if (!n) return null; const mat = clothMaterial(THREE, room, list[0].c.m); if (!mat) return null; const g = new THREE.InstancedBufferGeometry(), G = gridOf(THREE), A = {}, pairs = [];
  g.setAttribute('position', G.pos); g.setIndex(G.idx); for (const k of 'ABCDEFG') g.setAttribute('i' + k, A[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); A.D.setUsage(THREE.DynamicDrawUsage); A.E.setUsage(THREE.DynamicDrawUsage); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(room.W / 2, room.H / 2, room.D / 2), Math.hypot(room.W, room.H, room.D) / 2 + 0.5);
  const drop = g.dispose; g.dispose = function () { g.deleteAttribute('position'); g.setIndex(null); drop.call(g); mat.dispose(); }; // (the grid is every room's)
  list.forEach((q, i) => { const folds = Math.max(3, Math.min(12, Math.round(q.cloth / (q.fold || 0.19)))), w = q.win, s = w ? (w.x - q.x) * q.dx + (w.z - q.z) * q.dz : 0; q.v = q.p = q.pv = q.s = q.a = q.c = q.cd = 0; q.st = 0; q.to = q.k; q.air = w && q.kind !== 'tub' && hash(Math.round(w.x * 53 + w.z * 97) + 11) < 0.22 ? 1 : 0; // (one window in five is open a hand's breadth)
    A.A.setXYZW(i, q.x, q.z, q.top, q.low); A.B.setXYZW(i, q.dx, q.dz, q.nx, q.nz); A.C.setXYZW(i, ...q.c0 || q.col, folds); A.F.setXYZW(i, ...(w ? [s - w.a, s + w.a, w.y0, w.y1] : [-9, 9, -9, 9])); A.G.setXYZW(i, q.cloth, q.seed, q.head, q.thin + (q.full ? 10 : 0));
    let P = pairs.find(p => p.key === q.key); if (!P) { pairs.push(P = { key: q.key, kind: q.kind, x: w ? w.x : q.x + q.dx * q.half / 2, z: w ? w.z : q.z + q.dz * q.half / 2, nx: q.nx, nz: q.nz, halves: [], win: w, gl: w ? U.uGlA.value.findIndex((v, j) => j < U.uGlN.value && Math.abs(v.x - w.x) < 0.02 && Math.abs(v.y - w.z) < 0.02) : -1 }); if (P.gl >= 0) P.gw = U.uGlB.value[P.gl].z; } P.halves.push(q); });
  const put = (q, i) => { const e = q.k * q.k * (3 - 2 * q.k); A.D.setXYZW(i, q.min + (q.half - q.min) * e, (q.tie || 0) * (1 - Math.min(1, e * 4)), q.c, q.cd); A.E.setXYZW(i, q.s, q.p, q.a, q.st); };
  // a drawn curtain keeps the sun off the floor, and its share of the sky out of the house
  const src = U.uSkyC, lit = src.value.clone(), sky = { get value() { return lit.copy(src.value).multiplyScalar(dim); } }; let dim = 1; U.uSkyC = sky; for (const m of [room.mats.solid, room.mats.goods]) if (m) m.uniforms.uSkyC = sky; const area = pairs.reduce((s, p) => s + (p.gl >= 0 ? p.win.a * (p.win.y1 - p.win.y0) : 0), 0) + 0.01, all = Math.max(area, Array.from({ length: U.uGlN.value }, (_, i) => U.uGlB.value[i].z * U.uGlA.value[i].w * 2).reduce((a, b) => a + b, 0));
  const shade = () => { let s = 0; for (const p of pairs) { if (p.gl < 0) continue; let gap = 2 * p.gw; for (const q of p.halves) { const e = q.k * q.k * (3 - 2 * q.k), over = q.min + (q.half - q.min) * e - Math.abs((p.x - q.x) * q.dx + (p.z - q.z) * q.dz) + p.gw; gap -= Math.max(0, over); } gap = Math.max(0.004, gap); U.uGlB.value[p.gl].z = Math.min(p.gw, gap / 2); s += (1 - Math.min(1, gap / 2 / p.gw)) * p.gw * (p.win.y1 - p.win.y0); } dim = 1 - 0.72 * s / all; };
  list.forEach(put); shade(); const mesh = new THREE.Mesh(g, mat); mesh.name = 'curtains'; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0; room.group.add(mesh); mesh.updateMatrixWorld(true);
  const C = { mesh, pairs, list, tris: n * NU * NV * 2, get dim() { return dim; },
    step(dt, t, movers = [], gusts = []) { dt = Math.min(dt, 0.05); let any = false, drew = false;
      for (let i = 0; i < n; i++) { const q = list[i], span = q.min + (q.half - q.min) * q.k, H = q.top - q.low; let touch = 0, at = q.c, drag = 0, air = q.air ? 0.006 + 0.005 * Math.sin(t * 0.37 + q.seed) : 0, push = q.air ? 0.016 * (0.5 + 0.5 * Math.sin(t * 0.61 + q.seed * 2)) * (0.6 + 0.4 * Math.sin(t * 0.23)) : 0;
        for (const m of movers) { const x = m.x - q.x, z = m.z - q.z, a = x * q.dx + z * q.dz, d = x * q.nx + z * q.nz; if (d < -0.4 || d > 1.1 || a < -0.5 || a > span + 0.5) continue; const v = Math.hypot(m.vx || 0, m.vz || 0), near = Math.max(0, 1 - Math.max(0, d - 0.3) / 0.8) * Math.min(1, v / 0.6); if (d < 0.52 && a > -0.1 && a < span + 0.1) { const b = Math.min(1, (0.56 - d) / 0.24); if (b > touch) { touch = b; at = Math.max(0.02, Math.min(span - 0.02, a)); } } drag += ((m.vx || 0) * q.dx + (m.vz || 0) * q.dz) * near; air += 0.012 * near * Math.min(2, v); push += 0.02 * near * Math.min(2, v); }
        for (const w of gusts) { const l = Math.hypot(w.x - q.x, w.z - q.z), f = Math.max(0, 1 - l / 5.5); air += w.k * f * 0.02; push += w.k * f * 0.05 * (0.7 + 0.3 * Math.sin(t * 1.3 + q.seed)); }
        const go = q.to - q.k; if (go) { const was = q.k; q.k = Math.abs(go) < dt * 0.85 ? q.to : q.k + Math.sign(go) * dt * 0.85; const v = (q.k - was) / dt; q.st += ((v > 0 ? 0.75 : -0.34) * Math.min(1, Math.abs(go) * 4) - q.st) * Math.min(1, dt * 9); q.pv -= v * dt * 0.55; air += 0.012; drew = true; } else q.st += -q.st * Math.min(1, dt * 3.5);
        if (!go && !touch && !air && !push && !drag && Math.abs(q.s) + Math.abs(q.v) + Math.abs(q.p) + Math.abs(q.pv) + q.a + q.cd + Math.abs(q.st) < 0.0012) { if (q.awake) { q.awake = false; q.s = q.v = q.p = q.pv = q.a = q.cd = q.st = 0; put(q, i); any = true; } continue; }
        // a cloth on a rod is a pendulum with a lot of air to move: it comes back once or twice and is still. One held at the foot by the floor less
        const w2 = 9.81 / H * 1.5, fr = q.full ? 3.4 : 2.2; q.v += ((push - q.s) * w2 - q.v * fr) * dt; q.s += q.v * dt; q.pv += (drag * 0.5 - q.p * w2 - q.pv * fr) * dt; q.p = Math.max(-0.16, Math.min(0.16, q.p + q.pv * dt)); q.a += (Math.min(0.045, air) - q.a) * Math.min(1, dt * (air > q.a ? 4 : 0.9)); q.cd += (touch * 0.05 - q.cd) * Math.min(1, dt * (touch ? 9 : 5)); if (touch) q.c += (at - q.c) * Math.min(1, dt * 14); q.awake = true; put(q, i); any = true; }
      if (any) A.D.needsUpdate = A.E.needsUpdate = true; if (drew) shade(); return any; },
    near(x, z, r = 1) { let b = null, bd = r; for (const p of pairs) { const dx = x - p.x, dz = z - p.z, d = dx * p.nx + dz * p.nz, a = Math.abs(dx * p.nz - dz * p.nx), l = Math.hypot(Math.max(0, a - (p.win ? p.win.a : 0.5)), d); if (d > -0.3 && l < bd) { bd = l; b = p; } } return b; },
    drawn: p => p.halves[0].to > 0.5, draw(p, k, now) { for (const q of p.halves) { q.to = k; if (now) q.k = k; } if (now) { list.forEach(put); A.D.needsUpdate = true; shade(); } },
    // the household at its hours: each window has its own mind about it
    hours(drawn, now) { let any = false; for (const p of pairs) if (p.kind !== 'tub' && !p.mine) { const k = p.halves[0].luck < drawn * p.halves[0].bias ? 1 : 0; if (k !== p.halves[0].to) { C.draw(p, k, now); any = true; } } return any; } };
  return C;
}
