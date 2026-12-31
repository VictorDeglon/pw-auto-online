// The hills' ravines, gullies and rills, worked out by tools/world/erode.mjs (rain over the real terrain) and laid over the game's 12.8 m
// terrain grid, four posts to a cell each way. Three things read the same map, so they always agree:
//   heights    at(px, py) is what coreMeshAt (index.html) adds: feet, wheels, plants and grass stand on the eroded ground
//   light      the ground shader (src/nature/ground.js, CORE_LAND) turns its light by the map's slope at any distance, and lays gravel where water runs
//   relief     clipmap(): the ground near you drawn finer, as nested grids centred on you (geometry clipmaps, Losasso & Hoppe 2004, in the GPU form of
//              Asirvatham & Hoppe 2005): 3.2 m triangles out to 256 m, 6.4 m out to 512, each level's rim easing into the next one's surface, so
//              nothing cracks or pops. The heights live in textures the vertex shader reads, so moving costs nothing on the CPU. The
//              tiles' own mesh leaves out the cells the grids draw.
//   bumps      and finer yet, 0.4, 0.8 and 1.6 m triangles out to 77 m, for what no survey holds: the lumps under the tussocks, mounds, dents and
//              rills a hand deep (bumps(), a tile of 102 m that repeats). at() has them too, so feet and wheels feel what you see.
// Beside steep streets the same map holds something else (data/steepcells.bin, tools/world/steepcells.mjs): the terrain grid is pressed down until no street lies under it, and
// next to a wall or a bank whole corners of it sank metres too far, a trench where there is none. There the map says how far up (or down) the ground really is, in bigger steps (STEEP). Such cells
// have 1 in G: they are drawn and stood on like the others, but have no bumps, and their light stays the measured hill's.
//   const E = await loadErosion(THREE, { hgw, hgh })     null when the map isn't there or the GPU can't hold it (then the ground is as it was)
//   E.settle({ land, mesh, keep })                       leaves out every cell built on since: pressed under a road, cut finer (a shore), or keep(i, j)
//   E.clipmap({ mesh, normal, xOf, zOf, materials })     -> { group, update(px, py) }  px, py: you, in cells
import { imagePixels } from '../pixels.js'; import { dropPixels } from '../lean.js';

const S = 4, STEP = 0.02; // posts a cell; metres a step of the map
export const STEEP = 0.05; // ... and in a cell beside a steep street, where the ground can be six metres off the grid
export const ERO_U = { gEro: { value: null }, gEroN: { value: [1, 1, 0] }, gClip: { value: [0, 0, 0, 0] }, gFine: { value: [0, 0, 0, 0] } }; // gEroN: posts across and down, 1 when there is a map; gClip: the cells the nested grids cover, gFine: the ones the finest cover

// gCell: where a fragment is, in cells from the map's north-west corner. R of the map: how far the post moved (128: not at all), G: 0 in a cell left as
// it was, 1 in one beside a steep street, else 2 + how much water runs there
export const ERO_GLSL = /* glsl */`
uniform sampler2D gEro; uniform vec3 gEroN; uniform vec4 gClip, gFine; uniform vec2 gTileAt;
float eroD(vec2 f) { return (texture2D(gEro, (f + 0.5) / gEroN.xy).r * 255.0 - 128.0) * ${STEP}; }
float eroHill(vec2 f) { float g = texelFetch(gEro, ivec2(floor(f / ${S}.0)) * ${S} + 1, 0).g; return g > 0.002 && g < 0.006 ? 0.0 : eroD(f); } // the gullies only: what turns the light
bool eroOn(vec2 c) { return texelFetch(gEro, ivec2(floor(c)) * ${S} + 1, 0).g > 0.002; }
`;

// one post of the map, in metres. (A post on the rim between a steep cell and another is 0, so the step of the cell its texel counts to is always the right one)
const CD = /* glsl */`float cD(ivec2 q) { vec2 e = texelFetch(gEro, clamp(q, ivec2(0), ivec2(cSize.zw) - 1), 0).rg; return (e.r * 255.0 - 128.0) * (e.g > 0.002 && e.g < 0.006 ? ${STEEP} : ${STEP}); }`;

