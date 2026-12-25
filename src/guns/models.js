// The guns, built from code: machined profiles (extruded side views with a bevel), turned barrels, wood and polymer
// furniture, each at a real gun's size. No real maker's model, name or mark is copied. +Z is the muzzle, +X the left
// side, the origin is where the hand holds the grip.
//   const G = createGunModels(THREE)
//   G.build(id, { muzzle, optic, mag, grip, laser, finish })   a Group; what's fitted is in src/guns/specs.js ATTACH
// Moving parts and points, in userData: muzzle, eject, well (Vector3), slide (the part that cycles) and travel (m),
// mag (the part a reload takes out), barrels (the rotary's cluster).
export function createGunModels(THREE) {
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const grain = cv(128, 128, (c, w, h) => { c.fillStyle = '#8a5a34'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const y = rnd() * h, d = rnd() < 0.6; c.strokeStyle = d ? `rgba(52,28,12,${0.12 + rnd() * 0.25})` : `rgba(190,135,85,${0.1 + rnd() * 0.15})`; c.lineWidth = 0.5 + rnd() * 1.6; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + rnd() * 6 - 3, w * 0.6, y + rnd() * 6 - 3, w, y); c.stroke(); } }); grain.colorSpace = THREE.SRGBColorSpace; grain.repeat.set(5, 9);
  const stipple = cv(64, 64, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const v = 90 + rnd() * 110 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } }); stipple.repeat.set(26, 26);
  const wear = cv(128, 128, (c, w, h) => { c.fillStyle = '#8c8c8c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '40,40,40' : '215,215,215'},${rnd() * 0.22})`; c.lineWidth = rnd() * 1.2; const x = rnd() * w, y = rnd() * h, a = rnd() * 0.5 - 0.25; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); c.stroke(); } }); wear.repeat.set(7, 7);
  const std = o => new THREE.MeshStandardMaterial(o);
  const MAT = {
    steel: std({ color: 0x3a3d41, roughness: 0.62, roughnessMap: wear, metalness: 0.82 }), black: std({ color: 0x17181a, roughness: 0.72, bumpMap: stipple, bumpScale: 0.25, metalness: 0.08 }),
    bright: std({ color: 0xb9bcc0, roughness: 0.42, roughnessMap: wear, metalness: 0.95 }), wood: std({ map: grain, roughness: 0.52 }), olive: std({ color: 0x51573a, roughness: 0.76, bumpMap: stipple, bumpScale: 0.2 }),
    glass: std({ color: 0x24405c, roughness: 0.06, metalness: 0.7, emissive: 0x0a1a28 }), red: std({ color: 0xc8231d, roughness: 0.5, emissive: 0x500000 }), brass: std({ color: 0xc79a45, roughness: 0.34, metalness: 0.92 }), rubber: std({ color: 0x101011, roughness: 0.95 }),
    dot: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.25, 0.12), toneMapped: false }), beam: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.12, 0.08), toneMapped: false, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  // finishes for the metal and the furniture (the shop's paint): [name, metal, furniture] (null: as it comes)
  const FIN = [[null, null], [0x9b8560, 0xa8916a], [0x3f4a34, 0x49553c], [0xb7bac0, 0x1a1b1d], [0x5a1f1c, 0x17181a], [0xc9a24a, 0x15130f]];
  const finMat = new Map();
  function finish(m, f) {
    if (!f || !FIN[f]) return m; const furniture = m === MAT.black || m === MAT.olive || m === MAT.wood, metal = m === MAT.steel; if (!furniture && !metal) return m;
    const k = f + (metal ? 'm' : m === MAT.wood ? 'w' : 'f'); let n = finMat.get(k); if (n) return n;
    n = (m === MAT.wood ? MAT.black : m).clone(); n.color.setHex(FIN[f][metal ? 0 : 1]); if (metal && f === 3) { n.roughness = 0.4; n.metalness = 0.95; } if (metal && f === 5) { n.roughness = 0.36; n.metalness = 0.95; } finMat.set(k, n); return n;
  }

  // ---- the workshop: parts go into bins by material, and each bin becomes one mesh
  function bench(fin) {
    const bins = new Map();
    const put = (geo, m) => { const M = finish(m, fin); (bins.get(M) || bins.set(M, []).get(M)).push(geo.index ? geo.toNonIndexed() : geo); };
    const B = {
      // a side view [[z, y], ...] cut w wide (x), centred on x, its edges broken by b
      cut(pts, w, m, { x = 0, b = 0.0022, holes } = {}) {
        const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (holes) for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
        const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6 });
        g.translate(0, 0, -(w - b * 2) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0); put(g, m); return B;
      },
      box(w, h, d, x, y, z, m, rx = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); put(g.translate(x, y, z), m); return B; },
      tube(r, l, z, y, m, { x = 0, r2 = r, seg = 16, open = false } = {}) { put(new THREE.CylinderGeometry(r2, r, l, seg, 1, open).rotateX(Math.PI / 2).translate(x, y, z), m); return B; }, // r at the back, r2 at the front; z: its middle
      bore(r, z, y, x = 0) { put(new THREE.CircleGeometry(r, 14).translate(x, y, z), MAT.rubber); return B; }, // the dark of the muzzle
      ringY(r, t, x, y, z, m) { put(new THREE.TorusGeometry(r, t, 6, 16).rotateY(Math.PI / 2).translate(x, y, z), m); return B; },
      mesh() {
        const g = new THREE.Group();
        for (const [m, list] of bins) {
          let n = 0; for (const q of list) n += q.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let i = 0;
          for (const q of list) { P.set(q.attributes.position.array, i * 3); N.set(q.attributes.normal.array, i * 3); if (q.attributes.uv) U.set(q.attributes.uv.array, i * 2); i += q.attributes.position.count; q.dispose(); }
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
          const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o);
        }
        return g;
      },
    };
    return B;
  }
  const guard = (B, z0, z1, y0, y1, m = MAT.steel) => B.cut([[z0, y0], [z1, y0], [z1, y1 + 0.006], [z1 - 0.008, y1], [z0 + 0.006, y1], [z0, y1 + 0.006]], 0.011, m, { b: 0.001, holes: [[[z0 + 0.0035, y0 - 0.0005], [z0 + 0.0035, y1 + 0.0075], [z0 + 0.0075, y1 + 0.0035], [z1 - 0.0095, y1 + 0.0035], [z1 - 0.0035, y1 + 0.0075], [z1 - 0.0035, y0 - 0.0005]]] })
    .cut([[z0 + 0.018, y0], [z0 + 0.024, y0], [z0 + 0.024, y1 + 0.014], [z0 + 0.029, y1 + 0.006], [z0 + 0.025, y1 + 0.006], [z0 + 0.018, y1 + 0.016]], 0.006, m, { b: 0.0008 }); // the bow and the trigger
  const rail = (B, z0, z1, y, m = MAT.steel) => { B.box(0.02, 0.005, z1 - z0, 0, y, (z0 + z1) / 2, m); for (let z = z0 + 0.006; z < z1 - 0.003; z += 0.0105) B.box(0.0215, 0.0035, 0.0052, 0, y + 0.0035, z, m); };
  const gripAt = (B, z, y, h, m = MAT.black, rake = 0.3) => B.cut([[z + 0.022, y], [z - 0.026, y], [z - 0.03, y - 0.012], [z - 0.024 - h * rake, y - h], [z + 0.018 - h * rake, y - h - 0.004], [z + 0.022 - h * rake * 0.45, y - h * 0.5], [z + 0.027, y - 0.018]], 0.031, m, { b: 0.005 });

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DEF = {
    pistol(f) {
      const B = bench(f), S = bench(f), M = bench(f);
      B.cut([[-0.052, 0.027], [0.128, 0.027], [0.128, 0.013], [0.062, 0.011], [0.05, 0.006], [0.012, 0.006], [-0.03, 0.012], [-0.056, 0.022]], 0.026, MAT.black, { b: 0.002 }); gripAt(B, 0.0, 0.016, 0.098, MAT.black, 0.24); guard(B, 0.012, 0.06, 0.009, -0.02, MAT.black);
      rail(B, 0.075, 0.122, 0.0095, MAT.black); B.tube(0.0068, 0.03, 0.128, 0.044, MAT.bright).bore(0.0045, 0.1434, 0.044).box(0.004, 0.006, 0.02, 0.0145, 0.022, 0.012, MAT.steel).box(0.004, 0.005, 0.012, 0.0145, 0.018, -0.03, MAT.steel);
      S.cut([[-0.056, 0.027], [0.136, 0.027], [0.137, 0.05], [0.129, 0.0575], [-0.05, 0.0575], [-0.057, 0.05]], 0.0265, MAT.steel, { b: 0.003 });
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) S.box(0.0012, 0.022, 0.0022, s * 0.0135, 0.043, -0.045 + i * 0.0052, MAT.black, 0.18);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) S.box(0.0012, 0.018, 0.0022, s * 0.0135, 0.041, 0.106 + i * 0.0052, MAT.black, 0.18);
      S.box(0.0145, 0.003, 0.036, -0.0068, 0.0563, 0.034, MAT.bright); S.box(0.004, 0.0065, 0.005, 0, 0.0605, 0.126, MAT.steel); for (const s of [-1, 1]) S.box(0.0065, 0.0075, 0.006, s * 0.006, 0.061, -0.046, MAT.steel);
      M.cut([[0.012, 0.0], [-0.022, 0.0], [-0.046, -0.086], [-0.01, -0.09]], 0.021, MAT.steel, { b: 0.001 }); M.cut([[-0.0045, -0.082], [-0.05, -0.08], [-0.053, -0.09], [-0.006, -0.094]], 0.031, MAT.black, { b: 0.002 });
      return { B, S, M, muzzle: V(0, 0.044, 0.145), eject: V(-0.016, 0.056, 0.034), well: V(0, -0.08, -0.02), travel: 0.042, railY: 0.059, under: [0.1, 0.004], thread: 0.0068 };
    },
    smg(f) {
      const B = bench(f), S = bench(f), M = bench(f);
      B.cut([[-0.09, 0.07], [0.2, 0.07], [0.21, 0.062], [0.21, 0.022], [0.135, 0.014], [0.08, 0.012], [-0.03, 0.012], [-0.09, 0.026]], 0.038, MAT.steel, { b: 0.004 }); gripAt(B, -0.006, 0.014, 0.098, MAT.black, 0.2); guard(B, 0.016, 0.066, 0.013, -0.02, MAT.black);
      B.cut([[0.2, 0.06], [0.318, 0.056], [0.318, 0.026], [0.2, 0.02]], 0.041, MAT.black, { b: 0.005 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.box(0.0015, 0.01, 0.018, s * 0.0205, 0.044, 0.224 + i * 0.024, MAT.rubber);
      B.tube(0.0085, 0.05, 0.334, 0.045, MAT.steel).tube(0.0118, 0.018, 0.352, 0.045, MAT.steel).bore(0.0052, 0.3615, 0.045); rail(B, -0.07, 0.19, 0.0725);
      B.cut([[0.092, 0.014], [0.132, 0.014], [0.134, -0.026], [0.098, -0.026]], 0.03, MAT.steel, { b: 0.002 }); // the magazine well
      for (const s of [-1, 1]) B.tube(0.0036, 0.2, -0.178, 0.055, MAT.bright, { x: s * 0.0155, seg: 8 }); B.cut([[-0.27, 0.07], [-0.282, 0.064], [-0.286, -0.048], [-0.278, -0.052], [-0.268, -0.05]], 0.038, MAT.black, { b: 0.003 });
      S.box(0.012, 0.007, 0.018, 0.024, 0.058, 0.12, MAT.bright).box(0.001, 0.016, 0.044, -0.0195, 0.05, 0.075, MAT.bright);
      M.cut([[0.099, -0.01], [0.128, -0.01], [0.134, -0.09], [0.144, -0.168], [0.113, -0.172], [0.104, -0.09]], 0.022, MAT.steel, { b: 0.0015 });
      return { B, S, M, muzzle: V(0, 0.045, 0.363), eject: V(-0.021, 0.05, 0.075), well: V(0, -0.12, 0.122), travel: 0.05, railY: 0.078, under: [0.27, 0.02], thread: 0.0095 };
    },
    shotgun(f) {
      const B = bench(f), S = bench(f);
      B.cut([[-0.1, 0.073], [0.125, 0.077], [0.13, 0.03], [0.092, 0.018], [-0.03, 0.018], [-0.1, 0.034]], 0.039, MAT.steel, { b: 0.004 }); guard(B, 0.012, 0.064, 0.02, -0.016, MAT.steel);
      B.tube(0.0118, 0.6, 0.42, 0.064, MAT.steel, { r2: 0.0108 }).bore(0.0089, 0.7205, 0.064).tube(0.0125, 0.46, 0.35, 0.036, MAT.steel).tube(0.0142, 0.022, 0.586, 0.036, MAT.steel, { seg: 12 }).box(0.005, 0.03, 0.012, 0, 0.05, 0.58, MAT.steel);
      B.box(0.007, 0.003, 0.56, 0, 0.079, 0.4, MAT.steel); for (let i = 0; i < 12; i++) B.box(0.0035, 0.007, 0.004, 0, 0.0755, 0.15 + i * 0.046, MAT.steel); B.tube(0.0026, 0.004, 0.695, 0.083, MAT.brass, { seg: 8 });
      B.cut([[-0.095, 0.066], [-0.095, 0.03], [-0.05, 0.022], [-0.052, 0.012], [-0.11, -0.004], [-0.16, 0.004], [-0.37, -0.062], [-0.384, 0.05], [-0.2, 0.056], [-0.13, 0.05]], 0.036, MAT.wood, { b: 0.007 }).cut([[-0.371, -0.063], [-0.387, -0.061], [-0.4, 0.049], [-0.385, 0.052]], 0.037, MAT.rubber, { b: 0.004 });
      B.box(0.001, 0.016, 0.062, -0.0203, 0.056, 0.055, MAT.bright);
      S.cut([[0.235, 0.052], [0.4, 0.052], [0.405, 0.04], [0.398, 0.014], [0.242, 0.014], [0.232, 0.036]], 0.043, MAT.wood, { b: 0.009 }); for (let i = 0; i < 9; i++) S.box(0.0445, 0.024, 0.003, 0, 0.031, 0.256 + i * 0.0165, MAT.black);
      return { B, S, muzzle: V(0, 0.064, 0.722), eject: V(-0.022, 0.056, 0.055), well: V(0, 0.018, 0.06), travel: 0.085, railY: 0.081, under: [0.48, 0.022], thread: 0.0118, pump: true };
    },
    rifle(f) {
      const B = bench(f), S = bench(f), M = bench(f);
      B.cut([[-0.09, 0.078], [0.15, 0.078], [0.15, 0.045], [0.142, 0.036], [-0.09, 0.036]], 0.038, MAT.steel, { b: 0.003 }).cut([[-0.092, 0.037], [0.145, 0.037], [0.142, -0.012], [0.084, -0.016], [0.078, 0.01], [-0.03, 0.01], [-0.06, 0.018], [-0.092, 0.018]], 0.034, MAT.steel, { b: 0.003 });
      gripAt(B, -0.012, 0.012, 0.1, MAT.black, 0.34); guard(B, 0.02, 0.078, 0.012, -0.018, MAT.steel);
      B.cut([[0.148, 0.082], [0.432, 0.082], [0.436, 0.074], [0.432, 0.034], [0.148, 0.034]], 0.043, MAT.black, { b: 0.006 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) B.box(0.0016, 0.011, 0.028, s * 0.0214, 0.058, 0.178 + i * 0.042, MAT.rubber);
      B.tube(0.0088, 0.16, 0.5, 0.058, MAT.steel).tube(0.0118, 0.048, 0.584, 0.058, MAT.steel, { seg: 12 }).bore(0.0052, 0.6085, 0.058); for (let i = 0; i < 3; i++) B.box(0.0245, 0.003, 0.007, 0, 0.058, 0.571 + i * 0.013, MAT.rubber);
      rail(B, -0.08, 0.425, 0.0815);
      B.tube(0.0145, 0.15, -0.165, 0.058, MAT.steel).cut([[-0.15, 0.077], [-0.29, 0.074], [-0.304, 0.066], [-0.306, -0.062], [-0.29, -0.064], [-0.252, -0.012], [-0.2, 0.03], [-0.15, 0.036]], 0.034, MAT.black, { b: 0.005 }).cut([[-0.303, 0.067], [-0.316, 0.063], [-0.318, -0.06], [-0.304, -0.063]], 0.035, MAT.rubber, { b: 0.003 });
      S.box(0.001, 0.016, 0.052, -0.0194, 0.06, 0.07, MAT.bright).box(0.046, 0.007, 0.014, 0, 0.076, -0.085, MAT.steel);
      M.cut([[0.088, 0.0], [0.14, 0.0], [0.143, -0.07], [0.16, -0.158], [0.108, -0.168], [0.092, -0.08]], 0.025, MAT.steel, { b: 0.002 }); for (const s of [-1, 1]) M.box(0.0012, 0.1, 0.004, s * 0.0128, -0.075, 0.118, MAT.black, -0.12);
      return { B, S, M, muzzle: V(0, 0.058, 0.61), eject: V(-0.021, 0.06, 0.07), well: V(0, -0.11, 0.125), travel: 0.052, railY: 0.087, under: [0.32, 0.034], thread: 0.0118 };
    },
    sniper(f) {
      const B = bench(f), S = bench(f), M = bench(f);
      B.cut([[-0.12, 0.05], [0.4, 0.05], [0.42, 0.044], [0.41, 0.016], [0.17, 0.006], [0.02, 0.006], [-0.018, -0.002], [-0.03, -0.094], [-0.074, -0.09], [-0.076, -0.02], [-0.1, 0.004], [-0.17, -0.004], [-0.39, -0.052], [-0.398, 0.044], [-0.22, 0.05]], 0.042, MAT.olive, { b: 0.007 });
      B.cut([[-0.35, 0.05], [-0.19, 0.05], [-0.195, 0.066], [-0.345, 0.066]], 0.032, MAT.black, { b: 0.005 }).cut([[-0.39, -0.054], [-0.408, -0.052], [-0.416, 0.043], [-0.397, 0.046]], 0.041, MAT.rubber, { b: 0.004 }); guard(B, 0.014, 0.068, 0.006, -0.03, MAT.steel);
      B.tube(0.0165, 0.25, 0.04, 0.064, MAT.steel).tube(0.0148, 0.18, 0.25, 0.064, MAT.steel, { r2: 0.0118 }).tube(0.0112, 0.38, 0.53, 0.064, MAT.steel, { r2: 0.0095 }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B.box(0.0025, 0.0025, 0.3, Math.cos(a) * 0.0103, 0.064 + Math.sin(a) * 0.0103, 0.5, MAT.rubber); }
      B.tube(0.0165, 0.062, 0.748, 0.064, MAT.steel, { seg: 8 }).bore(0.0062, 0.7795, 0.064); for (const z of [0.735, 0.756]) B.box(0.0345, 0.01, 0.008, 0, 0.064, z, MAT.rubber);
      for (const s of [-1, 1]) B.tube(0.0052, 0.22, 0.3, 0.018, MAT.steel, { x: s * 0.018, seg: 8 }); rail(B, -0.08, 0.13, 0.0815);
      // the scope that comes with it
      B.tube(0.0128, 0.2, 0.03, 0.122, MAT.black).tube(0.014, 0.05, 0.15, 0.122, MAT.black, { r2: 0.0255 }).tube(0.0255, 0.055, 0.2, 0.122, MAT.black).tube(0.0205, 0.075, -0.1, 0.122, MAT.black, { r2: 0.0185 }).tube(0.0105, 0.024, 0.04, 0.142, MAT.black, { seg: 12 }).box(0.022, 0.016, 0.016, -0.017, 0.122, 0.04, MAT.black);
      for (const z of [-0.035, 0.095]) B.cut([[z - 0.009, 0.084], [z + 0.009, 0.084], [z + 0.008, 0.136], [z - 0.008, 0.136]], 0.031, MAT.steel, { b: 0.002 }); B.tube(0.0225, 0.002, 0.227, 0.122, MAT.glass).tube(0.0175, 0.002, -0.138, 0.122, MAT.glass);
      S.tube(0.0085, 0.05, -0.105, 0.064, MAT.bright).box(0.034, 0.007, 0.008, -0.03, 0.054, -0.09, MAT.bright).tube(0.009, 0.018, -0.09, 0.048, MAT.black, { x: -0.05, seg: 10 });
      M.cut([[0.076, 0.01], [0.146, 0.01], [0.148, -0.058], [0.08, -0.064]], 0.028, MAT.steel, { b: 0.002 });
      return { B, S, M, muzzle: V(0, 0.064, 0.78), eject: V(-0.02, 0.066, 0.05), well: V(0, -0.05, 0.11), travel: 0.075, railY: 0.087, under: [0.3, 0.014], thread: 0.0165, scoped: true, bolt: true };
    },
    minigun(f) {
      const B = bench(f), R = bench(f);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.cos(a) * 0.034, y = Math.sin(a) * 0.034; R.tube(0.0098, 0.64, 0.33, y, MAT.steel, { x, seg: 10 }).bore(0.006, 0.6505, y, x); }
      for (const z of [0.16, 0.42, 0.63]) R.tube(0.049, 0.018, z, 0, MAT.steel, { seg: 24 });
      B.tube(0.062, 0.2, 0.06, 0.06, MAT.black, { seg: 24 }).tube(0.067, 0.03, 0.165, 0.06, MAT.steel, { seg: 24 }).tube(0.048, 0.1, -0.09, 0.06, MAT.steel, { seg: 20 }); B.cut([[-0.13, 0.02], [0.1, 0.02], [0.1, -0.02], [0.04, -0.034], [-0.13, -0.034]], 0.085, MAT.olive, { b: 0.006 });
      B.cut([[-0.03, 0.12], [0.005, 0.12], [0.02, 0.176], [0.11, 0.176], [0.125, 0.12], [0.15, 0.12], [0.13, 0.2], [-0.012, 0.2]], 0.026, MAT.black, { b: 0.005 }); gripAt(B, -0.05, -0.03, 0.1, MAT.black, 0.12); guard(B, -0.036, 0.012, -0.03, -0.064, MAT.steel);
      B.box(0.12, 0.17, 0.15, 0.125, -0.03, -0.03, MAT.olive).box(0.124, 0.012, 0.154, 0.125, 0.05, -0.03, MAT.steel); for (let i = 0; i < 7; i++) B.tube(0.0052, 0.045, 0.02, 0.066 + Math.sin(i / 6 * Math.PI) * 0.018, MAT.brass, { x: 0.052 + i * 0.0125, seg: 8 });
      return { B, R, muzzle: V(0, 0.06, 0.72), eject: V(-0.06, 0.02, 0.06), well: V(0.12, 0.02, 0), travel: 0, railY: 0.2, barrelsAt: V(0, 0.06, 0.06) };
    },
    rpg(f) {
      const B = bench(f), M = bench(f);
      B.tube(0.031, 0.92, 0.1, 0.055, MAT.steel, { seg: 20 }).tube(0.062, 0.12, -0.41, 0.055, MAT.steel, { r2: 0.032, seg: 20 }).tube(0.038, 0.3, 0.08, 0.055, MAT.wood, { seg: 20 }).tube(0.036, 0.03, 0.54, 0.055, MAT.steel, { seg: 20 }); gripAt(B, 0.0, 0.026, 0.1, MAT.black, 0.2); gripAt(B, 0.27, 0.026, 0.1, MAT.wood, 0.06); guard(B, 0.014, 0.064, 0.026, -0.008, MAT.steel);
      B.box(0.008, 0.05, 0.012, 0, 0.11, 0.4, MAT.steel).box(0.008, 0.05, 0.012, 0, 0.11, 0.16, MAT.steel).tube(0.016, 0.1, 0.14, 0.115, MAT.black, { x: 0.05 }).tube(0.0135, 0.002, 0.191, 0.115, MAT.glass, { x: 0.05 }).box(0.03, 0.02, 0.05, 0.03, 0.1, 0.13, MAT.steel);
      M.tube(0.018, 0.14, 0.62, 0.055, MAT.steel).tube(0.018, 0.05, 0.7, 0.055, MAT.olive, { r2: 0.042 }).tube(0.042, 0.06, 0.755, 0.055, MAT.olive, { seg: 20 }).tube(0.042, 0.15, 0.86, 0.055, MAT.olive, { r2: 0.008, seg: 20 }).tube(0.007, 0.03, 0.945, 0.055, MAT.bright, { seg: 10 });
      return { B, M, muzzle: V(0, 0.055, 0.6), eject: null, well: V(0, 0.055, 0.7), travel: 0, railY: 0.09 };
    },
    gl(f) {
      const B = bench(f), M = bench(f);
      B.cut([[-0.08, 0.075], [0.11, 0.075], [0.11, 0.012], [-0.03, 0.01], [-0.08, 0.03]], 0.042, MAT.steel, { b: 0.004 }); gripAt(B, -0.008, 0.014, 0.1, MAT.black, 0.26); guard(B, 0.016, 0.068, 0.014, -0.018, MAT.steel);
      B.tube(0.0265, 0.24, 0.42, 0.078, MAT.steel, { seg: 20 }).tube(0.0295, 0.02, 0.535, 0.078, MAT.steel, { seg: 20 }).bore(0.0205, 0.5455, 0.078).cut([[0.3, 0.05], [0.47, 0.05], [0.465, 0.012], [0.31, 0.012]], 0.04, MAT.black, { b: 0.007 }).box(0.03, 0.012, 0.2, 0, 0.128, 0.2, MAT.steel).box(0.03, 0.05, 0.014, 0, 0.1, 0.306, MAT.steel);
      B.tube(0.0125, 0.14, -0.15, 0.055, MAT.steel).cut([[-0.2, 0.07], [-0.32, 0.064], [-0.324, -0.05], [-0.31, -0.052], [-0.27, 0.01], [-0.2, 0.034]], 0.034, MAT.black, { b: 0.005 });
      M.tube(0.062, 0.15, 0.2, 0.05, MAT.olive, { seg: 24 }).tube(0.064, 0.012, 0.128, 0.05, MAT.steel, { seg: 24 }).tube(0.064, 0.012, 0.272, 0.05, MAT.steel, { seg: 24 }); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; M.tube(0.0195, 0.006, 0.28, 0.05 + Math.sin(a) * 0.038, MAT.brass, { x: Math.cos(a) * 0.038 }); }
      return { B, M, muzzle: V(0, 0.078, 0.548), eject: null, well: V(0, 0.0, 0.2), travel: 0, railY: 0.13 };
    },
    grenade(f) {
      const B = bench(f); B.tube(0.014, 0.03, 0, 0, MAT.steel); const g = B.mesh(); g.clear();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 14), MAT.olive); b.scale.set(1, 1.18, 1); b.castShadow = true; g.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.013, 0.024, 12), MAT.steel); n.position.y = 0.046; g.add(n);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.06, 0.003), MAT.steel); l.position.set(0, 0.032, 0.031); l.rotation.x = -0.24; g.add(l); const r = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0013, 6, 16), MAT.bright); r.position.set(0.018, 0.052, 0); g.add(r);
      return { whole: g, muzzle: V(0, 0, 0.05) };
    },
    sticky(f) {
      const B = bench(f); B.box(0.075, 0.034, 0.11, 0, 0, 0, MAT.olive).box(0.077, 0.036, 0.01, 0, 0, -0.03, MAT.rubber).box(0.077, 0.036, 0.01, 0, 0, 0.03, MAT.rubber).box(0.038, 0.012, 0.048, 0, 0.023, 0, MAT.black).box(0.007, 0.006, 0.007, 0.01, 0.031, 0.014, MAT.red).box(0.018, 0.002, 0.012, -0.006, 0.0295, -0.008, MAT.glass);
      return { B, muzzle: V(0, 0, 0.06) };
    },
    airstrike(f) {
      const B = bench(f); B.tube(0.018, 0.19, 0.04, 0, MAT.red, { seg: 16 }).tube(0.0195, 0.03, 0.145, 0, MAT.black, { seg: 16 }).tube(0.0195, 0.012, -0.055, 0, MAT.black, { seg: 16 }).tube(0.0184, 0.03, 0.04, 0, MAT.bright, { seg: 16 });
      return { B, muzzle: V(0, 0, 0.17) };
    },
  };

  function build(id, att = {}) {
    const d = DEF[id]; if (!d) return new THREE.Group(); const f = att.finish | 0, D = d(f), g = D.whole || D.B.mesh(), U = g.userData; if (D.whole) { U.muzzle = D.muzzle; return g; }
    const part = P => { if (!P) return null; const o = P.mesh(); g.add(o); return o; };
    U.slide = part(D.S); U.travel = D.travel || 0; U.mag = part(D.M); U.well = D.well || null; U.eject = D.eject || null; U.muzzle = D.muzzle.clone(); U.pump = !!D.pump;
    if (D.R) { U.barrels = part(D.R); U.barrels.position.copy(D.barrelsAt); }
    // what's been fitted
    const A = bench(f);
    if (att.muzzle && D.thread) { const m = D.muzzle, l = id === 'pistol' || id === 'smg' ? 0.15 : 0.19, r = id === 'shotgun' ? 0.026 : 0.0195; A.tube(r, l, m.z + l / 2 - 0.02, m.y, MAT.black, { seg: 20 }).tube(r * 1.04, 0.014, m.z - 0.012, m.y, MAT.steel, { seg: 20 }).tube(r, 0.006, m.z + l - 0.017, m.y, MAT.black, { r2: r * 0.86, seg: 20 }).bore(0.006, m.z + l - 0.0138, m.y); for (let i = 0; i < 4; i++) A.tube(r * 1.012, 0.003, m.z + 0.03 + i * 0.03, m.y, MAT.steel, { seg: 20 }); U.muzzle.z += l - 0.014; }
    if (att.optic && !D.scoped && D.travel) { // a red dot on the slide or the rail
      const y = D.railY, z = id === 'pistol' ? -0.03 : id === 'shotgun' ? 0.04 : 0.02, k = id === 'pistol' ? 0.62 : 1, H = id === 'pistol' && U.slide ? bench(f) : A;
      H.cut([[z - 0.035 * k, y], [z + 0.035 * k, y], [z + 0.035 * k, y + 0.012 * k], [z - 0.035 * k, y + 0.012 * k]], 0.03 * k, MAT.black, { b: 0.0015 }).cut([[z + 0.012 * k, y + 0.01 * k], [z + 0.026 * k, y + 0.01 * k], [z + 0.03 * k, y + 0.046 * k], [z + 0.018 * k, y + 0.046 * k]], 0.033 * k, MAT.black, { b: 0.0015 });
      H.box(0.025 * k, 0.026 * k, 0.0012, 0, y + 0.028 * k, z + 0.0095 * k, MAT.glass).box(0.0014, 0.0014, 0.0006, 0, y + 0.028 * k, z + 0.0082 * k, MAT.dot); if (H !== A) U.slide.add(H.mesh());
    }
    if (att.grip && D.under && id !== 'pistol') { const [z, y] = D.under; A.cut([[z - 0.016, y + 0.004], [z + 0.018, y + 0.004], [z + 0.017, y - 0.012], [z + 0.012, y - 0.075], [z - 0.013, y - 0.077], [z - 0.013, y - 0.014]], 0.026, MAT.black, { b: 0.005 }); }
    if (att.laser && D.under) { const [z, y] = D.under, z2 = id === 'pistol' ? z : z + 0.07; A.box(0.019, 0.017, 0.045, 0, y - 0.006, z2, MAT.black).tube(0.0045, 0.004, z2 + 0.0245, y - 0.006, MAT.red, { seg: 10 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 9, 4, 1, true).rotateX(Math.PI / 2).translate(0, y - 0.006, z2 + 4.52), MAT.beam); b.frustumCulled = false; b.visible = false; U.laser = b; g.add(b); }
    if (att.mag && U.mag && id !== 'rpg' && id !== 'gl') { const M = bench(f), w = D.well; if (id === 'pistol') M.cut([[-0.007, -0.088], [-0.052, -0.086], [-0.063, -0.126], [-0.016, -0.13]], 0.026, MAT.black, { b: 0.002 }); else M.cut([[w.z - 0.02, w.y - 0.04], [w.z + 0.026, w.y - 0.034], [w.z + 0.04, w.y - 0.108], [w.z - 0.008, w.y - 0.118]], 0.025, MAT.steel, { b: 0.002 }); U.mag.add(M.mesh()); }
    g.add(A.mesh());
    return g;
  }
  return { build, MAT, FIN, ids: Object.keys(DEF) };
}
