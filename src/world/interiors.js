// Walk-in shops: the storefront you come up to on foot opens. Its painted room on the glass gives way to clear glass and the real one behind
// it, the width of the store's bay, fitted out the way its trade fits out a room (src/world/roomtrades.js; shops.js says the trade).
// Its walls stop you, its floor is level, and the camera keeps inside it. A room is only built when you're on foot near its door (OPEN_M), a
// little each frame while the painted glass is still up; two stores at most are open at once, and one closes again (its meshes, light and
// collision freed) once you've walked CLOSE_M off. The same store has the same room for everyone online.
//   const INT = createInteriors({ THREE, scene, ROOMS (rooms.js), SHOPS, heightAt, addPoly, polys, poly(B), plantsAside })
//   INT.update(px, pz, onFoot)
//   INT.floorAt(x, z) -> the floor's height in an open store, or null   INT.roomAt(x, z) -> the open store you're in, or null
//   INT.clampCam(room, v3)   INT.isOpen(store)
import { roomMatrix } from './rooms.js';
import { LOOKS, FIT, tradeOf } from './roomtrades.js';
const GLASS_BACK = 0.3; // the room starts just behind the storefront's glass (the wall's thickness)
const LOAD_M = 70, OPEN_M = 11, CLOSE_M = 20; // the pictures load, a room is built, a room goes
const BUDGET = 4; // ms of a frame spent on building one

export function createInteriors(o) {
  const { THREE, scene, SHOPS, ROOMS, heightAt } = o; let job = null; const open = []; // { store, b, room, group, ids, cut, BP, fy, H, W, D, u0, P, w, rc, look, trade }

  // a store's measures: null where the building is cut into the hill too close behind the glass
  function plan(store) {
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
    const { b, W, D, H, fy, u0, w, store } = R, trade = tradeOf(b), looks = LOOKS[trade], look = looks[(b.h >>> 4) % looks.length], yb = b.base - fy, gx = W / 2 - b.gw / 2;
    const room = yield* ROOMS.build({ W, H, D, look, fit: FIT[trade], b, seed: b.h || 7, door: b.dc - u0, dw: b.dw, win: [Math.max(0.02, gx), Math.min(W - 0.02, gx + b.gw), yb + 0.4, Math.min(H - 0.05, yb + b.gh)], matrix: roomMatrix(THREE, R.P(0, 0, 0), w.ux, w.uz, w.nx, w.nz), name: 'shop:' + store.name });
    Object.assign(R, { room, group: room.group, look, trade });
  }

  // the room goes up: its meshes, its walls and furniture to walk into, the building's own mass let go inside it, the painted glass away
  function show(R) {
    const { b, W, D, H, fy, w, P } = R, ids = [], dx = b.dc - R.u0; scene.add(R.group);
    const addBox = (x0, x1, z0, z1, y1) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => { const p = P(x, z, 0); return [p[0], p[2]]; }); o.addPoly(q, fy - 0.3, fy + y1); ids.push(o.polys.length - 1); };
    addBox(-0.15, 0.05, 0, D, H); addBox(W - 0.05, W + 0.15, 0, D, H); addBox(0, W, D - 0.05, D + 0.15, H);
    addBox(-0.15, dx - b.dw / 2, -0.32, -0.12, H); addBox(dx + b.dw / 2, W + 0.15, -0.32, -0.12, H); // the glass, either side of the door
    for (const [x0, x1, z0, z1, y1] of R.room.solids) addBox(x0, x1, z0, z1, y1);
    const BP = o.poly(b.B), cc = P(W / 2, (D - 1.1) / 2, 0), cut = { cx: cc[0], cz: cc[2], ux: w.ux, uz: w.uz, hu: W / 2 + 0.2, hv: (D + 1.1) / 2 }; // from a metre out in front of the glass (you'd stop short of the door) to the back
    if (BP) (BP.cut || (BP.cut = [])).push(cut); SHOPS.paintedGlass(b, false); Object.assign(R, { ids, cut, BP, rc: P(W / 2, D / 2, 0), aside: null }); open.push(R);
  }
  function close(R) {
    ROOMS.free(R.room);
    for (const i of R.ids) { const p = o.polys[i]; if (p) { p.dead = true; p.gone = true; } }
    if (R.BP && R.BP.cut) R.BP.cut = R.BP.cut.filter(c => c !== R.cut); if (R.aside) R.aside();
    SHOPS.paintedGlass(R.b, true); open.splice(open.indexOf(R), 1);
  }
  const drop = () => { if (job && job.R.room) ROOMS.free(job.R.room); job = null; };
  const local = (R, x, z) => { const dx = x - R.w.ax, dz = z - R.w.az; return [dx * R.w.ux + dz * R.w.uz - R.u0, -(dx * R.w.nx + dz * R.w.nz) - GLASS_BACK]; };
  const inRoom = (R, x, z, m = 0) => { const [u, v] = local(R, x, z); return u > -m && u < R.W + m && v > -0.2 - m && v < R.D + m; };
  let t = 0; const shallow = new Set(); // stores that can't be opened
  const work = (budget = BUDGET) => { ROOMS.step(budget); if (!job || !ROOMS.ready) return; const t0 = performance.now(); try { while (performance.now() - t0 < budget) { const q = job.it.next(); if (q.value === 'wait') return; if (q.done) { const R = job.R; job = null; show(R); return; } } } catch (e) { shallow.add(job.R.store); console.warn('[interiors]', job.R.store.name, e); drop(); } };
  return {
    update(px, pz, onFoot, budget) {
      for (const R of open) { const ins = inRoom(R, px, pz, 0.3); // while you're inside, the trees whose crowns reach through its walls step aside
        if (ins && !R.aside) R.aside = o.plantsAside ? o.plantsAside(R.rc[0], R.rc[2], R.w.ux, R.w.uz, R.W / 2, R.D / 2) : () => {}; else if (!ins && R.aside) { R.aside(); R.aside = null; } }
      work(budget); if ((t -= 1) > 0) return; t = 8;
      for (let i = open.length - 1; i >= 0; i--) { const R = open[i]; if (Math.hypot(px - R.store.x, pz - R.store.z) > CLOSE_M && !inRoom(R, px, pz, 1)) close(R); }
      if (job && Math.hypot(px - job.R.store.x, pz - job.R.store.z) > OPEN_M + 5) drop(); if (!onFoot || job) return;
      let best = null, bd = ROOMS.wanted ? OPEN_M : LOAD_M; for (const s of SHOPS.stores) { if (!s.bay || s.B.dead || !s.bay.C || !s.bay.C.built || shallow.has(s)) continue; const d = Math.hypot(px - s.x, pz - s.z); if (d < bd && !open.some(R => R.store === s)) { bd = d; best = s; } }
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
