#!/usr/bin/env python3
# The real lanes, paint and signs of every road in the detailed town: OpenStreetMap -> data/roads.json (ODbL, see the README).
# poway-data.js holds the roads' lines and a guess at their width; this adds, for each of its roads and graph edges, what the
# map knows of the way it came from: lanes each way, turn lanes, bike lanes, which streets have no paint, sidewalks. And
# the stop, yield and speed signs, signals, crosswalks, speed bumps and turn bans, and the streets inside the town's box that
# poway-data.js lacks (the ring round the detailed town).
#
# Usage: roadlanes.py core.json      core.json: Overpass, [out:json] with "out body geom", the box of poway-data.js's bounds:
#   (way["highway"]; node["highway"~"traffic_signals|stop|give_way|crossing"]; node["traffic_calming"]; node["traffic_sign"];
#    relation["type"="restriction"];)
#
# Then: node tools/world/roadcheck.mjs --ends --write (joins pieces that stop a few metres short of each other: `ends`), and --bare --write.
# roads.json: { recs, roads, edges, sep, stops, yields, signals, meters, crossings, bumps, speeds, bans, add }
#   recs: one lane record per kind of cross-section, along the way's own direction, lanes from the left:
#     o 1 one-way; f, b: lanes each way as turn letters ('L', 'T', 'R', 'LT', 'M' merges, '' any; 'U' too); c 1 a centre turn lane;
#     k [left, right] bike lane 0 none, 1 lane, 2 with a buffer, 3 shared-lane arrows; n 1 no lane paint, m 1 painted though it's a local street; s [left, right] sidewalk 1, 0 or null
#     r the numbered route it carries, e 1 a freeway ramp, d where its signs say it goes
#     l a turn's own lane: 1 a slip lane at a corner, 2 one in the median; g 1 the lane count is a guess (not on the map); u 1 not paved
#   roads: per road of poway-data.js its record * 2, + 1 where it runs against the way, -1 none; edges: per graph edge its road * 2, + 1 where it runs against it
#   sep: per road how far its centre line is from the other carriageway's (m), 0 none
#   slim: { road: how wide it may be (m) }, small streets close beside another road
#   stops, yields: [x, z, heading of travel (atan2(dx, dz)), 1 all-way]; signals, meters: [x, z]; crossings: [x, z, bearing of the road, kind 0 lines 1 bars 2 at a signal]
#   bans: [edge in, node, edge out, kind]: a turn that isn't allowed (kind U, L, R, S)
#   add: { names, nodes, edges, roads, recs of both } in poway-data.js's own formats, node and name indices going on from its own
import collections, json, math, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
KX, KZ = 93403.11204743062, 110540.0
s = open(os.path.join(ROOT, 'poway-data.js'), encoding='utf8').read(); D = json.loads(s[s.index('{'):s.rindex('}') + 1])
X0, Z0, X1, Z1 = D['bounds']
OSM = json.load(open(sys.argv[1], encoding='utf8')); EL = OSM['elements']
P = lambda q: ((q['lon'] + 117.035) * KX, -(q['lat'] - 32.96) * KZ)
TYPE = {'motorway': 0, 'motorway_link': 0, 'trunk': 1, 'trunk_link': 1, 'primary': 1, 'primary_link': 1, 'secondary': 2, 'secondary_link': 2,
        'tertiary': 3, 'tertiary_link': 3, 'residential': 4, 'living_street': 4, 'unclassified': 4, 'busway': 5}
MPH = [65, 45, 40, 35, 25, 25]
WAYS = {e['id']: e for e in EL if e['type'] == 'way' and e.get('tags', {}).get('highway') in TYPE and e.get('geometry')}
for w in WAYS.values(): w['p'] = [P(q) for q in w['geometry']]
num = lambda v: int(re.match(r'\d+', v).group()) if v and re.match(r'\d+', v) else None
oneway = lambda t: 1 if t.get('oneway') in ('yes', '1', 'true') or t.get('junction') == 'roundabout' or (t['highway'] == 'motorway' and t.get('oneway') != 'no') else 0

