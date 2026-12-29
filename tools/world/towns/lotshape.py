"""What ringlots.py and ringaisles.py share: a mask into pieces, a piece into an outline with only right angles."""
import numpy as np
def box(a, r):  # mean over (2r+1) squares, edges held
    p = np.pad(a.astype(np.float64), r + 1, mode='edge'); c = p.cumsum(0).cumsum(1); k = 2 * r + 1; n = a.shape
    return (c[k:k + n[0], k:k + n[1]] - c[:n[0], k:k + n[1]] - c[k:k + n[0], :n[1]] + c[:n[0], :n[1]]) / (k * k)
def label(m):  # pieces of a mask, by rows and a union-find
    H, W = m.shape; L = np.zeros((H, W), np.int32); par = [0]
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    prev = []
    for y in range(H):
        row = np.flatnonzero(np.diff(np.concatenate(([0], m[y].astype(np.int8), [0])))); cur = []
        for a, b in zip(row[::2], row[1::2]):
            ids = [f(q[2]) for q in prev if q[0] < b and q[1] > a]; t = min(ids) if ids else len(par)
            if not ids: par.append(t)
            for i in ids: par[i] = t
            cur.append((a, b, t)); L[y, a:b] = t
        prev = cur
    root = np.array([f(i) for i in range(len(par))]); return root[L]
def outline(g):  # the borders of the filled cells of a grid, as loops of corner points; inside on the left
    H, W = g.shape; nxt = {}
    F = lambda j, i: 0 <= j < H and 0 <= i < W and g[j, i]
    for j, i in zip(*np.nonzero(g)):
        if not F(j - 1, i): nxt.setdefault((i, j), []).append((i + 1, j))
        if not F(j, i + 1): nxt.setdefault((i + 1, j), []).append((i + 1, j + 1))
        if not F(j + 1, i): nxt.setdefault((i + 1, j + 1), []).append((i, j + 1))
        if not F(j, i - 1): nxt.setdefault((i, j + 1), []).append((i, j))
    out = []
    while nxt:
        s = next(iter(nxt)); p = [s]; q = s; d = None
        while True:
            c = nxt[q]; k = 0
            if len(c) > 1 and d: k = min(range(len(c)), key=lambda a: (d[0] * (c[a][1] - q[1]) - d[1] * (c[a][0] - q[0])) * -1)
            n = c.pop(k)
            if not c: del nxt[q]
            d = (n[0] - q[0], n[1] - q[1]); q = n
            if q == s: break
            p.append(q)
        out.append([p[i] for i in range(len(p)) if (p[i][0] - p[i - 1][0]) * (p[(i + 1) % len(p)][1] - p[i][1]) != (p[i][1] - p[i - 1][1]) * (p[(i + 1) % len(p)][0] - p[i][0])])
    return out
def square(f, least):  # f: corners with only right angles, in cells. The shortest side goes, its neighbours drawn onto one line, till none is shorter than least
    f = [list(p) for p in f]
    while len(f) > 4:
        n = len(f); L = [abs(f[i][0] - f[(i + 1) % n][0]) + abs(f[i][1] - f[(i + 1) % n][1]) for i in range(n)]; i = min(range(n), key=lambda k: L[k])
        if L[i] >= least: break
        a, b, c, d = (i - 1) % n, i, (i + 1) % n, (i + 2) % n; k = 0 if f[b][1] == f[c][1] else 1  # the side runs along axis k; the ones beside it stand at f[b][k] and f[c][k]
        v = f[b][k] if L[a] >= L[c] else f[c][k]; f[a][k] = f[b][k] = f[c][k] = f[d][k] = v
        g = [f[j] for j in range(n) if f[j] != f[j - 1]]; m = len(g); f = [g[j] for j in range(m) if not ((g[j - 1][0] == g[j][0] == g[(j + 1) % m][0]) or (g[j - 1][1] == g[j][1] == g[(j + 1) % m][1]))]
        if len(f) < 4: return []
    return [tuple(p) for p in f]
area = lambda f: abs(sum(f[i][0] * f[(i + 1) % len(f)][1] - f[(i + 1) % len(f)][0] * f[i][1] for i in range(len(f)))) / 2

inside = lambda x, z, f: sum(1 for i in range(0, len(f), 2) if (f[i + 1] > z) != (f[i - 1] > z) and x < (f[i - 2] - f[i]) * (z - f[i + 1]) / (f[i - 1] - f[i + 1]) + f[i]) % 2 == 1
