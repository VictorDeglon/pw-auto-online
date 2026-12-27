#!/usr/bin/env python3
"""The shop rooms' materials, packed into two sheets of 4 x 8 cells (assets/world/rooms_c.webp: colour with its occlusion;
rooms_n.webp: normal x, normal y, roughness), read by src/world/roommat.js.
  python3 -I tools/world/roommats.py SRC [OUT]       SRC: a folder of Poly Haven 1K maps, NAME_c / _n / _r / _a.jpg
Scans are Poly Haven's (CC0); the ones with no scan here (steel, ceiling tiles, tin panels, galvanised sheet, vinyl, terrazzo, quartz, card, plastic) are drawn below.
Wood grain runs along the cell's x. Prints the table roommat.js needs: metres a repeat and mean colour (linear)."""
import sys, os, math, random
from PIL import Image, ImageChops, ImageFilter, ImageDraw, ImageOps, ImageStat
S = 512; SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'world')
rnd = random.Random(7)

def scan(name, turn=False, crop=1.0, ao=0.7, deep=1.0, grey_=False): # deep: how much stronger its relief is made (a knit is so flat that eight bits lose it); grey_: its own colour taken out, the weave kept
    def get(k, mode):
        im = Image.open(f'{SRC}/{name}_{k}.jpg').convert(mode)
        if crop < 1: im = im.crop((0, 0, int(im.width * crop), int(im.height * crop)))
        return im.resize((S, S), Image.LANCZOS)
    c, n, r, a = get('c', 'RGB'), get('n', 'RGB'), get('r', 'L'), get('a', 'L'); a = a.point(lambda v: int(255 - (255 - v) * ao)); c = ImageChops.multiply(c, Image.merge('RGB', (a, a, a))); nx, ny, _ = n.split()
    if deep != 1: f = lambda v: int(max(0, min(255, 128 + (v - 128) * deep + .5))); nx, ny = nx.point(f), ny.point(f)
    if grey_: g = c.convert('L'); m = ImageStat.Stat(g).mean[0]; g = g.point(lambda v: int(max(0, min(255, 186 + (v - m) * 186 / max(m, 40))))); c = grey(g)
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
def tile_of(marks, base, dark, fine): # a mineral-fibre tile: what's cut or drilled into it (L, 0 deep .. 255 flat), its skin's own grain
    h = marks.filter(ImageFilter.GaussianBlur(.75)); g = blend((h, 1), (noise(170, 40), fine), (noise(60, 41), fine * .8)); nx, ny = normal(g, .62); lo = marks.filter(ImageFilter.GaussianBlur(3)) # (round a hole the light goes in too)
    c = blend((h.point(lambda v: int(dark + (base - dark) * (v / 255) ** 1.3)), 1), (lo, .10), (noise(4, 42), .035), (noise(23, 43), .03)); return grey(c), Image.merge('RGB', (nx, ny, Image.new('L', (S, S), 240)))
def acoustic(): # fissured: worm tracks all running more or less one way, and pinholes between them
    q = random.Random(4); im = Image.new('L', (S, S), 255); d = ImageDraw.Draw(im)
    for _ in range(560):
        x, y, a, n, w0, v = q.random() * S, q.random() * S, q.gauss(0, .42), q.randrange(3, 11), q.choice([0.7, 1.0, 1.3, 1.8, 2.5]), q.randrange(20, 120)
        for k in range(n):
            a += q.gauss(0, .5) - a * .12; w = w0 * math.sin(math.pi * (k + .8) / (n + .6)) * q.uniform(.7, 1.2) / 2 + .35; x += math.cos(a) * 2.0; y += math.sin(a) * 2.0
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    if -4 < x + ox < S + 4 and -4 < y + oy < S + 4: d.ellipse((x + ox - w * 1.3, y + oy - w, x + ox + w * 1.3, y + oy + w), fill=v)
    for _ in range(3000): x, y, r = q.randrange(S), q.randrange(S), q.choice([0, 0, 0, 1]); d.ellipse((x, y, x + r, y + r), fill=q.randrange(40, 150))
    return tile_of(im, 244, 104, .10)
