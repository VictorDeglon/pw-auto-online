// Two world-check runs side by side: the counts of each check and kind, the gate, and the screenshots the two runs
// share by name (run.mjs --shots-at), as one page.
//   node tools/worldcheck/compare.mjs <before dir> <after dir> [out.html] [--inline]   (default <after dir>/compare.html)
// Each dir holds a run's latest.json and its .jpg shots; the page links the shots by relative path, so keep it beside
// them, or pass --inline to put the pictures in the page (one file to send).
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), INLINE = args.includes('--inline'), [A, B, outArg] = args.filter(a => a !== '--inline');
if (!A || !B) { console.error('usage: node tools/worldcheck/compare.mjs <before dir> <after dir> [out.html]'); process.exit(2); }
const load = d => JSON.parse(fs.readFileSync(path.join(d, 'latest.json'), 'utf8'));
const a = load(A), b = load(B), out = path.resolve(outArg || path.join(B, 'compare.html')), rel = d => path.relative(path.dirname(out), d).split(path.sep).join('/') || '.';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rows = [];
for (const k of new Set([...Object.keys(a.checks), ...Object.keys(b.checks)])) {
  const x = a.checks[k] || { by: {}, count: 0 }, y = b.checks[k] || { by: {}, count: 0 };
  rows.push(`<tr class="all"><th>${esc(k)}</th><td></td><td>${x.count}</td><td>${y.count}</td><td>${delta(x.count, y.count)}</td></tr>`);
  for (const kind of new Set([...Object.keys(x.by || {}), ...Object.keys(y.by || {})])) { const p = (x.by || {})[kind] || 0, q = (y.by || {})[kind] || 0;
    rows.push(`<tr><th></th><td>${esc(kind)}</td><td>${p}</td><td>${q}</td><td>${delta(p, q)}</td></tr>`); }
}
function delta(p, q) { if (p === q) return '<span class="same">same</span>'; const d = q - p, pc = p ? Math.round(d / p * 100) : null; return `<span class="${d < 0 ? 'down' : 'up'}">${d > 0 ? '+' : ''}${d}${pc !== null ? ` (${pc > 0 ? '+' : ''}${pc}%)` : ''}</span>`; }
const shots = fs.readdirSync(B).filter(f => f.endsWith('.jpg') && fs.existsSync(path.join(A, f))).sort();
const src = (d, f) => INLINE ? 'data:image/jpeg;base64,' + fs.readFileSync(path.join(d, f)).toString('base64') : `${rel(d)}/${f}`;
const notes = k => [...(a.checks[k] && a.checks[k].notes || []).map(n => 'before: ' + n), ...(b.checks[k] && b.checks[k].notes || []).map(n => 'after: ' + n)];
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>World check: before and after</title><style>
body{font:15px/1.45 system-ui,sans-serif;margin:0 auto;max-width:1200px;padding:24px;color:#1b1d1f;background:#f6f5f2}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px}p.meta{color:#5b5f63;margin:0 0 16px}
table{border-collapse:collapse;background:#fff;font-variant-numeric:tabular-nums}th,td{padding:4px 12px;border-bottom:1px solid #e4e2dd;text-align:right}
th:first-child,td:nth-child(2){text-align:left}tr.all th,tr.all td{font-weight:600;border-top:2px solid #cfccc4}
.down{color:#1d6b3a}.up{color:#a3361f}.same{color:#8a8d90}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 18px}.pair figure{margin:0}.pair img{width:100%;display:block;border-radius:4px}
figcaption{font-size:13px;color:#5b5f63;padding:4px 0}ul{color:#5b5f63;font-size:13px}
</style></head><body>
<h1>World check: before and after</h1>
<p class="meta">before: ${esc(a.when)} · ${esc(a.scope)} · ${esc(a.version || '')}<br>after: ${esc(b.when)} · ${esc(b.scope)} · ${esc(b.version || '')}</p>
<table><tr><th>check</th><td>kind</td><td>before</td><td>after</td><td>change</td></tr>${rows.join('')}</table>
<p>Gate before: ${esc(a.gate && a.gate.fail || 'pass')}<br>Gate after: ${esc(b.gate && b.gate.fail || 'pass')}</p>
${shots.length ? '<h2>The same views</h2>' + shots.map(f => `<div class="pair"><figure><img src="${src(A, f)}" alt="${esc(f)} before" loading="lazy"><figcaption>before · ${esc(f.replace(/\.jpg$/, '').replace(/_/g, ' '))}</figcaption></figure><figure><img src="${src(B, f)}" alt="${esc(f)} after" loading="lazy"><figcaption>after</figcaption></figure></div>`).join('') : ''}
<h2>Notes</h2>${Object.keys(b.checks).map(k => notes(k).length ? `<h3>${esc(k)}</h3><ul>${notes(k).map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '').join('')}
</body></html>`;
fs.writeFileSync(out, html); console.log('wrote', out);
