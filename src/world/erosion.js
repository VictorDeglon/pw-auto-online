// The hills' ravines, gullies and rills, worked out by tools/world/erode.mjs (rain over the real terrain) and laid over the game's 12.8 m
// terrain grid, four posts to a cell each way. Three things read the same map, so they always agree:
//   heights    at(px, py) is what coreMeshAt (index.html) adds: feet, wheels, plants and grass stand on the eroded ground
//   light      the ground shader (src/nature/ground.js, CORE_LAND) turns its light by the map's slope at any distance, and lays gravel where water runs
//   relief     clipmap(): the ground near you drawn finer, as nested grids centred on you (geometry clipmaps, Losasso & Hoppe 2004, in the GPU form of
//              Asirvatham & Hoppe 2005): 3.2 m triangles out to 256 m, 6.4 m out to 512, each level's rim easing into the next one's surface, so
//              nothing cracks or pops. The heights live in textures the vertex shader reads, so moving costs nothing on the CPU. The
//              tiles' own mesh leaves out the cells the grids draw.
//   const E = await loadErosion(THREE, { hgw, hgh })     null when the map isn't there or the GPU can't hold it (then the ground is as it was)
//   E.settle({ land, mesh, keep })                       leaves out every cell built on since: pressed under a road, cut finer (a shore), or keep(i, j)
//   E.clipmap({ mesh, normal, xOf, zOf, materials })     -> { group, update(px, py) }  px, py: you, in cells
import { imagePixels } from '../pixels.js';

const S = 4, STEP = 0.02; // posts a cell; metres a step of the map
export const ERO_U = { gEro: { value: null }, gEroN: { value: [1, 1, 0] }, gClip: { value: [0, 0, 0, 0] } }; // gEroN: posts across and down, 1 when there is a map; gClip: the cells the nested grids cover

// gCell: where a fragment is, in cells from the map's north-west corner. R of the map: how far the post moved (128: not at all), G: 0 in a cell left as
// it was, else 1 + how much water runs there
export const ERO_GLSL = /* glsl */`
uniform sampler2D gEro; uniform vec3 gEroN; uniform vec4 gClip; uniform vec2 gTileAt;
float eroD(vec2 f) { return (texture2D(gEro, (f + 0.5) / gEroN.xy).r * 255.0 - 128.0) * ${STEP}; }
bool eroOn(vec2 c) { return texelFetch(gEro, ivec2(floor(c)) * ${S} + 1, 0).g > 0.002; }
`;

