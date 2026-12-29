// Trees grown in code for the species Poway is full of that the scans (olive, scrub oak, jacaranda, a slender young tree,
// laurel sumac) don't cover:
// Mexican fan palms (tall, thin, with a skirt of dead fronds), Canary Island date palms (thick, diamond-patterned
// trunks under a ball of arching fronds), blue gums (tall pale eucalyptus with drooping leaves), coast live oaks,
// California pepper trees (weeping) and Italian cypress (columns); for the back country and the creeks, Jeffrey,
// Coulter and Torrey pines and western sycamores. Jacarandas and small slender trees are scans.
// Each variant is real geometry: tapered bark limbs, leaf cards built from scanned leaves (assets/pbr/atlas, ambientCG
// CC0), palm fronds; leaf normals bend outward from the crown so a crown shades like a volume. At load every variant is
// baked into the octahedral impostor atlas format of the scanned species (src/nature/vegetation.js: 8 x 8 views of
// the upper hemisphere, albedo + normals), all species sharing one atlas, so they join the same instanced draws.
//   const lib2 = await growTrees(THREE, renderer, base)   -> Map(name -> species) to merge into the vegetation lib

import { pause, breathe } from '../pause.js';
import { imagePixels } from '../pixels.js'; import { LEAN } from '../lean.js';
import { press } from '../texpress.js';
const G = 8; // views per side, as the scanned species

const idle = () => breathe(16); // growing yields to the game's frames between pieces; the pictures of it, two a frame (pause): they're the card's work

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- textures
async function sheetImage(base, name) {
  const load = async n => createImageBitmap(await (await fetch(base + n)).blob());
  const [c, a] = await Promise.all([load(name + '_c.png'), load(name + '_a.png')]);
  const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, 0, 0); const cd = g.getImageData(0, 0, c.width, c.height); g.clearRect(0, 0, c.width, c.height); g.drawImage(a, 0, 0);
  const ad = g.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < c.width * c.height; i++) cd.data[i * 4 + 3] = ad[i * 4];
  g.putImageData(cd, 0, 0); return cv;
}
function leafBlobs(cv) {
  const N = 96, t = document.createElement('canvas'); t.width = t.height = N; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N), out = [];
  for (let s = 0; s < N * N; s++) {
    if (seen[s] || d[s * 4 + 3] < 128) continue;
    let x0 = N, y0 = N, x1 = 0, y1 = 0, cnt = 0; const st = [s]; seen[s] = 1;
    while (st.length) { const q = st.pop(), x = q % N, y = (q / N) | 0; cnt++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const k = ny * N + nx; if (!seen[k] && d[k * 4 + 3] >= 128) { seen[k] = 1; st.push(k); } } }
    if (cnt > 6 && cnt < N * N * 0.25) out.push([x0 / N * cv.width, y0 / N * cv.height, (x1 - x0 + 1) / N * cv.width, (y1 - y0 + 1) / N * cv.height]); // (a sheet whose background reads as opaque is one huge blob: not a leaf)
  }
  return out;
}
// an RGBA texture from a canvas, transparent texels filled with the mean colour so mipmaps don't darken the edges
function texFrom(THREE, cv, srgb = true, repeat = false) {
  const g = cv.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data, W = cv.width, H = cv.height;
  let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 128) { r += d[i * 4]; gg += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; }
  if (n) { r /= n; gg /= n; b /= n; }
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, a = d[s + 3];
    if (a < 24) { out[o] = r; out[o + 1] = gg; out[o + 2] = b; out[o + 3] = a; } else { out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = a; } }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  t.userData.mean = [r / 255, gg / 255, b / 255]; return t;
}
// the leaf sheet in a handful of tones, each filtered once at half size: stamping thousands of leaves each with its own
// canvas filter took seconds and froze the game
function toneSheets(sheet, dark = 1) {
  const W = Math.ceil(sheet.width / 2), H = Math.ceil(sheet.height / 2), out = [];
  for (let k = 0; k < 8; k++) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.filter = `brightness(${(0.68 + (k / 7) * 0.5) * dark}) saturate(${0.6 + ((k * 5) % 8) / 7 * 0.35}) hue-rotate(${-6 - ((k * 3) % 8) / 7 * 8}deg)`; // SoCal leaves: olive, dusty, not lime; some catching the light
    g.drawImage(sheet, 0, 0, W, H); out.push(c);
  }
  return out;
}
// a twig card: thin twigs and scanned leaves stamped along them (droop: leaves hang)
function twigCard(sheet, blobs, r, o = {}) {
  const tones = toneSheets(sheet, o.dark || 1);
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  const twigs = o.twigs ?? 5, leaves = o.leaves ?? 160, size = o.size ?? 60, hang = o.hang ?? 0;
  g.lineCap = 'round';
  for (let t = 0; t < twigs; t++) {
    let x = 256 + (r() - 0.5) * 60, y = 500, a = -Math.PI / 2 + (r() - 0.5) * 1.3; const pts = [];
    g.strokeStyle = 'rgb(84,66,48)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 14; s++) { a += (r() - 0.5) * 0.35 + hang * 0.05 * Math.sign(Math.cos(a)); x += Math.cos(a) * 30; y += Math.sin(a) * 30; g.lineTo(x, y); pts.push([x, y, a]); g.lineWidth = Math.max(1.5, 7 - s * 0.45); }
    g.stroke();
    for (let k = 0; k < leaves / twigs; k++) {
      const [px, py, pa] = pts[Math.floor(r() * pts.length)], b = blobs[Math.floor(r() * blobs.length)], s = size * (0.75 + r() * 0.5) / Math.max(b[2], b[3]);
      g.save(); g.translate(px + (r() - 0.5) * 22, py + (r() - 0.5) * 22); g.rotate(pa + (r() - 0.5) * 2.2 + Math.PI / 2 + hang * 1.2);
      g.drawImage(tones[Math.floor(r() * tones.length)], b[0] / 2, b[1] / 2, b[2] / 2, b[3] / 2, -b[2] * s / 2, 0, b[2] * s, b[3] * s); g.restore(); // each leaf its own tone
      if (o.flowers && r() < o.flowers) { g.fillStyle = `hsl(${268 + r() * 16},${55 + r() * 20}%,${55 + r() * 15}%)`; for (let f = 0; f < 6; f++) { g.beginPath(); g.arc(px + (r() - 0.5) * 40, py + (r() - 0.5) * 40, 6 + r() * 6, 0, Math.PI * 2); g.fill(); } }
    }
  }
  return c;
}
function needleCard(r) { // a pine bough's end: a few twigs, bottlebrushes of long blue-green needles round their tips, last year's going tan behind
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }), tips = []; g.lineCap = 'round';
  for (let t = 0; t < 7; t++) { let x = 256 + (r() - 0.5) * 40, y = 506, a = -Math.PI / 2 + (t - 3) * 0.26 + (r() - 0.5) * 0.2; const L = 300 + r() * 110; g.strokeStyle = 'rgb(108,76,52)';
    for (let s = 0; s < 12; s++) { a += (r() - 0.5) * 0.16; const nx = x + Math.cos(a) * L / 12, ny = y + Math.sin(a) * L / 12; g.lineWidth = 8 - s * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (s > 3) tips.push([x, y, a, s / 11]); } }
  tips.sort((p, q) => p[3] - q[3]);
  for (const [x, y, a, f] of tips) for (let k = 0; k < 26; k++) { const b = a + (r() - 0.5) * 2.5, L = 52 + r() * 44, old = f < 0.5 && r() < 0.16, q = (0.55 + f * 0.35) * (0.8 + r() * 0.45), col = old ? [150, 112, 66] : r() < 0.3 ? [88, 112, 74] : [62, 86, 54];
    g.strokeStyle = `rgb(${col.map(v => v * q | 0).join(',')})`; g.lineWidth = 2.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * L * 0.5, y + Math.sin(b) * L * 0.5, x + Math.cos(b) * L, y + Math.sin(b) * L + 5); g.stroke(); }
  return c;
}
function palmFanLeaf(r) { // a Washingtonia fan: pleated segments radiating from the hastula, tips split and drooping
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  const cx = 256, cy = 500, n = 54;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.06 + 0.88 * i / (n - 1)), a2 = Math.PI * (0.06 + 0.88 * (i + 1) / (n - 1)), R = 330 + r() * 120, cut = R * (0.62 + r() * 0.08);
    const tone = 0.75 + r() * 0.35, light = i % 2 ? 1 : 0.82;
    g.fillStyle = `rgb(${Math.round(100 * tone * light)},${Math.round(126 * tone * light)},${Math.round(60 * tone * light)})`; // glossy yellow-green
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - Math.cos(a) * cut, cy - Math.sin(a) * cut); g.lineTo(cx - Math.cos((a + a2) / 2) * R, cy - Math.sin((a + a2) / 2) * R); g.lineTo(cx - Math.cos(a2) * cut, cy - Math.sin(a2) * cut); g.closePath(); g.fill();
    if (r() < 0.35) { g.fillStyle = `rgba(150,120,70,${0.4 + r() * 0.4})`; g.beginPath(); g.moveTo(cx - Math.cos(a) * cut * 0.9, cy - Math.sin(a) * cut * 0.9); g.lineTo(cx - Math.cos((a + a2) / 2) * R, cy - Math.sin((a + a2) / 2) * R); g.lineTo(cx - Math.cos(a2) * cut * 0.9, cy - Math.sin(a2) * cut * 0.9); g.fill(); }
  }
  return c;
}
function palmPinnaLeaf(r, dead = false, queen = false) { // a date-palm frond seen flat: rachis up the middle, narrow leaflets angled forward
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true });
  g.strokeStyle = dead ? 'rgb(120,96,60)' : 'rgb(110,120,60)'; g.lineWidth = 10; g.beginPath(); g.moveTo(128, 1024); g.lineTo(128, 0); g.stroke();
  for (let y = 1000; y > 10; y -= 9) {
    const t = y / 1024, len = (t > 0.85 ? 0 : 118) * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.95) + 6, tone = 0.75 + r() * 0.35;
    if (t > 0.86 && r() < 0.7) { g.strokeStyle = 'rgb(90,90,50)'; g.lineWidth = 3; } // spines near the base
    else g.strokeStyle = dead ? `rgb(${Math.round(150 * tone)},${Math.round(120 * tone)},${Math.round(75 * tone)})` : queen ? `rgb(${Math.round(64 * tone)},${Math.round(104 * tone)},${Math.round(46 * tone)})` : `rgb(${Math.round(98 * tone)},${Math.round(118 * tone)},${Math.round(58 * tone)})`; // Canary palm green, a little yellow; queen palms darker
    g.lineWidth = t > 0.86 ? 3 : queen ? 5 : 7; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, y); if (queen) g.quadraticCurveTo(128 + s * len * 0.6, y - len * 0.1, 128 + s * len * 0.95, y + len * 0.25 + (r() - 0.5) * 14); else g.quadraticCurveTo(128 + s * len * 0.5, y - len * 0.35, 128 + s * len, y - len * 0.75 + (r() - 0.5) * 10); g.stroke(); } // queen leaflets hang soft
  }
  return c;
}
// scanned bark in the colours of Poway's trees, one tile under the other: colour on the left, height on the right
// (tools/nature/pack_bark.py). One texture is two tiles, the upper turned half round, 0.6 x 1.2 m; the height goes in its
// alpha, and the near plants' shader cuts the furrows from it (vegetation.js), up to `deep` metres.
// (the two run into each other over a hand's width at each join, whichever stands higher in front)
const BARKS = { grey: [0, 0.03], gum: [1, 0.007], syc: [2, 0.009], manz: [3, 0.011], brown: [4, 0.019], pine: [5, 0.034], birch: [1, 0.005] }; // (a birch's is the smooth one, painted: birchPaint)
let barkPx = null; const barkSheet = base => barkPx || (barkPx = imagePixels(base + '../../nature/bark.webp').catch(e => { barkPx = null; throw e; }));
// a birch's paper over smooth bark (d: rgba, height in alpha; n wide, 2n high, repeating both ways): chalk white going pink-tan in places, dark
// lenticels lying across it, thin sheets lifting along their edges, black scars where limbs were
function birchPaint(d, n, r) {
  const H = n * 2, put = (x, y, c, a, h) => { const o = (((y % H) + H) % H * n + ((x % n) + n) % n) * 4; for (let k = 0; k < 3; k++) d[o + k] += (c[k] - d[o + k]) * a; d[o + 3] = Math.max(0, Math.min(255, d[o + 3] + h * a)); };
  const f = Array.from({ length: 5 }, () => [Math.ceil(r() * 3), Math.ceil(r() * 5), r() * TAU, 0.5 + r() * 0.5]), wash = (x, y) => { let q = 0; for (const [a, b, p, w] of f) q += w * Math.sin((x / n * a + y / H * b) * TAU + p); return clamp01(q / 5 + 0.42); };
  for (let y = 0; y < H; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, l = (d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1) / 160, w = wash(x, y), k = 0.8 + 0.2 * Math.min(1.25, l); d[o] = Math.min(255, (232 - w * 22) * k); d[o + 1] = Math.min(255, (227 - w * 40) * k); d[o + 2] = Math.min(255, (218 - w * 58) * k); d[o + 3] = 150 + (d[o + 3] - 128) * 0.25; }
  const dash = (x0, y0, l, h, c, a, dh) => { const sl = (r() - 0.5) * 0.08; for (let x = 0; x < l; x++) { const t = x / l * 2 - 1, hh = h * Math.sqrt(Math.max(0, 1 - t * t)); for (let y = -Math.ceil(hh); y <= hh; y++) put(x0 + x, Math.round(y0 + y + x * sl), c, a * Math.min(1, hh - Math.abs(y) + 0.6), dh); } };
  for (let i = 0; i < n * 0.42; i++) { const big = r() < 0.12; dash(r() * n | 0, r() * H | 0, n * (big ? 0.12 + r() * 0.16 : 0.015 + r() * 0.05) | 0, big ? 1.5 + r() * 1.6 : 0.7 + r() * 0.9, [74, 60, 50], 0.55 + r() * 0.35, -60); }
  for (let i = 0; i < 9; i++) { const x0 = r() * n | 0, y0 = r() * H | 0, l = n * (0.15 + r() * 0.3) | 0; dash(x0, y0, l, 1, [122, 88, 66], 0.8, -70); dash(x0, y0 + 3, l, 2.5, [246, 236, 222], 0.6, 70); } // a sheet's lifted edge
  for (let i = 0; i < 4; i++) { const x0 = r() * n | 0, y0 = r() * H | 0, w = n * (0.05 + r() * 0.07); for (let y = -w; y < w; y++) for (let x = -w * 1.7; x < w * 1.7; x++) { const q = Math.abs(x) / (w * 1.7), e = Math.abs(y + q * q * w * 0.9) / (w * (0.34 + 0.3 * (1 - q))) + q * 0.5; if (e < 1) put(Math.round(x0 + x), Math.round(y0 + y), [40, 35, 32], Math.min(1, (1 - e) * 3) * 0.95, -50); } } // chevron scars
}
async function barkMat(THREE, base, kind) {
  const s = await barkSheet(base), n = s.height / 6, d = new Uint8Array(n * n * 8), [k, deep] = BARKS[kind];
  const band = n * 0.22; for (let y = 0; y < n * 2; y++) { const off = Math.abs(y - n * 1.5), t = Math.max(0, Math.min(1, 0.5 + (n / 2 - Math.min(off, n * 2 - off)) / band)); // t: 0 in the lower tile, 1 in the upper, between them near a join
    for (let x = 0; x < n; x++) { const row = (k * n + n - 1 - y % n) * s.width, a = (row + x) * 4, b = (row + (x + n / 2) % n) * 4, o = (y * n + x) * 4, u = t <= 0 ? 0 : t >= 1 ? 1 : Math.max(0, Math.min(1, 0.5 + (t - 0.5) * 2.2 + (s.data[b + n * 4] - s.data[a + n * 4]) / 90)); for (let c = 0; c < 3; c++) d[o + c] = s.data[a + c] + (s.data[b + c] - s.data[a + c]) * u; d[o + 3] = s.data[a + n * 4] + (s.data[b + n * 4] - s.data[a + n * 4]) * u; } }
  if (kind === 'birch') birchPaint(d, n, rng(88));
  if (kind === 'manz') for (let o = 0; o < d.length; o += 4) { const l = (d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1) * 1.05; d[o] += (l * 1.2 - d[o]) * 0.3; d[o + 1] += (l * 0.96 - d[o + 1]) * 0.3; d[o + 2] += (l * 0.82 - d[o + 2]) * 0.3; } // (mahogany: in full sun the scan's red read as paint)
  const t = new THREE.DataTexture(d, n, n * 2, THREE.RGBAFormat, THREE.UnsignedByteType); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.userData.deep = deep; t.userData.bark = kind === 'birch' ? 6 : k; return t;
}
function barkCanvas(kind, r) { // the palms', drawn (they stand in only when the scanned ones don't come)
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  // what crosses an edge comes in again at the other: no seam up the trunk. A patch has one tone: its three channels move together
  const tone = (f, k, a) => `rgba(${f.map(v => Math.round(Math.min(255, v * k))).join(',')},${a})`, wrap = (x, y, a, b, f) => { for (const X of [x - 256, x, x + 256]) for (const Y of [y - 512, y, y + 512]) if (X + a > 0 && X - a < 256 && Y + b > 0 && Y - b < 512) f(X, Y); };
  const box = (x, y, w, h, fill) => { g.fillStyle = fill; wrap(x, y, w, h, (X, Y) => g.fillRect(X, Y, w, h)); }, ell = (x, y, a, b, fill) => { g.fillStyle = fill; wrap(x, y, a, b, (X, Y) => { g.beginPath(); g.ellipse(X, Y, a, b, 0, 0, Math.PI * 2); g.fill(); }); };
  const poly = (x, y, P, fill) => { g.fillStyle = fill; wrap(x, y, 60, 60, (X, Y) => { g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(X + P[i], Y + P[i + 1]); g.closePath(); g.fill(); }); };
  if (kind === 'fan') { // grey with leaf-scar rings
    g.fillStyle = '#7d756a'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 6 + r() * 6) { g.fillStyle = tone([55, 48, 40], 0.7 + r() * 0.6, 0.25 + r() * 0.35); g.fillRect(0, y, 256, 2 + r() * 3); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; g.fillRect(r() * 256, r() * 512, 2 + r() * 6, 1 + r() * 2); }
  } else { // the stubs of cut fronds in a diamond net: each a weathered grey-brown face, lit along its upper edges, dark and stringy under them
    g.fillStyle = '#3d3024'; g.fillRect(0, 0, 256, 512);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) { const x = i * 32 + (j % 2) * 16, y = j * 16 + 8, k = 0.8 + r() * 0.34, f = r() < 0.7 ? [132, 112, 88] : [146, 116, 82], d = (s, u = 0) => [0, -17 * s + u, 15 * s, u, 0, 15 * s + u, -15 * s, u];
      poly(x, y, d(1), tone([92, 74, 54], k, 1)); poly(x, y, d(0.8, -2.4), tone(f, k, 1)); poly(x, y, [0, -15, 12, -2.4, 8, -2.4, 0, -11, -8, -2.4, -12, -2.4], tone([196, 176, 146], k, 0.5)); poly(x, y, [-12, 1, 12, 1, 0, 13], 'rgba(42,30,20,0.34)');
      for (let q = 0; q < 7; q++) { const u = (r() - 0.5) * 16, l = 9 - Math.abs(u) * 0.8; box(x + u, y + 2, 1, Math.max(2, l + r() * 5), r() < 0.5 ? 'rgba(178,150,112,0.4)' : 'rgba(30,22,15,0.5)'); } }
    for (let i = 0; i < 700; i++) box(r() * 256, r() * 512, 1 + r() * 2, 1 + r() * 4, r() < 0.5 ? `rgba(30,22,15,${r() * 0.2})` : `rgba(226,210,182,${r() * 0.14})`);
  }
  return c;
}

