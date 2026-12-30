"""The airfield in plan: runway, taxiways, aprons, shoulders, infields, the paint on them, lights and stands, worked out from OpenStreetMap (ODbL) and what the public USGS aerials show.
    build/airport/venv or any Python with shapely 2.1+ and numpy:   python tools/world/airport/field.py [--draw out.png]
Writes data/towns/airport/field.json (the pieces, in triangles) and src/world/towns/airport/site.js (what the game must know before anything is drawn). docs/airport.md says what is measured and what is guessed.
Every piece of paving is cut from one drawing, so no two overlap and none leaves a gap; all of it lies in one plane (PLANE), so no triangle ever crosses the ground under it.
"""
import json, math, sys, os
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, MultiPolygon, Point, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely import affinity
sys.path.insert(0, os.path.dirname(__file__)); from osmdata import ways, nodes, ROOT
W, N = ways(), nodes(); by = {w['id']: w for w in W}
# ---- the runway: its two ends as the FAA publishes them (32-44.227345N 117-12.261387W; 32-43.800090N 117-10.498298W)
E9, E27 = np.array([-15818.4, 24636.7]), np.array([-13073.8, 25424.0]); LEN = float(np.hypot(*(E27 - E9))); UX, UZ = (E27 - E9) / LEN; HALF = 30.48
FT = 0.3048 * LEN / (9401 * 0.3048) # (the game's map is a hair off true scale here: a foot is what makes the runway 9401 of them)
P = lambda u, v: (E9[0] + UX * u - UZ * v, E9[1] + UZ * u + UX * v)   # u: metres from the west end, v: to the south
UV = lambda x, z: ((x - E9[0]) * UX + (z - E9[1]) * UZ, -(x - E9[0]) * UZ + (z - E9[1]) * UX)
rect = lambda u0, u1, v0, v1: Polygon([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)])
# ---- inside the fence (OSM: barrier, apron, aerodrome), drawn once round; through the terminals it runs under their floors
FENCE = Polygon([(-15943,24528), (-15868,24537), (-14604,24897), (-14566,24843), (-14538,24817), (-14497,24744), (-14481,24686), (-14465,24657), (-14353,24457), (-14340,24443), (-14312,24425), (-14281,24417),
  (-14245,24441), (-14180,24461), (-14123,24495), (-14066,24516), (-13985,24634), (-13888,24789), (-13871,24783), (-13816,24861), (-13850,24889), (-13754,25019), (-13738,25007), (-13727,24976), (-13704,24983), (-13706,24994), (-13601,25024), (-13561,24896), (-13553,24897), (-13550,24885), (-13513,24895), (-13491,24862), (-13437,24879), (-13406,24903), (-13336,24984), (-13364,25010), (-13342,25034), (-13327,25026), (-13312,25045), (-13297,25049), (-13274,25033),
  (-13232,25089), (-13223,25105), (-13182,25159), (-13160,25198), (-13108,25258), (-13068,25312), (-13051,25345), (-13034,25390), (-13032,25410), (-13044,25458), (-13078,25470), (-13272,25532), (-13387,25582), (-13494,25627), (-13549,25641), (-13599,25627), (-13632,25604), (-13646,25576), (-13668,25543), (-13676,25531), (-13740,25440), (-13762,25426), (-13883,25392), (-13910,25374), (-14107,25319), (-14149,25308), (-14176,25349), (-14227,25333), (-14240,25362), (-14166,25364), (-14191,25449), (-14199,25477),
  (-14275,25476), (-14305,25475), (-14498,25465), (-14638,25444), (-14654,25440), (-14665,25435), (-14683,25420), (-14695,25402), (-14710,25369), (-14719,25355), (-14729,25342), (-14742,25328), (-14750,25317), (-14756,25300), (-14790,25295), (-14990,25238), (-15000,25200), (-14993,25165), (-14990,25142), (-15035,25131), (-15026,25077), (-15043,25050), (-15057,25037), (-15293,24966), (-15325,24960), (-15367,25169), (-15354,25205), (-15372,25218), (-15405,25225), (-15450,25215),
  (-15560,25215), (-15600,25215), (-15900,25205), (-16014,25200), (-16037,25197), (-16058,25190), (-16085,25186), (-16110,25153), (-16110,25138), (-16187,25123), (-16163,24915), (-16139,24881), (-16100,24808), (-16016,24706), (-16006,24690), (-15982,24608), (-15975,24584), (-15948,24540)]).buffer(0)
