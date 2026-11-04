// The biome map (src/world/biomes.js): one biome per 31.25 m cell over the whole box (the core and 50 km round it),
// -> assets/world/biome.json + biome.bin.gz, and a preview to $PAO_WORLD_DATA/work/biome-preview.png.
//
// Where the vegetation map of western San Diego County covers the ground (CDFW BIOS ds2964, `python fetch.py veg`),
// it says: each cell takes the community its centre falls in. Elsewhere (the mountains east of Julian, the desert
// edge, Camp Pendleton, Tijuana, Temecula) the ground decides, from the tiles' terrain posts and OpenStreetMap data:
//   - the sea and mapped water, beaches, built-up blocks (buildings, parking, schools)
//   - creeks: the drainage area above each cell (priority-flood routing on a 62.5 m grid), sycamores and willows
//     where a few square km drain through, a sandy wash on the desert side
//   - the desert side of the mountains (east of about -116.6, below 1,300 m): desert scrub, pinyon-juniper higher up
//   - the mountains: pines over 1,450 m (meadows on the flats), black oak and pine from 1,150 m, chaparral on the
//     hot south faces
//   - below: grassland on the flats, Engelmann oaks on the flats of the high valleys, live oaks in the canyons,
//     chaparral on the north faces and higher up, coastal sage on the south faces and toward the sea, sea bluffs
// Runs in a minute or two: node tools/world/biome.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { BIOMES, BIOME as B, BIOME_DEBUG } from '../../src/world/biomes.js';

const ORIGIN = [32.96, -117.035], KX = 93403.11204743062, KZ = 110540.0; // config.py: lat, lon; metres per degree
const TILE = 2000, CELL = 31.25, HN = 65, NT = TILE / CELL;
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(REPO, 'assets', 'world');
const DATA = (process.env.PAO_WORLD_DATA || '~/.cache/pw-auto-online/world').replace(/^~/, os.homedir());
const VEG = path.join(DATA, 'raw', 'veg-ds2964'), WORK = path.join(DATA, 'work');
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);

const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
const X0 = idx.i0 * TILE, Z0 = idx.j0 * TILE, W = (idx.i1 - idx.i0 + 1) * NT, H = (idx.j1 - idx.j0 + 1) * NT, N = W * H;
const lonOf = x => ORIGIN[1] + x / KX, latOf = z => ORIGIN[0] - z / KZ;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the tiles: terrain posts, buildings, areas
const PW = W + 1, post = new Float32Array(PW * (H + 1)).fill(NaN), bcount = new Uint16Array(N), areas = []; // areas: [kind, Float64Array x z ...]
const ungz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
let nt = 0;
for (const k of Object.keys(idx.tiles)) {
  const f = path.join(OUT, 't', k + '.json.gz'); if (!fs.existsSync(f)) continue;
  const d = ungz(f), [ti, tj] = k.split('_').map(Number), x0 = ti * TILE, z0 = tj * TILE, pi = (ti - idx.i0) * NT, pj = (tj - idx.j0) * NT;
  if (d.h) for (let j = 0; j < HN; j++) { let v = 0; for (let i = 0; i < HN; i++) { v += d.h[j * HN + i]; post[(pj + j) * PW + pi + i] = v * 0.1; } }
  const abs = a => { const o = new Float64Array(a.length); let x = 0, z = 0; for (let q = 0; q < a.length; q += 2) { x += a[q]; z += a[q + 1]; o[q] = x0 + x * 0.1; o[q + 1] = z0 + z * 0.1; } return o; };
  for (const b of d.b || []) {
    const p = abs(b[2]); let x = 0, z = 0; for (let q = 0; q < p.length; q += 2) { x += p[q]; z += p[q + 1]; }
    const ci = Math.floor((x / (p.length / 2) - X0) / CELL), cj = Math.floor((z / (p.length / 2) - Z0) / CELL);
    if (ci >= 0 && cj >= 0 && ci < W && cj < H && bcount[cj * W + ci] < 65535) bcount[cj * W + ci]++;
  }
  for (const a of d.ar || []) if (a[0] !== 5) areas.push([a[0], abs(a[1])]); // military bases and airfields: the ground says
  if (++nt % 500 === 0) log('tiles', nt);
}
log('tiles', nt, 'areas', areas.length);

