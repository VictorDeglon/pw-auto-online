"""Lace-up work boots: an upper on one last (shaft, tongue, quarters with eyelets, vamp with creases, a stitched toe cap), laces, a welt with its row of stitches, sole and stacked heel, all in one mesh with one painted map.
The map is flat leather in metres: across = q, the way round the foot from its middle line; down = s, the way from the top of the shaft over the instep to the toe. Strips at its foot hold welt, sole, heel, laces and eyelets."""
import numpy as np
from scipy.interpolate import PchipInterpolator as pc
from scipy.ndimage import gaussian_filter as blur
from skin import smooth as ss, lin
M, S0 = .46, .010  # the map's side; where s begins in it
STRIP = dict(welt=(.094, .120), sole=(.062, .086), heel=(.034, .056), lace=(.016, .028), eyelet=(.002, .012)); ROUND = .76  # v of each strip; metres of outline across the map
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
smin = lambda a, b, k: -k * np.logaddexp(-a / k, -b / k)
def pattern(s, q, c):
    """Where a point of the upper lies: mm inside the toe cap's edge, mm inside a quarter's edge, along that edge (m), and the opening's half width."""
    sv, sc, sweep = c[:3]; aq = np.abs(q); wo = .0085 + .055 * np.clip(sv - s, 0, .14); e = sv + .007 - sweep * np.clip(aq - .016, 0, 1); a, b = aq - wo, (e - s) / np.hypot(1, sweep); return (s - sc - 1.2 * q * q) * 1000, smin(a, b, .0022) * 1000, np.where(a < b, -s, aq * np.hypot(1, sweep)), wo
def creases(s, q, c):
    """Where the vamp bends: (depth 0..1 of the valleys, the swell beside them)."""
    sv, sc = c[:2]; v = np.zeros(np.broadcast(s, q).shape); h = v.copy()
    for f, a, sk, p, wd in ((.22, .75, .10, .4, .045), (.47, 1., -.06, 1.7, .060), (.70, .85, .05, 3.1, .052), (.36, .4, -.25, 5., .030), (.86, .35, .2, 2.2, .034)): d = s - (sv + .012 + f * (sc - sv - .014) + sk * q + .0016 * np.sin(q * 150 + p) - 1.6 * q * q); k = a * np.exp(-(q / wd) ** 4); v = np.maximum(v, k * np.exp(-(d / .0020) ** 2)); h = np.maximum(h, k * np.exp(-((np.abs(d) - .0052) / .0030) ** 2))
    return v, h
