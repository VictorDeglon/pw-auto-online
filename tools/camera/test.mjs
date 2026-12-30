// The camera's own test: node tools/camera/test.mjs. A made-up town (a house with rooms and doorways, a low ceiling, a fence, a
// slope, a post, a tree, a car) and a player who stands, walks and spins all over it. After every frame an exact ray test of its
// own, not the module's, asks: is there a wall between the head and the camera, is it under the ground, is it in the right room?
import { createFollow, HEAD, FOOT, CAR, carBack, carEye, carSeat, lens, sway } from '../../src/camera.js';
const CELL = 32, key = (x, z) => (x + 4000) * 10000 + (z + 4000), cgrid = new Map(), polys = [], treeC = []; let stampN = 0;
const cell = (x, z) => { const k = key(x, z); let c = cgrid.get(k); if (!c) cgrid.set(k, c = { b: [], t: [] }); return c; };
function poly(p, base, top) { const X = p.filter((_, i) => !(i & 1)), Z = p.filter((_, i) => i & 1), P = { p: Float32Array.from(p), base, top, minx: Math.min(...X), maxx: Math.max(...X), minz: Math.min(...Z), maxz: Math.max(...Z), stamp: 0, dead: false }; polys.push(P); for (let x = Math.floor(P.minx / CELL); x <= Math.floor(P.maxx / CELL); x++) for (let z = Math.floor(P.minz / CELL); z <= Math.floor(P.maxz / CELL); z++) cell(x, z).b.push(polys.length - 1); return P; }
const box = (x0, x1, z0, z1, y0, y1) => poly([x0, z0, x1, z0, x1, z1, x0, z1], y0, y1);
// the house: 10 x 8 m, two rooms, a doorway between them at z 3.5..4.5 and a front door in the south wall at x 2..3, 2.5 m ceilings
const H = { x0: 0, x1: 10, z0: 0, z1: 8, hi: 2.5 };
box(-0.2, 2, -0.2, 0, -0.5, 3); box(3, 10.2, -0.2, 0, -0.5, 3); box(-0.2, 10.2, 8, 8.2, -0.5, 3); box(-0.2, 0, 0, 8, -0.5, 3); box(10, 10.2, 0, 8, -0.5, 3); box(4.95, 5.05, 0, 3.5, -0.5, 2.5); box(4.95, 5.05, 4.5, 8, -0.5, 2.5); box(7, 9, 5, 6, -0.5, 0.75);
box(2, 3, -0.2, 0, 2.05, 3); // the wall over the front door
box(-6, 16, -9.05, -8.95, -0.5, 1.8); // a fence
poly([30, 30, 36, 28, 40, 35, 33, 39], -1, 9); box(30, 40, -12, -4, 2.3, 2.6); // a building, turned; a low roof on nothing
box(-12, -11.8, -4, -3.8, -0.5, 4); treeC.push(-14, 3); cell(Math.floor(-14 / CELL), 0).t.push(0); // a post, a tree
const cars = [{ pos: { x: 20, y: 0, z: -14 }, fx: 1, fz: 0, speed: 0, spec: { L: 4.6, W: 1.8, H: 1.5 } }];
let STEEP = 0.6; const ground = (x, z) => z > 50 ? (z - 50) * STEEP : 0; // a slope of 31 degrees north of z 50
const inHouse = (x, z) => x > 0 && x < 10 && z > 0 && z < 8;
const F = createFollow({ cgrid, polys, key, CELL, stamp: () => ++stampN, treeC, treeDead: new Set(), ground, ceiling: null, vehicles: () => cars, blocked: null, cutAway: () => false });
const ROOM = { key: H, lo: 0, hi: H.hi, same: (x, z) => inHouse(x, z), door: 1.1 }, OUTSIDE = { key: null, open: true, lo: -1e9, hi: 1e9, same: (x, z) => !inHouse(x, z), door: 0.7 };

