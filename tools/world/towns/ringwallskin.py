#!/usr/bin/env python3
"""The walls' skins for the ring's towns: five scanned finishes with their depth, a smooth block wall laid of one of them, and one sheet of what a plasterer's hand and thirty years do over metres.
  python3 -I tools/world/towns/ringwallskin.py SCANS [--look OUT.jpg]  [--only split,block]    SCANS: a folder with <id>_c, _n (OpenGL), _h of each id below at 1k (Poly Haven, CC0; --fetch gets them)
Writes assets/world/ringwall_<name>.webp, each four grey pictures side by side, 1024 square: slope along, slope up, light and dark (0.5: the mean), height (1: the face, 0: the deepest);
and ringwall_hand.webp the same way, 8 m square: tone, slope along, slope up of a wall that is not flat, and dirt. Grey, because a WebP keeps colour at half the size: slopes kept as colours come out blurred.
src/world/towns/ring/plaster.js draws with them. About ten seconds."""
import sys, os, json, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_closing
MARKS = 'plastered_wall'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); OUT = os.path.join(ROOT, 'assets/world'); DIR = sys.argv[1]; N = 1024
# name: scan, metres it covers, the scan's own very slow waves kept (0..1), how strong its light and dark is kept
SKINS = {'trowel': ('patterned_clay_plaster', 2.0, 0.35, 0.45), 'lace': ('white_stucco_02', 1.8, 0.2, 0.7), 'sand': ('plastered_wall_05', 2.0, 0.12, 0.75), 'precast': ('granular_concrete', 2.4, 0.1, 1.0), 'split': ('concrete_block_wall', 2.032, 0.3, 0.9), 'block': ('granular_concrete', 1.6256, 0.0, 0.55)}
def fetch():
    ua = {'User-Agent': 'texture fetch'}; get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=60).read()
    for i in [*(v[0] for v in SKINS.values()), MARKS]:
        f = json.loads(get(f'https://api.polyhaven.com/files/{i}'))
        for key, suf, fmt in (('Diffuse', 'c', 'jpg'), ('nor_gl', 'n', 'jpg'), ('Displacement', 'h', 'png')):
            p = os.path.join(DIR, f'{i}_{suf}.{fmt}')
            if not os.path.exists(p): open(p, 'wb').write(get(f[key]['1k'][fmt]['url']))
if '--fetch' in sys.argv: fetch()
def grey(p):
    a = np.asarray(Image.open(p)).astype(np.float32); a = a if a.ndim == 2 else a[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32); return a / (65535 if a.max() > 255.5 else 255)
def blur(a, s): return G(a, s, mode='wrap')
def spread(a, lo, hi, a0=0.0, a1=1.0): p, q = np.percentile(a, [lo, hi]); return np.clip(a0 + (a - p) / (q - p + 1e-9) * (a1 - a0), 0, 1)
def strip(name, parts): Image.fromarray(np.hstack([np.clip(p * 255 + 0.5, 0, 255).astype(np.uint8) for p in parts])).convert('L').save(os.path.join(OUT, f'ringwall_{name}.webp'), quality=86, method=6)
DISC = np.hypot(*np.mgrid[-6:7, -6:7]) <= 6.3
def hairs(a): # where the hairlines are that a scan is full of: hooks and little boxes, which nobody's trowel leaves, and which showed as black scratches on a wall in the shade
    b = np.pad(blur(a, 0.7), 16, mode='wrap'); d = (grey_closing(b, footprint=DISC) - b)[16:-16, 16:-16]; return np.clip(blur(np.clip((d / a.std() - 0.45) / 0.35, 0, 1), 1.4) * 2.2, 0, 1)
