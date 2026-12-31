// The performance benchmark: loads the game headless, puts the player at fixed places and measures what a frame asks
// for and what the page's own work costs, in numbers that hold on a machine without a graphics card:
//   draw calls, triangles, instances, programs (by what they draw, shadows and scene apart), bytes sent a frame,
//   buffer, texture and render-target memory, JS milliseconds a frame per system (index.html's PROF marks), the streaming
//   a fast travel and a 100 km/h drive cost (worst step included), JS heap after a collection, load time per step.
// It says nothing about GPU frame rate: that needs the real machine (F3 / F4 in the game, src/ui/perfhud.js).
//
//   node tools/perf/bench.mjs --label before              every view; writes build/perf/before.json and prints a table
//   node tools/perf/bench.mjs --views gates,plaza         some of VIEWS
//   node tools/perf/bench.mjs --profile                   a CPU profile per view too (self time by function)
//   node tools/perf/bench.mjs --profile-load              where loading spends its time, by function (<label>-load-profile.json)
//   node tools/perf/bench.mjs --repl 9229                 load, then answer JavaScript POSTed to 127.0.0.1:9229
//                                                         (alloc:<js> what it allocates, prof:<js> where its time goes)
//   node tools/perf/bench.mjs --shots                     then really draw each view (slow in software) to build/perf/
//                                                         (--tex 512: three shrinks every picture to that, for a machine short of memory)
//   node tools/perf/bench.mjs --list places.txt           a picture of each place in the list into --out: a line is a name and the
//                                                         JavaScript that sets the camera, e.g. gate __close.view(604,411,655,410,{hour:15}) (views.js)
//                                                         (--hold FILE: then wait, and do what is written to FILE, a line each: `js CODE`, `quit`, or another line as in the list)
//   node tools/perf/bench.mjs --compare a.json b.json     two runs side by side
// Options: --gfx <preset> (medium), --overlay <dir> (files served in place of the repo's), --size 1280x720, --gpu, --out <dir>.
// Draws and uploads are counted and skipped (tools/perf/glcount.js) unless --draw (or --shots, which needs the textures), so
// a load takes about as long as its JS and the browser needs ~4 GB, not 7.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../worldcheck/serve.mjs';
import { findChrome, CDP } from '../worldcheck/run.mjs';
// --heap-sites: who made the raw buffers over 32 KB that are still held (the heap report itself leaves them out)
const BUFS = String.raw`{ const S = new Set(), who = () => (new Error().stack || '').split('\n').slice(4, 8).map(l => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]*\//, '').replace(/\?[^:)]*/, '')).join(' < '), put = b => { if (b && b.byteLength > 32768) S.add([new WeakRef(b), b.byteLength, who()]); };
  for (const n of ['ArrayBuffer', 'Float32Array', 'Float64Array', 'Uint8Array', 'Uint8ClampedArray', 'Int8Array', 'Uint16Array', 'Int16Array', 'Uint32Array', 'Int32Array']) { const C = self[n], P = self[n] = new Proxy(C, { construct(t, a, nt) { const o = Reflect.construct(t, a, nt === P ? t : nt); if (n === 'ArrayBuffer') put(o); else if (!(a[0] && a[0].byteLength === o.buffer.byteLength && a[0] === o.buffer)) put(o.buffer); return o; } }); C.prototype.constructor = P;
    const up = n === 'ArrayBuffer' ? C : Object.getPrototypeOf(C), sl = C.prototype.slice; C.prototype.slice = function (...a) { const o = sl.apply(this, a); put(o.buffer || o); return o; }; if (n !== 'ArrayBuffer') { const f = up.from; P.from = C.from = function (...a) { const o = f.apply(C, a); put(o.buffer); return o; }; } }
  for (const P of [Response, Blob]) { const f = P.prototype.arrayBuffer; P.prototype.arrayBuffer = function () { const w = who(); return f.call(this).then(b => { if (b.byteLength > 32768) S.add([new WeakRef(b), b.byteLength, 'downloaded: ' + w]); return b; }); }; }
  window.__bufs = () => { const M = new Map(), seen = new Set(); for (const [r, n, k] of S) { const b = r.deref(); if (!b || seen.has(b)) continue; seen.add(b); const e = M.get(k) || [0, 0]; e[0] += n; e[1]++; M.set(k, e); } return [...M].map(([k, [b, n]]) => [k, b, n]).sort((a, b) => b[1] - a[1]).slice(0, 45); }; }`;

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', path.join(ROOT, 'build/perf'))), log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);

