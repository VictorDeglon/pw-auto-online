// What the water sees: a copy of the picture and its depth, taken in the middle of a frame, when everything solid is
// drawn and the first water comes. From it the water's shaders take what stands on the far bank (reflections marched
// through the depth on screen) and the bed under them (bent by the ripples, fading with the depth of water over it).
// Taken only in frames that show water, once a frame, by a blit of the target the scene is being drawn into (src/post.js):
// without that target, or without its depth, there is none, and the water keeps to the sky it reflects anyway.
//   const G = createGrab(THREE, renderer)
//   mesh.onBeforeRender = G.before          on every mesh whose material uses it; its renderOrder below other glass
//   Object.assign(shader.uniforms, G.U)     and GRAB_GLSL in its fragment shader
//   G.waves                                 the wind's waves and what moves on the water (src/world/waves.js), one for the whole game
//   G.stats -> { taken, off }               frames with a copy, and frames that had to do without
import { createWaves } from './waves.js';
export const GRAB_GLSL = /* glsl */`
uniform highp sampler2D tGrab, tGrabD; uniform mat4 uGP; uniform vec4 uGrab; // uGrab: near, far, is there a copy, steps
float gLin(float d) { float z = d * 2.0 - 1.0; return 2.0 * uGrab.x * uGrab.y / (uGrab.y + uGrab.x - z * (uGrab.y - uGrab.x)); }
vec2 gUv(vec3 p) { vec4 c = uGP * vec4(p, 1.0); return c.xy / c.w * 0.5 + 0.5; }
float gHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
// what a ray from p along r (view space) meets on screen: its light, and how sure that is (0: nothing, ask the sky)
vec2 gAt; float gSolid = 0.35; // where on screen the last one met something; how thick what stands there may be, for every metre the ray has gone
vec4 gReflect(vec3 p, vec3 r) {
  if (uGrab.z < 0.5) return vec4(0.0);
  float j = gHash(gl_FragCoord.xy), t0 = 0.0, t = 0.0, n = uGrab.w, k = pow(1600.0, 1.0 / n);
  for (float i = 0.0; i < 40.0; i += 1.0) { if (i >= n) break;
    t = 0.35 * pow(k, i + j); vec3 q = p + r * t; if (q.z > -uGrab.x) break;
    vec2 uv = gUv(q); if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float dz = -q.z - gLin(texture2D(tGrabD, uv).r);
    if (dz > 0.0 && dz < 0.6 + t * gSolid) {                    // behind what's drawn there, by no more than it may be thick
      float a = t0, b = t; for (int e = 0; e < 5; e++) { float m = (a + b) * 0.5; vec3 s = p + r * m; if (-s.z - gLin(texture2D(tGrabD, gUv(s)).r) > 0.0) b = m; else a = m; }
      uv = gUv(p + r * b); vec2 e2 = smoothstep(vec2(0.0), vec2(0.07), uv) * (1.0 - smoothstep(vec2(0.93), vec2(1.0), uv));
      gAt = uv; return vec4(min(texture2D(tGrab, uv).rgb, vec3(12.0)), e2.x * e2.y);
    }
    t0 = t;
  }
  return vec4(0.0);
}
// the same for water the wind has roughened: what the ray meets, drawn out up and down by the spread of the waves too small to see (radians), and fading to the sky toward the edge of what
// stands there, where half of the smear is sky already. A hard yes or no at every pixel makes a far bank's reflection a cloud of dots
vec4 gSmear(vec3 p, vec3 r, float spread) {
  gAt = vec2(-1.0); gSolid = mix(0.35, 1.3, smoothstep(0.01, 0.08, spread)); vec4 h = gReflect(p, r); gSolid = 0.35; if (h.a <= 0.0 || spread < 0.004) return h; vec2 at = gAt; float j = gHash(gl_FragCoord.xy + 7.0), span = min(0.3, spread * uGP[1][1] * 0.5), n = 0.0, all = 0.0; vec3 c = vec3(0.0);
  for (float i = 0.0; i < 9.0; i += 1.0) { float k = (i + j) / 4.5 - 1.0, w = 1.0 - k * k * 0.85; vec2 uv = at + vec2(0.0, k) * span; all += w; if (uv.y > 0.998 || uv.y < 0.002) continue; float z = gLin(texture2D(tGrabD, uv).r); if (z > uGrab.y * 0.9 || z < -p.z) continue; c += min(texture2D(tGrab, uv).rgb, vec3(12.0)) * w; n += w; }
  return n > 0.0 ? vec4(c / n, h.a * smoothstep(0.45, 1.05, n / all)) : vec4(0.0);
}
// the bed under the water at this fragment, seen through ripples of slope s: its light, and the metres of water before it
vec4 gRefract(vec2 s, float viewZ) {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(tGrab, 0)), o = s * clamp(1.6 / viewZ, 0.004, 0.09);
  float d = gLin(texture2D(tGrabD, uv + o).r) - viewZ; if (d < 0.0) { o = vec2(0.0); d = gLin(texture2D(tGrabD, uv).r) - viewZ; } // (never something in front of the water)
  return vec4(min(texture2D(tGrab, uv + o).rgb, vec3(12.0)), max(d, 0.0));
}
`;

