// Every word on the ring's walls, on one sheet: company names with their marks (all made up here), dock numbers, yard notices, place names.
//   INK.cell(key) -> { u0, v0, u1, v1, w, h }     key: 'n' + i a company, light letters; 'd' + i the same, dark letters; or a small one by its text
//   drawInk(ctx, w, h) draws the sheet once (src/world/towns/ring/kit.js)
export const W = 2048, H = 2560; const CW = 512, CH = 128;
// name, second line, mark, typeface, colour on a dark wall, colour on a light one
export const FIRMS = [
  ['ALDERPOINT', 'INSTRUMENTS', 'peak', 'g', '#f4f2ec', '#1f3a5a'], ['Verrano', 'Medical Systems', 'leaf', 'r', '#f4f2ec', '#1c6a62'], ['KESTREL', 'AERO WORKS', 'wing', 'c', '#ffffff', '#9c2a1e'], ['Quarry & Finch', 'Cabinet Makers', 'sq', 's', '#f0e6d2', '#4a3020'],
  ['NORTHLINE', 'LOGISTICS', 'bars', 'c', '#ffffff', '#1d4e89'], ['tessera', 'surfaces', 'hex', 'r', '#ffffff', '#b0552a'], ['HALYARD', 'MARINE SUPPLY', 'ring', 'g', '#f4f2ec', '#17415c'], ['Brightwell', 'Optics', 'sun', 'r', '#ffffff', '#c0761a'],
  ['MESA RIDGE', 'BREWING CO.', 'peak', 'c', '#f2dcae', '#5a3416'], ['Corvane', 'Robotics', 'hex', 'g', '#ffffff', '#2d3238'], ['SABLE CREEK', 'PRINTING', 'bars', 's', '#f4f2ec', '#22262a'], ['Lumora', 'Lighting', 'sun', 'r', '#ffffff', '#2f5f9c'],
  ['IRONBARK', 'FABRICATION', 'sq', 'c', '#ffffff', '#7c1f18'], ['Palisade', 'Plumbing Supply', 'drop', 'g', '#ffffff', '#1b5fa0'], ['OCOTILLO', 'FOODS', 'leaf', 's', '#fbe9c8', '#a8431c'], ['Stratum', 'Bio', 'ring', 'r', '#ffffff', '#4b2f7a'],
  ['GREENGATE', 'NURSERY SUPPLY', 'leaf', 'c', '#eaf3dd', '#2f5f33'], ['Arden Vale', 'Orthotics', 'wing', 's', '#ffffff', '#35506b'], ['TORREON', 'TILE & STONE', 'sq', 'g', '#f7e7d4', '#8e4527'], ['Fathom', 'Sonar', 'drop', 'r', '#ffffff', '#0f4c66'],
  ['CASTELLAN', 'SECURITY', 'hex', 'c', '#ffffff', '#23282d'], ['Bluebell', 'Paper Goods', 'ring', 's', '#ffffff', '#2d62a8'], ['REDSHANK', 'MOTORSPORT', 'wing', 'c', '#ffffff', '#b3231a'], ['Willow & Ash', 'Furniture', 'leaf', 's', '#f3ead8', '#54603a'],
  ['PROVIDENT', 'SEALS & GASKETS', 'ring', 'g', '#ffffff', '#4b5157'], ['Cendra', 'Ceramics', 'drop', 'r', '#ffffff', '#a65a38'], ['HIGHWATER', 'POOL & SPA', 'drop', 'c', '#ffffff', '#1878a8'], ['Tamarisk', 'Therapeutics', 'hex', 'g', '#ffffff', '#5a2d62'],
];
const FACE = { g: ['800', '"Montserrat", "Arial Black", sans-serif'], r: ['700', '"Poppins", "Trebuchet MS", sans-serif'], c: ['700', '"Barlow Condensed", "Oswald", "Arial Narrow", sans-serif'], s: ['700', '"Playfair Display", Georgia, serif'] };
// the small ones: [text, wide cells of 128, high cells of 64, how it is painted]
const NOTES = [
  ...Array.from({ length: 24 }, (_, i) => ['' + (i + 1), 1, 1, 'num']), ['RECEIVING', 3, 1, 'blue'], ['VISITOR', 2, 1, 'plain'], ['NO PARKING|FIRE LANE', 2, 2, 'red'], ['CAUTION|TRUCKS BACKING', 3, 2, 'yellow'], ['FDC', 1, 1, 'red'], ['HIGH VOLTAGE', 2, 1, 'yellow'], ['AUTHORIZED|VEHICLES ONLY', 2, 2, 'white'], ['SHIPPING', 3, 1, 'blue'], ['12\'-6"', 1, 1, 'yellow'],
  ['NORTHLINE', 4, 1, 'truck'], ['OCOTILLO FOODS', 4, 1, 'truck2'], ['PALISADE', 4, 1, 'truck3'], ['FOR LEASE', 3, 2, 'lease'], ['HOME|GUEST', 5, 2, 'board'],
  ['RANCHO BERNARDO', 6, 1, 'bronze'], ['BERNARDO HEIGHTS', 6, 1, 'bronze'], ['CARMEL MOUNTAIN', 6, 1, 'bronze'], ['SABRE SPRINGS', 6, 1, 'bronze'], ['SCRIPPS RANCH', 6, 1, 'gold'], ['4S RANCH', 4, 1, 'gold'], ['PEÑASQUITOS', 5, 1, 'bronze'], ['CARMEL VALLEY', 6, 1, 'gold'], ['TIERRASANTA', 5, 1, 'gold'], ['SPORTSPARK', 5, 1, 'bronze'], ['BUSINESS PARK', 6, 1, 'bronze'], ['THE COMMONS', 5, 1, 'bronze'], ['MERCADO', 4, 1, 'bronze'], ['THE INN', 4, 1, 'bronze'], ['MESA COLLEGE', 5, 1, 'bronze'],
  ...['NINE HERONS PHO', 'MOON JAR BBQ', 'PAPER LANTERN', 'TIN CUP RAMEN', 'MESA DONUT', 'LACQUER NAILS', 'LITTLE OX GRILL', 'PLUM & BARLEY', 'TEA PAVILION', 'SUDS LAUNDRY', 'VACUUM & SEW', 'MERIDIAN MOTORS'].map((t, i) => [t, 4, 1, ['shop', 'shop2', 'shop3'][i % 3]]),
  ['MARKET', 4, 2, 'shop'], ['PHARMACY', 4, 2, 'shop2'], ['CINEMA', 4, 2, 'shop3'], ['HARDWARE', 4, 2, 'shop'], ['BOOKS', 3, 2, 'shop2'], ['BAKERY', 3, 2, 'shop3'], ['NOODLES', 3, 2, 'shop'], ['CYCLES', 3, 2, 'shop2'], ['PETS', 3, 2, 'shop3'], ['MOTORS', 4, 2, 'shop'],
];
const Y0 = Math.ceil(FIRMS.length / 4) * CH; // the names in white, four across (their colour comes with the face: INK.tint); the small ones under them
const PLACE = new Map(); { let x = 0, y = Y0; for (const h of [1, 2]) { for (const [t, w, q, k] of NOTES) { if (q !== h) continue; if (x + w * 128 > W) { x = 0; y += h * 64; } PLACE.set(t, { x, y, w: w * 128, h: h * 64, k }); x += w * 128; } x = 0; y += h * 64; } if (y > H) throw new Error('ring ink: the sheet is full'); }
export const SHOPS = NOTES.filter(n => n[3].startsWith('shop')).map(n => n[0]);
export const INK = { cell(k) { let q = PLACE.get(k); if (!q) { const i = +k.slice(1) % FIRMS.length; q = { x: (i % 4) * CW, y: (i / 4 | 0) * CH, w: CW, h: CH }; } return { u0: (q.x + 1) / W, u1: (q.x + q.w - 1) / W, v0: 1 - (q.y + q.h - 1) / H, v1: 1 - (q.y + 1) / H, w: q.w, h: q.h }; },
  tint: k => PLACE.has(k) ? '#ffffff' : FIRMS[+k.slice(1) % FIRMS.length][k[0] === 'd' ? 5 : 4] };

