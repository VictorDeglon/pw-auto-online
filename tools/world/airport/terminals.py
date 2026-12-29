"""Both terminals inside, floor by floor: every space, wall, door, stair, elevator and piece of furniture. Terminal 2 is OpenStreetMap's indoor map (ODbL); of Terminal 1 it has the counters, security, washrooms, stairs and gates,
the rest is laid out here (T1 below) from its published figures. docs/airport.md says which is which. Shops and airlines have made-up names.
    python tools/world/airport/terminals.py [t1|t2] [--draw DIR]          (shapely 2.1+, numpy; wants build/airport/roads-*.json: ground.mjs --roads)
Writes data/towns/airport/t1.json and t2.json (run one each at the same time: ten seconds). One drawing a floor: what is walkable is cut out of the building's outline, so a floor ends where its wall stands, and nothing overlaps.
Checks itself: from the curb to every gate on foot, 0.4 m from everything that stops you.
"""
import json, math, sys, os, glob
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union as U, polygonize
from shapely import affinity
sys.path.insert(0, os.path.dirname(__file__)); from osmdata import ways, nodes, ROOT
import streets
W, N = ways(), nodes(); by = {w['id']: w for w in W}
E9, E27 = (-15818.4, 24636.7), (-13073.8, 25424.0); _L = math.hypot(E27[0] - E9[0], E27[1] - E9[1]); UX, UZ = (E27[0] - E9[0]) / _L, (E27[1] - E9[1]) / _L
P = lambda u, v: (E9[0] + UX * u - UZ * v, E9[1] + UZ * u + UX * v); UV = lambda p: ((p[0] - E9[0]) * UX + (p[1] - E9[1]) * UZ, -(p[0] - E9[0]) * UZ + (p[1] - E9[1]) * UX)
R = lambda u0, u1, v0, v1: Polygon([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]); way = lambda i: Polygon(by[i]['p']).buffer(0)
parts = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > .05]; lines = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type in ('LineString', 'LinearRing') and q.length > .02]
LV = {'t1': (5.3, 11.5), 't2': (5.6, 11.8)}                     # floors over the sea, metres: ground, departures
FLIGHT = 6.2
# ---- names of our own
AIR = ['Pacific Crest', 'Sol Air', 'Meridian', 'Blue Heron', 'Cascade Air', 'Tidewater', 'Borealis', 'Mesa Jet', 'Coronet', 'Altamar']
SHOP = ['Harbor News', 'Sandpiper Books', 'Tide & Thread', 'Longshore Market', 'Voltage', 'Cove Optics', 'Bluff & Bay', 'Kelp Forest Gifts', 'Mission Paper Co.', 'Surfline Supply', 'Old Mesa Market', 'Lantern Bay', 'Palomar Goods', 'Gull & Anchor']
FOOD = ['Mesquite Wharf', 'Tres Palmas Tacos', 'Night Fog Coffee', 'Golden Ladle', 'Pier Nine Pizza', 'Saltbox Kitchen', 'Redtail Taproom', 'Morning Marine Cafe', 'Lucky Koi Noodles', 'Citrus & Rye', 'The Long Table', 'Bayside Bagels', 'Agave Room', 'Sundeck Grill']
name = lambda L: L.pop(0) if L else 'Harbor Goods'
KH = {'hall': 5.2, 'gate': 5.2, 'wait': 5.2, 'tsa': 4.2, 'ticket': 5.2, 'shop': 3.3, 'food': 3.3, 'wc': 2.8, 'lounge': 3.3, 'bag': 4.6, 'customs': 3.6, 'dine': 5.2, 'terrace': 0}  # ceilings over their floor
OPEN = {'hall', 'gate', 'wait', 'tsa', 'bag', 'dine', 'ticket', 'customs'}
kind_of = lambda t: 'gate' if (t.get('name') or '').startswith('Gate ') or (t.get('name') or '').startswith('Gates ') or t.get('aeroway') == 'gate' and 'Agent' not in (t.get('name') or '') else 'wait' if 'Waiting' in (t.get('name') or '') else 'tsa' if 'TSA Check' in (t.get('name') or '') else 'ticket' if t.get('shop') == 'ticket' else 'bag' if 'Baggage Claim' in (t.get('name') or '') else 'wc' if t.get('amenity') == 'toilets' else 'food' if t.get('amenity') in ('restaurant', 'fast_food', 'cafe', 'bar', 'food_court') else 'lounge' if 'Lounge' in (t.get('name') or '') else 'shop' if t.get('shop') else 'customs' if 'Customs' in (t.get('name') or '') else 'hall' if t.get('indoor') == 'corridor' else None
def mapped(level, inside):
    out = []
    for w in W:
        t = w['t']; l = (t.get('level') or '').split(';')
        if str(level) not in l or not w['closed'] or t.get('indoor') is None or t.get('area') == 'no' or t.get('amenity') == 'fountain' or t.get('highway') == 'steps': continue
        g = Polygon(w['p']).buffer(0)
        if 'Agent' in (t.get('name') or ''): out.append(('agent', g, w['id'], '')); continue
        if g.area < 9 or not inside.buffer(1).contains(g.representative_point()): continue
        k = 'hall' if w['id'] in (1087748514, 1108022934) else kind_of(t); out.append((k or ('hall' if t.get('indoor') in ('corridor',) else 'closed'), g, w['id'], t.get('name') or ''))
    return out
