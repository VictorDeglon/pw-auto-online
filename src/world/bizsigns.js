// Business signs: every business or institution the map names as one (src/world/bldgen.js plan.sign: its made-up name
// and trade) that isn't a storefront in a centre (src/world/shops.js has those) wears its name over its door, on its
// street front: channel letters, or a lit cabinet. STYLE.md, Buildings.
//
// Only the nearest SLOTS of them are drawn, in one mesh off one atlas texture: the set is refreshed as you move (a slot
// freed far away is drawn again for a sign coming near), so the cost stays one draw call and one texture whatever the
// town holds.
//   createBizSigns(THREE, scene, { spotOf }) -> { add(B), update(x, z, dt), drop(B) }
//   spotOf(B) -> { x, y, z, nx, nz, w, h } the sign's centre, its facing and size, or null (no wall for it)

const SLOTS = 32, SW = 512, SH = 128, COLS = 2, REACH = 240, CELL = 64;
const FACES = {
  food: ['400 {s}px "Lilita One"', '400 {s}px "Lobster"', '700 {s}px "Arvo"', '400 {s}px "Rye"', 'italic 800 {s}px "Kanit"'],
  bank: ['800 {s}px "Playfair Display"', '700 {s}px "Cormorant Garamond"', '800 {s}px "Montserrat"'],
  fuel: ['400 {s}px "Archivo Black"', '600 {s}px "Oswald"', 'italic 800 {s}px "Kanit"'],
  office: ['800 {s}px "Montserrat"', '700 {s}px "Josefin Sans"', '700 {s}px "Cormorant Garamond"', '700 {s}px "Poppins"'],
  clinic: ['700 {s}px "Poppins"', '900 {s}px "Nunito Sans"', '800 {s}px "Montserrat"'],
  church: ['700 {s}px "Cormorant Garamond"', 'italic 700 {s}px "Lora"', '800 {s}px "Playfair Display"'],
  school: ['700 {s}px "Poppins"', '900 {s}px "Nunito Sans"', '400 {s}px "Archivo Black"'],
  hotel: ['400 {s}px "Lobster"', '700 {s}px "Cormorant Garamond"', '400 {s}px "Yellowtail"', '800 {s}px "Playfair Display"'],
  civic: ['800 {s}px "Montserrat"', '700 {s}px "Josefin Sans"'], fire: ['600 {s}px "Oswald"', '700 {s}px "Barlow Condensed"'],
  works: ['600 {s}px "Oswald"', '700 {s}px "Barlow Condensed"', '400 {s}px "Archivo Black"'], gym: ['italic 800 {s}px "Kanit"', '400 {s}px "Anton"'],
  shop: ['400 {s}px "Archivo Black"', '600 {s}px "Oswald"', '800 {s}px "Montserrat"', '700 {s}px "Poppins"', '400 {s}px "Anton"'],
};
const PAL = {
  food: ['#8a2a22', '#1f4e3d', '#b5121b', '#c77d1e', '#3d2b1f'], bank: ['#0a3d62', '#1b4d3e', '#3a2f5b', '#5a1f24'], fuel: ['#0b5394', '#b5121b', '#2f6b2f', '#d9822b'],
  office: ['#2b3a4a', '#1b3a5b', '#4a2b2b', '#2f4f4f', '#3d3d3d'], clinic: ['#1b5e7a', '#2b3a4a', '#1f6b5a'], church: ['#4a3b2c', '#2b2b2b', '#5a4a3a'],
  school: ['#7a1f2b', '#1b3a6b', '#1f5a2f', '#5b2c83'], hotel: ['#2b3a4a', '#5a1f24', '#1f4e3d', '#6b4a2b'], civic: ['#2b3a4a', '#1b3a5b'], fire: ['#9e1b1b'],
  works: ['#2b2b2b', '#1b3a5b', '#7a4b1f', '#3d4a2b'], gym: ['#111111', '#b5121b', '#e35205'], shop: ['#b5121b', '#0b4f8a', '#1f6b3a', '#5b2c83', '#c45c12', '#00676b', '#2b2b2b'],
};
const SCRIPT = /Lobster|Yellowtail|italic.*Lora/;

