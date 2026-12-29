// A test street for light and leaves, drawn in a headless browser in about a minute with the game's own sky, sun, shadow maps, trees at every
// distance (leaf by leaf near you, cards far off) and final picture (src/daylight.js, sky.js, skyenv.js, cascades.js, post.js, nature/vegetation.js):
//   node tools/nature/farview.mjs --out DIR [--gfx medium|high] [--sp oak,eucalyptus,...] [--w --h --limit s] [--label x] [--far JSON: changes to the preset's far, src/gfx.js] name:px,up,pz,tx,ty,tz,hour[,fov] ...
// The street runs north from z = 20 to -640 along x = 0, eight metres wide, a walk on each side, trees behind the walks from 9 m to 600 m off, a white
// house, lamp posts, a parked car's box and a fence on the left at z = -14 .. -34. The sun rises over +x and sets over -x. --js 'code': run in the page first (S: what it made).
// After dark (hour 18.6 and later) the lamp posts are the game's own street lamps, lit. S.wet(k): how wet the street is. --hold FILE: when it's done it waits, and does what is
// written to FILE, a line each, until the limit: `reload`, `js CODE`, `quit`, or `LABEL name:view` (so a change to the look is seen in ten seconds, in one browser).
import { mkdirSync, existsSync, readFileSync, unlinkSync } from 'fs';
import { join, resolve } from 'path';
import { openPage, importmap } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const OUT = resolve(take('--out', '.')), w = +take('--w', 1280), h = +take('--h', 720), limit = +take('--limit', 300), gfx = take('--gfx', 'medium'), sp = take('--sp', 'eucalyptus,oak,pepper,sycamore,jacaranda,crape').split(','), label = take('--label', ''), js = take('--js', ''), far = JSON.parse(take('--far', '{}')), hold = take('--hold', '');
mkdirSync(OUT, { recursive: true });
const V = await openPage(`<!doctype html><meta charset="utf8"><style>body{margin:0}</style>${importmap()}<script>window.VIEW = ${JSON.stringify({ w, h, gfx, sp, far })}</script><script type="module" src="/tools/nature/farview.page.js"></script>`, { w, h, limit });
if (js) V.log(await V.ev(`(async () => { ${js} })()`));
const shoot = async (v, label) => { const i = v.indexOf(':'), n = v.slice(0, i), r = await V.ev(`shoot(${v.slice(i + 1)})`); await V.shot(join(OUT, (label ? label + '-' : '') + n + '.jpg')); V.log(label, n, JSON.stringify(r)); };
for (const v of args) await shoot(v, label);
if (hold) { V.log('holding'); for (let on = true; on;) { await new Promise(r => setTimeout(r, 300)); if (!existsSync(hold)) continue; const L = readFileSync(hold, 'utf8').split('\n').map(l => l.trim()).filter(Boolean); unlinkSync(hold);
  for (const l of L) try { if (l === 'quit') { on = false; break; } else if (l === 'reload') await V.reload(); else if (l.startsWith('js ')) V.log(JSON.stringify(await V.ev(`(async () => { ${l.slice(3)} })()`))); else { const k = l.indexOf(' '); await shoot(l.slice(k + 1), l.slice(0, k)); } } catch (e) { V.log('failed:', String(e.message || e).slice(0, 900)); } V.log('done'); } }
V.quit(0);
