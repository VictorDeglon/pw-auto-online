// Gamepad in the menus (STYLE.md "Every input"): the D-pad or the left stick moves focus to the nearest control in
// that direction, A presses it, B goes back (Escape), Start pauses (P), LB / RB switch tabs. Polls only while a pad is
// connected, and drives only screens that are open (uiOpen()); driving the car with a pad is separate work.
//   initPad({ uiOpen, start })   uiOpen() -> true while a menu, the pause card or any panel has the screen;
//                                start() -> Start was pressed (pause, or back to the game)
// Which controls it can reach: the focusable ones that are visible and not covered (what elementFromPoint finds at
// their middle), so a modal over a menu keeps focus inside the modal without knowing about either.
// With nothing to focus (the weapon and radio wheels) the D-pad sends arrow keys and A sends Enter.

const FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const DEAD = 0.6, FIRST = 340, REPEAT = 110; // stick threshold; ms before a held direction repeats, then between repeats
// standard mapping: A 0, B 1, LB 4, RB 5, Start 9, D-pad up 12, down 13, left 14, right 15
const BTN = { a: 0, b: 1, lb: 4, rb: 5, start: 9, up: 12, down: 13, left: 14, right: 15 };

let O = null, polling = false;
const held = {}; // button -> { t: when it went down, next: when it fires again }

export function initPad(o) {
  O = o;
  addEventListener('gamepadconnected', () => { if (!polling) { polling = true; requestAnimationFrame(poll); } });
  // a mouse or a finger takes over: drop the pad's focus ring
  addEventListener('pointerdown', () => document.body.classList.remove('pad'), { passive: true });
  addEventListener('mousemove', e => { if (e.movementX || e.movementY) document.body.classList.remove('pad'); }, { passive: true });
}

function pads() { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); }

function poll(now) {
  const list = pads(); if (!list.length) { polling = false; for (const k in held) delete held[k]; return; }
  requestAnimationFrame(poll);
  const p = list[0], b = i => !!(p.buttons[i] && p.buttons[i].pressed);
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  const dir = { up: b(BTN.up) || ay < -DEAD, down: b(BTN.down) || ay > DEAD, left: b(BTN.left) || ax < -DEAD, right: b(BTN.right) || ax > DEAD };
  for (const k of ['up', 'down', 'left', 'right']) edge(k, dir[k], now, true);
  for (const k of ['a', 'b', 'lb', 'rb', 'start']) edge(k, b(BTN[k]), now, false);
}

function edge(k, on, now, repeats) {
  if (!on) { delete held[k]; return; }
  const h = held[k];
  if (!h) { held[k] = { next: now + FIRST }; press(k); return; }
  if (repeats && now >= h.next) { h.next = now + REPEAT; press(k); }
}

function key(code, keyName) {
  const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document;
  t.dispatchEvent(new KeyboardEvent('keydown', { code, key: keyName || code, bubbles: true, cancelable: true }));
  t.dispatchEvent(new KeyboardEvent('keyup', { code, key: keyName || code, bubbles: true, cancelable: true }));
}

function press(k) {
  if (k === 'start') { if (O && O.start) O.start(); return; }
  if (!O || !O.uiOpen()) return; // in play the pad is the game's, not the menus'
  document.body.classList.add('pad');
  if (k === 'b') { key('Escape'); return; }
  if (k === 'lb' || k === 'rb') { tab(k === 'rb' ? 1 : -1); return; }
  const items = reachable(), cur = items.includes(document.activeElement) ? document.activeElement : null;
  if (k === 'a') {
    if (cur) { if (cur.tagName === 'INPUT' && /^(text|search|password|email|number)$/.test(cur.type)) cur.focus(); else cur.click(); }
    else if (items.length) focus(first(items));
    else key('Enter');
    return;
  }
  if (!items.length) { key({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[k]); return; }
  if (!cur) { focus(first(items)); return; }
  if ((k === 'left' || k === 'right') && step(cur, k === 'right' ? 1 : -1)) return;
  const next = nearest(cur, items, k); if (next) focus(next);
}

// what you can reach: visible, enabled, and on top where it sits
function reachable() {
  const out = [];
  for (const el of document.querySelectorAll(FOCUSABLE)) {
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) { if (!inScroller(el)) continue; out.push(el); continue; }
    const hit = document.elementFromPoint(x, y); if (hit && (hit === el || el.contains(hit) || hit.contains(el) && hit.tagName === 'LABEL')) out.push(el);
  }
  return out;
}
// off screen but inside a list that scrolls (a long menu): still reachable, it scrolls into view when focused
function inScroller(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY + s.overflowX)) { const r = p.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && document.elementFromPoint(Math.max(0, r.left + 4), Math.max(0, r.top + 4)) !== null; }
  }
  return false;
}
function first(items) { return items.find(e => e.classList.contains('on') || e.classList.contains('primary') || e.getAttribute('aria-selected') === 'true') || items[0]; }
function focus(el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

// the nearest control in a direction: along the direction counts once, sideways counts three times
function nearest(from, items, k) {
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    let along, side;
    if (k === 'up') { along = a.top - r.bottom; side = Math.abs(x - ax); if (y >= ay - 1) continue; }
    else if (k === 'down') { along = r.top - a.bottom; side = Math.abs(x - ax); if (y <= ay + 1) continue; }
    else if (k === 'left') { along = a.left - r.right; side = Math.abs(y - ay); if (x >= ax - 1) continue; }
    else { along = r.left - a.right; side = Math.abs(y - ay); if (x <= ax + 1) continue; }
    const sc = Math.max(0, along) + side * 3;
    if (sc < bs) { bs = sc; best = el; }
  }
  return best;
}

// sliders and dropdowns take left / right as a change of value
function step(el, d) {
  if (el.tagName === 'INPUT' && el.type === 'range') { if (d > 0) el.stepUp(); else el.stepDown(); fire(el); return true; }
  if (el.tagName === 'SELECT') { const i = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + d)); if (i !== el.selectedIndex) { el.selectedIndex = i; fire(el); } return true; }
  return false;
}
function fire(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }

// LB / RB: the next tab in the tab row that's on top
function tab(d) {
  const items = reachable();
  for (const row of [...document.querySelectorAll('.tabs,[role=tablist],.seg'), ...document.querySelectorAll('#mnav')]) { // (an open screen's own tabs before the main menu)
    const bs = [...row.querySelectorAll('button')].filter(b => items.includes(b)); if (bs.length < 2) continue;
    let i = bs.findIndex(b => b.classList.contains('on') || b.classList.contains('sel') || b.getAttribute('aria-selected') === 'true');
    if (i < 0) i = bs.indexOf(document.activeElement);
    const n = bs[(Math.max(0, i) + d + bs.length) % bs.length]; n.click(); focus(n); return;
  }
}
