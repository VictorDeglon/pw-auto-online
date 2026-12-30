#!/usr/bin/env python3
"""The menu's picture taken apart, for the film's first shot: python3 tools/story/film/plates.py OUT_DIR [SHARP.png]    (SHARP: sharpen.py's; else the picture itself)
A clean far plate (sky, mountains, the bay) with everything near filled in behind; every near thing as a picture with its own alpha: palms, the hill with its house and wall, the road, the
rail, the helicopter, the car, the car's shadow. Laid back over each other where they were they give the picture again, to the last number (it is checked). picture.js stands them at their distances.
All places are in the picture's own pixels (1672 x 941); plates are Z times that. plates.json says which part each one covers."""
import sys, os, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT = sys.argv[1]; SHARP = next((a for a in sys.argv[2:] if not a.startswith('--')), None); Z = int(os.environ.get('Z', 2)); W, H = 1672, 941; os.makedirs(OUT, exist_ok=True)
base = Image.open('assets/ui/sunset-drive.webp').convert('RGB'); C = np.asarray((Image.open(SHARP).convert('RGB') if SHARP else base).resize((W * Z, H * Z), Image.LANCZOS), np.float32) / 255
yy, xx = np.mgrid[0:H * Z, 0:W * Z].astype(np.float32); U, V = (xx + .5) / Z, (yy + .5) / Z
def G(a, s):  # a Gaussian blur; a wide one is made small first (the same to the eye, thirty times as fast)
    if s < 3: return nd.gaussian_filter(a, s, truncate=3)
    k = int(s / 1.6); h, w = a.shape; q = np.asarray(Image.fromarray(a.astype(np.float32)).resize((max(1, w // k), max(1, h // k)), Image.BOX)); return np.asarray(Image.fromarray(nd.gaussian_filter(q, s / k, truncate=3)).resize((w, h), Image.BICUBIC))
grow = lambda m, n: nd.maximum_filter(m.astype(np.uint8), 2 * n + 1) > 0
shrink = lambda m, n: nd.minimum_filter(m.astype(np.uint8), 2 * n + 1) > 0
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
def poly(*P, soft=0):
    m = Image.new('L', (W * Z, H * Z), 0)
    for q in P: ImageDraw.Draw(m).polygon([(x * Z, y * Z) for x, y in q], fill=255)
    a = np.asarray(m, np.float32) / 255; return G(a, soft * Z) if soft else a
def pull(img, hole):  # what a hole's rim says of its inside: averages of ever coarser pictures
    w = (1 - hole).astype(np.float32); L = [(img * w[..., None], w)]
    while min(L[-1][1].shape) > 3:
        a, b = L[-1]; h, k = b.shape; p = lambda q: np.pad(q, ((0, h % 2), (0, k % 2)) + ((0, 0),) * (q.ndim - 2), 'edge'); a, b = p(a), p(b); s = lambda q: (q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4
        L.append((s(a), s(b)))
    r = L[-1][0] / np.maximum(L[-1][1], 1e-6)[..., None]
    for a, b in reversed(L[:-1]):
        r = np.stack([np.asarray(Image.fromarray(r[..., c]).resize((r.shape[1] * 2, r.shape[0] * 2), Image.BILINEAR))[:b.shape[0], :b.shape[1]] for c in range(3)], -1); k = np.clip(b, 0, 1)[..., None]; r = r * (1 - k) + a / np.maximum(b, 1e-6)[..., None] * k
    return r
def blurh(a, s, w):  # a blur that doesn't look into holes
    n = G(w, s); return np.stack([G(a[..., c] * w, s) for c in range(3)], -1) / np.maximum(n, 1e-4)[..., None]
def slide(a, dy, dx):
    r = np.zeros_like(a); h, w = a.shape[:2]; r[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = a[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]; return r
def fill(img, hole, shifts, s=26, avoid=None, soft=3):  # the rim's colours, and over them the grain of a piece beside the hole
    low = pull(img, hole); ok = 1 - grow((hole > .5) | (avoid > .5) if avoid is not None else hole > .5, 2 * Z).astype(np.float32); det = (img - blurh(img, s * Z, ok)) * ok[..., None]; got = np.zeros(hole.shape, np.float32); add = np.zeros_like(img)
    for dx, dy in shifts:
        a = slide(ok, dy * Z, dx * Z); d = slide(det, dy * Z, dx * Z); k = G(np.minimum(a, 1 - got), soft * Z) * (a > 0) * (1 - got); add += d * k[..., None]; got = np.clip(got + k, 0, 1)
    low = blurh(low, 5 * Z, np.ones_like(hole)) + add; h = (hole > .5) if avoid is None else (hole > .5) | (avoid > .5); low += pull((img - low) * (~h)[..., None], h.astype(np.float32)); return np.where(hole[..., None] > .5, np.clip(low, 0, 1), img)  # (and what is off at the rim is spread over the hole: no edge)
# ---- where things are
PALMS = { # name: [distance in metres, outline ...]; the trunk's own outline comes last where it crosses something dark
  'farleft': [17, [(-2, 22), (54, 22), (54, 172), (-2, 172)]],
  'left': [15, [(160, -2), (574, -2), (577, 155), (500, 245), (420, 250), (404, 262), (366, 262), (362, 240), (332, 240), (314, 292), (298, 302), (262, 302), (216, 294), (205, 270), (178, 235), (160, 130)],
    [(240, 262), (239, 300), (236, 340), (233, 370), (229, 400), (226, 440), (221, 500), (216, 545), (234, 545), (236, 480), (236, 445), (238, 420), (241, 380), (245, 340), (249, 300), (252, 262)],
    [(284, 232), (280, 265), (274, 305), (266, 345), (261, 375), (258, 405), (252, 440), (246, 480), (240, 520), (236, 592), (258, 592), (259, 560), (260, 510), (262, 480), (268, 435), (273, 405), (277, 372), (283, 340), (288, 300), (294, 262), (298, 232)],
    [(378, 228), (370, 270), (363, 310), (356, 345), (350, 378), (343, 412), (336, 445), (329, 480), (322, 520), (318, 560), (312, 642), (343, 642), (343, 600), (344, 560), (348, 520), (352, 480), (358, 440), (365, 405), (370, 372), (377, 340), (383, 305), (390, 268), (400, 228)]],
  'D': [34, [(512, 162), (674, 162), (674, 348), (612, 352), (602, 500), (575, 500), (580, 350), (512, 335)], [(574, 480), (592, 480), (573, 612), (556, 612)]],
  'E': [60, [(414, 440), (456, 402), (468, 346), (554, 346), (554, 470), (522, 482), (513, 552), (494, 552), (470, 520), (440, 494), (414, 470)]],
  'F': [46, [(653, 303), (762, 303), (762, 424), (724, 434), (720, 690), (700, 690), (698, 434), (653, 424)]],
  'G': [80, [(746, 406), (810, 406), (810, 482), (788, 492), (784, 660), (760, 660), (766, 484), (746, 484)]],
  'H': [52, [(1108, 398), (1218, 398), (1218, 502), (1178, 514), (1174, 697), (1152, 697), (1148, 514), (1108, 500)]],
  'I': [62, [(1170, 492), (1258, 492), (1258, 588), (1224, 604), (1218, 699), (1198, 699), (1202, 604), (1170, 574)]],
  'J': [90, [(1068, 558), (1124, 558), (1124, 632), (1101, 694), (1088, 694), (1068, 632)]],
  'K': [66, [(1258, 563), (1334, 563), (1334, 642), (1300, 699), (1282, 699), (1258, 642)]],
  'L': [60, [(1332, 626), (1392, 626), (1392, 702), (1332, 702)]],
  'N': [17, [(1674, 243), (1616, 243), (1572, 290), (1572, 462), (1640, 486), (1640, 600), (1604, 610), (1604, 709), (1674, 709)], [(1452, 606), (1538, 606), (1541, 640), (1544, 709), (1452, 709)]],
  'M': [12.5, [(1200, -2), (1674, -2), (1674, 243), (1616, 243), (1572, 292), (1552, 330), (1592, 560), (1600, 640), (1604, 709), (1534, 709), (1478, 330), (1452, 302), (1318, 302), (1200, 124)], [(1539, 600), (1542, 630), (1546, 665), (1547, 690), (1545, 709), (1604, 709), (1600, 680), (1598, 655), (1595, 640), (1590, 620), (1586, 600)]],
}
LEFT = [(-2, 236), (62, 236), (112, 262), (150, 262), (190, 268), (215, 292), (250, 330), (326, 380), (340, 428), (404, 458), (452, 503), (522, 563), (560, 573), (650, 563), (702, 588), (762, 623), (802, 653), (860, 688), (735, 703), (640, 714), (200, 759), (-2, 779)]
RAIL = [(975, 685), (1120, 688), (1310, 697), (1440, 704), (1674, 707), (1674, 816), (1400, 768), (1200, 730), (1060, 703)]
CAR = [(197, 742), (202, 716), (209, 691), (222, 681), (250, 675), (296, 671), (330, 647), (355, 632), (378, 620), (420, 612), (480, 608), (560, 608), (612, 611), (637, 617), (657, 631), (674, 655), (686, 674), (694, 681), (702, 676), (703, 688), (712, 698), (719, 708), (721, 724), (719, 760), (717, 790), (715, 812), (706, 816), (697, 802), (690, 806), (683, 824), (679, 845), (666, 854), (625, 854), (619, 834), (617, 812), (480, 811), (326, 812), (320, 838), (302, 854), (254, 854), (243, 836), (240, 800), (224, 792), (211, 766), (199, 757)]
HELI = [(1010, 262), (1126, 262), (1126, 324), (1010, 324)]
class Kept(dict):  # what is kept for later takes half the room
    def __setitem__(s, k, v): super().__setitem__(k, tuple(q.astype(np.float16) for q in v))
    def __getitem__(s, k): return tuple(q.astype(np.float32) for q in super().__getitem__(k))
    def items(s): return ((k, s[k]) for k in list(s))
L = lum(C); near = np.zeros((H * Z, W * Z), np.float32); masks = Kept()
for n, (z, *P) in PALMS.items():
    m = poly(P[0]); t = poly(*P[1:]) if len(P) > 1 else np.zeros_like(m)
    if n == 'N': m, t = poly(*P), np.zeros_like(m)
    masks[n] = (m, t); near = np.maximum(near, np.maximum(m * (G(L, .8 * Z) < .36), t))
left, rail, car, heli, road = poly(LEFT), poly(RAIL), poly(CAR), poly(HELI), (V >= 688).astype(np.float32)
hm = heli * (L < G(L, 14 * Z) - .06); hm = grow(hm > .5, 3 * Z).astype(np.float32) * heli
hole = np.maximum.reduce([grow(near > .5, 4 * Z).astype(np.float32), grow(left > .5, 3 * Z).astype(np.float32), rail, (V >= 686).astype(np.float32), grow(car > .5, 2 * Z).astype(np.float32), hm])
sky = (V < 474).astype(np.float32); hs = np.maximum(hole, 1 - sky); up = fill(C, np.where(V < 500, hole, 1), [(300, 4), (-300, 0), (-430, 6), (170, 0), (-170, 0), (430, 0), (-90, 0), (90, 0), (560, 0), (-560, 0), (40, 0), (-40, 0)], 26, 1 - sky, 9)
low = fill(C, hole, [(36, 0), (-36, 0), (60, 0), (-60, 0), (90, 0), (-90, 0)], 9, sky, 4); k = np.clip((V - 468) / 12, 0, 1)[..., None]; far = np.where((V > 712)[..., None], low * .4, up * (1 - k) + low * k); del up, low
# ---- each near thing: how much of a pixel is it (against what is behind), and its own colour
def key(under, m, t, name):  # a dark thing before something lit
    d = lum(under) - .03; a = np.clip((lum(under) - L) / np.maximum(d, .02), 0, 1); a = np.clip((a - .11) / .78, 0, 1); solid = shrink(grow(a > .72, 2 * Z), 2 * Z); solid = shrink(solid, 1); a = np.maximum(a, solid.astype(np.float32)) * G(m, .6 * Z)
    a = np.where(m > 0, a, 0); return np.maximum(a, G(t, .5 * Z) * (t > 0))
def lift(under, a): return np.clip((C - under * (1 - a[..., None])) / np.maximum(a, .004)[..., None], 0, 1)
# what is filled in must meet the real sky that shows between the fronds, or their outline stays behind as a ghost when they move: what is off at every bit of real sky is spread over what is behind them
cover = np.zeros_like(L)
for n in PALMS: cover = np.maximum(cover, key(far, *masks[n], n))
known = (cover < .04) & (left < .5) & (V < 686) & (hm < .5) & (car < .5) & ~grow(cover > .5, Z) & ~grow(np.maximum.reduce([masks[n][1] for n in PALMS]) > .5, 3 * Z); off = pull((C - far) * known[..., None], 1 - known.astype(np.float32)); far = np.where((V < 712)[..., None], np.clip(far + off, 0, 1), far)
def across(far, known, most=330):  # and a gap that isn't wide takes its colours from both its sides, row by row: the sky's streaks lie almost level, so they go on behind a trunk or a frond
    w = known.astype(np.float32); c = blurh(C, 1.3 * Z, w); i = np.arange(W * Z)[None, :] * np.ones((H * Z, 1), np.int32); a = np.maximum.accumulate(np.where(known, i, -1), 1); b = np.minimum.accumulate(np.where(known, i, W * Z)[:, ::-1], 1)[:, ::-1]; n = b - a; L0, R0 = a < 0, b >= W * Z; a0, b0 = a, b; ok = ~(L0 & R0) & ~known; a, b = np.where(L0, b, a), np.where(R0, a, b)  # (at the picture's edge there's only one side)
    ys = np.arange(H * Z)[:, None]; k = np.where(b > a, (i - a) / np.maximum(n, 1), 0)[..., None].astype(np.float32); v = c[ys, np.clip(a, 0, W * Z - 1)] * (1 - k) + c[ys, np.clip(b, 0, W * Z - 1)] * k; v = np.stack([nd.gaussian_filter1d(v[..., q], .8 * Z, axis=0) for q in range(3)], -1); one = L0 | R0; e = np.clip(np.where(L0, b0 - i, i - a0) / (30 * Z), 0, 1) * one; v2 = np.stack([nd.gaussian_filter1d(v[..., q], 9 * Z, axis=0) for q in range(3)], -1); v = v * (1 - e[..., None]) + v2 * e[..., None]; grain = far - np.stack([G(far[..., q], 2.2 * Z) for q in range(3)], -1)
    m = np.clip((most * Z - n) / (most * Z * .5), 0, 1); m = (m * m * (3 - 2 * m) * ok).astype(np.float32); m = np.where(ok, G(m, 1.5 * Z), 0)[..., None] * (V < 686)[..., None]; return far * (1 - m) + (v + grain * .8) * m
far = np.clip(across(far, known), 0, 1); del cover, off
plates = Kept(); SOLID = poly([(-2, 262), (30, 262), (108, 279), (240, 338), (318, 394), (330, 432), (402, 470), (450, 516), (518, 574), (560, 585), (650, 577), (700, 600), (760, 636), (800, 664), (858, 690), (0, 800)]) > .5; edge = grow(left > .5, 5 * Z) & ~SOLID & (V < 640) & (U < 860); a = np.where(edge, key(far, np.ones_like(left), np.zeros_like(left), 'left'), left); a = np.where((V > 640) & (left > 0), 1, a); a = np.where(SOLID & (left > .5), 1, a); near2 = np.maximum.reduce([masks[n][1] for n in PALMS]); la = np.where(V > 600, left, a); tr = grow((masks['left'][1] > .5), 3 * Z) & (V < 470) & ~SOLID & (left > .02); la = np.where(tr, pull(np.repeat(la[..., None], 3, -1), tr.astype(np.float32))[..., 0] * (V > np.interp(U, [0, 60, 112, 240, 330, 404], [236, 240, 276, 336, 398, 462])), la)
hc = np.maximum(grow(near2 > .5, 3 * Z).astype(np.float32), grow(car > .5, 3 * Z).astype(np.float32)) * (la > .3); lf = fill(np.where(la[..., None] > .02, lift(far, la), C), hc, [(-34, 4), (34, -2), (-60, 0), (60, 6), (-120, -20), (120, 30), (-210, -30), (-330, -30), (-440, -34)], 14, car)
plates['left'] = (lf, la); under = far * (1 - la[..., None]) + lf * la[..., None]
# the road, whole: under the car it is the other lane, turned round (its grain), in the colours of what's round it
cs = nd.binary_dilation(poly(CAR, [(196, 750), (726, 716), (740, 800), (730, 880), (180, 884), (184, 800)]) > .5, iterations=2 * Z).astype(np.float32); mu = 1850 - U - 1.5 * (V - 688); mir = np.stack([nd.map_coordinates(C[..., c], [yy, np.clip(mu * Z, 0, W * Z - 1)], order=1) for c in range(3)], -1)
del lf; low = pull(C, cs); g = mir - np.stack([G(mir[..., c], 16 * Z) for c in range(3)], -1); k = G(cs, 6 * Z)[..., None]; rf = np.where(cs[..., None] > .5, np.clip(low + g * .7 * np.clip(low.mean(-1, keepdims=True) * 9, .3, 1), 0, 1), C)
ra = road * (1 - np.where(left > .5, 1, 0)) * (1 - rail); plates['road'] = (rf, ra); under = under * (1 - ra[..., None]) + rf * ra[..., None]
rest_a = G(cs, 2 * Z) * (cs > 0) * ra; plates['resting'] = (C.copy(), np.where(cs > .5, 1, rest_a) * ra); tu = (np.abs((U - 1480) % 120 - 60) + 1480) * Z; tv = (672 + np.abs((V - 672) % 52 - 26)) * Z; plates['verge'] = (np.stack([nd.map_coordinates(C[..., c], [tv, tu], order=1) for c in range(3)], -1) * .6, rail); plates['rail'] = (C.copy(), rail); under = under * (1 - rail[..., None]) + C * rail[..., None]
sh = np.clip(1 - (lum(C) + .004) / (lum(under) + .004), 0, 1) * G(cs, 3 * Z) * (V > 790) * np.clip((V - 790) / 14, 0, 1); shc = np.where((sh > .02)[..., None], np.clip((C - under * (1 - sh[..., None])) / np.maximum(sh, .02)[..., None], 0, 1), 0); 
order = ['G', 'E', 'J', 'I', 'K', 'L', 'H', 'F', 'D', 'N', 'left_palms', 'farleft', 'M']
def behind(n, m, dx):  # what stands behind a trunk: the same again from beside it
    rgb, a = plates[n]; q = poly(m, soft=1.5); b = slide(a, 0, dx * Z) * q; k = (b > a)[..., None]; plates[n] = (np.where(k, slide(rgb, 0, dx * Z), rgb), np.maximum(a, b))
rim = np.zeros_like(L) > 1
for n in order:
    n0 = 'left' if n == 'left_palms' else n; m, t = masks[n0]; a = key(under, m, t, n0); a = np.where(car > .5, 0, a)
    e = np.abs(C - (under * (1 - a[..., None]) + lift(under, a) * a[..., None])).max(-1); a = np.maximum(a, np.where(grow(a > .05, 4 * Z) & (V < 690), np.clip(e * 5 - .02, 0, 1), 0) * (1 - (car > .5)))  # (what is off at its rim is its own, not the sky's behind it: there it would stay as a dotted outline)
    plates['palm_' + n0] = (lift(under, a), a); rim = np.maximum(rim, grow(a > .02, 5 * Z)); under = under * (1 - a[..., None]) + plates['palm_' + n0][0] * a[..., None]
del mir, rf, low, g; bare = 1 - np.clip(sum(p[1] for n, p in plates.items()), 0, 1); bare = np.clip((bare - .94) / .06, 0, 1) * (1 - rim * (V < 686)) * (1 - G(hm, 1.5 * Z)) * np.where(grow(np.maximum.reduce([masks[n][1] for n in PALMS]) > .5, 4 * Z) & (V < 640), 0, 1); d0 = (C - under) * bare[..., None]; far = far + np.where((V < 712)[..., None], d0, 0); under = under + d0
# the two palms on the left were smudged when the picture was made: 'clean' is them without that, with fronds of our own there; picture.js lets it take over as the picture comes alive
def fronds(L0, seed=3):  # (x, y of its foot, which way: 0 right, 90 up, how long, how far its tip hangs)
    K = 4 if Z == 1 else 3; x0, y0, x1, y1 = 120, 40, 420, 300; im = Image.new('L', ((x1 - x0) * Z * K, (y1 - y0) * Z * K), 0); D = ImageDraw.Draw(im); r = np.random.default_rng(seed); q = lambda p: ((p[0] - x0) * Z * K, (p[1] - y0) * Z * K)
    for bx, by, ang, ln, hang in L0:
        w = np.radians(ang); t = np.linspace(0, 1, 70); X = bx + np.cos(w) * ln * t; Y = by - np.sin(w) * ln * t + hang * ln * t ** 2.1; D.line([q(p) for p in zip(X, Y)], fill=255, width=max(2, int(1.3 * Z * K)))
        for i in range(5, 70):
            u = t[i]; dx, dy = X[i] - X[i - 1], Y[i] - Y[i - 1]; n = np.hypot(dx, dy); dx, dy = dx / n, dy / n; le = max(11, ln * .2) * np.sin(np.pi * min(1, .12 + u * .86)) ** .7 * (.8 + .4 * r.random())
            for sd in (-1, 1):
                a = np.arctan2(dy, dx) + sd * (.8 - .42 * u) + r.normal(0, .07); ex, ey = X[i] + np.cos(a) * le, Y[i] + np.sin(a) * le + le * .22; b = 1.05; D.polygon([q((X[i] - dx * b, Y[i] - dy * b)), q((X[i] * .5 + ex * .5 + dx * b * .8, Y[i] * .5 + ey * .5 + dy * b * .8)), q((ex, ey)), q((X[i] + dx * b, Y[i] + dy * b))], fill=255)
    a = np.zeros((H * Z, W * Z), np.float32); a[y0 * Z:y1 * Z, x0 * Z:x1 * Z] = np.asarray(im.resize(((x1 - x0) * Z, (y1 - y0) * Z), Image.BOX), np.float32) / 255; return a
def clean():
    rgb, a = plates['palm_left']; t = masks['left'][1]; m = poly([(192, 78), (214, 76), (213, 98), (196, 100)], [(228, 103), (262, 118), (300, 122), (312, 132), (300, 178), (284, 206), (262, 214), (236, 212), (206, 222), (172, 226), (170, 168), (180, 143), (222, 138), (252, 136)], [(322, 140), (341, 134), (341, 158), (346, 186), (338, 188), (306, 186), (306, 172)], [(352, 184), (366, 176), (378, 184), (376, 238), (352, 226)], soft=2.2) * (1 - np.clip(t * 1.5, 0, 1)) * (1 - poly([(283, 238), (299, 238), (311, 192), (321, 152), (331, 126), (313, 126), (304, 158), (293, 196)], soft=.7)); a = a * (1 - m)
    trunk = poly([(284, 236), (300, 236), (311, 192), (321, 152), (330, 126), (314, 126), (305, 158), (294, 196)], soft=.35); lit = np.clip(trunk - slide(trunk, 0, -2 * Z), 0, 1)[..., None] * np.clip((V - 128) / 60, 0, 1)[..., None]
    b = np.maximum(np.maximum(poly([(243, 200), (250, 194), (258, 196), (263, 206), (262, 224), (268, 240), (254, 246), (238, 242), (244, 222)], [(300, 96), (334, 96), (330, 122), (318, 138), (306, 120)], soft=.8), trunk), fronds([(252, 200, q, l, h) for q, l, h in ((176, 74, .42), (158, 80, .5), (140, 76, .46), (120, 70, .36), (98, 64, .2), (74, 62, .3), (52, 60, .42), (30, 58, .5), (196, 66, .4), (6, 52, .55), (214, 60, .32), (148, 58, .7), (108, 48, .5), (64, 46, .6), (167, 62, .62), (187, 54, .6), (131, 64, .62), (86, 54, .4), (40, 50, .66), (18, 46, .7), (206, 48, .5), (112, 58, .3))] + [(252 + d, 216, q, l, h) for d, q, l, h in ((-4, 226, 56, .3), (-6, 238, 60, .22), (-3, 250, 58, .14), (0, 262, 54, .1), (3, 276, 50, .1), (6, 290, 52, .14), (8, 304, 48, .24), (-8, 216, 50, .36), (9, 318, 44, .34))] + [(312, 104, q, l, h) for q, l, h in ((192, 92, .3), (204, 88, .26), (216, 84, .22), (228, 78, .16), (180, 90, .34), (238, 66, .12), (302, 74, .1), (318, 70, .22))] + [(384, 150, q, l, h) for q, l, h in ((236, 74, .12), (252, 84, .06), (222, 66, .16))] + [(236, 84, q, l, h) for q, l, h in ((186, 58, .4), (206, 56, .34), (226, 54, .3), (246, 48, .2), (262, 44, .1))]))
    dark = np.array([.030, .021, .024], np.float32) + np.array([.34, .13, .055], np.float32) * lit * (.45 + .55 * np.random.default_rng(5).random((H * Z // 3 + 1, 1)).repeat(3, 0)[:H * Z, None].astype(np.float32)); o = b + a * (1 - b); plates['palm_left_clean'] = (np.where((a > .02)[..., None], rgb, dark) * (1 - b[..., None] * (1 - t[..., None])) + dark * b[..., None] * (1 - t[..., None]), np.maximum(o, a))
clean()
behind('palm_N', [(1534, 600), (1618, 600), (1618, 709), (1534, 709)], 74)
a = G(hm, .8 * Z) * hm; d = np.clip((lum(under) - L) / np.maximum(lum(under) - .08, .02), 0, 1); a = a * np.clip(d * 1.5, 0, 1); plates['heli'] = (lift(under, a), a); under = under * (1 - a[..., None]) + plates['heli'][0] * a[..., None]
plates['shadow'] = (shc, sh * (1 - car)); s = plates['shadow'][1][..., None]; under = under * (1 - s) + shc * s; s = plates['resting'][1][..., None]; under = under * (1 - s) + C * s
ca = poly(CAR, soft=.45); plates['car'] = (np.where(ca[..., None] > .02, lift(under, ca), C), ca); under = under * (1 - ca[..., None]) + plates['car'][0] * ca[..., None]
rest = C - under; plates['far'] = (far, np.ones_like(L)); print('put together again, off by: mean %.3f, worst part (99.9%%) %.2f of 255' % (np.abs(rest).mean() * 255, np.percentile(np.abs(rest), 99.9) * 255))
meta = {'Z': Z, 'palms': {n: v[0] for n, v in PALMS.items()}, 'plates': {}, 'size': (sizes := {})}
for n, (rgb, a) in plates.items():
    ys, xs = np.where(a > .004); x0, x1, y0, y1 = (0, W * Z, 0, H * Z) if n in ('far',) else (max(0, xs.min() - 4), min(W * Z, xs.max() + 5), max(0, ys.min() - 4), min(H * Z, ys.max() + 5)); q = rgb.copy(); 
    if n != 'far': b = a > .02; i = nd.distance_transform_edt(~b[y0:y1, x0:x1], return_distances=False, return_indices=True); e = q[y0:y1, x0:x1]; q[y0:y1, x0:x1] = e[i[0], i[1]]  # (its colour runs on past its edge, or the edge would go dark where it is drawn smaller)
    im = (np.clip(np.dstack([q, a])[y0:y1, x0:x1], 0, 1) * 255 + .5).astype(np.uint8); im.tofile(f'{OUT}/{n}.raw')  # (as numbers: a canvas would lose the colour of what is clear)
    if '--look' in sys.argv: Image.fromarray(im).save(f'{OUT}/{n}.png', compress_level=1)
    sizes[n] = [int(x1 - x0), int(y1 - y0)]; meta['plates'][n] = [float(q) / Z for q in (x0, y0, x1, y1)]
json.dump(meta, open(f'{OUT}/plates.json', 'w'), indent=1); print(len(plates), 'plates', {k: [round(q) for q in v] for k, v in meta['plates'].items()})
