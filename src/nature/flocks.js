// Flocks of birds, the ones a winter afternoon in Poway has: European starlings in tight flocks over lawns, parks and
// fields (and at dusk the big murmurations that wheel over open ground before they go to roost), rock pigeons in town
// (parking lots, plazas, the strip malls), and American crows, a loose family group of a few.
//
// A flock is on the ground feeding (walking, pecking, now and then hopping) or in the air. Come close (or shoot, or set
// something off) and it goes up all at once, the nearest birds first, wheels about, and comes down somewhere else out of
// your way. In the air the birds flock the way Reynolds' boids do: each keeps clear of its nearest neighbours, turns
// with them and keeps to the middle of the ones it can see, and the whole flock follows a point that wanders (or the
// spot it's landing on). Wings flap in the vertex shader: one instanced mesh a species, a few draw calls for every bird.
//
//   const F = createFlocks(H)   F.update(dt)   F.startle(x, z, r)   F.meshes (for warming the shaders)
//   F.spawn(kind, x, z, inTheAir, murmuration)   a flock there now (for tests)
//   H: { THREE, scene, groundAt(x, z), surfaceAt(x, z) (roads and paving too), cover(x, z) -> [lawn, brush, dry, tall] | null, onRoad(x, z), built(x, z) 0..1,
//        focus() -> {x, z}, hour(), q: how many (1 on High) }
export function createFlocks(H) {
  const { THREE } = H, TAU = Math.PI * 2, rnd = Math.random, q = H.q ?? 1;
  const gAt = H.surfaceAt || H.groundAt; // what a bird stands on: the paving and the road as well as the land
  // the ground under a bird in the air needn't be exact: kept per 4 m cell (the game's own lookup is ~2 us, and a few
  // hundred birds asked every frame)
  const gC = new Map(), gq = (x, z) => { const k = Math.floor(x / 4) * 65536 + Math.floor(z / 4); let y = gC.get(k); if (y === undefined) { if (gC.size > 6000) gC.clear(); y = gAt(x, z); gC.set(k, y); } return y; };
  // ---- the species: size (body length, m), how many, how they fly
  const SP = {
    starling: { len: 0.21, span: 0.38, n: [26, 60], dusk: [150, 240], speed: 13, near: 4.5, sep: 0.75, kA: 1.6, kC: 0.9, kS: 9, alt: [18, 45], flush: 13, freq: 15, glide: 0.35,
      col: [0x1d1b20, 0x2a2622, 0x16151a], leg: 0.032, head: 0.6, beak: 0.2, beakC: [0.2, 0.18, 0.15], legC: [0.45, 0.3, 0.26], stand: -0.25, wants: (c, b) => c[0] > 0.35 && c[3] < 0.4, max: 2 }, // short turf: lawns, parks, playing fields
    pigeon: { len: 0.32, span: 0.64, n: [10, 24], speed: 11, near: 5, sep: 1.1, kA: 1.2, kC: 0.6, kS: 8, alt: [10, 26], flush: 7, freq: 9, glide: 0.5,
      col: [0x8d909a, 0x7c8089, 0x9a9ba3, 0x5b5f69, 0x8a7766, 0xd8d6d2], leg: 0.045, head: 0.5, beak: 0.07, beakC: [0.16, 0.15, 0.16], legC: [0.72, 0.34, 0.36], stand: -0.12, wants: (c, b) => b > 0.45 && c[3] < 0.25 && c[1] < 0.35, max: 2 }, // paving in town: lots, plazas, sidewalks
    crow: { len: 0.45, span: 0.9, n: [3, 8], speed: 8.5, near: 12, sep: 3.5, kA: 0.5, kC: 0.25, kS: 6, alt: [14, 34], flush: 24, freq: 4.5, glide: 0.45,
      col: [0x111214, 0x141417, 0x0e0e10], leg: 0.06, head: 0.58, beak: 0.15, beakC: [0.05, 0.05, 0.055], legC: [0.06, 0.06, 0.065], stand: -0.18, wants: (c, b) => (c[0] > 0.2 || b > 0.3) && c[3] < 0.5, max: 1 },
  };
  const R0 = 70, R1 = 230;
  // ---- a bird, standing on its feet at the origin, facing +z: a full chest and a narrower rump, a round head up on the
  // front of the body, beak, eyes, a tail fan, two legs, and wings in two panels (arm and hand) that flap from the
  // shoulder and fold along the back. aW per vertex: wing side (-1, 1; 0 for the body), how far out along the wing (legs:
  // -1, tucked up in flight), and 1 where the colour is its own (beak, eyes, legs) rather than the bird's.
  function birdGeometry(s, kind) {
    const pos = [], col = [], aw = [], idx = [];
    const v = (x, y, z, c, side = 0, out = 0, keep = 0) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); aw.push(side, out, keep); return pos.length / 3 - 1; };
    const L = s.len, Wd = L * 0.2, LL = s.leg, y0 = LL + Wd * 0.95, C = (r, g = r, b = r) => [r, g, b];
    const spk = (k) => { const h = Math.sin(k * 91.7 + 13.1) * 43758.5; return h - Math.floor(h); };
    // what each part looks like, as a multiple of the bird's own colour (each species its markings)
    const paint = (part, t, up, k) => {
      if (kind === 'pigeon') {
        if (part === 'head') return C(0.62, 0.66, 0.7);
        if (part === 'body') return t > 0.22 ? (up > -0.2 ? C(0.62, 0.78, 0.7) : C(0.78, 0.64, 0.8)) : t < -0.3 ? C(1.12) : up < -0.4 ? C(0.95) : C(1.04); // a green and purple sheen on the neck, a pale rump
        if (part === 'tail') return t > 0.75 ? C(0.32) : C(0.82);
        if (part === 'arm') return (t > 0.25 && t < 0.38) || (t > 0.5 && t < 0.62) ? C(0.3) : C(1.08); // the two black wing bars
        if (part === 'hand') return C(0.55);
      } else if (kind === 'starling') { // winter plumage: the dark gloss speckled buff and white
        const sp = spk(k) > 0.72 ? 2.6 + spk(k + 7) * 1.6 : 1;
        if (part === 'head') return C(sp > 1 ? 2.2 : 1);
        if (part === 'arm' || part === 'hand') return part === 'hand' ? C(1.3, 1.15, 1) : C(1.15 * Math.min(sp, 2), 1.08 * Math.min(sp, 2), Math.min(sp, 2));
        if (part === 'tail') return C(1.2);
        return C(sp, sp * 0.96, sp * 0.86);
      } else { if (part === 'hand') return C(1.35); return C(part === 'body' && up < -0.3 ? 0.9 : 1); }
      return C(1);
    };
    // body: rings along z; the chest sits low and full, the neck rises at the front
    const rings = [[-0.46, 0.16, 0.18], [-0.34, 0.5, 0.1], [-0.18, 0.84, 0.02], [0, 1, -0.05], [0.16, 1.0, -0.04], [0.28, 0.8, 0.1], [0.37, 0.52, 0.34]], N = 10, R = [];
    rings.forEach(([t, r, dy], ri) => { const row = []; for (let k = 0; k < N; k++) { const a = k / N * TAU, up = Math.sin(a);
      row.push(v(Math.cos(a) * Wd * r * 0.9, y0 + up * Wd * r * 1.12 + dy * Wd, t * L, paint('body', t, up, ri * N + k))); } R.push(row); });
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < N; k++) { const a = R[i][k], b = R[i][(k + 1) % N], c = R[i + 1][k], d = R[i + 1][(k + 1) % N]; idx.push(a, c, b, b, c, d); }
    const tailC = v(0, y0 + 0.18 * Wd, -0.5 * L, paint('body', -0.5, 0, 1)); for (let k = 0; k < N; k++) idx.push(tailC, R[0][k], R[0][(k + 1) % N]);
    // head: a ball up on the front of the body
    const hr = Wd * s.head, hc = [0, y0 + Wd * 0.92, 0.38 * L + hr * 0.35], HR = [];
    for (let la = 0; la <= 5; la++) { const row = [], th = la / 5 * Math.PI; for (let lo = 0; lo < 8; lo++) { const ph = lo / 8 * TAU;
      row.push(v(hc[0] + Math.sin(th) * Math.cos(ph) * hr * 0.9, hc[1] + Math.cos(th) * hr, hc[2] + Math.sin(th) * Math.sin(ph) * hr * 1.05, paint('head', 0, Math.cos(th), la * 8 + lo + 300))); } HR.push(row); }
    for (let la = 0; la < 5; la++) for (let lo = 0; lo < 8; lo++) { const a = HR[la][lo], b = HR[la][(lo + 1) % 8], c = HR[la + 1][lo], d = HR[la + 1][(lo + 1) % 8]; idx.push(a, b, c, b, d, c); }
    // beak (pigeons a short one with the pale cere, starlings long and pointed, crows heavy) and the eyes
    const bk = s.beakC, bl = s.beak * L, bz = hc[2] + hr * 0.95, by = hc[1] - hr * 0.15, bw = hr * (kind === 'crow' ? 0.42 : 0.3);
    const tip = v(0, by - bl * 0.12, bz + bl, bk, 0, 0, 1), q0 = v(-bw, by, bz - bw * 0.3, bk, 0, 0, 1), q1 = v(bw, by, bz - bw * 0.3, bk, 0, 0, 1), q2 = v(0, by + bw * 0.9, bz - bw * 0.5, bk, 0, 0, 1), q3 = v(0, by - bw * 0.8, bz - bw * 0.3, bk, 0, 0, 1);
    idx.push(tip, q2, q0, tip, q1, q2, tip, q3, q1, tip, q0, q3);
    const eye = kind === 'pigeon' ? [0.85, 0.42, 0.12] : [0.05, 0.04, 0.04];
    for (const sd of [-1, 1]) { const ex = sd * hr * 0.86, ey = hc[1] + hr * 0.22, ez = hc[2] + hr * 0.38, er = hr * 0.2;
      const e0 = v(ex, ey + er, ez, eye, 0, 0, 1), e1 = v(ex, ey - er * 0.7, ez + er, eye, 0, 0, 1), e2 = v(ex, ey - er * 0.7, ez - er, eye, 0, 0, 1); idx.push(e0, e1, e2, e0, e2, e1); }
    // tail: a fan of two-sided sheets
    const ty = y0 + Wd * 0.2, tw0 = Wd * 0.45, tw1 = Wd * (kind === 'crow' ? 1.0 : 1.25), tz0 = -0.4 * L, tz1 = -(kind === 'starling' ? 0.66 : 0.8) * L;
    const t0 = v(-tw0, ty, tz0, paint('tail', 0)), t1 = v(tw0, ty, tz0, paint('tail', 0)), t2 = v(-tw1, ty + Wd * 0.1, tz1, paint('tail', 1)), t3 = v(tw1, ty + Wd * 0.1, tz1, paint('tail', 1)), tm = v(0, ty, tz0 + (tz1 - tz0) * 0.55, paint('tail', 0.5));
    idx.push(t0, t2, tm, t0, tm, t2, t1, tm, t3, t1, t3, tm, t2, t3, tm, t2, tm, t3);
    // legs: two thin crossed strips and a forward toe, tucked up in flight
    const lc = s.legC;
    for (const sd of [-1, 1]) { const lx = sd * Wd * 0.32, lz = 0.06 * L, w = Math.max(0.004, L * 0.018), top = y0 - Wd * 0.55;
      const a = v(lx - w, top, lz, lc, 0, -1, 1), b = v(lx + w, top, lz, lc, 0, -1, 1), c = v(lx - w, 0, lz, lc, 0, -1, 1), d = v(lx + w, 0, lz, lc, 0, -1, 1);
      const e = v(lx, top, lz - w, lc, 0, -1, 1), f = v(lx, top, lz + w, lc, 0, -1, 1), g2 = v(lx, 0, lz - w, lc, 0, -1, 1), h = v(lx, 0, lz + w, lc, 0, -1, 1);
      idx.push(a, c, b, b, c, d, a, b, c, b, d, c, e, g2, f, f, g2, h, e, f, g2, f, h, g2);
      const t = v(lx, 0.002, lz + L * 0.12, lc, 0, -1, 1), u = v(lx - w * 1.5, 0.002, lz, lc, 0, -1, 1), x = v(lx + w * 1.5, 0.002, lz, lc, 0, -1, 1); idx.push(t, u, x, t, x, u); }
    // wings: from the shoulder (top of the body's side) an arm panel and a hand panel out to the tip
    const half = s.span / 2, rx = Wd * 0.78, ry = y0 + Wd * 0.55;
    for (const side of [-1, 1]) {
      const r0 = v(side * rx, ry, 0.16 * L, paint('arm', 0), side, 0), r1 = v(side * rx, ry, -0.2 * L, paint('arm', 1), side, 0);
      const m0 = v(side * half * 0.48, ry, 0.13 * L, paint('arm', 0.3), side, 0.48), m1 = v(side * half * 0.48, ry, -0.27 * L, paint('arm', 0.55), side, 0.48);
      const tp = v(side * half, ry, -0.1 * L, paint('hand', 1), side, 1), tq = v(side * half * 0.8, ry, -0.33 * L, paint('hand', 1), side, 0.8);
      idx.push(r0, m0, r1, r0, r1, m0, r1, m0, m1, r1, m1, m0, m0, tp, m1, m0, m1, tp, m1, tp, tq, m1, tq, tp);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.userData.joints = [rx, ry, y0 - Wd * 0.55, half]; return g;
  }
  // the flap: each wing turns about its shoulder, the hand further than the arm; folded, it lies along the side of the
  // body with the tips crossed over the rump. Legs fold up under the body in flight.
  const U = { uT: { value: 0 } };
  function birdMaterial(joints) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    const J = new THREE.Vector4(...joints);
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = U.uT; sh.uniforms.uJ = { value: J };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aW; attribute vec4 aB; uniform float uT; uniform vec4 uJ; // aB: flap phase, amplitude, beats a second, folded 0..1; uJ: shoulder x, y, hip y, half span
        float wAng() { return (sin(uT * aB.z * 6.2832 + aB.x) * aB.y + aB.y * .2) * (.7 + .5 * aW.y) * (1. - aB.w); }
        vec3 birdAt(vec3 p) {
          if (aW.y < -.5) { p.y = mix(uJ.z, p.y, aB.w); p.z -= (1. - aB.w) * (uJ.z - p.y) * .8; return p; }        // legs: tucked in flight
          if (aW.x == 0.) return p;
          float sd = aW.x, ext = abs(p.x) - uJ.x;
          vec3 q = p; ext *= mix(1., .05, aB.w); q.z -= aB.w * aW.y * uJ.w * .62; q.y += aB.w * aW.y * uJ.w * .05;     // folding
          float a = wAng(), c = cos(a), s = sin(a);
          q.x = sd * (uJ.x + ext * c); q.y += ext * s; return q; }`)
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; if (aW.x != 0. && aW.y > -.5) { float a = wAng(); objectNormal = normalize(vec3(-sin(a) * aW.x, cos(a), 0.)) * (normal.y < 0. ? -1. : 1.); }`)
        .replace('#include <begin_vertex>', 'vec3 transformed = birdAt(position);')
        .replace('#include <color_vertex>', `vColor = vec3(1.); vColor *= color;
          #ifdef USE_INSTANCING_COLOR
          if (aW.z < .5) vColor *= instanceColor.xyz;
          #endif`);
    };
    m.side = THREE.DoubleSide; return m;
  }
  const meshes = {}, pools = {};
  for (const [k, s] of Object.entries(SP)) {
    const cap = Math.ceil((s.dusk ? s.dusk[1] : s.n[1]) * s.max * Math.max(1, q));
    const g = birdGeometry(s, k), aB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); aB.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aB', aB);
    const m = new THREE.InstancedMesh(g, birdMaterial(g.userData.joints), cap); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.name = 'flock:' + k;
    H.scene.add(m); meshes[k] = m; pools[k] = { cap, aB };
  }
  // ---- the flocks
  const flocks = [];
  const cvr = (x, z) => H.cover(x, z), dusk = () => { const h = H.hour(); return h > 16.1 && h < 17.4; }, day = () => { const h = H.hour(); return h > 6.6 && h < 17.4; };
  function groundSpot(s, f, near = R0, far = R1, away = null) { // a patch of land the species likes, out of sight in the ring (or away from you)
    for (let k = 0; k < 16; k++) {
      const a = away != null ? away + (rnd() - 0.5) * 1.6 : rnd() * TAU, d = near + rnd() * (far - near), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d;
      if (H.onRoad(x, z)) continue; const c = cvr(x, z); if (!c) continue;
      if (s.wants(c, H.built(x, z))) return { x, z };
    }
    return null;
  }
  function makeFlock(kind, x, z, air, big) {
    const s = SP[kind], n = Math.round((big ? s.dusk[0] + rnd() * (s.dusk[1] - s.dusk[0]) : s.n[0] + rnd() * (s.n[1] - s.n[0])) * q);
    const F = { kind, s, x, z, birds: [], state: air ? 'fly' : 'ground', t: 0, flyT: 10 + rnd() * 14, life: 0, big, tgt: new THREE.Vector3(x, 0, z), ph: rnd() * TAU, leave: false };
    const gy = gAt(x, z), alt = s.alt[0] + rnd() * (s.alt[1] - s.alt[0]), patch = 2 + Math.sqrt(n) * (kind === 'crow' ? 3 : 0.9);
    F.patch = patch; F.alt = big ? alt + 15 : alt;
    const hd = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * patch, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
      const b = { p: new THREE.Vector3(bx, air ? gy + F.alt + (rnd() - 0.5) * 6 : gAt(bx, bz), bz), v: new THREE.Vector3(), yaw: rnd() * TAU, roll: 0, pitch: 0,
        st: air ? 'fly' : 'ground', delay: 0, ph: rnd() * TAU, amp: 0.9, fold: air ? 0 : 1, peck: rnd() * 3, hop: 0, walk: 0, col: s.col[(rnd() * s.col.length) | 0], seen: [] };
      if (air) b.v.set(Math.sin(hd), 0, Math.cos(hd)).multiplyScalar(s.speed).add(new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5));
      F.birds.push(b);
    }
    if (air) { F.tgt.set(x + Math.sin(hd) * 80, gy + F.alt, z + Math.cos(hd) * 80); }
    flocks.push(F); return F;
  }
  function flush(F, fromX, fromZ) { // up all at once, the nearest birds first, away from what scared them
    if (F.state !== 'ground' && F.state !== 'land') return;
    F.state = 'fly'; F.t = 0; F.flyT = 8 + rnd() * 14; F.landTries = 0;
    const away = Math.atan2(F.x - fromX, F.z - fromZ), gy = gAt(F.x, F.z);
    F.tgt.set(F.x + Math.sin(away) * 70, gy + F.alt, F.z + Math.cos(away) * 70);
    let dmin = 1e9; for (const b of F.birds) dmin = Math.min(dmin, Math.hypot(b.p.x - fromX, b.p.z - fromZ));
    for (const b of F.birds) {
      if (b.st === 'fly') continue;
      const d = Math.hypot(b.p.x - fromX, b.p.z - fromZ); b.st = 'up'; b.delay = Math.min(0.5, (d - dmin) * 0.05) + rnd() * 0.12;
      const ax = b.p.x - fromX, az = b.p.z - fromZ, l = Math.hypot(ax, az) || 1;
      b.v.set(ax / l * F.s.speed * 0.35 + (rnd() - 0.5) * 2, 3.5 + rnd() * 2.5, az / l * F.s.speed * 0.35 + (rnd() - 0.5) * 2);
    }
  }
  function startle(x, z, r = 60) { for (const F of flocks) if (Math.hypot(F.x - x, F.z - z) < r + F.patch) flush(F, x, z); }
  // ---- per frame
  let spawnT = 0, clock = 0, frame = 0;
  const _a = new THREE.Vector3(), _al = new THREE.Vector3(), _co = new THREE.Vector3(), _se = new THREE.Vector3(), _d = new THREE.Vector3();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
  function steerAir(F, b, dt, f) {
    const s = F.s, wide = F.big ? 2.4 : 1, near = s.near * wide, sep = s.sep * wide; _al.set(0, 0, 0); _co.set(0, 0, 0); _se.set(0, 0, 0); let n = 0;
    // neighbours: the nearest seven or so within sight (starlings keep to about seven, Ballerini et al. 2008), looked up
    // in the flock's grid of cells as wide as the sight (filled once a frame in update)
    // (asked every other frame, half the flock one frame and half the next; in between a bird keeps what it found)
    let cnt = 0; const G = F.grid, cs = F.cell, ix = Math.floor(b.p.x / cs), iy = Math.floor(b.p.y / cs), iz = Math.floor(b.p.z / cs);
    const reuse = ((frame + (b.ph * 100 | 0)) & 1) && b.nb;
    if (reuse) { _al.copy(b.nb[0]); _co.copy(b.nb[1]); _se.copy(b.nb[2]); n = b.nb[3]; }
    else for (let gx = ix - 1; gx <= ix + 1 && cnt < 9; gx++) for (let gy = iy - 1; gy <= iy + 1 && cnt < 9; gy++) for (let gz = iz - 1; gz <= iz + 1 && cnt < 9; gz++) {
      const L = G.get(gx * 92837111 ^ gy * 689287499 ^ gz * 283923481); if (!L) continue;
      for (let j = 0; j < L.length && cnt < 9; j++) { const o = L[j]; if (o === b) continue;
        _d.subVectors(b.p, o.p); const d2 = _d.lengthSq(); if (d2 > near * near) continue; cnt++;
        _al.add(o.v); _co.add(o.p); n++; if (d2 < sep * sep * 4) _se.addScaledVector(_d, sep / Math.max(0.05, d2)); } }
    if (!reuse) { if (!b.nb) b.nb = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), 0]; b.nb[0].copy(_al); b.nb[1].copy(_co); b.nb[2].copy(_se); b.nb[3] = n; }
    _a.set(0, 0, 0);
    if (n) { _al.multiplyScalar(1 / n).sub(b.v).multiplyScalar(s.kA); _co.multiplyScalar(1 / n).sub(b.p).multiplyScalar(s.kC / wide); _a.add(_al).add(_co).addScaledVector(_se, s.kS); }
    // the flock's point: wander (a figure of eight for a murmuration), or come down on the landing spot
    _d.subVectors(F.tgt, b.p); const dt2 = _d.length(), landing = F.state === 'land';
    const want = landing ? Math.min(s.speed, 1.5 + dt2 * 0.6) : s.speed;
    _d.multiplyScalar(want / Math.max(0.01, dt2)).sub(b.v).multiplyScalar(landing ? 1.6 : n ? 0.35 : 0.8); _a.add(_d);
    const gy = landing && Math.abs(b.p.x - F.tgt.x) + Math.abs(b.p.z - F.tgt.z) < F.patch * 2 + 4 ? gAt(b.p.x, b.p.z) : gq(b.p.x, b.p.z), hag = b.p.y - gy;
    if (!landing && hag < 8) _a.y += (8 - hag) * 1.5;                                  // keep off the ground (and the roofs, roughly)
    _a.x += (rnd() - 0.5) * 2; _a.y += (rnd() - 0.5) * 1; _a.z += (rnd() - 0.5) * 2;
    b.v.addScaledVector(_a, dt);
    const sp = b.v.length(), lo = landing ? 0.5 : s.speed * 0.55, hi = s.speed * 1.35;
    if (sp > hi) b.v.multiplyScalar(hi / sp); else if (sp < lo) b.v.multiplyScalar(lo / Math.max(0.01, sp));
    if (landing && hag < 0.6 && Math.hypot(b.p.x - F.tgt.x, b.p.z - F.tgt.z) < F.patch * 1.2) { b.st = 'ground'; b.p.y = gy; b.v.set(0, 0, 0); b.yaw += (rnd() - 0.5) * 2; b.walk = 0; return; }
    b.p.addScaledVector(b.v, dt);
    // look the way it flies, bank into turns; flap when climbing or slow, glide (starlings flap and glide) otherwise
    const yaw = Math.atan2(b.v.x, b.v.z); let dy = yaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    b.roll += (Math.max(-1, Math.min(1, -dy / Math.max(dt, 1e-3) * 0.18)) - b.roll) * Math.min(1, dt * 6); b.yaw = yaw;
    b.pitch = -Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z)) * 0.8;
    const climb = b.v.y > 0.8 || sp < s.speed * 0.8 || b.st === 'up', gl = Math.sin(clock * 0.9 + b.ph * 3) > 1 - s.glide * 2;
    b.amp += ((climb ? 1.0 : gl ? 0.05 : 0.75) - b.amp) * Math.min(1, dt * 5); b.fold += (0 - b.fold) * Math.min(1, dt * 8);
    if (landing && hag < 4) { b.amp += (1.1 - b.amp) * Math.min(1, dt * 6); b.pitch -= 0.5; } // flared, beating to stop
  }
  function stepGround(F, b, dt) {
    const s = F.s; b.fold += (1 - b.fold) * Math.min(1, dt * 6); b.amp *= Math.max(0, 1 - dt * 6); b.roll *= 0.9;
    b.peck -= dt;
    if (b.peck < 0) { b.walk = rnd() < 0.55 ? 0 : (F.kind === 'pigeon' ? 0.35 : 0.5) * (0.6 + rnd()); b.peck = 0.6 + rnd() * 2; b.yaw += (rnd() - 0.5) * 1.6; if (F.kind !== 'pigeon' && rnd() < 0.2) b.hop = 0.25; }
    const dx = b.p.x - F.x, dz = b.p.z - F.z; if (dx * dx + dz * dz > F.patch * F.patch) b.yaw = Math.atan2(-dx, -dz) + (rnd() - 0.5);
    const nx = b.p.x + Math.sin(b.yaw) * b.walk * dt, nz = b.p.z + Math.cos(b.yaw) * b.walk * dt, c = b.walk ? cvr(nx, nz) : null;
    if (c && (c[3] > 0.45 || c[1] > 0.5)) { b.yaw += Math.PI * (0.7 + rnd() * 0.6); b.walk *= 0.5; } else { b.p.x = nx; b.p.z = nz; } // not into tall grass or brush
    b.hop = Math.max(0, b.hop - dt); if (b.walk || b.gy === undefined) b.gy = gAt(b.p.x, b.p.z); b.p.y = b.gy + Math.sin(b.hop / 0.25 * Math.PI) * 0.08; // (asked again only when it moves)
    b.pitch = s.stand + (b.walk ? Math.sin(clock * 9 + b.ph) * 0.1 : Math.max(0, Math.sin(clock * 5 + b.ph * 7)) * 0.75); // a walk's head bob, or pecking (the whole bird tips forward)
  }
  function update(dt) {
    dt = Math.min(dt, 0.1); clock += dt; frame++; U.uT.value = clock;
    const f = H.focus(), dk = dusk(), dayNow = day();
    // spawn out of sight, a flock at a time
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = 1.5;
      const have = k => flocks.filter(F => F.kind === k && !F.leave).length;
      if (dayNow) for (const kind of ['starling', 'pigeon', 'crow']) {
        const s = SP[kind]; if (have(kind) >= Math.max(1, Math.round(s.max * Math.min(1, q)))) continue;
        const big = kind === 'starling' && dk && !flocks.some(F => F.big);
        const air = big || rnd() < 0.35, p = groundSpot(s, f); if (!p) continue;
        makeFlock(kind, p.x, p.z, air, big); break;
      }
    }
    // the flocks
    for (let i = flocks.length - 1; i >= 0; i--) {
      const F = flocks[i], s = F.s; F.t += dt; F.life += dt;
      let cx = 0, cz = 0; for (const b of F.birds) { cx += b.p.x; cz += b.p.z; } F.x = cx / F.birds.length; F.z = cz / F.birds.length;
      const d = F.d = Math.hypot(F.x - f.x, F.z - f.z);
      if (d > R1 + 110 || (!dayNow && d > 120 && F.state !== 'ground')) { flocks.splice(i, 1); continue; }
      if (!dayNow && F.state === 'ground' && d > R0) { flocks.splice(i, 1); continue; } // gone to roost while you weren't looking
      if (!dayNow || (F.life > 200 && !F.big)) F.leave = true;
      if (F.state === 'ground') { if (d < s.flush || (F.leave && rnd() < dt * 0.2)) flush(F, f.x, f.z); }
      else if (F.state === 'fly') {
        const gy = gq(F.tgt.x, F.tgt.z);
        if (F.leave) { const a = Math.atan2(F.x - f.x, F.z - f.z); F.tgt.set(F.x + Math.sin(a) * 200, gy + F.alt + 20, F.z + Math.cos(a) * 200); }
        else if (F.big) { // a murmuration: a figure of eight a hundred metres across over the open ground, swelling and folding
          const w = F.t * 0.11 + F.ph; F.tgt.set(F.cx0 ??= F.x, 0, F.cz0 ??= F.z); F.tgt.x += Math.sin(w) * 70; F.tgt.z += Math.sin(w * 2) * 35; F.tgt.y = gq(F.tgt.x, F.tgt.z) + F.alt + Math.sin(w * 3) * 12;
          if (F.t > 120 + F.ph * 10) F.leave = true;
        } else {
          if (Math.hypot(F.tgt.x - F.x, F.tgt.z - F.z) < 25) { const a = F.t * 0.3 + F.ph; F.tgt.x += Math.sin(a) * 50; F.tgt.z += Math.cos(a) * 50; F.tgt.y = gq(F.tgt.x, F.tgt.z) + F.alt; }
          if (F.t > F.flyT) { // somewhere to come down, out of your way
            const away = Math.atan2(F.x - f.x, F.z - f.z), p = groundSpot(s, { x: F.x, z: F.z }, 25, 110, away);
            if (p && Math.hypot(p.x - f.x, p.z - f.z) > s.flush * 2.2) { F.state = 'land'; F.tgt.set(p.x, gAt(p.x, p.z) + 0.2, p.z); F.lx = p.x; F.lz = p.z; }
            else { F.flyT += 6; if (++F.landTries > 6) F.leave = true; }
          }
        }
      } else if (F.state === 'land') {
        if (d < s.flush * 1.3) { F.state = 'fly'; F.t = 0; F.flyT = 6 + rnd() * 8; }                       // you came: go round again
        else if (F.birds.every(b => b.st === 'ground')) { F.state = 'ground'; F.x = F.lx; F.z = F.lz; }
      }
      if (F.state !== 'ground') { // the grid the birds in the air find their neighbours in
        const cs = F.cell = s.near * (F.big ? 2.4 : 1); (F.grid ||= new Map()).clear();
        for (const b of F.birds) { if (b.st !== 'fly') continue; const k = Math.floor(b.p.x / cs) * 92837111 ^ Math.floor(b.p.y / cs) * 689287499 ^ Math.floor(b.p.z / cs) * 283923481; let L = F.grid.get(k); if (!L) F.grid.set(k, L = []); L.push(b); }
      }
      if (F.state === 'ground' && d > 60) { F.skip = (F.skip || 0) + dt; if (F.skip < 0.25) continue; } const bdt = F.skip > dt ? F.skip : dt; F.skip = 0; // far off and feeding: four times a second
      for (const b of F.birds) {
        if (b.st === 'up') { b.delay -= dt; if (b.delay > 0) { stepGround(F, b, dt); continue; } b.st = 'fly'; b.fold = 0.6; }
        if (b.st === 'fly') steerAir(F, b, dt, f);
        else stepGround(F, b, bdt);
      }
    }
    // to the instanced meshes
    for (const [k, m] of Object.entries(meshes)) {
      const P = pools[k]; let n = 0; const ab = P.aB.array, im = m.instanceMatrix.array, ic = m.instanceColor.array;
      for (const F of flocks) { if (F.kind !== k) continue;
        if (F.state === 'ground' && F.d > 150) continue; // a few pixels a bird that far off: not drawn
        for (const b of F.birds) { if (n >= P.cap) break;
          _e.set(b.pitch, b.yaw, b.roll); _q.setFromEuler(_e); _m.compose(b.p, _q, _s); _m.toArray(im, n * 16);
          if (!b.lin) { _c.setHex(b.col); b.lin = [_c.r, _c.g, _c.b]; } ic[n * 3] = b.lin[0]; ic[n * 3 + 1] = b.lin[1]; ic[n * 3 + 2] = b.lin[2];
          ab[n * 4] = b.ph; ab[n * 4 + 1] = b.amp * 0.9; ab[n * 4 + 2] = F.s.freq * (0.9 + (b.ph % 0.2)); ab[n * 4 + 3] = b.fold; n++; } }
      m.count = n; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; P.aB.needsUpdate = true; }
    }
  }
  return { update, startle, flocks, spawn: makeFlock, meshes: Object.values(meshes), get count() { return flocks.reduce((t, F) => t + F.birds.length, 0); } };
}
