"""Where people walk outside the terminals: from the elevators and doors of the garages to the cars, over the crossings between garage and terminal, along the curbs, and from every place a ride car stops to its nearest door.
   node tools/world/airport/check.mjs --solids build/airport/solids-t1.json '^(t1[a-e]?|curb1|front1|garage1|rental)$'       (and the same for t2, garage2)
   python tools/world/airport/outways.py build/airport/now      the grids ground.mjs wrote; half a minute. Writes data/towns/airport/outways.json
Every way keeps 42 cm from whatever stops you and crosses a street only where the map has a crossing. { p: x, z, x, z ... h: the height over the sea at each point, w: the room beside each stretch, x: [from, to] in metres, where it lies in a street, g: where on the map's own ground (its drawn height is the game's to say) }
A street and its walk are drawn 6 cm over the surface ground.mjs records (ROAD_TOP in index.html): .06 here."""
import functools, json, math, os, sys, time; import numpy as np
print = functools.partial(print, flush=True); T0 = time.time()
from PIL import Image, ImageDraw; from shapely.geometry import Point, Polygon; from shapely.ops import unary_union; from scipy.ndimage import distance_transform_edt as edt, label, uniform_filter; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import roads as RD
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); K = .4; rg = np.random.default_rng(7); J = json.load(open(f'{ROOT}/data/towns/airport/curbs.json')); FL = lambda p: list(zip(p[::2], p[1::2])); A = -.2793; U1 = (math.cos(A), -math.sin(A))
LINE = {'t1': {'low': ((-15019, 25255.2), U1, 246), 'up': ((-15070, 25281.8), U1, 268)}, 't2': {'low': ((-15764, 25253.2), (.99991, .0134), 182), 'up': ((-15784, 25290.0), (.99985, .0175), 294)}}   # (front.js)
# the crossings, from the doors to the garages' openings: where the map has them (its own lines stop at each street)
CROSS = {'t1': [((-14993.5, 25257), (-15015.3, 25319)), ((-14893.6, 25286), (-14911.5, 25346.5)), ((-14804, 25312), (-14821.5, 25372))], 't2': [((-15676, 25251), (-15671, 25321)), ((-15755, 25250), (-15753.5, 25320)), ((-15541, 25254), (-15547.5, 25322.5))]}
# the streets themselves, as recorded
now = sys.argv[1]; M = json.load(open(f'{now}/raw-9_12.json')); G = np.full((M['h'], M['w'], 4), np.nan, np.float32)
for i in (9, 8, 7): g = np.fromfile(f'{now}/raw-{i}_12.bin', np.float32).reshape(M['h'], M['w'], 4) - M['sea']; G = np.where(np.isnan(g), G, g)
def raw(x, z, c): i, j = np.round((np.asarray(x) - M['x0']) / M['step']).astype(int), np.round((np.asarray(z) - M['z0']) / M['step']).astype(int); return G[np.clip(j, 0, M['h'] - 1), np.clip(i, 0, M['w'] - 1), c]
SITE = open(f'{ROOT}/src/world/towns/airport/site.js').read(); PADS = json.loads(SITE.split('export const PADS = ')[1].split(';')[0])   # the levelled ground the terminals stand on
ED = {}
for e in RD.tiles(): ED.setdefault((e['a'], e['b']), e)
aloft = lambda e: bool(e['up']) and e['up'][0][0] == 0 and e['up'][0][1] >= 1000
class Grid:
    def __init__(s, box, y, S, on, blocked=()):                                   # S: solids; on: [outline]s you may stand in at height y
        s.x0, s.z0, x1, z1 = box; s.w, s.h = int((x1 - s.x0) / K), int((z1 - s.z0) / K); s.y = y; m = s.paint(on)
        for i, y0, y1, deck, p in S:
            if (deck and (y < y0 - 1.2 or y > y1 - .02)) or (not deck and y > y1 - .02): continue
            s.draw(m, FL(p), 0)
        for p in blocked: s.draw(m, p, 0)
        s.m = np.array(m); s.cost = np.ones(s.m.shape, np.float32); s.H = np.full(s.m.shape, y, np.float32); s.street = np.zeros(s.m.shape, bool); s.open = s.street
    Q = lambda s, p: [((x - s.x0) / K, (z - s.z0) / K) for x, z in p]
    def paint(s, L): im = Image.new('1', (s.w, s.h), 0); [s.draw(im, p, 1) for p in L]; return im
    def draw(s, im, p, v): d, q = ImageDraw.Draw(im), s.Q(p); d.polygon(q, fill=v, outline=v); d.line(q + q[:1], fill=v)   # (the line: a thin wall drawn as a polygon alone has gaps)
    def ready(s):
        s.d = np.minimum(edt(s.m) * K, 9); s.ok = s.d > .42; lab = label(s.ok, np.ones((3, 3)))[0]; s.ok &= lab == np.bincount(lab[lab > 0]).argmax(); h, w = s.ok.shape; s.ix = np.arange(h * w).reshape(h, w); I, Jj, V = [], [], []; c = s.cost * (1 + 2 * np.exp(-s.d / .8))
        for dy, dx, n in ((0, 1, 1), (1, 0, 1), (1, 1, 1.4142), (1, -1, 1.4142)):
            ya, yb = slice(0, h - dy), slice(dy, h); xa, xb = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx)); e = s.ok[ya, xa] & s.ok[yb, xb]; I.append(s.ix[ya, xa][e]); Jj.append(s.ix[yb, xb][e]); V.append((n * (c[ya, xa] + c[yb, xb]) / 2)[e])
        s.G = coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(Jj))), shape=(h * w, h * w)).tocsr(); s.F = np.argwhere(s.ok); s.r = np.minimum(s.d, edt(~s.street) * K) if s.street.any() else s.d; return s
    def near(s, p, r=2.5):
        i, j, n = int((p[1] - s.z0) / K), int((p[0] - s.x0) / K), int(r / K) + 1; i0, j0 = max(0, i - n), max(0, j - n); q = np.argwhere(s.ok[i0:i + n + 1, j0:j + n + 1])
        if not len(q): return None
        q = q + (i0, j0); v = (q[:, 1] * K + s.x0 - p[0]) ** 2 + (q[:, 0] * K + s.z0 - p[1]) ** 2; k = int(np.argmin(v)); return tuple(int(e) for e in q[k]) if v[k] < r * r else None
    def field(s, p, r=2.5): j = s.near(p, r); return None if j is None else dijkstra(s.G, directed=False, indices=int(s.ix[j]), return_predecessors=True)
    def ray(s, a, b): n = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) * 2) + 1); return np.round(np.linspace(a[0], b[0], n)).astype(int), np.round(np.linspace(a[1], b[1], n)).astype(int)
    def way(s, F, p, r=2.5):                                                      # from where the field starts to p
        j = s.near(p, r)
        if F is None or j is None or not np.isfinite(F[0][s.ix[j]]): return None
        c = [int(s.ix[j])]
        while F[1][c[-1]] >= 0: c.append(int(F[1][c[-1]]))
        c = [(q // s.w, q % s.w) for q in c[::-1]]; out = [0]; i = 0
        while i < len(c) - 1:                                                     # straight as far as there is as much room, and no more street under it
            k = i + 1
            for n in (i + q for q in (200, 160, 128, 100, 80, 64, 50, 40, 32, 25, 20, 16, 12, 9, 7, 5, 3, 2) if i + q < len(c) or q > 2 and i + q // 1.28 < len(c) - 1 < i + q):
                n = min(n, len(c) - 1)
                a, b = s.ray(c[i], c[n]); t = c[i:n + 1:3] + [c[n]]; lo = min(s.d[q] for q in t)
                if s.d[a, b].min() >= min(1.1, lo) - .03 and s.street[a, b].mean() <= np.mean([s.street[q] for q in t]) + .02 and s.cost[a, b].max() <= max(s.cost[q] for q in t) + .1: k = n; break
            out.append(k); i = k
        P = [c[i] for i in out]; X, Y, w, L = [], [], [], [0]
        for a, b in zip(P, P[1:]):
            i, j_ = s.ray(a, b); w.append(round(float(min(1.4, s.d[i, j_].min()) if s.street[i, j_].any() else s.r[i, j_].min()), 1));   # (beside a street: as far as its edge)
            l = math.hypot(b[0] - a[0], b[1] - a[1]) * K; [Z.append(L[-1] + l * n / (len(i) - 1)) for Z, v in ((X, s.street[i, j_]), (Y, s.open[i, j_])) for n in range(len(i)) if v[n]]; L.append(L[-1] + l)
        # heights: a point more wherever the ground isn't level between two
        pts, hs, ws = [], [], []
        for n, (a, b) in enumerate(zip(P, P[1:])):
            m = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) * K / 1.6)); f = [n_ / m for n_ in range(m)]; q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in f]; y = [float(s.H[int(round(r_)), int(round(c_))]) for r_, c_ in q]; keep = [0] if max(y) - min(y) < .02 and abs(float(s.H[b]) - y[0]) < .02 else range(m)
            for i in keep: pts += [round(q[i][1] * K + s.x0, 2), round(q[i][0] * K + s.z0, 2)]; hs.append(round(y[i], 2)); ws.append(w[n])
        pts += [round(P[-1][1] * K + s.x0, 2), round(P[-1][0] * K + s.z0, 2)]; hs.append(round(float(s.H[P[-1]]), 2)); g, op = [], []
        for Z, q in ((X, g), (Y, op)):
            for u in Z: q and u - q[-1][1] < 1.6 and (q[-1].__setitem__(1, u) or True) or q.append([u, u])
        o = {'p': pts, 'h': hs if max(hs) - min(hs) > .015 else hs[0], 'w': ws}
        if g: o['x'] = [[round(a - .5, 1), round(b + .5, 1)] for a, b in g if b - a > 1.2]
        if op: o['g'] = [[round(a, 1), round(b, 1)] for a, b in op if b - a > .8]
        o['len'] = round(L[-1], 1); return o
