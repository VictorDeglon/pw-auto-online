// Poway's creeks (STYLE.md "Water"): the lines src/world/streamtrace.js traced from the terrain (data/streams.json,
// baked by tools/world/streams.mjs), drawn as a ribbon of moving water in the channel's bottom.
//  - the water: clear and brown-green, darker where it's deeper down the middle, the sandy bed showing through at the
//    edges; a Fresnel mirror like the rest of the water. It runs: the ripples are carried downstream by a flow map
//    (two phases of the same normals, each dragged along the flow and faded out as it stretches, the classic Valve
//    trick), fastest down the middle and where the bed is steep, with eddies swirling the slow water at the sides.
//  - riffles: broken water where the bed drops (a lace of bubbles drawn out along the flow, never a white patch), and spray thrown up at the steepest
//    drops; a band of dark wet sand and gravel either side.
//  - the season: winter's rains fill them; by summer most are a thread of water in a dry bed (uFlow, from the month).
//   const C = createStreams(THREE, scene, WU, normals, data, { groundAt, q, grab })   (WU: src/world/water.js's uniforms)
//   C.update(dt, camera, month)   C.count (lines) C.km
import { mirror } from './waterfx.js';
import { smoothLine } from './curves.js';
const TILE = 500;

// a traced line ([x, z, level, width] in decimetres, a point every 6 m) as the curve it follows, with its level and width between the points
export function creekCurve(L) {
  const n = L.length / 4, p = []; for (let i = 0; i < n; i++) p.push(L[i * 4] / 10, L[i * 4 + 1] / 10); if (n < 3) return L;
  const s = smoothLine(p, { out: 0.6, cut: 0.9, corner: 6, half: 2, fine: 2.2, fair: 0.8 }), q = s.p, m = q.length / 2, cum = [0], out = []; for (let i = 1; i < m; i++) cum.push(cum[i - 1] + Math.hypot(q[i * 2] - q[i * 2 - 2], q[i * 2 + 1] - q[i * 2 - 1]));
  for (let i = 0, k = 0; i < m; i++) { while (k < n - 2 && s.at[k + 1] <= i) k++; const a = cum[s.at[k]], b = cum[s.at[k + 1]], t = b > a ? Math.max(0, Math.min(1, (cum[i] - a) / (b - a))) : 0; out.push(q[i * 2] * 10, q[i * 2 + 1] * 10, L[k * 4 + 2] + (L[k * 4 + 6] - L[k * 4 + 2]) * t, L[k * 4 + 3] + (L[k * 4 + 7] - L[k * 4 + 3]) * t); }
  return out;
}
export function createStreams(THREE, scene, WU, normals, data, o) {
  const q = o.q ?? 1, groundAt = o.groundAt;
  const U = { uFlow: { value: 1 }, uWN: { value: normals } };
  // ---- the ribbons, a mesh per tile
  const tiles = new Map(), spots = []; let km = 0;
  const tileOf = (x, z) => { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { P: [], UV: [], F: [], N: [], T: [], I: [], cx: (Math.floor(x / TILE) + 0.5) * TILE, cz: (Math.floor(z / TILE) + 0.5) * TILE }); return t; };
  for (const L0 of data.lines) {
    const L = creekCurve(L0), n = L.length / 4; if (n < 2) continue;
    const X = i => L[i * 4] / 10, Z = i => L[i * 4 + 1] / 10, Y = i => L[i * 4 + 2] / 10, W = i => L[i * 4 + 3] / 10;
    let along = 0, wet = 0, all = 0; for (let i = 1; i < n; i++) all += Math.hypot(X(i) - X(i - 1), Z(i) - Z(i - 1));
    // each line goes into the tile of its first point (a creek's ribbon is long; its own bounding box culls it)
    const t = tileOf(X(0), Z(0)), base = t.P.length / 3, COLS = [-2.2, -1.05, 0, 1.05, 2.2]; // across, in half-widths: the bank, the water's edge, the middle
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X(b) - X(a), dz = Z(b) - Z(a), l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l;
      if (i) along += Math.hypot(X(i) - X(i - 1), Z(i) - Z(i - 1));
      const slope = Math.max(0, (Y(a) - Y(b)) / Math.max(1, Math.hypot(X(b) - X(a), Z(b) - Z(a)))), hw = W(i) * 0.5;
      for (const c of COLS) { // the water flat across; the bank from its edge up onto the ground (where the ground is under the water's level, it stays level)
        const x = X(i) - tz * hw * c, z = Z(i) + tx * hw * c, g = groundAt(x, z);
        t.P.push(x, Math.abs(c) > 2 ? g + 0.04 : Y(i), z); t.UV.push(c, along); t.T.push(tx, tz);
        { const nl = Math.hypot(slope * tx, 1, slope * tz); t.N.push(slope * tx / nl, 1 / nl, slope * tz / nl); } // (the water's own tilt down the bed)
        t.F.push(hw, slope, Math.min(1, Math.min(along, all - along) / 18)); // (fading out over the last 18 m where it goes into a culvert)
      }
      if (i) for (let c = 0; c < 4; c++) { const k = base + (i - 1) * 5 + c, k2 = k + 5; t.I.push(k, k + 1, k2, k + 1, k2 + 1, k2); } // (facing up)
      if (q >= 0.5 && slope > 0.06 && along >= wet && spots.length < 1500) { wet = along + 12; spots.push([X(i), Y(i), Z(i), hw, tx, tz, slope]); } // spray where it drops
    }
    km += along / 1000;
  }
  // ---- the water
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, envMapIntensity: 0.7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WU, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF; attribute vec2 aT; varying vec3 vF; varying vec2 vR; varying vec3 vWP; varying vec2 vT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vR = uv; vT = aT; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vF; varying vec2 vR; varying vec3 vWP; varying vec2 vT; uniform sampler2D uWN; uniform float uTime, uFlow, uDay;
        float cH(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); } // (no sin(): along runs to kilometres)
        float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1, 0)), f.x), mix(cH(i + vec2(0, 1)), cH(i + vec2(1, 1)), f.x), f.y); }
        float cF(vec2 p) { return cN(p) * 0.55 + cN(p * 2.1 + 7.3) * 0.3 + cN(p * 4.3 + 1.9) * 0.15; }
        float cFo(vec2 p) { return cF(vec2(p.x * 1.6, p.y * 1.1)) * 0.7 + cF(vec2(p.x * 3.4, p.y * 2.6) + 3.7) * 0.3; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // where in the channel: u across in half-widths (0 down the middle, 1 at the water's edge in a full creek)
        float hw = vF.x, slope = vF.y, ends = vF.z, along = vR.y;
        float wob = (cN(vec2(along * 0.07, 3.1)) - 0.5) * 0.5 + (cN(vec2(along * 0.31, vR.x * 1.3)) - 0.5) * 0.25; // the edge isn't ruler-straight
        // in the dry months the thread of water breaks into pools along the bed
        float pools = uFlow > 0.5 ? 1.0 : smoothstep(0.42, 0.6, cN(vec2(along * 0.018, 5.0)) * 0.8 + cN(vec2(along * 0.07, 2.0)) * 0.2 + uFlow * 0.4);
        float ub = abs(vR.x + wob * 0.5), u = ub / max(0.12, uFlow * (0.85 + 0.3 * cN(vec2(along * 0.05, 9.0))) * max(pools, 0.001));
        if (pools < 0.02) u = 9.0;
        float bedZ = 1.0 - smoothstep(1.0, 1.7, ub * (0.9 + 0.2 * cN(vec2(along * 0.11, 4.0))));  // the channel's bed, sand and gravel, full width
        float wetB = 1.0 - smoothstep(1.0, 1.9, u);                                     // dark wet sand by the water
        if (max(bedZ, wetB) <= 0.0 || ends < 0.02) discard;
        float water = 1.0 - smoothstep(0.82, 1.0, u), deep = 1.0 - u * u;
        // the flow: downstream (+along), fastest down the middle and where it drops; eddies at the sides
        float speed = clamp(0.25 + slope * 9.0, 0.25, 1.8) * (0.75 + 0.25 * deep);   // (little change across: a phase drags the ripples, and shear streaks them)
        vec2 mp = vec2(vR.x * hw, along);                                               // metres across, along
        vec2 flow = vec2((cN(mp * 0.25 + uTime * 0.05) - 0.5) * 0.6 * (1.0 - deep * 0.7), speed);
        float ph0 = fract(uTime * 0.6), ph1 = fract(uTime * 0.6 + 0.5), wph = abs(ph0 * 2.0 - 1.0);
        vec2 s0 = mp - flow * ph0 * 1.3, s1 = mp - flow * ph1 * 1.3 + 0.37;
        vec3 n0 = texture2D(uWN, s0 * 0.29).xyz * 2.0 - 1.0, n1 = texture2D(uWN, s1 * 0.29).xyz * 2.0 - 1.0;
        vec3 m0 = texture2D(uWN, s0 * 0.71 + 0.5).xyz * 2.0 - 1.0, m1 = texture2D(uWN, s1 * 0.71 + 0.5).xyz * 2.0 - 1.0;
        vec2 rip = mix(n0.xy * 0.6 + m0.xy * 0.4, n1.xy * 0.6 + m1.xy * 0.4, wph) * min(0.55, 0.22 + slope * 2.0) * water;
        // riffles: foam carried by the same two phases (never uTime * speed: speed changes across, and the shear grows with time),
        // and a line of it caught at the edges
        float fo = mix(cFo(s0), cFo(s1 + 5.1), wph);
        float foam = smoothstep(0.56, 0.84, fo + min(0.12, slope * 0.7)) * smoothstep(0.05, 0.17, slope);
        foam = max(foam, smoothstep(0.58, 0.8, cF(mp * 0.9 + vec2(0.0, -uTime * 0.2))) * smoothstep(0.72, 0.95, u) * 0.45);
        // broken water is lace, not paint: threads round the bubbles, holes with the dark water in them, thicker only where it falls; far off, their average
        float px = max(length(dFdx(mp)), length(dFdy(mp))), near = 1.0 - smoothstep(0.05, 0.22, px);
        vec2 l0 = vec2(s0.x * 5.5, s0.y * 3.4), l1 = vec2(s1.x * 5.5, s1.y * 3.4) + 2.7;
        float t0 = 1.0 - abs(cN(l0) * 2.0 - 1.0), t1 = 1.0 - abs(cN(l1) * 2.0 - 1.0), f0 = 1.0 - abs(cN(l0 * 2.7 + 4.1) * 2.0 - 1.0), f1 = 1.0 - abs(cN(l1 * 2.7 + 4.1) * 2.0 - 1.0);
        float lace = mix(t0 * 0.6 + f0 * 0.4, t1 * 0.6 + f1 * 0.4, wph); lace = smoothstep(0.86 - 0.42 * foam, 1.02 - 0.3 * foam, lace);
        foam *= mix(0.3, lace, near) * water;
        // colour: the bed through clear water at the edge, brown-green where it's deep; foam white; the wet bank dark
        vec3 bed = vec3(0.16, 0.13, 0.09) * (0.8 + 0.4 * cN(mp * 1.7)), deepC = vec3(0.036, 0.037, 0.024); // tea-brown, an olive tinge where it's deep
        vec3 wc = mix(bed, deepC, smoothstep(0.0, 1.0, deep) * min(1.0, hw * 0.45 + 0.3));
        wc = mix(wc, vec3(0.5, 0.505, 0.47) * (0.35 + 0.65 * uDay), foam * 0.9);
        float gr = cN(mp * 2.3), cob = smoothstep(0.55, 0.75, cN(mp * 3.7 + 11.0));      // sand, and cobbles in it
        vec3 bank = mix(mix(vec3(0.24, 0.205, 0.15), vec3(0.17, 0.16, 0.14), cob) * (0.8 + 0.35 * gr), vec3(0.07, 0.06, 0.045) * (0.75 + 0.5 * gr), wetB);
        diffuseColor.rgb = mix(bank, wc, water);
        diffuseColor.a = mix(max(bedZ * 0.7, wetB * 0.75), mix(0.5, 0.9, deep), water) * smoothstep(0.0, 1.0, ends + (cN(vec2(along * 0.2, vR.x)) - 0.5) * 0.3); // clear at the edge: the bed shows
        diffuseColor.a = max(diffuseColor.a, foam * 0.85);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.95, 0.6, wetB), mix(0.05, 0.4, foam), water);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 wT = normalize(vec3(vT.x, 0.0, vT.y)), wB = vec3(-wT.z, 0.0, wT.x);        // the ripples in the channel's frame (across, along) on its real tilt
          vec3 gW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          normal = normalize((viewMatrix * vec4(normalize(gW + wB * rip.x + wT * rip.y), 0.0)).xyz); }`);
    mirror(mat, sh, o.grab, 'water * (1.0 - foam)');
  };
  mat.customProgramCacheKey = () => 'creek4';
  const meshes = [];
  for (const t of tiles.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.UV, 2));
    g.setAttribute('aF', new THREE.Float32BufferAttribute(t.F, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t.T, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.N, 3)); g.setIndex(t.I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'creek'; m.receiveShadow = true; m.renderOrder = 1; scene.add(m); meshes.push(m);
  }
  // ---- spray at the drops: drops thrown up and falling back, worked out on the GPU from time (like the fountains'),
  // a few hundred near you at most
  let spray = null;
  if (spots.length) {
    const per = 22, n = spots.length;
    const P = new Float32Array(n * per * 3), D = new Float32Array(n * per * 4), Nn = new Float32Array(n * per * 3);
    for (let s = 0, k = 0; s < n; s++) { const [x, y, z, hw, tx, tz, sl] = spots[s];
      for (let j = 0; j < per; j++, k++) { const off = (Math.random() * 2 - 1) * hw * 0.8, a = Math.random() * Math.PI * 2;
        P.set([x - tz * off + tx * (Math.random() - 0.5) * 3, y + 0.02, z + tx * off + tz * (Math.random() - 0.5) * 3], k * 3);
        Nn.set([tx * 0.6 + Math.cos(a) * 0.35, 0, tz * 0.6 + Math.sin(a) * 0.35], k * 3);
        D.set([0.35 + Math.random() * 0.4, Math.random(), (0.8 + Math.random() * 1.6) * Math.min(1.6, 0.5 + sl * 6), 0.2 + Math.random() * 0.6], k * 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('drop', new THREE.BufferAttribute(D, 4));
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: WU.uTime, uDay: WU.uDay, uScale: { value: 600 }, uFlow: U.uFlow, uCam: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec4 drop; uniform float uTime, uScale, uFlow; uniform vec3 uCam; varying float vA;
        void main() { float t = mod(uTime + drop.y * drop.x, drop.x); vec3 p = position + normal * drop.w * t + vec3(0.0, drop.z * t - 4.9 * t * t, 0.0);
          float near = 1.0 - smoothstep(60.0, 110.0, distance(position, uCam));
          vA = smoothstep(0.0, 0.04, t) * (1.0 - t / drop.x) * near * smoothstep(0.3, 0.7, uFlow);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = vA > 0.001 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = clamp(0.06 * uScale / -mv.z, 1.5, 9.0); }`,
      fragmentShader: `uniform float uDay; varying float vA; void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.88, 0.92, 0.94) * (0.35 + 0.65 * uDay), vA * 0.7 * (1.0 - r * r)); }` /* (soft drops, a mist close up) */ });
    spray = new THREE.Points(g, sm); spray.frustumCulled = false; spray.name = 'creek:spray'; scene.add(spray);
  }
  // the month: how full they run (Poway's rains come November to March)
  const FLOW = [0.8, 1, 1, 0.75, 0.45, 0.25, 0.15, 0.12, 0.12, 0.15, 0.35, 0.6];
  return {
    meshes, spray, count: data.lines.length, km: Math.round(km * 10) / 10,
    update(dt, camera, month) {
      U.uFlow.value = FLOW[((month | 0) + 11) % 12] ?? 0.6;
      if (spray) { spray.material.uniforms.uCam.value.copy(camera.position); spray.material.uniforms.uScale.value = (camera.isPerspectiveCamera ? 1 / Math.tan(camera.fov * Math.PI / 360) : 1) * 320; }
    },
    // where you'd be standing in the water (for splashes, a wet sound): the nearest creek within r and its level
    nearest(x, z, r = 4) { let best = null; for (const L of data.lines) for (let i = 0; i < L.length; i += 4) { const d = Math.hypot(L[i] / 10 - x, L[i + 1] / 10 - z); if (d < r && (!best || d < best.d)) best = { d, y: L[i + 2] / 10, w: L[i + 3] / 10 }; } return best; },
  };
}
