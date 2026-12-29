#!/usr/bin/env python3
# OpenStreetMap tags for the hand-built core (poway-data.js keeps only shapes): what each building is, and which
# stretches of road are bridges, tunnels or on another layer. Writes data/bclass.json and data/roadlevels.json.
#   PAO_WORLD_DATA=<world data> <venv>/python tools/world/coretags.py      (reads raw/sdf.osm.pbf, the cut and filtered
#   extract osm.py describes; run it again when poway-data.js or the extract changes)
# (then tools/world/twins.mjs --write, which marks the buildings mapped twice '=' in cls)
# data/bclass.json  { v, cls, lev, roof }: one character per poway-data.js building, in order:
#   cls  CLASS below ('.' where OSM says nothing: Microsoft footprints, building=yes with nothing around it)
#   lev  building:levels in base 36 ('0' unknown)    roof  ROOF below ('.' unknown)
# data/roadlevels.json  { v, roads: { <road index>: [[s0, s1, layer, kind], ...] } }: metres s0..s1 along
#   poway-data.js road <index> are on OSM layer <layer>; kind 'b' bridge, 't' tunnel, 'l' only a layer tag.
# No names or addresses are kept.
import json, math, os, sys, time
import osmium
from config import RAW, CORE, to_game, to_ll

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PAD = 400.0
X0, Z0, X1, Z1 = CORE[0] - PAD, CORE[1] - PAD, CORE[2] + PAD, CORE[3] + PAD

# what a building is, from its own tags first and then from the grounds it stands in
CLASS = {
    'h': 'house', 'a': 'apartments', 't': 'terrace', 'g': 'garage', 's': 'shed', 'c': 'carport', 'r': 'retail',
    'm': 'commercial', 'o': 'office', 'w': 'warehouse', 'i': 'industrial', 'k': 'church', 'e': 'school',
    'p': 'hospital', 'f': 'fire station', 'l': 'civic', 'n': 'hotel', 'q': 'parking garage', 'u': 'gas station',
    'v': 'canopy', 'x': 'greenhouse', 'y': 'barn', 'z': 'sports hall', 'd': 'restaurant', 'b': 'bank',
}
BUILDING = {
    'house': 'h', 'detached': 'h', 'residential': 'h', 'semidetached_house': 'h', 'bungalow': 'h', 'farm': 'h',
    'cabin': 'h', 'static_caravan': 'h', 'apartments': 'a', 'dormitory': 'a', 'terrace': 't', 'townhouse': 't',
    'garage': 'g', 'garages': 'g', 'shed': 's', 'hut': 's', 'carport': 'c', 'retail': 'r', 'supermarket': 'r',
    'kiosk': 'r', 'commercial': 'm', 'office': 'o', 'warehouse': 'w', 'industrial': 'i', 'manufacture': 'i',
    'service': 'i', 'storage_tank': 'i', 'church': 'k', 'chapel': 'k', 'cathedral': 'k', 'mosque': 'k',
    'temple': 'k', 'synagogue': 'k', 'religious': 'k', 'school': 'e', 'kindergarten': 'e', 'college': 'e',
    'university': 'e', 'hospital': 'p', 'fire_station': 'f', 'civic': 'l', 'public': 'l', 'government': 'l',
    'hotel': 'n', 'parking': 'q', 'roof': 'v', 'greenhouse': 'x', 'barn': 'y', 'stable': 'y',
    'farm_auxiliary': 'y', 'cowshed': 'y', 'sports_hall': 'z', 'sports_centre': 'z', 'stadium': 'z',
    'grandstand': 'z', 'pavilion': 'z',
}
AMENITY = {
    'place_of_worship': 'k', 'school': 'e', 'kindergarten': 'e', 'college': 'e', 'university': 'e', 'hospital': 'p',
    'clinic': 'p', 'doctors': 'o', 'dentist': 'o', 'fire_station': 'f', 'police': 'l', 'townhall': 'l',
    'library': 'l', 'post_office': 'l', 'courthouse': 'l', 'community_centre': 'l', 'fuel': 'u', 'restaurant': 'd',
    'fast_food': 'd', 'cafe': 'd', 'bar': 'd', 'pub': 'd', 'bank': 'b', 'pharmacy': 'r', 'cinema': 'm',
    'theatre': 'l', 'car_wash': 'u', 'veterinary': 'o', 'childcare': 'e',
}
GROUNDS = { # a building=yes inside these grounds is what the grounds are
    ('amenity', 'place_of_worship'): 'k', ('amenity', 'school'): 'e', ('amenity', 'college'): 'e',
    ('amenity', 'university'): 'e', ('amenity', 'kindergarten'): 'e', ('amenity', 'hospital'): 'p',
    ('amenity', 'fuel'): 'u', ('amenity', 'fire_station'): 'f', ('landuse', 'industrial'): 'i',
    ('landuse', 'retail'): 'r', ('landuse', 'commercial'): 'm', ('landuse', 'religious'): 'k',
    ('landuse', 'residential'): 'h', ('landuse', 'farmyard'): 'y', ('landuse', 'greenhouse_horticulture'): 'x',
    ('tourism', 'hotel'): 'n', ('tourism', 'motel'): 'n', ('leisure', 'sports_centre'): 'z',
}
ROOF = {'flat': 'f', 'gabled': 'g', 'hipped': 'h', 'skillion': 's', 'pyramidal': 'p', 'dome': 'd', 'gambrel': 'b',
        'mansard': 'm', 'half-hipped': 'h', 'round': 'r', 'saltbox': 'g'}

