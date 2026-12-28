#!/usr/bin/env python3
"""The finishes of rooms and street things: cloth, leather, plastic, brushed metal, enamel, wood, paper, stone, and the
marks of use over them (scratches, hands, grime, chips, runs). -> assets/towns/coast/finish_c.webp, finish_n.webp
  python3 tools/textures/finish.py CACHE        CACHE: a folder for the downloads (ambientCG, CC0, 1K JPG; fetched when missing)
Both are strips of 512 px squares, one below the other, loaded as texture arrays by src/world/towns/coast/finish.js (LAYERS there is this list).
finish_c: colour divided by its own mean (a quarter, linear), so the colour given is the colour and the scan brings what varies.
finish_n: normal x, normal y, roughness. The last two squares of finish_c are masks (linear): scratches, hands, grime | chips, runs, specks."""
import sys, io, os, zipfile, urllib.request
import numpy as np
from PIL import Image
S = 512
LAYERS = [ # name, ambientCG id
    ('tweed', 'Fabric030'), ('weave', 'Fabric061'), ('linen', 'Fabric066'), ('leather', 'Leather026'), ('carpet', 'Carpet012'), ('plastic', 'Plastic013A'), ('powder', 'Plastic012A'),
    ('brushed', 'Metal009'), ('smooth', 'Metal055A'), ('bronze', 'Metal007'), ('plaster', 'PaintedPlaster017'), ('walnut', 'Wood051'), ('oak', 'Wood049'), ('paper', 'Paper001'), ('card', 'Cardboard004'),
    ('rubber', 'Rubber004'), ('terrazzo', 'Terrazzo013'), ('terrazzo2', 'Terrazzo005'), ('marble', 'Marble012'), ('black', 'Marble016'), ('travertine', 'Travertine009'), ('enamel', 'PaintedMetal012'), ('herring', 'PavingStones137'), ('slabs', 'PavingStones126A')]
MARKS = [[('Scratches005', 'Opacity'), ('Fingerprints009', 'Opacity'), ('SurfaceImperfections015', 'Opacity')], [('PaintedMetal004', 'Metalness'), ('Leaking005', 'Opacity'), ('SurfaceImperfections013', 'Opacity')]]
cache = sys.argv[1]; os.makedirs(cache, exist_ok=True)
def get(a, k):
    z = os.path.join(cache, a + '.zip')
    if not os.path.exists(z) or not os.path.getsize(z):
        q = urllib.request.Request(f'https://ambientcg.com/get?file={a}_1K-JPG.zip', headers={'User-Agent': 'asset-fetch/1.0'}); open(z, 'wb').write(urllib.request.urlopen(q, timeout=90).read())
    Z = zipfile.ZipFile(z); n = [n for n in Z.namelist() if n.endswith(f'_{k}.jpg') and '/' not in n]
    if not n: return None
    return np.asarray(Image.open(io.BytesIO(Z.read(n[0]))).convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
C, N = [], []
for name, a in LAYERS:
    c = lin(get(a, 'Color')); m = c.reshape(-1, 3).mean(0); c = c / np.maximum(m, 0.004) * 0.25
    n, r = get(a, 'NormalGL'), get(a, 'Roughness'); C.append(np.clip(srgb(np.clip(c, 0, 1)), 0, 1)); N.append(np.dstack([n[..., 0], n[..., 1], r[..., 0] if r is not None else np.full((S, S), 0.5, np.float32)]))
    print(f'{name:10} {a:18} rough {N[-1][..., 2].mean():.2f} +- {N[-1][..., 2].std():.2f}  colour +- {c.std() * 4:.2f}  relief {np.abs(n[..., :2] - 0.5).mean() * 2:.3f}')
for row in MARKS:
    o = []
    for a, k in row: v = get(a, k)[..., 0]; lo, hi = np.percentile(v, 1), np.percentile(v, 99.7); o.append(np.clip((v - lo) / max(hi - lo, 0.02), 0, 1)); print(a, k, f'{o[-1].mean():.3f}')
    C.append(srgb(np.dstack(o)))
for f, L, q in (('finish_c', C, 84), ('finish_n', N, 90)):
    p = f'assets/towns/coast/{f}.webp'; Image.fromarray((np.clip(np.concatenate(L), 0, 1) * 255 + 0.5).astype(np.uint8)).save(p, quality=q, method=5); print(p, os.path.getsize(p) // 1024, 'KB', len(L), 'squares')
