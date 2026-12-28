"""Hair as strands: roots spread over the scalp, combed along a flow over the skull, lifted to a volume, gathered in locks and smaller tufts, waved, with strays. The same strands make the Blender curves and (cards.py) the game's cards.
A style is a small table (STYLES): hairline, length and height over the head, where it is combed."""
import numpy as np, measure, skin
from scipy.spatial import cKDTree
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
smooth = skin.smooth
# lengths and heights in cm: front, top, crown, side (above the ear), low side (at the ear), nape. comb: how much sideways (+ away from the part), part: x of the parting in cm. hairline: extra forehead, temple recession (cm)
STYLES = {
    'swept': dict(length=(12.5, 11.5, 9, 4.0, 1.2, 2.2), height=(3.9, 3.2, 2.1, 1.05, .30, .50), part=2.6, comb=.75, wave=(.62, 5.2), locks=430, hairline=(-.1, .15), messy=.26, density=1.25, tight=.82),
    'quiff': dict(length=(8.8, 8.0, 5.2, 1.7, .8, 1.3), height=(3.5, 2.9, 1.6, .62, .24, .36), part=2.4, comb=.62, wave=(.58, 5.2), locks=440, hairline=(-.2, .45), messy=.40, density=1.25, tight=.88, soft=1.9, relief=1.5, stray=.055, parting=.8, baby=1500, temple=.5, narrow=.45, spill=.009),
    'buzz': dict(length=(.5, .5, .45, .3, .15, .25), height=(.42, .42, .38, .25, .12, .2), part=0, comb=0, wave=(0, 5), locks=0, hairline=(.4, 1.0), messy=.2, density=1.1),
    'short': dict(length=(4.5, 4, 3.5, 2, .8, 1.2), height=(1.8, 1.5, 1.2, .7, .25, .4), part=3, comb=.7, wave=(.12, 5), locks=1400, hairline=(.3, .9), messy=.3, density=1.),
    'bun': dict(length=(24, 22, 14, 18, 16, 15), height=(1.4, 1.5, 1.2, .8, .7, .5), part=1.5, comb=.5, wave=(.25, 7), locks=500, hairline=(.1, .3), messy=.12, density=1.),
    'long': dict(length=(34, 34, 30, 30, 28, 26), height=(2.0, 2.2, 1.8, 1.5, 1.4, 1.2), part=.5, comb=1., wave=(.6, 7), locks=700, hairline=(0, .2), messy=.2, density=1.),
}
class Head:
    """The skull under the hair: where a point is on it, and the smooth surface the hair flows over."""
    def __init__(s, V, N, Q):
        import gnm; g = gnm.body()['G']; s.V, s.N, s.Q = V, N, Q; s.L = L = measure.lm(V); s.top = V[:, 1].max(); s.brow = L[17:27, 1].mean(); ear = g['ears'] > .5; s.ear = V[ear]; s.C = np.array([0, L[27, 1] + .005, s.ear[:, 2].mean() - .002]); s.k = (s.top - L[8, 1]) / .232
        sk = (g['skin_exterior'] > .5) & ~ear & (V[:, 1] > L[8, 1] - .10) & (g['eye_sockets'] < .5); s.idx = np.where(sk)[0]; P = V[s.idx]; t = cKDTree(P); _, j = t.query(P, 24); hull = P[j].mean(1); s.P = P; s.H = _n(N[s.idx][j].mean(1)); s.t = t; s.ears = cKDTree(s.ear); s.drape = None
    def wear(s, cover):
        """What long hair comes to lie on: neck, shoulders, back and chest, `cover` metres of clothes over them."""
        import gnm; b = (gnm.body()['G']['skin_exterior'] > .5) & (s.V[:, 1] < s.L[8, 1] - .035) & (s.V[:, 1] > s.L[8, 1] - .60) & (np.abs(s.V[:, 0]) < .27); low = smooth(s.L[8, 1] - .07, s.L[8, 1] - .12, s.V[b, 1]); s.dP = s.V[b] + s.N[b] * (.002 + (cover - .002) * low)[:, None]; s.dN = s.N[b]; s.drape = cKDTree(s.dP)
    def surf(s, p):
        d, j = s.t.query(p, 10); w = 1 / (d ** 2 + 1.6e-5); w /= w.sum(1, keepdims=True); n = _n((s.H[j] * w[..., None]).sum(1)); c = (s.P[j] * w[..., None]).sum(1); return p - n * ((p - c) * n).sum(1, keepdims=True), n
    def az(s, p): return np.degrees(np.arctan2(np.abs(p[..., 0]), p[..., 2] - s.C[2]))
    def mask(s, p, st, rng=None):
        """1 where the scalp grows hair. The line: forehead, temples set back, down in front of the ear, over and behind it, the nape."""
        f, tm = st['hairline']; a = s.az(p); k = s.k / 100; b = s.brow; y = p[..., 1]; X = np.array([0, 14, 28, 40, 50, 57, 63, 68, 96, 108, 122, 140, 180]); Y = np.array([5.1 + f, 5.2 + f + tm * .3, 5.3 + f + tm, 4.6 + f + tm, 3.0 + f * .5 + tm * .5, 1.2, -1.4, -3.9, -3.9, -3.6, -5.8, -7.6, -8.0]); line = b + np.interp(a, X, Y) * k; edge = .0045 * st.get('soft', 1.)
        if rng is not None: sf = st.get('soft', 1.); line = line + rng.normal(size=a.shape) * .0022 * sf + (.0016 * np.sin(a * 1.7 + np.sign(p[..., 0])) + .0012 * np.sin(a * 4.1) + .0014 * np.sin(a * .43 + 2 * np.sign(p[..., 0]))) * sf
        m = smooth(line - edge * .3, line + edge, y); d, _ = s.ears.query(p.reshape(-1, 3)); m = m * smooth(.0035, .007, d.reshape(a.shape)); return m
    def blend(s, p, v):
        """The six values of a style row over the head."""
        a = s.az(p); y = p[..., 1]; h = np.clip((y - s.C[1]) / (s.top - s.C[1]), -1.2, 1); fr = smooth(75, 25, a); bk = smooth(100, 150, a); up = smooth(.45, .93, h); lo = smooth(.38, -.05, h); top = v[0] * fr + v[1] * (1 - fr) * (1 - bk) + v[2] * bk * (1 - fr); side = v[3] * (1 - lo) + v[4] * lo; back = v[2] * (1 - smooth(.35, -.75, h)) + v[5] * smooth(.35, -.75, h); low = side * (1 - bk) + back * bk; w = np.maximum(up, fr * smooth(.30, .62, h)); return top * w + low * (1 - w)
