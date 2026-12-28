// What the joining tests share (joining.mjs, arrival.mjs): a scratch game server, a line to it that can be slow, silent
// or cut, the site served from this folder, and a headless browser where every player has storage of their own.
import { createServer } from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve, extname, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CDP, findChrome } from '../worldcheck/run.mjs';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// ---- the scratch server
export async function gameServer() {
  const port = await freePort(), p = spawn(process.execPath, [join(ROOT, 'server/nakama/devserver.mjs'), String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  const S = { port, log: [], stop: () => p.kill('SIGKILL') }; const eat = d => { for (const l of String(d).split('\n')) if (l.trim()) S.log.push(l); }; p.stdout.on('data', eat); p.stderr.on('data', eat);
  for (let i = 0; i < 100 && !S.log.some(l => /dev Nakama on/.test(l)); i++) await sleep(50);
  S.count = re => S.log.filter(l => re.test(l)).length; return S;
}
// ---- people in a room without a browser: n of them, each with an account, standing about. -> { leave() }
export async function crowd(port, sid, n, first = 0) {
  const { Client } = await import(join(ROOT, 'vendor/nakama-js.mjs')), all = await Promise.all(Array.from({ length: n }, async (_, i) => {
    const name = `Crowd_${first + i}`, c = new Client('dev', '127.0.0.1', String(port), false, 9000), s = await c.authenticateDevice(`crowd-device-${sid}-${first + i}`, true, name);
    await c.linkEmail(s, { email: `${name.toLowerCase()}@players.pw-auto-online.invalid`, password: 'correct horse' });
    const k = c.createSocket(false, false); await k.connect(s, true); const r = await k.rpc('room_join', JSON.stringify({ sid })); await k.joinMatch(JSON.parse(r.payload).match, undefined, { s: '', p: JSON.stringify({ x: 100 + i * 2, y: 0, z: 100, r: 0 }) }); return k;
  }));
  return { leave() { for (const k of all) k.disconnect(false); } };
}
// ---- the line to it: every byte `lat` ms late each way, a new connection three round trips late on top (TCP, TLS);
// mode: ok, silent (nothing gets through, nothing says so), refuse. cut(): every open connection dies now.
export async function line(to, lat) {
  const L = { lat, mode: 'ok', open: new Set() };
  const later = (from, dst, first) => { let at = Date.now() + first; from.on('data', d => { if (L.mode === 'silent') return; at = Math.max(at, Date.now() + L.lat); setTimeout(() => { if (!dst.destroyed && L.mode !== 'silent') dst.write(d); }, at - Date.now()); }); };
  const srv = net.createServer(c => {
    if (L.mode === 'refuse') { c.destroy(); return; }
    const s = net.connect(to, '127.0.0.1'), pair = { c, s }; L.open.add(pair); c.setNoDelay(true); s.setNoDelay(true);
    later(c, s, L.lat * 7); later(s, c, 0);
    const end = () => { L.open.delete(pair); setTimeout(() => { c.destroy(); s.destroy(); }, L.lat); }; for (const x of [c, s]) { x.on('close', end); x.on('error', end); }
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  L.port = srv.address().port; L.cut = () => { for (const p of L.open) { p.c.destroy(); p.s.destroy(); } }; L.stop = () => { L.cut(); srv.close(); }; return L;
}
// ---- the site: this folder, with nakama.local.json naming the scratch line. page(): what "/" serves (default: index.html);
// over: a folder whose files are served in place of these (the game's code as it was)
export async function site(port, page, over) {
  const srv = createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), html = u === '/' && page ? page() : null; r.setHeader('cache-control', 'no-store');
    if (u === '/nakama.local.json') { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ host: '127.0.0.1', port, ssl: false, key: 'dev' })); return; }
    if (html) { r.setHeader('content-type', 'text/html'); r.end(html); return; }
    const n = u === '/' ? 'index.html' : u, f = over && !n.includes('..') && existsSync(join(over, n)) && /\.\w+$/.test(n) ? join(over, n) : join(ROOT, n); if (!f.startsWith(ROOT) || !existsSync(f) || /nakama[^/]*\.json$|\.env/.test(f)) { r.statusCode = 404; r.end(); return; }
    r.setHeader('content-type', TYPES[extname(f)] || 'application/octet-stream'); try { r.end(readFileSync(f)); } catch (e) { r.statusCode = 404; r.end(); }
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r)); return { url: `http://127.0.0.1:${srv.address().port}`, stop: () => srv.close() };
}
// ---- the browser; player(): one more person, with storage of their own
export async function browser({ w = 1280, h = 760, gpu = false, heap = 0 } = {}) {
  const prof = mkdtempSync(join(tmpdir(), 'pwjoin-'));
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', `--window-size=${w},${h}`, '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required',
    ...(heap ? [`--js-flags=--max-old-space-size=${heap}`] : []), ...(gpu ? ['--enable-gpu', '--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  for (const x of [3, 4]) proc.stdio[x].on('error', () => { }); // (the browser going at the end)
  const cdp = new CDP(proc), people = new Map(), B = { cdp, people };
  cdp.on.set('Runtime.consoleAPICalled', (p, s) => { const P = people.get(s); if (P) P.console.push(p.type + ' ' + p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 600)); });
  cdp.on.set('Runtime.exceptionThrown', (p, s) => { const P = people.get(s), d = p.exceptionDetails; if (P) P.errors.push((d.exception && d.exception.description || d.text || '').slice(0, 600)); });
  cdp.on.set('Page.javascriptDialogOpening', (p, s) => cdp.send('Page.handleJavaScriptDialog', { accept: true }, s).catch(() => { }));
  B.quit = () => { try { proc.kill('SIGKILL'); } catch (e) { } setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch (e) { } }, 200); };
  B.player = async (name, url, { block = ['*firebaseio.com*', '*firebaseapp.com*', '*.googleapis.com*'], before = '' } = {}) => {
    const { browserContextId } = await cdp.send('Target.createBrowserContext'), { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId, width: w, height: h });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true }), send = (m, p) => cdp.send(m, p, sessionId);
    const P = { name, send, console: [], errors: [] }; people.set(sessionId, P);
    P.ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text); return r.result.value; };
    P.until = async (e, ms = 10000, what = e) => { const t0 = Date.now(); for (;;) { if (await P.ev(`!!(${e})`).catch(() => false)) return Date.now() - t0; if (Date.now() - t0 > ms) throw new Error(`${name}: waited ${ms} ms for ${what}`); await sleep(15); } };
    P.click = async sel => { const q = await P.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, at = document.elementFromPoint(x, y); return { x, y, hit: !!at && (at === e || e.contains(at)), off: !!e.disabled, w: r.width }; })()`);
      if (!q || !q.w) throw new Error(`${name}: no ${sel} to click`); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: q.x, y: q.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }); return q; };
    P.type = async (sel, t) => { await P.ev(`document.querySelector(${JSON.stringify(sel)}).focus(), document.querySelector(${JSON.stringify(sel)}).select()`); await send('Input.insertText', { text: t }); };
    P.key = async (code, key = code) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: { Enter: 13, Escape: 27 }[code] || 0 }); };
    P.shot = async file => { const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, Buffer.from(data, 'base64')); return file; };
    P.go = async (u = url) => { await send('Page.navigate', { url: u }); }; P.close = () => cdp.send('Target.disposeBrowserContext', { browserContextId });
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setBlockedURLs', { urls: block }); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH + before }); if (url) await P.go(); return P;
  };
  return B;
}
// what the page is asked to write down, from outside its code: when a socket is opened, is open, and each kind of message
// first comes over it (ops: server/nakama/index.js), so the game before and after a change is timed the same way
const WATCH = `(() => { const T = window.__t = { at: {}, mark(k, again) { if (again || !(k in T.at)) T.at[k] = performance.now(); }, reset() { T.at = {}; } }; const W = WebSocket;
  window.WebSocket = class extends W { constructor(...a) { super(...a); T.mark('socket'); this.addEventListener('open', () => T.mark('open')); this.addEventListener('message', e => { try { const m = JSON.parse(e.data); if (m.match) T.mark('room'); if (m.match_data) T.mark('op' + m.match_data.op_code); } catch (x) { } }); }
    send(d) { try { const m = JSON.parse(d); if (m.match_join) { T.mark('asked'); T.joins = (T.joins || 0) + 1; } } catch (x) { } return super.send(d); } };
  addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button'); if (b && (b.classList.contains('srv') || b.id === 'play' || b.id === 'acctgo')) { T.at = { click: performance.now() }; T.joins = 0; } }, true); })();`;

// ---- the pages: the game's own markup with the made-up world in place of its script
export function shellPage() {
  let html = readFileSync(join(ROOT, 'index.html'), 'utf8'); const at = html.lastIndexOf('<script type="module">'), end = html.lastIndexOf('</script>');
  return html.slice(0, at) + '<script type="module" src="/tools/net/joining.page.js"></script>' + html.slice(end + 9);
}
