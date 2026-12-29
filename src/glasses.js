// Glasses made to measure. A face is measured once (where the eyes are, how the nose slopes, how wide the temples, where the ears begin and end), and the
// frame is built for it: the bridge and the pads lie on the nose, the lenses stand clear of brow and cheek, the arms run along the temples, over the ears and
// down behind them.
//   const face = measureFace(THREE, root, headBone, toFrame, test)     -> { m: the face's place in the head bone's space, fit } or null. Its frame: metres from the middle between the eyes, x across, y up, z out of the face
//   buildGlasses(THREE, kind, hex, fit) -> a Group in that frame       kind: shades, aviators, goldav, round, wrap; hex: the lens (round: the frame); fit: null for a plain head
//   SHINE: what the glass and the polished frame mirror. By itself that is the sky (or, in a room, the room's own light). For the one face you are looking at closely:
//   const S = createShine(THREE, renderer, scene, { size })   S.near(camera, faces)   once a frame before the picture is drawn: finds the pair right in front of the camera, if any, and draws the place
//   round it, live, `faces` sides of six a frame. Nobody that close: it costs nothing. S.at(point, hide, faces): the same at a point of your own. S.off(), S.dispose()
// The textures are painted here: horn and polish with its fine scratches, brushed metal, rubber; on the lenses a tint darker at the top, wipe marks, a thumb print, dust.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the face
// All of it in the pose the mesh was bound in, where a head is upright and looks straight ahead, so no idle's nod or glance gets into it.
const Y0 = -0.052, DY = 0.004, NY = 26, Z0 = -0.14, DZ = 0.005, NZ = 33, DX = 0.003, NX = 25;
export const PLAIN = { cx: 0, side: null, front: null, ear: { top: 0.016, front: -0.082, back: -0.106 }, seen: false };
export function measureFace(THREE, root, headB, toFrame, test) {
  const M4 = THREE.Matrix4, V3 = THREE.Vector3, v = new V3(); let F = null, E = null;
  const side = new Float32Array(NY * NZ), front = new Float32Array(NY * NX).fill(-1);
  root.traverse(o => {
    if (!o.isSkinnedMesh || !headB || !test(o.material && o.material.name || '')) return; const i = o.skeleton.bones.indexOf(headB); if (i < 0) return;
    const B = new M4().multiplyMatrices(o.skeleton.boneInverses[i], o.bindMatrix), W = new M4().copy(toFrame).multiply(headB.matrixWorld).multiply(B);
    // the mesh's own up and ahead: the axes nearest to theirs now
    const near = want => { let best = null, d = -1; for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const e = new V3().setComponent(a, s), k = v.copy(e).transformDirection(W).dot(want); if (k > d) { d = k; best = e; } } return best; };
    const up = near(new V3(0, 1, 0)), out = near(new V3(0, 0, 1)), across = new V3().crossVectors(up, out); if (across.lengthSq() < 0.5) return;
    const s = new V3().setFromMatrixColumn(W, 0).length(), flat = p => new V3(p.dot(across), p.dot(up), p.dot(out)).multiplyScalar(s);
    const P = o.geometry.attributes.position, ix = o.geometry.index;
    if (!E) { // between the eyes: their own bones, or four fingers' width over the tip of the nose
      const eye = n => { const b = root.getObjectByName(n), k = b ? o.skeleton.bones.indexOf(b) : -1; return k < 0 ? null : flat(new V3().applyMatrix4(new M4().copy(o.skeleton.boneInverses[k]).invert()).applyMatrix4(new M4().copy(o.bindMatrix).invert())); }, l = eye('Bip01_LEye'), r = eye('Bip01_REye');
      if (l && r) E = l.add(r).multiplyScalar(0.5);
      else { const h = flat(new V3().applyMatrix4(new M4().copy(B).invert())); let t = null; for (let j = 0; j < P.count; j++) { const q = flat(v.fromBufferAttribute(P, j).clone()); if (Math.abs(q.x - h.x) < 0.02 && q.y > h.y + 0.02 && q.y < h.y + 0.13 && (!t || q.z > t.z)) t = q; } if (!t) return; E = new V3(h.x, t.y + 0.036, t.z - 0.053); }
      F = new M4().copy(B).multiply(new M4().makeBasis(across, up, out)).multiply(new M4().makeScale(1 / s, 1 / s, 1 / s)).multiply(new M4().makeTranslation(E.x, E.y, E.z));
    }
    // two maps of the skin: how wide the head is at each height and depth, how far out the face at each height and breadth
    const a = new V3(), b = new V3(), c = new V3(), q = new V3(), pt = (j, w) => w.copy(flat(v.fromBufferAttribute(P, j))).sub(E), n = ix ? ix.count : P.count;
    for (let t = 0; t < n; t += 3) {
      pt(ix ? ix.getX(t) : t, a); pt(ix ? ix.getX(t + 1) : t + 1, b); pt(ix ? ix.getX(t + 2) : t + 2, c);
      if (Math.max(a.y, b.y, c.y) < Y0 || Math.min(a.y, b.y, c.y) > -Y0 || Math.max(a.z, b.z, c.z) < Z0) continue;
      const k = Math.min(16, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.0025));
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        q.copy(a).multiplyScalar(1 - (i + j) / (k || 1)).addScaledVector(b, i / (k || 1)).addScaledVector(c, j / (k || 1)); const y = Math.round((q.y - Y0) / DY), x = Math.abs(q.x); if (y < 0 || y >= NY) continue;
        const z = Math.round((q.z - Z0) / DZ), w = Math.round(x / DX); if (z >= 0 && z < NZ && x < 0.12) side[y * NZ + z] = Math.max(side[y * NZ + z], x); if (w < NX && q.z > -0.03) front[y * NX + w] = Math.max(front[y * NX + w], q.z);
      }
    }
  });
  if (!F) return null;
  for (let y = 0; y < NY; y++) { // where no skin was met, as its neighbour
    for (let z = 1; z < NZ; z++) if (!side[y * NZ + z]) side[y * NZ + z] = side[y * NZ + z - 1]; for (let z = NZ - 2; z >= 0; z--) if (!side[y * NZ + z]) side[y * NZ + z] = side[y * NZ + z + 1];
    for (let x = 1; x < NX; x++) if (front[y * NX + x] < -0.5) front[y * NX + x] = front[y * NX + x - 1] - 0.002;
  }
  const f = { ...PLAIN, side, front, ear: { ...PLAIN.ear }, seen: true };
  // the ear: a sudden step out of the side of the head, 4 to 10 mm within a finger's width. Its top is the highest row with one; under long hair there is none, and the arms go in under it at the usual place
  const rows = []; for (let i = NY - 1; i >= 0; i--) { const y = Y0 + i * DY; if (y > 0.03 || y < -0.03) continue; let a = 0, b = 0; for (let z = -0.066; z >= -0.108; z -= DZ) { const w = wide(f, y, z), was = wide(f, y, z + 0.011); if (!a && w - was > 0.0038 && w > 0.076 && w < 0.108) a = z; if (a) { if (w - wide(f, y, z - 0.009) > 0.0035) b = z - 0.004; } } rows.push([y, a, b]); }
  const i = rows.findIndex((r, i) => r[1] && rows[i + 1] && rows[i + 1][1]);
  if (i >= 0 && rows[i][0] < 0.027) { const low = rows.slice(i, i + 5).filter(r => r[1]); f.ear = { top: rows[i][0] + DY / 2, front: Math.max(...low.map(r => r[1])), back: Math.min(rows[i][1] - 0.012, ...low.map(r => r[2] || 0)) }; f.ear.back = Math.max(f.ear.back, -0.122); f.ears = true; }
  return { m: F, fit: f };
}
const grid = (G, w, h, x, y) => { x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001); const i = x | 0, j = y | 0, a = x - i, b = y - j; return lerp(lerp(G[j * w + i], G[j * w + i + 1], a), lerp(G[(j + 1) * w + i], G[(j + 1) * w + i + 1], a), b); };
// half the head's width at a height and depth; how far out the face is at a breadth and height. A plain head where none was measured
const wide = (f, y, z) => f.side ? grid(f.side, NZ, NY, (z - Z0) / DZ, (y - Y0) / DY) : 0.0665 + 0.013 * soft(-0.01, -0.085, z) - 0.01 * soft(-0.1, -0.14, z) - 0.02 * soft(0, 0.03, z);
const out = (f, x, y) => f.front ? grid(f.front, NX, NY, Math.abs(x) / DX, (y - Y0) / DY) : Math.max(0.0295 - 1.9 * x * x * (1 + 9 * Math.abs(x)), (0.031 + Math.max(0, -y) * 0.62) - 300 * x * x * Math.max(0.35, 1 + y * 20));