// the exact test: a segment against every wall (its faces, roof and underside; a post in the open may stand between, it hides nobody)
const pin = (x, z, p) => { let c = false; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
function between(ax, ay, az, bx, by, bz) {
  for (const P of polys) { if (P.maxx - P.minx < 0.45 && P.maxz - P.minz < 0.45) continue; const p = P.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], dx = bx - ax, dz = bz - az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-12) continue; const t = ((p[j] - ax) * ez - (p[j + 1] - az) * ex) / D, u = ((p[j] - ax) * dz - (p[j + 1] - az) * dx) / D; if (t > 0 && t < 1 && u >= 0 && u <= 1) { const y = ay + (by - ay) * t; if (y > P.base && y < P.top) return P; } }
    for (const Y of [P.base, P.top]) { const t = (Y - ay) / (by - ay || 1e-12); if (t > 0 && t < 1 && pin(ax + (bx - ax) * t, az + (bz - az) * t, p)) return P; } } return null; }
// and how far the camera is from the nearest wall
const off = (x, y, z) => { let g = 9; for (const P of polys) { if (y < P.base || y > P.top) continue; const p = P.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / (ex * ex + ez * ez))); g = Math.min(g, Math.hypot(p[j] + ex * t - x, p[j + 1] + ez * t - z)); } } return g; };

