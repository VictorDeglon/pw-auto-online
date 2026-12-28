// Road signs beyond stop and speed limits: where they stand (their faces: src/world/streetsheet.js). The map says which turns are banned,
// which stops are all-way, where to yield, where the speed bumps are, which streets are numbered routes (data/roads.json); the rest
// goes by the California MUTCD: KEEP RIGHT at the end of a median, ONE WAY across from a side street on a divided road, DO NOT ENTER
// up a freeway ramp's wrong end, BIKE LANE at the start of one, a yellow warning ahead of a signal on a fast country road.
import { driveLanes } from './lanes.js';
import { arrivalDir } from '../roadnet.js';
import { face, INCH } from './signfaces.js';
import { hash2 } from './signkit.js';
// kit: { D, edges, nodeEdges, NX, edgePos, nearestEdge, ctlAt, noTurn: Map, medians, SIGN, quad(x, y, z, fx, fz, w, h, face, off), post(x, z, h), heightAt, ok(x, z), nearSignal, line(x, z): buffer, bar, fig, inters, junction(n) }
export function placeRoadSigns(K) {
  const { D, edges, nodeEdges, NX, edgePos, nearestEdge, medians, SIGN, quad, post, heightAt, ok, nearSignal, line, bar, fig } = K, n = {}, tally = k => { n[k] = (n[k] || 0) + 1; }, o = { x: 0, z: 0, tx: 0, tz: 0 }, WHT = [0.92, 0.92, 0.9];
  // a sign on the right of traffic running along dir on edge e, s metres from its start; faces: [face, width, height, bottom]
  const right = (e, s, dir, faces, h, k, out = 1.3) => { edgePos(e, s, o); const tx = o.tx * dir, tz = o.tz * dir, x = o.x - tz * (e.w / 2 + out), z = o.z + tx * (e.w / 2 + out); if (!ok(x, z)) return false; const y = heightAt(x, z); for (const [f, w, fh, b] of faces) quad(x, y + b, z, -tx, -tz, w, fh, f); post(x, z, h); tally(k); return true; };
  const way = (e, i) => { const [dx, dz] = arrivalDir(e, i); return [-dx, -dz]; };
  const near = (x, z, r, f) => nearestEdge(x, z, r, e => e.t <= 5 && (!f || f(e)));
  // yield: where the map has one
  for (const [x, z, h] of D.yields || []) { const q = near(x, z, 10); if (!q) continue; const e = edges[q.e], dir = Math.sin(h) * q.tx + Math.cos(h) * q.tz > 0 ? 1 : -1; if (!right(e, q.d, dir, [[SIGN.yield, 0.9, 0.81, 1.9]], 2.75, 'yield')) continue;
    for (const l of e.x ? driveLanes(e.x, e.ow ? 1 : dir) : [{ o: 0, w: 3 }]) for (let u = -l.w / 2 + 0.35; u < l.w / 2 - 0.2; u += 0.65) { const tx = q.tx * dir, tz = q.tz * dir, a = l.o + u; fig(line(q.x, q.z), q.x - tz * a, q.z + tx * a, tx, tz, [[[-0.23, 0], [0.23, 0], [0, -0.75]]], WHT); } } // the row of teeth across the lane
  // the turns signs forbid (at a signal NO U-TURN hangs on the mast arm: src/signals.js)
  for (const [k, mv] of K.noTurn) { const e = edges[k >> 1], b = k & 1, nd = b ? e.b : e.a; if (!e || e.len < 14) continue; const sig = nearSignal(NX[nd * 2], NX[nd * 2 + 1], 32), f = [...new Set(mv)].filter(m => SIGN.no[m] && !(sig && m === 'U')).map((m, i) => [SIGN.no[m], 0.61, 0.61, 1.95 + i * 0.66]); if (f.length) right(e, b ? e.len - 11 : 11, b ? 1 : -1, f, 2.6 + (f.length - 1) * 0.66, 'no turn'); }
  // a median's ends: keep right, over its yellow marker
  const ends = []; for (const m of medians) { if (!m.town || m.link || m.t < 1 || m.t > 2 || m.L.length < 12) continue; const g = m.most; if (g < 1.3) continue; const N = m.L.length / 2;
    for (const k of [0, N - 1]) { if (!(k ? m.b : m.a)) continue; const mx = i => (m.L[i * 2] + m.R[i * 2]) / 2, mz = i => (m.L[i * 2 + 1] + m.R[i * 2 + 1]) / 2, st = k ? -1 : 1; let j = k + st; while (j + st >= 0 && j + st < N && Math.hypot(mx(k) - mx(j), mz(k) - mz(j)) < 4) j += st; /* the way it runs, from 4 m in: its end is round */ let dx = mx(k) - mx(j), dz = mz(k) - mz(j); const l = Math.hypot(dx, dz); if (l < 2) continue; dx /= l; dz /= l; const x = mx(k) - dx * 1.5, z = mz(k) - dz * 1.5; if (ends.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 100) || !ok(x, z)) continue; ends.push([x, z]);
      const y = heightAt(x, z); quad(x, y + 1.35, z, dx, dz, 0.61, 0.76, SIGN.keepRight); quad(x, y + 0.72, z, dx, dz, 0.46, 0.46, SIGN.object); post(x, z, 2.2); tally('keep right'); } }
  for (let i = 0; i < nodeEdges.length; i++) { const es = nodeEdges[i].map(q => edges[q]); if (es.length < 3 || es[0].outer) continue; const x = NX[i * 2], z = NX[i * 2 + 1];
    const inn = es.filter(e => e.ow && e.b === i && e.t >= 1 && e.t <= 3), out = es.filter(e => e.ow && e.a === i && e.t >= 1 && e.t <= 3);
    // a side street that meets one side of a divided road: one way, across from it
    if (inn.length === 1 && out.length === 1 && inn[0].name && inn[0].name === out[0].name) for (const e of es) { if (e.ow || e.t > 5 || e.len < 25) continue; const p = e.pts, a = e.a === i; const [dx, dz] = arrivalDir(e, i); // on across the carriageway
      const q = out[0].pts, fx = q[2] - q[0], fz = q[3] - q[1]; if (fx * -dz + fz * dx < 0.6 * Math.hypot(fx, fz)) continue; // (traffic runs to the right of whoever comes out)
      const w = out[0].w / 2 + (out[0].x && out[0].x.pk ? out[0].x.pk.n * out[0].x.pk.w : 0) + 0.9, sx = x + dx * w, sz = z + dz * w; if (!ok(sx, sz)) continue; const y = heightAt(sx, sz); quad(sx, y + 1.9, sz, -dx, -dz, 0.92, 0.32, SIGN.oneWay); post(sx, sz, 2.25); tally('one way'); }
    // the wrong end of a freeway ramp
    for (const e of es) { if (!e.ow || e.b !== i || !(e.t === 0 || e.ramp) || e.len < 40) continue; const [ex, ez] = way(e, i); if (!es.some(f => f !== e && f.t >= 1 && f.t <= 4 && !f.ramp && !(f.x && f.x.link) && Math.abs(ex * way(f, i)[0] + ez * way(f, i)[1]) < 0.8)) continue; // (at the street it comes out on, not where it joins a freeway)
      for (const sd of [1, -1]) { edgePos(e, e.len - 9 - es.reduce((a, f) => f === e ? a : Math.max(a, f.w / 2), 0), o); const a = (e.w / 2 + 1.2) * sd, sx = o.x - o.tz * a, sz = o.z + o.tx * a; if (!ok(sx, sz)) continue; const y = heightAt(sx, sz); quad(sx, y + 1.7, sz, o.tx, o.tz, 0.76, 0.76, SIGN.dne); post(sx, sz, 2.45); tally('do not enter'); } } }
  // ramp meters: a post each side of the ramp and the line to wait at. They're dark but for the rush hours
  for (const [x, z] of D.meters || []) { const q = near(x, z, 14, e => e.ow && (e.t === 0 || e.ramp)); if (!q) continue; const e = edges[q.e]; let any = false;
    for (const sd of [1, -1]) { const a = (e.w / 2 + 1) * sd, sx = q.x - q.tz * a, sz = q.z + q.tx * a; if (!ok(sx, sz)) continue; const y = heightAt(sx, sz); quad(sx, y + 2.05, sz, -q.tx, -q.tz, 0.36, 0.93, SIGN.meter); quad(sx, y + 1.2, sz, -q.tx, -q.tz, 0.61, 0.76, SIGN.perGreen); post(sx, sz, 3); any = true; }
    if (any) { bar(line(x, z), q.x - q.tx * 2, q.z - q.tz * 2, -q.tz, q.tx, e.w - 1.2, 0.4, 0.081, WHT); tally('ramp meter'); } }
  // speed bumps: the hump's marks and its sign each way
  for (const [x, z, a] of D.bumps || []) { const q = near(x, z, 10); if (!q) continue; const e = edges[q.e], w = e.w - 0.8, tx = Math.cos(a), tz = Math.sin(a), gb = line(x, z); for (let s = -w / 2 + 0.3; s < w / 2 - 0.2; s += 1.1) bar(gb, x - tz * s, z + tx * s, tx, tz, 1.6, 0.35, 0.081, [0.95, 0.8, 0.2]); tally('bump'); for (const dir of e.ow ? [1] : [1, -1]) { const s = q.d - dir * 28; if (s > 8 && s < e.len - 8) right(e, s, dir, [[SIGN.bump, 0.76, 0.76, 1.85]], 2.6, 'bump sign'); } }
  // numbered routes, bike lanes, a signal ahead: along each street in turn, not too close to the last of its kind
  const last = new Map(), far = (k, x, z, d) => { const l = last.get(k) || (last.set(k, []), last.get(k)); if (l.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d)) return false; l.push([x, z]); return true; };
  for (const e of edges) { if (e.outer || !e.x || e.t > 3 || e.len < 50 || e.inI) continue;
    for (const dir of e.ow ? [1] : [1, -1]) { const s = dir > 0 ? 34 : e.len - 34; edgePos(e, s, o); const x = o.x, z = o.z, nd = dir > 0 ? e.a : e.b, hd = Math.round(Math.atan2(o.tx * dir, o.tz * dir) / 0.8);
      if (nodeEdges[nd].length >= 3 && e.route && SIGN.route[e.route] && far(e.route + hd, x, z, e.t === 0 ? 2500 : 1500)) right(e, s, dir, [[SIGN.route[e.route], 0.62, 0.7, 1.95]], 2.65, 'route');
      else if (nodeEdges[nd].length >= 3 && e.x.bikes.some(b => (b.k === 1 || b.k === 2) && b.d === dir) && far('bike' + e.name + hd, x, z, 420)) right(e, s, dir, [[SIGN.bikeLane, 0.61, 0.5, 1.95]], 2.45, 'bike lane');
      const en = dir > 0 ? e.b : e.a; if ((e.mph || 0) >= 45 && e.len > 190 && e.t >= 1 && !(e.town) && nearSignal(NX[en * 2], NX[en * 2 + 1], 25)) right(e, dir > 0 ? e.len - 150 : 150, dir, [[SIGN.signalAhead, 0.92, 0.92, 1.8]], 2.7, 'signal ahead'); } }
  // speed limits: where the map has the sign, where the limit changes on the way, and every kilometre or so on the main roads
  const lim = [], limit = (e, s, dir, mph) => { if (!SIGN.speed.has(mph)) return; edgePos(e, s, o); const x = o.x, z = o.z, hx = o.tx * dir, hz = o.tz * dir; if (lim.some(q => q[4] === mph && q[2] * hx + q[3] * hz > 0.5 && (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[5] ** 2)) return; if (right(e, s, dir, [[SIGN.speed.get(mph), 0.61, 0.76, 1.9]], 2.75, 'speed')) lim.push([x, z, hx, hz, mph, e.t <= 3 ? 900 : 400]); };
  for (const [x, z, h, mph] of D.speeds || []) { const q = near(x, z, 14, e => e.t >= 1 || mph >= 55); if (!q) continue; limit(edges[q.e], q.d, Math.sin(h) * q.tx + Math.cos(h) * q.tz > 0 ? 1 : -1, mph); }
  for (let i = 0; i < nodeEdges.length; i++) { const es = nodeEdges[i].map(q => edges[q]).filter(e => !e.outer && e.x && e.t <= 5); for (const e of es) { if (!e.mph || e.len < 60) continue; const dir = e.a === i ? 1 : -1; if (e.ow && dir < 0) continue; const f = es.find(g => g !== e && g.name && g.name === e.name && (!g.ow || g.b === i)); if (f && f.mph && f.mph !== e.mph) limit(e, dir > 0 ? 28 : e.len - 28, dir, e.mph); } }
  for (const e of edges) if (!e.outer && e.x && e.mph && e.t >= 1 && e.t <= 3 && e.len > 90 && !e.inI) for (const dir of e.ow ? [1] : [1, -1]) limit(e, dir > 0 ? 62 : e.len - 62, dir, e.mph);
  return n;
}
// the green signs where a ramp leaves: where it goes, in the map's own words. edges[i].dest: ['I 15 North', ...]
export function guideSigns(THREE, K) {
  const { edges, nodeEdges, edgePos, heightAt, ok } = K, cells = new Map(), put = [], o = { x: 0, z: 0, tx: 0, tz: 0 };
  for (const e of edges) { if (!e.dest || e.outer || e.len < 20 || !e.ow) continue; const from = nodeEdges[e.a].map(i => edges[i]).filter(f => f !== e && f.b === e.a && f.ow || f !== e && !f.ow); if (from.some(f => f.dest && f.dest.join() === e.dest.join())) continue; // (said already)
    const main = from.filter(f => f.len > 30).sort((a, b) => a.t - b.t || b.w - a.w)[0] || e, s = main === e ? 6 : main.b === e.a ? main.len - Math.min(26, main.len * 0.5) : Math.min(26, main.len * 0.5); edgePos(main, s, o); const d = main === e || main.b === e.a ? 1 : -1, tx = o.tx * d, tz = o.tz * d; let x, z, hit = false; for (const out of [2.6, 3.6, 5]) { x = o.x - tz * (main.w / 2 + out); z = o.z + tx * (main.w / 2 + out); if (ok(x, z)) { hit = true; break; } } if (!hit) continue;
    const key = e.dest.join('|'); if (!cells.has(key)) cells.set(key, { i: cells.size, d: e.dest }); if (!put.some(q => q.key === key && (q.x - x) ** 2 + (q.z - z) ** 2 < 1600)) put.push({ key, x, z, tx, tz, fast: main.t === 0 }); }
  if (!put.length) return null;
  let S = 2048, W = 512, H = 384; if (cells.size > 20) { S = 4096; W = 682; H = 512; } const cols = Math.floor(S / W), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), short = s => s.replace(/\bParkway\b/, 'Pkwy').replace(/\bRoad\b/, 'Rd').replace(/\bDrive\b/, 'Dr').replace(/\bBoulevard\b/, 'Blvd').replace(/\bAvenue\b/, 'Ave');
  for (const l of cells.values()) { const q = {}, to = []; for (const s of l.d) { const m = /^(I|CA|US) (\d+)\s*(?:EXPR\s*)?(.*)$/i.exec(s); if (m && !q.route) { q.route = m[1].toUpperCase() + ' ' + m[2]; if (/^(north|south|east|west)$/i.test(m[3])) q.way = m[3].toUpperCase(); else if (m[3]) to.push(m[3]); } else to.push(short(s)); } q.to = to[0]; q.to2 = to[1]; const f = l.f = face('leave', q), k = Math.min((W - 4) / f.w, (H - 4) / f.h) * INCH, x = (l.i % cols) * W, y = Math.floor(l.i / cols) * H; if (y + H > S) { console.warn('[signs] no room for a guide sign'); break; } g.save(); g.translate(x + 2, y + 2); g.scale(k, k); f.draw(g); g.restore(); l.r = [x + 2, y + 2, f.w / INCH * k, f.h / INCH * k]; }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const kit = K.kit, B = kit.builder();
  for (const q of put) { const { f, r } = cells.get(q.key); if (!r) continue; const k = Math.min(q.fast ? 1 : 0.62, 5.2 / f.w), w = f.w * k, h = f.h * k, y = heightAt(q.x, q.z) + 2.1; // (letters of 16 in beside a freeway, 10 in beside a street)
    const s = B.sign({ x: q.x - q.tz * w / 2, y, z: q.z + q.tx * w / 2, fx: -q.tx, fz: -q.tz, w, h, seed: hash2(q.x, q.z, 3), age: 0.1 + 0.62 * hash2(q.x, q.z, 1), cls: 0, bolts: 3, off: 0.07 }); s.face(r, S, 'cutout'); s.rim('sharp', 0.006); // its near post stands at (x, z), the board runs out from the road
    for (const u of [w * 0.2, w * 0.8]) K.post(q.x - q.tz * u, q.z + q.tx * u, 2.05 + h); }
  const G = kit.geometry(B), mesh = new THREE.Mesh(G, kit.make(tex, false)); mesh.name = 'guide-signs'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.count = put.length; return mesh;
}
// STOP on the asphalt before a limit line, 2.4 m tall letters read by whoever drives over them: [right, ahead] polygons
const seg = (x0, y0, x1, y1, w = 0.11) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = -(y1 - y0) / l * w / 2, b = (x1 - x0) / l * w / 2, k = Math.abs(y1 - y0) < 0.01 ? 2 : 1; return [[x0 + a, y0 + b * k], [x1 + a, y1 + b * k], [x1 - a, y1 - b * k], [x0 - a, y0 - b * k]]; };
export const STOP_LEGEND = (() => { const o = [], w = 0.4, h = 2.4, L = [[[0, 0.11, w, 0.11], [w, 0, w, 1.2], [0, 1.2, w, 1.2], [0, 1.2, 0, h], [0, 2.29, w, 2.29]], [[0, 2.29, w, 2.29], [w / 2, 0, w / 2, h]], [[0, 0, 0, h], [w, 0, w, h], [0, 0.11, w, 0.11], [0, 2.29, w, 2.29]], [[0, 0, 0, h], [0, 2.29, w, 2.29], [w, 1.1, w, h], [0, 1.2, w, 1.2]]]; L.forEach((q, i) => { const x = -1.02 + i * 0.55; for (const [a, b, c, d] of q) o.push(seg(x + a, b, x + c, d)); }); return o; })();