# the game's streets are laid wider than the real ones, some higher than the field: the paving keeps clear of their walks, with room for a bank up to them
import streets; _h = streets.heights(); _keep = []
for r in streets.of(FENCE):
    if r['up'] or r['p'].distance(FENCE) > 24: continue
    for s in np.arange(0, r['p'].length + 4, 4):
        q = r['p'].interpolate(s); y = _h(q.x, q.y); y = float(np.interp(s / r['p'].length, np.linspace(0, 1, len(r['h'])), r['h'])) if y is None and r['h'] else y; d = y - (5.1 - 2.5e-4 * (q.x + 14600) + 5e-4 * (q.y - 25100)) if y is not None else 0; _keep.append(q.buffer(r['w'] + (4.6 if d > .15 else 1.4) + 2.4 * max(0, abs(d) - .7), 8))   # (the land goes up to a higher one from farther off)
FENCE = FENCE.difference(unary_union(_keep)).buffer(-2.5, join_style='mitre').buffer(2.5, join_style='mitre', mitre_limit=2); FENCE = max(getattr(FENCE, 'geoms', [FENCE]), key=lambda g: g.area).simplify(.4); FENCE = Polygon([(round(x, 1), round(z, 1)) for x, z in FENCE.exterior.coords])
assert FENCE.is_valid and FENCE.geom_type == 'Polygon'; print('inside the fence', round(FENCE.area / 1e4), 'ha')
poly = lambda i: Polygon(by[i]['p']).buffer(0)
TERM = {'t1': poly(1241492462), 't2w': poly(330621494), 't2e': poly(31031530)}
SITE1B = poly(1509308364)
NORTH = {k: poly(i) for k, i in {'arff': 549418965, 'tower': 485428859, 'cab': 485428860, 'tankA': 565199560, 'tankB': 565199563, 'fuel': 565199569, 'cargo': 565202001, 'ops': 565194539, 'hangarA': 404391137, 'hangarB': 404391226, 'hangarC': 404391535, 'support': 854797600}.items()}
WALLS = unary_union(list(TERM.values()) + list(NORTH.values()) + [SITE1B])
# ---- paving
taxi = [w for w in W if w['t'].get('aeroway') in ('taxiway', 'taxilane') and len(w['p']) > 1 and LineString(w['p']).length > 2]
lines = [(w['t'].get('ref', ''), LineString(w['p'])) for w in taxi]
RUN = rect(0, LEN, -HALF, HALF); EMAS = rect(-12 - 315 * FT, -12, -109 * FT, 109 * FT)
wide = lambda ref: 11.43 + (3.2 if ref[:1] in 'ABC' and len(ref) > 1 else 0)
T = unary_union([l.buffer(wide(r), cap_style='flat', join_style='round') for r, l in lines] + [RUN]); T = T.buffer(14).buffer(-14)   # (fillets where they meet)
APRON = unary_union([Polygon(by[i]['p']).buffer(0) for i in (625964914, 625964916, 625964915)]) # cargo's stands north of the runway, freight, the private terminal
# south of taxiway B everything in front of the terminals is concrete, as far as the fence
SOUTH = Polygon([P(u, v) for u, v in ((-420, 60), (150, 62), (700, 62), (1120, 128), (1540, 128), (1560, 176), (1560, 900), (-900, 900), (-900, 60))]).intersection(FENCE)
PAVED = unary_union([T, APRON, SOUTH]).intersection(FENCE).buffer(0)
ISL = FENCE.difference(PAVED)                      # what taxiways leave: islands and margins
near = T.union(SOUTH).buffer(9.2)
GREEN = ISL.intersection(near); INNER = ISL.difference(near)
# what the islands are, by where they lie (aerials): sealed dark, or bare earth
EARTH = unary_union([rect(1960, 2185, 40, 116), rect(2335, 2660, 38, 86), rect(2335, 2580, 120, 210), rect(1990, 2300, 150, 420), rect(2560, 2745, -140, -96), rect(-300, 2900, -120, -72)])
LOT = FENCE.intersection(Polygon([P(1000, -60), P(1000, -900), P(2300, -900), P(2300, -190), P(1900, -170), P(1500, -170), P(1240, -110)])) # the service yards north of the runway: asphalt
part = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 0.4]
CONC = unary_union([SOUTH, APRON, rect(-60, 338, -HALF, HALF)] + [l.buffer(40) for r, l in lines if r in ('C', 'F', 'H', 'J', 'C1', 'C2', 'B9', 'B10', 'B1', 'P')])
ASPH = unary_union([l.buffer(wide(r) + 2, cap_style='flat') for r, l in lines if r == 'B'] + [rect(560, 2400, HALF, 118)]) # (B east of the terminals)
layers = [('emas', EMAS)]
rest = lambda g, *o: g.difference(unary_union([q for _, q in layers] + list(o))) if layers else g
layers.append(('runC', rest(RUN.intersection(rect(-5, 338, -40, 40))))); layers.append(('run', rest(RUN)))
tpav = PAVED.difference(RUN)
conc = tpav.intersection(CONC.difference(ASPH.difference(rect(-500, 560, 0, 400)))).difference(rect(560, 2400, HALF, 100))
layers.append(('conc', rest(conc))); layers.append(('taxi', rest(tpav)))
layers.append(('green', rest(GREEN))); layers.append(('earth', rest(INNER.intersection(EARTH.union(rect(-400, 40, -400, 60)))))); layers.append(('yard', rest(INNER.intersection(LOT)))); layers.append(('seal', rest(INNER)))
HOLE = WALLS.intersection(FENCE)
def grid(g, s=0.05): return shapely.set_precision(g, s)
cover = [(k, grid(g.intersection(FENCE).difference(HOLE).buffer(0))) for k, g in layers]
# one set of lines for all of them: shared corners, no gaps
net = shapely.node(shapely.union_all([q.boundary for _, g in cover for q in part(g)], grid_size=0.05)); faces = [f for f in polygonize(net) if f.area > 0.05]
tree = shapely.STRtree([g for _, g in cover]); pieces = {k: [] for k, _ in cover}; lost = 0
for f in faces:
    c = f.representative_point(); hit = [i for i in tree.query(c) if cover[i][1].covers(c)]
    if hit: pieces[cover[hit[0]][0]].append(f)
    elif FENCE.difference(HOLE).buffer(-0.2).covers(c): lost += f.area; pieces['taxi'].append(f)
