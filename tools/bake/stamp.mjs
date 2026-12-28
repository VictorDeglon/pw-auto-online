// What the shipped results in assets/bake/ were worked out from: a signature over the code and data they depend on. bake.mjs writes it into assets/bake/index.json; a site whose files give another one isn't sent (tools/site-deploy.cjs).
//   node tools/bake/stamp.mjs [DIR]        prints both, exit 1 when they differ
import { readFileSync, readdirSync, existsSync } from 'fs'; import { createHash } from 'crypto'; import { join, dirname, resolve } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const SKIP = /^src\/(version\.js|ui\/|online\/|guns\/|games\/|fx\/|post|audio|music|camera|humans|rays|sky|clouds|budget|gfx|texpress|carkit|carmods|cardesign)/; // (what can't change the land, the lots or what is planted)
export function stamp(dir) {
  const L = ['index.html', 'poway-data.js'], walk = d => { for (const e of readdirSync(join(dir, d), { withFileTypes: true })) { const p = d + '/' + e.name; if (e.name.startsWith('.')) continue; if (e.isDirectory()) walk(p); else if (/\.(js|json|bin|png)$/.test(e.name) && !SKIP.test(p)) L.push(p); } };
  walk('src'); walk('data'); const H = createHash('sha256'); for (const f of L.sort()) H.update(f + '\0').update(createHash('sha256').update(readFileSync(join(dir, f))).digest()); return H.digest('hex').slice(0, 16);
}
export const shippedStamp = dir => { const f = join(dir, 'assets/bake/index.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).stamp : null; };
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) { const dir = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '../..')), a = stamp(dir), b = shippedStamp(dir); console.log('these files', a, ' assets/bake', b); process.exit(a === b ? 0 : 1); }
