// Bakes the outlines the far plants' cards are drawn in to (src/nature/strips.js): assets/nature/strips.json, about a minute. Every plant the
// game draws is grown or loaded as the game does it, in summer and winter leaf and at each preset's detail, its 64 baked views read back,
// and for every direction it can be seen from, how far it reaches at each height. Run it again when a plant's model or its growing changes.
//   node tools/world/strips.mjs [--limit s] [--dry]     prints how much of each square card is left
import { writeFileSync } from 'fs'; import { join } from 'path'; import { openPage, importmap, ROOT } from '../viewer.mjs';
const a = process.argv, V = await openPage(`<!doctype html><meta charset="utf8">${importmap()}<script type="module" src="/tools/world/strips.page.js"></script>`, { w: 320, h: 200, limit: a.includes('--limit') ? +a[a.indexOf('--limit') + 1] : 420 });
const r = JSON.parse(await V.ev('JSON.stringify(window.strips)')); let b = 0, s = 0, n = 0;
for (const [k, vs] of Object.entries(r.species)) { V.log(k.padEnd(14), vs.map(v => `${Math.round(v.box * 100)}/${Math.round(v.strip * 100)}`).join(' ')); for (const v of vs) { b += v.box; s += v.strip; n++; delete v.box; delete v.strip; } }
V.log(`${n} plants: the box round them is ${(b / n * 100).toFixed(0)}% of the square card, the strips ${(s / n * 100).toFixed(0)}%`);
if (!a.includes('--dry')) writeFileSync(join(ROOT, 'assets/nature/strips.json'), JSON.stringify(r) + '\n'); V.quit(0);
