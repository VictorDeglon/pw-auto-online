#!/usr/bin/env python3
"""The houses the map leaves out: whole towns of the county (Encanto, La Mesa, El Cajon, Escondido, Vista, Ramona ...) have every street in OpenStreetMap and hardly a house. Their real outlines, seen from the air,
are in Microsoft's Global ML Building Footprints (ODbL, https://github.com/microsoft/GlobalMLBuildingFootprints). This puts each on its lot:

    python footprints.py fetch                 the county's files, 190 MB and 470 MB, into $PAO_WORLD_DATA/raw/footprints (or --raw DIR)
    python footprints.py [--raw DIR] [-j 6]    -> assets/world/f/<i>_<j>.json.gz, and data/corefill.json (what stands inside poway-data.js's bounds where that has nothing)

One is left out where the map has a building already (over a seventh of it covered), and where it stands on a street; one that only touches the asphalt, the walk or the building beside it moves over by a metre or three, six at most.
The new file has holes (a strip of 900 m through Kearny Mesa, La Mesa and El Cajon has not one house): there the older US file (usbuildings-v2, 2020, the same licence) stands in, only further than some 50 m from anything the new one knows.
A tile's file: { "b": [[height in dm, outline]] }, the outline as in t/: decimetres from the tile's corner, each point the step from the one before. src/world/outer.js adds them to the tile's own.
"""
import sys, os, json, gzip, math, csv, io, re, urllib.request
from collections import defaultdict
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
from PIL import Image, ImageDraw
import numpy as np

A = sys.argv[1:]
def take(n, d): 
    if n in A: i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
DIR = take('--raw', os.path.join(RAW, 'footprints')); JOBS = int(take('-j', '6')); WID = json.load(open(take('--widths', os.path.join(REPO, 'build/footprints/widths.json'))))
LINKS = 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv'
OLD = 'https://minedbuildings.z5.web.core.windows.net/legacy/usbuildings-v2/California.geojson.zip'
QUADS = ('023013202', '023013203', '023013212', '023013220', '023013221', '023013222', '023013223', '023013230', '023013232')
M = 2.0; N = int(TILE / M); PAD = 30   # a dot of the bitmap: half a metre would be nicer, two are enough (a wall may stand 1 m off)
S = 4                                  # (so: drawn four times as fine, half a metre)

def fetch():
    os.makedirs(DIR, exist_ok=True); get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'road-data-script/1.0'}), timeout=300).read()
    for r in csv.DictReader(io.StringIO(get(LINKS).decode())):
        if r['QuadKey'].zfill(9) in QUADS and r['Location'] in ('UnitedStates', 'Mexico', 'NorthAmerica'):
            f = os.path.join(DIR, f"{r['Location']}_{r['QuadKey'].zfill(9)}.csv.gz")
            if not os.path.exists(f): open(f, 'wb').write(get(r['Url'])); print(f)
    f = os.path.join(DIR, OLD.split('/')[-1])
    if not os.path.exists(f): open(f, 'wb').write(get(OLD)); print(f)

def simplify(p, eps=0.35):  # a closed outline without its repeated last point: corners only
    n = len(p); keep = True
    while keep and len(p) > 4:
        keep = False; best = eps; bi = -1
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]; ux, uz = c[0] - a[0], c[1] - a[1]; l = math.hypot(ux, uz) or 1e-6; d = abs((b[0] - a[0]) * uz - (b[1] - a[1]) * ux) / l
            if d < best: best, bi = d, i
        if bi >= 0: del p[bi]; keep = True
    return p
def area(p): return abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2

