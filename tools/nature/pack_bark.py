#!/usr/bin/env python3
"""Packs the bark of the grown trees (src/nature/proctrees.js) into assets/nature/bark.webp: one 512 px tile under the
other in KINDS' order, colour on the left, height (grey) on the right. The scans are recoloured to the trees of Poway:
most were taken in wet northern woods and are green with moss. Needs Pillow only.

  pack_bark.py SCANS OUT.webp      SCANS: a folder with the files named in KINDS (colour, and a height map or none)

Sources (all free to use and change, credited in assets/nature/CREDITS.md): Poly Haven, CC0; SeedThree, MIT;
higgs-foliage, MIT."""
import math, sys
from PIL import Image, ImageChops, ImageFilter, ImageStat

N = 512
# kind: colour file, height file, the colour to bring it to (sRGB), how much of the scan's own hue to keep, contrast
KINDS = [
    ('grey', 'bark_willow_02_diff.jpg', 'bark_willow_02_disp.jpg', (124, 114, 102), 0.35, 1.25),   # oak, olive, pepper: grey-brown, furrowed
    ('gum', 'eucalyptus_bark_diff.jpg', 'eucalyptus_bark_disp.jpg', (196, 186, 166), 0.2, 0.8),    # blue gum: smooth and pale
    ('syc', 'american_sycamore_albedo.png', None, (205, 197, 180), 0.7, 1.0),                      # western sycamore: plates flaking off a chalky skin
    ('manz', 'peeling_red_albedo.png', None, (134, 62, 42), 0.75, 1.1),                            # manzanita: red mahogany, peeling
    ('brown', 'sagebrush_branch_albedo.png', None, (112, 96, 80), 0.6, 1.15),                      # stems of the scrub: stringy
    ('pine', 'pine_bark_diff.jpg', 'pine_bark_disp.jpg', (140, 92, 66), 0.7, 1.25),                # Jeffrey and Torrey pine: cinnamon plates
]


def flatten(g, r):
    """takes the slow swells out of a map (a scan's own light, a trunk's curve), so a tile repeats without showing it"""
    t = Image.new('L', (N * 3, N * 3)); [t.paste(g, (i * N, j * N)) for i in range(3) for j in range(3)]
    low = t.filter(ImageFilter.GaussianBlur(r)).crop((N, N, N * 2, N * 2))
    return ImageChops.add(ImageChops.subtract(g, low, 1, 128), Image.new('L', (N, N), 0))


def stretch(g, lo=2, hi=98):
    h = g.histogram(); t = sum(h); a = b = None; c = 0
    for i, v in enumerate(h):
        c += v
        if a is None and c >= t * lo / 100: a = i
        if b is None and c >= t * hi / 100: b = i
    b = max(b, a + 1); return g.point([max(0, min(255, round((i - a) * 255 / (b - a)))) for i in range(256)])


def tile(kind, col, hgt, want, keep, con):
    c = Image.open(col).convert('RGB').resize((N, N), Image.LANCZOS)
    lum = flatten(c.convert('L'), 90)
    h = stretch(flatten(Image.open(hgt).convert('L').resize((N, N), Image.LANCZOS), 60)) if hgt else None
    if kind == 'syc': h = stretch(ImageChops.invert(lum.filter(ImageFilter.GaussianBlur(1.6))))        # the grey and tan plates stand over the white skin
    elif h is None: h = stretch(lum.filter(ImageFilter.GaussianBlur(0.8)))
    mean = ImageStat.Stat(c).mean; ml = ImageStat.Stat(lum).mean[0]; hs = c.convert('L'); C = c.load(); L = lum.load(); H = h.load(); G = hs.load()
    out = Image.new('RGB', (N, N)); O = out.load()
    for y in range(N):
        for x in range(N):
            k = 1 + (L[x, y] - ml) / 128 * con; cav = 0.62 + 0.42 * min(1, H[x, y] / 150); px = C[x, y]; g = max(1, G[x, y]); w = want
            if kind == 'gum': cav = 0.8 + 0.22 * H[x, y] / 255  # smooth: its ribbons and blue-grey stretches are painted on by the shader (vegetation.js), or every tile showed the same patch
            v = [max(0, min(255, round(w[i] * k * cav * (1 - keep + keep * (px[i] / g) / (mean[i] / (sum(mean) / 3)))))) for i in range(3)]
            O[x, y] = tuple(v)
    return out, h.point([round(i * 0.92 + 10) for i in range(256)])


def main():
    src, dst = sys.argv[1:3]; sheet = Image.new('RGB', (N * 2, N * len(KINDS)))
    for i, (k, c, h, w, keep, con) in enumerate(KINDS):
        a, b = tile(k, f'{src}/{c}', h and f'{src}/{h}', w, keep, con); sheet.paste(a, (0, i * N)); sheet.paste(b.convert('RGB'), (N, i * N)); print(k, [round(v) for v in ImageStat.Stat(a).mean])
    sheet.save(dst, quality=88, method=6)


main()
