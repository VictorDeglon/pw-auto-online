// Who lives in a house, what they're at this hour, and what they do when you walk in. The same people live there every day: some leave for work and come back, some work nights, some are
// home all day; some days nobody is. While you're near, those who are up and downstairs are there to be seen: on the sofa with the television on, at the table, at the sink, at a desk; at
// night they sleep behind drawn curtains with the lamps out, and wake when they hear you. Somebody who walks in is asked what they want, then told to leave, then the Sheriff is called; a few
// are glad of company. Single player only: in a room online the lamps and curtains keep the hours, the people stay out of it.
//   household(seed) -> { who: [{ job, up, bed, from, to, temper }], away (how often they're all gone) }   sceneOf(house, seed, { hour, day, weekday, dark }) -> what a house is like then
//   const LIFE = createLife({ people, sound })   LIFE.update(dt, open, you, where)   LIFE.near(R, x, z, r)   LIFE.leave(R)
//   people (index.html's): { make(x, z, i) -> a Ped, say(ped, line, kind), call(ped, x, z), when() -> { hour, day, weekday, dark }, on() -> whether there are any, armed() }
import { addInteract } from '../../interact.js';
const hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; }, wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), within = (h, a, b) => a <= b ? h >= a && h < b : h >= a || h < b;

export function household(seed) {
  const r = k => hash(seed * 131 + k), n = r(1) < 0.24 ? 1 : r(1) < 0.72 ? 2 : r(1) < 0.92 ? 3 : 4, who = [];
  for (let i = 0; i < n; i++) { const q = k => r(10 + i * 17 + k), j = q(1), job = j < 0.5 ? 'day' : j < 0.6 ? 'late' : j < 0.67 ? 'night' : 'home', t = q(2);
    who.push({ i, job, up: 5.6 + q(3) * 2.2, bed: (q(7) < 0.16 ? 24.4 + q(4) * 2.4 : 21.4 + q(4) * 2.8) % 24, from: job === 'day' ? 7 + q(5) * 1.6 : job === 'late' ? 12.5 + q(5) : 20.5 + q(5), to: job === 'day' ? 16.3 + q(6) * 2.2 : job === 'late' ? 21.5 + q(6) : 6 + q(6), temper: t < 0.12 ? 'kind' : t < 0.42 ? 'timid' : t < 0.64 ? 'tough' : 'firm' }); }
  return { seed, who, away: 0.05 + 0.07 * r(3), lamp: r(4), habit: r(5) };
}
// what each of them is at: 'out', 'sleep', or one of the things people do at home
const DOES = [[5, 9.5, ['sink', 'table', 'table', 'sink', 'sofa']], [9.5, 11.5, ['desk', 'desk', 'sofa', 'sink', 'stand']], [11.5, 13.5, ['table', 'sink', 'sofa', 'desk']], [13.5, 17, ['desk', 'sofa', 'sofa', 'stand', 'table']], [17, 18.6, ['sink', 'sink', 'sofa', 'table']], [18.6, 19.8, ['table', 'table', 'sink', 'sofa']], [19.8, 24, ['sofa', 'sofa', 'sofa', 'desk', 'table']], [0, 5, ['sofa', 'desk']]];
export function sceneOf(H, { hour, day = 0, weekday = 3, dark = hour < 6.7 || hour > 17.6 }) {
  const gone = hash(H.seed * 7 + day * 101) < H.away, slot = Math.floor(hour * 1.5), weekend = weekday === 0 || weekday === 6; let up = 0, asleep = 0;
  const who = H.who.map(p => { const q = hash(H.seed * 3 + p.i * 977 + day * 37), work = p.job !== 'home' && (!weekend || p.job !== 'day'), sleep = p.job === 'night' ? within(hour, 7.5, 14.5) : within(hour, p.bed, p.up), shop = weekend && within(hour, 10 + q * 2, 12.5 + q * 3) && q < 0.6 || !weekend && p.job === 'home' && within(hour, 9.5 + q * 5, 11 + q * 5); let at = gone || (work && within(hour, p.from, p.to)) || shop ? 'out' : sleep ? 'sleep' : null;
    if (!at) { const L = (DOES.find(d => within(hour, d[0], d[1])) || DOES[0])[2]; at = L[Math.floor(hash(H.seed + p.i * 71 + (day * 48 + slot) * 13) * L.length)]; } if (at === 'sleep') asleep++; else if (at !== 'out') up++; return { ...p, at }; });
  const late = hour > 19.5 || hour < 1.5, tv = up > 0 && (who.some(p => p.at === 'sofa') || hash(H.seed + 5 + slot) < 0.35);
  // the lamps on the ceilings, the ones that stand about; downstairs, upstairs. A house left dark for the evening has one burning now and then
  return { who, gone, up, asleep, tv, dark, ceil: up ? (dark || H.habit < 0.6 ? 1 : 0) : 0, warm: dark ? (up || (!asleep && H.lamp < 0.4) ? 1 : 0) : 0, above: up && dark && (late ? hash(H.seed + 9 + slot) < 0.75 : hash(H.seed + 9 + slot) < 0.45) ? 1 : 0, drawn: dark ? (up || asleep ? (asleep && !up ? 0.92 : 0.6) : 0.35) : gone ? 0.6 : asleep ? 0.85 : 0.1 + 0.2 * H.habit };
}

