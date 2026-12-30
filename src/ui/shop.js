import { SLOTS, FINISHES, partsFor, slotsFor, clashes } from '../guns/specs.js';
// The gun shop's menu: a panel down the right edge, like the garage's; in the space left of it the gun you're looking at
// turns on the shop's bench (src/gunshop.js). Guns and explosives, ammo, upgrades, what can be fitted, finishes.
//   initShop({ weapons, money(), spend(n), arsenal, upgrades, fitted(id), stage(id, fitted), icons, owned(i), onBuy(), notify, sfx })
//     keep: src/guns/shopkeep.js (what this shop has, its prices, trials, trade-ins, how dirty a gun is), scrub(k) a rub of the brush, where(shop) shows another shop on the map
//   openShop(dealer, gun, tab) / closeShop() / isShopOpen() / caring() true: the pointer is the brush
// Prices are in game dollars; upgrades have three levels each.
export const PRICES = { pistol: 0, smg: 900, shotgun: 1100, rifle: 1800, sniper: 2600, minigun: 6500, rpg: 4500, gl: 3600, grenade: 650, sticky: 950, airstrike: 9000 };
export const UPGRADES = {
  dmg: { name: 'Damage', note: 'Hotter loads, bigger charges', step: 0.15, cost: [350, 900, 2000] },
  rate: { name: 'Fire rate', note: 'Lighter trigger, quicker reload', step: 0.12, cost: [300, 800, 1800] },
  acc: { name: 'Accuracy', note: 'Better barrel and sights', step: 0.18, cost: [250, 700, 1500] },
  cap: { name: 'Capacity', note: 'Extended mags, bigger bag', step: 0.3, cost: [200, 600, 1300] },
};
const BLURB = {
  pistol: 'Reliable sidearm. Every deputy carries one.', smg: 'Sprays fast, kicks a little. Good from a car window.',
  shotgun: 'Nine pellets of bad news. Throws people back.', rifle: 'Accurate at range, steady on full auto.',
  sniper: 'One shot. Z zooms the scope while aiming.', minigun: 'Six barrels. You will need ammo.',
  rpg: 'Rockets. Brings down buildings with a few hits.', gl: 'Bouncing grenades, lobbed.', grenade: 'Throw, count, duck.',
  sticky: 'Stick to anything; G sets them all off.', airstrike: 'Throw the flare, then run. Very far.',
};
let H = null, open = false, sel = 'pistol', tab = 'gun', dealer = null, trying = false, sure = 0;
const TABS = [['gun', 'Gun'], ['up', 'Upgrades'], ['fit', 'Parts'], ['fin', 'Finish'], ['care', 'Care']], SWATCH = [null, 0xa8916a, 0x49553c, 0xb7bac0, 0x5a1f1c, 0xc9a24a, 0x4b4d50, 0xa9a7a2, 0x25324c, 0x7a5a3a, 0x6e6a7c, 0x55603a, 0xa28a68, 0x85878a, 0x6b6238];
const $ = id => document.getElementById(id);
const fmt = n => '$' + Math.round(n).toLocaleString();
export function isShopOpen() { return open; }
export function upgradeCost(wid, k, lv) { const tier = 1 + (PRICES[wid] || 0) / 3000; return Math.round(UPGRADES[k].cost[lv] * tier / 10) * 10; }
export function ammoPack(w) { return { n: w.give || 0, cost: Math.max(40, Math.round((PRICES[w.id] || 400) * 0.09 / 10) * 10) }; }
const fits = slotsFor, got = (f, k, n) => !n || !!f[n > 1 ? `got_${k}_${n}` : 'got_' + k], stop = (id, f, k, n) => (n ? clashes(id, f, k, n).map(q => SLOTS[q].of[f[q]].name.toLowerCase()).join(', ') : ''), painted = id => fits(id).length > 0 || ['minigun', 'rpg', 'gl'].includes(id);

