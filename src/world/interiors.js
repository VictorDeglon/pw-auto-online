// Walk-in shops: the storefront you come up to on foot opens. Its painted room on the glass gives way to clear glass and the real one behind
// it, the width of the store's bay, fitted out the way its trade fits out a room (src/world/roomtrades.js; shops.js says the trade).
// Its walls stop you, its floor is level, and the camera keeps inside it. A room is only built when you're on foot near its door (OPEN_M), a
// little each frame while the painted glass is still up; two stores at most are open at once, and one closes again (its meshes, light and
// collision freed) once you've walked CLOSE_M off. The same store has the same room for everyone online.
// Every other building with a way in (anydoor.js) is one more store here, its room worked out already; its door is a leaf that swings as you reach it.
//   const INT = createInteriors({ THREE, scene, ROOMS (rooms.js), SHOPS, heightAt, addPoly, polys, poly(B), plantsAside, more(x, z, r, fn): the doors of anydoor.js, block(name), mat(): the blocks' material, sound(kind, x, y, z) })
//   INT.update(px, pz, onFoot)
//   INT.floorAt(x, z) -> the floor's height in an open store, or null   INT.roomAt(x, z) -> the open store you're in, or null
//   INT.clampCam(room, v3)   INT.isOpen(store)
import { roomMatrix } from './rooms.js'; import { skin as S } from './roommat.js'; import { BRASS, STEEL } from './roomparts.js'; import { frontDoor, glassDoor, leaf, MOST } from './homes/doors.js'; import { setOpenings } from './homes/openings.js';
import { LOOKS, FIT, tradeOf } from './roomtrades.js'; import { PLACE_LOOKS, PLACE_FIT } from './roomplaces.js';
const GLASS_BACK = 0.3; // the room starts just behind the storefront's glass (the wall's thickness)
const LOAD_M = 70, OPEN_M = 11, CLOSE_M = 20; // the pictures load, a room is built, a room goes
const BUDGET = 4; // ms of a frame spent on building one

