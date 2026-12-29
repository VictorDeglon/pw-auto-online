// What the outings put on the screen (STYLE.md, "On the screen"): one bar low in the middle for whatever needs timing, a line of help under it, and
// a card for what came of it. One of each: an outing takes them, then lets go.
//   bar(v, { from, to, mark, title, hint })   v 0..1 filled, [from, to] the good stretch, mark 0..1 a second needle      bar(null) puts it away
//   card({ over, title, lines, foot }, secs)
const CSS = `
#outbar{position:fixed;z-index:6;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(420px,80vw);pointer-events:none;font:600 16px/1.3 var(--ui);color:var(--bone);text-align:center;text-shadow:0 2px 0 rgb(var(--night-rgb) / .7)}
#outbar .t{font:400 19px/1 var(--display);letter-spacing:.05em;text-transform:uppercase;margin-bottom:6px}
#outbar .b{position:relative;height:14px;background:rgb(var(--night-rgb) / .82);border-left:3px solid var(--ember)}
#outbar .z{position:absolute;top:0;bottom:0;background:rgb(var(--cash-rgb, 120 190 110) / .32)}
#outbar .f{position:absolute;left:0;top:0;bottom:0;background:var(--ember)} #outbar.hot .f{background:var(--blood)}
#outbar .m{position:absolute;top:-4px;bottom:-4px;width:3px;margin-left:-1px;background:var(--bone)}
#outbar .h{margin-top:7px} #outbar kbd,#outcard kbd{display:inline-block;min-width:18px;padding:1px 6px;margin:0 2px;border-radius:4px;background:rgb(var(--bone-rgb) / .92);color:var(--night);font:700 13px/1.25 var(--ui);text-shadow:none}
#outcard{position:fixed;z-index:6;left:50%;top:18%;transform:translateX(-50%);min-width:min(300px,80vw);max-width:88vw;pointer-events:none;background:rgb(var(--night-rgb) / .9);border-top:4px solid var(--ember);padding:12px 18px 13px;font:600 17px/1.35 var(--ui);color:var(--bone);text-align:center}
#outcard small{display:block;font:600 13px/1.2 var(--ui);letter-spacing:.14em;text-transform:uppercase;color:var(--dust)}
#outcard h3{margin:2px 0 4px;font:400 32px/1.05 var(--display);letter-spacing:.03em;text-transform:uppercase}
#outcard b{color:var(--ember)}`;
const $ = id => document.getElementById(id), put = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; if (k === 'html') el.innerHTML = v; else if (k === 'cls') el.className = v; else el.style[k] = v; } };
let made = false, cardT = 0;
function make() {
  if (made) return; made = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  for (const [id, html] of [['outbar', '<div class="t"></div><div class="b"><div class="z"></div><div class="f"></div><div class="m"></div></div><div class="h"></div>'], ['outcard', '']]) { const d = document.createElement('div'); d.id = id; d.innerHTML = html; d.hidden = true; document.body.appendChild(d); }
}
export function bar(v, o = {}) {
  if (v === null && !made) return; make(); const el = $('outbar'); if (v === null) { if (!el.hidden) el.hidden = true; return; } if (el.hidden) el.hidden = false;
  const [t, b, h] = el.children, [z, f, m] = b.children, pc = x => (Math.max(0, Math.min(1, x)) * 100).toFixed(1) + '%';
  put(t, 'html', o.title || ''); put(h, 'html', o.hint || ''); put(b, 'display', o.plain ? 'none' : ''); put(f, 'width', pc(v)); put(z, 'left', pc(o.from ?? 0)); put(z, 'width', pc((o.to ?? 0) - (o.from ?? 0))); put(m, 'display', o.mark == null ? 'none' : ''); if (o.mark != null) put(m, 'left', pc(o.mark)); put(el, 'cls', o.hot ? 'hot' : '');
}
export function card(o, secs = 5) { make(); const el = $('outcard'); if (!o) { el.hidden = true; cardT = 0; return; } el.innerHTML = `${o.over ? `<small>${o.over}</small>` : ''}<h3>${o.title}</h3>${(o.lines || []).map(l => `<div>${l}</div>`).join('')}`; el.hidden = false; cardT = secs; }
export function tickPanel(dt) { if (cardT > 0 && (cardT -= dt) <= 0) $('outcard').hidden = true; }
