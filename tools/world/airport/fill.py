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
HAD = {}   # how many of each island a floor has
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
def fill(rg, L, T, reg, room, items, occ, keep, runs, near, put, near_, gate, SIZE, segs, land, doors, ends, nb):
    K = {k: v[3] for k, v in SIZE.items() if len(v) > 3}; got = {}; ct, st = (math.cos(-.2793), -math.sin(-.2793)) if T == 't1' else (1., 0.); ang = math.atan2(-st, ct) if T == 't1' else 0.
    pick = lambda q: q[int(rg.integers(0, len(q)))]; kind = lambda k: int(rg.integers(0, K.get(k, 1))); note = lambda k: got.__setitem__(k, got.get(k, 0) + 1); inroom = lambda i, k: [q for q in items if q[0] in k and room[i].contains(Point(q[1], q[2]))]
    HAND = ['backpack'] * 5 + ['tote'] * 4 + ['cabincase'] * 4 + ['laptopbag'] * 3 + ['shopbag'] * 3 + ['duffel', 'duffel', 'dutybag', 'dutybag']   # what goes into a cabin; surfboards, golf bags and big cases were handed in downstairs
    LEFT = HAND + ['petcrate', 'guitar', 'hikepack', 'strollerfold', 'hatbox']   # (now and then)
    H = math.pi / 2; seen = {}; n0 = len(keep); cur_w = lambda q: q['order'][-1] if q.get('order') else ''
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
            q = pick(P); w, d = SIZE[q[0]][:2]; e = pick((0, 0, 1, 3)) if k in LEFT else int(rg.integers(0, 4));   # (a bag stands before its owner's seat or beside it, not behind)
            r = (w if e % 2 else d) / 2 + max(SIZE[k][:2]) / 2 + float(rg.uniform(*dist)); a = q[3] + e * math.pi / 2; s = float(rg.uniform(-.4, .4)) * (d if e % 2 else w)
            p = (q[1] + math.sin(a) * r + math.cos(a) * s, q[2] + math.cos(a) * r - math.sin(a) * s); ok += one(k, *p, q[3] + H * int(rg.integers(0, 4)) * (k not in LEFT) + float(rg.normal(0, .12)) if turn is None else q[3] + turn, i, pad, v)
        return ok
    def box_(x, z, a, w, d):
        from shapely.geometry import Polygon
        s, c = math.sin(a), math.cos(a); return Polygon([(x + lx * c + lz * s, z - lx * s + lz * c) for lx, lz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    N = None; arrive = [(k.centroid.x, k.centroid.y) for k in ends] + [d['p'] for d in doors if d['k'] == 'curb']; curb = [d['p'] for d in doors if d['k'] == 'curb']; belts = [(q[1], q[2]) for q in items if q[0] == 'belt']
    # the islands: what stands together in the middle of a hall. Local x runs along the hall, z looks across it; [(name, x, z, turn, kind)]
    ends_ = lambda x, k='woodplanter': [(k, -x, 0, H, N), (k, x, 0, H, N)]; view = lambda x: [('bench', -x, 0, H, 0), ('bench', x, 0, -H, 0)]
    SETS = {
        'info': [('sanitizer', -3.1, 0, 0, 0), ('fidsstand', -2.0, 0, 0, 0), ('totem', -.6, 0, 0, 0), ('maptable', .65, 0, 0, 0), ('leaflets', 1.75, 0, 0, 0), ('helppoint', 2.5, 0, 0, 0), ('binround', 3.1, 0, 0, N)],
        'assist': [('buggy', -2.0, 0, H, 0), ('wheel', .6, 0, 0), ('wheel', 1.5, 0, 0), ('wheel', 2.4, 0, 0), ('helppoint', 3.2, 0, 0, 0)],
        'seats': [('bench2', -1.42, 0, 0, 1), ('bench2', 1.42, 0, 0, 2), *ends_(3.35), ('binround', -4.1, 0, 0, N)], 'power': [('bench2', -2.35, 0, 0, 0), ('chargepole', 0, 0, 0, 0), ('bench2', 2.35, 0, 0, 0), ('binround', 4.1, 0, 0, N)],
        'sofas': [('rug', 0, 0, 0, N), ('sofa3', 0, -1.6, 0, N), ('sofa3', 0, 1.6, math.pi, N), ('coffeetable', 0, 0, 0, 0), *ends_(2.05, 'planterscreen')], 'club': [('rug', 0, 0, 0, N), ('leathersofa', 0, -1.55, 0, 0), ('loungechair', -.75, 1.6, math.pi, N), ('loungechair', .75, 1.6, math.pi, N), ('marbletable', 0, 0, 0, N), *ends_(2.1, 'moneytree')],
        'island': [('islandseat', -2.1, 0, 0, 0), ('moneytree', 0, 0, 0, N), ('islandseat', 2.1, 0, 0, 0), ('binround', 3.6, 0, 0, N)], 'curves': [('curvebench', -1.6, -.95, 0, 0), ('curvebench', -1.6, .95, math.pi, 0), ('sidetable', -1.6, 0, 0, N), ('curvebench', 1.6, -.95, 0, 0), ('curvebench', 1.6, .95, math.pi, 0), ('sidetable', 1.6, 0, 0, N)],
        'pods': [('quietpod', -2.9, 0, 0, 0), ('quietpod', -1.7, 0, 0, 1), ('chargepole', 0, 0, 0, 0), ('quietpod', 1.7, 0, 0, 0), ('quietpod', 2.9, 0, 0, 1)], 'sleep': [*(('sleeppod', x, 0, 0, 0) for x in (-1.8, -.6, .6, 1.8)), *ends_(2.95, 'planterscreen')], 'knead': [*(('massage', x, z, t, 0) for z, t in ((.95, 0), (-.95, math.pi)) for x in (-1.1, 0, 1.1)), *ends_(2.25, 'planterscreen')],
        'play': [('planterscreen', -3.5, 0, H, 0), ('playset', -1.4, 0, 0, 0), ('foamcubes', 1.1, -.6, 0, 0), ('beadmaze', 1.1, .8, 0, 0), ('coinride', 2.5, 0, 0, 0), ('bench', 3.7, 0, -H, 0)], 'games': [('arcade', -1.6, .5, 0, 0), ('arcade', -.8, .5, 0, 1), ('arcade', 0, .5, 0, 2), ('claw', .92, .5, 0, 0), ('pinball', -1.3, -.85, math.pi, 0), ('pinball', -.4, -.85, math.pi, 0), ('photobooth', .95, -.6, math.pi, 0), ('binround', 2.1, 0, 0, N)],
        'plane': [('planecase', 0, 0, 0, 0), ('ropes', 0, 1.35, 0, 0), ('ropes', 0, -1.35, math.pi, 0), *view(3.0)], 'whale': [('whaletail', 0, 0, 0, 0), ('ropes', 0, 1.5, 0, 0), ('ropes', 0, -1.5, math.pi, 0), *view(3.2)], 'aviator': [('aviator', 0, 0, 0, 0), ('ropes', 0, 1.35, 0, 0), ('ropes', 0, -1.35, math.pi, 0), *view(3.0)], 'bronze': [('bronze', 0, 0, 0, N), *view(2.7)], 'ship': [('shipcase', -.7, 0, 0, 0), ('shipcase', .7, 0, math.pi, 0), *view(2.9)],
        'globe': [('coinfunnel', -.4, 0, 0, 0), ('donation', .7, 0, 0, 0), *view(2.6)], 'music': [('planterscreen', -2.0, 0, H, 0), ('piano', 0, 0, 0, 0), ('curvebench', 2.6, 0, -H, 0)], 'chess': [('chess', -1.2, 0, 0, 0), ('chess', 1.2, 0, 0, 0), *ends_(2.7)], 'beans': [('rug', 0, 0, 0, N), ('beanbag', -.85, -.75, .7, N), ('beanbag', .85, -.75, -.7, N), ('beanbag', 0, .9, math.pi, N), ('sidetable', 0, -.1, 0, N), *ends_(2.0, 'planterscreen')], 'foos': [('foosball', 0, 0, 0, 0), *ends_(1.6)],
        'coffee': [('chalkboard', -2.2, .1, 0, 0), ('coffeecart', -.8, 0, 0, 0), ('condiments', .85, 0, 0, 0), ('binround', 1.8, 0, 0, N), ('cafetable', 3.1, 0, 0, N), ('cafechair', 3.1, .8, math.pi, N), ('cafechair', 3.1, -.8, 0, N)], 'eat': [('trayreturn', -3.2, 0, 0, 0), ('table4', -1.6, 0, 0, 1), ('table4', .8, 0, 0, 2), ('condiments', 2.6, 0, 0, 0), ('highchair', 3.6, 0, 0, 0)], 'corn': [('popcorn', -.95, 0, 0, 0), ('gelato', .8, 0, 0, 0), ('binround', 2.0, 0, 0, N), ('sandwich', -2.1, .1, 0, 0)],
        'stand': [('stand', 0, 0, 0, 'n'), ('binround', 1.85, .5, 0, N), ('pot', -2.15, 0, 0, N)], 'flowers': [('flowerstand', 0, 0, 0, 0), ('postcards', 1.15, 0, 0, 0), ('pot', -1.6, 0, 0, N)], 'letters': [('sanletters', 0, 0, 0, 0), *ends_(2.3)], 'ads': [('adtotem', 0, .24, 0, N), ('adtotem', 0, -.24, math.pi, N), *view(1.9)], 'lit': [('lightbox', 0, 0, 0, N), *ends_(1.6)],
        'pack': [('platform', -2.9, 0, 0, 0), ('scale', -1.8, 0, 0, 0), ('scale', -1.0, 0, 0, 1), ('wrapper', .45, 0, 0, 0), ('binfull', 1.8, 0, 0, 0), ('sizer', 2.7, 0, 0, 0)], 'money': [('exchange', -.6, 0, 0, 0), ('queuepair', -.6, 1.75, 0, 0), ('atm', .95, .2, 0), ('atm', 1.75, .2, 0), ('binround', 2.5, .2, 0, N)], 'bell': [('queuepost', -2.1, 0, 0, 0), ('bellcart', -1.35, 0, 0, 0), ('bellcart', 0, 0, 0, 0), ('bellcart', 1.35, 0, 0, 0), ('queuepost', 2.1, 0, 0, 0)],
        'trolleys': [('carts', -1.05, 0, 0), ('carts', 0, 0, 0), ('carts', 1.05, 0, 0), ('queuepost', -1.8, 1.5, 0, 0), ('queuepost', 1.8, 1.5, 0, 0)], 'meet': [('flags', -2.6, 0, 0, 0), ('flowerstand', -1.0, 0, 0, 0), ('islandseat', 1.1, 0, 0, 0), ('survey', 2.6, 0, 0, 0)],
        'lost': [('lostshelf', -.6, -1.55, 0, 0), ('lostshelf', .6, -1.55, 0, 1), ('info', 0, .3, 0), ('queuepair', 0, 2.0, 0, 0), ('lostfound', 2.1, -1.5, 0, 0), ('bagheap', -2.2, -1.2, 0, N)], 'large': [('surfrack', -1.7, 0, 0, 0), ('golfbag', -.4, 0, 0, 0), ('golfbag', .15, 0, 0, 0), ('petcrate', .8, 0, 0, 0), ('guitar', 1.4, 0, 0, 0), ('sandwich', 2.2, 0, 0, 0)],
        'fixing': [('steps', 0, 0, 0, 0), ('barrierworks', 0, 1.6, 0, 0), ('barrierworks', 0, -1.6, math.pi, 0), ('cone', 1.4, .9, 0, 0), ('cone', -1.4, .9, 0, 0), ('cone', 1.4, -.9, 0, 0), ('cone', -1.4, -.9, 0, 0)]}
    # where each belongs: [how willingly anywhere, {beside what: how much more}, at most on one floor, this far from its like]
    AIR_ = {'info': [0, {'arrive': 9, 'tsa': 6}, 7, 34], 'assist': [0, {'tsa': 5, 'arrive': 3, 'gate': 1.5}, 4, 70], 'seats': [3.2, {'gate': 1, 'shop': .6, 'wc': 1.5}, 99, 12], 'power': [2.6, {'gate': 1.6}, 12, 24], 'sofas': [2.2, {'gate': 1, 'lounge': 1}, 9, 40], 'club': [1.4, {'lounge': 5, 'shop': .8}, 5, 60], 'island': [2.4, {'shop': 1, 'food': .5}, 9, 30], 'curves': [2.0, {'gate': .6}, 8, 40], 'pods': [1.6, {'gate': 1.5}, 4, 80], 'sleep': [1, {'gate': 1.8}, 2, 140], 'knead': [1.7, {'gate': 1.3}, 4, 90], 'play': [1.6, {'wc': 2.4, 'food': 1}, 3, 110], 'games': [1.4, {'food': 2.2}, 3, 110],
        'plane': [2, {'tsa': 1.5}, 2, 120], 'whale': [2.3, {'tsa': 2}, 1, 0], 'aviator': [2.2, {'tsa': 1.4}, 1, 0], 'bronze': [1.9, {}, 5, 60], 'ship': [1.8, {}, 2, 120], 'globe': [1.4, {'wc': 1, 'food': .6}, 2, 120], 'music': [1.4, {'dine': 7, 'food': 1.4}, 1, 0], 'chess': [1.3, {'gate': 1}, 2, 120], 'coffee': [1.4, {'gate': 1.7, 'arrive': .8}, 5, 60], 'eat': [0, {'food': 5.2, 'dine': 2}, 9, 18], 'corn': [1, {'food': 1.8, 'gate': .8}, 3, 90], 'stand': [2.2, {'shop': 2}, 9, 28], 'flowers': [1, {'shop': 1.6}, 2, 120], 'ads': [1.4, {}, 6, 50], 'lit': [1.3, {}, 6, 50], 'letters': [2, {'tsa': 1}, 1, 0], 'fixing': [1.1, {}, 1, 0]}
    LAND_ = {'info': [0, {'arrive': 9}, 6, 36], 'assist': [0, {'door': 4, 'ticket': 1}, 2, 90], 'pack': [0, {'ticket': 6}, 5, 34], 'bell': [0, {'door': 5}, 3, 60], 'trolleys': [0, {'door': 4.6}, 4, 50], 'money': [.6, {'door': 3.6}, 2, 90], 'flowers': [.8, {'door': 2.4}, 2, 90], 'coffee': [1.6, {'arrive': 1.6}, 4, 60], 'seats': [3.2, {}, 99, 12], 'power': [2.4, {}, 5, 40], 'island': [2.4, {}, 6, 34], 'curves': [2.1, {}, 5, 40], 'sofas': [2, {}, 4, 60], 'letters': [2.2, {'door': 2}, 1, 0], 'whale': [2.2, {}, 1, 0], 'aviator': [2, {}, 1, 0], 'plane': [1.9, {}, 1, 0], 'bronze': [1.9, {}, 3, 70], 'ship': [1.8, {}, 1, 0], 'globe': [1.4, {}, 1, 0], 'ads': [1.5, {}, 5, 50], 'lit': [1.4, {}, 5, 50], 'club': [1.2, {}, 2, 90], 'fixing': [1.1, {}, 1, 0]}
    BAG_ = {'info': [0, {'arrive': 8}, 5, 36], 'meet': [.5, {'door': 5}, 2, 80], 'trolleys': [.6, {'door': 3, 'belt': 3.6}, 6, 34], 'lost': [2.6, {'belt': 3.4}, 1, 0], 'large': [2.2, {'belt': 3.6}, 2, 90], 'money': [.6, {'door': 3}, 1, 0], 'coffee': [1.5, {'door': 1.6}, 2, 90], 'flowers': [.6, {'door': 2}, 1, 0], 'seats': [3.2, {'belt': 1}, 99, 12], 'island': [2.4, {}, 5, 34], 'curves': [2.2, {}, 4, 40], 'sofas': [1.6, {}, 2, 80], 'bell': [.8, {'door': 2.6}, 2, 80], 'letters': [2, {'door': 1}, 1, 0], 'bronze': [1.9, {}, 2, 80], 'ads': [1.5, {}, 5, 45], 'lit': [1.4, {}, 4, 50], 'power': [2, {}, 3, 50], 'fixing': [1, {}, 1, 0]}
    WAIT_ = {'sofas': [3, {}, 3, 9], 'beans': [2.6, {}, 2, 12], 'foos': [2.4, {}, 1, 0], 'chess': [2.4, {}, 1, 0], 'power': [2, {}, 2, 12]}
    FRONTED = {'info': arrive, 'assist': arrive, 'pack': None, 'money': curb, 'lost': arrive, 'coffee': arrive, 'flowers': arrive, 'meet': curb, 'large': belts}
    rim = lambda g: unary_union([q.boundary for q in getattr(g, 'geoms', [g]) if hasattr(q, 'exterior')])
    near_to = lambda p, L_: min((math.hypot(p[0] - q[0], p[1] - q[1]) for q in L_), default=99); kinds_ = {}
    for r in reg: kinds_.setdefault(r[0], []).append(r[1])
    by_at = {}
    def beside(p):                                                               # what a spot lies beside, 0 (far off) .. 1 (at it)
        k_ = (round(p[0]), round(p[1]))
        if k_ not in by_at: by_at[k_] = beside_(k_)
        return by_at[k_]
    def beside_(p):
        P_ = Point(p); d = {k: max(0, 1 - min(q.distance(P_) for q in v) / 17) for k, v in kinds_.items() if k not in ('hall', 'bag')}; d.update(arrive=max(0, 1 - near_to(p, arrive) / 28), door=max(0, 1 - near_to(p, curb) / 26), belt=max(0, 1 - near_to(p, belts) / 24)); return d
    # ---- the open floors. A hall is walked along both sides: its islands stand in rows, the first down its middle, the next a walk of four metres off, all in line with the walls
    from scipy.ndimage import distance_transform_edt as edt
    from shapely.ops import nearest_points, unary_union
    import shapely
    keep0 = keep[:]; sold = [0]; WALK = 2.3
    HULL = {}; from shapely.affinity import affine_transform
    def fits(i, x, z, a, w, D_, q_=None):
        if (w, q_) not in HULL: h_ = unary_union([box_(u, e, b, *SIZE[k][:2]) for k, u, e, b, *_ in SETS[w]]).convex_hull; HULL[w, q_] = (h_.buffer(q_ or WALK), h_.buffer(.3), (h_.bounds[3] - h_.bounds[1]) / 2)
        c, s = math.cos(a), math.sin(a); wide, tight, half = HULL[w, q_]
        if half + (q_ or WALK) > D_ + .3: return None
        wide, tight = (affine_transform(h_, (c, s, -s, c, x, z)) for h_ in (wide, tight))
        if not room[i].covers(wide) or any(tight.intersects(k) for k in keep0): return None
        for j in occ.about(wide):
            if (tight if occ[j].area < .78 else wide).intersects(occ[j]): return None   # (a column may stand close by)
        return [(k, x + u * c + e * s, z - u * s + e * c, a + b, *v) for k, u, e, b, *v in SETS[w]]
    for i, r in sorted(enumerate(reg), key=lambda q: -q[1][1].area):
        if r[0] not in ('hall', 'bag', 'wait') or r[1].area < 60: continue
        W_ = BAG_ if r[0] == 'bag' else WAIT_ if r[0] == 'wait' else LAND_ if r[2] in land or L == 0 else AIR_; G = r[1].buffer(3, join_style=2).buffer(-3, join_style=2); G = max(getattr(G, 'geoms', [G]), key=lambda q: q.area); G = shapely.Polygon(G.exterior, [h for h in G.interiors if shapely.Polygon(h).area > 40]); b = G.bounds; k = .5; ROW = 7.8
        nx, nz = int((b[2] - b[0]) / k) + 3, int((b[3] - b[1]) / k) + 3; X, Z = np.meshgrid(b[0] + (np.arange(nx) - 1) * k, b[1] + (np.arange(nz) - 1) * k); D = edt(shapely.contains_xy(G, X, Z)) * k; T_ = D.copy()
        for e in np.arange(1, D.max(), k): T_[edt(D < e) * k < e] = e   # (how wide the hall is there: the largest circle that holds the spot)
        off = (T_ - D + .3) % ROW; F_ = np.argwhere((off < .8) & (D > (3.0 if r[0] != 'wait' else 1.6))); spots = np.column_stack([X[F_[:, 0], F_[:, 1]], Z[F_[:, 0], F_[:, 1]]]); live = np.ones(len(spots), bool); rings = [list(h.coords) for h in (lambda q: [q.exterior, *q.interiors])(G.simplify(.45))]; walls_ = [q for q in ((np.array(a_), np.array(b_)) for h in rings for a_, b_ in zip(h, h[1:])) if np.hypot(*(q[1] - q[0])) > 5.5]; cur = None; mine = {}; n = 0
        if not len(spots): continue
        shapely.prepare(room[i])
        while live.any() and n < 400:
            if cur is None:
                q = np.flatnonzero(live); c = spots[q]; d0 = np.min([np.hypot(c[:, 0] - u, c[:, 1] - v) for u, v in arrive] or [c[:, 0]], axis=0); j = int(q[np.argmin(d0)])
            else:
                q = np.flatnonzero(live); d0 = np.hypot(spots[q, 0] - cur[0], spots[q, 1] - cur[1]); j = int(q[np.argmin(d0)])
            p = spots[j]; live[j] = False; cand = []
            for a_, b_ in walls_:
                t = b_ - a_; l = float(np.hypot(*t)); t = t / l; f = float(np.clip((p - a_) @ t, 0, l)); o = p - a_ - t * f; h = float(np.hypot(*o)); cand.append((h, h - abs(float((p - a_) @ (-t[1], t[0]))), -l, t))
            if not cand: break
            m_ = min(cand, key=lambda q: q[0] + 2 * q[1])[3]; v = np.array([-m_[1], m_[0]]); d = float(D[tuple(np.round((p[::-1] - (Z[0, 0], X[0, 0])) / k).astype(int))])
            if shapely.contains_xy(G, *(p - v * (d + .8))) and not shapely.contains_xy(G, *(p + v * (d + .8))): v = -v
            by_ = beside(p); S_ = []
            for w, (base, more, most, apart) in W_.items():
                if HAD.get((T, L, w), 0) >= most or not far('set' + w, p, apart): continue
                val = base + max([0] + [by_.get(q, 0) * m for q, m in more.items()]) - 2.4 * mine.get(w, 0) / (1 + n / 4) - (1.2 if w == cur_w(seen) else 0)
                if val > 1.0: S_.append((val, w))
            done = False
            for val, w in sorted(S_, key=lambda q: -q[0])[:7]:
                to = FRONTED.get(w); u = v if not to else v * (1 if min(((q[0] - p[0]) * v[0] + (q[1] - p[1]) * v[1], math.hypot(q[0] - p[0], q[1] - p[1])) for q in sorted(to, key=lambda q: math.hypot(q[0] - p[0], q[1] - p[1]))[:1])[0] >= 0 else -1)
                a = math.atan2(u[0], u[1]); P = fits(i, *map(float, p), a, w, d, .9 if r[0] == 'wait' else None)
                if not P: continue
                for q in P:
                    v_ = q[4] if len(q) > 4 else 'none'
                    if v_ == 'n': v_ = sold[0] % 6; sold[0] += 1
                    put(*q[:4], *(() if v_ == 'none' else (kind(q[0]) if v_ is None else v_,)), room=room[i], force=True); note(q[0])
                seen.setdefault('set' + w, []).append(tuple(p)); seen.setdefault('order', []).append(w); mine[w] = mine.get(w, 0) + 1; HAD[T, L, w] = HAD.get((T, L, w), 0) + 1; note('= ' + w); n += 1; cur = p; done = True; half = max(abs(q[1]) for q in SETS[w]); live &= np.hypot(spots[:, 0] - p[0], spots[:, 1] - p[1]) > half + 3.6; break
            if not done: live &= np.hypot(spots[:, 0] - p[0], spots[:, 1] - p[1]) > .45
    ways = clear_ways(reg, occ, segs, rg, gate); keep += ways
    # ---- along the walls: what belongs together stands together, a hand apart, and the banks at even spaces between the wall's ends
    BANKS = {  # [what, kind] ...: (how willingly, {beside what: more}, at most, this far from its like, on glass too?)
        'water': ([('fountain',), ('filler', 0), ('binround', N), ('aedbox', 0)], .6, {'wc': 7}, 9, 26, 0), 'vending': ([('vend',), ('vend',), ('coffeevend', 0), ('binfull', 0)], 2.1, {'gate': 1, 'arrive': 1}, 9, 44, 0), 'safety': ([('extbox', 0), ('alarmpull', 0), ('hosebox', 0)], 3.6, {}, 40, 30, 0),
        'rest': ([('pot', N), ('sofa3', N), ('pot', N)], 2.6, {}, 30, 16, 1), 'curve': ([('pot', N), ('curvebench', 0), ('pot', N)], 2.4, {}, 16, 24, 1), 'bench': ([('bench',), ('binround', N)], 2.5, {'wc': 1}, 30, 16, 1), 'cash': ([('atm',), ('atm',), ('changer', 0)], 1.5, {'door': 3, 'shop': 1.4}, 4, 60, 0), 'lockers': ([('phonelockers', 0), ('lockers',), ('lockers',)], 1.6, {'arrive': 2, 'wc': 1}, 3, 80, 0),
        'arcade': ([('arcade', 0), ('arcade', 1), ('arcade', 2), ('claw', 0), ('changer', 0)], 1.6, {'food': 2}, 2, 90, 0), 'massage': ([('massage', 0), ('massage', 0), ('massage', 0), ('massage', 0), ('planterscreen', 0)], 1.7, {'gate': 1}, 3, 90, 1), 'calls': ([('payphones', 0), ('helppoint', 0)], 1.4, {'arrive': 2.4, 'door': 1}, 4, 60, 0), 'read': ([('corkboard', 0), ('leaflets', 0), ('bookswap', 0)], 1.7, {'arrive': 1.6}, 5, 50, 0),
        'fish': ([('pot', N), ('aquarium', 0), ('pot', N)], 1.8, {}, 1, 0, 0), 'posters': ([('poster', N), ('poster', N), ('poster', N)], 2.5, {}, 14, 22, 0), 'photo': ([('photobooth', 0), ('coinride', 0)], 1.4, {'food': 1.6}, 2, 90, 0), 'clocks': ([('worldclocks', 0)], 1.7, {'ticket': 1.6}, 3, 70, 0), 'survey': ([('suggest', 0), ('survey', 0)], 1.2, {'wc': 1.6, 'tsa': 2}, 3, 60, 0),
        'look': ([('viewer', 0), ('pot', N), ('viewer', 0)], 1.8, {'gate': 1.4}, 4, 60, 2), 'green': ([('pot', N), ('woodplanter', N), ('pot', N)], 2.0, {}, 12, 26, 1), 'claim': ([('lostfound', 0), ('lostfound', 0)], .4, {'belt': 3}, 1, 0, 0), 'rain': ([('umbrellas', 0), ('binround', N)], .3, {'door': 5}, 6, 20, 1), 'trolleys': ([('carts',)], .2, {'door': 4, 'belt': 2.4}, 5, 40, 1), 'chairs': ([('wheel',), ('wheel',), ('wheel',)], .5, {'door': 2.6, 'arrive': 2.4, 'gate': 1}, 5, 60, 1)}
    # what the staff use, all in one place at the hall's quietest wall
    STAFF_ = [('toolcart', 0), ('handtruck', 0), ('crates', 0), ('mopcorner', 0), ('scrubber', 0)]; busy_ = arrive + [tuple(q) for q in gate]
    def along(i, r):
        quiet = sorted((q for q in runs[i] if q[0] > 7.4 and not q[3]), key=lambda q: -near_to(((q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2), busy_))[:1] if r[1].area > 900 else []
        for run in sorted(runs[i], key=lambda q: -q[0]):
            dd, u, q, glass = run; t = ((q[0] - u[0]) / dd, (q[1] - u[1]) / dd); m = (-t[1], t[0]); a = math.atan2(*m); GAP = 2.2
            if dd < 2.2: continue
            def lay(Q, s):                                                      # one bank from s on; False: something is in the way
                n0, o0 = len(items), len(occ); x = s
                for k_, *v in Q:
                    w, d = SIZE[k_][:2]; hung = SIZE[k_][4] == 1 if len(SIZE[k_]) > 4 else False; o = .083 if hung else d / 2 + .1; c = (u[0] + t[0] * (x + w / 2) + m[0] * o, u[1] + t[1] * (x + w / 2) + m[1] * o)
                    if near_(c, gate, 3.2) or not put(k_, *c, a, *(kind(k_) if e is None else e for e in v), room=room[i], pad=.05): del items[n0:]; del occ[o0:]; return False
                    x += w + .16
                for k_, *_ in Q: note(k_)
                return True
            wide = lambda Q: sum(SIZE[q[0]][0] for q in Q) + .16 * (len(Q) - 1)
            if quiet and run is quiet[0]: s0 = .5; lay(STAFF_, s0) or lay(STAFF_, dd - .5 - wide(STAFF_))
            plan, left = [], dd - .5; mine = {}
            while True:                                                         # which banks, and in what order; what is over is shared out between them
                s_ = dd - left; best = None
                for w, (Q, base, more, most, apart, on) in BANKS.items():
                    W = wide(Q); c = (u[0] + t[0] * (s_ + W / 2), u[1] + t[1] * (s_ + W / 2))
                    if W + .5 > left or (glass and not on) or (on == 2 and not (glass and L)) or got.get('| ' + w, 0) + mine.get(w, 0) >= most or not far('bank' + w, c, apart): continue
                    by_ = beside(c); val = base + max([0] + [by_.get(q, 0) * e for q, e in more.items()]) - .8 * mine.get(w, 0) - (2 if plan and plan[-1][0] == w else 0) + .3 * float(rg.random())
                    if val > 1.2 and (best is None or val > best[0]): best = (val, w, W, c)
                if not best: break
                plan.append(best[1:3]); mine[best[1]] = mine.get(best[1], 0) + 1; seen.setdefault('bank' + best[1], []).append(best[3]); left -= best[2] + GAP
            if not plan: continue
            for w in {w for w, _ in plan}: seen['bank' + w] = seen['bank' + w][:-mine[w]]
            gap = (dd - sum(W for _, W in plan)) / (len(plan) + 1); s = gap
            for w, W in plan:
                for e in (0, .6, -.6, 1.2, -1.2, 1.9, -1.9):
                    if .2 < s + e < dd - W - .2 and lay(BANKS[w][0], s + e): seen.setdefault('bank' + w, []).append((u[0] + t[0] * (s + e + W / 2), u[1] + t[1] * (s + e + W / 2))); got['| ' + w] = got.get('| ' + w, 0) + 1; break
                s += W + gap
    for i, r in enumerate(reg):
        k, A = r[0], r[1].area; few = lambda every: int(A / every + rg.random()); air = r[2] not in land and L == 1
        if k in ('hall', 'bag', 'ticket'):
            along(i, r)
            for q in inroom(i, ('col',)):                                      # at a column's ends, in line with the hall: a bin and a dispenser, a plant, a stand of posters, in turn; nothing in the walks on either side
                cx, cz = q[1], q[2]; e = nearest_points(rim(room[i]), Point(cx, cz))[0]; m = math.atan2(cx - e.x, cz - e.y); t_ = H * round((m - q[3]) / H) + q[3] + H; no = int(round(cx * ct + cz * -st) / 11) + int(round(cx * st + cz * ct) / 11)
                for f_, w in zip((0, math.pi), (('binround', 'sanitizer'), ('pot', 'pot'), ('posterstand', 'binround'), ('pot', 'leaflets'))[no % 4]): a = t_ + f_; o = .45 + SIZE[w][1] / 2; one(w, cx + math.sin(a) * o, cz + math.cos(a) * o, a, i, .0, N)
        elif k == 'gate':
            wall(i, 'binround', 1); wall(i, 'pot', 2, 5); wall(i, 'poster', 2, 4); wall(i, 'extbox', 1, 14); row(i, 'rocker', 2, .35, apart=14); by(i, 'sizer', 1, ('desk',), (.15, .6), 0.); by(i, 'queuepair', 1, ('desk',), (.7, 1.2), H); wall(i, 'viewer', 1)
            for _ in range(few(11)): by(i, pick(LEFT), 1, ('bench2', 'bench'), (.02, .12))
            wall(i, pick(('coffeevend', 'chargepole', 'umbrellas', 'curvebench')), 1, 1.6)
        elif k == 'wait': wall(i, 'magrack', 1); wall(i, 'pot', 2, 4); wall(i, 'coffeevend', 1); wall(i, 'bookswap', 1); by(i, 'sidetable', 4, ('armchair',), (.05, .2))
        elif k == 'dine':
            for _ in range(3): row(i, 'trayreturn', 2, .1, apart=14); row(i, 'highchair', 3, .08, apart=14)
            wall(i, 'condiments', 3, 12); wall(i, 'binfull', 4, 9); wall(i, 'pot', 4, 7); wall(i, 'fridge', 1)
            for j, v_ in nb.get(i, {}).items():
                if j < 0 or reg[j][0] != 'hall': continue
                for dd, u, q in v_:
                    t = ((q[0] - u[0]) / dd, (q[1] - u[1]) / dd); m = (-t[1], t[0])
                    for n_ in range(int((dd - 1) / 2.0)):
                        if n_ % 3 < 2: one('planterscreen', u[0] + t[0] * (1.5 + n_ * 2.0) + m[0] * .5, u[1] + t[1] * (1.5 + n_ * 2.0) + m[1] * .5, math.atan2(*m), i, .02)
            for _ in range(few(70)): by(i, pick(HAND), 1, ('table', 'table4'), (.0, .12))
        elif k == 'terrace':
            for q in ('planterscreen', 'viewer', 'binround', 'pot', 'rocker', 'pot', 'planterscreen', 'viewer'): wall(i, q, 1 + few(300), 4)
            by(i, 'petrelief', 1, ('table', 'table4', 'armchair'), (1.4, 3.), 0.)
        elif k == 'tsa': wall(i, 'binfull', 3, 5); wall(i, 'pot', 1); wall(i, 'aedbox', 1); wall(i, 'extbox', 1); wall(i, 'survey', 1); wall(i, 'bench', 2, 4); wall(i, 'filler', 1); wall(i, 'platform', 1)
        elif k == 'wc': wall(i, 'towels', 2, 2); wall(i, 'dryer', 3, 1.4); wall(i, 'babytable', 1, 9, .6); wall(i, 'binpedal', 1, 2, .5); rg.random() < .4 and wall(i, 'mopbucket', 1, 9, .55)
        elif k == 'lounge':
            for q, n in (('aquarium', 1), ('piano', 1), ('winerack', 1), ('coffeevend', 1), ('magrack', 1), ('pot', 4), ('floorlamp', 3), ('sofa3', 2), ('leathersofa', 2), ('loungechair', 4), ('shipcase', 1), ('bronze', 1), ('bookswap', 1), ('chaise', 1)): wall(i, q, n, 2.4)
            by(i, 'sidetable', 5, ('armchair', 'sofa3'), (.05, .2)); by(i, 'floorlamp', 2, ('armchair',), (.1, .3)); [by(i, pick(HAND), 1, ('armchair',), (.02, .1)) for _ in range(3)]
        elif k == 'food':
            for q in rg.permutation(['fridge', 'bakery', 'gelato', 'winerack', 'coolshelf', 'pot', 'binround', 'highchair', 'pretzel', 'urns_'])[:5]: q in SIZE and wall(i, str(q), 1)
            by(i, 'chalkboard', 1, ('fcount',), (1.2, 2.2), 0.); by(i, 'condiments', 1, ('fcount', 'table'), (.6, 1.8), 0.)
        elif k == 'shop':
            sort = {q[4] for q in inroom(i, ('shelf', 'gond', 'rack'))}; Q = ['baskets', 'pot'] + (['bookspinner', 'booktable', 'newsstand', 'magrack'] if sort & {1, 6} else []) + (['shirttable', 'mannequin', 'mannequin', 'clothesrack', 'hatstand', 'mirror_'] if 2 in sort else []) + (['fridge', 'coolshelf', 'postcards', 'newsstand', 'flowerstand'] if 0 in sort else []) + (['hooks', 'jewelcase'] if 3 in sort else []) + (['plushbin', 'pillowtree', 'postcards', 'hatstand', 'surfrack', 'jewelcase'] if 4 in sort else []) + (['sunglasses', 'sunglasses', 'perfume'] if 5 in sort else [])
            for q in rg.permutation(Q): q in SIZE and (wall(i, str(q), 1, 1, .5 if not SIZE[q][4] else .05) or by(i, str(q), 1, ('gond', 'rack', 'till', 'shelf'), (.75, 1.3), 0., .72))
    del keep[n0:]
    print('   filled', L, sum(v for k, v in got.items() if k[0] not in '=|'), 'things of', len([k for k in got if k[0] not in '=|']), 'sorts;', {k[2:]: v for k, v in got.items() if k[0] == '='}, 'at the walls', {k[2:]: v for k, v in got.items() if k[0] == '|'}); return got
