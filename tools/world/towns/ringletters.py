"""Cast letters for the ring's signs: what tools/world/towns/ringsigns.py carves in gold, as real shapes with bevels. ringsigns.py calls write() with its drawings and a Pen that keeps outlines
instead of dots, so a letter of metal stands exactly where the painted one is.   python3 tools/world/towns/ringsigns.py FONTS --letters   (needs fonttools and shapely 2.1; four seconds)
Each shape is drawn in by steps: a ring of slopes from one outline to the next and a flat top where there is room, a ridge where there is not. Writes src/world/towns/ring/letterdata.js:
key -> [width of the drawing, its height, how thick the plate is, base64 of variable-length numbers (letters.js reads them)], lengths in the drawing's dots."""
import os, math, base64
import shapely
from shapely import Polygon, Point, LineString, unary_union, constrained_delaunay_triangles
from shapely.affinity import rotate, translate
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
class Flat(BasePen):
    def __init__(s, gs, tol): super().__init__(gs); s.tol, s.out = tol, []
    def _moveTo(s, p): s.c = [p]
    def _lineTo(s, p): s.c.append(p)
    def _curveToOne(s, a, b, c):
        p = s.c[-1]; n = max(2, min(14, int(math.sqrt((math.dist(p, a) + math.dist(a, b) + math.dist(b, c)) / s.tol) * 0.42) + 1))
        for i in range(1, n + 1): t = i / n; u = 1 - t; s.c.append(tuple(u ** 3 * p[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t ** 3 * c[k] for k in (0, 1)))
    def _closePath(s): s.out.append(s.c)
    def _endPath(s): s.out.append(s.c)
class Fonts:
    def __init__(s, folder, table): s.folder, s.table, s.had, s.gl = folder, table, {}, {}
    def get(s, k):
        if k not in s.had: n, w = s.table[k]; f = TTFont(os.path.join(s.folder, n)); s.had[k] = (f.getGlyphSet(location={'wght': w}) if w else f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm)
        return s.had[k]
    def glyph(s, k, c): # -> its shape and how far it moves on, both in ems
        if (k, c) in s.gl: return s.gl[k, c]
        gs, cm, em = s.get(k); g = gs[cm[ord(c)]]; p = Flat(gs, em * 0.004); g.draw(p); P = [Polygon(q).buffer(0) for q in p.out if len(q) > 2]; A = [sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) for q in p.out if len(q) > 2]; big = max(A, key=abs, default=1)
        on = unary_union([q for q, a in zip(P, A) if a * big > 0]) if P else Polygon(); off = [q for q, a in zip(P, A) if a * big < 0]; r = on.difference(unary_union(off)) if off else on
        s.gl[k, c] = (shapely.affinity.scale(r, 1 / em, -1 / em, origin=(0, 0)), g.width / em); return s.gl[k, c]
    def cap(s, k): b = s.glyph(k, 'H')[0].bounds; return (b[1] + b[3]) / 2
class Pen: # the same words as ringsigns.Pen: y runs down
    fonts = None
    def __init__(s, w, h): s.w, s.h, s.g = w, h, Polygon()
    def add(s, q, v): s.g = s.g.union(q) if v else s.g.difference(q)
    def poly(s, p, v=255): s.add(Polygon(p).buffer(0), v)
    def ell(s, x, y, a, b=None, v=255): s.add(shapely.affinity.scale(Point(x, y).buffer(1, quad_segs=6), a, b or a, origin=(x, y)), v)
    def line(s, p, w, v=255): s.add(LineString(p).simplify(0.12).buffer(max(w, 0.5) / 2, quad_segs=3), v)
    def text(s, t, x, y, px, face, wide=None, track=0, arc=0):
        F = s.fonts; L = lambda px, g: sum(F.glyph(face, c)[1] for c in t) * px + g * (len(t) - 1); px = int(px * 2) / 2; gap = track * px if face != 'script' else 0
        if wide and L(px, gap) > wide: k = wide / L(px, gap); px *= k; gap *= k; px = int(px * 2) / 2
        tot = L(px, gap); X = x - tot / 2; mid = F.cap(face) * px; out = []
        for c in t:
            q, w = F.glyph(face, c); u = (X + w * px / 2 - x) / (tot / 2 + 1e-6)
            if not q.is_empty:
                q = translate(shapely.affinity.scale(q, px, px, origin=(0, 0)), X, y - mid)
                if arc: q = translate(rotate(q, math.degrees(math.atan2(2 * arc * u, tot / 2)), origin=(X + w * px / 2, y)), 0, arc * u * u)
                out.append(q)
            X += w * px + gap
        s.add(unary_union(out), 255); return tot
