// People in the hide and seek streets: the game's own, a few of them, where you are. The plaza's crowd are simple figures from a way off; the ones you come close to step out of it as real people,
// and somebody walks the sidewalks of the blocks round you. They are only on your screen, harm nobody and can't be harmed.
//   const P = createFolk({ o, streets, kinds, blockCenter, seats, crowd })      seats: the plaza's people, crowd: what createCrowd made of them
//   P.update(dt)   P.leave() everybody goes home
import { ctx } from '../../ctx.js';
import { DEFS } from '../defs.js';
import { rng } from '../kit.js';

const LINE = DEFS.HS.hw + 2.9, IN = 24, OUT = 34; // m from a street's middle that people walk; how near they are real, how far they stop being
export function createFolk({ o, streets, kinds, blockCenter, seats, crowd }) {
  const R = rng(515), folk = new Map(), lite = () => { const U = ctx.NATURE && ctx.NATURE.U; return !!(U && U.uSamples && !U.uSamples.value); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), half = DEFS.HS.pitch / 2 - LINE;
  // which figure of the crowd each seat is (crowd.js groups them by 60 m of ground)
  const by = new Map(); seats.forEach((s, i) => { const k = s.s ?? Math.floor(s.x / 60) + ',' + Math.floor(s.z / 60); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }); const at = []; [...by.values()].forEach((L, g) => L.forEach((i, j) => { at[i] = [g, j]; }));
  const was = new Map(), show = (i, on) => { const S = crowd.stands[at[i][0]], M = S && S.mesh.instanceMatrix, k = at[i][1] * 16; if (!M) return; if (!on && !was.has(i)) { was.set(i, M.array.slice(k, k + 12)); M.array.fill(0, k, k + 12); } else if (on && was.has(i)) { M.array.set(was.get(i), k); was.delete(i); } else return; M.needsUpdate = true; };
  const any = L => L[(R() * L.length) | 0], SKIN = ['#f1c9a5', '#c68863', '#8d5a3b', '#e0ac85'], clothes = i => { const t = i >= 0 && crowd.stands[at[i][0]], hex = (k, d) => { const A = t && t.at[k] && t.at[k].array, j = i >= 0 ? at[i][1] * 3 : 0; return A ? '#' + new ctx.THREE.Color(A[j], A[j + 1], A[j + 2]).getHexString() : any(d); }; return { shirt: hex('iShirt', ['#2f4f7f', '#f1efe8', '#8b9096', '#6d2333', '#3b4654', '#c9c2b2', '#232428', '#767f6b']), pants: hex('iPants', ['#2b2f36', '#3a4a63', '#5b5348', '#26282c']), skin: hex('iSkin', SKIN), hair: hex('iHair', ['#1d1713', '#3b2618', '#6b4a2b', '#8a8580']) }; }; // (whoever steps out of the crowd keeps their clothes)
  function person(key, x, z, ry, work, more, wear) { if (!ctx.Ped || !ctx.buildRig) return null; let p; try { p = new ctx.Ped(o[0] + x, o[1] + z, { look: { kind: 'civ', ...wear } }); } catch (e) { return null; } Object.assign(p, { keep: true, money: 0, state: 'ai', agent: null, ai: work, invuln: true, personality: 'normal', reported: true, rotY: ry, speed: 0 }, more); folk.set(key, p); return p; }
  const send = key => { const p = folk.get(key); if (!p) return; folk.delete(key); p.keep = false; if (p.remove) p.remove(); };
  // on the plaza: they stand about, look round, turn to who comes near
  const idle = (p, dt) => { p.speed = 0; if ((p.turnT -= dt) <= 0) { p.turnT = 3 + Math.random() * 7; p.want = p.face + (Math.random() - 0.5) * 1.8; } p.rotY += wrap(p.want - p.rotY) * Math.min(1, dt * 2.5); p.pos.y = ctx.heightAt(p.pos.x, p.pos.z); };
  // on the sidewalks: round the block, a corner at a time
  const corner = (c, i) => [c[0] + (i === 1 || i === 2 ? half : -half), c[1] + (i > 1 ? half : -half)];
  const walk = (p, dt) => { const [tx, tz] = corner(p.block, p.next), X = o[0] + tx, Z = o[1] + tz, d = Math.hypot(X - p.pos.x, Z - p.pos.z); if (d < 1.2) { p.next = (p.next + p.dir + 4) % 4; return; } const a = Math.atan2(X - p.pos.x, Z - p.pos.z); p.rotY += wrap(a - p.rotY) * Math.min(1, dt * 6); p.pos.x += Math.sin(a) * p.pace * dt; p.pos.z += Math.cos(a) * p.pace * dt; p.speed = p.pace; p.pos.y = ctx.heightAt(p.pos.x, p.pos.z); };
  let look = 0; return {
    folk, get real() { return folk.size; },
    update(dt) {
      if ((look -= dt) > 0) return; look = 0.5; const f = ctx.focusPos(), x = f.x - o[0], z = f.z - o[1], most = lite() ? 4 : 12, walkers = lite() ? 2 : 6; if (Math.abs(x) > 700 || Math.abs(z) > 700) return this.leave();
      for (const [k, p] of folk) { const d = Math.hypot(p.pos.x - f.x, p.pos.z - f.z); if (p.removed || d > (k[0] === 'w' ? 105 : OUT)) { send(k); if (k[0] === 'p') show(+k.slice(1), true); } }
      let n = 0, w = 0; for (const k of folk.keys()) k[0] === 'w' ? w++ : n++;
      // who counts as near: the ones you look at before the ones behind you (with the nine nearest alone real, all nine could stand at your back and the simple figures ten metres ahead)
      const eye = ctx.camera && ctx.camera.matrixWorld.elements, ex = eye ? -eye[8] : 0, ez = eye ? -eye[10] : 0, el = Math.hypot(ex, ez) || 1, far = (X, Z) => { const dx = X - x, dz = Z - z, d = Math.hypot(dx, dz); return d * (1.45 - 0.55 * (dx * ex + dz * ez) / (el * (d || 1))); };
      let best = -1, bd = IN; seats.forEach((s, i) => { if (folk.has('p' + i) || Math.hypot(s.x - x, s.z - z) > IN) return; const d = far(s.x, s.z); if (d < bd) { bd = d; best = i; } });
      if (best >= 0 && n >= most) { let worst = null, wd = bd * 1.5; for (const [k, p] of folk) if (k[0] === 'p') { const d = far(p.pos.x - o[0], p.pos.z - o[1]), b = (p.pos.x - o[0] - x) * ex + (p.pos.z - o[1] - z) * ez; if (d > wd && b < 0) { wd = d; worst = k; } } if (worst) { send(worst); show(+worst.slice(1), true); n--; } } // (one behind you goes back into the crowd for one ahead)
      if (best >= 0 && n < most) { const s = seats[best]; if (person('p' + best, s.x, s.z, s.ry, idle, { face: s.ry, want: s.ry, turnT: Math.random() * 5 }, clothes(best))) show(best, false); } // (one at a time: nobody notices the change)
      if (w < walkers) { const bx = Math.round((x - blockCenter(0)) / DEFS.HS.pitch) + ((R() * 3) | 0) - 1, bz = Math.round((z - blockCenter(0)) / DEFS.HS.pitch) + ((R() * 3) | 0) - 1; if (bx >= 0 && bz >= 0 && bx < streets.length - 1 && bz < streets.length - 1) { const c = [blockCenter(bx), blockCenter(bz)], i = (R() * 4) | 0, dir = R() < 0.5 ? 1 : -1, A = corner(c, i), B = corner(c, (i + dir + 4) % 4), t = R(), px = A[0] + (B[0] - A[0]) * t, pz = A[1] + (B[1] - A[1]) * t, d = Math.hypot(px - x, pz - z); if (d > 42 && d < 95) { let k = 0; while (folk.has('w' + k)) k++; person('w' + k, px, pz, Math.atan2(B[0] - A[0], B[1] - A[1]), walk, { block: c, next: (i + dir + 4) % 4, dir, pace: 1.15 + R() * 0.45 }, clothes(-1)); } } } // (somebody new comes from a way off, never beside you)
    },
    leave() { for (const k of [...folk.keys()]) { send(k); if (k[0] === 'p') show(+k.slice(1), true); } },
  };
}