function mark(c, k, x, y, r) { // a company's mark, r half its height
  c.save(); c.translate(x, y); c.lineWidth = r * 0.2; c.beginPath();
  if (k === 'peak') { c.moveTo(-r, r * 0.8); c.lineTo(-r * 0.2, -r * 0.8); c.lineTo(r * 0.2, 0); c.lineTo(r * 0.45, -r * 0.35); c.lineTo(r, r * 0.8); c.closePath(); c.fill(); }
  else if (k === 'leaf') { c.moveTo(-r * 0.8, r * 0.8); c.quadraticCurveTo(-r, -r, r * 0.9, -r * 0.9); c.quadraticCurveTo(r * 0.9, r * 0.9, -r * 0.8, r * 0.8); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = r * 0.13; c.beginPath(); c.moveTo(-r * 0.75, r * 0.75); c.lineTo(r * 0.5, -r * 0.5); c.stroke(); }
  else if (k === 'wing') { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r, -r * 0.7 + i * r * 0.55); c.lineTo(r - i * r * 0.45, -r * 0.7 + i * r * 0.55); c.lineTo(r * 0.7 - i * r * 0.45, -r * 0.3 + i * r * 0.55); c.lineTo(-r * 0.7, -r * 0.3 + i * r * 0.55); c.fill(); } }
  else if (k === 'sq') { c.fillRect(-r * 0.85, -r * 0.85, r * 0.78, r * 0.78); c.fillRect(r * 0.07, r * 0.07, r * 0.78, r * 0.78); c.strokeRect(r * 0.16, -r * 0.76, r * 0.6, r * 0.6); }
  else if (k === 'bars') for (let i = 0; i < 4; i++) c.fillRect(-r * 0.9 + i * r * 0.48, r * 0.8 - r * (0.5 + i * 0.37), r * 0.32, r * (0.5 + i * 0.37));
  else if (k === 'hex') { for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.0472 + 0.5236) * r * 0.9, Math.sin(i * 1.0472 + 0.5236) * r * 0.9); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.34, 0, 7); c.fill(); }
  else if (k === 'ring') { c.arc(0, 0, r * 0.78, 0.5, 5.6); c.lineWidth = r * 0.28; c.stroke(); c.beginPath(); c.arc(r * 0.35, -r * 0.05, r * 0.24, 0, 7); c.fill(); }
  else if (k === 'sun') { c.arc(0, 0, r * 0.42, 0, 7); c.fill(); for (let i = 0; i < 10; i++) { const a = i * 0.6283; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); c.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); c.lineWidth = r * 0.14; c.stroke(); } }
  else if (k === 'drop') { c.moveTo(0, -r * 0.95); c.bezierCurveTo(r * 0.9, r * 0.1, r * 0.75, r * 0.9, 0, r * 0.9); c.bezierCurveTo(-r * 0.75, r * 0.9, -r * 0.9, r * 0.1, 0, -r * 0.95); c.fill(); }
  c.restore();
}
const fit = (c, t, w, px, face) => { c.font = `${face[0]} ${px}px ${face[1]}`; const m = c.measureText(t).width; if (m > w) c.font = `${face[0]} ${px * w / m}px ${face[1]}`; return Math.min(w, m); };
export function drawInk(c) {
  c.clearRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  FIRMS.forEach(([a, b, m, f], i) => { const x = (i % 4) * CW, y = (i / 4 | 0) * CH, F = FACE[f]; c.save(); c.beginPath(); c.rect(x, y, CW, CH); c.clip(); c.fillStyle = c.strokeStyle = '#ffffff'; mark(c, m, x + 58, y + 64, 44); c.textAlign = 'left'; fit(c, a, 380, 62, F); c.fillText(a, x + 118, y + 72); fit(c, b, 372, 27, F); try { c.letterSpacing = '3px'; } catch (e) { } c.fillText(b, x + 121, y + 107); try { c.letterSpacing = '0px'; } catch (e) { } c.restore(); });
  { const q = PLACE.get('HOME|GUEST'), { x, y, w, h } = q; c.fillStyle = '#14241c'; c.fillRect(x, y, w, h); c.strokeStyle = '#e8e6dc'; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, w - 10, h - 10); c.textAlign = 'center'; for (const [t, u, px, f] of [['HOME', 0.17, 26], ['INNING', 0.5, 18], ['GUEST', 0.83, 26], ['BALL', 0.33, 13], ['OUT', 0.67, 13]]) { c.fillStyle = '#e8e6dc'; c.font = `700 ${px}px ${FACE.c[1]}`; c.fillText(t, x + w * u, y + (px > 14 ? 32 : 112)); } for (const [t, u, px] of [['07', 0.17, 62], ['4', 0.5, 54], ['05', 0.83, 62]]) { c.fillStyle = '#4a1b12'; c.font = `700 ${px}px "Courier New", monospace`; c.fillText('8'.repeat(t.length), x + w * u, y + 86); c.fillStyle = '#ff9a3c'; c.fillText(t, x + w * u, y + 86); } }
  const PAINT = { num: ['#e8c64a', '#17181a'], blue: ['#1d4c86', '#ffffff'], plain: ['#f3f1ea', '#23272b'], red: ['#f4f2ec', '#b01f18'], yellow: ['#edc22e', '#17181a'], white: ['#f1efe8', '#24282c'], lease: ['#f4f2ec', '#174a7c'] };
  for (const [t, q] of PLACE) { const { x, y, w, h, k } = q, L = t.split('|'), P = PAINT[k]; if (k === 'board') continue; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.textAlign = 'center';
    if (P) { c.fillStyle = P[0]; c.fillRect(x + 1, y + 1, w - 2, h - 2); c.strokeStyle = P[1]; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, w - 10, h - 10); c.fillStyle = P[1]; L.forEach((s, i) => { const px = h / L.length * 0.62; fit(c, s, w - 26, px, FACE.c); c.fillText(s, x + w / 2, y + h * (i + 0.5) / L.length + px * 0.35); }); for (let i = 0; i < w * h / 160; i++) { c.fillStyle = `rgba(70,60,48,${(i * 37 % 10) / 90})`; c.fillRect(x + i * 73 % w, y + i * 131 % h, 1 + i % 3, 1 + i % 2); } }
    else { const S = { bronze: '#3a2c1e', gold: '#c49a4a', truck: '#1d4e89', truck2: '#a8431c', truck3: '#1f6b46', shop: '#ffffff', shop2: '#ffd9a0', shop3: '#d6f0ff' }[k] || '#ffffff', F = k === 'bronze' || k === 'gold' ? FACE.s : k.startsWith('truck') ? FACE.g : FACE.r; c.fillStyle = S; const px = h * 0.74; fit(c, t, w - 14, px, F); c.fillText(t, x + w / 2, y + h * 0.5 + px * 0.34); }
    c.restore(); }
}