// ---- the bumps: MN x MN heights in metres, a post every 0.4 m (F of them to a post of the map), the same everywhere, and wrapping
const F = 8, MN = 256, CF = S * F;
export function bumps() {
  const M = new Float32Array(MN * MN), w = i => i & (MN - 1); let s = 20241; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [p, a] of [[8, 0.045], [4, 0.022], [2, 0.009]]) { const n = MN / p, G = Float32Array.from({ length: n * n }, r); for (let j = 0; j < MN; j++) for (let i = 0; i < MN; i++) { const u = i / p, v = j / p, a0 = Math.floor(u), b0 = Math.floor(v); let x = u - a0, y = v - b0; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); const g = (q, k) => G[((b0 + k) % n) * n + (a0 + q) % n]; M[j * MN + i] += a * ((g(0, 0) * (1 - x) + g(1, 0) * x) * (1 - y) + (g(0, 1) * (1 - x) + g(1, 1) * x) * y - 0.5); } }
  const dome = (x, z, R, h, k) => { for (let j = Math.floor(z - R); j <= z + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) { const d = Math.hypot(i - x, j - z) / R; if (d < 1) { const q = (1 - d * d) ** k; M[w(j) * MN + w(i)] += h * q; } } };
  for (let i = 0; i < 620; i++) dome(r() * MN, r() * MN, 1.7 + r() * 2.6, 0.025 + r() * r() * 0.085, 1.4); // tussocks' feet, clods, gopher mounds
  for (let i = 0; i < 200; i++) dome(r() * MN, r() * MN, 1.8 + r() * 3.4, -0.02 - r() * 0.05, 1.2); // hollows, old hoofprints run together
  for (let k = 0; k < 16; k++) { let x = r() * MN, z = r() * MN, a = r() * 6.283; const n = 40 + r() * 90, d = 0.03 + r() * 0.035; for (let i = 0; i < n; i++) { const e = Math.min(1, i / 10, (n - i) / 10); dome(x, z, 1.9, -d * e * 0.42, 1); a += (r() - 0.5) * 0.5; x += Math.cos(a) * 0.9; z += Math.sin(a) * 0.9; } } // rills
  let m = 0; for (const v of M) m += v / M.length; for (let i = 0; i < M.length; i++) M[i] = Math.max(-0.12, Math.min(0.14, M[i] - m)); return M;
}

// the cells beside steep streets: { n, at: which cell, sign: the grid's height at its corner when this was made (decimetres, the last eight bits), d: 25 posts each }; b: the file's bytes, unpacked
export function readSteep(b, hgw, hgh) { const [w, h, n] = new Uint32Array(b, 0, 3); if (w !== hgw || h !== hgh) { console.warn('[steepcells] made for another terrain grid'); return null; } return { n, at: new Uint32Array(b, 12, n), sign: new Uint8Array(b, 12 + n * 4, n), d: new Int8Array(b, 12 + n * 5) }; }
// ... laid over the pressed grid (mesh): on 2 for each cell it holds for, d the posts' steps up or down. A cell whose streets were moved since stays as it was, and so does a post beside a cell that isn't one
export function laySteep({ n, at, sign, d: q }, { mesh, hgw, hgh, on, d, keep = () => false }) {
  const CW = hgw - 1, W = CW * S + 1, P = S + 1; let laid = 0; const is = (i, j) => i >= 0 && j >= 0 && i < CW && j < hgh - 1 && on[j * CW + i] === 2, R = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < n; k++) { const c = at[k], i = c % CW, j = (c - i) / CW, s = Math.round(mesh[j * hgw + i] * 10) - sign[k] & 255; if (!on[c] && (s < 2 || s > 254) && !keep(i, j)) { on[c] = 2; laid++; } }
  for (let k = 0; k < n; k++) { const c = at[k], i = c % CW, j = (c - i) / CW; if (on[c] !== 2) continue; for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) R[v * 3 + u] = is(i + u - 1, j + v - 1);
    for (let y = 0; y <= S; y++) for (let x = 0; x <= S; x++) { const u = x === 0 ? 0 : x === S ? 2 : 1, v = y === 0 ? 0 : y === S ? 2 : 1; if (R[3 + u] && R[v * 3 + 1] && R[v * 3 + u]) d[(j * S + y) * W + i * S + x] = q[k * P * P + y * P + x]; } }
  return laid;
}
async function steepCells(url, hgw, hgh) { try { const r = await fetch(url); return r.ok ? readSteep(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hgw, hgh) : null; } catch (e) { return null; } } // (none: the grid as it is)

