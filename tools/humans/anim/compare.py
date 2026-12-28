"""His walk beside a recorded person's, slowly, heel strike on heel strike, with the hip, knee and ankle angles of both under it.
    compare.py WALK.bin MOCAP_DIR OUT.mp4 [--who 16_15] [--others 08_01,16_16,35_02] [--slow 5] [--still OUT.jpg]
WALK.bin comes from play.mjs with walk.mjs. The person is drawn from the capture's own joints, with their own proportions. Captures: CMU Graphics Lab Motion Capture Database."""
import argparse, sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, numpy as np; from gait import *; from mocap import _n; from show import Take; from draw import *
p = argparse.ArgumentParser(); [p.add_argument(x) for x in ('src', 'mocap', 'out')]; p.add_argument('--who', default='16_15'); p.add_argument('--others', default='08_01,16_16,35_02'); p.add_argument('--slow', type=float, default=5); p.add_argument('--still'); a = p.parse_args()
J = ['Thigh', 'Calf', 'Foot', 'Toe0']; names = ['Pelvis', 'Head', 'Neck', 'Spine2'] + [f'{S}_{x}' for S in 'LR' for x in J + ['UpperArm', 'Forearm', 'Hand']]; at = {n: i for i, n in enumerate(names)}
def turned(P):
    """Walking along +z from the origin."""
    v = P[-1, 0] - P[0, 0]; h = -np.arctan2(v[0], v[2]); T = rot('Y', np.array([h]))[0]; Q = (P - P[0, 0] * [1, 0, 1]) @ T.T; Q[..., 1] -= np.percentile(Q[:, [at['L_Toe0'], at['R_Toe0']], 1], 5) - .025; return Q
def heels(P, S): d = P[:, at[S + '_Foot'], 2] - P[:, 0, 2]; return find_peaks(smooth(d, 2), distance=30, prominence=.12)[0]
def person(n): b = Bvh(os.path.join(a.mocap, n + '.bvh')); P = turned(np.stack([b.P[:, b.at[MAP[x][1]]] for x in names], 1)); return P
def steady(P):
    """The strides taken at the middle speed: not the setting off or the stopping."""
    h = heels(P, 'L'); L = [(i, j) for i, j in zip(h[:-1], h[1:]) if 36 < j - i < 108]; v = np.array([(P[j, 0, 2] - P[i, 0, 2]) / (j - i) * 60 for i, j in L]); m = np.median(v); return [(l, x) for l, x in zip(L, v) if abs(x - m) < .15 * m]