// ---------------------------------------------------------------- shapes
const bag = () => ({ p: [], n: [], u: [], i: [] });
function put(T, B) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); g.setIndex(B.i); g.computeBoundingSphere(); return g; }
const smoothLoop = (T, P, n) => new T.CatmullRomCurve3(P.map(([x, y]) => new T.Vector3(x, y, 0)), true, 'centripetal').getSpacedPoints(n).slice(0, n).map(q => [q.x, q.y]);
const both = H => H.concat(H.slice(1, -1).reverse().map(([x, y]) => [-x, y])); // the right half of an outline (from the middle and back to it), mirrored
// where the texture of a frame lies: its front below, the arms above (each its own strip: the maker's name reads forward on both)
const FU = (x, y) => [x / 0.16 + 0.5, clamp((y + 0.03) / 0.06, 0, 1) * 0.5];
// a sheet cut out of stock, with its holes, its edges rounded and the whole of it bent round the face
function plate(T, B, outline, holes, depth, bend, z0) {
  const s = new T.Shape(outline.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p))));
  const r = 0.0009, g = new T.ExtrudeGeometry(s, { depth: depth - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 3, curveSegments: 1 }), P = g.attributes.position, N = new Map(), n = P.count, fn = [];
  for (let i = 0; i < n; i++) P.setZ(i, P.getZ(i) + r - bend * P.getX(i) ** 2 + z0);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), key = i => `${Math.round(P.getX(i) * 4e4)},${Math.round(P.getY(i) * 4e4)},${Math.round(P.getZ(i) * 4e4)}`;
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); const w = b.clone().cross(c); fn.push(w); for (let k = 0; k < 3; k++) { const q = key(i + k); (N.get(q) || N.set(q, []).get(q)).push(w); } }
  const at = B.p.length / 3; for (let i = 0; i < n; i++) { const f = fn[i / 3 | 0], u = f.clone().normalize(); a.set(0, 0, 0); for (const w of N.get(key(i))) if (b.copy(w).normalize().dot(u) > 0.55) a.add(w); a.normalize(); B.p.push(P.getX(i), P.getY(i), P.getZ(i)); B.n.push(a.x, a.y, a.z); B.u.push(...FU(P.getX(i), P.getY(i))); B.i.push(at + i); }
  g.dispose();
}
// a rod along a line of points: [x, y, z, half height, half thickness]; its section between round (e 1) and square (e 0.45). row: the strip of the texture it takes (0 left arm, 1 right), none: as the front
function rod(T, B, L, { e = 1, closed = false, n = 10, row = -1, across = null } = {}) {
  const m = L.length, at = B.p.length / 3, P = L.map(q => new T.Vector3(q[0], q[1], q[2])), t = new T.Vector3(), S = new T.Vector3(), U = new T.Vector3(), nn = new T.Vector3(); let len = 0; const pw = (c, k) => Math.sign(c) * Math.abs(c) ** k;
  for (let i = 0; i < m; i++) {
    t.subVectors(P[closed ? (i + 1) % m : Math.min(m - 1, i + 1)], P[closed ? (i + m - 1) % m : Math.max(0, i - 1)]).normalize(); if (i) len += P[i].distanceTo(P[i - 1]);
    S.set(...(across || [0, 0, 1])); S.addScaledVector(t, -S.dot(t)).normalize(); U.crossVectors(S, t); const [h, w] = [L[i][3], L[i][4] ?? L[i][3]];
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = pw(c, e) * w, y = pw(s, e) * h; nn.set(0, 0, 0).addScaledVector(S, pw(c, 2 - e) / Math.max(w, 1e-6)).addScaledVector(U, pw(s, 2 - e) / Math.max(h, 1e-6)).normalize();
      const p = P[i].clone().addScaledVector(S, x).addScaledVector(U, y); B.p.push(p.x, p.y, p.z); B.n.push(nn.x, nn.y, nn.z); B.u.push(...(row < 0 ? [0.06 + len / 0.19, 0.2 + 0.1 * k / n] : [clamp(len / 0.15, 0, 1), 0.5 + 0.25 * row + 0.25 * k / n])); }
  }
  const flip = new T.Vector3().crossVectors(S, U).dot(t) < 0, W = n + 1; for (let i = 0; i < (closed ? m : m - 1); i++) for (let k = 0; k < n; k++) { const a = at + i * W + k, b = at + (i + 1) % m * W + k; if (flip) B.i.push(a, b, a + 1, b, b + 1, a + 1); else B.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
function ball(T, B, x, y, z, rx, ry, rz, turn = null, n = 10) { // a pad, a screw's head
  const at = B.p.length / 3, p = new T.Vector3(), q = new T.Vector3(), W = n + 1, H = n * 0.7 | 0; for (let j = 0; j <= H; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, b = j / H * Math.PI, c = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; p.set(c[0] * rx, c[1] * ry, c[2] * rz); q.set(c[0] / rx, c[1] / ry, c[2] / rz).normalize(); if (turn) { p.applyQuaternion(turn); q.applyQuaternion(turn); } B.p.push(x + p.x, y + p.y, z + p.z); B.n.push(q.x, q.y, q.z); B.u.push(...FU(x + p.x, y + p.y)); }
  for (let j = 0; j < H; j++) for (let i = 0; i < n; i++) { const a = at + j * W + i, b = a + W; B.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
// a lens: rings from its middle to its edge, on the frame's bend and domed on its own. half: which half of the marks on the glass it has (-1: a shield, all of them)
function pane(T, B, loop, [cx, cy], bend, dome, z0, half, [uw, uh] = [0.058, 0.05]) {
  const at = B.p.length / 3, R = 9, n = loop.length, v = new T.Vector3(), z = (x, y) => z0 - bend * x * x - dome * ((x - cx) ** 2 + (y - cy) ** 2), add = (x, y) => { B.p.push(x, y, z(x, y)); v.set(2 * bend * x + 2 * dome * (x - cx), 2 * dome * (y - cy), 1).normalize(); B.n.push(v.x, v.y, v.z); const u = clamp((x - cx) / uw + 0.5, 0, 1); B.u.push(half < 0 ? u : (u + half) / 2, clamp((y - cy) / uh + 0.5, 0, 1)); };
  let area = 0; for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n]; area += a[0] * b[1] - a[1] * b[0]; } const ccw = area > 0;
  add(cx, cy); for (let r = 1; r <= R; r++) for (const [x, y] of loop) add(cx + (x - cx) * r / R, cy + (y - cy) * r / R);
  const tri = (a, b, c) => ccw ? B.i.push(a, b, c) : B.i.push(a, c, b), id = (r, i) => r ? at + 1 + (r - 1) * n + i % n : at; for (let i = 0; i < n; i++) { tri(at, id(1, i), id(1, i + 1)); for (let r = 1; r < R; r++) { tri(id(r, i), id(r + 1, i), id(r + 1, i + 1)); tri(id(r, i), id(r + 1, i + 1), id(r, i + 1)); } }
}

// ---------------------------------------------------------------- how it sits
// z0: the depth of the frame's back at the middle, so that it lies on the bridge of the nose and clears brow, lashes and cheek; gap: how much wider the nose
// makes it; hx: how far out the hinges are
function seat(f, { bend, y0, y1, nose = 0.0085, touch = [0.003, 0.009], lash = 0.0014, reach = 0.057 }) {
  let z0 = -1; for (let y = touch[0]; y <= touch[1]; y += 0.002) z0 = Math.max(z0, out(f, 0, y) + 0.0002);
  let far = -1; for (let y = y0; y <= y1; y += 0.003) for (let x = 0.015 + Math.max(0, -y) * 0.42; x <= reach; x += 0.003) far = Math.max(far, out(f, x, y) + bend * x * x + lash);
  z0 = clamp(Math.max(z0, far), 0.024, 0.044);
  let gap = 0; for (let y = -0.015; y <= -0.002; y += 0.003) { let x = 0.003; while (x < 0.02 && out(f, x, y) > z0 - bend * x * x - 0.0005) x += 0.0005; gap = Math.max(gap, x + 0.0006 - (nose + Math.max(0, -0.005 - y) * 0.27)); }
  let w = 0; for (let y = 0; y <= 0.02; y += 0.004) for (let z = -0.03; z <= 0.005; z += 0.005) w = Math.max(w, wide(f, y, z) + 0.12 * (z + 0.012));
  return { z0, gap: clamp(gap, 0, 0.004), hx: clamp(w + 0.0025, 0.066, 0.0765) };
}
// an arm, from its hinge along the temple, over the ear where it meets the head, and down behind it
function armLine(f, x0, y0, z0, clear) {
  const e = f.ear, top = e.top, zt = clamp((e.front + e.back) / 2 + 0.004, -0.1, -0.078), L = [], N = 14; const skull = (y, z) => clamp(wide(f, y, z), 0.066, f.ears || !f.seen ? 0.093 : 0.083);
  const x1 = skull(top + 0.006, zt) + clear; let bow = 0; for (let i = 1; i < N; i++) { const t = i / N, y = lerp(y0, top, t), z = lerp(z0, zt, t), need = skull(Math.max(y, top + 0.005), z) + clear - lerp(x0, x1, t); bow = Math.max(bow, need / (4 * t * (1 - t))); } bow = Math.min(bow, 0.005);
  for (let i = 0; i <= N; i++) { const t = i / N; L.push([lerp(x0, x1, t) + bow * 4 * t * (1 - t), lerp(y0, top, t), lerp(z0, zt, t)]); }
  const zb = e.back - 0.0045, d = zt - zb, M = 12; // a quarter turn down behind the ear, then along its back edge
  for (let i = 1; i <= M; i++) { const t = i / M, a = Math.min(1, t / 0.55) * 1.25, y = top - d * (1 - Math.cos(a)) * 0.9 - Math.max(0, t - 0.55) / 0.45 * 0.021, z = zt - d * Math.sin(a) / Math.sin(1.25) - Math.max(0, t - 0.55) / 0.45 * 0.005; const w = skull(y, Math.min(z, zb + 0.001)) + clear * 0.8, was = L[L.length - 1][0]; L.push([clamp(w, was - 0.0016, was + 0.0004), y, z]); }
  return L;
}
function pads(T, B, f, S, bend, wire, size = [0.0016, 0.0052, 0.0031], y = -0.0095) { // two pads on the sides of the nose, turned to lie flat on it; wire: the bag their little arms go in, from the rim at these points
  for (const s of [1, -1]) {
    const x = Math.max(0.0068, S.nose ?? 0.0078), z = Math.min(out(f, x, y), S.z0 - 0.0005), n = new T.Vector3(-(out(f, x + 0.002, y) - out(f, x - 0.002, y)) / 0.004, -(out(f, x, y + 0.004) - out(f, x, y - 0.004)) / 0.008, 1).normalize(); n.x = clamp(n.x, 0.45, 0.93); n.normalize(); const c = new T.Vector3(x, y, z).addScaledVector(n, size[0] * 0.75); c.x *= s; n.x *= s;
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), n); ball(T, B, c.x, c.y, c.z, size[0], size[1], size[2], turn, 12);
    if (wire) { const r = wire.from, q = [s * r[0], r[1], S.z0 + r[2] - bend * r[0] ** 2], h = c.clone().addScaledVector(n, 0.0014), mid = [lerp(q[0], h.x, 0.45) + s * 0.001, lerp(q[1], h.y, 0.4) + 0.001, Math.min(q[2], h.z) - 0.0022], W = []; for (let i = 0; i <= 8; i++) { const t = i / 8, k = [(1 - t) ** 2, 2 * t * (1 - t), t * t]; W.push([k[0] * q[0] + k[1] * mid[0] + k[2] * h.x, k[0] * q[1] + k[1] * mid[1] + k[2] * h.y, k[0] * q[2] + k[1] * mid[2] + k[2] * h.z, 0.00055]); } rod(T, wire.bag, W, { n: 6, across: [0, 1, 0] }); }
  }
}
const grow = (P, k) => { const n = P.length; return P.map(([x, y], i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [x + dy / l * k, y - dx / l * k]; }); }; // an outline (anticlockwise) let out by k

