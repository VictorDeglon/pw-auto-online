// Atmosphere for every material: exponential height fog plus aerial perspective, in place of three's linear fog.
// Patches three's fog shader chunks, so the built-in materials, the patched ones (ground, water, plants) and any
// ShaderMaterial that includes the fog chunks all get it, with no per-material work.
//   - haze: thick near the valley floor, thinning with height (an exponential in y), so it pools low in town and
//     the view down from a hill looks into it. Lit by the sky, and toward the sun by the sun (Mie forward
//     scattering): at golden hour the haze glows warm on the sun's side.
//   - air: thin and even, blue-grey (Rayleigh); it is what turns the far hills blue.
//     Each colour of light is thinned at its own rate (blue most), so near ridges stay clear and each one behind goes a step
//     bluer and paler (Quilez, "Better fog"). The first stretch in front of you has none: the foreground stays crisp.
//   - a bank: one layer with a bottom and a top, soft at both, drifting in patches. By weather it is the mist lying in the
//     valley at dawn, the marine layer's deck cutting the hilltops off, curtains of rain, or the dust of a Santa Ana.
//     Its depth along the ray has a closed form too (a pair of soft steps, integrated), so it costs no ray march.
//   - past 1.4 km each metre counts for less than the one before it, so the far ridges (src/world/farland.js) stay apart instead of ending in one white
//   - the end of the view still fades into the horizon colour (scene.fog.near/far), so the world's edge never shows.
// The extra uniforms are shared arrays, added to each material's uniforms when three builds its program
// (Material.onBuild), so nothing recompiles when they change.
//   const ATM = createAtmosphere(THREE, lite)   (lite: the bank without its patches)   ATM.update({ ... })   (index.html, updateWeather)
export function createAtmosphere(THREE, lite = false) {
  // haze: density at y = 0, 1 / height scale, max opacity; air: density, sun-lobe strength, end-fade softness
  const P = new Float32Array([0.0006, 1 / 140, 1, 0]);
  const Q = new Float32Array([0.00022, 1, 0.7, 0]);
  const SUN = new Float32Array([0, 1, 0, 0.72]);   // direction to the sun, Mie g
  const SCOL = new Float32Array([1, 0.9, 0.7]);    // sunlight on the haze
  const HCOL = new Float32Array([0.6, 0.66, 0.72]); // the haze lit by the sky
  const ACOL = new Float32Array([0.45, 0.55, 0.7]); // the air
  const BANK = new Float32Array([0, -1e3, 20, 8]);   // the bank: density (1 / m), bottom, top, softness (m)
  const DRIFT = new Float32Array([0, 0, 1 / 240, 0]); // its patches: offset x, z, 1 / size, how patchy (0..1)
  const BCOL = new Float32Array([0.6, 0.66, 0.72]);  // its colour
  const UNI = { fogBank: { value: BANK }, fogDrift: { value: DRIFT }, fogBankCol: { value: BCOL }, fogP: { value: P }, fogQ: { value: Q }, fogSun: { value: SUN }, fogSunCol: { value: SCOL }, fogHaze: { value: HCOL }, fogAir: { value: ACOL } };

  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRay;
#endif`;
  C.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogRay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz; // camera to vertex, in world space
#endif`;
  C.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogRay;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  uniform vec4 fogP, fogQ, fogSun, fogBank, fogDrift; uniform vec3 fogSunCol, fogHaze, fogAir, fogBankCol;
  float fogStep(float x) { return max(x, 0.) + log(1. + exp(-abs(x))); } // the integral of a soft step
  vec3 atmosphere(vec3 col) {
    float d = length(vFogRay); vec3 dir = vFogRay / max(d, 1e-3), fR = vFogRay; if (d > 1400.) { float n = 1400. + 1800. * log(1. + (d - 1400.) / 1800.); fR *= n / d; d = n; }
    // haze: the optical depth of an exponential layer along the ray, closed form
    float yc = cameraPosition.y, dy = fR.y * fogP.y;
    float k = abs(dy) < 1e-3 ? 1. - dy * .5 : (1. - exp(-dy)) / dy;
    float dc = max(d - fogQ.z, 0.), tH = fogP.x * exp(-yc * fogP.y) * dc * k;
    float tA = fogQ.x * dc, tB = 0.;
    if (fogBank.x > 1e-6) {
      vec2 a = (vec2(yc, yc + fR.y) - fogBank.y) / fogBank.w, b = (vec2(yc, yc + fR.y) - fogBank.z) / fogBank.w;
      float run = abs(fR.y) < .05 ? 1. / (1. + exp(-a.x)) - 1. / (1. + exp(-b.x)) : (fogStep(a.y) - fogStep(a.x) - fogStep(b.y) + fogStep(b.x)) * fogBank.w / fR.y;
      ${lite ? 'float n = 0.;' : `vec2 q = (cameraPosition.xz + vFogRay.xz) * fogDrift.z + fogDrift.xy, q2 = (cameraPosition.xz + vFogRay.xz * .45) * fogDrift.z + fogDrift.xy;
      float n = sin(q.x + 1.7 * sin(q.y * .8 + 1.3)) * sin(q.y * 1.13 + 1.4 * sin(q.x * .7)) + .5 * sin(q.x * 2.7 + 2. * sin(q.y * 1.9)) * sin(q.y * 2.3 + q.x) + .6 * sin(q2.x * 1.3 + 1.5 * sin(q2.y)) * sin(q2.y * 1.5);`}
      tB = fogBank.x * d * clamp(run, 0., 1.) * max(0., 1. + n * fogDrift.w);
    }
    vec3 xA = vec3(.62, 1., 1.72), tau = tH * vec3(.97, 1., 1.05) + tA * xA + tB, T = exp(-tau);
    // light scattered toward the eye: haze (sky + forward-scattered sun) and air (blue-grey, a little sun)
    float g = fogSun.w, cs = dot(dir, fogSun.xyz), g2 = g * g;
    float mq = 1. + g2 - 2. * g * cs, mie = (1. - g2) / (mq * sqrt(mq)) * .25;
    vec3 inH = fogHaze + fogSunCol * mie * fogQ.y;
    vec3 inA = fogAir + fogSunCol * (.08 + .5 * mie * fogQ.y * .15);
    vec3 inB = fogBankCol + fogSunCol * mie * fogQ.y * 1.25;
    vec3 ins = (inH * tH + inA * tA * xA + inB * tB) / max(tau, vec3(1e-6));
    col = col * T + ins * (1. - T) * fogP.z;
    // the end of the view: into the horizon colour (with the sun's glow on that side)
    #ifndef FOG_EXP2
      float e = smoothstep(fogNear, fogFar, vFogDepth); e = e * e * (3. - 2. * e); // a long, soft S: the land thins into the horizon, no white wall
      vec3 edge = mix(fogColor * vec3(.86, .9, .97), fogAir, .25) + fogSunCol * mie * fogQ.y * .35; // the far ridges go blue-grey, a shade under the sky's horizon
      col = mix(col, edge, e);
    #endif
    return col;
  }
#endif`;
  C.fog_fragment = /* glsl */`
#ifdef USE_FOG
  gl_FragColor.rgb = atmosphere(gl_FragColor.rgb);
#endif`;

  // hand the shared uniforms to every material that uses fog, as three builds its program
  const base = THREE.Material.prototype.onBuild;
  THREE.Material.prototype.onBuild = function (object, parameters, renderer) {
    if (this.fog && parameters.uniforms) Object.assign(parameters.uniforms, UNI);
    return base.call(this, object, parameters, renderer);
  };

  const _c = new THREE.Color();
  // ---- the bank by the weather. One layer at a time: what lies there thins away before the next kind gathers.
  const B = { density: 0, y0: -1e3, y1: 0, soft: 8, x: 0, z: 0, size: 240, patchy: 0, color: new THREE.Color() }; let kind = '', floor = null, last = null;
  const mixIn = (a, b, k) => a + (b - a) * k;
  return {
    bank: B,
    // w: { fog, rain, haze, cloud, dawn, dusk, night } 0..1; (x, z) where you are; heightAt; wind (x, z, speed). haze: the haze's colour
    weather(dt, w, x, z, heightAt, wind, haze, dust) {
      if (!last || Math.hypot(x - last.x, z - last.z) > 80) { // the valley's floor round you: the low quarter of the ground within 700 m
        const hs = []; for (const r of [60, 180, 380, 700]) for (let i = 0; i < 8; i++) { const a = i * 0.785 + r; hs.push(heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r)); } hs.sort((a, b) => a - b); last = { x, z, y: hs[8] }; if (floor == null || Math.abs(floor - last.y) > 150) floor = last.y; }
      const k = 1 - Math.exp(-dt * 0.35); floor = mixIn(floor, last.y, 1 - Math.exp(-dt * 0.12));
      const mist = w.dawn * (1 - w.cloud * 0.5) * (1 - w.rain) * (1 - w.haze), want = [['deck', w.fog > 0.12 ? w.fog * 0.02 : 0], ['rain', w.rain * 0.0016], ['dust', w.haze * 0.0011], ['mist', mist * 0.011]].reduce((a, b) => b[1] > a[1] ? b : a, ['', 0]);
      const to = kind === want[0] ? want[1] : 0; B.density = mixIn(B.density, to, k); if (kind !== want[0] && B.density < 1e-4) { kind = want[0]; B.density = 0; }
      // deck: the hills go up into it, the street stays clear; mist: twenty metres deep in the low ground; rain: from the cloud to the ground, in curtains; dust: low and torn
      const S = kind === 'deck' ? [floor + 95 - 40 * w.fog, floor + 340, 16, 420, 0.3] : kind === 'rain' ? [-1e3, floor + 900, 60, 520, 0.62] : kind === 'dust' ? [-1e3, floor + 34, 16, 190, 0.6] : [-1e3, floor + 13, 5.5, 230, 0.5];
      B.y0 = S[0]; B.y1 = S[1]; B.soft = S[2]; B.size = S[3]; B.patchy = S[4]; const v = dt * wind.speed / B.size; B.x = (B.x - wind.x * v) % 6283.1853; B.z = (B.z - wind.z * v) % 6283.1853;
      B.color.copy(haze); if (kind === 'dust') B.color.lerp(dust, 0.6); return B;
    },
    U: UNI,
    // sunDir: toward the sun. sunCol: the sun's colour x intensity (as lit). haze, air: THREE.Color. density: haze at
    // y = 0 (1 / m). scale: haze height scale (m). air: air density (1 / m). glow: sun lobe strength.
    update({ sunDir, sunCol, haze, air, hazeDensity, hazeScale, airDensity, glow = 1, mieG = 0.72, opacity = 1, clear = 40, bank }) {
      SUN[0] = sunDir.x; SUN[1] = sunDir.y; SUN[2] = sunDir.z; SUN[3] = mieG;
      SCOL[0] = sunCol.r; SCOL[1] = sunCol.g; SCOL[2] = sunCol.b;
      HCOL[0] = haze.r; HCOL[1] = haze.g; HCOL[2] = haze.b;
      ACOL[0] = air.r; ACOL[1] = air.g; ACOL[2] = air.b;
      P[0] = hazeDensity; P[1] = 1 / hazeScale; P[2] = opacity;
      Q[0] = airDensity; Q[1] = glow; Q[2] = clear;
      if (bank) { BANK[0] = bank.density; BANK[1] = bank.y0; BANK[2] = bank.y1; BANK[3] = bank.soft; DRIFT[0] = bank.x; DRIFT[1] = bank.z; DRIFT[2] = 1 / bank.size; DRIFT[3] = bank.patchy; BCOL[0] = bank.color.r; BCOL[1] = bank.color.g; BCOL[2] = bank.color.b; }
    },
    color: _c,
  };
}
