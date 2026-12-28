// A hand closed round what it holds. The game's own holds put the wrist in the right place and leave the fingers as the clip has them, open; seen from a step away that shows.
//   const h = handOf(THREE, bone)       bone: the hand's (Rocketbox and Mixamo names are both known); null: no fingers to move
//   h.hold(gun, how, at)                after the arm has been placed: turns the hand and sets every finger. gun: what is held, +z its muzzle, +x its left, the grip at its origin (src/guns/models.js)
//                                       how: 'grip' (the shooting hand), 'cup' (the other one round it), 'under' (the other one under a long gun's fore-end; at: [z, y] there), 'loose' (a gun turning on a finger)
//   h.wrist(gun, how, at, out)          where the wrist has to be for that, in the world: for the arm to reach to first
//   h.bones                             all it turns, the hand too: what a caller puts back before the next frame (a clip that holds a bone still doesn't write it again)
// All directions below are the gun's: left, up, toward the muzzle. palm: from the wrist to the middle knuckle; row: from the little finger's knuckle to the first one's;
// then a direction for each joint of a finger, from the knuckle out: first is the trigger finger.
const HOW = {
  grip: { wrist: [-0.013, -0.036, -0.068], palm: [-0.15, -0.02, 1], row: [0, 0.965, 0.262], first: [[0.1, -0.04, 1], [0.42, -0.06, 0.9], [0.7, -0.06, 0.7]], rest: [[0.82, 0, 0.42], [0.5, 0, -0.86], [-0.3, 0, -0.95]], thumb: [[0.72, 0.3, 0.55], [0.3, 0.12, 0.95], [0.12, 0, 1]] },
  loose: { wrist: [-0.013, -0.036, -0.068], palm: [-0.15, -0.02, 1], row: [0, 0.965, 0.262], first: [[0.1, -0.04, 1], [0.42, -0.06, 0.9], [0.9, -0.06, 0.3]], rest: [[0.35, -0.2, 0.9], [0.6, -0.2, 0.75], [0.8, -0.2, 0.5]], thumb: [[0.6, 0.6, 0.5], [0.3, 0.6, 0.7], [0.2, 0.5, 0.8]] },
  cup: { wrist: [0.040, -0.052, -0.050], palm: [0.02, -0.06, 1], row: [0, 0.965, 0.262], first: [[-0.7, 0, 0.7], [-0.92, 0, -0.3], [-0.5, 0, -0.85]], rest: [[-0.7, 0, 0.7], [-0.92, 0, -0.3], [-0.5, 0, -0.85]], thumb: [[-0.35, 0.45, 0.8], [-0.1, 0.12, 1], [0, 0, 1]] },
  under: { wrist: [0.054, -0.040, -0.030], palm: [-0.9, 0.12, 0.34], row: [0.22, 0, 1], first: [[-0.4, 0.9, 0.12], [0.5, 0.86, 0.05], [0.9, 0.4, 0]], rest: [[-0.4, 0.9, 0.06], [0.5, 0.86, 0], [0.9, 0.4, 0]], thumb: [[0.2, 0.75, 0.6], [-0.12, 0.85, 0.5], [-0.3, 0.75, 0.55]] },
};
export function handOf(THREE, bone) {
  if (!bone) return null; const V = THREE.Vector3, find = r => bone.children.find(c => c.isBone && r.test(c.name)), chain = b => { const L = []; for (; b && L.length < 3; b = b.children.find(c => c.isBone)) L.push(b); return L; };
  const T = chain(find(/Thumb1|Finger0$/)), F = [/Index1|Finger1$/, /Middle1|Finger2$/, /Ring1|Finger3$/, /Pinky1|Finger4$/].map(r => chain(find(r))).filter(c => c.length); if (F.length < 2) return null;
  const along = L => L.map((b, i) => (L[i + 1] || b).position.clone().normalize()), fA = F.map(along), tA = along(T), mid = F[1][0], last = F[F.length - 1][0]; // which way each bone runs, in its own space
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), a = new V(), b = new V(), x = new V(), y = new V(), z = new V(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  const put = (o, w) => { o.parent.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(w)); o.updateMatrixWorld(true); }; // a bone's turn in the world
  const point = (o, axis, d) => { o.getWorldQuaternion(q2); q.setFromUnitVectors(a.copy(axis).applyQuaternion(q2).normalize(), d); put(o, q.multiply(q2)); };
  const basis = (M, f, r) => { z.copy(f).normalize(); y.copy(r).addScaledVector(z, -r.dot(z)).normalize(); x.crossVectors(y, z); return M.makeBasis(x, y, z); };
  const dir = (g, v, o) => o.set(...v).normalize().applyQuaternion(g), gq = new THREE.Quaternion(), d = new V(), e = new V();
  return {
    bones: [bone, ...T, ...F.flat()],
    wrist: (gun, how, at, out) => { const w = HOW[how].wrist; return gun.localToWorld(out.set(w[0], w[1] + (at ? at[1] : 0), w[2] + (at ? at[0] : 0))); },
    hold(gun, how) {
      const H = HOW[how]; gun.getWorldQuaternion(gq); bone.updateMatrixWorld(true);
      bone.getWorldPosition(b); basis(m, mid.getWorldPosition(d).sub(b), F[0][0].getWorldPosition(e).sub(last.getWorldPosition(a))); // as the hand lies now, and as it should
      basis(m2, dir(gq, H.palm, d), dir(gq, H.row, e)); q.setFromRotationMatrix(m2.multiply(m.transpose())); bone.getWorldQuaternion(q2); put(bone, q.multiply(q2));
      F.forEach((L, i) => L.forEach((o, j) => point(o, fA[i][j], dir(gq, (i ? H.rest : H.first)[j], d)))); T.forEach((o, j) => point(o, tA[j], dir(gq, H.thumb[j], d)));
    },
  };
}
