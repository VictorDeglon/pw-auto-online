// The route on the map and the minimap: the quickest way there that you may drive. It keeps to one-way streets, makes no turn
// the signs forbid (data/roads.json), turns round only at a junction or a dead end, counts each street's speed limit and the time a
// turn takes, and sets off the way you're already going. A search runs over (edge, direction) pairs, so a turn can be ruled out.
//   const G = createGps({ edges, nodeEdges, NX, nearestEdge, arrivalDir, mvOf, banned(ei, n, ej), noTurn: Map })
//   G.route(x0, z0, x1, z1, hx, hz) -> { pts: [x, z, ...], len, time, legal } or null   (hx, hz): the way you're going, 0 0 if standing
//   G.along(route, x, z) -> metres off the route; drops the part already driven from route.pts
const V = [27, 18, 16, 14, 11, 8, 4.5], MPH = 0.447 * 0.92, VMAX = 30, TURN = { S: 0, R: 3, L: 6, U: 30 };
export function createGps({ edges, nodeEdges, NX, nearestEdge, arrivalDir, mvOf, banned, noTurn }) {
  const speed = e => e.mph ? Math.min(VMAX, e.mph * MPH) : V[e.t] ?? 5, endOf = (e, dir) => dir > 0 ? e.b : e.a;
  function push(h, f, s) { h.push([f, s]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
  function pop(h) { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; }
  // rules: 2 all of them, 1 the turn bans off, 0 one-way streets off too (better a line than none)
  function search(A, B, hx, hz, rules) {
    const gs = new Map(), came = new Map(), ref = new Map(), done = new Set(), heap = [], EA = edges[A.e], EB = edges[B.e], GOAL = -1; let best = Infinity, goalFrom = null, goalDir = 0;
    const h = s => { const n = endOf(edges[s >> 1], s & 1 ? -1 : 1); return Math.hypot(NX[n * 2] - B.x, NX[n * 2 + 1] - B.z) / VMAX; };
    const part = dir => (dir > 0 ? B.d : EB.len - B.d) / speed(EB), dirs = e => e.ow && rules > 0 ? [1] : [1, -1];
    for (const dir of dirs(EA)) { const against = hx || hz ? (hx * A.tx + hz * A.tz) * dir < -0.2 : false, g = against ? TURN.U : 0, s = A.e * 2 + (dir > 0 ? 0 : 1);
      if (A.e === B.e && (B.d - A.d) * dir >= 0) { const c = g + Math.abs(B.d - A.d) / speed(EA); if (c < best) { best = c; goalFrom = null; goalDir = dir; } }
      const c = g + (dir > 0 ? EA.len - A.d : A.d) / speed(EA); gs.set(s, c); ref.set(s, s); push(heap, c + h(s), s); }
    let it = 0;
    while (heap.length && it++ < 90000) {
      const [f, s] = pop(heap); if (f >= best) break; if (done.has(s)) continue; done.add(s);
      const ei = s >> 1, e = edges[ei], n = endOf(e, s & 1 ? -1 : 1), list = nodeEdges[n], g = gs.get(s), r = ref.get(s), re = edges[r >> 1], rn = endOf(re, r & 1 ? -1 : 1), [rx, rz] = arrivalDir(re, rn), deg = list.length;
      for (const ej of list) { const e2 = edges[ej]; if (!e2) continue;
        for (const dir of e2.a === e2.b ? [1, -1] : [e2.a === n ? 1 : -1]) { if (e2.ow && dir < 0 && rules > 0) continue; const back = ej === ei; if (back && deg === 2) continue; // (no turning round in the middle of a street)
          if (rules > 1 && banned(ei, n, ej)) continue; let c = g;
          if (back) c += deg === 1 ? 8 : TURN.U; else if (deg > 2) { const [ax, az] = arrivalDir(e2, n), mv = mvOf(rx, rz, -ax, -az); if (rules > 1 && r !== s && mv !== 'S' && !e2.inI && (noTurn.get((r >> 1) * 2 + (r & 1 ? 0 : 1)) || '').includes(mv)) continue; if (!e2.inI) c += TURN[mv]; }
          const t = ej * 2 + (dir > 0 ? 0 : 1); if (ej === B.e) { const q = c + part(dir); if (q < best) { best = q; goalFrom = s; goalDir = dir; } }
          c += e2.len / speed(e2); if (c < (gs.get(t) ?? Infinity)) { gs.set(t, c); came.set(t, s); ref.set(t, e2.inI ? r : t); push(heap, c + h(t), t); } } }
    }
    if (best === Infinity) return null;
    const chain = []; for (let s = goalFrom; s !== null && s !== undefined; s = came.get(s)) { chain.push(s); if (chain.length > 20000) return null; } chain.reverse();
    const pts = [], add = (x, z) => { const n = pts.length; if (n && Math.hypot(pts[n - 2] - x, pts[n - 1] - z) < 0.05) return; pts.push(x, z); };
    const piece = (e, dir, d0, d1) => { const p = e.pts, m = p.length / 2; if (dir > 0) { for (let k = 0; k < m; k++) if (e.cum[k] > d0 && e.cum[k] < d1) add(p[k * 2], p[k * 2 + 1]); } else for (let k = m - 1; k >= 0; k--) if (e.cum[k] < d0 && e.cum[k] > d1) add(p[k * 2], p[k * 2 + 1]); };
    add(A.x, A.z);
    if (!chain.length) piece(EA, goalDir, A.d, B.d);
    else { chain.forEach((s, k) => { const e = edges[s >> 1], dir = s & 1 ? -1 : 1; piece(e, dir, k ? (dir > 0 ? -1 : e.len + 1) : A.d, dir > 0 ? e.len + 1 : -1); }); piece(EB, goalDir, goalDir > 0 ? -1 : EB.len + 1, B.d); }
    add(B.x, B.z); let len = 0; for (let k = 2; k < pts.length; k += 2) len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
    return { pts, len, time: best, legal: rules === 2, edges: chain.map(s => [s >> 1, s & 1 ? -1 : 1]).concat([[B.e, goalDir]]) };
  }
  return {
    route(x0, z0, x1, z1, hx = 0, hz = 0) { const A = nearestEdge(x0, z0, 400), B = nearestEdge(x1, z1, 400); if (!A || !B) return null; return search(A, B, hx, hz, 2) || search(A, B, hx, hz, 1) || search(A, B, hx, hz, 0); },
    along(r, x, z) { const p = r.pts; let bd = Infinity, bk = 0, bx = 0, bz = 0, gone = 0; for (let k = 0; k + 3 < p.length && gone < 300; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / L)), qx = p[k] + dx * t, qz = p[k + 1] + dz * t, d = Math.hypot(qx - x, qz - z); if (d < bd - 0.5) { bd = d; bk = k; bx = qx; bz = qz; } gone += Math.sqrt(L); }
      if (bk > 0 || bd < Infinity) { p.splice(0, bk + 2, bx, bz); } return bd; },
  };
}
