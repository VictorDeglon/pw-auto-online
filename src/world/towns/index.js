// The towns: what makes each place itself, one file a town (or a group of towns alike), so that no two people building them ever touch the
// same code. What every place shares (roads, walls, roofs, plants, rooms, lamps, rock, ground) stays in its own files; a town picks from it, and adds.
//
// A town file's default export, every part of it optional but id and where it is:
//   { id: 'old-poway', boxes: [[x0, z0, x1, z1], ...],         metres in the game's frame: x east, z south
//     regions: ['la-jolla', ...],                               and/or whole neighbourhoods by their id in src/world/regions.js
//     rebuilt: [[x0, z0, x1, z1], ...],                         streets here get neighbourhood entries and planted banks (docs/ZONES.md, done places only)
//     look(o, S)      before a building is planned: o as planBuilding (src/world/bldgen.js) takes it, S its shape. Change o, or set
//                     o.arch = { house: [['bungalow', 60], ...], strip: [['canvas', 50], ...] } to weigh this street's styles its own way
//     plan(P, o, S)   after: P is the finished plan (type, floors, roof, walls ...): change it in place
//     skip(flat, cx, cz) -> true: this footprint is not drawn; a landmark of yours stands there instead (give it its own collision)
//                     'solid': not drawn either, but still a wall and still built on, before your place is there
//     lots: [[x, z, ...], ...]                                  parking lots the map hasn't got: paved, striped, planted and parked in for you
//     stand: [[x, z, ...], ...]                                 what stands in a mapped lot without being a footprint (pumps, an arcade): nothing is laid there
//     land: [{ box, h(x, z, h, natural) -> height, own(x, z): 0 to 1, where the road beside it doesn't level the ground (14 m of shelf, 16 to ease out) }], lakes: [{ p, y, name }]   ground and water the elevation data has never heard of
//     dug: [{ box: [x0, z0, x1, z1], at(x, z, land) -> height or null, wet(x, z) -> the water's level or null, holes: [[x, z, long, wide, turn], ...] }]   ground of your own under the town's: a pool, a skate park's bowls. Feet, wheels
//                     and the camera stand on at() (null: the town's ground; land(x, z): how high that is), the ground is cut out over holes (no more than two of them in any 16 m), wet() is waded and swum in
//     dry: [[x0, z0, x1, z1], ...]                              no pool in here, whatever the air photo's blue looked like (a shade sail, a blue court)
//     clear: [[x0, z0, x1, z1, ...], ...]                       ground you have built on or paved, as polygons: no trees, grass or litter there
//     plants(add, U)  the core's plants somebody put in a certain place: add(species, x, z, height in metres)
//     paint(P)        the ground as people have worn it (src/nature/paint.js), blades and earth alike: P.brush([x, z, x, z, ...], radius in metres,
//                     [how much grass, how long, how well (-1..1 each), bare dirt 0..1], { soft, rag, freq, grit, ring }): the way from the lot to the door, a verge parked on
//     mess(x, z)      how much has piled up round the houses there, 0 .. 1 or null for the usual (src/world/streetjunk.js); 1: as in Tijuana, no wheeled bins or mailboxes either
//     places: [{ id, x, z, r (how far out it is seen, m), near (how close it is built, default r + 60), build(C) }, ...] }
//   build(C): draw a place into C.group (world coordinates less C.x, C.z: group stands at (x, 0, z)), once, when you come near; it goes when you leave.
//     C = { THREE, group, x, z, K (setkit), ROOMS, heightAt(wx, wz), solid(flat, y0, y1) (flat in world coordinates), lamp(kind, m4) (m4 in world coordinates, its +z out of the wall; kinds: src/world/lampfield.js), night, rnd,
//     floor(flat, y, y2?, dir?): ground that carries you, flat in world coordinates: a porch, a deck, a dock, a bridge (one a tread for steps), level at y, or rising
//     from y to y2 along dir [x, z]; you step up onto it from up to 0.7 m below, and walk under one that is higher. water(wx, wz) -> { d: metres from the waterline, under 0 in it, y: its level } or null,
//     solid(flat, y0, y1, deck) gives back a handle (deck: only in the way of who stands between y0 - 1.2 and y1: a room with a floor over it): cut(handle, { cx, cz, ux, uz, hu, hv }) opens a gap in it for whoever walks in (null where nobody can) -> a function that shuts it; unsolid(handle). floor gives back its piece: change its y and it carries
//     you along (an elevator); unfloor(piece). room({ inside(x, z, y), lo, hi: its floor and ceiling, slope: true when its floor climbs, view(x, z, y): where in it the camera may be }) keeps the camera in a room of yours -> a function that ends it. sound(kind, x, y, z): shopdoor, bell, latch (townSound in index.html)
//     spot(what, x, y, z): something can be done here, out of doors, in world coordinates: 'pump', 'atm', 'vend' (SPOT in src/world/errands.js). A room with what it takes there (room, P, trade, store, fy: as interiors.js has) gets its errands too, and somebody behind its till (staff.js)
//     who() -> { x, y, z, car }: the player (each's `you` is the eye you see through, metres behind)
//     each(fn): fn(dt, night, you) every frame while it stands } ; may be a generator (function*): a yield is a breath between frames.
// One mesh a material for a whole place (merge, or instances), nothing drawn past r, textures shared through K: docs/ARCHITECTURE.md has the budget.
import { regionAt } from '../regions.js'; import { inNorth } from '../infill.js';
import oldPoway from './old-poway.js'; import tracts from './tracts.js'; import north from './north.js'; import ring from './ring.js'; import coast from './coast.js'; import city from './city.js';

