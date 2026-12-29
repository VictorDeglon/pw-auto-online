"""The terminals from outside: every wall between inside and out, glass or solid, with its doors; the roofs; and the zones their insides are built in. Reads t1.json and t2.json (terminals.py), writes data/towns/airport/shell.json. Three seconds.
    python tools/world/airport/shells.py [--draw OUT.png]
{t1: {walls: [[level, glass 1 | wall 0 | parapet 2 | clerestory 3, ax, az, bx, bz, y0, y1, zone, [[metres along, width, 'gate' | 'curb' | 'out', name], ...]], ...]   a to b: the inside on the left; y over that level's floor
      roofs: [{y (its top, over the departures floor), t (how thick its edge), f: triangles in cm from o, s: its overhang seen from below, e: [outline rings], in: outline of the building below it, w: white}], zones: [{id, x, z, r, p: outline}]}, t2: ...}"""
import json, math, sys, os
import shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union as U, substring
sys.path.insert(0, os.path.dirname(__file__)); import terminals as M
from osmdata import ROOT
R, P, UV, parts = M.R, M.P, M.UV, M.parts; O0 = (-15200, 25200); OUT = {}
tri = lambda g: [round(v * 100) for q in parts(g) for t in shapely.constrained_delaunay_triangles(q).geoms if t.area > 1e-3 for c in [list(t.exterior.coords)[:3]] for p in (c if (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) < 0 else [c[0], c[2], c[1]]) for v in (p[0] - O0[0], p[1] - O0[1])]
ring = lambda q: [round(v, 2) for x, z in list(q.exterior.coords)[:-1] for v in (x, z)]
pts = lambda o: o if isinstance(o[0], list) else list(zip(o[::2], o[1::2]))
for t in ('t1', 't2'):
    J = json.load(open(f'{ROOT}/data/towns/airport/{t}.json')); out = Polygon(pts(J['levels'][1]['out'])).buffer(0); out = max(parts(out), key=lambda q: q.area)
    if t == 't1':
        terr = R(1190.2, 1304.2, 330.7, 342.6).intersection(out); T = [s for s in J['levels'][1]['segs'] if s['k'] == 'T']; terr = U([Polygon([(J['o'][0] + f[i] / 100, J['o'][1] + f[i + 1] / 100) for i in (k, k + 2, k + 4)]) for s in J['levels'][1]['spaces'] if s['k'] == 'terrace' for f in [s['f']] for k in range(0, len(f), 6)]).buffer(.02)
        head = out.intersection(R(930, 1190.2, 332, 370)); body = max(parts(out.difference(terr).buffer(-.4).buffer(.4, join_style='mitre', mitre_limit=8)), key=lambda q: q.area)
        ROOFS = [(head, 12.6, 1.5, 4.6, 1), (body.difference(head), 7.4, 1.1, 2.2, 1)]; high = lambda p: 11.1 if head.buffer(.3).contains(p) else 6.3
        zone = [('t1a', R(925, 1062, 270, 375)), ('t1b', R(1062, 1190.2, 270, 375)), ('t1c', R(1190.2, 1352, 270, 375)), ('t1d', R(1352, 1545, 270, 375))]
    else:
        terr = Polygon(); body = out; west = out.intersection(box(-16100, 24900, -15640, 25300)); ROOFS = [(west, 6.7, .9, 1.5, 1), (out.difference(west), 6.5, .8, .9, 0)]; high = lambda p: 5.8 if p.x < -15640 else 5.7
        zone = [('t2a', box(-16100, 25110, -15872, 25300)), ('t2b', box(-15872, 25128, -15640, 25300)), ('t2c', box(-15872, 24900, -15640, 25128)), ('t2d', box(-15640, 25160, -15300, 25300)), ('t2e', box(-15640, 24900, -15300, 25160))]
    if t == 't2': zone[0] = ('t2a', box(-16100, 25100, -15872, 25300))
    zones = [(n, max(parts(z.intersection(out)), key=lambda q: q.area), z) for n, z in zone]; zi = lambda p: min(range(len(zones)), key=lambda i: zones[i][2].distance(p))
    walls = []
    for L, reg in ((0, out), (1, body)):
        lev = J['levels'][L]; F = [s for s in lev['segs'] if s['k'] in 'FT']; D = [(Point(d['p']), d['w'], 'gate' if d['k'] == 'gate' else 'curb', d.get('id', '')) for d in lev['doors']]
        for s in lev['segs']:
            if s['k'] == 'T': l = LineString([s['a'], s['b']]); D += [(l.interpolate((a + b) / 2), b - a, 'out', '') for a, b in s.get('c', [])]
        reg = shapely.geometry.polygon.orient(reg.simplify(.03), -1); c = list(reg.exterior.coords)    # (clockwise in x, z drawn north up: the inside on the left of a to b as (-dz, dx))
        for a, b in zip(c, c[1:]):
            l = LineString([a, b]); n = l.length; d = ((b[0] - a[0]) / n, (b[1] - a[1]) / n)
            if n < .05: continue
            if not reg.contains(Point(a[0] + d[0] * n / 2 - d[1] * .05, a[1] + d[1] * n / 2 + d[0] * .05)): a, b = b, a; l = LineString([a, b]); d = (-d[0], -d[1])
            iv = []
            for s in F:
                p, q = Point(s['a']), Point(s['b'])
                if max(p.distance(l), q.distance(l)) < .35 or (l.distance(LineString([s['a'], s['b']])) < .3 and abs((s['b'][0] - s['a'][0]) * d[1] - (s['b'][1] - s['a'][1]) * d[0]) < .02 * math.dist(s['a'], s['b'])):
                    u, v = sorted((l.project(p), l.project(q)))
                    if v - u > .3: iv.append([u, v, s['h'][1]])
            dd = [[l.project(p), w, k, i] for p, w, k, i in D if p.distance(l) < .6 and 0 < l.project(p) < n]
            dd += [[l.project(p) if 0 < l.project(p) < n else (p.x - a[0]) * d[0] + (p.y - a[1]) * d[1], w, 'cut', i] for p, w, k, i in D if abs((p.x - a[0]) * d[1] - (p.y - a[1]) * d[0]) < .7 and (-w / 2 < (p.x - a[0]) * d[0] + (p.y - a[1]) * d[1] <= 0 or n <= (p.x - a[0]) * d[0] + (p.y - a[1]) * d[1] < n + w / 2) and n > .6]    # (a door on the corner of two walls opens both)
            for q in dd:
                if not any(u <= q[0] <= v for u, v, _ in iv): iv.append([max(0, q[0] - q[1] / 2 - .4), min(n, q[0] + q[1] / 2 + .4), 3.3])
            cut = sorted({0, n, *(x for u, v, _ in iv for x in (u, v))}); run = []
            for u, v in zip(cut, cut[1:]):
                if v - u < .02: continue
                g = int(any(p - .01 <= (u + v) / 2 <= q + .01 for p, q, _ in iv))
                if run and run[-1][2] == g and not any(abs(q[0] - u) < 1e-6 for q in dd): run[-1][1] = v
                else: run.append([u, v, g])
            m = Point(l.interpolate(n / 2).x - d[1] * .4, l.interpolate(n / 2).y + d[0] * .4); top = 5.55 if L == 0 else high(m); outer = L == 1 and t == 't1' and terr.buffer(.3).contains(l)
            for u, v, g in run: p, q = l.interpolate(u), l.interpolate(v); walls.append([L, g, *(round(x, 2) for x in (p.x, p.y, q.x, q.y)), 0, top, zi(l.interpolate((u + v) / 2)), [[round(x[0] - u, 2), *x[1:]] for x in dd if u <= x[0] <= v or x[2] == 'cut' and x[0] + x[1] / 2 > u and x[0] - x[1] / 2 < v]])
        nd = sum(d[2] != 'cut' for w in walls if w[0] == L for d in w[9]); nd != len(D) and print([(round(q.x, 1), round(q.y, 1), k, i, round(q.distance(reg.exterior), 2), [round(float(v), 1) for v in UV((q.x, q.y))]) for q, w, k, i in D if q.distance(reg.exterior) > .5], 'terrace', [round(v) for v in terr.bounds] if not terr.is_empty else ''); assert nd == len(D), (t, L, 'doors placed', nd, 'of', len(D))
    if t == 't1':
        for l in M.lines(shapely.line_merge(terr.boundary.difference(body.buffer(.12)))):
            for a, b in zip(l.coords, l.coords[1:]):
                if math.dist(a, b) < .3: continue
                m = ((a[0] + b[0]) / 2 - (b[1] - a[1]) / math.dist(a, b) * .1, (a[1] + b[1]) / 2 + (b[0] - a[0]) / math.dist(a, b) * .1); a, b = (a, b) if terr.contains(Point(m)) else (b, a); walls.append([1, 2, *(round(v, 2) for v in (*a, *b)), 0, 1.15, 2, []])
        for l in M.lines(shapely.line_merge(head.boundary.intersection(body.difference(head).buffer(-.5).buffer(.7, join_style='mitre')))):
            for a, b in zip(l.coords, l.coords[1:]):
                if math.dist(a, b) > .3: m = Point((a[0] + b[0]) / 2 - (b[1] - a[1]) / math.dist(a, b) * .1, (a[1] + b[1]) / 2 + (b[0] - a[0]) / math.dist(a, b) * .1); a, b = (a, b) if head.contains(m) else (b, a); walls.append([1, 3, *(round(v, 2) for v in (*a, *b)), 6.2, 11.1, zi(m), []])
    roofs = []
    for k, (g, y, th, ov, white) in enumerate(ROOFS):
        big = g.buffer(ov, join_style='mitre', mitre_limit=1.6).buffer(0)
        for (h, *_ ) in ROOFS[:k] if t == 't1' else []: big = big.difference(h.buffer(.0))
        if t == 't2': big = big.intersection(box(-16200, 24800, -15640, 25400)) if k == 0 else big.intersection(box(-15640, 24800, -15200, 25400))
        big = max(parts(big), key=lambda q: q.area).simplify(.05); roofs.append({'y': y, 't': th, 'f': tri(big), 's': tri(big.difference(out if t == 't2' else body)), 'e': [ring(Polygon(r)) for r in (big.exterior, *big.interiors)], 'w': white, 'a': round(big.area)})
    OUT[t] = {'walls': walls, 'roofs': roofs, 'zones': [{'id': n, 'x': round(z.envelope.centroid.x), 'z': round(z.envelope.centroid.y), 'r': round(math.dist(z.bounds[:2], z.bounds[2:]) / 2), 'p': ring(z.simplify(.2))} for n, z, _ in zones]}
    print(t, 'walls', len(walls), 'glass', round(sum(math.dist(w[2:4], w[4:6]) for w in walls if w[1] == 1)), 'm, solid', round(sum(math.dist(w[2:4], w[4:6]) for w in walls if w[1] == 0)), 'm, doors', sum(len(w[9]) for w in walls), 'roofs', [r['a'] for r in roofs], [(z['id'], z['x'], z['z'], z['r']) for z in OUT[t]['zones']])