def cars(S, i, y): out = []; [out.append((np.mean(p[::2]), np.mean(p[1::2]), p)) for q, y0, y1, deck, p in S if q == i and len(p) == 8 and abs(min(w := sorted((math.hypot(p[2] - p[0], p[3] - p[1]), math.hypot(p[4] - p[2], p[5] - p[3])))) - 1.9) < .03 and 4.5 < w[1] < 5.9 and y0 - 1.2 <= y <= y1 and (deck or y < y1 - .5)]; return out
def trunk(g, c):                                                                  # behind a car, on the side the lane is
    p = c[2]; a, b = (p[0] + p[2]) / 2, (p[1] + p[3]) / 2; e, f = (p[4] + p[6]) / 2, (p[5] + p[7]) / 2
    if math.hypot(a - e, b - f) < 3: a, b, e, f = (p[2] + p[4]) / 2, (p[3] + p[5]) / 2, (p[0] + p[6]) / 2, (p[1] + p[7]) / 2
    best = None
    for (x, z), (u, v) in (((a, b), (e, f)), ((e, f), (a, b))):
        l = math.hypot(x - u, z - v); q = (x + (x - u) / l * .7, z + (z - v) / l * .7); j = g.near(q, .9)
        if j is not None and (best is None or g.d[j] > best[0]): best = (g.d[j], (j[1] * K + g.x0, j[0] * K + g.z0))
    return best and best[1]
