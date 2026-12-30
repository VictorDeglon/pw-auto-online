// Fewer triangles, same look (called by scans.py): node scans.mjs IN.bin OUT.bin, with the simplifier the repo carries.
// IN: int32 [vertices, attributes, indices, levels], int32 target indices per level, float32 positions, attributes, weights, uint32 indices, uint8 locks. OUT: per level int32 count, uint32 indices.
import { readFileSync, writeFileSync } from 'fs';
import { MeshoptSimplifier as S } from '../../../../vendor/meshopt_simplifier.mjs'; await S.ready;
const b = readFileSync(process.argv[2]), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, na, ni, nl] = new Int32Array(buf, 0, 4); let o = 16;
const take = (T, n) => { const a = new T(buf, o, n); o += n * 4; return a; };
const want = take(Int32Array, nl), P = take(Float32Array, nv * 3), A = take(Float32Array, nv * na), w = Array.from(take(Float32Array, na)), I = take(Uint32Array, ni), L = new Uint8Array(buf, o, nv), out = [];
for (const t of want) {
  let r = I;                                                                          // the gentlest way that gets there: a little error before a lot; whole seams and pieces before smeared seams and lost pieces
  if (ni > t) search: for (const e of [.003, .008, .016, .03, .06, .12, 1]) for (const f of [[], ['Prune'], ['Prune', 'Permissive']]) {
    const q = S.simplifyWithAttributes(I, P, 3, A, na, w, L, t, e, f)[0]; if (q.length < r.length && q.length > t * .6) r = q; if (r.length <= t * 1.03) break search;   // far below: whole parts went, not that
  }
  out.push(Buffer.from(Int32Array.of(r.length).buffer), Buffer.from(r.buffer, r.byteOffset, r.byteLength));
}
writeFileSync(process.argv[3], Buffer.concat(out));