export function createInteriors(o) {
  const { THREE, scene, SHOPS, ROOMS, heightAt } = o; let job = null; const open = []; // { store, b, room, group, ids, cut, BP, fy, H, W, D, u0, P, w, rc, look, trade }

  // a store's measures: null where the building is cut into the hill too close behind the glass
  function plan(store) {
    if (store.bay.room) { const b = store.bay, w = b.w, { u0, W, D, H, fy } = b.room; return { store, b, w, W, D, H, u0, fy, P: (x, z, y) => [w.ax + w.ux * (u0 + x) - w.nx * (GLASS_BACK + z), fy + y, w.az + w.uz * (u0 + x) - w.nz * (GLASS_BACK + z)] }; }
    const b = store.bay, w = b.w, W = b.width - 0.12, u0 = b.c - W / 2;
    // the floor: level with the walk at the door. Where the building is cut into a slope the room ends at the hill (its back wall a retaining wall), never a floor raised to the ground behind it.
    let deep = Math.max(6, Math.min(b.depth - 0.4, 28)); const ground = v => Math.max(...[0.05, 0.5, 0.95].map(fu => heightAt(w.ax + w.ux * (u0 + W * fu) - w.nx * (GLASS_BACK + v), w.az + w.uz * (u0 + W * fu) - w.nz * (GLASS_BACK + v))));
    let gmax = -1e9; for (let v = 0.5; v < deep; v += 0.5) gmax = Math.max(gmax, ground(v));
    const fy = Math.min(b.base + 0.35, Math.max(b.base, gmax + 0.03)); // over the ground inside, up a step at the door at most
    for (let v = 1; v < deep; v += 0.5) if (ground(v) > fy - 0.02) { deep = v - 0.3; break; }
    if (deep < 5.2) return null; // too shallow to walk into: the painted room stays
    const big = b.cat === 'market' || b.cat === 'pharmacy', D = Math.max(5.2, Math.min(deep, deep * (big ? 0.9 : 0.78))), H = Math.max(3.0, Math.min(4.2, b.top - fy - 0.5)); // (what's left is the stockroom, behind the staff door)
    return { store, b, w, W, D, H, u0, fy, P: (x, z, y) => [w.ax + w.ux * (u0 + x) - w.nx * (GLASS_BACK + z), fy + y, w.az + w.uz * (u0 + x) - w.nz * (GLASS_BACK + z)] };
  }

  function* build(R) { // (room space: src/world/rooms.js)
    const { b, W, D, H, fy, u0, w, store } = R, trade = b.room || PLACE_LOOKS[b.cat] ? b.cat : tradeOf(b), looks = PLACE_LOOKS[trade] || LOOKS[trade] || LOOKS.retail, look = b.look || looks[(b.h >>> 4) % looks.length], fit = b.fit || PLACE_FIT[trade] || FIT[trade] || FIT.retail, yb = b.base - fy, gx = W / 2 - b.gw / 2;
    if (b.room) { const room = yield* ROOMS.build({ W, H, D, look, fit, b, seed: b.h || 7, door: b.dc - u0, dw: b.dw, dh: b.dh, openings: b.wins, matrix: roomMatrix(THREE, R.P(0, 0, 0), w.ux, w.uz, w.nx, w.nz), name: 'place:' + store.name }); Object.assign(R, { room, group: room.group, look, trade }); yield; hang(R); return; }
    const room = yield* ROOMS.build({ W, H, D, look, fit, b, seed: b.h || 7, door: b.dc - u0, dw: b.dw, win: [Math.max(0.02, gx), Math.min(W - 0.02, gx + b.gw), yb + 0.4, Math.min(H - 0.05, yb + b.gh)], matrix: roomMatrix(THREE, R.P(0, 0, 0), w.ux, w.uz, w.nx, w.nz), name: 'shop:' + store.name });
    Object.assign(R, { room, group: room.group, look, trade });
  }

  // its door on its hinges: the outside is the block the street sees, the back is in the room's own light (homes/index.js does the same for a house)
  let GLASS = null; function hang(R) {
    const { b, w, room } = R, l = b.leaf, side = (b.h & 1) ? 1 : -1, n = [w.nx, w.nz], x = [n[1], -n[0]], e = b.dc, d = 0.13, mat = o.mat(), q = { w: b.dw, h: b.dh, c: l.c, two: l.two, side };
    const g = l.glass ? glassDoor(THREE, q, mat, GLASS ||= new THREE.MeshStandardMaterial({ color: 0x8fa3a6, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false })) : frontDoor(THREE, { ...q, geo: o.block(l.hi) || o.block('door6') }, mat);
    g.group.matrix.set(x[0], 0, n[0], w.ax + w.ux * e - n[0] * d, 0, 1, 0, R.fy, x[1], 0, n[1], w.az + w.uz * e - n[1] * d, 0, 0, 0, 1); g.group.matrixWorldNeedsUpdate = true; g.set(0); R.door = { g, k: 0, to: 0, back: [] };
    if (!l.glass) { const sg = w.ux * x[0] + w.uz * x[1] > 0 ? 1 : -1, F = b.dc - R.u0, L = R.look; R.door.back = g.leaves.map(q => { const s = q.s * sg, k = s < 0 ? 1 : -1, pr = ROOMS.prop(room, M => leaf(M, S, { w: q.w, h: b.dh, k, skin: L.leaf || L.casing || L.wood || S('paint', l.c, { bev: 0 }), knob: L.redone ? STEEL : BRASS, style: 'back' })), at = [F + s * b.dw / 2, -GLASS_BACK + d + 0.002]; return { pr, set: a => { const c = Math.cos(a * MOST), v = Math.sin(a * MOST), dx = -s * c, dz = v; pr.set(at[0], 0, at[1], Math.atan2(-dz, dx)); } }; }); for (const q of R.door.back) q.set(0); } }
  function swing(R, dt, px, pz, onFoot) { const D = R.door, b = R.b, w = R.w, a = px - w.ax - w.ux * b.dc, c = pz - w.az - w.uz * b.dc, off = Math.abs(a * w.ux + c * w.uz), out = Math.abs(a * w.nx + c * w.nz), near = onFoot && off < b.dw / 2 + 1.1 && out < (D.to ? 3.2 : 2.2); if (near !== !!D.to) { D.to = near ? 1 : 0; if (o.sound) o.sound(near ? 'door' : 'shut', px, R.fy + 1, pz); }
    if (D.k !== D.to) { D.k = D.to > D.k ? Math.min(D.to, D.k + dt * 1.8) : Math.max(D.to, D.k - dt * 1.2); const e = D.k * D.k * (3 - 2 * D.k); D.g.set(e); for (const q of D.back) q.set(e); } if (D.id >= 0) o.polys[D.id].dead = D.k > 0.4; }
  const opened = () => setOpenings(open.filter(R => R.door).map(R => { const { b, w, fy } = R, x = w.ax + w.ux * b.dc, z = w.az + w.uz * b.dc; return { x, z, r: b.dw + 1.5, list: [0, 1].map(kind => ({ x, z, y0: fy, y1: fy + b.dh, nx: w.nx, nz: w.nz, hw: b.dw / 2, kind })) }; }), 'places');

  // the room goes up: its meshes, its walls and furniture to walk into, the building's own mass let go inside it, the painted glass away
  function show(R) {
    const { b, W, D, H, fy, w, P } = R, ids = [], dx = b.dc - R.u0; scene.add(R.group);
    const addBox = (x0, x1, z0, z1, y1) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => { const p = P(x, z, 0); return [p[0], p[2]]; }); o.addPoly(q, fy - 0.3, fy + y1); ids.push(o.polys.length - 1); };
    addBox(-0.15, 0.05, 0, D, H); addBox(W - 0.05, W + 0.15, 0, D, H); addBox(0, W, D - 0.05, D + 0.15, H);
    addBox(-0.15, dx - b.dw / 2, -0.32, -0.12, H); addBox(dx + b.dw / 2, W + 0.15, -0.32, -0.12, H); // the glass, either side of the door
    for (const [x0, x1, z0, z1, y1] of R.room.solids) addBox(x0, x1, z0, z1, y1);
    const BP = o.poly(b.B), cc = P(W / 2, (D - 1.1) / 2, 0), cut = { cx: cc[0], cz: cc[2], ux: w.ux, uz: w.uz, hu: W / 2 + 0.2, hv: (D + 1.1) / 2 }; // from a metre out in front of the glass (you'd stop short of the door) to the back
    if (R.door) { addBox(dx - b.dw / 2, dx + b.dw / 2, -0.3, -0.16, H); R.door.id = ids[ids.length - 1]; scene.add(R.door.g.group); R.door.g.group.updateMatrixWorld(true); }
    if (BP) (BP.cut || (BP.cut = [])).push(cut); if (!b.room) SHOPS.paintedGlass(b, false); Object.assign(R, { ids, cut, BP, rc: P(W / 2, D / 2, 0), aside: null }); open.push(R); if (R.door) opened();
  }
  const unhang = R => { if (R.door) { R.door.g.free(); for (const q of R.door.back) q.pr.free(); } };
  function close(R) {
    unhang(R); ROOMS.free(R.room);
    for (const i of R.ids) { const p = o.polys[i]; if (p) { p.dead = true; p.gone = true; } }
    if (R.BP && R.BP.cut) R.BP.cut = R.BP.cut.filter(c => c !== R.cut); if (R.aside) R.aside();
    if (!R.b.room) SHOPS.paintedGlass(R.b, true); open.splice(open.indexOf(R), 1); if (R.door) opened();
  }
  const drop = () => { if (job) { unhang(job.R); if (job.R.room) ROOMS.free(job.R.room); } job = null; };
  const local = (R, x, z) => { const dx = x - R.w.ax, dz = z - R.w.az; return [dx * R.w.ux + dz * R.w.uz - R.u0, -(dx * R.w.nx + dz * R.w.nz) - GLASS_BACK]; };
  const inRoom = (R, x, z, m = 0) => { const [u, v] = local(R, x, z); return u > -m && u < R.W + m && v > -0.2 - m && v < R.D + m; };
  let t = 0, last = 0; const shallow = new Set(); // stores that can't be opened
  const work = (budget = BUDGET) => { ROOMS.step(budget); if (!job || !ROOMS.ready) return; const t0 = performance.now(); try { while (performance.now() - t0 < budget) { const q = job.it.next(); if (q.value === 'wait') return; if (q.done) { const R = job.R; job = null; show(R); return; } } } catch (e) { shallow.add(job.R.store); console.warn('[interiors]', job.R.store.name, e); drop(); } };
  return {
    update(px, pz, onFoot, budget) {
      for (const R of open) { const ins = inRoom(R, px, pz, 0.3); // while you're inside, the trees whose crowns reach through its walls step aside
        if (ins && !R.aside) R.aside = o.plantsAside ? o.plantsAside(R.rc[0], R.rc[2], R.w.ux, R.w.uz, R.W / 2, R.D / 2) : () => {}; else if (!ins && R.aside) { R.aside(); R.aside = null; } }
      { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; for (const R of open) if (R.door) swing(R, dt, px, pz, onFoot); }
      work(budget); if ((t -= 1) > 0) return; t = 8;
      for (let i = open.length - 1; i >= 0; i--) { const R = open[i]; if (R.store.B.dead || R.store.B.gone || (Math.hypot(px - R.store.x, pz - R.store.z) > CLOSE_M && !inRoom(R, px, pz, 1))) close(R); }
      if (job && Math.hypot(px - job.R.store.x, pz - job.R.store.z) > OPEN_M + 5) drop(); if (!onFoot || job) return;
      let best = null, bd = ROOMS.wanted ? OPEN_M : LOAD_M; const look = s => { if (!s.bay || s.B.dead || !s.bay.C || !s.bay.C.built || shallow.has(s)) return; const d = Math.hypot(px - s.x, pz - s.z); if (d < bd && !open.some(R => R.store === s)) { bd = d; best = s; } }; for (const s of SHOPS.stores) look(s); if (o.more) o.more(px, pz, bd, look);
      if (!best) return; if (!ROOMS.wanted) { ROOMS.want(); return; }
      if (open.length >= 2) { const far = open.slice().sort((a, b) => Math.hypot(px - b.store.x, pz - b.store.z) - Math.hypot(px - a.store.x, pz - a.store.z))[0]; if (inRoom(far, px, pz, 1) || Math.hypot(px - far.store.x, pz - far.store.z) < bd) return; close(far); }
      const R = plan(best); if (R) job = { R, it: build(R) }; else shallow.add(best);
    },
    floorAt(x, z) { for (const R of open) if (inRoom(R, x, z)) return R.fy; return null; },
    roomAt(x, z) { for (const R of open) if (inRoom(R, x, z)) return R; return null; },
    clampCam(R, v) { const [u, w2] = local(R, v.x, v.z), cu = Math.max(0.35, Math.min(R.W - 0.35, u)), cv = Math.max(0.1, Math.min(R.D - 0.35, w2)); if (cu !== u || cv !== w2) { const p = R.P(cu, cv, 0); v.x = p[0]; v.z = p[2]; } v.y = Math.max(R.fy + 0.6, Math.min(R.fy + R.H - 0.3, v.y)); },
    isOpen(s) { return open.some(R => R.store === s); },
    get open() { return open; }, get busy() { return !!job || ROOMS.busy; },
  };
}
