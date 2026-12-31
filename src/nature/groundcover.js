// Grass and brush over the whole map, so the ground reads as covered rather than as a stretched aerial photo.
//
// Two pieces:
//  - A cover map (one texel per 4 m over the play area) built at load from the aerial photo: the same colour
//    classes the terrain shader uses (lawn, dry grass, chaparral/leaf litter, bare soil, paving), with roads,
//    buildings, houses, pools, water and parking lots masked out. R = short (lawn) grass, G = brush, B = dryness,
//    A = tall wild grass. A second map (landTex) holds the land use the ground shader also reads: R yards round
//    houses, G parks and fields, B urban density, A 1 where the yard is a lawn (else a dry garden).
//  - Instanced layers that follow the camera, drawn with one draw call each: lawn out to ~30 m, wild grass to ~90 m
//    and brush clumps to ~200 m, then coarser rings of wider grass clumps on past them (lawn to ~75 m, wild grass to
//    ~300 m on High), so the grass runs on to the hills instead of ending in a circle round you. Every instance is anchored to a world grid cell (position and size come from a
//    hash of the cell), so nothing swims as you move. The vertex shader reads the cover map for density and colour
//    and a small height texture (re-centred as the camera travels) for the ground height. Lambert material, so
//    grass picks up the scene's sun, sky, shadows and fog for free. Cars and the player push it aside.
//  - Shaded the way Unreal shades landscape grass: crossed cards textured with drawn blades / leaves (no assets),
//    normals that follow the ground so the grass lights like the ground it grows from, darker at the root, an
//    anti-aliased alpha cut that keeps thin blades from vanishing with distance, and a fade that shrinks the clumps
//    into the ground at the edge of the ring instead of dithering them away.
// Beyond the brush radius the wild shrubs are real plants (src/nature/wild.js, impostors far off: src/nature/vegetation.js).
import { pause } from '../pause.js';
import { HOLE_U, HOLE_GLSL, HOME_U, HOME_GLSL, TURF_GLSL, BLADES_ON } from './ground.js';
import { PAINT_U, PAINT_GLSL } from './paint.js';
import { keptAt, lawnYard } from './kept.js';
import { PRESS_U, PRESS_GLSL } from './press.js';
import { BG } from '../budget.js';
import { GUST_GLSL } from './vegetation.js';

// ---------------------------------------------------------------- the cover map
// opts: { bounds: [x0, z0, x1, z1], drawAerial(ctx), roads, buildings, houses, pools, areas, mpp }
// long jobs work in slices of a few milliseconds and yield to the game's frames between them (one big block froze the
// game for seconds right after it started)
const idle = pause;
function slicer(ms) { let t = performance.now(); return async () => { if (performance.now() - t > (ms ?? BG.slice)) { await idle(); t = performance.now(); } }; } // BG.slice: what the frames leave (src/budget.js)
const inPoly = (x, z, p) => { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if (zi > z !== zj > z && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) c = !c; } return c; };
export async function buildCoverMap(THREE, opts) {
  const slice = slicer();
  const pad = opts.pad ?? 300, x0 = opts.bounds[0] - pad, z0 = opts.bounds[1] - pad, x1 = opts.bounds[2] + pad, z1 = opts.bounds[3] + pad;
  let mpp = opts.mpp || 4; while ((x1 - x0) / mpp > 4096 || (z1 - z0) / mpp > 4096) mpp *= 1.25;
  const W = Math.ceil((x1 - x0) / mpp), H = Math.ceil((z1 - z0) / mpp);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1 / mpp, 0, 0, 1 / mpp, -x0 / mpp, -z0 / mpp); return g; };
  // photo (transparent where there is none)
  const ph = mk(); ph.imageSmoothingQuality = 'high'; opts.drawAerial(ph);
  // mask: white = plants allowed
  const mk2 = mk(); mk2.fillStyle = '#fff'; mk2.fillRect(x0, z0, x1 - x0, z1 - z0); mk2.fillStyle = '#000'; mk2.strokeStyle = '#000';
  mk2.lineCap = 'round'; mk2.lineJoin = 'round';
  for (const r of opts.roads) {
    const [, t, w, p] = r; mk2.lineWidth = w + (t >= 1 && t <= 5 ? 10 : 5); // the road, its sidewalk or shoulder, and a clear strip beside it
    mk2.beginPath(); mk2.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) mk2.lineTo(p[i], p[i + 1]); mk2.stroke();
  }
  const poly = p => { mk2.beginPath(); mk2.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) mk2.lineTo(p[i], p[i + 1]); mk2.closePath(); mk2.fill(); };
  for (const b of opts.buildings) poly(b[2]);
  for (const a of opts.areas) if (a[0] === 0 || a[0] === 2) { poly(a[1]); if (a[0] === 2) { mk2.lineWidth = 8; mk2.stroke(); } } // water; parking lots with the four metres paved round them (lotAsphalt in index.html)
  for (const p of opts.exclude || []) poly(p);              // places with their own ground (the Poway High campus: turf, track, courts)
  for (const L of opts.streams || []) { // the creeks (data/streams.json): no grass or brush in the water
    mk2.beginPath(); for (let i = 0; i < L.length; i += 4) { const x = L[i] / 10, z = L[i + 1] / 10; i ? mk2.lineTo(x, z) : mk2.moveTo(x, z); } mk2.lineWidth = L[3] / 10 * 1.6 + 5; mk2.stroke(); } // (the bed and its banks; wider than a texel of this map)              // places with their own ground (the Poway High campus: turf, track, courts)
  const rect = (x, z, w, d, ang, grow) => { mk2.save(); mk2.translate(x, z); mk2.rotate(ang); mk2.fillRect(-w / 2 - grow, -d / 2 - grow, w + grow * 2, d + grow * 2); mk2.restore(); };
  for (const h of opts.houses) rect(h[0], h[1], h[2], h[3], h[4], 1);
  for (const p of opts.pools) rect(p[0], p[1], p[2], p[3], p[4], 1.2);
  await slice(); const A = ph.getImageData(0, 0, W, H).data; await slice(); const M = mk2.getImageData(0, 0, W, H).data; await slice();
  // land use: the yard round every house (R: 255 a lawn, 110 a dry garden, each house its own pick), parks, fields and
  // golf (G); urban density (B) and the lawn flag (A) are filled in below. The ground shader reads it (setGroundLand).
  const hsh = v => { const t = Math.sin(v * 12.9898) * 43758.5453; return t - Math.floor(t); };
  const ly = mk(); ly.fillStyle = '#000'; ly.fillRect(x0, z0, x1 - x0, z1 - z0); ly.lineJoin = 'round'; ly.lineWidth = 22;
  for (const b of opts.buildings) if ((b[1] === 0 && b[0] < 8.5) || keptAt(b[2][0], b[2][1])) { // (where lawns are kept, everything stands in one: offices, flats and shops too)
    const p = b[2]; let cx = 0, cz = 0; for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; } cx /= p.length / 2; cz /= p.length / 2; if (opts.noYard && opts.noYard(cx, cz)) continue;
    ly.fillStyle = ly.strokeStyle = lawnYard(cx, cz) ? 'rgb(255,0,0)' : 'rgb(110,0,0)'; // ~6 in 10 yards are lawn
    ly.beginPath(); ly.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ly.lineTo(p[i], p[i + 1]); ly.closePath(); ly.stroke(); ly.fill();
  }
  ly.strokeStyle = 'rgb(255,0,0)'; ly.lineWidth = 32; for (const a of opts.areas) if (a[0] === 2 && keptAt(a[1][0], a[1][1])) { const p = a[1]; if (opts.noYard && opts.noYard(p[0], p[1])) continue; // and round their parking lots, where no building is near: tall straw stood along the curbs
    ly.beginPath(); ly.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ly.lineTo(p[i], p[i + 1]); ly.closePath(); ly.stroke(); }
  ly.globalCompositeOperation = 'lighter'; ly.fillStyle = 'rgb(0,255,0)';
  for (const a of opts.areas) if (a[0] === 1 || a[0] === 3) { const p = a[1]; ly.beginPath(); ly.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ly.lineTo(p[i], p[i + 1]); ly.closePath(); ly.fill(); }
  await slice(); const Y = ly.getImageData(0, 0, W, H).data; await slice();
  const BG = 50, bgrid = new Map();
  for (const b of opts.buildings) { const p = b[2], n = p.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += p[i * 2]; z += p[i * 2 + 1]; } const k = Math.floor(x / n / BG) * 100000 + Math.floor(z / n / BG); bgrid.set(k, (bgrid.get(k) || 0) + 1); }
  const builtAt = (x, z) => { const gx = Math.floor(x / BG), gz = Math.floor(z / BG); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += bgrid.get((gx + a) * 100000 + gz + b) || 0; return s; };
  const land = new Uint8Array(W * H * 4);
  const out = new Uint8Array(W * H * 4);
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hash = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0, n = W * H; i < n; i++) {
    if ((i & 8191) === 0) await slice();
    const k = i * 4; let grass, brush, dry, tall;
    const px = x0 + (i % W + 0.5) * mpp, pz = z0 + (Math.floor(i / W) + 0.5) * mpp;
    const steep = Y[k] || Y[k + 1] ? opts.slopeAt ? opts.slopeAt(px, pz) : 0 : 0; // (rise over run)
    const urban = ss(2, 9, builtAt(px, pz)), kept = keptAt(px, pz), more = kept && !Y[k] && urban > 0.3 && !(opts.noYard && opts.noYard(px, pz)) && (opts.slopeAt ? opts.slopeAt(px, pz) : 0) < 0.3, yard = more ? 1 : Math.min(1, Y[k] / 110) * (1 - ss(0.45, 0.65, steep)), lawnLot = more || Y[k] > 180 ? 1 : 0; /* (more: the ground between them, wherever it's flat enough to mow) */
    let park = Y[k + 1] / 255 * (1 - ss(0.24, 0.36, steep)); // a park or field is watered turf only where the photo shows it green: its dry hillsides stay wild, and so does anything too steep to mow
    if (A[k + 3] < 128) { // no photo: the outer hills are dry grass with chaparral patches
      const v = hash(i); grass = 0; brush = 0.45 + 0.35 * v; dry = 0.8; tall = 0.9; park = 0;
    } else {
      // same thresholds as the terrain shader (src/nature/ground.js), on linear colour
      const r = lin[A[k]], g = lin[A[k + 1]], b = lin[A[k + 2]];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const green = (g - Math.max(r, b)) / (lum + 0.02), yellow = ((r + g) * 0.5 - b) / (lum + 0.02);
      const wLawn = ss(0.10, 0.20, green) * ss(0.065, 0.095, lum);
      const wLit = Math.max(1 - ss(0.03, 0.055, lum), ss(0.03, 0.12, green) * (1 - ss(0.06, 0.085, lum))) * (1 - wLawn);
      const wDry = ss(0.14, 0.24, yellow) * ss(0.05, 0.075, lum) * (1 - ss(0.14, 0.19, lum)) * (1 - ss(0.04, 0.1, green)) * (1 - wLawn) * (1 - wLit);
      const wSoil = Math.max(0, 1 - wLawn - wLit - wDry);
      const mx = Math.max(r, g, b), chroma = (mx - Math.min(r, g, b)) / (mx + 0.01);
      const paved = Math.max(ss(0.17, 0.26, lum) * (1 - ss(0.06, 0.14, yellow)), // concrete, driveways
        (1 - ss(0.10, 0.20, chroma)) * ss(0.02, 0.04, lum) * (1 - ss(0.05, 0.10, green))); // asphalt lots: grey, neither green nor gold
      if (!kept) park *= ss(0.05, 0.14, green) * ss(0.05, 0.08, lum); // green and bright: turf, not the dark olive of the scrub
      grass = wLawn * (1 - paved);                                               // the photo's own green lawns
      brush = (wLit * 0.95 + wDry * 0.3 + wSoil * 0.1) * (1 - paved);
      dry = Math.min(1, wDry + wSoil * 0.85 + wLit * 0.35);
      tall = (wDry * 0.95 + wSoil * 0.4 + wLit * 0.35) * (1 - paved);
    }
    land[k] = Math.round(yard * 255); land[k + 1] = Math.round(park * 255); land[k + 2] = Math.round(urban * 255); land[k + 3] = lawnLot * 255;
    // town: yards are lawns or dry gardens, parks and fields are mown turf; wild brush and tall grass only out of town
    const tended = Math.min(1, yard + park), wild = (1 - tended) * (1 - urban * 0.85);
    const astray = grass * (1 - Math.min(1, yard + park + ss(0.05, 0.25, urban))); grass -= astray; brush = Math.min(1, brush + astray * 0.6); // bright green away from any yard or park is a treetop in the sun, not a lawn (ground.js does the same)
    grass = Math.max(grass * (1 - yard * (1 - lawnLot)), park, yard * lawnLot);
    brush = brush * wild + yard * (1 - lawnLot) * 0.1;
    tall = tall * (1 - tended) * (1 - urban * 0.6);
    if (dry > 0.04) dry = Math.max(0.06, dry * (1 - Math.max(tended, urban * 0.85))); // tended ground says so: 0.06 is dry enough for gravel and twigs, too little for wild grass (oats stood waist high in every gravel front yard)
    const m = M[k] / 255;
    out[k] = Math.round(Math.min(1, grass) * m * 255); out[k + 1] = Math.round(Math.min(1, brush) * m * 255);
    out[k + 2] = Math.round(dry * m * 255); out[k + 3] = Math.round(Math.min(1, tall) * m * 255); // (dry masked too: none on roads, roofs or lots)
  }
  // an orchard's floor: leaf litter and raked soil, no wild growth (land's alpha 64 marks it for the ground shader; a lawn is 255)
  for (const p of opts.groves || []) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
    for (let j = Math.max(0, Math.floor((b - z0) / mpp)); j < H && z0 + j * mpp < d; j++) for (let i = Math.max(0, Math.floor((a - x0) / mpp)); i < W && x0 + i * mpp < c; i++) {
      if (!inPoly(x0 + (i + 0.5) * mpp, z0 + (j + 0.5) * mpp, p)) continue; const k = (j * W + i) * 4;
      land[k] = land[k + 1] = 0; land[k + 3] = 64; out[k] = out[k + 1] = out[k + 3] = 0; out[k + 2] = Math.min(out[k + 2], 15);
    }
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.flipY = false; tex.needsUpdate = true;
  const landTex = new THREE.DataTexture(land, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  landTex.magFilter = THREE.LinearFilter; landTex.minFilter = THREE.LinearFilter; landTex.flipY = false; landTex.needsUpdate = true; // (its pixels stay: src/nature/landcover.js copies them into its window at the edge of town)
  const at = (x, z) => { const i = Math.floor((x - x0) / mpp), j = Math.floor((z - z0) / mpp); if (i < 0 || j < 0 || i >= W || j >= H) return null; return out.subarray((j * W + i) * 4, (j * W + i) * 4 + 4); };
  return { tex, landTex, x0, z0, sx: W * mpp, sz: H * mpp, mpp, at, data: out, land, W, H };
}

