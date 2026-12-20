// A static server for the world checker: the repo on 127.0.0.1 only, code sent no-store (so an edited module is never
// served stale from the browser's cache) and assets cacheable, plus one write endpoint the checker uses to drop its
// report and screenshots: POST /__wc/out/<name> writes <out>/<name> (names are [\w.-] only, nothing else is writable).
//   node tools/worldcheck/serve.mjs [port] [--out dir] [--overlay dir]   (port 0: any free port; prints the URL)
// overlay: a folder whose files are served in place of the repo's (the same paths), e.g. the game's files as they were
// before a fix, to check the old world with today's checker.
// run.mjs starts one of these itself; run this one by hand to drive the checker from a browser you already have open.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.gz': 'application/gzip', '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/plain' };

export function serve({ port = 0, out = path.join(ROOT, 'build/worldcheck'), quiet = true, overlay = null } = {}) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname.startsWith('/__wc/out/')) {
      const name = u.pathname.slice('/__wc/out/'.length);
      if (!/^[\w.-]{1,120}$/.test(name) || name.startsWith('.')) { res.writeHead(400).end('bad name'); return; }
      fs.mkdirSync(out, { recursive: true });
      const parts = []; req.on('data', c => parts.push(c)); req.on('end', () => {
        let buf = Buffer.concat(parts);
        const m = /^data:[\w/+.-]+;base64,/.exec(buf.subarray(0, 64).toString()); if (m) buf = Buffer.from(buf.subarray(m[0].length).toString(), 'base64');
        fs.writeFileSync(path.join(out, name), buf); res.writeHead(204).end();
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    let f = path.join(ROOT, p);
    if (!f.startsWith(ROOT + path.sep) || /(^|\/)\.(git|env|claude)/.test(p) || /\.env$/.test(p)) { res.writeHead(404).end(); return; }
    if (overlay) { const o = path.join(overlay, p); if (o.startsWith(overlay + path.sep) && fs.existsSync(o)) f = o; }
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) { res.writeHead(404).end(); return; }
      const ext = path.extname(f).toLowerCase(), code = /^\/(index\.html|src\/|tools\/|sw\.js|poway-data\.js)/.test(p) || ['.html', '.js', '.mjs', '.css'].includes(ext);
      res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size,
        'Cache-Control': code ? 'no-store' : 'max-age=3600' });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(f).pipe(res);
    });
    if (!quiet) console.log(req.method, p);
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, port: srv.address().port, url: `http://127.0.0.1:${srv.address().port}/` })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); if (i < 0) return undefined; const v = path.resolve(a[i + 1]); a.splice(i, 2); return v; };
  const out = arg('--out'), overlay = arg('--overlay');
  serve({ port: +a[0] || 0, out, overlay }).then(s => console.log(`serving ${ROOT}${overlay ? ' (overlaid with ' + overlay + ')' : ''} at ${s.url}`));
}
