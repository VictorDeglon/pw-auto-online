// Vaulting and climbing: Space facing a wall, a fence, a bench or a ledge. Shared by the game (index.html
// updatePlayer) and the animation lab (tools/anim-lab.html), which each say what's in front of the player (ob below).
//   - knee to chest high and thin (a fence, a low wall, a bench), with lower ground beyond: vault it, a hand on the top
//   - up to chest high but deep (a planter, a step of terrace, a car's roof is not this: cars aren't walls): mantle onto it
//   - higher, to a jump and an arm's reach (2.35 m): climb it, hands on the top, then a knee, then up
// ob: { d: metres to its face along the way you face, top: its top (world y), depth: metres through it, far: the ground
// just beyond it (world y) or null, walk: whether its top is somewhere to stand (a terrace's retaining wall, a planter;
// not a fence or a house's wall: those you go over, or not at all) }. A move that ends over lower ground (over a wall)
// leaves the body at the top's height: the caller lets it drop.
export const CLIMB = { up: 0.55, vault: 1.3, climb: 2.35, reach: 1.1, thin: 1.2 };
const ease = u => u * u * (3 - 2 * u);
// the clips each move plays (src/humans.js playOnce) and the parts of them: the best the rig has
export function climbClip(kind, has) {
  if (kind === 'vault') return has('vault') ? ['vault', {}] : ['runjump', { from: 0.6, speed: 1.15, out: 0.2 }];
  if (kind === 'mantle') return has('mantle') ? ['mantle', {}] : ['jump', { from: 0.35, to: 0.9, speed: 1.35, out: 0.2 }];
  return has('ledgeclimb') ? ['ledgeclimb', {}] : ['climb', { from: 0, to: 0.75, speed: 1.7, out: 0.2 }];
}
// b: { pos: {x, z}, rotY }; feet: the feet's height now. Starts b.climb and returns its kind, or null (nothing to climb)
// own: what a person's own clips say of themselves (src/people/hero.js facts): which one, how far along it and up it he is at each moment (way), when his hands hold on
export function startClimb(b, ob, feet, own = null, v = 0) {
  if (!ob) return null; const h = ob.top - feet;
  if (h < CLIMB.up || h > CLIMB.climb || ob.d > CLIMB.reach || ob.d < -0.05) return null;
  const fx = Math.sin(b.rotY), fz = Math.cos(b.rotY), at = (d, y) => ({ x: b.pos.x + fx * d, z: b.pos.z + fz * d, y });
  const A = { x: b.pos.x, z: b.pos.z, y: feet };
  const thin = ob.depth <= CLIMB.thin, beyond = ob.far != null && ob.far < ob.top - 0.3 && ob.top - ob.far < 3.5;
  if (h <= CLIMB.vault && thin && beyond) { // over it in one go
    const d = ob.d + ob.depth + 0.95;
    b.climb = { kind: 'vault', t: 0, T: 0.5 + h * 0.18, A, B: at(d, ob.far), peak: ob.top + 0.28, over: [ob.d / d, (ob.d + ob.depth) / d] };
  } else if (ob.walk !== false || (thin && beyond && ob.depth < 0.6)) { // up its face, then onto the top (or across a wall's top, to drop down beyond)
    const kind = h > CLIMB.vault ? 'climb' : 'mantle', onto = ob.walk !== false;
    b.climb = { kind, t: 0, T: kind === 'climb' ? 0.95 + h * 0.3 : 0.6 + h * 0.2, A, F: at(Math.max(0, ob.d - 0.32), feet), B: at(onto ? ob.d + Math.min(0.55, Math.max(0.3, ob.depth * 0.5)) : ob.d + ob.depth + 0.3, ob.top), split: kind === 'climb' ? 0.62 : 0.5 };
  } else return null; // a building's wall: nothing up there
  const c = b.climb, k = own && (c.kind === 'vault' ? own.hop && h < 0.8 && v > 2.6 ? 'hop' : 'vault' : c.kind), f = k && own[k];
  if (f && f.way) { const d = c.kind === 'vault' ? ob.d + ob.depth / 2 : ob.d + 0.1; c.k = k; c.way = f.way; c.rate = c.kind === 'vault' ? 1.12 : 1.06; c.T = f.s / c.rate; c.top = ob.top; c.hands = f.hand || null; c.grip = at(d, ob.top); c.t = 0;
    // the thing isn't where it was when the clip was made: what's too much or too little of the way to it is made up on the way there, and beyond it he goes at the clip's own pace
    c.go = f.go; c.f = [fx, fz]; if (c.kind === 'vault') { c.over = f.over; c.near = d / f.over; c.B = at(d + f.go - f.over, ob.far); if (ob.depth > 0.7) { c.B = at(ob.d + ob.depth + 0.8, ob.far); c.far = (ob.d + ob.depth + 0.8 - d) / (f.go - f.over); } } else { c.more = ob.d - f.wall; const to = ob.d - f.wall + f.go; c.B = at(ob.walk !== false ? to : ob.d + ob.depth + 0.3, ob.top); c.last = (ob.walk !== false ? to : ob.d + ob.depth + 0.3) - c.more - f.go; }
  }
  return b.climb.kind;
}
// advances it; returns the feet's position { x, y, z } and done
const _o = { x: 0, y: 0, z: 0, done: false };
export function stepClimb(b, dt) {
  const c = b.climb; c.t += dt; const u = Math.min(1, c.t / c.T); _o.done = u >= 1;
  if (c.way) { // as the clip goes: [how far along, how much of the height], thirty times a second
    const W = c.way, i = Math.min(W.length - 1.001, u * (W.length - 1)), n = Math.floor(i), f = i - n, s = W[n][0] + (W[n + 1][0] - W[n][0]) * f, y = W[n][1] + (W[n + 1][1] - W[n][1]) * f, up = c.top - c.A.y;
    const g = s * c.go, z = c.kind === 'vault' ? g < c.over ? g * c.near : c.over * c.near + (g - c.over) * (c.far || 1) : g + c.more * ease(Math.min(1, u * c.T * c.rate / 0.3)) + c.last * ease(Math.max(0, u * 2.5 - 1.5));
    _o.x = c.A.x + c.f[0] * z; _o.z = c.A.z + c.f[1] * z; _o.y = c.A.y + y * up + (c.kind === 'vault' ? (c.B.y - c.A.y) * ease(s) : 0);
  } else if (c.kind === 'vault') { // across at an even pace, the feet on an arc that clears the top where it passes over it
    const s = u, m = (c.over[0] + c.over[1]) / 2, lift = c.peak - Math.max(c.A.y, c.B.y), w = Math.max(m, 1 - m);
    _o.x = c.A.x + (c.B.x - c.A.x) * s; _o.z = c.A.z + (c.B.z - c.A.z) * s;
    _o.y = c.A.y + (c.B.y - c.A.y) * ease(s) + lift * Math.max(0, 1 - ((s - m) / w) ** 2);
  } else if (u < c.split) { // up its face: a jump to the top, then pulling up
    const v = ease(u / c.split); _o.x = c.A.x + (c.F.x - c.A.x) * Math.min(1, v * 2); _o.z = c.A.z + (c.F.z - c.A.z) * Math.min(1, v * 2); _o.y = c.A.y + (c.B.y - 0.05 - c.A.y) * v;
  } else { // a knee on the top, and stand
    const v = ease((u - c.split) / (1 - c.split)); _o.x = c.F.x + (c.B.x - c.F.x) * v; _o.z = c.F.z + (c.B.z - c.F.z) * v; _o.y = c.B.y - 0.05 + 0.05 * v;
  }
  if (_o.done) { _o.x = c.B.x; _o.z = c.B.z; _o.y = c.B.y; b.climb = null; }
  return _o;
}
// what's in front: the first of a set of 2-D footprints a ray from (x, z) along (dx, dz) enters within maxD, with how
// deep it is along the ray. polys: iterable of { p: flat [x0, z0, ...], top, base }; feet: skip ones whose base is above
// them (an awning, a raised box); topAt(P, x, z): how high one stands there. Returns { d, depth, top } or null
export function rayFoot(x, z, dx, dz, maxD, polys, feet, topAt = P => P.top) {
  let best = null;
  for (const P of polys) {
    if (P.dead || P.base > feet + 0.4) continue; const p = P.p, n = p.length / 2; let tin = Infinity, tout = -Infinity, hits = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = p[j * 2], az = p[j * 2 + 1], ex = p[i * 2] - ax, ez = p[i * 2 + 1] - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / den, s = ((ax - x) * dz - (az - z) * dx) / den; if (s < 0 || s > 1 || t < 0) continue;
      hits++; if (t < tin) tin = t; if (t > tout) tout = t;
    }
    if (!hits || tin > maxD) continue; const depth = hits >= 2 ? tout - tin : 0.3, top = topAt(P, x + dx * tin, z + dz * tin); if (top < feet) continue; // (the low end of a wall that steps down the hill)
    if (!best || tin < best.d) best = { d: tin, depth, top };
  }
  return best;
}
