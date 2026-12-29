// Things that happen by themselves out in the world, and that you can join: fishing at any lake, a ride round Lake Poway by bike, people broken down at the roadside, a car meet
// in the evening. src/games/games.js calls init() and update(); nothing here needs the room: what is where follows the clock, the same for everybody online, and what you do is yours.
//   OUTINGS.init()   OUTINGS.update(dt)   OUTINGS.marks() -> for the maps
import { ctx } from '../ctx.js';
import { removeInteract } from '../interact.js';
import { GAMENET } from '../online/net.js';
import { bar, card, tickPanel } from './panel.js';
import { createFishing } from './fishing.js';
import { createBreakdowns } from './breakdowns.js';
import { createTrailRide } from './trailride.js';
import { createMeet } from './meet.js';

let inside = () => false, L = null, bad = 0;
const H = {
  bar, card, drop: removeInteract, now: () => { try { return GAMENET.now() || Date.now(); } catch (e) { return Date.now(); } },
  away: () => inside() || !!ctx.player.dead, // in a crew garage's world, or out cold: nothing starts
  busy: mine => inside() || !!ctx.job || !!ctx.player.dead || !mine && !!L && [L.fish, L.help, L.ride, L.meet].some(o => o.on),
  pay(n, rep, why) { const s = ctx.save; s.money += n; s.rep += rep; const k = s.stats.outings ||= {}; k[why] = (k[why] || 0) + 1; if (n && ctx.sfx.job) ctx.sfx.job(); ctx.bus.emit('outing:done', { why, pay: n }); ctx.persist(); },
};
export const OUTINGS = {
  get on() { return !!L; }, get parts() { return L; }, H,
  init(o = {}) {
    if (L) return; if (o.inside) inside = o.inside; L = { fish: createFishing(H), help: createBreakdowns(H), ride: createTrailRide(H), meet: createMeet(H) };
    addEventListener('keydown', e => { if (e.code !== 'KeyE' || e.repeat || ctx.paused || !L || e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const q = L.fish.on ? L.fish : L.help.on ? L.help : L.meet.on ? L.meet : null; if (!q) return; ctx.keys.add('KeyE'); q.press(); e.preventDefault(); e.stopImmediatePropagation(); }, true); // (E is the outing's while you are at one)
  },
  update(dt) { if (!L || bad > 5) return; tickPanel(dt); for (const k in L) try { L[k].update(dt); } catch (e) { bad++; console.warn('[outings]', k, e); } },
  marks() { if (!L || inside()) return []; const out = [], add = (l, label, glyph, color, plural, more) => { for (const m of l) out.push({ kind: 'icon', pri: 2, x: m.x, z: m.z, glyph, color, label, group: 'outing-' + glyph, plural, ...more }); }; add(L.help.marks(), 'Somebody broken down', 'spanner', 'ember', 'breakdowns'); add(L.ride.marks(), 'The next flags', 'target', 'ember', 'flags', { edge: true }); add(L.ride.home(), 'Trail bikes', 'peak', 'cash', 'rides'); add(L.meet.marks(), 'Car meet', 'gauge', 'ember', 'meets'); return out; },
};
