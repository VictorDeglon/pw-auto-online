// The Velvet Javelina: a cabaret lounge on open ground by the Carmel Mountain Plaza club strip, and the one building
// you can walk into. Dark stucco, a neon sign over a canopy, a doorman by the velvet rope. Inside: a stage with dancers
// in their show outfits, a DJ, a bar with its bartender and regulars, booths and high-tops, stage lights cutting through
// the haze. Everyone keeps their clothes on (the dancers are in party outfits, dancing).
// It's lit by what glows (neon, strips, the bar's shelf, beams): no real lights, which would recompile every shader in
// the game. Inside, the roof stops drawing (it still shades the room) so the camera can see. The people load only when
// you come near.
//   const CLUB = buildClub(H)   CLUB.update(dt, focus, night)   CLUB.at -> { x, z }
// H: { THREE, scene, heightAt, addPoly, ensureAvatar, makeHuman, animHuman, notify }
export const CLUB_AT = { x: -4339, z: -2437.7, rot: -1.866 }; // found clear of buildings, roads and parks, facing its street
const W = 24, DP = 18, HT = 6, DOOR = 2.6;
const CAST = [ // who's in, where (local metres: +z is the front door), doing what
  { a: 'Female_Party_01', x: -2.6, z: -6.6, y: 0.8, ry: 0, m: 'dance', t: 0 },
  { a: 'Female_Party_02', x: 0.2, z: -6.9, y: 0.8, ry: 0, m: 'salsa', t: 1.7 },
  { a: 'Female_Adult_12', x: 2.9, z: -6.6, y: 0.8, ry: 0, m: 'samba', t: 3.1 },
  { a: 'Male_Adult_05~a0000200032', x: 6.4, z: -5.6, y: 0, ry: 0.5, m: 'dance', t: 0.6, dj: true }, // headphones round his neck (src/wardrobe.js)
  { a: 'Business_Male_03', x: -10.9, z: -1.5, y: 0, ry: Math.PI / 2, m: 'talk2', t: 0 },
  { a: 'Business_Male_04~a0010000034', x: 3.0, z: 10.6, y: 0, ry: 0, m: 'idle', t: 0, door: true }, // the doorman: shades, broad (no reserved skins: src/reserved.js)
  { a: 'Male_Adult_02', x: -2.0, z: -2.2, y: 0, ry: Math.PI, m: 'cheer', t: 0.4 },
  { a: 'Female_Adult_08', x: -0.6, z: -2.6, y: 0, ry: Math.PI, m: 'cheer', t: 1.2 },
  { a: 'Male_Adult_09', x: 1.4, z: -2.4, y: 0, ry: Math.PI + 0.2, m: 'laugh', t: 0.2 },
  { a: 'Business_Female_02', x: -8.6, z: -0.3, y: 0, ry: -Math.PI / 2, m: 'talk', t: 0.9 },
  { a: 'Male_Adult_14', x: -8.6, z: 1.6, y: 0, ry: -Math.PI / 2, m: 'listen', t: 0.3 },
  { a: 'Female_Adult_14', x: 4.6, z: 1.8, y: 0, ry: -2.4, m: 'talk', t: 2.2 },
  { a: 'Male_Adult_11', x: 5.6, z: 0.9, y: 0, ry: 0.8, m: 'laugh', t: 1.4 },
];