print('faces', len(faces), 'unclaimed m2', round(lost, 1), {k: round(sum(f.area for f in v)) for k, v in pieces.items()})
if '--draw' in sys.argv:
    from PIL import Image, ImageDraw
    x0, z0, k = -16250, 24380, 0.6; im = Image.new('RGB', (1960, 790), (40, 44, 40)); D = ImageDraw.Draw(im); C = {'emas': (150, 160, 175), 'runC': (190, 186, 176), 'run': (60, 62, 66), 'conc': (205, 200, 190), 'taxi': (100, 98, 95), 'green': (60, 130, 100), 'earth': (170, 150, 115), 'yard': (125, 118, 110), 'seal': (84, 84, 90)}
    for kk, v in pieces.items():
        for f in v:
            D.polygon([((x - x0) * k, (z - z0) * k) for x, z in f.exterior.coords], fill=C[kk])
    for g in TERM.values(): D.polygon([((x - x0) * k, (z - z0) * k) for x, z in g.exterior.coords], outline=(255, 80, 80))
    im.save(sys.argv[sys.argv.index('--draw') + 1])
# ---- paint, in the order it covers: what comes first keeps its place, so no two coats lie in one plane
from glyphs import glyph
PAINT = []; U = unary_union; paved_ = {k: U(v) for k, v in pieces.items() if v}; HARD = U([paved_[k] for k in ('run', 'runC', 'conc', 'taxi', 'yard', 'emas') if k in paved_])
WHITE, YEL, BLK, RED, GRN, BLU = 'w', 'y', 'k', 'r', 'g', 'b'
put = lambda c, g: PAINT.append((c, g))
def text(t, h, w, x, z, dx, dz): # reading with its top toward (dx, dz)
    a = math.atan2(dx, -dz); return affinity.translate(affinity.rotate(glyph(t, h, w), a, origin=(0, 0), use_radians=True), x, z)
