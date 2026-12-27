// The look. The scene renders into an HDR target, then full-screen passes finish the picture. Four levels:
//   0 off        render straight to the screen (three's own ACES), fastest
//   1 clean      ACES, a little extra saturation, teal shadows / warm highlights, light sharpening, vignette, grain
//   2 stylized   clean + ink outlines where depth jumps (within ~150 m) and a hint of cel banding: half cartoon
//   3 realistic  no ink, no banding. Bloom from a mip chain at half resolution (lamps, headlights, sun glints glow), a fine
//                star of glare on what's several times brighter than white (a bulb, a headlight, sun on chrome),
//                eye adaptation (the exposure follows the average brightness of the frame, smoothly, worked out on
//                the GPU so nothing is read back), Unreal's filmic curve, a light grade, vignette and grain.
//                Optional half-resolution ambient occlusion from the depth buffer (High and Ultra), and light in
//                the air: shafts through a shadow-mapped mist (src/volumetrics.js; Medium and up). Depth of field
//                (High and up): what's far off goes a little soft, what you're near stays sharp (R.dof).
//   const post = createPost(THREE, renderer, camera, level, { msaa, ao })   post.render(scene, camera, night)
//   vol: { steps, div, light() } the mist's march (steps, 1 / resolution) and the light whose shadow map it reads
//   dof: the widest blur of the far field in full-resolution pixels (0 = none). R.dof.focus: metres to what the camera
//   looks at (index.html sets it each frame), R.dof.k: how strong (1 in play, more for the showroom's car-ad look),
//   R.dof.floor: the blur never starts nearer than this (70 m in play, so the road ahead stays sharp).
//   msaa: samples for the realistic look's HDR target (4 on High+). 0 = no MSAA, edge-directed AA in the composite
//   instead (Medium: 4x MSAA cost ~2.5 ms a frame on the dev Mac, the edge AA a fraction of that).
//   post.setLevel(n)   post.U.* (uniforms index.html sets: uDusk)   post.debug() -> what the eye adaptation sees
import { createVolumetrics } from './volumetrics.js';
export function createPost(THREE, renderer, camera, level = 2, opts = {}) {
  const O = { msaa: 4, ao: false, vol: null, dof: 0, ...opts };
  const size = new THREE.Vector2();
  const webgl2 = renderer.capabilities.isWebGL2;
  let rt = null, rtKind = '';
  // ink and ambient occlusion read the depth texture. Ink has always run without MSAA (the outlines hide most of the
  // jaggies); the realistic look keeps 4x MSAA and three resolves the depth into the depth texture with the colour.
  function wantKind() { return level === 3 ? (O.msaa && webgl2 ? 'm' + O.msaa : 's') + (O.ao || O.vol || O.dof ? 'd' : '') : level === 2 ? 'sd' : 'm4'; }
  function makeTarget(kind) {
    renderer.getDrawingBufferSize(size);
    const t = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: kind[0] === 'm' && webgl2 ? parseInt(kind.slice(1)) : 0 });
    if (kind.includes('d') || level !== 3) { t.depthTexture = new THREE.DepthTexture(size.x, size.y); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  }
  const U = {
    tCol: { value: null }, tDep: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
    uNear: { value: camera.near }, uFar: { value: camera.far }, uExp: { value: 1 }, uInk: { value: 1 }, uFx: { value: 1 }, uNight: { value: 0 }, uDusk: { value: 0 }, uDbg: { value: 0 },
    uSun: { value: new THREE.Vector3(0.5, 0.5, 0) }, uGrade: { value: 1 }, // sun on screen (uv, strength) for the light shafts; the colour grade's strength
    uCloudSh: { value: new THREE.Vector4(0, 1, 0, 0) }, uCloudT: { value: 0 }, uCloudCov: { value: 0.75 }, tCsh: { value: null }, uCsC: { value: new THREE.Vector4(0, 0, 1, 0) }, // cloud shadows: sun direction + strength, wind time, cover threshold
  };
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: VS,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D tCol, tDep; uniform vec2 uRes; uniform float uTime, uNear, uFar, uExp, uInk, uFx, uNight, uDusk, uDbg; varying vec2 vUv;
      float lin(vec2 uv){ float d = texture2D(tDep, uv).x; float z = d * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      vec3 aces(vec3 x){ // three.js ACESFilmicToneMapping
        const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
        const mat3 O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
        x *= uExp / .6; x = I * x; vec3 a = x * (x + .0245786) - .000090537, b = x * (.983729 * x + .4329510) + .238081; x = O * (a / b); return clamp(x, 0., 1.); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.31) * 43758.5453); }
      void main(){
        vec2 px = 1. / uRes, c = vUv - .5; float r2 = dot(c, c);
        // chromatic fringe toward the edges
        float ca = uFx * .0018 * r2 * 4.;
        vec3 col = vec3(texture2D(tCol, vUv + c * ca).r, texture2D(tCol, vUv).g, texture2D(tCol, vUv - c * ca).b);
        // sharpen (4 taps)
        vec3 nb = texture2D(tCol, vUv + vec2(px.x, 0.)).rgb + texture2D(tCol, vUv - vec2(px.x, 0.)).rgb + texture2D(tCol, vUv + vec2(0., px.y)).rgb + texture2D(tCol, vUv - vec2(0., px.y)).rgb;
        col = max(col + (col - nb * .25) * .35 * uFx, 0.);
        // ink: depth discontinuities, relative to distance, near the camera only
        float ink = 0.;
        if (uInk > 0.) {
          float d0 = lin(vUv);
          if (d0 < 160.) {
            float dl = lin(vUv - vec2(px.x, 0.)), dr = lin(vUv + vec2(px.x, 0.)), dd = lin(vUv - vec2(0., px.y)), du = lin(vUv + vec2(0., px.y));
            // the depth Laplacian: ~0 on any flat or tilted surface (ground seen at a grazing angle, a wall, a curved
            // torso), large only where depth jumps. Outline the nearer side only, so lines are one pixel and sit on
            // the object in front.
            float lap = (dl + dr + dd + du - 4. * d0) / max(d0, 1.);
            ink = smoothstep(.06, .2, lap) * (1. - smoothstep(60., 160., d0)) * uInk;
          }
        }
        vec3 t = srgb(aces(col));
        // grade, in display space where small offsets look the same in the darks as in the lights
        float l = dot(t, vec3(.2126, .7152, .0722));
        t = mix(vec3(l), t, 1. + .1 * uFx);                                                        // a little more colour
        t += mix(vec3(-.006, .002, .014), vec3(.02, .01, -.012), smoothstep(.2, .8, l)) * uFx * (1. - uNight * .5); // cool shadows, warm lights
        // golden hour: amber highlights, violet shadows, a touch more contrast and bloom-ish lift in the brights
        t += mix(vec3(-.012, -.02, .03), vec3(.07, .025, -.04), smoothstep(.15, .85, l)) * uDusk * (.6 + .4 * uFx);
        t += smoothstep(.7, 1., l) * vec3(.05, .02, -.01) * uDusk;
        t = clamp((t - .5) * (1. + .04 * uFx + .06 * uDusk) + .5, 0., 1.);
        vec3 band = floor(t * 8. + .5) / 8.; t = mix(t, band, .08 * uFx);                          // a hint of cel shading
        t *= 1. - ink * .6;
        t *= 1. - uFx * .18 * smoothstep(.12, .6, r2 * 1.6); // vignette
        t += (h(vUv * uRes) - .5) * .035 * uFx; // grain, after the curve so it reads in the darks too
        gl_FragColor = vec4(t, 1.);
        if (uDbg > 0.) { float d0 = lin(vUv), dr = lin(vUv + vec2(px.x, 0.)); gl_FragColor = vec4(d0 / 50., abs(dr - d0) / max(d0, 1.) * 10., texture2D(tDep, vUv).x, 1.); }
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const pscene = new THREE.Scene(); pscene.add(quad); const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const R = realistic(THREE, renderer, U, O, VS);
  function setLevel(n) { level = n; U.uInk.value = n === 2 ? 1 : 0; U.uFx.value = n >= 1 ? 1 : 0; if (rt && (!n || rtKind !== wantKind())) { rt.dispose(); rt = null; } if (n === 3) R.reset(); }
  setLevel(level);
  return {
    get level() { return level; }, setLevel, U, opts: O, R, debug: () => R.debug(), get target() { return rt; },
    render(scene, cam, night = 0) {
      if (!level) { renderer.render(scene, cam); return; }
      renderer.getDrawingBufferSize(size);
      if (!rt || rt.width !== size.x || rt.height !== size.y) { if (rt) rt.dispose(); rtKind = wantKind(); rt = makeTarget(rtKind); }
      renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
      U.tCol.value = rt.texture; U.tDep.value = rt.depthTexture; U.uRes.value.set(size.x, size.y); U.uTime.value = (U.uTime.value + 0.016) % 100;
      U.uNear.value = cam.near; U.uFar.value = cam.far; U.uExp.value = renderer.toneMappingExposure; U.uNight.value = night;
      if (level === 3) { R.render(rt, cam, size, night); return; }
      quad.material = mat; renderer.render(pscene, pcam);
    },
  };
}

