// A soccer ball you drop, with the physics of a real one: 430 g, 22 cm, falling at 9.81, bouncing as grass and asphalt let it, turning as it rolls. It is stopped by exactly what stops you (the ground under your feet, the walls, trunks,
// stones, fences), so where it rolls, hops or hangs in the air is where the world you bump into isn't the one you see. O drops one in the game, walking into it or driving at it kicks it; tools/worldcheck/balls.js drops them by the dozen and measures.
//   W: { floor(x, z, y) -> the height a foot near y stands at, or null: none
//        road(x, z) -> well inside a street's asphalt: only there a knock upward counts as a hop (a curb may well throw it up)
//        wall(p, r, y) -> moves p { x, y, z } out of what stands there; { x, z } the way out, or null      soft(x, z) -> 0 paving .. 1 lawn, brush      water(x, z) -> its height or null }
//   newBall(x, y, z)      step(b, dt, W)      b: { x y z, vx vy vz, wx wy wz (its turning), still: seconds at rest, hits, kick: the hardest upward knock while rolling, m/s }
//   createBalls({ THREE, scene, W, sound }) -> { drop(x, y, z, vx, vy, vz), update(dt, feet: { x, y, z, vx, vz } | null, cars: [{ x, z, r, y, h, vx, vz }]), list, clear() }
export const R = 0.11; const M = 0.43, G = 9.81, DRAG = 0.5 * 1.2 * 0.24 * Math.PI * R * R / M, BITE = 1 / (1 + 1.5), ON = []; // (a hollow ball: 2/3 m r² to turn; BITE: of the slip at a touch, what a ball that doesn't skid gives up)
for (const [q, n] of [[0.38, 6], [0.72, 8], [0.96, 12]]) for (let i = 0; i < n; i++) ON.push([Math.cos((i + q) / n * 6.28319) * R * q, Math.sin((i + q) / n * 6.28319) * R * q]);

// well inside a street's asphalt, a corner's too, clear of every curb: also the one across a street's end
export const midStreet = (S, x, z) => { if (!S.onAsphalt(x, z, -0.5) && !S.inFillet(x, z)) return false; for (const [u, v] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) if (!S.onAsphalt(x + u, z + v, 0) && !S.inFillet(x + u, z + v)) return false; const q = S.query(x, z, {}); return !q || !(q.road >= 0) || q.s > 2 && q.s < S.len[q.road] - 2; };
export const newBall = (x, y, z, vx = 0, vy = 0, vz = 0) => ({ x, y, z, vx, vy, vz, wx: 0, wy: 0, wz: 0, still: 0, hits: 0, kick: 0, t: 0 });