// water made of a standard material (pools, creeks, the sea): what stands behind it on screen in place of the sky it would
// mirror there. how: GLSL, how much of it (0..1) at this fragment
export function mirror(mat, sh, G, how = '1.0') {
  if (!G) return; Object.assign(sh.uniforms, G.U); mat.onBeforeRender = G.before;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GRAB_GLSL)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
      { float mk = ${how}; if (mk > 0.02) { vec4 hit = gReflect(-vViewPosition, reflect(-geometryViewDir, normal)); radiance = mix(radiance, hit.rgb, hit.a * mk); } }
      #endif`);
}

export function createGrab(THREE, renderer, opts = {}) {
  const gl = renderer.getContext(), gl2 = renderer.capabilities.isWebGL2, size = new THREE.Vector2(), stats = { taken: 0, off: 0 };
  const U = { tGrab: { value: null }, tGrabD: { value: null }, uGP: { value: new THREE.Matrix4() }, uGrab: { value: new THREE.Vector4(0.1, 1000, 0, opts.steps ?? 26) } };
  let copy = null, frame = -1, waves = null;
  function take(rt, camera) {
    if (!gl2 || !rt || !rt.depthTexture || !camera.isPerspectiveCamera || !U.uGrab.value.w) return false;
    if (!copy || copy.width !== rt.width || copy.height !== rt.height) {
      if (copy) copy.dispose();
      copy = new THREE.WebGLRenderTarget(rt.width, rt.height, { type: rt.texture.type, format: rt.texture.format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      copy.depthTexture = new THREE.DepthTexture(rt.width, rt.height); copy.depthTexture.type = rt.depthTexture.type; copy.depthTexture.format = rt.depthTexture.format;
      renderer.setRenderTarget(copy); renderer.setRenderTarget(rt); // (made on its first use)
    }
    const P = renderer.properties, a = P.get(rt), b = P.get(copy), from = rt.samples > 0 && a.__webglMultisampledFramebuffer || a.__webglFramebuffer, to = b.__webglFramebuffer; if (!from || !to) return false;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, from); // (both ways round, as three left it)
    U.tGrab.value = copy.texture; U.tGrabD.value = copy.depthTexture; U.uGP.value.copy(camera.projectionMatrix); U.uGrab.value.x = camera.near; U.uGrab.value.y = camera.far;
    return true;
  }
  return {
    U, stats, size, get waves() { return waves || (waves = createWaves(THREE, renderer, { n: opts.waves || ((opts.steps ?? 26) ? 256 : 128) })); },
    before(r, scene, camera) {
      const f = r.info.render.frame; if (f === frame) return; frame = f; if (waves) waves.seen();
      let ok = false; try { ok = take(r.getRenderTarget(), camera); } catch (e) { console.warn('[water] no copy of the picture', e); U.uGrab.value.w = 0; }
      U.uGrab.value.z = ok ? 1 : 0; if (ok) stats.taken++; else stats.off++;
    },
    setSteps(n) { U.uGrab.value.w = n; }, // 0: no copy at all
    dispose() { if (copy) copy.dispose(); copy = null; },
  };
}
