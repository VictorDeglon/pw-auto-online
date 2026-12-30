// Fewer triangles, same look (called by scans.py): node scans.mjs IN.bin OUT.bin, with the simplifier the repo carries.
// IN: int32 [vertices, attributes, indices, levels], int32 target indices per level, float32 positions, attributes, weights, uint32 indices. OUT: per level int32 count, uint32 indices.
import { readFileSync, writeFileSync } from 'fs';
import { MeshoptSimplifier as S } from '../../../../vendor/meshopt_simplifier.mjs'; await S.ready;
const b = readFileSync(process.argv[2]), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, na, ni, nl] = new Int32Array(buf, 0, 4); let o = 16;
const take = (T, n) => { const a = new T(buf, o, n); o += n * 4; return a; };
const want = take(Int32Array, nl), P = take(Float32Array, nv * 3), A = take(Float32Array, nv * na), w = Array.from(take(Float32Array, na)), I = take(Uint32Array, ni), out = [];
for (const t of want) {
  let r = I; const less = (r, ...f) => r.length > t * 1.03 ? S.simplifyWithAttributes(r, P, 3, A, na, w, null, t, 1, f)[0] : r;
  r = less(less(r, 'Prune'), 'Prune', 'Permissive');                                   // across texture seams only for what is still too many
  if (r.length < t * .75 && ni > t) r = less(less(I), 'Permissive');                   // Prune took whole legs and rails: without it then
  out.push(Buffer.from(Int32Array.of(r.length).buffer), Buffer.from(r.buffer, r.byteOffset, r.byteLength));
}
writeFileSync(process.argv[3], Buffer.concat(out));
