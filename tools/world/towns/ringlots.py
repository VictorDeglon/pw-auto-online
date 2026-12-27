#!/usr/bin/env python3
"""Parking lots the map does not have, traced from the air: what is grey, flat and neither a roof nor a street round the ring's own
buildings, squared up to the building it serves. Writes src/world/towns/ring/lots.js, which the game's own lot builder
(src/world/parking.js) paves, stripes, plants and fills.

  python3 -I tools/world/towns/ringlots.py DIR        DIR: USGS NAIP pictures (public domain), NAME.jpg, with NAME,x,z,width in DIR/index.txt

A lot is a mask at 1 m: colour close to grey and in asphalt's range, by a vote of what lies within 4 m (cars, paint and tree shadows are
outvoted), minus footprints, streets and truck courts. Each piece is then turned to its nearest building's walls, read off in cells of
2.75 m (a stall's width), and its outline followed; cells that stand alone go, notches a single stall wide are filled.
"""
import json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); DIR = sys.argv[1]; SHOW = '--show' in sys.argv
D = json.loads((lambda t: t[t.index('{'):t.rindex('}') + 1])(open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read()))
src = open(os.path.join(ROOT, 'src/world/towns/ring/sites.js'), encoding='utf8').read(); SITES = json.loads(re.sub(r',(\s*[\]}])', r'\1', re.sub(r'(?m)^\s*\'?([\w-]+)\'?:', r'"\1":', src[src.index('SITES = ') + 8:src.index(';\n', src.index('SITES = '))])))
OWN = {s[0]: s for k in ('park', 'rb-offices') for s in SITES[k]}
if os.path.exists(os.path.join(ROOT, 'src/world/towns/ring/sites3.js')):  # the shopping centres whose car parks the map lacks
    src = open(os.path.join(ROOT, 'src/world/towns/ring/sites3.js'), encoding='utf8').read(); MORE = json.loads(re.sub(r',(\s*[\]}])', r'\1', re.sub(r'(?m)^\s*\'?([\w-]+)\'?:', r'"\1":', src[src.index('SITES = ') + 8:src.index(';\n', src.index('SITES = '))]))); OWN.update({s[0]: s for k in ('rb-town', 'rb-court', 'rb-east') for s in MORE.get(k, ())})
def box(a, r):  # mean over (2r+1) squares, edges held
    p = np.pad(a.astype(np.float64), r + 1, mode='edge'); c = p.cumsum(0).cumsum(1); k = 2 * r + 1; n = a.shape
    return (c[k:k + n[0], k:k + n[1]] - c[:n[0], k:k + n[1]] - c[k:k + n[0], :n[1]] + c[:n[0], :n[1]]) / (k * k)
def label(m):  # pieces of a mask, by rows and a union-find
    H, W = m.shape; L = np.zeros((H, W), np.int32); par = [0]
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    prev = []
    for y in range(H):
        row = np.flatnonzero(np.diff(np.concatenate(([0], m[y].astype(np.int8), [0])))); cur = []
        for a, b in zip(row[::2], row[1::2]):
            ids = [f(q[2]) for q in prev if q[0] < b and q[1] > a]; t = min(ids) if ids else len(par)
            if not ids: par.append(t)
            for i in ids: par[i] = t
            cur.append((a, b, t)); L[y, a:b] = t
        prev = cur
    root = np.array([f(i) for i in range(len(par))]); return root[L]
def outline(g):  # the borders of the filled cells of a grid, as loops of corner points; inside on the left
    H, W = g.shape; nxt = {}
    F = lambda j, i: 0 <= j < H and 0 <= i < W and g[j, i]
    for j, i in zip(*np.nonzero(g)):
        if not F(j - 1, i): nxt.setdefault((i, j), []).append((i + 1, j))
        if not F(j, i + 1): nxt.setdefault((i + 1, j), []).append((i + 1, j + 1))
        if not F(j + 1, i): nxt.setdefault((i + 1, j + 1), []).append((i, j + 1))
        if not F(j, i - 1): nxt.setdefault((i, j + 1), []).append((i, j))
    out = []
    while nxt:
        s = next(iter(nxt)); p = [s]; q = s; d = None
        while True:
            c = nxt[q]; k = 0
            if len(c) > 1 and d: k = min(range(len(c)), key=lambda a: (d[0] * (c[a][1] - q[1]) - d[1] * (c[a][0] - q[0])) * -1)
            n = c.pop(k)
            if not c: del nxt[q]
            d = (n[0] - q[0], n[1] - q[1]); q = n
            if q == s: break
            p.append(q)
        out.append([p[i] for i in range(len(p)) if (p[i][0] - p[i - 1][0]) * (p[(i + 1) % len(p)][1] - p[i][1]) != (p[i][1] - p[i - 1][1]) * (p[(i + 1) % len(p)][0] - p[i][0])])
    return out
