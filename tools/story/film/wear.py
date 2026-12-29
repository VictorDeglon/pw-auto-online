#!/usr/bin/env python3
"""What forty years have done to the film's street, painted once in the road's own metres (s along it, off across it): python3 tools/story/film/wear.py OUTDIR SCANDIR
  wear.raw    LAYERS pictures of 4096 x 800, 16 mm a pixel, s from top layer to last. R: how high (128 the road, 0 is 5 cm down, 255 5 cm up), G: tar poured into cracks, B: rubber left by tyres, A: how far the ground under it has given way (the crazed cracks of the scans show there)
  paint.raw   the same at half the size: paint that is no lane's: a worn SLOW, an arrow, what surveyors spray, lids of iron (rgb, how much is left)
  scan.raw    three tiles of 2048 x 2048, each: R its lightness against its mean, G roughness, B height, A shade in its hollows. ambientCG Road009C (7 m of an old road), Asphalt022 (crazed), Asphalt026C (fine cracks), all CC0
shoot.js reads them; nothing here is random twice."""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
OUT, SCAN = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); PX = 0.016; W, H, LAYERS = 4096, 800, 5; N = W * LAYERS; OFF0 = -6.4; rng = np.random.default_rng(138)
X = lambda s: s / PX; Y = lambda o: (o - OFF0) / PX
new = lambda: Image.new('L', (N, H), 0)
def noise(cells_x, cells_y, seed, octaves=4):
    r = np.random.default_rng(seed); out = np.zeros((H, N), np.float32); a = 1.0; t = 0
    for o in range(octaves):
        g = r.random((max(2, int(H / cells_y)) + 3, max(2, int(N / cells_x)) + 3)).astype(np.float32); z = nd.zoom(g, (H / (g.shape[0] - 3), N / (g.shape[1] - 3)), order=1)[:H, :N]; out += a * z; t += a; a *= 0.5; cells_x /= 2; cells_y /= 2
    return out / t
def wander(a, b, rough, n=7, r=rng):                       # a line that finds its own way from a to b, as a crack does
    p = [np.array(a, float), np.array(b, float)]; d = rough
    for _ in range(n):
        q = [p[0]]
        for u, v in zip(p, p[1:]): m = (u + v) / 2; t = v - u; l = math.hypot(*t) or 1; m = m + np.array([-t[1], t[0]]) / l * r.normal(0, 1) * d * l; q += [m, v]
        p = q; d *= 0.82
    return p
def stroke(D, p, w, jag=0.35, r=rng):
    k = r.random(len(p)) * 2 - 1; k = nd.gaussian_filter1d(k, 1.5) * 2
    for i in range(len(p) - 1):
        q = max(1, w * (1 + jag * k[i]) / PX); a, b = p[i], p[i + 1]; D.line([X(a[0]), Y(a[1]), X(b[0]), Y(b[1])], fill=255, width=int(round(q)))
        if q > 3: D.ellipse([X(b[0]) - q / 2, Y(b[1]) - q / 2, X(b[0]) + q / 2, Y(b[1]) + q / 2], fill=255)
crack, tar, dig, lid, cut = new(), new(), new(), new(), new(); C, T, G, I, U = map(ImageDraw.Draw, (crack, tar, dig, lid, cut)); LEN = N * PX
def branch(p, w, depth=2):
    for i in range(6, len(p) - 6):
        if rng.random() < 0.014: a = p[i]; d = p[min(i + 3, len(p) - 1)] - p[i - 3]; l = 0.25 + rng.random() * 0.9; g = math.atan2(d[1], d[0]) + rng.choice([-1, 1]) * (0.5 + rng.random()); b = a + np.array([math.cos(g), math.sin(g)]) * l; q = wander(a, b, 0.13, 5); stroke(C, q, w * 0.6); depth and branch(q, w * 0.6, depth - 1)
# ---- cracks right across, one every few metres where the cold has pulled it apart: some poured shut, some open, some open again beside the tar
s = 3.0
while s < LEN - 3:
    whole = rng.random() < 0.55; a, b = (-6.3, 6.3) if whole else ((-6.3, rng.uniform(-1, 3)) if rng.random() < 0.5 else (rng.uniform(-3, 1), 6.3)); p = wander((s, a), (s + rng.normal(0, 0.5), b), 0.055, 8); kind = rng.random()
    if kind < 0.5: stroke(T, p, rng.uniform(0.07, 0.11), 0.5); stroke(C, [q + np.array([rng.normal(0, 0.004), 0.0]) for q in p], 0.007) if rng.random() < 0.5 else None
    else: stroke(C, p, rng.uniform(0.012, 0.028), 0.8); branch(p, 0.016)
    s += rng.uniform(2.2, 6.5)
