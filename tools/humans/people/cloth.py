"""Cloth: cutting patterns out of a body-shaped shell, flattening the pieces, and draping them (XPBD, numba: no Blender needed).
A Piece carries P (vertices), F (triangles), S (each vertex as a mix of body vertices, so weights and shape changes follow), panel (which pattern piece a triangle is in)."""
import numpy as np, numba as nb, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
class Piece:
    def __init__(s, P, F, S, panel=None): s.P, s.F, s.S, s.panel = np.asarray(P, float), np.asarray(F, np.int64), S.tocsr(), np.zeros(len(F), np.int64) if panel is None else panel
    def keep(s, m): # faces
        F = s.F[m]; u, i = np.unique(F, return_inverse=True); return Piece(s.P[u], i.reshape(F.shape), s.S[u], s.panel[m])
def from_body(V, Q, mask): F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); F = F[mask[F].all(1)]; return Piece(V, F, sp.identity(len(V), format='csr')).keep(np.ones(len(F), bool))
def cut(c, f, bit=None, keep=None):
    """Splits triangles along f = 0 (f in metres, one per vertex). keep=1: only the side where f > 0. bit: that side's panels get the bit."""
    f = f.copy(); e = np.sort(c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); l = np.linalg.norm(c.P[e[:, 0]] - c.P[e[:, 1]], axis=1); m = np.full(len(c.P), 1e9); np.minimum.at(m, e[:, 0], l); np.minimum.at(m, e[:, 1], l); f[np.abs(f) < .16 * m] = 0; g = np.sign(f); F, P = c.F, c.P; G = g[F]; mix = (G.max(1) > 0) & (G.min(1) < 0)
    side = np.where(G.sum(1) > 0, 1, np.where(G.sum(1) < 0, -1, 0)); nf, np_, ns = [F[~mix]], [side[~mix]], [c.panel[~mix]]
    if mix.any():
        M = F[mix]; E = np.sort(M[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); x = g[E[:, 0]] * g[E[:, 1]] < 0; ue, inv = np.unique(E[x], axis=0, return_inverse=True); t = f[ue[:, 0]] / (f[ue[:, 0]] - f[ue[:, 1]]); newP = P[ue[:, 0]] * (1 - t)[:, None] + P[ue[:, 1]] * t[:, None]; newS = sp.diags(1 - t) @ c.S[ue[:, 0]] + sp.diags(t) @ c.S[ue[:, 1]]; at = -np.ones(len(E), int); at[x] = inv.ravel() + len(P); at = at.reshape(-1, 3); pan = c.panel[mix]
        for tri, a, p in zip(M, at, pan):
            k = int((a >= 0).sum())
            if k == 2: i = int(np.where(a < 0)[0][0]); q, r, s_ = tri[(i + 2) % 3], tri[i], tri[(i + 1) % 3]; m1, m2 = a[(i + 2) % 3], a[(i + 1) % 3]; nf.append(np.array([[q, m1, m2], [m1, r, s_], [m1, s_, m2]])); sg = int(g[q]); np_.append(np.array([sg, -sg, -sg])); ns.append(np.array([p] * 3)) # q alone on its side
            elif k == 1: i = int(np.where(a >= 0)[0][0]); q, r, s_ = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]; nf.append(np.array([[q, a[i], s_], [a[i], r, s_]])); np_.append(np.array([int(g[q]), int(g[r])])); ns.append(np.array([p] * 2))
        P = np.concatenate([P, newP]); S = sp.vstack([c.S, newS]).tocsr()
    else: S = c.S
    F = np.concatenate(nf); side = np.concatenate(np_); pan = np.concatenate(ns); o = Piece(P, F, S, pan + (0 if bit is None else (side > 0) * bit)); return o.keep(side > 0) if keep else o
def part(c, m, where):
    """Opens the cloth: vertices shared by the faces m and the others, where where(P) holds, are doubled so that the two sides can move apart."""
    a, b = np.unique(c.F[m]), np.unique(c.F[~m]); v = np.intersect1d(a, b); v = v[where(c.P[v])]; new = np.full(len(c.P), -1); new[v] = np.arange(len(v)) + len(c.P); F = c.F.copy(); G = F[m]; F[m] = np.where(new[G] >= 0, new[G], G); return Piece(np.concatenate([c.P, c.P[v]]), F, sp.vstack([c.S, c.S[v]]), c.panel)
