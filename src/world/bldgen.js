// Buildings from their footprints. A footprint says a lot about what stands on it: a tract house is 150-350 m² with
// square corners and a wing or two; a detached garage is a 6 x 7 m box; a strip mall is long and 12-25 m deep; a big
// box fills its bounding rectangle and is huge; a garden-apartment block is long, two or three storeys and pitched.
// shapeOf reads the shape (area, the minimum bounding rectangle, how much of it the footprint fills, how square the
// corners are, how convex, how many corners); contextIndex reads what's round it (how built-up, a parking lot, school
// grounds or a park, a mapped shop, restaurant, bank or fire station at its door); planBuilding turns those, with the
// map's kind, height and roof colour, the street it faces, the zone (src/world/zones.js) and the neighbourhood's own
// look (src/world/regions.js: tract stucco, Spanish revival, ranch, modern, beach cottage, bungalow), into a plan: a
// type, its storeys, a roof form fitted to the footprint (src/world/roofs.js), its materials and its details (awnings
// over shop fronts, a tile mansard, a raised entrance parapet, floor bands, a cornice, a chimney, garage doors to the
// street, rooftop units, dishes, turbine vents). Everything comes from a hash of where the building stands, so every
// player sees the same town.
//   shapeOf(flat) -> { A, P, n, L, W, ang, aspect, fill, convex, ortho, reflex }
//   contextIndex(flats, areas, pois).at(x, z, S, flat) -> { near, meanA (within 60 m), cover (the share of the ground built on within
//        100 m), homes, big (house-sized and bigger ones there), parking, school, park, poi }
//   planBuilding(S, o) -> plan (o and the plan: see planBuilding)
//   rnd(x, z, salt) -> a seeded random stream for the building at (x, z)
//   wallFrames, awnings, bands, cornice, chimney, raisedFront: detail geometry for index.html's genBuilding

export const TYPE = { house: 'house', garage: 'garage', shed: 'shed', row: 'row', apartment: 'apartment', shop: 'shop', strip: 'strip',
  bigbox: 'bigbox', warehouse: 'warehouse', office: 'office', civic: 'civic', hall: 'hall',
  church: 'church', hotel: 'hotel', deck: 'deck', canopy: 'canopy', greenhouse: 'greenhouse', barn: 'barn' }; // (the last six only where the map says so: data/bclass.json)
// the facade shader's styles (src/world/surfaces.js): 0 house, 1 shop, 2 big box, 3 office, 4 shed, 5 apartment, 6 garage, 7 row
const FAC = { house: 0, garage: 6, shed: 4, row: 7, apartment: 5, shop: 1, strip: 1, bigbox: 2, warehouse: 2, office: 3, civic: 3, hall: 5,
  church: 5, hotel: 5, deck: 4, canopy: 4, greenhouse: 3, barn: 4 };
// what a business is called on its sign (src/world/bizsigns.js): made up, never a real business's name
const PLACE = ['Sagebrush', 'Blue Oak', 'Iron Mesa', 'Red Tail', 'Chaparral', 'Mesquite', 'Dry Creek', 'Lone Oak', 'Coyote Hill', 'Granite Hill', 'Sundown',
  'Silver Sage', 'Quail Run', 'Buckskin', 'Wagon Wheel', 'Sycamore', 'Juniper', 'Old Mill', 'Stagecoach', 'Copper Canyon', 'High Meadow', 'Cottonwood',
  'Bluebird', 'Toyon', 'Manzanita', 'Black Oak', 'Hawk Ridge', 'Saddleback', 'Rimrock', 'Windmill', 'Larkspur', 'Golden Poppy', 'Palisade', 'Trailhead'];
const SURNAME = ['Ashby', 'Vance', 'Marlowe', 'Kettering', 'Ortega', 'Lindqvist', 'Brandt', 'Whitlock', 'Ferraro', 'Nakamura', 'Castellanos', 'Holloway',
  'Pruitt', 'Galloway', 'Sorensen', 'Delgado', 'Okafor', 'Reyes', 'Hartwell', 'Quinlan'];
const TRADE = {
  bank: ['Savings', 'Credit Union', 'Bank', 'Trust'],
  fuel: ['Fuel', 'Gas & Go', 'Service', 'Petroleum'], shop: ['Supply', 'Goods'],
  office: ['Insurance', 'Realty', 'Law Group', 'Tax Service', 'Engineering', 'Accounting'],
  church: ['Community Church', 'Fellowship', 'Chapel', 'Baptist Church', 'Lutheran Church', 'Presbyterian Church', 'Church of the Valley'],
  school: ['Elementary', 'Middle School', 'Academy', 'Preschool', 'Learning Center'], hotel: ['Inn', 'Lodge', 'Suites', 'Motor Inn'],
  clinic: ['Medical Center', 'Urgent Care', 'Clinic', 'Dental', 'Medical Group', 'Chiropractic', 'Orthodontics'], civic: ['Community Center', 'Library', 'Senior Center'],
  works: ['Manufacturing', 'Fabrication', 'Logistics', 'Machine Works', 'Supply Co.', 'Industries'], gym: ['Athletic Club', 'Fitness', 'Sports Center'],
};
// the room behind the door (roomtrades.js) says what it's called; one the map names nothing in throws for its room among those of its trade
const ROOM = { food: ['cafe', 'burger', 'pizza', 'mexican', 'sandwich', 'asian', 'wings'], shop: ['retail', 'market', 'liquor', 'cleaners', 'barber', 'salon', 'phone', 'pets', 'retail', 'retail'] };
const WORDS = {
  cafe: ['Café', 'Coffee', 'Coffee House'], burger: ['Grill', 'Diner', 'Kitchen'], pizza: ['Pizzeria', 'Pizza'], mexican: ['Cantina', 'Taqueria', 'Taco Shop'], sandwich: ['Deli', 'Sandwich Co.', 'Bistro'], asian: ['Noodle House', 'Kitchen'], wings: ['Smokehouse', 'Wings'], sweets: ['Bakery', 'Creamery', 'Donuts'], indian: ['Curry House', 'Tandoor'],
  retail: ['Supply', 'Hardware', 'Outfitters', 'Goods', 'Feed & Tack', 'Furniture', 'Cyclery', 'Florist', 'Appliance'], market: ['Market', 'Grocery'], liquor: ['Liquor', 'Cellars'], cleaners: ['Cleaners'], barber: ['Barbers', 'Barber Shop'], salon: ['Salon', 'Hair Studio'], nails: ['Nails'], spa: ['Day Spa'], phone: ['Wireless', 'Mobile'], pets: ['Pet Supply', 'Grooming'], pharmacy: ['Pharmacy', 'Drugs'], studio: ['Yoga', 'Dance Studio', 'Pilates'], hall: ['Hall', 'Grange Hall', 'Community Hall'],
}, SIGN = { church: 'church', classroom: 'school', lobby: 'hotel', fitness: 'gym', studio: 'gym', works: 'works', clinic: 'clinic', office: 'office', bank: 'bank', counter: 'civic', hall: 'civic' }; for (const k of [...ROOM.food, 'sweets', 'indian']) SIGN[k] = 'food';
function bizName(r, trade, room) { const T = WORDS[room] || TRADE[trade] || TRADE.shop, t = T[Math.floor(r() * T.length)], pl = PLACE[Math.floor(r() * PLACE.length)];
  if ((trade === 'office' || /^(Dent|Chir|Orth)/.test(t)) && r() < 0.6) { const a = SURNAME[Math.floor(r() * SURNAME.length)], b = SURNAME[Math.floor(r() * SURNAME.length)]; return (a === b || r() < 0.5 ? a : a + ' & ' + b) + ' ' + t; }
  if (trade === 'civic' && t === 'Library') return pl + ' Branch Library';
  return pl + ' ' + t; }

export function hashXZ(x, z, salt = 0) {
  let h = Math.imul(Math.round(x * 10) | 0, 73856093) ^ Math.imul(Math.round(z * 10) | 0, 19349663) ^ Math.imul(salt + 1, 83492791);
  h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return (h ^ h >>> 16) >>> 0;
}
export function rnd(x, z, salt = 0) {
  let a = hashXZ(x, z, salt);
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- reading the shape
export function shapeOf(flat) {
  // the outline without repeated points and without corners that are really straight (traced footprints wobble)
  let P = [];
  const n0 = flat.length / 2;
  for (let i = 0; i < n0; i++) { const x = flat[i * 2], z = flat[i * 2 + 1], q = P.length; if (q && Math.hypot(x - P[q - 2], z - P[q - 1]) < 0.15) continue; P.push(x, z); }
  if (P.length >= 4 && Math.hypot(P[0] - P[P.length - 2], P[1] - P[P.length - 1]) < 0.15) P.length -= 2;
  for (let pass = 0; pass < 2; pass++) {
    const Q = [], n = P.length / 2;
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, c = (i + 1) % n, ax = P[i * 2] - P[a * 2], az = P[i * 2 + 1] - P[a * 2 + 1], bx = P[c * 2] - P[i * 2], bz = P[c * 2 + 1] - P[i * 2 + 1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), s = (ax * bz - az * bx) / (la * lb || 1), d = (ax * bx + az * bz) / (la * lb || 1);
      if (n - Q.length / 2 > 3 && d > 0 && Math.abs(s) < 0.16) continue; // under ~9 degrees off straight
      Q.push(P[i * 2], P[i * 2 + 1]);
    }
    P = Q.length >= 6 ? Q : P;
  }
  const n = P.length / 2;
  let A2 = 0, per = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; A2 += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; per += Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]); }
  const A = Math.abs(A2) / 2, sg = A2 >= 0 ? 1 : -1;
  // convex hull (monotone chain) and the smallest rectangle round it (one side lies along a hull edge)
  const pts = []; for (let i = 0; i < n; i++) pts.push([P[i * 2], P[i * 2 + 1]]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const H = lo.slice(0, -1).concat(hi.slice(0, -1));
  let hA = 0; for (let i = 0; i < H.length; i++) { const j = (i + 1) % H.length; hA += H[i][0] * H[j][1] - H[j][0] * H[i][1]; } hA = Math.abs(hA) / 2;
  let best = { area: Infinity, L: 1, W: 1, ang: 0, cx: 0, cz: 0 };
  for (let i = 0; i < H.length; i++) {
    const j = (i + 1) % H.length, dx = H[j][0] - H[i][0], dz = H[j][1] - H[i][1], l = Math.hypot(dx, dz); if (l < 1e-6) continue;
    const ux = dx / l, uz = dz / l; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of H) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const a = (u1 - u0) * (v1 - v0);
    if (a < best.area) {
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0;
      best = { area: a, L: Math.max(u1 - u0, v1 - v0), W: Math.min(u1 - u0, v1 - v0), ang: long ? Math.atan2(uz, ux) : Math.atan2(ux, -uz), cx: um * ux - vm * uz, cz: um * uz + vm * ux };
    }
  }
  // corners: square ones (90 or 270 degrees) and reflex ones (the notches of an L, T or U)
  let sq = 0, reflex = 0;
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, c = (i + 1) % n, ax = P[i * 2] - P[a * 2], az = P[i * 2 + 1] - P[a * 2 + 1], bx = P[c * 2] - P[i * 2], bz = P[c * 2 + 1] - P[i * 2 + 1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), d = (ax * bx + az * bz) / (la * lb || 1), s = (ax * bz - az * bx) * sg;
    if (Math.abs(d) < 0.21) sq++;
    if (s < 0) reflex++;
  }
  return { A, P: per, n, L: best.L, W: best.W, ang: best.ang, cx: best.cx, cz: best.cz, aspect: best.L / Math.max(best.W, 0.5),
    fill: A / Math.max(best.area, 1e-3), convex: A / Math.max(hA, 1e-3), ortho: sq / n, reflex };
}

