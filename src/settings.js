// Everything a player can turn up, down, on or off (the Settings screen, src/ui/shell.js), in one table. A slider goes from 1 to 10 and 5 is the game as it comes: TUNE says what 1, 5 and
// 10 mean, T holds what each one comes to right now, and the game reads T where the thing happens (T.shake, T.wind): nothing else to wire up.
//   T.view ...   what it comes to now     setTune(id, v)   v: 1-10, or true / false for a switch; null: as it comes     tuneOf(id)   where it stands     onTune(f)   f(id) after every change
// load: read once while the game loads, so a change shows from the next load on. Kept in this browser, apart from the progress.
const KEY = 'pw-auto-online-tune';
export const SECTIONS = [['graphics', 'Graphics'], ['picture', 'Picture'], ['world', 'World'], ['life', 'People and cars'], ['camera', 'Camera and mouse'], ['sound', 'Sound'], ['display', 'On screen'], ['sky', 'Time and weather'], ['progress', 'Progress']];
const S = (sec, id, label, lo, mid, hi, o) => ({ sec, id, label, lo, mid, hi, ...o }), B = (sec, id, label, o) => ({ sec, id, label, sw: true, ...o });
export const TUNE = [
  S('graphics', 'res', 'Resolution', 0.6, 1, 1.7, { note: 'Dynamic resolution goes no higher than this.' }), B('graphics', 'fps', 'Show the frame rate', { off: true }),
  S('picture', 'light', 'Brightness', 0.7, 1, 1.4, { look: 1 }), S('picture', 'contrast', 'Contrast', 0.8, 1, 1.28, { look: 1 }), S('picture', 'colour', 'Color', 0, 1, 1.6, { look: 1 }), S('picture', 'warm', 'Warmth', -1, 0, 1, { look: 1 }),
  S('picture', 'grade', 'Film look', 0, 1, 1.5, { look: 3 }), S('picture', 'glow', 'Glow', 0, 1, 2.6, { look: 3 }), S('picture', 'crisp', 'Sharpness', 0, 1, 1.33, { look: 3 }), S('picture', 'corners', 'Dark corners', 0, 1, 3, { look: 1 }), S('picture', 'grain', 'Film grain', 0, 1, 9, { look: 1 }),
  S('picture', 'smear', 'Motion blur strength', 0.3, 1, 2.6, { look: 3 }),
  S('world', 'view', 'View distance', 0.55, 1, 1.8, { note: 'How far streets and buildings are built. The mountains always show.' }), S('world', 'lod', 'Detail far away', 0.5, 1, 1.9), S('world', 'veg', 'Trees far away', 0.5, 1, 1.6),
  S('world', 'grass', 'Grass', 0, 1, 1.8, { load: true }), S('world', 'haze', 'Haze', 0.12, 1, 3.2), S('world', 'wind', 'Wind', 0, 1, 2.4), S('world', 'dust', 'Dust', 0, 1, 3),
  S('life', 'peds', 'People', 0, 1, 2.2, { note: 'People and cars come and go as you move along.' }), S('life', 'traffic', 'Traffic', 0, 1, 2), S('life', 'parked', 'Parked cars', 0, 1, 2), S('life', 'pedDraw', 'How far you see people', 0.6, 1, 2.2),
  S('camera', 'fov', 'Field of view', 40, 50, 78), S('camera', 'dist', 'Camera distance', 0.7, 1, 2.2), S('camera', 'shake', 'Camera shake', 0, 1, 2), S('camera', 'sway', 'Sway of your steps', 0, 1, 2.2, { note: '1: none.' }),
  S('camera', 'sens', 'Mouse speed', 0.25, 1, 2.6, { step: 0.5 }), S('camera', 'aim', 'Mouse speed while aiming', 0.25, 1, 2.6, { step: 0.5 }), B('camera', 'flip', 'Turn up and down around', { off: true }), B('camera', 'zones', 'Red and yellow where you aim', { note: 'Red kills, yellow injures.' }),
  S('sound', 'vol', 'Everything', 0, 1, 1.7), S('sound', 'music', 'Music and radio', 0, 1, 1.7), S('sound', 'fx', 'Guns, crashes and steps', 0, 1, 1.7), S('sound', 'motor', 'Engines and sirens', 0, 1, 1.8), S('sound', 'nature', 'Birds, wind and rain', 0, 1, 2.2), S('sound', 'talk', 'Voices', 0, 0.9, 1),
  S('display', 'hud', 'Size', 0.7, 1, 1.5), B('display', 'map', 'Small map'), B('display', 'map3d', '3D map', { note: 'Off: the flat map.' }), B('display', 'street', 'Street and speed'), B('display', 'purse', 'Time and money'), B('display', 'tips', 'How to play tips'), B('display', 'goal', 'What to do next'), B('display', 'feed', 'News feed'),
  S('sky', 'day', 'How fast the day goes', 0, 1, 5, { note: '1 stops the clock.' }),
];
const by = new Map(TUNE.map(t => [t.id, t])), fs = []; let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; const old = 'sens' in kept ? 1 : +(JSON.parse(localStorage.getItem('pw-auto-online-input')) || {}).sens || 1; if (old !== 1) kept.sens = Math.round(2 * (old < 1 ? 1 + 4 * (old - 0.25) / 0.75 : 5 + 5 * (old - 1) / 1.6)) / 2; /* the mouse speed from before 0.17 */ } catch (e) { }
export const tuneOf = id => { const t = by.get(id), v = kept[id]; return t.sw ? (typeof v === 'boolean' ? v : !t.off) : v >= 1 && v <= 10 ? v : 5; };
export const amount = (t, v) => v <= 5 ? t.lo + (t.mid - t.lo) * (v - 1) / 4 : t.mid + (t.hi - t.mid) * (v - 5) / 5;
export const T = {}; const put = id => { const t = by.get(id); T[id] = t.sw ? tuneOf(id) : amount(t, tuneOf(id)); }; for (const t of TUNE) put(t.id);
export function setTune(id, v) { if (v === null) delete kept[id]; else kept[id] = v; put(id); try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { } for (const f of fs) f(id); }
export const onTune = f => { fs.push(f); };
export const isTuned = sec => TUNE.some(t => t.sec === sec && t.id in kept);
// the counts and distances of a graphics preset, times what the player asked for; P: the preset's own (src/gfx.js), G: what the game reads
export const COUNTED = { view: 'view', lod: 'lod', veg: 'veg', peds: 'peds', traffic: 'traffic', parked: 'parked', pedDraw: 'pedDraw', scale: 'res' };
export function tuned(G, P) { for (const k in COUNTED) if (P[k] !== undefined) { const v = P[k] * T[COUNTED[k]]; G[k] = k === 'lod' || k === 'scale' ? v : Math.round(v); } return G; }
