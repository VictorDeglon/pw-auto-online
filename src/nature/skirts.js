// What ties a tree to the ground it grows from, for the grown trees within ~30 m of you: its roots coming out of the trunk's ridges and
// going under, twigs and small dead branches under the crown, single leaves lying about, a floor of litter (wild) or a well of mulch
// (tended), and the dark where trunk meets ground. All of it is laid on the actual ground, point by point, so on a slope nothing floats
// and nothing is buried; none of it lies on paving, in a building or in a pool. The grass keeps clear of the trunks (groundcover.js, uTrunk).
//
//   const S = createSkirts({ THREE, scene, veg, near, ground, groundAt, open, tended, month, q });
//     near      (sp, v) => a copy of that model's near material with SKIRT set (vegetation.js skirtMaterial): the roots wear the tree's own bark
//     ground    { alb, nrm, users } of src/nature/ground.js      open(x, z): bare ground a leaf can lie on      tended(x, z): 0 wild .. 1 lawn
//   S.update(dt, camera)      gathers again as you move, two trees a frame
//   S.trunks                  12 x Vector4(x, z, radius, how far out the grass thins), nearest first (the ground cover's uTrunk)
// A model's near mesh is one draw, and so are all its trees' roots, twigs and leaves; the floor is one more for every tree there is.

const REACH = 30, SLOTS = 10, WELLS = 42, STONES = 14, TAU = Math.PI * 2;
const TUBES = 15, TR = 10, TC = 7, STICKS = 8, SR = 4, SC = 4, LEAVES = 56;
const VERTS = TUBES * TR * (TC + 1) + STICKS * SR * (SC + 1) + LEAVES * 4;
const WR = 6, WC = 16; // the well's rings and spokes
const rng = seed => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

// what each kind drops: [length m, width m, colours (linear), how many of the LEAVES], how deep its floor of litter is (0..1)
const BROWN = [[0.16, 0.085, 0.035], [0.21, 0.125, 0.055], [0.11, 0.06, 0.028]];
const DROPS = {
  oak: [0.045, 0.026, [[0.17, 0.1, 0.045], [0.24, 0.16, 0.08], [0.1, 0.062, 0.03]], 1, 0.95], scruboak: [0.03, 0.018, BROWN, 0.6, 0.7],
  sycamore: [0.15, 0.15, [[0.3, 0.16, 0.055], [0.24, 0.115, 0.04], [0.34, 0.22, 0.09]], 0.9, 0.75], eucalyptus: [0.17, 0.022, [[0.27, 0.16, 0.085], [0.2, 0.1, 0.055], [0.3, 0.22, 0.14]], 1, 1],
  willow: [0.1, 0.014, [[0.34, 0.27, 0.07], [0.22, 0.17, 0.06]], 1, 0.45], arroyo: [0.09, 0.016, [[0.32, 0.25, 0.07], [0.2, 0.14, 0.05]], 0.9, 0.6],
  birch: [0.05, 0.036, [[0.44, 0.3, 0.05], [0.3, 0.19, 0.05]], 0.9, 0.3], pepper: [0.045, 0.008, BROWN, 1, 0.55], olive: [0.05, 0.011, [[0.17, 0.15, 0.09], [0.12, 0.1, 0.06]], 0.8, 0.35],
  avocado: [0.17, 0.065, [[0.17, 0.09, 0.04], [0.23, 0.14, 0.06], [0.13, 0.075, 0.035]], 1, 1], citrus: [0.075, 0.036, [[0.3, 0.22, 0.05], [0.15, 0.1, 0.04]], 0.35, 0.2],
  jacaranda: [0.045, 0.006, BROWN, 0.5, 0.2], crape: [0.05, 0.028, BROWN, 0.5, 0.2], slender: [0.06, 0.036, BROWN, 0.4, 0.2], pine: [0.16, 0.003, [[0.3, 0.16, 0.06], [0.22, 0.115, 0.045]], 1, 1],
};
export const dropsOf = (sp, month) => {
  if (sp === 'jacaranda' && (month === 5 || month === 6)) return [0.042, 0.026, [[0.27, 0.2, 0.62], [0.34, 0.27, 0.7], [0.2, 0.14, 0.45]], 1, 0.15]; // its purple carpet
  if (sp === 'crape' && month >= 6 && month <= 9) return [0.022, 0.02, [[0.72, 0.16, 0.34], [0.8, 0.3, 0.46]], 1, 0.15]; // petals
  const d = DROPS[sp] || (/pine/.test(sp) ? DROPS.pine : null); if (!d) return null;
  const n = /sycamore|birch|willow|arroyo/.test(sp) ? (month >= 10 || month <= 2 ? 1 : 0.35) : 1; return [d[0], d[1], d[2], d[3] * n, d[4] * (0.6 + 0.4 * n)]; // the ones that lose their leaves
};

