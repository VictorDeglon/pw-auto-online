#!/usr/bin/env python3
"""What every surface has on it once it has been used and stood outside: read by src/patina.js.
  python3 -I tools/textures/patina.py SRC      SRC: a folder of ambientCG 1K opacity maps (CC0), NAME_1K-JPG_Opacity.jpg
assets/pbr/patina_a.jpg  R brushed lines, G hairline scratches, B grain (128 is none)
assets/pbr/patina_b.jpg  R dust in blotches with lint in it, G what rain has run down, B finger marks and dried drops
Each scan is stretched over the whole range (its brightest half percent is 255), so src/patina.js can treat them all alike.
Saved without colour subsampling: the channels have nothing to do with one another."""
import sys, os
from PIL import Image, ImageChops, ImageFilter
S = 1024; SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'pbr')
def scan(n): return Image.open(f'{SRC}/{n}_1K-JPG_Opacity.jpg').convert('L').resize((S, S), Image.LANCZOS)
def stretch(im, lo=0.05, hi=0.995, g=1.0):
    h = im.histogram(); n = sum(h); a = b = None; c = 0
    for i, v in enumerate(h):
        c += v
        if a is None and c >= n * lo: a = i
        if b is None and c >= n * hi: b = i
    b = max(b, a + 1); return im.point(lambda v: int(255 * max(0, min(1, (v - a) / (b - a))) ** g + 0.5))
def wrapblur(im, r): # a blur that keeps the picture tileable
    p = int(r * 4) + 2; w = Image.new('L', (S + 2 * p, S + 2 * p))
    for ox in (-S, 0, S):
        for oy in (-S, 0, S): w.paste(im, (p + ox, p + oy))
    return w.filter(ImageFilter.GaussianBlur(r)).crop((p, p, p + S, p + S))
def high(im, r, k): return ImageChops.subtract(im, wrapblur(im, r), 1 / k, 128) # only what's finer than r
def seam(im): # how much more the picture jumps over its edge than inside: 1 is seamless
    e = sum(abs(im.getpixel((0, y)) - im.getpixel((S - 1, y))) for y in range(0, S, 4)); i = sum(abs(im.getpixel((511, y)) - im.getpixel((512, y))) for y in range(0, S, 4)); return e / max(1, i)
lines = stretch(scan('Scratches001'), 0.3, 0.992); hair = ImageChops.lighter(stretch(scan('Scratches003'), 0.55, 0.997), stretch(scan('Scratches005'), 0.6, 0.998).point(lambda v: int(v * 0.6)))
blot = stretch(scan('SurfaceImperfections001'), 0.04, 0.99, 1.15); lint = stretch(scan('SurfaceImperfections013'), 0.6, 0.996); run = stretch(scan('SurfaceImperfections003'), 0.05, 0.99)
prints = stretch(scan('Fingerprints001'), 0.1, 0.99); drops = stretch(scan('SurfaceImperfections007'), 0.7, 0.995)
noise = wrapblur(Image.effect_noise((S, S), 74), 0.8); grain = Image.blend(high(noise, 6, 1.6), high(blot, 5, 2.6), 0.45)
for n, im in dict(lines=lines, hair=hair, blot=blot, lint=lint, run=run, prints=prints, drops=drops).items(): print(f'{n:7s} seam {seam(im):.2f}  mean {sum(i * v for i, v in enumerate(im.histogram())) / S / S / 255:.3f}')
Image.merge('RGB', (lines, hair, grain)).save(f'{OUT}/patina_a.jpg', quality=84, subsampling=0)
Image.merge('RGB', (ImageChops.lighter(blot, lint.point(lambda v: int(v * 0.75))), run, ImageChops.lighter(prints.point(lambda v: int(v * 0.7)), drops))).save(f'{OUT}/patina_b.jpg', quality=84, subsampling=0)
for k in 'ab': print(k, os.path.getsize(f'{OUT}/patina_{k}.jpg') // 1024, 'KB')
