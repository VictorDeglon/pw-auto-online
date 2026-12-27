// Pictures of the running game at places of your choosing, with changes asked of the shared files served in place of them (nothing is written to the repo): the game loads once (two and a half minutes with a
// graphics chip), then goes from view to view. The same view format as blocksoft.mjs, so the two can be laid side by side.
//   turn.sh node tools/towns/gameview.mjs [--asked FILE ...] --out DIR [--gfx high] [--size 1280x720] [--tab 9317] [--weather clear] [--js 'code run first in the page, g = the game']
//     name:px,pz,up,tx,tz,ty[,hour[,fov]] ...        eye, what it looks at (heights over the ground there), time of day, field of view
// Prints the errors the page reported, and how long each view took to settle.
import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
import { ROOT } from './esm.mjs'; import { patched } from './pagecode.mjs';
const args = process.argv.slice(2), take = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; }, OUT = resolve(take('--out', 'build/gameview')), GFX = take('--gfx', 'high'), SIZE = take('--size', '1280x720'), PORT = +take('--tab', 9317), WX = take('--weather', 'clear'), JS = take('--js', '');
const P = [{ file: 'index.html', from: 'updateCamera(rdt); updateBubbles(rdt);', to: 'updateCamera(rdt); if (window.__shot) window.__shot(camera); updateBubbles(rdt);' }]; for (let f; (f = take('--asked', null));) P.push(...(await import(pathToFileURL(resolve(f)))).PATCHES);
const OV = join(ROOT, 'build/gameview-overlay'), LIST = join(OV, '.files.json'); if (existsSync(LIST)) for (const f of JSON.parse(readFileSync(LIST, 'utf8'))) if (existsSync(join(OV, f))) unlinkSync(join(OV, f)); mkdirSync(OV, { recursive: true }); writeFileSync(LIST, JSON.stringify([...new Set(P.map(p => p.file))])); // (what the last run left there)
for (const f of new Set(P.map(p => p.file))) { const s = patched(f, P); mkdirSync(dirname(join(OV, f)), { recursive: true }); writeFileSync(join(OV, f), s); } mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), say = (...a) => console.log(Math.round((Date.now() - t0) / 1000) + 's', ...a), b = spawn('node', [join(ROOT, 'tools/perf/bench.mjs'), '--repl', PORT, '--shots', '--gpu', '--overlay', OV, '--gfx', GFX, '--size', SIZE, '--timeout', '30', '--out', OUT], { stdio: ['ignore', 'inherit', 'pipe'] });
const stop = c => { b.kill('SIGTERM'); setTimeout(() => process.exit(c), 1200); }; process.on('SIGTERM', () => stop(2)); process.on('SIGINT', () => stop(2)); let tail = '';
const up = new Promise((ok, no) => { b.stderr.on('data', d => { tail += d; const L = tail.split('\n'); tail = L.pop(); for (const l of L) { if (/exception|error|failed|warning/i.test(l) && !/404|favicon/.test(l)) say(l.slice(0, 420)); if (/repl on/.test(l)) ok(); } }); b.on('exit', c => no(new Error('the game stopped: ' + c + ' ' + tail.slice(-400)))); });
const page = async js => { const r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: js }), t = await r.text(); if (!r.ok) throw new Error(t.slice(0, 500)); return JSON.parse(t); };
try {
  await up; say('the game is in'); if (JS) say(JSON.stringify(await page(`(async () => { const g = __gtp; ${JS} })()`)));
  for (const a of args) { const i = a.indexOf(':'), n = a.slice(0, i), [px, pz, u, tx, tz, ty, hour = 15, fov = 50] = a.slice(i + 1).split(',').map(Number);
    try { const r = await page(`(async () => { const g = __gtp, V = { px: ${px}, pz: ${pz}, tx: ${tx}, tz: ${tz} }, sl = ms => new Promise(r => setTimeout(r, ms)), t = performance.now(), rot = Math.atan2(V.tx - V.px, V.tz - V.pz); __gl.skip = true; await __bench.enter(); g.setWeather('${WX}', true);
      window.__shot = c => { c.position.set(V.px, g.heightAt(V.px, V.pz) + ${u}, V.pz); c.lookAt(V.tx, g.heightAt(V.tx, V.tz) + ${ty}, V.tz); c.fov = ${fov}; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (g.player.rig) g.player.rig.g.visible = false; };
      g.placeAt({ x: V.px, z: V.pz, rot }); g.hour = ${hour}; let same = 0, last = '', k = 0; // (nothing is drawn while the place streams in; settled when no more is being built or handed to the graphics chip)
      while (same < 10 && k < 260 && performance.now() - t < 40000) { __bench.step(4); k++; await sl(4); const sig = [__gl.n.buf >> 3, g.OUTER.stats.built, g.lazyLeft].join(); if (sig === last && !g.lazyLeft) same++; else same = 0; last = sig; }
      g.placeAt({ x: V.px, z: V.pz, rot }); g.hour = ${hour}; __bench.step(12); const d = await __bench.shot(8); return { d, k, ms: Math.round(performance.now() - t), left: g.lazyLeft }; })()`);
      writeFileSync(join(OUT, n + '.jpg'), Buffer.from(r.d.slice(r.d.indexOf(',') + 1), 'base64')); say(n + '.jpg', r.ms + ' ms', r.k + ' rounds', r.left ? r.left + ' still to build' : 'all built'); } catch (e) { say(n, 'failed:', e.message.slice(0, 400)); } }
  stop(0);
} catch (e) { say(e.message); stop(1); }