export async function loadErosion(THREE, { hgw, hgh, maxTexture = 8192, base = 'data/' }) {
  const W = (hgw - 1) * S + 1, H = (hgh - 1) * S + 1; if (maxTexture < Math.max(W, H)) { console.info('[erosion] left out: this GPU holds pictures up to', maxTexture); return null; }
  let a, b, steep = null; try { [a, b, steep] = await Promise.all([imagePixels(base + 'erosion.webp'), imagePixels(base + 'erosion_flow.webp'), steepCells(base + 'steepcells.bin', hgw, hgh)]); } catch (e) { console.warn('[erosion]', e); return null; }
  if (a.width !== W || a.height !== H) { console.warn('[erosion] made for another terrain grid: run tools/world/erode.mjs'); return null; }
  let px = new Uint8Array(a.data.buffer || a.data), T = new Uint8Array(W * H * 2); const fx = new Uint8Array(b.width * b.height); { const q = new Uint8Array(b.data.buffer || b.data); for (let i = 0; i < fx.length; i++) fx[i] = q[i * 4]; } a = null; b = { width: b.width, height: b.height }; const d = new Int8Array(W * H), on = new Uint8Array((hgw - 1) * (hgh - 1)), CW = hgw - 1;
  for (let i = 0; i < d.length; i++) { const v = px[i * 4] - 128; d[i] = v > -2 && v < 2 ? 0 : v; } px = null; // (the picture's own noise; and what isn't looked at again goes: the functions below would hold it for good)
  const M = bumps(), E = { W, H, d, on, S, cells: 0, steep: 0, bumps: M };
  // how far the ground moved at (px, py), in cells, over the same triangles the finest grid draws
  E.at = (px, py) => {
    const i = Math.floor(px), j = Math.floor(py); if (i < 0 || j < 0 || i >= CW || j >= hgh - 1 || !on[j * CW + i]) return 0;
    const u = px * S, v = py * S, a = Math.min(W - 2, Math.floor(u)), b = Math.min(H - 2, Math.floor(v)), k = b * W + a, x = u - a, y = v - b, h0 = d[k], h3 = d[k + W + 1];
    return (x > y ? h0 + (d[k + 1] - h0) * x + (h3 - d[k + 1]) * y : h0 + (h3 - d[k + W]) * x + (d[k + W] - h0) * y) * (on[j * CW + i] === 2 ? STEEP : STEP) + (E.fine ? E.bump(px, py) : 0);
  };
  // the bumps at (px, py), over the finest triangles; none beside a cell left as it was
  E.bump = (px, py) => {
    const u = px * CF, v = py * CF, a = Math.floor(u), b = Math.floor(v), x = u - a, y = v - b, g = (i, j) => M[((b + j) & (MN - 1)) * MN + ((a + i) & (MN - 1))] * E.calm(a + i, b + j), h0 = g(0, 0), h3 = g(1, 1);
    if (x > y) { const h1 = g(1, 0); return h0 + (h1 - h0) * x + (h3 - h1) * y; } const h2 = g(0, 1); return h0 + (h3 - h2) * x + (h2 - h0) * y;
  };
  E.calm = (qx, qy) => { // 0 at a cell left as it was, 1 from 3.8 m off
    const px = qx / CF, py = qy / CF, i = Math.min(CW - 1, Math.floor(px)), j = Math.min(hgh - 2, Math.floor(py)); let k = 1;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a >= 0 && b >= 0 && a < CW && b < hgh - 1 && on[b * CW + a] === 1) continue; const dx = Math.max(a - px, px - a - 1, 0), dy = Math.max(b - py, py - b - 1, 0), t = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 0.3); k *= t * t * (3 - 2 * t); }
    return k;
  };
  E.flow = (px, py) => { const x = Math.min(b.width - 1, Math.max(0, Math.round(px * S / 2))), y = Math.min(b.height - 1, Math.max(0, Math.round(py * S / 2))); return fx[y * b.width + x] / 255; };
  E.settle = ({ land, mesh, keep }) => {
    for (let j = 0; j < hgh - 1; j++) for (let i = 0; i < CW; i++) {
      const k = j * hgw + i; let any = false; for (let y = 0; y <= S && !any; y++) { const o = (j * S + y) * W + i * S; for (let x = 0; x <= S; x++) if (d[o + x]) { any = true; break; } }
      const built = q => Math.abs(land[q] - mesh[q]) > 0.02; if (any && !built(k) && !built(k + 1) && !built(k + hgw) && !built(k + hgw + 1) && !keep(i, j)) { on[j * CW + i] = 1; E.cells++; }
    }
    for (let j = 0; j < hgh - 1; j++) for (let i = 0; i < CW; i++) if (!on[j * CW + i]) for (let y = 0; y <= S; y++) { const o = (j * S + y) * W + i * S; for (let x = 0; x <= S; x++) d[o + x] = 0; } // a cell's rim stays put when its neighbour does
    if (steep) E.steep = laySteep(steep, { mesh, hgw, hgh, on, d, keep });
    steep = null;
    for (let y = 0; y < H; y++) { const cj = Math.min(hgh - 2, y >> 2), fy = Math.min(b.height - 1, y >> 1); for (let x = 0; x < W; x++) { const o = y * W + x; T[o * 2] = d[o] + 128; const c = on[cj * CW + Math.min(CW - 1, x >> 2)]; T[o * 2 + 1] = c === 1 ? Math.max(2, fx[fy * b.width + Math.min(b.width - 1, x >> 1)]) : c ? 1 : 0; } }
    const t = new THREE.DataTexture(T, W, H, THREE.RGFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.name = 'erosion'; t.needsUpdate = true;
    E.tex = ERO_U.gEro.value = dropPixels(t); T = null; ERO_U.gEroN.value = [W, H, 1]; return E.cells;
  };
  E.clipmap = opts => clipmap(THREE, E, hgw, hgh, opts); return E;
}

