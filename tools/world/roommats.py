#!/usr/bin/env python3
"""The shop rooms' materials, packed into two sheets of 4 x 6 cells (assets/world/rooms_c.webp: colour with its occlusion;
rooms_n.webp: normal x, normal y, roughness), read by src/world/roommat.js.
  python3 -I tools/world/roommats.py SRC       SRC: a folder of Poly Haven 1K maps, NAME_c / _n / _r / _a.jpg
Scans are Poly Haven's (CC0); the ones with no scan here (steel, ceiling tile, vinyl, terrazzo, quartz, card, plastic) are drawn below.
Wood grain runs along the cell's x. Prints the table roommat.js needs: metres a repeat and mean colour (linear)."""
import sys, os, math, random
from PIL import Image, ImageChops, ImageFilter, ImageDraw, ImageOps, ImageStat
S = 512; SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'world')
rnd = random.Random(7)

def scan(name, turn=False, crop=1.0, ao=0.7):
    def get(k, mode):
        im = Image.open(f'{SRC}/{name}_{k}.jpg').convert(mode)
        if crop < 1: im = im.crop((0, 0, int(im.width * crop), int(im.height * crop)))
        return im.resize((S, S), Image.LANCZOS)
    c, n, r, a = get('c', 'RGB'), get('n', 'RGB'), get('r', 'L'), get('a', 'L'); a = a.point(lambda v: int(255 - (255 - v) * ao)); c = ImageChops.multiply(c, Image.merge('RGB', (a, a, a))); nx, ny, _ = n.split()
    if turn: c, r = c.transpose(Image.ROTATE_90), r.transpose(Image.ROTATE_90); nx, ny = ImageOps.invert(ny.transpose(Image.ROTATE_90)), nx.transpose(Image.ROTATE_90) # (x, y) turned a quarter left is (-y, x)
    return c, Image.merge('RGB', (nx, ny, r))

def noise(freq, seed=0, aspect=1.0): # tileable value noise: a small random grid, wrapped, blown up smoothly
    q = random.Random(seed); w, h = max(2, int(freq)), max(2, int(freq * aspect)); g = Image.new('L', (w, h)); g.putdata([q.randrange(256) for _ in range(w * h)]); b = Image.new('L', (w * 3, h * 3))
    for i in range(3):
        for j in range(3): b.paste(g, (i * w, j * h))
    return b.resize((S * 3, S * 3), Image.BICUBIC).crop((S, S, S * 2, S * 2))
def blend(*a): # weighted sum of L images around 128
    out = [0.0] * (S * S)
    for im, k in a:
        for i, v in enumerate(im.getdata()): out[i] += (v - 128) * k
    o = Image.new('L', (S, S)); o.putdata([max(0, min(255, int(128 + v))) for v in out]); return o
def normal(h, k): # a height map's normal (wrapped), OpenGL way up
    l, r = ImageChops.offset(h, 1, 0), ImageChops.offset(h, -1, 0); u, d = ImageChops.offset(h, 0, 1), ImageChops.offset(h, 0, -1)
    nx = ImageChops.subtract(l, r, 1 / k, 128) if k != 1 else ImageChops.subtract(l, r, 1, 128); ny = ImageChops.subtract(d, u, 1 / k, 128); return nx, ny
def tone(im, lo, hi): return im.point(lambda v: int(lo + (hi - lo) * v / 255))
def grey(im): return Image.merge('RGB', (im, im, im))
def wrapdots(n, r0, r1, seed, vals, base=128, blur=0): # round-cornered chips that wrap over the edges
    q = random.Random(seed); im = Image.new('L', (S, S), base); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y, r, v = q.random() * S, q.random() * S, q.uniform(r0, r1), q.choice(vals); k = q.randrange(5, 8); a0 = q.random() * 6.28; pts = [(math.cos(a0 + i / k * 6.283) * r * q.uniform(.65, 1.1), math.sin(a0 + i / k * 6.283) * r * q.uniform(.65, 1.1)) for i in range(k)]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -r < x + ox < S + r and -r < y + oy < S + r: d.polygon([(x + ox + a, y + oy + b) for a, b in pts], fill=v)
    return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im