# ---- along it: the seam down the middle where two passes of the paver met, the edges, and wheel tracks
for off, n in ((0.42, 9), (-3.35, 6), (3.45, 6), (-5.2, 5), (5.15, 5), (1.0, 4), (-2.4, 4)):
    for _ in range(n):
        a = rng.uniform(0, LEN - 12); l = rng.uniform(5, 26); p = wander((a, off + rng.normal(0, 0.12)), (min(LEN - 1, a + l), off + rng.normal(0, 0.15)), 0.022, 8)
        if rng.random() < 0.55: stroke(T, p, rng.uniform(0.06, 0.1), 0.55)
        else: stroke(C, p, rng.uniform(0.012, 0.024), 0.8); branch(p, 0.014)
# ---- short stray ones, and loops of tar that chase them
for _ in range(170):
    a = np.array([rng.uniform(1, LEN - 4), rng.uniform(-6, 6)]); g = rng.uniform(0, 6.283); l = rng.uniform(0.5, 2.6); p = wander(a, a + np.array([math.cos(g), math.sin(g)]) * l, 0.12, 6); stroke(T, p, rng.uniform(0.05, 0.085), 0.6) if rng.random() < 0.4 else stroke(C, p, rng.uniform(0.008, 0.018), 0.8)
# ---- where pipes went in: patches cut square, a little sunk or proud, their edges run with tar
PATCH = []
for _ in range(26):
    a = rng.uniform(2, LEN - 14); o = rng.uniform(-5.9, 4.4); l, w = ((rng.uniform(4, 13), rng.uniform(0.7, 1.1)) if rng.random() < 0.45 else (rng.uniform(1.0, 2.8), rng.uniform(0.9, 2.2))); PATCH.append((a, o, l, w, rng.choice([-1, -1, 1]) * rng.uniform(0.004, 0.011)))
for y in (92.0, 171.0, 243.0): PATCH.append((y, -6.4, 0.85, 12.8, -0.009))      # three trenches straight across
rise = np.zeros((H, N), np.float32); fresh = np.zeros((H, N), np.float32)
for a, o, l, w, h in PATCH:
    x0, x1, y0, y1 = [int(v) for v in (X(a), X(a + l), Y(o), Y(o + w))]; y0, y1 = max(0, y0), min(H, y1); rise[y0:y1, x0:x1] = h; fresh[y0:y1, x0:x1] = rng.uniform(0.35, 1)
    for p, q in (((a, o), (a + l, o)), ((a + l, o), (a + l, o + w)), ((a + l, o + w), (a, o + w)), ((a, o + w), (a, o))): tarred = rng.random() < 0.7; stroke(T if tarred else C, wander(p, q, 0.004, 5), rng.uniform(0.045, 0.07) if tarred else 0.014, 0.6); whole_edge = True
rise = nd.gaussian_filter(rise, 0.8)
# ---- holes: the top layer gone, broken edges, stones in the bottom; and the shovels of asphalt that filled others
hole = np.zeros((H, N), np.float32); e = noise(70, 70, 5, 4)
for i in range(30):
    a, o = rng.uniform(4, LEN - 4), rng.choice([-2.6, -0.9, 1.0, 2.7, 4.4, 5.3, -4.3, -5.4]) + rng.normal(0, 0.25); r0 = rng.uniform(0.14, 0.42); x, y = X(a), Y(o); R = int(r0 / PX * 1.9); x0, x1, y0, y1 = int(max(0, x - R * 1.6)), int(min(N, x + R * 1.6)), int(max(0, y - R)), int(min(H, y + R)); yy, xx = np.mgrid[y0:y1, x0:x1]; d = np.hypot((xx - x) * 0.68, yy - y) / (r0 / PX) + (e[y0:y1, x0:x1] - 0.5) * 2.4; k = np.clip((1 - d) / 0.09, 0, 1)
    if i % 4 == 3: rise[y0:y1, x0:x1] = np.maximum(rise[y0:y1, x0:x1], k * 0.012 * np.clip(1.25 - d, 0, 1)); fresh[y0:y1, x0:x1] = np.maximum(fresh[y0:y1, x0:x1], k)
    else: hole[y0:y1, x0:x1] = np.maximum(hole[y0:y1, x0:x1], k * (0.55 + 0.45 * np.clip(1 - d, 0, 1)) * rng.uniform(0.55, 1))
