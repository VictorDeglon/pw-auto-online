import { ATTACH, FINISHES } from '../guns/specs.js';
// The gun shop's menu: a panel down the right edge, like the garage's; in the space left of it the gun you're looking at
// turns on the shop's bench (src/gunshop.js). Guns and explosives, ammo, upgrades, what can be fitted, finishes.
//   initShop({ weapons, money(), spend(n), arsenal, upgrades, fitted(id), stage(id, fitted), icons, owned(i), onBuy(), notify, sfx })
//   openShop(dealer) / closeShop() / isShopOpen()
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
let H = null, open = false, sel = 'pistol', tab = 'gun', dealer = null, trying = false;
const TABS = [['gun', 'Gun'], ['up', 'Upgrades'], ['fit', 'Attachments'], ['fin', 'Finish']], SWATCH = [null, 0xa8916a, 0x49553c, 0xb7bac0, 0x5a1f1c, 0xc9a24a];
const $ = id => document.getElementById(id);
const fmt = n => '$' + Math.round(n).toLocaleString();
export function isShopOpen() { return open; }
export function upgradeCost(wid, k, lv) { const tier = 1 + (PRICES[wid] || 0) / 3000; return Math.round(UPGRADES[k].cost[lv] * tier / 10) * 10; }
export function ammoPack(w) { return { n: w.give || 0, cost: Math.max(40, Math.round((PRICES[w.id] || 400) * 0.09 / 10) * 10) }; }
const fits = id => Object.keys(ATTACH).filter(k => ATTACH[k].on.includes(id)), painted = id => fits(id).length > 0 || ['minigun', 'rpg', 'gl'].includes(id);

export function initShop(hooks) {
  H = hooks; const el = document.createElement('div'); el.id = 'shop'; el.hidden = true; document.body.appendChild(el);
  el.addEventListener('click', onClick); if (H.input) H.input(el);
  // point at something to see it on the gun before you pay; move away and it goes back
  el.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('button[data-act]'); if (!b) return; const [a, k] = b.dataset.act.split(':'), f = { ...H.fitted(sel) }; if (a === 'fit') f[k] = 1; else if (a === 'fin') f.finish = +k; else return; trying = true; H.stage(sel, f); });
  el.addEventListener('mouseout', e => { const b = e.target.closest && e.target.closest('button[data-act]'); if (!b || !trying || (e.relatedTarget && b.contains(e.relatedTarget))) return; trying = false; H.stage(sel, H.fitted(sel)); });
}
export function openShop(d, first) { if (open) return; open = true; dealer = d; tab = 'gun'; if (first && H.weapons.some(w => w.id === first)) sel = first; $('shop').hidden = false; H.stage(sel, H.fitted(sel)); render(); }
export function closeShop() { if (!open) return; open = false; $('shop').hidden = true; H.stage(null); }

