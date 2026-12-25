// Poway High School campus: the Blender-built GLB from tools/phs replaces the game's generic buildings there.
//
// Refresh the inputs after every tools/phs build (run from the repo root):
//   python3 -c "import json,shutil;shutil.copy('build/phs/phs_game.glb','assets/phs/phs.glb');open('data/phs.js','w').write('window.PHS_MANIFEST = '+json.dumps(json.load(open('build/phs/phs_manifest.json')),separators=(',',':'))+';\n')"
//
// Frames. The GLB is glTF Y-up metres in a campus-local frame: x = metres east, z = -metres north of
// manifest.frame.origin_lat/lon. The game (index.html aerInv) uses x = (lon - LON0) * KX, z = -(lat - LAT0) * KZ.
// Both are linear in lat/lon, so campus -> game is affine: one root Group with
//   position (ox, 0, oz), scale (KX / m_per_deg_lon, 1, KZ / m_per_deg_lat).
// Heights in the GLB are relative to the ground: "drape" vertices store a lift above the ground under them,
// "rigid" nodes have y = 0 at the lowest of their gtp_anchor points (gtp_anchor_ref = reuse another node's offset).
//
// API (index.html hooks are marked `// PHS`):
//   initPHS(ctx)          before buildWorld: manifest, campus polygon, GTP_NATURE_EXCLUDE, starts the GLB download
//   phsSkip(x, z)         point inside the campus (game x/z): buildWorld skips its own houses/pools/trees there
//   phsSkipFlat(flat)     same test on a footprint's centroid, for D.buildings
//   excludePoly()         campus polygon as a flat game [x0, z0, x1, z1, ...] array
//   loadPHS(ctx)          after buildWorld: place + ground-conform the GLB, colliders, doors/gates, zones
//   updatePHS(dt, pos)    every frame: door/gate animation, zone notices, "press E" hint, far-away culling
//   interactPHS(pos)      E key: open/close the nearest door or gate (true if one toggled)
//   groundAt(x, z)        the campus's own ground (draped cover and paving) at a point, or null: index.html heightAt
//                         stands cars and people on it instead of the terrain a few cm under it
// ctx: { THREE, scene, gltfLoader, heightAt, addPoly, notify, LAT0, LON0, KX, KZ, aniso? }

const GLB_URL = new URL('../assets/phs/phs.glb', import.meta.url).href;
const REACH = 3;          // m from a door/gate leaf (hinge to free edge) for E to work
const WALK_UNDER = 1.8;   // boxes raised at least this far off the ground get no 2-D collider (bleachers)
const CULL_DIST = 1900;   // hide the campus when the focus is this far from its centre (chunks use 1700)
const OFFSET = [[-1, -2], [-2, -4], [-4, -8]]; // polygonOffset factor/units: ground cover, surfaces, markings/paths

const S = {
  tried: false, ready: false, M: null, F: null, poly: null, bb: null, cx: 0, cz: 0, glb: null, root: null, mixer: null,
  groups: [], leaves: [], zones: [], inZone: new Set(), onCampus: false, lastNote: new Map(),
  near: null, hinted: new Map(), scan: 0, ctx: null,
};
export const state = S;

