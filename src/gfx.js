// Graphics presets, picked automatically for the machine and changeable in Settings. Everything here is read once at
// boot (renderer, shadows, grass, how many people and cars the town spawns), except the render scale, which the game
// keeps adjusting while you play (dynamic resolution) to stay near 60 fps, never under 720 rows (hdFloor).
// The light and camera tiers (Medium and up; Potato and Low keep the old, cheaper path):
//   look    the default look in Settings (src/post.js): 0 off, 1 clean, 2 stylized, 3 realistic
//   msaa    MSAA samples for the realistic look (0: edge AA in the post pass instead, much cheaper)
//   ibl     size of the sky environment map cube (src/skyenv.js), 0 = none (hemisphere light only)
//   atmos   exponential height fog + aerial perspective (src/atmos.js) instead of linear fog
//   ao      ambient occlusion in the realistic look (half resolution, from depth)
//   csm     shadow cascades (src/cascades.js; 0 = one shadow map around the player), casc: their maps' sizes, half their widths (m) and the taps of the soft edge
//   lod     how far detail reaches (a multiplier): cars' detail steps, street furniture, cars drawn at all
//   dof     depth of field in the realistic look: the widest blur of the far field, in pixels at 1080p (0 = none)
//   clouds  clouds with depth (src/clouds.js): the width of their sky maps in pixels (none: flat ones, drawn in the sky's shader)
//   pom     parallax on the walls' stone, brick, block and siding, close up (src/world/surfaces.js)
//   tex     pictures are at most this many pixels a side on the card (none: as they come), lean: how much of their full size the baked sheets are (src/lean.js)
//   far     the world far off: strips (m) trees nearer than this are drawn on strips along their outline, further ones and every plant on Potato and Low on a box round it; cheap: one picture a pixel (src/nature/vegetation.js FAR); walls: far buildings have their windows (src/world/farwall.js); people: crowds further than this (m) are cards (src/games/crowdcard.js)
//   vol     steps of the light-in-the-air march (src/volumetrics.js; 0 = none), volDiv its resolution (1 / n)
// With nothing chosen in Settings the preset follows the machine (makeGovernor): one that can't hold its frame rate even
// at the lowest render scale steps down a preset, at once for what can change while playing and fully from the next
// load; one that ran with plenty of headroom gets a step back up (never past what detectPreset guessed) next time.
import { T, tuned } from './settings.js';
const KEY = 'pw-auto-online-gfx', KEY_AUTO = 'pw-auto-online-gfx-auto';

export const PRESETS = {
  potato: { label: 'Potato', note: 'Old laptops and school Chromebooks. The same light, sky and haze as Ultra, a shorter view, fewer people and little grass.',
    tex: 512, lean: { sheets: 0.6, near: 0.5, walls: 256, ground: 0.5 }, far: { strips: 0, cheap: true, walls: false, people: 30 }, scale: 0.6, minScale: 0.45, rows: 540, aa: false, lite: true, shadows: 768, casc: { half: 90 }, grass: 0.15, view: 750, peds: 26, traffic: 18, parked: 14, pool: 5, pedDraw: 80, veg: 900, fps: 60, look: 3, msaa: 0, ibl: 64, atmos: 1, ao: 0, csm: 1, lod: 0.6, vol: 0, clouds: 384 },
  low: { label: 'Low', note: 'Integrated graphics. The same light, sky and haze as Ultra, softer shadows and light grass.',
    tex: 512, lean: { sheets: 0.72, near: 0.5, walls: 256, ground: 0.5 }, far: { strips: 0, cheap: true, walls: true, people: 45 }, scale: 0.8, minScale: 0.55, aa: false, lite: true, shadows: 1024, casc: { half: 110 }, grass: 0.35, view: 1100, peds: 44, traffic: 34, parked: 26, pool: 8, pedDraw: 100, veg: 1400, fps: 60, look: 3, msaa: 0, ibl: 64, atmos: 1, ao: 0, csm: 1, lod: 0.8, vol: 0, clouds: 512 },
  medium: { label: 'Medium', note: 'Most laptops. Shadows on, contact shade, grass at medium density, sky reflections, bloom and haze.',
    tex: 2048, far: { strips: 140, cheap: false, walls: true, people: 80 }, scale: 1, minScale: 0.7, aa: true, shadows: 1024, grass: 0.9, view: 1500, peds: 64, traffic: 48, parked: 42, pool: 12, pedDraw: 120, veg: 2000, fps: 60, look: 3, msaa: 0, ibl: 128, atmos: 1, ao: 6, csm: 2, casc: { near: 1024, far: 1536, nearHalf: 30, farHalf: 200, taps: [6, 10] }, lod: 1, vol: 12, volDiv: 4, blur: 6, clouds: 1024 },
  high: { label: 'High', note: 'Gaming laptops and desktops. Adds finer contact shade and sharper shadows near you.',
    far: { strips: 200, cheap: false, walls: true, people: 120 }, scale: 1.5, minScale: 0.85, aa: true, shadows: 2048, grass: 1.4, view: 2300, peds: 80, traffic: 60, parked: 56, pool: 14, pedDraw: 150, veg: 2400, fps: 60, look: 3, msaa: 4, ibl: 256, atmos: 1, ao: 10, csm: 2, lod: 1.3, vol: 18, volDiv: 2, blur: 9, dof: 4, pom: 1, clouds: 1536 },
  ultra: { label: 'Ultra', note: 'Strong desktop GPUs. Dense grass, crisp shadows, the finest clouds, houses and trees in detail much further out. Turns itself down if your computer falls behind.',
    far: { strips: 260, cheap: false, walls: true, people: 170 }, scale: 2, minScale: 1, aa: true, shadows: 4096, grass: 2, view: 3000, peds: 96, traffic: 72, parked: 72, pool: 20, pedDraw: 200, veg: 3000, fps: 60, look: 3, msaa: 4, ibl: 256, atmos: 1, ao: 10, csm: 2, lod: 1.6, vol: 26, volDiv: 2, blur: 12, dof: 5, pom: 1, clouds: 2048 },
};
const FIT = { scale: 1.25, shadows: 1536, clouds: 1024, grass: 0.6, view: 1200, veg: 1700, tex: 1024 }; // (view 1500: a third more streets to build, 100 s in place of 60 before the frames were steady)
export const ORDER = ['potato', 'low', 'medium', 'high', 'ultra'];

