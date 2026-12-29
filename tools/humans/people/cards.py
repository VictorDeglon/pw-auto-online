"""Hair cards from the person's own strands: every lock becomes one to three strips that follow it, wearing pictures drawn from real locks; brows and lashes become strips on the brow and the lids.
make(folder, d, k) -> dict(P, N, UV, F, tex): one mesh, one RGBA picture (colour already in it)."""
import os, numpy as np, cv2
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
WIDE = (.0045, .009, .02)  # half a strip's width (m), about, by level of detail
SEG = ((.055, 6), (.036, 5), (.022, 4), (.012, 3), (0, 2))  # a card's pieces by its length (m): short hair at the sides hardly bends
def tone(mel, red):
    """Linear colour of hair in bulk: from blond at melanin .2 to black at 1, along pigment's own (logarithmic) scale."""
    t = np.clip((mel - .2) / .8, 0, 1); return np.exp(np.log([.36, .23, .115]) * (1 - t) + np.log([.014, .010, .0085]) * t) * [1 + .45 * red, 1, 1 - .25 * red]
def tile(U, W, shade, w, h, thick, S=3):
    """Draws strands given as (across, along) in 0..1 into a w by h picture: (shade, coverage)."""
    a = np.zeros((h * S, w * S), np.float32); c = np.zeros_like(a); o = np.argsort(shade + np.random.default_rng(0).normal(size=len(shade)) * .1)
    for i in o:
        p = np.int32(np.c_[U[i] * w * S, W[i] * h * S] * 16); t = max(1, int(round(thick * S))); cv2.polylines(c, [p[:, None]], False, 1., t, cv2.LINE_AA, 4); cv2.polylines(a, [p[:, None]], False, float(shade[i]), t, cv2.LINE_8, 4)
    c = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); m = (a > 0).astype(np.float32); s = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA) / np.maximum(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), .02); hole = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA) < .02
    if hole.any() and not hole.all(): s = np.float32(cv2.inpaint(np.uint8(np.clip(s, 0, 1.6) / 1.6 * 255), np.uint8(hole), 3, cv2.INPAINT_TELEA)) / 255 * 1.6
    return s, np.clip(c, 0, 1)
def strip(C, side, half, nrm, v):
    """A ribbon along C: points, normals, uv (0..1), triangles; v: how far along the lock each point is."""
    n = len(C); P = np.stack([C - side * half[:, None], C + side * half[:, None]], 1).reshape(-1, 3); UV = np.stack([np.c_[np.zeros(n), v], np.c_[np.ones(n), v]], 1).reshape(-1, 2); i = np.arange(n - 1) * 2; F = np.concatenate([np.c_[i, i + 1, i + 3], np.c_[i, i + 3, i + 2]]); return P, np.repeat(nrm, 2, 0), UV, F
FUZZ = .0127  # metres in the file's largest number
def fuzz(D, P):
    """Hair too short for strips, and the short beginnings under them: for each point of the skin where the hairs around it lead (direction times length, metres) and how densely they stand (0..1).
    The game draws it as a stack of thin shells with a dot for every hair (looks.js). Hair over 22 mm keeps a third: strips take over there."""
    from scipy.spatial import cKDTree
    out = np.zeros((len(P), 4))
    for f, least in (('hair', 0.), ('beard', .0018)):
        if not os.path.exists(D + f + '.npz'): continue
        S = np.load(D + f + '.npz')['P'].astype(float)
        if len(S) < 50: continue
        s = np.linalg.norm(np.diff(S, axis=1), axis=2).cumsum(1); L = s[:, -1]; at = np.minimum((s < .008).sum(1), S.shape[1] - 2); way = _n(S[np.arange(len(S)), at + 1] - S[:, 0]); r, j = cKDTree(S[:, 0]).query(P, 16); full = 16 / np.pi / np.median(cKDTree(S[:, 0]).query(S[::97, 0], 16)[0][:, -1]) ** 2
        den = np.clip(16 / np.pi / np.maximum(r[:, -1], 1e-4) ** 2 / full * 1.25 - .12, 0, 1); l = L[j].mean(1); l = np.minimum(.011, l) * np.where(l > .022, .35, 1); den[l < least] = 0; w = np.c_[_n(way[j].mean(1)) * l[:, None], den]; use = den > out[:, 3]; out[use] = w[use]
    out[out[:, 3] < .03] = 0; return out
