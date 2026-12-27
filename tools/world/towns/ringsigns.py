#!/usr/bin/env python3
"""The signs of Rancho Bernardo's town centre, designed and carved here: every one is a relief first (letters, rails, grain, bolts), then paint, gold leaf and a little age.
  python3 tools/world/towns/ringsigns.py FONTS [--look OUT.png] [--letters: only the gold as cast shapes, ringletters.py]     FONTS: a folder with Cinzel, CormorantSC-Bold, Playfair, Marcellus, Tangerine-Bold, Overpass (.ttf, all SIL OFL)
Writes assets/world/ringsigns_c.webp (colour), _n.webp (slopes), _m.webp (roughness in green, metal in blue) and src/world/towns/ring/signdata.js (where each lies on the sheet, and its outline).
All the names are made up. They are kept well: gold a little rubbed at the edges, paint paler to the top, a faint run under what stands proud, dust on the ledges. About ten seconds on four cores."""
import sys, json, math, os, zlib
from multiprocessing import get_context
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, zoom
FONTS = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); W, H, SS = 2048, 2560, 2
rng = np.random.default_rng(1978); F = {'cinzel': ('Cinzel.ttf', 700), 'corm': ('CormorantSC-Bold.ttf', 0), 'play': ('Playfair.ttf', 700), 'marc': ('Marcellus.ttf', 0), 'script': ('Tangerine-Bold.ttf', 0), 'road': ('Overpass.ttf', 800)}
def font(k, px):
    n, w = F[k]; f = ImageFont.truetype(os.path.join(FONTS, n), int(px))
    if w: f.set_variation_by_axes([w])
    return f
C, N, M = np.zeros((H, W, 3), np.float32), np.zeros((H, W, 2), np.float32) + 0.5, np.zeros((H, W, 2), np.float32); CELL = {}
lin = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def noise(w, h, sx, sy, seed=None):
    r = rng.standard_normal((max(2, int(h / sy)) + 2, max(2, int(w / sx)) + 2)).astype(np.float32); z = zoom(r, (h / (r.shape[0] - 1), w / (r.shape[1] - 1)), order=1)[:h, :w]; z = np.pad(z, ((0, h - z.shape[0]), (0, w - z.shape[1])), 'edge'); return z / (z.std() + 1e-6)