const R0 = 80, R1 = 160; // half the finest grid and half the next, in posts
const RF = [48, 96, 192]; // the same for the bumps' three, in their posts of 0.4 m
function clipmap(THREE, E, hgw, hgh, { mesh, normal, xOf, zOf, materials, tile, fine = true }) {
  // ---- one geometry: the fine grid, and round it a ring of posts twice as far apart. position: x, z posts from you, y how far apart
  let P = [], I = []; const grid = (r, s, hole) => { const n = r * 2 / s, id = new Int32Array((n + 1) * (n + 1)).fill(-1), at = (i, j) => { const k = j * (n + 1) + i; if (id[k] < 0) { id[k] = P.length / 3; P.push(i * s - r, s, j * s - r); } return id[k]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s - r, z = j * s - r; if (x >= -hole && x < hole && z >= -hole && z < hole) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); I.push(a, d, b, a, c, d); } };
  const made = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(P.length), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(P.length / 3 * 2), 2, true)); P = []; I = []; return g; }; // (what the standard material asks for; the shader makes its own)
  grid(R0, 1, 0); grid(R1, 2, R0); const g = made(); let gf = null; if (fine) { grid(RF[0], 1, 0); grid(RF[1], 2, RF[0]); grid(RF[2], 4, RF[1]); gf = made(); } E.fine = !!fine;
  // ---- the land the grids lie on: the tiles' heights and normals, and where each row and column is
  const near = t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, half = THREE.DataUtils.toHalfFloat, N = new Uint16Array(hgw * hgh * 2), n = [0, 0, 0];
  for (let j = 0; j < hgh; j++) for (let i = 0; i < hgw; i++) { normal(i, j, n); N[(j * hgw + i) * 2] = half(n[0]); N[(j * hgw + i) * 2 + 1] = half(n[2]); }
  const zs = new Float32Array(E.H); for (let j = 0; j < E.H; j++) zs[j] = zOf(j / S); const x0 = xOf(0), dx = (xOf(hgw - 1) - x0) / (E.W - 1);
  const U = { cLand: { value: near(new THREE.DataTexture(mesh, hgw, hgh, THREE.RedFormat, THREE.FloatType)) }, cNrm: { value: near(new THREE.DataTexture(N, hgw, hgh, THREE.RGFormat, THREE.HalfFloatType)) },
    cZ: { value: near(new THREE.DataTexture(zs, E.H > 4096 ? 4096 : E.H, E.H > 4096 ? 2 : 1, THREE.RedFormat, THREE.FloatType)) }, cAt: { value: new THREE.Vector2(-1e4, -1e4) }, cX: { value: new THREE.Vector2(x0, dx) }, cSize: { value: new THREE.Vector4(hgw, hgh, E.W, E.H) } };
  const VR = /* glsl */`
    uniform sampler2D cLand, cNrm, cZ, gEro; uniform vec2 cAt, cX; uniform vec4 cSize; uniform vec2 gTileAt; varying vec2 vCell;
    ${CD}
    float cD2(ivec2 q) { ivec2 o = q & 1; return o == ivec2(0) ? cD(q) : (cD(q - o) + cD(q + o)) * 0.5; } // the coarser grid's surface at this post (along its edges and its diagonal)
    vec3 clipN; vec3 clipAt() {
      ivec2 q = ivec2(cAt + position.xz), q1 = clamp(q, ivec2(0), ivec2(cSize.zw) - 1), c = min(q1 / ${S}, ivec2(cSize.xy) - 2); vec2 t = vec2(q1 - c * ${S}) / ${S}.0; ivec2 e = ivec2(1, 0);
      float a = texelFetch(cLand, c, 0).r, b = texelFetch(cLand, c + e.xy, 0).r, d = texelFetch(cLand, c + e.yx, 0).r, f = texelFetch(cLand, c + e.xx, 0).r;
      float h = t.x > t.y ? a + (b - a) * t.x + (f - b) * t.y : a + (f - d) * t.x + (d - a) * t.y; // the tiles' own triangles
      vec2 n = mix(mix(texelFetch(cNrm, c, 0).rg, texelFetch(cNrm, c + e.xy, 0).rg, t.x), mix(texelFetch(cNrm, c + e.yx, 0).rg, texelFetch(cNrm, c + e.xx, 0).rg, t.x), t.y); clipN = normalize(vec3(n.x, sqrt(max(0.02, 1.0 - dot(n, n))), n.y));
      float r = max(abs(position.x), abs(position.z)); h += position.y < 1.5 ? mix(cD(q1), cD2(q1), smoothstep(54.0, 78.0, r)) : cD(q1) * (1.0 - smoothstep(92.0, 158.0, r)); // each rim eased into what lies beyond it
      vCell = vec2(q1) / ${S}.0; return vec3(cX.x + cX.y * float(q1.x), h, texelFetch(cZ, ivec2(q1.y % 4096, q1.y / 4096), 0).r); }
  `;
  // the finest: posts of 0.4 m (cFine: you, in them) on the same triangles, lifted by the bumps
  if (fine) Object.assign(U, { cMic: { value: near(new THREE.DataTexture(E.bumps, MN, MN, THREE.RedFormat, THREE.FloatType)) }, cFine: { value: new THREE.Vector2(-1e5, -1e5) } });
  const VF = /* glsl */`
    uniform sampler2D cLand, cNrm, cZ, cMic, gEro; uniform vec2 cFine, cX; uniform vec4 cSize; uniform vec2 gTileAt; varying vec2 vCell; varying vec2 vMic;
    ${CD}
    float cM(ivec2 q) { return texelFetch(cMic, q & ${MN - 1}, 0).r; }
    float calm(ivec2 q) { vec2 p = vec2(q) / ${CF}.0; ivec2 c = min(q / ${CF}, ivec2(cSize.xy) - 2); float k = 1.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 a = c + ivec2(x, y); if (a.x >= 0 && a.y >= 0 && a.x < int(cSize.x) - 1 && a.y < int(cSize.y) - 1 && texelFetch(gEro, a * ${S} + 1, 0).g > 0.006) continue; vec2 e = max(max(vec2(a) - p, p - vec2(a) - 1.0), 0.0); k *= smoothstep(0.0, 0.3, length(e)); }
      return k; }
    vec3 clipN; vec3 clipAt() {
      ivec2 top = (ivec2(cSize.zw) - 1) * ${F}, q = clamp(ivec2(cFine + position.xz), ivec2(0), top), c = min(q / ${CF}, ivec2(cSize.xy) - 2); vec2 t = vec2(q - c * ${CF}) / ${CF}.0; ivec2 e = ivec2(1, 0);
      float a = texelFetch(cLand, c, 0).r, b = texelFetch(cLand, c + e.xy, 0).r, d = texelFetch(cLand, c + e.yx, 0).r, f = texelFetch(cLand, c + e.xx, 0).r;
      float h = t.x > t.y ? a + (b - a) * t.x + (f - b) * t.y : a + (f - d) * t.x + (d - a) * t.y;
      vec2 n = mix(mix(texelFetch(cNrm, c, 0).rg, texelFetch(cNrm, c + e.xy, 0).rg, t.x), mix(texelFetch(cNrm, c + e.yx, 0).rg, texelFetch(cNrm, c + e.xx, 0).rg, t.x), t.y); clipN = normalize(vec3(n.x, sqrt(max(0.02, 1.0 - dot(n, n))), n.y));
      ivec2 o = min(q / ${F}, ivec2(cSize.zw) - 2); vec2 u = vec2(q - o * ${F}) / ${F}.0; float h0 = cD(o), h3 = cD(o + e.xx); if (u.x > u.y) { float h1 = cD(o + e.xy); h += h0 + (h1 - h0) * u.x + (h3 - h1) * u.y; } else { float h2 = cD(o + e.yx); h += h0 + (h3 - h2) * u.x + (h2 - h0) * u.y; }
      float r = max(abs(position.x), abs(position.z)), k = calm(q), m = cM(q) * k; int s = int(position.y); ivec2 w = ((q / s) & 1) * s; // each rim eased into the next grid's surface, the last into the bare triangles
      float m2 = w == ivec2(0) ? m : (cM(q - w) * calm(q - w) + cM(q + w) * calm(q + w)) * 0.5, z = s == 1 ? smoothstep(${RF[0] - 12}.0, ${RF[0] - 1}.0, r) : s == 2 ? smoothstep(${RF[1] - 22}.0, ${RF[1] - 2}.0, r) : 0.0, go = s == 4 ? 1.0 - smoothstep(${RF[2] - 66}.0, ${RF[2] - 8}.0, r) : 1.0;
      h += mix(m, m2, z) * go; vMic = vec2(cM(q + ivec2(s, 0)) - cM(q - ivec2(s, 0)), cM(q + ivec2(0, s)) - cM(q - ivec2(0, s))) * k * go / (0.8 * float(s));
      vCell = vec2(q) / ${CF}.0; vec2 zf = vec2(texelFetch(cZ, ivec2(o.y % 4096, o.y / 4096), 0).r, texelFetch(cZ, ivec2((o.y + 1) % 4096, (o.y + 1) / 4096), 0).r); return vec3(cX.x + cX.y * float(q.x) / ${F}.0, h, mix(zf.x, zf.y, u.y)); }
  `;
  const own = far => materials.map((m0, k) => { const m = m0.clone(), [ti, tj] = tile(k), base = m0.onBeforeCompile, VS = far ? VR : VF; m.defines = { ...m0.defines, CLIPMAP: 1, ...(far ? {} : { CLIPFINE: 1 }) }; m.name = 'land:near';
    m.onBeforeCompile = sh => { base(sh); Object.assign(sh.uniforms, U); if (!far) sh.fragmentShader = 'varying vec2 vMic;\n' + sh.fragmentShader; sh.uniforms.gTileAt = { value: new THREE.Vector2(ti, tj) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <beginnormal_vertex>', 'vec3 clipP = clipAt(); vec3 objectNormal = clipN;').replace('#include <begin_vertex>', 'vec3 transformed = clipP;')
        .replace('#include <worldpos_vertex>', 'vMapUv = vec2(vCell.x / ' + (4096 / 12.8).toFixed(1) + ' - gTileAt.x, 1.0 - (vCell.y / ' + (4096 / 12.8).toFixed(1) + ' - gTileAt.y));\n#include <worldpos_vertex>'); };
    m.customProgramCacheKey = () => far ? 'landclip2' : 'landfine1'; return m; }), mats = own(true), matsF = fine ? own(false) : [];
  const C = { group: new THREE.Group(), U }, CELLS = 4096 / 12.8, meshes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(g, mats[0]); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.name = 'land:near'; C.group.add(m); return m; }), fines = !fine ? [] : [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(gf, matsF[0]); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.name = 'land:finest'; C.group.add(m); return m; }); C.group.name = 'land:near';
  const nx = Math.ceil((hgw - 1) / CELLS), nz = Math.ceil((hgh - 1) / CELLS), rc = R1 / S;
  C.mats = mats; C.warm = meshes[0]; C.warmFine = fines[0] || null;
  const lay = (set, M, x0, y0, x1, y1) => { let k = 0; // the photo tiles a grid reaches over: one draw each
    if (x1 > x0 && y1 > y0) for (let tj = Math.floor(y0 / CELLS); tj <= Math.floor((y1 - 1e-6) / CELLS) && k < 4; tj++) for (let ti = Math.floor(x0 / CELLS); ti <= Math.floor((x1 - 1e-6) / CELLS) && k < 4; ti++) { if (ti >= nx || tj >= nz) continue; const t = tj * nx + ti; if (!M[t]) continue; if (M[t].map !== materials[t].map) M[t].map = materials[t].map; set[k].material = M[t]; set[k++].visible = true; }
    for (; k < set.length; k++) set[k].visible = false; };
  // px, py: you, in cells. The grids step two cells at a time, so every post always falls on the same spots of the land
  C.update = (px, py) => {
    const ci = Math.round(px / 2) * 2, cj = Math.round(py / 2) * 2, x0 = Math.max(0, ci - rc), y0 = Math.max(0, cj - rc), x1 = Math.min(hgw - 1, ci + rc), y1 = Math.min(hgh - 1, cj + rc); U.cAt.value.set(ci * S, cj * S); ERO_U.gClip.value = x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : [0, 0, 0, 0];
    lay(meshes, mats, x0, y0, x1, y1); if (!fine) return;
    const fi = Math.round(px * S), fj = Math.round(py * S), q = RF[2] / CF, a = Math.max(0, fi / S - q), b = Math.max(0, fj / S - q), c = Math.min(hgw - 1, fi / S + q), d = Math.min(hgh - 1, fj / S + q); U.cFine.value.set(fi * F, fj * F); ERO_U.gFine.value = c > a && d > b ? [a, b, c, d] : [0, 0, 0, 0]; lay(fines, matsF, a, b, c, d); // (these step one post of the map at a time)
  };
  return C;
}