F = lambda v: v * FT
DISP = {9: F(1000), 27: F(1810)}
rw = []
for end in (9, 27):
    s = (lambda u: u) if end == 9 else (lambda u: LEN - u); R = lambda a, b, v0, v1, s=s: rect(min(s(a), s(b)), max(s(a), s(b)), v0, v1); d = DISP[end]
    rw.append(R(d - F(10), d, -HALF + 1, HALF - 1))                                   # the threshold's bar
    for i in range(8):
        for m in (-1, 1): a = F(5.75) * (1 + 2 * i); rw.append(R(d + F(20), d + F(170), min(m * a, m * (a + F(5.75))), max(m * a, m * (a + F(5.75)))))
    x, z = P(s(d + F(240)), 0); dx, dz = (UX, UZ) if end == 9 else (-UX, -UZ); rw.append(text(str(end), F(60), F(7.5), x, z, dx, dz))
    for k, n in ((500, 3), (1500, 2), (2000, 2), (2500, 1), (3000, 1)):
        for i in range(n):
            for m in (-1, 1): a = F(36) + i * F(11); rw.append(R(d + F(k), d + F(k + 75), min(m * a, m * (a + F(6))), max(m * a, m * (a + F(6)))))
    for m in (-1, 1): rw.append(R(d + F(1000), d + F(1150), min(m * F(36), m * F(66)), max(m * F(36), m * F(66))))
    for a in np.arange(d - F(120), F(40), -F(200)):                                    # arrows up to a displaced threshold, heads just before it
        rw.append(U([R(a - F(80), a - F(20), -F(1.5), F(1.5)), Polygon([P(s(a), 0), P(s(a - F(45)), -F(7.5)), P(s(a - F(45)), -F(4.5)), P(s(a - F(12)), 0), P(s(a - F(45)), F(4.5)), P(s(a - F(45)), F(7.5))]).buffer(0)]))
    for v in (-F(72), -F(36), F(36), F(72)): rw.append(Polygon([P(s(d - F(18)), v), P(s(d - F(63)), v - F(7.5)), P(s(d - F(63)), v - F(4.5)), P(s(d - F(30)), v), P(s(d - F(63)), v + F(4.5)), P(s(d - F(63)), v + F(7.5))]).buffer(0))
a = DISP[9] + F(330)
while a + F(120) < LEN - DISP[27] - F(330): rw.append(rect(a, a + F(120), -F(1.5), F(1.5))); a += F(200)
for m in (-1, 1): rw.append(rect(0, LEN, min(m * (HALF - .3), m * (HALF - .3 - F(3))), max(m * (HALF - .3), m * (HALF - .3 - F(3)))))
put(WHITE, U(rw).intersection(RUN))
for k in range(0, 6): u = -12 - F(315) + 6 + k * F(50); put(YEL, U([Polygon([P(u, 0), P(u - 20, m * 22), P(u - 21.3, m * 22), P(u - 1.3, 0)]).buffer(0) for m in (-1, 1)]).intersection(EMAS))
# holding positions: two solid lines and two broken ones across the taxiway, the broken ones toward the runway; the red panel with the runway's name before it
HOLD, near_line = [], shapely.STRtree([l for _, l in lines])
for n in N:
    if n['t'].get('aeroway') != 'holding_position': continue
    q = Point(n['p']); i = near_line.nearest(q); ref, l = lines[i]
    if l.distance(q) > 3 or not FENCE.contains(q): continue
    s0 = l.project(q); a, b = l.interpolate(max(0, s0 - 2)), l.interpolate(min(l.length, s0 + 2)); d = np.array([b.x - a.x, b.y - a.y]); d /= np.hypot(*d); u, v = UV(*n['p'])
    to = np.array(P(min(LEN, max(0, u)), 0)) - np.array(n['p']); d = d if np.dot(d, to) > 0 else -d; HOLD.append((n['p'], d, ref, abs(v)))
bar = lambda p, d, a0, a1, b0, b1: Polygon([(p[0] + d[0] * a - d[1] * b, p[1] + d[1] * a + d[0] * b) for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))])
for p, d, ref, v in HOLD:
    across = [b for b in (bar(p, d, -.1, .1, -26, 26).intersection(PAVED).geoms if hasattr(bar(p, d, -.1, .1, -26, 26).intersection(PAVED), 'geoms') else [bar(p, d, -.1, .1, -26, 26).intersection(PAVED)]) if b.distance(Point(p)) < 1]; w0 = -26; w1 = 26
    if across: c = np.array(across[0].exterior.coords); t = -(c[:, 0] - p[0]) * d[1] + (c[:, 1] - p[1]) * d[0]; w0, w1 = max(-24, t.min() + .6), min(24, t.max() - .6)
    if v > 88: put(YEL, U([bar(p, d, -.15, .15, b, min(w1, b + .9)) for b in np.arange(w0, w1, 1.8)])); continue   # (one taxiway before another: a single broken line)
    put(YEL, U([bar(p, d, a, a + .3, w0, w1) for a in (-2.1, -1.5)] + [bar(p, d, a, a + .3, b, min(w1, b + .9)) for a in (-.9, -.3) for b in np.arange(w0, w1, 1.8)])); put(BLK, bar(p, d, -2.4, .3, w0 - .2, w1 + .2))
    c = np.array(p) - d * 6.2
    for m in (-1, 1): q = c + np.array([-d[1], d[0]]) * 4.4 * m; put(WHITE, text('9-27' if d @ np.array([-UZ, UX]) > 0 else '27-9', 2.6, .42, q[0], q[1], d[0], d[1])); put(RED, bar(q, d, -1.9, 1.9, -3.3, 3.3))
