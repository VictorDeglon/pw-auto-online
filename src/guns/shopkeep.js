// The gun shop as a business: what each one keeps, what it asks, what it gives for yours, guns out on trial, a gun's own dirt and the bench it is
// cleaned at, and the person behind the counter, who sees you come in, walks along to where you stand, and minds what you do with a gun in there.
//   const K = createShopkeep({ weapons, prices, save, persist, arsenal, owned, maxOf, fitted, day() })
//   K.item(shop, id)      { here, price, used, left, where }    used: a second-hand one of today: { fit, foul } or null     where: the nearest shop that has it
//   K.ammo(shop, w)       { n, cost } a pack           K.fill(shop)  { cost, list } what it takes to fill all you carry
//   K.worth(shop, id)     what they give you for it (0: they don't want it)
//   K.trial(shop, id)     { held, rounds, lane } the terms, or null      K.lend(shop, id)   K.back(why)   K.tick(dt, away)   K.loan
//   K.fired(id)           a round more through it      K.dirt(id) 0..1   K.scrub(id, k)   K.spread(id)   K.jams(id) true: this one stops it
//   const C = createClerk({ THREE, say, glance, anim, ... })   C.update(dt)   C.serves(shop)     see below
// Nothing here draws or knows the page; tools/guns/shoptest.mjs runs it.