def sample(V, Q, w, n, rng):
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) * w[F].mean(1); i = rng.choice(len(F), n, p=a / a.sum()); r = rng.random((n, 2)); f = r.sum(1) > 1; r[f] = 1 - r[f]; b = np.c_[1 - r.sum(1), r]; return (V[F[i]] * b[..., None]).sum(1), F[i], b

def comb(H, p, n, st, yaw):
    """Which way hair lies at p: back and off the parting on top, back and down at the sides, down at the back."""
    side = np.sign(p[:, 0]); top = smooth(.35, .85, n[:, 1]); back = smooth(.15, -.75, n[:, 2]) * (1 - top * .7); sd = np.clip(1 - top - back, 0, 1); away = np.tanh((p[:, 0] - st['part'] / 100) / .018) * st['comb']; o = np.ones(len(p)); front = smooth(-.1, .55, n[:, 2])
    v = top[:, None] * np.stack([away, .55 * front, -o], 1) + sd[:, None] * np.stack([0 * o, -.62 * o + .35 * front, -.85 * o], 1) + back[:, None] * np.stack([-side * .10, -o, -.1 * o], 1); v = v - n * (v * n).sum(1, keepdims=True); v = _n(v); b = np.cross(n, v); return v * np.cos(yaw)[:, None] + b * np.sin(yaw)[:, None]
