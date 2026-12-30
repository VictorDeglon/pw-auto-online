// Do you stand on what you see? The world drawn from straight above with its own materials (what a shader cuts away or fills is cut
// and filled here too), cut off just over your head, and every spot you can walk to measured against where your feet go there
// (standAt). Then every trunk and stone round about is walked into. Runs in the loaded game (run.mjs --only stand, or --repl):
//   const m = await import('/tools/worldcheck/stand.js'); await m.stand([['name', x, z, half = 24, up = 0], ...])
// body: your body is drawn more than 12 cm off where the game has you. float: the ground drawn is that far under your feet (you walk on air); sink: that far over them (you wade in it); hole: nothing drawn.
// through: something drawn half a metre to a metre and a half high there that doesn't stop you. pass: a trunk or stone you can walk
// into by more than 12 cm. ghost: a wall, fence or box that stops you (its outline, every 2 m) with nothing drawn within 15 cm of it.
export const FLOAT = 0.08, SINK = 0.08;
const PX = 384, STEP = 4, HEAD = 1.9, DEEP = 40, r2 = v => Math.round(v * 100) / 100, wait = ms => new Promise(r => setTimeout(r, ms));
// what isn't ground: grass, leaves, plants, people, cars, water, light and glass (by name, or by what draws it)
const SOFT = /impost|(near|mid):(?!boulder)|trailside:|grass|blade|turf|clump|leaf|leaves|litter|roots|tree-wells|scree|brush|skirt|flower|shrub|weed|fallen|bird|smoke|dust|puff|shadow|glow|halo|flare|sky|cloud|water|^sea|ocean|foam|rain$|spark|tracer|sprite|puddle/i;