// a guess from what the browser tells us; good enough to start, the dynamic resolution and makeGovernor do the rest.
// Phones: the strong ones (an Apple GPU, Adreno 7xx, recent Mali/Xclipse) Low, the rest Potato. Integrated Intel
// graphics, laptops on a phone's chip (Apple A-series) and small machines Low; Apple M2+, RTX, RX 6000+ and Arc High.
export function detectPreset() {
  let gpu = '';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { }
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches;
  const phone = touch && Math.min(screen.width, screen.height) < 820;
  if (/swiftshader|llvmpipe|software|basic render|mali-[gt][0-9]{2}\b|mali-4|adreno \(tm\) [3-5]|powervr/i.test(gpu) || mem <= 2) return 'potato';
  if (phone) return /apple|adreno \(tm\) (7[3-9]|[89][0-9])[0-9]|mali-g(7[1-9]|[6-9][0-9]{2})|xclipse|immortalis/i.test(gpu) && mem >= 4 ? 'low' : 'potato';
  if (touch || mem <= 4 || cores <= 4 || (/intel/i.test(gpu) && !/arc/i.test(gpu)) || /apple a1[0-9]/i.test(gpu)) return 'low'; // (an iPhone's chip in a laptop: Apple A18 Pro)
  if (/apple m[2-9]|rtx|radeon rx [6-9]|arc a/i.test(gpu) && mem >= 8) return 'high';
  return 'medium';
}

export function loadGfx() {
  let s = null, a = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); a = JSON.parse(localStorage.getItem(KEY_AUTO) || 'null'); } catch (e) { }
  const q = new URLSearchParams(location.search).get('gfx'), detected = detectPreset();
  const auto = !(PRESETS[q]) && !(s && PRESETS[s.preset]);
  const brick = new URLSearchParams(location.search).has('brick'); // testing a very slow computer (index.html BRICK)
  const id = PRESETS[q] ? q : brick ? 'potato' : s && PRESETS[s.preset] ? s.preset : a && PRESETS[a.id] && a.from === detected ? a.id : detected; // (a new guess for this machine forgets the old adjustment)
  const how = { auto, detected, pick: id, dynamic: s ? s.dynamic !== false : true }, D = PRESETS[detected];
  // more was picked than this machine can hold (all of Ultra on a small laptop: 2 frames a second, the rest of the time it swapped memory to disk). The light and the sky are the
  // same on every preset, so it draws them the lighter way, with as much more on top as there is time for (makeKeeper takes that back when there isn't). ?full: all of it anyway
  const fit = D.lite && !PRESETS[id].lite && !new URLSearchParams(location.search).has('full'), base = fit ? { ...D, ...(detected === 'low' ? FIT : null) } : { ...PRESETS[id] };
  const G = { ...how, id: fit ? detected : id, tier: fit ? detected : id, ...base, fit, base }; G.grass *= T.grass; return tuned(G, base); // base: the preset's own numbers; what the game reads is those times the player's settings (src/settings.js)
}
// the graphics gave out: the next load goes a preset lower, whoever chose this one. Its label, or null at the lowest
export function lowerNext(G) { const i = ORDER.indexOf(G.fit ? G.id : G.pick); if (i < 1) return null; const id = ORDER[i - 1]; if (G.auto) saveAuto(id, G.detected); else saveGfx(id, G.dynamic); return PRESETS[id].label; }
function saveAuto(id, from) { try { localStorage.setItem(KEY_AUTO, JSON.stringify({ id, from, at: Date.now() })); } catch (e) { } }
export function saveGfx(id, dynamic) { try { localStorage.setItem(KEY, JSON.stringify({ preset: id, dynamic })); } catch (e) { } }

