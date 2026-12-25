// A lighter copy of a plant for the middle distance, between the full model beside you and the card far off. A bush is
// thousands of separate leaves and sprigs a few pixels across from 12 m: a share of them goes, and the ones that stay
// grow about their own centres to cover the same area, so the crown keeps its density, outline and light. Trunks, stems
// and anything long stay as they are.
//   weld(THREE, geometry)                     corners that are the same in every way stored once, normals in 1 byte a part
//   const g = thin(THREE, geometry, 0.4)      about 40% of its triangles; null when there's too little to gain
// The copy has its own positions and index and shares every other attribute with the original.
import { simplifyIndex } from '../meshlod.js';

export function thin(THREE, geo, keep, { min = 1500, grow = 1.3, error = 0.01, cards = false } = {}) { // error: how far a surface may move, as a part of the plant's size; cards: every part is a leaf cut out by its texture (packed plants say so themselves, aLay)
  const P = geo.attributes.position, ix = geo.index, n = P.count; let nt = (ix ? ix.count : n) / 3; if (nt < min || !P.array) return null;
  const nt0 = nt, A = P.array, lay = geo.attributes.aLay, src = ix ? ix.array : Uint32Array.from({ length: n }, (_, i) => i), leafAt = i => lay ? lay.getY(i) > 0 : cards;
  // corners at the same spot belong together (a leaf's halves meet at a texture seam)
  const up = new Int32Array(n), bits = new Uint32Array(A.buffer, A.byteOffset, n * 3); let cap = 16; while (cap < n * 2) cap *= 2; const slot = new Int32Array(cap).fill(-1);
  for (let i = 0; i < n; i++) { let h = Math.imul(bits[i * 3] ^ 2166136261, 16777619); h = Math.imul(h ^ h >>> 15 ^ bits[i * 3 + 1], 16777619); h = Math.imul(h ^ h >>> 15 ^ bits[i * 3 + 2], 16777619); h ^= h >>> 15;
    for (let k = h & (cap - 1); ; k = (k + 1) & (cap - 1)) { const j = slot[k]; if (j < 0) { slot[k] = up[i] = i; break; } if (A[j * 3] === A[i * 3] && A[j * 3 + 1] === A[i * 3 + 1] && A[j * 3 + 2] === A[i * 3 + 2]) { up[i] = j; break; } } }
  const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < nt0; t++) { const a = top(src[t * 3]), b = top(src[t * 3 + 1]); up[b] = a; up[top(src[t * 3 + 2])] = a; }
  // Wood, and leaves modelled in many triangles, are made simpler (a leaf of fifty needs ten at this size). A leaf that
  // is a card cut out by its texture never is: merged with its neighbours it turns into a shard as big as a hand
  const many = new Uint32Array(n), can = [], not = []; for (let t = 0; t < nt0; t++) many[top(src[t * 3])]++;
  for (let t = 0; t < nt0; t++) (!leafAt(src[t * 3]) || many[top(src[t * 3])] >= 16 ? can : not).push(src[t * 3], src[t * 3 + 1], src[t * 3 + 2]);
  const eased = can.length ? simplifyIndex(geo, keep, error, Uint32Array.from(can)) : [], ids = new Uint32Array(eased.length + not.length); ids.set(eased); ids.set(not, eased.length);
  const at = i => ids[i]; nt = ids.length / 3; keep = Math.min(1, keep * nt0 / nt);
  const parts = new Map(); // root -> { t: triangles, lo, hi }
  for (let t = 0; t < nt; t++) { const r = top(at(t * 3)); let p = parts.get(r); if (!p) parts.set(r, p = { t: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], leaf: !lay || leafAt(at(t * 3)) }); p.t.push(t);
    for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) { const v = A[at(t * 3 + q) * 3 + c]; if (v < p.lo[c]) p.lo[c] = v; if (v > p.hi[c]) p.hi[c] = v; } }
  if (!geo.boundingBox) geo.computeBoundingBox(); const B = geo.boundingBox, size = Math.max(B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z);
  const long = p => Math.max(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]), all = [...parts.values()], small = all.filter(p => p.leaf && long(p) < size * 0.4);
  let fixed = nt; for (const p of small) fixed -= p.t.length; const want = nt * keep - fixed, have = nt - fixed; const cut = keep < 0.9 && want > have * 0.12 && have > nt * 0.3; if (!cut && nt > nt0 * 0.7) return null;
  // spread the ones that stay evenly over the plant: in the order of a fixed shuffle
  let s = 20011; for (let i = small.length - 1; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1), x = small[i]; small[i] = small[j]; small[j] = x; }
  const stay = new Set(all.filter(p => !p.leaf || long(p) >= size * 0.4)); let got = 0, area = 0, left = 0; const kept = [];
  const areaOf = p => { let a = 0; for (const t of p.t) { const i = at(t * 3) * 3, j = at(t * 3 + 1) * 3, k = at(t * 3 + 2) * 3, ux = A[j] - A[i], uy = A[j + 1] - A[i + 1], uz = A[j + 2] - A[i + 2], vx = A[k] - A[i], vy = A[k + 1] - A[i + 1], vz = A[k + 2] - A[i + 2]; a += Math.sqrt((uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2) / 2; } return a; };
  for (const p of small) area += p.area = areaOf(p);
  for (const p of small) { const a = p.area; if (!cut || got < want || left < area * 0.55) { got += p.t.length; left += a; kept.push(p); stay.add(p); } }
  const f = !cut ? 1 : Math.min(grow, Math.sqrt(area / Math.max(1e-9, left))), Q = A.slice(), I = []; const done = new Uint8Array(n);
  for (const p of kept) { const c = [0, 1, 2].map(k => (p.lo[k] + p.hi[k]) / 2); for (const t of p.t) for (let q = 0; q < 3; q++) { const v = at(t * 3 + q); if (done[v]) continue; done[v] = 1; for (let k = 0; k < 3; k++) Q[v * 3 + k] = c[k] + (A[v * 3 + k] - c[k]) * f; } }
  for (const p of stay) for (const t of p.t) I.push(at(t * 3), at(t * 3 + 1), at(t * 3 + 2));
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) if (k !== 'position') g.setAttribute(k, geo.attributes[k]);
  g.setAttribute('position', new THREE.BufferAttribute(Q, 3)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
  g.boundingBox = B.clone().expandByScalar(size * 0.02); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); g.userData = { parts: all.length, small: small.length, tris: nt0, eased: nt, kept: I.length / 3, grow: f }; return g;
}

