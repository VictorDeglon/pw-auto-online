# Draws the old town's own surfaces, each as a colour and a height that belong together:
#   boards   eight planks 0.30 m wide and 2.4 m long, sawn from logs: growth rings, knots the grain runs round, fibres, splits along the grain, saw marks. No scratches: nothing crosses the grain but a saw
#   yard     3 m of decomposed granite trodden flat: fines, grit, pebbles half sunk in it, a few stones, hollows where heels went. No cracks: granite sand doesn't crack
# colour of boards: how much lighter or darker, warmer or colder than the board's own paint or stain, 128 = as it is. colour of yard: as seen. height: grey, 0 deepest .. 255 highest (HEIGHT mm).
# Everything repeats without a seam. python3 tools/towns/old-poway/surfaces.py [boards] [yard] [--show DIR]     about half a minute; needs numpy, scipy, Pillow
import sys, os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
OUT = os.path.join(ROOT, 'assets/towns/old-poway')
HEIGHT = {'boards': 4.0, 'yard': 24.0}  # millimetres from 0 to 255
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def noise(rng, shape, sig, mode='wrap'):
    a = gaussian_filter(rng.standard_normal(shape).astype(np.float32), sig, mode=mode)
    return a / a.std()


def save(name, col, h):
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '_c.webp'), quality=86, method=6)
    Image.fromarray(np.clip(h, 0, 255).astype(np.uint8)).convert('RGB').save(os.path.join(OUT, name + '_h.webp'), quality=88, method=6)
    print(name, [os.path.getsize(os.path.join(OUT, name + k)) // 1024 for k in ('_c.webp', '_h.webp')], 'KB', 'height mean', round(float(np.mean(h)), 1), 'colour mean', np.round(np.mean(col, (0, 1)), 1))


def plank(seed, H, W, style):
    """one plank, H along the grain and W across, in pixels; returns colour ratios (H, W, 3) and height in mm"""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    X, Y = (x / W - 0.5) * 300, y / H * 2400  # mm
    w = 2 * np.pi / 2400
    wave = lambda a, n: sum(a / (k ** 1.3) * np.sin(w * k * Y + p) for k, p in zip(range(1, n + 1), rng.uniform(0, 6.283, n)))
    # the middle of the log wanders beside the plank and nearer or farther under it: that makes the pointed arches of a flat-sawn board, or straight lines when it was cut through the middle
    off = {'arch': rng.uniform(-45, 45), 'side': rng.choice([-1, 1]) * rng.uniform(90, 150), 'quarter': rng.choice([-1, 1]) * rng.uniform(260, 420)}[style]
    deep = {'arch': 48, 'side': 70, 'quarter': 60}[style]
    px, pd = off + wave(16, 3), deep + wave(26 if style == 'arch' else 12, 4)
    wx = noise(rng, (H, W), (H * 0.05, W * 0.10)) * 2.2 + noise(rng, (H, W), (H * 0.012, W * 0.03)) * 0.55
    gx = X + wx
    # knots: the rings bend round them
    ks = []
    for _ in range({'arch': 3, 'side': 2, 'quarter': 1}[style] + int(rng.integers(0, 2))):
        ks.append((rng.uniform(-105, 105), rng.uniform(0, 2400), rng.uniform(5, 15)))
    bend = np.zeros_like(X); knot = np.full_like(X, 99.0); kr = np.ones_like(X)
    for kx, ky, r in ks:
        dy = (Y - ky + 1200) % 2400 - 1200; dx = X - kx
        bend += np.sign(dx + 1e-3) * r * 1.5 * np.exp(-(np.abs(dx) / (r * 2.4)) ** 1.4) * np.exp(-(dy / (r * 5.0)) ** 2)
        d = np.hypot(dx * 1.12, dy * 0.8) / r * (1 + 0.07 * np.sin(3 * np.arctan2(dy, dx) + kx)); s = d < knot; knot = np.where(s, d, knot); kr = np.where(s, r, kr)
    rad = np.hypot(gx - bend - px, pd)
    rw = rng.uniform(4.2, 7.5)  # a ring's width, mm
    ph = rad / rw + 0.35 * np.sin(rad * 0.11) + 0.2 * np.sin(rad * 0.041 + 1)
    f = ph % 1.0; late = ss(0.45, 0.88, f) * (1 - ss(0.93, 1.0, f)); year = np.sin(np.floor(ph) * 12.9898) * 43758.5453 % 1.0
    late *= 0.55 + 0.6 * year
    fib = noise(rng, (H, W), (46, 0.55)) * 0.6 + noise(rng, (H, W), (16, 0.45)) * 0.4 + noise(rng, (H, W), (150, 1.6)) * 0.5
    pore = ss(1.3, 2.6, noise(rng, (H, W), (7, 0.5)))
    # splits: they start at a weak spot, follow the grain and close again
    crack = np.zeros((H, W), np.float32); amount = {'arch': 6, 'side': 8, 'quarter': 11}[style] * rng.uniform(0.6, 1.5)
    for _ in range(int(amount)):
        n = int(rng.uniform(0.03, 0.30) * H); y0 = int(rng.integers(0, H)); x0 = rng.uniform(6, W - 6); wd = rng.uniform(0.3, 1.1); t = np.linspace(0, 1, n)
        ys = (y0 + np.arange(n)) % H; path = x0 + np.cumsum(rng.standard_normal(n)) * 0.045 + (wx[ys, np.clip(int(x0), 0, W - 1)] - wx[y0, np.clip(int(x0), 0, W - 1)]) * -0.8
        wide = wd * np.sin(np.pi * t) ** 0.7 * (0.75 + 0.25 * np.sin(t * 40 + x0))
        for k in range(-3, 4):
            xi = np.round(path).astype(int) + k; ok = (xi >= 1) & (xi < W - 1); v = np.clip(wide + 0.5 - np.abs(xi - path), 0, 1); crack[ys[ok], xi[ok]] = np.maximum(crack[ys[ok], xi[ok]], v[ok])
    kin = knot < 1.0; kring = np.sin(knot * kr * 1.35) * 0.5 + 0.5; rim = np.exp(-((knot - 1.0) / 0.09) ** 2)
    star = kin * np.clip(1 - np.abs(((np.arctan2(((Y % 2400) - 1200), X) * 1.6) % 1.0) - 0.5) * 9, 0, 1) * (knot < 0.75) * 0.5
    saw = np.zeros((H, W), np.float32)
    if rng.random() < 0.4:  # a big circular saw left its arcs, worn in patches
        a = (Y + (X + 80) ** 2 / 900) / (2400 / round(2400 / rng.uniform(9, 14))); saw = 0.45 * (0.5 + 0.5 * np.sin(2 * np.pi * a + 1.1 * noise(rng, (H, W), (30, 60)))) ** 3 * ss(0.5, 1.6, noise(rng, (H, W), (H * 0.06, W * 0.3)))
    h = 3.0 + 0.34 * late - 0.10 + 0.12 * fib - 0.35 * pore - 2.7 * crack - 0.35 * saw + kin * (0.35 + 0.2 * kring) - 1.1 * rim - 1.6 * star + 0.25 * noise(rng, (H, W), (H * 0.03, W * 0.16))
    lum = 1.07 - 0.25 * late + 0.055 * fib - 0.10 * pore - 0.10 * saw - kin * (0.30 + 0.12 * kring) - 0.33 * rim - 0.55 * crack
    grey = noise(rng, (H, W), (H * 0.10, W * 0.22)); lum *= 1 + 0.055 * grey
    warm = 0.10 * late + kin * 0.16 + 0.12 * crack - 0.045 * grey
    c = np.stack([lum * (1 + warm * 0.55), lum, lum * (1 - warm * 0.8)], -1)
    return np.clip(c, 0.12, 1.9), h


def boards(S=2048):
    n = 8; W = S // n; cols, hs = [], []
    for i, st in enumerate(['arch', 'quarter', 'side', 'arch', 'side', 'arch', 'quarter', 'side']):
        c, h = plank(1009 + i * 77, S, W, st); m = c.mean((0, 1)); cols.append(c / m.mean()); hs.append(h - np.median(h) + 3.0)
    c, h = np.concatenate(cols, 1), np.concatenate(hs, 1)
    save('boards', c * 128, h / HEIGHT['boards'] * 255); return c * 128, h


def yard(S=2048, M=3000.0):
    rng = np.random.default_rng(417); k = S / M  # pixels a millimetre
    big = noise(rng, (S, S), 170) * 1.6 + noise(rng, (S, S), 60) * 1.5 + noise(rng, (S, S), 22) * 0.75
    loose = ss(-0.5, 0.9, noise(rng, (S, S), 150) * 0.75 + noise(rng, (S, S), 48) * 0.5 + noise(rng, (S, S), 14) * 0.2); h = 7.0 + big; sand = (noise(rng, (S, S), 0.7) * 0.42 + noise(rng, (S, S), 1.5) * 0.55) * (0.3 + 1.0 * loose); h += sand + 0.7 * (1 - loose)  # trodden smooth here, loose there
    base = np.array([196, 172, 143], np.float32); t = noise(rng, (S, S), 90) * 0.035 + noise(rng, (S, S), 25) * 0.03 + noise(rng, (S, S), 6) * 0.03 + noise(rng, (S, S), 1.0) * 0.055
    hue = noise(rng, (S, S), 45)[..., None] * np.array([0.012, 0, -0.022]); col = base * (1 + t[..., None] + hue) * (1.05 - 0.08 * loose[..., None])
    # heels and toes: shallow dents with a pushed-up edge
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    def patch(cx, cy, R): ix = np.arange(int(cx - R), int(cx + R) + 1); iy = np.arange(int(cy - R), int(cy + R) + 1); return np.ix_(iy % S, ix % S), (ix[None, :] - cx), (iy[:, None] - cy)
    for _ in range(54):
        cx, cy, a, L, B = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 6.283), rng.uniform(45, 80) * k, rng.uniform(32, 48) * k; q, dx, dy = patch(cx, cy, L * 1.7)
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); d = np.hypot(u / L, v / B); h[q] += (-1.9 * np.exp(-(d / 0.8) ** 4) + 0.9 * np.exp(-((d - 1.12) / 0.16) ** 2)) * rng.uniform(0.35, 1.0)
    KIND = [((214, 206, 190), 3), ((183, 176, 168), 4), ((150, 143, 137), 3), ((196, 160, 132), 4), ((172, 132, 105), 2), ((226, 222, 212), 1.4), ((112, 104, 98), 1.2)]
    pk = np.array([w for _, w in KIND], float); pk /= pk.sum(); own = np.zeros((S, S), np.float32)
    # grit to stones, small first; each a rounded broken lump with a few flat faces, sunk by a part of itself, its foot filled with fines
    for lo, hi, n in [(1.6, 3.2, 15000), (3.2, 6.5, 6000), (6.5, 12, 1900), (12, 22, 420), (22, 42, 54)]:
        clump = (loose - 0.5) * 2.6 + noise(rng, (S, S), 40) * 0.5
        for _ in range(n):
            for _try in range(4):
                cx, cy = rng.uniform(0, S), rng.uniform(0, S)
                if clump[int(cy), int(cx)] > rng.normal(-0.2, 1.0): break
            r = rng.uniform(lo, hi) * 0.5 * k; r = max(r, 0.75); a = rng.uniform(0, 6.283); st = rng.uniform(0.68, 1.0); q, dx, dy = patch(cx, cy, r * 1.7 + 1.5)
            u, v = (dx * np.cos(a) + dy * np.sin(a)), (-dx * np.sin(a) + dy * np.cos(a)) / st; d = np.hypot(u, v) / r
            if r > 2.2:
                for _f in range(int(rng.integers(5, 10))): b = rng.uniform(0, 6.283); d = np.maximum(d, (u * np.cos(b) + v * np.sin(b)) / r / rng.uniform(0.78, 1.02))
            rise = r / k * rng.uniform(0.62, 1.05); top = np.clip(1 - d ** 2.4, 0, 1) ** 0.62; tilt = (u * rng.uniform(-0.25, 0.25) + v * rng.uniform(-0.25, 0.25)) / k; g = h[q]; lump = g.mean() + (top * rise + tilt * (top > 0)) - rise * rng.uniform(0.05, 0.4)
            in_ = np.clip((lump - g) / 0.6, 0, 1) * (d < 1.02); c = np.array(KIND[rng.choice(len(KIND), p=pk)][0], np.float32) * rng.uniform(0.82, 1.1)
            grain = 1 + (sand[q] * 0.05 if r > 2 else 0); h[q] = np.where(in_ > 0, np.maximum(g, g + (lump - g) * in_), g); col[q] = col[q] * (1 - in_[..., None] * 0.92) + (c * np.asarray(grain)[..., None] if r > 2 else c) * in_[..., None] * 0.92; own[q] = np.maximum(own[q], in_)
    # fines are dark in the hollows and beside a stone, pale where feet polish the rises
    for sg, amt in [(2.2, 0.11), (7, 0.05), (28, 0.05)]:
        dif = (h - gaussian_filter(h, sg, mode='wrap')); col *= (1 + np.clip(dif / dif.std(), -2.2, 1.6) * amt)[..., None]
    # bits of leaf and twig pressed in
    for _ in range(150):
        cx, cy, a, L = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 6.283), rng.uniform(6, 34) * k; q, dx, dy = patch(cx, cy, L); u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a) + 0.12 * L * np.sin((dx * np.cos(a) + dy * np.sin(a)) / L * 3)
        tw = rng.random() < 0.6; B = rng.uniform(0.7, 1.4) * k if tw else L * rng.uniform(0.2, 0.34); m = np.clip((1 - np.hypot(u / L * 1.02, v / B * (1 if tw else 1)) ** (6 if tw else 2)) * 3, 0, 1) if not tw else np.clip(B + 0.5 - np.abs(v), 0, 1) * (np.abs(u) < L * 0.95)
        c = np.array([(96, 76, 56), (128, 98, 62), (150, 116, 70), (82, 66, 52)][int(rng.integers(0, 4))], np.float32); col[q] = col[q] * (1 - m[..., None] * 0.85) + c * m[..., None] * 0.85; h[q] += m * (1.1 if tw else 0.6)
    save('yard', col, h / HEIGHT['yard'] * 255); return col, h


if __name__ == '__main__':
    a = sys.argv[1:]; show = a.pop(a.index('--show') + 1) if '--show' in a else None; a = [q for q in a if q != '--show'] or ['boards', 'yard']
    for n in a:
        c, h = {'boards': boards, 'yard': yard}[n]()
        if show:  # lit from the side, as it would be seen
            os.makedirs(show, exist_ok=True); mm = {'boards': 2400 / 2048, 'yard': 3000 / 2048}[n]; gy, gx = np.gradient(h / mm); N = np.stack([-gx, -gy, np.ones_like(gx)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
            L = np.array([0.62, -0.45, 0.64]); lit = np.clip((N * L).sum(-1), 0, 1) / L[2]; tint = np.array([196, 150, 108]) / 128 if n == 'boards' else 1
            Image.fromarray(np.clip(c * tint * (0.3 + 0.7 * lit[..., None]), 0, 255).astype(np.uint8)).save(os.path.join(show, n + '_lit.jpg'), quality=90)
