// Texture memory. A picture of 1024 px is 5.3 MB on the graphics card as plain pixels, and Medium held 2.9 GB of them: an
// 8 GB laptop has no such room, and spent its frames fetching memory back from the disk (one a second). Graphics cards read
// block-compressed textures as they are, at a quarter of that and quicker, so every picture is pressed to BC7 once it is on
// the card, by the card itself (a millisecond or so), and put in under the same WebGLTexture: three, the materials and the
// textures that share it know nothing.
//   installPress(THREE, renderer)     from here on, every picture (<img>, ImageBitmap) that goes up
//   press(texture, cut, target)       this one too: an array, data that may lose a little, or what was drawn into `target`, for good
//   PRESS.step(n)                     up to n pictures now (loading); by itself it does one now and then
//   PRESS.done / .kept / .saved (bytes) / .busy     for the performance overlay and tests; .log: each one's error in dB
// Only mode 6 of BC7 is used (one line of 16 steps through each 4 x 4 block, with alpha): very close on scans and photos. What
// comes out worse than MIN_DB stays as it was, and so does what is read texel by texel (NearestFilter), not made of whole
// blocks, or small. texture.userData.raw: never. userData.cut: a leaf sheet, where what lies under no leaf doesn't count.
export const PRESS = { done: 0, saved: 0, kept: 0, busy: false, log: [], step() { } };
const MIN_DB = { colour: 36, data: 31, cut: 28 }, SMALL = 128 * 128;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
uniform sampler2D S; uniform sampler2DArray A; uniform int lay, lvl, srgb, cut; uniform ivec2 sz; out uvec4 o;
vec4 enc(vec4 c) { if (srgb == 1) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c.rgb)); return c * 255.0; }
`, VERT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`, PACK = HEAD + `
// no arrays: compilers unroll every loop that writes one (a phone chip's took over a minute), so pixels are read again and the steps kept as bits
ivec4 q0, q1; int p0, p1; uint lo4, hi4; ivec2 at; vec3 bare = vec3(-1.0);
vec4 px(int i) { ivec2 p = min(at + ivec2(i & 3, i >> 2), sz - 1); vec4 c = round(enc(lay < 0 ? texelFetch(S, p, lvl) : texelFetch(A, ivec3(p, lay), lvl))); if (bare.x >= 0.0 && c.a <= 7.5) c.rgb = bare; return c; }
int step4(int i) { return int((i < 8 ? lo4 >> (4 * i) : hi4 >> (4 * i - 32)) & 15u); }
float W4(int k) { return floor(float(k) * 64.0 / 15.0 + 0.5) / 64.0; }
ivec4 quant(vec4 e, out int p) { // 7 bits a channel and one shared low bit: whichever low bit lands nearer
  vec4 a = clamp(round(e * 0.5), 0.0, 127.0), b = clamp(round((e - 1.0) * 0.5), 0.0, 127.0), da = a * 2.0 - e, db = b * 2.0 + 1.0 - e; p = dot(db, db) < dot(da, da) ? 1 : 0; return ivec4(p == 1 ? b : a); }
float fit(vec4 a, vec4 b) { // the nearest of the 16 steps for each pixel; the block's squared error
  q0 = quant(a, p0); q1 = quant(b, p1); vec4 w = vec4(q0 * 2 + p0), v = vec4(q1 * 2 + p1) - w; float len = dot(v, v), err = 0.0; lo4 = hi4 = 0u;
  for (int i = 0; i < 16; i++) { vec4 c = px(i); float t = len > 0.0 ? clamp(dot(c - w, v) / len, 0.0, 1.0) : 0.0; int k = int(t * 15.0 + 0.5); if (i < 8) lo4 |= uint(k) << (4 * i); else hi4 |= uint(k) << (4 * i - 32); vec4 d = w + v * W4(k) - c; err += dot(d, d); }
  return err; }
void main() {
  at = ivec2(gl_FragCoord.xy) * 4; vec4 m = vec4(0.0);
  if (cut == 1) { vec4 c = vec4(0.0); for (int i = 0; i < 16; i++) { vec4 q = px(i); if (q.a > 7.5) c += vec4(q.rgb, 1.0); } if (c.a > 0.5) bare = c.rgb / c.a; } // under no leaf: the leaves' own colour, which costs nothing and bleeds nothing
  for (int i = 0; i < 16; i++) m += px(i); m /= 16.0;
  vec4 c0 = vec4(0.0), c1 = c0, c2 = c0, c3 = c0; for (int i = 0; i < 16; i++) { vec4 d = px(i) - m; c0 += d * d.x; c1 += d * d.y; c2 += d * d.z; c3 += d * d.w; }
  vec4 x = c0; float g = c0.x; if (c1.y > g) { x = c1; g = c1.y; } if (c2.z > g) { x = c2; g = c2.z; } if (c3.w > g) x = c3; // the line the block's pixels lie along
  for (int k = 0; k < 6; k++) { x = vec4(dot(c0, x), dot(c1, x), dot(c2, x), dot(c3, x)); vec4 y = abs(x); x /= max(max(max(y.x, y.y), max(y.z, y.w)), 1e-6); }
  x /= max(length(x), 1e-6); float lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = dot(px(i) - m, x); lo = min(lo, t); hi = max(hi, t); }
  vec4 a = clamp(m + x * lo, 0.0, 255.0), b = clamp(m + x * hi, 0.0, 255.0), ka = a, kb = b; float best = 1e9; // then twice with the ends that suit the steps just chosen best (least squares); the best of the three is taken
  for (int n = 0; n < 4; n++) { bool last = n == 3; if (last) { a = ka; b = kb; } float err = fit(a, b); if (last) break; if (err < best) { best = err; ka = a; kb = b; }
    float P = 0.0, Q = 0.0, R = 0.0; vec4 s0 = vec4(0.0), s1 = s0; for (int i = 0; i < 16; i++) { vec4 c = px(i); float f = W4(step4(i)), h = 1.0 - f; P += h * h; Q += f * h; R += f * f; s0 += h * c; s1 += f * c; }
    float D = P * R - Q * Q; if (D > 1e-5) { a = clamp((R * s0 - Q * s1) / D, 0.0, 255.0); b = clamp((P * s1 - Q * s0) / D, 0.0, 255.0); } }
  if ((lo4 & 15u) > 7u) { ivec4 t = q0; q0 = q1; q1 = t; int u = p0; p0 = p1; p1 = u; lo4 = ~lo4; hi4 = ~hi4; } // the first pixel's top bit isn't stored: it has to be 0
  uvec4 r = uvec4(q0), s = uvec4(q1);
  o = uvec4(64u | r.r << 7 | s.r << 14 | r.g << 21 | s.g << 28, s.g >> 4 | r.b << 3 | s.b << 10 | r.a << 17 | s.a << 24 | uint(p0) << 31, uint(p1) | (lo4 & 7u) << 1 | (lo4 & 4294967280u), hi4); // mode, r r g g b b a a (7 each), the two low bits, 3 + 15 x 4 bits of steps
}`, TEST = HEAD + `
uniform sampler2D S2; uniform sampler2DArray A2; uniform int deep;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); int l = (c.y * 16 + c.x) % deep; float e = 0.0; // 65536 pixels from all over it, pressed and not
  for (int i = 0; i < 256; i++) { ivec2 p = (c * 16 + ivec2(i & 15, i >> 4)) * sz / 256; vec4 a = lay < 0 ? enc(texelFetch(S, p, 0)) : enc(texelFetch(A, ivec3(p, l), 0)), d = a - (lay < 0 ? enc(texelFetch(S2, p, 0)) : enc(texelFetch(A2, ivec3(p, l), 0))); if (cut == 1) d.rgb *= a.a / 255.0; e += dot(d, d); }
  o = uvec4(uint(e), 0u, 0u, 0u); }`;