def subdivide(c, uv=None):
    e = np.sort(c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); ue, inv = np.unique(e, axis=0, return_inverse=True); m = inv.reshape(-1, 3) + len(c.P); F = c.F; P = np.concatenate([c.P, c.P[ue].mean(1)]); S = sp.vstack([c.S, (c.S[ue[:, 0]] + c.S[ue[:, 1]]) * .5]).tocsr(); N = np.concatenate([np.c_[F[:, 0], m[:, 0], m[:, 2]], np.c_[m[:, 0], F[:, 1], m[:, 1]], np.c_[m[:, 2], m[:, 1], F[:, 2]], np.c_[m[:, 0], m[:, 1], m[:, 2]]]); o = Piece(P, N, S, np.tile(c.panel, 4))
    if uv is None: return o
    a, b, d = uv[:, 0], uv[:, 1], uv[:, 2]; ab, bd, da = (a + b) / 2, (b + d) / 2, (d + a) / 2; return o, np.concatenate([np.stack(x, 1) for x in ((a, ab, da), (ab, b, bd), (da, bd, d), (ab, bd, da))])
def edges(F): e = np.sort(F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); return np.unique(e, axis=0, return_counts=True)
def bends(F):
    """Pairs of vertices across each inner edge."""
    e = F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2); o = F[:, [2, 0, 1]].ravel(); k = np.sort(e, 1); i = np.lexsort((k[:, 1], k[:, 0])); k, o = k[i], o[i]; s = (k[1:] == k[:-1]).all(1); return np.c_[o[:-1][s], o[1:][s]]
def smooth(P, F, it, lam=.5, fix=None):
    e, _ = edges(F); n = len(P); A = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(it): q = P + lam * (A @ P - P); P = q if fix is None else np.where(fix[:, None], P, q)
    return P
def smooth_border(P, F, it=12):
    """Evens out the open edges only, so that a cut line runs clean."""
    e = border(F); n = len(P); c = np.zeros(n); np.add.at(c, e.ravel(), 1); m = c == 2; P = P.copy()
    for _ in range(it): s = np.zeros_like(P); np.add.at(s, e[:, 0], P[e[:, 1]]); np.add.at(s, e[:, 1], P[e[:, 0]]); P[m] = P[m] * .5 + s[m] * .25
    return P
def clean_edges(P, F, it=60):
    """After draping: every open edge as one even curve, and the cloth just inside it follows."""
    q = smooth_border(P, F, it); b = np.unique(border(F)); from_ = P[b]; d, j = cKDTree(from_).query(P, 6); w = np.exp(-(d / .006) ** 2); m = ((q[b] - from_)[j] * w[..., None]).sum(1) / np.maximum(w.sum(1, keepdims=True), 1e-9) * np.exp(-(d[:, :1] / .010) ** 2); o = P + m; o[b] = q[b]; return o
def neighbours(F):
    """Pairs of triangles that share an edge, and that edge."""
    e = F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2); k = np.sort(e, 1); fi = np.repeat(np.arange(len(F)), 3); o = np.lexsort((k[:, 1], k[:, 0])); s = (k[o][1:] == k[o][:-1]).all(1); return fi[o][:-1][s], fi[o][1:][s], k[o][1:][s]
def tidy(c, least=.0030):
    """Gives scraps of pattern smaller than `least` square metres to the piece they share most edge with."""
    a, b, e = neighbours(c.F); el = np.linalg.norm(c.P[e[:, 0]] - c.P[e[:, 1]], axis=1); ar = np.linalg.norm(np.cross(c.P[c.F[:, 1]] - c.P[c.F[:, 0]], c.P[c.F[:, 2]] - c.P[c.F[:, 0]]), axis=1) / 2; n = len(c.F)
    for _ in range(60):
        s = c.panel[a] == c.panel[b]; k, lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(s.sum()), (a[s], b[s])), (n, n)), directed=False); size = np.bincount(lab, ar, k); touch = ~s; small = [l for l in np.argsort(size) if size[l] < least]; done = True
        for l in small:
            m = touch & ((lab[a] == l) ^ (lab[b] == l))
            if not m.any(): continue
            other = np.where(lab[a[m]] == l, b[m], a[m]); w = np.bincount(lab[other], el[m], k); c.panel[lab == l] = c.panel[np.where(lab == w.argmax())[0][0]]; done = False; break
        if done: break
    return c
def seam_lines(P, F, panel, it=30, relax=6):
    """Draws every seam and edge as a clean curve: points on a line slide to the middle of their neighbours on it, corners stay; then the cloth between evens out."""
    a, b, e = neighbours(F); L = np.concatenate([e[panel[a] != panel[b]], border(F)]); n = len(P); c = np.zeros(n); np.add.at(c, L.ravel(), 1); m = c == 2; P = P.copy()
    for _ in range(it): s = np.zeros_like(P); np.add.at(s, L[:, 0], P[L[:, 1]]); np.add.at(s, L[:, 1], P[L[:, 0]]); P[m] = P[m] * .5 + s[m] * .25
    return smooth(P, F, relax, .5, c > 0)
