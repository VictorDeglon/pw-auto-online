// What the page and the graphics card keep. A Mac with 8 GB ran out of memory loading 0.16.0 (the graphics process alone
// reached 5 GB), and what didn't fit wasn't drawn: the ground first. Three things here, all of them seen in tools/perf/census.js:
//   capPictures(THREE, renderer, px)   a picture over px a side goes to the card smaller (three shrinks what is over the card's own
//                                      limit; the limit it is told is px for pictures, at least 2048 for canvases, which have the lettering). A
//                                      texture with userData.whole is left alone, one with userData.px may be that large. renderer.capabilities.maxSheet: the card's true limit
//   leanLoader(THREE, gltfLoader)      a model's pictures as <img>: the browser keeps the file and lets its pixels go, where an
//                                      ImageBitmap held them for good (330 MB)
//   dropPixels(texture)                a data texture nothing reads again: its bytes go once they are on the card
//   packCanvas(renderer, texture)      a canvas drawn once: kept as a PNG instead of its pixels (64 MB for a sheet of 4096)
//   leanArrays(THREE, renderer)        a shape that hasn't changed for 10 s after going to the card: the page's copy goes (it was held
//                                      twice, hundreds of MB). Whoever reads attribute.array later gets it back from the card, and it stays then
//   idle(busy, stop)                  call what it returns at every use of a worker: 10 s after the last one it is stopped (each kept
//                                      what its biggest job needed for good, inside the page's own process)
// A lost context can't be refilled from what was dropped: the page is loaded again then (index.html, webglcontextlost).
export function capPictures(THREE, renderer, px) {
  const C = renderer.capabilities, real = C.maxSheet = C.maxTextureSize; if (!px || px >= real) return; let limit = real;
  const d = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'image'); // three asks for the picture, then for the limit: the first says which limit it is
  Object.defineProperty(THREE.Texture.prototype, 'image', { configurable: true, set: d.set, get() { const im = this.source.data; limit = real;
    if (im && !this.userData.whole) { if ((typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement) || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap)) limit = Math.max(px, this.userData.px || 0); else if (typeof HTMLCanvasElement !== 'undefined' && im instanceof HTMLCanvasElement) limit = Math.max(2048, px * 2); } return im; } });
  Object.defineProperty(C, 'maxTextureSize', { configurable: true, get: () => limit });
}
export function leanLoader(THREE, loader, px = 0) { // px: these pictures may be that large (people's: their faces come close)
  loader.register(parser => { const T = new THREE.TextureLoader(parser.options.manager); T.setCrossOrigin(parser.options.crossOrigin); T.setRequestHeader(parser.options.requestHeader); if (px) { const load = T.load; T.load = (u, ok, ...r) => load.call(T, u, t => { t.userData.px = px; ok && ok(t); }, ...r); } parser.textureLoader = T; return { name: 'lean_pictures' }; }); return loader;
}
export function idle(busy, stop, ms = 10000) { let t = 0; const go = () => { if (busy()) t = setTimeout(go, ms); else stop(); }; return () => { clearTimeout(t); t = setTimeout(go, ms); }; }
export function leanArrays(THREE, renderer, { wait = 10000, least = 8192 } = {}) { // call before any geometry is made
  const gl = renderer.getContext(), P = THREE.BufferAttribute.prototype, ours = new WeakSet(), gone = new WeakSet(), L = []; let last = null;
  if (!gl.getBufferSubData || typeof WeakRef === 'undefined') return;
  const back = t => { const { buf, C, o, n, ref } = t._card, B = ref.deref(); let a; // (somebody still holds the array: that one, with what they wrote in it)
    if (B) a = new C(B, o, n); else { a = new C(n); gl.bindBuffer(gl.COPY_READ_BUFFER, buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, a); gl.bindBuffer(gl.COPY_READ_BUFFER, null); LEAN.back++; }
    t._card = null; t._a = a; t._stay = true; ours.delete(buf); return a; };
  Object.defineProperty(P, 'array', { configurable: true, get() { return this._card ? back(this) : this._a; }, set(v) { this._a = v; this._card = null; } });
  const mk = gl.createBuffer.bind(gl), del = gl.deleteBuffer.bind(gl);
  gl.createBuffer = () => (last = mk()); gl.deleteBuffer = b => { if (b && ours.has(b)) return; if (b) gone.add(b); del(b); }; // (ours: the only copy left; it goes with its attribute, or serves when that is drawn again)
  P.onUploadCallback = function () { const b = this._buf && !gone.has(this._buf) ? this._buf : last; this._buf = b; /* (three calls this for a changed shape too, when no buffer is made: then it is still in its own, not in the last one made) */ if (!this._stay && this.usage === THREE.StaticDrawUsage && this._a && this._a.byteLength >= least) L.push([this, this.version, b, performance.now()]); }; // (an attribute with its own onUpload looks after itself)
  setInterval(() => { const now = performance.now(); while (L.length && now - L[0][3] > wait) { const [t, v, buf] = L.shift(), a = t._a; if (!a || t._card || t._stay || t.version !== v || gone.has(buf)) continue;
    t._card = { buf, C: a.constructor, o: a.byteOffset, n: a.length, ref: new WeakRef(a.buffer) }; t._a = null; ours.add(buf); LEAN.freed += a.byteLength; } }, 1000);
}
export function dropPixels(t) { const f = t.onUpdate; t.onUpdate = function (x) { if (f) f.call(this, x); t.onUpdate = null; if (t.image && t.image.data) t.image.data = null; }; return t; }
export async function packCanvas(renderer, t) {
  const c = t && t.image; if (!c || !c.toBlob || c.width * c.height < 1e6) return 0; const P = renderer.properties.get(t); if (P.__version !== t.version) return 0; // (not on the card yet)
  const v = t.version, b = await new Promise(ok => c.toBlob(ok, 'image/png')); if (!b || t.version !== v) return 0; // (drawn on meanwhile)
  const im = new Image(), n = c.width * c.height * 4; im.src = URL.createObjectURL(b); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; }); URL.revokeObjectURL(im.src); if (t.version !== v) return 0;
  t.source.data = im; c.width = c.height = 1; return n;
}
export const LEAN = { freed: 0, back: 0, sheets: 1, near: 1, walls: 512, ground: 1 }; // (GFX.lean, src/gfx.js) the plants' far sheets, the near plants' leaf arrays, the walls' and the ground's layers
