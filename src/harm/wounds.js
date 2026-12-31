// Holes in people, and the blood that soaks out of them. They are worked out in the skin's own shader, in the body's resting pose, so they stay where the round went in however the body moves,
// follow every fold, sit on skin, shirt and jacket alike, and end sharp from close by. The same shader draws a body nobody has touched (it asks one number first), so the first shot compiles nothing.
//   const W = createWounds({ THREE, clock: () => seconds })
//   W.ready(rig)                                 its materials learn to show wounds: before it is first drawn (once for each kind of person)
//   W.add(rig, { x, y, z, dx, dy, dz, bone, size, soak, torn })   where a round touches it, which way it goes; size: the hole's radius; soak: how far the blood spreads; torn: 0 a clean hole .. 1 where it comes out
//   W.cut(rig, limb, chunk)                      'head' 'armL' 'armR' 'legL' 'legR': gone from the body (or, chunk: all gone but that)
//   W.heat(rig, k)                               0..1: the zones in colour, red where a hit kills, yellow where it injures (zones.js)
//   W.tick()  once a frame, after the bodies are posed (a jacket's holes ride on its cloth)     W.clean(rig)  healed      W.free(rig)  gone for good
import { zoneBones } from './zones.js';
const N = 8, CUTS = 4;
const PARS = `varying vec3 vWb; uniform int uWn; uniform float uWt, uWh; uniform vec4 uWa[${N}], uWd[${N}], uWg[${N}], uWz[3];
#ifdef WOUND_CUT
uniform int uCn; uniform vec4 uCa[${CUTS}], uCd[${CUTS}]; uniform vec3 uCf; // (uCf: the way they face, at rest)
#endif
float wdH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float wdN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(wdH(i), wdH(i + vec3(1, 0, 0)), f.x), mix(wdH(i + vec3(0, 1, 0)), wdH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wdH(i + vec3(0, 0, 1)), wdH(i + vec3(1, 0, 1)), f.x), mix(wdH(i + vec3(0, 1, 1)), wdH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void wounds(inout vec3 c, inout float rough) {
  float fine = wdN(vWb * 260.0), mid = wdN(vWb * 70.0), wide = wdN(vWb * 21.0), wet = 0.0, dry = 0.0, open = 0.0, deep = 0.0;
  for (int i = 0; i < ${N}; i++) { if (i >= uWn) break; vec3 q = vWb - uWa[i].xyz; float R = uWa[i].w, reach = uWg[i].w, age = max(0.0, uWt - uWd[i].w); if (dot(q, q) > 0.36) continue;
    vec3 d = uWd[i].xyz, G = uWg[i].xyz; float dep = dot(q, d); if (abs(dep) > 0.11) continue; vec3 flat3 = q - d * dep; float rad = length(flat3), near1 = 1.0 - smoothstep(0.06, 0.11, abs(dep));
    float r1 = rad + (fine - 0.5) * R * 0.55 + (mid - 0.5) * R * 0.7; deep = max(deep, near1 * (1.0 - smoothstep(R * 0.62, R * 0.95, r1))); open = max(open, near1 * (1.0 - smoothstep(R * 1.05, R * 1.75, r1)));
    float g = R * 1.6 + reach * (1.0 - exp(-age / 7.0)), s = 1.0 - smoothstep(g * 0.62, g, rad + (wide - 0.5) * g * 0.75 + (mid - 0.5) * g * 0.3); // it creeps through the cloth, fast at first
    float down = dot(flat3, G), across = length(flat3 - G * down), L = reach * 3.2 * (1.0 - exp(-age / 5.0)); for (float k = 0.0; k < 2.0; k++) { float w = wdH(vec3(float(i), k, 7.0)), off = (w - 0.5) * R * 2.2, ll = L * (0.5 + 0.7 * w); vec3 side3 = cross(d, G); float x = dot(flat3, side3) - off - (wdN(vec3(down * 24.0, w * 40.0, float(i))) - 0.5) * 0.014; // and runs down in a thread or two
      s = max(s, step(0.0, down) * (1.0 - smoothstep(ll * 0.86, ll, down)) * (1.0 - smoothstep(0.0028 + 0.002 * mid, 0.0062, abs(x)))); }
    wet = max(wet, near1 * s); dry = max(dry, near1 * s * smoothstep(50.0, 240.0, age)); }
  float k = clamp(wet, 0.0, 1.0); vec3 red = mix(vec3(0.062, 0.0026, 0.0022), vec3(0.046, 0.0125, 0.0075), clamp(dry / max(k, 1e-3), 0.0, 1.0)); // fresh, then brown
  c = mix(c, c * vec3(0.17, 0.014, 0.01) + red * (0.6 + 0.5 * fine) * (0.8 + 0.4 * wide) * (1.0 + 0.9 * (1.0 - smoothstep(0.015, 0.09, dot(c, vec3(0.33))))) /* (on black cloth it was as good as black) */, k * 0.95); c = mix(c, vec3(0.13, 0.008, 0.006) * (0.55 + 0.8 * fine), open * 0.9); c = mix(c, vec3(0.012, 0.0012, 0.001), deep);
  rough = mix(rough, mix(0.24, 0.74, clamp(dry / max(k, 1e-3), 0.0, 1.0)), k * 0.85); rough = mix(rough, 0.3, max(open, deep) * 0.8);
}
float wdSeg(vec3 p, vec3 a, vec3 b) { vec3 e = b - a, w = p - a; return length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0)); }`;
const BODY = `
#ifdef WOUND_CUT
  float wCut = 1.0, wIn = 0.0; for (int i = 0; i < ${CUTS}; i++) { if (i >= uCn) break; vec3 q = vWb - uCa[i].xyz; float k = dot(q, uCd[i].xyz) + (wdN(vWb * 60.0) - 0.5) * 0.03, far; q -= uCd[i].xyz * k; q -= uCf * dot(q, uCf) * 0.6; far = length(q); /* (a foot reaches further forward than a leg is thick) */ float wide = uCd[i].w + 0.1 * max(k, 0.0); bool limb = k > 0.0 && far < wide; if (far < wide && abs(k) < 0.4) wIn = 1.0; if (uCa[i].w > 0.0 ? limb : !limb) discard; if (far < wide) wCut = min(wCut, smoothstep(0.0, 0.05, abs(k))); }
  diffuseColor.rgb = mix(vec3(0.13, 0.006, 0.004) * (0.6 + 0.8 * wdN(vWb * 90.0)), diffuseColor.rgb, wCut); if (!gl_FrontFacing && wIn > 0.5) { diffuseColor.rgb = vec3(0.2, 0.012, 0.009) * (0.45 + 0.9 * wdN(vWb * 130.0)); roughnessFactor = 0.3; }
#endif
  if (uWn > 0) wounds(diffuseColor.rgb, roughnessFactor);
  if (uWh > 0.001) { float kill = min(wdSeg(vWb, uWz[0].xyz, uWz[1].xyz) - uWz[0].w - 0.07 * smoothstep(-0.05, 0.04, dot(vWb - uWz[0].xyz, normalize(uWz[1].xyz - uWz[0].xyz))) /* (and the hair on it) */, distance(vWb, uWz[2].xyz) - uWz[2].w), e = smoothstep(0.045, -0.01, kill); vec3 h = mix(vec3(1.0, 0.56, 0.05), vec3(1.0, 0.045, 0.02), e); diffuseColor.rgb = mix(diffuseColor.rgb, h * 0.55, uWh * 0.55); wHeat = h * uWh * (0.10 + 0.16 * e); }`;