// ---------------------------------------------------------------- the realistic look
// Unreal's filmic tone curve (FilmToneMap, default Slope .88 Toe .55 Shoulder .26 BlackClip 0 WhiteClip .04), applied in
// ACES AP1 like Unreal does; the constants that only depend on those five numbers are worked out here.
const FILM = (() => {
  const slope = 0.88, toe = 0.55, shoulder = 0.26, black = 0, white = 0.04;
  const toeScale = 1 + black - toe, shoulderScale = 1 + white - shoulder, inMatch = 0.18, outMatch = 0.18;
  const bt = (outMatch + black) / toeScale - 1;
  const toeMatch = Math.log10(inMatch) - 0.5 * Math.log((1 + bt) / (1 - bt)) * (toeScale / slope);
  const straightMatch = (1 - toe) / slope - toeMatch, shoulderMatch = shoulder / slope - straightMatch;
  const f = x => x.toFixed(6);
  return /* glsl */`
    vec3 filmic(vec3 lin) { // linear sRGB in, display-linear sRGB out
      const mat3 toAP1 = mat3(.6131178, .0699341, .0204630, .3411820, .9181030, .1067687, .0457873, .0119328, .8727159);
      const mat3 fromAP1 = mat3(1.7048873, -.1295209, -.0241271, -.6241573, 1.1383993, -.1246206, -.0808868, -.0087792, 1.1488221);
      vec3 c = max(toAP1 * lin, 1e-6), L = log(c) / log(10.);
      vec3 straight = ${f(slope)} * (L + ${f(straightMatch)});
      vec3 toeC = ${f(-black)} + ${f(2 * toeScale)} / (1. + exp(${f(-2 * slope / toeScale)} * (L - ${f(toeMatch)})));
      vec3 shC = ${f(1 + white)} - ${f(2 * shoulderScale)} / (1. + exp(${f(2 * slope / shoulderScale)} * (L - ${f(shoulderMatch)})));
      toeC = mix(straight, toeC, step(L, vec3(${f(toeMatch)})));
      shC = mix(straight, shC, step(vec3(${f(shoulderMatch)}), L));
      vec3 t = clamp((L - ${f(toeMatch)}) / ${f(shoulderMatch - toeMatch)}, 0., 1.);
      ${shoulderMatch < toeMatch ? 't = 1. - t;' : ''}
      t = (3. - 2. * t) * t * t;
      vec3 tone = mix(toeC, shC, t);
      tone = mix(vec3(dot(tone, vec3(.2722287, .6740818, .0536895))), tone, .93); // Unreal's post desaturate
      return max(fromAP1 * max(tone, 0.), 0.);
    }`;
})();

