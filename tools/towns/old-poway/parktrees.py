#!/usr/bin/env python3
"""The crowns of Old Poway Park, one by one, from a USGS aerial (public domain): data/towns/old-poway/parktrees.js.

The park is one closed canopy; trees.py, which looks for lit tops, finds a third of it. Here the canopy itself is cut out (green over red, dark, and not as
yellow as mown lawn) and filled crown by crown, the biggest circle that still fits first, clear of rails, paths, buildings and
streets. Each crown's mean colour is written with it: src/world/towns/old-poway/rules.js picks the species by it and by how near the creek is.

    node build/op/plantmap.mjs plants.json                                          the rails, paths and buildings, as the game has them
    python3 -I tools/towns/old-poway/parktrees.py AERIAL plants.json [--show OUT.jpg]

AERIAL: 0.2 m a pixel, its pixel (610, 277) at x -132.5, z -1173. Needs Pillow, numpy, scipy.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
M, U0, V0, X0, Z0 = 0.2, 610, 277, -132.5, -1173
a = [v for v in sys.argv[1:] if not v.startswith('--')]; J = json.load(open(a[1])); im = Image.open(a[0]).convert('RGB'); W, H = im.size
A = np.asarray(im).astype(float); S = np.stack([nd.gaussian_filter(A[..., k], 2) for k in range(3)], -1); R, G, B = S[..., 0], S[..., 1], S[..., 2]; L = S @ [0.3, 0.59, 0.11]
raw = A @ [0.3, 0.59, 0.11] # measured on this photo: crowns G/R 1.05 to 2, G/B 1.1 to 1.57, darker than 84; lawn G/B 1.6 to 1.8; dirt and paving G/R under 0.98
can = (G > R * 1.03) & (G > B * 1.03) & (G < B * 1.6) & (L < 86); can = nd.binary_opening(nd.binary_closing(can, iterations=4), iterations=5)
def px(p): return [(U0 + (x - X0) / M, V0 + (z - Z0) / M) for x, z in p]
def drawn(f): m = Image.new('L', (W, H)); f(ImageDraw.Draw(m)); return np.asarray(m) > 0
trunk = np.ones((H, W), bool) # where a trunk may stand
rail = drawn(lambda d: [d.line(px(p + ([p[0]] if i == 0 else [])), fill=255, width=2) for i, p in enumerate(J['rails'])]); trunk &= nd.distance_transform_edt(~rail) * M > 2.3
path = drawn(lambda d: [d.line(px(p), fill=255, width=2) for p in J['paths']]); trunk &= nd.distance_transform_edt(~path) * M > 1.5
house = drawn(lambda d: [d.polygon(px(p), fill=255) for p in J['stand'] + J.get('houses', [])]); trunk &= nd.distance_transform_edt(~house) * M > 1.2
street = drawn(lambda d: d.rectangle([(U0 + (-117.2 - X0) / M), 0, W, H], fill=255)); trunk &= ~street
park = drawn(lambda d: d.rectangle([0, 24, W, H], fill=255)); trunk &= park
out = []; free = can.copy(); yy, xx = np.mgrid[0:H, 0:W]
for _ in range(400):
    D = nd.distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1] * M; D = np.minimum(D, 5.6) - 0.004 * np.hypot(xx - W / 2, yy - H / 2) * M * 0.1; D[~trunk] = 0
    k = int(D.argmax()); v, u = divmod(k, W); r = float(D[v, u])
    if r < 2.3: break
    c = (xx - u) ** 2 + (yy - v) ** 2; m = c < (r / M) ** 2; n = max(1, m.sum()); col = [int(q) for q in (A[m] * (raw[m] > np.median(raw[m]))[:, None]).sum(0) / max(1, (raw[m] > np.median(raw[m])).sum())]
    out.append([round((X0 + (u - U0) * M) * 10), round((Z0 + (v - V0) * M) * 10), round(r * 1.12 * 10), *col]); free &= c > (r * 0.92 / M) ** 2; trunk &= c > (max(3.4, r * 0.95) / M) ** 2
out.sort(); print(len(out), 'crowns, canopy', round(can.sum() * M * M), 'm2, covered', round(100 - 100 * free.sum() / can.sum()), '%')
here = os.path.dirname(os.path.abspath(__file__)); open(os.path.join(here, '..', '..', '..', 'data', 'towns', 'old-poway', 'parktrees.js'), 'w', newline='\n').write('// made by tools/towns/old-poway/parktrees.py from a USGS aerial (public domain): x, z, radius in decimetres, then the colour of its sunlit half\nexport default [' + ','.join(str(v) for t in out for v in t) + '];\n')
if '--show' in sys.argv:
    s = im.copy(); d = ImageDraw.Draw(s)
    for x, z, r, *c in out: u, v = U0 + (x / 10 - X0) / M, V0 + (z / 10 - Z0) / M; q = r / 10 / M; d.ellipse([u - q, v - q, u + q, v + q], outline=(255, 200, 0)); d.ellipse([u - 2, v - 2, u + 2, v + 2], fill=(255, 60, 60))
    s.resize((W * 3 // 2, H * 3 // 2), Image.LANCZOS).save(a[2] if len(a) > 2 else 'parktrees.jpg', quality=88)
