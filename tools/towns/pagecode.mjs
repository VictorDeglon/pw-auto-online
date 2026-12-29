// The game's own functions, read out of index.html by name with everything they need, for the small viewers and for Node:
//   const C = pageCode(WANT, STUBS, patches)   -> { code, imports: [{ names, from }], found: [...], missing: [...] }
// WANT: names to start from; whatever they mention that index.html declares comes along, unless it's in STUBS (the caller
// makes those itself). patches: [{ file, from, to }] applied to the source first (changes asked for but not made yet).
import { readFileSync } from 'fs';
import { ROOT } from './esm.mjs';

export function patched(file, patches = []) {
  let s = readFileSync(ROOT + '/' + file, 'utf8');
  for (const p of patches) if (p.file === file) { const i = s.indexOf(p.from); if (i < 0) { if (s.includes(p.to)) continue; throw new Error('patch does not fit ' + file + ': ' + p.from.slice(0, 90)); } if (s.indexOf(p.from, i + 1) >= 0) throw new Error('patch fits twice in ' + file + ': ' + p.from.slice(0, 90)); s = s.slice(0, i) + p.to + s.slice(i + p.from.length); }
  return s;
}
export function pageCode(WANT, STUBS = [], patches = []) {
  const html = patched('index.html', patches), src = [...html.matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  // top-level statements: a declaration starts at column 0 and runs to the next line that starts there with a closing bracket
  const blocks = [], byName = new Map(), imp = new Map(), stub = new Set(STUBS);
  let cur = null; const end = () => { if (cur) blocks.push(cur.join('\n')); cur = null; };
  // (several imports or declarations on one line: each its own)
  for (const l of src.split('\n').flatMap(l => /^import .*;\s*import /.test(l) ? l.split(/;\s*(?=import )/) : /^(let|const) \w+ = [^;'"`(){}[\]]*;\s*(const|let) /.test(l) ? [l.slice(0, l.indexOf(';') + 1), l.slice(l.indexOf(';') + 1).trim()] : [l])) {
    const im = l.match(/^import\s+(.+?)\s+from\s+'([^']+)'/); if (im) { end(); const from = im[2], s = im[1]; if (/^\*\s+as\s+/.test(s)) imp.set(s.replace(/^\*\s+as\s+/, ''), { from, all: true }); else for (const q of s.replace(/[{}]/g, '').split(',')) { const [a, b] = q.trim().split(/\s+as\s+/); if (a) imp.set(b || a, { from, name: a }); }
      const rest = l.slice(im[0].length).replace(/^\s*;\s*/, ''); if (/^(const|let) /.test(rest)) blocks.push(rest); continue; }
    if (/^(async function|function|class|const|let)\b/.test(l)) { end(); cur = [l]; if (/^(const|let) .*;(\s*\/\/.*)?$/.test(l) && l.split('{').length <= l.split('}').length || /^(async )?function.*\}\s*(\/\/.*)?$/.test(l) || /^class .*\}\s*$/.test(l)) end(); }
    else if (cur && /^\s|^[}\])]|^$/.test(l)) { cur.push(l); if (/^[}\])]/.test(l)) end(); } else end();
  } end();
  blocks.forEach((b, bi) => { let m = b.match(/^(?:async function|function|class)\s*\*?\s*(\w+)/); if (m) { byName.set(m[1], bi); return; }
    const s = b.replace(/^(const|let) /, ','); let d = 0, q = 0; // every name a const or let declares, at depth 0
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = 0; continue; } if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; } if (c === '"' || c === "'" || c === '`') { q = c; continue; } if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ',' && !d) { m = s.slice(i).match(/^,\s*(\w+)\s*(=|,|;)/); if (m) byName.set(m[1], bi); else if ((m = s.slice(i).match(/^,\s*[[{]([^\]}]+)[\]}]\s*=/))) for (const w of m[1].split(',')) byName.set(w.trim().split(':').pop().trim(), bi); } } });
  const take = new Set(), used = new Map(), missing = [], todo = [...WANT], seen = new Set();
  while (todo.length) { const n = todo.pop(); if (seen.has(n)) continue; seen.add(n); if (stub.has(n)) continue;
    if (imp.has(n)) { used.set(n, imp.get(n)); continue; } const bi = byName.get(n); if (bi === undefined) { if (WANT.includes(n)) missing.push(n); continue; } if (take.has(bi)) continue; take.add(bi);
    const body = blocks[bi].replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1').replace(/'(?:[^'\\\n]|\\.)*'/g, "''"); for (const m of body.matchAll(/(\.\s*)?([A-Za-z_$][\w$]*)/g)) if (!m[1] || /\.\.\.\s*$/.test(body.slice(Math.max(0, m.index - 1), m.index + m[1].length))) if (!seen.has(m[2])) todo.push(m[2]); }
  const by = new Map(); for (const [n, i] of used) { if (!by.has(i.from)) by.set(i.from, []); by.get(i.from).push(i.all ? '* as ' + n : i.name === n ? n : i.name + ' as ' + n); }
  const imports = []; for (const [from, L] of by) { const star = L.filter(q => q[0] === '*'), rest = L.filter(q => q[0] !== '*'); for (const q of star) imports.push(`import ${q} from '${from}';`); if (rest.length) imports.push(`import { ${rest.join(', ')} } from '${from}';`); }
  return { code: [...take].sort((a, b) => a - b).map(i => blocks[i]).join('\n'), imports, found: [...take].map(i => blocks[i].slice(0, 60)), missing, size: take.size };
}
