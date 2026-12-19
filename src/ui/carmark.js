// Your parked car (STYLE.md, HUD): the car you left the game in waits at the curb by where you come back, marked in
// dust until you're in it again: a small chevron with "Your car" and the distance, drawn over the world like the other
// players' markers (src/online/beacons.js). Hidden up close (you can see it) and when it's behind you. The minimap's
// dust car icon is index.html mapMarks.
//   const CM = createCarMark()   CM.update(camera, car | null, from)   (once a frame, after the camera moved)
const CSS = `
#carmark{position:fixed;left:0;top:0;z-index:4;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:2px;
  will-change:transform,opacity;opacity:0;transition:opacity .2s var(--ease,ease-out)}
#carmark.on{opacity:1}
#carmark .lb{font:600 13px/1 "Barlow Condensed","Arial Narrow",sans-serif;letter-spacing:.01em;color:var(--dust);white-space:nowrap;
  padding:3px 8px;border-radius:999px;background:rgb(var(--night-rgb) / .72);box-shadow:inset 0 0 0 1px rgb(var(--dust-rgb) / .45);
  font-variant-numeric:tabular-nums}
#carmark .ch{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid var(--dust)}
@media (prefers-reduced-motion:reduce){#carmark{transition:none}}`;

export function createCarMark() {
  let el = null, lb = null, on = false, txt = '';
  const ensure = () => {
    if (el) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'carmark'; el.innerHTML = '<span class="lb"></span><span class="ch"></span>';
    lb = el.firstChild; document.body.appendChild(el);
  };
  const show = v => { if (v !== on) { on = v; el.classList.toggle('on', v); } };
  let V = null;
  return {
    update(camera, car, from) {
      if (!car) { if (el) show(false); return; }
      ensure();
      const d = Math.hypot(car.pos.x - from.x, car.pos.z - from.z);
      if (d < 7) { show(false); return; }
      if (!V) V = car.pos.clone();
      V.set(car.pos.x, car.pos.y + 2.1, car.pos.z).applyMatrix4(camera.matrixWorldInverse); // behind the camera: hidden (a plain project() flips it onto the screen)
      if (V.z > -0.5) { show(false); return; }
      V.applyMatrix4(camera.projectionMatrix);
      if (V.x < -1.05 || V.x > 1.05 || V.y < -1.05 || V.y > 1.05) { show(false); return; }
      const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight;
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      const t = `Your car · ${d < 1000 ? (d < 30 ? Math.round(d) : Math.round(d / 5) * 5) + ' m' : (d / 1000).toFixed(1) + ' km'}`;
      if (t !== txt) { txt = t; lb.textContent = t; }
      show(true);
    },
  };
}