# ---- where it has crazed: under the outer wheels, round the holes, along the open seams
bad = noise(620, 95, 11, 3); oo = OFF0 + (np.arange(H) + 0.5) * PX; wheel = sum(np.exp(-((oo - c) / 0.42) ** 2) for c in (-4.6, -2.7, 2.7, 4.7, -0.95, 0.95))[:, None]; craze = np.clip((bad - 0.56) / 0.12, 0, 1) * np.clip(wheel, 0, 1); near = nd.gaussian_filter(hole, 16) * 5; craze = np.clip(craze + np.clip(near, 0, 1), 0, 1); craze *= 1 - np.clip(fresh * 1.4, 0, 1)
# ---- lids: a manhole with its ring, water valves
def ring(D, s, o, r, f): D.ellipse([X(s - r), Y(o - r), X(s + r), Y(o + r)], fill=f)
LIDS = [(58.4, 1.75, 0.38), (121.0, -1.8, 0.38), (186.5, 1.6, 0.38), (254.0, -1.7, 0.38), (74.0, 4.3, 0.12), (75.1, 4.35, 0.12), (143.2, -4.4, 0.12), (201.7, 4.5, 0.12), (229.0, 1.0, 0.12)]
for s, o, r in LIDS: ring(I, s, o, r, 255); ring(U, s, o, r + 0.16, 255); ring(U, s, o, r + 0.012, 0)
A = lambda im: np.asarray(im, np.float32) / 255
soft = lambda a, k: nd.gaussian_filter(a, k)
ck, tr, li, rg = A(crack), A(tar), A(lid), A(cut); keep = 1 - np.maximum(li, rg); ck *= keep * (1 - 0.92 * np.clip(nd.minimum_filter(fresh, 5) * 2, 0, 1)); hole *= keep; craze *= keep; tr *= 1 - li
ck2 = np.clip(soft(ck, 0.7) * 1.35, 0, 1); lip = np.clip(soft(ck, 3.2) - ck2 * 0.6, 0, 1)
h = rise + tr.clip(0, 1) * 0.0045 * soft(tr, 2) - ck2 * 0.034 - lip * 0.006 - hole * 0.046 + hole * (noise(5, 5, 31, 2) - 0.5) * 0.03 - (li > .5) * 0.007 + rg * 0.003 + (noise(900, 260, 3, 3) - 0.5) * 0.02
yy, xx = np.mgrid[0:H, 0:1]      # the iron has its own pattern
for s, o, r in LIDS:
    x0, x1, y0, y1 = int(X(s - r)), int(X(s + r)), int(Y(o - r)), int(Y(o + r)); y, x = np.mgrid[y0:y1, x0:x1]; h[y0:y1, x0:x1] += li[y0:y1, x0:x1] * 0.0045 * ((np.sin(x * 0.62) * np.sin(y * 0.62)) > 0.12)
