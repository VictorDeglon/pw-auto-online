"""A quick look without Blender: a small software renderer (numba) with a sun shadow, wrapped skin light and hair lit along its strands. Seconds, one or two threads.
shot(meshes, strands, view) -> picture. mesh: dict(V, Q, colour=[n, 3] linear per vertex or uv + tex); strands: dict(P [n, k, 3], R, colour). y up."""
import numpy as np, numba as nb, cv2
@nb.njit(cache=True)
def _tri(S, A, F, w, h, Z, out):
    for f in range(F.shape[0]):
        a, b, c = F[f]; x0, y0, z0 = S[a]; x1, y1, z1 = S[b]; x2, y2, z2 = S[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2))), min(h - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(w - 1, int(max(x0, x1, x2)) + 1) + 1):
                X, Y = x + .5, y + .5; u = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / d; v = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / d
                if u < 0 or v < 0 or u + v > 1: continue
                z = z0 + u * (z1 - z0) + v * (z2 - z0)
                if z >= Z[y, x]: continue
                Z[y, x] = z
                for k in range(A.shape[2]): out[y, x, k] = A[f, 0, k] * (1 - u - v) + A[f, 1, k] * u + A[f, 2, k] * v
@nb.njit(cache=True)
def _lines(S, W, A, w, h, Z, out, seed, bias):
    np.random.seed(seed)
    for i in range(S.shape[0]):
        for j in range(S.shape[1] - 1):
            x0, y0, z0 = S[i, j]; x1, y1, z1 = S[i, j + 1]; n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
            for t in range(n):
                f = (t + .5) / n; x = int(x0 + (x1 - x0) * f); y = int(y0 + (y1 - y0) * f)
                if x < 0 or y < 0 or x >= w or y >= h or np.random.random() > W[i, j]: continue
                z = z0 + (z1 - z0) * f + bias
                if z >= Z[y, x]: continue
                Z[y, x] = z
                for k in range(A.shape[2]): out[y, x, k] = A[i, j, k] * (1 - f) + A[i, j + 1, k] * f
