// Menus and the online HUD: loading screen, main menu (servers, character, settings, controls), the username prompt,
// chat, kill feed and the Tab player list. index.html owns the game; it hands this module a few hooks:
//   ready()                 the world is built
//   startOffline()          free roam
//   arrive                  the way into the world (src/arrival.js): the cover, the place you'll stand, control
//   film                    the film before the game (src/story/opening.js); none: the loading screen and the cover as they are
//   playing(), resume()     a game is under way behind the menu; back to it
//   gone()                  a join was called off or failed: if the game behind the menu was on a server it left, it's over
//   startOnline(sid, name)  joined: drop into the world as that player (the account's name; on Firebase, the one typed)
//   toMenu()                back from the pause menu to the main menu (leaves the server)
//   wear(skin)              swap the player's avatar and look (resolves when loaded)
//   closet                  { money(), spend(n) -> bool, ach(id) -> bool, level(), wardrobe() -> { owned, look }, persist() }
//   gfx, setVoices(on), voices(), sens(), setSens(v)
import { svg as icon } from './icons.js';
import { NET, initNet, watchServers, ping, join, cancelJoin, leave, sendChat, on as onNet, serverName, validName, explain, prepare, checkName, hasSession, ACCOUNT } from '../online/net.js';
import { openAccount } from './account.js';
import { SERVERS, MAX_PLAYERS } from '../online/config.js';
import { HUMANS, skinList, skinLabel, skinRole, ensureAvatar, makeHuman, animHuman, splitSkin } from '../humans.js';
import { ITEMS, SLOTS, PALETTES, HEIGHTS, BUILDS, AVATAR_UNLOCK, decodeLook, joinSkin, lockOf, fits, dress as dressRig } from '../wardrobe.js';
import { CATEGORIES } from '../people.js';
import { ACHIEVEMENTS, renderAchievements, achievementCount, bump as achBump } from './achievements.js';
import { PRESETS, ORDER, saveGfx } from '../gfx.js';
import { SECTIONS, TUNE, tuneOf, setTune, isTuned } from '../settings.js';
import { remoteList, colorOf } from '../online/remote.js';
import { shownName, shownChat, onShownChange } from '../online/shown.js';
import { openCareer, closeCareer, renderOnlineBoard } from './career.js';