def mesh(g, steps, tol): # -> points [x, y, step], triangles, outline edges
    V, at, T, W = [], {}, [], []
    def put(x, y, k):
        q = (round(x * 16), round(y * 16), k)
        if q not in at: at[q] = len(V); V.append(q)
        return at[q]
    def cover(q, k, inner):
        ks = {(round(x, 6), round(y, 6)) for r in polys(inner) for l in (r.exterior, *r.interiors) for x, y in l.coords} if inner is not None else ()
        for r in polys(q):
            for t in constrained_delaunay_triangles(r).geoms: c = list(t.exterior.coords)[:3]; i = [put(x, y, k + ((round(x, 6), round(y, 6)) in ks)) for x, y in c]; a = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1]); (len(set(i)) == 3) and T.append(i if a < 0 else i[::-1])
    for p in polys(g.simplify(tol)):
        if p.area < 1.2: continue
        for l in (p.exterior, *p.interiors): # the way round that has the shape on its left when y runs up
            c = list(l.coords)[:-1]; a = sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(c, c[1:] + c[:1])); c = c if (a < 0) == (l is p.exterior) else c[::-1]; W.append([put(x, y, 0) for x, y in c])
        was = p; k, nxt = 0, Polygon()
        for k, d in enumerate(steps):
            nxt = p.buffer(-d, join_style='mitre', mitre_limit=3).simplify(tol * 0.5); nxt = nxt.intersection(was.buffer(-0.02)) if not nxt.is_empty else nxt
            nxt = unary_union([q for q in polys(nxt) if q.area > 0.5])
            if nxt.is_empty: break
            cover(was.difference(nxt), k, nxt); was = nxt
        cover(was, k + (not nxt.is_empty), None)
    return V, T, W
def polys(g): return [] if g is None or g.is_empty else [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
def pack(V, T, W, h): # zigzag, seven bits at a time; points as steps from the last, triangles as steps from the last corner
    o = bytearray()
    def n(v):
        v = v * 2 if v >= 0 else -v * 2 - 1
        while v > 127: o.append(v & 127 | 128); v >>= 7
        o.append(v)
    n(len(V)); a = b = 0
    for x, y, k in V: y = round(h * 16) - y; n(x - a); n(y - b); n(k); a, b = x, y
    n(len(T)); a = 0
    for t in T:
        for i in t: n(i - a); a = i
    n(len(W))
    for w in W:
        n(len(w))
        for i in w: n(i - a); a = i
    return base64.b64encode(bytes(o)).decode()
def write(folder, table, jobs, root):
    """jobs: [key, w, h, draw(up, flat), steps in dots, thickness in dots, how fine]"""
    Pen.fonts = Fonts(folder, table); out, tot = [], 0
    for key, w, h, draw, steps, thick, tol in jobs:
        u = Pen(w, h); draw(u, Pen(w, h)); V, T, W = mesh(u.g, steps, tol); tot += len(T) + (sum(map(len, W)) * 2 if thick else 0); out.append(f'  {key!r}: [{w}, {h}, {thick}, {list(steps)}, {pack(V, T, W, h)!r}]'.replace("'", '"') if "'" not in key else ''); print(f'{key}: {len(T)} slopes and tops', end='; ')
    f = os.path.join(root, 'src/world/towns/ring/letterdata.js')
    with open(f, 'w', newline='\n') as q: q.write('// Written by tools/world/towns/ringsigns.py --letters: the gold of each sign as cast shapes with bevels [width, height, thickness, steps in, shapes], in the drawing\'s dots.\n// Outlines of Cinzel, Cormorant SC, Marcellus and Playfair Display (SIL Open Font License 1.1).\nexport const LETTERS = {\n' + ',\n'.join(x for x in out if x) + '\n};\n')
    print(f'\n{len(out)} signs, {tot} triangles, {os.path.getsize(f) // 1024} KB')