def steel(): # brushed along x
    h = blend((noise(6, 1, 60), .35), (noise(12, 2, 21), .3), (noise(4, 3, 128), .4)); nx, ny = normal(h, .35); return grey(tone(h, 214, 246)), Image.merge('RGB', (nx, ny, tone(h, 62, 104)))
def acoustic(): # a mineral-fibre ceiling tile: fissures and pinholes
    q = random.Random(4); im = Image.new('L', (S, S), 236); d = ImageDraw.Draw(im)
    for _ in range(520):
        x, y, a, l = q.random() * S, q.random() * S, q.random() * 3.14, q.uniform(3, 15); p = [(x, y)]
        for _ in range(3): a += q.uniform(-.7, .7); x += math.cos(a) * l / 3; y += math.sin(a) * l / 3; p.append((x, y))
        w, v = q.choice([1, 1, 2, 3]), q.randrange(110, 180)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([(a + ox, b + oy) for a, b in p], fill=v, width=w)
    for _ in range(2600): x, y = q.randrange(S), q.randrange(S); im.putpixel((x, y), q.randrange(120, 200))
    h = im.filter(ImageFilter.GaussianBlur(.7)); nx, ny = normal(h, .5); return grey(tone(blend((h, 1), (noise(9, 5), .06)), 0, 255)), Image.merge('RGB', (nx, ny, Image.new('L', (S, S), 238)))
def vinyl(): # commercial vinyl tile: chips of a few tones pressed flat
    c = wrapdots(5200, 2.5, 8, 6, [200, 210, 220, 226, 230, 236, 240, 176], 224, .6); g = blend((c, 1), (noise(5, 7), .1)); h = noise(40, 8); nx, ny = normal(h, .05); return grey(g), Image.merge('RGB', (nx, ny, blend((noise(6, 9), .22), (noise(64, 10), .12)).point(lambda v: v - 46)))
def terrazzo():
    q = random.Random(11); im = Image.new('RGB', (S, S), (226, 221, 212)); d = ImageDraw.Draw(im); C = [(196, 186, 170), (120, 112, 104), (238, 236, 230), (176, 142, 112), (90, 96, 98), (206, 200, 190), (160, 152, 140)]
    for _ in range(1500):
        x, y, r, c, k, a0 = q.random() * S, q.random() * S, q.choice([2, 3, 3, 4, 5, 7, 10]), q.choice(C), q.randrange(4, 7), q.random() * 6.28; pts = [(math.cos(a0 + i / k * 6.283) * r * q.uniform(.6, 1.1), math.sin(a0 + i / k * 6.283) * r * q.uniform(.6, 1.1)) for i in range(k)]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -r < x + ox < S + r and -r < y + oy < S + r: d.polygon([(x + ox + a, y + oy + b) for a, b in pts], fill=c)
    im = im.filter(ImageFilter.GaussianBlur(.5)); f = Image.new('L', (S, S), 128); return im, Image.merge('RGB', (f, f, tone(noise(7, 12), 44, 78)))
def quartz(): # a counter's engineered stone: fine speckle, a few faint veins
    h = blend((noise(200, 13), .22), (noise(90, 14), .14), (noise(5, 15), .12)); v = Image.new('L', (S, S), 0); d = ImageDraw.Draw(v); q = random.Random(16)
    for _ in range(5):
        x, y, a = q.random() * S, q.random() * S, q.uniform(.2, .9); p = [(x, y)]
        for _ in range(60): a += q.uniform(-.16, .16); x += math.cos(a) * 9; y += math.sin(a) * 9; p.append((x, y))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([(a + ox, b + oy) for a, b in p], fill=q.randrange(24, 52), width=q.choice([1, 2, 3]))
    c = ImageChops.subtract(tone(h, 196, 250), v.filter(ImageFilter.GaussianBlur(1.6))); f = Image.new('L', (S, S), 128); return grey(c), Image.merge('RGB', (f, f, tone(h, 34, 62)))
def card(): # corrugated board: its flutes just showing through
    h = Image.new('L', (S, S)); h.putdata([int(128 + 40 * math.sin(x / S * 6.28318 * 64)) for _ in range(S) for x in range(S)]); g = blend((h, .1), (noise(120, 17), .1), (noise(7, 18), .14), (noise(30, 19, 6), .08)); nx, ny = normal(h, .12)
    return Image.merge('RGB', (g.point(lambda v: v + 58), g.point(lambda v: v + 14), g.point(lambda v: v - 34))), Image.merge('RGB', (nx, ny, Image.new('L', (S, S), 214)))