def grow(H, root, st, length, height, yaw, phase, amp, k, rng):
    """Walks every strand over the skull; returns [n, k, 3] and the frame along it. Long hair (over 13 cm or so) grows heavy: it parts round the face, passes over the ears, leaves the skull below them and hangs, lying on what it meets. The editor's hair.js walks the same way."""
    n = len(root)
    if not n: return np.zeros((0, k, 3))
    c, nn = H.surf(root); P = np.zeros((n, k, 3)); T = np.zeros_like(P); NN = np.zeros_like(P); off = ((root - c) * nn).sum(1); step = length / (k - 1); s = np.zeros(n); t0 = None; long = smooth(.13, .20, length); heavy = long.max() > 0; free = np.zeros(n, bool); sg = np.where(root[:, 0] < 0, -1., 1.); ahead = H.az(root) < 82; under = H.C[1] - .070 * H.k; down = np.array([0, -1., 0])
    if heavy and H.drape is None: H.wear(.016)
    for i in range(k):
        u = i / (k - 1); t = comb(H, c, nn, st, yaw * (.4 + .6 * u))
        if heavy:
            if t0 is not None: far = free & (np.abs(c[:, 0]) > .05); t0[far] += np.stack([-sg[far] * .05, 0 * sg[far], np.where(ahead[far], .10, -.10)], 1)  # past the neck: before the shoulder or behind it
            g = np.where(free, 1, long * smooth(.02, .11, s) * smooth(.75, .1, nn[:, 1]))[:, None]; fr = np.where(free, 0, long * smooth(66, 40, H.az(c)) * smooth(H.brow + .075, H.brow + .02, c[:, 1])); t = (t + np.stack([sg * 1.8 * fr, 0 * fr, -.9 * fr], 1)) * (1 - g) + down * g; t = np.where(free[:, None], t, t - nn * (t * nn).sum(1, keepdims=True)); t = _n(t)
        t = t if t0 is None else _n(t * .45 + t0 * .55); t0 = t; rise = np.minimum(height, length * .8); lam = np.maximum(st.get('rise', .24) * np.minimum(length, .14), .006); h = rise * (1 - np.exp(-s / lam)) * (1 - .22 * u ** 2 * (1 - long)); P[:, i] = c + nn * (off * (1 - free) + h)[:, None]; T[:, i] = t; NN[:, i] = nn; s = s + step
        dh = rise / lam * np.exp(-s / lam); fwd = np.where(free, step, step * np.sqrt(np.clip(1 - np.clip(dh, 0, .92) ** 2, .12, 1))); c = c + t * fwd[:, None]
        if not heavy: c, nn = H.surf(c); continue
        go = ~free & (long > 0) & (c[:, 1] < under); on = ~free & ~go; flat = nn[go] * [1, 0, 1]; nn[go] = _n(flat + 1e-6); free |= go
        if on.any():
            q, m = H.surf(c[on]); de, je = H.ears.query(q); lift = np.clip(np.abs(H.ear[je, 0]) + .003 - np.abs(q[:, 0]), 0, .05) * smooth(.016, .006, de) * long[on]; q[:, 0] += sg[on] * lift; c[on], nn[on] = q, m
        if free.any():
            f = np.where(free)[0]; x = c[f] + nn[f] * h[f][:, None]; dd, j = H.drape.query(x, distance_upper_bound=.06); ok = np.isfinite(dd); f, x, j = f[ok], x[ok], j[ok]; m = H.dN[j]; d = ((x - H.dP[j]) * m).sum(1); lack = np.clip(.004 - d, 0, None)[:, None]; c[f] += m * lack; q = (t0[f] * m).sum(1, keepdims=True); t0[f] = np.where((lack > 0) & (q < 0), t0[f] - m * q, t0[f]); t0[f, 2] += np.where((lack[:, 0] > 0) & (m[:, 1] > .35), np.where(ahead[f], 1.1, -1.1) * m[:, 1], 0)
    if amp.max() > 0:
        u = np.linspace(0, 1, k)[None]; S = u * length[:, None]; lam = st['wave'][1] / 100; ph = 2 * np.pi * S / lam + phase[:, None]; env = smooth(.0, .035, S) * (.35 + .65 * u); B = np.cross(NN, T); P = P + (B * np.sin(ph)[..., None] + NN * (.45 * np.cos(ph * .97 + 1))[..., None]) * (amp[:, None] * env)[..., None]
    return P
