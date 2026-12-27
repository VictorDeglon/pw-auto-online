#!/usr/bin/env python3
"""What the freeways' signs and lanes say, from OpenStreetMap, for the outer tiles: assets/world/signs.json.gz.

Usage: python3 tools/world/freewaysigns.py [--fetch]     (--fetch: the ramps and freeways again from Overpass, kept in build/osm/)
Each piece of freeway or ramp in assets/world/t/*.json.gz is found again in OpenStreetMap by the node ids at its two ends. Written per tile, by the piece's place in its list:
  [route, exit number, [what its sign says, most important first], lanes, which lanes are for carpools (bits, the leftmost lane first), lane arrows, where its through lanes go, 1: paved in concrete]
and 'ads': where billboards stand (build/osm/side.json: nodes advertising=billboard), [x, z] in the game's metres
Data (c) OpenStreetMap contributors, ODbL."""
import glob, gzip, json, os, re, sys, urllib.parse, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OSM = os.path.join(ROOT, 'build', 'osm'); BB = '32.42,-117.70,33.50,-116.40'
Q = {'ramps': f'[out:json][timeout:170];(way["highway"~"_link$"]({BB});way["highway"~"^(motorway|trunk)$"]({BB}););out body;', 'junctions': f'[out:json][timeout:170];node["highway"="motorway_junction"]({BB});out body;'}
def fetch():
    os.makedirs(OSM, exist_ok=True)
    for k, q in Q.items():
        r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'osm-extract/1.0'}); b = urllib.request.urlopen(r, timeout=200).read(); json.loads(b); open(os.path.join(OSM, k + '.json'), 'wb').write(b); print(k, len(b))
if '--fetch' in sys.argv or not os.path.exists(os.path.join(OSM, 'junctions.json')): fetch()
ways = json.load(open(os.path.join(OSM, 'ramps.json')))['elements']; J = {str(e['id']): e['tags']['ref'] for e in json.load(open(os.path.join(OSM, 'junctions.json')))['elements'] if e.get('tags', {}).get('ref')}
at = {}
for w in ways:
    for i, n in enumerate(w['nodes']): at.setdefault(str(n), []).append((w, i))
DIR = r'(?:North|South|East|West)'; ROUTE = re.compile(r'^(I|CA|US|SR) ?(\d+)\b(?: (' + DIR + r'))?')
def says(t):  # the sign's lines: the route it leads to first, then where that goes, then the street
    out = []
    for k in ('destination:ref', 'destination:street', 'destination', 'destination:ref:to'):
        for s in (t.get(k) or '').split(';'):
            s = s.strip().replace(';', ''); m = ROUTE.match(s)
            if m: s = ('CA' if m[1] == 'SR' else m[1]) + ' ' + m[2] + (' ' + m[3] if m[3] else '')
            if s and s not in out and not re.search(r'Freeway$|^MEX', s): out.append(s)
    return out[:3]
def lanes(t):
    try: return min(8, int(re.split(r'[;|]', t.get('lanes', '0'))[0]))
    except ValueError: return 0
def hov(t):
    b = 0
    for i, v in enumerate(t.get('hov:lanes', '').split('|')): b |= (v == 'designated') << i
    return b
def route(t):
    m = ROUTE.match((t.get('ref') or '').split(';')[0]); return '' if not m or t['highway'].endswith('_link') else ('CA' if m[1] == 'SR' else m[1]) + ' ' + m[2]
def through(t):  # what hangs over the lanes that go on
    D, T = t.get('destination:lanes', '').split('|'), t.get('turn:lanes', '').split('|')
    for i, v in enumerate(D):
        v = v.split(';')[0].strip()
        if v and v != 'none' and not (i < len(T) and re.match(r'(slight_)?(right|left)$', T[i])) and not re.search(r'(Road|Street|Avenue|Boulevard|Drive|Parkway|Way|Lane|Freeway)$', v): return v
    v = (t.get('destination') or '').split(';')[0]
    return '' if re.search(r'(Road|Street|Avenue|Boulevard|Drive|Parkway|Way|Lane|Freeway)$', v) else v
PAVED = {}  # what each route is mostly paved with, for the stretches nobody has said it of
for w in ways:
    t = w['tags']; s = t.get('surface', '')
    if s in ('asphalt', 'concrete', 'concrete:plates'): PAVED.setdefault(route(t), [0, 0])[s != 'asphalt'] += 1
def pcc(t):
    s = t.get('surface', ''); a, c = PAVED.get(route(t), [1, 0])
    return int(s.startswith('concrete') or (s != 'asphalt' and bool(route(t)) and c > a))
tiles = {}; n = sign = 0; diff = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'assets/world/t/*.json.gz'))):
    d = json.load(gzip.open(f)); o = {}
    for i, e in enumerate(d.get('e', [])):
        if e[2] > 1 or not e[4]: continue
        A = {id(w): i0 for w, i0 in at.get(e[0], [])}; m = [w for w, j in at.get(e[1], []) if id(w) in A and A[id(w)] < j]
        if not m: continue
        w = m[0]; t = w['tags']; ramp = t['highway'].endswith('_link'); r = [route(t), (t.get('junction:ref') or J.get(e[0], '')) if ramp else '', says(t) if ramp else [], lanes(t), hov(t), t.get('turn:lanes', ''), '' if ramp else through(t), pcc(t)]
        k = (lanes(t), max(1, round((e[3] * 1.15 - 3) / 3.7))); diff[k] = diff.get(k, 0) + 1 if not ramp else diff.get(k, 0)
        while r and not r[-1]: r.pop()
        if r: o[i] = r; n += 1; sign += bool(len(r) > 2 and r[2])
    if o: tiles[os.path.basename(f)[:-8]] = o
side = os.path.join(OSM, 'side.json'); ads = 0
if os.path.exists(side):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from config import to_game
    for e in json.load(open(side))['elements']:
        if e.get('type') != 'node' or e.get('tags', {}).get('advertising') != 'billboard': continue
        x, z = to_game(e['lat'], e['lon'])[:2]; k = f'{int(x // 2000)}_{int(z // 2000)}'; tiles.setdefault(k, {}).setdefault('ads', []).append([round(x, 1), round(z, 1)]); ads += 1
print(ads, 'billboards')
b = json.dumps({'v': 1, 'from': 'OpenStreetMap contributors, ODbL', 'tiles': tiles}, separators=(',', ':'), ensure_ascii=False).encode()
with open(os.path.join(ROOT, 'assets/world/signs.json.gz'), 'wb') as f: f.write(gzip.compress(b, 9, mtime=0))
print(n, 'pieces,', sign, 'with a sign,', len(tiles), 'tiles,', len(gzip.compress(b, 9)) // 1024, 'kB'); print('lanes there / drawn:', sorted(((v, k) for k, v in diff.items() if v), reverse=True)[:24])