def make(D, d, lod=0, res=1024):
    z = np.load(D + 'hair.npz'); P, lock = z['P'].astype(float), z['lock']; b = np.load(D + 'body.npz'); L = b['L']; V = b['V']; C0 = np.array([0, L[27, 1] + .045, V[:, 2].mean() * 0 + (L[27, 2] + V[V[:, 1] > L[27, 1]][:, 2].min()) / 2]); hd = d.get('hair', {}); rng = np.random.default_rng(3); col = tone(hd.get('melanin', .8), hd.get('redness', .3)); k = P.shape[1]
    img = np.zeros((res, res, 4), np.float32); TW, TH, COL = res // 8, res // 4, 8; out = [[], [], [], []]; tan = []; follow = []; nv = 0; groups = []
    ids = [i for i in np.unique(lock) if i >= 0]; order = np.argsort(lock, kind='stable'); st = np.searchsorted(lock[order], ids); en = np.r_[st[1:], len(lock)]
    for a, e in zip(st, en):
        s = order[a:e]
        if len(s) < 12: continue
        m = P[s].mean(0); t = _n(np.gradient(m, axis=0)); up = _n(m - C0); sd = _n(np.cross(t, up)); q = P[s] - m; ac = (q * sd).sum(-1); hh = (q * up).sum(-1).mean(1); parts = 3 if len(s) > 150 and lod == 0 else 2 if lod < 2 else 1; r = np.argsort(np.argsort(hh)) * parts // len(s)
        for j in range(parts):
            g = s[r == j]
            if len(g) <= 6: continue
            x = ac[r == j].mean(1); w = np.percentile(np.abs(ac[r == j] - x.mean()), 80); n = int(np.clip(np.ceil(w / WIDE[lod]), 1, 4)); cut = np.argsort(np.argsort(x + rng.normal(0, w * .12, len(x)))) * n // len(x)  # a wide lock is several strips side by side, or it lies there like a plank
            for q_ in range(n): (cut == q_).sum() > 6 and groups.append(g[cut == q_])
    G = []
    for g in groups:
        m = P[g].mean(0); t = _n(np.gradient(m, axis=0)); up = _n(m - C0); sd = _n(np.cross(t, up)); sd = _n(sd + sd.mean(0) * .5); ac = ((P[g] - m) * sd).sum(-1); half = np.clip(np.percentile(np.abs(ac), 88, axis=0) * 1.12, .0012, .020); G.append((g, m, up, sd, ac, half, np.linalg.norm(np.diff(m, axis=0), axis=1).sum()))
    # sixteen pictures from locks of every length; a card wears the one whose lock is most like its own
    ln = np.array([x[6] for x in G]); ex = np.argsort(ln)[np.linspace(len(G) * .04, len(G) * .96, 16).astype(int)] if G else np.zeros(0, int); exl = ln[ex] if G else ln  # (none: a shaved head, which fuzz() below covers)
    # no card ends in a straight line: its strands start and stop at their own places, the outer ones soonest
    for i, e in enumerate(ex):
        g, m, up, sd, ac, half, l = G[e]; g2 = g[rng.permutation(len(g))[:170]]; ac2 = ((P[g2] - m) * sd).sum(-1) / half * .46 + .5; sq = np.clip(np.abs(ac2[:, :1] - .5) * 2, 0, 1) ** 2; r0 = (.03 + .15 * sq) * rng.uniform(.0, 1.0, (len(g2), 1)) ** .7 + .05 * sq; r1 = 1 - (.04 + .24 * sq) * rng.uniform(.2, 1.0, (len(g2), 1)) - .06 * rng.random((len(g2), 1)); al = r0 + np.linspace(0, 1, k)[None] * (r1 - r0);  sh = rng.uniform(.30, 1.5, len(g2)); s, c = tile(np.clip(ac2, .01, .99), .012 + al * .97, sh, TW, TH, (1.15 * TW / (half.mean() * 2000) * .10 + .55) * .72); v = np.linspace(0, 1, TH)[:, None]; c = c * np.clip((1 - v) / .10, 0, 1) ** .5; s = s * (.62 + .45 * v); x, y = (i % 8) * TW, (i // 8) * TH; img[y:y + TH, x:x + TW, :3] = s[..., None] * col * (1 + .25 * v[..., None] * np.array([1.2, .9, .5])); img[y:y + TH, x:x + TW, 3] = c
    pad = 1.5 / TW
    def put(p, n, uv, f, x, y, w, h, on=None): # on: the points of the face each corner moves with (brows, lashes)
        nonlocal nv; follow.append(np.full((len(p), 3), np.nan) if on is None else on)
        uv = uv * [1 - 2 * pad, 1 - 2 * pad] + pad; out[0].append(p); out[1].append(n); out[2].append((uv * [w, h] + [x, y]) / res); out[3].append(f + nv); nv += len(p)
    for i, (g, m, up, sd, ac, half, l) in enumerate(G):
        seg = max(1, next(q for a, q in SEG if l >= a) - 2 * lod); pick = np.round(np.linspace(0, 1, seg + 1) * (k - 1)).astype(int); c = m[pick]; h = half[pick]; near = np.argsort(np.abs(np.log(exl / l)))[:4]; e = int(near[rng.integers(len(near))]); tg = _n(np.gradient(m, axis=0)); tan.append(np.repeat(tg[pick], 2, 0)); p, n, uv, f = strip(c, sd[pick], h, _n(up[pick] * .75 + _n(np.gradient(c, axis=0)) * .0 + np.array([0, .15, 0])), pick / (k - 1)); uv[:, 0] = 1 - uv[:, 0] if rng.random() < .5 else uv[:, 0]; put(p, n, uv, f, (e % 8) * TW, (e // 8) * TH, TW, TH)
    nh = sum(len(f) for f in out[3])
    # what lies under other hair is dark, and no two locks are quite alike: without that a head of hair is one lump
    A = P.reshape(-1, 3) - C0; ra = np.linalg.norm(A, axis=1); bins = lambda v, q: (np.clip(((np.arctan2(v[:, 0], v[:, 2]) / np.pi + 1) * 18).astype(int), 0, 35), np.clip(((v[:, 1] / q + 1) * 9).astype(int), 0, 17)); far = np.zeros((36, 18)); a_, b_ = bins(A, ra); o = np.argsort(ra); far[a_[o], b_[o]] = ra[o]  # how far out the hair reaches each way
    fa = np.where(far > 0, far, np.nan); fa = np.nanmean(np.stack([np.roll(fa, k_, 0) for k_ in (-1, 0, 1)]), 0); Q_ = np.concatenate(out[0]) - C0; rq = np.linalg.norm(Q_, axis=1); a_, b_ = bins(Q_, rq); deep = np.nan_to_num(fa[a_, b_] - rq); lk = np.concatenate([np.full(len(p_), rng.uniform(.78, 1.16)) for p_ in out[0]]); shade_ = (.26 + .74 * np.exp(-np.clip(deep - .003, 0, 1) / .009)) * lk
    # brows and lashes: a ribbon through the strands' own middle line, carrying a picture of exactly those strands
    y0 = 2 * TH; W2, H2 = res // 2, res // 8
    for f, sh in (('brows', .75), ('lashes', .28)):
        z = np.load(D + f + '.npz'); B = z['P'].astype(float); sgn = np.sign(B[:, 0, 0]); up_ = None
        for si in (1, -1):
            S = B[sgn == si]; parts = [S] if f == 'brows' else [S[S[:, -1, 1] >= S[:, 0, 1] - .0004], S[S[:, -1, 1] < S[:, 0, 1] - .0004]]
            for pi, s in enumerate(parts):
                if len(s) < 8: continue
                n = 11; x = s[:, 0, 0] * si; xs = np.linspace(x.min() - .0008, x.max() + .0012, n); R0 = s[:, 0]; T0 = s[:, -1]; fit = lambda A, dg: np.stack([np.polyval(np.polyfit(x, A[:, a], dg), xs) for a in range(3)], 1); root, tip = fit(R0, 4), fit(T0, 3)
                if f == 'brows': c = (root + tip) / 2; sd = _n(np.array([0, 1., 0]) - 0 * c); lo = c - sd * .0085; hi = c + sd * .0085; from scipy.spatial import cKDTree; tr = cKDTree(V); nn = b['N']; lo, hi = (q_ + 0 for q_ in (lo, hi)); 
                else: d_ = tip - root; lo = root - d_ * .06; hi = root + d_ * 1.12
                if f == 'brows':
                    for q_ in (lo, hi): dd, jj = tr.query(q_, 4); q_ += nn[jj].mean(1) * ((V[jj].mean(1) - q_) * nn[jj].mean(1)).sum(1, keepdims=True) + nn[jj].mean(1) * .0011
                X = (s[..., 0] * si - xs[0]) / (xs[-1] - xs[0]); it = lambda A, u: np.stack([np.interp(u, np.linspace(0, 1, n), A[:, a]) for a in range(3)], -1); u = np.clip(X, 0, 1)
                for _ in range(2): A, Bv = it(lo, u), it(hi, u) - it(lo, u); vv = ((s - A) * Bv).sum(-1) / (Bv ** 2).sum(-1); on = A + Bv * vv[..., None]; u = np.clip(u + (s - on)[..., 0] * si / (xs[-1] - xs[0]), 0, 1)
                kp = rng.random(len(s)) < (.42 * np.clip(1.15 - .55 * np.clip(u.mean(1), 0, 1), .4, 1) if f == 'brows' else .8); sr, cv = tile(np.clip(u, .003, .997)[kp], np.clip(1 - vv, .003, .997)[kp], rng.uniform(.6, 1.2, kp.sum()), W2, H2, .85 if f == 'brows' else .9); X0, Y0 = (0 if si > 0 else W2), y0 + (0 if f == 'brows' else H2 * (1 + pi)); img[Y0:Y0 + H2, X0:X0 + W2, :3] = sr[..., None] * col * sh; img[Y0:Y0 + H2, X0:X0 + W2, 3] = np.clip(cv * (1.15 if f == 'brows' else 1.0), 0, 1)
                uu = np.linspace(0, 1, n); rows = 5 if f == 'brows' else 2; vs_ = np.linspace(0, 1, rows); G_ = np.stack([lo + (hi - lo) * q for q in vs_], 1)  # a brow lies over the curve of its ridge: rows across, each on the skin
                if f == 'brows':
                    from scipy.spatial import cKDTree; sk = np.where(V[:, 1] > L[27, 1] - .03)[0]; tr = cKDTree(V[sk]); g_ = G_.reshape(-1, 3)
                    for _ in range(3): dd, jj = tr.query(g_, 6); wq = 1 / (dd + .0008); wq /= wq.sum(1, keepdims=True); nq = _n((b['N'][sk][jj] * wq[..., None]).sum(1)); g_ = g_ + nq * (.0012 - ((g_ - (V[sk][jj] * wq[..., None]).sum(1)) * nq).sum(1))[:, None]
                    G_ = g_.reshape(G_.shape)
                p = G_.reshape(-1, 3); uv = np.stack([np.c_[uu, np.full(n, 1 - q)] for q in vs_], 1).reshape(-1, 2); i = (np.arange(n - 1)[:, None] * rows + np.arange(rows - 1)).ravel(); F = np.concatenate([np.c_[i, i + rows, i + rows + 1], np.c_[i, i + rows + 1, i + 1]]); F = F if si > 0 else F[:, ::-1]; nr = np.tile([.0, .25, 1.], (len(p), 1)); tan.append(np.tile([si * .95, .1, -.2] if f == 'brows' else [0, .5, .85], (len(p), 1))); put(p, _n(nr), uv, F, X0, Y0, W2, H2, p if f == 'brows' else np.repeat(lo, 2, 0))
    return dict(P=np.concatenate(out[0]), N=np.concatenate(out[1]), UV=np.concatenate(out[2]), F=np.concatenate(out[3]), T=_n(np.concatenate(tan)), follow=np.concatenate(follow), C=np.r_[shade_, np.full(nv - len(shade_), .86)], tex=img, cards=len(G), hair_tris=nh)
