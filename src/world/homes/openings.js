// A house that stands open: its painted doors and window panes give way to the real ones (index.js here). A wall's or a door block's shader asks, for what is near a house that is open,
// whether it is one of those: the panes and doors let into its openings go, the wall round them stays. One set of numbers for every material that asks.
//   openable(THREE, m) -> m      setOpenings(homes, who)   homes: [{ x, z, r (all of it lies within), list: [{ x, z (the opening's middle on the wall's outer face), y0, y1, nx, nz (out), hw (half its width), kind: 0 a pane, 1 a door, 2 a room behind it, deep }] }]
export const N = 56, OPEN = { uOpN: { value: 0 }, uOpA: { value: null }, uOpB: { value: null }, uOpH: { value: null } };
const GLSL = /* glsl */`
uniform int uOpN; uniform vec4 uOpA[${N}], uOpB[${N}]; uniform vec4 uOpH[4];
bool standsOpen(vec3 p, vec3 n, bool block) {
  if (uOpN == 0 || (distance(p.xz, uOpH[0].xy) > uOpH[0].z && distance(p.xz, uOpH[1].xy) > uOpH[1].z && distance(p.xz, uOpH[2].xy) > uOpH[2].z && distance(p.xz, uOpH[3].xy) > uOpH[3].z)) return false;
  for (int i = 0; i < ${N}; i++) { if (i >= uOpN) break; vec4 a = uOpA[i], b = uOpB[i]; vec2 q = p.xz - a.xy; float d = -dot(q, b.xy), l = abs(dot(q, vec2(-b.y, b.x)));
    if (b.w > 1.5) { if (l < b.z && (d > (block ? 0.24 : 0.207) || !block && d > -0.01 && n.y > 0.5 && p.y < a.z + 0.05) && d < b.w - 2.0 && p.y > a.z - 0.5 && p.y < a.w && (block || p.y < a.z + 0.3 || l > b.z - 0.05 || d > b.w - 2.055 && dot(n.xz, b.xy) > 0.9 || n.y < -0.99 && p.y > a.w - 0.015)) return true; continue; } // (a garage that was drawn standing open: all that's in it, to the front corners of its sides and ceiling, 21.5 cm in, and of its floor, at the wall's face (tracts/life.js openGarage): one corner left behind and the whole triangle is pulled across the picture. The door's own frame ends at 20 cm and stays, and so does an eave of the main roof that comes down over its ceiling)
    if (block) { if (b.w > 0.5 && l < b.z && d > -0.02 && d < 0.3 && p.y > a.z - 0.15 && p.y < a.z + 0.5) return true; }
    else if (l < b.z + 0.012 && d > 0.04 && d < 0.3 && p.y > a.z - 0.03 && p.y < a.w + 0.03 && dot(n.xz, b.xy) > 0.9) return true; }
  return false; }
`;
export function openable(THREE, m) {
  if (m.userData.openable) return m; m.userData.openable = true; OPEN.uOpA.value ||= Array.from({ length: N }, () => new THREE.Vector4()); OPEN.uOpB.value ||= Array.from({ length: N }, () => new THREE.Vector4()); OPEN.uOpH.value ||= Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1, 0));
  const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); Object.assign(sh.uniforms, OPEN);
    sh.vertexShader = sh.vertexShader.replace('void main() {', GLSL + 'void main() {').replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
if (standsOpen((modelMatrix * instanceMatrix[3]).xyz, vec3(0.0), true)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#else
if (standsOpen((modelMatrix * vec4(position, 1.0)).xyz, normalize(mat3(modelMatrix) * normal), false)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif`); };
  m.customProgramCacheKey = () => key + '-open2'; return m; }
const LISTS = {}; // who: 'homes' the houses, 'places' every other building (src/world/interiors.js): two each at most
export function setOpenings(list, who = 'homes') { LISTS[who] = list; const homes = Object.values(LISTS).flat(); let n = 0; if (!OPEN.uOpA.value) return; for (let k = 0; k < 4; k++) { const h = homes[k]; OPEN.uOpH.value[k].set(h ? h.x : 0, h ? h.z : 0, h ? h.r : -1, 0); if (h) for (const o of h.list) if (n < N) { OPEN.uOpA.value[n].set(o.x, o.z, o.y0, o.y1); OPEN.uOpB.value[n++].set(o.nx, o.nz, o.hw, o.kind === 2 ? 2 + o.deep : o.kind); } } OPEN.uOpN.value = n; }