# ---- which way each road and edge came from (nearest way running the same way under it, by length)
C = 30; grid = collections.defaultdict(list)
for wid, w in WAYS.items():
    for a, b in zip(w['p'], w['p'][1:]):
        for i in range(int((min(a[0], b[0]) - 5) // C), int((max(a[0], b[0]) + 5) // C) + 1):
            for j in range(int((min(a[1], b[1]) - 5) // C), int((max(a[1], b[1]) + 5) // C) + 1): grid[i, j].append((*a, *b, wid))
def under(p):
    hit = collections.Counter()
    for k in range(0, len(p) - 3, 2):
        dx, dz = p[k + 2] - p[k], p[k + 3] - p[k + 1]; L = math.hypot(dx, dz)
        if L < .01: continue
        n = max(1, int(L / 5))
        for q in range(n):
            t = (q + .5) / n; x, z = p[k] + dx * t, p[k + 1] + dz * t; best, bd = None, 3.0
            for ax, az, bx, bz, wid in grid.get((int(x // C), int(z // C)), ()):
                sx, sz = bx - ax, bz - az; l2 = sx * sx + sz * sz
                if not l2: continue
                c = (sx * dx + sz * dz) / math.sqrt(l2) / L
                if abs(c) < .8: continue
                u = max(0, min(1, ((x - ax) * sx + (z - az) * sz) / l2)); d = math.hypot(ax + sx * u - x, az + sz * u - z)
                if d < bd: bd, best = d, (wid, 1 if c > 0 else -1)
            if best: hit[best] += L / n
    return hit.most_common(1)[0][0] if hit else None

# ---- a way's lanes
LET = {'left': 'L', 'slight_left': 'L', 'sharp_left': 'L', 'through': 'T', 'right': 'R', 'slight_right': 'R', 'sharp_right': 'R', 'reverse': 'U', 'merge_to_left': 'M', 'merge_to_right': 'M'}
def turns(v, n):
    if v is None: return [''] * n
    l = [''.join(sorted({LET[t] for t in q.split(';') if t in LET}, key='ULTRM'.index)) for q in v.split('|')]
    return l if len(l) == n else None
ends = collections.defaultdict(list) # way ends, to carry a lane count on along a street where the map leaves it out
for wid, w in WAYS.items():
    for k in (0, -1): ends[tuple(round(v, 1) for v in w['p'][k])].append(wid)
def lanes_near(wid):
    w = WAYS[wid]; t = w['tags']; o = oneway(t); seen, q = {wid}, collections.deque([(wid, 0)])
    while q:
        i, d = q.popleft()
        if d > 5: break
        for k in (0, -1):
            for j in ends[tuple(round(v, 1) for v in WAYS[i]['p'][k])]:
                u = WAYS[j]['tags']
                if j in seen or u.get('name') != t.get('name') or oneway(u) != o or TYPE[u['highway']] != TYPE[t['highway']]: continue
                seen.add(j); n = num(u.get('lanes'))
                if n:
                    m = [u.get('turn:lanes') or ''][0].split('|') if u.get('turn:lanes') else []
                    pk = sum(1 for x in m if x and all(LET.get(v) in ('L', 'U', 'R') for v in x.split(';'))) # less its turn pockets
                    return max(1, n - pk) if o else (2 if n <= 3 else n - n % 2)
                q.append((j, d + 1))
    return None
def beside(wid): # a turn lane in the median, mapped as a way of its own: it runs along a named street a lane or two off
    w = WAYS[wid]; on = tot = 0
    for (ax, az), (bx, bz) in zip(w['p'], w['p'][1:]):
        dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz); m = max(1, int(L / 6))
        if L < .1: continue
        for q in range(m):
            t = (q + .5) / m; x, z = ax + dx * t, az + dz * t; tot += L / m
            for i in range(-1, 2):
                hit = False
                for j in range(-1, 2):
                    for cx, cz, ex, ez, o in grid.get((int(x // C) + i, int(z // C) + j), ()):
                        sx, sz = ex - cx, ez - cz; l2 = sx * sx + sz * sz
                        if o == wid or not l2 or not WAYS[o]['tags'].get('name') or (sx * dx + sz * dz) / math.sqrt(l2) / L < .93: continue
                        u = max(0, min(1, ((x - cx) * sx + (z - cz) * sz) / l2))
                        if math.hypot(cx + sx * u - x, cz + sz * u - z) < 9: hit = True; break
                    if hit: break
                if hit: on += L / m; break
    return tot > 0 and on / tot > .5
def record(wid):
    w = WAYS[wid]; t = w['tags']; o = oneway(t); ty = TYPE[t['highway']]; n = num(t.get('lanes')); r = {}; guess = 0
    if n is None:
        tl = t.get('turn:lanes'); n = len(tl.split('|')) if o and tl else lanes_near(wid)
        if n is None: n = (2 if ty <= 2 and not t['highway'].endswith('_link') else 1) if o else 2
        guess = 1
    if o:
        r['o'] = 1; f = turns(t.get('turn:lanes') or t.get('turn:lanes:forward'), n); r['f'] = f if f else [''] * n
    else:
        c = num(t.get('lanes:both_ways')) or (1 if t.get('centre_turn_lane') == 'yes' or t.get('turn:lanes:both_ways') else 0)
        nf, nb = num(t.get('lanes:forward')), num(t.get('lanes:backward')); tf, tb = t.get('turn:lanes:forward'), t.get('turn:lanes:backward')
        if nf is None and tf: nf = len(tf.split('|'))
        if nb is None and tb: nb = len(tb.split('|'))
        if n == 1: nf, nb, c = 1, 1, 0; r['1'] = 1 # one lane shared by both ways
        elif nf is None and nb is None: c = c or n % 2; nf = nb = (n - c) // 2
        elif nf is None: nf = max(1, n - nb - c)
        elif nb is None: nb = max(1, n - nf - c)
        r['f'] = turns(tf, nf) or [''] * nf; r['b'] = turns(tb, nb) or [''] * nb
        if c: r['c'] = 1
    def bike(side):
        v = t.get('cycleway:' + side) or t.get('cycleway:both') or t.get('cycleway')
        if v in ('lane', 'track', 'opposite_lane'): return 2 if (t.get(f'cycleway:{side}:buffer') or t.get('cycleway:both:buffer') or t.get('cycleway:buffer') or 'no') not in ('no', '0') else 1
        return 3 if v in ('shared_lane', 'share_busway') else 0
    k = [bike('left'), bike('right')]
    if o and not t.get('cycleway:left'): k[0] = 0
    if any(k): r['k'] = k
    def walk(side):
        v = t.get('sidewalk:' + side) or t.get('sidewalk:both'); a = t.get('sidewalk')
        if v: return 0 if v in ('no', 'none') else 1
        return None if a is None else 0 if a in ('no', 'none') else 1 if a in ('both', 'yes', 'separate', side) else 0
    q = [walk('left'), walk('right')]
    if o and q[0] == 0 and q[1] is None and not t.get('sidewalk:right'): q[0] = 0
    if q != [None, None]: r['s'] = q
    if t['highway'] in ('primary_link', 'secondary_link', 'tertiary_link'): r['l'] = 2 if beside(wid) else 1
    if t.get('lane_markings') == 'no': r['n'] = 1
    if t.get('lane_markings') == 'yes' or (t['highway'] == 'unclassified' and t.get('lanes')): r['m'] = 1
    if t.get('surface') in ('unpaved', 'dirt', 'gravel', 'dirt/sand', 'ground', 'compacted', 'fine_gravel'): r['u'] = 1
    q = re.search(r'\b(I 15|CA 67|CA 56|CR S4|CR S5)\b', t.get('ref', '')) # the numbered routes, for their markers
    if q and 'EXPR' not in t.get('ref', ''): r['r'] = q.group(1)
    if t['highway'].startswith('motorway_link'): r['e'] = 1
    d = [v.strip() for k in ('destination:ref', 'destination') for v in t.get(k, '').split(';') if v.strip()]
    if d: r['d'] = list(dict.fromkeys(d))[:3]
    if guess: r['g'] = 1
    return r
recs, rid, wrec = [], {}, {}
def rec_of(wid):
    if wid not in wrec:
        r = record(wid); k = json.dumps(r, sort_keys=True)
        if k not in rid: rid[k] = len(recs); recs.append(r)
        wrec[wid] = rid[k]
    return wrec[wid]
def tag(p, t):
    if t > 5: return -1, None
    h = under(p)
    if not h: return -1, None
    return rec_of(h[0]) * 2 + (h[1] < 0), h[0]
roads = [tag(r[3], r[1]) for r in D['roads']]; edges = [tag(e[6], e[2]) for e in D['edges']]

# ---- the streets poway-data.js lacks in its box (the streamed tiles begin at the box's edge and join on there)
have = collections.defaultdict(list)
def keep(ax, az, bx, bz):
    for i in range(int((min(ax, bx) - 5) // C), int((max(ax, bx) + 5) // C) + 1):
        for j in range(int((min(az, bz) - 5) // C), int((max(az, bz) + 5) // C) + 1): have[i, j].append((ax, az, bx, bz))
for r in D['roads']:
    p = r[3]
    for k in range(0, len(p) - 3, 2): keep(p[k], p[k + 1], p[k + 2], p[k + 3])
def had(x, z, tx, tz):
    for ax, az, bx, bz in have.get((int(x // C), int(z // C)), ()):
        sx, sz = bx - ax, bz - az; l2 = sx * sx + sz * sz
        if not l2 or abs(sx * tx + sz * tz) < .8 * math.sqrt(l2): continue
        u = max(0, min(1, ((x - ax) * sx + (z - az) * sz) / l2))
        if math.hypot(ax + sx * u - x, az + sz * u - z) < 4: return True
    return False
inbox = lambda q: X0 <= q[0] <= X1 and Z0 <= q[1] <= Z1
R1 = lambda q: (round(q[0], 1), round(q[1], 1))
node = {}
for k in range(0, len(D['nodes']), 2): node[round(D['nodes'][k], 1), round(D['nodes'][k + 1], 1)] = k // 2
# which of our roads each edge is a stretch of: the one that holds all its points (edges: road * 2 + 1 where it runs against it)
hold = collections.defaultdict(dict)
for i, r in enumerate(D['roads']):
    if r[1] <= 5:
        for k in range(0, len(r[3]), 2): hold[r[3][k], r[3][k + 1]].setdefault(i, k)
eroad = []
for e in D['edges']:
    if e[2] > 5: eroad.append(-1); continue
    q = [hold.get((e[6][k], e[6][k + 1]), {}) for k in range(0, len(e[6]), 2)]; c = set(q[0]).intersection(*q[1:])
    if not c: eroad.append(-1); continue
    i = min(c, key=lambda i: abs(abs(q[1][i] - q[0][i]) - 2)); eroad.append(i * 2 + (q[1][i] < q[0][i]))
nn = len(D['nodes']) // 2; addN, addR, addE, names, nameIx = [], [], [], [], {n: i for i, n in enumerate(D['names'])}
nameFix = {'Old Pomerado Rd': 'Old Pomerado Road'}
use = collections.Counter(); runs = []
for wid, w in WAYS.items():
    if w['tags'].get('access') == 'private' and not w['tags'].get('name'): continue
    p = w['p']; run = []
    for k, (a, b) in enumerate(zip(p, p[1:])):
        L = math.hypot(b[0] - a[0], b[1] - a[1]); m = max(1, int(L / 10)); tx, tz = ((b[0] - a[0]) / L, (b[1] - a[1]) / L) if L else (1, 0)
        free = L > 0 and (inbox(a) or inbox(b)) and sum(not had(a[0] + (b[0] - a[0]) * (q + .5) / m, a[1] + (b[1] - a[1]) * (q + .5) / m, tx, tz) for q in range(m)) > m / 2
        if free:
            if not run: run = [a]
            run.append(b)
        elif run: runs.append((wid, run)); run = []
    if run: runs.append((wid, run))
def clip(run): # to the box
    out = []
    for a, b in zip(run, run[1:]):
        t0, t1 = 0., 1.; dx, dz = b[0] - a[0], b[1] - a[1]
        for q, d, lo, hi in ((a[0], dx, X0, X1), (a[1], dz, Z0, Z1)):
            if abs(d) < 1e-9:
                if q < lo or q > hi: t0 = 2
                continue
            u, v = sorted(((lo - q) / d, (hi - q) / d)); t0, t1 = max(t0, u), min(t1, v)
        if t0 >= t1:
            if out: yield out; out = []
            continue
        A, B = (a[0] + dx * t0, a[1] + dz * t0), (a[0] + dx * t1, a[1] + dz * t1)
        if not out: out = [A]
        out.append(B)
        if t1 < 1: yield out; out = []
    if out: yield out
runs = [(wid, [R1(q) for q in c]) for wid, r in runs for c in clip(r)]
runs = [(wid, r) for wid, r in runs if sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(r, r[1:])) > 6]
for wid, r in runs:
    for q in r: use[q] += 1
    use[r[0]] += 1; use[r[-1]] += 1
# roads poway-data.js has paved but left out of its network (they hung on streets it lacked): edges for them too
inGraph = {v >> 1 for v in eroad if v >= 0}; orphan = [(i, [R1((r[3][k], r[3][k + 1])) for k in range(0, len(r[3]), 2)]) for i, r in enumerate(D['roads']) if r[1] <= 5 and i not in inGraph and len(r[3]) >= 4 and r[3][:2] != r[3][-2:]]
for i, r in orphan:
    for q in r: use[q] += 1
    use[r[0]] += 1; use[r[-1]] += 1
def nid(q):
    if q not in node: node[q] = nn + len(addN) // 2; addN.extend(q)
    return node[q]
def name_ix(t):
    n = t.get('name') or t.get('ref')
    if not n: return -1
    if n not in nameIx: nameIx[n] = len(D['names']) + len(names); names.append(n)
    return nameIx[n]
addRec = {'roads': [], 'edges': []}
near = collections.defaultdict(list) # the old nodes, to join a new street onto a road's end a hand away
for (x, z), i in node.items(): near[int(x // 4), int(z // 4)].append((x, z, i))
def snap(q):
    if q in node: return q
    for i in range(-1, 2):
        for j in range(-1, 2):
            for x, z, k in near.get((int(q[0] // 4) + i, int(q[1] // 4) + j), ()):
                if math.hypot(x - q[0], z - q[1]) < 2.5: return (x, z)
    return q
loose = 0
for wid, r in runs:
    t = WAYS[wid]['tags']; ty = TYPE[t['highway']]; o = oneway(t); rec = rec_of(wid) * 2; ni = name_ix(t); mph = num(t.get('maxspeed')) or (MPH[ty] if ty < 4 else 0); r = [snap(q) for q in r]
    flat = [v for q in r for v in q]; addR.append([ni, ty, 8, flat, mph]); addRec['roads'].append(rec); k0 = 0
    for k in range(1, len(r)):
        if k == len(r) - 1 or use[r[k]] > 1 or r[k] in node:
            q = r[k0:k + 1]; addE.append([nid(q[0]), nid(q[-1]), ty, 8, o, ni, [v for c in q for v in c], mph, 0]); addRec['edges'].append((len(D['roads']) + len(addR) - 1) * 2); k0 = k
for i, r in orphan:
    R0 = D['roads'][i]; v = roads[i][0]; ow = recs[v >> 1].get('o', 0) if v >= 0 else 0; back = v >= 0 and v & 1 and ow
    if back: r = r[::-1]
    r = [snap(q) for q in r]; k0 = 0
    for k in range(1, len(r)):
        if k == len(r) - 1 or use[r[k]] > 1 or r[k] in node:
            q = r[k0:k + 1]; addE.append([nid(q[0]), nid(q[-1]), R0[1], R0[2], 1 if ow else 0, R0[0], [v for c in q for v in c], R0[4] if len(R0) > 4 else 0, 0]); addRec['edges'].append(i * 2 + (1 if back else 0)); k0 = k
print('paved roads that were not in the network', len(orphan))
# a one-way street that stops a few metres short of its next piece (two nodes in one spot, or a piece too short to have been kept): joined along the map's own line
AE = D['edges'] + addE; AR = eroad + addRec['edges']; posn = {}
for q, i in node.items(): posn.setdefault(i, q)
used = {i for e in AE if e[2] <= 5 for i in (e[0], e[1])}; at = collections.defaultdict(list)
for i in used: at[int(posn[i][0] // 4), int(posn[i][1] // 4)].append(i)
def nodes_at(q, r=1.5): return [i for a in range(-math.ceil(r / 4), math.ceil(r / 4) + 1) for b in range(-math.ceil(r / 4), math.ceil(r / 4) + 1) for i in at.get((int(q[0] // 4) + a, int(q[1] // 4) + b), ()) if math.hypot(posn[i][0] - q[0], posn[i][1] - q[1]) < r]
outOf, into = collections.defaultdict(list), collections.defaultdict(list)
for k, e in enumerate(AE):
    if e[2] > 5: continue
    outOf[e[0]].append(k); into[e[1]].append(k)
    if not e[4]: outOf[e[1]].append(k); into[e[0]].append(k)
joined = 0
for wid, w in WAYS.items():
    t = w['tags']
    if not oneway(t): continue
    p = w['p'] if t.get('oneway') != '-1' else w['p'][::-1]; last = None
    for k, q in enumerate(p):
        here = nodes_at(q)
        if not here: continue
        ends = [i for i in here if into[i] and not outOf[i]]; starts = [i for i in here if outOf[i] and not into[i]]
        line = None
        if ends and any(outOf[i] for i in here): line, a, b = [posn[ends[0]]], ends[0], next(i for i in here if outOf[i])
        elif last and (starts or not outOf[last[1]]):
            b = next((i for i in here if outOf[i]), None); a = last[1]
            if b is not None and a != b and not any(AE[e][1] == b or (not AE[e][4] and AE[e][0] == b) for e in outOf[a]) and sum(math.hypot(d[0] - c[0], d[1] - c[1]) for c, d in zip(p[last[0]:k], p[last[0] + 1:k + 1])) < 45: line = [posn[a]] + [R1(c) for c in p[last[0] + 1:k]]
        if line:
            line.append(posn[b])
            if math.hypot(line[0][0] - line[-1][0], line[0][1] - line[-1][1]) < 0.3: line[-1] = (line[-1][0] + 0.2, line[-1][1])
            f = AE[(into[a] or outOf[b])[0]]; r = AR[(into[a] or outOf[b])[0]]; e = [a, b, f[2], f[3], 1, f[5], [v for c in line for v in c], f[7], 0]; addE.append(e); addRec['edges'].append(r); AE.append(e); AR.append(r); outOf[a].append(len(AE) - 1); into[b].append(len(AE) - 1); joined += 1
        good = [i for i in here if into[i]]; last = (k, good[0]) if good else None
# and the ones that stop where the map has no point at all: on to the nearest street straight ahead, within 14 m
for k in range(len(AE)):
    e = AE[k]
    if e[2] > 5 or not e[4] or outOf[e[1]] or not into[e[1]]: continue
    p = e[6]; q = (p[-2], p[-1]); j = len(p) - 4; bb = D['bounds']
    if min(q[0] - bb[0], q[1] - bb[1], bb[2] - q[0], bb[3] - q[1]) < 20: continue # (it leaves the map there)
    while j > 0 and math.hypot(q[0] - p[j], q[1] - p[j + 1]) < 4: j -= 2
    d = (q[0] - p[j], q[1] - p[j + 1]); l = math.hypot(*d) or 1; best = None
    for i in nodes_at(q, 14):
        if i in (e[0], e[1]) or not any(AE[o][2] <= 5 and AE[o][2] >= 1 for o in outOf[i]): continue
        v = (posn[i][0] - q[0], posn[i][1] - q[1]); m = math.hypot(*v)
        if m > 0.3 and (v[0] * d[0] + v[1] * d[1]) / m / l > 0.7 and (best is None or m < best[0]): best = (m, i)
    if best: f = [e[1], best[1], e[2], e[3], 1, e[5], [*q, *posn[best[1]]], e[7], 0]; addE.append(f); addRec['edges'].append(AR[k]); AE.append(f); AR.append(AR[k]); outOf[f[0]].append(len(AE) - 1); into[f[1]].append(len(AE) - 1); joined += 1; print('  joined ahead', D['names'][e[5]] if 0 <= e[5] < len(D['names']) else '-', [round(v) for v in q], '%.1f m' % best[0])
print('one-way gaps joined', joined)
# a new street that meets an old edge in its middle: that edge is cut there (split: [edge, x, z, node])
split = []; onode = {i for e in D['edges'] for i in (e[0], e[1])}; pts = collections.defaultdict(list)
for i, e in enumerate(D['edges']):
    if e[2] <= 5:
        for k in range(2, len(e[6]) - 2, 2): pts[round(e[6][k], 1), round(e[6][k + 1], 1)].append((i, k))
ends_new = collections.Counter(i for e in addE for i in (e[0], e[1])); pos = {v: k for k, v in node.items()}
for i in ends_new:
    q = pos[i]
    if i >= nn or i not in onode:
        for e, k in pts.get(q, ()): split.append([e, k, i])
        if i >= nn and ends_new[i] == 1 and q not in pts: # it ends on the old street's line where that has no point: one goes in there (the 1)
            for e, E in enumerate(D['edges']):
                if E[2] > 5: continue
                p = E[6]; hit = None
                for k in range(0, len(p) - 3, 2):
                    dx, dz = p[k + 2] - p[k], p[k + 3] - p[k + 1]; l2 = dx * dx + dz * dz or 1e-9; u = ((q[0] - p[k]) * dx + (q[1] - p[k + 1]) * dz) / l2
                    if 0 < u < 1 and math.hypot(p[k] + dx * u - q[0], p[k + 1] + dz * u - q[1]) < 0.5 and min(u, 1 - u) * math.sqrt(l2) > 1: hit = k + 2
                if hit: split.append([e, hit, i, 1]); break

# ---- signs, signals, crossings
onway = collections.defaultdict(list) # node position -> (way, index)
for wid, w in WAYS.items():
    for k, q in enumerate(w['p']): onway[R1(q)].append((wid, k))
deg = collections.Counter()
for wid, w in WAYS.items():
    for k, q in enumerate(w['p']): deg[R1(q)] += 1 if k in (0, len(w['p']) - 1) else 2
def head(wid, k, sg): # the way travel runs at point k of a way, sg along or against it
    p = WAYS[wid]['p']; a, b = (max(0, k - 1), k) if sg > 0 and k else (k, k + 1) if sg > 0 else (k + 1, k) if k + 1 < len(p) else (k, k - 1)
    dx, dz = p[b][0] - p[a][0], p[b][1] - p[a][1]; return round(math.atan2(dx, dz), 3)
def toward(wid, k): # no direction given: towards the nearer junction
    p = WAYS[wid]['p']; best = None
    for sg in (1, -1):
        d, i = 0, k
        while 0 <= i + sg < len(p):
            d += math.hypot(p[i + sg][0] - p[i][0], p[i + sg][1] - p[i][1]); i += sg
            if deg[R1(p[i])] >= 3: break
        else: d += 500
        if best is None or d < best[0]: best = (d, sg)
    return best[1]
out = {k: [] for k in ('stops', 'yields', 'signals', 'meters', 'crossings', 'bumps', 'speeds')}
for e in EL:
    if e['type'] != 'node' or not e.get('tags'): continue
    q = P(e)
    if not inbox(q): continue
    t = e['tags']; h = t.get('highway'); x, z = R1(q); W = onway.get((x, z), [])
    if h in ('stop', 'give_way'):
        for wid, k in W[:1] if len(W) == 1 else W:
            wt = WAYS[wid]['tags']; d = t.get('direction'); sgs = (1,) if oneway(wt) and wt.get('oneway') != '-1' else {'forward': (1,), 'backward': (-1,), 'both': (1, -1)}.get(d) or (toward(wid, k),)
            if len(W) > 1 and ((k == 0 and 1 in sgs and len(sgs) == 1) or (k == len(WAYS[wid]['p']) - 1 and -1 in sgs and len(sgs) == 1)): sgs = tuple(-g for g in sgs) if d is None else () # travel must come in to the junction
            for sg in sgs: out['stops' if h == 'stop' else 'yields'].append([x, z, head(wid, k, sg), 1 if t.get('stop') == 'all' else 0])
    elif h == 'traffic_signals': out['meters' if t.get('traffic_signals') == 'ramp_meter' else 'signals'].append([x, z])
    elif h == 'crossing' and W:
        m = t.get('crossing:markings'); c = t.get('crossing')
        if c in ('unmarked', 'no') or m == 'no': continue
        wid, k = W[0]; a = head(wid, k, 1); out['crossings'].append([x, z, round(math.atan2(math.cos(a), math.sin(a)), 3), 2 if c == 'traffic_signals' else 1 if m in ('zebra', 'ladder', 'zebra:bicolour', 'ladder:skewed') or t.get('crossing_ref') == 'zebra' else 0])
    elif t.get('traffic_calming') in ('bump', 'hump', 'table') and W: wid, k = W[0]; a = head(wid, k, 1); out['bumps'].append([x, z, round(math.atan2(math.cos(a), math.sin(a)), 3), 1 if t['traffic_calming'] != 'bump' else 0])
    if t.get('traffic_sign', '').startswith('maxspeed') and num(t.get('maxspeed')):
        if W: wid, k = W[0]; sg = -1 if 'backward' in (t.get('traffic_sign:direction'), t.get('direction')) else 1; out['speeds'].append([x, z, head(wid, k, sg), num(t['maxspeed'])])
        else: # it stands beside its road: on the right of the traffic it speaks to
            best = None
            for i in range(int((x - 18) // C), int((x + 18) // C) + 1):
                for j in range(int((z - 18) // C), int((z + 18) // C) + 1):
                    for ax, az, bx, bz, wid in grid.get((i, j), ()):
                        sx, sz = bx - ax, bz - az; l2 = sx * sx + sz * sz
                        if not l2: continue
                        u = max(0, min(1, ((x - ax) * sx + (z - az) * sz) / l2)); d = math.hypot(ax + sx * u - x, az + sz * u - z)
                        if d < 18 and (best is None or d < best[0]): best = (d, sx, sz, 1 if (x - ax) * -sz + (z - az) * sx > 0 else -1, wid)
            if best: sg = 1 if oneway(WAYS[best[4]]['tags']) else best[3]; out['speeds'].append([x, z, round(math.atan2(best[1] * sg, best[2] * sg), 3), num(t['maxspeed'])])

# ---- turns that aren't allowed
nE = len(D['edges']); allE = [(e[0], e[1], e[4], w) for e, (_, w) in zip(D['edges'], edges)]
allE += [(e[0], e[1], e[4], None) for e in addE]
at = collections.defaultdict(list)
for i, e in enumerate(allE): at[e[0]].append(i); at[e[1]].append(i)
geo = [e[6] for e in D['edges']] + [e[6] for e in addE]
def leaves(p, q, back=9): # which way a line runs from its end at q
    if math.hypot(p[0][0] - q[0], p[0][1] - q[1]) > math.hypot(p[-1][0] - q[0], p[-1][1] - q[1]): p = p[::-1]
    k = 1
    while k < len(p) - 1 and math.hypot(p[k][0] - p[0][0], p[k][1] - p[0][1]) < back: k += 1
    dx, dz = p[k][0] - p[0][0], p[k][1] - p[0][1]; l = math.hypot(dx, dz) or 1; return dx / l, dz / l
def legs_of(n, ref, q): # the edges at node n that are way ref: by its number, else (a street added here, or one the map has cut elsewhere) by the way it leaves the junction
    g = [i for i in at[n] if allE[i][3] == ref]
    if g or ref not in WAYS: return g
    w = WAYS[ref]['p']; k = min(range(len(w)), key=lambda k: math.hypot(w[k][0] - q[0], w[k][1] - q[1])); best = None
    if math.hypot(w[k][0] - q[0], w[k][1] - q[1]) > 1: return []
    for part in (w[k:], w[:k + 1][::-1]):
        if len(part) < 2: continue
        a = leaves(part, q)
        for i in at[n]:
            e = geo[i]; b = leaves([(e[j], e[j + 1]) for j in range(0, len(e), 2)], q); d = a[0] * b[0] + a[1] * b[1]
            if d > 0.94 and (best is None or d > best[0]): best = (d, i)
    return [best[1]] if best else []
bans = []; miss = 0; other = collections.Counter(); KIND = {'no_u_turn': 'U', 'no_left_turn': 'L', 'no_right_turn': 'R', 'no_straight_on': 'S'}
for e in EL:
    if e['type'] != 'relation' or e.get('tags', {}).get('type') != 'restriction': continue
    rs = e['tags'].get('restriction', ''); m = {q['role']: q for q in e['members']}
    if not {'from', 'via', 'to'} <= set(m) or m['via']['type'] != 'node': other['goes over a way, not a point'] += 1; continue
    q = R1(P(m['via'])); n = node.get(q)
    if n is None: other['its junction is not one here'] += 1; continue
    fr, to = legs_of(n, m['from']['ref'], q), legs_of(n, m['to']['ref'], q)
    if not fr or not to: miss += 1; other['a leg is a drive or path' if not {m['from']['ref'], m['to']['ref']} <= set(WAYS) or any(WAYS[m[r]['ref']]['tags'].get('highway') == 'service' for r in ('from', 'to')) else 'no street here runs that way'] += 1; continue
    for f in fr:
        if rs in KIND: bans += [[f, n, g, KIND[rs]] for g in to]
        elif rs.startswith('only_'): bans += [[f, n, g, 'O'] for g in at[n] if g not in to and g != f]

# ---- how far apart the two sides of a divided road are
seg = collections.defaultdict(list)
print('turn bans not placed:', dict(other))
for i, r in enumerate(D['roads'] + addR):
    rec = (roads[i][0] if i < len(roads) else addRec['roads'][i - len(roads)])
    if r[1] > 5 or rec < 0 or not recs[rec >> 1].get('o'): continue
    p = r[3]
    for k in range(0, len(p) - 3, 2):
        for gx in range(int((min(p[k], p[k + 2]) - 45) // 60), int((max(p[k], p[k + 2]) + 45) // 60) + 1):
            for gz in range(int((min(p[k + 1], p[k + 3]) - 45) // 60), int((max(p[k + 1], p[k + 3]) + 45) // 60) + 1): seg[gx, gz].append((p[k], p[k + 1], p[k + 2], p[k + 3], i, r[0]))
sep = []
for i, r in enumerate(D['roads'] + addR):
    rec = (roads[i][0] if i < len(roads) else addRec['roads'][i - len(roads)]); v = []
    if r[1] <= 5 and r[0] >= 0 and rec >= 0 and recs[rec >> 1].get('o'):
        p = r[3]
        for k in range(0, len(p) - 3, 2):
            dx, dz = p[k + 2] - p[k], p[k + 3] - p[k + 1]; L = math.hypot(dx, dz)
            if L < 1: continue
            m = max(1, int(L / 12)); tx, tz = dx / L, dz / L
            for q in range(m):
                t = (q + .5) / m; x, z = p[k] + dx * t, p[k + 1] + dz * t; b = 40
                for ax, az, bx, bz, j, nj in seg.get((int(x // 60), int(z // 60)), ()):
                    if j == i: continue
                    sx, sz = bx - ax, bz - az; l = math.hypot(sx, sz)
                    if l < 1 or nj != r[0] or (sx * tx + sz * tz) / l > -.97: continue # (the same street, the other way)
                    u = ((x - ax) * sx + (z - az) * sz) / l / l
                    if 0 <= u <= 1: b = min(b, math.hypot(ax + sx * u - x, az + sz * u - z))
                if b < 40: v.append(b)
    v.sort(); sep.append(round(v[len(v) // 10], 1) if len(v) > 1 else 0)
# small streets that run so close beside another road that at their full width they lie on it (Old Community Road beside Community Road; two halves of Twin Peaks Road; two entrances): how wide they may be, by their number on the map
slim = {'123': 8, '6744': 7.3, '7887': 7.3, '9196': 5.6, '9276': 6.5, '9742': 5.6, '9847': 6.5}
doc = {'src': 'OpenStreetMap contributors, ODbL', 'date': OSM.get('osm3s', {}).get('timestamp_osm_base', '')[:10], 'recs': recs, 'roads': [a for a, _ in roads], 'edges': eroad, 'sep': sep, 'slim': slim, **out, 'bans': bans,
       'fix': {str(i): v for i, n in enumerate(D['names']) for k, v in nameFix.items() if n == k}, 'add': {'names': names, 'nodes': addN, 'roads': addR, 'edges': addE, 'split': split, 'rr': addRec['roads'], 'er': addRec['edges']}}
# Route 67's southbound side: the map tile south of the core takes it up 33 m further on than OpenStreetMap's piece here begins
for P in [r[3] for r in addR] + [e[6] for e in addE]:
    if P[:2] == [7460.9, 2470.7]: P[:0] = [7467.3, 2503.6]
for i in range(0, len(addN), 2):
    if addN[i:i + 2] == [7460.9, 2470.7]: addN[i:i + 2] = [7467.3, 2503.6]
f = os.path.join(ROOT, 'data', 'roads.json'); json.dump(doc, open(f, 'w', newline='\n'), separators=(',', ':'), ensure_ascii=False)
km = lambda L: round(sum(math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) for p in L for k in range(0, len(p) - 3, 2)) / 1000, 1)
print('edges with no road', sum(1 for e, a in zip(D['edges'], eroad) if a < 0 and e[2] <= 5)); print('records', len(recs), 'roads tagged', sum(a >= 0 for a, _ in roads), 'edges', sum(a >= 0 for a, _ in edges), 'guessed lanes on', sum(1 for a, _ in roads if a >= 0 and recs[a >> 1].get('g')))
print({k: len(v) for k, v in out.items()}, 'bans', len(bans), 'unplaced', miss, 'new streets', len(addR), km([r[3] for r in addR]), 'km, edges', len(addE), 'nodes', len(addN) // 2, 'splits', len(split))
print('size', os.path.getsize(f))