# ---- the stands: where each aircraft's nose comes to rest, from its lead-in line and the end of its jet bridge
GN = {n['t'].get('ref'): n for n in N if n['t'].get('aeroway') == 'gate'}; JB = {w['t'].get('ref'): w['p'] for w in W if w['t'].get('aeroway') == 'jet_bridge'}; PK = [w for w in W if w['t'].get('aeroway') == 'parking_position' and len(w['p']) > 1]
NOSE, SIDE, LONG, SPAN = 5.4, 2.0, 37.6, 35.8                                            # an A320's: door behind the nose, off the middle line, length, span
hyp = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]); GATES, STANDS = [], []
def plane(nose, h, L=LONG, S=SPAN): l = (h[1], -h[0]); q = lambda a, b: (nose[0] - h[0] * a + l[0] * b, nose[1] - h[1] * a + l[1] * b); return U([Polygon([q(0, 2), q(0, -2), q(L, -2), q(L, 2)]), Polygon([q(L * .33, 2), q(L * .56, S / 2), q(L * .64, S / 2), q(L * .56, 2), q(L * .56, -2), q(L * .64, -S / 2), q(L * .56, -S / 2), q(L * .33, -2)]), Polygon([q(L * .86, -6), q(L * .86, 6), q(L, 6), q(L, -6)])])
for r, n in sorted(GN.items(), key=lambda e: int(e[0])):
    p = JB[r]; p = p if hyp(p[0], n['p']) < hyp(p[-1], n['p']) else p[::-1]; e = p[-1]; best = None
    for w in PK:
        a, b = w['p'][-2], w['p'][-1]; a2, b2 = w['p'][1], w['p'][0]
        for f, t in ((a, b), (a2, b2)):
            L = hyp(f, t)
            if L < 3: continue
            h = ((t[0] - f[0]) / L, (t[1] - f[1]) / L); dx, dz = e[0] - t[0], e[1] - t[1]; along, off = dx * h[0] + dz * h[1], dx * h[1] - dz * h[0]
            if -14 < along < 9 and 1 < off < 14 and (best is None or abs(along) + off < best[0]): best = (abs(along) + off, h, (t[0] + h[0] * (along + NOSE), t[1] + h[1] * (along + NOSE)), w)
    turned = r == '51' and best and best[1]                                             # (its line is drawn the wrong way round: the bridge's head opens west, so the aircraft stands west of it with its nose to the building)
    if turned: best = None
    if best: h, nose, line = best[1], best[2], best[3]['p'] if hyp(best[3]['p'][-1], best[2]) < hyp(best[3]['p'][0], best[2]) else best[3]['p'][::-1]
    else:
        north = UV(*e)[1] < UV(*n['p'])[1]; h = (-UZ, UX) if north else (UZ, -UX); l = (h[1], -h[0])
        if r == '101': h = (-UX, -UZ); l = (h[1], -h[0])
        if turned: h = (-turned[0], -turned[1]); l = (h[1], -h[0])
        c = (e[0] - l[0] * SIDE, e[1] - l[1] * SIDE); nose = (c[0] + h[0] * NOSE, c[1] + h[1] * NOSE); line = [(nose[0] - h[0] * 62, nose[1] - h[1] * 62), nose]
    if best and hyp(line[-1], nose) > .5: line = list(line) + [nose]
    l = (h[1], -h[0]); door = (nose[0] - h[0] * NOSE + l[0] * SIDE, nose[1] - h[1] * NOSE + l[1] * SIDE)
    GATES.append({'n': r, 'g': n['p'], 'j': [tuple(q) for q in p[:-1]] + [door], 'nose': nose, 'h': h, 'line': line, 'closed': n['t'].get('access') == 'no' or r == '122'})
