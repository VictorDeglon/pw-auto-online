// The jump club from the lane to the board, with the game's own cars and room, no browser: a car drives flat out down the lane, over the ramp and down on the strip; the room measures it.
//   node tools/games/jumptest.mjs [--log]
import { openGame } from './game.mjs';
const LOG = process.argv.includes('--log'), G = await openGame({ online: false, seed: 3, log: LOG }), D = G.W.DEFS, o = D.ARENAS.flight.o, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let bad = 0; const ok = (t, a) => { if (!a) { bad++; console.log('  WRONG: ' + t); } };
ok('the jump club could not be entered', await G.enter('flight')); const v = () => G.g.player.inCar; let top = 0, air = 0, fast = 0, x0 = 0, x1 = 0, was = 0;
G.pilot = c => { const e = wrap(Math.PI / 2 - c.rotY + Math.max(-0.3, Math.min(0.3, (c.pos.z - o[1]) * 0.03))); return { thr: c.pos.x - o[0] > D.RAMP_LEN + 60 ? 0 : 1, steer: Math.max(-1, Math.min(1, e * 2)), hand: false }; };
await G.run(60, () => { const c = v(); if (!c) return false; const x = c.pos.x - o[0]; top = Math.max(top, c.pos.y); fast = Math.max(fast, c.vel.length()); if (x > D.RAMP_LEN && c.pos.y > 0.6) { air += 1 / G.hz; if (!was) x0 = x; was = 1; } else if (was === 1) { x1 = x; was = 2; } return was !== 2; }); await G.run(4);
const said = G.said.filter(s => /\d\s*m|DIST|JUMP|AIR/i.test(s[2])).slice(-3).map(s => s[2]); ok('never left the ramp', air > 0.3); ok('nothing said about the jump', said.length); for (const w of G.warned) ok('warning: ' + w.slice(0, 200), false);
console.log(`jump: ${(fast * 3.6).toFixed(0)} km/h, ${air.toFixed(1)} s in the air, ${top.toFixed(1)} m high, down ${(x1 - D.RAMP_LEN).toFixed(0)} m past the lip; told: ${said.join(' / ')}`); console.log(bad ? `${bad} wrong` : 'all well'); process.exit(bad ? 1 : 0);