const MAKE = {
  // a heavy black frame cut from one sheet: the lens holes, the bridge and the flared corners are one piece
  shades(T, f) {
    const bend = 2.7, S = seat(f, { bend, y0: -0.018, y1: 0.018 }), k = S.hx / 0.0706, mv = ([x, y]) => [Math.sign(x) * (Math.abs(x) * lerp(1, k, soft(0.02, 0.06, Math.abs(x))) + S.gap * soft(0.001, 0.009, Math.abs(x))), y - 0.0012], fr = bag(), me = bag(), le = bag(), D = 0.0046;
    const outline = smoothLoop(T, both([[0, 0.0046], [0.0052, 0.0028], [0.0086, -0.0048], [0.0108, -0.0124], [0.0168, -0.0194], [0.0266, -0.0229], [0.0376, -0.0233], [0.0494, -0.0208], [0.0580, -0.0146], [0.0628, -0.0052], [0.0648, 0.0044], [0.0672, 0.0084], [0.0705, 0.0102], [0.0712, 0.0162], [0.0694, 0.0196], [0.0600, 0.0212], [0.0480, 0.0214], [0.0340, 0.0208], [0.0200, 0.0198], [0.0090, 0.0170], [0, 0.0154]]), 220).map(mv);
    const eye = smoothLoop(T, [[0.0106, 0.0070], [0.0137, -0.0056], [0.0214, -0.0164], [0.0365, -0.0196], [0.0514, -0.0164], [0.0592, -0.0046], [0.0614, 0.0096], [0.0566, 0.0166], [0.0350, 0.0168], [0.0162, 0.0152]], 72).map(mv), left = eye.map(([x, y]) => [-x, y]).reverse();
    plate(T, fr, outline, [eye, left], D, bend, S.z0);
    for (const [h, side] of [[eye, 1], [left, 0]]) { const c = h.reduce((a, p) => [a[0] + p[0] / h.length, a[1] + p[1] / h.length], [0, 0]); pane(T, le, grow(h, 0.0007), c, bend, 1.7, S.z0 + D * 0.62 + 1.7 * 0.0005, side); }
    for (const s of [1, -1]) { // the arms: tall at the hinge, slim over the ear, a paddle behind it
      const x = S.hx - 0.0012, y = 0.0132, z = S.z0 - bend * S.hx ** 2 + 0.0012, L = armLine(f, x, y, z - 0.001, 0.0024), n = L.length; rod(T, fr, L.map((p, i) => { const t = i / (n - 1), a = i ? 1 : 0.92, end = i === n - 1 ? 0.35 : i === n - 2 ? 0.8 : 1; return [s * p[0], p[1] + lerp(0, 0.0022, soft(0.25, 0.6, t)), p[2], lerp(lerp(0.0044, 0.0023, soft(0.02, 0.5, t)), 0.0032, soft(0.62, 0.95, t)) * a * end, lerp(0.0021, 0.0014, soft(0, 0.5, t)) * a * end]; }), { e: 0.5, n: 14, row: s > 0 ? 1 : 0, across: [s, 0, 0] });
      const q = (dx, dy, dz) => [s * (S.hx + dx), y + dy, z + dz]; for (const dy of [-0.0022, 0.0022]) ball(T, me, ...q(-0.0052, dy + 0.0014, 0.0052), 0.0009, 0.0009, 0.0006, null, 8); // two rivets on the front, the hinge behind
      for (let i = -1; i <= 1; i++) rod(T, me, [[s * (S.hx - 0.0038), y + i * 0.0021 - 0.0009, z - 0.0026, 0.0012], [s * (S.hx - 0.0038), y + i * 0.0021 + 0.0009, z - 0.0026, 0.0012]], { n: 8, across: [1, 0, 0] });
    }
    pads(T, fr, f, { ...S, nose: 0.0072 + S.gap * 0.5 }, bend, null, [0.0030, 0.0064, 0.0046], -0.0078);
    return { frame: fr, metal: me, lens: le, S };
  },
  aviators(T, f) {
    const bend = 3.2, S = seat(f, { bend, y0: -0.022, y1: 0.018, nose: 0.0092, touch: [0.006, 0.010] }), k = S.hx / 0.0690, mv = ([x, y]) => [Math.sign(x) * (Math.abs(x) * lerp(1, k, soft(0.02, 0.06, Math.abs(x))) + S.gap * soft(0.001, 0.009, Math.abs(x))), y - 0.001], fr = bag(), ti = bag(), le = bag(), pa = bag(), zf = x => S.z0 + 0.0011 - bend * x * x;
    const eye = smoothLoop(T, [[0.0098, 0.0100], [0.0112, -0.0010], [0.0158, -0.0124], [0.0246, -0.0218], [0.0372, -0.0254], [0.0502, -0.0220], [0.0592, -0.0122], [0.0624, 0.0006], [0.0612, 0.0112], [0.0530, 0.0168], [0.0300, 0.0184], [0.0138, 0.0170]], 84).map(mv), left = eye.map(([x, y]) => [-x, y]).reverse();
    for (const [h, side] of [[eye, 1], [left, 0]]) { rod(T, fr, h.map(([x, y]) => [x, y, zf(x), 0.00095, 0.0012]), { closed: true, n: 8 }); const c = h.reduce((a, p) => [a[0] + p[0] / h.length, a[1] + p[1] / h.length], [0, 0]); pane(T, le, h, c, bend, 1.6, S.z0 + 0.0012 + 1.6 * 0.0005, side); }
    const curve = (P, r) => { const c = new T.CatmullRomCurve3(P.map(([x, y]) => { const q = mv([x, y]); return new T.Vector3(q[0], q[1], zf(q[0])); }), false, 'centripetal').getPoints(20); rod(T, fr, c.map(p => [p.x, p.y, p.z, r]), { n: 8 }); };
    curve([[0.0190, 0.0184], [0.0120, 0.0186], [0, 0.0190], [-0.0120, 0.0186], [-0.0190, 0.0184]], 0.0011); curve([[0.0100, 0.0070], [0.0060, 0.0098], [0, 0.0108], [-0.0060, 0.0098], [-0.0100, 0.0070]], 0.0012); // the brow bar, the bridge
    for (const s of [1, -1]) {
      const y = 0.0098, zc = S.z0 - bend * S.hx ** 2, ex = mv([0.0612, y + 0.001]), z = zc - 0.001; rod(T, fr, [[s * (ex[0] - 0.0004), y, zf(ex[0]), 0.0021, 0.0012], [s * (S.hx - 0.001), y, zf(S.hx) + 0.0006, 0.0021, 0.0012], [s * (S.hx + 0.0004), y, z, 0.0019, 0.0012], [s * (S.hx + 0.0004), y, z - 0.004, 0.0017, 0.0012]], { e: 0.6, n: 10, across: [0, 0, 1] }); ball(T, fr, s * (S.hx + 0.0016), y, z - 0.002, 0.0006, 0.001, 0.001, null, 8);
      const L = armLine(f, S.hx + 0.0004, y, z - 0.002, 0.0022), n = L.length, cut = 13; rod(T, fr, L.slice(0, cut + 1).map((p, i) => [s * p[0], p[1] + 0.0016 * soft(0.2, 0.6, i / n), p[2], 0.0011, 0.00085]), { n: 8, row: s > 0 ? 1 : 0, across: [s, 0, 0] });
      rod(T, ti, L.slice(cut - 1).map((p, i, a) => { const t = i / (a.length - 1); return [s * p[0], p[1] + 0.0016, p[2], lerp(0.0016, 0.0026, soft(0, 0.8, t)) * (i === a.length - 1 ? 0.4 : 1), 0.0014 * (i === a.length - 1 ? 0.4 : 1)]; }), { e: 0.7, n: 10, row: s > 0 ? 1 : 0, across: [s, 0, 0] });
    }
    pads(T, pa, f, { ...S, nose: 0.0076 + S.gap * 0.5 }, bend, { bag: fr, from: [mv([0.0138, -0.0075])[0], -0.0085, 0] });
    return { metal: fr, frame: ti, lens: le, clear: pa, S };
  },
  round(T, f) {
    const bend = 1.8, S = seat(f, { bend, y0: -0.02, y1: 0.016, nose: 0.0095, touch: [0.002, 0.007] }), cx = 0.0322 + S.gap, R = 0.0213, fr = bag(), ti = bag(), le = bag(), pa = bag(), zf = x => S.z0 + 0.001 - bend * x * x, y0 = -0.0015, loop = s => Array.from({ length: 64 }, (_, i) => [s * cx + Math.cos(i / 32 * Math.PI) * R, y0 + Math.sin(i / 32 * Math.PI) * R]);
    for (const s of [1, -1]) {
      const h = loop(s); rod(T, fr, h.map(([x, y]) => [x, y, zf(x), 0.001, 0.0013]), { closed: true, n: 8 }); pane(T, le, h, [s * cx, y0], bend, 1.2, S.z0 + 0.0012 + 1.2 * 0.00045, s > 0 ? 1 : 0);
      const y = 0.0058, zc = S.z0 - bend * S.hx ** 2; rod(T, fr, [[s * (cx + R - 0.001), y, zf(cx + R), 0.0017, 0.0011], [s * (S.hx - 0.0008), y, zf(S.hx) + 0.0008, 0.0016, 0.0011], [s * (S.hx + 0.0004), y, zc - 0.001, 0.0015, 0.0011], [s * (S.hx + 0.0004), y, zc - 0.005, 0.0014, 0.0011]], { e: 0.7, n: 10 });
      const L = armLine(f, S.hx + 0.0004, y, zc - 0.003, 0.0022), n = L.length, cut = 13; rod(T, fr, L.slice(0, cut + 1).map((p, i) => [s * p[0], p[1] + 0.0016 * soft(0.2, 0.6, i / n), p[2], 0.001, 0.00085]), { n: 8, row: s > 0 ? 1 : 0, across: [s, 0, 0] });
      rod(T, ti, L.slice(cut - 1).map((p, i, a) => { const t = i / (a.length - 1); return [s * p[0], p[1] + 0.0016, p[2], lerp(0.0015, 0.0024, soft(0, 0.8, t)) * (i === a.length - 1 ? 0.4 : 1), 0.0014 * (i === a.length - 1 ? 0.4 : 1)]; }), { e: 0.7, n: 10, row: s > 0 ? 1 : 0, across: [s, 0, 0] });
    }
    const c = new T.CatmullRomCurve3([[cx - R + 0.0012, 0.0052], [0.0056 + S.gap * 0.5, 0.0076], [0, 0.0086], [-0.0056 - S.gap * 0.5, 0.0076], [-cx + R - 0.0012, 0.0052]].map(([x, y]) => new T.Vector3(x, y, zf(x))), false, 'centripetal').getPoints(20); rod(T, fr, c.map(p => [p.x, p.y, p.z, 0.0013]), { n: 8 });
    pads(T, pa, f, { ...S, nose: 0.0076 + S.gap * 0.5 }, bend, { bag: fr, from: [cx - R * 0.86, -0.0115, 0] });
    return { metal: fr, frame: ti, lens: le, clear: pa, S };
  },
  // one shield from temple to temple, held in a bar along its top; rubber on the nose and behind the ears
  wrap(T, f) {
    const bend = 4.9, S = seat(f, { bend, y0: -0.014, y1: 0.018, touch: [0.003, 0.009], reach: 0.062 }), k = S.hx / 0.0702, mv = ([x, y]) => [x * lerp(1, k, soft(0.02, 0.06, Math.abs(x))), y - 0.001], fr = bag(), le = bag(), zf = x => S.z0 + 0.0014 - bend * x * x;
    const g = S.gap, shield = smoothLoop(T, both([[0, 0.0040], [0.0058 + g, 0.0012], [0.0104 + g, -0.0072], [0.0178 + g, -0.0150], [0.0300, -0.0182], [0.0440, -0.0176], [0.0580, -0.0120], [0.0672, -0.0030], [0.0702, 0.0062], [0.0672, 0.0132], [0.0560, 0.0172], [0.0400, 0.0188], [0.0200, 0.0184], [0, 0.0172]]), 160).map(mv); // (anticlockwise)
    pane(T, le, shield, [0, 0.0085], bend, 0.5, S.z0 + 0.0014, -1, [0.15, 0.05]);
    const bar = new T.CatmullRomCurve3([[0.0706, 0.0070], [0.0672, 0.0136], [0.0560, 0.0176], [0.0400, 0.0192], [0.0200, 0.0188], [0, 0.0176], [-0.0200, 0.0188], [-0.0400, 0.0192], [-0.0560, 0.0176], [-0.0672, 0.0136], [-0.0706, 0.0070]].map(p => { const q = mv(p); return new T.Vector3(q[0], q[1], zf(q[0])); }), false, 'centripetal').getPoints(60); rod(T, fr, bar.map((p, i) => [p.x, p.y, p.z, 0.0019, 0.0021]), { e: 0.7, n: 10 });
    for (const s of [1, -1]) { const y = 0.0088, z = S.z0 - bend * S.hx ** 2, L = armLine(f, S.hx + 0.0002, y, z + 0.004, 0.0028), n = L.length; rod(T, fr, L.map((p, i) => { const t = i / (n - 1), end = i === n - 1 ? 0.35 : i === n - 2 ? 0.8 : 1; return [s * p[0], p[1] + 0.002 * soft(0.2, 0.6, t), p[2], lerp(lerp(0.0062, 0.0025, soft(0, 0.42, t)), 0.0031, soft(0.6, 0.95, t)) * end, lerp(0.0021, 0.0016, soft(0, 0.5, t)) * end]; }), { e: 0.6, n: 14, row: s > 0 ? 1 : 0, across: [s, 0, 0] }); }
    pads(T, fr, f, { ...S, nose: 0.0074 + g * 0.5 }, bend, null, [0.0024, 0.0066, 0.0044], -0.0088);
    return { frame: fr, lens: le, S };
  },
};
MAKE.goldav = MAKE.aviators;