def even(c, f, it=8):
    """A field over the cloth, smoothed, so that a line cut along it does not jitter."""
    return smooth(np.repeat(f[:, None], 3, 1), c.F, it)[:, 0]
def vnormals(P, F): c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P); [np.add.at(N, F[:, k], c) for k in range(3)]; return _n(N)
def border(F): e, n = edges(F); return e[n == 1]
def loops(F):
    """Open edges as ordered loops, walking with the cloth's own direction."""
    h = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = set(map(tuple, h.tolist())); nx = {a: b for a, b in s if (b, a) not in s}; out = []
    while nx:
        a = next(iter(nx)); l = [a]
        while l[-1] in nx: l.append(nx.pop(l[-1]))
        out.append(np.array(l[:-1] if l[0] == l[-1] else l))
    return sorted(out, key=len, reverse=True)

def flatten(P, F, up):
    """Least squares conformal map of one piece, in metres, `up` (per vertex) running up the page."""
    u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); p = P[u]; n = len(p); a, b, c = p[F[:, 0]], p[F[:, 1]], p[F[:, 2]]; x1 = np.linalg.norm(b - a, axis=1); ex = (b - a) / np.maximum(x1, 1e-12)[:, None]; x2 = ((c - a) * ex).sum(1); y2 = np.linalg.norm((c - a) - x2[:, None] * ex, axis=1); area = np.maximum(x1 * y2, 1e-12); w = 1 / np.sqrt(area); W = [(x2 - x1) + 1j * y2, -x2 - 1j * y2, x1 + 0j]; m = len(F); r = np.tile(np.arange(m), 3); M = sp.coo_matrix((np.concatenate([q * w for q in W]), (r, F.T.ravel())), (m, n)).tocsr()
    h = up[u]; i, j = int(h.argmin()), int(h.argmax()); d = np.linalg.norm(p[i] - p[j]); free = np.setdiff1d(np.arange(n), [i, j]); z = np.zeros(n, complex); z[j] = 1j * d; A = sp.vstack([sp.hstack([M.real, -M.imag]), sp.hstack([M.imag, M.real])]).tocsr(); fi = np.r_[free, free + n]; k = np.r_[z.real, z.imag]; rhs = -A @ k; A = A[:, fi]; s = sl.spsolve((A.T @ A + 1e-12 * sp.identity(A.shape[1])).tocsc(), A.T @ rhs); z[free] = s[:len(free)] + 1j * s[len(free):]
    uv = np.c_[z.real, z.imag]; t = uv[F]; a2 = np.abs((t[:, 1, 0] - t[:, 0, 0]) * (t[:, 2, 1] - t[:, 0, 1]) - (t[:, 2, 0] - t[:, 0, 0]) * (t[:, 1, 1] - t[:, 0, 1])).sum(); uv *= np.sqrt(area.sum() / max(a2, 1e-12)); g = np.linalg.lstsq(np.c_[uv, np.ones(n)], h, rcond=None)[0][:2]; an = np.arctan2(g[0], g[1]); R = np.array([[np.cos(an), -np.sin(an)], [np.sin(an), np.cos(an)]]); return u, uv @ R.T
def layout(c, up, margin=.012, aspect=1.0):
    """Flattens every connected pattern piece and packs them. Returns uv [faces, 3, 2] in 0..1 of a square (or aspect: width over height), and how many metres its height is."""
    n = len(c.F); e = c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2); k = np.sort(e, 1); fi = np.repeat(np.arange(n), 3); o = np.lexsort((k[:, 1], k[:, 0])); s = (k[o][1:] == k[o][:-1]).all(1); a, b = fi[o][:-1][s], fi[o][1:][s]; s = c.panel[a] == c.panel[b]; _, lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(s.sum()), (a[s], b[s])), (n, n)), directed=False); UV = np.zeros((n, 3, 2)); boxes = []
    for l in range(lab.max() + 1):
        m = lab == l; u, uv = flatten(c.P, c.F[m], up); uv -= uv.min(0); i = np.searchsorted(u, c.F[m]); UV[m] = uv[i]; boxes.append((uv.max(0) + margin, m))
    boxes.sort(key=lambda b: -b[0][1]); area = sum(b[0][0] * b[0][1] for b in boxes); H = (area / aspect) ** .5
    while True:
        x = y = row = 0; pos = []; ok = True
        for (w, h), m in boxes:
            if x + w > H * aspect: x = 0; y += row; row = 0
            if y + h > H or w > H * aspect: ok = False; break
            pos.append((x, y)); x += w; row = max(row, h)
        if ok: break
        H *= 1.03
    for (px, py), (_, m) in zip(pos, boxes): UV[m] += [px + margin / 2, py + margin / 2]
    c.piece = lab; return UV / [H * aspect, H], H