const VN = /* glsl */`
float skH(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float skN(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(skH(i), skH(i + vec2(1, 0)), f.x), mix(skH(i + vec2(0, 1)), skH(i + vec2(1, 1)), f.x), f.y); }
`;
function wellMaterial(THREE, ground) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, name: 'tree-well' });
  const U = { gAlb: { value: ground.alb }, gNrm: { value: ground.nrm } }; (ground.layerUsers || (ground.layerUsers = [])).push(U);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWell; varying vec4 vWell; varying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWell = aWell; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nprecision mediump sampler2DArray; uniform sampler2DArray gAlb, gNrm; varying vec4 vWell; varying vec3 vWp; vec2 wellN; ${VN}`)
      // aWell: metres from the bark, how far out the litter goes, how deep it is, 1 mulch .. 0 leaves
      .replace('#include <map_fragment>', `{ vec2 q = vWp.xz; float d = vWell.x, n = skN(q * 1.7) * 0.5 + skN(q * 5.3 + 7.0) * 0.32 + skN(q * 17.0) * 0.18, far = distance(vWp, cameraPosition);
        vec4 L = texture(gAlb, vec3(q * mat2(0.8, -0.6, 0.6, 0.8) / 1.35, 3.0)); vec3 nT = texture(gNrm, vec3(q * mat2(0.8, -0.6, 0.6, 0.8) / 1.35, 3.0)).xyz * 2.0 - 1.0;
        float deep = vWell.z * (1.0 - smoothstep(0.35, 1.0, d / max(vWell.y, 0.05) + (n - 0.5) * 0.9)); // thick by the trunk, scattered single leaves at the rim (the texture's height decides which)
        float a = smoothstep(-0.05, 0.3, L.a - (1.0 - deep * 1.25)), ao = 0.62 * exp(-max(d, 0.0) * 4.5) * step(0.001, vWell.z); // and the dark where the trunk meets the ground
        vec3 c = mix(L.rgb * vec3(0.95, 0.86, 0.76), L.rgb * vec3(0.80, 0.70, 0.60), vWell.w) * (0.8 + 0.4 * n);
        float worn = 0.8 * step(0.001, vWell.z) * (1.0 - smoothstep(0.25, 1.35, d / max(vWell.y, 0.05) + (n - 0.5) * 1.1)) * smoothstep(0.05, 0.6, 0.35 + skN(q * 31.0) * 0.5 + (0.5 - d / max(vWell.y, 0.05)) * 0.6); vec4 E = texture(gAlb, vec3(q / 1.6, 0.0)); // bare earth where the shade and the feet have thinned the grass
        c = mix(E.rgb * vec3(0.62, 0.60, 0.58), c, clamp(a / max(a + worn * (1.0 - a), 1e-3), 0.0, 1.0)); a = a + worn * (1.0 - a);
        float A = 1.0 - (1.0 - a) * (1.0 - ao); diffuseColor = vec4(c * a * (1.0 - ao) / max(A, 1e-3), A * (1.0 - smoothstep(22.0, 29.0, far))); wellN = nT.xy * a; if (diffuseColor.a < 0.004) discard; }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(wellN.x, 0.0, wellN.y, 0.0)).xyz * 0.9);');
  };
  m.customProgramCacheKey = () => 'skirt-well2'; return m;
}

