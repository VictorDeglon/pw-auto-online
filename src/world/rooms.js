// Rooms you walk into, for whoever has one (shops: interiors.js, gun shops: gunshop.js, the club, the garages): the sheets of materials and
// prints they share, and how a room is put together, a little at a time.
//   const ROOMS = createRooms({ THREE, aniso, dir, compile(group) -> a promise })
//   ROOMS.want()      starts loading the materials and drawing the prints (call it well before the first room); ROOMS.step(ms) works on that
//   ROOMS.ready       a room can be built
//   ROOMS.build({ W, H, D, look, fit, win: [x0, x1, y0, y1], door, dw, seed, matrix, name, b })   a generator: yields as it goes ('wait': for the
//     shaders), returns { group, mats, solids, tris }. Room space: x along the front (0..W), y up from the floor, z in from the glass (0..D);
//     openings: [[x0, x1, y0, y1], ...] where the front is a wall with windows, not all glass, and a door dh high;
//     own: { sky, sun, eye } how much of the sky and the sun its front gets (a shop under an arcade: less) and how bright all of it looks (from a sunny street: darker), changed whenever you like;
//     matrix turns it into the world (roomMatrix). fit(K): a generator that furnishes it (roomparts.js); look: its finishes (roomshell.js)
//   ROOMS.prop(room, make)   something in it that turns or moves
//   ROOMS.daylight(sky, sun, dir)   the colours of the sky and the sun outside, and the way to it, every frame     ROOMS.free(room)
//   how a room is made:  its fit puts the pieces in  ->  the bare room round them (roomshell.js)  ->  the light in it is worked out (roommat.js bake)
//     ->  two meshes: everything solid, everything glass (and one for each wall with mirrors)
import { Mesher, bake, createRoomMaterials, skin, meanOf } from './roommat.js';
import { createPrints } from './roomprint.js';
import { drawScreens } from './roomscreens.js';
import { stockOf } from './roomgoods.js';
import { createLive } from './roomlive.js';
import { createKit, STEEL } from './roomparts.js';
import { shell } from './roomshell.js';
import { age } from './roomage.js';
import { dress } from './roomdress.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), ((s ^= s >>> 16) >>> 0) / 4294967296); }
// room space into the world: its corner at o (left end of the front, at the floor), u along the front, n out of it. Room space is left-handed; this turns it the right way round
export const roomMatrix = (THREE, o, ux, uz, nx, nz) => new THREE.Matrix4().set(ux, 0, -nx, o[0], 0, 1, 0, o[1], uz, 0, -nz, o[2], 0, 0, 0, 1);

