// The world checker, headless: serves this repo on 127.0.0.1, opens the game in a headless Chromium over the DevTools
// pipe (no npm packages: Node 18+ and a Chromium are all it needs), waits for the loading screen to finish, runs
// tools/worldcheck/check.js in the page and writes what it found:
//   build/worldcheck/report-<stamp>.json   every finding, with coordinates
//   build/worldcheck/report-<stamp>.md     counts by category and the worst places
//   build/worldcheck/latest.json / .md     the same, for whatever reads the last run
//
//   node tools/worldcheck/run.mjs                      a sampled pass (a slice of the town, rotating run to run)
//   node tools/worldcheck/run.mjs --full               every chunk (an hour or more without a GPU)
//   node tools/worldcheck/run.mjs --at 1200,-300       one spot in detail, plus screenshots of what it finds there
//   node tools/worldcheck/run.mjs --only roads,plants  just some checks (see check.js CHECKS)
//   node tools/worldcheck/run.mjs --only stand         do you stand on, and bump into, what you see: twelve places in every town, about forty minutes (--at X,Z: one)
//   node tools/worldcheck/run.mjs --add "1042,-4399;-4593,1884"   the sample plus the chunks round these spots
//   node tools/worldcheck/run.mjs --repl 9229          load the world and keep it: POST JavaScript to
//                                                      http://127.0.0.1:9229/ and get the result back (for probing);
//                                                      POST profile:20 for where the next 20 seconds went, by function
// Options: --chrome <path> (or WORLDCHECK_CHROME), --gpu (use the GPU; default is SwiftShader, the same everywhere),
//   --out <dir>, --url <base> (check a running server instead of starting one), --overlay <dir> (files served in
//   place of the repo's, same paths: the game as it was, checked by today's checker), --gfx <preset> (default medium),
//   --tex 512 (three shrinks every picture to that: two GB less; the hills' gullies are left out),
//   --timeout <minutes> (default 90), --sample <n>, --seed <n>, --shots (screenshots of the worst spots),
//   --shots-at "x,z[,yaw,pitch,dist,name];..." (screenshots of these views too, named), --quiet.
// Exit code: 0 clean, 1 findings over the thresholds in check.js (GATE), 2 the checker itself failed.
// Two runs side by side (say the game before a fix, via --overlay, and after): node tools/worldcheck/compare.mjs.
// Never points at the Chrome you browse with on a Mac: it looks for Playwright's Chromium, then chromium on the PATH.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', path.join(ROOT, 'build/worldcheck'))), QUIET = flag('quiet');
const log = (...a) => { if (!QUIET) console.log(new Date().toISOString().slice(11, 19), ...a); };

