// The bridges (STYLE.md "Roads"): every stretch OpenStreetMap marks as a bridge is a deck (src/world/roadsurface.js
// spans, deckAt), drawn here as Caltrans builds them: a cast-in-place concrete box girder (a thin deck reaching out over
// near-upright sides), a concrete barrier along each edge (on a ramp a low parapet with a steel tube on posts), carried every
// 30 to 40 metres on one to three eight-sided columns that flare into it, no cap beam (never standing in the lanes of the road below: moved along to the median or the shoulder, or left out; laid
// out over the whole bridge, however many pieces the map cuts it into), and a seat-type abutment with wing walls where it
// lands on its approach fill. Measured from the real ones: I-15 over Los Penasquitos Creek (five spans, the longest 33.5 m, one
// deck 52 m wide), the ramps of I-805 at National City, I-805 over Mission Valley, and Caltrans' Bridge Design Memo 9.4 (a
// deck's edge 20 cm thick, 30 at the girder). Their concrete: src/world/bridgeconcrete.js. The asphalt, lines and lanes on top are the road's own
// (index.html paves the deck stretches at the deck's height).
//   const B = buildBridges(THREE, scene, ROADS, { terrainAt, groundAt })   B.count  B.meshes  B.rails ({ pts, h, w }: the barriers)
// A stretch marked 'w' is not a bridge: the road stands on fill held between two retaining walls (beside a lower road, where a bank has no room).
//   B.rails { pts, h, w, lo }: lo, when it is such a wall: its foot; B.posts [x, z, half its width, foot, top]: the columns
//   groundAt(x, z): the ground or road under a deck (index.html heightAt with no hint)
const UP = [0, 1, 0], DOWN = [0, -1, 0], STEP = 3, SHALLOW = 1.5, BARRIER_WALL = 0.86, PARAPET = 0.66, BARRIER_W = 0.38, SPAN = 38, SPAN_LOW = 31, WING = 7;

import { bridgeMaterial } from './bridgeconcrete.js';