// ---------------------------------------------------------------- polygon scanlines over the cell centres
// rings: arrays of game x, z; fills every cell whose centre is inside (even-odd over all the rings)
function fill(rings, put) {
  let zmin = Infinity, zmax = -Infinity; for (const r of rings) for (let q = 1; q < r.length; q += 2) { if (r[q] < zmin) zmin = r[q]; if (r[q] > zmax) zmax = r[q]; }
  const j0 = Math.max(0, Math.ceil((zmin - Z0) / CELL - 0.5)), j1 = Math.min(H - 1, Math.floor((zmax - Z0) / CELL - 0.5)), xs = [];
  for (let j = j0; j <= j1; j++) {
    const zc = Z0 + (j + 0.5) * CELL; xs.length = 0;
    for (const r of rings) { const n = r.length / 2; for (let a = 0, b = n - 1; a < n; b = a++) { const za = r[a * 2 + 1], zb = r[b * 2 + 1]; if ((za > zc) !== (zb > zc)) xs.push(r[a * 2] + (zc - za) / (zb - za) * (r[b * 2] - r[a * 2])); } }
    xs.sort((a, b) => a - b);
    for (let q = 0; q + 1 < xs.length; q += 2) { const i0 = Math.max(0, Math.ceil((xs[q] - X0) / CELL - 0.5)), i1 = Math.min(W - 1, Math.floor((xs[q + 1] - X0) / CELL - 0.5)); for (let i = i0; i <= i1; i++) put(j * W + i); }
  }
}

// OSM areas, the more telling kinds last (so they win): wood, park, school, parking, beach, water
const akind = new Uint8Array(N).fill(255);
for (const want of [6, 1, 3, 2, 4, 0]) for (const [k, p] of areas) if (k === want) fill([p], c => { akind[c] = k; });
log('areas painted');

// ---------------------------------------------------------------- the vegetation map
// CWHR habitat types (California Wildlife Habitat Relationships) first, the community's name where it tells more
function classify(cwhr, cls) {
  const c = cls || '';
  if (/^Pinus torreyana/.test(c)) return B.torreypine;
  if (/^Callitropsis/.test(c)) return B.cypress;
  if (/^Quercus engelmannii/.test(c)) return B.engelmann;
  if (/^Washingtonia|Palm/.test(c)) return B.palm;
  if (/Beach|Ambrosia chamissonis/.test(c)) return B.beach;
  if (/Tidal|Mudf|Salt flat|Salt Ponds/.test(c)) return /Salt Ponds/.test(c) ? B.water : B.beach;
  if (/Rock outcrop|Eroded Bluff|Graded|Dike/.test(c)) return B.rock;
  if (/Wash\/Channel/.test(c)) return B.wash;
  if (/Lake Margin|Reservoir margin/.test(c)) return B.marsh;
  if (/^Simmondsia|Bromus rubens|Bebbia/.test(c)) return B.desert;
  if (/^(Rhus integrifolia|Encelia californica|Lycium|Isocoma|Carpobrotus|Bahiopsis)/.test(c)) return B.maritime;
  if (/^Ornamental|^Schinus|Pennisetum|Cortaderia/.test(c)) return B.urban;
  switch (cwhr) {
    case 'URB': return B.urban;
    case 'IRF': return B.field; // the hills' groves are told from the flats' fields by slope, below
    case 'AGS': case 'PGS': return B.grass;
    case 'CSC': case 'SGB': return B.sage;
    case 'CRC': return B.chamise;
    case 'MCH': return B.chaparral;
    case 'COW': return B.liveoak;
    case 'VRI': return B.riparian;
    case 'MHW': return B.blackoak;
    case 'MHC': return B.conifer;
    case 'CPC': return B.cypress;
    case 'EUC': return B.eucalyptus;
    case 'SEW': case 'FEW': return B.marsh;
    case 'WTM': return B.meadow;
    case 'LAC': case 'RIV': case 'EST': return B.water;
    case 'BAR': return B.rock;
    case 'POS': return B.palm;
  }
  if (/DEVELOPED/.test(c)) return B.urban;
  if (/AGRICULTURE/.test(c)) return B.field;
  if (/Open Water/.test(c)) return B.water;
  if (/Vernal/.test(c)) return B.grass;
  return 0; // unknown: the ground decides
}
const bio = new Uint8Array(N), fromMap = new Uint8Array(N);
{
  let nf = 0; const unk = new Map();
  for (const f of fs.readdirSync(VEG).filter(f => f.endsWith('.geojson')).sort()) {
    for (const ft of JSON.parse(fs.readFileSync(path.join(VEG, f), 'utf8')).features) {
      const g = ft.geometry; if (!g) continue;
      const id = classify(ft.properties.CWHRCode, ft.properties.MapClass); if (!id) { unk.set(ft.properties.MapClass, (unk.get(ft.properties.MapClass) || 0) + 1); continue; }
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      for (const poly of polys) fill(poly.map(r => { const o = new Float64Array(r.length * 2); r.forEach(([lon, lat], q) => { o[q * 2] = (lon - ORIGIN[1]) * KX; o[q * 2 + 1] = -(lat - ORIGIN[0]) * KZ; }); return o; }), c => { bio[c] = id; fromMap[c] = 1; });
      nf++;
    }
  }
  log('vegetation map', nf, 'polygons; left to the ground:', [...unk].map(([k, v]) => k + ' x' + v).join(', ') || 'none');
}

