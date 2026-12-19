// Achievements: 30 badges, each a line emblem (src/ui/icons.js) in a thin ring of its tier's colour. Saved locally.
// One unlock moment for all of them (STYLE.md): the horizon draws across the note and the emblem fades up.
//   initAchievements({ save, persist, bus, sfx, probe })   probe() -> live numbers (speed mph, air time, wanted, ...)
//   tickAchievements(dt)   unlock(id)   renderAchievements(el)
import { emit as emitEvent } from '../events.js';
import { svg } from './icons.js';
const TIER = { b: 'dust', s: 'bone', g: 'flare', p: 'ember' }; // bronze, silver, gold, top: palette names
// icon: a name in src/ui/icons.js. anim: kept in the data (older builds animated each badge its own way); unused.
const A = [
  ['first-wheels', 'First Wheels', 'Take a car that isn\'t yours.', 'b', 'key', 'stamp', s => s.cars >= 1],
  ['autobiography', 'Grand Theft Auto-mobile', 'Steal 25 cars.', 'g', 'key2', 'spin', s => s.cars >= 25],
  ['joyride', 'Joyride', 'Hit 100 mph.', 'b', 'gauge', 'zoom', (s, p) => p.mph >= 100],
  ['ludicrous', 'Ludicrous Speed', 'Hit 150 mph.', 'g', 'gauge2', 'warp', (s, p) => p.mph >= 150],
  ['air-time', 'Air Time', 'Three seconds airborne in a car.', 's', 'wing', 'float', (s, p) => p.airT >= 3],
  ['frequent-flyer', 'Frequent Flyer', 'Glide for a minute in total.', 'g', 'plane', 'float', s => (s.glide || 0) >= 60],
  ['fender-bender', 'Fender Bender', 'Total a car.', 'b', 'crash', 'shake', s => (s.wrecks || 0) >= 1],
  ['demolition-derby', 'Demolition Derby', 'Total 25 cars.', 'g', 'crash2', 'shake', s => (s.wrecks || 0) >= 25],
  ['chain-reaction', 'Chain Reaction', 'Three explosions within three seconds.', 's', 'boom', 'burst', (s, p) => p.chain >= 3],
  ['urban-renewal', 'Urban Renewal', 'Bring a building down.', 's', 'tower', 'drop', s => (s.buildings || 0) >= 1],
  ['wrecking-crew', 'Wrecking Crew', 'Bring down ten buildings.', 'p', 'tower2', 'drop', s => (s.buildings || 0) >= 10],
  ['lumberjack', 'Lumberjack', 'Knock down 25 trees.', 's', 'tree', 'flip', s => (s.trees || 0) >= 25],
  ['lights-out', 'Lights Out', 'Knock down ten street lights.', 'b', 'lamp', 'flip', s => (s.lamps || 0) >= 10],
  ['five-stars', 'Most Wanted', 'Reach five stars.', 'g', 'star5', 'burst', (s, p) => p.wanted >= 5],
  ['slippery', 'Slippery', 'Lose a three-star chase.', 's', 'ghost', 'fade', s => (s.evaded3 || 0) >= 1],
  ['busted', 'Read Your Rights', 'Get busted.', 'b', 'cuffs', 'stamp', s => s.busted >= 1],
  ['wasted', 'Respawn Required', 'Get wasted.', 'b', 'skull', 'shake', s => s.wasted >= 1],
  ['shopper', 'Retail Therapy', 'Buy a weapon from a dealer.', 'b', 'bag', 'zoom', s => (s.bought || 0) >= 1],
  ['fully-loaded', 'Fully Loaded', 'Max out any weapon upgrade.', 's', 'chevrons', 'warp', s => (s.maxUpgrades || 0) >= 1],
  ['arsenal', 'Walking Arsenal', 'Own every weapon.', 'p', 'crosshair', 'spin', (s, p) => p.ownedAll],
  ['courier', 'Signed, Sealed', 'Finish five courier jobs.', 's', 'box', 'drop', s => s.jobs >= 5],
  ['tourist', 'Tourist', 'Fast travel to five places.', 'b', 'pin', 'float', s => (s.travelled || []).length >= 5],
  ['collector', 'Car Collector', 'Keep three cars in your garage.', 's', 'garage', 'drop', (s, p) => p.garage >= 3],
  ['pimp', 'Showroom Ready', 'Fit five body-shop parts.', 'g', 'spanner', 'spin', s => (s.parts || 0) >= 5],
  ['sharpshooter', 'Sharpshooter', 'Ten headshots.', 'g', 'target', 'zoom', s => (s.headshots || 0) >= 10],
  ['social', 'Social Butterfly', 'Say something in online chat.', 'b', 'bubble', 'float', s => (s.chats || 0) >= 1],
  ['hopper', 'Server Hopper', 'Play on three different servers.', 's', 'globe', 'spin', s => (s.servers || []).length >= 3],
  ['rival', 'Rivalry', 'Take down another player.', 'g', 'swords', 'burst', s => (s.pvpKills || 0) >= 1],
  ['night-owl', 'Night Owl', 'Drive around at 3 a.m.', 'b', 'moon', 'fade', (s, p) => p.inCar && p.hour >= 3 && p.hour < 4],
  ['dancer', 'Dance Floor', 'Dance in the street.', 'b', 'note', 'warp', s => (s.danced || 0) >= 1],
];
export const ACHIEVEMENTS = A.map(([id, name, desc, tier, icon, anim, test]) => ({ id, name, desc, tier, icon, anim, test }));

