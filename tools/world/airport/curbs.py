"""Where the terminals meet their streets: the forecourts, cut to the game's own sidewalks (build/airport/roads-*.json: ground.mjs --roads), the departures decks and the bridges to them, the garages; and src/world/towns/airport/site.js,
what the game must know of the airport before anything of it is drawn: the level of its ground, the heights of its roads (roads.py), what of the map it takes the place of.
    python tools/world/airport/curbs.py [--draw OUT.png]        after field.py; before terminals.py's rooms are drawn it isn't needed
"""
import json, math, sys, os, glob
import shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union as U
sys.path.insert(0, os.path.dirname(__file__)); import terminals as M, roads as RD
from osmdata import ways, ROOT
P, R, LV, way, parts = M.P, M.R, M.LV, M.way, M.parts; CURB = .15
from streets import LOW, HIGH as HIGHC, FENCE, OWN
STUBS = U([l.difference(FENCE).buffer(1.5) for l in OWN]).difference(U([LOW, HIGHC]))   # (what sticks out of the fence of them goes too)
T1, T2 = M.OUT['t1'], M.OUT['t2']; touch = lambda g, t: U([q for q in parts(g) if q.distance(t) < .3 and q.area > 1.5 and q.boundary.intersection(t.buffer(.3)).length > 2])
clean = lambda g: g.buffer(-.12, join_style='mitre').buffer(.12, join_style='mitre')
# ---- at the lower level: paving from the front to the walk
F1 = touch(clean(U([R(936, 1200, 340, 402), R(1190, 1212, 342, 372)]).difference(U([T1, FENCE, LOW.buffer(0), way(1509308364)]))), T1)
F2 = touch(clean(box(-15958, 25236, -15440, 25284).difference(U([T2, FENCE, LOW]))), T2)
# ---- at the upper one: the curb itself, the bridges to the doors
S1 = clean(R(893.6, 1168.4, 391.6, 424).difference(HIGHC)); S1 = max(parts(S1), key=lambda q: q.area); B1 = [R(963.4, 968.6, 367.75, 391.7), R(1158.2, 1163.4, 367.75, 391.7)]
C2 = way(485854395); S2 = clean(U([C2, box(-15792, 25283, -15487, 25297)]).difference(HIGHC)); S2 = max(parts(S2), key=lambda q: q.area)
B2 = [U([box(-15788.1, 25245, -15782.9, 25270)]).difference(T2), U([box(-15529.6, 25245, -15524.4, 25275)]).difference(T2)]
B2 = [max(parts(b), key=lambda q: q.area) for b in B2]
DECK = {'t1': [S1, B1], 't2': [S2, B2]}; GAR = {'t1': Polygon(next(w for w in ways() if w['id'] == 19366345)['p']).buffer(0), 't2': Polygon(next(w for w in ways() if w['id'] == 19433331)['p']).buffer(0)}
GARS = {t: max(parts(g.difference(LOW).buffer(-.6, join_style='mitre').buffer(.6, join_style='mitre')), key=lambda v: v.area).simplify(.15) for t, g in {**GAR, 'rental': way(404393196)}.items()}   # (as mapped, less what the streets and their walks take of them)
for t in DECK: 
    s, b = DECK[t]; assert all(q.buffer(.2).intersects(s) and q.buffer(.4).intersects(M.OUT[t]) for q in b), t; print(t, 'forecourt', round((F1 if t == 't1' else F2).area), 'm2, upper curb', round(s.area), 'm2, its edge along the road', round(s.boundary.intersection(HIGHC.buffer(.3)).length), 'm')
# ---- the site module
grades, rep = RD.solve({t: (LV[t][0] - CURB, LV[t][1] - CURB) for t in LV}); print({k: v for k, v in rep.items() if k in ('pieces', 'crossings', 'short', 'steepest %')})
from streets import heights; _h = heights(); _cut = U([FENCE, T1, T2, F1, F2, S1, S2, *B1, *B2, STUBS]).buffer(.4)   # a footpath ends at a forecourt at the forecourt's height, and has ten metres to get there
for p in [e['p'] for e in RD.tiles() if e['t'] == 6] + RD.copies(kind=6):
    if len(p) < 2: continue
    for q in (g for g in shapely.get_parts(LineString(p).difference(_cut)) if g.length > .3):
        for F, lv in ((F1, LV['t1'][0]), (F2, LV['t2'][0])):
            e = [Point(q.coords[0]).distance(F) < 1.2, Point(q.coords[-1]).distance(F) < 1.2]
            if not any(e) or q.intersects(HIGHC): continue
            if q.length < 6 or all(e): STUBS = STUBS.union(q.buffer(1.5)); continue
            K = max(2, round(q.length / 3)); y = [_h(*q.interpolate(i / K, normalized=True).coords[0]) for i in range(K + 1)]; near = 0 if e[0] else K; know = [v for v in y if v is not None]
            if len(know) < 2: continue
            y = [v if v is not None else know[0] if i < K / 2 else know[-1] for i, v in enumerate(y)]; up = lv - y[near]; grades.append({'k': [round(v, 1) for v in (*q.coords[0], *q.coords[-1])], 'h': [round(v + up * max(0, 1 - abs(i - near) * q.length / K / 10), 2) for i, v in enumerate(y)]}); print('a path up to', lv, 'at', [round(v) for v in q.coords[near and -1]], round(up, 2))