def build(w, d, Bag, grid):
    B = Bag(); V, k = w.V, w.k; plan = None; last = []  # last: a smooth hull for the trousers to slide on, no laces to catch at
    for sg in (1, -1):
        n = 'left' if sg > 0 else 'right'; A, T, K = w.j(n + '_foot'), w.j(n + '_toe_base'), w.j(n + '_knee'); d0 = T - A; d0[1] = 0; d0 = _n(d0); l0 = np.array([d0[2], 0, -d0[0]]); ft = w.skin & (V[:, 0] * sg > 0) & (V[:, 1] < .10 * k); x = V[ft] - A; al, la = x @ d0, x @ l0; a0, a1 = al.min() - .009, al.max() + .017; ln = a1 - a0; mid = (la.min() + la.max()) / 2; leg = lambda y: (K - A) * ((np.asarray(y) - A[1]) / (K[1] - A[1]))[..., None]; up = lambda y: float(leg(y) @ d0); top = d.get('shaft', .20) * k; at_ = lambda f: a0 + ln * f; ac = a1 - .054
        # ---- the last: rows from the shaft to the ball of the foot, then a dome for the toe
        nm, nt, m = 190, 56, 144; u = np.linspace(0, 1, nm); g = lambda xs, ys: blur(pc(xs, ys)(u), 3, mode='nearest'); U = [0, .25, .42, .55, .68, .84, 1]
        fy, fa = g(U, [top, .150 * k, .108 * k, .083, .066, .049, .0385]), g(U, [up(top) + .066 * k, up(.150) + .056 * k, .062 * k, at_(.50), at_(.60), at_(.715), ac]); U = [0, .2, .33, .42, .50, .64, .82, 1]
        by, ba = g(U, [top, .125 * k, .050, .012, -.003, -.010, -.019, -.021]), g(U, [up(top) - .062 * k, up(.125) - .046 * k, a0 + .003, a0 + .001, at_(.10), at_(.34), at_(.60), ac]); hw = g([0, .22, .38, .48, .62, .80, 1], np.array([.058, .049, .0405, .039, .043, .0505, .0495]) * k)
        ph = np.linspace(0, np.pi / 2, nt + 1)[1:]; si = np.sin(ph); pw = lambda e: np.maximum(1 - si ** e, 0) ** (1 / e); yc = -.006
        fa, ba = np.r_[fa, ac + (a1 - ac) * si], np.r_[ba, ac + (a1 - ac) * si]; fy, by = np.r_[fy, yc + (fy[-1] - .004 * si - yc) * pw(2.5)], np.r_[by, yc + (by[-1] - yc) * pw(3.6)]; hw = np.r_[hw, hw[-1] * pw(2.25)]; t = np.r_[u, 1 + np.zeros(nt)]
        th = np.linspace(-np.pi, np.pi, m + 1); cs, sn = np.cos(th), np.sin(th); P = np.zeros((nm + nt, m + 1, 3))
        for i in range(nm + nt):
            f, b = A + d0 * fa[i], A + d0 * ba[i]; f[1], b[1] = fy[i], by[i]; side = float((leg(max(fy[i], by[i])) * [1, 0, 1]) @ l0) * ss(.45, .15, t[i]); ctr = (f + b) / 2 + l0 * (mid * np.interp(t[i], [0, .4, 1], [0, .6, 1]) + side); flat = ss(.40, .60, t[i]); e = np.where(cs < 0, 1 - .56 * flat, 1 - .14 * flat); swell = 1 + .10 * np.exp(-((fa[i] - at_(.70)) / .035) ** 2) * (sn * sg < 0) * (t[i] > .5)
            P[i] = ctr + (f - b) / 2 * (np.sign(cs) * np.abs(cs) ** e)[:, None] + l0 * (hw[i] * np.sign(sn) * np.abs(sn) ** (1 - .34 * flat * (cs < 0)) * swell)[:, None]
        lift = lambda a: .0075 * ss(at_(.70), a1 + .01, a) ** 1.5; P[..., 1] += lift((P - A) @ d0)  # the toe is off the ground
        N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N = _n(blur(N, (1, 1, 0))); N *= np.sign((N * (P - P.mean(1, keepdims=True))).sum()); N[-1] = d0
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, m // 2], axis=0), axis=1))]; seg = np.linalg.norm(np.diff(P, axis=1), axis=2); q = np.c_[np.zeros(len(P)), np.cumsum(seg, 1)]; q -= q[:, [m // 2]]; S = np.repeat(s[:, None], m + 1, 1)
        sv, sc = np.interp(at_(.585), fa[nm // 3:], s[nm // 3:]), np.interp(a1 - .060, fa[nm // 3:], s[nm // 3:]); c = np.array([sv, sc, .62]); plan = c if plan is None else plan; dc, dq, _, wo = pattern(S, q, c); v, h = creases(S, q, c); tong = ss(0, -1.2, dq) * (s[:, None] < sv + .004) * (np.abs(q) < wo + .001); P0 = P
        P = P + N * (.0014 * ss(-1, 1, dc) + .0015 * ss(-1, 1, dq) - .0010 * tong - .0019 * blur(v, .7) + .0010 * h + .0012 * np.sin(S * 95 + q * 20) * ss(sv - .03, sv - .07, S))[..., None]; P[-1] = P[-1].mean(0)
        F, UV = grid(len(P), m + 1); uv = np.stack([.5 + q / M, 1 - (S + S0) / M], -1).reshape(-1, 2); cc = P[F // (m + 1), F % (m + 1)] if False else P.reshape(-1, 3)[F]; out = (np.cross(cc[:, 1] - cc[:, 0], cc[:, 2] - cc[:, 0]) * N.reshape(-1, 3)[F[:, 0]]).sum() > 0; F = F if out else F[:, ::-1]; i_ = np.arange(P.shape[0] * (m + 1)).reshape(P.shape[:2])[::4, ::4].ravel(); last.append((B.n + i_, (P0 + N * .0050).reshape(-1, 3)[i_], N.reshape(-1, 3)[i_])); B.add(P, F, uv[F], 0)
        def on(si_, qi, off):
            """A point of the finished upper at (s, q), off metres clear of it, and its normal."""
            i = np.interp(si_, s, np.arange(len(s))); i0 = min(int(i), len(s) - 2); f = i - i0; o = []
            for a in (P, N): r = [np.array([np.interp(qi, q[j], a[j, :, x]) for x in range(3)]) for j in (i0, i0 + 1)]; o.append(r[0] * (1 - f) + r[1] * f)
            nn = _n(o[1]); return o[0] + nn * off, nn
        def tube(pts, r, sides=7):
            pts = np.asarray(pts); tg = _n(np.gradient(pts, axis=0)); a = _n(np.cross(tg, [.1, 1, .2])); b = np.cross(tg, a); an = np.linspace(0, 2 * np.pi, sides + 1); R = pts[:, None] + r * (a[:, None] * np.cos(an)[None, :, None] + b[:, None] * np.sin(an)[None, :, None] * 1.0); F, _ = grid(len(pts), sides + 1); ln_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; v0, v1 = STRIP['lace']; uv = np.stack([np.repeat(ln_[:, None] / ROUND + .01, sides + 1, 1), np.repeat((v0 + (v1 - v0) * np.linspace(0, 1, sides + 1))[None], len(pts), 0)], -1).reshape(-1, 2); B.add(R, F[:, ::-1], uv[F[:, ::-1]], 3)
        rows = [sv - .007 - .0152 * i for i in range(6)]; hole = lambda i, g_: (rows[i], g_ * (.0085 + .055 * (sv - rows[i]) + .0072))
        for i in range(6):
            for g_ in (1, -1):
                p, nn = on(*hole(i, g_), .0002); a = _n(np.cross(nn, d0)); b = np.cross(nn, a); an = np.linspace(0, 2 * np.pi, 15); prof = [(.0044, -.0004, .98), (.0044, .0007, .8), (.0036, .0013, .6), (.0026, .0009, .45), (.0022, .0001, .3), (.0001, .0000, .08)]; R = np.array([[p + (a * np.cos(x) + b * np.sin(x)) * r + nn * z for r, z, _ in prof] for x in an]); F, _ = grid(15, len(prof)); v0, v1 = STRIP['eyelet']; uv = np.array([[(.02 + .003 * j, v0 + (v1 - v0) * z) for *_, z in prof] for j in range(15)]).reshape(-1, 2); cr = R.reshape(-1, 3)[F]; F = F if (np.cross(cr[:, 1] - cr[:, 0], cr[:, 2] - cr[:, 0]) @ nn).sum() > 0 else F[:, ::-1]; B.add(R, F, uv[F], 4)
        def lace(a, b, over): t_ = np.linspace(0, 1, 17); en = np.clip(np.minimum(t_, 1 - t_) / .14, 0, 1); of = .0004 + .0018 * np.sqrt(en) + over * np.exp(-((t_ - .5) / .16) ** 2); tube([on(a[0] * (1 - x) + b[0] * x, a[1] * (1 - x) + b[1] * x, o)[0] for x, o in zip(t_, of)], .00175)
        lace(hole(0, -1), hole(0, 1), .0012)
        for i in range(5): lace(hole(i, -1), hole(i + 1, 1), .0012); lace(hole(i, 1), hole(i + 1, -1), .0044)
        # ---- the plan of the bottom: the hull of the foot of the upper, drawn in at the waist
        import cv2
        low = P0.reshape(-1, 3)[(P0[..., 1] - lift((P0 - A) @ d0)).ravel() < .012] - A; pl = np.stack([low @ d0, low @ l0], 1); hu = cv2.convexHull(np.float32(pl * 1000))[:, 0] / 1000.; hu = np.concatenate([hu, hu[:1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(hu, axis=0), axis=1))]; o = np.stack([np.interp(np.linspace(0, L[-1], 160, endpoint=False), L, hu[:, i]) for i in (0, 1)], 1); o = blur(o, (2.5, 0), mode='wrap'); wa = np.exp(-((o[:, 0] - at_(.42)) / (.10 * ln)) ** 2); inner = (o[:, 1] - mid) * sg < 0; o[:, 1] -= np.sign(o[:, 1] - mid) * wa * np.where(inner, .0075, .0035)
        area = .5 * np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]); o = o if area > 0 else o[::-1]; ys = lambda a: np.interp(a, at_(np.array([0, .10, .34, .60, .82, 1])), [-.002, -.003, -.010, -.019, -.021, -.021]) + lift(a)
        def slab(o, prof, strip, mat, closed_from=None):
            """prof: rows of (grow, y) functions of the outline's own way along the foot."""
            tn = np.roll(o, -1, 0) - np.roll(o, 1, 0); nr = _n(np.stack([tn[:, 1], -tn[:, 0]], 1)); R = []
            for gr, yy in prof: p = o + nr * np.asarray(gr(o[:, 0]))[:, None]; R.append(A * [1, 0, 1] + d0 * p[:, :1] + l0 * p[:, 1:] + np.array([0, 1., 0]) * np.asarray(yy(o[:, 0]))[:, None])
            R = np.stack(R, 1); n_ = len(R); R = np.concatenate([R, R[:1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[:, 2], axis=0), axis=1))]; v0, v1 = STRIP[strip]; vv = np.linspace(v1, v0, len(prof)); uv = np.stack(np.broadcast_arrays((L / ROUND * .98 + .01)[:, None], vv[None]), -1).reshape(-1, 2); F, _ = grid(len(R), len(prof)); c3 = R.reshape(-1, 3)[F]; cn = R.mean((0, 1)); f_ = F if (np.cross(c3[:, 1] - c3[:, 0], c3[:, 2] - c3[:, 0]) * (c3.mean(1) - cn) * [1, 0, 1]).sum() > 0 else F[:, ::-1]; B.add(R, f_, uv[f_], mat)
            low_ = R[:n_, -1]; F = np.c_[np.arange(n_), (np.arange(n_) + 1) % n_, np.full(n_, n_)]; x = np.concatenate([low_, [low_.mean(0)]]); c3 = x[F]; F = F if np.cross(c3[:, 1] - c3[:, 0], c3[:, 2] - c3[:, 0])[:, 1].sum() < 0 else F[:, ::-1]; B.add(x, F, np.full((n_, 3, 2), (.5, v0 + .002)), mat)
        gw = lambda a: .0022 + .0046 * ss(at_(.27), at_(.40), a); k_ = lambda v: (lambda a: np.full(len(a), v)); plus = lambda f, v: (lambda a: f(a) + v)
        slab(o, [(plus(gw, -.013), plus(ys, .0040)), (plus(gw, -.0045), plus(ys, .0034)), (plus(gw, -.0012), plus(ys, .0032)), (gw, plus(ys, .0020)), (gw, plus(ys, .0002)), (plus(gw, -.0012), plus(ys, -.0008)), (plus(gw, -.005), plus(ys, -.0008))], 'welt', 1)
        slab(o, [(plus(gw, -.006), plus(ys, -.0006)), (plus(gw, -.0010), plus(ys, -.0008)), (plus(gw, -.0002), plus(ys, -.0018)), (plus(gw, -.0002), plus(ys, -.0050)), (plus(gw, -.0006), plus(ys, -.0078)), (plus(gw, -.0022), plus(ys, -.0088))], 'sole', 2)
        ah = at_(.285); hm = o[:, 0] < ah; r0 = np.where(hm & ~np.roll(hm, 1))[0][0]; hs = np.roll(o, -r0, 0)[:hm.sum()]; e0, e1 = hs[-1], hs[0]; fr = np.linspace(0, 1, 14)[1:-1, None]; hb = np.concatenate([hs, e0 * (1 - fr) + e1 * fr - np.c_[.006 * np.sin(fr * np.pi), 0 * fr]]); gh = lambda a: np.full(len(a), .0014); mix = lambda z: (lambda a: (ys(a) - .0084) * (1 - z) - .0300 * z)
        slab(hb, [(plus(gh, -.004), mix(0)), (gh, mix(.0)), (plus(gh, -.0002), mix(.30)), (plus(gh, -.0008), mix(.62)), (plus(gh, -.0014), mix(.93)), (plus(gh, -.0026), mix(1.))], 'heel', 2)
    r = B.done(w, 'boots'); r['plan'] = plan; r['metres'] = M; r.update(zip(('last_i', 'last_P', 'last_N'), (np.concatenate(x) for x in zip(*last))))
    _, one, inv = np.unique(np.round(r['P'] * 2e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); F = inv[r['F']]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])  # closed all round: an open seam shows as a crack
    r.update(P=r['P'][one], F=F[ok], uv=r['uv'][ok], panel=r['panel'][ok], S=r['S'][one], n0=len(one), last_i=inv[r['last_i']]); r.update(F0=r['F'], uv0=r['uv']); return r
