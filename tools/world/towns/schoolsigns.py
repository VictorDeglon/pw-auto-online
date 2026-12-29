#!/usr/bin/env python3
"""What is printed, posted and hung up at the ring's schools: notices, room plaques, vinyl banners, letter boards with their slide-in letters, students' posters, sponsors, a map of the campus.
  python3 tools/world/towns/schoolsigns.py FONTS [--look OUT.jpg]     FONTS: as schoolart.py, with PermanentMarker-Regular and BarlowCondensed-SemiBold too (Apache 2.0, SIL OFL)
Writes assets/world/schoolsigns_c.webp (colour), _n.webp (slopes) and _m.webp (roughness in green, metal in blue), both half as large, and src/world/towns/ring/schoolsigndata.js (where each lies).
Every name, number and date is made up. Each has a height as well as a colour, and hangs outdoors: the sun has had the red, corners have lifted, dust lies on what stands out. A few seconds."""
import sys, os, re, math, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as G, zoom
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import schoolart as SA
from schoolart import ART, RL, unary_union
FONTS = sys.argv[1]; ROOT = SA.ROOT; W, H, SS = 2048, 2304, 2
F = {'way': 'BarlowCondensed-Bold', 'semi': 'BarlowCondensed-SemiBold', 'slab': 'AlfaSlabOne-Regular', 'anton': 'Anton-Regular', 'lil': 'LilitaOne-Regular', 'pen': 'PermanentMarker-Regular', 'grad': 'Graduate-Regular'}; had = {}
def font(k, px):
    q = (k, int(px)); had[q] = had.get(q) or ImageFont.truetype(os.path.join(FONTS, F[k] + '.ttf'), int(px)); return had[q]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); CELLS = []