const asked = new WeakMap(), queue = new Map(); // texture -> its render target, if any; texture -> what is known of it (its picture may be let go right after)
export function press(t, cut = false, target = null) { if (t) { if (cut) t.userData.cut = true; asked.set(t, target); queue.set(t, null); } return t; }

export function installPress(THREE, renderer) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_texture_compression_bptc'); if (!ext) return;
  const isPicture = im => (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement) || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap);
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', { configurable: true, set(f) { this._onUpdate = f; }, get() { const k = know(this); if (k) queue.set(this, k); return this._onUpdate; } }); // three reads it when a texture has just gone up
  const bind = gl.bindTexture, del = gl.deleteTexture; // a pressed texture stands in for the one three knows
  gl.bindTexture = function (T, x) { bind.call(gl, T, x && x._pressed || x); }; gl.deleteTexture = function (x) { if (x && x._pressed) { del.call(gl, x._pressed); x._pressed = null; } else del.call(gl, x); };

  let made = null; const make = () => {
    const prog = fs => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[press]', gl.getProgramInfoLog(p)); return null; }
      const U = {}; for (const k of ['S', 'A', 'S2', 'A2', 'lay', 'lvl', 'srgb', 'cut', 'sz', 'deep']) U[k] = gl.getUniformLocation(p, k); gl.useProgram(p); gl.uniform1i(U.S, 0); gl.uniform1i(U.A, 1); gl.uniform1i(U.S2, 2); gl.uniform1i(U.A2, 3); return { p, U }; };
    const a = prog(PACK), b = prog(TEST); return a && b ? { pack: a, test: b, fb: gl.createFramebuffer(), look: gl.createFramebuffer(), vao: gl.createVertexArray(), buf: gl.createBuffer(), back: gl.createBuffer(), rt: null, w: 0, h: 0 } : null; };
  const target = (M, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, M.fb); if (w > M.w || h > M.h) { M.w = Math.max(w, M.w); M.h = Math.max(h, M.h); if (M.rt) del.call(gl, M.rt); M.rt = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); bind.call(gl, gl.TEXTURE_2D, M.rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, M.w, M.h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, M.rt, 0); } gl.viewport(0, 0, w, h); };

  // what is known of a texture that is up: its size there, levels and layers; null: leave it
  const know = t => {
    const im = t.image, mine = asked.has(t); if (!im || t.userData.raw || t.isCompressedTexture || t.isDepthTexture || t.isCubeTexture || t.isData3DTexture || t.isVideoTexture || !(mine || isPicture(im)) || t.magFilter !== THREE.LinearFilter || t.format !== THREE.RGBAFormat || t.type !== THREE.UnsignedByteType) return null;
    let w = im.width, h = im.height; const D = im.depth > 1 || t.isDataArrayTexture ? im.depth : 0, most = renderer.capabilities.maxTextureSize; // (src/lean.js: the limit for the picture just asked for)
    if (!D && !t.isRenderTargetTexture && Math.max(w, h) > most) { const k = most / Math.max(w, h); w = Math.floor(w * k); h = Math.floor(h * k); } if (w % 4 || h % 4 || w * h < SMALL) return null;
    const mip = t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter; return { w, h, D, levels: !mip ? 1 : t.mipmaps && t.mipmaps.length ? t.mipmaps.length : Math.floor(Math.log2(Math.max(w, h))) + 1 };
  };
  const letGo = rt => { const p = rt && renderer.properties.get(rt); if (p && p.__webglFramebuffer) { gl.deleteFramebuffer(p.__webglFramebuffer); p.__webglFramebuffer = null; } }; // a deleted picture stays whole in memory while a framebuffer still has it attached (1 GB of trees)
  let going = null; // pressed, its error on the way back from the card
  const start = (M, t, was, k) => {
    const { w, h, D, levels } = k, T = D ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, u = D ? 1 : 0; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.bindVertexArray(M.vao);
    for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); bind.call(gl, gl.TEXTURE_2D, null); bind.call(gl, gl.TEXTURE_2D_ARRAY, null); gl.bindSampler(i, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, M.look); if (D) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, was, 0, 0); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, was, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, q = n => gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, n), srgb = ok && q(gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING) === gl.SRGB, plain = ok && q(gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE) === 8 && q(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE) === 8;
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); if (!plain) return null;
    const fmt = srgb ? ext.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); bind.call(gl, T, was);
    const keep = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER].map(n => [n, gl.getTexParameter(T, n)]), an = gl.getExtension('EXT_texture_filter_anisotropic'), af = an && gl.getTexParameter(T, an.TEXTURE_MAX_ANISOTROPY_EXT);
    gl.activeTexture(gl.TEXTURE2 + u); bind.call(gl, T, tx); if (D) gl.texStorage3D(T, levels, fmt, w, h, D); else gl.texStorage2D(T, levels, fmt, w, h); for (const [n, v] of keep) gl.texParameteri(T, n, v); if (af > 1) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, af);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    const P = M.pack; gl.useProgram(P.p); gl.uniform1i(P.U.srgb, srgb ? 1 : 0); gl.uniform1i(P.U.cut, t.userData.cut ? 1 : 0);
    for (let l = 0; l < levels; l++) { const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l), bw = Math.ceil(lw / 4), bh = Math.ceil(lh / 4), n = bw * bh * 16; gl.uniform1i(P.U.lvl, l); gl.uniform2i(P.U.sz, lw, lh);
      for (let z = 0; z < (D || 1); z++) { target(M, bw, bh); gl.uniform1i(P.U.lay, D ? z : -1); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, M.buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_COPY); gl.readPixels(0, 0, bw, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // (the blocks never leave the card)
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, M.buf); gl.activeTexture(gl.TEXTURE2 + u); if (D) gl.compressedTexSubImage3D(T, l, 0, 0, z, lw, lh, 1, fmt, n, 0); else gl.compressedTexSubImage2D(T, l, 0, 0, lw, lh, fmt, n, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); } }
    const C = M.test; gl.useProgram(C.p); gl.uniform1i(C.U.srgb, srgb ? 1 : 0); gl.uniform1i(C.U.cut, t.userData.cut ? 1 : 0); gl.uniform2i(C.U.sz, w, h); gl.uniform1i(C.U.lay, D ? 0 : -1); gl.uniform1i(C.U.deep, D || 1); target(M, 16, 16); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, M.back); gl.bufferData(gl.PIXEL_PACK_BUFFER, 4096, gl.STREAM_READ); gl.readPixels(0, 0, 16, 16, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const g = { t, was, tx, srgb, w, h, D, bytes: w * h * (D || 1) * (levels > 1 ? 4 : 3), fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }; gl.flush(); return g;
  };
  const finish = (M, g, wait) => { // false: not back yet
    if (gl.clientWaitSync(g.fence, 0, 0) === gl.TIMEOUT_EXPIRED && !wait) return false; gl.deleteSync(g.fence); const B = new Uint32Array(1024); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, M.back); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, B); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    let e = 0; for (let i = 0; i < 1024; i += 4) e += B[i]; const db = 10 * Math.log10(65025 / Math.max(e / 262144, 1e-4)), good = db >= (g.t.userData.cut ? MIN_DB.cut : g.srgb ? MIN_DB.colour : MIN_DB.data) && renderer.properties.get(g.t).__webglTexture === g.was; // (or thrown away meanwhile)
    if (PRESS.log.length < 2000) PRESS.log.push([+db.toFixed(1), g.srgb ? 'colour' : 'data', g.w + 'x' + g.h + (g.D ? 'x' + g.D : ''), g.t.name || (g.t.image && g.t.image.src || '').slice(-40), good]);
    if (good) { g.was._pressed = g.tx; del.call(gl, g.was); letGo(asked.get(g.t)); PRESS.done++; PRESS.saved += g.bytes; } else { del.call(gl, g.tx); g.was._raw = true; PRESS.kept++; } return true;
  };
  const step = PRESS.step = (n = 1, wait = false) => {
    if ((!queue.size && !going) || renderer.getRenderTarget() || gl.isContextLost()) return; const M = made || (made = make() || false); if (!M) { queue.clear(); return; } let did = 0;
    if (going) { if (!finish(M, going, wait)) return; going = null; did++; }
    for (const [t, known] of queue) { const was = renderer.properties.get(t).__webglTexture; if (!was) { if (!asked.has(t)) queue.delete(t); continue; } // (asked for before it went up: later)
      queue.delete(t); if (was._pressed || was._raw) continue; const k = known || know(t); if (!k) continue; if (going) { finish(M, going, true); going = null; } going = start(M, t, was, k); did++; if (!going) was._raw = true; if (did >= n) break; }
    if (did) { gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 0; i < 5; i++) { gl.activeTexture(gl.TEXTURE0 + i); bind.call(gl, gl.TEXTURE_2D, null); bind.call(gl, gl.TEXTURE_2D_ARRAY, null); } renderer.resetState(); } PRESS.busy = queue.size > 0 || !!going;
  };
  setInterval(() => step(1), 60);
}
