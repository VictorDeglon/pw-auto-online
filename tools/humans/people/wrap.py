#!/usr/bin/env python3
"""Carries the CC0 Vitruvian skin (its 4K scans-based maps) onto the GNM body's own layout, once: every person built on GNM shares it afterwards.
  python3 wrap.py  ->  $PEOPLE_LIB/wrap.npz  (for each texel of the GNM head and body layouts, where on Vitruvian's maps it comes from)
GNM's mesh is laid onto Vitruvian's surface: landmarks and finger joints first (a smooth bend of space), then nearest-surface steps that are smoothed over the mesh so the skin slides instead of folding."""
import os, sys, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
import scipy.sparse as sp, scipy.sparse.linalg as sla
import gnm, measure
VIT = f'{gnm.SRC}/vitruvian/x/Vitruvian'; DUMP = os.environ.get('VIT_NPZ', f'{gnm.LIB}/vit.npz')
# landmark number -> where it sits in Vitruvian's face tile (u, v from the top); the right half of the face, mirrored for the left
FACE = {36: (.388, .402), 37: (.402, .3985), 38: (.417, .398), 39: (.4325, .4015), 40: (.418, .4065), 41: (.402, .408), 27: (.5, .399), 28: (.5, .425), 29: (.5, .449), 30: (.5, .470), 31: (.463, .506), 32: (.480, .507), 33: (.5, .509),
        48: (.466, .572), 49: (.478, .548), 50: (.4925, .5325), 51: (.5, .534), 57: (.5, .611), 58: (.489, .609), 59: (.475, .594), 60: (.470, .572), 61: (.489, .566), 62: (.5, .5655), 66: (.5, .578), 67: (.489, .577)}
MIRROR = {36: 45, 37: 44, 38: 43, 39: 42, 40: 47, 41: 46, 31: 35, 32: 34, 48: 54, 49: 53, 50: 52, 58: 56, 59: 55, 60: 64, 61: 63, 67: 65}
MIX = {'hips': 'Hips', 'spine_1': 'Spine', 'spine_2': 'Spine1', 'spine_3': 'Spine2', 'neck': 'Neck', 'head': 'Head', '{s}_shoulder': '{S}Shoulder', '{s}_arm': '{S}Arm', '{s}_elbow': '{S}ForeArm', '{s}_hand': '{S}Hand', '{s}_leg': '{S}UpLeg', '{s}_knee': '{S}Leg', '{s}_foot': '{S}Foot', '{s}_toe_base': '{S}ToeBase',
       **{f'{{s}}_hand_{f}_{k}': f'{{S}}Hand{f.capitalize()}{k}' for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3, 4)}}

def tri_normals(V, F): n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def vnormals(V, F):
    n = np.zeros_like(V); t = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], t)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def vit():
    z = np.load(DUMP); co = z['co'].astype(float)[:, [0, 2, 1]] * [1, 1, -1]; q = z['lv'].reshape(-1, 4); uv = z['uv'].reshape(-1, 4, 2); t = np.floor(uv[..., 0].mean(1)).astype(int); return co, q, uv, t