// ---------------------------------------------------------------- geometry: one grass tuft, one brush clump
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function grassTuft(THREE, cards = 3) { // three crossed cards (two in a far ring); the texture holds the blades
  const P = [], N = [], U = [], I = [];
  for (let k = 0; k < cards; k++) {
    const ang = k * Math.PI / cards + 0.2, c = Math.cos(ang), sn = Math.sin(ang), b = P.length / 3, w = 0.62;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const x = (u - 0.5) * w; P.push(c * x, v, sn * x); N.push(-sn, 0, c); U.push(u, v); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
// a tuft of real blades, for the grass at your feet: each a strip of `seg` pieces to a point. The vertex shader (VS_BLADE) bends and
// places them: position is which side of the blade (-1, 0 at its tip, 1), how far up it (0..1), and the blade's number; aHead marks the
// first `stalks` of them, which stand over the rest with oat spikelets hanging from their tops (x: 1 on a stalk, 2 on a spikelet; y, z:
// the spikelet's corner)
function bladeTuft(THREE, blades, seg, stalks = 0) {
  const P = [], H = [], U = [], I = [];
  const v = (x, y, b, h = 0, a = 0, c = 0) => { P.push(x, y, b); H.push(h, a, c); U.push(x * 0.5 + 0.5, y); return P.length / 3 - 1; };
  for (let b = 0; b < blades; b++) { const st = b < stalks ? 1 : 0; let l = v(-1, 0, b, st), r = v(1, 0, b, st);
    for (let i = 1; i < seg; i++) { const l2 = v(-1, i / seg, b, st), r2 = v(1, i / seg, b, st); I.push(l, r, r2, l, r2, l2); l = l2; r = r2; } I.push(l, r, v(0, 1, b, st)); }
  for (let b = 0; b < stalks; b++) for (let k = 0; k < 7; k++) { const y = 0.66 + k * 0.057, o = v(0, y, b, 2, 0, k); v(-1, y, b, 2, 0.45, k); v(1, y, b, 2, 0.45, k); v(0, y, b, 2, 1, k); I.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('aHead', new THREE.Float32BufferAttribute(H, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
function flatCard(THREE) { // one card lying on the ground (the vertex shader drapes its corners on the terrain)
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 2, 1, 0, 3, 2]); return g;
}
function brushClump(THREE) { // three crossed cards and a cap; the fragment shader cuts leafy clusters out of them
  const P = [], N = [], U = [], I = [];
  const card = (ang, y0, y1, w, tilt) => {
    const c = Math.cos(ang), s = Math.sin(ang), b = P.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = (u - 0.5) * w, y = y0 + (y1 - y0) * v, k = tilt * (v - 0.5);
      P.push(c * x - s * k, y, s * x + c * k); N.push(-s, 0.5, c); U.push(u, v);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // four vertical cards, no flat cap (a cap reads as a paper cut-out from the chase camera)
  card(0, -0.05, 1, 1.5, 0.25); card(Math.PI / 4, -0.05, 0.9, 1.35, -0.25); card(Math.PI / 2, -0.05, 1, 1.5, 0.25); card(3 * Math.PI / 4, -0.05, 0.9, 1.35, -0.25);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

// ---------------------------------------------------------------- scanned cards (assets/pbr/atlas, ambientCG CC0)
// colour + opacity pairs merged into one RGBA canvas; crop: [x, y, w, h] in the atlas
// (an ImageData kept apart from any canvas: a canvas premultiplies, which blackens the colour under transparent
// pixels, and then the mipmaps of thin blades average to black)
async function atlasImage(base, name, crop) {
  const load = async n => createImageBitmap(await (await fetch(base + n)).blob());
  const [c, a] = await Promise.all([load(name + '_c.png'), load(name + '_a.png')]);
  const [cx, cy, W, H] = crop || [0, 0, c.width, c.height];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, -cx, -cy); const cd = g.getImageData(0, 0, W, H); g.clearRect(0, 0, W, H); g.drawImage(a, -cx, -cy); const ad = g.getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) cd.data[i * 4 + 3] = ad[i * 4];
  return cd;
}
function imageCanvas(im) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; }
// RGBA texture, rows flipped so v runs up the card; transparent texels take the mean opaque colour so the mips stay true
function cardTex(THREE, im) {
  const W = im.width, H = im.height, d = im.data, out = new Uint8Array(W * H * 4); let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 128) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; }
  if (n) { r /= n; g /= n; b /= n; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, a = d[s + 3];
    if (a < 24) { out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a; } else { out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = a; }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// the leaves on a leaf sheet: bounding boxes of the opaque blobs
function blobs(cv) {
  const N = 96, t = document.createElement('canvas'); t.width = t.height = N; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N), out = [];
  for (let s = 0; s < N * N; s++) {
    if (seen[s] || d[s * 4 + 3] < 128) continue;
    let x0 = N, y0 = N, x1 = 0, y1 = 0, cnt = 0; const st = [s]; seen[s] = 1;
    while (st.length) { const q = st.pop(), x = q % N, y = (q / N) | 0; cnt++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const k = ny * N + nx; if (!seen[k] && d[k * 4 + 3] >= 128) { seen[k] = 1; st.push(k); } } }
    if (cnt > 6) out.push([x0 / N * cv.width, y0 / N * cv.height, (x1 - x0 + 1) / N * cv.width, (y1 - y0 + 1) / N * cv.height]);
  }
  return out;
}
// a shrub card: scanned leaves stamped round a crown, darker inside, with a few twigs
function leafCard(sheet, r) {
  const L = blobs(sheet), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true });
  g.strokeStyle = 'rgba(70,55,40,1)'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = 100 + r() * 56; g.beginPath(); g.moveTo(128 + (x - 128) * 0.25, 256); g.quadraticCurveTo(x, 200, 64 + r() * 128, 60 + r() * 120); g.stroke(); }
  // the sheet at eight brightnesses, each filtered once (a filter per leaf took seconds and froze the game)
  const B0 = 0.47, B1 = 1.27, tones = Array.from({ length: 8 }, (_, k) => { const c2 = document.createElement('canvas'); c2.width = Math.ceil(sheet.width / 2); c2.height = Math.ceil(sheet.height / 2);
    const g2 = c2.getContext('2d'); g2.filter = `brightness(${B0 + (B1 - B0) * k / 7})`; g2.drawImage(sheet, 0, 0, c2.width, c2.height); return c2; });
  for (let i = 0; i < 420 && L.length; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 108, y = 128 + Math.sin(a) * d * 100 - (1 - d) * 12; if (y > 236) continue;
    const b = L[Math.floor(r() * L.length)], s = (26 + r() * 22) / Math.max(b[2], b[3]);
    const br = (0.55 + 0.5 * d) * (0.85 + r() * 0.3), tk = tones[Math.max(0, Math.min(7, Math.round((br - B0) / (B1 - B0) * 7)))];
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2); g.globalAlpha = 1;
    g.drawImage(tk, b[0] / 2, b[1] / 2, b[2] / 2, b[3] / 2, -b[2] * s / 2, -b[3] * s / 2, b[2] * s, b[3] * s); g.restore();
  }
  return g.getImageData(0, 0, 256, 256);
}
export async function loadCards(THREE, base = 'assets/pbr/atlas/', scanned = {}) { // scanned.tall: a scanned grass clump card (src/nature/phplants.js grassCard)
  const lum = im => { const d = im.data; let s = 0, n = 0; const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; for (let i = 0; i < d.length; i += 4 * 7) if (d[i + 3] > 128) { s += 0.299 * lin(d[i]) + 0.587 * lin(d[i + 1]) + 0.114 * lin(d[i + 2]); n++; } return n ? s / n : 0.2; };
  const [lawn, oats, sheet, dry, brome] = await Promise.all([atlasImage(base, 'foliage001'), atlasImage(base, 'foliage004'), atlasImage(base, 'leafset013'),
    atlasImage(base, 'foliage002').catch(() => null), atlasImage(base, 'foliage003').catch(() => null)]); // dry stalks with seed panicles, and brome (ambientCG, CC0)
  const oatsTop = new ImageData(new Uint8ClampedArray(oats.data.buffer.slice(0, oats.width * (oats.height >> 1) * 4)), oats.width, oats.height >> 1); // the top row of seed heads
  // wild grass: a clump of blades with oat heads standing out of it (the oats alone read as bare sticks)
  const tall = (() => { const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    const bl = imageCanvas(lawn), oc = imageCanvas(oatsTop); g.filter = 'saturate(0.55) sepia(0.35) brightness(0.95)'; g.drawImage(bl, 0, H * 0.18, W, H * 0.82); g.drawImage(bl, W * 0.12, H * 0.3, W * 0.8, H * 0.7); g.filter = 'none'; g.drawImage(oc, 0, 0, W, H);
    return g.getImageData(0, 0, W, H); })();
  const withOats = im => { const c = imageCanvas(im), g = c.getContext('2d', { willReadFrequently: true }); g.globalAlpha = 0.85; g.drawImage(imageCanvas(oatsTop), 0, 0, c.width, c.height * 0.62); return g.getImageData(0, 0, c.width, c.height); }; // the scanned tuft with oat heads standing out of it
  // or, with the scanned stalks in: golden panicles and brome rising out of the tuft (each sheet is four plants side by
  // side; brome's roots are cut off), behind and in front of it
  const withStalks = im => {
    const c = imageCanvas(im), g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, r = rng(57), dc = imageCanvas(dry), bc = brome ? imageCanvas(brome) : null;
    const stalk = (front) => { const useB = bc && r() < 0.35, src = useB ? bc : dc, k = Math.floor(r() * 4), sw = src.width / 4, sh = src.height * (useB ? 0.8 : 1), h = H * (0.72 + r() * 0.3), w = h * sw / sh;
      g.globalAlpha = front ? 1 : 0.9; g.drawImage(src, k * sw, 0, sw, sh, (0.04 + r() * 0.92) * W - w / 2, H - h, w, h); };
    g.clearRect(0, 0, W, H); for (let i = 0; i < 6; i++) stalk(false); // behind the tuft
    g.globalAlpha = 1; g.drawImage(imageCanvas(im), 0, 0);
    for (let i = 0; i < 5; i++) stalk(true); // and some in front
    return g.getImageData(0, 0, W, H);
  };
  const brush = leafCard(imageCanvas(sheet), rng(23)), tall2 = scanned.tall ? (dry ? withStalks(scanned.tall) : withOats(scanned.tall)) : tall, lawn2 = scanned.lawn || lawn; // scanned.lawn: Bermuda grass tufts
  return { lawn: cardTex(THREE, lawn2), oats: cardTex(THREE, tall2), brush: cardTex(THREE, brush), gravel: scanned.gravel ? cardTex(THREE, scanned.gravel) : null, lum: [lum(lawn2), lum(brush), lum(tall2), 0] };
}