// ------------------------------------------------------------------ geometry helpers (game x/z)
function pip(x, z, p) {
  let inside = false; const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function bbox(f) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); }
  return [a, b, c, d];
}
const gx = e => S.F.ox + e * S.F.sx;           // campus metres east  -> game x
const gz = n => S.F.oz - n * S.F.sz;           // campus metres north -> game z
function toGame(flat) { const out = new Array(flat.length); for (let i = 0; i < flat.length; i += 2) { out[i] = gx(flat[i]); out[i + 1] = gz(flat[i + 1]); } return out; }
function minGround(H, f) { let m = Infinity; for (let i = 0; i < f.length; i += 2) m = Math.min(m, H(f[i], f[i + 1])); return m; }
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ before buildWorld
export async function initPHS(ctx) {
  if (S.tried) return !!S.M; // one attempt: the skips in buildWorld must agree with what loadPHS places
  S.tried = true;
  try {
    if (!window.PHS_MANIFEST) await import('../data/phs.js'); // classic `window.PHS_MANIFEST = …` file, also valid as a module
    const M = window.PHS_MANIFEST; if (!M || !M.frame || !M.campus) throw new Error('window.PHS_MANIFEST missing');
    // without the model, keep the game's own buildings/trees there rather than leave a hole
    if (!(await fetch(GLB_URL, { method: 'HEAD' }).then(r => r.ok, () => false))) throw new Error(GLB_URL + ' not found');
    const f = M.frame;
    S.F = { ox: (f.origin_lon - ctx.LON0) * ctx.KX, oz: -(f.origin_lat - ctx.LAT0) * ctx.KZ, sx: ctx.KX / f.m_per_deg_lon, sz: ctx.KZ / f.m_per_deg_lat };
    S.M = M; S.poly = toGame(M.campus); S.bb = bbox(S.poly);
    S.cx = (S.bb[0] + S.bb[2]) / 2; S.cz = (S.bb[1] + S.bb[3]) / 2;
    (window.GTP_NATURE_EXCLUDE ||= []).push(S.poly);
    if (ctx.gltfLoader) S.glb = ctx.gltfLoader.loadAsync(GLB_URL).catch(e => { console.warn('PHS: could not load', GLB_URL, e); return null; });
    return true;
  } catch (e) {
    console.warn('PHS: campus disabled:', e); S.M = S.poly = S.bb = null; return false;
  }
}
// the draped ground as a half-metre height grid (the highest layer at each cell's centre), built once after draping
const CELL = 0.5;
// the campus ground was modelled out over the streets round it (Espola Road's asphalt and walk): those triangles go,
// so the game's own street shows there and the ground's height (groundGrid) doesn't lift the road
function trimPublic(m, onPublic) {
  m.updateMatrixWorld(true);
  const g = m.geometry, p = g.attributes.position, e = m.matrixWorld.elements, ix = g.index ? g.index.array : null, tris = ix ? ix.length / 3 : p.count / 3;
  const wx = i => e[0] * p.getX(i) + e[4] * p.getY(i) + e[8] * p.getZ(i) + e[12], wz = i => e[2] * p.getX(i) + e[6] * p.getY(i) + e[10] * p.getZ(i) + e[14];
  const on = new Int8Array(p.count).fill(-1), at = i => on[i] >= 0 ? on[i] : (on[i] = onPublic(wx(i), wz(i), -0.2) ? 1 : 0);
  const keep = []; let cut = 0;
  for (let t = 0; t < tris; t++) {
    const a = ix ? ix[t * 3] : t * 3, b = ix ? ix[t * 3 + 1] : t * 3 + 1, c = ix ? ix[t * 3 + 2] : t * 3 + 2;
    const n = at(a) + at(b) + at(c), mid = onPublic((wx(a) + wx(b) + wx(c)) / 3, (wz(a) + wz(b) + wz(c)) / 3, -0.2);
    if (n >= 2 || (mid && n >= 1)) { cut++; continue; } keep.push(a, b, c);
  }
  if (!cut) return 0;
  g.setIndex(keep); g.computeBoundingBox(); g.computeBoundingSphere(); return cut;
}
// a merged mesh of many props (the campus furniture is one mesh): its pieces (triangles joined by shared corners) that
// are prop-sized and stand on a public street's asphalt go; each of the rest (the pieces that touch, seen from above: a
// bench's slats and legs, a picnic table and its seats) gets a collider, the outline of its lower 1.2 m (an umbrella's
// canopy overhangs, and you walk under it), so benches, tables, bins and lamp posts stop you instead of letting you through.
// Returns [dropped, colliders].
function propPieces(m, onStreet, addPoly) {
  m.updateMatrixWorld(true);
  const g = m.geometry, p = g.attributes.position, e = m.matrixWorld.elements, ix = g.index ? g.index.array : null, tris = ix ? ix.length / 3 : p.count / 3;
  if (p.count > 400000) return [0, 0];
  const par = new Int32Array(p.count); for (let i = 0; i < p.count; i++) par[i] = i;
  const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const seen = new Map(); // (split corners: the same position is the same corner)
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1e3) + ',' + Math.round(p.getY(i) * 1e3) + ',' + Math.round(p.getZ(i) * 1e3), j = seen.get(k); if (j === undefined) seen.set(k, i); else join(i, j); }
  const v = t => ix ? ix[t] : t;
  const used = new Uint8Array(p.count); // (corners no triangle uses: an index already trimmed leaves them in the buffer)
  for (let t = 0; t < tris; t++) { const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2); join(a, b); join(b, c); used[a] = used[b] = used[c] = 1; }
  const W = new Float32Array(p.count * 3), box = new Map();
  for (let i = 0; i < p.count; i++) { if (!used[i]) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], r = find(i), B = box.get(r);
    W[i * 3] = X; W[i * 3 + 1] = Y; W[i * 3 + 2] = Z;
    if (!B) box.set(r, [X, Y, Z, X, Y, Z]); else { if (X < B[0]) B[0] = X; if (Y < B[1]) B[1] = Y; if (Z < B[2]) B[2] = Z; if (X > B[3]) B[3] = X; if (Y > B[4]) B[4] = Y; if (Z > B[5]) B[5] = Z; } }
  const small = B => B[3] - B[0] < 6 && B[5] - B[2] < 6 && B[4] - B[1] < 3;
  const drop = new Set();
  if (onStreet) for (const [r, B] of box) if (small(B) && onStreet((B[0] + B[3]) / 2, (B[2] + B[5]) / 2)) drop.add(r);
  if (drop.size) { const keep = []; for (let t = 0; t < tris; t++) { const a = v(t * 3); if (!drop.has(find(a))) keep.push(a, v(t * 3 + 1), v(t * 3 + 2)); } g.setIndex(keep); g.computeBoundingBox(); g.computeBoundingSphere(); }
  if (!addPoly) return [drop.size, 0];
  // the props: pieces within half a metre of each other, seen from above, are one
  const roots = []; for (const [r, B] of box) if (!drop.has(r) && small(B)) roots.push(r);
  const gi = new Map(roots.map((r, i) => [r, i])), gp = roots.map((_, i) => i), gf = i => { while (gp[i] !== i) i = gp[i] = gp[gp[i]]; return i; }, C = 0.5, cell = new Map();
  for (let i = 0; i < roots.length; i++) {
    const B = box.get(roots[i]);
    for (let a = Math.floor((B[0] - 0.1) / C); a <= Math.floor((B[3] + 0.1) / C); a++) for (let b = Math.floor((B[2] - 0.1) / C); b <= Math.floor((B[5] + 0.1) / C); b++) {
      const k = (a + 50000) * 100000 + b + 50000, o = cell.get(k); if (o === undefined) cell.set(k, i); else { const x = gf(o), y = gf(i); if (x !== y) gp[x] = y; }
    }
  }
  const lo = new Map(), hi = new Map(); // a prop's foot and top
  for (let i = 0; i < roots.length; i++) { const B = box.get(roots[i]), q = gf(i); lo.set(q, Math.min(lo.get(q) ?? 1e9, B[1])); hi.set(q, Math.max(hi.get(q) ?? -1e9, B[4])); }
  const pts = new Map();
  for (let i = 0; i < p.count; i++) {
    if (!used[i]) continue; const k = gi.get(find(i)); if (k === undefined) continue; const q = gf(k);
    if (W[i * 3 + 1] > lo.get(q) + 1.2) continue; let a = pts.get(q); if (!a) pts.set(q, a = []); a.push(W[i * 3], W[i * 3 + 2]);
  }
  let n = 0;
  for (const [q, a] of pts) {
    const h = hull(a); if (h.length < 6) continue;
    let A = 0; for (let i = 0, j = h.length - 2; i < h.length; j = i, i += 2) A += h[j] * h[i + 1] - h[i] * h[j + 1];
    if (Math.abs(A) / 2 < 0.01) continue; // a wire, a sign's post
    addPoly(h, lo.get(q) - 0.3, hi.get(q)); n++;
  }
  return [drop.size, n];
}
function hull(flat) { // the convex outline of points [x0, z0, x1, z1, ...] (monotone chain), flat
  const P = []; for (let i = 0; i < flat.length; i += 2) P.push([Math.round(flat[i] * 100) / 100, Math.round(flat[i + 1] * 100) / 100]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return [];
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), L = [], U = [];
  for (const q of P) { while (L.length >= 2 && cr(L[L.length - 2], L[L.length - 1], q) <= 0) L.pop(); L.push(q); }
  for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; while (U.length >= 2 && cr(U[U.length - 2], U[U.length - 1], q) <= 0) U.pop(); U.push(q); }
  L.pop(); U.pop(); return [...L, ...U].flat();
}
function groundGrid(THREE, meshes) {
  const v = new THREE.Vector3(), sets = []; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const m of meshes) {
    m.updateMatrixWorld(true); const p = m.geometry.attributes.position, W = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z;
      if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z;
    }
    sets.push([W, m.geometry.index ? m.geometry.index.array : null, p.count]);
  }
  if (!(x1 > x0)) return;
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1, G = new Float32Array(nx * nz).fill(NaN);
  for (const [W, ix, n] of sets) {
    const tris = ix ? ix.length / 3 : n / 3;
    for (let t = 0; t < tris; t++) {
      const a = (ix ? ix[t * 3] : t * 3) * 3, b = (ix ? ix[t * 3 + 1] : t * 3 + 1) * 3, c = (ix ? ix[t * 3 + 2] : t * 3 + 2) * 3;
      const ax = W[a], az = W[a + 2], bx = W[b], bz = W[b + 2], cx = W[c], cz = W[c + 2], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / CELL));
      const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / CELL)), j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + i * CELL, pz = z0 + j * CELL, l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const y = l1 * W[a + 1] + l2 * W[b + 1] + l3 * W[c + 1], k = j * nx + i; if (!(G[k] >= y)) G[k] = y;
      }
    }
  }
  S.grid = { x0, z0, x1, z1, nx, nz, G };
}
export function groundAt(x, z) {
  const g = S.grid; if (!g || x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) return null;
  const y = g.G[Math.round((z - g.z0) / CELL) * g.nx + Math.round((x - g.x0) / CELL)]; return y === y ? y : null;
}
export function phsSkip(x, z) {
  const b = S.bb; return !!b && x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && pip(x, z, S.poly);
}
export function phsSkipFlat(f) {
  if (!S.bb || !f || f.length < 2) return false;
  let cx = 0, cz = 0; const n = f.length / 2; for (let i = 0; i < n; i++) { cx += f[i * 2]; cz += f[i * 2 + 1]; }
  return phsSkip(cx / n, cz / n);
}
export function excludePoly() { return S.poly; }
// where the campus model had its trees: [x, z, height, crown radius] in game metres (index.html plants grown trees there)
export function treeSpots() { return S.trees || []; }
// The model's trees are stacked boxes (Trees: trunks, then canopies). Each trunk is found as a cluster of trunk vertices
// (a metre apart at most), its height from the canopy boxes over it; then both meshes are hidden.
function modelTrees(root, THREE) {
  const trunks = [], canopies = []; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; let p = o, k = ''; while (p && p !== root) { const n = p.userData.name || p.name || ''; if (/^Trees/.test(n)) { k = n; break; } p = p.parent; }
    if (!k) return; const m = [].concat(o.material)[0], nm = (m && m.name) || ''; (/Trunk/i.test(nm) ? trunks : /Canopy|Leaf|Foliage/i.test(nm) ? canopies : []).push(o); });
  if (!trunks.length) return [];
  const v = new THREE.Vector3(), pts = [], top = [];
  for (const o of trunks) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); } }
  for (const o of canopies) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); top.push(v.x, v.y, v.z); } }
  const cl = []; // clusters: [sx, sz, n, ymin, ymax]
  for (let i = 0; i < pts.length; i += 3) { const x = pts[i], y = pts[i + 1], z = pts[i + 2]; let c = cl.find(c => Math.hypot(c[0] / c[2] - x, c[1] / c[2] - z) < 1.0);
    if (!c) { c = [0, 0, 0, 1e9, -1e9]; cl.push(c); } c[0] += x; c[1] += z; c[2]++; c[3] = Math.min(c[3], y); c[4] = Math.max(c[4], y); }
  const out = [];
  for (const c of cl) { const x = c[0] / c[2], z = c[1] / c[2]; let yt = c[4], r = 1.5;
    for (let i = 0; i < top.length; i += 3) { const d = Math.hypot(top[i] - x, top[i + 2] - z); if (d < 4.5) { yt = Math.max(yt, top[i + 1]); r = Math.max(r, Math.min(4.5, d)); } }
    out.push([x, z, Math.max(3, yt - c[3]), r]); }
  for (const o of [...trunks, ...canopies]) o.visible = false;
  console.info(`PHS: ${out.length} model trees replaced by grown ones`);
  return out;
}

