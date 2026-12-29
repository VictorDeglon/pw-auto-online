// The outlines of the far plants' cards (assets/nature/strips.json, made by tools/world/strips.mjs). A plant far off is a square card with
// its picture on it (vegetation.js), and most of that square is air: a palm fills a fifth of it, and every empty pixel ran the leaf shader
// before it was thrown away. So the card is drawn in to the plant's outline as seen from where you stand: past uSplit to the box round it
// (still two triangles), nearer than that to ROWS stacked strips that follow it. The picture itself is the same.
//   outline: for each of the 7 x 7 squares between four of the 8 x 8 baked views, COLS byte pairs: how far left and right it reaches at each of
//   the ROWS + 1 heights the strips meet at, its lowest and highest, and how far it reaches in all
export const ROWS = 8, CELLS = 7, COLS = ROWS + 3, ACROSS = 8; // ACROSS: plants side by side in the texture
let tex = null, K = null; // K: species -> [{ c: its centre, R: its radius when it was baked, at: which place in the texture }]
export async function loadStrips(THREE, base = 'assets/nature/') {
  if (tex) return; const j = await (await fetch(base + 'strips.json')).json(); if (j.rows !== ROWS) return; let n = 0; const list = [], k = new Map();
  for (const [name, vs] of Object.entries(j.species)) k.set(name, vs.map(v => { list.push(v.d); return { c: v.c, R: v.R, at: n++ }; }));
  const W = COLS * ACROSS, H = CELLS * CELLS * Math.ceil(n / ACROSS), D = new Uint8Array(W * H * 2);
  list.forEach((d, i) => { const b = Uint8Array.from(atob(d), c => c.charCodeAt(0)), x = i % ACROSS * COLS, y = Math.floor(i / ACROSS) * CELLS * CELLS; for (let r = 0; r < CELLS * CELLS; r++) D.set(b.subarray(r * COLS * 2, (r + 1) * COLS * 2), ((y + r) * W + x) * 2); });
  tex = new THREE.DataTexture(D, W, H, THREE.RGFormat); tex.unpackAlignment = 1; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true; tex.name = 'plant-outlines'; K = k;
}
// per variant: where its outline is and how much room to leave round it (it may have grown a little otherwise than when it was baked: the
// month, the preset's detail); x -1: none, the whole card
export function outlineOf(THREE, sp) {
  const L = K && K.get(sp.name); if (!L) return null;
  return { tex, at: sp.variants.map((v, i) => { const o = L[i]; if (!o) return new THREE.Vector2(-1, 0); const off = Math.hypot(v.center[0] - o.c[0], v.center[1] - o.c[1], v.center[2] - o.c[2]) / v.radius + Math.abs(o.R / v.radius - 1); return new THREE.Vector2(off < 0.12 ? o.at : -1, off); }) };
}
export function cardGeometry(THREE, rows) { // rows 1: two triangles. x: -1 or 1, y: 0 to 1 up the plant
  const P = [], I = []; for (let k = 0; k <= rows; k++) { P.push(-1, k / rows, 0, 1, k / rows, 0); if (k) { const a = k * 2 - 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } } return { P: new THREE.BufferAttribute(new Float32Array(P), 3), I };
}
// p: this corner on the card, -1..1; g: where among the baked views it is seen from; px: a pixel's size there
export const STRIPS_GLSL = /* glsl */`
uniform sampler2D uStrips; uniform vec2 uStripAt[8]; uniform vec2 uPart; // uPart: the distances this mesh draws
vec2 hug(vec3 q, vec2 g, int vi, float px) {
  vec2 at = uStripAt[vi]; if (at.x < 0.0) return vec2(q.x, q.y * 2.0 - 1.0);
  int n = int(at.x + 0.5); ivec2 c = ivec2(min(floor(g), ${CELLS - 1}.0)), o = ivec2(n % ${ACROSS} * ${COLS}, n / ${ACROSS} * ${CELLS * CELLS} + c.y * ${CELLS} + c.x);
  vec2 y = texelFetch(uStrips, o + ivec2(${ROWS + 1}, 0), 0).rg * 2.0 - 1.0, x = texelFetch(uStrips, o + ivec2(uPart.x > 0.0 ? ${ROWS + 2} : int(q.y * ${ROWS}.0 + 0.5), 0), 0).rg * 2.0 - 1.0; float m = at.y + px;
  return clamp(vec2(q.x < 0.0 ? x.x - m : x.y + m, mix(y.x - m, y.y + m, q.y)), -1.0, 1.0);
}
`;