# ---- Terminal 1, its concourse laid out by hand in its own axes: u along it from the west, v across it toward the street
GU = {n['t']['ref']: UV(n['p']) for n in N if n['t'].get('aeroway') == 'gate' and n['t'].get('ref', '')[:1] == '1' and len(n['t']['ref']) == 3}
T1 = [('tsa', way(1448697010), 1, 'TSA')] + [('ticket', way(i), i, '') for i in range(1430032183, 1430032194)] + [('wc', way(1448691170), 2, ''), ('closed', way(1448691171).union(way(1448691172)), 4, ''), ('closed', way(1448697004), 5, '')]
T1 += [('shop', R(938, 955, 309.6, 319.8), 6, ''), ('food', R(955.3, 964.6, 309.6, 319.8), 7, ''), ('shop', R(1012.7, 1025.5, 309.3, 319.3), 8, ''), ('food', R(1107, 1121, 311.5, 322), 9, ''), ('shop', R(1121.3, 1142, 311.5, 322), 10, ''), ('wc', R(1142.3, 1160, 311.5, 322), 11, ''), ('shop', R(1160.3, 1189.4, 311.5, 322), 12, ''), ('closed', R(1106.8, 1190, 322.2, 333), 13, ''),
       ('food', R(1190.6, 1202, 313, 318.8), 14, ''), ('food', R(1190.6, 1202, 319, 324.8), 15, ''), ('food', R(1190.6, 1202, 325, 330.4), 16, ''), ('food', R(1296.5, 1309, 313, 318.8), 17, ''), ('food', R(1296.5, 1309, 319, 324.8), 18, ''), ('shop', R(1296.5, 1309, 325, 330.4), 19, ''), ('dine', R(1202.2, 1296.3, 312, 330.6), 20, ''), ('terrace', R(1190.6, 1304, 330.9, 341.9), 21, '')]
for i, (u, k) in enumerate([(1064, 'wc'), (1107, 'food'), (1154, 'shop'), (1204, 'wc'), (1245, 'food'), (1285, 'shop'), (1331, 'wc'), (1376, 'food'), (1415, 'shop'), (1451, 'wc')]): T1.append((k, R(u - 6.5, u + 6.5, 280.5, 294.6), 30 + i, ''))
for i, (u, k) in enumerate([(1330.5, 'shop'), (1365, 'wc'), (1403, 'food'), (1444, 'shop'), (1487, 'wc')]): T1.append((k, R(u - 6, u + 6, 312, 325.6), 45 + i, ''))
def strip(gs, v0, v1, a, b, cuts):
    e = sorted([a, b] + [c for u in cuts for c in (u - 6.8, u + 6.8)]); gs = sorted(gs, key=lambda g: g[1]); seg = [(e[i], e[i + 1]) for i in range(0, len(e), 2)]; out = []
    for x, y in seg:
        G = [g for g in gs if x <= g[1] <= y]; m = [x] + [(p[1] + q[1]) / 2 for p, q in zip(G, G[1:])] + [y]
        for g, p, q in zip(G, m, m[1:]): out.append(('gate', R(p, q, v0, v1), 'g' + g[0], 'Gate ' + g[0]))
    return out
