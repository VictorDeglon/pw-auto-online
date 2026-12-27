#!/usr/bin/env python3
# The bridges among the streets data/roads.json adds to poway-data.js (tools/world/coretags.py knows only poway-data.js's own): their levels, from OpenStreetMap, into data/roadlevels.json, under the numbers those
# streets have in the game (after poway-data.js's own: src/world/lanes.js applyLanes).
#   curl ... Overpass: [out:json];(way["highway"]["bridge"](S,W,N,E);way["highway"]["tunnel"](S,W,N,E);way["highway"]["layer"](S,W,N,E););out tags geom;   with the box of poway-data.js's bounds
#   python3 -I tools/world/addlevels.py bridges.json
import json, math, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
KX, KZ = 93403.11204743062, 110540.0
s = open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read(); D = json.loads(s[s.index('{'):s.rindex('}') + 1])
R = json.load(open(os.path.join(ROOT, 'data', 'roads.json'), encoding='utf8')); F = os.path.join(ROOT, 'data', 'roadlevels.json'); L = json.load(open(F, encoding='utf8'))
n0, add, segs = len(D['roads']), R['add']['roads'], []
for e in json.load(open(sys.argv[1], encoding='utf8'))['elements']:
    t = e.get('tags', {}); g = [((q['lon'] + 117.035) * KX, -(q['lat'] - 32.96) * KZ) for q in e.get('geometry', [])]
    if t.get('area') == 'yes' or len(g) < 2: continue
    b, tn = t.get('bridge', 'no') != 'no', t.get('tunnel', 'no') not in ('no', 'culvert')
    try: ly = int(float(t.get('layer', '1' if b else '-1' if tn else '0')))
    except ValueError: ly = 1 if b else 0
    if b or tn: segs.append((g, ly if (ly > 0) == b and ly else (1 if b else -1), 'b' if b else 't'))
def near(p, g):
    best = 9e9
    for (ax, az), (bx, bz) in zip(g, g[1:]):
        dx, dz = bx - ax, bz - az; l = dx * dx + dz * dz; u = max(0, min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l)) if l else 0; best = min(best, math.hypot(ax + dx * u - p[0], az + dz * u - p[1]))
    return best
got = 0
for k, r in enumerate(add):
    L['roads'].pop(str(n0 + k), None)
    if r[1] > 5: continue
    p = r[3]; runs, cum = [], 0.0
    for q in range(0, len(p) - 3, 2):
        ax, az, bx, bz = p[q:q + 4]; l = math.hypot(bx - ax, bz - az); m = max(1, int(l / 2))
        for a in range(m):
            u = (a + 0.5) / m; x, z = ax + (bx - ax) * u, az + (bz - az) * u; s0, s1 = cum + l * a / m, cum + l * (a + 1) / m; hit = None
            for g, ly, kd in segs:
                if min(c[0] for c in g) - 3 < x < max(c[0] for c in g) + 3 and min(c[1] for c in g) - 3 < z < max(c[1] for c in g) + 3 and near((x, z), g) < 0.8: hit = (ly, kd); break
            if not hit: continue
            if runs and runs[-1][1] > s0 - 0.5 and runs[-1][2:] == [*hit]: runs[-1][1] = s1
            else: runs.append([s0, s1, *hit])
        cum += l
    runs = [[round(a, 1), round(b, 1), ly, kd] for a, b, ly, kd in runs if b - a > 5]
    if runs: L['roads'][str(n0 + k)] = runs; got += 1; print(n0 + k, r[1], round(cum), runs)
L['roads'] = dict(sorted(L['roads'].items(), key=lambda e: int(e[0])))
open(F, 'w', encoding='utf8', newline='\n').write(json.dumps(L, separators=(',', ':'))); print(got, 'bridges of', len(add), 'added streets')