export function findChrome() {
  const env = opt('chrome', process.env.WORLDCHECK_CHROME); if (env) return env;
  const home = os.homedir(), roots = [path.join(home, 'Library/Caches/ms-playwright'), path.join(home, '.cache/ms-playwright'), process.env.PLAYWRIGHT_BROWSERS_PATH].filter(Boolean);
  const pick = [];
  for (const r of roots) { let ds = []; try { ds = fs.readdirSync(r); } catch (e) { continue; }
    for (const d of ds.sort().reverse()) for (const rel of ['chrome-headless-shell-mac-arm64/chrome-headless-shell', 'chrome-headless-shell-mac-x64/chrome-headless-shell', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-headless-shell-linux-arm64/chrome-headless-shell', 'chrome-linux/headless_shell', 'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux-arm64/chrome'])
      pick.push(path.join(r, d, rel)); }
  for (const p of pick) if (fs.existsSync(p)) return p;
  for (const n of ['chromium', 'chromium-browser', 'chrome-headless-shell']) for (const d of (process.env.PATH || '').split(':')) { const p = path.join(d, n); if (fs.existsSync(p)) return p; }
  throw new Error('no Chromium found: install one (npx playwright install chromium-headless-shell) or pass --chrome <path>');
}

// ---- the DevTools protocol over a pipe: fd 3 to the browser, fd 4 back, each message JSON ending in a NUL
export class CDP {
  constructor(proc) {
    this.id = 0; this.wait = new Map(); this.on = new Map(); this.buf = '';
    this.w = proc.stdio[3]; proc.stdio[4].on('data', d => { this.buf += d.toString('utf8'); let k; while ((k = this.buf.indexOf('\0')) >= 0) { const m = JSON.parse(this.buf.slice(0, k)); this.buf = this.buf.slice(k + 1); this.msg(m); } });
  }
  msg(m) {
    if (m.id !== undefined) { const w = this.wait.get(m.id); if (!w) return; this.wait.delete(m.id); m.error ? w.rej(new Error(m.error.message + (m.error.data ? ': ' + m.error.data : ''))) : w.res(m.result); return; }
    const h = this.on.get(m.method); if (h) h(m.params, m.sessionId);
  }
  send(method, params = {}, sessionId) { const id = ++this.id; this.w.write(JSON.stringify({ id, method, params, sessionId }) + '\0'); return new Promise((res, rej) => this.wait.set(id, { res, rej })); }
}

async function main() {
  const chrome = findChrome(), gpu = flag('gpu');
  let server = null, base = opt('url');
  if (!base) { server = await serve({ out: OUT, overlay: opt('overlay') ? path.resolve(opt('overlay')) : null }); base = server.url; }
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'worldcheck-'));
  const args = ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--mute-audio',
    '--window-size=1280,720', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6144',
    ...(gpu ? ['--enable-gpu', '--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'gl')] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'];
  log('browser', path.basename(chrome), gpu ? '(gpu)' : '(swiftshader)');
  const proc = spawn(chrome, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let errTail = ''; proc.stderr.on('data', d => { errTail = (errTail + d).slice(-4000); });
  const cdp = new CDP(proc), done = code => { try { proc.kill('SIGKILL'); } catch (e) { } if (server) server.srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { } process.exitCode = code; };
  proc.on('exit', c => { if (!finished) { console.error('browser exited', c, errTail.slice(-1500)); done(2); process.exit(2); } });
  let finished = false, pageErr = '';
  const tmo = setTimeout(() => { console.error('timed out'); finished = true; done(2); process.exit(2); }, (+opt('timeout', 90)) * 60e3);
  try {
    const { targetInfos } = await cdp.send('Target.getTargets'); const page = targetInfos.find(t => t.type === 'page');
    const { sessionId: S } = await cdp.send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
    const ev = (expr, timeout) => cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout }, S).then(r => { if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; });
    cdp.on.set('Runtime.consoleAPICalled', (p) => { const t = p.args.map(a => a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description || a.type).join(' ');
      if (/^\[worldcheck\]/.test(t) || p.type === 'error' && !QUIET) log(p.type === 'error' ? 'page error:' : '', t.slice(0, 400)); });
    cdp.on.set('Runtime.exceptionThrown', p => { const t = (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text || '').slice(0, 400); pageErr = pageErr || t; log('page exception:', t); });
    await cdp.send('Runtime.enable', {}, S); await cdp.send('Page.enable', {}, S);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, S);
    const url = `${base}index.html?nk=firebase&audit&packs=0&gfx=${opt('gfx', 'medium')}&worldcheck`;
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: (opt('tex') ? `{ const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (k) { return k === 3379 ? ${+opt('tex')} : g.call(this, k); }; }\n` : '') + `addEventListener('webglcontextlost', e => { window.__glLost = (window.__glLost || 0) + 1; const m = document.getElementById('loadmsg'); console.error('the graphics context was lost at "' + (m ? m.textContent : '') + '": ' + (e.statusMessage || 'no reason given')); }, true)` }, S);
    log('loading', url); const t0 = Date.now();
    await cdp.send('Page.navigate', { url }, S);
    // the loading screen says Ready (src/ui/shell.js bootDone) once the world is built
    for (let last = '', since = Date.now();;) {
      await new Promise(r => setTimeout(r, 2000));
      const s = await ev(`(() => { const g = document.getElementById('bootgo'), m = document.getElementById('loadmsg'); return { ready: !!(window.__gtp && g && !g.hidden), msg: m ? m.textContent : '' }; })()`).catch(() => ({ ready: false, msg: '…' }));
      if (s.msg !== last) { log('  ', s.msg); last = s.msg; since = Date.now(); }
      else if (Date.now() - since > 5 * 60e3) throw new Error('loading stalled for five minutes at: ' + s.msg + (pageErr ? ' (page error: ' + pageErr + ')' : ''));
      if (s.ready) break;
      if (/Stopped/.test(await ev(`(document.querySelector('#boot .boot-label') || {}).textContent || ''`).catch(() => ''))) throw new Error('the game stopped loading: ' + s.msg);
    }
    log(`world ready in ${Math.round((Date.now() - t0) / 1000)} s`);
    if (await ev(`__gtp.renderer.getContext().isContextLost()`)) throw new Error('the graphics context was lost while loading: nothing drawn could be measured. The browser said: ' + errTail.split('\n').filter(l => /gpu|gl|vulkan|context|memory/i.test(l)).slice(-12).join('\n'));
    if (opt('repl')) return await repl(+opt('repl'), ev, (m, p) => cdp.send(m, p || {}, S));
    const opts = { full: flag('full'), sample: +opt('sample', 0) || undefined, seed: opt('seed') !== undefined ? +opt('seed') : undefined, only: opt('only') ? opt('only').split(',') : undefined,
      at: opt('at') ? opt('at').split(',').map(Number) : undefined, add: opt('add') ? opt('add').split(';').map(p => p.split(',').map(Number)) : undefined, shots: flag('shots') || !!opt('at') };
    const rep = await ev(`import('/tools/worldcheck/check.js').then(m => m.run(${JSON.stringify(opts)}))`);
    rep.load = Math.round((Date.now() - t0) / 1000); rep.browser = (gpu ? 'gpu' : 'swiftshader');
    if (opt('shots-at')) { // fixed views, the same file names run to run (for before / after pairs)
      opts.shots = true; rep.shots = (rep.shots || []).concat(opt('shots-at').split(';').map(v => { const [x, z, yaw, pitch, dist, name] = v.split(',');
        return { x: +x, z: +z, yaw: yaw === '' || yaw === undefined ? undefined : +yaw, pitch: pitch ? +pitch : undefined, dist: dist ? +dist : undefined, file: (name || `at_${x}_${z}`).replace(/[^\w.-]/g, '_') + '.jpg' }; })); }
    if (opts.shots && rep.shots) for (const s of rep.shots) { // the page draws the spot and hands back the frame
      const url = await ev(`window.__wcShot(${JSON.stringify(s)})`).catch(e => { log('shot failed', s.file, e.message); return null; });
      if (url) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, s.file), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); log('shot', s.file); } }
    write(rep); finished = true; clearTimeout(tmo); done(rep.gate && rep.gate.fail ? 1 : 0);
  } catch (e) { console.error('worldcheck failed:', e.message); finished = true; clearTimeout(tmo); done(2); }
}

