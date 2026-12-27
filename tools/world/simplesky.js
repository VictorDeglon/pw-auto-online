// A simple sky for the viewers' pictures (natureview, streetview, roomview): blue overhead, pale at the horizon, soft fair-weather clouds, the sun's
// glow. The game has its own (src/sky.js); this is so no test picture stands on black or on flat grey. Softshot draws the same one.
//   const SKY = simpleSky(THREE, sunDir)   scene.add(SKY)      sunDir: a Vector3 it goes on reading
export function simpleSky(THREE, sunDir, R = 1500) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: sunDir } }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: /* glsl */`
varying vec3 p; uniform vec3 s;
float h(vec2 q) { uvec2 u = uvec2(ivec2(q)); uint n = u.x * 1597334677u ^ u.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) / 16777216.0; }
float n2(vec2 q) { vec2 i = floor(q), f = q - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 q) { float r = 0.0, a = 0.52; for (int i = 0; i < 6; i++) { r += a * n2(q); a *= 0.5; q = mat2(1.6, -1.2, 1.2, 1.6) * q + 17.0; } return r; }
void main() { vec3 d = normalize(p); float y = max(d.y, 0.0), t = pow(1.0 - y, 3.2), k = max(dot(d, s), 0.0), lo = 1.0 - smoothstep(0.05, 0.42, s.y);
  vec3 c = mix(vec3(0.10, 0.225, 0.51), vec3(0.56, 0.69, 0.84), t); c += lo * t * (0.35 + 0.65 * (dot(d, s) * 0.5 + 0.5)) * vec3(0.42, 0.06, -0.2);
  if (d.y > 0.015) { vec2 q = d.xz * 1.5 / (d.y + 0.13); float f = fb(q * vec2(1.15, 1.9) + vec2(3.1, 7.7)), a = smoothstep(0.55, 0.78, f) * 0.82 * smoothstep(0.015, 0.16, d.y), sh = smoothstep(0.62, 0.95, f) * 0.24; c = mix(c, vec3(1.0 + 0.1 * lo, 0.98 - 0.12 * lo, 0.97 - 0.25 * lo) * (1.05 - sh), a); }
  if (d.y < 0.0) c = mix(c, vec3(0.2, 0.17, 0.12), smoothstep(0.0, -0.02, d.y)); c += vec3(1.0, 0.86, 0.62) * (pow(k, 40.0) * 0.4 + pow(k, 1500.0) * 40.0); gl_FragColor = vec4(c, 1.0); }` }));
  m.frustumCulled = false; m.name = 'simple-sky'; return m;
}
