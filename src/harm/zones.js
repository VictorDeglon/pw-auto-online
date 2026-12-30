// Where a person is hit: rounded shapes that hang on the bones and go wherever they go: standing, running, on the ground, over a hood.
// Red kills at once: the head and the heart. Yellow injures, each part in its own way: a leg gives way, an arm drops what it holds, the rest bleeds.
//   const h = struck(rig, ox, oy, oz, dx, dy, dz, max)     null, or the same object every time: { t, out (metres to where it leaves), zone, bone, x, y, z, nx, ny, nz }
//   ZONES[h.zone] -> { kills, dmg (times the round's own), bleed (health a second), limb: 'legL' | 'legR' | 'armL' | 'armR' | null, name }
//   zoneAtPoint(rig, x, y, z) -> the zone nearest a point (a car's bumper, a fist)
// No three.js in here: it only reads the bones' matrices. tools/harm/test.mjs measures it against the bodies' real skin.
export const RED = '#ff2a1f', YELLOW = '#ffc21a';
const Z = (kills, dmg, bleed, limb, name) => ({ kills, dmg, bleed, limb, name, colour: kills ? RED : YELLOW });
export const ZONES = {
  head: Z(true, 9, 0, null, 'Head'), heart: Z(true, 9, 0, null, 'Heart'), neck: Z(false, 1.5, 7, null, 'Neck'), chest: Z(false, 1.15, 2.6, null, 'Chest'), belly: Z(false, 1, 2.2, null, 'Belly'), hips: Z(false, 0.9, 1.6, null, 'Hip'),
  armL: Z(false, 0.5, 0.8, 'armL', 'Left arm'), armR: Z(false, 0.5, 0.8, 'armR', 'Right arm'), handL: Z(false, 0.35, 0.5, 'armL', 'Left hand'), handR: Z(false, 0.35, 0.5, 'armR', 'Right hand'),
  thighL: Z(false, 0.7, 2, 'legL', 'Left thigh'), thighR: Z(false, 0.7, 2, 'legR', 'Right thigh'), shinL: Z(false, 0.5, 0.9, 'legL', 'Left shin'), shinR: Z(false, 0.5, 0.9, 'legR', 'Right shin'), footL: Z(false, 0.35, 0.4, 'legL', 'Left foot'), footR: Z(false, 0.35, 0.4, 'legR', 'Right foot'),
};
// the shapes: zone, the bone a wound sticks to, from one bone to another (a share of the way, over 1: past it), how thick (a woman's; a man and his clothes a sixth more), and for the trunk how much wider than deep
const SHAPES = [
  ['head', 'Head', 'Neck', 'Head', 1.25, 2.05, 0.098], ['neck', 'Neck', 'Neck', 'Head', 0.1, 0.95, 0.062],
  ['chest', 'Spine2', 'Spine1', 'Neck', 0.25, 0.78, 0.112, 1.42], ['belly', 'Spine1', 'Spine', 'Spine2', 0, 0.55, 0.108, 1.35], ['hips', 'Pelvis', 'Pelvis', 'Spine', -0.35, 0.8, 0.112, 1.42],
  ['armL', 'L_UpperArm', 'L_UpperArm', 'L_Forearm', 0, 1, 0.056], ['armL', 'L_Forearm', 'L_Forearm', 'L_Hand', 0, 0.95, 0.044], ['handL', 'L_Hand', 'L_Forearm', 'L_Hand', 1.05, 1.42, 0.042],
  ['armR', 'R_UpperArm', 'R_UpperArm', 'R_Forearm', 0, 1, 0.056], ['armR', 'R_Forearm', 'R_Forearm', 'R_Hand', 0, 0.95, 0.044], ['handR', 'R_Hand', 'R_Forearm', 'R_Hand', 1.05, 1.42, 0.042],
  ['thighL', 'L_Thigh', 'L_Thigh', 'L_Calf', 0.08, 1, 0.082], ['shinL', 'L_Calf', 'L_Calf', 'L_Foot', 0, 1, 0.056], ['footL', 'L_Foot', 'L_Foot', 'L_Toe0', -0.2, 1.4, 0.048],
  ['thighR', 'R_Thigh', 'R_Thigh', 'R_Calf', 0.08, 1, 0.082], ['shinR', 'R_Calf', 'R_Calf', 'R_Foot', 0, 1, 0.056], ['footR', 'R_Foot', 'R_Foot', 'R_Toe0', -0.2, 1.4, 0.048],
];
const NEED = [...new Set(SHAPES.flatMap(s => [s[1], s[2], s[3]]))];
export function zoneBones(r) { // the bones it needs, found once
  if (r._zb !== undefined) return r._zb; const o = {}; for (const n of NEED) o[n] = r.inst && r.inst.getObjectByName('Bip01_' + n) || null; if (o.L_Foot && !o.L_Toe0) o.L_Toe0 = o.L_Foot; if (o.R_Foot && !o.R_Toe0) o.R_Toe0 = o.R_Foot;
  return r._zb = NEED.every(n => o[n]) ? o : null;
}
const H = { t: 0, out: 0, zone: '', bone: null, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, heart: false }, B = { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, t0: 0, t1: 0 }, side = [1, 0, 0], ahead = [0, 0, 1];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
function frame(b) { // which way is the body's left, and its front: from the shoulders and the spine
  const l = b.L_UpperArm.matrixWorld.elements, r = b.R_UpperArm.matrixWorld.elements, p = b.Pelvis.matrixWorld.elements, n = b.Neck.matrixWorld.elements; side[0] = l[12] - r[12]; side[1] = l[13] - r[13]; side[2] = l[14] - r[14]; unit(side);
  const ux = n[12] - p[12], uy = n[13] - p[13], uz = n[14] - p[14]; ahead[0] = side[1] * uz - side[2] * uy; ahead[1] = side[2] * ux - side[0] * uz; ahead[2] = side[0] * uy - side[1] * ux; unit(ahead); return b;
}
function ends(b, s) { const p = b[s[2]].matrixWorld.elements, q = b[s[3]].matrixWorld.elements, dx = q[12] - p[12], dy = q[13] - p[13], dz = q[14] - p[14]; B.ax = p[12] + dx * s[4]; B.ay = p[13] + dy * s[4]; B.az = p[14] + dz * s[4]; B.bx = p[12] + dx * s[5]; B.by = p[13] + dy * s[5]; B.bz = p[14] + dz * s[5];
  if (s[0] === 'footL' || s[0] === 'footR') { if (p === q) { B.bx = B.ax + ahead[0] * 0.16; B.by = B.ay - 0.03; B.bz = B.az + ahead[2] * 0.16; } } else if (s[0] === 'head') { for (const k of [0]) { B.ax += ahead[k] * 0.022; B.bx += ahead[k] * 0.022; } B.ay += ahead[1] * 0.022; B.by += ahead[1] * 0.022; B.az += ahead[2] * 0.022; B.bz += ahead[2] * 0.022; } } // (a face is in front of the neck)