// ---------------------------------------------------------------- what it's made of
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + rnd() * (b - a);
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
function thumb(c, x, y, r, turn, a) { // a finger's print: loops round a core, broken by pores
  c.save(); c.translate(x, y); c.rotate(turn); c.beginPath(); c.ellipse(0, 0, r * 0.72, r, 0, 0, 7); c.clip(); c.lineWidth = r * 0.05; for (let i = 1; i < 15; i++) { c.strokeStyle = `rgba(255,255,255,${a * span(0.5, 1)})`; c.setLineDash([span(r * 0.1, r * 0.5), span(1, r * 0.07)]); c.beginPath(); c.ellipse(span(-1, 1), r * 0.22 - i * r * 0.012, i * r * 0.062, i * r * 0.098, span(-0.06, 0.06), 0, 7); c.stroke(); } c.restore(); c.setLineDash([]);
}
function scratches(c, w, h, n, a, long = 0.12) { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, t = rnd() * 6.3, l = span(0.01, long) * w; c.strokeStyle = `rgba(255,255,255,${a * rnd()})`; c.lineWidth = span(0.4, 1.1); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(t) * l / 2 + span(-4, 4), y + Math.sin(t) * l / 2 + span(-4, 4), x + Math.cos(t) * l, y + Math.sin(t) * l); c.stroke(); } }
// the sheets of a frame: colour, and how dull (green) and how metal (blue). kind: horn, metal, rubber
function stock(T, kind, hex, name) {
  seed = 77 + kind.length * 13; const W = 1024, H = 512, tex = (c, s) => { const t = new T.CanvasTexture(c); t.anisotropy = 8; if (s) t.colorSpace = T.SRGBColorSpace; return t; };
  // the arms' strips, seen from the texture's top: right arm, then left; the outer face is the first and last of the ring, so the name goes at its seam
  const word = (c, fill) => { if (!name) return; c.fillStyle = fill; c.font = '600 15px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textBaseline = 'middle'; c.letterSpacing = '3px'; for (const [y, s] of [[128, 1], [256, -1]]) for (const o of [0, -128]) { c.save(); c.beginPath(); c.rect(0, y - 128, W, 128); c.clip(); c.translate(150, y + o); c.scale(s, s); c.textAlign = 'center'; c.fillText(name, 0, 0); c.restore(); } };
  const col = sheet(W, H, (c, w, h) => {
    c.fillStyle = hex; c.fillRect(0, 0, w, h);
    if (kind === 'horn') { for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = span(8, 60), g = c.createRadialGradient(x, y, 0, x, y, r), q = rnd() < 0.5 ? '92,46,16' : '4,3,3'; g.addColorStop(0, `rgba(${q},${span(0.1, 0.34)})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.save(); c.translate(x, y); c.rotate(span(-0.5, 0.5)); c.scale(2.2, 0.7); c.translate(-x, -y); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); } }
    if (kind === 'metal') for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '30,22,10'},${span(0.01, 0.07)})`; c.fillRect(rnd() * w - 80, rnd() * h, span(60, 420), 1); }
    if (kind === 'rubber') for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${span(0.01, 0.07)})`; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    c.globalAlpha = 0.5; scratches(c, w, h, 70, 0.16); c.globalAlpha = 1; word(c, '#d9dbe0');
  });
  const orm = sheet(W, H, (c, w, h) => {
    const base = kind === 'horn' ? 34 : kind === 'metal' ? 66 : 150, blue = kind === 'metal' ? 255 : 0, layer = sheet(w, h, k => { // the polish, worn where fingers take hold: the front's corners, the arms by the hinge
      k.fillStyle = '#000'; k.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, r = span(20, 90), g = k.createRadialGradient(x, y, 0, x, y, r), a = span(0.03, 0.14); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(x - r, y - r, r * 2, r * 2); }
      scratches(k, w, h, 420, 0.34, 0.06); for (const [x, y] of [[70, 430], [950, 420], [120, 60], [150, 190], [60, 150]]) thumb(k, x + span(-20, 20), y, 26, span(-1, 1), 0.3); if (kind === 'metal') for (let i = 0; i < 1400; i++) { k.fillStyle = `rgba(255,255,255,${span(0.01, 0.12)})`; k.fillRect(rnd() * w - 80, rnd() * h, span(60, 420), 1); } });
    c.fillStyle = `rgb(255,${base},${blue})`; c.fillRect(0, 0, w, h); const a = c.getImageData(0, 0, w, h), b = layer.getContext('2d').getImageData(0, 0, w, h); for (let i = 0; i < a.data.length; i += 4) a.data[i + 1] = Math.min(255, a.data[i + 1] + b.data[i] * 0.6); c.putImageData(a, 0, 0); word(c, 'rgb(255,60,255)');
  });
  return { map: tex(col, true), roughnessMap: tex(orm), metalnessMap: tex(orm) };
}
// the marks on the glass: red how smeared, green dust. The left half is the left lens, the right half the right
let marks = null;
const glassMarks = T => marks || (seed = 4242, marks = new T.CanvasTexture(sheet(1024, 512, (c, w, h) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const x = rnd() * w, y = h * span(0.2, 1.1), r = span(80, 300), t = span(3.4, 4.6); c.strokeStyle = `rgba(255,0,0,${span(0.02, 0.09)})`; c.lineWidth = span(8, 46); c.lineCap = 'round'; c.beginPath(); c.arc(x, y + r * 0.6, r, t, t + span(0.4, 1.1)); c.stroke(); } // a cloth's last pass
  const red = sheet(w, h, k => { thumb(k, 118, 380, 62, 0.5, 0.5); thumb(k, 905, 405, 56, -0.7, 0.42); thumb(k, 452, 92, 48, 1.3, 0.24); scratches(k, w, h, 60, 0.4, 0.05); }); const a = red.getContext('2d').getImageData(0, 0, w, h); for (let i = 0; i < a.data.length; i += 4) { a.data[i + 1] = a.data[i + 2] = 0; } red.getContext('2d').putImageData(a, 0, 0); c.drawImage(red, 0, 0);
  for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(0,255,0,${span(0.1, 0.75) * rnd()})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, span(0.5, 1.7), 0, 7); c.fill(); } for (let i = 0; i < 7; i++) { c.strokeStyle = `rgba(0,255,0,${span(0.15, 0.4)})`; c.lineWidth = 0.9; const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + span(-20, 20), y + span(-20, 20), x + span(-26, 26), y + span(-26, 26)); c.stroke(); } // dust and a few fibres
  const rim = c.createRadialGradient(256, 256, 170, 256, 256, 262); rim.addColorStop(0, 'rgba(0,255,0,0)'); rim.addColorStop(1, 'rgba(0,255,0,.12)'); c.fillStyle = rim; c.fillRect(0, 0, 512, 512); c.save(); c.translate(512, 0); c.fillRect(0, 0, 512, 512); c.restore();
})), marks.anisotropy = 8, marks);

// what stands round the wearer, mirrored: LIVE.at is where that was drawn from, and its strength; glasses within a hand's breadth of it show it
const LIVE = { cube: { value: null }, at: null, lod: { value: 7 } };
const LOOK = /* glsl */`
uniform samplerCube gCube; uniform vec4 gAt; uniform float gLod; varying vec3 vGw;
vec3 gLook(vec3 was, vec3 w, float r) { float k = gAt.w * (1.0 - smoothstep(0.10, 0.16, distance(vGw, gAt.xyz))); if (k <= 0.0) return was; return mix(was, min(textureLod(gCube, w, sqrt(r) * gLod * 0.8).rgb, vec3(24.0)), k); }
`;
function mirror(T, m, extra = null, metal = false) { // m: a standard material. Its reflection comes from round the wearer when that has been drawn
  if (!LIVE.at) LIVE.at = { value: new T.Vector4(0, 0, 0, 0) };
  m.userData.patina = false; m.defines.NO_MIRROR = ''; // its wear is painted on it (src/patina.js), and it is too small for the picture's own rays (src/rays.js)
  m.onBeforeCompile = s => {
    s.uniforms.gCube = LIVE.cube; s.uniforms.gAt = LIVE.at; s.uniforms.gLod = LIVE.lod; if (extra) extra.uniforms(s.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw; varying vec2 vGu;').replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz; vGu = uv;');
    let f = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + LOOK + 'varying vec2 vGu;\n' + (extra ? extra.pars : '')).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 gW = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); radiance = gLook(radiance, gW, material.roughness); ' + (metal ? 'radiance += irradiance * 0.10; ' : '') + (extra ? extra.light : '') + ' }'); if (extra) f = extra.main(f); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'glasses' + (metal ? 'metal' : '') + (extra ? extra.key : ''); return m;
}
// Tinted glass. You see a little through it, more at the bottom where the tint thins; it mirrors at every angle and more at a flat one, twice (the front of the
// glass, and fainter the back of it), with the coating's faint colour; smears blur the mirror, dust catches the light.
function lensMaterial(T, hex, { f0 = 0.17, coat = 0.45, top = 0.997, low = 0.968, clear = false } = {}) {
  const col = new T.Color(hex), hsl = col.getHSL({}), bright = clamp((Math.max(col.r, col.g, col.b) - 0.06) * 3, 0, 1) * (hsl.s > 0.3 && Math.max(col.r, col.g, col.b) > 0.3 ? 1 : 0); // a mirror finish, or only a tint
  const m = new T.MeshStandardMaterial({ color: clear ? 0xffffff : col.clone().multiplyScalar(bright ? 0.1 : 0.35), roughness: 0.04, metalness: 0, side: T.DoubleSide }), tint = { value: col.clone().multiplyScalar(1 / Math.max(0.2, col.r, col.g, col.b)) }, how = { value: new T.Vector4(bright ? 0.5 : f0, bright ? 0.5 : coat, top, low) };
  m.name = 'lens'; m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; // drawn over the eyes with the solid things: what it mirrors is added, what's behind it dimmed
  mirror(T, m, {
    key: 'lens' + (bright ? 'm' : clear ? 'c' : ''), uniforms(u) { u.gMarks = { value: glassMarks(T) }; u.gTint = tint; u.gHow = how; },
    pars: 'uniform sampler2D gMarks; uniform vec3 gTint; uniform vec4 gHow; vec3 gM;\n',
    light: `vec3 gB = inverseTransformDirection(reflect(-normalize(vViewPosition), normalize(normal + vec3(0.035, 0.05, 0.0))), viewMatrix); radiance = radiance * 0.86 + gLook(radiance, gB, material.roughness + 0.02) * 0.2;`,
    main: f => f.replace('#include <map_fragment>', `gM = texture2D(gMarks, vGu).rgb; diffuseColor.a = ${clear ? '0.06' : 'mix(gHow.w, gHow.z, smoothstep(0.15, 0.8, vGu.y))'}; diffuseColor.rgb = mix(diffuseColor.rgb${clear ? ' * 0.0' : ''}, vec3(0.42, 0.40, 0.36), gM.g * 0.28);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = 0.025 + gM.r * 0.42 + gM.g * 0.2;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { float g = 1.0 - saturate(dot(normal, normalize(vViewPosition))); vec3 coat = mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.72, 0.95), smoothstep(0.1, 0.7, g)); material.specularColor = gHow.x * mix(mix(coat, vec3(1.0), 1.0 - gHow.y), ${bright ? 'mix(gTint, gTint.brg, g * 0.35)' : 'vec3(1.0)'}, ${bright ? '1.0' : '0.0'}); material.roughness = max(roughnessFactor, 0.02); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = totalSpecular + totalDiffuse * diffuseColor.a;\n#include <opaque_fragment>'),
  });
  return m;
}
const kept = new Map(), keep = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
const frameMaterial = (T, kind, hex, name = '') => keep(kind + hex + name, () => { const m = new T.MeshStandardMaterial({ ...stock(T, kind, hex, name), color: 0xffffff, roughness: 1, metalness: 1 }); m.name = 'frame'; return mirror(T, m, null, kind === 'metal'); }); // (brushed metal scatters some of the light that falls on it)
const padMaterial = T => keep('pad', () => { const m = new T.MeshStandardMaterial({ color: 0xcfc8bd, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.55 }); m.name = 'pad'; return mirror(T, m); });

