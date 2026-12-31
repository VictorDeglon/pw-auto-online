// The race courses: Kirkham Circuit (3 laps), Canyon Sprint (point to point, over rolling hills) and Poway Speedway
// (4 laps), all from src/games/defs.js. Two ways to race:
//   T  time trial: you, on the grid, lights out in 4 s, any time
//   C  competition: join the queue; with two or more in it, 15 s later everyone in it lines up on the grid and the
//      lights go out together. Up to eight cars.
// The server times both: the green light, every checkpoint in order, each lap, the finish (to the hundredth, from
// where your car crossed the line). The boards keep each driver's best time per course.
import { ctx } from '../ctx.js';
import { DEFS } from './defs.js';
import { canvasTex, concreteTex, instanced, baseBox, rectPoly, wallPoly, createScreen, screenStand, textSign, createTracks, kickDust } from './kit.js';
import { buildTunnels, flatGround, gridGround, groundMat, horizon, fence, arrival } from './base.js';
import { createCrowd, standSeats, CHEER } from './crowd.js';
import { HUD, lapTime } from './hud.js';
import { createRivals, carOf, racingLine, paceOf } from './rivals.js';
import { createTarmac, ribbonGeo, WALL } from './tarmac.js';
import { landMask, landMaterial } from './land.js';
import { createTrackside } from './trackside.js';
import { createRaceday } from './raceday.js';
import { createPits } from './pits.js';
import { createTV } from './tv.js';
import { createPaddock } from './paddock.js';

const BAR_OFF = WALL; // barrier distance outside the asphalt edge

