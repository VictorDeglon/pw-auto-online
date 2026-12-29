#!/usr/bin/env python3
"""The rest of the parking lots the map does not have: wherever the map draws the drives of a car park and no lot round them, the lot is
traced on the game's own aerial picture. (ringlots.py did the ones beside the ring's own halls and offices, from sharper pictures.)
Writes src/world/towns/ring/lots2.js.

  node --no-warnings tools/world/towns/ringphoto.mjs -5700 -6720 -2000 3300 w.raw
  python3 -I tools/world/towns/ringaisles.py w.raw -5700 -6720 -2000 3300 [--show DIR x,z,half ...]

Grey by a vote of what lies within 4 m, within 12 m of a drive, minus footprints, streets and the lots there are; each piece turned the
way most of its drives run, read off in cells of 2.75 m (a stall's width), its outline followed and squared.
"""
import json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lotshape import box, label, outline, square, area, inside
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); X0, Z0, X1, Z1 = map(int, sys.argv[2:6]); W, H = X1 - X0, Z1 - Z0
PIC = np.memmap(sys.argv[1], np.uint8, 'r', shape=(H, W, 3)); T, EDGE, C = 900, 90, 2.75
D = json.loads((lambda t: t[t.index('{'):t.rindex('}') + 1])(open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read())); first = lambda q: next(v for v in q if isinstance(v, list))
s = open(os.path.join(ROOT, 'src/world/towns/ring/lots.js'), encoding='utf8').read(); i = s.index('LOTS = ') + 7; HAVE = [q[1] for q in D['areas'] if q[0] == 2] + json.loads(s[i:s.index(';', i)])
def deltas(f):  # (data/infill.json: tenths of a metre, each point from the last)
    o = list(f)
    for i in range(2, len(o)): o[i] += o[i - 2]
    return [v / 10 for v in o]
NEW = [deltas(a[1]) for a in json.load(open(os.path.join(ROOT, 'data/infill.json')))['areas']]; HAVE += NEW; HOUSES = [b[1:] for b in json.load(open(os.path.join(ROOT, 'data/corefill.json')))['b']]
def held(f, x0, z0, m): return not (max(f[::2]) < x0 - 40 or min(f[::2]) > x0 + m + 40 or max(f[1::2]) < z0 - 40 or min(f[1::2]) > z0 + m + 40)
lots = []
for tz in range(Z0, Z1, T):
    for tx in range(X0, X1, T):
        x0, z0 = max(X0, tx - EDGE), max(Z0, tz - EDGE); x1, z1 = min(X1, tx + T + EDGE), min(Z1, tz + T + EDGE); w, h = x1 - x0, z1 - z0; m = max(w, h)
        P = lambda f: [(f[i] - x0, f[i + 1] - z0) for i in range(0, len(f), 2)]; drives = [first(q) for q in D['roads'] if q[1] == 6 and held(first(q), x0, z0, m)]
        if not drives: continue
        im = PIC[z0 - Z0:z1 - Z0, x0 - X0:x1 - X0].astype(np.float64); r, g, b = im[..., 0], im[..., 1], im[..., 2]; lum = im.mean(2); sat = im.max(2) - im.min(2); green = g - (r + b) / 2; dry = b - r
        grey = (lum > 56) & (lum < 134) & (green < 8.4) & (dry > -11) & (sat < 28); green_ = (green > 9.6) & (lum < 150); dirt = (dry < -18) & (lum < 160)
        vote = box(grey, 4) + 0.5 * box(~grey & ~green_ & ~dirt, 4); mask = (vote > 0.54) & (box(green_ | dirt, 3) < 0.44)
        ban = Image.new('1', (w, h)); dr = ImageDraw.Draw(ban); near = Image.new('1', (w, h)); dn = ImageDraw.Draw(near); road = Image.new('1', (w, h)); rr = ImageDraw.Draw(road)
        for q in D['buildings']:
            if held(q[2], x0, z0, m): dr.polygon(P(q[2]), fill=1); dr.line(P(q[2]) + P(q[2])[:1], fill=1, width=4)
        for f in HOUSES:
            if held(f, x0, z0, m): dr.polygon(P(f), fill=1); dr.line(P(f) + P(f)[:1], fill=1, width=7)
        for q in D['roads']:
            f = first(q)
            if q[1] <= 5 and held(f, x0, z0, m): dr.line(P(f), fill=1, width=int(q[2] + 7), joint='curve'); rr.line(P(f), fill=1, width=int(q[2] + 2))
        for f in HAVE:
            if held(f, x0, z0, m): dr.polygon(P(f), fill=1); dr.line(P(f) + P(f)[:1], fill=1, width=9)
        mid = Image.new('1', (w, h)); dm = ImageDraw.Draw(mid)
        for f in drives: dn.line(P(f), fill=1, width=24, joint='curve'); dm.line(P(f), fill=1, width=1)
        mask |= (box(np.asarray(mid), 20) > 0.043) & (vote > 0.27) & (box(green_ | dirt, 3) < 0.72)  # (between two drives or more, trees and dark new asphalt are still the car park)
        mask &= ~np.asarray(ban) & np.asarray(near); lab = label(mask); ids, cnt = np.unique(lab, return_counts=True)
        for i, c in zip(ids, cnt):
            if i == 0 or c < 300: continue
            ys, xs = np.nonzero(lab == i); turn = np.zeros(90); laid = 0
            for f in drives:
                for k in range(0, len(f) - 2, 2):
                    ax, az, bx, bz = f[k] - x0, f[k + 1] - z0, f[k + 2] - x0, f[k + 3] - z0; L = math.hypot(bx - ax, bz - az); mx, mz = int((ax + bx) / 2), int((az + bz) / 2)
                    if L < 1 or not (0 <= mx < w and 0 <= mz < h) or lab[mz, mx] != i: continue
                    laid += L; turn[int(math.degrees(math.atan2(bz - az, bx - ax)) % 90)] += L
            if laid < 14: continue
            t2 = sum(np.roll(turn, k) for k in (-2, -1, 0, 1, 2)); k0 = int(t2.argmax()); near5 = [(k0 + k) % 90 for k in (-2, -1, 0, 1, 2)]; a = math.radians(k0 + 0.5 + sum(turn[q] * k for q, k in zip(near5, (-2, -1, 0, 1, 2))) / max(1e-6, sum(turn[q] for q in near5)))
            ca, sa = math.cos(a), math.sin(a); u, v = xs * ca + ys * sa, -xs * sa + ys * ca; u0, v0 = u.min() - C, v.min() - C; GW, GH = int((u.max() - u0) / C) + 3, int((v.max() - v0) / C) + 3
            n = np.zeros((GH, GW)); np.add.at(n, (((v - v0) / C).astype(int), ((u - u0) / C).astype(int)), 1); q = n > C * C * 0.5
            for _ in range(2): k = np.pad(q, 1); q = q | (k[1:-1, :-2] & k[1:-1, 2:]) | (k[:-2, 1:-1] & k[2:, 1:-1])
            k = np.pad(q, 2); three = np.ones((GH + 2, GW + 2), bool)  # what is not three cells wide (a drive between two garages) is no car park
            for dy in range(3):
                for dx in range(3): three &= k[dy:dy + GH + 2, dx:dx + GW + 2]
            op = np.zeros((GH + 4, GW + 4), bool)
            for dy in range(3):
                for dx in range(3): op[dy:dy + GH + 2, dx:dx + GW + 2] |= three
            q = op[2:-2, 2:-2]; L2 = label(q)
            for t in np.unique(L2):
                if t == 0 or (L2 == t).sum() * C * C < 340: continue
                f = square(max(outline(L2 == t), key=area), 3.9)
                if len(f) < 4 or area(f) * C * C < 320: continue
                k = len(f); sg = 1 if sum(f[i][0] * f[(i + 1) % k][1] - f[(i + 1) % k][0] * f[i][1] for i in range(k)) > 0 else -1; IN = 1.5 / C
                nm = [(np.sign((f[(i + 1) % k][1] - f[i][1]) * sg), np.sign(-(f[(i + 1) % k][0] - f[i][0]) * sg)) for i in range(k)]; f = [(f[i][0] - IN * (nm[i][0] + nm[i - 1][0]), f[i][1] - IN * (nm[i][1] + nm[i - 1][1])) for i in range(k)]
                f = [((u0 + p[0] * C) * ca - (v0 + p[1] * C) * sa + x0, (u0 + p[0] * C) * sa + (v0 + p[1] * C) * ca + z0) for p in f]; cx, cz = sum(p[0] for p in f) / k, sum(p[1] for p in f) / k
                if not (tx <= cx < tx + T and tz <= cz < tz + T): continue
                chk = Image.new('1', (w, h)); ImageDraw.Draw(chk).polygon([(a - x0, c - z0) for a, c in f], fill=1); c1 = np.asarray(chk); tot = c1.sum()
                if not tot or (c1 & np.asarray(road)).sum() > 0.05 * tot or (c1 & np.asarray(ban)).sum() > 0.16 * tot or (c1 & mask).sum() < 0.6 * tot: continue
                lots.append([round(float(v), 1) for p in f for v in p])
