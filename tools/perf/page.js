// The page side of tools/perf/bench.mjs (evaluated in the loaded game): the views, stepping and what's measured.
window.__bench = (() => {
  const g = window.__gtp, GL = window.__gl, sleep = (ms = 0) => new Promise(r => setTimeout(r, ms)), MB = 1048576, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  // places by what they stress; far ones are laid from their latitude and longitude (public places only)
  const at = (la, lo) => { const p = g.ll(la, lo); return Array.isArray(p) ? { x: p[0], z: p[1] } : p; };
  const VIEWS = {
    gates: () => ({ ...g.startSpot('online') }),                                      // Poway High's front gates: the start
    plaza: () => ({ x: g.ctx.PLAZA_CENTER.x, z: g.ctx.PLAZA_CENTER.z, rot: 0.6 }),      // the shops
    tract: () => ({ ...at(33.0032, -117.0545), rot: 1.2 }),                             // rows of houses, west of the middle of town
    ridge: () => ({ ...at(32.975, -117.020), rot: 2.4 }),                               // brush and boulders, long views
    lake: () => ({ ...at(33.0065, -117.0065), rot: 0.8 }),                              // Lake Poway
    downtown: () => ({ ...at(32.7150, -117.1625), rot: 0.4 }),                          // an outer tile: towers, wide streets
  };
  let entered = false;
  async function enter() {
    if (entered) return; entered = true;
    document.getElementById('bootgo').click(); await sleep(900); if (!document.getElementById('menu').hidden) { document.getElementById('play').click(); await sleep(1500); } GL.hold = true; await sleep(300);
    g.cheat.CH.god = true; g.cheat.CH.ghost = true; g.setPaused(false); g.setWeather('clear', true); g.hour = 13; g.cam.pitch = 0.12;
  }
  const step = (n, dt = 1 / 60) => { g.setPaused(false); let worst = 0, sum = 0; for (let i = 0; i < n; i++) { const t = performance.now(); g.prof.start(); GL.inFrame = true; try { g.step(1, dt); } finally { GL.inFrame = false; } g.prof.end(); const d = performance.now() - t; sum += d; worst = Math.max(worst, d); } return [sum, worst]; };
  // frames that only think and stream: five of every six while a view settles (drawing them told us nothing and took two thirds of the time)
  const unseen = n => { const R = g.renderer, f = R.render; R.render = (s, c) => { if (s !== g.scene) f.call(R, s, c); }; /* (the sky's light map and the clouds still go on) */ try { return step(n); } finally { R.render = f; } };
  let where = null;
  // to a view, stepped until what streams in there has stopped changing: how long that took in work, and its worst step
  const goTo = p => { VIEWS.there = () => p; return go('there'); }; // anywhere: { x, z, rot }
  async function go(name) {
    await enter(); const p = VIEWS[name](); where = p; g.hour = 13; GL.reset(); let sum = 0, worst = 0;
    g.placeAt({ x: p.x, z: p.z, rot: p.rot || 0 }); let same = 0, last = '', n = 0; const t0 = performance.now();
    while (same < 14 && n < 1100) {
      const [s, w] = unseen(5), [s2, w2] = step(1); sum += s + s2; worst = Math.max(worst, w, w2); n++; await sleep(4);
      const sig = [GL.n.buf, g.renderer.info.memory.geometries, g.OUTER.stats.built, g.nature.gc ? g.nature.gc.layers.length : 0].join(); if (Math.abs(+sig.split(',')[1] - +last.split(',')[1]) < 12 && sig.split(',')[2] === last.split(',')[2]) same++; else same = 0; last = sig;
      { const m = g.prof.m; for (let k = 0; k < m.length; k += 2) if ((m[k] === 'lazy' || m[k] === 'outer') && m[k + 1] > 0.6) same = 0; } // still building streets somewhere in the view
    }
    console.log('[bench] ' + name + ' settled after ' + n * 6 + ' frames, ' + Math.round((performance.now() - t0) / 1000) + ' s');
    g.placeAt({ x: p.x, z: p.z, rot: p.rot || 0 }); g.cam.yaw = (p.rot || 0) + Math.PI; g.cam.pitch = 0.12; g.hour = 13; step(20); await sleep(50); step(10);
    return { settleMs: Math.round(sum), settleWorst: Math.round(worst), settleFrames: n * 6 };
  }
  // what a drawn object is, for the tables: its own or its nearest named ancestor's name, less the numbers
  const cat = new WeakMap(); function kind(o, m) {
    let c = cat.get(o); if (c) return c; let n = ''; for (let p = o; p && !n; p = p.parent) n = p.userData.perf || p.name; if (!n) for (let p = o; p; p = p.parent) { if (g.vehicles.some(v => v.m && v.m.g === p)) { n = 'car'; break; } if (g.peds.some(q => q.rig && q.rig.g === p) || g.player.rig.g === p) { n = 'person'; break; } if ([...g.chunks.values()].some(ch => ch.group === p)) { n = 'chunk'; break; } }
    for (let p = o; p; p = p.parent) if (g.vehicles.some(v => v.m && v.m.g === p)) n = 'car'; else if (g.peds.some(q => q.rig && q.rig.g === p) || g.player.rig.g === p) n = 'person';
    c = (n || (m && m.name) || o.type).replace(/[\d_.:-]+$/g, '').slice(0, 28) + (/^(chunk)?$/.test(n) && m ? '/' + (m.name || m.type) : ''); cat.set(o, c); return c; }
  async function measure(frames) {
    for (const t0 = performance.now(); g.PRESS && (g.PRESS.busy || !(g.PRESS.done + g.PRESS.kept)) && performance.now() - t0 < 180000;) await sleep(250); // the textures being pressed first (src/texpress.js)
    const R = g.renderer, I = R.info, M = {}, js = []; let up = 0;
    step(5); await sleep(20);
    const h0 = performance.memory.usedJSHeapSize; let garb = 0, hp = h0;
    for (let i = 0; i < frames; i++) {
      GL.reset(); g.prof.start(); const t = performance.now(); g.step(1, 1 / 60); js.push(performance.now() - t); const m = g.prof.m; for (let k = 0; k < m.length; k += 2) M[m[k]] = (M[m[k]] || 0) + m[k + 1]; up += GL.f.upBuf + GL.f.upTex;
      const h = performance.memory.usedJSHeapSize; if (h > hp) garb += h - hp; hp = h;
    }
    // one more round of frames, tagged by what draws them (the far cascade draws every third frame: average three)
    const rbd = R.renderBufferDirect, by = {}, progs = new Set(); let main = [0, 0], sh = [0, 0], tot = [0, 0], inst = 0; const NF = 6;
    R.renderBufferDirect = function (c, s, geo, m, o, gr) { GL.tag = (s === null ? 'shadow ' : 'main ') + kind(o, m); rbd.call(this, c, s, geo, m, o, gr); const p = R.properties.get(m); if (p && p.currentProgram) progs.add(p.currentProgram); GL.tag = ''; };
    try { for (let i = 0; i < NF; i++) { GL.reset(); g.step(1, 1 / 60); tot[0] += GL.f.draws; tot[1] += GL.f.tris; inst += GL.f.inst; for (const [k, v] of GL.f.by) { const e = by[k] || (by[k] = [0, 0]); e[0] += v[0]; e[1] += v[1]; const w = k.startsWith('shadow') ? sh : main; w[0] += v[0]; w[1] += v[1]; } } } finally { R.renderBufferDirect = rbd; }
    let objs = 0, auto = 0; (function walk(o, on) { objs++; on = on && o.matrixWorldAutoUpdate; if (on) auto++; for (const c of o.children) walk(c, on); })(g.scene, true);
    js.sort((a, b) => a - b); const sum = js.reduce((a, b) => a + b, 0), parts = {}; for (const [k, v] of Object.entries(M).sort((a, b) => b[1] - a[1])) if (v / frames >= 0.02) parts[k] = r2(v / frames);
    return { frames, draws: Math.round(tot[0] / NF), mainDraws: Math.round(main[0] / NF), shadowDraws: Math.round(sh[0] / NF), tris: Math.round(tot[1] / NF), mainTris: Math.round(main[1] / NF), shadowTris: Math.round(sh[1] / NF), inst: Math.round(inst / NF), programsUsed: progs.size, programs: I.programs.length,
      js: r2(sum / frames), jsMed: r2(js[js.length >> 1]), jsP95: r2(js[Math.floor(js.length * 0.95)]), jsRender: parts.render || 0, parts, upKB: Math.round(up / frames / 1024), garbageKB: Math.round(garb / frames / 1024),
      bufMB: r1(GL.mem.buf / MB), texMB: r1(GL.mem.tex / MB), rtMB: r1(GL.mem.rb / MB), nBuf: GL.n.buf, nTex: GL.n.tex, geometries: I.memory.geometries, objects: objs, matrixNodes: auto, cars: g.vehicles.length, people: g.peds.length,
      by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, [r1(v[0] / NF), Math.round(v[1] / NF)]]).sort((a, b) => b[1][1] - a[1][1]).slice(0, 70)) };
  }
  // 100 km/h across town, west to east, a frame every 1/60 s: what streaming costs on the move and its worst frames
  async function drive(sec = 25, speed = 28) {
    await go('plaza'); const p = g.player, x0 = p.pos.x, z0 = p.pos.z, all = [], M = {}; let up = 0; const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      const a = i / 60 * speed, x = x0 + a * 0.86, z = z0 - a * 0.5; p.pos.set(x, g.heightAt(x, z) + 1, z); p.air = 0; g.setPaused(false);
      GL.reset(); g.prof.start(); const t = performance.now(); g.step(1, 1 / 60); const d = performance.now() - t; all.push(d); if (d > 24) { const m = g.prof.m; for (let k = 0; k < m.length; k += 2) if (m[k + 1] > 6) { const e = M[m[k]] || (M[m[k]] = [0, 0]); e[0]++; e[1] = Math.max(e[1], Math.round(m[k + 1])); } } up += GL.f.upBuf + GL.f.upTex; if (i % 4 === 0) await sleep(0);
    }
    const s = all.slice().sort((a, b) => a - b), q = f => r1(s[Math.min(s.length - 1, Math.floor(s.length * f))]);
    return { frames: n, js: r2(all.reduce((a, b) => a + b, 0) / n), med: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(1), over33: all.filter(v => v > 33).length, over100: all.filter(v => v > 100).length, upMB: r1(up / MB), spikes: M, bufMB: r1(GL.mem.buf / MB), texMB: r1(GL.mem.tex / MB) };
  }
  // the textures in use, largest first: [MB, size, what it is, how many materials use it]
  function textures(n = 60) {
    const T = new Map(), P = g.renderer.properties, add = (t, m) => { if (!t || !t.isTexture) return; const e = T.get(t); if (e) { if (m) e.add(m); } else T.set(t, new Set(m ? [m] : [])); };
    const mat = m => { for (const v of Object.values(m)) add(v, m); const q = P.get(m), U = q && q.uniforms || m.uniforms || {}; for (const u of Object.values(U)) { const v = u && u.value; if (Array.isArray(v)) v.forEach(x => add(x, m)); else add(v, m); } };
    g.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) mat(m); });
    const src = new Map(); let sum = 0;
    for (const [t, ms] of T) { const im = t.image || {}, w = im.width || 0, h = im.height || 0, d = im.depth || 1; if (!P.get(t).__webglTexture) continue; const key = t.source || t, mb = w * h * d * (t.type === 1016 ? 8 : t.type === 1015 ? 16 : t.format === 1028 ? 1 : 4) * (t.generateMipmaps || (t.mipmaps && t.mipmaps.length > 1) ? 4 / 3 : 1) / MB;
      const e = src.get(key); if (e) { e[3] += ms.size; continue; } sum += mb; const m0 = [...ms][0]; src.set(key, [r1(mb), w + 'x' + h + (d > 1 ? 'x' + d : ''), String(t.name || (im.src || '').split('/').slice(-2).join('/').slice(0, 60) || (m0 && m0.name) || (t.isRenderTargetTexture ? 'target' : '?')).slice(0, 60), ms.size]); }
    return { sumMB: r1(sum), count: src.size, top: [...src.values()].sort((a, b) => b[0] - a[0]).slice(0, n) };
  }
  // (the eye adapts over seconds; a shot has a few frames, so its exposure is set at once from what the first one drew. Without it every picture came out at the wrong brightness)
  async function shot(n = 1) { step(3, 1 / 60); GL.skip = false; try { step(1, 1 / 60); if (g.POST && g.POST.R) g.POST.R.reset(); step(n, 1 / 60); return g.renderer.domElement.toDataURL('image/jpeg', 0.9); } finally { GL.skip = true; } }
  const load = () => { const m = n => { const e = performance.getEntriesByName(n)[0]; return e ? r1(e.startTime / 1000) : 0; }, res = performance.getEntriesByType('resource'); return { readyS: m('pao:ready'), allS: m('pao:later'), programs: GL.prog.n, files: res.length, MB: r1(res.reduce((a, e) => a + (e.encodedBodySize || 0), 0) / MB), bufMB: r1(GL.mem.buf / MB), texMB: r1(GL.mem.tex / MB), rtMB: r1(GL.mem.rb / MB), longTasksS: r1(g.prof.tasks.reduce((a, t) => a + t.ms, 0) / 1000) }; };
  return { goTo, VIEWS, go, measure, drive, shot, load, step, enter, textures };
})(); 0
