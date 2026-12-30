"""What stands in the terminals (terminals.py calls this): seats, desks, counters, security lanes, shelves, tables, washrooms, belts, boards. Everything has a footprint, keeps off whatever stood there first and off the ways people take.
An item is [type, x, z, turn, more...]; its front looks along (sin turn, cos turn). SIZE has every type's width, depth and height: inside.js draws it to that size, and that size is what stops you."""
import json, math, os, fill
import numpy as np, shapely
import re
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union as U
# what each shop has on its shelves (src/world/towns/airport/goods.js CAT): 0 snacks and drinks, 1 books, 2 clothes, 3 electronics, 4 gifts, 5 glasses, 6 cards
KIND = {'Harbor News': (1, 0, 1), 'Sandpiper Books': (1,), 'Tide & Thread': (2,), 'Longshore Market': (0,), 'Voltage': (3,), 'Cove Optics': (5,), 'Bluff & Bay': (2, 5, 4), 'Kelp Forest Gifts': (4, 4, 2), 'Mission Paper Co.': (6, 6, 1), 'Surfline Supply': (2, 2, 5), 'Old Mesa Market': (0,), 'Lantern Bay': (4, 6), 'Palomar Goods': (2, 4), 'Gull & Anchor': (2, 4, 0), 'Harbor Goods': (0, 4, 0)}
SIZE = {'bench': (2.62, .72, .86), 'bench2': (2.62, 1.5, .86), 'desk': (2.5, .85, 1.12), 'counter': (1.8, .8, 1.08), 'kiosk': (.56, .5, 1.5), 'xray': (1.15, 8.6, 1.45), 'scan': (1.9, 1.2, 2.3), 'podium': (.75, .6, 1.12), 'shelf': (1.22, .46, 2.1), 'gond': (1.3, .92, 1.35), 'rack': (1.25, .62, 1.4), 'till': (1.7, .72, 1.02), 'fcount': (1.3, .82, 1.12), 'fback': (1.3, .62, 2.5), 'table': (.8, 1.9, .75), 'table4': (1.9, 1.9, .75), 'high': (.7, 1.5, 1.05), 'stall': (1.0, 1.62, 2.05), 'sink': (.86, .56, .88), 'urinal': (.8, .4, 1.25),
        'belt': (13.0, 4.6, .95), 'plant': (1.7, .66, 1.9), 'pot': (.7, .7, 2.1), 'bin': (.95, .46, 1.15), 'col': (.84, .84, 9), 'armchair': (.86, .84, .98), 'vend': (.98, .84, 1.92), 'atm': (.62, .62, 1.55), 'charge': (2.4, .8, 1.06), 'fountain': (1.0, .42, 1.1), 'info': (2.6, 1.0, 1.1), 'tree': (2.6, 2.6, 5.0), 'stand': (2.6, 1.7, 2.6), 'carts': (.8, 3.6, 1.35), 'cart': (.62, 1.08, 1.05), 'clean': (1.6, .6, 1.5), 'wet': (.34, .36, .67), 'boxes': (.9, .76, 1.6), 'wheel': (.72, 1.95, .95), 'pram': (.52, .95, 1.0), 'works': (2.4, 2.4, 2.4)}