def healed(a, m, s=5.0): return a * (1 - m) + m * blur(a * (1 - m), s) / (blur(1 - m, s) + 1e-3) # filled from the plaster round them, whose grain stays
def one(name):
    i, m, slow, dark = SKINS[name]; h = grey(f'{DIR}/{i}_h.png'); n = np.asarray(Image.open(f'{DIR}/{i}_n.jpg').convert('RGB')).astype(np.float32) / 255; c = grey(f'{DIR}/{i}_c.jpg') ** 2.2
    n = n[..., :2] - 0.5; n = np.dstack([n[..., k] - blur(n[..., k], 0.16 / m * N) * (1 - slow) for k in (0, 1)])
    if name == 'trowel': # the sweeps of a hand, without the comb that scored them, and over them the marks and grain of a float
        i2 = MARKS; g = grey(f'{DIR}/{i2}_h.png'); g = g - blur(g, 24); hair = hairs(g); g = healed(g, hair); print('hairlines', round(float(hair.mean()) * 100), '%'); e = np.asarray(Image.open(f'{DIR}/{i2}_n.jpg').convert('RGB')).astype(np.float32)[..., :2] / 255 - 0.5; e = np.dstack([e[..., k] - blur(e[..., k], 60) for k in (0, 1)]); q = healed(grey(f'{DIR}/{i2}_c.jpg') ** 2.2, hair); e = np.dstack([healed(e[..., k], hair) for k in (0, 1)])
        h = blur(h, 5) / h.std() * 0.5 + g / g.std() * 0.8; n = np.dstack([blur(n[..., k], 5) for k in (0, 1)]) * 0.8 + e * 0.8; c = blur(c, 5) ** 0.4 * q
    n = n + 0.5
    if name == 'split': h, c, n = courses(h), courses(c), courses(n); n = np.dstack([n[..., 0], (n[..., 1] - 0.5) * 1.25 + 0.5])
    if name == 'block': return laid(c, h, dark)
    low = blur(h, 0.13 / m * N); h = h - low * (1 - slow); h = spread(h, 0.6, 99.2)
    if name == 'trowel': r = np.random.default_rng(5); w = blur(r.standard_normal((N, N)).astype(np.float32), 0.9); w /= w.std(); h = np.clip(0.44 + 0.46 * h + 0.045 * w, 0, 1); n = n + np.dstack([np.roll(w, 1, 1) - np.roll(w, -1, 1), np.roll(w, -1, 0) - np.roll(w, 1, 0)]) * 0.022 # smoothed by hand: shallow, with the sand in it standing out evenly
    # what is slower than a hand or two belongs to the wall, not to its skin
    c = c / (blur(c, 0.14 / m * N) + 1e-6); c = 0.5 + (c - np.median(c)) * 0.5 * dark; k = 0.18 * (blur(h, 2.5) - blur(h, 22)); c = c + k # a hollow is darker than a ridge, scan or no scan
    strip(name, [n[..., 0], n[..., 1], np.clip(c, 0.05, 0.95), h]); return name, n, c, h