const $ = id => document.getElementById(id);
const PROFILE_KEY = 'pw-auto-online-profile';
export const profile = (() => { try { return Object.assign({ name: '', skin: '', names: {}, last: '' }, JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}')); } catch (e) { return { name: '', skin: '', names: {}, last: '' }; } })();
export function saveProfile() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let H = null, screen = null, unwatch = null, counts = {}, pings = {};
// the last player counts seen, shown at once (menu and server list) while fresh ones come in; older than 10 min, none
const ROOMS_KEY = 'pw-auto-online-rooms';
try { const r = JSON.parse(localStorage.getItem(ROOMS_KEY) || 'null'); if (r && r.c && Date.now() - r.at < 600000) counts = r.c; } catch (e) { }
function seen(c, ms) {
  counts = c; if (ms != null) for (const s of SERVERS) pings[s.id] = ms; // Nakama: one game server, one ping for all five
  try { localStorage.setItem(ROOMS_KEY, JSON.stringify({ c, at: Date.now() })); } catch (e) { }
}
const TIPS = [
  'Every server is the same Poway. Pick one with friends on it, or a quiet one to learn the roads.',
  'Space mid-air turns a jump into a glide. Off-road hills launch you further than you think.',
  'Hold Tab online to see who is on your server. Enter opens chat.',
  'Each gun shop keeps its own stock at its own prices. The people behind the counter lend you one to try, buy yours, and clean it.',
  'Bring a car into your garage to store it, repair it and tune it at the body shop.',
  'Police ignore car theft. The owner does not: they will take the next car and come after you.',
  'Running people over brings the Sheriff, but only up to two stars.',
  'Too slow? Settings has a Potato preset and dynamic resolution for older computers.',
];

// ---------------------------------------------------------------- loading screen
let tipI = 0, tipTimer = 0;
export function bootProgress(frac, msg) {
  const p = Math.max(0, Math.min(1, frac)) * 100;
  $('loadfill').style.width = p + '%'; $('loadcar').style.left = p + '%';
  if (msg) $('loadmsg').textContent = msg;
}
function nextTip() { const t = $('boottip'); t.style.opacity = 0; setTimeout(() => { t.textContent = TIPS[tipI++ % TIPS.length]; t.style.opacity = 1; }, 350); }
// The menu doesn't wait for the town: Enter works from the start, and the bar goes along to the menu's foot. A game picked
// before the town is there is kept, and starts by itself once it is.
let picked = null; // { go, scr }
const bar = to => $(to).append($('bootload'));
function bootButton(text, fn) {
  const go = $('bootgo'); go.firstChild.textContent = text + ' '; go.hidden = false; go.onclick = fn; go.focus();
  removeEventListener('keydown', bootKey); addEventListener('keydown', bootKey);
}
const bootKey = e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('bootgo').onclick(); } };
function bootLeave(scr) { removeEventListener('keydown', bootKey); picked = null; $('boot').classList.add('out'); setTimeout(() => { if (!picked) $('boot').hidden = true; }, 650); if (!H.ready()) bar('menuload'); showMenu(scr); }
function bootOpen() { const sid = wish.get(); bootButton(sid ? `Join ${serverName(sid)}` : 'Enter Poway', () => { bootLeave(sid ? 'online' : undefined); if (sid) joinWish(sid); }); }
export function whenBuilt(go, straight = true) { // true: it's there. false: go is kept for when it is, and the film runs over the loading screen meanwhile (straight: nothing is asked before you're in)
  if (H.ready()) return true;
  const scr = screen; hideMenu(); picked = { go, scr }; bar('bootbar'); $('boot').hidden = false; $('boot').classList.remove('out'); const back = () => { if (H.film) H.film.drop(); bootLeave(scr); }; bootButton('Back to menu', back); if (straight && H.film) H.film.early('Building Poway', { back, bar: $('bootload') }); return false;
}
export function bootDone(msg) {
  bootProgress(1, msg); clearInterval(tipTimer); bootLabel('Ready'); warmUp(); // loading is over: get the connection ready while the player looks up
  if (picked) { const p = picked; bootLeave(p.scr); setTimeout(() => { p.go(); if (H.film && !H.arrive.on) H.film.drop(); }, 0); } // (it didn't lead straight in: something is asked first)
  else if (!$('menu').hidden) { setTimeout(() => { $('menuload').hidden = true; }, 2500); H.arrive.aim(screen === 'online' ? 'online' : 'solo'); }
}
export function bootFail(msg) { $('loadmsg').textContent = msg; clearInterval(tipTimer); bootLabel('Stopped'); }
function bootLabel(t) { const l = document.querySelector('.boot-label'); if (l) l.textContent = t; } // the caption beside the status

// A server to join as soon as the game has loaded: from a link (?join=asgard, to send to a friend), or the one picked
// just before signing in (loading the account's save starts the page again: src/online/cloud.js).
const WISH_KEY = 'pw-auto-online-join';
const wish = {
  set(sid) { try { if (sid) sessionStorage.setItem(WISH_KEY, JSON.stringify({ sid, at: Date.now() })); else sessionStorage.removeItem(WISH_KEY); } catch (e) { } },
  get() {
    let sid = ''; try { const w = JSON.parse(sessionStorage.getItem(WISH_KEY) || 'null'); if (w && Date.now() - w.at < 20 * 60000) sid = w.sid; } catch (e) { }
    if (!sid && !linkUsed) sid = String(new URLSearchParams(location.search).get('join') || '').toLowerCase(); return SERVERS.some(s => s.id === sid) ? sid : '';
  },
};
let linkUsed = false;
// the line under the servers: why you're here (thrown out, a join that failed), which stays until you do something, and
// what the connection is doing
let why = '', doing = '';
function say(t, reason) { if (reason !== undefined) why = reason; doing = t; $('netstate').textContent = [why, t].filter(Boolean).join(' '); }
async function joinWish(sid) {
  linkUsed = true; wish.set(null);
  for (let i = 0; i < 100 && !NET.ready && (!doing || /^Connecting/.test(doing)) && screen === 'online'; i++) await new Promise(r => setTimeout(r, 100)); // (openServers signs in, and says so when it can't)
  if (NET.ready && screen === 'online') pickServer(sid);
}

// ---------------------------------------------------------------- main menu
export function showMenu(scr) {
  if (H && H.film) H.film.prep(); // (the loading screen has had its turn)
  $('menu').hidden = false; $('menu').style.display = ''; $('menu').classList.toggle('over', !!(H && H.playing && H.playing()));
  updateOnlineSub(); warmUp();
  open(scr || (H && H.ready() ? null : null));
}
// played online from this browser before: sign in and count the players now, so "Play online" says who's on and the
// server list opens ready (a first visit makes its guest account only when it asks for the list)
function warmUp() {
  if (!hasSession() || NET.server) return;
  initNet().then(ok => {
    if (!ok) return;
    if (!unwatch) watchServers((c, ms) => { seen(c, ms); updateOnlineSub(); if (screen === 'online') renderServers(); }, 0);
    // signed in: open the game socket now, so its handshake (the slowest part of a join) is done before a server is picked
    if (ACCOUNT) ACCOUNT.load().then(a => { if (a.login && !NET.server) prepare(); }).catch(() => { });
  }).catch(() => { });
}
const warmRoom = sid => { if (ACCOUNT && ACCOUNT.info().login && !NET.server) prepare(sid); }; // pointing at a server: ask for its room before the click
export function hideMenu() { $('menu').hidden = true; if (H && H.arrive) H.arrive.aim(null); closeChar(); if (unwatch) { unwatch(); unwatch = null; } screen = null; }
function open(name) {
  for (const id of ['online', 'career', 'character', 'achievements', 'settings', 'controls', 'credits']) { const e = $('scr-' + id); if (e) e.hidden = id !== name; }
  for (const b of document.querySelectorAll('#mnav [data-go]')) b.classList.toggle('on', b.dataset.go === name);
  if (screen === 'character' && name !== 'character') closeChar();
  if (screen === 'career' && name !== 'career') closeCareer();
  if (screen === 'online' && name !== 'online' && unwatch) { unwatch(); unwatch = null; }
  screen = name;
  if (H && H.arrive && H.ready() && !(H.playing && H.playing())) H.arrive.aim(name === 'online' ? 'online' : 'solo'); // the world where you're about to start streams in meanwhile
  if (name === 'online') openServers(); else why = '';
  if (name === 'character') openChar();
  if (name === 'career') openCareer();
  if (name === 'settings') openSettings();
  if (name === 'achievements') renderAchievements($('achgrid'));
  if (name === 'credits' && H && H.credits) H.credits($('creditlist'));
  achSub();
}
export function achSub() { const e = $('achsub'); if (e) e.textContent = `${achievementCount()} / ${ACHIEVEMENTS.length}`; }

// ---------------------------------------------------------------- servers
// The list is made once and then only its numbers change: made afresh every four seconds, it lost the click that was
// under way and the keyboard's place in it.
const rowsOf = new Map(); // server id -> its parts
function renderServers() {
  const box = $('servers');
  if (!rowsOf.size) {
    box.textContent = '';
    for (const s of SERVERS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'srv';
      const title = document.createElement('b'); title.textContent = s.name;
      const tag = document.createElement('i'); tag.textContent = s.tag;
      const meta = document.createElement('div'); meta.className = 'meta';
      const left = document.createElement('span'), num = document.createTextNode(''), right = document.createElement('span'); left.innerHTML = '<span class="dot"></span>'; left.append(num); meta.append(left, right);
      const bar = document.createElement('div'); bar.className = 'bar'; const fill = document.createElement('i'); bar.append(fill);
      b.append(title, tag, meta, bar); b.onclick = () => pickServer(s.id); b.onpointerenter = b.onfocus = () => warmRoom(s.id);
      box.append(b); rowsOf.set(s.id, { b, num, right, fill });
    }
  }
  for (const s of SERVERS) {
    const r = rowsOf.get(s.id), n = counts[s.id] || 0, full = n >= MAX_PLAYERS && NET.server !== s.id;
    r.b.classList.toggle('full', full); r.b.disabled = !NET.ready || full; r.num.data = `${n}/${MAX_PLAYERS} players`; r.right.textContent = pings[s.id] != null ? pings[s.id] + ' ms' : ''; r.fill.style.width = (n / MAX_PLAYERS * 100) + '%';
  }
}
async function openServers() {
  renderServers();
  say(NET.ready ? '' : 'Connecting…');
  let ok = false;
  try { ok = await initNet(); } catch (e) { console.warn('[net] init', e); say(explain(e) + ' '); const r = document.createElement('button'); r.className = 'mbtn small'; r.textContent = 'Try again'; r.onclick = () => openServers(); $('netstate').append(r); return; }
  if (!ok) { say('Online isn’t set up in this build.'); return; }
  if (screen !== 'online') return; // left the list while signing in
  say('');
  renderServers(); renderAcct(); // signed in: the servers can be picked now, counts or not
  if (!unwatch) unwatch = watchServers((c, ms) => { seen(c, ms); renderServers(); updateOnlineSub(); if (doing === SILENT) say(''); }, undefined, () => { if (screen === 'online' && !joining) say(SILENT); });
  prepare(); // open the connection a join needs while they choose
  renderOnlineBoard();
  if (NET.backend !== 'nakama') for (const s of SERVERS) ping(s.id).then(ms => { pings[s.id] = ms; if (screen === 'online') renderServers(); });
}
const SILENT = 'The game server isn’t answering. Trying again…';
function updateOnlineSub() { const tot = Object.values(counts).reduce((a, b) => a + b, 0); $('onlinesub').textContent = tot ? `${tot} online` : ''; }

// ---------------------------------------------------------------- who you play as
// With the game server, the rooms are for accounts: you join under your account's name, and a browser that isn't
// signed in to one is asked to sign in or create one first (src/ui/account.js). On Firebase there are no accounts,
// so the name box below asks for a name each time.
async function pickServer(sid) {
  const me = ACCOUNT && ACCOUNT.info(); if (joining || !whenBuilt(() => pickServer(sid), !!me && (!!me.login || !me.loaded))) return; // one at a time: a second click changes nothing
  if (NET.server === sid && NET.connected && H.playing && H.playing()) { H.resume(); return; } // already there: back to the game
  if (!ACCOUNT) { askName(sid); return; }
  const a = ACCOUNT.info(); if (a.login) { joinAs(sid, a.username); return; }
  if (a.loaded) { needAccount(sid); return; }
  joinAs(sid, null); // whether this browser is signed in isn't known yet: asked for behind the cover
}
function needAccount(sid, mode) {
  wish.set(sid); // signing in may start the page again: it comes back to this server
  openAccount(mode || (ACCOUNT.lastName() ? 'signin' : 'create'), { onDone: info => { wish.set(null); renderAcct(); joinAs(sid, info.username); }, onClose: () => wish.set(null) });
}
function renderAcct() {
  const box = $('acctline'); if (!box) return;
  if (!ACCOUNT || !NET.ready) { box.hidden = true; return; }
  const a = ACCOUNT.info(); box.hidden = false; box.textContent = '';
  const p = document.createElement('span'), btn = (t, fn, primary) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mbtn small' + (primary ? ' primary' : ''); b.textContent = t; b.onclick = fn; return b; };
  if (a.login) {
    p.innerHTML = `<b>${esc(a.username)}</b>`;
    box.append(p, btn('Switch', () => openAccount('signin', { onDone: renderAcct })), btn('Sign out', async () => {
      if (!confirm('Sign out?')) return;
      await ACCOUNT.signOut().catch(e => console.warn('[account] sign out', e)); renderAcct();
    }));
  } else {
    box.append(btn('Sign in', () => openAccount('signin', { onDone: renderAcct }), !!ACCOUNT.lastName()), btn('Create account', () => openAccount('create', { onDone: renderAcct }), !ACCOUNT.lastName()));
  }
}
onNet('account', () => { if (screen === 'online') renderAcct(); });
// One join at a time. The cover comes up on the click, with a way back; behind it the room is joined and the place you'll
// stand is built, side by side. Every way it can end comes through here: in the world, or the menu with a reason.
let joining = null; // { sid } while one is under way
async function attempt(sid, name) { // -> { ok } | { ok: false, err } | { ok: false, off } (called off)
  if (joining) return { ok: false, off: true };
  const my = joining = { sid }, A = H.arrive, back = () => { if (A) A.cancel(); if (joining === my) { joining = null; cancelJoin(); my.off(); } else leave(); if (H.gone) H.gone(); renderServers(); }; // (in the room already, the ground still building: out of it again)
  const called = new Promise(r => { my.off = () => r({ ok: false, off: true }); });
  say('', ''); if (A && !A.begin('online', { text: `Joining ${serverName(sid)}`, back })) { joining = null; return { ok: false, off: true }; }
  let res = null;
  if (!name) { // who are you? (a returning visit, quicker than its own sign-in)
    const a = await Promise.race([ACCOUNT.load().catch(() => null), called, new Promise(r => setTimeout(r, 8000, null))]);
    if (joining !== my) return { ok: false, off: true };
    if (!a) res = { ok: false, err: explain('timeout') }; else if (!a.login) res = { ok: false, account: true }; else name = a.username;
  }
  res = res || await Promise.race([join(sid, name, profile.skin || HUMANS.player || '', Object.assign(H.state(), A ? A.state() : null, { spd: 0, dead: 0, hp: 100, w: '', aim: false, car: null, ride: null, air: null })).catch(e => ({ ok: false, err: explain(e) })), called]);
  if (joining !== my) return { ok: false, off: true };
  joining = null; if (!res.ok) { if (A) A.cancel(); if (H.gone) H.gone(); }
  return res;
}
async function joinAs(sid, name) {
  const res = await attempt(sid, name);
  if (res.ok) { joined(sid, NET.name || name); return; }
  if (res.off) return;
  if (res.account) { needAccount(sid); return; }
  say('', res.err); renderServers();
  if (ACCOUNT && /sign in|account/i.test(res.err || '')) needAccount(sid, /allowed/i.test(res.err) ? 'create' : '');
}
function joined(sid, actualName) {
  profile.name = actualName; profile.names[sid] = actualName; profile.last = sid; saveProfile();
  $('namebox').hidden = true;
  chatClear(); sysChat(`Joined ${serverName(sid)} as ${actualName}. Enter to chat, hold L for players.`);
  H.startOnline(sid, actualName);
}

// ---------------------------------------------------------------- username prompt (Firebase: every join)
let naming = null;
function askName(sid) {
  naming = sid;
  $('namesrv').textContent = 'Joining ' + serverName(sid);
  $('nameerr').textContent = '';
  $('namein').value = profile.names[sid] || profile.name || '';
  $('namebox').hidden = false; $('namein').focus(); $('namein').select();
  prepare(sid); // the room, while they look at the name
  nameCheck(0);
}
// says whether the name in the box is yours, free or taken while it's typed, so Join doesn't find out the slow way
let checkT = 0;
function nameNote(t, ok) { const e = $('nameerr'); e.textContent = t; e.classList.toggle('hint', !!ok); }
function nameCheck(wait = 350) {
  clearTimeout(checkT); nameNote('', true);
  const name = $('namein').value.trim(); if (!name) return;
  checkT = setTimeout(async () => {
    if (!validName(name)) { if (name.length >= 3 || /[^A-Za-z0-9_]/.test(name)) nameNote('Use 3 to 16 letters, numbers or underscores.'); return; }
    const r = await checkName(name).catch(() => null);
    if ($('namein').value.trim() !== name || $('namebox').hidden || !r) return;
    if (r.mine) nameNote(`That's you.`, true);
    else if (r.locked) nameNote(`You're signed in as ${r.locked}, so you'll join as ${r.locked}.`, true);
    else if (r.free) nameNote(`${name} is free.`, true);
    else nameNote(r.alt ? `${name} is taken. Join as ${r.alt}, or pick another.` : `${name} is taken. Pick another.`);
  }, wait);
}
async function submitName(e) {
  e.preventDefault(); if (joining) return;
  const name = $('namein').value.trim(), sid = naming;
  clearTimeout(checkT);
  if (!validName(name)) { nameNote('Use 3 to 16 letters, numbers or underscores.'); return; }
  $('namebox').hidden = true; // (the cover says it is joining)
  const res = await attempt(sid, name);
  if (res.ok) { joined(sid, NET.name || name); return; }
  if (res.off) return;
  $('namebox').hidden = false; $('namein').focus(); nameNote(res.err);
}

// ---------------------------------------------------------------- character: who you are and what you wear, with a turntable preview
// The look being edited is `ed` (an avatar plus src/wardrobe.js's look); it shows on the turntable as you try things
// on, locked or not, and the button below says what it takes to wear it: nothing, money, or something to earn first.
// What you own lives in the save (H.closet.wardrobe().owned: "hat:cowboy", "skin:Fire_Male_01"), what you wear in your
// profile's skin ("Male_Adult_18~a21…"), and the cloud save carries both.
let cv = null, cr = null, cscene = null, ccam = null, crig = null, craf = 0, csex = '', ccat = '', clast = 0, ctab = 'person', cdrag = null, cspin = 0;
let ed = null; // { avatar, L }
const worn = () => profile.skin || HUMANS.player || '';
const C = () => ({ owned: id => !!H.closet.wardrobe().owned[id], ach: id => H.closet.ach(id), level: () => H.closet.level() });
const avatarKind = n => { const a = HUMANS.manifest && HUMANS.manifest.avatars.find(x => x.name === n); return a ? a.kind : 'civilian'; };
const avatarLock = n => lockOf(AVATAR_UNLOCK[avatarKind(n)], 'skin:' + n, C());
const itemLock = (slot, i) => { const it = ITEMS[slot][i]; return it && it.id !== 'none' ? lockOf(it, slot + ':' + it.id, C()) : null; };
const achName = id => { const a = ACHIEVEMENTS.find(x => x.id === id); return a ? a.name : id; };
const needText = k => !k ? '' : k.price ? `$${k.price.toLocaleString()}` : k.need === 'ach' ? `Earn “${achName(k.id)}”` : `Career level ${k.lvl}`;
// the edited look as this person can wear it: someone in a hood or a helmet keeps it (the hat you picked waits for
// someone bare-headed), the same for glasses over a mask or a visor
function fitted() { const L = JSON.parse(JSON.stringify(ed.L)); for (const [slot] of SLOTS) if (!fits(ed.avatar, slot)) L[slot] = [0, 0]; return L; }
const edSkin = () => joinSkin(ed.avatar, fitted());
function lockList() { // everything in the edited look that isn't yours yet: [{ id, lock }]
  const out = [], a = avatarLock(ed.avatar), L = fitted(); if (a) out.push({ id: 'skin:' + ed.avatar, lock: a });
  for (const [slot] of SLOTS) { const k = itemLock(slot, L[slot][0]); if (k) out.push({ id: slot + ':' + ITEMS[slot][L[slot][0]].id, lock: k }); }
  return out;
}
function openChar() {
  const list = $('charitems');
  if (!HUMANS.manifest || !H.ready()) { list.textContent = 'People are still loading…'; setTimeout(() => { if (screen === 'character') openChar(); }, 800); return; }
  if (!ed) { keepWorn(); const s = splitSkin(worn()); ed = { avatar: s.avatar || HUMANS.player, L: decodeLook(s.look) }; }
  for (const b of $('chartabs').children) b.onclick = () => { ctab = b.dataset.t; renderTab(); };
  renderTab(); preview();
}
function renderTab() {
  for (const b of $('chartabs').children) b.classList.toggle('on', b.dataset.t === ctab);
  $('cpane-person').hidden = ctab !== 'person'; $('cpane-wear').hidden = !ITEMS[ctab]; $('cpane-body').hidden = ctab !== 'body';
  if (ctab === 'person') renderSkins(); else if (ITEMS[ctab]) renderItems(); else renderBody();
}
function itemButton(label, sub, on, lock, click) {
  const b = document.createElement('button'); b.textContent = label;
  const r = document.createElement('small'); r.textContent = sub; b.append(r);
  if (on) b.classList.add('sel'); if (lock) b.classList.add(lock.price ? 'buy' : 'locked'); b.onclick = click; return b;
}
function renderSkins() {
  if (!ed) return; const q = $('charq').value.trim().toLowerCase(), list = $('charitems'); list.textContent = '';
  for (const s of skinList()) {
    if (csex && s.sex !== csex) continue;
    if (ccat && s.category !== ccat) continue;
    if (q && !(s.label + ' ' + s.role).toLowerCase().includes(q)) continue;
    const k = avatarLock(s.name), b = itemButton(s.label, k ? needText(k) : s.role, s.name === ed.avatar, k, () => { ed.avatar = s.name; renderSkins(); preview(); });
    b.dataset.n = s.name; if (s.name === splitSkin(worn()).avatar) b.classList.add('worn'); list.append(b);
  }
}
function renderItems() {
  const slot = ctab, list = $('wearitems'), cur = ed.L[slot], sw = $('swatches'); list.textContent = ''; sw.textContent = '';
  if (!fits(ed.avatar, slot)) {
    const p = document.createElement('p'); p.className = 'fine';
    p.textContent = slot === 'hat' ? `${skinLabel(ed.avatar)} keeps their own headwear. Pick someone bare-headed to wear a hat.` : `${skinLabel(ed.avatar)} already has something over their eyes.`;
    list.append(p); return;
  }
  ITEMS[slot].forEach((it, i) => {
    const k = itemLock(slot, i), owned = it.id !== 'none' && !k && (it.price || it.ach || it.lvl);
    list.append(itemButton(it.name, k ? needText(k) : it.id === 'none' ? '' : owned ? 'Yours' : 'Free', i === cur[0], k, () => { ed.L[slot] = [i, i === cur[0] ? cur[1] : 0]; renderItems(); preview(); }));
  });
  const it = ITEMS[slot][cur[0]];
  if (it && it.id !== 'none') (PALETTES[it.pal] || []).forEach(([name, hex], ci) => {
    const b = document.createElement('button'); b.title = name; b.style.background = hex; if (ci === cur[1]) b.classList.add('on');
    b.onclick = () => { ed.L[slot] = [cur[0], ci]; renderItems(); preview(); }; sw.append(b);
  });
}
const talls = new Map(); // how tall each person stands as made (metres, hair included)
function tallness(n) { const P = HUMANS.proto.get(n); if (!P) return 1.75; if (!talls.has(n)) talls.set(n, new H.THREE.Box3().setFromObject(P.root).max.y); return talls.get(n); }
function renderBody() {
  const h = $('charh'), b = $('charb');
  h.max = HEIGHTS.length - 1; h.value = ed.L.h; b.max = BUILDS.length - 1; b.value = ed.L.b;
  const label = () => { $('charhv').textContent = `${Math.round(100 * tallness(ed.avatar) * HEIGHTS[ed.L.h])} cm`; $('charbv').textContent = ['Slight', 'Lean', 'Average', 'Sturdy', 'Broad', 'Heavyset'][ed.L.b] || ''; };
  h.oninput = () => { ed.L.h = +h.value; label(); preview(); }; b.oninput = () => { ed.L.b = +b.value; label(); preview(); }; label();
}
// the button under the turntable: what wearing this look takes
function charButton() {
  const btn = $('wearbtn'), locks = lockList(), cost = locks.reduce((s, x) => s + (x.lock.price || 0), 0), earn = locks.find(x => !x.lock.price);
  $('charcash').textContent = `$${Math.max(0, H.closet.money()).toLocaleString()}`;
  if (earn) { btn.textContent = `Locked: ${needText(earn.lock)}`; btn.disabled = true; return; }
  if (cost) { btn.textContent = `Buy for $${cost.toLocaleString()}`; btn.disabled = H.closet.money() < cost; return; }
  const skin = edSkin(); btn.textContent = skin === worn() ? 'Wearing this' : 'Wear this'; btn.disabled = skin === worn();
}
async function preview() {
  const name = ed.avatar, skin = edSkin();
  $('charname').textContent = name ? skinLabel(name) : ''; $('charrole').textContent = name ? skinRole(name) : ''; charButton();
  if (!name || !HUMANS.ready) return;
  const THREE = H.THREE;
  if (!cr) {
    cv = $('charcv'); cr = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); cr.setPixelRatio(Math.min(devicePixelRatio, 1.5)); cr.outputColorSpace = THREE.SRGBColorSpace;
    cscene = new THREE.Scene(); ccam = new THREE.PerspectiveCamera(30, 36 / 46, 0.1, 20); ccam.position.set(0, 1.05, 4.6); ccam.lookAt(0, 0.92, 0);
    cscene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a2a1a, 1.4)); const d = new THREE.DirectionalLight(0xffe2c4, 2.2); d.position.set(2, 3, 3); cscene.add(d);
    const r = new THREE.DirectionalLight(0xff7a2f, 1.2); r.position.set(-2, 1.5, -2); cscene.add(r);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })); floor.rotation.x = -Math.PI / 2; cscene.add(floor);
    cv.onpointerdown = e => { cdrag = { x: e.clientX, spin: cspin }; cv.setPointerCapture(e.pointerId); }; // drag to turn them round
    cv.onpointermove = e => { if (cdrag) cspin = cdrag.spin + (e.clientX - cdrag.x) * 0.012; };
    cv.onpointerup = cv.onpointercancel = () => { cdrag = null; };
  }
  if (crig && crig.name === name) { dressRig(THREE, crig, HUMANS.proto.get(name).root, splitSkin(skin).look); return; } // same person: just change what they wear
  const ok = await ensureAvatar(name); if (!ok || ed.avatar !== name || screen !== 'character') return;
  const nr = makeHuman(skin); if (!nr) return;
  if (cr.compileAsync) await cr.compileAsync(nr.g, ccam, cscene).catch(() => { }); // compile off the frame, then swap
  if (ed.avatar !== name || screen !== 'character') return;
  if (crig) cscene.remove(crig.g); crig = nr; cscene.add(crig.g);
  if (edSkin() !== skin) dressRig(THREE, crig, HUMANS.proto.get(name).root, splitSkin(edSkin()).look); // changed while it loaded
  // the preview runs at 30 fps and only resizes its canvas when the box changes (setSize every frame reallocates it)
  if (!craf) { clast = performance.now(); let cw = 0, ch = 0, acc = 0; const loop = t => { craf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - clast) / 1000); clast = t; acc += dt; if (acc < 1 / 30) return;
    if (!cdrag) cspin += acc * 0.6; if (crig) { crig.g.rotation.y = cspin; animHuman(crig, 0, acc, null); } acc = 0;
    const w = cv.clientWidth || 360, h = cv.clientHeight || 460; if (w !== cw || h !== ch) { cw = w; ch = h; cr.setSize(w, h, false); } cr.render(cscene, ccam); }; craf = requestAnimationFrame(loop); }
}
function closeChar() { if (craf) cancelAnimationFrame(craf); craf = 0; }
export function previewOpen() { return craf !== 0 && screen === 'character'; }
async function wear() {
  const locks = lockList(); if (locks.some(x => !x.lock.price)) return;
  const cost = locks.reduce((s, x) => s + x.lock.price, 0);
  if (cost) { if (!H.closet.spend(cost)) return; const W = H.closet.wardrobe(); for (const x of locks) W.owned[x.id] = Date.now(); H.closet.persist(); }
  const skin = edSkin(); $('wearbtn').disabled = true;
  const ok = await H.wear(skin); if (!ok) { charButton(); return; }
  profile.skin = skin; saveProfile(); H.closet.wardrobe().look = skin; H.closet.persist();
  renderTab(); charButton(); $('skinsub').textContent = skinLabel(skin);
}
// what you wore before the wardrobe came in stays yours, uniform or not
function keepWorn() {
  const w = splitSkin(worn()).avatar; if (!w || !H || !H.closet) return;
  if (AVATAR_UNLOCK[avatarKind(w)]) { const W = H.closet.wardrobe(); if (!W.owned['skin:' + w]) { W.owned['skin:' + w] = Date.now(); H.closet.persist(); } }
}