// ---------------------------------------------------------------- the ground: height, slope, facing, sea, drainage
const elev = new Float32Array(N), slope = new Float32Array(N), north = new Float32Array(N);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = post[j * PW + i], b = post[j * PW + i + 1], c = post[(j + 1) * PW + i], d = post[(j + 1) * PW + i + 1], k = j * W + i;
  elev[k] = (a + b + c + d) / 4; // NaN where a tile is missing (the core: the vegetation map covers it)
  const gx = ((b + d) - (a + c)) / (2 * CELL), gz = ((c + d) - (a + b)) / (2 * CELL), g = Math.hypot(gx, gz);
  slope[k] = Math.atan(g) * 180 / Math.PI || 0; north[k] = g > 1e-4 ? gz / g : 0; // the ground rising southward faces north
}
// distance to the sea (km): two-pass chamfer from the cells at or under sea level
const coast = new Float32Array(N).fill(1e9);
// the sea: flooded in from the open water (the box's missing tiles, but not the core's) over anything under 1.5 m, so
// the shallows' noisy soundings don't make islands
const CORE = [-5968.9, -8391.4, 7460.9, 3275.1], sea = new Uint8Array(N);
{
  const st = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, e = elev[k], x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL;
    if (e <= 0 || (!(e === e) && !(x > CORE[0] && x < CORE[2] && z > CORE[1] && z < CORE[3]))) { sea[k] = 1; st.push(k); }
  }
  while (st.length) { const k = st.pop(), i = k % W; for (const n of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < N && !sea[n] && elev[n] < 1.5) { sea[n] = 1; st.push(n); } }
}
for (let k = 0; k < N; k++) if (sea[k]) coast[k] = 0;
{
  const D1 = CELL, D2 = CELL * Math.SQRT2;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; let v = coast[k];
    if (i > 0) v = Math.min(v, coast[k - 1] + D1); if (j > 0) { v = Math.min(v, coast[k - W] + D1); if (i > 0) v = Math.min(v, coast[k - W - 1] + D2); if (i < W - 1) v = Math.min(v, coast[k - W + 1] + D2); } coast[k] = v; }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; let v = coast[k];
    if (i < W - 1) v = Math.min(v, coast[k + 1] + D1); if (j < H - 1) { v = Math.min(v, coast[k + W] + D1); if (i < W - 1) v = Math.min(v, coast[k + W + 1] + D2); if (i > 0) v = Math.min(v, coast[k + W - 1] + D2); } coast[k] = v; }
  for (let k = 0; k < N; k++) coast[k] /= 1000;
}
log('slope, facing, coast');
// drainage on a 62.5 m grid: priority-flood from the box's edge, the sea and the core's edge (fills the pits, routes
// across the flats), each cell draining to the one it was reached from; then the area above each cell, top down
const W2 = W / 2, H2 = H / 2, N2 = W2 * H2, e2 = new Float32Array(N2), up = new Int32Array(N2).fill(-1), order = new Int32Array(N2), drain = new Float32Array(N2);
for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const k = j * 2 * W + i * 2; e2[j * W2 + i] = (elev[k] + elev[k + 1] + elev[k + W] + elev[k + W + 1]) / 4; }
{
  let hk = new Float32Array(1 << 16), hv = new Int32Array(1 << 16), hn = 0;
  const push = (key, v) => {
    if (hn === hk.length) { const a = new Float32Array(hn * 2), b = new Int32Array(hn * 2); a.set(hk); b.set(hv); hk = a; hv = b; }
    let c = hn++; while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= key) break; hk[c] = hk[p]; hv[c] = hv[p]; c = p; } hk[c] = key; hv[c] = v;
  };
  const pop = () => {
    const v = hv[0], key = hk[0], lk = hk[--hn], lv = hv[hn]; let c = 0;
    for (;;) { let m = c * 2 + 1; if (m >= hn) break; if (m + 1 < hn && hk[m + 1] < hk[m]) m++; if (hk[m] >= lk) break; hk[c] = hk[m]; hv[c] = hv[m]; c = m; }
    hk[c] = lk; hv[c] = lv; popped = key; return v;
  };
  let popped = 0, no = 0; const done = new Uint8Array(N2), fillH = new Float32Array(N2);
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
    const k = j * W2 + i, e = e2[k]; if (!(e === e)) { done[k] = 1; continue; }
    let seed = i === 0 || j === 0 || i === W2 - 1 || j === H2 - 1 || e <= 0;
    if (!seed) for (let b = -1; b <= 1 && !seed; b++) for (let a = -1; a <= 1; a++) if (!(e2[k + b * W2 + a] === e2[k + b * W2 + a])) { seed = true; break; }
    if (seed) { done[k] = 1; fillH[k] = e; push(e, k); order[no++] = k; }
  }
  while (hn) {
    const c = pop(), h = fillH[c], ci = c % W2, cj = (c - ci) / W2;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = ci + a, j = cj + b; if ((!a && !b) || i < 0 || j < 0 || i >= W2 || j >= H2) continue;
      const k = j * W2 + i; if (done[k]) continue;
      done[k] = 1; up[k] = c; fillH[k] = Math.max(e2[k], h); push(fillH[k], k); order[no++] = k;
    }
  }
  drain.fill(62.5 * 62.5 / 1e6);
  for (let q = no - 1; q >= 0; q--) { const k = order[q], p = up[k]; if (p >= 0) drain[p] += drain[k]; }
  log('drainage', no, 'cells routed');
}
// the rain shadow: how far the ground lies under the highest ground in the 16 km to its west (the storms come in off
// the sea; east of the Peninsular Ranges' crest the land drops into the desert)
const shadowW = new Float32Array(N2);
{
  const K = Math.round(16000 / 62.5), dq = new Int32Array(W2);
  for (let j = 0; j < H2; j++) {
    let h = 0, t = 0;
    for (let i = 0; i < W2; i++) {
      const k = j * W2 + i, e = e2[k] === e2[k] ? e2[k] : -1e9;
      while (t > h && dq[h] < i - K) h++;
      shadowW[k] = t > h ? Math.max(0, (e2[j * W2 + dq[h]]) - e) : 0;
      while (t > h && (e2[j * W2 + dq[t - 1]] === e2[j * W2 + dq[t - 1]] ? e2[j * W2 + dq[t - 1]] : -1e9) <= e) t--;
      dq[t++] = i;
    }
  }
}

