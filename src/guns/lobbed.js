// What you throw or launch, from the hand or the tube until it goes off: grenade, sticky bomb, smoke for an airstrike, rocket and 40 mm round, each the shop's own model at its own size. They
// fly, knock against what is really there (a car's bodywork, a wall, the floor of the room you're in, the ranges' banks), roll, lie still or cling, and leave smoke that belongs to them.
//
//   const L = createLobbed({ THREE, scene, X, build, meet, floorAt, boom, sound, beep, call, waterAt, splash, gravity })
//     X: src/guns/fx.js     build(id): the model     meet(o, d, len, mine) -> null or { t, n, car, what, soft }     boom(x, y, z, R)     sound(name, vol, p)     call(x, z): the airstrike is on its way
//   L.go(kind, from, dir, carry, own)   kind: rocket gl grenade sticky flare; carry: the speed of the car it's thrown from; own: that car, which it doesn't hit on its way out
//   L.update(dt)     L.detonate() -> how many stickies     L.drop(x, z, t): a bomb that lands there in t seconds     L.list: what is under way { kind, m, vel } (src/games/hide.js steers rockets)

const SPEC = { // r: how thick; e: how it bounces off something hard; R: how big the bang; fuse: seconds
  grenade: { r: 0.034, e: 0.36, R: 7, fuse: 2.4 }, sticky: { r: 0.02, e: 0, R: 8, fuse: 1e9 }, flare: { r: 0.02, e: 0.3, R: 0, fuse: 1.6 }, rocket: { r: 0.05, e: 0, R: 9, fuse: 6 }, gl: { r: 0.02, e: 0, R: 7, fuse: 6 } };