r1 = lambda g: [round(v, 2) for x, z in g.exterior.coords[:-1] for v in (x, z)]; flat = lambda g: [r1(q) for q in parts(g)]
pads = [[r1(FENCE), None]] + [[r1(q.simplify(.05)), LV[t][0]] for t, g in (('t1', U([T1, F1])), ('t2', U([T2, F2]))) for q in parts(g.buffer(.3, join_style='mitre').buffer(-.3, join_style='mitre'))]
# the garages' ground floors: level with the streets at their doors, the land comes to them flush; the footpaths mapped into them end at a doorway in the wall
GL = {'t1': 5.35, 't2': 6.4, 'rental': 6.2}; pads += [[r1(g), GL[t], 1] for t, g in GARS.items()]
for q in grades:   # a lane into a garage ends at its floor (the ramps over it had pushed one six metres down, and the land with it)
    for i, x, z in ((0, *q['k'][:2]), (-1, *q['k'][2:4])):
        for t, g in GARS.items():
            if g.distance(Point(x, z)) < 8 and GL[t] - q['h'][i] > 1.2: n = len(q['h']) - 1; b = q['h'][-1 - i]; q['h'] = [round(b + (GL[t] - CURB - b) * (1 - k / n if i == 0 else k / n), 2) for k in range(n + 1)]; print('a lane up to the garage', t, 'at', round(x), round(z))
def doors(g):
    D = []
    for l in (LineString(p) for p in [e['p'] for e in RD.tiles() if e['t'] == 6] + RD.copies(kind=6) if len(p) > 1):
        for q in shapely.get_parts(l.intersection(g.exterior)):
            if l.intersection(g).length > 5 and all(q.distance(Point(d)) > 4 for d in D): D.append((round(q.centroid.x, 1), round(q.centroid.y, 1)))
    return D
