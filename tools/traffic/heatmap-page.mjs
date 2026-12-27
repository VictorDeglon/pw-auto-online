// Joins tools/traffic/heatmap.mjs's results with the streets (server/nakama/roads.js), their names, shops and schools
// (poway-data.js) into build/heatmap/page/data.json for the heat map page, and prints the summary figures. Two runs side
// by side (before and after a change to the server's code), and any runs at other hours for the day's curve.
//   node tools/traffic/heatmap-page.mjs [--before heat-0.15.0.json] [--after heat.json] [--hours heat-h3.json,heat-h8.json,...]
// (files in build/heatmap/)
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'build/heatmap', f), 'utf8'));
const HB = read(opt('before', 'heat-0.15.0.json')), HA = read(opt('after', 'heat.json'));
const HH = (opt('hours', '') || '').split(',').filter(Boolean).map(read);
const ctx = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(ROOT, 'server/nakama/roads.js'), 'utf8') + ';this.R = ROADS', ctx);
const RE = ctx.R.e;
const src = fs.readFileSync(path.join(ROOT, 'poway-data.js'), 'utf8'), D = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));

// roads.js keeps poway-data's edges of type 0..5, in order: their names come from there
const names = [], nameIdx = new Map(), edgeName = [];
for (const e of D.edges) if (e[2] <= 5) { const n = e[5] >= 0 ? D.names[e[5]] : ''; if (n && !nameIdx.has(n)) { nameIdx.set(n, names.length); names.push(n); } edgeName.push(n ? nameIdx.get(n) : -1); }
if (edgeName.length !== RE.length) throw new Error(`edge count differs: ${edgeName.length} named vs ${RE.length} in roads.js`);

function simplify(pts, tol) { // Douglas-Peucker on [x, z, ...] (metres)
  const n = pts.length / 2; if (n <= 2) return pts; const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]];
  while (st.length) { const [a, b] = st.pop(); const ax = pts[a * 2], az = pts[a * 2 + 1], bx = pts[b * 2], bz = pts[b * 2 + 1], L = Math.hypot(bx - ax, bz - az) || 1e-9; let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (az - pts[i * 2 + 1]) - (ax - pts[i * 2]) * (bz - az)) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]); return out;
}
const mid = p => { let L = 0; const seg = []; for (let k = 2; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); seg.push(s); L += s; } let h = L / 2; for (let k = 2, i = 0; k < p.length; k += 2, i++) { if (h <= seg[i]) { const t = seg[i] ? h / seg[i] : 0; return [p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t]; } h -= seg[i]; } return [p[0], p[1]]; };

// shops, food, schools: the places people go (POIs; shop and office footprints are drawn, but offices aren't shops)
const POI_KINDS = ['shop', 'restaurant', 'fast_food', 'cafe', 'bank', 'fuel', 'school', 'park', 'library', 'post_office', 'hospital'];
const pois = D.pois.filter(p => POI_KINDS.includes(p[1])).map(p => [POI_KINDS.indexOf(p[1]), Math.round(p[2]), Math.round(p[3]), p[0]]);
const bld = []; // [kind (1 shop/office, 2 big: school, warehouse, civic), x0, z0, x1, z1, ...]
const shopCells = new Map(), SC = 50;
const addShopAt = (x, z) => { const k = Math.floor(x / SC) + ',' + Math.floor(z / SC); shopCells.set(k, (shopCells.get(k) || 0) + 1); };
for (const b of D.buildings) {
  if (b[1] !== 1 && b[1] !== 2) continue;
  const p = simplify(b[2], 1.2).map(v => Math.round(v)); bld.push([b[1], ...p]);
}
for (const p of D.pois) if (['shop', 'restaurant', 'fast_food', 'cafe', 'bank'].includes(p[1])) addShopAt(p[2], p[3]);
const shopsNear = (x, z, R) => { let n = 0; const r = Math.ceil(R / SC); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) n += shopCells.get((Math.floor(x / SC) + a) + ',' + (Math.floor(z / SC) + b)) || 0; return n; };