export function initShop(hooks) {
  H = hooks; const el = document.createElement('div'); el.id = 'shop'; el.hidden = true; document.body.appendChild(el);
  el.addEventListener('click', onClick); if (H.input) H.input(el);
  // point at something to see it on the gun before you pay; move away and it goes back
  const over = e => { const b = e.target.closest && e.target.closest('button[data-act]'); if (!b) return; const [a, k, n] = b.dataset.act.split(':'), f = { ...worn(sel) }; if (a === 'fit') f[k] = +n; else if (a === 'fin') f.finish = +k; else return; trying = true; H.stage(sel, f); if (a === 'fit') { if (H.look) H.look(k); numbers(f, +n ? SLOTS[k].of[+n].note : 'As it left the factory'); } };
  el.addEventListener('mouseover', over); el.addEventListener('focusin', over);
  el.addEventListener('mouseout', e => { const b = e.target.closest && e.target.closest('button[data-act]'); if (!b || !trying || (e.relatedTarget && b.contains(e.relatedTarget))) return; trying = false; H.stage(sel, worn(sel)); if (tab === 'fit') numbers(H.fitted(sel)); });
}
export const caring = () => open && tab === 'care';
export function openShop(d, first, at = 'gun') { if (open) return; open = true; dealer = d; tab = at; sure = 0; if (first && H.weapons.some(w => w.id === first)) sel = first; $('shop').hidden = false; H.stage(sel, worn(sel)); render(); }
export function closeShop() { if (!open) return; open = false; $('shop').hidden = true; H.stage(null); }