export function createSkirts({ THREE, scene, veg, near, ground, groundAt, open, tended, month = 6, q = 1 }) {
  const S = { trunks: Array.from({ length: 12 }, () => new THREE.Vector4()), meshes: new Map(), n: 0 };
  const T = { x: 1e9, z: 1e9, t: 0 }, want = new Map(), queue = [], reach = REACH * Math.min(1, 0.5 + q * 0.5), nLeaf = Math.round(LEAVES * Math.min(1, 0.35 + q * 0.65));

  // ---- the floor, one mesh for all
  const wg = new THREE.BufferGeometry(), WV = WR * (WC + 1), wP = new Float32Array(WELLS * WV * 3), wN = new Float32Array(WELLS * WV * 3), wA = new Float32Array(WELLS * WV * 4), wI = new Uint16Array(WELLS * (WR - 1) * WC * 6);
  { let o = 0; for (let s = 0; s < WELLS; s++) for (let r = 0; r < WR - 1; r++) for (let c = 0; c < WC; c++) { const a = s * WV + r * (WC + 1) + c, b = a + WC + 1; wI.set([a, a + 1, b, b, a + 1, b + 1], o); o += 6; } }
  wg.setAttribute('position', new THREE.BufferAttribute(wP, 3)); wg.setAttribute('normal', new THREE.BufferAttribute(wN, 3)); wg.setAttribute('aWell', new THREE.BufferAttribute(wA, 4)); wg.setIndex(new THREE.BufferAttribute(wI, 1));
  const well = new THREE.Mesh(wg, wellMaterial(THREE, ground)); well.name = 'tree-wells'; well.frustumCulled = false; well.receiveShadow = true; well.renderOrder = 1; well.visible = false; scene.add(well);
  const wellFree = Array.from({ length: WELLS }, (_, i) => WELLS - 1 - i);

  // ---- a model's roots, twigs and leaves: every tree a slot of the same shape, so the index never changes
  const index = (() => { const I = []; for (let s = 0; s < SLOTS; s++) { let v = s * VERTS;
    for (const [n, R, C] of [[TUBES, TR, TC], [STICKS, SR, SC]]) for (let k = 0; k < n; k++) { for (let r = 0; r < R - 1; r++) for (let c = 0; c < C; c++) { const a = v + r * (C + 1) + c, b = a + C + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } v += R * (C + 1); }
    for (let k = 0; k < LEAVES; k++) { I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; } } return new Uint16Array(I); })();
  function setOf(sp, v) {
    const key = sp + '/' + v, was = S.meshes.get(key); if (was) return was;
    const mat = near(sp, v), lod = veg.lib.species.get(sp).lods[v], lay = lod.geo.attributes.aLay; if (!mat || !lay) return null;
    let bark = -1; for (let i = 0; i < lay.count && bark < 0; i++) if (!lay.getY(i)) bark = i; if (bark < 0) return null;
    const g = new THREE.BufferGeometry(), n = SLOTS * VERTS, A = (name, C, s, norm) => { const a = new THREE.BufferAttribute(new C(n * s), s, norm); g.setAttribute(name, a); return a; };
    const M = { key, P: A('position', Float32Array, 3), N: A('normal', Float32Array, 3), U: A('uv', Float32Array, 2), C: A('color', Float32Array, 3), L: A('aLay', Uint16Array, 4), free: Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i), bark: [lay.getX(bark), 0, lay.getZ(bark), lay.getW(bark)], at: null };
    for (let i = 0; i < n; i++) { const leaf = i % VERTS >= VERTS - LEAVES * 4; M.L.setXYZW(i, M.bark[0], 0, leaf ? 0 : M.bark[2], leaf ? 0 : M.bark[3]); }
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    M.mesh = new THREE.Mesh(g, mat); M.mesh.name = 'roots:' + key; M.mesh.frustumCulled = false; M.mesh.receiveShadow = true; M.mesh.castShadow = false; M.mesh.visible = false; scene.add(M.mesh); S.meshes.set(key, M); return M;
  }

  const nrm = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  // one tube along pts [x, y, z, r] into the slot's next R x (C + 1) corners; v: metres along it
  // foot: { x, z, R } the trunk it comes out of (in the mesh's own place): there it swells into the trunk's side and takes its shading and its shade
  // (its first ring is a small one, deep in the wood: between its ridges a trunk is hardly half as wide as along them, and a root cut off square came out there)
  const IN = 0.24; function tube(M, o, pts, R, C, col, turns, foot) {
    let s = null, along = 0; const y0 = pts[0][1], r0 = pts[0][3];
    for (let i = 0; i < R; i++) { const p = pts[Math.min(i, pts.length - 1)], a = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = nrm(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (!s) s = nrm(-t[2], 0, t[0]); else { const d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; s = nrm(s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d); }
      const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; if (i && i < pts.length) along += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      for (let k = 0; k <= C; k++) { const g = k / C * TAU, c = Math.cos(g), w = Math.sin(g), j = o + i * (C + 1) + k; let nx = s[0] * c + u[0] * w, ny = s[1] * c + u[1] * w, nz = s[2] * c + u[2] * w, q = 0.5 + 0.5 * Math.max(0, Math.min(1, ny * 0.7 + 0.55)), dirt = 0; // (dark along its foot)
        const pr = p[3] * (foot && i < 3 ? [0.35, 0.62, 0.88][i] : 1); let X = p[0] + nx * pr, Y = p[1] + ny * pr, Z = p[2] + nz * pr; if (foot) { const hx = X - foot.x, hz = Z - foot.z, h = Math.hypot(hx, hz) || 1, d = h - foot.R * 0.86, K = r0 * 1.9, f = i && d < K ? Math.pow(1 - Math.max(0, d) / K, 1.5) * (i < 2 ? 0.35 : 0.8) : 0, t = i / (R - 1); if (f) { X += nx * r0 * 0.45 * f; Y += Math.max(0, ny) * r0 * 0.6 * f; Z += nz * r0 * 0.45 * f; const e = nrm(nx + (hx / h - nx) * f * 0.8, ny * (1 - f * 0.75), nz + (hz / h - nz) * f * 0.8); nx = e[0]; ny = e[1]; nz = e[2]; } q *= 0.56 + 0.3 * Math.min(1, t * 2.2); dirt = Math.min(1, t * 1.3 + 0.15); } // (soil on it, more the further it runs)
        M.P.setXYZ(j, X, Y, Z); M.N.setXYZ(j, nx, ny, nz); M.U.setXY(j, k / C * turns, along / 1.2); M.C.setXYZ(j, col[0] * q * (1 - 0.06 * dirt), col[1] * q * (1 - 0.16 * dirt), col[2] * q * (1 - 0.3 * dirt)); }
    }
  }
  const flat = (M, o, n) => { for (let i = 0; i < n; i++) M.P.setXYZ(o + i, 0, -1e3, 0); };

  // soil and litter lie heaped against a trunk, and against a stone: up to a hand deep at the bark, gone half a metre out
  const heapAt = (e, d) => Math.min(0.11, e.R * (e.stone ? 0.07 : 0.24)) * Math.exp(-Math.max(0, d) / (0.16 + Math.min(0.5, e.R * 0.5)));
  function build(e) {
    if (e.stone) { floor(e); return true; }
    const { sp, i, v } = e, a = veg.inst.get(sp), geo = veg.lib.species.get(sp).lods[v].geo, feet = geo.userData.feet, M = setOf(sp, v); if (!M) return false;
    const px = a.P[i * 4], pz = a.P[i * 4 + 2], c = Math.cos(a.P[i * 4 + 3]) * e.s, w = Math.sin(a.P[i * 4 + 3]) * e.s, r = rng((px * 97.3 | 0) * 73856093 ^ (pz * 89.7 | 0) * 19349663), tint = [a.T[i * 4] / 128, a.T[i * 4 + 1] / 128, a.T[i * 4 + 2] / 128];
    const heap = (x, z) => heapAt(e, Math.hypot(x - px, z - pz) - e.R);
    if (!M.at) { M.at = [px, 0, pz]; const y = groundAt(px, pz); M.at[1] = y; M.mesh.position.set(px, y, pz); M.mesh.updateMatrixWorld(); }
    if (!M.free.length) return false; const slot = M.free.pop(); e.M = M; e.slot = slot; let o = slot * VERTS; const [ox, oy, oz] = M.at, H = (x, z) => groundAt(x, z) - oy;
    // -- roots: one from each ridge of the foot, the strong ones forking; a ring that would leave bare ground ends it under the edge
    let nt = 0; const forks = [], big = e.R > 0.085 && sp !== 'sapling';
    const root = (x, z, dx, dz, len, r0, lift, foot) => { const pts = []; let ang = Math.atan2(dz, dx), bend = (r() - 0.5) * 0.9, ph = r() * TAU, gone = false;
      for (let k = 0; k < TR; k++) { const t = k / (TR - 1); if (k && !gone) { ang += bend * 0.22 + (r() - 0.5) * 0.35; x += Math.cos(ang) * len / (TR - 1); z += Math.sin(ang) * len / (TR - 1); }
        if (k > 1 && !gone && !open(x, z)) gone = true; const rad = r0 * (1 - 0.8 * Math.pow(t, 0.62)), g = H(x, z);
        pts.push([x - ox, g + rad * (0.12 - 1.4 * Math.pow(t, 1.05) + (0.26 * Math.sin(t * 7 + ph) + 0.1) * Math.sin(Math.PI * t)) + lift * Math.pow(1 - t, 6) - (k === TR - 1 ? rad : 0) - (gone ? 0.25 : 0), z - oz, gone ? 0.004 : rad]); if (k === 3 && !gone) forks.push([x, z, ang, len * 0.55, rad * 0.8]); }
      tube(M, o + nt * TR * (TC + 1), pts, TR, TC, tint, Math.max(1, Math.round(r0 * TAU / 0.6)), foot || { x: 1e9, z: 0, R: 0 }); nt++; };
    if (big) for (const f of [...feet].sort((p, q) => q[4] * q[5] - p[4] * p[5])) { if (nt >= TUBES) break; const [cx, cz, dx, dz, R, wt, dist] = f; if (dist > 0.05 && cx * dx + cz * dz < -0.25 * dist) continue; // (between two stems of one tree)
      const Rs = R * e.s, X = px + c * (cx + dx * R * IN) + w * (cz + dz * R * IN), Z = pz - w * (cx + dx * R * IN) + c * (cz + dz * R * IN), qx = c * dx + w * dz, qz = -w * dx + c * dz;
      if (e.tend > 0.5 && r() < 0.3) continue; root(X, Z, qx, qz, Math.min(3.2, Math.max(0.35, Rs * (1.5 + 2.3 * Math.abs(wt) * (0.5 + r())))) * (e.tend > 0.5 ? 0.7 : 1) + Rs * (0.55 - IN), Math.min(0.24, Rs * (0.25 + 0.17 * Math.min(1, Math.abs(wt)))), Rs * 0.36, { x: px + c * cx + w * cz - ox, z: pz - w * cx + c * cz - oz, R: Rs }); } // (a lawn is topped up over them)
    for (const f of forks.sort((p, q) => q[4] - p[4])) { if (nt >= TUBES || !big) break; const s = r() < 0.5 ? -1 : 1; root(f[0], f[1], Math.cos(f[2] + s * (0.5 + r() * 0.4)), Math.sin(f[2] + s * (0.5 + r() * 0.4)), f[3], f[4], -0.6 * f[4]); } // (it leaves from inside the root it forks off)
    flat(M, o + nt * TR * (TC + 1), (TUBES - nt) * TR * (TC + 1)); o += TUBES * TR * (TC + 1);
    // -- twigs and dead branches; a tended lawn is raked
    const D = dropsOf(sp, month), rad = e.w * 0.5, ns = sp === 'sapling' || !D ? 0 : Math.round(STICKS * (e.tend > 0.5 ? 0.2 : Math.min(1, rad / 4)) * (0.6 + r() * 0.6));
    for (let k = 0; k < STICKS; k++) { const at = o + k * SR * (SC + 1); let ok = k < ns; if (ok) { const g = r() * TAU, d = e.R + 0.3 + Math.sqrt(r()) * rad * 0.9, l = (0.18 + r() * r() * 1.3) * Math.min(1, rad / 3), h = r() * TAU, sr = 0.005 + l * 0.011, x = px + Math.cos(g) * d, z = pz + Math.sin(g) * d, pts = [], b = (r() - 0.5) * 0.5;
      for (let j = 0; j < SR; j++) { const t = j / (SR - 1) - 0.5, X = x + Math.cos(h + b * t) * l * t, Z = z + Math.sin(h + b * t) * l * t; if (!open(X, Z)) ok = false; pts.push([X - ox, H(X, Z) + heap(X, Z) + sr * 0.8 + (j === SR - 1 ? r() * 0.05 * l : 0), Z - oz, sr * (1 - 0.65 * (t + 0.5))]); }
      if (ok) tube(M, at, pts, SR, SC, [tint[0] * 0.8, tint[1] * 0.78, tint[2] * 0.75], 1); } if (!ok) flat(M, at, SR * (SC + 1)); }
    o += STICKS * SR * (SC + 1);
    // -- leaves lying one by one, folded along their middle, each at its own tilt
    const nl = D ? Math.round(nLeaf * D[3] * (e.tend > 0.5 ? 0.55 : 1)) : 0;
    for (let k = 0; k < LEAVES; k++) { const at = o + k * 4; if (k >= nl) { flat(M, at, 4); continue; } const g = r() * TAU, d = e.R + Math.pow(r(), 0.75) * rad * 1.05, x = px + Math.cos(g) * d, z = pz + Math.sin(g) * d; if (!open(x, z)) { flat(M, at, 4); continue; }
      const lobed = sp === 'sycamore', h = r() * TAU, l = D[0] * (0.7 + r() * 0.6) * (lobed ? 1.5 : 1), wd = D[1] * (0.7 + r() * 0.6) * (lobed ? 0.75 : 0.95), ch = Math.cos(h), sh = Math.sin(h), y = H(x, z) + heap(x, z) + 0.006, up = (0.1 + r() * 0.45) * wd, tip = r() * 0.3 * l, co = D[2][Math.floor(r() * D[2].length)], q = 0.75 + r() * 0.5, X = x - ox, Z = z - oz, side = r() - 0.5;
      const P = [[-0.5, 0, 0], [0.05, 1, up * (0.7 + side)], [0.5, 0, tip], [0.05, -1, up * (0.7 - side)]]; for (let j = 0; j < 4; j++) { const [u, s, yy] = P[j]; M.P.setXYZ(at + j, X + ch * u * l - sh * s * wd, y + yy, Z + sh * u * l + ch * s * wd); const n = nrm(sh * s * 0.45, 1, -ch * s * 0.45); M.N.setXYZ(at + j, n[0], n[1], n[2]); M.U.setXY(at + j, u * 2 + (lobed ? 8 : 0), s); M.C.setXYZ(at + j, co[0] * q, co[1] * q, co[2] * q); } }
    for (const A of [M.P, M.N, M.U, M.C]) { A.addUpdateRange(slot * VERTS * A.itemSize, VERTS * A.itemSize); A.needsUpdate = true; }
    M.mesh.visible = true;
    floor(e, D, rad); return true;
  }
  // -- the floor under it
  function floor(e, D, rad) {
    const { sp, px, pz } = e; if (wellFree.length) { const ws = e.well = wellFree.pop(), mulch = !e.stone && (sp === 'sapling' || e.tend > 0.5), R0 = e.R, out = e.stone ? R0 + 0.35 + R0 * 0.3 : mulch ? R0 + (sp === 'sapling' ? 0.5 : 0.6 + R0 * 1.3) : R0 + Math.max(0.5, rad * 0.85), deep = e.stone ? 0.2 : mulch ? 0.95 : D ? D[4] : 0.3, F = [0.55, 1.02, 0, 0, 0, 0];
      for (let k = 2; k < WR; k++) F[k] = 1.02 + (out * 1.12 / R0 - 1.02) * Math.pow((k - 1) / (WR - 2), 1.5);
      for (let k = 0; k < WR; k++) for (let j = 0; j <= WC; j++) { const g = j / WC * TAU, Rj = e.hull ? hullAt(e, g) : R0, d = Rj * (k < 2 ? F[k] : 1) + (k < 2 ? 0 : R0 * F[k] - R0), x = px + Math.cos(g) * d, z = pz + Math.sin(g) * d, y = groundAt(x, z), t = ws * WV + k * (WC + 1) + j, on = k < 2 || open(x, z);
        const hx = groundAt(x + 0.3, z) - y, hz = groundAt(x, z + 0.3) - y, n = nrm(-hx / 0.3, 1, -hz / 0.3); const up = heapAt(e, d - Rj), sl = k > 0 ? up / (0.16 + Math.min(0.5, R0 * 0.5)) : 0; wP.set([x, y + 0.018 + up, z], t * 3); wN.set(nrm(n[0] + Math.cos(g) * sl, n[1], n[2] + Math.sin(g) * sl), t * 3); wA.set([d - Rj, out - R0, on ? deep : 0, mulch ? 1 : 0], t * 4); }
      for (const A of Object.values(wg.attributes)) { A.addUpdateRange(ws * WV * A.itemSize, WV * A.itemSize); A.needsUpdate = true; } well.visible = true; }
  }
  const hullAt = (e, g) => { const q = ((g + e.turn) / TAU * 12 % 12 + 12) % 12, i = Math.floor(q), f = q - i; return (e.hull[i] * (1 - f) + e.hull[(i + 1) % 12] * f) * e.s * 0.97; };
  function drop(e) {
    if (e.M) { flat(e.M, e.slot * VERTS, VERTS); e.M.P.addUpdateRange(e.slot * VERTS * 3, VERTS * 3); e.M.P.needsUpdate = true; e.M.free.push(e.slot); if (e.M.free.length === SLOTS) { e.M.mesh.visible = false; e.M.at = null; } }
    if (e.well !== undefined) { const p = e.well * WV * 3; wP.fill(-1e4, p, p + WV * 3); wg.attributes.position.addUpdateRange(p, WV * 3); wg.attributes.position.needsUpdate = true; wellFree.push(e.well); well.visible = wellFree.length < WELLS; }
  }
  // which trees have one: the nearest, by the mature models' measured feet
  function gather(x, z) {
    const seen = new Set(), list = [];
    for (const [sp, i, s, w, px, pz] of veg.around(x, z, reach)) { const L = veg.lib.species.get(sp), a = veg.inst.get(sp), v = a.T[i * 4 + 3], lod = L.lods[v], f = lod && lod.pack && lod.geo.userData.feet; if (!f || !f.length || sp === 'chap' || sp === 'chapbig') continue;
      let R = 0; for (const q of f) R = Math.max(R, q[6] + q[4]); R *= s; if (R < 0.03) continue; list.push({ key: sp + ':' + i, sp, i, v, s, w, R, px, pz, d: Math.hypot(px - x, pz - z) }); }
    { const st = [], a = veg.inst.get('boulder'), L = a && veg.lib.species.get('boulder'); if (L) for (const [sp, i, s, w, px, pz] of veg.around(x, z, reach * 0.8)) { if (sp !== 'boulder' || w < 0.7) continue; const v = L.variants[a.T[i * 4 + 3]]; if (!v || !v.hull) continue; const h = v.radii || (v.radii = Array.from({ length: 12 }, (_, k) => Math.hypot(v.hull[k * 2], v.hull[k * 2 + 1]) / 0.94)), R = h.reduce((p, q) => p + q, 0) / 12; st.push({ key: 'stone:' + i, stone: true, sp, i, s, w, R: R * s, hull: h, turn: a.P[i * 4 + 3], px, pz, d: Math.hypot(px - x, pz - z) - w / 2 }); } st.sort((p, q) => p.d - q.d); if (st.length > STONES) st.length = STONES;
      list.sort((p, q) => p.d - q.d); if (list.length > WELLS - STONES) list.length = WELLS - STONES; for (const e of st) want.has(e.key + e.s) || (e.tend = 0); S.stones = st; }
    queue.length = 0; for (const e of [...list, ...S.stones]) { seen.add(e.key + e.s); if (!want.has(e.key + e.s)) queue.push(e); }
    for (const [k, e] of want) if (!seen.has(k)) { drop(e); want.delete(k); }
    for (let k = 0; k < 12; k++) { const e = list[k], t = S.trunks[k]; if (!e) { t.set(0, 0, 0, 0); continue; } const tend = tended(e.px, e.pz); t.set(e.px, e.pz, e.R, tend > 0.5 || e.sp === 'sapling' ? e.R + 0.42 : e.R + e.w * 0.24); }
    S.n = list.length;
  }
  S.update = (dt, camera) => {
    const p = camera.position; T.t += dt; if (Math.hypot(p.x - T.x, p.z - T.z) > 3 || T.t > 2) { T.x = p.x; T.z = p.z; T.t = 0; gather(p.x, p.z); }
    for (let k = 0; k < 2 && queue.length; k++) { const e = queue.shift(); e.tend = tended(e.px, e.pz); want.set(e.key + e.s, e); if (!build(e)) want.delete(e.key + e.s); }
  };
  // what to compile before the first one shows: the floor, and any grown tree's roots (they all share one program)
  S.warmSet = () => { for (const [sp, L] of veg.lib.species) if (L.lods && L.lods[0] && L.lods[0].pack && L.lods[0].geo.userData.feet) { const M = setOf(sp, 0); if (M) return [well, M.mesh]; } return [well]; };
  S.wells = well; S.left = () => queue.length; return S;
}
