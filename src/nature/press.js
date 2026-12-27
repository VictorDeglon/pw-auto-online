// Where the grass has been walked on and driven over. Feet and tyres press it down the way they were going; it springs half back in a
// couple of seconds and stands up again over a minute (games keep the same map for snow and mud; this is it for grass).
// One RGBA8 texture round you, 64 m across at 12.5 cm: R, G which way it lies, B how hard it was pressed, A when (half seconds, modulo 128 s).
//   const P = createPress({ THREE, renderer })
//   P.mark(id, x, z, r, hard, now)    something at x, z this frame, r wide: laid down from where the same id was last (a jump starts anew)
//   P.update(x, z, now)               once a frame: follows you, sends what changed, forgets what has stood up again
// PRESS_U: the uniforms; PRESS_GLSL: vec3 pressAt(vec2 p): which way it lies, and how much it still does, 0..1
export const PRESS_U = { gPress: { value: null }, gPressW: { value: [0, 0, 64, 0] } };
export const PRESS_GLSL = /* glsl */`
uniform sampler2D gPress; uniform vec4 gPressW; // the window's middle, its width (0: off), the time in half seconds
vec3 pressAt(vec2 p) {
  if (gPressW.z < 1.0) return vec3(0.0); vec2 q = abs(p - gPressW.xy); if (max(q.x, q.y) > gPressW.z * 0.47) return vec3(0.0);
  vec4 t = texelFetch(gPress, ivec2(mod(floor(p * 8.0), 512.0)), 0) * 255.0; if (t.b < 1.0) return vec3(0.0);
  float age = mod(gPressW.w - t.a, 256.0) * 0.5; return vec3((t.rg - 128.0) / 127.0, t.b / 255.0 * (1.0 - 0.35 * smoothstep(0.3, 2.5, age)) * (1.0 - smoothstep(12.0, 58.0, age))); }
`;
const N = 512, M = 0.125, TILE = 64, NT = N / TILE, SIZE = N * M;
export function createPress({ THREE, renderer }) {
  const data = new Uint8Array(N * N * 4), tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.needsUpdate = true;
  const buf = new THREE.DataTexture(new Uint8Array(TILE * TILE * 4), TILE, TILE, THREE.RGBAFormat, THREE.UnsignedByteType); buf.generateMipmaps = false;
  const dirty = new Set(), live = new Map(), last = new Map(), P2 = new THREE.Vector2(), mod = (v, n) => ((v % n) + n) % n; let up = false, sweep = 0, cx = 1e9, cz = 1e9; PRESS_U.gPress.value = tex;
  const stampT = now => Math.floor(now * 2) & 255;
  function dab(x, z, r, dx, dz, hard, st, now) { // a round print, softer at its rim; a deeper one already there stays
    const i0 = Math.floor((x - r) / M), i1 = Math.floor((x + r) / M), j0 = Math.floor((z - r) / M), j1 = Math.floor((z + r) / M);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = (i + 0.5) * M - x, b = (j + 0.5) * M - z, d = Math.hypot(a, b) / r; if (d > 1.15) continue; const h = hard * Math.min(1, (1.15 - d) * 3), u = mod(i, N), v = mod(j, N), k = (v * N + u) * 4, age = (st - data[k + 3] & 255) * 0.5;
      if (data[k + 2] > h && age < 6) { data[k + 3] = st; continue; } let ox = dx + a * 0.8, oz = dz + b * 0.8; const l = Math.hypot(ox, oz) || 1; data[k] = 128 + ox / l * 126; data[k + 1] = 128 + oz / l * 126; data[k + 2] = h; data[k + 3] = st; const t = (v >> 6) * NT + (u >> 6); dirty.add(t); live.set(t, now); }
  }
  function mark(id, x, z, r, hard, now) {
    if (Math.abs(x - cx) > SIZE * 0.44 || Math.abs(z - cz) > SIZE * 0.44) { last.delete(id); return; } const p = last.get(id), st = stampT(now), h = Math.round(255 * hard);
    if (!p || Math.hypot(x - p.x, z - p.z) > 6) { last.set(id, { x, z, t: now }); return; } // (new here, or it jumped)
    const L = Math.hypot(x - p.x, z - p.z); p.t = now; if (L < 0.04) return; const dx = (x - p.x) / L, dz = (z - p.z) / L, n = Math.max(1, Math.ceil(L / (r * 0.8))); for (let k = 1; k <= n; k++) dab(p.x + (x - p.x) * k / n, p.z + (z - p.z) * k / n, r, dx, dz, h, st, now); p.x = x; p.z = z;
  }
  function send(t) { const tx = t % NT, ty = Math.floor(t / NT), d = buf.image.data; if (!renderer || !up) { tex.needsUpdate = true; return; } for (let j = 0; j < TILE; j++) d.set(data.subarray(((ty * TILE + j) * N + tx * TILE) * 4, ((ty * TILE + j) * N + (tx + 1) * TILE) * 4), j * TILE * 4); buf.needsUpdate = true; renderer.copyTextureToTexture(P2.set(tx * TILE, ty * TILE), buf, tex); }
  function update(x, z, now) {
    if (renderer && !up) { renderer.initTexture(tex); up = true; }
    // the window wraps round: what you leave behind must be gone before the same texels are somewhere else
    if (Math.abs(x - cx) > 4 || Math.abs(z - cz) > 4) { const far = Math.abs(x - cx) > SIZE || Math.abs(z - cz) > SIZE; cx = x; cz = z; for (const t of [...live.keys()]) { const a = mod((t % NT + 0.5) * TILE * M - x + SIZE / 2, SIZE) - SIZE / 2, b = mod((Math.floor(t / NT) + 0.5) * TILE * M - z + SIZE / 2, SIZE) - SIZE / 2; if (far || Math.max(Math.abs(a), Math.abs(b)) > SIZE / 2 - TILE * M * 0.6) wipe(t); } }
    PRESS_U.gPressW.value = [x, z, SIZE, (now * 2) % 256];
    if (now - sweep > 2) { sweep = now; const st = stampT(now); for (const [t, w] of [...live]) { if (now - w > 60) { wipe(t); continue; } const tx = t % NT * TILE, ty = Math.floor(t / NT) * TILE; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) { const k = ((ty + j) * N + tx + i) * 4; if (data[k + 2] && ((st - data[k + 3]) & 255) > 118) { data[k + 2] = 0; dirty.add(t); } } } for (const [id, p] of last) if (now - p.t > 5) last.delete(id); }
    let n = 0; for (const t of dirty) { send(t); dirty.delete(t); if (++n > 5) break; }
  }
  function wipe(t) { const tx = t % NT * TILE, ty = Math.floor(t / NT) * TILE; for (let j = 0; j < TILE; j++) data.fill(0, ((ty + j) * N + tx) * 4, ((ty + j) * N + tx + TILE) * 4); live.delete(t); dirty.add(t); }
  return { mark, update, tex, live };
}
