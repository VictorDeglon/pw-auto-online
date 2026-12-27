"""The wardrobe. Every garment is cut from a shell round the wearer's own body along real pattern lines, given room, and draped (cloth.py); trims (collar, flaps, buttons, belt, boots) are built on the draped cloth.
make(d, ...) writes cloth_NAME.npz: P, F, uv [faces, 3, 2], panel, S (weights), and the coarse mesh the game uses (its vertices are the first ones of the fine mesh)."""
import numpy as np, scipy.sparse as sp, gnm, cloth
from cloth import Piece, _n
from skin import smooth as ss
ji = lambda n: gnm.body()['joints'].index(n)
class Wearer:
    def __init__(s, V, N, Q, J):
        s.V, s.N, s.Q, s.J = V, N, Q, J; b = gnm.body(); g = b['G']; s.skin = g['skin_exterior'] > .5; W = b['skinning_weights']; grp = lambda *n: sum(W[i] for i, x in enumerate(b['joints']) if any(x.startswith(k) for k in n)); s.arm = grp('left_arm', 'left_elbow', 'left_hand', 'right_arm', 'right_elbow', 'right_hand'); s.hand = grp('left_hand', 'right_hand'); s.j = lambda n: J[ji(n)]; s.k = V[:, 1].max() / 1.708
        s.waist = s.j('hips')[1] + .088 * s.k; s.col, s.colN = V[s.skin], N[s.skin]
    def under(s, *g, feet=True): m = np.ones(len(s.col), bool) if feet else s.col[:, 1] > .10; gx, gz = np.meshgrid(np.arange(-.40, .40, .012), np.arange(-.25, .30, .012)); fl = np.stack([gx.ravel(), np.full(gx.size, -.031), gz.ravel()], 1); return np.concatenate([s.col[m], fl] + [x.get('last_P', x['P']) for x in g]), np.concatenate([s.colN[m], np.tile([0, 1., 0], (len(fl), 1))] + [x['last_N'] if 'last_N' in x else cloth.vnormals(x['P'], x['F']) for x in g])
    def along(s, P):
        """Down the arm: metres from the shoulder joint, and how far round it (0 = the outside, seen from the front)."""
        sg = np.where(P[:, 0] > 0, 1, -1); A, E, H = (np.where((sg > 0)[:, None], s.j('left_' + n), s.j('right_' + n)) for n in ('arm', 'elbow', 'hand')); d1, d2 = _n(E - A), _n(H - E); l1 = np.linalg.norm(E - A, axis=1); a, b = ((P - A) * d1).sum(1), ((P - E) * d2).sum(1); t = ss(-.03, .03, b); al = np.where(b > 0, l1 + b, np.minimum(a, l1)); q = np.where((b > 0)[:, None], P - E - b[:, None] * d2, P - A - a[:, None] * d1); return al, q, np.where((b > 0)[:, None], d2, d1), l1 + np.linalg.norm(H - E, axis=1)
def stretch_rest(P0, dirs, a, b):
    """Rest lengths from the shell P0, a times longer along dirs and b times across."""
    def f(i, j): e = P0[i] - P0[j]; d = _n(dirs[i] + dirs[j]); al = (e * d).sum(1); ac2 = np.maximum((e * e).sum(1) - al ** 2, 0); A, B = (a[i] + a[j]) / 2, (b[i] + b[j]) / 2; return np.sqrt((al * A) ** 2 + ac2 * B * B)
    return f
def two_stage(c, x, col, colN, gap, dirs, a, b, seam, uv, frames=(70, 45, 0), pin=None, tags=None, **k):
    """Drapes the coarse cloth, then finer and finer: big folds first, creases after."""
    P0 = c.P; tags = np.zeros(len(P0), int) if tags is None else tags; x = cloth.drape(x, c.F, stretch_rest(P0, dirs, a, b), col, colN, gap, frames=frames[0], seams=seam, pk=pin, **k)
    for fr in frames[1:]:
        e = np.sort(c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); ue = np.unique(e, axis=0); mid = lambda v: np.concatenate([v, (v[ue[:, 0]] + v[ue[:, 1]]) / 2]); f2, uv = cloth.subdivide(c, uv); x0 = mid(x); dirs, a, b, gap = _n(mid(dirs)), mid(a), mid(b), mid(np.broadcast_to(gap, len(c.P)).astype(float)); seam = np.r_[seam, seam[ue[:, 0]] & seam[ue[:, 1]]]; tags = np.r_[tags, tags[ue[:, 0]] & tags[ue[:, 1]]]; pin = None if pin is None else mid(pin)
        n = cloth.vnormals(x0, f2.F); x0 = cloth.smooth(x0, f2.F, 1, .4); c = f2; x = cloth.drape(x0, c.F, stretch_rest(c.P, dirs, a, b), col, colN, gap, frames=fr, seams=seam, pk=pin, **{**k, 'bend': k.get('bend', 2e-5) * 1.5}) if fr else x0
    return c, x, uv, dict(seam=seam, tags=tags)
def done(name, coarse, fine, x, uv0, uv1, H, **k): nb = len(coarse.P); return dict(name=name, P=x, F=fine.F, uv=uv1, panel=fine.panel, S=fine.S, F0=coarse.F, uv0=uv0, n0=nb, metres=H, rest=fine.P, **k)