def bake_points(V, q, uv, n, keep):
    """Every texel of a layout with a surface under it: position, normal, uv."""
    F = np.concatenate([q[keep][:, [0, 1, 2]], q[keep][:, [0, 2, 3]]]); T = np.concatenate([uv[keep][:, [0, 1, 2]], uv[keep][:, [0, 2, 3]]]); N = vnormals(V, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])); P = np.full((n, n), -1, np.int32); B = np.zeros((n, n, 3), np.float32)
    px = T * [n, -n] + [0, n]
    for i, p in enumerate(px):
        x0, y0 = np.floor(p.min(0) - .5).astype(int).clip(0, n - 1); x1, y1 = np.ceil(p.max(0) + .5).astype(int).clip(0, n - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
        if abs(d) < 1e-9: continue
        b = ((X - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y - p[0, 1])) / d; c = ((p[1, 0] - p[0, 0]) * (Y - p[0, 1]) - (X - p[0, 0]) * (p[1, 1] - p[0, 1])) / d; m = (b > -.02) & (c > -.02) & (b + c < 1.02)
        yy, xx = np.nonzero(m); P[yy + y0, xx + x0] = i; B[yy + y0, xx + x0] = np.stack([1 - b - c, b, c], -1)[m]
    ok = P >= 0; f = F[P[ok]]; w = B[ok][..., None]; return ok, (V[f] * w).sum(1), (N[f] * w).sum(1), np.stack(np.nonzero(ok), 1)

def fit():
    b = gnm.body(); co, q, uv, tile = vit(); skin = tile < 4
    want, _ = measure.solve('body', measure.body_measures, dict(shoulders=.8, chest=.4), seed=0, character=0); V, J = gnm.shape(want); V, J = V.astype(float), J.astype(float); q0 = b['quads']; sk = b['G']['skin'] > .5; ext = b['G']['skin_exterior'] > .5
    # what to bend space by: face landmarks, ear extremes, every joint, finger tips
    src, dst = [], []; L = measure.lm(V); u, lv = uv.reshape(-1, 2), q.reshape(-1); tl = np.repeat(tile, 4)
    for k, (x, y) in FACE.items():
        for kk, xx in ((k, x), (MIRROR.get(k), 1 - x)):
            if kk is None: continue
            i = np.where(tl == 0)[0]; i = i[((u[i] - [xx, 1 - y]) ** 2).sum(1).argmin()]; src.append(L[kk]); dst.append(co[lv[i]])
    ear = b['G']['ears'] > .5; ev = np.unique(lv[(tl == 0) & (u[:, 1] > .82) & (u[:, 0] > .36) & (u[:, 0] < .64)])
    for s in (1, -1):
        a = V[ear & (V[:, 0] * s > 0)]; c = co[ev][co[ev][:, 0] * s > .055]
        for f in (lambda p: p[:, 1], lambda p: -p[:, 1], lambda p: -p[:, 2], lambda p: p[:, 0] * s, lambda p: p[:, 1] - p[:, 2], lambda p: p[:, 1] + p[:, 2]): src.append(a[np.argsort(-f(a))[:6]].mean(0)); dst.append(c[np.argsort(-f(c))[:6]].mean(0))
    z = np.load(f'{VIT}/joints/Mixamo.npz'); nm = z['names'].item().decode().split('\0'); cn = z['cnt'].astype(int); ix = z['idx'].astype(int); st = np.r_[0, np.cumsum(cn)]; w = z['weights'] if 'weights' in z.files else np.ones(len(ix)); mj = {}
    for i, n in enumerate(nm[:len(cn)]): s = slice(st[i], st[i + 1]); mj[n.replace('joint_', '').replace('mixamorig:', '')] = (co[ix[s]] * w[s][:, None]).sum(0) / w[s].sum()
    print('joints', len(mj), list(mj)[:8]); heads = {k[:-5] if k.endswith('_head') else k: v for k, v in mj.items() if not k.endswith('_tail')}; got = 0
    for g, m in MIX.items():
        for s, S in ((('left', 'Left'), ('right', 'Right')) if '{s}' in g else (('', ''),)):
            a, c = g.format(s=s), m.format(S=S)
            if c in heads: src.append(J[b['joints'].index(a)]); dst.append(heads[c]); got += 1
    print('joint pairs', got); src, dst = np.array(src), np.array(dst); V1 = RBFInterpolator(src, dst, kernel='linear', smoothing=1e-5, degree=1)(V); print('landmark error mm', np.abs(RBFInterpolator(src, dst, kernel='linear', smoothing=1e-5, degree=1)(src) - dst).max() * 1000)
    # nearest-surface steps
    F = np.concatenate([q0[:, [0, 1, 2]], q0[:, [0, 2, 3]]]); FV = np.concatenate([q[skin][:, [0, 1, 2]], q[skin][:, [0, 2, 3]]]); n = len(V); E = np.concatenate([q0[:, [k, (k + 1) % 4]] for k in range(4)]); E = np.unique(np.sort(E, 1), axis=0)
    D = sp.csr_matrix((np.r_[np.ones(len(E)), -np.ones(len(E))], (np.r_[np.arange(len(E)), np.arange(len(E))], np.r_[E[:, 0], E[:, 1]])), (len(E), n)); NV = vnormals(co, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
    c0 = co[FV].mean(1); pts = np.concatenate([co[np.unique(FV)], c0]); pn = np.concatenate([NV[np.unique(FV)], tri_normals(co, FV)]); tree = cKDTree(pts); X = V1.copy()
    for it, stiff in enumerate((60, 30, 15, 8, 4, 2.5, 1.5, 1.0)):
        NX = vnormals(X, F); d, i = tree.query(X, k=6); al = (NX[:, None] * pn[i]).sum(-1); cost = d + .02 * (1 - al); j = cost.argmin(1); r = np.arange(n); p = pts[i[r, j]]; nn = pn[i[r, j]]; good = ext & (al[r, j] > .4) & (d[r, j] < .03)
        t = X - nn * ((X - p) * nn).sum(1, keepdims=True); wgt = good * 1.0  # slide freely along the surface: only the way off it counts
        A = sp.diags(wgt + 1e-3) + stiff * (D.T @ D); dX = sla.splu(A.tocsc()).solve(wgt[:, None] * (t - X)); X = X + dX; print(it, stiff, 'mean off mm', round(float(np.abs(((X - p) * nn).sum(1))[good].mean() * 1000), 3), 'used', int(good.sum()), flush=True)
    return X, V, co, q, uv, tile

def main():
    X, V, co, q, uv, tile = fit(); b = gnm.body(); np.savez_compressed(f'{gnm.LIB}/wrapped.npz', X=X.astype(np.float32)); out = {}
    P, N, U, Tl = [], [], [], []
    for t in range(4):
        n = 1536; ok, p, nn, ij = bake_points(co, q, uv - [t, 0], n, tile == t); P.append(p); N.append(nn); U.append(np.stack([(ij[:, 1] + .5) / n, 1 - (ij[:, 0] + .5) / n], 1)); Tl.append(np.full(len(p), t)); print('tile', t, len(p), flush=True)
    P, N, U, Tl = map(np.concatenate, (P, N, U, Tl)); kn = .012; tree = cKDTree(np.hstack([P, N * kn])); q0, u0 = b['quads'], b['quad_uvs'].astype(float); sk = (b['G']['skin'][q0] > .5).all(1)
    for name, box in (('head', (0, .5, .5)), ('body', (0, 0, 1))):
        n = 1024; uu = (u0 - [box[0], box[1]]) / box[2]; keep = sk & (uu.reshape(len(uu), -1).min(1) > -.001) & (uu.reshape(len(uu), -1).max(1) < 1.001); ok, p, nn, ij = bake_points(X, q0, uu, n, keep); nn /= np.linalg.norm(nn, axis=1, keepdims=True); d, i = tree.query(np.hstack([p, nn * kn]), workers=4)
        m = np.zeros((n, n, 4), np.float32); m[ok] = np.c_[U[i], Tl[i] + 1, d]; out[name] = m; print(name, 'texels', len(p), 'median off mm', np.median(d) * 1000)
    np.savez_compressed(f'{gnm.LIB}/wrap.npz', **out)
if __name__ == '__main__': main()