// by the kind of shop: the guns it keeps, its prices, what a pack of ammunition costs, what it gives for yours
export const TRADE = {
  metal: { keeps: ['pistol', 'smg', 'rifle', 'sniper', 'gl'], price: 1, ammo: 1, buys: 0.45, says: 'New guns, sights and barrels, a gunsmith on the premises' },
  brick: { keeps: ['pistol', 'smg', 'shotgun'], price: 0.92, ammo: 1.1, buys: 0.62, used: ['rifle', 'sniper', 'shotgun', 'smg', 'minigun', 'gl'], says: 'Buys, sells, trades. One good second-hand piece a day' },
  adobe: { keeps: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'], price: 1, ammo: 0.8, buys: 0.45, lane: true, says: 'Range next door: try before you buy. Ammunition by the case' },
  west: { keeps: ['pistol', 'shotgun', 'rifle', 'grenade', 'sticky', 'gl', 'rpg', 'minigun', 'airstrike'], price: 1, ammo: 0.9, buys: 0.4, says: 'Surplus: the heavy things, and what you throw' },
};
const LIFE = { pistol: 450, smg: 900, shotgun: 160, rifle: 800, sniper: 110, minigun: 5000, gl: 60, rpg: 24 }, TRIAL = 600; // rounds till it is as dirty as it gets; seconds a trial lasts
const hash = (a, b) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, ten = n => Math.round(n / 10) * 10;

export function createShopkeep({ weapons, prices, save, persist = () => { }, arsenal, owned, maxOf, fitted = () => ({}), refit = () => { }, day = () => 0, shops = () => [] }) {
  if (!save.foul || typeof save.foul !== 'object') save.foul = {}; const W = id => weapons.find(w => w.id === id), has = id => owned(weapons.findIndex(w => w.id === id)), trade = S => TRADE[S && S.style] || TRADE.metal, seedOf = S => [...String(S.name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  const ammoOf = w => ({ n: w.give || 0, cost: Math.max(40, Math.round((prices[w.id] || 400) * 0.09 / 10) * 10) });

  // ---- today's second-hand gun: another every day, with somebody's parts on it, not quite clean, a third off
  function second(S) { const T = trade(S); if (!T.used) return null; const d = day(), s = seedOf(S), id = T.used[Math.floor(hash(s, d) * T.used.length)], fit = { finish: [0, 0, 4, 8, 11, 6][Math.floor(hash(s, d + 77) * 6)] }; if (['rifle', 'smg', 'shotgun'].includes(id)) fit[['optic', 'grip', 'laser'][Math.floor(hash(s, d + 5) * 3)]] = 1; const key = S.name + ':' + d; return { id, fit, foul: 0.35 + 0.3 * hash(s, d + 9), key, sold: save.pawned === key, price: ten((prices[id] || 0) * (0.6 + 0.12 * hash(s, d + 3))) }; }
  function item(S, id) { const T = trade(S), u = second(S), used = u && u.id === id && !u.sold && !has(id) ? u : null, here = T.keeps.includes(id) || !!used; let where = null; if (!here) for (const q of shops()) if (q.shop !== S && trade(q.shop).keeps.includes(id)) { const d = Math.hypot(q.x - S.x, q.z - S.z); if (!where || d < where.d) where = { d, name: q.name, x: q.x, z: q.z }; } return { here, used, price: used ? used.price : ten((prices[id] || 0) * T.price), where }; }
  function bought(S, id) { const it = item(S, id); if (it.used) { save.pawned = it.used.key; save.foul[id] = it.used.foul; const got = {}; for (const k in it.used.fit) if (k !== 'finish' && it.used.fit[k]) got['got_' + k] = 1; refit(id, { ...it.used.fit, ...got }); } else save.foul[id] = 0; }

  function ammo(S, w) { const p = ammoOf(w); return { n: p.n, cost: Math.max(30, ten(p.cost * trade(S).ammo)) }; }
  function fill(S) { let cost = 0; const list = []; for (const w of weapons) { if (!w.id || w.id === 'fists' || !w.give || !(w.id in arsenal)) continue; if (loan && loan.id === w.id) continue; const need = maxOf(w) - (arsenal[w.id] | 0); if (need <= 0) continue; const p = ammo(S, w); cost += Math.max(5, Math.ceil(p.cost * need / p.n / 5) * 5); list.push([w, need]); } return { cost, list }; }
  const worth = (S, id) => { const p = prices[id] || 0; if (!p || !has(id) || (loan && loan.id === id)) return 0; let parts = 0; const f = fitted(id); for (const k in f) if (k.startsWith('got_')) parts += 60; return ten((p * trade(S).buys + parts) * (1 - 0.25 * dirt(id))); };
  function sell(S, id) { const n = worth(S, id); if (!n) return 0; delete arsenal[id]; delete save.foul[id]; if (save.attach) delete save.attach[id]; save.money += n; persist(); return n; }

  // ---- a gun on trial: at the range shop it stays in the building, for nothing; anywhere else they hold its price till it is back
  let loan = save.loan && W(save.loan.id) && save.loan.id in arsenal ? save.loan : null; if (!loan) delete save.loan;
  function trial(S, id) { const it = item(S, id), w = W(id); if (!w || loan || has(id) || !it.here || w.proj || !prices[id]) return null; const lane = !!trade(S).lane && !!S.lane; return { lane, held: lane ? 0 : it.price, rounds: Math.min(maxOf(w), { sniper: 10, shotgun: 16, minigun: 400, smg: 96 }[id] || 60) }; }
  function lend(S, id) { const t = trial(S, id); if (!t || save.money < t.held) return null; save.money -= t.held; loan = save.loan = { id, held: t.held, left: TRIAL, lane: t.lane, shop: S.name }; arsenal[id] = t.rounds; persist(); return loan; }
  function back(why = 'back') { if (!loan) return null; const L = loan; loan = null; delete save.loan; if (why === 'kept') { persist(); return L; } save.money += L.held; delete arsenal[L.id]; delete save.foul[L.id]; persist(); return L; }
  function tick(dt, away) { // away: how far you are from the shop that lent it. Returns what happened, once
    if (!loan) return null; if (loan.lane) return away > 45 ? { what: 'left', L: back() } : null; const was = loan.left; loan.left -= dt; if (loan.left <= 0) return { what: 'kept', L: back('kept') }; return was > 60 && loan.left <= 60 ? { what: 'soon', L: loan } : null; }

  // ---- dirt: powder and lead, more with every round. It shoots a little wider when it is filthy, and now and then a round doesn't feed
  const dirt = id => Math.min(1, save.foul[id] || 0), soft = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function fired(id) { if (LIFE[id]) save.foul[id] = Math.min(1, (save.foul[id] || 0) + 1 / LIFE[id]); }
  const spread = id => 1 + 0.3 * soft(0.45, 1, dirt(id)), jams = (id, r = Math.random()) => LIFE[id] && id !== 'rpg' && id !== 'gl' && id !== 'minigun' ? r < 0.022 * soft(0.7, 1, dirt(id)) : false;
  function scrub(id, k) { save.foul[id] = Math.max(0, dirt(id) - k); if (save.foul[id] < 0.015) save.foul[id] = 0; return save.foul[id]; }
  return { item, bought, ammo, fill, worth, sell, trial, lend, back, tick, fired, dirt, spread, jams, scrub, second, trade, service: id => 20 + ten((prices[id] || 300) * 0.02), get loan() { return loan; } };
}

// ---------------------------------------------------------------- the person behind the counter
// They stand where you are at the counter (a slow walk along behind it), look at you, and say something now and then: about the hour, your gun, what you
// look at. Point a gun in there and their hands go up; keep it up, or fire it, and the Sheriff hears of it and they won't serve you for a while.
//   createClerk({ THREE, say(D, text), glance(rig, at, w), anim(rig, speed, dt, mode), call(D), hour(), line(D) })
//   C.update(D, dt, { pos, gun, up, fired, wanted, open })   pos: you; gun: the id in your hand or null; up: it is pointed; fired: shots since you came; open: the menu is up
//   D.clerk.no > 0: they won't serve you, for that many seconds more
const L = {
  hello: { metal: ['Morning. Sights are on the left, long guns on the wall.', 'Welcome to Kirkham. Ask me anything.', 'Afternoon. The smith is in if yours needs a look.'], brick: ['Buying, selling or just looking?', 'Everything in the case has a story. Don\'t ask me which.', 'Come in. Mind the guitar.'], adobe: ['Hey there. Lane\'s open next door if you want to try one.', 'Welcome in. Ammo\'s cheaper by the case.', 'Hi. Ears and eyes are on the house at the range.'], west: ['Howdy. The heavy stuff is in back, ask for it.', 'Welcome to Parkway. If it\'s olive drab, we have it.', 'Come on in. Don\'t pull any pins.'] },
  again: ['Back already?', 'Good to see you again.', 'Hey, you. What will it be?', 'Knew you\'d be back for more.'], late: ['You\'re up late.', 'Can\'t sleep either, huh?'], dirty: ['That one could use a cleaning. Bench is right there.', 'When did you last clean that thing?'], held: ['Finger off the trigger in here, please.', 'Nice piece. Keep it pointed down for me.', 'Muzzle at the floor, please.'],
  up: ['Whoa, whoa! Put it down!', 'Hey! Easy! Point that somewhere else!'], call: ['That\'s it. I\'m calling the Sheriff.', 'I\'m calling this in!'], shot: ['Stop shooting! I\'m calling the cops!', 'Are you crazy?!'], calm: ['All right. Don\'t do that again.', 'Okay. We\'re good. Leave it in the holster.'], no: ['No. Not today.', 'We\'re done here. Come back when you\'ve cooled off.'], hot: ['I heard the sirens. Make it quick.', 'I don\'t want to know what you did.'], bye: ['Take care.', 'Safe out there.', 'See you.'], idle: ['Take your time.', 'That wall is all for sale.', 'We buy them too, you know.', 'Slow day.'],
};
export function createClerk({ THREE, say, glance, anim, call = () => { }, hour = () => 12, dirt = () => 0, rnd = Math.random, lines = L }) { // (lines: another trade's words, src/world/staff.js)
  const L = lines, pick = A => A[Math.floor(rnd() * A.length)], _p = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function update(D, dt, q) {
    const S = D.shop, r = D.rig, c = D.clerk || (D.clerk = { in: false, t: 0, up: 0, no: 0, hands: 0, u: S.deskU, sp: 0, gaze: 0, chat: 9, quiet: 0, held: false, fired: 0, called: false, been: 0 }), P = r.g.position, [u, v] = S.local(q.pos.x, q.pos.z), inside = Math.abs(u) < S.half && v > 0 && v < S.deep && Math.abs(q.pos.y - S.y) < 2.5, tell = A => { say(D, pick(A)); c.chat = 14 + rnd() * 16; c.quiet = 0; }; c.quiet += dt;
    if (inside && !c.in) { c.in = true; c.t = 0; c.fired = q.fired; c.held = c.told = false; } if (!inside && c.in) { c.in = false; if (!c.no && c.served) say(D, pick(L.bye)); c.served = false; c.been++; } c.t += dt; c.no = Math.max(0, c.no - dt);
    if (inside) {
      const behind = v > S.desk + 0.4, shot = q.fired > c.fired; c.fired = q.fired;
      if (shot) { if (!c.called || c.no < 60) { tell(L.shot); call(D, 'gunfire'); c.called = true; } c.no = 150; c.hands = 6; }
      else if (q.up && q.gun) { c.up += dt; if (c.up > 0.45 && c.hands <= 0) { tell(L.up); c.no = Math.max(c.no, 12); } if (c.up > 0.45) c.hands = 2.5; if (c.up > 6 && !c.called) { c.called = true; tell(L.call); call(D, 'threat'); c.no = 120; } }
      else c.up = Math.max(0, c.up - dt * 2);
      if (c.hands > 0 && (c.hands -= dt) <= 0) { if (!c.called) { tell(L.calm); c.no = 0; } } if (c.no <= 0 && c.called) c.called = false;
      if (!c.hi && c.t > 0.7 && c.hands <= 0) { c.hi = true; tell(q.wanted ? L.hot : c.no ? L.no : (hour() > 22 || hour() < 5) && rnd() < 0.7 ? L.late : c.been ? L.again : L.hello[S.style] || L.hello.metal); }
      if (c.hi && q.gun && !c.told && c.quiet > 3.6 && c.hands <= 0 && !q.open) { c.told = true; tell(dirt(q.gun) > 0.6 ? L.dirty : L.held); }
      if (!q.open && c.hands <= 0 && (c.chat -= dt) <= 0) tell(c.no ? L.no : L.idle);
      // along the counter to where you stand, when you are at it; back to the till when you walk off
      const at = !behind && v > S.desk - 2.6 && !c.no ? Math.max(S.deskLo, Math.min(S.deskHi, u)) : S.deskU, go = at - c.u, want = c.hands > 0 || q.open ? 0 : Math.abs(go) > (c.sp ? 0.06 : 0.7) ? Math.sign(go) * Math.min(1.15, 0.35 + Math.abs(go) * 1.3) : 0; c.sp += Math.max(-dt * 3, Math.min(dt * 3, want - c.sp)); if (Math.abs(c.sp) < 0.02 && !want) c.sp = 0; c.u += c.sp * dt;
    } else { c.hi = c.in; c.hands = Math.max(0, c.hands - dt); c.sp = 0; if (c.t > 3) c.u += (S.deskU - c.u) * Math.min(1, dt); }
    const [x, z] = S.world(c.u, S.deskV); P.x = x; P.z = z; P.y = S.y;
    const face = inside && c.sp === 0 || c.hands > 0 ? Math.atan2(q.pos.x - x, q.pos.z - z) : Math.abs(c.sp) > 0.15 ? Math.atan2(S.c * c.sp, -S.s * c.sp) : S.rot + Math.PI + Math.sin(c.t * 0.35) * 0.25, base = S.rot + Math.PI, turn = Math.abs(c.sp) > 0.15 ? face : base + Math.max(-0.95, Math.min(0.95, wrap(face - base))); r.g.rotation.y += wrap(turn - r.g.rotation.y) * Math.min(1, dt * (c.hands > 0 ? 9 : 5));
    anim(r, Math.abs(c.sp), dt, c.hands > 0 ? 'hands' : r.lipT > 0 || (inside && q.open) ? 'talk' : null); const near = inside && Math.hypot(q.pos.x - x, q.pos.z - z) < 9; c.gaze += ((near ? 0.9 : 0) - c.gaze) * Math.min(1, dt * 4); if (c.gaze > 0.02 && !c.sp) glance(r, _p.set(q.pos.x, q.pos.y + 1.6, q.pos.z), c.gaze); return c;
  }
  return { update, serves: D => !(D.clerk && D.clerk.no > 0), refuse: D => say(D, pick(L.no)), thank(D) { if (D.clerk) D.clerk.served = true; } };
}