open(os.path.join(ROOT, 'src/world/towns/ring/lots2.js'), 'w', newline='\n').write('// made by tools/world/towns/ringaisles.py from the game\'s own aerial picture (USGS NAIP, public domain): the car parks whose drives the map has and whose paving it lacks, each [x, z, x, z, ...]\nexport const LOTS2 = ' + json.dumps(lots, separators=(',', ':')) + ';\n')
print(len(lots), 'lots,', round(sum(area(list(zip(f[::2], f[1::2]))) for f in lots) / 1e4, 1), 'hectares,', sum(len(f) // 2 for f in lots), 'corners')
if '--show' in sys.argv:
    k = sys.argv.index('--show'); out = sys.argv[k + 1]
    for v in sys.argv[k + 2:]:
        cx, cz, R = map(float, v.split(',')); x0, z0 = int(cx - R), int(cz - R); n = int(2 * R); i = Image.fromarray(np.asarray(PIC[z0 - Z0:z0 - Z0 + n, x0 - X0:x0 - X0 + n])).resize((1000, 1000), 3); d = ImageDraw.Draw(i, 'RGBA'); q = 1000 / n; P = lambda f: [((f[i] - x0) * q, (f[i + 1] - z0) * q) for i in range(0, len(f), 2)]
        for f in HAVE: d.polygon(P(f), fill=(0, 120, 255, 70))
        for f in lots: d.polygon(P(f), fill=(0, 255, 120, 80), outline=(0, 255, 120, 255))
        for r in D['roads']: d.line(P(first(r)), fill=(255, 230, 0, 200), width=1 if r[1] == 6 else 3)
        for b in D['buildings']: d.line(P(b[2]) + P(b[2])[:1], fill=(255, 40, 40, 220), width=2)
        i.save(os.path.join(out, 'ais_%d_%d.jpg' % (cx, cz)), quality=86)