taken = []
for g in sorted(GATES, key=lambda g: (g['closed'], int(g['n']) % 7)):                   # a neighbour's wing in the way: that stand is empty, its bridge drawn back
    s = plane(g['nose'], g['h']).buffer(1.2); g['full'] = not g['closed'] and FENCE.covers(plane(g['nose'], g['h'])) and not s.intersects(WALLS) and not any(s.intersects(t) for t in taken) and not any(s.intersects(LineString(o['j']).buffer(1.9)) for o in GATES if o is not g)
    if g['full']: taken.append(s)
print('gates', len(GATES), 'with an aircraft', sum(g['full'] for g in GATES), 'empty:', [g['n'] for g in GATES if not g['full']])
for w in PK:
    r = w['t'].get('ref'); p = w['p']
    if r and (r[0] in 'NnW' or r in ('1', '2', '3', '4', '5', '10', '11', '12', '13', '14')):
        p = p if not r[0] in 'Nn' or UV(*p[-1])[1] < UV(*p[0])[1] else p[::-1]
        if r in ('1', '2', '3', '4'): p = p if p[-1][1] < p[0][1] else p[::-1]
        L = hyp(p[-2], p[-1]); h = ((p[-1][0] - p[-2][0]) / L, (p[-1][1] - p[-2][1]) / L); STANDS.append({'n': r.upper(), 'nose': p[-1], 'h': h, 'line': p})
marks, blackbox = [], []
for g in GATES + STANDS:
    L = LineString(g['line']); marks.append(L.buffer(.16, cap_style='flat')); marks.append(bar(g['nose'], g['h'], -.45, -.05, -2.2, 2.2)); c = np.array(g['nose']) - np.array(g['h']) * 27; q = c + np.array([-g['h'][1], g['h'][0]]) * 4.2
    t = text(g['n'], 2.6, .42, q[0], q[1], g['h'][0], g['h'][1]); put(YEL, t); w = max(2.2, len(g['n']) * 1.15 + .7); put(BLK, bar(q, g['h'], -1.8, 1.8, -w, w))
put(YEL, U(marks).intersection(HARD))
for g in GATES: # the red line nobody parks inside while an aircraft moves
    s = affinity.scale(plane(g['nose'], g['h']), 1, 1).convex_hull.buffer(2.6, join_style='mitre').simplify(.3); g['zone'] = s
if GATES: z = U([g['zone'] for g in GATES]); put(RED, U([g['zone'].exterior.buffer(.11, cap_style='flat') for g in GATES]).intersection(HARD).difference(U([LineString(g['line']).buffer(1) for g in GATES])))
# ---- service roads: OSM's inside the fence, white edges like a zip where they cross a taxiway
SERV = [LineString(w['p']).intersection(FENCE.buffer(-4)) for w in W if w['t'].get('highway') in ('service', 'unclassified', 'track') and len(w['p']) > 1 and LineString(w['p']).intersects(FENCE.buffer(-4))]
SERV = [g for q in SERV for g in (q.geoms if hasattr(q, 'geoms') else [q]) if g.geom_type == 'LineString' and g.length > 25]
sv = U([l.buffer(3.7, cap_style='flat') for l in SERV]).buffer(.6).buffer(-.6) if SERV else Polygon(); ed = sv.boundary.buffer(.09, cap_style='flat'); put(WHITE, ed.intersection(U([paved_['conc'], paved_['taxi']])).difference(T.buffer(1)))
cl = U([U([shapely.ops.substring(l, a, min(l.length, a + 3)) for a in np.arange(4, l.length - 4, 9)]) for l in SERV]) if SERV else Polygon(); put(WHITE, cl.buffer(.07, cap_style='flat').intersection(HARD).difference(RUN))
piece = lambda l, a, o: (lambda p, q, d: Polygon([(p[0] - d[1] * (o + e) + d[0] * f, p[1] + d[0] * (o + e) + d[1] * f) for e, f in ((-.13, 0), (.13, 0), (.13, 1.2), (-.13, 1.2))]))(l.interpolate(a).coords[0], None, (lambda A, B: ((B[0] - A[0]) / 1.2, (B[1] - A[1]) / 1.2))(l.interpolate(a).coords[0], l.interpolate(a + 1.2).coords[0]))
zipc = [l.intersection(T) for l in SERV]; zl = [q for g in zipc for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and q.length > 8]
if zl: put(WHITE, U([U([piece(l, a, m * (3.6 + .25 * (1 if k % 2 else -1))) for k, a in enumerate(np.arange(.6, l.length - 1.5, 1.2))]) for l in zl for m in (-1, 1)]).difference(RUN))
# ---- taxiways: middle line yellow (edged in black on concrete), double lines along the edges, yellow bars across the green shoulders
tc = U([l for _, l in lines]); tcb = tc.buffer(.15, cap_style='flat').intersection(FENCE).difference(RUN); lead = tc.buffer(.15, cap_style='flat').intersection(RUN).difference(U([RUN.boundary.buffer(1.6)] + rw)); put(YEL, tcb.union(lead)); put(BLK, tc.buffer(.3, cap_style='flat').intersection(paved_['conc']))
ge = paved_['green']; edge = [g for g in (lambda b: b.geoms if hasattr(b, 'geoms') else [b])(shapely.line_merge(ge.boundary.intersection(PAVED.difference(RUN).buffer(.12)).difference(RUN.buffer(1.5)))) if g.geom_type == 'LineString' and g.length > 6]
inn = lambda a, b: U([g.buffer(b, cap_style='flat') for g in edge]).difference(U([g.buffer(a) for g in edge])).intersection(PAVED); put(YEL, U([inn(.35, .5), inn(.65, .8)]))
bars, blue = [], []
for g in edge + [q for q in (lambda b: b.geoms if hasattr(b, 'geoms') else [b])(shapely.line_merge(ge.boundary.intersection(RUN.buffer(.15)))) if q.length > 6]:
    for s0 in np.arange(5, g.length - 3, 15.24):
        a, b = g.interpolate(s0 - .5), g.interpolate(s0 + .5); L = math.hypot(b.x - a.x, b.y - a.y)
        if L < .9: continue
        d = ((b.x - a.x) / L, (b.y - a.y) / L); m = 1 if ge.contains(Point(a.x - d[1] * 1.2, a.y + d[0] * 1.2)) else -1; bars.append(Polygon([(a.x - d[1] * m * k + d[0] * e, a.y + d[0] * m * k + d[1] * e) for k, e in ((.5, 0), (8, 0), (8, .92), (.5, .92))]))
        if int(s0 / 15.24) % 2 == 0 and not RUN.buffer(.5).contains(a): blue.append((a.x - d[1] * m * .9, a.y + d[0] * m * .9))
