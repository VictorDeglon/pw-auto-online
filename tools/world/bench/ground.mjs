// The game's own road and walk shaders on a patch of street, without a browser: seconds a picture, on the software GL that comes with Mesa. For looking at the ground close up (cracks, joints, the curb).
//   node tools/world/bench/ground.mjs --out DIR [--asked FILE] [--at x,z] [--sun az,el] [--w 1280 --h 760 --ss 2] view ...
//     view: name:px,py,pz,tx,ty,tz[,fov]   metres; the street runs along z, its curb's foot at x 0, the walk from x 0.2 on, the road under x -0.46; --at: which piece of the world it is (where the cracks are)
import { writeFileSync, mkdirSync } from 'fs'; import { execFileSync } from 'child_process'; import { join, resolve, dirname } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const A = process.argv.slice(2), take = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A.splice(i, 2)[1] : d; }, OUT = resolve(take('--out', '.')), ask = take('--asked', ''), at = take('--at', '0,0').split(',').map(Number), [az, el] = take('--sun', '-60,38').split(',').map(v => v * Math.PI / 180), W = +take('--w', 1280), H = +take('--h', 760), SS = +take('--ss', 2), WAY = +take('--way', 7), here = dirname(fileURLToPath(import.meta.url)); mkdirSync(OUT, { recursive: true });
const { ROOT, load, usePatches } = await import('../../towns/esm.mjs'); if (ask) await usePatches((await import(pathToFileURL(resolve(ask)))).PATCHES);
const cv = () => ({ width: 1, height: 1, style: {}, getContext: () => new Proxy({}, { get: (t, k) => k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }) : () => ({ data: new Uint8ClampedArray(4) }), set: () => true }), addEventListener() { } }); globalThis.document = { createElement: cv, createElementNS: cv }; globalThis.self = globalThis;
const THREE = await import('three'), { loadSurfaces } = await load('src/world/surfaces.js'), { weatherWalk } = await load('src/world/towns/coast/walkway.js'), { LIP, GAP } = await load('src/world/towns/coast/roundwalk.js');
const S = await loadSurfaces(THREE, async (u, srgb) => { const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.image = { width: 1024, height: 1024 }; t.userData.file = join(ROOT, u); t.userData.srgb = srgb; return t; }, 'assets/pbr/'); weatherWalk(THREE, S.side);
const VS = `#version 300 es
precision highp float; in vec3 position; in vec2 uv; in vec3 color; in vec3 aNormal; uniform mat4 viewMatrix, projectionMatrix, modelMatrix; uniform vec2 uRep; out vec3 vViewPosition, vColor, vNormal; out vec2 vMapUv;
#include <common>
void main() { vec3 transformed;
#include <begin_vertex>
vec4 p = viewMatrix * vec4(position, 1.0); vViewPosition = -p.xyz; vColor = color; vNormal = mat3(viewMatrix) * aNormal; vMapUv = uv * uRep; gl_Position = projectionMatrix * p; }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
#define NUM_DIR_LIGHTS 1
#define USE_MAP
#define texture2D texture
#define varying in
struct DirectionalLight { vec3 direction; vec3 color; }; uniform DirectionalLight directionalLights[1]; struct RL { vec3 directDiffuse, directSpecular, indirectDiffuse, indirectSpecular; }; uniform mat4 viewMatrix; uniform vec3 cameraPosition; uniform sampler2D map, normalMap; uniform float roughness; uniform vec2 normalScale;
in vec3 vViewPosition, vColor, vNormal; in vec2 vMapUv; out vec4 outC;
vec3 RRT(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
#include <common>
void main() { vec4 diffuseColor = vec4(vColor, 1.0); float faceDirection = 1.0;
#include <map_fragment>
float roughnessFactor = 0.9;
#include <roughnessmap_fragment>
vec3 normal = normalize(vNormal), geo = normal;
{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); vec3 mn = texture(normalMap, vMapUv).xyz * 2.0 - 1.0; mn.xy *= normalScale; normal = normalize(mat3(T * k, B * k, normal) * mn); }
#include <normal_fragment_maps>
vec3 Ve = normalize(vViewPosition), L = directionalLights[0].direction, Hh = normalize(Ve + L); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; RL reflectedLight; float nl = max(dot(normal, L), 0.0), al = pow(roughnessFactor, 2.0), nh = max(dot(normal, Hh), 0.0), D = al * al / (3.14159 * pow(nh * nh * (al * al - 1.0) + 1.0, 2.0));
reflectedLight.directDiffuse = diffuseColor.rgb * directionalLights[0].color * nl; reflectedLight.directSpecular = directionalLights[0].color * nl * 0.04 * D * 0.25; reflectedLight.indirectDiffuse = diffuseColor.rgb * mix(vec3(0.12, 0.1, 0.07), vec3(0.3, 0.37, 0.5), 0.5 + 0.5 * dot(normal, up)); reflectedLight.indirectSpecular = vec3(0.0);
#include <aomap_fragment>
vec3 o = reflectedLight.directDiffuse + reflectedLight.directSpecular + reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular; o *= 1.25 / 0.6; o = RRT(mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * o); o = clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * o, 0.0, 1.0); outC = vec4(mix(1.055 * pow(o, vec3(1.0 / 2.4)) - 0.055, o * 12.92, vec3(lessThan(o, vec3(0.0031308)))), 1.0); }`;
const make = m => { const sh = { uniforms: {}, vertexShader: VS, fragmentShader: FS }; m.onBeforeCompile(sh, null); for (const k of ['vertexShader', 'fragmentShader']) sh[k] = sh[k].replace(/#include <\w+>/g, ''); sh.vertexShader = sh.vertexShader.replace(/\bvarying\b/g, 'out').replace(/\battribute\b/g, 'in'); const U = {}; const put = (k, v) => { if (v == null) return; if (k === 'uWalkLum') U[k] = 'lum'; else if (typeof v === 'number') U[k] = [v]; else if (v.isTexture) U[k] = v.userData.file ? { tex: v.userData.file, srgb: v.userData.srgb } : { px: [...v.image.data], w: v.image.width, h: v.image.height }; else if (v.isColor) U[k] = [v.r, v.g, v.b]; else if (v.toArray) U[k] = v.toArray(); }; for (const [k, u] of Object.entries(sh.uniforms)) put(k, u.value); put('map', m.map); put('normalMap', m.normalMap); U.normalScale = m.normalScale ? m.normalScale.toArray() : [1, 1]; U.uRep = m.map.repeat.toArray(); return { vs: sh.vertexShader, fs: sh.fragmentShader, U }; };
// the patch: road, pan, face, rounded top, gap, walk
const mesh = () => ({ p: [], uv: [], c: [], n: [], i: [] }), road = mesh(), walk = mesh(), quad = (M, P, uv, c, n) => { const b = M.p.length / 3; P.forEach((p, k) => { M.p.push(p[0] + at[0], p[1], p[2] + at[1]); M.uv.push(...uv[k]); M.c.push(...c); M.n.push(...(n[k] || n[0])); }); M.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
const Z0 = -14, Z1 = 14, strip = (M, a, b, ua, ub, c, na, nb = na) => quad(M, [[...a, Z0], [...a, Z1], [...b, Z1], [...b, Z0]], [[ua, Z0], [ua, Z1], [ub, Z1], [ub, Z0]].map(([u, v]) => M === road ? [u / 7, (v + at[1]) / 7] : [u, v + at[1]]), c, [na, na, nb, nb]), up = [0, 1, 0];
strip(road, [-WAY - 6, -0.01], [0, -0.01], -6, WAY, [1, 1, 1], up); // (on under the gutter, as in the game)
 const PAN = [0.8, 0.79, 0.75], CURB = [0.88, 0.875, 0.85], TOP = [0.97, 0.965, 0.945], WALK = [0.79, 0.765, 0.7], h = 0.15; // (roundwalk.js)
strip(walk, [-0.457, 0], [0, 0], -1.457, -1, PAN, up); strip(walk, [0, 0], [0.018, h - 0.03], -3, -2.14, CURB, [-0.99, 0.12, 0]); for (let k = 0; k < 4; k++) { const f = t => [0.018 + 0.03 * (1 - Math.cos(t * Math.PI / 2)), h - 0.03 + 0.03 * Math.sin(t * Math.PI / 2)], n = t => [-Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2), 0], a = k / 4, b = (k + 1) / 4; strip(walk, f(a), f(b), -2.14 + 0.14 * a, -2.14 + 0.14 * b - 0.001, CURB, n(a), n(b)); }
strip(walk, [0.048, h], [GAP[0], h], 0.048, GAP[0], TOP, up); strip(walk, [GAP[0], h], [GAP[1], h - LIP], GAP[0], GAP[1], WALK, up); strip(walk, [GAP[1], h - LIP], [1.7, h - LIP + 0.03], GAP[1], 1.7, WALK, up);
const views = A.map(v => { const [name, q] = v.split(':'), [px, py, pz, tx, ty, tz, fov = 45] = q.split(',').map(Number), c = new THREE.PerspectiveCamera(fov, W / H, 0.05, 200); c.position.set(px + at[0], py, pz + at[1]); c.lookAt(tx + at[0], ty, tz + at[1]); c.updateMatrixWorld(true); return { out: join(OUT, name + '.jpg'), view: c.matrixWorldInverse.elements.slice(), proj: c.projectionMatrix.elements.slice(), eye: c.position.toArray() }; });
const job = join(OUT, 'job.json'); writeFileSync(job, JSON.stringify({ W, H, SS, sun: [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], sunC: [2.05, 1.78, 1.36], draws: [{ ...make(S.road), ...road }, { ...make(S.side), ...walk }], views }));
console.log(execFileSync('python3', [join(here, 'draw.py'), job], { encoding: 'utf8', env: { ...process.env, LD_LIBRARY_PATH: '/usr/lib/aarch64-linux-gnu:/usr/lib/x86_64-linux-gnu', LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', EGL_PLATFORM: 'surfaceless', EGL_LOG_LEVEL: 'fatal' } }).trim()); process.exit(0);