// ---------------------------------------------------------------- geometry
// how far p is from the skin of a limb { pts, rads }, and which way out of it that is
function skinOf(p, w) { let best = 1e9, out = [0, 1, 0]; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]) / l2)), o = [p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t, p[2] - a[2] - e[2] * t], l = Math.hypot(...o), d = l - (w.rads[i] + (w.rads[i + 1] - w.rads[i]) * t); if (d < best) { best = d; out = l > 1e-6 ? o.map(v => v / l) : out; } } return [best, out]; }
class Builder {
  // wnd: how what's being built moves in the wind (aWnd, src/nature/vegetation.js): { ph: its limb's phase (0..1), at: where it starts,
  // f0: how far it swings there (m, in a strong wind), k: how much more a metre on, tip: a leaf card's flutter a metre from its foot, lp: its phase }
  constructor() { this.g = [0, 1].map(() => ({ p: [], n: [], u: [], c: [], w: [] })); this.wnd = null; } // 0 bark, 1 leaves
  tri(k, a, b, c, na, nb, nc, ua, ub, uc, ca, cb, cc) { const G = this.g[k]; G.p.push(...a, ...b, ...c); G.n.push(...na, ...nb, ...nc); G.u.push(...ua, ...ub, ...uc); G.c.push(...ca, ...cb, ...cc);
    const W = this.wnd; for (const v of [a, b, c]) if (!W) G.w.push(0, 0, 0, 1); else { const d = Math.hypot(v[0] - W.at[0], v[1] - W.at[1], v[2] - W.at[2]); G.w.push(W.ph, Math.min(1, W.f0 + W.k * d), k ? Math.min(1, d * W.tip) : 0, W.lp); } }
  // a tapered limb from p0 to p1 (radii r0, r1), n sides; bark uv: u round in metres, v along (texture 0.6 x 1.2 m)
  limb(p0, p1, r0, r1, n, v0 = 0, ao0 = 0.55, ao1 = 0.85) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1e-3, t = d.map(v => v / L);
    let a = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; let s = cross(t, a); s = norm(s); const b = cross(t, s); // (this way round the triangles face out: the other way every trunk was lit from its far side)
    const turns = this.turns || Math.max(1, Math.round(r0 * Math.PI * 2 / 0.6)); // whole repeats round it: no seam up its side
    const ring = (p, r) => Array.from({ length: n + 1 }, (_, i) => { const ang = i / n * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang); const nn = [s[0] * cs + b[0] * sn, s[1] * cs + b[1] * sn, s[2] * cs + b[2] * sn]; return [[p[0] + nn[0] * r, p[1] + nn[1] * r, p[2] + nn[2] * r], nn, i / n * turns]; });
    const tb = this.wood || [1, 1, 1], A = ring(p0, r0), B = ring(p1, r1), c0 = tb.map(k => k * ao0), c1 = tb.map(k => k * ao1), va = v0 / 1.2, vb = (v0 + L) / 1.2;
    for (let i = 0; i < n; i++) {
      this.tri(0, A[i][0], A[i + 1][0], B[i + 1][0], A[i][1], A[i + 1][1], B[i + 1][1], [A[i][2], va], [A[i + 1][2], va], [B[i + 1][2], vb], c0, c0, c1);
      this.tri(0, A[i][0], B[i + 1][0], B[i][0], A[i][1], B[i + 1][1], B[i][1], [A[i][2], va], [B[i + 1][2], vb], [B[i][2], vb], c0, c1, c1);
    }
    return v0 + L;
  }
  // a limb through points pts (radii rads, shade aos per point), n sides, as one tube: each ring turned on from the last,
  // so there are no seams where it bends. weld { pts, rads }: the limb it comes out of. Near that one's skin it swells toward it, most in the
  // crotch where the two are closest, and its shading turns into the parent's, so the joint is grown wood and not a pipe pushed into another
  tube(pts, rads, n, aos, v0 = 0, weld = null) {
    const m = pts.length, rings = [], turns = Math.max(1, Math.round(rads[0] * Math.PI * 2 / 0.6)); let s = null, v = v0;
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(m - 1, i + 1)], t = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      if (!s) s = norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      else { const d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; s = norm([s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d]); }
      const b = cross(t, s), p = pts[i], r = rads[i], ring = [];
      if (i > 0) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      for (let k = 0; k <= n; k++) { const ang = k / n * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang), nn = [s[0] * cs + b[0] * sn, s[1] * cs + b[1] * sn, s[2] * cs + b[2] * sn];
        ring.push([[p[0] + nn[0] * r, p[1] + nn[1] * r, p[2] + nn[2] * r], nn, k / n * turns]); }
      if (weld) { const K = Math.max(rads[0] * 1.25, 0.012); let any = false; for (const q of ring) { const [d, o] = skinOf(q[0], weld); if (d >= K) { q[3] = 1; continue; } any = true; const f = sstep(0, 1, 1 - Math.max(0, d) / K), up = d > 0 ? f * f : Math.max(0, 1 + d / (K * 0.35)); q[0] = add(q[0], q[1], rads[0] * 0.3 * up); q[1] = norm(mix3(q[1], o, f * 0.85)); q[3] = 1 - 0.16 * f; } if (!any && i > 1) weld = null; }
      const C = q => { const k = aos[i] * (q[3] ?? 1); return [k, k, k]; }; rings.push({ ring, v: v / 1.2, c: ring.map(C) });
    }
    for (let i = 0; i < m - 1; i++) { const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < n; k++) {
        this.tri(0, A.ring[k][0], A.ring[k + 1][0], B.ring[k + 1][0], A.ring[k][1], A.ring[k + 1][1], B.ring[k + 1][1], [A.ring[k][2], A.v], [A.ring[k + 1][2], A.v], [B.ring[k + 1][2], B.v], A.c[k], A.c[k + 1], B.c[k + 1]);
        this.tri(0, A.ring[k][0], B.ring[k + 1][0], B.ring[k][0], A.ring[k][1], B.ring[k + 1][1], B.ring[k][1], [A.ring[k][2], A.v], [B.ring[k + 1][2], B.v], [B.ring[k][2], B.v], A.c[k], B.c[k + 1], B.c[k]);
      } }
  }
  // a trunk isn't a pipe: its section is ridged (the ridges run down into the roots, deepest at the ground), a little lumpy and flat, with
  // the healed scars of lost limbs; it swells into the ground and goes on under it. Normals come from the shape. Its ridges' directions
  // go in this.feet, for the roots laid on the ground round it (src/nature/skirts.js)
  //   o: { flare (how much wider at the ground), flute (how deep the ridges are, as a part of the radius), scars }
  bole(pts, rads, n, aos, r, o) {
    const m = pts.length, L = [0]; for (let i = 1; i < m; i++) L.push(L[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1]))); const len = L[m - 1], r0 = rads[0];
    const seg = d => { let i = 0; while (i < m - 2 && L[i + 1] < d) i++; return [i, Math.max(0, Math.min(1, (d - L[i]) / Math.max(1e-6, L[i + 1] - L[i])))]; };
    const mid = d => { if (d <= 0) return add(pts[0], [0, 1, 0], d); if (d > len) return add(pts[m - 1], norm(sub(pts[m - 1], pts[m - 2])), d - len); const [i, t] = seg(d), a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], e = pts[Math.min(m - 1, i + 2)], t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t3)); };
    const lerpAt = (A, d) => { const [i, t] = seg(d); return A[i] + (A[i + 1] - A[i]) * t; };
    const ds = [-0.35, 0]; for (let d = 0.09, st = 0.1; d < len - 0.05; d += st) { ds.push(d); st = Math.min(Math.max(0.3, len * 0.05), st * 1.32); } ds.push(len); const rt = rads[m - 1], dome = [[0.35, 0.86], [0.62, 0.55], [0.75, 0.02]]; for (const [d] of dome) ds.push(len + d * rt);
    const nf = 4 + Math.floor(r() * 3), a0 = r() * TAU, ridges = Array.from({ length: nf }, (_, k) => [a0 + (k + (r() - 0.5) * 0.55) * TAU / nf, 0.65 + r() * 0.5]), ph = [r() * TAU, r() * TAU, r() * TAU];
    const scars = Array.from({ length: Math.round((o.scars || 0) * (0.6 + r() * 0.8)) }, () => [r() * TAU, 0.35 + r() * Math.max(0.2, len * 0.8 - 0.35), r0 * (0.24 + r() * 0.26)]);
    const ridge = a => { let s = 0; for (const [q, w] of ridges) { const c = Math.cos(a - q); if (c > 0) s = Math.max(s, w * c ** 7); } return s; };
    const R = (a, d) => { const e = Math.max(0, d), b = lerpAt(rads, e), low = Math.exp(-e / (0.22 + r0 * 0.7)), g = ridge(a); // (the flare is mostly in the ridges: between them the trunk goes straight down)
      let q = b * (1 + (o.flare - 1) * low * (0.35 + 0.9 * g) + o.flute * (0.3 + 0.9 * low) * (g - 0.35) + 0.045 * Math.sin(2 * a + ph[0] + e * 0.7) + 0.03 * Math.sin(3 * a + ph[1] - e * 1.1));
      for (const [sa, sd, ss] of scars) { let da = Math.abs(a - sa) % TAU; da = Math.min(da, TAU - da) * b; const k = (da * da + (e - sd) ** 2 * 0.6) / (ss * ss); if (k < 6) q += ss * (0.5 * Math.exp(-k) - 0.62 * Math.exp(-k * 5)); } // a rim with a hollow in it
      return q; };
    const turns = Math.max(1, Math.round(r0 * TAU / 0.6)), rows = []; let s = null;
    ds.forEach((d, i) => { const c = mid(d), t = norm(sub(mid(d + 0.05), mid(d - 0.05))), shut = i > ds.length - 4 ? dome[i - ds.length + 3][1] : 1; if (!s) s = norm(cross(t, [0, 0, 1])); else { const q = dot3(s, t); s = norm(sub(s, t.map(v => v * q))); }
      const b = cross(t, s), row = []; for (let k = 0; k <= n; k++) { const a = (k % n) / n * TAU, q = R(a, Math.min(d, len)) * shut, cs = Math.cos(a) * q, sn = Math.sin(a) * q; row.push([c[0] + s[0] * cs + b[0] * sn, c[1] + s[1] * cs + b[1] * sn, c[2] + s[2] * cs + b[2] * sn]); }
      if (i === 1 && this.feet) for (const [q, w] of ridges) this.feet.push([c[0], c[2], s[0] * Math.cos(q) + b[0] * Math.sin(q), s[2] * Math.cos(q) + b[2] * Math.sin(q), R(q, 0), w, Math.hypot(c[0], c[2])]);
      rows.push(row); });
    const nrm = (i, k) => { const a = rows[i][(k + 1) % n], b = rows[i][(k + n - 1) % n], c = rows[Math.min(rows.length - 1, i + 1)][k % n], d = rows[Math.max(0, i - 1)][k % n]; return norm(cross(sub(a, b), sub(c, d))); };
    const N = rows.map((_, i) => Array.from({ length: n + 1 }, (_, k) => nrm(i, k))), col = (i, k) => { const d = Math.max(0, ds[i]), v = lerpAt(aos, d) * (0.62 + 0.38 * Math.min(1, d / 0.35)) * (0.8 + 0.2 * Math.min(1, ridge(k / n * TAU) * 1.6)); return [v, v, v]; };
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n; k++) { const v0 = ds[i] / 1.2, v1 = ds[i + 1] / 1.2, u0 = k / n * turns, u1 = (k + 1) / n * turns, A = rows[i], B = rows[i + 1];
      this.tri(0, A[k], A[k + 1], B[k + 1], N[i][k], N[i][k + 1], N[i + 1][k + 1], [u0, v0], [u1, v0], [u1, v1], col(i, k), col(i, k + 1), col(i + 1, k + 1));
      this.tri(0, A[k], B[k + 1], B[k], N[i][k], N[i + 1][k + 1], N[i + 1][k], [u0, v0], [u1, v1], [u0, v1], col(i, k), col(i + 1, k + 1), col(i + 1, k)); }
  }
  // a leaf card centred on p: right axis r, up axis u (both scaled to the card's half size), crown centre cc for normals
  card(p, r, u, cc, ao, uv = [0, 0, 1, 1], bend = 0.65) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p[0] + r[0] * a + u[0] * b, p[1] + r[1] * a + u[1] * b, p[2] + r[2] * a + u[2] * b]);
    const fn = norm(cross(r, u)), nrm = v => { const o = norm([v[0] - cc[0], v[1] - cc[1], v[2] - cc[2]]); return norm([o[0] * bend + fn[0] * (1 - bend), o[1] * bend + fn[1] * (1 - bend) + 0.15, o[2] * bend + fn[2] * (1 - bend)]); };
    const R = this.crownR || 3, U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    const C = q.map(v => { const d = Math.hypot(v[0] - cc[0], (v[1] - cc[1]) * 1.3, v[2] - cc[2]) / R, top = Math.max(0, Math.min(1, (v[1] - cc[1]) / R * 0.5 + 0.5));
      const k = ao * (0.42 + 0.58 * Math.min(1, Math.max(0, (d - 0.25) / 0.75))) * (0.85 + 0.25 * top); return [k, k, k]; }); // deep in the crown it's dark; the sunny top and rim are bright
    this.tri(1, q[0], q[1], q[2], nrm(q[0]), nrm(q[1]), nrm(q[2]), U[0], U[1], U[2], C[0], C[1], C[2]);
    this.tri(1, q[0], q[2], q[3], nrm(q[0]), nrm(q[2]), nrm(q[3]), U[0], U[2], U[3], C[0], C[2], C[3]);
  }
  geometry(THREE) {
    const geo = new THREE.BufferGeometry(); let n = 0; for (const G of this.g) n += G.p.length / 3;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), W = new Uint8Array(n * 4); let o = 0;
    this.g.forEach((G, i) => { const c = G.p.length / 3; P.set(G.p, o * 3); N.set(G.n, o * 3); U.set(G.u, o * 2); C.set(G.c, o * 3); for (let q = 0; q < G.w.length; q++) W[o * 4 + q] = Math.round(G.w[q] * 255); geo.addGroup(o, c, i); o += c; });
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aWnd', new THREE.BufferAttribute(W, 4, true)); if (this.feet) geo.userData.feet = this.feet;
    geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function rotAround(v, axis, ang) { const c = Math.cos(ang), s = Math.sin(ang), d = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2], x = cross(axis, v); return [v[0] * c + x[0] * s + axis[0] * d * (1 - c), v[1] * c + x[1] * s + axis[1] * d * (1 - c), v[2] * c + x[2] * s + axis[2] * d * (1 - c)]; }
function perp(d) { const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; return norm(cross(d, a)); }

// ---- broadleaf trees: a trunk that forks into limbs, limbs into branches, twig cards at the ends
function cypress(B, r, H) {
  B.limb([0, -0.3, 0], [0, H * 0.95, 0], 0.18, 0.04, 6, 0, 0.5, 0.7);
  const cc = [0, H * 0.5, 0];
  for (let y = 0.6; y < H; y += 0.35) {
    const t = y / H, R = 0.95 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - Math.pow(t, 3)) + 0.12;
    for (let k = 0; k < 5; k++) { const a = r() * Math.PI * 2, out = [Math.cos(a), 0, Math.sin(a)], p = [out[0] * R * 0.7, y, out[2] * R * 0.7], rt = norm(cross([0, 1, 0], out)), s = 0.75 + r() * 0.3; B.wnd = { ph: (k * 0.2 + y * 0.13) % 0.98, f0: 0.01, k: 0.02, at: [0, y, 0], tip: 0.35, lp: r() * 0.98 };
      B.card(p, rt.map(v => v * s * 0.5), [0, s * 0.7, 0], cc, 0.85 + r() * 0.15, [0, 0, 1, 1], 0.8); }
  }
}
// pines: a straight trunk bare low down, whorls of branches above (longest low, shorter toward the top: a young pine's
// cone; an old Jeffrey's crown rounds off and opens), each lined and tipped with tufts of needles held out of the crown
//   o: { height, r0 (trunk radius at the foot), clear (bare share of the trunk), whorl (m between whorls), spread (m, the
//        longest branch), rise (how the branch ends turn up), sag (how the low ones droop), round, tufts (cards a spot) }
function pine(B, r, o) {
  const H = o.height, cc = [0, H * 0.65, 0];
  B.feet = []; B.wnd = { ph: 0, f0: 0, k: 0, at: [0, 0, 0], tip: 0, lp: 0 }; B.bole([[0, 0, 0], [(r() - 0.5) * 0.3, H * 0.33, (r() - 0.5) * 0.3], [(r() - 0.5) * 0.3, H * 0.66, (r() - 0.5) * 0.3], [0, H, 0]], [o.r0, o.r0 * 0.74, o.r0 * 0.46, 0.04], 12, [0.6, 0.72, 0.8, 0.85], r, { flare: 1.35, flute: 0.06, scars: 6 });
  for (let y = H * o.clear; y < H * 0.97; y += o.whorl * (0.8 + r() * 0.4)) {
    const t = (y - H * o.clear) / (H * (1 - o.clear)), n = 3 + Math.floor(r() * 3);
    const L = o.spread * (o.round ? Math.sin((1 - t) * Math.PI * 0.55 + 0.4) : 1 - t * 0.9) * (0.7 + r() * 0.5) + 0.3;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 1.3, d = norm([Math.cos(a), o.rise * t + (r() - 0.5) * 0.25 - (1 - t) * o.sag, Math.sin(a)]), p0 = [0, y, 0];
      const mid = add(add(p0, d, L * 0.55), [0, -o.sag * L * 0.1, 0]), end = add(mid, norm(add(d, [0, o.rise, 0])), L * 0.45); // down a little, then up at the end
      B.wnd = { ph: (k * 0.31 + y * 0.17) % 0.98, f0: 0, k: 0.035, at: p0, tip: 0, lp: 0 }; B.limb(p0, mid, 0.03 + o.r0 * 0.3 * (1 - t), 0.03, 4, 0, 0.6, 0.75); B.limb(mid, end, 0.03, 0.012, 3, 0, 0.75, 0.85);
      for (const q of [add(p0, d, L * 0.35), mid, add(mid, norm(add(d, [0, o.rise, 0])), L * 0.25), end]) for (let c = 0; c < o.tufts; c++) {
        const out = norm([q[0] + (r() - 0.5) * 0.8, (r() - 0.3) * 0.6, q[2] + (r() - 0.5) * 0.8]), rt = norm(cross([0, 1, 0], out)), s2 = (0.9 + r() * 0.5) * o.tuft;
        const pp = add(q, [(r() - 0.5) * 0.5, (r() - 0.2) * 0.4, (r() - 0.5) * 0.5]); B.wnd = { ...B.wnd, tip: 0.12, lp: r() * 0.98 };
        B.card(pp, rt.map(v => v * s2 * 0.5), norm(add([0, 1, 0], out, 0.5)).map(v => v * s2 * 0.45), cc, 0.85 + r() * 0.15, [0, 0, 1, 1], 0.7);
      }
    }
  }
  B.wnd = null; // the leader: a last tuft at the top
  for (let c = 0; c < 4; c++) { const a = c * 1.6, out = [Math.cos(a), 0.2, Math.sin(a)], rt = norm(cross([0, 1, 0], out)); B.card([out[0] * 0.3, H * 0.97, out[2] * 0.3], rt.map(v => v * o.tuft * 0.5), [0, o.tuft * 0.5, 0], cc, 0.95, [0, 0, 1, 1], 0.7); }
}
// palms: a trunk that leans and curves back toward the sky, a crown of fronds. fan: Washingtonia robusta (tall, thin, a
// flared foot, often leaning; trimmed ones keep a 'boot' of cut leaf bases under the crown, untrimmed ones a skirt of dead
// fronds); date: Phoenix canariensis (thick, diamond-patterned, a huge ball of arching fronds); queen: Syagrus (a slender
// ringed grey trunk, soft feathery fronds that arch and hang)
//   o: { kind, height (trunk length), r0, r1 (radius at foot, at top), fronds, lean (radians from vertical at the foot),
//        curve (0: a straight lean .. 1: upright again at the top), skirt (m of dead fronds), boot (m of leaf bases), frond (size) }
function palm(B, r, o) {
  const H = o.height, az = r() * Math.PI * 2, lean = o.lean || 0, curve = o.curve || 0, segs = Math.max(6, Math.ceil(H / 1.1));
  const wob = [(r() - 0.5) * 0.05, (r() - 0.5) * 0.05, r() * 6]; // trunks are never quite true
  let p = [0, 0, 0], v = 0, d = [0, 1, 0]; const turns = Math.max(1, Math.round(o.r0 * Math.PI * 2 / 0.6));
  const flare = o.kind === 'date' ? 1.25 : o.kind === 'queen' ? 1.3 : 1.7; // the swollen foot (Washingtonia's is wide)
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs, tm = (t0 + t1) / 2, a = lean * (1 - curve * Math.pow(tm, 1.3));
    d = norm([Math.sin(a) * Math.cos(az) + wob[0] * Math.sin(tm * 6 + wob[2]), Math.cos(a), Math.sin(a) * Math.sin(az) + wob[1] * Math.cos(tm * 5 + wob[2])]);
    const L = s === 0 ? Math.min(0.7, H / segs) : (H - Math.min(0.7, H / segs)) / (segs - 1), q = add(p, d, L);
    const rad = t => { const base = o.r0 + (o.r1 - o.r0) * t; return base * (1 + (flare - 1) * Math.exp(-t * H / 0.55)); };
    const boot = o.boot && (H - (s + 1) * (H / segs)) < o.boot; // the top stretch: leaf bases left by trimming
    B.turns = turns; v = B.limb(p, q, rad(t0) * (boot ? 1.35 : 1), rad(t1) * (boot ? 1.4 : 1), o.kind === 'fan' ? 9 : 10, v, s === 0 ? 0.5 : boot ? 0.62 : 0.82, boot ? 0.66 : 0.9); B.turns = 0;
    if (boot) for (let k = 0; k < 7; k++) { const ang = k / 7 * Math.PI * 2 + s * 0.9, out = [Math.cos(ang), 0.55, Math.sin(ang)], b0 = add(p, out, rad(t1) * 1.1); B.limb(b0, add(b0, norm(out), 0.28 + r() * 0.12), 0.07, 0.04, 3, 0, 0.55, 0.65); } // cut petiole stubs
    p = q;
  }
  const top = p, up = norm(add(d, [0, 1, 0])), e1 = perp(up), e2 = cross(up, e1), cc = add(top, up, 0.3);
  const dirAt = (az2, el) => norm(add(add(e1.map(x => x * Math.cos(az2) * Math.cos(el)), e2.map(x => x * Math.sin(az2) * Math.cos(el))), up.map(x => x * Math.sin(el))));
  if (o.kind === 'date') B.limb(add(top, up, -0.7), add(top, up, 0.5), o.r1 * 1.2, o.r1 * 0.5, 10, v, 0.8, 0.9); // the 'pineapple' of leaf bases
  if (o.kind === 'queen') B.limb(add(top, up, -1.2), add(top, up, 0.4), o.r1 * 0.95, o.r1 * 0.55, 8, v, 0.85, 0.95); // the smooth green crownshaft
  const n = o.fronds, F0 = o.frond || 1;
  for (let k = 0; k < n; k++) {
    const age = k / n, azk = k * 2.39996 + r() * 0.3; // golden-angle spiral; young fronds point up, old ones droop
    const el = o.kind === 'fan' ? 1.2 - age * 1.75 + (r() - 0.5) * 0.25 : o.kind === 'queen' ? 0.95 - age * 1.2 + (r() - 0.5) * 0.25 : 1.0 - age * 1.45 + (r() - 0.5) * 0.2;
    const dir = dirAt(azk, el), aoF = 0.98 - age * 0.18; // inner and old fronds are a little darker
    if (o.kind === 'fan') {
      const pet = (1.5 + r() * 0.6) * F0, base = add(top, dir, 0.2), hb = add(base, dir, pet); B.limb(base, hb, 0.06, 0.035, 3, 0, 0.75, 0.85);
      // the fan, folded a little along its middle: two quads spanning the leaf canvas, tipped down as it ages
      const rt = norm(cross([0, 1, 0], dir).some(Math.abs) ? cross([0, 1, 0], dir) : [1, 0, 0]), upv = norm(cross(dir, rt)), F = (1.55 + r() * 0.4) * F0;
      const fd = norm(add(dir, [0, -0.25 - age * 0.5, 0]));
      const fold = (side, uv) => { const w = norm(add(rt, upv, 0.35 * side)).map(x => x * F * 0.25); B.card(add(add(hb, fd, F * 0.5), w, side), w, fd.map(x => x * F * 0.5), cc, aoF, uv, 0.5); };
      fold(-1, [0, 0, 0.5, 1]); fold(1, [0.5, 0, 1, 1]);
    } else {
      // an arching frond: a strip that rises then droops, leaflets on the texture. Queen palm leaflets stand in several
      // planes (plumose): two pairs of wings, one up, one down
      const queen = o.kind === 'queen', L = (queen ? 3.6 + r() * 0.9 : 4.6 + r() * 1.0) * F0, segN = queen ? 7 : 6, droop = queen ? 0.75 : 0.42;
      const hd = [dir[0], 0, dir[2]], rt = norm(cross([0, 1, 0], hd).some(Math.abs) ? cross([0, 1, 0], hd) : [1, 0, 0]); let q = add(top, dir, 0.3), dd = dir;
      for (let s = 0; s < segN; s++) {
        const nd = norm(add(dd, [0, -droop * (s + 1) / segN * (0.7 + age * 0.6), 0])), q2 = add(q, nd, L / segN), w = (queen ? 0.5 : 0.42) * Math.sin(Math.min(1, (s + 0.5) / segN * 1.15) * Math.PI * 0.9) + 0.06, mid = add(q, nd, L / segN * 0.5);
        const v0 = s / segN, v1 = (s + 1) / segN, upn = norm(cross(nd, rt));
        for (const tilt of queen ? [0.45, -0.55] : [0.35]) for (const side of [-1, 1]) {
          const wing = norm(add(rt.map(x => x * side), upn, tilt)), a = q, b = q2, c = add(q2, wing, w), dq = add(q, wing, w);
          const u0 = 0.5, u1 = side < 0 ? 0 : 1, nn = norm(add(upn, norm([mid[0] - cc[0], mid[1] - cc[1], mid[2] - cc[2]]), 0.8)), k0 = 0.9 * aoF, k1 = 0.95 * aoF;
          B.tri(1, a, b, c, nn, nn, nn, [u0, v0], [u0, v1], [u1, v1], [k0, k0, k0], [k1, k1, k1], [k1, k1, k1]);
          B.tri(1, a, c, dq, nn, nn, nn, [u0, v0], [u1, v1], [u1, v0], [k0, k0, k0], [k1, k1, k1], [k0, k0, k0]);
        }
        q = q2; dd = nd;
      }
    }
  }
  if (o.skirt) { // a skirt of dead fronds hanging down the trunk under the crown, thatched in two rows
    for (let row = 0; row < 2; row++) for (let k = 0; k < 20; k++) {
      const az2 = k / 20 * Math.PI * 2 + row * 0.16 + r() * 0.2, out = add(e1.map(x => x * Math.cos(az2)), e2.map(x => x * Math.sin(az2))), L = o.skirt * (0.6 + r() * 0.5) * (row ? 0.75 : 1);
      const y0 = -0.25 - r() * 0.35 - row * o.skirt * 0.35, p0 = add(add(top, up, y0), out, o.r1 * 1.1 + 0.2 + row * 0.08), rt = norm(cross(up, out));
      B.card(add(p0, up, -L * 0.5), rt.map(x => x * (0.5 + r() * 0.15)), add(up.map(x => x * L * 0.5), out, 0.12 + row * 0.05), add(top, up, -L * 0.6), 0.7 - row * 0.08, [0, 0, 1, 1], 0.4);
    }
  }
}

