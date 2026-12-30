// Through the doors of the running game, on foot: stands you outside a door, waits for it to be fitted and the room behind it built, holds
// W until you're well inside, goes to the first thing there is to do and presses E. Says what happened to your feet, and what the game
// offered. Runs in the loaded game (tools/perf/bench.mjs --hold FILE, a line `js ...`; or tools/worldcheck/run.mjs --repl):
//   const m = await import('/tools/world/doorwalk.js'); return m.walk([['church', -497.6, -162.1, -1, 0.03], ...])     name, the door, which way is out (places.mjs --doors church; not a building a town has made its own)
// staff: who stands behind the till (src/world/staff.js), how far from you, and what they say
// m.outside([[x, z, 'pump'], ...]) the same for what stands out of doors (src/world/outspots.js): goes to the nearest pump, cash machine ('atm') or soda machine ('vend') from there and presses E
// m.stand(name, x, z, ox, oz, { inside: 3, back: 0, hour }) leaves you there with the game's own camera behind you, for a picture.
const wait = ms => new Promise(r => setTimeout(r, ms)), r2 = v => Math.round(v * 100) / 100, text = id => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.trim().replace(/\s+/g, ' ').slice(0, 160) : ''; };
const G = () => window.__gtp, blind = n => { const g = G(), R = g.renderer, f = R.render; R.render = (s, c) => { if (s !== g.scene) f.call(R, s, c); }; g.setPaused(false); try { for (let i = 0; i < n; i++) g.step(1, 1 / 60); } finally { R.render = f; } };
const press = code => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })); };
const rooms = () => { const H = window.__gtpCam && window.__gtpCam.HOMES; return [...(G().INTERIORS ? G().INTERIORS.open : []), ...(H && H.open || [])]; };
const near = (x, z) => rooms().filter(R => R.store && Math.hypot(R.store.x - x, R.store.z - z) < 4)[0] || rooms().filter(R => R.h && R.P).map(R => [R, R.P(R.W / 2, 0)]).filter(e => Math.hypot(e[1][0] - x, e[1][2] ?? e[1][1] - z) < 14).map(e => e[0])[0];
export async function stand(name, x, z, ox, oz, o = {}) {
  const g = G(), P = g.player, l = Math.hypot(ox, oz) || 1, rot = Math.atan2(-ox / l, -oz / l), t0 = performance.now(), out = { name }; window.__hold = null; g.keys.clear(); if (o.hour) g.hour = o.hour;
  g.placeAt({ x: x + ox / l * 5, z: z + oz / l * 5, rot }); let R = null;
  for (let k = 0; k < 400 && performance.now() - t0 < (o.ms || 60000); k++) { blind(3); await wait(15); R = near(x, z); if (R && !(g.INTERIORS && g.INTERIORS.busy)) break; }
  out.waited = r2((performance.now() - t0) / 1000); if (!R) return { ...out, fail: 'no room opened', open: rooms().length };
  if (R.h) { const L = window.__gtpCam.HOMES.locks; if (L) { out.locked = !!L.of(R).front; L.pick(R, 'front'); } } // (a home's front door may be locked: src/world/homes/locks.js)
  // (the streets still coming in may have moved you: once more from the start)
  g.placeAt({ x: x + ox / l * 5, z: z + oz / l * 5, rot }); blind(20); await wait(10); out.trade = R.trade || (R.h ? 'home' : '?'); out.floor = r2(R.fy); let lo = 1e9, hi = -1e9, deep = -5, jump = 0, y0 = P.pos.y; g.keys.add('KeyW');
  for (let k = 0; k < 360 && deep < (o.inside || 3); k++) { blind(1); deep = (x - P.pos.x) * ox / l + (z - P.pos.z) * oz / l; jump = Math.max(jump, Math.abs(P.pos.y - y0)); y0 = P.pos.y; lo = Math.min(lo, P.pos.y); hi = Math.max(hi, P.pos.y); if (k % 30 === 0) await wait(5); } g.keys.clear(); blind(10);
  return Object.assign(out, { deep: r2(deep), feet: r2(P.pos.y), low: r2(lo), high: r2(hi), jump: r2(jump), in: deep > 1 && Math.abs(P.pos.y - R.fy) < 0.12, R });
}
export async function walk(list, o = {}) {
  const out = []; for (const q of list) { let r; try { r = await stand(...q, o); const R = r.R; delete r.R; if (R) { const g = G(), P = g.player, T = (R.room && R.room.errands || [])[0]; // the list errands.js made for the room, once you were in it
    if (T) { const w = [T.x, T.z]; r.todo = T.what + ' ' + (T.name || ''); const d = Math.hypot(w[0] - P.pos.x, w[1] - P.pos.z) || 1, k = Math.max(0, d - 1.3) / d; P.pos.x += (w[0] - P.pos.x) * k; P.pos.z += (w[1] - P.pos.z) * k; blind(30); r.prompt = text('prompt'); press('KeyE'); blind(12); r.card = text('errand'); press('Escape'); g.setPaused(false); blind(5); }
    else r.todo = 'none'; const D = g.STAFF && g.STAFF.on.get(R); if (D) { const f = D.rig.g.position; blind(60); r.staff = { off: r2(Math.hypot(f.x - P.pos.x, f.z - P.pos.z)), feet: r2(f.y - R.fy), says: (document.getElementById('bubbles') || {}).textContent || '' }; } } } catch (e) { r = { name: q[0], fail: e.message + ' ' + String(e.stack).slice(0, 200) }; } out.push(r); }
  return out.map(r => JSON.stringify(r)).join('\n');
}
export async function outside(list) {
  const out = [], g = G(), P = g.player; for (const [x, z, what] of list) { g.placeAt({ x, z, rot: 0 }); let L = []; for (let k = 0; k < 300 && !L.length; k++) { blind(3); await wait(15); L = what === 'pump' ? (g.FORE ? g.FORE.list : []).flatMap(S => S.isles.flatMap(I => I.pumps.map(p => S.across ? [...S.W(I.u + 0.95, I.v + p), S.gy] : [...S.W(I.u + p, I.v + 0.95), S.gy]))) : (g.PLAZA ? g.PLAZA.stores : []).flatMap(s => (s.bay && s.bay.spots || []).filter(q => q.room.spots[0].what === what).map(q => [q.x + s.bay.w.nx * 0.8, q.z + s.bay.w.nz * 0.8, q.y])); L = L.filter(q => Math.hypot(q[0] - x, q[1] - z) < 150); }
    if (!L.length) { out.push({ what, fail: 'none there' }); continue; } const q = L.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0]; g.placeAt({ x: q[0], z: q[1], rot: 0 }); blind(40); const r = { what, at: [r2(P.pos.x), r2(P.pos.y), r2(P.pos.z)], ground: r2(q[2]), moved: r2(Math.hypot(P.pos.x - q[0], P.pos.z - q[1])), prompt: text('prompt') }; press('KeyE'); blind(12); r.card = text('errand'); press('Escape'); g.setPaused(false); blind(5); out.push(r); }
  return out.map(r => JSON.stringify(r)).join('\n');
}