def pinhole(): # drilled: holes of two sizes in uneven rows, a sanded face
    q = random.Random(44); im = Image.new('L', (S, S), 255); d = ImageDraw.Draw(im); n = 46
    for j in range(n):
        for i in range(n):
            if q.random() < .1: continue
            x, y, r = (i + .5 + q.uniform(-.33, .33)) * S / n, (j + .5 + q.uniform(-.33, .33)) * S / n, 1.75 if q.random() < .3 else .85; d.ellipse((x - r, y - r, x + r, y + r), fill=q.randrange(8, 60))
    return tile_of(im, 246, 96, .16)
def galv(): # galvanised sheet: the zinc's crystals, each turned its own way
    q = random.Random(45); n = 34; P = [[(i + q.random(), j + q.random(), q.randrange(256), q.randrange(-15, 16), q.randrange(-15, 16)) for i in range(n)] for j in range(n)]; c, nx, ny = [], [], []
    for y in range(S):
        fy = y * n / S; j0 = int(fy)
        for x in range(S):
            fx = x * n / S; i0 = int(fx); best = 9e9; e = None
            for dj in (-1, 0, 1):
                for di in (-1, 0, 1):
                    s = P[(j0 + dj) % n][(i0 + di) % n]; dx = s[0] - (s[0] // 1) + i0 + di - fx; dy = s[1] - (s[1] // 1) + j0 + dj - fy; m = dx * dx + dy * dy
                    if m < best: best = m; e = s
            c.append(e[2]); nx.append(128 + e[3]); ny.append(128 + e[4])
    def im(v): o = Image.new('L', (S, S)); o.putdata(v); return o
    k = blend((im(c), .11), (noise(5, 46), .16), (noise(90, 47), .05)); f = ImageFilter.GaussianBlur(.6); return grey(tone(k, 150, 262).point(lambda v: min(255, v)).filter(f)), Image.merge('RGB', (im(nx).filter(f), im(ny).filter(f), blend((im(c), .10), (noise(7, 48), .20)).point(lambda v: v + 6)))
def tin(): # a pressed panel, 24 in: rope border, an ogee frame, leaves in the corners, a rosette in a ring on a hammered ground
    ham = noise(74, 49).load(); H = []; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a)))); hump = lambda x, m, w: math.sqrt(max(0.0, 1 - ((x - m) / w) ** 2))
    for y in range(S):
        Y = (y + .5) / S * 2 - 1
        for x in range(S):
            X = (x + .5) / S * 2 - 1; ax, ay = abs(X), abs(Y); m = max(ax, ay); al = X if ay > ax else Y; r = math.hypot(X, Y); a = math.atan2(Y, X)
            if m > .985: h = .30 * (1 - m) / .015
            elif m > .86: h = .30 + .42 * hump(m, .925, .05) * (.62 + .38 * math.sin(al * 58 + (m - .925) * 46 * (1 if X * Y > 0 else -1)))
            elif m > .74: h = .34 + .36 * hump(m, .80, .055) + .10 * st(.75, .74, m)
            else:
                h = .16 + .10 * ham[x, y] / 255; cx, cy = .74 - ax, .74 - ay; rc = math.hypot(cx, cy); ac = math.atan2(cy, cx) / (math.pi / 2)
                if rc < .40: t = rc / .40; lobe = abs(math.sin(ac * math.pi * 3.5 + .0)); edge = .62 + .38 * lobe; k = st(edge, edge - .16, t); h = h * (1 - k) + k * (.26 + .30 * lobe ** .7 * math.sin(math.pi * min(1, t * .9 + .12)) + .16 * hump(t, .10, .10))
                h += .34 * hump(r, .60, .035) + .16 * hump(r, .535, .018)
                if r < .5:
                    p = abs(math.cos(a * 4)); w = .5 * (.60 + .40 * p ** .6); k = st(w, w - .05, r); v = .30 + .34 * p ** .8 * math.sin(math.pi * min(1, r / w * .8 + .18)) - .10 * max(0, 1 - abs(math.sin(a * 4)) * 9) * st(.06, .2, r); h = h * (1 - k) + k * v
                if r < .27: p = abs(math.sin(a * 4)); w = .27 * (.66 + .34 * p ** .6); k = st(w, w - .04, r); h = h * (1 - k) + k * (.52 + .34 * p ** .8 * math.sin(math.pi * min(1, r / w * .75 + .2)))
                if r < .085: h = .66 + .34 * hump(r, 0, .085)
            H.append(h)
    im = Image.new('F', (S, S)); im.putdata(H); g = im.filter(ImageFilter.GaussianBlur(1.1)) if False else im; px = g.load(); nx, ny = Image.new('L', (S, S)), Image.new('L', (S, S)); a, b = [], []; D = 9.5 / (2 * 610 / S) # 9.5 mm deep
    for y in range(S):
        for x in range(S): l, r, u, d = px[(x - 1) % S, y], px[(x + 1) % S, y], px[x, (y - 1) % S], px[x, (y + 1) % S]; a.append(int(max(0, min(255, 128 + 127 * (l - r) * D)))); b.append(int(max(0, min(255, 128 + 127 * (d - u) * D))))
    nx.putdata(a); ny.putdata(b); L8 = Image.new('L', (S, S)); L8.putdata([int(v * 255) for v in H]); lo = L8.filter(ImageFilter.GaussianBlur(9)); mid = L8.filter(ImageFilter.GaussianBlur(3)); c = Image.new('L', (S, S)); c.putdata([max(60, min(255, int(222 + (h - l) * .75 + (h - m) * .9))) for h, l, m in zip(L8.getdata(), lo.getdata(), mid.getdata())]); f = ImageFilter.GaussianBlur(.8)
    return grey(blend((c, 1), (noise(6, 50), .05))), Image.merge('RGB', (nx.filter(f), ny.filter(f), tone(noise(11, 51), 104, 142)))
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
  ('plaster', 2.0, 1, lambda: scan('ceiling_interior', ao=0.9)), ('galv', 0.5, 1, galv), ('tin', 0.61, 1, tin), ('pinhole', 0.61, 1, pinhole),
  ('jersey', 0.264, 1, lambda: scan('cotton_jersey', deep=3.0, grey_=True)), ('denim', 0.273, 1, lambda: scan('denim_fabric_04', deep=3.0, grey_=True)), ('cord', 0.266, 1, lambda: scan('ribbed_corduroy', deep=1.6, grey_=True)), ('melange', 0.29, 1, lambda: scan('jersey_melange', deep=1.8, grey_=True)),
]
lin = lambda v: v / 12.92 / 255 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4
C, N = Image.new('RGB', (S * 4, S * 8)), Image.new('RGB', (S * 4, S * 8)); rows = []
for i, (name, m, tint, make) in enumerate(CELLS):
    c, n = make(); at = ((i % 4) * S, (i // 4) * S); C.paste(c, at); N.paste(n, at); px = list(c.resize((64, 64), Image.BOX).getdata()); mean = [sum(lin(p[k]) for p in px) / len(px) for k in range(3)]; rough = ImageStat.Stat(n.split()[2]).mean[0] / 255
    rows.append(f"  {name}: [{m}, {tint}, {mean[0]:.3f}, {mean[1]:.3f}, {mean[2]:.3f}], // roughness {rough:.2f}")
os.makedirs(OUT, exist_ok=True); W = S * 4 # (the last row, the cloths, is a sheet of its own)
for im, k, q in ((C, 'c', 84), (N, 'n', 88)): im.crop((0, 0, W, S * 7)).save(f'{OUT}/rooms_{k}.webp', quality=q, method=6); im.crop((0, S * 7, W, S * 8)).save(f'{OUT}/rooms_cloth_{k}.webp', quality=q, method=6)
print('\n'.join(rows)); print(os.path.getsize(f'{OUT}/rooms_c.webp') // 1024, os.path.getsize(f'{OUT}/rooms_n.webp') // 1024, 'KB')
