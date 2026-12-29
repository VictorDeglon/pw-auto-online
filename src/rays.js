// Rays cast through the picture (Medium and up; STYLE.md, "Rays"). The scene is drawn once; its depth says where everything you can see stands, so from
// any point of it a ray can be followed until it goes behind something. Three kinds, each at half size and then smoothed along the surfaces:
//   sky and bounce   out to a few metres all round: which parts of the hemisphere over a point are blocked (kept as 32 bits, after Therrien, Levesque and
//                    Gilet 2022, "Screen space indirect lighting with visibility bitmask": a thin post hides only what's behind it), and by what colour. The
//                    first is how much sky light it loses, the second what it gets back: a red car reddens the kerb, grass greens a white wall's foot
//   to the sun       a short ray for the shadow no map is fine enough for: a kerb's nose, a wiper, a leaf on the ground. Only where the map says the sun shines
//   the mirror       on what is smooth (patchMirrors: a material tells how smooth in the picture's fourth channel): the street that is really there, lamps and all
// What isn't in the picture can't be hit: then the sky map's reflection and light stay as they were.
//   patchMirrors(THREE)   once, before materials compile (a material with defines.NO_MIRROR stays out: too small a thing for half-size rays, like a pair of glasses)        const RAYS = createRays(THREE, pass, sm, { n })      n: taps for sky and bounce
//   RAYS.render(rt, colour, camera, size, { light, sunDir, on })   -> sets RAYS.gi, RAYS.sun, RAYS.mirror (targets; half size)
export function patchMirrors(THREE) {
  const C = THREE.ShaderChunk; if (C.opaque_fragment.includes('mirror')) return;
  C.opaque_fragment += `
#if defined( OPAQUE ) && defined( STANDARD ) && ! defined( NO_MIRROR ) // how smooth it is, for the mirror rays (src/rays.js): 2 and its roughness
	{ float mirror = material.roughness;
	#ifdef USE_CLEARCOAT
		if ( material.clearcoat > 0.5 ) mirror = material.clearcoatRoughness;
	#endif
	if ( mirror < 0.42 ) gl_FragColor.a = 2.0 + mirror; }
#endif`;
}
const VIEW = /* glsl */`
  uniform sampler2D tDep; uniform vec4 uP; uniform vec2 uFull; // P[0][0], P[1][1], near, far; the depth's size
  float lz(float d) { float z = d * 2. - 1.; return 2. * uP.z * uP.w / (uP.w + uP.z - z * (uP.w - uP.z)); }
  vec3 at(vec2 uv) { uv = (floor(uv * uFull) + .5) / uFull; float z = lz(texture2D(tDep, uv).x); vec2 n = uv * 2. - 1.; return vec3(n.x * z / uP.x, n.y * z / uP.y, -z); } // (the middle of a depth texel, always the same one: else flat walls shade themselves in bands)
  vec2 toUv(vec3 p) { return vec2(p.x * uP.x, p.y * uP.y) / -p.z * .5 + .5; }
  vec3 facing(vec2 uv, vec3 P) { // which way the surface faces, off its four neighbours, each way the nearer in depth
    vec2 px = 1. / uFull; vec3 r = at(uv + vec2(px.x, 0.)), l = at(uv - vec2(px.x, 0.)), u = at(uv + vec2(0., px.y)), d = at(uv - vec2(0., px.y));
    return normalize(cross(abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l, abs(u.z - P.z) < abs(P.z - d.z) ? u - P : P - d)); }
  vec2 quad(vec2 p) { ivec2 q = ivec2(p) & 3; return vec2(float((((q.x + q.y) & 3) << 2) + (q.x & 3)) / 16. + .03, float((q.y - q.x) & 3) / 4. + .12); } // a turn and a step for each of four by four pixels: the smoothing takes all sixteen, so nothing of it is left (Jimenez)
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
export function createRays(THREE, pass, sm, { n = 10 } = {}) {
  const HF = THREE.HalfFloatType, base = { tDep: { value: null }, uP: { value: new THREE.Vector4() }, uFull: { value: new THREE.Vector2(1, 1) } }, steps = Math.max(3, Math.round(n * 0.5)), slices = n >= 10 ? 2 : 1;
  // ---- sky and bounce
  const giU = { ...base, tCol: { value: null }, uR: { value: 7.5 }, tExp: { value: null }, uExpK: { value: 1 } };
  const giM = sm(`#define STEPS ${steps}\n#define SLICES ${slices}\n` + VIEW + /* glsl */`
    uniform sampler2D tCol, tExp; uniform float uR, uExpK;
    float bits(uint v) { v = v - ((v >> 1u) & 0x55555555u); v = (v & 0x33333333u) + ((v >> 2u) & 0x33333333u); v = (v + (v >> 4u)) & 0x0F0F0F0Fu; return float((v * 0x01010101u) >> 24u); }
    uint arc(float a, float b) { uint s = uint(clamp(a, 0., 1.) * 31.99), w = uint(ceil((clamp(b, 0., 1.) - clamp(a, 0., 1.)) * 32.)); return w == 0u ? 0u : (w >= 32u ? 0xFFFFFFFFu : ((1u << w) - 1u)) << s; }
    void main() {
      vec2 uv = (floor(gl_FragCoord.xy) * 2. + .5) / uFull; vec3 P = at(uv); float z = -P.z; if (z > 260.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
      P *= .998; vec3 N = facing(uv, P), V = normalize(-P); vec2 gg = quad(gl_FragCoord.xy); float g = gg.x, g2 = gg.y, R = min(uR * (1. + z * .02), 14.), Ro = R * .42, rs = min(R * uP.x / z * .5, .24), asp = uFull.x / uFull.y, free = 0., ex = exp2(texture2D(tExp, vec2(.5)).r) * uExpK; vec3 gi = vec3(0.); // (what's brighter than white counts as white: a lamp a few pixels wide is hit by one ray in twenty, and left red squares)
      float thick = .35 + z * .012;
      for (int s = 0; s < SLICES; s++) {
        float phi = (float(s) + g) * 3.14159265 / float(SLICES); vec2 d = vec2(cos(phi), sin(phi)); vec3 D = vec3(d, 0.), axis = normalize(cross(D, V)), T = normalize(D - V * dot(D, V)), nP = N - axis * dot(N, axis); float nl = max(length(nP), 1e-4), nA = sign(dot(T, nP)) * acos(clamp(dot(nP, V) / nl, -1., 1.)); uint seen = 0u;
        for (int e = 0; e < 2; e++) { float sd = e == 0 ? 1. : -1., hz = e == 0 ? 1. : 0.; // hz: this side's horizon so far, for the bounce: what rises over it counts as solid down to it (with this few steps a floor would be all gaps)
          for (int i = 0; i < STEPS; i++) {
            float t = (float(i) + g2) / float(STEPS); t = t * t * .97 + .03; vec2 q = uv + d * vec2(1., asp) * sd * (t * rs + 1.5 / uFull.x); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) break;
            vec3 S = at(q), dl = S - P; float l2 = dot(dl, dl); if (l2 < 1e-6) continue; float far = 1. - smoothstep(R * R * .5, R * R * 1.5, l2), near = 1. - smoothstep(Ro * Ro * .5, Ro * Ro * 1.6, l2); if (far <= 0.) continue; vec3 L = dl / sqrt(l2), B = normalize(dl - V * thick);
            vec2 a = vec2(acos(clamp(dot(L, V), -1., 1.)), acos(clamp(dot(B, V), -1., 1.))) * sd; a = (a - nA + 1.5707963) / 3.14159265; float f = clamp(a.x, 0., 1.); a = a.x < a.y ? a : a.yx;
            if (sd > 0. ? f < hz : f > hz) { vec3 c = texture2D(tCol, q).rgb; c *= min(1., 1.4 / max(max(c.r, max(c.g, c.b)) * ex, 1e-3)); gi += c * abs(sin((f - .5) * 3.14159265) - sin((hz - .5) * 3.14159265)) * .5 * far; hz = f; }
            if (near > .35) seen |= arc(a.x, a.y); } }
        free += 1. - bits(seen) / 32.;
      }
      float k = 1. - smoothstep(150., 260., z); gl_FragColor = vec4(gi / float(SLICES) * k, mix(1., clamp(free / float(SLICES) * 1.12, 0., 1.), k));
    }`, giU);
  // ---- to the sun
  const suU = { ...base, tNear: { value: null }, tFar: { value: null }, uMn: { value: new THREE.Matrix4() }, uMf: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uL: { value: new THREE.Vector3() }, uTwo: { value: 0 } };
  const suM = sm('#include <packing>\n' + VIEW + /* glsl */`
    uniform sampler2D tNear, tFar; uniform mat4 uMn, uMf, uIV; uniform vec3 uL; uniform float uTwo;
    float lit(vec4 w, float slack) { vec3 c = (uMn * w).xyz; if (all(greaterThan(c.xy, vec2(.02))) && all(lessThan(c.xy, vec2(.98)))) return step(c.z - slack / 899., unpackRGBAToDepth(texture2D(tNear, c.xy)));
      if (uTwo < .5) return 1.; c = (uMf * w).xyz; return all(greaterThan(c.xy, vec2(.02))) && all(lessThan(c.xy, vec2(.98))) ? step(c.z - slack * 3. / 1399., unpackRGBAToDepth(texture2D(tFar, c.xy))) : 1.; }
    void main() {
      vec2 uv = (floor(gl_FragCoord.xy) * 2. + .5) / uFull; vec3 P = at(uv); float z = -P.z; if (z > 170.) { gl_FragColor = vec4(0.); return; }
      vec3 N = facing(uv, P); float nl = dot(N, uL); if (nl < .06) { gl_FragColor = vec4(0.); return; }
      if (lit(uIV * vec4(P + N * .03, 1.), .22) < .5) { gl_FragColor = vec4(0.); return; } // in shade already
      float len = .22 + z * .026, g = ign(gl_FragCoord.xy + 17.), thick = .12 + z * .02, hit = 0.; vec3 o = P + N * (.006 + z * .0016);
      for (int i = 0; i < 9; i++) { float t = (float(i) + .25 + g * .75) / 9.; vec3 p = o + uL * len * t; vec2 q = toUv(p); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) break; float d = -p.z - lz(texture2D(tDep, q).x); if (d > .004 + z * .0012 && d < thick) { hit = 1. - t * t * .7; break; } }
      gl_FragColor = vec4(hit * smoothstep(.06, .2, nl) * (1. - smoothstep(120., 170., z)), 0., 0., 1.);
    }`, suU);
  // ---- the mirror
  const miU = { ...base, tCol: { value: null }, tRaw: { value: null } };
  const miM = sm(VIEW + /* glsl */`
    uniform sampler2D tCol, tRaw;
    void main() {
      vec2 uv = (floor(gl_FragCoord.xy) * 2. + .5) / uFull; float a = texture2D(tRaw, uv).a - 2.; if (a < 0. || a > .5) { gl_FragColor = vec4(0.); return; }
      vec3 P = at(uv), N = facing(uv, P), V = normalize(P); float z = -P.z, nv = max(-dot(N, V), 0.); vec2 gg = quad(gl_FragCoord.xy); float g = gg.x, g2 = gg.y; if (z > 400.) { gl_FragColor = vec4(0.); return; }
      vec3 R = normalize(reflect(V, N) + (vec3(g, g2, fract(g + g2 * 3.1)) - .5) * a * a * 1.1); float F = .04 + .96 * pow(1. - nv, 5.); F *= (1. - a * a * 3.4) * (1. - smoothstep(.26, .42, a)); if (F < .015) { gl_FragColor = vec4(0.); return; }
      vec3 o = P + N * (.01 + z * .002); float t = (.05 + z * .01) * pow(1.27, g), was = 0., found = 0.; vec2 q = uv;
      for (int i = 0; i < 26; i++) { vec3 p = o + R * t; if (p.z > -.1) break; q = toUv(p); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) break; float dz = lz(texture2D(tDep, q).x), d = -p.z - dz;
        if (d > 0. && d < .3 + t * .35) { float lo = was, hi = t; for (int k = 0; k < 5; k++) { float m = (lo + hi) * .5; p = o + R * m; q = toUv(p); if (-p.z > lz(texture2D(tDep, q).x)) hi = m; else lo = m; } found = 1.; break; }
        was = t; t *= 1.27; }
      vec2 e = smoothstep(vec2(0.), vec2(.09), q) * smoothstep(vec2(0.), vec2(.09), 1. - q); float k = found * e.x * e.y * F * exp(-t * a * a * 3.); /* (what is rough spreads what it mirrors, the further off the more: damp asphalt showed a car's tail as a pane of glass would, cut off square) */ gl_FragColor = vec4(min(texture2D(tCol, q).rgb, vec3(40.)) * k, k);
    }`, miU);
  // ---- smoothed along the surface: four by four, as the noise repeats; what lies at another depth doesn't count
  const blU = { ...base, tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uW: { value: 1 }, uA: { value: 0 } };
  const blM = sm(VIEW + /* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx; uniform float uW, uA; // uA: leave the fourth channel (the shade) as it is
    void main() { float z0 = lz(texture2D(tDep, vUv).x), w = 0.; vec4 s = vec4(0.); if (z0 > 400.) { gl_FragColor = texture2D(tSrc, vUv); return; }
      for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = vUv + (vec2(float(x), float(y)) + .5) * uTx * uW; float k = max(0., 1. - abs(lz(texture2D(tDep, q).x) - z0) / (z0 * .05 + .12)); s += texture2D(tSrc, q) * k; w += k; }
      vec4 o = texture2D(tSrc, vUv); gl_FragColor = w > 0. ? s / w : o; if (uA > 0.) gl_FragColor.a = o.a; }`, blU);
  let T = null; const mk = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false }), v4 = new THREE.Vector4(), L = new THREE.Vector3(), m3 = new THREE.Matrix3();
  return {
    gi: null, sun: null, mirror: null, U: { giU, suU, miU },
    dispose() { if (T) for (const t of T) t.dispose(); T = null; },
    render(rt, col, cam, size, { near = null, far = null, sunDir = null, mirrors = true, exp = null, expK = 1 } = {}) {
      const w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1); if (!T || T[0].width !== w || T[0].height !== h) { this.dispose(); T = Array.from({ length: 5 }, () => mk(w, h)); }
      const e = cam.projectionMatrix.elements; base.tDep.value = rt.depthTexture; base.uFull.value.set(size.x, size.y); base.uP.value.copy(v4.set(e[0], e[5], cam.near, cam.far));
      const smooth = (src, dst, wide, keep = 0) => { blU.uA.value = keep; blU.tSrc.value = src.texture; blU.uTx.value.set(1 / w, 1 / h); blU.uW.value = wide; pass(blM, dst); return dst; };
      giU.tCol.value = col; giU.tExp.value = exp; giU.uExpK.value = expK; pass(giM, T[0]); smooth(T[0], T[1], 1); this.gi = smooth(smooth(T[1], T[0], 4, 1), T[1], 3, 1); // the bounce over a wide patch, the shade as it is
      if (near && near.shadow.map && sunDir && sunDir.y > 0.02) {
        suU.tNear.value = near.shadow.map.texture; suU.uMn.value.copy(near.shadow.matrix); const two = far && far.shadow.map; suU.uTwo.value = two ? 1 : 0; if (two) { suU.tFar.value = far.shadow.map.texture; suU.uMf.value.copy(far.shadow.matrix); }
        suU.uIV.value.copy(cam.matrixWorld); suU.uL.value.copy(L.copy(sunDir).applyMatrix3(m3.setFromMatrix4(cam.matrixWorldInverse)).normalize()); pass(suM, T[0]); this.sun = smooth(T[0], T[2], 1);
      } else this.sun = null;
      if (mirrors) { miU.tCol.value = col; miU.tRaw.value = rt.texture; pass(miM, T[3]); smooth(T[3], T[4], 1); this.mirror = smooth(T[4], T[3], 2); } else this.mirror = null;
    },
  };
}