// ---------------------------------------------------------------- the species
// ---------------------------------------------------------------- street and yard trees, limb by limb
// The broadleaf trees Poway is planted with (olive, coast live oak, scrub oak, citrus, avocado, a young street tree, jacaranda,
// California pepper, blue gum, western sycamore) are grown limb by limb down to the twigs: a trunk (or several),
// scaffold limbs, branches, branchlets and twigs, each reaching for the skin of a lobed crown envelope (so no two
// crowns are the same shape) and stopping there. The twigs carry sprays: small cards, each one sprig with real-size
// leaves cut from the scanned leaf sheets (or compound leaves built from their leaflets), 512 px a sprig, every leaf
// its own shape with gaps between, so the limbs show through the crown. As many sprays as cover the crown's skin
// (`cover` layers), ~1-2.6k a tree, and ~4-9k bark triangles.
const TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = x => Math.max(0, Math.min(1, x)), sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const GROWN = new Set(['olive', 'oak', 'scruboak', 'citrus', 'avocado', 'slender', 'jacaranda', 'pepper', 'eucalyptus', 'sycamore', 'willow', 'arroyo', 'birch', 'crape', 'sapling', 'chapbig', 'chap', 'bottlebrush']); // grown here, not loaded as scans

// the crown's envelope: an ellipsoid (its upper and lower halves of their own height) with a few lobes
function envelope(r, E) {
  const c = E.c, rx = E.rx, rz = E.rx * (E.rz || (0.88 + r() * 0.24)), ru = E.ru, rl = E.rl;
  const lobes = Array.from({ length: 6 }, () => { const a = r() * TAU; return [norm([Math.cos(a), r() * 1.4 - 0.5, Math.sin(a)]), (r() - 0.4) * (E.lump ?? 0.35)]; });
  const lump = v => { let s = 0; for (const [l, a] of lobes) { const d = Math.max(0, dot3(v, l)); s += a * d * d * d; } return s; };
  const inside = q => {
    const x = q[0] - c[0], y = q[1] - c[1], z = q[2] - c[2], e = Math.sqrt((x / rx) ** 2 + (y / (y >= 0 ? ru : rl)) ** 2 + (z / rz) ** 2), l = Math.hypot(x, y, z);
    if (E.clip) { const t = (y + rl) / (ru + rl), a = Math.hypot(x, z) / rx; return t > 0 && t < 1 && (E.clip === 'cone' ? a <= Math.min(1, 0.7 + t * 2.4) * Math.pow(1 - t, 0.6) : Math.pow(Math.abs(x / rx), 7) + Math.pow(Math.abs(z / rz), 7) + Math.pow(Math.abs(t * 2 - 1), 7) <= 1); }
    if (E.flat != null && y > E.flat * ru) return false;
    return l < 1e-6 || e <= 1 + lump([x / l, y / l, z / l]);
  };
  // how far along d from p before the ray leaves the crown, having been in it; null if it never gets in
  const dist = (p, d, max) => {
    let was = false; const st = 0.15;
    for (let t = 0; t <= max; t += st) {
      if (inside(add(p, d, t))) { was = true; continue; }
      if (!was) continue;
      let a = t - st, b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (inside(add(p, d, m))) a = m; else b = m; } return a;
    }
    return was ? max : null;
  };
  const half = (a, b, cc) => 4 * Math.PI * (((a * b) ** 1.6 + (a * cc) ** 1.6 + (b * cc) ** 1.6) / 3) ** (1 / 1.6) / 2; // Knud Thomsen
  return { inside, dist, area: half(rx, ru, rz) + half(rx, rl, rz) };
}

// a smooth noise in the tree's space (0..1), for the gaps between a crown's clumps
function noise3(seed) { const h = (x, y, z) => { let q = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ seed; q = Math.imul(q ^ q >>> 13, 1103515245); return ((q ^ q >>> 16) >>> 0) / 4294967296; };
  return p => { const i = p.map(Math.floor), f = p.map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); }); let s = 0; for (let q = 0; q < 8; q++) { const a = q & 1, b = q >> 1 & 1, c = q >> 2; s += h(i[0] + a, i[1] + b, i[2] + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); } return s; }; }
// the bark and sprays of one tree into Builder B. P: { stems, lv: [trunk, limbs, ...], env, spray, cells, bend, flute, scars, snags, gaps, limber, floor }
//   flute, scars: the trunk's (Builder.bole); snags: dead bare limbs left on it; gaps: how much of the crown is sky between its clumps
//   (0..0.5); limber: how much its limbs give in the wind (1: an oak's); floor: hanging twigs stop that high over the ground
function crown(B, r, P, detail = 1) {
  const E = envelope(r, P.env), LV = P.lv, last = LV.length - 1, limbs = [], carriers = [];
  const outward = q => { const h = Math.hypot(q[0], q[2]); return h < 1e-3 ? [0, 0, 0] : [q[0] / h, 0, q[2] / h]; };
  const STIFF = [0, 0.016, 0.04, 0.085, 0.13].map(k => k * (P.limber ?? 1)); // m a limb of each order gives a metre of its length, in a strong wind
  const grow = (lv, p, d, len, rad, ph = 0, f0 = 0, pr = 0, weld = null) => { // pr: how thick its parent is there (0: it carries its parent on)
    const L = LV[lv], pts = [p], clip = lv >= 1 && L.clip !== false; let q = p, dir = d, wasIn = E.inside(p);
    for (let s = 1; s <= L.segs; s++) {
      const f = s / L.segs, o = outward(q);
      dir = norm([dir[0] + (r() - 0.5) * L.wig + o[0] * (L.out || 0), dir[1] + (L.up || 0) - (L.grav || 0) * f + (r() - 0.5) * L.wig * 0.5, dir[2] + (r() - 0.5) * L.wig + o[2] * (L.out || 0)]);
      let q2 = add(q, dir, len / L.segs);
      if (clip) { // a limb that wanders out through the crown's skin stops there
        const inn = E.inside(q2);
        if (wasIn && !inn) { let a = 0, b = 1; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (E.inside(mix3(q, q2, m))) a = m; else b = m; } q2 = mix3(q, q2, a); if (a > 0.05) pts.push(q2); break; }
        if (inn) wasIn = true;
      }
      if (P.floor && lv > 1 && q2[1] < P.floor * (0.7 + (limbs.length * 0.618 % 1) * 0.9)) break;
      q = q2; pts.push(q);
    }
    const segs = pts.length - 1; if (segs < 1) return;
    len = 0; for (let s = 0; s < segs; s++) len += Math.hypot(...sub(pts[s + 1], pts[s]));
    const rTip = Math.max(0.005, rad * L.taper), radAt = t => rad + (rTip - rad) * t;
    const st = STIFF[Math.min(4, lv)], rs = pts.map((_, s) => radAt(s / segs)); let ps = pts;
    if (lv && pr && rad > 0.02) { // the collar: thickest where it comes out of its parent's side
      const l1 = Math.hypot(...sub(pts[1], pts[0])), k = Math.min(1, l1 * 0.92 / (pr * 2.1)), at = (rad > 0.045 ? [0.6, 0.9, 1.15, 1.45, 1.85, 2.4] : [0.75, 1.3, 2.1]).map(x => mix3(pts[0], pts[1], x * pr * k / l1)), k2 = rad / Math.max(rad, pr * 0.5); ps = [pts[0], ...at, ...pts.slice(1)]; rs.splice(0, 1, rad * 0.9, ...(rad > 0.045 ? [1.0, 1.04, 1.06 + 0.04 * k2, 1.05, 1.02, 1.0] : [1.06 + 0.1 * k2, 1.06, 1.0]).map(x => rad * x)); }
    const self = { pts: ps.slice(), rads: rs.slice() }; limbs.push([ps, rs, L.sides, lv, ph, f0, st, rad > 0.018 ? weld : null]);
    if (L.spray) carriers.push({ pts, len, from: L.spray0 ?? 0.2, tip: lv === last, ph, f0, st });
    if (lv === last) return;
    const K = LV[lv + 1], n = L.kids + (r() < (L.kj ?? 0.5) ? 1 : 0); let az = r() * TAU;
    for (let k = 0; k < n; k++) {
      const lead = k === 0 && L.lead !== false; // the first carries the limb on, near its own line (a crown fills from the middle)
      const t = lead ? 0.995 : Math.min(0.995, L.s0 + (L.s1 - L.s0) * (n === 1 ? 0.5 : k / (n - 1)) + (r() - 0.5) * 0.6 * (L.s1 - L.s0) / n);
      const f = t * segs, i = Math.min(segs - 1, Math.floor(f)), pos = mix3(pts[i], pts[i + 1], f - i), pd = norm(sub(pts[i + 1], pts[i]));
      az += lv === 0 && n > 2 && n < 8 ? TAU / (n - 1) + (r() - 0.5) * 0.8 : 2.39996 + (r() - 0.5) * 0.7; // (a trunk's few limbs share the circle out evenly)
      let cd = rotAround(rotAround(pd, perp(pd), L.spread * (lead ? 0.3 : 0.75 + r() * 0.5)), pd, az);
      const o = outward(pos); cd = norm([cd[0] + o[0] * (L.outK || 0), cd[1] + (L.upK || 0), cd[2] + o[2] * (L.outK || 0)]);
      let cl = (K.len ?? len * L.ratio) * (0.7 + r() * 0.6) * (1 - (L.short || 0) * t);
      if (K.clip !== false) { const ed = E.dist(pos, cd, cl * 1.6); cl = ed != null ? Math.min(cl * 1.3, ed * (0.82 + r() * 0.22)) : cl * 0.4; }
      if (cl < (K.minLen ?? 0.15)) continue;
      grow(lv + 1, pos, cd, cl, Math.max(0.006, radAt(t) * (lead ? Math.max(L.rr, lv ? 0.8 : 0.94) : L.rr) * (0.85 + r() * (lead ? 0.15 : 0.3))), lv ? ph : (limbs.length * 0.618034) % 0.98, f0 + st * len * t, lead ? 0 : radAt(t), lead ? null : self); // (all that grows on a main limb swings with it)
    }
  };
  const st = P.stems || { n: 1, lean: 0 }; let az0 = r() * TAU;
  for (let s = 0; s < st.n; s++) {
    const lean = st.n > 1 ? st.lean * (0.6 + r() * 0.8) : st.lean, a = az0 + s * TAU / st.n + (r() - 0.5) * 0.8;
    const d = norm([Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)]), base = st.n > 1 ? [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12] : [0, 0, 0];
    grow(0, base, d, LV[0].len * (st.n > 1 ? 0.8 + r() * 0.4 : 1), LV[0].r0 / Math.sqrt(st.n) * (st.n > 1 ? 1.25 : 1));
  }
  // the sprays: enough to cover the crown's skin `cover` times over (each card is about half leaf), along the carriers
  const S0 = P.spray.len / Math.sqrt(Math.max(0.3, detail)), W0 = S0 * 0.5, tips = carriers.filter(c => c.tip).length;
  const gaps = P.gaps ?? 0, gn = noise3(Math.floor(r() * 1e9)), gf = 2.6 / P.env.rx, want = Math.min(2600 * detail, (P.spray.cover ?? 1) * E.area / (S0 * W0 * 0.5)) / (1 - gaps * 0.7), Ltot = carriers.reduce((s, c) => s + c.len * (1 - c.from), 0);
  const gap = Math.max(S0 * (P.spray.gapMin ?? 0.12), Ltot / Math.max(1, want - tips)), sprays = []; // (no closer than that: too few twigs for the cover and sprays piled up into blobs)
  for (const c of carriers) {
    const pts = c.pts, segs = pts.length - 1, n = Math.floor(c.len * (1 - c.from) / gap + r()); let az = r() * TAU;
    for (let k = 0; k <= n; k++) {
      const tip = k === n; if (tip && !c.tip) break;
      const t = tip ? 1 : c.from + (1 - c.from) * (k + r() * 0.8) / Math.max(1, n), f = Math.min(segs - 1e-6, t * segs), i = Math.floor(f);
      const pos = mix3(pts[i], pts[i + 1], f - i), pd = norm(sub(pts[i + 1], pts[i])), S = S0 * (0.8 + r() * 0.4); if (gaps && gn(pos.map(v => v * gf)) < gaps + 0.12 * (r() - 0.5)) { az += 2.4; continue; } // sky
      let a = pd; if (!tip) { az += 2.39996 + (r() - 0.5) * 0.8; a = rotAround(rotAround(pd, perp(pd), P.spray.ang * (0.7 + r() * 0.6)), pd, az); }
      a = norm([a[0], a[1] - P.spray.droop * (0.6 + r() * 0.8), a[2]]);
      const o = outward(pos), want2 = norm([o[0], P.spray.face, o[2]]);
      let nn = sub(want2, a.map(x => x * dot3(want2, a))); nn = Math.hypot(...nn) < 1e-3 ? perp(a) : norm(nn); nn = rotAround(nn, a, (r() - 0.5) * 1.3);
      const cells = P.cells || [0, 1, 2, 3, 4, 5, 6, 7], k2 = 0.84 + r() * 0.3, w = (r() - 0.5) * 0.12;
      sprays.push({ ph: c.ph, f: c.f0 + c.st * c.len * t, p: pos, a, n: nn, S, W: S * 0.5, cell: cells[Math.floor(r() * cells.length)], tint: [k2 * (1 + w), k2, k2 * (1 - w * 1.5)] });
    }
  }
  // the heart of it: big shaded sprigs well inside, each across the way in, so a dense crown is closed where you'd look through it and lacy only at its rim
  if (P.core && detail >= 0.5) for (let k = 0, n = Math.round(P.core * 90 * Math.sqrt(detail)); k < n; k++) { const v = norm([r() - 0.5, (r() - 0.42) * 0.9, r() - 0.5]), ed = E.dist(P.env.c, v, P.env.rx * 2.2); if (ed == null) continue; const o = norm(add(v, [r() - 0.5, r() - 0.5, r() - 0.5], 0.7)), S = S0 * (1.5 + r() * 0.7), a = rotAround(perp(o), o, r() * TAU), p = add(add(P.env.c, v, ed * (0.38 + 0.34 * r())), a, -S / 2), c = 0.62 + r() * 0.16, cells = P.cells || [0, 1, 2, 3, 4, 5, 6, 7]; if (P.floor && p[1] < P.floor * 1.2) continue; sprays.push({ ph: 0.2, f: 0.02, p, a, n: o, S, W: S * 0.62, cell: cells[Math.floor(r() * cells.length)], tint: [c, c, c * 0.96] }); }
  // the crown's middle and reach: deep in it the light is dim, the sunny top and rim are bright
  let cx = 0, cy = 0, cz = 0; for (const s of sprays) { cx += s.p[0] + s.a[0] * s.S / 2; cy += s.p[1] + s.a[1] * s.S / 2; cz += s.p[2] + s.a[2] * s.S / 2; }
  const ns = Math.max(1, sprays.length); cx /= ns; cy /= ns; cz /= ns;
  let mx = 0.5, my = 0.5, mz = 0.5; for (const s of sprays) { mx = Math.max(mx, Math.abs(s.p[0] - cx)); my = Math.max(my, Math.abs(s.p[1] - cy)); mz = Math.max(mz, Math.abs(s.p[2] - cz)); }
  const depth = q => Math.hypot((q[0] - cx) / mx, (q[1] - cy) / my, (q[2] - cz) / mz);
  const aoLeaf = q => { const d = depth(q), top = clamp01((q[1] - cy) / my * 0.5 + 0.5); return (0.27 + 0.73 * sstep(0.25, 1.0, d)) * (0.72 + 0.34 * top); }; // (leaves pass light on to the ones behind: the heart of a crown is dim, never black)
  const aoBark = q => { const d = depth(q); return d > 1.05 ? 1.0 : 0.36 + 0.64 * sstep(0.1, 1.05, d); };
  B.feet = B.feet || [];
  for (const [pts, rads, sides, lv, ph, f0, k, weld] of limbs) if (sides >= 3 && (detail >= 0.7 || rads[rads.length - 1] > 0.012)) { B.wnd = { ph, f0, k, at: pts[0], tip: 0, lp: 0 };
    if (lv === 0) B.bole(pts, rads, Math.max(sides, detail >= 1 ? (rads[0] > 0.22 ? 22 : 14) : 9), pts.map(aoBark), r, { flare: 1 + ((LV[0].flare || 1.2) - 1) * 1.7, flute: P.flute ?? 0.12, scars: P.scars ?? 2 }); else { const m = pts.length - 1, w = rads[m]; if (w > 0.014) { const d = norm(sub(pts[m], pts[m - 1])); pts.push(add(pts[m], d, w * 0.6), add(pts[m], d, w * 0.75)); rads.push(w * 0.7, 0.001); } B.tube(pts, rads, detail >= 1 && rads[0] > 0.09 ? Math.max(sides, 10) : sides, pts.map(aoBark), 0, weld); } } // (a limb that ends thick, healed over: no open pipe)
  // dead limbs the tree has shaded out: bare, grey, forking once or twice, still on the trunk and the big limbs' undersides
  for (let q = 0; q < (P.snags || 0); q++) {
    const low = limbs.filter(l => l[3] <= 1), [pts, rads, , lv, ph, f0, k] = low[Math.floor(r() * low.length)], t = lv ? 0.25 + r() * 0.5 : 0.5 + r() * 0.45, f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), at = mix3(pts[i], pts[i + 1], f - i), rad = rads[i] * (0.1 + r() * 0.12), a = r() * TAU;
    const twig = (p0, d, l, r1, n) => { const P0 = [p0]; let q2 = p0, dd = d; for (let s = 0; s < 4; s++) { dd = norm([dd[0] + (r() - 0.5) * 0.5, dd[1] + (r() - 0.55) * 0.4, dd[2] + (r() - 0.5) * 0.5]); q2 = add(q2, dd, l / 4); P0.push(q2); }
      B.wnd = { ph, f0: f0 + k * t * 3, k: 0.02, at: p0, tip: 0, lp: 0 }; B.wood = [1.12, 1.1, 1.08]; B.tube(P0, P0.map((_, s) => Math.max(0.004, r1 * (1 - s * 0.21))), 4, P0.map(aoBark)); B.wood = null;
      if (n) for (let c = 0; c < n; c++) twig(P0[1 + c % 3], norm(add(dd, [r() - 0.5, r() - 0.4, r() - 0.5], 1.6)), l * (0.35 + r() * 0.25), r1 * 0.5, 0); };
    twig(at, norm([Math.cos(a), (r() - 0.45) * 0.7, Math.sin(a)]), 0.6 + r() * 1.3, Math.max(0.012, rad), 2 + Math.floor(r() * 2));
  }
  const bend = P.bend ?? 0.45, cc = [cx, cy - my * 0.25, cz], C = B.sprayCells;
  for (const s of sprays) {
    const side = norm(cross(s.a, s.n)), hw = s.W / 2, tipP = add(s.p, s.a, s.S);
    const b0 = add(s.p, side, -hw), b1 = add(s.p, side, hw), t1 = add(tipP, side, hw), t0 = add(tipP, side, -hw);
    const o = norm(sub(add(s.p, s.a, s.S / 2), cc)), nf = dot3(s.n, o) < 0 ? s.n.map(x => -x) : s.n;
    // each sprig folded a little along its stem and hanging a little at the tip: two halves that catch the light apart, never one flat card
    const nb = k => norm([nf[0] * (1 - bend) + o[0] * bend + side[0] * k * 0.42, nf[1] * (1 - bend) + o[1] * bend + side[1] * k * 0.42 + 0.1, nf[2] * (1 - bend) + o[2] * bend + side[2] * k * 0.42]);
    const nL = nb(-1), nR = nb(1), aB = aoLeaf(s.p), aT = aoLeaf(tipP), cB = s.tint.map(x => x * aB), cT = s.tint.map(x => x * aT);
    const [u0, v0, u1, v1] = C[s.cell]; B.wnd = { ph: s.ph, f0: s.f, k: 0.04, at: s.p, tip: 1 / s.S, lp: (s.cell * 0.37 + s.ph * 5 + s.p[0] * 0.7) % 1 * 0.96 + 0.01 }; if (B.wnd.lp < 0.01) B.wnd.lp += 0.96;
    if (detail < 0.7 || P.plain) { B.tri(1, b0, b1, t1, nL, nR, nR, [u0, v0], [u1, v0], [u1, v1], cB, cB, cT); B.tri(1, b0, t1, t0, nL, nR, nL, [u0, v0], [u1, v1], [u0, v1], cB, cT, cT); continue; }
    const dip = hw * 0.42, um = (u0 + u1) / 2, m0 = add(s.p, nf, -dip * 0.5), mT = add(add(tipP, nf, -dip), [0, -1, 0], s.S * 0.05), nM = nb(0), e0 = add(b0, nf, dip * 0.3), e1 = add(b1, nf, dip * 0.3), f0 = add(t0, nf, dip * 0.45), f1 = add(t1, nf, dip * 0.45);
    B.tri(1, e0, m0, mT, nL, nM, nM, [u0, v0], [um, v0], [um, v1], cB, cB, cT); B.tri(1, e0, mT, f0, nL, nM, nL, [u0, v0], [um, v1], [u0, v1], cB, cT, cT);
    B.tri(1, m0, e1, f1, nM, nR, nR, [um, v0], [u1, v0], [u1, v1], cB, cB, cT); B.tri(1, m0, f1, mT, nM, nR, nM, [um, v0], [u1, v1], [um, v1], cB, cT, cT);
  }
  B.wnd = null; if (P.after) P.after(B, r);
  const byLv = LV.map((_, k) => limbs.filter(l => l[3] === k).length);
  return { sprays: sprays.length, limbs: limbs.length, byLv, carriers: carriers.length };
}