// ---------------------------------------------------------------- settings
let pick = null, sec = 'graphics', dyn = null; const atLoad = new Map(TUNE.filter(t => t.load).map(t => [t, tuneOf(t.id)]));
// the rows of src/settings.js, built once: a slider from 1 to 10 (5: as the game comes) or a switch
function buildRows() {
  for (const [id, label] of SECTIONS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.s = id; b.setAttribute('role', 'tab'); b.textContent = label; b.onclick = () => { sec = id; openSettings(); }; $('settabs').append(b); }
  for (const t of TUNE) {
    const l = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input'), o = document.createElement('output'); l.className = (t.sw ? 'check' : 'range') + ' tile'; l.dataset.tune = t.id;
    s.append(t.label, document.createElement('small')); i.type = t.sw ? 'checkbox' : 'range'; if (!t.sw) Object.assign(i, { min: 1, max: 10, step: t.step || 1 }); l.append(s, i); if (!t.sw) l.append(o);
    i.addEventListener('input', () => { setTune(t.id, t.sw ? i.checked : +i.value); showRows(); if (['picture', 'world', 'camera', 'display'].includes(t.sec)) aside(l, i); });
    $('scr-settings').querySelector(`[data-sec="${t.sec}"] .seglist`).append(l);
  }
  $('setreset').onclick = () => { for (const t of TUNE) if (t.sec === sec) setTune(t.id, null); showRows(); };
}
let asideT = 0; // over a paused game the menu steps aside while a setting moves: that row, and the world it changes
function aside(l, i) {
  const M = $('menu'), back = () => { if (i.matches(':active')) { asideT = setTimeout(back, 300); return; } M.classList.remove('aside'); l.classList.remove('held'); };
  if (!M.classList.contains('over')) return; clearTimeout(asideT); for (const o of M.querySelectorAll('.held')) if (o !== l) o.classList.remove('held'); M.classList.add('aside'); l.classList.add('held'); asideT = setTimeout(back, 900);
}
function showRows() {
  for (const t of TUNE) if (t.sec === sec) {
    const l = $('scr-settings').querySelector(`[data-tune="${t.id}"]`), i = l.querySelector('input'), v = tuneOf(t.id), why = H.cant(t.id) || (H.look() < (t.look || 0) ? 'Needs the ' + (t.look > 1 ? 'Realistic look.' : 'look switched on.') : '');
    if (t.sw) i.checked = v; else { i.value = v; l.querySelector('output').textContent = v; } i.disabled = !!why; l.classList.toggle('off', !!why); l.querySelector('small').textContent = why || t.note || '';
  }
  $('mblur').disabled = !H.gfx.blur; $('mblur').closest('.tile').classList.toggle('off', !H.gfx.blur);
  $('setreset').hidden = !isTuned(sec); $('gfxapply').hidden = pick === H.gfx.pick && $('dynres').checked === H.gfx.dynamic && ![...atLoad].some(([t, v]) => tuneOf(t.id) !== v);
}
const clockLabel = h => { const m = Math.round(h * 60) % 1440, hh = Math.floor(m / 60); return `${(hh + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };
function openSettings() {
  const G = H.gfx; pick = pick || G.pick; if (dyn === null) dyn = G.dynamic;
  for (const b of $('settabs').children) { const on = b.dataset.s === sec; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.hidden = b.dataset.s === 'progress' && $('newgame').hidden; }
  for (const g of $('scr-settings').querySelectorAll('[data-sec]')) g.hidden = g.dataset.sec !== sec;
  const box = $('presets'); box.textContent = '';
  for (const id of ORDER) {
    const P = PRESETS[id], b = document.createElement('button'); b.className = 'preset' + (id === pick ? ' on' : '');
    const t = document.createElement('b'); t.textContent = P.label; const n = document.createElement('span'); n.textContent = P.note; b.append(t, n);
    if (G.auto && id === G.id) { const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'Recommended'; b.prepend(tag); }
    b.onclick = () => { pick = id; openSettings(); };
    box.append(b);
  }
  $('gfxnote').textContent = G.auto ? `Picked “${PRESETS[G.id].label}” for this computer. Change it if the game feels slow or looks rough.` : `Using “${PRESETS[G.pick].label}”${G.fit ? ', fitted to this computer: the same light and sky, drawn a lighter way so it keeps running smoothly' : ''}.`;
  $('dynres').checked = dyn; $('voiceson').checked = H.voices(); $('mblur').checked = H.blur();
  for (const b of $('fpsseg').children) { b.classList.toggle('on', +b.dataset.f === H.fps()); b.onclick = () => { H.setFps(+b.dataset.f); openSettings(); }; }
  for (const b of $('lookseg').children) { b.classList.toggle('on', +b.dataset.l === H.look()); b.onclick = () => { H.setLook(+b.dataset.l); openSettings(); }; }
  const sky = H.sky(); $('skylock').checked = sky.lock; $('wxfreeze').checked = !!sky.freeze; $('skyset').classList.toggle('off', !sky.lock && !sky.freeze);
  $('skyhour').value = sky.hour; $('skyhourv').textContent = clockLabel(sky.hour);
  const wx = $('skywx'); wx.textContent = '';
  for (const [k, name] of H.weathers()) { const b = document.createElement('button'); b.textContent = name; b.classList.toggle('on', k === sky.weather); b.onclick = () => { H.setSky({ weather: k }); openSettings(); }; wx.append(b); }
  showRows();
}
function applyGfx() { saveGfx(pick, $('dynres').checked); location.reload(); }

// ---------------------------------------------------------------- chat, kill feed, player list
let chatOpen = false;
export function isChatOpen() { return chatOpen; }
export function openChat() { chatOpen = true; $('chat').hidden = false; $('chatin').placeholder = NET.server ? 'Say something…' : 'Offline: nobody to talk to'; $('chat').classList.add('open'); $('chatform').hidden = false; $('chatin').value = ''; $('chatin').focus(); }
let chatClosedT = -1e9;
export function chatClosedAgo() { return performance.now() - chatClosedT; } // ms since the chat box closed
export function closeChat() { const was = chatOpen; chatOpen = false; if (was) { chatClosedT = performance.now(); if (H && H.chatClosed) H.chatClosed(); } if (!NET.server) $('chat').hidden = true; $('chat').classList.remove('open'); $('chatform').hidden = true; $('chatin').blur(); }
function chatLine(html, cls) { // html: a string, or a function that makes it (redrawn when the bad-words setting changes)
  const log = $('chatlog'), d = document.createElement('div'); d.className = 'cm ' + (cls || ''); if (typeof html === 'function') d._html = html; d.innerHTML = d._html ? d._html() : html; log.append(d);
  while (log.children.length > 60) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  setTimeout(() => { d.style.opacity = 0.0; }, 12000);
}
function sysChat(t) { chatLine(typeof t === 'function' ? () => esc(t()) : esc(t), 'sys'); }
function chatClear() { $('chatlog').textContent = ''; }
function onChat(m) { chatLine(() => `<b style="color:var(--${m.mine ? 'ember' : colorOf(m.u)})">${esc(m.mine ? m.n : shownName(m.n, m.u))}</b>${esc(m.mine ? m.m : shownChat(m.m))}`); } // yours as you typed it
const WNAME = w => String(w || '').replace(/_/g, ' ');
function onFeed(f) {
  const nm = (n, me) => `<b style="color:var(--${me ? 'ember' : colorOf(f.u)})">${esc(shownName(n) || '?')}</b>`;
  if (f.k === 'join') { sysChat(() => `${shownName(f.a)} joined.`); return; }
  if (f.k === 'leave') { sysChat(() => `${shownName(f.a)} left.`); return; }
  const render = () => { // redrawn when the bad-words setting changes
    if (f.k === 'kill') return `${nm(f.a, f.a === NET.name)}<span class="w">${icon('skull', 'inl')}${esc(WNAME(f.w) || 'killed')}</span>${nm(f.b, f.b === NET.name)}`;
    if (f.k === 'death') return `${nm(f.a, f.mine)}<span class="w">was wasted${f.b ? ' · ' + esc(WNAME(f.b)) : ''}</span>`;
    if (f.k === 'busted') return `${nm(f.a, f.mine)}<span class="w">got busted by the Sheriff</span>`;
    if (f.k === 'wreck') return `${nm(f.a, f.mine)}<span class="w">wrecked</span>${nm(f.b, f.b === NET.name)}<span class="w">'s car</span>`;
    return '';
  };
  const html = render(); if (!html) return;
  const kf = $('killfeed'), d = document.createElement('div'); d.className = 'kf' + (f.a === NET.name || f.b === NET.name ? ' me' : ''); d._html = render; d.innerHTML = html; kf.prepend(d);
  while (kf.children.length > 5) kf.lastChild.remove();
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 700); }, 7000);
}
export function showPlayers(show) {
  const el = $('plist'); if (!el) return;
  if (!show || !NET.server) { el.hidden = true; return; }
  const remotes = remoteList();
  const remMap = new Map(remotes.map(r => [r.id, r]));
  const rows = [{ name: (NET.name || 'You') + ' (you)', color: 'ember', hp: H.state().hp, me: true }];
  for (const [id, p] of NET.players) {
    const rem = remMap.get(id);
    const hp = rem && rem.hp !== undefined ? rem.hp : (p.p ? p.p.h : 100);
    const dead = rem && rem.dead !== undefined ? rem.dead : (p.p ? p.p.d : 0);
    const car = rem ? rem.car : !!(p.p && p.p.c);
    const color = rem ? rem.color : colorOf(id);
    rows.push({ name: shownName(p.n, id, p.s) || 'Player', color, hp, dead, car });
  }
  el.innerHTML = `<h3>${esc(serverName(NET.server))} · ${rows.length}/${MAX_PLAYERS}</h3>` + rows.map(r => `<div><b style="color:var(--${r.color})">${esc(r.name)}</b><span>${r.dead ? (r.dead === 2 ? 'busted' : 'wasted') : r.car ? 'driving' : 'on foot'} · ${Math.max(0, Math.round(r.hp))} hp</span></div>`).join('');
  el.hidden = false;
}
export function serverBadge() {
  const b = $('srvbadge'); if (!b) return;
  if (!NET.server) { b.hidden = true; return; }
  const s = SERVERS.find(x => x.id === NET.server);
  b.innerHTML = `${esc(s ? s.name : NET.server)}<i>${NET.players.size + 1}/${MAX_PLAYERS}${NET.connected ? '' : ' · reconnecting'}</i>`;
  b.hidden = false;
}