// ------------------------------------------------------------------ after buildWorld
export async function loadPHS(ctx) {
  if (S.ready) return true;
  if (!(await initPHS(ctx))) return false;
  try {
    const gltf = await (S.glb || ctx.gltfLoader.loadAsync(GLB_URL)); if (!gltf) return false;
    const { THREE } = ctx, H = ctx.heightAt; S.ctx = ctx;
    const root = new THREE.Group(); root.name = 'PHS';
    root.position.set(S.F.ox, 0, S.F.oz); root.scale.set(S.F.sx, 1, S.F.sz);
    const sc = gltf.scene; root.add(sc); root.updateMatrixWorld(true);

    // nodes by original name (userData.name) and by the loader's sanitized name
    const byName = new Map(); sc.traverse(o => { if (o.userData.name) byName.set(o.userData.name, o); if (o.name && !byName.has(o.name)) byName.set(o.name, o); });
    const node = name => name ? byName.get(name) || byName.get(THREE.PropertyBinding.sanitizeNodeName(name)) || null : null;

    // objects carrying gtp_conform (outermost only)
    const tagged = []; (function walk(o) { for (const c of o.children) { if (c.userData.gtp_conform) tagged.push(c); else walk(c); } })(sc);

    // ---- rigid: lift the whole node to the lowest ground under its anchor points
    const offsets = new Map(), _b = new THREE.Box3();
    const selfOffset = o => {
      const a = o.userData.gtp_anchor;
      if (Array.isArray(a) && a.length >= 2) return minGround(H, toGame(a));
      _b.setFromObject(o); if (_b.isEmpty()) return H(o.position.x * S.F.sx + S.F.ox, o.position.z * S.F.sz + S.F.oz);
      return Math.min(H(_b.min.x, _b.min.z), H(_b.max.x, _b.min.z), H(_b.max.x, _b.max.z), H(_b.min.x, _b.max.z), H((_b.min.x + _b.max.x) / 2, (_b.min.z + _b.max.z) / 2));
    };
    for (const o of tagged) if (o.userData.gtp_conform === 'rigid' && !o.userData.gtp_anchor_ref) offsets.set(o, selfOffset(o));
    for (const o of tagged) if (o.userData.gtp_conform === 'rigid' && o.userData.gtp_anchor_ref) {
      const ref = node(o.userData.gtp_anchor_ref);
      let off = ref ? offsets.get(ref) : undefined;
      if (off === undefined) { console.warn('PHS:', o.name, 'anchor_ref', o.userData.gtp_anchor_ref, 'not found; anchoring to itself'); off = selfOffset(o); }
      offsets.set(o, off);
    }
    for (const [o, off] of offsets) o.position.y += off;
    // the campus furniture (one draped mesh) put benches and bins out on the public streets' asphalt, where the game has
    // its own street: those pieces go (below, in the drape). Their boxes get no collider (onAsphalt, below), so nothing
    // hidden still blocks the way
    const onSt = ctx.onStreet || (() => false); let hid = 0, propCols = 0;

    // ---- drape: every vertex sits its stored lift above the game ground under it
    const seen = new Set(), ground = new Map(); // ground drape mesh -> polygonOffset tier
    for (const o of tagged) {
      if (o.userData.gtp_conform !== 'drape') continue;
      const meshes = []; o.traverse(m => { if (m.isMesh) meshes.push(m); });
      let lo = Infinity, hi = -Infinity;
      for (const m of meshes) {
        if (seen.has(m.geometry)) m.geometry = m.geometry.clone(); seen.add(m.geometry);
        const g = m.geometry, p = g.attributes.position, e = m.matrixWorld.elements;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i); lo = Math.min(lo, y); hi = Math.max(hi, y);
          const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
          p.setY(i, (H(wx, wz) + y - (e[1] * x + e[9] * z + e[13])) / e[5]);
        }
        p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
      }
      if (hi - lo < 0.6 && hi < 0.6) { // flat, ground-hugging layer
        const nm = o.userData.name || o.name, tier = /cover/i.test(nm) ? 0 : /mark|path|line|paint/i.test(nm) ? 2 : 1;
        for (const m of meshes) { ground.set(m, tier); if (ctx.onPublic) trimPublic(m, ctx.onPublic); }
      } else for (const m of meshes) { const [d, c] = propPieces(m, onSt, ctx.addPoly); hid += d; propCols += c; } // (draped props: the furniture is one mesh; cloned above if shared)
    }
    if (hid) console.info('[phs]', hid, 'props on the public street not drawn');
    S.propCols = propCols; // benches, tables, bins, lamp posts (propPieces)

    groundGrid(THREE, [...ground.keys()]); // the cover, the paving, and the paths and paint on them (a campus path stands up to 20 cm over the terrain)

    // ---- materials and shadows (the game has no environment map: tame metals so they don't render black)
    const tuned = new Set(), tierMats = new Map();
    const tune = m => {
      if (tuned.has(m)) return m; tuned.add(m);
      if (!ctx.scene.environment && m.metalness > 0.35) m.metalness = 0.35;
      for (const k of ['map', 'emissiveMap']) if (m[k] && ctx.aniso) m[k].anisotropy = ctx.aniso;
      return m;
    };
    const tierMat = (m, t) => {
      const k = m.uuid + ':' + t; let c = tierMats.get(k);
      if (!c) { c = m.clone(); c.polygonOffset = true; c.polygonOffsetFactor = OFFSET[t][0]; c.polygonOffsetUnits = OFFSET[t][1]; tierMats.set(k, c); }
      return c;
    };
    sc.traverse(o => {
      if (!o.isMesh) return;
      const t = ground.get(o);
      o.material = Array.isArray(o.material) ? o.material.map(m => t === undefined ? tune(m) : tierMat(tune(m), t)) : (t === undefined ? tune(o.material) : tierMat(tune(o.material), t));
      o.castShadow = t === undefined; o.receiveShadow = true;
    });

    // ---- zones: invisible volumes, tracked by their world AABB
    for (const o of tagged) {
      if (o.userData.gtp_kind !== 'zone') continue;
      o.visible = false; o.traverse(m => { m.castShadow = false; });
    }
    root.updateMatrixWorld(true);
    for (const o of tagged) {
      if (o.userData.gtp_kind !== 'zone') continue;
      const mz = (S.M.zones || []).find(z => z.node === (o.userData.name || o.name) || z.id === o.userData.gtp_id);
      S.zones.push({ id: o.userData.gtp_id || o.name, name: o.userData.gtp_name || (mz && mz.name) || o.name, box: new THREE.Box3().setFromObject(o) });
    }

    // ---- colliders (2-D footprints; base/top only matter to rayBuildings: bullets and the camera)
    let nCol = 0;
    for (const b of S.M.buildings || []) {
      const f = toGame(b.ring); if (f.length < 6) continue;
      const base = minGround(H, f) - 1; ctx.addPoly(f, base, base + b.h + 1); nCol++;
    }
    S.raised = [];
    for (const bx of S.M.boxes || []) {
      const r = (bx.rot_deg || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), hl = bx.l / 2, hw = bx.w / 2;
      const loc = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].flatMap(([u, v]) => [bx.x + c * u - s * v, bx.y + s * u + c * v]);
      const f = toGame(loc), g = Math.min(minGround(H, f), H(gx(bx.x), gz(bx.y))), y0 = bx.y0 || 0;
      if (ctx.onAsphalt && bx.l < 6 && bx.w < 6 && bx.h < 3 && ctx.onAsphalt((f[0] + f[4]) / 2, (f[1] + f[5]) / 2, 0.3)) continue; // hidden below
      // collideCircle ignores y, so any footprint blocks the player: raised boxes stay walk-under (no collider)
      if (y0 >= WALK_UNDER) { S.raised.push({ id: bx.id, f, base: g + y0, top: g + bx.h }); continue; }
      ctx.addPoly(f, y0 > 0 ? g + y0 : g - 1, g + bx.h); nCol++;
    }
    for (const fe of S.M.fences || []) {
      const p = toGame(fe.pts), h = fe.h || 1.83, t = 0.08;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
        const nx = -(bz - az) / L * t, nz = (bx - ax) / L * t, ha = H(ax, az), hb = H(bx, bz);
        ctx.addPoly([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz], Math.min(ha, hb) - 0.5, Math.max(ha, hb) + h); nCol++;
      }
    }

    // ---- doors and gates: one action per clip ("<id>_open", rest pose = closed); double leaves share a clip
    S.mixer = new THREE.AnimationMixer(sc);
    const clips = new Map(gltf.animations.map(c => [c.name, c])), byClip = new Map(), animated = new Set();
    let list = S.M.interactives;
    if (!list || !list.length) { list = []; sc.traverse(o => { const u = o.userData; if ((u.gtp_kind === 'door' || u.gtp_kind === 'gate') && u.gtp_anim) list.push({ node: u.name || o.name, kind: u.gtp_kind, id: u.gtp_id, anim: u.gtp_anim }); }); }
    for (const it of list) {
      const o = node(it.node), anim = it.anim || (o && o.userData.gtp_anim), clip = clips.get(anim);
      if (!o || !clip) { console.warn('PHS: interactive', it.node, o ? 'has no clip ' + anim : 'not found'); continue; }
      let grp = byClip.get(anim);
      if (!grp) {
        const action = S.mixer.clipAction(clip); action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true;
        grp = { id: it.id || anim, kind: it.kind || o.userData.gtp_kind || 'door', room: o.userData.gtp_room || '', action, open: false, leaves: [] };
        byClip.set(anim, grp); S.groups.push(grp);
      }
      // closed leaf as a segment hinge -> free edge, in game x/z (leaf geometry runs along the node's local x)
      const lb = new THREE.Box3(); o.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); lb.union(m.geometry.boundingBox); } });
      const lx = lb.isEmpty() ? 1 : Math.abs(lb.max.x) >= Math.abs(lb.min.x) ? lb.max.x : lb.min.x;
      const hp = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), tp = new THREE.Vector3(lx, 0, 0).applyMatrix4(o.matrixWorld);
      const leaf = { grp, hx: hp.x, hz: hp.z, tx: tp.x, tz: tp.z }; grp.leaves.push(leaf); S.leaves.push(leaf);
      for (const tr of clip.tracks) animated.add(tr.name.split('.')[0]);
    }

    // static nodes: freeze local matrices (animated leaves keep auto-update)
    sc.traverse(o => { if (animated.has(o.name) || animated.has(o.uuid)) return; o.updateMatrix(); o.matrixAutoUpdate = false; });
    root.updateMatrix(); root.matrixAutoUpdate = false; // the campus never moves: an auto-updating root redid all ~600 nodes every frame
    root.updateMatrixWorld(true);
    // small campus furniture (bike racks, benches, bollards) the model put out on a public street's asphalt: hide it
    if (ctx.onAsphalt) {
      const bb = new THREE.Box3(), sz = new THREE.Vector3(), cn = new THREE.Vector3(); let hidden = 0;
      sc.traverse(o => {
        if (!o.isMesh || animated.has(o.name)) return;
        bb.setFromObject(o); bb.getSize(sz); bb.getCenter(cn);
        if (Math.max(sz.x, sz.z) < 6 && sz.y < 3 && ctx.onAsphalt(cn.x, cn.z, 0.3)) { o.visible = false; hidden++; }
      });
      if (hidden) console.info(`PHS: hid ${hidden} small pieces standing on street asphalt`);
    }
    dropModelFlagpoles(root, THREE);
    S.trees = modelTrees(root, THREE); // the model's box trees go; the game plants grown ones where they stood (treeSpots)
    ctx.scene.add(root); S.root = root; S.ready = true;
    if (window.__gtp) window.__gtp.phs = S;
    console.info(`PHS: campus loaded (${tagged.length} nodes, ${nCol} colliders, ${S.groups.length} doors/gates, ${S.zones.length} zones)`);
    return true;
  } catch (e) {
    console.warn('PHS: failed to place the campus:', e); return false;
  }
}