put(YEL, U(bars).intersection(ge.buffer(-.05)))
# cut each coat out of the ones after it, and out of what has no ground
seen = HOLE.buffer(.3); out = []
for c, g in PAINT:
    g = g.intersection(FENCE).difference(seen)
    if not g.is_empty: out.append((c, g)); seen = shapely.union(seen, g)
def tri(g, sl=.008):
    r = []
    for q in part(g):
        q = q.simplify(sl)
        for t in shapely.constrained_delaunay_triangles(q).geoms:
            if t.area < 1e-4: continue
            c = list(t.exterior.coords)[:3]; a = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]); r += c if a < 0 else [c[0], c[2], c[1]]  # (seen from above, y up: this way round)
    return r
OX, OZ = -14600, 25100; I = lambda L, k=100: [round((v - o) * k) for q in L for v, o in zip(q, (OX, OZ))]; J = {'o': [OX, OZ], 'tri': {k: I(tri(U(v))) for k, v in pieces.items() if v}, 'paint': {}}
for c in 'wykr': J['paint'][c] = I([p for k, g in out if k == c for p in tri(g, .03)])
# ---- lights and signs
two = lambda p: [round(float(p[0]), 2), round(float(p[1]), 2)]; LI = {'edgeW': [], 'edgeY': [], 'mid': [], 'thrG': [], 'endR': [], 'tdz': [], 'blue': [two(p) for p in blue], 'papi': []}
for u in np.arange(30, LEN - 10, 60):
    for m in (-1, 1): LI['edgeY' if u < 610 or u > LEN - 610 else 'edgeW'].append(two(P(u, m * (HALF + 1.2))))
for u in np.arange(DISP[9] + 20, LEN - DISP[27] - 20, 15.24): LI['mid'].append(two(P(u, .9)))
for v in np.arange(-HALF + 2, HALF - 1, 3): LI['thrG'] += [two(P(DISP[9] - 4, v)), two(P(LEN - DISP[27] + 4, v))]; LI['endR'] += [two(P(1, v)), two(P(LEN - 1, v))]
for e, s in ((9, lambda u: u), (27, lambda u: LEN - u)):
    for k in range(1, 20):
        for m in (-1, 1):
            for j in range(3): LI['tdz'].append(two(P(s(DISP[e] + k * F(100)), m * (F(36) + j * 1.5))))
