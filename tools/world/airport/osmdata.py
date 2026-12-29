"""The airport as OpenStreetMap has it (ODbL), in the game's metres (x east, z south). Asked for once, kept in build/airport (out of git).
    from osmdata import ways, nodes        ways(): [{id, t (tags), p [(x, z), ...], rings (a relation's), closed}]
"""
import json, os, urllib.request, urllib.parse
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); CACHE = ROOT + '/build/airport'
KX, KZ, LAT0, LON0 = 93403.11204743062, 110540, 32.96, -117.035
ASK = ['[out:json][timeout:180]; ( nwr["aeroway"](32.722,-117.215,32.745,-117.165); nwr["building"](32.7245,-117.213,32.7425,-117.168); nwr["building:part"](32.7245,-117.213,32.7425,-117.168); way["highway"](32.7245,-117.213,32.7425,-117.168); way["barrier"](32.7245,-117.213,32.7425,-117.168); nwr["amenity"](32.7245,-117.213,32.7425,-117.168); nwr["shop"](32.7245,-117.213,32.7425,-117.168); nwr["indoor"](32.7245,-117.213,32.7425,-117.168); nwr["natural"="water"](32.7245,-117.213,32.7425,-117.168); way["natural"="coastline"](32.7245,-117.213,32.7425,-117.168); nwr["landuse"](32.7245,-117.213,32.7425,-117.168); ); out body geom;',
       '[out:json][timeout:120]; ( node["entrance"](32.7265,-117.2115,32.7365,-117.1865); node["door"](32.7265,-117.2115,32.7365,-117.1865); node["highway"="elevator"](32.7265,-117.2115,32.7365,-117.1865); nwr["conveying"](32.7265,-117.2115,32.7365,-117.1865); way["highway"="steps"](32.7265,-117.2115,32.7365,-117.1865); way["highway"~"footway|corridor|pedestrian"](32.7265,-117.2115,32.7365,-117.1865); nwr["checkpoint"](32.7265,-117.2115,32.7365,-117.1865); nwr["room"](32.7265,-117.2115,32.7365,-117.1865); nwr["man_made"](32.7245,-117.213,32.7425,-117.168); nwr["aeroway"="navigationaid"](32.722,-117.215,32.745,-117.165); nwr["amenity"="fire_station"](32.7245,-117.213,32.7425,-117.168); nwr["public_transport"](32.7265,-117.2115,32.7365,-117.1865); nwr["baggage"](32.7265,-117.2115,32.7365,-117.1865); nwr["tourism"="artwork"](32.7265,-117.2115,32.7365,-117.1865); ); out body geom;']
G = lambda la, lo: ((lo - LON0) * KX, (LAT0 - la) * KZ)
_E = None
def _all():
    global _E
    if _E is None:
        _E = {}
        for k, q in enumerate(ASK, 1):
            f = f'{CACHE}/osm{k}.json'
            if not os.path.exists(f):
                os.makedirs(CACHE, exist_ok=True)
                r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'map-research/1.0'})
                d = urllib.request.urlopen(r, timeout=180).read(); json.loads(d); open(f, 'wb').write(d)
            for e in json.load(open(f))['elements']: _E.setdefault((e['type'], e['id']), e)
    return _E.values()
def nodes(): return [{'id': e['id'], 't': e.get('tags') or {}, 'p': G(e['lat'], e['lon'])} for e in _all() if e['type'] == 'node' and 'lat' in e]
def ways():
    out = []
    for e in _all():
        if e['type'] == 'node': continue
        t = e.get('tags') or {}
        if 'geometry' in e: p = [G(a['lat'], a['lon']) for a in e['geometry'] if a]; out.append({'id': e['id'], 't': t, 'p': p, 'closed': len(p) > 3 and p[0] == p[-1]})
        elif e.get('members'):
            R = {'outer': [], 'inner': []}
            for m in e['members']:
                if m['type'] == 'way' and m.get('geometry'): R['inner' if m.get('role') == 'inner' else 'outer'].append([G(a['lat'], a['lon']) for a in m['geometry'] if a])
            out.append({'id': e['id'], 't': t, 'p': R['outer'][0] if R['outer'] else [], 'rings': R, 'closed': True})
    return out