// tones of a leaf sheet for one species (brightness, saturation, hue: SoCal leaves are dusty), and a few dry ones
function sheetTones(sheet, t = {}) {
  const W = Math.ceil(sheet.width / 2), H = Math.ceil(sheet.height / 2), make = f => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.filter = f; g.drawImage(sheet, 0, 0, W, H); return c; };
  const live = [], dry = [];
  for (let k = 0; k < 6; k++) live.push(make(`brightness(${(0.72 + k / 5 * 0.42) * (t.b ?? 1)}) saturate(${(0.7 + ((k * 3) % 6) / 5 * 0.4) * (t.s ?? 1)}) hue-rotate(${(t.h ?? 0) - ((k * 5) % 6) / 5 * 8}deg)`));
  for (let k = 0; k < 3; k++) dry.push(make(`sepia(${0.75 + k * 0.1}) saturate(${1.1 + k * 0.25}) hue-rotate(${-14 + k * 7}deg) brightness(${0.78 + k * 0.1})`));
  const young = [0, 1, 2].map(k => make(`sepia(${0.35 + k * 0.12}) saturate(${1.25 + k * 0.2}) hue-rotate(${-34 + k * 9}deg) brightness(${(0.86 + k * 0.1) * (t.b ?? 1)})`)); // new growth: red-bronze
  return { live, dry, young };
}
// a leaf sheet for leaves that stand folded along the middle (laurel sumac's 'taco' leaves): one half in the other's
// shade, the midrib drawn in o.rib
function foldSheet(sheet, blobs, o) {
  const c = document.createElement('canvas'); c.width = sheet.width; c.height = sheet.height; const g = c.getContext('2d'); g.drawImage(sheet, 0, 0); g.globalCompositeOperation = 'source-atop';
  for (const [x, y, w, h] of blobs) { g.fillStyle = `rgba(6,12,4,${o.dark})`; g.fillRect(x + w / 2, y, w / 2 + 1, h); g.fillStyle = 'rgba(255,255,226,0.13)'; g.fillRect(x + w * 0.2, y, w * 0.3, h); if (o.rib) { g.fillStyle = o.rib; g.fillRect(x + w / 2 - w * 0.022, y + h * 0.06, w * 0.044, h * 0.94); } }
  return c;
}
// eight sprigs, 4 x 2 cells of 256 x 512 px (a sprig o.len metres from the foot of its cell to the top): a stem from the
// foot with side stems, real-size leaves along them (o.leaf metres long), a few dry; or compound leaves (o.kind
// 'pinnate', a pepper tree's; 'bipinnate', a jacaranda's); fruit (o.fruit) or berries (o.berries) on some
async function sprayAtlas(sheet, blobs, r, o) {
  const T = sheetTones(o.fold ? foldSheet(sheet, blobs, o.fold) : sheet, o.tone), W = 1024, H = 1024, cw = 256, ch = 512, ppm = ch / o.len, cells = [];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  g.lineCap = 'round'; g.imageSmoothingQuality = 'high';
  let bx0 = 0, bx1 = cw, by0 = 0; const fit = (x, y, a, len) => { // shortened to stay inside its cell (a leaf cut off by the cell's edge shows as a straight line)
    const c = Math.cos(a), s2 = Math.sin(a); let L = len;
    if (c < -1e-3) L = Math.min(L, (x - bx0 - 8) / -c); if (c > 1e-3) L = Math.min(L, (bx1 - 8 - x) / c); if (s2 < -1e-3) L = Math.min(L, (y - by0 - 8) / -s2);
    return Math.max(len * 0.35, L); };
  const leaf = (x, y, a, len, wMul = 1, back = 0, young = false) => { // one leaf from the sheet, its foot at (x, y), pointing along canvas angle a
    len = fit(x, y, a, len);
    const b = blobs[Math.floor(r() * blobs.length)], set = young ? T.young : r() < (o.dry || 0) ? T.dry : T.live;
    const im = set[Math.min(set.length - 1, Math.floor(r() * set.length * (1 - back * 0.5)))], s = len / b[3], w = b[2] * s * wMul;
    g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); if (r() < 0.5) g.scale(-1, 1);
    g.drawImage(im, b[0] / 2, b[1] / 2, b[2] / 2, b[3] / 2, -w / 2, -len, w, len); g.restore();
  };
  const rachis = (x, y, a, len, w, col) => { // a curving midrib: its points
    const N = 10, pts = []; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < N; i++) { a += (r() - 0.5) * 0.08 + (o.curl || 0); x += Math.cos(a) * len / N; y += Math.sin(a) * len / N; g.lineTo(x, y); pts.push([x, y, a]); }
    g.stroke(); return pts;
  };
  const compound = (x, y, a, len, back) => { // a pinnate leaf: leaflets in pairs and one at the tip; bipinnate: pinnae of leaflets
    len = fit(x, y, a, len * 1.15) / 1.15;
    const pairs = o.pairs || 9, pts = rachis(x, y, a, len, Math.max(1, len * 0.012), 'rgb(104,112,66)'), lf = o.leaflet * ppm;
    for (let i = 0; i < pairs; i++) {
      const [px, py, pa] = pts[Math.min(pts.length - 1, Math.floor((0.12 + 0.88 * i / pairs) * pts.length))], k = 1 - 0.3 * i / pairs;
      for (const sd of [-1, 1]) {
        if (o.kind === 'bipinnate') { const pl = len * 0.28 * k, sp = rachis(px, py, pa + sd * (o.la || 1.1), pl, 1, 'rgb(110,118,70)');
          for (let j = 0; j < sp.length; j++) for (const s2 of [-1, 1]) leaf(sp[j][0], sp[j][1], sp[j][2] + s2 * 1.2, lf * (0.8 + r() * 0.4), o.narrow || 0.6, back); }
        else leaf(px, py, pa + sd * (o.la || 1.0) * (0.85 + r() * 0.3), lf * k * (0.85 + r() * 0.3), o.narrow || 0.6, back);
      }
    }
    const [tx, ty, ta] = pts[pts.length - 1]; leaf(tx, ty, ta, lf * 0.85, o.narrow || 0.6, back);
  };
  for (let k = 0; k < 8; k++) {
    const x0 = (k % 4) * cw, y0 = Math.floor(k / 4) * ch, leaves = []; let top = [x0 + cw / 2, y0 + ch / 2, -Math.PI / 2]; bx0 = x0; bx1 = x0 + cw; by0 = y0;
    g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, cw - 2, ch - 2); g.clip();
    const stem = (x, y, a, len, w, depth) => {
      const N = 8, pts = []; g.strokeStyle = o.stem || 'rgb(86,70,52)';
      for (let i = 0; i < N; i++) { a += (r() - 0.5) * 0.16; const nx = x + Math.cos(a) * len / N, ny = y + Math.sin(a) * len / N;
        g.lineWidth = Math.max(1, w * (1 - i / N * 0.7)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; pts.push([x, y, a]); }
      const sides = depth ? 0 : (o.sides ?? 2);
      for (let s = 0; s < sides; s++) { const [sx, sy, sa] = pts[Math.floor((0.22 + 0.5 * (s + r() * 0.6) / sides) * N)];
        stem(sx, sy, sa + (s % 2 ? 1 : -1) * (0.38 + r() * 0.2), len * (0.34 + r() * 0.14), w * 0.6, depth + 1); }
      const nl = Math.max(2, Math.round((o.n || 12) * len / (ch * (o.stemLen || 0.8))));
      for (let i = 0; i < nl; i++) {
        const t = 0.1 + 0.9 * (i + r() * 0.5) / nl, [px, py, pa] = pts[Math.min(N - 1, Math.floor(t * N))];
        for (const sd of o.pair ? [-1, 1] : [i % 2 ? 1 : -1]) leaves.push([px, py, pa + sd * (o.ang ?? 0.7) * (0.75 + r() * 0.5), o.leaf * ppm * (0.78 + r() * 0.4) * (1 - 0.3 * t * t), !!o.young && t > 0.82 && r() < o.young]);
      }
      leaves.push([x, y, a + (r() - 0.5) * 0.3, o.leaf * ppm * 0.8, !!o.young]); if (!depth) top = [x, y, a]; // the leaf at the tip
    };
    stem(x0 + cw / 2 + (r() - 0.5) * 16, y0 + ch - 3, -Math.PI / 2 + (r() - 0.5) * 0.2, ch * (o.stemLen || 0.8), o.stemW || 5, 0);
    for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
    leaves.forEach((L, i) => { const back = 1 - i / leaves.length; if (o.kind) compound(L[0], L[1], L[2], L[3], back); else leaf(L[0], L[1], L[2], L[3], o.narrow || 1, back, L[4]); });
    if (o.heads && o.heads.cells.includes(k)) { // last summer's flower heads, dry: a loose cone of rust-brown crumbs standing out of the sprig's tip
      const [hx, hy, ha] = top, hl = Math.min(o.heads.len * ppm, hy - y0 - 6), n = Math.round(hl * 3.4);
      for (let i = 0; i < n; i++) { const f = r(), w = hl * 0.3 * (1 - f * 0.85) * Math.sqrt(r()) * (r() < 0.5 ? -1 : 1), px = hx + Math.cos(ha) * hl * f - Math.sin(ha) * w, py = hy + Math.sin(ha) * hl * f + Math.cos(ha) * w, c = o.heads.col.map(v => v * (0.65 + r() * 0.6) | 0);
        g.fillStyle = `rgb(${c.join(',')})`; g.beginPath(); g.arc(px, py, 1.6 + r() * 2.2, 0, TAU); g.fill(); } }
    for (const f of o.fruit || []) if (f.cells.includes(k)) for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { // citrus among the leaves
      const L = leaves[Math.floor(r() * leaves.length)], fr = f.r * ppm * (0.85 + r() * 0.3), x = L[0] + Math.cos(L[2]) * fr * 1.2, y = L[1] + Math.sin(L[2]) * fr * 1.2 + fr * 0.6;
      const gr = g.createRadialGradient(x - fr * 0.35, y - fr * 0.35, fr * 0.1, x, y, fr); gr.addColorStop(0, `rgb(${f.col.map(v => Math.min(255, v + 40)).join(',')})`); gr.addColorStop(0.7, `rgb(${f.col.join(',')})`); gr.addColorStop(1, `rgb(${f.col.map(v => v * 0.6 | 0).join(',')})`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, fr, 0, TAU); g.fill();
    }
    if (o.berries && o.berries.cells.includes(k)) for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { // a pepper tree's pink drupes in winter, in hanging bunches
      const L = leaves[Math.floor(r() * leaves.length)]; let x = L[0], y = L[1];
      for (let j = 0; j < 22; j++) { x += (r() - 0.5) * 7; y += 2 + r() * 3; const c = o.berries.col.map(v => v * (0.75 + r() * 0.4) | 0);
        g.fillStyle = `rgb(${c.join(',')})`; g.beginPath(); g.arc(x, y, 2.4 + r() * 1.4, 0, TAU); g.fill(); }
    }
    g.restore();
    cells.push([x0 / W, 1 - (y0 + ch) / H, (x0 + cw) / W, 1 - y0 / H]); // (texFrom flips the rows: v up)
    await idle();
  }
  return { cv, cells };
}

