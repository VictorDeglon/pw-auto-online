// The HUD built out of sand, as you arrive (STYLE.md, "Motion"): grains blow in from the side of the screen each piece hangs on, settle in a low heap
// under it, and climb out of the heap from the bottom up until they are the letters, the map and the bars; then the real thing is there and they are gone.
//   sandIn(els, { ms, seed })  -> a promise, kept once it's over    els: the HUD's pieces, laid out and showing. Nothing about them changes but their opacity, for as long as it runs
// One canvas over the HUD and one draw a frame, everything that moves is in the shader. Where each grain ends and its colour are read off the pieces themselves: their text, icons, bars and the map.
// Less motion asked for, or no WebGL: a plain fade.
import { reduced } from './motion.js';
export const SAND = { ms: 1400, grains: 26000 };
const VS = `attribute vec2 aAt, aPool, aFrom, aD; attribute vec4 aR; attribute vec3 aC; attribute float aS; uniform float t, dp; uniform vec2 res; varying vec3 vC; varying float vA;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
void main() {
  float a = clamp((t - aR.x * .17) / .4, 0., 1.), e1 = 1. - (1. - a) * (1. - a) * (1. - a), e2 = ease((t - .34 - aD.x * .24 - aR.y * .07) / .22), w = 1. - e1;
  vec2 p = mix(aFrom, aPool, vec2(e1, e1 * e1 * (1.6 - .6 * e1))); // along the ground first, dropping late: as wind carries it
  p += w * vec2(sin(aR.z * 40. + t * 17.) * 20., sin(aR.w * 50. + t * 13. + p.x * .012) * 26.);
  p = mix(p, aAt, e2) + sin(3.14159 * e2) * vec2((aR.z - .5) * 34., -6. - 12. * aR.w);
  vec3 sand = mix(vec3(.50, .36, .23), vec3(.93, .77, .54), aR.w); vC = mix(sand, aC, ease((e2 - .72) / .28) * .85); vC *= 1. + .5 * pow(sin(3.14159 * e2), 2.) * aR.y;
  vA = ease(t / .06) * (1. - ease((t - .84) / .16)) * mix(.5 + .5 * e1, 1., e2) * mix(1., aD.y, ease((e2 - .8) / .2));
  gl_PointSize = dp * mix(1.5 + 2.1 * aR.z * aR.z, aS, e2); gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
}`, FS = `precision mediump float; varying vec3 vC; varying float vA; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC * (1.08 - .3 * (q.x + q.y) * .5), 1.) * vA * (1. - d * d * .5); }`;

// ---- the pieces drawn again on a canvas, near enough to take grains from
function draw(g, el) {
  const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return; const r = el.getBoundingClientRect(); if (!r.width || !r.height) { for (const c of el.children) draw(g, c); return; }
  const round = Math.min(r.width, r.height) / 2, k = s.borderTopLeftRadius.endsWith('%') ? parseFloat(s.borderTopLeftRadius) / 50 * round : Math.min(round, parseFloat(s.borderTopLeftRadius) || 0), box = () => { g.beginPath(); g.roundRect(r.left, r.top, r.width, r.height, k); };
  g.save(); g.globalAlpha = +s.opacity;
  if (el.tagName === 'CANVAS') { box(); g.clip(); try { g.drawImage(el, r.left, r.top, r.width, r.height); } catch { } g.restore(); return; }
  if (el.tagName.toLowerCase() === 'svg') { icon(g, el, r); g.restore(); return; }
  if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') { box(); g.fillStyle = s.backgroundColor; g.fill(); }
  const b = parseFloat(s.borderTopWidth); if (b && s.borderTopStyle !== 'none') { box(); g.lineWidth = b; g.strokeStyle = s.borderTopColor; g.stroke(); }
  for (const n of el.childNodes) if (n.nodeType === 1) draw(g, n); else if (n.nodeType === 3 && n.data.trim()) { const q = document.createRange(); q.selectNodeContents(n); const L = q.getClientRects(); if (!L.length) continue; let t = n.data.replace(/\s+/g, ' '); if (s.textTransform === 'uppercase') t = t.toUpperCase(); g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing; g.textBaseline = 'alphabetic'; g.fillStyle = s.color; const m = g.measureText(t), one = L[0], k = L.length === 1 && m.width ? one.width / m.width : one.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent || one.height); if (L.length > 1) continue; g.save(); g.translate(one.left, one.top + (one.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) * k) / 2 + m.fontBoundingBoxAscent * k); g.scale(k, k); g.fillText(t, 0, 0); g.restore(); }
  g.restore();
}
function icon(g, el, r) {
  const v = (el.getAttribute('viewBox') || `0 0 ${r.width} ${r.height}`).split(/[ ,]+/).map(Number), k = Math.min(r.width / v[2], r.height / v[3]); g.translate(r.left + (r.width - v[2] * k) / 2, r.top + (r.height - v[3] * k) / 2); g.scale(k, k); g.translate(-v[0], -v[1]);
  const all = [...el.querySelectorAll('path,circle,rect,polygon')]; for (const u of el.querySelectorAll('use')) { const q = document.querySelector(u.getAttribute('href') || u.getAttribute('xlink:href') || '-'); if (q) all.push(...(q.matches('path') ? [q] : q.querySelectorAll('path,circle,rect,polygon'))); }
  const base = getComputedStyle(el).color; for (const p of all) { const s = getComputedStyle(p), c = q => q === 'none' ? null : /^rgb/.test(q) ? q : base, a = n => +p.getAttribute(n) || 0; const d = p.tagName === 'path' ? p.getAttribute('d') : p.tagName === 'polygon' ? 'M' + p.getAttribute('points') + 'Z' : null, P = d ? new Path2D(d) : new Path2D(); if (!d) { if (p.tagName === 'circle') P.arc(a('cx'), a('cy'), a('r'), 0, 7); else P.rect(a('x'), a('y'), a('width'), a('height')); } if (c(s.fill)) { g.fillStyle = c(s.fill); g.fill(P); } if (c(s.stroke)) { g.strokeStyle = c(s.stroke); g.lineWidth = parseFloat(s.strokeWidth) || 1; g.stroke(P); } }
}