const SAY = {
  who: ['Uh… can I help you?', 'Excuse me? Do I know you?', 'Whoa. Who are you?', 'Hello? Did you even knock?', 'Hey! Wrong house, pal.', 'Honey? There\'s a stranger in the house.'],
  night: ['Who\'s there?!', 'Who\'s down there? I\'ve got a bat!', 'I heard that! Who is it?', 'It\'s three in the morning. Who IS that?!', 'Is somebody in the house?!'],
  out: ['Out. Now.', 'Get out of here!', 'You need to leave. Right now.', 'I\'m not asking again. Out!', 'There\'s the door. Use it!'],
  again: ['You again?!', 'Back for more? I\'m calling them!', 'I told you to leave!'],
  gone: ['And stay out!', 'Unbelievable.', 'I\'m putting this on Nextdoor.', 'Next time, knock!', 'I\'m getting a better lock.'],
  kind: ['Oh, hey! Come on in, everybody does.', 'You must be the new neighbor!', 'Door\'s always open. Coffee\'s on.', 'Don\'t mind the mess!'],
  door: ['Hello? Is somebody at the door?', 'Who\'s that at the door?', 'Did you hear that?', 'Honey, are you expecting anybody?'],
  chat: ['Watch your step, I just mopped. In March.', 'Help yourself to water. The good glasses are in the wash.', 'Is it hot out? It looks hot out.', 'You can stay for the end of the show.'], light: ['Hey! I was using that light!', 'Very funny. Turn it back on.'],
}, pick = L => L[Math.floor(Math.random() * L.length)];
const TOLD = ['They\'re on their way!', 'The Sheriff\'s coming. Stay right there.', 'Yeah, they\'re in the living room!'];
const POSE = { sofa: ['sit', 'sit', 'sittalk'], table: ['sit', 'sittalk', 'sit'], desk: ['sit'], sink: ['idle', 'look', 'idle'], stand: ['phone', 'text', 'drink', 'idle'] }, SITS = new Set(['sofa', 'table', 'desk']);

