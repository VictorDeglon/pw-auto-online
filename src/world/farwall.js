// The walls of buildings far off (index.html farProxy, past LOD_BLD): windows, doors and shop fronts from one small sheet
// (assets/world/facades.json, drawn by tools/world/facades.mjs from the rules the near walls follow), laid out bay by bay
// and floor by floor as the wall up close has them, so nothing jumps where one takes over from the other.
//   loadFarWalls(THREE, base) -> the sheet (null: plain walls, as before)
//   wallUV(style, role, len, out) -> out.k the kind of wall (-1: plain), out.a, out.b: where on its row the wall starts and ends
//   FARWALL_GLSL: vec3 farWall(vec2 uv), the sheet's answer; farCode(k, v): what goes in uv.y
export const W = 256, H = 32;
const office = up => [[0, 28.5, 0.95, 2.9, 1, 0, 1], ...Array.from({ length: 19 }, (_, k) => [k * 1.5, k * 1.5 + 0.07, 0.95, 2.9, 0, 0, 0.3])], panels = () => Array.from({ length: 4 }, (_, k) => [k * 7.2, k * 7.2 + 0.12, 0, 9, 0, 0, 0.7]);
// len: metres a row covers, bays: how many of its bays that is, step: how long a bay is on a real wall (0: metres straight), st: a storey
export const KINDS = [
  { name: 'house front', len: 27, bays: 8, step: 3.3, st: 2.95, eave: 1, tall: 1, open: { style: 0, role: 1, gBit: 1 } },
  { name: 'house back', len: 31.8, bays: 8, step: 3.9, st: 2.95, eave: 1, tall: 1, open: { style: 0, role: 2 } },
  { name: 'house side', len: 31.8, bays: 8, step: 3.9, st: 2.95, eave: 1, tall: 1, open: { style: 0, role: 0 } },
  { name: 'row front', len: 26, bays: 4, step: 6.5, st: 2.95, eave: 1, tall: 1, open: { style: 7, role: 1 } },
  { name: 'row back', len: 26, bays: 4, step: 6.5, st: 2.95, eave: 1, tall: 1, open: { style: 7, role: 2 } },
  { name: 'shop front', len: 28.8, bays: 4, step: 7.2, st: 4.6, open: { style: 1, role: 1 } },
  { name: 'shop back', len: 32, bays: 2, step: 0, st: 4.6, open: { style: 1, role: 2 } },
  { name: 'store front', len: 57.6, bays: 1, step: 0, st: 6, open: { style: 2, role: 1 }, draw: panels },
  { name: 'store back', len: 36, bays: 2, step: 0, st: 6, open: { style: 2, role: 2 }, draw: panels },
  { name: 'office', len: 28.5, bays: 19, step: 0, st: 3.4, draw: office },
  { name: 'garages', len: 25.9, bays: 8, step: 3.2, st: 2.8, open: { style: 6, role: 1 } },
];
const HF = 0, HB = 1, HS = 2, RF = 3, RB = 4, SF = 5, SB = 6, BF = 7, BB = 8, OF = 9, GD = 10;
export function wallUV(style, role, len, out) {
  const front = role === 1 || role === 3, back = role === 2; out.k = -1;
  if (style === 0) out.k = front ? HF : back ? HB : HS; else if (style === 5) out.k = back ? HB : HS; else if (style === 7) out.k = front ? RF : back ? RB : HS;
  else if (style === 1) out.k = front ? SF : SB; else if (style === 2) out.k = front ? BF : back ? BB : -1; else if (style === 3) out.k = OF; else if (style === 6 && front && len > 2.4) out.k = GD;
  if (out.k < 0) return out; const K = KINDS[out.k]; let n = K.step ? Math.floor((len - (out.k <= HS ? 0.6 : 0)) / K.step + (out.k === RF || out.k === RB ? 0.5 : 0)) : 0; if (K.step && n < 1) { if (out.k === SF || out.k === RF || out.k === RB || out.k === GD) n = 1; else { out.k = -1; return out; } }
  out.a = 0; out.b = K.step ? n / K.bays : len / K.len; if (out.k === BF) { out.a = 0.5 - out.b / 2; out.b = 0.5 + out.b / 2; } return out; // (a big store's doors are in its middle)
}
export const farCode = (k, v) => k < 0 ? -1 : k * 64 + 1 + Math.max(-0.99, Math.min(62, v));
export async function loadFarWalls(THREE, base) {
  try { const J = await (await fetch(base + 'facades.json')).json(), s = atob(J.rgb), n = J.w * J.h * J.layers, D = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { D[i * 4] = s.charCodeAt(i * 3); D[i * 4 + 1] = s.charCodeAt(i * 3 + 1); D[i * 4 + 2] = s.charCodeAt(i * 3 + 2); D[i * 4 + 3] = 255; }
    const t = new THREE.DataArrayTexture(D, J.w, J.h, J.layers); t.format = THREE.RGBAFormat; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  } catch (e) { console.warn('[farwall] plain far walls:', e.message); return null; }
}
export const FARWALL_GLSL = /* glsl */`
uniform mediump sampler2DArray uFarWall; varying vec2 vFarUv;
vec4 farWall(out vec2 cell) { // red glass, green light things, blue the wall left; alpha 0 on a plain wall. cell: which bay of which floor
  if (vFarUv.y < 0.0) { cell = vec2(0.0); return vec4(0.0, 0.0, 1.0, 0.0); }
  float k = floor(vFarUv.y / 64.0), v = vFarUv.y - k * 64.0 - 1.0, f = max(0.0, floor(v)); cell = vec2(floor(vFarUv.x * 8.0), f);
  return vec4(textureGrad(uFarWall, vec3(vFarUv.x, clamp(v - f, 0.02, 0.98), k * 2.0 + min(f, 1.0)), dFdx(vFarUv), dFdy(vFarUv)).rgb, 1.0);
}`;