def curves(P, st, S='L', n=101): A = angles(P, at)[S]; return np.stack([np.stack([np.interp(np.linspace(i, j, n), np.arange(len(A)), A[:, k]) for k in range(3)], 1) for (i, j), _ in st])
T = Take(a.src); him = np.stack([T.bone('Bip01_' + x)[:, :, 3] for x in names], 1).astype(float)
him = np.stack([np.interp(np.arange(0, T.n - 1, .5), np.arange(T.n), him[:, i, k]) for i in range(him.shape[1]) for k in range(3)], 1).reshape(-1, him.shape[1], 3)  # (filmed at 30 a second, the captures are 60)
hs = steady(him)[1:]; real = person(a.who); rs = steady(real); C = {'him': curves(him, hs), a.who: curves(real, rs)}; crowd = [C[a.who]] + [curves(P, steady(P)) for P in map(person, a.others.split(','))]
zero = lambda c: c - [0, 0, c[..., 2].mean()]  # (an ankle's zero is where that skeleton's toe sits: only its movement compares)
M = {k: zero(v.mean(0)) for k, v in C.items()}; crowd = np.stack([zero(c.mean(0)) for c in crowd]); lo, hi = crowd.min(0), crowd.max(0)
for k, n in enumerate(('hip', 'knee', 'ankle')): m, r = M['him'][:, k], M[a.who][:, k]; print(f'{n:6} him {m.min():6.1f} to {m.max():5.1f} (range {np.ptp(m):4.1f})   {a.who} {r.min():6.1f} to {r.max():5.1f} (range {np.ptp(r):4.1f})   real people range {np.ptp(crowd[..., k], 1).min():4.1f}-{np.ptp(crowd[..., k], 1).max():4.1f}   average gap {np.abs(m - r).mean():.1f}   outside them all by {np.maximum(np.maximum(lo[:, k] - m, m - hi[:, k]), 0).max():.1f}')
print('speed him %.2f, %s %.2f m/s; a stride %.2f s, %.2f s; steps a minute %.0f, %.0f' % (np.mean([v for _, v in hs]), a.who, np.mean([v for _, v in rs]), np.mean([j - i for (i, j), _ in hs]) / 60, np.mean([j - i for (i, j), _ in rs]) / 60, 7200 / np.mean([j - i for (i, j), _ in hs]), 7200 / np.mean([j - i for (i, j), _ in rs])))
# the person: a plain figure on the recorded joints
def tube(A, B, r0, r1, n=14):
    d = _n(B - A); u = _n(np.cross(d, [0, 0, 1.] if abs(d[2]) < .8 else [1., 0, 0])); w = np.cross(d, u); P, N = [], []; t = np.linspace(0, 2 * np.pi, n, endpoint=False); ring = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w; th = np.linspace(-np.pi / 2, 0, 5)
    for e in th: P.append(A + r0 * (np.cos(e) * ring + np.sin(e) * d)); N.append(np.cos(e) * ring + np.sin(e) * d)
    for e in -th[::-1]: P.append(B + r1 * (np.cos(e) * ring + np.sin(e) * d)); N.append(np.cos(e) * ring + np.sin(e) * d)
    m = len(P); i = np.arange(n); k = (i + 1) % n; F = np.concatenate([np.r_[np.c_[q * n + i, q * n + k, (q + 1) * n + i], np.c_[q * n + k, (q + 1) * n + k, (q + 1) * n + i]] for q in range(m - 1)]); return np.concatenate(P), np.concatenate(N), F
LIMB = [('Thigh', 'Calf', .078, .055), ('Calf', 'Foot', .055, .038), ('Foot', 'Toe0', .040, .032), ('UpperArm', 'Forearm', .048, .038), ('Forearm', 'Hand', .038, .028)]
def figure(P):
    g = lambda n: P[at[n]]; o = [tube(g(f'{S}_{x}'), g(f'{S}_{y}'), r0, r1) + (((.62, .63, .64) if S == 'L' else (.40, .42, .45)),) for S in 'LR' for x, y, r0, r1 in LIMB]; c = (.52, .53, .55); hip = (g('L_Thigh') + g('R_Thigh')) / 2; sh = (g('L_UpperArm') + g('R_UpperArm')) / 2
    o += [tube(g(f'{S}_Hand'), g(f'{S}_Hand') + _n(g(f'{S}_Hand') - g(f'{S}_Forearm')) * .10, .030, .024) + (c,) for S in 'LR']; o += [tube(g('L_Thigh'), g('R_Thigh'), .095, .095) + (c,), tube(hip + [0, .04, 0], hip * .45 + sh * .55, .115, .125) + (c,), tube(hip * .45 + sh * .55, sh - [0, .07, 0], .125, .115) + (c,), tube(g('L_UpperArm'), g('R_UpperArm'), .055, .055) + (c,), tube(g('Neck'), g('Head'), .055, .055) + (c,)]
    up = _n(g('Head') - g('Neck')); o.append(tube(g('Head') + up * .05, g('Head') + up * .13, .088, .092) + (c,)); return o