// ---------------------------------------------------------------- where it stands
// What's round each building, read from whole lists at once (a tile's, or the core's), so the answer never depends on
// what happens to be loaded or in what order: how built-up it is (buildings within 60 m and their size), whether it
// sits by a parking lot, on school grounds or in a park (OpenStreetMap areas: 1 park, 2 parking, 3 school), and the
// mapped place inside or at its door (POIs: shop, restaurant, fast_food, cafe, bank, fuel, school, fire_station, ...).
//   contextIndex(flats, areas [[kind, flat]], pois [[type, x, z]]) -> { at(x, z, S, flat) -> ctx }
const CG = 64;
export function contextIndex(flats, areas = [], pois = []) {
  const bg = new Map(), ag = new Map(), pg = new Map(), key = (i, j) => i * 100003 + j;
  const put = (g, x, z, v) => { const k = key(Math.floor(x / CG), Math.floor(z / CG)); let c = g.get(k); if (!c) g.set(k, c = []); c.push(v); };
  for (const f of flats) {
    let x = 0, z = 0, a = 0; const n = f.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) { x += f[i * 2]; z += f[i * 2 + 1]; a += (f[j * 2] + f[i * 2]) * (f[j * 2 + 1] - f[i * 2 + 1]); }
    put(bg, x / n, z / n, [x / n, z / n, Math.abs(a) / 2]);
  }
  for (const [k, f] of areas) {
    if (k < 1 || k > 3 || f.length < 6) continue; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); }
    const A = { k, f }; for (let i = Math.floor(x0 / CG); i <= Math.floor(x1 / CG); i++) for (let j = Math.floor(z0 / CG); j <= Math.floor(z1 / CG); j++) { const kk = key(i, j); let c = ag.get(kk); if (!c) ag.set(kk, c = []); c.push(A); }
  }
  for (const [t, x, z, name] of [...pois, ...MAPLESS_STORES, ...PUMPS.map(p => ['fuel', ...p])]) put(pg, x, z, [t, x, z, name || '']);
  const cells = (g, x, z, r, fn) => { for (let i = Math.floor((x - r) / CG); i <= Math.floor((x + r) / CG); i++) for (let j = Math.floor((z - r) / CG); j <= Math.floor((z + r) / CG); j++) { const c = g.get(key(i, j)); if (c) for (const v of c) fn(v); } };
  const areaAt = (x, z) => { let k = 0; const c = ag.get(key(Math.floor(x / CG), Math.floor(z / CG))); if (c) for (const A of c) if (pipF(x, z, A.f)) k |= 1 << A.k; return k; };
  return {
    lot: (x, z) => !!(areaAt(x, z) & 4), // in a mapped parking lot
    at(x, z, S, flat) {
      let n = 0, sa = 0, ca = S.A, homes = 0, big = 0; cells(bg, x, z, 100, b => { const d = Math.hypot(b[0] - x, b[1] - z); if (d < 0.5 || d > 100) return; if (d < 60) { n++; sa += b[2]; } ca += b[2]; if (b[2] > 520) big++; else if (b[2] > 110) homes++; });
      // areas: under the middle, and just outside each side of its bounding rectangle
      const ux = Math.cos(S.ang), uz = Math.sin(S.ang), a = S.L / 2 + 9, b = S.W / 2 + 9;
      const under = areaAt(x, z); let by = 0;
      for (const [p, q] of [[a, 0], [-a, 0], [0, b], [0, -b]]) by |= areaAt(S.cx + ux * p - uz * q, S.cz + uz * p + ux * q);
      let poi = null, poiName = '', pd = 1e9; // the nearest, but a big store the footprint is named for (its anchor) over the shops round it
      const better = (d, name) => { const a = ANCHOR.test(name), c = ANCHOR.test(poiName); return a === c ? d < pd : a ? d <= 0 || d < pd : pd > 0 && d < pd; };
      cells(pg, x, z, Math.max(S.L, 20), p => { const d = pipF(p[1], p[2], flat) ? 0 : Math.hypot(p[1] - x, p[2] - z) - S.L / 2; if (d < 8 && better(d, p[3])) { pd = d; poi = p[0]; poiName = p[3]; } });
      return { near: n, meanA: n ? sa / n : 0, cover: ca / 31416, homes, big, parking: !!(by & 4) || !!(under & 4), school: !!(under & 8), park: !!(under & 2), poi, poiName };
    },
  };
}
function pipF(x, z, f) { let ins = false; for (let a = 0, n = f.length / 2, b = n - 1; a < n; b = a++) { const xa = f[a * 2], za = f[a * 2 + 1], xb = f[b * 2], zb = f[b * 2 + 1]; if ((za > z) !== (zb > z) && x < (xb - xa) * (z - za) / (zb - za) + xa) ins = !ins; } return ins; }

// ---------------------------------------------------------------- the local architecture
// How a house is built, by the look of where it is. Tract: the 70s-90s stucco tracts (concrete tile hips, some gables);
// Spanish: revival and Mediterranean (low clay hips and cross gables, short eaves, white and cream); ranch: low and wide
// (gables and hips, deep eaves, shingle or tile, tans); modern: flat or shed roofs over deep eaves (La Jolla, the beach,
// the hills); cottage: the beach towns' steep shingle gables; bungalow: the old city's small stucco houses.
const HSTYLE = {
  tract: { form: [['hip', 60], ['gable', 15], ['cross', 25]], mat: [['tile', 68], ['clay', 14], ['shingle', 18]], pitch: [0.36, 0.46], over: [0.45, 0.6], walls: 'tract' },
  spanish: { form: [['hip', 48], ['cross', 37], ['gable', 15]], mat: [['clay', 1]], pitch: [0.28, 0.36], over: [0.25, 0.4], walls: 'spanish' },
  ranch: { form: [['gable', 45], ['hip', 35], ['cross', 20]], mat: [['shingle', 52], ['tile', 36], ['metal', 12]], pitch: [0.27, 0.36], over: [0.6, 0.85], walls: 'ranch' },
  modern: { form: [['flat', 75], ['shed', 25]], mat: [['membrane', 1]], pitch: [0.08, 0.14], over: [0.7, 1.1], walls: 'modern' },
  cottage: { form: [['gable', 64], ['cross', 26], ['hip', 10]], mat: [['shingle', 85], ['tile', 15]], pitch: [0.5, 0.75], over: [0.3, 0.45], walls: 'coast' },
  bungalow: { form: [['gable', 42], ['hip', 38], ['flat', 20]], mat: [['shingle', 70], ['tile', 30]], pitch: [0.3, 0.42], over: [0.4, 0.6], walls: 'bungalow' },
  // the big 1980s estate houses on Poway's acre lots: gables and cross gables in flat concrete tile, light stucco, white
  // trim, often a two-storey wing, chimneys, skylights, solar
  estate: { form: [['cross', 55], ['gable', 33], ['hip', 12]], mat: [['tile', 70], ['clay', 15], ['shingle', 15]], pitch: [0.38, 0.5], over: [0.55, 0.75], walls: 'estate' },
};
// Poway by neighbourhood (src/world/regions.js), the county by zone (src/world/zones.js); strip: how its shops are fronted
const ARCH_REGION = {
  'old-poway': { house: [['ranch', 55], ['tract', 25], ['spanish', 20]], strip: [['metal', 35], ['canvas', 35], ['tile', 30]] },
  'town-center': { house: [['tract', 50], ['ranch', 30], ['spanish', 20]], strip: [['tile', 60], ['metal', 20], ['canvas', 20]] },
  'civic-center': { house: [['tract', 60], ['spanish', 25], ['ranch', 15]], civicClay: 0.8 },
  'starridge': { house: [['tract', 72], ['ranch', 18], ['spanish', 10]] },
  'silverset': { house: [['ranch', 60], ['tract', 30], ['spanish', 10]] },
  'twin-peaks': { house: [['tract', 65], ['ranch', 25], ['spanish', 10]] },
  'espola': { house: [['tract', 60], ['spanish', 25], ['ranch', 15]] },
  'lake-poway': { house: [['spanish', 40], ['ranch', 35], ['tract', 25]] },
  'green-valley': { house: [['spanish', 45], ['ranch', 40], ['tract', 10], ['modern', 5]] },
  'valle-verde': { house: [['spanish', 50], ['ranch', 35], ['tract', 15]] },
  'blue-sky': { house: [['ranch', 60], ['spanish', 40]] },
  'mt-woodson': { house: [['ranch', 55], ['spanish', 35], ['modern', 10]] },
};
const ARCH_ZONE = {
  rich: { house: [['spanish', 45], ['modern', 25], ['tract', 20], ['ranch', 10]], strip: [['canvas', 55], ['tile', 30], ['metal', 15]] },
  comfy: { house: [['tract', 48], ['spanish', 34], ['ranch', 18]] },
  suburb: { house: [['tract', 62], ['ranch', 24], ['spanish', 14]] },
  working: { house: [['bungalow', 48], ['tract', 34], ['ranch', 18]], strip: [['canvas', 40], ['metal', 40], ['tile', 20]] },
  beach: { house: [['cottage', 45], ['modern', 25], ['tract', 20], ['spanish', 10]], strip: [['canvas', 50], ['metal', 30], ['tile', 20]] },
  downtown: { house: [['modern', 40], ['bungalow', 30], ['spanish', 30]], strip: [['canvas', 60], ['metal', 35], ['tile', 5]] },
  rural: { house: [['ranch', 70], ['spanish', 15], ['tract', 15]], strip: [['metal', 50], ['canvas', 25], ['tile', 25]] },
};
const STRIP0 = [['tile', 42], ['metal', 30], ['canvas', 28]];
const ACCENTS = [[0x24466e, 3], [0x1f6b6b, 2], [0x8a2a22, 2], [0x2f5a3c, 2], [0x3d3d3a, 2], [0xb5893a, 1]]; // big-box accent bands: navy, teal, red, green, charcoal, ochre
// what the walls are clad in, by local look (houses, garages) or by type; layer names of src/world/wallarr.js
const SKINS = {
  tract: [['stucco', 34], ['stucco_sand', 28], ['stucco_fine', 17], ['plaster_old', 8], ['siding_lap', 8], ['panel_smooth', 5]],
  spanish: [['stucco_lace', 36], ['stucco_sand', 22], ['plaster_smooth', 18], ['plaster_old', 10], ['plaster_earth', 8], ['plaster_red', 6]],
  ranch: [['siding_board_batten', 20], ['stucco_sand', 20], ['siding_lap', 16], ['block_slump', 16], ['brick_painted', 9], ['planks_brown', 7], ['brick_buff', 6], ['planks_peeling', 6]],
  modern: [['plaster_smooth', 38], ['stucco_fine', 20], ['concrete_smooth', 10], ['concrete_board', 10], ['cedar', 10], ['planks_black', 6], ['panel_smooth', 6]],
  cottage: [['siding_lap', 44], ['siding_board_batten', 22], ['stucco_fine', 14], ['brick_wash', 10], ['stone_dry', 6], ['planks_peeling', 4]],
  bungalow: [['stucco_aged', 32], ['stucco_sand', 22], ['siding_lap', 20], ['block_slump', 12], ['planks_peeling', 8], ['plaster_old', 6]],
  estate: [['stucco_sand', 32], ['stucco', 22], ['stucco_fine', 22], ['stone_sand', 8], ['stone_dry', 8], ['stucco_lace', 4], ['plaster_earth', 4]],
};
const SKIN_TYPE = {
  shop: w => w === 2 ? [['brick', 30], ['brick_tan', 18], ['brick_mixed', 14], ['brick_painted', 12], ['brick_buff', 12], ['brick_wash', 8], ['brick_thin', 6]] : [['stucco_rough', 32], ['stucco_sand', 22], ['cmu_painted', 14], ['plaster_smooth', 10], ['block_slump', 10], ['panel_smooth', 6], ['plaster_red', 6]],
  office: () => [['plaster_smooth', 32], ['concrete_smooth', 22], ['stucco_fine', 22], ['brick_thin', 10], ['concrete_board', 8], ['panel_smooth', 6]],
  bigbox: () => [['tiltup', 60], ['concrete_panel', 25], ['cmu_split_face', 15]],
  warehouse: () => [['tiltup', 34], ['cmu_split_face', 24], ['metal_corrugated', 18], ['metal_box', 16], ['block_slump', 5], ['metal_rust', 3]],
  civic: () => [['stucco_sand', 36], ['plaster_smooth', 22], ['cmu_split_face', 18], ['brick_buff', 10], ['stone_sand', 8], ['block_slump', 6]],
  hall: () => [['stucco_lace', 40], ['stucco', 30], ['brick', 30]],
  shed: () => [['siding_weathered', 26], ['siding_board_batten', 22], ['metal_wall', 18], ['planks_brown', 14], ['metal_rust', 10], ['metal_box', 10]],
  church: () => [['stucco_lace', 35], ['stucco', 30], ['brick', 20], ['brick_tan', 15]], hotel: () => [['stucco_sand', 40], ['stucco_fine', 30], ['plaster_smooth', 30]],
  deck: () => [['concrete_smooth', 1]], canopy: () => [['concrete_smooth', 1]], greenhouse: () => [['concrete_smooth', 1]], barn: () => [['siding_board_batten', 44], ['planks_peeling', 22], ['metal_wall', 18], ['metal_rust', 16]],
  apartment: (w, hs) => hs === 'spanish' ? SKINS.spanish : [['stucco_sand', 40], ['stucco', 30], ['siding_lap', 15], ['stucco_fine', 15]],
  row: (w, hs) => hs === 'spanish' ? SKINS.spanish : [['stucco_sand', 40], ['stucco', 30], ['siding_lap', 15], ['stucco_fine', 15]],
};
SKIN_TYPE.strip = SKIN_TYPE.shop;
// trim by local look: [window surround, how often], how often shutters, a porch, gutters
const TRIMS = {
  tract: { win: ['foam', 0.75], shut: 0.1, porch: 0.15, gutter: 0.6 }, spanish: { win: ['stucco', 0.65], shut: 0.15, porch: 0.1, gutter: 0.2 },
  ranch: { win: ['wood', 0.8], shut: 0.45, porch: 0.55, gutter: 0.8 }, modern: { win: ['metal', 0.9], shut: 0, porch: 0, gutter: 0.3 },
  cottage: { win: ['wood', 0.85], shut: 0.5, porch: 0.4, gutter: 0.7 }, bungalow: { win: ['wood', 0.6], shut: 0.15, porch: 0.5, gutter: 0.5 },
  apt: { win: ['foam', 0.6], shut: 0, porch: 0, gutter: 0.5 }, civic: { win: ['foam', 0.5], shut: 0, porch: 0, gutter: 0.4 },
  estate: { win: ['wood', 0.85], shut: 0.12, porch: 0.25, gutter: 0.85 },
};
const SDOOR_C = [0xb5b2ac, 0x8c8a84, 0x5d6468, 0x7a5a42, 0x6f7a66, 0x9c3f30, 0x3f5568, 0xc9c0aa, 0x4a4a4a]; // steel doors and shutters behind the shops
const TRIM_FOAM = [[0xf2efe6, 3], [0xece6d6, 2], [0xe3dcc8, 2], [0xcbb99a, 1], [0xb7b3aa, 1], [0x8d8172, 1]], TRIM_WOOD = [[0xf2efe6, 6], [0x3b332b, 2], [0x5a4636, 2], [0x4c5a5e, 1], [0x5c6a54, 1], [0x7a3b2e, 1], [0xd9cbb0, 1]], TRIM_METAL = [[0x2a2a2c, 3], [0x3b332b, 1]];
const TRIM_ESTATE = [[0xf4f2ec, 8], [0xe6dcc6, 3], [0x3b332b, 1]]; // white vinyl, almond, now and then the original bronze aluminium
const SHUTTERS = [[0x2f4a35, 3], [0x1f1f1f, 3], [0x6e2a22, 2], [0x233548, 2], [0xece8de, 2], [0x7d8a6a, 2], [0x4a3a2c, 1], [0x3f6f7a, 1], [0x5a5f63, 1], [0xa0532e, 1], [0x3a2f45, 1]];
// how often a street front gets a wainscot (the SoCal "stone on the front")
const WAINS = { estate: 0.25, tract: 0.22, spanish: 0.1, ranch: 0.38, modern: 0.12, cottage: 0.05, bungalow: 0.06, strip: 0.3, shop: 0.15, civic: 0.2, row: 0.15, apartment: 0.1 };

