// What every crew-garage world has: the two tunnels (the way in comes up a ramp into the light, the way out goes down
// one into the dark), each under a concrete portal building; the ground (one mesh with holes where the tunnels go
// under it); hills on the horizon; fences. All in the world's own frame (the group sits at the world's origin).
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { NOISE } from './land.js';
import { canvasTex, concreteTex, rng, wallPoly, textSign, speckle, FONT_D } from './kit.js';

const T = DEFS.TUN, SHELL = 42, SHELL_H = 7.6, CEIL = 6.6;
let M = null;
function mats() {
  if (M) return M;
  const { THREE } = ctx;
  const stripe = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#5b5a57'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0b23a'; for (let y = 0; y < h; y += 64) { g.save(); g.translate(0, y); g.fillRect(0, 0, w, 10); g.restore(); } }, [1, 1]);
  const S = ctx.SURF && ctx.SURF.T; // (the game's own concrete and asphalt, metres over 3.5 and 3)
  M = {
    wall: new THREE.MeshStandardMaterial(S ? { map: S.tiltup.c, normalMap: S.tiltup.n, color: 0xc9c4ba, roughness: 0.95 } : { color: 0x8f8b84, roughness: 0.95 }),
    floor: new THREE.MeshStandardMaterial(S ? { map: S.asphalt_old.c, normalMap: S.asphalt_old.n, color: 0x9a9690, roughness: 0.95 } : { color: 0x3a3b3d, roughness: 0.95 }),
    shell: new THREE.MeshStandardMaterial({ map: concreteTex([4, 1], '#b7b1a6'), roughness: 0.9 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }),
    pool: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); for (let i = 0; i <= 10; i++) { const t = i / 10, k = (1 - t * t) ** 2; q.addColorStop(t, `rgb(${Math.round(255 * k)},${Math.round(204 * k)},${Math.round(140 * k)})`); } g.fillStyle = q; g.fillRect(0, 0, w, h); }), color: 0x585858, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    dark: new THREE.MeshBasicMaterial({ color: 0x050507 }),
    stripe: new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }),
  };
  return M;
}
// u: along the tunnel away from the portal (into the ground); w: across. Returns [lx, lz] in the world frame.
function frame(p, sign) { const dx = Math.sin(p[2]) * sign, dz = Math.cos(p[2]) * sign; return (u, w) => [p[0] + dx * u + dz * w, p[1] + dz * u - dx * w]; }