// what the parts do to it, against how it is now: the bar, and how far it would go up or down
const MEASURES = [['dmg', 'Damage'], ['acc', 'Accuracy'], ['control', 'Control'], ['reach', 'Range'], ['handling', 'Handling'], ['quiet', 'Quiet'], ['mag', 'Magazine']];
function measures(f) { const w = H.weapons.find(q => q.id === sel), a = H.stats(w, H.fitted(sel)), b = f ? H.stats(w, f) : a, pc = v => (Math.max(0.03, Math.min(1, v)) * 100).toFixed(1); return MEASURES.map(([k, n]) => { const x = a[k], y = b[k]; if (x === undefined) return ''; const d = Math.abs(y - x) > 0.004, lo = Math.min(x, y), hi = Math.max(x, y); return `<div class="g-stat"><span>${n}</span><i><b style="width:${pc(lo)}%"></b>${d ? `<u class="${y > x ? 'up' : 'down'}" style="width:${(pc(hi) - pc(lo)).toFixed(1)}%"></u>` : ''}</i><em>${k === 'mag' ? b.rounds : (y * 10).toFixed(1)}</em></div>`; }).join(''); }
function numbers(f, note = '') { const q = $('s-num'); if (q) q.innerHTML = measures(f) + `<p class="g-note">${note || 'Point at a part to see it on the gun.'}</p>`; }
const worn = id => { const K = H.keep, D = dealer && dealer.shop, i = H.weapons.findIndex(w => w.id === id), u = K && D && !H.owned(i) ? K.item(D, id).used : null; return u ? { ...u.fit, foul: u.foul } : { ...H.fitted(id), foul: K ? K.dirt(id) : 0 }; }; // as it stands on the bench: yours, or the second-hand one of the day
const btn = (act, label, dis, on) => `<button class="g-opt${on ? ' on' : ''}" data-act="${act}" ${dis || on ? 'disabled' : ''}>${label}</button>`;
const bar = (label, v) => `<div class="g-stat"><span>${label}</span><i><b style="width:${(Math.max(0.04, Math.min(1, v)) * 100).toFixed(0)}%"></b></i><em>${(v * 10).toFixed(1)}</em></div>`;
const pips = (lv, max) => `<span class="g-pips" aria-label="level ${lv} of ${max}">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(max - lv)}</span>`;
const swatch = hex => `<span class="g-swatch${hex == null ? ' none' : ''}"${hex == null ? '' : ` style="background:#${hex.toString(16).padStart(6, '0')}"`}></span>`; // the gun's own finish: world colour, not interface
// a gun you haven't got: out on trial; one you have: what they give for it
function trade(w, own, it, loan, money) {
  const K = H.keep, D = dealer && dealer.shop; if (!K || !D) return ''; if (loan && loan.id === w.id) return `<button class="mbtn small" data-act="back">Hand it back${loan.held ? ` · ${fmt(loan.held)}` : ''}</button>`;
  if (own) { const n = K.worth(D, w.id); return n ? `<button class="mbtn small" data-act="sell">${sure === w.id ? `Sure? Sell it · ${fmt(n)}` : `Sell it · ${fmt(n)}`}</button>` : ''; }
  const t = K.trial(D, w.id); return t ? `<button class="mbtn small" data-act="lend" ${money < t.held ? 'disabled' : ''}>${t.lane ? 'Try it on the range · free' : `Take it on trial · ${fmt(t.held)} held`}</button>` : '';
}
function said(w, own, it, loan) { // the terms, in a line
  const K = H.keep, D = dealer && dealer.shop; if (!K || !D) return ''; const note = t => `<p class="g-note">${t}</p>`; if (loan && loan.id === w.id) return note(loan.lane ? 'On trial. It stays in the building: hand it back here, or at the door.' : `On trial for ${Math.max(1, Math.ceil(loan.left / 60))} more minutes. Hand it back at any gun shop and you get your ${fmt(loan.held)}; after that it is yours.`);
  if (own) return ''; if (!it.here) return note(it.where ? `They don't keep it. ${it.where.name} does.` : 'They don\'t keep it.'); const t = K.trial(D, w.id), u = it.used, parts = u ? Object.keys(u.fit).filter(k => u.fit[k] && k !== 'finish').map(k => SLOTS[k].of[u.fit[k]].name.toLowerCase()) : [];
  return (u ? note(`Second-hand, one only, today only. ${parts.length ? `It has a ${parts.join(' and a ')} on it. ` : ''}It wants cleaning.`) : '') + (t ? note(t.lane ? `${t.rounds} rounds come with it. The range is next door.` : `${t.rounds} rounds and ten minutes. They hold its price till it is back.`) : '');
}
// how dirty it is, and the two ways to clean it
const state = d => d < 0.05 ? 'Clean.' : d < 0.45 ? 'Some powder in it. It shoots as it should.' : d < 0.7 ? 'Dirty. The groups are opening up.' : 'Filthy. It shoots wide, and now and then a round won\'t feed.';
function care(w, d, money) { const c = H.keep.service(w.id); return `<div class="g-sec"><div class="g-stat"><span>Dirt</span><i><b id="s-dirt" style="width:${(d * 100).toFixed(1)}%"></b></i><em id="s-dirtn">${(d * 10).toFixed(1)}</em></div><p class="g-note" id="s-state">${state(d)}</p></div><p class="g-note">${d > 0 ? 'Hold and rub over the gun to clean it yourself.' : 'Nothing to do on this one.'}</p>${d > 0 ? `<div class="g-sec"><button class="mbtn small" data-act="clean" ${money < c ? 'disabled' : ''}>Have the smith do it · ${fmt(c)}</button></div>` : ''}`; }
export function rubbed() { const d = H.keep.dirt(sel), b = $('s-dirt'); if (!b) return; if (d <= 0) { render(); return; } b.style.width = (d * 100).toFixed(1) + '%'; $('s-dirtn').textContent = (d * 10).toFixed(1); $('s-state').textContent = state(d); }
export const looking = () => open ? sel : null;
function render() {
  const W = H.weapons, money = H.money(), i = W.findIndex(w => w.id === sel), w = W[i], own = H.owned(i), f = H.fitted(sel), up = H.upgrades[sel] || {}, el = $('shop'), top = el.firstElementChild ? el.firstElementChild.scrollTop : 0, tabs = TABS.filter(([k]) => k === 'gun' || k === 'up' || (k === 'fit' ? fits(sel).length : k === 'care' ? own && H.keep && !['grenade', 'sticky', 'airstrike'].includes(sel) : painted(sel))), K = H.keep, D = dealer && dealer.shop, it = K && D ? K.item(D, sel) : { here: true, price: PRICES[sel] || 0 }, loan = K && K.loan, mine = own && !(loan && loan.id === sel); if (!tabs.some(q => q[0] === tab)) tab = 'gun';
  let h = `<div class="gpanel"><div class="g-head"><h2>${dealer && dealer.name || 'Gun shop'}</h2><span class="g-money">${fmt(money)}</span></div>${K && D ? `<p class="g-note">${K.trade(D).says}.</p>` : ''}<div class="s-guns" role="listbox" aria-label="Guns">${W.map((q, k) => !q.id || q.id === 'fists' ? '' : `<button data-act="sel:${q.id}" role="option" aria-selected="${q.id === sel}" class="s-gun${q.id === sel ? ' on' : ''}">${(d => d ? `<svg viewBox="0 0 64 32" aria-hidden="true">${d}</svg>` : '')((H.icons || {})[q.id])}<b>${q.name}</b><small>${H.owned(k) ? `${H.arsenal[q.id] | 0} / ${H.maxOf(q)}` : (z => z.here ? (z.used ? 'Used ' : '') + fmt(z.price) : 'Not here')(K && D ? K.item(D, q.id) : { here: true, price: PRICES[q.id] || 0 })}</small></button>`).join('')}</div>`;
  h += `<div class="g-car">${w.name}</div><div class="tabs g-tabs" role="tablist">${tabs.map(([k, n]) => `<button data-act="tab:${k}" role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (tab === 'gun') { const s = H.stats(w), p = K && D ? K.ammo(D, w) : ammoPack(w), full = (H.arsenal[w.id] | 0) >= H.maxOf(w); h += `<p class="g-note">${BLURB[w.id] || ''}</p><div class="g-sec">${bar('Damage', s.dmg)}${bar('Fire rate', s.rate)}${bar('Accuracy', s.acc)}${bar('Capacity', s.cap)}</div><div class="g-sec">${own ? !mine ? '' : `<button class="mbtn primary small" data-act="ammo" ${full || money < p.cost ? 'disabled' : ''}>${full ? 'Ammo full' : `Ammo +${p.n} · ${fmt(p.cost)}`}</button>` : it.here ? `<button class="mbtn primary small" data-act="buy" ${money < it.price ? 'disabled' : ''}>Buy · ${fmt(it.price)}</button>` : it.where ? `<button class="mbtn small" data-act="where">Show ${it.where.name} on the map</button>` : ''}${trade(w, own, it, loan, money)}</div>${said(w, own, it, loan)}`; }
  if (tab !== 'gun' && !mine) h += `<p class="g-note">Buy it first. You can still try things on: point at one.</p>`;
  if (tab === 'up') h += `<div class="g-mods">${Object.entries(UPGRADES).map(([k, U]) => { const lv = up[k] || 0, c = lv < 3 ? upgradeCost(w.id, k, lv) : 0; return `<div class="g-mod"><div><b>${U.name}</b>${pips(lv, 3)}</div><p class="g-note">${U.note}</p>${lv < 3 ? btn('up:' + k, `Level ${lv + 1} <small>${fmt(c)}</small>`, !mine || money < c) : '<span class="g-note">Maxed</span>'}</div>`; }).join('')}</div>`;
  if (tab === 'fit') h += `<div class="g-sec s-num" id="s-num">${measures()}<p class="g-note">Point at a part to see it on the gun.</p></div>` + fits(sel).map(k => `<div class="g-row">${SLOTS[k].name}</div><div class="g-opts">${[0, ...partsFor(sel, k)].map(n => { const P = SLOTS[k].of[n], have = got(f, k, n), no = stop(sel, f, k, n), on = (f[k] | 0) === n; return btn(`fit:${k}:${n}`, (n ? P.name : 'As it comes') + (no ? ` <small>not with the ${no}</small>` : have || on ? '' : ` <small>${fmt(P.cost)}</small>`), !on && (!mine || !!no || (!have && money < P.cost)), on); }).join('')}</div>`).join('');
  if (tab === 'care') h += care(w, K.dirt(sel), money);
  if (tab === 'fin') h += `<div class="g-opts">${FINISHES.map(([n, c], k) => btn('fin:' + k, swatch(SWATCH[k]) + n + (c ? ` <small>${fmt(c)}</small>` : ''), !mine || money < c, (f.finish | 0) === k)).join('')}</div>`;
  h += `<button class="mbtn small g-close" data-act="close">Leave <kbd>E</kbd></button></div>`; el.innerHTML = h; el.firstElementChild.scrollTop = top;
}
function onClick(e) {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; const [a, k, nn] = b.dataset.act.split(':'), W = H.weapons; trying = false;
  if (a === 'close') { H.close(); return; } if (a === 'tab') { tab = k; render(); H.stage(sel, worn(sel)); if (H.look) H.look(null); return; } if (a === 'sel') { if (sel !== k) { sel = k; H.stage(sel, worn(sel)); } render(); return; }
  const w = W.find(q => q.id === sel), f = H.fitted(sel), done = (kind, ...x) => { H.sfx.cash(); H.onBuy(kind, w, ...x); };
  const K = H.keep, D = dealer && dealer.shop, it = K && D ? K.item(D, sel) : { here: true, price: PRICES[w.id] || 0 }; if (a !== 'sell') sure = 0;
  if (a === 'where' && it.where) { H.where(it.where); return; }
  if (a === 'lend') { if (!K.lend(D, sel)) return; H.sfx.cash(); H.lent(w, K.loan); }
  if (a === 'back') { const L = K.back(); if (L) { H.sfx.cash(); H.returned(w, L); } }
  if (a === 'sell') { if (sure !== sel) { sure = sel; render(); return; } sure = 0; const n = K.sell(D, sel); if (n) { H.sfx.cash(); H.sold(w, n); } }
  if (a === 'clean') { if (!H.spend(K.service(sel))) return; K.scrub(sel, 1); if (H.click) H.click(); }
  if (a === 'buy') { if (!it.here || !H.spend(it.price)) return; if (K && D) K.bought(D, w.id); H.arsenal[w.id] = Math.min(H.maxOf(w), w.give || 1); H.notify(`Bought the <b>${w.name.toLowerCase()}</b>.`, 'green', 2200); done('buy'); }
  if (a === 'ammo') { const p = K && D ? K.ammo(D, w) : ammoPack(w); if (!H.spend(p.cost)) return; H.arsenal[w.id] = Math.min(H.maxOf(w), (H.arsenal[w.id] | 0) + p.n); done('ammo'); }
  if (a === 'up') { const up = H.upgrades[w.id] || (H.upgrades[w.id] = {}), lv = up[k] || 0; if (lv >= 3 || !H.spend(upgradeCost(w.id, k, lv))) return; up[k] = lv + 1; H.notify(`${w.name}: ${UPGRADES[k].name.toLowerCase()} level ${lv + 1}.`, 'green', 2200); done('upgrade', k, lv + 1); }
  if (a === 'fit') { const n = +nn, P = SLOTS[k].of[n], paid = !got(f, k, n); if (stop(sel, f, k, n) || (paid && !H.spend(P.cost))) return; H.fit(w.id, { [k]: n, ...(n ? { [n > 1 ? `got_${k}_${n}` : 'got_' + k]: 1 } : {}) }); if (paid) done('attach', k, n); else if (H.click) H.click(); }
  if (a === 'fin') { const c = FINISHES[+k][1]; if (c && !H.spend(c)) return; H.fit(w.id, { finish: +k }); if (c) done('finish', k, 1); }
  H.stage(sel, worn(sel)); render();
}
