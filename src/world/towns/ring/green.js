// What a landscaper puts round a building: beds of bark with a mow curb, a hedge against the wall, something low in front of it, flax and agave where the eye goes, and the
// gaps where plants died and nobody came. The leaves are the photographed clippings of assets/nature (sprig_*.webp: CREDITS.md), all in one picture, so everything
// green round a whole cell of buildings is one draw.
//   bedsOf(H, o) -> [{ e, u0, u1, z0, z1, kind, dry }]     where its beds are (no heights asked: the town's `clear` needs them before the ground is in)
//   drawBeds(Y, H, beds, r)                                bark, curb, plants
//   leaf(Y, kind, x, y, z, h, r)                           one plant h metres high, its foot at (x, y, z) in the yard's metres
//   leafMaterial(C)                                        kit.js hands it out as N.leaf
import { ALONG } from './beddata.js';
import { lin, tone, rng, pick } from './kit.js';

// ---------------------------------------------------------------- the picture: eight sheets of clippings, and a strip of blades drawn here
const SHEET = ['boxwood', 'oleander', 'rosemary', 'coyote', 'monkeyflower', 'whitesage', 'buckwheat', 'chamise'], AW = 2048, AH = 1280, STRIP = 256; // (each sheet 4 x 2 clippings at 128 x 256)
const BLADE = { flax: [0, 96], bronze: [96, 96], agave: [192, 160], lily: [352, 64], straw: [416, 64], white: [480, 32] };
function drawStrip(c) { // every blade upright, its tip at the top; streaks along it, a pale edge
  const r = rng(515), B = (k, f) => { const [x, w] = BLADE[k]; c.save(); c.translate(x, AH - STRIP); f(w, STRIP); c.restore(); }, shape = (w, h, belly) => { c.beginPath(); c.moveTo(w * 0.2, h); c.quadraticCurveTo(w * belly, h * 0.55, w * 0.5, 1); c.quadraticCurveTo(w * (1 - belly), h * 0.55, w * 0.8, h); c.closePath(); };
  const blade = (k, cols, belly, edge) => B(k, (w, h) => { shape(w, h, belly); c.save(); c.clip(); c.fillStyle = cols[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < w * 1.6; i++) { c.fillStyle = cols[1 + (r() * (cols.length - 1) | 0)]; c.globalAlpha = 0.15 + r() * 0.4; c.fillRect(r() * w, r() * h * 0.5, 1 + r() * 2.5, h); } c.globalAlpha = 1; const g = c.createLinearGradient(0, 0, 0, h * 0.3); g.addColorStop(0, 'rgba(120,92,48,.75)'); g.addColorStop(1, 'rgba(120,92,48,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h * 0.3); c.restore(); shape(w, h, belly); c.strokeStyle = edge; c.lineWidth = 3; c.stroke(); });
  blade('flax', ['#5b6b38', '#7f8d4d', '#3f4d28', '#a3a765'], -0.02, 'rgba(196,192,120,.7)'); blade('bronze', ['#5a2f2c', '#7a4038', '#3a1f22', '#94604a'], -0.02, 'rgba(150,92,70,.7)'); blade('agave', ['#7d9488', '#93a99b', '#647c72', '#a9bbab'], -0.16, 'rgba(206,204,160,.8)'); blade('lily', ['#4f7a2c', '#6b953c', '#3a5d20'], 0.1, 'rgba(120,160,70,.4)'); blade('straw', ['#b59a62', '#cdb47c', '#8f7646'], 0.22, 'rgba(210,186,130,.3)');
  B('white', (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); });
}
const cell = (sheet, i) => { const s = SHEET.indexOf(sheet), x = (s % 4) * 512 + (i % 4) * 128, y = (s >> 2) * 512 + (i >> 2 & 1) * 256; return [(x + 1.5) / AW, 1 - (y + 254.5) / AH, (x + 126.5) / AW, 1 - (y + 1.5) / AH]; }, bladeCell = k => { const [x, w] = BLADE[k]; return [(x + 1) / AW, 1.5 / AH, (x + w - 1) / AW, (STRIP - 1.5) / AH]; };

const cache = new WeakMap(); export const leafLoads = []; // (a viewer waits for these)
export function leafMaterial(C) {
  const { THREE, K } = C; let q = cache.get(K); if (q) return q.m; const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const c = cv.getContext('2d'); c.clearRect(0, 0, AW, AH); drawStrip(c);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const U = { uSway: { value: 0 } };
  const L = new THREE.ImageLoader(); SHEET.forEach((n, i) => leafLoads.push(new Promise(ok => L.load(`assets/nature/sprig_${n}.webp`, im => { c.drawImage(im, (i % 4) * 512, (i >> 2) * 512, 512, 512); t.needsUpdate = true; ok(); }, undefined, () => ok()))));
  const m = new THREE.MeshStandardMaterial({ map: t, color: new THREE.Color(2, 2, 2), vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }); m.name = 'ring:leaf'; m.userData = { tile: 1, patina: false };
  m.onBeforeCompile = sh => { sh.uniforms.uSway = U.uSway;
    // how far up its card a corner is: the foot stands still and lies in the shade of the rest
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway; varying float vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float v = uv.y, a = 0.2, b = 0.4; float q = v < a ? v / a : fract((v - a) / b); vUp = v < a ? smoothstep(0.0, 1.0, q) : q * q * (3.0 - 2.0 * q); vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; float g = sin(uSway * 1.3 + w.x * 0.21 + w.z * 0.17) * 0.6 + sin(uSway * 3.1 + w.x * 1.7 - w.z * 1.3) * 0.4; transformed.xz += vec2(0.018, 0.012) * g * vUp; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <map_fragment>', `vec4 lt = texture2D(map, vMapUv); { vec2 s = vMapUv * vec2(${AW}.0, ${AH}.0), dx = dFdx(s), dy = dFdy(s); float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); lt.a *= 1.0 + 0.28 * lod; } diffuseColor *= vec4(lt.rgb, min(1.0, lt.a));`) // (smaller copies of a leaf picture thin out: held up, or a hedge goes bald ten metres off)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.34, 1.08, vUp);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);') // both faces of a leaf card take the light of the whole bush
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse *= 1.0 + 0.35 * vUp;'); };
  m.customProgramCacheKey = () => 'ring-leaf'; cache.set(K, { m, U }); return m;
}
export const swayOf = C => { leafMaterial(C); return cache.get(C.K).U.uSway; };

// ---------------------------------------------------------------- plants. n cards; wide: a card's width by its height; lean: how far the outer ones tip (radians); foot: how far from the middle they stand, by height
const PLANT = {
  box: { s: 'boxwood', n: 11, wide: 0.62, lean: 0.42, foot: 0.34, k: [0.62, 0.72, 0.5] }, hedge: { s: 'boxwood', n: 14, wide: 0.66, lean: 0.24, foot: 0.42, k: [0.5, 0.62, 0.42], flat: true }, oleander: { s: 'oleander', n: 15, wide: 0.52, lean: 0.5, foot: 0.2, k: [0.8, 0.85, 0.7] }, rosemary: { s: 'rosemary', n: 12, wide: 0.7, lean: 0.95, foot: 0.3, k: [0.8, 0.86, 0.84] },
  coyote: { s: 'coyote', n: 12, wide: 0.8, lean: 1.12, foot: 0.4, k: [0.85, 0.9, 0.7] }, monkey: { s: 'monkeyflower', n: 10, wide: 0.6, lean: 0.6, foot: 0.24, k: [1, 1, 1] }, sage: { s: 'whitesage', n: 9, wide: 0.6, lean: 0.7, foot: 0.24, k: [0.72, 0.74, 0.66] }, buckwheat: { s: 'buckwheat', n: 11, wide: 0.7, lean: 0.85, foot: 0.3, k: [0.9, 0.86, 0.72] }, dead: { s: 'chamise', n: 7, wide: 0.6, lean: 0.8, foot: 0.24, k: [0.7, 0.52, 0.36] },
  flax: { b: 'flax', n: 19, w: 0.065, lean: 0.75, bend: 0.5 }, bronze: { b: 'bronze', n: 19, w: 0.065, lean: 0.75, bend: 0.5 }, agave: { b: 'agave', n: 17, w: 0.2, lean: 1.05, bend: -0.12 }, lily: { b: 'lily', n: 22, w: 0.035, lean: 0.7, bend: 0.9 }, fire: { b: 'straw', n: 46, w: 0.016, lean: 0.5, bend: -0.25, k: [1.25, 0.72, 0.34] }, grass: { b: 'straw', n: 26, w: 0.02, lean: 0.6, bend: 0.8 },
};
export function leaf(Y, kind, x, y, z, h, r) {
  const D = PLANT[kind], v = 0.82 + r() * 0.34, warm = (r() - 0.5) * 0.14, col = (D.k || [1, 1, 1]).map((q, i) => q * v * (1 + warm * [1, 0.2, -1][i]) * 1.15), a0 = r() * 6.28;
  for (let i = 0; i < D.n; i++) { const f = (i + 0.5) / D.n, a = a0 + i * 2.39996 + (r() - 0.5) * 0.5, c = Math.cos(a), s = Math.sin(a);
    if (D.s) { const t = D.lean * (0.25 + 0.75 * f) * (0.8 + r() * 0.4), L = h * (D.flat ? 0.94 + r() * 0.12 : 1.08 - 0.3 * f * r()), w = L * D.wide * (0.85 + r() * 0.3) / 2, q = h * D.foot * Math.sqrt(f), bx = x + c * q, bz = z + s * q, st = Math.sin(t), ct = Math.cos(t), tx = bx + c * L * st, ty = y + L * ct, tz = bz + s * L * st, [u0, v0, u1, v1] = cell(D.s, r() * 8 | 0), g = r() < 0.5, U0 = g ? u1 : u0, U1 = g ? u0 : u1, n = [c * (0.35 + 0.5 * f), 0.75, s * (0.35 + 0.5 * f)], l = Math.hypot(...n), k = 0.78 + 0.3 * f;
      Y.B.quad('acoustic', [bx + s * w, y - 0.02, bz - c * w], [bx - s * w, y - 0.02, bz + c * w], [tx - s * w, ty, tz + c * w], [tx + s * w, ty, tz - c * w], n.map(e => e / l), [U0, v0, U1, v0, U1, v1, U0, v1].map(e => e * TILE), col.map(e => e * k)); }
    else { const t0 = D.lean * Math.sqrt(f) * (0.8 + r() * 0.4), L = h * (0.72 + 0.4 * r()), w = L * D.w * (0.8 + r() * 0.4) / 2, [u0, v0, u1, v1] = bladeCell(D.b), N = 3; let px = x + c * h * 0.03, py = y - 0.02, pz = z + s * h * 0.03, t = t0 * 0.6;
      for (let j = 0; j < N; j++) { const l = L / N, nx = px + c * Math.sin(t) * l, ny = py + Math.cos(t) * l, nz = pz + s * Math.sin(t) * l, q0 = v0 + (v1 - v0) * j / N, q1 = v0 + (v1 - v0) * (j + 1) / N, n = [-c * Math.cos(t) * 0.6, Math.max(0.35, Math.sin(t)), -s * Math.cos(t) * 0.6], m = Math.hypot(...n); Y.B.quad('acoustic', [px + s * w, py, pz - c * w], [px - s * w, py, pz + c * w], [nx - s * w, ny, nz + c * w], [nx + s * w, ny, nz - c * w], n.map(e => e / m), [u0, q0, u1, q0, u1, q1, u0, q1].map(e => e * TILE), col); px = nx; py = ny; pz = nz; t += D.bend * (0.7 + r() * 0.6) / N * (1 + j * 0.5); } } }
}
// a climber on a wall that faces +z here, between x0..x1 and y0..y1: sprays that lie on it, thick low down, ragged at the top
export function vine(Y, x0, x1, y0, y1, r, n = Math.round((x1 - x0) * (y1 - y0) * 14), sheet = 'boxwood') {
  for (let i = 0; i < n; i++) { const v = r() ** 1.5, x = x0 + r() * (x1 - x0), y = y0 + v * (y1 - y0) * (0.66 + 0.34 * Math.sin(x * 2.1)), L = 0.36 + r() * 0.3, w = L * 0.36, a = (r() - 0.5) * 2.2, dx = Math.sin(a), dy = Math.cos(a), z = 0.03 + r() * 0.05, out = L * (0.2 + r() * 0.35), [u0, v0, u1, v1] = cell(sheet, r() * 8 | 0), k = (0.62 + 0.5 * r()) * (0.75 + 0.3 * v), sl = (r() - 0.5) * 0.7;
    Y.B.quad('acoustic', [x - dy * w, y + dx * w, z], [x + dy * w, y - dx * w, z], [x + dy * w + dx * L, y - dx * w + dy * L, z + out], [x - dy * w + dx * L, y + dx * w + dy * L, z + out], [sl, 0.45, 0.85], [u0, v0, u1, v0, u1, v1, u0, v1].map(e => e * TILE), [0.62 * k, 0.8 * k, 0.5 * k]); }
}
// a pot's or a planter's filling: something tall in the middle, something that spills over the rim
const TALL = ['flax', 'bronze', 'agave', 'box', 'lily', 'grass'], SPILL = ['rosemary', 'monkey', 'lily', null];
export function potted(Y, y, R, r) { const t = pick(r, TALL), s = pick(r, SPILL), h = R * (t === 'agave' ? 1.5 : t === 'box' ? 1.9 : 2.5) * (0.85 + r() * 0.3); if (r() < 0.07) { leaf(Y, 'dead', 0, y, 0, R * 1.6, r); return; } leaf(Y, t, 0, y, 0, h, r); if (s && t !== 'agave') for (let i = 0, a = r() * 6; i < 4; i++, a += 1.57) leaf(Y, s, Math.cos(a) * R * 0.62, y - 0.02, Math.sin(a) * R * 0.62, R * 0.7, r); }
export function trough(Y, y, w, d, r) { const k = pick(r, ['box', 'rosemary', 'lily', 'monkey']), t = pick(r, ['flax', 'agave', 'grass', 'bronze']); for (let x = -w + 0.25; x < w - 0.15; x += 0.5) for (let z = -d + 0.22; z < d - 0.1; z += 0.5) if (r() > 0.1) leaf(Y, k, x + (r() - 0.5) * 0.16, y, z + (r() - 0.5) * 0.16, 0.42 + r() * 0.16, r); for (let x = -w + 0.8; x < w - 0.4; x += 1.7 + r()) leaf(Y, t, x, y + 0.02, (r() - 0.5) * d * 0.5, 0.85, r); }
const TILE = 0.6; // (what the kit divides acoustic's metres by)

// ---------------------------------------------------------------- where the beds are
// o.front, o.side, o.back: how much of such a wall has one (0..1); o.lot(e): metres to the car park it looks over, 0 for none; o.skip(e)
// where the aerial photo tells what lies along a wall (beddata.js), that decides: green a bed, earth a dry one, paving none
export function bedsOf(H, o = {}) {
  const A = ALONG[H.id]; if (A !== undefined && !o.free) return A ? along(H, A.split(','), o) : [];
  const out = [], r = rng(H.id * 131 + 5), F = o.front ?? 1, S = o.side ?? 0.7, K = o.back ?? 0.35, theme = r();
  for (const e of H.E) { if (e.L < 6 || H.docks.has(e.i) || o.skip && o.skip(e)) continue; const front = e === H.front, side = e === H.front.next || e === H.front.prev, d = front ? 1.9 + r() * 0.9 : 1.3 + r() * 0.8, want = front ? F : side ? S : K; if (r() > want) continue;
    const doors = front ? [[e.L / 2 - 3.2, e.L / 2 + 3.2], [-1, e.v0 === 1 ? Math.min(e.L * 0.45, 8.4) : 0.4], [e.v1 === 1 ? e.L - Math.min(e.L * 0.45, 8.4) : e.L - 0.4, e.L + 1]] : [[e.L * 0.28 - 1.4, e.L * 0.28 + 1.4]]; let u = 0.5; const cuts = [...doors, ...(o.gaps ? o.gaps(e) : [])].sort((a, b) => a[0] - b[0]);
    const add = (a, b) => { if (b - a < 2.2) return; for (let n = Math.max(1, Math.round((b - a) / 26)), i = 0; i < n; i++) { const w = (b - a) / n; if (!front && r() < 0.18) continue; out.push({ e, u0: a + i * w + (i ? 0.4 : 0), u1: a + (i + 1) * w - (i < n - 1 ? 0.4 : 0), z0: 0.12, z1: d, kind: front ? 'show' : side ? 'hedge' : 'screen', theme, dry: r() < (front ? 0.06 : 0.24) }); } };
    for (const [a, b] of cuts) { if (a > u) add(u, Math.min(a, e.L - 0.5)); u = Math.max(u, b); } if (u < e.L - 0.5) add(u, e.L - 0.5); }
  return out;
}
function along(H, W, o) {
  const out = [], r = rng(H.id * 131 + 5), theme = r();
  for (const e of H.E) { const w = W[e.i] || '', m = w.length; if (!m || e.L < 3.5 || H.docks.has(e.i) || o.skip && o.skip(e) || o.front === 0 && e === H.front) continue; const front = e === H.front, side = e === H.front.next || e === H.front.prev, c = e.L / m, gap = front ? [e.L / 2 - 2.6, e.L / 2 + 2.6] : e.L > 14 ? [e.L * 0.28 - 1.3, e.L * 0.28 + 1.3] : null; // (its door)
    for (let i = 0; i < m;) { let j = i; while (j < m && w[j] !== '0') j++; if (j === i) { i++; continue; } const g = w.slice(i, j), deep = (g.match(/2/g) || []).length > g.length / 2, dry = (g.match(/3/g) || []).length > g.length / 2, d = (deep ? 2.1 : 1.35) + r() * 0.8, ends = [i ? i * c : 0.45, j < m ? j * c : e.L - 0.45]; i = j;
      const add = (a, b) => { if (b - a < 1.8) return; for (let n = Math.max(1, Math.round((b - a) / 24)), k = 0; k < n; k++) { const q = (b - a) / n; if (r() < (dry ? 0.3 : 0.05)) continue; out.push({ e, u0: a + k * q + (k ? 0.35 : 0), u1: a + (k + 1) * q - (k < n - 1 ? 0.35 : 0), z0: 0.12, z1: d, kind: front || deep && r() < 0.5 ? 'show' : side || deep ? 'hedge' : r() < 0.5 ? 'hedge' : 'screen', theme: (theme + (k + e.i) * 0.137) % 1, dry: dry || r() < 0.08 }); } };
      if (gap && gap[0] < ends[1] && gap[1] > ends[0]) { add(ends[0], gap[0]); add(gap[1], ends[1]); } else add(...ends); } }
  return out;
}
export const bedPoly = b => [...b.e.at(b.u0, b.z0), ...b.e.at(b.u1, b.z0), ...b.e.at(b.u1, b.z1 + 0.12), ...b.e.at(b.u0, b.z1 + 0.12)];

// ---------------------------------------------------------------- and what stands in them
const BACK = ['box', 'hedge', 'oleander', 'hedge'], LOW = ['rosemary', 'lily', 'coyote', 'monkey', 'buckwheat'], EYE = ['flax', 'bronze', 'agave', 'agave', 'grass'];
export function drawBeds(Y, H, beds, r) {
  const { C } = Y, G = C.heightAt; let n = 0;
  for (const b of beds) { const { e, u0, u1, z0, z1 } = b, P = (u, z) => { const [x, y] = e.at(u, z); return [x - C.x, G(x, y), y - C.z]; }, m = Math.max(1, Math.round((u1 - u0) / 2.6)); let hi = -1e9, lo = 1e9; for (let i = 0; i <= m; i++) { const y = P(u0 + (u1 - u0) * i / m, (z0 + z1) / 2)[1]; hi = Math.max(hi, y); lo = Math.min(lo, y); } if (hi > H.FL + 1.3 || lo < H.FL - 2.2) continue;
    // bark, mounded a little in the middle and thrown over the edge in places; then the curb in short lengths that have moved
    const bark = tone(0x5a4231, 0.8 + r() * 0.4), rows = [z0, (z0 + z1) / 2, z1], rise = [0.05, 0.13, 0.04]; for (let i = 0; i < m; i++) { const a = u0 + (u1 - u0) * i / m, c = u0 + (u1 - u0) * (i + 1) / m; for (let j = 0; j < 2; j++) { const q = [P(a, rows[j + 1]), P(c, rows[j + 1]), P(c, rows[j]), P(a, rows[j])]; q[0][1] += rise[j + 1]; q[1][1] += rise[j + 1]; q[2][1] += rise[j]; q[3][1] += rise[j]; Y.B.sheet('gravel', ...q, tone(bark, 0.88 + r() * 0.24), [a, rows[j + 1], c, rows[j + 1], c, rows[j], a, rows[j]]); } }
    const curb = tone(0xb9b4a8, 0.86 + r() * 0.2), edge = [[u0, z0, u0, z1], [u1, z0, u1, z1]]; for (let i = 0, k = Math.max(1, Math.round((u1 - u0) / 1.8)); i < k; i++) edge.push([u0 + (u1 - u0) * i / k, z1, u0 + (u1 - u0) * (i + 1) / k, z1]);
    for (const [a, c, d, f] of edge) { const p = P(a, c), q = P(d, f), j = () => (r() - 0.5) * 0.014; Y.B.rod('concrete', [p[0], p[1] + 0.02 + j(), p[2]], [q[0], q[1] + 0.02 + j(), q[2]], 0.075, tone(curb, 0.94 + r() * 0.1), 6); }
    // the rows: tall at the wall, low before it, one to look at every few metres. A run is one kind; a few died
    const back = b.kind === 'screen' ? 'oleander' : BACK[(b.theme * 97 | 0) % 4], low = LOW[(b.theme * 53 + (b.kind === 'show' ? 0 : 1) | 0) % 5], eye = EYE[(b.theme * 31 | 0) % 5], hh = back === 'oleander' ? (b.kind === 'screen' ? 1.9 : 1.3) : 0.75 + b.theme * 0.35, put = (k, u, z, h) => { const p = P(u, z); leaf(Y, k, p[0], p[1] + 0.06, p[2], h, r); n++; }, gone = b.dry ? 0.34 : 0.07;
    const st = back === 'oleander' ? 1.15 : 0.66; for (let u = u0 + 0.35; u < u1 - 0.2; u += st * (0.88 + r() * 0.24)) if (r() > gone) put(b.dry && r() < 0.2 ? 'dead' : back, u, z0 + 0.42 + (r() - 0.5) * 0.12, hh * (0.86 + r() * 0.26)); else if (r() < 0.3) put('grass', u, z0 + 0.4, 0.3 + r() * 0.25);
    if (b.kind === 'screen') continue; if (z1 - z0 > 1.25) for (let u = u0 + 0.3; u < u1 - 0.2; u += (low === 'coyote' || low === 'rosemary' ? 0.95 : 0.62) * (0.85 + r() * 0.3)) if (r() > gone * 1.4) put(low, u, z1 - 0.38 - r() * 0.22, (low === 'coyote' ? 0.34 : low === 'lily' ? 0.42 : 0.4) * (0.8 + r() * 0.4));
    if (z1 - z0 > 1.5) for (let u = u0 + 1.1 + r() * 2; u < u1 - 0.8; u += 3.4 + r() * 4.2) put(eye, u, z0 + 1.02 + r() * 0.25, (eye === 'agave' ? 0.62 : eye === 'grass' ? 0.7 : 1.0) * (0.8 + r() * 0.4)); }
  return n;
}