export function buildClub(H) {
  const { THREE } = H, A = CLUB_AT, c = Math.cos(A.rot), s = Math.sin(A.rot);
  const world = (lx, lz) => [A.x + lx * c + lz * s, A.z - lx * s + lz * c]; // local metres -> world, as rotation.y = rot does it
  // a flat pad at the footprint's highest point; walls run down past the lowest so a slope never shows a gap
  let hi = -1e9, lo = 1e9; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const [x, z] = world(u * W / 2, v * DP / 2), h = H.heightAt(x, z); hi = Math.max(hi, h); lo = Math.min(lo, h); }
  const y0 = hi + 0.12, sink = y0 - lo + 0.6;
  const g = new THREE.Group(); g.position.set(A.x, y0, A.z); g.rotation.y = A.rot; H.scene.add(g);
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const glow = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  const stucco = M({ color: 0x3a2b33, roughness: 0.92 }), trim = M({ color: 0x1a1517, roughness: 0.6, metalness: 0.2 });
  const velvet = M({ color: 0x3a0f1c, roughness: 0.95, emissive: 0x16050b, emissiveIntensity: 1, envMapIntensity: 0.2 }), floorM = M({ color: 0x120e14, roughness: 0.55, metalness: 0, emissive: 0x0b0610, envMapIntensity: 0.15 });
  const box = (w, h, d, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const polys = [];
  const solid = (lx0, lz0, lx1, lz1, top) => { // an axis-aligned local box that blocks people and cars
    const P = []; for (const [u, v] of [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]]) P.push(...world(u, v)); polys.push(H.addPoly(P, y0 - sink, y0 + top));
  };
  // ---- the shell: stucco outside, velvet inside, a door in the middle of the front
  const T = 0.3, side = (W - DOOR) / 2;
  for (const [w, d, x, z] of [[W, T, 0, -DP / 2], [T, DP, -W / 2, 0], [T, DP, W / 2, 0], [side, T, -(DOOR + side) / 2, DP / 2], [side, T, (DOOR + side) / 2, DP / 2]]) {
    box(w, HT + sink, d, stucco, x, (HT - sink) / 2, z);
    solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, HT);
  }
  box(DOOR, HT - 3.2, T, stucco, 0, 3.2 + (HT - 3.2) / 2, DP / 2); // over the door
  for (const [w, d, x, z] of [[W - 0.7, 0.04, 0, -DP / 2 + 0.17], [0.04, DP - 0.7, -W / 2 + 0.17, 0], [0.04, DP - 0.7, W / 2 - 0.17, 0], [side - 0.3, 0.04, -(DOOR + side) / 2, DP / 2 - 0.17], [side - 0.3, 0.04, (DOOR + side) / 2, DP / 2 - 0.17]])
    box(w, HT - 0.1, d, velvet, x, HT / 2, z);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, DP - 0.6), floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; floor.receiveShadow = true; g.add(floor);
  const roofM = trim.clone(), roof = box(W + 0.4, 0.35, DP + 0.4, roofM, 0, HT + 0.17, 0); // inside, it stops drawing but still shades the room
  // a paved apron out front, a slab deep enough to meet the ground where it falls away
  box(W + 6, 1.6, 10, M({ color: 0x3b3a39, roughness: 0.95 }), 0, -0.79, DP / 2 + 5);
  box(W + 0.5, 0.5, 0.5, trim, 0, HT + 0.1, DP / 2 + 0.05); // parapet cap along the front
  // ---- out front: a canopy over the door, the sign, the rope
  box(5.4, 0.22, 2.6, trim, 0, 3.55, DP / 2 + 1.3);
  box(5.4, 0.04, 0.04, glow('#ff3fa4', 2.2), 0, 3.44, DP / 2 + 2.6); // a neon tube along the canopy's edge
  for (const x of [-2.5, 2.5]) box(0.12, 3.5, 0.12, trim, x, 1.75, DP / 2 + 2.5);
  const sign = signTex(THREE), signMat = new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, depthWrite: false });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.75), signMat); signMesh.position.set(0, 4.75, DP / 2 + 0.2); g.add(signMesh);
  const brass = M({ color: 0xc9a14a, roughness: 0.3, metalness: 1 }), rope = M({ color: 0x8a0f24, roughness: 0.7 });
  for (const x of [1.9, 4.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.0, 12), brass); p.position.set(x, 0.5, DP / 2 + 1.6); g.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), brass); b.position.set(x, 1.03, DP / 2 + 1.6); g.add(b); }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(1.9, 0.95, DP / 2 + 1.6), new THREE.Vector3(3.05, 0.62, DP / 2 + 1.6), new THREE.Vector3(4.2, 0.95, DP / 2 + 1.6)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.025, 6), rope));
  // ---- the stage: black gloss, a light strip along its lip, a pleated curtain, a truss of cans and their beams
  box(10, 0.8, 4, M({ color: 0x0c0a0d, roughness: 0.15, metalness: 0.3 }), 0, 0.4, -DP / 2 + 2.15); solid(-5, -DP / 2, 5, -DP / 2 + 4.15, 0.8);
  box(10, 0.05, 0.05, glow('#ff4fd8', 2), 0, 0.8, -DP / 2 + 4.17);
  box(10, 0.04, 0.04, glow('#5ad8ff', 1.6), 0, 0.06, -DP / 2 + 4.2);
  const cur = new THREE.PlaneGeometry(11, 5.3, 64, 1), cp = cur.attributes.position; for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 9) * 0.07); cur.computeVertexNormals();
  const curtain = new THREE.Mesh(cur, M({ color: 0x6a0c1e, roughness: 0.9, emissive: 0x2a0410, side: THREE.DoubleSide })); curtain.position.set(0, 0.8 + 2.65, -DP / 2 + 0.4); g.add(curtain);
  g.add(overhead(THREE)); // the ceiling, and the truss the stage lights hang from
  const BEAM = ['#ff4fd8', '#8a5cff', '#ffb347', '#5ad8ff'], beams = [];
  BEAM.forEach((col, i) => {
    const x = -4.2 + i * 2.8, can = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 12), trim); can.position.set(x, 5.05, -DP / 2 + 4.6); can.rotation.x = 0.55; g.add(can);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    cone.position.set(x, 3.0, -DP / 2 + 3.4); cone.rotation.x = -0.55; g.add(cone); beams.push(cone);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); spot.rotation.x = -Math.PI / 2; spot.position.set(x, 0.82, -DP / 2 + 2.2); g.add(spot); beams.push(spot);
  });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 2), M({ color: 0xdfe4ea, roughness: 0.05, metalness: 1, flatShading: true })); ball.position.set(0, 5.1, 0); g.add(ball);
  // ---- the DJ's booth, stage right
  box(2.4, 1.15, 1.0, trim, 6.4, 0.575, -4.6); solid(5.2, -5.1, 7.6, -4.1, 1.15);
  box(2.3, 0.5, 0.02, new THREE.MeshBasicMaterial({ map: eqTex(THREE), toneMapped: false }), 6.4, 0.6, -4.09);
  for (const x of [5.9, 6.9]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), trim); d.position.set(x, 1.18, -4.6); g.add(d); }
  // ---- the bar along the left wall: counter, a back shelf glowing behind the bottles, stools
  const wood = M({ color: 0x2b1810, roughness: 0.4 });
  box(1.0, 1.1, 9, wood, -W / 2 + 3.2, 0.55, -1); box(1.2, 0.06, 9.2, M({ color: 0x0f0f12, roughness: 0.08, metalness: 0.4 }), -W / 2 + 3.2, 1.13, -1); solid(-W / 2 + 2.7, -5.5, -W / 2 + 3.7, 3.5, 1.1);
  box(0.4, 2.2, 9, trim, -W / 2 + 0.55, 1.9, -1); box(0.05, 2.0, 8.8, glow('#ffb35a', 0.9), -W / 2 + 0.77, 1.9, -1);
  const bottle = new THREE.CylinderGeometry(0.04, 0.045, 0.3, 8), bm = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
  const bottles = new THREE.InstancedMesh(bottle, bm, 66), mm = new THREE.Matrix4(), BC = ['#7a4a12', '#2e5a2a', '#c8d6d8', '#5a1018', '#b5832b'];
  for (let i = 0; i < 66; i++) { const row = i % 3, k = Math.floor(i / 3); mm.makeTranslation(-W / 2 + 0.95, 1.2 + row * 0.62, -5.2 + k * 0.4); bottles.setMatrixAt(i, mm); bottles.setColorAt(i, new THREE.Color(BC[(i * 7) % BC.length])); }
  g.add(bottles);
  for (let i = 0; i < 6; i++) { const z = -4.6 + i * 1.45, st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.2, 0.75, 10), trim); st.position.set(-W / 2 + 4.2, 0.375, z); g.add(st); const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), rope); seat.position.set(-W / 2 + 4.2, 0.79, z); g.add(seat); }
  // ---- booths on the right, high-tops in the middle
  const sofa = M({ color: 0x4a0d1d, roughness: 0.75 });
  for (const z of [-0.5, 3.5]) { box(1.0, 1.0, 3.2, sofa, W / 2 - 0.85, 0.5, z); box(2.4, 0.5, 0.8, sofa, W / 2 - 2.0, 0.25, z - 1.4); box(2.4, 0.5, 0.8, sofa, W / 2 - 2.0, 0.25, z + 1.4); box(1.0, 0.72, 1.4, wood, W / 2 - 2.2, 0.36, z); solid(W / 2 - 2.8, z - 1.8, W / 2 - 0.3, z + 1.8, 1.0); }
  for (const [x, z] of [[-2.2, 2.2], [0.8, 4.6], [3.6, 2.6], [-4.8, 5.4]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 1.05, 10), trim); p.position.set(x, 0.52, z); g.add(p); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), wood); t.position.set(x, 1.06, z); g.add(t); }
  // a pink glow strip round the room at knee height, the house lights of a place like this
  box(W - 0.8, 0.03, 0.03, glow('#ff4fd8', 1.2), 0, 0.35, DP / 2 - 0.4); box(0.03, 0.03, DP - 1, glow('#ff4fd8', 1.2), W / 2 - 0.36, 0.35, 0);

  // ---- the people: loaded when you come near, animated while you're close
  const people = []; let asked = false, greeted = false;
  async function cast() {
    asked = true;
    for (const p of CAST) {
      if (!(await H.ensureAvatar(p.a))) continue;
      const r = H.makeHuman(p.a); if (!r) continue;
      r.g.position.set(p.x, p.y, p.z); r.g.rotation.y = p.ry; g.add(r.g); r.mixer.setTime(p.t); people.push({ r, m: p.m });
    }
  }
  let t = 0;
  return {
    at: { x: A.x, z: A.z }, polys,
    update(dt, focus, night = 0) {
      const dx = focus.x - A.x, dz = focus.z - A.z, d = Math.hypot(dx, dz);
      if (d < 260 && !asked) cast();
      const lx = dx * c - dz * s, lz = dx * s + dz * c, inside = Math.abs(lx) < W / 2 && Math.abs(lz) < DP / 2;
      g.visible = d < 900; if (!g.visible) return; // far off: nothing to draw
      roofM.colorWrite = roofM.depthWrite = !inside;
      if (inside && !greeted) { greeted = true; H.notify && H.notify('<b>The Velvet Javelina</b>. Cabaret every night.', '', 3500); }
      signMat.color.setScalar(0.55 + 0.6 * night);
      t += dt; ball.rotation.y += dt * 0.6;
      for (let i = 0; i < beams.length; i += 2) { const k = i / 2, sw = Math.sin(t * 0.9 + k * 1.7) * 0.35; beams[i].rotation.z = sw; beams[i + 1].position.x = -4.2 + k * 2.8 - Math.sin(sw) * 2.6; }
      if (d < 90) for (const p of people) H.animHuman(p.r, 0, dt, p.m);
    },
  };
}

