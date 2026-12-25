// Texture memory. A 2048 px scan or aerial photo is 21 MB on the graphics card as plain pixels, and Medium held 2.2 GB
// of them: more than a laptop has to give. Graphics cards read block-compressed textures as they are, at a quarter of
// that and quicker (less to fetch), so once the town is up the big ones are pressed to BC7 in a worker, one at a time
// with a rest between, and swapped in under the same THREE.Texture: no material, uniform or shader knows.
//   pressTextures(THREE, renderer, [tex, ...])     queue them (2D ones with an image); ones it can't do stay as they were
//   PRESS.done / .saved (bytes) / .kept            for the performance overlay and tests
// Only mode 6 of BC7 is used (one line of 16 steps through each 4 x 4 block, with alpha): simple, quick, and very close
// on scans and photos. The worker measures the error of each texture and one that comes out worse than MIN_DB is left alone.
export const PRESS = { done: 0, saved: 0, kept: 0, busy: false };
const MIN_DB = { colour: 36, data: 38 }; // (a rough normal map comes out at 31-34: left as it is)

// ---- in the worker (and in the test): self-contained, it's sent there as text
export function bc7() {
  const W4 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], px = new Float32Array(64), idx = new Uint8Array(16), E0 = new Int32Array(4), E1 = new Int32Array(4), a = new Float32Array(4), b = new Float32Array(4), m = new Float32Array(4), v = new Float32Array(4), w = new Float32Array(4);
  let p0 = 0, p1 = 0, sq = 0;
  const quant = (e, Q) => { // 7 bits a channel and one shared low bit: whichever low bit lands nearer
    let best = 1e9, bp = 0; for (let p = 0; p < 2; p++) { let s = 0; for (let c = 0; c < 4; c++) { const q = Math.max(0, Math.min(127, Math.round((e[c] - p) / 2))), d = q * 2 + p - e[c]; s += d * d; } if (s < best) { best = s; bp = p; } }
    for (let c = 0; c < 4; c++) Q[c] = Math.max(0, Math.min(127, Math.round((e[c] - bp) / 2))); return bp; };
  const fit = () => { // the nearest of the 16 steps for each pixel; the block's squared error
    p0 = quant(a, E0); p1 = quant(b, E1); let len = 0; for (let c = 0; c < 4; c++) { w[c] = E0[c] * 2 + p0; v[c] = E1[c] * 2 + p1 - w[c]; len += v[c] * v[c]; }
    let err = 0; for (let i = 0; i < 16; i++) { const o = i * 4; let t = len ? ((px[o] - w[0]) * v[0] + (px[o + 1] - w[1]) * v[1] + (px[o + 2] - w[2]) * v[2] + (px[o + 3] - w[3]) * v[3]) / len : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const k = Math.round(t * 15), f = W4[k] / 64; idx[i] = k; for (let c = 0; c < 4; c++) { const d = w[c] + v[c] * f - px[o + c]; err += d * d; } }
    return err; };
  function block(out, at) {
    m[0] = m[1] = m[2] = m[3] = 0; for (let i = 0; i < 64; i++) m[i & 3] += px[i]; for (let c = 0; c < 4; c++) m[c] /= 16;
    let c00 = 0, c01 = 0, c02 = 0, c03 = 0, c11 = 0, c12 = 0, c13 = 0, c22 = 0, c23 = 0, c33 = 0;
    for (let i = 0; i < 64; i += 4) { const r = px[i] - m[0], g = px[i + 1] - m[1], l = px[i + 2] - m[2], h = px[i + 3] - m[3]; c00 += r * r; c01 += r * g; c02 += r * l; c03 += r * h; c11 += g * g; c12 += g * l; c13 += g * h; c22 += l * l; c23 += l * h; c33 += h * h; }
    let x = c00 + 1e-3, y = c01 + (c11 > c00 ? c11 : 0), z = c02 + (c22 > c00 ? c22 : 0), h = c03 + (c33 > c00 ? c33 : 0);
    for (let k = 0; k < 5; k++) { const X = c00 * x + c01 * y + c02 * z + c03 * h, Y = c01 * x + c11 * y + c12 * z + c13 * h, Z = c02 * x + c12 * y + c22 * z + c23 * h, H = c03 * x + c13 * y + c23 * z + c33 * h, s = Math.max(Math.abs(X), Math.abs(Y), Math.abs(Z), Math.abs(H)) || 1; x = X / s; y = Y / s; z = Z / s; h = H / s; }
    const L = Math.sqrt(x * x + y * y + z * z + h * h) || 1; x /= L; y /= L; z /= L; h /= L; let lo = 1e9, hi = -1e9;
    for (let i = 0; i < 64; i += 4) { const t = (px[i] - m[0]) * x + (px[i + 1] - m[1]) * y + (px[i + 2] - m[2]) * z + (px[i + 3] - m[3]) * h; if (t < lo) lo = t; if (t > hi) hi = t; }
    a[0] = m[0] + x * lo; a[1] = m[1] + y * lo; a[2] = m[2] + z * lo; a[3] = m[3] + h * lo; b[0] = m[0] + x * hi; b[1] = m[1] + y * hi; b[2] = m[2] + z * hi; b[3] = m[3] + h * hi;
    let err = fit();
    if (err > 8) { // once more, with the ends that suit the steps just chosen best (least squares)
      let A = 0, B = 0, C = 0; const s0 = [0, 0, 0, 0], s1 = [0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const f = W4[idx[i]] / 64, g = 1 - f; A += g * g; B += f * g; C += f * f; for (let c = 0; c < 4; c++) { s0[c] += g * px[i * 4 + c]; s1[c] += f * px[i * 4 + c]; } }
      const D = A * C - B * B; if (D > 1e-6) { const a0 = a.slice(), b0 = b.slice(); for (let c = 0; c < 4; c++) { a[c] = Math.max(0, Math.min(255, (C * s0[c] - B * s1[c]) / D)); b[c] = Math.max(0, Math.min(255, (A * s1[c] - B * s0[c]) / D)); } const e2 = fit(); if (e2 > err) { a.set(a0); b.set(b0); err = fit(); } else err = e2; }
    }
    sq += err;
    let P0 = p0, P1 = p1, S = E0, T = E1, flip = 0; if (idx[0] > 7) { S = E1; T = E0; P0 = p1; P1 = p0; flip = 15; } // the first pixel's top bit isn't stored: it has to be 0
    // 128 bits: mode (7), r r g g b b a a (7 each), the two low bits, then 3 + 15 x 4 bits of steps
    let lo32 = 64, n = 7, o = at; const put = (val, k) => { for (let q = 0; q < k; q++) { if ((val >> q) & 1) lo32 |= 1 << (n & 7); if ((++n & 7) === 0) { out[o++] = lo32; lo32 = 0; } } };
    for (let c = 0; c < 4; c++) { put(S[c], 7); put(T[c], 7); } put(P0, 1); put(P1, 1); put(idx[0] ^ flip, 3); for (let i = 1; i < 16; i++) put(idx[i] ^ flip, 4);
  }
  function level(d, W, H) { // RGBA bytes -> blocks
    const bw = Math.max(1, Math.ceil(W / 4)), bh = Math.max(1, Math.ceil(H / 4)), out = new Uint8Array(bw * bh * 16);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      for (let j = 0; j < 4; j++) { const y = Math.min(H - 1, by * 4 + j) * W; for (let i = 0; i < 4; i++) { const s = (y + Math.min(W - 1, bx * 4 + i)) * 4, t = (j * 4 + i) * 4; px[t] = d[s]; px[t + 1] = d[s + 1]; px[t + 2] = d[s + 2]; px[t + 3] = d[s + 3]; } }
      block(out, (by * bw + bx) * 16); }
    return out; }
  const L8 = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }), G8 = new Uint8Array(4097).map((_, i) => { const c = i / 4096; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); });
  function half(d, W, H, srgb) { // the next mip, averaged in linear light for a colour (as the card does it)
    const w2 = Math.max(1, W >> 1), h2 = Math.max(1, H >> 1), o = new Uint8ClampedArray(w2 * h2 * 4);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const x0 = Math.min(W - 1, x * 2), x1 = Math.min(W - 1, x * 2 + 1), y0 = Math.min(H - 1, y * 2) * W, y1 = Math.min(H - 1, y * 2 + 1) * W, A = (y0 + x0) * 4, B = (y0 + x1) * 4, C = (y1 + x0) * 4, D = (y1 + x1) * 4, t = (y * w2 + x) * 4;
      for (let c = 0; c < 4; c++) o[t + c] = srgb && c < 3 ? G8[Math.round((L8[d[A + c]] + L8[d[B + c]] + L8[d[C + c]] + L8[d[D + c]]) * 1024)] : (d[A + c] + d[B + c] + d[C + c] + d[D + c] + 2) >> 2; }
    return o; }
  return { level, half, press(d, W, H, srgb) { // every level down to 1 x 1, and how close the first came out (dB)
    const out = []; let db = 0; for (let w = W, h = H, k = 0; ; k++) { sq = 0; out.push({ w, h, d: level(d, w, h) }); if (!k) db = 10 * Math.log10(255 * 255 * 4 * w * h / Math.max(sq, 1e-9)); if (w === 1 && h === 1) break; d = half(d, w, h, srgb); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    return { mips: out, db }; } };
}
function work() { // the worker's own few lines
  const K = bc7(); onmessage = async e => { const { id, im, srgb } = e.data;
    try { const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(im, 0, 0); im.close(); const W = c.width, H = c.height, r = K.press(g.getImageData(0, 0, W, H).data, W, H, srgb); postMessage({ id, ...r }, r.mips.map(m => m.d.buffer)); }
    catch (err) { postMessage({ id, error: String(err) }); } };
}

