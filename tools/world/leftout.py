#!/usr/bin/env python3
"""The real buildings footprints.py left out of the core though nothing of ours stands there: big ones across a tile's edge, and those that only touch a street drawn wider than it is. Puts them on the end of
data/corefill.json (so no building before them changes its number) and their count in data/infill.json as "late", with what they are where the map says so. Run it once after footprints.py and infill.mjs.

    python leftout.py [--raw DIR] [--min 60] [--write]     lists what is missing and what of it can stand
"""
import sys, os, json, gzip, math
A = sys.argv[1:]; WRITE = '--write' in A; MIN = float(A[A.index('--min') + 1]) if '--min' in A else 60
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import footprints as F
from PIL import Image, ImageDraw
import numpy as np
# what the map calls them (OpenStreetMap): a point inside, kind and class of poway-data.js and bclass.json, storeys
KNOWN = [(-5931, 2719, 2, 'r', 1), (-5859, 2700, 2, 'r', 1), (-5655, 1249, 0, 'a', 2)]
X0, Z0, X1, Z1 = F.CORE; Q = 0.5; PAD = 400; W, H = int((X1 - X0) / Q) + 2 * PAD, int((Z1 - Z0) / Q) + 2 * PAD; to = lambda p: [((a - X0) / Q + PAD, (b - Z0) / Q + PAD) for a, b in p]
mean = lambda p: (sum(v[0] for v in p) / len(p), sum(v[1] for v in p) / len(p))
def inside(x, z, p):
    c = False
    for (a, b), (d, e) in zip(p, p[1:] + p[:1]):
        if (b > z) != (e > z) and x < (d - a) * (z - b) / (e - b) + a: c = not c
    return c
def clip(p, x0):  # what lies east of x0 (the county's own buildings stand on the other side of the core's edge)
    o = []
    for a, b in zip(p, p[1:] + p[:1]):
        if a[0] >= x0: o.append(a)
        if (a[0] >= x0) != (b[0] >= x0): t = (x0 - a[0]) / (b[0] - a[0]); o.append((x0, round(a[1] + (b[1] - a[1]) * t, 1)))
    return o
C = F.core_data(); fill = json.load(open(os.path.join(F.REPO, 'data/corefill.json'))); inf = json.load(open(os.path.join(F.REPO, 'data/infill.json'))); fill['b'] = fill['b'][:len(fill['b']) - inf.get('late', 0)]; inf['what'] = inf['what'][:len(inf['what']) - inf.get('lateWhat', 0)]
bi = Image.new('1', (W, H)); ri = Image.new('1', (W, H)); DB, DR = ImageDraw.Draw(bi), ImageDraw.Draw(ri)
for b in C['buildings']: DB.polygon(to(list(zip(b[2][0::2], b[2][1::2]))), fill=1)
for b in fill['b']: DB.polygon(to(list(zip(b[1::2], b[2::2]))), fill=1)
side = lambda t: 1.6 if t <= 1 else 3.0 if t <= 4 else 0.6
for r in C['roads']:
    if r and r[1] <= 6: DR.line(to(list(zip(r[3][0::2], r[3][1::2]))), fill=1, width=max(1, round((r[2] + 2 * side(r[1])) / Q)))
# the county's own, on both sides of the edge
for i in range(math.floor((X0 - 50) / F.TILE), math.floor((X1 + 50) / F.TILE) + 1):
    for j in range(math.floor((Z0 - 50) / F.TILE), math.floor((Z1 + 50) / F.TILE) + 1):
        for d, k in (('t', 2), ('f', 1)):
            f = os.path.join(F.OUT, d, f'{i}_{j}.json.gz')
            if os.path.exists(f):
                for b in json.load(gzip.open(f, 'rt')).get('b', []):
                    p = F.undelta(b[k], i * F.TILE, j * F.TILE)
                    if len(p) > 2 and not F.in_core(*mean(p)): DB.polygon(to(p), fill=1)
B, R = np.array(bi), np.array(ri); add = []; no = []
def look(p):
    g = to(p); a0, b0 = int(min(v[0] for v in g)) - 1, int(min(v[1] for v in g)) - 1; w, l = int(max(v[0] for v in g)) + 2 - a0, int(max(v[1] for v in g)) + 2 - b0
    m = Image.new('1', (w, l)); ImageDraw.Draw(m).polygon([(a - a0, c - b0) for a, c in g], fill=1); return np.array(m), a0, b0, w, l
for f in sorted(os.listdir(F.DIR)):
    if not (f.startswith('UnitedStates_') and f.endswith('.csv.gz')): continue
    for line in gzip.open(os.path.join(F.DIR, f), 'rt'):
        i = line.index('[[['); lo, la = map(float, line[i + 3:line.index(']', i)].split(',')); x, z = F.to_game(la, lo)
        if not (X0 - 150 < x < X1 + 150 and Z0 - 150 < z < Z1 + 150): continue
        h = float(line[line.index('"height": ') + 10:].split(',')[0].split('}')[0]); q = json.loads(line[i:line.rindex(']]]') + 3]); p = F.simplify([F.to_game(b, a) for a, b in q[0][:-1]])
        if len(p) < 3 or F.area(p) < MIN or not F.in_core(*mean(p)): continue
        if min(v[0] for v in p) < X0 - 6: p = clip(p, X0 - 6)
        m, a0, b0, w, l = look(p); n = m.sum() or 1; cb = B[b0:b0 + l, a0:a0 + w][m].sum() / n
        if cb > 0.14: continue
        best = None
        for r in (0, 2, 4, 6, 9, 12):
            for k in range(1 if r == 0 else 8):
                u, v = round(r * math.cos(k * math.pi / 4)), round(r * math.sin(k * math.pi / 4)); s = np.s_[b0 + v:b0 + v + l, a0 + u:a0 + u + w]; hit = R[s][m].sum() + B[s][m].sum()
                if best is None or hit < best[0]: best = (hit, u, v)
            if best[0] == 0: break
        hit, u, v = best; p = [(round(a + u * Q, 1), round(b + v * Q, 1)) for a, b in p]; row = (round(F.area(p)), [round(c) for c in mean(p)], 'h %.1f' % h, 'built on %.2f' % cb, 'on a street %.2f' % (hit / n), 'moved %.1f' % (Q * math.hypot(u, v)))
        if hit / n > 0.03: no.append(row); continue
        B[b0 + v:b0 + v + l, a0 + u:a0 + u + w] |= m; a = F.area(p); add.append((row, [max(2.6, h if h > 2.4 else 5.0 if a < 260 else 6.5)] + [c for q in p for c in q], p))
add.sort(key=lambda r: -r[0][0]); print('can stand:', len(add)); [print('  ', *r[0]) for r in add]; print('in a street:', len(no)); [print('  ', *r) for r in sorted(no, reverse=True)]
if WRITE:
    what = [[round(x * 10), round(z * 10), k, c, l] for x, z, k, c, l in KNOWN if any(inside(x, z, r[2]) for r in add)]
    fill['b'] += [[round(v, 1) for v in r[1]] for r in add]; inf['what'] += what; inf['late'] = len(add); inf['lateWhat'] = len(what)
    for n, d in (('corefill', fill), ('infill', inf)): json.dump(d, open(os.path.join(F.REPO, 'data', n + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print('written:', len(add), 'outlines,', len(what), 'known')