// ---------------------------------------------------------------- what it is
const pickW = (r, list) => { let t = 0; for (const [, w] of list) t += w; let x = r() * t; for (const [k, w] of list) { x -= w; if (x <= 0) return k; } return list[0][0]; };
const CLUBS = /costco|sam'?s club|bj'?s wholesale/i, MARTS = /walmart|target|kmart|home depot|lowe'?s/i;
const GROCERS = /sprouts|vons|ralphs|albertsons|trader joe|smart ?& ?final|stater bros|whole foods|grocery outlet|food 4 less|\baldi\b|safeway|pavilions|northgate|99 ranch|h ?mart|supermarket/i;
const ANCHOR = new RegExp([CLUBS, MARTS, GROCERS].map(r => r.source).join('|'), 'i'); // the store a big footprint is named for, over the shops inside it
// the chains' own colours on their big boxes (the parody marks are in src/world/plazas/brands.js): the accent band, the
// entrance tower, the bollards, the sign over the door; and how many entrances
const BOX_BRANDS = [
  [/target/i, { sign: 'target', accent: 0xcc0d12, tower: 0xb3121b, bollard: 0xcc0d12, entries: 1 }],
  [/walmart/i, { sign: 'walmart', accent: 0x0b63c6, bollard: 0x9aa3ab }],
  [/costco/i, { sign: 'costco', accent: 0xcc0d12, accent2: 0x1f5aa6 }],
  [/trader joe/i, { sign: 'trader_joes', accent: 0x8a2a22, entries: 1 }],
  [/sprouts/i, { accent: 0x4f8a2b, entries: 1 }], [/ralphs/i, { accent: 0x1c3f94, entries: 1 }], [/vons|albertsons|safeway|pavilions/i, { accent: 0xb3261e, entries: 1 }],
  [/smart ?& ?final/i, { accent: 0xd52b1e, entries: 1 }], [/lowe'?s/i, { accent: 0x00508f }], [/home depot/i, { accent: 0xf96302 }],
];
// big stores the map has only as an unlabelled footprint (OpenStreetMap's POI is missing): a point inside each, its name
export const MAPLESS_STORES = [['shop', -2377, -2266, 'Target'], ['fuel', 1067, 389, '7-Eleven']]; // 14823 Pomerado Rd: 10,450 m2, Starbucks inside; a small canopy with pumps
// roofs over petrol pumps that the outlines show and the map's own list does not name as such: two had no kind at all, one was a shop, one a roof over nothing (OpenStreetMap: building=roof beside amenity=fuel); infill.js makes them roofs, the index above gives them their pumps
export const PUMPS = [[-2388, 2838], [-4369, -7090], [-4432.5, -7014.3], [-5738, 1315]];
const COMMERCE = new Set(['shop', 'restaurant', 'fast_food', 'cafe', 'bank', 'fuel']), CIVIC = new Set(['fire_station', 'post_office', 'library', 'police']);
//   o: { h, kind (0 house/yes, 1 commercial, 2 civic), retail (a mapped store), unsure (the core's kind 1: not
//        necessarily commercial), zone, region (id), x, z, ctx (contextIndex),
//        street ({ t: road type 0 motorway .. 4 residential, d: metres from the middle }), roofCol (roof:colour, or -1) }
export function planBuilding(S, o) {
  const r = rnd(o.x, o.z, 17 + (o.salt || 0) * 211), h = o.h, A = S.A, /* (salt: another throw of the same dice, distinct) */ zone = o.zone || 'suburb', C = o.ctx || {}, st = o.street;
  const AR = o.arch || ARCH_REGION[o.region] || {}, AZ = ARCH_ZONE[zone] || ARCH_ZONE.suburb;
  const wings = S.fill > 0.9 && S.reflex === 0 ? 1 : S.fill > 0.62 ? 2 : 3; // a rough count of the rectangles it is made of
  const arterial = !!(st && st.t >= 1 && st.t <= 2 && st.d < S.L / 2 + 30), sparse = C.near !== undefined && C.near <= 3; let poi = C.poi;
  // what the map calls it, corrected by what's round it: an untagged footprint (most of Poway's come from Microsoft's
  // building outlines and say nothing) by a parking lot on a main road is a shop, not a house; one on school grounds is
  // a school; a mapped shop, restaurant or bank inside it says what it is
  let kind = o.kind;
  // the core's kind 1 is any mapped building that isn't a store: on a quiet residential street with nothing round it
  // that says business (no shop or office at the door, no parking lot, no main road) it is a home
  // a custom home is big too: low, cornered, on open ground among other homes, no parking lot by it. (Measured on the 6,000
  // buildings the map labels: flats are 7.6 m and up and mostly plain boxes, a shop stands by its lot)
  const cornered = S.reflex >= 3 || S.fill < 0.8, custom = !poi && !C.parking && !C.school && (h < 7.7 || (h < 9 && S.reflex >= 8 && C.cover < 0.12)) && A < 1300 && S.aspect < 3.2 && C.cover < 0.24 && (C.big || 0) < 6 && (cornered ? (C.homes || 0) >= 1 || C.cover < 0.12 : C.cover < 0.14 && (C.homes || 0) >= 2);
  if (custom && !o.retail && kind === 1) kind = 0;
  if (o.unsure && kind === 1 && !poi && !C.parking && !arterial && (!st || st.t >= 4) && A < 1500) kind = 0;
  if (kind === 0 && (COMMERCE.has(poi) || (C.parking && A > 300 && h < 8.5 && (arterial || A > 900)) || (arterial && C.parking && A > 160) || (A > 520 && C.meanA > 900))) kind = 1; // (the last: a big one among big ones, a business park)
  if (kind !== 2 && (CIVIC.has(poi) || poi === 'school' || poi === 'hospital' || (C.school && A > 150))) kind = 2;
  let type, floors = 1, storey = 2.95;
  if (kind === 0) {
    // low ones: a shed, a garage (or a block of them), and most of all single-storey houses whose height was guessed low
    if (h <= 3.6) type = A < 22 || (A < 40 && S.aspect < 1.6) ? TYPE.shed : A < 110 || S.aspect >= 3.6 ? TYPE.garage : TYPE.house;
    else if (A < 30) type = TYPE.shed;
    else if ((h >= 8.5 || A > 520) && !custom) type = A > 260 && S.aspect > 2.8 && h < 12 ? TYPE.row : TYPE.apartment;
    else if (A > 230 && S.aspect > 3.2 && S.fill > 0.75) type = TYPE.row;
    else if (A < 62 && (C.homes || 0) >= 1) type = TYPE.garage; // too small to live in, with a house by it: its garage or workshop
    else type = TYPE.house;
    if (C.park && type !== TYPE.shed && A < 400) type = TYPE.civic; // the rec building, the restrooms
  } else if (kind === 1) {
    if ((h === 10.5 || h === 13.5) && !C.parking && !COMMERCE.has(poi) && A < 4000) type = TYPE.apartment; // the county tiles' height for building=apartments (tools/world/build.py)
    else if (poi === 'hospital' || (h >= 10.5 && A < 6000 && !o.retail)) type = TYPE.office;
    else if (A >= 4500 || (A >= 2400 && S.fill > 0.86 && S.aspect < 2.6)) type = zone === 'downtown' ? TYPE.office : (S.aspect > 2.4 || S.fill < 0.8) && !C.parking && !o.retail && !COMMERCE.has(poi) ? TYPE.warehouse : TYPE.bigbox; // a mapped store or a shop at its door is a big box, parking or not
    else if (A >= 1500 && GROCERS.test(C.poiName || '')) type = zone === 'downtown' ? TYPE.shop : TYPE.bigbox; // a supermarket: a grocery anchor, its doors on its lot
    else if (S.aspect >= 2.0 && S.W >= 9 && S.W <= 30 && A >= 220) type = TYPE.strip;
    else type = TYPE.shop;
  } else {
    if (h >= 13 || poi === 'hospital') type = TYPE.office;
    else if (!C.school && A >= 140 && A <= 1600 && S.aspect >= 1.5 && S.aspect <= 3.4 && S.fill > 0.82 && h > 5.5) type = TYPE.hall;
    else type = TYPE.civic;
  }
  // what the map says it is (data/bclass.json, from OSM's tags) wins over the shape's guess; a footprint it says nothing
  // about keeps the guess
  if (o.cls === 'S' && (type === TYPE.bigbox || type === TYPE.office)) type = type === TYPE.bigbox || S.aspect >= 1.8 ? TYPE.strip : TYPE.shop; const CL = !o.cls || o.cls === '.' || o.cls === 'S' ? null : o.cls > 'Z' ? o.cls : A > (o.cls === 'R' ? 45 : 90) && [TYPE.house, TYPE.row, TYPE.apartment, TYPE.garage].includes(type) ? o.cls.toLowerCase() : null; let sub = null; // (a capital: only where the shape says a home, infill.js)
  if (CL) { const T0 = type, low = h <= 3.6;
    if (CL === 'h') { kind = 0; type = A < 22 ? TYPE.shed : low && A < 110 && S.aspect >= 1.6 ? TYPE.garage : TYPE.house; }
    else if (CL === 'a') { kind = 0; type = A > 260 && S.aspect > 2.8 && h < 12 ? TYPE.row : TYPE.apartment; }
    else if (CL === 't') { kind = 0; type = TYPE.row; }
    else if (CL === 'g') type = TYPE.garage;
    else if (CL === 's') type = TYPE.shed;
    else if (CL === 'c' || CL === 'v') type = TYPE.canopy;
    else if ('rmdbu'.includes(CL)) { kind = 1; if (T0 !== TYPE.shop && T0 !== TYPE.strip && T0 !== TYPE.bigbox) type = A >= 4500 ? TYPE.bigbox : S.aspect >= 2.0 && S.W >= 9 && S.W <= 30 && A >= 220 ? TYPE.strip : TYPE.shop;
      if (!poi) poi = CL === 'd' ? 'restaurant' : CL === 'b' ? 'bank' : CL === 'u' ? 'fuel' : poi; }
    else if (CL === 'o' || CL === 'p') { kind = 1; type = A >= 9000 && h < 9 ? TYPE.warehouse : TYPE.office; if (CL === 'p') sub = 'clinic'; }
    else if (CL === 'w') type = TYPE.warehouse;
    else if (CL === 'i') { type = TYPE.warehouse; sub = 'industrial'; }
    else if (CL === 'k') { kind = 2; type = TYPE.church; }
    else if ('efl'.includes(CL)) { kind = 2; type = TYPE.civic; sub = CL === 'e' ? 'school' : CL === 'f' ? 'fire' : 'civic'; }
    else if (CL === 'n') type = TYPE.hotel;
    else if (CL === 'q') type = TYPE.deck;
    else if (CL === 'x') type = A < 15 ? TYPE.shed : TYPE.greenhouse;
    else if (CL === 'y') type = A < 40 ? TYPE.shed : TYPE.barn;
    else if (CL === 'z') { type = A > 2500 ? TYPE.warehouse : TYPE.hall; sub = 'gym'; }
  }
  // storeys
  if (type === TYPE.house) floors = h > 6.4 ? 2 : 1;
  else if (type === TYPE.row) floors = h >= 9 ? 3 : 2;
  else if (type === TYPE.apartment) { floors = Math.max(2, Math.min(30, Math.round((h - 0.6) / (h > 24 ? 3.1 : 2.9)))); storey = 2.9; }
  else if (type === TYPE.office) { storey = 3.8; floors = Math.max(2, Math.min(30, Math.round(h / 3.8))); }
  else if (type === TYPE.shop || type === TYPE.strip) floors = h > 7.8 ? 2 : 1;
  else if (type === TYPE.civic) { storey = 4; floors = h > 8.4 ? 2 : 1; }
  else if (type === TYPE.hotel) { floors = Math.max(2, Math.min(30, Math.round((h - 0.6) / (h > 21 ? 3.2 : 3.0)))); storey = 3.0; }
  else if (type === TYPE.deck) { storey = 3.1; floors = Math.max(2, Math.min(8, Math.round(h / 3.1))); }
  const lev = o.lev > 0 ? o.lev : 0; // the map's building:levels, where it gives them (no more than the height holds)
  if (lev && type !== TYPE.canopy && type !== TYPE.shed && type !== TYPE.garage) floors = Math.max(1, Math.min(lev, Math.max(1, Math.round(h / 2.7)), type === TYPE.house ? 2 : 12));
  // the local look: the neighbourhood's, else the zone's; big lots out of town lean Spanish and ranch
  let hs = pickW(r, AR.house || AZ.house);
  if (type === TYPE.house && A > 280 && (hs === 'tract' || hs === 'ranch') && (sparse || r() < 0.35)) hs = 'estate';
  else if (sparse && hs === 'tract' && r() < 0.5) hs = r() < 0.5 ? 'spanish' : 'ranch';
  const HS = HSTYLE[hs];
  // the roof
  let form = 'flat', mat = 'gravel', pitch = 0, over = 0, parapet = 0, eave = 0, gables = 'main';
  const span = (a) => a[0] + r() * (a[1] - a[0]);
  if (type === TYPE.house) {
    form = pickW(r, HS.form); mat = pickW(r, HS.mat); pitch = span(HS.pitch); over = span(HS.over);
    if (form === 'flat' && (A > 420 || S.ortho < 0.5)) { form = 'shed'; pitch = 0.12; }
    if (form === 'cross' && wings === 1) form = r() < 0.6 ? 'hip' : 'gable';
    if (form === 'gable' && wings > 1) form = 'cross';
    if (form === 'shed' && wings > 1 && S.fill < 0.8) form = 'flat';
    gables = form === 'gable' ? 'all' : form === 'cross' ? (hs === 'estate' ? 'all' : 'wings') : 'none'; // the estates show their gable ends all round
    if (form === 'flat') { mat = 'membrane'; eave = over; } // a thin roof slab over deep eaves
    if (form === 'shed') mat = hs === 'modern' ? 'metal' : mat;
  } else if (type === TYPE.row || type === TYPE.apartment) {
    const tall = type === TYPE.apartment && (floors >= 4 || A > 3200);
    form = tall ? 'flat' : hs === 'modern' ? 'flat' : pickW(r, [['hip', 58], ['gable', 30], ['flat', 12]]);
    mat = form === 'flat' ? 'gravel' : hs === 'spanish' ? 'clay' : pickW(r, zone === 'beach' || zone === 'working' ? [['shingle', 50], ['tile', 35], ['clay', 15]] : [['tile', 55], ['clay', 30], ['shingle', 15]]);
    pitch = form === 'flat' ? 0 : mat === 'clay' ? 0.3 + r() * 0.06 : 0.32 + r() * 0.1; over = 0.45 + r() * 0.15; gables = form === 'gable' ? 'all' : 'none';
    if (form === 'flat') parapet = 0.9;
  } else if (type === TYPE.garage) {
    form = A < 30 ? 'shed' : pickW(r, [['gable', 52], ['hip', 34], ['shed', 14]]);
    mat = zone === 'rural' && r() < 0.5 ? 'metal' : pickW(r, HS.mat); if (mat === 'membrane') mat = 'shingle';
    pitch = form === 'shed' ? 0.16 + r() * 0.1 : 0.3 + r() * 0.12; over = 0.3 + r() * 0.15; gables = 'all';
  } else if (type === TYPE.shed) {
    form = A > 60 ? 'gable' : 'shed'; mat = zone === 'rural' || A > 60 ? 'metal' : 'shingle'; pitch = form === 'shed' ? 0.16 + r() * 0.1 : 0.3; over = 0.2; gables = 'all';
  } else if (type === TYPE.hall) {
    form = 'gable'; mat = pickW(r, [['clay', 40], ['shingle', 35], ['tile', 25]]); pitch = 0.62 + r() * 0.4; over = 0.4; gables = 'all';
    if (sub === 'gym') { mat = 'metal'; pitch = 0.16 + r() * 0.06; over = 0.3; } // a gym: tall walls under a low metal roof
  } else if (type === TYPE.church) { // a steep gable over the nave (its bell tower: genBuilding)
    form = 'gable'; mat = pickW(r, [['shingle', 40], ['tile', 30], ['clay', 30]]); pitch = 0.7 + r() * 0.35; over = 0.5; gables = 'all';
  } else if (type === TYPE.hotel) {
    const tall = floors >= 3 || A > 2500; form = tall ? 'flat' : 'hip'; mat = tall ? 'gravel' : pickW(r, [['tile', 60], ['clay', 40]]); pitch = tall ? 0 : 0.32 + r() * 0.06; over = 0.5; parapet = tall ? 0.9 : 0; gables = 'none';
  } else if (type === TYPE.greenhouse) { form = 'gable'; mat = 'metal'; pitch = 0.36; over = 0.08; gables = 'all';
  } else if (type === TYPE.barn) { form = 'gable'; mat = 'metal'; pitch = 0.45 + r() * 0.2; over = 0.45; gables = 'all';
  } else if (type === TYPE.canopy) { form = 'flat'; mat = 'membrane'; // a roof on posts (genBuilding)
  } else if (type === TYPE.deck) { form = 'flat'; mat = 'gravel'; parapet = 1.05; // a parking structure's top deck
  } else if (type === TYPE.civic) {
    const school = C.school || poi === 'school' || sub === 'school';
    if (!school && A < 2600 && S.fill > 0.7 && r() < (AR.civicClay ?? (CIVIC.has(poi) ? 0.75 : 0.45))) { form = 'hip'; mat = 'clay'; pitch = 0.3 + r() * 0.06; over = 0.9; gables = 'none'; } // Spanish civic: low clay hips over deep eaves
    else { form = 'flat'; mat = 'membrane'; eave = school || r() < 0.4 ? 1.6 + r() * 0.8 : 0; parapet = eave ? 0 : 0.9; } // a school's deep eaves over the walks, or a parapet
  } else { // commercial
    form = 'flat'; mat = type === TYPE.office || type === TYPE.bigbox || type === TYPE.warehouse ? 'gravel' : 'membrane';
    parapet = type === TYPE.bigbox ? 1.5 : type === TYPE.warehouse ? (sub === 'industrial' ? 0.6 : 1.1) : type === TYPE.office ? 1.0 : 0.9;
    const padHip = poi === 'bank' ? 0.8 : poi === 'fast_food' || poi === 'fuel' ? 0.1 : zone === 'downtown' ? 0.1 : 0.3;
    if (type === TYPE.shop && A < 900 && S.fill > 0.8 && r() < padHip) { form = 'hip'; mat = 'clay'; pitch = 0.32 + r() * 0.08; over = 0.7; parapet = 0; gables = 'none'; } // a pad with a tile hip roof
  }
  if (form !== 'flat' && S.ortho < 0.45 && !(form === 'hip' && S.convex > 0.95)) { form = 'flat'; parapet = type === TYPE.house ? 0 : 0.9; eave = type === TYPE.house ? 0.6 : 0; if (mat !== 'membrane') mat = 'membrane'; } // odd angles: no hip or gable fits, a flat roof does
  // the map's roof:shape, where it gives one (and a hip or gable fits)
  const RT = o.roofTag && o.roofTag !== '.' ? o.roofTag : null;
  if (RT && type !== TYPE.canopy && type !== TYPE.deck && type !== TYPE.church) {
    const want = RT === 'f' ? 'flat' : RT === 'g' ? 'gable' : RT === 'h' || RT === 'p' ? 'hip' : RT === 's' ? 'shed' : null;
    if (want && want !== form && !(want !== 'flat' && S.ortho < 0.45)) {
      if (want === 'flat') { form = 'flat'; mat = 'membrane'; pitch = 0; parapet = type === TYPE.house ? 0 : 0.9; eave = type === TYPE.house ? 0.6 : 0; gables = 'none'; }
      else { if (form === 'flat') { mat = type === TYPE.house ? (m => m === 'membrane' ? 'tile' : m)(pickW(r, HS.mat)) : 'tile'; pitch = want === 'shed' ? 0.16 : 0.32; over = 0.45; parapet = 0; eave = 0; }
        form = want; gables = want === 'gable' ? 'all' : 'none'; }
    }
  }
  // details
  const front = type === TYPE.shop || type === TYPE.strip;
  let awning = null, mansard = 0, raised = 0, cornice = false, bands = false, chimney = false, units = 0, kit = { dish: false, turbine: false };
  if (front) {
    awning = pickW(r, AR.strip || AZ.strip || STRIP0);
    if (poi === 'restaurant' || poi === 'cafe') awning = r() < 0.75 ? 'canvas' : awning;
    if (poi === 'fuel') awning = 'metal';
    if (poi === 'fast_food' && type === TYPE.shop && form === 'flat') awning = r() < 0.6 ? 'tile' : 'metal';
    if (form !== 'flat' && awning === 'tile') awning = 'canvas';
    if (awning === 'tile') { mansard = 1.4 + r() * 0.5; awning = null; }
    raised = type === TYPE.strip && S.L > 40 && r() < 0.5 ? 1 : 0;
    cornice = !mansard && r() < 0.6;
  }
  if (type === TYPE.bigbox) { raised = 1; awning = 'entry'; }
  if (type === TYPE.office || (type === TYPE.apartment && form === 'flat')) { cornice = true; bands = true; }
  if (type === TYPE.civic && parapet) cornice = r() < 0.5;
  if (type === TYPE.row || (type === TYPE.apartment && form !== 'flat') || (type === TYPE.house && floors === 2)) bands = r() < 0.55;
  if (type === TYPE.house && form !== 'flat' && form !== 'shed') chimney = r() < (hs === 'estate' ? 0.8 : hs === 'ranch' || hs === 'spanish' ? 0.55 : hs === 'tract' ? 0.4 : 0.25);
  if (type === TYPE.row) chimney = r() < 0.25;
  if (form === 'flat' && !eave) units = type === TYPE.bigbox || type === TYPE.warehouse ? Math.min(18, Math.floor(A / 400)) : type === TYPE.house ? 0 : Math.min(10, Math.floor(A / 220) + 1);
  if (type === TYPE.canopy || type === TYPE.deck || type === TYPE.greenhouse) units = 0;
  if (type === TYPE.hotel) { bands = true; cornice = form === 'flat'; }
  if (type === TYPE.house || type === TYPE.row) { kit.dish = r() < (zone === 'rural' ? 0.35 : zone === 'working' ? 0.3 : 0.14); kit.turbine = form !== 'flat' && r() < (zone === 'working' ? 0.35 : 0.18); }
  // the walls: painted stucco on homes (in the local look's colours); rough stucco or brick on shops; tilt-up concrete
  // on big boxes and warehouses
  const wall = type === TYPE.shop || type === TYPE.strip ? (r() < (zone === 'downtown' ? 0.35 : 0.12) ? 2 : 1) : type === TYPE.office ? 1 : type === TYPE.bigbox || type === TYPE.warehouse ? (r() < 0.75 ? 3 : 1) : type === TYPE.civic ? (r() < 0.4 ? 3 : 1)
    : type === TYPE.church || type === TYPE.hotel || type === TYPE.greenhouse ? 1 : type === TYPE.deck || type === TYPE.canopy || type === TYPE.barn ? 3 : 0;
  // the new builds' own colours: a parking structure's dark open floors (its spandrels are lighter), a canopy's white
  // fascia, glass, barn red, a church's whites and creams (null: the palette's pick)
  const rc2 = rnd(o.x, o.z, 43);
  const wallHex = type === TYPE.deck ? 0x3a3b3d : type === TYPE.canopy ? 0xf0efea : type === TYPE.greenhouse ? 0xc4d6d2 : type === TYPE.barn ? pickW(rc2, [[0x8e2f25, 5], [0x6b4a32, 3], [0xe8e4da, 2]]) : type === TYPE.church ? pickW(rc2, [[0xece6d8, 4], [0xe2d6bf, 3], [0xd9cbb0, 2], [0xb98a6a, 1]]) : -1;
  // the cladding (a layer of the wall array, src/world/wallarr.js) and, on some street fronts, a wainscot of stone or brick
  // a big box: a warehouse club (corrugated metal over a block base, one entrance, two accent bands) or a supercenter
  // (EIFS over split-face block, two entrances on a long front, a tower over each), pilasters on the panel joints, an
  // accent band under the parapet, a glass vestibule out front, docks behind
  const cr = type === TYPE.bigbox ? r() : 1, brand = C.poiName || ''; /* a store's name says which kind of big box it is; otherwise a guess */
  const box = type === TYPE.bigbox || type === TYPE.warehouse ? { club: type === TYPE.bigbox && (CLUBS.test(brand) || (!MARTS.test(brand) && !GROCERS.test(brand) && cr < 0.4)), accent: pickW(r, ACCENTS), accent2: pickW(r, ACCENTS), pilasters: r() < 0.85, vestibule: type === TYPE.bigbox } : null;
  if (box) box.entries = type === TYPE.bigbox ? (S.L > 120 && !box.club ? 2 : 1) : 0;
  const BB = type === TYPE.bigbox && brand ? (BOX_BRANDS.find(([re]) => re.test(brand)) || [])[1] : null; // a known chain: its colours, its sign
  if (BB) { box.accent = BB.accent; if (BB.accent2) box.accent2 = BB.accent2; if (BB.entries) box.entries = BB.entries; box.brand = BB; }
  const skin = sub === 'industrial' && type === TYPE.warehouse ? pickW(r, [['metal_corrugated', 60], ['tiltup', 40]]) : sub === 'gym' && type === TYPE.warehouse ? 'tiltup' : box && box.club ? 'metal_corrugated' : box && type === TYPE.bigbox ? pickW(r, [['stucco_fine', 50], ['tiltup', 30], ['concrete_panel', 20]]) : pickW(r, SKIN_TYPE[type] ? SKIN_TYPE[type](wall, hs) : SKINS[hs]);
  const wr = r(), wp = WAINS[type === TYPE.house || type === TYPE.garage ? hs : type] || 0;
  const wains = box && (type === TYPE.bigbox || wr < 0.5) ? { h: box.club ? 1.6 : 1.2, skin: 'cmu_split_face' } : wr < wp ? { h: 0.55 + r() * 0.25, skin: pickW(r, hs === 'spanish' ? [['stone_river_rock', 1]] : [['stone_ledgestone', 40], ['stone_dry', 18], ['stone_river_rock', 16], ['stone_sand', 10], ['brick_mixed', 8], ['brick_wash', 8]]) } : null;
  // the trim the near kit fits round the openings and along the eaves (facadeKit, src/world/bldkit.js)
  const homeLike = type === TYPE.house || type === TYPE.garage || type === TYPE.row || type === TYPE.apartment || type === TYPE.hall || type === TYPE.civic || type === TYPE.church || type === TYPE.hotel;
  let trim = null;
  if (homeLike) {
    const lk = type === TYPE.house || type === TYPE.garage ? hs : type === TYPE.civic || type === TYPE.hall || type === TYPE.church ? 'civic' : 'apt';
    const TR = TRIMS[lk] || TRIMS.tract, pitched = form !== 'flat';
    const win = r() < TR.win[1] ? TR.win[0] : null, winC = pickW(r, win === 'metal' ? TRIM_METAL : win === 'wood' ? (lk === 'estate' ? TRIM_ESTATE : TRIM_WOOD) : TRIM_FOAM);
    trim = { win, winC, shutters: type === TYPE.house && win && r() < TR.shut ? pickW(r, lk === 'spanish' ? [[0x4a3a2c, 2], [0x2f4a35, 1]] : SHUTTERS) : null,
      rejas: type === TYPE.house && lk === 'spanish' && r() < 0.35, porch: type === TYPE.house && pitched && floors <= 2 && r() < TR.porch, porchW: r(),
      gutter: pitched && r() < TR.gutter ? pickW(r, [[0xece8de, 4], [0xd8cbb0, 2], [0x6b5640, 1], [win === 'wood' && winC === 0x3b332b ? 0x3b332b : 0xece8de, 1]]) : null,
      balcony: (type === TYPE.apartment && floors >= 2 && r() < 0.45) || (type === TYPE.row && r() < 0.25), rail: pickW(r, [[0x232323, 3], [0xece8de, 2], [0x5a4636, 1]]) };
    if (type === TYPE.house) trim.alcove = !trim.porch && r() < (lk === 'tract' ? 0.35 : lk === 'spanish' ? 0.3 : lk === 'estate' ? 0.4 : 0.12); // a covered entry niche
    if (type === TYPE.house && pitched) { trim.patio = r() < (lk === 'estate' ? 0.55 : lk === 'ranch' ? 0.45 : lk === 'modern' ? 0.25 : 0.38); trim.patioW = r(); } // a covered patio over the slider out back
  } else if (type === TYPE.shop || type === TYPE.strip) trim = { win: r() < 0.6 ? 'foam' : null, winC: pickW(r, TRIM_FOAM) };
  // the massing and the roof's extras: a two-storey wing over a single-storey house (its own higher roof), solar arrays on
  // the sunny slope, skylights, a second chimney on the big ones
  const pitchedH = type === TYPE.house && form !== 'flat' && form !== 'shed';
  const split = pitchedH && floors === 1 && wings >= 2 && A > 220 && h >= 3.6 && r() < (hs === 'estate' ? 0.7 : hs === 'tract' ? 0.25 : hs === 'spanish' ? 0.2 : 0.12);
  const solar = (pitchedH || (type === TYPE.row && form !== 'flat')) && r() < (zone === 'rich' ? 0.35 : zone === 'working' ? 0.12 : 0.28);
  const skylights = pitchedH && r() < (hs === 'estate' || hs === 'tract' ? 0.3 : 0.12), chimneys = chimney ? (A > 300 && r() < 0.5 ? 2 : 1) : 0;
  // its sign (src/world/bizsigns.js): a business or an institution the map names as one; a big box has its chain's sign,
  // a centre's storefronts theirs (src/world/shops.js), a house none
  let trade = CL === 'd' || poi === 'restaurant' || poi === 'fast_food' || poi === 'cafe' ? 'food' : CL === 'b' || poi === 'bank' ? 'bank' : CL === 'u' || poi === 'fuel' ? 'fuel'
    : CL === 'o' ? (rnd(o.x, o.z, 43)() > 0.4 ? 'office' : 'clinic') /* four in ten see patients */ : CL === 'p' || poi === 'hospital' ? 'clinic' : CL === 'k' ? 'church' : CL === 'e' ? 'school' : CL === 'n' ? 'hotel' : CL === 'f' ? 'fire' : CL === 'l' ? 'civic'
    : CL === 'z' ? 'gym' : CL === 'w' || CL === 'i' ? 'works' : CL === 'r' || CL === 'm' ? 'shop' : null;
  const from = ROOM[trade], room = trade && !/^(fire|hotel|church)$/.test(trade) && o.trade || (from ? from[Math.floor(rnd(o.x, o.z, 47)() * from.length)] : null); if (room) trade = SIGN[room] || 'shop'; // (o.trade: the room of what the map says is in it, infill.js)
  const rs = rnd(o.x, o.z, 41), sign = trade && type !== TYPE.bigbox && type !== TYPE.canopy && type !== TYPE.deck && A >= 60 ? { trade, room, name: trade === 'fire' ? 'Fire Station ' + (1 + Math.floor(rs() * 40)) : bizName(rs, trade, room), r: rs() } : null;
  return {
    cls: CL, sub, wallHex, tower: type === TYPE.church, sign,
    type, style: FAC[type], floors, storey, wings, wall, area: A, look: hs, walls: wall === 0 ? HS.walls : null, kind, poi, skin, wains, trim,
    split: split ? (s => ({ gable: gables !== 'none' || s < 0.3, deck: (gables !== 'none' || s < 0.3) && (s * 7.31) % 1 < (hs === 'estate' ? 0.65 : 0.3) }))(r()) : null, /* the wing is roofed like the rest of the house */ solar, skylights, chimneys, box,
    roof: { form, mat, pitch, over, parapet, eave, gables, col: o.roofCol >= 0 ? o.roofCol : -1 },
    awning, mansard, raised, cornice, bands, chimney, units, kit,
    seed: r(), r1: r(), r2: r(), r3: r(),
  };
}
// How alike two houses look from the street, 0 (nothing in common) .. 1 (twins), by what you'd notice: the style, the
// roof's form and material, what the walls are clad in and their colour, the entry, the trim round the windows, stone on
// the front, shutters, the doors' and frames' look, storeys, and the size of the front.
//   likeness(P, Q, colour distance of their walls 0..1)
const CLAD = { stucco: 0, plaster: 0, siding: 1, planks: 1, cedar: 1, panel: 1, block: 2, brick: 2, stone: 3, concrete: 4 }, cladOf = s => CLAD[String(s || '').split('_')[0]] ?? 5;
const entryOf = P => P.trim ? (P.trim.porch ? 2 : P.trim.alcove ? 1 : 0) : 0;
export function likeness(P, Q, dc = 0) {
  const a = P.trim || {}, b = Q.trim || {}, R = P.roof, S = Q.roof; let s = 0;
  s += P.look === Q.look ? 1.2 : 0; s += R.form === S.form ? 1.2 : 0; s += R.mat === S.mat ? 0.8 : 0; s += Math.abs(R.pitch - S.pitch) < 0.04 ? 0.3 : 0;
  s += cladOf(P.skin) === cladOf(Q.skin) ? (P.skin === Q.skin ? 1.1 : 0.7) : 0; s += Math.max(0, 1 - dc * 6) * 1.6; s += entryOf(P) === entryOf(Q) ? (entryOf(P) ? 0.9 : 0.6) : 0;
  s += a.win === b.win ? (a.win && a.winC === b.winC ? 0.9 : 0.4) : 0; s += !P.wains === !Q.wains ? (P.wains && P.wains.skin === Q.wains.skin ? 0.8 : 0.3) : 0; s += !a.shutters === !b.shutters ? (a.shutters ? 0.6 : 0.2) : 0;
  s += lookOf(P.look, P.seed) === lookOf(Q.look, Q.seed) ? 0.6 : 0; s += P.floors === Q.floors && !P.split === !Q.split ? 0.5 : 0; s += Math.abs(P.area - Q.area) < P.area * 0.12 ? 0.3 : 0; s += (P.chimneys || 0) === (Q.chimneys || 0) ? 0.2 : 0;
  return s / 10.7;
}
// The plan for a house among its neighbours: its own first throw unless that comes out too like one of them, then the most
// distinct of a few more. near: [{ d (metres), P, c (wall colour, sRGB 0..1) }], those already standing; plan(salt), wall(P)
export const ALIKE = 0.5;
export function distinct(near, plan, wall) {
  const worst = (P, c) => { let m = 0; for (const n of near) { const dc = Math.hypot(c[0] - n.c[0], c[1] - n.c[1], c[2] - n.c[2]) / 1.732; m = Math.max(m, likeness(P, n.P, dc) * (n.d < 30 ? 1 : 1 - (n.d - 30) * 0.02)); } return m; };
  let best = plan(0), bc = wall(best), bw = near.length ? worst(best, bc) : 0;
  for (let k = 1; k < 6 && bw > ALIKE; k++) { const P = plan(k); if (P.type !== best.type) continue; const c = wall(P), w = worst(P, c); if (w < bw) { best = P; bc = c; bw = w; } }
  return { P: best, c: bc, w: bw };
}
// stucco by the local look (index.html picks one by the plan's r1)
export const WALLS = { // (creams and tans still lead, as they do here; what a repaint brings comes after them)
  tract: ['#f1e6cf', '#e7d6b7', '#efe2cb', '#dccfb8', '#d9c7ab', '#ece2d0', '#f0d7bd', '#e4dac6', '#d2c3a8', '#e9c9b0', '#c9b79c', '#b9a58a', '#bfc2b4', '#a9b1ad', '#c7b8a6', '#d9b99b', '#b5a99a', '#cdb27f', '#a99583', '#8f9a94', '#7f8b91', '#e8d9a9'],
  spanish: ['#f5efe3', '#fbf6ea', '#f2e8d5', '#efe2cb', '#f7ebd3', '#ece0c8', '#e9d8bd', '#fbf3e2', '#e5c08e', '#efd9ae', '#dcb58f', '#d9a67e', '#c98f6b'],
  ranch: ['#d8c3a0', '#c9b08a', '#e3d2b4', '#b89f7c', '#d6c5a6', '#cbb79a', '#a88f6c', '#ddd2bd', '#7b8a74', '#8a5a45', '#5f6f73', '#a3927a', '#6f7d86', '#b7c0b3', '#94705a', '#eeeae0'],
  modern: ['#f4f3ef', '#ecebe6', '#d9d8d3', '#c6c5c0', '#e8e4dc', '#a9a8a3', '#3b3f42', '#5b6165', '#7d7a74', '#b8a68d', '#2e3436', '#cfc7ba'],
  coast: ['#f4f3ef', '#e9ecea', '#dfe6e8', '#c9d6dc', '#eae4d6', '#d6dccf', '#f2ede2', '#bfcad0', '#e6e1d8', '#8fa7b3', '#6d8896', '#a7b9ae', '#4f6472', '#dcd2b8', '#93a79a', '#3d5468'],
  bungalow: ['#efd9c0', '#e6d3a8', '#d8e0cc', '#e8cfc0', '#d9dfe3', '#f1e3b8', '#e2d0b6', '#cfd3c6', '#a9b98f', '#8ea3a6', '#c98d6b', '#7d8f6e', '#d9b25f', '#6b7f8c', '#b5745a', '#efe6cf'],
  estate: ['#f4f1ea', '#efe9dc', '#ebe5d6', '#f2ede2', '#e4e1d8', '#ece4d2', '#e3d9c4', '#e9dfcc', '#d3c5ab', '#c7b497', '#bfb7a7', '#dcd3c1', '#a89f8e'],
};

// ---------------------------------------------------------------- details
// a wall's frame: start (ax, az), along (tx, tz), out (ox, oz), length; outward from the polygon winding (as walls() does)
export function wallFrames(flat) {
  const n = flat.length / 2; let S = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; S += flat[i * 2] * flat[j * 2 + 1] - flat[j * 2] * flat[i * 2 + 1]; }
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = flat[i * 2], az = flat[i * 2 + 1], dx = flat[j * 2] - ax, dz = flat[j * 2 + 1] - az, len = Math.hypot(dx, dz);
    const tx = dx / (len || 1), tz = dz / (len || 1);
    out.push({ i, ax, az, tx, tz, ox: S > 0 ? tz : -tz, oz: S > 0 ? -tx : tx, len });
  }
  return out;
}
// storefront awnings over a shop's street walls, one per bay as the facade shader lays the bays out (7.2 m), or one
// continuous metal canopy. Returns quads [p0, p1, p2, p3, normal hint, uv size] in world space, y from ground g.
export function awnings(frames, roles, kind, g, r, ents) { // ents: a big box's entrances, as fractions of its front
  const Q = [], fr = (p0, p1, p2, p3, n, w, h) => Q.push([p0, p1, p2, p3, n, w, h]);
  let entry = null; if (kind === 'entry') for (const f of frames) if (roles[f.i] === 1 && f.len > 20 && (!entry || f.len > entry.len)) entry = f;
  for (const f of frames) {
    if (roles[f.i] !== 1 || f.len < 3.2) continue;
    const at = (u, d, y) => [f.ax + f.tx * u + f.ox * d, g + y, f.az + f.tz * u + f.oz * d];
    if (kind === 'entry') { // a big box's entrance canopy, over each of the entrances the facade shader draws
      if (f !== entry) continue;
      for (const cx of ents ? ents.map(e => e * f.len) : [f.len / 2]) { const u0 = cx - 7.5, u1 = cx + 7.5, D = 4.2, y = 4.7, t = 0.75;
      fr(at(u0, 0.02, y), at(u1, 0.02, y), at(u1, D, y), at(u0, D, y), [0, 1, 0], u1 - u0, D);
      fr(at(u0, 0.02, y - 0.1), at(u0, D, y - 0.1), at(u1, D, y - 0.1), at(u1, 0.02, y - 0.1), [0, -1, 0], u1 - u0, D);
      fr(at(u0, D, y - t), at(u1, D, y - t), at(u1, D, y + 0.05), at(u0, D, y + 0.05), [f.ox, 0, f.oz], u1 - u0, t);
      for (const [u, s] of [[u0, -1], [u1, 1]]) fr(u > u0 ? at(u, D, y - t) : at(u, 0.02, y - t), u > u0 ? at(u, 0.02, y - t) : at(u, D, y - t), u > u0 ? at(u, 0.02, y + 0.05) : at(u, D, y + 0.05), u > u0 ? at(u, D, y + 0.05) : at(u, 0.02, y + 0.05), [f.tx * s, 0, f.tz * s], D, t); }
      continue;
    }
    if (kind === 'metal') { // a flat canopy on the head of the storefronts, with a deep fascia
      const u0 = 0.15, u1 = f.len - 0.15, D = 1.9, y = 3.3, t = 0.32;
      fr(at(u0, 0.02, y), at(u1, 0.02, y), at(u1, D, y), at(u0, D, y), [0, 1, 0], f.len, D);
      fr(at(u0, 0.02, y - 0.06), at(u0, D, y - 0.06), at(u1, D, y - 0.06), at(u1, 0.02, y - 0.06), [0, -1, 0], f.len, D);
      fr(at(u0, D, y - t), at(u1, D, y - t), at(u1, D, y + 0.04), at(u0, D, y + 0.04), [f.ox, 0, f.oz], f.len, t);
      fr(at(u0, 0.02, y - t), at(u0, D, y - t), at(u0, D, y + 0.04), at(u0, 0.02, y + 0.04), [-f.tx, 0, -f.tz], D, t);
      fr(at(u1, D, y - t), at(u1, 0.02, y - t), at(u1, 0.02, y + 0.04), at(u1, D, y + 0.04), [f.tx, 0, f.tz], D, t);
      continue;
    }
    // canvas: sloped, with a valance and closed sides, a bay at a time (some bays go without)
    const nb = Math.max(1, Math.floor(f.len / 7.2)), bw = f.len / nb;
    for (let k = 0; k < nb; k++) {
      if (nb > 2 && r() < 0.18) continue;
      const u0 = k * bw + 0.3, u1 = (k + 1) * bw - 0.3, D = 1.15, yt = 3.25, yb = 2.62, v = 0.24, sl = Math.hypot(D, yt - yb);
      fr(at(u0, 0.03, yt), at(u1, 0.03, yt), at(u1, D, yb), at(u0, D, yb), [f.ox * (yt - yb), D, f.oz * (yt - yb)], u1 - u0, sl);
      fr(at(u0, D, yb - v), at(u1, D, yb - v), at(u1, D, yb), at(u0, D, yb), [f.ox, 0, f.oz], u1 - u0, v);
      for (const [u, s] of [[u0, -1], [u1, 1]]) Q.push([at(u, 0.03, yt), at(u, D, yb), at(u, D, yb - v), null, [f.tx * s, 0, f.tz * s], D, yt - yb + v]); // the side: a triangle and the valance's end
    }
  }
  return Q;
}
// boxes along the walls: [cx, cz, tx, tz, half along, half out, y0, y1] (index.html's obox)
// floor bands: a stucco band at each floor line, standing 6 cm proud
export function bands(frames, g, floors, storey, first = 0) {
  const out = [];
  for (const f of frames) {
    if (f.len < 1.2) continue;
    for (let k = 1; k < floors; k++) { const y = g + first + k * storey - 0.1; out.push([f.ax + f.tx * f.len / 2 + f.ox * 0.04, f.az + f.tz * f.len / 2 + f.oz * 0.04, f.tx, f.tz, f.len / 2 + 0.05, 0.06, y, y + 0.22]); }
  }
  return out;
}
// a cornice: a projecting cap at the top of the parapet
export function cornice(frames, y) {
  const out = [];
  for (const f of frames) { if (f.len < 0.8) continue; out.push([f.ax + f.tx * f.len / 2 + f.ox * 0.08, f.az + f.tz * f.len / 2 + f.oz * 0.08, f.tx, f.tz, f.len / 2 + 0.1, 0.13, y - 0.28, y + 0.06]); }
  return out;
}
// the raised parapet over the entrance of a big box or the middle of a long strip mall: a taller false front
export function raisedFront(frames, roles, y0, rise, r, centre) {
  let best = null; for (const f of frames) if (roles[f.i] === 1 && (!best || f.len > best.len)) best = f;
  if (!best || best.len < 14) return null;
  const w = Math.min(best.len * 0.4, 14 + r() * 10), u = centre ? best.len / 2 : best.len / 2 + (r() - 0.5) * Math.max(0, best.len - w - 4) * 0.5;
  return { f: best, u0: u - w / 2, u1: u + w / 2, y0, y1: y0 + rise };
}
// a fireplace chimney: a stucco chase on the outside of a side or back wall, up past the eaves
export function chimney(frames, roles, g, wallTop, pitch, r) {
  const c = frames.filter(f => roles[f.i] !== 1 && f.len > 4.2); if (!c.length) return null;
  const f = c[Math.floor(r() * c.length)], u = f.len * (0.3 + r() * 0.4), w = 0.95 + r() * 0.45, d = 0.78;
  const top = wallTop + Math.max(1.3, 2.6 * pitch + 0.9);
  return { x: f.ax + f.tx * u + f.ox * (d / 2 + 0.02), z: f.az + f.tz * u + f.oz * (d / 2 + 0.02), tx: f.tx, tz: f.tz, hu: w / 2, ho: d / 2, y0: g - 0.3, y1: top };
}