def courses(a): # split blocks, their rough side out. The scan's eight courses are 25 cm high and ours 20: two more are laid on, moved along by two blocks, each cut through the middle of its joints
    b = np.roll(a, -54, 0); b = np.concatenate([b, np.roll(b[2 * N // 8:4 * N // 8], 2 * N // 5, 1)], 0); f = lambda q: np.asarray(Image.fromarray(q.astype(np.float32)).resize((N, N), Image.LANCZOS)); return f(b) if b.ndim == 2 else np.dstack([f(b[..., i]) for i in range(b.shape[2])])
def laid(c, h, dark): # smooth blocks 40 by 20 cm in running bond, painted over: tooled joints a centimetre wide, each block set a hair differently, a chipped corner here and there
    r = np.random.default_rng(31); bw, bh, sm = N // 4, N // 8, lambda a: blur(a, 1.1); yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); row = (yy // bh).astype(int); X = (xx + (row % 2) * bw / 2) % N; col = (X // bw).astype(int); u, v = X % bw, yy % bh; d = np.minimum(np.minimum(u, bw - u), np.minimum(v, bh - v)); wob = 1.0 * blur(r.standard_normal((N, N)).astype(np.float32), 5) / 0.055
    jw = 3.3; z = np.clip((d + 0.35 * wob - jw) / 2.6, 0, 1); z = z * z * (3 - 2 * z); joint = 0.5 * np.clip(1 - (d / (jw + 1.5)) ** 2, 0, 1); chip = np.zeros((N, N), np.float32)
    for _ in range(26): i, j = r.integers(0, 4), r.integers(0, 8); x0, y0 = i * bw - (j % 2) * bw / 2 + (bw if r.random() < 0.5 else 0) + r.normal() * 5, j * bh + (bh if r.random() < 0.5 else 0) + r.normal() * 3; q = np.hypot((xx - x0 + N / 2) % N - N / 2, ((yy - y0 + N / 2) % N - N / 2) * 1.3) + 2.2 * wob; chip = np.maximum(chip, np.clip((5 + 10 * r.random() - q) / 4, 0, 1))
    set_ = r.standard_normal((8, 5)); tilt = r.standard_normal((8, 5, 2)); lay = set_[row, col] * 0.035 + (tilt[row, col, 0] * (u / bw - 0.5) + tilt[row, col, 1] * (v / bh - 0.5)) * 0.05
    g = (h - blur(h, 14)); g = g / g.std(); pits = np.clip(-g - 1.35, 0, 1.4); z = z * (0.8 + lay + 0.016 * g - 0.10 * pits) + (1 - z) * (0.16 + 0.10 * (1 - joint) + 0.02 * g); z = z * (1 - 0.55 * chip) + 0.0; z = np.clip(sm(z), 0, 1)
    k = 11.0; gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * k * 0.09; gy = -(np.roll(z, -1, 0) - np.roll(z, 1, 0)) * k * 0.09; nn = np.dstack([np.clip(0.5 - gx, 0, 1), np.clip(0.5 - gy, 0, 1)])
    c = c / (blur(c, 40) + 1e-6); t = 0.5 + (c - np.median(c)) * 0.16 * dark + r.standard_normal((8, 5))[row, col] * 0.014 - 0.13 * (1 - np.clip((d - 1.5) / 4, 0, 1)) - 0.06 * chip
    strip('block', [nn[..., 0], nn[..., 1], np.clip(t, 0.05, 0.95), z]); return 'block', nn, t, z
def noise(seed, lo, hi, ax=1.0, ay=1.0, tilt=0.0): # a tile that joins: waves between lo and hi metres long, stretched by ax, ay
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N, 8.0 / N); fx, fy = np.meshgrid(f, f); q = np.hypot(fx * ax, fy * ay) + 1e-9; w = np.exp(-(np.log(q * np.sqrt(lo * hi)) / np.log(hi / lo) * 2.2) ** 2) * q ** -tilt; a = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * w).real; return ((a - a.mean()) / a.std()).astype(np.float32)
def hand():
    px = 8.0 / N; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); r = np.random.default_rng(77)
    z = noise(1, 0.7, 2.6) * 0.0032 + noise(2, 0.22, 0.7) * 0.0004 # the wall is out of true by a few millimetres
    for _ in range(420): # a trowel's sweeps: a long shallow arc, pressed at one edge, a ridge left at the other
        x0, y0, R, a, L, w, d = r.random() * N, r.random() * N, (0.5 + r.random() * 0.6) / px, r.random() * 6.283, 0.5 + r.random() * 0.8, (0.07 + 0.07 * r.random()) / px, (0.0004 + 0.0007 * r.random())
        k = int(w * 1.6 + L * R * 0.65) + 2; k = min(k, N // 2 - 1); iy, ix = np.mgrid[-k:k + 1, -k:k + 1]; X, Y = int(x0), int(y0); dx, dy = ix + np.cos(a) * R, iy + np.sin(a) * R; rr = np.hypot(dx, dy) - R; an = (np.arctan2(dy, dx) - a + np.pi) % (2 * np.pi) - np.pi; u = rr / w; on = np.clip(1.25 - np.abs(an) / (L * 0.5), 0, 1) * (np.abs(u) < 1.6)
        z[np.ix_((Y + iy[:, 0]) % N, (X + ix[0]) % N)] += (on * d * (np.exp(-((u - 0.9) / 0.13) ** 2) * 1.2 - np.clip(1 - u * u, 0, 1) * 0.6)).astype(np.float32)
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * px); gy = -(np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * px) # (pictures run down, walls up)
    t = 0.5 + 0.034 * noise(3, 1.4, 4.0) + 0.018 * noise(4, 0.3, 1.0, 1.0, 0.4) + 0.012 * noise(5, 0.05, 0.16)
    for _ in range(9): # places made good and painted from another can
        x0, y0, w, h, k = r.random() * N, r.random() * N, (0.25 + 0.6 * r.random()) / px, (0.2 + 0.4 * r.random()) / px, (r.random() - 0.5) * 0.13; ex = np.abs((xx - x0 + N / 2) % N - N / 2) - w / 2; ey = np.abs((yy - y0 + N / 2) % N - N / 2) - h / 2; e = np.maximum(ex, ey) + 5 * noise(200 + _, 0.05, 0.3); t += k * np.clip(0.5 - e / 5, 0, 1)
    dirt = np.clip(0.5 + 0.2 * noise(6, 0.05, 0.5, 1.0, 0.09) + 0.17 * noise(7, 0.5, 2.5), 0, 1)
    strip('hand', [np.clip(t, 0, 1), np.clip(0.5 + gx * 4, 0, 1), np.clip(0.5 + gy * 4, 0, 1), dirt]); return t, gx, gy, dirt
ONLY = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else list(SKINS)
with ThreadPoolExecutor(4) as ex: H = ex.submit(hand); R = list(ex.map(one, ONLY)); hd = H.result()
print(', '.join(f'{k} {os.path.getsize(os.path.join(OUT, f"ringwall_{k}.webp")) // 1024} KB' for k in [*SKINS, 'hand']))
if '--look' in sys.argv: # a wall of each in low sun: 2 m by 2 m
    L = np.array([-0.78, 0.42, 0.46]); L /= np.linalg.norm(L); t = []
    for name, n, c, h in R: nx, ny = (n[..., 0] * 2 - 1) * 1.5, (n[..., 1] * 2 - 1) * 1.5; q = np.sqrt(nx * nx + ny * ny + 1); d = np.clip((nx * L[0] + ny * L[1] + L[2]) / q, 0, 1); v = np.array([0.72, 0.56, 0.39])[None, None] * (c[..., None] * 2) * (0.28 + 1.5 * d[..., None]) * (0.55 + 0.45 * h[..., None]); t.append(np.clip(v, 0, 1) ** (1 / 2.2))
    z, gx, gy, dr = hd; d = np.clip((-gx * L[0] - gy * L[1] + L[2]) / np.sqrt(gx * gx + gy * gy + 1), 0, 1); v = np.array([0.72, 0.56, 0.39])[None, None] * (z[..., None] * 2) * (0.28 + 1.5 * d[..., None]); t.append(np.clip(v, 0, 1) ** (1 / 2.2)); Image.fromarray((np.hstack([a[:760, :760] for a in t]) * 255).astype(np.uint8)).resize((2000, 400), Image.LANCZOS).save(sys.argv[sys.argv.index('--look') + 1], quality=90)