class Pen:
    """draws a mask at twice the size"""
    def __init__(s, w, h): s.w, s.h = w * SS, h * SS; s.im = Image.new('L', (s.w, s.h), 0); s.d = ImageDraw.Draw(s.im)
    def poly(s, p, v=255): s.d.polygon([(x * SS, y * SS) for x, y in p], fill=v)
    def ell(s, x, y, a, b=None, v=255): b = b or a; s.d.ellipse([(x - a) * SS, (y - b) * SS, (x + a) * SS, (y + b) * SS], fill=v)
    def line(s, p, w, v=255):
        q = [(x * SS, y * SS) for x, y in p]; s.d.line(q, fill=v, width=max(1, int(w * SS)), joint='curve')
        for x, y in (q[0], q[-1]): r = w * SS / 2; s.d.ellipse([x - r, y - r, x + r, y + r], fill=v)
    def text(s, t, x, y, px, face, wide=None, track=0, arc=0):
        """centred on x, y the middle of its capitals; never wider than `wide`; track: extra room between letters; arc: rise of the ends"""
        px *= SS; f = font(face, px); gap = track * px; L = lambda f, g: sum(f.getlength(c) for c in t) + g * (len(t) - 1)
        if face == 'script': gap = 0; L = lambda f, g: f.getlength(t)
        if wide and L(f, gap) > wide * SS: k = wide * SS / L(f, gap); px *= k; gap *= k; f = font(face, px)
        cap = f.getbbox('H'); mid = (cap[1] + cap[3]) / 2; X = x * SS - L(f, gap) / 2; tot = L(f, gap)
        if face == 'script': s.d.text((X, y * SS - mid), t, font=f, fill=255); return tot / SS
        for c in t:
            w = f.getlength(c); u = (X + w / 2 - x * SS) / (tot / 2 + 1e-6)
            if arc:
                im = Image.new('L', (int(w + px), int(px * 2)), 0); ImageDraw.Draw(im).text((px / 2, px - mid), c, font=f, fill=255); a = math.degrees(math.atan2(2 * arc * SS * u, tot / 2)); im = im.rotate(-a, resample=Image.BICUBIC, center=(px / 2 + w / 2, px)); s.im.paste(255, (int(X - px / 2), int(y * SS - px + arc * SS * u * u)), im)
            else: s.d.text((X, y * SS - mid), c, font=f, fill=255)
            X += w + gap
        return tot / SS
    def get(s): return np.asarray(s.im.resize((s.w // SS, s.h // SS), Image.LANCZOS), np.float32) / 255
def outline(kind, w, h, m=5):
    a, b = w / 2 - m, h / 2 - m; P = []
    arc = lambda cx, cy, rx, ry, t0, t1, n: [(cx + rx * math.cos(t0 + (t1 - t0) * i / n), cy + ry * math.sin(t0 + (t1 - t0) * i / n)) for i in range(n + 1)]
    if kind == 'oval': P = arc(0, 0, a, b, 0, 2 * math.pi, 44)[:-1]
    elif kind == 'arch': P = [(-a, b), (-a, -b * 0.42)] + arc(0, -b * 0.42, a * 0.8, b * 0.58, math.pi, 2 * math.pi, 20) + [(a, -b * 0.42), (a, b)]
    elif kind == 'scoop': k = h * 0.13; P = [p for cx, cy, t in ((-a, -b, 0.5), (a, -b, 1), (a, b, 1.5), (-a, b, 2)) for p in arc(cx, cy, k, k, t * math.pi, (t - 0.5) * math.pi, 6)]
    elif kind == 'shield': P = [(-a, -b * 0.86)] + [(-a + 2 * a * i / 16, -b * 0.86 - b * 0.14 * math.sin(math.pi * i / 16)) for i in range(1, 16)] + [(a, -b * 0.86), (a, b * 0.5)] + [(a * math.cos(t) , b * 0.5 + b * 0.5 * math.sin(t)) for t in np.linspace(0, math.pi, 18)[1:-1]] + [(-a, b * 0.5)]
    elif kind == 'crest': k = a * 0.36; P = [(-a, b), (-a, -b * 0.62), (-k - 14, -b * 0.62)] + arc(0, -b * 0.62, k, b * 0.38, math.pi, 2 * math.pi, 16) + [(k + 14, -b * 0.62), (a, -b * 0.62), (a, b)]
    elif kind == 'round': k = 16; P = arc(-a + k, -b + k, k, k, math.pi, 1.5 * math.pi, 5) + arc(a - k, -b + k, k, k, 1.5 * math.pi, 2 * math.pi, 5) + arc(a - k, b - k, k, k, 0, 0.5 * math.pi, 5) + arc(-a + k, b - k, k, k, 0.5 * math.pi, math.pi, 5)
    else: P = [(-a, -b), (a, -b), (a, b), (-a, b)]
    return [(x + w / 2, y + h / 2) for x, y in P]
GOLD, GOLD2 = lin('#d9ab4c'), lin('#a8752a')
JOBS = []
def sign(*a): JOBS.append(a) # (they are painted together at the end, four at a time, each with luck of its own)
def paint(i): return cut(*JOBS[i])
def cut(key, x, y, w, h, shape, ground, draw, o={}):
    global rng; rng = np.random.default_rng(zlib.crc32(key.encode()))
    """ground: colour; draw(raise_, flat): two pens: what stands proud in gold (or o.ink), what is only painted (o.flat)"""
    P = outline(shape, w, h, o.get('m', 5)); mask = Pen(w, h); mask.poly(P); B = mask.get(); D = EDT(B > 0.5).astype(np.float32); up, fl = Pen(w, h), Pen(w, h); draw(up, fl); U, L = up.get(), fl.get()
    rail, pin = o.get('rail', 9), o.get('pin', 3.2); wood = o.get('wood', 1.0)
    grain = noise(w, h, 90, 1.6) * 0.5 + noise(w, h, 160, 5) * 0.8; grain = np.clip(grain, -2, 2) * 0.16 * wood; pores = noise(w, h, 1.4, 1.4)
    z = np.zeros((h, w), np.float32); edge = np.clip((rail - D) / 3.0 + 0.5, 0, 1) * (rail > 0); z += grain * (1 - edge) * (1 - 0.7 * U); z += 5.0 * edge; z -= 3.2 * np.clip(1 - D / 3.0, 0, 1) ** 2 # a sunk field left by the sand, the rail round it
    ring = np.exp(-((D - rail - 7.5) / (pin * 0.5)) ** 4) if pin > 0 else np.zeros((h, w), np.float32); z += 1.1 * ring
    ud = EDT(U > 0.5).astype(np.float32); bev = np.minimum(ud, o.get('bevel', 6.0)); z += np.where(U > 0.02, (2.2 + 0.85 * bev) * np.clip(U * 1.4, 0, 1), 0) # letters cut to a ridge
    z += 0.5 * L; col = np.ones((h, w, 3), np.float32) * lin(ground); col *= (1 + 0.05 * grain[..., None] + 0.018 * pores[..., None]); gild = np.zeros((h, w), np.float32); ink = o.get('ink')
    rc = lin(o['railcol']) if o.get('railcol') else lin(ground) * 0.82; col = col * (1 - edge[..., None]) + rc * edge[..., None]
    if o.get('flat'): col = col * (1 - L[..., None]) + lin(o['flat']) * L[..., None]
    leaf = np.clip(U + ring, 0, 1)
    if ink: col = col * (1 - leaf[..., None]) + lin(ink) * leaf[..., None]
    else:
        q = np.clip(0.5 + 0.22 * noise(w, h, 22, 22) + 0.1 * noise(w, h, 5, 5), 0, 1)[..., None]; g = GOLD * q + GOLD2 * (1 - q); col = col * (1 - leaf[..., None]) + g * leaf[..., None]; gild = leaf.copy()
        rub = (np.clip((1.6 - ud) / 1.6, 0, 1) * (U > 0.5) * (noise(w, h, 7, 7) > 1.55)); col = col * (1 - 0.7 * rub[..., None]) + lin('#7a3b22') * 0.7 * rub[..., None]; gild *= 1 - rub # the red size shows where it has rubbed
    for bx, by in o.get('bolts', []): # a bolt and the breath of rust under it
        yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot(xx - bx, yy - by); b = np.clip(6.5 - d, 0, 1); z += np.where(d < 7, 3.2 * np.sqrt(np.clip(1 - (d / 7) ** 2, 0, 1)), 0); col = col * (1 - b[..., None]) + lin('#8d8a82') * b[..., None]; gild = np.maximum(gild, b * 0.8); run = np.exp(-((xx - bx) / 3.0) ** 2) * np.clip((yy - by - 5) / 5, 0, 1) * np.exp(-np.clip(yy - by, 0, None) / 26) * 0.34; col = col * (1 - run[..., None]) + lin('#8a4b25') * run[..., None]
    # its years: paler to the top, dust on ledges, thin runs from what stands proud, darker in the cuts, dirt at the foot
    v = np.linspace(0, 1, h)[:, None]; sl = np.gradient(G(z, 1.0), axis=0); dust = np.clip(sl * 0.55, 0, 1) * (0.35 + 0.2 * noise(w, h, 30, 8)); fade = 0.07 * (1 - v) + 0.025 * noise(w, h, 120, 60); src = np.clip(G(np.maximum(U, edge * 0.7), (0.5, 0.8)), 0, 1); run = np.zeros((h, w), np.float32); a = np.zeros(w, np.float32); s = np.clip(noise(w, 1, 5, 1)[0] * 0.6, 0, 1)
    for j in range(h): a = np.maximum(a * 0.965, src[j] * s); run[j] = a
    run *= (1 - src) * 0.2 * o.get('age', 1); cav = np.clip((G(z, 5) - z) * 0.075, 0, 0.42); lum = col.mean(2, keepdims=True)
    col = col + (lum * 1.25 + 0.05 - col) * np.clip(fade, 0, 1)[..., None] * (1 - gild[..., None]) + 0.0; col = col * (1 - np.clip(dust, 0, 0.3)[..., None] * 0.8) + lin('#cabda3') * np.clip(dust, 0, 0.3)[..., None] * 0.8; col = col * (1 - run[..., None]) + lin('#4a4034') * run[..., None]; col *= (1 - cav[..., None]); col *= 1 - 0.13 * np.clip((v - 0.9) / 0.1, 0, 1)[..., None] * (1 - gild[..., None])
    zz = G(z, 0.6); gy, gx = np.gradient(zz); k = o.get('deep', 0.62); nx, ny = -gx * k, gy * k; q = np.sqrt(nx * nx + ny * ny + 1); r = 0.62 + 0.05 * pores + 0.1 * dust - 0.12 * edge; r = r * (1 - gild) + (0.30 + 0.05 * noise(w, h, 6, 6)) * gild
    if o.get('gloss'): r = r * 0.5 + 0.12
    return key, x, y, w, h, np.clip(col, 0, 1).astype(np.float32), np.dstack([nx / q * 0.5 + 0.5, ny / q * 0.5 + 0.5]).astype(np.float32), np.dstack([np.clip(r, 0.12, 1), np.clip(gild, 0, 1) * 0.94]).astype(np.float32), P

# ---- what is carved over the name: small, plain, one idea each
def bez(p, n=14):
    out = []
    for i in range(n + 1):
        t = i / n; q = list(p)
        while len(q) > 1: q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out
def leaf(d, x, y, a, l, w):
    c, s = math.cos(a), math.sin(a); T = lambda u, v: (x + c * u - s * v, y + s * u + c * v); d.poly([T(*p) for p in bez([(0, 0), (l * 0.35, -w), (l, 0)]) + bez([(l, 0), (l * 0.35, w), (0, 0)])])
def icon(d, k, x, y, r):
    if k == 'kettle': d.poly([(x - r * .62, y + r * .55)] + bez([(x - r * .62, y + r * .55), (x - r * .75, y - r * .45), (x, y - r * .45)]) + bez([(x, y - r * .45), (x + r * .75, y - r * .45), (x + r * .62, y + r * .55)])); d.line(bez([(x + r * .5, y + r * .1), (x + r * .95, y), (x + r * 1.0, y - r * .4)]), r * .16); d.line(bez([(x - r * .55, y - r * .25), (x - r * .4, y - r * 1.15), (x + r * .4, y - r * 1.15), (x + r * .55, y - r * .25)]), r * .11); d.ell(x, y - r * .5, r * .11)
    elif k == 'sun':
        d.ell(x, y, r * .42)
        for i in range(12): a = i * math.pi / 6; q = .95 if i % 2 == 0 else .74; d.poly([(x + math.cos(a - .13) * r * .52, y + math.sin(a - .13) * r * .52), (x + math.cos(a) * r * q, y + math.sin(a) * r * q), (x + math.cos(a + .13) * r * .52, y + math.sin(a + .13) * r * .52)])
    elif k == 'specs':
        for s in (-1, 1): d.ell(x + s * r * .58, y, r * .46); d.ell(x + s * r * .58, y, r * .33, v=0); d.line([(x + s * r * 1.02, y - r * .1), (x + s * r * 1.25, y - r * .2)], r * .11)
        d.line(bez([(x - r * .14, y - r * .08), (x, y - r * .26), (x + r * .14, y - r * .08)]), r * .11)
    elif k == 'birds':
        for s in (-1, 1): X = x + s * r * .58; d.poly(bez([(X + s * r * .55, y - r * .1), (X, y - r * .1), (X - s * r * .1, y + r * .5), (X - s * r * .05, y + r * .55)]) + bez([(X + s * r * .05, y + r * .55), (X + s * r * .75, y + r * .3), (X + s * r * .9, y - r * .5)])); d.ell(X - s * r * .02 + s * r * .12, y - r * .12, r * .2); d.poly([(X - s * r * .04, y - r * .2), (X - s * r * .3, y - r * .1), (X - s * r * .04, y - r * .04)])
    elif k == 'flame': d.poly(bez([(x, y - r), (x + r * .1, y - r * .3), (x + r * .95, y - r * .1), (x + r * .3, y + r * .8), (x, y + r * .8)]) + bez([(x, y + r * .8), (x - r * .8, y + r * .7), (x - r * .55, y - r * .1), (x - r * .15, y - r * .35), (x, y - r)])); d.poly(bez([(x, y - r * .05), (x + r * .45, y + r * .5), (x, y + r * .66)]) + bez([(x, y + r * .66), (x - r * .4, y + r * .45), (x, y - r * .05)]), 0)
    elif k == 'agave':
        for a, l in ((-1.57, 1.0), (-1.15, .98), (-2.0, .98), (-.72, .9), (-2.42, .9), (-.3, .8), (-2.84, .8)): leaf(d, x, y + r * .6, a, r * 1.5 * l, r * .22)
    elif k == 'bank':
        d.poly([(x - r, y - r * .35), (x, y - r * .9), (x + r, y - r * .35)]); d.poly([(x - r, y + r * .6), (x + r, y + r * .6), (x + r, y + r * .8), (x - r, y + r * .8)])
        for i in range(4): X = x - r * .72 + i * r * .48; d.poly([(X - r * .1, y - r * .25), (X + r * .1, y - r * .25), (X + r * .1, y + r * .5), (X - r * .1, y + r * .5)])
    elif k == 'kite': d.poly([(x, y - r), (x + r * .55, y - r * .25), (x, y + r * .5), (x - r * .55, y - r * .25)]); d.line([(x, y - r * .9), (x, y + r * .4)], r * .06, 0); d.line([(x - r * .5, y - r * .25), (x + r * .5, y - r * .25)], r * .06, 0); d.line(bez([(x, y + r * .5), (x + r * .4, y + r * .7), (x - r * .1, y + r * .85), (x + r * .3, y + r * 1.05)]), r * .07)
    elif k == 'yarn':
        d.ell(x, y, r * .72)
        for i in range(-2, 3): d.line(bez([(x - r * .62, y + i * r * .24 - r * .1), (x, y + i * r * .24 + r * .28), (x + r * .62, y + i * r * .24 - r * .1)]), r * .055, 0)
        d.line(bez([(x + r * .5, y + r * .5), (x + r * 1.1, y + r * .9), (x + r * 1.3, y + r * .4)]), r * .09)
    elif k == 'fish': d.poly(bez([(x - r, y), (x - r * .1, y - r * .75), (x + r * .62, y)]) + bez([(x + r * .62, y), (x - r * .1, y + r * .75), (x - r, y)])); d.poly([(x + r * .5, y), (x + r * 1.05, y - r * .42), (x + r * .9, y), (x + r * 1.05, y + r * .42)]); d.ell(x - r * .6, y - r * .1, r * .08, v=0); d.line(bez([(x - r * .36, y - r * .34), (x - r * .2, y), (x - r * .36, y + r * .34)]), r * .06, 0)
    elif k == 'comb':
        d.poly([(x - r, y - r * .42), (x + r, y - r * .42), (x + r, y - r * .1), (x - r, y - r * .1)])
        for i in range(13): X = x - r * .94 + i * r * .157; d.line([(X, y - r * .1), (X, y + r * .4)], r * .07)
    elif k == 'finch': d.poly(bez([(x - r * .75, y - r * .35), (x - r * .5, y - r * .85), (x - r * .1, y - r * .5), (x + r * .5, y - r * .2), (x + r * 1.15, y + r * .35)]) + bez([(x + r * 1.0, y + r * .5), (x + r * .2, y + r * .75), (x - r * .7, y + r * .6), (x - r * .6, y - r * .2)])); d.poly([(x - r * .55, y - r * .5), (x - r * 1.0, y - r * .32), (x - r * .56, y - r * .24)]); d.ell(x - r * .42, y - r * .42, r * .06, v=0); d.line(bez([(x - r * .1, y - r * .1), (x + r * .3, y + r * .35), (x + r * .8, y + r * .3)]), r * .06, 0)
    elif k == 'moon':
        d.ell(x - r * .1, y, r * .8); d.ell(x + r * .25, y - r * .12, r * .7, v=0)
        for a, b, q in ((.5, -.35, .16), (.75, .2, .11)): d.poly([(x + r * a + math.cos(i * math.pi / 4) * r * (q if i % 2 == 0 else q * .4), y + r * b + math.sin(i * math.pi / 4) * r * (q if i % 2 == 0 else q * .4)) for i in range(8)])
    elif k == 'cedar':
        for i in range(4): q = .34 + i * .2; Y = y - r * .55 + i * r * .36; d.poly([(x, Y - r * .5), (x + r * q, Y + r * .14), (x - r * q, Y + r * .14)])
        d.poly([(x - r * .08, y + r * .6), (x + r * .08, y + r * .6), (x + r * .08, y + r * .95), (x - r * .08, y + r * .95)])
    elif k == 'cup': d.poly([(x - r * .7, y - r * .3), (x + r * .5, y - r * .3)] + bez([(x + r * .5, y - r * .3), (x + r * .45, y + r * .5), (x - r * .1, y + r * .5)]) + bez([(x - r * .1, y + r * .5), (x - r * .65, y + r * .5), (x - r * .7, y - r * .3)])); d.line(bez([(x + r * .45, y - r * .15), (x + r * .95, y - r * .2), (x + r * .7, y + r * .25), (x + r * .3, y + r * .22)]), r * .1); d.line([(x - r * .8, y + r * .65), (x + r * .6, y + r * .65)], r * .11); [d.line(bez([(x + s * r * .25 - r * .1, y - r * .45), (x + s * r * .25 + r * .12, y - r * .65), (x + s * r * .25 - r * .16, y - r * .8), (x + s * r * .25, y - r)]), r * .07) for s in (-1, 1)]
    elif k == 'sprig': d.line(bez([(x - r, y + r * .25), (x, y - r * .1), (x + r, y - r * .3)]), r * .07); [leaf(d, x + t * r, y + r * (-.03 - .27 * t), (-2.2 if i % 2 else 1.0) + .5, r * .5, r * .16) for i, t in enumerate((-.75, -.5, -.25, 0, .25, .5, .75))]
def flourish(d, x, y, w): # a line with a lozenge in its middle
    d.line([(x - w / 2, y), (x - 9, y)], 1.7); d.line([(x + 9, y), (x + w / 2, y)], 1.7); d.poly([(x - 6, y), (x, y - 4), (x + 6, y), (x, y + 4)])

# ---- the hanging signs
GREEN, NAVY, WINE, BROWN, TEAL, BLACK, CREAM, SAGE = '#1f3a2c', '#1d2c48', '#54201f', '#3c2719', '#1d4347', '#1d1c1b', '#ece3cd', '#5c6a52'
BLADES = [('COPPER KETTLE', 'Coffee & Kitchen', 'kettle', 'oval', BROWN, 'corm'), ('SUNDIAL SHOES', 'Fine Footwear', 'sun', 'arch', NAVY, 'cinzel'), ('OPTIQUE', 'Eyewear & Exams', 'specs', 'round', CREAM, 'marc'), ('TWO BIRDS BAKERY', 'Bread, Pastry, Coffee', 'birds', 'crest', TEAL, 'play'),
  ('CLAY OVEN', 'Wood-Fired Kitchen', 'flame', 'shield', WINE, 'cinzel'), ('BLUE AGAVE', 'Cocina y Tequila', 'agave', 'scoop', NAVY, 'corm'), ('FIRST MESA BANK', 'Savings & Trust', 'bank', 'round', GREEN, 'cinzel'), ('KITE & KEY', 'Toys & Games', 'kite', 'arch', '#7a2a22', 'play'),
  ('MOSS & THREAD', 'Yarn & Fabric', 'yarn', 'oval', SAGE, 'play'), ('SALT & SMOKE', 'Provisions', 'fish', 'scoop', BLACK, 'marc'), ('COMB & CO.', 'Barbers', 'comb', 'round', WINE, 'play'), ('LUCKY FINCH', 'Gifts & Stationery', 'finch', 'crest', CREAM, 'corm'),
  ('THE SLEEP LOFT', 'Beds & Linens', 'moon', 'oval', NAVY, 'marc'), ('CEDAR GRILL', 'Steaks & Chops', 'cedar', 'shield', GREEN, 'cinzel'), ('ORCHARD TEA', 'Loose Leaf & Cakes', 'cup', 'arch', SAGE, 'corm'), ('VERDE JUICE', 'Pressed Daily', 'sprig', 'scoop', GREEN, 'marc')]
for i, (t, sub, ic, shape, col, face) in enumerate(BLADES):
    pale = col == CREAM; ink = {'ink': '#33503f' if t == 'LUCKY FINCH' else '#27364f'} if pale else {}
    def draw(u, f, t=t, sub=sub, ic=ic, shape=shape, face=face):
        cy = {'oval': 98, 'arch': 88, 'round': 88, 'crest': 80, 'shield': 92, 'scoop': 92}[shape]; icon(u, ic, 256, cy, 38 if shape != 'crest' else 40); ws = {'oval': 392, 'shield': 420}.get(shape, 424); one = len(t) <= 11
        u.text(t, 256, 176, 64 if one else 54, face, ws, 0.05); y2 = 238; flourish(u, 256, 212, 210); f.text(sub, 256, y2 + 2, 44, 'script', 330 if shape in ('oval', 'shield') else 400)
    sign(t, (i % 4) * 512, (i // 4) * 320, 512, 320, shape, col, draw, {'flat': '#3a3a36' if pale else '#efe2c0', 'railcol': '#e2d6bb' if pale else None, **ink})
# ---- long boards over a door
BOARDS = [('CLAY OVEN', WINE, 'cinzel'), ('BLUE AGAVE', NAVY, 'corm'), ('TWO BIRDS BAKERY', TEAL, 'play'), ('CEDAR GRILL', GREEN, 'cinzel'), ('COPPER KETTLE', BROWN, 'corm'), ('FIRST MESA BANK', GREEN, 'cinzel'), ('THE SLEEP LOFT', NAVY, 'marc'), ('ORCHARD TEA', SAGE, 'corm')]
for i, (t, col, face) in enumerate(BOARDS): sign('=' + t, (i % 2) * 1024, 1280 + (i // 2) * 128, 1024, 128, 'scoop', col, lambda u, f, t=t, face=face: (u.text(t, 512, 64, 74, face, 780, 0.1), [flourish(u, 512 + s * 452, 64, 44) for s in (-1, 1)]), {'rail': 7, 'bolts': [(38, 64), (986, 64)] if i % 2 else [], 'pin': 2.6})
# ---- small things: a house number a tile, parking, the directory
BLUE = '#1f4c8a'
for i in range(10):
    def tile(u, f, i=i):
        f.text(str(i), 40, 56, 62, 'play', 60)
        for a, b in ((12, 12), (68, 12), (12, 100), (68, 100)): f.ell(a, b, 7); f.ell(a, b, 3, v=0)
        f.line([(22, 10), (58, 10)], 2.2); f.line([(22, 102), (58, 102)], 2.2); f.line([(10, 22), (10, 90)], 2.2); f.line([(70, 22), (70, 90)], 2.2)
    sign('#' + str(i), i * 80, 1792, 80, 112, 'square', '#efe9da', tile, {'m': 1, 'rail': 0, 'pin': 0, 'flat': BLUE, 'wood': 0.12, 'gloss': 1, 'age': 0.4})
def plate(key, x, w, h, ground, ink, lines, o={}):
    def d(u, f):
        for t, y, px, face, *q in lines: f.text(t, w / 2, y, px, face, w - 34, 0.03)
        if o.get('art'): o['art'](f)
    sign(key, x, 1792, w, h, 'round', ground, d, {'rail': 0, 'pin': 0, 'flat': ink, 'wood': 0.05, 'bolts': [(w / 2, 13), (w / 2, h - 13)], 'gloss': 1, 'age': 0.8, 'm': 2, **{k: v for k, v in o.items() if k != 'art'}})
def rim(w, h, m=9): return lambda f: f.line([(m + 6, m), (w - m - 6, m), (w - m, m + 6), (w - m, h - m - 6), (w - m - 6, h - m), (m + 6, h - m), (m, h - m - 6), (m, m + 6), (m + 6, m)], 2.6)
def isa(f): f.poly([(24, 34), (136, 34), (136, 142), (24, 142)]); X, Y = 76, 84; f.ell(X - 4, Y - 34, 7.5, v=0); f.line([(X - 4, Y - 22), (X - 2, Y + 8), (X + 22, Y + 8), (X + 32, Y + 34)], 7, 0); f.line([(X - 3, Y - 8), (X + 18, Y - 8)], 6, 0); f.line(bez([(X - 14, Y - 6), (X - 44, Y + 14), (X - 22, Y + 52), (X + 14, Y + 46), (X + 20, Y + 22)]), 6, 0)
plate('customer', 1056, 160, 240, '#f1ede2', '#23503a', [('CUSTOMER', 66, 30, 'road'), ('PARKING', 98, 34, 'road'), ('ONLY', 132, 34, 'road'), ('BERNARDO', 178, 17, 'road'), ('TOWN CENTER', 200, 17, 'road')], {'art': rim(160, 240)})
plate('reserved', 1216, 160, 240, '#f3f3ef', '#1d4f9c', [('RESERVED', 166, 28, 'road'), ('PARKING', 190, 24, 'road'), ('VAN ACCESSIBLE', 214, 15, 'road')], {'art': isa})
plate('twohour', 1376, 160, 240, '#f1ede2', '#23503a', [('2', 74, 96, 'road'), ('HOUR', 128, 34, 'road'), ('PARKING', 160, 28, 'road'), ('8 AM - 6 PM', 194, 19, 'road'), ('MON. - SAT.', 214, 15, 'road')], {'art': rim(160, 240)})
plate('fire', 1536, 160, 240, '#f3efe6', '#b3261d', [('NO', 56, 44, 'road'), ('PARKING', 96, 34, 'road'), ('FIRE LANE', 142, 28, 'road'), ('CVC 22500.1', 192, 16, 'road')], {'art': rim(160, 240)})
plate('dogs', 1696, 160, 240, '#24392d', '#eadfbf', [('PLEASE', 62, 26, 'marc'), ('CURB YOUR', 98, 24, 'marc'), ('DOG', 130, 30, 'marc'), ('Thank you', 186, 40, 'script')], {'art': rim(160, 240)})
def direct(u, f):
    f.text('DIRECTORY', 128, 26, 22, 'marc', 200, 0.12); f.poly([(18, 44), (150, 44), (150, 238), (18, 238)]); R = [(26, 54, 70, 92), (76, 54, 142, 76), (76, 82, 104, 130), (110, 82, 142, 130), (26, 100, 62, 168), (70, 138, 142, 168), (26, 178, 88, 228), (98, 178, 142, 228)]
    for a, b, c, d in R: f.poly([(a, b), (c, b), (c, d), (a, d)], 0)
    for i in range(16): f.line([(162, 50 + i * 12), (162 + 40 + (i * 37 % 34), 50 + i * 12)], 3.4)
sign('directory', 800, 1792, 256, 256, 'round', '#24392d', direct, {'flat': '#eadfbf', 'rail': 5, 'pin': 0, 'wood': 0.05, 'gloss': 1, 'm': 2})
# ---- banners for the lamp posts: cloth, the season, the sun gone a little into it
for i, (a, b, ic, col, ink) in enumerate((('Bernardo', 'TOWN CENTER', 'agave', '#2c5a5c', '#f0e2bd'), ('Farmers', 'MARKET', 'sprig', '#7c3b26', '#f3e3bf'), ('Art', 'ON THE GREEN', 'sun', '#b0772a', '#fbf0d6'), ('Summer', 'CONCERTS', 'moon', '#2f3f63', '#f0e2bd'))):
    def ban(u, f, a=a, b=b, ic=ic): icon(f, ic, 128, 150, 74); f.text(a, 128, 318, 98, 'script', 182); f.text(b, 128, 384, 28, 'marc', 190, 0.12); flourish(f, 128, 424, 150); f.line([(16, 16), (240, 16), (240, 496), (16, 496), (16, 16)], 2.4)
    sign('banner' + str(i), i * 256, 2048, 256, 512, 'square', col, ban, {'m': 1, 'rail': 0, 'pin': 0, 'flat': ink, 'wood': 0.25, 'age': 0.35})
# ---- what stands at the entrance: gold on a slab of dark stone let into the plaster (the wall is built)
def mon(u, f, a, b): u.text(a, 512, 104, 128, 'cinzel', 930, 0.06); u.text(b, 512, 206, 46, 'marc', 760, 0.2)
sign('mon:center', 1024, 2048, 1024, 256, 'square', '#1d2b26', lambda u, f: mon(u, f, 'BERNARDO', 'TOWN CENTER'), {'m': 1, 'rail': 0, 'pin': 0, 'wood': 0.1, 'bevel': 8, 'age': 0.5})
sign('mon:park', 1024, 2304, 1024, 256, 'square', '#25282b', lambda u, f: mon(u, f, 'BERNARDO', 'CORPORATE CENTER'), {'m': 1, 'rail': 0, 'pin': 0, 'wood': 0.1, 'bevel': 8, 'age': 0.5})

JOBS_BY = {j[0]: j for j in JOBS}
if '--letters' in sys.argv: # the gold as real shapes instead (ringletters.py); names that stand on a wall by themselves have a drawing of their own
    import ringletters; cast = lambda k: ((2.2, 5.0), 5.0, 0.3) if k[:4] == 'mon:' else ((1.7, 3.7), 2.2, 0.45) if k[0] == '=' else ((1.9,), 0, 0.6) # (steps in, how thick, how fine: a blade's are small)
    J = [(j[0], j[3], j[4], j[7], *cast(j[0])) for j in JOBS if (j[0][0] in '=m' or j[0][0].isupper()) and 'ink' not in (j[8] if len(j) > 8 else {})]
    one = lambda t, face, px=120: ('@' + t, 1024, 160, lambda u, f: u.text(t, 512, 80, px, face, 1000, 0.05), (2.0, 4.8), 4.5, 0.34)
    J += [one(t, 'play') for t in ('RANCHO BERNARDO', 'BERNARDO HEIGHTS', 'CARMEL MOUNTAIN', 'SABRE SPRINGS', 'SCRIPPS RANCH', '4S RANCH', 'CARMEL VALLEY', 'TIERRASANTA', 'SPORTSPARK', 'BUSINESS PARK', 'THE COMMONS', 'MERCADO', 'THE INN', 'MESA COLLEGE')] + [one(t, face) for t, _, _, _, _, face in BLADES if '=' + t not in JOBS_BY]
    ringletters.write(FONTS, F, J, ROOT); sys.exit()
with get_context('fork').Pool(4) as pool:
    for key, x, y, w, h, c, n, m, P in pool.imap(paint, range(len(JOBS))): C[y:y + h, x:x + w], N[y:y + h, x:x + w], M[y:y + h, x:x + w] = c, n, m; CELL[key] = {'r': [x, y, w, h], 'p': [[round(a / w, 4), round(1 - b / h, 4)] for a, b in P], 'c': int(JOBS_BY[key][6][1:], 16)}
out = lambda n: os.path.join(ROOT, 'assets/world/ringsigns_%s.webp' % n); to8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8); one = np.ones((H, W), np.float32)
SHEETS = [('c', Image.fromarray(to8(C)), 90), ('n', Image.fromarray(to8(np.dstack([N, one]))), 92), ('m', Image.fromarray(to8(np.dstack([one, M]))).resize((W // 2, H // 2), Image.BOX), 88)]
with ThreadPoolExecutor(3) as ex: list(ex.map(lambda q: q[1].save(out(q[0]), quality=q[2], method=4), SHEETS))
with open(os.path.join(ROOT, 'src/world/towns/ring/signdata.js'), 'w', newline='\n') as f:
    f.write('// Written by tools/world/towns/ringsigns.py: where each sign lies on assets/world/ringsigns_c.webp [x, y, w, h in its %d by %d dots], its outline (0..1 across and up) and the paint of its edge.\n' % (W, H)); f.write('export const SHEET = [%d, %d], SIGN = {\n' % (W, H) + ''.join('  %s: %s,\n' % (json.dumps(k), json.dumps(v, separators=(',', ':'))) for k, v in CELL.items()) + '};\n')
print({n: os.path.getsize(out(n)) // 1024 for n in 'cnm'}, 'kB,', len(CELL), 'signs')
if '--look' in sys.argv: # under a lamp from the upper left
    L = np.array([-0.5, 0.55, 0.67]); nx, ny = N[..., 0] * 2 - 1, N[..., 1] * 2 - 1; nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)); d = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1); h = L + np.array([0, 0, 1]); h /= np.linalg.norm(h); s = np.clip(nx * h[0] + ny * h[1] + nz * h[2], 0, 1) ** 30; Image.fromarray(to8((C ** 2.2 * (0.35 + 1.0 * d[..., None]) + s[..., None] * M[..., 1:2] * GOLD * 0.8 + s[..., None] * 0.04) ** (1 / 2.2))).save(sys.argv[sys.argv.index('--look') + 1])
