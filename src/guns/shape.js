// The machine shop the guns come out of (src/guns/models.js): plates and bars with every edge broken, turned parts, lofted
// grips and stocks, bent bows. Each face knows what it is made of and each corner how exposed it is, so the finish can wear
// where something rubs (src/guns/finish.js), and the whole gun is kept once more as
// a small block of cells, from which the finish works out what stands close to what.
//   const S = createShop(THREE, { hi })      hi: false for guns seen from a few metres (fewer sides, no rim loops)
//   const B = S.bench()                      B.on('blued', { rub, dirt, pat })   what the next pieces are made of
//     B.prism(axis, pts, t0, t1, { b, r, holes, m })   pts seen along the axis: 'x' [z, y], 'y' [x, z], 'z' [x, y]; a third number is that corner's radius
//     B.loft(rings, { e })   B.turn([[z, r, c]...], { x, y, seg, rf })   B.bow(path, w, t, { r })   B.pipe(path, r)
//     B.patch(cell, p, u, v)   a flat piece carrying engraving
//     B.skin(nu, nv, f, { pats })   a curved sheet: f(u, v), 0..1 each, -> [x, y, z, exposure]
//     B.lens(y, z, r, dir, bulge)   a glass across the bore, looking along dir
//   B.shape(id, only)   -> a geometry: position, normal, uv, aM, aP
// Metres. +Z the muzzle, +X the left side, +Y up.
export function createShop(THREE, { hi = true } = {}) {
  const RIM = 0.0022, TAU = Math.PI * 2, bad = []; // bad: what went wrong while building (tools/guns/gunsoft.mjs --check reads it)
  const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
  // an outline with its corners cut or rounded: [[u, v, exposure]...], counter-clockwise, with points a rim's width in from each corner
  function outline(pts, r0, rim = hi, hole = false) {
    const src = area(pts) < 0 ? pts.slice().reverse() : pts, n = src.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = src[i], a = src[(i + n - 1) % n], b = src[(i + 1) % n], ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la < 1e-7 || lb < 1e-7) continue;
      const cr = -(ax * by - ay * bx) / (la * lb), dt = (ax * bx + ay * by) / (la * lb), turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, dt))), convex = cr > 0 !== hole; if (turn < 0.05) { out.push([p[0], p[1], 0]); continue; }
      const want = p[2] ?? r0, th = Math.tan(turn / 2), r = Math.min(want * th, la * 0.48, lb * 0.48), e = convex ? turn > 0.5 ? want > 0.006 ? 0.45 : 1 : 0.4 : 0; // how far along each side the corner reaches
      if (r < 5e-6) { out.push([p[0], p[1], e]); continue; }
      const A = [p[0] + ax / la * r, p[1] + ay / la * r], C = [p[0] + bx / lb * r, p[1] + by / lb * r], k = want > 0.0016 ? Math.max(1, Math.min(hi ? 7 : 3, Math.ceil(turn / (hi ? 0.3 : 0.7)))) : 1;
      if (rim && e && la > r * 2 + RIM * 3) out.push([p[0] + ax / la * (r + RIM), p[1] + ay / la * (r + RIM), 0]);
      for (let q = 0; q <= k; q++) { const t = q / k, w = 1 - t; out.push([w * w * A[0] + 2 * w * t * p[0] + t * t * C[0], w * w * A[1] + 2 * w * t * p[1] + t * t * C[1], e]); }
      if (rim && e && lb > r * 2 + RIM * 3) out.push([p[0] + bx / lb * (r + RIM), p[1] + by / lb * (r + RIM), 0]);
    }
    return out;
  }
  // every corner moved in by d; null when the shape is too small for it
  function inset(p, d) {
    const n = p.length, out = [];
    for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], q = p[i], b = p[(i + 1) % n]; let x1 = q[0] - a[0], y1 = q[1] - a[1], x2 = b[0] - q[0], y2 = b[1] - q[1]; const l1 = Math.hypot(x1, y1) || 1, l2 = Math.hypot(x2, y2) || 1; x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2; const k = d / Math.max(0.35, 1 + x1 * x2 + y1 * y2); out.push([q[0] - (y1 + y2) * k, q[1] + (x1 + x2) * k, 0]); }
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = out[i], e = out[(i + 1) % n]; if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) < -1e-12) return null; } // a side turned round: folded over itself
    return Math.sign(area(out)) === Math.sign(area(p)) && Math.abs(area(out)) > Math.abs(area(p)) * 0.12 ? out : null;
  }
  const V2 = p => new THREE.Vector2(p[0], p[1]);

  function bench() {
    const P = [], E = [], F = [], UV = []; let M = 'steel', rub = 0.3, dirt = 0, pat = 0, solid = 0, mx = null, flip = false; // P: 9 numbers a triangle, E: 3, F: [material, rub, dirt, pattern, solid] a triangle
    const X = p => { if (!mx) return p; const e = mx.elements, [x, y, z] = p; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
    const tri = (a, b, c, ea = 0, eb = 0, ec = 0, ta, tb, tc) => { a = X(a); b = X(b); c = X(c); if (flip) { [b, c] = [c, b]; [eb, ec] = [ec, eb]; [tb, tc] = [tc, tb]; } P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); E.push(ea, eb, ec); F.push(M, rub, dirt, pat, solid); if (ta) UV.push(ta[0], ta[1], tb[0], tb[1], tc[0], tc[1]); else UV.push(0, 0, 0, 0, 0, 0); };
    const quad = (a, b, c, d, ea, eb, ec, ed) => { tri(a, b, c, ea, eb, ec); tri(a, c, d, ea, ec, ed); };
    const B = {
      hi, get n() { return E.length / 3; },
      on(m, o = {}) { M = m; rub = o.rub ?? 0.3; dirt = o.dirt ?? 0; pat = o.pat ?? 0; return B; },
      // the pieces made in fn stand where the matrix says
      at(m4, fn) { const k = mx, f = flip; mx = k ? k.clone().multiply(m4) : m4; flip = mx.determinant() < 0; fn(B); mx = k; flip = f; return B; },
      both(fn) { fn(1); fn(-1); return B; },
      mirror(fn) { fn(B); return B.at(new THREE.Matrix4().makeScale(-1, 1, 1), fn); },
      prism(axis, pts, t0, t1, { b = 0.0006, r = b, holes = [], caps = 3, m } = {}) {
        const keep = M; if (m) M = m; solid++; if (t1 < t0) [t0, t1] = [t1, t0]; b = Math.min(b, (t1 - t0) * 0.4);
        const at = axis === 'x' ? (p, t) => [t, p[1], p[0]] : axis === 'y' ? (p, t) => [p[0], t, p[1]] : (p, t) => [p[0], p[1], t], fw = axis !== 'z', f0 = flip; if (fw) flip = !flip;
        const loops = [outline(pts, r), ...holes.map(h => outline(h, Math.min(r, 0.0006), hi, true).reverse())], top = [], bot = []; let rim = RIM;
        // a thin frame: its broken edges and the lines beside them stay on their own side of the bar, or the hole would be filled in
        if (holes.length) { let gap = 1e9; loops.forEach((A, i) => loops.forEach((Z, j) => { if (i !== j) for (const p of A) for (let k = 0; k < Z.length; k++) { const a = Z[k], c = Z[(k + 1) % Z.length], x = c[0] - a[0], y = c[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); gap = Math.min(gap, Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t)); } })); b = Math.min(b, gap * 0.3); rim = Math.min(RIM, gap * 0.42 - b); }
        for (let li = 0; li < loops.length; li++) {
          const R = loops[li], n = R.length, C = b > 0 ? inset(R, b) || R : R, len = t1 - t0 - 2 * b, z = [t0 + b, t1 - b], ez = [caps & 1 ? 0.95 : 0, caps & 2 ? 0.95 : 0]; if (hi && len > RIM * 3.5) { z.splice(1, 0, t0 + b + RIM, t1 - b - RIM); ez.splice(1, 0, 0, 0); }
          for (let k = 0; k + 1 < z.length; k++) for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n]; quad(at(p, z[k]), at(q, z[k]), at(q, z[k + 1]), at(p, z[k + 1]), Math.max(p[2], ez[k]), Math.max(q[2], ez[k]), Math.max(q[2], ez[k + 1]), Math.max(p[2], ez[k + 1])); }
          if (b > 0) for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = 1; if (caps & 1) quad(at(C[i], t0), at(C[j], t0), at(R[j], t0 + b), at(R[i], t0 + b), e, e, e, e); if (caps & 2) quad(at(R[i], t1 - b), at(R[j], t1 - b), at(C[j], t1), at(C[i], t1), e, e, e, e); }
          let I = hi && rim > 0.0002 ? inset(C, rim) : null; const e0 = I ? 0.9 : 0.12; if (I) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (caps & 1) quad(at(I[i], t0), at(I[j], t0), at(C[j], t0), at(C[i], t0), 0, 0, e0, e0); if (caps & 2) quad(at(C[i], t1), at(C[j], t1), at(I[j], t1), at(I[i], t1), e0, e0, 0, 0); }
          top.push(I || C); bot.push(I ? 0 : e0);
        }
        const flat = top.flat(), ex = top.flatMap((l, i) => l.map(() => bot[i])), T = THREE.ShapeUtils.triangulateShape(top[0].map(V2), top.slice(1).map(h => h.map(V2)));
        if (holes.length) { const want = top.reduce((v, l, i) => v + Math.abs(area(l)) * (i ? -1 : 1), 0), got = T.reduce((v, t) => v + Math.abs(area(t.map(i => flat[i]))), 0); if (Math.abs(got - want) > want * 0.02) bad.push(`a hole filled in: ${(got * 1e6).toFixed(0)} mm2 of face where ${(want * 1e6).toFixed(0)} belong`); }
        for (const [a, c, d] of T) { const s = (flat[c][0] - flat[a][0]) * (flat[d][1] - flat[a][1]) - (flat[c][1] - flat[a][1]) * (flat[d][0] - flat[a][0]); const [u, v, w] = s > 0 ? [a, c, d] : [a, d, c]; if (caps & 2) tri(at(flat[u], t1), at(flat[v], t1), at(flat[w], t1), ex[u], ex[v], ex[w]); if (caps & 1) tri(at(flat[u], t0), at(flat[w], t0), at(flat[v], t0), ex[u], ex[w], ex[v]); }
        flip = f0; M = keep; return B;
      },
      box(w, h, d, x, y, z, o = {}) { return B.prism('z', [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], z - d / 2, z + d / 2, o); },
      // rings of points [x, y, z, exposure], each the same length, counter-clockwise seen from the end they run toward; ends closed
      loft(rings, { caps = 3, e = null, closed = true, pats = null } = {}) { // pats(band, side): another pattern there
        solid++; const pat0 = pat; const n = rings[0].length, ee = (k, p) => Math.max(p[3] || 0, e ? e[k] : 0), m = closed ? n : n - 1;
        for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < m; i++) { const j = (i + 1) % n, a = rings[k][i], b = rings[k][j], c = rings[k + 1][j], d = rings[k + 1][i]; if (pats) pat = pats(k, i) ?? pat0; quad(a, b, c, d, ee(k, a), ee(k, b), ee(k + 1, c), ee(k + 1, d)); }
        pat = pat0; for (const [on, R, s, k] of [[caps & 1, rings[0], -1, 0], [caps & 2, rings[rings.length - 1], 1, rings.length - 1]]) { if (!on) continue; const c = [0, 0, 0]; for (const p of R) for (let q = 0; q < 3; q++) c[q] += p[q] / n; for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; if (s > 0) tri(c, a, b, 0, ee(k, a), ee(k, b)); else tri(c, b, a, 0, ee(k, b), ee(k, a)); } }
        return B;
      },
      skin(nu, nv, f, { pats = null } = {}) { solid++; const pat0 = pat, G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = G[j * (nu + 1) + i], b = G[j * (nu + 1) + i + 1], c = G[(j + 1) * (nu + 1) + i + 1], d = G[(j + 1) * (nu + 1) + i]; if (pats) pat = pats((i + 0.5) / nu, (j + 0.5) / nv) ?? pat0; quad(a, b, c, d, a[3] || 0, b[3] || 0, c[3] || 0, d[3] || 0); } pat = pat0; return B; },
      // turned about the line x, y along z: [z, r, chamfer]. rf(angle, z): how much of r is left there (flutes, knurls)
      turn(prof, { x = 0, y = 0, seg = 26, c = 0.0005, rf = null, open = 0, axis = 'z' } = {}) {
        solid++; const n = hi ? seg : Math.max(8, Math.round(seg * 0.5)), L = []; const K = prof.length;
        for (let i = 0; i < K; i++) { const [z, r, ch = c] = prof[i], a = prof[i - 1] || [z, 0], b = prof[i + 1] || [z, 0], ax = a[0] - z, ay = a[1] - r, bx = b[0] - z, by = b[1] - r, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la < 1e-7 || lb < 1e-7) { L.push([z, r, 0]); continue; }
          const cr = (ax * by - ay * bx) / (la * lb), sharp = Math.abs(cr) > 0.3, q = Math.min(ch, la * 0.45, lb * 0.45); if (!sharp || q < 1e-5) { L.push([z, r, sharp && cr > 0 ? 1 : 0]); continue; } const e = cr > 0 ? 1 : 0; // (cr > 0: it sticks out)
          if (hi && e && la > q * 2 + RIM * 2.5) L.push([z + ax / la * (q + RIM), r + ay / la * (q + RIM), 0]); L.push([z + ax / la * q, r + ay / la * q, e], [z + bx / lb * q, r + by / lb * q, e]); if (hi && e && lb > q * 2 + RIM * 2.5) L.push([z + bx / lb * (q + RIM), r + by / lb * (q + RIM), 0]); }
        const pt = (q, i) => { const a = i / n * TAU, r = q[1] * (rf ? rf(a, q[0]) : 1), u = Math.cos(a) * r, v = Math.sin(a) * r; return axis === 'z' ? [x + u, y + v, q[0]] : axis === 'x' ? [q[0], y + u, x + v] : [y + v, q[0], x + u]; }; // axis x: x, y are its z and y; axis y: its z and x
        if (!(open & 1)) L.unshift([L[0][0], 0, 0]); if (!(open & 2)) L.push([L[L.length - 1][0], 0, 0]);
        for (let k = 0; k + 1 < L.length; k++) { const p = L[k], q = L[k + 1]; for (let i = 0; i < n; i++) { const a = pt(p, i), b = pt(p, i + 1), c = pt(q, i + 1), d = pt(q, i); if (p[1] < 1e-7) tri(a, c, d, p[2], q[2], q[2]); else if (q[1] < 1e-7) tri(a, b, c, p[2], p[2], q[2]); else quad(a, b, c, d, p[2], p[2], q[2], q[2]); } }
        return B;
      },
      // a strip w wide (x) and t thick bent along a path [[z, y, thickness]...] in the plane of the gun
      bow(path, w, t, { r = 0.0008, x = 0, ws = null } = {}) {
        const n = path.length, rings = []; for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, nz = -dy / l, ny = dz / l, T = (path[i][2] ?? t) / 2, W = (ws ? ws[i] : w) / 2, q = Math.min(r, T * 0.8, W * 0.8);
          const s = [[-W + q, -T, 1], [W - q, -T, 1], [W, -T + q, 1], [W, T - q, 1], [W - q, T, 1], [-W + q, T, 1], [-W, T - q, 1], [-W, -T + q, 1]]; rings.push(s.map(([u, v, e]) => [x + u, path[i][1] + ny * v, path[i][0] + nz * v, e * 0.8])); }
        return B.loft(rings);
      },
      pipe(path, r, seg = 10, { e = 0 } = {}) { // round bar through 3D points
        const n = path.length, N = hi ? seg : Math.max(5, seg >> 1), rings = [], v = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map(q => q / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let up = null;
        for (let i = 0; i < n; i++) { const t = v(path[Math.max(0, i - 1)], path[Math.min(n - 1, i + 1)]); if (!up) up = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const s = v([0, 0, 0], x(up, t)), u = x(t, s); up = u; const R = path[i][3] ?? r; rings.push(Array.from({ length: N }, (_, k) => { const a = k / N * TAU, c = Math.cos(a) * R, d = Math.sin(a) * R; return [0, 1, 2].map(q => path[i][q] + s[q] * c + u[q] * d).concat(e); })); }
        return B.loft(rings);
      },
      ball(r, x, y, z, { sy = 1, n = 14 } = {}) { const k = hi ? n : n >> 1, p = []; for (let i = 1; i < k; i++) { const a = -Math.PI / 2 + i / k * Math.PI; p.push([z + Math.sin(a) * r, Math.cos(a) * r, 0]); } return B.at(new THREE.Matrix4().makeTranslation(x, y, 0).multiply(new THREE.Matrix4().makeScale(1, sy, 1)), () => B.turn(p, { seg: n * 2, c: 0 })); },
      // a pin or a screw head let into a side: s the side it looks to (1: left), slot: 0 plain, 1 slotted, 2 a hex socket
      pin(z, y, x, r, s = 1, slot = 0, m = 'pin') { const k = M, R = [rub, dirt, pat]; M = m; pat = 0; solid++;
        const q = s > 0 ? [[x - 0.004, r], [x + 0.0005, r, 0.0004]] : [[-x - 0.0005, r, 0.0004], [-x + 0.004, r]]; B.turn(q, { axis: 'x', x: z, y, seg: 14, c: 0.0003 });
        if (slot === 1) { M = 'hole'; B.box(0.0012, r * 1.7, 0.0011, s * (x + 0.0001), y, z, { b: 0 }); } if (slot === 2) { M = 'hole'; B.turn(s > 0 ? [[x, r * 0.55], [x + 0.0007, r * 0.55]] : [[-x - 0.0007, r * 0.55], [-x, r * 0.55]], { axis: 'x', x: z, y, seg: 6, c: 0 }); } M = k; [rub, dirt, pat] = R; return B; },
      // a piece of a flat with something cut in it: cell [u0, v0, u1, v1] of the engraving sheet, p its lower left corner, u and v its sides
      patch(cell, p, u, v) { if (!hi) return B; const k = pat; pat = 6; solid++; const q = (a, b) => p.map((c, i) => c + u[i] * a + v[i] * b), T = (a, b) => [cell[0] + (cell[2] - cell[0]) * a, cell[1] + (cell[3] - cell[1]) * b]; tri(q(0, 0), q(1, 0), q(1, 1), 0, 0, 0, T(0, 0), T(1, 0), T(1, 1)); tri(q(0, 0), q(1, 1), q(0, 1), 0, 0, 0, T(0, 0), T(1, 1), T(0, 1)); pat = k; return B; },
      // a lens: a dome across x, y with its own coordinates (-1..1 across it), looking along dir; the finish draws the tube behind it
      lens(y, z, r, dir = 1, bulge = 0.08) { const k = pat, n = hi ? 36 : 14, K = hi ? 5 : 2; pat = 9; solid++; const at = (i, a) => { const u = i / K, t = a / n * TAU, c = Math.cos(t) * u, d = Math.sin(t) * u; return [[c * r, y + d * r, z + dir * bulge * r * (1 - u * u)], [c, d]]; }; for (let i = 0; i < K; i++) for (let a = 0; a < n; a++) { const [A, Ta] = at(i, a), [D, Td] = at(i, a + 1), [Bq, Tb] = at(i + 1, a), [E2, Te] = at(i + 1, a + 1); if (dir > 0) { tri(A, Bq, E2, 0, 0, 0, Ta, Tb, Te); if (i) tri(A, E2, D, 0, 0, 0, Ta, Te, Td); } else { tri(A, E2, Bq, 0, 0, 0, Ta, Te, Tb); if (i) tri(A, D, E2, 0, 0, 0, Ta, Td, Te); } } pat = k; return B; },
      get data() { return { P, E, F, UV }; },
      // the finished piece. A corner shared by faces that meet at less than 50 degrees is shaded round, the bigger face counting for more,
      // so a narrow chamfer turns the light from one flat to the next. id(material) -> its number
      shape(id, only = null) {
        const nt = E.length / 3, fn = new Float32Array(nt * 3), fa = new Float32Array(nt), H = new Map(), key = (x, y, z, s) => Math.round(x * 2e5) * 73856093 ^ Math.round(y * 2e5) * 19349663 ^ Math.round(z * 2e5) * 83492791 ^ s * 2654435761;
        for (let t = 0; t < nt; t++) { const i = t * 9, ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z); fa[t] = l; if (l > 0) { fn[t * 3] = x / l; fn[t * 3 + 1] = y / l; fn[t * 3 + 2] = z / l; }
          for (let k = 0; k < 3; k++) { const h = key(P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2], F[t * 5 + 4]); const L = H.get(h); if (L) L.push(t); else H.set(h, [t]); } }
        const pos = [], nor = [], uv = [], aM = [], aP = [], idx = [], D = new Map(), cos = 0.62; let tris = 0;
        for (let t = 0; t < nt; t++) { if (fa[t] < 1e-14) continue; const m = F[t * 5]; if (only && m !== only) continue; tris++; const i = t * 9, nx = fn[t * 3], ny = fn[t * 3 + 1], nz = fn[t * 3 + 2];
          for (let k = 0; k < 3; k++) { const x = P[i + k * 3], y = P[i + k * 3 + 1], z = P[i + k * 3 + 2]; let X = 0, Y = 0, Z = 0; for (const q of H.get(key(x, y, z, F[t * 5 + 4]))) { const a = fn[q * 3], b = fn[q * 3 + 1], c = fn[q * 3 + 2]; if (a * nx + b * ny + c * nz > cos) { X += a * fa[q]; Y += b * fa[q]; Z += c * fa[q]; } } const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
            const e = Math.round(E[t * 3 + k] * 255), h = `${Math.round(x * 2e5)},${Math.round(y * 2e5)},${Math.round(z * 2e5)},${Math.round(X * 60)},${Math.round(Y * 60)},${Math.round(Z * 60)},${e},${F[t * 5]},${F[t * 5 + 3]},${UV[t * 6 + k * 2].toFixed(4)}`; let v = D.get(h);
            if (v === undefined) { v = pos.length / 3; D.set(h, v); pos.push(x, y, z); nor.push(X, Y, Z); uv.push(UV[t * 6 + k * 2], UV[t * 6 + k * 2 + 1]); aM.push(id(m), e, 255, Math.round(F[t * 5 + 1] * 255)); aP.push((F[t * 5 + 4] * 37) & 255, F[t * 5 + 3], Math.round(F[t * 5 + 2] * 255), 0); } idx.push(v); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
        g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(aM), 4, true)); g.setAttribute('aP', new THREE.BufferAttribute(new Uint8Array(aP), 4, true)); g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.userData.tris = tris; return g;
      },
      get materials() { const s = new Set(); for (let i = 0; i < F.length; i += 5) s.add(F[i]); return [...s]; },
    };
    return B;
  }
  // The gun as a small block of cells, 255 where it is solid: the finish looks through it for what shades what (src/guns/finish.js), and tools/guns/combos.mjs for what runs into what.
  // surface(P): the cells one piece's faces pass through, on a grid all pieces share. fill([{ s, z }...]): pieces put together (z: moved along the gun), and whatever the outside can't reach filled.
  const CELL = 0.0025;
  function surface(P, cell = CELL) {
    const lo = [1e9, 1e9, 1e9], up = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > up[k]) up[k] = P[i]; } const at = lo.map(v => Math.floor(v / cell)), n = up.map((v, k) => Math.floor(v / cell) - at[k] + 1), [a, b] = n, G = new Uint8Array(n[0] * n[1] * n[2]);
    for (let i = 0; i < P.length; i += 9) { const e = Math.max(Math.hypot(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]), Math.hypot(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]), Math.hypot(P[i + 6] - P[i + 3], P[i + 7] - P[i + 4], P[i + 8] - P[i + 5])), m = Math.max(1, Math.ceil(e / (cell * 0.8)));
      for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, w = 1 - s - t; G[(Math.floor((P[i + 2] * w + P[i + 5] * s + P[i + 8] * t) / cell) - at[2]) * a * b + (Math.floor((P[i + 1] * w + P[i + 4] * s + P[i + 7] * t) / cell) - at[1]) * a + Math.floor((P[i] * w + P[i + 3] * s + P[i + 6] * t) / cell) - at[0]] = 1; } } return { at, n, G, cell };
  }
  function fill(list) {
    const cell = list[0].s.cell, lo = [1e9, 1e9, 1e9], up = [-1e9, -1e9, -1e9], dz = list.map(q => Math.round((q.z || 0) / cell)); list.forEach(({ s }, i) => { for (let k = 0; k < 3; k++) { const a = s.at[k] + (k === 2 ? dz[i] : 0); lo[k] = Math.min(lo[k], a); up[k] = Math.max(up[k], a + s.n[k]); } }); for (let k = 0; k < 3; k++) lo[k] -= 4; const n = lo.map((l, k) => Math.ceil((up[k] - l + 4) / 8) * 8), [a, b, c] = n, G = new Uint8Array(a * b * c);
    list.forEach(({ s }, i) => { const [u, v, w] = s.n, ox = s.at[0] - lo[0], oy = s.at[1] - lo[1], oz = s.at[2] + dz[i] - lo[2]; let q = 0; for (let z = 0; z < w; z++) for (let y = 0; y < v; y++) { const o = (z + oz) * a * b + (y + oy) * a + ox; for (let x = 0; x < u; x++) if (s.G[q++]) G[o + x] = 255; } });
    const Q = new Int32Array(a * b * c); let h = 0, t = 1; G[0] = 1; const ab = a * b; while (h < t) { const i = Q[h++], x = i % a, y = (i / a | 0) % b, z = i / ab | 0; if (x && !G[i - 1]) { G[i - 1] = 1; Q[t++] = i - 1; } if (x < a - 1 && !G[i + 1]) { G[i + 1] = 1; Q[t++] = i + 1; } if (y && !G[i - a]) { G[i - a] = 1; Q[t++] = i - a; } if (y < b - 1 && !G[i + a]) { G[i + a] = 1; Q[t++] = i + a; } if (z && !G[i - ab]) { G[i - ab] = 1; Q[t++] = i - ab; } if (z < c - 1 && !G[i + ab]) { G[i + ab] = 1; Q[t++] = i + ab; } }
    for (let i = 0; i < G.length; i++) G[i] = G[i] === 1 ? 0 : 255; return { data: G, n, lo: lo.map(v => v * cell), at: lo, cell };
  }
  return { bench, surface, fill, outline, inset, hi, bad };
}