// the species: their leaves (sheet, atlas) and their build (make(r, variant) -> crown parameters)
const CROWNS = {
  olive: { n: 3, sheet: 'leafset013', bark: 'grey', trans: 0.2, sway: 0.01,
    atlas: { len: 0.55, leaf: 0.075, n: 16, pair: true, ang: 0.62, sides: 2, narrow: 0.9, tone: { b: 1.0, s: 0.42, h: 6 }, dry: 0.04 },
    make: (r, i) => ({ stems: { n: [1, 2, 3][i], lean: 0.17 },
      lv: [{ len: 2.1, r0: 0.32, segs: 4, sides: 9, wig: 0.45, taper: 0.7, kids: 4, s0: 0.65, s1: 1, spread: 0.62, outK: 0.2, upK: 0.15, rr: 0.72, flare: 1.35 },
        { len: 3.8, segs: 4, sides: 7, wig: 0.4, up: 0.06, grav: 0.08, out: 0.06, taper: 0.45, kids: 6, s0: 0.25, s1: 0.95, spread: 0.78, outK: 0.3, ratio: 0.55, rr: 0.55 },
        { segs: 3, sides: 5, wig: 0.4, up: 0.03, grav: 0.12, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.85, outK: 0.25, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.55 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.18, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.15 }],
      env: { c: [0, 4.4, 0], rx: 3.3 * (0.9 + r() * 0.2), ru: 2.4, rl: 2.1, lump: 0.35 },
      spray: { len: 0.55, ang: 0.7, droop: 0.12, face: 0.75, cover: 1.1 }, flute: 0.34, scars: 5, snags: 1, gaps: 0.24 }) },
  oak: { n: 3, sheet: 'leafset024', bark: 'grey', trans: 0.15, sway: 0.008, // coast live oak: low, thick, sinuous limbs; a dense crown wider than it's tall
    atlas: { len: 1.05, leaf: 0.062, n: 46, ang: 0.8, sides: 4, tone: { b: 0.84, s: 0.74, h: -8 }, dry: 0.06 },
    make: (r, i) => ({ stems: { n: i === 2 ? 2 : 1, lean: i === 2 ? 0.3 : 0.08 },
      lv: [{ len: [2.0, 2.6, 1.6][i], r0: 0.55, segs: 4, sides: 11, wig: 0.25, taper: 0.72, kids: 4, s0: 0.6, s1: 1, spread: 0.95, outK: 0.6, upK: 0.05, rr: 0.66, flare: 1.4 },
        { len: 7.5, segs: 5, sides: 8, wig: 0.4, up: 0.1, grav: 0.07, out: 0.05, taper: 0.4, kids: 7, s0: 0.22, s1: 0.95, spread: 0.8, outK: 0.2, upK: 0.12, ratio: 0.48, rr: 0.5 },
        { segs: 3, sides: 5, wig: 0.35, up: 0.06, grav: 0.08, taper: 0.4, kids: 5, s0: 0.2, s1: 1, spread: 0.8, outK: 0.15, upK: 0.1, ratio: 0.45, rr: 0.55 },
        { segs: 2, sides: 4, wig: 0.3, grav: 0.1, taper: 0.45, kids: 3, s0: 0.3, s1: 1, spread: 0.8, ratio: 0.55, rr: 0.6, minLen: 0.3, spray: true, spray0: 0.6 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.2 }],
      env: { c: [0, 6.6, 0], rx: 7 * (0.88 + r() * 0.24), ru: 4.2, rl: 3.2, lump: 0.4 },
      spray: { len: 1.05, ang: 0.75, droop: 0.1, face: 0.6, cover: 1.75 }, flute: 0.2, scars: 5, snags: 4, gaps: 0.1, core: 1.3, limber: 0.8 }) },
  scruboak: { n: 2, sheet: 'leafset024', bark: 'grey', trans: 0.15, sway: 0.01, // many stems from the ground, a dense mound of small dark leaves
    atlas: { len: 0.5, leaf: 0.045, n: 32, ang: 0.85, sides: 3, tone: { b: 0.76, s: 0.56, h: -12 }, dry: 0.1 },
    make: (r, i) => ({ stems: { n: [4, 5][i], lean: 0.45 },
      lv: [{ len: 1.5, r0: 0.16, segs: 3, sides: 6, wig: 0.4, taper: 0.6, kids: 3, s0: 0.45, s1: 1, spread: 0.6, outK: 0.4, upK: 0.15, rr: 0.7, flare: 1.15 },
        { len: 2.0, segs: 3, sides: 5, wig: 0.4, up: 0.05, grav: 0.1, taper: 0.45, kids: 7, s0: 0.2, s1: 1, spread: 0.8, outK: 0.3, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.15, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.15 }],
      env: { c: [0, 2.5, 0], rx: 2.6 * (0.9 + r() * 0.2), ru: 1.8, rl: 1.9, lump: 0.4 },
      spray: { len: 0.5, ang: 0.8, droop: 0.1, face: 0.55, cover: 1.5 }, bend: 0.5, core: 0.7 }) },
  citrus: { n: 2, sheet: 'leafset022', bark: 'grey', trans: 0.15, sway: 0.008, // a lemon and an orange: a short trunk, a dense dark-green dome, fruit
    atlas: { len: 0.5, leaf: 0.1, n: 11, ang: 0.75, sides: 2, tone: { b: 0.74, s: 0.95, h: -6 }, dry: 0.02, fruit: [{ cells: [5, 6], col: [236, 206, 60], r: 0.038 }, { cells: [7], col: [238, 140, 32], r: 0.042 }] },
    make: (r, i) => ({ cells: i ? [0, 1, 2, 3, 4, 7] : [0, 1, 2, 3, 4, 5, 6], stems: { n: 1, lean: 0.05 },
      lv: [{ len: 0.9, r0: 0.11, segs: 2, sides: 7, wig: 0.2, taper: 0.75, kids: 4, s0: 0.7, s1: 1, spread: 0.6, outK: 0.4, upK: 0.2, rr: 0.7, flare: 1.2 },
        { len: 2.2, segs: 3, sides: 5, wig: 0.35, up: 0.06, grav: 0.06, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.8, outK: 0.25, ratio: 0.5, rr: 0.6 },
        { segs: 2, sides: 4, wig: 0.35, grav: 0.1, taper: 0.5, kids: 4, s0: 0.25, s1: 1, spread: 0.8, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.4 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.12, spray: true, spray0: 0.1 }],
      env: { c: [0, 2.4, 0], rx: 2.0, ru: 1.8, rl: 1.6, lump: 0.25 },
      spray: { len: 0.5, ang: 0.8, droop: 0.08, face: 0.5, cover: 1.5 }, flute: 0.08, scars: 1, bend: 0.5 }) },
  avocado: { n: 3, sheet: 'leafset022', bark: 'grey', trans: 0.18, sway: 0.01, // the hills' old crop: a leaning trunk forking low, long dark leaves hanging in whorls at the twigs' ends; the third is dying back, its limbs bare
    atlas: { len: 0.6, leaf: 0.16, n: 9, ang: 0.95, sides: 2, narrow: 0.8, tone: { b: 0.62, s: 0.9, h: -4 }, dry: 0.09 },
    make: (r, i) => ({ stems: { n: [1, 2, 1][i], lean: [0.12, 0.24, 0.16][i] },
      lv: [{ len: [1.3, 1.0, 1.4][i], r0: 0.2, segs: 3, sides: 9, wig: 0.35, taper: 0.75, kids: 4, s0: 0.55, s1: 1, spread: 0.7, outK: 0.4, upK: 0.25, rr: 0.7, flare: 1.3 },
        { len: 3.2, segs: 4, sides: 6, wig: 0.42, up: 0.1, grav: 0.08, out: 0.04, taper: 0.45, kids: 6, s0: 0.25, s1: 1, spread: 0.8, outK: 0.25, upK: 0.1, ratio: 0.5, rr: 0.58 },
        { segs: 3, sides: 4, wig: 0.38, up: 0.04, grav: 0.14, taper: 0.45, kids: 5, s0: 0.25, s1: 1, spread: 0.85, outK: 0.2, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.2, taper: 0.5, minLen: 0.16, spray: true, spray0: 0.3 }],
      env: { c: [0, [3.5, 3.1, 3.7][i], 0], rx: [2.5, 2.9, 2.3][i] * (0.92 + r() * 0.16), ru: [2.9, 2.2, 2.6][i], rl: [2.5, 2.2, 1.9][i], lump: [0.35, 0.4, 0.5][i] },
      spray: { len: 0.6, ang: 0.85, droop: [0.3, 0.3, 0.45][i], face: 0.5, cover: [1.25, 1.15, 0.24][i] }, flute: 0.1, scars: 2, snags: [1, 1, 5][i], bend: 0.4 }) },
  slender: { n: 2, sheet: 'leafset001', bark: 'grey', trans: 0.25, sway: 0.014, // a young street tree: one leader, short side branches
    atlas: { len: 0.55, leaf: 0.085, n: 13, ang: 0.7, sides: 2, tone: { b: 0.92, s: 0.7, h: -8 }, dry: 0.05 },
    make: (r, i) => ({ stems: { n: 1, lean: 0.04 },
      lv: [{ len: [7.4, 9][i], r0: 0.15, segs: 5, sides: 8, wig: 0.08, taper: 0.25, kids: 11, s0: 0.3, s1: 0.97, spread: 0.95, outK: 0.2, upK: 0.25, rr: 0.6, flare: 1.2, short: 0.4 },
        { len: 2.4, segs: 3, sides: 5, wig: 0.3, up: 0.1, grav: 0.1, taper: 0.45, kids: 5, s0: 0.2, s1: 1, spread: 0.8, outK: 0.2, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.15 }],
      env: { c: [0, [5.0, 6.2][i], 0], rx: 2.3, ru: [2.8, 3.4][i], rl: [2.4, 2.8][i], lump: 0.3 },
      spray: { len: 0.55, ang: 0.7, droop: 0.1, face: 0.6, cover: 1.0 }, flute: 0.05, scars: 2, gaps: 0.12 }) },
  jacaranda: { n: 2, sheet: 'leafset013', bark: 'grey', trans: 0.3, sway: 0.016, // a vase of ascending limbs, a flat-topped, airy crown of fern-like leaves
    atlas: { len: 0.75, kind: 'bipinnate', leaf: 0.32, n: 5, ang: 0.7, sides: 1, stemLen: 0.6, pairs: 8, leaflet: 0.016, la: 1.1, narrow: 0.75, tone: { b: 1.15, s: 0.9, h: -2 }, dry: 0.05 },
    make: (r, i) => ({ stems: { n: 1, lean: 0.08 },
      lv: [{ len: [2.6, 3.2][i], r0: 0.28, segs: 3, sides: 9, wig: 0.15, taper: 0.7, kids: 4, s0: 0.72, s1: 1, spread: 0.5, outK: 0.4, upK: 0.15, rr: 0.72, flare: 1.3 },
        { len: 6.5, segs: 4, sides: 7, wig: 0.3, up: 0.08, grav: 0.05, taper: 0.4, kids: 6, s0: 0.3, s1: 0.95, spread: 0.6, outK: 0.25, upK: 0.15, ratio: 0.5, rr: 0.55 },
        { segs: 3, sides: 5, wig: 0.3, up: 0.05, grav: 0.1, taper: 0.4, kids: 7, s0: 0.25, s1: 1, spread: 0.75, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.15, taper: 0.5, minLen: 0.25, spray: true, spray0: 0.3 }],
      env: { c: [0, 7.6, 0], rx: 5.2, ru: 3.0, rl: 2.4, lump: 0.35, flat: 0.75 },
      spray: { len: 0.75, ang: 0.7, droop: 0.15, face: 0.7, cover: 0.65 }, flute: 0.08, scars: 3, snags: 1, gaps: 0.2 }) },
  pepper: { n: 2, sheet: 'leafset013', bark: 'grey', trans: 0.25, sway: 0.018, // California pepper: a gnarled trunk, arching limbs, a curtain of hanging twigs
    atlas: { len: 0.8, kind: 'pinnate', leaf: 0.26, n: 11, ang: 0.45, sides: 1, stemLen: 0.85, pairs: 12, leaflet: 0.055, la: 0.95, narrow: 0.72, tone: { b: 0.88, s: 0.8, h: 12 }, dry: 0.03, berries: { cells: [4, 5, 6, 7], col: [205, 80, 100] } },
    make: (r, i) => ({ stems: { n: 1, lean: 0.12 },
      lv: [{ len: 1.9, r0: 0.38, segs: 3, sides: 9, wig: 0.35, taper: 0.7, kids: 5, s0: 0.55, s1: 1, spread: 0.85, outK: 0.5, upK: 0.1, rr: 0.66, flare: 1.35 },
        { len: 5.5, segs: 4, sides: 7, wig: 0.35, up: 0.12, grav: 0.18, taper: 0.4, kids: 7, s0: 0.2, s1: 0.95, spread: 0.75, outK: 0.3, upK: 0.1, ratio: 0.5, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.02, grav: 0.35, taper: 0.45, kids: 7, s0: 0.15, s1: 1, spread: 0.7, ratio: 0.6, rr: 0.55 },
        { len: 1.6, segs: 3, sides: 3, wig: 0.2, grav: 0.9, taper: 0.5, minLen: 0.3, clip: false, spray: true, spray0: 0.05 }],
      env: { c: [0, 5.6, 0], rx: 5.3, ru: 2.8, rl: 3.6, lump: 0.35 },
      spray: { len: 0.8, ang: 0.4, droop: 1.3, face: 0.05, cover: 1.1 }, flute: 0.4, scars: 7, snags: 2, gaps: 0.2, limber: 1.3, floor: 1.0, bend: 0.4 }) },
  eucalyptus: { n: 3, sheet: 'leafset013', bark: 'gum', trans: 0.2, sway: 0.012, // blue gum: a tall pale trunk, irregular limbs, open clumps of hanging leaves
    atlas: { len: 0.9, leaf: 0.17, n: 10, ang: 0.45, sides: 2, narrow: 0.8, tone: { b: 0.88, s: 0.42, h: 10 }, dry: 0.08 },
    make: (r, i) => ({ stems: { n: 1, lean: [0.06, 0.12, 0.03][i] },
      lv: [{ len: [21, 25, 18][i], r0: 0.5, segs: 6, sides: 10, wig: 0.1, taper: 0.2, kids: 12, s0: 0.32, s1: 0.96, spread: 0.95, outK: 0.4, upK: 0.1, rr: 0.55, flare: 1.4, short: 0.35 },
        { len: 7, segs: 4, sides: 7, wig: 0.4, up: 0.08, grav: 0.1, taper: 0.4, kids: 6, s0: 0.3, s1: 1, spread: 0.7, outK: 0.2, upK: 0.1, ratio: 0.5, rr: 0.55 },
        { segs: 3, sides: 4, wig: 0.35, grav: 0.2, taper: 0.45, kids: 6, s0: 0.3, s1: 1, spread: 0.7, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.45, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.2 }],
      env: { c: [0, [14, 16.5, 12][i], 0], rx: [7, 8, 6][i], ru: [7.5, 8.5, 6][i], rl: [7, 8, 6][i], lump: 0.5 },
      spray: { len: 0.9, ang: 0.5, droop: 1.0, face: 0.1, cover: 1.2 }, flute: 0.07, scars: 5, snags: 5, gaps: 0.3, limber: 1.1, bend: 0.4 }) },
  // laurel sumac, the big green domes on every hill round town: many stems from a burl, leaves down to the ground,
  // folded along a red midrib, bronze new growth, the summer's flower heads gone rust-brown on top
  chapbig: { n: 3, sheet: 'leafset022', bark: 'grey', trans: 0.2, sway: 0.01,
    atlas: { len: 0.5, leaf: 0.095, n: 15, ang: 0.72, sides: 2, stemLen: 0.72, stem: 'rgb(122,58,44)', stemW: 4, narrow: 0.92, tone: { b: 0.86, s: 0.92, h: 7 }, dry: 0.02, young: 0.3, fold: { dark: 0.3, rib: 'rgba(176,74,58,0.75)' }, heads: { cells: [2, 6], len: 0.15, col: [138, 88, 56] } },
    make: (r, i) => { const h = [3.4, 2.7, 2.1][i], w = [2.15, 1.7, 1.2][i]; return { cells: [0, 1, 3, 4, 5, 7, 0, 1, 3, 4, 5, 7, 2, 6], stems: { n: [6, 5, 4][i], lean: 0.72 },
      lv: [{ len: h * 0.55, r0: 0.13, segs: 3, sides: 5, wig: 0.35, up: 0.06, taper: 0.55, kids: 6, s0: 0.06, s1: 1, spread: 0.65, outK: 0.45, upK: 0.12, rr: 0.7 },
        { len: h * 0.5, segs: 3, sides: 4, wig: 0.35, up: 0.05, grav: 0.1, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.8, outK: 0.3, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.4 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.12, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.1 }],
      env: { c: [0, h * 0.4, 0], rx: w * (0.92 + r() * 0.16), ru: h * 0.6, rl: h * 0.5, lump: 0.22 },
      spray: { len: 0.5, ang: 0.8, droop: 0.02, face: 0.6, cover: 1.75, gapMin: 0.06 }, bend: 0.55, plain: true }; } },
  // lemonade berry: lower, wider and darker, thick small leaves packed tight to the ground
  chap: { n: 4, sheet: 'leafset022', bark: 'grey', trans: 0.14, sway: 0.007,
    atlas: { len: 0.38, leaf: 0.055, n: 19, pair: false, ang: 0.8, sides: 2, stemLen: 0.8, stem: 'rgb(104,70,54)', stemW: 4, narrow: 1.15, tone: { b: 0.64, s: 0.74, h: 6 }, dry: 0.02, young: 0.2, fold: { dark: 0.16, rib: 'rgba(196,190,140,0.5)' }, heads: { cells: [5], len: 0.05, col: [150, 84, 78] } },
    make: (r, i) => { const h = [1.9, 1.5, 2.2, 1.2][i], w = [1.45, 1.6, 1.3, 1.15][i]; return { cells: [0, 1, 2, 3, 4, 6, 7, 0, 1, 2, 3, 4, 6, 7, 5], stems: { n: [6, 7, 5, 6][i], lean: 0.75 },
      lv: [{ len: h * 0.55, r0: 0.09, segs: 3, sides: 4, wig: 0.4, up: 0.05, taper: 0.55, kids: 6, s0: 0.05, s1: 1, spread: 0.7, outK: 0.5, upK: 0.08, rr: 0.7 },
        { len: h * 0.55, segs: 2, sides: 3, wig: 0.35, up: 0.04, grav: 0.1, taper: 0.5, kids: 6, s0: 0.2, s1: 1, spread: 0.85, outK: 0.3, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.3 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.12, spray: true, spray0: 0.1 }],
      env: { c: [0, h * 0.38, 0], rx: w * (0.92 + r() * 0.16), ru: h * 0.62, rl: h * 0.5, lump: 0.28 },
      spray: { len: 0.38, ang: 0.85, droop: 0.0, face: 0.65, cover: 1.8, gapMin: 0.05 }, bend: 0.55, plain: true }; } },
  sycamore: { n: 2, sheet: 'leaf_sycamore', bark: 'syc', trans: 0.3, sway: 0.014, // western sycamore: a leaning, forking pale trunk, crooked limbs, big lobed leaves going over in winter
    atlas: { len: 0.9, leaf: 0.17, n: 5, ang: 0.7, sides: 2, stemLen: 0.75, tone: { b: 1.02, s: 0.6, h: -12 }, dry: 0.25 },
    make: (r, i) => ({ stems: { n: 1, lean: [0.22, 0.36][i] },
      lv: [{ len: [3.2, 2.4][i], r0: 0.42, segs: 4, sides: 9, wig: 0.3, taper: 0.7, kids: 3, s0: 0.55, s1: 1, spread: 0.7, outK: 0.4, upK: 0.15, rr: 0.7, flare: 1.35 },
        { len: 8, segs: 5, sides: 7, wig: 0.5, up: 0.1, grav: 0.06, taper: 0.4, kids: 8, s0: 0.25, s1: 0.95, spread: 0.75, outK: 0.25, upK: 0.12, ratio: 0.48, rr: 0.52 },
        { segs: 3, sides: 5, wig: 0.45, up: 0.05, grav: 0.1, taper: 0.4, kids: 7, s0: 0.25, s1: 1, spread: 0.8, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.55 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.12, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.3 }],
      env: { c: [0, 8.6, 0], rx: 7, ru: 5, rl: 5, lump: 0.45 },
      spray: { len: 0.9, ang: 0.75, droop: 0.15, face: 0.6, cover: 0.7 }, flute: 0.1, scars: 6, snags: 3, gaps: 0.24 }) },
  // weeping willow, by the ponds in the parks: a short thick trunk, limbs arching up and over, curtains of long whips to head height
  willow: { n: 2, sheet: 'leaf_willow', bark: 'grey', trans: 0.35, sway: 0.016,
    atlas: { len: 0.8, leaf: 0.1, n: 21, ang: 0.36, sides: 0, stemLen: 0.93, stem: 'rgb(150,136,70)', stemW: 3, narrow: 0.8, tone: { b: 1.25, s: 1.05, h: -8 }, dry: 0.02 },
    make: (r, i) => ({ stems: { n: 1, lean: 0.1 },
      lv: [{ len: [2.3, 2.8][i], r0: [0.44, 0.38][i], segs: 4, sides: 10, wig: 0.3, taper: 0.75, kids: 4, s0: 0.6, s1: 1, spread: 0.62, outK: 0.4, upK: 0.2, rr: 0.68, flare: 1.4 },
        { len: 5.6, segs: 5, sides: 7, wig: 0.35, up: 0.13, grav: 0.1, taper: 0.4, kids: 7, s0: 0.25, s1: 0.98, spread: 0.7, outK: 0.35, upK: 0.12, ratio: 0.45, rr: 0.5 },
        { segs: 4, sides: 4, wig: 0.3, up: 0.12, grav: 0.45, taper: 0.4, kids: 9, s0: 0.12, s1: 1, spread: 0.8, outK: 0.5, rr: 0.4 },
        { len: 3.6, segs: 4, sides: 3, wig: 0.14, up: 0.1, grav: 1.15, taper: 0.5, minLen: 0.4, clip: false, spray: true, spray0: 0.04 }],
      env: { c: [0, 6.0, 0], rx: 4.7, ru: 3.4, rl: 3.0, lump: 0.3 },
      spray: { len: 0.8, ang: 0.22, droop: 1.6, face: 0.04, cover: 1.5, gapMin: 0.3 }, bend: 0.35, flute: 0.24, scars: 4, snags: 1, gaps: 0.1, limber: 1.9, floor: 1.1 }) },
  // arroyo willow, the thickets down the creeks: a clump of leaning grey stems, whippy yellow-green shoots straight up
  arroyo: { n: 2, sheet: 'leaf_willow', bark: 'grey', trans: 0.3, sway: 0.014,
    atlas: { len: 0.6, leaf: 0.085, n: 20, ang: 0.6, sides: 2, stemLen: 0.8, stem: 'rgb(138,112,66)', stemW: 4, narrow: 0.95, tone: { b: 1.1, s: 0.85, h: -2 }, dry: 0.05 },
    make: (r, i) => ({ stems: { n: [6, 4][i], lean: 0.34 },
      lv: [{ len: [3.2, 4.2][i], r0: 0.2, segs: 4, sides: 7, wig: 0.35, up: 0.05, taper: 0.5, kids: 5, s0: 0.25, s1: 1, spread: 0.5, outK: 0.25, upK: 0.3, rr: 0.62, flare: 1.15 },
        { len: 2.6, segs: 4, sides: 5, wig: 0.35, up: 0.16, grav: 0.05, taper: 0.4, kids: 7, s0: 0.15, s1: 1, spread: 0.62, outK: 0.15, upK: 0.25, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.25, up: 0.08, grav: 0.12, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.08 }],
      env: { c: [0, [3.0, 3.8][i], 0], rx: [2.9, 2.5][i], ru: [2.6, 3.2][i], rl: [2.6, 3.2][i], lump: 0.4 },
      spray: { len: 0.6, ang: 0.6, droop: 0.18, face: 0.4, cover: 1.15 }, flute: 0.08, scars: 1, snags: 5, gaps: 0.22, limber: 1.5 }) },
  // white birch, planted in threes on front lawns: slim white stems, fine dark twigs that hang
  birch: { n: 3, sheet: 'leafset001', bark: 'birch', trans: 0.35, sway: 0.015,
    atlas: { len: 0.55, leaf: 0.055, n: 17, ang: 0.8, sides: 3, stemLen: 0.82, stem: 'rgb(72,50,42)', stemW: 3, tone: { b: 1.12, s: 0.8, h: -8 }, dry: 0.04 },
    make: (r, i) => ({ stems: { n: [1, 3, 2][i], lean: [0.05, 0.16, 0.12][i] },
      lv: [{ len: [10.5, 9, 9.8][i], r0: [0.15, 0.19, 0.18][i], segs: 6, sides: 8, wig: 0.09, up: 0.02, taper: 0.14, kids: 15, s0: 0.24, s1: 0.98, spread: 0.72, outK: 0.15, upK: 0.38, rr: 0.42, flare: 1.35, short: 0.45, lead: false },
        { len: 2.6, segs: 4, sides: 4, wig: 0.28, up: 0.1, grav: 0.16, taper: 0.35, kids: 7, s0: 0.2, s1: 1, spread: 0.75, outK: 0.2, ratio: 0.46, rr: 0.5, spray: true, spray0: 0.55 },
        { segs: 3, sides: 3, wig: 0.25, grav: 0.5, taper: 0.5, minLen: 0.18, spray: true, spray0: 0.1 }],
      env: { c: [0, 6.2, 0], rx: [2.1, 2.9, 2.5][i], ru: 5.0, rl: 4.0, lump: 0.35 },
      spray: { len: 0.55, ang: 0.6, droop: 0.65, face: 0.25, cover: 0.8 }, bend: 0.4, flute: 0.05, scars: 3, snags: 1, gaps: 0.24, limber: 1.5 }) },
  // crape myrtle, the small tree of Poway's front yards and car parks: a vase of smooth, mottled, muscled stems; pink flower heads all summer
  crape: { n: 2, sheet: 'leafset024', bark: 'syc', trans: 0.3, sway: 0.012,
    atlas: { len: 0.5, leaf: 0.055, n: 14, pair: true, ang: 0.85, sides: 2, stemLen: 0.74, stem: 'rgb(120,74,56)', stemW: 3, narrow: 0.85, tone: { b: 1.0, s: 0.85, h: -6 }, dry: 0.03 },
    make: (r, i) => ({ stems: { n: [5, 4][i], lean: 0.24 },
      lv: [{ len: [1.9, 2.3][i], r0: 0.12, segs: 4, sides: 7, wig: 0.22, up: 0.03, taper: 0.6, kids: 3, s0: 0.6, s1: 1, spread: 0.45, outK: 0.2, upK: 0.3, rr: 0.7, flare: 1.15 },
        { len: 1.9, segs: 4, sides: 5, wig: 0.28, up: 0.12, taper: 0.45, kids: 5, s0: 0.3, s1: 1, spread: 0.6, outK: 0.2, upK: 0.2, ratio: 0.5, rr: 0.58, spray: true, spray0: 0.7 },
        { segs: 2, sides: 3, wig: 0.28, up: 0.06, grav: 0.08, taper: 0.5, minLen: 0.14, spray: true, spray0: 0.2 }],
      env: { c: [0, [3.5, 4.1][i], 0], rx: [1.9, 1.7][i], ru: 1.7, rl: 1.5, lump: 0.35 },
      spray: { len: 0.5, ang: 0.7, droop: 0.06, face: 0.6, cover: 1.05 }, flute: 0.22, scars: 1, gaps: 0.2, limber: 1.1 }) },
  // saplings: two street trees just planted, each tied between a pair of lodge poles; a young oak come up by itself; a whip with its first side shoots
  sapling: { n: 4, sheet: 'leafset024', bark: 'brown', trans: 0.35, sway: 0.03,
    atlas: { len: 0.4, leaf: 0.06, n: 12, ang: 0.75, sides: 1, tone: { b: 1.0, s: 0.85, h: -6 }, dry: 0.03 },
    make: (r, i) => ({ stems: { n: 1, lean: [0.02, 0.03, 0.12, 0.05][i] },
      lv: [{ len: [2.9, 2.5, 1.7, 2.1][i], r0: [0.036, 0.03, 0.045, 0.022][i], segs: 5, sides: 6, wig: 0.12, taper: 0.22, kids: [8, 7, 9, 6][i], s0: [0.45, 0.4, 0.12, 0.4][i], s1: 0.98, spread: 0.7, outK: 0.2, upK: 0.35, rr: 0.5, flare: 1.3, short: 0.4 },
        { len: [0.95, 0.8, 0.85, 0.5][i], segs: 3, sides: 4, wig: 0.3, up: 0.14, grav: 0.05, taper: 0.4, kids: 4, s0: 0.25, s1: 1, spread: 0.7, outK: 0.15, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.3 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.08, spray: true, spray0: 0.1 }],
      env: { c: [0, [2.2, 1.9, 1.15, 1.5][i], 0], rx: [0.95, 0.8, 0.95, 0.5][i], ru: [1.1, 0.95, 0.8, 0.8][i], rl: [0.9, 0.8, 0.85, 0.7][i], lump: 0.4 },
      spray: { len: 0.4, ang: 0.75, droop: 0.05, face: 0.6, cover: [0.9, 0.8, 1.2, 0.7][i], gapMin: 0.2 }, flute: 0.03, scars: 0, gaps: 0.15, limber: 1.6,
      after: i > 1 ? null : B => { B.wood = [1.3, 1.1, 0.88]; for (const sd of [-1, 1]) B.limb([sd * 0.36, -0.3, 0.02 * sd], [sd * 0.35, [1.95, 1.7][i], 0], 0.028, 0.026, 7, 0, 0.6, 0.9); B.wood = [0.16, 0.16, 0.17]; for (const h of [0.9, 1.5]) for (const sd of [-1, 1]) B.limb([sd * 0.35, h, 0], [sd * 0.02, h + 0.02, 0.03 * sd], 0.008, 0.008, 3, 0, 0.8, 0.8); B.wood = null; } }) },
};
// what the month does to the ones that change (southern California: a late, long autumn, a short bare spell, spring by March): the leaves'
// tones, how many are dry, how many are on the tree at all (cover), and what's in flower (heads). Trees keep it for the session.
export function inSeason(name, atlas, month = 6) {
  const a = { ...atlas, tone: { ...atlas.tone } }, m = month, T = (b, s2, h, dry, cover) => { a.tone.b *= b; a.tone.s *= s2; a.tone.h += h; a.dry = dry; return cover; }; let cover = 1;
  if (name === 'sycamore') cover = m === 12 || m === 1 ? T(1.45, 1.5, -34, 0.55, 0.62) : m === 2 ? T(1.4, 1.2, -20, 0.7, 0.22) : m <= 4 ? T(1.5, 1.35, 4, 0, 0.8) : m <= 9 ? T(1.3, 1.25, 0, 0.06, 1) : T(1.4, 1.4, -18, 0.3, 0.9);
  else if (name === 'willow' || name === 'arroyo') cover = m === 12 || m === 1 ? T(1.12, 1.15, -20, 0.08, 0.72) : m === 2 ? T(1.2, 1.2, 0, 0, 0.6) : m <= 5 ? T(1.12, 1.15, 0, 0, 1) : m >= 10 ? T(1.08, 1.1, -12, 0.06, 0.92) : 1;
  else if (name === 'birch') cover = m === 11 || m === 12 ? T(1.4, 1.5, -38, 0.16, 0.6) : m <= 2 ? T(1.2, 1.2, -34, 0.6, 0.12) : m <= 4 ? T(1.15, 1.2, 4, 0, 0.85) : 1;
  else if (name === 'crape') { cover = m === 11 ? T(1.3, 1.6, -72, 0.08, 0.85) : m === 12 ? T(1.2, 1.5, -80, 0.35, 0.4) : m <= 2 ? T(1.1, 1.2, -76, 0.8, 0.06) : m === 3 ? T(1.2, 1.2, -20, 0, 0.5) : 1; if (m >= 6 && m <= 9) a.heads = { cells: [0, 2, 3, 5, 6], len: 0.2, col: [214, 92, 138] }; }
  else if (name === 'jacaranda') { cover = m === 3 || m === 4 ? T(1.15, 1.1, -26, 0.3, 0.6) : 1; if (m === 5 || m === 6) { a.heads = { cells: [0, 1, 2, 4, 5, 7], len: 0.3, col: [132, 112, 204] }; cover = 0.8; } }
  return { atlas: a, cover };
}
export const __crowns = { crown, CROWNS, Builder, rng, makeVariants }; // (for tools: grow one without a page; makeVariants(THREE, base, skip) for the palms, cypresses and pines, which have no crown)
const atlasSeed = name => 1000 + name.length * 31 + name.charCodeAt(0), treeSeed = (name, i) => 2000 + i * 17 + name.charCodeAt(1) * 7;
// one grown tree on its own, for tools/tree-lab.html: { geo, mats, atlas (the sprigs' canvas), stats }
export async function growOne(THREE, name, i = 0, { base = 'assets/pbr/atlas/', detail = 1, month = 6 } = {}) {
  const c = CROWNS[name], season = inSeason(name, c.atlas, month), sheet = await sheetImage(base, c.sheet), at = await sprayAtlas(sheet, leafBlobs(sheet), rng(atlasSeed(name)), season.atlas);
  const leaf = texFrom(THREE, at.cv), bark = await barkMat(THREE, base, c.bark); leaf.userData.bakeCut = 0.2;
  const r = rng(treeSeed(name, i)), B = new Builder(), P = c.make(r, i); B.sprayCells = at.cells; P.spray.cover *= season.cover; const stats = crown(B, r, P, detail);
  const mats = [new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, vertexColors: true }), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.75, side: THREE.DoubleSide, vertexColors: true })];
  return { geo: B.geometry(THREE), mats, atlas: at.cv, stats };
}

