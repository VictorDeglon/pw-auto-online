#!/usr/bin/env python3
"""A built person in the software renderer, for quick checks:  python3 look.py NAME OUT.jpg [yaw,yaw,..] [--frame .34] [--at face|body]"""
import sys, os, numpy as np, cv2, soft, person
name, outp = sys.argv[1:3]; yaws = [float(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3][0] != '-' else [0, 38, 90, 205]; opt = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d; D = f'{person.OUT}/{name}/'; z = np.load(D + 'body.npz'); V, Q, UV, pt = z['V'], z['Q'], z['UV'], z['part']; L = z['L']; fr = float(opt('--frame', '.34')); lin = lambda f: cv2.GaussianBlur((cv2.resize(cv2.imread(D + f), (2048, 2048), interpolation=cv2.INTER_AREA)[..., ::-1] / 255.) ** 2.2, (0, 0), 7 if f[:4] in ('head', 'body') else 3)  # blurred: soft.py reads a colour once a corner, so dots would smear into streaks
hd = np.load(D + 'hide.npy') if os.path.exists(D + 'hide.npy') and fr > .4 else np.zeros(len(Q), bool); hv = (pt == 0) & ~hd; M = [dict(V=V, Q=Q[hv], uv=(UV[hv] - [0, .5]) * 2, tex=lin('head_colour.png'), kind=0, rough=.5)]; b = (pt == 1) & ~hd; body = [dict(V=V, Q=Q[b], uv=UV[b], tex=lin('body_colour.png'), kind=0, rough=.5)]; M += body
if os.path.exists(D + 'eyes.npz'): e = np.load(D + 'eyes.npz'); t = lin('eye.png'); t = cv2.resize(t, (2048, 1024)); M += [dict(V=e['in_V'] * float(e['scale']) + c, Q=e['in_Q'], uv=e['in_UV'], tex=t, kind=1, rough=.2) for c in e['centre']]
S = []
for f, c, dn in (('hair', (.012, .008, .006), .35), ('brows', (.012, .008, .006), .3), ('lashes', (.008, .006, .005), .2), ('beard', (.02, .013, .009), .1)):
    if os.path.exists(D + f + '.npz') and '--bald' not in sys.argv: h = np.load(D + f + '.npz'); len(h['P']) and S.append(dict(P=h['P'], R=h['R'], colour=c, dense=dn, shadow=f != 'beard'))
for f in sorted(os.listdir(D)):
    if f.startswith('cloth_') and fr > .4: c = np.load(D + f); n = f[6:-4]; t = D + n + '_colour.png'; M.append(dict(V=c['V'], Q=c['Q'], kind=1, rough=.8, **(dict(uv3=c['uv'], tex=lin(n + '_colour.png')) if os.path.exists(t) else dict(colour=c['tint']))))
at = (0, V[:, 1].max() / 2, 0) if opt('--at', 'face') == 'body' else L[33] + [0, .025, -.04]; W = (440, 540) if fr < 1 else (330, 620)
cv2.imwrite(outp, np.hstack([soft.shot(M, S, at=at, yaw=y, height=fr, size=W) for y in yaws]))