// ------------------------------------------------------------------ runtime
function nearest(pos, reach) {
  let best = null, bd = reach;
  for (const l of S.leaves) { const d = segDist(pos.x, pos.z, l.hx, l.hz, l.tx, l.tz); if (d <= bd) { bd = d; best = l.grp; } }
  return best;
}
function note(key, html, dur = 3000, cool = 20) { // rate-limited HUD message
  const now = performance.now() / 1000, t = S.lastNote.get(key);
  if (t !== undefined && now - t < cool) return; S.lastNote.set(key, now); if (S.ctx && S.ctx.notify) S.ctx.notify(html, '', dur);
}
export function updatePHS(dt, pos) {
  if (!S.ready) return;
  if (S.mixer) S.mixer.update(dt);
  if (!pos) return;
  S.root.visible = S.root.matrixWorldAutoUpdate = Math.hypot(pos.x - S.cx, pos.z - S.cz) < CULL_DIST;
  if ((S.scan -= dt) > 0) return; S.scan = 0.2; // the rest runs at 5 Hz

  const on = phsSkip(pos.x, pos.z);
  if (on && !S.onCampus) note('campus', 'Entering <b>Poway High School</b>', 3000, 60);
  S.onCampus = on;
  for (const z of S.zones) {
    const b = z.box, inside = pos.x >= b.min.x && pos.x <= b.max.x && pos.z >= b.min.z && pos.z <= b.max.z && pos.y >= b.min.y - 3 && pos.y <= b.max.y + 0.5;
    if (inside && !S.inZone.has(z.id)) { S.inZone.add(z.id); note('zone:' + z.id, `<b>${esc(z.name)}</b>`); }
    else if (!inside) S.inZone.delete(z.id);
  }
  const g = nearest(pos, REACH);
  if (g && g !== S.near) note('hint:' + g.id, `Press <b>E</b> to ${g.open ? 'close' : 'open'} the ${esc(g.kind)}${g.room ? ` (room ${esc(g.room)})` : ''}`, 2500, 30);
  S.near = g;
}
export function interactPHS(pos, reach = REACH) {
  if (!S.ready || !pos) return false;
  const g = nearest(pos, reach); if (!g) return false;
  const a = g.action; g.open = !g.open;
  a.timeScale = g.open ? 1 : -1; a.paused = false;
  if (!a.isScheduled()) { a.time = g.open ? 0 : a.getClip().duration; a.play(); }
  return true;
}