def own_class(t):
    b = t.get('building', '')
    if t.get('building') == 'parking' or (t.get('amenity') == 'parking' and t.get('parking') == 'multi-storey'): return 'q'
    a = AMENITY.get(t.get('amenity', ''))
    if a and b in ('yes', 'commercial', 'retail', 'public', 'civic', ''): return a
    if t.get('shop'): return 'r' if b in ('yes', 'retail', 'commercial', '') else BUILDING.get(b, 'r')
    if t.get('tourism') in ('hotel', 'motel'): return 'n'
    if t.get('office') and b in ('yes', 'commercial', ''): return 'o'
    return BUILDING.get(b)

def area2(xs, zs): return sum(xs[i] * zs[i - 1] - xs[i - 1] * zs[i] for i in range(len(xs))) / 2

def pip(x, z, xs, zs):
    c = False; j = len(xs) - 1
    for i in range(len(xs)):
        if (zs[i] > z) != (zs[j] > z) and x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]: c = not c
        j = i
    return c

class Grid: # polygons by 100 m cell
    def __init__(s, cell=100.0): s.cell = cell; s.m = {}
    def add(s, item, x0, z0, x1, z1):
        c = s.cell
        for i in range(int(x0 // c), int(x1 // c) + 1):
            for j in range(int(z0 // c), int(z1 // c) + 1): s.m.setdefault((i, j), []).append(item)
    def at(s, x, z): return s.m.get((int(x // s.cell), int(z // s.cell)), ())

def main():
    t0 = time.time()
    s = open(os.path.join(REPO, 'poway-data.js')).read(); D = json.loads(s[s.index('{'):s.rstrip().rstrip(';').rindex('}') + 1])
    S_, W_ = to_ll(X0, Z1); N_, E_ = to_ll(X1, Z0)
    inside = lambda la, lo: S_ <= la <= N_ and W_ <= lo <= E_
    bld, grounds, pois, ways = [], [], [], []
    keys = ['building', 'highway', 'amenity', 'landuse', 'shop', 'tourism', 'leisure', 'office']
    fp = osmium.FileProcessor(os.path.join(RAW, 'sdf.osm.pbf')).with_locations().with_areas().with_filter(osmium.filter.KeyFilter(*keys))
    for o in fp:
        t = o.tags
        if o.is_node():
            if not (t.get('amenity') or t.get('shop') or t.get('tourism') or t.get('office')): continue
            loc = o.location
            if not loc.valid() or not inside(loc.lat, loc.lon): continue
            c = own_class({tg.k: tg.v for tg in t if tg.k in ('amenity', 'shop', 'tourism', 'office')})
            if c: x, z = to_game(loc.lat, loc.lon); pois.append((x, z, c))
        elif o.is_way():
            hw = t.get('highway')
            if not hw or t.get('area') == 'yes': continue
            br, tu, ly = t.get('bridge', 'no'), t.get('tunnel', 'no'), t.get('layer', '0')
            try: layer = int(float(ly.split(';')[0]))
            except ValueError: layer = 0
            kind = 'b' if br not in ('no', '') else 't' if tu not in ('no', '', 'building_passage') else 'l' if layer else None
            if not kind: continue
            pts = [to_game(n.location.lat, n.location.lon) for n in o.nodes if n.location.valid()]
            if len(pts) < 2 or not any(X0 <= x <= X1 and Z0 <= z <= Z1 for x, z in pts): continue
            if not layer: layer = 1 if kind == 'b' else -1
            ways.append((kind, layer, hw, pts))
        elif o.is_area():
            gk = next(((k, v) for (k, v) in GROUNDS if t.get(k) == v), None)
            b = t.get('building'); b = None if b in (None, 'no') else b
            if not (b or gk): continue
            try: rings = [[(n.lat, n.lon) for n in r if n.location.valid()] for r in o.outer_rings()]
            except Exception: continue
            for ring in rings:
                if len(ring) < 3 or not any(inside(la, lo) for la, lo in ring[::max(1, len(ring) // 6)]): continue
                xs, zs = zip(*(to_game(la, lo) for la, lo in ring))
                rec = (list(xs), list(zs), abs(area2(xs, zs)))
                if b:
                    tt = {tg.k: tg.v for tg in t if tg.k in ('building', 'amenity', 'shop', 'tourism', 'office', 'parking', 'building:levels', 'roof:shape')}
                    bld.append(rec + (own_class(tt), tt.get('building:levels', ''), tt.get('roof:shape', '')))
                else: grounds.append(rec + (GROUNDS[gk],))
    print(f'osm {time.time() - t0:.0f}s: buildings {len(bld):,} grounds {len(grounds):,} pois {len(pois):,} flagged ways {len(ways):,}', flush=True)

    # ---- buildings: the OSM building over each footprint (most of its own centroid inside, the closest area), else grounds
    G = Grid(); [G.add(i, min(r[0]), min(r[1]), max(r[0]), max(r[1])) for i, r in enumerate(bld)]
    GG = Grid(200.0); [GG.add(i, min(r[0]), min(r[1]), max(r[0]), max(r[1])) for i, r in enumerate(grounds)]
    GP = Grid(50.0); [GP.add(i, p[0], p[1], p[0], p[1]) for i, p in enumerate(pois)]
    cls, lev, roof = [], [], []; hit = {'osm': 0, 'grounds': 0, 'poi': 0, 'none': 0}
    for B in D['buildings']:
        f = B[2]; xs, zs = f[0::2], f[1::2]; cx, cz = sum(xs) / len(xs), sum(zs) / len(zs); ar = abs(area2(xs, zs))
        best = None
        for i in G.at(cx, cz):
            r = bld[i]
            if not pip(cx, cz, r[0], r[1]): continue
            q = abs(math.log(max(1.0, r[2]) / max(1.0, ar)))
            if best is None or q < best[0]: best = (q, r)
        c, lv, rf = None, '', ''
        if best and best[0] < 1.4: c, lv, rf = best[1][3], best[1][4], best[1][5]
        if c in (None, 'm', 'r', 'h') or c is None: # a shop or amenity point inside says more than building=yes / commercial
            pc = next((pois[i][2] for i in GP.at(cx, cz) if pip(pois[i][0], pois[i][1], xs, zs)), None)
            if pc and (c is None or c in ('m', 'r')): c = pc; hit['poi'] += 1
        if c is None or c == 'h' and best is None:
            gs = [grounds[i] for i in GG.at(cx, cz) if pip(cx, cz, grounds[i][0], grounds[i][1])]
            if gs: c = min(gs, key=lambda g: g[2])[3]; hit['grounds'] += 1 # the smallest grounds it's in (a church's, not the town's)
        if best and best[0] < 1.4: hit['osm'] += 1
        if c is None: hit['none'] += 1
        cls.append(c or '.')
        try: n = max(0, min(35, round(float(lv.split(';')[0]))))
        except ValueError: n = 0
        lev.append('0123456789abcdefghijklmnopqrstuvwxyz'[n]); roof.append(ROOF.get(rf, '.'))
    out = {'v': 1, 'cls': ''.join(cls), 'lev': ''.join(lev), 'roof': ''.join(roof)}
    json.dump(out, open(os.path.join(REPO, 'data', 'bclass.json'), 'w'), separators=(',', ':'))
    from collections import Counter
    print('buildings', hit, Counter(out['cls']).most_common(), flush=True)

    # ---- roads: each core road point on a flagged OSM way (close, and running the same way) takes its layer
    W = Grid(60.0)
    for wi, (kind, layer, hw, pts) in enumerate(ways):
        for k in range(len(pts) - 1):
            (ax, az), (bx, bz) = pts[k], pts[k + 1]; W.add((wi, k), min(ax, bx), min(az, bz), max(ax, bx), max(az, bz))
    roads = {}; STEP = 2.0
    def on_way(x, z, dx, dz):
        best = None
        for wi, k in W.at(x, z):
            (ax, az), (bx, bz) = ways[wi][3][k], ways[wi][3][k + 1]
            sx, sz = bx - ax, bz - az; sl = math.hypot(sx, sz) or 1
            u = max(0.0, min(1.0, ((x - ax) * sx + (z - az) * sz) / (sl * sl)))
            d = math.hypot(ax + sx * u - x, az + sz * u - z)
            if d > 4.5 or abs((sx * dx + sz * dz) / sl) < 0.85: continue
            if best is None or d < best[0]: best = (d, ways[wi][1], ways[wi][0])
        return best and (best[1], best[2])
    for ri, R in enumerate(D['roads']):
        p = R[3]; n = len(p) // 2; s0 = 0.0; marks = [] # (along, mark) every STEP metres
        for i in range(n - 1):
            ax, az, bx, bz = p[2 * i], p[2 * i + 1], p[2 * i + 2], p[2 * i + 3]; l = math.hypot(bx - ax, bz - az)
            if l < 0.01: continue
            dx, dz = (bx - ax) / l, (bz - az) / l; k = math.ceil(s0 / STEP) * STEP - s0
            while k <= l: marks.append((s0 + k, on_way(ax + dx * k, az + dz * k, dx, dz))); k += STEP
            s0 += l
        spans = []; i = 0
        while i < len(marks):
            if marks[i][1] is None: i += 1; continue
            j = i
            while j + 1 < len(marks) and marks[j + 1][1] == marks[i][1]: j += 1
            if marks[j][0] - marks[i][0] >= 4: spans.append([round(marks[i][0] - STEP / 2, 1), round(marks[j][0] + STEP / 2, 1), marks[i][1][0], marks[i][1][1]])
            i = j + 1
        if spans: roads[str(ri)] = spans
    json.dump({'v': 1, 'roads': roads}, open(os.path.join(REPO, 'data', 'roadlevels.json'), 'w'), separators=(',', ':'))
    kinds = Counter(sp[3] for v in roads.values() for sp in v); m = sum(sp[1] - sp[0] for v in roads.values() for sp in v)
    print(f'roads: {len(roads)} with layers, {m:.0f} m, spans {dict(kinds)}  ({time.time() - t0:.0f}s)')

if __name__ == '__main__': main()