// ---------------------------------------------------------------- card textures, drawn once (no downloads)
// RGB is a grey around 1 the shader tints (per-blade variation, warmer tips); A is the cut-out
function cardTexture(THREE, draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); draw(g, rng(11));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false; return t;
}
function grassBlades(g, r) {
  for (let i = 0; i < 46; i++) { // tapered, curved blades, longest in the middle of the clump
    const x0 = 128 + (r() - 0.5) * 190, len = (0.45 + 0.55 * r()) * 250 * (1 - Math.abs(x0 - 128) / 260), lean = (r() - 0.5) * 70 + (x0 - 128) * 0.35, w = 3 + r() * 4;
    const tone = 0.78 + r() * 0.35, warm = r() * 0.12;
    const grd = g.createLinearGradient(0, 256, 0, 256 - len);
    grd.addColorStop(0, `rgba(${Math.round(150 * tone)},${Math.round(165 * tone)},${Math.round(140 * tone)},1)`);
    grd.addColorStop(1, `rgba(${Math.round((215 + warm * 300) * tone)},${Math.round(225 * tone)},${Math.round((170 - warm * 200) * tone)},1)`);
    g.fillStyle = grd; g.beginPath(); g.moveTo(x0 - w, 256); g.quadraticCurveTo(x0 + lean * 0.3 - w * 0.6, 256 - len * 0.55, x0 + lean, 256 - len);
    g.quadraticCurveTo(x0 + lean * 0.3 + w * 0.6, 256 - len * 0.55, x0 + w, 256); g.closePath(); g.fill();
  }
}
function brushLeaves(g, r) {
  for (let i = 0; i < 520; i++) { // small leaves in a rounded crown, denser and darker inside, lighter at the rim
    const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 112, y = 132 + Math.sin(a) * d * 104 - (1 - d) * 10;
    if (y > 250) continue;
    const tone = (0.62 + 0.45 * d) * (0.8 + r() * 0.4), s = 5 + r() * 7;
    g.fillStyle = `rgba(${Math.round(185 * tone)},${Math.round(200 * tone)},${Math.round(165 * tone)},1)`;
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI); g.beginPath(); g.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.strokeStyle = 'rgba(95,80,60,1)'; g.lineWidth = 3; // a few stems showing at the bottom
  for (let i = 0; i < 7; i++) { const x = 100 + r() * 56; g.beginPath(); g.moveTo(128 + (x - 128) * 0.3, 256); g.lineTo(x, 200 - r() * 30); g.stroke(); }
}