// ---- on the page
let W = null, seq = 0; const wait = new Map(), Q = [];
function worker() {
  if (W !== null) return W;
  try { W = new Worker(URL.createObjectURL(new Blob([`${bc7.toString()}\n(${work.toString()})();`], { type: 'text/javascript' }))); W.onmessage = e => { const f = wait.get(e.data.id); wait.delete(e.data.id); if (f) f(e.data); }; W.onerror = () => { for (const f of wait.values()) f({ error: 'worker' }); wait.clear(); W = false; }; }
  catch (e) { W = false; }
  return W;
}
export function pressTextures(THREE, renderer, list) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_texture_compression_bptc'); if (!ext || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return;
  for (const t of list) if (t && t.isTexture && !t.isDataTexture && !t.isCompressedTexture && !Q.includes(t) && t.image && t.image.width * t.image.height >= 1024 * 1024) Q.push(t);
  if (!running && Q.length) run(THREE, renderer, gl, ext);
}
let running = false;
async function run(THREE, renderer, gl, ext) {
  running = PRESS.busy = true; const rest = ms => new Promise(r => setTimeout(r, ms));
  while (Q.length) {
    const t = Q.shift(), P = renderer.properties.get(t), was = P.__webglTexture, im = t.image; if (!was || !im || !worker()) { if (!was && im && W !== false && (t._wait = (t._wait || 0) + 1) < 60) { Q.push(t); if (!Q.some(q => renderer.properties.get(q).__webglTexture)) { PRESS.busy = false; await rest(4000); PRESS.busy = true; } } continue; } // not on the card yet: later
    const srgb = t.colorSpace === THREE.SRGBColorSpace; let bmp; try { bmp = await createImageBitmap(im, { imageOrientation: t.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { continue; }
    const id = ++seq, r = await new Promise(res => { wait.set(id, res); W.postMessage({ id, im: bmp, srgb }, [bmp]); });
    if (r.error || r.db < (srgb ? MIN_DB.colour : MIN_DB.data) || P.__webglTexture !== was || t.image !== im) { PRESS.kept++; continue; } // (thrown away or changed meanwhile)
    const tx = gl.createTexture(), fmt = srgb ? ext.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, st = renderer.state, S = r.mips, wrap = w => w === THREE.RepeatWrapping ? gl.REPEAT : w === THREE.MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    st.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, S.length, fmt, S[0].w, S[0].h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap(t.wrapS)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap(t.wrapT)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    { const an = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (an && t.anisotropy > 1) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(t.anisotropy, renderer.capabilities.getMaxAnisotropy())); }
    let sent = 0; for (let k = 0; k < S.length; k++) { st.bindTexture(gl.TEXTURE_2D, tx); gl.compressedTexSubImage2D(gl.TEXTURE_2D, k, 0, 0, S[k].w, S[k].h, fmt, S[k].d); st.unbindTexture(); sent += S[k].d.length; if (sent > 1e6) { sent = 0; await rest(16); } } // a megabyte or so a frame
    if (P.__webglTexture !== was) { gl.deleteTexture(tx); continue; }
    P.__webglTexture = tx; gl.deleteTexture(was); PRESS.done++; PRESS.saved += im.width * im.height * 4 * (1.333 - 0.333);
    await rest(400);
  }
  running = PRESS.busy = false;
}
