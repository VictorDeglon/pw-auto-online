#!/usr/bin/env python3
# data/roadlayers.json: where the public map says which of two bridges is the upper one. A bridge is layer 1 and a tunnel -1 unless it is listed
# here: { at: [[x, z, layer, 1 bridge / 2 tunnel / 0 neither, way it runs in degrees 0..179], ...] }, a point every 8 m along the ways whose layer is
# something else (the kind and the way it runs tell stacked roads apart). For tools/world/grades.mjs.
# Usage: layers.py overpass.json   (every way with a bridge, tunnel or layer tag in the county, `out geom tags`). OpenStreetMap contributors, ODbL.
import json, math, os, sys
from config import KX, KZ, ORIGIN
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); at = []
for w in json.load(open(sys.argv[1]))['elements']:
    t = w.get('tags') or {}; hw = t.get('highway')
    if not hw or 'geometry' not in w: continue
    br, tu = t.get('bridge', 'no') != 'no', t.get('tunnel', 'no') != 'no'
    try: l = float(t.get('layer', 1 if br else -1 if tu else 0))
    except ValueError: continue
    if l == (1 if br else -1 if tu else 0): continue
    p = [((g['lon'] - ORIGIN[1]) * KX, -(g['lat'] - ORIGIN[0]) * KZ) for g in w['geometry']]
    for (ax, az), (bx, bz) in zip(p, p[1:]):
        n = max(1, math.ceil(math.hypot(bx - ax, bz - az) / 8))
        for k in range(n): at.append([round(ax + (bx - ax) * (k + 0.5) / n), round(az + (bz - az) * (k + 0.5) / n), l if l % 1 else int(l), 1 if br else 2 if tu else 0, round(math.degrees(math.atan2(bz - az, bx - ax))) % 180])
json.dump({'v': 1, 'at': at}, open(os.path.join(R, 'data/roadlayers.json'), 'w'), separators=(',', ':')); print(len(at), 'points')