// ---------------------------------------------------------------- the ground's own biome where the map is silent
function hash(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const built = k => { const i = k % W, j = (k - i) / W; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < W && jj < H) s += bcount[jj * W + ii]; } return s; };
function ground(k) {
  const e = elev[k], i = k % W, j = (k - i) / W, x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL, lon = lonOf(x), lat = latOf(z);
  const ak = akind[k], sl = slope[k], nf = north[k], dc = coast[k], A = drain[(j >> 1) * W2 + (i >> 1)], n = vnoise(x / 420, z / 420);
  if (!(e === e)) return B.none;
  if (ak === 4) return B.beach;
  if (sea[k] || ak === 0) return B.water;
  if (ak === 1 || ak === 2 || ak === 3 || built(k) >= 4) return B.urban;
  const shade = shadowW[(j >> 1) * W2 + (i >> 1)], wet = A > 3 && sl < 12;
  if (lon > -116.8 && shade > 650 && e < 900) return wet ? B.wash : sl > 30 && n > 0.6 ? B.rock : B.desert; // the desert floor and its fans
  if (lon > -116.75 && shade > 450 && e < 1450 && sl > 4 && !wet) return B.pinyon; // the desert slopes: pinyon, juniper, semi-desert chaparral
  if (wet && e < 1500) return B.riparian;
  if (e > 1450) return sl < 3 ? B.meadow : nf < -0.4 && sl > 18 ? B.chaparral : B.conifer;
  if (e > 1150) return nf > 0.1 || A > 0.6 ? (e > 1300 ? B.conifer : B.blackoak) : n > 0.62 ? B.blackoak : B.chaparral;
  if (ak === 6) return e > 900 ? B.blackoak : B.liveoak;
  if (dc < 1.2 && sl > 22 && e < 90) return B.rock; // sea bluffs
  if (A > 0.8 && sl < 20 && e > 150) return B.liveoak; // canyon bottoms
  if (sl < 4) return e > 700 && n > 0.55 ? B.engelmann : B.grass;
  const coastal = dc < 5;
  if (nf > 0.2) return e > 500 ? B.chaparral : coastal && e < 200 ? B.sage : B.chamise; // north faces hold the moisture: denser scrub
  if (e > 550) return n > 0.5 ? B.chamise : B.chaparral;
  return coastal ? (dc < 2 && lat < 32.62 ? B.maritime : B.sage) : n > 0.45 ? B.sage : B.chamise;
}
let nGround = 0;
for (let k = 0; k < N; k++) {
  if (bio[k] === B.field && slope[k] > 5) bio[k] = B.grove; // farmland on a hillside: avocado and citrus groves
  if (!bio[k]) { bio[k] = ground(k); nGround++; }
}
// the ground's rules follow the slope cell by cell: a 3 x 3 majority settles their speckle (the map's own cells stay)
{
  const src = bio.slice(), cnt = new Uint8Array(BIOMES.length);
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i; if (fromMap[k]) continue;
    cnt.fill(0); let best = src[k], bn = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = src[k + b * W + a]; if (++cnt[v] > bn) { bn = cnt[v]; best = v; } }
    if (bn >= 5) bio[k] = best;
  }
}
{ // spot checks
  const at = (lat, lon) => { const i = Math.floor(((lon - ORIGIN[1]) * KX - X0) / CELL), j = Math.floor((-(lat - ORIGIN[0]) * KZ - Z0) / CELL), k = j * W + i; return BIOMES[bio[k]] + ' ' + Math.round(elev[k]) + 'm' + (fromMap[k] ? ' (map)' : ''); };
  for (const [n, la, lo] of [['Cuyamaca Peak', 32.946, -116.606], ['Palomar', 33.356, -116.865], ['Julian', 33.0787, -116.6019], ['Borrego edge', 33.25, -116.42], ['San Felipe', 33.1, -116.52], ['Ranchita', 33.21, -116.52],
    ['Warner Springs', 33.282, -116.634], ['Campo', 32.606, -116.469], ['Pine Valley', 32.822, -116.528], ['Otay Mtn', 32.6, -116.84], ['Torrey Pines', 32.92, -117.25], ['Ramona', 33.04, -116.87], ['Pendleton', 33.35, -117.4], ['Tijuana hills', 32.48, -116.95]])
    log(n.padEnd(15), at(la, lo));
}
log('ground rules for', nGround, 'of', N, 'cells (' + (100 * nGround / N).toFixed(1) + '%)');