for i in range(4): LI['papi'] += [[*two(P(DISP[9] + F(1000), -HALF - 15 - 9 * i)), i, 9], [*two(P(LEN - DISP[27] - F(1000), -HALF - 15 - 9 * i)), i, 27]]
J['lights'] = LI; J['signs'] = [[*two(np.array(p) - np.array([-d[1], d[0]]) * m * 20 - d * 1.5), round(math.atan2(-d[0], -d[1]), 3), re_ or 'B', round(v)] for p, d, re_, v in HOLD for m in (-1, 1) if FENCE.buffer(-2).contains(Point(np.array(p) - np.array([-d[1], d[0]]) * m * 20 - d * 1.5)) and not PAVED.contains(Point(np.array(p) - np.array([-d[1], d[0]]) * m * 20 - d * 1.5))]
J['gates'] = [{'n': g['n'], 'g': two(g['g']), 'j': [two(q) for q in g['j']], 'nose': two(g['nose']), 'h': [round(v, 4) for v in g['h']], 'full': g['full']} for g in GATES]; J['stands'] = [{'n': s['n'], 'nose': two(s['nose']), 'h': [round(v, 4) for v in s['h']]} for s in STANDS]
J['roads'] = [[two(p) for p in l.simplify(.4).coords] for l in SERV]; J['taxi'] = [[r] + [two(p) for p in l.simplify(.3).coords] for r, l in lines]
# the fence: all the way round, but where a building is the edge
fe = FENCE.exterior.difference(U([g.buffer(3.2) for g in TERM.values()] + [SITE1B.buffer(8), NORTH['hangarA'].buffer(3), NORTH['hangarB'].buffer(3), NORTH['hangarC'].buffer(3)])); J['fence'] = [[two(p) for p in l.simplify(.05).coords] for l in shapely.line_merge(fe).geoms if l.length > 6]; J['edge'] = [two(p) for p in FENCE.exterior.coords[:-1]]
json.dump(J, open(ROOT + '/data/towns/airport/field.json', 'w'), separators=(',', ':')); print('field.json', os.path.getsize(ROOT + '/data/towns/airport/field.json') // 1024, 'KB', {k: len(v) // 6 for k, v in J['tri'].items()}, {k: len(v) // 6 for k, v in J['paint'].items()}, {k: len(v) for k, v in LI.items()}, 'signs', len(J['signs']), 'roads', len(J['roads']))
a = {k: sum(f.area for f in v) for k, v in pieces.items()}; b = {k: sum(abs((v[i + 2] - v[i]) * (v[i + 5] - v[i + 1]) - (v[i + 3] - v[i + 1]) * (v[i + 4] - v[i])) / 2e4 for i in range(0, len(v), 6)) for k, v in J['tri'].items()}
assert all(abs(a[k] - b[k]) < 2 + a[k] * 1e-3 for k in b), (a, b)                         # what the triangles cover is what was drawn
if '--paint' in sys.argv:
    from PIL import Image, ImageDraw
    x0, z0, x1, z1, k = map(float, sys.argv[sys.argv.index('--paint') + 1].split(',')); im = Image.new('RGB', (int((x1 - x0) * k), int((z1 - z0) * k)), (40, 44, 40)); D = ImageDraw.Draw(im); C = {'emas': (150, 160, 175), 'runC': (170, 166, 156), 'run': (60, 62, 66), 'conc': (185, 180, 170), 'taxi': (100, 98, 95), 'green': (60, 130, 100), 'earth': (170, 150, 115), 'yard': (125, 118, 110), 'seal': (84, 84, 90), 'w': (255, 255, 255), 'y': (255, 205, 40), 'k': (20, 20, 20), 'r': (210, 30, 30)}
    for S in (J['tri'], J['paint']):
        for c, v in S.items():
            for i in range(0, len(v), 6): D.polygon([((v[i + j] / 100 + OX - x0) * k, (v[i + j + 1] / 100 + OZ - z0) * k) for j in (0, 2, 4)], fill=C[c])
    for g in GATES:
        if g['full']: 
            for q in part(plane(g['nose'], g['h'])): D.polygon([((x - x0) * k, (z - z0) * k) for x, z in q.exterior.coords], outline=(0, 90, 255))
        D.line([((x - x0) * k, (z - z0) * k) for x, z in g['j']], fill=(200, 0, 200), width=3)
    im.save(sys.argv[sys.argv.index('--paint') + 2])