T1 += strip([(k, *v) for k, v in GU.items() if v[1] < 283 or k == '102'], 280.5, 295, 960.5, 1521, (1064, 1107, 1154, 1204, 1245, 1285, 1331, 1376, 1415, 1451)) + strip([(k, *v) for k, v in GU.items() if v[1] > 324], 311.6, 325.6, 1310, 1533, (1330.5, 1365, 1403, 1444, 1487)) + [('gate', R(1512, 1533, 295.2, 311.4), 'g101', 'Gate 101')]
T1 += [('hall', R(937.3, 1512, 294, 312.2), 60, ''), ('hall', R(945.2, 1189.7, 341, 367.7), 61, ''), ('hall', R(1102.4, 1106.7, 312, 342), 62, 'Exit')]
T1G = [('bag', R(951, 1186, 337.5, 359), 70, 'Baggage Claim'), ('hall', R(945.2, 1189.7, 336.5, 367.7), 71, ''), ('wc', R(1056, 1078, 328.5, 336.2), 72, ''), ('shop', R(1000, 1016, 329, 336.2), 73, '')]
B = {'t1': way(1241492462), 't2w': way(330621494), 't2e': way(31031530)}; B2 = U([B['t2w'], B['t2e']]).buffer(.3).buffer(-.3); OUT = {'t1': max(parts(B['t1']), key=lambda q: q.area), 't2': B2}
OUT['t2'] = max(parts(B2.difference(streets.LOW.intersection(box(-16000, 25230, -15430, 25262)).buffer(.3)).buffer(-.5, join_style='mitre').buffer(.5, join_style='mitre')), key=lambda q: q.area).simplify(.04)    # (the game's street is wider than the real one: the front stands back behind its walk)
HIGH = {61: 9.2, 14724873: 5.2, 71: 4.6}                       # halls taller than the rest
# ---- stairs, escalators, elevators: [kind, x0, z0 (foot), x1, z1 (head), width, way (+1 up, -1 down)]
FL = {'t1': [], 't2': []}; LIFT = {'t1': [], 't2': []}
for w in W:
    t = w['t']
    if t.get('highway') != 'steps': continue
    a, b = w['p'][0], w['p'][-1]; c = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); T = next((k for k, g in OUT.items() if g.contains(c)), None)
    if not T or t.get('level') in ('1;2', '2;1', '1') or math.hypot(a[0] - b[0], a[1] - b[1]) < 5.5: continue
    u = UV(a); conv = t.get('conveying'); up = t.get('incline', 'up') == 'up'
    if T == 't1' and u[1] < 330: continue
    FL[T].append({'k': 'esc' if conv else 'stair', 'a': a, 'b': b, 'up': up, 'd': 1 if up else -1})
fix = {} # which end is the foot: the mapped arrows say, for stairs beside an escalator that one's
for T in FL:
    for f in FL[T]:
        if f['k'] == 'esc' and not f['up']: f['a'], f['b'] = f['b'], f['a']
    for f in FL[T]:
        if f['k'] == 'stair':
            m = Point((f['a'][0] + f['b'][0]) / 2, (f['a'][1] + f['b'][1]) / 2); e = min((q for q in FL[T] if q['k'] == 'esc'), key=lambda q: Point((q['a'][0] + q['b'][0]) / 2, (q['a'][1] + q['b'][1]) / 2).distance(m)); d1 = math.hypot(f['a'][0] - e['a'][0], f['a'][1] - e['a'][1]); d2 = math.hypot(f['b'][0] - e['a'][0], f['b'][1] - e['a'][1]); f['d'] = 0
            if d2 < d1: f['a'], f['b'] = f['b'], f['a']
# each group stands on one line: even the ends out, 12.6 m long (30 degrees and two landings), side by side 1.9 m apart
def groups(T):
    L = FL[T]; G = []
    for f in L:
        m = ((f['a'][0] + f['b'][0]) / 2, (f['a'][1] + f['b'][1]) / 2)
        for g in G:
            if math.hypot(m[0] - g[0]['m'][0], m[1] - g[0]['m'][1]) < 9: f['m'] = m; g.append(f); break
        else: f['m'] = m; G.append([f])
    out = []
    for g in G:
        e = next((f for f in g if f['k'] == 'esc'), g[0]); d = np.array(e['b']) - np.array(e['a']); d /= np.hypot(*d); c = np.mean([f['m'] for f in g], axis=0); g.sort(key=lambda f: -(f['m'][0] - c[0]) * d[1] + (f['m'][1] - c[1]) * d[0]); n = np.array([-d[1], d[0]]); kinds = [(f['k'], f['d']) for f in g]
        if len(kinds) == 1: kinds = kinds
        out.append((c, d, n, kinds))
    return out
