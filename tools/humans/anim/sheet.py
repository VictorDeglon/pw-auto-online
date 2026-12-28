"""Contact sheets of finished movements: sheets(BODY.glb, {name: Made}, DIR, n=12)."""
from draw import *
import cv2, rig
from mocap import to_q
def world(B, c, f, P=None):
    M = B.rest.copy(); P = c.P if P is None else P; i = int(f) % len(c); nm = [('' if n.startswith(('Left', 'Right', 'Eye')) else 'Bip01_') + n for n in c.man.names]
    for k, n in enumerate(nm): q = B.at[n]; M[q, :3, :3] = c.R[i, k]; M[q, :3, 3] = P[i, k]
    L = to_q(np.concatenate([c.R[i, :1], np.swapaxes(c.R[i, c.man.par[1:]], -1, -2) @ c.R[i, 1:]])); H = rig.help_turns({n: L[k] for k, n in enumerate(nm)}, B.axes)
    for n, h in H.items(): j = B.at[n]; A = np.eye(4); A[:3, :3] = quat(h); A[:3, 3] = B.local[j][0]; M[j] = M[B.par[j]] @ A
    return M
def sheets(body, done, folder, n=12, size=(190, 270), views=((4.8, .25, .6), (1.2, .25, 4.8))):
    import os; os.makedirs(folder, exist_ok=True); B = Body(body); s = Stage(*size, 2); names = list(done)
    for g in range(0, len(names), 6):
        rows = []
        for name in names[g:g + 6]:
            c = done[name].clip; P = c.P
            for e in views:
                R = []
                for f in np.linspace(0, len(c) - 1, n): M = world(B, c, f, P); at = np.array([0, 1.0, 0]); R.append(s.shoot([(B, M)], at + e, at, 27)); cv2.putText(R[-1], '%.2f' % (f / c.hz), (4, size[1] - 6), 0, .4, (20, 20, 20), 1, cv2.LINE_AA)
                r = np.hstack(R); cv2.putText(r, name, (4, 18), 0, .55, (255, 255, 255), 1, cv2.LINE_AA); rows.append(r)
        save(os.path.join(folder, f'{g // 6:02d}.jpg'), np.vstack(rows), 84)
