// The cover: while the ground where you're going is still being built (a far spot out in the county streaming in, the
// streets round a place nobody has been to this visit), the view stays covered with one quiet line, never a white void
// of sky and haze with the HUD over it. It comes up at once and lifts over 300 ms once the place is there.
//   COVER.show(text, { back })   COVER.hide()   COVER.until(promise, text)   COVER.on
// back: a function; a Back button (and Escape) calls it, shown once the wait has gone on for a moment.
const CSS = `
#cover{position:fixed;inset:0;z-index:30;display:grid;place-items:center;background:var(--night);opacity:0;visibility:hidden;
  transition:opacity .3s var(--ease,ease-out),visibility 0s linear .3s;pointer-events:none}
#cover.on{opacity:1;visibility:visible;transition:opacity .12s var(--ease,ease-out),visibility 0s;pointer-events:auto}
#cover .in{display:flex;flex-direction:column;align-items:center;gap:14px}
#cover .cap{font:500 11px/1 Barlow,"Barlow Condensed",sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--dust)}
#cover .hz{position:relative;width:180px;height:1px;background:rgb(var(--bone-rgb) / .12);overflow:hidden}
#cover .hz::after{content:"";position:absolute;inset:0;width:40%;background:var(--ember);animation:coverHz 1.4s var(--ease,ease-out) infinite}
#cover .mbtn{width:auto;margin-top:10px;opacity:0;animation:coverBack .3s .9s var(--ease,ease-out) forwards}
#cover .mbtn[hidden]{display:none}
@keyframes coverBack{to{opacity:1}}
@keyframes coverHz{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){#cover,#cover.on{transition:none}#cover .hz::after{animation:none;width:100%;opacity:.6}}`;

let el = null, cap = null, btn = null, back = null, n = 0;
function ensure() {
  if (el) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'cover'; el.innerHTML = '<div class="in"><span class="cap"></span><span class="hz"></span><button type="button" class="mbtn small" hidden>Back</button></div>';
  cap = el.querySelector('.cap'); cap.setAttribute('role', 'status'); btn = el.querySelector('button'); btn.onclick = () => { if (back) back(); }; document.body.appendChild(el);
  addEventListener('keydown', e => { if (!COVER.on) return; if (e.code === 'Escape' && back) { e.preventDefault(); e.stopImmediatePropagation(); back(); } else if (back && (e.code === 'Enter' || e.code === 'Space') && document.activeElement !== btn) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // (what's under the cover can't be pressed)
}
export const COVER = {
  on: false,
  show(text, o) {
    ensure(); cap.textContent = text || 'Loading the area'; back = (o && o.back) || null; btn.hidden = true; if (back) { void btn.offsetWidth; btn.hidden = false; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
    el.classList.add('on'); COVER.on = true;
  },
  hide() { if (!el) return; back = null; btn.hidden = true; el.classList.remove('on'); COVER.on = false; },
  // covered until the promise settles (several at once: lifted when the last one is done)
  async until(p, text) {
    COVER.show(text); n++;
    try { return await p; } finally { if (--n <= 0) { n = 0; COVER.hide(); } }
  },
};
