// What you can do in a place once you've walked in: buy, eat, get patched up, bank, get a haircut, pay a fine, work an hour, sleep, take what isn't yours. One prompt that
// goes to the nearest counter or spot of the room you're in (rooms.js says where: room.tills, room.spots); E does it, or opens a short list you pick from by number.
// The game is never paused for it, so it's the same online; the list closes when you walk off.
//   const ER = createErrands({ rooms: () => the rooms' modules (each roomAt(x, z)), player, save, now(), hour(), day(), police, crime, ease(n, why), notify, sfx, persist, addInteract, isOpen(store), sleep(), job(), startJob(), mayRob(), car(): the one you left near by, or null })
//   ER.update(dt)      ER.key(code) -> true when the list took the key      actionsFor(cur, S) (exported for tools/world/errandcheck.mjs)
// A new kind of place: a line in TILL (by trade, src/world/roomtrades.js) or SPOT (by what K.spot(what, x, z) recorded in the room).
const REACH = 2.4, LEAVE = 3.4, SEEN_S = 8; // metres; how long ago the deputies must have lost sight of you for anyone to serve you
// something bought: what, what it costs, the health it gives back, seconds you run a little faster for
const buy = (label, cost, hp, pep = 0, say) => ({ label, cost, buy: { hp, pep, say } });
const DRINK = buy('Energy drink', 4, 5, 180);
const new_ = (label, cost, say) => ({ label, cost, once: 'look', ease: 1, say });
const cut = [new_('A cut and a shave', 35, 'You look like somebody else.'), new_('A new colour', 60, 'You look like somebody else.')];
export const TILL = {
  pizza: [buy('A slice and a soda', 9, 30), buy('A whole pizza', 24, 80)], burger: [buy('Burger', 8, 30), buy('Burger, fries and a shake', 15, 60)], mexican: [buy('Two fish tacos', 9, 30), buy('Carne asada burrito', 13, 60)],
  wings: [buy('Six wings', 10, 30), buy('Twelve wings and fries', 19, 70)], sandwich: [buy('Half a sandwich', 7, 25), buy('Turkey and avocado', 13, 50)], sweets: [buy('A scoop', 5, 12, 60), buy('A dozen donuts', 16, 40, 60)],
  asian: [buy('Pork buns', 8, 28), buy('Noodle bowl', 15, 60)], indian: [buy('Samosas', 7, 25), buy('Curry, rice and naan', 17, 70)], cafe: [buy('Coffee', 4, 6, 240), buy('Coffee and a muffin', 8, 20, 240)],
  sushi: [buy('Six pieces of nigiri', 14, 50), buy('An otter roll and miso soup', 17, 65), buy('Green tea', 3, 8, 120)],
  market: [buy('A sandwich from the case', 7, 25), DRINK, buy('A bag of groceries', 28, 70)], liquor: [buy('Jerky and a water', 8, 15), DRINK], pharmacy: [buy('Bandages', 12, 35), buy('First-aid kit', 45, 100), DRINK],
  barber: cut, salon: cut, nails: [buy('A manicure', 30, 10)], spa: [{ label: 'An hour on the table', cost: 70, wait: 5, buy: { hp: 100, pep: 0 } }],
  bank: [{ label: s => `Put it all in the bank ($${n0(s.save.money)})`, bank: 'in' }, { label: s => `Take $500 out (you have $${n0(s.E.bank)} in)`, bank: 500 }, { label: 'Take it all out', bank: 'out' }],
  fitness: [{ label: 'Work out', cost: 12, wait: 8, buy: { hp: 10, pep: 900, say: 'You feel quick on your feet.' } }, { label: 'Hire a bodyguard', cost: 450, hire: 'Bodyguard' }], studio: [{ label: 'Take a class', cost: 18, wait: 8, buy: { hp: 25, pep: 700, say: 'You feel quick on your feet.' } }],
  cleaners: [new_('A clean jacket off the rail', 40, 'Different coat, different person.')], phone: [new_('A prepaid phone', 60, 'New number. Nobody can trace the old one.')], retail: [new_('A new jacket and a hat', 85, 'Different clothes, different person.'), buy('A candy bar by the till', 2, 5)],
  heritage: [{ label: 'Put $10 in the box for the garden', cost: 10, once: 'day', rep: 1, buy: { hp: 5, pep: 0, say: 'They thank you twice.' } }, buy('A bag of wildflower seed', 4, 4, 0, 'Poppies, sage and buckwheat, from the hill outside.'), { label: 'Help on the garden path', once: 'day', wait: 8, rep: 2, pay: [30, 40] }],
  museum: [buy('A postcard of the old store', 2, 5, 0, 'You put it in your pocket.'), { label: 'Put $20 in the box for the roof', cost: 20, once: 'day', rep: 1, buy: { hp: 5, pep: 0, say: 'They thank you twice.' } }],
  station: [buy('A hot dog off the rollers', 4, 14), buy('A big coffee', 3, 8, 240), DRINK, buy('Donuts, two for one', 3, 16)],
  playhouse: [buy('A glass of red', 8, 10), buy('Coffee and a lemon bar', 7, 18, 240), buy('Popcorn', 3, 12)],
  pets: [{ label: 'Hold a puppy', once: 'day', wait: 2, buy: { hp: 8, pep: 0, say: 'It licked your chin.' } }], office: [{ label: 'Ask if they have anything to deliver', job: true }, { label: 'Help out for an hour', once: 'day', wait: 10, pay: [55, 80] }],
};
export const SPOT = {
  pump: { name: 'The pump', acts: [{ label: 'Fill it up and top up the oil', cost: 46, wait: 6, mend: 30 }] }, atm: { name: 'The cash machine', acts: TILL.bank }, vend: { name: 'The soda machine', acts: [buy('A cold soda', 2, 6, 90)] }, // out of doors (C.spot in towns/index.js)
  candle: { name: 'The candles', acts: [{ label: 'Light a candle', cost: 2, once: 'day', rep: 1, buy: { hp: 10, pep: 0 } }] }, pray: { name: 'The front pew', acts: [{ label: 'Sit a while', wait: 6, buy: { hp: 40, pep: 0, say: 'It\'s quiet in here.' } }] },
  learn: { name: 'The milling stone', acts: [{ label: 'Grind some acorns', once: 'day', wait: 6, rep: 1, buy: { hp: 10, pep: 0, say: 'It is harder than it looks.' } }] },
  teach: { name: 'The front of the class', acts: [{ label: 'Help set up the room', once: 'day', wait: 8, rep: 2, pay: [35, 45] }] }, work: { name: 'The workbench', acts: [{ label: 'Work an hour', once: 'day', wait: 10, pay: [70, 110] }, { label: 'Have your car seen to', cost: 90, wait: 6, mend: true }, { label: 'Hire a mechanic to come along', cost: 220, hire: 'Mechanic' }, { label: 'Take out a delivery', job: true }] },
  heal: { name: 'The front desk', acts: [{ label: 'Get patched up', cost: s => Math.max(15, Math.round((100 - s.player.health) * 1.2)), hurt: true, wait: 3, buy: { hp: 100, pep: 0 } }] }, room: { name: 'The front desk', acts: [{ label: 'A room for the night', cost: 85, sleep: true }] },
  civic: { name: 'The counter', acts: [{ label: 'Pay your fines', cost: s => 250 * Math.max(1, s.police.wanted), fine: true }, { label: 'Take papers across town', job: true }] },
  bench: { name: 'The workbench', acts: [{ label: s => s.car ? `Fix your car (${Math.round(s.car.health)}% left of it)` : 'Fix your car', wait: 8, mend: true }, { label: 'Look through the tools', once: 'day', wait: 4, loot: true }] },
  film: { name: 'The ticket machine', acts: [buy('A ticket for the next show', 14, 15, 0, 'Any door down the hall. It has just started.')] }, popcorn: { name: 'The snack bar', acts: [buy('Popcorn and a soda', 13, 30), buy('Nachos', 9, 25), buy('A box of candy', 5, 10, 60)] },
  classes: { name: 'The front desk', acts: [{ label: 'Take a clay class', cost: 12, wait: 8, buy: { hp: 25, pep: 0, say: 'It is a bowl. Nearly.' } }, { label: 'Help set up for the wedding', once: 'day', wait: 10, rep: 1, pay: [45, 70] }] },
  dance: { name: 'The studio desk', acts: [{ label: 'A first lesson', cost: 20, wait: 8, buy: { hp: 20, pep: 700, say: 'Slow, quick, quick.' } }, new_('Hire something to dance in', 45, 'You look like somebody else.')] },
  langar: { name: 'The kitchen', acts: [{ label: 'Sit down and eat', wait: 5, buy: { hp: 60, pep: 0, say: 'Lentils, rice, warm bread. Nobody asks you for anything.' } }, { label: 'Help with the dishes', once: 'day', wait: 8, rep: 2, buy: { hp: 5, pep: 0, say: 'Somebody hands you a towel, and then a sweet.' } }] }, sit: { name: 'The hall', acts: [{ label: 'Sit a while', wait: 6, buy: { hp: 40, pep: 0, say: 'It\'s quiet in here.' } }] },
  fridge: { name: 'The fridge', acts: [{ label: 'Help yourself', once: 'day', wait: 2, theft: true, buy: { hp: 25, pep: 0, say: 'Somebody\'s leftovers.' } }] }, drawers: { name: 'The drawers', acts: [{ label: 'Go through them', once: 'day', wait: 4, loot: true }] },
  seats: { name: 'The ticket desk', acts: [{ label: 'A seat for the second act', cost: 18, once: 'day', wait: 8, rep: 1, buy: { hp: 40, pep: 0, say: 'You laughed until your ribs hurt.' } }] }, bow: { name: 'The stage', acts: [{ label: 'Take a bow', once: 'day', wait: 3, buy: { hp: 5, pep: 0, say: 'Somebody in row C claps.' } }] },
  enroll: { name: 'The front desk', acts: [{ label: 'Sign up for a night class', cost: 20, once: 'day', wait: 4, rep: 1, buy: { hp: 5, pep: 0, say: 'Room 401, half past six. Bring a pencil.' } }, { label: 'Help in the office', once: 'day', wait: 10, rep: 1, pay: [40, 60] }] }, desk: { name: 'The computer', acts: [{ label: 'Take the practice test', once: 'day', wait: 8, rep: 1, buy: { hp: 0, pep: 0, say: 'Eighty-one. You were sure about number nine.' } }] },
  cook: { name: 'The kitchen island', acts: [{ label: 'Cook with the class, and eat it', cost: 8, wait: 8, buy: { hp: 55, pep: 0, say: 'Too much salt. Everybody has seconds.' } }] }, aid: { name: 'The practice bed', acts: [{ label: 'Take the first aid class', cost: 15, once: 'day', wait: 8, rep: 2, buy: { hp: 100, pep: 0, say: 'They practise the bandages on you.' } }] },
  sew: { name: 'The sewing machine', acts: [new_('Turn your jacket inside out and sew it up', 6, 'You look like somebody else.')] }, clay: { name: 'The potter\'s wheel', acts: [{ label: 'Throw a bowl', cost: 4, wait: 7, buy: { hp: 15, pep: 0, say: 'It leans. So do you, by now.' } }] },
  lab: { name: 'The lab bench', acts: [{ label: 'Finish somebody\'s experiment', once: 'day', wait: 7, rep: 1, buy: { hp: 0, pep: 0, say: 'It fizzes, then it is blue. Nobody wrote down why.' } }] }, shelf: { name: 'The book cart', acts: [{ label: 'Put the books back', once: 'day', wait: 9, rep: 1, pay: [25, 45] }, { label: 'Read for a while', wait: 6, buy: { hp: 30, pep: 0, say: 'You meant to read one chapter.' } }] },
  hoops: { name: 'The free throw line', acts: [{ label: 'Shoot ten', wait: 6, buy: { hp: 0, pep: 120, say: 'Six of ten. The seventh went round the rim and thought about it.' } }] }, tune: { name: 'The piano', acts: [{ label: 'Play what you remember', wait: 6, buy: { hp: 20, pep: 0, say: 'The left hand has forgotten. The right hand hasn\'t.' } }] },
  rally: { name: 'The table tennis table', acts: [{ label: 'Play to eleven', wait: 6, buy: { hp: 0, pep: 90, say: 'Eleven to nine. You are not saying which way.' } }] }, lens: { name: 'The big lenses', acts: [{ label: 'Have your eyes tested', cost: 40, once: 'day', wait: 6, buy: { hp: 30, pep: 0, say: 'This one, or this one? They were the same.' } }, new_('A new pair of glasses', 120, 'You look like somebody else.')] },
  talk: { name: 'The other armchair', acts: [{ label: 'Say what is on your mind', cost: 60, once: 'day', wait: 8, buy: { hp: 70, pep: 0, say: 'It sounds smaller, said out loud.' } }] },
  load: { name: 'The pallets', acts: [{ label: 'Load a truck by hand', once: 'day', wait: 10, pay: [60, 90] }] },
  coffee: { name: 'The coffee table', acts: [buy('Coffee in a paper cup', 1, 6, 240)] }, rummage: { name: 'The shelves', acts: [{ label: 'Look through it', once: 'day', wait: 4, loot: true }] }, plant: { name: 'The benches', acts: [{ label: 'Pick what\'s ripe', once: 'day', wait: 3, buy: { hp: 15, pep: 0 } }] },
};
const HOURS = { church: [6, 21], classroom: [7, 17], works: [6, 18], counter: [8, 17], museum: [9, 17], heritage: [9, 17], hall: [8, 22], playhouse: [12, 23], office: [8, 18] }; // the rest are never shut, or a shop with its own hours
const STAFFED = /^(work|civic|teach)$/; // (these need somebody there)
const n0 = n => Math.round(n).toLocaleString('en-US'), val = (v, s) => typeof v === 'function' ? v(s) : v, rand = (a, b) => a + Math.random() * (b - a);
const LOOT = [['A coffee can with some bills in it', 18, 60], ['A socket set somebody will miss', 25, 45], ['Loose change', 2, 9], ['An old watch', 30, 90], ['Nothing but spiders', 0, 0]];

