// The grain of a crown: a small tile of leaves lying over each other, each with its own tone and tilt. A tree fifty metres off is leaves of a
// pixel or two; its picture (or a twig's) shrunk to that is a smooth lump. With this over it, a crown keeps its glitter of light and dark leaves,
// its ragged edge and its holes at every distance: the leaves of the tile are drawn as big as they are, and never smaller than about four pixels
// (then as sprigs of leaves), so they don't boil as you move.
//   leafGrain(THREE)   -> the texture (made once): r a leaf's own number 0..1, g b which way it tips (0.5: flat), a how much light it gets (its rib and edges, the gap under it)
//   GRAIN_GLSL         -> vec4 leafGrain(vec2 p, vec2 dx, vec2 dy, float leaf)   p: where on the card, leaf: how long one leaf is there, in the same unit
const N = 256, LONG = 20, WIDE = 8.5;
let tex = null;
export function leafGrain(THREE) {
  if (tex) return tex;
  let s = 90210; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, D = new Uint8Array(N * N * 4), n = 1500, order = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < N * N; i++) { D[i * 4] = 20; D[i * 4 + 1] = D[i * 4 + 2] = 128; D[i * 4 + 3] = 70; } // (down between them: dark)
  for (let k = 0; k < n; k++) {
    const cx = rnd() * N, cy = rnd() * N, a = rnd() * Math.PI * 2, L = LONG * (0.7 + 0.6 * rnd()) / 2, W = WIDE * (0.7 + 0.6 * rnd()) / 2, c = Math.cos(a), q = Math.sin(a), v = (order[k] + 0.5) / n, t = rnd() * Math.PI * 2, m = Math.sqrt(rnd()), tx = Math.cos(t) * m, ty = Math.sin(t) * m, bend = (rnd() - 0.5) * 0.5;
    for (let y = -Math.ceil(L); y <= L; y++) for (let x = -Math.ceil(L); x <= L; x++) {
      const u = (x * c + y * q) / L, w = (-x * q + y * c) / W - bend * u * u; if (Math.abs(u) >= 1) continue; const edge = 1 - Math.abs(w) / Math.max(1e-3, (1 - u * u) * (1 - 0.25 * u)); if (edge <= 0) continue;
      const o = ((((cy + y) | 0) + N) % N * N + (((cx + x) | 0) + N) % N) * 4, half = w > 0 ? 1 : -1; // (its two halves fold up a little along the rib)
      D[o] = v * 255; D[o + 1] = 128 + 127 * Math.max(-1, Math.min(1, tx * 0.85 - q * half * 0.3)); D[o + 2] = 128 + 127 * Math.max(-1, Math.min(1, ty * 0.85 + c * half * 0.3)); D[o + 3] = 255 * Math.min(1, 0.55 + 0.45 * Math.min(1, edge * 3) + (Math.abs(w) < 0.12 ? 0.08 : 0));
    }
  }
  tex = new THREE.DataTexture(D, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; tex.name = 'leaf-grain'; return tex;
}
export const GRAIN_MEAN = '0.5, 0.5, 0.5, 0.72'; // the average leaf, for the cheap far plants (vegetation.js)
export const GRAIN_GLSL = /* glsl */`
uniform sampler2D uGrain;
vec4 leafGrain(vec2 p, vec2 dx, vec2 dy, float leaf) {
  float px = sqrt(abs(dx.x * dy.y - dx.y * dy.x)), L = max(log2(max(px * 4.2 / leaf, 1e-6)), 0.0), l = floor(L), f = smoothstep(0.2, 0.8, L - l), s = ${(LONG / N).toFixed(6)} / (leaf * exp2(l));
  return mix(textureGrad(uGrain, p * s + l * 0.37, dx * s, dy * s), textureGrad(uGrain, p * s * 0.5 + (l + 1.0) * 0.37, dx * s * 0.5, dy * s * 0.5), f);
}
`;
