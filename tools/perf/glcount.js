// Injected before the game's first line by tools/perf/bench.mjs: counts what the page asks of WebGL, so a run on any
// machine (a software renderer too) gives the same numbers. It keeps:
//   window.__gl.f        this frame's counters since reset(): draws, tris, instances, programs used, buffer bytes sent
//   window.__gl.mem      bytes held now: buffers, textures (mips and samples included), renderbuffers
//   window.__gl.prog     programs linked so far, and when
//   window.__gl.skip     true: draws are counted but not drawn (with a software renderer a frame costs its JS, not 30 s).
//                        Only the game's own big frames: what it bakes (plants' far pictures, the sky's light) is drawn,
//                        or it would be black in the pictures taken later. With dry, nothing is drawn at all.
//   window.__gl.dry      true: texture and buffer contents are counted but not sent (a run then needs ~3 GB less memory)
//   window.__gl.slow     ms to wait before each frame while the game loads in the background (its frames would take most of
//                        a software renderer's time)
//   window.__gl.hold     true: requestAnimationFrame callbacks wait, so a test can step the game itself
(() => {
  const P = WebGL2RenderingContext.prototype, G = window.__gl = { skip: false, dry: false, hold: false, slow: 0, f: null, mem: { buf: 0, tex: 0, rb: 0 }, n: { buf: 0, tex: 0 }, prog: { n: 0, at: [] }, tag: '' };
  G.reset = () => { G.f = { draws: 0, tris: 0, inst: 0, use: 0, bind: 0, upBuf: 0, upTex: 0, by: new Map() }; }; G.reset();
  let area = 0, sci = 0, sciOn = false; const off = () => G.skip && (G.dry || (G.inFrame && (sciOn ? Math.min(area, sci) : area) > 3e5)); // (a scissored tile, like the cloud map's, is small: drawn)
  const size = new WeakMap(), bound = new WeakMap(), B = gl => { let b = bound.get(gl); if (!b) bound.set(gl, b = { buf: {}, tex: {}, unit: 0, rb: null, vao: null, vaoIdx: new WeakMap() }); return b; };
  const wrap = (n, f) => { const o = P[n]; if (o) P[n] = f(o); };
  const tri = (mode, n) => mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0;
  const count = (mode, n, k) => { const F = G.f, t = tri(mode, n) * k; F.draws++; F.tris += t; F.inst += k; if (G.tag) { let e = F.by.get(G.tag); if (!e) F.by.set(G.tag, e = [0, 0, 0]); e[0]++; e[1] += t; e[2] += k; } };
  wrap('drawElements', o => function (m, n, t, i) { count(m, n, 1); if (!off()) o.call(this, m, n, t, i); });
  wrap('scissor', o => function (x, y, w, h) { sci = w * h; o.call(this, x, y, w, h); });
  wrap('enable', o => function (c) { if (c === 3089) sciOn = true; o.call(this, c); });
  wrap('disable', o => function (c) { if (c === 3089) sciOn = false; o.call(this, c); });
  wrap('viewport', o => function (x, y, w, h) { area = w * h; o.call(this, x, y, w, h); });
  wrap('drawArrays', o => function (m, i, n) { count(m, n, 1); if (!off()) o.call(this, m, i, n); });
  wrap('drawElementsInstanced', o => function (m, n, t, i, k) { count(m, n, k); if (!off()) o.call(this, m, n, t, i, k); });
  wrap('drawArraysInstanced', o => function (m, i, n, k) { count(m, n, k); if (!off()) o.call(this, m, i, n, k); });
  const ext = P.getExtension; P.getExtension = function (n) { // multi-draw: one call, however many ranges
    const e = ext.call(this, n); if (n === 'WEBGL_multi_draw' && e && !e.__w) { e.__w = true;
      const a = e.multiDrawElementsWEBGL.bind(e), b = e.multiDrawArraysWEBGL.bind(e);
      e.multiDrawElementsWEBGL = (m, c, co, t, o, oo, d) => { let s = 0; for (let i = 0; i < d; i++) s += c[co + i]; count(m, s, 1); G.f.multi = (G.f.multi || 0) + d; if (!off()) a(m, c, co, t, o, oo, d); };
      e.multiDrawArraysWEBGL = (m, f, fo, c, co, d) => { let s = 0; for (let i = 0; i < d; i++) s += c[co + i]; count(m, s, 1); G.f.multi = (G.f.multi || 0) + d; if (!off()) b(m, f, fo, c, co, d); }; }
    return e; };
  wrap('useProgram', o => function (p) { G.f.use++; o.call(this, p); });
  wrap('linkProgram', o => function (p) { G.prog.n++; G.prog.at.push(Math.round(performance.now())); o.call(this, p); });
  // ---- buffers
  wrap('bindBuffer', o => function (t, b) { const s = B(this); s.buf[t] = b; o.call(this, t, b); });
  wrap('bufferData', o => function (t, d, u, a, l) { const b = B(this).buf[t], n = typeof d === 'number' ? d : d ? (l ? l * d.BYTES_PER_ELEMENT : d.byteLength) : 0; if (b) { if (!size.has(b)) G.n.buf++; G.mem.buf += n - (size.get(b) || 0); size.set(b, n); } G.f.upBuf += n; if (G.dry) return o.call(this, t, n, u); return arguments.length <= 3 ? o.call(this, t, d, u) : o.apply(this, arguments); });
  wrap('bufferSubData', o => function (t, off, d, a, l) { G.f.upBuf += l ? l * d.BYTES_PER_ELEMENT : d.byteLength; if (G.dry) return; return arguments.length <= 3 ? o.call(this, t, off, d) : o.apply(this, arguments); });
  wrap('deleteBuffer', o => function (b) { if (b && size.has(b)) { G.mem.buf -= size.get(b); size.delete(b); G.n.buf--; } o.call(this, b); });
  // ---- textures: bytes per texel by internal format (unsized ones by format and type)
  const BPP = { 0x8E8C: 1, 0x8E8D: 1,  0x8058: 4, 0x8C43: 4, 0x8051: 3, 0x8C41: 3, 0x8229: 1, 0x822B: 2, 0x881A: 8, 0x881B: 6, 0x8814: 16, 0x8815: 12, 0x822D: 2, 0x822F: 4, 0x822E: 4, 0x8230: 8, 0x8C3A: 4, 0x8059: 4, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8D62: 2, 0x8056: 2, 0x8057: 2, 0x8236: 4, 0x823A: 4, 0x8D7C: 4, 0x8232: 1,
    0x83F1: 0.5, 0x83F3: 1, 0x8C4D: 0.5, 0x8C4F: 1, 0x8E8C: 1, 0x8E8D: 1, 0x9278: 1, 0x9279: 1, 0x93B0: 1, 0x93D0: 1, 0x9274: 0.5, 0x9275: 0.5 };
  const bpp = (i, f, t) => BPP[i] || (f === 0x1908 ? 4 : f === 0x1907 ? 3 : f === 0x1903 ? 1 : f === 0x8227 ? 2 : 4) * (t === 0x1406 ? 4 : t === 0x140B || t === 0x8D61 ? 2 : 1);
  G.sizeOf = t => size.get(t) || 0; const mark = (tx, n) => { if (!tx) return; if (!size.has(tx)) G.n.tex++; G.mem.tex += n - (size.get(tx) || 0); size.set(tx, n); };
  const cube = t => t >= 0x8515 && t <= 0x851A ? 0x8513 : t, cur = (gl, t) => { const s = B(gl); return s.tex[s.unit + ':' + cube(t)]; };
  wrap('activeTexture', o => function (u) { B(this).unit = u; o.call(this, u); });
  wrap('bindTexture', o => function (t, x) { G.f.bind++; const s = B(this); s.tex[s.unit + ':' + t] = x; o.call(this, t, x); });
  const mips = (w, h, l) => { let n = 0; for (let i = 0; i < l; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i); return n; };
  wrap('texStorage2D', o => function (t, l, i, w, h) { mark(cur(this, t), mips(w, h, l) * bpp(i) * (t === 0x8513 ? 6 : 1)); o.call(this, t, l, i, w, h); });
  wrap('texStorage3D', o => function (t, l, i, w, h, d) { mark(cur(this, t), mips(w, h, l) * bpp(i) * d); o.call(this, t, l, i, w, h, d); });
  const texWH = a => a.length >= 9 ? [a[3], a[4], a[6], a[7]] : [(a[5] && (a[5].width || a[5].videoWidth)) || 0, (a[5] && (a[5].height || a[5].videoHeight)) || 0, a[3], a[4]];
  wrap('texImage2D', o => function (...a) { const [w, h, f, ty] = texWH(a), n = w * h * bpp(a[2], f, ty), x = cur(this, a[0]); if (a[1] === 0) mark(x, n * (a[0] >= 0x8515 && a[0] <= 0x851A ? 6 : 1)); else if (x) mark(x, (size.get(x) || 0) + n); G.f.upTex += n; return o.apply(this, a); });
  wrap('texSubImage2D', o => function (...a) { const w = a.length >= 9 ? a[4] : (a[6] && a[6].width) || 0, h = a.length >= 9 ? a[5] : (a[6] && a[6].height) || 0; G.f.upTex += w * h * 4; if (G.dry) return; return o.apply(this, a); });
  wrap('texImage3D', o => function (...a) { mark(cur(this, a[0]), a[3] * a[4] * a[5] * bpp(a[2], a[7], a[8]) * (a[1] === 0 ? 1 : 0) + (a[1] ? size.get(cur(this, a[0])) || 0 : 0)); return o.apply(this, a); });
  wrap('generateMipmap', o => function (t) { const x = cur(this, t); if (x && size.get(x) && !x.__m) { x.__m = true; mark(x, size.get(x)); } if (!G.dry) o.call(this, t); });
  wrap('deleteTexture', o => function (x) { if (x && size.has(x)) { G.mem.tex -= size.get(x); size.delete(x); G.n.tex--; } o.call(this, x); });
  wrap('bindRenderbuffer', o => function (t, r) { B(this).rb = r; o.call(this, t, r); });
  const rbs = (gl, n) => { const r = B(gl).rb; if (r) { G.mem.rb += n - (size.get(r) || 0); size.set(r, n); } };
  wrap('renderbufferStorage', o => function (t, i, w, h) { rbs(this, w * h * bpp(i)); o.call(this, t, i, w, h); });
  wrap('renderbufferStorageMultisample', o => function (t, s, i, w, h) { rbs(this, w * h * bpp(i) * Math.max(1, s)); o.call(this, t, s, i, w, h); });
  wrap('deleteRenderbuffer', o => function (r) { if (r && size.has(r)) { G.mem.rb -= size.get(r); size.delete(r); } o.call(this, r); });
  // ---- frames held on request
  const raf = window.requestAnimationFrame.bind(window), held = []; let id = 1e9;
  window.requestAnimationFrame = f => { if (G.hold) { held.push([++id, f]); return id; } const g = t => { G.inFrame = true; try { f(t); } finally { G.inFrame = false; } }; if (G.slow) return setTimeout(() => raf(g), G.slow); return raf(g); };
  G.release = () => { G.hold = false; for (const [, f] of held.splice(0)) raf(f); };
})();