def square(f, least):  # f: corners with only right angles, in cells. The shortest side goes, its neighbours drawn onto one line, till none is shorter than least
    f = [list(p) for p in f]
    while len(f) > 4:
        n = len(f); L = [abs(f[i][0] - f[(i + 1) % n][0]) + abs(f[i][1] - f[(i + 1) % n][1]) for i in range(n)]; i = min(range(n), key=lambda k: L[k])
        if L[i] >= least: break
        a, b, c, d = (i - 1) % n, i, (i + 1) % n, (i + 2) % n; k = 0 if f[b][1] == f[c][1] else 1  # the side runs along axis k; the ones beside it stand at f[b][k] and f[c][k]
        v = f[b][k] if L[a] >= L[c] else f[c][k]; f[a][k] = f[b][k] = f[c][k] = f[d][k] = v
        g = [f[j] for j in range(n) if f[j] != f[j - 1]]; m = len(g); f = [g[j] for j in range(m) if not ((g[j - 1][0] == g[j][0] == g[(j + 1) % m][0]) or (g[j - 1][1] == g[j][1] == g[(j + 1) % m][1]))]
        if len(f) < 4: return []
    return [tuple(p) for p in f]
area = lambda f: abs(sum(f[i][0] * f[(i + 1) % len(f)][1] - f[(i + 1) % len(f)][0] * f[i][1] for i in range(len(f)))) / 2

inside = lambda x, z, f: sum(1 for i in range(0, len(f), 2) if (f[i + 1] > z) != (f[i - 1] > z) and x < (f[i - 2] - f[i]) * (z - f[i + 1]) / (f[i - 1] - f[i + 1]) + f[i]) % 2 == 1

