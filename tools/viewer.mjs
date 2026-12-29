// A page of the repo's own drawn in a headless browser, for the small viewers (world/streetview.mjs, nature/natureview.mjs):
//   const V = await openPage(html, { w, h, limit });   the page sets window.ready = {...} when it can be drawn
//   await V.ev('js')   await V.shot('file.jpg')   await V.reload() (after changing files)   V.log(...)   V.quit(code)
// three.js comes from the CDN as in the game (V.importmap); everything else is served from the repo. It ends itself after `limit` seconds.
import { createServer } from 'http';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'fs';
import { spawn } from 'child_process';
import { join, dirname, resolve, extname } from 'path';
import { fileURLToPath } from 'url';
import { tmpdir } from 'os';
import { CDP, findChrome } from './worldcheck/run.mjs';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const importmap = () => readFileSync(ROOT + '/index.html', 'utf8').match(/<script type="importmap">[\s\S]*?<\/script>/)[0];
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html' };
export async function openPage(html, { w = 1280, h = 760, limit = 100, gpu = false, mobile = false } = {}) {
  const prof = mkdtempSync(join(tmpdir(), 'pwview-')), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.setHeader('content-type', 'text/html'); r.end(html); return; } const f = join(ROOT, u);
    if (!f.startsWith(ROOT) || !existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', TYPES[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f)); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', `--window-size=${w},${h}`, '--ignore-gpu-blocklist', ...(gpu ? ['--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const quit = c => { try { proc.kill('SIGKILL'); } catch (e) { } srv.close(); setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch (e) { } process.exit(c); }, 300); };
  process.on('SIGTERM', () => quit(1)); process.on('SIGINT', () => quit(1)); setTimeout(() => { log('gave up'); quit(2); }, limit * 1000);
  const cdp = new CDP(proc), { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true }), send = (m, p) => cdp.send(m, p, sessionId);
  cdp.on.set('Runtime.consoleAPICalled', p => { const s = p.args.map(a => a.value ?? a.description ?? '').join(' '); if (p.type === 'error' || p.type === 'warning' || /THREE|ERROR/.test(s)) log('[page]', s.slice(0, 1800)); });
  cdp.on.set('Runtime.exceptionThrown', p => log('[error]', (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text || '').slice(0, 900), p.exceptionDetails.lineNumber));
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile }); await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/` });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text); return r.result.value; };
  const ready = async (most = Infinity) => { const t0 = Date.now(); for (;;) { if (Date.now() - t0 > most) { log('the page did not get ready'); return; } await new Promise(r => setTimeout(r, 400)); if (await ev('!!window.ready').catch(() => false)) break; } log(await ev('JSON.stringify(ready)')); }; await ready();
  return { ev, log, quit, click: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); }, reload: async () => { await ev('window.ready = null'); await send('Page.reload', { ignoreCache: true }); await new Promise(r => setTimeout(r, 300)); await ready(45000); }, shot: async file => { const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(file, Buffer.from(data, 'base64')); } };
}