export function createWounds({ THREE, clock }) {
  const T = { value: 0 }, off = { value: 0 }, no = { value: 0 }, zero = n => Array.from({ length: n }, () => new THREE.Vector4()), NONE = { uWn: no, uWh: off, uWa: { value: zero(N) }, uWd: { value: zero(N) }, uWg: { value: zero(N) }, uWz: { value: zero(3) }, uCn: { value: 0 }, uCa: { value: zero(CUTS) }, uCd: { value: zero(CUTS) }, uCf: { value: new THREE.Vector3() } };
  const TAUGHT = new WeakMap(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _g = new THREE.Vector3(), live = new Set(), skip = /eye|fuzz/i;
  const mats = o => Array.isArray(o.material) ? o.material : [o.material];
  // a material that can show them: the uniforms are its own, the program is everybody's
  function teach(m, U, from) { const was = TAUGHT.get(from || m) || { base: (from || m).onBeforeCompile, key: (from || m).customProgramCacheKey.call(from || m) }, { base, key } = was; TAUGHT.set(m, was);
    m.onBeforeCompile = function (s, r) { base.call(m, s, r); s.uniforms.uWt = T; for (const k in U) s.uniforms[k] = U[k]; if (!s.fragmentShader.includes('#include <roughnessmap_fragment>')) return;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWb = transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + '\nvec3 wHeat = vec3(0.0);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + BODY).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += wHeat;'); };
    m.customProgramCacheKey = () => key + '|wounds4'; m.needsUpdate = true; return m; }
  const ready = r => { if (!r || !r.human || r._wr) return; r._wr = true; r.inst.traverse(o => { if (o.isSkinnedMesh) for (const m of mats(o)) if (m && m.isMeshStandardMaterial && !skip.test(m.name) && !TAUGHT.has(m)) teach(m, NONE); }); };
  function own(r) { // from its first wound on a person has materials of their own (and shares the program)
    if (r.harm) return r.harm; ready(r); const U = { uWn: { value: 0 }, uWh: { value: 0 }, uWa: { value: zero(N) }, uWd: { value: zero(N) }, uWg: { value: zero(N) }, uWz: { value: zero(3) }, uCn: { value: 0 }, uCa: { value: zero(CUTS) }, uCd: { value: zero(CUTS) }, uCf: { value: new THREE.Vector3() } }, K = r.harm = { U, C: null, n: 0, next: 0, at: [], swapped: [], all: [], cuts: [], coat: null }; K.seen = new Map();
    const swap = (o, u) => { const f = m => { if (!m || skip.test(m.name) || !m.isMeshStandardMaterial) return m; let c = K.seen.get(m); if (!c) { if (!TAUGHT.has(m)) teach(m, NONE); c = m.clone(); c.defines = { ...m.defines }; teach(c, u, m); K.seen.set(m, c); K.all.push(c); if (K.cuts.length) open(c); } return c; }; K.swapped.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); };
    r.inst.traverse(o => { if (o.isSkinnedMesh) swap(o, U); }); K.swap = swap; coat(r); live.add(r); rest(r); return K;
  }
  function coat(r) { const K = r.harm, M = r.coat && r.coat.mesh; if (!M || M.isSkinnedMesh || K.coat === M) return; K.coat = M; K.C = { ...K.U, uWa: { value: zero(N) }, uWd: { value: zero(N) }, uWg: { value: zero(N) }, uWz: { value: zero(3) }, uCa: { value: zero(CUTS) }, uCd: { value: zero(CUTS) }, uCf: { value: new THREE.Vector3() } }; K.seen = new Map(); K.swap(M, K.C); for (const w of K.at) w.i = -1; } // (its cloth moves by itself: src/people/coat.js)
  const open = c => { if (c.defines && c.defines.WOUND_CUT) return; c.defines = { ...c.defines, WOUND_CUT: 1 }; c.side = THREE.DoubleSide; const k = c.customProgramCacheKey; c.customProgramCacheKey = () => k() + '|cut'; c.needsUpdate = true; }; // (a body that is whole never asks where it is cut)
  const skel = r => { if (r.harm.S) return r.harm.S; let S = null; r.inst.traverse(o => { if (o.isSkinnedMesh && !S) S = o.skeleton; }); return r.harm.S = S; };
  // from the world into the resting pose, by the bone it hangs on
  function toRest(r, bone) { const S = skel(r), i = S.bones.indexOf(bone); return i < 0 ? null : _m.multiplyMatrices(bone.matrixWorld, S.boneInverses[i]).invert(); }
  const restOf = (S, b, v) => { const i = S.bones.indexOf(b); return i < 0 ? null : v.setFromMatrixPosition(_m.copy(S.boneInverses[i]).invert()); };
  function rest(r) { const B = zoneBones(r), S = skel(r), z = r.harm.U.uWz.value; if (!B || !S) return; const n = restOf(S, B.Neck, new THREE.Vector3()), h = restOf(S, B.Head, new THREE.Vector3()), c = restOf(S, B.Spine2, new THREE.Vector3()), l = restOf(S, B.L_UpperArm, new THREE.Vector3()), q = restOf(S, B.R_UpperArm, new THREE.Vector3()), p = restOf(S, B.Pelvis, new THREE.Vector3()); if (!n || !h || !c || !l || !q || !p) return;
    const side = l.clone().sub(q).normalize(), up = n.clone().sub(p).normalize(), ahead = side.clone().cross(up).normalize(), e = h.clone().sub(n); const a = n.clone().addScaledVector(e, 1.25).addScaledVector(ahead, 0.022), b = n.clone().addScaledVector(e, 2.05).addScaledVector(ahead, 0.022); z[0].set(a.x, a.y, a.z, 0.1); z[1].set(b.x, b.y, b.z, 0); r.harm.U.uCf.value.copy(ahead); c.addScaledVector(side, 0.022).addScaledVector(ahead, 0.1); z[2].set(c.x, c.y, c.z, 0.062); } // (the heart shows on the chest over it)
  const W = {
    ready, stats: { live },
    add(r, o) { if (!r || !r.human || !o.bone) return null; const K = own(r); if (!toRest(r, o.bone)) return null; coat(r); const i = K.next; K.next = (i + 1) % N; K.n = Math.min(N, K.n + 1); T.value = clock();
      _v.set(o.x, o.y, o.z).applyMatrix4(_m); _d.set(o.dx, o.dy, o.dz).transformDirection(_m); _g.set(0, -1, 0).transformDirection(_m); _g.addScaledVector(_d, -_g.dot(_d)); if (_g.lengthSq() < 0.02) _g.set(_d.y, -_d.z, _d.x).addScaledVector(_d, -_g.dot(_d)); _g.normalize(); // (down as it is now: how the blood will run)
      const size = o.size ?? 0.006, soak = o.soak ?? 0.05; K.U.uWa.value[i].set(_v.x, _v.y, _v.z, size); K.U.uWd.value[i].set(_d.x, _d.y, _d.z, T.value - (o.age || 0)); K.U.uWg.value[i].set(_g.x, _g.y, _g.z, soak); K.U.uWn.value = K.n;
      const w = K.at[i] = { bone: o.bone, i: -1, at: new THREE.Vector3(o.x, o.y, o.z), first: true, dab: !!o.dab }; /* (dab: blood from elsewhere, it doesn't bleed on) */ return w; },
    soak(r, more, max = 0.3) { const K = r && r.harm; if (!K || !K.n) return; for (let i = 0; i < K.n; i++) { if (K.at[i] && K.at[i].dab) continue; const g = K.U.uWg.value[i]; g.w = Math.min(max, g.w + more); } }, // it goes on bleeding
    heat(r, k) { if (!k && !(r && r.harm)) return; const K = own(r); K.U.uWh.value = k; },
    cut(r, limb, chunk = false) { const K = own(r), S = skel(r), B = zoneBones(r); if (!B || !S) return false; const C = { head: ['Neck', 'Head', 0.55, 0.3], armL: ['L_UpperArm', 'L_Forearm', 0.45, 0.2], armR: ['R_UpperArm', 'R_Forearm', 0.45, 0.2], legL: ['L_Thigh', 'L_Calf', 0.55, 0.125], legR: ['R_Thigh', 'R_Calf', 0.55, 0.125] }[limb]; if (!C || K.U.uCn.value >= CUTS) return false;
      const a = restOf(S, B[C[0]], new THREE.Vector3()), b = restOf(S, B[C[1]], new THREE.Vector3()), d = b.clone().sub(a).normalize(), i = K.U.uCn.value++; a.lerp(b, C[2]); K.U.uCa.value[i].set(a.x, a.y, a.z, chunk ? -1 : 1); K.U.uCd.value[i].set(d.x, d.y, d.z, C[3]);
      K.cuts.push(B[C[0]]); for (const c of K.all) open(c); return true; },
    tick() { T.value = clock(); for (const r of live) { const K = r.harm; if (!K.coat || !(K.n || K.cuts.length) || !K.coat.visible) { if (r.coat && r.coat.mesh && r.coat.mesh !== K.coat) coat(r); continue; } if (r.coat && r.coat.mesh && r.coat.mesh !== K.coat) coat(r); K.C.uWn = K.U.uWn;
        const M = K.coat, P = M.geometry.attributes.position, S = skel(r); K.cuts.forEach((b, i) => { _m.multiplyMatrices(b.matrixWorld, S.boneInverses[S.bones.indexOf(b)]); const a = K.U.uCa.value[i], d = K.U.uCd.value[i]; _v.set(a.x, a.y, a.z).applyMatrix4(_m); M.worldToLocal(_v); K.C.uCa.value[i].set(_v.x, _v.y, _v.z, a.w); _d.set(d.x, d.y, d.z).transformDirection(_m); K.C.uCd.value[i].set(_d.x, _d.y, _d.z, d.w + 0.05); }); for (let i = 0; i < K.n; i++) { const w = K.at[i], j = S.bones.indexOf(w.bone); if (j < 0) continue; _m.multiplyMatrices(w.bone.matrixWorld, S.boneInverses[j]); const a = K.U.uWa.value[i]; _v.set(a.x, a.y, a.z).applyMatrix4(_m); M.worldToLocal(_v);
          if (w.i < 0) { let best = 1e9; for (let q = 0; q < P.count; q++) { const x = P.getX(q) - _v.x, y = P.getY(q) - _v.y, z = P.getZ(q) - _v.z, l = x * x + y * y + z * z; if (l < best) { best = l; w.i = q; } } w.ox = _v.x - P.getX(w.i); w.oy = _v.y - P.getY(w.i); w.oz = _v.z - P.getZ(w.i); }
          K.C.uWa.value[i].set(P.getX(w.i) + w.ox, P.getY(w.i) + w.oy, P.getZ(w.i) + w.oz, a.w); for (const n of ['uWd', 'uWg']) { const s = K.U[n].value[i]; _d.set(s.x, s.y, s.z).transformDirection(_m); K.C[n].value[i].set(_d.x, _d.y, _d.z, s.w); } } } },
    clean(r) { const K = r && r.harm; if (!K) return; K.n = K.next = 0; K.at.length = 0; K.U.uWn.value = 0; },
    free(r) { const K = r && r.harm; if (!K) return; live.delete(r); for (const c of K.all) c.dispose(); for (const [o, m] of K.swapped) o.material = m; r.harm = null; },
  };
  return W;
}
