// The character editor as a folder that stands alone (for a web page of its own): node tools/character-editor/pack.mjs OUT
// Copies the page, its data and the two files it shares with the game, and points the imports at the copies.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'fs'; import { join, dirname, resolve } from 'path'; import { fileURLToPath } from 'url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..'), OUT = resolve(process.argv[2] || 'build/character-editor'); mkdirSync(OUT, { recursive: true });
cpSync(join(HERE, 'data'), join(OUT, 'data'), { recursive: true }); for (const f of ['editor.js', 'hair.js']) cpSync(join(HERE, f), join(OUT, f)); for (const f of ['looks.js', 'life.js']) cpSync(join(ROOT, 'src/people', f), join(OUT, f)); cpSync(join(ROOT, 'assets/humans/hero/LICENSE.md'), join(OUT, 'LICENSE.md'));
const p = readFileSync(join(HERE, 'person.js'), 'utf8'), q = p.replaceAll("'../../src/people/", "'./"); if (p === q || q.includes('../')) throw new Error('an import still points outside'); writeFileSync(join(OUT, 'person.js'), q);
const h = readFileSync(join(HERE, 'index.html'), 'utf8'); if (/(src|href)="\.\./.test(h)) throw new Error('the page points outside'); writeFileSync(join(OUT, 'index.html'), h); console.log(OUT);
