#!/usr/bin/env python3
"""Puts a built person in a stance and lets the clothes settle on it:  python3 pose.py NAME NEWNAME [stand]  -> a new folder beside the old one, ready for scene.py.
The body bends at its joints (linear skinning), the clothes are carried along and then draped again, so folds come where the pose makes them: elbow, armpit, waist, knee. Trims ride on the cloth below them."""
import sys, os, shutil, time, numpy as np, scipy.sparse as sp, gnm, cloth, clothes, measure
from scipy.spatial import cKDTree
from person import OUT, normals
_n = cloth._n
# joint: turn about x (forward), y (to their left), z (seen from the front, against the clock), in degrees
STAND = {'hips': (0, 3, 2.2), 'spine_1': (1, -2, -1.8), 'spine_2': (1, -2, -1.6), 'spine_3': (-1, -1, -.6), 'neck': (2, 2, .8), 'head': (1, 4, 1.4),
         'left_shoulder': (0, 0, -3), 'right_shoulder': (0, 0, 4), 'left_arm': (4, 6, -31), 'right_arm': (7, -6, 30), 'left_elbow': (-14, 10, -3), 'right_elbow': (-20, -12, 3), 'left_hand': (-4, 0, -3), 'right_hand': (-6, 0, 3),
         'left_leg': (-5, 6, -3.6), 'right_leg': (0, -4, 3.4), 'left_knee': (9, 0, 0), 'right_knee': (1, 0, 0), 'left_foot': (-4, 7, 1.6), 'right_foot': (-1, -7, -5.2)}
TWIST = {'elbow': 38, 'hand': 30}  # the forearm turns in, so the palm faces the thigh
CURL = {'index': (16, 24, 14), 'middle': (22, 30, 18), 'ring': (27, 34, 20), 'pinky': (30, 34, 20)}  # a hand at rest, each joint about its own knuckles
def about(ax, a): ax = ax / np.linalg.norm(ax); a = np.radians(a); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def hands(J):
    """Turns of forearm, hand and fingers about axes read off this person's own joints."""
    n = gnm.body()['joints']; j = lambda k: J[n.index(k)]; out = {}
    for s, g in (('left', 1), ('right', -1)):
        out[s + '_elbow'] = about(j(s + '_hand') - j(s + '_elbow'), g * TWIST['elbow']); f = {k: _n(j(f'{s}_hand_{k}_3') - j(f'{s}_hand_{k}_1')) for k in CURL}; out[s + '_hand'] = about(f['middle'], g * TWIST['hand'])
        ax = _n(j(s + '_hand_pinky_1') - j(s + '_hand_index_1')); palm = np.cross(ax, f['middle']); palm *= np.sign(palm @ (j(s + '_hand_thumb_3') - j(s + '_hand_index_1'))) or 1; sg = np.sign(np.cross(ax, f['middle']) @ palm)
        for k, a in CURL.items():
            for i in (1, 2, 3): out[f'{s}_hand_{k}_{i}'] = about(ax, sg * a[i - 1])
            off = np.degrees(np.arctan2(np.cross(f[k], f['middle']) @ palm, f[k] @ f['middle'])); out[f'{s}_hand_{k}_1'] = out[f'{s}_hand_{k}_1'] @ about(palm, off * .65)
        t = _n(j(s + '_hand_thumb_3') - j(s + '_hand_thumb_1')); ta = np.cross(t, f['index']); out[s + '_hand_thumb_1'] = about(ta, 12); out[s + '_hand_thumb_2'] = about(ta, 10)
    return out
def rot(a):
    x, y, z = np.radians(a); c, s = np.cos, np.sin; X = np.array([[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]]); Y = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]); Z = np.array([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]]); return Z @ Y @ X