const btn = (act, label, dis, on) => `<button class="g-opt${on ? ' on' : ''}" data-act="${act}" ${dis || on ? 'disabled' : ''}>${label}</button>`;
const bar = (label, v) => `<div class="g-stat"><span>${label}</span><i><b style="width:${(Math.max(0.04, Math.min(1, v)) * 100).toFixed(0)}%"></b></i><em>${(v * 10).toFixed(1)}</em></div>`;
const pips = (lv, max) => `<span class="g-pips" aria-label="level ${lv} of ${max}">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(max - lv)}</span>`;
const swatch = hex => `<span class="g-swatch${hex == null ? ' none' : ''}"${hex == null ? '' : ` style="background:#${hex.toString(16).padStart(6, '0')}"`}></span>`; // the gun's own finish: world colour, not interface
function render() {
  const W = H.weapons, money = H.money(), i = W.findIndex(w => w.id === sel), w = W[i], own = H.owned(i), f = H.fitted(sel), up = H.upgrades[sel] || {}, el = $('shop'), top = el.firstElementChild ? el.firstElementChild.scrollTop : 0, tabs = TABS.filter(([k]) => k === 'gun' || k === 'up' || (k === 'fit' ? fits(sel).length : painted(sel))); if (!tabs.some(q => q[0] === tab)) tab = 'gun';
  let h = `<div class="gpanel"><div class="g-head"><h2>${dealer && dealer.name || 'Gun shop'}</h2><span class="g-money">${fmt(money)}</span></div><div class="s-guns" role="listbox" aria-label="Guns">${W.map((q, k) => !q.id || q.id === 'fists' ? '' : `<button data-act="sel:${q.id}" role="option" aria-selected="${q.id === sel}" class="s-gun${q.id === sel ? ' on' : ''}">${(H.icons || {})[q.id] || ''}<b>${q.name}</b><small>${H.owned(k) ? `${H.arsenal[q.id] | 0} / ${H.maxOf(q)}` : fmt(PRICES[q.id] || 0)}</small></button>`).join('')}</div>`;
  h += `<div class="g-car">${w.name}</div><div class="tabs g-tabs" role="tablist">${tabs.map(([k, n]) => `<button data-act="tab:${k}" role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (tab === 'gun') { const s = H.stats(w), p = ammoPack(w), full = (H.arsenal[w.id] | 0) >= H.maxOf(w); h += `<p class="g-note">${BLURB[w.id] || ''}</p><div class="g-sec">${bar('Damage', s.dmg)}${bar('Fire rate', s.rate)}${bar('Accuracy', s.acc)}${bar('Capacity', s.cap)}</div><div class="g-sec">${own ? `<button class="mbtn primary small" data-act="ammo" ${full || money < p.cost ? 'disabled' : ''}>${full ? 'Ammo full' : `Ammo +${p.n} · ${fmt(p.cost)}`}</button>` : `<button class="mbtn primary small" data-act="buy" ${money < (PRICES[w.id] || 0) ? 'disabled' : ''}>Buy · ${fmt(PRICES[w.id] || 0)}</button>`}</div>`; }
  if (tab !== 'gun' && !own) h += `<p class="g-note">Buy it first. You can still try things on: point at one.</p>`;
  if (tab === 'up') h += `<div class="g-mods">${Object.entries(UPGRADES).map(([k, U]) => { const lv = up[k] || 0, c = lv < 3 ? upgradeCost(w.id, k, lv) : 0; return `<div class="g-mod"><div><b>${U.name}</b>${pips(lv, 3)}</div><p class="g-note">${U.note}</p>${lv < 3 ? btn('up:' + k, `Level ${lv + 1} <small>${fmt(c)}</small>`, !own || money < c) : '<span class="g-note">Maxed</span>'}</div>`; }).join('')}</div>`;
  if (tab === 'fit') h += `<div class="g-mods">${fits(sel).map(k => { const A = ATTACH[k]; return `<div class="g-mod"><div><b>${A.name}</b></div><p class="g-note">${A.note}</p>${f[k] ? btn('off:' + k, 'Take it off') : btn('fit:' + k, f['got_' + k] ? 'Fit it' : `Fit it <small>${fmt(A.cost)}</small>`, !own || (!f['got_' + k] && money < A.cost))}</div>`; }).join('')}</div>`;
  if (tab === 'fin') h += `<div class="g-opts">${FINISHES.map(([n, c], k) => btn('fin:' + k, swatch(SWATCH[k]) + n + (c ? ` <small>${fmt(c)}</small>` : ''), !own || money < c, (f.finish | 0) === k)).join('')}</div>`;
  h += `<button class="mbtn small g-close" data-act="close">Leave <kbd>E</kbd></button></div>`; el.innerHTML = h; el.firstElementChild.scrollTop = top;
}
function onClick(e) {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; const [a, k] = b.dataset.act.split(':'), W = H.weapons; trying = false;
  if (a === 'close') { H.close(); return; } if (a === 'tab') { tab = k; render(); H.stage(sel, H.fitted(sel)); return; } if (a === 'sel') { if (sel !== k) { sel = k; H.stage(sel, H.fitted(sel)); } render(); return; }
  const w = W.find(q => q.id === sel), f = H.fitted(sel), done = (kind, ...x) => { H.sfx.cash(); H.onBuy(kind, w, ...x); };
  if (a === 'buy') { if (!H.spend(PRICES[w.id] || 0)) return; H.arsenal[w.id] = Math.min(H.maxOf(w), w.give || 1); H.notify(`Bought the <b>${w.name.toLowerCase()}</b>.`, 'green', 2200); done('buy'); }
  if (a === 'ammo') { const p = ammoPack(w); if (!H.spend(p.cost)) return; H.arsenal[w.id] = Math.min(H.maxOf(w), (H.arsenal[w.id] | 0) + p.n); done('ammo'); }
  if (a === 'up') { const up = H.upgrades[w.id] || (H.upgrades[w.id] = {}), lv = up[k] || 0; if (lv >= 3 || !H.spend(upgradeCost(w.id, k, lv))) return; up[k] = lv + 1; H.notify(`${w.name}: ${UPGRADES[k].name.toLowerCase()} level ${lv + 1}.`, 'green', 2200); done('upgrade', k, lv + 1); }
  if (a === 'fit') { if (!f['got_' + k] && !H.spend(ATTACH[k].cost)) return; const paid = !f['got_' + k]; H.fit(w.id, { [k]: 1, ['got_' + k]: 1 }); if (paid) done('attach', k, 1); }
  if (a === 'off') H.fit(w.id, { [k]: 0 }); if (a === 'fin') { const c = FINISHES[+k][1]; if (c && !H.spend(c)) return; H.fit(w.id, { finish: +k }); if (c) done('finish', k, 1); }
  H.stage(sel, H.fitted(sel)); render();
}
