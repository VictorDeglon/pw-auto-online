// The look. The scene renders into an HDR target, then full-screen passes finish the picture. Four levels:
//   0 off        render straight to the screen (three's own ACES), fastest
//   1 clean      ACES, a little extra saturation, teal shadows / warm highlights, light sharpening, vignette, grain
//   2 stylized   clean + ink outlines where depth jumps (within ~150 m) and a hint of cel banding: half cartoon
//   3 realistic  no ink, no banding (STYLE.md: sharp and saturated). Rays through the picture for the shade in corners, the
//                colour that bounces, contact shadows and reflections (src/rays.js; Medium and up). What's brighter than
//                white glows in its own colour, from a mip chain at half resolution, and nothing else does; a fine star of
//                glare on what's several times brighter (a bulb, a headlight, sun on chrome), eye adaptation (the exposure
//                follows the average brightness of the frame, smoothly, worked out on the GPU so nothing is read back),
//                Unreal's filmic curve, the grade and a vignette; then a last pass for the edges: smoothed along their
//                length, sharpened by contrast. Light in the air: shafts through a shadow-mapped mist (src/volumetrics.js;
//                Medium and up). Depth of field (High and up): what's far off goes a little soft, what you're near stays
//                sharp (R.dof).
//                sharp from one moving thing to the next: motion blur (R.blur), the short streak a film camera's shutter leaves.
//   const post = createPost(THREE, renderer, camera, level, { msaa, ao })   post.render(scene, camera, night)
//   vol: { steps, div, light() } the mist's march (steps, 1 / resolution) and the light whose shadow map it reads
//   dof: the widest blur of the far field in full-resolution pixels (0 = none). R.dof.focus: metres to what the camera
//   looks at (index.html sets it each frame), R.dof.k: how strong (1 in play, more for the showroom's car-ad look),
//   R.dof.floor: the blur never starts nearer than this (70 m in play, so the road ahead stays sharp).
//   blur: how many looks along a streak (0 = no motion blur). R.blur.on, .shutter (s), .turn (how much turning on the spot counts), .max (the longest streak, of the picture's height); R.blur.of(key, x, y, z, r, floor): something
//   that moves by itself: a ball round it, down to its floor (so the road under a car is not the car), every frame before render.
//   msaa: samples for the realistic look's HDR target (4 on High+). 0 = no MSAA, edge-directed AA in the composite
//   instead (Medium: 4x MSAA cost ~2.5 ms a frame on the dev Mac, the edge AA a fraction of that).
//   post.setLevel(n)   post.U.* (uniforms index.html sets: uDusk)   post.debug() -> what the eye adaptation sees
import { T } from './settings.js';
import { createVolumetrics } from './volumetrics.js';
import { createRays } from './rays.js';
export function createPost(THREE, renderer, camera, level = 2, opts = {}) {
  const O = { msaa: 4, ao: false, vol: null, dof: 0, blur: 0, ...opts };
  const size = new THREE.Vector2();
  const webgl2 = renderer.capabilities.isWebGL2;
  let rt = null, rtKind = '';
  // ink and ambient occlusion read the depth texture. Ink has always run without MSAA (the outlines hide most of the
  // jaggies); the realistic look keeps 4x MSAA and three resolves the depth into the depth texture with the colour.
  function wantKind() { return level === 3 ? (O.msaa && webgl2 ? 'm' + O.msaa : 's') + (O.ao || O.vol || O.dof || O.blur || O.lite ? 'd' : '') : level === 2 ? 'sd' : 'm4'; }
  function makeTarget(kind) {
    renderer.getDrawingBufferSize(size);
    const t = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: kind[0] === 'm' && webgl2 ? parseInt(kind.slice(1)) : 0 });
    if (kind.includes('d') || level !== 3) { t.depthTexture = new THREE.DepthTexture(size.x, size.y); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  }
  const U = {
    tCol: { value: null }, tDep: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
    uNear: { value: camera.near }, uFar: { value: camera.far }, uExp: { value: 1 }, uInk: { value: 1 }, uFx: { value: 1 }, uNight: { value: 0 }, uDusk: { value: 0 }, uDbg: { value: 0 },
    uSun: { value: new THREE.Vector3(0.5, 0.5, 0) }, uGrade: { value: 1 }, uTune: { value: new THREE.Vector4(1, 1, 1, 0) }, uCorn: { value: 1 }, uGrainK: { value: 1 }, // sun on screen (uv, strength) for the light shafts; the colour grade's strength
    uCloudSh: { value: new THREE.Vector4(0, 1, 0, 0) }, uCloudT: { value: 0 }, uCloudCov: { value: 0.75 }, tCsh: { value: null }, uCsC: { value: new THREE.Vector4(0, 0, 1, 0) }, // cloud shadows: sun direction + strength, wind time, cover threshold
  };
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: VS,
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2D;
      uniform sampler2D tCol, tDep; uniform vec2 uRes; uniform float uTime, uNear, uFar, uExp, uInk, uFx, uNight, uDusk, uDbg, uCorn, uGrainK; uniform vec4 uTune; varying vec2 vUv;
      vec3 tune(vec3 t) { t = pow(max(t, 0.), vec3(1. / uTune.x)); t = (t - .5) * uTune.y + .5; t = mix(vec3(dot(t, vec3(.2126, .7152, .0722))), t, uTune.z); return clamp(t * vec3(1. + .07 * uTune.w, 1., 1. - .1 * uTune.w), 0., 1.); }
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
        t = tune(t) * (1. - uFx * uCorn * .18 * smoothstep(.12, .6, r2 * 1.6)); // the player's settings, and the vignette
        t += (h(vUv * uRes) - .5) * .035 * min(uGrainK, 3.) * uFx; // grain, after the curve so it reads in the darks too
        gl_FragColor = vec4(t, 1.);
        if (uDbg > 0.) { float d0 = lin(vUv), dr = lin(vUv + vec2(px.x, 0.)); gl_FragColor = vec4(d0 / 50., abs(dr - d0) / max(d0, 1.) * 10., texture2D(tDep, vUv).x, 1.); }
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const pscene = new THREE.Scene(); pscene.add(quad); const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const R = realistic(THREE, renderer, U, O, VS);
  function setLevel(n) { level = n; U.uInk.value = n === 2 ? 1 : 0; U.uFx.value = n >= 1 ? 1 : 0; if (rt && (!n || rtKind !== wantKind())) { rt.dispose(); rt = null; } if (n === 3) R.reset(); }
  const tune = () => { U.uTune.value.set(T.light, T.contrast, T.colour, T.warm); U.uCorn.value = T.corners; U.uGrainK.value = T.grain; U.uGrade.value = T.grade; R.tune(); }; // the picture settings (src/settings.js)
  tune(); setLevel(level);
  return {
    tune,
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
      // (Unreal takes 7% of the colour out here; we want it)
      return max(fromAP1 * max(tone, 0.), 0.);
    }`;
})();

function realistic(THREE, renderer, U, O, VS) {
  const HF = THREE.HalfFloatType;
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(fsq); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (m, target, clear = true) => { fsq.material = m; renderer.setRenderTarget(target); const ac = renderer.autoClear; renderer.autoClear = clear; renderer.render(qs, qc); renderer.autoClear = ac; };
  const sm = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'precision highp float; precision highp sampler2D;\nvarying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, ...extra });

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
  const downU = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, tExp: { value: null }, uExpK: { value: 1 }, uOver: { value: -1 } }; // uOver: only what's this many times brighter than white goes on (the first step; below 0: all of it)
  const down = sm(/* glsl */`
    uniform sampler2D tSrc, tExp; uniform vec2 uTx; uniform float uExpK, uOver; float ex;
    vec3 hot(vec3 c) { if (uOver < 0.) return c; float l = max(c.r, max(c.g, c.b)) * ex, k = max(l - uOver, 0.); return c * (k * k / (k + .35)) / max(l, 1e-4); } // (by its strongest colour: a red lamp glows as well as a white one)
    #define TAP(x, y) hot(texture2D(tSrc, vUv + uTx * vec2(x, y)).rgb)
    void main() {
      ex = uOver < 0. ? 1. : exp2(texture2D(tExp, vec2(.5)).r) * uExpK;
      ${TAPS}
      float aE = texture2D(tSrc, vUv).a, aJ = texture2D(tSrc, vUv + uTx * vec2(-1., 1.)).a, aK = texture2D(tSrc, vUv + uTx * vec2(1., 1.)).a;
      float aL = texture2D(tSrc, vUv + uTx * vec2(-1., -1.)).a, aM = texture2D(tSrc, vUv + uTx * vec2(1., -1.)).a;
      vec3 s = E * .125 + (A + C + G + I) * .03125 + (B + D + F + H) * .0625 + (J + K + L + M) * .125;
      gl_FragColor = vec4(s, (aJ + aK + aL + aM) * .2 + aE * .2);
    }`, downU);
  // upsample: a 3x3 tent of the smaller mip added onto the bigger one (alpha left alone: it's the luminance)
  const upU = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uK: { value: 0.72 } }; // uK: how much of the wider glow each step keeps (tight round the source, a faint skirt)
  const up = sm(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx; uniform float uK;
    void main() {
      vec3 s = texture2D(tSrc, vUv).rgb * 4.;
      s += (texture2D(tSrc, vUv + vec2(uTx.x, 0.)).rgb + texture2D(tSrc, vUv - vec2(uTx.x, 0.)).rgb + texture2D(tSrc, vUv + vec2(0., uTx.y)).rgb + texture2D(tSrc, vUv - vec2(0., uTx.y)).rgb) * 2.;
      s += texture2D(tSrc, vUv + uTx).rgb + texture2D(tSrc, vUv - uTx).rgb + texture2D(tSrc, vUv + vec2(uTx.x, -uTx.y)).rgb + texture2D(tSrc, vUv + vec2(-uTx.x, uTx.y)).rgb;
      gl_FragColor = vec4(s * uK / 16., 0.);
    }`, upU, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

  // ---- glare: what a lens or an eye does with something far too bright. At an eighth of the size, only what is over T times white
  // goes along six short rays, its colours parting a little on the way out. One pass, 49 reads at 1/64 of the pixels.
  const glareU = { tSrc: { value: null }, tExp: { value: null }, uTx: { value: new THREE.Vector2() }, uT: { value: 4.5 }, uExpK: { value: 1 } };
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
  const adaptU = { tLum: { value: null }, tPrev: { value: null }, uDt: { value: 0 }, uReset: { value: 1 }, uBase: { value: 0 }, uKey: { value: Math.log2(0.185) }, uAdapt: { value: 0.65 }, uLo: { value: -1.4 }, uHi: { value: 1.6 } };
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

  // ---- rays through the picture (src/rays.js): the shade in corners and the colour that bounces, contact shadows, reflections
  const RAYS = O.ao && renderer.capabilities.isWebGL2 ? createRays(THREE, pass, sm, { n: O.ao }) : null, sun = { near: null, far: null, dir: new THREE.Vector3(0, 1, 0), k: 1 }; // sun: whose shadow maps (index.html sets it), k: how much of the light on a sunlit thing is the sun's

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
    tCol: U.tCol, uRes: U.uRes, uTime: U.uTime, uNight: U.uNight, uDusk: U.uDusk, tBloom: { value: null }, tGlare: { value: null }, uGlare: { value: 0 }, tExp: { value: null }, tAO: { value: null }, tSunR: { value: null }, tMir: { value: null }, uRays: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBloom: { value: 0.5 }, uBloomTx: { value: new THREE.Vector2() }, uExpK: { value: 1 }, uAO: { value: 0 }, uDbg: { value: 0 }, uAA: { value: 0 },
    uSun: U.uSun, uGrade: U.uGrade, uTune: U.uTune, uCorn: U.uCorn, tDepC: { value: null }, uIPV: { value: new THREE.Matrix4() }, uCloudSh: U.uCloudSh, uCloudT: U.uCloudT, uCloudCov: U.uCloudCov, tCsh: U.tCsh, uCsC: U.uCsC,
    tVol: { value: null }, uVol: { value: new THREE.Vector4(0, 1, 0.1, 1000) }, // on, resolution x, y, ...: near and far in uVolZ
    tDof: { value: null }, uDof: { value: new THREE.Vector4(0, 0, 0, 0) }, uDofP: dofU.uP, // on, half-res size; near, far, focus, blur
    uVolZ: { value: new THREE.Vector2(0.1, 1000) }, uHeat: { value: new THREE.Vector4() }, // the air over a hot barrel: where on the screen, how wide, how strong (heat below)
  };
  const comp = sm(/* glsl */`
    uniform sampler2D tCsh; uniform vec4 uCsC; // the shadows of the clouds with depth (src/clouds.js): centre x and z, width, on
    uniform vec4 uTune; uniform float uCorn; vec3 tune(vec3 t) { t = pow(max(t, 0.), vec3(1. / uTune.x)); t = (t - .5) * uTune.y + .5; t = mix(vec3(dot(t, vec3(.2126, .7152, .0722))), t, uTune.z); return clamp(t * vec3(1. + .07 * uTune.w, 1., 1. - .1 * uTune.w), 0., 1.); }
    uniform sampler2D tCol, tBloom, tGlare, tExp, tAO, tSunR, tMir, tDepC, tVol, tDof; uniform vec4 uRays; uniform vec2 uBloomTx; uniform vec4 uDof, uDofP; uniform vec2 uRes, uVolZ; uniform float uTime, uNight, uDusk, uBloom, uGlare, uExpK, uAO, uDbg, uGrade, uCloudT, uCloudCov; uniform vec3 uSun; uniform vec4 uCloudSh, uVol, uHeat; uniform mat4 uIPV;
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
      float dc = uDof.x > 0. ? dCoc(dLz(texture2D(tDepC, vUv).r, uDofP), uDofP) : 0.;
      if (dc * uDofP.w > .3) col = mix(col, dofAt(vUv, dc), smoothstep(.3, 1.2, dc * uDofP.w)); // depth of field
      float ex = exp2(texture2D(tExp, vec2(.5)).r) * uExpK;
      if (uAO > 0.) { // what the rays found (src/rays.js). Corners lose the sky's light, not the sun's, so a sunlit face keeps half of it; and they get back what the
        // things round them throw on them, in their colour (the surface's own colour comes back too: Jimenez et al. 2016, "Practical Realtime Strategies for Accurate Indirect Occlusion")
        vec4 g = texture2D(tAO, vUv); float ao = mix(1., g.a, uAO), sunny = smoothstep(.35, 1.2, dot(col, vec3(.2126, .7152, .0722)) * ex); ao = mix(ao, 1., .5 * sunny);
        ao = ao > .55 ? ao : .36 + .345 * ao; // never blacker than that: between blades of grass and leaves every ray hits something, and a lawn in the shade of a house went black
        vec3 al = clamp(col / max(max(col.r, max(col.g, col.b)), 1e-4), 0., 1.), am = al * .55, a = 2.0404 * am - .3324, b = -4.7951 * am + .6417, k = 2.7552 * am + .6903;
        if (uRays.y > 0.) col *= mix(vec3(1.), vec3(.3, .36, .46), texture2D(tSunR, vUv).r * uRays.y); // the contact shadow: down to what the sky gives
        col = col * max(vec3(ao), ((ao * a + b) * ao + k) * ao) + g.rgb * al * uRays.x;
        if (uRays.z > 0.) { vec4 m = texture2D(tMir, vUv); col = col * (1. - m.a * uRays.z) + m.rgb * uRays.z; } }
      if (uVol.x > 0.) { vec4 v = volAt(vUv); col = col * v.a + v.rgb; }                 // light in the air, and what it hides
      { vec2 b = uBloomTx * .5; col += (texture2D(tBloom, vUv + b).rgb + texture2D(tBloom, vUv - b).rgb + texture2D(tBloom, vUv + vec2(b.x, -b.y)).rgb + texture2D(tBloom, vUv + vec2(-b.x, b.y)).rgb) * .25 * uBloom; } // the lights' glow, on top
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
        vec2 dl = (uSun.xy - vUv) * (1. / ${O.lite ? '10' : '28'}.); vec2 q = vUv; float dec = 1.; vec3 acc = vec3(0.);
        for (int i = 0; i < ${O.lite ? 10 : 28}; i++) { q += dl; vec3 sm = texture2D(tCol, clamp(q, 0., 1.)).rgb * ex; float b = max(dot(sm, vec3(.2126, .7152, .0722)) - 1.1, 0.); acc += min(sm, vec3(8.)) * b * dec; dec *= ${O.lite ? '.879' : '.955'}; }
        col += acc * (uSun.z * (uVol.x > 0. ? .011 : ${O.lite ? '.0616' : '.022'})) * vec3(1., .82, .58);       // (half as strong over the mist's own shafts)
      }
      col *= mix(vec3(1.), vec3(1.1, 1., .86), uDusk);                                   // golden-hour white balance
      vec3 t = filmic(col);
      float l = dot(t, vec3(.2126, .7152, .0722));
      { float mx = max(t.r, max(t.g, t.b)), sat = (mx - min(t.r, min(t.g, t.b))) / max(mx, 1e-3); float warmK = smoothstep(0., .35, (t.r - t.b) / max(mx, 1e-3)) * smoothstep(-.1, .12, (t.r - t.g) / max(mx, 1e-3)), blueK = smoothstep(.05, .4, (t.b - t.r) / max(mx, 1e-3));
        t = max(mix(vec3(l), t, mix(1., 1.38 - .2 * sat - warmK * (.06 + .26 * smoothstep(.35, .85, sat)) - blueK * .22, 1. - .75 * uNight * (1. - smoothstep(.05, .3, l)))), 0.); } // colour: more for what is dull than for what is strong already, least for strong warm ones and the sky
      // after dark the eye sees less colour and shifts blue (Purkinje); at golden hour the highlights warm a touch
      t = mix(t, vec3(l) * vec3(.86, .96, 1.18), uNight * .3 * (1. - smoothstep(.04, .35, l)));
      t *= mix(vec3(1.), vec3(1.05, 1., .93), uDusk * smoothstep(.15, .8, l));
      if (uGrade > 0.) { // the Sunset Western grade (STYLE.md): sun-warm highlights, rich warm-brown shadows with a hint of
        // teal, greens pushed to olive, a filmic S-curve; a crime drama shot in the desert at golden hour
        vec3 g = t; float gl = dot(g, vec3(.2126, .7152, .0722));
        g *= mix(vec3(.965, .99, 1.03), vec3(1.), smoothstep(.03, .32, gl));              // shadows: a breath of blue
        float warm = clamp((g.r - g.b) / max(gl, .05) * 2.5 + .5, 0., 1.);                 // by hue: warm things go amber, the sky stays blue (orange and teal, not mauve)
        g *= mix(vec3(1.), mix(vec3(.96, 1.0, 1.04), vec3(1.05, 1.0, .94), warm), smoothstep(.35, .95, gl)); // amber highlights
        float shade = (1. - uNight) * (1. - .5 * uDusk) * (1. - clamp((g.b - g.r) / max(gl, .05) * 1.6 - .12, 0., 1.)) * (1. - smoothstep(.03, .3, gl)); g = mix(vec3(dot(g, vec3(.2126, .7152, .0722))), g, 1. - .1 * shade) * (1. + .3 * shade); // by day the shade is open, and never without its blue (STYLE.md)
        float gr = max(0., g.g - max(g.r, g.b)); g.g -= gr * .05; g.r += gr * .02;          // greens: a hair toward olive
        { float mg = max(0., min(g.r, g.b) - g.g); g.g += mg * .65; g.b -= mg * .1; float mx = max(g.r, max(g.g, g.b)), sat = (mx - min(g.r, min(g.g, g.b))) / max(mx, 1e-3); g.b -= max(0., g.b - .84 * g.g) * smoothstep(0., .05, g.r - g.b) * (1. - smoothstep(.2, .45, sat)) * .75; }           // no mauve: what the pink of dusk leaves in the greys goes warm
        g = mix(g, g * g * (3. - 2. * g), .28);                                            // S-curve
        t = mix(t, max(g, 0.), uGrade);
      }
      t = srgb(clamp(t, 0., 1.));
      t = tune(t) * (1. - uCorn * .16 * smoothstep(.12, .62, r2 * 1.6));                 // the player's settings (src/settings.js), and a light vignette
      gl_FragColor = vec4(t, 1.);
      if (uDbg > 1.5) gl_FragColor = vec4(srgb(clamp(filmic(volAt(vUv).rgb * ex), 0., 1.)), 1.); // the light in the air alone
      else if (uDbg > 0.) gl_FragColor = vec4(uDbg < .6 ? texture2D(tAO, vUv).rgb * ex : uDbg < .8 ? texture2D(tSunR, vUv).rrr : uDbg < .9 ? texture2D(tMir, vUv).rgb * ex : vec3(uAO > 0. ? texture2D(tAO, vUv).a : 1.), 1.); // the occlusion alone (0.5: what bounces, 0.7: contact shadows, 0.85: reflections)
    }`, CU);

  // ---- the edges, on the finished picture: without MSAA each is followed to its ends and blended by how far along it is (Lottes' FXAA 3.11, eight
  // steps), so a gutter line or a wire is straight; then sharpened by contrast (AMD's FidelityFX CAS: most where there's little, none where it would clip)
  const finU = { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uAA: { value: 0 }, uCrisp: { value: 0.75 }, uTime: U.uTime, uGrain: { value: 0.006 } };
  const fin = sm(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTx; uniform float uAA, uCrisp, uTime, uGrain;
    #define S(o) texture2D(tSrc, vUv + (o) * uTx).rgb
    float lu(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.31) * 43758.5453); }
    void main() {
      vec3 e = S(vec2(0.)), b = S(vec2(0., 1.)), d = S(vec2(-1., 0.)), f = S(vec2(1., 0.)), g = S(vec2(0., -1.)), c = e; float crisp = uCrisp;
      if (uAA > 0.) {
        float M = lu(e), n = lu(b), s = lu(g), w = lu(d), t = lu(f), hi = max(M, max(max(n, s), max(w, t))), lo = min(M, min(min(n, s), min(w, t))), r = hi - lo;
        if (r > max(.035, hi * .11)) {
          float nw = lu(S(vec2(-1., 1.))), ne = lu(S(vec2(1., 1.))), sw = lu(S(vec2(-1., -1.))), se = lu(S(vec2(1., -1.)));
          bool hz = (abs(n + s - 2. * M) * 2. + abs(nw + sw - 2. * w) + abs(ne + se - 2. * t)) >= (abs(w + t - 2. * M) * 2. + abs(nw + ne - 2. * n) + abs(sw + se - 2. * s));
          float A = hz ? n : w, B = hz ? s : t, gA = abs(A - M), gB = abs(B - M); vec2 st = hz ? vec2(0., 1.) : vec2(-1., 0.); float av = .5 * (A + M), gr = gA; if (gB > gA) { st = -st; av = .5 * (B + M); gr = gB; } gr *= .25;
          vec2 al = hz ? vec2(1., 0.) : vec2(0., 1.), p1 = st * .5, p2 = p1; float e1 = 0., e2 = 0., l1 = 0., l2 = 0.; bool d1 = false, d2 = false;
          for (int i = 0; i < 8; i++) { float q = i < 3 ? 1. : i < 6 ? 2. : 4.; if (!d1) { p1 -= al * q; l1 += q; e1 = lu(S(p1)) - av; d1 = abs(e1) >= gr; } if (!d2) { p2 += al * q; l2 += q; e2 = lu(S(p2)) - av; d2 = abs(e2) >= gr; } if (d1 && d2) break; }
          float near = min(l1, l2), end = l1 < l2 ? e1 : e2, o = ((M - av < 0.) != (end < 0.)) ? .5 - near / (l1 + l2) : 0.;
          float sub = clamp(abs((2. * (n + s + w + t) + nw + ne + sw + se) / 12. - M) / r, 0., 1.); sub = sub * sub * (3. - 2. * sub); o = max(o, sub * sub * .32); c = S(st * o); crisp *= .6;
        }
      }
      vec3 mn = min(e, min(min(b, d), min(f, g))), mx = max(e, max(max(b, d), max(f, g))), am = sqrt(clamp(min(mn, 1. - mx) / max(mx, 1e-3), 0., 1.)), k = am * -(.05 + .13 * crisp);
      c = clamp((c + (b + d + f + g) * k) / (1. + 4. * k), 0., 1.);
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) * uGrain, 1.);
    }`, finU);
  let outT = null;

  // ---- motion blur: how far each dot moved on the screen since the last picture, as much of it as a film camera's shutter is open for. First the speed map, at half resolution: every dot is put back where it was, by its depth and the last
  // picture's camera. What has a way of its own (your car, the traffic round you) is said each frame, as balls that moved so far (blur.of): so the car you follow stays sharp and the road streaks past under it. Then the picture is averaged
  // along that way; a dot that didn't move doesn't smear onto its neighbours. Turning on the spot counts for less than driving: you look round quicker than a cameraman pans. In light, not in display values, so a lamp draws a bright streak.
  const WHO = 8, blur = { on: true, shutter: 1 / 100, turn: 0.4, max: 0.02, dt: 0, who: [], of(key, x, y, z, r, floor = -1e3) { blur.who.push([key, x, y, z, r, floor]); } }, mv4 = () => Array.from({ length: WHO }, () => new THREE.Vector4());
  const mvU = { tDep: { value: null }, uIR: { value: new THREE.Matrix4() }, uPR: { value: new THREE.Matrix4() }, uShift: { value: new THREE.Vector3() }, uK: { value: new THREE.Vector4(1, 0.02, 0.4, 1) }, uWho: { value: mv4() }, uHow: { value: mv4() } };
  const mvM = sm(/* glsl */`
    uniform highp sampler2D tDep; uniform mat4 uIR, uPR; uniform vec3 uShift; uniform vec4 uK, uWho[${WHO}], uHow[${WHO}]; // uK: share of the frame, longest streak (of the height), turning, width over height
    void main() {
      vec4 p = uIR * vec4(vec3(vUv, texture2D(tDep, vUv).r) * 2. - 1., 1.); vec3 P = p.xyz / p.w, Q = P + uShift; // from this camera, and where the last one saw it
      for (int i = 0; i < ${WHO}; i++) { vec4 b = uWho[i]; if (b.w <= 0.) break; vec3 e = P - b.xyz; if (dot(e, e) < b.w * b.w && P.y > uHow[i].w) { Q -= uHow[i].xyz; break; } }
      vec4 a = uPR * vec4(Q, 1.), r = uPR * vec4(P, 1.); vec2 v = vec2(0.);
      if (a.w > 0. && r.w > 0.) { v = vUv - (a.xy / a.w * .5 + .5); vec2 t = vUv - (r.xy / r.w * .5 + .5); float lt = length(t), lr = length(v - t);
        v *= uK.x * mix(1., uK.z, lt / (lt + lr + 1e-6)); float l = length(v * vec2(uK.w, 1.)); v *= min(1., uK.y / max(l, 1e-6)); }
      gl_FragColor = vec4(v, 0., 1.);
    }`, mvU);
  const mbU = { tSrc: { value: null }, tVel: { value: null }, uTx: finU.uTx };
  const mbM = sm(/* glsl */`
    uniform sampler2D tSrc, tVel; uniform vec2 uTx;
    void main() {
      vec2 v = texture2D(tVel, vUv).xy; vec3 c = texture2D(tSrc, vUv).rgb; float vv = dot(v, v), n = length(v / uTx);
      if (n > 1.) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5, w = 1.; vec3 s = c * c;
        for (int i = 0; i < ${O.blur || 8}; i++) { vec2 q = clamp(vUv + v * ((float(i) + .5 + j) / ${(O.blur || 8).toFixed(1)} - .5), 0., 1.); float k = clamp(dot(texture2D(tVel, q).xy, v) / vv * 1.6 - .3, 0., 1.); vec3 t = texture2D(tSrc, q).rgb; s += t * t * k; w += k; }
        c = mix(c, sqrt(s / w), smoothstep(1., 2.5, n)); }
      gl_FragColor = vec4(c, 1.);
    }`, mbU);
  let velT = null, blurT = null, was = new Map(); const eye = new THREE.Vector3(), eye0 = new THREE.Vector3(), rot = new THREE.Matrix4(), PV0 = new THREE.Matrix4(); let eyeOf = null;
  // -> the picture to go on with: blurred, or as it came when nothing moved enough to show
  function shutter(rt, cam, size, dt) {
    const who = blur.who, now = new Map(); blur.who = []; if (blur.dt) dt = blur.dt; eye.setFromMatrixPosition(cam.matrixWorld); let go = !!(O.blur && blur.on && rt.depthTexture) && eyeOf === cam && dt > 0 && dt < 0.12 && eye.distanceToSquared(eye0) < 64; // (a cut, a stall: no streaks)
    for (const q of who) now.set(q[0], q);
    if (go) {
      mvU.uShift.value.copy(eye).sub(eye0); mvU.uPR.value.copy(PV0); rot.extractRotation(cam.matrixWorld); mvU.uIR.value.copy(rot).multiply(cam.projectionMatrixInverse); mvU.uK.value.set(Math.min(1, blur.shutter / dt), blur.max, blur.turn, size.x / size.y); let n = 0;
      who.sort((a, b) => (a[1] - eye.x) ** 2 + (a[3] - eye.z) ** 2 - (b[1] - eye.x) ** 2 - (b[3] - eye.z) ** 2); // (the nearest eight, where the camera is not inside)
      for (const [k, x, y, z, r, f] of who) { const p = was.get(k); if (n >= WHO) break; if (!p || Math.abs(x - p[1]) + Math.abs(z - p[3]) > 8) continue; mvU.uWho.value[n].set(x - eye.x, y - eye.y, z - eye.z, r); mvU.uHow.value[n++].set(x - p[1], y - p[2], z - p[3], f - eye.y); }
      if (n < WHO) mvU.uWho.value[n].w = 0;
      mvU.tDep.value = rt.depthTexture; const w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1);
      if (!velT || velT.width !== w || velT.height !== h) { if (velT) { velT.dispose(); blurT.dispose(); } velT = new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); blurT = new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false }); }
      // nothing to see when neither the camera nor anything near it moved a dot's width
      const still = mvU.uShift.value.lengthSq() < 1e-6 && (_m4.multiplyMatrices(cam.projectionMatrix, _m5.copy(rot).transpose()), PV0.elements.every((v, i) => Math.abs(v - _m4.elements[i]) < 2e-4)) && !who.some(q => { const p = was.get(q[0]); return p && Math.abs(q[1] - p[1]) + Math.abs(q[3] - p[3]) > 0.02; });
      if (still) go = false; else { pass(mvM, velT); mbU.tSrc.value = outT.texture; mbU.tVel.value = velT.texture; pass(mbM, blurT); }
    }
    was = now; eyeOf = cam; eye0.copy(eye); rot.extractRotation(cam.matrixWorld); PV0.multiplyMatrices(cam.projectionMatrix, rot.transpose()); return go ? blurT : outT;
  }

  const _v4 = new THREE.Vector4(), _m4 = new THREE.Matrix4(), _m5 = new THREE.Matrix4();
  let aoK = 0.85;
  function ensure(size) {
    const w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1);
    if (mips.length && mips[0].width === w && mips[0].height === h && !O.dof === !dofT) return;
    for (const m of mips) m.dispose(); mips.length = 0;
    for (let i = 0; i < MIPS; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(1, w >> i), Math.max(1, h >> i), { type: HF, depthBuffer: false }));
    if (glareT) glareT.dispose(); glareT = new THREE.WebGLRenderTarget(mips[2].width, mips[2].height, { type: HF, depthBuffer: false });
    if (outT) outT.dispose(); outT = new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false });
    if (dofT) dofT.dispose(); dofT = O.dof ? new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false }) : null;
  }
  return {
    reset() { reset = true; },
    set ao(k) { aoK = k; }, get ao() { return aoK; }, dof, sun, blur, less: 0, // less: what a slow machine leaves out (src/gfx.js makeKeeper: 1 the lens, 2 the mist's shafts, 3 the traced shade)
    render(rt, cam, size, night) {
      ensure(size);
      const now = performance.now(), dt = lastT ? Math.min(0.25, (now - lastT) / 1000) : 0; lastT = now;
      // bloom chain down
      down0U.tSrc.value = rt.texture; down0U.uTx.value.set(1 / size.x, 1 / size.y); pass(down0, mips[0]);
      const less = this.less, dofR = dofT && rt.depthTexture && less < 1 ? O.dof * 0.5 * dof.k * Math.min(1, size.y / 1080) : 0; // half-res pixels, scaled to the screen
      if (dofR > 0.3) { dofU.tSrc.value = mips[0].texture; dofU.tDep.value = rt.depthTexture; dofU.uTx.value.set(1 / mips[0].width, 1 / mips[0].height);
        dofU.uP.value.set(cam.near, cam.far, Math.max(1, dof.focus * 3, dof.floor), dofR); pass(dofM, dofT); CU.tDof.value = dofT.texture; CU.uDof.value.set(1, dofT.width, dofT.height, 0); } else CU.uDof.value.x = 0;
      downU.tExp.value = expT[expI].texture; downU.uExpK.value = CU.uExpK.value;
      for (let i = 1; i < MIPS; i++) { downU.uOver.value = i === 1 ? 1.7 - 0.85 * night : -1; downU.tSrc.value = mips[i - 1].texture; downU.uTx.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); pass(down, mips[i]); }
      // exposure, from the second smallest mip (about 40 x 20)
      adaptU.tLum.value = mips[MIPS - 2].texture; adaptU.tPrev.value = expT[expI].texture; adaptU.uDt.value = dt; adaptU.uReset.value = reset ? 1 : 0;
      adaptU.uBase.value = Math.log2(renderer.toneMappingExposure * 1.05); adaptU.uHi.value = 1.6 - 1.25 * night; // night stays night
      expI ^= 1; pass(adapt, expT[expI]); reset = false;
      glareU.tSrc.value = mips[1].texture; glareU.tExp.value = expT[expI].texture; glareU.uTx.value.set(1 / mips[2].width, 1 / mips[2].height); glareU.uExpK.value = CU.uExpK.value; pass(glareM, glareT);
      // bloom chain up
      for (let i = MIPS - 2; i >= 1; i--) { upU.tSrc.value = mips[i + 1].texture; upU.uTx.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); pass(up, mips[i], false); }
      // rays: ambient occlusion
      if (RAYS && rt.depthTexture && less < 3) {
        RAYS.render(rt, mips[0].texture, cam, size, { near: sun.near, far: sun.far, sunDir: sun.dir, mirrors: true, exp: expT[expI].texture, expK: CU.uExpK.value });
        CU.tAO.value = RAYS.gi.texture; CU.uAO.value = aoK; CU.uRays.value.set(0.5, RAYS.sun ? sun.k : 0, RAYS.mirror ? 1 : 0, 0); if (RAYS.sun) CU.tSunR.value = RAYS.sun.texture; if (RAYS.mirror) CU.tMir.value = RAYS.mirror.texture;
      } else { CU.uAO.value = 0; CU.uRays.value.set(0, 0, 0, 0); }
      CU.tBloom.value = mips[1].texture; CU.uBloomTx.value.set(1 / mips[1].width, 1 / mips[1].height); CU.tExp.value = expT[expI].texture; finU.uAA.value = rt.samples ? 0 : 1;
      CU.tDepC.value = rt.depthTexture || null; if (!rt.depthTexture) CU.uCloudSh.value.w = 0; else CU.uIPV.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      const L = VOL && rt.depthTexture && less < 2 && O.vol.light && O.vol.light();
      if (L && L.castShadow && L.shadow.map && VOL.U.uMed.value.x > 1e-6) {
        const vt = VOL.render(rt.depthTexture, cam, size, L);
        CU.tVol.value = vt.texture; CU.uVol.value.set(1, vt.width, vt.height, 0); CU.uVolZ.value.set(cam.near, cam.far);
      } else CU.uVol.value.x = 0;
      CU.uBloom.value = (0.42 + night * 0.65) * T.glow; CU.tGlare.value = glareT.texture; CU.uGlare.value = (0.03 + night * 0.022) * T.glow;
      pass(comp, outT); finU.uTx.value.set(1 / size.x, 1 / size.y); finU.tSrc.value = shutter(rt, cam, size, less ? 0 : dt).texture; pass(fin, null);
    },
    // what the eye adaptation sees (reads back its 1x1 target: for tests, never every frame)
    debug() {
      const half = FT !== THREE.FloatType, b = half ? new Uint16Array(4) : new Float32Array(4); renderer.readRenderTargetPixels(expT[expI], 0, 0, 1, 1, b);
      const f = half ? THREE.DataUtils.fromHalfFloat : x => x;
      return { ev: +f(b[0]).toFixed(3), meanLog2Lum: +f(b[1]).toFixed(3), target: +f(b[2]).toFixed(3), base: +adaptU.uBase.value.toFixed(3) };
    },
    heat(x, y, r, k) { CU.uHeat.value.set(x, y, Math.max(r, 1e-3), k); }, // src/guns/fx.js
    get last() { return mips.length ? { tex: mips[0].texture, k: 1 } : null; }, // the frame before, half its size: what guns reflect (the smaller ones hold only what glows)
    U: { CU, adaptU, finU, downU, upU }, VOL, RAYS, tune() { finU.uCrisp.value = 0.75 * T.crisp; finU.uGrain.value = 0.006 * T.grain; blur.shutter = T.smear / 100; },
  };
}
