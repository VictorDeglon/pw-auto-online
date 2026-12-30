// Soccer balls dropped over a place, with a real one's physics (src/world/ball.js), against exactly what stops your feet, and every metre they go compared with what is drawn there. Runs in the loaded game (run.mjs --repl, or bench.mjs --hold):
//   const m = await import('/tools/worldcheck/balls.js'); await m.balls([['name', x, z, half = 20], ...], { n: 60 })
// air: it rolled or lay more than 6 cm over the ground drawn; under: that far in it; fell: through the world; ghost: it bounced off something with nothing drawn within 30 cm; through: it went through something drawn; hop: rolling on paving, the ground
// threw it up at more than 0.8 m/s (a ledge, a step in the road); restless: on one spot for three seconds, it never came to lie. n balls, half of them let fall from 3 m, half rolled off at 5 m/s.
import { goTo, reader, hideSoft, soup } from './stand.js';
import { newBall, step, R } from '../../src/world/ball.js';
const r2 = v => Math.round(v * 100) / 100, PX = 384;
export async function balls(spots, { n = 60, seconds = 14, log = () => { }, stay = false } = {}) {
  const G = window.__gtp, A = window.__gtpAudit, W = A.BALLW, rd = reader(G), rows = [];
  try { for (const [name, x, z, half = 20] of spots) {
    if (!stay && await goTo(G, x, z) < 0) { rows.push({ name, late: true }); log(name + ': its ground never came'); continue; }
    if (A.ERO_CLIP) { const e = A.cellAt(x, z); A.ERO_CLIP.update(e[0], e[1]); } const y0 = G.groundAt(x, z), e = 8, a = (G.groundAt(x + e, z) - G.groundAt(x - e, z)) / (2 * e), b = (G.groundAt(x, z + e) - G.groundAt(x, z - e)) / (2 * e), back = hideSoft(G); let see, Q;
    try { see = rd.shoot(G.scene, x, z, half, [a, b, y0 - a * x - b * z + 2.6]); Q = soup(G, x, z, half + 1, back.glass); } finally { back(); }
    const drawn = (X, Z, y) => { const i = Math.round(((X - x) / half + 1) / 2 * PX - 0.5), j = Math.round(((z - Z) / half + 1) / 2 * PX - 0.5); let h = null; for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { if (i + u < 0 || j + v < 0 || i + u >= PX || j + v >= PX) continue; const g = see(i + u, j + v); if (g !== null && (h === null || Math.abs(g - y) < Math.abs(h - y))) h = g; } return h; };
    const row = { name, x, z, n, air: 0, under: 0, fell: 0, ghost: 0, through: 0, hop: 0, restless: 0, far: 0, worst: [] }, said = (k, B, d, w) => { row[k]++; row.worst.push([k, r2(B.x), r2(B.y), r2(B.z), r2(d), w || '']); }; let q = 77 + Math.round(x * 7 + z); const rnd = () => (q = Math.imul(q, 48271) % 2147483647, Math.abs(q) / 2147483647);
    for (let k = 0; k < n; k++) { const X = x + (rnd() * 2 - 1) * (half - 3), Z = z + (rnd() * 2 - 1) * (half - 3), t = rnd() * 6.283, roll = k % 2, g0 = W.floor(X, Z, y0 + a * (X - x) + b * (Z - z) + 1); if (g0 === null) continue; const p = { x: X, y: g0, z: Z }; if (A.collideCircle(p, 0.2, true, g0 + 0.05, 0.02)) continue; row.far++; // (not in a wall to begin with)
      let lx = X, lz = Z, lt = 0; const B = newBall(X, g0 + R + (roll ? 0.01 : 3), Z, roll ? Math.cos(t) * 5 : 0, 0, roll ? Math.sin(t) * 5 : 0), had = new Set(), once = (w, ...m) => { if (had.has(w)) return; had.add(w); said(w, ...m); }; let push = null; const V = { ...W, wall: (c, r, y) => { const X0 = c.x, Z0 = c.z, h = W.wall(c, r, y); if (h) push = [c.x - X0, c.z - Z0, y]; return h; } };
      for (let s = 0; s < seconds * 60 && B.still < 1; s++) { const X0 = B.x, Y0 = B.y, Z0 = B.z; push = null; step(B, 1 / 60, V); if (Math.abs(B.x - x) > half - 0.5 || Math.abs(B.z - z) > half - 0.5) { B.still = 2; B.out = true; break; } if (B.y < g0 - 25) { once('fell', B, B.y - g0); break; }
        if (Math.hypot(B.x - lx, B.z - lz) > 0.5) { lx = B.x; lz = B.z; lt = 0; } else lt++;
        const d = Math.hypot(B.x - X0, B.y - Y0, B.z - Z0); if (d > 0.01 && !push) { const h = Q.hit(X0, Y0, Z0, (B.x - X0) / d, (B.y - Y0) / d, (B.z - Z0) / d, d); if (h) once('through', B, h[0], h[1]); }
        if (push) { const l = Math.hypot(push[0], push[1]); if (l > 1e-4) { const ux = -push[0] / l, uz = -push[1] / l; let hit = false; for (const dy of [0, 0.06, -0.06, 0.2]) for (const f of [0, 0.07, -0.07]) if (!hit && Q.hit(B.x - ux * 0.2 - uz * f, B.y + dy, B.z - uz * 0.2 + ux * f, ux, 0, uz, 0.2 + R + 0.3)) hit = true; if (!hit) once('ghost', B, l); } }
        if (B.roll > 0.1 && s % 4 === 0) { const f = B.y - R, h = drawn(B.x, B.z, f); if (h !== null && f - h > 0.06) once('air', B, f - h); else if (h !== null && h - f > 0.06 && h - f < 1.5) once('under', B, h - f); }
        if (B.kick > 0.8 && !had.has('hop')) once('hop', B, B.kick); }
      if (B.still < 1 && !had.has('fell') && lt > 180) once('restless', B, Math.hypot(B.vx, B.vy, B.vz)); if (k % 6 === 5) await new Promise(f => setTimeout(f, 0)); }
    row.worst.sort((p, s) => s[4] - p[4]); row.worst = row.worst.filter((w, i, L) => L.findIndex(o => o[0] === w[0] && Math.hypot(o[1] - w[1], o[3] - w[3]) < 3) === i).slice(0, 14); rows.push(row); if (window.__rows) window.__rows.push(row);
    log(`${name}: ${row.far} balls, air ${row.air}, under ${row.under}, fell ${row.fell}, ghost ${row.ghost}, through ${row.through}, hop ${row.hop}, restless ${row.restless}`);
  } } finally { rd.free(); } return rows;
}
