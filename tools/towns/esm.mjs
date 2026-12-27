// Lets Node load the game's own modules (they are .js without a package.json) and three.js 0.160: import it first, then import(...) the game's files.
//   import { ROOT, load } from './esm.mjs';  const { shapeOf } = await load('src/world/bldgen.js');
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs'; import { register } from 'module'; import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let TH = join(ROOT, 'build/cache/three.module.js');
if (!existsSync(TH)) { mkdirSync(dirname(TH), { recursive: true }); const r = await fetch('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'); if (!r.ok) throw new Error('three.js: ' + r.status); writeFileSync(TH, await r.text()); }
TH = pathToFileURL(TH).href; const AD = pathToFileURL(join(ROOT, 'build/cache/addons')).href + '/';
for (const f of ['utils/BufferGeometryUtils.js']) { const q = join(ROOT, 'build/cache/addons', f); if (existsSync(q)) continue; mkdirSync(dirname(q), { recursive: true }); const r = await fetch('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/' + f); if (!r.ok) throw new Error(f + ': ' + r.status); writeFileSync(q, await r.text()); }
register('data:text/javascript,' + encodeURIComponent(`import { readFileSync } from 'fs'; const R = ${JSON.stringify(pathToFileURL(ROOT).href)};
export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(TH)}, shortCircuit: true, format: 'module' }; if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(AD)} + s.slice(13), shortCircuit: true, format: 'module' }; if (s[0] === '/') s = R + s; return n(s, c); }
export async function load(u, c, n) { if (u.startsWith('file:') && /\\.js$/.test(u)) return { format: 'module', shortCircuit: true, source: readFileSync(new URL(u)) }; return n(u, c); }`));
export const load = f => import(pathToFileURL(join(ROOT, f)).href);
let D = null; export const mapData = () => { if (D) return D; const js = readFileSync(join(ROOT, 'poway-data.js'), 'utf8'); return D = JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1)); };
// changed copies of the game's modules in place of its own (before the first load of them): use(new Map([[url, source]])), or usePatches(PATCHES) (tools/towns/pagecode.mjs patched)
export const use = files => register('data:text/javascript,' + encodeURIComponent(`let F = new Map(); export async function initialize(d) { F = new Map(d); } export async function resolve(s, c, n) { return F.has(s) ? { url: s, shortCircuit: true, format: 'module' } : n(s, c); } export async function load(u, c, n) { const s = F.get(u); if (s !== undefined) return { format: 'module', shortCircuit: true, source: s }; return n(u, c); }`), { data: [...files] });
export async function usePatches(P) { const { patched } = await import('./pagecode.mjs'); use(new Map([...new Set(P.map(p => p.file))].filter(f => f !== 'index.html').map(f => [pathToFileURL(join(ROOT, f)).href, patched(f, P.filter(q => q.file === f))]))); }