export function buildBridges(THREE, scene, R, o) {
  const terrainAt = o.terrainAt, groundAt = o.groundAt, openAt = o.openAt, meshes = []; // openAt(x, z): no barrier along a deck's edge here
  const mat = o.mat || (o.T && o.T.concrete ? bridgeMaterial(THREE, o.T) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }));
  const roads = R.roads, qq = {}, tq = {}, rails = [], posts = [], noses = []; let count = 0; // rails: each barrier's line and heights, for the collision (index.html)
  // the road under a point, if its asphalt or shoulder is there (a bent may not stand on it)
  const onLower = (x, z, ri) => { const q = R.query(x, z, qq); return !!q && q.road !== ri && q.d <= roads[q.road][2] / 2 + R.sw[q.road] + 1.2; };
  // is this end of a piece run on from by more deck? the piece beyond (its number doubled, plus which end of it meets), or -1
  const on = (i, e) => { const sp = R.spans[i], c = R._cont(i, e); if (!sp || c < 0 || (e ? sp[sp.length - 1][1] < R.len[i] - 1 : sp[0][0] > 1)) return -1; const sj = R.spans[c >> 1], v = sj && (c & 1 ? sj[sj.length - 1] : sj[0]); return v && v[2] >= 0 && v[3] !== 'w' && (c & 1 ? v[1] >= R.len[c >> 1] - 1 : v[0] <= 1) ? c : -1; };
  // how much more of the bridge there is past this end
  const high = i => { const v = [0, 0, 0, 0]; along(roads[i][3], R.len[i] / 2, v); const g = groundAt(v[0], v[1]); return g === g && g !== null ? R.profileAt(i, R.len[i] / 2, terrainAt) - g : 0; };
  const more = (i, e, W) => { let L = 0, at = i, end = e; for (let n = 0; n < 40; n++) { const c = on(at, end); if (c < 0 || (c >> 1) === i) break; const j = c >> 1, sj = R.spans[j], v = c & 1 ? sj[sj.length - 1] : sj[0]; L += v[1] - v[0]; if (W) W.h = Math.max(W.h, high(j)); at = j; end = 1 - (c & 1); if (sj.length > 1) break; } return L; };
  for (let ri = 0; ri < Math.min(roads.length, o.upTo ?? 1e9); ri++) { // (upTo: an outer tile's own streets, not the neighbours')
    const sp = R.spans && R.spans[ri]; if (!sp || sp[0][2] < 0) continue; // (a tunnel)
    const r = roads[ri], p = r[3], w2 = r[2] / 2, edge = w2 + R.sw[ri] + 0.45;
    for (const [s0, s1, , kind] of sp) { const wall = kind === 'w';
      const tall = { h: 0 }, before = !wall && s0 <= 1 ? more(ri, 0, tall) : 0, after = !wall && s1 >= R.len[ri] - 1 ? more(ri, 1, tall) : 0; if (!wall) { const v = [0, 0, 0, 0]; along(p, (s0 + s1) / 2, v); const g = groundAt(v[0], v[1]); if (g === g && g !== null) tall.h = Math.max(tall.h, R.profileAt(ri, (s0 + s1) / 2, terrainAt) - g); }
      const DEPTH = tall.h > 9 ? 2 : SHALLOW, tube = r[1] <= 1 && r[2] <= 10.5 && !wall, BARRIER_H = tube ? PARAPET : BARRIER_WALL; // (a long high bridge has the deeper girder; over a road the room was reckoned with the shallow one)
      const P = [], Nn = [], C = [], I = [], K = []; let kind0 = 0, top = null; // kind0: what is being drawn (bridgeconcrete.js); top: the height its rain runs from
      const tone = 0.93 + 0.07 * Math.sin(ri * 3.7 + s0); // (each bridge a slightly different pour)
      // a face, wound to face out (toward out, a direction): one-sided, so drawn once and seen from where it should be
      const quad = (a, b, c, d, col, out) => { const k = P.length / 3; for (const v of [a, b, c, d]) { P.push(v[0], v[1], v[2]); C.push(col[0] * tone, col[1] * tone, col[2] * tone); K.push(kind0, top === null ? 0 : typeof top === 'number' ? Math.max(0, top - v[1]) : Math.max(0, (v === a || v === b ? top[0] : top[1]) - v[1])); }
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
        for (let i = 0; i < 4; i++) Nn.push(nx, ny, nz); if (flip) I.push(k, k + 2, k + 1, k, k + 3, k + 2); else I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const box = (cx, cy, cz, ax, az, hw, hh, hd, col) => { // a box centred at (cx, cy, cz), its long axis (ax, az) half hd, across half hw, half height hh
        const bx = -az, bz = ax, v = (i, j, k) => [cx + ax * hd * i + bx * hw * j, cy + hh * k, cz + az * hd * i + bz * hw * j];
        quad(v(-1, -1, 1), v(-1, 1, 1), v(1, 1, 1), v(1, -1, 1), col, [0, 1, 0]); // (the top is under the deck or the ground: no bottom)
        quad(v(-1, -1, -1), v(-1, -1, 1), v(1, -1, 1), v(1, -1, -1), col, [-bx, 0, -bz]); quad(v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), v(-1, 1, -1), col, [bx, 0, bz]);
        quad(v(1, -1, -1), v(1, -1, 1), v(1, 1, 1), v(1, 1, -1), col, [ax, 0, az]); quad(v(-1, 1, -1), v(-1, 1, 1), v(-1, -1, 1), v(-1, -1, -1), col, [-ax, 0, -az]); };
      // the centre line every STEP: point, way, deck height
      const S = [], o4 = [0, 0, 0, 0];
      const ns = Math.max(1, Math.ceil((s1 - s0) / STEP)); // (evenly, both ends included)
      for (let k = 0; k <= ns; k++) { const t = s0 + (s1 - s0) * k / ns; along(p, t, o4); const h = R.profileAt(ri, t, terrainAt); if (h === h) S.push([o4[0], o4[1], o4[2], o4[3], h, t, 1]); }
      if (S.length < 2) continue;
      // where the deck runs on into the next piece of it at an angle, both ends are cut on the line halfway between their
      // ways (a mitre, the offsets stretched to keep the width): squared off, the outside of the bend gaped open
      for (const e of [0, 1]) { const v = e ? S[S.length - 1] : S[0]; if (e ? s1 < R.len[ri] - 1 : s0 > 1) continue;
        const c = R._cont(ri, e); if (c < 0) continue; const j = c >> 1, ej = c & 1, sj = R.spans[j]; if (!sj || !(ej ? sj[sj.length - 1][1] >= R.len[j] - 1 : sj[0][0] <= 1)) continue;
        along(roads[j][3], ej ? R.len[j] : 0, o4); const f = e !== ej ? 1 : -1, tx = v[2] + o4[2] * f, tz = v[3] + o4[3] * f, tl = Math.hypot(tx, tz); if (!(tl > 0.2)) continue;
        const cs = (v[2] * tx + v[3] * tz) / tl; v[2] = tx / tl; v[3] = tz / tl; v[6] = 1 / Math.max(0.5, cs); }
      const CON = [0.6, 0.585, 0.55], SOF = [0.5, 0.49, 0.47], BAR = [0.66, 0.65, 0.615], over = Math.min(1.7, edge * 0.3), root = over + (DEPTH - 0.3) * 0.12; // (the deck's overhang; the girder's side leans in under it)
      // each side at each point: its own edge, or, where the deck beside (the other carriageway's) meets it at the same
      // height, the line halfway between the two (one deck, wall to wall, with one barrier down the middle: the lower
      // numbered road draws it)
      const nx0 = R._cont(ri, 0) >> 1, nx1 = R._cont(ri, 1) >> 1; // (the pieces it runs on into: ahead of it, not beside it)
      // (a slot of up to three metres between two decks is closed the same way: nobody leaves a gap that size open over a road)
      const side = S.map(v => [1, -1].map(sg => { for (const far of wall ? [0.4] : [0.4, 1.5, 2.7, 3.7]) { const u = sg * (edge + far), x = v[0] - v[3] * u, z = v[1] + v[2] * u;
        for (const j of R.dlist.get(R.dcellAt(x, z)) || []) { if (j === ri || j === nx0 || j === nx1 || !R.deckOf(j, x, z, null, tq, true)) continue;
          if (!(tq.s > 0.05 && tq.s < R.len[j] - 0.05)) continue; // (past its end: its deck isn't there, only the reach round it)
          const hj = R.profileAt(j, tq.s, terrainAt); if (!(Math.abs(hj - v[4]) < 1.0)) continue;
          const out = ((tq.cx - x) * -v[3] + (tq.cz - z) * v[2]) * sg > 0, dist = edge + far + (out ? tq.d : -tq.d), wj = roads[j][2] / 2 + R.sw[j] + 0.45, mid = dist > edge + wj ? edge + (dist - edge - wj) / 2 : dist / 2; // (halfway over the slot, or halfway between the two lines)
          if (dist < edge * 0.5) continue; return [Math.max(w2 * 0.5, Math.min(edge + 2, mid)), j]; } }
        if (wall) return [edge, -1]; const k = sg > 0 ? 0 : 1, own = R.deckEdge(ri, v[5], k, terrainAt) - 0.45; return own < edge && R.deckEdge(ri, v[5], k + 2, terrainAt) < 0.25 ? [own + 0.45, ri] : [Math.min(edge, own), -1]; })); // (level with the lanes beside it: one road there, no barrier between)
      for (const k of [0, 1]) for (let i = 0; i < side.length; i++) { if (side[i][k][1] >= 0) continue; const a = i > 0 ? side[i - 1][k] : null, b = i + 1 < side.length ? side[i + 1][k] : null, c = i + 2 < side.length ? side[i + 2][k] : null, d = i > 1 ? side[i - 2][k] : null, q = !a || !b ? (a || b) : a[1] >= 0 && (b[1] >= 0 || (c && c[1] >= 0)) ? a : null, w = q && q[1] >= 0 ? q : !a && c && c[1] >= 0 ? c : !b && d && d[1] >= 0 ? d : null; if (w) side[i][k] = w.slice(); } // (a point or two missed at a joint: as beside it)
      // how far down each side's face goes: a girder's depth, or, a wall, into the ground at its foot
      const foot = S.map(v => [1, -1].map(sg => { if (!wall) return -DEPTH; let g = 1e9; for (const u of [edge + 0.3, edge + 1.5, edge + 3]) { const y = groundAt(v[0] - v[3] * sg * u, v[1] + v[2] * sg * u); if (y === y && y !== null) g = Math.min(g, y); } return g < 1e8 ? Math.min(-0.5, g - v[4] - 0.5) : -DEPTH; }));
      const run = [[], []], flush = k => { const R0 = run[k]; if (R0.length >= 2) rails.push({ pts: R0.flatMap(q => [q[0], q[1]]), h: R0.map(q => q[2]), w: R0[0][3], lo: wall ? Math.min(...R0.map(q => q[4])) : undefined }); run[k] = []; };
      for (let i = 0; i < S.length - 1; i++) {
        const a = S[i], b = S[i + 1], an = [-a[3] * a[6], a[2] * a[6]], bn = [-b[3] * b[6], b[2] * b[6]];
        const A = (u, dy) => [a[0] + an[0] * u, a[4] + dy, a[1] + an[1] * u], B = (u, dy) => [b[0] + bn[0] * u, b[4] + dy, b[1] + bn[1] * u];
        const ea = [side[i][0][0], side[i][1][0]], eb = [side[i + 1][0][0], side[i + 1][1][0]];
        kind0 = 5; top = null; quad(A(ea[0], -0.04), A(-ea[1], -0.04), B(-eb[1], -0.04), B(eb[0], -0.04), [0.58, 0.57, 0.55], UP); // the deck top under the asphalt: concrete shoulders
        const inA = [0, 1].map(k => side[i][k][1] < 0 ? ea[k] - root : ea[k]), inB = [0, 1].map(k => side[i + 1][k][1] < 0 ? eb[k] - root : eb[k]);
        kind0 = 4; if (!wall) quad(A(-inA[1], -DEPTH), A(inA[0], -DEPTH), B(inB[0], -DEPTH), B(-inB[1], -DEPTH), SOF, DOWN); // the soffit
        for (const k of [0, 1]) { const sg = k ? -1 : 1, ja = side[i][k][1], jb = side[i + 1][k][1];
          const OUT = [an[0] * sg, 0, an[1] * sg], IN = [-an[0] * sg, 0.4, -an[1] * sg];
          if (ja < 0 && jb < 0) { const EA = ea[k], EB = eb[k]; // its own edge: fascia, and the barrier on top of it
            if (wall) { kind0 = 1; top = [a[4], b[4]]; quad(A(sg * EA, foot[i][k]), A(sg * EA, 0.0), B(sg * EB, 0.0), B(sg * EB, foot[i + 1][k]), CON, OUT); }
            else { kind0 = 0; top = [a[4], b[4]]; quad(A(sg * EA, -0.2), A(sg * EA, 0.0), B(sg * EB, 0.0), B(sg * EB, -0.2), CON, OUT); kind0 = 4; quad(A(sg * (EA - over), -0.3), A(sg * EA, -0.2), B(sg * EB, -0.2), B(sg * (EB - over), -0.3), SOF, DOWN);
              kind0 = 0; top = [a[4] - 0.3, b[4] - 0.3]; quad(A(sg * inA[k], -DEPTH), A(sg * (EA - over), -0.3), B(sg * (EB - over), -0.3), B(sg * inB[k], -DEPTH), CON, [OUT[0], -0.3, OUT[2]]); }
            if (openAt && openAt((a[0] + b[0] + (an[0] * EA + bn[0] * EB) * sg) / 2, (a[1] + b[1] + (an[1] * EA + bn[1] * EB) * sg) / 2)) { flush(k); continue; } // (a curb to step off at: no barrier along it)
            kind0 = 3; top = [a[4] + BARRIER_H, b[4] + BARRIER_H];
            const e0 = -BARRIER_W * 1.3, e1 = 0, et = -BARRIER_W * 0.6; // (in from the edge)
            quad(A(sg * (EA + e0), -0.02), A(sg * (EA + et), BARRIER_H), B(sg * (EB + et), BARRIER_H), B(sg * (EB + e0), -0.02), BAR, IN); // its traffic face (sloped, the Caltrans type 60)
            quad(A(sg * (EA + et), BARRIER_H), A(sg * (EA + e1), BARRIER_H), B(sg * (EB + e1), BARRIER_H), B(sg * (EB + et), BARRIER_H), BAR, UP); // its top
            quad(A(sg * (EA + e1), BARRIER_H), A(sg * (EA + e1), 0), B(sg * (EB + e1), 0), B(sg * (EB + e1), BARRIER_H), BAR, OUT); // its back, flush with the fascia
            if (tube) { const y = PARAPET, T = [0.62, 0.63, 0.64], ut = -0.17; kind0 = 8; top = null; // the steel tube, on a post every step
              quad(A(sg * (EA + ut + 0.06), y + 0.3), A(sg * (EA + ut + 0.06), y + 0.42), B(sg * (EB + ut + 0.06), y + 0.42), B(sg * (EB + ut + 0.06), y + 0.3), T, OUT); quad(A(sg * (EA + ut - 0.06), y + 0.3), A(sg * (EA + ut - 0.06), y + 0.42), B(sg * (EB + ut - 0.06), y + 0.42), B(sg * (EB + ut - 0.06), y + 0.3), T, [-OUT[0], 0, -OUT[2]]);
              quad(A(sg * (EA + ut - 0.06), y + 0.42), A(sg * (EA + ut + 0.06), y + 0.42), B(sg * (EB + ut + 0.06), y + 0.42), B(sg * (EB + ut - 0.06), y + 0.42), T, UP); quad(A(sg * (EA + ut - 0.06), y + 0.3), A(sg * (EA + ut + 0.06), y + 0.3), B(sg * (EB + ut + 0.06), y + 0.3), B(sg * (EB + ut - 0.06), y + 0.3), T, DOWN);
              const q = A(sg * (EA + ut), y + 0.15); box(q[0], q[1], q[2], a[2], a[3], 0.05, 0.16, 0.06, T); }
            const u = EA - BARRIER_W * 0.65, uB = EB - BARRIER_W * 0.65; if (!run[k].length || run[k][0][3] !== BARRIER_W * 1.3) { flush(k); run[k].push([a[0] + an[0] * sg * u, a[1] + an[1] * sg * u, a[4], BARRIER_W * 1.3, a[4] + foot[i][k]]); }
            run[k].push([b[0] + bn[0] * sg * uB, b[1] + bn[1] * sg * uB, b[4], BARRIER_W * 1.3, b[4] + foot[i + 1][k]]);
          } else if (ri < Math.max(ja, jb)) { // the median barrier, both faces sloped, on the line between the two
            const ma = ea[k], mb = eb[k], M = 0.3, T = 0.12; kind0 = 3; top = [a[4] + BARRIER_H, b[4] + BARRIER_H];
            quad(A(sg * (ma - M), -0.02), A(sg * (ma - T), BARRIER_H), B(sg * (mb - T), BARRIER_H), B(sg * (mb - M), -0.02), BAR, IN);
            quad(A(sg * (ma - T), BARRIER_H), A(sg * (ma + T), BARRIER_H), B(sg * (mb + T), BARRIER_H), B(sg * (mb - T), BARRIER_H), BAR, UP);
            quad(A(sg * (ma + T), BARRIER_H), A(sg * (ma + M), -0.02), B(sg * (mb + M), -0.02), B(sg * (mb + T), BARRIER_H), BAR, [OUT[0], 0.4, OUT[2]]);
            for (const e of [0, 1]) if (i === (e ? S.length - 2 : 0) && on(ri, e) < 0) { const Q = e ? B : A, m = e ? mb : ma, v = e ? b : a, f = e ? 1 : -1, w = [v[2] * f, 0, v[3] * f]; quad(Q(sg * (m - M), -0.3), Q(sg * (m - T), BARRIER_H), Q(sg * (m + T), BARRIER_H), Q(sg * (m + M), -0.3), BAR, w); const q = Q(sg * m, 0); noses.push([q[0], q[1], q[2], w[0], w[2]]); } // its bare end: a crash cushion stands before it (freeway.js)
            if (!run[k].length || run[k][0][3] !== 2 * M) { flush(k); run[k].push([a[0] + an[0] * sg * ma, a[1] + an[1] * sg * ma, a[4], 2 * M]); }
            run[k].push([b[0] + bn[0] * sg * mb, b[1] + bn[1] * sg * mb, b[4], 2 * M]);
          } else flush(k);
        }
      }
      flush(0); flush(1);
      // columns, evenly over the whole bridge (its pieces agree on where: counted from both ends alike), straight into the girder: no cap beam shows
      if (!wall) { const L = before + s1 - s0 + after, nb = L < 30 ? 0 : Math.max(1, Math.round(L / (tall.h > 9 ? SPAN : SPAN_LOW)) - 1), one = edge <= 6.6, ncol = one ? 1 : edge <= 12 ? 2 : 3, ux = c => one ? 0 : (c / (ncol - 1) - 0.5) * 2 * (edge - root - 2);
        for (let k = 1; k <= nb; k++) { const s2 = s0 - before + L * k / (nb + 1); if (s2 < s0 || s2 >= s1) continue; let s = s2, ok = false;
          for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const t = s2 + d; if (t < s0 + (before ? 0 : 7) || t > s1 - (after ? 0 : 7)) continue; along(p, t, o4);
            let clear = true; for (let c = 0; c < ncol; c++) if (onLower(o4[0] - o4[3] * ux(c), o4[1] + o4[2] * ux(c), ri)) { clear = false; break; }
            if (clear) { s = t; ok = true; break; } }
          if (!ok) continue;
          along(p, s, o4); const h = R.profileAt(ri, s, terrainAt), x = o4[0], z = o4[1], tx = o4[2], tz = o4[3], nx = -tz, nz = tx, capBot = h - DEPTH;
          for (let c = 0; c < ncol; c++) { const u = ux(c), cx = x + nx * u, cz = z + nz * u, g = groundAt(cx, cz); if (!(g === g) || g === null || capBot - g < 0.8) continue;
            // eight sides, a rib down the middle of the two broad ones; near the top it opens out sideways in a curve, to nearly twice as wide under a single column's deck
            const H = capBot - g, hw = one ? Math.min(1.25, 0.8 + H * 0.03) : Math.min(1.05, 0.62 + H * 0.025), hd = one ? hw * 0.8 : hw * 0.92, ch = hw * 0.32, rib = hw * 0.26, wide = Math.min(one ? 0.95 * hw : 0.45 * hw, edge - root - 0.3 - Math.abs(u) - hw), fl = Math.min(H * 0.45, 4.6);
            const ring = (y, t) => { const w = hw + Math.max(0, wide) * t ** 2.3, f = (e, n) => [cx + tx * e + nx * n, y, cz + tz * e + nz * n], P = 0.07; return [f(hd, -(w - ch)), f(hd, -rib - 0.05), f(hd + P, -rib), f(hd + P, rib), f(hd, rib + 0.05), f(hd, w - ch), f(hd - ch, w), f(ch - hd, w), f(-hd, w - ch), f(-hd, rib + 0.05), f(-hd - P, rib), f(-hd - P, -rib), f(-hd, -rib - 0.05), f(-hd, -(w - ch)), f(ch - hd, -w), f(hd - ch, -w)]; };
            const paint = Math.min(H * 0.4, 2.1), lv = [[g - 0.6, 0, 7], [g + paint, 0, 2], [capBot - fl, 0, 2], [capBot - fl * 0.62, 0.38, 2], [capBot - fl * 0.36, 0.64, 2], [capBot - fl * 0.16, 0.84, 2], [capBot + 0.03, 1, 2]].filter((q, i, A) => i === 0 || q[0] > A[i - 1][0] + 0.02), rg = lv.map(q => ring(q[0], q[1])); top = capBot;
            for (let i = 0; i + 1 < rg.length; i++) { kind0 = lv[i][2]; for (let e = 0; e < 16; e++) { const n = (e + 1) % 16, A = rg[i][e], B = rg[i][n]; quad(A, rg[i + 1][e], rg[i + 1][n], B, CON, [(A[0] + B[0]) / 2 - cx, 0, (A[2] + B[2]) / 2 - cz]); } }
            posts.push([cx, cz, Math.max(hw, hd), g, capBot]); }
          if (L > 150 && k % 4 === 1 && s + 7 < s1) { along(p, s + 6.5, o4); const hh = R.profileAt(ri, s + 6.5, terrainAt), bx = -o4[3], bz = o4[2], at = (u, dy) => [o4[0] + bx * u, hh + dy, o4[1] + bz * u], D = [0.09, 0.085, 0.08]; kind0 = 5; top = null; // the hinge: a joint right across the girder
            for (const sg of [1, -1]) { const a = at(sg * (edge + 0.012), 0), b = at(sg * (edge + 0.012), -0.2), c = at(sg * (edge - over + 0.012), -0.3), d = at(sg * (edge - root + 0.012), -DEPTH), w = 0.035, sh = (q, f) => [q[0] + o4[2] * f, q[1], q[2] + o4[3] * f], O = [bx * sg, 0, bz * sg]; quad(sh(a, -w), sh(b, -w), sh(b, w), sh(a, w), D, O); quad(sh(c, -w), sh(d, -w), sh(d, w), sh(c, w), D, O); }
            const a = at(edge - root, -DEPTH - 0.01), b = at(root - edge, -DEPTH - 0.01), w = 0.035; quad([a[0] - o4[2] * w, a[1], a[2] - o4[3] * w], [b[0] - o4[2] * w, b[1], b[2] - o4[3] * w], [b[0] + o4[2] * w, b[1], b[2] + o4[3] * w], [a[0] + o4[2] * w, a[1], a[2] + o4[3] * w], D, DOWN); } } }
      // abutments: a seat wall from under the deck down into the ground at each end, and from its corners two walls back along the road, the barrier on top of them, that hold the fill
      for (const end of [0, 1]) { if (on(ri, end) >= 0) continue; const e = end ? S[S.length - 1] : S[0], f = foot[end ? S.length - 1 : 0], away = end ? 1 : -1, tx = e[2] * away, tz = e[3] * away, nx = -e[3], nz = e[2]; let g = groundAt(e[0] - tx * 1.2, e[1] - tz * 1.2); if (wall) g = e[4] + Math.min(f[0], f[1]); if (!(g === g) || g === null) continue; g = Math.min(g, e[4] - DEPTH);
        kind0 = wall ? 1 : 0; top = e[4]; { const y1 = e[4] - 0.12, y0 = g - 0.6, [[u0], [u1]] = side[end ? S.length - 1 : 0], u = (u0 - u1) / 2; box(e[0] + nx * u, (y0 + y1) / 2, e[1] + nz * u, nx, nz, 0.55, (y1 - y0) / 2, (u0 + u1) / 2, CON); } // (as wide as its own deck: it used to stand up in the lane of the carriageway beside it)
        const c = R._cont(ri, end), nxt = c < 0 ? -1 : c >> 1, wBeyond = nxt < 0 ? 0 : roads[nxt][2] / 2 + R.sw[nxt];
        for (const k of [0, 1]) { const sg = k ? -1 : 1, u = sg * (edge - 0.28), at = q => [e[0] + tx * q + nx * u, e[1] + tz * q + nz * u]; if (side[end ? S.length - 1 : 0][k][1] >= 0 || wBeyond > edge + 0.6) continue;
          let twin = false; for (const q of [1, 5]) for (const w of [1.2, 2.6, 4]) { const b = at(q), x = b[0] + nx * sg * w, z = b[1] + nz * sg * w, n = R.query(x, z, qq); if (n && n.road !== ri && n.road !== nxt && n.d < roads[n.road][2] / 2 + R.sw[n.road] && Math.abs(R.profileAt(n.road, n.s ?? 0, terrainAt) - e[4]) < 1.6) twin = true; } if (twin) continue; // (the other carriageway beside it: a median, not an edge)
          let len = WING; for (const q of [1.5, 3, 5, 7]) { const [x, z] = at(q), n = R.query(x, z, qq); if (n && n.road !== ri && n.road !== nxt && n.d < roads[n.road][2] / 2 + R.sw[n.road] + 0.5) { const hn = R.profileAt(n.road, n.s ?? 0, terrainAt); if (!(Math.abs(hn - e[4]) > 2.5)) { len = q - 1.5; break; } } } if (len < 1.4) continue;
          const [x0, z0] = at(0), [x1, z1] = at(len), sl = away * ((S.length > 1 ? (end ? S[S.length - 1][4] - S[S.length - 2][4] : S[1][4] - S[0][4]) / Math.max(0.1, end ? S[S.length - 1][5] - S[S.length - 2][5] : S[1][5] - S[0][5]) : 0)), h1 = e[4] + sl * len; let lo = Math.min(g, e[4] - 1); for (const q of [0, len]) { const [x, z] = at(q), y = groundAt(x + nx * sg * 1.6, z + nz * sg * 1.6); if (y === y && y !== null) lo = Math.min(lo, y); } lo = Math.max(lo, e[4] - 9) - 0.6;
          const wq = (a, b, col, out) => quad([x0 + a[0] * nx, a[1] + e[4], z0 + a[0] * nz], [x0 + b[0] * nx, b[1] + e[4], z0 + b[0] * nz], [x1 + b[0] * nx, b[1] + h1, z1 + b[0] * nz], [x1 + a[0] * nx, a[1] + h1, z1 + a[0] * nz], col, out), o = sg * 0.28, OUT = [nx * sg, 0, nz * sg], IN = [-nx * sg, 0.4, -nz * sg];
          kind0 = 0; top = [e[4], h1]; quad([x0 + nx * o, lo, z0 + nz * o], [x0 + nx * o, e[4], z0 + nz * o], [x1 + nx * o, h1, z1 + nz * o], [x1 + nx * o, Math.min(h1, lo + Math.max(0, e[4] - lo) * 0.55), z1 + nz * o], CON, OUT); // (its foot steps up with the bank)
          kind0 = 3; top = [e[4] + BARRIER_H, h1 + BARRIER_H]; wq([-sg * 0.22, -0.3], [sg * 0.05, BARRIER_H], BAR, IN); wq([sg * 0.05, BARRIER_H], [o, BARRIER_H], BAR, UP); wq([o, BARRIER_H], [o, 0], BAR, OUT); // its barrier, and its end
          kind0 = 0; top = h1 + BARRIER_H; quad([x1 - nx * sg * 0.22, h1 - 0.3, z1 - nz * sg * 0.22], [x1 + nx * sg * 0.05, h1 + BARRIER_H, z1 + nz * sg * 0.05], [x1 + nx * o, h1 + BARRIER_H, z1 + nz * o], [x1 + nx * o, h1 - 0.3, z1 + nz * o], BAR, [tx, 0, tz]);
          rails.push({ pts: [x0, z0, x1, z1], h: [e[4], h1], w: BARRIER_W * 1.3 }); } }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('bk', new THREE.Float32BufferAttribute(K, 2)); geo.setIndex(I); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.name = 'bridge'; m.castShadow = m.receiveShadow = true; scene.add(m); meshes.push(m); count++;
    }
  }
  return { count, meshes, rails, posts, noses, mat }; // noses: where a median barrier begins or ends in the open, and which way it looks
}

// the point s metres along polyline p into out [x, z, tx, tz]
function along(p, s, out) {
  let acc = 0;
  for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz); if (!(l > 0)) continue;
    if (acc + l >= s || k === p.length - 4) { const f = Math.max(0, Math.min(1, (s - acc) / l)); out[0] = p[k] + dx * f; out[1] = p[k + 1] + dz * f; out[2] = dx / l; out[3] = dz / l; return out; }
    acc += l; }
  out[0] = p[0]; out[1] = p[1]; out[2] = 1; out[3] = 0; return out;
}
