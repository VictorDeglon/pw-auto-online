"""How high the terminals' own roads run. The county's heights (tools/world/grades.mjs) follow the land and lift one road over another where they cross, so the departures decks came out as hills, 9 to 21 m up, and the
arrivals curbs as pits. Built, both are level: the lower roads run at the terminals' ground floor, the decks at their upper one (LEVELS), and the ramps go evenly from one to the other. The ends that meet Harbor Drive stay where they are.
    from roads import solve, tiles         solve(levels) -> [{ k: [x0, z0, x1, z1] (the piece's ends), h: [heights over the sea, evenly from end to end] }], report
"""
import gzip, json, math, os, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, Polygon, Point
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(__file__)); from osmdata import ROOT
SEA = -111.52; EX = 1.12
def dec(a, x0, z0):
    o = []; x = z = 0
    for i in range(0, len(a), 2): x += a[i]; z += a[i + 1]; o.append((x0 + x * .1, z0 + z * .1))
    return o
def tiles(L=((-9, 12), (-8, 12), (-7, 12))):
    out = []
    for i, j in L:
        d = json.loads(gzip.open(f'{ROOT}/assets/world/t/{i}_{j}.json.gz').read()); g = json.loads(gzip.open(f'{ROOT}/assets/world/g/{i}_{j}.json.gz').read()); up = {}
        for q in g.get('b') or []: up.setdefault(q[0], []).append((0, 1000, q[1]))
        for q in g.get('s') or []: up.setdefault(q[0], []).append((q[1], q[2], 'w' if q[3] == 3 else 'b'))
        for n, e in enumerate(d['e']):
            h = None
            if g['e'][n]:
                a = g['e'][n]; v = s = 0; h = []
                for q, b in enumerate(a):
                    if q == 0: v = b
                    else: s = b if q == 1 else s + b; v += s
                    h.append(v / 100 - SEA)
            out.append({'t': e[2], 'a': e[0], 'b': e[1], 'w': e[3], 'n': d['names'][e[5]] if e[5] >= 0 else '', 'p': dec(e[6], i * 2000, j * 2000), 'up': up.get(n), 'h': h, 'tile': (i, j), 'i': n})
    return out
def copies(L=((-9, 12), (-8, 12), (-7, 12)), kind=None):   # roads of a neighbour that reach into a tile are in it too, clipped: other ends, the same line
    return [p for i, j in L for x in json.loads(gzip.open(f'{ROOT}/assets/world/t/{i}_{j}.json.gz').read()).get('x') or [] if kind is None or x[0] == kind for p in [dec(x[2], i * 2000, j * 2000)] if len(p) > 1]
