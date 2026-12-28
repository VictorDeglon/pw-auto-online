// The helper joints of a person built by tools/humans/people (rig.py lists them): where a limb bends, a joint halfway through the bend
// keeps it round, and a limb's twist is spread along it instead of all being at the cuff. The skeleton's own joints are posed by clips
// and by hand as before; these follow whatever they were last set to, just before the skin reads them.
//   joints(root)   once per body (a clone too); true if it has such joints
import * as THREE from 'three';
const half = (o, x, y, z, w) => { if (w < 0) { x = -x; y = -y; z = -z; w = -w; } w += 1; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o._x = x * l; o._y = y * l; o._z = z * l; o._w = w * l; };
const S = { x: 0, y: 0, z: 0, w: 1, a: 0 }; // a turn without its twist about an axis, and that twist's angle
function split(q, a) { let t = 2 * Math.atan2(q._x * a.x + q._y * a.y + q._z * a.z, q._w); if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI; const s = -Math.sin(t / 2), w = Math.cos(t / 2), x = a.x * s, y = a.y * s, z = a.z * s; S.x = q._w * x + q._x * w + q._y * z - q._z * y; S.y = q._w * y - q._x * z + q._y * w + q._z * x; S.z = q._w * z + q._x * y - q._y * x + q._z * w; S.w = q._w * w - q._x * x - q._y * y - q._z * z; S.a = t; }
const twist = (o, x, y, z, w, a, t) => { const s = Math.sin(t / 2), c = Math.cos(t / 2), X = a.x * s, Y = a.y * s, Z = a.z * s; o._x = w * X + x * c + y * Z - z * Y; o._y = w * Y - x * Z + y * c + z * X; o._z = w * Z + x * Y - y * X + z * c; o._w = w * c - x * X - y * Y - z * Z; };
export function joints(root) {
  const n = k => root.getObjectByName(k), pel = n('Bip01_Pelvis'); if (!pel || !n('Bip01_L_Up0')) return false;
  const sides = ['L', 'R'].map(s => { const b = {}; for (const k of ['UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Sh', 'Up0', 'Up1', 'El', 'Fo0', 'Fo1', 'Fo2', 'Wr', 'Hi', 'Th0', 'Th1', 'Kn', 'An']) b[k] = n(`Bip01_${s}_${k}`); b.au = b.Forearm.position.clone().normalize(); b.af = b.Hand.position.clone().normalize(); b.at = b.Calf.position.clone().normalize(); return b; });
  const was = pel.updateMatrixWorld;
  pel.updateMatrixWorld = function (force) {
    for (const b of sides) {
      split(b.UpperArm.quaternion, b.au); half(b.Sh.quaternion, S.x, S.y, S.z, S.w); twist(b.Up0.quaternion, S.x, S.y, S.z, S.w, b.au, 0); twist(b.Up1.quaternion, S.x, S.y, S.z, S.w, b.au, S.a / 2);
      split(b.Thigh.quaternion, b.at); half(b.Hi.quaternion, S.x, S.y, S.z, S.w); twist(b.Th0.quaternion, S.x, S.y, S.z, S.w, b.at, 0); twist(b.Th1.quaternion, S.x, S.y, S.z, S.w, b.at, S.a / 2);
      split(b.Hand.quaternion, b.af); const th = S.a, H = b.Wr.quaternion; half(H, S.x, S.y, S.z, S.w); twist(H, H._x, H._y, H._z, H._w, b.af, th);
      split(b.Forearm.quaternion, b.af); const t = S.a + th; half(b.El.quaternion, S.x, S.y, S.z, S.w); twist(b.Fo0.quaternion, S.x, S.y, S.z, S.w, b.af, 0); twist(b.Fo1.quaternion, S.x, S.y, S.z, S.w, b.af, t / 2); twist(b.Fo2.quaternion, S.x, S.y, S.z, S.w, b.af, t);
      let q = b.Calf.quaternion; half(b.Kn.quaternion, q._x, q._y, q._z, q._w); q = b.Foot.quaternion; half(b.An.quaternion, q._x, q._y, q._z, q._w);
    }
    was.call(this, true);
  };
  return true;
}
