// The houses you walk into. A town says where each of its houses stands as it draws it (moveIn); when you come up to one on foot, or drive up to its garage, its rooms are planned and built
// (plan.js, inside.js) a little each frame, and it stands open: its painted panes give way to clear glass, the front door swings as you reach it, the garage door runs up its track, the doors
// between the rooms open ahead of you. Its walls stop you and its floors carry you, a car in the garage too. Two at most are open; one closes when you have left. The same house has the
// same rooms for everybody online; whether its doors stand open is your own business.
//   moveIn(B, { f, y (its floor), front: { u, w, nu, nw, wide, k, c, two }, gate: { ... , kind } | null, was (its garage was drawn open), year, seed, house: () -> its plan })
//     or, for a flat in a bigger building (../anydoor.js): plan: () -> what fromTract gives, area: { x, z (its middle along the wall and in from it), hu, hv }: only that much of the building's mass lets go
//   const HOMES = createHomes({ THREE, scene, ROOMS, addPoly, polys, heightAt, block: name -> geometry, mat: () -> the blocks' material, sound(kind, x, y, z) })
//   HOMES.update(dt, { x, y, z, car, speed })   HOMES.floorAt(x, z) -> height or null   HOMES.roomAt(x, z)   HOMES.clampCam(R, v3)
import { roomMatrix } from '../rooms.js'; import { skin as S } from '../roommat.js'; import { BRASS, STEEL } from '../roomparts.js';
import { planHome, fromTract, OUT, IN } from './plan.js'; import { homeRoom, GAR_Y, CEIL } from './inside.js'; import { setOpenings } from './openings.js'; import { garageDoor, frontDoor, leaf, MOST } from './doors.js';
export { openable } from './openings.js';
const CELL = 64, at = new Map(), of = new Map(), key = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
export function moveIn(B, o) { const k = key(B.cx, B.cz), was = of.get(B); if (was) { Object.assign(was, o); return; } const h = { B, ...o }; of.set(B, h); let c = at.get(k); if (!c) at.set(k, c = []); c.push(h); }
export const homesNear = (x, z, r, fn) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const c = at.get(i * 100003 + j); if (c) for (let n = c.length - 1; n >= 0; n--) { const h = c[n]; if (h.B.gone) { c.splice(n, 1); of.delete(h.B); } else if (!h.B.dead) fn(h); } } };