def scalp(d, V, N, Q, count, k, rng):
    hd = d.get('hair', {}); st = {**STYLES[hd.get('style', 'short')], **hd.get('set', {})}; H = Head(V, N, Q); H.wear(.016 if any(c['kind'] == 'jacket' for c in d.get('clothes', [])) else .007); lng = float(smooth(14, 22, max(st['length']))); w = np.zeros(len(V)); w[H.idx] = H.mask(V[H.idx], st) > .02; w[H.idx] *= 1; root, F, b = sample(V, Q, w, int(count * 1.35), rng); part = st.get('parting', 0) * np.exp(-((root[:, 0] - st['part'] / 100 - .0012 * np.sin(root[:, 2] * 160)) / .0021) ** 2) * smooth(.01, .05, root[:, 2] - H.C[2]) * smooth(.06, .085, root[:, 1] - H.brow + .03); keep = rng.random(len(root)) < H.mask(root, st, rng) * hd.get('thin', 1.0) * (1 - part); root = root[keep][:count]; n = len(root)
    if n < 50: return np.zeros((0, k, 3)), np.zeros(0), np.zeros(0, int), H, st  # a bare head
    ln = H.blend(root, st['length']) / 100; ht = H.blend(root, st['height']) / 100; edge = H.mask(root + np.array([0, -.006, 0]), st); ln *= .55 + .45 * edge; l0 = ln.copy(); ln *= 1 - st.get('temple', 0) * (1 - lng) * smooth(.036, .060, np.abs(root[:, 0])) * smooth(-.01, .03, root[:, 2] - H.C[2]); q_ = np.sign(st['part'] or 1); ln *= 1 - st.get('narrow', 0) * (1 - lng) * smooth(-.004, .012, root[:, 0] * q_ - abs(st['part']) / 100); ln = np.maximum(ln, np.minimum(l0, .030))  # locks at the temples stay short, and all of the parting's narrow side, or they stand out like wings
    m = st['locks']; amp = st['wave'][0] / 100
    if not m: P = grow(H, root, st, ln * rng.uniform(.8, 1.1, n), ht, rng.normal(size=n) * .35, np.zeros(n), np.zeros(n), k, rng); return P, np.full(n, 3.6e-5), np.zeros(n, int), H, st
    ci = rng.choice(n, m, replace=False); cr = root[ci]; _, lock = cKDTree(cr).query(root + rng.normal(size=root.shape) * .0012); rl = st.get('relief', 1.); lay = np.clip((rng.beta(1.6, 1.3, m) - .55) * .95 * rl + .64, .08, 1.08 + .22 * (rl - 1)); yaw = rng.normal(size=m) * st['messy'] + .18 * np.sin(cr[:, 0] * 90 + cr[:, 2] * 60); ph = rng.uniform(0, 1.6, m) + cr[:, 0] * 45 + cr[:, 2] * 30; cl = ln[ci] * rng.uniform(.78, 1.08, m)
    am = np.full(m, amp) * rng.uniform(.6, 1.3, m); C = grow(H, cr, st, cl, ht[ci] * lay, yaw, ph, am, k, rng); wide = np.abs(H.P[(H.P[:, 1] > H.brow) & (H.P[:, 1] < H.brow + .05), 0]).max() + st.get('spill', .05)
    for _ in range(4): # a barber's eye: no lock reaches past the side of the head
        out = (np.abs(C[:, :, 0]).max(1) > wide) & (cl < .15)
        if not out.any(): break
        cl = np.where(out, np.maximum(cl * .78, .016), cl); C = grow(H, cr, st, cl, ht[ci] * lay, yaw, ph, am, k, rng)
    fly = rng.random(n) < st.get('stray', .035); sl = cl[lock] * rng.uniform(.80, 1.06, n) * np.where(fly, 1.05, 1); P = grow(H, root, st, sl, ht * np.clip(lay[lock] + rng.normal(size=n) * .10 + fly * rng.uniform(.1, .5, n), .05, 1.6), yaw[lock] + rng.normal(size=n) * (.06 + .30 * fly), ph[lock] + rng.normal(size=n) * .35, np.full(n, amp) * rng.uniform(.7, 1.2, n), k, rng)
    u = np.linspace(0, 1, k)[None, :, None]; r0 = root - cr[lock]; tg = st.get('tight', .68); tight = np.where(fly, .05, np.clip(rng.normal(tg, .13, n), .3, .97))[:, None, None] * u ** .65; P = P * (1 - tight) + (C[lock] + r0[:, None] * (1 - .55 * u)) * tight
    m2 = max(1, n // 9); c2 = rng.choice(n, m2, replace=False); _, tuft = cKDTree(np.c_[root[c2], lock[c2] * .002]).query(np.c_[root, lock * .002]); g = (.55 * u ** 1.3) * np.where(fly, 0, 1)[:, None, None]; P = P * (1 - g) + (P[c2][tuft] + (root - root[c2][tuft])[:, None] * (1 - .8 * u)) * g
    R = 4.2e-5 * rng.uniform(.75, 1.15, n) * (.6 + .4 * edge); nb = int(st.get('baby', 0) * min(1, count / 60000))
    if nb: # fine short hairs in front of the line, each going its own way
        up = np.array([0, -.0065, 0]); w = np.zeros(len(V)); w[H.idx] = (H.mask(V[H.idx] - up, st) > .05) * (H.mask(V[H.idx] + up, st) < .9) * (V[H.idx][:, 2] > H.C[2] - .02); r2, _, _ = sample(V, Q, w, nb * 4, rng); p2 = H.mask(r2 - up * rng.uniform(.0, 1., len(r2))[:, None], st) * (1 - H.mask(r2, st)) * 1.6; r2 = r2[rng.random(len(r2)) < p2][:nb]; q = len(r2); B = grow(H, r2, st, rng.uniform(.006, .022, q), rng.uniform(.0008, .0050, q), rng.normal(size=q) * .55, rng.uniform(0, 6, q), rng.uniform(.0002, .0010, q), k, rng); P = np.concatenate([P, B]); R = np.r_[R, 2.3e-5 * rng.uniform(.7, 1.2, q)]; lock = np.r_[lock, np.full(q, -1)]
    return P, R, lock, H, st
def brows(d, V, N, Q, H, rng, k=7):
    L = H.L; hd = d.get('hair', {}).get('brows', {}); cnt = int(430 * hd.get('density', 1)); th = hd.get('thick', 1.0); out, R = [], []
    for ids in ((21, 20, 19, 18, 17), (22, 23, 24, 25, 26)): # from the nose outward
        c = L[list(ids)] + np.array([0, -.0012, 0]); q = np.arange(5.); fy = np.polyval(np.polyfit(q, c[:, 1], 2), q); c[:, 1] = fy + (np.polyval(np.polyfit(q, fy, 1), q) - fy) * hd.get('flat', .35); s = np.sign(c[-1, 0]); t = np.clip(rng.beta(1.15, 1.35, cnt), 0, 1); x = t * 3.999; i = x.astype(int); f = (x - i)[:, None]; p = c[i] * (1 - f) + c[np.minimum(i + 1, 4)] * f; w = np.interp(t, [0, .12, .5, .78, 1], [.0036, .0054, .0052, .0038, .0013]) * th; v = np.clip(rng.normal(size=cnt) * .50, -1.35, 1.35); stray = rng.random(cnt) < .05; v = np.where(stray, v * 1.35, v); p = p + np.array([0, 1., 0]) * (v * w)[:, None]; sf, n = H.surf(p); a = np.interp(t, [0, .1, .3, .6, 1], [86, 66, 34, 8, -14]) - v * np.interp(t, [0, .2, .6, 1], [4, 16, 20, 8]) + rng.normal(size=cnt) * np.where(stray, 15, 11) + 9 * np.sin(t * 31 + rng.uniform(0, 6)) + 6 * np.sin(t * 73 + rng.uniform(0, 6)); a = np.radians(a); dr = np.stack([np.cos(a) * s, np.sin(a), 0 * a], 1); dr = _n(dr - n * (dr * n).sum(1, keepdims=True)); ln = np.interp(t, [0, .15, .5, 1], [.0062, .0085, .0092, .0060]) * rng.uniform(.45, 1.15, cnt) * hd.get('length', 1); u = np.linspace(0, 1, k)[None, :, None]; bend = np.array([s * .55, -.25, 0]) * .35
        P = sf[:, None] + dr[:, None] * u * ln[:, None, None] + bend * u ** 2 * ln[:, None, None] + n[:, None] * (np.sin(np.pi * np.clip(u * .62 + .02, 0, 1)) * .0011 * rng.uniform(.4, 1.5, cnt)[:, None, None]); q, nn = H.surf(P.reshape(-1, 3)); h = ((P.reshape(-1, 3) - q) * nn).sum(1); P = (P.reshape(-1, 3) + nn * np.maximum(0, .0002 - h)[:, None]).reshape(P.shape); out.append(P); R.append(4.6e-5 * hd.get('weight', 1.) * rng.uniform(.7, 1.15, cnt) * np.interp(t, [0, .1, 1], [.7, 1, .8]))
    return np.concatenate(out), np.concatenate(R)
def hd_(d): return d.get('hair', {}).get('beard_density', 1.)
def beard(d, V, N, Q, H, rng):
    s = d.get('hair', {}).get('stubble', 0); ln = d.get('hair', {}).get('beard', None); w = np.zeros(len(V)); w[H.idx] = skin.beard_mask(V[H.idx], N[H.idx], H.L, d)
    if not s and not ln or w.max() < .02: return np.zeros((0, 4, 3)), np.zeros(0)
    n = int(15000 * min(1.2, s) if not ln else 22000 * hd_(d)); k = 4 if not ln else 8; p, F, b = sample(V, Q, w, n, rng); nn = _n((N[F] * b[..., None]).sum(1)); dn = np.stack([np.sign(p[:, 0]) * .15, -np.ones(n), .1 * np.ones(n)], 1); dn = _n(dn - nn * (dn * nn).sum(1, keepdims=True)); L = (rng.uniform(.0006, .0013, n) * (.7 + .4 * s)) if not ln else ln / 100 * rng.uniform(.5, 1.05, n); dr = _n(nn * (.65 if not ln else .5) + dn * .8 + rng.normal(size=(n, 3)) * .22); u = np.linspace(0, 1, k)[None, :, None]; P = p[:, None] + dr[:, None] * u * L[:, None, None] + dn[:, None] * (u ** 2 * L[:, None, None] * (.15 if not ln else .5)); return P, 4.0e-5 * rng.uniform(.7, 1.2, n)
def fuzz(V, N, Q, H, rng, n=16000):
    w = np.zeros(len(V)); y = V[H.idx]; w[H.idx] = (H.az(y) < 100) * (y[:, 1] < H.brow + .06) * (y[:, 1] > H.L[8, 1] - .05); p, F, b = sample(V, Q, w, n, rng); nn = _n((N[F] * b[..., None]).sum(1)); dn = np.stack([np.sign(p[:, 0]) * .7, -.7 * np.ones(n), -.2 * np.ones(n)], 1) + rng.normal(size=(n, 3)) * .2; dn = _n(dn - nn * (dn * nn).sum(1, keepdims=True)); L = rng.uniform(.0008, .0024, n); u = np.linspace(0, 1, 4)[None, :, None]; return p[:, None] + (nn * .45)[:, None] * u * L[:, None, None] + dn[:, None] * u ** 1.4 * L[:, None, None], 7e-6 * rng.uniform(.7, 1.3, n)
def make(d, V, N, Q, out, say=print, count=62000, k=18):
    hd = d.get('hair', {}); k = 32 if max(hd.get('set', {}).get('length', STYLES[hd.get('style', 'short')]['length'])) > 16 else k; rng = np.random.default_rng(d.get('seed', 1) + 31); P, R, lock, H, st = scalp(d, V, N, Q, int(count * st_density(d)), k, rng); np.savez(f'{out}/hair.npz', P=P.astype(np.float32), R=R, lock=lock); B, BR = brows(d, V, N, Q, H, rng); np.savez(f'{out}/brows.npz', P=B.astype(np.float32), R=BR); S, SR = beard(d, V, N, Q, H, rng); np.savez(f'{out}/beard.npz', P=S.astype(np.float32), R=SR); Z, ZR = fuzz(V, N, Q, H, rng); np.savez(f'{out}/fuzz.npz', P=Z.astype(np.float32), R=ZR); say(f'hair {len(P)} strands, brows {len(B)}, beard {len(S)}')
def st_density(d): return STYLES[d.get('hair', {}).get('style', 'short')]['density']