json.dump({'o': O0, **OUT}, open(ROOT + '/data/towns/airport/shell.json', 'w'), separators=(',', ':')); print('shell.json', os.path.getsize(ROOT + '/data/towns/airport/shell.json') // 1024, 'KB')
if '--draw' in sys.argv:
    from PIL import Image, ImageDraw
    k = 1.6; x0, z0 = -16040, 24930; im = Image.new('RGB', (int(1480 * k), int(520 * k)), (18, 20, 24)); D = ImageDraw.Draw(im); Q = lambda x, z: ((x - x0) * k, (z - z0) * k)
    for t in OUT:
        for r in OUT[t]['roofs']:
            for e in r['e']: D.polygon([Q(*p) for p in zip(e[::2], e[1::2])], outline=(110, 110, 120))
        for w in OUT[t]['walls']:
            if w[0] == 1: D.line([Q(*w[2:4]), Q(*w[4:6])], fill=((230, 120, 80), (90, 190, 255), (120, 255, 120), (255, 255, 90))[w[1]], width=2)
            for d in w[9]: s = d[0] / math.dist(w[2:4], w[4:6]); x, z = Q(w[2] + (w[4] - w[2]) * s, w[3] + (w[5] - w[3]) * s); D.ellipse([x - 3, z - 3, x + 3, z + 3], fill=(255, 0, 255) if d[2] == 'gate' else (255, 255, 255))
    im.save(sys.argv[sys.argv.index('--draw') + 1])