const bad = new Map(), fail = (what, at) => { const l = bad.get(what) || []; l.push(at); bad.set(what, l); }; let frames = 0, sweeps = 0, far = 0, long = 0, away = 0, hop = 0, hopAt = '';
const ASPECT = 16 / 9, FOV = 56, half = Math.tan(FOV * Math.PI / 360), corner = Math.sqrt(1 + half * half * (1 + ASPECT * ASPECT));
function frame(st, dt = 1 / 60) {
  const inn = inHouse(st.x, st.z), room = inn ? ROOM : OUTSIDE, y = ground(st.x, st.z), aim = !!st.aim, d = inn ? (aim ? FOOT.aimRoom : FOOT.room) : aim ? FOOT.aim : st.run ? FOOT.run : FOOT.walk;
  F.step(dt, { x: st.x, y, z: st.z, eye: HEAD, yaw: st.yaw, pitch: st.pitch, dist: d, side: aim ? FOOT.sideAim : inn ? FOOT.sideRoom : FOOT.side, lift: FOOT.lift, r: FOOT.r, rate: 14, lag: 0.3, car: false, mine: null, room, aspect: ASPECT, fov: FOV });
  frames++; sweeps = Math.max(sweeps, F.sweeps); const at = `${st.name} at ${st.x.toFixed(2)},${st.z.toFixed(2)} yaw ${(st.yaw * 57.3 % 360).toFixed(0)} pitch ${st.pitch.toFixed(2)} -> ${F.x.toFixed(2)},${F.y.toFixed(2)},${F.z.toFixed(2)}`;
  if (![F.x, F.y, F.z, F.lx, F.ly, F.lz].every(Number.isFinite)) return fail('not a number', at);
  if (between(st.x, F.head, st.z, F.x, F.y, F.z)) fail('a wall between head and camera', at);
  if (F.y < ground(F.x, F.z) + 0.1) fail('under the ground', at);
  const g = off(F.x, F.y, F.z), touch = off(st.x, F.head, st.z); if (g < Math.min(F.near * corner, touch) - 0.01) fail('the near plane cuts a wall', `${at} near ${F.near} wall ${g.toFixed(3)}`);
  if (inn && F.y > H.hi - 0.05) fail('through the ceiling', at); away = inn !== inHouse(F.x, F.z) && Math.abs(st.z) > (inn ? 1.2 : 0.8) ? away + dt : 0; if (away > 0.6) fail('not in the room you are in', at);
  const D = Math.hypot(F.x - st.x, F.y - F.head, F.z - st.z); far = Math.max(far, D); long = D > d + 1 ? long + dt : 0; if (long > 0.35) fail('too far away', `${at} ${D.toFixed(2)} m`); if (F.now < 0.45 && !F.hide && D < 0.5) fail('your own body in the way', at);
  const c = cars[0], a = Math.abs(F.x - c.pos.x), b = Math.abs(F.z - c.pos.z); if (a < 2.3 && b < 0.9 && F.y < 1.5) fail('in a car', at); if (Math.hypot(F.x + 14, F.z - 3) < 0.35) fail('in a tree', at); return D;
}
const PITCH = [-1.1, -0.9, -0.5, -0.2, 0, 0.28, 0.6, 1.0, 1.35], free = (x, z) => off(x, 1, z) > 0.34 && !polys.some(P => P.base < 1.5 && P.top > 0.3 && pin(x, z, P.p));
// 1. standing all over the place, spinning all the way round at every pitch, slowly and fast
const spots = []; for (let x = -7; x <= 12; x += 0.9) for (let z = -11; z <= 10; z += 0.9) if (free(x, z)) spots.push([x, z]); for (const [x, z] of [[0.36, 0.36], [9.64, 0.36], [9.64, 7.64], [0.36, 7.64], [4.6, 1], [5.4, 7], [2.5, 0.1], [5, 4], [2.5, -0.4], [29.6, 30], [41, 36], [35, -8], [30.5, -5], [20, -15.4], [22.8, -14], [-13.4, 3], [-11.4, -3.9], [0, 49], [0, 51], [3, 60], [3, 80]]) spots.push([x, z]);
for (const [x, z] of spots) for (const pitch of PITCH) { F.cut(); for (const w of [2.4, -9, 30]) { const n = Math.min(160, Math.ceil(Math.PI * 2 / Math.abs(w) * 60)); for (let i = 0; i <= n; i++) frame({ name: 'spin', x, z, yaw: w * i / 60, pitch }); } }
for (const [x, z] of spots) { F.cut(); for (let i = 0; i < 90; i++) frame({ name: 'aim', x, z, yaw: i * 0.14, pitch: 0.1 + Math.sin(i * 0.1) * 0.5, aim: true }); }
// 2. walks: in at the front door, through to the other room and back out; along the fence; up the slope. With the camera turning all the while
const PATHS = { 'front door': [[2.5, -6], [2.5, 2], [4, 4], [6.5, 4], [9.3, 3], [6, 4], [4, 4], [2.5, 1.5], [2.5, -6]], fence: [[-5, -8.5], [16.6, -8.5], [16.6, -9.6], [9, -9.6], [16.6, -9.6], [16.6, -8.4], [12, -8.4]], slope: [[0, 40], [4, 75], [-4, 45]], corner: [[29.4, 25], [29.4, 36], [32, 40], [42, 38], [36, 27]] };
let door = null; for (const [name, P] of Object.entries(PATHS)) for (const turn of [0, 0.7, -2.5, 6]) for (const v of [1.6, 5.5]) { F.cut(); let yaw = 0, trail = 0, [x, z] = P[0]; let was = false, since = 0;
  for (let k = 1; k < P.length; k++) { const [bx, bz] = P[k]; for (;;) { const dx = bx - x, dz = bz - z, l = Math.hypot(dx, dz), s = v / 60; if (l < s) break; x += dx / l * s; z += dz / l * s; yaw = turn ? yaw + turn / 60 : Math.atan2(-dx, -dz); const X = F.x, Y = F.y, Z = F.z, S = F.lx, C = F.lz; frame({ name: `${name} (${turn}, ${v})`, x, z, yaw, pitch: 0.25, run: v > 4 });
      if (name === 'front door' && !turn) { const now = inHouse(x, z); if (now && !was) since = 0; since += 1 / 60; if (now && !door && inHouse(F.x, F.z)) door = since; was = now; } if (!turn && Math.abs(F.lx - S) + Math.abs(F.lz - C) < 0.01 && trail++ > 3) { const h = Math.hypot(F.x - X, F.y - Y, F.z - Z) - s; if (h > hop) { hop = h; hopAt = `${name} ${v} m/s at ${x.toFixed(2)},${z.toFixed(2)} from ${X.toFixed(2)},${Z.toFixed(2)} to ${F.x.toFixed(2)},${F.z.toFixed(2)}`; } } } } }
