// What a shot looks like: the flash (a star at the muzzle and a tongue of burning gas down the line of fire, one or two
// frames), the smoke that hangs after it, the empty case thrown out and bouncing, the one round in five that glows on its
// way (tracers fly: they aren't beams), and what the bullet does where it lands: stucco and concrete burst into dust
// and chips and keep the hole, dirt kicks up, asphalt powders, steel sparks. Everything is pooled: firing a rotary gun
// makes no garbage.
//   const X = createGunFX({ THREE, scene, camera, heightAt, smoke, fire, FX, quality, onCase(x, y, z, hull) })
//   X.muzzle(pos, dir, size, quiet)  X.casing(pos, vel, len, r, hull)  X.tracer(a, b, v)  X.wire(a, b)
//   X.impact(p, n, surface, d)  surface: 'wall' | 'asphalt' | 'dirt' | 'metal'  X.update(dt)
export function createGunFX(o) {
  const { THREE, scene, camera, heightAt, smoke, fire, FX } = o, Q = o.quality || 1, rand = (a, b) => a + Math.random() * (b - a);
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  const fixed = m => { m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); return m; };

  // ---- the flash
  const starT = [0, 1, 2].map(k => cv(128, 128, (c, w) => { const r = w / 2; c.translate(r, r); c.globalCompositeOperation = 'lighter';
    const n = 5 + k * 2; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * 0.6, l = r * (0.45 + Math.random() * 0.55), wd = 0.09 + Math.random() * 0.12, g = c.createRadialGradient(0, 0, 0, 0, 0, l); g.addColorStop(0, 'rgba(255,240,200,.9)'); g.addColorStop(0.35, 'rgba(255,170,70,.55)'); g.addColorStop(1, 'rgba(200,60,10,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a - wd) * l * 0.6, Math.sin(a - wd) * l * 0.6, Math.cos(a) * l, Math.sin(a) * l); c.quadraticCurveTo(Math.cos(a + wd) * l * 0.6, Math.sin(a + wd) * l * 0.6, 0, 0); c.fill(); }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.42); g.addColorStop(0, 'rgba(255,252,235,1)'); g.addColorStop(0.4, 'rgba(255,205,120,.7)'); g.addColorStop(1, 'rgba(255,110,20,0)'); c.fillStyle = g; c.fillRect(-r, -r, w, w); }));
  const tongueT = cv(128, 64, (c, w, h) => { for (let i = 0; i < 26; i++) { const x = w * (0.06 + Math.pow(Math.random(), 1.5) * 0.7), r = h * (0.13 + 0.24 * Math.sin(Math.min(1, x / w * 1.5) * Math.PI)) * (0.6 + Math.random() * 0.6), y = h / 2 + (Math.random() - 0.5) * h * 0.22, g = c.createRadialGradient(x, y, 0, x, y, r), k = 1 - x / w; g.addColorStop(0, `rgba(255,${190 + 60 * k | 0},${90 + 130 * k | 0},.5)`); g.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });
  const add = map => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(2.6, 2.3, 1.9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const starG = new THREE.PlaneGeometry(1, 1), tongueG = (() => { const g = new THREE.PlaneGeometry(1, 0.5).rotateY(-Math.PI / 2).translate(0, 0, 0.5), p = g.attributes.position.array, u = g.attributes.uv.array, P = new Float32Array(p.length * 2), U = new Float32Array(u.length * 2), I = []; P.set(p); for (let i = 0; i < p.length; i += 3) { P[p.length + i] = -p[i + 1]; P[p.length + i + 1] = p[i]; P[p.length + i + 2] = p[i + 2]; } U.set(u); U.set(u, u.length); for (const k of [0, 4]) for (const i of g.index.array) I.push(i + k); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.BufferAttribute(U, 2)); q.setIndex(I); return q; })();
  const starM = starT.map(add), tongueM = add(tongueT), flashes = [];
  for (let i = 0; i < 8; i++) { const a = new THREE.Mesh(starG, starM[i % 3]), b = new THREE.Mesh(tongueG, tongueM); a.frustumCulled = b.frustumCulled = false; a.visible = b.visible = false; a.renderOrder = b.renderOrder = 4; scene.add(a, b); flashes.push({ a, b, t: 0 }); }
  let fi = 0, heat = 0;
  function muzzle(pos, dir, size = 0.6, quiet = false) {
    heat = Math.min(1.6, heat + (quiet ? 0.12 : 0.16) * (0.6 + size));
    const n = quiet ? 1 : 1 + (size > 1 ? 3 : 1); for (let i = 0; i < n; i++) { const k = rand(1, 5) * size; smoke.emit(pos.x + dir.x * 0.1, pos.y + dir.y * 0.1, pos.z + dir.z * 0.1, dir.x * k + rand(-.3, .3), dir.y * k + rand(0, .5), dir.z * k + rand(-.3, .3), rand(0.1, 0.2) * (0.7 + size), rand(0.35, 0.9), 0.62, 0.61, 0.6, 0.9 + size * 0.5, -0.12); }
    if (quiet) return;
    const f = flashes[fi++ % flashes.length], s = size * rand(0.75, 1.2); f.t = 0.036 + Math.random() * 0.014; f.a.visible = f.b.visible = true; f.a.material = starM[Math.random() * 3 | 0];
    f.a.position.copy(pos).addScaledVector(dir, 0.05 * s); f.a.quaternion.copy(camera.quaternion).multiply(_q.setFromAxisAngle(Z, Math.random() * 6.28)); f.a.scale.setScalar(0.62 * s);
    f.b.position.copy(pos); f.b.quaternion.setFromUnitVectors(Z, dir).multiply(_q.setFromAxisAngle(Z, Math.random() * 3)); f.b.scale.set(0.55 * s, 0.55 * s, rand(0.5, 1) * s);
    FX.flash(pos.x + dir.x * 0.4, pos.y + 0.1, pos.z + dir.z * 0.4, 5 + 9 * size, 0.06, 1);
    if (size > 0.7) for (let i = 0; i < 3 * size; i++) { const k = rand(8, 20); fire.emit(pos.x, pos.y, pos.z, dir.x * k + rand(-2.5, 2.5), dir.y * k + rand(-1.5, 2.5), dir.z * k + rand(-2.5, 2.5), rand(0.025, 0.05), rand(0.06, 0.16), 1, 0.72, 0.3, 0, 8); } // unburnt powder
  }
  // a gun that's been firing smokes from the barrel for a moment after it stops
  function barrelSmoke(pos, dt) { if (heat > 0.45 && Math.random() < dt * 26 * Math.min(1, heat)) smoke.emit(pos.x, pos.y, pos.z, rand(-.08, .08), rand(0.35, 0.7), rand(-.08, .08), 0.05, rand(0.6, 1.3), 0.72, 0.72, 0.72, 0.5, -0.05); }

  // ---- brass
  const NC = 64, caseG = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2), cases = fixed(new THREE.InstancedMesh(caseG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.85 }), NC)), C = []; cases.count = NC; cases.castShadow = false;
  for (let i = 0; i < NC; i++) { cases.setMatrixAt(i, HIDE); cases.setColorAt(i, _c.setHex(0xd2a24c)); C.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0, l: 0.02, r: 0.005, b: 0, rest: false }); }
  let ci = 0;
  function casing(pos, vel, len = 0.02, r = 0.005, hull = 0) {
    const c = C[ci], i = ci; ci = (ci + 1) % NC; c.on = true; c.rest = false; c.p.copy(pos); c.v.copy(vel); c.l = len; c.r = r; c.b = 0; c.hull = hull; c.t = 14; c.q.setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), 0)); c.w.set(rand(-22, 22), rand(-9, 9), rand(-22, 22)); cases.setColorAt(i, _c.setHex(hull ? 0xa3231c : 0xd2a24c)); cases.instanceColor.needsUpdate = true;
  }
  function stepCases(dt) {
    let any = false;
    for (let i = 0; i < NC; i++) {
      const c = C[i]; if (!c.on) continue; c.t -= dt; if (c.t <= 0) { c.on = false; cases.setMatrixAt(i, HIDE); any = true; continue; } if (c.rest) { if (c.t < 0.6) { c.p.y -= dt * 0.05; any = true; cases.setMatrixAt(i, _m.compose(c.p, c.q, _s.set(c.r, c.r, c.l))); } continue; }
      c.v.y -= 11 * dt; c.p.addScaledVector(c.v, dt); const wl = c.w.length(); if (wl > 0.01) c.q.premultiply(_q.setFromAxisAngle(_u.copy(c.w).divideScalar(wl), wl * dt)); const g = heightAt(c.p.x, c.p.z) + c.r + 0.012;
      if (c.p.y < g) { c.p.y = g; if (c.v.y < -0.4) { if (c.b < 2 && o.onCase) o.onCase(c.p.x, c.p.y, c.p.z, c.hull, c.b); c.b++; c.v.y *= -rand(0.25, 0.45); c.v.x = c.v.x * 0.6 + rand(-.35, .35); c.v.z = c.v.z * 0.6 + rand(-.35, .35); c.w.multiplyScalar(0.6); } else { c.v.set(0, 0, 0); c.rest = true; _d.set(1, 0, 0).applyQuaternion(c.q); const a = Math.atan2(_d.x, _d.z); c.q.setFromAxisAngle(UP, a); } }
      cases.setMatrixAt(i, _m.compose(c.p, c.q, _s.set(c.r, c.r, c.l))); any = true;
    }
    if (any) cases.instanceMatrix.needsUpdate = true;
  }

  // ---- tracers: a short glowing length that flies from the muzzle to where the round lands
  const NT = 32, tp = new Float32Array(NT * 12), tc = new Float32Array(NT * 16), tg = new THREE.BufferGeometry(), ti = []; for (let i = 0; i < NT; i++) ti.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 4).setUsage(THREE.DynamicDrawUsage)); tg.setIndex(ti);
  const tm = fixed(new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }))); tm.renderOrder = 4; const T = []; let live = 0;
  function tracer(a, b, v = 800) { if (T.length >= NT) T.shift(); const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 4) return; T.push({ ax: a.x, ay: a.y, az: a.z, dx: (b.x - a.x) / L, dy: (b.y - a.y) / L, dz: (b.z - a.z) / L, L, s: Math.min(L * 0.3, v * 0.008), v: Math.min(v, 640) }); }
  function stepTracers(dt) {
    if (!T.length && !live) return; tp.fill(0); tc.fill(0); live = 0; const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let k = T.length - 1; k >= 0; k--) { const t = T[k]; if (t.s - 9 > t.L) { T.splice(k, 1); continue; }
      const h = Math.min(t.L, t.s), q = Math.max(0, h - 9 - t.v * 0.006), i = live++; _d.set(t.dx, t.dy, t.dz);
      for (const [j, s, a] of [[0, q, 0], [2, h, 1]]) { const x = t.ax + t.dx * s, y = t.ay + t.dy * s, z = t.az + t.dz * s; _p.set(x - cx, y - cy, z - cz); const w = Math.max(0.012, _p.length() * 0.0011); _u.crossVectors(_d, _p).normalize().multiplyScalar(w); for (const [e, sg] of [[0, 1], [1, -1]]) { const n = i * 4 + j + e; tp[n * 3] = x + _u.x * sg; tp[n * 3 + 1] = y + _u.y * sg; tp[n * 3 + 2] = z + _u.z * sg; tc[n * 4] = 3.2; tc[n * 4 + 1] = 1.7; tc[n * 4 + 2] = 0.6; tc[n * 4 + 3] = a * 0.9; } }
      t.s += t.v * dt; }
    tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  }
  // a taser's wires (the one thing that really is a line between two people)
  const wires = [], wireM = new THREE.LineBasicMaterial({ color: 0xcfd6dd, transparent: true, opacity: 0.7 });
  function wire(a, b) { for (const s of [-0.03, 0.03]) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3((a.x + b.x) / 2 + s * 4, (a.y + b.y) / 2 - 0.1 + s, (a.z + b.z) / 2), new THREE.Vector3(b.x + s, b.y + s * 5, b.z)]), wireM); scene.add(l); wires.push({ l, t: 0.5 }); } }

  // ---- holes
  const ND = Math.round(110 * Math.min(1, Q) + 40), holeT = cv(64, 64, (c) => { c.translate(32, 32); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + Math.random() * 0.4, r = 13 + Math.random() * 15; c.fillStyle = `rgba(${215 + Math.random() * 30 | 0},${208 + Math.random() * 30 | 0},${196 + Math.random() * 30 | 0},.62)`; c.beginPath(); c.moveTo(Math.cos(a - .3) * 6, Math.sin(a - .3) * 6); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + .35) * 6, Math.sin(a + .35) * 6); c.fill(); } let g = c.createRadialGradient(0, 0, 0, 0, 0, 15); g.addColorStop(0, 'rgba(12,10,9,1)'); g.addColorStop(.42, 'rgba(20,17,15,.96)'); g.addColorStop(.6, 'rgba(70,62,54,.6)'); g.addColorStop(1, 'rgba(90,80,70,0)'); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); });
  const holes = fixed(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: holeT, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), ND)); holes.count = ND; holes.receiveShadow = true; for (let i = 0; i < ND; i++) { holes.setMatrixAt(i, HIDE); holes.setColorAt(i, _c.setRGB(1, 1, 1)); } let di = 0;
  function hole(p, n, size, tint) { _q.setFromUnitVectors(Z, n); _q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6.28)); holes.setMatrixAt(di, _m.compose(_p.copy(p).addScaledVector(n, 0.012), _q, _s.setScalar(size))); holes.setColorAt(di, _c.setHex(tint)); di = (di + 1) % ND; holes.instanceMatrix.needsUpdate = true; holes.instanceColor.needsUpdate = true; }

  // ---- where it lands. n: the surface's direction; d: the bullet's
  function impact(p, n, surface = 'wall', d = null, k = 1) {
    const { x, y, z } = p, N = Math.max(1, Math.round(k * (Q < 0.7 ? 0.6 : 1) * 4)), jet = (num, v0, v1, spread, size, life, r, g, b, grow, grav) => { for (let i = 0; i < num; i++) { const v = rand(v0, v1); smoke.emit(x + n.x * 0.05, y + n.y * 0.05, z + n.z * 0.05, n.x * v + rand(-spread, spread), n.y * v + rand(-spread * 0.4, spread), n.z * v + rand(-spread, spread), rand(size * 0.6, size * 1.3), rand(life * 0.6, life * 1.4), r, g, b, grow, grav); } };
    if (surface === 'metal') { const rx = d ? d.x - 2 * (d.x * n.x + d.z * n.z) * n.x : n.x, rz = d ? d.z - 2 * (d.x * n.x + d.z * n.z) * n.z : n.z; for (let i = 0; i < 9 * k; i++) { const v = rand(3, 13); fire.emit(x, y, z, rx * v + rand(-3, 3), rand(-1, 5), rz * v + rand(-3, 3), rand(0.018, 0.045), rand(0.12, 0.4), 1, 0.82, 0.5, 0, 16); } jet(1, 0.4, 1, 0.3, 0.1, 0.35, 0.5, 0.5, 0.5, 0.7, 0); return; }
    if (surface === 'dirt') { jet(N, 1.6, 4.6, 0.7, 0.2, 0.75, 0.47, 0.38, 0.27, 1.3, 0.5); jet(1, 0.3, 0.8, 0.5, 0.35, 1.3, 0.55, 0.46, 0.34, 1.4, 0.05); if (Math.random() < 0.6 * Q) FX.chips(x, y, z, 1, 0x5b4630, 3, 0.045, 5); hole(p, n, rand(0.1, 0.16), 0x5a4632); return; }
    if (surface === 'asphalt') { jet(N, 0.9, 2.8, 0.5, 0.13, 0.5, 0.42, 0.42, 0.43, 0.9, 0.2); for (let i = 0; i < 3; i++) fire.emit(x, y, z, n.x * 2 + rand(-3, 3), rand(1, 4), n.z * 2 + rand(-3, 3), rand(0.016, 0.035), rand(0.08, 0.2), 1, 0.8, 0.45, 0, 16); hole(p, n, rand(0.07, 0.1), 0x8e8e90); return; }
    jet(N, 1.4, 4.2, 0.55, 0.15, 0.6, 0.78, 0.74, 0.67, 1.1, 0.25); jet(2, 0.3, 0.9, 0.25, 0.26, 1.5, 0.8, 0.77, 0.7, 1.1, 0.04); if (Math.random() < 0.7 * Q) FX.chips(x + n.x * 0.1, y - 0.2, z + n.z * 0.1, 1 + (Math.random() * 2 | 0), 0xb7ab98, 1.8, 0.035, 5); hole(p, n, rand(0.085, 0.13), 0xffffff);
  }
  function update(dt) {
    for (const f of flashes) if (f.t > 0 && (f.t -= dt) <= 0) f.a.visible = f.b.visible = false; heat = Math.max(0, heat - dt * 0.55);
    for (let i = wires.length - 1; i >= 0; i--) if ((wires[i].t -= dt) <= 0) { scene.remove(wires[i].l); wires[i].l.geometry.dispose(); wires.splice(i, 1); }
    stepCases(dt); stepTracers(dt);
  }
  // programs: all of these are in the scene from the start; the flash and the case are shown once so they compile on the loading screen
  function warm(on) { for (const f of flashes) { f.a.visible = f.b.visible = on; f.a.position.copy(camera.position).y -= 50; f.b.position.copy(f.a.position); } }
  return { muzzle, barrelSmoke, casing, tracer, wire, impact, hole, update, warm, get heat() { return heat; } };
}