def garage(name, p, wells, S, y, top, hubs, n, reach=95):
    b = np.array(FL(p)); box = (b[:, 0].min() - 1, b[:, 1].min() - 1, b[:, 0].max() + 1, b[:, 1].max() + 1); out = []
    for l, y_ in enumerate((y, top)):
        g = Grid(box, y_ + .004, S, [FL(p)], [FL(w) for w in wells]); inn = np.array(g.paint([FL(p)])); g.m &= edt(np.pad(inn, 1))[1:-1, 1:-1] * K > .5; g.ready(); W = []; C = [t for t in (trunk(g, c) for c in cars(S, name, y_)) if t]
        for h in hubs[l]:
            F = g.field(h, 4)
            if F is None: print('   ', name, l, 'nowhere to start at', h); continue
            near = [c for c in C if 14 < math.hypot(c[0] - h[0], c[1] - h[1]) < reach]
            for i in rg.permutation(len(near))[:n]: w = g.way(F, near[i]); w and W.append(w)
        out.append({'y': y_, 'ways': W}); print(name, 'level', l, len(C), 'cars', len(W), 'ways', round(sum(w['len'] for w in W)), 'm')
    return out
def road(p0, up, back, on):                                                       # the street past the curb, some way on at both ends: [x, z] every four metres, and its heights
    e = min((e for e in ED.values() if e['t'] == 2 and aloft(e) == up), key=lambda e: min(seg(p0, a, b) for a, b in zip(e['p'], e['p'][1:]))); P = [tuple(q) for q in e['p']]; ln = lambda P: sum(math.dist(a, b) for a, b in zip(P, P[1:])); a, b = e['a'], e['b']; w = e['w']; pre, post = [], []
    turn = lambda p, q, r: abs(math.remainder(math.atan2(q[1] - p[1], q[0] - p[0]) - math.atan2(r[1] - q[1], r[0] - q[0]), math.tau))
    while ln(pre) < back:
        c = [f for f in ED.values() if f['b'] == a and f['t'] <= 5]
        if not c: break
        f = min(c, key=lambda f: turn(f['p'][-2], (pre + P)[0], (pre + P)[1])); pre = [tuple(q) for q in f['p']][:-1] + pre; a = f['a']
    while ln(post) < on:
        c = [f for f in ED.values() if f['a'] == b and f['t'] <= 5]
        if not c: break
        f = min(c, key=lambda f: turn((P + post)[-2], (P + post)[-1], f['p'][1])); post += [tuple(q) for q in f['p']][1:]; b = f['b']
    P = pre + P + post; d = [0]; [d.append(d[-1] + math.dist(a, b)) for a, b in zip(P, P[1:])]; s = np.arange(0, d[-1], 4.); x, z = np.interp(s, d, [q[0] for q in P]), np.interp(s, d, [q[1] for q in P]); y = raw(x, z, 2) if up else raw(x, z, 1); y = np.where(np.isnan(y), raw(x, z, 1), y); k = np.isnan(y); y[k] = np.interp(s[k], s[~k], y[~k]); return np.column_stack([x, z]), np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid'), w
