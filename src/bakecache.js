// The slow, deterministic results of a load (the land fitted under every street, the terraces of the graded lots, which
// trees pass the cleanup). They are worked out once for a release and shipped with it (assets/bake/, made by
// tools/bake/bake.mjs): working them out took a minute of a player's first visit. What isn't there (a page served from
// localhost, where the code may have changed since; ?bake uses them there too) is worked out as before and kept on the
// player's computer (IndexedDB) for the next visit. Such a copy is keyed by the game version and the map data it came
// from, so an update recomputes it once; ?nocache ignores the store (testing). Anything that fails (private mode, a
// full disk) just means computing it.
//   const v = await bakeGet(key)        a shipped or stored value, or null
//   bakePut(key, value)                 store one (typed arrays and plain objects of them), dropping older versions
//   bakeKey(name, ...parts)             `${name}|${version}|${parts}`
//   packValue(v) / unpackValue(bytes)   one value as bytes: JSON with its typed arrays behind it (bake.mjs)
// A stale bake would put last week's hills under today's streets, so nothing is shipped without a fresh one:
// tools/bake/stamp.mjs signs the files it depends on, and tools/site-deploy.cjs won't send a site whose stamp differs.
import { VERSION } from './version.js';
const DB = 'pw-auto-online-bake', ST = 'bake', OFF = /[?&]nocache\b/.test(location.search), LOCAL = /^(localhost|127\.|\[::1\])/.test(location.hostname);
const SHIP = /[?&]bake\b/.test(location.search) || (!LOCAL && !OFF) ? fetch('assets/bake/index.json').then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null);
const KINDS = { f4: Float32Array, f8: Float64Array, u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array }, kindOf = v => Object.keys(KINDS).find(k => v instanceof KINDS[k]);
export function packValue(v) {
  const bin = []; let at = 0; const J = JSON.stringify(v, (k, x) => { if (!ArrayBuffer.isView(x)) return x; const pad = (8 - at % 8) % 8; if (pad) { bin.push(new Uint8Array(pad)); at += pad; } const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength), r = { $: kindOf(x), o: at, n: x.length }; bin.push(b); at += b.length; return r; });
  const h = new TextEncoder().encode(J), o = Math.ceil((8 + h.length) / 8) * 8, out = new Uint8Array(o + at); new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 8); let p = o; for (const b of bin) { out.set(b, p); p += b.length; } return out;
}
export function unpackValue(buf) { const n = new DataView(buf).getUint32(0, true), o = Math.ceil((8 + n) / 8) * 8; return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)), (k, x) => x && x.$ && KINDS[x.$] ? new KINDS[x.$](buf, o + x.o, x.n) : x); }
let dbp = null;
function open() {
  if (OFF || typeof indexedDB === 'undefined') return Promise.resolve(null);
  return dbp || (dbp = new Promise(res => {
    try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); }
    catch (e) { res(null); }
  }));
}
export function bakeKey(name, ...parts) { return `${name}|${VERSION.n}|${parts.join(',')}`; }
async function shipped(key) {
  const X = await SHIP, name = key.split('|')[0], e = X && X.files && X.files[name]; if (!e || e.parts !== key.split('|').slice(2).join('|')) return null; // (made for other data: not used)
  try { const r = await fetch('assets/bake/' + e.file); if (!r.ok) return null; const v = unpackValue(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); console.info('[bake]', name, 'came with the game'); return v; }
  catch (err) { console.warn('[bake]', name, err); return null; }
}
export async function bakeGet(key) {
  const s = await shipped(key); if (s) return s;
  const db = await open(); if (!db) return null;
  return new Promise(res => { try { const q = db.transaction(ST).objectStore(ST).get(key); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); } catch (e) { res(null); } });
}
export async function bakePut(key, value) {
  if (window.__BAKE) window.__BAKE.set(key, value); // (tools/bake/bake.mjs)
  const db = await open(); if (!db) return;
  try {
    const name = key.split('|')[0], tx = db.transaction(ST, 'readwrite'), st = tx.objectStore(ST);
    const ks = st.getAllKeys(); ks.onsuccess = () => { for (const k of ks.result) if (String(k).split('|')[0] === name && k !== key) st.delete(k); }; // an older version's copy goes
    st.put(value, key);
  } catch (e) { }
}
