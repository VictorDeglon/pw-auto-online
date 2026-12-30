// The menus and the HUD photographed without the game: the real markup, styles and shell, no world, in about ten seconds.
//   node tools/ui/look.mjs --out DIR [--w 1600 --h 900] [--bg game.jpg] [--mobile] view ...
//     views: boot, ready, menu, online, career, character, achievements, settings, controls, credits, name, account, pause, hud, wanted, dialog, notes, talk@3, talktold@3, talkhurt@3, talkcop
//     view@id focuses that element first (menu@play); --bg puts a picture of the game behind the HUD
import { mkdirSync, readFileSync } from 'fs'; import { join, resolve } from 'path'; import { openPage, ROOT } from '../viewer.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, has = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const OUT = resolve(take('--out', 'build/ui')), w = +take('--w', 1600), h = +take('--h', 900), bg = take('--bg', ''), mobile = has('--mobile'); mkdirSync(OUT, { recursive: true });
let html = readFileSync(ROOT + '/index.html', 'utf8'); const at = html.lastIndexOf('<script type="module">'), end = html.lastIndexOf('</script>'); // the game itself: left out
html = html.slice(0, at) + `<script type="module" src="/tools/ui/look.page.js"></script>` + html.slice(end + 9);
html = html.replace(/<script>import\('\.\/src\/online\/nkconfig\.js'\)[\s\S]*?<\/script>/, '');
if (bg) html = html.replace('</head>', `<script>window.LOOKBG = "data:image/jpeg;base64,${readFileSync(resolve(bg)).toString('base64')}"</script></head>`);
const V = await openPage(html, { w, h, limit: 110, mobile });
for (const a of args) { const [v, id] = a.split('@'); try { await V.ev(`look(${JSON.stringify(v)}, ${JSON.stringify(id || '')})`); await new Promise(r => setTimeout(r, 700)); await V.shot(join(OUT, a.replace('@', '-') + '.jpg')); } catch (e) { V.log(a, String(e.message).slice(0, 400)); } }
V.log('pictures in', OUT); V.quit(0);
