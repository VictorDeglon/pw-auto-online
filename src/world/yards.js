// What's round a Poway house besides the house: a concrete driveway from the garage door to the street, a front walk
// from the door, block walls with gates closing the side yards, an AC unit on a side wall, the three bins (trash,
// recycling, green waste) by the garage, foundation shrubs along the front and often a tree in the front yard.
// Planned once when the building registers (so the driveway and walk clear their ground before plants are placed);
// drawn with the building's chunk.
//   const Y = planYard(flat, roles, H, rnd)   H: { onRoad(x, z), inside(x, z) }   -> null or
//     { fi, len, f: { ax, az, tx, tz, ox, oz } (the front wall: start, along, out), gar: { gx0, gw, side } | null, door,
//       drive, walk (4-corner polys, metres-uv ready), stoop (the step at the door), beds: [poly] (planting beds along the
//       front, edged with a mow curb), bed: 0 bark | 1 decomposed granite | 2 river rock, fences: [[x0, z0, x1, z1, gate?]],
//       ac: [x, z, rot], bins: [[x, z, rot, colour]], shrubs: [[x, z, scale]], tree: [x, z, species] | null,
//       mail: [x, z, rot, white?] | null (a mailbox on a post at the end of the drive) }
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)
export const BIN_COLORS = [0x1c1d1f, 0x1f4f9e, 0x2f6b34]; // trash, recycling, green waste