function realistic(THREE, renderer, U, O, VS) {
  const HF = THREE.HalfFloatType;
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(fsq); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (m, target, clear = true) => { fsq.material = m; renderer.setRenderTarget(target); const ac = renderer.autoClear; renderer.autoClear = clear; renderer.render(qs, qc); renderer.autoClear = ac; };
  const sm = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'precision highp float;\nvarying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, ...extra });

  // ---- bloom mip chain: mip 0 is half resolution. Its alpha carries log2 luminance down the chain for the exposure.
  const MIPS = 6;
  const mips = [];
  const down0U = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } };
  // the 13-tap filter from Call of Duty: Advanced Warfare (Jimenez 2014). On the first step each 2x2 group is weighted by
  // 1 / (1 + luma) (Karis) so a single hot pixel (a sun glint) can't flicker into a big blob.
  const TAPS = /* glsl */`
    vec3 A = TAP(-2., 2.), B = TAP(0., 2.), C = TAP(2., 2.), D = TAP(-2., 0.), E = TAP(0., 0.), F = TAP(2., 0.);
    vec3 G = TAP(-2., -2.), H = TAP(0., -2.), I = TAP(2., -2.), J = TAP(-1., 1.), K = TAP(1., 1.), L = TAP(-1., -1.), M = TAP(1., -1.);`;
  const down0 = sm(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx;
    // the scene straight from the HDR target: clamped, so a stray NaN or infinity (one bad pixel) can't spread through
    // the whole bloom chain into a glowing block
    #define TAP(x, y) clamp(texture2D(tSrc, vUv + uTx * vec2(x, y)).rgb, 0., 60.)
    float lu(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
    vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d) { vec3 s = (a + b + c + d) * .25; return s / (1. + lu(s)); }
    void main() {
      ${TAPS}
      vec3 s = kw(J, K, L, M) * .5 + (kw(A, B, D, E) + kw(B, C, E, F) + kw(D, E, G, H) + kw(E, F, H, I)) * .125;
      s = s / max(1. - lu(s), 1e-3);                                                  // undo the Karis weight on the result
      s = min(s, vec3(60.));                                                          // half floats: keep the sun finite
      float ll = (log2(lu(E) + 1e-4) + log2(lu(J) + 1e-4) + log2(lu(K) + 1e-4) + log2(lu(L) + 1e-4) + log2(lu(M) + 1e-4)) * .2;
      gl_FragColor = vec4(s, ll);
    }`, down0U);
  const downU = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } };
  const down = sm(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx;
    #define TAP(x, y) texture2D(tSrc, vUv + uTx * vec2(x, y)).rgb
    void main() {
      ${TAPS}
      float aE = texture2D(tSrc, vUv).a, aJ = texture2D(tSrc, vUv + uTx * vec2(-1., 1.)).a, aK = texture2D(tSrc, vUv + uTx * vec2(1., 1.)).a;
      float aL = texture2D(tSrc, vUv + uTx * vec2(-1., -1.)).a, aM = texture2D(tSrc, vUv + uTx * vec2(1., -1.)).a;
      vec3 s = E * .125 + (A + C + G + I) * .03125 + (B + D + F + H) * .0625 + (J + K + L + M) * .125;
      gl_FragColor = vec4(s, (aJ + aK + aL + aM) * .2 + aE * .2);
    }`, downU);
  // upsample: a 3x3 tent of the smaller mip added onto the bigger one (alpha left alone: it's the luminance)
  const upU = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } };
  const up = sm(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx;
    void main() {
      vec3 s = texture2D(tSrc, vUv).rgb * 4.;
      s += (texture2D(tSrc, vUv + vec2(uTx.x, 0.)).rgb + texture2D(tSrc, vUv - vec2(uTx.x, 0.)).rgb + texture2D(tSrc, vUv + vec2(0., uTx.y)).rgb + texture2D(tSrc, vUv - vec2(0., uTx.y)).rgb) * 2.;
      s += texture2D(tSrc, vUv + uTx).rgb + texture2D(tSrc, vUv - uTx).rgb + texture2D(tSrc, vUv + vec2(uTx.x, -uTx.y)).rgb + texture2D(tSrc, vUv + vec2(-uTx.x, uTx.y)).rgb;
      gl_FragColor = vec4(s / 16., 0.);
    }`, upU, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

  // ---- glare: what a lens or an eye does with something far too bright. At an eighth of the size, only what is over T times white
  // goes along six short rays, its colours parting a little on the way out. One pass, 49 reads at 1/64 of the pixels.
  const glareU = { tSrc: { value: null }, tExp: { value: null }, uTx: { value: new THREE.Vector2() }, uT: { value: 6 }, uExpK: { value: 1 } };
  const glareM = sm(/* glsl */`
    uniform sampler2D tSrc, tExp; uniform vec2 uTx; uniform float uT, uExpK; float ex;
    vec3 hot(vec2 uv) { vec3 c = min(texture2D(tSrc, uv).rgb * ex, vec3(26.)); float l = max(c.r, max(c.g, c.b)); return c * max(l - uT, 0.) / max(l, 1e-4); }
    void main() {
      ex = exp2(texture2D(tExp, vec2(.5)).r) * uExpK; vec3 s = hot(vUv) * .5;
      for (int k = 0; k < 3; k++) { float a = .26 + float(k) * 1.0472; vec2 d = vec2(cos(a), sin(a)) * uTx * 1.2;
        for (int i = 1; i <= 8; i++) { float f = float(i), t = f / 8.; vec3 w = exp(-f * (k == 0 ? .52 : .74)) * mix(vec3(1.), vec3(1.25 - .8 * t, .95, .55 + 1.1 * t), t); s += (hot(vUv + d * f) + hot(vUv - d * f)) * w; } }
      gl_FragColor = vec4(s / ex, 1.);
    }`, glareU);
  let glareT = null;

  // ---- eye adaptation: the mean log luminance of a small mip (centre-weighted), and an exposure that eases toward it.
  // Partial (the base exposure the game sets for day and night still counts) and limited, so night stays night.
  const FT = renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : HF;
  const expT = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: FT, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }));
  let expI = 0, reset = true, lastT = 0;
  const adaptU = { tLum: { value: null }, tPrev: { value: null }, uDt: { value: 0 }, uReset: { value: 1 }, uBase: { value: 0 }, uKey: { value: Math.log2(0.16) }, uAdapt: { value: 0.65 }, uLo: { value: -1.4 }, uHi: { value: 1.6 } };
  const adapt = sm(/* glsl */`
    uniform sampler2D tLum, tPrev; uniform float uDt, uReset, uBase, uKey, uAdapt, uLo, uHi;
    void main() {
      float s = 0., w = 0.;
      for (int y = 0; y < 6; y++) for (int x = 0; x < 8; x++) {
        vec2 uv = (vec2(float(x), float(y)) + .5) / vec2(8., 6.), d = uv - vec2(.5, .45);
        float k = exp(-dot(d, d) * 6.); s += texture2D(tLum, uv).a * k; w += k;
      }
      float L = s / w;
      if (!(L > -40. && L < 40.)) L = uKey - uBase; // a NaN or infinity got this far (it fails every comparison): ignore this frame's
      float full = uKey - L, tgt = clamp(mix(uBase, full, uAdapt), uBase + uLo, uBase + uHi);
      float prev = texture2D(tPrev, vec2(.5)).r;
      // into the dark slowly, back into the light quickly (the eye does the same). A bad value kept from an earlier frame
      // would stay for good (each frame eases from the last), washing the whole view out white or black: start over
      bool bad = !(prev > -40. && prev < 40.);
      float ev = uReset > .5 || bad ? tgt : prev + (tgt - prev) * (1. - exp(-uDt * (tgt > prev ? 1.1 : 2.6)));
      gl_FragColor = vec4(ev, L, tgt, 1.);
    }`, adaptU);

  // ---- ambient occlusion (optional): half resolution, from the depth buffer only, then a depth-aware blur
  let aoT = null;
  const aoU = { tDep: { value: null }, uFull: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() }, uRadius: { value: 1.6 } };
  // every lookup snaps to the centre of a full-resolution depth texel, and the position is rebuilt at that same centre.
  // A half-resolution pixel's centre sits exactly on the corner of four depth texels: left to rounding, the texel picked
  // flips in bands across the screen and the rebuilt normals tilt, which shades flat walls. Each AO pixel takes the
  // top-left texel of its 2x2 instead.
  const LINZ = /* glsl */`
    uniform sampler2D tDep; uniform vec4 uP; uniform vec2 uFull; // P[0][0], P[1][1], near, far; depth texture size
    vec3 vpos(vec2 uv) {
      uv = (floor(uv * uFull) + .5) / uFull;
      float z = texture2D(tDep, uv).x * 2. - 1.; z = 2. * uP.z * uP.w / (uP.w + uP.z - z * (uP.w - uP.z));
      vec2 n = uv * 2. - 1.; return vec3(n.x * z / uP.x, n.y * z / uP.y, -z);
    }`;
  const aoM = sm(`#define AO_N ${Math.max(4, Math.min(16, Math.round(O.ao) || 10))}\n` + /* glsl */`
    ${LINZ}
    uniform float uRadius;
    void main() {
      vec2 uv = (floor(gl_FragCoord.xy) * 2. + .5) / uFull; // this pixel's own depth texel (top-left of its 2x2)
      vec3 P = vpos(uv); float z = -P.z;
      if (z > 160.) { gl_FragColor = vec4(1., z, 0., 1.); return; }
      vec2 px = 1. / uFull;
      vec3 pr = vpos(uv + vec2(px.x, 0.)), pl = vpos(uv - vec2(px.x, 0.)), pu = vpos(uv + vec2(0., px.y)), pd = vpos(uv - vec2(0., px.y));
      vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl, dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
      vec3 N = normalize(cross(dx, dy));
      float rad = min(uRadius * (1. + z * .012), 4.), r2 = rad * rad;
      float rs = rad * uP.x / z * .5;                               // the radius in uv units
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      float occ = 0.;
      for (int i = 0; i < AO_N; i++) {
        float a = (float(i) + ign) / float(AO_N), th = a * 22.0 + ign * 6.2832;
        vec2 o = vec2(cos(th), sin(th) * uFull.x / uFull.y) * rs * (a * .9 + .1);
        vec3 v = vpos(uv + o) - P; float vv = dot(v, v);
        // Scalable AO (McGuire 2012): the bias grows with distance, so a flat wall at a glancing angle (where depth
        // precision runs out first) doesn't occlude itself
        occ += max(dot(v, N) - .02 - z * .0025, 0.) / (sqrt(vv) + .1) * max(1. - vv / r2, 0.);
      }
      float ao = clamp(1. - occ / float(AO_N) * 2.2, 0., 1.);
      ao = mix(ao, 1., smoothstep(90., 160., z));
      gl_FragColor = vec4(ao, z, 0., 1.);
    }`, aoU);
  const blurU = { tAO: { value: null }, uTx: { value: new THREE.Vector2() } };
  const blurM = sm(/* glsl */`
    uniform sampler2D tAO; uniform vec2 uTx;
    void main() { // 4x4 taps around the pixel, each weighted by how close its depth is
      vec2 c = texture2D(tAO, vUv).rg; float s = 0., w = 0.;
      for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
        vec2 q = texture2D(tAO, vUv + (vec2(float(x), float(y)) + .5) * uTx).rg;
        float k = max(0., 1. - abs(q.y - c.y) / (c.y * .06 + .15)); s += q.x * k; w += k;
      }
      gl_FragColor = vec4(w > 0. ? s / w : c.x, c.y, 0., 1.);
    }`, blurU);

  // ---- light in the air (src/volumetrics.js): needs the depth and the sun's shadow map
  const VOL = O.vol && renderer.capabilities.isWebGL2 ? createVolumetrics(THREE, renderer, O.vol) : null;

  // ---- depth of field: at half resolution, from the bloom chain's first (clean, Karis-weighted) mip, before the up
  // passes add onto it. Far field only, so nothing between you and the camera ever smears. Each pixel gathers a golden-
  // angle disc as wide as its own blur; a sample counts only if its own blur reaches back to this pixel, so a sharp
  // lamppost in front doesn't bleed onto the soft hills behind it. Alpha keeps the blur (0..1) for the composite.
  const dofU = { tSrc: { value: null }, tDep: { value: null }, uTx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4(0.5, 2600, 10, 0) } };
  const DOF_GLSL = /* glsl */`
    float dLz(float d, vec4 P) { float z = d * 2. - 1.; return 2. * P.x * P.y / (P.y + P.x - z * (P.y - P.x)); }
    // the blur starts at P.z (three times the focus distance, never nearer than dof.floor: 70 m in play) and is full at
    // six times that, as a lens focused on what you look at would show it, held soft so the road ahead still reads
    float dCoc(float z, vec4 P) { return smoothstep(0., 1., (z - P.z) / (P.z * 5.)); }`;
  const dofM = sm(/* glsl */`
    uniform sampler2D tSrc, tDep; uniform vec2 uTx; uniform vec4 uP; // near, far, where the blur starts, widest blur (half-res pixels)
    ${DOF_GLSL}
    void main() {
      float c0 = dCoc(dLz(texture2D(tDep, vUv).r, uP), uP), r0 = c0 * uP.w;
      vec3 a = texture2D(tSrc, vUv).rgb;
      if (r0 < .35) { gl_FragColor = vec4(a, c0); return; }
      float w = 1.;
      for (int i = 0; i < 16; i++) {
        float fi = float(i) + .5, r = sqrt(fi / 16.) * r0, t = fi * 2.39996;
        vec2 o = vec2(cos(t), sin(t)) * r * uTx;
        float rs = dCoc(dLz(texture2D(tDep, vUv + o).r, uP), uP) * uP.w;
        float k = clamp(rs - r + 1., 0., 1.);
        a += clamp(texture2D(tSrc, vUv + o).rgb, 0., 60.) * k; w += k;
      }
      gl_FragColor = vec4(a / w, c0);
    }`, dofU);
  const dof = { focus: 10, k: 1, floor: 70 };
  let dofT = null;

  // ---- composite
  const CU = {
    tCol: U.tCol, uRes: U.uRes, uTime: U.uTime, uNight: U.uNight, uDusk: U.uDusk, tBloom: { value: null }, tGlare: { value: null }, uGlare: { value: 0 }, tExp: { value: null }, tAO: { value: null },
    uBloom: { value: 0.05 }, uBloomN: { value: 1 / MIPS }, uExpK: { value: 1 }, uAO: { value: 0 }, uDbg: { value: 0 }, uAA: { value: 0 },
    uSun: U.uSun, uGrade: U.uGrade, tDepC: { value: null }, uIPV: { value: new THREE.Matrix4() }, uCloudSh: U.uCloudSh, uCloudT: U.uCloudT, uCloudCov: U.uCloudCov, tCsh: U.tCsh, uCsC: U.uCsC,
    tVol: { value: null }, uVol: { value: new THREE.Vector4(0, 1, 0.1, 1000) }, // on, resolution x, y, ...: near and far in uVolZ
    tDof: { value: null }, uDof: { value: new THREE.Vector4(0, 0, 0, 0) }, uDofP: dofU.uP, // on, half-res size; near, far, focus, blur
    uVolZ: { value: new THREE.Vector2(0.1, 1000) }, uHeat: { value: new THREE.Vector4() }, // the air over a hot barrel: where on the screen, how wide, how strong (heat below)
  };
  const comp = sm(/* glsl */`
    uniform sampler2D tCsh; uniform vec4 uCsC; // the shadows of the clouds with depth (src/clouds.js): centre x and z, width, on
    uniform sampler2D tCol, tBloom, tGlare, tExp, tAO, tDepC, tVol, tDof; uniform vec4 uDof, uDofP; uniform vec2 uRes, uVolZ; uniform float uTime, uNight, uDusk, uBloom, uGlare, uBloomN, uExpK, uAO, uDbg, uAA, uGrade, uCloudT, uCloudCov; uniform vec3 uSun; uniform vec4 uCloudSh, uVol, uHeat; uniform mat4 uIPV;
    float lz(float d) { float z = d * 2. - 1.; return 2. * uVolZ.x * uVolZ.y / (uVolZ.y + uVolZ.x - z * (uVolZ.y - uVolZ.x)); }
    vec4 volAt(vec2 uv) { // the mist's low-resolution result brought up to this pixel: bilinear, but each of the 4 texels
      // counts only as much as its depth matches this pixel's, so a trunk against a lit shaft keeps a clean edge
      vec2 g = uv * uVol.yz - .5, b = floor(g), f = g - b; float z0 = lz(texture2D(tDepC, uv).r);
      vec4 s = vec4(0.); float w = 0.;
      // (a soft match: on a slope the texels' depths differ by a few percent and it stays bilinear, no blocks; across a
      // silhouette they differ by far more and the far side drops out)
      #define VTAP(ox, oy, wb) { vec2 tc = (b + vec2(ox, oy) + .5) / uVol.yz; float k = (wb) * max(.02, 1. - abs(lz(texture2D(tDepC, tc).r) - z0) / (z0 * .12)); s += texture2D(tVol, tc) * k; w += k; }
      VTAP(0., 0., (1. - f.x) * (1. - f.y)) VTAP(1., 0., f.x * (1. - f.y)) VTAP(0., 1., (1. - f.x) * f.y) VTAP(1., 1., f.x * f.y)
      return w > 1e-6 ? s / w : texture2D(tVol, uv);
    }
    ${DOF_GLSL}
    vec3 dofAt(vec2 uv, float c) { // the half-resolution blur brought up to this pixel, each texel counting by how close its blur is to this pixel's
      vec2 g = uv * uDof.yz - .5, b = floor(g), f = g - b; vec3 s = vec3(0.); float w = 0.;
      #define DTAP(ox, oy, wb) { vec4 d = texture2D(tDof, (b + vec2(ox, oy) + .5) / uDof.yz); float k = (wb) * max(.02, 1. - abs(d.a - c) * 4.); s += d.rgb * k; w += k; }
      DTAP(0., 0., (1. - f.x) * (1. - f.y)) DTAP(1., 0., f.x * (1. - f.y)) DTAP(0., 1., (1. - f.x) * f.y) DTAP(1., 1., f.x * f.y)
      return s / max(w, 1e-6);
    }
    float cH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cH(i), cH(i + vec2(1., 0.)), f.x), mix(cH(i + vec2(0., 1.)), cH(i + vec2(1., 1.)), f.x), f.y); }
    float cF(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * cN(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    float lt(vec3 c) { return dot(c / (1. + c), vec3(.2126, .7152, .0722)); } // luma of a roughly tone-mapped colour
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.31) * 43758.5453); }
    ${FILM}
    void main() {
      vec2 px = 1. / uRes, c = vUv - .5; float r2 = dot(c, c);
      vec2 hv = vUv; if (uHeat.w > 0.) { vec2 d = (vUv - uHeat.xy) * vec2(uRes.x / uRes.y, 1.) / uHeat.z; float k = uHeat.w * exp(-d.x * d.x * 3. - max(d.y, 0.) * 1.1) * smoothstep(-.12, .1, d.y); if (k > .004) hv += (vec2(cN(d * vec2(9., 5.) - vec2(0., uTime * 6.)), cN(d * vec2(8., 6.) + vec2(7., -uTime * 7.))) - .5) * k * .03 * uHeat.z * 2.; }
      #define CTAP(o) clamp(texture2D(tCol, hv + (o)).rgb, 0., 60.)
      vec3 col = CTAP(vec2(0.));
      vec3 cE = CTAP(vec2(px.x, 0.)), cW = CTAP(-vec2(px.x, 0.)), cN = CTAP(vec2(0., px.y)), cS = CTAP(-vec2(0., px.y));
      float sharp = .18;
      if (uAA > 0.) { // without MSAA: where the contrast says there's an edge, blend along it (FXAA's idea, the cheap way)
        float lM = lt(col), lN = lt(cN), lS = lt(cS), lE = lt(cE), lW = lt(cW);
        float lMin = min(lM, min(min(lN, lS), min(lE, lW))), lMax = max(lM, max(max(lN, lS), max(lE, lW))), rng = lMax - lMin;
        if (rng > max(.03, lMax * .12)) {
          vec2 t = normalize(vec2(lS - lN, lE - lW) + 1e-5) * px;                       // along the edge
          vec3 a = (CTAP(t * .5) + CTAP(-t * .5)) * .5;
          vec3 b = (a + (CTAP(t * 1.75) + CTAP(-t * 1.75)) * .5) * .5;
          float lb = lt(b);
          col = mix(col, lb < lMin || lb > lMax ? a : b, .8);
          sharp = 0.;
        }
      }
      float dc = uDof.x > 0. ? dCoc(dLz(texture2D(tDepC, vUv).r, uDofP), uDofP) : 0.;
      col = max(col + (col - (cE + cW + cN + cS) * .25) * sharp * (1. - dc), 0.);       // light sharpening (none where it's soft)
      if (dc * uDofP.w > .3) col = mix(col, dofAt(vUv, dc), smoothstep(.3, 1.2, dc * uDofP.w)); // depth of field
      float ex = exp2(texture2D(tExp, vec2(.5)).r) * uExpK;
      if (uAO > 0.) { // contact shade: it takes the sky's light, not the sun's, so a sunlit face keeps half of it; and what's lost comes
        // back in part off the coloured surfaces round it (Jimenez et al. 2016, "Practical Realtime Strategies for Accurate Indirect Occlusion")
        float ao = mix(1., texture2D(tAO, vUv).r, uAO); ao = mix(ao, 1., .5 * smoothstep(.3, 1.1, dot(col, vec3(.2126, .7152, .0722)) * ex));
        ao = ao > .6 ? ao : .42 + .3 * ao; // never blacker than that: between blades of grass and leaves every lookup hits something, and a lawn in the shade of a house went black
        vec3 al = clamp(col / max(max(col.r, max(col.g, col.b)), 1e-4), 0., 1.) * .55, a = 2.0404 * al - .3324, b = -4.7951 * al + .6417, k = 2.7552 * al + .6903;
        col *= max(vec3(ao), ((ao * a + b) * ao + k) * ao); }
      if (uVol.x > 0.) { vec4 v = volAt(vUv); col = col * v.a + v.rgb; }                 // light in the air, and what it hides
      col = mix(col, texture2D(tBloom, vUv).rgb * uBloomN, uBloom);                     // energy-preserving bloom
      col += texture2D(tGlare, vUv).rgb * uGlare;                                       // and the star on what's far too bright
      col *= ex;
      if (uCloudSh.w > .001) { // cloud shadows sweeping over the ground: the cloud deck 1.4 km up, looked up toward the sun from each point
        float dz = texture2D(tDepC, vUv).r;
        if (dz < .99995) {
          vec4 wp = uIPV * vec4(vUv * 2. - 1., dz * 2. - 1., 1.); wp /= wp.w;
          vec3 L = normalize(uCloudSh.xyz); float tc = (1400. - wp.y) / max(L.y, .12);
          float sh;
          if (uCsC.w > .5) { vec2 q = (wp.xz + L.xz * tc - uCsC.xy) / uCsC.z; sh = (1. - texture2D(tCsh, q + .5).r) * smoothstep(.5, .42, max(abs(q.x), abs(q.y))); }
          else {
            vec2 q = (wp.xz + L.xz * tc) * .00055 + vec2(uCloudT * .0034, uCloudT * .0014);
            vec2 w = vec2(cF(q * .55 + 3.1), cF(q * .55 + 8.3)) - .5;
            sh = smoothstep(uCloudCov, uCloudCov + .2, cF(q + w * 1.1)); }
          col *= 1. - .42 * sh * uCloudSh.w;
        }
      }
      if (uSun.z > .001) { // light shafts: march toward the sun, gathering what's brighter than the exposed white (sky round
        // the sun gets through, trees, roofs and hills block it), so rays stream past whatever stands in front of the sun
        vec2 dl = (uSun.xy - vUv) * (1. / 28.); vec2 q = vUv; float dec = 1.; vec3 acc = vec3(0.);
        for (int i = 0; i < 28; i++) { q += dl; vec3 sm = texture2D(tCol, clamp(q, 0., 1.)).rgb * ex; float b = max(dot(sm, vec3(.2126, .7152, .0722)) - 1.1, 0.); acc += min(sm, vec3(8.)) * b * dec; dec *= .955; }
        col += acc * (uSun.z * (uVol.x > 0. ? .011 : .022)) * vec3(1., .82, .58);       // (half as strong over the mist's own shafts)
      }
      col *= mix(vec3(1.), vec3(1.1, 1., .86), uDusk);                                   // golden-hour white balance
      vec3 t = filmic(col);
      float l = dot(t, vec3(.2126, .7152, .0722));
      t = max(mix(vec3(l), t, 1.12 + .06 * uDusk), 0.);                                 // a little more colour
      // after dark the eye sees less colour and shifts blue (Purkinje); at golden hour the highlights warm a touch
      t = mix(t, vec3(l) * vec3(.86, .96, 1.18), uNight * .3 * (1. - smoothstep(.04, .35, l)));
      t *= mix(vec3(1.), vec3(1.05, 1., .93), uDusk * smoothstep(.15, .8, l));
      if (uGrade > 0.) { // the Sunset Western grade (STYLE.md): sun-warm highlights, rich warm-brown shadows with a hint of
        // teal, greens pushed to olive, a filmic S-curve; a crime drama shot in the desert at golden hour
        vec3 g = t; float gl = dot(g, vec3(.2126, .7152, .0722));
        g *= mix(vec3(.93, .99, 1.04), vec3(1.), smoothstep(.04, .3, gl));               // shadows: a little cool
        g += vec3(.007, .0035, -.001) * (1. - smoothstep(0., .25, gl));                     // lifted, warm-brown blacks
        float warm = clamp((g.r - g.b) / max(gl, .05) * 2.5 + .5, 0., 1.);                 // by hue: warm things go amber, the sky stays blue (orange and teal, not mauve)
        g *= mix(vec3(1.), mix(vec3(.97, 1.0, 1.03), vec3(1.07, 1.0, .86), warm), smoothstep(.35, .95, gl)); // amber highlights
        float gr = max(0., g.g - max(g.r, g.b)); g.g -= gr * .15; g.r += gr * .04;          // greens to olive and dust
        g = mix(g, g * g * (3. - 2. * g), .22);                                            // S-curve
        g = mix(vec3(dot(g, vec3(.2126, .7152, .0722))), g, .94);                           // a touch of bleach
        t = mix(t, max(g, 0.), uGrade);
      }
      t = srgb(clamp(t, 0., 1.));
      t *= mix(vec3(1.), vec3(.66, .58, .5), (.1 + .04 * uGrade) * smoothstep(.1, .62, r2 * 1.6) / .4); // vignette, burnt at the edges
      t += (h(vUv * uRes) - .5) * (.014 + .008 * uGrade);                                // grain (and no banding)
      gl_FragColor = vec4(t, 1.);
      if (uDbg > 1.5) gl_FragColor = vec4(srgb(clamp(filmic(volAt(vUv).rgb * ex), 0., 1.)), 1.); // the light in the air alone
      else if (uDbg > 0.) gl_FragColor = vec4(vec3(uAO > 0. ? texture2D(tAO, vUv).r : 1.), 1.); // the occlusion alone
    }`, CU);

  const _v4 = new THREE.Vector4();
  let aoK = 0.85;
  function ensure(size) {
    const w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1);
    if (mips.length && mips[0].width === w && mips[0].height === h && !O.ao === !aoT && !O.dof === !dofT) return;
    for (const m of mips) m.dispose(); mips.length = 0;
    for (let i = 0; i < MIPS; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(1, w >> i), Math.max(1, h >> i), { type: HF, depthBuffer: false }));
    if (aoT) for (const t of aoT) t.dispose(); aoT = null;
    if (O.ao) aoT = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false }));
    if (glareT) glareT.dispose(); glareT = new THREE.WebGLRenderTarget(mips[2].width, mips[2].height, { type: HF, depthBuffer: false });
    if (dofT) dofT.dispose(); dofT = O.dof ? new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false }) : null;
  }
  return {
    reset() { reset = true; },
    set ao(k) { aoK = k; }, get ao() { return aoK; }, dof,
    render(rt, cam, size, night) {
      ensure(size);
      const now = performance.now(), dt = lastT ? Math.min(0.25, (now - lastT) / 1000) : 0; lastT = now;
      // bloom chain down
      down0U.tSrc.value = rt.texture; down0U.uTx.value.set(1 / size.x, 1 / size.y); pass(down0, mips[0]);
      const dofR = dofT && rt.depthTexture ? O.dof * 0.5 * dof.k * Math.min(1, size.y / 1080) : 0; // half-res pixels, scaled to the screen
      if (dofR > 0.3) { dofU.tSrc.value = mips[0].texture; dofU.tDep.value = rt.depthTexture; dofU.uTx.value.set(1 / mips[0].width, 1 / mips[0].height);
        dofU.uP.value.set(cam.near, cam.far, Math.max(1, dof.focus * 3, dof.floor), dofR); pass(dofM, dofT); CU.tDof.value = dofT.texture; CU.uDof.value.set(1, dofT.width, dofT.height, 0); } else CU.uDof.value.x = 0;
      for (let i = 1; i < MIPS; i++) { downU.tSrc.value = mips[i - 1].texture; downU.uTx.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); pass(down, mips[i]); }
      // exposure, from the second smallest mip (about 40 x 20)
      adaptU.tLum.value = mips[MIPS - 2].texture; adaptU.tPrev.value = expT[expI].texture; adaptU.uDt.value = dt; adaptU.uReset.value = reset ? 1 : 0;
      adaptU.uBase.value = Math.log2(renderer.toneMappingExposure * 1.05); adaptU.uHi.value = 1.6 - 1.25 * night; // night stays night
      expI ^= 1; pass(adapt, expT[expI]); reset = false;
      glareU.tSrc.value = mips[1].texture; glareU.tExp.value = expT[expI].texture; glareU.uTx.value.set(1 / mips[2].width, 1 / mips[2].height); glareU.uExpK.value = CU.uExpK.value; pass(glareM, glareT);
      // bloom chain up
      for (let i = MIPS - 2; i >= 0; i--) { upU.tSrc.value = mips[i + 1].texture; upU.uTx.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); pass(up, mips[i], false); }
      // ambient occlusion
      if (aoT && rt.depthTexture) {
        const e = cam.projectionMatrix.elements;
        aoU.tDep.value = rt.depthTexture; aoU.uFull.value.set(size.x, size.y); aoU.uP.value.copy(_v4.set(e[0], e[5], cam.near, cam.far)); pass(aoM, aoT[0]);
        blurU.tAO.value = aoT[0].texture; blurU.uTx.value.set(1 / aoT[0].width, 1 / aoT[0].height); pass(blurM, aoT[1]);
        CU.tAO.value = aoT[1].texture; CU.uAO.value = aoK;
      } else CU.uAO.value = 0;
      CU.tBloom.value = mips[0].texture; CU.tExp.value = expT[expI].texture; CU.uAA.value = rt.samples ? 0 : 1;
      CU.tDepC.value = rt.depthTexture || null; if (!rt.depthTexture) CU.uCloudSh.value.w = 0; else CU.uIPV.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      const L = VOL && rt.depthTexture && O.vol.light && O.vol.light();
      if (L && L.castShadow && L.shadow.map && VOL.U.uMed.value.x > 1e-6) {
        const vt = VOL.render(rt.depthTexture, cam, size, L);
        CU.tVol.value = vt.texture; CU.uVol.value.set(1, vt.width, vt.height, 0); CU.uVolZ.value.set(cam.near, cam.far);
      } else CU.uVol.value.x = 0;
      CU.uBloom.value = 0.05 + night * 0.06; CU.tGlare.value = glareT.texture; CU.uGlare.value = 0.03 + night * 0.022;
      pass(comp, null);
    },
    // what the eye adaptation sees (reads back its 1x1 target: for tests, never every frame)
    debug() {
      const half = FT !== THREE.FloatType, b = half ? new Uint16Array(4) : new Float32Array(4); renderer.readRenderTargetPixels(expT[expI], 0, 0, 1, 1, b);
      const f = half ? THREE.DataUtils.fromHalfFloat : x => x;
      return { ev: +f(b[0]).toFixed(3), meanLog2Lum: +f(b[1]).toFixed(3), target: +f(b[2]).toFixed(3), base: +adaptU.uBase.value.toFixed(3) };
    },
    heat(x, y, r, k) { CU.uHeat.value.set(x, y, Math.max(r, 1e-3), k); }, // src/guns/fx.js
    get last() { return mips.length ? { tex: mips[1].texture, k: 1 / (MIPS - 1) } : null; }, // the frame before, a quarter of its size and blurred (times k): what guns reflect
    U: { CU, adaptU, aoU }, VOL,
  };
}