// ---- emblems: the line icon in bone inside a ring of the tier's colour; locked ones in dust on dusk
export function badgeSVG(a, locked) {
  return `<span class="emb${locked ? ' off' : ''}" style="--tier:var(--${TIER[a.tier] || 'dust'})" aria-hidden="true">${svg(a.icon)}</span>`;
}

let O = null, live = { chain: 0, chainT: [] }, checkT = 0;
const queue = [];
export function initAchievements(o) {
  O = o; O.save.ach = O.save.ach || {};
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'achtoast'; document.body.appendChild(el);
  O.bus.on('car:destroyed', e => { if (e.byPlayer || e.vehicle?.driver === 'player') bump('wrecks'); });
  O.bus.on('building:collapsed', () => { const now = performance.now(); live.chainT.push(now); });
  O.bus.on('explosion', () => { const now = performance.now(); live.chainT = live.chainT.filter(t => now - t < 3000); live.chainT.push(now); live.chain = live.chainT.length; });
}
export function bump(k, n = 1) { const s = O.save.stats; s[k] = (s[k] || 0) + n; }
export function addTo(k, v) { const s = O.save.stats; const a = Array.isArray(s[k]) ? s[k] : (s[k] = []); if (!a.includes(v)) a.push(v); }
export function tickAchievements(dt) {
  checkT -= dt; if (checkT > 0 || !O) return; checkT = 0.5;
  const s = O.save.stats, p = Object.assign(O.probe(), { chain: live.chain });
  for (const a of ACHIEVEMENTS) if (!O.save.ach[a.id]) { let ok = false; try { ok = a.test(s, p); } catch (e) { } if (ok) unlock(a.id); }
}
export function unlock(id) {
  if (!O || O.save.ach[id]) return; const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
  O.save.ach[id] = Date.now(); O.persist(); queue.push(a); if (queue.length === 1) showNext();
  emitEvent('ach:unlock', { id }); // XP for it, once (src/progress.js)
}
function showNext() {
  const a = queue[0]; if (!a) return; const el = document.getElementById('achtoast');
  el.className = 'show'; el.setAttribute('role', 'status');
  el.innerHTML = `${badgeSVG(a)}<div class="ach-text"><small>Achievement</small><b>${a.name}</b><span>${a.desc}</span></div>`;
  if (O.sfx && O.sfx.achieve) O.sfx.achieve(a.tier);
  setTimeout(() => { el.classList.add('out'); }, 4200);
  setTimeout(() => { el.className = ''; queue.shift(); showNext(); }, 4800);
}
export function achievementCount() { return O ? Object.keys(O.save.ach).length : 0; }
export function renderAchievements(box) {
  box.textContent = ''; const got = O ? O.save.ach : {};
  for (const a of ACHIEVEMENTS) {
    const d = document.createElement('div'); d.className = 'ach-card' + (got[a.id] ? ' got' : ' locked');
    d.innerHTML = `${badgeSVG(a, !got[a.id])}<div><b>${a.name}</b><span>${a.desc}</span>${got[a.id] ? `<small>${new Date(got[a.id]).toLocaleDateString()}</small>` : ''}</div>`;
    box.append(d);
  }
}

