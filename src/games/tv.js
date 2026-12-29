// The raceway's cameras: a race you aren't in, as it would be on television. A camera stands every couple of hundred metres
// outside the track, turns with the cars and zooms on them; the picture is of the closest fight near the front, and goes to the
// next camera when they're past. Set after the game's own camera has been (games.js updates last), and put back when it's over.
//   const V = createTV({ S, o, gnd, riv, hw })   V.on = true/false   V.update(dt)   V.who: the car in the picture
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
export function createTV({ S, o, gnd, riv, hw }) {
  const cams = [], every = Math.max(8, Math.round(190 / S.step)); for (let i = Math.round(every * 0.4); i < S.n; i += every) { const a = DEFS.tangent(S, i, S.closed), b = DEFS.tangent(S, Math.min(S.n - 1, i + 8) % S.n, S.closed), s = a[0] * b[1] - a[1] * b[0] > 0 ? 1 : -1, off = s * (hw + (cams.length % 3 === 1 ? 5.6 : 10)), x = S.s[i * 2] + a[1] * off, z = S.s[i * 2 + 1] - a[0] * off; cams.push({ s: i * S.step, x: o[0] + x, z: o[1] + z, y: gnd(x, z) + [5.5, 1.9, 9][cams.length % 3] }); }
  let on = false, cam = null, who = null, fov0 = 0, look = null, fov = 40, held = 0, L = riv.L;
  const gap = (a, b) => { let d = a - b; if (S.closed) d = ((d % L) + L * 1.5) % L - L / 2; return d; };
  function pick() { const O = riv.order().filter(q => q.B ? q.B.v && !q.B.v.removed && !q.out && q.fin === undefined : q.q); if (!O.length) return null; let best = O[0], bs = 1e9; O.slice(0, 5).forEach((q, i) => { const n = O[i + 1], d = n ? q.s - n.s : 60, c = d + i * 7; if (c < bs) { bs = c; best = n && d < 30 ? n : q; } }); return best; }
  return {
    cams, get on() { return on; }, get who() { return who; },
    set on(v) { v = !!v; if (v === on) return; on = v; const c = ctx.camera; if (v) { fov0 = c.fov; cam = null; look = null; held = 9; } else if (fov0) { c.fov = fov0; c.updateProjectionMatrix(); } },
    update(dt) {
      if (!on) return; const c = ctx.camera; held += dt; const cur = who && riv.order().find(q => q.u === who); let q = cur; if (!q || q.out || q.fin !== undefined || held > 11) { q = pick() || cur; }
      if (!q) return; const v = q.B ? q.B.v : q.q.v; if (!v) return; const s = q.s;
      const good = cam && gap(cam.s, s) > -75 && gap(cam.s, s) < 260; if (!good || q.u !== who && held > 11) { let b = null, bd = 1e9; for (const k of cams) { const d = gap(k.s, s); if (d > 25 && d < bd) { bd = d; b = k; } } if (!b) for (const k of cams) { const d = Math.abs(gap(k.s, s)); if (d < bd) { bd = d; b = k; } } cam = b; look = null; held = 0; who = q.u; } else who = q.u;
      const tx = v.pos.x + v.vel.x * 0.12, ty = v.pos.y + 0.8, tz = v.pos.z + v.vel.y * 0.12; if (!look) look = [tx, ty, tz]; else { const k = 1 - Math.exp(-dt * 9); look[0] += (tx - look[0]) * k; look[1] += (ty - look[1]) * k; look[2] += (tz - look[2]) * k; }
      const d = Math.hypot(look[0] - cam.x, look[2] - cam.z), want = Math.max(9, Math.min(58, 2 * Math.atan(7.5 / Math.max(6, d)) * 57.3)); fov = held < dt * 2 ? want : fov + (want - fov) * Math.min(1, dt * 2.2);
      c.position.set(cam.x, cam.y, cam.z); c.lookAt(look[0], look[1], look[2]); if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); if (ctx.sky && ctx.sky.position) ctx.sky.position.copy(c.position);
    },
  };
}