if (door === null || door > 1.5) fail('it did not follow through the door', String(door));
// 3. standing still in the open it settles where it was asked to be, and a turn of the head has no lag
F.cut(); for (let i = 0; i < 240; i++) frame({ name: 'open', x: -30, z: -30, yaw: 1, pitch: 0.2 }); const D0 = frame({ name: 'open', x: -30, z: -30, yaw: 1, pitch: 0.2 }); if (Math.abs(D0 - Math.hypot(FOOT.walk, FOOT.side)) > 0.12) fail('does not settle', D0.toFixed(2));
{ const a = Math.atan2(-F.lx, -F.lz); frame({ name: 'open', x: -30, z: -30, yaw: 1.5, pitch: 0.2 }); const b = Math.atan2(-F.lx, -F.lz); if (Math.abs(b - a - 0.5) > 0.01) fail('the look lags', (b - a).toFixed(3)); }
// 3b. along a wall on the right it stays well back, and doesn't crowd you
for (const [n, x, z, yaw, least] of [['along a fence', 4, -8.58, Math.PI / 2, FOOT.walk - 0.3], ['along a wall indoors', 7.5, 7.64, Math.PI / 2, FOOT.room - 0.45]]) for (const w of [yaw, yaw + Math.PI]) { F.cut(); let D = 0; for (let i = 0; i < 60; i++) D = frame({ name: n, x, z, yaw: w, pitch: 0.2 }); if (D < least) fail('crowded by a wall beside you', `${n} ${D.toFixed(2)}`); }
// 3c. through your own eyes, everywhere you can stand: never in a wall or the ground, and the near plane cuts nothing
const eye = (st, dt = 1 / 60) => { const inn = inHouse(st.x, st.z), y = ground(st.x, st.z); F.step(dt, { x: st.x, y, z: st.z, eye: HEAD, yaw: st.yaw, pitch: st.pitch, dist: 0.02, side: 0, lift: FOOT.lift, r: 0.12, rate: 90, lag: 0.02, car: false, mine: null, room: inn ? ROOM : OUTSIDE, aspect: ASPECT, fov: 58 });
  const at = `eyes at ${st.x.toFixed(2)},${st.z.toFixed(2)}`, h = Math.tan(58 * Math.PI / 360), c = Math.sqrt(1 + h * h * (1 + ASPECT * ASPECT)); if (!F.hide) fail('your own head in the picture', at); if (between(st.x, F.head, st.z, F.x, F.y, F.z)) fail('a wall between head and camera', at); if (off(F.x, F.y, F.z) < Math.min(F.near, 0.34) * c - 0.01) fail('the near plane cuts a wall', `${at} near ${F.near} wall ${off(F.x, F.y, F.z).toFixed(3)}`); };
