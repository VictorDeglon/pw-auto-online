"""What goes through what, in every frame play.mjs wrote down: his clothes through his jacket, his hands and sleeves into his body, one leg into the other. In millimetres, worst first.
python clash.py IN.bin [--each 1] [--all]      then look at the frame it names with show.py --span f,f --sheet 1"""
import argparse, os, sys, numpy as np
from multiprocessing import Pool
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from show import Take
LIMIT = dict(shirt=2, hand=6, sleeve=16, legs=12); MANY = 7  # cloth gives that much where a limb lies on it; more than this is seen
def hid(v, n): a = v @ n; return bool(((a > .0015) & (np.linalg.norm(v - a[:, None] * n, axis=1) < .012)).any())
def parts(B):
    """Which points of a body's meshes are what: his hands, his sleeves, the trunk and legs they mustn't enter, the clothes under the jacket."""
    p = {q['name']: q for q in B.parts}; S = {}
    share = lambda q, *k: (lambda on: (q['W'] * on[q['J']]).sum(1))(np.array([any(x in B.names[j] for x in k) for j in q['joints']])); FO, UP, HA, TH, CA = ('Forearm', '_Fo', '_El', '_Wr'), ('UpperArm', '_Up', '_Sh'), ('Hand',), ('Thigh', '_Th', '_Hi'), ('Calf', '_Ca', '_Kn')
    j, c, s = p['jacket'], p['cloth'], p['skin']; arm = share(j, *FO, *UP, *HA); PP, NN = np.r_[c['P'], s['P']], np.r_[c['N'], s['N']]; S['body'] = (arm < .25) & ((j['N'] * NN[cKDTree(PP).query(j['P'], 4)[1]].mean(1)).sum(1) > .25);  # (not the collar's underside)
    S['sleeve'] = np.where((share(j, *FO, *HA) > .75))[0]; S['hand'] = np.where(share(s, *HA) > .6)[0]
    S['seen'] = seen = np.isin(np.arange(len(c['P'])), c['F'][:(c['open'] or c['F'].size) // 3])  # (what's drawn with the jacket on)
    d, i = cKDTree(j['P']).query(c['P']); S['under'] = np.where((d < .03) & (((c['P'] - j['P'][i]) * j['N'][i]).sum(1) < -.002) & (np.abs(c['P'][:, 0]) < .3) & seen)[0]
    near = cKDTree(c['P']).query_ball_point(c['P'][S['under']], .05); S['under'] = np.array([k for k, q in zip(S['under'], near) if not hid(c['P'][q] - c['P'][k], c['N'][k])], int)  # (the shirt's tail is inside his jeans)
    leg = lambda a: np.where(share(c, *[f'Bip01_{a}_{k}' for k in ('Thigh', 'Calf')], *[f'Bip01_{a}{k}' for k in ('_Th', '_Ca', '_Kn')]) > .85)[0]; S['L'], S['R'] = leg('L'), leg('R'); S['low'] = share(c, *TH, *CA, 'Foot', 'Toe') > .4; S['ix'] = [q['name'] for q in B.parts]; S['shirt'] = seen & ~S['low'] & (c['P'][:, 1] > 1.0) & (np.abs(c['P'][:, 0]) < .2); return S
def set_up(path): global T, B, S; T = Take(path); B = T.b[0]; S = parts(B)
def deep(P, Q, N, near=.06):
    """How far each of P is inside the surface Q: over 0, in. (By the three nearest points, all of one mind.)"""
    d, i = cKDTree(Q).query(P, 3); h = -((P[:, None] - Q[i]) * N[i]).sum(2); return np.where(d[:, 0] < near, h.min(1), -1.)
def one(f):
    (b, M, mo, coat), = T.frame(f)[:1]; K = dict(zip(S['ix'], b.skin(M, mo, coat=coat))); J, C, H = K['jacket'], K['cloth'], K['skin'][0][S['hand']]; bj = S['body']; o = {}
    d, i = cKDTree(J[0]).query(C[0][S['under']], 3); h = ((C[0][S['under']][:, None] - J[0][i]) * J[1][i]).sum(2).min(1); h[d[:, 0] > .05] = -1; o['shirt'] = (h.max(), int((h > .002).sum()))
    h = deep(H, J[0][bj], J[1][bj]); h2 = deep(H, C[0][S['low']], C[1][S['low']]); h = np.maximum(h, h2); o['hand'] = (h.max(), int((h > .006).sum()))
    h = np.maximum(deep(J[0][S['sleeve']], J[0][bj], J[1][bj]), deep(J[0][S['sleeve']], C[0][S['low']], C[1][S['low']])); o['sleeve'] = (h.max(), int((h > .016).sum()))
    h = deep(C[0][S['L']], C[0][S['R']], C[1][S['R']], .05); o['legs'] = (h.max(), int((h > .012).sum())); return f, o
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('--each', type=int, default=1); a.add_argument('--all', action='store_true'); a = a.parse_args(); set_up(a.src); F = list(range(0, T.n, a.each))
    with Pool(4, set_up, (a.src,)) as p: R = dict(p.map(one, F, 8))
    mk = T.h['marks'] or [['all', 0]]; rows = []
    for (n, f0), f1 in zip(mk, [m[1] for m in mk[1:]] + [T.n]):
        fs = [f for f in F if f0 <= f < f1]; w = {k: max(((R[f][k][0], R[f][k][1], f) for f in fs), default=(0, 0, 0)) for k in LIMIT}; bad = max(w[k][0] * 1000 / LIMIT[k] if w[k][1] > MANY else 0 for k in LIMIT); rows.append((bad, n, w))
    for bad, n, w in sorted(rows, key=lambda r: -r[0]):
        if a.all or bad > 1: print('%-13s' % n, '  '.join('%s %3d mm %3d pts @%d' % (k, max(0, v[0]) * 1000, v[1], v[2]) for k, v in w.items() if v[0] * 1000 > LIMIT[k] and v[1] > MANY))
    print(sum(r[0] > 1 for r in rows), 'of', len(rows), 'over the limit')
