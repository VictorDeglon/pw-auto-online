// The film before the game (tools/story/film): it plays from your click into any game, from its start, every time, while the world is built behind it. It takes the place of the plain cover (src/ui/cover.js) for src/arrival.js:
//   const O = createOpening({ cover, files, hud, quiet, volume })    cover: the plain one, used whenever the film can't be   files: [{ src, type, h }], the best first   hud(): the pieces the sand builds
//                                                            quiet(on): the game's own sound off and on again   volume(): 0..1
//   O.prep()             once the menu is there: fetches the film, so the click starts it
//   O.show(text, { back })   the click: the menu's picture is the film's first, so the menu just goes; Escape goes back, as with the cover
//   O.say(text)          other words for a long wait (the arrival's: a far place still being built)
//   O.done()             true once the film is over (or there is none): the arrival waits for it before it lets you in
//   O.hide()             the world is ready and the film is over: into the sign, and the HUD comes together out of sand (src/ui/sand.js)
// The world not ready when the film ends: its last picture, the sign, goes on coming slowly nearer, for as long as it takes; after a few seconds it says what it's waiting for, with a way back.
// Less motion asked for, no film, or a line too slow to have it: the plain cover, and the HUD fades in.
import { reduced } from '../ui/motion.js'; import { sandIn } from '../ui/sand.js';
const CSS = `#opening{position:fixed;inset:0;z-index:31;background:transparent;opacity:0;visibility:hidden;overflow:hidden}
#opening.on{visibility:visible} #opening video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:72% 50%;display:block}
#opening .w{position:absolute;left:0;right:0;bottom:7vh;display:flex;flex-direction:column;align-items:center;gap:12px;opacity:0;pointer-events:none;transition:opacity .4s var(--ease,ease-out)}
#opening .w.in{opacity:1;pointer-events:auto} #opening .cap{font:500 11px/1 Barlow,"Barlow Condensed",sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--bone);text-shadow:var(--ink-shadow,0 1px 2px #1a1220)} #opening .mbtn{width:auto}`;
export const TIMES = { fade: 350, start: 900, stuck: 2500, wait: 3500, out: 620 }; // ms: the menu going; how long the film may take to start; standing still for this long is over; the words under a long wait; into the sign
export function createOpening({ cover, files, hud = () => [], quiet = () => { }, volume = () => 1 }) {
  let el = null, v = null, w = null, cap = null, btn = null, back = null, mode = '', at = 0, moved = 0, last = -1, push = null, tick = 0; const now = () => performance.now();
  const able = () => v && !v.error && !reduced();
  const O = { on: false, get playing() { return mode === 'film'; }, get at() { return v ? v.currentTime : 0; },
    prep() {
      if (el || reduced() || !files.length) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); el = document.createElement('div'); el.id = 'opening';
      el.innerHTML = '<video playsinline preload="auto" disablepictureinpicture tabindex="-1" aria-hidden="true"></video><div class="w"><span class="cap" role="status"></span><button type="button" class="mbtn small">Back</button></div>'; v = el.querySelector('video'); w = el.querySelector('.w'); cap = el.querySelector('.cap'); btn = el.querySelector('button'); btn.onclick = () => { if (back) back(); };
      const tall = Math.min(innerHeight * Math.min(2, devicePixelRatio || 1), 1080), list = files.filter(f => !f.type || v.canPlayType(f.type)), pick = list.filter(f => f.h >= tall - 200); for (const f of (pick.length ? [...pick].sort((a, b) => a.h - b.h) : list)) { const s = document.createElement('source'); s.src = f.src; if (f.type) s.type = f.type; v.appendChild(s); } document.body.appendChild(el); v.load();
      addEventListener('keydown', e => { if (mode !== 'film') return; if (e.code === 'Escape' && back) back(); if (e.code !== 'F5' && e.code !== 'F12' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // (what's under it can't be pressed)
    },
    show(text, o) {
      stop(); O.on = true; back = (o && o.back) || null; if (!able() || v.readyState < 2) { mode = 'cover'; cover.show(text, o); return; }
      mode = 'film'; at = moved = now(); last = -1; cap.textContent = text || 'Loading'; btn.hidden = !back; w.classList.remove('in'); v.pause(); v.currentTime = 0; v.volume = Math.max(0, Math.min(1, volume())); v.muted = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      el.classList.add('on'); el.style.opacity = ''; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TIMES.fade, fill: 'forwards', easing: 'ease-out' }); quiet(true);
      const fail = () => { if (mode !== 'film') return; mode = 'cover'; cover.show(text, o); el.classList.remove('on'); quiet(false); }; v.play().catch(e => { if (mode !== 'film' || e.name === 'AbortError') return; v.muted = true; v.play().catch(fail); }); // (a browser that wants a fresher click before it lets a page make a sound: the picture alone)
      clearInterval(tick); tick = setInterval(() => { if (mode !== 'film') { clearInterval(tick); return; } const t = v.currentTime, n = now(); if (t !== last) { last = t; moved = n; } if (!t && n - at > TIMES.start + 1600) fail(); if (O.done() && !push) {  push = v.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }], { duration: 14000, fill: 'forwards', easing: 'ease-out' }); O.over = n; } if (push && n - O.over > TIMES.wait && !w.classList.contains('in')) w.classList.add('in'); }, 60);
    },
    say(text) { if (mode === 'film') cap.textContent = text; else if (mode === 'cover' && cover.say) cover.say(text); },
    done() { if (mode !== 'film') return true; return v.ended || !!v.error || (document.hidden ? false : now() - moved > TIMES.stuck); },
    hide() {
      if (!O.on) return; O.on = false; back = null; if (mode !== 'film') { mode = ''; cover.hide(); sandIn(hud()); return; }
      mode = 'out'; clearInterval(tick); w.classList.remove('in'); quiet(false); const z = push ? new DOMMatrix(getComputedStyle(v).transform).a : 1; if (push) push.cancel(); push = null; v.pause(); sandIn(hud());
      const a = v.animate([{ transform: `scale(${z})` }, { transform: `scale(${z * 1.5})` }], { duration: TIMES.out, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }), b = el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: TIMES.out, fill: 'forwards', easing: 'ease-in' }); b.finished.then(() => { if (mode !== 'out') return; mode = ''; a.cancel(); el.classList.remove('on'); b.cancel(); v.currentTime = 0; }).catch(() => { });
    },
    // called off (Back, or the room said no): the menu is there again at once
    drop() { if (mode === 'film') { quiet(false); stop(); el.classList.remove('on'); } else if (mode === 'cover') cover.hide(); mode = ''; O.on = false; },
  };
  function stop() { clearInterval(tick); if (push) push.cancel(); push = null; O.over = 0; if (v) { v.pause(); for (const a of [...el.getAnimations(), ...v.getAnimations()]) a.cancel(); } if (w) w.classList.remove('in'); if (mode === 'cover') cover.hide(); mode = ''; }
  return O;
}