// a shared machine without swap: this browser goes first if memory runs out, and gives up on its own before that
const memFree = () => { try { return +/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1] / 1024; } catch (e) { return 1e9; } }, MEM_MIN = +opt('mem-min', 2000);

async function main() {
  if (flag('compare')) { const i = argv.indexOf('--compare'); console.log(compare(...[argv[i + 1], argv[i + 2]].map(f => JSON.parse(fs.readFileSync(f, 'utf8'))))); return; }
  try { fs.writeFileSync('/proc/self/oom_score_adj', '1000'); } catch (e) { }
  const server = await serve({ out: OUT, overlay: opt('overlay') ? path.resolve(opt('overlay')) : null });
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pwbench-')), [W, H] = opt('size', '1280x720').split('x').map(Number), gpu = flag('gpu');
  const args = ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', `--window-size=${W},${H}`,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist',
    '--enable-precise-memory-info', '--js-flags=--max-old-space-size=6144', ...(gpu ? ['--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'];
  const proc = spawn(findChrome(), args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }), cdp = new CDP(proc); let over = false, tail = '';
  proc.stderr.on('data', d => { tail = (tail + d).slice(-3000); });
  const end = code => { over = true; try { proc.kill('SIGKILL'); } catch (e) { } server.srv.close(); setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { } process.exit(code); }, 300); };
  proc.on('exit', c => { if (!over) { console.error('browser exited', c, tail.slice(-1200)); end(2); } });
  process.on('SIGTERM', () => end(2)); process.on('SIGINT', () => end(2));
  setInterval(() => { const m = memFree(); if (m < MEM_MIN) { console.error(`stopped: ${Math.round(m)} MB of memory left on this machine`); end(3); } }, 1000).unref();
  setTimeout(() => { console.error('timed out'); end(2); }, +opt('timeout', 90) * 60e3).unref();
  try {
    const { targetInfos } = await cdp.send('Target.getTargets'), page = targetInfos.find(t => t.type === 'page');
    const { sessionId: S } = await cdp.send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
    const ev = expr => cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, S).then(r => { if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; });
    const boot = [], errors = [], warned = new Set();
    cdp.on.set('Runtime.consoleAPICalled', p => { const t = p.args.map(a => a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description || a.type).join(' ');
      if (/^\[(boot|later|freeze)\]/.test(t)) boot.push(t); if (p.type === 'error') errors.push(t.slice(0, 300)); if (p.type === 'warning') { const k = t.slice(0, 200); if (!warned.has(k)) { warned.add(k); if (warned.size < 80) log('warning: ' + k); } }
      if (/^\[(bench|boot|later|pads|terrain|roads|bldgen)\]/.test(t) || p.type === 'error') log(t.slice(0, 300)); });
    cdp.on.set('Runtime.exceptionThrown', p => { const t = (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text || '').slice(0, 400); errors.push(t); log('exception:', t); });
    await cdp.send('Runtime.enable', {}, S); await cdp.send('Page.enable', {}, S);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }, S);
    if (flag('heap-sites')) { await cdp.send('HeapProfiler.enable', {}, S); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 262144 }, S); } // --heap-sites: who still holds the page's own memory when everything is in
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `${opt('bake') ? 'window.__BAKE = new Map();' : ''}${flag('heap-sites') ? BUFS : ''}{ let s = 1; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }\n` + fs.readFileSync(path.join(HERE, 'glcount.js'), 'utf8') + (opt('tex') ? `\n{ const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (k) { return k === 3379 ? ${+opt('tex')} : g.call(this, k); }; }` : '') + `\nwindow.__gl.skip = ${!flag('draw')}; window.__gl.dry = ${!flag('draw') && !flag('shots') && !opt('list')};` }, S);
    const profLoad = flag('profile-load'), loadSelf = new Map(), loadInc = new Map(), loadOut = new Map(), loadNat = new Map(); // (time with what each calls; and the time in the height and road code by who asked)
    const more = p => { const N = new Map(p.nodes.map(n => [n.id, n])), up = new Map(); for (const n of p.nodes) for (const c of n.children || []) up.set(c, n.id); const us = new Map(); p.samples.forEach((id, k) => us.set(id, (us.get(id) || 0) + p.timeDeltas[k])); const key = c => (c.functionName || '(anonymous)') + ' ' + c.url.split('/').slice(-2).join('/').split('?')[0] + ':' + (c.lineNumber + 1), low = c => /roadsurface|evengrade|roadwidth/.test(c.url) || /^(heightAt|heightAt0|builtAt|surfaceAt|onRoad|onAsphalt|query|natAt|nat|coreMeshAt|coreTerrainAt|groundAt|benchOver|benchOver0|aerPx|aerInv|terrainRaw|meshAt|o\.\w+|h|ter|\(garbage collector\)|)$/.test(c.functionName);
      for (const [id, t] of us) { const seen = new Set(); let who = null, inLow = false; for (let i = id; i !== undefined; i = up.get(i)) { const c = N.get(i).callFrame, k = key(c); if (!seen.has(k)) { seen.add(k); loadInc.set(k, (loadInc.get(k) || 0) + t); } if (i === id) inLow = /roadsurface|evengrade/.test(c.url); if (inLow && !who && !low(c)) who = k; } if (inLow) loadOut.set(who || '?', (loadOut.get(who || '?') || 0) + t); { const c = N.get(id).callFrame; if (!c.url && /^\w/.test(c.functionName)) { let i = up.get(id); while (i !== undefined && !N.get(i).callFrame.url) i = up.get(i); const k = c.functionName + ' < ' + (i === undefined ? '?' : key(N.get(i).callFrame)); loadNat.set(k, (loadNat.get(k) || 0) + t); } } } }; let win = Date.now(); if (flag('heap-load')) { await cdp.send('HeapProfiler.enable', {}, S); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 262144 }, S); }
    if (profLoad) { await cdp.send('Profiler.enable', {}, S); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 }, S); await cdp.send('Profiler.start', {}, S); }
    const t0 = Date.now(), url = `${server.url}index.html?nk=firebase&packs=0${process.env.XQ || ''}&nocache&gfx=${opt('gfx', 'medium')}`; log('loading', url);
    await cdp.send('Page.navigate', { url }, S);
    for (let since = Date.now(), last = ''; ;) {
      await new Promise(r => setTimeout(r, 1000));
      const s = await ev(`({ ready: performance.getEntriesByName('pao:ready').length > 0, later: performance.getEntriesByName('pao:later').length > 0, msg: (document.getElementById('loadmsg') || {}).textContent || '', p: (window.__gtp && __gtp.prof.label) || '' })`).catch(() => ({}));
      if (s.ready && !s.later) await ev('__gl.slow = 600');
      if (profLoad && Date.now() - win > 20e3) { win = Date.now(); const p = (await cdp.send('Profiler.stop', {}, S)).profile; await cdp.send('Profiler.start', {}, S); addSelf(loadSelf, p); more(p); const w = new Map(); addSelf(w, p); log('[load]', [...w].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, us]) => `${k} ${Math.round(us / 1000)}`).join(' | ')); }
      const m = s.msg + '|' + s.p; if (m !== last) { last = m; since = Date.now(); } else if (Date.now() - since > 15 * 60e3) throw new Error('loading stalled at ' + m + ' ' + errors.slice(0, 2).join(' | '));
      if (s.later) break;
    }
    await ev('__gl.slow = 0');
    if (profLoad) { const lp = (await cdp.send('Profiler.stop', {}, S)).profile; addSelf(loadSelf, lp); more(lp); const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => [k, Math.round(us / 1000)]); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, opt('label', 'run') + '-load-callers.json'), JSON.stringify({ with: top(loadInc, 160), roads: top(loadOut, 50), native: top(loadNat, 50) }, null, 1)); const t = [...loadSelf].filter(([k]) => !/^\((idle|program|root)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 70).map(([k, us]) => [k, Math.round(us / 1000)]);
      fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${opt('label', 'run')}-load-profile.json`), JSON.stringify(t, null, 1)); log('load profile written'); }
    log(`everything in after ${Math.round((Date.now() - t0) / 1000)} s`);
    if (flag('heap-sites')) { await cdp.send('HeapProfiler.collectGarbage', {}, S); const { profile } = await cdp.send('HeapProfiler.getSamplingProfile', {}, S), M = new Map(); let all = 0; const walk = (n, path) => { const c = n.callFrame, me = [(c.functionName || '(anon)') + ' ' + c.url.split('?')[0].split('/').pop() + ':' + (c.lineNumber + 1), ...path].slice(0, 5); let b = 0; for (const x of n.selfSize ? [n.selfSize] : []) b += x; if (b) { all += b; const k = me.join(' < '); M.set(k, (M.get(k) || 0) + b); } for (const x of n.children) walk(x, me); }; walk(profile.head, []);
      { console.log('[bufs] ' + JSON.stringify(await cdp.send('Runtime.getHeapUsage', {}, S).catch(() => ({})))); for (const [k, b, n] of await ev('__bufs()')) console.log('[bufs] ' + (b / 1e6).toFixed(1).padStart(6) + ' MB in ' + n + ' ' + k.slice(0, 240)); }
      console.log('[heap] ' + (all / 1e6).toFixed(0) + ' MB'); for (const [k, b] of [...M].sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log('[heap] ' + (b / 1e6).toFixed(1).padStart(6) + ' ' + k.slice(0, 260)); await cdp.send('HeapProfiler.stopSampling', {}, S); }
    if (opt('bake')) { const T = path.resolve(opt('bake')), keys = await ev('[...__BAKE.keys()]'), L = []; // what the load worked out, packed (tools/bake/bake.mjs)
      for (const [i, key] of keys.entries()) { const n = await ev(`(async () => { const { packValue } = await import('./src/bakecache.js'), b = await new Response(new Blob([packValue(__BAKE.get(${JSON.stringify(key)}))]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); window.__BK = new Uint8Array(b); return b.byteLength; })()`), parts = [];
        for (let o = 0; o < n; o += 3e6) parts.push(Buffer.from(await ev(`(() => { const b = __BK.subarray(${o}, ${o + 3e6}); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); })()`), 'base64')); fs.writeFileSync(path.join(T, i + '.bin'), Buffer.concat(parts)); L.push({ key, file: i + '.bin' }); log('baked', key, n); }
      fs.writeFileSync(path.join(T, 'keys.json'), JSON.stringify(L)); if (errors.length) console.log('errors:', [...new Set(errors)].slice(0, 8).join('\n')); end(0); return; }
    await ev(fs.readFileSync(path.join(HERE, 'page.js'), 'utf8'));
    // what a piece of JavaScript allocates, by function (collected objects included), and where its time goes: top 40 of each
    const allocs = async code => { await cdp.send('HeapProfiler.enable', {}, S); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }, S); await ev(code);
      const by = new Map(); (function walk(n) { const c = n.callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.split('/').slice(-2).join('/').split('?')[0]}:${c.lineNumber + 1}`; if (n.selfSize) by.set(k, (by.get(k) || 0) + n.selfSize); n.children.forEach(walk); })((await cdp.send('HeapProfiler.stopSampling', {}, S)).profile.head);
      return [...by].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, b]) => [k, Math.round(b / 1024)]); };
    const cpu = async code => { await cdp.send('Profiler.enable', {}, S); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }, S); await cdp.send('Profiler.start', {}, S); await ev(code); return selfTimes((await cdp.send('Profiler.stop', {}, S)).profile, 1); };
    if (opt('list')) { // pictures of places, one line each: name, then JavaScript that sets the camera (tools/perf/views.js)
      const L = fs.readFileSync(opt('list'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')), took = {}; fs.mkdirSync(OUT, { recursive: true }); log(await ev(fs.readFileSync(path.join(HERE, 'views.js'), 'utf8')));
      const HELD = fs.readFileSync(path.join(HERE, 'held.js'), 'utf8'), MB = b => Math.round((b || 0) / 1048576), weigh = async n => { try { // what the page holds once the garbage is gone: its own objects, the raw buffers, the browser's part of the page; and whose they are (held.js)
          const was = await ev('performance.memory.usedJSHeapSize'); await cdp.send('HeapProfiler.enable', {}, S); await cdp.send('HeapProfiler.collectGarbage', {}, S); const u = await cdp.send('Runtime.getHeapUsage', {}, S), now = await ev('performance.memory.usedJSHeapSize');
          log('weighs', n, `${MB(now)} MB (${MB(was)} with garbage): objects ${MB(u.usedSize)}, buffers ${MB(u.backingStorageSize)}, page ${MB(u.embedderHeapUsedSize)}`, await ev(`(() => { const i = __gtp.renderer.info; return i.memory.geometries + ' geometries, ' + i.memory.textures + ' textures, ' + (i.programs || []).length + ' programs, ' + __gtp.scene.children.length + ' in the scene'; })()`), await ev(HELD)); } catch (e) { log('weighs', n, 'not known:', e.message.slice(0, 200)); } };
      const one = async l => { const i = l.search(/\s/), n = l.slice(0, i), js = l.slice(i + 1).trim(), t1 = Date.now(); try { const r = await ev(`(async () => { __gl.skip = true; await __bench.enter(); const r = await ${js}; return r + '|' + await __bench.shot(2); })()`), k = r.indexOf('|data:');
          fs.writeFileSync(path.join(OUT, `${opt('label', 'run')}-${n}.jpg`), Buffer.from(r.slice(r.indexOf(',', k) + 1), 'base64')); took[n] = +((Date.now() - t1) / 1000).toFixed(1); log('shot', n, took[n] + ' s', r.slice(0, k)); await weigh(n); } catch (e) { errors.push(`${n}: ${e.message}`); log('view failed:', n, e.message.slice(0, 300)); } };
      for (const l of L) await one(l);
      if (opt('hold')) { const H = path.resolve(opt('hold')); log('holding'); for (let on = true; on;) { await new Promise(r => setTimeout(r, 300)); if (!fs.existsSync(H)) continue; const Q = fs.readFileSync(H, 'utf8').split('\n').map(l => l.trim()).filter(Boolean); fs.unlinkSync(H);
        for (const l of Q) if (l === 'quit') { on = false; break; } else if (l.startsWith('js ')) log(await ev(`(async () => { ${l.slice(3)} })()`).then(v => JSON.stringify(v), e => 'failed: ' + e.message.slice(0, 600))); else { L.push(l); await one(l); } log('done'); } }
      const E = [...new Set(errors)]; fs.writeFileSync(path.join(OUT, opt('label', 'run') + '-list.json'), JSON.stringify({ took, boot, errors: E.slice(0, 40) }, null, 1)); console.log(`${Object.keys(took).length} of ${L.length} pictures; errors: ${E.length ? '\n' + E.slice(0, 12).join('\n') : 'none'}`); end(0); return; }
    if (opt('repl')) { await new Promise(() => http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => (b.startsWith('cdp:') ? (m => cdp.send(m[1], m[2] ? JSON.parse(m[2]) : {}, S))(/^cdp:(\S+)\s*(.*)$/s.exec(b)) : b.startsWith('alloc:') ? allocs(b.slice(6)) : b.startsWith('prof:') ? cpu(b.slice(5)) : ev(b)).then(v => r.end(JSON.stringify(v === undefined ? null : v, null, 1)), e => { r.writeHead(500); r.end(String(e.message)); })); }).listen(+opt('repl'), '127.0.0.1', () => log('repl on', opt('repl')))); }
    const heap = async () => { await cdp.send('HeapProfiler.enable', {}, S); await cdp.send('HeapProfiler.collectGarbage', {}, S); await cdp.send('HeapProfiler.collectGarbage', {}, S); return ev('Math.round(performance.memory.usedJSHeapSize / 1048576)'); };
    const R = { label: opt('label', 'run'), when: new Date().toISOString(), gfx: opt('gfx', 'medium'), size: `${W}x${H}`, load: await ev('__bench.load()'), boot, views: {} };
    const names = opt('views') ? opt('views').split(',') : await ev('Object.keys(__bench.VIEWS)');
    if (flag('profile')) { await cdp.send('Profiler.enable', {}, S); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }, S); }
    for (const n of names) {
     try {
      const v = await ev(`__bench.go(${JSON.stringify(n)})`);
      Object.assign(v, await ev(`__bench.measure(${+opt('frames', 180)})`));
      if (flag('profile')) { await cdp.send('Profiler.start', {}, S); await ev('__bench.step(90)'); v.self = selfTimes((await cdp.send('Profiler.stop', {}, S)).profile, 90); }
      if (flag('profile')) v.alloc = (await allocs('__bench.step(30)')).map(([k, kb]) => [k, +(kb / 30).toFixed(1)]); // KB a frame // frames of its own: profiling slows them
      v.heapMB = await heap(); R.views[n] = v; log(n, JSON.stringify({ draws: v.draws, tris: v.tris, js: v.js, heap: v.heapMB })); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, R.label + '.json'), JSON.stringify(R, null, 1)); // (kept view by view: a run cut short still counts)
      if (flag('shots')) { const d = await ev(`__bench.shot()`); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${R.label}-${n}.jpg`), Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); log('shot', n); }
     } catch (e) { errors.push(`view ${n}: ${e.message}`); log('view failed:', n, e.message); }
    }
    if (!opt('views') || flag('drive')) { R.drive = await ev('__bench.drive()'); R.drive.heapMB = await heap(); }
    R.textures = await ev('__bench.textures(80)');
    R.errors = [...new Set(errors)].slice(0, 20);
    fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, R.label + '.json'), JSON.stringify(R, null, 1)); console.log(table(R)); end(0);
  } catch (e) { console.error('bench failed:', e.message); end(2); }
}
// milliseconds a frame each function spent itself, from a CPU profile
function addSelf(by, p) {
  const node = new Map(p.nodes.map(n => [n.id, n])), dt = p.timeDeltas;
  p.samples.forEach((id, i) => { const n = node.get(id); if (!n) return; const c = n.callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.split('/').slice(-2).join('/').split('?')[0]}:${c.lineNumber + 1}`; by.set(k, (by.get(k) || 0) + (dt[i] || 0)); });
}
function selfTimes(p, frames) {
  const by = new Map(); addSelf(by, p);
  return [...by].filter(([k]) => !/^\((idle|program|root)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, us]) => [k, +(us / 1000 / frames).toFixed(3)]);
}
const k = v => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'k' : String(Math.round(v * 100) / 100);
function rows(R) {
  const o = {}; for (const [n, v] of Object.entries(R.views)) for (const f of ['draws', 'mainDraws', 'shadowDraws', 'tris', 'mainTris', 'shadowTris', 'programsUsed', 'js', 'jsP95', 'jsRender', 'upKB', 'garbageKB', 'settleMs', 'settleWorst', 'bufMB', 'texMB', 'rtMB', 'heapMB', 'objects']) if (v[f] !== undefined) o[n + ' ' + f] = v[f];
  for (const [a, b] of Object.entries(R.load)) if (typeof b === 'number') o['load ' + a] = b; if (R.drive) for (const [a, b] of Object.entries(R.drive)) if (typeof b === 'number') o['drive ' + a] = b; return o;
}
function table(R) {
  const V = Object.entries(R.views), F = ['draws', 'mainDraws', 'shadowDraws', 'tris', 'mainTris', 'shadowTris', 'programsUsed', 'js', 'jsP95', 'jsRender', 'upKB', 'garbageKB', 'settleMs', 'settleWorst', 'bufMB', 'texMB', 'rtMB', 'heapMB', 'objects'], L = [`# ${R.label} (${R.gfx}, ${R.size})`, '', '| | ' + V.map(v => v[0]).join(' | ') + ' |', '|---|' + V.map(() => '---:|').join('')];
  for (const f of F) L.push(`| ${f} | ${V.map(v => v[1][f] === undefined ? '' : k(v[1][f])).join(' | ')} |`);
  L.push('', 'load: ' + JSON.stringify(R.load), R.drive ? 'drive: ' + JSON.stringify(R.drive) : '', R.errors.length ? 'errors: ' + R.errors.join(' | ') : ''); return L.join('\n');
}
function compare(a, b) { const A = rows(a), B = rows(b), L = [`| | ${a.label} | ${b.label} | change |`, '|---|---:|---:|---:|']; for (const n of Object.keys(A)) if (B[n] !== undefined) L.push(`| ${n} | ${k(A[n])} | ${k(B[n])} | ${A[n] ? (B[n] >= A[n] ? '+' : '') + Math.round((B[n] / A[n] - 1) * 100) + '%' : ''} |`); return L.join('\n'); }
main();