export function createRace(api) {
  const { THREE } = ctx, id = api.id, A = DEFS.ARENAS[id], S = DEFS.courseOf(id), o = A.o, hw = S.hw, n = S.n;
  const group = new THREE.Group(); group.position.set(o[0], 0, o[1]);
  const gnd = (x, z) => DEFS.groundLocal(id, x, z);
  const inTun = (x, z) => [[A.in, -1, DEFS.TUN.inLen], [A.out, 1, DEFS.TUN.outLen]].some(([t, k, l]) => { const dx = Math.sin(t[2]), dz = Math.cos(t[2]), u = k * ((x - t[0]) * dx + (z - t[1]) * dz), w = (x - t[0]) * dz - (z - t[1]) * dx; return u > -2 && u < l && Math.abs(w) < DEFS.TUN.hw + 1; }), top = (x, z) => inTun(x, z) ? 0 : gnd(x, z); // the land over the tunnels, not their floor
  const pad = [(A.in[0] + A.out[0]) / 2 + 60, (A.in[1] + A.out[1]) / 2]; // the paddock: in front of the tunnels
  const P = i => [S.s[i * 2], S.s[i * 2 + 1]], Tn = i => DEFS.tangent(S, i, S.closed);

  // ---- ground and backdrop
  const holes = buildTunnels(group, A, id === 'race0' ? '#3df2ff' : id === 'race1' ? '#7dff6a' : '#ff5d3d');
  const b = A.bounds, K = ctx.setKit, T = K && K.T && K.T.asphalt ? K.T : null; // (its scans; without them, plain colours)
  horizon(group, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 1900, id === 'race1' ? { brush: '#54492f', grass: '#b08f58', seed: 7, h0: 70, h1: 300 } : { seed: id === 'race2' ? 23 : 11, h0: 40, h1: 210 });
  const px = pad[0] - 40, padGeo = (() => { const sh = new THREE.Shape([[-110, 65], [110, 65], [110, -65], [-110, -65]].map(([x, z]) => new THREE.Vector2(px + x, -(pad[1] + z)))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))); return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); })(); // (open where the tunnels come up)
  const padMat = K && K.T && K.T.concrete ? new THREE.MeshStandardMaterial({ map: K.T.concrete.c, normalMap: K.T.concrete.n, color: new THREE.Color().setRGB(1.3, 1.26, 1.18), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }) : new THREE.MeshStandardMaterial({ color: 0xa29d93, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }); { const q = padGeo.attributes.position, u = padGeo.attributes.uv; for (let i = 0; i < q.count; i++) u.setXY(i, q.getX(i) / 3.6, q.getZ(i) / 3.6); }
  { const j = []; for (let i = -17; i <= 17; i++) j.push({ x: px + i * 6.2, y: 0.026, z: pad[1], sx: 0.035, sz: 129.6 }); for (let i = -10; i <= 10; i++) j.push({ x: px, y: 0.026, z: pad[1] + i * 6.2, sx: 219.6, sz: 0.035 }); // the slabs' joints, tar in them; none over the tunnels
    const cutJ = j.flatMap(q => { const long = q.sx > 1 ? 'x' : 'z', out = [], L = long === 'x' ? q.sx : q.sz, m = Math.round(L / 3.1); for (let k = 0; k < m; k++) { const x = long === 'x' ? q.x - L / 2 + (k + 0.5) * L / m : q.x, z = long === 'z' ? q.z - L / 2 + (k + 0.5) * L / m : q.z; if (inTun(x, z)) continue; const e = out[out.length - 1], c = long === 'x' ? x : z; if (e && c - e[1] < L / m * 1.5) e[1] = c; else out.push([c, c]); } return out.map(([a, b]) => { const l = b - a + L / m, c = (a + b) / 2; return long === 'x' ? { ...q, x: c, sx: l } : { ...q, z: c, sz: l }; }); });
    group.add(instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b2824, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cutJ, { cast: false })); }
  { const pa = new THREE.Mesh(padGeo, padMat); pa.position.y = 0.02; pa.receiveShadow = true; group.add(pa); }
  const paddock = createPaddock({ A, o, group });

  const N = S.closed ? n + 1 : n, side = (i, off) => { const k = i % n, [x, z] = P(k), t = Tn(k); return [x + t[1] * off, z - t[0] * off]; }; // +off: left of the direction of travel
  const curv = i => { const a = Tn((i - 3 + n) % n), c = Tn((i + 3) % n); return Math.abs(a[0] * c[1] - a[1] * c[0]); };
  // barriers, open toward the paddock near it, so you can drive on from there
  const towardPad = (i, s) => { const [x, z] = P(i % n), t = Tn(i % n), nx = t[1] * s, nz = -t[0] * s; if (S.pit && s < 0) { const g = S.gates[0], ex = x - g[0], ez = z - g[1], al = ex * g[2] + ez * g[3], la = ez * g[2] - ex * g[3]; if (Math.abs(la) < 40 && al > S.pit.a - 85 && al < S.pit.b + (S.closed ? 85 : 5)) return true; } /* (and along the pit lane, its way in and out) */ return Math.hypot(pad[0] - x, pad[1] - z) < 190 && (pad[0] - x) * nx + (pad[1] - z) * nz > 0; };
  // ---- the road itself, layer on layer (tarmac.js), by the line the cars take and how fast they go there; the land round it (land.js)
  const line = racingLine(S, hw - 1.7), tar = createTarmac({ id, S, hw, gnd, group, T, line, V: paceOf(S, line), open: (i, s) => towardPad(i, s), dirt: id === 'race1' ? 0.95 : id === 'race2' ? 0.35 : 0.6, gravel: id !== 'race2', ...(id === 'race2' ? { kerbs: [0x24508c, 0xe9e5da], paint: 0x24508c } : {}) });
  for (const s of [-1, 1]) for (let i = 2; i < N; i += 2) { if (towardPad(i, s) || towardPad(i - 1, s) || towardPad(i - 2, s)) continue; const a = side(i - 2, s * tar.wallAt(i - 2, -s)), c = side(i, s * tar.wallAt(i, -s)); wallPoly(o[0] + a[0], o[1] + a[1], o[0] + c[0], o[1] + c[1], 0.6, -20, (gnd(a[0], a[1]) + gnd(c[0], c[1])) / 2 + 1.1); }
  for (const E of tar.ends) for (const w of E.walls) wallPoly(o[0] + w[0], o[1] + w[1], o[0] + w[2], o[1] + w[3], 0.6, -20, (gnd(w[0], w[1]) + gnd(w[2], w[3])) / 2 + 1.1);
  let mask = null; { const g = S.gates[0], ry = Math.atan2(-g[3], g[2]), at = (x, z) => [g[0] + g[2] * x - g[3] * z, g[1] + g[3] * x + g[2] * z], pl = S.pit, mid = (pl.a + pl.b) / 2, half = (pl.b - pl.a) / 2, w0 = hw + 1.6, w1 = pl.lat - DEFS.PIT_HW - 0.6; // the pits' side of the start
    mask = landMask({ S, hw, b, ends: tar.ends, trap: (i, sd) => id === 'race2' || tar.out(i) !== -sd ? 0 : Math.max(0, Math.min(1, (tar.bend[i] - 0.3) / 0.25)), bare: [[pad[0] - 40, pad[1], 114, 69, 0, 16, 1], [...at(mid, pl.lat + 12), half + 6, 13, ry, 14, 1], ...DEFS.TUN ? [[A.in[0], A.in[1], 14, 30, A.in[2], 12, 0.9], [A.out[0], A.out[1], 14, 30, A.out[2], 12, 0.9]] : []], green: S.closed ? [[...at(mid, (w0 + w1) / 2), half + 4, (w1 - w0) / 2, ry, 1.5, 1]] : [] });
    const R = [b[0] - 500, b[1] - 500, b[2] + 500, b[3] + 500], land = o2 => T ? landMaterial(T, mask, { seed: id.charCodeAt(4) * 31 % 97, ...o2 }) : groundMat('#9a8559', ['#8a7648', '#ac9a6a', '#7b6b40', '#b8a878'], 10, id.charCodeAt(4));
    if (A.ground === 'hills') { gridGround(group, [b[0] - 300, b[1] - 300, b[2] + 300, b[3] + 300], 12, top, holes, land(T ? { cut: 12.5 } : {}), 10); // the hills' grid is coarse: beside the road a strip lies exactly where the wheels run, its far edge tucked under
      if (T) { const lm = land({ strip: true }); for (const E of [S, ...tar.ends]) for (const s of [-1, 1]) { const q = new THREE.Mesh(ribbonGeo({ S: E, gnd, cols: [-0.4, 1.4, WALL, 7.5, 11, 14, 15].map((u, i) => [s * (E.hw + u), i === 6 ? -0.5 : 0]) }), lm); q.receiveShadow = true; group.add(q); }
        for (const E of tar.ends.land || []) { const q = new THREE.Mesh(ribbonGeo({ S: E, gnd, cols: E.land.map(u => [u, -0.01]) }), lm); q.receiveShadow = true; group.add(q); } } }
    else flatGround(group, R, holes, land({}), 10); }
  // ---- start/finish: a chequered line, a gantry with five lights, the grid boxes
  const g0 = S.gates[0], ry0 = Math.atan2(g0[2], g0[3]), y0 = gnd(g0[0], g0[1]);
  const chk = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x, y, 16, 16); } });
  { const line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chk, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); line.position.set(g0[0], y0 + 0.08, g0[1]); line.rotation.y = ry0; group.add(line); // across the track
    // the finish line of a point-to-point course is its own
    if (!S.closed) { const gl = S.gates[S.gates.length - 1], l2 = line.clone(); l2.position.set(gl[0], gnd(gl[0], gl[1]) + 0.08, gl[1]); l2.rotation.y = Math.atan2(gl[2], gl[3]); group.add(l2); } }
  const gantry = new THREE.Group(); gantry.position.set(g0[0], y0, g0[1]); gantry.rotation.y = ry0; group.add(gantry);
  const steel = new THREE.MeshStandardMaterial({ color: 0x2c3138, metalness: 0.7, roughness: 0.4 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), steel); p.position.set(s * (hw + 2), 4, 0); p.castShadow = true; gantry.add(p); rectPoly(o[0] + g0[0] + g0[3] * s * (hw + 2), o[1] + g0[1] - g0[2] * s * (hw + 2), 0.5, 0.5, ry0, -5, 20); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 4.6, 1.4, 0.8), steel); beam.position.y = 7.8; gantry.add(beam);
  const banner = textSign(A.name.toUpperCase(), { w: hw * 2 + 2, h: 1.6, bg: '#0b0e15', fg: '#ff7a2f', px: 1024 }); banner.position.set(0, 9.3, 0); banner.rotation.y = Math.PI; gantry.add(banner);
  const lights = []; for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: 0x220000, toneMapped: false })); l.position.set((i - 2) * 1.2, 7.8, -0.41); l.rotation.y = Math.PI; gantry.add(l); lights.push(l); }
  { const marks = []; for (let i = 0; i < 8; i++) { const s = DEFS.gridSlot(id, i); marks.push({ x: s[0] + Math.sin(s[2]) * 2.6, y: gnd(s[0], s[1]) + 0.08, z: s[1] + Math.cos(s[2]) * 2.6, ry: s[2], sx: 2.6, sy: 1, sz: 0.25 }); }
    group.add(instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2efe8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), marks, { cast: false })); }
  // the next checkpoint: an arch over the track
  const arch = new THREE.Group(), archMat = new THREE.MeshBasicMaterial({ color: 0x3df2ff, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), archMat); p.position.set(s * (hw + 1), 3, 0); arch.add(p); }
  { const t = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2.5, 0.5, 0.5), archMat); t.position.y = 6; arch.add(t); }
  arch.visible = false; group.add(arch);

  // ---- grandstands with people: along the start straight (and the finish of the sprint), and on a couple of corners
  const stands = [], seats = [], roofs = [], frame = [], band = [], conc = new THREE.MeshStandardMaterial({ map: concreteTex([8, 1], '#8f897e'), roughness: 0.95 });
  function stand(i, s, len, rows = 7) { // at sample i, on side s (+1 right of travel), facing the track
    const [x, z] = side(i, s * (Math.max(tar.wallAt(i, -s), tar.wallAt(i - 5, -s), tar.wallAt(i + 5, -s)) + 6)), t = Tn(i % n), face = Math.atan2(-t[1] * s, t[0] * s), fx = Math.sin(face), fz = Math.cos(face); let y = -1e9, lo = 1e9; for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) for (const q of [0, rows * 0.85]) { const g = gnd(x + fz * len * k - fx * q, z - fx * len * k - fz * q); y = Math.max(y, g); lo = Math.min(lo, g); } const deep = y - lo + 0.3; // (on a slope it stands on a base down to the lowest corner)
    for (let r = 0; r < rows; r++) stands.push({ x: x - fx * (r * 0.85 + 0.42), y: y - deep, z: z - fz * (r * 0.85 + 0.42), ry: face, sx: len, sy: 0.5 + deep + r * 0.45, sz: 0.85 });
    roofs.push({ x: x - fx * rows * 0.43, y: y + 5.6 + rows * 0.45, z: z - fz * rows * 0.43, ry: face, sx: len + 1, sy: 0.3, sz: rows * 0.85 + 2 });
    { const at = (r, f) => [x + fz * r + fx * f, z - fx * r + fz * f], back = -rows * 0.85 - 0.15, top = y + 5.6 + rows * 0.45, nb = Math.max(2, Math.round(len / 9)); // what holds the roof up: columns behind the last row, a raking beam over each; a rail before the first row
      for (let k = 0; k <= nb; k++) { const r = (k / nb - 0.5) * (len - 0.6), [cx, cz] = at(r, back), lo2 = gnd(cx, cz) - 0.3, [mx, mz] = at(r, back / 2 + 0.3); frame.push({ x: cx, y: lo2, z: cz, ry: face, sx: 0.24, sy: top - lo2, sz: 0.3 }, { x: mx, y: top - 0.34, z: mz, ry: face, sx: 0.16, sy: 0.34, sz: rows * 0.85 + 1.4 }); }
      for (let k = 0; k <= Math.round(len / 2.4); k++) { const [cx, cz] = at((k / Math.round(len / 2.4) - 0.5) * (len - 0.2), -0.05); frame.push({ x: cx, y: y + 0.5, z: cz, ry: face, sx: 0.05, sy: 1.02, sz: 0.05 }); } for (const h of [0.55, 1.0]) { const [cx, cz] = at(0, -0.05); frame.push({ x: cx, y: y + 0.5 + h, z: cz, ry: face, sx: len, sy: 0.05, sz: 0.05 }); }
      for (let k = 0; k < Math.round(len / 10); k++) { const w = len / Math.round(len / 10), [cx, cz] = at(-len / 2 + (k + 0.5) * w, 0.03); band.push({ x: cx, y: y - Math.min(0.72, deep - 0.3) + 0.12 + (deep < 1 ? 0.3 : 0), z: cz, ry: face, sx: w, sy: deep < 1 ? 0.62 : 1.05, sz: 1 }); } }
    seats.push(...standSeats(x, z, len - 2, face, rows, { y0: y + 0.5, seed: i * 13 + s }).map(q => Object.assign(q, {})));
    rectPoly(o[0] + x - fx * rows * 0.43, o[1] + z - fz * rows * 0.43, len / 2 + 0.5, rows * 0.43 + 0.6, face, -10, 12);
    return [x, z];
  }
  const standAt = [], sideAway = i => (towardPad(i, 1) ? -1 : 1);
  const plan = id === 'race0' ? [[8, 70], [100, 40], [300, 40], [470, 40]] : id === 'race1' ? [[6, 60], [Math.floor(n * 0.45), 40], [n - 10, 60]] : [[10, 90], [Math.floor(n * 0.5), 90], [Math.floor(n * 0.27), 40]];
  for (const [i, len] of plan) standAt.push(stand(Math.min(n - 1, i), sideAway(i), len));
  const trackside = createTrackside({ id, S, o, hw, gnd, group, tar, mask, open: (i, s) => towardPad(((i % n) + n) % n, -s), stands: plan.map(([i, len]) => ({ i: Math.min(n - 1, i), side: -sideAway(i), len })), solid: (x0, z0, x1, z1, w, top) => wallPoly(o[0] + x0, o[1] + z0, o[0] + x1, o[1] + z1, w, -20, top) });
  group.add(instanced(baseBox(1, 1, 1), conc, stands)); group.add(instanced(baseBox(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2c3340, roughness: 0.6, metalness: 0.4 }), roofs));
  group.add(instanced(baseBox(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.55, metalness: 0.45 }), frame));
  group.add(instanced(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(1280, 134, (g, w, h) => { // the raceway's own cloth along the front, sun and dust in it
    g.fillStyle = '#e6dfcd'; g.fillRect(0, 0, w, h); g.fillStyle = '#8e2a22'; g.fillRect(0, 0, w, h * 0.1); g.fillRect(0, h * 0.9, w, h * 0.1); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { g.fillStyle = '#26241f'; g.fillRect(24 + i * 20, h * 0.1 + j * h * 0.2, 20, h * 0.2); } g.fillStyle = '#8e2a22'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `400 ${h * 0.56}px Anton, Impact, sans-serif`; g.fillText('KIRKHAM RACEWAY', w * 0.42, h * 0.52, w * 0.46); g.fillStyle = '#3b3a35'; g.font = `600 ${h * 0.27}px "Barlow Condensed", Arial Narrow, sans-serif`; g.fillText('POWAY, CALIFORNIA', w * 0.81, h * 0.52, w * 0.27);
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(120,96,64,.05)'); d.addColorStop(1, 'rgba(110,84,52,.42)'); g.fillStyle = d; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,70,48,${0.04 + 0.08 * ((i * 37) % 10) / 10})`; g.fillRect((i * 173) % w, 0, 2 + (i % 5) * 4, h); } }) }), band, { cast: false }));
  const crowd = createCrowd(seats, { seed: 41 + id.charCodeAt(4), parent: group });
  // the board, past the stand across from the pits, facing the grid; banners
  const screen = createScreen({ w: 16, h: 9, title: 'FASTEST TIMES', sub: `${A.name.toUpperCase()} · ${S.laps ? S.laps + ' LAPS' : 'POINT TO POINT'} · ALL-TIME`, accent: '#3df2ff' });
  { const st = screenStand(screen, 3); const e = 28, [x, z] = side(e, sideAway(e) * (hw + BAR_OFF + 10)); st.position.set(x, gnd(x, z), z); st.rotation.set(0, Math.atan2(-Tn(e)[0], -Tn(e)[1]), 0); /* faces back down the grid */ group.add(st); rectPoly(o[0] + x, o[1] + z, 6, 1.5, st.rotation.y, -5, 20); }
  const b2 = createScreen({ w: 12, h: 6.75, title: 'FASTEST TIMES', sub: A.name.toUpperCase(), accent: '#3df2ff' });
  { const st = screenStand(b2, 2.5); st.position.set(pad[0] - 28, 0, pad[1] + 52); st.rotation.y = Math.PI * 0.85; group.add(st); }
  fence(group, A, [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, z]) => [x, z]), true);

  // ---- asphalt lookup for the car physics (grid of samples)
  const cells = new Map(), CELL = 24, ck = (x, z) => Math.floor(x / CELL) * 100000 + Math.floor(z / CELL);
  const pts = []; for (const E of [S, ...tar.ends]) for (let i = 0; i < E.n; i++) pts.push([E.s[i * 2], E.s[i * 2 + 1], (E.hw + 1.2) ** 2]);
  pts.forEach((p, i) => { const k = ck(p[0], p[1]); (cells.get(k) || cells.set(k, []).get(k)).push(i); });
  function onRoad(x, z) {
    if (Math.abs(x - (pad[0] - 40)) < 110 && Math.abs(z - pad[1]) < 65) return true; // the paddock's concrete
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const i of cells.get((gx + a) * 100000 + gz + c) || []) { const p = pts[i]; if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < p[2]) return true; }
    return false;
  }

  ctx.scene.add(group);
  // ---- the rivals (rivals.js): real cars that race you
  const riv = createRivals({ id, S, o, gnd, api, line, car: B => ({ type: 'sports', tint: ctx.CAR_TINTS[B.c % ctx.CAR_TINTS.length], model: B.model || carOf(B.k, B.c) }) });
  // the race office, the pits, the television cameras
  const day = createRaceday({ id, S, o, api, riv }), pits = createPits({ id, S, o, gnd, group, riv, day }), tv = createTV({ S, o, gnd, riv, hw }); let order = null, liveT = 0, last = 0;
  // ---- what tyres leave: rubber where they slide on the asphalt (with smoke), ruts and dust where a car has gone off
  const rubber = createTracks(group, { max: 3200, life: 75, width: 0.11, color: 0x0b0b0c, opacity: 0.72 }), ruts = createTracks(group, { max: 1600, life: 45, width: 0.12, color: 0x4a3820, opacity: 0.5 });
  function tyres(dt) {
    const c = ctx.camera && ctx.camera.position, sm = ctx.smoke && ctx.smoke.emit ? ctx.smoke : null; rubber.update(t); ruts.update(t); if (!c) return; const V = riv.on ? riv.list.map(B => B.v) : [], me = ctx.player.inCar; if (me) V.push(me);
    for (const v of V) { if (!v || v.dead || v.air || !v.spec || (v.pos.x - c.x) ** 2 + (v.pos.z - c.z) ** 2 > 140 * 140) continue; const x = v.pos.x - o[0], z = v.pos.z - o[1], as = Math.hypot(v.vel.x, v.vel.y); if (as < 1.5) continue; const L = v.spec.L, W = v.spec.W, fx = Math.sin(v.rotY), fz = Math.cos(v.rotY), key = v._rk || (v._rk = 'r' + Math.random().toString(36).slice(2, 8)), paved = onRoad(x, z), k = v.skidK || 0, y = q => gnd(x + fx * q, z + fz * q);
      if (paved && v.skid && k > 0.12) { if (v.skid & 1) rubber.car(key, x, y(-L * 0.33) + 0.035, z, v.rotY, W, L); if (v.skid & 2) rubber.car(key + 'f', x + fx * L * 0.64, y(L * 0.31) + 0.035, z + fz * L * 0.64, v.rotY, W, L); }
      else if (!paved && as > 4) ruts.car(key + 'd', x, y(-L * 0.33) + 0.01, z, v.rotY, W, L);
      if (!sm) continue; const r = (Math.random() < 0.5 ? 1 : -1) * W * 0.42, ex = v.pos.x - fx * L * 0.33 + fz * r, ez = v.pos.z - fz * L * 0.33 - fx * r, ey = v.pos.y;
      if (paved && v.skid && k > 0.35 && Math.random() < dt * 26 * k) sm.emit(ex, ey + 0.25, ez, Math.random() - 0.5, 0.4 + Math.random() * 0.7, Math.random() - 0.5, 0.8, 1.7, 0.84, 0.84, 0.84, 2); // tyre smoke
      else if (!paved) kickDust(sm, ex, ey, ez, fx, fz, as, dt); // dust
    }
  }
  // ---- the race, as this game sees it
  let st = null, rows = null, run = null, t = 0, lastBeep = 0, finishedT = 0;
  const me = () => api.myId();
  const fmt = r => (r || []).map(x => ({ rank: x.rank, name: x.name, val: lapTime(x.score), sub: x.sub && S.laps ? 'lap ' + lapTime(x.sub) : '' }));
  function board(r) { rows = r; screen.draw(fmt(rows), '', api.myName()); b2.draw(fmt(rows), '', api.myName()); }
  function setLights(k, green) { lights.forEach((l, i) => l.material.color.set(green ? 0x22ff55 : i < k ? 0xff1a1a : 0x220000)); }
  const labels = (r, i) => ({ n: `${i + 1}. ${r[1]}`, v: r[4] ? lapTime(r[5]) : r[7] ? 'out' : S.laps ? `lap ${Math.min(st.race.laps || S.laps, r[2] + 1)}` : '', me: r[0] === me(), out: !!r[7] });
  function hud() {
    const now = api.now(), inQ = st && st.q && st.q.includes(me());
    if (run && !run.done) {
      const el = now - run.t0, pos = st && st.race && run.mode === 'race' ? st.race.n.findIndex(r => r[0] === me()) + 1 : 0;
      HUD.bar(A.name, run.mode === 'tt' ? 'Time trial' : `Race · P${pos || '-'} of ${st && st.race ? st.race.n.length : '-'}`, el < 0 ? '' : lapTime(el), '', day.status() || (S.laps) ? day.status() || `Lap <b>${Math.min(run.laps || S.laps, run.lap + 1)}/${run.laps || S.laps}</b>${run.last ? ' · last ' + lapTime(run.last) : ''}` : `Checkpoint <b>${run.gate}/${S.gates.length - 1}</b>`);
      if (st && st.race && run.mode === 'race') HUD.side('Positions', st.race.n.map(labels));
      else HUD.side('Fastest times', (rows || []).slice(0, 8).map(r => ({ n: `${r.rank}. ${r.name}`, v: lapTime(r.score), me: r.name === api.myName() })));
      return;
    }
    const cd = st && st.cd ? Math.max(0, st.cd - now) : 0, waiting = st && st.q ? st.q.length : 0, racing = st && st.race;
    HUD.bar(A.name, S.laps ? `${S.laps} laps · ${(S.len / 1000).toFixed(1)} km a lap` : `${(S.len / 1000).toFixed(1)} km point to point`, cd ? HUD.esc(Math.ceil(cd / 1000) + 's') : '', cd ? 'warn' : '',
      racing ? `Race on: <b>${racing.n.length}</b> cars` : inQ ? `In the queue (${waiting})${st.cb ? ': nobody else yet, so bots fill the grid' : cd ? ': lining up soon' : ': waiting for another driver'}` : waiting ? `<b>${waiting}</b> waiting to race: <b>C</b> to join` : '<b>E</b> for the race office');
    if (racing) HUD.side('Positions', racing.n.map(labels));
    else HUD.side('Fastest times', (rows || []).slice(0, 8).map(r => ({ n: `${r.rank}. ${r.name}`, v: lapTime(r.score), me: r.name === api.myName() })));
  }
  function hints() {
    if (run && !run.done) HUD.hint('<kbd>R</kbd> back to the last checkpoint · <kbd>T</kbd> restart (time trial) · <kbd>Backspace</kbd> give up · <kbd>K</kbd> leave');
    else if (day.open) HUD.hint('<kbd>&uarr;</kbd> <kbd>&darr;</kbd> choose · <kbd>&larr;</kbd> <kbd>&rarr;</kbd> change · <kbd>Enter</kbd> go · <kbd>E</kbd> close');
    else if (riv.on) HUD.hint(`<kbd>V</kbd> ${tv.on ? 'back to your car' : 'watch on the raceway\'s cameras'} · <kbd>E</kbd> race office · <kbd>K</kbd> leave`);
    else HUD.hint(`<kbd>E</kbd> race office · <kbd>T</kbd> time trial · <kbd>C</kbd> ${st && st.q && st.q.includes(me()) ? 'leave the queue' : 'race other players'} · <kbd>K</kbd> leave (or drive into the exit tunnel)`);
  }
  // the race on the boards while it runs, and the crowd with it: a place won in front of a stand, a car in the wall, the last lap
  function live(dt) {
    if (!riv.on || !st || !st.race) { if (order) { order = null; last = 0; board(rows); } return; }
    if ((liveT -= dt) > 0) return; liveT = 1; const O = riv.order(), F = O[0]; if (!F) return; const L = riv.L, laps = st.race.laps || S.laps, name = q => q.B ? q.B.name : q.u === 'me' ? api.myName() || 'You' : q.u, lap = S.closed ? Math.max(1, Math.min(laps, Math.floor(F.s / L) + 1)) : 0;
    const list = O.slice(0, 8).map((q, i) => ({ rank: i + 1, name: name(q), val: q.fin !== undefined ? 'home' : q.out ? 'out' : q.B && (q.B.pit === 'in' || q.B.pit === 'box' || q.B.pit === 'out') ? 'in the pits' : i ? '+' + ((F.s - q.s) / Math.max(12, q.sp || 12)).toFixed(1) : S.closed ? 'lap ' + lap : 'leads', sub: '' }));
    if (F.s > 0) { screen.draw(list, S.closed ? `LAP ${lap} OF ${laps}` : 'THE RACE', api.myName()); b2.draw(list, 'LIVE', api.myName()); }
    const now = O.map(q => q.u), at = q => { const p = q.B ? q.B.v.pos : q.q.v.pos; return standAt.reduce((m, [x, z]) => Math.min(m, Math.hypot(p.x - o[0] - x, p.z - o[1] - z)), 1e9); };
    if (order && F.s > 80) { for (let i = 0; i < Math.min(4, now.length); i++) if (order.indexOf(now[i]) > i && at(O[i]) < 170) { crowd.cheer(i ? 0.45 : 0.75, 2.2); CHEER.burst(i ? 0.3 : 0.55, Math.max(0, 1 - at(O[i]) / 400)); break; } }
    if (laps && lap === laps && last !== lap) { last = lap; crowd.cheer(0.8, 4); if (run && !run.done && run.mode === 'race') HUD.big('LAST LAP', '', 'small', 1.8); } order = now;
  }
  return {
    id, A, group, crowd, riv, day, pits, tv, tar, trackside, look: (x, z) => trackside.update(0.03, x, z), start: [pad[0] - 30, pad[1], -Math.PI / 2 + Math.PI], mapBg: id === 'race1' ? '#7f7650' : '#5c7440',
    spawn: () => arrival(A),
    onRoad,
    enter() { run = null; hints(); hud(); },
    leave() { run = null; arch.visible = false; CHEER.stop(); riv.clear(); day.leave(); pits.leave(); tv.on = false; if (st && st.q && st.q.includes(me())) api.act('quit'); },
    onState(s) { st = s; day.onState(s); if (s.race && s.race.b && s.race.t0 !== riv.t0) riv.start(s.race); if (!s.race) riv.end(20); if (run && run.mode === 'race' && !(s.race)) { /* the room closed the race: results come as an event */ } hud(); hints(); },
    onBoard(r) { board(r); hud(); },
    onPlace(e) {
      const at = [e.x - o[0], e.z - o[1], e.rot];
      if (e.start) { run = { mode: e.start, t0: e.t0, gate: 0, lap: 0, last: 0, done: false, laps: st && st.long && e.start === 'race' ? S.laps * DEFS.LONG : S.laps }; api.placeCar(at, 0, true, e.start === 'race' ? day.look() : null); api.hold(Math.max(0.2, (e.t0 - api.now()) / 1000)); HUD.clearBig(); hints(); }
      else if (e.hold) { api.placeCar(at, 0, false); }
      else api.placeCar(at, 0, !ctx.player.inCar || ctx.player.inCar.dead);
    },
    onEvent(e) {
      const mine = e.u === me(); day.event(e, run); pits.event(e, mine);
      if (e.k === 'gate' && mine && run) { run.gate = e.gate; run.lap = e.lap; ctx.tone && ctx.tone(1320, 0.05, 'square', 0.08); }
      else if (e.k === 'lap' && mine && run) { run.last = e.t; HUD.big(lapTime(e.t), `lap ${e.lap} of ${run.laps || S.laps}`, 'small', 2); }
      else if (e.k === 'dq' && mine) { run = null; arch.visible = false; HUD.big('OUT', e.why === 'jump start' ? 'Jump start' : e.why === 'too fast' ? 'That was faster than any car goes' : e.why, 'red small', 3); hints(); }
      else if (e.k === 'finish') {
        crowd.cheer(e.place === 1 || e.pb ? 1 : 0.6, 4.5); CHEER.burst(e.place === 1 ? 1 : 0.6, api.near(S.gates[S.closed ? 0 : S.gates.length - 1][0], S.gates[S.closed ? 0 : S.gates.length - 1][1], 500));
        if (mine) {
          if (run) run.done = true; finishedT = 6; arch.visible = false;
          HUD.big(lapTime(e.time), `${e.mode === 'race' ? `P${e.place} · ` : ''}${e.rank === 1 && e.pb ? 'NEW COURSE RECORD!' : e.pb ? 'personal best' : 'best ' + lapTime(e.best)}`, e.rank === 1 && e.pb ? 'gold' : 'go', 5);
          if (e.laps && e.laps.length > 1) HUD.results('Your laps', A.name, e.laps.map((l, i) => ({ n: `Lap ${i + 1}`, v: lapTime(l) })).concat([{ n: 'Total', v: lapTime(e.time) }]), 7);
          if (e.mode === 'tt') setTimeout(() => { run = null; hints(); hud(); }, 3000);
        } else api.notify(`<b>${HUD.who(e.n)}</b> finished${e.place ? ' P' + e.place : ''} in ${lapTime(e.time)}${e.rank === 1 && e.pb ? ': a new record!' : ''}`);
      } else if (e.k === 'race') api.notify(`Race on ${A.name}: ${e.n.map(HUD.who).join(', ')}. Lights out in a few seconds.`, 'green', 4000);
      else if (e.k === 'results') {
        HUD.results('Race results', A.name, e.rows.map((r, i) => ({ n: `${r[4] ? r[6] : '-'}. ${r[1]}`, v: r[4] ? lapTime(r[5]) : r[7] === 'left' ? 'left' : 'did not finish' })), 9);
        if (run && run.mode === 'race') { run = null; hints(); }
      }
      hud();
    },
    key(code) {
      const v = ctx.player.inCar;
      if (day.key(code, run)) { hints(); return true; }
      if (code === 'KeyV' && riv.on && !(run && !run.done)) { tv.on = !tv.on; hints(); return true; }
      if (code === 'KeyT') { api.act('tt'); return true; }
      if (code === 'KeyC' && (v || !run)) { api.act(st && st.q && st.q.includes(me()) ? 'quit' : 'join'); return true; }
      if (code === 'KeyR') { if (run && !run.done) api.act('reset'); else api.placeCar(this.start, 0, true); return true; }
      if (code === 'Backspace' && run) { api.act('quit'); run = null; arch.visible = false; hints(); hud(); return true; }
      return false;
    },
    respawn() { if (run && !run.done) api.act('reset'); else api.placeCar(this.start, 0, true); },
    update(dt) {
      t += dt; crowd.update(dt); HUD.update(dt); { const v = ctx.player.inCar; if (riv.on) riv.track('me', v && !v.dead ? v : null); riv.update(dt); } day.update(dt, run); pits.update(dt, run, st); { const c = ctx.camera && ctx.camera.position; if (c) { trackside.update(dt, c.x - o[0], c.z - o[1]); paddock.update(c.x - o[0], c.z - o[1]); } }
      if (riv.on && !order && day.watching && !(run && !run.done) && !tv.on) { tv.on = true; hints(); } if (tv.on && (!riv.on || run && !run.done)) { tv.on = false; hints(); } if (tv.on) { api.hold(0.2); tv.update(dt); }
      live(dt); tyres(dt);
      const now = api.now();
      if (run && !run.done) {
        const left = run.t0 - now;
        if (left > 0) { // five red lights come on over the last 3 s, then all out: go
          setLights(left < 3000 ? Math.min(5, Math.ceil((3000 - left) / 600)) : 0, false);
          const sec = Math.ceil(left / 1000); if (sec <= 3 && sec !== lastBeep) { lastBeep = sec; HUD.big(String(sec), run.mode === 'tt' ? 'Time trial' : 'Race', 'red', 1); ctx.tone && ctx.tone(660, 0.18, 'sine', 0.2); }
        }
        else if (lastBeep) { lastBeep = 0; setLights(0, true); HUD.big('GO!', '', 'go', 1.2); ctx.tone && ctx.tone(1320, 0.4, 'sine', 0.25); crowd.cheer(0.7, 2.5); }
        const gi = run.gate % S.gates.length, G = S.gates[gi]; arch.visible = true; arch.position.set(G[0], gnd(G[0], G[1]), G[1]); arch.rotation.y = Math.atan2(G[2], G[3]);
        archMat.opacity = 0.4 + 0.2 * Math.sin(t * 6);
      } else { if (!lastBeep) setLights(0, false); arch.visible = false; }
      if (finishedT > 0) finishedT -= dt;
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) hud();
      let nd = 1e9; const f = ctx.focusPos(); for (const [x, z] of standAt) nd = Math.min(nd, Math.hypot(f.x - o[0] - x, f.z - o[1] - z)); CHEER.near(nd, 1); CHEER.update(dt);
    },
    drawMap(g, mpp) {
      g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#d9d4c9'; g.lineWidth = (hw + 3) * 2; g.beginPath();
      for (let i = 0; i < N; i++) { const [x, z] = P(i % n); i ? g.lineTo(x, z) : g.moveTo(x, z); } g.stroke();
      g.strokeStyle = '#3b3d40'; g.lineWidth = hw * 2; g.stroke();
      g.fillStyle = '#a29d93'; g.fillRect(pad[0] - 150, pad[1] - 65, 220, 130);
      if (run && !run.done) { const G = S.gates[run.gate % S.gates.length]; g.fillStyle = '#3df2ff'; g.beginPath(); g.arc(G[0], G[1], 8 * mpp, 0, Math.PI * 2); g.fill(); }
      const G0 = S.gates[0]; g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(G0[0], G0[1], 5 * mpp, 0, Math.PI * 2); g.fill();
    },
  };
}
