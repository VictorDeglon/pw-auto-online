// The big map's filter: a sidebar of the kinds of place it can show, each with its icon drawn by the same code that
// draws it on the map (MAPKIT.drawItems), so the sidebar is also the key. Click a row to show or hide that kind;
// "All" brings everything back. What you hide is remembered on this computer. Missions, your job, your waypoint and
// the route always show. On a phone it folds to a Filter button.
//   initMapFilter({ map, cats, redraw })  once: map = #bigmap, cats() = the kinds present now, redraw() = draw the map
//   catShown(cat)                          false when that kind is hidden
//   LM_CAT                                 a place's type -> its kind (food and sights are grouped)
import * as MAPKIT from './mapkit.js';

export const LM_CAT = {
  restaurant: 'food', fast_food: 'food', cafe: 'food',
  university: 'sights', beach: 'sights', attraction: 'sights', pier: 'sights', stadium: 'sights', airport: 'sights', military: 'sights', peak: 'sights',
};
// [kind, label, how it looks on the map], in the order the sidebar lists them
const CATS = [
  ['jobs', 'Jobs', { kind: 'icon', glyph: 'R', color: 'ember' }],
  ['crime', 'Crime', { kind: 'icon', glyph: 'F', color: 'ember' }],
  ['garage', 'Garages', { kind: 'icon', glyph: 'garage', color: 'ember' }],
  ['gun', 'Gun shops', { kind: 'icon', glyph: 'gun', color: 'ember' }],
  ['players', 'Players', { kind: 'player', color: 'bone', label: 'P', heading: 0 }],
  ['hospital', 'Hospitals', { kind: 'icon', glyph: 'hospital', color: 'blood' }],
  ['police', 'Sheriff', { kind: 'icon', glyph: 'police', color: 'siren' }],
  ['fire_station', 'Fire stations', { kind: 'icon', glyph: 'fire_station', color: 'bone' }],
  ['school', 'Schools', { kind: 'icon', glyph: 'school', color: 'bone' }],
  ['library', 'Libraries', { kind: 'icon', glyph: 'library', color: 'bone' }],
  ['park', 'Parks', { kind: 'icon', glyph: 'park', color: 'bone' }],
  ['water', 'Lakes', { kind: 'icon', glyph: 'water', color: 'bone' }],
  ['sights', 'Sights', { kind: 'icon', glyph: 'attraction', color: 'bone' }],
  ['mall', 'Malls', { kind: 'icon', glyph: 'mall', color: 'bone' }],
  ['shop', 'Shops', { kind: 'icon', glyph: 'shop', color: 'bone' }],
  ['food', 'Food', { kind: 'icon', glyph: 'restaurant', color: 'bone' }],
  ['fuel', 'Gas', { kind: 'icon', glyph: 'fuel', color: 'bone' }],
  ['bank', 'Banks', { kind: 'icon', glyph: 'bank', color: 'bone' }],
  ['post_office', 'Post offices', { kind: 'icon', glyph: 'post_office', color: 'bone' }],
];
const KEY = 'pao.mapfilter';