// a touch: n the way out (unit), e how much of the blow comes back, mu its grip
function touch(b, nx, ny, nz, e, mu) {
  const vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn >= 0) return 0; const j = -vn * (1 + (vn < -0.35 ? e : 0)); b.vx += j * nx; b.vy += j * ny; b.vz += j * nz;
  const sx = b.vx - (b.wy * nz - b.wz * ny) * R, sy = b.vy - (b.wz * nx - b.wx * nz) * R, sz = b.vz - (b.wx * ny - b.wy * nx) * R, d = sx * nx + sy * ny + sz * nz, tx = sx - d * nx, ty = sy - d * ny, tz = sz - d * nz, s = Math.hypot(tx, ty, tz); // how its skin slips over what it touches
  if (s > 1e-6) { const f = Math.min(BITE, mu * j / s), k = 1.5 * f / R; b.vx -= f * tx; b.vy -= f * ty; b.vz -= f * tz; b.wx += (ny * tz - nz * ty) * k; b.wy += (nz * tx - nx * tz) * k; b.wz += (nx * ty - ny * tx) * k; }
  return -vn;
}
const P = { x: 0, y: 0, z: 0 };
export function step(b, dt, W) {
  if (b.still > 1) { const f = W.floor(b.x, b.z, b.y - R); if (f !== null && Math.abs(f + R - b.y) < 0.02) return b; b.still = 0; } // (it lies: only looked at)
  b.t += dt; let v = Math.hypot(b.vx, b.vy, b.vz); const n = Math.min(64, Math.max(1, Math.ceil(Math.max(dt * 120, v * dt / (R * 0.45))))), h = dt / n;
  for (let i = 0; i < n; i++) {
    v = Math.hypot(b.vx, b.vy, b.vz); const k = Math.max(0, 1 - DRAG * v * h); b.vx *= k; b.vz *= k; b.vy = b.vy * k - G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    const wet = W.water ? W.water(b.x, b.z) : null; if (wet !== null && b.y - R < wet) { const deep = Math.min(1, (wet - b.y + R) / (2 * R)), q = Math.exp(-h * 4 * deep); b.vy += G * h * 6 * deep; b.vx *= q; b.vy *= q; b.vz *= q; b.wet = true; } else b.wet = false; // it floats
    // walls first, by what holds your body at that height; then the ground, felt all round its lower half: a curb's edge or a stone's shoulder turns it aside
    P.x = b.x; P.y = b.y; P.z = b.z; const o = W.wall ? W.wall(P, R, b.y - R * 0.5) : null; if (o) { const l = Math.hypot(P.x - b.x, P.z - b.z); if (l > 1e-5 && l < 1.5) { const nx = (P.x - b.x) / l, nz = (P.z - b.z) / l; b.x = P.x; b.z = P.z; if (touch(b, nx, 0, nz, 0.6, 0.4) > 0.4) b.hits++; } else if (l >= 1.5) b.in = (b.in || 0) + 1; }
    const soft = W.soft ? W.soft(b.x, b.z) : 0; let down = false;
    for (let c = 0; c < 3; c++) { let best = R, bx = 0, by = 1, bz = 0, bd = 0, even = false; const f = W.floor(b.x, b.z, b.y - R); if (f === null) break;
      if (f > b.y) { best = 0; bd = f - b.y + R; } else { const e = R * 0.5, y0 = b.y - R, x1 = W.floor(b.x + e, b.z, y0) ?? f, x0 = W.floor(b.x - e, b.z, y0) ?? f, z1 = W.floor(b.x, b.z + e, y0) ?? f, z0 = W.floor(b.x, b.z - e, y0) ?? f; best = b.y - f;
        if (Math.abs(x1 + x0 - 2 * f) < 0.006 && Math.abs(z1 + z0 - 2 * f) < 0.006 && Math.abs(x1 - x0) < 0.25 && Math.abs(z1 - z0) < 0.25) { const gx = (x1 - x0) / (2 * e), gz = (z1 - z0) / (2 * e), l = Math.hypot(gx, 1, gz); best = (b.y - f) / l; bx = -gx / l; by = 1 / l; bz = -gz / l; even = true; } // even ground: its own tilt
        else for (const q of ON) { const g = W.floor(b.x + q[0], b.z + q[1], b.y - R); if (g === null || g < b.y - R) continue; const y = Math.min(0, g - b.y), l = Math.hypot(q[0], y, q[1]); if (l < best) { best = l; bx = -q[0] / l; by = -y / l; bz = -q[1] / l; } } bd = R - best; } if (bd <= 0) break;
      b.x += bx * bd; b.y += by * bd; b.z += bz * bd; if (bd > 0.12) b.deep = Math.max(b.deep || 0, bd); const was = b.vy, hit = touch(b, bx, by, bz, 0.68 - 0.3 * soft, 0.6); if (by > 0.6) down = true; if (hit > 0.5) b.hits++; if (b.roll > 0.3 && b.vy - was > 0.25 && by < 0.995 && (!W.road || W.road(b.x, b.z))) b.kick = Math.max(b.kick, b.vy); if (even || bd < 1e-4) break; }
    b.roll = down ? (b.roll || 0) + h : Math.max(0, (b.roll || 0) - h * 4);
    if (down) { const s = Math.hypot(b.vx, b.vz), slow = (0.018 + 0.07 * soft) * G * h; if (s > 1e-6) { const q = Math.max(0, 1 - slow / s); b.vx *= q; b.vz *= q; b.wx *= q; b.wy *= q * 0.995; b.wz *= q; } }
  }
  v = Math.hypot(b.vx, b.vy, b.vz); b.still = v < 0.09 && (b.roll > 0.05 || b.wet) ? b.still + dt : 0; if (b.still > 1) b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; return b;
}