export function planYard(flat, roles, H, rnd) {
  const n = flat.length / 2; let fi = -1, fl = 0;
  let S = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; S += flat[i * 2] * flat[j * 2 + 1] - flat[j * 2] * flat[i * 2 + 1]; }
  for (let i = 0; i < n; i++) { if (roles[i] !== 1) continue; const j = (i + 1) % n, L = hyp(flat[j * 2] - flat[i * 2], flat[j * 2 + 1] - flat[i * 2 + 1]); if (L > fl) { fl = L; fi = i; } }
  if (fi < 0 || fl < 5) return null;
  const j = (fi + 1) % n, ax = flat[fi * 2], az = flat[fi * 2 + 1], tx = (flat[j * 2] - ax) / fl, tz = (flat[j * 2 + 1] - az) / fl;
  const ox = S > 0 ? tz : -tz, oz = S > 0 ? -tx : tx; // out of the house
  const pt = (u, d) => [ax + tx * u + ox * d, az + tz * u + oz * d];
  const clear = p => !H.inside(p[0], p[1]) && !H.onRoad(p[0], p[1]);
  const Y = { fi, len: fl, f: { ax, az, tx, tz, ox, oz }, gar: null, fences: [], bins: [], shrubs: [], tree: null, beds: [], bed: Math.floor(rnd() * 3), mail: null };
  const wings = roles.filter ? roles.filter(q => q === 1).length : 1; // (a garage-forward house: the garage and the door on one wing, the windows on the other)
  if (rnd() < (H.garage ?? 0.93) && (fl > 8.5 || (fl > 6.1 && wings > 1))) { const gw = fl > 11 && !H.oneCar ? 4.9 : 2.75, side = rnd() < 0.5 ? 1 : 0; Y.gar = { gw, side, gx0: side ? 0.9 : fl - 0.9 - gw }; }
  // how far straight out from the wall at u the street is (0: none within reach, or something's in the way)
  const reach = (u, max = 30) => { for (let d = 0.5; d < max; d += 0.5) { const p = pt(u, d); if (H.onRoad(p[0], p[1])) return d; if (H.inside(p[0], p[1])) return 0; } return 0; };
  // the drive a garage at gx0 can have, how long: to the street, or (far from any) an apron to turn on in front of it. 0: no car
  // gets there, or the street is right at the door and climbs across it (the sill would stand half a metre off the walk)
  const driveAt = (gx0, gw) => { const d = reach(gx0 + gw / 2);
    if (d > 0) { if (d > 2.6 || !H.level) return d; const a = H.level(...pt(gx0, 0.6)), b = H.level(...pt(gx0 + gw, 0.6)); return Math.abs(a - b) > 0.3 ? 0 : d; }
    let e = 0; for (let k = 1; k <= 20; k++) { if ([0, 0.5, 1].some(s => !clear(pt(gx0 + gw * s, k * 0.5)))) break; e = k * 0.5; } return e >= 4.5 ? e : 0; };
  let G = Y.gar;
  if (G) { let d = driveAt(G.gx0, G.gw); if (!d) { G.side = 1 - G.side; G.gx0 = G.side ? 0.9 : fl - 0.9 - G.gw; d = driveAt(G.gx0, G.gw); } // the other end of the front, then; else a house with no garage on the street
    if (d) Y.drive = [pt(G.gx0 - 0.35, 0.02), pt(G.gx0 + G.gw + 0.35, 0.02), pt(G.gx0 + G.gw + 0.35, d), pt(G.gx0 - 0.35, d)]; else G = Y.gar = null; }
  Y.door = G ? (G.gx0 < 1 ? Math.min(G.gx0 + G.gw + (fl < 12.5 ? 0.5 : 1.7), fl - 1.6) : Math.max(G.gx0 - (fl < 12.5 ? 1.46 : 2.7), 0.6)) : fl < 9.5 ? 0.75 : fl * 0.5 - 0.48;
  { const uc = Y.door + 0.48, d = reach(uc); // the walk: straight to the street, or across to the driveway if that's nearer
    const toDrive = Y.drive && Math.abs(uc - (G.gx0 + G.gw / 2)) < 7;
    if (toDrive) { const de = G.gx0 < 1 ? G.gx0 + G.gw + 0.35 : G.gx0 - 0.35, a = Math.min(uc, de), b = Math.max(uc, de); Y.walk = [pt(uc - 0.6, 0.02), pt(uc + 0.6, 0.02), pt(uc + 0.6, 2.2), pt(uc - 0.6, 2.2)]; Y.walk2 = [pt(a, 1.6), pt(b, 1.6), pt(b, 2.8), pt(a, 2.8)]; }
    else if (d > 1) Y.walk = [pt(uc - 0.6, 0.02), pt(uc + 0.6, 0.02), pt(uc + 0.6, d), pt(uc - 0.6, d)];
  }
  // the step at the door, and planting beds along the front wall wherever the garage, the step and the walk aren't
  Y.stoop = [pt(Y.door - 0.3, 0), pt(Y.door + 1.26, 0), pt(Y.door + 1.26, 1.3), pt(Y.door - 0.3, 1.3)];
  { const cut = [[Y.door - 0.45, Y.door + 1.41]]; if (G) cut.push([G.gx0 - 0.45, G.gx0 + G.gw + 0.45]); cut.sort((a, b) => a[0] - b[0]);
    let u = 0.15; const D = 1.15;
    for (const [c0, c1] of [...cut, [fl - 0.15, 1e9]]) { if (c0 - u > 1.2 && clear(pt((u + c0) / 2, D)) && clear(pt(u, D)) && clear(pt(c0, D))) Y.beds.push([pt(u, 0), pt(c0, 0), pt(c0, D), pt(u, D)]); u = Math.max(u, c1); }
  }
  if (Y.drive && rnd() < 0.7) { const d = hyp(Y.drive[3][0] - Y.drive[0][0], Y.drive[3][1] - Y.drive[0][1]), uM = G.gx0 < 1 ? G.gx0 + G.gw + 0.75 : G.gx0 - 0.75, p = pt(uM, d - 0.55); if (clear(p)) Y.mail = [p[0], p[1], Math.atan2(ox, oz), rnd() < 0.35]; }
  // side yards: a block wall with a gate from each front corner (set back 1.5 m) out to the lot line (half way to the
  // neighbour's wall, so two neighbours don't each build one), then back along it
  for (const [u, dir] of [[0, -1], [fl, 1]]) {
    const s = pt(u, -1.5); let e = s, k = 0;
    for (k = 1; k <= 12; k++) { const q = [s[0] + tx * dir * k * 0.5, s[1] + tz * dir * k * 0.5]; if (!clear(q)) break; e = q; }
    if (k < 3) continue;
    if (k <= 12 && H.inside(s[0] + tx * dir * k * 0.5, s[1] + tz * dir * k * 0.5)) e = [s[0] + tx * dir * k * 0.25, s[1] + tz * dir * k * 0.25];
    Y.fences.push([s[0], s[1], e[0], e[1], 1]); // 1: the side gate is in this one, next to the house
    let b = e; for (k = 1; k <= 30; k++) { const q = [e[0] - ox * k * 0.5, e[1] - oz * k * 0.5]; if (!clear(q)) break; b = q; }
    if (k > 4) Y.fences.push([e[0], e[1], b[0], b[1]]);
  }
  // the AC unit beside the house away from the garage, the bins round the garage-side corner
  { const u = G && G.side ? fl + 0.7 : -0.7, p = pt(u, -3.2); if (clear(p)) Y.ac = [p[0], p[1], Math.atan2(tx, tz)]; }
  { const u = G && !G.side ? fl + 0.55 : -0.55; for (let k = 0; k < 3; k++) { const p = pt(u, -0.4 - k * 0.72); if (clear(p)) Y.bins.push([p[0], p[1], Math.atan2(ox, oz), k]); } }
  // shrubs along the front, clear of the garage, the door and the walk
  for (let u = 0.8; u < fl - 0.5; u += 1.5 + rnd() * 0.6) {
    if (G && u > G.gx0 - 0.6 && u < G.gx0 + G.gw + 0.6) continue;
    if (u > Y.door - 0.7 && u < Y.door + 1.7) continue;
    const p = pt(u, 0.85 + rnd() * 0.3); if (clear(p)) Y.shrubs.push([p[0], p[1], 0.32 + rnd() * 0.18]);
  }
  // a front-yard tree, halfway out, off the drive and the walk
  if (rnd() < 0.6) {
    const d = reach(Y.door > fl / 2 ? fl * 0.2 : fl * 0.8, 40); const u = Y.door > fl / 2 ? fl * 0.2 : fl * 0.8;
    if (d > 6) { const sp = ['jacaranda', 'crape', 'pepper', 'birch', 'palm_fan', 'palm_fan', 'olive', 'crape', 'palm_date', 'sapling', 'palm_queen', 'palm_queen', 'citrus', 'citrus', 'yucca'][Math.floor(rnd() * 15)];
      // on a narrow lot the far end can be where the driveway is: then the other end, or no tree (no rnd() here, so the
      // rest of the yard and the town after it come out as before)
      const paved = [Y.drive, Y.walk, Y.walk2, Y.stoop].filter(Boolean), off = p => clear(p) && !paved.some(q => nearQuad(q, p[0], p[1], 1.4));
      for (const uu of [u, fl - u]) { const dd = uu === u ? d : reach(uu, 40); if (dd <= 6) continue; const p = pt(uu, dd * 0.5); if (off(p)) { Y.tree = [p[0], p[1], sp]; break; } } }
  }
  return Y;
}
// the side fences cut short of whatever hit(x, z) says is another house's (its drive, its front walk, its porch)
export function trimFences(Y, hit) {
  const F = Y.f, out = [];
  const run = (x0, z0, x1, z1) => { const L = hyp(x1 - x0, z1 - z0); for (let s = 0; s <= L; s += 0.25) if (hit(x0 + (x1 - x0) * s / L, z0 + (z1 - z0) * s / L)) return Math.max(0, s - 0.4); return L; };
  for (let i = 0; i < Y.fences.length; i++) {
    const f = Y.fences[i], L = hyp(f[2] - f[0], f[3] - f[1]), b = !Y.fences[i + 1] || Y.fences[i + 1][4] ? null : Y.fences[i + 1]; if (!f[4]) continue;
    const s = run(f[0], f[1], f[2], f[3]), e = s >= L - 0.01 ? [f[2], f[3]] : [f[0] + (f[2] - f[0]) * s / L, f[1] + (f[3] - f[1]) * s / L]; if (s < 1.3) continue;
    out.push([f[0], f[1], e[0], e[1], 1]); if (!b) continue;
    const bl = hyp(b[2] - b[0], b[3] - b[1]), ex = e[0] - F.ox * bl, ez = e[1] - F.oz * bl, q = run(e[0], e[1], ex, ez); if (q > 1.5) out.push([e[0], e[1], e[0] - F.ox * q, e[1] - F.oz * q]);
  }
  Y.fences = out;
}
// is (x, z) inside the quad q ([[x, z] x4], either winding) or within m of it
export function nearQuad(q, x, z, m) {
  let inside = false, best = Infinity;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const [ax, az] = q[j], [bx, bz] = q[i];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    best = Math.min(best, hyp(ax + dx * t - x, az + dz * t - z));
  }
  return inside || best < m;
}
// the ground in front of a house that's its own, whoever's lot runs past: the drive, the walks, and room to stand at the door
export function yardKeep(Y) {
  const F = Y.f, a = Y.door - 0.35, b = Y.door + 1.31, pt = (u, d) => [F.ax + F.tx * u + F.ox * d, F.az + F.tz * u + F.oz * d];
  return [Y.drive, Y.walk, Y.walk2, [pt(a, 0.05), pt(b, 0.05), pt(b, 3.6), pt(a, 3.6)]].filter(Boolean).map(q => q.flat());
}
// a yard's paving and walls as polygons for clearing the ground (driveway, walks)
export function yardPaving(Y) { return [Y.drive, Y.walk, Y.walk2, Y.stoop, ...Y.beds].filter(Boolean).map(q => q.flat()); }