export function createBizSigns(THREE, scene, { spotOf }) {
  const cv = document.createElement('canvas'); cv.width = SW * COLS; cv.height = SH * Math.ceil(SLOTS / COLS);
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15, roughness: 0.55, alphaTest: 0.5, side: THREE.FrontSide });
  const pos = new Float32Array(SLOTS * 4 * 3), nor = new Float32Array(SLOTS * 4 * 3), uv = new Float32Array(SLOTS * 4 * 2), idx = [];
  for (let k = 0; k < SLOTS; k++) { const b = k * 4; idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } // (wound to face out of the wall)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'bizsigns'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
  const grid = new Map(), slotOf = new Map(), free = Array.from({ length: SLOTS }, (_, k) => SLOTS - 1 - k); let t = 0;

  function draw(k, sg) { // the sign's face into slot k: a cabinet (white on its colour) or channel letters (its colour, a pale edge)
    const x0 = (k % COLS) * SW, y0 = Math.floor(k / COLS) * SH, r = sg.r || 0, trade = FACES[sg.trade] ? sg.trade : 'shop';
    const F = FACES[trade], P = PAL[trade] || PAL.shop, face = F[Math.floor(r * 997) % F.length], col = P[Math.floor(r * 7919) % P.length], cab = (Math.floor(r * 31) % 5) < 2 || trade === 'fuel' || trade === 'fire';
    const text = SCRIPT.test(face) ? sg.name : sg.name.toUpperCase();
    cx.clearRect(x0, y0, SW, SH);
    if (cab) { cx.fillStyle = col; cx.fillRect(x0 + 2, y0 + 6, SW - 4, SH - 12); cx.strokeStyle = 'rgba(255,255,255,0.7)'; cx.lineWidth = 3; cx.strokeRect(x0 + 9, y0 + 13, SW - 18, SH - 26); }
    let s = 74; cx.font = face.replace('{s}', s); while (cx.measureText(text).width > SW - 44 && s > 20) { s -= 3; cx.font = face.replace('{s}', s); }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (!cab) { cx.lineJoin = 'round'; cx.lineWidth = Math.max(4, s * 0.12); cx.strokeStyle = '#f2efe8'; cx.strokeText(text, x0 + SW / 2, y0 + SH / 2 + 2); }
    cx.fillStyle = cab ? '#ffffff' : col; cx.fillText(text, x0 + SW / 2, y0 + SH / 2 + 2);
  }
  function quad(k, sp) { // slot k's quad, facing out of its wall
    const tx = -sp.nz, tz = sp.nx, hw = sp.w / 2, hh = sp.h / 2, o = k * 12, cxp = sp.x + sp.nx * 0.14, czp = sp.z + sp.nz * 0.14;
    const v = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    for (let i = 0; i < 4; i++) { pos[o + i * 3] = cxp + tx * v[i][0]; pos[o + i * 3 + 1] = sp.y + v[i][1]; pos[o + i * 3 + 2] = czp + tz * v[i][0]; nor[o + i * 3] = sp.nx; nor[o + i * 3 + 1] = 0; nor[o + i * 3 + 2] = sp.nz; }
    const u0 = (k % COLS) / COLS, u1 = u0 + 1 / COLS, rows = Math.ceil(SLOTS / COLS), r0 = Math.floor(k / COLS), v1 = 1 - r0 / rows, v0 = 1 - (r0 + 1) / rows, q = k * 8;
    uv.set([u1, v0, u0, v0, u0, v1, u1, v1], q); // (seen from the front, its left is the slot's left)
  }
  function hide(k) { pos.fill(0, k * 12, k * 12 + 12); }

  return { mat,
    add(B) { const k = Math.floor(B.cx / CELL) * 65536 + Math.floor(B.cz / CELL); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(B); },
    drop(B) { const k = slotOf.get(B); if (k === undefined) return; slotOf.delete(B); free.push(k); hide(k); geo.attributes.position.needsUpdate = true; },
    update(x, z, dt) {
      t -= dt; if (t > 0) return; t = 0.8;
      const near = [], g0x = Math.floor((x - REACH) / CELL), g1x = Math.floor((x + REACH) / CELL), g0z = Math.floor((z - REACH) / CELL), g1z = Math.floor((z + REACH) / CELL);
      for (let gx = g0x; gx <= g1x; gx++) for (let gz = g0z; gz <= g1z; gz++) for (const B of grid.get(gx * 65536 + gz) || []) {
        if (B.dead || B.shopWalls || B.signs) continue; const d = Math.hypot(B.cx - x, B.cz - z); if (d < REACH) near.push([d, B]); }
      near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, SLOTS).map(v => v[1]));
      let drawn = false, moved = false;
      for (const [B, k] of slotOf) if (!want.has(B)) { slotOf.delete(B); free.push(k); hide(k); moved = true; }
      for (const B of want) { if (slotOf.has(B) || !free.length) continue;
        if (B.signSpot === undefined) B.signSpot = spotOf(B) || null; if (!B.signSpot) continue;
        const k = free.pop(); slotOf.set(B, k); draw(k, B.plan.sign); quad(k, B.signSpot); drawn = moved = true; }
      if (drawn) tex.needsUpdate = true;
      if (moved) { geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.uv.needsUpdate = true; geo.setDrawRange(0, SLOTS * 6); }
    },
    get count() { return slotOf.size; }, mesh,
  };
}