// ---------------------------------------------------------------- out
fs.writeFileSync(path.join(OUT, 'biome.bin.gz'), zlib.gzipSync(bio, { level: 9 }));
fs.writeFileSync(path.join(OUT, 'biome.json'), JSON.stringify({ v: 1, x0: X0, z0: Z0, cell: CELL, w: W, h: H, names: BIOMES,
  source: 'CDFW BIOS ds2964 Vegetation - Western San Diego County (SANDAG / AECOM 2012, CC BY 4.0); elsewhere tools/world/biome.mjs from the terrain and OpenStreetMap' }) + '\n');
const hist = new Array(BIOMES.length).fill(0); for (let k = 0; k < N; k++) hist[bio[k]]++;
log('wrote', W + ' x ' + H, (fs.statSync(path.join(OUT, 'biome.bin.gz')).size / 1024).toFixed(0) + ' KB;', BIOMES.map((b, i) => hist[i] ? b + ' ' + (100 * hist[i] / N).toFixed(1) + '%' : '').filter(Boolean).join(', '));

// a preview, a quarter size: each biome in its own colour, the map's edge in white
{
  const S = 4, pw = W / S, ph = H / S, rows = Buffer.alloc((pw * 3 + 1) * ph);
  const COL = BIOME_DEBUG;
  for (let y = 0; y < ph; y++) { rows[y * (pw * 3 + 1)] = 0; for (let x = 0; x < pw; x++) {
    const k = (y * S + 2) * W + x * S + 2, c = COL[BIOMES[bio[k]]] || [255, 0, 0], edge = fromMap[k] !== fromMap[k + S] || fromMap[k] !== fromMap[k + S * W];
    rows.set(edge ? [255, 255, 255] : c, y * (pw * 3 + 1) + 1 + x * 3); } }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(pw, 0); ihdr.writeUInt32BE(ph, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.mkdirSync(WORK, { recursive: true });
  fs.writeFileSync(path.join(WORK, 'biome-preview.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));
  log('preview', path.join(WORK, 'biome-preview.png'));
}
