"""The skin of Poway's granite (src/nature/granite.js) from two Poly Haven scans (CC0): python3 -I tools/nature/pack_granite.py RAWDIR OUTDIR
RAWDIR holds rock_boulder_dry_{d,n,h}.jpg and rock_face_03_{d,n,h}.jpg (2K). Writes granite{0,1}_c.webp: colour over its own mean, half way (127 = the mean), so the
shader gives the stone its colour; and granite{0,1}_n.webp: normal x, y, and height in blue."""
import sys
from PIL import Image, ImageStat, ImageFilter, ImageChops
raw, out, N = sys.argv[1], sys.argv[2], 1024
for i, (name, keep) in enumerate((('rock_boulder_dry', 0.8), ('rock_face_03', 0.35))):
    d = Image.open(f'{raw}/{name}_d.jpg').convert('RGB').resize((N, N), Image.LANCZOS)
    # its slow light and dark patches would show as a repeat: most of them out (a wrapped blur)
    big = Image.new('RGB', (N * 2, N * 2)); [big.paste(d, (x * N - N // 2, y * N - N // 2)) for x in range(3) for y in range(3)]
    slow = big.filter(ImageFilter.GaussianBlur(150)).crop((N // 2, N // 2, N // 2 + N, N // 2 + N)); m = ImageStat.Stat(d).mean
    bands = []
    for k, (a, b) in enumerate(zip(d.split(), slow.split())):
        lut = a.point(lambda v: v); q = Image.merge('RGB', (a, b, b)); px = ImageChops.add(ImageChops.subtract(a, b, 1, 128), Image.new('L', (N, N), 0)); bands.append(px)
    g = Image.merge('RGB', bands)  # 128 + (colour - slow)
    grey = g.convert('L'); g = Image.blend(Image.merge('RGB', (grey, grey, grey)), g, keep); g.save(f'{out}/granite{i}_c.webp', quality=86, method=6)
    n = Image.open(f'{raw}/{name}_n.jpg').convert('RGB').resize((N, N), Image.LANCZOS); h = Image.open(f'{raw}/{name}_h.jpg').convert('L').resize((N, N), Image.LANCZOS)
    r, gg, _ = n.split(); Image.merge('RGB', (r, gg, h)).save(f'{out}/granite{i}_n.webp', quality=90, method=6); print(name, 'mean', [round(v) for v in m], 'height', [round(v) for v in ImageStat.Stat(h).stddev])