ZONE = Polygon([(-16100, 25212), (-15860, 25235), (-15400, 25215), (-15340, 25235), (-15000, 25245), (-14740, 25320), (-14640, 25450), (-14440, 25478), (-14700, 25478), (-14990, 25462), (-15240, 25462), (-15600, 25476), (-15838, 25478), (-15872, 25470), (-15872, 25395), (-15860, 25320), (-15900, 25275), (-16100, 25240)])
FRONT = {'t1': (LineString([(-15075, 25256), (-14745, 25352)]), 34), 't2': (LineString([(-15975, 25251), (-15930, 25262), (-15790, 25268), (-15440, 25270)]), 30)}
DECKS = {'t1': (LineString([(-15060, 25290), (-14812, 25361)]), 16), 't2': (LineString([(-15800, 25296), (-15480, 25301)]), 12)}
def solve(LV, ROOM=6.0, ST=5.0):
    E = [e for e in tiles() if e['t'] <= 5 and e['h'] and 'Harbor' not in e['n'] and LineString(e['p']).intersection(ZONE).length > 0.6 * LineString(e['p']).length]
    keep = {id(e) for e in E}; ends = {}
    for e in tiles():
        if e['t'] > 5 or not e['h']: continue
        if any(f['a'] == e['a'] and f['b'] == e['b'] and f['p'] == e['p'] for f in E): continue
        for k, h in ((e['a'], e['h'][0]), (e['b'], e['h'][-1])): ends.setdefault(k, h)
    X, S = [], []; node = {}
    def pt(x, z): X.append((x, z)); return len(X) - 1
    for e in E:
        L = LineString(e['p']); n = max(2, round(L.length / ST)); e['L'] = L; idx = []
        for i in range(n + 1):
            q = L.interpolate(i / n, normalized=True)
            if i in (0, n):
                k = e['a'] if i == 0 else e['b']
                if k not in node: node[k] = pt(q.x, q.y)
                idx.append(node[k])
            else: idx.append(pt(q.x, q.y))
        e['x'] = idx; e['st'] = L.length / n
    N = len(X); up = np.zeros(N); nat = np.zeros(N); cnt = np.zeros(N)
    for e in E:
        n = len(e['x']) - 1
        for i, k in enumerate(e['x']):
            f = i / n * 1000; b = any(a <= f <= c and l != 'w' for a, c, l in e['up'] or [])
            if b and 0 < i < n or b and e['up'] and e['up'][0][:2] == (0, 1000): up[k] = max(up[k], 1)
            nat[k] += np.interp(i / n, np.linspace(0, 1, len(e['h'])), e['h']); cnt[k] += 1
    nat /= np.maximum(1, cnt)
    # the land there as the county has it, not the road's own height: out of the tiles' posts
    H = {}
    for i, j in ((-9, 12), (-8, 12), (-7, 12)):
        h = np.cumsum(np.array(json.loads(gzip.open(f'{ROOT}/assets/world/t/{i}_{j}.json.gz').read())['h']).reshape(65, 65), axis=1) * 0.1 * EX; H[(i, j)] = h
    def land(x, z):
        i, j = math.floor(x / 2000), math.floor(z / 2000); h = H.get((i, j)); a, b = (x - i * 2000) / 31.25, (z - j * 2000) / 31.25; k, l = min(63, int(a)), min(63, int(b)); a -= k; b -= l
        return h[l, k] * (1 - a) * (1 - b) + h[l, k + 1] * a * (1 - b) + h[l + 1, k] * (1 - a) * b + h[l + 1, k + 1] * a * b
    R, C, V, B = [], [], [], []; m = 0
    def eq(w, terms, b):
        nonlocal m
        for k, c in terms: R.append(m); C.append(k); V.append(w * c)
        B.append(w * b); m += 1
    for e in E:
        x = e['x']
        for a, b, c in zip(x, x[1:], x[2:]): eq(14 / (e['st'] / 5) ** 2, [(a, 1), (b, -2), (c, 1)], 0)
    at = {}
    for e in E:
        at.setdefault(e['a'], []).append((e, 0)); at.setdefault(e['b'], []).append((e, 1))
    for k, l in at.items():   # straight on through a junction
        for a in range(len(l)):
            for b in range(a + 1, len(l)):
                (p, i), (q, j) = l[a], l[b]; u, w = p['x'][1 if i == 0 else -2], q['x'][1 if j == 0 else -2]; o = node[k]; du = np.subtract(X[u], X[o]); dw = np.subtract(X[w], X[o]); lu, lw = np.hypot(*du), np.hypot(*dw)
                if u != w and lu and lw and np.dot(du, dw) / (lu * lw) < -0.8: eq(10, [(u, 1 / lu * 5), (o, -5 / lu - 5 / lw), (w, 5 / lw)], 0)
    for k in range(N):
        x, z = X[k]; q = Point(x, z)
        for t in ('t1', 't2'):
            g, l = LV[t]
            if up[k] and DECKS[t][0].distance(q) < DECKS[t][1]: eq(6, [(k, 1)], l)
            elif not up[k] and FRONT[t][0].distance(q) < FRONT[t][1]: eq(6, [(k, 1)], g)
        if not up[k]: eq(0.25, [(k, 1)], max(4.6, land(x, z)))
    # two pieces side by side with their asphalt touching (a ramp coming down beside the street it joins) are one surface
    T0 = STRtree([e['L'] for e in E]); lev = lambda f, s: up[f['x'][min(len(f['x']) - 1, int(round(s)))]]
    for e in E:
        for n0, k in list(enumerate(e['x']))[1:-1]:
            q = Point(X[k]); du = np.subtract(X[e['x'][n0 + 1]], X[e['x'][n0 - 1]])
            for j in T0.query(q.buffer(16)):
                f = E[j]; d = f['L'].distance(q)
                if f is e or d > (e['w'] + f['w']) / 2 * 1.15 + 2.2: continue
                s = f['L'].project(q) / f['L'].length * (len(f['x']) - 1); a = min(len(f['x']) - 2, int(s)); s -= a; dw = np.subtract(X[f['x'][a + 1]], X[f['x'][a]])
                if abs(np.dot(du, dw)) < .85 * np.hypot(*du) * np.hypot(*dw): continue
                if lev(f, a + s) == up[k]: eq(4, [(k, 1), (f['x'][a], s - 1), (f['x'][a + 1], -s)], 0)
    for k, h in ends.items():
        if k in node: eq(400, [(node[k], 1)], h)
    # what passes over what
    XS = []; deck = [(e, e['L']) for e in E]; T = STRtree([l for _, l in deck])
    for i, (e, l) in enumerate(deck):
        for j in T.query(l):
            f, g = deck[j]
            if j <= i or e['a'] in (f['a'], f['b']) or e['b'] in (f['a'], f['b']) or not l.intersects(g): continue
            for c in getattr(l.intersection(g), 'geoms', [l.intersection(g)]):
                if c.geom_type != 'Point': continue
                def pos(r, L): s = L.project(c) / L.length * (len(r['x']) - 1); a = min(len(r['x']) - 2, int(s)); return r['x'][a], r['x'][a + 1], s - a
                XS.append((pos(e, l), pos(f, g), c, bool(e['up']), bool(f['up'])))
    need = {}
    for turn in range(12):
        A = coo_matrix((V, (R, C)), (m, N)).tocsr(); b = np.array(B); h = spsolve((A.T @ A).tocsc(), A.T @ b); short = []
        for n, (p, q, c, ue, uf) in enumerate(XS):
            if ue == uf: continue
            if uf: p, q = q, p
            gap = h[p[0]] * (1 - p[2]) + h[p[1]] * p[2] - h[q[0]] * (1 - q[2]) - h[q[1]] * q[2]
            if gap < ROOM - 0.02: short.append((round(gap, 2), round(c.x), round(c.y))); need[n] = need.get(n, ROOM + 0.05) + (ROOM - gap) * 0.7; eq(8, [(p[0], 1 - p[2]), (p[1], p[2]), (q[0], q[2] - 1), (q[1], -q[2])], need[n])
        if not short: break
    out, steep = [], []
    for e in E:
        y = h[e['x']]; s = np.abs(np.diff(y)) / e['st']; steep.append((round(float(s.max()) * 100, 1), e['n'], [round(v) for v in (*e['p'][0], *e['p'][-1])])); L = e['L'].length; K = max(1, round(L / 6)); out.append({'k': [round(v, 1) for v in (*e['p'][0], *e['p'][-1])], 'h': [round(float(v), 2) for v in np.interp(np.linspace(0, 1, K + 1), np.linspace(0, 1, len(y)), y)]})
    done = {tuple(o['k']) for o in out}
    for p in copies():
        k = [round(v, 1) for v in (*p[0], *p[-1])]; l = LineString(p); e = next((e for e in E if e['L'].distance(l) < .5 and all(e['L'].distance(Point(q)) < .5 for q in p) and l.length > 6), None)
        if e is None or tuple(k) in done: continue
        done.add(tuple(k)); K = max(1, round(l.length / 6)); s = [e['L'].project(l.interpolate(i / K, normalized=True)) / e['L'].length for i in range(K + 1)]; out.append({'k': k, 'h': [round(float(v), 2) for v in np.interp(s, np.linspace(0, 1, len(e['x'])), h[e['x']])]})
    steep.sort(reverse=True); return out, {'pieces': len(E), 'crossings': len(XS), 'short': short, 'steepest %': steep[:6], 'turns': turn + 1, 'E': E, 'h': h, 'X': X}
if __name__ == '__main__':
    o, r = solve({'t1': (5.2, 11.2), 't2': (5.8, 11.8)}); E, h = r.pop('E'), r.pop('h'); X = r.pop('X'); print(r); print(len(json.dumps(o)))
    for t in DECKS: 
        ln, d = DECKS[t]; print(t, 'deck', [(round(X[k][0]), round(float(h[k]), 1)) for e in E if e['up'] for k in e['x'][::4] if ln.distance(Point(X[k])) < d][:30])
        ln, d = FRONT[t]; print(t, 'ground', [(round(X[k][0]), round(float(h[k]), 1)) for e in E if not e['up'] for k in e['x'][::4] if ln.distance(Point(X[k])) < d][:40])