class Sheet:
    def __init__(s, w, h, ground): s.w, s.h = w, h; s.im = Image.new('RGB', (w * SS, h * SS), rgb(ground)); s.d = ImageDraw.Draw(s.im); s.zi = Image.new('L', (w * SS, h * SS), 0); s.z = ImageDraw.Draw(s.zi)
    def rect(s, x0, y0, x1, y1, c, up=None, r=0):
        b = [x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1]
        if c: s.d.rounded_rectangle(b, r * SS, fill=rgb(c))
        if up is not None: s.z.rounded_rectangle(b, r * SS, fill=up)
    def poly(s, p, c, up=None): q = [(x * SS, y * SS) for x, y in p]; s.d.polygon(q, fill=rgb(c)); up is not None and s.z.polygon(q, fill=up)
    def ell(s, x, y, r, c, up=None, w=0): b = [(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS]; s.d.ellipse(b, fill=None if w else rgb(c), outline=rgb(c) if w else None, width=int(w * SS)); up is not None and s.z.ellipse(b, fill=up)
    def line(s, p, c, w): s.d.line([(x * SS, y * SS) for x, y in p], fill=rgb(c), width=int(w * SS), joint='curve')
    def text(s, t, x, y, px, face, c, wide=None, anchor='mm', up=None, turn=0, track=0):
        f = font(face, px * SS); L = lambda f: f.getlength(t) + track * px * SS * (len(t) - 1)
        if wide and L(f) > wide * SS: px *= wide * SS / L(f); f = font(face, px * SS)
        if track: # letter by letter
            X = x * SS - (L(f) / 2 if anchor[0] == 'm' else 0)
            for ch in t: s.d.text((X, y * SS), ch, font=f, fill=rgb(c), anchor='l' + anchor[1]); up is not None and s.z.text((X, y * SS), ch, font=f, fill=up, anchor='l' + anchor[1]); X += f.getlength(ch) + track * px * SS
            return
        if turn: q = Image.new('L', s.im.size, 0); ImageDraw.Draw(q).text((x * SS, y * SS), t, font=f, fill=255, anchor=anchor); q = q.rotate(turn, Image.BICUBIC, center=(x * SS, y * SS)); s.im.paste(Image.new('RGB', s.im.size, rgb(c)), (0, 0), q); return
        s.d.text((x * SS, y * SS), t, font=f, fill=rgb(c), anchor=anchor); up is not None and s.z.text((x * SS, y * SS), t, font=f, fill=up, anchor=anchor)
    def art(s, key, x, y, w=None, h=None, one=None, up=None):
        lay = ART[key]; x0, y0, x1, y1 = unary_union([g for _, g in lay]).bounds; k = min((w or 1e9) / (x1 - x0), (h or 1e9) / (y1 - y0)) * SS; ox, oy = x * SS - (x0 + x1) / 2 * k, y * SS - (y0 + y1) / 2 * k
        for c, g in lay:
            for p in RL.polys(g):
                X = [(ox + a * k, oy + b * k) for a, b in p.exterior.coords]; col = rgb(one or c)
                if not p.interiors: s.d.polygon(X, fill=col)
                else: m = Image.new('L', s.im.size, 0); e = ImageDraw.Draw(m); e.polygon(X, fill=255); [e.polygon([(ox + a * k, oy + b * k) for a, b in r.coords], fill=0) for r in p.interiors]; s.im.paste(Image.new('RGB', s.im.size, col), (0, 0), m)
def cell(key, w, h, ground, draw, rough=0.5, metal=0.0, age=1.0, deep=1.0, kind='board'): CELLS.append((key, w, h, ground, draw, rough, metal, age, deep, kind))
def noise(r, w, h, sx, sy): a = r.standard_normal((int(h / sy) + 3, int(w / sx) + 3)).astype(np.float32); z = zoom(a, (h / (a.shape[0] - 1), w / (a.shape[1] - 1)), order=1)[:h, :w]; z = np.pad(z, ((0, h - z.shape[0]), (0, w - z.shape[1])), 'edge'); return z / (z.std() + 1e-6)
def bolts(s, m=9, r=3.2, c='#8f938f'): [s.ell(x, y, r, c, 170) for x in (m, s.w - m) for y in (m, s.h - m)]

# ---- posted notices, on aluminium
BLUE, RED, GREEN, INK = '#1d4a86', '#b3261e', '#1f6b3a', '#1c1e20'
def visitor(s): s.rect(8, 8, s.w - 8, s.h - 8, '#f4f2ea', r=8); s.rect(8, 8, s.w - 8, 84, RED, r=8); s.rect(8, 60, s.w - 8, 84, RED); s.text('STOP', s.w / 2, 46, 62, 'way', '#ffffff', track=0.1); s.text('ALL VISITORS', s.w / 2, 122, 54, 'way', INK, s.w - 40); s.text('MUST CHECK IN AT THE OFFICE', s.w / 2, 170, 40, 'way', INK, s.w - 40); s.line([(30, 200), (s.w - 30, 200)], RED, 3); s.text('Enter on school business only. Have your ID with you.', s.w / 2, 222, 21, 'semi', INK, s.w - 44); s.text('School days 7:00 am to 4:00 pm', s.w / 2, 250, 24, 'semi', INK, s.w - 44); bolts(s)
def tobacco(s): s.rect(7, 7, s.w - 7, s.h - 7, '#f3f1ea', r=8); s.ell(s.w / 2, 112, 78, RED); s.ell(s.w / 2, 112, 62, '#f3f1ea'); s.rect(76, 104, 152, 122, INK); s.rect(156, 104, 166, 122, '#d0602a'); s.line([(172, 100), (178, 88), (170, 78)], INK, 5); s.poly([(77, 60), (89, 48), (180, 162), (168, 174)], RED); s.text('NO SMOKING', s.w / 2, 224, 46, 'way', INK, s.w - 34); s.text('NO VAPING', s.w / 2, 262, 46, 'way', INK, s.w - 34); s.text('Tobacco-free campus, day and night', s.w / 2, 294, 17, 'semi', INK, s.w - 30); bolts(s)
def rules(s):
    s.rect(7, 7, s.w - 7, s.h - 7, '#f3f1ea', r=8); s.rect(7, 7, s.w - 7, 72, BLUE, r=8); s.rect(7, 50, s.w - 7, 72, BLUE); s.text('SCHOOL GROUNDS', s.w / 2, 40, 40, 'way', '#ffffff', s.w - 40)
    for i, t in enumerate(('NO DOGS', 'NO SKATEBOARDS OR SCOOTERS', 'NO BICYCLES ON WALKS', 'NO GOLF', 'NO DRONES', 'NO GLASS')): y = 104 + i * 38; s.rect(24, y - 11, 46, y + 11, None); s.ell(34, y, 11, RED); s.ell(34, y, 7, '#f3f1ea'); s.line([(27, y - 7), (41, y + 7)], RED, 4); s.text(t, 58, y, 30, 'way', INK, s.w - 78, 'lm')
    s.text('Closed from dusk to dawn', s.w / 2, 338, 24, 'semi', INK); s.text('and on school days until 4 pm', s.w / 2, 361, 20, 'semi', INK); bolts(s)
def cameras(s): s.rect(6, 6, s.w - 6, s.h - 6, '#e8c33a', r=7); s.poly([(66, 66), (142, 44), (154, 82), (78, 104)], INK); s.poly([(152, 50), (178, 58), (176, 74), (158, 80)], INK); s.rect(92, 98, 104, 124, INK); s.rect(62, 112, 104, 124, INK); s.text('VIDEO CAMERAS', s.w / 2, 146, 34, 'way', INK, s.w - 30); s.text('IN USE ON THIS CAMPUS', s.w / 2, 171, 22, 'way', INK, s.w - 30); bolts(s, 8, 2.8)
def curb(top, big, small, col):
    def f(s): s.rect(7, 7, s.w - 7, s.h - 7, '#f4f2ea', r=10); s.d.rounded_rectangle([14 * SS, 14 * SS, (s.w - 14) * SS, (s.h - 14) * SS], 7 * SS, outline=rgb(col), width=5 * SS); s.text(top, s.w / 2, 62, 58, 'way', col, s.w - 52); [s.text(t, s.w / 2, 128 + i * 60, 60, 'way', col, s.w - 48) for i, t in enumerate(big)]; [s.text(t, s.w / 2, 278 + i * 34, 31, 'semi', col, s.w - 48) for i, t in enumerate(small)]; bolts(s, s.w / 2 if False else 14, 3)
    return f
cell('visitor', 384, 272, '#9ea29f', visitor); cell('tobacco', 256, 312, '#9ea29f', tobacco); cell('rules', 288, 384, '#9ea29f', rules); cell('cameras', 256, 192, '#9ea29f', cameras)
cell('dropoff', 256, 360, '#9ea29f', curb('STUDENT', ['DROP-OFF', 'ONLY'], ['7:15 - 8:30 AM', 'Stay in your car'], GREEN)); cell('bus', 256, 360, '#9ea29f', curb('SCHOOL BUS', ['LOADING', 'ONLY'], ['No parking at', 'any time'], RED))
# the state's way of telling the rooms apart: a triangle for the men's, a circle for the women's (cut out by the game)
def man(s, x, y, k, c, dress=False):
    s.ell(x, y - 38 * k, 11 * k, c, 150)
    if dress: s.poly([(x - 11 * k, y - 24 * k), (x + 11 * k, y - 24 * k), (x + 24 * k, y + 20 * k), (x - 24 * k, y + 20 * k)], c, 150); [s.rect(x + a * k - 5 * k, y + 18 * k, x + a * k + 5 * k, y + 50 * k, c, 150) for a in (-8, 8)]
    else: s.rect(x - 15 * k, y - 24 * k, x + 15 * k, y + 14 * k, c, 150, 5 * k); [s.rect(x + a * k - 6.4 * k, y + 8 * k, x + a * k + 6.4 * k, y + 50 * k, c, 150) for a in (-8, 8)]
    for q in (-1, 1): s.line([(x + q * (14 if dress else 18) * k, y - 20 * k), (x + q * (30 if dress else 21) * k, y + 12 * k)], c, 8 * k)
def chair(s, x, y, k, c): s.ell(x - 4 * k, y - 26 * k, 7 * k, c, 150); s.line([(x - 4 * k, y - 18 * k), (x - 2 * k, y + 2 * k), (x + 16 * k, y + 2 * k), (x + 24 * k, y + 22 * k), (x + 32 * k, y + 20 * k)], c, 7 * k); s.d.arc([(x - 24 * k) * SS, (y - 10 * k) * SS, (x + 18 * k) * SS, (y + 32 * k) * SS], 40, 270, fill=rgb(c), width=int(6 * k * SS))
def men(s): man(s, 96, 118, 0.95, '#f4f4f0'); chair(s, 140, 146, 0.55, '#f4f4f0'); s.text('BOYS', 96, 184, 15, 'way', '#f4f4f0')
def women(s): man(s, 82, 92, 1.0, '#f4f4f0', True); chair(s, 134, 108, 0.62, '#f4f4f0'); s.text('GIRLS', 96, 166, 20, 'way', '#f4f4f0')
cell('boys', 192, 192, '#22569a', men, 0.45); cell('girls', 192, 192, '#22569a', women, 0.45)
# room plaques: figures cut into a sandwich of two plastics, the dots under them; the game sets them side by side on a plate
for ch in '0123456789ABCDEFGHJKLMNPRSTUV': cell('#' + ch, 48, 72, '#eceae2', lambda s, ch=ch: (s.text(ch, 24, 34, 58, 'way', '#1d2b3d', up=200), [s.ell(18 + a * 6, 60 + b * 5, 1.6, '#d7d4ca', 230) for a in (0, 1) for b in (0, 1) if (ord(ch) >> (a * 2 + b)) & 1]), 0.4)
def pointing(col, title, rows, key):
    def f(s):
        s.rect(0, 0, s.w, 74, col); s.art(key, 44, 37, h=62); s.text(title, 84, 38, 38, 'way', '#f4f1e6', s.w - 100, 'lm', 130)
        for i, (a, t) in enumerate(rows):
            y = 104 + i * 50; s.line([(16, y + 25), (s.w - 16, y + 25)], '#c9c4b6', 1.6); X, k = 36, 13; p = [(0, -k), (k, 0), (k * .4, 0), (k * .4, k), (-k * .4, k), (-k * .4, 0), (-k, 0)]; t0 = {'u': 0, 'r': math.pi / 2, 'l': -math.pi / 2}[a]; s.poly([(X + x * math.cos(t0) - z * math.sin(t0), y + x * math.sin(t0) + z * math.cos(t0)) for x, z in p], col, 130); s.text(t, 66, y, 34, 'way', INK, s.w - 82, 'lm', 130)
    return f
cell('dir:high', 320, 384, '#efece2', pointing('#24507f', 'LOMAS VERDES HIGH', [('u', 'Office  A'), ('u', 'Library  C'), ('l', 'Science  D  E'), ('r', 'Theatre  F'), ('l', 'Student Union'), ('r', 'Gymnasium')], 'coyote')); cell('dir:middle', 320, 384, '#efece2', pointing('#2f6a62', 'GRANITE CREEK MIDDLE', [('u', 'Office  A'), ('r', 'Library  B'), ('l', 'Multipurpose Room'), ('r', 'Rooms 20 - 34'), ('l', 'Rooms 1 - 19'), ('u', 'Fields')], 'hawk'))

# ---- vinyl banners: brass eyes along the hem, cloth that has been out for months
def hem(s, c='#c9a24a'): s.d.rectangle([6 * SS, 6 * SS, (s.w - 6) * SS, (s.h - 6) * SS], outline=rgb('#d8d4c8'), width=SS); [(s.ell(x, y, 5, c, 220), s.ell(x, y, 2.4, '#2a2622', 0)) for x in np.linspace(14, s.w - 14, 6) for y in (13, s.h - 13)]
def ban(col, a, b, key=None, face='way', ink='#f6f2e4', left=True, sub='#f0c95c', band=None):
    def f(s):
        if band: s.poly([(0, s.h), (0, s.h * .74), (s.w, s.h * .9), (s.w, s.h)], band)
        m = s.h * 0.86 if key else 20; X = (m + s.w) / 2 if left else (s.w - m) / 2; w = s.w - m - 34
        if key: s.art(key, m / 2 + 12 if left else s.w - m / 2 - 12, s.h / 2, w=m - 22, h=s.h - 44)
        s.text(a, X, s.h * (0.42 if b else 0.5), s.h * 0.4, face, ink, w); b and s.text(b, X, s.h * 0.74, s.h * 0.17, 'way', sub, w, track=0.03); hem(s)
    return f
BAN = [('enroll', '#3b6d9a', 'NOW ENROLLING', 'TK THROUGH FIFTH GRADE', 'quail', 'lil'), ('champs', '#14263f', 'LEAGUE CHAMPIONS', 'GIRLS WATER POLO  2019  2022  2024', 'coyote', 'slab'), ('kind', '#8c3a2e', 'KINDNESS MATTERS', 'BE A BUCKET FILLER TODAY', 'fox', 'lil'), ('concert', '#1f1d2a', 'WINTER CONCERT', 'THURSDAY 6:30 PM  FREE', None, 'grad'), ('pride', '#24507f', 'COYOTE PRIDE', 'RESPECT  EFFORT  HONOR', 'coyote', 'slab'), ('soar', '#2f6a62', 'HAWKS SOAR', 'SAFE  ORGANIZED  AWARE  RESPECTFUL', 'hawk', 'anton'), ('book', '#e0b03a', 'BOOK FAIR', 'IN THE LIBRARY ALL WEEK', None, 'lil'), ('food', '#566a48', 'FOOD DRIVE', 'FILL THE BARREL BY FRIDAY', 'owl', 'lil'), ('bobcat', '#7b4a2d', 'BOBCATS READ', '20 MINUTES EVERY NIGHT', 'bobcat', 'lil'), ('run', '#31577f', 'JOG-A-THON', 'THANK YOU SPONSORS', 'roadrunner', 'lil')]
for k, c, a, b, key, face in BAN: cell('ban:' + k, 512, 192, c, ban(c, a, b, key, face, '#1f1d1a' if k == 'book' else '#f6f2e4', sub='#8c2a1e' if k == 'book' else '#f0c95c', band=None if k in ('book', 'concert') else '#%02x%02x%02x' % tuple(int(v * .72) for v in rgb(c))), 0.42, 0, 1.3, 0.6, 'cloth')
def pole(col, key, word, foot):
    def f(s): s.poly([(0, s.h), (0, s.h * .70), (s.w, s.h * .62), (s.w, s.h)], '#%02x%02x%02x' % tuple(int(v * .7) for v in rgb(col))); s.art(key, s.w / 2, s.h * .30, w=s.w - 26, h=s.h * .42); s.text(word, s.w / 2, s.h * .74, 50, 'way', '#f6f2e4', s.w - 18); s.text(foot, s.w / 2, s.h * .86, 21, 'way', '#f0c95c', s.w - 24, track=0.06)
    return f
for k, c, a, w_, f_ in (('high', '#24507f', 'coyote', 'COYOTES', 'LOMAS VERDES'), ('high2', '#d2a53a', 'paw', 'ONE PACK', 'CLASS OF 2027'), ('middle', '#2f6a62', 'hawk', 'HAWKS', 'GRANITE CREEK')): cell('pole:' + k, 160, 384, c, pole(c, a, w_, f_), 0.5, 0, 1.2, 0.6, 'cloth')

# ---- the letter boards at the gates: black letters pushed into tracks behind a clear cover, not all of one set
def tracks(lines):
    def f(s):
        n = 3; b = s.h / n
        for i in range(n): y = (i + 1) * b - 9; s.rect(0, y, s.w, y + 4, '#cfcabb', 190); s.rect(0, i * b + 5, s.w, i * b + 8, '#d6d1c3', 160)
        r = np.random.default_rng(zlib.crc32(''.join(lines).encode()))
        for i, t in enumerate(lines):
            px = b * 0.92; f_ = font('way', px * SS); L = [f_.getlength(c) / SS + 6 for c in t]; k = min(1, (s.w - 40) / sum(L)); x = (s.w - sum(L) * k) / 2 + r.normal() * 8
            for c, l in zip(t, L):
                if c != ' ': g = font('way', px * SS * (k if k < 1 else 1)); s.rect(x, i * b + 8, x + l * k - 1, (i + 1) * b - 9, '#e9e5d8' if r.random() < .3 else '#ece8dc', 60); s.text(c, x + l * k / 2, (i + .5) * b + r.normal() * .8, px * (k if k < 1 else 1), 'way', '#a8281e' if r.random() < .05 else '#1b1a18', up=150)
                x += l * k
    return f
for k, l in (('high', ('WINTER BREAK', 'DEC 21 - JAN 8', 'GO COYOTES')), ('middle', ('HAPPY HOLIDAYS', 'SCHOOL RESUMES', 'MONDAY JAN 11')), ('fox', ('THANK YOU PTA', 'NO SCHOOL', 'DEC 21 - JAN 8')), ('quail', ('COAT DRIVE', 'BRING ONE', 'TAKE ONE')), ('owl', ('READ A BOOK', 'OVER BREAK', 'SEE YOU JAN 11')), ('bobcat', ('SCIENCE NIGHT', 'JAN 14  6 PM', 'ALL WELCOME')), ('run', ('LOST AND FOUND', 'IS OVERFLOWING', 'PLEASE LOOK'))): cell('say:' + k, 512, 216, '#ebe7da', tracks(l), 0.3, 0, 0.8, 1.0)

# ---- what students make: paint on butcher paper, tape at the corners
def poster(paper, inks, lines, key=None):
    def f(s):
        r = np.random.default_rng(zlib.crc32(lines[0].encode()))
        if key: s.art(key, s.w / 2, s.h * .7, w=s.w * .5, h=s.h * .42, one=inks[1])
        for i, t in enumerate(lines): s.text(t, s.w / 2 + r.normal() * 4, 34 + i * 44, 44 if i < 2 else 30, 'pen', inks[i % len(inks)], s.w - 20, turn=r.normal() * 3 + .1)
        for x, y in ((12, 10), (s.w - 12, 10), (12, s.h - 10), (s.w - 12, s.h - 10)): s.rect(x - 14, y - 7, x + 14, y + 7, '#d9cfa8', 90)
    return f
for k, p, i, l, a in (('go', '#2f64a0', ('#f6f2e4', '#f0c95c'), ('BEAT', 'RIDGEVIEW', 'friday 7 pm'), 'paw'), ('asb', '#e9d9b0', ('#7a2f7f', '#1f6b3a'), ('ASB', 'ELECTIONS', 'vote at lunch'), None), ('dance', '#1f1d1a', ('#e86aa0', '#7fd0c8'), ('WINTER', 'FORMAL', '$35 presale'), None), ('club', '#f1efe6', ('#b3261e', '#1d4a86'), ('ROBOTICS', 'CLUB', 'rm 14 wed'), None), ('can', '#d98a3a', ('#1c1e20', '#f6f2e4'), ('CANS FOR', 'CAUSES', 'bring 5'), None), ('play', '#7c1f28', ('#f0c95c', '#f6f2e4'), ('AUDITIONS', 'TODAY', 'theatre 3:15'), None)): cell('post:' + k, 160, 208, p, poster(p, i, l, a), 0.85, 0, 1.0, 0.7, 'paper')

# ---- who pays for the scoreboard
for i, (c, a, b, ink) in enumerate((('#7c1f18', "ROSSI'S PIZZA", 'SLICES AFTER EVERY GAME', '#f6e6c4'), ('#f0ece0', 'MESA RIDGE DENTAL', 'BRACES FOR COYOTES', '#1d4a86'), ('#1f3a2c', 'PALOMA NURSERY', 'WE GROW HERE', '#e9dfb8'), ('#e0a92e', 'HIGH DESERT TIRE', 'TEN TREADS TO TRUST', '#1c1b19'), ('#1c1b19', 'TIN CUP RAMEN', 'STUDENT BOWL $8', '#e8573a'), ('#24507f', 'BERNARDO BOOSTERS', 'THANK YOU, PARENTS', '#f6f2e4'))): cell(f'ad:{i}', 320, 144, c, (lambda a, b, ink: lambda s: (s.text(a, s.w / 2, 60, 62, ('slab', 'way', 'grad')[len(a) % 3], ink, s.w - 36), s.text(b, s.w / 2, 110, 26, 'way', ink, s.w - 60, track=0.04), bolts(s, 8, 2.6)))(a, b, ink), 0.45)

# ---- the campus from above, for the board by the office: the buildings the game stands up (schooldata.js)
LETTER = {}
def plan(s):
    t = open(os.path.join(ROOT, 'src/world/towns/ring/schooldata.js')).read(); q = [(int(a), [float(v) for v in f.split(',')]) for a, f in re.findall(r'\[(\d+),\s*[\d.]+,\s*\[([-\d.,\s]+)\]', t)]
    s.rect(0, 0, s.w, 58, '#24507f'); s.art('coyote', 34, 29, h=52); s.text('LOMAS VERDES HIGH SCHOOL', 66, 30, 36, 'way', '#f4f1e6', s.w - 90, 'lm'); s.rect(10, 68, s.w - 10, s.h - 10, '#dfe3d2'); P = [(i, [(f[j], f[j + 1]) for j in range(0, len(f), 2)]) for i, f in q]; P = [(i, p) for i, p in P if -3070 < p[0][0] < -2700 and -4030 < p[0][1] < -3700 and i not in (2907,)]; k = min((s.w - 60) / 340, (s.h - 110) / 230); X = lambda x: 24 + (x + 3062) * k; Z = lambda z: 78 + (z + 4020) * k
    s.d.ellipse([X(-2990) * SS, Z(-3800) * SS, X(-2850) * SS, Z(-3752) * SS], outline=rgb('#b05a3c'), width=5 * SS); s.d.ellipse([X(-2982) * SS, Z(-3794) * SS, X(-2858) * SS, Z(-3758) * SS], fill=rgb('#7d9a5c')); n = 0
    for i, p in sorted(P, key=lambda v: v[1][0]):
        w = i in (412, 4293, 4294, 4295, 4296, 4297, 4298); s.poly([(X(x), Z(z)) for x, z in p], '#b9bfae' if w else {2950: '#d2a53a', 2964: '#d2a53a', 2918: '#b3261e'}.get(i, '#3f6d9c'))
        if not w: t = {2918: 'A', 2950: 'GYM', 2964: 'SU'}.get(i, 'BCDEFGHJKLMNPRSTUV'[n % 18]); LETTER[i] = t; s.text(t, sum(X(x) for x, _ in p) / len(p), sum(Z(z) for _, z in p) / len(p), 17, 'way', '#ffffff'); n += i not in (2918, 2950, 2964)
    s.ell(X(-2966), Z(-3984), 6, '#b3261e'); s.text('YOU ARE HERE', X(-2966) + 12, Z(-4016), 17, 'way', '#b3261e', anchor='lm')
cell('map', 512, 384, '#f1eee4', plan, 0.35)

def pack():
    rows, at = [], {}
    for c in sorted(CELLS, key=lambda c: (-c[2], -c[1])):
        w, h = c[1] + 4, c[2] + 4; R = next((r for r in rows if r[2] >= h and r[2] <= h * 1.55 and r[0] + w <= W), None)
        if R is None: R = [0, rows[-1][1] + rows[-1][2] if rows else 0, h]; rows.append(R)
        at[c[0]] = (R[0] + 2, R[1] + 2); R[0] += w
    end = rows[-1][1] + rows[-1][2]; assert end <= H, f'the sheet is full: {end}'; print('rows to', end); return at
def make(c):
    key, w, h, ground, draw, rough, metal, age, deep, kind = c; r = np.random.default_rng(zlib.crc32(key.encode())); s = Sheet(w, h, ground); draw(s); a = np.asarray(s.im.resize((w, h), Image.LANCZOS), np.float32) / 255; z = np.asarray(s.zi.resize((w, h), Image.LANCZOS), np.float32) / 255 * 3.0; v = np.linspace(0, 1, h)[:, None]
    if kind == 'cloth': z = z + 1.4 * noise(r, w, h, 60, 26) + 1.1 * np.sin(np.linspace(0, 1, w)[None] * 5 * 2 * np.pi) * np.exp(-v * 9) + 0.10 * noise(r, w, h, 1.5, 1.5) # pulled at each eye
    elif kind == 'paper': z = z + 0.9 * noise(r, w, h, 22, 30) + 0.5 * noise(r, w, h, 7, 9)
    else: e = np.minimum(np.minimum(np.arange(w)[None], np.arange(w)[::-1][None]), np.minimum(np.arange(h)[:, None], np.arange(h)[::-1][:, None])); z = z + 1.6 * np.clip(e / 3.0, 0, 1) + 0.05 * noise(r, w, h, 2, 2)
    lum = a.mean(2, keepdims=True); f = np.clip(0.10 + 0.05 * noise(r, w, h, 90, 60) + 0.05 * (1 - v), 0, 0.3)[..., None] * age; red = np.clip(a[..., :1] - a[..., 1:].max(2, keepdims=True), 0, 1); a = a + (lum * 0.8 + 0.16 - a) * f * (1 + 1.6 * red) # the sun takes the red first
    run = np.clip(noise(r, w, 3, 5, 3)[:1] * 0.6 - 0.35, 0, 1) * np.exp(-v * 1.5) * (0.5 + 0.5 * np.clip(noise(r, w, h, 12, 60), 0, 1)); sl = np.gradient(G(z, 0.9), axis=0); dust = np.clip(sl * 0.4, 0, 0.35) + 0.16 * np.clip((v - 0.86) / 0.14, 0, 1) * np.clip(0.6 + 0.4 * noise(r, w, h, 20, 9), 0, 1); a = a * (1 - 0.2 * age * run[..., None]) ; a = a * (1 - dust[..., None] * age) + np.array([0.70, 0.62, 0.50]) * dust[..., None] * age * 0.9; a *= 1 + 0.02 * noise(r, w, h, 3, 3)[..., None]
    zz = G(z, 0.55); gy, gx = np.gradient(zz); k = 0.42 * deep; nx, ny = -gx * k, gy * k; q = np.sqrt(nx * nx + ny * ny + 1); ro = np.clip(rough + 0.12 * dust * 3 + 0.05 * noise(r, w, h, 14, 14), 0.1, 1); return np.clip(a, 0, 1), np.dstack([nx / q * .5 + .5, ny / q * .5 + .5]), np.dstack([ro, np.full((h, w), metal)])
if __name__ == '__main__':
    at = pack(); C = np.full((H, W, 3), 0.6, np.float32); N = np.full((H, W, 2), 0.5, np.float32); M = np.zeros((H, W, 2), np.float32); M[..., 0] = 0.6
    for c in CELLS:
        a, n, m = make(c); x, y = at[c[0]]; h, w = a.shape[:2]
        for D, q in ((C, a), (N, n), (M, m)): D[y - 2:y + h + 2, x - 2:x + w + 2] = np.pad(q, ((2, 2), (2, 2), (0, 0)), 'edge')
    I = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); out = lambda k: os.path.join(ROOT, f'assets/world/schoolsigns_{k}.webp'); half = lambda im: im.resize((W // 2, H // 2), Image.LANCZOS); nz = np.sqrt(np.clip(1 - (N[..., 0] * 2 - 1) ** 2 - (N[..., 1] * 2 - 1) ** 2, 0, 1)) * .5 + .5
    I(C).save(out('c'), quality=86, method=5); half(I(np.dstack([N, nz]))).save(out('n'), quality=90, method=5); half(I(np.dstack([np.ones((H, W)), M]))).save(out('m'), quality=72, method=5); letters = ', '.join(f'{k}: {v!r}' for k, v in LETTER.items()); cells = ', '.join(f'{k!r}: [{at[k][0]}, {at[k][1]}, {w}, {h}]' for k, w, h, *_ in CELLS)
    with open(os.path.join(ROOT, 'src/world/towns/ring/schoolsigndata.js'), 'w', newline='\n') as q: q.write(f'// Written by tools/world/towns/schoolsigns.py: where each notice, banner and board lies on assets/world/schoolsigns_*.webp [x, y, width, height], y down.\nexport const SIZE = [{W}, {H}], CELL = {{ {cells} }}, LETTER = {{ {letters} }}; // LETTER: what each building of the high school is called on its map\n')
    print(len(CELLS), 'on the sheet;', ', '.join(f'{k} {os.path.getsize(out(k)) // 1024} KB' for k in 'cnm'))
    if '--look' in sys.argv: L = np.array([-.5, .6, .62]); L /= np.linalg.norm(L); d = np.clip((N[..., 0] * 2 - 1) * L[0] + (N[..., 1] * 2 - 1) * L[1] + (nz * 2 - 1) * L[2], 0, 1)[..., None]; I(C * (.35 + 1.05 * d)).resize((W * 3 // 4, H * 3 // 4), Image.LANCZOS).save(sys.argv[sys.argv.index('--look') + 1], quality=88)