export async function leaveServer() { await leave(); serverBadge(); $('chat').hidden = true; closeChat(); $('killfeed').textContent = ''; }

// ---------------------------------------------------------------- wiring
export function initShell(hooks) {
  H = hooks;
  nextTip(); tipTimer = setInterval(nextTip, 5200);
  for (const b of document.querySelectorAll('#mnav [data-go]')) b.onclick = () => open(screen === b.dataset.go ? null : b.dataset.go);
  $('nameform').addEventListener('submit', submitName);
  $('namein').addEventListener('input', () => nameCheck());
  { const po = document.querySelector('#mnav [data-go="online"]'), pre = () => { if (hasSession() && !NET.server) prepare(); }; // reaching for Play online: start connecting
    if (po) { po.addEventListener('pointerenter', pre); po.addEventListener('focus', pre); } }
  $('namecancel').onclick = () => { $('namebox').hidden = true; naming = null; };
  $('namebox').addEventListener('keydown', e => { if (e.code === 'Escape') { $('namebox').hidden = true; naming = null; } e.stopPropagation(); });
  $('charq').addEventListener('input', renderSkins);
  { const cats = $('charcat'), mk = (id, label) => { const b = document.createElement('button'); b.textContent = label; b.dataset.c = id; if (id === ccat) b.classList.add('on'); b.onclick = () => { ccat = id; for (const x of cats.children) x.classList.toggle('on', x.dataset.c === id); renderSkins(); }; cats.append(b); };
    mk('', 'Everyone'); for (const c of CATEGORIES) mk(c.id, c.label); }
  for (const b of $('charsex').children) b.onclick = () => { csex = b.dataset.s; for (const x of $('charsex').children) x.classList.toggle('on', x === b); renderSkins(); };
  $('wearbtn').onclick = wear;
  buildRows(); $('dynres').onchange = () => { dyn = $('dynres').checked; showRows(); };
  $('mblur').onchange = () => { H.setBlur($('mblur').checked); showRows(); };
  $('voiceson').onchange = () => H.setVoices($('voiceson').checked);
  onShownChange(() => { // the bad-words setting changed: redraw what's on screen
    for (const d of [...$('chatlog').children, ...$('killfeed').children]) if (d._html) d.innerHTML = d._html();
    if (!$('plist').hidden) showPlayers(true);
  });
  $('skylock').onchange = () => { H.setSky({ lock: $('skylock').checked }); openSettings(); };
  $('wxfreeze').onchange = () => { H.setSky({ freeze: $('wxfreeze').checked }); openSettings(); };
  $('skyhour').oninput = () => { H.setSky({ hour: +$('skyhour').value }); $('skyhourv').textContent = clockLabel(+$('skyhour').value); };
  $('gfxapply').onclick = applyGfx; bootOpen();
  $('gfxsub').textContent = PRESETS[H.gfx.pick].label;
  if (profile.skin) $('skinsub').textContent = skinLabel(profile.skin);
  $('chatform').addEventListener('submit', async e => { // cheats are checked first and never leave this machine
    e.preventDefault(); const t = $('chatin').value; $('chatin').value = ''; closeChat();
    if (!t.trim()) return; if (H.cheat && await H.cheat(t)) return;
    if (NET.server) { sendChat(t); achBump('chats'); }
  });
  $('chatin').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') closeChat(); });
  $('chatin').addEventListener('keyup', e => e.stopPropagation());
  onNet('chat', onChat); onNet('feed', onFeed);
  onNet('chat:error', m => sysChat('Message not sent: ' + m));
  onNet('connection', c => { serverBadge(); if (NET.server) sysChat(c ? 'Reconnected.' : 'Connection lost. Getting you back in; the pause menu leaves.'); });
  onNet('player:add', () => { serverBadge(); if ($('plist') && !$('plist').hidden) showPlayers(true); });
  onNet('player:remove', () => { serverBadge(); if ($('plist') && !$('plist').hidden) showPlayers(true); });
  onNet('player:update', () => { if ($('plist') && !$('plist').hidden) showPlayers(true); });
  onNet('kicked', reason => { H.toMenu().then(() => { open('online'); say(doing, reason || 'You were disconnected from the server.'); }); });
  // the pause menu
  $('pchar').onclick = () => { H.toMenuScreen('character'); };
  $('pset').onclick = () => { H.toMenuScreen('settings'); };
  $('pleave').onclick = () => H.toMenu();
}
export function openScreen(name) { showMenu(); open(name); }
