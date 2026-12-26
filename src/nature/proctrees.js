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

const G = 8; // views per side, as the scanned species

const idle = () => new Promise(r => setTimeout(r, 0)); // growing and baking yield to the game's frames between pieces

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
function barkCanvas(kind, r) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  // what crosses an edge comes in again at the other: no seam up the trunk. A patch has one tone: its three channels move together
  const tone = (f, k, a) => `rgba(${f.map(v => Math.round(Math.min(255, v * k))).join(',')},${a})`, wrap = (x, y, a, b, f) => { for (const X of [x - 256, x, x + 256]) for (const Y of [y - 512, y, y + 512]) if (X + a > 0 && X - a < 256 && Y + b > 0 && Y - b < 512) f(X, Y); };
  const box = (x, y, w, h, fill) => { g.fillStyle = fill; wrap(x, y, w, h, (X, Y) => g.fillRect(X, Y, w, h)); }, ell = (x, y, a, b, fill) => { g.fillStyle = fill; wrap(x, y, a, b, (X, Y) => { g.beginPath(); g.ellipse(X, Y, a, b, 0, 0, Math.PI * 2); g.fill(); }); };
  const poly = (x, y, P, fill) => { g.fillStyle = fill; wrap(x, y, 60, 60, (X, Y) => { g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(X + P[i], Y + P[i + 1]); g.closePath(); g.fill(); }); };
  if (kind === 'fan') { // grey with leaf-scar rings
    g.fillStyle = '#7d756a'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 6 + r() * 6) { g.fillStyle = tone([55, 48, 40], 0.7 + r() * 0.6, 0.25 + r() * 0.35); g.fillRect(0, y, 256, 2 + r() * 3); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; g.fillRect(r() * 256, r() * 512, 2 + r() * 6, 1 + r() * 2); }
  } else if (kind === 'date') { // the stubs of cut fronds in a diamond net: each a weathered grey-brown face, lit along its upper edges, dark and stringy under them
    g.fillStyle = '#3d3024'; g.fillRect(0, 0, 256, 512);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) { const x = i * 32 + (j % 2) * 16, y = j * 16 + 8, k = 0.8 + r() * 0.34, f = r() < 0.7 ? [132, 112, 88] : [146, 116, 82], d = (s, u = 0) => [0, -17 * s + u, 15 * s, u, 0, 15 * s + u, -15 * s, u];
      poly(x, y, d(1), tone([92, 74, 54], k, 1)); poly(x, y, d(0.8, -2.4), tone(f, k, 1)); poly(x, y, [0, -15, 12, -2.4, 8, -2.4, 0, -11, -8, -2.4, -12, -2.4], tone([196, 176, 146], k, 0.5)); poly(x, y, [-12, 1, 12, 1, 0, 13], 'rgba(42,30,20,0.34)');
      for (let q = 0; q < 7; q++) { const u = (r() - 0.5) * 16, l = 9 - Math.abs(u) * 0.8; box(x + u, y + 2, 1, Math.max(2, l + r() * 5), r() < 0.5 ? 'rgba(178,150,112,0.4)' : 'rgba(30,22,15,0.5)'); } }
    for (let i = 0; i < 700; i++) box(r() * 256, r() * 512, 1 + r() * 2, 1 + r() * 4, r() < 0.5 ? `rgba(30,22,15,${r() * 0.2})` : `rgba(226,210,182,${r() * 0.14})`);
  } else if (kind === 'pine') { // Jeffrey pine: cinnamon-orange plates split by dark fissures
    g.fillStyle = '#2e2018'; g.fillRect(0, 0, 256, 512);
    for (let y = -20; y < 512; y += 14 + r() * 22) for (let x = -10; x < 256; x += 18 + r() * 26) {
      const w = 14 + r() * 22, h = 12 + r() * 26; g.fillStyle = `rgb(${120 + r() * 50},${68 + r() * 30},${40 + r() * 20})`;
      g.beginPath(); g.moveTo(x + w * 0.1, y); g.lineTo(x + w * 0.95, y + h * 0.1); g.lineTo(x + w, y + h * 0.85); g.lineTo(x + w * 0.15, y + h); g.closePath(); g.fill();
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,220,190' : '0,0,0'},${r() * 0.08})`; g.fillRect(r() * 256, r() * 512, 2 + r() * 5, 1 + r() * 3); }
  } else if (kind === 'manz') { // manzanita: smooth red-mahogany limbs, curls of grey bark peeling off them
    g.fillStyle = '#7a2e1e'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${110 + r() * 50},${36 + r() * 24},${24 + r() * 16},${0.3 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * 256, r() * 512, 6 + r() * 20, 20 + r() * 60, 0, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${120 + r() * 30},${112 + r() * 26},${100 + r() * 20},${0.5 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * 256, r() * 512, 3 + r() * 8, 8 + r() * 26, 0, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'grey') { // the grey-brown bark of olives, oaks and pepper trees: furrows, lighter ridges, a little lichen
    g.fillStyle = '#7a6d5e'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 520; i++) { const w = 2 + r() * 5, h = 18 + r() * 70; box(r() * 256, r() * 512, w, h, tone([43, 34, 25], 0.65 + r() * 0.7, 0.28 + r() * 0.35)); }
    for (let i = 0; i < 380; i++) box(r() * 256, r() * 512, 3 + r() * 9, 6 + r() * 24, tone([185, 174, 155], 0.9 + r() * 0.2, 0.12 + r() * 0.2));
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${150 + r() * 30},${160 + r() * 30},${120 + r() * 20},${0.12 + r() * 0.15})`; g.beginPath(); g.arc(r() * 256, r() * 512, 2 + r() * 7, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'gum') { // blue gum: smooth cream and blue-grey, streaked down its length, the old bark hanging on in long brown ribbons
    g.fillStyle = '#c9bfab'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 46; i++) ell(r() * 256, r() * 512, 10 + r() * 26, 70 + r() * 150, tone([[216, 207, 190], [164, 168, 163], [186, 163, 132], [198, 176, 150], [150, 146, 134]][i % 5], 0.9 + r() * 0.16, 0.16 + r() * 0.24));
    for (let i = 0; i < 700; i++) box(r() * 256, r() * 512, 1 + r() * 1.6, 12 + r() * 70, r() < 0.55 ? `rgba(70,58,44,${0.04 + r() * 0.12})` : `rgba(240,232,214,${0.05 + r() * 0.12})`);
    for (let i = 0; i < 15; i++) { const x = r() * 256, y = r() * 512, w = 3 + r() * 9, h = 90 + r() * 260, k = 0.8 + r() * 0.4; let u = 0; for (let v = 0; v < h; v += 5) { u += (r() - 0.5) * 1.6; const q = w * Math.sin(Math.PI * Math.min(1, (v + 6) / h)) + 0.6; box(x + u - 1.6, y + v, q + 3, 5.6, 'rgba(48,36,24,0.34)'); box(x + u, y + v, q, 5.6, tone([132, 98, 66], k * (0.9 + r() * 0.2), 0.92)); box(x + u, y + v, 1, 5.6, 'rgba(214,180,138,0.35)'); } }
    for (let i = 0; i < 12; i++) { const x = r() * 256, y = r() * 512, a = 3 + r() * 6; ell(x, y, a, a * 0.55, 'rgba(66,52,38,0.7)'); ell(x, y - a * 0.5, a * 1.5, a * 0.35, 'rgba(110,96,76,0.5)'); } // where a branch was shed
  } else if (kind === 'syc') { // western sycamore: jigsaw plates of tan and grey flaking off a chalk-white skin
    g.fillStyle = '#d9d3c5'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 190; i++) { const x = r() * 256, y = r() * 512, R = 7 + r() * r() * 34, f = [[202, 190, 168], [170, 154, 128], [146, 136, 116], [228, 224, 213], [186, 178, 160]][Math.floor(r() * 5)], a = 0.75 + r() * 0.25, P = []; for (let k = 0; k < 9; k++) { const t = k / 9 * Math.PI * 2, q = R * (0.6 + r() * 0.55); P.push(Math.cos(t) * q * 0.72, Math.sin(t) * q * 1.3); }
      poly(x + 1.4, y + 1.8, P, 'rgba(64,54,40,0.34)'); poly(x, y, P, tone(f, 0.94 + r() * 0.1, a)); }
    for (let i = 0; i < 500; i++) box(r() * 256, r() * 512, 1 + r() * 3, 1 + r() * 5, r() < 0.5 ? `rgba(60,50,38,${r() * 0.18})` : `rgba(255,252,242,${r() * 0.16})`);
  } else { // plain brown bark
    g.fillStyle = '#5d4c3d'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) ell(r() * 256, r() * 512, (3 + r() * 6) / 2, (20 + r() * 60) / 2, tone([40, 30, 20], 0.6 + r() * 0.8, 0.3 + r() * 0.4));
  }
  return c;
}

// ---------------------------------------------------------------- geometry
class Builder {
  constructor() { this.g = [{ p: [], n: [], u: [], c: [] }, { p: [], n: [], u: [], c: [] }]; } // 0 bark, 1 leaves
  tri(k, a, b, c, na, nb, nc, ua, ub, uc, ca, cb, cc) { const G = this.g[k]; G.p.push(...a, ...b, ...c); G.n.push(...na, ...nb, ...nc); G.u.push(...ua, ...ub, ...uc); G.c.push(...ca, ...cb, ...cc); }
  // a tapered limb from p0 to p1 (radii r0, r1), n sides; bark uv: u round in metres, v along (texture 0.6 x 1.2 m)
  limb(p0, p1, r0, r1, n, v0 = 0, ao0 = 0.55, ao1 = 0.85) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1e-3, t = d.map(v => v / L);
    let a = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; let s = cross(t, a); s = norm(s); const b = cross(t, s); // (this way round the triangles face out: the other way every trunk was lit from its far side)
    const ring = (p, r) => Array.from({ length: n + 1 }, (_, i) => { const ang = i / n * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang); const nn = [s[0] * cs + b[0] * sn, s[1] * cs + b[1] * sn, s[2] * cs + b[2] * sn]; return [[p[0] + nn[0] * r, p[1] + nn[1] * r, p[2] + nn[2] * r], nn, ang * r / 0.6]; });
    const A = ring(p0, r0), B = ring(p1, r1), c0 = [ao0, ao0, ao0], c1 = [ao1, ao1, ao1], va = v0 / 1.2, vb = (v0 + L) / 1.2;
    for (let i = 0; i < n; i++) {
      this.tri(0, A[i][0], A[i + 1][0], B[i + 1][0], A[i][1], A[i + 1][1], B[i + 1][1], [A[i][2], va], [A[i + 1][2], va], [B[i + 1][2], vb], c0, c0, c1);
      this.tri(0, A[i][0], B[i + 1][0], B[i][0], A[i][1], B[i + 1][1], B[i][1], [A[i][2], va], [B[i + 1][2], vb], [B[i][2], vb], c0, c1, c1);
    }
    return v0 + L;
  }
  // a limb through points pts (radii rads, shade aos per point), n sides, as one tube: each ring turned on from the last,
  // so there are no seams where it bends
  tube(pts, rads, n, aos, v0 = 0) {
    const m = pts.length, rings = []; let s = null, v = v0;
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(m - 1, i + 1)], t = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      if (!s) s = norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      else { const d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; s = norm([s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d]); }
      const b = cross(t, s), p = pts[i], r = rads[i], ring = [];
      if (i > 0) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      for (let k = 0; k <= n; k++) { const ang = k / n * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang), nn = [s[0] * cs + b[0] * sn, s[1] * cs + b[1] * sn, s[2] * cs + b[2] * sn];
        ring.push([[p[0] + nn[0] * r, p[1] + nn[1] * r, p[2] + nn[2] * r], nn, ang * rads[0] / 0.6]); }
      rings.push({ ring, v: v / 1.2, c: [aos[i], aos[i], aos[i]] });
    }
    for (let i = 0; i < m - 1; i++) { const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < n; k++) {
        this.tri(0, A.ring[k][0], A.ring[k + 1][0], B.ring[k + 1][0], A.ring[k][1], A.ring[k + 1][1], B.ring[k + 1][1], [A.ring[k][2], A.v], [A.ring[k + 1][2], A.v], [B.ring[k + 1][2], B.v], A.c, A.c, B.c);
        this.tri(0, A.ring[k][0], B.ring[k + 1][0], B.ring[k][0], A.ring[k][1], B.ring[k + 1][1], B.ring[k][1], [A.ring[k][2], A.v], [B.ring[k + 1][2], B.v], [B.ring[k][2], B.v], A.c, B.c, B.c);
      } }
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
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3); let o = 0;
    this.g.forEach((G, i) => { const c = G.p.length / 3; P.set(G.p, o * 3); N.set(G.n, o * 3); U.set(G.u, o * 2); C.set(G.c, o * 3); geo.addGroup(o, c, i); o += c; });
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function rotAround(v, axis, ang) { const c = Math.cos(ang), s = Math.sin(ang), d = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2], x = cross(axis, v); return [v[0] * c + x[0] * s + axis[0] * d * (1 - c), v[1] * c + x[1] * s + axis[1] * d * (1 - c), v[2] * c + x[2] * s + axis[2] * d * (1 - c)]; }
function perp(d) { const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; return norm(cross(d, a)); }

// ---- broadleaf trees: a trunk that forks into limbs, limbs into branches, twig cards at the ends
function broadleaf(B, r, P) {
  const tips = [];
  const branch = (p, d, len, rad, depth, v) => {
    const segs = depth === 0 ? 4 : 3; let q = p, dir = d;
    for (let s = 0; s < segs; s++) {
      dir = norm(add(dir, [(r() - 0.5) * P.wiggle, P.up * (depth ? 1 : 0.4) - P.droop * (depth / P.depth) * 0.5, (r() - 0.5) * P.wiggle]));
      const L = len / segs, q2 = add(q, dir, L), r0 = rad * (1 - s / segs * 0.35), r1 = rad * (1 - (s + 1) / segs * 0.35);
      v = B.limb(q, q2, r0, r1, depth === 0 ? 7 : depth === 1 ? 5 : 4, v, depth ? 0.7 : 0.5, 0.9); q = q2;
    }
    if (depth >= P.depth) { tips.push([q, dir]); return; }
    if (depth >= P.depth - 2 && depth > 0) for (const f of [0.3, 0.62, 0.85]) tips.push([add(p, dir, len * f), dir, 0.55]); // leaves all along the outer limbs: a crown, not pom-poms on sticks
    const kids = P.kids[depth] + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const ang = P.spread[depth] * (0.75 + r() * 0.5), az = (k / kids) * Math.PI * 2 + r() * 1.2;
      let nd = rotAround(dir, perp(dir), ang); nd = rotAround(nd, dir, az);
      branch(q, nd, len * P.ratio[depth] * (0.8 + r() * 0.4), rad * 0.62, depth + 1, 0);
    }
    if (depth > 0) tips.push([q, dir]);
  };
  branch([0, 0, 0], P.lean ? norm([Math.sin(P.lean), Math.cos(P.lean), Math.sin(P.lean) * 0.3]) : [0, 1, 0], P.trunk, P.radius, 0, 0);
  // leaf cards round each tip, facing out of the crown
  let cx = 0, cy = 0, cz = 0; for (const [q] of tips) { cx += q[0]; cy += q[1]; cz += q[2]; } const cc = [cx / tips.length, cy / tips.length - P.card * 0.2, cz / tips.length];
  { let m = 0; for (const [q] of tips) m = Math.max(m, Math.hypot(q[0] - cc[0], q[1] - cc[1], q[2] - cc[2])); B.crownR = m + P.card * 0.5; }
  for (const [q, d, wgt] of tips) for (let k = 0, nk = Math.max(2, Math.round(P.cards * (wgt || 0.75))); k < nk; k++) {
    const p = add(q, [(r() - 0.5) * P.card * 1.6, (r() - 0.5) * P.card * 1.1 - P.hang * P.card * 0.5, (r() - 0.5) * P.card * 1.6]); // loose sprays, gaps between them
    const out = norm([p[0] - cc[0] + (r() - 0.5), (p[1] - cc[1]) * 0.6, p[2] - cc[2] + (r() - 0.5)]);
    let up = norm(add([0, 1 - P.hang * 2, 0], d, 0.4)); if (Math.abs(up[0] * out[0] + up[1] * out[1] + up[2] * out[2]) > 0.95) up = [1, 0, 0];
    const rt = norm(cross(up, out)), u2 = norm(cross(out, rt)), s = P.card * (0.75 + r() * 0.5);
    B.card(p, rt.map(v => v * s * 0.5), u2.map(v => v * s * 0.5 * (P.tall || 1)), cc, 0.9 + r() * 0.1);
  }
}
function cypress(B, r, H) {
  B.limb([0, 0, 0], [0, H * 0.95, 0], 0.18, 0.04, 5, 0, 0.5, 0.7);
  const cc = [0, H * 0.5, 0];
  for (let y = 0.6; y < H; y += 0.35) {
    const t = y / H, R = 0.95 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - Math.pow(t, 3)) + 0.12;
    for (let k = 0; k < 5; k++) { const a = r() * Math.PI * 2, out = [Math.cos(a), 0, Math.sin(a)], p = [out[0] * R * 0.7, y, out[2] * R * 0.7], rt = norm(cross([0, 1, 0], out)), s = 0.75 + r() * 0.3;
      B.card(p, rt.map(v => v * s * 0.5), [0, s * 0.7, 0], cc, 0.85 + r() * 0.15, [0, 0, 1, 1], 0.8); }
  }
}
// pines: a straight trunk bare low down, whorls of branches above (longest low, shorter toward the top: a young pine's
// cone; an old Jeffrey's crown rounds off and opens), each lined and tipped with tufts of needles held out of the crown
//   o: { height, r0 (trunk radius at the foot), clear (bare share of the trunk), whorl (m between whorls), spread (m, the
//        longest branch), rise (how the branch ends turn up), sag (how the low ones droop), round, tufts (cards a spot) }
function pine(B, r, o) {
  const H = o.height, cc = [0, H * 0.65, 0];
  B.limb([0, 0, 0], [0, H * 0.5, 0], o.r0, o.r0 * 0.6, 8, 0, 0.5, 0.75); B.limb([0, H * 0.5, 0], [0, H, 0], o.r0 * 0.6, 0.04, 6, 0, 0.75, 0.85);
  for (let y = H * o.clear; y < H * 0.97; y += o.whorl * (0.8 + r() * 0.4)) {
    const t = (y - H * o.clear) / (H * (1 - o.clear)), n = 3 + Math.floor(r() * 3);
    const L = o.spread * (o.round ? Math.sin((1 - t) * Math.PI * 0.55 + 0.4) : 1 - t * 0.9) * (0.7 + r() * 0.5) + 0.3;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 1.3, d = norm([Math.cos(a), o.rise * t + (r() - 0.5) * 0.25 - (1 - t) * o.sag, Math.sin(a)]), p0 = [0, y, 0];
      const mid = add(add(p0, d, L * 0.55), [0, -o.sag * L * 0.1, 0]), end = add(mid, norm(add(d, [0, o.rise, 0])), L * 0.45); // down a little, then up at the end
      B.limb(p0, mid, 0.03 + o.r0 * 0.3 * (1 - t), 0.03, 4, 0, 0.6, 0.75); B.limb(mid, end, 0.03, 0.012, 3, 0, 0.75, 0.85);
      for (const q of [add(p0, d, L * 0.35), mid, add(mid, norm(add(d, [0, o.rise, 0])), L * 0.25), end]) for (let c = 0; c < o.tufts; c++) {
        const out = norm([q[0] + (r() - 0.5) * 0.8, (r() - 0.3) * 0.6, q[2] + (r() - 0.5) * 0.8]), rt = norm(cross([0, 1, 0], out)), s2 = (0.9 + r() * 0.5) * o.tuft;
        const pp = add(q, [(r() - 0.5) * 0.5, (r() - 0.2) * 0.4, (r() - 0.5) * 0.5]);
        B.card(pp, rt.map(v => v * s2 * 0.5), norm(add([0, 1, 0], out, 0.5)).map(v => v * s2 * 0.45), cc, 0.85 + r() * 0.15, [0, 0, 1, 1], 0.7);
      }
    }
  }
  // the leader: a last tuft at the top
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
  let p = [0, 0, 0], v = 0, d = [0, 1, 0];
  const flare = o.kind === 'date' ? 1.25 : o.kind === 'queen' ? 1.3 : 1.7; // the swollen foot (Washingtonia's is wide)
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs, tm = (t0 + t1) / 2, a = lean * (1 - curve * Math.pow(tm, 1.3));
    d = norm([Math.sin(a) * Math.cos(az) + wob[0] * Math.sin(tm * 6 + wob[2]), Math.cos(a), Math.sin(a) * Math.sin(az) + wob[1] * Math.cos(tm * 5 + wob[2])]);
    const L = s === 0 ? Math.min(0.7, H / segs) : (H - Math.min(0.7, H / segs)) / (segs - 1), q = add(p, d, L);
    const rad = t => { const base = o.r0 + (o.r1 - o.r0) * t; return base * (1 + (flare - 1) * Math.exp(-t * H / 0.55)); };
    const boot = o.boot && (H - (s + 1) * (H / segs)) < o.boot; // the top stretch: leaf bases left by trimming
    v = B.limb(p, q, rad(t0) * (boot ? 1.35 : 1), rad(t1) * (boot ? 1.4 : 1), o.kind === 'fan' ? 9 : 10, v, s === 0 ? 0.5 : boot ? 0.62 : 0.82, boot ? 0.66 : 0.9);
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
export const GROWN = new Set(['olive', 'oak', 'scruboak', 'citrus', 'avocado', 'slender', 'jacaranda', 'pepper', 'eucalyptus', 'sycamore', 'chapbig', 'chap', 'bottlebrush']); // grown here, not loaded as scans

// the crown's envelope: an ellipsoid (its upper and lower halves of their own height) with a few lobes
function envelope(r, E) {
  const c = E.c, rx = E.rx, rz = E.rx * (E.rz || (0.88 + r() * 0.24)), ru = E.ru, rl = E.rl;
  const lobes = Array.from({ length: 6 }, () => { const a = r() * TAU; return [norm([Math.cos(a), r() * 1.4 - 0.5, Math.sin(a)]), (r() - 0.4) * (E.lump ?? 0.35)]; });
  const lump = v => { let s = 0; for (const [l, a] of lobes) { const d = Math.max(0, dot3(v, l)); s += a * d * d * d; } return s; };
  const inside = q => {
    const x = q[0] - c[0], y = q[1] - c[1], z = q[2] - c[2], e = Math.sqrt((x / rx) ** 2 + (y / (y >= 0 ? ru : rl)) ** 2 + (z / rz) ** 2), l = Math.hypot(x, y, z);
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

// the bark and sprays of one tree into Builder B. P: { stems, lv: [trunk, limbs, ...], env, spray, cells, bend }
function crown(B, r, P, detail = 1) {
  const E = envelope(r, P.env), LV = P.lv, last = LV.length - 1, limbs = [], carriers = [];
  const outward = q => { const h = Math.hypot(q[0], q[2]); return h < 1e-3 ? [0, 0, 0] : [q[0] / h, 0, q[2] / h]; };
  const grow = (lv, p, d, len, rad) => {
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
      q = q2; pts.push(q);
    }
    const segs = pts.length - 1; if (segs < 1) return;
    len = 0; for (let s = 0; s < segs; s++) len += Math.hypot(...sub(pts[s + 1], pts[s]));
    const rTip = Math.max(0.005, rad * L.taper), radAt = t => rad + (rTip - rad) * t;
    limbs.push([pts, pts.map((_, s) => radAt(s / segs) * (lv === 0 && s === 0 ? (L.flare || 1) : 1)), L.sides, lv]);
    if (L.spray) carriers.push({ pts, len, from: L.spray0 ?? 0.2, tip: lv === last });
    if (lv === last) return;
    const K = LV[lv + 1], n = L.kids + (r() < (L.kj ?? 0.5) ? 1 : 0); let az = r() * TAU;
    for (let k = 0; k < n; k++) {
      const lead = k === 0 && L.lead !== false; // the first carries the limb on, near its own line (a crown fills from the middle)
      const t = lead ? 0.995 : Math.min(0.995, L.s0 + (L.s1 - L.s0) * (n === 1 ? 0.5 : k / (n - 1)) + (r() - 0.5) * 0.6 * (L.s1 - L.s0) / n);
      const f = t * segs, i = Math.min(segs - 1, Math.floor(f)), pos = mix3(pts[i], pts[i + 1], f - i), pd = norm(sub(pts[i + 1], pts[i]));
      az += 2.39996 + (r() - 0.5) * 0.7;
      let cd = rotAround(rotAround(pd, perp(pd), L.spread * (lead ? 0.3 : 0.75 + r() * 0.5)), pd, az);
      const o = outward(pos); cd = norm([cd[0] + o[0] * (L.outK || 0), cd[1] + (L.upK || 0), cd[2] + o[2] * (L.outK || 0)]);
      let cl = (K.len ?? len * L.ratio) * (0.7 + r() * 0.6) * (1 - (L.short || 0) * t);
      if (K.clip !== false) { const ed = E.dist(pos, cd, cl * 1.6); cl = ed != null ? Math.min(cl * 1.3, ed * (0.82 + r() * 0.22)) : cl * 0.4; }
      if (cl < (K.minLen ?? 0.15)) continue;
      grow(lv + 1, pos, cd, cl, Math.max(0.006, radAt(t) * L.rr * (0.85 + r() * 0.3)));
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
  const want = Math.min(2600 * detail, (P.spray.cover ?? 1) * E.area / (S0 * W0 * 0.5)), Ltot = carriers.reduce((s, c) => s + c.len * (1 - c.from), 0);
  const gap = Math.max(S0 * (P.spray.gapMin ?? 0.12), Ltot / Math.max(1, want - tips)), sprays = []; // (no closer than that: too few twigs for the cover and sprays piled up into blobs)
  for (const c of carriers) {
    const pts = c.pts, segs = pts.length - 1, n = Math.floor(c.len * (1 - c.from) / gap + r()); let az = r() * TAU;
    for (let k = 0; k <= n; k++) {
      const tip = k === n; if (tip && !c.tip) break;
      const t = tip ? 1 : c.from + (1 - c.from) * (k + r() * 0.8) / Math.max(1, n), f = Math.min(segs - 1e-6, t * segs), i = Math.floor(f);
      const pos = mix3(pts[i], pts[i + 1], f - i), pd = norm(sub(pts[i + 1], pts[i])), S = S0 * (0.8 + r() * 0.4);
      let a = pd; if (!tip) { az += 2.39996 + (r() - 0.5) * 0.8; a = rotAround(rotAround(pd, perp(pd), P.spray.ang * (0.7 + r() * 0.6)), pd, az); }
      a = norm([a[0], a[1] - P.spray.droop * (0.6 + r() * 0.8), a[2]]);
      const o = outward(pos), want2 = norm([o[0], P.spray.face, o[2]]);
      let nn = sub(want2, a.map(x => x * dot3(want2, a))); nn = Math.hypot(...nn) < 1e-3 ? perp(a) : norm(nn); nn = rotAround(nn, a, (r() - 0.5) * 1.3);
      const cells = P.cells || [0, 1, 2, 3, 4, 5, 6, 7], k2 = 0.84 + r() * 0.3, w = (r() - 0.5) * 0.12;
      sprays.push({ p: pos, a, n: nn, S, W: S * 0.5, cell: cells[Math.floor(r() * cells.length)], tint: [k2 * (1 + w), k2, k2 * (1 - w * 1.5)] });
    }
  }
  // the crown's middle and reach: deep in it the light is dim, the sunny top and rim are bright
  let cx = 0, cy = 0, cz = 0; for (const s of sprays) { cx += s.p[0] + s.a[0] * s.S / 2; cy += s.p[1] + s.a[1] * s.S / 2; cz += s.p[2] + s.a[2] * s.S / 2; }
  const ns = Math.max(1, sprays.length); cx /= ns; cy /= ns; cz /= ns;
  let mx = 0.5, my = 0.5, mz = 0.5; for (const s of sprays) { mx = Math.max(mx, Math.abs(s.p[0] - cx)); my = Math.max(my, Math.abs(s.p[1] - cy)); mz = Math.max(mz, Math.abs(s.p[2] - cz)); }
  const depth = q => Math.hypot((q[0] - cx) / mx, (q[1] - cy) / my, (q[2] - cz) / mz);
  const aoLeaf = q => { const d = depth(q), top = clamp01((q[1] - cy) / my * 0.5 + 0.5); return (0.16 + 0.84 * sstep(0.3, 1.02, d)) * (0.66 + 0.42 * top); };
  const aoBark = q => { const d = depth(q); return d > 1.05 ? 1.0 : 0.36 + 0.64 * sstep(0.1, 1.05, d); };
  for (const [pts, rads, sides] of limbs) if (sides >= 3 && (detail >= 0.7 || rads[rads.length - 1] > 0.012)) B.tube(pts, rads, sides, pts.map(aoBark));
  const bend = P.bend ?? 0.45, cc = [cx, cy - my * 0.25, cz], C = B.sprayCells;
  for (const s of sprays) {
    const side = norm(cross(s.a, s.n)), hw = s.W / 2, tipP = add(s.p, s.a, s.S);
    const b0 = add(s.p, side, -hw), b1 = add(s.p, side, hw), t1 = add(tipP, side, hw), t0 = add(tipP, side, -hw);
    const o = norm(sub(add(s.p, s.a, s.S / 2), cc)), nf = dot3(s.n, o) < 0 ? s.n.map(x => -x) : s.n;
    const nb = k => norm([nf[0] * (1 - bend) + o[0] * bend + side[0] * k * 0.3, nf[1] * (1 - bend) + o[1] * bend + side[1] * k * 0.3 + 0.1, nf[2] * (1 - bend) + o[2] * bend + side[2] * k * 0.3]);
    const nL = nb(-1), nR = nb(1), aB = aoLeaf(s.p), aT = aoLeaf(tipP), cB = s.tint.map(x => x * aB), cT = s.tint.map(x => x * aT);
    const [u0, v0, u1, v1] = C[s.cell];
    B.tri(1, b0, b1, t1, nL, nR, nR, [u0, v0], [u1, v0], [u1, v1], cB, cB, cT);
    B.tri(1, b0, t1, t0, nL, nR, nL, [u0, v0], [u1, v1], [u0, v1], cB, cT, cT);
  }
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
      spray: { len: 0.55, ang: 0.7, droop: 0.12, face: 0.75, cover: 1.1 } }) },
  oak: { n: 3, sheet: 'leafset024', bark: 'grey', trans: 0.15, sway: 0.008, // coast live oak: low, thick, sinuous limbs; a dense crown wider than it's tall
    atlas: { len: 0.8, leaf: 0.06, n: 26, ang: 0.8, sides: 3, tone: { b: 0.72, s: 0.72, h: -8 }, dry: 0.06 },
    make: (r, i) => ({ stems: { n: i === 2 ? 2 : 1, lean: i === 2 ? 0.3 : 0.08 },
      lv: [{ len: [2.0, 2.6, 1.6][i], r0: 0.55, segs: 4, sides: 11, wig: 0.25, taper: 0.72, kids: 4, s0: 0.6, s1: 1, spread: 0.95, outK: 0.6, upK: 0.05, rr: 0.66, flare: 1.4 },
        { len: 7.5, segs: 5, sides: 8, wig: 0.4, up: 0.1, grav: 0.07, out: 0.05, taper: 0.4, kids: 7, s0: 0.22, s1: 0.95, spread: 0.8, outK: 0.2, upK: 0.12, ratio: 0.48, rr: 0.5 },
        { segs: 3, sides: 5, wig: 0.35, up: 0.06, grav: 0.08, taper: 0.4, kids: 5, s0: 0.2, s1: 1, spread: 0.8, outK: 0.15, upK: 0.1, ratio: 0.45, rr: 0.55 },
        { segs: 2, sides: 4, wig: 0.3, grav: 0.1, taper: 0.45, kids: 3, s0: 0.3, s1: 1, spread: 0.8, ratio: 0.55, rr: 0.6, minLen: 0.3, spray: true, spray0: 0.6 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.2 }],
      env: { c: [0, 6.6, 0], rx: 7 * (0.88 + r() * 0.24), ru: 4.2, rl: 3.2, lump: 0.4 },
      spray: { len: 0.8, ang: 0.75, droop: 0.1, face: 0.6, cover: 1.0 } }) },
  scruboak: { n: 2, sheet: 'leafset024', bark: 'grey', trans: 0.15, sway: 0.01, // many stems from the ground, a dense mound of small dark leaves
    atlas: { len: 0.45, leaf: 0.045, n: 20, ang: 0.85, sides: 2, tone: { b: 0.66, s: 0.55, h: -12 }, dry: 0.1 },
    make: (r, i) => ({ stems: { n: [4, 5][i], lean: 0.45 },
      lv: [{ len: 1.5, r0: 0.16, segs: 3, sides: 6, wig: 0.4, taper: 0.6, kids: 3, s0: 0.45, s1: 1, spread: 0.6, outK: 0.4, upK: 0.15, rr: 0.7, flare: 1.15 },
        { len: 2.0, segs: 3, sides: 5, wig: 0.4, up: 0.05, grav: 0.1, taper: 0.45, kids: 7, s0: 0.2, s1: 1, spread: 0.8, outK: 0.3, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.5 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.15, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.15 }],
      env: { c: [0, 2.5, 0], rx: 2.6 * (0.9 + r() * 0.2), ru: 1.8, rl: 1.9, lump: 0.4 },
      spray: { len: 0.45, ang: 0.8, droop: 0.1, face: 0.55, cover: 1.2 }, bend: 0.5 }) },
  citrus: { n: 2, sheet: 'leafset022', bark: 'grey', trans: 0.15, sway: 0.008, // a lemon and an orange: a short trunk, a dense dark-green dome, fruit
    atlas: { len: 0.5, leaf: 0.1, n: 11, ang: 0.75, sides: 2, tone: { b: 0.74, s: 0.95, h: -6 }, dry: 0.02, fruit: [{ cells: [5, 6], col: [236, 206, 60], r: 0.038 }, { cells: [7], col: [238, 140, 32], r: 0.042 }] },
    make: (r, i) => ({ cells: i ? [0, 1, 2, 3, 4, 7] : [0, 1, 2, 3, 4, 5, 6], stems: { n: 1, lean: 0.05 },
      lv: [{ len: 0.9, r0: 0.11, segs: 2, sides: 7, wig: 0.2, taper: 0.75, kids: 4, s0: 0.7, s1: 1, spread: 0.6, outK: 0.4, upK: 0.2, rr: 0.7, flare: 1.2 },
        { len: 2.2, segs: 3, sides: 5, wig: 0.35, up: 0.06, grav: 0.06, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.8, outK: 0.25, ratio: 0.5, rr: 0.6 },
        { segs: 2, sides: 4, wig: 0.35, grav: 0.1, taper: 0.5, kids: 4, s0: 0.25, s1: 1, spread: 0.8, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.4 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.12, spray: true, spray0: 0.1 }],
      env: { c: [0, 2.4, 0], rx: 2.0, ru: 1.8, rl: 1.6, lump: 0.25 },
      spray: { len: 0.5, ang: 0.8, droop: 0.08, face: 0.5, cover: 1.5 }, bend: 0.5 }) },
  avocado: { n: 3, sheet: 'leafset022', bark: 'grey', trans: 0.18, sway: 0.01, // the hills' old crop: a leaning trunk forking low, long dark leaves hanging in whorls at the twigs' ends; the third is dying back, its limbs bare
    atlas: { len: 0.6, leaf: 0.16, n: 9, ang: 0.95, sides: 2, narrow: 0.8, tone: { b: 0.62, s: 0.9, h: -4 }, dry: 0.09 },
    make: (r, i) => ({ stems: { n: [1, 2, 1][i], lean: [0.12, 0.24, 0.16][i] },
      lv: [{ len: [1.3, 1.0, 1.4][i], r0: 0.2, segs: 3, sides: 9, wig: 0.35, taper: 0.75, kids: 4, s0: 0.55, s1: 1, spread: 0.7, outK: 0.4, upK: 0.25, rr: 0.7, flare: 1.3 },
        { len: 3.2, segs: 4, sides: 6, wig: 0.42, up: 0.1, grav: 0.08, out: 0.04, taper: 0.45, kids: 6, s0: 0.25, s1: 1, spread: 0.8, outK: 0.25, upK: 0.1, ratio: 0.5, rr: 0.58 },
        { segs: 3, sides: 4, wig: 0.38, up: 0.04, grav: 0.14, taper: 0.45, kids: 5, s0: 0.25, s1: 1, spread: 0.85, outK: 0.2, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.2, taper: 0.5, minLen: 0.16, spray: true, spray0: 0.3 }],
      env: { c: [0, [3.5, 3.1, 3.7][i], 0], rx: [2.5, 2.9, 2.3][i] * (0.92 + r() * 0.16), ru: [2.9, 2.2, 2.6][i], rl: [2.5, 2.2, 1.9][i], lump: [0.35, 0.4, 0.5][i] },
      spray: { len: 0.6, ang: 0.85, droop: [0.3, 0.3, 0.45][i], face: 0.5, cover: [1.25, 1.15, 0.24][i] }, bend: 0.4 }) },
  slender: { n: 2, sheet: 'leafset001', bark: 'grey', trans: 0.25, sway: 0.014, // a young street tree: one leader, short side branches
    atlas: { len: 0.55, leaf: 0.085, n: 13, ang: 0.7, sides: 2, tone: { b: 0.92, s: 0.7, h: -8 }, dry: 0.05 },
    make: (r, i) => ({ stems: { n: 1, lean: 0.04 },
      lv: [{ len: [7.4, 9][i], r0: 0.15, segs: 5, sides: 8, wig: 0.08, taper: 0.25, kids: 11, s0: 0.3, s1: 0.97, spread: 0.95, outK: 0.2, upK: 0.25, rr: 0.6, flare: 1.2, short: 0.4 },
        { len: 2.4, segs: 3, sides: 5, wig: 0.3, up: 0.1, grav: 0.1, taper: 0.45, kids: 5, s0: 0.2, s1: 1, spread: 0.8, outK: 0.2, ratio: 0.5, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.12, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.15 }],
      env: { c: [0, [5.0, 6.2][i], 0], rx: 2.3, ru: [2.8, 3.4][i], rl: [2.4, 2.8][i], lump: 0.3 },
      spray: { len: 0.55, ang: 0.7, droop: 0.1, face: 0.6, cover: 1.0 } }) },
  jacaranda: { n: 2, sheet: 'leafset013', bark: 'grey', trans: 0.3, sway: 0.016, // a vase of ascending limbs, a flat-topped, airy crown of fern-like leaves
    atlas: { len: 0.75, kind: 'bipinnate', leaf: 0.32, n: 5, ang: 0.7, sides: 1, stemLen: 0.6, pairs: 8, leaflet: 0.016, la: 1.1, narrow: 0.75, tone: { b: 1.15, s: 0.9, h: -2 }, dry: 0.05 },
    make: (r, i) => ({ stems: { n: 1, lean: 0.08 },
      lv: [{ len: [2.6, 3.2][i], r0: 0.28, segs: 3, sides: 9, wig: 0.15, taper: 0.7, kids: 3, s0: 0.78, s1: 1, spread: 0.5, outK: 0.4, upK: 0.15, rr: 0.72, flare: 1.3 },
        { len: 6.5, segs: 4, sides: 7, wig: 0.3, up: 0.08, grav: 0.05, taper: 0.4, kids: 6, s0: 0.3, s1: 0.95, spread: 0.6, outK: 0.25, upK: 0.15, ratio: 0.5, rr: 0.55 },
        { segs: 3, sides: 5, wig: 0.3, up: 0.05, grav: 0.1, taper: 0.4, kids: 7, s0: 0.25, s1: 1, spread: 0.75, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.15, taper: 0.5, minLen: 0.25, spray: true, spray0: 0.3 }],
      env: { c: [0, 7.6, 0], rx: 5.2, ru: 3.0, rl: 2.4, lump: 0.35, flat: 0.75 },
      spray: { len: 0.75, ang: 0.7, droop: 0.15, face: 0.7, cover: 0.65 } }) },
  pepper: { n: 2, sheet: 'leafset013', bark: 'grey', trans: 0.25, sway: 0.018, // California pepper: a gnarled trunk, arching limbs, a curtain of hanging twigs
    atlas: { len: 0.8, kind: 'pinnate', leaf: 0.26, n: 11, ang: 0.45, sides: 1, stemLen: 0.85, pairs: 12, leaflet: 0.055, la: 0.95, narrow: 0.72, tone: { b: 0.88, s: 0.8, h: 12 }, dry: 0.03, berries: { cells: [4, 5, 6, 7], col: [205, 80, 100] } },
    make: (r, i) => ({ stems: { n: 1, lean: 0.12 },
      lv: [{ len: 1.9, r0: 0.38, segs: 3, sides: 9, wig: 0.35, taper: 0.7, kids: 4, s0: 0.6, s1: 1, spread: 0.85, outK: 0.5, upK: 0.1, rr: 0.66, flare: 1.35 },
        { len: 5.5, segs: 4, sides: 7, wig: 0.35, up: 0.12, grav: 0.18, taper: 0.4, kids: 5, s0: 0.25, s1: 0.95, spread: 0.75, outK: 0.3, upK: 0.1, ratio: 0.5, rr: 0.5 },
        { segs: 3, sides: 4, wig: 0.3, up: 0.02, grav: 0.35, taper: 0.45, kids: 5, s0: 0.2, s1: 1, spread: 0.7, ratio: 0.6, rr: 0.55 },
        { len: 1.6, segs: 3, sides: 3, wig: 0.2, grav: 0.9, taper: 0.5, minLen: 0.3, clip: false, spray: true, spray0: 0.05 }],
      env: { c: [0, 5.6, 0], rx: 5.3, ru: 2.8, rl: 3.6, lump: 0.35 },
      spray: { len: 0.8, ang: 0.4, droop: 1.3, face: 0.05, cover: 1.1 }, bend: 0.4 }) },
  eucalyptus: { n: 3, sheet: 'leafset013', bark: 'gum', trans: 0.2, sway: 0.012, // blue gum: a tall pale trunk, irregular limbs, open clumps of hanging leaves
    atlas: { len: 0.9, leaf: 0.17, n: 10, ang: 0.45, sides: 2, narrow: 0.8, tone: { b: 0.88, s: 0.42, h: 10 }, dry: 0.08 },
    make: (r, i) => ({ stems: { n: 1, lean: [0.06, 0.12, 0.03][i] },
      lv: [{ len: [21, 25, 18][i], r0: 0.5, segs: 6, sides: 10, wig: 0.1, taper: 0.2, kids: 12, s0: 0.32, s1: 0.96, spread: 0.95, outK: 0.4, upK: 0.1, rr: 0.55, flare: 1.4, short: 0.35 },
        { len: 7, segs: 4, sides: 7, wig: 0.4, up: 0.08, grav: 0.1, taper: 0.4, kids: 6, s0: 0.3, s1: 1, spread: 0.7, outK: 0.2, upK: 0.1, ratio: 0.5, rr: 0.55 },
        { segs: 3, sides: 4, wig: 0.35, grav: 0.2, taper: 0.45, kids: 6, s0: 0.3, s1: 1, spread: 0.7, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.6 },
        { segs: 2, sides: 3, wig: 0.3, grav: 0.45, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.2 }],
      env: { c: [0, [14, 16.5, 12][i], 0], rx: [7, 8, 6][i], ru: [7.5, 8.5, 6][i], rl: [7, 8, 6][i], lump: 0.5 },
      spray: { len: 0.9, ang: 0.5, droop: 1.0, face: 0.1, cover: 1.2 }, bend: 0.4 }) },
  // laurel sumac, the big green domes on every hill round town: many stems from a burl, leaves down to the ground,
  // folded along a red midrib, bronze new growth, the summer's flower heads gone rust-brown on top
  chapbig: { n: 3, sheet: 'leafset022', bark: 'grey', trans: 0.2, sway: 0.01,
    atlas: { len: 0.5, leaf: 0.095, n: 15, ang: 0.72, sides: 2, stemLen: 0.72, stem: 'rgb(122,58,44)', stemW: 4, narrow: 0.92, tone: { b: 0.86, s: 0.92, h: 7 }, dry: 0.02, young: 0.3, fold: { dark: 0.3, rib: 'rgba(176,74,58,0.75)' }, heads: { cells: [2, 6], len: 0.15, col: [138, 88, 56] } },
    make: (r, i) => { const h = [3.4, 2.7, 2.1][i], w = [2.15, 1.7, 1.2][i]; return { cells: [0, 1, 3, 4, 5, 7, 0, 1, 3, 4, 5, 7, 2, 6], stems: { n: [6, 5, 4][i], lean: 0.72 },
      lv: [{ len: h * 0.55, r0: 0.13, segs: 3, sides: 5, wig: 0.35, up: 0.06, taper: 0.55, kids: 6, s0: 0.06, s1: 1, spread: 0.65, outK: 0.45, upK: 0.12, rr: 0.7 },
        { len: h * 0.5, segs: 3, sides: 4, wig: 0.35, up: 0.05, grav: 0.1, taper: 0.45, kids: 6, s0: 0.2, s1: 1, spread: 0.8, outK: 0.3, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.4 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.12, taper: 0.5, minLen: 0.15, spray: true, spray0: 0.1 }],
      env: { c: [0, h * 0.4, 0], rx: w * (0.92 + r() * 0.16), ru: h * 0.6, rl: h * 0.5, lump: 0.22 },
      spray: { len: 0.5, ang: 0.8, droop: 0.02, face: 0.6, cover: 1.75, gapMin: 0.06 }, bend: 0.55 }; } },
  // lemonade berry: lower, wider and darker, thick small leaves packed tight to the ground
  chap: { n: 4, sheet: 'leafset022', bark: 'grey', trans: 0.14, sway: 0.007,
    atlas: { len: 0.38, leaf: 0.055, n: 19, pair: false, ang: 0.8, sides: 2, stemLen: 0.8, stem: 'rgb(104,70,54)', stemW: 4, narrow: 1.15, tone: { b: 0.64, s: 0.74, h: 6 }, dry: 0.02, young: 0.2, fold: { dark: 0.16, rib: 'rgba(196,190,140,0.5)' }, heads: { cells: [5], len: 0.05, col: [150, 84, 78] } },
    make: (r, i) => { const h = [1.9, 1.5, 2.2, 1.2][i], w = [1.45, 1.6, 1.3, 1.15][i]; return { cells: [0, 1, 2, 3, 4, 6, 7, 0, 1, 2, 3, 4, 6, 7, 5], stems: { n: [6, 7, 5, 6][i], lean: 0.75 },
      lv: [{ len: h * 0.55, r0: 0.09, segs: 3, sides: 4, wig: 0.4, up: 0.05, taper: 0.55, kids: 6, s0: 0.05, s1: 1, spread: 0.7, outK: 0.5, upK: 0.08, rr: 0.7 },
        { len: h * 0.55, segs: 2, sides: 3, wig: 0.35, up: 0.04, grav: 0.1, taper: 0.5, kids: 6, s0: 0.2, s1: 1, spread: 0.85, outK: 0.3, ratio: 0.55, rr: 0.6, spray: true, spray0: 0.3 },
        { segs: 1, sides: 3, wig: 0.3, grav: 0.1, taper: 0.5, minLen: 0.12, spray: true, spray0: 0.1 }],
      env: { c: [0, h * 0.38, 0], rx: w * (0.92 + r() * 0.16), ru: h * 0.62, rl: h * 0.5, lump: 0.28 },
      spray: { len: 0.38, ang: 0.85, droop: 0.0, face: 0.65, cover: 1.8, gapMin: 0.05 }, bend: 0.55 }; } },
  sycamore: { n: 2, sheet: 'leafset025', bark: 'syc', trans: 0.3, sway: 0.014, // western sycamore: a leaning, forking pale trunk, crooked limbs, big lobed leaves going over in winter
    atlas: { len: 0.9, leaf: 0.17, n: 5, ang: 0.7, sides: 2, stemLen: 0.75, tone: { b: 1.02, s: 0.6, h: -12 }, dry: 0.25 },
    make: (r, i) => ({ stems: { n: 1, lean: [0.22, 0.36][i] },
      lv: [{ len: [3.2, 2.4][i], r0: 0.42, segs: 4, sides: 9, wig: 0.3, taper: 0.7, kids: 3, s0: 0.55, s1: 1, spread: 0.7, outK: 0.4, upK: 0.15, rr: 0.7, flare: 1.35 },
        { len: 8, segs: 5, sides: 7, wig: 0.5, up: 0.1, grav: 0.06, taper: 0.4, kids: 8, s0: 0.25, s1: 0.95, spread: 0.75, outK: 0.25, upK: 0.12, ratio: 0.48, rr: 0.52 },
        { segs: 3, sides: 5, wig: 0.45, up: 0.05, grav: 0.1, taper: 0.4, kids: 7, s0: 0.25, s1: 1, spread: 0.8, ratio: 0.5, rr: 0.55, spray: true, spray0: 0.55 },
        { segs: 2, sides: 3, wig: 0.35, grav: 0.12, taper: 0.5, minLen: 0.2, spray: true, spray0: 0.3 }],
      env: { c: [0, 8.6, 0], rx: 7, ru: 5, rl: 5, lump: 0.45 },
      spray: { len: 0.9, ang: 0.75, droop: 0.15, face: 0.6, cover: 0.7 } }) },
};
export const __crowns = { crown, CROWNS, Builder, rng }; // (for tools: grow one without a page)
const atlasSeed = name => 1000 + name.length * 31 + name.charCodeAt(0), treeSeed = (name, i) => 2000 + i * 17 + name.charCodeAt(1) * 7;
// one grown tree on its own, for tools/tree-lab.html: { geo, mats, atlas (the sprigs' canvas), stats }
export async function growOne(THREE, name, i = 0, { base = 'assets/pbr/atlas/', detail = 1 } = {}) {
  const c = CROWNS[name], sheet = await sheetImage(base, c.sheet), at = await sprayAtlas(sheet, leafBlobs(sheet), rng(atlasSeed(name)), c.atlas);
  const leaf = texFrom(THREE, at.cv), bark = texFrom(THREE, barkCanvas(c.bark, rng({ gum: 18, grey: 23, syc: 29 }[c.bark] || 19)), true, true); leaf.userData.bakeCut = 0.2;
  const r = rng(treeSeed(name, i)), B = new Builder(); B.sprayCells = at.cells; const stats = crown(B, r, c.make(r, i), detail);
  const mats = [new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, vertexColors: true }), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.75, side: THREE.DoubleSide, vertexColors: true })];
  return { geo: B.geometry(THREE), mats, atlas: at.cv, stats };
}

async function makeVariants(THREE, base, skip = new Set(), detail = 1) {
  const r0 = rng(77);
  const names = new Set(['leafset013']); for (const [k, c] of Object.entries(CROWNS)) if (!skip.has(k)) names.add(c.sheet);
  const sheets = new Map(await Promise.all([...names].map(async n => [n, await sheetImage(base, n)]))), cyp = sheets.get('leafset013'); // cypress, pines: the narrow leaves, small and dark
  const card = async (sheet, o, seed) => { await idle(); return texFrom(THREE, twigCard(sheet, leafBlobs(sheet), rng(seed), o)); };
  const T = {
    cyp: await card(cyp, { twigs: 12, leaves: 1100, size: 16, dark: 0.88 }, 14),
    needle: texFrom(THREE, needleCard(rng(41))),
    barkPine: texFrom(THREE, barkCanvas('pine', rng(44)), true, true),
    fan: texFrom(THREE, palmFanLeaf(rng(15))), date: texFrom(THREE, palmPinnaLeaf(rng(16))), dead: texFrom(THREE, palmPinnaLeaf(rng(17), true)), queen: texFrom(THREE, palmPinnaLeaf(rng(22), false, true)),
    barkGum: texFrom(THREE, barkCanvas('gum', rng(18)), true, true), bark: texFrom(THREE, barkCanvas('brown', rng(19)), true, true),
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
  const bark = { brown: T.bark, gum: T.barkGum, grey: texFrom(THREE, barkCanvas('grey', rng(23)), true, true) };
  for (const [name, c] of Object.entries(CROWNS)) {
    if (skip.has(name)) continue;
    const sheet = sheets.get(c.sheet), at = await sprayAtlas(sheet, leafBlobs(sheet), rng(atlasSeed(name)), c.atlas), leafTex = texFrom(THREE, at.cv); leafTex.userData.bakeCut = 0.2;
    for (let i = 0; i < c.n; i++) { const r = rng(treeSeed(name, i)); grow(name, B => { B.sprayCells = at.cells; crown(B, r, c.make(r, i), detail); }, bark[c.bark], leafTex); }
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
void main() { if (useMap > 0.0 && texture2D(map, vUv2).a < useMap) discard; vec3 n = normalize(vN) * (gl_FrontFacing || useMap > 0.0 ? 1.0 : -1.0); n.z = max(n.z, 0.05); gl_FragColor = vec4(normalize(n) * 0.5 + 0.5, 1.0); }`;

function decodeDir(fx, fy) { const ax = (fx + 0.5) / G * 2 - 1, ay = (fy + 0.5) / G * 2 - 1; const d = [(ax + ay) * 0.5, 0, (ax - ay) * 0.5]; d[1] = 1 - Math.abs(d[0]) - Math.abs(d[2]); return norm(d); }

// opts.skip: species a real model now draws (assets/nature/veg.json), not grown
export async function growTrees(THREE, renderer, base = 'assets/pbr/atlas/', opts = {}) {
  const S = await makeVariants(THREE, base, opts.skip, opts.detail ?? 1);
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
  const all = []; for (const [name, sp] of Object.entries(S)) sp.list.forEach((v, i) => all.push({ name, i, ...v }));
  const cell = opts.cell || 112, cols = opts.cols || 4, rows = Math.ceil(all.length / cols), W = cols * G * cell, H = rows * G * cell;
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
    const matsA = v.mats.map(m => new THREE.MeshBasicMaterial({ map: m.map, vertexColors: true, alphaTest: cut(m), side: THREE.DoubleSide }));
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
      await idle();
    }
  };
  await pass(rtA, meshesA, new THREE.Color(0, 0, 0), 0); // onto transparent black: premultiplied, so edges and mips carry no background colour
  await pass(rtN, meshesN, new THREE.Color(0.5, 0.5, 1), 1); // facing you, and opaque: three multiplies a clear colour by its alpha, and at 0 the background was black, a wrong direction every leaf edge blended with (dark rims, dark thin crowns)
  for (const m of [...meshesA, ...meshesN]) { scene.remove(m); for (const mt of [].concat(m.material)) mt.dispose(); m.dispose(); }
  // the bake is antialiased (4 samples); keeping a multisampled target alive holds 4 more copies of the atlas in GPU
  // memory for nothing, so copy each into a plain one with mipmaps and let the multisampled one go
  const plain = (src, srgb, gain = 1) => { // gain: a thin crown shrunk to a few texels has under half cover, which the 0.5 cut in play would drop: lift it (colour with it, it's premultiplied)
    const dst = new THREE.WebGLRenderTarget(src.width, src.height, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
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
      lods: vs.map(v => ({ geo: v.geo, mats: v.mats })) });
  }
  out.targets = [tA, tN];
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
      const [px, py, pa] = any(pts), s = L * (0.65 + r() * 0.6), sd = r() < 0.5 ? -1 : 1, back = i / leaves, a = o.vert ? -Math.PI / 2 + (r() - 0.5) * 1.1 : pa + sd * (0.45 + r() * 0.75), col = any(o.col), x = px + (r() - 0.5) * 5, y = py + (r() - 0.5) * 5; // (the ones painted first lie behind, darker)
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
    env: { c: [0, L + (H - L) * 0.42, 0], rx: R * (0.92 + r() * 0.16), ru: (H - L) * 0.56, rl: (H - L) * 0.46, lump: 0.32, flat: o.flat ? 1 - o.flat * 0.5 : null },
    spray: { len: o.sz, ang: 0.8 - up * 0.45, droop: -0.12 - up * 0.25, face: 0.55, cover: o.cover ?? 1.7, gapMin: 0.05 }, bend: 0.55 };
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
    { sp: 'sage', form: { h: 1.1, w: 1.5, stems: 8, stemR: 0.018, flat: 0.2, sz: 0.36 }, tex: { leaf: 'thread', col: [[150, 160, 130], [136, 148, 118], [166, 170, 142], [128, 136, 112]], stem: wax, stemW: 0.004, stems: 3, size: 0.034, leaves: 520, lw: 1.8 } }, // California sagebrush: grey-green threads
    { sp: 'sage', form: { h: 1.5, w: 1.7, stems: 9, stemR: 0.02, sz: 0.4 }, tex: { leaf: 'thread', col: [[142, 152, 124], [158, 164, 136], [124, 132, 108]], stem: wax, stemW: 0.004, stems: 3, size: 0.036, leaves: 500, lw: 1.8 } },
    { sp: 'sage', form: { h: 0.8, w: 1.4, stems: 9, stemR: 0.014, flat: 0.4, sz: 0.32 }, tex: { leaf: 'needle', col: [[70, 82, 50], [84, 92, 58], [96, 98, 62]], stem: 'rgb(112,84,62)', stemW: 0.004, stems: 3, size: 0.013, leaves: 420, flower: { n: 9, cells: 7, col: [[150, 88, 55], [128, 70, 45], [168, 112, 78], [196, 166, 136]], r: 0.016, dot: 0.003, dots: 46, minT: 0.62 } } }, // buckwheat, its heads gone rust
    { sp: 'sage', form: { h: 1.1, w: 1.8, stems: 10, stemR: 0.016, flat: 0.35, sz: 0.36 }, tex: { leaf: 'needle', col: [[64, 76, 46], [80, 88, 54]], stem: 'rgb(112,84,62)', stemW: 0.004, stems: 3, size: 0.013, leaves: 400, flower: { n: 10, cells: 8, col: [[140, 80, 50], [120, 66, 42], [156, 100, 66]], r: 0.018, dot: 0.0032, dots: 50, minT: 0.6 } } },
    { sp: 'sage', form: { h: 1.3, w: 1.5, stems: 8, stemR: 0.018, up: true, sz: 0.42 }, tex: { leaf: 'lance', col: [[196, 200, 186], [180, 188, 172], [206, 206, 194]], stem: 'rgb(170,160,140)', stemW: 0.005, stems: 2, size: 0.06, leaves: 90, vert: true, rib: 'rgba(160,168,150,0.5)', flower: { kind: 'wand', cells: 5, n: 2, len: 0.2, stalk: 'rgb(190,180,158)', col: [[200, 192, 172], [176, 166, 146]], dot: 0.004, dots: 22, minT: 0.45 } } }, // white sage: silver leaves in upright tufts, pale wands
    { sp: 'sage', form: { h: 1.3, w: 1.6, stems: 9, stemR: 0.018, sz: 0.38 }, tex: { leaf: 'lance', col: [[62, 74, 46], [74, 84, 52], [70, 72, 46]], stem: 'rgb(84,70,54)', stemW: 0.004, stems: 2, size: 0.03, leaves: 190, flower: { kind: 'whorl', cells: 5, n: 3, len: 0.16, stalk: 'rgb(70,56,42)', col: [[66, 50, 38], [84, 64, 46]], dot: 0.011, dots: 4, minT: 0.45 } } }, // black sage
    { sp: 'sage', form: { h: 0.9, w: 1.1, stems: 12, stemR: 0.009, up: true, sz: 0.36, cover: 1.3 }, tex: { leaf: 'thread', col: [[96, 104, 58], [120, 110, 62], [140, 118, 70], [110, 96, 60]], stem: 'rgb(116,108,62)', stemW: 0.003, stems: 6, spread: 0.12, fork: 0.35, size: 0.011, leaves: 200, lw: 1.6, flower: { n: 12, col: [[190, 140, 60], [160, 100, 50]], r: 0.006, dot: 0.003, dots: 5, minT: 0.35 } } }, // deerweed: a wiry broom
    { sp: 'sage', grow: (B, r) => rosette(B, r, { n: 46, r: 0.6, stalk: 2.4 }), yucca: true }, // chaparral yucca
    // chaparral
    { sp: 'chamise', form: { h: 2.0, w: 2.3, stems: 10, stemR: 0.028, up: true, sz: 0.46 }, tex: { leaf: 'needle', col: [[64, 72, 40], [72, 78, 44], [56, 64, 36], [84, 88, 50]], stem: 'rgb(98,76,58)', stemW: 0.005, stems: 3, spread: 0.24, size: 0.012, leaves: 620, flower: { n: 9, cells: 5, col: [[112, 76, 54], [126, 88, 62], [98, 70, 50]], r: 0.022, dot: 0.0025, dots: 44, minT: 0.68 } } }, // chamise: wands of needle bundles, the flower heads gone rust-brown
    { sp: 'chamise', form: { h: 2.8, w: 2.7, stems: 11, stemR: 0.034, up: true, sz: 0.52 }, tex: { leaf: 'needle', col: [[60, 68, 38], [70, 76, 42], [82, 86, 50]], stem: 'rgb(98,76,58)', stemW: 0.005, stems: 3, spread: 0.24, size: 0.012, leaves: 640, flower: { n: 8, cells: 4, col: [[108, 74, 52], [122, 84, 60]], r: 0.022, dot: 0.0025, dots: 44, minT: 0.68 } } },
    { sp: 'chamise', form: { h: 2.2, w: 2.7, stems: 9, stemR: 0.03, flat: 0.25, sz: 0.4, cover: 1.9 }, tex: { leaf: 'round', col: [[46, 62, 36], [54, 70, 40], [60, 72, 44], [70, 84, 50]], stem: 'rgb(96,86,74)', stemW: 0.005, stems: 2, size: 0.017, leaves: 430 } }, // ceanothus: small round leaves on stiff grey twigs
    { sp: 'chamise', form: { h: 2.4, w: 2.9, stems: 6, stemR: 0.06, lift: 0.5, twist: true, sz: 0.4 }, bark: 'manz', tex: { leaf: 'oval', col: [[118, 132, 98], [104, 120, 88], [130, 140, 108]], stem: 'rgb(122,52,36)', stemW: 0.006, stems: 2, size: 0.038, leaves: 120, vert: true, rib: 'rgba(190,196,150,0.45)' } }, // manzanita: grey-green leaves held edge-up on red limbs
    { sp: 'chamise', form: { h: 3.4, w: 3.5, stems: 7, stemR: 0.08, lift: 0.8, twist: true, sz: 0.46 }, bark: 'manz', tex: { leaf: 'oval', col: [[112, 128, 94], [124, 136, 104]], stem: 'rgb(122,52,36)', stemW: 0.006, stems: 2, size: 0.04, leaves: 125, vert: true, rib: 'rgba(190,196,150,0.45)' } },
    { sp: 'chamise', form: { h: 3.6, w: 3.5, stems: 8, stemR: 0.06, lift: 0.4, sz: 0.5 }, tex: { leaf: 'lance', col: [[50, 72, 40], [60, 82, 46], [56, 70, 42], [74, 94, 54]], stem: 'rgb(90,76,60)', stemW: 0.006, stems: 2, size: 0.075, leaves: 90, flower: { n: 3, cells: 3, col: [[170, 32, 28], [190, 52, 30], [150, 30, 26]], r: 0.03, dot: 0.0055, dots: 30, minT: 0.6 } } }, // toyon: big dark leaves, bunches of red berries for the winter
    // the yards: what people here plant along the front of a house
    { sp: 'shrub', form: { h: 1.0, w: 1.2, stems: 9, stemR: 0.013, sz: 0.3, cover: 2 }, tex: { leaf: 'oval', col: [[50, 72, 40], [62, 84, 46], [76, 94, 52], [98, 88, 54]], stem: 'rgb(92,76,60)', stemW: 0.004, stems: 2, size: 0.046, leaves: 190, flower: { n: 4, cells: 4, col: [[238, 218, 216], [226, 184, 188]], r: 0.026, dot: 0.005, dots: 26, minT: 0.7 } } }, // Indian hawthorn: dark leathery domes, pale pink blossom
    { sp: 'shrub', form: { h: 0.95, w: 1.05, stems: 10, stemR: 0.011, sz: 0.26, cover: 2.5 }, tex: { leaf: 'round', col: [[76, 106, 50], [92, 122, 56], [112, 140, 68]], stem: 'rgb(110,96,72)', stemW: 0.003, stems: 3, size: 0.019, leaves: 480 } }, // boxwood: small bright leaves, clipped tight
    { sp: 'shrub', form: { h: 2.1, w: 1.9, stems: 13, stemR: 0.02, up: true, sz: 0.46, cover: 1.9 }, tex: { leaf: 'lance', col: [[66, 90, 52], [78, 102, 60], [58, 80, 48]], stem: 'rgb(118,108,84)', stemW: 0.005, stems: 2, size: 0.12, leaves: 105, rib: 'rgba(200,214,160,0.5)', flower: { n: 3, cells: 5, col: [[222, 98, 130], [238, 146, 166], [206, 78, 112]], r: 0.04, dot: 0.011, dots: 18, minT: 0.72 } } }, // oleander: long narrow leaves, pink flowers at the ends
    { sp: 'shrub', form: { h: 0.95, w: 1.25, stems: 12, stemR: 0.011, up: true, sz: 0.34, cover: 1.9 }, tex: { leaf: 'needle', col: [[86, 104, 76], [104, 120, 92], [74, 92, 66]], stem: 'rgb(120,104,82)', stemW: 0.004, stems: 4, spread: 0.2, size: 0.021, leaves: 460, flower: { n: 9, cells: 5, col: [[118, 128, 192], [142, 150, 206]], r: 0.009, dot: 0.003, dots: 9, minT: 0.45 } } }, // rosemary, a haze of blue
    { sp: 'shrub', form: { h: 0.8, w: 1.4, stems: 11, stemR: 0.01, flat: 0.25, sz: 0.3, cover: 2.1 }, tex: { leaf: 'oval', col: [[72, 98, 50], [86, 112, 58], [98, 122, 66]], stem: 'rgb(110,96,66)', stemW: 0.0035, stems: 2, size: 0.04, leaves: 190, flower: { n: 8, cells: 7, col: [[238, 184, 52], [234, 124, 52], [208, 84, 122]], r: 0.014, dot: 0.0042, dots: 24, minT: 0.55 } } }, // lantana: yellow, orange and pink buttons
    { sp: 'shrub', form: { h: 2.0, w: 2.3, stems: 8, stemR: 0.026, sz: 0.44, cover: 1.8 }, tex: { leaf: 'oval', col: [[70, 98, 48], [84, 112, 56]], stem: 'rgb(110,88,66)', stemW: 0.005, stems: 2, size: 0.055, leaves: 110, flower: { n: 22, cells: 8, col: [[190, 40, 122], [208, 62, 142], [168, 30, 108], [222, 96, 164]], r: 0.034, dot: 0.012, dots: 20, minT: 0.3 } } }, // bougainvillea: magenta all over
    { sp: 'shrub', form: { h: 1.4, w: 1.55, stems: 9, stemR: 0.018, sz: 0.34, cover: 2.1 }, tex: { leaf: 'lance', col: [[130, 142, 98], [152, 160, 118], [102, 120, 78], [176, 178, 140]], stem: 'rgb(112,100,80)', stemW: 0.004, stems: 2, size: 0.058, leaves: 180, rib: 'rgba(226,226,190,0.55)' } }, // variegated pittosporum: grey-green edged in cream
    { sp: 'shrub', form: { h: 1.8, w: 1.5, stems: 9, stemR: 0.02, up: true, sz: 0.4, cover: 2 }, tex: { leaf: 'oval', col: [[58, 82, 44], [70, 94, 50], [80, 104, 58]], stem: 'rgb(104,80,62)', stemW: 0.0045, stems: 2, size: 0.075, leaves: 110, flower: { n: 9, cells: 8, col: [[152, 56, 42], [174, 78, 54], [134, 46, 38]], r: 0.028, dot: 0.012, dots: 10, minT: 0.78 } } }, // red-tip photinia: the new leaves copper red
    // roadsides, fences and old cuts: the first brush back on bare ground
    { sp: 'bush', form: { h: 1.4, w: 1.8, stems: 10, stemR: 0.016, sz: 0.38, cover: 1.9 }, tex: { leaf: 'oval', col: [[86, 104, 54], [98, 116, 62], [114, 126, 72]], stem: 'rgb(116,98,72)', stemW: 0.004, stems: 3, size: 0.02, leaves: 430, flower: { n: 6, cells: 4, col: [[214, 204, 178], [196, 184, 156]], r: 0.018, dot: 0.003, dots: 30, minT: 0.65 } } }, // coyote brush, going to seed
    { sp: 'bush', form: { h: 1.6, w: 1.4, stems: 13, stemR: 0.011, up: true, sz: 0.44, cover: 1.6 }, tex: { leaf: 'thread', col: [[92, 114, 54], [106, 124, 60], [82, 100, 50]], stem: 'rgb(98,112,60)', stemW: 0.003, stems: 6, spread: 0.12, fork: 0.4, size: 0.022, leaves: 340, lw: 1.7 } }, // broom baccharis: a bright green broom
    { sp: 'bush', form: { h: 0.9, w: 1.1, stems: 11, stemR: 0.01, up: true, sz: 0.32, cover: 1.8 }, tex: { leaf: 'needle', col: [[104, 114, 66], [122, 128, 78]], stem: 'rgb(122,106,76)', stemW: 0.0035, stems: 4, size: 0.017, leaves: 340, flower: { n: 9, cells: 7, col: [[206, 164, 58], [184, 142, 62], [170, 140, 92]], r: 0.012, dot: 0.0035, dots: 18, minT: 0.68 } } }, // goldenbush
    { sp: 'bush', form: { h: 0.8, w: 1.15, stems: 12, stemR: 0.01, sz: 0.34, cover: 1.2 }, tex: { leaf: 'thread', col: [[138, 118, 90], [154, 134, 104], [120, 102, 78]], stem: 'rgb(124,106,82)', stemW: 0.003, stems: 5, size: 0.02, leaves: 170, lw: 1.5 } }, // last year's brush, dry and brown
    { sp: 'bottlebrush', form: { h: 2.4, w: 2.0, stems: 9, stemR: 0.026, up: true, sz: 0.42, cover: 1.8 }, tex: { leaf: 'lance', col: [[84, 104, 62], [98, 118, 72], [112, 122, 82]], stem: 'rgb(118,98,76)', stemW: 0.0045, stems: 3, size: 0.075, leaves: 170, flower: { kind: 'spike', n: 2.4, cells: 6, len: 0.1, r: 0.03, col: [[196, 30, 34], [214, 48, 44], [170, 22, 30]], minT: 0.6 } } }, // bottlebrush: narrow leaves, red brushes
    { sp: 'bottlebrush', form: { h: 3.3, w: 2.7, stems: 4, stemR: 0.055, lift: 0.9, sz: 0.5, cover: 1.8 }, tex: { leaf: 'lance', col: [[88, 108, 64], [102, 120, 74]], stem: 'rgb(118,98,76)', stemW: 0.0045, stems: 3, size: 0.08, leaves: 170, flower: { kind: 'spike', n: 2, cells: 5, len: 0.11, r: 0.032, col: [[200, 34, 36], [180, 26, 32]], minT: 0.55 } } },
    { sp: 'iceplant', form: { h: 0.26, w: 1.5, stems: 16, stemR: 0.006, flat: 0.5, sz: 0.2, cover: 2.2 }, tex: { leaf: 'thread', col: [[104, 126, 66], [122, 142, 78], [138, 150, 90], [158, 112, 76]], stem: 'rgb(140,110,80)', stemW: 0.004, stems: 3, size: 0.05, leaves: 110, lw: 6, flower: { n: 5, cells: 5, col: [[206, 58, 150], [226, 96, 176]], r: 0.013, dot: 0.0055, dots: 18, minT: 0.35 } } }, // ice plant: a mat of fat fingers, magenta daisies
    { sp: 'iceplant', form: { h: 0.32, w: 1.2, stems: 14, stemR: 0.006, flat: 0.4, sz: 0.2, cover: 2.2 }, tex: { leaf: 'thread', col: [[96, 118, 60], [114, 134, 72], [150, 100, 70]], stem: 'rgb(140,110,80)', stemW: 0.004, stems: 3, size: 0.055, leaves: 105, lw: 6 } },
  ];
  const T = { bark: texFrom(THREE, barkCanvas('brown', rng(61)), true, true), manz: texFrom(THREE, barkCanvas('manz', rng(62)), true, true), yucca: texFrom(THREE, yuccaLeaf(rng(63))), stalk: texFrom(THREE, stalkCard(rng(64))) };
  const S = { sage: { trans: 0.22, sway: 0.014, list: [] }, chamise: { trans: 0.16, sway: 0.01, list: [] }, shrub: { trans: 0.2, sway: 0.008, list: [] }, bush: { trans: 0.2, sway: 0.014, list: [] }, bottlebrush: { trans: 0.2, sway: 0.014, list: [] }, iceplant: { trans: 0.18, sway: 0.002, list: [] } };
  for (let i = 0; i < C.length; i++) {
    await idle(); const c = C[i], r = rng(1100 + i), B = new Builder();
    if (c.yucca) { c.grow(B, r); // the stalk's capsule cards went into the leaves after the spears: split them into a third group of their own
      const L = B.g[1], K = B.spears; B.g[2] = { p: L.p.splice(K * 3), n: L.n.splice(K * 3), u: L.u.splice(K * 2), c: L.c.splice(K * 3) };
      const m = [new THREE.MeshStandardMaterial({ map: T.bark, roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: T.yucca, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ map: T.stalk, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide, name: 'stalk_leaf' })];
      S[c.sp].list.push({ geo: B.geometry(THREE), mats: m }); continue; }
    const at = await sprigSheet(rng(1200 + i), { ...c.tex, sz: c.form.sz }), leaf = texFrom(THREE, at.cv); leaf.userData.bakeCut = 0.2; B.sprayCells = at.cells; crown(B, r, bush(r, c.form), opts.detail ?? 1);
    S[c.sp].list.push({ geo: B.geometry(THREE), mats: [new THREE.MeshStandardMaterial({ map: c.bark === 'manz' ? T.manz : T.bark, roughness: c.bark === 'manz' ? 0.6 : 0.95 }), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.5, roughness: 0.78, side: THREE.DoubleSide })] });
  }
  return speciesFrom(THREE, renderer, S, { cell: opts.cell || 80 });
}