lots = []; done = []
for line in open(os.path.join(DIR, 'index.txt')).read().split():
    name, x, z, w = line.split(','); x, z, w = float(x), float(z), float(w); p = os.path.join(DIR, name + '.jpg')
    if not os.path.exists(p): continue
    M = int(w); im = np.asarray(Image.open(p).convert('RGB').resize((M, M), Image.LANCZOS)).astype(np.float64); x0, z0 = x - w / 2, z - w / 2
    r, g, b = im[..., 0], im[..., 1], im[..., 2]; lum = im.mean(2); sat = im.max(2) - im.min(2); green = g - (r + b) / 2
    dry = b - r; grey = (lum > 60) & (lum < 120) & (green < 7.6) & (dry > -8) & (sat < 30); green_ = (green > 8.6) & (lum < 150); dirt = (dry < -17) & (lum < 150)
    vote = box(grey, 4) + 0.5 * box(~grey & ~green_ & ~dirt, 4); mask = (vote > 0.52) & (box(green_ | dirt, 3) < 0.46)
    ban = Image.new('L', (M, M)); road = Image.new('L', (M, M)); rr = ImageDraw.Draw(road); dr = ImageDraw.Draw(ban); P = lambda f: [(f[i] - x0, f[i + 1] - z0) for i in range(0, len(f), 2)]
    for q in D['buildings']:
        f = q[2]
        if x0 - 40 < f[0] < x0 + w + 40 and z0 - 40 < f[1] < z0 + w + 40: dr.polygon(P(f), fill=1, outline=1); dr.line(P(f) + P(f)[:1], fill=1, width=4)
    for q in D['roads']:
        t, rw = q[1], q[2]; f = next(v for v in q if isinstance(v, list))
        if t > 6 or not any(x0 - 60 < f[i] < x0 + w + 60 and z0 - 60 < f[i + 1] < z0 + w + 60 for i in range(0, len(f), 2)): continue
        if t <= 5: dr.line(P(f), fill=1, width=int(rw + 7), joint='curve'); rr.line(P(f), fill=1, width=int(rw + 2))
    near = Image.new('L', (M, M)); dn = ImageDraw.Draw(near); frames = []
    for i, s in OWN.items():
        f = P(s[6])
        if not any(-60 < a < M + 60 and -60 < c < M + 60 for a, c in f): continue
        dn.polygon(f, fill=1); dn.line(f + f[:1], fill=1, width=180); n = len(f); e = max(range(n), key=lambda k: math.dist(f[k], f[(k + 1) % n])); a = math.atan2(f[(e + 1) % n][1] - f[e][1], f[(e + 1) % n][0] - f[e][0])
        frames.append((sum(p[0] for p in f) / n, sum(p[1] for p in f) / n, a)); sg = 1 if sum(f[k][0] * f[(k + 1) % n][1] - f[(k + 1) % n][0] * f[k][1] for k in range(n)) > 0 else -1
        for k, dp in s[5]:  # a truck court is not a car park
            p0, p1 = f[k], f[(k + 1) % n]; L = math.dist(p0, p1) or 1; ox, oz = (p1[1] - p0[1]) / L * sg * (dp + 9), -(p1[0] - p0[0]) / L * sg * (dp + 9); dr.polygon([p0, p1, (p1[0] + ox, p1[1] + oz), (p0[0] + ox, p0[1] + oz)], fill=1)
    if not frames: continue
    mask &= (np.asarray(ban) == 0) & (np.asarray(near) == 1); lab = label(mask); ids, cnt = np.unique(lab, return_counts=True)
    for i, c in zip(ids, cnt):
        if i == 0 or c < 260: continue
        ys, xs = np.nonzero(lab == i); mx, my = xs.mean(), ys.mean(); a = min(frames, key=lambda q: (q[0] - mx) ** 2 + (q[1] - my) ** 2)[2]; C = 2.75; ca, sa = math.cos(a), math.sin(a); u, v = xs * ca + ys * sa, -xs * sa + ys * ca; u0, v0 = u.min() - C, v.min() - C; GW, GH = int((u.max() - u0) / C) + 3, int((v.max() - v0) / C) + 3
        n = np.zeros((GH, GW)); np.add.at(n, (((v - v0) / C).astype(int), ((u - u0) / C).astype(int)), 1); q = n > C * C * 0.5
        for _ in range(2):  # close what is one cell wide, then drop what is
            k = np.pad(q, 1); q = q | (k[1:-1, :-2] & k[1:-1, 2:]) | (k[:-2, 1:-1] & k[2:, 1:-1])
        k = np.pad(q, 1); two = k[:-1, :-1] & k[1:, :-1] & k[:-1, 1:] & k[1:, 1:]; op = np.zeros_like(k); op[:-1, :-1] |= two; op[1:, :-1] |= two; op[:-1, 1:] |= two; op[1:, 1:] |= two; q = op[1:-1, 1:-1]
        L2 = label(q)
        for t in np.unique(L2):
            if t == 0 or (L2 == t).sum() * C * C < 330: continue
            f = square(max(outline(L2 == t), key=area), 2.6)
            if len(f) < 4 or area(f) * C * C < 300: continue
            k = len(f); sg = 1 if sum(f[i][0] * f[(i + 1) % k][1] - f[(i + 1) % k][0] * f[i][1] for i in range(k)) > 0 else -1; IN = 1.5 / C  # (the game paves 4 m past a lot's edge: draw it in a little)
            nm = [((f[(i + 1) % k][1] - f[i][1]) * sg, -(f[(i + 1) % k][0] - f[i][0]) * sg) for i in range(k)]; nm = [(np.sign(a), np.sign(b)) for a, b in nm]; f = [(f[i][0] - IN * (nm[i][0] + nm[i - 1][0]), f[i][1] - IN * (nm[i][1] + nm[i - 1][1])) for i in range(k)]
            f = [((u0 + p[0] * C) * ca - (v0 + p[1] * C) * sa + x0, (u0 + p[0] * C) * sa + (v0 + p[1] * C) * ca + z0) for p in f]; cx, cz = sum(p[0] for p in f) / len(f), sum(p[1] for p in f) / len(f)
            chk = Image.new('L', (M, M)); ImageDraw.Draw(chk).polygon([(a - x0, c - z0) for a, c in f], fill=1); c1 = np.asarray(chk) == 1
            if c1.sum() == 0 or (c1 & (np.asarray(road) == 1)).sum() > 0.05 * c1.sum(): continue  # (squared up over a street)
            ff = [v for p in f for v in p]; bx = (min(ff[::2]), min(ff[1::2]), max(ff[::2]), max(ff[1::2])); pts = [(px, pz) for px in np.arange(bx[0] + 1.7, bx[2], 3.4) for pz in np.arange(bx[1] + 1.7, bx[3], 3.4) if inside(px, pz, ff)]; rest = [o for o in done if o[0][0] < bx[2] and o[0][2] > bx[0] and o[0][1] < bx[3] and o[0][3] > bx[1]]
            if pts and sum(any(inside(px, pz, o[1]) for o in rest) for px, pz in pts) > 0.08 * len(pts): continue  # (seen in the picture beside)
            done.append((bx, ff)); lots.append((name, f))
    if SHOW:
        v = Image.open(p).convert('RGB').resize((M * 2, M * 2)); d2 = ImageDraw.Draw(v); [d2.line([((a - x0) * 2, (c - z0) * 2) for a, c in f + f[:1]], fill=(255, 40, 40), width=3) for n, f in lots if n == name]; v.resize((1000, 1000)).save(os.path.join(DIR, 'lots_' + name + '.png'))
    print(name, sum(1 for n, f in lots if n == name), 'lots')