export function createRooms(o) {
  const { THREE } = o, col = new THREE.Color(), RM = createRoomMaterials(THREE, { aniso: o.aniso || 8, dir: o.dir, wear: o.wear, wearUrl: o.wearUrl, patina: o.patina, patinaUrl: o.patinaUrl }), PR = createPrints(THREE), hue = (h, s, l) => (col.setHSL(h, s, l), [col.r, col.g, col.b]), all = new Set(); let loading = null, drawing = null;
  function* build(q) {
    const { W, D, H, look } = q, M = new Mesher(q.corners || 60000), GL = new Mesher(4000), holes = []; M.seed = GL.seed = ((q.seed >>> 0) % 2147483000) + 1;
    const K = createKit({ M, GL, prints: PR, P: PR, r: rng(q.seed || 7), W, H, D, b: q.b || {}, look, hue, holes, door: q.door, dw: q.dw, dh: q.dh || 2.2, openings: q.openings, win: q.win, wins: q.openings ? [...q.openings.slice(0, 2), [q.door - q.dw / 2, q.door + q.dw / 2, 0, q.dh || 2.2]] : q.win ? [q.win] : [] });
    K.wear = Math.max(0.12, Math.min(1, (look.wear ?? 0.55) + (K.r() - 0.5) * 0.3)); // how worn this one is
    K.mirror = (side, a, c, y0, y1) => holes.push({ side, a, b: c, y0, y1 }); // side 'L' or 'R', from a to c along it: what's in the room shows in it
    yield* q.fit(K); yield; const S = (q.shell || shell)(K, look); yield; if (K.win && !K.openings) entrance(K); if (!q.shell) { age(K); yield; if (!look.bare) yield* dress(K); } yield; const SC = yield* drawScreens(THREE, K); yield;
    const lum = c => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07, floor = meanOf(look.floor), wall = meanOf(look.wall), light = yield* bake({ W, H, D, lamps: [...S.lamps, ...K.lamps], windows: K.wins, glass: q.glass, cells: q.cells, occ: K.occ, mesh: M, target: look.level || 0.85, floor: Math.min(0.6, lum(floor)), walls: Math.min(0.75, lum(wall)) }); yield;
    const mats = RM.room({ W, H, D, wall, floor, ceil: S.over, air: S.air, cove: S.cove, tone: look.tone ?? 0xffffff, lat: S.lat, pan: S.pan, wins: K.wins, glass: q.glass, garage: q.garage, lamp: look.light || [1, 0.96, 0.9], warm: look.warm || [1, 0.72, 0.42], light, mirrors: holes, screens: SC, goods: K.items.length + K.hangs.length > 0, own: q.own, wear: [K.wear, K.r() * 9, K.r() * 9, K.door ?? W / 2] });
    const group = new THREE.Group(); group.name = q.name || 'room'; group.matrixAutoUpdate = false; group.matrix.copy(q.matrix);
    const add = (geo, m, order, mx) => { const me = new THREE.Mesh(geo, m); me.matrixAutoUpdate = false; if (mx) me.matrix.copy(mx); me.renderOrder = order; group.add(me); return me; }, g = M.geometry(THREE); yield; const st = stockOf(K, THREE); yield;
    add(g, mats.solid, 0); if (GL.n) add(GL.geometry(THREE), mats.glass, 3); for (const [side, m] of mats.mirror) { const mx = new THREE.Matrix4().makeScale(-1, 1, 1); if (side === 'R') mx.setPosition(2 * W, 0, 0); add(g, m, 1, mx); const at = mats.goodsIn.find(q => q[0] === side); if (at) for (const G of st.groups) add(G.geo, at[1], 1, mx); }
    if (mats.goods) for (const G of st.groups) { const me = add(G.geo, mats.goods, 0); me.name = 'stock ' + G.kind; me.frustumCulled = false; }
    group.updateMatrixWorld(true); const R = { group, W, D, H, mats, solids: K.solids, spots: K.spots, tills: K.tills || [], stock: createLive(st), see: st.see, groups: st.groups, get tris() { return (M.k + GL.k) / 3 + st.tris; }, things: K.items.length + K.hangs.length, world: q.world || group.matrix }; mats.sun(R.world); all.add(R);
    if (o.compile) { let done = false; o.compile(group).then(() => { done = true; }, () => { done = true; }); while (!done) yield 'wait'; } return R;
  }
  // something that turns or slides in a room, in the room's own light: make(M) builds it about its own origin -> { mesh, set(x, y, z, turn, tip: its top away from the glass), free() }
  function prop(R, make) {
    const M = new Mesher(8000), to = new THREE.Matrix4(), over = new THREE.Matrix4(), m = R.mats.moving(to); make(M); const mesh = new THREE.Mesh(M.geometry(THREE), m); mesh.matrixAutoUpdate = false; R.group.add(mesh);
    return { mesh, set(x, y, z, turn, tip = 0) { to.makeRotationY(turn); if (tip) to.multiply(over.makeRotationX(tip)); to.setPosition(x, y, z); mesh.matrix.copy(to); mesh.updateMatrixWorld(true); }, free() { R.group.remove(mesh); mesh.geometry.dispose(); m.dispose(); } };
  }
  return {
    prop, want() { if (!loading) { loading = RM.load().catch(e => console.warn('[rooms] materials', e)); drawing = PR.draw(); } }, get wanted() { return !!loading; }, get ready() { return RM.ready; }, get busy() { return !!drawing || (!!loading && !RM.ready); }, build, prints: PR,
    step(ms = 3) { if (!drawing) return; const t0 = performance.now(); while (performance.now() - t0 < ms) if (drawing.next().done) { drawing = null; RM.print(PR.tex, PR.cells); return; } },
    tick(t) { RM.shared.uTime.value = t % 3100; }, // seconds: neon hums, tired tubes flicker, fires move
    daylight(sky, sun, dir) { RM.day(sky, sun, dir); for (const R of all) R.mats.sun(R.world); },
    // somebody in a room, things thrown in it, shots: movers [{ x, z, r, vx, vz, y0, y1 }] or [{ x, y, z, r, vx, vy, vz }], hits [{ x, y, z, dx, dy, dz, j }], all in the
    // world; only the room they're in moves, and only what they reach (src/world/roomlive.js). -> how many things are moving
    // where you look from (world): what's near you in a room is drawn whole, what's further off with fewer corners
    see(x, z) { for (const R of all) { const e = R.world.elements, a = x - e[12], b = z - e[14], X = a * e[0] + b * e[2], Z = a * e[8] + b * e[10]; if (X > -12 && X < R.W + 12 && Z > -12 && Z < R.D + 12) R.see(X, Z); } },
    stir(dt, movers, hits = []) {
      let n = 0; for (const R of all) { const e = R.world.elements, inn = p => { const x = p.x - e[12], z = p.z - e[14], a = x * e[0] + z * e[2], c = x * e[8] + z * e[10]; return a > -0.6 && a < R.W + 0.6 && c > -0.6 && c < R.D + 0.6 && Math.abs((p.y ?? p.y0 ?? e[13]) - e[13]) < 5; }, M = movers.filter(inn), Hs = hits.filter(inn); if (!M.length && !Hs.length && !R.stock.awake && !R.stock.swinging) continue;
        const to = p => { const x = p.x - e[12], z = p.z - e[14], q = { ...p, x: x * e[0] + z * e[2], z: x * e[8] + z * e[10] }; if (p.y !== undefined) q.y = p.y - e[13]; else { q.y0 = (p.y0 ?? e[13]) - e[13]; q.y1 = (p.y1 ?? e[13] + 1.7) - e[13]; } if (p.vx !== undefined || p.vz !== undefined) { const a = p.vx || 0, b = p.vz || 0; q.vx = a * e[0] + b * e[2]; q.vz = a * e[8] + b * e[10]; } if (p.dx !== undefined) { q.dx = p.dx * e[0] + p.dz * e[2]; q.dz = p.dx * e[8] + p.dz * e[10]; } return q; }; n += R.stock.update(dt, M.map(to), Hs.map(to)); } return n;
    },
    // the first thing in stock a shot from o along d (length 1) meets, up to far: -> metres, or null
    struck(o, d, far) { let t = null; for (const R of all) { const e = R.world.elements, x = o.x - e[12], z = o.z - e[14], h = R.stock.ray([x * e[0] + z * e[2], o.y - e[13], x * e[8] + z * e[10]], [d.x * e[0] + d.z * e[2], d.y, d.x * e[8] + d.z * e[10]], t ?? far); if (h) t = h.t; } return t; },
    free(R) { if (!R || !all.delete(R)) return; if (R.group.parent) R.group.parent.remove(R.group); R.group.traverse(m => { if (m.geometry) m.geometry.dispose(); }); R.mats.dispose(); },
  };
}

