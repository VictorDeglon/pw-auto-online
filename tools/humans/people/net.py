"""The net a loose garment hangs on: about a thousand points spread evenly over it, joined into triangles, with how far each may stray from where the skeleton alone would put it.
The game moves the net (src/people/coat.js) and the garment's own points follow it, so cloth keeps its lengths instead of stretching with the limbs."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
def normals(P, F): n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(n, F[:, i], f) for i in range(3)]; return _n(n)
def net(P, F, W, J, names, bones, count=950, seed=2):
    _, one, inv = np.unique(np.round(P, 6), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); P, W, F = P[one], W[one], inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; n = len(P); rng = np.random.default_rng(seed)
    E = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; l = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); G = coo_matrix((l, (E[:, 0], E[:, 1])), (n, n)).tocsr(); G = G.maximum(G.T); ar = np.zeros(n); a = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 6; [np.add.at(ar, F[:, i], a) for i in range(3)]
    k = np.sort(E, 1); _, i, c = np.unique(k[:, 0] * n + k[:, 1], return_index=True, return_counts=True); rim = np.zeros(n, bool); rim[k[i[c == 1]].ravel()] = True
    S = rng.choice(n, count, replace=False, p=ar / ar.sum())
    for it in range(24):
        _, _, src = dijkstra(G, directed=False, indices=S, min_only=True, return_predecessors=True); lab = np.full(n, -1); ok = src >= 0; at = np.full(n, -1); at[S] = np.arange(len(S)); lab[ok] = at[src[ok]]; m = np.bincount(lab[ok], ar[ok], len(S)); C = np.stack([np.bincount(lab[ok], ar[ok] * P[ok, q], len(S)) for q in range(3)], 1) / np.maximum(m, 1e-12)[:, None]
        r = ok & rim; mr = np.bincount(lab[r], minlength=len(S)); CR = np.stack([np.bincount(lab[r], P[r, q], len(S)) for q in range(3)], 1) / np.maximum(mr, 1)[:, None]; onrim = mr > 1; C[onrim] = CR[onrim]; d = ((P - C[lab]) ** 2).sum(1) + 1e3 * (~ok) + (onrim[lab] & ~rim) * 1.; o = np.lexsort((d, lab)); first = np.unique(lab[o], return_index=True); S2 = S.copy(); q = first[0] >= 0; S2[first[0][q]] = o[first[1][q]]
        if (S2 == S).all(): break
        S = S2
    T = lab[F]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]) & (T >= 0).all(1)]; _, i = np.unique(np.sort(T, 1), axis=0, return_index=True); T = T[i]; use, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); S = S[use]; Q = P[S]; w = np.stack([np.bincount(lab[ok], ar[ok] * W[ok, q], count) for q in range(W.shape[1])], 1); w = w[use]; w /= np.maximum(w.sum(1, keepdims=True), 1e-12)
    j = lambda a: J[names.index(a)]; arm = w[:, [i for i, b in enumerate(bones) if 'UpperArm' in b or 'Forearm' in b or 'Hand' in b]].sum(1) + w[:, len(bones):].sum(1) * (np.abs(Q[:, 0]) > .2); top = np.where(Q[:, 1] > j('left_arm')[1] - .015)[0]; g = coo_matrix((np.r_[tuple(np.linalg.norm(Q[T[:, a]] - Q[T[:, b]], axis=1) for a, b in ((0, 1), (1, 2), (2, 0)))], (np.r_[T[:, 0], T[:, 1], T[:, 2]], np.r_[T[:, 1], T[:, 2], T[:, 0]])), (len(Q),) * 2).tocsr(); g = dijkstra(g.maximum(g.T), directed=False, indices=top, min_only=True)
    g = np.where(np.isfinite(g), g, .3); front = smooth((Q[:, 2] - .04) / .08) * smooth((.17 - np.abs(Q[:, 0])) / .08); body = smooth((g - .07) / .42) * (.085 + .075 * front); along = np.clip((np.abs(Q[:, 0]) - .2) / .35, 0, 1); sleeve = .006 + .020 * np.sin(np.pi * np.clip(along * 1.1, 0, 1)) + .010 * along; free = body * (1 - np.clip(arm, 0, 1)) + sleeve * np.clip(arm, 0, 1)
    print('net', len(Q), 'points', len(T), 'triangles, a side', round(float(np.mean(np.linalg.norm(Q[T[:, 0]] - Q[T[:, 1]], axis=1))) * 100, 1), 'cm, free to', round(float(free.max()) * 100, 1), 'cm'); return dict(P=Q, F=T, N=normals(Q, T), W=w, free=free)
def room(P, In, Nn, keep=.0035):
    """How far each point may be pushed in before it meets the layer under it (points In, normals Nn)."""
    from scipy.spatial import cKDTree
    d, i = cKDTree(In).query(P, 6); h = np.where(d < .06, ((P[:, None] - In[i]) * Nn[i]).sum(2), .06).min(1); return np.clip(h - keep, 0, .05)
def one(P, F): _, i, inv = np.unique(np.round(P, 6), axis=0, return_index=True, return_inverse=True); return i, inv.ravel()
def even(P, F, m, n, a=.5):
    """The points drawn towards the middle of their neighbours, n times, as far as m says."""
    i, inv = one(P, F); f = inv[F]; e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]; e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(i),) * 2).tocsr(); d = np.maximum(np.asarray(A.sum(1)), 1); Q = P[i].copy(); w = np.zeros(len(i)); np.maximum.at(w, inv, m)
    for _ in range(n): Q += (A @ Q / d - Q) * (a * w[:, None])
    return Q[inv]
def iron(P, F, half=.045):
    """Where the cloth has crumpled into a ledge (faces that look up or down in the back, above the band at the hem), it is let out flat: from a few yards off a fold that fine is only a torn edge."""
    N_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); c = P[F].mean(1); a = np.linalg.norm(N_, axis=1); s = (c[:, 2] < .03) & (np.abs(c[:, 0]) < .19) & (np.abs(N_[:, 1]) > .7 * a) & (c[:, 1] < np.quantile(P[:, 1], .5)) & (c[:, 1] > P[:, 1].min() + .075)
    if a[s].sum() < 1e-4: return P
    y = np.average(c[s, 1], weights=a[s]); m = smooth(1.6 * (1 - np.abs(P[:, 1] - y) / half)) * smooth((.07 - P[:, 2]) / .06) * smooth((.215 - np.abs(P[:, 0])) / .02); Q = even(P, F, m, 400); print('ironed at', round(float(y), 3), 'moved up to', round(float(np.linalg.norm(Q - P, axis=1).max()) * 1000, 1), 'mm'); return Q
def tuck(P, F, over, by=.005):
    """What a garment on top covers, drawn in a little: it isn't seen, and it can't come through."""
    from scipy.spatial import cKDTree
    d = cKDTree(over).query(P)[0]; m = smooth((.028 - d) / .012); N_ = normals(*(lambda i, inv: (P[i], inv[F]))(*one(P, F))); _, inv = one(P, F); return P - N_[inv] * (by * m)[:, None]
def hang(P, C, near=24):
    """For each point of the garment: the net's triangle it hangs on (three points), where on it (b1, b2) and how far off along the net's own normals."""
    from scipy.spatial import cKDTree
    Q, F, N = C['P'], C['F'], C['N']; A, B, D = Q[F[:, 0]], Q[F[:, 1]], Q[F[:, 2]]; _, I = cKDTree((A + B + D) / 3).query(P, near); best = np.full(len(P), 1e9); ci = np.zeros((len(P), 3), int); cb = np.zeros((len(P), 3))
    for k in range(near):
        t = I[:, k]; a, e1, e2 = A[t], B[t] - A[t], D[t] - A[t]; p = P - a; d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); p1, p2 = (p * e1).sum(1), (p * e2).sum(1); q = np.maximum(d11 * d22 - d12 ** 2, 1e-16); u, v = (d22 * p1 - d12 * p2) / q, (d11 * p2 - d12 * p1) / q; out = np.maximum(0, np.maximum(np.maximum(-u, -v), u + v - 1)); base = a + e1 * u[:, None] + e2 * v[:, None]; nn = _n(N[F[t, 0]] * (1 - u - v)[:, None] + N[F[t, 1]] * u[:, None] + N[F[t, 2]] * v[:, None]); h = ((P - base) * nn).sum(1); cost = out * .06 + np.abs(h) + np.linalg.norm(P - base - nn * h[:, None], axis=1); m = cost < best; best[m] = cost[m]; ci[m] = F[t[m]]; cb[m] = np.c_[u, v, h][m]
    return ci, cb