def henley(w, d):
    V, N, J = w.V, w.N, w.J; m = w.skin & (V[:, 1] > w.waist - .08) & (V[:, 1] < w.j('neck')[1] + .08) & (w.hand < .5); c = cloth.from_body(V, w.Q, m); f = lambda: c.P; k = w.k; ny = w.j('neck')[1]; rho = lambda P: np.hypot(P[:, 0], (P[:, 2] + .004) * .92); line = lambda P: ny + .004 - .50 * np.minimum(P[:, 2] + .005, 0) - .14 * np.maximum(P[:, 2] + .005, 0) + 5.5 * P[:, 0] ** 2; L, _, _, tot = w.along(c.P)
    c = cloth.cut(c, line(c.P) - c.P[:, 1], keep=1); c = cloth.cut(c, c.P[:, 1] - (w.waist - .040), keep=1); neck = lambda P: np.abs(line(P) - P[:, 1]) < 2e-4; L, _, _, _ = w.along(c.P); arm = lambda P: (np.abs(P[:, 0]) - (np.abs(w.j('left_arm')[0]) + .012 + .28 * (P[:, 1] - w.j('left_arm')[1]))); s = d.get('sleeve', 'short'); lim = .20 if s == 'short' else .47; c = cloth.cut(c, np.where(arm(c.P) > 0, lim * k - L, .1), keep=1)
    c = cloth.cut(c, arm(c.P), bit=1); pl = lambda P: np.where((P[:, 2] > .02) & (P[:, 1] > ny - .175), .017 - np.abs(P[:, 0]), -.05); c = cloth.cut(c, pl(c.P), bit=16); c = cloth.cut(c, np.where(c.P[:, 2] > .02, c.P[:, 1] - (ny - .165), .05), bit=32); c = cloth.cut(c, c.P[:, 2] + .012, bit=2); plk = ((c.panel & 48) == 48) & ((c.panel & 1) == 0); c.panel = np.where(c.panel & 1, 1 + (c.panel & 2), (c.panel & 2)); c.panel = np.where(plk, 8, c.panel); c.panel = c.panel + 4 * ((c.P[c.F].mean(1)[:, 0] > 0) & ((c.panel & 1) > 0)); sh = cloth.smooth(c.P, c.F, 14, .5, None); n = cloth.vnormals(sh, c.F); L, q, da, _ = w.along(c.P); isarm = arm(c.P) > 0; dirs = np.where(isarm[:, None], da, [0, 1., 0]); ease = np.interp(c.P[:, 1], [w.waist - .02, w.waist + .03], [.0015, .009]); tg = neck(c.P) * 1; P0 = sh + n * ease[:, None]; P0[tg > 0] = c.P[tg > 0] + n[tg > 0] * .004; P0 = cloth.smooth_border(P0, c.F); c = cloth.tidy(c); P0 = cloth.seam_lines(P0, c.F, c.panel); c.P = P0; uv, H = cloth.layout(c, np.where(isarm, -L, c.P[:, 1])); a = np.where(isarm, 1.03, 1.035); b = np.full(len(c.P), 1.03)
    seam = np.zeros(len(c.P), bool); seam[np.unique(cloth.border(c.F))] = 1; y = c.P[:, 1]; pin = np.where(y < w.waist - .008, .5, 0) + np.where((rho(c.P) < .085 * k) & (y > ny - .06), .06, 0) + tg * .5; col, cn = w.under(); f2, x, uv2, ex = two_stage(c, P0 + n * .004, col, cn, np.interp(y, [w.waist - .012, w.waist + .012], [.0006, .0024]), dirs, a, b, seam, uv, frames=(48, 24), pin=pin, tags=tg, bend=6e-5, stretch=8e-7); x = cloth.clean_edges(x, f2.F); return done('henley', c, f2, x, uv, uv2, H, **ex)
def worn_in(w, P, x, F, amount=1., seed=5):
    """The folds denim keeps from being worn: whiskers fanning out from the crotch, smiles under the seat, creases behind the knee and a bag in front of it, a stack at the ankle. Lifts x along its normals; P is the same cloth before it was draped."""
    r = np.random.default_rng(seed); y = x[:, 1]; hip, kn, ft = (w.j('left_' + n) for n in ('leg', 'knee', 'foot')); sg = np.where(P[:, 0] > 0, 1, -1); ax = np.stack([np.interp(y, [ft[1], kn[1], hip[1]], [ft[i], kn[i], hip[i]]) for i in (0, 2)], 1); th = np.arctan2(np.abs(x[:, 0]) - ax[:, 0], x[:, 2] - ax[:, 1])  # 0 in front, + outside, +-pi behind
    noise = lambda k, s_: sum(np.sin(x @ (r.normal(size=3) * k) + r.uniform(0, 6)) for _ in range(4)) * s_ / 2; crease = lambda d, wd: np.exp(-(d / wd) ** 2) - .55 * np.exp(-((d + 1.75 * wd) / (1.15 * wd)) ** 2); span = lambda c, wd: np.exp(-((np.abs((th - c + np.pi) % (2 * np.pi) - np.pi)) / wd) ** 2); h = np.zeros(len(x)); leg = [(P[:, 0] > 0), (P[:, 0] <= 0)]
    for m in leg:
        for i in range(6): y0 = .070 + .026 * i + r.normal() * .004; c = (i % 2) * np.pi + r.normal() * .5; h += m * crease(y - y0 - .016 * np.sin(th - c + r.normal() * .4) - noise(22, .004), .0075 + .0012 * i) * span(c, 1.15 + r.uniform(0, .5)) * (.0072 - .0008 * i)  # the stack: half rings that lock into each other
        for i, (dy, c) in enumerate(((-.060, 2.7), (-.022, -2.6), (.014, 3.0), (.052, -2.9), (.085, 2.5))): h += m * crease(y - kn[1] - dy - .020 * np.cos(th - c) * (-1) ** i - noise(18, .005), .0085) * span(c, .95) * .0048
        h += m * np.exp(-((y - kn[1] + .004) / .050) ** 2) * span(0., .8) * .0050
        for a, l, am in ((8, .13, .0030), (20, .145, .0036), (33, .14, .0032), (47, .12, .0024)): a = np.radians(a + r.normal() * 2.5); q = np.stack([np.abs(x[:, 0]) - .012, y - (hip[1] - .072)], 1); u, v = q @ [np.cos(a), np.sin(a)], q @ [-np.sin(a), np.cos(a)]; h += m * (x[:, 2] > ax[:, 1]) * crease(v + .10 * u * u / .14 - noise(20, .0025), .0062) * ss(.012, .045, u) * ss(l, l * .6, u) * am
        for dy, am in ((-.098, .0044), (-.124, .0030)): h += m * crease(y - hip[1] - dy + .055 * (np.abs(np.abs(x[:, 0]) - .085) / .085) ** 2 * -.4 - noise(16, .003), .0080) * span(np.pi, .85) * am
        for i in range(5): y0 = r.uniform(ft[1] + .20, hip[1] - .16); c = r.uniform(-np.pi, np.pi); h += m * crease(y - y0 - (th - c) * r.uniform(-.035, .035) - noise(14, .006), r.uniform(.010, .016)) * span(c, r.uniform(.5, .9)) * r.uniform(.0014, .0030)  # and some that just happen
    n = cloth.vnormals(cloth.smooth(x, F, 6, .5), F); return cloth.smooth(x + n * (h * amount)[:, None], F, 1, .35)