export function createLobbed(o) {
  const { THREE, scene, X } = o, V3 = THREE.Vector3, UP = new V3(0, 1, 0), list = [], falling = [], rand = (a, b) => a + Math.random() * (b - a), G = o.gravity ?? 11.5, _d = new V3(), _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), sound = o.sound || (() => { }), few = (o.quality ?? 1) < 0.7;

  // ---------------------------------------------------------------- the things themselves
  const lathe = (P, seg = 16) => new THREE.LatheGeometry(P.map(([z, r]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2), own = {};
  const shell = () => { if (own.gl) return own.gl; const g = new THREE.Group(), a = new THREE.Mesh(lathe([[-0.02, 0.0001], [-0.02, 0.0185], [-0.016, 0.02], [0.012, 0.02], [0.013, 0.0192]]), new THREE.MeshStandardMaterial({ color: 0xc9a05a, roughness: 0.35, metalness: 0.9 })), b = new THREE.Mesh(lathe([[0.012, 0.0192], [0.022, 0.0186], [0.034, 0.0145], [0.043, 0.0075], [0.046, 0.0001]]), new THREE.MeshStandardMaterial({ color: 0x55603a, roughness: 0.55, metalness: 0.15 })); a.castShadow = b.castShadow = true; g.add(a, b); return (own.gl = g); };
  const bomb = () => { if (own.bomb) return own.bomb; const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: 0x3f4632, roughness: 0.6, metalness: 0.2 }); g.add(new THREE.Mesh(lathe([[-0.95, 0.001], [-0.9, 0.05], [-0.4, 0.13], [0.2, 0.165], [0.7, 0.12], [0.95, 0.03], [0.98, 0.001]], 18), M)); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.3), M); f.position.z = -0.8; f.rotation.z = i * Math.PI / 4; g.add(f); } g.traverse(q => { q.castShadow = true; }); return (own.bomb = g); };
  const rocket = () => { if (own.rocket) return own.rocket; const g = new THREE.Group(), launcher = o.build('rpg'), M = launcher.userData.mag; if (M) { const r = M.clone(true); r.visible = true; r.position.set(0, -0.055, -0.74); g.add(r); } return (own.rocket = g); };
  // a rocket's flame: what burns behind the nozzle, hot at the start of it
  const plumeM = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d'), D = x.getImageData(0, 0, 32, 128); if (D && D.data && x.putImageData) { for (let j = 0; j < 128; j++) for (let i = 0; i < 32; i++) { const t = j / 127, u = Math.abs(i - 15.5) / 15.5, w = 0.3 + 0.55 * Math.sin(Math.min(1, t * 2.2) * 1.57) * (1 - t * 0.55), b = Math.max(0, 1 - u / w) * (1 - t) ** 1.4 * (0.75 + 0.25 * Math.cos(t * 34)), k = (j * 32 + i) * 4; D.data[k] = 255 * Math.min(1, b * 1.6); D.data[k + 1] = 255 * Math.min(1, b * b * 1.35); D.data[k + 2] = 255 * Math.min(1, b * b * b * 1.1); D.data[k + 3] = 255; } x.putImageData(D, 0, 0); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(5, 4.2, 3.6), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); })(), plumeG = new THREE.PlaneGeometry(0.16, 1).translate(0, -0.5, 0).rotateX(Math.PI / 2);
  const model = k => { if (k === 'rocket') { const g = rocket().clone(true), p = new THREE.Group(); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(plumeG, plumeM); q.rotation.z = i * Math.PI / 3; p.add(q); } p.position.z = -0.24; g.add(p); g.userData.plume = p; return g; } if (k === 'gl') return shell().clone(true); return o.build(k === 'flare' ? 'airstrike' : k); };

  // ---------------------------------------------------------------- on its way
  function go(kind, from, dir, carry = null, mine = null) {
    const S = SPEC[kind] || SPEC.grenade, m = model(kind), vel = kind === 'rocket' ? dir.clone().multiplyScalar(75) : kind === 'gl' ? dir.clone().multiplyScalar(42).add(_a.set(0, 4, 0)) : dir.clone().multiplyScalar(19).add(_a.set(0, 6.5, 0)); if (carry) vel.add(carry);
    m.position.copy(from); if (kind === 'rocket' || kind === 'gl') m.lookAt(_a.copy(from).add(vel)); else m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); scene.add(m);
    const P = { kind, m, vel, S, t: 0, fuse: S.fuse, spin: new V3(rand(-9, 9), rand(-4, 4), rand(-9, 9)), rest: false, on: null, mine, owe: 0, run: 0, hits: 0 }; list.push(P); return P;
  }
  function lie(P, n) { // down on what it met, flat to it
    P.rest = true; P.vel.set(0, 0, 0); if (P.kind === 'sticky') { _q.setFromUnitVectors(UP, n); P.m.quaternion.setFromAxisAngle(UP, rand(0, 6.28)).premultiply(_q); }
  }
  function move(P, dt) { // -> what it met, when that sets it off
    const p = P.m.position, S = P.S; let left = dt; P.touch = false;
    for (let i = 0; i < 4 && left > 1e-4; i++) {
      const v = P.vel.length(); if (v < 1e-3) return null; _d.copy(P.vel).divideScalar(v); const h = o.meet(p, _d, v * left + S.r, P.t < 0.6 ? P.mine : null);
      if (!h) { p.addScaledVector(_d, v * left); return null; } const run = Math.max(0, h.t - S.r); p.addScaledVector(_d, run); left -= run / v;
      if (P.kind === 'rocket' || P.kind === 'gl') return h;
      p.addScaledVector(h.n, S.r * Math.max(0, 1 + _d.dot(h.n))); P.touch = true; const vn = P.vel.dot(h.n), hard = -vn;
      if (P.kind === 'sticky') { if (h.car) { const g = h.car.m.g; g.updateWorldMatrix(true, false); lie(P, h.n); _m.copy(g.matrixWorld).invert(); P.on = { v: h.car, m: h.car.m, p: p.clone().applyMatrix4(_m), q: P.m.quaternion.clone().premultiply(_q.setFromRotationMatrix(_m)) }; } else lie(P, h.n); sound('dirt', 0.35, p); if (o.beep) o.beep(1200, p); return null; }
      if (vn >= 0) { P.vel.addScaledVector(h.n, 0.05); continue; } const e = hard > 0.7 ? S.e * (h.soft ? 0.45 : 1) : 0; P.vel.addScaledVector(h.n, -vn * (1 + e)); if (hard > 0.7) { P.vel.multiplyScalar(h.soft ? 0.6 : 0.8); P.spin.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(Math.min(22, hard * 3)); if (P.hits++ < 9) sound(h.soft ? 'dirt' : h.what === 'glass' ? 'clay' : h.what === 'wood' ? 'wood' : 'metal', Math.min(0.5, hard * 0.05), p); if (h.soft && hard > 3) X.impact(_a.copy(p).addScaledVector(h.n, -S.r), h.n, 'dirt', _d, 0.25, false); }
      else { P.vel.multiplyScalar(Math.exp(-left * (h.soft ? 5 : 1.5))); P.spin.crossVectors(h.n, P.vel).divideScalar(S.r); if (h.n.y > 0.94 && P.vel.length() < 0.22) { lie(P, h.n); return null; } } // it rolls
    }
    return null;
  }
  const puffAt = (p, vx, vy, vz, life, s0, s1, c, dens, drag) => X.puff(p.x, p.y, p.z, vx, vy, vz, life, s0, s1, c[0], c[1], c[2], dens, drag);
  function trail(P, was, dt) { // smoke: laid along the way it went, as thick at sixty frames a second as at twenty
    const p = P.m.position, k = P.kind;
    if (k === 'rocket') { const D = was.distanceTo(p), gap = few ? 0.9 : 0.34; P.run += D; _b.subVectors(p, was).divideScalar(D || 1); while (P.run > gap) { P.run -= gap; _a.copy(p).addScaledVector(_b, -P.run - 0.4); const s = rand(0.35, 0.8), g = rand(0.56, 0.66); puffAt(_a, -_b.x * 5 + rand(-0.6, 0.6), -_b.y * 5 + rand(-0.4, 0.8), -_b.z * 5 + rand(-0.6, 0.6), rand(1.1, 2.6), 0.07, s, [g, g * 0.985, g * 0.96], 0.4, 2.4); if (Math.random() < 0.3) X.spark(_a.x, _a.y, _a.z, -_b.x * 14 + rand(-2, 2), -_b.y * 14 + rand(-2, 2), -_b.z * 14 + rand(-2, 2), rand(0.1, 0.35), 0.0022, 2100, 3); } const u = P.m.userData.plume; if (u) u.scale.set(rand(0.8, 1.2), rand(0.8, 1.2), rand(0.8, 1.35)); if (X.lightUp) X.lightUp(p.x - _b.x * 0.6, p.y - _b.y * 0.6, p.z - _b.z * 0.6, 22, 0.06); return; }
    P.owe += dt; if (k === 'gl') { while (P.owe > 0.02) { P.owe -= 0.02; if (P.t < 0.5) puffAt(_a.lerpVectors(p, was, Math.random()), 0, 0.1, 0, rand(0.4, 0.9), 0.02, 0.14, [0.66, 0.66, 0.67], 0.1, 1.5); } return; }
    if (k === 'grenade') { while (P.owe > 0.03) { P.owe -= 0.03; puffAt(_a.lerpVectors(p, was, Math.random()), rand(-0.05, 0.05), 0.15, rand(-0.05, 0.05), rand(0.35, 0.8), 0.008, 0.06, [0.7, 0.7, 0.71], 0.13, 1.2); } return; }
    if (k === 'flare') { const lit = P.t > 0.5, gap = few ? 0.09 : 0.045; while (P.owe > gap) { P.owe -= gap; if (!lit) continue; const a = P.called ? 1 : 0.55, s = rand(0.8, 1.7) * a; puffAt(_a.lerpVectors(p, was, Math.random()), rand(-0.5, 0.5), rand(0.8, 1.9), rand(-0.5, 0.5), rand(1.8, 3.8), 0.05, s, [rand(0.5, 0.6), rand(0.12, 0.2), rand(0.11, 0.17)], 0.34, 1.1); } } // dyed smoke, low and thick
  }
  function gone(i) { const P = list[i]; scene.remove(P.m); list.splice(i, 1); }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const P = list[i], p = P.m.position, S = P.S; P.t += dt; P.fuse -= dt; _b.copy(p); const was = P.was ? P.was.copy(p) : (P.was = p.clone());
      if (P.on) { const { v, m } = P.on; if (v.removed || v.m !== m) { P.on = null; P.rest = false; } else { m.g.updateWorldMatrix(true, false); p.copy(P.on.p).applyMatrix4(m.g.matrixWorld); P.m.quaternion.copy(P.on.q).premultiply(_q.setFromRotationMatrix(m.g.matrixWorld)); } } // on a car: it goes where the car goes
      else if (!P.rest) { if (P.kind !== 'rocket') P.vel.y -= G * dt; const h = move(P, dt); if (h) { const at = p.clone(); gone(i); o.boom(at.x, Math.max(at.y, o.floorAt(at.x, at.z, at.y) + 0.3), at.z, S.R); continue; }
        const w = P.vel.y < 0 && o.waterAt ? o.waterAt(p.x, p.z, p.y) : null; if (w !== null && P.kind !== 'rocket' && !P.wet) { P.wet = true; if (o.splash) o.splash(p.x, w, p.z); P.vel.multiplyScalar(0.18); } if (P.wet) P.vel.multiplyScalar(Math.exp(-dt * 3));
        if (P.kind === 'gl') P.m.lookAt(_a.copy(p).add(P.vel)); else if (P.kind !== 'rocket') { const s = P.spin.length(); if (s > 0.01) P.m.quaternion.premultiply(_q.setFromAxisAngle(_a.copy(P.spin).divideScalar(s), Math.min(s * dt, 1.2))); } }
      if (!P.wet) trail(P, was, dt);
      if (P.kind === 'sticky' && P.rest && (P.blink = (P.blink || 0) - dt) < 0) { P.blink = 0.8; _a.set(0.011, 0.034, 0.0105).applyQuaternion(P.m.quaternion).add(p); if (X.glint) X.glint(_a, 0.05, 1500, 5, 0.12); }
      if (P.fuse > 0) continue;
      if (P.kind === 'flare') { if (!P.called) { P.called = true; P.fuse = 13; if (o.call) o.call(p.x, p.z); } else gone(i); continue; } // it goes on smoking while they come
      const at = p.clone(); gone(i); o.boom(at.x, at.y + 0.2, at.z, S.R || 7);
    }
    for (let i = falling.length - 1; i >= 0; i--) { const F = falling[i]; F.t -= dt; if (F.t <= 0) { if (F.m) scene.remove(F.m); falling.splice(i, 1); o.boom(F.x, F.y + 0.3, F.z, F.R); continue; } if (F.t > 0.9) continue; if (!F.m) { F.m = bomb().clone(true); scene.add(F.m); } F.m.position.set(F.x - F.t * 48, F.y + F.t * 170, F.z - F.t * 30); F.m.lookAt(F.x, F.y, F.z); } // down out of the sky, a little aslant
  }
  function detonate() { let n = 0; for (const P of list) if (P.kind === 'sticky') { P.fuse = 0.05 + n * 0.08; n++; } return n; }
  return { go, update, detonate, list, drop(x, z, t, R = 11) { falling.push({ x, y: o.floorAt(x, z), z, t, R, m: null }); }, get coming() { return falling.length; }, model, SPEC };
}
