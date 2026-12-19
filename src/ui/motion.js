// Motion without jitter (STYLE.md, "No jitter"): transform and opacity only, never a forced reflow per frame.
//   flip(box, change)  run change(), then glide box's children from where they were to where they are now
//   play(el, frames)   a one-off effect through the Web Animations API (no remove-class, reflow, add-class)
//   reduced()          the reader asked for less motion
const RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export const EASE = 'cubic-bezier(.2,.8,.2,1)';
export const reduced = () => RM.matches;

// FLIP: First (measure), Last (change and measure), Invert (offset back), Play (animate the offset to nothing).
// Children that weren't laid out before (display:none) or aren't after are skipped: they fade on their own.
export function flip(box, change, ms = 200) {
  if (!box || reduced()) { change(); return; }
  const kids = [...box.children], before = new Map();
  for (const k of kids) { const r = k.getBoundingClientRect(); if (r.width || r.height) before.set(k, r); }
  change();
  for (const k of box.children) {
    const a = before.get(k); if (!a) continue;
    const b = k.getBoundingClientRect(); if (!b.width && !b.height) continue;
    const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    k.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: ms, easing: EASE, composite: 'add' });
  }
}

export function play(el, frames, ms = 200, { id = 'fx', ...opts } = {}) {
  if (!el || reduced() || !el.animate) return null;
  for (const a of el.getAnimations()) if (a.id === id) a.cancel(); // the same effect again starts over
  return el.animate(frames, { duration: ms, easing: EASE, ...opts, id });
}
