// A race day at Kirkham Raceway: what you drive for and what it takes. The room (server/nakama/index.js) starts and judges the
// races; this keeps your side of one:
//   the office (E in the paddock): which cup, how far, which car, how much on yourself to win, and off to the grid; or a race
//     of rivals only, to watch and bet on. Keys do it all: up and down, left and right, Enter; the mouse does too
//   the money: an entry fee, prizes by place, bets paid at odds that follow how good the field is, a medal for each course
//   the car: a tank that holds a short race and a little more, tyres that wear with how hard they are leaned on, both felt in
//     how it goes; the pit lane with its limit, your box, and what the crew does there while you wait
//   qualifying: your best lap of the day against the cup's field says where you start
//   const D = createRaceday({ id, S, api, riv, o })   D.key(code) -> true: taken   D.update(dt, run)   D.event(e)   D.look(): the car to put you in
//   D.status(): a line for the bar   D.fuel, D.tyres 0..1
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { HUD, lapTime } from './hud.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, $$ = n => '$' + Math.round(n).toLocaleString('en-US');
export const CUPS = [
  { name: 'Club cup', fee: 100, purse: [800, 450, 250, 120], odds: 1.8, note: 'Weekend drivers in quick road cars' },
  { name: 'Pro cup', fee: 400, purse: [3000, 1700, 900, 450], odds: 3, note: 'They know every corner here' },
  { name: 'Ace cup', fee: 1500, purse: [10000, 5500, 2800, 1400], odds: 6, note: 'The best there are, and they know it' },
];
export const STAKES = [0, 50, 100, 250, 500, 1000], FAR = 1.8; // a long race pays so many times a short one
const PEOPLE = [500, 250, 100]; // against other players: no fee
export const HIRE = [ // cars of the raceway's own: name, what it's like, kind, model, paint, what it costs a race
  { name: 'Little roadster', note: 'light, kind, not quick', type: 'sports', model: 'sf-mazda-miata-mx-5-na-d51fcd', tint: 0xb3322a, cost: 0 },
  { name: 'Hot hatch', note: 'grips and goes', type: 'sports', model: 'sf-honda-civic-type-r-98-free-asset-b9604d', tint: 0xf2f2f0, cost: 40 },
  { name: 'V8 coupe', note: 'fast on the straights', type: 'sports', model: 'sf-chevrolet-camaro-zl1-4b58ae', tint: 0xff7a2f, cost: 120 },
  { name: 'Flat six', note: 'the one to beat', type: 'sports', model: 'sf-porsche-911-597734', tint: 0xb8bcc0, cost: 250 },
  { name: 'Super saloon', note: 'four doors and a temper', type: 'sedan', model: 'sf-2018-bmw-m5-30fa0c', tint: 0x1f3354, cost: 300 },
  { name: 'Race truck', note: 'no business being here', type: 'pickup', model: 'sf-2021-ram-1500-trx-4fad9b', tint: 0xd4a017, cost: 60 },
];
const MEDAL = ['', 'bronze', 'silver', 'gold'], MEDAL_K = [0, 0.9, 1.0, 1.12], PACE = 1.13, MEDAL_PAY = [0, 250, 750, 2000];

// ---- what a race takes out of a car (numbers only, so a test can drive them)
// a full tank is TANK short races; tyres lose their grip slowly at first, then quickly
export const TANK = 1.45;
export function wearOf(w) { return 1 - 0.05 * w - 0.17 * w * w * w; } // tyre wear 0..1 -> how much of the grip is left
export function createCarState(len) { // len: metres of a short race
  const c = { fuel: 1, wear: 0, dry: false,
    drive(dt, sp, thr, lat, slip) { // speed m/s, throttle 0..1, sideways pull m/s², slip m/s: how fast the tyres scrub
      if (sp < 0.3) return; c.fuel = Math.max(0, c.fuel - sp * dt / (len * TANK) * (0.62 + 0.5 * clamp(thr, 0, 1))); c.dry = c.fuel <= 0;
      c.wear = Math.min(1, c.wear + dt * (sp * 0.35 + lat * lat * 0.22 + slip * 3.2) / (len * 1.3)); },
    service(k) { c.fuel = Math.min(1, c.fuel + k.fuel); c.wear = Math.max(0, c.wear - k.tyres); if (c.fuel > 0) c.dry = false; } };
  return c;
}
// the odds on each of a field of rivals (their k): a fair book, less the bookmaker's eighth. [k...] -> [decimal odds...]
export function book(ks) { const w = ks.map(k => Math.exp((k - Math.max(...ks)) * 42)), s = w.reduce((a, b) => a + b, 0); return w.map(x => clamp(Math.round(s / x * 0.88 * 20) / 20, 1.15, 40)); }
// where a lap time puts you in a cup's field: 0 the front
export function slotFor(id, lap, lv) { const L = DEFS.LEVELS[lv], T = DEFS.botTable(id, 0), base = (DEFS.courseOf(id).closed ? T.tf[T.m] : T.total), k = base / (lap / 1000) / PACE; return clamp(Math.round((1 - (k - L.k0) / (L.k1 - L.k0)) * L.n), 0, L.n); }
export function medalFor(id, time) { const k = DEFS.botTable(id, 7).total / (time / 1000); return k >= MEDAL_K[3] ? 3 : k >= MEDAL_K[2] ? 2 : k >= MEDAL_K[1] ? 1 : 0; }