// ------------------------------------------------------------------ spawn
// The front gates: OpenStreetMap's main entrance on Titan Way (campus local metres east/north), where tools/phs put
// the flagpoles. The model's poles stood a few metres out, in the street (the entrance node sits that far off the
// road the game draws), so dropModelFlagpoles takes them out and index.html plants its own just inside the gate.
const FRONT_GATE = { e: 342.9, n: 88.8 }, MODEL_POLES = [[356.86, 74.79], [356.86, 78.79], [356.86, 82.79]];
export function frontGate() { return S.F ? { x: gx(FRONT_GATE.e), z: gz(FRONT_GATE.n) } : null; }
// Game start point: on the sidewalk outside the front gates, facing the school (index.html pickSpawn works it out from
// frontGate, the street and the sidewalk). Kept for callers that ask before the roads are in.
export function spawnPoint() {
  const g = frontGate(); return g ? { x: g.x, z: g.z, gate: true } : null;
}
// the model's flagpoles and their concrete bases: sunk out of sight (they're merged into the campus's furniture meshes,
// so the vertices round each pole go below the ground rather than the whole mesh)
function dropModelFlagpoles(root, THREE) {
  const poles = MODEL_POLES.map(([e, n]) => [gx(e), gz(n)]), v = new THREE.Vector3(), inv = new THREE.Matrix4(); let moved = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const bb = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox), wb = bb.clone().applyMatrix4(o.matrixWorld);
    if (!poles.some(([x, z]) => x > wb.min.x - 1 && x < wb.max.x + 1 && z > wb.min.z - 1 && z < wb.max.z + 1)) return;
    const pos = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert(); let k = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (!poles.some(([x, z]) => Math.hypot(v.x - x, v.z - z) < 0.75)) continue;
      v.y -= 30; v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); k++;
    }
    if (k) { pos.needsUpdate = true; o.geometry.computeBoundingSphere(); moved += k; }
  });
  if (moved) console.info(`PHS: model flagpoles taken out of the street (${moved} vertices)`);
}