def plastic(): # moulded plastic, laminate, powder coat: a fine even grain
    h = blend((noise(128, 20), .3), (noise(250, 21), .3)); nx, ny = normal(h, .16); return grey(tone(blend((h, .2), (noise(5, 22), .06)), 150, 330).point(lambda v: min(255, v))), Image.merge('RGB', (nx, ny, tone(noise(9, 23), 92, 128)))
def glaze(): # a glazed tile: nearly flat, a slow wave in it
    h = blend((noise(5, 24), .6), (noise(11, 25), .4)); nx, ny = normal(h, .5); return grey(tone(blend((noise(6, 26), .3), (noise(40, 27), .12)), 200, 255)), Image.merge('RGB', (nx, ny, tone(noise(8, 28), 24, 46)))
def velvet(): # short pile: soft streaks where it's been brushed both ways
    h = blend((noise(200, 29), .4), (noise(4, 30), .3), (noise(9, 31, .5), .25)); nx, ny = normal(noise(220, 32), .22); return grey(tone(h, 120, 250)), Image.merge('RGB', (nx, ny, Image.new('L', (S, S), 226)))

CELLS = [ # name, metres a repeat, 1: takes its colour from the piece (grey kept), what makes it
  ('paint', 3.0, 1, lambda: scan('beige_wall_001')), ('walnut', 1.0, 1, lambda: scan('black_walnut_veneer_02')), ('oak', 1.83, 1, lambda: scan('oak_veneer_01', True)), ('darkwood', 2.0, 1, lambda: scan('dark_wood')),
  ('boards', 1.7, 1, lambda: scan('wood_floor', True)), ('laminate', 2.08, 1, lambda: scan('laminate_floor_03', True)), ('herringbone', 3.4, 1, lambda: scan('herringbone_parquet')), ('leather', 0.5, 1, lambda: scan('leather_white')),
  ('linen', 0.27, 1, lambda: scan('rough_linen')), ('carpet', 0.9, 1, lambda: scan('dirty_carpet')), ('brick', 1.5, 0, lambda: scan('factory_brick')), ('brick_painted', 1.8, 1, lambda: scan('painted_brick')),
  ('concrete', 2.0, 1, lambda: scan('smooth_concrete_floor')), ('terracotta', 2.15, 0, lambda: scan('patterned_terracotta_tiling')), ('quarry', 2.08, 1, lambda: scan('terracotta_floor_tiles')), ('rubber', 2.0, 1, lambda: scan('rubber_tiles')),
  ('steel', 0.6, 1, steel), ('acoustic', 0.61, 1, acoustic), ('vinyl', 0.61, 1, vinyl), ('terrazzo', 0.8, 0, terrazzo), ('quartz', 0.7, 1, quartz), ('card', 0.5, 0, card), ('plastic', 0.4, 1, plastic), ('glaze', 0.5, 1, glaze),
]
lin = lambda v: v / 12.92 / 255 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4
C, N = Image.new('RGB', (S * 4, S * 6)), Image.new('RGB', (S * 4, S * 6)); rows = []
for i, (name, m, tint, make) in enumerate(CELLS):
    c, n = make(); at = ((i % 4) * S, (i // 4) * S); C.paste(c, at); N.paste(n, at); px = list(c.resize((64, 64), Image.BOX).getdata()); mean = [sum(lin(p[k]) for p in px) / len(px) for k in range(3)]; rough = ImageStat.Stat(n.split()[2]).mean[0] / 255
    rows.append(f"  {name}: [{m}, {tint}, {mean[0]:.3f}, {mean[1]:.3f}, {mean[2]:.3f}], // roughness {rough:.2f}")
os.makedirs(OUT, exist_ok=True); C.save(f'{OUT}/rooms_c.webp', quality=84, method=6); N.save(f'{OUT}/rooms_n.webp', quality=88, method=6)
print('\n'.join(rows)); print(os.path.getsize(f'{OUT}/rooms_c.webp') // 1024, os.path.getsize(f'{OUT}/rooms_n.webp') // 1024, 'KB')