W, H = 640, 720; S = Stage(W, H, 2); SW = Stage(W, H, 2); BLUE, ORANGE, INK, SOFT = (58, 104, 178), (214, 104, 28), (34, 36, 40), (150, 153, 158); font = cv2.FONT_HERSHEY_DUPLEX
def write(im, t, x, y, s=.62, c=INK): cv2.putText(im, t, (int(x), int(y)), font, s, c, 1, cv2.LINE_AA)
PW, PH = 2 * W // 3, 300; box = (62, 52, PW - 22, PH - 40)
def plots():
    im = np.full((PH, 2 * W, 3), 250, np.uint8)
    for k, n in enumerate(('Hip', 'Knee', 'Ankle')):
        x0, y0, x1, y1 = box[0] + k * PW, box[1], box[2] + k * PW, box[3]; a0 = min(lo[:, k].min(), M['him'][:, k].min()) - 4; a1 = max(hi[:, k].max(), M['him'][:, k].max()) + 4; X = np.linspace(x0, x1, 101); Y = lambda v, a0=a0, a1=a1, y0=y0, y1=y1: y1 - (v - a0) / (a1 - a0) * (y1 - y0)
        for g in np.arange(np.ceil(a0 / 20) * 20, a1, 20): cv2.line(im, (x0, int(Y(g))), (x1, int(Y(g))), (226, 227, 230), 1); write(im, f'{g:.0f}', x0 - 40, Y(g) + 5, .45, SOFT)
        cv2.fillPoly(im, [np.r_[np.c_[X, Y(lo[:, k])], np.c_[X, Y(hi[:, k])][::-1]].astype(int)], (221, 228, 240))
        for key, c in ((a.who, BLUE), ('him', ORANGE)): cv2.polylines(im, [np.round(np.c_[X, Y(M[key][:, k])] * 16).astype(int).reshape(-1, 1, 2)], False, c, 2, cv2.LINE_AA, 4)
        write(im, n + ', degrees', x0, 32, .6); write(im, 'left heel down', x0, PH - 14, .42, SOFT); write(im, 'down again', x1 - 82, PH - 14, .42, SOFT); L_.append((x0, x1, y0, y1, Y))
    return im
L_ = []; base = plots()
lerp = lambda A, f: A[int(f)] + (A[min(int(f) + 1, len(A) - 1)] - A[int(f)]) * (f - int(f))
def shot(u, which, back):
    """u: strides since the start. Each of them at that part of their own stride."""
    (i, j), _ = hs[which % len(hs)]; (q, r), _ = rs[which % len(rs)]; f, g = i + (j - i) * u, q + (r - q) * u; e = np.array([.55, .12, -4.6]) if back else np.array([4.6, .12, .0]); B = T.frame(f / 2); c = lerp(him, f)[0] * [1, 0, 1] + [0, .93, 0]; R = lerp(real, g); cr = R[0] * [1, 0, 1] + [0, .93, 0]
    A1 = SW.shoot([], cr + e, cr, 26, extra=figure(R)); A2 = S.shoot(B, c + e, c, 26, extra=T.props(f / 2)); im = np.ascontiguousarray(np.hstack([A1, A2]))
    write(im, 'A real person', 24, 40, .85, (255, 255, 255)); write(im, 'motion capture, own proportions', 24, 68, .5, (232, 236, 242)); cv2.rectangle(im, (24, 80), (74, 84), BLUE, -1); write(im, 'Marco', W + 24, 40, .85, (255, 255, 255)); write(im, "as the game's driver plays him", W + 24, 68, .5, (232, 236, 242)); cv2.rectangle(im, (W + 24, 80), (W + 74, 84), ORANGE, -1); write(im, f'{a.slow:g} times slower', 2 * W - 170, 40, .5, (232, 236, 242))
    pl = base.copy()
    for k, (x0, x1, y0, y1, Y) in enumerate(L_):
        x = int(x0 + (x1 - x0) * u); cv2.line(pl, (x, y0), (x, y1), (120, 124, 130), 1)
        for key, c_ in ((a.who, BLUE), ('him', ORANGE)): cv2.circle(pl, (x, int(Y(np.interp(u * 100, np.arange(101), M[key][:, k])))), 6, c_, -1, cv2.LINE_AA)
    return np.vstack([im, pl])
if a.still: save(a.still, np.vstack([np.hstack([shot(u, 0, False) for u in (.0, .15, .35)]), np.hstack([shot(u, 0, False) for u in (.55, .72, .88)])]), 88)
if a.out != '-':
    n = int(round((hs[0][0][1] - hs[0][0][0]) / 60 * 30 * a.slow)); video(a.out, (shot(k / n, w, w >= 2) for w in range(3) for k in range(n)), 30)
