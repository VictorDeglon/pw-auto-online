"""Layered eyes on GNM's sockets: a clear shell with a real corneal bulge, an iris disc behind it with a dark pupil, a veined sclera, a tear line along both lids, the pink corner, and lashes."""
import numpy as np, cv2, gnm
from raster import fbm
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
PROFILE = np.array([[0, 16.19], [4, 16.12], [8, 15.93], [12, 15.63], [16, 15.28], [20, 14.98], [24, 14.79], [28, 14.68], [33, 14.62], [40, 14.60], [180, 14.60]]) # GNM's own cornea: angle off the axis, radius (mm); its foot runs out wider than GNM's, or the groove round the iris catches the sun as a white line
LIMBUS = 23.0; R_IRIS = 14.62 * np.sin(np.radians(LIMBUS)); DEPTH = 12.95 # mm

def eyeball(pupil=2.0):
    """(shell, inner): each (vertices in mm about the eye's centre looking along +z, quads, uv per corner). Inner uv: the sclera in the left half of the texture square (by angle), the iris in the right half (flat)."""
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(PROFILE[:, 0], PROFILE[:, 1]); seg = 64
    def lathe(rows, uvf):
        th = np.linspace(0, 2 * np.pi, seg, endpoint=False); V = np.array([[r * np.cos(t), r * np.sin(t), z] for r, z in rows for t in th]); Q, U = [], []
        for i in range(len(rows) - 1):
            for j in range(seg):
                a, b = i * seg + j, i * seg + (j + 1) % seg; Q.append([a, a + seg, b + seg, b]); t0, t1 = j / seg * 2 * np.pi, (j + 1) / seg * 2 * np.pi; U.append([uvf(i, t0), uvf(i + 1, t0), uvf(i + 1, t1), uvf(i, t1)])
        return V, np.array(Q), np.array(U)
    A = np.r_[.05, np.arange(2, 34, 2), np.arange(38, 111, 6)]; sh = [(f(a) * np.sin(np.radians(a)), f(a) * np.cos(np.radians(a))) for a in A]; shell = lathe(sh, lambda i, t: (.5 + .5 * A[i] / 110 * np.cos(t), .5 + .5 * A[i] / 110 * np.sin(t)))
    B = np.r_[np.arange(LIMBUS, 34, 1.5), np.arange(38, 111, 6)][::-1]; rows = [((f(a) - .07) * np.sin(np.radians(a)), (f(a) - .07) * np.cos(np.radians(a))) for a in B]; ns = len(rows)
    ri = np.r_[R_IRIS, np.linspace(R_IRIS - .35, pupil, 14), pupil - .05]; zi = np.r_[13.30, DEPTH + .28 * np.exp(-((np.linspace(R_IRIS - .35, pupil, 14) - pupil * 1.55) / 1.1) ** 2) + .1, DEPTH - .25]; rows += list(zip(ri, zi)); rows.append((.02, DEPTH - .9))
    def uvf(i, t):
        if i < ns: r = B[i] / 110; return (.25 + .25 * r * np.cos(t), .5 + .5 * r * np.sin(t))
        k = i - ns; r = (ri[k] if k < len(ri) else .02) / R_IRIS; r = r if k < len(ri) else 0; return (.75 + .245 * r * np.cos(t), .5 + .49 * r * np.sin(t))
    V, Q, U = lathe(rows, uvf); jump = (Q // seg)[:, 0] == ns - 1; U[jump] = np.array([[(.75 + .25 * np.cos(t), .5 + .5 * np.sin(t))] * 1 for t in np.repeat(np.linspace(0, 2 * np.pi, seg, endpoint=False), 1)]).reshape(seg, 1, 2); return shell, (V, Q, U)

def iris_map(d, rng, n=1024):
    """Colour and height of an iris by polar noise: fibres fanning from the collarette, crypts between them, a dark rim that fades into the white."""
    e = d.get('eyes', {}); W, H = 4096, 512; c = [np.array([((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(h.lstrip('#'))]) for h in (e.get('inner', '#8a5a2c'), e.get('outer', '#4a2c16'), e.get('rim', '#1c120c'))]
    def fib(nx, ny, warp): # stripes along r, wandering a little in angle
        g = rng.normal(size=(ny, nx)).astype(np.float32); g = np.hstack([g, g[:, :4]]); g = cv2.resize(g, (int(W * (nx + 4) / nx), H), interpolation=cv2.INTER_CUBIC)[:, :W]; dx = cv2.resize(rng.normal(size=(5, 40)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * warp; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); return cv2.remap(g, (X + dx) % W, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    r = np.linspace(0, 1, H)[:, None]; pr = .30; t = np.clip((r - pr) / (1 - pr), 0, 1); col = .32 + .05 * fib(24, 2, 4) # collarette radius in t
    f = .55 * np.abs(fib(260, 4, 22)) ** .8 + .45 * np.abs(fib(620, 6, 14)) + .35 * fib(90, 3, 30); f = (f - f.mean()) / f.std(); inner = smooth(col + .05, col - .04, t); hgt = f * (1 - .45 * inner) + 1.1 * np.exp(-((t - col) / .05) ** 2); cry = np.clip(fib(34, 6, 10) - .9, 0, 1) * smooth(col, col + .08, t) * smooth(.8, .55, t); hgt = hgt - 2.2 * cry
    for k in range(4): hgt -= .5 * np.exp(-((t - (.72 + .06 * k) - .012 * fib(12, 1, 3)) / .010) ** 2) * (np.abs(fib(9, 1, 2)) > .4)
    m = np.clip(t * 1.05 + .10 * f * .4 + .08 * fib(14, 3, 5), 0, 1)[..., None]; a = c[0] * (1 - smooth(.05, .75, m)) + c[1] * smooth(.05, .75, m); a = a * np.clip(1 + .30 * hgt[..., None], .22, 2.4) ** 1.1; a = a * (1 + .5 * inner[..., None] * np.array([.35, .1, -.1])); a *= 1 - .75 * cry[..., None]
    rim = smooth(.80, .985, r + .012 * fib(40, 1, 4))[..., None] ** 1.5; a = a * (1 - rim * .86) + c[2] * rim * .5; ruff = np.exp(-((r - pr) / .022) ** 2)[..., None]; a = a * (1 - .8 * ruff) + np.array([.02, .010, .006]) * ruff
    X, Y = np.meshgrid((np.arange(n) + .5) / n * 2 - 1, 1 - (np.arange(n) + .5) / n * 2); R = np.hypot(X, Y) / .98; A = np.float32((np.arctan2(Y, X) / (2 * np.pi) % 1) * W); out = np.stack([cv2.remap(np.float32(a[..., k]), A, np.float32(np.clip(R, 0, 1) * (H - 1)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) for k in range(3)], -1); hh = cv2.remap(np.float32(hgt), A, np.float32(np.clip(R, 0, 1) * (H - 1)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); return np.clip(out, .001, 1), hh
def sclera_map(d, rng, n=1024):
    """The white of an eye is ivory, pinker and yellower toward the corners, with veins that wander in from the edges and stop short of the iris."""
    e = d.get('eyes', {}); X, Y = np.meshgrid((np.arange(n) + .5) / n * 2 - 1, 1 - (np.arange(n) + .5) / n * 2); R = np.hypot(X, Y) * 110; side = np.abs(X) / np.maximum(np.hypot(X, Y), 1e-4); a = np.ones((n, n, 3), np.float32) * np.array([.70, .635, .575], np.float32) * e.get('white', 1.0)
    cor = (smooth(26, 52, R) * (.35 + .65 * side ** 2))[..., None]; a = a * (1 - cor) + a * np.array([.97, .72, .63], np.float32) * cor; red = e.get('red', .35); S = 4; lay = np.zeros((n * S // 2, n * S // 2), np.float32); s2 = n * S // 2
    def vein(p, ang, w, L): 
        for _ in range(int(L)):
            ang += rng.normal() * .32; q = p + np.array([np.cos(ang), np.sin(ang)]) * .010
            if np.hypot(*q) * 110 < 26 + rng.uniform(0, 5): break
            cv2.line(lay, tuple(int(v) for v in (p * [1, -1] * .5 + .5) * s2 * 16), tuple(int(v) for v in (q * [1, -1] * .5 + .5) * s2 * 16), float(min(1, w)), max(1, int(round(w * 2.2))), cv2.LINE_AA, 4); toward = np.arctan2(-q[1], -q[0]); ang += .10 * np.sin(toward - ang); p = q
            if rng.random() < .07 and w > .35: vein(p, ang + rng.choice([-1, 1]) * rng.uniform(.4, .9), w * .65, L * .45)
            w *= .988
    for _ in range(int(20 + 50 * red)): t = rng.choice([0, np.pi]) + rng.normal() * .62; vein(np.array([np.cos(t), np.sin(t)]) * rng.uniform(.5, .78), t + np.pi + rng.normal() * .5, rng.uniform(.3, 1.0), rng.uniform(16, 46))
    v = cv2.resize(lay, (n, n), interpolation=cv2.INTER_AREA); v = (np.clip(v, 0, 1) * .75 + cv2.GaussianBlur(v, (0, 0), 2.5) * .5) * (.35 + .65 * red); a *= np.exp(-v[..., None] * np.array([.22, 1.15, 1.05], np.float32)); a *= np.exp(.05 * fbm((n, n), 50, rng, 3)[..., None] * np.array([.3, .8, 1.2], np.float32))
    lim = smooth(LIMBUS + 4.2, LIMBUS + .2, R)[..., None]; a = a * (1 - lim) + a * np.array([.30, .27, .26], np.float32) * lim; return a

def lid_loops():
    """The edge where the outer skin turns into the socket, in order, for the left (+x) and right eye; and for each the ring of skin just outside it."""
    b = gnm.body(); q = b['quads']; so = b['G']['eye_sockets'] > .5; T = b['template_vertex_positions']; E = {}
    for f in q:
        s = so[f].all()
        for k in range(4): E.setdefault(tuple(sorted((int(f[k]), int(f[(k + 1) % 4])))), []).append(s)
    ed = [k for k, v in E.items() if len(v) == 2 and v[0] != v[1]]; nb = {}
    for a, c in ed: nb.setdefault(a, []).append(c); nb.setdefault(c, []).append(a)
    ad = {}
    for a, c in E: ad.setdefault(a, set()).add(c); ad.setdefault(c, set()).add(a)
    out = []
    for sgn in (1, -1):
        s = [v for v in nb if T[v, 0] * sgn > 0]; st = min(s, key=lambda v: T[v, 0] * sgn); loop = [st, max(nb[st], key=lambda v: T[v, 1])] # from the inner corner over the top
        while True:
            nx = [v for v in nb[loop[-1]] if v != loop[-2]][0]
            if nx == st: break
            loop.append(nx)
        L = set(loop); ring = [next(iter([v for v in ad[u] if v not in L and not so[v]] or [u])) for u in loop]; ring2 = [next(iter([v for v in ad[r] if v not in L and v not in set(ring) and not so[v]] or [r])) for r in ring]; out.append((np.array(loop), np.array(ring), np.array(ring2)))
    return out

def tear_and_corner(V, centre, loops, r=.0146):
    """The wet line: a thin concave bead between lid edge and eye. And the caruncle, a small pink swelling in the inner corner. Metres."""
    TV, TQ, CV, CQ = [], [], [], []
    for (loop, ring, _), c in zip(loops, centre):
        p = V[loop]; m = len(loop); w = .00042 + .00016 * np.exp(-((np.arange(m) - m * .75) / (m * .16)) ** 2); d = p - c; u = d / np.linalg.norm(d, axis=1, keepdims=True); mid = p.mean(0); inw = mid - p; inw -= (inw * u).sum(1, keepdims=True) * u; inw /= np.maximum(np.linalg.norm(inw, axis=1, keepdims=True), 1e-9); out = V[ring] - p; out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9); R = np.maximum(np.linalg.norm(d, axis=1), r)[:, None]
        e = p + inw * w[:, None]; e = c + (e - c) / np.linalg.norm(e - c, axis=1, keepdims=True) * (r + .00006); s = p + out * w[:, None] * .55 + u * .00004; k = p * .4 + (e + s) * .3 + u * .00002; base = len(TV) and sum(len(x) for x in TV); TV.append(np.concatenate([s, k, e]))
        for a in range(2):
            for j in range(m): TQ.append([base + a * m + j, base + a * m + (j + 1) % m, base + (a + 1) * m + (j + 1) % m, base + (a + 1) * m + j])
        i0 = p[0]; t = mid - i0; t /= np.linalg.norm(t); o = i0 + t * .0011 - u[0] * .0004; n0 = len(CV) and sum(len(x) for x in CV); th, ph = np.meshgrid(np.linspace(.05, np.pi - .05, 10), np.linspace(0, 2 * np.pi, 16, endpoint=False), indexing='ij'); up = np.cross(u[0], t); el = np.stack([np.cos(th) * .0019, np.sin(th) * np.cos(ph) * .0013, np.sin(th) * np.sin(ph) * .0011], -1).reshape(-1, 3); CV.append(o + el @ np.stack([t, up, u[0]]))
        for a in range(9):
            for j in range(16): CQ.append([n0 + a * 16 + j, n0 + a * 16 + (j + 1) % 16, n0 + (a + 1) * 16 + (j + 1) % 16, n0 + (a + 1) * 16 + j])
    return (np.concatenate(TV), np.array(TQ)), (np.concatenate(CV), np.array(CQ))

def lashes(V, centre, loops, rng, length=1.0, points=7):
    """Upper lashes sweep out and up in loose groups, the lower ones are shorter and finer. Returns [n, points, 3] and root radius (m)."""
    P, R = [], []
    for (loop, ring, _), c in zip(loops, centre):
        m = len(loop); p = V[loop]; q = V[ring]; outer = int(np.argmax(np.abs(p[:, 0]))); up = np.array([0, 1., 0]); fwd = np.array([0, 0, 1.]); sgn = np.sign(c[0])
        for a, b, cnt, ln, rad, lift in ((0, outer, 150, .0092, 3.6e-5, 1), (outer, m, 85, .0055, 2.4e-5, -1)):
            for k in range(cnt):
                t = (k + rng.random()) / cnt; s = np.clip(t, .06, .97); x = a + s * (b - a); i = int(x) % m; f = x - int(x); j = (i + 1) % m; root = (p[i] * (1 - f) + p[j] * f) * .35 + (q[i] * (1 - f) + q[j] * f) * .65 + (rng.normal(size=3) * 1.2e-4); al = (s if lift > 0 else 1 - s); side = (al - .42) * 1.25; clump = np.sin(s * cnt * .55 + np.sin(s * 40)) * .10
                n = root - c; n /= np.linalg.norm(n); d0 = n * .85 + fwd * .35 + np.array([sgn, 0, 0]) * (side + clump) * .8 + up * (-.10 if lift > 0 else -.35) + rng.normal(size=3) * .10; d0 /= np.linalg.norm(d0); L = ln * length * (.55 + .55 * np.sin(np.pi * np.clip(al * .85 + .12, 0, 1))) * rng.uniform(.7, 1.08); u = np.linspace(0, 1, points)[:, None]; P.append(root + d0 * L * u * (1 - .18 * u) + up * lift * L * (.62 if lift > 0 else .25) * u ** 2.1 + np.array([sgn, 0, 0]) * side * L * .22 * u ** 2); R.append(rad * rng.uniform(.8, 1.15))
    return np.array(P, np.float32), np.array(R, np.float32)
