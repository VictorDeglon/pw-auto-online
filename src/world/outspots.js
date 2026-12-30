// Something to do out of doors: a pump, a cash machine, a soda machine. For errands.js each is a room of its own with one spot in it (SPOT there says what it does and costs).
//   outdoors(what, x, y, z)      one of them, in world coordinates (the towns' C.spot makes the same)      nearestOf(list, x, z, y)      the nearest within 3 m, or null
//   createOutspots({ fore() -> forecourt.js's stations, stores() -> shops.js's fronts, inside(x, z) -> are you in a room }) -> { roomAt(x, z, y) }
// The pumps are where forecourt.js stood them; what stands at a shop's front is in its bay's `spots`, put there by whoever built it (shops.js, streetplan.js).
export const outdoors = (what, x, y, z) => ({ x, y, z, room: { tills: [], spots: [{ what, x: 0, z: 0 }] }, P: () => [x, y, z], store: { x, z }, trade: 'yard' });
export function nearestOf(list, x, z, y) { let b = null, d = 3; for (const s of list) { const r = Math.hypot(s.x - x, s.z - z); if (r < d && Math.abs(s.y - y) < 2.5) { d = r; b = s; } } return b; }
export function createOutspots({ fore, stores, inside }) {
  const pumps = S => S.spots ||= S.isles.flatMap(I => I.pumps.map(p => { const [x, z] = S.across ? S.W(I.u, I.v + p) : S.W(I.u + p, I.v); return outdoors('pump', x, S.gy, z); })), far = (q, x, z, r) => Math.abs(q.x - x) > r || Math.abs(q.z - z) > r;
  return { roomAt(x, z, y) { if (inside(x, z)) return null; const L = []; for (const S of fore()) if (Math.abs(S.cx - x) < 40 && Math.abs(S.cz - z) < 40) L.push(...pumps(S)); for (const s of stores()) if (s.bay && s.bay.spots && !far(s, x, z, 30)) L.push(...s.bay.spots); return L.length ? nearestOf(L, x, z, y) : null; } };
}