export const MOON = [0.075, 0.095, 0.14], NOON = [0.40, 0.385, 0.35]; // what is left in a room whose lamps are off: at night bluish, enough to find the door by; by day what comes in at every window and round every curtain and goes from wall to wall
// a room's lamps c of the way on (those standing about: w), l0 and w0 what they give when they burn; the sky outside says how much day there is
export function burn(U, l0, w0, c, w) { const d = Math.min(1, U.uSkyC.value.g / 1.3), o = i => (MOON[i] * (1 - d) + NOON[i] * d) * (1 - c); if (U.uOn) U.uOn.value.set(c, w); U.uLampC.value.setRGB(l0.r * c + o(0), l0.g * c + o(1), l0.b * c + o(2)); U.uWarmC.value.copy(w0).multiplyScalar(w); }
export function createLife({ people, sound = () => {} }) {
  const homes = new Map(), known = new Map(); let sw = null, t = 0, T = 0; // known: what each house remembers of you, and who's no longer there
  const live = R => { let q = homes.get(R); if (!q) homes.set(R, q = { R, H: R.house, mem: known.get(R.seed) || (known.set(R.seed, { told: -1e3, sour: false, lost: new Map() }), known.get(R.seed)), now: null, P: [], C: 0, W: 0, U: 0, sw: null, wake: 0, woken: 0, grid: null }); return q; };
  // the floor as a grid of 15 cm: where somebody 28 cm in the half fits between the walls and what stands about
  const N = 0.15;
  const gridOf = R => { const w = Math.ceil(R.W / N) + 1, d = Math.ceil(R.D / N) + 1, g = new Uint8Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (!R.A.inside(i * N, j * N)) g[j * w + i] = 1; for (const [x0, x1, z0, z1] of R.boxes()) for (let j = Math.max(0, Math.ceil((z0 - 0.27) / N)); j <= Math.min(d - 1, Math.floor((z1 + 0.27) / N)); j++) for (let i = Math.max(0, Math.ceil((x0 - 0.27) / N)); i <= Math.min(w - 1, Math.floor((x1 + 0.27) / N)); i++) g[j * w + i] = 1; return { g, w, d }; };
  const cell = (G, x, z) => { let bi = Math.round(x / N), bj = Math.round(z / N); if (bi >= 0 && bj >= 0 && bi < G.w && bj < G.d && !G.g[bj * G.w + bi]) return [bi, bj]; let b = null, bd = 1e9; for (let j = Math.max(0, bj - 9); j <= Math.min(G.d - 1, bj + 9); j++) for (let i = Math.max(0, bi - 9); i <= Math.min(G.w - 1, bi + 9); i++) if (!G.g[j * G.w + i]) { const l = Math.hypot(i - x / N, j - z / N); if (l < bd) { bd = l; b = [i, j]; } } return b; };
  const clear = (G, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); for (let k = 0; k <= n; k++) if (G.g[Math.round(a[1] + (b[1] - a[1]) * k / n) * G.w + Math.round(a[0] + (b[0] - a[0]) * k / n)]) return false; return true; };
  function route(q, x0, z0, x1, z1) { const G = q.grid ||= gridOf(q.R), a = cell(G, x0, z0), b = cell(G, x1, z1); if (!a || !b) return null; const from = new Int32Array(G.w * G.d).fill(-1), S = [a[1] * G.w + a[0]], end = b[1] * G.w + b[0]; from[S[0]] = S[0]; for (let h = 0; h < S.length && from[end] < 0; h++) { const e = S[h], i = e % G.w, j = (e - i) / G.w; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = i + u, l = j + v, m = l * G.w + k; if (k < 0 || l < 0 || k >= G.w || l >= G.d || from[m] >= 0 || G.g[m] || (u && v && (G.g[j * G.w + k] || G.g[l * G.w + i]))) continue; from[m] = e; S.push(m); } } if (from[end] < 0) return null;
    const L = []; for (let e = end; ; e = from[e]) { L.push([e % G.w, Math.floor(e / G.w)]); if (from[e] === e) break; } L.reverse(); const out = []; let k = 0; while (k < L.length - 1) { let m = Math.min(L.length - 1, k + 40); while (m > k + 1 && !clear(G, L[k], L[m])) m--; out.push([L[m][0] * N, L[m][1] * N]); k = m; } return out; }
  const local = (R, p) => R.local(p.pos.x, p.pos.z), turn = (p, x, z, dt, k = 6) => { p.rotY += wrap(Math.atan2(x - p.pos.x, z - p.pos.z) - p.rotY) * Math.min(1, dt * k); };
  const send = (M, x, z) => { const [a, b] = local(M.q.R, M.p); M.path = route(M.q, a, b, x, z) || []; M.i = 0; M.stuck = 0; return M.path.length > 0; };
  // a step along the way to somewhere; 0 once there
  const stride = (M, dt, v) => { const { p, q } = M, W = M.path; if (!W || M.i >= W.length) return 0; const [x, z] = q.R.P(...W[M.i]), dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l < Math.max(0.1, v * dt * 1.5)) { M.i++; return M.i < W.length ? v : 0; } turn(p, x, z, dt, 9); const s = Math.min(l, v * dt); p.pos.x += dx / l * s; p.pos.z += dz / l * s; return v; };
  const apart = (M, dt) => { const { p, q } = M; for (const o of q.P) { if (o === M || o.p.removed) continue; const dx = p.pos.x - o.p.pos.x, dz = p.pos.z - o.p.pos.z, l = Math.hypot(dx, dz) || 0.01; if (l > 0.75) continue; const s = dt * 0.9, x = p.pos.x + (l < 0.02 ? 1 : dx / l) * s, z = p.pos.z + dz / l * s, G = q.grid ||= gridOf(q.R), [u, v] = q.R.local(x, z), i = Math.round(u / N), j = Math.round(v / N); if (i >= 0 && j >= 0 && i < G.w && j < G.d && !G.g[j * G.w + i]) { p.pos.x = x; p.pos.z = z; } } }; // (two people don't stand in one spot)
  const spots = R => R.A.spots || [], seat = (q, at, used) => { const S = spots(q.R).filter(s => (at === 'stand' ? s.kind === 'sink' || s.kind === 'stand' : s.kind === at) && !used.has(s)); return S.length ? S[Math.floor(hash(q.H.seed + used.size * 31) * S.length)] : null; };
  const sit = (M, now) => { const { p, s, q } = M, [x, z] = q.R.P(s.x, s.z), d = q.R.dir(s.dx, s.dz), a = Math.atan2(d[0], d[1]); M.at = s.kind; M.phase = 'calm'; M.pose = pick(POSE[M.at] || ['idle']); M.t = 6 + Math.random() * 14; if (now) { p.pos.x = x; p.pos.z = z; p.rotY = a; } else glide(M, x, z, M.pose, a); };

  function arrive(q, w, used, at) { const { R } = q; let s = seat(q, at, used) || seat(q, 'sofa', used) || seat(q, 'table', used) || seat(q, 'sink', used); if (!s) return null; used.add(s); const [x, z] = R.P(s.x, s.z), p = people.make(x, z, Math.floor(hash(q.H.seed * 5 + w.i * 613) * 1e6)); if (!p) return null; const M = { q, p, w, s, at: s.kind, phase: 'calm', t: 0, seen: 0, path: null, i: 0, gl: null }; own(M); sit(M, true); p.pos.y = R.fy; q.P.push(M); return M; }
  function own(M) { const { p } = M; p.keep = false; p.state = 'ai'; p.resident = true; p.ai = (p, dt) => { if (p.state === 'call') { M.called = true; return null; } if (M.called && p.state === 'flee') { p.state = 'ai'; M.called = false; if (M.phase !== 'hide') { M.phase = 'stay'; M.t = 1; } } /* (they have rung: they don't run off through the walls) */ if (p.state !== 'ai') { p.ai = null; M.phase = 'free'; return null; } return think(M, dt); }; }
  // somebody who was asleep: beside their bed, or at the head of the stair and down it
  function rouse(q, w) { const { R } = q, S = R.A.stair; let at, path = null; if (S && R.up) { const c = (S.v0 + S.v1) / 2, T = t => S.ax === 'x' ? [t, c] : [c, t]; at = T(S.head + S.d * 0.5); path = [T(S.head), T(S.foot - S.d * 0.5)]; } else { const b = spots(R).find(s => s.kind === 'bed'); if (!b) return null; at = [b.x, b.z]; } const [x, z] = R.P(...at), p = people.make(x, z, Math.floor(hash(q.H.seed * 5 + w.i * 613) * 1e6)); if (!p) return null; p.pos.y = R.fy + (path ? S.rise : 0);
    const M = { q, p, w, s: null, at: 'up', phase: 'coming', t: 0, seen: 1, path, i: 0, gl: null, night: true }; own(M); q.P.push(M); speak(M, SAY.night); if (!path) { const [a, b] = R.local(...where()); if (!send(M, a, b)) M.phase = 'who'; } return M; }
  const speak = (M, L, kind = 'mad') => { const { q } = M; if (!q.lead || q.lead === M || q.lead.p.removed || q.lead.phase === 'free' || q.lead.phase === 'calm') { q.lead = M; people.say(M.p, pick(L), kind); } }; // one of them does the talking
  const glide = (M, x, z, mode, rot) => { const { p } = M; M.gl = { x0: p.pos.x, z0: p.pos.z, x1: x, z1: z, t: 0, mode, rot }; }; // down onto a seat, up off it
  let where = () => [0, 0], seenIn = () => null, me = { armed: false, run: false, in: null, up: false, x: 0, z: 0 };

  function think(M, dt) {
    const { p, q, w } = M, { R } = q, here = me.in === R, dx = me.x - p.pos.x, dz = me.z - p.pos.z, d = Math.hypot(dx, dz), [u, v] = local(R, p), [mu, mv] = R.local(me.x, me.z), room = here && !me.up && R.zone(u, v) === R.zone(mu, mv); M.t -= dt; if (M.gl) { const g = M.gl, k = Math.min(1, (g.t += dt) / 0.5), e = k * k * (3 - 2 * k); p.pos.x = g.x0 + (g.x1 - g.x0) * e; p.pos.z = g.z0 + (g.z1 - g.z0) * e; if (g.rot !== undefined) p.rotY += wrap(g.rot - p.rotY) * Math.min(1, dt * 7); if (k === 1) M.gl = null; return { speed: 0, mode: g.mode === 'idle' ? null : g.mode }; }
    if (M.phase === 'calm') {
      if (here && !me.up) M.seen += dt * (room ? (d < 3 ? 2.2 : 1.1) : 0.22) * (me.run ? 1.6 : 1); else M.seen = Math.max(0, M.seen - dt * 0.3);
      if (M.seen > 1) { M.up = 0.35; if (w.temper === 'kind' && !me.armed && !me.wanted && !q.mem.sour) { M.phase = 'guest'; M.t = 14; speak(M, SAY.kind, ''); return { speed: 0, mode: SITS.has(M.at) ? 'sittalk' : 'wave' }; } for (const o of q.P) if (o !== M) o.seen = Math.max(o.seen, 0.5); stand(M); const back = T - q.mem.told < 100; speak(M, back ? SAY.again : SAY.who); M.phase = back ? 'out' : 'who'; M.t = back ? 2.2 : 3.4; return { speed: 0, mode: null }; }
      if (M.t < 0) { M.pose = pick(POSE[M.at] || ['idle']); M.t = 6 + Math.random() * 14; } return { speed: 0, mode: M.pose === 'idle' ? null : M.pose };
    }
    if (M.phase === 'guest') { if (me.armed) { M.phase = 'who'; stand(M); M.t = 0; } if (!here) { M.phase = 'calm'; M.seen = 0; } else if (M.t < 0 && room) { speak(M, SAY.chat, ''); M.t = 18 + Math.random() * 15; } return { speed: 0, mode: SITS.has(M.at) ? (M.t > 12 ? 'sittalk' : 'sit') : M.t > 12 ? 'talk' : null }; }
    if (!here && M.phase !== 'back') { if (M.phase !== 'gone') { M.phase = 'gone'; M.t = 4.5; q.mem.told = T; speak(M, SAY.gone); } else if (M.t < 0) { M.seen = 0; if (M.s && send(M, M.s.x, M.s.z)) M.phase = 'back'; else M.t = 1e9; } turn(p, me.x, me.z, dt); return { speed: 0, mode: M.t > 3 ? 'argue' : 'look' }; }
    if (M.phase === 'back') { if (here) { M.phase = 'calm'; M.seen = 0.9; stand(M); return { speed: 0, mode: null }; } const s = stride(M, dt, 1.1); if (s) return { speed: s, mode: null }; sit(M); return { speed: 0, mode: M.pose === 'idle' ? null : M.pose }; }
    if (M.phase === 'hide') { const s = stride(M, dt, 4.2); if (s) return { speed: s, mode: null }; turn(p, me.x, me.z, dt); return { speed: 0, mode: 'terrified' }; }
    if (M.phase === 'stay') { turn(p, me.x, me.z, dt); apart(M, dt); if (M.t < 0) { speak(M, Math.random() < 0.5 ? TOLD : SAY.out); M.t = 6 + Math.random() * 5; } if (me.armed) act(M, true); return { speed: 0, mode: M.t > 4 ? 'yell' : 'argue' }; }
    if (M.phase === 'coming') { const s = stride(M, dt, 1.7); if (s && !(d < 2.6 && (room || me.up))) return { speed: s, mode: null }; M.phase = 'who'; M.t = 2.2; speak(M, SAY.who); }
    // face to face: what do you want, then out, then the phone or their fists
    turn(p, me.x, me.z, dt); apart(M, dt); if (me.armed) { act(M, true); return p.ai ? { speed: 0, mode: 'terrified' } : null; }
    if (M.t < 0) { if (M.phase === 'who') { M.phase = 'out'; M.t = 4.8; speak(M, SAY.out); } else { act(M, false); return p.ai ? { speed: 0, mode: null } : null; } }
    if (d > 2.7 && w.temper !== 'timid' && !me.up) { if (!M.path || M.i >= M.path.length || (M.re = (M.re || 0) - dt) < 0) { send(M, mu, mv); M.re = 0.8; } const s = stride(M, dt, 1.5); if (s) return { speed: s, mode: null }; }
    return { speed: 0, mode: M.phase === 'who' ? (M.t > 1.4 ? 'talk' : 'shrug') : M.t > 2.4 ? 'yell' : 'point' };
  }
  const stand = M => { if (!M.s || !SITS.has(M.at)) return; const G = M.q.grid ||= gridOf(M.q.R), c = cell(G, M.s.x + M.s.dx * 0.55, M.s.z + M.s.dz * 0.55); if (c) glide(M, ...M.q.R.P(c[0] * N, c[1] * N), 'idle'); M.at = 'up'; };
  // told twice and still there, or a gun in your hand: the brave ones go for you, the timid hide at the far end of the house, the others stand their ground with the phone in their hand
  function act(M, armed) { const { p, w, q } = M, first = !q.rung || T - q.rung > 60; q.mem.sour = true; q.mem.told = T; if (first) { q.rung = T; people.call(p, me.x, me.z); } if (w.temper === 'tough' && !armed) { p.ai = null; M.phase = 'free'; p.state = 'fight'; p.timer = 25; p.talk('fight'); return; }
    if (first) p.talk(armed ? 'gun' : 'call'); M.phase = armed || w.temper === 'timid' ? 'hide' : 'stay'; M.t = 6; if (M.phase === 'hide') { const [mu, mv] = q.R.local(me.x, me.z), L = spots(q.R).filter(s => s.kind !== 'switch').map(s => [Math.hypot(s.x - mu, s.z - mv), s]).sort((a, b) => b[0] - a[0]); M.path = null; for (const [, s] of L.slice(0, 4)) if (send(M, s.x + s.dx * 0.5, s.z + s.dz * 0.5)) break; } }

  const put = burn, ease = (v, to, dt) => v + (to - v) * Math.min(1, dt * 14);
  function lamps(q, dt) { const { R, now } = q, on = q.sw || now, woke = q.P.some(M => M.night), c = q.sw ? q.sw.ceil : woke ? 1 : now.ceil, w = q.sw ? q.sw.warm : now.warm, a = q.sw && q.sw.above !== undefined ? q.sw.above : woke ? 1 : now.above; if (!on) return; const first = q.set === undefined; q.C = first ? c : ease(q.C, c, dt); q.W = first ? w : ease(q.W, w, dt); q.U = first ? a : ease(q.U, a, dt); q.set = 1;
    const U = R.room.mats.U; R.l0 ||= [U.uLampC.value.clone(), U.uWarmC.value.clone()]; put(U, ...R.l0, q.C, q.W); if (R.up && R.up.room) { const V = R.up.room.mats.U; if (R.up.lit !== R.up.room) { R.up.lit = R.up.room; R.up.l0 = [V.uLampC.value.clone(), V.uWarmC.value.clone()]; } put(V, ...R.up.l0, q.U, q.U * (now.dark ? 1 : 0)); } }
  const flick = () => { const q = sw && sw.q; if (!q) return; const up = me.up, n = q.now, s = q.sw ||= { ceil: Math.round(q.C), warm: Math.round(q.W), above: Math.round(q.U) }; if (up) s.above = s.above ? 0 : 1; else { s.ceil = s.ceil ? 0 : 1; s.warm = s.ceil && n.dark ? 1 : s.ceil ? n.warm : 0; } sound('switch', me.x, q.R.fy + 1.2, me.z); for (const M of q.P) if (M.phase === 'calm' && !up) { M.seen = 1.01; people.say(M.p, pick(SAY.light), 'mad'); break; } };

  return {
    // y: { x, y, z, car }, in: the house you're in or null, up: whether you're on its upper floor
    update(dt, open, you, inn, up) {
      if (!people) return; me = { x: you.x, z: you.z, in: you.car ? null : inn, up, run: (you.speed || 0) > 3.4 || you.run, armed: !!(people.armed && people.armed()), wanted: !!(people.wanted && people.wanted()) }; where = () => [me.x, me.z];
      T += dt; const tick = (t -= dt) < 0; if (tick) t = 0.5; const when = tick || open.some(R => !homes.has(R)) ? people.when() : null, on = people.on();
      for (const [R, q] of homes) if (!open.includes(R)) { this.leave(R); }
      for (const R of open) { const q = live(R); if (when) { const was = q.now, n = q.now = sceneOf(q.H, when); if (was && (was.ceil !== n.ceil || was.dark !== n.dark) && me.in !== R) q.sw = null; } lamps(q, dt);
        if (!on) { if (q.P.length) for (const M of q.P.splice(0)) if (!M.p.removed) M.p.remove(); continue; } for (const M of q.P) if (M.p.state === 'dead') { M.phase = 'free'; q.mem.lost.set(M.w.i, T); M.p.resident = false; } q.P = q.P.filter(M => !M.p.removed && M.phase !== 'free'); const there = w => !(T - (q.mem.lost.get(w.i) ?? -1e9) < 3000); /* (two game days) */ const d = Math.hypot(...((c) => [c[0] - you.x, c[1] - you.z])(R.P(R.W / 2, R.D / 2)));
        if (!q.came && d < 24 && !you.car) { q.came = 1; const used = new Set(); let n = 0; for (const w of q.now.who) if (w.at !== 'out' && w.at !== 'sleep' && there(w) && n < 2 && arrive(q, w, used, w.at)) n++; }
        // asleep: a step on the boards, a door, a voice
        if (me.in === R && q.now.asleep && q.now.up === 0 && q.woken < Math.min(2, q.now.asleep)) { q.wake += dt * (me.run ? 0.42 : 0.1) * (me.up ? 1.5 : 1) * (q.woken ? 3 : 1); if (q.wake > 1) { q.wake = 0.4; const w = q.now.who.filter(p => p.at === 'sleep')[q.woken++]; for (const s of [...(R.sleepers || []), ...(R.up && R.up.sleepers || [])]) s.mesh.visible = false; if (w && there(w)) rouse(q, w); } } else if (me.in !== R) q.wake = Math.max(0, q.wake - dt * 0.05);
      }
      // the switch you could reach
      if (!sw) sw = addInteract({ x: 0, z: 0, r: 0.95, q: null, label: () => { const q = sw.q; return q && (me.up ? q.U : q.C) > 0.5 ? 'Lights off' : 'Lights on'; }, when: () => !!sw.q, onUse: flick });
      if (tick || !me.in) { sw.q = null; if (me.in) { const R = me.in, A = me.up && R.up ? R.up.A : R.A, [u, v] = R.local(me.x, me.z), x = u - (me.up ? R.up.du : 0), z = v - (me.up ? R.up.dw : 0); let b = null, bd = 0.95; for (const s of A.spots || []) if (s.kind === 'switch') { const l = Math.hypot(s.x - x, s.z - z); if (l < bd) { bd = l; b = s; } } if (b && homes.has(R)) { const [wx, wz] = R.P(b.x + (me.up ? R.up.du : 0), b.z + (me.up ? R.up.dw : 0)); sw.x = wx; sw.z = wz; sw.q = homes.get(R); } } }
    },
    // whether somebody who lives there is by (x, z) of the house's own plan: the doors open for them too
    near(R, x, z, r) { const q = homes.get(R); return !!q && q.P.some(M => { if (M.phase === 'calm' || M.p.removed) return false; const [a, b] = local(R, M.p); return Math.hypot(a - x, b - z) < r; }); },
    // somebody at the lock: it wakes some, and whoever is up may look round
    heard(R, loud) { const q = homes.get(R); if (!q) return; q.wake += loud; const M = q.P.find(M => M.phase === 'calm' && !M.p.removed); if (M && Math.random() < 0.3 + loud) { people.say(M.p, pick(SAY.door), ''); M.seen = Math.max(M.seen, 0.75); } },
    leave(R) { const q = homes.get(R); if (!q) return; for (const M of q.P) if (M.p.state === 'dead') { q.mem.lost.set(M.w.i, T); M.p.ai = null; M.phase = 'free'; } for (const M of q.P) if (!M.p.removed && M.phase !== 'free') M.p.remove(); homes.delete(R); if (sw && sw.q === q) sw.q = null; },
    get homes() { return homes; }, route, gridOf,
  };
}
