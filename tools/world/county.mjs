// The whole county for the network tools, in Node, as the game has it: every street of the outer tiles, the ground under it in the game's
// own metres, and how wide each street is drawn. About five seconds.
//   const C = await county({ paths: true })
//   C.E      [{ a, b (graph nodes; 's...': joins a street of the core), t (class), w (drawn width), ow, n (name), p (x, z, ...), L (length), mph, f (1 bridge, 2 tunnel), ti, tj, k (its number in the tile) }]
//   C.land(x, z)   the natural ground (index.html terrainAt: the core's own inside its photo, the tiles' posts beyond)
//   await C.roads()   the core's own road surface (src/world/roadsurface.js), as the game builds it: ten seconds more. profileAt(road, metres along, C.land) is a road's height
//   C.tiles  Map 'i_j' -> { h (posts), x: the copies of neighbours' streets, [class, width, points, mark] }   C.sea  the sea's height   C.core  poway-data.js
import { readFileSync, readdirSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync, inflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), T = 2000, HN = 65, HC = 31.25, RELIEF = 1.12;
// the game's modules are .js without a package.json: a copy with one lets Node load them
export function gameModules() { const TMP = mkdtempSync(join(tmpdir(), 'county-')); process.on('exit', () => rmSync(TMP, { recursive: true, force: true })); cpSync(ROOT + '/src', TMP + '/src', { recursive: true }); writeFileSync(TMP + '/package.json', '{"type":"module"}'); return f => import(pathToFileURL(join(TMP, f)).href); }
export const core = () => { const s = readFileSync(ROOT + '/poway-data.js', 'utf8'); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
export const absPts = (a, x0, z0) => { const o = new Float64Array(a.length); let x = 0, z = 0; for (let k = 0; k < a.length; k += 2) { x += a[k]; z += a[k + 1]; o[k] = x0 + x * 0.1; o[k + 1] = z0 + z * 0.1; } return o; };
export const lenOf = p => { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); return L; };
function png(f) { const b = readFileSync(f); let o = 8, w = 0, h = 0, ch = 3; const id = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; } else if (t === 'IDAT') id.push(d); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(id)), st = w * ch, px = new Uint8Array(w * h * ch); for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)]; for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], i = y * st + x, a = x >= ch ? px[i - ch] : 0, u = y ? px[i - st] : 0, c = y && x >= ch ? px[i - st - ch] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = (a + u) >> 1; else if (f === 4) { const e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), C = Math.abs(e - c); p = A <= B && A <= C ? a : B <= C ? u : c; } px[i] = v + p; } } return { w, h, ch, px }; }
// the core's ground: index.html buildHeightGrid and coarseHeightAt, number for number
export function coreLand(D) {
  const A = D.aerial, TR = D.terrain, [LAT0, LON0] = D.origin, DEG = Math.PI / 180, CELL = 12.8, P = png(ROOT + '/assets/terrain.png'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const at = (x, y) => { const i = (y * P.w + x) * P.ch; return P.px[i] * 256 + P.px[i + 1] + P.px[i + 2] / 256 - 32768; };
  const raw = (lat, lon) => { const n = 1 << TR.z, lr = lat * DEG, px = clamp(((lon + 180) / 360 * n - TR.x0) * 256 - 0.5, 0, P.w - 1.001), py = clamp(((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n - TR.y0) * 256 - 0.5, 0, P.h - 1.001), a = Math.floor(px), b = Math.floor(py); return lerp(lerp(at(a, b), at(a + 1, b), px - a), lerp(at(a, b + 1), at(a + 1, b + 1), px - a), py - b); };
  const gw = Math.floor(A.W / CELL) + 1, gh = Math.floor(A.H / CELL) + 1; let G = new Float32Array(gw * gh), mn = 1e9, sum = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const mx = A.X0 + i * CELL * A.PX, my = A.Y1 - j * CELL * A.PX, lon = mx / A.R / DEG, lat = (2 * Math.atan(Math.exp(my / A.R)) - Math.PI / 2) / DEG, h = raw(lat, lon); G[j * gw + i] = h; if (h < mn) mn = h; }
  const S = new Float32Array(G.length); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let s = 0, c = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= gw || b >= gh) continue; const w = u || v ? 1 : 2; s += G[b * gw + a] * w; c += w; } S[j * gw + i] = s / c; sum += s / c; } G = S;
  const mean = sum / G.length, exag = r => mean + (r - mean) * RELIEF, base = exag(mn) - 2; for (let i = 0; i < G.length; i++) G[i] = exag(G[i]) - base;
  const px = (x, z) => { const lat = LAT0 - z / A.KZ, lon = LON0 + x / A.KX; return [(lon * DEG * A.R - A.X0) / A.PX / CELL, (A.Y1 - Math.log(Math.tan(Math.PI / 4 + lat * DEG / 2)) * A.R) / A.PX / CELL]; };
  return { game: r => exag(r) - base, inside: (x, z, m = 2) => { const q = px(x, z), e = m / A.PX / CELL; return q[0] > e && q[1] > e && q[0] < gw - 1 - e && q[1] < gh - 1 - e; },
    at: (x, z) => { const q = px(x, z), i = clamp(Math.floor(q[0]), 0, gw - 2), j = clamp(Math.floor(q[1]), 0, gh - 2), fx = clamp(q[0] - i, 0, 1), fy = clamp(q[1] - j, 0, 1), k = j * gw + i; return fx > fy ? G[k] + (G[k + 1] - G[k]) * fx + (G[k + gw + 1] - G[k + 1]) * fy : G[k] + (G[k + gw + 1] - G[k + gw]) * fx + (G[k + gw] - G[k]) * fy; } };
}
export async function county({ paths = false, load = gameModules() } = {}) {
  const { section, recordFromWidth } = await load('src/world/lanes.js'), { mendPosts } = await load('src/world/posts.js'), D = core(), CL = coreLand(D), tiles = new Map(), E = [], W = new Map(), spikes = [];
  const width = (t, w, ow, mph) => { if (t > 5) return w; const k = t + '|' + w + '|' + ow + '|' + (mph >= 50); let v = W.get(k); if (v === undefined) W.set(k, v = section(recordFromWidth(t, w, ow), t, { town: t >= 2, fast: (mph || 0) >= 50 }).w); return v; };
  for (const f of readdirSync(ROOT + '/assets/world/t')) { const [i, j] = f.split('.')[0].split('_').map(Number), d = JSON.parse(gunzipSync(readFileSync(ROOT + '/assets/world/t/' + f))), h = new Float32Array(HN * HN);
    for (let b = 0; b < HN; b++) for (let a = 1; a < HN; a++) d.h[b * HN + a] += d.h[b * HN + a - 1]; const bad = mendPosts(d.h, HN); if (bad) spikes.push([i + '_' + j, bad]);
    for (let b = 0; b < HN; b++) { for (let a = 0; a < HN; a++) { const v = d.h[b * HN + a], x = i * T + a * HC, z = j * T + b * HC; h[b * HN + a] = CL.inside(x, z) ? CL.at(x, z) : CL.game(v * 0.1); } }
    tiles.set(i + '_' + j, { h, x: (d.x || []).map(e => [e[0], e[1], absPts(e[2], i * T, j * T), e[3]]), n: (d.e || []).length });
    (d.e || []).forEach((e, k) => { if (e[2] > 5 && !paths) return; const p = absPts(e[6], i * T, j * T); E.push({ a: e[0], b: e[1], t: e[2], w: width(e[2], e[3], e[4], e[7]), ow: e[4], n: e[5] >= 0 ? d.names[e[5]] : '', p, L: lenOf(p), mph: e[7], f: e[8] || 0, ti: i, tj: j, k }); }); }
  let lk = '', lt = null; const land = (x, z) => { if (CL.inside(x, z)) return CL.at(x, z); const i = Math.floor(x / T), j = Math.floor(z / T), k = i + '_' + j; if (k !== lk) { lk = k; lt = tiles.get(k); } if (!lt) { let b = null, bd = 1e18; for (const [q, v] of tiles) { const [u, w] = q.split('_').map(Number), d = Math.hypot(Math.max(u * T - x, 0, x - u * T - T), Math.max(w * T - z, 0, z - w * T - T)); if (d < bd) { bd = d; b = [v, u, w]; } } if (bd > 300) return CL.at(x, z); const h = b[0].h, g = Math.round(Math.max(0, Math.min(HN - 1, (x - b[1] * T) / HC))), r = Math.round(Math.max(0, Math.min(HN - 1, (z - b[2] * T) / HC))); return h[r * HN + g]; } /* (past the map's edge: the nearest ground there is) */
    const gx = (x - i * T) / HC, gz = (z - j * T) / HC, a = Math.min(HN - 2, Math.max(0, Math.floor(gx))), b = Math.min(HN - 2, Math.max(0, Math.floor(gz))), fx = gx - a, fy = gz - b, h = lt.h, o = b * HN + a; return fx > fy ? h[o] + (h[o + 1] - h[o]) * fx + (h[o + HN + 1] - h[o + 1]) * fy : h[o] + (h[o + HN + 1] - h[o + HN]) * fx + (h[o + HN] - h[o]) * fy; };
  const json = f => JSON.parse(readFileSync(ROOT + f, 'utf8')), roads = async () => { const { applyLanes, densityOf } = await load('src/world/lanes.js'), { roadFitter } = await load('src/world/roadwidth.js'), { RoadSurface } = await load('src/world/roadsurface.js'), { evenGrades } = await load('src/world/towns/coast/evengrade.js'), { findRoadEnds, bulbRoads } = await load('src/world/roadends.js');
    applyLanes(D, json('/data/roads.json'), { clear: roadFitter(D.buildings).clear, density: densityOf(D.buildings) }); evenGrades(RoadSurface); const MID = json('/data/medians.json'), ends = findRoadEnds(D.roads, D.buildings, D.bounds); return new RoadSurface([...D.roads, ...bulbRoads(ends, D.roads)], D.buildings, { levels: json('/data/roadlevels.json').roads, flush: MID.paint, pave: MID.pave }); };
  return { E, tiles, spikes, land, sea: CL.game(0), core: D, coreLand: CL, load, roads };
}
