#!/usr/bin/env python3
"""Where the planned towns' community walls stand, and their entrance monuments: a master plan turned the backs of its houses to the big roads and ran one wall along
them. Walks both sides of every arterial and collector, finds the first row of houses, and draws the wall between it and the kerb wherever no street comes between.
  python3 -I tools/world/towns/ringwalls.py [TOWN ...]       (numpy not needed; about ten seconds a town, so name a few to run them side by side)
Reads poway-data.js inside the core and assets/world/t outside it; writes build/ringwalls/TOWN.json, and with --join src/world/towns/ring/walldata.js from those."""
import sys, os, json, math, gzip
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); OUT = os.path.join(ROOT, 'build/ringwalls'); os.makedirs(OUT, exist_ok=True); args = sys.argv[1:]
CORE = (-5960, -8380, 7450, 3270)
# town: box, whether it lies in the core, the most a house may stand from the kerb, what its monuments say, and the pairs of streets they stand at
TOWNS = {
  'bernardo': dict(box=(-5960, -8380, -1900, -3300), core=1, words=['RANCHO BERNARDO'], at=[('Rancho Bernardo Road', 'Pomerado Road'), ('Rancho Bernardo Road', 'Bernardo Center Drive'), ('Rancho Bernardo Road', 'Bernardo Oaks Drive'), ('Rancho Bernardo Road', 'West Bernardo Drive'), ('Bernardo Center Drive', 'Camino del Norte')]),
  'heights': dict(box=(-5960, -5600, -2300, -3300), core=1, words=['BERNARDO HEIGHTS'], at=[('Bernardo Heights Parkway', 'Bernardo Center Drive'), ('Bernardo Heights Parkway', 'Camino del Norte')], walls=0),
  'carmel': dict(box=(-5960, -3300, -2900, 700), core=1, words=['CARMEL MOUNTAIN'], at=[('Carmel Mountain Road', 'Rancho Carmel Drive'), ('Ted Williams Parkway', 'Rancho Carmel Drive'), ('Highland Ranch Road', 'Ted Williams Parkway'), ('Carmel Mountain Road', 'Camino del Norte'), ('Highland Ranch Road', 'Carmel Mountain Road')]),
  'sabre': dict(box=(-5200, 0, -2300, 3270), core=1, words=['SABRE SPRINGS'], at=[('Sabre Springs Parkway', 'Poway Road'), ('Sabre Springs Parkway', 'Evening Creek Drive North'), ('Springbrook Drive', 'Sabre Springs Parkway'), ('Springhurst Drive', 'Sabre Springs Parkway')]),
  'scripps': dict(box=(-9300, 3275, -3000, 7400), words=['SCRIPPS RANCH'], at=[('Scripps Ranch Boulevard', 'Mira Mesa Boulevard'), ('Pomerado Road', 'Scripps Ranch Boulevard'), ('Scripps Poway Parkway', 'Spring Canyon Road'), ('Scripps Ranch Boulevard', 'Hibert Street'), ('Pomerado Road', 'Spring Canyon Road')]),
  'four': dict(box=(-9300, -8400, -5970, -5350), words=['4S RANCH'], at=[('Camino del Norte', 'Dove Canyon Road'), ('Rancho Bernardo Road', 'Dove Canyon Road'), ('Camino del Norte', '4S Ranch Parkway'), ('Camino San Bernardo', 'Dove Canyon Road'), ('Rancho Bernardo Road', '4S Ranch Parkway')]),
  'penasquitos': dict(box=(-9900, -3200, -5000, 3900), words=['PEÑASQUITOS'], at=[('Carmel Mountain Road', 'Peñasquitos Drive'), ('Rancho Peñasquitos Boulevard', 'Carmel Mountain Road'), ('Black Mountain Road', 'Carmel Mountain Road'), ('Paseo Montril', 'Rancho Peñasquitos Boulevard'), ('Black Mountain Road', 'Twin Trails Drive')]),
  'valley': dict(box=(-20000, -800, -15900, 3600), words=['CARMEL VALLEY'], at=[('Del Mar Heights Road', 'Carmel Country Road'), ('Carmel Valley Road', 'El Camino Real'), ('Del Mar Heights Road', 'El Camino Real'), ('Carmel Country Road', 'Carmel Canyon Road'), ('Del Mar Heights Road', 'High Bluff Drive')]),
  'mira': dict(box=(-13500, 3300, -9300, 6500), words=[], at=[]),
  'tierra': dict(box=(-7400, 13000, -3600, 16800), words=['TIERRASANTA'], at=[('Tierrasanta Boulevard', 'Santo Road'), ('Clairemont Mesa Boulevard', 'Santo Road'), ('Tierrasanta Boulevard', 'La Cuenta Drive'), ('Santo Road', 'Aero Drive')]),
}
def load(T):
    x0, z0, x1, z1 = T['box']; R, B, A = [], [], []
    if T.get('core'):
        s = open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read(); D = json.loads(s[s.index('{'):s.rindex('}') + 1]); nm = D['names']
        for q in D['roads']: R.append((nm[q[0]] if q[0] >= 0 else '', q[1], q[2], q[3]))
        B = [b[2] for b in D['buildings']]; A = [a[1] for a in D['areas'] if a[0] in (1, 2, 3)]
    else:
        T0 = 2000
        for i in range(int((x0 - 200) // T0), int((x1 + 200) // T0) + 1):
            for j in range(int((z0 - 200) // T0), int((z1 + 200) // T0) + 1):
                f = os.path.join(ROOT, f'assets/world/t/{i}_{j}.json.gz')
                if not os.path.exists(f): continue
                t = json.loads(gzip.open(f).read())
                def ab(a):
                    o, x, z = [], 0, 0
                    for k in range(0, len(a), 2): x += a[k]; z += a[k + 1]; o += [i * T0 + x * .1, j * T0 + z * .1]
                    return o
                for e in t.get('e', []): R.append((t['names'][e[5]] if e[5] >= 0 else '', e[2], e[3], ab(e[6])))
                for b in t.get('b', []): B.append(ab(b[2]))
                for a in t.get('ar', []):
                    if a[0] in (1, 2, 3): A.append(ab(a[1]))
    near = lambda p: any(x0 - 150 < p[k] < x1 + 150 and z0 - 150 < p[k + 1] < z1 + 150 for k in range(0, len(p), 2)); return [r for r in R if near(r[3])], [b for b in B if near(b)], [a for a in A if near(a)]
def inside(x, z, f):
    k = False; n = len(f) // 2; j = n - 1
    for i in range(n):
        a, b, c, d = f[i * 2], f[i * 2 + 1], f[j * 2], f[j * 2 + 1]
        if (b > z) != (d > z) and x < (c - a) * (z - b) / (d - b) + a: k = not k
        j = i
    return k
def area(f): return abs(sum(f[i] * f[(i + 3) % len(f)] - f[(i + 2) % len(f)] * f[i + 1] for i in range(0, len(f), 2))) / 2
def run(name):
    T = TOWNS[name]; R, B, A = load(T); C = 32; x0, z0, x1, z1 = T['box']; BG, RG = {}, {}
    inb = lambda x, z: x0 <= x < x1 and z0 <= z < z1 and (T.get('core') or not (CORE[0] - 6 < x < CORE[2] and CORE[1] < z < CORE[3]))
    for f in B:
        a = area(f)
        if a < 45: continue
        for i in range(int(min(f[::2]) // C), int(max(f[::2]) // C) + 1):
            for j in range(int(min(f[1::2]) // C), int(max(f[1::2]) // C) + 1): BG.setdefault((i, j), []).append((f, a))
    for n, t, w, p in R:
        if t > 5: continue
        for k in range(0, len(p) - 3, 2):
            a, b, c, d = p[k:k + 4]; L = math.hypot(c - a, d - b); m = max(1, int(L // 5))
            for q in range(m + 1): x, z = a + (c - a) * q / m, b + (d - b) * q / m; RG.setdefault((int(x // C), int(z // C)), []).append((x, z, w / 2, n, t))
    def street(x, z, own, r):  # the nearest kerb of another street
        best = 1e9
        for i in range(int((x - r) // C), int((x + r) // C) + 1):
            for j in range(int((z - r) // C), int((z + r) // C) + 1):
                for q in RG.get((i, j), ()):
                    if q[3] == own and own: continue
                    best = min(best, math.hypot(q[0] - x, q[1] - z) - q[2])
        return best
    def built(x, z):
        for f, a in BG.get((int(x // C), int(z // C)), ()):
            if inside(x, z, f): return a
        return 0
    lots = lambda x, z: any(min(f[::2]) < x < max(f[::2]) and min(f[1::2]) < z < max(f[1::2]) and inside(x, z, f) for f in A)
    walls = []; done = {}
    def crowded(x, z): return any(math.hypot(q[0] - x, q[1] - z) < 9 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in done.get((int(x // C) + i, int(z // C) + j), ()))
    for n, t, w, p in R:
        if not (1 <= t <= 2 or t == 3 and n and w > 7) or T.get('walls') == 0: continue
        S = []; 
        for k in range(0, len(p) - 3, 2):
            a, b, c, d = p[k:k + 4]; L = math.hypot(c - a, d - b)
            if L < .5: continue
            m = max(1, round(L / 4))
            for q in range(m): S.append((a + (c - a) * q / m, b + (d - b) * q / m, (c - a) / L, (d - b) / L))
        for side in (1, -1):
            row = []
            for x, z, tx, tz in S:
                nx, nz = -tz * side, tx * side; hit = None; o = w / 2 + 5
                while o < w / 2 + (46 if t < 3 else 30):
                    X, Z = x + nx * o, z + nz * o; a = built(X, Z)
                    if a: hit = o if a < 620 else None; break
                    o += 2
                row.append(hit if hit and inb(x, z) else None)
            m = len(row); fill = list(row)
            for i in range(m):  # between two houses of one row
                if row[i] is None:
                    l = next((row[q] for q in range(i - 1, max(-1, i - 7), -1) if row[q]), None); r = next((row[q] for q in range(i + 1, min(m, i + 7)) if row[q]), None)
                    if l and r: fill[i] = min(l, r)
            low = [min((v for v in fill[max(0, i - 4):i + 5] if v), default=None) if fill[i] else None for i in range(m)]
            off = [None if v is None else max(w / 2 + (3.4 if t > 2 else 4.4), min(v - 6.5, w / 2 + (15 if t < 3 else 8))) for v in low]
            for i in range(m):  # a house nearer the road than its own yard, a street between, a lot, or a wall there already: no wall
                if off[i] is None: continue
                x, z, tx, tz = S[i]; nx, nz = -tz * side, tx * side; X, Z = x + nx * off[i], z + nz * off[i]
                if off[i] > low[i] - 3.2 or street(X, Z, n, 40) < 5.5 or lots(X, Z) or built(X, Z) or crowded(X, Z): off[i] = None; continue
                q = off[i] + 3
                while q < low[i] - 1:
                    if street(x + nx * q, z + nz * q, n, 40) < 1.5: off[i] = None; break
                    q += 4
            for _ in range(3): off = [None if v is None else sum(u) / len(u) if (u := [c for c in off[max(0, i - 2):i + 3] if c is not None]) else None for i, v in enumerate(off)]
            i = 0
            while i < m:
                if off[i] is None: i += 1; continue
                j = i
                while j + 1 < m and off[j + 1] is not None: j += 1
                if j - i >= 6:
                    P = [(S[k][0] - S[k][3] * side * off[k], S[k][1] + S[k][2] * side * off[k]) for k in range(i, j + 1)]; Q = [P[0]]; at = 0
                    while at < len(P) - 1:  # the longest straight pieces that stay within a hand's breadth or two
                        e = min(len(P) - 1, at + 12)
                        while e > at + 1:
                            a, b = P[at], P[e]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
                            if all(abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < .35 for c in P[at + 1:e]): break
                            e -= 1
                        Q.append(P[e]); at = e
                    walls.append((side, [round(v, 1) for c in Q for v in c]))
                    for c in P: done.setdefault((int(c[0] // C), int(c[1] // C)), []).append(c)
                i = j + 1
    # ---- the monuments: on a corner of the crossing, clear of both streets, facing it
    signs = []
    for a, b in T['at']:
        dense = lambda q: [(p[k] + (p[k + 2] - p[k]) * i / m, p[k + 1] + (p[k + 3] - p[k + 1]) * i / m) for n, t, w, p in R if n == q for k in range(0, len(p) - 3, 2) for m in (max(1, int(math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) // 9)),) for i in range(m + 1)]; PA, PB, best = dense(a), dense(b), None
        if not PA or not PB: print(' ', name, 'no crossing of', a, 'and', b, len(PA), len(PB)); continue
        G = {}
        for v in PB: G.setdefault((int(v[0] // 80), int(v[1] // 80)), []).append(v)
        for u in PA:
            if not inb(u[0], u[1]): continue
            for v in (v for i in (-1, 0, 1) for j in (-1, 0, 1) for v in G.get((int(u[0] // 80) + i, int(u[1] // 80) + j), ())):
                d = math.hypot(u[0] - v[0], u[1] - v[1])
                if best is None or d < best[0]: best = (d, u, v)
        if not best or best[0] > 60: print(' ', name, 'far apart:', a, b); continue
        cx, cz = (best[1][0] + best[2][0]) / 2, (best[1][1] + best[2][1]) / 2; got = []
        for k in range(48):
            an = k / 48 * 2 * math.pi
            for r in (16, 19, 22, 26, 30, 35, 41):
                x, z = cx + math.cos(an) * r, cz + math.sin(an) * r; c, s = -math.sin(an), math.cos(an); ok = all(4.2 < street(x + c * q, z + s * q, None, 40) for q in (-4, 0, 4)) and not any(built(x + c * q, z + s * q) or lots(x + c * q, z + s * q) for q in (-4, 0, 4))
                if ok: got.append((r + 3 * abs(math.sin(2 * an)) * 0, x, z, an)); break
        got.sort(); used = []
        for r, x, z, an in got:
            if all(abs((an - q + math.pi) % (2 * math.pi) - math.pi) > 1.2 for q in used): used.append(an); dx, dz = cx - x, cz - z; signs.append([round(x, 1), round(z, 1), round(math.atan2(-dx, dz), 2)])
            if len(used) == 2: break
    L = sum(math.hypot(q[k + 2] - q[k], q[k + 3] - q[k + 1]) for _, q in walls for k in range(0, len(q) - 3, 2)); json.dump(dict(walls=walls, signs=signs, words=T['words']), open(os.path.join(OUT, name + '.json'), 'w')); print(flush=True, end=''); print(f'{name}: {len(walls)} walls, {L / 1000:.1f} km, {sum(len(q) // 2 for _, q in walls)} corners, {len(signs)} monuments')
if '--join' in args:
    with open(os.path.join(ROOT, 'src/world/towns/ring/walldata.js'), 'w', encoding='utf8', newline='\n') as o:
        o.write('// Written by tools/world/towns/ringwalls.py: the community walls between the big roads and the backs of the houses, [side the road is on, x, z, x, z ...], and the\n// entrance monuments [x, z, turn]. Worked out from OpenStreetMap (c) contributors, ODbL.\nexport const WALLS = {\n')
        for n in TOWNS:
            f = os.path.join(OUT, n + '.json')
            if os.path.exists(f): d = json.load(open(f)); o.write(f"  '{n}': {{ words: {json.dumps(d['words'], ensure_ascii=False)}, signs: {json.dumps(d['signs'], separators=(',', ':'))}, walls: [\n" + ''.join('    ' + json.dumps([s, *w], separators=(',', ':')) + ',\n' for s, w in d['walls']) + '  ] },\n')
        o.write('};\n')
    print('walldata.js', os.path.getsize(os.path.join(ROOT, 'src/world/towns/ring/walldata.js')) // 1024, 'KB')
else:
    for n in ([a for a in args if a in TOWNS] or TOWNS): run(n)