def paint_map(r, tint, n, rng, d, scan, paint, fbm, kind):
    """Colour, height (mm) and ambient/rough/metal of the map above."""
    import cv2
    c = r['plan']; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); px = M / n; q = (xx + .5) * px - M / 2; s = (yy + .5) * px - S0; v = 1 - (yy + .5) / n; tint = np.asarray(tint, np.float32); w, du = d.get('wear', .6), d.get('dust', .5); col, h, ro = scan(kind, xx * px, yy * px); m = 1024; up = lambda a: cv2.resize(np.float32(a), (n, n), interpolation=cv2.INTER_LINEAR); F, uv, P = r['F'], r['uv'], r['P']
    main = r['panel'] == 0; att, _ = paint(np.c_[F, F[:, 2]][main], np.concatenate([uv, uv[:, 2:]], 1)[main], np.c_[P[:, 1:2]], m); y = up(att[..., 0]); big, mid_, fine = (up(fbm((m, m), z, rng, 4)) for z in (120, 34, 9)); scr = up(fbm((m, m), 5, rng, 3)); drag = cv2.GaussianBlur(np.float32(rng.standard_normal((n, n))), (0, 0), sigmaX=9, sigmaY=.7); drag /= drag.std()
    dc, dq, along, wo = pattern(s, q, c); val, swell = creases(s, q, c); sv, sc = c[:2]; aq = np.abs(q); ton = (dq < 0) & (aq < wo + .002) & (s < sv + .004)
    toe = ss(sc - .010, sc + .030, s); lowr = ss(.018, -.014, y); a = tint * np.power(np.maximum(col, .05), .55); a = a * np.exp(.10 * big + .05 * mid_)[..., None]; pull = np.clip(.55 * swell + .30 * toe * ss(.4, 1.4, big + 1) + .22 * ss(.2, 1.2, mid_), 0, 1) * w; light = np.clip(tint * 2.0 + np.array([.030, .018, .008]), 0, .5); a = a * (1 - .55 * pull[..., None]) + light * np.power(np.maximum(col, .05), .4) * .55 * pull[..., None]
    rough = np.clip(.40 + .12 * (ro - 1) + .05 * mid_, .25, .8); height = h * .12 * (1 - .5 * toe) - .75 * val + .10 * swell
    # rubbed: fine scratches along the toe, bare spots where it meets kerbs
    rub = np.clip((drag - 1.5) * .8, 0, 1) * (.30 - .18 * toe) * ss(-.2, .8, mid_) + .9 * ss(1.15, 1.7, scr + .9 * toe * ss(.020, -.006, y) + .25 * mid_); rub = np.clip(rub, 0, 1) * w * .75; bare = np.array(lin('#9a7350'), np.float32); a = a * (1 - rub[..., None]) + bare * rub[..., None]; rough += .25 * rub; height -= .05 * rub
    dark = lambda f: 1 - f[..., None]; a = a * dark(.50 * val) * dark(.45 * np.exp(-((y + .019) / .006) ** 2)); a[ton] *= .62; ao = 1 - .45 * val - .35 * np.exp(-((y + .019) / .005) ** 2) - .25 * ton; th = np.array(lin(d.get('thread', '#b08d5c')), np.float32)
    for D, ar, rows in ((dc, q, (2.4, 4.9)), (dq, along, (2.4, 4.9))):
        live = (D > -4) & (D < 9) & ~((D is dc) & (dq > 0)); cut = np.exp(-(D / .55) ** 2) * live; under = np.exp(-(np.minimum(D, 0) / 1.4) ** 2) * (D < 0) * live; a = a * dark(.55 * cut) * dark(.50 * under); height += -.45 * under + .20 * ss(2.2, 0, D) * -1 * (D > 0) * live; ao = ao - .35 * under
        for row in rows: p = ar / .0030 % 1; ds = ss(.05, .18, p) * ss(.90, .77, p); t = np.exp(-((D - row) / .36) ** 4) * ds * live; gr = np.exp(-((D - row) / .85) ** 2) * live; height += -.20 * gr + .34 * t; a = a * dark(.22 * gr); a = a * (1 - t[..., None]) + th * (.62 + .30 * np.sin(p * np.pi) + .10 * fine)[..., None] * t[..., None]; rough = rough * (1 - t) + .7 * t
    dirt = np.clip((lowr * .85 + .35 * val + .22 * ton) * (.75 + .35 * big + .25 * mid_), 0, 1) * du; dc_ = np.array([.33, .25, .165], np.float32); a = a * (1 - .60 * dirt[..., None]) + dc_ * .60 * dirt[..., None]; rough += .35 * dirt
    # ---- the strips
    st = lambda k_: ((v - STRIP[k_][0]) / (STRIP[k_][1] - STRIP[k_][0]), (v > STRIP[k_][0] - .003) & (v < STRIP[k_][1] + .003)); lay = (xx + .5) / n * ROUND; J = np.array
    b, i = st('welt'); p = lay / .0043 % 1; t = np.exp(-((b - .70) / .045) ** 4) * ss(.08, .2, p) * ss(.88, .76, p); g_ = np.exp(-((b - .70) / .11) ** 2); wc = J(lin('#6d4a2c'), np.float32) * np.power(np.maximum(col, .05), .5) * np.exp(.12 * mid_)[..., None] * dark(.35 * g_) * dark(.5 * ss(.88, 1., b)); wc = wc * (1 - t[..., None]) + J(lin('#c3a878'), np.float32) * .75 * t[..., None]; f = np.clip(.45 + .3 * mid_, 0, .8)[..., None] * du; wc = wc * (1 - f * .5) + dc_ * f * .5; a[i] = wc[i]; height[i] = (h * .08 - .25 * g_ + .40 * t)[i]; rough[i] = .68; ao[i] = (1 - .5 * ss(.84, 1., b))[i]
    b, i = st('sole'); lines = np.exp(-((b - .60) / .035) ** 2); sc_ = J(lin('#2b211a'), np.float32) * np.exp(.18 * mid_ + .10 * fine)[..., None] * dark(.5 * lines); f = np.clip(.40 + .35 * mid_ + .2 * fine, 0, .9)[..., None] * du; sc_ = sc_ * (1 - f * .55) + dc_ * .8 * f * .55; a[i] = sc_[i]; height[i] = (-.3 * lines + .08 * fine)[i]; rough[i] = .85; ao[i] = 1
    b, i = st('heel'); lines = np.exp(-(((b * 4.2) % 1 - .5) / .07) ** 2); sc_ = J(lin('#38261a'), np.float32) * np.exp(.15 * np.floor(b * 4.2 + .5) % 2 * .5 + .15 * mid_)[..., None] * dark(.55 * lines); f = np.clip(.35 + .35 * mid_, 0, .9)[..., None] * du; sc_ = sc_ * (1 - f * .5) + dc_ * .8 * f * .5; a[i] = sc_[i]; height[i] = (-.35 * lines)[i]; rough[i] = .7; ao[i] = 1
    b, i = st('lace'); w1, w2 = np.sin(lay * 2 * np.pi / .0022 + b * 2 * np.pi * 2), np.sin(lay * 2 * np.pi / .0022 - b * 2 * np.pi * 2); br = np.maximum(w1, w2); a[i] = (J(lin(d.get('laces', '#4a3524')), np.float32) * (.75 + .35 * br)[..., None])[i]; height[i] = (.14 * br)[i]; rough[i] = .9; ao[i] = 1
    b, i = st('eyelet'); a[i] = np.where((b > .28)[..., None], J(lin('#7a5f3a'), np.float32) * (.8 + .2 * b)[..., None], .006)[i]; height[i] = 0; rough[i] = .36; ao[i] = 1
    return dict(colour=np.clip(a, .002, .9), height=height, orm=np.stack([np.clip(ao, 0, 1), np.clip(rough, .15, 1), 0 * ao], -1))