// Overhead, as clubs have it: a ribbed deck sprayed black on open joists, a duct, the sprinklers' pipe, the lights' box
// truss with its clamps and cables, a rod for the mirror ball. Nothing lights it but what glows in the room, so each
// corner's light is worked out here once from the stage, the bar's shelf and the strips. Its faces look down and
// sideways only: from above, where the camera can go, there is nothing to look through.
function overhead(THREE) {
  const p = [], c = [], u = [], ix = [], TOP = HT - 0.03, Z0 = -DP / 2 + 0.2, Z1 = DP / 2 - 0.2, X0 = -W / 2 + 0.2, X1 = W / 2 - 0.2, TZ = -DP / 2 + 4.6; let sd = 77; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const L = [[-3.4, 0.9, -6.4, 1, 0.2, 0.62, 7], [0, 0.9, -5, 0.55, 0.3, 1, 6], [3.4, 0.9, -6.4, 0.3, 0.62, 1, 7], [1.4, 0.9, -6.8, 1, 0.55, 0.2, 5], ...[-4.6, -1, 2.6].map(z => [-W / 2 + 1.3, 2.7, z, 1, 0.52, 0.2, 2.6]), [W / 2 - 0.6, 0.5, -4, 1, 0.22, 0.6, 3], [W / 2 - 0.6, 0.5, 4, 1, 0.22, 0.6, 3], [-6, 0.5, DP / 2 - 0.6, 1, 0.22, 0.6, 3], [6, 0.5, DP / 2 - 0.6, 1, 0.22, 0.6, 3], [6.4, 0.9, -3.8, 0.4, 0.75, 1, 2.4]]; // x, y, z, colour, how strong
  const V = (x, y, z, nx, ny, nz, a, uu, vv) => { const o = [0.016, 0.012, 0.02]; for (const l of L) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, k = Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2) * 0.85 + 0.15) * l[6] / (d2 + 1.5); for (let i = 0; i < 3; i++) o[i] += l[3 + i] * k; } p.push(x, y, z); u.push(uu, vv); c.push(...o.map(q => q * a)); return p.length / 3 - 1; };
  // a flat piece from its corners (anticlockwise as seen), cut into n along its first side; a: how much light its paint gives back
  const face = (A, B, C, D, a, n = 1, aB = a) => { const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...q) || 1, w = Math.hypot(...e), h = Math.hypot(...f), u0 = r() * 5; let was = null; for (let i = 0; i <= n; i++) { const t = i / n, P = [0, 1, 2].map(k => A[k] + e[k] * t), Q = [0, 1, 2].map(k => D[k] + (C[k] - D[k]) * t), N = q.map(v => v / l), now = [V(...P, ...N, a, u0 + w * t, 0), V(...Q, ...N, aB, u0 + w * t, h)]; if (was) ix.push(was[0], now[0], now[1], was[0], now[1], was[1]); was = now; } };
  const under = (x0, x1, z0, z1, y, a, n = 1) => x1 - x0 > z1 - z0 ? face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], a, n) : face([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], a, n), bar = (x0, x1, y0, y1, z0, z1, a, n = 1) => { under(x0, x1, z0, z1, y0, a, n); if (x1 - x0 > z1 - z0) { face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], a, n, a * 0.7); face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], a, n, a * 0.7); } else { face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], a, n, a * 0.7); face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], a, n, a * 0.7); } };
  const rod = (A, B, R, a, seg = 6, n = 1) => { const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d), t = d.map(v => v / l), h = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]], m = Math.hypot(...s), S = s.map(v => v / m), T = [S[1] * t[2] - S[2] * t[1], S[2] * t[0] - S[0] * t[2], S[0] * t[1] - S[1] * t[0]]; let was = null; for (let i = 0; i <= n; i++) { const now = []; for (let k = 0; k <= seg; k++) { const g = k / seg * 6.28319, N = [0, 1, 2].map(j => S[j] * Math.cos(g) + T[j] * Math.sin(g)); now.push(V(...[0, 1, 2].map(j => A[j] + d[j] * i / n + N[j] * R), ...N, a, l * i / n, g * R)); } if (was) for (let k = 0; k < seg; k++) ix.push(was[k], was[k + 1], now[k + 1], was[k], now[k + 1], now[k]); was = now; } };
  // the deck: a rib every 0.3 m, dark up in the flutes
  for (let x = X0; x < X1 - 0.01; x += 0.3) { const w = Math.min(0.3, X1 - x), A = [[0, 0], [0.13, 0], [0.17, 0.04], [0.26, 0.04], [0.3, 0]].map(([e, y]) => [x + e * w / 0.3, HT - 0.062 + y]), k = 0.15 + r() * 0.03; for (let i = 0; i < 4; i++) { const [a, b] = [A[i], A[i + 1]]; face([a[0], a[1], Z1], [a[0], a[1], Z0], [b[0], b[1], Z0], [b[0], b[1], Z1], k * (a[1] > HT - 0.05 ? 0.5 : 1), 8, k * (b[1] > HT - 0.05 ? 0.5 : 1)); } }
  const J = HT - 0.42; for (let z = Z0 + 1.0; z < Z1; z += 1.76) { for (const g of [-1, 1]) { bar(X0, X1, HT - 0.07, HT - 0.062, z + g * 0.03 - 0.022, z + g * 0.03 + 0.022, 0.2, 8); bar(X0 + 0.3, X1 - 0.3, J, J + 0.006, z + g * 0.03 - 0.024, z + g * 0.03 + 0.024, 0.24, 8); bar(X0 + 0.3, X1 - 0.3, J + 0.006, J + 0.05, z + g * 0.01 - 0.003, z + g * 0.01 + 0.003, 0.22, 8); } const n = 46; for (let i = 0; i < n; i++) { const a = X0 + 0.3 + (X1 - X0 - 0.6) * i / n, b = a + (X1 - X0 - 0.6) / n; rod([a, i % 2 ? HT - 0.08 : J + 0.02, z], [b, i % 2 ? J + 0.02 : HT - 0.08, z], 0.01, 0.24, 4); } } // the joists
  for (const x of [-6, 6]) for (const y of [J - 0.004, HT - 0.09]) bar(x - 0.014, x + 0.014, y, y + 0.005, Z0, Z1, 0.2, 10);
  const D = [8.6, J - 0.36]; for (let z = Z0; z < Z1 - 0.1; z += 1.2) { const e = Math.min(z + 1.2, Z1); rod([D[0], D[1], z], [D[0], D[1], e], 0.29, 0.2 + r() * 0.03, 20, 2); rod([D[0], D[1], e - 0.03], [D[0], D[1], e], 0.304, 0.26, 20); for (const g of [-1, 1]) rod([D[0] + g * 0.31, D[1], e - 0.015], [D[0] + g * 0.31, HT - 0.06, e - 0.015], 0.004, 0.2, 4); } // the duct, in lengths
  for (const z of [-3.4, 0.2, 3.8]) { bar(D[0] - 0.62, D[0] - 0.27, D[1] - 0.13, D[1] + 0.13, z - 0.3, z + 0.3, 0.2); for (let k = 0; k < 6; k++) face([D[0] - 0.625, D[1] - 0.11 + k * 0.037, z - 0.27], [D[0] - 0.625, D[1] - 0.11 + k * 0.037, z + 0.27], [D[0] - 0.65, D[1] - 0.09 + k * 0.037, z + 0.27], [D[0] - 0.65, D[1] - 0.09 + k * 0.037, z - 0.27], 0.3); } // its grilles
  rod([-3.2, J - 0.08, Z0], [-3.2, J - 0.08, Z1], 0.032, 0.24, 8, 12); for (let z = Z0 + 1.4; z < Z1; z += 3) { rod([-3.2, J - 0.08, z - 0.03], [-3.2, J - 0.08, z + 0.03], 0.045, 0.28, 8); rod([-3.2, J - 0.05, z + 0.4], [-3.2, HT - 0.06, z + 0.4], 0.005, 0.2, 4); rod([-9.5, J - 0.08, z], [6.4, J - 0.08, z], 0.017, 0.24, 6, 10); for (let x = -9; x < 6.4; x += 3) { rod([x, J - 0.08, z], [x, J - 0.17, z], 0.011, 0.3, 5); rod([x, J - 0.175, z], [x, J - 0.17, z], 0.024, 0.5, 8); } } // the sprinklers
  // the truss: four tubes, a zigzag down each side, clamps, chains up to the joists, cables looped along it
  const Y = 5.34, q = 0.13; for (const a of [-q, q]) for (const b of [-q, q]) { rod([-5.5, Y + a, TZ + b], [5.5, Y + a, TZ + b], 0.025, 0.5, 8, 14); } for (let i = 0; i < 30; i++) { const a = -5.5 + i * 11 / 30, b = a + 11 / 30, k = i % 2 ? q : -q; for (const g of [-q, q]) { rod([a, Y + k, TZ + g], [b, Y - k, TZ + g], 0.009, 0.5, 4); rod([a, Y + g, TZ + k], [b, Y + g, TZ - k], 0.009, 0.45, 4); } }
  for (const x of [-4.8, 0, 4.8]) for (const g of [-1, 1]) rod([x, Y + q, TZ + g * q], [x, HT - 0.1, TZ + g * 0.05], 0.007, 0.3, 4);
  for (let i = 0; i < 4; i++) { const x = -4.2 + i * 2.8; bar(x - 0.03, x + 0.03, Y - q - 0.05, Y - q + 0.03, TZ - q - 0.035, TZ - q + 0.035, 0.35); for (const g of [-1, 1]) bar(x + g * 0.2 - 0.006, x + g * 0.2 + 0.006, 5.03, Y - q - 0.02, TZ - q - 0.02, TZ - q + 0.02, 0.35); bar(x - 0.206, x + 0.206, Y - q - 0.03, Y - q - 0.02, TZ - q - 0.02, TZ - q + 0.02, 0.35); let was = null; for (let k = 0; k <= 8; k++) { const t = k / 8, now = [x + t * 2.6, Y + q - 0.02 - Math.sin(t * Math.PI) * 0.16 - (i % 2) * 0.03, TZ + q + 0.03]; if (was) rod(was, now, 0.008, 0.16, 5); was = now; } }
  rod([0, 5.46, 0], [0, HT - 0.06, 0], 0.008, 0.5, 6); rod([0, 5.46, 0], [0, 5.56, 0], 0.045, 0.4, 10); // the mirror ball's motor and rod
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, map: sprayTex(THREE) })); m.name = 'club:overhead'; return m;
}
// black spray over steel: uneven, dusty, a run here and there and bare metal where something rubbed
function sprayTex(THREE) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = '#c4c4c4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { const a = r() * 256, b = r() * 256, R = 12 + r() * 40, k = r() < 0.5 ? 0 : 255; for (const o of [0, -256, 256]) for (const q of [0, -256, 256]) { const g = x.createRadialGradient(a + o, b + q, 0, a + o, b + q, R); g.addColorStop(0, `rgba(${k},${k},${k},.13)`); g.addColorStop(1, `rgba(${k},${k},${k},0)`); x.fillStyle = g; x.fillRect(a + o - R, b + q - R, R * 2, R * 2); } }
  for (let i = 0; i < 2600; i++) { const k = r() < 0.6 ? 30 : 255; x.fillStyle = `rgba(${k},${k},${k},${(0.06 + r() * 0.2).toFixed(2)})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1 + r() * 1.6); } for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(255,255,255,${(0.08 + r() * 0.2).toFixed(2)})`; x.lineWidth = 0.7; const a = r() * 256, b = r() * 256; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 50, b + (r() - 0.5) * 12); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// the neon over the door: the name in script, a line under it
function signTex(THREE) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [blur, a] of [[28, 0.9], [10, 1], [0, 1]]) { x.shadowColor = '#ff2fa0'; x.shadowBlur = blur; x.fillStyle = blur ? `rgba(255,80,190,${a})` : '#ffe3f4'; x.font = '120px Yellowtail, cursive'; x.fillText('Velvet Javelina', 512, 108); }
  x.shadowColor = '#3fe0ff'; x.shadowBlur = 16; x.fillStyle = '#bff6ff'; x.font = '600 40px "Barlow Condensed", sans-serif'; x.fillText('CABARET  ·  LOUNGE  ·  21+', 512, 210);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the booth's front: an equalizer frozen mid-beat
function eqTex(THREE) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#07060a'; x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 24; i++) { const h = 8 + Math.abs(Math.sin(i * 1.7) * 44); const gr = x.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#5ad8ff'); gr.addColorStop(1, '#ff4fd8'); x.fillStyle = gr; x.fillRect(6 + i * 10.4, 60 - h, 7, h); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