async function makeVariants(THREE, base, skip = new Set(), detail = 1, month = 6) {
  const r0 = rng(77);
  const names = new Set(['leafset013']); for (const [k, c] of Object.entries(CROWNS)) if (!skip.has(k)) names.add(c.sheet);
  const sheets = new Map(await Promise.all([...names].map(async n => [n, await sheetImage(base, n)]))), cyp = sheets.get('leafset013'); // cypress, pines: the narrow leaves, small and dark
  const card = async (sheet, o, seed) => { await idle(); return texFrom(THREE, twigCard(sheet, leafBlobs(sheet), rng(seed), o)); };
  const T = {
    cyp: await card(cyp, { twigs: 12, leaves: 1100, size: 16, dark: 0.88 }, 14),
    needle: texFrom(THREE, needleCard(rng(41))),
    barkPine: await barkMat(THREE, base, 'pine'),
    fan: texFrom(THREE, palmFanLeaf(rng(15))), date: texFrom(THREE, palmPinnaLeaf(rng(16))), dead: texFrom(THREE, palmPinnaLeaf(rng(17), true)), queen: texFrom(THREE, palmPinnaLeaf(rng(22), false, true)),
    bark: await barkMat(THREE, base, 'brown'),
    barkFan: texFrom(THREE, barkCanvas('fan', rng(20)), true, true), barkDate: texFrom(THREE, barkCanvas('date', rng(21)), true, true),
  };
  const mats = (bark, leaf) => [new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.5, roughness: 0.75, side: THREE.DoubleSide })];
  const S = {
    palm_fan: { trans: 0.25, sway: 0.006, list: [] }, palm_date: { trans: 0.25, sway: 0.008, list: [] }, palm_queen: { trans: 0.3, sway: 0.012, list: [] },
    cypress: { trans: 0.15, sway: 0.008, list: [] }, pine: { trans: 0.12, sway: 0.007, list: [] },
  };
  for (const [k, c] of Object.entries(CROWNS)) S[k] = { trans: c.trans, sway: c.sway, list: [] };
  const jobs = [], grow = (name, fn, bark, leaf) => skip.has(name) || jobs.push(() => { const B = new Builder(); fn(B); S[name].list.push({ geo: B.geometry(THREE), mats: mats(bark, leaf) }); });
  // palms, each its own: tall leaners curving back up, trimmed ones with a boot, young bushy ones still in their skirts
  const FAN = [{ height: 22, lean: 0.12, curve: 0.3, fronds: 30, boot: 1.6 }, { height: 14, lean: 0.05, fronds: 38, skirt: 3.6 }, { height: 26, lean: 0.32, curve: 0.65, fronds: 26, boot: 1.2 },
    { height: 9, lean: 0.2, curve: 0.25, fronds: 42, skirt: 2.4, frond: 1.1 }, { height: 18, lean: 0.24, fronds: 28, skirt: 1.3 }, { height: 24, lean: 0.08, curve: 0.5, fronds: 21, boot: 0.8, frond: 0.9 }];
  FAN.forEach((f, i) => { const r = rng(100 + i); grow('palm_fan', B => palm(B, r, { kind: 'fan', r0: 0.36, r1: 0.24, ...f }), T.barkFan, T.fan); });
  const DATE = [{ height: 7, lean: 0.04, fronds: 50 }, { height: 11, lean: 0.12, curve: 0.4, fronds: 40 }, { height: 4.5, lean: 0.06, fronds: 58, frond: 1.08 }];
  DATE.forEach((f, i) => { const r = rng(200 + i); grow('palm_date', B => palm(B, r, { kind: 'date', r0: 0.62, r1: 0.52, ...f }), T.barkDate, T.date); });
  const QUEEN = [{ height: 9, lean: 0.06, fronds: 16 }, { height: 12, lean: 0.16, curve: 0.5, fronds: 13, frond: 1.1 }];
  QUEEN.forEach((f, i) => { const r = rng(250 + i); grow('palm_queen', B => palm(B, r, { kind: 'queen', r0: 0.2, r1: 0.17, ...f }), T.barkFan, T.queen); });
  for (let i = 0; i < 2; i++) { const r = rng(600 + i); grow('cypress', B => cypress(B, r, [11, 14][i]), T.bark, T.cyp); }
  // pines: a tall young Jeffrey (a cone), an old one (a rounded, open crown high on a bare trunk), a spreading Coulter or
  // Torrey pine (low, broad, wind-shaped)
  const PINE = [{ height: 22, r0: 0.42, clear: 0.32, whorl: 1.1, spread: 4.6, rise: 0.35, sag: 0.35, round: false, tufts: 3, tuft: 1.4 },
    { height: 20, r0: 0.55, clear: 0.45, whorl: 1.3, spread: 5.2, rise: 0.4, sag: 0.25, round: true, tufts: 3, tuft: 1.5 },
    { height: 12, r0: 0.4, clear: 0.2, whorl: 1.0, spread: 5.5, rise: 0.55, sag: 0.15, round: true, tufts: 3, tuft: 1.6 }];
  PINE.forEach((f, i) => { const r = rng(800 + i); grow('pine', B => pine(B, r, f), T.barkPine, T.needle); });
  // the street and yard trees, limb by limb (crown): each species' sprigs painted once, its variants grown on them
  const bark = { grey: await barkMat(THREE, base, 'grey'), gum: await barkMat(THREE, base, 'gum'), syc: await barkMat(THREE, base, 'syc'), brown: T.bark, birch: await barkMat(THREE, base, 'birch') };
  for (const [name, c] of Object.entries(CROWNS)) {
    if (skip.has(name)) continue;
    const season = inSeason(name, c.atlas, month), sheet = sheets.get(c.sheet), at = await sprayAtlas(sheet, leafBlobs(sheet), rng(atlasSeed(name)), season.atlas), leafTex = texFrom(THREE, at.cv); leafTex.userData.bakeCut = 0.2;
    for (let i = 0; i < c.n; i++) { const r = rng(treeSeed(name, i)); grow(name, B => { B.sprayCells = at.cells; const P = c.make(r, i); P.spray.cover *= season.cover; crown(B, r, P, detail); }, bark[c.bark], leafTex); }
  }
  for (const j of jobs) { await idle(); j(); } // one tree at a time between frames
  for (const k of Object.keys(S)) if (!S[k].list.length) delete S[k];
  return S;
}