G = 22  # (m) 
def read_old(job):  # the older file, a zip of one GeoJSON with a feature a line: [(tile), -1, outline] of the county
    import zipfile; f, seen = job; out = []; first = re.compile(rb'\[\[\[(-?[\d.]+), ?(-?[\d.]+)\]')
    with zipfile.ZipFile(f) as Z, Z.open(Z.namelist()[0]) as F:
        for line in F:
            m = first.search(line)
            if not m or not (-117.7 < float(m[1]) < -116.4 and 32.4 < float(m[2]) < 33.5): continue
            q = json.loads(line[m.start():line.rindex(b']]]') + 3]); p = [to_game(la, lo) for lo, la in q[0][:-1]]; x = sum(v[0] for v in p) / len(p); z = sum(v[1] for v in p) / len(p)
            if not (BOUNDS[0] <= x <= BOUNDS[2] and BOUNDS[1] <= z <= BOUNDS[3]): continue
            a, b = int(x // G), int(z // G)
            if any((a + u, b + v) in seen for u in (-2, -1, 0, 1, 2) for v in (-2, -1, 0, 1, 2)): continue
            p = simplify(p)
            if len(p) >= 3 and 14 < area(p) < 60000: out.append(((math.floor(x / TILE), math.floor(z / TILE)), -1, [(round(a, 1), round(b, 1)) for a, b in p]))
    return out

def read(f):  # -> [(tile i, j), height, outline]
    out = []; num = re.compile(r'"height": (-?[\d.]+)')
    for line in gzip.open(f, 'rt'):
        h = float(num.search(line).group(1)); c = line.index('"coordinates": '); q = json.loads(line[c + 15:line.rindex('}}')])
        p = [to_game(la, lo) for lo, la in q[0][:-1]]; x = sum(v[0] for v in p) / len(p); z = sum(v[1] for v in p) / len(p)
        if not (BOUNDS[0] <= x <= BOUNDS[2] and BOUNDS[1] <= z <= BOUNDS[3]): continue
        p = simplify(p)
        if len(p) < 3 or not 14 < area(p) < 60000: continue
        out.append(((math.floor(x / TILE), math.floor(z / TILE)), h, [(round(a, 1), round(b, 1)) for a, b in p]))
    return out

def undelta(a, x0, z0):
    o = []; x = z = 0
    for k in range(0, len(a), 2): x += a[k]; z += a[k + 1]; o.append((x0 + x * 0.1, z0 + z * 0.1))
    return o
CORE_D = None
def core_data():
    global CORE_D
    if CORE_D is None: s = open(os.path.join(REPO, 'poway-data.js'), encoding='utf8').read(); CORE_D = json.loads(s[s.index('{'):s.rindex('}') + 1]); CORE_D['roads'] = CORE_D['roads'] + json.load(open(os.path.join(REPO, 'data', 'roads.json')))['add']['roads']  # (and the streets the map has got since: src/world/lanes.js applyLanes)
    return CORE_D
def in_core(x, z): return CORE[0] <= x <= CORE[2] and CORE[1] <= z <= CORE[3]

def place(job):
    (i, j), L = job; x0, z0 = i * TILE, j * TILE; f = os.path.join(OUT, 't', f'{i}_{j}.json.gz')
    if not os.path.exists(f): return (i, j), 0, 0, [], 0, 0
    d = json.load(gzip.open(f, 'rt')); W = (N + 2 * PAD) * S; q = S / M; to = lambda p: [((a - x0) * q + PAD * S, (b - z0) * q + PAD * S) for a, b in p]
    built = Image.new('1', (W, W)); road = Image.new('1', (W, W)); DB, DR = ImageDraw.Draw(built), ImageDraw.Draw(road)
    for b in d.get('b', []): 
        if len(b[2]) >= 6: DB.polygon(to(undelta(b[2], x0, z0)), fill=1)
    def street(p, w):
        p = to(p); r = w / 2 * q; DR.line(p, fill=1, width=max(1, round(w * q)))
        for a, b in p: DR.ellipse((a - r, b - r, a + r, b + r), fill=1)
    side = lambda t: 1.6 if t <= 1 else 3.0 if t <= 4 else 0.6
    for e in d.get('e', []):
        if e[2] <= 6: street(undelta(e[6], x0, z0), WID.get(f"{e[2]}|{e[3]:g}|{e[4]}|{1 if (e[7] or 0) >= 50 else 0}", e[3]) + 2 * side(e[2]))
    for e in d.get('x', []):
        if e[0] <= 6: street(undelta(e[2], x0, z0), e[1] * 1.1 + 2 * side(e[0]))
    C = core_data(); hot = x0 < CORE[2] and x0 + TILE > CORE[0] and z0 < CORE[3] and z0 + TILE > CORE[1]
    if hot:
        for b in C['buildings']:
            p = b[2]
            if x0 - 40 < p[0] < x0 + TILE + 40 and z0 - 40 < p[1] < z0 + TILE + 40: DB.polygon(to(list(zip(p[0::2], p[1::2]))), fill=1)
        for r in C['roads']:
            if r and r[1] <= 6 and any(x0 - 60 < r[3][k] < x0 + TILE + 60 and z0 - 60 < r[3][k + 1] < z0 + TILE + 60 for k in range(0, len(r[3]), 2)): street(list(zip(r[3][0::2], r[3][1::2])), r[2] + 2 * side(r[1]))
    B, R = np.array(built), np.array(road); keep, fill, moved, gone, wet = [], [], 0, 0, 0
    L.sort(key=lambda v: -area(v[1]))
    for h, p in L:
        g = to(p); a0, b0 = min(v[0] for v in g), min(v[1] for v in g); a0, b0 = int(a0) - 1, int(b0) - 1; w, l = int(max(v[0] for v in g)) + 2 - a0, int(max(v[1] for v in g)) + 2 - b0
        if a0 < 14 or b0 < 14 or a0 + w > W - 14 or b0 + l > W - 14: gone += 1; continue
        m = Image.new('1', (w, l)); ImageDraw.Draw(m).polygon([(a - a0, b - b0) for a, b in g], fill=1); m = np.array(m); n = m.sum() or 1
        if B[b0:b0 + l, a0:a0 + w][m].sum() / n > 0.14: gone += 1; continue
        best = None
        for r in (0, 2, 4, 6, 9, 12):  # (half metres: up to three metres over ... and four and a half, six, for a street drawn wider than it is)
            for k in range(1 if r == 0 else 8):
                u, v = round(r * math.cos(k * math.pi / 4)), round(r * math.sin(k * math.pi / 4))
                hit = R[b0 + v:b0 + v + l, a0 + u:a0 + u + w][m].sum() + B[b0 + v:b0 + v + l, a0 + u:a0 + u + w][m].sum()
                if best is None or hit < best[0]: best = (hit, u, v)
            if best[0] == 0: break
        if best[0] / n > 0.03: wet += 1; continue
        u, v = best[1], best[2]; moved += (u or v) and 1; B[b0 + v:b0 + v + l, a0 + u:a0 + u + w] |= m; p = [(round(a + u / q, 1), round(b + v / q, 1)) for a, b in p]
        A_ = area(p); ht = h if h > 2.4 else (3.0 if A_ < 40 else 5.0 if A_ < 260 else 6.0 if A_ < 600 else 7.5 if A_ < 2500 else 9.5); ht = max(2.6, min(60, ht * (1.12 if h > 2.4 and A_ < 400 else 1)))
        x, z = sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p); (fill if in_core(x, z) else keep).append((round(ht * 10), p))
    if keep:
        rows = []
        for h, p in keep:
            o, a, b = [], 0, 0
            for x, z in p: s, t = round((x - x0) * 10), round((z - z0) * 10); o += [s - a, t - b]; a, b = s, t
            rows.append([h, o])
        gz = gzip.GzipFile(os.path.join(OUT, 'f', f'{i}_{j}.json.gz'), 'wb', 9, mtime=0); gz.write(json.dumps({'b': rows}, separators=(',', ':')).encode()); gz.close()
    return (i, j), len(keep), gone, fill, moved, wet

