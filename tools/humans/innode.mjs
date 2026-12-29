// The game's people in Node: what src/humans.js asks of a page to load a model (its pictures come as blobs). Used by persongl.mjs and tools/world/roomgl.mjs --staffed.
//   const humans = await peopleInNode(S, say)   S: softshot.mjs's studio()   -> src/humans.js, ready for loadHumans()
import { join } from 'node:path'; import { createRequire } from 'node:module';
export async function peopleInNode(S, say = console.log) {
  const C = createRequire(join(S.home, 'x.js'))('@napi-rs/canvas'); globalThis.ImageData ??= C.ImageData; globalThis.ProgressEvent ??= class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
  // a model's pictures, as the page's <img> has them
  { const blobs = new Map(), net = globalThis.fetch, P = S.THREE.TextureLoader.prototype, file = P.load; let n = 0; URL.createObjectURL = b => { const u = 'blob:' + ++n; blobs.set(u, b); return u; }; URL.revokeObjectURL = u => blobs.delete(u); globalThis.fetch = (q, o) => net(String(q.url || q).replace(/[?#].*$/, ''), o); globalThis.Request = class { constructor(u) { this.url = String(u.url || u); } };
  P.load = function (u, ok, a, bad) { const b = blobs.get(u); if (!b) return file.call(this, u, ok, a, bad); const t = new S.THREE.Texture(); b.arrayBuffer().then(d => C.loadImage(Buffer.from(d))).then(i => { const c = C.createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); t.image = c; t.needsUpdate = true; ok && ok(t); }).catch(e => { say('picture', e.message); bad && bad(e); }); return t; };
  globalThis.Image = class { set src(v) { this.width = this.height = 1; setTimeout(() => this.onload && this.onload(), 0); } }; } // (asked only whether it knows WebP)
  return S.game('src/humans.js');
}
