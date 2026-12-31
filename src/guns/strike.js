// What a round meets: a car's own bodywork, glass, lamps and tyres to the triangle (its marks ride along with it), the floor and the
// ceiling of the room you're in, and what a wall, a fence, a trunk or a stone is made of. The page's hitscan (index.html) asks; nothing here is drawn.
//
//   const S = createStrike({ THREE, X, room, floorIn })     X: src/guns/fx.js     room(p) -> { open, lo, hi, slope, same(x, z, y) }     floorIn(x, z, y) -> a level floor's height or null
//   S.car(v, o, d, max)        null, or { t, n, what, part }: metal, glass, lamp, rubber, plastic; part 'body' or 'wheel'
//   S.mark(v, p, n, what, k)   the hole it leaves, on the car: it leans, drives off and is towed with it
//   S.room(o, d, max)          null, or { t, n, what: 'floor' | 'ceiling' }
//   S.window(m, side)          where a car's own window is, beside the seat: [x, y, z] from its middle (side 1: its left, -1: its right)
//   S.matter(hit, at)          what it is made of: { what, tint }, from what the page found there

const CHUNK = 48; // triangles in a box

export function createStrike({ THREE, X, room, floorIn }) {
  const V3 = THREE.Vector3, trees = new WeakMap(), _i = new THREE.Matrix4(), _o = new V3(), _d = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _n = new V3(), stats = { built: 0, ms: 0 };

  // ---------------------------------------------------------------- a mesh in boxes of 48 triangles, in the order they come: neighbours mostly follow each other, so a ray opens a few of a thousand
  function tree(geo) {
    let T = trees.get(geo); if (T) return T; const t0 = performance.now(), P = geo.attributes.position, ix = geo.index, n = Math.floor((ix ? ix.count : P.count) / 3), m = Math.ceil(n / CHUNK), B = new Float32Array(m * 6);
    for (let c = 0; c < m; c++) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let k = c * CHUNK * 3, e = Math.min(n, (c + 1) * CHUNK) * 3; k < e; k++) { const i = ix ? ix.getX(k) : k, x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } B.set([x0, y0, z0, x1, y1, z1], c * 6); }
    trees.set(geo, T = { P, ix, n, m, B }); stats.built++; stats.ms += performance.now() - t0; return T;
  }
  const hitT = { t: 0, i: 0 };
  function meet(geo, O, D, max) { // the first triangle, from either side; O and D in the mesh's own space, D as long as it comes (so t stays the world's)
    const T = tree(geo), { P, ix, B } = T, ox = O.x, oy = O.y, oz = O.z, dx = D.x, dy = D.y, dz = D.z, ux = 1 / (dx || 1e-12), uy = 1 / (dy || 1e-12), uz = 1 / (dz || 1e-12); let best = max, at = -1;
    for (let c = 0; c < T.m; c++) {
      const b = c * 6, a0 = (B[b] - ox) * ux, a1 = (B[b + 3] - ox) * ux, b0 = (B[b + 1] - oy) * uy, b1 = (B[b + 4] - oy) * uy, c0 = (B[b + 2] - oz) * uz, c1 = (B[b + 5] - oz) * uz, lo = Math.max(Math.min(a0, a1), Math.min(b0, b1), Math.min(c0, c1), 0), hi = Math.min(Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1), best); if (lo > hi) continue;
      for (let k = c * CHUNK, e = Math.min(T.n, k + CHUNK); k < e; k++) {
        const i = ix ? ix.getX(k * 3) : k * 3, j = ix ? ix.getX(k * 3 + 1) : k * 3 + 1, l = ix ? ix.getX(k * 3 + 2) : k * 3 + 2, ax = P.getX(i), ay = P.getY(i), az = P.getZ(i), ex = P.getX(j) - ax, ey = P.getY(j) - ay, ez = P.getZ(j) - az, fx = P.getX(l) - ax, fy = P.getY(l) - ay, fz = P.getZ(l) - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-14) continue; const q = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * q; if (u < 0 || u > 1) continue;
        const rx = sy * ez - sz * ey, ry = sz * ex - sx * ez, rz = sx * ey - sy * ex, v = (dx * rx + dy * ry + dz * rz) * q; if (v < 0 || u + v > 1) continue; const t = (fx * rx + fy * ry + fz * rz) * q; if (t > 1e-4 && t < best) { best = t; at = k; }
      }
    }
    if (at < 0) return null; hitT.t = best; hitT.i = at; return hitT;
  }
  function facing(geo, k, out) { const { P, ix } = tree(geo), v = (w, q) => q.fromBufferAttribute(P, ix ? ix.getX(k * 3 + w) : k * 3 + w); v(0, _a); v(1, _b).sub(_a); v(2, _c).sub(_a); return out.crossVectors(_b, _c).normalize(); }

  // ---------------------------------------------------------------- cars
  // by the name its maker gave it, in whatever language; and for the one car in four that names no glass, what can be seen through: a window up high, a lamp's cover down low
  const LAMP = /head.?light|tail.?light|lamp|lights?(\b|_|\d|$)|phare|feux|focos|clignot|blinker|\blens/i, named = (q, up) => { const nm = (q && q.name) || ''; if (/^headlight_|^taillight_/i.test(nm)) return 'lamp'; if (/glass|windows?(\b|_|\.|\d|$)|windshield|windscreen|vitre|glace|ventana|fenster|vidro|transluc/i.test(nm)) return up > 0.52 ? 'glass' : 'lamp'; if (/tire|tyre|rubber|pneu/i.test(nm)) return 'rubber'; if (LAMP.test(nm)) return 'lamp';
    if (q && q.transparent && q.opacity > 0.02 && !/decal|sticker|logo|badge|plate|shadow|grill/i.test(nm)) return up > 0.52 ? 'glass' : 'lamp'; return /plastic|bumper|grill|black|leather|carpet|fabric|textile|seat|interior|cabin|dash/i.test(nm) ? 'plastic' : 'metal'; };
  const skin = m => { if (m.skin) return m.skin; let L = m.shell && m.shell.length ? [...m.shell, ...(m.detail || [])] : []; if (!L.length) (m.body && m.body.children.length ? m.body : m.g).traverse(o => { const u = o.userData; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !u.far && !u.proxy && !u.shade && !u.lo && !u.tuning && o.geometry.attributes.position && o !== m.beam && o.material && o.material.visible !== false && !(o.material.blending === THREE.AdditiveBlending)) L.push(o); }); L = L.filter(o => o.isMesh && !o.userData.shade); if (L.length) m.skin = L; return L; };
  function car(v, O, D, max) {
    const m = v.m; if (!m || !m.g || v.removed) return null; const W = m.W || 1.9, H = m.H || 1.5, L = m.L || 4.6, R = Math.hypot(L, W, H) / 2 + 0.4, p = m.g.position, cx = p.x - O.x, cy = p.y + H / 2 - O.y, cz = p.z - O.z, k = cx * D.x + cy * D.y + cz * D.z; if (k < -R || k > max + R || cx * cx + cy * cy + cz * cz - k * k > R * R) return null;
    let best = null, end = max; const own = skin(m);
    for (const o of own) { _i.copy(o.matrixWorld).invert(); _o.copy(O).applyMatrix4(_i); { const e = _i.elements; _d.set(D.x * e[0] + D.y * e[4] + D.z * e[8], D.x * e[1] + D.y * e[5] + D.z * e[9], D.x * e[2] + D.y * e[6] + D.z * e[10]); } // (not made one long: t stays in metres)
      const h = meet(o.geometry, _o, _d, end); if (!h) continue; end = h.t; best = { t: h.t, o, i: h.i, part: 'body' }; }
    if (best) { best.what = named(Array.isArray(best.o.material) ? null : best.o.material, (O.y + D.y * best.t - p.y) / H); const M = best.o.matrixWorld.elements; facing(best.o.geometry, best.i, _n); best.n = new V3(_n.x * M[0] + _n.y * M[4] + _n.z * M[8], _n.x * M[1] + _n.y * M[5] + _n.z * M[9], _n.x * M[2] + _n.y * M[6] + _n.z * M[10]).normalize(); if (best.n.dot(D) > 0) best.n.negate(); }
    _i.copy(m.g.matrixWorld).invert(); _o.copy(O).applyMatrix4(_i); _d.copy(D).transformDirection(_i); // the wheels, as the cylinders they are
    if (m.wheels && !m.two) for (const w of m.wheels) { const c = w.piv && w.piv.position; if (!c || !w.piv.visible && m.lvl === 0) continue; const r = m.wr || 0.34, h = 0.11, take = (t, y, z, nx, ny, nz) => { if (t > 1e-4 && t < end) { end = t; best = { t, part: 'wheel', what: nx && Math.hypot(y, z) < r * 0.62 ? 'metal' : 'rubber', n: new V3(nx, ny, nz).transformDirection(m.g.matrixWorld), wheel: w }; } };
      if (Math.abs(_d.x) > 1e-6) { const s = _d.x > 0 ? -1 : 1, t = (c.x + s * h - _o.x) / _d.x, y = _o.y + _d.y * t - c.y, z = _o.z + _d.z * t - c.z; if (y * y + z * z < r * r) take(t, y, z, s, 0, 0); }
      const y = _o.y - c.y, z = _o.z - c.z, A = _d.y * _d.y + _d.z * _d.z, b = y * _d.y + z * _d.z, q = b * b - A * (y * y + z * z - r * r); if (A > 1e-9 && q > 0) { const t = (-b - Math.sqrt(q)) / A; if (Math.abs(_o.x + _d.x * t - c.x) < h) { const Y = y + _d.y * t, Z = z + _d.z * t; take(t, Y, Z, 0, Y / r, Z / r); } } }
    if (!own.length) { let a = 0, b = end, ax = 1, sg = 1; const lo = [-W / 2, 0.15, -L / 2], hi = [W / 2, H, L / 2], oo = [_o.x, _o.y, _o.z], dd = [_d.x, _d.y, _d.z]; for (let i = 0; i < 3; i++) { if (Math.abs(dd[i]) < 1e-9) { if (oo[i] < lo[i] || oo[i] > hi[i]) return best; continue; } const t0 = (lo[i] - oo[i]) / dd[i], t1 = (hi[i] - oo[i]) / dd[i]; if (Math.min(t0, t1) > a) { a = Math.min(t0, t1); ax = i; sg = dd[i] > 0 ? -1 : 1; } b = Math.min(b, Math.max(t0, t1)); } if (a > 0 && a < b) best = { t: a, part: 'body', what: 'metal', n: new V3(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0).transformDirection(m.g.matrixWorld) }; } // no body yet: a box its size
    return best;
  }
  function mark(v, p, n, what, k = 1) { // a sheet of its own for each car that has been hit, 28 holes, the oldest making room
    const m = v.m; if (!m || v.removed || what === 'rubber') return; const on = m.body && m.body.children.length ? m.body : m.g; let S = m.shots; if (!S) { S = m.shots = X.sheet(28); Object.assign(S.mesh.userData, { ownGeo: true, tuning: true }); S.mesh.raycast = () => { }; S.mesh.name = 'shots'; on.add(S.mesh); }
    _i.copy(on.matrixWorld).invert(); _a.copy(p).applyMatrix4(_i); _b.copy(n).transformDirection(_i); const [kind, a, b] = { glass: ['glass', 0.13, 0.22], lamp: ['glass', 0.07, 0.11], plastic: ['asphalt', 0.03, 0.045] }[what] || ['metal', 0.034, 0.05]; const z = 1 / (_c.setFromMatrixScale(on.matrixWorld).x || 1); /* (some bodies are drawn small and scaled up) */ S.add(_a, _b, (a + Math.random() * (b - a)) * (0.6 + 0.4 * k) * z, kind, what === 'plastic' ? 0x3a3a3a : 0xffffff, (what === 'glass' ? 0.004 : 0.003) * z);
  }
  // the side window beside the seat, found on the body itself: from outside, level, where the first thing met is glass (forward first: behind the pillar is the back seat's)
  function window(m, side) { // [x, y, z] from the car's middle; kept in the body's own frame, which leans in the corners
    const key = side > 0 ? 'winL' : 'winR', B = m.body && m.body.children.length ? m.body : null, z = B ? 1 / (B.scale.x || 1) : 1, lean = p => B ? _c.set(...p).multiplyScalar(z).applyMatrix4(B.matrix).toArray() : p; if (m[key]) return lean(m[key]); const W = m.W || 1.9, H = m.H || 1.5, L = m.L || 4.6; if (m.two) return (m[key] = [side * 0.28, H * 0.95, L * 0.12]); if (!skin(m).length) return [side * W * 0.42, H * 0.76, L * 0.02];
    const M = (B || m.g).matrixWorld, at = (x, y, q) => new V3(x, y, q).multiplyScalar(z).applyMatrix4(M), d = new V3(-side, 0, 0).transformDirection(M); let best = null;
    for (const y of [0.76, 0.72, 0.8, 0.68, 0.84]) for (const q of [0.02, 0.05, 0.08, 0.11, -0.01, -0.04]) { if (best) break; const h = car({ m }, at(side * (W / 2 + 1), H * y, L * q), d, 1 + W * 0.5); if (h && h.what === 'glass' && h.part === 'body') best = [side * (W / 2 + 1 - h.t), H * y, L * q]; }
    return lean(m[key] = best || [side * W * 0.42, H * 0.76, L * 0.02]); // (an open car, or glass that isn't told apart: about where it would be)
  }

  // ---------------------------------------------------------------- the room you're in: a level floor and a flat ceiling, as far as they go
  function inside(o, d, max) {
    const R = room(o); if (!R || R.open) return null; const same = R.same, lo = R.lo, hi = R.hi;
    if (d.y < -1e-4) { let f = floorIn(o.x, o.z, o.y - 1.5) ?? lo, t = 0; for (let i = 0; i < 4; i++) { t = (o.y - f) / -d.y; if (t > max) return null; const g = floorIn(o.x + d.x * t, o.z + d.z * t, o.y + d.y * t); if (g === null) return null; if (Math.abs(g - f) < 0.015) break; if (i === 3 || Math.abs(g - f) > 1.2) return null; f = g; } return t > 0 ? { t, n: new V3(0, 1, 0), what: 'floor' } : null; }
    if (d.y > 1e-4 && hi < 1e8) { const t = (hi - o.y) / d.y; if (t > 0 && t < max && same(o.x + d.x * t, o.z + d.z * t, o.y)) return { t, n: new V3(0, -1, 0), what: 'ceiling' }; }
    return null;
  }

  // ---------------------------------------------------------------- what it is made of. hit.solid: 'wood' (a trunk) or 'stone'; hit.fence: { kind, col }; hit.wall: { glass, col, ... } of a building; hit.stuff: said outright (a room's own walls and furniture)
  const lin = hex => { const c = _tint.setHex(hex); return [c.r, c.g, c.b]; }, _tint = new THREE.Color();
  function matter(hit) {
    if (hit.stuff) return { what: hit.stuff, tint: hit.tint !== undefined ? lin(hit.tint) : null }; if (hit.solid) return { what: hit.solid === 'stone' ? 'stone' : 'bark', tint: null };
    const f = hit.fence; if (f) return f.kind === 'wood' ? { what: f.col === 0xf1efe9 ? 'vinyl' : 'wood', tint: null } : { what: 'block', tint: null };
    const b = hit.house; if (b) return b.glass ? { what: 'glass', tint: null } : { what: 'wall', tint: lin(b.col) }; return { what: 'block', tint: null };
  }
  return { car, mark, window, room: inside, matter, stats };
}
