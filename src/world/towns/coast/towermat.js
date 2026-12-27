// The skin of a tall building: floors and bays of a true size, panes that each hang a little differently and give the sky back, rooms behind them with blinds, lamps and people's things, the frame between them stained by thirty years of rain.
// One material for all of downtown, near and far: every line is averaged over the width of a pixel, so a tower three kilometres off neither crawls nor turns into a flat box.
//   towerSkin(THREE, { night: { value } }) -> material       trimSkin(THREE) -> the stuff its ledges, piers and balconies are made of
// What a wall says about itself, a corner at a time:
//   uv     metres along the wall, metres up from the foot of its stretch
//   color  the frame         aG  the glass, as it tints what it mirrors
//   aW     width of a bay, height of a floor, share of the bay that is pier, share of the floor that is slab and sill
//   aK     what it is (0 plain, 1 offices, 2 homes, 3 a hotel, 4 a lobby or shop, 5 louvres, 6 a roof), its dice 0..1, every so many bays a balcony (0: none), panes to a bay
import { openAir } from './far.js';
const NOISE = `float tH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float tN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tH(i), tH(i + vec2(1.0, 0.0)), f.x), mix(tH(i + vec2(0.0, 1.0)), tH(i + vec2(1.0, 1.0)), f.x), f.y); }`;
export function towerSkin(THREE, { night }) {
  const m = new THREE.MeshStandardMaterial({ name: 'coast:tower', vertexColors: true, roughness: 0.8, metalness: 0 }); m.userData.keep = true;
  m.onBeforeCompile = sh => { openAir(sh); sh.uniforms.uTNight = night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aG; attribute vec4 aW, aK; varying vec2 vT; varying vec3 vTG, vTP, vTN; varying vec4 vTW, vTK; varying float vTD;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = uv; vTG = aG; vTW = aW; vTK = aK; vTP = (modelMatrix * vec4(position, 1.0)).xyz; vTN = mat3(modelMatrix) * normal; vTD = distance(vTP, cameraPosition);')
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = min(gl_Position.z, gl_Position.w * 0.99994); // (past the end of the view, but still there)');
    if (!/attribute vec2 uv;/.test(sh.vertexShader)) sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTNight; varying vec2 vT; varying vec3 vTG, vTP, vTN; varying vec4 vTW, vTK; varying float vTD; float tGl, tRo, tMe; vec3 tNo, tGlow;
${NOISE}
float tI(float x, float a, float b) { return floor(x) * (b - a) + clamp(fract(x) - a, 0.0, b - a); } // how much of 0..x lies between a and b of each one
float tBox(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((tI(x + w * 0.5, a, b) - tI(x - w * 0.5, a, b)) / w, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float kind = floor(vTK.x + 0.5), dice = vTK.y, bw = vTW.x, fh = vTW.y, wx = max(fwidth(vT.x), 1e-4), wy = max(fwidth(vT.y), 1e-4); vec3 N0 = normalize(vTN), ey = normalize(vTP - cameraPosition), tx = normalize(vec3(-N0.z, 0.0, N0.x) + vec3(1e-6)); tNo = N0; tGl = 0.0; tRo = 0.82; tMe = 0.0; tGlow = vec3(0.0); vec3 frame = diffuseColor.rgb;
    float day = 1.0 - uTNight, fine = 1.0 - smoothstep(60.0, 420.0, vTD), wet = tN(vec2(vT.x * 0.9 + dice * 91.0, vT.y * 0.035)) * 0.6 + tN(vec2(vT.x * 3.7, vT.y * 0.11 + dice * 17.0)) * 0.4, blot = tN(vTP.xz * 0.21 + vTP.y * 0.17) * 0.5 + tN(vec2(vT.x, vT.y) * 0.9 + dice * 7.0) * 0.5;
    float grit = (tN(vT * 21.0) - 0.5) * fine, panel = tH(vec2(floor(vT.x / max(bw, 0.5)), floor(vT.y / max(fh, 0.5)) + dice * 40.0)) - 0.5;
    frame *= 1.0 - 0.20 * smoothstep(0.45, 0.95, wet) - 0.10 * (blot - 0.5) + grit * 0.12 + panel * 0.045; frame = mix(frame, frame * vec3(0.80, 0.74, 0.66), 0.35 * smoothstep(0.62, 0.95, blot * 0.6 + wet * 0.4));
    if (kind > 0.5 && kind < 4.5) { float b = vT.x / bw, f = vT.y / fh, fx = wx / bw, fy = wy / fh, pr = vTW.z * 0.5, sp = vTW.w; vec2 id = vec2(floor(b), floor(f)); vec2 c = vec2(fract(b), fract(f));
      float gx = tBox(b, pr, 1.0 - pr, fx), gy = tBox(f, sp * 0.62, 1.0 - sp * 0.38, fy), glass = gx * gy, mu = max(1.0, vTK.w), mw = 0.055 * mu / bw; // the pane, less its mullions and the bar across it
      float mull = tBox(b * mu + 0.5, 0.5 - mw * 0.5, 0.5 + mw * 0.5, fx * mu), bar = kind > 1.5 && kind < 3.5 ? 0.0 : tBox(f, sp * 0.62 + (1.0 - sp) * 0.70, sp * 0.62 + (1.0 - sp) * 0.70 + 0.055 / fh, fy); float metal = glass * max(mull, bar); glass *= (1.0 - mull) * (1.0 - bar);
      bool balc = vTK.z > 0.5 && mod(id.x + floor(dice * 9.0), vTK.z) < 0.5 && kind < 3.5; float bk = balc ? 1.0 : 0.0;
      // the room: a box as wide as the bay, seen through the pane
      vec2 rid = id + floor(dice * 977.0); float r1 = tH(rid + 0.3), r2 = tH(rid.yx + 7.7), r3 = tH(rid * 1.7 + 3.1), home = kind > 1.5 && kind < 3.5 ? 1.0 : 0.0; vec3 ro = vec3((c.x - 0.5) * bw, (c.y - 0.5) * fh, 0.0), rd = vec3(dot(ey, tx), ey.y, max(1e-3, -dot(ey, N0))); float dp = mix(8.5, 5.2, home); vec3 hb = vec3(bw * 0.5, fh * 0.5, dp);
      vec3 t3 = vec3(((rd.x > 0.0 ? hb.x : -hb.x) - ro.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x), ((rd.y > 0.0 ? hb.y : -hb.y) - ro.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y), dp / rd.z); float tt = min(abs(t3.x), min(abs(t3.y), t3.z)); vec3 q = ro + rd * tt; float back = q.z / dp;
      vec3 wallc = mix(mix(vec3(0.62, 0.60, 0.56), vec3(0.66, 0.56, 0.44), r2), mix(vec3(0.70, 0.66, 0.58), mix(vec3(0.42, 0.50, 0.52), vec3(0.58, 0.40, 0.32), r1), step(0.72, r3)), home); vec3 room = wallc; float lampy = 0.0;
      if (abs(t3.y) <= tt + 1e-4) { if (rd.y > 0.0) { room = vec3(0.78, 0.77, 0.74); lampy = home > 0.5 ? smoothstep(0.5, 0.1, length(q.xz - vec2(0.0, dp * 0.5))) : tBox(q.z / 2.4, 0.3, 0.55, 0.05) * tBox(q.x / 1.8 + 0.5, 0.2, 0.8, 0.05); } else room = mix(vec3(0.20, 0.19, 0.18), vec3(0.34, 0.24, 0.16), home * step(0.4, r1)); }
      else { float low = q.y + hb.y, th = mix(1.25, 0.9, home) + 0.5 * floor(tH(vec2(floor(q.x * 1.3 + q.z), rid.x)) * 3.0) * 0.45; room = mix(room, vec3(0.13, 0.11, 0.10) + 0.22 * vec3(tH(vec2(floor(q.x * 1.3), rid.y)), tH(vec2(floor(q.x * 1.3), rid.y + 3.0)), tH(vec2(floor(q.x * 1.3), rid.y + 5.0))) , (1.0 - smoothstep(th - 0.06, th + 0.06, low)) * 0.85); } // desks and shelves, a sofa, a counter
      float far = smoothstep(180.0, 700.0, vTD); room = mix(room, wallc * 0.62, far); lampy *= 1.0 - far; float hr = smoothstep(0.30, 0.95, uTNight), on = step(1.0 - mix(kind < 1.5 ? 0.38 : kind > 3.5 ? 0.92 : 0.46, 0.06, 0.0), tH(vec2(rid.x * (kind < 1.5 ? 0.26 : 1.0), rid.y) + 11.0 + floor(r3 * 1.4))); // offices are lit half a floor at a time
      vec3 lit = mix(mix(vec3(1.0, 0.93, 0.80), vec3(0.86, 0.95, 1.0), step(0.6, tH(vec2(rid.y, dice * 50.0)))), mix(vec3(1.0, 0.74, 0.44), vec3(1.0, 0.86, 0.66), r2), home); float tv = home * step(0.86, r1); lit = mix(lit, vec3(0.42, 0.60, 1.0), tv * 0.8);
      // blinds and curtains, down to where somebody left them
      float bl = tH(rid + 21.0), drop = kind > 3.5 ? 0.0 : bl < 0.35 ? 0.0 : bl < 0.8 ? (bl - 0.35) * 1.7 : 1.0, v = clamp((c.y - sp * 0.62) / max(1.0 - sp, 0.05), 0.0, 1.0), sh1 = home > 0.5 && r3 > 0.45 ? 1.0 - smoothstep(drop * 0.5, drop * 0.5 + 0.02, abs(abs(c.x - 0.5) - 0.5) * 1.2) : smoothstep(1.0 - drop - 0.01, 1.0 - drop + 0.01, v); vec3 cloth = mix(vec3(0.66, 0.64, 0.58), vec3(0.52, 0.47, 0.40), r1) * (0.86 + 0.14 * sin(home > 0.5 && r3 > 0.45 ? vT.x * 46.0 : vT.y * 95.0) * fine);
      float seen = 1.0 - 0.72 * pow(1.0 - clamp(rd.z, 0.0, 1.0), 2.0), tint = dot(vTG, vec3(0.33)); vec3 pane = mix(vec3(1.0), vTG / max(max(vTG.r, vTG.g), vTG.b), 0.55) * mix(0.34, 1.0, smoothstep(0.10, 0.55, tint)); room *= 1.0 - 0.55 * back; vec3 inn = mix(room * (0.20 * day + on * hr * (0.75 + lampy * 2.2)), cloth * (0.34 * day + on * hr * 0.42), sh1);
      tGlow = inn * pane * seen * mix(vec3(1.0), lit, on * hr) * glass * mix(0.55, 1.15, hr) * (kind < 1.5 ? 0.8 : 1.0);
      // a balcony's shade, its glass rail, the slab over it
      float shade = 1.0; { float topd = (1.0 - sp * 0.38 - c.y) * fh; shade = mix(1.0, 0.55, (1.0 - smoothstep(0.0, balc ? 1.5 : 0.35, topd)) * glass); float rail = bk * step(c.y * fh, 1.25) * (1.0 - smoothstep(220.0, 700.0, vTD)); tGlow *= mix(1.0, 0.45, rail) * mix(1.0, 0.7, bk); }
      float edge = fine * (1.0 - smoothstep(0.0, 0.05, min(min(c.x * bw - pr * bw, (1.0 - pr) * bw - c.x * bw), min((c.y - sp * 0.62) * fh, (1.0 - sp * 0.38 - c.y) * fh)))) * glass; // the gasket, and the dirt that gathers in it
      frame *= 1.0 - 0.32 * fine * smoothstep(0.10, 0.0, (sp * 0.62 - c.y) * fh) * gx * step(c.y, sp * 0.62) - 0.22 * smoothstep(0.35, 0.8, tN(vec2(vT.x * 5.0, id.y * 3.1 + dice * 50.0))) * gx * step(c.y, sp * 0.62) * fine; // what runs off each sill
      vec2 hang = (vec2(tH(rid + 31.0), tH(rid + 57.0)) - 0.5) * 0.020 + (vec2(tN(vT * vec2(0.9, 0.7) + dice * 31.0), tN(vT * vec2(0.8, 0.9) + 71.0)) - 0.5) * 0.016; hang *= 1.0 - smoothstep(500.0, 1500.0, vTD);
      vec3 silver = vTG * (0.92 + 0.16 * r2) * shade; tGl = glass; diffuseColor.rgb = mix(mix(frame, vec3(0.16, 0.165, 0.17) + frame * 0.22, metal), silver, glass) * (1.0 - 0.6 * edge); tRo = mix(mix(0.80, 0.42, metal), 0.055 + 0.05 * r1 + 0.10 * smoothstep(0.5, 1.0, wet) * fine, glass); tMe = mix(metal * 0.5, kind > 3.5 ? 0.42 : 0.78, glass); tNo = normalize(N0 + (tx * hang.x + vec3(0.0, hang.y, 0.0)) * glass);
    } else { if (kind > 4.5 && kind < 5.5) { float l = vT.y / 0.24, s = tBox(l, 0.35, 1.0, wy / 0.24); frame *= mix(0.35, 1.0, s); tNo = normalize(N0 + vec3(0.0, -0.5 * (1.0 - smoothstep(60.0, 200.0, vTD)) * (fract(l) - 0.5), 0.0)); tRo = 0.55; } else if (kind > 5.5) { frame *= 0.86 + 0.22 * tN(vTP.xz * 0.35) - 0.18 * smoothstep(0.55, 0.9, tN(vTP.xz * 0.12 + 9.0)) + grit * 0.5; tRo = 0.95; } diffuseColor.rgb = frame; }
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tMe;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(tNo, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += tGlow;'); }; m.customProgramCacheKey = () => 'coasttower1'; return m; }
export function trimSkin(THREE) { const m = new THREE.MeshStandardMaterial({ name: 'coast:tower-trim', roughness: 0.8 });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 tw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ntw = instanceMatrix * tw;\n#endif\nvTP = (modelMatrix * tw).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTP;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
  { float u = vTP.x + vTP.z, run = tN(vec2(u * 1.4, vTP.y * 0.13)), bl = tN(vTP.xz * 0.4 + vTP.y * 0.31), g = tN(vec2(u, vTP.y) * 17.0) - 0.5; diffuseColor.rgb *= 1.02 - 0.24 * smoothstep(0.5, 0.95, run) - 0.10 * (bl - 0.5) + g * 0.10; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.70, 0.60), 0.4 * smoothstep(0.66, 0.95, bl)); }`); }; m.customProgramCacheKey = () => 'coasttrim1'; return m; }