async function enter(G) { // past the title and the way in, once
  if (G.player.__stand) return; G.player.__stand = true; const $ = id => document.getElementById(id), R = G.renderer, f = R.render; R.render = function (s, c) { if (s === G.scene && !G.player.__seen) return; f.call(R, s, c); }; /* the game's own picture isn't drawn (a second or two each without a graphics card): only shoot()'s, below */
  if ($('bootgo')) $('bootgo').click(); await wait(900); if ($('menu') && !$('menu').hidden) { $('play').click(); await wait(1500); } for (let k = 0; k < 240 && G.ARRIVE && G.ARRIVE.on; k++) { G.setPaused(false); G.step(2, 1 / 30); await wait(120); }
  if (G.cheat) { G.cheat.CH.god = true; G.cheat.CH.ghost = true; } if (G.setWeather) G.setWeather('clear', true); G.hour = 13;
  for (let k = 0; k < 1500 && !(window.__gtpAudit.SOLIDS && G.nature && G.nature.left); k++) { G.setPaused(false); G.step(1, 1 / 60); await wait(300); } // (the planting goes on after the loading screen)
}
export async function goTo(G, x, z, ms = 420000) { // stand there and step the game until what streams in has arrived; -1: it never did
  await enter(G); const t0 = performance.now(), R = G.renderer, O = G.OUTER, there = () => Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 60, on = async (n, t) => { G.setPaused(false); G.step(n, 1 / 60); await wait(t); };
  if (G.ARRIVE) G.ARRIVE.focus = { x, z }; /* (what streams in stays round this place, also if the game puts you back for a moment) */ G.placeAt({ x, z, rot: 0 }); while (!(there() && (!O || !O.builtAt || O.builtAt(x, z)))) { if (performance.now() - t0 > ms) { if (G.ARRIVE) G.ARRIVE.focus = null; return -1; } await on(1, 20); if (!there()) G.placeAt({ x, z, rot: 0 }); } /* (the game holds you there while it loads, and puts you back when it takes too long: ask again) */
  if (G.buildNear) await G.buildNear(x, z, 90); for (let k = 0; k < 900 && G.nature.left && G.nature.left(x, z, 380); k++) await on(1, 200); /* (what grows round about: it goes by the middles of 500 m squares) */ let same = 0, last = -1; while (performance.now() - t0 < ms && same < 12) { await on(4, 250); const q = R.info.memory.geometries + G.nature.veg.count(); /* (a square counts as planted once its planting begins: until this stands still, there's more to come) */ same = Math.abs(q - last) < 6 ? same + 1 : 0; last = q; }
  if (G.ARRIVE) G.ARRIVE.focus = null; G.setPaused(true); return Math.round(performance.now() - t0);
}
// a picture of you standing there, from behind: height y (an upper floor, a bridge), yaw and pitch of the camera, metres off
export async function snap(x, z, { y, yaw = 0.6, pitch = 0.12, dist = 4.5, hour = 13, wide = 1280, high = 720 } = {}) {
  const G = window.__gtp, A = window.__gtpAudit, P = G.player, R = G.renderer; if (await goTo(G, x, z) < 0) return null; G.setPaused(false); G.hour = hour; P.pos.set(x, y ?? G.groundAt(x, z), z); P.pos.y = A.playerGround(x, z); P.rotY = yaw + Math.PI; P.rig.g.visible = true;
  for (let i = 0; i < 20; i++) { G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.step(1, 1 / 60); await wait(10); } P.__seen = true; try { for (let i = 0; i < 4; i++) { G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.step(1, 1 / 60); } } finally { P.__seen = false; }
  const c = document.createElement('canvas'); c.width = wide; c.height = high; c.getContext('2d').drawImage(R.domElement, 0, 0, wide, high); G.setPaused(true); return { pic: c.toDataURL('image/jpeg', 0.88), at: [P.pos.x, P.pos.y, P.pos.z].map(r2), body: r2(P.rig.g.position.y), drawn: r2(A.bodyAt(P.pos.x, P.pos.z, P.pos.y)), lost: R.getContext().isContextLost() };
}
export function reader(G) {
  const T = G.THREE, R = G.renderer; if (!R.__wasLost) { R.__wasLost = { n: 0 }; R.domElement.addEventListener('webglcontextlost', () => R.__wasLost.n++); }
  const n0 = R.__wasLost.n, lost = () => { if (window.__glLost || R.getContext().isContextLost() || R.__wasLost.n !== n0) /* (once lost, what the game had dropped from memory never comes back whole) */ throw new Error('the graphics context is lost: nothing drawn can be measured'); }, rt = new T.WebGLRenderTarget(PX, PX, { type: T.HalfFloatType }); rt.depthTexture = new T.DepthTexture(PX, PX, T.FloatType);
  const out = new T.WebGLRenderTarget(PX, PX, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.depthTexture } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(t, v).r); }' })), qs = new T.Scene(); quad.frustumCulled = false; qs.add(quad);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), px = new Float32Array(PX * PX * 4); cam.rotation.x = -Math.PI / 2; cam.matrixAutoUpdate = true;
  // depth to the first thing drawn under the plane y = a x + b z + c, over a square of 2 h metres round (x, z)
  return { px, shoot(scene, x, z, h, [a, b, c]) {
      const y0 = a * x + b * z + c; cam.layers.mask = G.camera.layers.mask | 0xffff; cam.position.set(x, y0, z); cam.updateMatrixWorld(true); const k = 2 / DEEP;
      cam.projectionMatrix.set(1 / h, 0, 0, 0, 0, 1 / h, 0, 0, a * k, -b * k, -k, (a * x + b * z + c - y0) * k - 1, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateProjectionMatrix = () => { };
      const was = R.getRenderTarget(), sh = R.shadowMap.autoUpdate, ac = R.autoClear; R.shadowMap.autoUpdate = false; R.autoClear = true; try { R.setRenderTarget(rt); R.clear(); G.scene = null; R.render(scene, cam); G.scene = scene; R.setRenderTarget(out); R.render(qs, cam); R.readRenderTargetPixels(out, 0, 0, PX, PX, px); lost(); } finally { G.scene = scene; R.setRenderTarget(was); R.shadowMap.autoUpdate = sh; R.autoClear = ac; }
      return (i, j) => { const d = px[(j * PX + i) * 4], X = x + ((i + 0.5) / PX * 2 - 1) * h, Z = z - ((j + 0.5) / PX * 2 - 1) * h; return d >= 0.99999 ? null : a * X + b * Z + c - d * DEEP; }; },
    free() { rt.dispose(); out.dispose(); quad.geometry.dispose(); quad.material.dispose(); } };
}
export function hideSoft(G) { // -> put it all back
  const off = [], glass = [], hide = o => { if (o.visible) { o.visible = false; off.push(o); } }, T = G.THREE;
  G.scene.traverse(o => { if (!o.visible) return; if (o.isSprite || o.isPoints || o.isLine) return hide(o); if (o.isSkinnedMesh || o.geometry && o.geometry.isInstancedBufferGeometry) return hide(o); if (!o.isMesh) { if (/car|ped|rig|vehicle/i.test(o.name || '')) hide(o); return; }
    const m = [].concat(o.material)[0] || {}; if (SOFT.test(o.name || '') || SOFT.test(m.name || '') || m.blending === T.AdditiveBlending) hide(o); else if ((m.transparent && !m.polygonOffset && m.opacity < 0.9) || m.depthWrite === false && !m.polygonOffset) { if (o.visible) glass.push(o); hide(o); } });
  for (const v of G.vehicles || []) if (v.m && v.m.g) hide(v.m.g); /* (cars stop you themselves: carCircles) */ for (const p of G.peds || []) if (p.rig && p.rig.g) hide(p.rig.g); if (G.player && G.player.rig) hide(G.player.rig.g);
  // (the offset that keeps paint from flickering moves what is measured, by a hand on a slope)
  const lifted = new Set(); G.scene.traverseVisible(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.polygonOffset) lifted.add(m); }); for (const m of lifted) m.polygonOffset = false;
  return Object.assign(() => { for (const o of off) o.visible = true; for (const m of lifted) m.polygonOffset = true; }, { glass });
}
// which mesh draws what is seen at a spot: half of what's there hidden at a time until it goes
function culprit(G, look, X, Z, y) {
  let L = []; const same = () => { const h = look(); return h !== null && Math.abs(h - y) < 0.03; }; G.scene.traverseVisible(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) L.push(o); });
  { const was = L.map(o => o.layers.mask); for (const o of L) o.layers.mask = 0; const still = same(); L.forEach((o, i) => { o.layers.mask = was[i]; }); if (still) return 'no mesh of the scene'; } if (!same()) return 'gone when drawn again';
  while (L.length > 1) { const A = L.slice(0, L.length >> 1), B = L.slice(L.length >> 1), was = A.map(o => o.layers.mask); for (const o of A) o.layers.mask = 0; const still = same(); A.forEach((o, i) => { o.layers.mask = was[i]; }); L = still ? B : A; }
  const o = L[0], m = o && [].concat(o.material)[0] || {}; return o ? [o.name, m.name, m.type, o.isInstancedMesh ? 'x' + o.count : '', (o.parent && o.parent.name) || '', Object.keys(o.userData).slice(0, 6).join(',')].join('/') : 'nothing';
}
// every triangle drawn within R of a place, by 2 m cell: names from the top down, and short level rays, without asking whole chunks
export function soup(G, x, z, R, more = []) {
  const T = G.THREE, V = new T.Vector3(), I = new T.Matrix4(), M = new T.Matrix4(), P = [], who = [], names = [], C = 2, W = Math.ceil(2 * R / C), cells = new Map(), v = new Float64Array(9);
  for (const o of more) o.visible = true; G.scene.traverseVisible(o => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position) return; const g = o.geometry, A = g.attributes.position, ix = g.index, n = Math.min(ix ? ix.count : A.count, g.drawRange.start + g.drawRange.count); if (!g.boundingSphere) g.computeBoundingSphere(); const bs = g.boundingSphere, id = names.length, mt = [].concat(o.material)[0] || {}; names.push(o.name || mt.name || (o.parent && o.parent.name) || o.type);
    for (let k = 0, K = o.isInstancedMesh ? o.count : 1; k < K; k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, I); M.multiplyMatrices(o.matrixWorld, I); } else M.copy(o.matrixWorld); V.copy(bs.center).applyMatrix4(M); if (Math.hypot(V.x - x, V.z - z) > bs.radius * M.getMaxScaleOnAxis() + R * 1.42) continue; const m = M.elements;
      for (let t = g.drawRange.start; t + 2 < n; t += 3) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let c = 0; c < 3; c++) { const i = ix ? ix.getX(t + c) : t + c, a = A.getX(i), b = A.getY(i), d = A.getZ(i), X = m[0] * a + m[4] * b + m[8] * d + m[12], Z = m[2] * a + m[6] * b + m[10] * d + m[14]; v[c * 3] = X; v[c * 3 + 1] = m[1] * a + m[5] * b + m[9] * d + m[13]; v[c * 3 + 2] = Z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; }
        if (x1 < x - R || x0 > x + R || z1 < z - R || z0 > z + R) continue; const q = who.length; who.push(id); for (let c = 0; c < 9; c++) P.push(v[c]);
        for (let i = Math.max(0, Math.floor((x0 - x + R) / C)); i <= Math.min(W, Math.floor((x1 - x + R) / C)); i++) for (let j = Math.max(0, Math.floor((z0 - z + R) / C)); j <= Math.min(W, Math.floor((z1 - z + R) / C)); j++) { const w = j * 1000 + i; (cells.get(w) || cells.set(w, []).get(w)).push(q); } } } }); for (const o of more) o.visible = false;
  const near = (X, Z) => cells.get(Math.floor((Z - z + R) / C) * 1000 + Math.floor((X - x + R) / C)) || [];
  function hit(ox, oy, oz, dx, dy, dz, far) { const seen = new Set(); let best = null; for (const [X, Z] of [[ox, oz], [ox + dx * far, oz + dz * far]]) for (const q of near(X, Z)) { if (seen.has(q)) continue; seen.add(q); const k = q * 9, e1x = P[k + 3] - P[k], e1y = P[k + 4] - P[k + 1], e1z = P[k + 5] - P[k + 2], e2x = P[k + 6] - P[k], e2y = P[k + 7] - P[k + 1], e2z = P[k + 8] - P[k + 2], hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, a = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(a) < 1e-12) continue;
      const sx = ox - P[k], sy = oy - P[k + 1], sz = oz - P[k + 2], u = (sx * hx + sy * hy + sz * hz) / a; if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) / a; if (w < 0 || u + w > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) / a; if (t >= 0 && t <= far && (!best || t < best[0])) best = [t, names[who[q]]]; } return best; }
  return { hit, tris: who.length, down(X, top, Z, n = 4) { const L = []; let y = top; while (L.length < n) { const h = hit(X, y, Z, 0, -1, 0, 12 - (top - y)); if (!h) break; y -= h[0]; L.push(`${y.toFixed(2)} ${h[1]}`); y -= 0.002; } return L; } };
}
export async function stand(spots, { move = true, names = 3, log = () => { } } = {}) {
  const G = window.__gtp, A = window.__gtpAudit, P = G.player, rd = reader(G), rows = [];
  if (window.__glLost) throw new Error('the graphics context was lost since the game loaded: start it again');
  try { for (const [name, x, z, half = 24, up = 0] of spots) {
    const ms = move ? await goTo(G, x, z) : 0; if (ms < 0) { log(`${name}: its ground never came`); rows.push({ name, x, z, late: true }); continue; } const yWas = P.pos.y, row = { name, x, z, ms, n: 0, float: 0, sink: 0, hole: 0, through: 0, body: 0, worst: [] }, W = [];
    // where you stand, every half metre or so, where nothing stops you
    const N = PX / STEP, S = new Float32Array(N * N), at = (i, j) => [x + ((i * STEP + STEP / 2 + 0.5) / PX * 2 - 1) * half, z - ((j * STEP + STEP / 2 + 0.5) / PX * 2 - 1) * half], q = { x: 0, y: 0, z: 0 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [X, Z] = at(i, j); P.pos.y = (G.groundAt(X, Z) || 0) + up; const y = A.playerGround(X, Z), b = S[j * N + i] = A.bodyAt(X, Z, y); if (Math.abs(b - y) > 0.12) { row.body++; if (!row.apart || Math.abs(b - y) > Math.abs(row.apart[2])) row.apart = [r2(X), r2(Z), r2(b - y)]; } }
    // the plane they lie on, a head's height over them
    let sx = 0, sz = 0, sy = 0, xx = 0, zz = 0, xz = 0, xy = 0, zy = 0; for (let k = 0; k < N * N; k++) { const [X, Z] = at(k % N, Math.floor(k / N)), u = X - x, v = Z - z, y = S[k]; sx += u; sz += v; sy += y; xx += u * u; zz += v * v; xz += u * v; xy += u * y; zy += v * y; } const D = xx * zz - xz * xz, a = (xy * zz - zy * xz) / D, b = (zy * xx - xy * xz) / D, c0 = sy / (N * N) - a * x - b * z;
    const R = []; for (let k = 0; k < N * N; k++) { const [X, Z] = at(k % N, Math.floor(k / N)); R.push(S[k] - (a * X + b * Z + c0)); } const rs = R.slice().sort((p, r) => p - r), hi = rs[Math.floor(rs.length * 0.98)];
    if (A.ERO_CLIP) { const e = A.cellAt(x, z); A.ERO_CLIP.update(e[0], e[1]); } /* (the hills are drawn finest within 14 m of the camera and coarser from there: out there look no further, half = 14) */
    const back = hideSoft(G); let see, Q; const plane = [a, b, c0 + hi + HEAD]; try { see = rd.shoot(G.scene, x, z, half, plane); Q = soup(G, x, z, half + 1, back.glass); } catch (e) { back(); throw e; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, [X, Z] = at(i, j), y = S[k]; if (R[k] > hi + HEAD - 0.3) continue; q.x = X; q.y = y; q.z = Z; if (A.collideCircle(q, 0.3) && Math.hypot(q.x - X, q.z - Z) > 0.01) continue; row.n++;
      let h = null; for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = see(i * STEP + STEP / 2 + u, j * STEP + STEP / 2 + v); if (g !== null && (h === null || Math.abs(g - y) < Math.abs(h - y))) h = g; } /* (a curb's upright face gives one pixel any height: what is drawn within a hand's width counts) */ if (h === null) { row.hole++; W.push(['hole', X, Z, 9, i * STEP + STEP / 2, j * STEP + STEP / 2, k]); continue; } const d = h - y; if (d < -FLOAT) { row.float++; W.push(['float', X, Z, d, i * STEP + STEP / 2, j * STEP + STEP / 2, k]); } else if (d > SINK && d < 0.5) { row.sink++; W.push(['sink', X, Z, d, i * STEP + STEP / 2, j * STEP + STEP / 2, k]); } else if (d >= 0.5 && d < 1.5) { row.through++; W.push(['through', X, Z, d, i * STEP + STEP / 2, j * STEP + STEP / 2, k]); } }
    W.sort((p, r) => Math.abs(r[3]) - Math.abs(p[3])); const seen = []; for (const kind of ['float', 'sink', 'hole', 'through']) { let n = 0; for (const w of W) { if (w[0] !== kind || seen.some(s => Math.hypot(s[1] - w[1], s[2] - w[2]) < 5)) continue; seen.push(w); P.pos.y = G.groundAt(w[1], w[2]) + up; const y = A.bodyAt(w[1], w[2], A.playerGround(w[1], w[2])); row.worst.push({ kind, x: r2(w[1]), z: r2(w[2]), d: r2(w[3]), feet: r2(y), drawn: Q.down(w[1], y + 1.7, w[2]), by: kind !== 'hole' && n < 3 ? culprit(G, () => rd.shoot(G.scene, x, z, half, plane)(w[4], w[5]), w[1], w[2], w[3] + S[w[6]]) : '' }); if (++n >= names) break; } }
    back();
    P.pos.y = yWas; Object.assign(row, bump(G, A, x, z, half), ghosts(G, A, Q, x, z, half, up)); rows.push(row); if (window.__rows) window.__rows.push(row); log(`${name}: ${row.n} spots, float ${row.float}, sink ${row.sink}, hole ${row.hole}, through ${row.through}, body off ${row.body}; ${row.trees} trees ${row.stones} stones, pass ${row.pass}; ${row.edges} walls, ghost ${row.ghost}`); await wait(0);
  } } finally { rd.free(); }
  return rows;
}
// walk into every trunk and stone about, from four sides at a walking pace, and see where that stops you against the model's own shape
function bump(G, A, x, z, R) {
  const S = A.SOLIDS, o = { trees: 0, stones: 0, pass: 0, bad: [] }; if (!S) throw new Error('nothing is planted yet: trunks and stones could not be tried');
  for (const e of S.around(x, z, R)) { if (!e.E && !(e.lib.lods && e.lib.lods[e.v])) continue; e.stone ? o.stones++ : o.trees++;
    const W = e.stone ? [[e.x, e.z, 0]] : S.wood(e); if (!W.length) continue; const [cx, cz, cr] = W[0], p = { x: 0, y: 0, z: 0 };
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, ux = Math.cos(a), uz = Math.sin(a), far = (e.stone ? e.R : cr) + 1; let stop = 0; for (let d = far; d > 0; d -= 0.08) { p.x = cx + ux * d; p.z = cz + uz * d; p.y = G.groundAt(p.x, p.z); const X = p.x, Z = p.z; if (A.collideCircle(p, 0.35, true, undefined, 0.45) && Math.hypot(p.x - X, p.z - Z) > 0.005) { stop = d; break; } }
      const y = G.groundAt(cx + ux * (stop || far), cz + uz * (stop || far)); let edge = 0; for (let d = e.R + 0.1; d > 0; d -= 0.03) if (e.stone ? S.topOf(e, cx + ux * d, cz + uz * d) > y + 0.5 : d <= cr) { edge = d; break; } // what stands up in front of you there
      if (edge && (!stop || stop - 0.35 < edge - 0.12)) { o.pass++; if (o.bad.length < 6) o.bad.push(`pass ${e.sp} ${r2(cx)},${r2(cz)} by ${r2(edge - (stop - 0.35))}`); break; } } }
  return o;
}
// the outlines that stop you, every 2 m along them, against what is drawn there between your knees and your head
function ghosts(G, A, Q, x, z, R, up) {
  const o = { edges: 0, unseen: 0, ghost: 0, ghosts: [] }, done = new Set();
  for (const c of A.cgrid.values()) for (const i of c.b) { if (done.has(i)) continue; done.add(i); const P = A.polys[i]; if (!P || P.dead || P.gone || P.deck || P.maxx < x - R || P.minx > x + R || P.maxz < z - R || P.minz > z + R) continue; const p = P.p, n = p.length / 2; let area = 0; for (let k = 0, j = n - 1; k < n; j = k++) area += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1];
    for (let k = 0, j = n - 1; k < n; j = k++) { const ax = p[j * 2], az = p[j * 2 + 1], dx = p[k * 2] - ax, dz = p[k * 2 + 1] - az, L = Math.hypot(dx, dz); if (L < 0.3) continue; const s = Math.sign(area) || 1, nx = dz / L * s, nz = -dx / L * s, m = Math.max(1, Math.floor(L / 2)), thin = P.maxx - P.minx < 1 || P.maxz - P.minz < 1 || Math.abs(area) / 2 < 0.6 * L;
      for (let q = 0; q < m; q++) { const t = (q + 0.5) / m, ex = ax + dx * t, ez = az + dz * t; if (Math.abs(ex - x) > R - 1 || Math.abs(ez - z) > R - 1) continue; const y = (G.groundAt(ex + nx * 0.4, ez + nz * 0.4) || 0) + up, top = A.topAt ? A.topAt(P, ex, ez) : P.top; if (top < y + 0.35 || P.base > y + 1.6) continue;
        const w = { x: ex + nx * 0.36, y, z: ez + nz * 0.36 }; if (A.collideCircle(w, 0.3) && Math.hypot(w.x - ex - nx * 0.36, w.z - ez - nz * 0.36) > 0.05) continue; /* (nobody can get to this side of it) */
        o.edges++; let hit = false; for (const h of [0.3, 0.55, 0.9, 1.4]) { if (hit || y + h > top) break; for (const f of [0, 0.22, -0.22]) if (Q.hit(ex + nx * 0.6 + dx / L * f, y + h, ez + nz * 0.6 + dz / L * f, -nx, 0, -nz, 0.75 + (thin ? 0.3 : 0))) { hit = true; break; } }
        if (!hit && P.step && /iron/i.test(P.step.kind || '')) for (let f = -0.08; f <= 0.08 && !hit; f += 0.01) hit = !!Q.hit(ex + nx * 0.6 + dx / L * f, y + Math.min(0.9, (top - y) * 0.6), ez + nz * 0.6 + dz / L * f, -nx, 0, -nz, 1.05); /* (iron bars, a hand apart: seen between the rays) */
        if (!hit && !P.wall && !P.brk && P.maxx - P.minx < 3 && P.maxz - P.minz < 3 && Math.hypot(ex - x, ez - z) > 8) { o.unseen++; continue; } /* (a yard's small things are only drawn where the camera looks, past 9 m) */
        if (!hit) { o.ghost++; if (o.ghosts.length < 8 && !o.ghosts.some(g => Math.hypot(g[0] - ex, g[1] - ez) < 4)) { const back = [0.25, 0.4, 0.6, 1, 1.6, 2.5, 4].find(b => [0.3, 0.9, 1.4].some(h => y + h < top && Q.hit(ex + nx * 0.6, y + h, ez + nz * 0.6, -nx, 0, -nz, 0.6 + b))); /* (how far behind it something is drawn: a door or a garage set back, or nothing at all) */ o.ghosts.push([r2(ex), r2(ez), r2(top - y), back ? 'drawn within ' + back + ' m' : 'nothing drawn', P.brk ? P.brk.kind : P.door ? 'door' : (P.wall ? 'wall ' : '') + n + ' sides ' + r2(P.maxx - P.minx) + 'x' + r2(P.maxz - P.minz)]); } } } } }
  return o;
}
