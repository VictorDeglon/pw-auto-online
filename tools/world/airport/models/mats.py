"""What the airport's things are made of: one sheet of small tiling materials for src/world/towns/airport/props/stuff.js.
    python -I tools/world/airport/models/mats.py SCANS      SCANS: a folder with NAME/{c,n,r,a}.jpg of the free scans named below (Poly Haven and ambientCG, 1k, CC0)
Two pictures, five by five tiles of 512: props_m_c.webp the colour as a change from its own mean (linear mean 0.4, so the tint a model gives is the colour you see), props_m_n.webp the normal's x and y and the roughness.
Grain and brushing run along u in every one of them. The order is stuff.js's MATS."""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
D, OUT, N, W = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../assets/towns/airport/'), 512, 5
rng = np.random.default_rng(7); lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - .055)
def img(n, k, turn=0):
    p = f'{D}/{n}/{k}.jpg'
    if not os.path.exists(p): return None
    im = Image.open(p).convert('RGB').resize((N, N), Image.LANCZOS); a = np.asarray(im, float) / 255; return np.rot90(a) if turn else a
noise = lambda s, a=None: (lambda q: (q - q.mean()) / q.std())(G(rng.normal(size=(N, N)), s if a is None else (s, a), mode='wrap'))
def bump(h, k):  # a height in pixels as a normal's x, y
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l, gy / l], -1)
flatn = np.zeros((N, N, 2)); grey = np.ones((N, N, 3)); smudge = np.clip(noise(26) * .5 + noise(9) * .35, -1, 1.6)
def scan(n, turn=0, hue=1., con=1., rough=None, bumpy=1.):  # a scan: its colour over its own mean, how much of its hue and contrast is kept, its roughness moved to a mean
    c = lin(img(n, 'c', turn)); a = img(n, 'a', turn); c = c * (.5 + .5 * a[..., :1]) if a is not None else c; big = np.stack([G(c[..., i], 90, mode='wrap') for i in range(3)], -1); c = c / big; l = c.mean(-1, keepdims=True); c = l + (c - l) * hue; c = np.clip(c, .02, None) ** con; c /= c.mean((0, 1))
    m = img(n, 'n', turn)[..., :2] * 2 - 1; m = np.stack([-m[..., 1], m[..., 0]], -1) if turn else m; r = img(n, 'r', turn)[..., 0]; r = r if rough is None else np.clip((r - r.mean()) * 1.1 + rough, .04, 1); return c, m * bumpy, r
def scratch(k, l=70):  # fine hairlines every way
    a = np.zeros((N, N))
    for _ in range(k):
        x, y, t, n = rng.uniform(0, N), rng.uniform(0, N), rng.uniform(0, 6.283), int(rng.uniform(.3, 1) * l); b = rng.normal(0, .012)
        for i in range(n): t += b; x += np.cos(t); y += np.sin(t); a[int(y) % N, int(x) % N] = max(a[int(y) % N, int(x) % N], 1 - abs(2 * i / n - 1))
    return a
def made(h=None, k=0., rough=.5, dr=.06, tone=.03, hair=0):
    s = scratch(hair) if hair else 0; c = grey * (1 + smudge[..., None] * -tone + (noise(1.1) * tone * .5)[..., None]) + (s[..., None] * .06 if hair else 0); return c / c.mean((0, 1)), bump(h, k) if h is not None else flatn, np.clip(rough + smudge * dr + (s * .16 if hair else 0), .04, 1)
def perf():  # a sheet with round holes, 16 rows a tile
    y, x = np.mgrid[0:N, 0:N] / N * 16; d = 9 * np.ones((N, N))
    for ox, oy in ((0, 0), (.5, .5)): d = np.minimum(d, np.hypot((x - ox + .5) % 1 - .5, (y - oy + .5) % 1 - .5))
    hole = np.clip((.27 - d) * 22, 0, 1); c = grey * (1 - .93 * hole[..., None]); return c / c.mean(), bump(-G(np.clip((.3 - d) * 9, 0, 1), .8, mode='wrap') * 3, 1), .42 + hole * .4
