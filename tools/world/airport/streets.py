"""The streets round the terminals as the game lays them (build/airport/roads-*.json: node tools/world/airport/ground.mjs OUT --bare --roads --tiles ' -8_12'), as polygons: LOW those on the ground, HIGH those on decks, walks and all.
of(fence) -> the roads outside a fence: [{w: from its middle to the back of its walk, up: on a deck, p: its line}, ...]        heights() -> f(x, z): a street's height over the sea there or None, as last recorded (ground.mjs)"""
import glob, json, os, sys
import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union as U
sys.path.insert(0, os.path.dirname(__file__)); import roads as RD
from osmdata import ROOT
OWN = []   # the airport's own service roads, for whoever asks after of()
def of(fence):
    OWN.clear(); up, hs, RO = {}, {}, []
    for e in RD.tiles(): k = tuple(round(v) for v in (*e['p'][0], *e['p'][-1])); up[k] = any(l != 'w' for *_, l in e['up'] or []); hs[k] = e['h']
    for f in sorted(glob.glob(ROOT + '/build/airport/roads-*.json')):
        for t, w, sw, curb, name, p in json.load(open(f)):   # (t: the class, 5 the least; what has no name and lies inside is the airport's own)
            p = list(zip(p[::2], p[1::2])); k = [round(v) for v in (*p[0], *p[-1])]
            if len(p) < 2: continue
            h = next((v for q, v in hs.items() if v and all(abs(x - y) < 3 for x, y in zip(q, k))), None); m = LineString(p).interpolate(.5, normalized=True); high = h and h[len(h) // 2] - (5.1 - 2.5e-4 * (m.x + 14600) + 5e-4 * (m.y - 25100)) > 1.5   # (up on the street's level: not the airport's)
            if t == 5 and not name and not high and LineString(p).intersection(fence).length > .5 * LineString(p).length: OWN.append(LineString(p)); continue   # (inside the fence: taken off the map, site.js CUT)
            RO.append({'w': w / 2 + sw, 'up': next((v for q, v in up.items() if all(abs(x - y) < 3 for x, y in zip(q, k))), False), 'p': LineString(p), 'h': h})
    assert len(RO) > 250, 'roads missing: node tools/world/airport/ground.mjs --roads first'
    return RO
def heights():
    D = ROOT + ('/build/airport/new' if glob.glob(ROOT + '/build/airport/new/raw-*.bin') else '/build/airport'); G, M = None, None
    for f in sorted(glob.glob(D + '/raw-*.bin')):
        M = json.load(open(f[:-3] + 'json')); g = np.fromfile(f, 'f4').reshape(M['h'], M['w'], 4)[..., 1] - M['sea']; G = g if G is None else np.where(np.isnan(g), G, g)
    def at(x, z):
        i, j = round((x - M['x0']) / M['step']), round((z - M['z0']) / M['step'])
        return float(G[j, i]) if 0 <= i < M['w'] and 0 <= j < M['h'] and G[j, i] == G[j, i] else None
    return at
if os.path.exists(ROOT + '/data/towns/airport/field.json'):
    FENCE = Polygon(json.load(open(ROOT + '/data/towns/airport/field.json'))['edge']); RO = of(FENCE)
    LOW, HIGH = (U([r['p'].buffer(r['w'] + .01, cap_style='round') for r in RO if r['up'] == u]) for u in (False, True))