// the streets: [type, walkable, busy before, busy after, cars/km before, after, people/100 m before, after, name, shops
// within 120 m, x0, z0, x1, z1, ...] (metres)
if (HB.edges.length !== HA.edges.length) throw new Error('the two runs have different streets');
const edges = HA.edges.map((h, i) => {
  const b = HB.edges[i], p = RE[i][6].map(v => v / 10), m = mid(p);
  return [h[0], h[2], b[1], h[1], b[4], h[4], b[5], h[5], edgeName[i], shopsNear(m[0], m[1], 120), ...simplify(p, 1.5).map(v => Math.round(v))];
});
const shopsAt = i => edges[i][9];
const shopPts = D.pois.filter(p => ['shop', 'restaurant', 'fast_food', 'cafe', 'bank'].includes(p[1]));
const shopsNear150 = (x, z) => shopPts.reduce((n, p) => n + (Math.hypot(p[2] - x, p[3] - z) < 150 ? 1 : 0), 0);
const fx = (v, d) => v == null ? null : +v.toFixed(d);
function summary(H) {
const S = {};
const agg = (filter, carsOrPeds) => { let s = 0, L = 0; H.edges.forEach((h, i) => { if (!filter(h, i)) return; const [, , , , carsKm, pedsH, cL, pL] = h;
  if (carsOrPeds === 'cars' && carsKm != null) { s += carsKm * cL / 1000; L += cL; } if (carsOrPeds === 'peds' && pedsH != null) { s += pedsH * pL / 100; L += pL; } });
  return L ? (carsOrPeds === 'cars' ? s / L * 1000 : s / L * 100) : null; };
const TYPES = ['Freeway', 'Major arterial', 'Secondary', 'Collector', 'Residential and rural', 'Service'];
S.carsByType = TYPES.map((n, t) => ({ name: n, t, km: Math.round(H.edges.filter(h => h[0] === t).reduce((s, h) => s + h[3], 0) / 1000), v: fx(agg(h => h[0] === t, 'cars'), 2) }));
S.pedsByBusy = []; for (let b = 0; b <= 9; b++) { const km = H.edges.filter(h => h[1] === b && h[2]).reduce((s, h) => s + h[3], 0) / 1000; if (km > 0.2) S.pedsByBusy.push({ busy: b, km: +km.toFixed(1), v: fx(agg(h => h[1] === b && h[2], 'peds'), 3) }); }
S.pedsByShops = [['No shops within 120 m', n => n === 0], ['1 to 4 shops', n => n >= 1 && n <= 4], ['5 or more shops', n => n >= 5]].map(([name, f]) => ({ name, km: +(H.edges.filter((h, i) => h[2] && f(shopsAt(i))).reduce((s, h) => s + h[3], 0) / 1000).toFixed(1), v: fx(agg((h, i) => h[2] && f(shopsAt(i)), 'peds'), 3) }));
// per spot: how much road (sidewalk) the player could see against how crowded it was
const bin = (rows, key, val, edgesM) => edgesM.map((lo, j) => { const hi = edgesM[j + 1] ?? Infinity, r = rows.filter(s => s[key] >= lo && s[key] < hi); return { lo, hi: hi === Infinity ? null : hi, n: r.length, count: +(r.reduce((a, s) => a + s[val], 0) / Math.max(1, r.length)).toFixed(2), dens: +(r.reduce((a, s) => a + s[val], 0) / Math.max(1, r.reduce((a, s) => a + s[key], 0))).toFixed(5) }; });
const spots = H.spots.map(s => ({ x: s[0], z: s[1], cars: s[2], peds: s[3], roadM: s[4], walkM: s[5], want: s[8] }));
S.carsBySpotRoad = bin(spots, 'roadM', 'cars', [0, 1000, 2000, 3000, 4500, 6000]).map(b => ({ ...b, dens: +(b.dens * 1000).toFixed(2) }));
S.pedsBySpotWalk = bin(spots.filter(s => s.walkM > 0), 'walkM', 'peds', [0, 150, 300, 500, 800]).map(b => ({ ...b, dens: +(b.dens * 100).toFixed(2) }));
// the most crowded sidewalks, and the busiest shopping streets
// whole named streets (single short pieces are seen too briefly to rank): people and cars per length while seen, the
// street's usual class, and the share of its sidewalk with shops within 120 m
const byStreet = new Map();
H.edges.forEach((h, i) => { const nm = names[edgeName[i]]; if (!nm) return; let s = byStreet.get(nm); if (!s) byStreet.set(nm, s = { name: nm, len: 0, walkLen: 0, shopLen: 0, tl: [0, 0, 0, 0, 0, 0], cS: 0, cL: 0, pS: 0, pL: 0 });
  s.len += h[3]; s.tl[h[0]] += h[3]; if (h[2]) { s.walkLen += h[3]; if (shopsAt(i) > 0) s.shopLen += h[3]; }
  if (h[4] != null) { s.cS += h[4] * h[6] / 1000; s.cL += h[6]; } if (h[5] != null) { s.pS += h[5] * h[7] / 100; s.pL += h[7]; } });
const streets = [...byStreet.values()].map(s => ({ name: s.name, t: s.tl.indexOf(Math.max(...s.tl)), len: Math.round(s.len), shopShare: s.walkLen ? +(s.shopLen / s.walkLen).toFixed(2) : 0, carsKm: s.cL ? +(s.cS / s.cL * 1000).toFixed(2) : null, pedsH: s.pL ? +(s.pS / s.pL * 100).toFixed(2) : null, cL: s.cL, pL: s.pL }));
S.topPeds = streets.filter(s => s.pedsH != null && s.pL >= 1500 && s.len >= 300).sort((a, b) => b.pedsH - a.pedsH).slice(0, 12).map(({ cL, pL, ...s }) => s);
S.topCars = streets.filter(s => s.carsKm != null && s.cL >= 4000 && s.len >= 300).sort((a, b) => b.carsKm - a.carsKm).slice(0, 12).map(({ cL, pL, ...s }) => s);
const streetAgg = (nm, what) => { let s = 0, L = 0; H.edges.forEach((h, i) => { if (names[edgeName[i]] !== nm) return; if (what === 'cars' && h[4] != null) { s += h[4] * h[6] / 1000; L += h[6]; } if (what === 'peds' && h[5] != null) { s += h[5] * h[7] / 100; L += h[7]; } }); return L ? +(what === 'cars' ? s / L * 1000 : s / L * 100).toFixed(2) : null; };
S.streets = ['Poway Road', 'Pomerado Road', 'Espola Road', 'Twin Peaks Road', 'Scripps Poway Parkway', 'Community Road', 'Midland Road', 'Kirkham Road', 'Stowe Drive'].filter(n => nameIdx.has(n)).map(n => ({ name: n, carsKm: streetAgg(n, 'cars'), pedsH: streetAgg(n, 'peds') }));
S.room = { carsPerPlayer: +(H.spots.reduce((a, s) => a + s[6], 0) / H.spots.length).toFixed(1), pedsPerPlayer: +(H.spots.reduce((a, s) => a + s[7], 0) / H.spots.length).toFixed(1) };
S.paused = +(H.spots.reduce((a, s) => a + s[9], 0) / H.spots.length).toFixed(3);
S.n = { spots: H.spots.length, edges: H.edges.length, warm: H.opt.warm, measure: H.opt.measure, step: H.opt.step, hour: H.opt.hour ?? null, rCar: H.rCar, rPed: H.rPed, TR: H.TR, PD: H.PD, made: H.made };
// people in view who are at a place (a shop's door or window, a school gate, a park) rather than walking the sidewalk
S.inView = { cars: +(H.spots.reduce((a, s) => a + s[2], 0) / H.spots.length).toFixed(2), peds: +(H.spots.reduce((a, s) => a + s[3], 0) / H.spots.length).toFixed(2), at: +(H.spots.reduce((a, s) => a + (s[11] || 0), 0) / H.spots.length).toFixed(2) };
// Poway Road's sidewalk beside shops (5 or more within 120 m) and among houses (none)
S.poway = [['shops', n => n >= 5], ['none', n => n === 0]].map(([k, f]) => { let s = 0, L = 0, km = 0; H.edges.forEach((h, i) => { if (names[edgeName[i]] !== 'Poway Road' || !h[2] || !f(shopsAt(i))) return; km += h[3]; if (h[5] != null) { s += h[5] * h[7] / 100; L += h[7]; } }); return { k, km: +(km / 1000).toFixed(1), v: L ? +(s / L * 100).toFixed(2) : null }; });
// round the player, by the shops within 150 m of where they stand: the people and cars in view
S.byShops = [['No shops', 0, 0], ['1 to 4 shops', 1, 4], ['5 to 14 shops', 5, 14], ['15 or more', 15, 1e9]].map(([name, lo, hi]) => {
  const r = H.spots.filter(s => { const n = shopsNear150(s[0], s[1]); return n >= lo && n <= hi; }), m = j => r.length ? +(r.reduce((a, s) => a + (s[j] || 0), 0) / r.length).toFixed(1) : null;
  return { name, n: r.length, peds: m(3), at: m(11), cars: m(2) }; });
const PK = ['Shops', 'Restaurants and cafés', 'Banks, library, post office', 'Schools', 'Parks and fields'];
S.atPlaces = PK.map((name, k) => { const l = (H.places || []).filter(p => p[0] === k && p[3] != null); return { name, n: l.length, v: l.length ? +(l.reduce((a, p) => a + p[3], 0) / l.length).toFixed(2) : 0 }; });
return S;
}
const SB = summary(HB), SA = summary(HA);
// the day: per hour, what a player has round them (the after code, coarser spots)
const day = HH.map(H => { const n = H.spots.length, m = i => +(H.spots.reduce((a, s) => a + (s[i] || 0), 0) / n).toFixed(2); return { hour: H.opt.hour, spots: n, carsRoom: m(6), pedsRoom: m(7), cars: m(2), peds: m(3), at: m(11) }; }).sort((a, b) => a.hour - b.hour);
// the places, with the people at each while in view (after): [kind 0 shop .. 3 school, 4 park, x, z, people or null]
const places = (HA.places || []).map(p => [p[0], p[1], p[2], p[3]]);

const out = { names, edges, bld, pois, poiKinds: POI_KINDS, places, S: { before: SB, after: SA, day } };
fs.mkdirSync(path.join(ROOT, 'build/heatmap/page'), { recursive: true });
// one record a line: readable and diffable
const text = '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + (Array.isArray(v) && v.length > 50 ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n') + '\n}\n';
fs.writeFileSync(path.join(ROOT, 'build/heatmap/page/data.json'), text);
console.log(`data.json ${(text.length / 1048576).toFixed(2)} MB: ${edges.length} streets, ${bld.length} buildings, ${pois.length} POIs, ${places.length} places`);
console.log(JSON.stringify({ before: SB, after: SA, day }, null, 1));