const LOOKS = {
  shades: { frame: ['horn', '#0d0c0c', 'OFFSHORE'], metal: ['metal', '#b9bbc0'] }, aviators: { metal: ['metal', '#c3c6cc'], frame: ['horn', '#17100c'] }, goldav: { metal: ['metal', '#d2a544'], frame: ['horn', '#2a1509'] },
  round: { frame: ['horn', '#3a1d0b'] }, wrap: { frame: ['rubber', '#17191c', 'OFFSHORE'] },
};
const fits = new WeakMap(), WORN = new Set(); // WORN: every pair there is, for createShine's near()
export function buildGlasses(T, kind, hex, fit) {
  const f = fit || PLAIN, own = fits.get(f) || fits.set(f, {}).get(f), G = own[kind] || (own[kind] = (() => { const b = MAKE[kind](T, f), g = { S: b.S }; for (const k of ['frame', 'metal', 'lens', 'clear']) if (b[k] && b[k].i.length) g[k] = put(T, b[k]); return g; })()), L = LOOKS[kind], g = new T.Group(); g.name = 'glasses';
  const mats = { frame: () => frameMaterial(T, ...L.frame), metal: () => kind === 'round' ? frameMaterial(T, 'metal', hex) : frameMaterial(T, ...L.metal), clear: () => padMaterial(T), lens: () => keep('lens' + kind + hex, () => lensMaterial(T, kind === 'round' ? '#dfe8ee' : hex, kind === 'round' ? { clear: true, f0: 0.06, coat: 0.8 } : kind === 'wrap' ? { top: 0.997, low: 0.985 } : {})) };
  for (const k of ['frame', 'metal', 'clear', 'lens']) if (G[k]) { const m = new T.Mesh(G[k], mats[k]()); m.name = 'glasses:' + k; m.castShadow = k === 'frame' || k === 'metal'; if (k === 'lens') m.renderOrder = 1; g.add(m); } // (the lenses last of the solid things: the eyes are there by then)
  g.userData.seat = G.S; WORN.add(new WeakRef(g)); return g;
}

