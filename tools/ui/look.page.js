// The page side of tools/ui/look.mjs: the shell with a made-up player instead of a game.
import * as THREE from 'three';
import * as SHELL from '/src/ui/shell.js';
import { initPad } from '/src/ui/pad.js';
const $ = id => document.getElementById(id), S = { money: 12480, ach: { first: 1 }, wardrobe: { owned: {}, look: '' } }; let look = 3, fps = 60, blur = true, sens = 1, voices = true;
const SKY = { lock: false, freeze: false, hour: 17.5, wx: 'clear' };
SHELL.initShell({ THREE, gfx: { id: 'high', pick: 'high', name: 'high', preset: 'high', dynres: true }, ready: () => true, state: () => 'menu', startOnline() { }, startOffline() { }, toMenu() { }, toMenuScreen() { }, wear: async () => { }, cheat: () => false, credits() { },
  closet: { money: () => S.money, spend: () => true, ach: id => !!S.ach[id], level: () => 7, wardrobe: () => S.wardrobe, persist() { } }, blur: () => blur, setBlur: v => { blur = v; }, voices: () => voices, setVoices: v => { voices = v; }, fps: () => fps, setFps: n => { fps = n; },
  notify() { }, look: () => look, setLook: n => { look = n; }, sens: () => sens, setSens: v => { sens = v; }, sky: () => SKY, setSky: p => Object.assign(SKY, p), weathers: () => [['clear', 'Clear'], ['sunny', 'Sunny'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['santaana', 'Santa Ana']], chatClosed() { } });
const show = (id, on = true) => { const e = $(id); if (e) { e.hidden = !on; e.classList.toggle('show', on); e.classList.remove('quiet'); } return e; }, text = (id, t) => { const e = $(id); if (e) e.innerHTML = t; };
function map() { const c = $('minimap'), g = c.getContext('2d'), W = c.width; g.fillStyle = '#2a1c2c'; g.fillRect(0, 0, W, W); g.strokeStyle = '#b9a48c'; g.lineWidth = 7; g.lineCap = 'round'; for (const [a, b, x, y] of [[-20, 120, 240, 80], [60, -20, 110, 240], [150, -10, 170, 230], [-10, 190, 230, 170]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); }
  g.strokeStyle = '#ffc46b'; g.lineWidth = 4; g.beginPath(); g.moveTo(105, 105); g.lineTo(96, 60); g.lineTo(170, 80); g.stroke(); g.fillStyle = '#f5e9d3'; g.beginPath(); g.moveTo(105, 94); g.lineTo(113, 114); g.lineTo(105, 109); g.lineTo(97, 114); g.fill(); }
function hud(wanted) { for (const e of document.querySelectorAll('.hud')) e.hidden = false; for (const id of ['big', 'announce', 'plist', 'srvbadge', 'helpline']) show(id, false); map(); if (window.LOOKHUD) window.LOOKHUD(wanted); text('money', '$12,480'); text('clock', '5:42 PM'); text('streetname', 'Poway Road'); text('areaname', 'Old Poway'); text('dmph', '48'); show('dash');
  text('subs', '<b>Marco</b> Keep it under fifty through here, the deputies sit behind the feed store.'); text('objective', 'Get to the <b>shooting range</b>'); text('prompt', '<kbd>F</kbd> Get in'); }
window.look = (v, id) => {
  document.body.style.setProperty('background', window.LOOKBG ? `url(${window.LOOKBG}) center/cover` : '', 'important'); for (const e of document.querySelectorAll('canvas:not(#minimap):not(#charcv):not(#bigmapc)')) e.style.display = 'none';
  $('boot').hidden = v !== 'boot' && v !== 'ready'; $('boot').style.setProperty('display', $('boot').hidden ? 'none' : 'block', 'important'); $('pause').classList.remove('show', 'on', 'open'); $('pause').style.display = ''; for (const e of document.querySelectorAll('.modal,.hud')) e.hidden = true;
  if (v === 'boot') SHELL.bootProgress(0.62, 'Planting the hills…'); if (v === 'ready') SHELL.bootDone('Welcome to Poway');
  if (['menu', 'online', 'career', 'character', 'achievements', 'settings', 'controls', 'credits'].includes(v)) { if (v === 'menu') SHELL.showMenu(); else SHELL.openScreen(v); } else SHELL.hideMenu();
  if (v === 'name') $('namebox').hidden = false; if (v === 'account') $('acctbox').hidden = false; if (v === 'pause') $('pause').style.display = 'flex'; if (v === 'hud' || v === 'wanted') hud(v === 'wanted');
  if (v.startsWith('talk')) { hud(false); show('dash', false); return talk(v, id); }
  if (id && $(id)) $(id).focus();
};
// talking to somebody, with the game's own words: talk@7 the seventh person; talkhurt somebody shot in the leg; talkcop a deputy; talktold after they have said who they are
async function talk(v, id) {
  const [{ ctx }, { SOCIAL }, { converse }, { person }] = await Promise.all([import('/src/ctx.js'), import('/src/social.js'), import('/src/folk/talk.js'), import('/src/folk/who.js')]); let C = null; const n = +id || 1, m = person('look:' + n, n % 2 ? 'f' : 'm', 'suburb', '', 'normal'), p = { mind: m, isCop: v === 'talkcop' };
  const W = { hour: 17.5, rain: false, wind: false, hot: true, day: 3, gun: false, wanted: 0, bleeding: false, rep: 0, money: 500, zone: { name: 'Poway', kind: 'suburb' }, going: null, places: [['The park', 'the park', 420], ['Food', 'the taco shop', 90]].map(([what, name, d]) => ({ what, name, d, dir: 'north', x: 0, z: 0 })), news: [{ what: 'crash', where: 'the park', ago: 60 }], hurt: v === 'talkhurt' ? { where: 'leg' } : null, cop: v === 'talkcop', squad: 2, you: 'You' };
  ctx.town = { get now() { return C; }, get with() { return p; }, talk: () => (C = converse(m, W)), pick: k => C.pick(k), end() { C = null; } }; SOCIAL.interact(p); if (v === 'talktold') { SOCIAL.pick(0); SOCIAL.turn(1); }
}
if ($('boottip')) $('boottip').textContent = 'Off-road hills launch you further than you think.';
document.fonts.ready.then(() => setTimeout(() => { window.ready = { ok: 1 }; }, 900)); void initPad;