export async function loadErosion(THREE, { hgw, hgh, maxTexture = 8192, base = 'data/' }) {
  const W = (hgw - 1) * S + 1, H = (hgh - 1) * S + 1; if (maxTexture < Math.max(W, H)) { console.info('[erosion] left out: this GPU holds pictures up to', maxTexture); return null; }
  let a, b; try { [a, b] = await Promise.all([imagePixels(base + 'erosion.webp'), imagePixels(base + 'erosion_flow.webp')]); } catch (e) { console.warn('[erosion]', e); return null; }
  if (a.width !== W || a.height !== H) { console.warn('[erosion] made for another terrain grid: run tools/world/erode.mjs'); return null; }
  const d = new Int8Array(W * H), px = new Uint8Array(a.data.buffer || a.data), fx = new Uint8Array(b.data.buffer || b.data), T = new Uint8Array(W * H * 2), on = new Uint8Array((hgw - 1) * (hgh - 1)), CW = hgw - 1;
  for (let i = 0; i < d.length; i++) { const v = px[i * 4] - 128; d[i] = v > -2 && v < 2 ? 0 : v; } // (the picture's own noise)
  const E = { W, H, d, on, S, cells: 0 };
  // how far the ground moved at (px, py), in cells, over the same triangles the finest grid draws
  E.at = (px, py) => {
    const i = Math.floor(px), j = Math.floor(py); if (i < 0 || j < 0 || i >= CW || j >= hgh - 1 || !on[j * CW + i]) return 0;
    const u = px * S, v = py * S, a = Math.min(W - 2, Math.floor(u)), b = Math.min(H - 2, Math.floor(v)), k = b * W + a, x = u - a, y = v - b, h0 = d[k], h3 = d[k + W + 1];
    return (x > y ? h0 + (d[k + 1] - h0) * x + (h3 - d[k + 1]) * y : h0 + (h3 - d[k + W]) * x + (d[k + W] - h0) * y) * STEP;
  };
  E.flow = (px, py) => { const x = Math.min(b.width - 1, Math.max(0, Math.round(px * S / 2))), y = Math.min(b.height - 1, Math.max(0, Math.round(py * S / 2))); return fx[(y * b.width + x) * 4] / 255; };
  E.settle = ({ land, mesh, keep }) => {
    for (let j = 0; j < hgh - 1; j++) for (let i = 0; i < CW; i++) {
      const k = j * hgw + i; let any = false; for (let y = 0; y <= S && !any; y++) { const o = (j * S + y) * W + i * S; for (let x = 0; x <= S; x++) if (d[o + x]) { any = true; break; } }
      const built = q => Math.abs(land[q] - mesh[q]) > 0.02; if (any && !built(k) && !built(k + 1) && !built(k + hgw) && !built(k + hgw + 1) && !keep(i, j)) { on[j * CW + i] = 1; E.cells++; }
    }
    for (let j = 0; j < hgh - 1; j++) for (let i = 0; i < CW; i++) if (!on[j * CW + i]) for (let y = 0; y <= S; y++) { const o = (j * S + y) * W + i * S; for (let x = 0; x <= S; x++) d[o + x] = 0; } // a cell's rim stays put when its neighbour does
    for (let y = 0; y < H; y++) { const cj = Math.min(hgh - 2, y >> 2), fy = Math.min(b.height - 1, y >> 1); for (let x = 0; x < W; x++) { const o = y * W + x; T[o * 2] = d[o] + 128; T[o * 2 + 1] = on[cj * CW + Math.min(CW - 1, x >> 2)] ? Math.max(1, fx[(fy * b.width + Math.min(b.width - 1, x >> 1)) * 4]) : 0; } }
    const t = new THREE.DataTexture(T, W, H, THREE.RGFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.name = 'erosion'; t.needsUpdate = true;
    E.tex = ERO_U.gEro.value = t; ERO_U.gEroN.value = [W, H, 1]; return E.cells;
  };
  E.clipmap = opts => clipmap(THREE, E, hgw, hgh, opts); return E;
}

const R0 = 80, R1 = 160; // half the finest grid and half the next, in posts
function clipmap(THREE, E, hgw, hgh, { mesh, normal, xOf, zOf, materials, tile }) {
  // ---- one geometry: the fine grid, and round it a ring of posts twice as far apart. position: x, z posts from you, y how far apart
  const P = [], I = []; const grid = (r, s, hole) => { const n = r * 2 / s, id = new Int32Array((n + 1) * (n + 1)).fill(-1), at = (i, j) => { const k = j * (n + 1) + i; if (id[k] < 0) { id[k] = P.length / 3; P.push(i * s - r, s, j * s - r); } return id[k]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s - r, z = j * s - r; if (x >= -hole && x < hole && z >= -hole && z < hole) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); I.push(a, d, b, a, c, d); } };
  grid(R0, 1, 0); grid(R1, 2, R0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(P.length), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(P.length / 3 * 2), 2, true)); // (what the standard material asks for; the shader makes its own)
  // ---- the land the grids lie on: the tiles' heights and normals, and where each row and column is
  const near = t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, half = THREE.DataUtils.toHalfFloat, N = new Uint16Array(hgw * hgh * 2), n = [0, 0, 0];
  for (let j = 0; j < hgh; j++) for (let i = 0; i < hgw; i++) { normal(i, j, n); N[(j * hgw + i) * 2] = half(n[0]); N[(j * hgw + i) * 2 + 1] = half(n[2]); }
  const zs = new Float32Array(E.H); for (let j = 0; j < E.H; j++) zs[j] = zOf(j / S); const x0 = xOf(0), dx = (xOf(hgw - 1) - x0) / (E.W - 1);
  const U = { cLand: { value: near(new THREE.DataTexture(mesh, hgw, hgh, THREE.RedFormat, THREE.FloatType)) }, cNrm: { value: near(new THREE.DataTexture(N, hgw, hgh, THREE.RGFormat, THREE.HalfFloatType)) },
    cZ: { value: near(new THREE.DataTexture(zs, E.H > 4096 ? 4096 : E.H, E.H > 4096 ? 2 : 1, THREE.RedFormat, THREE.FloatType)) }, cAt: { value: new THREE.Vector2(-1e4, -1e4) }, cX: { value: new THREE.Vector2(x0, dx) }, cSize: { value: new THREE.Vector4(hgw, hgh, E.W, E.H) } };
  const VS = /* glsl */`
    uniform sampler2D cLand, cNrm, cZ, gEro; uniform vec2 cAt, cX; uniform vec4 cSize; uniform vec2 gTileAt; varying vec2 vCell;
    float cD(ivec2 q) { return (texelFetch(gEro, clamp(q, ivec2(0), ivec2(cSize.zw) - 1), 0).r * 255.0 - 128.0) * ${STEP}; }
    float cD2(ivec2 q) { ivec2 o = q & 1; return o == ivec2(0) ? cD(q) : (cD(q - o) + cD(q + o)) * 0.5; } // the coarser grid's surface at this post (along its edges and its diagonal)
    vec3 clipN; vec3 clipAt() {
      ivec2 q = ivec2(cAt + position.xz), q1 = clamp(q, ivec2(0), ivec2(cSize.zw) - 1), c = min(q1 / ${S}, ivec2(cSize.xy) - 2); vec2 t = vec2(q1 - c * ${S}) / ${S}.0; ivec2 e = ivec2(1, 0);
      float a = texelFetch(cLand, c, 0).r, b = texelFetch(cLand, c + e.xy, 0).r, d = texelFetch(cLand, c + e.yx, 0).r, f = texelFetch(cLand, c + e.xx, 0).r;
      float h = t.x > t.y ? a + (b - a) * t.x + (f - b) * t.y : a + (f - d) * t.x + (d - a) * t.y; // the tiles' own triangles
      vec2 n = mix(mix(texelFetch(cNrm, c, 0).rg, texelFetch(cNrm, c + e.xy, 0).rg, t.x), mix(texelFetch(cNrm, c + e.yx, 0).rg, texelFetch(cNrm, c + e.xx, 0).rg, t.x), t.y); clipN = normalize(vec3(n.x, sqrt(max(0.02, 1.0 - dot(n, n))), n.y));
      float r = max(abs(position.x), abs(position.z)); h += position.y < 1.5 ? mix(cD(q1), cD2(q1), smoothstep(54.0, 78.0, r)) : cD(q1) * (1.0 - smoothstep(92.0, 158.0, r)); // each rim eased into what lies beyond it
      vCell = vec2(q1) / ${S}.0; return vec3(cX.x + cX.y * float(q1.x), h, texelFetch(cZ, ivec2(q1.y % 4096, q1.y / 4096), 0).r); }
  `;
  const mats = materials.map((m0, k) => { const m = m0.clone(), [ti, tj] = tile(k), base = m0.onBeforeCompile; m.defines = { ...m0.defines, CLIPMAP: 1 }; m.name = 'land:near';
    m.onBeforeCompile = sh => { base(sh); Object.assign(sh.uniforms, U); sh.uniforms.gTileAt = { value: new THREE.Vector2(ti, tj) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <beginnormal_vertex>', 'vec3 clipP = clipAt(); vec3 objectNormal = clipN;').replace('#include <begin_vertex>', 'vec3 transformed = clipP;')
        .replace('#include <worldpos_vertex>', 'vMapUv = vec2(vCell.x / ' + (4096 / 12.8).toFixed(1) + ' - gTileAt.x, 1.0 - (vCell.y / ' + (4096 / 12.8).toFixed(1) + ' - gTileAt.y));\n#include <worldpos_vertex>'); };
    m.customProgramCacheKey = () => 'landclip1'; return m; });
  const C = { group: new THREE.Group(), U }, CELLS = 4096 / 12.8, meshes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(g, mats[0]); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.name = 'land:near'; C.group.add(m); return m; }); C.group.name = 'land:near';
  const nx = Math.ceil((hgw - 1) / CELLS), nz = Math.ceil((hgh - 1) / CELLS), rc = R1 / S;
  C.mats = mats; C.warm = meshes[0];
  // px, py: you, in cells. The grids step two cells at a time, so every post always falls on the same spots of the land
  C.update = (px, py) => {
    const ci = Math.round(px / 2) * 2, cj = Math.round(py / 2) * 2, x0 = Math.max(0, ci - rc), y0 = Math.max(0, cj - rc), x1 = Math.min(hgw - 1, ci + rc), y1 = Math.min(hgh - 1, cj + rc); let k = 0; U.cAt.value.set(ci * S, cj * S); ERO_U.gClip.value = x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : [0, 0, 0, 0];
    if (x1 > x0 && y1 > y0) for (let tj = Math.floor(y0 / CELLS); tj <= Math.floor((y1 - 1) / CELLS) && k < 4; tj++) for (let ti = Math.floor(x0 / CELLS); ti <= Math.floor((x1 - 1) / CELLS) && k < 4; ti++) { if (ti >= nx || tj >= nz) continue; const t = tj * nx + ti; if (!mats[t]) continue; if (mats[t].map !== materials[t].map) mats[t].map = materials[t].map; meshes[k].material = mats[t]; meshes[k++].visible = true; }
    for (; k < 4; k++) meshes[k].visible = false;
  };
  return C;
}
