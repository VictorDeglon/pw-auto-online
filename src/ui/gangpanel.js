// The gang card on the Career screen: your gang (name, tag, colour), its crew, its airstrips and how its base defends
// itself, and founding a new one. The gang itself lives on this computer (src/gangs.js); it had no way in until now.
import { GANG } from '../gangs.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clean = (s, n) => String(s || '').replace(/[^A-Za-z0-9 '._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const DEF = { max: 'Max (missiles + snipers)', ground: 'Ground only (snipers)', off: 'Stand down' };

export function renderGang() {
  const el = $('careergang'); if (!el) return;
  if (!GANG.data) { try { GANG.init(); } catch (e) { } }
  const g = GANG.data; if (!g) { el.innerHTML = ''; return; }
  const mode = GANG.activeDefense || g.defense || 'max', strips = (g.airstrips || []).length;
  el.innerHTML = `<div class="card gangcard">
    <div class="eyebrow">Your gang</div>
    <h3 class="gang-name">${esc(g.name)} <small>${esc(g.tag)}</small></h3>
    <p class="fine">Crew: ${(g.members || []).map(m => `${esc(m.name)} <span class="dim">${esc(m.rank)}</span>`).join(', ')}</p>
    <p class="fine">Airstrips: ${strips} of ${GANG.maxAirstrips()} (more crew, more airstrips) · warehouse: ${(g.warehouse && g.warehouse.cars || []).length} cars, ${(g.warehouse && g.warehouse.planes || []).length} planes</p>
    <h4 class="gang-sub">Base defences</h4>
    <div class="gang-row">${Object.keys(DEF).map(k => `<button class="mbtn small" data-gdef="${k}"${k === mode ? ' disabled' : ''}>${DEF[k]}</button>`).join('')}</div>
    <details class="gang-new"><summary>Found a new gang (replaces this one)</summary>
      <form id="gangform" class="gang-row">
        <input id="gangname" maxlength="24" placeholder="Gang name" required>
        <input id="gangtag" maxlength="5" placeholder="Tag" required>
        <button class="mbtn small" type="submit">Found it</button>
      </form></details>
  </div>`;
  for (const b of el.querySelectorAll('[data-gdef]')) b.onclick = () => { GANG.setDefenseMode(b.dataset.gdef); renderGang(); };
  const f = $('gangform');
  if (f) f.onsubmit = ev => {
    ev.preventDefault();
    const name = clean($('gangname').value, 24), tag = clean($('gangtag').value, 5).replace(/[ '.]/g, '').toUpperCase();
    if (name.length < 3 || tag.length < 2) return;
    GANG.createGang(name, tag, 'ember'); renderGang();
  };
}
