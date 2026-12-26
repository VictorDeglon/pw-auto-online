// The lamps that aren't street lamps or on a house: goosenecks over the shop signs, the school's door lamps, the floodlights round its fields. Every one is the
// whole thing up close (src/world/lampwork.js) and a light copy of the same outline farther off; both burn, flicker and stay dark by the same rule (blocks.js LAMP_ON).
//   const F = createLampField(THREE, scene, { wear, night, time })
//   F.add(kind, [[x, y, z, nx, nz], ...])     kind: sign, jelly, pack, flood; (nx, nz) the way out of the wall, or over the field (call it any time)
//   F.add(kind, list, tag), F.drop(tag)       (tag: whose they are, so they come down with its wall)
//   F.around(x, z)                            once a frame: looked up again when you have moved a few metres
//   F.pitch(corners, height)                  a field its floodlights reach: [[x, z] x 4], height(x, z); the grass and the lines show in their light
import { lampBlocks, farLamps } from './lampwork.js';
import { blockMaterial } from './blocks.js';
const KINDS = { sign: { near: 26, cap: 40, far: 330, most: 420 }, jelly: { near: 20, cap: 28, far: 150, most: 160 }, pack: { near: 26, cap: 24, far: 220, most: 160 }, flood: { near: 46, cap: 20, far: 1600, most: 400 } }, CELL = 48;

export function createLampField(THREE, scene, { wear, night, time = { value: 0 } }) {
  const mat = blockMaterial(wear, night, time), near = lampBlocks(), far = farLamps(), S = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); let was = [1e9, 1e9], stale = false;
  const mesh = (g, n, name, cast) => { const m = new THREE.InstancedMesh(g, mat, n); m.name = 'lampfield:' + name; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const kind = k => S[k] || (S[k] = { ...KINDS[k], cells: new Map(), n: 0, A: mesh(near[k], KINDS[k].cap, k, false), B: mesh(far[k], KINDS[k].most, k + ':far', false) }), key = (i, j) => i * 4096 + j;
  const pitches = []; let pm = null;
  return {
    get count() { let n = 0; for (const k in S) n += S[k].n; return n; }, kinds: S,
    add(k, L, tag = null) { const K = kind(k); for (const [x, y, z, nx, nz] of L) { const c = key(Math.floor(x / CELL), Math.floor(z / CELL)); let a = K.cells.get(c); if (!a) K.cells.set(c, a = []); a.push([x, y, z, Math.atan2(nx, nz), 0, tag]); K.n++; } stale = true; },
    drop(tag) { for (const k in S) for (const [c, a] of S[k].cells) { const b = a.filter(e => e[5] !== tag); if (b.length !== a.length) { S[k].n -= a.length - b.length; if (b.length) S[k].cells.set(c, b); else S[k].cells.delete(c); stale = true; } } },
    around(x, z) { if (!stale && Math.hypot(x - was[0], z - was[1]) < 6) return; was = [x, z]; stale = false; for (const k in S) { const K = S[k], L = [], n = Math.ceil(K.far / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), take = a => { for (const e of a) { const d = e[4] = Math.hypot(e[0] - x, e[2] - z); if (d < K.far) L.push(e); } }; if ((2 * n + 1) ** 2 > K.cells.size) for (const a of K.cells.values()) take(a); else for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { const a = K.cells.get(key(i, j)); if (a) take(a); }
      L.sort((a, b) => a[4] - b[4]); let a = 0, b = 0; for (const e of L) { m4.compose(p.set(e[0], e[1], e[2]), q.setFromAxisAngle(up, e[3]), one); if (e[4] < K.near && a < K.cap) K.A.setMatrixAt(a++, m4); else if (b < K.most) K.B.setMatrixAt(b++, m4); else break; } for (const [m, c] of [[K.A, a], [K.B, b]]) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; } } },
    pitch(C, height, lamps) { // the light multiplies what's drawn there already, so a blade of grass or a chalk line stays what it is, only lit
      if (!pm) pm = new THREE.ShaderMaterial({ name: 'floodlit', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uKN: night }, vertexShader: 'attribute float aL; varying float vL; void main() { vL = aL; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uKN; varying float vL; void main() { gl_FragColor = vec4(vec3(0.92, 0.97, 1.0) * vL * 15.0 * smoothstep(0.12, 0.5, uKN), 1.0); }' });
      const nu = 20, nv = 28, P = [], A = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, mix = k => (C[0][k] * (1 - s) + C[1][k] * s) * (1 - t) + (C[3][k] * (1 - s) + C[2][k] * s) * t, x = mix(0), z = mix(1); let l = 0; for (const e of lamps) { const d2 = (e[0] - x) ** 2 + (e[2] - z) ** 2; l += 900 / (900 + d2) * 0.085; } const e = Math.min(s, 1 - s, t, 1 - t) / 0.16; P.push(x, height(x, z) + 0.05, z); A.push(Math.min(1.15, l) * Math.min(1, e) ** 1.5); if (i < nu && j < nv) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); const m = new THREE.Mesh(g, pm); pm.side = THREE.DoubleSide; m.name = 'lampfield:pitch'; m.renderOrder = 2; scene.add(m); pitches.push(m); },
    day(n) { const on = n > 0.12; for (const m of pitches) m.visible = on; },

  };
}