export const TOWNS = [oldPoway, tracts, north, ring, coast, city];
const inside = (T, x, z) => { for (const b of T.boxes || []) if (x >= b[0] && x < b[2] && z >= b[1] && z < b[3]) return true; return false; };
const boxed = (q, x, z) => x > q[0] && z > q[1] && x < q[2] && z < q[3]; let DUG = null, DRY = null; const dugs = () => DUG ||= TOWNS.flatMap(T => T.dug || []);
export const townDug = (x, z, land) => { for (const q of dugs()) if (boxed(q.box, x, z)) { const h = q.at(x, z, land); if (h !== null) return h; } return null; }; // ground of a town's own, under the town's: its height, or null
export const townWet = (x, z) => { for (const q of dugs()) if (q.wet && boxed(q.box, x, z)) { const h = q.wet(x, z); if (h !== null) return h; } return null; }; // the level of the water in it, or null
export const townHoles = () => dugs().flatMap(q => q.holes || []), townDry = (x, z) => (DRY ||= TOWNS.flatMap(T => T.dry || [])).some(q => boxed(q, x, z));
let BY = null; const byRegion = id => (BY ||= new Map(TOWNS.flatMap(T => (T.regions || []).map(r => [r, T])))).get(id) || null;
const APART = [[100, -5300, 1900, -3600]]; // Poway High and Espola Road (zone 1): built in the shared files, no town's
export const townAt = (x, z) => APART.some(b => x >= b[0] && x < b[2] && z >= b[1] && z < b[3]) ? null : inNorth(x, z) ? ring : TOWNS.find(T => inside(T, x, z)) || byRegion(regionAt(x, z).id); // a box first (Poway's zones), else the neighbourhood's name
const say = (T, what, e) => { if (!(T.said ||= new Set()).has(what)) { T.said.add(what); console.warn('[towns]', T.id, what, e); } }; // one town's mistake never stops the world
export function townLook(o, S) { const T = townAt(o.x, o.z); if (T && T.look) try { T.look(o, S); } catch (e) { say(T, 'look', e); } return T; }
export function townPlan(P, o, S) { const T = townAt(o.x, o.z); if (T && T.plan) try { T.plan(P, o, S); } catch (e) { say(T, 'plan', e); } return P; }
export function townSkips(flat) { const n = flat.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += flat[i * 2] / n; z += flat[i * 2 + 1] / n; } const T = townAt(x, z); if (T && T.skip) try { return T.skip(flat, x, z) || false; } catch (e) { say(T, 'skip', e); } return false; }
export function townPlants(add, U) { for (const T of TOWNS) if (T.plants) try { T.plants((sp, x, z, h, more) => add({ x, z, sp, s: h, by: 'h', ...more }), U); } catch (e) { say(T, 'plants', e); } }
export function townPaint(P) { for (const T of TOWNS) if (T.paint) try { T.paint(P); } catch (e) { say(T, 'paint', e); } }
// a road or path of the map as a town leaves it: the pieces still to be paved, [] when it lays all of it itself; the front yard just planned made a town's own; may anything grow at (x, z)?
export const townOwn = () => { const L = TOWNS.flatMap(T => T.land || []).filter(q => q.own); return L.length ? (x, z) => { for (const q of L) if (x > q.box[0] && z > q.box[1] && x < q.box[2] && z < q.box[3]) return q.own(x, z); return 0; } : null; }; // where a road's shelf stops short (roadsurface.js: own)
export function townCut(name, p) { let L = [p]; for (const T of TOWNS) if (T.cutRoad) try { L = L.flatMap(q => T.cutRoad(name, q)); } catch (e) { say(T, 'cutRoad', e); } return L; }
export function townDress(Y, o, H, rnd) { const T = townAt(o.x, o.z); if (T && T.dress) try { T.dress(Y, o, H, rnd); } catch (e) { say(T, 'dress', e); } return Y; }
export function townMess(x, z) { const T = townAt(x, z); if (T && T.mess) try { return T.mess(x, z); } catch (e) { say(T, 'mess', e); } return null; }
export const townKeeps = (x, z, r) => TOWNS.some(T => T.keep && T.keep(x, z, r));
export const townFloored = (x, z, m) => TOWNS.some(T => T.onFloor && T.onFloor(x, z, m));
export const townClears = () => TOWNS.flatMap(T => T.clear || []);
// yard(o, Q): the lot of a building about to register, in the format of src/world/yards.js with own: true, or null (then the shared planner's); draw(B, T): that building into its chunk -> { items, near, tops } or null; col(B): its colours far off; blocks(): pieces for the near kit
export function townYard(o, Q) { const T = townAt(o.cx, o.cz); if (T && T.yard) try { const Y = T.yard(o, Q); if (Y) Y.T = T; return Y; } catch (e) { say(T, 'yard', e); } return null; }
export function townDraw(B, H) { const T = B.yard.T; try { return T.draw(B, H); } catch (e) { say(T, 'draw', e); } return null; }
export function townCol(B) { const Y = B.yard; if (Y && Y.own && Y.T.col) try { return Y.T.col(B); } catch (e) { say(Y.T, 'col', e); } return null; }
export function townFar(B, put, y0, ground) { const Y = B.yard; if (Y && Y.own && Y.T.far) try { return Y.T.far(B, put, y0, ground); } catch (e) { say(Y.T, 'far', e); } return false; }
export const townBlocks = () => Object.assign({}, ...TOWNS.map(T => T.blocks ? T.blocks() : {}));
export const townThings = () => TOWNS.flatMap(T => T.things || []); // things of src/world/streetmodels.js in a set place, [[model, x, z, turn, { tint, s, y }], ...]
export const townLots = () => TOWNS.flatMap(T => T.lots || []); // parking lots the map hasn't got, [[x, z, ...], ...]
export const townDealers = () => TOWNS.flatMap(T => T.dealers || []); // car lots a town has built where a car can be bought, [{ name, at: [x, z, turn], pad: [x, z], exit: [x, z, turn] }, ...] (yard in src/dealers.js)
export const townPools = () => TOWNS.flatMap(T => T.pools || []); // swimming pools the map has not got, [[x, z, length, width, turn], ...]: dug and filled like the rest
export const townStands = () => TOWNS.flatMap(T => T.stand || []); // what stands in a mapped lot without being a footprint, [[x, z, ...], ...]: no stall, island or lamp there
export const townRebuilt = () => TOWNS.flatMap(T => T.rebuilt || []);

