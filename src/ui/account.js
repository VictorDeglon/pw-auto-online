// Sign in / Create account: the one dialog for both (index.html #acctbox). Play online opens it when this browser
// isn't signed in to an account; Career opens it from its account card.
//   initAccount({ notify, afterSignIn, afterCreate })   once
//   openAccount('signin' | 'create', { onDone, onClose })   onDone(info) after it worked, onClose() when it was shut instead
// Create account checks the name while it's typed (the rules, the bad-word filter, then whether it's free) and keeps
// Create off until the name can be had; the server holds names to the same rules (server/nakama/names.js).
import { ACCOUNT, checkName } from '../online/net.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let H = null, mode = 'signin', done = null, shut = null, nameOk = false, checkT = 0, busy = false;

export function initAccount(hooks) {
  H = hooks || {};
  if (!$('acctbox')) return;
  $('acctclose').onclick = () => closeAccount();
  $('acctbox').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') closeAccount(); });
  $('acctform').addEventListener('submit', submit);
  for (const b of $('accttabs').children) b.onclick = () => setMode(b.dataset.m, true);
  $('acctname').addEventListener('input', () => { if (mode === 'create') checkLater(); else note(''); update(); });
  for (const id of ['acctpass', 'acctpass2']) $(id).addEventListener('input', update);
}
export function openAccount(m, o = {}) {
  if (!ACCOUNT) return;
  done = o.onDone || null; shut = o.onClose || null; busy = false;
  $('acctpass').value = $('acctpass2').value = ''; $('accterr').textContent = '';
  $('acctstay').checked = ACCOUNT.info().stay !== false;
  setMode(m === 'create' ? 'create' : 'signin', false);
  $('acctbox').hidden = false;
  ($('acctname').value ? $('acctpass') : $('acctname')).focus();
}
export function closeAccount() { const f = shut; $('acctbox').hidden = true; clearTimeout(checkT); done = shut = null; if (f) f(); }

function setMode(m, keepName) {
  mode = m; const cr = m === 'create';
  for (const b of $('accttabs').children) { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
  if (!keepName) $('acctname').value = cr ? '' : ACCOUNT.lastName();
  $('acctpass').autocomplete = cr ? 'new-password' : 'current-password';
  $('acctpass').placeholder = cr ? 'Password (8+)' : 'Password';
  $('acctpass2row').hidden = !cr;
  $('acctgo').textContent = cr ? 'Create' : 'Sign in';
  $('accterr').textContent = ''; note('');
  if (cr) checkLater(0); else nameOk = true;
  update();
}
function note(t, ok) { const e = $('acctnamenote'); e.textContent = t; e.classList.toggle('ok', !!ok); }
// while a name is typed: what's wrong with it, at once; whether it's free, after a pause
function checkLater(wait = 300) {
  clearTimeout(checkT); nameOk = false;
  const name = $('acctname').value.trim(); if (!name) { note(''); update(); return; }
  const bad = ACCOUNT.nameProblem(name);
  if (bad) { if (name.length >= 3 || /[^A-Za-z0-9_]/.test(name) || /allowed/.test(bad)) note(bad); else note(''); update(); return; }
  note('', true); update();
  checkT = setTimeout(async () => {
    const r = await checkName(name).catch(() => null);
    if ($('acctname').value.trim() !== name || mode !== 'create') return;
    if (!r) { note(''); nameOk = true; } // can't tell now: the server decides when you press Create
    else if (r.mine || r.free || r.locked) { note('Available', true); nameOk = true; }
    else note(r.alt ? `Taken. Try ${r.alt}` : 'Taken');
    update();
  }, wait);
}
function update() {
  const name = $('acctname').value.trim(), p = $('acctpass').value, cr = mode === 'create';
  const ready = name.length >= 3 && p.length >= (cr ? 8 : 1) && (!cr || (nameOk && p === $('acctpass2').value));
  $('acctgo').disabled = busy || !ready;
  if (cr && $('acctpass2').value.length >= p.length && p !== $('acctpass2').value) $('accterr').textContent = "Passwords don't match";
  else if ($('accterr').textContent === "Passwords don't match") $('accterr').textContent = '';
}
async function submit(e) {
  e.preventDefault(); if ($('acctgo').disabled) return;
  const name = $('acctname').value.trim(), pass = $('acctpass').value, stayIn = $('acctstay').checked, cr = mode === 'create';
  busy = true; update(); $('accterr').textContent = '';
  try {
    const info = cr ? await ACCOUNT.create(name, pass, stayIn) : await ACCOUNT.signIn(name, pass, stayIn);
    const after = done; shut = null; closeAccount();
    H.notify && H.notify(cr ? `Welcome, <b>${esc(info.username)}</b>` : `Signed in as <b>${esc(info.username)}</b>`, 'green', 2500);
    if (cr) { if (after) after(info); await (H.afterCreate && H.afterCreate(info)); } // a new account carries this browser's own progress: nothing to wait for
    else { await (H.afterSignIn && H.afterSignIn(info)); if (after) after(info); } // the account's save first: your look and your place are in it
  } catch (err) {
    $('accterr').textContent = (err && err.message) || String(err);
    if (cr && /taken|allowed/i.test($('accterr').textContent)) { nameOk = false; note($('accterr').textContent); $('accterr').textContent = ''; }
  } finally { busy = false; update(); }
}