if __name__ == '__main__':
    if A[:1] == ['fetch']: fetch(); sys.exit()
    os.makedirs(os.path.join(OUT, 'f'), exist_ok=True); T = defaultdict(list); fs = [os.path.join(DIR, f) for f in sorted(os.listdir(DIR)) if f.endswith('.csv.gz')]; old = os.path.join(DIR, OLD.split('/')[-1]); seen = set()
    W = Pool(JOBS) # (the ones that place: started while this is small, so none carries the outlines)
    with Pool(min(3, JOBS), maxtasksperchild=1) as P:
        for L in P.imap_unordered(read, fs, chunksize=1):
            for k, h, p in L: T[k].append((h, p)); seen.add((int(sum(q[0] for q in p) / len(p) // G), int(sum(q[1] for q in p) / len(p) // G)))
    if os.path.exists(old): # (by itself, not in a worker: a million outlines are not passed about)
        L = read_old((old, seen)); print('from the older file, where the new one has a hole', len(L), flush=True)
        for k, h, p in L: T[k].append((h, p))
    del seen
    with W as P:
        print('outlines', sum(map(len, T.values())), 'in', len(T), 'tiles', flush=True); n = g = mv = wt = 0; core = []
        for r in P.imap_unordered(place, T.items(), chunksize=4): n += r[1]; g += r[2]; core += r[3]; mv += r[4]; wt += r[5]
    json.dump(sorted(f[:-8] for f in os.listdir(os.path.join(OUT, 'f')) if f.endswith('.json.gz')), open(os.path.join(OUT, 'f', 'list.json'), 'w'), separators=(',', ':'))
    core.sort(key=lambda v: (v[1][0][1], v[1][0][0])); json.dump({'note': 'Buildings inside the core where poway-data.js has none: tools/world/footprints.py, Microsoft Global ML Building Footprints (ODbL). [height, x, z, x, z ...] in metres', 'b': [[h / 10] + [v for q in p for v in q] for h, p in core]}, open(os.path.join(REPO, 'data', 'corefill.json'), 'w'), separators=(',', ':'))
    print('placed', n, 'in the tiles,', len(core), 'in the core; moved over', mv, '; left out: built already', g, ', in a street', wt)