const CSS = `
#gmoffice{position:fixed;z-index:8;right:0;top:0;bottom:0;width:min(440px,94vw);box-sizing:border-box;padding:28px 26px;overflow:auto;background:rgb(var(--night-rgb) / .94);color:var(--bone);font:500 16px/1.35 var(--ui);box-shadow:inset 2px 0 0 var(--ember)}
#gmoffice h2{margin:0;font:400 40px/1 var(--display);letter-spacing:.03em;text-transform:uppercase} #gmoffice .cash{float:right;font:400 26px/1.3 var(--display);color:var(--cash)}
#gmoffice p{margin:6px 0 14px;color:var(--dust)} #gmoffice .o{display:grid;grid-template-columns:86px 26px 1fr 26px;align-items:center;gap:4px;padding:10px 8px;border-top:1px solid rgb(var(--bone-rgb) / .12);cursor:default}
#gmoffice .o .l{font:500 12px/1 var(--caps);letter-spacing:.16em;text-transform:uppercase;color:var(--dust)} #gmoffice .o .v{text-align:center;font-size:18px} #gmoffice .o .v small{display:block;color:var(--dust);font-size:14px;line-height:1.25}
#gmoffice .o button{all:unset;cursor:pointer;text-align:center;font-size:20px;color:var(--dust);padding:6px 0} #gmoffice .o.on{background:rgb(var(--bone-rgb) / .08)} #gmoffice .o.on .l,#gmoffice .o.on button{color:var(--ember)}
#gmoffice .go{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;margin-top:8px;padding:13px 14px;text-align:center;font:400 22px/1 var(--display);letter-spacing:.05em;text-transform:uppercase;background:rgb(var(--bone-rgb) / .1);color:var(--bone)}
#gmoffice .go.on{background:var(--ember);color:var(--night)} #gmoffice .go.off{opacity:.45} #gmoffice .f{margin-top:16px;font-size:14px;color:var(--dust)}
#gmoffice table{width:100%;border-collapse:collapse} #gmoffice td{padding:3px 0;color:var(--dust)} #gmoffice td:last-child{text-align:right;color:var(--bone)}
#gmcar{position:fixed;z-index:6;left:50%;bottom:calc(108px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;gap:14px;pointer-events:none;font:500 12px/1 var(--caps);letter-spacing:.14em;text-transform:uppercase;color:var(--bone);text-shadow:0 1px 2px rgb(var(--night-rgb) / .7)}
#gmcar div{width:120px} #gmcar i{display:block;height:6px;margin-top:5px;background:rgb(var(--night-rgb) / .6)} #gmcar b{display:block;height:100%;background:var(--bone)} #gmcar .low b{background:var(--flare)} #gmcar .out b{background:var(--blood)}
#gmcar .flag{width:auto;padding:4px 10px;color:var(--night);text-shadow:none;align-self:center} #gmcar .flag.y{background:var(--flare)} #gmcar .flag.p{background:var(--bone)}`;