// what can be done at cur ({ what, trade, id, open }) as S ({ player, save, E, police, day, ... }) stands: [{ label, cost, off (why not, or ''), act }]
export function actionsFor(cur, S) {
  const { player, police, E } = S, acts = [], shut = cur.what === 'till' && !cur.open, hot = police.wanted > 0 && S.now - police.lastSeen < SEEN_S;
  if (shut) acts.push({ label: 'Empty the till', once: 'till', wait: 4, steal: ['burglary', 1, 60, 220] });
  else { if (cur.what === 'till' && S.rob) acts.push({ label: 'Rob the till', once: 'till', wait: 4, steal: ['robbery', 2, 140, 460] }); acts.push(...(cur.what === 'till' ? TILL[cur.trade] || [] : (SPOT[cur.what] || { acts: [] }).acts)); }
  return acts.map(a => { const cost = val(a.cost, S) || 0, done = a.once && E.done[cur.id + (a.once === 'day' ? a.label : a.once)] === S.day;
    const off = done ? 'not again today' : S.refused && !a.steal ? 'they won\'t serve you' : !cur.open && STAFFED.test(cur.what) ? 'nobody\'s in at this hour' : hot && !a.steal && !a.loot && !a.theft && !(a.mend && !a.cost) ? 'not with deputies outside' : cost > S.save.money ? 'you can\'t afford it' : a.hire && !S.mayHire ? 'nobody\'s free' : a.hurt && player.health >= 100 ? 'nothing wrong with you' : a.mend && !S.car ? `bring your car up to the ${a.mend > 1 ? 'pump' : 'door'}` : a.mend && S.car.health >= 100 ? a.mend > 1 ? 'the tank is full' : 'nothing wrong with it' : a.fine && !police.wanted ? 'nothing to pay' : a.fine && police.wanted > 2 ? 'they want you, not your money' : a.ease && !police.wanted ? 'nobody\'s looking for you' : a.bank === 'in' && S.save.money < 1 ? 'your pockets are empty' : a.bank && a.bank !== 'in' && E.bank < 1 ? 'nothing in it' : a.job && S.busy ? 'finish the job you have' : '';
    return { label: val(a.label, S), cost, off, act: a }; });
}