function grains(els, W, H, N, rnd) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), pieces = [];
  for (const el of els) { const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; draw(g, el); const x0 = Math.max(0, Math.floor(r.left) - 2), y0 = Math.max(0, Math.floor(r.top) - 2), w = Math.min(W, Math.ceil(r.right) + 2) - x0, h = Math.min(H, Math.ceil(r.bottom) + 2) - y0; if (w > 0 && h > 0) pieces.push({ x0, y0, w, h }); }
  let area = 0; for (const p of pieces) { p.d = g.getImageData(p.x0, p.y0, p.w, p.h).data; p.n = 0; for (let i = 3; i < p.d.length; i += 4) p.n += p.d[i] > 24 ? 1 : 0; area += p.n ** 0.8; } if (!area) return null;
  const out = []; for (const p of pieces) { const keep = Math.min(1, N * p.n ** 0.8 / area / p.n), left = p.x0 + p.w / 2 < W / 2, foot = Math.min(H - 6, p.y0 + p.h + 8); p.size = Math.min(3.4, Math.max(1.5, 1.25 / Math.sqrt(keep)));
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, a = p.d[i + 3]; if (a < 25 || rnd() > keep) continue; const u = (rnd() + rnd() + rnd()) / 3, heap = Math.min(58, 14 + p.n * keep * 0.006) * (1 - (2 * u - 1) ** 2); // the heap is highest in the middle
      const far = 60 + rnd() * W * 0.34, up = rnd(); out.push(p.x0 + x + 0.5, p.y0 + y + 0.5, p.x0 + p.w * (u * 1.16 - 0.08), foot - heap * rnd(), left ? -far + p.x0 * 0.4 : W + far - (W - p.x0 - p.w) * 0.4, foot - 30 - up * up * (120 + p.h * 0.6), rnd(), rnd(), rnd(), rnd(), p.d[i] / 255, p.d[i + 1] / 255, p.d[i + 2] / 255, 1 - y / p.h, Math.min(1, a / 255 * 1.25), p.size); } }
  return new Float32Array(out);
}
const SPAN = 16;
export function sandIn(els, { ms = SAND.ms, seed = 7, now = () => performance.now(), hold = false } = {}) {
  els = [...els].filter(e => e && !e.hidden); const plain = () => Promise.all(els.map(e => e.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'ease-out' }).finished)).catch(() => { }); if (!els.length) return Promise.resolve(); if (reduced()) return plain();
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none'; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }), D = g && grains(els, W, H, SAND.grains, rnd); if (!D) return plain();
  const P = g.createProgram(); for (const [t, q] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const S = g.createShader(t); g.shaderSource(S, q); g.compileShader(S); if (!g.getShaderParameter(S, g.COMPILE_STATUS)) console.warn('[sand]', g.getShaderInfoLog(S)); g.attachShader(P, S); } g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) return plain(); g.useProgram(P);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, D, g.STATIC_DRAW); let o = 0; for (const [n, q] of [['aAt', 2], ['aPool', 2], ['aFrom', 2], ['aR', 4], ['aC', 3], ['aD', 2], ['aS', 1]]) { const l = g.getAttribLocation(P, n); if (l >= 0) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, q, g.FLOAT, false, SPAN * 4, o * 4); } o += q; }
  const U = n => g.getUniformLocation(P, n), ut = U('t'); g.uniform1f(U('dp'), k); g.uniform2f(U('res'), W, H); g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); document.body.appendChild(c);
  const A = els.map(e => e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.76 }, { opacity: 1 }], { duration: ms, fill: 'backwards' })), n = D.length / SPAN, frame = t => { g.uniform1f(ut, t); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.POINTS, 0, n); };
  if (hold) { for (const a of A) a.pause(); return { n, at(t) { frame(t); for (const a of A) a.currentTime = t * ms; } }; } // (looked at still by still: tools/ui/sandview.mjs)
  return new Promise(done => { const t0 = now(), end = () => { c.remove(); const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); done(n); }, step = () => { const t = (now() - t0) / ms; if (t >= 1 || g.isContextLost()) { end(); return; } frame(t); requestAnimationFrame(step); }; step(); });
}
