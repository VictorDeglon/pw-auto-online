// Cloud save: everything the game keeps in localStorage (the save with money, garage, weapons and achievements; your
// look; graphics, input, look and sky settings) is copied to your Nakama account (storage save/game, only you can read
// or write it), so it follows your username and password to another computer.
//   This computer is the source of truth while you play on it: changes go up once a minute and when the page hides.
//   The server takes a save only over the one this computer last knew (its version). When the account holds another one,
//   made somewhere else or never read here, nothing goes up until the player picks: load it, or keep this computer's.
//   Signing in to an account on a new computer loads that account's save (and backs up what was here).
//   node tools/net/cloudcheck.mjs tests all of this.
import { ACCOUNT, NET } from './net.js';
const mine = () => ACCOUNT && !(NET && NET.tabGuest); // a second tab playing as its own guest never touches this browser's save

const KEYS = ['pw-auto-online-v3', 'pw-auto-online-profile', 'pw-auto-online-gfx', 'pw-auto-online-post', 'pw-auto-online-input', 'pao.sky'];
const META = 'pw-auto-online-sync', BACKUP = 'pw-auto-online-backup';
const readMeta = () => { try { return Object.assign({ at: 0, sent: 0, hash: '', ver: '' }, JSON.parse(localStorage.getItem(META) || '{}')); } catch (e) { return { at: 0, sent: 0, hash: '', ver: '' }; } }, meta = readMeta();
const saveMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { } };
function bundle() { const o = {}; for (const k of KEYS) { try { const v = localStorage.getItem(k); if (v != null) o[k] = v; } catch (e) { } } return o; }
function hash(o) { const s = JSON.stringify(o); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + ':' + s.length; }
function apply(keys) {
  try { localStorage.setItem(BACKUP, JSON.stringify({ t: Date.now(), keys: bundle() })); } catch (e) { }
  for (const k of KEYS) { try { if (keys && keys[k] != null) localStorage.setItem(k, keys[k]); } catch (e) { } }
}

let busy = false, timer = 0, offer = () => { };
let found = null; // the account's save when it isn't this computer's: nothing goes up until the player picks one
export const other = () => found && found.uid === NET.uid ? found : null;
const ask = c => offer(found = { ...c, uid: NET.uid });
export let restarting = false; // a save was just put in place and the page is starting again: the game mustn't write its own over it (index.html, persist)
export function restart() { restarting = true; location.reload(); }

const ours = c => c.t === meta.at || c.t === meta.sent; // sent: the answer to that write may never have come
const know = c => { meta.at = c.t; meta.ver = c.ver; meta.hash = hash(c.keys); saveMeta(); };
async function write(b, h) {
  const t = Date.now(), before = meta.sent; meta.sent = t; saveMeta();
  try { meta.ver = await ACCOUNT.writeSave({ t, keys: b }, meta.ver || '*'); } // '*': only when there is none
  catch (e) { if (e && e.status === 400) { meta.sent = before; saveMeta(); } throw e; } // refused: this one was never written
  meta.at = t; meta.hash = h; saveMeta(); return true;
}
export async function push(force) {
  if (!mine() || busy || other() || restarting) return false;
  const m = readMeta(); if (m.at > meta.at) Object.assign(meta, m); // another tab of this browser sent it since
  const b = bundle(), h = hash(b); if (!force && h === meta.hash) return false;
  busy = true;
  try {
    try { return await write(b, h); }
    catch (e) {
      if (!e || e.status !== 400) throw e;
      const c = await ACCOUNT.readSave(), ver = c ? c.ver : ''; // refused: the account's save isn't the one we knew
      if (c && c.keys && !ours(c)) { ask(c); return false; }
      if (ver === meta.ver) throw e; // refused for something else
      meta.ver = ver; return await write(b, h);
    }
  } catch (e) { console.warn('[cloud] save failed', e && (e.message || e.status) || e); return false; }
  finally { busy = false; }
}
// at the start: does the account hold a save from somewhere else?
async function check() {
  if (!mine()) return;
  try { const c = await ACCOUNT.readSave(); if (!c || !c.keys) return; if (ours(c) || hash(c.keys) === hash(bundle())) { meta.ver = c.ver; saveMeta(); } else ask(c); } catch (e) { }
}
// load a cloud save into this computer (the old one is kept as a backup) and restart the game on it
export function load(c) { apply(c.keys); know(c); restart(); }
export function keepMine() { meta.ver = found.ver; found = null; return push(true); }
// after signing in to an account on this computer: its save wins (if it has one)
export async function afterSignIn() {
  Object.assign(meta, { at: 0, sent: 0, hash: '', ver: '' }); found = null; saveMeta(); // what we knew was the last account's
  const c = mine() ? await ACCOUNT.readSave().catch(() => null) : null; // (can't be read: the push below is refused, and asks)
  if (c && c.keys && hash(c.keys) === hash(bundle())) { know(c); return false; } // the very same save: nothing to load, no need to start again
  if (c && c.keys) { load(c); return new Promise(() => { }); } // (the page is starting again: nothing after this runs)
  await push(true); return false;
}
export function start(cb) { // cb(save): there's another save in the account
  if (!ACCOUNT || timer) return; // (push and check skip themselves in a tab-guest tab)
  offer = cb; check();
  timer = setInterval(() => push(false), 60e3);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(false); });
}
