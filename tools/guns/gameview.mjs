// The ranges in the running game: loads the whole of it once (two and a half minutes with a graphics chip, about 11 GB of memory), then goes from view to view in a few seconds each.
//   node tools/guns/gameview.mjs --out DIR [--gfx high] [--size 1280x720] [--tab 9361] [--limit s] step ...      the steps in order:
//     name:out|in,x,y,z,tx,ty,tz[,hour[,fov]]     a picture in the range's own metres, as in rangeview.mjs (y from the slab outdoors, from the floor indoors)
//     wx:clear|rain|fog...                        the weather from here on
//     cost:SECONDS                                what a frame of the last view costs on this machine's chip, with the range and without it
//     js:CODE                                     code run in the page, g = the game, R = the ranges; what it returns is printed
//     file:PATH                                   the same from a file
// Prints what the page complained of. Nothing is written to the repo but the pictures; --hold FILE keeps the game up until FILE is there, answering JavaScript POSTed to the tab's port.
import { spawn } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const OUT = resolve(take('--out', 'build/guns/game')), GFX = take('--gfx', 'high'), SIZE = take('--size', '1280x720'), PORT = +take('--tab', 9361), LIMIT = +take('--limit', 460), HOLD = take('--hold', ''), OV = join(ROOT, 'build/guns/overlay'); mkdirSync(OUT, { recursive: true }); mkdirSync(OV, { recursive: true });
{ const s = readFileSync(join(ROOT, 'index.html'), 'utf8'), a = 'updateCamera(rdt); updateBubbles(rdt);'; if (!s.includes(a)) throw new Error('index.html has another camera line now'); writeFileSync(join(OV, 'index.html'), s.replace(a, 'updateCamera(rdt); if (window.__shot) window.__shot(camera); updateBubbles(rdt);')); }
const t0 = Date.now(), say = (...a) => console.log(Math.round((Date.now() - t0) / 1000) + 's', ...a);
const b = spawn('node', [join(ROOT, 'tools/perf/bench.mjs'), '--repl', PORT, '--shots', '--gpu', '--overlay', OV, '--gfx', GFX, '--size', SIZE, '--timeout', '60', '--out', OUT], { stdio: ['ignore', 'inherit', 'pipe'] });
const stop = c => { b.kill('SIGTERM'); setTimeout(() => process.exit(c), 1200); }; process.on('SIGTERM', () => stop(2)); process.on('SIGINT', () => stop(2)); setTimeout(() => { say('out of time'); stop(2); }, LIMIT * 1000); let tail = '';
const up = new Promise((ok, no) => { b.stderr.on('data', d => { tail += d; const L = tail.split('\n'); tail = L.pop(); for (const l of L) { if (/exception|error|failed|warning|\[ranges\]/i.test(l) && !/404|favicon/.test(l)) say(l.slice(0, 900)); if (/repl on/.test(l)) ok(); } }); b.on('exit', c => no(new Error('the game stopped: ' + c + ' ' + tail.slice(-400)))); });
const page = async js => { const r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: js }), t = await r.text(); if (!r.ok) throw new Error(t.slice(0, 700)); return JSON.parse(t); };
const HELP = `(() => { const g = __gtp, sl = ms => new Promise(r => setTimeout(r, ms)); window.__rv = { wx: 'clear',
  async view(where, ex, ey, ez, ax, ay, az, hour = 15, fov = 50) { const R = g.RANGES, r = R.list.find(q => q.kind === where), t = performance.now(), W = (x, y, z) => { if (where === 'in') return r.P(x, y, z); const [a, b] = r.w(x, z); return new g.THREE.Vector3(a, r.y + y, b); }, e = W(ex, ey, ez), c = W(ax, ay, az), rot = Math.atan2(c.x - e.x, c.z - e.z);
    __gl.skip = true; await __bench.enter(); g.setWeather(this.wx, true); window.__shot = k => { k.position.copy(e); k.lookAt(c); k.fov = fov; k.near = 0.05; k.updateProjectionMatrix(); k.updateMatrixWorld(); if (g.player.rig) g.player.rig.g.visible = false; };
    const put = () => { g.placeAt({ x: e.x, z: e.z, rot }); g.hour = hour; }; put(); let same = 0, last = '', k = 0; while (same < 12 && k < 300 && performance.now() - t < 40000) { __bench.step(4); k++; await sl(4); const s = [__gl.n.buf >> 5, g.OUTER.stats.built, !!r.scans, !!r.inside].join(); if (s === last) same++; else same = 0; last = s; }
    put(); __bench.step(12); const d = await __bench.shot(8); __gl.reset(); __bench.step(1); const F = __gl.f; return { d, ms: Math.round(performance.now() - t), draws: F.draws, tris: F.tris, scans: !!r.scans, inside: !!r.inside }; },
  // a frame drawn to the end (reading one pixel back waits for the chip), the middle one of many, with the range there and hidden
  cost(sec) { const c = g.renderer.getContext(), q = new Uint8Array(4), one = () => { const t = performance.now(); g.step(1, 1 / 60); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, q); return performance.now() - t; }, run = () => { const a = []; for (let i = 0; i < 6; i++) one(); const t = performance.now(); while (performance.now() - t < sec * 500 || a.length < 9) a.push(one()); a.sort((x, y) => x - y); return +a[a.length >> 1].toFixed(1); };
    __gl.skip = false; try { const on = run(), L = g.RANGES.list.map(r => r.g), w = L.map(o => o.parent); L.forEach(o => o.removeFromParent()); const off = run(); L.forEach((o, i) => w[i] && w[i].add(o)); return { withRange: on, without: off, size: [c.drawingBufferWidth, c.drawingBufferHeight] }; } finally { __gl.skip = true; } } }; return true; })()`;
try {
  await up; say('the game is in'); await page(HELP);
  for (const a of args) { const i = a.indexOf(':'), n = a.slice(0, i), v = a.slice(i + 1); try {
    if (n === 'wx') await page(`__rv.wx = ${JSON.stringify(v)}; true`); else if (n === 'cost') say('a frame, ms:', JSON.stringify(await page(`__rv.cost(${+v})`)));
    else if (n === 'js' || n === 'file') say(n === 'js' ? v.slice(0, 60) : v, JSON.stringify(await page(`(async () => { const g = __gtp, R = g.RANGES; ${n === 'js' ? v : readFileSync(v, 'utf8')} })()`)));
    else { const [w, ...k] = v.split(','), r = await page(`__rv.view(${JSON.stringify(w)}, ${k.map(Number).join(', ')})`); writeFileSync(join(OUT, n + '.jpg'), Buffer.from(r.d.slice(r.d.indexOf(',') + 1), 'base64')); delete r.d; say(n + '.jpg', JSON.stringify(r)); } } catch (e) { say(n, 'failed:', e.message.slice(0, 700)); } }
  if (HOLD) { say('holding on ' + PORT); while (!existsSync(HOLD)) await new Promise(r => setTimeout(r, 1000)); } stop(0);
} catch (e) { say(e.message); stop(1); }