const LOAD = 80, WALK = 26, DRIVE = 34, LEAVE = 44, BUDGET = 5, hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
export function createHomes(o) {
  const { THREE, scene, ROOMS, polys } = o, open = [], shut = new Set(), sound = o.sound || (() => {}); let job = null, t = 0;
  const W = (h, u, w) => [h.f.ax + h.f.tx * u - h.f.ox * w, h.f.az + h.f.tz * u - h.f.oz * w], D = (h, u, w) => [h.f.tx * u - h.f.ox * w, h.f.tz * u - h.f.oz * w];
  const place = (h, q) => q.p ||= W(h, q.u, q.w), way = (h, q) => q.n ||= D(h, q.nu, q.nw);

  function* build(h) {
    const q0 = h.plan ? h.plan() : fromTract(h.house(), 0.15), A = planHome(q0); if (!A) return null; yield; const seed = Math.abs(Math.round(h.B.cx * 7 + h.B.cz * 13)) + 1, q = homeRoom(A, { seed, year: h.year });
    const c0 = W(h, q0.u0, q0.w0), P = (x, z) => [c0[0] + h.f.tx * x - h.f.ox * z, c0[1] + h.f.tz * x - h.f.oz * z];
    for (let x = 0.4; x < A.W; x += 1) for (let z = 0.4; z < A.D; z += 1) if (A.inside(x, z)) { const p = P(x, z), low = A.gar && A.roomAt(x, z) === A.gar.room ? GAR_Y : 0; if (o.heightAt(p[0], p[1]) > h.y + low - 0.015) return null; } // the hill comes up through its floor
    const R = { h, A, P, look: q.look, W: A.W, D: A.D, fy: h.y, seed }; const m = roomMatrix(THREE, [c0[0], h.y, c0[1]], h.f.tx, h.f.tz, h.f.ox, h.f.oz); R.room = yield* ROOMS.build({ ...q, matrix: m }); yield; doors(R); return R;
  }
  // the doors: the front one, the garage's, those between the rooms
  function doors(R) {
    const { h, A, look } = R, L = R.look, mat = o.mat(), X = n => [n[1], -n[0]], frame = (q, d) => { const p = place(h, q), n = way(h, q), x = X(n); return new THREE.Matrix4().set(x[0], 0, n[0], p[0] - n[0] * d, 0, 1, 0, h.y + q.y0, x[1], 0, n[1], p[1] - n[1] * d, 0, 0, 0, 1); }, hang = (g, m) => { g.group.matrix.copy(m); g.group.matrixWorldNeedsUpdate = true; g.set(0); return g; };
    R.parts = []; const f = h.front, F = A.front, side = hash(R.seed) < 0.5 ? 1 : -1; R.front = { k: 0, to: 0, g: hang(frontDoor(THREE, { geo: o.block(f.k), w: f.wide, h: F.y1 - F.y0, c: f.c, two: f.two, side }, mat), frame({ ...f, y0: F.y0 }, 0.116)), glass: (R.room.mats.U.uGlA.value.findIndex((v, i) => i < R.room.mats.U.uGlN.value && Math.abs(v.x - F.x) < 0.01 && Math.abs(v.y - F.z) < 0.01)) }; R.parts.push(R.front.g);
    // its back, in the hall's light: a leaf in room space at the same hinge
    { const m = [-F.nx, -F.nz], tau = [-m[1], m[0]], n = way(h, f), wx = X(n), tw = [h.f.tx * tau[0] - h.f.ox * tau[1], h.f.tz * tau[0] - h.f.oz * tau[1]], sg = tw[0] * wx[0] + tw[1] * wx[1] > 0 ? 1 : -1; R.front.back = R.front.g.leaves.map(l => { const s = l.s * sg, dir = [-tau[0] * s, -tau[1] * s], zx = [-dir[1], dir[0]], k = zx[0] * m[0] + zx[1] * m[1] > 0 ? 1 : -1, at = [F.x + m[0] * 0.118 + tau[0] * s * f.wide / 2, F.z + m[1] * 0.118 + tau[1] * s * f.wide / 2], pr = ROOMS.prop(R.room, M => leaf(M, S, { w: l.w, h: F.y1 - F.y0, k, skin: L.trim, knob: BRASS, style: 'back' })); return { pr, set: a => { const c = Math.cos(a * MOST), q = Math.sin(a * MOST), d = [dir[0] * c + m[0] * q, dir[1] * c + m[1] * q]; pr.set(at[0], F.y0, at[1], Math.atan2(-d[1], d[0])); } }; }); for (const b of R.front.back) b.set(0); }
    if (h.gate && A.gar && A.gar.room >= 0) { const g = h.gate, G = A.gar; R.gate = { k: 0, to: 0, g: hang(garageDoor(THREE, { geo: o.block(g.k), w: g.wide, h: G.y1 - G.y0, c: g.c, kind: /^tilt/.test(g.k) ? 'tilt' : 'sections' }, mat), frame({ ...g, y0: G.y0 }, 0.196)), glass: 0, y0: G.y0, y1: G.y1 }; R.parts.push(R.gate.g); }
    // between the rooms: into the bedroom, the bath, hung at the end by the wall; most stand open some way, as people leave them
    const rank = ['bed', 'bath', 'laundry', 'den', 'garage', 'hall', 'kitchen', 'family', 'living', 'dining'], style = L.old && !L.redone ? 'flush' : 'six', skin = style === 'flush' && hash(R.seed + 3) < 0.6 ? S('oak', 0xb98a52) : L.trim, knob = L.redone ? STEEL : BRASS;
    R.inner = A.ways.filter(w => w.leaf).map((w, i) => { const a = A.rooms[w.l], b = A.rooms[w.r], into = rank.indexOf(a.kind) <= rank.indexOf(b.kind) ? -1 : 1, q = into < 0 ? a : b, lo = w.ax === 'x' ? q.B[0] : q.B[2], hi = w.ax === 'x' ? q.B[1] : q.B[3], e = w.a - lo < hi - w.b ? 0 : 1, u = e ? w.b - 0.014 : w.a + 0.014, dirU = e ? -1 : 1, m = w.ax === 'x' ? [0, into] : [into, 0], dir = w.ax === 'x' ? [dirU, 0] : [0, dirU], zx = [-dir[1], dir[0]], k = zx[0] * m[0] + zx[1] * m[1] > 0 ? 1 : -1, c = w.c + into * (IN / 2 - 0.036), p = w.ax === 'x' ? [u, c] : [c, u];
      const low = Math.min(...[a, b].map(q => q.kind === 'garage' ? GAR_Y : 0)), pr = ROOMS.prop(R.room, M => leaf(M, S, { w: w.b - w.a - 0.03, h: w.h - 0.02, k, skin, knob, style })), r = hash(R.seed * 31 + i), rest = q.kind === 'garage' || low < 0 ? 0 : r < 0.55 ? 1.35 + 0.2 * hash(i + R.seed) : r < 0.82 ? 0.25 + r : 0; const d = { pr, a: -1, to: rest, rest, x: w.ax === 'x' ? (w.a + w.b) / 2 : w.c, z: w.ax === 'x' ? w.c : (w.a + w.b) / 2, set(v) { d.a = v; const c = Math.cos(v), s = Math.sin(v), e = [dir[0] * c + m[0] * s, dir[1] * c + m[1] * s]; pr.set(p[0], 0.008, p[1], Math.atan2(-e[1], e[0])); } }; d.set(rest); return d; });
  }

  // its walls to walk between: outside ones as high as the house (a shot at the upper floor still hits), and what stands in the rooms
  function walls(R) {
    const { h, A, P } = R, BP = polys[h.B.poly], ids = [], top = BP ? BP.top : h.y + 5, add = (x0, x1, z0, z1, y1) => { if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return -1; o.addPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => P(x, z)), h.y - 0.6, y1); ids.push(polys.length - 1); return polys.length - 1; };
    const wall = (ax, a, b, c0, c1, holes, y1) => { let u = a; for (const [p, q] of [...holes.sort((p, q) => p[0] - q[0]), [b, b]]) { if (p > u) ax === 'x' ? add(u, p, c0, c1, y1) : add(c0, c1, u, p, y1); u = Math.max(u, q); } };
    for (const w of A.walls) { if (w.l >= 0 && w.r >= 0) { wall(w.ax, w.a, w.b, w.c - IN / 2, w.c + IN / 2, A.ways.filter(o => o.ax === w.ax && Math.abs(o.c - w.c) < 1e-6 && o.a > w.a - 1e-6 && o.b < w.b + 1e-6).map(o => [o.a, o.b]), h.y + CEIL); continue; }
      const n = w.l < 0 ? 1 : -1, holes = []; for (const [q, D] of [[A.front, R.front], [A.gar, R.gate]]) { if (!q || !D || (Math.abs(q.nz) > 0.5 ? 'x' : 'z') !== w.ax || Math.abs((w.ax === 'x' ? q.z : q.x) - w.c) > 0.05) continue; const u = w.ax === 'x' ? q.x : q.z; if (u < w.a || u > w.b) continue; const e = [u - q.w / 2, u + q.w / 2]; holes.push(e); const c = [Math.min(w.c, w.c + n * OUT), Math.max(w.c, w.c + n * OUT)]; D.id = w.ax === 'x' ? add(e[0], e[1], c[0], c[1], h.y + q.y1) : add(c[0], c[1], e[0], e[1], h.y + q.y1); }
      wall(w.ax, w.a, w.b, Math.min(w.c, w.c + n * OUT), Math.max(w.c, w.c + n * OUT), holes, top); }
    for (const [x0, x1, z0, z1, y1] of R.room.solids) add(x0, x1, z0, z1, h.y + y1); return ids;
  }
  const openings = R => { const { h, A, P } = R, q = o => { const p = P(o.x, o.z), n = D(h, o.nx, o.nz); return { x: p[0], z: p[1], y0: h.y + o.y0, y1: h.y + o.y1, nx: n[0], nz: n[1], hw: o.w / 2 }; }, list = A.wins.map(w => ({ ...q(w), kind: 0 })); list.push({ ...q(A.front), kind: 1 }); if (R.gate) { list.push({ ...q(A.gar), kind: 1 }); if (h.was) { const B = A.rooms[A.gar.room].B, g = { ...A.gar, x: (B[0] + B[1]) / 2, w: B[1] - B[0] - 0.1, y1: 2.6 }; list.push({ ...q(g), kind: 2, deep: 7 }); } } const c = P(A.W / 2, A.D / 2); return { x: c[0], z: c[1], r: Math.hypot(A.W, A.D) / 2 + 1, list }; };
  function show(R) {
    const { h } = R; if (h.B.dead || h.B.gone) { free(R); return; } scene.add(R.room.group); R.room.group.updateMatrixWorld(true); for (const p of R.parts) { scene.add(p.group); p.group.updateMatrixWorld(true); }
    if (h.ids) { for (const i of h.ids.all) polys[i].dead = false; R.front.id = h.ids.front; if (R.gate) R.gate.id = h.ids.gate; } else { const all = walls(R); h.ids = { all, front: R.front.id, gate: R.gate ? R.gate.id : -1 }; } // (kept for the next time)
    const BP = polys[h.B.poly]; if (BP && h.area) { const q = h.area, c = W(h, q.x, q.z - 0.55); (BP.cut || (BP.cut = [])).push(R.cut = { cx: c[0], cz: c[1], ux: h.f.tx, uz: h.f.tz, hu: q.hu + 0.1, hv: q.hv + 0.65 }); } else if (BP) BP.dead = true; R.open = openings(R); open.push(R); setOpenings(open.map(R => R.open)); }
  function free(R) { for (const p of R.parts || []) p.free(); for (const b of R.front ? R.front.back : []) b.pr.free(); for (const d of R.inner || []) d.pr.free(); ROOMS.free(R.room); }
  function close(R) { free(R); for (const i of R.h.ids.all) polys[i].dead = true; const BP = polys[R.h.B.poly]; if (BP && R.cut) BP.cut = BP.cut.filter(c => c !== R.cut); else if (BP && !R.h.B.dead) BP.dead = false; open.splice(open.indexOf(R), 1); setOpenings(open.map(R => R.open)); }
  const drop = () => { if (job && job.R) free(job.R); job = null; };
  const local = (R, x, z) => { const c = R.P(0, 0), a = x - c[0], b = z - c[1], f = R.h.f; return [a * f.tx + b * f.tz, -(a * f.ox + b * f.oz)]; };
  const within = (R, x, z, m = 0) => { const [u, v] = local(R, x, z); return u > -m && u < R.W + m && v > -m && v < R.D + m && (R.A.inside(u, v) || (m > 0 && [[-m, 0], [m, 0], [0, -m], [0, m]].some(([a, b]) => R.A.inside(u + a, v + b)))); };
  // how far out of an opening somebody is (under 0: in the house), and how far off its middle
  const from = (h, q, you) => { const p = place(h, q), n = way(h, q), x = you.x - p[0], z = you.z - p[1]; return [x * n[0] + z * n[1], Math.abs(-x * n[1] + z * n[0])]; };
  const nearest = (h, you) => { let d = 1e9; if (!you.car) { const p = place(h, h.front); d = Math.hypot(you.x - p[0], you.z - p[1]); } if (h.gate) { const [out, off] = from(h, h.gate, you), g = place(h, h.gate); if (you.car ? off < h.gate.wide / 2 + 2.5 && out > -7 : true) d = Math.min(d, Math.hypot(you.x - g[0], you.z - g[1])); } return d; };

  function move(R, dt, you) {
    const { h, room } = R, U = room.mats.U; const step = (v, to, up, down) => to > v ? Math.min(to, v + dt * up) : Math.max(to, v - dt * down);
    { const F = R.front, [out, off] = from(h, h.front, you), near = !you.car && off < h.front.wide / 2 + 1.1 && Math.abs(out) < (F.to ? 3.2 : 2.1); if (near !== !!F.to) { F.to = near ? 1 : 0; sound(near ? 'door' : 'shut', you.x, h.y + 1, you.z); }
      if (F.k !== F.to) { F.k = step(F.k, F.to, 1.7, 1.2); const e = F.k * F.k * (3 - 2 * F.k); F.g.set(e); for (const b of F.back) b.set(e); if (F.glass >= 0) { const v = U.uGlA.value[F.glass], q = R.A.front; v.w = F.k > 0.05 ? (q.y1 - q.y0) / 2 * Math.min(1, e * 1.4) : 0; } } if (F.id >= 0) polys[F.id].dead = F.k > 0.45; }
    if (R.gate) { const G = R.gate, [out, off] = from(h, h.gate, you), w = h.gate.wide / 2, in_ = out < 0 && out > -6.5, near = you.car ? off < w + 0.8 && out > -7 && out < (G.to ? 13 : 11) && you.speed < 9 : off < w + (in_ ? 0.6 : 0.9) && (out > 0 ? out < (G.to ? 5 : 3.4) : out > (G.to ? -3.4 : -2)); if (near !== !!G.to) { G.to = near ? 1 : 0; sound('gate', ...[place(h, h.gate)[0], h.y + 2, place(h, h.gate)[1]]); }
      if (G.k !== G.to) { G.k = step(G.k, G.to, 0.42, 0.3); G.g.set(G.k); U.uGarO.value.x = G.k; const v = U.uGlA.value[0], hh = (G.y1 - G.y0) * G.k; v.z = G.y0 + hh / 2; v.w = hh / 2; } if (G.id >= 0) polys[G.id].dead = G.k > (you.car ? 0.8 : 0.72); }
    if (R.inner.length) { const [x, z] = local(R, you.x, you.z), here = !you.car && within(R, you.x, you.z, 0.3); for (const d of R.inner) { const l = Math.hypot(x - d.x, z - d.z), was = d.to; if (here && l < 1.35) d.to = Math.max(d.rest, 1.5); else if (l > 2.6) d.to = d.rest; if (d.to !== was && d.to > was) sound('inner', you.x, h.y + 1, you.z); if (d.a !== d.to) d.set(step(d.a, d.to, 3.1, 1.6)); } }
  }
  const work = () => { if (!job || !ROOMS.ready) return; const t0 = performance.now(); try { while (performance.now() - t0 < BUDGET) { const q = job.it.next(); if (q.value === 'wait') return; if (q.done) { const h = job.h; job = null; if (q.value) show(q.value); else shut.add(h); return; } } } catch (e) { shut.add(job.h); console.warn('[homes]', e); job = null; } };
  return {
    update(dt, you) {
      if (!open.some(R => R.h.B.dead || R.h.B.gone)) ; else for (const R of open.filter(R => R.h.B.dead || R.h.B.gone)) close(R);
      for (const R of open) move(R, dt, you); work(); if ((t -= dt) > 0) return; t = 0.15;
      for (const R of open.slice()) if (nearest(R.h, you) > LEAVE && !within(R, you.x, you.z, 1)) close(R);
      if (job && nearest(job.h, you) > (you.car ? DRIVE : WALK) + 14) drop(); if (job || (you.car && you.speed > 14)) return;
      const far = ROOMS.wanted ? (you.car ? DRIVE : WALK) : LOAD; let best = null, bd = far; homesNear(you.x, you.z, far + 20, h => { if (shut.has(h) || open.some(R => R.h === h)) return; const d = nearest(h, you); if (d < bd) { bd = d; best = h; } }); if (!best) return;
      if (!ROOMS.wanted) { ROOMS.want(); return; }
      if (open.length >= 2) { const q = open.slice().sort((a, b) => nearest(b.h, you) - nearest(a.h, you))[0]; if (within(q, you.x, you.z, 1) || nearest(q.h, you) < bd + 6) return; close(q); }
      job = { h: best, it: build(best) };
    },
    floorAt(x, z) { for (const R of open) if (within(R, x, z)) { const [u, v] = local(R, x, z); return R.fy + (R.A.gar && R.A.roomAt(u, v) === R.A.gar.room ? GAR_Y : 0); } return null; },
    roomAt(x, z) { for (const R of open) if (within(R, x, z)) return R; return null; },
    // which of its rooms that is, those a wide opening joins counted as one (src/camera.js stays in it with you)
    cell(R, x, z) { if (!R.zone) { const Z = R.zone = R.A.rooms.map((_, i) => i); for (const w of R.A.ways) if (w.wide && w.l >= 0 && w.r >= 0 && Z[w.l] !== Z[w.r]) { const a = Z[w.l], b = Z[w.r]; for (let i = 0; i < Z.length; i++) if (Z[i] === b) Z[i] = a; } } const [u, v] = local(R, x, z), i = R.A.roomAt(u, v); return i < 0 ? i : R.zone[i] ?? i; },
    clampCam(R, v) { v.y = Math.max(R.fy + 0.35, Math.min(R.fy + CEIL - 0.22, v.y)); },
    get open() { return open; }, get busy() { return !!job; }, get shut() { return shut; },
  };
}
