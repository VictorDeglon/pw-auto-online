#!/usr/bin/env python3
"""The footprints the ring's own builders stand on (src/world/towns/ring/sites.js): which of the map's buildings are halls, offices and
centres, the ground under each, which side faces the street and which has the loading yard.

  python3 -I tools/world/towns/ringsites.py [--aerial DIR]      writes src/world/towns/ring/sites.js
  ... --sets ringsites-tech.json --to sites4.js                 the technology park west of the freeway and the clay roofs east of it

Footprints and roads: poway-data.js (OpenStreetMap contributors and Microsoft, ODbL). --aerial: a folder of USGS NAIP pictures (public
domain), named NAME.jpg with NAME,x,z,width in DIR/index.txt: a concrete loading court is far paler from above than an asphalt lot, so
a wall with one along it is where the docks are. Without the pictures the longest wall away from the street is.
"""
import json, math, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
args = sys.argv[1:]
AIR = args[args.index('--aerial') + 1] if '--aerial' in args else None
D = json.loads((lambda t: t[t.index('{'):t.rindex('}') + 1])(open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read()))
KX, KZ, R = D['aerial']['KX'], D['aerial']['KZ'], D['aerial']['R']
LAT0, LON0 = D['origin']

# ---- the ground, as index.html buildHeightGrid makes it (12.8 px cells, one light smoothing, hills 1.12 times as high)
TER = D['terrain']; T = np.asarray(Image.open(os.path.join(ROOT, 'assets/terrain.png')).convert('RGB')).astype(np.float64)
RAW = T[..., 0] * 256 + T[..., 1] + T[..., 2] / 256 - 32768
A = D['aerial']; CELL = 12.8; GW, GH = int(A['W'] // CELL) + 1, int(A['H'] // CELL) + 1
def bil(g, x, y):
    x = np.clip(x, 0, g.shape[1] - 1.001); y = np.clip(y, 0, g.shape[0] - 1.001); i = np.floor(x).astype(int); j = np.floor(y).astype(int); fx, fy = x - i, y - j
    return (g[j, i] * (1 - fx) + g[j, i + 1] * fx) * (1 - fy) + (g[j + 1, i] * (1 - fx) + g[j + 1, i + 1] * fx) * fy
I, J = np.meshgrid(np.arange(GW) * CELL, np.arange(GH) * CELL)
lon = (A['X0'] + I * A['PX']) / R / math.pi * 180; lat = (2 * np.arctan(np.exp((A['Y1'] - J * A['PX']) / R)) - math.pi / 2) / math.pi * 180
n = 1 << TER['z']; lr = np.radians(lat); tx = (lon + 180) / 360 * n; ty = (1 - np.log(np.tan(lr) + 1 / np.cos(lr)) / math.pi) / 2 * n
G = bil(RAW, (tx - TER['x0']) * 256 - .5, (ty - TER['y0']) * 256 - .5); mn = G.min()
P = np.pad(G, 1, mode='constant'); W = np.pad(np.ones_like(G), 1); S = P[1:-1, 1:-1].copy(); C = W[1:-1, 1:-1].copy()
for a in (0, 1, 2):
    for b in (0, 1, 2): S += P[a:a + GH, b:b + GW]; C += W[a:a + GH, b:b + GW]
G = S / C; MEAN = G.mean(); G = (G - MEAN) * 1.12 - ((mn - MEAN) * 1.12 - 2)
def ground(x, z):
    la, lo = LAT0 - z / KZ, LON0 + x / KX; mx, my = math.radians(lo) * R, math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * R
    return float(bil(G, np.float64((mx - A['X0']) / A['PX'] / CELL), np.float64((A['Y1'] - my) / A['PX'] / CELL)))

# ---- beyond the core: the county's 2 km tiles (assets/world/t), read as src/world/outer.js reads them, in place of poway-data.js
SETF = args[args.index('--sets') + 1] if '--sets' in args else 'ringsites.json'; TO = args[args.index('--to') + 1] if '--to' in args else 'sites.js'
SETS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), SETF)))
if '--outer' in args:
    import gzip
    TT, tiles, core = 2000, {}, ground
    def tile(i, j):
        if (i, j) not in tiles:
            f = os.path.join(ROOT, f'assets/world/t/{i}_{j}.json.gz'); t = json.loads(gzip.open(f).read()) if os.path.exists(f) else None
            if t: t['h'] = np.asarray(t['h'], np.float64).reshape(65, 65).cumsum(1) * 0.1 * 1.12
            tiles[(i, j)] = t
        return tiles[(i, j)]
    def ground(x, z):
        i, j = int(x // TT), int(z // TT); t = tile(i, j)
        return float(bil(t['h'], np.float64((x - i * TT) / 31.25), np.float64((z - j * TT) / 31.25))) if t else 0.0
    def absolute(i, j, a): c = np.asarray(a, np.float64).reshape(-1, 2).cumsum(0) * 0.1 + [i * TT, j * TT]; return [round(float(v), 1) for v in c.ravel()]
    need = {(i, j) for q in SETS.values() for i in range(int((q['box'][0] - 200) // TT), int((q['box'][2] + 200) // TT) + 1) for j in range(int((q['box'][1] - 200) // TT), int((q['box'][3] + 200) // TT) + 1)}
    D['buildings'], D['roads'] = [], []
    for i, j in sorted(need):
        t = tile(i, j)
        if not t: continue
        base = ((i + 40) * 100 + j + 40) * 1000  # a number of its own for every footprint: tile, then place in it
        for n, b in enumerate(t.get('b', [])): D['buildings'].append([b[0], b[1], absolute(i, j, b[2]), 0, base + n])
        for e in t.get('e', []): D['roads'].append([-1, e[2], e[3], absolute(i, j, e[6])])

# ---- streets: every segment a car drives, in 64 m squares
ROADS = {}
for r in D['roads']:
    if r[1] > 5: continue
    p = r[3]
    for k in range(0, len(p) - 3, 2):
        x0, z0, x1, z1 = p[k:k + 4]; L = math.hypot(x1 - x0, z1 - z0); m = max(1, int(L // 12))
        for q in range(m + 1): x, z = x0 + (x1 - x0) * q / m, z0 + (z1 - z0) * q / m; ROADS.setdefault((int(x // 64), int(z // 64)), []).append((x, z, r[2], r[1], r[0]))
def street(x, z, reach=150):
    best, bd = None, reach
    for i in range(int((x - reach) // 64), int((x + reach) // 64) + 1):
        for j in range(int((z - reach) // 64), int((z + reach) // 64) + 1):
            for s in ROADS.get((i, j), ()):
                d = math.hypot(s[0] - x, s[1] - z) - s[2] / 2
                if d < bd: best, bd = s, d
    return best, bd

PICS = []
if AIR:
    for line in open(os.path.join(AIR, 'index.txt')):
        q = line.strip().split(',')
        if len(q) == 4 and os.path.exists(os.path.join(AIR, q[0] + '.jpg')): im = np.asarray(Image.open(os.path.join(AIR, q[0] + '.jpg')).convert('L')).astype(np.float32); PICS.append((im, *map(float, q[1:])))
def pale(x, z):
    for im, cx, cz, w in PICS:
        u, v = (x - cx) / w + .5, (z - cz) / w + .5
        if 0 <= u < 1 and 0 <= v < 1: return float(im[int(v * im.shape[0]), int(u * im.shape[1])])
    return None

def area(f): return sum(f[i - 2] * f[i + 1] - f[i] * f[i - 1] for i in range(0, len(f), 2)) / 2
def inside(x, z, f):
    k = False; n = len(f) // 2
    for i in range(n):
        xa, za, xb, zb = f[i * 2], f[i * 2 + 1], f[i * 2 - 2], f[i * 2 - 1]
        if (za > z) != (zb > z) and x < (xb - xa) * (z - za) / (zb - za) + xa: k = not k
    return k
def tidy(f):
    """no repeated points, no corners that are really straight"""
    p = [(f[i], f[i + 1]) for i in range(0, len(f), 2)]; p = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > .4]
    for _ in range(3):
        o = []
        for i, b in enumerate(p):
            a, c = p[i - 1], p[(i + 1) % len(p)]; u, v = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1]); s = abs(u[0] * v[1] - u[1] * v[0]) / ((math.hypot(*u) * math.hypot(*v)) or 1)
            if s > .07 or len(p) < 5: o.append(b)
        p = o if len(o) >= 4 else p
    return [round(v, 1) for q in p for v in q]

B = [(b[4] if len(b) == 5 and '--outer' in args else i, b[0], b[1], b[2], abs(area(b[2]))) for i, b in enumerate(D['buildings'])]; NEAR = {}
SPLIT = [(int(k), v) for q in SETS.values() for k, v in q.get('split', {}).items()]  # (a footprint that is several buildings: a tower on its podium. Each part has a number, a height and an outline of its own)
GONE = [b[3] for b in B if any(b[0] == k for k, _ in SPLIT)]; B = [b for b in B if all(b[0] != k for k, _ in SPLIT)] + [(i, h, 2, f, abs(area(f))) for _, v in SPLIT for i, h, f in v]
for b in B: NEAR.setdefault((int(b[3][0] // 128), int(b[3][1] // 128)), []).append(b)
def others(x, z, me):
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for b in NEAR.get((int(x // 128) + i, int(z // 128) + j), ()):
                if b[0] != me and inside(x, z, b[3]): return True
    return False

def carriage(x, z, m=1.0): return any(math.hypot(s[0] - x, s[1] - z) < s[2] / 2 + m + 3 for i in (-1, 0, 1) for j in (-1, 0, 1) for s in ROADS.get((int(x // 64) + i, int(z // 64) + j), ()))
def court(g, k, me):
    """how far out from a wall a slab can run before it meets another building, a street or a bank"""
    m = len(g) // 2; ax, az, bx, bz = *g[k * 2:k * 2 + 2], *g[(k * 2 + 2) % (2 * m):(k * 2 + 2) % (2 * m) + 2]; l = math.hypot(bx - ax, bz - az); tx_, tz_ = (bx - ax) / l, (bz - az) / l; best = 24
    for u in np.arange(1.5, l, 4):
        x, z = ax + tx_ * u, az + tz_ * u; y = ground(x, z); c = 1.5
        while c < best:
            X, Z = x + tz_ * c, z - tx_ * c
            if others(X, Z, me) or carriage(X, Z) or abs(ground(X, Z) - y) > 0.5 + c * .055: break
            c += 1.5
        best = min(best, c - 1.5)
    return round(best, 1)

# ---- drains: the concrete ditches cut along the made slopes, a few metres apart in height, each falling a little to one end
def drains(box, step=5.0):
    x0, z0, x1, z1 = box; got, used = [], {}
    def free(x, z, me): return all(q[2] == me or math.hypot(q[0] - x, q[1] - z) > 15 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in used.get((int(x // 16) + i, int(z // 16) + j), ()))
    def grad(x, z): return (ground(x + 3, z) - ground(x - 3, z)) / 6, (ground(x, z + 3) - ground(x, z - 3)) / 6
    def good(x, z, me):
        a, b = grad(x, z); sl = math.hypot(a, b)
        return sl > .24 and x0 < x < x1 and z0 < z < z1 and free(x, z, me) and not carriage(x, z, 2) and not others(x, z, -1) and any(NEAR.get((int(x // 128) + i, int(z // 128) + j)) and min(math.hypot(b[3][0] - x, b[3][1] - z) for b in NEAR[(int(x // 128) + i, int(z // 128) + j)]) < 95 for i in (-1, 0, 1) for j in (-1, 0, 1))
    seeds = [(-math.hypot(*grad(x, z)), x, z) for x in np.arange(x0 + 9, x1, 17) for z in np.arange(z0 + 9, z1, 17)]; seeds = sorted(q for q in seeds if q[0] < -.3)
    for _, sx, sz in seeds:
        me = len(got); line = []
        if not good(sx, sz, me): continue
        for way in (1, -1):
            x, z, part = sx, sz, []
            while len(part) < 26 and good(x, z, me): part.append((round(float(x), 1), round(float(z), 1))); a, b = grad(x, z); l = math.hypot(a, b); x, z = x + (-b * way * 1 - a * .02 * way) / l * step, z + (a * way - b * .02 * way) / l * step
            line = part[::-1] + line[1:] if way == 1 else line + part[1:]
        if len(line) < 8: continue
        for q in line: used.setdefault((int(q[0] // 16), int(q[1] // 16)), []).append((*q, me))
        got.append([v for q in line for v in q])
    return got

# ---- shopping centres ("shops": true on a set): the walls that look over a car park, the walls that lean on a neighbour, footprints the map has twice
LOTS = [a[1] for a in D.get('areas', []) if a[0] == 2] if '--outer' not in args else []
if any(q.get('shops') for q in SETS.values()): t = open(os.path.join(ROOT, 'src/world/towns/ring/lots.js'), encoding='utf8').read(); t = t[t.index('LOTS = ') + 7:]; LOTS += json.loads(__import__('re').sub(r',(\s*\])', r'\1', t[:t.index(';')]))  # (and what tools/world/towns/ringlots.py has traced)
LB = [(min(p[0::2]), min(p[1::2]), max(p[0::2]), max(p[1::2]), p) for p in LOTS]
def parked(x, z): return any(b[0] <= x <= b[2] and b[1] <= z <= b[3] and inside(x, z, b[4]) for b in LB)
def twice(b, L):
    f = b[3]; n = len(f) // 2; cx, cz = sum(f[0::2]) / n, sum(f[1::2]) / n
    for q in L:
        if q[0] == b[0] or q[4] < b[4] or (q[4] == b[4] and q[0] > b[0]): continue
        if inside(cx, cz, q[3]) and sum(inside(cx + (f[i] - cx) * .8, cz + (f[i + 1] - cz) * .8, q[3]) for i in range(0, 2 * n, 2)) > n * .7: return True
    return False

out = {}; CUTS = {}; docks = 0
for name, q in SETS.items():
    x0, z0, x1, z1 = q['box']; L = []; shops = q.get('shops')
    here = [b for b in B if x0 - 150 <= b[3][0] < x1 + 150 and z0 - 150 <= b[3][1] < z1 + 150] if shops else []
    for i, h, kind, f, a in B:
        cx, cz = sum(f[0::2]) / (len(f) // 2), sum(f[1::2]) / (len(f) // 2)
        if i in q.get('gone', ()): GONE.append(f); continue
        if i in q.get('only', ()): pass  # (named one by one: the technology park has a reservoir, a school and a storage yard among its halls)
        elif 'only' in q or not (x0 <= cx < x1 and z0 <= cz < z1) or a < q.get('min', 300) or h < q.get('tall', 0) or i in q.get('not', ()) or (kind == 0 and a < q.get('home', 520)) or any(c[0] <= cx < c[2] and c[1] <= cz < c[3] for c in q.get('cut', ())): continue
        if shops and twice((i, h, kind, f, a), here): GONE.append(f); continue
        g = tidy(f)
        if area(g) < 0: g = [v for k in range(len(g) - 2, -1, -2) for v in g[k:k + 2]]     # one way round for all: outward is (-tz, tx) turned below
        m = len(g) // 2; E = []
        for k in range(m):
            ax, az, bx, bz = *g[k * 2:k * 2 + 2], *g[(k * 2 + 2) % (2 * m):(k * 2 + 2) % (2 * m) + 2]; l = math.hypot(bx - ax, bz - az); tx_, tz_ = (bx - ax) / l, (bz - az) / l; ox, oz = tz_, -tx_; mx, mz = (ax + bx) / 2, (az + bz) / 2
            s, d = street(mx + ox * 4, mz + oz * 4); face = 0
            if s: vx, vz = s[0] - mx, s[1] - mz; face = (vx * ox + vz * oz) / (math.hypot(vx, vz) or 1)
            clear = 0
            for c in range(3, 40, 3):
                if any(others(mx + tx_ * u * l + ox * c, mz + tz_ * u * l + oz * c, i) for u in (-.3, 0, .3)): break
                clear = c
            lum = [v for c in (6, 10, 14, 18) for u in (-.35, -.2, -.05, .1, .25, .4) if (v := pale(mx + tx_ * u * l + ox * c, mz + tz_ * u * l + oz * c)) is not None]
            E.append(dict(l=l, d=d, face=face, clear=clear, lum=sum(lum) / len(lum) if len(lum) > 12 else None))
        fr = max(range(m), key=lambda k: (E[k]['face'] > .45) * 100 + min(E[k]['l'], 60) * 1.5 - E[k]['d'] * .6)
        dk = []
        for k, e in enumerate(E):
            if k == fr or e['l'] < 16 or e['clear'] < 21: continue
            if e['lum'] is not None:
                if e['lum'] > 128: dk.append(k)
            elif e['face'] < .3 and e['l'] > 26: dk.append(k)
        dk = [[k, court(g, k, i)] for k in sorted(dk, key=lambda k: -E[k]['l'])[:2]]; dk = [q for q in dk if q[1] >= 9]; docks += len(dk)
        gs = [ground(g[k], g[k + 1]) for k in range(0, 2 * m, 2)] + [ground(cx, cz)]
        row = [i, h, round(min(gs), 1), round(max(gs), 1), fr, dk, g]
        if shops:
            lot, near = [], []
            for k in range(m):
                ax, az, bx, bz = *g[k * 2:k * 2 + 2], *g[(k * 2 + 2) % (2 * m):(k * 2 + 2) % (2 * m) + 2]; l = E[k]['l']; tx_, tz_ = (bx - ax) / l, (bz - az) / l; us = [l * v for v in (.12, .3, .5, .7, .88)]
                gap = [next((c for c in range(1, 27) if parked(ax + tx_ * u + tz_ * c, az + tz_ * u - tx_ * c)), 0) if not any(others(ax + tx_ * u + tz_ * c, az + tz_ * u - tx_ * c, i) for c in (1.2, 4, 7)) else 0 for u in us]; gap = [c for c in gap if c]
                lot.append(int(sorted(gap)[len(gap) // 2]) if len(gap) > 1 else 0); near.append(round(sum(others(ax + tx_ * u + tz_ * 1.2, az + tz_ * u - tx_ * 1.2, i) for u in us) / 5, 1))
            if max(lot): row[4] = max(range(m), key=lambda k: (lot[k] > 0) * min(E[k]['l'], 60)); row[5] = [d for d in dk if d[0] != row[4] and not lot[d[0]]]
            row += [lot, near]
        L.append(row)
    if q.get('drains'): CUTS[name] = drains(q['box']); print(name, len(CUTS[name]), 'drains,', sum(len(c) // 2 * 5 for c in CUTS[name]), 'm')
    out[name] = L; print(f'{name}: {len(L)} buildings, {sum(1 for l in L if l[5])} with a loading side, ground under one differs by {np.median([l[3] - l[2] for l in L]) if L else 0:.1f} m (middle), {max([l[3] - l[2] for l in L] or [0]):.1f} m at most')
w = os.path.join(ROOT, 'src/world/towns/ring', TO)
with open(w, 'w', encoding='utf8', newline='\n') as o:
    o.write('// Written by tools/world/towns/ringsites.py: the footprints the ring builds on. (c) OpenStreetMap contributors and Microsoft, ODbL.\n// [index in poway-data.js, height, lowest and highest ground under it, the edge on the street, the edges with a loading yard as [edge, how far out its slab runs], outline (x, z ...; outward is right of the way round)]\nexport const SITES = {\n')
    if GONE: out['gone'] = GONE
    for k, L in out.items(): o.write(f"  '{k}': [\n" + ''.join('    ' + json.dumps(l, separators=(',', ':')) + ',\n' for l in L) + '  ],\n')
    o.write('};\n// (shopping centres have two more: how far each edge is from the car park it looks over (0: none), how much of it leans on a neighbour; gone: footprints the map has twice)\n// concrete ditches along the made slopes: x, z ... every five metres\nexport const DRAINS = ' + json.dumps(CUTS, separators=(',', ':')) + ';\n')
print(w, os.path.getsize(w) // 1024, 'KB,', docks, 'loading sides')
