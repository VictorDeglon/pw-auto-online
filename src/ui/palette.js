// The interface's nine colours for code that draws (canvas maps, SVG strings, toasts). They are written once, in
// src/ui/sunset.css :root as --name-rgb, and read from there, so CSS and drawing can never drift apart (STYLE.md).
//   col('ember')        'rgb(255,122,46)'
//   col('night', .8)    'rgba(26,18,32,0.8)'
//   rgbOf('bone')       [245, 233, 211]   (for code that mixes, e.g. a lerp toward a palette colour)
export const NAMES = ['night', 'dusk', 'bone', 'dust', 'ember', 'flare', 'cash', 'blood', 'siren'];
const RGB = {};
let ready = false;

function load() {
  const cs = getComputedStyle(document.documentElement);
  for (const n of NAMES) {
    const v = cs.getPropertyValue('--' + n + '-rgb').trim().split(/\s+/).map(Number);
    if (v.length !== 3 || v.some(x => !Number.isFinite(x))) return false; // the stylesheet isn't applied yet: try again next call
    RGB[n] = v;
  }
  return (ready = true);
}

export function rgbOf(name) {
  if (!ready && !load()) return [0, 0, 0];
  const c = RGB[name];
  if (!c) throw new Error(`palette: no colour "${name}" (the palette is ${NAMES.join(', ')})`);
  return c;
}

export function col(name, a = 1) {
  if (!ready && !load()) return 'transparent';
  const c = rgbOf(name);
  return a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;
}

// relative luminance 0..1 of a palette colour: what text goes on top of it (night on the light ones, bone on the dark)
export function onCol(name) {
  const [r, g, b] = rgbOf(name).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? 'night' : 'bone';
}