// dynamic resolution: call every frame with the real frame time; returns a new pixel ratio when it should change
// Never under HD: the drawing buffer keeps at least 720 rows (on a smaller window, the screen's own pixels), so a slow
// computer gives up detail (the preset steps down, makeGovernor) before it gives up sharpness. Potato, the last step, may go to 540.
export const hdFloor = (rows = 720) => Math.min(Math.max(1, devicePixelRatio), rows / Math.max(1, Math.min(innerWidth, innerHeight)));
export function makeScaler(G, setRatio) {
  let calm = 0, wait = 6, tried = 0, acc = 0, n = 0, cur = 1, maxR, minR, target;
  const retarget = () => {
    const hd = hdFloor(G.rows) * Math.min(1, T.res); maxR = Math.max(hd, Math.min(devicePixelRatio * Math.max(1, T.res), G.scale)); minR = Math.max(hd, Math.min(maxR, G.minScale)); target = 1 / G.fps;
    if (cur > maxR || cur < minR) { cur = Math.min(maxR, Math.max(minR, cur)); setRatio(cur); }
  };
  retarget(); cur = maxR; setRatio(cur);
  function step(rdt) {
    if (!G.dynamic) return;
    acc += rdt; n++;
    if (acc < 1.5) return;
    const avg = acc / n; acc = 0; n = 0;
    let next = cur;
    tried -= 1.5;
    if (avg > target * 1.18) { next = Math.max(minR, cur * 0.88); calm = 0; if (tried > 0) { tried = 0; wait = Math.min(300, wait * 2); } } // too slow: render fewer pixels
    else if (avg < target * 0.8) next = Math.min(maxR, cur * 1.06);   // headroom: sharpen back up
    else if (avg < target * 1.05 && cur < maxR - 0.01 && (calm += 1.5) >= wait) { next = Math.min(maxR, cur * 1.08); calm = 0; tried = 6; } // on time (a 60 Hz screen never shows more headroom than that): try it sharper, less often after each try that didn't hold
    if (Math.abs(next - cur) > 0.02) { cur = next; setRatio(cur); }
  }
  step.atMin = () => !G.dynamic || cur <= minR + 0.01; step.atMax = () => cur >= maxR - 0.01; step.retarget = retarget;
  return step;
}

// Detail that only takes spare time (the grass infill, src/nature/groundcover.js setFill). Every 2 s it looks at the
// frames: with the render scale at its best, the median on time and almost none late, fill (0..1) goes up a step; two
// late windows in a row (the median, or more than 1 frame in 20) take it back down, and that level is then off limits
// for a while, longer each time (20 s, 40 s, ... 10 min), so it settles just under what the machine can do instead of
// probing past it. The median and late frames, not the mean, and two windows, not one: a stray hitch (a GC, a tab
// switch) isn't the grass's doing. "On time" is the cap's frame time, or the frame time the machine had with no infill
// if that's shorter (uncapped at 120 Hz: the grass gets the time each frame waits for the screen, not the 60th of a
// second the cap would allow, so it never costs frames per second).
// Call every frame like the governor; onChange(fill) applies it.
export function makeFill(G, scaler, onChange) {
  let fill = 0, ceil = 1, hold = 0, wait = 20, settle = 8, acc = 0, bad = 0, base = 1; const ms = [];
  const step = function (sec, work, spike) {
    if (spike || sec > 0.5) { settle = Math.max(settle, 2); return; } // streaming or a jump isn't the machine's pace
    if ((settle -= sec) > 0) return;
    ms.push(sec); acc += sec; if (acc < 2) return;
    ms.sort((a, b) => a - b); const med = ms[ms.length >> 1]; if (fill === 0) base = med;
    const t = Math.min(1 / G.fps, Math.max(base, 1 / 360)); let late = 0; for (const v of ms) if (v > t * 1.3) late++;
    const lateF = late / ms.length;
    hold -= acc; acc = 0; ms.length = 0;
    bad = med > t * 1.08 || lateF > 0.05 ? bad + 1 : 0;
    if (bad >= 2) {
      bad = 0; if (fill > 0) { ceil = Math.max(0, fill - 0.05); fill = Math.max(0, fill - 0.2); hold = wait; wait = Math.min(600, wait * 2); onChange(fill); }
    } else if (scaler.atMax() && med < t * 1.015 && lateF < 0.025 && fill < (hold > 0 ? ceil : 1)) { fill = Math.min(1, fill + 0.05); onChange(fill); }
  };
  step.value = () => fill;
  return step;
}