// ---------------------------------------------------------------- shader patch
const VS_HEAD = /* glsl */`
uniform highp sampler2D uCells; uniform ivec4 uRun; // the ring's cells in the order they're drawn; uRun: how many of the first are always drawn, where this frame's run of the rest starts, how many the rest are, the table's width
uniform vec2 uBase; uniform float uS, uR, uR0, uIn, uBig, uKind, uTime, uWind, uGust; uniform vec4 uTrunk[12]; uniform float uPad; uniform vec3 uSunDir; // the nearest trunks: x, z, how thick, how wide a well of bare soil or litter it stands in
${GUST_GLSL}
uniform vec2 uSeed; uniform float uFill; // an infill layer: its own cells (uSeed), the share of them grown so far (uFill)
uniform float uGreen; // the winter's new grass coming up under last year's straw: 0 in the dry months, 1 in March
uniform sampler2D uCover, uLand; uniform vec4 uCov;
uniform highp sampler2D uHgt; uniform vec4 uHg; // x0, z0, metres per texel, texels
uniform vec4 uPush[6];
CEN varying vec3 vGC; varying float vFade; CEN varying vec2 vLeaf; varying float vSeed;
// whole-number hash: fract(sin(...)) runs out of a float's digits a few kilometres from the map's middle, and the tufts stood in rows
float gh(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 64.0 + 0.5))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) * (1.0 / 16777216.0); }
float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); // value noise over the world: drifts, gaps and patches that don't follow the cells
  return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
float hgtAt(vec2 xz) {
  vec2 t = (xz - uHg.xy) / uHg.z; vec2 i = floor(t), f = t - i; int n = int(uHg.w) - 1;
  ivec2 a = clamp(ivec2(i), ivec2(0), ivec2(n)), b = clamp(ivec2(i) + 1, ivec2(0), ivec2(n));
  float h00 = texelFetch(uHgt, ivec2(a.x, a.y), 0).r, h10 = texelFetch(uHgt, ivec2(b.x, a.y), 0).r;
  float h01 = texelFetch(uHgt, ivec2(a.x, b.y), 0).r, h11 = texelFetch(uHgt, ivec2(b.x, b.y), 0).r;
  return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}
float mowAt(vec2 xz) { // how tall what grows here may stand: 1 out in the open, stubble round the houses, below 0 on paving
  vec2 t = (xz - uHg.xy) / uHg.z, i = floor(t), f = t - i; int n = int(uHg.w) - 1; ivec2 a = clamp(ivec2(i), ivec2(0), ivec2(n)), b = clamp(ivec2(i) + 1, ivec2(0), ivec2(n));
  return mix(mix(texelFetch(uHgt, a, 0).g, texelFetch(uHgt, ivec2(b.x, a.y), 0).g, f.x), mix(texelFetch(uHgt, ivec2(a.x, b.y), 0).g, texelFetch(uHgt, b, 0).g, f.x), f.y);
}
`;
const VS_BODY = /* glsl */`
  int ci = gl_InstanceID < uRun.x ? gl_InstanceID : uRun.x + (gl_InstanceID - uRun.x + uRun.y) % uRun.z;
  vec2 cell = uBase + texelFetch(uCells, ivec2(ci % uRun.w, ci / uRun.w), 0).rg, hc = cell + uSeed;
  float grow = 1.0;
  if (uSeed.x != 0.0) { // infill: each cell has its turn (h5), and grows up out of the ground as uFill passes it
    grow = 1.0 - smoothstep(uFill - 0.12, uFill, gh(hc + 97.71));
    if (grow <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  }
  float h1 = gh(hc), h2 = gh(hc + 17.31), h3 = gh(hc + 41.77), h4 = gh(hc + 73.13);
  vec2 wp = (cell + vec2(h1, h2)) * uS;
  // wild grass stands in clumps: each tuft belongs to the nearest of a scatter of centres and is drawn in toward it, and shares its height,
  // its lean, its tone and its luck (Voronoi clumps, as in the grass of Ghost of Tsushima, GDC 2021)
  float ck = 0.5, ck2 = 0.5, ckA = 0.0;
  if (uKind > 1.5 && uKind < 2.5) { float cs2 = 0.85 * mix(1.0, uBig, 0.8); vec2 q = wp / cs2, i0 = floor(q - 0.5), bc = i0, bp = wp; float bd = 1e9;
    for (int k = 0; k < 4; k++) { vec2 c = i0 + vec2(k & 1, k >> 1), o = (c + 0.5 + (vec2(gh(c + 5.13), gh(c + 31.7)) - 0.5) * 0.8) * cs2; float d = dot(wp - o, wp - o); if (d < bd) { bd = d; bc = c; bp = o; } }
    ck = gh(bc + 77.3); ck2 = gh(bc + 12.9); ckA = gh(bc + 51.1) * 6.2831853; wp += (bp - wp) * (0.22 + 0.2 * ck2); }
  float dist = distance(wp, cameraPosition.xz);
  vFade = (1.0 - smoothstep(uR * 0.6, uR, dist)) * (uR0 > 0.0 ? smoothstep(uR0, uR0 + uIn, dist) : 1.0); // a far ring grows up out of the ground where the near one sinks into it
  // a tuft that isn't there stops here, before the reads the ones that are need (every vertex of a tuft does this work)
  if (vFade < 0.001) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  { vec2 f2 = -vec2(viewMatrix[0].z, viewMatrix[2].z); float fl = length(f2); // behind the camera (half of every ring round you) stops here too, unless you look nearly straight down
    if (fl > 0.5 && dot(wp - cameraPosition.xz, f2 / fl) < -6.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } }
  vec2 cuv = (wp - uCov.xy) / uCov.zw, cm = uPad / uCov.zw; // the cover map's margin: no data out there
  vec4 cv = texture2D(uCover, cuv);
  float dens = uKind < 0.5 ? min(1.0, cv.r * 1.8) : uKind < 1.5 ? min(1.0, cv.g * 1.3) : uKind < 2.5 ? min(1.0, max(cv.a * 1.7 + cv.b * 0.55 * (1.0 - cv.r) * (1.0 - cv.g * 0.85) * step(0.02, cv.a), smoothstep(0.065, 0.14, cv.b) * (1.0 - cv.r) * (0.6 - cv.g * 0.35)))
    : step(0.04, cv.b) * (1.0 - cv.r) * min(1.0, 0.2 + 1.1 * (1.0 - cv.g * 0.6) * (1.0 - cv.a * 0.7)); // 0 lawn, 1 brush, 2 wild grass (sparser dry grass on the dry ground too, little under thick brush), 3 gravel and twigs: on natural ground (B > 0: it's masked off roads, roofs and lots), most where it's bare
  float kept = uKind < 0.5 ? keptAt(wp) : 0.0, edge = 1.0; if (kept > 0.5) dens = keptLawn(texture2D(uLand, cuv)); // a kept lawn (kept.js) runs right up to the walks: what keeps it off them is the painted distance to the edge
  dens *= step(cm.x, cuv.x) * step(cuv.x, 1.0 - cm.x) * step(cm.y, cuv.y) * step(cuv.y, 1.0 - cm.y);
  // wild ground isn't an even lawn: the grass lies in drifts with bare decomposed granite between them, the brush in
  // stands and clearings, the stones and twigs thickest in the gaps (noise over the world, the same at every distance)
  float drift = uKind > 0.5 ? vn(wp * 0.045) * 0.62 + vn(wp * 0.14 + 7.3) * 0.38 : 0.5;
  if (uKind > 1.5 && uKind < 2.5) { dens = min(1.0, dens * mix(0.62, 1.6, smoothstep(0.24, 0.56, drift)) * (1.0 - smoothstep(0.3, 0.6, cv.r))); dens = clamp((dens * 1.18 - ck * 0.76) * 3.0 + 0.36, 0.0, 1.0) * step(0.02, dens); } // (none on a watered lawn) thick or not at all, a clump at a time: thin ground has fewer clumps, never lone hairs
  else if (uKind > 0.5 && uKind < 1.5) dens = min(1.0, dens * mix(0.2, 0.9, smoothstep(0.35, 0.65, drift)));
  else if (uKind > 2.5) dens = min(1.0, dens * mix(1.35, 0.65, smoothstep(0.3, 0.72, drift)));
  vec4 pt = uKind < 2.5 && dens > 0.0 ? paintAt(wp) : vec4(0.0); // painted here (src/nature/paint.js): how much, how long, how well, and bare earth
  if (kept > 0.5) { edge = pt.z; dens *= step(0.5, pt.y) * step(-0.1, edge); pt = vec4(0.0); } else dens *= clamp(1.0 + pt.x, 0.0, 1.5) * (1.0 - smoothstep(0.3, 0.75, pt.w));
  // thin out with distance so the far ring is cheaper to look at, then fade out at the edge
#ifdef BLADES
  float thin = uKind < 0.5 ? mix(1.0, 0.8, smoothstep(uR * 0.5, uR, dist)) : mix(1.0, 0.55, smoothstep(uR * 0.4, uR, dist));
#else
  float thin = uKind > 2.5 ? 1.0 - smoothstep(uR * 0.5, uR, dist) * 0.5 : uKind < 0.5 || uKind > 1.5 ? mix(1.0, uBig > 1.5 ? 0.6 : 0.35, smoothstep(uBig > 1.5 ? uR0 : uR * 0.3, uR, dist)) : 1.0;
#endif
  float keep = dens * thin - h3;
  if (keep <= 0.0 || poolHole(wp, 1.6) > 0.5 || homeHole(wp, 0.08) > 0.5) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } // nothing grows in a pool or on its deck, nor on the floor of a house that's open to walk into (the cover map isn't fine enough for its walls)
  float mow = kept > 0.5 ? 1.0 : mowAt(wp); if (mow <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } // a drive, a walk, a porch's steps
  float unmown = 0.0; if (dist < 34.0) for (int k = 0; k < 12; k++) { vec4 t = uTrunk[k]; if (t.z <= 0.0) break; float d = distance(wp, t.xy) + (h4 - 0.5) * 0.25; // round a trunk: bare or littered, and a rim the mower can't reach
    keep -= (1.0 - smoothstep(t.z * 1.05, max(t.w, t.z * 1.05 + 0.1), d)) * (t.w > t.z * 1.3 ? 1.0 : 0.35); unmown = max(unmown, (1.0 - kept) * (1.0 - smoothstep(0.12, 0.45, abs(d - max(t.w, t.z + 0.1))))); }
  if (keep <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  // a tuft near its turn to go is small: as the grass thins (with distance, toward a drift's edge) tufts shrink into the
  // ground one by one instead of blinking out, so nothing pops as you move
  float kg = smoothstep(0.0, max(0.03, 0.25 * dens * thin), keep);
  float ang = h1 * 6.2831853, cs = cos(ang), sn = sin(ang), clv = 0.0, stand = 0.5;
#ifdef BLADES
  // this blade: where it stands in the tuft, how tall, which way it leans and how far it droops; its width is added at the end, in metres
  float b1 = gh(hc + position.z * 1.37 + 3.1), b2 = gh(hc + position.z * 2.11 + 9.7), b3 = gh(hc + position.z * 3.07 + 21.3), b4 = gh(hc + position.z * 1.73 + 33.9);
  // a lawn's tufts differ: clover in patches (leaves on thin stems), and over it a thin layer of flowers: white clover heads, yellow daisies and dandelions, most of them in yards
  float lawn = 1.0 - step(0.5, uKind), flw = 0.0; if (lawn > 0.5) { float fl = smoothstep(0.3, 0.6, texture2D(uLand, cuv).g); clv = step(0.5, tfClover(wp, fl)) * step(0.12, h4) * (1.0 - kept); stand = kept > 0.5 ? mix(tfStand(wp, dist), 0.62, 0.65) : clamp(tfStand(wp, dist) + pt.y * 0.28, 0.0, 1.0);
  #ifdef FLOWERS
    flw = 1.0; if (h2 < (clv > 0.5 ? 0.25 : 0.97 - 0.3 * smoothstep(0.58, 0.8, tfN(tfT(wp, 0.33, 71.0)))) || fl * h1 > 0.45 || kept > 0.5) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  #endif
  }
  float bv = position.y, stalk = min(aHead.x, 1.0) * max(flw, 1.0 - lawn), ba = b1 * 6.2831853, wildB = step(1.5, uKind), br = sqrt(b2) * 0.31, bl = mix(ba + (b4 - 0.5) * 2.4, ckA - ang + (b4 - 0.5) * 2.0, wildB * 0.45), tight = lawn * (1.0 - clv) * step(0.52, h1), bend = (uKind < 0.5 ? mix(mix(0.22 + 0.62 * b2 * b3, br * 1.5 + 0.08 * b3, tight), 0.75, clv * (1.0 - stalk)) : 0.1 + 0.42 * b3 * b3) * mix(1.0, 0.55, stalk) * (1.0 + wildB * 0.35 * ck2);
  if (kept > 0.5) { bend = 0.06 + 0.24 * b2 * b3; tight = 0.0; } // (thick grass holds itself up)
  bl += tight * 3.14159; // (a hair system's clump: some tufts draw their tips together, the others fall open, with a gap of shade between)
  float bh = mix(mix(uKind < 0.5 ? 0.62 : 0.42, 1.0, b3), 1.12 + 0.3 * b2, stalk) * (1.0 + lawn * (1.0 - stalk) * 0.55 * step(0.955 + 0.04 * kept, b4)); if (kept > 0.5) bh = mix(bh, 1.0, 0.78); vec2 bd = vec2(cos(bl), sin(bl)); // one in twenty the mower laid over and missed
  vec3 p = vec3(vec2(cos(ba), sin(ba)) * br + bd * bend * bv * bv * bh, 0.0).xzy; p.y = bh * (bv - bend * 0.55 * bv * bv);
#else
  if (uKind < 0.5) { stand = kept > 0.5 ? mix(tfStand(wp, dist), 0.62, 0.65) : clamp(tfStand(wp, dist) + pt.y * 0.28, 0.0, 1.0); if (kept > 0.5 && edge < 0.09) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } }
  vec3 p = position;
#endif
  float sc;
  // the edge of the ring: clumps sink into the ground instead of dithering away
  float sink = smoothstep(0.0, 1.0, vFade) * grow * kg;
  float field = 0.0, brome = 0.0, sprout = 0.0, mustard = 0.0; // wild grass: patches of brome (lower, redder) among the oats (taller, paler); the new green; dead mustard
  if (uKind < 0.5) { field = smoothstep(0.3, 0.6, texture2D(uLand, cuv).g); sc = mix((0.05 + 0.045 * h4) * mix(0.55, 1.75, stand), (0.045 + 0.028 * h4) * mix(0.7, 1.4, stand), field) * mix(1.0, 0.8, clv) * sink * mix(1.0, uBig, 0.22) * (1.0 + unmown * 0.9 * h2) * min(1.0, 0.7 + 0.3 * mow); if (kept > 0.5) sc = (0.056 + 0.008 * h4) * mix(0.9, 1.1, stand) * sink * mix(1.0, uBig, 0.16); p.xz *= 0.42 * (0.8 + 0.4 * h2) * uBig; p.y *= sc; }                     // mown lawn; a kept one is cut level, long enough to shade its own roots
  else if (uKind > 2.5) { sc = (0.55 + 0.6 * h4) * sink; p.xz *= sc; } // a patch of gravel or twigs, half a metre to a metre across
  else if (uKind > 1.5) { brome = step(0.5, vn(wp * 0.06 + 11.0) * 0.8 + h4 * 0.2 + (cv.b - 0.5) * 0.15); float tk = (0.72 + 0.56 * vn(wp * 0.08 + 3.1)) * mix(1.0, 0.62, brome);
    // the new grass: short green tufts among the straw after the rains, thickest in the hollows and on the cooler ground
    tk *= 0.72 + 0.56 * ck2; float h5 = gh(hc + 59.93); sprout = step(1.0 - uGreen * mix(0.15, 0.75, vn(wp * 0.07 + 19.0)) * (1.0 - cv.b * 0.5), h5);
    // and here and there a dead stalk of black mustard standing over the rest
    mustard = (1.0 - sprout) * step(0.965, h5) * step(0.45, drift) * step(uBig, 1.5);
    sc = (0.5 + 0.8 * h4) * tk * mix(0.6, 1.0, dens) * sink * mix(1.0, uBig, 0.15) * (1.0 - 0.34 * smoothstep(1.5, 2.5, uBig) * smoothstep(60.0, 140.0, dist)) * mix(1.0, 0.32 + 0.18 * h2, sprout) * (1.0 + mustard * 1.6) * clamp(mow * (0.8 + 0.4 * h2), 0.12, 1.0); // (brush is cleared round a house: mown to stubble)
    p.xz *= 0.75 * (0.8 + 0.4 * h2) * uBig * mix(1.0, 1.15, brome) * mix(1.0, 0.55, mustard); p.y *= sc;
    // lodged: the oats lie over in patches all one way, where the wind and the rain have laid them
    vec2 lodge = (vec2(vn(wp * 0.035 + 2.3), vn(wp * 0.035 + 8.9)) - 0.5) * 1.2 * smoothstep(0.55, 0.8, vn(wp * 0.05 + 14.1)) * (1.0 - sprout) * (1.0 - mustard);
    p.x += ((h4 - 0.5) * 0.3 + lodge.x) * p.y; p.z += lodge.y * p.y; p.y *= 1.0 - length(lodge) * 0.35; } // wild oats and brome (uBig: a far ring's wider clumps), each leaning its own way
  else { sc = (0.3 + 0.42 * h4) * (0.6 + 0.5 * dens) * sink * min(1.0, 0.35 + mow); p *= sc; p.y *= 0.8; } // the scrub's low litter and seedlings, knee-high at most: the shrubs themselves are src/nature/wild.js's
  { float tl = pt.y > 0.0 ? 1.0 + 1.15 * pt.y : 1.0 + 0.62 * pt.y; p.y *= tl; p.xz *= mix(1.0, tl, uKind < 0.5 ? 0.35 : 0.6); }
  p = vec3(cs * p.x + sn * p.z, p.y, -sn * p.x + cs * p.z);
#ifdef BLADES
  if (kept > 0.5 && edge < 0.32 * uBig) { vec2 o = vec2(cos(ba), sin(ba)) * br * 0.42 * (0.8 + 0.4 * h2) * uBig, q = wp + vec2(cs * o.x + sn * o.y, -sn * o.x + cs * o.y); if (paintAt(q).z < 0.045 + 0.016 * b3) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } } // each blade by where it roots: the edger's cut is a line
#endif
  // wind: gusts roll across the field as waves (a travelling noise), the blades bend with height
  float hy = max(p.y, 0.0), ph = dot(wp, vec2(0.21, 0.17));
  float wave = windGust(wp) * 0.65 + 0.35 * (0.5 + 0.5 * sin(dot(wp, uWindDir) * 0.4 - uTime * 2.3 + 3.0 * vn(wp * 0.11)));
  float sw = uWind * (uKind < 0.5 ? 0.17 : uKind > 1.5 ? 0.25 : 0.04) * hy * (uKind > 0.5 && uKind < 1.5 ? hy : 1.0) * (0.55 + 1.1 * uGust * wave), near = 1.0 - smoothstep(18.0, 45.0, dist); // (a mown blade's tip moves a centimetre: small, but a lawn where nothing does is a carpet)
  vec2 lean = uWindDir * (0.25 + wave * uGust * 1.3) + vec2(sin(uTime * 1.9 + ph), cos(uTime * 1.5 + ph * 1.3)) * 0.35; // the trees' own wind and gusts (vegetation.js)
#ifdef BLADES
  lean += near * (0.25 + 0.75 * wave) * 0.42 * vec2(sin(uTime * (5.3 + 3.1 * b2) + b1 * 43.0), cos(uTime * (4.7 + 2.6 * b3) + b4 * 37.0)); // each blade shivers for itself, harder in a gust
#else
  lean += near * (0.25 + 0.75 * wave) * 0.2 * vec2(sin(uTime * (4.3 + 2.1 * h3) + h1 * 43.0), cos(uTime * (3.7 + 2.6 * h4) + h2 * 37.0));
#endif
  p.xz += lean * sw; p.y -= dot(lean, lean) * sw * 0.35; // (what leans over is lower)
  float gleam = (wave - 0.5) * uWind * uGust; // a gust turns the blades' paler sides up: it shows as a bright wave crossing the field
#ifndef BLADES
  if (uKind < 2.5) { float down = clamp(viewMatrix[1].z, 0.0, 1.0); p.xz += -vec2(viewMatrix[0].z, viewMatrix[2].z) * p.y * down * 0.7; } // looked down on, a card would be a line: it lies back from you, and the gaps stay shut (Horizon Zero Dawn does the same)
#endif
#ifdef BLADES
  { // its width: a few millimetres, never much under a pixel (far ones wider and fewer), turned any way, its faces lit a little apart
    float half_ = max((uKind < 0.5 ? 0.0024 : 0.0027) * mix(1.0, uBig, 0.6), dist * 0.00056) * mix(1.0, 0.5, stalk) * (0.75 + 0.5 * b2) * (uKind < 0.5 ? 1.0 + 0.4 * kept : 1.0 + brome * 0.25 + sprout * 0.5), fa = bl + ang + 1.5708 + (b2 - 0.5) * 1.6; vec2 fd = vec2(cos(fa), -sin(fa));
    { vec2 ey = (wp - cameraPosition.xz) / max(dist, 0.1), pr = vec2(-ey.y, ey.x); float on = dot(fd, pr); fd = normalize(fd + pr * (on < 0.0 ? -1.0 : 1.0) * max(0.0, 0.55 - abs(on)) * 1.4); } // one seen edge-on is turned a little, so it never thins to nothing
    if (uKind < 0.5 && aHead.x > 1.5) { float an = aHead.z * 0.8976 + h1 * 6.28, r = clv > 0.5 ? 0.0085 : 0.0125; vec2 o = vec2(cos(an), sin(an)); p.y = sc * bh * (0.985 - bend * 0.55) + (clv > 0.5 ? (aHead.y - 0.35) * r * 1.5 : aHead.y * r * 0.25); p.xz += (o * aHead.y * (clv > 0.5 ? 1.0 - 0.55 * aHead.y : 1.0) + vec2(-o.y, o.x) * position.x * 0.5) * max(r, dist * 0.0011); }
    else if (aHead.x > 1.5) { float n = aHead.z, sd = fract(n * 0.5) < 0.25 ? 1.0 : -1.0, L = (0.016 + 0.012 * gh(hc + n * 5.3 + position.z)) * (1.0 - sprout); p.xz += fd * sd * (0.004 + 0.02 * (1.0 - bv)); p.y -= aHead.y * L; p.xz += fd.yx * vec2(1.0, -1.0) * position.x * max(0.0036, dist * 0.0009) * (1.0 - sprout); }
    else p.xz += fd * position.x * half_ * mix(1.0 - 0.55 * bv, bv < 0.5 ? 0.35 : 3.1, clv * (1.0 - stalk) * step(uBig, 1.2));
    vNormal = normalize(normalMatrix * normalize(vec3(0.0, 1.0, 0.0) + vec3(-fd.y, 0.15, fd.x) * (b3 > 0.5 ? 0.42 : -0.42) * (1.0 - 0.75 * smoothstep(7.0, 32.0, dist)) + vec3(fd.x, 0.0, fd.y) * position.x * 0.3 * (1.0 - smoothstep(7.0, 32.0, dist)))); // (further out the lawn takes the light as one surface, like the ground it fades into)
  }
#endif
  // pushed aside by the player and cars
  for (int k = 0; k < 6; k++) { if (uPush[k].z <= 0.0) break;
    vec2 d = wp + p.xz - uPush[k].xy; float l = length(d);
    if (uPush[k].z > 0.0 && l < uPush[k].z) { float w = 1.0 - l / uPush[k].z; w *= w; p.xz += d / max(l, 0.05) * w * hy * 0.45; p.y *= 1.0 - w * 0.2; } // a gentle lean, not a flattened circle
  }
  // pressed down where feet and wheels have been, the way they were going, and slowly up again (press.js)
  vec3 ps = dist < 30.0 && uKind != 1.0 && uKind < 2.5 ? pressAt(wp) : vec3(0.0); if (ps.z > 0.01) { float w = ps.z * (0.75 + 0.5 * h3); w = min(w, 0.96); p.xz += normalize(ps.xy + 0.001) * p.y * w * 0.85 + vec2(h1 - 0.5, h2 - 0.5) * p.y * w * 0.5; p.y *= 1.0 - w * 0.8; }
  vec3 transformed = vec3(wp.x + p.x, (uKind > 2.5 ? hgtAt(wp + p.xz) + 0.012 : hgtAt(wp) - (uKind < 0.5 ? 0.015 : 0.03)) + p.y, wp.y + p.z); // a flat card's corners each on the ground
  // colour: lawn green to golden dry grass; brush from dark chaparral to grey-green sage
  float t = clamp(position.y, 0.0, 1.0);
#ifdef BLADES
  t = aHead.x > 1.5 ? 1.0 : bv * bh;
#endif
  if (uKind > 2.5) vGC = vec3(0.66, 0.65, 0.63) * (0.8 + 0.35 * h3); // the scan's own colours, cooled a touch (the scanned stones are red Namaqualand granite; Poway's weathers grey-tan)
  else if (uKind < 0.5) { // irrigated lawn: the colour of the turf under it (ground.js TURF_GLSL), the tips catching more light
    vec2 look = wp - cameraPosition.xz; vec2 sH = uSunDir.xz / max(uSunDir.y, 0.2); vGC = turf(wp, field, look / max(dist, 0.5), dist, sH,
#ifdef BLADES
      mix(gh(hc + position.z * 1.91 + 5.3), 0.5, smoothstep(14.0, 40.0, dist)),
#else
      h3,
#endif
      stand, kept > 0.5 ? 2.0 : pt.z) * (0.9 + 0.2 * h3) * mix(mix(0.62, 0.85, smoothstep(8.0, 30.0, dist)), mix(1.3, 1.13, smoothstep(8.0, 30.0, dist)), t);
  } else if (uKind > 1.5) { // wild grass in the dry season: cured oats straw to pale gold, brome red-tan, last year's thatch grey; green only where the ground stays wet
    vec3 oat = mix(vec3(0.33, 0.25, 0.12), vec3(0.38, 0.30, 0.16), h2), brm = mix(vec3(0.27, 0.185, 0.10), vec3(0.31, 0.225, 0.13), h2), old = vec3(0.29, 0.26, 0.19), green = vec3(0.12, 0.125, 0.045);
    vec3 c = mix(oat, brm, brome); c = mix(c, old, smoothstep(0.6, 0.95, h3) * 0.45);
    c = mix(c, mix(vec3(0.43, 0.36, 0.22), vec3(0.36, 0.25, 0.14), brome), t * t * 0.45); // the seed heads at the top paler than the stems (brome's redder)
    c = mix(green, c, max(smoothstep(0.02, 0.28, cv.b + (h2 - 0.5) * 0.16), (1.0 - smoothstep(0.3, 0.7, dens)) * 0.9)); // (on ground too poor to cover it cures first)
    c = mix(c, mix(vec3(0.085, 0.14, 0.035), vec3(0.15, 0.16, 0.05), h2), sprout); // new grass: fresh green, some yellower (filaree, young brome)
    c = mix(c, vec3(0.2, 0.17, 0.13) * (0.8 + 0.4 * t), mustard); // the mustard's grey-brown stalks
    float afar = smoothstep(1.5, 2.5, uBig) * smoothstep(50.0, 110.0, dist); c = mix(c, vec3(0.285, 0.222, 0.118) * mix(0.9, 1.1, ck), 0.62 * afar); // far off the field is one straw colour with soft drifts in it, not pale balls on brown
    vGC = c * mix(0.8 + 0.35 * h3, 0.97, afar) * (0.82 + 0.36 * mix(ck, 0.5, 0.6 * afar));
  } else { // brush by community (patches over the land): olive-black chaparral, grey-green sage, rust where buckwheat and chamise have gone to seed, dry brown in places
    float comm = vn(wp * 0.018 + 5.7);
    vec3 chap = vec3(0.10, 0.105, 0.058), sage = vec3(0.20, 0.205, 0.15), rust = vec3(0.24, 0.14, 0.075), dryb = vec3(0.23, 0.19, 0.11); // sunlit olive, not black
    vec3 c = mix(chap, sage, smoothstep(0.35, 0.65, comm) * 0.8 + h2 * 0.2); c = mix(c, rust, step(0.8, h4) * 0.65);
    c = mix(c, dryb, smoothstep(0.5, 0.95, cv.b) * (0.1 + 0.3 * h4));
    vGC = c * (0.85 + 0.3 * h3);
  }
#ifdef BLADES
  vGC *= mix(uKind < 0.5 ? 0.8 + 0.08 * kept : 0.72, uKind < 0.5 ? 1.2 - 0.08 * kept : 1.28, b4) * (aHead.x > 1.5 ? 1.12 : 1.0); if (uKind < 0.5) vGC = mix(vGC, vec3(0.32, 0.265, 0.13), step(mix(mix(0.93, 0.975, field), 0.988, kept), b2) * 0.65);
  if (uKind < 0.5 && aHead.x > 1.5) vGC = clv > 0.5 ? mix(vec3(0.5, 0.42, 0.33), vec3(0.72, 0.71, 0.63), aHead.y) : mix(vec3(0.62, 0.36, 0.02), vec3(0.8, 0.6, 0.03), aHead.y); // each blade its own tone; in a lawn the odd one gone to straw (hardly any on a park's)
  vGC *= 1.0 + gleam * (uKind < 0.5 ? 0.16 : 0.42) * t + ps.z * 0.2; vLeaf = vec2(position.x * 0.5 + 0.5, aHead.x > 1.5 ? 0.95 : bv); vSeed = h4;
#else
  if (uKind < 2.5) vGC *= 1.0 + gleam * (uKind < 0.5 ? 0.14 : uKind > 1.5 ? 0.36 : 0.1) * t + ps.z * 0.15;
  vLeaf = uKind > 2.5 ? vec2(uv.x * 0.5 + step(1.0 - 0.15 - 0.6 * cv.g, h2) * 0.5, uv.y) : vec2(h2 > 0.5 ? 1.0 - uv.x : uv.x, uv.y); vSeed = h4; // (grass and brush: half the tufts mirrored, so the clumps don't all repeat one silhouette) // (3: the card's right half is twigs, more of them under brush)
#endif
`;
const CEN = '#ifdef BLADES\n#define CEN centroid\n#else\n#define CEN\n#endif\n'; // (a blade thinner than a pixel: its colour is taken inside it, or it runs on past its edge into white specks)
function patch(mat, U, kind, blades) {
  if (blades) mat.defines = blades > 1 ? { BLADES: '', FLOWERS: '' } : { BLADES: '' };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, HOLE_U, HOME_U, PAINT_U, PRESS_U); sh.uniforms.uKind = { value: kind };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (blades ? 'attribute vec3 aHead;\n' : '') + CEN + HOLE_GLSL + HOME_GLSL + PAINT_GLSL + PRESS_GLSL + TURF_GLSL + VS_HEAD)
      .replace('#include <beginnormal_vertex>', kind !== 1
        ? 'vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + 0.18 * normal);' // lit like the ground it grows from
        : 'vec3 objectNormal = normalize(vec3(position.x, position.y - 0.35, position.z) + vec3(0.0, 0.4, 0.0));')
      .replace('#include <begin_vertex>', VS_BODY);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(vNormal); // (lit by the sky too: see lights_fragment_begin below) both faces of a card take the light the way the ground does (a flipped back face faced the dirt and went black)`)
      .replace('#include <common>', `#include <common>\n${CEN}CEN varying vec3 vGC; varying float vFade; CEN varying vec2 vLeaf; varying float vSeed; uniform vec3 uSkyAmb; uniform sampler2D uCard; uniform float uCardLum;`)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance += uSkyAmb;') // three gives a Lambert material none of the environment's light; the ground beside it has it, so shaded grass stood out dark
      .replace('#include <clipping_planes_fragment>', blades ? '#include <clipping_planes_fragment>' : `#include <clipping_planes_fragment>
        vec4 card = texture2D(uCard, vLeaf);
        { // an alpha cut that keeps its coverage as the texture's mips blur the thin blades (and stays sharp up close)
          vec2 dx = dFdx(vLeaf * 256.0), dy = dFdy(vLeaf * 256.0);
          float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          if (card.a * (1.0 + mip * 0.3) < 0.5) discard;
        }`)
      .replace('#include <color_fragment>', blades ? `#include <color_fragment>
        diffuseColor.rgb *= vGC * mix(${kind === 0 ? '0.6, 1.24' : '0.56, 1.14'}, smoothstep(0.0, 0.75, vLeaf.y)) * (0.86 + 0.28 * abs(vLeaf.x * 2.0 - 1.0)); // dark down in the tuft, the fold along its middle in shade` : `#include <color_fragment>
        diffuseColor.rgb *= ${kind === 3 ? 'vGC * card.rgb;' : `vGC * (uCardLum > 0.0 ? vec3(${kind === 0 ? 'mix(1.0, min(1.5, dot(card.rgb, vec3(0.299, 0.587, 0.114)) / uCardLum), 0.38)' /* (mown turf is even: at the scan's full contrast each tuft was a dark star seen from above) */ : 'dot(card.rgb, vec3(0.299, 0.587, 0.114)) / uCardLum'}) : card.rgb * 2.0) * mix(${kind === 0 ? '0.86, 1.08' : kind > 0.5 && kind < 1.5 ? '0.6, 1.1' : '0.55, 1.12'}, smoothstep(0.0, 0.8, vLeaf.y));`} // the scan's light and shade, darker at the root (a mown lawn hardly: its roots are in the thatch)`);
    if (kind === 0 || kind === 2) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>
      // a blade is thin: with the sun behind it, it glows (yellower than it reflects), most toward the tip
      void RE_Direct_Blade(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 c, const in LambertMaterial m, inout ReflectedLight r) {
        RE_Direct_Lambert(l, p, n, v, c, m, r); float through = max(dot(-v, l.direction), 0.0); through *= through;
        r.directDiffuse += l.color * m.diffuseColor * vec3(1.15, 1.1, 0.5) * RECIPROCAL_PI * through * smoothstep(0.1, 0.9, vLeaf.y) * ${kind === 0 ? '0.7' : '0.9'};
        r.directDiffuse += l.color * pow(max(dot(n, normalize(l.direction + v)), 0.0), 18.0) * ${kind === 0 ? '0.012' : '0.01'} * smoothstep(0.2, 0.9, vLeaf.y); // a blade's skin is waxy: a soft shine across the lawn toward the sun
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Blade`);
  };
  mat.customProgramCacheKey = () => 'groundcover17' + kind + (blades ? 'b' + +blades : '');
}

// ---------------------------------------------------------------- the layers
export class GroundCover {
  // cover: buildCoverMap(); terrainAt(x, z) height of the rendered ground; U: shared nature uniforms (uTime, uWind)
  constructor(THREE, scene, cover, terrainAt, U, opts = {}) {
    BLADES_ON.value = (opts.quality ?? 1) >= 0.6 ? 1 : 0; this.THREE = THREE; this.cover = cover; this.terrainAt = terrainAt; this.U = U;
    const q = opts.quality ?? 1, C = opts.cards;
    const qf = Math.min(1, q), farR = 170 + 130 * qf, near = q >= 0.6 ? 1 : 0; // the far ring of wild grass: out to 300 m on High
    const k = 1 / Math.sqrt(q), wild = [
      { kind: 1, s: 3.2 * k, R: 90, geo: brushClump(THREE) }, // the scrub's low litter and seedlings (the shrubs themselves: wild.js and brush.js)
      { kind: 2, s: 0.33 * k, R: 60, r0: near * 13, in: 9, geo: grassTuft(THREE) },  // tall wild grass, thick: out to 60 m, where the coarse ring has long taken over (from 90 m it cost a sixth of the frame in overdraw)
      // and past them a coarser ring of wider clumps on two cards, so the grass runs on to the hills instead of ending in a circle round you
      { kind: 2, s: 1.22 * k, R: farR, r0: 52, big: 2.7, geo: grassTuft(THREE, 2) }];
    // Turf is blades all the way, not cards: crisp, and nothing to see through. Whole ones at your feet, then one triangle each, wider and
    // fewer, out to where a blade is under a pixel (some 3,000 to the square metre underfoot on Medium, 4,000 on High), and flowers on a thin layer of their own; from there the ground carries the same colour (TURF_GLSL). Low keeps its cards.
    this.layers = near ? [
      { kind: 0, s: 0.11 * k, R: 4.6, blades: true, geo: bladeTuft(THREE, 36, 3) }, { kind: 0, s: 0.165 * k, R: 13, r0: 2.4, in: 2, big: 1.15, blades: true, geo: bladeTuft(THREE, 34, 1) }, { kind: 0, s: 0.4 * k, R: 26, blades: true, flowers: true, geo: bladeTuft(THREE, 1, 2, 1) }, { kind: 0, s: 0.27 * k, R: 27, r0: 8.5, in: 4, big: 1.5, blades: true, geo: bladeTuft(THREE, 22, 1) }, { kind: 0, s: 0.46 * k, R: 40 + 18 * qf, r0: 22, in: 8, big: 2.5, blades: true, geo: bladeTuft(THREE, 19, 1) },
      { kind: 2, s: 0.27 * k, R: 9, blades: true, geo: bladeTuft(THREE, 58, 3, 2) }, { kind: 2, s: 0.29 * k, R: 23, r0: 6, in: 3, big: 1.05, blades: true, geo: bladeTuft(THREE, 38, 2, 2) }, ...wild,
    ] : [{ kind: 0, s: 0.26 * k, R: 32, geo: grassTuft(THREE) }, { kind: 0, s: 0.7 * k, R: 45 + 30 * qf, r0: 24, big: 2.2, geo: grassTuft(THREE, 2) }, ...wild];
    // gravel, stones and dead twigs lying on the dirt round you (a scanned card, phplants.js groundCard): the bare ground
    // between the tufts was one flat, blurry texture
    if (C && C.gravel) this.layers.push({ kind: 3, s: 0.7 / Math.sqrt(q), R: 26, geo: flatCard(THREE) });
    // height texture around the camera: past the far ring, with room to move before it's re-centred
    this.HM = 2.6; this.HN = Math.ceil((farR + 75) * 2 / this.HM / 8) * 8; // texels, metres per texel
    this.mowAt = opts.mowAt || (() => 1); this.hData = new Float32Array(this.HN * this.HN * 2); // height, and how tall what grows there may stand (mowAt)
    this.hTex = new THREE.DataTexture(this.hData, this.HN, this.HN, THREE.RGFormat, THREE.FloatType);
    this.hTex.magFilter = this.hTex.minFilter = THREE.NearestFilter; this.hTex.needsUpdate = true;
    this.hCenter = { x: 1e9, z: 1e9 };
    this.shared = {
      uCover: { value: cover.tex }, uLand: { value: cover.landTex }, uCov: { value: new THREE.Vector4(cover.x0, cover.z0, cover.sx, cover.sz) },
      uHgt: { value: this.hTex }, uHg: { value: new THREE.Vector4(0, 0, this.HM, this.HN) },
      uTime: U.uTime, uSunDir: U.uSunDir || { value: new THREE.Vector3(0.5, 0.7, 0.3) }, uWindDir: U.uWindDir, uWind: U.uWind, uGust: U.uGust || { value: 0.6 },
      uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
      uTrunk: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uPad: { value: 300 }, uGreen: { value: 0.35 }, uSkyAmb: { value: new THREE.Color(0, 0, 0) }, // the open sky's light on flat ground, as the environment gives it to standard materials (index.html updateAtmos)
    };
    const cards = C ? [C.lawn, C.brush, C.oats, C.gravel] : [cardTexture(THREE, grassBlades), cardTexture(THREE, brushLeaves), cardTexture(THREE, grassBlades)];
    for (const L of this.layers) {
      // the cells within the ring (a disc for the near layers), round the camera's cell
      const N = Math.ceil(2 * L.R / L.s), lo = Math.max(0, ((L.r0 || 0) - 2 * L.s) / L.s), hi = L.R / L.s + 1.5, list = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i - N / 2, z = j - N / 2, d = Math.hypot(x + 0.5, z + 0.5); if (d >= lo && d <= hi) list.push(x, z); }
      this.orderCells(L, list);
      const U2 = Object.assign({}, this.shared, { uBase: { value: new THREE.Vector2() }, uS: { value: L.s }, uR: { value: L.R }, uR0: { value: L.r0 || 0 }, uIn: { value: L.in || 18 }, uBig: { value: L.big || 1 }, uCard: { value: cards[L.kind] }, uCardLum: { value: C ? C.lum[L.kind] || 0 : 0 } });
      U2.uSeed = { value: new THREE.Vector2(0, 0) }; U2.uFill = { value: 1 }; U2.uCells = { value: L.tex }; U2.uRun = { value: L.run };
      L.U = U2;
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      patch(mat, U2, L.kind, L.flowers ? 2 : L.blades);
      const mesh = new THREE.Mesh(L.geo, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
      mesh.name = ['groundcover:lawn', 'groundcover:brush', 'groundcover:tall', 'groundcover:gravel'][L.kind] + (L.flowers ? ':flowers' : L.blades ? ':blades' : '') + (L.big ? ':far' : ''); scene.add(mesh); L.mesh = mesh;
    }
    this.instances = this.layers.reduce((n, L) => n + L.geo.instanceCount, 0);
    // Infill: a second set of tufts in the same rings, on cells of their own (other hashes), for the lawn, wild grass
    // and brush near and far. setFill(0..1) grows them in while the machine has time to spare (src/gfx.js makeFill),
    // up to twice the preset's density; at 0 they aren't drawn at all, so a machine with no headroom draws what it did.
    this.fill = 0; this.twins = [];
    for (const L of this.layers) {
      if (L.kind === 3 || L.flowers) continue;
      const U3 = Object.assign({}, L.U, { uSeed: { value: new THREE.Vector2(311.7 + L.kind * 7.3, 183.3 + (L.big ? 29.1 : L.blades ? 57.7 : 0)) }, uFill: { value: 0 } });
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      patch(mat, U3, L.kind, L.blades);
      const m = new THREE.Mesh(L.geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.visible = false;
      m.name = L.mesh.name + ':infill'; scene.add(m); this.twins.push({ L, m, U: U3 });
    }
  }
  // A ring's cells: first the few round the camera, always drawn, then the rest by the way they lie from it, so the ones
  // in the picture are one run of them (view()): a third of the ring is sent to be drawn, not all of it. Within a slice
  // of the way round the nearest come first, so what they hide is thrown away early.
  orderCells(L, list) {
    const { THREE } = this, n = list.length / 2, NEAR = Math.max(7 / L.s, 4.5), BINS = 128, o = [];
    for (let i = 0; i < n; i++) { const x = list[i * 2] + 0.5, z = list[i * 2 + 1] + 0.5, d = Math.hypot(x, z), b = d < NEAR ? -1 : Math.min(BINS - 1, Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * BINS)); o.push([b, d, i]); }
    o.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const W = 256, H = Math.ceil(n / W), T = new Float32Array(W * H * 2), from = new Int32Array(BINS + 1); let near = 0;
    o.forEach(([b, , i], k) => { T[k * 2] = list[i * 2]; T[k * 2 + 1] = list[i * 2 + 1]; if (b < 0) near++; else from[b + 1]++; }); for (let b = 0; b < BINS; b++) from[b + 1] += from[b];
    L.tex = new THREE.DataTexture(T, W, H, THREE.RGFormat, THREE.FloatType); L.tex.magFilter = L.tex.minFilter = THREE.NearestFilter; L.tex.needsUpdate = true;
    L.n = n; L.near = near; L.from = from; L.run = new THREE.Vector4(near, 0, Math.max(1, n - near), W); L.geo.instanceCount = n; L.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  }
  // the run of each ring's cells the camera can see (all of them when it looks steeply down): once a frame, just before
  // it's drawn, when the camera is where it will be
  view(camera) {
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], h = Math.hypot(fx, fz), tv = Math.tan(camera.fov * Math.PI / 360), k = h - tv * Math.abs(fy); let half = Math.PI, mid = 0;
    if (h > 0.3 && k > 0.05) { half = Math.atan2(tv * camera.aspect, k) + 0.26; mid = Math.atan2(fz, fx); } // + a tuft's own width and the camera's place in its cell, seen from 7 m
    for (const L of this.layers) {
      const B = L.from.length - 1, rest = L.n - L.near; let n = rest, a = 0;
      if (L.off) { L.run.y = 0; L.geo.instanceCount = 0; continue; } // none of its kind near enough
      if (half < 2.6) { const b0 = Math.floor(((mid - half) / (Math.PI * 2) + 0.5) * B), b1 = Math.floor(((mid + half) / (Math.PI * 2) + 0.5) * B) + 1, w = b => ((b % B) + B) % B; a = L.from[w(b0)]; const z = L.from[w(b1)]; n = z >= a ? z - a : rest - a + z; }
      L.run.y = a; L.geo.instanceCount = L.near + n;
    }
  }
  // the share of infill wanted (0..1); update() moves the drawn share toward it, growing in slowly and sinking back
  // twice as fast, so neither shows as tufts popping
  setFill(f) { this.fillWant = Math.max(0, Math.min(1, f)); }
  // the month (1-12): how much new green grass is up under the straw. Poway's first rains come in November; the hills
  // are at their greenest in March, gold again by May, and dry straw shows through it even then: ten inches of rain a year
  season(month) { this.shared.uGreen.value = [0.2, 0.34, 0.42, 0.26, 0.08, 0, 0, 0, 0, 0, 0.03, 0.1][((month | 0) + 11) % 12] ?? 0.3; }
  // nothing stands on rock: where the ground climbs more than about six in ten it thins and shortens, past nine in ten there is none (the weeds in the cracks are src/world/cliffs.js)
  bare(D) { const N = this.HN, M = this.HM; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 2; if (!(D[k + 1] > 0)) continue; const a = i > 0 ? k - 2 : k, b = i < N - 1 ? k + 2 : k, c = j > 0 ? k - N * 2 : k, d = j < N - 1 ? k + N * 2 : k, s = Math.hypot((D[b] - D[a]) / ((b - a) / 2 * M), (D[d] - D[c]) / ((d - c) / (N * 2) * M)); if (s > 0.55) { const t = Math.min(1, (s - 0.55) / 0.4), q = t * t * (3 - 2 * t); D[k + 1] = q > 0.97 ? -0.5 : D[k + 1] * (1 - q * 0.8); } } }
  refreshHeights(cx, cz) {
    const N = this.HN, M = this.HM, x0 = cx - N * M / 2, z0 = cz - N * M / 2;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 2, x = x0 + i * M, z = z0 + j * M; this.hData[k] = this.terrainAt(x, z); this.hData[k + 1] = this.mowAt(x, z); }
    this.bare(this.hData);
    this.hTex.needsUpdate = true; this.shared.uHg.value.set(x0, z0, M, N); this.hCenter.x = cx; this.hCenter.z = cz; this.hJob = null;
  }
  // the same, a few rows a frame into a second buffer, swapped in when it's done (the whole grid in one frame, every
  // 40 m you moved, hitched the drive)
  stepHeights(cx, cz, ms) {
    const N = this.HN, M = this.HM;
    let J = this.hJob; if (!J || J.cx !== cx || J.cz !== cz) J = this.hJob = { cx, cz, x0: cx - N * M / 2, z0: cz - N * M / 2, j: 0, buf: (this.hJob && this.hJob.buf) || new Float32Array(N * N * 2) };
    const t0 = performance.now();
    while (J.j < N && performance.now() - t0 < ms) { const j = J.j++; for (let i = 0; i < N; i++) { const k = (j * N + i) * 2, x = J.x0 + i * M, z = J.z0 + j * M; J.buf[k] = this.terrainAt(x, z); J.buf[k + 1] = this.mowAt(x, z); } }
    if (J.j < N) return;
    this.bare(J.buf); this.hData.set(J.buf); this.hTex.needsUpdate = true; this.shared.uHg.value.set(J.x0, J.z0, M, N); this.hCenter.x = cx; this.hCenter.z = cz; this.hJob = null;
  }
  redo() { if (this.hJob) this.hJob.j = 0; else if (this.hCenter.x < 1e8) this.stepHeights(this.hCenter.x, this.hCenter.z, 0); } // the ground round you has changed: measured again, over the next frames
  // push: up to six [x, z, radius] (the player, cars and people near)
  update(camera, pushes = []) {
    const p = camera.position, d = Math.hypot(p.x - this.hCenter.x, p.z - this.hCenter.z);
    if (d > 150) this.refreshHeights(Math.round(p.x / this.HM) * this.HM, Math.round(p.z / this.HM) * this.HM); // a jump (teleport, fast travel): now
    else if (d > 30 || this.hJob) { const J = this.hJob, c = J && Math.hypot(p.x - J.cx, p.z - J.cz) < 60 ? J : { cx: Math.round(p.x / this.HM) * this.HM, cz: Math.round(p.z / this.HM) * this.HM }; this.stepHeights(c.cx, c.cz, 1.5); }
    for (const L of this.layers) L.U.uBase.value.set(Math.floor(p.x / L.s), Math.floor(p.z / L.s));
    if (this.cover.at && Math.hypot(p.x - (this.sAt || p).x, p.z - (this.sAt || p).z) > 5 || !this.sAt) this.sense(p.x, p.z);
    { const now = performance.now(), dt = Math.min(0.1, (now - (this.fillT || now)) / 1000), w = this.fillWant || 0; this.fillT = now;
      if (w !== this.fill) { this.fill = w > this.fill ? Math.min(w, this.fill + dt * 0.15) : Math.max(w, this.fill - dt * 0.5); for (const T of this.twins) T.U.uFill.value = this.fill * 1.12; } } // (1.12: a tuft is fully grown 0.12 past its turn)
    for (const T of this.twins) T.m.visible = this.fill > 0.01 && T.L.mesh.visible; // infill goes where its layer goes (hidden far from town, indoors)
    for (let k = 0; k < 6; k++) { const q = pushes[k]; this.shared.uPush.value[k].set(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0, 0); }
  }
  // how far off the nearest lawn, brush, wild grass and bare ground are: a ring with none of its own in it isn't drawn at all (in a park the
  // wild grass, on the hills the turf: each was worked out blade by blade only to be thrown away)
  sense(x, z) {
    this.sAt = { x, z }; const at = this.cover.at; if (!at) return; const near = [1e9, 1e9, 1e9, 1e9]; let far = 0; for (const L of this.layers) far = Math.max(far, L.R);
    for (let s = 4, r0 = 0; r0 < far; s *= 2) { const r1 = Math.min(far, s * 14); for (let b = -r1; b <= r1; b += s) for (let a = -r1; a <= r1; a += s) { const d = Math.hypot(a, b); if (d < r0 || d > r1) continue; const c = at(x + a, z + b); if (!c) continue;
      if (c[0] > 12 && d < near[0]) near[0] = d; if (c[1] > 10 && d < near[1]) near[1] = d; if ((c[3] > 6 || c[2] > 14) && d < near[2]) near[2] = d; if (c[2] > 8 && d < near[3]) near[3] = d; } r0 = r1; }
    for (const L of this.layers) L.off = near[L.kind] > L.R + 14;
  }
  // another cover map (the window over the outer world's tiles: src/nature/landcover.js)
  setCover(c) { if (this.cover === c) return; this.cover = c; const S = this.shared; S.uCover.value = c.tex; S.uLand.value = c.landTex; S.uCov.value.set(c.x0, c.z0, c.sx, c.sz); S.uPad.value = c.pad ?? 300; this.sAt = null; }
  setVisible(on) { for (const L of this.layers) L.mesh.visible = on; for (const T of this.twins) T.m.visible = on && this.fill > 0.01; }
}

// ---------------------------------------------------------------- far shrubs (impostors), map-wide
// Scatters shrubs on a jittered grid wherever the cover map says brush. veg: Vegetation; species: a shrub-like
// species that exists in the asset manifest. Returns the count.
// stands and openings: chaparral grows in thick patches with bare or grassy gaps, not evenly spaced
function vnoise(x, z) { const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }; const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; }
export function clump(x, z) { const n = vnoise(x / 38, z / 38) * 0.6 + vnoise(x / 13 + 7, z / 13 + 3) * 0.4; return Math.min(1, Math.max(0, (n - 0.32) / 0.3)); }
// a general scatter over the cover map: want(c) gives the chance at a spot (c: the cover texel RGBA), size [min, max]
// in metres of height (or of width with byWidth), sink: how far into the ground (fraction of height)
export async function scatterOnCover(cover, veg, heightAt, species, bounds, o = {}) {
  const slice = slicer(); let it = 0;
  const lib = veg.lib.species.get(species); if (!lib) return 0;
  const step = o.step ?? 10, cap = o.cap ?? 50000, r = rng(o.seed ?? 99), size = o.size || [0.6, 1.2]; let n = 0;
  for (let z = bounds[1]; z < bounds[3] && n < cap; z += step) for (let x = bounds[0]; x < bounds[2] && n < cap; x += step) {
    if ((++it & 1023) === 0) await slice();
    const px = x + r() * step, pz = z + r() * step, c = cover.at(px, pz); if (!c) continue;
    const kc = o.clumped ? clump(px + 91, pz - 37) : 1; if (r() > o.want(c, px, pz) * (o.clumped ? 0.2 + 1.2 * kc : 1)) continue;
    if (o.reject && o.reject(px, pz)) continue;
    const vi = Math.floor(r() * lib.variants.length), V = lib.variants[vi], d = (size[0] + r() * (size[1] - size[0])) * (o.clumped ? 0.65 + 0.7 * kc : 1);
    const s = d / Math.max(0.05, o.byWidth ? V.width : V.height), br = (o.bright ?? 0.85) + r() * 0.25, dry = c[2] / 255;
    const tint = o.tint ? o.tint(br, dry) : [br, br, br];
    veg.add(species, px, heightAt(px, pz) - (o.sink ?? 0.1) * V.height * s, pz, r() * Math.PI * 2, s, vi, tint);
    n++;
  }
  return n;
}