def tris(Q): return np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q
def _norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def shot(meshes, strands=(), at=(0, 1.6, 0), yaw=20, up=.02, height=.34, lens=85, size=(560, 690), ss=2, sun=(.75, .84, 1.), exposure=1.0, seed=1):
    w, h = size[0] * ss, size[1] * ss; d = height * lens / 24; a = np.radians(yaw); T = np.asarray(at, float); eye = T + [np.sin(a) * d, up * d, np.cos(a) * d]; f = _norm(T - eye); r = _norm(np.cross(f, [0, 1, 0])); u = np.cross(r, f); k = h * lens / 24
    pr = lambda P: (lambda q: np.stack([w / 2 + (q @ r) / (q @ f) * k, h / 2 - (q @ u) / (q @ f) * k, q @ f], -1))(P - eye)
    L = _norm(np.asarray(sun, float)); lr = _norm(np.cross(L, [0, 1, 0])); lu = np.cross(lr, L); M = 1400; span = height * 1.7 if height < 1 else height * 1.15; lp = lambda P: (lambda q: np.stack([M / 2 + (q @ lr) / span * M, M / 2 - (q @ lu) / span * M, -(q @ L)], -1))(P - T)
    Z = np.full((h, w), 1e9); G = np.zeros((h, w, 11)); SZ = np.full((M, M), 1e9); dum = np.zeros((M, M, 1))
    for m in meshes:
        V = np.asarray(m['V'], float); F = tris(np.asarray(m['Q'])); n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(n, F[:, i], c) for i in range(3)]; n = _norm(n); at_ = np.zeros((len(F), 3, 11)); at_[..., :3] = V[F]; at_[..., 3:6] = n[F]; at_[..., 9] = m.get('kind', 1); at_[..., 10] = m.get('rough', .5)
        if 'tex' in m: uv = m['uv3'] if 'uv3' in m else np.concatenate([m['uv'][:, [0, 1, 2]], m['uv'][:, [0, 2, 3]]]); t = m['tex']; at_[..., :0]; X = np.clip((uv[..., 0] * t.shape[1]).astype(int), 0, t.shape[1] - 1); Y = np.clip(((1 - uv[..., 1]) * t.shape[0]).astype(int), 0, t.shape[0] - 1); at_[..., 6:9] = t[Y, X]
        else: at_[..., 6:9] = np.broadcast_to(np.asarray(m.get('colour', (.45, .4, .36)), float), V.shape)[F]
        _tri(pr(V), at_, F, w, h, Z, G); m.get('shadow', 1) and _tri(lp(V), np.zeros((len(F), 3, 1)), F, M, M, SZ, dum)
    for s in strands:
        P = np.asarray(s['P'], float); n, kp = P.shape[:2]; tan = _norm(np.gradient(P, axis=1)); at_ = np.zeros((n, kp, 11)); at_[..., :3] = P; at_[..., 3:6] = tan; at_[..., 6:9] = np.asarray(s['colour'], float) * np.random.default_rng(0).uniform(.75, 1.25, (n, 1, 1)); at_[..., 9] = 2; W = np.clip(2 * np.asarray(s['R'])[:, None] * np.linspace(1, .4, kp)[None] / (d / k) * 1.3, 0, 1); W = np.broadcast_to(W, (n, kp)).copy()
        _lines(pr(P), W, at_, w, h, Z, G, seed, -.0002); s.get('shadow', 1) and _lines(lp(P), np.full((n, kp), min(1., s.get('dense', .5))), np.zeros((n, kp, 1)), M, M, SZ, dum, seed, .0)
    hit = Z < 1e8; P = G[..., :3]; n = _norm(G[..., 3:6]); alb = G[..., 6:9]; hair = G[..., 9] > 1.5; view = _norm(eye - P); q = lp(P); sm = np.float32(SZ); lit = np.zeros((h, w), np.float32)
    for dx, dy in ((-.9, .3), (.8, -.6), (.2, 1.), (-.3, -1.)): lit += cv2.remap(sm, np.float32(q[..., 0] + dx * 1.4 - .5), np.float32(q[..., 1] + dy * 1.4 - .5), cv2.INTER_NEAREST) > q[..., 2] - np.where(hair, .006, .0022) * (1 if height < 1 else 3)
    lit /= 4; nl = n @ L; sky = np.array([.30, .36, .46]); gr = np.array([.20, .15, .10]); hemi = (.5 + .5 * n[..., 1:2]) * sky + (.5 - .5 * n[..., 1:2]) * gr; sunc = np.array([1, .86, .68]) * 2.6; wrap = np.array([.28, .12, .06]) if True else 0
    skin = (G[..., 9] < .5)[..., None]; dif = np.where(skin, np.clip((nl[..., None] + wrap) / (1 + wrap), 0, 1), np.clip(nl, 0, 1)[..., None]); hv = _norm(view + L); e = 2 / np.maximum(G[..., 10], .05) ** 4 - 2; sp = np.clip((n * hv).sum(-1), 0, 1) ** e * (e + 2) / 8 * .045; col = alb * (dif * lit[..., None] * sunc + hemi) + (sp * lit * np.clip(nl, 0, 1))[..., None] * sunc
    t = n; tl = t @ L; tv = (t * view).sum(-1); s1 = np.sqrt(np.clip(1 - np.clip((t * hv).sum(-1) - .06, -1, 1) ** 2, 0, 1)) ** 90; s2 = np.sqrt(np.clip(1 - np.clip((t * hv).sum(-1) + .10, -1, 1) ** 2, 0, 1)) ** 22; df = np.sqrt(np.clip(1 - tl ** 2, 0, 1)); hc = alb * (df[..., None] * lit[..., None] * sunc * .8 + (sky + gr) * .5) + (lit * s1 * .055)[..., None] * sunc + alb * (lit * s2 * .9)[..., None] * sunc + .012 * sky
    col = np.where(hair[..., None], hc, col); col[~hit] = np.array([.30, .33, .36]) * .6; col = cv2.resize(np.float32(col), size, interpolation=cv2.INTER_AREA) * exposure; col = col * (2.51 * col * .6 + .03) / (col * .6 * (2.43 * col * .6 + .59) + .14) * .6; return np.uint8(np.clip(col, 0, 1) ** (1 / 2.2) * 255)[..., ::-1]