// ---------------------------------------------------------------- openings
// The openings the facade shader paints on a wall (src/world/surfaces.js, FACADE_FS), worked out by the same rules, so
// real pieces can be fitted round them. u: metres along the wall from its first corner, v: metres above the ground.
//   openings({ style, role, len, fH, floors, seed, gBit, gSide }) -> [{ k, u0, u1, v0, v1, fl }]
//   k: 'win' (a house, apartment or upstairs window), 'door', 'garage', 'store' (a storefront bay), 'sdoor' (a service door)
// A building's look, 0..15: its window frames, their glazing bars and how well it's been kept. It travels in the wall's
// seed ((look + the wall's own fraction) / 16), so the shader (surfaces.js: the same tables) and this file agree to the bit
export const LOOKS = { frame: [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3], grid: [0, 1, 0, 1, 2, 0, 0, 1, 0, 0, 1, 2, 0, 0, 2, 1], age: [0.12, 0.35, 0.6, 0.86, 0.5, 0.4, 0.75, 0.96, 0.08, 0.5, 0.82, 0.3, 0.02, 0.25, 0.1, 0.45] };
export const FRAME_C = [0xf6f5f1, 0xe3d6bb, 0x9a8d80, 0x55565a], DOOR_C = [0x8a6a4e, 0x4b4c4f, 0xb0584f, 0x617c98, 0x7f937e, 0xcfa24a, 0x4f9a9a, 0xf2f0ea, 0xb98a5a], GAR_C = [0xf5f4ee, 0xf5f4ee, 0xddcfb2, 0x8d7862, 0x6a6d70, 0xa8ae9e]; // white vinyl, almond, bronze, black; ... (sRGB)
const LOOKS_OF = { tract: [0, 1, 2, 3, 4, 5, 6, 8, 9], spanish: [5, 8, 9, 10, 11, 2, 6], ranch: [1, 3, 2, 6, 7, 10, 4], modern: [12, 13, 14, 8, 0], cottage: [1, 3, 4, 15, 7], bungalow: [3, 2, 6, 7, 9, 10], estate: [0, 1, 8, 11, 12, 14, 15] };
export const lookOf = (hs, r) => { const L = LOOKS_OF[hs]; return L ? L[Math.min(L.length - 1, Math.floor(r * L.length))] : Math.min(15, Math.floor(r * 16)); };
export const wallSeed = (look, s) => (look + Math.min(0.9995, ((s % 1) + 1) % 1)) / 16;
const half = x => { if (!(x > 0)) return 0; const s = 2 ** (Math.floor(Math.log2(x)) - 10); return Math.floor(x / s) * s; }; // as a half float keeps it (the facade attribute is stored so)
export const ownOf = seed => { const s = half(seed) * 16; return s - Math.floor(s); }; // the wall's own fraction
// the lamp a house of this look hangs by its door, r 0..1, and the light it throws on the wall (bldkit.js wash)
const HOSE_C = [0x1d4a26, 0x2f5d3a, 0x9a8c6c, 0x2b2c2e, 0x35506a]; // garden hoses, sun-dulled
const LAMP_W = { coach: 'wash0', spanish: 'wash0', jelly: 'wash0', updown: 'wash1', barn: 'wash2' }, LAMP_OF = { spanish: [['spanish', 0.8], ['coach', 1]], modern: [['updown', 0.85], ['jelly', 1]], ranch: [['barn', 0.55], ['coach', 0.9], ['jelly', 1]], cottage: [['coach', 0.7], ['barn', 1]], bungalow: [['coach', 0.55], ['barn', 0.85], ['jelly', 1]], estate: [['coach', 0.6], ['spanish', 1]] }, LAMP_ANY = [['coach', 0.5], ['spanish', 0.66], ['updown', 0.8], ['barn', 0.92], ['jelly', 1]];
export const lampOf = (look, r) => { const k = (LAMP_OF[look] || LAMP_ANY).find(q => r <= q[1])[0]; return ['lamp-' + k, LAMP_W[k]]; };
const pickN = (w, k, b, n) => { const x = w * k + b; return Math.floor((x - Math.floor(x)) * n); };
export function openings(o0) { // (its length and height as the shader has them, rounded to half floats: with the exact ones a wall of 7.2 m came out with two windows here and one there)
  const o = { ...o0, len: half(o0.len), fH: half(o0.fH) }, { style, role, fH } = o, own = ownOf(o.seed), floors = Math.max(1, Math.min(31, o.floors)), main = role === 1, front = main || role === 3, back = role === 2, out = []; // (3: a street wall beside the main one, windows but no door)
  if (style === 0 || style === 5 || style === 7) { // a house, apartments, a hall, townhouses (a unit at a time on the street and back walls)
    const unit = style === 7 && (front || back) ? Math.max(1, Math.floor(o.len / 6.5 + 0.5)) : 1, uw = o.len / unit;
    for (let ui = 0; ui < unit; ui++) { // (1.29 beside a door and the 0.002: off the round lengths the map is full of, where the two would fall either way)
      const off = ui * uw, len = uw, gBit = style === 7 && (front || back) ? (back ? 1 : 0) : o.gBit, gSide = style === 7 && (front || back) ? ui % 2 : o.gSide;
      const st = Math.max(2.6, fH / floors), gw = len > 11 ? 4.9 : 2.75, gx0 = gSide ? 0.9 : len - 0.9 - gw;
      const hasG = gBit && ((front && style === 0) || (back && style === 7)), door = main && len > 3;
      const dx0 = hasG ? (gx0 < 1 ? Math.min(gx0 + gw + (len < 12.5 ? 0.5 : 1.7), len - 1.6) : Math.max(gx0 - (len < 12.5 ? 1.46 : 2.7), 0.6)) : len < 9.497 ? 0.75 : len * 0.5 - 0.48;
      if (hasG) out.push({ k: 'garage', u0: off + gx0, u1: off + gx0 + gw, v0: 0, v1: 2.15, fl: 0 });
      if (door) out.push({ k: 'door', u0: off + dx0, u1: off + dx0 + 0.96, v0: 0, v1: 2.1, fl: 0 });
      const n = Math.floor((len - 0.6) / (front ? 3.3 : 3.9) + 0.002); if (n < 1) continue;
      const sp = len / n, sk = Math.floor(own * 13);
      for (let fl = 0; fl < floors; fl++) for (let k = 0; k < n; k++) {
        const hp = Math.min(2.6, sp - 0.7) * 0.5, pic = front && fl === 0 && sp >= 3.2 && (k + sk) % 3 === 0 && !(door && (k + 0.5) * sp + hp > dx0 - 0.35 && (k + 0.5) * sp - hp < dx0 + 1.29), bath = !front && !back && n > 1 && (k * 2 + sk + fl) % 5 === 0;
        const slide = back && fl === 0 && style === 0 && sp >= 2.9 && k === sk % n, wide = back && fl === 0 && !slide && sp >= 3.4 && (k + sk) % 2 === 0, blank = !front && !back && n > 2 && (k + sk) % 4 === 3;
        const cx = (k + 0.5) * sp, ww = slide ? Math.min(2.4, sp - 0.5) : pic ? Math.min(2.6, sp - 0.7) : wide ? Math.min(2.2, sp - 0.8) : bath ? 0.75 : front && fl === 0 ? 1.8 : 1.5;
        const wh = slide ? 2.05 : pic ? 1.55 : wide ? 1.4 : bath ? 0.7 : fl > 0 ? 1.2 : 1.32, sill = (slide ? 0.04 : pic ? 0.62 : wide ? 0.85 : bath ? 1.5 : 0.92) + fl * st, a = cx - ww / 2, b = cx + ww / 2;
        if (blank || (hasG && fl === 0 && b > gx0 - 0.4 && a < gx0 + gw + 0.4) || (door && fl === 0 && b > dx0 - 0.35 && a < dx0 + 1.29) || sill + wh > fl * st + st - 0.25) continue;
        out.push({ k: 'win', u0: off + a, u1: off + b, v0: sill, v1: sill + wh, fl, pic, bath, slide });
      }
    }
  } else if (style === 1) { // a shop: storefront bays on the street, a service door behind, windows upstairs
    const st0 = Math.min(fH, 4.6), up = floors - 1;
    if (front) { const nb = Math.max(1, Math.floor(o.len / 7.2)), bw = o.len / nb;
      for (let k = 0; k < nb; k++) { const isDoor = (k + Math.floor(own * 7)) % 2 < 1; out.push({ k: 'store', u0: k * bw + 0.4, u1: (k + 1) * bw - 0.4, v0: 0.45, v1: 3.05, fl: 0, door: isDoor ? [k * bw + bw / 2 - 0.95, k * bw + bw / 2 + 0.95] : null, bw }); } }
    else if (back) for (let k = 0; (k + 0.5) * 16 + 0.5 <= o.len; k++) out.push({ k: 'sdoor', u0: (k + 0.5) * 16 - 0.5, u1: (k + 0.5) * 16 + 0.5, v0: 0, v1: 2.1, fl: 0 });
    if (up > 0 && o.len > 3) { const st = (fH - st0) / up;
      for (let fl = 0; fl < up; fl++) for (let k = 0; (k + 0.5) * 2.4 + 0.7 <= o.len; k++) { const cx = (k + 0.5) * 2.4; out.push({ k: 'win', u0: cx - 0.7, u1: cx + 0.7, v0: st0 + fl * st + 0.9, v1: st0 + fl * st + 2.4, fl: fl + 1, shop: 1 }); } }
  } else if (style === 2) { // a big box: its entrance (two on a long front), roll-up doors behind
    if (front && o.len > 14) for (const cx of o.gBit ? [o.len * 0.28, o.len * 0.72] : [o.len * 0.5]) out.push({ k: 'entry', u0: cx - 4.5, u1: cx + 4.5, v0: 0.02, v1: 3.9, fl: 0 });
    if (back) for (let k = 0; (k + 0.5) * 18 + 1.8 <= o.len; k++) out.push({ k: 'roll', u0: (k + 0.5) * 18 - 1.8, u1: (k + 0.5) * 18 + 1.8, v0: 0, v1: 4.3, fl: 0 });
  } else if (style === 6) { // a garage: sectional doors to the street, maybe a side door
    if (front && o.len > 2.4) { const nd = o.len < 7.4 ? 1 : Math.floor((o.len - 0.3) / 3.2), dw = nd < 2 ? (o.len > 5.8 ? 4.9 : Math.min(2.75, o.len - 0.5)) : 2.6, sp = o.len / nd;
      for (let k = 0; k < nd; k++) { const x0 = k * sp + (sp - dw) / 2; out.push({ k: 'garage', u0: x0, u1: x0 + dw, v0: 0, v1: 2.15, fl: 0 }); } }
    else if (!front && !back && o.len > 3.2 && pickN(own, 5.3, 0.21, 2) < 1) out.push({ k: 'sdoor', u0: o.len / 2 - 0.45, u1: o.len / 2 + 0.45, v0: 0, v1: 2.05, fl: 0 });
  }
  return out;
}