def web():  # nylon webbing: plaited ribs along u
    y, x = np.mgrid[0:N, 0:N] / N; r = y * 14; row = np.floor(r); f = r % 1; p = (x * 26 + np.where(row % 2 > 0, f, 1 - f) * 1.0) % 1; h = np.sin(np.pi * f) ** .6 * np.sin(np.pi * p) ** .5; c = grey * (.55 + .6 * h[..., None]); return c / c.mean(), bump(h * 5, 1), .62 + .2 * (1 - h)
def soil():
    h = noise(2.2) * .5 + noise(5) * .8 + noise(1) * .25; k = noise(3); c = np.stack([1 + h * .22 + k * .05, 1 + h * .2, 1 + h * .18 - k * .06], -1); return np.clip(c, .15, 3) / c.mean((0, 1)), bump(h * 2.4, 1), np.full((N, N), .95)
def tile():  # glazed wall tiles, eight courses a tile of this, every other one half a tile along; each a little its own
    y, x = np.mgrid[0:N, 0:N] / N; r = np.floor(y * 8); u = (x * 4 + (r % 2) * .5) % 4; k = (np.floor(u) + r * 4).astype(int); fu, fv = u % 1, y * 8 % 1; d = np.minimum(np.minimum(fu, 1 - fu) * 2, np.minimum(fv, 1 - fv)); t = np.clip((d - .03) * 28, 0, 1); q = rng.normal(size=(32, 3)); c = grey * (1 + .05 * q[k, 0][..., None]) * (.62 + .38 * t[..., None])
    n = bump(np.clip((d - .02) * 12, 0, 1) * 3 + noise(14) * .5, .5); n[..., 0] += q[k, 1] * .012 * t; n[..., 1] += q[k, 2] * .012 * t; return c / c.mean(), n, .8 - .7 * t + np.clip(smudge, 0, 1) * .06
grain = noise(1.5); peel = noise(2.0) * .6 + noise(3.4) * .4; cell = np.abs(noise(2.4)) ** .5; st = scan('Metal009', 0, 0, .8, .3, 1.4)
L = [made(), made(cell * 1.5, .42, .5, .05, .035), made(peel, .10, .44, .06, .025), (st[0], st[1], np.clip(st[2] + smudge * .05, .12, .7)), made(noise(40), .5, .09, .035, .01, 90), scan('Rubber004', 0, 0, .7, .78, 1.2), scan('brown_leather', 0, .3, .8, .5, 1.9), scan('Fabric030', 0, 0, .7, .88, 1.1), scan('knitted_fleece', 0, 0, 1, .95, 1.6),
     scan('oak_veneer_01', 1, 1, .8, .5, 1.4), scan('natural_walnut_veneer', 0, .8, .8, .46, 1.3), scan('Terrazzo018', 0, .3, .22, .24, .5), scan('Cardboard004', 0, .25, .9, .86, 1.3), scan('DiamondPlate008C', 0, 0, .6, .42, 1.2), scan('Wicker011A', 0, .8, .9, .62, 1), perf(), web(), scan('Carpet016', 0, .3, 1.2, .97, 1.4), made(noise(30), .7, .15, .05, .012, 60), scan('Paper001', 0, 0, 1, .82, 1.2), soil(), tile()]
cs, ns = np.zeros((W * N, W * N, 3)), np.zeros((W * N, W * N, 3)); ns[..., :2] = .5
for i, (c, n, r) in enumerate(L):
    y, x = i // W * N, i % W * N; cs[y:y + N, x:x + N] = srgb(np.clip(c * .4, 0, 1)); l = np.sqrt(np.maximum(1, (n ** 2).sum(-1, keepdims=True) * 1.02)); ns[y:y + N, x:x + N] = np.concatenate([n / l * .5 + .5, r[..., None]], -1)
for n, a, q in (('props_m_c', cs, 86), ('props_m_n', ns, 92)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n + '.webp', quality=q, method=6, exact=True); print(n, os.path.getsize(OUT + n + '.webp') // 1024, 'KB')