# ---- rubber: where tyres have locked or spun, in pairs that swerve
rub = np.zeros((H, N), np.float32)
for i in range(15):
    a = rng.uniform(0, LEN - 30); l = rng.uniform(5, 24); o = rng.choice([-3.1, -1.9, 1.9, 2.8]) + rng.normal(0, 0.3); bend = rng.normal(0, 1.1); wob = rng.uniform(0, 0.3); k = rng.uniform(0.35, 0.95); n = int(l / PX); x = int(X(a)) + np.arange(n); u = np.arange(n) / n; c = o + bend * u ** 2 + wob * np.sin(u * 7 + i)
    for t in (-0.76, 0.76):
        y = Y(c + t); f = k * np.clip(u * 8, 0, 1) * np.clip((1 - u) * 3, 0, 1) * (0.8 + 0.2 * np.sin(u * l * 9 + i + 3 * np.sin(u * 5))) * (0.55 + 0.45 * np.interp(u, np.linspace(0, 1, 14), rng.random(14)))
        for j in range(-8, 9): yy = np.round(y + j).astype(int); ok = (yy >= 0) & (yy < H) & (x < N); rub[yy[ok], x[ok]] = np.maximum(rub[yy[ok], x[ok]], f[ok] * (1 if abs(j) < 7 else 0.5) * (0.7 + 0.3 * ((j // 3) % 2)))
wear = np.stack([np.clip(0.5 + h / 0.1, 0, 1), np.clip(soft(tr, 0.6), 0, 1), np.clip(rub, 0, 1), np.clip(craze, 0, 1)], -1); wear = (wear * 255 + 0.5).astype(np.uint8)
# ---- paint
hw, hh = N // 2, H // 2; P = np.zeros((hh, hw, 4), np.float32); x2 = lambda s: s / PX / 2; y2 = lambda o: (o - OFF0) / PX / 2; font = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', n)
def words(text, s, off, high, wide, col, left=1.0, back=False): # letters lie along the lane, read by who drives over them (back: who comes the other way)
    f = font(200); b = f.getbbox(text); im = Image.new('L', (b[2] - b[0] + 8, b[3] - b[1] + 8), 0); ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), text, fill=255, font=f); im = im.resize((int(wide / PX / 2), int(high / PX / 2)), Image.LANCZOS); im = im.rotate(-90 if not back else 90, expand=True) ; a = np.asarray(im, np.float32) / 255; a = a if FLIP else a[::-1]; put(a, s, off, col, left)
def put(a, s, off, col, left):
    x, y = int(x2(s)), int(y2(off) - a.shape[0] / 2); y0 = max(0, y); a = a[y0 - y:]; a = a[:hh - y0, :hw - x]; q = P[y0:y0 + a.shape[0], x:x + a.shape[1]]; k = a * left; m = k > q[..., 3]; q[m] = np.concatenate([np.broadcast_to(np.array(col, np.float32), a.shape + (3,)), k[..., None]], -1)[m]
FLIP = True; white = (0.62, 0.6, 0.55)
words('SLOW', 104, 2.0, 3.0, 2.2, white, 0.8); words('SLOW', 236, 2.0, 3.0, 2.2, white, 0.8); words('25', 66, 2.0, 2.6, 1.5, white, 0.7); words('25', 150, -2.0, 2.6, 1.5, white, 0.7, True)
im = Image.new('RGBA', (hw, hh), (0, 0, 0, 0)); D = ImageDraw.Draw(im); blue, orange, pink, wh = (40, 110, 220), (240, 90, 20), (240, 60, 130), (220, 215, 200)
def spray(p, col, w=5): D.line([(x2(a), y2(b)) for a, b in p], fill=col + (200,), width=w, joint='curve')
for s0, o0, col, kind in ((44, 3.3, blue, 'W'), (47.5, 3.6, orange, 'T'), (88, -2.8, blue, 'W'), (92.5, 3.0, pink, 'X'), (118, 1.0, wh, 'O'), (139, 3.9, orange, 'T'), (170, 3.4, blue, 'W'), (173, 2.2, orange, 'V'), (187, 3.0, wh, 'O'), (206, 4.2, blue, 'W'), (241, 3.0, pink, 'X'), (262, -3, orange, 'T')):
    if kind == 'O': spray([(s0 + 0.62 * math.cos(i / 24 * 6.4), o0 + 0.62 * math.sin(i / 24 * 6.3)) for i in range(25)], col)
    elif kind == 'X': spray([(s0, o0), (s0 + 0.5, o0 + 0.5)], col); spray([(s0 + 0.5, o0), (s0, o0 + 0.5)], col)
    else:
        for i in range(5): spray([(s0 + i * 1.9, o0 + 0.03 * i), (s0 + i * 1.9 + rng.uniform(0.7, 1.1), o0 + 0.03 * i + rng.normal(0, 0.05))], col)
        spray([(s0 + 1.2, o0 + 0.35), (s0 + 1.75, o0 + 0.35)], col); spray([(s0 + 1.55, o0 + 0.22), (s0 + 1.75, o0 + 0.35), (s0 + 1.55, o0 + 0.48)], col)
im = im.filter(ImageFilter.GaussianBlur(1.1)); sp = np.asarray(im, np.float32) / 255; m = sp[..., 3:] * (0.65 + 0.35 * noise(9, 9, 77, 2)[::2, ::2, None]); P = np.where(m > P[..., 3:], np.concatenate([sp[..., :3] ** 2.2, m], -1), P)
# (paint goes where wheels go, in flakes, and where the road has cracked)
flake = noise(26, 26, 41, 4)[::2, ::2]; big = noise(300, 60, 43, 3)[::2, ::2]; gone = np.clip((flake * 0.7 + big * 0.5 - 0.62) / 0.07, 0, 1); P[..., 3] *= np.clip(1.05 - gone, 0, 1) * (1 - np.clip(soft(ck, 1.4)[::2, ::2] * 3, 0, 1)) * (1 - fresh[::2, ::2].clip(0, 1) * 0.9) * (1 - tr[::2, ::2])
li2 = li[::2, ::2]; iron = np.array([0.03, 0.026, 0.024]); P[..., :3] = P[..., :3] * (1 - li2[..., None]) + iron * li2[..., None]; P[..., 3] = np.maximum(P[..., 3] * (1 - li2), 0); fr = (fresh[::2, ::2] * 127).astype(np.uint8)
pic = (np.clip(P, 0, 1) * 255 + 0.5); pic[..., :3] = 255 * np.clip(P[..., :3], 0, 1) ** (1 / 2.2); pic = pic.astype(np.uint8)
lay = lambda a, w, h: np.concatenate([a[:, i * w:(i + 1) * w] for i in range(LAYERS)], 0).tobytes()
open(f'{OUT}/wear.raw', 'wb').write(lay(wear, W, H)); open(f'{OUT}/paint.raw', 'wb').write(lay(pic, W // 2, H // 2))
# (a third thing the shader wants to know and has no room for: how new the asphalt is there, iron: 255)
nw = np.maximum(fr, (li2 > 0.5) * 255).astype(np.uint8); open(f'{OUT}/fresh.raw', 'wb').write(lay(nw, W // 2, H // 2))
# ---- the scans
def scan(n, flat=False):
    d = f'{SCAN}/{n}/{n}_2K-JPG_'; c = np.asarray(Image.open(d + 'Color.jpg').convert('RGB'), np.float32) / 255; r = np.asarray(Image.open(d + 'Roughness.jpg').convert('L'), np.float32) / 255; z = Image.open(d + 'Displacement.jpg'); z = np.asarray(z.convert('L'), np.float32) / 255; o = np.asarray(Image.open(d + 'AmbientOcclusion.jpg').convert('L'), np.float32) / 255
    l = c @ np.array([0.3, 0.59, 0.11], np.float32); s = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), 0.02); y = np.clip((s - 0.4) / 0.2, 0, 1) * (c[..., 0] > c[..., 2] * 1.5); y = nd.gaussian_filter(nd.maximum_filter(y, 9), 3); m = np.median(l); l = l * (1 - y) + m * y  # (its own yellow line comes off)
    lo, hi = np.percentile(z, 0.5), np.percentile(z, 99.5); return np.stack([np.clip(l / m * 0.5, 0, 1), r, np.clip((z - lo) / (hi - lo), 0, 1), o], -1)
S = np.concatenate([scan(n) for n in ('Road009C', 'Asphalt022', 'Asphalt026C')], 0); open(f'{OUT}/scan.raw', 'wb').write((S * 255 + 0.5).astype(np.uint8).tobytes())
json.dump({'px': PX, 'w': W, 'h': H, 'layers': LAYERS, 'off0': OFF0}, open(f'{OUT}/wear.json', 'w'))
Image.fromarray(np.concatenate([wear[:, i * 1500:(i + 1) * 1500 + 0, 0] for i in range(1, 5)], 0)).save(f'{OUT}/see_h.png'); v = np.concatenate([np.stack([wear[:, i * 1500:(i + 1) * 1500, 1], wear[:, i * 1500:(i + 1) * 1500, 2], wear[:, i * 1500:(i + 1) * 1500, 3]], -1) for i in range(1, 5)], 0); Image.fromarray(v).save(f'{OUT}/see_w.png'); Image.fromarray(np.concatenate([(pic[:, i * 1000:(i + 1) * 1000, :3] * (pic[:, i * 1000:(i + 1) * 1000, 3:] / 255.)).astype(np.uint8) for i in range(1, 6)], 0)).save(f'{OUT}/see_p.png'); print('worn', wear.shape, 'cracks', round(float((ck2 > .5).mean()) * 100, 2), '% tar', round(float((tr > .5).mean()) * 100, 2), '%')