ours = [w for w in ways() if ('building' in w['t'] or 'building:part' in w['t'] or w['t'].get('man_made') == 'storage_tank') and len(w['p']) > 3]
take = U([T1, T2, FENCE, S1, S2, way(1509308364), way(485854395), *GAR.values(), *(way(i) for i in (1369723513, 1369723514, 1373756447, 485854393, 1209532858, 410854624, 404391137, 404391226, 404391535, 565202001, 404393196))])
# the game asks for a building by the mean of its corners: the long roof's lies beside it (it is bent), the curb's thirteen canopies and two carports stand outside the terminal
take = U([take, *(Point(*(sum(v) / len(v) for v in zip(*way(i).exterior.coords[:-1]))).buffer(3) for i in (485854395, 1106454361, 1077545662, *range(1106453074, 1106453087)))])
TILE = 2000; bare = U([FENCE, T1, T2, F1, F2, *GARS.values()]).buffer(1.5).simplify(.5)   # (landcover.js looks for these by their first point, one 2 km tile of the map at a time: cut along the tiles' edges)
bare = [q for i in range(-9, -6) for j in (12,) for q in parts(bare.intersection(box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE))) if q.area > 1]
out = {'LEVELS': LV, 'PADS': pads, 'GRADES': [[*g['k'], g['h']] for g in grades], 'TAKE': [r1(q.simplify(.2)) for q in parts(take)], 'HOUSES': [r1(q.simplify(.3)) for q in parts(U([T1, T2]).buffer(.6))], 'CUT': [r1(q.simplify(.1)) for q in parts(U([FENCE, T1, T2, F1, F2, S1, S2, *B1, *B2, STUBS, *GARS.values()]).buffer(.4))], 'OPEN': [r1(q) for q in parts(U([S1, S2]).buffer(1.9, join_style='mitre'))], 'BARE': [r1(q) for q in bare]}
js = '''// Made by tools/world/airport/curbs.py: don't edit. The airport's ground, roads and what of the map it takes the place of, in the game's metres; heights over the sea.
// LEVELS: each terminal's ground and departures floor. PADS: [outline, level, 1: the land comes to it flush (a garage)] (null: the airfield's own plane, field.js). GRADES: [x0, z0, x1, z1 (a road piece's ends), heights evenly between]. TAKE: buildings the map has here are ours.
// HOUSES: the terminals, a little wide (the airfield's fence stops at them). CUT: no path or service road of the map's in here. OPEN: no barrier along a deck's edge in here (the departures curbs). BARE: nothing grows here.
''' + '\n'.join(f'export const {k} = {json.dumps(v, separators=(",", ":"))};' for k, v in out.items()) + '\n'
open(ROOT + '/src/world/towns/airport/site.js', 'w').write(js); print('site.js', len(js) // 1024, 'KB')
tri = lambda g: [round(v * 100) for q in parts(g) for t in shapely.constrained_delaunay_triangles(q).geoms if t.area > 1e-3 for c in [list(t.exterior.coords)[:3]] for p in (c if (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) < 0 else [c[0], c[2], c[1]]) for v in (p[0] + 15200, p[1] - 25200)]
road = lambda g: [[round(v, 2) for q in l.coords for v in q] for l in M.lines(shapely.line_merge(g.boundary.intersection(HIGHC.buffer(.25)))) if l.length > 3]
free = lambda s, b: [[round(v, 2) for q in l.coords for v in q] for l in M.lines(shapely.line_merge(s.boundary.difference(U([HIGHC.buffer(.3), *[q.buffer(.05) for q in b]])))) if l.length > .8]
J = {t: {'low': tri(F1 if t == 't1' else F2), 'lowP': flat(F1 if t == 't1' else F2), 'up': tri(U([s, *b])), 'slab': r1(s), 'bridges': [r1(q) for q in b], 'rail': free(s, b), 'curb': road(s)} for t, (s, b) in DECK.items()}
J['garages'] = {t: {'y': GL[t], 'doors': doors(g), 'p': r1(g), 'wells': [r1(Polygon(i)) for i in next(w for w in ways() if w['id'] == {'t1': 19366345, 't2': 19433331}[t])['rings']['inner'] if len(i) > 3]} for t, g in GARS.items() if t != 'rental'}
J['canopies'] = {'t2': r1(way(485854395)), **{str(i): r1(way(i)) for i in (1369723513, 1369723514, 1373756447, 485854393)}}
B_ = lambda i: r1(way(i).simplify(.05)); J['bld'] = {'arff': B_(549418965), 'towerbase': B_(485428859), 'ops': B_(565194539), 'fuel': B_(565199569), 'cargo': B_(565202001), 'hangarA': B_(404391137), 'hangarB': B_(404391226), 'hangarC': B_(404391535), 'support': B_(854797600), 'admin': B_(1209532858), 'plant': B_(410854624), 'phase1b': B_(1509308364), 'cab': B_(485428860), 'rental': r1(GARS['rental']), 'rentalY': GL['rental'], 'tankA': B_(565199560), 'tankB': B_(565199563)}
json.dump(J, open(ROOT + '/data/towns/airport/curbs.json', 'w'), separators=(',', ':')); print('curbs.json', os.path.getsize(ROOT + '/data/towns/airport/curbs.json') // 1024, 'KB')
if '--draw' in sys.argv:
    from PIL import Image, ImageDraw
    k = 3; ims = []
    for x0, z0, x1, z1 in ((-15120, 25235, -14690, 25400), (-15980, 25225, -15430, 25325)):
        im = Image.new('RGB', (int((x1 - x0) * k), int((z1 - z0) * k)), (18, 20, 24)); D = ImageDraw.Draw(im); Q = lambda c: [((x - x0) * k, (z - z0) * k) for x, z in c]
        for g, c in ((LOW, (60, 80, 70)), (HIGHC, (120, 65, 45)), (T1, (60, 70, 110)), (T2, (60, 70, 110)), (F1, (190, 185, 170)), (F2, (190, 185, 170)), (S1, (220, 170, 90)), (S2, (220, 170, 90)), *[(b, (250, 220, 120)) for b in B1 + B2]):
            for q in parts(g): D.polygon(Q(q.exterior.coords), fill=c); [D.polygon(Q(i.coords), fill=(18, 20, 24)) for i in q.interiors]
        for t in ('t1', 't2'):
            for l in J[t]['rail']: D.line(Q(list(zip(l[::2], l[1::2]))), fill=(255, 60, 60), width=2)
            for l in J[t]['curb']: D.line(Q(list(zip(l[::2], l[1::2]))), fill=(80, 255, 80), width=2)
        ims.append(im)
    o = Image.new('RGB', (max(i.width for i in ims), sum(i.height for i in ims) + 8)); yy = 0
    for i in ims: o.paste(i, (0, yy)); yy += i.height + 8
    o.save(sys.argv[sys.argv.index('--draw') + 1])