def hem_over(w, P, hem):
    """How high the hem must sit at each point of a trouser leg to clear the boot under it: up over the instep, down at the heel."""
    H = np.full(len(P), float(hem)); b = next((g for g in w.worn if 'last_P' in g), None)
    if b is None: return H
    L, N = b['last_P'], b['last_N']; k = 72; ring = np.linspace(-np.pi, np.pi, k, endpoint=False)
    for sg, n in ((1, 'left'), (-1, 'right')):
        A, T = w.j(n + '_foot'), w.j(n + '_toe_base'); d0 = _n((T - A) * [1, 0, 1]); l0 = np.array([d0[2], 0, -d0[0]]); m = (P[:, 0] * sg > 0) & (P[:, 1] < .40); r = P[m] - A; f, s_ = r @ d0, r @ l0; ph = np.arctan2(s_, f); lo = P[m][:, 1] < P[m][:, 1].min() + .02; R = np.array([np.hypot(f, s_)[lo & (np.abs((ph - a + np.pi) % (2 * np.pi) - np.pi) < .2)].mean() for a in ring])
        q = L[(L[:, 0] * sg > 0) & (N[:, 1] > .15)] - A; qf, qs = q @ d0, q @ l0; h = np.full(k, float(hem))
        for i, a in enumerate(ring):
            for z in (-.012, 0, .008): dd = np.hypot(qf - np.cos(a) * (R[i] + z), qs - np.sin(a) * (R[i] + z)); o = dd < .009; h[i] = max(h[i], q[o, 1].max() + A[1] + .009) if o.any() else h[i]
        ker = np.hanning(9)[1:-1]; ker /= ker.sum(); h = np.maximum(np.convolve(np.r_[h[-3:], h, h[:3]], ker, 'valid'), hem); H[m] = np.interp(ph, ring, h, period=2 * np.pi)
    return H