const rng = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
// E: { THREE, scene, K, ROOMS, heightAt, addPoly(flat, y0, y1), polyCount(), polys() -> them all, sound(kind, x, y, z), who() -> { x, y, z, car }, dropPolys([from, to]), night: { value }, ready(x, z) -> the ground there has arrived, lamps() }
export function createTowns(E) {
  const { THREE, scene } = E, P = []; let job = null, t = 0;
  for (const T of TOWNS) for (const p of T.places || []) P.push({ T, p, on: null, near: p.near ?? p.r + 60 });
  function start(q) { const { T, p } = q, group = new THREE.Group(); group.position.set(p.x, 0, p.z); group.name = 'town:' + T.id + '/' + p.id; group.visible = false; const on = q.on = { group, solids: [], floors: [], rooms: [], spots: [], box: [1e9, 1e9, -1e9, -1e9], each: [], done: false }, night = E.night || { value: 0 };
    const C = { THREE, group, x: p.x, z: p.z, K: E.K, ROOMS: E.ROOMS, heightAt: E.heightAt, night, rnd: rng(Math.imul(p.x | 0, 73856093) ^ Math.imul(p.z | 0, 19349663) | 1), solid: (flat, y0, y1, deck) => { const i = E.polyCount(); on.solids.push(i); E.addPoly(flat, y0, y1); if (deck && E.polys) E.polys()[i].deck = true; return i; }, unsolid: i => { E.dropPolys([i, i + 1]); on.solids = on.solids.filter(k => k !== i); },
      cut: E.polys ? (i, c) => { const A = E.polys(), P = A[i]; if (!P) return () => { }; const R = Math.hypot(c.hu, c.hv), L = [P]; /* and what the map itself has there: its own building stays a wall under the town's (townSkips, 'solid'), and nobody got in */ for (let k = 0; k < A.length; k++) { const Q = A[k]; if (Q !== P && !Q.dead && !Q.deck && Q.minx < c.cx + R && Q.maxx > c.cx - R && Q.minz < c.cz + R && Q.maxz > c.cz - R && !on.solids.includes(k)) L.push(Q); } for (const Q of L) (Q.cut || (Q.cut = [])).push(c); return () => { for (const Q of L) Q.cut = Q.cut.filter(q => q !== c); }; } : null, room: r => { on.rooms.push(r); return () => { on.rooms = on.rooms.filter(q => q !== r); }; }, sound: E.sound || (() => { }), who: E.who || null, unfloor: f => { on.floors = on.floors.filter(q => q !== f); }, lamp: (kind, m) => { const L = E.lamps && E.lamps(), e = m.elements; if (L && !q.lit) L.add(kind, [[e[12], e[13], e[14], e[8], e[10]]]); /* (the field keeps them for good) */ }, each: f => on.each.push(f), water: E.water || (() => null),
      spot: (what, x, y, z) => { on.spots.push({ x, y, z, room: { tills: [], spots: [{ what, x: 0, z: 0 }] }, P: () => [x, y, z], store: { x, z }, trade: 'yard' }); },
      floor: (p, y, y2 = y, dir = null) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9, s0 = 1e9, s1 = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); if (dir) { const s = p[i] * dir[0] + p[i + 1] * dir[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); } } const B = on.box; B[0] = Math.min(B[0], a); B[1] = Math.min(B[1], b); B[2] = Math.max(B[2], c); B[3] = Math.max(B[3], d); const f = { p, a, b, c, d, y, y2, dir, s0, s1 }; on.floors.push(f); return f; } };
    if (E.more) Object.assign(C, E.more()); let it = null; try { const r = p.build(C); it = r && typeof r.next === 'function' ? r : null; } catch (e) { say(T, p.id, e); } job = { q, it }; }
  function finish(q) { const on = q.on; on.done = q.lit = true; on.group.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); }); scene.add(on.group); on.group.updateMatrixWorld(true); on.group.visible = true; }
  function drop(q) { const on = q.on; q.on = null; if (job && job.q === q) job = null; scene.remove(on.group); if (on.group.userData.left) on.group.userData.left(); on.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); for (const i of on.solids) E.dropPolys([i, i + 1]); }
  // the highest floor of a town's under (x, z) that somebody at height y can be standing on or step up to; null where there is none
  function floorAt(x, z, y = 1e9) { let h = null; for (const q of P) { const on = q.on; if (!on || !on.done || !on.floors.length || x < on.box[0] || x > on.box[2] || z < on.box[1] || z > on.box[3]) continue;
    for (const f of on.floors) { if (x < f.a || x > f.c || z < f.b || z > f.d) continue; const p = f.p; let n = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) n = !n;
      if (!n) continue; const v = f.dir ? f.y + (f.y2 - f.y) * (x * f.dir[0] + z * f.dir[1] - f.s0) / (f.s1 - f.s0 || 1) : f.y; if (v < y + 0.7 && (h === null || v > h)) h = v; } } return h; }
  const out = { roomAt(x, z, y) { let b = null, d = 3; for (const q of P) if (q.on && q.on.done) for (const s of q.on.spots) { const r = Math.hypot(s.x - x, s.z - z); if (r < d && Math.abs(s.y - y) < 2.5) { d = r; b = s; } } return b; } }; // each spot out of doors is a room of its own, for errands.js
  const roomAt = (x, z, y) => { for (const q of P) if (q.on && q.on.done) for (const r of q.on.rooms) if (r.inside(x, z, y)) return r; return null; };
  return { list: P, floorAt, roomAt, out, get tended() { return P.flatMap(q => q.on && q.on.done ? q.on.rooms.filter(r => r.P && r.room && r.room.tills) : []); },
    update(dt, you, night) { t -= dt;
      if (t <= 0) { t = 0.4; let best = null, bd = 1e9; for (const q of P) { const d = Math.hypot(q.p.x - you.x, q.p.z - you.z); if (q.on) { if (d > q.near + 80) drop(q); else if (q.on.done) q.on.group.visible = d < q.p.r; } else if (d < q.near && d < bd && (!E.ready || E.ready(q.p.x, q.p.z))) { best = q; bd = d; } } if (best && !job) start(best); }
      if (job) { const t0 = performance.now(); let end = !job.it; try { while (!end && performance.now() - t0 < 3) end = job.it.next().done; } catch (e) { say(job.q.T, job.q.p.id, e); end = true; } if (end) { finish(job.q); job = null; } }
      for (const q of P) if (q.on && q.on.done && q.on.group.visible) for (const f of q.on.each) try { f(dt, night, you); } catch (e) { say(q.T, q.p.id + ' each', e); } } };
}