for (const [x, z] of spots) for (const pitch of PITCH) { F.cut(); for (let i = 0; i < 24; i++) eye({ x, z, yaw: i * 0.26, pitch }); }
// 3d. behind the wheel, cars of every size: past the house, along the fence, up and over the slope, down it again
STEEP = 0.25; const SIZES = { bike: [2.2, 0.8, 1.2, 1], small: [3.9, 1.7, 1.45], sedan: [4.8, 1.85, 1.45], truck: [5.9, 2, 1.95], van: [6, 2.1, 2.5], bus: [12, 2.5, 3.2] }, ROADS = [[[-9, -20], [-9, 30]], [[-20, -10.8], [22, -10.8]], [[-20, 40], [-20, 90], [-20, 40]]];
for (const [kind, [L, W, H2, two]] of Object.entries(SIZES)) { const S = { L, W, H: H2 }, seat = carSeat(S, two), mine = { pos: { x: 0, y: 0, z: 0 }, spec: S, speed: 9 };
  for (const own of [false, true]) for (const v of [3, 14, 40]) for (const P of ROADS) { F.cut(); let [x, z] = P[0], n = 0, slope = 0; for (let k = 1; k < P.length; k++) { const [bx, bz] = P[k]; for (;;) { const dx = bx - x, dz = bz - z, l = Math.hypot(dx, dz), s = v / 60; if (l < s) break; x += dx / l * s; z += dz / l * s; const a = Math.atan2(dx, dz), ex = own ? Math.sin(a) * seat[0] : 0, ez = own ? Math.cos(a) * seat[0] : 0, y = ground(x, z); mine.pos = { x, y, z }; slope += ((y - ground(x - Math.sin(a) * s, z - Math.cos(a) * s)) / s - slope) * (1 - Math.exp(-3 / 60));
    F.step(1 / 60, { x: x + ex, y: Math.max(y, own ? ground(x + ex, z + ez) : y), z: z + ez, eye: own ? seat[1] : carEye(S), yaw: a + Math.PI, pitch: (own ? 0.03 : CAR.rest) - slope * 0.85, dist: own ? 0.02 : carBack(S, v), side: 0, lift: own ? 0 : 0.2, r: own ? 0.12 : 0.3, rate: own ? 90 : 12, lag: own ? 0.02 : 1.4, car: true, mine, room: null, aspect: ASPECT, fov: 50 + lens(v) });
    const at = `${kind} ${own ? 'eyes' : 'behind'} ${v} m/s at ${x.toFixed(1)},${z.toFixed(1)}`; n++; if (F.y < ground(F.x, F.z) + 0.1) fail('under the ground', at); if (between(x + ex, F.head, z + ez, F.x, F.y, F.z)) fail('a wall between head and camera', at); const D = Math.hypot(F.x - x, F.z - z); if (!own && n > 90 && D < L / 2 + 0.6 && z < 50) fail('inside its own car', `${at} ${D.toFixed(2)} m`); } } } }
{ const o = [0, 0]; let up = 0, side = 0; for (let g = 0; g < 20; g += 0.02) { sway(g, 1.5, 1, o); up = Math.max(up, Math.abs(o[1])); side = Math.max(side, Math.abs(o[0])); } if (up > 0.02 || side > 0.02) fail('sways too much', `${up} ${side}`); if (sway(3, 0, 1, o)[0] !== 0) fail('sways standing still', ''); if (lens(12) > 2.5 || lens(60) !== 18) fail('the lens', lens(12)); }
STEEP = 0.6;
// 4. no garbage and little time: a frame in the house
{ const t = performance.now(); for (let i = 0; i < 20000; i++) F.step(1 / 60, OPT(i)); const us = (performance.now() - t) / 20; console.log(`a frame costs ${us.toFixed(1)} µs, at most ${sweeps} sweeps`); }
function OPT(i) { const o = OPT.o || (OPT.o = { x: 3, y: 0, z: 3, eye: HEAD, yaw: 0, pitch: 0.2, dist: 2.25, side: 0.34, lift: 0.1, r: 0.22, rate: 14, lag: 0.3, car: false, mine: null, room: ROOM, aspect: ASPECT, fov: FOV }); o.yaw = i * 0.03; return o; }
console.log(`${frames} frames, ${spots.length} places; farthest ${far.toFixed(2)} m; in through the door after ${door && door.toFixed(2)} s; its biggest step in a frame, walking straight, ${hop.toFixed(2)} m (${hopAt})`);
for (const [k, l] of bad) console.log(`FAIL ${k}: ${l.length}\n   ${l.slice(0, 3).join('\n   ')}`);
if (bad.size) process.exitCode = 1; else console.log('ok');
// how things are framed, before (28 December) and now: node tools/camera/test.mjs --numbers
if (process.argv.includes('--numbers')) { const row = (n, d, up, fov, tall) => { const f = 540 / Math.tan(fov * Math.PI / 360), px = m => (f / m).toFixed(0).padStart(5); return `${n.padEnd(34)} eye ${up.toFixed(2)} m up, ${d.toFixed(1)} m back, lens ${fov}: you fill ${(tall * f / d / 10.8).toFixed(0).padStart(3)}% of the height; a thing 1 m ahead of you ${px(d + 1)} pixels a metre, 5 m ahead ${px(d + 5)}; a 7 m house 15 m ahead ${(7 * f / (d + 15) / 10.8).toFixed(0)}% of the height`; }, D = { L: 4.8, H: 1.45 }, p = Math.sin;
  for (const l of [['on foot, before (start)', 3.7, 1.72 + 3.7 * p(0.28), 56, 1.75], ['on foot, before (after arriving)', 3.7, 1.72 + 3.7 * p(0.12), 56, 1.75], ['on foot, now', FOOT.walk, HEAD + FOOT.lift + FOOT.walk * p(FOOT.rest), 50, 1.75], ['your own eyes, now', 0.02, HEAD + FOOT.lift, 58, 0], ['in a room, before', 2.25, 1.72 + 2.25 * p(0.12), 56, 1.75], ['in a room, now', FOOT.room, HEAD + FOOT.lift + FOOT.room * p(FOOT.rest), 56, 1.75], ['behind a car in town, before', 7.8 + 0.8, 2.2 + 8.6 * p(0.22), 61, 1.45], ['behind a car in town, now', carBack(D, 13), carEye(D) + 0.2 + carBack(D, 13) * p(CAR.rest), 50 + lens(13), 1.45]]) console.log(row(...l)); }