RUN = 12.9; NOT = [(-15459, 25198), (-15948, 25214), (-15925, 25242), (-15960, 25233)]    # (12.9 m: 30 degrees and two landings. NOT: the customs stairs, behind doors that stay shut)
def fit_stairs(T, low, up):
    """each group turned and moved along until its foot stands on the lower floor and its head on the upper one"""
    S, HO, FE = [], [], []
    for c, d, n, kinds in groups(T):
        if any(math.hypot(c[0] - x, c[1] - z) < 9 for x, z in NOT): continue
        w = [2.0 if k == 'stair' else 1.5 for k, _ in kinds]; tot = sum(w); best = None
        for s in (1, -1):
            for sh in (0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7):
                for sd in (0, *(m * v for v in np.arange(.7, 9.2, .7) for m in (1, -1))):
                    dd, nn, cc = d * s, n * s, c + d * sh + n * sd; q = lambda a, b, cc=cc, dd=dd, nn=nn: tuple(cc + dd * a + nn * b); r = lambda a0, a1, m=.12, q=q: Polygon([q(a0, -tot / 2 - m), q(a1, -tot / 2 - m), q(a1, tot / 2 + m), q(a0, tot / 2 + m)])
                    if low.covers(r(-RUN / 2 - 2.2, RUN / 2 - 2)) and up.covers(r(RUN / 2 - 1.2, RUN / 2 + 2.2)) and (best is None or abs(sh) + abs(sd) + (.5 if s < 0 else 0) < best[0]): best = (abs(sh) + abs(sd) + (.5 if s < 0 else 0), q, r)
        if not best: print(' ', T, 'no room for the stairs at', [round(v) for v in c]); continue
        _, q, r = best; o = -tot / 2; esc = [i for i, (k, _) in enumerate(kinds) if k == 'esc']
        for i, ((k, dr), wi) in enumerate(zip(kinds, w)): m = o + wi / 2; o += wi; S.append({'k': k, 'd': 0 if k == 'stair' else 1 if len(esc) > 1 and i == esc[0] else -1, 'a': q(-RUN / 2, m), 'b': q(RUN / 2, m), 'w': round(wi - .12, 2)})
        HO.append(r(-RUN / 2 + 3.2, RUN / 2 - 1.2)); FE.append(r(-RUN / 2 - 2.4, RUN / 2 + 2.4))
    return S, HO, FE
def fit_lifts(T, low, up, busy):
    """each elevator's shaft on floor at both levels, with room before its door"""
    out = []
    for x, z, _ in LIFTS[T]:
        best = None; a0 = math.atan2(UX, UZ) if T == 't1' else 0
        for r in np.arange(0, 9, .5):
            for k in range(max(1, int(r * 5))):
                th = 2 * math.pi * k / max(1, int(r * 5)); c = (x + r * math.cos(th), z + r * math.sin(th))
                for t in range(4):
                    a = a0 + t * math.pi / 2; f = (math.sin(a), math.cos(a)); n = (f[1], -f[0]); q = lambda u, v: (c[0] + n[0] * u + f[0] * v, c[1] + n[1] * u + f[1] * v); s = Polygon([q(-1.35, -1.35), q(1.35, -1.35), q(1.35, 1.35), q(-1.35, 1.35)]); g = Polygon([q(-1.6, -1.5), q(1.6, -1.5), q(1.6, 3.6), q(-1.6, 3.6)])
                    if low.covers(g) and up.covers(g) and not any(g.intersects(b) for b in busy): best = (c, a, s, g); break
                if best: break
            if best: break
        if best: out.append(best); busy.append(best[3])
        else: print(' ', T, 'no room for the elevator at', round(x), round(z))
    return out
