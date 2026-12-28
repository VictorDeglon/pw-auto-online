#!/usr/bin/env python3
"""The small ways of the ground between the towns, for tools/world/infill.mjs: private drives, service roads and walks out of OpenStreetMap (ODbL), and the car parks nobody mapped, laid round their own lanes.
  python3 -I tools/world/infillways.py DIR [--fill data/corefill.json]      DIR: northways.json, southways.json (Overpass, way[highway] `out tags geom`), northarea.json, southarea.json -> DIR/ways.json
Needs shapely. { roads: [[type 5 or 6, width, [x, z, ...]]], lots: [[x, z, ...]] } in the game's metres."""
import sys, json, math, os
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
A = sys.argv[1:]; ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); FILL = A.pop(A.index('--fill') + 1) if '--fill' in A else os.path.join(ROOT, 'data/corefill.json'); DIR = A[0]
to = lambda g: ((g['lon'] + 117.035) * 93403.11204743062, (32.96 - g['lat']) * 110540.0); B = (-5968.9, -8391.4, 7460.9, 3275.1); EDGE = [box(B[0] + 3, B[1] + 3, B[2] - 3, -6641), box(B[0] + 3, 2800, B[2] - 3, B[3] - 3)]
s = open(os.path.join(ROOT, 'poway-data.js')).read(); D = json.loads(s[s.index('{'):s.rindex('}') + 1]); R = json.load(open(os.path.join(ROOT, 'data/roads.json')))
near = lambda p: any(z < -6500 or z > 2700 for z in p[1::2])
houses = [Polygon(list(zip(p[::2], p[1::2]))).buffer(0) for p in [b[2] for b in D['buildings']] + [b[1:] for b in json.load(open(FILL))['b']] if near(p)]; HT = STRtree(houses)
streets = [(LineString(list(zip(r[3][::2], r[3][1::2]))), r[2], r[1]) for r in D['roads'] + R['add']['roads'] if r[1] <= 5 and near(r[3]) and len(r[3]) > 3]; ST = STRtree([q[0] for q in streets])
def there(l):  # the map has this one already: it runs along a street
    n = max(2, int(l.length / 6)); k = sum(any(streets[i][0].distance(l.interpolate(j / n, normalized=True)) < 2.2 for i in ST.query(l.interpolate(j / n, normalized=True).buffer(3))) for j in range(n + 1)); return k > 0.6 * (n + 1)
E = [e for n in ('northarea', 'southarea') for e in json.load(open(os.path.join(DIR, n + '.json')))['elements']]
mapped = [Polygon([to(g) for g in e['geometry']]).buffer(0) for e in E if e.get('tags', {}).get('amenity') == 'parking' and len(e.get('geometry') or []) > 3]; MP = unary_union(mapped)
roads, aisles, walks, seen, no = [], [], [], set(), dict(there=0, own=0, lot=0, short=0)
for n in ('northways', 'southways'):
    for e in json.load(open(os.path.join(DIR, n + '.json')))['elements']:
        if e['id'] in seen: continue
        seen.add(e['id']); t = e['tags']; h = t['highway']; sv = t.get('service', ''); fw = t.get('footway', ''); l = LineString([to(g) for g in e['geometry']])
        if h in ('residential', 'unclassified', 'living_street') or t.get('tunnel') or t.get('area') == 'yes': continue
        car = h == 'service'
        if not car and (fw in ('sidewalk', 'crossing') or h == 'steps'): continue  # (streets bring their own)
        for zone in EDGE:
            c = l.intersection(zone)
            for q in (getattr(c, 'geoms', None) or [c]):
                if q.is_empty or q.geom_type != 'LineString' or q.length < 9: no['short'] += 1; continue
                if car and there(q): no['there'] += 1; continue
                if sv == 'parking_aisle': aisles.append(q); continue
                if car and sv == 'driveway' and q.length < 32: no['own'] += 1; continue  # (one house's own drive: its yard lays it)
                w = 5.0 if not car else 4.8 if sv == 'driveway' else 3.6 if sv == 'drive-through' else 6.0
                hit = unary_union([houses[i] for i in HT.query(q.buffer(w))])
                if not hit.is_empty: q = q.difference(hit.buffer(w / 2 - 0.4 if car else 0.6))
                if car and not MP.is_empty and q.intersection(MP).length > 0.75 * q.length: no['lot'] += 1; continue
                for p in (getattr(q, 'geoms', None) or [q]):
                    if p.is_empty or p.length < 9: continue
                    p = p.simplify(0.25); (roads if car else walks).append((5 if car else 6, w, p))
# car parks out of their lanes: a lane and a row of cars each side of it, joined with the next; not on a street, not in a house, not where one is mapped
lots = unary_union([a.buffer(8.6, cap_style=2, join_style=2) for a in aisles if a.intersection(MP).length < 0.4 * a.length]) if aisles else Polygon(); lots = lots.buffer(1.6, join_style=2).buffer(-1.6, join_style=2)
lots = lots.difference(unary_union([q[0].buffer(q[1] / 2 + 3.4) for q in streets])).difference(unary_union([h.buffer(1.8, join_style=2) for h in houses])).difference(MP.buffer(0.5)).buffer(-1.2, join_style=2).buffer(1.2, join_style=2)
L = []
for g in (getattr(lots, 'geoms', None) or [lots]):
    if g.area < 260: continue
    p = Polygon(g.exterior).simplify(0.5); L.append(p)
ring = lambda c: [round(v, 1) for q in list(c)[:-1] for v in q]; line = lambda c: [round(v, 1) for q in c for v in q]
json.dump({'roads': [[t, w, line(p.coords)] for t, w, p in roads + walks], 'lots': [ring(p.exterior.coords) for p in L]}, open(os.path.join(DIR, 'ways.json'), 'w'), separators=(',', ':'))
print('service roads and drives', len(roads), round(sum(p.length for _, _, p in roads)), 'm; walks and trails', len(walks), round(sum(p.length for _, _, p in walks)), 'm; car parks from', len(aisles), 'lanes:', len(L), round(sum(p.area for p in L)), 'm2; left out', no)