export function createRaceday({ id, S, o, api, riv }) {
  const A = DEFS.ARENAS[id], P = S.pit, g0 = S.gates[0], LEN = S.len * Math.max(1, S.laps);
  const sel = { row: 0, cup: 0, long: 0, car: 0, stake: 0 }; let open = false, el = null, bars = null, watch = null, best = 0, paid = null, st = null, was = 0, state = createCarState(LEN), pit = null, box = 7, warned = 0, flag = '', lastV = null, base = null, crewT = 0, lapBest = 0, told = 0, over = 0;
  const book0 = () => { const s = ctx.save; return s.racing || (s.racing = { starts: 0, wins: 0, won: 0, medals: {} }); };
  const pay = (n, why) => { if (!n) return; ctx.save.money += n; book0().won += n; ctx.sfx && ctx.sfx.cash && ctx.sfx.cash(); ctx.notify(`${why} <b>+${$$(n)}</b>`, 'green', 4200); keep(); };
  const take = n => { ctx.save.money -= n; keep(); }, keep = () => ctx.persist && ctx.persist();
  const cup = () => CUPS[sel.cup], mult = () => sel.long ? FAR : 1, hire = () => sel.car ? HIRE[sel.car - 1] : null, need = () => Math.round(cup().fee * mult()) + (hire() ? hire().cost : 0) + STAKES[sel.stake];
  const slot = () => best ? slotFor(id, best, sel.cup) : 7, oddsMe = () => Math.round(cup().odds * (1 + 0.06 * (best ? slot() - 2 : 3)) * 20) / 20;

  // ---- the office
  const ROWS = () => [
    ['cup', 'Event', `${cup().name}<small>${cup().note}</small>`], ...(S.closed ? [['long', 'Distance', sel.long ? `${S.laps * DEFS.LONG} laps<small>more than a tank: one stop at the pits</small>` : `${S.laps} laps<small>no need to stop</small>`]] : []),
    ['car', 'Car', hire() ? `${hire().name}<small>${hire().cost ? 'hired for ' + $$(hire().cost) : 'on the house'}</small>` : 'Your own car<small>as you brought it, with what you have fitted</small>'],
    ['stake', 'Bet', STAKES[sel.stake] ? `${$$(STAKES[sel.stake])} on yourself to win<small>pays ${$$(STAKES[sel.stake] * oddsMe())} at ${oddsMe().toFixed(2)}</small>` : 'No bet<small>on yourself, to win</small>'], ['go'], ['show'], ['tt'],
  ];
  const max = { cup: CUPS.length, long: 2, car: HIRE.length + 1, stake: STAKES.length };
  function draw() {
    if (!el) { el = document.createElement('div'); el.id = 'gmoffice'; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); document.body.appendChild(el); el.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-r]'); if (!b) return; sel.row = +b.dataset.r; const d = +(b.dataset.d || 0); if (d) turn(d); else if (b.dataset.go) enter(); draw(); }); }
    el.hidden = !open; if (!open) return; const R = ROWS(), M = book0(), pr = cup().purse.map(x => x * mult()), can = ctx.save.money >= need();
    el.innerHTML = watch ? `<h2>The field</h2><p>${A.name}. Pick a winner before the lights: ${Math.max(0, Math.ceil(((st && st.cd || 0) - api.now()) / 1000))} s</p>` + watch.b.map((b, i) => `<div class="o${i === watch.pick ? ' on' : ''}" data-r="${i}"><span class="l">${b[2] + 1}</span><span></span><span class="v">${HUD.who(b[1])}</span><span>${watch.odds[i].toFixed(2)}</span></div>`).join('') + `<p>${watch.done ? `${$$(watch.stake)} on ${HUD.who(watch.b[watch.pick][1])}` : `<kbd>&larr;</kbd> <kbd>&rarr;</kbd> stake: <b>${$$(STAKES[sel.stake])}</b> · <kbd>Enter</kbd> place it · <kbd>E</kbd> just watch`}</p>`
      : `<span class="cash">${$$(ctx.save.money)}</span><h2>Race office</h2><p>${A.name} · ${(S.len / 1000).toFixed(1)} km${S.closed ? ' a lap' : ''}${M.medals[id] ? ' · your medal: ' + MEDAL[M.medals[id]] : ''}</p>`
      + R.map(([k, l, v], i) => l ? `<div class="o${i === sel.row ? ' on' : ''}"><span class="l">${l}</span><button data-r="${i}" data-d="-1">&lsaquo;</button><span class="v">${v}</span><button data-r="${i}" data-d="1">&rsaquo;</button></div>`
        : `<button class="go${i === sel.row ? ' on' : ''}${k === 'go' && !can ? ' off' : ''}" data-r="${i}" data-go="1">${k === 'go' ? (can ? `To the grid: ${$$(need())}` : `You need ${$$(need())}`) : k === 'show' ? 'Watch a race and bet' : 'Qualify: a time trial'}</button>`).join('')
      + `<div class="f"><table>${pr.slice(0, 4).map((p, i) => `<tr><td>${['First', 'Second', 'Third', 'Fourth'][i]}</td><td>${$$(p)}</td></tr>`).join('')}</table><p>${best ? `Your best lap today, ${lapTime(best)}, starts you ${slot() ? 'in place ' + (slot() + 1) : 'from the front'}.` : 'No lap yet today: you start from the back.'} Won here so far: ${$$(M.won)}, ${M.wins} of ${M.starts} races.</p></div>`;
  }
  function turn(d) { const k = ROWS()[sel.row][0]; if (max[k]) sel[k] = (sel[k] + d + max[k]) % max[k]; }
  function enter() {
    const k = ROWS()[sel.row][0]; if (k === 'tt') { show(false); api.act('tt'); return; }
    if (k === 'show') { api.act('show', { lv: sel.cup }); ctx.notify('A race of rivals: the field is on its way to the grid.', '', 3000); return; }
    if (k !== 'go') { turn(1); return; } if (ctx.save.money < need()) { ctx.notify(`That takes ${$$(need())}.`, 'red', 2500); return; }
    paid = { cup: sel.cup, long: S.closed ? sel.long : 0, car: hire(), fee: Math.round(cup().fee * mult()), stake: STAKES[sel.stake], odds: oddsMe(), on: false }; show(false);
    api.act('join', { lv: sel.cup, slot: slot(), long: paid.long }); ctx.notify(`Entered: <b>${cup().name}</b>. Lining up in a few seconds.`, 'green', 3500);
  }
  function show(on) { if (on === open) { draw(); return; } open = on; if (!on) watch = watch && watch.done ? watch : null; if (on && typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock(); draw(); }
  function key(code, run) {
    const busy = run && !run.done;
    if (code === 'KeyE' && !busy) { show(!open); return true; } if (!open) return false;
    if (code === 'Escape' || code === 'Backspace') { show(false); return true; }
    if (watch) { if (code === 'ArrowUp' || code === 'KeyW') watch.pick = (watch.pick + watch.b.length - 1) % watch.b.length; else if (code === 'ArrowDown' || code === 'KeyS') watch.pick = (watch.pick + 1) % watch.b.length; else if (code === 'ArrowLeft' || code === 'KeyA') sel.stake = Math.max(0, sel.stake - 1); else if (code === 'ArrowRight' || code === 'KeyD') sel.stake = Math.min(STAKES.length - 1, sel.stake + 1); else if ((code === 'Enter' || code === 'Space') && !watch.done) { const s = STAKES[sel.stake]; if (s && ctx.save.money >= s) { take(s); watch.stake = s; watch.done = true; ctx.notify(`${$$(s)} on <b>${HUD.who(watch.b[watch.pick][1])}</b> at ${watch.odds[watch.pick].toFixed(2)}.`, 'green', 3000); } else if (s) ctx.notify('Not enough money for that.', 'red', 2000); } draw(); return true; }
    const n = ROWS().length; if (code === 'ArrowUp' || code === 'KeyW') sel.row = (sel.row + n - 1) % n; else if (code === 'ArrowDown' || code === 'KeyS') sel.row = (sel.row + 1) % n; else if (code === 'ArrowLeft' || code === 'KeyA') turn(-1); else if (code === 'ArrowRight' || code === 'KeyD') turn(1); else if (code === 'Enter' || code === 'Space') enter(); else return /^(Arrow|Key[WASDTCR]|Space)/.test(code); draw(); return true;
  }

  // ---- the car: fuel, tyres, the pits
  const at = v => { const x = v.pos.x - o[0] - g0[0], z = v.pos.z - o[1] - g0[1]; return { s: x * g0[2] + z * g0[3], lat: z * g0[2] - x * g0[3] }; }; // metres past the start line, metres right of it
  const boxS = i => P.b0 + (P.b1 - P.b0) * (i + 0.5) / DEFS.PIT_N;
  function fresh(v) { lastV = v; base = null; state = createCarState(LEN); pit = null; warned = 0; }
  function car(dt, run) {
    const v = ctx.player.inCar, on = run && !run.done; if (!v || v.dead || !on) { if (lastV && lastV.ph && base) { lastV.ph.mu = base.mu; if (lastV.base) lastV.spec.acc = lastV.base.acc; base = null; } lastV = null; if (bars) bars.hidden = true; return; }
    if (v !== lastV) fresh(v); if (!base && v.ph) base = { mu: v.ph.mu, acc: v.base ? v.base.acc : v.spec.acc };
    const sp = v.vel.length(), rot = (v.rotY - (car.r ?? v.rotY)) / Math.max(dt, 1e-3), side = Math.abs(v.vel.x * Math.cos(v.rotY) - v.vel.y * Math.sin(v.rotY)); car.r = v.rotY; const acc = (sp - (car.v ?? sp)) / Math.max(dt, 1e-3); car.v = sp;
    if (api.now() >= run.t0) state.drive(dt, sp, acc > -0.5 ? 0.8 : 0.1, Math.min(14, Math.abs(rot) < 3 ? Math.abs(rot) * sp : 0), Math.min(8, side));
    if (base && v.ph) { v.ph.mu = base.mu * wearOf(state.wear); v.spec.acc = base.acc * (state.dry ? 0.12 : 1); if (state.dry && sp > 14) v.vel.multiplyScalar(Math.exp(-dt * 0.25)); }
    if (P) { const q = at(v), inLane = q.s > P.a && q.s < P.b && Math.abs(q.lat - P.lat) < DEFS.PIT_HW + 2;
      if (inLane) { const lim = 16.7; if (!pit) { pit = { t: 0, done: false }; HUD.big('PIT LANE', `60 km/h. Your box is number ${box + 1}`, 'small', 2); } if (sp > lim && q.s > P.a + 6) v.vel.multiplyScalar(Math.max(lim / sp, 1 - dt * 3));
        const near = Math.abs(q.s - boxS(box)) < 5; if (near && sp < 1.2 && !pit.done && !pit.work) { const secs = 3.2 + 4.5 * (1 - state.fuel) + (v.health < 96 ? (100 - v.health) * 0.05 : 0); pit.work = pit.left = secs; HUD.big('STOP', 'Tyres, fuel' + (v.health < 96 ? ' and a hammer' : ''), 'small', 1.6); }
        if (pit.work && !pit.done) { api.hold(0.15); pit.left -= dt; const k = dt / pit.work; state.service({ fuel: k * (1 - state.fuel + 0.02) * 3, tyres: k * 1.3 }); if ((crewT -= dt) <= 0) { crewT = 0.16 + Math.random() * 0.5; ctx.tone && ctx.tone(180 + Math.random() * 90, 0.12, 'sawtooth', 0.09); } if (pit.left <= 0) { state.fuel = 1; state.wear = 0; v.health = Math.max(v.health, 100); pit.done = true; pit.work = 0; HUD.big('GO!', '', 'go', 1); ctx.tone && ctx.tone(1100, 0.25, 'sine', 0.2); } } }
      else pit = null; }
    if (state.fuel < 0.18 && warned < 1) { warned = 1; ctx.notify('<b>Low on fuel.</b> Come in: the pit lane is on the right before the start line.', '', 4500); } else if (state.dry && warned < 2) { warned = 2; ctx.notify('<b>Out of fuel.</b> It will roll you home, slowly.', 'red', 4500); } else if (state.wear > 0.72 && !told) { told = 1; ctx.notify('Your tyres are going off: brake sooner.', '', 3500); }
    if (typeof document !== 'undefined') { if (!bars) { draw(); bars = document.createElement('div'); bars.id = 'gmcar'; document.body.appendChild(bars); } bars.hidden = false; if ((crewT2 -= dt) <= 0) { crewT2 = 0.2; const b = (n, k) => `<div class="${k < 0.06 ? 'out' : k < 0.25 ? 'low' : ''}">${n}<i><b style="width:${Math.round(k * 100)}%"></b></i></div>`; bars.innerHTML = b('Fuel', state.fuel) + b('Tyres', 1 - state.wear) + b('Body', v.health / 100) + (flag ? `<div class="flag ${flag === 'Yellow' ? 'y' : 'p'}">${flag}</div>` : ''); } }
  }
  let crewT2 = 0;

  // ---- the race round you: flags, places won and lost
  function flags(run) {
    flag = ''; if (!run || run.done || run.mode !== 'race') return; const me = riv.others.get('me'); if (!me) return;
    for (const B of riv.list) { if (!B.v || B.gone === 'far' || B.v.removed) continue; let d = B.s - me.s; if (S.closed) d = ((d % riv.L) + riv.L) % riv.L; if (d > 5 && d < 260 && (B.gone || B.sp < 6) && Math.abs(B.lat) < S.hw + 3 && api.now() - run.t0 > 9000) flag = 'Yellow'; }
    if (!flag && S.laps && run.lap === (run.laps || S.laps) - 1) flag = 'Last lap';
  }

  return {
    key, get open() { return open; }, get state() { return state; }, get pit() { return pit; }, get sel() { return sel; }, get flag() { return flag; }, get watching() { return watch; }, get entered() { return paid; }, get best() { return best; },
    look() { const h = paid && paid.car; return h ? { type: h.type, tint: h.tint, model: h.model } : null; },
    laps() { return st && st.race ? st.race.laps : 0; },
    leave() { show(false); if (bars) bars.hidden = true; car(0, null); paid = watch = null; },
    onState(s) { st = s; if (s.show && s.card && !watch) { const b = s.card, odds = book(b.map(r => r[3])); watch = { b, odds, pick: 0, stake: 0, done: false }; open = true; draw(); } if (s.race && watch && open) { open = false; draw(); } },
    event(e, run) { const mine = e.u === api.myId();
      if (e.k === 'race') { const me = e.ids && e.ids.includes(api.myId()); if (me) {  book0().starts++; const alone = e.ids.length === 1; if (paid) { paid.on = true; if (alone) { take(paid.fee + (paid.car ? paid.car.cost : 0) + paid.stake); ctx.notify(`Entry ${$$(paid.fee)}${paid.car && paid.car.cost ? ', car ' + $$(paid.car.cost) : ''}${paid.stake ? ', bet ' + $$(paid.stake) : ''}.`, '', 3500); } else { if (paid.car) take(paid.car.cost); paid.fee = 0; paid.stake = 0; paid.people = true; } } } show(false); }
      else if (e.k === 'lap' && mine) { if (!best || e.t < best) best = e.t; if (!lapBest || e.t < lapBest) lapBest = e.t; }
      else if (e.k === 'finish' && mine) {
        if (!S.closed && (!best || e.time < best)) best = e.time;
        if (e.mode === 'race') { const people = !paid || paid.people, pr = people ? PEOPLE : CUPS[paid.cup].purse, n = pr[e.place - 1] || 0; if (e.place === 1) book0().wins++; pay(n * (paid && paid.long ? FAR : 1), `P${e.place}. Prize money`); if (paid && paid.stake) { if (e.place === 1) pay(Math.round(paid.stake * paid.odds), 'Your bet came in'); else ctx.notify(`Your ${$$(paid.stake)} went to the bookmaker.`, '', 3000); } paid = null; }
        const L = st && st.race ? st.race.laps : S.laps; if (e.mode === 'tt' || L === S.laps || !S.closed) { const m = medalFor(id, e.time), had = book0().medals[id] || 0; if (m > had) { let sum = 0; for (let i = had + 1; i <= m; i++) sum += MEDAL_PAY[i]; book0().medals[id] = m; pay(sum, `A <b>${MEDAL[m]}</b> medal for ${A.name}`); } }
      } else if (e.k === 'dq' && mine) paid = null;
      else if (e.k === 'results') { if (watch && watch.done) { const w = e.rows.find(r => r[6] === 1), b = watch.b[watch.pick]; if (w && w[0] === b[0]) pay(Math.round(watch.stake * watch.odds[watch.pick]), `${HUD.who(b[1])} won. Your bet`); else ctx.notify(`${w ? HUD.who(w[1]) : 'Nobody'} won. ${HUD.who(b[1])} cost you ${$$(watch.stake)}.`, 'red', 4500); } watch = null; paid = null; }
    },
    status() { return flag === 'Yellow' ? '<b>Yellow flag</b>: a car stopped ahead' : pit ? (pit.work ? 'In the box…' : `Pit lane · box <b>${box + 1}</b>`) : ''; },
    box(i) { box = clamp(i, 0, 7); }, get boxAt() { return box; }, boxS,
    update(dt, run) { if (riv.on && riv.t0 !== was) { was = riv.t0; const used = riv.list.map(B => B.si); box = [0, 1, 2, 3, 4, 5, 6, 7].find(i => !used.includes(i)) ?? 7; } /* the box nobody else has */ car(dt, run); flags(run); if (open) { api.hold(0.2); if ((over -= dt) <= 0) { over = 0.5; draw(); } } },
  };
}
