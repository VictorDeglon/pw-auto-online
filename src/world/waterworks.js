// The water works in the hills above the school, by the lake road: two big steel tanks on their graded shelf, two small
// ones, the sunken reservoir under its tan floating cover, the treatment basins side by side with rails along their walls,
// and chain link round the lot. Placed from the aerial photo (USGS NAIP, public domain); what stops you is what's drawn.
//   buildWaterworks({ THREE, scene, groundAt, addPoly, onRoad, merge }) -> { at, meshes, update(x, z) }   (drawn within 1,500 m)
//   merge: BufferGeometryUtils.mergeGeometries
export const TANKS = [[1842, -5093, 14.2, 9.8], [1868.5, -5077, 11, 9.2], [1767.2, -5191, 5.6, 5.8], [1771, -5171, 5.6, 5.8]]; // x, z, radius, height
const BASIN = { x: 1750.5, z: -5112, rot: 0.166, w: 27, l: 72, lanes: 4, top: 1.25 };
const COVER = { x: 1631, z: -5153, rot: 0.115, w: 52, l: 128, r: 12 };
const FENCE = [[1584, -5231], [1583, -5150], [1597, -5066], [1640, -5063], [1708, -5043], [1775, -5036], [1792, -5058], [1793, -5140], [1788, -5228], [1700, -5233], [1584, -5231]];
const TANK_FENCE = [[1822, -5120], [1822, -5058], [1888, -5056], [1890, -5100], [1866, -5120], [1822, -5120]];
const h1 = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export function buildWaterworks({ THREE, scene, groundAt, addPoly, onRoad, merge }) {
  const tex = (w, h, draw, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // welded plate: courses and staggered vertical seams, chalked paint, rust run down from the roof's edge and the seams
  const plate = tex(1024, 512, (g, w, h) => {
    g.fillStyle = '#d3cdbb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = h1(i) * w, y = h1(i + 500) * h, r = 20 + h1(i + 900) * 90; const q = g.createRadialGradient(x, y, 0, x, y, r), d = h1(i + 77) < 0.5; q.addColorStop(0, d ? 'rgba(120,112,92,0.07)' : 'rgba(250,247,236,0.08)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let k = 1; k < 4; k++) { const y = h * k / 4; g.fillStyle = 'rgba(88,80,64,0.42)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,252,240,0.35)'; g.fillRect(0, y + 2, w, 1.5); }
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { const x = (j + (k & 1 ? 0.5 : 0.1)) * w / 4; g.fillStyle = 'rgba(88,80,64,0.34)'; g.fillRect(x, h * k / 4, 2, h / 4); g.fillStyle = 'rgba(255,252,240,0.25)'; g.fillRect(x + 2, h * k / 4, 1, h / 4); }
    for (let i = 0; i < 46; i++) { const x = h1(i + 30) * w, top = h1(i + 61) < 0.7 ? 0 : h * Math.floor(1 + h1(i + 12) * 3) / 4, l = (0.12 + h1(i + 44) ** 2 * 0.6) * h, wd = 1.5 + h1(i + 91) * 5; const q = g.createLinearGradient(0, top, 0, top + l); q.addColorStop(0, `rgba(122,66,30,${0.12 + h1(i + 7) * 0.24})`); q.addColorStop(1, 'rgba(122,66,30,0)'); g.fillStyle = q; g.fillRect(x, top, wd, l); }
    const q = g.createLinearGradient(0, h * 0.86, 0, h); q.addColorStop(0, 'rgba(120,92,60,0)'); q.addColorStop(1, 'rgba(120,92,60,0.42)'); g.fillStyle = q; g.fillRect(0, h * 0.86, w, h * 0.14); }); // the splash of dirt at its foot
  const conc = tex(512, 512, (g, w, h) => { g.fillStyle = '#b3aea2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const v = h1(i + 3); g.fillStyle = v < 0.5 ? `rgba(70,66,58,${0.05 + v * 0.12})` : `rgba(240,236,224,${(v - 0.5) * 0.2})`; g.fillRect(h1(i) * w, h1(i + 9000) * h, 1 + v * 2.4, 1 + v * 2.4); }
    for (let i = 0; i < 34; i++) { const x = h1(i + 200) * w, y = h1(i + 260) * h, r = 60 + h1(i + 300) * 110, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, h1(i + 9) < 0.5 ? 'rgba(74,68,54,0.05)' : 'rgba(236,230,214,0.06)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (x + a + r > 0 && x + a - r < w && y + b + r > 0 && y + b - r < h) { g.save(); g.translate(a, b); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } } // faint, and it tiles
    for (let i = 0; i < 44; i++) { const x = h1(i + 400) * w, y = Math.floor(h1(i + 430) * 2) * h / 2, l = (0.1 + h1(i + 460) * 0.34) * h, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(58,52,42,${0.1 + h1(i + 480) * 0.16})`); q.addColorStop(1, 'rgba(58,52,42,0)'); g.fillStyle = q; g.fillRect(x, y, 1.5 + h1(i + 490) * 6, l); } // water stains down from each pour
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const x = (a + 0.5) * w / 4, y = (b + 0.5) * h / 4; g.fillStyle = 'rgba(52,48,42,0.55)'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.fillStyle = 'rgba(240,236,224,0.35)'; g.fillRect(x - 2, y + 2.6, 4, 1); } // the form ties' holes
    g.strokeStyle = 'rgba(60,56,48,0.4)'; g.lineWidth = 1.2; for (const k of [0, 0.5]) { g.beginPath(); g.moveTo(k * w, 0); g.lineTo(k * w, h); g.moveTo(0, k * h); g.lineTo(w, k * h); g.stroke(); } });
  const sheet = tex(512, 512, (g, w, h) => { g.fillStyle = '#bfae8d'; g.fillRect(0, 0, w, h); // the cover: welded strips of tan rubber, dust pooled where water stood
    for (let i = 0; i < 90; i++) { const x = h1(i + 1) * w, y = h1(i + 50) * h, r = 20 + h1(i + 80) * 110, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, h1(i + 3) < 0.55 ? 'rgba(106,88,62,0.14)' : 'rgba(228,214,184,0.14)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(92,78,56,0.5)'; g.fillRect(k * w / 4, 0, 3, h); g.fillStyle = 'rgba(236,224,196,0.4)'; g.fillRect(k * w / 4 + 3, 0, 2, h); } g.fillStyle = 'rgba(92,78,56,0.3)'; g.fillRect(0, h * 0.4, w, 2); });
  const link = tex(64, 64, g => { g.strokeStyle = 'rgba(196,200,204,1)'; g.lineWidth = 1.7; for (let k = -64; k <= 64; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); } });
  const std = o => new THREE.MeshStandardMaterial(o), MAT = {
    plate: std({ map: plate, roughness: 0.62, metalness: 0.1 }), conc: std({ map: conc, roughness: 0.94 }), sheet: std({ map: sheet, roughness: 0.78 }), steel: std({ color: 0x9aa0a5, roughness: 0.45, metalness: 0.7 }),
    water: std({ color: 0x24463c, roughness: 0.16, metalness: 0, envMapIntensity: 0.6 }), link: std({ map: link, color: 0xb8bcc0, roughness: 0.5, metalness: 0.6, transparent: true, depthWrite: false, alphaTest: 0.02, side: THREE.DoubleSide }) };
  const parts = Object.fromEntries(Object.keys(MAT).map(k => [k, []])), V = new THREE.Vector3();
  const put = (k, g) => { parts[k].push(g.index ? g.toNonIndexed() : g); return g; };
  const scaleUV = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
  const block = (k, x, y0, y1, z, w, l, rot, s = 4) => { // an upright box, its texture in metres
    const g = new THREE.BoxGeometry(w, y1 - y0, l), n = g.attributes.normal, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / s, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / s);
    return put(k, g.rotateY(rot).translate(x, (y0 + y1) / 2, z)); };
  const rod = (a, b, r = 0.024, n = 5) => { V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = V.length(), g = new THREE.CylinderGeometry(r, r, L, n, 1, true), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.normalize()); return put('steel', g.applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)); };
  const ring = (x, z, r, n = 18) => { const o = []; for (let i = 0; i < n; i++) o.push(x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r); return o; };
  const frame = o => { const c = Math.cos(o.rot), s = Math.sin(o.rot); return (u, v) => [o.x + u * c + v * s, o.z - u * s + v * c]; };

  // ---- the tanks
  for (const [x, z, r, h] of TANKS) {
    let lo = 1e9, hi = -1e9; for (const [px, pz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a * r, z + b * r])) { const y = groundAt(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const y0 = hi + 0.22, n = r > 8 ? 56 : 32, reps = Math.max(2, Math.round(2 * Math.PI * r / 22));
    put('conc', scaleUV(new THREE.CylinderGeometry(r + 0.7, r + 0.7, y0 - lo + 0.6, n), reps * 4, 0.3).translate(x, (y0 + lo - 0.6) / 2, z)); // the ring wall it stands on
    put('plate', scaleUV(new THREE.CylinderGeometry(r, r, h, n, 1, true), reps, 1).translate(x, y0 + h / 2, z));
    put('plate', scaleUV(new THREE.ConeGeometry(r + 0.16, r * 0.085, n), 3, 0.2).translate(x, y0 + h + r * 0.0425 + 0.1, z)); // a low cone, its lip over the shell
    put('plate', scaleUV(new THREE.CylinderGeometry(r + 0.16, r + 0.16, 0.2, n, 1, true), reps, 0.05).translate(x, y0 + h, z));
    put('steel', new THREE.CylinderGeometry(0.34, 0.34, 0.5, 12).translate(x, y0 + h + r * 0.085 + 0.3, z)); put('steel', new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12).translate(x, y0 + h + r * 0.085 + 0.6, z)); // the vent
    const a0 = -2.2, P = (rr, y, a = a0) => [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr], da = 0.23 / r, top = y0 + h + 1.05; // the ladder, its safety hoops, and rails round the hatch
    for (const s of [-1, 1]) rod(P(r + 0.2, y0 + 0.3, a0 + s * da), P(r + 0.2, top, a0 + s * da), 0.028); for (let y = y0 + 0.6; y < y0 + h; y += 0.3) rod(P(r + 0.2, y, a0 - da), P(r + 0.2, y, a0 + da), 0.014, 4);
    for (let y = y0 + 2.4; y < y0 + h + 0.8; y += 1.1) put('steel', new THREE.TorusGeometry(0.36, 0.018, 4, 14).rotateX(Math.PI / 2).translate(...P(r + 0.52, y)));
    for (let i = 0; i < 4; i++) { const b = (i - 1.5) * 0.42 / r * 3; rod(P(r - 0.35, y0 + h, a0 + b), P(r - 0.35, top, a0 + b)); if (i) for (const hh of [0.5, 1.0]) rod(P(r - 0.35, y0 + h + hh, a0 + b), P(r - 0.35, y0 + h + hh, a0 + b - 1.26 / r)); }
    const a1 = 0.7, py = y0 + 0.75; rod(P(r + 0.35, y0 + h - 0.4, a1), P(r + 0.35, y0 + 0.1, a1), 0.11, 9); rod(P(r - 0.1, y0 + h - 0.4, a1), P(r + 0.36, y0 + h - 0.4, a1), 0.11, 9); // the overflow pipe
    put('steel', new THREE.CylinderGeometry(0.38, 0.38, 0.16, 16).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - a1 - 0.5).translate(...P(r + 0.05, py, a1 + 0.5))); // a manway
    addPoly(ring(x, z, r + 0.1), y0 - 1, y0 + h + r * 0.06); addPoly(ring(x, z, r + 0.7), lo - 0.6, y0);
  }
  // ---- the treatment basins: one concrete box in lanes, water a little under its walls, a walk with rails between
  { const B = BASIN, at = frame(B), W2 = B.w / 2, L2 = B.l / 2; let lo = 1e9, hi = -1e9; for (const u of [-1, 0, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const y = groundAt(...at(u * W2, v * L2)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const top = hi + B.top, bot = lo - 0.6, T = 0.4, walk = 1.3, lane = (B.w - 2 * T - (B.lanes - 1) * 0.35 - walk) / B.lanes, cut = [], slab = (u, v, w, l, y0, y1) => { const p = at(u, v); block('conc', p[0], y0, y1, p[1], w, l, B.rot); };
    for (const s of [-1, 1]) { slab(s * (W2 - T / 2), 0, T, B.l, bot, top); slab(0, s * (L2 - T / 2), B.w - 2 * T, T, bot, top); }
    let u = -W2 + T; for (let k = 0; k < B.lanes; k++) { cut.push(u + lane / 2); u += lane; if (k < B.lanes - 1) { const w = k === 1 ? walk + 0.35 : 0.35; slab(u + w / 2, 0, w, B.l - 2 * T, bot, k === 1 ? top + 0.02 : top); u += w; } } // (the middle wall is wide: you'd walk it)
    for (const v of [-L2 * 0.36, L2 * 0.36]) slab(0, v, B.w, 1.1, top - 0.02, top + 0.16); // two bridges across
    for (const c of cut) { const p = at(c, 0); block('water', p[0], top - 0.62, top - 0.6, p[1], lane, B.l - 2 * T, B.rot); for (let v = -L2 + 3; v < L2 - 2; v += 6) { const q = at(c, v); block('conc', q[0], top - 0.68, top - 0.44, q[1], lane, 0.22, B.rot); } } // weirs across each lane
    const rail = (u0, v0, u1, v1, y) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 2.4)), pt = f => at(u0 + (u1 - u0) * f, v0 + (v1 - v0) * f); for (let i = 0; i <= n; i++) { const p = pt(i / n); rod([p[0], y, p[1]], [p[0], y + 1.05, p[1]], 0.026); } const a = pt(0), b = pt(1); for (const hh of [0.55, 1.05]) rod([a[0], y + hh, a[1]], [b[0], y + hh, b[1]], 0.022); };
    for (const s of [-1, 1]) { rail(s * (W2 - 0.2), -L2 + 0.2, s * (W2 - 0.2), L2 - 0.2, top); rail(-W2 + 0.2, s * (L2 - 0.2), W2 - 0.2, s * (L2 - 0.2), top); }
    for (const v of [-L2 * 0.36, L2 * 0.36]) for (const s of [-1, 1]) rail(-W2 + 0.4, v + s * 0.52, W2 - 0.4, v + s * 0.52, top + 0.16);
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => at(a * W2, b * L2)); addPoly(c, bot, top + 1.05); }
  // ---- the reservoir's cover: a skin over the hollow, taut at its curb, with the lines of weights that gather rain
  { const C = COVER, at = frame(C), W2 = C.w / 2, L2 = C.l / 2, inside = (u, v) => { const a = Math.max(0, Math.abs(u) - W2 + C.r), b = Math.max(0, Math.abs(v) - L2 + C.r); return Math.hypot(a, b) <= C.r; }, edge = []; const N = 72;
    for (let i = 0; i < N; i++) { const q = i / N * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), sx = Math.sign(c) * (W2 - C.r), sz = Math.sign(s) * (L2 - C.r); edge.push([sx + c * C.r, sz + s * C.r]); }
    const y = (u, v) => { const p = at(u, v), d = Math.min(W2 - Math.abs(u), L2 - Math.abs(v)); return groundAt(p[0], p[1]) + 0.1 + 0.18 * Math.min(1, d / 6) + 0.05 * Math.sin(u * 0.7) * Math.sin(v * 0.5) - 0.16 * Math.exp(-((Math.abs(u) - 9) ** 2) * 1.6); }; // (two troughs down its length)
    const P = [], U = [], NR = [], S = 2, cR = Math.cos(C.rot), sR = Math.sin(C.rot), tri = (...q) => { for (const [a, b] of q) { const p = at(a, b), gu = (y(a - 0.6, b) - y(a + 0.6, b)) / 1.2, gv = (y(a, b - 0.6) - y(a, b + 0.6)) / 1.2, l = Math.hypot(gu, 1, gv); P.push(p[0], y(a, b), p[1]); U.push(a / 9, b / 9); NR.push((gu * cR + gv * sR) / l, 1 / l, (-gu * sR + gv * cR) / l); } };
    for (let a = -W2; a < W2; a += S) for (let b = -L2; b < L2; b += S) { const q = [[a, b], [a, b + S], [a + S, b + S], [a + S, b]].map(([m, n]) => { if (inside(m, n)) return [m, n]; const k = [Math.sign(m) * (W2 - C.r), Math.sign(n) * (L2 - C.r)], d = Math.hypot(m - k[0], n - k[1]); return d > C.r + S * 1.5 ? null : [k[0] + (m - k[0]) * C.r / d, k[1] + (n - k[1]) * C.r / d]; }); if (q.some(e => !e)) continue; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); put('sheet', g);
    for (let i = 0; i < N; i++) { const a = edge[i], b = edge[(i + 1) % N], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, m = at(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), gy = groundAt(m[0], m[1]); block('conc', m[0], gy - 0.5, gy + 0.36, m[1], 0.45, L / n + 0.12, C.rot + Math.atan2(b[0] - a[0], b[1] - a[1])); } } // its curb, in short lengths that follow the ground
    addPoly(edge.flatMap(([a, b]) => at(a, b)), y(0, 0) - 6, Math.max(...edge.map(([a, b]) => groundAt(...at(a, b)))) + 0.36); }
  // ---- chain link round it all, open where a road goes through
  { const H = 2.1, P = [], NR = [], U = []; for (const run of [FENCE, TANK_FENCE]) for (let i = 0; i + 1 < run.length; i++) { const [ax, az] = run[i], [bx, bz] = run[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3)), tx = (bx - ax) / L, tz = (bz - az) / L;
      for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, x2 = ax + (bx - ax) * (k + 1) / n, z2 = az + (bz - az) * (k + 1) / n, y = groundAt(x, z), y2 = groundAt(x2, z2); if (onRoad(x, z, 0.8) || onRoad(x2, z2, 0.8) || onRoad((x + x2) / 2, (z + z2) / 2, 0.8)) continue;
        rod([x, y - 0.2, z], [x, y + H + 0.05, z], 0.034, 6); rod([x2, y2 - 0.2, z2], [x2, y2 + H + 0.05, z2], 0.034, 6); rod([x, y + H, z], [x2, y2 + H, z2], 0.022); const q = [[x, y + 0.04, z], [x2, y2 + 0.04, z2], [x2, y2 + H, z2], [x, y + H, z]], u = L / n / 0.4, v = H / 0.4, uv = [[0, 0], [u, 0], [u, v], [0, v]];
        for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); NR.push(-tz, 0, tx); U.push(...uv[j]); } const o = 0.06; addPoly([x + tz * o, z - tx * o, x2 + tz * o, z2 - tx * o, x2 - tz * o, z2 + tx * o, x - tz * o, z + tx * o], Math.min(y, y2) - 0.3, Math.max(y, y2) + H); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); put('link', g); }
  const meshes = []; for (const [k, L] of Object.entries(parts)) { if (!L.length) continue; const g = merge(L); g.computeBoundingSphere(); const m = new THREE.Mesh(g, MAT[k]); m.name = 'waterworks-' + k; m.castShadow = k !== 'sheet' && k !== 'water' && k !== 'link'; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); meshes.push(m); }
  const at = { x: 1740, z: -5130 }; return { at, meshes, update(x, z) { const on = Math.hypot(x - at.x, z - at.z) < 1500; for (const m of meshes) m.visible = on; } };
}
// what the works stand on: no scrub, no survey tree, no house
const BOXES = [[1601, -5220, 1662, -5085], [1732, -5152, 1772, -5072], [1822, -5112, 1884, -5062], [1759, -5200, 1779, -5162]];
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export const inWorks = (x, z) => x > 1440 && x < 1795 && z > -5235 && z < -5034 && (inPoly(x, z, FENCE) || (x < 1584 && z < -5105)); // a building in here is one of the plant's
export const onWorks = (x, z) => BOXES.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
