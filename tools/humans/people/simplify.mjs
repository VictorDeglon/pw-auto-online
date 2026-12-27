// Fewer triangles, same look: node simplify.mjs IN.bin OUT.bin  (called by game.py; meshoptimizer, MIT, from $PEOPLE_NODE/node_modules)
// IN: int32 [vertices, attributes, indices, target indices, 1e6 * error], float32 positions, float32 attributes, float32 weights, uint32 indices, uint8 locks. OUT: uint32 indices.
import { readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
const { MeshoptSimplifier: S } = await import((process.env.PEOPLE_NODE || homedir() + '/pw-characters/node') + '/node_modules/meshoptimizer/index.js'); await S.ready;
const b = readFileSync(process.argv[2]), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, na, ni, target, err] = new Int32Array(buf, 0, 5); let o = 20;
const f = n => { const a = new Float32Array(buf, o, n); o += n * 4; return a; }, P = f(nv * 3), A = f(nv * na), W = f(na), I = new Uint32Array(buf, o, ni); o += ni * 4; const L = new Uint8Array(buf, o, nv);
const [out, e] = S.simplifyWithAttributes(I, P, 3, A, na, Array.from(W), L, target, err / 1e6, []); writeFileSync(process.argv[3], Buffer.from(out.buffer, out.byteOffset, out.byteLength)); console.log(ni / 3, '->', out.length / 3, 'error', e.toFixed(5));