RUN_THROUGH = {'scan'}                                               # you walk through it: only its two sides stop you
LANDSIDE = {61, 14724873, 14724574, 900, 1106486666, 71}
def main(M, DRAW, ONLY=('t1', 't2')):
    for k, v in fill.sizes(M.ROOT).items(): SIZE[k] = (*SIZE[k][:3], *v[3:]) if k in SIZE else tuple(v)      # (what was measured first keeps its footprint)
    P, UV, UX, UZ, R, parts, lines, OPEN, KH, HIGH, LV = M.P, M.UV, M.UX, M.UZ, M.R, M.parts, M.lines, M.OPEN, M.KH, M.HIGH, M.LV; J = M.levels(); OUTJ = {}; rng = np.random.default_rng(12); GN = {n['t']['ref']: n['p'] for n in M.N if n['t'].get('aeroway') == 'gate' and n['t'].get('ref')}
    def rect(x, z, a, w, d): s, c = math.sin(a), math.cos(a); return Polygon([(x + lx * c + lz * s, z - lx * s + lz * c) for lx, lz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    for T in ONLY:
        F = [dict(zip(('reg', 'walls', 'BI'), M.level(T, L, sp, None, None))) for L, sp in J[T]]; walk = [U([r[1] for r in f['reg']]) for f in F]
        roomy = [U([r[1] for r in f['reg'] if r[0] in ('hall', 'bag')]).buffer(.05).buffer(-.05) for f in F]; S, HO, FE = M.fit_stairs(T, roomy[0], U([r[1] for r in F[1]['reg'] if r[0] in ('hall', 'gate', 'dine')]).buffer(.05).buffer(-.05)); LI = M.fit_lifts(T, roomy[0], U([r[1] for r in F[1]['reg'] if r[0] in ('hall', 'gate')]).buffer(.05).buffer(-.05), [f for f in FE]); print(T, 'stairs', len(S), 'elevators', len(LI)); res = {'levels': [], 'stairs': [{**s, 'a': [round(v, 2) for v in s['a']], 'b': [round(v, 2) for v in s['b']]} for s in S], 'lifts': [[round(c[0], 2), round(c[1], 2), round(a, 4)] for c, a, _, _ in LI]}; OUTJ[T] = res; shops, foods, airs = list(M.SHOP), list(M.FOOD), list(M.AIR)
        for L, f in enumerate(F):
            reg, walls, BI = f['reg'], f['walls'], f['BI']; occ = []; keep = list(FE) + [g for *_, g in LI]; items, segs, doors, hang = [], [], [], []; hollow = U([s.buffer(.05) for *_, s, _ in LI] + (HO if L else [])); edge = BI.boundary
            def put(t, x, z, a, *more, room=None, pad=.0, force=False):
                w, d, h = SIZE[t][:3]; hung = len(SIZE[t]) > 4 and SIZE[t][4] == 1; g = rect(x + math.sin(a) * d / 2, z + math.cos(a) * d / 2, a, w, d) if hung else rect(x, z, a, w, d); G = g.buffer(pad, join_style='mitre') if pad else g
                if not force and (room is not None and not room.covers(g) or any(G.intersects(o) for o in occ) or any(g.intersects(k) for k in keep)): return False
                occ.append(g); items.append([t, round(x, 2), round(z, 2), round(a, 4), *more]); return True
            H = [HIGH.get(r[2], KH[r[0]]) for r in reg]; nm = []
            for r in reg: nm.append(M.name(shops) if r[0] == 'shop' else M.name(foods) if r[0] == 'food' else 'Sky Lounge' if r[0] == 'lounge' else r[3].replace('Gates ', '').replace('Gate ', '') if r[0] == 'gate' else '')
            nb = {}
            for a, b, l, r in walls:
                d = math.hypot(b[0] - a[0], b[1] - a[1]); nb.setdefault(l, {}).setdefault(r, []).append((d, a, b)); 
                if r >= 0: nb.setdefault(r, {}).setdefault(l, []).append((d, b, a))
            # which way each enclosed space opens: to the hall it has the longest edge with
            front = {}
            for i, r in enumerate(reg):
                if r[0] in OPEN | {'terrace'}: continue
                c = {j: sum(e[0] for e in v) for j, v in nb.get(i, {}).items() if j >= 0 and reg[j][0] in ('hall', 'dine', 'wait', 'gate')}; h = {j: v for j, v in c.items() if reg[j][0] != 'gate' and v > 1.6}; c = h or c
                if c: front[i] = max(c, key=c.get)
            # ---- doors to the outside
            curb = []
            if L == 0: curb = [P(u, 368) for u in ((965.3, 1037.7, 1068, 1105, 1160.8, 1185.3))] if T == 't1' else [n['p'] for n in M.N if n['t'].get('entrance') == 'main' and '0' in (n['t'].get('level') or '').split(';') and -15945 < n['p'][0] < -15100]
            else: curb = [P(966, 368), P(1160.8, 368)] if T == 't1' else [(-15787.9, 25254.9), (-15527.0, 25253.8)]
            gates = [(k, p) for k, p in GN.items() if (len(k) == 3) == (T == 't1')] if L else []
            def split(w):                                                          # a straight wall that is the building's front for a part of its length only
                l = LineString(w[:2]); near = l.intersection(edge.buffer(.2)); out = []
                if w[3] >= 0 or near.is_empty or near.length > l.length - .5: return [w]
                for q in parts_of(near) + parts_of(l.difference(edge.buffer(.2))):
                    u, v = sorted((l.project(Point(q.coords[0])), l.project(Point(q.coords[-1])))); v - u > .05 and out.append([tuple(l.interpolate(u).coords[0]), tuple(l.interpolate(v).coords[0]), *w[2:]])
                return out
            parts_of = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'LineString' and not q.is_empty]; walls = [p for w in walls for p in split(w)]
            FW = [w for w in walls if w[3] < 0 and edge.distance(Point((w[0][0] + w[1][0]) / 2, (w[0][1] + w[1][1]) / 2)) < .2]
            def on_front(p, w, near):
                best = None
                for q in FW:
                    a, b = q[0], q[1]; D = math.hypot(b[0] - a[0], b[1] - a[1])
                    if D < w + .3: continue
                    s = max(w / 2 + .12, min(D - w / 2 - .12, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / D)); x, z = a[0] + (b[0] - a[0]) * s / D, a[1] + (b[1] - a[1]) * s / D; e = math.hypot(x - p[0], z - p[1])
                    if e < near and (best is None or e < best[0]): n = (-(b[1] - a[1]) / D, (b[0] - a[0]) / D); best = (e, x, z, n, q, s)
                return best
            for p in curb:
                b = on_front(p, 3.4, 9)
                if not b: print(' ', T, L, 'no front for the door at', [round(v) for v in p]); continue
                _, x, z, n, q, s = b; doors.append({'k': 'curb', 'p': [round(x, 2), round(z, 2)], 'n': [round(v, 4) for v in n], 'w': 3.4}); keep.append(LineString([(x, z), (x + n[0] * 6, z + n[1] * 6)]).buffer(2.0)); q.append((s - 1.7, s + 1.7)) 
            GD = {}
            for k, p in gates:
                b = on_front(p, 1.9, 16)
                if not b: print(' ', T, L, 'no front for gate', k); continue
                _, x, z, n, q, s = b; GD[k] = (x, z, n); doors.append({'k': 'gate', 'id': k, 'p': [round(x, 2), round(z, 2)], 'n': [round(v, 4) for v in n], 'w': 1.9}); keep.append(LineString([(x, z), (x + n[0] * 9, z + n[1] * 9)]).buffer(1.25)); q.append((s - .95, s + .95))
            # ---- every wall: what it is made of, what goes through it
            for q in walls:
                a, b, l, r = q[:4]; D = math.hypot(b[0] - a[0], b[1] - a[1]); K = reg[l][0]; k = '';  cut = [[round(max(0, u), 2), round(min(D, v), 2)] for u, v in q[4:]]; h0, h1 = 0, H[l]
                if r < 0: k = 'P' if K == 'terrace' else 'F' if q in FW else 'W'
                else:
                    K2 = reg[r][0]; o1, o2 = K in OPEN, K2 in OPEN; h1 = max(H[l], H[r])
                    if 'terrace' in (K, K2): k = 'T' if {K, K2} & {'dine'} else 'W2'
                    elif o1 and o2: k = 'H' if abs(H[l] - H[r]) > .05 else ''; h0 = min(H[l], H[r])
                    else:
                        i, j = (l, r) if not o1 and front.get(l) == r else (r, l) if not o2 and front.get(r) == l else (None, None)
                        if i is None: k = 'W2'
                        elif reg[i][0] in ('shop', 'food'): k = 'S' if D > .5 else 'W2'
                        else: k = 'W2'
                if k: q.append(None); segs.append({'k': k, 'a': [round(v, 2) for v in a], 'b': [round(v, 2) for v in b], 'h': [round(h0, 2), round(h1, 2)], 'l': l, 'r': r, **({'c': cut} if cut else {})})
            for i, j in front.items():                                        # washrooms and the lounge: doorways in the longest piece of wall
                if reg[i][0] not in ('wc', 'lounge'): continue
                w = max((s for s in segs if {s['l'], s['r']} == {i, j}), key=lambda s: math.hypot(s['b'][0] - s['a'][0], s['b'][1] - s['a'][1])); a, b = w['a'], w['b']; D = math.hypot(b[0] - a[0], b[1] - a[1]); n = 2 if reg[i][0] == 'wc' and D > 6.4 else 1; w['c'] = [[round(D * f - .65, 2), round(D * f + .65, 2)] for f in ((.22, .78) if n == 2 else (.5,))]; w['door'] = reg[i][0]; t = ((b[0] - a[0]) / D, (b[1] - a[1]) / D)
                for u, v in w['c']: m = (u + v) / 2; x, z = a[0] + t[0] * m, a[1] + t[1] * m; keep.append(LineString([(x - t[1] * 2.6, z + t[0] * 2.6), (x + t[1] * 2.6, z - t[0] * 2.6)]).buffer(.75))
                if reg[i][0] == 'wc': hang.append(['wcsign', round(a[0] + t[0] * D / 2, 2), round(a[1] + t[1] * D / 2, 2), round(math.atan2(-t[1], t[0]) if w['l'] == i else math.atan2(t[1], -t[0]), 4), 2.9])
            for s in segs:                                                    # a glass front to the terrace, two ways through
                if s['k'] == 'T':
                    D = math.hypot(s['b'][0] - s['a'][0], s['b'][1] - s['a'][1])
                    if D > 30: s['c'] = [[round(D * f - 1.2, 2), round(D * f + 1.2, 2)] for f in (.2, .5, .8)]; t = [(s['b'][i] - s['a'][i]) / D for i in (0, 1)]; [keep.append(LineString([(s['a'][0] + t[0] * D * f - t[1] * 3, s['a'][1] + t[1] * D * f + t[0] * 3), (s['a'][0] + t[0] * D * f + t[1] * 3, s['a'][1] + t[1] * D * f - t[0] * 3)]).buffer(1.3)) for f in (.2, .5, .8)]
            room = [r[1].difference(hollow) for r in reg]
            # ---- columns: along the edge between gates and concourse, and across wide halls
            for i, r in enumerate(reg):
                if r[0] not in ('gate', 'wait'): continue
                for j, v in nb.get(i, {}).items():
                    if j < 0 or reg[j][0] != 'hall': continue
                    for d, a, b in v:
                        n = max(1, round(d / 9.4))
                        if d < 3: continue
                        for q in range(n): s = (q + .5) / n; t = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); put('col', a[0] + (b[0] - a[0]) * s - t[1] * .62, a[1] + (b[1] - a[1]) * s + t[0] * .62, math.atan2(-t[1], t[0]), round(H[i], 2), room=r[1])
            ang = math.atan2(-UZ, UX) if T == 't1' else 0
            for i, r in enumerate(reg):
                if r[0] not in ('hall', 'bag', 'dine'): continue
                c = r[1].buffer(-3.2); g = 11.0; ca, sa = math.cos(ang), math.sin(ang); b = r[1].bounds; cx, cz = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; nn = int(max(b[2] - b[0], b[3] - b[1]) / g) + 2
                if c.is_empty: continue
                for p in range(-nn, nn + 1):
                    for q in range(-nn, nn + 1): x, z = cx + (p * ca + q * sa) * g, cz + (-p * sa + q * ca) * g; c.contains(Point(x, z)) and put('col', x, z, ang, round(H[i], 2), room=r[1], pad=.4)
            # ---- gates
            for i, r in enumerate(reg):
                if r[0] != 'gate': continue
                g = room[i]; ids = [k for k, (x, z, n) in GD.items() if r[1].buffer(.4).contains(Point(x + n[0] * .5, z + n[1] * .5))]
                for k in ids:
                    x, z, n = GD[k]; t = (n[1], -n[0]); a = math.atan2(n[0], n[1])
                    for off, back in ((3.0, 2.4), (-3.0, 2.4), (3.6, 4), (-3.6, 4), (3.0, 1.5), (-3.0, 1.5), (2.8, 6), (-2.8, 6), (4.6, 3), (-4.6, 3)):
                        px, pz = x + n[0] * back + t[0] * off, z + n[1] * back + t[1] * off
                        if g.covers(rect(px - n[0] * .8, pz - n[1] * .8, a, 2.5, 1.2)) and put('desk', px, pz, a, k, room=g): keep.append(rect(px - n[0] * .95, pz - n[1] * .95, a, 2.4, 1.1)); keep.append(rect(px + n[0] * 1.3, pz + n[1] * 1.3, a, 2.4, 1.7)); hang.append(['gate', round(px, 2), round(pz, 2), round(a, 4), k]); break
                    else: hang.append(['gate', round(x + n[0] * 1.5, 2), round(z + n[1] * 1.5, 2), round(a, 4), k]); print('   no room for the desk of gate', k)
                    keep.append(LineString([(x, z), (x + n[0] * 26, z + n[1] * 26)]).buffer(1.05).intersection(r[1]))
                n = GD[ids[0]][2] if ids else (0, 1); a = math.atan2(n[0], n[1]); t = (n[1], -n[0]); o = GD[ids[0]][:2] if ids else (r[1].centroid.x, r[1].centroid.y); inner = g.buffer(-.55, join_style='mitre')
                for v in np.arange(3.6, 40, 3.15):
                    for q in range(-14, 15):
                        u = q * 2.72 + (.9 * (q // 3)); x, z = o[0] + n[0] * v + t[0] * u, o[1] + n[1] * v + t[1] * u
                        if inner.covers(rect(x, z, a, 2.62, 1.5)): put('bench2', x, z, a, int(rng.integers(0, 3)), room=inner, pad=.02) or put('bench', x, z - 0, a, 0, room=inner, pad=.3)
                for d, p, q in [e for j, v in nb.get(i, {}).items() if j < 0 or reg[j][0] not in OPEN for e in v]:
                    if d > 3.2: t2 = ((q[0] - p[0]) / d, (q[1] - p[1]) / d); [put(k2, p[0] + t2[0] * s - t2[1] * dd, p[1] + t2[1] * s + t2[0] * dd, math.atan2(-t2[1], t2[0]), room=g, pad=.05) for k2, s, dd in (('bin', 1.0, .32), ('charge', d - 1.7, .55))]
            # ---- waiting places, and what stands about in wide halls
            for i, r in enumerate(reg):
                if r[0] == 'wait':
                    g = room[i].buffer(-.6); b = g.bounds
                    for x in np.arange(b[0] + 1, b[2], 2.6):
                        for z in np.arange(b[1] + 1, b[3], 2.5): put('armchair', x, z, float(rng.integers(0, 4)) * math.pi / 2, int(rng.integers(0, 3)), room=g, pad=.35)
                if r[0] in ('hall', 'dine') and i not in ():
                    c = room[i].buffer(-6.2 if L else -4.4); b = r[1].bounds
                    for q in parts(c):
                        for k in range(int(q.area / 34)):
                            p = shapely.points(rng.uniform(q.bounds[0], q.bounds[2]), rng.uniform(q.bounds[1], q.bounds[3]))
                            if not q.contains(p): continue
                            x, z = p.x, p.y; h = rng.random(); a = ang + float(rng.integers(0, 4)) * math.pi / 2; near = r[2] in LANDSIDE
                            if near and h < .45: [put('kiosk', x + math.cos(ang) * e - math.sin(ang) * 0, z - math.sin(ang) * e, a, room=room[i], pad=.12) for e in (-1.6, -.8, 0, .8, 1.6)]
                            elif h < .6: put('tree', x, z, a, room=room[i], pad=1.5)
                            elif h < .85: [put('armchair', x + math.cos(t) * 1.55, z + math.sin(t) * 1.55, math.atan2(-math.cos(t), -math.sin(t)), int(rng.integers(0, 3)), room=room[i], pad=.05) for t in np.arange(0, 6.2, math.pi / 2) + float(rng.random())]
                            else: put('info', x, z, a, room=room[i], pad=1.5)
            # ---- check-in: counters along the front of each airline's strip, belts and its name behind
            for i, r in enumerate(reg):
                if r[0] != 'ticket': continue
                e = [q for j, v in nb.get(i, {}).items() if j >= 0 and reg[j][0] == 'hall' for q in v]; air = airs[0]; airs.append(airs.pop(0)); 
                if not e: continue
                d, p, q = max(e); t = ((q[0] - p[0]) / d, (q[1] - p[1]) / d); n = (t[1], -t[0]); n = n if room[i].distance(Point((p[0] + q[0]) / 2 + n[0], (p[1] + q[1]) / 2 + n[1])) > .3 else (-n[0], -n[1]); a = math.atan2(n[0], n[1]); m = int((d - .5) / 1.8); hang.append(['air', round((p[0] + q[0]) / 2 - n[0] * 4, 2), round((p[1] + q[1]) / 2 - n[1] * 4, 2), round(a, 4), air, round(min(d - .6, 9), 1)])
                for k in range(m): s = d / 2 + (k - (m - 1) / 2) * 1.8; put('counter', p[0] + t[0] * s - n[0] * .5, p[1] + t[1] * s - n[1] * .5, a, M.AIR.index(air), k % 2)
                L2 = m * 1.8; segs.append({'k': 'B', 'a': [round(p[0] + t[0] * (d / 2 - L2 / 2) - n[0] * 3.6, 2), round(p[1] + t[1] * (d / 2 - L2 / 2) - n[1] * 3.6, 2)], 'b': [round(p[0] + t[0] * (d / 2 + L2 / 2) - n[0] * 3.6, 2), round(p[1] + t[1] * (d / 2 + L2 / 2) - n[1] * 3.6, 2)], 'h': [0, .5], 'l': i, 'r': i})
                for s0 in (d / 2 - L2 / 2, d / 2 + L2 / 2):                            # and a rail that leads the queue, off the middle
                    x, z = p[0] + t[0] * s0 + n[0] * 1.6, p[1] + t[1] * s0 + n[1] * 1.6; g = LineString([(x, z), (x + n[0] * 3.4, z + n[1] * 3.4)]).buffer(.05)
                    if not any(g.intersects(o) for o in occ + keep): occ.append(g); segs.append({'k': 'Q', 'a': [round(x, 2), round(z, 2)], 'b': [round(x + n[0] * 3.4, 2), round(z + n[1] * 3.4, 2)], 'h': [0, .95], 'l': i, 'r': i})
            # ---- security: machines side by side across the hall, a scanner you walk through beside each, glass between
            for i, r in enumerate(reg):
                if r[0] != 'tsa': continue
                e = {j: v for j, v in nb.get(i, {}).items() if j >= 0 and reg[j][0] == 'hall'}; mid = lambda js: np.mean([[(q[1][k] + q[2][k]) / 2 for k in (0, 1)] for j in js for q in e[j] if q[0] > 1], axis=0); a_, b_ = [j for j in e if reg[j][2] in LANDSIDE], [j for j in e if reg[j][2] not in LANDSIDE]
                if not a_ or not b_: print('   security: which way?', i, [reg[j][2] for j in e]); continue
                a0, b0 = mid(a_), mid(b_); d = np.array([UZ, -UX]) if T == 't1' else (b0 - a0) / np.hypot(*(b0 - a0)); n = np.array([-d[1], d[0]]); c = np.array([r[1].centroid.x, r[1].centroid.y]) + d * (4 if T == 't1' else 0); ch = max(lines(LineString([c - n * 80, c + n * 80]).intersection(r[1])), key=lambda q: q.length); p, q = map(np.array, (ch.coords[0], ch.coords[-1])); W_ = float(np.hypot(*(q - p))); t = (q - p) / W_; m = int((W_ - .6) / 3.9); m = max(1, m); pit = W_ / m; a = math.atan2(d[0], d[1])
                glass = lambda s0, s1: segs.append({'k': 'G', 'a': [round(float(v), 2) for v in p + t * s0], 'b': [round(float(v), 2) for v in p + t * s1], 'h': [0, 2.2], 'l': i, 'r': i})
                for k in range(m):
                    s = k * pit; x = p + t * (s + .75); put('xray', *map(float, x), a, k + 1, force=True); y = p + t * (s + .75 + .6 + 1.0); put('scan', *map(float, y), a, force=True); glass(s, s + .17) if .17 > .1 else 0; glass(s + 3.35, s + pit); w = y - d * 1.5; keep.append(LineString([w - d * 5, y + d * 6.5]).buffer(.5))
                    if k % 2 == 0: z = p + t * (s + 2.1) - d * 6.4; put('podium', float(z[0] + t[0] * .9), float(z[1] + t[1] * .9), a + math.pi, room=r[1])
                # the ropes before it: in halves, five deep where there is room, open at one end and then the other, so that you wind through or pass between the halves
                for h_ in (.25, .75):
                    for deep, Lb in ((6, 13), (6, 9), (5, 11), (5, 7), (4, 9), (4, 6), (3, 6)):
                        Lb = min(Lb, W_ / 2 - 3.4); G_ = 1.5; o = p + t * (W_ * h_) - d * 8.6; e_ = o - d * (deep - 1) * G_; B_ = LineString([o - t * (Lb / 2 + .4), o + t * (Lb / 2 + .4)]).buffer(.01).union(LineString([e_ - t * (Lb / 2 + .4), e_ + t * (Lb / 2 + .4)]).buffer(.01)).convex_hull.buffer(1.3)
                        if Lb < 4.5 or not U([r[1]] + [reg[j][1] for j in a_]).buffer(.05).covers(B_) or any(B_.intersects(v) for v in occ): continue
                        for k in range(deep): s0, s1 = (-Lb / 2 + (1.3 if k % 2 else 0), Lb / 2 - (0 if k % 2 else 1.3)); w = o - d * k * G_; f0, f1 = w + t * s0, w + t * s1; segs.append({'k': 'Q', 'a': [round(float(v), 2) for v in f0], 'b': [round(float(v), 2) for v in f1], 'h': [0, .95], 'l': i, 'r': i}); occ.append(LineString([f0, f1]).buffer(.05))
                        items.append(['maze', round(float(o[0]), 2), round(float(o[1]), 2), round(a, 4), [deep, round(Lb, 2), G_]]); print('   ropes', deep, round(Lb, 1)); keep.append(B_); break
                hang.append(['tsa', round(float(a0[0] + d[0] * .6), 2), round(float(a0[1] + d[1] * .6), 2), round(a + math.pi, 4)])
            # ---- shops and food
            kind = lambda i: (lambda q: q[int(rng.integers(0, len(q)))])(KIND.get(nm[i], (0, 4)))
            for i, r in enumerate(reg):
                if r[0] not in ('shop', 'food', 'lounge') or i not in front: continue
                g = room[i]; e = nb[i][front[i]]; tot = sum(q[0] for q in e); fr = max(e); d, p, q = fr; t = ((q[0] - p[0]) / d, (q[1] - p[1]) / d); n = (-t[1], t[0]); n = n if g.buffer(.3).contains(Point((p[0] + q[0]) / 2 + n[0] * .8, (p[1] + q[1]) / 2 + n[1] * .8)) else (-n[0], -n[1]); a = math.atan2(-n[0], -n[1]); ax = lambda s, v: (p[0] + t[0] * s + n[0] * v, p[1] + t[1] * s + n[1] * v); b = [((x - p[0]) * t[0] + (z - p[1]) * t[1], (x - p[0]) * n[0] + (z - p[1]) * n[1]) for x, z in r[1].exterior.coords]; s0, s1, dep = min(v[0] for v in b), max(v[0] for v in b), max(v[1] for v in b); keep.append(U([LineString(k[1:]).buffer(1.15) for k in e]).intersection(r[1].buffer(.1)))
                hang.append([r[0], round((p[0] + q[0]) / 2, 2), round((p[1] + q[1]) / 2, 2), round(a, 4), nm[i], round(min(d - .3, 7.5), 1), i % 6])
                if r[0] == 'shop':
                    put('till', *ax(d * .2, 2.5), a + math.pi / 2, i % 6, room=g)
                    for dd, u, v in [w for j, vv in nb[i].items() if j != front[i] for w in vv]:
                        if dd < 1.4: continue
                        k = int((dd - .1) / 1.24); tt = ((v[0] - u[0]) / dd, (v[1] - u[1]) / dd); nn = (-tt[1], tt[0])
                        for y in range(k): s = dd / 2 + (y - (k - 1) / 2) * 1.24; put('shelf', u[0] + tt[0] * s + nn[0] * .27, u[1] + tt[1] * s + nn[1] * .27, math.atan2(nn[0], nn[1]), kind(i), room=g)
                    for v in np.arange(2.9, dep, 2.3):
                        for s in np.arange(s0 + 2, s1 - 1.2, 2.75): kd = kind(i); put('rack' if kd == 2 and rng.random() < .6 else 'gond', *ax(s, v), a, kd, room=g.buffer(-1.0), pad=.05)
                elif r[0] == 'food':
                    big = r[1].area > 125; v = max(2.9, dep - 3.0) if not big else dep * .62; m = int((min(s1 - s0, d + 1) - 1.5) / 1.32); c = (max(s0, -.5) + min(s1, d + .5)) / 2; line = []
                    for k in range(m): s = c + (k - (m - 1) / 2) * 1.32; put('fcount', *ax(s, v), a, i % 6, k, room=g) and line.append(s); put('fback', *ax(s, min(dep - .45, v + 1.95)), a, i % 6, k, room=g)
                    if line: keep.append(LineString([ax(min(line), v - 1.0), ax(max(line), v - 1.0)]).buffer(.5)); keep.append(LineString([ax(min(line), v + .95), ax(max(line), v + .95)]).buffer(.35))
                    if big:
                        for vv in np.arange(1.9, v - 1.9, 2.7):
                            for s in np.arange(s0 + 1.6, s1 - 1, 2.0): put('table', *ax(s, vv), a, int(rng.integers(0, 3)), room=g.buffer(-.4), pad=.3)
                else:
                    for v in np.arange(1.9, dep - .8, 2.5):
                        for s in np.arange(s0 + 1.4, s1 - 1, 2.6): put('armchair' if rng.random() < .75 else 'table', *ax(s, v), a + float(rng.integers(0, 4)) * math.pi / 2, int(rng.integers(0, 3)), room=g.buffer(-.5), pad=.3)
            for i, r in enumerate(reg):                                               # tables where people eat
                if r[0] not in ('dine', 'terrace'): continue
                g = room[i].buffer(-1.2); b = [UV(q) for q in r[1].exterior.coords]; u0, u1, v0, v1 = min(q[0] for q in b), max(q[0] for q in b), min(q[1] for q in b), max(q[1] for q in b); gap = 3.1 if r[0] == 'dine' else 2.9
                for u in np.arange(u0 + 1.6, u1, gap):
                    for v in np.arange(v0 + 1.6, v1, 3.1): h = rng.random(); put('table4' if h < .5 else 'table' if h < .9 or r[0] == 'dine' else 'armchair', *P(u, v), ang + float(rng.integers(0, 2)) * math.pi / 2, int(rng.integers(0, 3)), room=g, pad=.45)
            # ---- washrooms: two rooms, cubicles along the back, basins by the way in
            for i, r in enumerate(reg):
                if r[0] != 'wc' or i not in front: continue
                w = next((s for s in segs if {s['l'], s['r']} == {i, front[i]} and 'door' in s), None)
                if not w: continue
                a_, b_ = np.array(w['a']), np.array(w['b']); D = float(np.hypot(*(b_ - a_))); t = (b_ - a_) / D; n = np.array([-t[1], t[0]]); c = np.array([r[1].centroid.x, r[1].centroid.y]); n = n if np.dot(c - a_, n) > 0 else -n; g = room[i]; mid = a_ + t * D / 2; ch = max(lines(LineString([mid + n * .02, mid + n * 60]).intersection(r[1])), key=lambda q: q.length, default=None); a = math.atan2(-n[0], -n[1])
                if len(w['c']) == 2 and ch is not None: p, q = ch.coords[0], ch.coords[-1]; segs.append({'k': 'W2', 'a': [round(v, 2) for v in p], 'b': [round(v, 2) for v in q], 'h': [0, H[i]], 'l': i, 'r': i}); occ.append(LineString([p, q]).buffer(.09))
                tiled = [(dd, u, v) for j, vv in nb[i].items() if j != front[i] for dd, u, v in vv]
                back = [w2 for w2 in tiled if w2[0] > 1.9 and abs(np.dot((np.array(w2[2]) - np.array(w2[1])) / w2[0], t)) > .8]; side = [w2 for w2 in tiled if w2[0] > 1.9 and w2 not in back]
                for W2, kinds in ((back, ('stall',)), (side, ('stall', 'sink'))):
                    for dd, u, v in W2:
                        tt = ((v[0] - u[0]) / dd, (v[1] - u[1]) / dd); nn = (-tt[1], tt[0]); kd = kinds[0] if W2 is back else ('sink' if dd < 7 else 'stall'); wd = SIZE[kd][0] + .02; k = int((dd - .1) / wd)
                        for y in range(k): s = dd / 2 + (y - (k - 1) / 2) * wd; dp = SIZE[kd][1] / 2 + .02; put(kd, u[0] + tt[0] * s + nn[0] * dp, u[1] + tt[1] * s + nn[1] * dp, math.atan2(nn[0], nn[1]), room=g.buffer(.02), pad=0)
                if len(w['c']) == 2 and ch is not None:
                    dl = ch.length; k = int((dl - 3.4) / .88)
                    for sd in (1, -1):
                        for y in range(k): q = mid + n * (2.2 + y * .88 + .44) + t * sd * .4; put('sink', float(q[0]), float(q[1]), math.atan2(t[0] * sd, t[1] * sd), room=g, pad=.0)
            # ---- a place too odd in shape for all that still has a counter with somebody behind it
            for i, r in enumerate(reg):
                if r[0] not in ('food', 'lounge') or any(it[0] == 'fcount' and r[1].contains(Point(it[1], it[2])) for it in items): continue
                hg = [q for q in hang if q[0] == r[0] and room[i].distance(Point(q[1], q[2])) < 1.5]; a0 = hg[0][3] if hg else 0.; b = r[1].bounds; best = None
                for x in np.arange(b[0], b[2], .4):
                    for z in np.arange(b[1], b[3], .4):
                        for a in (a0, a0 + math.pi / 2, a0 - math.pi / 2, a0 + math.pi):
                            fv = (math.sin(a), math.cos(a)); G = rect(x - fv[0] * .75, z - fv[1] * .75, a, 1.34, 2.5); WF = rect(x + fv[0] * 1.1, z + fv[1] * 1.1, a, 1.34, 1.3)
                            if room[i].covers(G) and r[1].buffer(.1).covers(WF) and not any(G.intersects(o) or WF.intersects(o) for o in occ) and not any(G.intersects(v) for v in keep) and (best is None or room[i].exterior.distance(Point(x, z)) < best[0]): best = (room[i].exterior.distance(Point(x, z)), x, z, a, fv)
                if not best: print('   no room for a counter in', nm[i]); continue
                _, x, z, a, fv = best; put('fcount', x, z, a, i % 6, force=True); put('fback', x - fv[0] * 1.62, z - fv[1] * 1.62, a, i % 6, force=True)
            # ---- baggage belts
            for i, r in enumerate(reg):
                if r[0] != 'bag': continue
                g = room[i]; b = [(UV(q) if T == 't1' else q) for q in r[1].exterior.coords]; u0, u1, v0, v1 = min(q[0] for q in b), max(q[0] for q in b), min(q[1] for q in b), max(q[1] for q in b); m = 7 if T == 't1' else 3
                for k in range(m): 
                    u, v = u0 + (k + .5) * (u1 - u0) / m, (v0 + v1) / 2 - (0 if T == 't1' else 1.2); x, z = P(u, v) if T == 't1' else (u, v); a = ang + (math.pi / 2 if T == 't1' else 0); no = k + 1 + (0 if T == 't1' or u0 < -15700 else 3); keepn = [q for q in occ if q.intersects(rect(x, z, a, 13, 4.6))]
                    for q in keepn: j = occ.index(q); occ.pop(j); items.pop(j) if len(items) > j and abs(items[j][1] - q.centroid.x) < .1 else None
                    put('belt', x, z, a, no, force=True); hang.append(['belt', round(x, 2), round(z, 2), round(a, 4), no])
            # ---- along the halls' blank walls: bins, machines, plants, posters
            for i, r in enumerate(reg):
                if r[0] not in ('hall', 'bag'): continue
                for j, vv in nb.get(i, {}).items():
                    if j >= 0: continue
                    for dd, u, v in vv:
                        if dd < 5: continue
                        tt = ((v[0] - u[0]) / dd, (v[1] - u[1]) / dd); nn = (-tt[1], tt[0]); a = math.atan2(nn[0], nn[1]); fa = edge.distance(Point((u[0] + v[0]) / 2, (u[1] + v[1]) / 2)) < .12
                        for s in np.arange(2.2, dd - 1.6, 6.3):
                            k = ('bin', 'plant', 'bin', 'pot') if fa else ('bin', 'vend', 'plant', 'atm', 'fountain', 'pot'); k = k[int(rng.integers(0, len(k)))]; dp = SIZE[k][1] / 2 + .04; put(k, u[0] + tt[0] * s + nn[0] * dp, u[1] + tt[1] * s + nn[1] * dp, a, room=room[i], pad=.05)
                            if not fa and dd > 8: hang.append(['ad', round(u[0] + tt[0] * (s + 3.1) + nn[0] * .06, 2), round(u[1] + tt[1] * (s + 3.1) + nn[1] * .06, 2), round(a, 4), int(rng.integers(0, 6))])
            for i, r in enumerate(reg):                                               # departure boards where the ways part
                if r[0] != 'hall' or r[1].area < 500: continue
                c = r[1].buffer(-4.4); q = shapely.points([(x, z) for x in np.arange(r[1].bounds[0], r[1].bounds[2], 46) for z in np.arange(r[1].bounds[1], r[1].bounds[3], 40)]); [hang.append(['fids', round(p.x, 2), round(p.y, 2), round(ang + (0 if k % 2 else math.pi / 2), 4), 0]) for k, p in enumerate(shapely.shortest_line(c, q)[...].tolist() if False else [Point(shapely.shortest_line(c, s).coords[0]) for s in q if not c.is_empty and c.distance(s) < 12])]
            # ---- islands down the middle of the wide halls, a walk of three metres and more left on either side: seats with plants between, a stand that sells something, a tree
            for i, r in enumerate(reg):
                if r[0] != 'hall' or r[1].area < 260: continue
                c = room[i].buffer(-4.0); near = r[2] in LANDSIDE; b = r[1].bounds; ca, sa = math.cos(ang), math.sin(ang); cx, cz = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; g_ = 1.7; nn = int(max(b[2] - b[0], b[3] - b[1]) / g_) + 2; no = 0; cols = {id(o) for o, it in zip(occ, items) if it[0] == 'col'} if len(occ) == len(items) else {id(o) for o in occ if o.area < .75 and any(it[0] == 'col' and abs(it[1] - o.centroid.x) < .02 and abs(it[2] - o.centroid.y) < .02 for it in items)}; seen = []
                if c.is_empty: continue
                for p in range(-nn, nn + 1):
                    for q in range(-nn, nn + 1):
                        x, z = cx + (p * ca + q * sa) * g_, cz + (-p * sa + q * ca) * g_
                        if not c.contains(Point(x, z)) or any(math.hypot(x - u, z - v) < 10.4 for u, v in seen): continue
                        kind = ('seats', 'stand', 'seats', 'tree', 'stand', 'seats', 'stand')[no % 7]
                        if kind == 'stand' and (near or L == 0): kind = 'seats'
                        G = rect(x, z, ang, {'seats': 7.4, 'stand': 2.6, 'tree': 2.6}[kind], {'seats': 1.5, 'stand': 4.4, 'tree': 2.6}[kind]); near_ = G.buffer(.32); G = G.buffer(1.5)
                        if not room[i].covers(G) or any((near_ if id(o) in cols else G).intersects(o) for o in occ) or any(G.intersects(k) for k in keep): continue
                        no += 1; seen.append((x, z))
                        if kind == 'seats': [put('bench2', x + ca * e, z - sa * e, ang, 1 + no % 2, room=room[i]) for e in (-2.35, 2.35)]; put('plant', x, z, ang, room=room[i])
                        elif kind == 'stand': put('stand', x, z, ang + (math.pi if no % 4 == 1 else 0), (no // 2) % 6, room=room[i])
                        else: put('tree', x, z, ang, room=room[i])
            lived_in(L, reg, nb, front, edge, room, put, occ, keep, T, hang, H, doors, items, segs, [w for w in json.load(open(f'{M.ROOT}/data/towns/airport/shell.json'))[T]['walls'] if w[0] == L and w[1] == 0])
            # ---- on foot from the doors: every spot 0.4 m from what stops you
            f.update(occ=occ, items=items, segs=segs, doors=doors, hang=hang, room=room, H=H, nm=nm, hollow=hollow, GD=GD)
            fl = []
            for i, r in enumerate(reg):
                g = r[1].difference(hollow); tri = []
                for q in parts(g):
                    for t in shapely.constrained_delaunay_triangles(q.simplify(.01)).geoms:
                        if t.area > 1e-3: c = list(t.exterior.coords)[:3]; s = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]); tri += [v for p in (c if s < 0 else [c[0], c[2], c[1]]) for v in p]
                fl.append({'k': r[0], 'n': nm[i], 'h': H[i], 'id': r[2] if isinstance(r[2], str) else 0, 'f': [round(v * 100) for v in np.array(tri).reshape(-1, 2).__sub__((-15200, 25200)).ravel()]})
            res['levels'].append({'spaces': fl, 'segs': segs, 'items': items, 'hang': hang, 'doors': doors, 'out': [[round(x, 2), round(z, 2)] for x, z in M.OUT[T].exterior.coords[:-1]], 'floor': [[[round(x, 2), round(z, 2)] for x, z in q.buffer(.14, join_style='mitre').simplify(.02).exterior.coords[:-1]] for q in parts(walk[L].difference(hollow))], 'holes': [[[round(x, 2), round(z, 2)] for x, z in h.simplify(.02).coords[:-1]] for q in parts(walk[L].difference(hollow)) for h in q.interiors]})
            print(T, L, 'spaces', len(reg), 'walls', len(segs), 'items', len(items), 'signs', len(hang), 'doors', len(doors))
        for L, w in enumerate(reach(T, F, S, LI, FE, M)): res['levels'][L].update(w)
        if DRAW: draw(T, F, S, LI, HO, DRAW)
        f = f'{M.ROOT}/data/towns/airport/{T}.json'; json.dump({'o': [-15200, 25200], 'lv': LV[T], **res}, open(f, 'w'), separators=(',', ':')); print(f'{T}.json', os.path.getsize(f) // 1024, 'KB')
def lived_in(L, reg, nb, front, edge, room, put, occ, keep, T, hang, H, doors, items, segs, blind):
    """what makes it a place in use: trolleys, a cleaner's cart, wet floors, deliveries, wheelchairs, a ceiling being seen to; and the walls that were bare: pictures, posters, notices, extinguishers"""
    rg = np.random.default_rng(31); got = {}; gate = [d['p'] for d in doors if d['k'] == 'gate']
    def on(p, a, b, w):                                                      # how far along a..b p lies, if it is on it with w / 2 to spare either way
        D = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; t = ((b[0] - a[0]) / D, (b[1] - a[1]) / D); s = (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1]; return s if w / 2 - .05 < s < D - w / 2 + .05 and abs((p[0] - a[0]) * t[1] - (p[1] - a[1]) * t[0]) < .5 else None
    def solid(p, w):                                                         # is there a wall behind it, from the floor up, without a doorway? (glass and open fronts carry nothing)
        for q in segs:
            if q['k'] not in ('W', 'W2', 'F') or q['h'][0] > 1: continue
            s = on(p, q['a'], q['b'], w)
            if s is not None and not any(c[0] < s + w / 2 + .1 and c[1] > s - w / 2 - .1 for c in q.get('c') or []) and (q['k'] != 'F' or any(on(p, b[2:4], b[4:6], w) is not None for b in blind)): return True
        return False
    def near(p, L_, r): return any(math.hypot(p[0] - q[0], p[1] - q[1]) < r for q in L_)
    runs = {i: [(dd, u, v, edge.distance(Point((u[0] + v[0]) / 2, (u[1] + v[1]) / 2)) < .12) for j, vv in nb.get(i, {}).items() if j < 0 or front.get(j) not in (None, i) or reg[j][0] == 'tsa' for dd, u, v in vv if dd > 2.4] for i in range(len(reg))}
    def wall(i, kind, n, pad=.12, *more):                                    # n of a kind with their backs to the walls of space i, wherever there is room
        L_ = [q for q in runs[i] if q[0] > SIZE[kind][0] + .8]; ok = 0
        for _ in range(n * 14):
            if ok >= n or not L_: break
            dd, u, v, _f = L_[int(rg.integers(0, len(L_)))]; w, dp = SIZE[kind][0], SIZE[kind][1] / 2 + .07; s = float(rg.uniform(w / 2 + .3, dd - w / 2 - .3)); t = ((v[0] - u[0]) / dd, (v[1] - u[1]) / dd); m = (-t[1], t[0]); p = (u[0] + t[0] * s + m[0] * dp, u[1] + t[1] * s + m[1] * dp)
            if not near(p, gate, 3.2) and put(kind, *p, math.atan2(*m), *more, room=room[i], pad=pad): ok += 1
        got[kind] = got.get(kind, 0) + ok
    def about(i, kind, n, by, far, *more):                                   # n of a kind left beside something else, turned anyhow
        S = [q for q in items if q[0] in by and room[i].contains(Point(q[1], q[2]))]; ok = 0
        for _ in range(n * 16):
            if ok >= n or not S: break
            q = S[int(rg.integers(0, len(S)))]; a = float(rg.uniform(0, 6.283)); r = max(SIZE[q[0]][:2]) / 2 + float(rg.uniform(*far)); p = (q[1] + math.sin(a) * r, q[2] + math.cos(a) * r)
            if not near(p, gate, 3.2) and put(kind, *p, float(rg.uniform(-3.14, 3.14)), *more, room=room[i], pad=.3): ok += 1
        got[kind] = got.get(kind, 0) + ok
    big = sorted((i for i, r in enumerate(reg) if r[0] == 'hall'), key=lambda i: -reg[i][1].area)
    for i, r in enumerate(reg):
        k, A = r[0], r[1].area; few = lambda every: int(A / every + rg.random())
        if k in ('hall', 'bag', 'ticket'):
            wall(i, 'wheel', few(1500)); wall(i, 'clean', few(1900)); wall(i, 'carts', few(1300) if L == 0 else few(5000)); about(i, 'cart', few(420), ('col', 'bench2', 'belt', 'plant', 'counter', 'bin'), (.35, 1.4), int(rg.integers(0, 3))); about(i, 'wet', few(1100), ('fountain', 'bin', 'vend', 'stand', 'plant'), (.7, 1.6)); wall(i, 'boxes', few(2600), .12, int(rg.integers(0, 3)))
        elif k == 'gate': rg.random() < .6 and about(i, 'pram', 1, ('bench2', 'bench'), (.3, .8), int(rg.integers(0, 3))); rg.random() < .55 and about(i, 'cart', 1, ('bench2', 'col', 'charge'), (.3, 1.0), int(rg.integers(0, 3))); rg.random() < .5 and wall(i, 'wheel', 1)
        elif k in ('shop', 'food', 'dine'): rg.random() < (.45 if k != 'dine' else 1) and wall(i, 'boxes', 1 if k != 'dine' else 2, .1, int(rg.integers(0, 3))); k == 'dine' and about(i, 'wet', 2, ('table', 'table4'), (.6, 1.3))
        elif k == 'wc': rg.random() < .5 and about(i, 'wet', 1, ('sink', 'stall'), (.6, 1.2))
    for i in big[:2]:                                                        # one ladder under an open ceiling
        S = [q for q in items if q[0] == 'col' and room[i].contains(Point(q[1], q[2]))]; rg.shuffle(S)
        for q in S:
            if any(put('works', q[1] + math.sin(a) * 2.3, q[2] + math.cos(a) * 2.3, a, room=room[i], pad=.5) for a in np.arange(0, 6.2, .785)): got['works'] = got.get('works', 0) + 1; break
    fill.fill(rg, L, T, reg, room, items, occ, keep, runs, near, put, near, gate, SIZE, segs, LANDSIDE)
    # the walls: no more than six metres of nothing
    thick = [q for q in segs if q['k'] == 'W2' and any((e := on(((q['a'][0] + q['b'][0]) / 2, (q['a'][1] + q['b'][1]) / 2), b[2:4], b[4:6], 0)) is not None and math.hypot((q['a'][0] + q['b'][0]) / 2 - b[2] - (b[4] - b[2]) * e / math.dist(b[2:4], b[4:6]), (q['a'][1] + q['b'][1]) / 2 - b[3] - (b[5] - b[3]) * e / math.dist(b[2:4], b[4:6])) < .12 for b in blind)]  # (inside.js makes a wall that stands in the facade thicker)
    low = [(q[1], q[2]) for q in items if q[0] in ('bin', 'charge')]; tall = [(q[1], q[2]) for q in items if q[0] in ('shelf', 'carts', 'tree') or (q[0] in SIZE and len(SIZE[q[0]]) > 4 and (SIZE[q[0]][4] == 1 or SIZE[q[0]][2] > 1.05) and q[0] not in ('col', 'desk', 'counter', 'bench2', 'xray', 'crew', 'fback', 'fcount', 'stand'))]; exts = []
    WIDE = {'art': 5.0, 'ad': 2.3, 'pins': 1.6, 'ext': .4, 'case': 1.8}; TALL = tall; WIDE |= {'air': 9, 'shop': 5, 'food': 5, 'lounge': 5, 'wcsign': 1.2}; seen = [(h[1], h[2], h[3], WIDE[h[0]]) for h in hang if h[0] in ('ad', 'wcsign', 'shop', 'food', 'air', 'lounge')]
    for i, r in enumerate(reg):
        if r[0] not in ('hall', 'bag', 'gate', 'wait', 'dine', 'tsa', 'ticket'): continue
        tall = [q for q in TALL if room[i].distance(Point(q)) < .1]
        for dd, u, v, fa in runs[i]:
            t = ((v[0] - u[0]) / dd, (v[1] - u[1]) / dd); m = (-t[1], t[0]); a = math.atan2(*m); s = 1.0 if dd < 4 else float(rg.uniform(1.2, 2.2)); last = None
            def hang_at(s, ks):
                o = .12 if any(on((u[0] + t[0] * s, u[1] + t[1] * s), q['a'], q['b'], .2) is not None for q in thick) else .06; p = (u[0] + t[0] * s + m[0] * o, u[1] + t[1] * s + m[1] * o); left = 2 * min(s, dd - s) - .2
                if near(p, [d['p'] for d in doors], 2.2): return
                ks = [k for k in ks if (k == 'ext' or WIDE[k] < left) and not (k == 'art' and H[i] < 4.4) and not (k == 'ext' and near(p, exts, 17)) and solid(p, WIDE[k]) and not near(p, tall, max(1.25, WIDE[k] / 2 + .65)) and not (k in ('ad', 'ext') and near(p, low, WIDE[k] / 2 + (.75 if k == 'ad' else 1.35))) and not any(math.hypot(p[0] - q[0], p[1] - q[1]) < (WIDE[k] + q[3]) / 2 + .3 for q in seen if math.cos(a - q[2]) > -.5)]  # (what hangs on the back of the same wall is in nobody's way)
                if not ks: return
                w = np.array([{'art': 3, 'ad': 3, 'pins': 1.4, 'ext': 1, 'case': 1.6}[k] for k in ks]); k = ks[int(rg.choice(len(ks), p=w / w.sum()))]
                hang.append([k, round(p[0], 2), round(p[1], 2), round(a, 4), (got.get(k, 0) * 5 + i) % 12]); seen.append((*p, a, WIDE[k])); got[k] = got.get(k, 0) + 1; k == 'ext' and exts.append(p); return k
            for q in np.arange(dd / 2 if dd < 16 else 5.5, dd - 2.6, 14):    # the big picture first, in the middle of a long wall
                if rg.random() < .7: any(hang_at(q + e, ['art']) for e in (0, 1, -1, 2, -2))
            while s < dd - .5:
                k = hang_at(s, [k for k in ('ad', 'pins', 'ext', 'case') if k != last]); last = k or last; s += {'ad': 3.6, 'pins': 3.0, 'ext': 2.2, 'case': 3.4, None: .8}[k]
    for j, h in enumerate([h for h in hang if h[0] == 'ad']): h[4] = j * 5 % 12             # (no poster next to its double)
    print('   lived in', L, got)
def hang_ways(f, ws, wide):
    """signs over the halls: at every spot the gates that lie beyond it, by the ways people walk to them, and where those ways turn next: straight on, left, right. On the back of each the way out."""
    GP = {d['id']: d['p'] for d in f['doors'] if d['k'] == 'gate'}; W = []
    for q, wd in zip(ws, wide):
        e = q[-2:]; k = min(GP, key=lambda g: math.hypot(GP[g][0] - e[0], GP[g][1] - e[1]))
        if math.hypot(GP[k][0] - e[0], GP[k][1] - e[1]) < 5: W.append((k, LineString(list(zip(q[::2], q[1::2])))))
    halls = [r[1] for r in f['reg'] if r[0] == 'hall']; tsa = [r[1] for r in f['reg'] if r[0] == 'tsa']; put = []; SEC = U(tsa) if tsa else None
    old = [(h[1], h[2]) for h in f['hang'] if h[0] in ('gate', 'fids', 'tsa')]; rows = lambda n: ', '.join(n)
    def names(ks):
        ks = sorted(set(ks), key=lambda v: int(re.sub(r'[^0-9]', '', v))); num = [int(re.sub(r'[^0-9]', '', v)) for v in ks]
        return ('Gate ' if len(ks) == 1 else 'Gates ') + (ks[0] if len(ks) == 1 else f'{ks[0]}, {ks[1]}' if len(ks) == 2 else f'{ks[0]} \u2013 {ks[-1]}')
    for k, l in sorted(W, key=lambda w: -w[1].length):
        s = 9.
        while s < l.length - 16:
            p, a, b = l.interpolate(s), l.interpolate(max(0, s - 3)), l.interpolate(s + 3); d = np.array([b.x - a.x, b.y - a.y]); n = np.hypot(*d)
            if n < 5.2 or not any(h.buffer(-2.2).contains(p) for h in halls) or any(math.hypot(p.x - x, p.y - y) < 27 for x, y, *_ in put) or any(math.hypot(p.x - x, p.y - y) < 5.5 for x, y in old): s += 3; continue
            d /= n; side = {'on': [], 'left': [], 'right': []}
            for g, m in W:
                t = m.project(p)
                if m.interpolate(t).distance(p) > 6 or m.length - t < 2: continue
                q0, q1 = m.interpolate(max(0, t - 1.5)), m.interpolate(min(m.length, t + 1.5)); e = np.array([q1.x - q0.x, q1.y - q0.y])
                if e @ d < .3 * np.hypot(*e): continue
                z = m.interpolate(min(m.length, t + 17)); v = np.array([z.x - p.x, z.y - p.y]); fwd, rt = v @ d, v @ np.array([-d[1], d[0]]); an = math.degrees(math.atan2(rt, fwd)); side['on' if abs(an) < 42 else 'right' if an > 0 else 'left'].append(g)
            L_ = [[names(side[w]), ar] for w, ar in (('on', -1.5708), ('left', 3.1416), ('right', 0)) if side[w]]
            if not L_: s += 6; continue
            before = SEC is not None and LineString([(p.x, p.y), l.coords[-1]]).length > 0 and any(l.intersection(r).length > 0 and l.project(l.intersection(r).centroid) > s for r in tsa)
            if before: L_ = [['Security', -1.5708], ['All gates', -1.5708]]
            a_ = math.atan2(-d[0], -d[1]); f['hang'].append(['way', round(p.x, 2), round(p.y, 2), round(a_, 4), L_])
            if not before: f['hang'].append(['way', round(p.x + d[0] * .13, 2), round(p.y + d[1] * .13, 2), round(a_ + math.pi, 4), [['Baggage claim', -1.5708], ['Exit', -1.5708]]])
            put.append((p.x, p.y, L_)); s += 27
    print('   ways signed', len(put), [v[2] for v in put][:6])
def reach(T, F, S, LI, FE, M, k=.2):
    from PIL import Image, ImageDraw
    from scipy.ndimage import distance_transform_edt as edt, label
    b = F[1]['BI'].bounds; x0, z0 = b[0] - 2, b[1] - 2; W, H = int((b[2] + 2 - x0) / k), int((b[3] + 2 - z0) / k); Q = lambda c: [((x - x0) / k, (z - z0) / k) for x, z in c]; ok = []
    for L, f in enumerate(F):
        im = Image.new('1', (W, H), 0); D = ImageDraw.Draw(im)
        for r in f['reg']: D.polygon(Q(r[1].exterior.coords), fill=1); [D.polygon(Q(h.coords), fill=0) for h in r[1].interiors] if False else None
        whole = U([r[1] for r in f['reg']]).buffer(.03); im = Image.new('1', (W, H), 0); D = ImageDraw.Draw(im)
        for q in (whole.geoms if hasattr(whole, 'geoms') else [whole]): D.polygon(Q(q.exterior.coords), fill=1); [D.polygon(Q(h.coords), fill=0) for h in q.interiors]
        for it, g in zip(f['items'], [None] * len(f['items'])):
            if it[0] == 'maze': continue
            w, d, h = SIZE[it[0]][:3]; s, c = math.sin(it[3]), math.cos(it[3]); R = lambda a0, a1, d=d: [(it[1] + lx * c + lz * s, it[2] - lx * s + lz * c) for lx, lz in ((a0, -d / 2), (a1, -d / 2), (a1, d / 2), (a0, d / 2))]
            for a0, a1 in (((-w / 2, -w / 2 + .3), (w / 2 - .3, w / 2)) if it[0] in RUN_THROUGH else ((-w / 2, w / 2),)): D.polygon(Q(R(a0, a1)), fill=0)
        for s in f['segs']:
            if s['k'] in ('H', 'S', 'F', 'W', 'P'): continue
            a, e = np.array(s['a']), np.array(s['b']); n = np.hypot(*(e - a)); cuts = sorted(s.get('c', [])); p = 0
            for u, v in cuts + [[n, n]]:
                if u > p: D.line(Q([a + (e - a) * p / n, a + (e - a) * u / n]), fill=0, width=2)
                p = v
        for s in LI: D.polygon(Q(s[2].exterior.coords), fill=0)
        for g in FE: D.polygon(Q(g.exterior.coords), fill=0)
        free = edt(np.array(im)) * k > .42; ok.append(label(free)[0])
    cell = lambda p: (int((p[1] - z0) / k), int((p[0] - x0) / k))
    def near(L, p, r=6):
        j, i = cell(p); w = ok[L][max(0, j - r):j + r + 1, max(0, i - r):i + r + 1]; v = w[w > 0]; return int(np.bincount(v).argmax()) if len(v) else 0
    link = {}; join = lambda a, b: (link.setdefault(a, set()).add(b), link.setdefault(b, set()).add(a))
    for s in S: a, b = np.array(s['a']), np.array(s['b']); d = (b - a) / np.hypot(*(b - a)); join((0, near(0, a - d * 2.9)), (1, near(1, b + d * 2.9)))
    for c, a, _, _ in LI: q = (c[0] + math.sin(a) * 2.6, c[1] + math.cos(a) * 2.6); join((0, near(0, q)), (1, near(1, q)))
    st = [(L, near(L, (d['p'][0] + d['n'][0] * .9, d['p'][1] + d['n'][1] * .9))) for L, f in enumerate(F) for d in f['doors'] if d['k'] == 'curb']; seen = set(st[:1]); todo = list(seen)
    while todo:
        for b in link.get(todo.pop(), ()):
            if b not in seen: seen.add(b); todo.append(b)
    bad = [d['id'] for d in F[1]['doors'] if d['k'] == 'gate' and (1, near(1, (d['p'][0] + d['n'][0] * .9, d['p'][1] + d['n'][1] * .9))) not in seen]; bad += ['door ' + str(s) for s in st if s not in seen]
    for L, f in enumerate(F):
        for i, r in enumerate(f['reg']):
            if r[0] in ('shop', 'food', 'wc', 'bag', 'lounge', 'dine', 'terrace', 'wait', 'gate'):
                m = np.zeros(1); c = r[1].representative_point(); lab = {near(L, (x, z), 3) for x, z in [(c.x, c.y)] + [(p.x, p.y) for p in shapely.points(np.random.default_rng(1).uniform(r[1].bounds[:2], r[1].bounds[2:], (60, 2))) if r[1].contains(p)]} - {0}
                if not any((L, v) in seen for v in lab): bad.append(f'{r[0]} {f["nm"][i]} at {c.x:.0f},{c.y:.0f} floor {L}')
    print(T, 'on foot: every gate, shop and washroom reached' if not bad else ('NOT REACHED: ' + '; '.join(bad)))
    # the ways people walk (life.js): from the curb, the stairs and security to every gate, and from the stairs to the belts and the curb below; as short as may be, but off the walls
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    out = []
    for L, f in enumerate(F):
        m = 3; fr = ok[L] > 0; d = edt(fr)[1::m, 1::m] * k; g = fr[1::m, 1::m] & (d > .12); h, w = g.shape; ix = np.arange(h * w).reshape(h, w); I = []; J_ = []; V = []
        for dy, dx, n in ((0, 1, 1), (1, 0, 1), (1, 1, 1.4142), (1, -1, 1.4142)):
            ya, yb = slice(0, h - dy), slice(dy, h); xa, xb = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx)); a, b = g[ya, xa], g[yb, xb]; e = a & b; c = n * (1 + 1.6 * np.exp(-np.minimum(d[ya, xa], d[yb, xb]) / .8)); I.append(ix[ya, xa][e]); J_.append(ix[yb, xb][e]); V.append(c[e])
        G = coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J_))), shape=(h * w, h * w)).tocsr()
        def cell_(p):
            j, i = int((p[1] - z0) / k / m), int((p[0] - x0) / k / m); r = 5; w_ = g[max(0, j - r):j + r + 1, max(0, i - r):i + r + 1]; q = np.argwhere(w_)
            if not len(q): return -1
            q = q + (max(0, j - r), max(0, i - r)); b = q[np.argmin((q[:, 0] - j) ** 2 + (q[:, 1] - i) ** 2)]; return int(ix[b[0], b[1]])
        curb = [(d_['p'][0] + d_['n'][0] * 1.4, d_['p'][1] + d_['n'][1] * 1.4) for d_ in f['doors'] if d_['k'] == 'curb']; st = []
        for s in S: a, b = np.array(s['a']), np.array(s['b']); e = (b - a) / np.hypot(*(b - a)); st.append(tuple(b + e * 1.6) if L else tuple(a - e * 1.6))
        gates = [(d_['p'][0] + d_['n'][0] * 1.4, d_['p'][1] + d_['n'][1] * 1.4) for d_ in f['doors'] if d_['k'] == 'gate']; belts = [(i[1] + math.sin(i[3]) * 3.4, i[2] + math.cos(i[3]) * 3.4) for i in f['items'] if i[0] == 'belt']; ws = []
        for A, B in ((curb + st[::3], gates),) if L else ((st[::2], belts + curb), (belts, curb)):
            A = [q for q in map(cell_, A) if q >= 0]; B = [q for q in map(cell_, B) if q >= 0]
            if not A or not B: continue
            D, P, src = dijkstra(G, directed=False, indices=A, return_predecessors=True, min_only=True); D2 = [dijkstra(G, directed=False, indices=a, return_predecessors=True) for a in A[:3]] if not L else []
            for n, b in enumerate(B):
                for pr in [P] + [p2 for _, p2 in D2[n % 3:n % 3 + 1]]:
                    c = [b]
                    while pr[c[-1]] >= 0: c.append(int(pr[c[-1]]))
                    if len(c) < 12: continue
                    l = LineString([(x0 + (q % w * m + 1.5) * k, z0 + (q // w * m + 1.5) * k) for q in c[::-1]]).simplify(.35); ws.append([round(v, 1) for p in l.coords for v in p])
        # how much room there is beside each piece of a way (the people on it spread out over that), and where some may stand and talk: clear of what stands there and of the ways
        full = edt(np.array(np.array(ok[L]) > 0)) * k + .42; room_ = lambda p: float(full[min(H - 1, max(0, int((p[1] - z0) / k))), min(W - 1, max(0, int((p[0] - x0) / k)))]); wide = []
        for q in ws: P_ = [np.array(q[n:n + 2]) for n in range(0, len(q), 2)]; wide.append([round(min(room_(a + (e - a) * f_) for f_ in np.linspace(0, 1, max(2, int(np.hypot(*(e - a)) / .8)))), 1) for a, e in zip(P_, P_[1:])])
        busy = Image.new('1', (W, H), 1); D_ = ImageDraw.Draw(busy); [D_.line(Q([q[n:n + 2] for n in range(0, len(q), 2)]), fill=0, width=int(1.1 / k)) for q in ws]; free = np.minimum(full, edt(np.array(busy)) * k + .55); rg = np.random.default_rng(5); spots = []
        for r in f['reg']:
            if r[0] not in ('hall', 'bag', 'gate', 'dine', 'terrace'): continue
            b_ = r[1].bounds
            for x, z in rg.uniform(b_[:2], b_[2:], (int((b_[2] - b_[0]) * (b_[3] - b_[1]) / 9), 2)):
                j, i = cell((x, z)); d_ = free[min(H - 1, j), min(W - 1, i)]
                if d_ > 1.15 and r[1].contains(Point(x, z)) and all(math.hypot(x - s_[0], z - s_[1]) > (4.6 if r[0] != 'bag' else 3.6) for s_ in spots): spots.append([round(float(x), 1), round(float(z), 1), 1 if d_ < 1.5 else 2 if d_ < 2 else 4])
        if L: hang_ways(f, ws, wide)
        out.append({'ways': ws, 'wide': wide, 'spots': spots}); print(T, L, 'ways', len(ws), sum(len(q) // 2 for q in ws), 'points,', len(spots), 'places to stand about')
    return out
def draw(T, F, S, LI, HO, DIR):
    from PIL import Image, ImageDraw
    C = {'hall': (70, 90, 120), 'gate': (50, 120, 80), 'wait': (60, 110, 80), 'tsa': (110, 110, 60), 'ticket': (120, 80, 120), 'shop': (150, 100, 40), 'food': (160, 70, 45), 'wc': (40, 100, 150), 'lounge': (120, 60, 120), 'bag': (60, 105, 120), 'dine': (110, 100, 70), 'terrace': (70, 110, 55)}; k = 6
    for L, f in enumerate(F):
        b = U([r[1] for r in f['reg']]).bounds; im = Image.new('RGB', (int((b[2] - b[0] + 4) * k), int((b[3] - b[1] + 4) * k)), (18, 20, 24)); D = ImageDraw.Draw(im); Q = lambda p: [((x - b[0] + 2) * k, (z - b[1] + 2) * k) for x, z in p]
        for r in sorted(f['reg'], key=lambda r: -r[1].area): D.polygon(Q(r[1].exterior.coords), fill=C[r[0]])
        for h in U([r[1] for r in f['reg']]).buffer(.02).geoms if hasattr(U([r[1] for r in f['reg']]).buffer(.02), 'geoms') else [U([r[1] for r in f['reg']]).buffer(.02)]: [D.polygon(Q(i.coords), fill=(18, 20, 24)) for i in h.interiors]
        for it in f['items']:
            w, d, h = SIZE.get(it[0], (.1, .1, 1))[:3]; s, c = math.sin(it[3]), math.cos(it[3]); D.polygon(Q([(it[1] + lx * c + lz * s, it[2] - lx * s + lz * c) for lx, lz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]), fill=(225, 225, 215) if it[0] != 'col' else (255, 255, 255), outline=(20, 20, 20)); D.line(Q([(it[1], it[2]), (it[1] + s * d / 2, it[2] + c * d / 2)]), fill=(255, 0, 0))
        for s in f['segs']: D.line(Q([s['a'], s['b']]), fill={'F': (120, 200, 255), 'W': (255, 255, 255), 'W2': (255, 255, 255), 'S': (255, 170, 60), 'G': (120, 255, 255), 'H': (90, 90, 90), 'T': (120, 200, 255), 'P': (150, 255, 150), 'B': (90, 60, 40), 'Q': (255, 80, 80)}[s['k']], width=2 if s['k'] != 'H' else 1)
        for s in f['segs']:
            for u, v in s.get('c', []): a, e = np.array(s['a']), np.array(s['b']); n = np.hypot(*(e - a)); D.line(Q([a + (e - a) * u / n, a + (e - a) * v / n]), fill=(255, 0, 255), width=4)
        for s in S: D.line(Q([s['a'], s['b']]), fill=(255, 230, 80), width=int(s['w'] * k * .7)); x, z = Q([s['a']])[0]; D.ellipse([x - 4, z - 4, x + 4, z + 4], fill=(0, 200, 0))
        for c, a, s, _ in LI: D.polygon(Q(s.exterior.coords), fill=(200, 0, 200))
        im.save(f'{DIR}/in_{T}_{L}.png')
