"""Packs tools/world/erode.mjs's maps: python3 erosion_pack.py DIR W H OUT -> OUT/erosion.webp (how far each post moved, 128 = not at all, 2 cm a step)
and OUT/erosion_flow.webp (where water runs, half as many posts each way)."""
import sys, os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
d, w, h, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
a = Image.frombytes('L', (w, h), open(os.path.join(d, 'd.raw'), 'rb').read()); f = Image.frombytes('L', (w, h), open(os.path.join(d, 'f.raw'), 'rb').read())
a.convert('RGB').save(os.path.join(out, 'erosion.webp'), quality=78, method=4)
f.resize((w // 2, h // 2), Image.BOX).convert('RGB').save(os.path.join(out, 'erosion_flow.webp'), quality=70, method=4)
b = Image.open(os.path.join(out, 'erosion.webp')).convert('L'); import random; rnd = random.Random(1)
e = sorted(abs(a.getpixel(p) - b.getpixel(p)) for p in ((rnd.randrange(w), rnd.randrange(h)) for _ in range(20000)))
print('packed', os.path.getsize(os.path.join(out, 'erosion.webp')), '+', os.path.getsize(os.path.join(out, 'erosion_flow.webp')), 'bytes; error', e[10000] * 2, 'cm typical,', e[19800] * 2, 'cm at worst in 99 of 100')