def untuck(x, F, cp, cn, gap, y0=.19, y1=.10, it=22, rounds=5, folds=1., upto=1., seed=11):
    """The lowest hand's breadth of a trouser leg, where cloth has slipped under itself: smoothed until the tucks are gone, and kept off what is worn below. Broad folds stay."""
    from scipy.spatial import cKDTree
    w_ = ss(y0, y1, x[:, 1:2]); T = cKDTree(cp); b = np.unique(cloth.border(F))
    for r in range(rounds):
        s_ = cloth.smooth(x, F, it // (r + 1), .5); e = cloth.smooth_border(x, F, 10); s_[b] = e[b]; x = x + (s_ - x) * w_; i = np.where(w_[:, 0] > .02)[0]
        for _ in range(3): dd, j = T.query(x[i], 6); a = 1 / (dd + .002); a /= a.sum(1, keepdims=True); n = _n((cn[j] * a[..., None]).sum(1)); h = ((x[i] - (cp[j] * a[..., None]).sum(1)) * n).sum(1); x[i] += n * np.clip(gap - h, 0, .02)[:, None] * (dd[:, :1] < .05)
    # where the leg stacks on the boot: a few folds part of the way round, each leaning its own way
    n = cloth.vnormals(cloth.smooth(x, F, 6, .5), F); rng = np.random.default_rng(seed); o = np.zeros(len(x))
    for sg in (1, -1):
        m = (x[:, 0] * sg > 0) & (x[:, 1] < .40); c = x[m & (x[:, 1] < .25)].mean(0); ph = np.arctan2((x[m, 0] - c[0]) * sg, x[m, 2] - c[2]); y = x[m, 1]
        for i, at in enumerate((.105, .137, .172, .205, .245, .290)):
            if at > upto: continue
            f0 = (0, 2.6, -.9, 1.2, -2.4, .3)[i] + rng.normal() * .35; dl = (ph - f0 + np.pi) % (2 * np.pi) - np.pi; w_ = np.exp(-(dl / (1.05 + .3 * rng.random())) ** 2); u = y - at - rng.normal() * .005 - .022 * np.cos(ph + rng.normal() * .5) * (.5 + .5 * rng.random()) - .010 * np.abs(dl); wd = .0085 + .003 * rng.random(); o[m] += (.0062, .0055, .0050, .0045, .0038, .0030)[i] * folds * w_ * (np.exp(-(u / wd) ** 2) - .55 * np.exp(-((u + 1.7 * wd) / wd) ** 2))
    return x + n * o[:, None]
def jeans(w, d):
    V = w.V; k = w.k; top = w.waist; m = w.skin & (V[:, 1] < top + .05) & (V[:, 1] > .05) & (w.arm < .3); c = cloth.from_body(V, w.Q, m); hip, kn, ft = w.j('left_leg'), w.j('left_knee'), w.j('left_foot'); wl = lambda P: top - .012 * np.clip(P[:, 2] / .1, -1, 1); c = cloth.cut(c, wl(c.P) - c.P[:, 1], keep=1); c = cloth.cut(c, c.P[:, 1] - .088 * k, keep=1); ax = lambda P: np.interp(P[:, 1], [ft[1], kn[1], hip[1]], [ft[2] + .012, kn[2] - .004, hip[2] - .008])
    c = cloth.cut(c, c.P[:, 2] - ax(c.P), bit=1); c = cloth.cut(c, c.P[:, 0], bit=2); c = cloth.cut(c, c.P[:, 1] - (wl(c.P) - .042), bit=4); back = c.P[:, 2] < ax(c.P); c = cloth.cut(c, np.where(back, c.P[:, 1] - (top - .085 - .10 * (.17 - np.abs(c.P[:, 0])) * 1.6 + .02), -.05), bit=8); c.panel = np.where(c.panel & 1, c.panel & 7, c.panel)
    sh = cloth.smooth(c.P, c.F, 30, .5); sh[:, 1] = c.P[:, 1] * .9 + sh[:, 1] * .1; n = cloth.vnormals(sh, c.F); y = c.P[:, 1]; fit = d.get('fit', 1.0); ease = np.interp(y, [.0, .12, .28, kn[1] - .06, kn[1] + .06, hip[1] - .10, hip[1] + .02, top], np.array([.040, .036, .030, .026, .024, .018, .011, .0075])) * fit; crotch = np.exp(-((np.abs(c.P[:, 0]) / .05) ** 2 + ((y - hip[1] + .07) / .05) ** 2)); P0 = sh + n * (ease * (1 - .4 * crotch))[:, None]; low = y < .30 * k; hem = d.get('hem', .006); hm = hem_over(w, P0, hem); rise = (hm - hem) * (1 - d.get('break', .25)); y0_ = P0[:, 1].copy(); P0[low, 1] = .30 * k - (.30 * k - P0[low, 1]) * ((.30 * k - hem - rise) / (.30 * k - .088 * k))[low]; y = P0[:, 1]; c = cloth.tidy(c); P0 = cloth.seam_lines(P0, c.F, c.panel); c.P = P0; uv, H = cloth.layout(c, y); sg = np.sign(c.P[:, 0]); da = np.where((y > kn[1])[:, None], _n(hip - kn) * np.c_[sg, sg * 0 + 1, sg * 0 + 1], _n(kn - ft) * np.c_[sg, sg * 0 + 1, sg * 0 + 1]); a = np.interp(y, [.0, .16, .30, kn[1], hip[1] - .1, hip[1], top], [1.14, 1.18, 1.13, 1.14, 1.09, 1.07, 1.0]); a = 1 + (a - 1) * np.interp(y, [hip[1] - .1, hip[1] + .02], [d.get('stack', 1.), 1.]); b = np.interp(y, [0, kn[1], hip[1], top - .05, top], [1.0, 1.03, 1.04, 1.01, 1.0])
    seam = np.zeros(len(y), bool); e = np.sort(c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); o = np.lexsort((e[:, 1], e[:, 0])); s = (e[o][1:] == e[o][:-1]).all(1); fi = np.repeat(np.arange(len(c.F)), 3)[o]; pp = c.panel[fi]; q = s & (pp[1:] != pp[:-1]); seam[np.unique(e[o][1:][q])] = 1; seam[np.unique(cloth.border(c.F))] = 1; pin = np.where(y > top - .05, .5, 0); x = P0.copy(); lift = np.interp(y, [.0, .30], [.012, 0]) + np.clip((hm - hem) * d.get('break', .25) * (.30 * k - y) / (.30 * k - hem), 0, .1); x[:, 1] += lift; col, cn = w.under(*w.worn, feet=not any(g['name'] == 'boots' for g in w.worn)); f2, x, uv2, ex = two_stage(c, x, col, cn, .0036, da, a, b, seam, uv, frames=(70, 40), pin=pin, bend=8e-6, stretch=1e-7, pucker=.965, mu=.45); x = worn_in(w, f2.P, x, f2.F, d.get('folds', 1.)); L_ = next((g for g in w.worn if 'last_P' in g), None); x = untuck(x, f2.F, L_['last_P'], L_['last_N'], .003, folds=d.get('folds', 1.)) if L_ else x; return done('jeans', c, f2, x, uv, uv2, H, **ex)
def jacket(w, d):
    V = w.V; k = w.k; ny = w.j('neck')[1]; hem = w.waist - .065; m = w.skin & (V[:, 1] > hem - .05) & (V[:, 1] < ny + .10) & (w.hand < .97); c = cloth.from_body(V, w.Q, m); LA = np.abs(w.j('left_arm')); rho = lambda P: np.hypot(P[:, 0], (P[:, 2] + .006) * .92); line = lambda P: ny + .010 - .56 * (P[:, 2] + .005) + 6.0 * P[:, 0] ** 2; arm = lambda P: np.abs(P[:, 0]) - (LA[0] + .010 + .22 * (P[:, 1] - LA[1])) - .02 * ss(LA[1] - .03, LA[1] - .12, P[:, 1]) - .5 * ss(hem + .17, hem + .07, P[:, 1]) * (np.abs(P[:, 0]) < .33)  # the sides of the waist are not arm
    c = cloth.cut(c, line(c.P) - c.P[:, 1], keep=1); c = cloth.cut(c, np.where(arm(c.P) < 0, c.P[:, 1] - hem, .1), keep=1); L, q, da, tot = w.along(c.P); c = cloth.cut(c, np.where(arm(c.P) > 0, tot + .012 - L, .1), keep=1); c = cloth.cut(c, arm(c.P), bit=1); L, q, da, tot = w.along(c.P); A = arm(c.P) > 0
    qs = np.linalg.norm(q, axis=1); under = np.where(A, q[:, 1] + .45 * qs, c.P[:, 2] + .020); under = np.where(A, cloth.even(c, under, 14), under); c = cloth.cut(c, under, bit=2); L, q, da, tot = w.along(c.P); A = arm(c.P) > -.0005; c = cloth.cut(c, np.where(A, L - (tot + .012 - .052), -.05), bit=4); A = arm(c.P) > .0005; c = cloth.cut(c, np.where(A, -.05, hem + .045 - c.P[:, 1]), bit=8); fr = c.P[:, 2] > -.02; A = arm(c.P) > .0005; c = cloth.cut(c, np.where(A, -.05, c.P[:, 1] - np.where(fr, ny - .098, ny - .085)), bit=16); A = arm(c.P) > .0005; band = c.P[:, 1] < hem + .046; yoke = c.P[:, 1] > np.where(c.P[:, 2] > -.02, ny - .099, ny - .086)
    vx = np.abs(c.P[:, 0]) - np.interp(c.P[:, 1], [hem, ny - .098], [.060, .098]); c = cloth.cut(c, np.where(A | band | yoke, -.05, vx), bit=32); ce = c.P[c.F].mean(1); c = cloth.cut(c, np.where(c.P[:, 2] > .0, c.P[:, 0], .05), bit=64); ce = c.P[c.F].mean(1); fc = ce[:, 2] > 0; c = cloth.part(c, fc & (ce[:, 0] > 0), lambda P: (np.abs(P[:, 0]) < .003) & (P[:, 2] > .0)); c.panel = np.where((c.panel & 1) > 0, (c.panel & 7) | (128 * (c.P[c.F].mean(1)[:, 0] > 0)), c.panel)
    bv = np.zeros(len(c.P), bool); bv[np.unique(cloth.border(c.F))] = 1; tg = np.where(bv & (np.abs(line(c.P) - c.P[:, 1]) < 1e-3), 1, 0) | np.where(bv & (np.abs(c.P[:, 0]) < 1e-3) & (c.P[:, 2] > 0), 2, 0) | np.where(bv & (np.abs(c.P[:, 1] - hem) < 1e-3) & (arm(c.P) < 0), 4, 0) | np.where(bv & (arm(c.P) > .05), 8, 0); sh = cloth.smooth(c.P, c.F, 34, .5, None); b0 = np.unique(cloth.border(c.F)); sh[b0] = c.P[b0] * .5 + sh[b0] * .5; n = cloth.vnormals(sh, c.F); L, q, da, tot = w.along(c.P); ar = ss(-.02, .03, arm(c.P)); y = c.P[:, 1]; room = d.get('room', 1.0); ease = ((1 - ar) * np.interp(y, [hem, hem + .06, ny - .16, ny], [.017, .024, .018, .011]) + ar * np.interp(L / tot, [0, .25, .5, .8, .9, 1.05], [.015, .017, .017, .016, .010, .009])) * room; pit = np.exp(-((L / .06) ** 2)) * (q[:, 1] < 0); P0 = cloth.smooth_border(sh + n * ease[:, None], c.F, 8); side = np.sign(c.P[:, 0]); c = cloth.tidy(c); P0 = cloth.seam_lines(P0, c.F, c.panel); c.P = P0
    up = np.where(ar > .5, -L, y); uv, H = cloth.layout(c, up); dirs = _n(np.where((ar > .5)[:, None], da, [0, 1., 0])); a = np.where(ar > .5, np.interp(L / tot, [0, .3, .55, .85, .9], [1.03, 1.05, 1.09, 1.10, 1.0]), np.interp(y, [hem, hem + .05, ny - .1], [1.0, 1.045, 1.01])); b = np.where(ar > .5, 1.02, np.interp(y, [hem, hem + .05, ny - .1], [.985, 1.03, 1.02]))
    x = P0.copy(); z = c.P[:, 2]; front = ss(.0, .06, z) * (1 - ar) * ss(.17, .02, np.abs(c.P[:, 0])); s0 = np.where(np.abs(c.P[:, 0]) < 1e-6, 0, side); fs = np.zeros(len(x)); fl = np.asarray(sp.coo_matrix((c.P[c.F].mean(1)[:, 0].repeat(3), (c.F.ravel(), np.zeros(c.F.size, int))), (len(x), 1)).todense()).ravel(); s0 = np.sign(fl); op = d.get('open', 1.0) * np.interp(y, [hem, ny - .10, ny], [.052, .036, .020]); x[:, 0] += s0 * front * op; x[:, 2] += front * .010
    seam = np.zeros(len(y), bool); e = np.sort(c.F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); o = np.lexsort((e[:, 1], e[:, 0])); s = (e[o][1:] == e[o][:-1]).all(1); fi = np.repeat(np.arange(len(c.F)), 3)[o]; pp = c.panel[fi]; qq = s & (pp[1:] != pp[:-1]); seam[np.unique(e[o][1:][qq])] = 1; seam[np.unique(cloth.border(c.F))] = 1; pin = np.where(tg & 1, .22, 0) + np.where((front > .85) & (y < ny - .1), .035, 0); col, cn = w.under(*w.worn); f2, x, uv2, ex = two_stage(c, x, col, cn, .0045, dirs, a, b, seam, uv, frames=(70, 45), pin=pin, tags=tg, bend=5e-6, stretch=8e-8, pucker=.965, mu=.45)
    x = cloth.clean_edges(x, f2.F); return done('jacket', c, f2, x, uv, uv2, H, **ex)

def grid(nu, nv, closed=False):
    """Triangles and uv (0..1) of a nu by nv grid, v first in memory."""
    i, j = np.meshgrid(np.arange(nu if closed else nu - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); b = (((i + 1) % nu) * nv + j).ravel(); F = np.concatenate([np.c_[a, b, b + 1], np.c_[a, b + 1, a + 1]]); u = np.linspace(0, 1, nu + 1 if closed else nu); v = np.linspace(0, 1, nv); q = lambda di, dj: np.stack([u[(i + di).ravel()], v[(j + dj).ravel()]], -1); return F, np.concatenate([np.stack([q(0, 0), q(1, 0), q(1, 1)], 1), np.stack([q(0, 0), q(1, 1), q(0, 1)], 1)])
class Bag:
    """Collects small hard parts into one mesh; mat says what each is made of; near: whose skin weights it takes."""
    def __init__(s): s.P, s.F, s.U, s.M, s.n = [], [], [], [], 0
    def add(s, P, F, U, mat=0): P = np.asarray(P, float).reshape(-1, 3); s.P.append(P); s.F.append(F + s.n); s.U.append(U); s.M.append(np.full(len(F), mat)); s.n += len(P)
    def done(s, w, name, **k):
        from scipy.spatial import cKDTree
        P, F, U, M = (np.concatenate(x) for x in (s.P, s.F, s.U, s.M)); i = np.where(w.skin)[0]; dd, j = cKDTree(w.V[i]).query(P, 4); a = 1 / (dd + 1e-3); a /= a.sum(1, keepdims=True); S = sp.csr_matrix((a.ravel(), (np.repeat(np.arange(len(P)), 4), i[j].ravel())), (len(P), len(w.V))); return dict(name=name, P=P, F=F, uv=U, panel=M, S=S, F0=F, uv0=U, n0=len(P), metres=.3, hard=True, **k)
def boots(w, d):
    """Lace-up work boots (boots.py), or "style": "roper"."""
    if d.get('style') != 'roper': import boots as b; return b.build(w, d, Bag, grid)
    return roper(w, d)
def roper(w, d):
    """A roper: one loft from the shaft over the instep to the toe, a welt, a sole and a stacked heel. The ground is 30 mm under the bare foot."""
    B = Bag(); V = w.V; k = w.k
    for sg in (1, -1):
        n = 'left' if sg > 0 else 'right'; A, T, K = w.j(n + '_foot'), w.j(n + '_toe_base'), w.j(n + '_knee'); d0 = T - A; d0[1] = 0; d0 = _n(d0); l0 = np.array([d0[2], 0, -d0[0]]); ft = w.skin & (V[:, 0] * sg > 0) & (V[:, 1] < .10 * k); q = V[ft] - A; al, la = q @ d0, q @ l0; a0, a1 = al.min() - .008, al.max() + .016; ln = a1 - a0; mid = (la.min() + la.max()) / 2; leg = lambda y: (K - A) * ((y - A[1]) / (K[1] - A[1])); top = d.get('shaft', .245) * k
        t = np.linspace(0, 1, 34); g = lambda xs, ys: np.interp(t, xs, ys); sm = lambda v: np.convolve(np.pad(v, 2, mode='edge'), [.1, .25, .3, .25, .1], 'valid'); up = lambda y: leg(y) @ d0
        fy = sm(g([0, .22, .38, .50, .62, .78, .90, .97, 1], [top, .155 * k, .108 * k, .080, .056, .038, .026, .008, -.010])); fa = sm(g([0, .22, .38, .50, .62, .78, .90, .97, 1], [up(top) + .066 * k, up(.155) + .056 * k, .062 * k, a0 + ln * .52, a0 + ln * .66, a0 + ln * .82, a0 + ln * .935, a0 + ln * .985, a1])); by = sm(g([0, .18, .30, .38, .46, .60, .74, .88, 1], [top, .13 * k, .050, .012, -.002, -.010, -.021, -.021, -.014])); ba = sm(g([0, .18, .30, .38, .46, .60, .74, .88, 1], [up(top) - .062 * k, up(.13) - .046 * k, a0 + .004, a0, a0 + ln * .10, a0 + ln * .36, a0 + ln * .64, a0 + ln * .86, a1 - .001]))
        hw = sm(g([0, .20, .34, .44, .56, .70, .82, .92, .98, 1], np.array([.060, .050, .040, .038, .042, .0495, .047, .036, .020, .006]) * k)); cl = sm(g([0, .4, 1], [0, mid * .6, mid])) + (0 if True else 0); m = 40; th = np.linspace(0, 2 * np.pi, m, endpoint=False); P = []
        for i in range(len(t)):
            f, b = A + d0 * fa[i], A + d0 * ba[i]; f[1], b[1] = fy[i], by[i]; lat = leg(max(fy[i], by[i])) * [1, 0, 1]; lat = (lat @ l0) * ss(.45, .15, t[i]); c = (f + b) / 2 + l0 * (cl[i] + lat); h = (f - b) / 2; flat = ss(.36, .55, t[i]); cs, sn = np.cos(th), np.sin(th); e = np.where(cs < 0, 1 - .52 * flat, 1 - .08 * flat); rad_c = np.sign(cs) * np.abs(cs) ** e; rad_s = np.sign(sn) * np.abs(sn) ** (1 - .30 * flat * (cs < 0)); ar = 1 + .10 * sg * np.exp(-((t[i] - .78) / .16) ** 2) * (sn * sg < 0); P.append(c + h * rad_c[:, None] + l0 * (hw[i] * rad_s * ar)[:, None])
        P = np.array(P); rng = np.random.default_rng(3 + sg); N0 = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N0 = _n(N0) * -1; N0 *= np.sign((N0 * (P - P.mean(1, keepdims=True))).sum()); top_ = np.clip(np.cos(th), 0, 1)[None] ** .7; cre = sum(a * np.sin((t[:, None] - c0) * 2 * np.pi / wl + np.sin(th * 2 + p)[None] * .5) * np.exp(-((t[:, None] - c0) / s0) ** 2) for a, c0, wl, s0, p in ((.0021, .60, .055, .055, 0), (.0024, .31, .07, .07, 1), (.0012, .18, .06, .06, 2))) * (.25 + .75 * top_); P = P + N0 * cre[..., None]
        F, U = grid(len(t), m + 1); F0, _ = grid(len(t), m + 1); Pc = np.concatenate([P, P[:, :1]], 1); B.add(Pc, F if sg > 0 else F, U, 0); C = A + d0 * a1 + l0 * mid; C[1] = -.012
        # plan outline of the bottom, for welt, sole and heel
        s = np.linspace(0, 1, 40); wd = np.interp(s, [0, .03, .10, .22, .40, .58, .72, .85, .94, .985, 1], np.array([.004, .020, .031, .034, .031, .042, .0485, .043, .030, .014, .002]) * k); xl = a0 - .003 + (ln + .007) * s; out = np.concatenate([np.stack([xl, wd * (1 + .06 * (sg < 0)) + mid], 1), np.stack([xl[::-1], -wd[::-1] * (1 + .06 * (sg > 0)) + mid], 1)]); ys = np.interp(out[:, 0], a0 + ln * np.array([0, .22, .42, .62, .80, 1]), [-.002, -.004, -.011, -.020, -.021, -.013])
        def slab(o, y0, y1, grow, mat, r=.0012):
            c = o.mean(0); dr = _n(o - np.array([np.clip(o[:, 0], a0 + .03, a1 - .04), np.full(len(o), mid)]).T); rows = []
            for gr, yy in ((grow - .02, y0), (grow - r, y0), (grow, y0 - r), (grow, y1 + r), (grow - r, y1), (grow - .02, y1)): p = o + dr * gr; rows.append(A * [1, 0, 1] + d0 * p[:, :1] + l0 * p[:, 1:] + np.array([0, 1., 0]) * np.asarray(yy)[:, None])
            R = np.stack(rows, 1); R = np.concatenate([R, R[:1]]); F, U = grid(len(R), 6); B.add(R, F[:, ::-1] if sg > 0 else F[:, ::-1], U[:, ::-1], mat); q = len(R) - 1; ce = R[:q, 5].mean(0); B.add(np.concatenate([R[:q, 5], [ce]]), np.c_[np.arange(q), (np.arange(q) + 1) % q, np.full(q, q)], np.zeros((q, 3, 2)) + .5, mat)
        slab(out, ys + .004, ys - .0005, .0045, 1); slab(out, ys - .0005, ys - .0065, .0035, 2); hs = out[out[:, 0] < a0 + ln * .27]; hs = np.concatenate([hs, []]) if False else hs; i0 = np.argsort(np.arctan2(hs[:, 1] - mid, -(hs[:, 0] - (a0 + ln * .15)))); hs = hs[i0]; front = np.stack([np.full(8, a0 + ln * .27), np.linspace(hs[-1, 1], hs[0, 1], 10)[1:-1]], 1); hb = np.concatenate([hs, front]); yh = np.interp(hb[:, 0], a0 + ln * np.array([0, .27]), [-.0085, -.0115])
        for z0, z1, gr in ((0, .33, .003), (.33, .66, .0022), (.66, 1, .0014)): slab(hb, yh * (1 - z0) - .030 * z0, yh * (1 - z1) - .030 * z1, gr, 2, .0006)
    r = B.done(w, 'boots'); return r
def front(r, w):
    """Finds the draped cloth from the front: (x, y) -> point and normal."""
    from scipy.interpolate import LinearNDInterpolator
    N = cloth.vnormals(r['P'], r['F']); m = (N[:, 2] > .15) & (r['P'][:, 2] > 0); f = LinearNDInterpolator(r['P'][m][:, :2], np.c_[r['P'][m][:, 2], N[m]]); return lambda xy: (lambda o: (np.c_[xy, o[:, 0]], _n(o[:, 1:])))(f(xy))
def disc(c, n, r, h, seg=20, dome=.35):
    n = _n(np.asarray(n, float)); a = _n(np.cross(n, [0, 1, .2])); b = np.cross(n, a); prof = [(1.0, 0), (1.03, h * .4), (.96, h * .8), (.80, h), (.70, h * .86), (.4, h * (.86 + dome * .4)), (.02, h * (.86 + dome * .5))]; th = np.linspace(0, 2 * np.pi, seg + 1); P = np.array([[c + n * z + (a * np.cos(t) + b * np.sin(t)) * r * q for q, z in prof] for t in th]); F, U = grid(seg + 1, len(prof)); return P, F, U
def belt_line(P, top):
    """The run of a belt over the jeans: at(angles, v, off) -> points; v = -1..1 across its width, off metres clear of the cloth."""
    P = P[P[:, 1] > top - .08]; cz = P[:, 2].mean(); ang = np.arctan2(P[:, 0], P[:, 2] - cz); rad = np.hypot(P[:, 0], P[:, 2] - cz); knots = np.linspace(-np.pi, np.pi, 180, endpoint=False); R = np.zeros((180, 3))
    for i, p in enumerate(knots):
        near = np.abs((ang - p + np.pi) % (2 * np.pi) - np.pi) < .05
        for k, v in enumerate((-1, 0, 1)): m = near & (np.abs(P[:, 1] - (top - .021 + v * .018)) < .014); R[i, k] = rad[m].max() if m.any() else np.nan
    for k in range(3): bad = np.isnan(R[:, k]); R[bad, k] = np.interp(knots[bad], knots[~bad], R[~bad, k], period=2 * np.pi)
    ker = np.hanning(11); ker /= ker.sum(); R = np.stack([np.convolve(np.r_[R[-5:, k], R[:, k], R[:5, k]], ker, 'valid') for k in range(3)], 1)
    def at(ang, v, off):
        ang = np.atleast_1d(np.asarray(ang, float)); lo, hi = (np.interp(ang, knots, R[:, k], period=2 * np.pi) for k in (0, 2)); r = lo * (1 - v) / 2 + hi * (1 + v) / 2 + off; return np.stack([np.sin(ang) * r, top - .021 + v * .0185 - .012 * np.clip(np.cos(ang) * r / .1, -1, 1), cz + np.cos(ang) * r], -1)
    return at
def trims(w, d, out):
    """Collar, pocket flaps, buttons, belt, buckle, belt loops: built on the draped cloth."""
    G = {g['name']: g for g in w.worn}; J = G.get('jacket'); made = []
    if J is not None:
        P, tg = J['P'], J['tags']; N = cloth.vnormals(P, J['F']); nk = np.where(tg & 1)[0]; an = np.arctan2(P[nk, 0], -(P[nk, 2] + .01)); o = np.argsort(an); line = P[nk[o]]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; n = 96; u = np.linspace(0, s[-1], n); L = np.stack([np.interp(u, s, np.convolve(np.pad(line[:, k], 3, mode='edge'), np.ones(7) / 7, 'valid')) for k in range(3)], 1); e = np.abs(np.linspace(-1, 1, n)); o3 = L * [1, 0, 1] - [0, 0, -.012]; o3 = _n(o3 * [1, 0, 1]); hs = np.interp(e, [0, .6, 1], [.030, .026, .010]); hf = np.interp(e, [0, .5, .85, 1], [.058, .060, .070, .078]); m = 15; rows = []
        for v in np.linspace(0, 1, m):
            st = np.clip(v / .34, 0, 1); fa = np.clip((v - .44) / .56, 0, 1); ro = np.clip((v - .34) / .10, 0, 1); up = hs * st - .002; ou = -.004 * st + .010 * np.sin(ro * np.pi / 2) + 0 * hs; up = up + .004 * np.sin(ro * np.pi) - .001 * ro; ou = ou + fa * hf * np.interp(e, [0, 1], [.50, .72]); up = up - fa * hf * np.interp(e, [0, 1], [.80, .62]); rows.append(L + o3 * ou[:, None] + np.array([0, 1., 0]) * up[:, None])
        C = np.stack(rows, 1); F, U = grid(n, m); CP = C.reshape(-1, 3); pin = np.repeat((np.arange(m) < 6)[None], n, 0).ravel() * .6; col, cn = w.under(*w.worn); F, U = (F, U) if (np.cross(CP[F[0, 1]] - CP[F[0, 0]], CP[F[0, 2]] - CP[F[0, 0]]) @ o3[0]) > 0 else (F[:, ::-1], U[:, ::-1]); far = np.abs(CP[:, 1]) < 9; x = cloth.drape(CP, F, lambda i, j: np.linalg.norm(CP[i] - CP[j], axis=1), col, cn, np.where(pin > 0, -.02, .0055), frames=24, pin=CP, pk=pin, bend=8e-7, stretch=5e-8); B = Bag(); B.add(x, F, U, 0); r = B.done(w, 'collar', thick=.0032); r['size'] = np.array([s[-1], .12]); made.append(r)
        B = Bag(); f = front(J, w); ny = w.j('neck')[1]
        for sg in (1, -1):
            uu, vv = np.meshgrid(np.linspace(-1, 1, 19), np.linspace(0, 1, 9), indexing='ij'); W_, H_ = .058, .046; x = sg * .122 + uu * W_ * (1 - .02 * vv); y = ny - .101 - vv * (H_ + .013 * (1 - np.abs(uu)) ** 1.0) - .10 * np.abs(uu * W_ + 0) * 0 - sg * uu * .003; p, nn = f(np.c_[x.ravel(), y.ravel()]); ok = np.isfinite(p).all(1); 
            if not ok.all(): p[~ok] = np.nan_to_num(p[~ok], nan=.12); nn[~ok] = [0, 0, 1]
            nn = _n(nn.reshape(19, 9, 3) + nn.reshape(19, 9, 3).mean((0, 1)) * 2); q = p.reshape(19, 9, 3); q[..., 2] = np.maximum(q[..., 2], cv_blur(q[..., 2])); q = q + nn * (.0022 + .0016 * np.sin(vv * np.pi * .8))[..., None]; F, U = grid(19, 9); F, U = (F, U) if np.cross(q.reshape(-1, 3)[F[0, 1]] - q.reshape(-1, 3)[F[0, 0]], q.reshape(-1, 3)[F[0, 2]] - q.reshape(-1, 3)[F[0, 0]])[2] > 0 else (F[:, ::-1], U[:, ::-1]); B.add(q, F, U, 0); w.flaps = getattr(w, 'flaps', []) + [q]
        r = B.done(w, 'flaps', thick=.0026); r['size'] = np.array([.116, .06]); made.append(r); B = Bag(); fe = np.where(tg & 2)[0]; side = {}
        for sg in (1, -1):
            c = np.unique(J['F'][(J['rest'][J['F']][:, :, 0].mean(1) * sg > 0)]); v = np.intersect1d(fe, c); v = v[np.argsort(P[v, 1])]; side[sg] = P[v]
        ed = side[1]; y0, y1 = ed[:, 1].min() + .022, ed[:, 1].max() - .018
        for y in np.linspace(y0, y1, 6):
            i = np.argmin(np.abs(ed[:, 1] - y)); p0 = ed[i]; m_ = next(q for q in ((np.abs(P[:, 1] - y) < .006 * r) & (np.linalg.norm(P - p0, axis=1) < .026 * r) & (N[:, 2] > -.2 * r) for r in (1, 1.5, 2.5, 6, 30)) if q.any()); a = P[m_]; j = np.argmin(np.abs(np.linalg.norm(a - p0, axis=1) - .017)); B.add(*disc(a[j], N[m_][j], .0085, .0030), 0)
        for q in w.flaps: g = q[9, 7]; nn = _n(np.cross(q[10, 7] - q[8, 7], q[9, 8] - q[9, 6])); nn *= np.sign(nn[2]); B.add(*disc(g + nn * .0026, nn, .0078, .0028), 0)
        made.append(B.done(w, 'buttons'))
    H = G.get('henley')
    if H is not None:
        f = front(H, w); y0 = w.j('neck')[1] - .030; B = Bag(); p, nn = f(np.c_[np.zeros(3), y0 - np.array([.012, .058, .104])]); [B.add(*disc(p[i] + nn[i] * .0008, nn[i], .0056, .0020, 16, -.6), 0) for i in range(3) if np.isfinite(p[i]).all()]
        if B.n: made.append(B.done(w, 'studs'))
    T = G.get('jeans')
    if T is not None and d.get('belt', True):
        sh_ = [H['P'][np.abs(H['P'][:, 1] - (w.waist - .021)) < .034]] if H is not None else []; mk = belt_line(np.concatenate([T['P']] + sh_), w.waist); n = 180; vs = np.linspace(-1, 1, 7)
        B = Bag(); ph2 = np.linspace(-np.pi, np.pi, n + 1); q = np.stack([mk(ph2, v, .0045 - .0008 * v ** 4) for v in vs], 1); F, U = grid(n + 1, 7); B.add(q, F, U * [1, 1], 0); r = B.done(w, 'belt', thick=.0028); r['size'] = np.array([.9, .037]); made.append(r); B = Bag()
        for p in (-.62, .62, -1.9, 1.9, np.pi): x_ = np.linspace(-.006, .006, 3) / .15 + p; vv = np.linspace(-1.25, 1.25, 11); q = np.stack([mk(x_, v, .0045 + .0042 * np.clip(1 - (abs(v) / 1.25) ** 6, 0, 1)) for v in vv], 1); F, U = grid(3, 11); B.add(q, F, U, 0)
        r = B.done(w, 'loops', thick=.0016); r['size'] = np.array([.012, .05]); made.append(r); B = Bag(); c = mk(np.array([0.]), 0, .0095)[0]; nr, nt = 15, 56; rr, tt = np.meshgrid(np.linspace(0.0, 1, nr), np.linspace(0, 2 * np.pi, nt), indexing='ij'); a_, b_ = .040, .029; X, Y = rr * np.cos(tt), rr * np.sin(tt); se = (np.abs(np.cos(tt)) ** 3 + np.abs(np.sin(tt)) ** 3) ** (-1 / 3); X, Y = X * se ** .55, Y * se ** .55; star = np.clip(1 - np.hypot(X * a_, Y * b_) / (.0105 * (1 + .55 * np.cos(5 * (np.arctan2(Y * b_, X * a_) - np.pi / 2)))) , 0, 1); hz = .0030 * (1 - rr ** 2) + .0014 * np.exp(-((rr - .90) / .05) ** 2) + .0012 * np.minimum(1, star * 2.5) - .003 * (rr > .98) - .0005 * np.exp(-((rr - .78) / .03) ** 2); q = c + np.stack([X * a_, Y * b_, hz - .006 * (X * .9) ** 2], -1); F, U = grid(nr, nt); F, U = (F, U) if np.cross(q.reshape(-1, 3)[F[300, 1]] - q.reshape(-1, 3)[F[300, 0]], q.reshape(-1, 3)[F[300, 2]] - q.reshape(-1, 3)[F[300, 0]])[2] > 0 else (F[:, ::-1], U[:, ::-1]); B.add(q, F, U, 0); made.append(B.done(w, 'buckle'))
    return made
def cv_blur(a):
    import cv2; return cv2.GaussianBlur(np.float32(a), (0, 0), 1.5)
MAKE = dict(henley=henley, jeans=jeans, jacket=jacket, boots=boots)
def over(top, inner, y1, gap=.0035):
    """Lifts the cloth of `top` below height y1 clear of what is worn under it (belt, loops, jeans), spreading the lift so it hangs smoothly."""
    from scipy.spatial import cKDTree
    I = np.concatenate([g['P'] for g in inner]); P = top['P']; key = lambda A: np.c_[np.arctan2(A[:, 0], A[:, 2]) * .15, A[:, 1]]; rad = lambda A: np.hypot(A[:, 0], A[:, 2]); m = (P[:, 1] < y1 + .05) & (np.abs(P[:, 0]) < .30); i = np.where(m)[0]; r, j = cKDTree(key(I)).query(key(P[i]), 8, distance_upper_bound=.012); ri = np.where(np.isfinite(r), np.r_[rad(I), 0][j], 0).max(1); need = np.zeros(len(P)); need[i] = np.clip(ri + gap - rad(P[i]), 0, .035) * ss(y1 + .05, y1 + .01, P[i, 1])
    f = need.copy()
    for _ in range(14): f = np.maximum(need, cloth.smooth(np.repeat(f[:, None], 3, 1), top['F'], 2, .5)[:, 0])
    out = _n(P * [1, 0, 1]); top['P'] = P + out * f[:, None]; return float(need.max()), float((need > 1e-4).mean())
def make(d, V, N, Q, J, out, say=print):
    import os
    w = Wearer(V, N, Q, J); w.worn = []; o = {}; [os.remove(f'{out}/{f}') for f in os.listdir(out) if f.startswith('cloth_')]; T = {g['kind']: g.get('tint', (.3, .25, .2)) for g in d.get('clothes', [])}; T.update(collar=T.get('jacket'), flaps=T.get('jacket'), loops=T.get('jeans'), belt=(.10, .05, .025), buttons=(.45, .28, .16), buckle=(.6, .55, .45), studs=(.55, .47, .36))
    def save(r): r = dict(r); S = r.pop('S').tocsr(); np.savez(f"{out}/cloth_{r['name']}.npz", S_data=S.data, S_ind=S.indices, S_ptr=S.indptr, V=r['P'], Q=r['F'], tint=np.array(T[r['name']], float), **{k: v for k, v in r.items() if k != 'name'}); say(f"{r['name']} {len(r['P'])} vertices, {len(r['F'])} triangles, coarse {len(r['F0'])}")
    for g in sorted(d.get('clothes', []), key=lambda g: ['henley', 'boots', 'jeans', 'jacket'].index(g['kind'])): r = MAKE[g['kind']](w, g); r['open'] = np.isin(np.arange(len(r['P'])), cloth.border(r['F'])); w.worn.append(r); o[r['name']] = r; save(r)
    for r in trims(w, d, out): o[r['name']] = r; save(r)
    if {'jacket', 'jeans', 'belt'} <= set(o): a, b = over(o['jacket'], [o['belt'], o['loops'], o['jeans']], o['belt']['P'][:, 1].max()); say(f'jacket lifted over the belt: {a * 1000:.0f} mm at most, {b * 100:.0f}% of it'); save(o['jacket'])
    # what the clothes cover is left out: everything but the head, the neck above the collar line and the hands
    c = V[Q].mean(1); al, _, _, tot = w.along(c); isarm = w.arm[Q].mean(1) > .5; ny = w.j('neck')[1]; body = w.skin[Q].all(1); hide = body & np.where(isarm, al < tot - .025, c[:, 1] < ny - .055 - 1.0 * np.clip(c[:, 2] + .02, 0, .12)) if {'jacket', 'jeans'} <= set(o) else np.zeros(len(Q), bool); np.save(f'{out}/hide.npy', hide); return o