// ---------------------------------------------------------------- the live picture round one wearer
export function createShine(THREE, renderer, scene, { size = 192, far = 60 } = {}) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.03, far, rt); cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem(); cam.matrixAutoUpdate = true;
  const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(); let next = 0, drawn = 0; const was = new THREE.Vector3(1e9, 0, 0); if (!LIVE.at) LIVE.at = { value: new THREE.Vector4(0, 0, 0, 0) };
  return {
    get on() { return LIVE.at.value.w > 0; }, rt,
    at(p, hide = [], faces = 1, k = 1) {
      if (p.distanceToSquared(was) > 0.09) { drawn = 0; scene.updateMatrixWorld(); } was.copy(p); cam.position.copy(p); cam.updateMatrixWorld(true); const n = drawn < 6 ? 6 : Math.min(6, faces), seen = hide.map(o => o.visible); for (const o of hide) o.visible = false; // somewhere new: all six at once
      const T = renderer.getRenderTarget(), F = renderer.getActiveCubeFace(), M = renderer.getActiveMipmapLevel(), sh = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, xr = renderer.xr.enabled; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.xr.enabled = false; const auto = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false;
      for (let i = 0; i < n; i++) { rt.texture.generateMipmaps = i === n - 1; renderer.setRenderTarget(rt, next); renderer.clear(); renderer.render(scene, cam.children[next]); next = (next + 1) % 6; }
      scene.matrixWorldAutoUpdate = auto; renderer.setRenderTarget(T, F, M); renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = need; renderer.xr.enabled = xr; hide.forEach((o, i) => { o.visible = seen[i]; }); drawn = Math.min(6, drawn + n);
      LIVE.cube.value = rt.texture; LIVE.lod.value = Math.log2(size); LIVE.at.value.set(p.x, p.y, p.z, k);
    },
    near(camera, faces = 1, reach = 2.4) { // reach: metres at an ordinary angle; a long lens looks from farther off
      let best = null, d0 = reach * Math.tan(0.44) / Math.tan(camera.fov * Math.PI / 360); camera.getWorldPosition(_c); camera.getWorldDirection(_d);
      for (const w of WORN) { const g = w.deref(); if (!g) { WORN.delete(w); continue; } if (!g.parent || !g.visible) continue; _p.setFromMatrixPosition(g.matrixWorld); const d = _p.distanceTo(_c); if (d > d0 || d < 0.05) continue; let o = g; while (o && o.visible && o !== scene) o = o.parent; if (o !== scene) continue; _q.copy(_c).sub(_p); if (_q.dot(_d) > 0 || _q.dot(_v.setFromMatrixColumn(g.matrixWorld, 2)) < -0.2 * d) continue; best = g; d0 = d; } // in front of the camera, the glass this way
      if (!best) { if (LIVE.at.value.w) this.off(); return null; } best.updateWorldMatrix(true, false); this.at(best.localToWorld(_p.set(0, 0, 0.055)), [best], faces); return best;
    },
    off() { LIVE.at.value.w = 0; was.set(1e9, 0, 0); }, dispose() { this.off(); LIVE.cube.value = null; rt.dispose(); },
  };
}