// the ball itself: twelve black fives and twenty white sixes, sewn, scuffed and a little dusty
function skin(THREE) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), g = (1 + 5 ** 0.5) / 2, V = [], u = (...a) => { const l = Math.hypot(...a); V.push(new THREE.Vector4(a[0] / l, a[1] / l, a[2] / l, V.length < 12 ? 1 : 0)); };
  for (const a of [-1, 1]) for (const b of [-g, g]) { u(0, a, b); u(a, b, 0); u(b, 0, a); } for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) u(a, b, c); u(0, a / g, b * g); u(a / g, b * g, 0); u(a * g, 0, b / g); }
  m.onBeforeCompile = s => { s.uniforms.uPan = { value: V }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB; uniform vec4 uPan[32]; float bH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float bN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(bH(i), bH(i + vec3(1, 0, 0)), f.x), mix(bH(i + vec3(0, 1, 0)), bH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(bH(i + vec3(0, 0, 1)), bH(i + vec3(1, 0, 1)), f.x), mix(bH(i + vec3(0, 1, 1)), bH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec2 bPan(vec3 p) { float a = 9.0, b = 9.0, k = 0.0; for (int i = 0; i < 32; i++) { float d = acos(clamp(dot(p, uPan[i].xyz), -1.0, 1.0)) + uPan[i].w * 0.052; if (d < a) { b = a; a = d; k = uPan[i].w; } else b = min(b, d); } return vec2(k, b - a); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = normalize(vB); vec2 q = bPan(p); float seam = 1.0 - smoothstep(0.012, 0.05, q.y), sc = bN(p * 9.0) * 0.6 + bN(p * 31.0) * 0.4; diffuseColor.rgb = mix(vec3(0.80, 0.79, 0.75), vec3(0.028, 0.029, 0.033), q.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.28, 0.2), smoothstep(0.55, 0.85, sc) * 0.42); diffuseColor.rgb *= 1.0 - 0.55 * seam; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = 0.42 + 0.4 * bN(normalize(vB) * 9.0);'); }; m.customProgramCacheKey = () => 'ball1'; return m;
}
export function createBalls({ THREE, scene, W, sound = () => { } }) {
  const list = [], q = new THREE.Quaternion(), ax = new THREE.Vector3(); let geo = null, mat = null; const MAX = 12;
  const gone = i => { scene.remove(list[i].m); list.splice(i, 1); };
  return { list, clear() { while (list.length) gone(0); },
    drop(x, y, z, vx = 0, vy = 0, vz = 0) { if (!geo) { geo = new THREE.SphereGeometry(R, 40, 28); mat = skin(THREE); } if (list.length >= MAX) gone(0); const b = newBall(x, y, z, vx, vy, vz); b.m = new THREE.Mesh(geo, mat); b.m.castShadow = b.m.receiveShadow = true; b.m.name = 'soccer ball'; b.m.position.set(x, y, z); scene.add(b.m); list.push(b); return b; },
    update(dt, feet, cars) { for (let i = list.length - 1; i >= 0; i--) { const b = list[i], h0 = b.hits, v0 = Math.hypot(b.vx, b.vy, b.vz);
      const knock = (x, z, r, vx, vz, lift) => { const dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz) || 1, far = r + R - l; if (far <= 0) return; const nx = dx / l, nz = dz / l, va = (vx - b.vx) * nx + (vz - b.vz) * nz; b.x += nx * far; b.z += nz * far; b.still = 0; if (va > 0) { b.vx += nx * va * 1.5; b.vz += nz * va * 1.5; b.vy += va * lift; if (va > 1) sound(Math.min(0.6, va * 0.08), b); } }; // a foot, a bumper: far heavier than it
      if (feet && b.y > feet.y - 0.1 && b.y < feet.y + 1.7) knock(feet.x, feet.z, 0.26, feet.vx, feet.vz, 0.16); if (cars) for (const c of cars) if (b.y > c.y && b.y < c.y + c.h) knock(c.x, c.z, c.r, c.vx, c.vz, 0.22);
      step(b, Math.min(dt, 0.1), W); if (b.hits !== h0 && v0 > 1) sound(Math.min(0.5, v0 * 0.06), b); if (b.y < -200) { gone(i); continue; }
      b.m.position.set(b.x, b.y, b.z); const w = Math.hypot(b.wx, b.wy, b.wz); if (w > 0.01) b.m.quaternion.premultiply(q.setFromAxisAngle(ax.set(b.wx / w, b.wy / w, b.wz / w), w * dt)); } } };
}