LIFTS = {'t2': [(-15480.0, 25229.4, 1), (-15541.6, 25233.9, 0), (-15534.1, 25233.8, 0), (-15765.3, 25242.3, 0), (-15667.0, 25231.0, 0), (-15680.3, 25230.9, 0)], 't1': [(*P(970.8, 362.2), 0), (*P(1169.1, 362.2), 0)]}
# ---- a floor: what lies where, the walls between
def level(T, L, spaces, holes, lifts):
    O = OUT[T]; BI = O.buffer(-.28, join_style='mitre').buffer(0); reg = []; seen = Polygon()
    order = lambda s: {'closed': 0, 'wc': 1, 'shop': 2, 'food': 2, 'lounge': 2, 'ticket': 3, 'tsa': 4, 'gate': 5, 'wait': 5, 'customs': 5, 'bag': 5, 'dine': 6, 'terrace': 6, 'hall': 9}[s[0]]
    walk = U([g for k, g, *_ in spaces if k != 'closed']).buffer(.45, join_style='mitre').buffer(-.45, join_style='mitre').intersection(BI)
    shut = U([g for k, g, *_ in spaces if k == 'closed'] or [Polygon()]).difference(U([g for k, g, *_ in spaces if k not in ('closed', 'hall')])); walk = walk.difference(shut.buffer(-.05))
    for k, g, i, nm in sorted([s for s in spaces if s[0] not in ('closed', 'agent')], key=lambda s: (order(s), s[1].area)):
        g = g.buffer(.25, join_style='mitre').intersection(walk).difference(seen) if k != 'hall' else g.intersection(walk).difference(seen); g = g.buffer(-.15, join_style='mitre').buffer(.15, join_style='mitre')
        for q in parts(g):
            if q.area > 4: reg.append([k, q, i, nm]); seen = seen.union(q)
    rest = walk.difference(seen)                                    # slivers go to the hall beside them
    for q in parts(rest):
        near = [r for r in reg if r[1].distance(q) < .05 and r[0] in OPEN | {'terrace'}]
        if near: r = max(near, key=lambda r: r[1].buffer(.1).intersection(q).area); r[1] = r[1].union(q.buffer(.03)).buffer(0)
    seen = Polygon(); 
    for r in reg: r[1] = shapely.set_precision(r[1].difference(seen), .02); r[1] = max(parts(r[1]), key=lambda q: q.area); seen = seen.union(r[1])
    # what can't be reached is no floor
    G = {i: {j for j in range(len(reg)) if j != i and reg[i][1].buffer(.06).intersection(reg[j][1]).length > 2.2} for i in range(len(reg))}; todo = [i for i, r in enumerate(reg) if r[0] == 'hall' and r[1].area > 300]; ok = set(todo)
    while todo:
        for j in G[todo.pop()]:
            if j not in ok: ok.add(j); todo.append(j)
    lost = [reg[i][3] or reg[i][0] for i in range(len(reg)) if i not in ok]; reg = [r for i, r in enumerate(reg) if i in ok]
    if lost: print(' ', T, L, 'left out, no way in:', lost)
    tree = shapely.STRtree([r[1] for r in reg]); at = lambda x, z: next((int(i) for i in tree.query(Point(x, z)) if reg[i][1].contains(Point(x, z))), -1)
    net = shapely.node(shapely.union_all([r[1].boundary for r in reg], grid_size=.02)); seg = {}
    for l in lines(net):
        c = list(l.coords)
        for a, b in zip(c, c[1:]):
            d = math.hypot(b[0] - a[0], b[1] - a[1])
            if d < .02: continue
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); nx, nz = -(b[1] - a[1]) / d * .04, (b[0] - a[0]) / d * .04; l_, r_ = at(m[0] + nx, m[1] + nz), at(m[0] - nx, m[1] - nz)   # l_: on the side (-dz, dx)
            if l_ == r_: continue
            if l_ < r_ and l_ >= 0 or l_ < 0: a, b, l_, r_ = b, a, r_, l_                     # the walkable side on the left always
            seg.setdefault((l_, r_), []).append(LineString([a, b]))
    walls = []
    for (l_, r_), S in seg.items():
        for ln in lines(shapely.line_merge(U(S), directed=True)):
            c = list(ln.simplify(.03).coords)
            for a, b in zip(c, c[1:]):
                if math.hypot(b[0] - a[0], b[1] - a[1]) > .03: walls.append([a, b, l_, r_])
    return reg, walls, BI
def levels():
    J = {}
    m2 = [('hall' if i in (14744138, 14724873, 1106486666) else k, g, i, n) for k, g, i, n in mapped(1, OUT['t2'])]; m2 = [s for s in m2 if s[2] not in (1087755634,)]
    m2 += [('hall', Polygon([(-15816.5, 25236), (-15760, 25236), (-15760, 25250), (-15816.5, 25250)]).intersection(OUT['t2']), 900, '')]
    g2 = [s for s in mapped(0, OUT['t2']) if not (s[0] == 'customs' or s[2] in (1087741479, 1087741484, 1087742777, 1087741483, 1107886532))] + [('closed', way(1107886532), 901, '')]
    # washrooms on both floors at the foot of the stairs are mapped once
    J['t2'] = [(0, g2), (1, m2)]; J['t1'] = [(0, T1G), (1, T1)]; return J
if __name__ == '__main__':
    DRAW = sys.argv[sys.argv.index('--draw') + 1] if '--draw' in sys.argv else None
    import furnish; furnish.main(sys.modules[__name__], DRAW, [a for a in sys.argv[1:] if a in ('t1', 't2')] or ['t1', 't2'])