// one tunnel: p = [x, z, rot] of the portal, sign = -1 for 'in' (the tunnel lies behind the way out), +1 for 'out'
function tunnel(group, A, p, sign, len, label, color) {
  const { THREE } = ctx, m = mats(), at = frame(p, sign), floorY = u => u <= 0 ? 0 : -T.depth * Math.min(1, u / T.ramp);
  const pos = [], nor = [], uv = [], fpos = [], fuv = [], lamps = [];
  const quad = (arr, a, b, c, d, n, uvs) => { for (const q of [a, b, c, a, c, d]) arr.push(...q); if (n) for (let i = 0; i < 6; i++) nor.push(...n); if (uvs) uv.push(...uvs); };
  const STEP = 5;
  for (let u = -0.5; u < len; u += STEP) {
    const u1 = Math.min(len, u + STEP), y0 = floorY(u), y1 = floorY(u1), [ax, az] = at(u, -T.hw), [bx, bz] = at(u, T.hw), [cx, cz] = at(u1, T.hw), [dx, dz] = at(u1, -T.hw);
    // floor (its own mesh), walls and ceiling (inward faces)
    fpos.push(ax, y0, az, dx, y1, dz, cx, y1, cz, ax, y0, az, cx, y1, cz, bx, y0, bz); { const a0 = u / 3, a1 = u1 / 3, b = T.hw * 2 / 3; fuv.push(a0, 0, a1, 0, a1, b, a0, 0, a1, b, a0, b); }
    const L = [ax, y0, az], Lt = [ax, y0 + CEIL, az], L1 = [dx, y1, dz], L1t = [dx, y1 + CEIL, dz], R = [bx, y0, bz], Rt = [bx, y0 + CEIL, bz], R1 = [cx, y1, cz], R1t = [cx, y1 + CEIL, cz];
    const p0 = u / 3.5, p1 = u1 / 3.5, ph = CEIL / 3.5, uvw = [p0, 0, p1, 0, p1, ph, p0, 0, p1, ph, p0, ph];
    quad(pos, L, L1, L1t, Lt, null, uvw); quad(pos, R1, R, Rt, R1t, null, uvw); quad(pos, Lt, L1t, R1t, Rt, null, uvw);
    if (Math.round(u / STEP) % 2 === 0) lamps.push((u + u1) / 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const walls = new THREE.Mesh(g, m.wall); walls.material.side = THREE.DoubleSide; walls.receiveShadow = true; group.add(walls);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fg.computeVertexNormals();
  const fl = new THREE.Mesh(fg, m.floor); fl.material.side = THREE.DoubleSide; fl.receiveShadow = true; group.add(fl);
  // lights down the middle of the ceiling, and a glow strip low on each wall
  const lg = new THREE.BoxGeometry(0.5, 0.12, 3.2), lm = new THREE.InstancedMesh(lg, m.lamp, lamps.length * 3), Mx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let k = 0; for (const u of lamps) { const y = floorY(u); q.setFromAxisAngle(up, p[2]);
    for (const [w, h, sc] of [[0, CEIL - 0.1, 1], [-T.hw + 0.05, 0.9, 0.5], [T.hw - 0.05, 0.9, 0.5]]) { const [x, z] = at(u, w); s.set(sc, 1, 1); lm.setMatrixAt(k++, Mx.compose(v.set(x, y + h, z), q, s)); } }
  lm.count = k; group.add(lm);
  // what they throw: a pool on the floor under each, and up the walls from the strips
  { const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm = new THREE.InstancedMesh(pg, m.pool, lamps.length * 3), X = new THREE.Vector3(), Yv = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4(), pc = new THREE.Color(); let n = 0;
    const put = (u, w, y, wall, along, wide, k) => { const [ax, az] = at(u - 0.5, w), [bx, bz] = at(u + 0.5, w), dy = floorY(u + 0.5) - floorY(u - 0.5); Z.set(bx - ax, dy, bz - az).normalize(); const [cx, cz] = at(u, w), [ex, ez] = at(u, w + 1); if (wall) Yv.set((ex - cx) * wall, 0, (ez - cz) * wall); else { X.set(ex - cx, 0, ez - cz); Yv.crossVectors(Z, X); if (Yv.y < 0) Yv.negate(); } X.crossVectors(Yv, Z);
      B.makeBasis(X.multiplyScalar(wide), Yv, Z.multiplyScalar(along)).setPosition(cx, y, cz); pm.setMatrixAt(n, B); pm.setColorAt(n++, pc.setScalar(k)); };
    for (const u of lamps) { const y = floorY(u); put(u, 0, y + 0.035, 0, 15, T.hw * 2 - 0.1, 1); put(u, -T.hw + 0.03, y + 1.7, 1, 11, 5.4, 0.9); put(u, T.hw - 0.03, y + 1.7, -1, 11, 5.4, 0.9); } pm.count = n; pm.renderOrder = 1; group.add(pm); }
  // the end wall, dark
  { const [ex, ez] = at(len, 0), e = new THREE.Mesh(new THREE.PlaneGeometry(T.hw * 2, CEIL), m.dark); e.position.set(ex, floorY(len) + CEIL / 2, ez); e.rotation.y = p[2] + (sign < 0 ? 0 : Math.PI); group.add(e); }
  // the building over the whole tunnel: nothing on the surface can drive over the part that's underground (the
  // ground is one height per spot, so the tunnel floor is the ground there)
  const SL = len + 1.2, shell = new THREE.Group(), [sx, sz] = at(SL / 2 - 0.6, 0); shell.position.set(sx, 0, sz); shell.rotation.y = p[2] + (sign > 0 ? 0 : Math.PI);
  const box = (w, h, d, x, y, z, mm) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; shell.add(o); return o; };
  const SW = T.hw * 2 + 3;
  const gap = 0.06; // (behind the lining, not in its plane: the two flickered through each other)
  box(1.5, SHELL_H + 12, SL, -(T.hw + 0.75 + gap), -12, 0, m.shell); box(1.5, SHELL_H + 12, SL, T.hw + 0.75 + gap, -12, 0, m.shell); box(SW + gap * 2, 1, SL, 0, SHELL_H - 1 + gap, 0, m.shell);
  box(SW, SHELL_H + 12, 1.2, 0, -12, SL / 2 - 0.6, m.shell); // the far end
  box(SW, SHELL_H - CEIL, 1.5, 0, CEIL + gap, -SL / 2 + 0.75, m.shell); // the lintel over the mouth
  box(SW + 0.4, 0.6, 1.2, 0, SHELL_H - 0.1, -SL / 2 + 0.5, m.stripe);
  group.add(shell);
  const sign2 = textSign(label, { w: 9, h: 1.5, bg: '#0b0e15', fg: color, px: 512, border: color }); sign2.material.toneMapped = false;
  const [gx, gz] = at(-0.9, 0); sign2.position.set(gx, CEIL + 0.5, gz); sign2.rotation.y = p[2] + (sign > 0 ? Math.PI : 0); group.add(sign2);
  // collision: thick side walls (the portal building's sides, then the tunnel's own walls below ground), the end
  const o = A.o, W = (u0, u1, w0, w1, base, top) => { const a = at(u0, (w0 + w1) / 2), b = at(u1, (w0 + w1) / 2); wallPoly(o[0] + a[0], o[1] + a[1], o[0] + b[0], o[1] + b[1], Math.abs(w1 - w0), base, top); };
  for (const sd of [-1, 1]) W(-0.6, len + 1.2, sd * T.hw, sd * (T.hw + 1.5), -30, SHELL_H + 1);
  W(len, len + 1.2, -T.hw - 1.5, T.hw + 1.5, -30, SHELL_H + 1);
  // the hole the ground needs over the portal building
  const h = [at(-0.2, -T.hw - 0.6), at(-0.2, T.hw + 0.6), at(SHELL - 0.6, T.hw + 0.6), at(SHELL - 0.6, -T.hw - 0.6)];
  return { hole: h };
}
export function buildTunnels(group, A, color = '#f0b23a') {
  const a = tunnel(group, A, A.in, -1, T.inLen, 'CREW GARAGE', color), b = tunnel(group, A, A.out, 1, T.outLen, 'EXIT · POWAY', '#f3ede1');
  return [a.hole, b.hole];
}
// where you arrive: in the tunnel, 14 m from its end, facing out
export function arrival(A) { const at = frame(A.in, -1), [x, z] = at(T.inLen - 14, 0); return [x, z, A.in[2]]; }
// in the exit tunnel deep enough to go: u > 26 m past the mouth
export function inExit(A, lx, lz) { const p = A.out, dx = Math.sin(p[2]), dz = Math.cos(p[2]), u = (lx - p[0]) * dx + (lz - p[1]) * dz, w = (lx - p[0]) * dz - (lz - p[1]) * dx; return u > 26 && u < T.outLen && Math.abs(w) < T.hw + 1; }

// ground: a flat mesh over rect [x0, z0, x1, z1] with holes (polygons of [x, z]); uv in metres / tile
export function flatGround(group, rect, holes, mat, tile = 8) {
  const { THREE } = ctx, sh = new THREE.Shape();
  sh.moveTo(rect[0], -rect[1]); sh.lineTo(rect[2], -rect[1]); sh.lineTo(rect[2], -rect[3]); sh.lineTo(rect[0], -rect[3]); sh.closePath();
  for (const h of holes) { const p = new THREE.Path(); h.forEach(([x, z], i) => i ? p.lineTo(x, -z) : p.moveTo(x, -z)); p.closePath(); sh.holes.push(p); }
  const g = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / tile, -P.getZ(i) / tile);
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m;
}
// ground that follows a height function: a grid over rect at `cell` m; the cells a hole touches are left out and filled by one flat piece
// with the hole's own outline (round the tunnels the ground is level: the grid's corners fell into them, and it hung down inside as a ditch)
export function gridGround(group, rect, cell, hfn, holes, mat, tile = 8) {
  const { THREE } = ctx, nx = Math.ceil((rect[2] - rect[0]) / cell), nz = Math.ceil((rect[3] - rect[1]) / cell), pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = rect[0] + i * cell, z = rect[1] + j * cell; pos.push(x, hfn(x, z), z); uv.push(x / tile, z / tile); }
  const box = holes.map(h => { const X = h.map(p => p[0]), Z = h.map(p => p[1]); return [Math.floor((Math.min(...X) - rect[0]) / cell), Math.floor((Math.min(...Z) - rect[1]) / cell), Math.ceil((Math.max(...X) - rect[0]) / cell), Math.ceil((Math.max(...Z) - rect[1]) / cell)]; });
  for (let a = 0; a < box.length; a++) for (let b = a + 1; b < box.length; b++) { const A = box[a], B = box[b]; if (A && B && A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]) { box[b] = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3])]; box[a] = null; break; } } // (two that touch are one)
  const B = box.filter(Boolean);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (B.some(q => i >= q[0] && i < q[2] && j >= q[1] && j < q[3])) continue; idx.push(a, c, b, b, c, d);
  }
  const make = (p, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m; };
  for (const q of B) { const x0 = rect[0] + q[0] * cell, z0 = rect[1] + q[1] * cell, x1 = rect[0] + q[2] * cell, z1 = rect[1] + q[3] * cell, sh = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => new THREE.Vector2(...p)), hs = holes.filter(h => h[0][0] > x0 && h[0][0] < x1 && h[0][1] > z0 && h[0][1] < z1).map(h => h.map(p => new THREE.Vector2(...p)));
    if (!THREE.ShapeUtils.isClockWise(sh)) sh.reverse(); for (const h of hs) if (THREE.ShapeUtils.isClockWise(h)) h.reverse(); const all = [...sh, ...hs.flat()]; make(all.flatMap(p => [p.x, 0, p.y]), all.flatMap(p => [p.x / tile, p.y / tile]), THREE.ShapeUtils.triangulateShape(sh, hs).flat()); }
  return make(pos, uv, idx);
}
export function groundMat(base, cols, tile = 8, seed = 5) {
  const { THREE } = ctx;
  return new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g, w, h) => speckle(g, w, h, base, cols, 9000, 0.6, 3, seed), [1, 1]), roughness: 1 });
}
// hills all round the horizon (no fog on them, so they read through the haze): a ring that stays centred on the camera just inside
// its far plane (which is shorter on the low graphics presets), like a backdrop. Three ranges, one behind the other: dry grass and dark
// chaparral on the near one, its gullies running down, the far ones paler and bluer. brush, grass: the hills' own colours, lit by the day's sun and sky; the haze before them is the fog's colour
export function horizon(group, cx, cz, r = 1750, { brush = '#4d4d38', grass = '#a08a5c', seed = 9, h0 = 60, h1 = 260, sun = 0.8 } = {}) {
  const { THREE } = ctx, N = 900, pos = [], hs = [], idx = [], R = rng(seed), P = new Float32Array(512).map(() => R()), vn = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return P[((i % 512) + 512) % 512] * (1 - u) + P[(((i + 1) % 512) + 512) % 512] * u; };
  const loop = (a, k, s) => { const t = a / (Math.PI * 2) * k, w = Math.max(0, (t - k + 1)); return vn(s + t) * (1 - w) + vn(s + t - k) * w; }; // k humps round the ring, closing on itself
  const ridge = (a, s) => loop(a, 7, s) * 0.5 + loop(a, 17, s + 60) * 0.27 + loop(a, 43, s + 130) * 0.13 + loop(a, 110, s + 210) * 0.07 + loop(a, 260, s + 330) * 0.03;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), H = [0.72, 0.92, 1.12].map((k, j) => (h0 + (h1 - h0) * Math.max(0, ridge(a, j * 97.3 + seed) * 1.9 - 0.42)) * k), top = Math.max(...H);
    pos.push(x * 0.12, -70, z * 0.12, x, -40, z, x, top, z); hs.push(...H, ...H, ...H); if (i < N) for (const k of [i * 3, i * 3 + 1]) idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } // (and a plain at their feet, in the haze, where the world's own land ends)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hs, 3)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 0.62 : -v * 0.78), 3)); const mat = new THREE.MeshLambertMaterial({ fog: false, side: THREE.DoubleSide }), U = { uLo: { value: new THREE.Color('#a9b8c4') }, uB: { value: new THREE.Color(brush) }, uG: { value: new THREE.Color(grass) }, uS: { value: sun } };
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aH; varying vec3 vH, vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH; vP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vH, vP; uniform vec3 uLo, uB, uG; uniform float uS; float gHz = 0.0;\n' + NOISE + `
vec3 hill(vec2 d, float y, float h, float k, float s) { // d: which way (unit); y: how high; h: this range's own top there
  float t = clamp(y / max(h, 1.0), 0.0, 1.0); vec2 q = d * 1900.0; float wob = vn3(vec3(q / 90.0, y / 45.0 + s)) - 0.5; // in metres
  vec2 a = q / 62.0 + s + wob * 1.3; float sp = 0.65 * vn(a) + 0.35 * vn(a * 2.6 + 9.0), s2 = 0.65 * vn(a + 0.3) + 0.35 * vn(a * 2.6 + 9.0 + 0.5), lit = clamp(0.5 + (s2 - sp) * 1.5, 0.0, 1.0); // spurs and gullies: which flank looks at the sun
  float sc = 0.42 * vn3(vec3(q / 92.0, y / 150.0) + s) + 0.3 * vn3(vec3(q / 34.0, y / 60.0) + s + 5.0) + 0.16 * vn3(vec3(q / 12.0, y / 12.0) + s + 11.0) + 0.24 * (1.0 - lit); // brush keeps to the shaded flanks and runs down the gullies
  float dn = smoothstep(0.34, 0.8, sc + 0.08 * (0.5 - t)), sh = 0.6 * vn3(vec3(q / 7.5, y / 5.5) + s) + 0.4 * vn3(vec3(q / 3.4, y / 2.8) + s + 3.0), tuft = vn3(vec3(q / 4.0, y / 3.0)); vec3 sage = mix(uG, uB, 0.55) * vec3(1.0, 1.0, 0.94);
  vec3 c = mix(uG, sage, smoothstep(0.05, 0.5, dn + (sh - 0.5) * 0.35)); c = mix(c, uB, smoothstep(0.42, 0.92, dn + (sh - 0.5) * 0.55)); c = mix(c, vec3(0.42, 0.36, 0.27), smoothstep(0.74, 0.86, vn3(vec3(q / 14.0, y / 8.0) + s + 23.0)) * 0.35); // grass, sage, chaparral, a bald rock here and there
  return c * (0.8 + 0.4 * tuft) * mix(0.72, 1.1, lit * uS + (1.0 - uS) * 0.5); }`)
      .replace('#include <map_fragment>', `{ vec2 d = normalize(vP.xz); float y = vP.y, w = max(fwidth(y), 0.01); float hz = 0.76; vec3 c = hill(d, y, vH.z, 0.6, 71.0);
        float k1 = smoothstep(-w, w, vH.y - y), k0 = smoothstep(-w, w, vH.x - y); c = mix(c, hill(d, y, vH.y, 0.8, 33.0), k1); c = mix(c, hill(d, y, vH.x, 1.0, 5.0), k0); hz = mix(mix(hz, 0.56, k1), 0.36, k0); gHz = max(hz, 0.46 * exp(-max(y, 0.0) / 60.0)); { float lo = smoothstep(6.0, -14.0, y), far = clamp((70.0 + y) / 30.0, 0.0, 1.0); c = mix(c, mix(uG, uB, 0.3 + 0.35 * vn(vec2(atan(d.x, d.y) * 9.0, y * 0.35 + 3.0))) * 0.86, lo); gHz = mix(gHz, 0.24 + 0.22 * far * far, lo); } diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uLo, gHz);\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'racehills7'; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -1;
  m.onBeforeRender = (rd, sc, cam) => { if (sc.fog) U.uLo.value.copy(sc.fog.color); const k = Math.min(r, cam.far * 0.9); m.matrixWorld.makeScale(k, k / r, k).setPosition(cam.position.x, 0, cam.position.z); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); m.normalMatrix.getNormalMatrix(m.modelViewMatrix); };
  group.add(m); return m;
}
// a post-and-rail fence along a closed or open polyline (local), with collision
export function fence(group, A, pts, closed = true, { post = 0x6b5034, rail = 0x8a6b45, h = 1.3, every = 4 } = {}) {
  const { THREE } = ctx, items = [], rails = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    for (let s = 0; s < L; s += every) items.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]);
    rails.push({ x: (ax + bx) / 2, z: (az + bz) / 2, ry, L });
    wallPoly(A.o[0] + ax, A.o[1] + az, A.o[0] + bx, A.o[1] + bz, 0.5, -20, h + 1);
  }
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, h, 0.16).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: post, roughness: 0.9 }), items.length), Mx = new THREE.Matrix4();
  items.forEach(([x, z], i) => pm.setMatrixAt(i, Mx.makeTranslation(x, 0, z))); pm.castShadow = true; group.add(pm);
  const rg = new THREE.BoxGeometry(0.06, 0.12, 1), rm = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: rail, roughness: 0.85 }), rails.length * 2), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  rails.forEach((r, i) => { q.setFromAxisAngle(up, r.ry); for (let k = 0; k < 2; k++) rm.setMatrixAt(i * 2 + k, Mx.compose(v.set(r.x, h * (k ? 0.92 : 0.5), r.z), q, s.set(1, 1, r.L))); });
  rm.castShadow = true; group.add(rm);
}
export { FONT_D };
