// The performance overlay (F3, or ?stats): what a frame costs and where it goes, to test the game on any computer.
//   frames:  fps, frame time, the slowest 1 % of the last few seconds and the worst frame, a frame-time graph (the
//            lines are 60 and 30 fps)
//   CPU:     the game's own work in the frame (index.html's frame()), and its heaviest parts (index.html's PROF marks)
//   GPU:     real GPU time from timer queries (EXT_disjoint_timer_query_webgl2: Chrome and Edge on desktop), split into
//            the shadow maps, the scene and the post chain, so a slow frame says whether it waits on the GPU or the game
//   drawing: the drawing buffer's size and render scale, the preset, draw calls, triangles, shaders, textures, geometries
//   machine: the GPU's name (and a warning when the browser draws in software), the JS heap
// F4 while it's open records 20 s and prints a report (also to the console, as JSON, for comparing builds).
//   const HUD = createPerfHud({ renderer, scene, prof, info })   info() -> { preset, dynamic, target, extra: [[label, value]] }
//   HUD.frameStart(); ...the frame...; HUD.frameEnd(workMs)
import { col } from './palette.js';
export function createPerfHud({ renderer, scene, prof, info }) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpuName = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const software = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(gpuName);
  const H = { on: false, frameStart, frameEnd, toggle, show };
  const N = 240, ft = new Float32Array(N), work = new Float32Array(N), gpu = new Float32Array(N); let head = 0, filled = 0, lastT = 0;
  const seg = { shadows: 0, scene: 0, post: 0, other: 0 }, phases = new Map(); let nPh = 0, textT = 0, rec = null;

  // ---- GPU timer queries: one runs at a time, so changing segment ends the running query and starts the next
  const pool = [], pending = []; let cur = null, frameQ = null;
  const end = () => { if (!cur) return; gl.endQuery(ext.TIME_ELAPSED_EXT); frameQ.push(cur); cur = null; };
  const begin = label => { if (!frameQ) return; end(); const q = pool.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); cur = { q, label }; };
  if (ext) {
    const r0 = renderer.render.bind(renderer), sm = renderer.shadowMap, s0 = sm.render.bind(sm);
    renderer.render = (s, c) => { if (frameQ) begin(s === scene ? 'scene' : 'post'); r0(s, c); };
    sm.render = (...a) => { if (!frameQ || !cur) return s0(...a); const back = cur.label; begin('shadows'); s0(...a); begin(back); };
  }
  function poll() {
    while (pending.length) {
      const f = pending[0]; if (!f.every(e => gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE))) break;
      pending.shift(); const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT); let tot = 0; const s = { shadows: 0, scene: 0, post: 0, other: 0 };
      for (const e of f) { const ms = gl.getQueryParameter(e.q, gl.QUERY_RESULT) / 1e6; s[e.label] += ms; tot += ms; pool.push(e.q); }
      if (disjoint) continue;
      for (const k in seg) seg[k] += (s[k] - seg[k]) * 0.1;
      gpu[(head - pending.length + N) % N] = tot; if (rec) rec.gpu.push(tot); // pending still holds the frames after it, this one's included
    }
    if (pending.length > 8) for (const f of pending.splice(0, pending.length - 8)) for (const e of f) pool.push(e.q); // the GPU is far behind: give up on the oldest
  }

  // ---- the panel
  const el = document.createElement('div'); el.id = 'perfhud';
  el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;pointer-events:none;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:var(--bone);background:rgb(var(--night-rgb) / .8);padding:8px 10px;border-radius:6px;white-space:pre;max-width:min(560px,calc(100vw - 16px));box-shadow:0 2px 10px rgb(var(--night-rgb) / .35)';
  const txt = document.createElement('div'), cv = document.createElement('canvas'); cv.width = N * 2; cv.height = 70; cv.style.cssText = 'display:block;width:100%;height:70px;margin-top:6px'; el.append(txt, cv);
  const g2 = cv.getContext('2d');
  function show(v) {
    H.on = v; if (v && !el.parentNode) document.body.appendChild(el); el.hidden = !v;
    renderer.info.autoReset = !v; // on: draw calls and triangles summed over the whole frame (shadows, scene, post), not just its last pass
    if (!v) { if (cur) end(); for (const f of pending) for (const e of f) pool.push(e.q); pending.length = 0; frameQ = null; lastT = 0; }
  }
  function toggle() { show(!H.on); }
  function frameStart() {
    if (!H.on) return;
    renderer.info.reset();
    if (ext) { frameQ = []; begin('other'); }
  }
  function frameEnd(workMs) {
    if (!H.on) return;
    const now = performance.now(), dt = lastT ? now - lastT : 16.7; lastT = now;
    gpu[head] = 0; if (ext && frameQ) { end(); pending.push(frameQ); frameQ = null; poll(); }
    ft[head] = dt; work[head] = workMs; head = (head + 1) % N; filled = Math.min(N, filled + 1);
    const m = prof && prof.m; if (m) { for (let k = 0; k < m.length; k += 2) phases.set(m[k], (phases.get(m[k]) || 0) + m[k + 1]); nPh++; }
    if (rec) { rec.ft.push(dt); rec.work.push(workMs); rec.calls.push(renderer.info.render.calls); rec.tris.push(renderer.info.render.triangles); if (now >= rec.until) report(); }
    graph();
    if (now - textT > 250) { textT = now; text(); }
  }
  const pct = (a, p) => { const s = Array.from(a).filter(v => v > 0).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const avg = a => { let s = 0, n = 0; for (const v of a) if (v > 0) { s += v; n++; } return n ? s / n : 0; };
  const f1 = v => v.toFixed(1), big = v => v >= 1e6 ? (v / 1e6).toFixed(2) + ' M' : v >= 1e3 ? (v / 1e3).toFixed(0) + ' k' : String(v);
  function text() {
    const n = Math.min(filled, 120), last = i => ft[(head - 1 - i + N) % N], rec60 = []; for (let i = 0; i < n; i++) rec60.push(last(i));
    const a = avg(rec60), p99 = pct(rec60, 0.99), worst = Math.max(...rec60), w = avg(Array.from({ length: n }, (_, i) => work[(head - 1 - i + N) % N]));
    const g = ext ? seg.shadows + seg.scene + seg.post + seg.other : 0, I = renderer.info, c = renderer.domElement, X = info ? info() : {};
    const ph = [...phases].map(([k, v]) => [k, v / Math.max(1, nPh)]).sort((x, y) => y[1] - x[1]).slice(0, 6).filter(e => e[1] >= 0.2); phases.clear(); nPh = 0;
    // a GPU can't spend longer on a frame than the frame lasts: timers that add up to more are this browser's (ANGLE on
    // Metal measures from when work is queued, not run), so they're shown as such and not used to say what it waits on
    const odd = ext && g > a * 1.25, mem = performance.memory, bound = !ext || odd ? '' : g > w * 1.15 ? '  (waits on the GPU)' : w > g * 1.15 ? '  (waits on the game)' : '';
    const L = [
      `${Math.round(1000 / a)} fps  ${f1(a)} ms   1% low ${Math.round(1000 / p99)} fps   worst ${Math.round(worst)} ms`,
      `CPU ${f1(w)} ms   GPU ${!ext ? 'n/a in this browser' : (odd ? '~' : '') + f1(g) + ' ms (shadows ' + f1(seg.shadows) + ', scene ' + f1(seg.scene) + ', post ' + f1(seg.post) + ')' + (odd ? ' - this browser\'s GPU timers overcount' : '')}${bound}`,
      `${c.width}×${c.height} at ×${renderer.getPixelRatio().toFixed(2)}   ${X.preset || ''}${X.dynamic ? ', dynamic resolution' : ''}${X.target ? ', aims for ' + X.target + ' fps' : ''}`,
      `draws ${I.render.calls}   triangles ${big(I.render.triangles)}   shaders ${I.programs ? I.programs.length : '?'}   textures ${I.memory.textures}   geometries ${I.memory.geometries}`,
      (mem ? `heap ${Math.round(mem.usedJSHeapSize / 1048576)} MB   ` : '') + (X.extra || []).map(([k, v]) => `${k} ${v}`).join('   '),
      `CPU parts: ${ph.map(([k, v]) => `${k} ${f1(v)}`).join(', ') || '-'}`,
      `GPU: ${gpuName.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 80)}`,
    ];
    if (software) L.push('!! The browser is drawing in software, not on the graphics card: turn on hardware acceleration');
    L.push(rec ? `recording... ${Math.max(0, Math.ceil((rec.until - performance.now()) / 1000))} s` : 'F4: record 20 s and report');
    txt.textContent = L.join('\n');
  }
  function graph() {
    const W = cv.width, Hh = cv.height, sc = Hh / 50; g2.clearRect(0, 0, W, Hh);
    for (let i = 0; i < filled; i++) {
      const k = (head - filled + i + N) % N, v = ft[k], x = (N - filled + i) * 2;
      g2.fillStyle = v <= 17.5 ? col('bone', 0.75) : v <= 34 ? col('flare') : col('blood'); g2.fillRect(x, Hh - Math.min(Hh, v * sc), 2, Math.min(Hh, v * sc));
      if (gpu[k] > 0) { g2.fillStyle = col('dust'); g2.fillRect(x, Hh - Math.min(Hh, gpu[k] * sc) - 1, 2, 2); }
    }
    g2.fillStyle = col('bone', 0.3); g2.fillRect(0, Hh - 16.7 * sc, W, 1); g2.fillRect(0, Hh - 33.3 * sc, W, 1);
  }
  function report() {
    const R = rec; rec = null; const fps = 1000 / avg(R.ft);
    const out = { frames: R.ft.length, fps: +fps.toFixed(1), frameMs: +avg(R.ft).toFixed(2), p95Ms: +pct(R.ft, 0.95).toFixed(1), p99Ms: +pct(R.ft, 0.99).toFixed(1), worstMs: +Math.max(...R.ft).toFixed(1),
      over33: R.ft.filter(v => v > 33.4).length, cpuMs: +avg(R.work).toFixed(2), gpuMs: R.gpu.length ? +avg(R.gpu).toFixed(2) : null,
      draws: Math.round(avg(R.calls)), tris: Math.round(avg(R.tris)), size: renderer.domElement.width + 'x' + renderer.domElement.height, ratio: +renderer.getPixelRatio().toFixed(2), gpuName, ...(info ? { preset: info().preset } : {}) };
    console.info('[perf] report', JSON.stringify(out)); H.last = out;
    const box = document.createElement('div'); box.style.cssText = 'margin-top:6px;color:var(--flare)'; box.textContent = `last 20 s: ${out.fps} fps, 1% low ${Math.round(1000 / out.p99Ms)} fps, CPU ${out.cpuMs} ms, GPU ${out.gpuMs ?? '?'} ms, ${out.over33} frames over 33 ms`;
    const old = el.querySelector('.rep'); if (old) old.remove(); box.className = 'rep'; el.appendChild(box);
  }
  H.record = (sec = 20) => { rec = { until: performance.now() + sec * 1000, ft: [], work: [], gpu: [], calls: [], tris: [] }; };
  addEventListener('keydown', e => {
    if (e.code === 'F3') { e.preventDefault(); toggle(); }
    else if (e.code === 'F4' && H.on) { e.preventDefault(); H.record(20); }
  });
  if (/[?&]stats\b/.test(location.search)) show(true);
  return H;
}
