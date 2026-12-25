// The bridges (STYLE.md "Roads"): every stretch OpenStreetMap marks as a bridge is a deck (src/world/roadsurface.js
// spans, deckAt), drawn here as Caltrans builds them: a cast-in-place concrete box girder, its fascia a plain face a
// metre and a half deep, a concrete barrier along each edge, the deck carried on bents of round columns under a cap beam
// (never standing in the lanes of the road below: moved along to the median or the shoulder, or left out), and a
// seat-type abutment where it lands on its approach fill. The asphalt, lines and lanes on top are the road's own
// (index.html paves the deck stretches at the deck's height).
//   const B = buildBridges(THREE, scene, ROADS, { terrainAt, groundAt })   B.count  B.meshes  B.rails ({ pts, h, w }: the barriers)
//   groundAt(x, z): the ground or road under a deck (index.html heightAt with no hint)
const STEP = 3, DEPTH = 1.5, BARRIER_H = 0.86, BARRIER_W = 0.38, COL_R = 0.65, CAP_H = 1.0, BENT_EVERY = 26;

export function buildBridges(THREE, scene, R, o) {
  const terrainAt = o.terrainAt, groundAt = o.groundAt, meshes = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const roads = R.roads, qq = {}, tq = {}, rails = []; let count = 0; // rails: each barrier's line and heights, for the collision (index.html)
  // the road under a point, if its asphalt or shoulder is there (a bent may not stand on it)
  const onLower = (x, z, ri) => { const q = R.query(x, z, qq); return !!q && q.road !== ri && q.d <= roads[q.road][2] / 2 + R.sw[q.road] + 1.2; };
  for (let ri = 0; ri < roads.length; ri++) {
    const sp = R.spans && R.spans[ri]; if (!sp) continue;
    const r = roads[ri], p = r[3], w2 = r[2] / 2, edge = w2 + R.sw[ri] + 0.45;
    for (const [s0, s1] of sp) {
      const P = [], Nn = [], C = [], I = [];
      const tone = 0.93 + 0.07 * Math.sin(ri * 3.7 + s0); // (each bridge a slightly different pour)
      const quad = (a, b, c, d, col) => { const k = P.length / 3; for (const v of [a, b, c, d]) { P.push(v[0], v[1], v[2]); C.push(col[0] * tone, col[1] * tone, col[2] * tone); }
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        for (let i = 0; i < 4; i++) Nn.push(nx, ny, nz); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const box = (cx, cy, cz, ax, az, hw, hh, hd, col) => { // a box centred at (cx, cy, cz), its long axis (ax, az) half hd, across half hw, half height hh
        const bx = -az, bz = ax, v = (i, j, k) => [cx + ax * hd * i + bx * hw * j, cy + hh * k, cz + az * hd * i + bz * hw * j];
        quad(v(-1, -1, 1), v(-1, 1, 1), v(1, 1, 1), v(1, -1, 1), col); quad(v(-1, 1, -1), v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), col);
        quad(v(-1, -1, -1), v(-1, -1, 1), v(1, -1, 1), v(1, -1, -1), col); quad(v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), v(-1, 1, -1), col);
        quad(v(1, -1, -1), v(1, -1, 1), v(1, 1, 1), v(1, 1, -1), col); quad(v(-1, 1, -1), v(-1, 1, 1), v(-1, -1, 1), v(-1, -1, -1), col); };
      // the centre line every STEP: point, way, deck height
      const S = [], o4 = [0, 0, 0, 0];
      const ns = Math.max(1, Math.ceil((s1 - s0) / STEP)); // (evenly, both ends included)
      for (let k = 0; k <= ns; k++) { const t = s0 + (s1 - s0) * k / ns; along(p, t, o4); const h = R.profileAt(ri, t, terrainAt); if (h === h) S.push([o4[0], o4[1], o4[2], o4[3], h, t]); }
      if (S.length < 2) continue;
      const CON = [0.74, 0.72, 0.68], SOF = [0.52, 0.51, 0.49], BAR = [0.8, 0.79, 0.75];
      // each side at each point: its own edge, or, where the deck beside (the other carriageway's) meets it at the same
      // height, the line halfway between the two (one deck, wall to wall, with one barrier down the middle: the lower
      // numbered road draws it)
      const side = S.map(v => [1, -1].map(sg => { const u = sg * (edge + 0.4), x = v[0] - v[3] * u, z = v[1] + v[2] * u;
        for (const j of R.dlist.get(R.dcellAt(x, z)) || []) { if (j === ri || !R.deckOf(j, x, z, null, tq, true)) continue;
          const hj = R.profileAt(j, tq.s, terrainAt); if (!(Math.abs(hj - v[4]) < 1.0)) continue;
          const out = ((tq.cx - x) * -v[3] + (tq.cz - z) * v[2]) * sg > 0, dist = edge + 0.4 + (out ? tq.d : -tq.d);
          return [Math.max(w2 * 0.5, Math.min(edge, dist / 2)), j]; }
        return [edge, -1]; }));
      const run = [[], []], flush = k => { const R0 = run[k]; if (R0.length >= 2) rails.push({ pts: R0.flatMap(q => [q[0], q[1]]), h: R0.map(q => q[2]), w: R0[0][3] }); run[k] = []; };
      for (let i = 0; i < S.length - 1; i++) {
        const a = S[i], b = S[i + 1], an = [-a[3], a[2]], bn = [-b[3], b[2]];
        const A = (u, dy) => [a[0] + an[0] * u, a[4] + dy, a[1] + an[1] * u], B = (u, dy) => [b[0] + bn[0] * u, b[4] + dy, b[1] + bn[1] * u];
        const ea = [side[i][0][0], side[i][1][0]], eb = [side[i + 1][0][0], side[i + 1][1][0]];
        quad(A(ea[0], -0.04), A(-ea[1], -0.04), B(-eb[1], -0.04), B(eb[0], -0.04), [0.58, 0.57, 0.55]); // the deck top under the asphalt: concrete shoulders
        quad(A(-ea[1], -DEPTH), A(ea[0], -DEPTH), B(eb[0], -DEPTH), B(-eb[1], -DEPTH), SOF); // the soffit
        for (const k of [0, 1]) { const sg = k ? -1 : 1, ja = side[i][k][1], jb = side[i + 1][k][1];
          if (ja < 0 && jb < 0) { // its own edge: fascia, and the barrier on top of it
            quad(A(sg * edge, -DEPTH), A(sg * edge, 0.0), B(sg * edge, 0.0), B(sg * edge, -DEPTH), CON);
            const e0 = edge - BARRIER_W * 1.3, e1 = edge, et = edge - BARRIER_W * 0.6;
            quad(A(sg * e0, -0.02), A(sg * et, BARRIER_H), B(sg * et, BARRIER_H), B(sg * e0, -0.02), BAR); // its traffic face (sloped, the Caltrans type 60)
            quad(A(sg * et, BARRIER_H), A(sg * e1, BARRIER_H), B(sg * e1, BARRIER_H), B(sg * et, BARRIER_H), BAR); // its top
            quad(A(sg * e1, BARRIER_H), A(sg * e1, 0), B(sg * e1, 0), B(sg * e1, BARRIER_H), BAR); // its back, flush with the fascia
            const u = edge - BARRIER_W * 0.65; if (!run[k].length || run[k][0][3] !== BARRIER_W * 1.3) { flush(k); run[k].push([a[0] + an[0] * sg * u, a[1] + an[1] * sg * u, a[4], BARRIER_W * 1.3]); }
            run[k].push([b[0] + bn[0] * sg * u, b[1] + bn[1] * sg * u, b[4], BARRIER_W * 1.3]);
          } else if (ri < Math.max(ja, jb)) { // the median barrier, both faces sloped, on the line between the two
            const ma = ea[k], mb = eb[k], M = 0.3, T = 0.12;
            quad([...A(sg * (ma - M), -0.02)], A(sg * (ma - T), BARRIER_H), B(sg * (mb - T), BARRIER_H), B(sg * (mb - M), -0.02), BAR);
            quad(A(sg * (ma - T), BARRIER_H), A(sg * (ma + T), BARRIER_H), B(sg * (mb + T), BARRIER_H), B(sg * (mb - T), BARRIER_H), BAR);
            quad(A(sg * (ma + T), BARRIER_H), A(sg * (ma + M), -0.02), B(sg * (mb + M), -0.02), B(sg * (mb + T), BARRIER_H), BAR);
            if (!run[k].length || run[k][0][3] !== 2 * M) { flush(k); run[k].push([a[0] + an[0] * sg * ma, a[1] + an[1] * sg * ma, a[4], 2 * M]); }
            run[k].push([b[0] + bn[0] * sg * mb, b[1] + bn[1] * sg * mb, b[4], 2 * M]);
          } else flush(k);
        }
      }
      flush(0); flush(1);
      // bents: a cap beam and two to four columns, every BENT_EVERY metres where the deck stands clear of the ground
      const L = s1 - s0, nb = Math.max(0, Math.round(L / BENT_EVERY) - 1);
      for (let k = 1; k <= nb; k++) {
        let s = s0 + L * k / (nb + 1), ok = false;
        for (const d of [0, 3, -3, 6, -6, 9, -9]) { const t = s + d; if (t < s0 + 6 || t > s1 - 6) continue; along(p, t, o4);
          let clear = true; for (const u of [-w2 * 0.6, 0, w2 * 0.6]) if (onLower(o4[0] - o4[3] * u, o4[1] + o4[2] * u, ri)) { clear = false; break; }
          if (clear) { s = t; ok = true; break; } }
        if (!ok) continue;
        along(p, s, o4); const h = R.profileAt(ri, s, terrainAt), x = o4[0], z = o4[1], tx = o4[2], tz = o4[3], nx = -tz, nz = tx;
        const capTop = h - DEPTH, capBot = capTop - CAP_H, ncol = edge > 9 ? 4 : edge > 5 ? 3 : 2; let lowest = capBot;
        for (let c = 0; c < ncol; c++) { const u = (c / (ncol - 1) - 0.5) * 2 * (edge - 1.6), cx = x + nx * u, cz = z + nz * u, g = groundAt(cx, cz);
          if (!(g === g) || capBot - g < 0.8) continue; lowest = Math.min(lowest, g);
          const hh = (capBot - g) / 2 + 0.3; box(cx, g + hh - 0.3, cz, tx, tz, COL_R, hh, COL_R, CON); } // (square-ish columns: an octagon's look at this size for a fraction of the faces)
        if (lowest < capBot - 0.5) box(x, capBot + CAP_H / 2, z, nx, nz, 0.75, CAP_H / 2, edge - 0.6, CON); // the cap beam across under the girder
      }
      // abutments: a seat wall from under the deck down to the ground at each end, where the deck stands over it
      for (const end of [0, 1]) { const e = end ? S[S.length - 1] : S[0], g = groundAt(e[0], e[1]); if (!(g === g) || e[4] - DEPTH - g < 0.6) continue;
        if (end ? s1 >= R.len[ri] - 1 : s0 <= 1) { const c = R._cont(ri, end), j = c >> 1, sj = c >= 0 && R.spans[j]; // (the next piece is deck too: a joint, not an end)
          if (sj && ((c & 1) ? sj[sj.length - 1][1] >= R.len[j] - 1 : sj[0][0] <= 1)) continue; }
        const hh = (e[4] - DEPTH - g) / 2 + 0.4; box(e[0] - e[2] * (end ? -0.6 : 0.6), g + hh - 0.4, e[1] - e[3] * (end ? -0.6 : 0.6), -e[3], e[2], 0.6, hh, edge + 0.3, CON); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.name = 'bridge'; m.castShadow = m.receiveShadow = true; scene.add(m); meshes.push(m); count++;
    }
  }
  mat.side = THREE.DoubleSide; // (the faces above are wound by hand on one side; both sides lit the same is the simplest fix)
  return { count, meshes, rails };
}

// the point s metres along polyline p into out [x, z, tx, tz]
function along(p, s, out) {
  let acc = 0;
  for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (!(l > 0)) continue;
    if (acc + l >= s || k === p.length - 4) { const f = Math.max(0, Math.min(1, (s - acc) / l)); out[0] = p[k] + dx * f; out[1] = p[k + 1] + dz * f; out[2] = dx / l; out[3] = dz / l; return out; }
    acc += l; }
  out[0] = p[0]; out[1] = p[1]; out[2] = 1; out[3] = 0; return out;
}