@nb.njit(cache=True, fastmath=True)
def _solve(x, v, w, E, L, ke, B, LB, kb, cp, cn, ct, mu, pin, pk, steps, sub, dt, g, damp):
    n = len(x); h = dt / sub; p = x.copy(); ae = ke / (h * h); ab = kb / (h * h)
    for s in range(steps * sub):
        for i in range(n):
            for k in range(3): v[i, k] = v[i, k] * (1 - damp * h) + (g if k == 1 else 0.) * h * (1. if w[i] > 0 else 0.); p[i, k] = x[i, k]; x[i, k] += v[i, k] * h
        for it in range(2):
            for q in range(len(E)):
                i, j = E[q]; d0, d1, d2 = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]; l = (d0 * d0 + d1 * d1 + d2 * d2) ** .5 + 1e-12; ww = w[i] + w[j]
                if ww == 0: continue
                c = (l - L[q]); a = ae[q] * (1. if c > 0 else 6.); c = c / (ww + a) / l; x[i, 0] -= w[i] * c * d0; x[i, 1] -= w[i] * c * d1; x[i, 2] -= w[i] * c * d2; x[j, 0] += w[j] * c * d0; x[j, 1] += w[j] * c * d1; x[j, 2] += w[j] * c * d2
            for q in range(len(B)):
                i, j = B[q]; d0, d1, d2 = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]; l = (d0 * d0 + d1 * d1 + d2 * d2) ** .5 + 1e-12; ww = w[i] + w[j]
                if ww == 0 or l >= LB[q]: continue
                c = (l - LB[q]) / (ww + ab[q]) / l; x[i, 0] -= w[i] * c * d0; x[i, 1] -= w[i] * c * d1; x[i, 2] -= w[i] * c * d2; x[j, 0] += w[j] * c * d0; x[j, 1] += w[j] * c * d1; x[j, 2] += w[j] * c * d2
        for i in range(n):
            if pk[i] > 0:
                for k in range(3): x[i, k] += (pin[i, k] - x[i, k]) * pk[i]
            d = (x[i, 0] - cp[i, 0]) * cn[i, 0] + (x[i, 1] - cp[i, 1]) * cn[i, 1] + (x[i, 2] - cp[i, 2]) * cn[i, 2] - ct[i]
            if d < 0 and d > -.06:
                m0, m1, m2 = x[i, 0] - p[i, 0], x[i, 1] - p[i, 1], x[i, 2] - p[i, 2]; mn = m0 * cn[i, 0] + m1 * cn[i, 1] + m2 * cn[i, 2]
                x[i, 0] -= d * cn[i, 0] + mu * (m0 - mn * cn[i, 0]); x[i, 1] -= d * cn[i, 1] + mu * (m1 - mn * cn[i, 1]); x[i, 2] -= d * cn[i, 2] + mu * (m2 - mn * cn[i, 2])
            for k in range(3): v[i, k] = (x[i, k] - p[i, k]) / h
    return x
def drape(x, F, rest, col, colN, gap, stretch=2e-7, bend=2e-5, bend_rest=1.0, seams=None, pucker=.97, mu=.35, pin=None, pk=None, frames=60, sub=8, gravity=-9.8, damp=3., look=4):
    """x: start; rest(i, j): rest length of the edge between two vertices (arrays); col, colN: points of what is worn below and their normals; gap: how far to stay off. stretch, bend: compliance (0 = steel)."""
    E, _ = edges(F); B = bends(F); L = rest(E[:, 0], E[:, 1]); LB = rest(B[:, 0], B[:, 1]) * bend_rest; ke = np.full(len(E), stretch)
    if seams is not None: s = seams[E[:, 0]] & seams[E[:, 1]]; L = np.where(s, L * pucker, L); ke[s] *= .1
    r = np.random.default_rng(0); i = r.permutation(len(E)); E, L, ke = E[i], L[i], ke[i]; j = r.permutation(len(B)); B, LB = B[j], LB[j]; n = len(x); x = x.copy(); v = np.zeros_like(x); t = cKDTree(col); pin = x.copy() if pin is None else pin; pk = np.zeros(n) if pk is None else pk; w = np.ones(n); gap = np.broadcast_to(np.asarray(gap, float), n).copy()
    for f in range(0, frames, look):
        d, k = t.query(x, 6); a = 1 / (d ** 2 + 4e-6); a /= a.sum(1, keepdims=True); cp = (col[k] * a[..., None]).sum(1); cn = _n((colN[k] * a[..., None]).sum(1)); x = _solve(x, v, w, E, L, ke, B, LB, np.full(len(B), bend), cp, cn, gap, mu, pin, pk, look, sub, 1 / 60, gravity, damp)
    return x
