// index.html's own code, run in Node a name at a time: ask for `Vehicle` and that class is cut out of the page and made, with
// whatever it uses made the same way when its line runs. So a race, a jump or a fishing trip can be played from start to
// end by the code the game ships, in seconds, with no browser. What only draws or sounds is a stand-in that does nothing.
//   dom(); loader({ stub: [...] }); const C = clock(), P = await openPage({ modules: ['src/carphys.js', ...], given: { ... } })
//   P.g.Vehicle        a name of the page (made on first use); P.g.hour = 12 sets one
//   P.made             the names made so far; P.missing: names nobody makes (they came out as `nothing`)
// given: names you give instead of the page's own. modules: files whose exports the page imports, loaded for real; what the
// page imports from any other file is `nothing`.
import { readFileSync, readdirSync, existsSync } from 'fs'; import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import { register } from 'module';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const nothing = new Proxy(function () { }, {
  get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { } : k === 'then' ? undefined : k === 'length' || k === 'size' ? 0 : k === 'toString' ? () => '' : nothing,
  set: () => true, apply: () => nothing, construct: () => nothing, has: () => true,
});

const ctx2d = new Proxy(function () { }, { get: (t, k) => k === 'measureText' ? s => ({ width: String(s).length * 8 }) : k === 'getImageData' || k === 'createImageData' ? (x, y, w = x, h = y) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : ctx2d, set: () => true, apply: () => ctx2d });
// a page with nothing on it: elements keep their text and children, canvases draw nowhere
export function dom() {
  const el = () => { const o = { width: 1, height: 1, style: {}, dataset: {}, children: [], hidden: false, textContent: '', innerHTML: '', className: '', value: '', offsetWidth: 1, getContext: () => ctx2d, addEventListener() { }, removeEventListener() { }, setAttribute() { }, removeAttribute() { }, getAttribute: () => null, focus() { }, blur() { }, remove() { }, closest: () => null, contains: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }),
    classList: { set: new Set(), add(...a) { a.forEach(k => this.set.add(k)); }, remove(...a) { a.forEach(k => this.set.delete(k)); }, toggle(k, on = !this.set.has(k)) { on ? this.set.add(k) : this.set.delete(k); return on; }, contains(k) { return this.set.has(k); } },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, append(...c) { for (const q of c) if (q && typeof q === 'object') this.appendChild(q); }, prepend() { }, insertBefore(c) { return this.appendChild(c); }, removeChild() { }, replaceChildren(...c) { this.children = []; this.append(...c); },
    querySelector: () => el(), querySelectorAll: () => [], insertAdjacentHTML() { }, get firstChild() { return this.children[0] || (this.children[0] = el()); } }; return new Proxy(o, { get(t, k) { if (k === 'children' && typeof t.innerHTML === 'string' && !t.children.length) { const n = (t.innerHTML.match(/<div/g) || []).length; for (let i = 0; i < n; i++) t.children.push(el()); } return t[k]; } }); };
  const ids = new Map(), body = el(), head = el(), D = { createElement: el, createElementNS: el, createTextNode: el, body, head, documentElement: el(), hidden: false, visibilityState: 'visible', fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]), add() { } }, addEventListener() { }, removeEventListener() { }, querySelector: () => el(), querySelectorAll: () => [],
    getElementById: k => { const own = [...body.children].find(c => c.id === k); if (own) return own; if (!ids.has(k)) { const e = el(); e.id = k; if (k === 'menu') e.hidden = true; ids.set(k, e); } return ids.get(k); } };
  const store = new Map(), G = globalThis; G.document = D; G.window = G; G.self = G; G.location = { search: '', hostname: 'localhost', href: 'http://localhost/', origin: 'http://localhost' }; G.devicePixelRatio = 1; G.innerWidth = 1280; G.innerHeight = 720;
  G.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }; G.sessionStorage = G.localStorage; G.listeners = new Map(); G.addEventListener = (k, f) => { (G.listeners.get(k) || G.listeners.set(k, []).get(k)).push(f); }; G.removeEventListener = () => { }; G.matchMedia = () => ({ matches: false, addEventListener() { } }); G.requestAnimationFrame = () => 0; G.Image = function () { return el(); }; G.Audio = G.Image;
  G.fetch = async u => { const f = join(ROOT, String(u).replace(/^\.?\//, '').replace(/[?#].*$/, '')); if (!existsSync(f)) return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; const b = readFileSync(f); return { ok: true, status: 200, json: async () => JSON.parse(b), text: async () => b.toString(), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
  const pads = []; Object.defineProperty(G, 'navigator', { value: { getGamepads: () => pads, userAgent: 'node', hardwareConcurrency: 4, maxTouchPoints: 0, language: 'en' }, configurable: true }); return { pads, press: code => { const e = { code, key: code, repeat: false, preventDefault() { }, stopImmediatePropagation() { e.eaten = true; }, stopPropagation() { }, target: body }; for (const f of G.listeners.get('keydown') || []) if (!e.eaten) f(e); return e.eaten; } };
}
// time that goes only as fast as the test lets it: Date, performance, timeouts and intervals
export function clock(start = Date.UTC(2026, 5, 1, 20)) {
  let t = 0, id = 1; const Q = new Map(), real = { setImmediate, now: performance.now.bind(performance) }; Date.now = () => start + Math.round(t); performance.now = () => t;
  globalThis.setTimeout = (f, ms = 0, ...a) => { Q.set(id, { at: t + ms, f, a }); return id++; }; globalThis.setInterval = (f, ms = 1, ...a) => { Q.set(id, { at: t + ms, every: Math.max(1, ms), f, a }); return id++; }; globalThis.clearTimeout = globalThis.clearInterval = k => { Q.delete(k); };
  return { real: real.now, get t() { return t; }, async step(ms) { const to = t + ms; for (;;) { let k = 0, q = null; for (const [i, e] of Q) if (e.at <= to && (!q || e.at < q.at)) { q = e; k = i; } if (!q) break; t = Math.max(t, q.at); if (q.every) q.at += q.every; else Q.delete(k); q.f(...q.a); await 0; } t = to; await new Promise(r => real.setImmediate(r)); } };
}
// modules by name: three from the cache, add-ons that aren't there and the files in `stub` as `nothing` under every name anybody imports from them
export function loader({ three = join(ROOT, 'build/cache/three.module.js'), stub = [], give = {} } = {}) { // give: { file: the text of a module to have in its place }
  const names = {}, want = (f, re) => { const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(/import\s+([^;'"]*?)\s+from\s+['"]([^'"]+)['"]/g)) { const key = m[2].startsWith('three/') ? m[2] : m[2].startsWith('.') ? resolve(dirname(f), m[2]) : null; if (!key) continue; for (const k of m[1].replace(/\*\s+as\s+\w+|[{}]/g, '').split(',')) { const n = k.trim().split(/\s+as\s+/)[0].trim(); if (/^[\w$]+$/.test(n)) (names[key] || (names[key] = {}))[n] = 1; } } };
  const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(join(d, e.name)) : /\.js$/.test(e.name) && want(join(d, e.name)); }; walk(join(ROOT, 'src')); want(join(ROOT, 'index.html'));
  const none = `const P=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:k==='then'?undefined:k==='length'||k==='size'?0:k==='toString'?()=>'':n,set:()=>true,apply:()=>n,construct:()=>n,has:()=>true});const n=P();`;
  const made = {}; for (const k of Object.keys(names)) made[k] = none + Object.keys(names[k]).map(n => `export const ${n}=n;`).join('');
  const T = pathToFileURL(resolve(three)).href, add = join(dirname(resolve(three)), 'addons/'), S = [...stub, ...Object.keys(give)].map(f => join(ROOT, f)); for (const [f, code] of Object.entries(give)) { const k = join(ROOT, f), own = new Set([...code.matchAll(/export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+([\w$]+)/g)].map(m => m[1])); made[k] = none + Object.keys(names[k] || {}).filter(n => !own.has(n)).map(n => `export const ${n}=n;`).join('') + code; }
  register('data:text/javascript,' + encodeURIComponent(`import { readFileSync, existsSync } from 'fs'; import { fileURLToPath, pathToFileURL } from 'url'; let D;
export async function initialize(d) { D = d; }
export async function resolve(s, c, n) { if (s === 'three') return { url: D.T, shortCircuit: true, format: 'module' }; if (s.startsWith('three/addons/')) { const f = D.add + s.slice(13); return existsSync(f) ? { url: pathToFileURL(f).href, shortCircuit: true, format: 'module' } : { url: 'none:' + s, shortCircuit: true, format: 'module' }; } if (/^https:/.test(s)) return { url: 'none:' + s, shortCircuit: true, format: 'module' }; return n(s, c); }
export async function load(u, c, n) { if (u.startsWith('none:')) return { format: 'module', shortCircuit: true, source: D.made[u.slice(5)] || 'export default 0;' }; if (u.startsWith('file:') && /\\.js$/.test(u)) { const f = fileURLToPath(u); return { format: 'module', shortCircuit: true, source: D.S.includes(f) ? D.made[f] || '' : readFileSync(f) }; } return n(u, c); }`), { data: { T, add, S, made } });
}

// the top-level statements of a script: [{ kind, names, a, b }]. Strings, templates, comments and regular expressions are stepped over
export function statements(src) {
  const out = [], n = src.length; let i = 0, depth = 0, start = -1, prev = '', word = '';
  const isW = c => /[\w$]/.test(c), tmpl = [];
  const regexOk = () => prev === '' || /[(,=:[!&|?{};+\-*%~^<>]/.test(prev) || /^(return|typeof|case|in|of|new|delete|void|throw|else|do|await|yield)$/.test(word);
  const after = k => { for (;;) { while (/\s/.test(src[k] || 'x')) k++; if (src[k] === '/' && src[k + 1] === '/') { while (k < n && src[k] !== '\n') k++; } else if (src[k] === '/' && src[k + 1] === '*') k = src.indexOf('*/', k + 2) + 2; else return src.slice(k, k + 1); } }; // (what comes next, past any comment: one after an if's block used to swallow the line behind it)
  const push = end => { const s = src.slice(start, end), m = /^(?:export\s+)?(async\s+function\*?|function\*?|class|const|let|var|import)\b/.exec(s); if (m) out.push({ kind: m[1].replace(/\s+/g, ' '), a: start, b: end, s }); start = -1; };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (start < 0 && depth === 0) { if (c === ';') { i++; continue; } start = i; }
    if (c === "'" || c === '"') { let j = i + 1; while (src[j] !== c) j += src[j] === '\\' ? 2 : 1; i = j + 1; prev = '"'; word = ''; continue; }
    if (c === '`' || (c === '}' && tmpl.length && tmpl[tmpl.length - 1] === depth)) {
      if (c === '}') { tmpl.pop(); depth--; }
      let j = i + 1; while (src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
      if (src[j] === '`') { i = j + 1; prev = '"'; } else { depth++; tmpl.push(depth); i = j + 2; prev = '('; }
      word = ''; continue;
    }
    if (c === '/' && regexOk()) { let j = i + 1, cls = false; while (cls || src[j] !== '/') { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } j++; while (isW(src[j])) j++; i = j; prev = '"'; word = ''; continue; }
    if (isW(c)) { let j = i; while (j < n && isW(src[j])) j++; word = src.slice(i, j); prev = 'a'; i = j; continue; }
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) {
      depth--; i++; prev = c; word = '';
      if (depth === 0 && c === '}' && start >= 0) { const head = src.slice(start, start + 40); if (/^(?:export\s+)?(?:async\s+)?(?:function|class)\b/.test(head) || !/^(?:export\s+)?(?:const|let|var|import)\b/.test(head) && !/^[;.,()?:=+\-*/&|[]/.test(after(i))) push(i); }
      continue;
    }
    if (c === ';' && depth === 0) { push(i + 1); i++; prev = ';'; word = ''; continue; }
    prev = c; word = ''; i++;
  }
  if (start >= 0) push(n);
  return out;
}

// the parts of `a = 1, { b, c: d } = f(), e` as [pattern, whole]
function declarators(s) {
  const parts = []; let depth = 0, i = 0, from = 0, q = ''; const n = s.length;
  // (strings, templates and regular expressions here are rare enough before the commas that count: quotes are stepped over, the rest balances)
  while (i < n) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"' || c === '`') q = c;
    else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) { parts.push(s.slice(from, i)); from = i + 1; }
    i++;
  }
  parts.push(s.slice(from)); return parts;
}
const patNames = p => { p = p.trim(); if (/^[\w$]+$/.test(p)) return [p]; const out = []; for (const q of p.replace(/^[{[]|[}\]]$/g, '').split(',')) { const m = /(?:^|[:.{[]\s*)([\w$]+)\s*(?:=[^=].*)?[}\]]*$/.exec(q.trim()); if (m) out.push(m[1]); } return out; };

export async function openPage({ modules = [], given = {}, page = 'index.html', log = false }) {
  const html = readFileSync(join(ROOT, page), 'utf8'), m = /<script type="module">([\s\S]*)<\/script>/.exec(html), src = m[1];
  const D = new Map(), imports = new Map(), G = Object.assign(Object.create(null), given), made = [], missing = new Set(), making = [];
  for (const st of statements(src)) {
    if (st.kind === 'import') {
      const q = /^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/.exec(st.s); if (!q) continue; const from = q[2].replace(/^\.\//, '');
      const star = /^\*\s+as\s+([\w$]+)$/.exec(q[1]); if (star) { imports.set(star[1], [from, '*']); continue; }
      for (const k of q[1].replace(/[{}]/g, '').split(',')) { const [a, b] = k.trim().split(/\s+as\s+/); if (a) imports.set((b || a).trim(), [from, a.trim()]); }
    } else if (/function|class/.test(st.kind)) { const nm = /(?:function\*?|class)\s+([\w$]+)/.exec(st.s); if (nm) D.set(nm[1], { fn: st.s, name: nm[1] }); }
    else {
      const body = st.s.replace(/^(?:const|let|var)\s+/, '').replace(/;\s*$/, '');
      for (const p of declarators(body)) { const t = p.replace(/^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*/, ''), eq = /^((?:[\w$]+)|\{[\s\S]*?\}|\[[\s\S]*?\])\s*(?:=(?!=)([\s\S]*))?$/.exec(t.trim()); if (!eq) continue; const names = patNames(eq[1]); for (const k of names) D.set(k, { pat: eq[1], val: eq[2], names }); }
    }
  }
  const mods = new Map(); for (const f of modules) mods.set(f, await import(pathToFileURL(join(ROOT, f)).href));
  const scope = new Proxy(G, {
    has: (t, k) => typeof k === 'string' && (k in t || D.has(k) || imports.has(k) || !(k in globalThis)),
    get(t, k) { if (k === Symbol.unscopables || typeof k !== 'string') return undefined; if (k in t) return t[k]; return make(k); },
    set(t, k, v) { t[k] = v; return true; },
  });
  const run = code => new Function('scope', `with (scope) { ${code} }`)(scope);
  function make(k) {
    if (imports.has(k)) { const [f, n] = imports.get(k), M = mods.get(f); if (M) return n === '*' ? (G[k] = M) : M[n]; missing.add(k + ' (' + f + ')'); return (G[k] = nothing); }
    const d = D.get(k); if (!d) { missing.add(k); return (G[k] = nothing); }
    made.push(k); if (log) console.log('  '.repeat(making.length) + k); making.push(k);
    try {
      if (d.fn) return (G[k] = run(`return (${d.fn});`));
      for (const q of d.names) G[q] = undefined;
      if (d.val === undefined) return undefined;
      const plain = /^[\w$]+$/.test(d.pat);
      if (plain) return (G[k] = run(`return (${d.val}\n);`));
      run(`(${d.pat} = (${d.val}\n));`); return G[k];
    } catch (e) { e.message = `${making.join(' > ')}: ${e.message}`; throw e; } finally { making.pop(); }
  }
  return { g: scope, G, made, missing, names: D, imports, run, mods };
}