def bones(J, stance):
    """Each joint's [3, 4] from the standing-star shape to the stance."""
    b = gnm.body(); par = b['joint_parent_indices']; G = np.zeros((len(J), 4, 4)); H = hands(J)
    for i, n in enumerate(b['joints']): M = np.eye(4); M[:3, :3] = rot(stance.get(n, (0, 0, 0))) @ H.get(n, np.eye(3)); M[:3, 3] = J[i] - M[:3, :3] @ J[i]; G[i] = M if par[i] < 0 else G[par[i]] @ M
    return G[:, :3]
def bend(P, W, G): M = np.tensordot(W, G, 1); return (M[:, :, :3] @ P[:, :, None])[..., 0] + M[:, :, 3]
def main():
    name, new = sys.argv[1:3]; A, B = f'{OUT}/{name}/', f'{OUT}/{new}/'; t = time.time(); say = lambda s: print(f'{time.time() - t:6.1f}s {s}', flush=True); os.makedirs(B, exist_ok=True); [shutil.copy(A + f, B) for f in os.listdir(A)]
    b = gnm.body(); z = dict(np.load(A + 'body.npz')); V, Q, J = z['V'].astype(float), z['Q'], z['J'].astype(float); W = b['skinning_weights'].T.astype(float); G = bones(J, STAND); V2 = bend(V, W, G); skin = b['G']['skin_exterior'] > .5
    foot = lambda P: P[W[:, [b['joints'].index(s + '_foot') for s in ('left', 'right')]].sum(1) > .3][:, 1].min(); lift = foot(V) - foot(V2); G[:, 1, 3] += lift; V2 = bend(V, W, G); N2 = normals(V2, Q); J2 = np.array([G[i, :, :3] @ J[i] + G[i, :, 3] for i in range(len(J))]); z.update(V=V2, N=N2, J=J2, L=measure.lm(V2)); np.savez(B + 'body.npz', **z); say(f'body, {lift * 1000:.0f} mm up')
    h = b['joints'].index('head'); R, T = G[h, :, :3], G[h, :, 3]; e = dict(np.load(A + 'eyes.npz'))
    for k in ('shell_V', 'in_V'): e[k] = e[k] @ R.T
    for k in ('centre', 'tear_V', 'car_V'): e[k] = e[k] @ R.T + T
    np.savez(B + 'eyes.npz', **e); tree = cKDTree(V[skin]); Ws = W[skin]
    for f in ('hair', 'brows', 'lashes', 'beard', 'fuzz'):
        if os.path.exists(A + f + '.npz'): c = dict(np.load(A + f + '.npz')); P = c['P'].astype(float); M = np.tensordot(Ws[tree.query(P[:, 0])[1]], G, 1) if f in ('beard', 'fuzz') else np.repeat(G[h][None], len(P), 0); c['P'] = (np.einsum('nij,nkj->nki', M[:, :, :3], P) + M[:, None, :, 3]).astype(np.float32); np.savez(B + f + '.npz', **c)
    say('hair and eyes'); C = {f[6:-4]: dict(np.load(A + f)) for f in sorted(os.listdir(A)) if f.startswith('cloth_')}; worn = []; moved = {}; col, cn = V2[skin], N2[skin]; gx, gz = np.meshgrid(np.arange(-.45, .45, .012), np.arange(-.3, .35, .012)); floor = np.stack([gx.ravel(), np.full(gx.size, -.031), gz.ravel()], 1)
    put = lambda c: bend(c['V'].astype(float), np.asarray(sp.csr_matrix((c['S_data'], c['S_ind'], c['S_ptr']), (len(c['V']), len(V))) @ W), G)
    if 'boots' in C:
        c = C['boots']; x = put(c)
        if 'last_i' in c: Wb = np.asarray(sp.csr_matrix((c['S_data'], c['S_ind'], c['S_ptr']), (len(c['V']), len(V)))[c['last_i']] @ W); y = bend(c['last_P'], Wb, G); c['last_N'] = _n(bend(c['last_P'] + c['last_N'] * .01, Wb, G) - y); c['last_P'] = y; worn.append((y, c['last_N']))
        else: worn.append((x, cloth.vnormals(x, c['Q'])))
        c['V'] = x; np.savez(B + 'cloth_boots.npz', **c)
    def ride(k, g): # trims follow the cloth under them; hard ones as one piece each
        if k not in C or g not in moved: return
        c = C[k]; x = put(c); a, q = moved[g]; dd, j = cKDTree(a).query(x, 12); w = 1 / (dd + .004); w /= w.sum(1, keepdims=True); m = ((q - a)[j] * w[..., None]).sum(1)
        if k in ('buttons', 'studs', 'buckle'): _, lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(c['Q']) * 2), (c['Q'][:, [0, 1]].ravel(), c['Q'][:, [1, 2]].ravel())), (len(x), len(x))), directed=False); m = np.stack([np.bincount(lab, m[:, i]) / np.bincount(lab) for i in range(3)], 1)[lab]
        x = x + m
        if k in ('collar', 'flaps', 'buttons'): # on the cloth, never in it
            qn = cloth.vnormals(q, C[g]['Q']); dq, jq = cKDTree(q).query(x, 5); wq = 1 / (dq + .001); wq /= wq.sum(1, keepdims=True); nq = _n((qn[jq] * wq[..., None]).sum(1)); h = ((x - (q[jq] * wq[..., None]).sum(1)) * nq).sum(1); need = np.where(h > -.012, np.clip(dict(collar=.0030, flaps=.0028, buttons=.0010)[k] - h, 0, None), 0) if k != 'buttons' else np.zeros(len(x)); x = x + nq * need[:, None]
            if k != 'buttons': x = cloth.smooth(x, c['Q'], 2, .3)
        c['V'] = x; np.savez(f'{B}cloth_{k}.npz', **c)
        if k in ('belt', 'loops'): worn.append((c['V'], cloth.vnormals(c['V'], c['Q'])))
    for k, gap, frames, o in (('henley', .0022, 12, dict(bend=6e-5, stretch=8e-7)), ('jeans', .0036, 40, dict(bend=1.2e-5, stretch=1e-7, mu=.45)), ('jacket', .0045, 40, dict(bend=8e-6, stretch=8e-8, mu=.45))):
        if k not in C: continue
        c = C[k]; P0, F = c['V'].astype(float), c['Q']; x0 = put(c); y = P0[:, 1]; low = np.r_[floor] if k == 'jeans' else np.zeros((0, 3)); cp = np.concatenate([col] + [a for a, _ in worn] + [low]); n = np.concatenate([cn] + [a for _, a in worn] + [np.tile([0, 1., 0], (len(low), 1))]); d, j = cKDTree(cp).query(x0, 1); under = ((x0 - cp[j]) * n[j]).sum(1)
        tg = c['tags'] if 'tags' in c else np.zeros(len(y), int); pin = np.where(y > y.max() - .05, .4, 0.) if k == 'jeans' else np.where(tg & 1, .25, 0.) if k == 'jacket' else np.full(len(y), .10)
        x = cloth.drape(cloth.smooth(x0, F, 2, .5), F, lambda i, j_: np.linalg.norm(P0[i] - P0[j_], axis=1), cp, n, np.minimum(gap, np.maximum(under, .0008)) if k == 'henley' else gap, seams=c['seam'].astype(bool) if 'seam' in c else None, pucker=1., pin=x0, pk=pin, frames=frames, sub=10, **o); x = clothes.untuck(x, F, *worn[0], .003, folds=1.3, upto=.175) if k == 'jeans' and 'last_i' in C.get('boots', {}) else cloth.clean_edges(x, F, 30) if k != 'jeans' else x; moved[k] = (x0, x); c['V'] = x; np.savez(f'{B}cloth_{k}.npz', **c); worn.append((x, cloth.vnormals(x, F))); [ride(t_, k) for t_ in dict(henley=('studs',), jeans=('belt', 'buckle', 'loops'), jacket=('collar', 'flaps', 'buttons'))[k]]; say(f'{k}: settled {np.linalg.norm(x - x0, axis=1).mean() * 1000:.1f} mm on average')
if __name__ == '__main__': main()
