#!/usr/bin/env python3
"""The trees the survey missed, read off the aerial photo: data/canopy.json.

The tree survey (poway-data.js trees) finds single crowns and loses them where they touch, so the woods along the roads and
in the draws came out nearly bare. Here the photo (assets/ground, USGS NAIP, public domain) is read at a metre a pixel:
canopy is green over red, dark, and either rough or very dark (mown turf is smooth and lighter). Each crown's lit top becomes a tree, where no surveyed one stands already. Roads, roofs,
pools and lots are cleaned out by the game, as for the survey's own trees (src/world/treeFilter.js).

    python3 tools/nature/canopy.py [x0 z0 x1 z1 ...]     boxes in game metres; without any, the zones rebuilt so far
    ... --show out.jpg                                    also draws what it found over the photo

Needs Pillow. Output: { boxes, trees: [x, z, radius, ...] in decimetres }.
"""
import json, math, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ZONES = [(100, -5300, 1900, -3600)]  # as REBUILT in index.html
LAT0, LON0, DEG = 32.96, -117.035, math.pi / 180
ROUGH, DARK = 5, 60  # mean change of brightness over 5 m, and mean brightness, of 255
SPACING, NEAR = 5.6, 4.6  # metres between new crowns; and from a surveyed one, beyond its own radius

def data():
    s = open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])

def photo(A, x0, z0, x1, z1):
    """The photo over a box, one pixel a metre, north up."""
    def px(x, z):
        lat, lon = LAT0 - z / A['KZ'], LON0 + x / A['KX']
        return ((lon * DEG * A['R'] - A['X0']) / A['PX'] / 2, (A['Y1'] - math.log(math.tan(math.pi / 4 + lat * DEG / 2)) * A['R']) / A['PX'] / 2)
    a, b = px(x0, z0), px(x1, z1); X, Y, W, H = int(a[0]), int(a[1]), int(b[0]) + 2, int(b[1]) + 2
    im = Image.new('RGB', (W - X, H - Y))
    for i in range(8):
        for j in range(8):
            f = os.path.join(ROOT, 'assets', 'ground', f'g_{i}_{j}.jpg'); gx, gy = i * 2048, j * 2048
            if os.path.exists(f) and not (gx + 2048 < X or gx > W or gy + 2048 < Y or gy > H): im.paste(Image.open(f), (gx - X, gy - Y))
    w, h = int(x1 - x0), int(z1 - z0)
    return im.transform((w, h), Image.AFFINE, ((b[0] - a[0]) / w, 0, a[0] - X, 0, (b[1] - a[1]) / h, a[1] - Y), Image.BICUBIC)

def crowns(im, old, x0, z0):
    """Lit crown tops where the photo shows canopy and the survey has nothing."""
    w, h = im.size; s = im.filter(ImageFilter.GaussianBlur(0.8)); R, G, B = (list(c.getdata()) for c in s.split()); lum = list(s.convert('L').getdata())
    mask = Image.new('L', (w, h)); mask.putdata([255 if G[i] > R[i] * 1.06 + 1 and G[i] >= B[i] - 1 and lum[i] < 84 else 0 for i in range(w * h)])
    dens = list(mask.filter(ImageFilter.BoxBlur(4)).getdata()); top = list(s.convert('L').filter(ImageFilter.GaussianBlur(1.6)).getdata())
    L = im.convert('L'); rough = list(ImageChops.difference(L, L.filter(ImageFilter.BoxBlur(2))).filter(ImageFilter.BoxBlur(5)).getdata())
    mean = list(L.filter(ImageFilter.BoxBlur(4)).getdata()); C = 8; grid = {}
    def add(x, z, r): grid.setdefault((int(x // C), int(z // C)), []).append((x, z, r))
    for x, z, r in old: add(x - x0, z - z0, r)
    def free(x, z, r):
        gx, gz = int(x // C), int(z // C)
        for i in range(gx - 2, gx + 3):
            for j in range(gz - 2, gz + 3):
                for a, b, q in grid.get((i, j), ()):
                    if math.hypot(a - x, b - z) < (SPACING if q < 0 else NEAR + q * 0.55): return False
        return True
    cand = []
    for j in range(3, h - 3):
        for i in range(3, w - 3):
            k = j * w + i
            if dens[k] < 150 or (rough[k] < ROUGH and mean[k] > DARK): continue
            t = top[k]
            if all(t >= top[k + dj * w + di] for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2), (1, 1), (-1, 1), (1, -1), (-1, -1))): cand.append((-t, i, j, dens[k]))
    cand.sort(); out = []
    for t, i, j, d in cand:
        if not free(i, j, 0): continue
        hsh = math.sin(i * 12.9898 + j * 78.233) * 43758.5453; hsh -= math.floor(hsh); r = 2.7 + 2.3 * hsh * (0.55 + 0.45 * d / 255)
        grid.setdefault((int(i // C), int(j // C)), []).append((i, j, -1)); out.append((x0 + i + 0.5, z0 + j + 0.5, r))
    return out, mask

def main():
    a = sys.argv[1:]; show = None
    if '--show' in a: i = a.index('--show'); show = a[i + 1]; del a[i:i + 2]
    v = [float(q) for q in a]; boxes = [tuple(v[i:i + 4]) for i in range(0, len(v) - 3, 4)] or ZONES
    D = data(); T = D['trees']; flat = []
    for x0, z0, x1, z1 in boxes:
        old = [(T[i], T[i + 1], T[i + 3]) for i in range(0, len(T), 4) if x0 - 12 < T[i] < x1 + 12 and z0 - 12 < T[i + 1] < z1 + 12]
        im = photo(D['aerial'], x0, z0, x1, z1); new, mask = crowns(im, old, x0, z0)
        print(f'{x0:g},{z0:g}..{x1:g},{z1:g}: {len(old)} surveyed, {len(new)} more')
        for q in new: flat += [round(q[0] * 10), round(q[1] * 10), round(q[2] * 10)]
        if show:
            d = ImageDraw.Draw(im)
            for x, z, r in old: d.ellipse([x - x0 - r, z - z0 - r, x - x0 + r, z - z0 + r], outline=(90, 200, 255))
            for x, z, r in new: d.ellipse([x - x0 - r, z - z0 - r, x - x0 + r, z - z0 + r], outline=(255, 210, 60))
            im.save(show, quality=90)
    if '--dry' not in sys.argv: json.dump({'boxes': boxes, 'trees': flat}, open(os.path.join(ROOT, 'data', 'canopy.json'), 'w'), separators=(',', ':'))

main()