// keep the loaded world and evaluate whatever is POSTed (127.0.0.1 only), for probing while writing checks
async function profile(send, s) { // the functions that took the most time themselves, in ms
  await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 1000 }); await send('Profiler.start'); await new Promise(r => setTimeout(r, s * 1000)); const { profile: p } = await send('Profiler.stop');
  const at = new Map(p.nodes.map(n => [n.id, n])), t = {}; p.samples.forEach((id, i) => { const c = at.get(id).callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; t[k] = (t[k] || 0) + p.timeDeltas[i] / 1000; });
  return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => Math.round(v) + ' ' + k);
}
function repl(port, ev, send) {
  return new Promise(() => {
    http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', async () => {
      try { const v = b.startsWith('profile:') ? await profile(send, +b.slice(8)) : await ev(b); res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(v === undefined ? null : v, null, 1)); }
      catch (e) { res.writeHead(500).end(String(e.message)); } }); }).listen(port, '127.0.0.1', () => log(`repl on http://127.0.0.1:${port}/ (POST JavaScript; Ctrl-C to stop)`));
  });
}

function write(rep) {
  fs.mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16), md = markdown(rep);
  for (const n of [`report-${stamp}`, 'latest']) { fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(rep, null, 1)); fs.writeFileSync(path.join(OUT, n + '.md'), md); }
  if (!QUIET) console.log(md); else console.log(path.join(OUT, `report-${stamp}.md`));
}
export function markdown(rep) {
  const L = [`# World check ${rep.version || ''} — ${rep.when || ''}`, '', `${rep.scope || ''}; ${rep.secs} s checking (${rep.load} s loading, ${rep.browser}).`, ''];
  L.push('| Check | Found | Worst |', '|---|---:|---|');
  for (const [k, c] of Object.entries(rep.checks || {})) L.push(`| ${k} | ${c.count} | ${(c.worst || []).slice(0, 2).map(w => `${w.what} at (${w.x}, ${w.z})${w.d !== undefined ? ' ' + w.d : ''}`).join('; ')} |`);
  for (const [k, c] of Object.entries(rep.checks || {})) {
    L.push('', `## ${k}`, '', c.about || '');
    if (c.by && Object.keys(c.by).length) L.push('', Object.entries(c.by).map(([a, b]) => `${a} ${b}`).join(' · '));
    if (c.worst && c.worst.length) { L.push(''); for (const w of c.worst.slice(0, 12)) L.push(`- ${w.what} at (${w.x}, ${w.z})${w.d !== undefined ? ': ' + w.d : ''}${w.note ? ' — ' + w.note : ''}`); }
    if (c.notes) for (const n of c.notes) L.push('', '> ' + n);
  }
  if (rep.gate) L.push('', `Gate: ${rep.gate.fail ? 'FAIL (' + rep.gate.fail + ')' : 'pass'}`);
  return L.join('\n') + '\n';
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) main();