const CSS = `
#achtoast{position:fixed;z-index:55;left:50%;top:calc(80px + env(safe-area-inset-top,0px));transform:translateX(-50%);display:none;align-items:center;gap:14px;
  padding:14px 22px 14px 14px;background:var(--glass);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid var(--hair);border-radius:12px;
  box-shadow:var(--lift);pointer-events:none;color:var(--bone)}
#achtoast::before{content:"";position:absolute;top:-1px;left:22px;right:22px;height:1px;background:var(--horizon);transform-origin:left;transform:scaleX(0)}
#achtoast.show{display:flex;animation:achIn var(--t-open) var(--ease) both}
#achtoast.show::before{animation:achLine 700ms 80ms var(--ease) both}
#achtoast.show .emb{animation:achEmb 420ms 360ms var(--ease) both}
#achtoast.out{animation:achOut var(--t-close) ease-in both}
@keyframes achIn{from{opacity:0;transform:translateX(-50%) translateY(6px)}}
@keyframes achLine{to{transform:scaleX(1)}}
@keyframes achEmb{from{opacity:0;transform:translateY(4px)}}
@keyframes achOut{to{opacity:0}}
.ach-text{display:flex;flex-direction:column;gap:3px}
.ach-text small{font:500 11px/1 var(--caps);letter-spacing:.24em;text-transform:uppercase;color:var(--dust)}
.ach-text b{font:600 22px/1.05 var(--ui);color:var(--bone)} .ach-text span{font:500 14px/1.25 var(--ui);color:var(--dust)}
/* the emblem: a thin ring in the tier's colour, the line icon in bone */
.emb{display:inline-grid;place-items:center;flex:none;width:52px;height:52px;border-radius:50%;color:var(--bone);font-size:26px;
  box-shadow:inset 0 0 0 1.5px var(--tier),0 0 0 4px rgb(var(--night-rgb) / .35)}
.emb .ic{stroke-width:1.6}
.emb.off{color:rgb(var(--dust-rgb) / .55);box-shadow:inset 0 0 0 1px var(--dusk)}
/* the menu grid */
.achgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:2px;max-height:60vh;overflow:auto;border-radius:10px}
.ach-card{display:flex;gap:14px;align-items:center;padding:12px 14px;background:var(--tile)}
.ach-card .emb{width:40px;height:40px;font-size:20px}
.ach-card div b{display:block;font:500 16px/1.2 var(--ui);color:var(--bone)} .ach-card div span{display:block;font:500 13px/1.35 var(--ui);color:var(--dust)}
.ach-card small{display:block;margin-top:3px;font:500 12px/1 var(--ui);color:var(--flare)}
.ach-card.locked div b{color:var(--dust)}
@media (prefers-reduced-motion:reduce){#achtoast.show,#achtoast.show::before,#achtoast.show .emb,#achtoast.out{animation:none}#achtoast.show::before{transform:none}}
`;
