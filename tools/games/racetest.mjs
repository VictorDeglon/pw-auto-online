// Races on Kirkham Raceway from the lights to the results, with the game's own cars, rivals and judge, no browser.
//   node tools/games/racetest.mjs [race0 race1 race2] [--log] [--k 0.9] [--seed 1] [--online: as a player on a server with no game server, else playing alone]
// The player is driven by `driver` below: down the middle of the track, k times as hard as the tyres take.
import { openGame } from './game.mjs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? +args.splice(i, 2)[1] : d; }, K = opt('--k', 0.9), seed = opt('--seed', 1), log = args.includes('--log'), ids = args.filter(a => /^race/.test(a));

export function driver(G, id, k = 0.9) {
  const D = G.W.DEFS, S = D.courseOf(id), o = D.ARENAS[id].o, n = S.n, at = i => S.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)), V = new Float32Array(n); let i0 = 0;
  for (let i = 0; i < n; i++) { const a = D.tangent(S, at(i - 3), S.closed), b = D.tangent(S, at(i + 3), S.closed), c = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) / 24; V[i] = c > 1e-5 ? Math.min(70, Math.sqrt(8.5 * k / c)) : 70; }
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], S.closed || i < n - 1 ? Math.sqrt(V[(i + 1) % n] ** 2 + 2 * 6 * k * S.step) : 70);
  const f = v => {
    const x = v.pos.x - o[0], z = v.pos.z - o[1]; let best = 1e18; for (let j = 0; j < n; j++) { const d = (S.s[j * 2] - x) ** 2 + (S.s[j * 2 + 1] - z) ** 2; if (d < best) { best = d; i0 = j; } }
    const sp = v.vel.length(), a = at(i0 + Math.round((8 + sp * 0.5) / S.step)), end = !S.closed && i0 > n - 4, t = D.tangent(S, at(i0), S.closed), tx = end ? x + t[0] * 20 : S.s[a * 2], tz = end ? z + t[1] * 20 : S.s[a * 2 + 1];
    let d = Math.atan2(tx - x, tz - z) - v.rotY; d = Math.atan2(Math.sin(d), Math.cos(d)); const lim = V[at(i0 + Math.round(sp * 0.15 / S.step))]; f.off = Math.sqrt(best); f.i = i0;
    return { steer: Math.max(-1, Math.min(1, d * 2.4)), thr: sp > lim + 1 ? -Math.min(1, (sp - lim) / 6) : sp > lim - 1 ? 0.3 : 1 };
  };
  return f;
}
const G = await openGame({ log, seed, online: args.includes('--online') }), clk = ms => `${Math.floor(ms / 60000)}:${(ms % 60000 / 1000).toFixed(2).padStart(5, '0')}`, N = G.N;
let bad = 0; const wrong = t => { bad++; console.log('  WRONG: ' + t); };
for (const id of ids.length ? ids : ['race0', 'race1', 'race2']) {
  if (!await G.enter(id)) { wrong(`${id}: never got in (${G.W.ST.phase})`); continue; }
  console.log(`${id} ${G.W.DEFS.ARENAS[id].name}: ${(G.W.DEFS.courseOf(id).len / 1000).toFixed(2)} km`);
  const pilot = driver(G, id, K), evs = []; const off = N.on('game:event', e => evs.push(e)); let st = null; const off2 = N.on('game:state', s => { st = s; });
  // a time trial
  G.press('KeyT'); await G.run(0.5); G.pilot = pilot; let t0 = G.C.t; await G.run(400, () => !evs.some(e => e.k === 'finish' || e.k === 'dq')); let fin = evs.find(e => e.k === 'finish' && e.u === N.GAMENET.me()), dq = evs.find(e => e.k === 'dq');
  if (fin) console.log(`  time trial ${clk(fin.time)}${fin.laps.length ? ', laps ' + fin.laps.map(clk).join(' ') : ''}, rank ${fin.rank}, car ${G.g.player.inCar.m.model}, health ${G.g.player.inCar.health.toFixed(0)}`); else wrong(`${id}: no time (${dq ? dq.why : 'never finished'}); ${(G.C.t - t0) / 1000} s`);
  await G.run(4); G.pilot = null;
  // a race against the rivals
  evs.length = 0; G.press('KeyC'); await G.run(30, () => !evs.some(e => e.k === 'race')); const r = evs.find(e => e.k === 'race'); if (!r) { wrong(id + ': no race'); continue; }
  G.pilot = pilot; const off0 = new Map(), top = new Map(); const v0 = () => G.g.player.inCar; let put = 0, hits = 0, passes = 0, lead = 0, order = null, first = ''; const b0 = G.g.bus.on('car:crash', () => { hits++; });
  const R = G.W.worlds[id].riv, hw = G.W.DEFS.courseOf(id).hw, outT = new Map(), clash = new Map();
  let stuck = 0; await G.run(500, t => { const O = R.order(); for (const B of R.list) { if (B.done || B.gone) continue; off0.set(B.u, Math.max(off0.get(B.u) || 0, Math.abs(B.lat))); if (Math.abs(B.lat) > hw + 1) outT.set(B.u, (outT.get(B.u) || 0) + 1 / 40); top.set(B.u, Math.max(top.get(B.u) || 0, B.sp || 0)); }
    if (O.length && O[0].s > 60) { if (!order) order = O.map(q => q.u); else for (let i = 0; i < O.length; i++) for (let j = i + 1; j < O.length; j++) if (O[i].s - O[j].s > 4 && order.indexOf(O[i].u) > order.indexOf(O[j].u)) { const a = order.indexOf(O[i].u), b = order.indexOf(O[j].u); order[a] = O[j].u; order[b] = O[i].u; passes++; } if (O[0].u !== first) { first = O[0].u; lead++; } }
    stuck = v0().vel.length() < 1.5 && t > 9 ? stuck + 1 / 40 : 0; if (stuck > 3) { stuck = 0; put++; G.press('KeyR'); }
    return !evs.some(e => e.k === 'results'); });
  const res = evs.find(e => e.k === 'results'); if (!res) { wrong(`${id}: no results`); continue; }
  console.log(`  race: ${res.rows.map((w, i) => `${w[4] ? w[6] : '-'} ${w[1]} ${w[4] ? clk(w[5]) : w[7]}`).join(', ')}`);
  for (const B of R.list) { const w = res.rows.find(w => w[0] === B.u); if (B.fin !== undefined && Math.abs(B.fin * 1000 - w[5]) > 30) wrong(`${B.name} crossed the line at ${B.fin.toFixed(2)} s, the room has ${w[5]}`); }
  console.log(`  ${passes} passes, ${lead} leaders, rivals off the track ${R.list.map(B => (outT.get(B.u) || 0).toFixed(1)).join(' ')} s (${R.list.map(B => B.v.m.model.replace(/^sf-(free-)?|-[0-9a-f]{6}$/g, '')).join(', ')}; furthest ${R.list.map(B => (off0.get(B.u) || 0).toFixed(0)).join(' ')} m of ${hw}), put back ${R.list.reduce((a, B) => a + (B.puts || 0), 0)} times, out ${R.list.filter(B => B.gone).length}, their cars at ${R.list.map(B => B.v.health.toFixed(0)).join(' ')}%, top speed ${Math.max(0, ...top.values()).toFixed(0)} m/s; your crashes ${hits}, back to a checkpoint ${put} times, car at ${G.g.player.inCar.health.toFixed(0)}%`);
  G.pilot = null; off(); off2(); await G.run(25); G.press('KeyK'); await G.run(0.2); G.press('KeyK'); await G.run(3); if (G.GM.inside) wrong(id + ': can\'t get out'); await G.run(5);
}
console.log(`${G.warned.length} warnings${G.warned.length ? ': ' + [...new Set(G.warned)].slice(0, 5).join('\n  ').slice(0, 900) : ''}; ${bad ? bad + ' things wrong' : 'all well'}`); process.exit(bad ? 1 : 0);