// ---------------------------------------------------------------- impostor baking
const BAKE_NRM_VS = /* glsl */`
varying vec3 vN; varying vec2 vUv2;
void main() { vUv2 = uv; vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
// (leaf normals point out of the crown on both faces, as in the near plants (patchNear): flipping the back faces lit half of
// every crown from the wrong side, and trees seen from above went black)
const BAKE_NRM_FS = /* glsl */`
uniform sampler2D map; uniform float useMap; varying vec3 vN; varying vec2 vUv2;
void main() { if (useMap > 0.0 && texture2D(map, vUv2).a < useMap) discard; vec3 n = normalize(vN) * (gl_FrontFacing || useMap > 0.0 ? 1.0 : -1.0); n.z = max(n.z, 0.05); gl_FragColor = vec4(normalize(n) * 0.5 + 0.5, useMap > 0.0 ? 1.0 : 0.0); }`; // (a: leaf, or wood and stone: vegetation.js draws them differently from afar)

function decodeDir(fx, fy) { const ax = (fx + 0.5) / G * 2 - 1, ay = (fy + 0.5) / G * 2 - 1; const d = [(ax + ay) * 0.5, 0, (ax - ay) * 0.5]; d[1] = 1 - Math.abs(d[0]) - Math.abs(d[2]); return norm(d); }

// opts.skip: species a real model now draws (assets/nature/veg.json), not grown
export async function growTrees(THREE, renderer, base = 'assets/pbr/atlas/', opts = {}) {
  const S = await makeVariants(THREE, base, opts.skip, opts.detail ?? 1, opts.month);
  if (!Object.keys(S).length) return new Map();
  // baked a few species at a time: one atlas of them all held ~400 MB of multisampled targets at once
  const out = new Map(); out.targets = []; let part = {}, nv = 0;
  const flush = async () => { if (!nv) return; const m = await speciesFrom(THREE, renderer, part, opts); for (const [k, v] of m) out.set(k, v); out.targets.push(...m.targets); part = {}; nv = 0; };
  for (const [k, sp] of Object.entries(S)) { if (nv && nv + sp.list.length > 8) await flush(); part[k] = sp; nv += sp.list.length; }
  await flush();
  return out;
}
// species records (vegetation library format) from { name: { trans, sway, list: [{ geo, mats }] } }, all baked into one
// impostor atlas (src/nature/rocks.js uses it too)
export async function speciesFrom(THREE, renderer, S, opts = {}) {
  const all = []; for (const [name, sp] of Object.entries(S)) sp.list.forEach((v, i) => all.push({ ...v, name, i })); // (the species' name, not the model's own: a stone is called round1)
  const cell = Math.round((opts.cell || 112) * LEAN.sheets / 8) * 8, cols = opts.cols || 4, rows = Math.ceil(all.length / cols), W = cols * G * cell, H = rows * G * cell;
  const rtA = new THREE.WebGLRenderTarget(W, H, { samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  rtA.texture.colorSpace = THREE.SRGBColorSpace;
  const rtN = new THREE.WebGLRenderTarget(W / 2, H / 2, { samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, cols * G, rows * G, 0, -10, 10); cam.position.set(0, 0, 5); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const meshesA = [], meshesN = [];
  all.forEach((v, k) => {
    const bx = k % cols, by = Math.floor(k / cols), bb = v.geo.boundingBox, c = [(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2];
    let R = 0; const P = v.geo.attributes.position; for (let i = 0; i < P.count; i++) R = Math.max(R, Math.hypot(P.getX(i) - c[0], P.getY(i) - c[1], P.getZ(i) - c[2]));
    R *= 1.02; v.block = [bx, by]; v.center = c; v.radius = R; v.height = bb.max.y; v.width = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    // (a leaf sheet can ask for a lower cut in the bake, bakeCut: a sprig shrunk to a few texels has under half cover, and at 0.5 the crown baked bare)
    const cut = m => m.alphaTest ? (m.map && m.map.userData.bakeCut) || m.alphaTest : 0;
    const matsA = v.mats.map(m => m.userData.bake ? m.userData.bake() : new THREE.MeshBasicMaterial({ map: m.map, vertexColors: true, alphaTest: cut(m), side: THREE.DoubleSide }));
    const matsN = v.mats.map(m => new THREE.ShaderMaterial({ vertexShader: BAKE_NRM_VS, fragmentShader: BAKE_NRM_FS, side: THREE.DoubleSide, uniforms: { map: { value: m.map }, useMap: { value: cut(m) } } }));
    const iA = new THREE.InstancedMesh(v.geo, matsA, G * G), iN = new THREE.InstancedMesh(v.geo, matsN, G * G);
    const m4 = new THREE.Matrix4(), rot = new THREE.Matrix4(), sc = new THREE.Matrix4(), tr = new THREE.Matrix4(), tc = new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2]);
    for (let fy = 0; fy < G; fy++) for (let fx = 0; fx < G; fx++) {
      const d = decodeDir(fx, fy), u = norm([0 - d[0] * d[1], 1 - d[1] * d[1], 0 - d[2] * d[1]]), rr = cross(u, d);
      rot.makeBasis(new THREE.Vector3(...rr), new THREE.Vector3(...u), new THREE.Vector3(...d)).transpose();
      sc.makeScale(0.5 / R, 0.5 / R, 0.5 / R); tr.makeTranslation(bx * G + fx + 0.5, by * G + fy + 0.5, 0);
      m4.copy(tr).multiply(sc).multiply(rot).multiply(tc); iA.setMatrixAt(fy * G + fx, m4); iN.setMatrixAt(fy * G + fx, m4);
    }
    iA.frustumCulled = iN.frustumCulled = false; meshesA.push(iA); meshesN.push(iN);
  });
  // one variant per pass with a frame between passes (the whole atlas in one go held the GPU for a long moment). The
  // game renders in between, so the renderer's state is borrowed only for each pass and handed straight back.
  const borrow = () => ({ rt: renderer.getRenderTarget(), auto: renderer.autoClear, col: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), sh: renderer.shadowMap.enabled });
  const giveBack = k => { renderer.setRenderTarget(k.rt); renderer.autoClear = k.auto; renderer.setClearColor(k.col, k.a); renderer.shadowMap.enabled = k.sh; };
  const pass = async (rt, list, col, ca) => {
    for (let i = 0; i < list.length; i++) {
      const k = borrow(); renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt);
      if (i === 0) { renderer.setClearColor(col, ca); renderer.clear(); }
      renderer.autoClear = false; scene.add(list[i]); renderer.render(scene, cam); scene.remove(list[i]); giveBack(k);
      if (i & 1) await pause();
    }
  };
  await pass(rtA, meshesA, new THREE.Color(0, 0, 0), 0); // onto transparent black: premultiplied, so edges and mips carry no background colour
  await pass(rtN, meshesN, new THREE.Color(0.5, 0.5, 1), 1); // facing you, and opaque: three multiplies a clear colour by its alpha, and at 0 the background was black, a wrong direction every leaf edge blended with (dark rims, dark thin crowns)
  for (const m of [...meshesA, ...meshesN]) { scene.remove(m); for (const mt of [].concat(m.material)) mt.dispose(); m.dispose(); }
  // the bake is antialiased (4 samples); keeping a multisampled target alive holds 4 more copies of the atlas in GPU
  // memory for nothing, so copy each into a plain one with mipmaps and let the multisampled one go
  const plain = (src, srgb, gain = 1) => { // gain: a thin crown shrunk to a few texels has under half cover, which the 0.5 cut in play would drop: lift it (colour with it, it's premultiplied)
    const dst = new THREE.WebGLRenderTarget(src.width, src.height, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); // (a depth nobody reads was 400 MB over all the sheets)
    if (srgb) dst.texture.colorSpace = THREE.SRGBColorSpace;
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { map: { value: src.texture }, gain: { value: gain } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; uniform float gain; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); gl_FragColor = t * min(gain, 1.0 / max(t.a, 1e-3)); if (gain == 1.0) gl_FragColor = t; }' }));
    q.frustumCulled = false; const sc2 = new THREE.Scene(); sc2.add(q);
    renderer.setRenderTarget(dst); renderer.render(sc2, cam); renderer.getContext().finish(); /* the copy done before its source goes: without it some drivers dropped every second one, and those trees were lit black */ q.geometry.dispose(); q.material.dispose(); src.dispose(); return dst;
  };
  const k = borrow(); renderer.autoClear = true; renderer.shadowMap.enabled = false;
  const tA = plain(rtA, true, opts.gain ?? 1.7), tN = plain(rtN, false);
  giveBack(k);
  // species records in the vegetation library's format (veg.json + loaded textures)
  const out = new Map();
  for (const [name, sp] of Object.entries(S)) {
    const vs = all.filter(v => v.name === name);
    out.set(name, { name, G, cell, blocks: [cols, rows], trans: sp.trans, sway: sp.sway, alb: tA.texture, nrm: tN.texture, procedural: true, premul: true,
      variants: vs.map(v => ({ name: name + v.i, block: v.block, center: v.center, radius: v.radius, height: v.height, width: v.width, lod: true })),
      lods: vs.map(v => ({ geo: v.geo, mats: v.mats, ...(v.lo ? { thin: v.lo } : {}) })) });
  }
  press(tA.texture, true, tA); press(tN.texture, true, tN); out.targets = [tA, tN];
  return out;
}

// ---------------------------------------------------------------- Poway's wild shrubs, grown in code
// Scrub oak, laurel sumac (chapbig) and lemonade berry (chap) are grown sprig by sprig with the trees (CROWNS); the rest
// of the hills' plants are grown here, each a few
// stems and twigs out to sprigs painted in code for its leaf, real size, and baked into impostors like the trees:
//   sage     coastal sage scrub: California sagebrush (grey-green threads), buckwheat (dark needles, rust seed heads),
//            white sage (silver leaves, pale wands), black sage (dark leaves, whorls of dry seed balls), deerweed (wiry
//            green-brown broom), chaparral yucca (a rosette of grey-green spears and last year's dry stalk)
//   chamise  chaparral: chamise (olive-black needle bundles under rust flower heads), ceanothus (small dark leaves),
//            manzanita (grey-green leaves on twisting red-mahogany limbs), toyon (big, dark and glossy, red winter berries)
// Their variants are what src/nature/wild.js plants; SHRUBS lists them by name: SHRUBS.sage.buckwheat -> [variants].
export const SHRUBS = {
  sage: { sagebrush: [0, 1], buckwheat: [2, 3], whitesage: [4], blacksage: [5], deerweed: [6], yucca: [7] },
  chamise: { chamise: [0, 1], ceanothus: [2], manzanita: [3, 4], toyon: [5] },
};
// eight sprigs (256 x 512 px each, o.sz metres tall) painted in code: a stem or a few from the foot, leaves of one kind
// along them (o.leaf: thread, needle, oval, lance, round; o.size metres long), and flowers or fruit at the tips (o.flower)
// clippings of the real species, grown leaf by leaf with PolyPlant and drawn into one picture (tools/nature/pack_sprigs.mjs): 4 x 2 cells, the stem at the foot of each
async function sprigPhoto(base, name) {
  const im = await createImageBitmap(await (await fetch(base + '../../nature/sprig_' + name + '.webp')).blob()), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0); im.close?.();
  return { cv, cells: Array.from({ length: 8 }, (_, c) => [(c % 4) / 4, 0.5 - (c >> 2) * 0.5, (c % 4 + 1) / 4, 1 - (c >> 2) * 0.5]) };
}
async function sprigSheet(r, o) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d', { willReadFrequently: true }), cells = [], k = 512 / o.sz; g.lineCap = 'round';
  const tone = (c, a, b) => { const q = a + r() * b; return `rgb(${c.map(v => Math.max(0, Math.min(255, v * q | 0))).join(',')})`; }, any = a => a[Math.floor(r() * a.length)];
  for (let c = 0; c < 8; c++) {
    const x0 = (c % 4) * 256, y0 = (c >> 2) * 512, pts = []; g.save(); g.beginPath(); g.rect(x0 + 2, y0 + 2, 252, 508); g.clip();
    const stem = (x, y, a, len, w, d) => { const n = Math.max(5, Math.round(len / 22));
      for (let s = 0; s < n; s++) { a += (r() - 0.5) * (o.wig ?? 0.22) - (a + Math.PI / 2) * 0.04; const nx = x + Math.cos(a) * len / n, ny = y + Math.sin(a) * len / n; if (nx < x0 + 10 || nx > x0 + 246 || ny < y0 + 12) break;
        g.strokeStyle = o.stem || 'rgb(92,76,58)'; g.lineWidth = Math.max(1.2, w * (1 - s / n * 0.7)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; pts.push([x, y, a, 1 - (y - y0) / 512, s / n]);
        if (d < 1 && s > 1 && r() < (o.fork ?? 0.55)) stem(x, y, a + (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.35), len * (0.3 + r() * 0.3) * (1 - s / n * 0.5), w * 0.6, d + 1); } };
    for (let s = 0, n = o.stems ?? 2; s < n; s++) stem(x0 + 128 + (r() - 0.5) * 26, y0 + 509, -Math.PI / 2 + (s - (n - 1) / 2) * (o.spread ?? 0.32) + (r() - 0.5) * 0.2, 430 * (0.8 + r() * 0.25), (o.stemW ?? 0.006) * k, 0);
    const L = o.size * k, shape = { lance: 0.17, round: 0.44, oval: 0.29 }[o.leaf], leaves = o.leaves ?? 260;
    for (let i = 0; i < leaves; i++) {
      const [px, py, pa] = any(pts), s = L * (0.65 + r() * 0.6), sd = r() < 0.5 ? -1 : 1, back = i / leaves, col = any(o.col), x = px + (r() - 0.5) * 5, y = py + (r() - 0.5) * 5; let a = o.vert ? -Math.PI / 2 + (r() - 0.5) * 1.1 : pa + sd * (0.45 + r() * 0.75); // (the ones painted first lie behind, darker)
      const m = 5 + s * (shape || 0.1) * 0.8, out = b => { const u = x + Math.cos(b) * s, v = y + Math.sin(b) * s; return u < x0 + m || u > x0 + 256 - m || v < y0 + m; }; if (out(a)) { a = Math.PI - a; if (out(a)) { a = -Math.PI / 2; if (out(a)) continue; } } // (no leaf over the picture's edge: cut off there the sprays had straight sides)
      if (o.photo) { const P = o.photo, b = any(P.blobs), im = P.tones[Math.min(P.tones.length - 1, Math.floor((0.15 + back * 0.55 + r() * 0.3) * P.tones.length))], w = s * b[2] / b[3]; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); if (sd < 0) g.scale(-1, 1); g.drawImage(im, b[0] / 2, b[1] / 2, b[2] / 2, b[3] / 2, -w / 2, -s, w, s); g.restore(); continue; } // a photographed sprig
      if (!shape) { g.strokeStyle = tone(col, 0.6 + back * 0.3, 0.35); g.lineWidth = o.lw ?? 2; const n = o.leaf === 'needle' ? 4 : 3; for (let f = 0; f < n; f++) { const b = a + (f - (n - 1) / 2) * 0.34; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * s * 0.5, y + Math.sin(b) * s * 0.5, x + Math.cos(b + 0.15 * sd) * s, y + Math.sin(b + 0.15 * sd) * s); g.stroke(); } continue; }
      g.save(); g.translate(x, y); g.rotate(a); const w = s * shape * (0.7 + r() * 0.5); // each leaf turned its own way to you: narrower or broader
      g.fillStyle = tone(col, 0.55 + back * 0.3, 0.4); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.45, -w * 1.25, s, 0); g.quadraticCurveTo(s * 0.45, w * 1.25, 0, 0); g.fill();
      g.fillStyle = 'rgba(255,255,235,0.13)'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.45, -w * 1.25, s, 0); g.closePath(); g.fill(); // the half that catches the light
      if (s > 12) { g.strokeStyle = o.rib || 'rgba(225,225,180,0.4)'; g.lineWidth = Math.max(0.8, s * 0.03); g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 0.92, 0); g.stroke(); } g.restore();
    }
    const F = o.flower; if (F && c % 8 < (F.cells ?? 6)) for (let i = 0; i < F.n; i++) {
      const [px, py, pa, h] = any(pts); if (h < (F.minT ?? 0.55)) { if (r() < 0.8) i -= 0.7; continue; }
      if (F.kind === 'wand' || F.kind === 'whorl') { // a stalk standing out of the crown: white sage's pale wands, black sage's whorls of seed balls
        const len = F.len * k * (0.7 + r() * 0.5), ex = px + (r() - 0.5) * 30, ey = Math.max(y0 + 6, py - len); g.strokeStyle = F.stalk; g.lineWidth = 2.4; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke();
        for (let q = 0; q < F.dots; q++) { const f = 0.2 + 0.8 * q / F.dots, x = px + (ex - px) * f, y = py + (ey - py) * f, n = F.kind === 'whorl' ? 14 : 3, w = F.dot * k; for (let e = 0; e < n; e++) { g.fillStyle = tone(any(F.col), 0.7, 0.5); g.beginPath(); g.arc(x + (r() - 0.5) * w * 2, y + (r() - 0.5) * w * 1.3, w * (0.3 + r() * 0.3), 0, TAU); g.fill(); } }
      } else if (F.kind === 'spike') { // a bottlebrush's flower: red bristles all round the twig
        const L = F.len * k, w = F.r * k; for (let q = 0; q < 110; q++) { const f = r(), x = px + Math.cos(pa) * L * f, y = py + Math.sin(pa) * L * f, b = pa + (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.8), l = w * (0.6 + r() * 0.5); g.strokeStyle = tone(any(F.col), 0.65, 0.55); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
      } else for (let d = 0; d < (F.dots ?? 10); d++) { const w = F.r * k; g.fillStyle = tone(any(F.col), 0.65, 0.55); g.beginPath(); g.arc(px + (r() - 0.5) * w * 2, py + (r() - 0.6) * w * 1.5, F.dot * k * (0.6 + r() * 0.6), 0, TAU); g.fill(); } // heads, panicles, berry clusters
    }
    g.restore(); cells.push([x0 / 1024, 1 - (y0 + 512) / 1024, (x0 + 256) / 1024, 1 - y0 / 1024]); await idle();
  }
  return { cv, cells };
}
function yuccaLeaf(r) { // one leaf of chaparral yucca: a long stiff spear, grey-green, a dark spine at the tip
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  for (let k = 0; k < 3; k++) { const x0 = 10 + k * 18 + r() * 4, tone = 0.85 + r() * 0.3;
    g.fillStyle = `rgb(${Math.round(128 * tone)},${Math.round(142 * tone)},${Math.round(122 * tone)})`; g.beginPath(); g.moveTo(x0, 512); g.lineTo(x0 + 9, 512); g.lineTo(x0 + 5, 30); g.closePath(); g.fill();
    g.fillStyle = 'rgb(58,46,36)'; g.beginPath(); g.moveTo(x0 + 3.5, 60); g.lineTo(x0 + 6, 60); g.lineTo(x0 + 5, 8); g.closePath(); g.fill(); }
  return c;
}
function stalkCard(r) { // last year's yucca stalk: dry seed capsules up a pale stem
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  g.strokeStyle = 'rgb(150,128,96)'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 512); g.lineTo(64, 20); g.stroke();
  for (let y = 40; y < 300; y += 6) { const w = 34 * Math.sin((y - 40) / 260 * Math.PI) + 6; for (const s of [-1, 1]) { g.fillStyle = `rgb(${110 + r() * 40},${90 + r() * 30},${62 + r() * 20})`; g.beginPath(); g.ellipse(64 + s * w * (0.4 + r() * 0.6), y + r() * 4, 4 + r() * 3, 6 + r() * 3, 0, 0, Math.PI * 2); g.fill(); } }
  return c;
}
// a shrub's form, for crown(): o.stems stems from the root, leaves from o.lift (manzanita and toyon stand on their limbs)
// up to o.h, o.w across; o.flat squashes the top, o.up: the sprigs stand upright; o.sz a sprig's length, o.cover how thick
function bush(r, o) {
  const H = o.h, L = o.lift || 0, up = o.up ? 1 : 0, R = o.w / 2;
  return { stems: { n: o.stems, lean: Math.min(1.0, Math.atan2(R * 0.75, H * 0.6)) },
    lv: [{ len: H * 0.6, r0: o.stemR * Math.sqrt(o.stems) * 0.8, segs: 3, sides: o.stemR > 0.04 ? 6 : 4, wig: o.twist ? 0.7 : 0.4, up: 0.08, taper: 0.5, kids: 4, s0: Math.max(0.08, L / H), s1: 1, spread: 0.65, outK: 0.35, upK: 0.15 + up * 0.3, rr: 0.65, spray: !L, spray0: 0.4 },
      { len: H * 0.45, segs: 2, sides: 3, wig: 0.4, up: 0.06 + up * 0.15, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.8 - up * 0.3, outK: 0.25, ratio: 0.6, rr: 0.6, spray: true, spray0: 0.2 },
      { segs: 1, sides: 0, wig: 0.3, up: up * 0.2, taper: 0.5, minLen: 0.08, spray: true, spray0: 0.1 }], // (no bark on the twigs: the sprigs' own painted stems are it)
    env: { c: [0, L + (H - L) * 0.42, 0], rx: R * (0.92 + r() * 0.16), ru: (H - L) * 0.56, rl: (H - L) * 0.46, lump: o.lump ?? 0.32, clip: o.clip, rz: o.rz, flat: o.flat ? 1 - o.flat * 0.5 : null },
    spray: { len: o.sz, ang: 0.8 - up * 0.45, droop: -0.12 - up * 0.25, face: 0.55, cover: o.cover ?? 1.7, gapMin: 0.05 }, bend: 0.55, plain: true };
}
function rosette(B, r, o) { // chaparral yucca: o.n spears from one point, a dome o.r across, and the dry stalk (o.stalk metres) beside it
  B.crownR = o.r;
  const cc = [0, o.r * 0.35, 0];
  for (let k = 0; k < o.n; k++) {
    const az = k * 2.39996 + r() * 0.2, el = 0.15 + (k / o.n) * 1.25 + (r() - 0.5) * 0.15, L = o.r * (0.85 + r() * 0.3) * (1 - (k / o.n) * 0.25);
    const d = norm([Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)]), mid = add([0, 0.05, 0], d, L * 0.5), rt = norm(cross([0, 1, 0], d).some(Math.abs) ? cross([0, 1, 0], d) : [1, 0, 0]);
    B.card(mid, rt.map(x => x * 0.045), d.map(x => x * L * 0.5), cc, 0.85 + r() * 0.15, [0, 0, 1, 1], 0.35);
  }
  B.spears = B.g[1].p.length / 3; /* vertices of spears: the stalk's cards come after */
  if (o.stalk) { const lean = [(r() - 0.5) * 0.25, 1, (r() - 0.5) * 0.25], top = add([0.05, 0, 0], norm(lean), o.stalk); B.limb([0.05, 0.2, 0], top, 0.035, 0.018, 4, 0, 0.6, 0.8);
    for (const a of [0, Math.PI / 2]) B.card(add(top, norm(lean), -o.stalk * 0.32), [Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], norm(lean).map(x => x * o.stalk * 0.3), add(top, [0, -1, 0], o.stalk * 0.3), 0.95, [0, 0, 1, 1], 0.2); }
}
export async function growShrubs(THREE, renderer, opts = {}) {
  const wax = 'rgb(120,112,96)', C = [ // sizes in metres
    // coastal sage scrub
    { sp: 'sage', form: { h: 1.1, w: 1.5, stems: 8, stemR: 0.018, flat: 0.2, sz: 0.36 }, tex: { grown: 'sagebrush', leaf: 'thread', col: [[150, 160, 130], [136, 148, 118], [166, 170, 142], [128, 136, 112]], stem: wax, stemW: 0.004, stems: 3, size: 0.034, leaves: 520, lw: 1.8 } }, // California sagebrush: grey-green threads
    { sp: 'sage', form: { h: 1.5, w: 1.7, stems: 9, stemR: 0.02, sz: 0.4 }, tex: { grown: 'sagebrush', leaf: 'thread', col: [[142, 152, 124], [158, 164, 136], [124, 132, 108]], stem: wax, stemW: 0.004, stems: 3, size: 0.036, leaves: 500, lw: 1.8 } },
    { sp: 'sage', form: { h: 0.8, w: 1.4, stems: 9, stemR: 0.014, flat: 0.4, sz: 0.32 }, tex: { grown: 'buckwheat', leaf: 'needle', col: [[70, 82, 50], [84, 92, 58], [96, 98, 62]], stem: 'rgb(112,84,62)', stemW: 0.004, stems: 3, size: 0.013, leaves: 420, flower: { n: 9, cells: 7, col: [[150, 88, 55], [128, 70, 45], [168, 112, 78], [196, 166, 136]], r: 0.016, dot: 0.003, dots: 46, minT: 0.62 } } }, // buckwheat, its heads gone rust
    { sp: 'sage', form: { h: 1.0, w: 1.9, stems: 11, stemR: 0.016, flat: 0.35, sz: 0.38 }, tex: { grown: 'coyote', leaf: 'round', col: [[72, 84, 50], [84, 96, 58]], stem: 'rgb(104,88,68)', stemW: 0.004, stems: 3, size: 0.02, leaves: 420 } }, // coyote brush: a low, broad, bright green mound
    { sp: 'sage', form: { h: 1.0, w: 1.3, stems: 9, stemR: 0.013, up: true, sz: 0.38 }, tex: { grown: 'monkeyflower', leaf: 'lance', col: [[70, 82, 46], [84, 94, 54]], stem: 'rgb(110,88,64)', stemW: 0.004, stems: 3, size: 0.045, leaves: 170 } }, // sticky monkeyflower: dark narrow leaves, the last flowers dried orange-brown
    { sp: 'sage', form: { h: 1.3, w: 1.5, stems: 8, stemR: 0.018, up: true, sz: 0.42 }, tex: { grown: 'whitesage', leaf: 'lance', col: [[196, 200, 186], [180, 188, 172], [206, 206, 194]], stem: 'rgb(170,160,140)', stemW: 0.005, stems: 2, size: 0.06, leaves: 90, vert: true, rib: 'rgba(160,168,150,0.5)', flower: { kind: 'wand', cells: 5, n: 2, len: 0.2, stalk: 'rgb(190,180,158)', col: [[200, 192, 172], [176, 166, 146]], dot: 0.004, dots: 22, minT: 0.45 } } }, // white sage: silver leaves in upright tufts, pale wands
    { sp: 'sage', form: { h: 1.3, w: 1.6, stems: 9, stemR: 0.018, sz: 0.38 }, tex: { grown: 'blacksage', leaf: 'lance', col: [[62, 74, 46], [74, 84, 52], [70, 72, 46]], stem: 'rgb(84,70,54)', stemW: 0.004, stems: 2, size: 0.03, leaves: 190, flower: { kind: 'whorl', cells: 5, n: 3, len: 0.16, stalk: 'rgb(70,56,42)', col: [[66, 50, 38], [84, 64, 46]], dot: 0.011, dots: 4, minT: 0.45 } } }, // black sage
    { sp: 'sage', form: { h: 0.9, w: 1.1, stems: 12, stemR: 0.009, up: true, sz: 0.36, cover: 1.3 }, tex: { leaf: 'thread', col: [[96, 104, 58], [120, 110, 62], [140, 118, 70], [110, 96, 60]], stem: 'rgb(116,108,62)', stemW: 0.003, stems: 6, spread: 0.12, fork: 0.35, size: 0.011, leaves: 200, lw: 1.6, flower: { n: 12, col: [[190, 140, 60], [160, 100, 50]], r: 0.006, dot: 0.003, dots: 5, minT: 0.35 } } }, // deerweed: a wiry broom
    { sp: 'sage', grow: (B, r) => rosette(B, r, { n: 46, r: 0.6, stalk: 2.4 }), yucca: true }, // chaparral yucca
    // chaparral
    { sp: 'chamise', form: { h: 2.0, w: 2.3, stems: 10, stemR: 0.028, up: true, sz: 0.46 }, tex: { grown: 'chamise', leaf: 'needle', col: [[64, 72, 40], [72, 78, 44], [56, 64, 36], [84, 88, 50]], stem: 'rgb(98,76,58)', stemW: 0.005, stems: 3, spread: 0.24, size: 0.012, leaves: 620, flower: { n: 9, cells: 5, col: [[112, 76, 54], [126, 88, 62], [98, 70, 50]], r: 0.022, dot: 0.0025, dots: 44, minT: 0.68 } } }, // chamise: wands of needle bundles, the flower heads gone rust-brown
    { sp: 'chamise', form: { h: 2.8, w: 2.7, stems: 11, stemR: 0.034, up: true, sz: 0.52 }, tex: { grown: 'chamise', leaf: 'needle', col: [[60, 68, 38], [70, 76, 42], [82, 86, 50]], stem: 'rgb(98,76,58)', stemW: 0.005, stems: 3, spread: 0.24, size: 0.012, leaves: 640, flower: { n: 8, cells: 4, col: [[108, 74, 52], [122, 84, 60]], r: 0.022, dot: 0.0025, dots: 44, minT: 0.68 } } },
    { sp: 'chamise', form: { h: 2.2, w: 2.7, stems: 9, stemR: 0.03, flat: 0.25, sz: 0.4, cover: 1.9 }, tex: { leaf: 'round', col: [[46, 62, 36], [54, 70, 40], [60, 72, 44], [70, 84, 50]], stem: 'rgb(96,86,74)', stemW: 0.005, stems: 2, size: 0.056, leaves: 84, sheet: 'leafset002', dark: 0.62 } }, // ceanothus: small round leaves on stiff grey twigs
    { sp: 'chamise', form: { h: 2.4, w: 2.9, stems: 6, stemR: 0.06, lift: 0.5, twist: true, sz: 0.4 }, bark: 'manz', tex: { leaf: 'oval', col: [[118, 132, 98], [104, 120, 88], [130, 140, 108]], stem: 'rgb(122,52,36)', stemW: 0.006, stems: 2, size: 0.038, leaves: 120, vert: true, rib: 'rgba(190,196,150,0.45)' } }, // manzanita: grey-green leaves held edge-up on red limbs
    { sp: 'chamise', form: { h: 3.4, w: 3.5, stems: 7, stemR: 0.08, lift: 0.8, twist: true, sz: 0.46 }, bark: 'manz', tex: { leaf: 'oval', col: [[112, 128, 94], [124, 136, 104]], stem: 'rgb(122,52,36)', stemW: 0.006, stems: 2, size: 0.04, leaves: 125, vert: true, rib: 'rgba(190,196,150,0.45)' } },
    { sp: 'chamise', form: { h: 3.6, w: 3.5, stems: 8, stemR: 0.06, lift: 0.4, sz: 0.5 }, tex: { leaf: 'lance', col: [[50, 72, 40], [60, 82, 46], [56, 70, 42], [74, 94, 54]], stem: 'rgb(90,76,60)', stemW: 0.006, stems: 2, size: 0.074, leaves: 64, sheet: 'leafset022', dark: 0.68, flower: { n: 3, cells: 3, col: [[170, 32, 28], [190, 52, 30], [150, 30, 26]], r: 0.03, dot: 0.0055, dots: 30, minT: 0.6 } } }, // toyon: big dark leaves, bunches of red berries for the winter
    // the yards: what people here plant along the front of a house
    { sp: 'shrub', form: { h: 1.0, w: 1.2, stems: 9, stemR: 0.013, sz: 0.3, cover: 2 }, tex: { leaf: 'oval', col: [[50, 72, 40], [62, 84, 46], [76, 94, 52], [98, 88, 54]], stem: 'rgb(92,76,60)', stemW: 0.004, stems: 2, size: 0.046, leaves: 88, sheet: 'leafset022', dark: 0.72, flower: { n: 4, cells: 4, col: [[238, 218, 216], [226, 184, 188]], r: 0.026, dot: 0.005, dots: 26, minT: 0.7 } } }, // Indian hawthorn: dark leathery domes, pale pink blossom
    { sp: 'shrub', form: { h: 0.95, w: 1.05, stems: 10, stemR: 0.011, sz: 0.26, cover: 2.5 }, tex: { grown: 'boxwood', leaf: 'round', col: [[76, 106, 50], [92, 122, 56], [112, 140, 68]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.06, leaves: 210, sheet: 'leafset002', dark: 0.9 } }, // boxwood: small bright leaves, clipped tight
    { sp: 'shrub', form: { h: 2.1, w: 1.9, stems: 13, stemR: 0.02, up: true, sz: 0.46, cover: 1.9 }, tex: { grown: 'oleander', leaf: 'lance', col: [[66, 90, 52], [78, 102, 60], [58, 80, 48]], stem: 'rgb(118,108,84)', stemW: 0.005, stems: 2, size: 0.13, leaves: 105, sheet: 'leaf_willow', dark: 0.85, rib: 'rgba(200,214,160,0.5)', flower: { n: 3, cells: 5, col: [[222, 98, 130], [238, 146, 166], [206, 78, 112]], r: 0.04, dot: 0.011, dots: 18, minT: 0.72 } } }, // oleander: long narrow leaves, pink flowers at the ends
    { sp: 'shrub', form: { h: 0.95, w: 1.25, stems: 12, stemR: 0.011, up: true, sz: 0.34, cover: 1.9 }, tex: { grown: 'rosemary', leaf: 'needle', col: [[86, 104, 76], [104, 120, 92], [74, 92, 66]], stem: 'rgb(120,104,82)', stemW: 0.004, stems: 4, spread: 0.2, size: 0.021, leaves: 460, flower: { n: 9, cells: 5, col: [[118, 128, 192], [142, 150, 206]], r: 0.009, dot: 0.003, dots: 9, minT: 0.45 } } }, // rosemary, a haze of blue
    { sp: 'shrub', form: { h: 0.8, w: 1.4, stems: 11, stemR: 0.01, flat: 0.25, sz: 0.3, cover: 2.1 }, tex: { leaf: 'oval', col: [[72, 98, 50], [86, 112, 58], [98, 122, 66]], stem: 'rgb(110,96,66)', stemW: 0.0035, stems: 2, size: 0.038, leaves: 125, flower: { n: 8, cells: 7, col: [[238, 184, 52], [234, 124, 52], [208, 84, 122]], r: 0.014, dot: 0.0042, dots: 24, minT: 0.55 } } }, // lantana: yellow, orange and pink buttons
    { sp: 'shrub', form: { h: 2.0, w: 2.3, stems: 8, stemR: 0.026, sz: 0.44, cover: 1.8 }, tex: { leaf: 'oval', col: [[70, 98, 48], [84, 112, 56]], stem: 'rgb(110,88,66)', stemW: 0.005, stems: 2, size: 0.055, leaves: 110, flower: { n: 11, cells: 7, col: [[176, 34, 112], [194, 54, 130], [150, 26, 96], [208, 88, 152]], r: 0.032, dot: 0.011, dots: 18, minT: 0.45 } } }, // bougainvillea: magenta over green (all magenta it was a pink wall)
    { sp: 'shrub', form: { h: 1.4, w: 1.55, stems: 9, stemR: 0.018, sz: 0.34, cover: 2.1 }, tex: { leaf: 'lance', col: [[130, 142, 98], [152, 160, 118], [102, 120, 78], [176, 178, 140]], stem: 'rgb(112,100,80)', stemW: 0.004, stems: 2, size: 0.056, leaves: 122, rib: 'rgba(226,226,190,0.55)' } }, // variegated pittosporum: grey-green edged in cream
    { sp: 'shrub', form: { h: 1.8, w: 1.5, stems: 9, stemR: 0.02, up: true, sz: 0.4, cover: 2 }, tex: { leaf: 'oval', col: [[58, 82, 44], [70, 94, 50], [80, 104, 58]], stem: 'rgb(104,80,62)', stemW: 0.0045, stems: 2, size: 0.07, leaves: 78, flower: { n: 9, cells: 8, col: [[152, 56, 42], [174, 78, 54], [134, 46, 38]], r: 0.028, dot: 0.012, dots: 10, minT: 0.78 } } }, // red-tip photinia: the new leaves copper red
    // roadsides, fences and old cuts: the first brush back on bare ground
    { sp: 'bush', form: { h: 1.4, w: 1.8, stems: 10, stemR: 0.016, sz: 0.38, cover: 1.9 }, tex: { leaf: 'oval', col: [[86, 104, 54], [98, 116, 62], [114, 126, 72]], stem: 'rgb(116,98,72)', stemW: 0.004, stems: 3, size: 0.02, leaves: 430, flower: { n: 6, cells: 4, col: [[214, 204, 178], [196, 184, 156]], r: 0.018, dot: 0.003, dots: 30, minT: 0.65 } } }, // coyote brush, going to seed
    { sp: 'bush', form: { h: 1.6, w: 1.4, stems: 13, stemR: 0.011, up: true, sz: 0.44, cover: 1.6 }, tex: { leaf: 'thread', col: [[92, 114, 54], [106, 124, 60], [82, 100, 50]], stem: 'rgb(98,112,60)', stemW: 0.003, stems: 6, spread: 0.12, fork: 0.4, size: 0.022, leaves: 340, lw: 1.7 } }, // broom baccharis: a bright green broom
    { sp: 'bush', form: { h: 0.9, w: 1.1, stems: 11, stemR: 0.01, up: true, sz: 0.32, cover: 1.8 }, tex: { leaf: 'needle', col: [[104, 114, 66], [122, 128, 78]], stem: 'rgb(122,106,76)', stemW: 0.0035, stems: 4, size: 0.017, leaves: 340, flower: { n: 9, cells: 7, col: [[206, 164, 58], [184, 142, 62], [170, 140, 92]], r: 0.012, dot: 0.0035, dots: 18, minT: 0.68 } } }, // goldenbush
    { sp: 'bush', form: { h: 0.8, w: 1.15, stems: 12, stemR: 0.01, sz: 0.34, cover: 1.2 }, tex: { leaf: 'thread', col: [[138, 118, 90], [154, 134, 104], [120, 102, 78]], stem: 'rgb(124,106,82)', stemW: 0.003, stems: 5, size: 0.02, leaves: 170, lw: 1.5 } }, // last year's brush, dry and brown
    { sp: 'bottlebrush', form: { h: 2.4, w: 2.0, stems: 9, stemR: 0.026, up: true, sz: 0.42, cover: 1.8 }, tex: { leaf: 'lance', col: [[84, 104, 62], [98, 118, 72], [112, 122, 82]], stem: 'rgb(118,98,76)', stemW: 0.0045, stems: 3, size: 0.07, leaves: 122, flower: { kind: 'spike', n: 2.4, cells: 6, len: 0.1, r: 0.03, col: [[196, 30, 34], [214, 48, 44], [170, 22, 30]], minT: 0.6 } } }, // bottlebrush: narrow leaves, red brushes
    { sp: 'bottlebrush', form: { h: 3.3, w: 2.7, stems: 4, stemR: 0.055, lift: 0.9, sz: 0.5, cover: 1.8 }, tex: { leaf: 'lance', col: [[88, 108, 64], [102, 120, 74]], stem: 'rgb(118,98,76)', stemW: 0.0045, stems: 3, size: 0.076, leaves: 128, flower: { kind: 'spike', n: 2, cells: 5, len: 0.11, r: 0.032, col: [[200, 34, 36], [180, 26, 32]], minT: 0.55 } } },
    { sp: 'iceplant', form: { h: 0.26, w: 1.5, stems: 16, stemR: 0.006, flat: 0.5, sz: 0.2, cover: 2.2 }, tex: { leaf: 'thread', col: [[104, 126, 66], [122, 142, 78], [138, 150, 90], [158, 112, 76]], stem: 'rgb(140,110,80)', stemW: 0.004, stems: 3, size: 0.05, leaves: 110, lw: 6, flower: { n: 5, cells: 5, col: [[206, 58, 150], [226, 96, 176]], r: 0.013, dot: 0.0055, dots: 18, minT: 0.35 } } }, // ice plant: a mat of fat fingers, magenta daisies
    { sp: 'iceplant', form: { h: 0.32, w: 1.2, stems: 14, stemR: 0.006, flat: 0.4, sz: 0.2, cover: 2.2 }, tex: { leaf: 'thread', col: [[96, 118, 60], [114, 134, 72], [150, 100, 70]], stem: 'rgb(140,110,80)', stemW: 0.004, stems: 3, size: 0.055, leaves: 105, lw: 6 } },
    // kept in shape with shears
    { sp: 'clipped', form: { h: 1.5, w: 0.86, stems: 11, stemR: 0.012, up: true, sz: 0.2, cover: 3.4, clip: 'cone' }, tex: { grown: 'rosemary', leaf: 'needle', col: [[96, 118, 50], [112, 134, 58], [84, 104, 44]], stem: 'rgb(110,92,62)', stemW: 0.004, stems: 4, spread: 0.2, size: 0.021, leaves: 460 } },
    { sp: 'clipped', form: { h: 1.2, w: 1.35, stems: 12, stemR: 0.013, sz: 0.2, cover: 3.4, lump: 0.05 }, tex: { grown: 'boxwood', leaf: 'round', col: [[84, 112, 46], [100, 128, 54], [118, 142, 62]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.06, leaves: 210, sheet: 'leafset002', dark: 0.95 } },
    { sp: 'clipped', form: { h: 0.8, w: 1.04, stems: 14, stemR: 0.011, sz: 0.18, cover: 3.2, clip: 'box', rz: 0.62 }, tex: { grown: 'boxwood', leaf: 'round', col: [[70, 98, 46], [84, 112, 52], [98, 124, 60]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.06, leaves: 210, sheet: 'leafset002', dark: 0.85 } },
  ];
  const base = opts.base || 'assets/pbr/atlas/', T = { bark: await barkMat(THREE, base, 'brown'), manz: await barkMat(THREE, base, 'manz'), yucca: texFrom(THREE, yuccaLeaf(rng(63))), stalk: texFrom(THREE, stalkCard(rng(64))) };
  const S = { sage: { trans: 0.22, sway: 0.014, list: [] }, chamise: { trans: 0.16, sway: 0.01, list: [] }, shrub: { trans: 0.2, sway: 0.008, list: [] }, bush: { trans: 0.2, sway: 0.014, list: [] }, bottlebrush: { trans: 0.2, sway: 0.014, list: [] }, iceplant: { trans: 0.18, sway: 0.002, list: [] }, clipped: { trans: 0.14, sway: 0.003, list: [] } };
  for (let i = 0; i < C.length; i++) {
    await idle(); const c = C[i], r = rng(1100 + i), B = new Builder();
    if (c.yucca) { c.grow(B, r); // the stalk's capsule cards went into the leaves after the spears: split them into a third group of their own
      const L = B.g[1], K = B.spears; B.g[2] = { p: L.p.splice(K * 3), n: L.n.splice(K * 3), u: L.u.splice(K * 2), c: L.c.splice(K * 3), w: L.w.splice(K * 4) };
      const m = [new THREE.MeshStandardMaterial({ map: T.bark, roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: T.yucca, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ map: T.stalk, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide, name: 'stalk_leaf' })];
      S[c.sp].list.push({ geo: B.geometry(THREE), mats: m }); continue; }
    let photo = null; if (c.tex.sheet) try { const sh = await sheetImage(base, c.tex.sheet); photo = { tones: toneSheets(sh, c.tex.dark || 1), blobs: leafBlobs(sh) }; } catch (e) { /* the drawn leaves, then */ }
    const at = (c.tex.grown && await sprigPhoto(base, c.tex.grown).catch(() => null)) || await sprigSheet(rng(1200 + i), { ...c.tex, photo, sz: c.form.sz }), leaf = texFrom(THREE, at.cv); leaf.userData.bakeCut = 0.2; B.sprayCells = at.cells; crown(B, r, bush(r, c.form), opts.detail ?? 1);
    S[c.sp].list.push({ geo: B.geometry(THREE), mats: [new THREE.MeshStandardMaterial({ map: c.bark === 'manz' ? T.manz : T.bark, roughness: c.bark === 'manz' ? 0.6 : 0.95 }), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.5, roughness: 0.78, side: THREE.DoubleSide })] });
  }
  return opts.raw ? S : speciesFrom(THREE, renderer, S, { cell: opts.cell || 80 }); // (raw: the bushes themselves, for tools)
}