// the door stands open: a glass leaf either side, swung in; the clear panes of the front
function entrance(K) {
  const [x0, x1, yb, yt] = K.win, fr = K.look.frame2 || skin('steel', 0x8a8c8e), h = Math.min(2.16, yt), n = K.dw > 1.3 ? 2 : 1, l = K.dw / n - 0.02, dl = K.door - K.dw / 2, dr = K.door + K.dw / 2;
  for (let i = 0; i < n; i++) K.at(K.door + (i ? 1 : -1) * (K.dw / 2 - 0.03), -0.12, i ? 0.94 : 1.06, () => { for (const [a, b, c, d] of [[0, 0.06, 0.01, h], [l - 0.06, l, 0.01, h], [0.06, l - 0.06, 0.01, 0.2], [0.06, l - 0.06, h - 0.08, h]]) K.M.box(a, b, c, d, -0.02, 0.02, fr); K.pane(0.06, l - 0.06, 0.2, h - 0.08, 0, 0); K.tube([[0.08, 1.02, -0.02], [0.08, 1.02, -0.06], [l - 0.08, 1.02, -0.06], [l - 0.08, 1.02, -0.02]], 0.012, STEEL, 7); });
  for (const [a, c] of [[x0, dl], [dr, x1]]) if (c - a > 0.1) K.pane(a, c, yb, yt, -0.2, -0.2); if (yt > 2.3) K.pane(dl, dr, 2.26, yt, -0.2, -0.2);
}
