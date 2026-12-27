#!/usr/bin/env python3
"""Old Poway's mature trees, traced from the public aerial that ships with the game (assets/ground: USGS NAIP, public domain).

The tree survey in poway-data.js has 32 trees in Old Poway Park and 16 along Midland Road; the photo shows several times that. This runs
the reader zone 1 was done with (tools/nature/canopy.py) over the boxes below, drops what lands on a building, a street and its walk, a
mapped car park, a pool or ground this town has built on, and writes data/towns/old-poway/trees.js: [x, z, radius] in decimetres.

    python3 -I tools/towns/old-poway/trees.py      about half a minute; needs Pillow
"""
import json, math, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', '..')
BOXES = [(-250, -1240, 60, -820), (-3140, 780, -2540, 1080), (-1500, 380, -950, 980), (-950, 230, -480, 720), (-480, 230, 140, 620)]
G = {'__name__': 'canopy', '__file__': os.path.join(ROOT, 'tools', 'nature', 'canopy.py')}
exec(compile(open(G['__file__'], encoding='utf8').read().rsplit('\nmain()', 1)[0], 'canopy.py', 'exec'), G)

def pip(x, z, f):
    c = False; n = len(f) // 2; j = n - 1
    for i in range(n):
        if (f[2 * i + 1] > z) != (f[2 * j + 1] > z) and x < (f[2 * j] - f[2 * i]) * (z - f[2 * i + 1]) / (f[2 * j + 1] - f[2 * i + 1]) + f[2 * i]: c = not c
        j = i
    return c
def edge(x, z, f, closed=True):
    b = 1e9; n = len(f) // 2
    for i in range(n if closed else n - 1):
        j = (i + 1) % n; ax, az, dx, dz = f[2 * i], f[2 * i + 1], f[2 * j] - f[2 * i], f[2 * j + 1] - f[2 * i + 1]; L = dx * dx + dz * dz or 1
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L)); b = min(b, math.hypot(ax + dx * t - x, az + dz * t - z))
    return b
class Bins:
    def __init__(s, c=32): s.c = c; s.g = {}
    def put(s, f, v, m=0):
        xs, zs = f[::2], f[1::2]
        for i in range(int((min(xs) - m) // s.c), int((max(xs) + m) // s.c) + 1):
            for j in range(int((min(zs) - m) // s.c), int((max(zs) + m) // s.c) + 1): s.g.setdefault((i, j), []).append(v)
    def at(s, x, z): return s.g.get((int(x // s.c), int(z // s.c)), ())

def main():
    D = G['data'](); T = D['trees']; bl, rd, lots, pools, mine = Bins(), Bins(), Bins(), Bins(), Bins(); near = lambda f: any(-3300 < f[i] < 300 and -1400 < f[i + 1] < 1200 for i in range(0, len(f), 2))
    for b in D['buildings']:
        f = b[2]; near(f) and bl.put(f, f, 3)
    for r in D['roads']:
        f, w = r[3], r[2]; near(f) and rd.put(f, (f, w / 2 + (2.0 if r[1] < 6 else 0.6)), 12)
    for a in D['areas']:
        if a[0] == 2 and near(a[1]): lots.put(a[1], a[1])
    for p in D['pools']: r = max(p[2], p[3]) / 2 + 1; pools.put([p[0] - r, p[1] - r, p[0] + r, p[1] - r, p[0] + r, p[1] + r, p[0] - r, p[1] + r], (p[0], p[1], r))
    node = subprocess.run(['node', '--experimental-default-type=module', '-e', "import('" + os.path.join(ROOT, 'src', 'world', 'towns', 'old-poway', 'rules.js') + "').then(m => console.log(JSON.stringify(m.CLEAR)))"], capture_output=True, text=True)
    for f in json.loads(node.stdout): mine.put(f, f, 2)
    why = {}; out = []
    def bad(x, z, r):
        for f in bl.at(x, z):
            if pip(x, z, f) or edge(x, z, f) < min(2.4, r * 0.6): return 'roof'
        for f in mine.at(x, z):
            if pip(x, z, f) or edge(x, z, f) < 1.0: return 'mine'
        for f, w in rd.at(x, z):
            if edge(x, z, f, False) < w: return 'street'
        for f in lots.at(x, z):
            if pip(x, z, f): return 'lot'
        for a, b, q in pools.at(x, z):
            if math.hypot(x - a, z - b) < q + 0.8: return 'pool'
    for x0, z0, x1, z1 in BOXES:
        old = [(T[i], T[i + 1], T[i + 3]) for i in range(0, len(T), 4) if x0 - 12 < T[i] < x1 + 12 and z0 - 12 < T[i + 1] < z1 + 12]
        im = G['photo'](D['aerial'], x0, z0, x1, z1); new, _ = G['crowns'](im, old, x0, z0); k = 0
        for x, z, r in new:
            q = bad(x, z, r); why[q] = why.get(q, 0) + 1
            if not q: out += [round(x * 10), round(z * 10), round(r * 10)]; k += 1
        print(f'{x0},{z0}..{x1},{z1}: {len(old)} surveyed, {len(new)} found, {k} kept', flush=True)
    # the verge of Poway Road: a street tree now and then behind the walk, where nothing stands within 8 m
    have = Bins(); row = []
    for i in range(0, len(T), 4): have.put([T[i], T[i + 1]], (T[i], T[i + 1]), 9)
    for i in range(0, len(out), 3): have.put([out[i] / 10, out[i + 1] / 10], (out[i] / 10, out[i + 1] / 10), 9)
    for r in D['roads']:
        if r[0] < 0 or D['names'][r[0]] != 'Poway Road': continue
        f = r[3]; s = 9.0
        for i in range(0, len(f) - 2, 2):
            dx, dz = f[i + 2] - f[i], f[i + 3] - f[i + 1]; L = math.hypot(dx, dz) or 1
            while s < L:
                for side in (-1, 1):
                    h = math.sin((f[i] + s) * 12.9898 + f[i + 1] * 78.233 + side) * 43758.5453; h -= math.floor(h); o = r[2] / 2 + 3.4 + h; x, z = f[i] + dx / L * s - dz / L * o * side, f[i + 1] + dz / L * s + dx / L * o * side
                    if h < 0.62 and -3140 < x < 140 and not bad(x, z, 2) and all(math.hypot(a - x, b - z) > 8 for a, b in have.at(x, z)): row += [round(x * 10), round(z * 10)]; have.put([x, z], (x, z), 9)
                s += 19
            s -= L
    print(len(row) // 2, 'on the verge', why); open(os.path.join(ROOT, 'data', 'towns', 'old-poway', 'trees.js'), 'w', newline='\n').write('// made by tools/towns/old-poway/trees.py from the public aerial (USGS NAIP): x, z, radius, in decimetres\nexport default ' + json.dumps(out, separators=(',', ':')) + ';\nexport const VERGE = ' + json.dumps(row, separators=(',', ':')) + '; // x, z: street trees along Poway Road\n')
main()