// a ray against a capsule a-b of radius r: B.t0, B.t1, or false
function capsule(ox, oy, oz, dx, dy, dz, r) {
  const ex = B.bx - B.ax, ey = B.by - B.ay, ez = B.bz - B.az, wx = ox - B.ax, wy = oy - B.ay, wz = oz - B.az, dd = dx * dx + dy * dy + dz * dz, ee = ex * ex + ey * ey + ez * ez, de = dx * ex + dy * ey + dz * ez, we = wx * ex + wy * ey + wz * ez, wd = wx * dx + wy * dy + wz * dz, ww = wx * wx + wy * wy + wz * wz; let t0 = Infinity, t1 = -Infinity;
  const a = ee * dd - de * de, b = ee * wd - we * de, c = ee * ww - we * we - r * r * ee, D = b * b - a * c; if (a > 1e-12 && D >= 0) { const s = Math.sqrt(D); for (const t of [(-b - s) / a, (-b + s) / a]) { const k = we + t * de; if (k >= 0 && k <= ee) { if (t < t0) t0 = t; if (t > t1) t1 = t; } } }
  for (let e = 0; e < 2; e++) { const vx = wx - ex * e, vy = wy - ey * e, vz = wz - ez * e, q = vx * dx + vy * dy + vz * dz, g = q * q - dd * (vx * vx + vy * vy + vz * vz - r * r); if (g < 0) continue; const s = Math.sqrt(g); for (const t of [(-q - s) / dd, (-q + s) / dd]) { const k = we + t * de; if (e ? k >= ee : k <= 0) { if (t < t0) t0 = t; if (t > t1) t1 = t; } } }
  if (t1 < 0 || t0 === Infinity) return false; B.t0 = Math.max(0, t0); B.t1 = t1; return true;
}
export function struck(r, ox, oy, oz, dx, dy, dz, max = 1e9) {
  const b = zoneBones(r); if (!b) return null; frame(b); const F = r.sex === 'f' ? 1 : 1.17; { const e = b.Spine1.matrixWorld.elements, wx = e[12] - ox, wy = e[13] - oy, wz = e[14] - oz, k = wx * dx + wy * dy + wz * dz; if (k < -1.4 || k > max + 1.4 || wx * wx + wy * wy + wz * wz - k * k > 1.7) return null; } // (nowhere near)
  let best = max, S = null, out = 0;
  for (const s of SHAPES) { ends(b, s); const w = s[7]; let hit;
    if (w) { const k = 1 / w - 1, sq = (x, y, z, i) => { const q = (x * side[0] + y * side[1] + z * side[2]) * k; return i === 0 ? x + side[0] * q : i === 1 ? y + side[1] * q : z + side[2] * q; }, X = ox - B.ax, Y = oy - B.ay, Q = oz - B.az, ex = B.bx - B.ax, ey = B.by - B.ay, ez = B.bz - B.az; // wider than deep: squeezed from the sides until it's round
      B.ax = B.ay = B.az = 0; B.bx = sq(ex, ey, ez, 0); B.by = sq(ex, ey, ez, 1); B.bz = sq(ex, ey, ez, 2); hit = capsule(sq(X, Y, Q, 0), sq(X, Y, Q, 1), sq(X, Y, Q, 2), sq(dx, dy, dz, 0), sq(dx, dy, dz, 1), sq(dx, dy, dz, 2), s[6] * F); } else hit = capsule(ox, oy, oz, dx, dy, dz, s[6] * (s[0] === 'head' ? 1 + (F - 1) * 0.4 : F));
    if (hit && B.t0 < best) { best = B.t0; out = B.t1; S = s; } }
  if (!S) return null; H.t = best; H.out = out; H.zone = S[0]; H.bone = b[S[1]]; H.x = ox + dx * best; H.y = oy + dy * best; H.z = oz + dz * best;
  if (S[0] === 'chest' || S[0] === 'belly') { const h = heart(b), k = (h[0] - ox) * dx + (h[1] - oy) * dy + (h[2] - oz) * dz, qx = ox + dx * k - h[0], qy = oy + dy * k - h[1], qz = oz + dz * k - h[2]; if (k > 0 && qx * qx + qy * qy + qz * qz < 0.068 * 0.068) { H.zone = 'heart'; H.bone = b.Spine2; } } // the round goes through where it beats, from whichever side
  ends(b, S); { const ex = B.bx - B.ax, ey = B.by - B.ay, ez = B.bz - B.az, k = Math.max(0, Math.min(1, ((H.x - B.ax) * ex + (H.y - B.ay) * ey + (H.z - B.az) * ez) / (ex * ex + ey * ey + ez * ez || 1))); H.nx = H.x - B.ax - ex * k; H.ny = H.y - B.ay - ey * k; H.nz = H.z - B.az - ez * k; const l = Math.hypot(H.nx, H.ny, H.nz) || 1; H.nx /= l; H.ny /= l; H.nz /= l; }
  return H;
}
const HV = [0, 0, 0]; function heart(b) { const e = b.Spine2.matrixWorld.elements; HV[0] = e[12] + side[0] * 0.022 + ahead[0] * 0.035; HV[1] = e[13] + side[1] * 0.022 + ahead[1] * 0.035; HV[2] = e[14] + side[2] * 0.022 + ahead[2] * 0.035; return HV; }
export function heartOf(r) { const b = zoneBones(r); return b ? heart(frame(b)) : null; }
export function zoneAtPoint(r, x, y, z) { const b = zoneBones(r); if (!b) return null; frame(b); let best = Infinity, S = null; for (const s of SHAPES) { ends(b, s); const ex = B.bx - B.ax, ey = B.by - B.ay, ez = B.bz - B.az, k = Math.max(0, Math.min(1, ((x - B.ax) * ex + (y - B.ay) * ey + (z - B.az) * ez) / (ex * ex + ey * ey + ez * ez || 1))), d = Math.hypot(x - B.ax - ex * k, y - B.ay - ey * k, z - B.az - ez * k) - s[6]; if (d < best) { best = d; S = s; } } return S && S[0]; }