export function createErrands(o) {
  const { player, save, police, notify, sfx } = o, E = save.errands && typeof save.errands === 'object' ? save.errands : (save.errands = {}); E.bank = +E.bank || 0; E.done = E.done || {}; let cur = null, el = null, wait = null, shown = '';
  const state = () => ({ refused: !!(o.refuses && cur && o.refuses(cur.R)), player, save, police, E, now: o.now(), day: o.day(), busy: !!o.job(), rob: o.mayRob(), car: o.car(), mayHire: !!o.mayHire && o.mayHire() });
  // a night's interest, and yesterday's list forgotten
  const morning = () => { const d = o.day(); if (E.day === d) return; if (E.day) { const n = Math.min(14, Math.max(1, Math.round((Date.parse(d) - Date.parse(E.day)) / 864e5) || 1)); E.bank = Math.round(E.bank * 1.004 ** n); } E.day = d; for (const k in E.done) if (E.done[k] !== d) delete E.done[k]; };
  // every till and spot of an open room, where it is in the world
  function spotsOf(R) { const q = R.room; if (q.errands) return q.errands; const at = R.store || { x: R.h.B.cx, z: R.h.B.cz }, id = `${Math.round(at.x)},${Math.round(at.z)}${R.above ? ' up' : ''}`, L = []; const put = (what, x, z, name) => { const p = R.P(x, z, 0); L.push({ what, x: p[0], z: p[p.length - 1], id, name, R, trade: R.trade }); }; // (a home's P gives x and z, a shop's x, y and z)
    if (TILL[R.trade]) for (const t of q.tills || []) put('till', t.x, t.z, R.store.name); if (TILL[R.trade] && !L.length) put('till', R.W / 2, Math.min(R.D * 0.6, R.D - 1.2), R.store.name); for (const s of q.spots || []) if (SPOT[s.what]) put(s.what, s.x, s.z, SPOT[s.what].name); return q.errands = L; }
  const isOpen = c => { const h = HOURS[c.trade]; if (h) return o.hour() >= h[0] && o.hour() < h[1]; return c.R.store && c.R.store.bay && !c.R.store.bay.room ? o.isOpen(c.R.store) : true; };
  function near() { if (player.inCar || player.dead) return null; const { x, z } = player.pos; let best = null, bd = REACH; for (const src of o.rooms()) { const R = src && src.roomAt(x, z, player.pos.y); if (!R || !R.room || !R.P) continue; const U = R.up && player.pos.y - R.fy > 1.6 ? R.up : null; if (U && !U.room) continue; for (const c of spotsOf(U ? U.room.floor ||= { room: U.room, P: U.P, h: R.h, above: true } : R)) { // (upstairs in a house: that floor's own)
      const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } } } if (best) best.open = isOpen(best); return best; }

  function give(c, a, cost) { const S = state(); if (a.once) E.done[c.id + (a.once === 'day' ? a.label : a.once)] = S.day; if (cost) { save.money -= cost; sfx.cash(); } const say = [];
    if (a.buy) { const h = Math.min(100, player.health + a.buy.hp), up = Math.round(h - player.health); player.health = h; if (a.buy.pep) player.pep = Math.max(player.pep || 0, o.now() + a.buy.pep); say.push(a.buy.say || '', up > 0 ? `+${up} health` : '', a.buy.pep && !a.buy.say ? 'You\'ll run a little faster for a while.' : ''); if (!up && !a.buy.pep && !a.buy.say) say.push('You weren\'t hungry, but it was good.'); }
    if (a.pay) { const n = Math.round(rand(...a.pay)); save.money += n; sfx.cash(); say.push(`+$${n}`); } if (a.rep) save.rep += a.rep;
    if (a.ease) o.ease(1, a.say); if (a.fine) o.ease(police.wanted, 'Paid in full. The Sheriff has nothing on you.');
    if (a.bank) { const n = a.bank === 'in' ? save.money : a.bank === 'out' ? E.bank : Math.min(a.bank, E.bank); if (a.bank === 'in') { save.money -= n; E.bank += n; } else { save.money += n; E.bank -= n; } sfx.cash(); say.push(`$${n0(E.bank)} in the bank. What's in there stays yours, whatever happens to you.`); }
    if (a.steal) { const [kind, sev, lo, hi] = a.steal, n = Math.round(rand(lo, hi)); save.money += n; sfx.cash(); say.push(`+$${n}`); o.crime(kind, c.x, c.z, sev); }
    if (a.loot) { const [what, lo, hi] = LOOT[Math.floor(Math.random() * LOOT.length)], n = Math.round(rand(lo, hi)); save.money += n; say.push(n ? `${what}. +$${n}` : `${what}.`); o.crime('burglary', c.x, c.z, 1); }
    if (a.theft) o.crime('burglary', c.x, c.z, 1); if (a.mend && S.car) { S.car.health = a.mend > 1 ? Math.min(100, S.car.health + a.mend) : 100; say.push(a.mend > 1 ? 'A full tank and fresh oil. It runs sweeter.' : 'Good as new. Under the paint, anyway.'); }
    if (a.sleep) { player.health = 100; say.push(o.sleep() ? 'You slept until seven.' : 'You rested. Good as new.'); } if (a.job) { hide(); o.startJob(); } if (a.hire) { const s = c.R.store, n = s.bay && s.bay.w || { nx: 0, nz: 0 }; o.hire(a.hire, s.x + n.nx * 1.5, s.z + n.nz * 1.5); say.push('They\'re waiting outside.'); }
    const t = say.filter(Boolean).join(' '); if (t) notify(t, a.steal || a.loot ? '' : 'green', 3200); o.persist(); }
  function choose(k) { const L = actionsFor(cur, state())[k]; if (!L || wait) return; if (L.off) { notify(L.off[0].toUpperCase() + L.off.slice(1) + '.', '', 1800); return; }
    if (L.act.wait) { wait = { c: cur, a: L.act, cost: L.cost, t: 0, need: L.act.wait, x: player.pos.x, z: player.pos.z, label: L.label }; show(); } else { give(cur, L.act, L.cost); if (el && !el.hidden) show(); } }

  // the list: a small card over the prompt, no menu
  function show() { if (!el) { el = document.createElement('div'); el.id = 'errand'; el.className = 'hud'; el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) choose(+b.dataset.k); }); document.body.appendChild(el); }
    const L = wait ? [] : actionsFor(cur, state()), c = wait ? wait.c : cur, h = `<h4>${esc(c.name)}${c.what === 'till' && !c.open ? ' <i>closed</i>' : ''}</h4>` + (wait ? `<p>${esc(wait.label)}</p><u><b></b></u>` : L.map((q, k) => `<button data-k="${k}"${q.off ? ' class="off"' : ''}><kbd>${k + 1}</kbd><span>${esc(q.label)}${q.off ? `<small>${esc(q.off)}</small>` : ''}</span><em>${q.cost ? '$' + n0(q.cost) : ''}</em></button>`).join('') + '<p>E to leave it</p>');
    if (h !== shown) { el.innerHTML = h; shown = h; } el.hidden = false; }
  const esc = s => String(s).replace(/[<>&]/g, q => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[q])), hide = () => { if (el) el.hidden = true; wait = null; }, up = () => !!el && !el.hidden;
  const IT = o.addInteract({ x: 0, z: 0, r: REACH + 0.3, when: () => !!cur && !up(), label: () => { const L = actionsFor(cur, state()); return `<b>${esc(cur.name)}</b> · ${L.length === 1 ? esc(L[0].label) + (L[0].cost ? ` ($${n0(L[0].cost)})` : '') : cur.what === 'till' && !cur.open ? 'closed' : 'what they have'}`; },
    onUse: () => { const L = actionsFor(cur, state()); if (L.length === 1) choose(0); else show(); } });
  let t = 0;
  return {
    update(dt) { morning();
      if (wait) { wait.t += dt; const w = wait; if (player.dead || player.inCar || Math.hypot(player.pos.x - w.x, player.pos.z - w.z) > 1.2) { hide(); return; } const b = el && el.querySelector('u b'); if (b) b.style.width = `${Math.min(100, w.t / w.need * 100).toFixed(1)}%`; if (w.t >= w.need) { wait = null; hide(); give(w.c, w.a, w.cost); } return; }
      if ((t -= dt) > 0) return; t = 0.12; const c = near(); if (up() && (!c || c !== cur) && (!cur || Math.hypot(cur.x - player.pos.x, cur.z - player.pos.z) > LEAVE || player.dead || player.inCar)) hide(); if (!up()) { cur = c; if (c) { IT.x = c.x; IT.z = c.z; } } else show(); },
    key(code) { if (!up()) return false; if (code === 'KeyE' || code === 'Escape') { hide(); return true; } const k = /^(Digit|Numpad)([1-9])$/.exec(code); if (!k) return false; choose(+k[2] - 1); return true; },
    get at() { return cur; }, get open() { return up(); }, get robbing() { return !!(wait && wait.a.steal); }, staffed: R => isOpen({ trade: R.trade, R }),
  };
}