// ---------------------------------------------------------------- the near kit
// The small real pieces round a building's openings and along its eaves (instanced near the camera by
// src/world/bldkit.js): window surrounds (foam, wood, stucco or a thin metal frame), shutters, Spanish rejas, door
// casings, garage jambs, storefront mullions, gutters and downspouts, balcony rails. And the bigger ones that belong in
// the town's own meshes (a front porch, balcony slabs), returned for index.html to draw.
//   facadeKit(frames, roles, plan, { g, fH, floors, style, seeds (per wall), gBit (per wall), gSide, eaves, wallTop })
//        near: true for the building blocks as well
//     -> { blocks: [{ hi, ... }], items: [{ k, x, y, z, ry, sx, sy, sz, c }], porch, balconies: [{ f, u0, u1, y, d }] }
const HI = { box: 'board', metal: 'boardM' }; // near the camera a plain box is a bevelled, worn board
const box = (items, k, f, u, v, d, w, h, t, c) => items.push({ k, hi: HI[k], x: f.ax + f.tx * u + f.ox * d, y: v, z: f.az + f.tz * u + f.oz * d, ry: Math.atan2(f.ox, f.oz), sx: w, sy: h, sz: t, c });
export function facadeKit(frames, roles, P, o) {
  const T = P.trim || {}, items = [], balconies = [], g = o.g, rec = o.recess, homey = o.style === 0 || o.style === 5 || o.style === 7; let porch = null, patio = null, served = false, taps = 0;
  if (!P.trim && !P.box && !homey && o.style !== 6 && o.style !== 2) return { items, blocks: [], porch, patio, balconies };
  // the building blocks (src/world/blocks.js), near the camera only, so made only when asked for (o.near): origin at the middle of the bottom edge, d metres out from the wall
  const blocks = [], put = (hi, f, u, y, d, w, h, c, z = 1) => o.near && blocks.push({ k: null, hi, x: f.ax + f.tx * u + f.ox * d, y, z: f.az + f.tz * u + f.oz * d, ry: Math.atan2(f.ox, f.oz), sx: w, sy: h, sz: z, c });
  const look = Math.floor(half(o.seeds[0] || 0) * 16), frameC = FRAME_C[LOOKS.frame[look]], grid = LOOKS.grid[look];
  // the footprint's walls, then any upper-storey bands (a two-storey wing: their own role, floors and seed; only their
  // upper windows count)
  const walls = frames.map((f, i) => ({ f, i, role: roles[i] || 0, seed: o.seeds[i], gBit: o.gBit[i], fH: o.fH, floors: o.floors, minV: -1e9 }))
    .concat((o.bands || []).map(b => ({ f: b, i: -1, role: b.role, seed: b.seed, gBit: 0, fH: b.fH, floors: b.floors, minV: b.minV })));
  // a deck off the upstairs of a two-storey wing, across its gable end, the back one if it has one
  const deck = P.split && P.split.deck ? walls.filter(w => w.i < 0 && w.f.gableEnd && w.role !== 1 && w.f.len >= 4).sort((a, b) => (b.role === 2) - (a.role === 2))[0] : null;
  walls.forEach(({ f, i, role, seed, gBit, fH, floors, minV }) => {
    if (f.len < 1) return;
    const ops = openings({ style: o.style, role, len: f.len, fH, floors, seed, gBit, gSide: o.gSide }).filter(p => p.v0 >= minV && !(p.k === 'win' && p.fl > 11)); // (above the twelfth floor the wall's own painted windows do)
    const own = ownOf(seed), cut = rec && role !== 2, free = (u0, u1, v0, v1) => u0 > 0.25 && u1 < f.len - 0.25 && !ops.some(q => q.u1 + 0.2 > u0 && q.u0 - 0.2 < u1 && q.v1 + 0.15 > v0 && q.v0 - 0.15 < v1);
    for (const p of ops) { // the real windows and doors, where the shader paints them: set back in the wall where the opening is cut
      const w = p.u1 - p.u0, h = p.v1 - p.v0, uc = (p.u0 + p.u1) / 2, sunk = cut && p.u0 > 0.05 && p.u1 < f.len - 0.05, niche = sunk && p.k === 'door' && rec.alcove && role === 1;
      if (p.k === 'win') { const d = (sunk ? -rec.win : 0) + 0.002, fw = p.shop ? 0.06 : 0.055; put(p.shop ? 'win0' : p.pic ? 'win3' : 'win2', f, uc, g + p.v0, d, w, h, p.shop ? 0x5a5a5a : frameC); if (!p.shop && !p.slide) put('sill', f, uc, g + p.v0 + 0.004, 0, w, 1, o.wallHex);
        if (!p.shop && grid) { const a = p.u0 + fw, b = p.u1 - fw, lo = p.v0 + fw, hi = p.v1 - fw, us = [], vs = []; if (grid === 1) { const m = p.pic ? 3 : 2, n = Math.max(1, Math.floor((b - a) / m / 0.32 + 0.5)), r = Math.max(1, Math.floor((hi - lo) / 0.36 + 0.5)); for (let j = 1; j < m * n; j++) if (j % n) us.push(a + (b - a) * j / (m * n)); for (let j = 1; j < r; j++) vs.push(lo + (hi - lo) * j / r); } else { us.push(a + 0.16, b - 0.16); vs.push(lo + 0.16, hi - 0.16); }
          for (const u of us) put('bar', f, u, g + lo, d, 0.022, hi - lo, frameC); for (const v of vs) put('bar', f, (a + b) / 2, g + v - 0.011, d, b - a, 0.022, frameC); }
        if (p.slide) put('boardM', f, p.u0 + w / 2 + 0.1, g + p.v0 + 0.9, d + 0.055, 0.03, 0.25, 0xc8c8c4, 0.03); }
      else if (p.k === 'door' && homey) { const d = (niche ? -0.9 : sunk ? -0.2 : 0) + 0.002, q = pickN(own, 11, 0, 9), kind = o.look === 'spanish' ? (own < 0.7 ? 'doorPlank' : 'door6') : o.look === 'modern' ? 'doorFlush' : ['door6', 'door6', 'doorLite', 'doorLite', 'doorFlush', 'doorPlank'][pickN(own, 7, 0.4, 6)]; put(kind, f, uc, g, d, w, h, DOOR_C[q]);
        const ex = niche ? 0.41 : 0.21, a = p.u0 - ex - 0.2, b = p.u1 + ex + 0.2; const [LK, LW] = lampOf(o.look, pickN(own, 17, 0.21, 100) / 100), hang = u => { put(LK, f, u, g + 1.8, 0.005, 1, 1, 0xffffff); put(LW, f, u, g + 1.8, 0.005, 1, 1, 0xffffff); }; if (free(b - 0.12, b + 0.12, 1.5, 2.1)) hang(b); if (own > 0.5 && free(a - 0.12, a + 0.12, 1.5, 2.1)) hang(a); }
      else if (p.k === 'garage') { const q = pickN(own, 5, 0.13, 6), k = w > 3 ? 8 : 4, s = o.look === 'modern' ? 'garF' : (o.look === 'spanish' || o.look === 'cottage' || o.look === 'estate') && own < 0.6 ? 'garW' + k : own < 0.4 ? 'garG' + k : own < 0.5 ? 'garF' : 'gar' + k; put(s, f, uc, g, (sunk ? -0.17 : 0) + 0.002, w, h, GAR_C[q]); }
      else if (p.k === 'sdoor') { put(homey || o.style === 6 ? 'door6' : 'doorSteel', f, uc, g, 0.002, w, h, o.style === 1 ? SDOOR_C[pickN(own, 9, uc * 0.061, SDOOR_C.length)] : 0xeeece4); if (o.style === 1 || o.style === 6) { put('lamp-pack', f, uc, g + 2.45, 0.002, 1, 1, 0xffffff); put('wash2', f, uc, g + 2.45, 0.002, 1, 1, 0xffffff); } else if (homey && free(p.u1 + 0.2, p.u1 + 0.5, 1.6, 2.1)) { put('lamp-jelly', f, p.u1 + 0.35, g + 1.9, 0.002, 1, 1, 0xffffff); put('wash0', f, p.u1 + 0.35, g + 1.9, 0.002, 1, 1, 0xffffff); } }
      else if (p.k === 'store' && p.door) put('storeDoor', f, (p.door[0] + p.door[1]) / 2, g + 0.02, 0.004, p.door[1] - p.door[0], 2.29, own < 0.6 ? 0x141415 : 0x47382a);
      else if (p.k === 'roll') put('roll', f, uc, g, 0.004, w, h, SDOOR_C[pickN(own, 9, uc * 0.061, SDOOR_C.length)]);
    }
    // what a house is served by: the electric panel and the gas meter on a side wall, a hose bib front and back, the dryer's vent
    if (homey && i >= 0 && f.len > 4) { const scan = (n, v0, v1, from = 0.4) => { for (let u = from; u + n < f.len - 0.3; u += 0.25) if (free(u, u + n, v0, v1)) return u; return -1; };
      if (role === 0 && !served) { const u = scan(1.35, 0, 2.9); if (u >= 0) { served = true; put('meter', f, u + 0.25, g, 0, 1, 1, 0xffffff); put('gas', f, u + 0.95, g, 0, 1, 1, 0xffffff); const e = scan(0.3, 0.2, 0.6, u + 2); if (e >= 0) put('vent', f, e + 0.15, g + 0.4, 0, 1, 1, frameC); } }
      if (role > 0 && taps < 2 && (role === 2 || pickN(own, 17, 0.31, 10) < 5)) { const far = pickN(own, 23, 0.7, 2) ? Math.max(0.6, f.len - 1.1 - own * 0.6) : 0.6 + own * 1.7, u = scan(0.44, 0.02, 0.75, far); if (u >= 0) { taps++; put('bib', f, u + 0.22, g + 0.62, 0, 1, 1, 0xffffff); if (pickN(own, 41, 0.13, 10) < (role === 2 ? 6 : 4)) put('bibHose', f, u + 0.22, g + 0.62, 0, 1, 1, HOSE_C[pickN(own, 29, 0.4, HOSE_C.length)]); } } }
    if (o.style === 1 && role === 2 && i >= 0 && !served && f.len > 5) for (let u = 0.6; u + 1.7 < f.len - 0.3; u += 0.4) if (free(u, u + 1.6, 0, 3)) { served = true; put('gear', f, u + 0.8, g, 0, 1, 1, 0xffffff); break; }
    for (const p of ops) {
      const w = p.u1 - p.u0, h = p.v1 - p.v0, uc = (p.u0 + p.u1) / 2;
      if (p.k === 'win' && T.win) { // the surround: jambs and head, the sill is the town mesh's own (index.html sills)
        const tw = T.win === 'metal' ? 0.035 : T.win === 'stucco' ? 0.12 : T.win === 'foam' ? 0.1 : 0.085, td = T.win === 'metal' ? 0.03 : T.win === 'stucco' ? 0.07 : 0.045, k = T.win === 'metal' ? 'metal' : 'box', c = T.win === 'stucco' ? o.wallHex : T.winC;
        for (const u of [p.u0 - 0.06 - tw / 2, p.u1 + 0.06 + tw / 2]) box(items, k, f, u, g + p.v0 - 0.02, td / 2, tw, h + 0.1 + tw, td, c);
        box(items, k, f, uc, g + p.v1 + 0.08, td / 2 + (T.win === 'foam' ? 0.01 : 0), w + 0.12 + tw * 2 + (T.win === 'foam' ? 0.08 : 0), T.win === 'foam' ? tw * 1.3 : tw, td + (T.win === 'foam' ? 0.02 : 0), c);
        if (T.shutters && !p.shop && w < 2) for (const [u, s] of [[p.u0 - 0.06 - tw - w * 0.21 - 0.02, -1], [p.u1 + 0.06 + tw + w * 0.21 + 0.02, 1]]) box(items, 'shutter', f, u, g + p.v0 - 0.02, 0.025, w * 0.42, h + 0.08, 1, T.shutters);
        if (T.rejas && p.fl === 0 && role & 1) box(items, 'reja', f, uc, g + p.v0 - 0.05, 0.09, w + 0.1, h + 0.12, 1, 0x232120);
      } else if (p.k === 'door' && T.win) { // a casing round the front door, or round its covered niche
        const tw = 0.11, ex = T.alcove && role === 1 ? 0.3 : 0.1, top = T.alcove && role === 1 ? 2.57 : 2.2;
        for (const u of [p.u0 - ex - tw / 2, p.u1 + ex + tw / 2]) box(items, 'box', f, u, g - 0.02, 0.03, tw, top + 0.12, 0.06, T.winC);
        box(items, 'box', f, uc, g + top, 0.035, w + ex * 2 + tw * 2 + 0.1, 0.16, 0.07, T.winC);
      } else if (p.k === 'garage') { // jambs beside the garage door (its header is drawn with the yard)
        for (const u of [p.u0 - 0.08, p.u1 + 0.08]) box(items, 'box', f, u, g - 0.02, 0.03, 0.14, 2.32, 0.06, T.winC);
      } else if (p.k === 'store') { // the storefront's aluminium: head, sill, transom and mullions between the panes
        const c = own < 0.6 ? 0x141415 : 0x47382a, m = Math.max(1, Math.floor(w / 1.55)), cw = w / (m + 1); // the shader's frame colour
        box(items, 'metal', f, uc, g + p.v1 - 0.04, 0.03, w + 0.08, 0.1, 0.06, c);
        box(items, 'metal', f, uc, g + 2.31, 0.025, w, 0.08, 0.05, c);
        if (!p.door) box(items, 'metal', f, uc, g + p.v0 - 0.06, 0.03, w + 0.08, 0.1, 0.06, c);
        for (let j = 0; j <= m + 1; j++) { const u = p.u0 + j * cw; if (p.door && u > p.door[0] + 0.05 && u < p.door[1] - 0.05) continue; box(items, 'metal', f, u, g + (p.door && u >= p.door[0] - 0.05 && u <= p.door[1] + 0.05 ? 0.02 : p.v0), 0.03, 0.07, p.v1 - (p.door && u >= p.door[0] - 0.05 && u <= p.door[1] + 0.05 ? 0.02 : p.v0), 0.05, c); }
        if (p.door) for (const u of p.door) box(items, 'metal', f, u, g + 0.02, 0.035, 0.08, 2.3, 0.06, c); // the door's frame
      }
      if (p.k === 'win' && T.balcony && p.fl > 0 && role !== 0 && Math.round(uc / 3) % 2 === 0) { // a balcony under every other upper window
        const d = 1.15, u0 = p.u0 - 0.35, u1 = p.u1 + 0.35, y = g + p.v0 - 0.92 + 0.02; balconies.push({ f, u0, u1, y, d });
        box(items, 'rail', f, (u0 + u1) / 2, y, d, u1 - u0, 0.95, 1, T.rail);
        for (const u of [u0, u1]) items.push({ k: 'rail', x: f.ax + f.tx * u + f.ox * d / 2, y, z: f.az + f.tz * u + f.oz * d / 2, ry: Math.atan2(f.ox, f.oz) + Math.PI / 2, sx: d, sy: 0.95, sz: 1, c: T.rail });
      }
    }
    if (deck && deck.f === f) {
      const up = ops.find(q => q.k === 'win' && q.fl >= 1), y = up ? g + up.v0 - 0.9 : g + fH - 2.95, w = Math.min(f.len - 0.8, 6.5), u0 = (f.len - w) / 2, u1 = u0 + w, d = 1.8;
      balconies.push({ f, u0, u1, y, d }); box(items, 'rail', f, (u0 + u1) / 2, y, d, w, 0.95, 1, T.rail);
      for (const u of [u0, u1]) items.push({ k: 'rail', x: f.ax + f.tx * u + f.ox * d / 2, y, z: f.az + f.tz * u + f.oz * d / 2, ry: Math.atan2(f.ox, f.oz) + Math.PI / 2, sx: d, sy: 0.95, sz: 1, c: T.rail });
      for (const u of [u0 + 0.12, u1 - 0.12]) box(items, 'box', f, u, g - 0.3, d - 0.12, 0.2, y - g + 0.14, 0.2, T.rail === 0x232323 ? T.winC : T.rail); /* its posts */
    }
    // the covered patio out back: a shed roof on posts over the sliding door
    if (T.patio && !patio && i >= 0 && role === 2 && f.len > 6) { const sd = ops.find(q => q.slide); if (sd) { const w = Math.min(f.len - 0.6, 5 + T.patioW * 5), uc = Math.min(Math.max((sd.u0 + sd.u1) / 2, w / 2 + 0.3), f.len - w / 2 - 0.3);
      patio = { f, u0: uc - w / 2, u1: uc + w / 2, depth: 2.8 + T.patioW * 1.2, yWall: Math.min(o.wallTop - 0.25, g + 3.05), yEave: g + 2.45 }; } }
    // the front porch: a shed roof on posts over the front door of the main street wall
    if (T.porch && !porch && i >= 0 && role === 1 && f.len > 6) { const d = ops.find(q => q.k === 'door'); if (d) { const w = Math.min(f.len - 1, 3.2 + T.porchW * 2.6), uc = Math.min(Math.max((d.u0 + d.u1) / 2, w / 2 + 0.3), f.len - w / 2 - 0.3);
      let u0 = uc - w / 2, u1 = uc + w / 2; const gar = ops.find(q => q.k === 'garage'); // never in front of the garage door
      if (gar) { if (gar.u0 >= d.u1) u1 = Math.min(u1, gar.u0 - 0.35); else u0 = Math.max(u0, gar.u1 + 0.35); }
      if (u1 - u0 >= 2.4 && u0 < d.u0 && u1 > d.u1) porch = { f, u0, u1, depth: 1.8 + T.porchW * 0.6, yWall: Math.min(o.wallTop - 0.3, g + 3.1), yEave: g + 2.55 }; } }
  });
  // a big box's loading docks (black seals round each roll-up door, bumpers) and bollards in front of its entrances
  if (P.box) walls.forEach(({ f, i, role, seed, gBit }) => { if (i < 0 || f.len < 14) return;
    for (const p of openings({ style: o.style, role, len: f.len, fH: o.fH, floors: o.floors, seed, gBit: o.ent2 && role === 1 ? 1 : 0, gSide: 0 })) {
      const uc = (p.u0 + p.u1) / 2, w = p.u1 - p.u0;
      if (p.k === 'roll') { for (const u of [p.u0 - 0.18, p.u1 + 0.18]) box(items, 'box', f, u, g, 0.15, 0.36, 4.75, 0.3, 0x151515); box(items, 'box', f, uc, g + 4.3, 0.18, w + 0.72, 0.6, 0.36, 0x151515);
        for (const u of [p.u0 - 0.18, p.u1 + 0.18]) box(items, 'box', f, u, g + 0.75, 0.36, 0.28, 0.5, 0.14, 0x1c1c1c); box(items, 'metal', f, uc, g + 5.1, 0.12, 0.3, 0.15, 0.25, 0x6b6e70); }
      if (p.k === 'entry' && P.box.vestibule) for (let k = 0; k < 7; k++) box(items, 'box', f, p.u0 - 1.2 + k * (w + 2.4) / 6, g, 4.6, 0.2, 0.95, 0.2, P.box.brand && P.box.brand.bollard || (k % 2 ? 0xc8a12a : 0xb3261e)); // bollards beyond the vestibule (a chain's own colour)
    } });
  // a weep screed: the galvanized strip along the foot of stucco walls, broken at doors and garage doors
  if (o.stucco) frames.forEach((f, i) => { if (f.len < 1) return;
    const cut = openings({ style: o.style, role: roles[i] || 0, len: f.len, fH: o.fH, floors: o.floors, seed: o.seeds[i], gBit: o.gBit[i], gSide: o.gSide }).filter(q => q.v0 < 0.3).map(q => [q.u0 - (T.alcove && roles[i] === 1 && q.k === 'door' ? 0.35 : 0.05), q.u1 + (T.alcove && roles[i] === 1 && q.k === 'door' ? 0.35 : 0.05)]).sort((a, b) => a[0] - b[0]);
    let u = 0; for (const [c0, c1] of [...cut, [f.len, f.len]]) { if (c0 - u > 0.3) box(items, 'metal', f, (u + c0) / 2, g + 0.07, 0.01, c0 - u, 0.035, 0.02, 0x8d8f8b); u = Math.max(u, c1); } });
  // louvred vents high in the gable ends
  if (o.gables && P.trim) for (const t of o.gables) { const lo = Math.min(t[0][1], t[1][1]), hi = t[2][1]; if (hi - lo < 1.3 || Math.abs(t[0][1] - t[1][1]) > 0.05) continue;
    const mx = (t[0][0] + t[1][0]) / 2, mz = (t[0][2] + t[1][2]) / 2, n = t[6], nl = Math.hypot(n[0], n[2]) || 1, vh = Math.min(0.55, (hi - lo) * 0.3);
    items.push({ k: 'shutter', x: mx + n[0] / nl * 0.03, y: lo + (hi - lo) * 0.38, z: mz + n[2] / nl * 0.03, ry: Math.atan2(n[0], n[2]), sx: vh * 1.3, sy: vh, sz: 1, c: T.winC || 0xece8de }); }
  // gutters along the eaves and a downspout at each end (pitched roofs)
  if (T.gutter && o.eaves) for (const [a, b, n, oh] of o.eaves) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 1) continue;
    const ry = Math.atan2(n[0], n[1]), mx = (a[0] + b[0]) / 2 + n[0] * 0.07, mz = (a[2] + b[2]) / 2 + n[1] * 0.07;
    items.push({ k: 'box', hi: 'gutter', x: mx, y: a[1] - 0.17, z: mz, ry, sx: L, sy: 0.12, sz: 0.13, c: T.gutter });
    for (const p of [a, b]) { const tx = (b[0] - a[0]) / L * (p === a ? 1 : -1), tz = (b[2] - a[2]) / L * (p === a ? 1 : -1), x = p[0] + tx * (oh + 0.3) - n[0] * (oh - 0.06), z = p[2] + tz * (oh + 0.3) - n[1] * (oh - 0.06); // down the wall by the corner
      items.push({ k: 'box', hi: 'spout', x, y: g - 0.05, z, ry, sx: 0.075, sy: Math.max(0.5, a[1] - 0.15 - g), sz: 0.075, c: T.gutter }); }
  }
  return { items, blocks, porch, patio, balconies };
}