// What can change while playing when the tier steps down (the rest waits for the next load)
const LIVE = ['scale', 'minScale', 'fps', 'view', 'pedDraw', 'peds', 'traffic', 'parked', 'veg', 'lod'];
// Call every frame with its real length in seconds (rAF to rAF, not clamped), the seconds the frame's own work took, and
// whether it was a streaming or loading spike (not counted). apply(P) changes the live settings to preset P's; note(label)
// tells the player. Headroom is judged by the work, since a 60 Hz display holds every frame at 16.7 ms.
export function makeGovernor(G, scaler, apply, note) {
  if (!G.auto) return () => { };
  let slow = 0, fast = 0, cool = 25, up = false;
  return function govern(sec, work, spike) {
    if (spike || sec > 0.5) return; // a hitch isn't the machine's pace
    if ((cool -= sec) > 0) return;
    const t = 1 / G.fps, i = ORDER.indexOf(G.tier);
    slow = scaler.atMin() && sec > t * 1.35 ? slow + sec : Math.max(0, slow - sec * 0.5);
    fast = scaler.atMax() && work < t * 0.45 && sec < t * 1.1 ? fast + sec : 0;
    if (slow > 8 && i > 0) { // ~8 s of slow frames at the lowest render scale
      const id = ORDER[i - 1], P = PRESETS[id]; slow = 0; cool = 25; G.tier = id; saveAuto(id, G.detected);
      for (const k of LIVE) G[k] = G.base[k] = P[k]; tuned(G, G.base); scaler.retarget(); apply(P); if (note) note(P.label);
    }
    if (fast > 60 && !up && i < ORDER.indexOf(G.detected)) { up = true; saveAuto(ORDER[i + 1], G.detected); } // a minute of headroom: one step back up, next time
  };
}

// A preset picked by hand stays (makeGovernor leaves it alone), but not at the price of the frame rate: where a machine
// can't hold it, what shows least is given up a step at a time, and comes back after a while of time to spare (a longer
// while after each try that didn't hold). Two ladders. gpu, once the resolution is at its lowest: 1 the lens (depth of
// field, motion blur), 2 the mist's shafts, 3 the traced shade, and 720 rows. cpu, when the frame's own work is what's
// late: 1-4 how far and how many, in quarters of the way to Low's numbers. Same calls as the governor; apply(G, gpu, cpu).
const COUNTS = ['view', 'pedDraw', 'peds', 'traffic', 'parked', 'veg', 'lod'];
export function makeKeeper(G, scaler, apply) {
  if (G.auto || !G.dynamic) return () => { };
  const P = { ...G.base }, L = PRESETS.low, at = { gpu: 0, cpu: 0 }, given = []; let t = 0, n = 0, wk = 0, calm = 0, wait = 16, tried = 0, cool = 3;
  const move = (k, d) => {
    at[k] += d; cool = 2; calm = 0;
    for (const c of COUNTS) if (P[c] > L[c]) { const v = P[c] + (L[c] - P[c]) * at.cpu / 4; G.base[c] = c === 'lod' ? v : Math.round(v); } tuned(G, G.base);
    G.minScale = at.gpu > 2 ? 0 : P.minScale; scaler.retarget(); apply(G, at.gpu, at.cpu);
  };
  return function keep(sec, work, spike) {
    if (spike || sec > 0.5 || (cool -= sec) > 0) return;
    t += sec; n++; wk += work; if (t < 2) return;
    const T = 1 / G.fps, avg = t / n, w = wk / n; tried -= t; t = n = wk = 0;
    if (avg > T * 1.12) {
      const k = w > T * 0.8 && at.cpu < 4 ? 'cpu' : !scaler.atMin() ? null : at.gpu < 3 ? 'gpu' : at.cpu < 4 ? 'cpu' : null; calm = 0;
      if (k) { if (tried > 0) wait = Math.min(600, wait * 2); tried = 0; given.push(k); move(k, 1); }
    } else if (given.length && avg < T * 1.05 && (given.at(-1) === 'cpu' ? w < T * 0.65 : scaler.atMax()) && (calm += 2) >= wait) { tried = 12; move(given.pop(), -1); }
  };
}