seg = lambda p, a, b: (lambda t: math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1]))(max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) or 1))))
def curbs(t, D):
    T = json.load(open(f'{ROOT}/data/towns/airport/{t}.json')); S = D['solids']; gar = J['garages'][t]; gy = gar['y'] + .004; out = {}; BOX = {'t1': (-15125, 25222, -14742, 25402), 't2': (-15835, 25212, -15438, 25422)}[t]
    for l, k in enumerate(('low', 'up')):
        L = T['lv'][l] + .012; floors = [FL(p) for i, y, y2, p in D['floors'] if abs(y - T['lv'][l]) < .08 and y == y2 and i[:2] == t]; ours = floors + ([FL(p) for p in J[t]['lowP']] + [FL(p[0]) for p in PADS if p[1] is not None and abs(p[1] - L) < .1] if l == 0 else [FL(p) for i, y, y2, p in D['floors'] if i.startswith('curb') and abs(y - T['lv'][1]) < .2]); g = Grid(BOX, L, S, ours if l else [[(BOX[0], BOX[1]), (BOX[2], BOX[1]), (BOX[2], BOX[3]), (BOX[0], BOX[3])]])
        if l == 0:                                                                # below: the ground everywhere, the streets only at their crossings
            X, Z = np.meshgrid(g.x0 + np.arange(g.w) * K, g.z0 + np.arange(g.h) * K); mine = np.array(g.paint(ours)); inG = np.array(g.paint([FL(gar['p'])])) & ~np.array(g.paint([FL(w) for w in gar['wells']])); st = raw(X, Z, 1); gr = raw(X, Z, 3); g.H = np.where(mine, L, np.where(inG, gy, np.where(np.isnan(st), gr + .01, st + .06))); bad = np.isnan(g.H) | (abs(g.H - L) > 1.4); g.m &= ~bad; g.H[bad] = L; g.H = np.where(mine, L, uniform_filter(g.H, 5)); g.cost[~mine & ~inG & np.isnan(st)] = 1.8
            im = Image.new('1', (g.w, g.h), 0); cr = Image.new('1', (g.w, g.h), 0)
            for e in ED.values():
                if e['t'] <= 5 and not aloft(e): ImageDraw.Draw(im).line(g.Q(e['p']), fill=1, width=int(e['w'] / K), joint='curve')
            for a, b in CROSS[t]: ImageDraw.Draw(cr).line(g.Q([a, b]), fill=1, width=int(2.6 / K))
            g.street = np.array(im) & ~mine & ~inG; g.open = ~mine & ~inG; g.cost[g.street] = 40; g.cost[np.array(cr)] = .7; zebra = []
            for a, b in CROSS[t]:                                                 # where they lie in a street: [x, z, x, z, height, height], painted by front.js
                a, b = (np.array(g.Q([q])[0])[::-1] for q in (a, b)); n = int(math.dist(a, b) * 4); q = np.linspace(a, b, n); v = g.street[tuple(np.round(q).astype(int).T)]; e_ = np.flatnonzero(np.diff(np.concatenate([[0], v.astype(int), [0]])))
                for i, j in zip(e_[::2], e_[1::2]): j - i > 8 and zebra.append([round(float(c), 2) for m in (i, j - 1) for c in (q[m][1] * K + g.x0, q[m][0] * K + g.z0)] + [round(float(g.H[tuple(np.round(q[m]).astype(int))]), 2) for m in (i, j - 1)])
        land = unary_union([Polygon(p).buffer(0) for p in ours]); g.ready(); doors = [d for d in T['levels'][l]['doors'] if d['k'] == 'curb']; inn = [(d['p'][0] + d['n'][0] * 6.5, d['p'][1] + d['n'][1] * 6.5) for d in doors]; F = [g.field(q, 4) for q in inn]; (o, u, ln) = LINE[t][k]; at = lambda s, d: (o[0] + u[0] * s + u[1] * d, o[1] + u[1] * s - u[0] * d); W, X_ = [], []; print(t, k, len(doors), 'doors', sum(f is None for f in F), 'shut off', round(time.time() - T0), 's')
        for i, f in enumerate(F):                                                 # along the walk: from each door to spots up and down the curb
            for q in rg.permutation(np.arange(6, ln - 4, 3.))[:60]:
                p = at(q, rg.uniform(1.0, 2.4) if l == 0 else rg.uniform(1.2, 8)); r = math.hypot(p[0] - doors[i]['p'][0], p[1] - doors[i]['p'][1])
                if 12 < r < 75 and sum(w[1] == i for w in W) < (3 if len(doors) > 3 else 6): w = g.way(f, p, 1.2); w and w['len'] < r * 2 and W.append((w, i))
        if l == 0:                                                                # to a car in the garage, over the crossing
            C = [q for q in (trunk(g, c) for c in cars(S, 'garage' + t[1], gy)) if q]
            for i, f in enumerate(F):
                if f is None: continue
                cost = np.array([f[0][g.ix[g.near(q)]] for q in C]) * K; easy = np.flatnonzero(cost < np.sort(cost)[min(len(cost) - 1, 60)] + 25); easy = easy[np.isfinite(cost[easy])]; print('   ', t, 'door', i, 'nearest car', round(float(cost.min())), 'm') if not i else None
                for j in rg.permutation(easy)[:5 if len(doors) < 8 else 3]:
                    w = g.way(f, C[j]); w and w['len'] < 330 and X_.append(w)
        P, y, wd = road(at(ln / 2, -7), l == 1, 230, 170); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); tx = np.gradient(P, axis=0); tx /= np.hypot(*tx.T)[:, None]; right = np.column_stack([-tx[:, 1], tx[:, 0]]); slots = []; e_ = [seg((x, z), at(0, 0), at(ln, 0)) for x, z in P]
        for s in np.arange(0, d[-1], 7.4):                                        # where a car stops, who gets in stands beside its door
            x, z = np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1]); i = int(min(len(P) - 1, s // 4)); r = right[i]; q = (x - o[0]) * u[0] + (z - o[1]) * u[1]
            if not 8 < q < ln - 10: continue
            edge = next((c for c in np.arange(0, 12, .05) if land.covers(Point(x + r[0] * c, z + r[1] * c))), None)   # where the curb begins
            if edge is None or edge < 1.6: continue
            bay = (min(edge, wd / 2) if l == 0 else edge) - 1.2; p = (x + r[0] * (bay + 1.75), z + r[1] * (bay + 1.75)); j = g.near(p, .5)
            if j is None: continue
            best = min((g.way(f, p, .5) for f in F if f is not None), key=lambda w: w['len'] if w else 1e9, default=None)
            if best and best['len'] < 90:
                free = []                                                         # how far the curb's edge is clear to walk along, back and on
                for e in (-1, 1):
                    n = 0
                    while n < 44:
                        v = s + e * (n + 1) * .5; r_ = right[int(min(len(P) - 1, max(0, v // 4)))]; j_, k_ = int((np.interp(v, d, P[:, 1]) + r_[1] * (bay + 1.75) - g.z0) / K), int((np.interp(v, d, P[:, 0]) + r_[0] * (bay + 1.75) - g.x0) / K)
                        if not (0 <= j_ < g.h and 0 <= k_ < g.w and g.ok[j_, k_] and not g.street[j_, k_]): break
                        n += 1
                    free.append(n * .5)
                best['s'] = round(float(s), 1); best['b'] = round(float(bay), 2); best['l'] = free; best['k'] = []
                for v in range(-int(free[0]), int(free[1]) + 1):                  # and from there how far in, metre by metre: who waits within it can walk straight to the edge
                    r_ = right[int(min(len(P) - 1, max(0, (s + v) // 4)))]; m = 0
                    while m < 16:
                        c = bay + 1.75 + m * .4; j_, k_ = int((np.interp(s + v, d, P[:, 1]) + r_[1] * c - g.z0) / K), int((np.interp(s + v, d, P[:, 0]) + r_[0] * c - g.x0) / K)
                        if not (0 <= j_ < g.h and 0 <= k_ < g.w and g.ok[j_, k_]): break
                        m += 1
                    best['k'].append(round(m * .4, 1))
                slots.append(best)
        out[k] = {'ways': [w for w, _ in W], 'cross': X_, 'stops': slots, **({'zebra': zebra} if l == 0 else {}), 'road': {'p': [round(float(v), 2) for q in P for v in q], 'h': [round(float(v), 2) for v in y], 'w': wd}}; print(t, k, 'along the curb', len(W), 'to the cars', len(X_), [w['len'] for w in X_][:8], 'crossings', sum(len(w.get('x', [])) for w in X_), 'stops', len(slots), 'of a street', round(float(d[-1])), 'm; heights', round(float(y.min()), 2), round(float(y.max()), 2))
    return out
if __name__ == '__main__':
    t = sys.argv[2]; D = json.load(open(f'{ROOT}/build/airport/solids-{t}.json')); g = J['garages'][t]; name = 'garage' + t[1]; lifts = D['lifts'][name]; f = [(x + math.sin(a) * 3.2, z + math.cos(a) * 3.2) for x, z, a, *_ in lifts]; c = np.array(FL(g['p'])).mean(0)
    inside = lambda q: (q[0] + (c[0] - q[0]) / math.dist(c, q) * 2.2, q[1] + (c[1] - q[1]) / math.dist(c, q) * 2.2); out = {t: curbs(t, D), name: garage(name, g['p'], g['wells'], D['solids'], lifts[0][3], lifts[0][4], [f + [inside(q) for q in g['doors']], f], 14)}
    if t == 't1':
        p = J['bld']['rental']; q = FL(p); y = J['bld']['rentalY']; ed = sorted(((math.dist(a, b), a, b) for a, b in zip(q, q[1:] + q[:1])), reverse=True)[:3]; m = np.array(q).mean(0); hub = []
        for l_, a, b in ed:
            for k in (.3, .7): x, z = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k; v = math.dist(m, (x, z)); hub.append((x + (m[0] - x) / v * 3, z + (m[1] - z) / v * 3))
        out['rental'] = garage('rental', p, [], D['solids'], y, y + 13.2, [hub, []], 6, 80)[:1]
    fn = f'{ROOT}/data/towns/airport/outways.json'; old = json.load(open(fn)) if os.path.exists(fn) else {}; old.update(out); json.dump(old, open(fn, 'w'), separators=(',', ':')); print(os.path.getsize(fn) // 1024, 'KB')
