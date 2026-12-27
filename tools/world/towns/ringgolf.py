#!/usr/bin/env python3
"""Bernardo Heights' golf course out of an Overpass answer (OpenStreetMap, ODbL: every way tagged golf in 32.993..33.014 N, 117.082..117.052 W, `out tags geom`), in the game's metres.
  python3 -I tools/world/towns/ringgolf.py ANSWER.json -> src/world/towns/ring/golfdata.js"""
import sys, json, math, os
E = json.load(open(sys.argv[1]))['elements']; ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); by = {k: [] for k in ('green', 'bunker', 'tee', 'water_hazard', 'cartpath', 'hole')}
GAP = dict(green=1.6, bunker=1.1, tee=1.5, water_hazard=3, cartpath=3, hole=5)
for e in E:
    k = (e.get('tags') or {}).get('golf')
    if k not in by or not e.get('geometry'): continue
    p = [((g['lon'] + 117.035) * 93403.112, (32.96 - g['lat']) * 110540) for g in e['geometry']]; q = [p[0]]
    if p[0][1] > -3300: continue  # (the closed course at Carmel Mountain is brown grass now)
    for c in p[1:]:
        if math.dist(c, q[-1]) > GAP[k] or (c is p[-1] and k in ('cartpath', 'hole')): q.append(c)
    if k not in ('cartpath', 'hole') and len(q) > 3 and math.dist(q[0], q[-1]) < GAP[k]: q.pop()
    f = [round(v, 1) for c in q for v in c]
    if k == 'hole': f = [int((e['tags'].get('ref') or '0').split(';')[0] or 0), int(e['tags'].get('par') or 4), *f[:2], *f[-2:]]
    by[k].append(f)
with open(os.path.join(ROOT, 'src/world/towns/ring/golfdata.js'), 'w', newline='\n') as o:
    o.write('// Made by tools/world/towns/ringgolf.py from OpenStreetMap (c) contributors, ODbL: do not edit. Outlines [x, z, x, z ...] in metres; HOLES: [number, par, tee x, z, green x, z].\n')
    for k, n in (('green', 'GREENS'), ('bunker', 'BUNKERS'), ('tee', 'TEES'), ('water_hazard', 'PONDS'), ('cartpath', 'PATHS'), ('hole', 'HOLES')): o.write(f"export const {n} = {json.dumps(by[k], separators=(',', ':'))};\n")
print({k: len(v) for k, v in by.items()})