export function weld(THREE, geo) { // in place; a geometry of several materials is left alone (its groups count corners)
  if (geo.index || geo.groups.length > 1) return geo;
  const names = Object.keys(geo.attributes), n = geo.attributes.position.count, size = names.map(k => geo.attributes[k].itemSize), src = names.map(k => geo.attributes[k].array), f = new Float32Array(1), u = new Uint32Array(f.buffer);
  if (names.some(k => geo.attributes[k].isInterleavedBufferAttribute || !geo.attributes[k].array)) return geo;
  let cap = 16; while (cap < n * 2) cap *= 2; const slot = new Int32Array(cap).fill(-1), from = new Uint32Array(n), I = n < 65536 ? new Uint16Array(n) : new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let a = 0; a < src.length; a++) for (let c = 0; c < size[a]; c++) { f[0] = src[a][i * size[a] + c]; h = Math.imul(h ^ u[0], 16777619); h ^= h >>> 15; }
    let k = h & (cap - 1); for (;; k = (k + 1) & (cap - 1)) { const j = slot[k]; if (j < 0) { slot[k] = m; from[m] = i; I[i] = m++; break; }
      let same = true; const o = from[j]; for (let a = 0; same && a < src.length; a++) for (let c = 0; c < size[a]; c++) if (src[a][i * size[a] + c] !== src[a][o * size[a] + c]) { same = false; break; } if (same) { I[i] = j; break; } }
  }
  names.forEach((k, a) => { const s = size[a], nrm = k === 'normal' && s === 3 && src[a].constructor === Float32Array, d = nrm ? new Int8Array(m * 4) : new src[a].constructor(m * s);
    for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) d[i * (nrm ? 4 : s) + c] = nrm ? Math.round(Math.max(-1, Math.min(1, src[a][from[i] * s + c])) * 127) : src[a][from[i] * s + c];
    geo.setAttribute(k, new THREE.BufferAttribute(d, nrm ? 4 : s, nrm || geo.attributes[k].normalized)); });
  geo.setIndex(new THREE.BufferAttribute(m < 65536 && I.BYTES_PER_ELEMENT === 4 ? new Uint16Array(I) : I, 1)); return geo;
}
