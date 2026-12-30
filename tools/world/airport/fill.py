"""What fills the terminals' floors and walls beside what they need to work (furnish.py lived_in calls this): machines and cabinets along the walls, small things round the columns, groups in the open halls, bags by the seats, displays in the shops, a cafe's fittings.
Everything has its true size from the models themselves (sizes(): src/world/towns/airport/props/index.js), keeps off whatever stands there and off the ways people take."""
import json, math, subprocess
import numpy as np
from shapely.geometry import Point, LineString
def sizes(root):
    """{name: [wide, deep, high, kinds, on a wall?]} of every model"""
    js = "import('./src/world/towns/airport/props/index.js').then(({ PROPS }) => console.log(JSON.stringify(Object.fromEntries(Object.entries(PROPS).map(([k, p]) => [k, [...p.size, p.kinds || 1, p.wall ? 1 : p.high ? 2 : 0]])))))"
    return json.loads(subprocess.run(['node', '-e', js], cwd=root, capture_output=True, text=True, check=True).stdout)
# how high a thing hangs on its wall (0: it stands on the floor against it)
HUNG = {'payphones': .72, 'aedbox': 1.05, 'extbox': .7, 'hosebox': .62, 'aidbox': 1.3, 'alarmpull': 1.18, 'changer': .85, 'filler': .5, 'towels': .42, 'dryer': 1.0, 'babytable': .82, 'corkboard': 1.2, 'poster': 1.15, 'wallclock': 2.45, 'worldclocks': 2.2, 'magrack': .1, 'hooks': .12, 'vent': 0, 'lifering': 1.1}
# how many of a set a terminal's floor gets at most (the rest: as many as fit)
MOST = {'letters': 1, 'whale': 1, 'aviator': 1, 'music': 1, 'play': 2, 'fixing': 1, 'robot': 2, 'photo': 2, 'shine': 2, 'buggy': 3, 'money': 2, 'flowers': 2, 'foos': 1, 'surf': 2, 'plane': 2, 'globe': 2, 'fish': 2, 'sleep': 2, 'chess': 2, 'corn': 2, 'games': 2, 'knead': 3, 'wrap': 2, 'weigh': 3, 'heap': 6, 'bell': 4, 'boxes': 4, 'info': 6, 'board': 4, 'pods': 4, 'lit': 9, 'power': 8, 'ads': 9, 'island': 9, 'rug2': 5, 'beans': 5, 'club': 5, 'bronze': 6, 'ship': 2, 'coffee': 3, 'lost': 1, 'green': 14, 'curves': 10, 'sofas': 9}; HAD = {}
def clear_ways(reg, occ, segs, rg, goals, k=.25):
    """a way from the middle of the halls to every room, as wide as one person and a case: nothing may be put on it"""
    from PIL import Image, ImageDraw
    from scipy.ndimage import distance_transform_edt as edt, label
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    from shapely.ops import unary_union
    A = unary_union([r[1] for r in reg]).buffer(.03); b = A.bounds; x0, z0 = b[0] - 1, b[1] - 1; W, H = int((b[2] + 1 - x0) / k), int((b[3] + 1 - z0) / k); Q = lambda c: [((x - x0) / k, (z - z0) / k) for x, z in c]; im = Image.new('1', (W, H), 0); D = ImageDraw.Draw(im)
    for q in getattr(A, 'geoms', [A]): D.polygon(Q(q.exterior.coords), fill=1); [D.polygon(Q(h.coords), fill=0) for h in q.interiors]
    for o in occ:
        for q in getattr(o, 'geoms', [o]): hasattr(q, 'exterior') and D.polygon(Q(q.exterior.coords), fill=0)
    for s in segs:
        if s['k'] in ('H', 'S', 'F', 'W', 'P'): continue
        a, e = np.array(s['a']), np.array(s['b']); n = np.hypot(*(e - a)); p = 0
        for u, v in sorted(s.get('c', [])) + [[n, n]]:
            if u > p: D.line(Q([a + (e - a) * p / n, a + (e - a) * u / n]), fill=0, width=2)
            p = v
    d = edt(np.array(im)) * k; g = d > .44; lab = label(g)[0]; g &= lab == np.bincount(lab[lab > 0]).argmax(); h, w = g.shape; ix = np.arange(h * w).reshape(h, w); I, J, V = [], [], []
    for dy, dx, n in ((0, 1, 1), (1, 0, 1), (1, 1, 1.4142), (1, -1, 1.4142)):
        ya, yb = slice(0, h - dy), slice(dy, h); xa, xb = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx)); e = g[ya, xa] & g[yb, xb]; c = n * (1 + 2.2 * np.exp(-np.minimum(d[ya, xa], d[yb, xb]) / .7)); I.append(ix[ya, xa][e]); J.append(ix[yb, xb][e]); V.append(c[e])
    G = coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(h * w, h * w)).tocsr(); big = max((r for r in reg if r[0] in ('hall', 'bag')), key=lambda r: r[1].area)[1].representative_point(); F = np.argwhere(g); near = lambda x, z: F[np.argmin((F[:, 0] - (z - z0) / k) ** 2 + (F[:, 1] - (x - x0) / k) ** 2)]; o = near(big.x, big.y); _, P = dijkstra(G, directed=False, indices=int(ix[o[0], o[1]]), return_predecessors=True); out = []; X, Z = (F[:, 1] + .5) * k + x0, (F[:, 0] + .5) * k + z0
    import shapely
    def way(j):
        c = [int(ix[j[0], j[1]])]
        while P[c[-1]] >= 0: c.append(int(P[c[-1]]))
        if len(c) > 3: out.append(LineString([((q % w + .5) * k + x0, (q // w + .5) * k + z0) for q in c]).simplify(.12))
    for q in goals: way(near(q[0], q[1]))
    for r in reg:
        m = np.flatnonzero(shapely.contains_xy(r[1], X, Z))
        if not len(m): continue
        for j in rg.choice(m, min(len(m), 4 if r[0] != 'hall' else 10), replace=False):
            way(F[j])
    return [q.buffer(.62) for q in getattr(unary_union(out), 'geoms', [unary_union(out)])] if out else []
def fill(rg, L, T, reg, room, items, occ, keep, runs, near, put, near_, gate, SIZE, segs, land):
    K = {k: v[3] for k, v in SIZE.items() if len(v) > 3}; got = {}; ct, st = (math.cos(-.2793), -math.sin(-.2793)) if T == 't1' else (1., 0.); ang = math.atan2(-st, ct) if T == 't1' else 0.
    pick = lambda q: q[int(rg.integers(0, len(q)))]; kind = lambda k: int(rg.integers(0, K.get(k, 1))); note = lambda k: got.__setitem__(k, got.get(k, 0) + 1); inroom = lambda i, k: [q for q in items if q[0] in k and room[i].contains(Point(q[1], q[2]))]
    seen = {}; ways = clear_ways(reg, occ, segs, rg, gate); n0 = len(keep); keep += ways
    def far(k, p, r): return all(math.hypot(p[0] - q[0], p[1] - q[1]) > r for q in seen.get(k, ()))
    def one(k, x, z, a, i, pad=.12, v=None, apart=0, inn=0):
        if apart and not far(k, (x, z), apart) or near_((x, z), gate, 3.2): return False
        if not put(k, x, z, a, kind(k) if v is None else v, room=room[i].buffer(-inn) if inn else room[i], pad=pad): return False
        note(k); seen.setdefault(k, []).append((x, z)); return True
    def wall(i, k, n, apart=9, pad=.14, v=None):                               # n of a kind with their backs to the walls of space i
        if k == 'pot' and rg.random() < .55: k = pick(('potplant', 'moneytree', 'woodplanter', 'moneytree', 'potplant'))
        w, d = SIZE[k][:2]; hung = SIZE[k][4] == 1; L_ = [q for q in runs[i] if q[0] > w + .7 and not (hung and q[3])]; ok = 0; W = np.array([q[0] for q in L_])
        for _ in range(n * 16):
            if ok >= n or not L_: break
            dd, u, q, _f = L_[int(rg.choice(len(L_), p=W / W.sum()))]; s = float(rg.uniform(w / 2 + .3, dd - w / 2 - .3)); t = ((q[0] - u[0]) / dd, (q[1] - u[1]) / dd); m = (-t[1], t[0]); o = .075 if hung else d / 2 + .09 + (.72 if k in ('gelato', 'pretzel', 'bakery') else 0)   # (somebody serves behind those)
            ok += one(k, u[0] + t[0] * s + m[0] * o, u[1] + t[1] * s + m[1] * o, math.atan2(*m), i, pad, v, apart)
        return ok
    def row(i, k, n, gap=.12, pad=.1, vs=None, apart=20):                      # n beside each other against a wall
        w, d = SIZE[k][:2]; W = n * w + (n - 1) * gap; L_ = [q for q in runs[i] if q[0] > W + .8]
        for _ in range(40):
            if not L_: return False
            dd, u, q, _f = pick(L_); s = float(rg.uniform(W / 2 + .3, dd - W / 2 - .3)); t = ((q[0] - u[0]) / dd, (q[1] - u[1]) / dd); m = (-t[1], t[0]); o = d / 2 + .1; c = (u[0] + t[0] * s + m[0] * o, u[1] + t[1] * s + m[1] * o); a = math.atan2(*m)
            if not far('row' + k, c, apart) or near_(c, gate, 3.6): continue
            G = [(c[0] + t[0] * e, c[1] + t[1] * e) for e in ((j - (n - 1) / 2) * (w + gap) for j in range(n))]; n0, o0 = len(items), len(occ)
            if all(put(k, *p, a, vs[j % len(vs)] if vs else kind(k), room=room[i], pad=pad if n == 1 else min(pad, gap * .9)) for j, p in enumerate(G)): seen.setdefault('row' + k, []).append(c); got[k] = got.get(k, 0) + n; return True
            del items[n0:]; del occ[o0:]
        return False
    def by(i, k, n, S, dist=(.05, .5), turn=None, pad=.08, v=None):              # n of a kind beside others
        P = inroom(i, S); ok = 0
        for _ in range(n * 14):
            if ok >= n or not P: break
            q = pick(P); w, d = SIZE[q[0]][:2]; e = int(rg.integers(0, 4)); r = (w if e % 2 else d) / 2 + max(SIZE[k][:2]) / 2 + float(rg.uniform(*dist)); a = q[3] + e * math.pi / 2; s = float(rg.uniform(-.4, .4)) * (d if e % 2 else w)
            p = (q[1] + math.sin(a) * r + math.cos(a) * s, q[2] + math.cos(a) * r - math.sin(a) * s); ok += one(k, *p, float(rg.uniform(-3.14, 3.14)) if turn is None else q[3] + turn, i, pad, v)
        return ok
    def group(i, x, z, a, Q, pad=.9):                                            # a set: [(name, across, along, turn, kind)] about a spot, all of it or nothing
        c, s = math.cos(a), math.sin(a); n0, o0 = len(items), len(occ); P = [(k, x + u * c + w * s, z - u * s + w * c, a + b, v) for k, u, w, b, v in Q]
        from shapely.ops import unary_union
        hull = unary_union([box_(q[1], q[2], q[3], *SIZE[q[0]][:2]) for q in P]).convex_hull.buffer(pad)
        if not room[i].covers(hull) or any(hull.intersects(o) for o in occ) or any(hull.intersects(k) for k in keep): return False
        for k, px, pz, b, v in P:
            if not put(k, px, pz, b, kind(k) if v is None else v, room=room[i], pad=0, force=True): del items[n0:]; del occ[o0:]; return False
            note(k)
        return True
    def box_(x, z, a, w, d):
        from shapely.geometry import Polygon
        s, c = math.sin(a), math.cos(a); return Polygon([(x + lx * c + lz * s, z - lx * s + lz * c) for lx, lz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    H = math.pi / 2; N = None
    SETS = {  # what stands in the middle of a hall, together
        'sofas': [('rug', 0, 0, 0, N), ('sofa3', 0, -1.55, 0, N), ('armchair', -1.75, .35, H, N), ('armchair', 1.75, .35, -H, N), ('coffeetable', 0, 0, 0, 0), ('floorlamp', -1.7, -1.6, .4, N)],
        'rug2': [('rug', 0, 0, 0, N), ('sofa3', 0, 1.6, math.pi, N), ('sofa3', 0, -1.6, 0, N), ('coffeetable', 0, 0, 0, 0), ('planterscreen', 2.1, 0, H, 0)],
        'island': [('islandseat', 0, 0, .3, 0)], 'curves': [('curvebench', 0, -.95, 0, 0), ('curvebench', 0, .95, math.pi, 0), ('sidetable', 0, 0, 0, N)],
        'plane': [('planecase', 0, 0, 0, 0), ('ropes', 0, 1.3, 0, 0), ('ropes', 0, -1.3, math.pi, 0)], 'aviator': [('aviator', 0, 0, 0, 0), ('ropes', 0, 1.3, 0, 0)], 'whale': [('whaletail', 0, 0, 0, 0)], 'letters': [('sanletters', 0, 0, 0, 0)],
        'info': [('totem', 0, -.7, math.pi, 0), ('maptable', 0, .75, 0, 0), ('leaflets', 1.3, 0, H, 0), ('sanitizer', -1.0, 0, -H, 0)], 'board': [('fidsstand', 0, 0, 0, 0), ('binround', 1.15, 0, 0, N)],
        'lit': [('lightbox', 0, 0, 0, N)], 'ads': [('adtotem', 0, .24, 0, N), ('adtotem', 0, -.24, math.pi, N)], 'globe': [('coinfunnel', 0, 0, 0, 0), ('donation', .95, .2, .4, 0)],
        'knead': [('massage', -1.1, 0, 0, 0), ('massage', 0, 0, 0, 0), ('massage', 1.1, 0, 0, 0), ('planterscreen', 0, -1.35, 0, 0)], 'games': [('arcade', -.8, -.5, math.pi, 0), ('arcade', 0, -.5, math.pi, 1), ('arcade', .8, -.5, math.pi, 2), ('claw', -.6, .55, 0, 0), ('pinball', .55, .8, 0, 0)],
        'music': [('piano', 0, 0, 0, 0), ('plant', -1.55, -.1, H, 1)], 'play': [('playset', 0, -.6, 0, 0), ('foamcubes', -1.2, 1.5, .3, 0), ('beadmaze', .9, 1.4, -.2, 0)], 'chess': [('chess', 0, 0, 0, 0), ('pot', 1.25, 0, 0, N)], 'foos': [('foosball', 0, 0, 0, 0)],
        'power': [('chargepole', 0, 0, .3, 0)], 'sleep': [('sleeppod', -1.15, 0, 0, 0), ('sleeppod', 0, 0, 0, 0), ('sleeppod', 1.15, 0, 0, 0)], 'pods': [('quietpod', -.62, 0, 0, 0), ('quietpod', .62, 0, 0, 1)],
        'shine': [('shoeshine', 0, 0, 0, 0)], 'photo': [('photobooth', 0, 0, 0, 0), ('coinride', 1.6, .1, 0, 0)], 'buggy': [('buggy', 0, 0, 0, 0)], 'robot': [('scrubber', 0, 0, .3, 0), ('sandwich', .2, 1.8, .4, 0)], 'fixing': [('steps', 0, 0, .2, 0), ('barrierworks', 0, 1.6, 0, 0), ('cone', 1.2, .9, 0, 0), ('cone', -1.2, .9, 0, 0), ('cone', 0, -1.3, 0, 0)],
        'flowers': [('flowerstand', 0, 0, 0, 0)], 'corn': [('popcorn', 0, 0, 0, 0)], 'money': [('exchange', 0, 0, 0, 0), ('queuepair', 0, 1.7, 0, 0)], 'wrap': [('wrapper', 0, 0, 0, 0), ('scale', 1.4, .1, 0, N)], 'weigh': [('scale', -.45, 0, 0, 0), ('scale', .45, 0, 0, 1), ('binround', 1.15, 0, 0, N)], 'bell': [('bellcart', 0, 0, .3, 0)],
        'club': [('rug', 0, 0, 0, N), ('leathersofa', 0, -1.5, 0, 0), ('loungechair', -1.7, .3, H, N), ('loungechair', 1.7, .3, -H, N), ('marbletable', 0, 0, 0, N), ('moneytree', -1.6, -1.5, 0, N)], 'bronze': [('bronze', 0, 0, 0, N)], 'ship': [('shipcase', 0, 0, 0, 0)], 'coffee': [('coffeecart', 0, 0, 0, 0), ('binround', 1.25, 0, 0, N)], 'lost': [('lostshelf', -.6, 0, 0, 0), ('lostshelf', .6, 0, 0, 1)],
        'heap': [('bagheap', 0, 0, .5, N)], 'surf': [('surfrack', 0, 0, 0, 0)], 'boxes': [('platform', 0, 0, .2, 0), ('boxes', 1.15, .1, -.2, N)], 'green': [('pot', 0, 0, 0, N), ('pot', .75, .3, 1, N), ('pot', .3, -.65, 2, N)], 'beans': [('rug', 0, 0, 0, N), ('beanbag', -.75, -.4, .6, N), ('beanbag', .75, -.3, -.6, N), ('beanbag', 0, .8, math.pi, N), ('sidetable', 0, -.05, 0, N)]}
    AIR_ = ['club', 'bronze', 'ship', 'coffee', 'sofas', 'games', 'lit', 'island', 'plane', 'power', 'rug2', 'knead', 'curves', 'photo', 'ads', 'shine', 'music', 'corn', 'whale', 'pods', 'info', 'buggy', 'chess', 'globe', 'beans', 'sleep', 'green', 'surf', 'flowers', 'play', 'aviator', 'robot', 'foos', 'letters', 'board', 'money']
    LAND_ = ['club', 'bronze', 'ship', 'coffee', 'wrap', 'info', 'lit', 'letters', 'island', 'bell', 'weigh', 'curves', 'money', 'ads', 'sofas', 'green', 'whale', 'board', 'flowers', 'photo', 'heap', 'globe', 'aviator', 'fixing', 'power', 'shine', 'plane']
    BAG_ = ['lost', 'bronze', 'coffee', 'heap', 'bell', 'curves', 'lit', 'boxes', 'island', 'surf', 'weigh', 'info', 'ads', 'green', 'robot', 'sofas', 'money', 'letters', 'heap']
    # ---- the open floors: a set wherever one fits with a walk of two metres and more round it
    for i, r in sorted(enumerate(reg), key=lambda q: -q[1][1].area):
        if r[0] not in ('hall', 'bag', 'wait', 'ticket') or r[1].area < 60: continue
        seq = BAG_ if r[0] == 'bag' else ['sofas', 'beans', 'play', 'rug2', 'chess', 'foos', 'knead', 'games'] if r[0] == 'wait' else LAND_ if r[2] in land or L == 0 else AIR_; b = r[1].bounds; g = 2.0; cx, cz = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; nn = int(max(b[2] - b[0], b[3] - b[1]) / g / 1.6) + 2; spots = []; core = room[i].buffer(-1.5)
        if core.is_empty: continue
        for p in range(-nn, nn + 1):
            for q in range(-nn, nn + 1): x, z = cx + (p * ct + q * st) * g, cz + (-p * st + q * ct) * g; core.contains(Point(x, z)) and spots.append((x, z))
        most = r[1].area / (62 if r[0] != 'wait' else 40); n = 0; big = lambda w: -sum(SIZE[q[0]][0] * SIZE[q[0]][1] for q in SETS[w]); apart = 34 if len(seq) > 10 else 9
        for lap in range(3):                                                   # the large ones first, while there is room; then again, until the floor has enough
            for w in sorted(dict.fromkeys(seq), key=big):
                for _ in range(MOST.get(w, 99) // (2 if MOST.get(w, 99) > 3 and lap == 0 else 1)):
                    if n >= most or HAD.get((T, L, w), 0) >= MOST.get(w, 99): break
                    for j in rg.permutation(len(spots))[:260]:
                        x, z = spots[j]
                        if far('set', (x, z), 5.2) and far('set' + w, (x, z), apart) and not near_((x, z), gate, 5) and group(i, x, z, ang + float(rg.integers(0, 4)) * H, SETS[w], 1.35 if r[0] != 'wait' else .9): seen.setdefault('set', []).append((x, z)); seen.setdefault('set' + w, []).append((x, z)); n += 1; HAD[T, L, w] = HAD.get((T, L, w), 0) + 1; note('= ' + w); break
                    else: break
    # ---- against walls and columns, by the seats, in the shops
    COLS = ['binround', 'sanitizer', 'survey', 'binpedal', 'posterstand', 'rollup', 'pot', 'leaflets', 'donation', 'suggest', 'phonelockers', 'binround', 'pot', 'totem', 'chaise', 'coffeevend', 'postcards', 'cart', 'umbrellas', 'pot', 'adtotem', 'helppoint', 'magazine']
    LEFT = ['backpack', 'tote', 'duffel', 'laptopbag', 'shopbag', 'petcrate', 'guitar', 'hikepack', 'case', 'cabincase', 'strollerfold', 'dutybag', 'hatbox', 'oldcase', 'coolbox', 'golfbag', 'surfbag', 'backpack', 'shopbag', 'case']
    for i, r in enumerate(reg):
        k, A = r[0], r[1].area; few = lambda every: int(A / every + rg.random()); air = r[2] not in land and L == 1
        if k in ('hall', 'bag', 'ticket'):
            if A > 300:
                row(i, 'massage', 4, .16); row(i, 'phonelockers', 2); row(i, 'lockers', 2)
                if air or k == 'hall': row(i, 'arcade', 3, .1, vs=(0, 1, 2)) and wall(i, 'changer', 1, 30); row(i, 'claw', 2)
            for q, every, apart in (('extbox', 420, 14), ('aedbox', 900, 30), ('corkboard', 700, 24), ('poster', 160, 4), ('payphones', 900, 26), ('filler', 700, 24), ('coffeevend', 800, 22), ('leaflets', 600, 18), ('photobooth', 1500, 40), ('hosebox', 1300, 40), ('alarmpull', 800, 24), ('toolcart', 2200, 50), ('handtruck', 1800, 40), ('crates', 1800, 40), ('mopcorner', 2200, 50), ('lifering', 2600, 60), ('bronze', 2000, 40), ('helppoint', 1100, 30), ('umbrellas', 1500, 40), ('worldclocks', 2200, 60), ('bookswap', 2000, 50), ('surfrack', 2600, 60), ('aquarium', 2600, 60), ('binround', 420, 12), ('sofa3', 700, 20), ('pot', 260, 7), ('curvebench', 800, 20), ('suggest', 1500, 40), ('posterstand', 600, 16), ('wallclock', 1100, 30)): wall(i, q, few(every), apart)
            if k == 'bag': wall(i, 'lostfound', 2, 30); wall(i, 'bellcart', 2, 12); by(i, 'surfbag', 2, ('belt',), (.5, 1.6)); by(i, 'golfbag', 3, ('belt', 'col'), (.4, 1.4)); by(i, 'parcel', 4, ('belt', 'col'), (.4, 1.4)); by(i, 'case', 8, ('belt', 'col', 'bench2'), (.4, 1.6)); by(i, 'duffel', 4, ('belt', 'col'), (.4, 1.6))
            for q in inroom(i, ('col',)):                                      # round the columns: nobody walks there anyway
                for e in rg.permutation(4)[:int(rg.integers(1, 4))]:
                    w = pick(COLS); w = 'pot' if w == 'magazine' else w; a = q[3] + e * H; o = .45 + SIZE[w][1] / 2; one(w, q[1] + math.sin(a) * o, q[2] + math.cos(a) * o, a, i, .0, N, 11)
        elif k == 'gate':
            wall(i, 'binround', 1); wall(i, 'pot', 2, 5); wall(i, 'poster', 2, 4); wall(i, 'extbox', 1, 14); row(i, 'rocker', 2, .35, apart=14); by(i, 'sizer', 1, ('desk',), (.15, .6), 0.); by(i, 'queuepair', 1, ('desk',), (.7, 1.2), H); wall(i, 'viewer', 1); by(i, pick(LEFT), few(26), ('bench2', 'bench'), (.02, .3))
            for _ in range(few(20)): by(i, pick(LEFT), 1, ('bench2', 'bench'), (.02, .35))
            q = pick(('chaise', 'beanbag', 'chargepole', 'beadmaze', 'foamcubes', 'sidetable', 'umbrellas', 'adtotem', 'coffeevend', 'curvebench')); wall(i, q, 2 if q in ('chaise', 'beanbag') else 1, 1.6)
        elif k == 'wait': wall(i, 'magrack', 1); wall(i, 'pot', 2, 4); wall(i, 'coffeevend', 1); wall(i, 'bookswap', 1); by(i, 'sidetable', 4, ('armchair',), (.05, .2))
        elif k == 'dine':
            for q, n in (('condiments', 3), ('trayreturn', 3), ('highchair', 3), ('binfull', 2), ('pot', 5), ('binround', 3), ('fridge', 1)): wall(i, q, n + few(260) - 1, 5)
            for _ in range(few(60)): by(i, pick(('highchair', 'pot', 'chalkboard', 'condiments', 'planterscreen', 'planterscreen', 'floorlamp')), 1, ('table', 'table4'), (.35, .9), 0.)
            for _ in range(few(70)): by(i, pick(LEFT), 1, ('table', 'table4'), (.0, .3))
        elif k == 'terrace':
            for q in ('planterscreen', 'viewer', 'binround', 'pot', 'rocker', 'pot', 'planterscreen', 'viewer'): wall(i, q, 1 + few(300), 4)
            by(i, 'petrelief', 1, ('table', 'table4', 'armchair'), (1.4, 3.), 0.)
        elif k == 'tsa': wall(i, 'binfull', 3, 5); wall(i, 'pot', 1); wall(i, 'aedbox', 1); wall(i, 'extbox', 1); wall(i, 'survey', 1); wall(i, 'bench', 2, 4); wall(i, 'filler', 1); wall(i, 'platform', 1)
        elif k == 'wc': wall(i, 'towels', 2, 2); wall(i, 'dryer', 3, 1.4); wall(i, 'babytable', 1, 9, .6); wall(i, 'binpedal', 1, 2, .5); rg.random() < .4 and wall(i, 'mopbucket', 1, 9, .55)
        elif k == 'lounge':
            for q, n in (('aquarium', 1), ('piano', 1), ('winerack', 1), ('coffeevend', 1), ('magrack', 1), ('pot', 4), ('floorlamp', 3), ('sofa3', 2), ('leathersofa', 2), ('loungechair', 4), ('shipcase', 1), ('bronze', 1), ('bookswap', 1), ('chaise', 1)): wall(i, q, n, 2.4)
            by(i, 'sidetable', 5, ('armchair', 'sofa3'), (.05, .2)); by(i, 'floorlamp', 2, ('armchair',), (.1, .3)); by(i, pick(LEFT), 3, ('armchair',), (.05, .3))
        elif k == 'food':
            for q in rg.permutation(['fridge', 'bakery', 'gelato', 'winerack', 'coolshelf', 'pot', 'binround', 'highchair', 'pretzel', 'urns_'])[:5]: q in SIZE and wall(i, str(q), 1)
            by(i, 'chalkboard', 1, ('fcount',), (1.2, 2.2), 0.); by(i, 'condiments', 1, ('fcount', 'table'), (.6, 1.8), 0.)
        elif k == 'shop':
            sort = {q[4] for q in inroom(i, ('shelf', 'gond', 'rack'))}; Q = ['baskets', 'pot'] + (['bookspinner', 'booktable', 'newsstand', 'magrack'] if sort & {1, 6} else []) + (['shirttable', 'mannequin', 'mannequin', 'clothesrack', 'hatstand', 'mirror_'] if 2 in sort else []) + (['fridge', 'coolshelf', 'postcards', 'newsstand', 'flowerstand'] if 0 in sort else []) + (['hooks', 'jewelcase'] if 3 in sort else []) + (['plushbin', 'pillowtree', 'postcards', 'hatstand', 'surfrack', 'jewelcase'] if 4 in sort else []) + (['sunglasses', 'sunglasses', 'perfume'] if 5 in sort else [])
            for q in rg.permutation(Q): q in SIZE and (wall(i, str(q), 1, 1, .5 if not SIZE[q][4] else .05) or by(i, str(q), 1, ('gond', 'rack', 'till', 'shelf'), (.75, 1.3), 0., .72))
    del keep[n0:]
    print('   filled', L, sum(v for k, v in got.items() if k[0] != '='), 'things of', len([k for k in got if k[0] != '=']), 'sorts;', {k[2:]: v for k, v in got.items() if k[0] == '='}); return got