# ---- a sign by the street for the halls and offices that have the room: between the walk and the front, facing the street
STREET = [(q[2], next(v for v in q if isinstance(v, list))) for q in D['roads'] if q[1] <= 5]; signs = {}; put = []
def nearest(x, z, lim):
    best = None
    for w, f in STREET:
        for i in range(0, len(f) - 2, 2):
            ax, az, bx, bz = f[i:i + 4]
            if min(ax, bx) > x + lim or max(ax, bx) < x - lim or min(az, bz) > z + lim or max(az, bz) < z - lim: continue
            l = (bx - ax) ** 2 + (bz - az) ** 2 or 1; t = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); px, pz = ax + (bx - ax) * t, az + (bz - az) * t; d = math.hypot(px - x, pz - z)
            if best is None or d < best[0]: best = (d, px, pz, w)
    return best
for i, s in sorted(OWN.items()):
    f = s[6]; n = len(f) // 2; k = s[4]; a, b = f[2 * k:2 * k + 2], f[2 * ((k + 1) % n):2 * ((k + 1) % n) + 2]; hit = nearest((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 95)
    if not hit or hit[0] < hit[3] / 2 + 9: continue
    d, px, pz, w = hit; ux, uz = ((a[0] + b[0]) / 2 - px) / d, ((a[1] + b[1]) / 2 - pz) / d; o = w / 2 + 5.2; x, z = px + ux * o, pz + uz * o; h = nearest(x, z, 40)
    if h[0] < h[3] / 2 + 3.4 or any(math.hypot(x - q[0], z - q[1]) < 52 for q in put) or any(inside(x, z, t[6]) for t in OWN.values()): continue
    put.append((x, z)); signs[i] = [round(x, 1), round(z, 1), round(math.atan2(ux, -uz), 3)]
out = [[round(v, 1) for p in f for v in p] for _, f in lots]
open(os.path.join(ROOT, 'src/world/towns/ring/lots.js'), 'w', newline='\n').write("// made by tools/world/towns/ringlots.py from USGS NAIP pictures (public domain): parking lots the map lacks, each [x, z, x, z, ...]\nexport const LOTS = " + json.dumps(out, separators=(',', ':')) + ';\n// where a sign stands by the street, by the building it names: [x, z, turn]\nexport const SIGNS = ' + json.dumps(signs, separators=(',', ':')) + ';\n')
print(len(signs), 'signs,', len(out), 'lots,', round(sum(area(f) for _, f in lots) / 1e4, 1), 'hectares,', sum(len(f) for _, f in lots), 'corners')