const CSS = `
#mapfilter{position:absolute;left:16px;top:calc(64px + env(safe-area-inset-top,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2;width:204px;
  display:flex;flex-direction:column;gap:8px;color:var(--bone);font:500 15px/1.2 var(--ui);cursor:default;user-select:none;pointer-events:none}
#mapfilter>*{pointer-events:auto}
#mapfilter .mf-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 2px}
#mapfilter .mf-head b{font:500 11px/1 var(--caps);letter-spacing:.22em;text-transform:uppercase;color:var(--dust)}
#mapfilter .mf-head button{font:500 13px/1 var(--ui);color:var(--dust);background:none;border:0;padding:8px 4px;cursor:pointer}
#mapfilter .mf-head button:hover{color:var(--bone)}
#mapfilter .mf-list{display:flex;flex-direction:column;gap:0;overflow:auto;min-height:0;border-radius:10px;scrollbar-width:thin;background:rgb(var(--night-rgb) / .9);box-shadow:var(--well-in)} /* a well of rows sharing edges */
#mapfilter .mf-row{display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:6px 12px 6px 8px;border:0;text-align:left;cursor:pointer;
  background:transparent;box-shadow:1px 0 0 var(--rule),0 1px 0 var(--rule);color:var(--bone);font:inherit;transition:background-color var(--t-hover) var(--ease),color var(--t-hover) var(--ease)}
#mapfilter .mf-row:hover{background:rgb(var(--bone-rgb) / .05)} #mapfilter .mf-row:active{box-shadow:var(--press)}
#mapfilter .mf-row canvas{width:24px;height:22px;flex:none;transition:opacity var(--t-hover) var(--ease)}
#mapfilter .mf-row.off{color:var(--dust)}
#mapfilter .mf-row.off canvas{opacity:.3}
#mapfilter .mf-fold{display:none}
@media (max-width:640px){ /* a Filter pill bottom left; open, the kinds in two columns above it */
  #mapfilter{width:auto;right:16px;top:auto;flex-direction:column-reverse}
  #mapfilter .mf-head{justify-content:flex-start;padding:0}
  #mapfilter .mf-head b{display:none}
  #mapfilter .mf-head button{display:block;min-height:44px;padding:0 18px;border-radius:8px;background:var(--key);box-shadow:var(--key-out);color:var(--bone);font:600 15px/1 var(--ui)}
  #mapfilter:not(.open) .mf-list,#mapfilter:not(.open) .mf-all{display:none}
  #mapfilter .mf-list{max-height:52vh;display:grid;grid-template-columns:1fr 1fr}
}`;

let root = null, hidden = new Set(), shownSig = '', O = null;
try { hidden = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...hidden])); } catch (e) { } };
export const catShown = cat => !cat || !hidden.has(cat);

function swatch(m) {
  const c = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2), W = 26, H = 24; c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'), s = dpr * 0.82, x = W * dpr / 2, y = H * dpr / 2, mm = Object.assign({ x: 0, z: 0, pri: 3 }, m);
  MAPKIT.drawItems(g, [{ m: mm, x, y, n: 1, members: [mm], edge: false, ang: 0, hd: mm.heading != null ? -Math.PI / 4 : null }], { s, r: mm.kind === 'player' ? 8.6 : 9.5, labels: 'none' });
  return c;
}
function sync() {
  for (const b of root.querySelectorAll('.mf-row')) { const off = hidden.has(b.dataset.cat); b.classList.toggle('off', off); b.setAttribute('aria-pressed', String(!off)); }
  root.querySelector('.mf-all').textContent = hidden.size ? 'All' : 'None';
}
function render() { // only the kinds the map has right now (crime once the story opens it, players online)
  const have = new Set(O.cats()), rows = CATS.filter(([k]) => have.has(k)), sig = rows.map(r => r[0]).join();
  if (sig === shownSig) return; shownSig = sig;
  const list = root.querySelector('.mf-list'); list.textContent = '';
  for (const [k, label, m] of rows) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mf-row'; b.dataset.cat = k;
    b.append(swatch(m), label); list.append(b);
  }
  sync();
}
export function initMapFilter(opts) {
  if (root || !opts.map) return; O = opts;
  if (!document.getElementById('mapfilter-css')) { const st = document.createElement('style'); st.id = 'mapfilter-css'; st.textContent = CSS; document.head.appendChild(st); }
  root = document.createElement('div'); root.id = 'mapfilter';
  root.innerHTML = '<div class="mf-head"><b>Show</b><button type="button" class="mf-all"></button><button type="button" class="mf-fold">Filter</button></div><div class="mf-list" role="group" aria-label="Show on the map"></div>';
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('mf-fold')) { b.textContent = root.classList.toggle('open') ? 'Done' : 'Filter'; return; }
    if (b.classList.contains('mf-all')) { if (hidden.size) hidden.clear(); else for (const r of root.querySelectorAll('.mf-row')) hidden.add(r.dataset.cat); }
    else if (b.dataset.cat) { const k = b.dataset.cat; if (hidden.has(k)) hidden.delete(k); else hidden.add(k); }
    save(); sync(); O.redraw();
  });
  for (const t of ['mousedown', 'mouseup', 'wheel', 'contextmenu']) root.addEventListener(t, e => e.stopPropagation(), { passive: true }); // the map under it doesn't pan, zoom or drop a waypoint
  opts.map.appendChild(root);
  new MutationObserver(() => { if (opts.map.classList.contains('show')) render(); }).observe(opts.map, { attributes: true, attributeFilter: ['class'] });
}
