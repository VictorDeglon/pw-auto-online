#!/usr/bin/env python3
"""Closes the seams of a person's skin. A model whose texture is cut into many small islands on black shows its cuts from near by: the texture's filter
takes in the black, so thin dark lines run between them. This fills the black with the colours next to it and leaves every texel that is in use as it is.
  python3 tools/humans/seams.py assets/humans/outlaws/cowboy.glb [--size 2048] [--quality 92] [--paint x,y,z/x,y,z/...] [--out other.glb]      one mesh, one colour texture (WebP)
--paint: islands with the wrong colour in them (cutting a model down does that), each by a point on it, in metres (and how much of its own colour it keeps, 0 to 1): they take the colour of the good skin
nearest them on the person, a narrow strip of that skin a hair deeper closes the tears along them, and the light runs smoothly across.
The cowboy's: --paint " -0.031,1.618,0.077/-0.029,1.585,0.085/-0.008,1.537,0.094,0.6"   (under his right eye, beside his nose, under his lip)"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
A = sys.argv[1:]; opt = lambda n, d: A[A.index(n) + 1] if n in A else d
src, size, q, out = A[0], int(opt('--size', 2048)), int(opt('--quality', 92)), opt('--out', A[0])
b = open(src, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or k * t.itemsize
    return np.ndarray((a['count'], k), t, B, o, (s, t.itemsize)).copy()
prim = [p for m in J['meshes'] for p in m['primitives']]; assert len(prim) == 1 and len(J['images']) == 1, 'one mesh with one picture'
uv = acc(prim[0]['attributes']['TEXCOORD_0']).astype(float); tri = acc(prim[0]['indices']).reshape(-1, 3).astype(int); iv = J['bufferViews'][J['images'][0]['bufferView']]; o = iv.get('byteOffset', 0)
pic = np.asarray(Image.open(io.BytesIO(B[o:o + iv['byteLength']])).convert('RGB')).astype(float); H, W = pic.shape[:2]
# the islands: triangles that share a corner
par = np.arange(len(uv))
def root(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for a, c, d in tri:
    r = root(a)
    for x in (c, d): par[root(x)] = r
pos = acc(prim[0]['attributes']['POSITION']).astype(float); same = {} # (a corner kept twice, for its shading or its bones, is no cut: same place on the person and in the picture)
for i, k in enumerate(map(tuple, np.concatenate([np.round(uv * W * 2), np.round(pos * 500)], 1).astype(int))): par[root(i)] = root(same.setdefault(k, i))
isle = np.array([root(a) for a in tri[:, 0]]); _, isle = np.unique(isle, return_inverse=True); N = isle.max() + 1
m = Image.new('L', (W * 4, H * 4), 0); D = ImageDraw.Draw(m)
for t in tri: D.polygon([(uv[i, 0] * W * 4 - .5, uv[i, 1] * H * 4 - .5) for i in t], fill=1)
use = np.asarray(m).reshape(H, 4, W, 4).mean((1, 3)) # how much of each texel is in use
_, (iy, ix) = nd.distance_transform_edt(use < .7, return_indices=True); full = pic[iy, ix]
if '--paint' in A: # (on the head the black does good work, in brows and a moustache: there it stays)
    m = Image.new('L', (W, H), 0); D = ImageDraw.Draw(m); c = pos[tri].mean(1); P0 = np.array([[float(v) for v in q_.split(',')[:3]] for q_ in opt('--paint', '').split('/')])
    for i in np.nonzero(np.min(np.linalg.norm(c[:, None] - P0[None], axis=2), axis=1) < .13)[0]: D.polygon([(uv[j, 0] * W - .5, uv[j, 1] * H - .5) for j in tri[i]], fill=1, outline=1)
    keep = nd.binary_dilation(np.asarray(m) > 0, iterations=3); full = np.where(keep[..., None], pic, full)
g = (np.arange(size) + .5) * W / size - .5; Y, X = np.meshgrid((np.arange(size) + .5) * H / size - .5, g, indexing='ij'); done = np.stack([nd.map_coordinates(full[..., c], [Y, X], order=1, mode='nearest') for c in range(3)], 2)
if '--paint' in A:
    from collections import Counter
    from scipy.spatial import cKDTree
    _, w = np.unique(np.round(pos * 5000).astype(int), axis=0, return_inverse=True); w = w.ravel(); par = np.arange(w.max() + 1); cen = pos[tri].mean(1); nor = acc(prim[0]['attributes']['NORMAL']).astype(float)
    for a, c, d in w[tri]:
        r = root(a)
        for x in (c, d): par[root(x)] = r
    shell = np.array([root(a) for a in w[tri[:, 0]]]); e1, e2 = uv[tri[:, 1]] - uv[tri[:, 0]], uv[tri[:, 2]] - uv[tri[:, 0]]; area = np.bincount(isle, np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2 * W * H, N)
    G = {k: acc(v) for k, v in prim[0]['attributes'].items()}; more = {k: [] for k in G}; I2 = []; Nn = nor.copy(); bad = []
    for q_ in opt('--paint', '').split('/'): v = [float(v) for v in q_.split(',')]; bad.append((isle[np.argmin(np.linalg.norm(cen - np.array(v[:3]), axis=1))], (v + [0])[3]))
    def texels(ts): # the texels of some triangles, and where on the person each is
        im = Image.new('I', (size, size), 0); D = ImageDraw.Draw(im)
        for i in ts: D.polygon([(uv[j, 0] * size - .5, uv[j, 1] * size - .5) for j in tri[i]], fill=int(i) + 1)
        im = np.asarray(im); Y, X = np.nonzero(im); t = im[Y, X] - 1; a, b_, c = (uv[tri[t, k]] * size - .5 for k in range(3)); den = (b_[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b_[:, 0]) * (a[:, 1] - c[:, 1]); den[np.abs(den) < 1e-9] = 1e-9
        l0 = ((b_[:, 1] - c[:, 1]) * (X - c[:, 0]) + (c[:, 0] - b_[:, 0]) * (Y - c[:, 1])) / den; l1 = ((c[:, 1] - a[:, 1]) * (X - c[:, 0]) + (a[:, 0] - c[:, 0]) * (Y - c[:, 1])) / den; L = np.clip(np.stack([l0, l1, 1 - l0 - l1], 1), 0, 1); L /= L.sum(1, keepdims=True); return Y, X, (pos[tri[t]] * L[..., None]).sum(1), im
    for k, own in bad:
        me = isle == k; sh = shell == shell[np.nonzero(me)[0][0]]; c0 = cen[me].mean(0); big = sh & (area[isle] >= 700) & (np.linalg.norm(cen - c0, axis=1) < .05)
        im = Image.new('L', (size, size), 0); D = ImageDraw.Draw(im); [D.polygon([(uv[j, 0] * size - .5, uv[j, 1] * size - .5) for j in tri[i]], fill=1, outline=1) for i in np.nonzero(~sh & (np.linalg.norm(cen - c0, axis=1) < .2))[0]]; hair = np.asarray(im) > 0 # (what isn't skin keeps its texels)
        gy, gx, gp, im = texels(np.nonzero(big)[0]); ok = nd.distance_transform_edt(im > 0)[gy, gx] > 4; tree = cKDTree(gp[ok]); col = done[gy[ok], gx[ok]]; y, x, p, im = texels(np.nonzero(me)[0]); dd, ii = tree.query(p, k=60); wt = 1 / (dd ** 2 + .002 ** 2)
        y0, y1, x0, x1 = max(0, y.min() - 6), y.max() + 7, max(0, x.min() - 6), x.max() + 7; box = np.zeros((y1 - y0, x1 - x0, 3)); has = np.zeros(box.shape[:2], bool); box[y - y0, x - x0] = (col[ii] * wt[..., None]).sum(1) / wt.sum(1, keepdims=True) * (1 - own) + done[y, x] * own; has[y - y0, x - x0] = True
        far, (jy, jx) = nd.distance_transform_edt(~has, return_indices=True); free = nd.zoom(use[y0 * H // size:y1 * H // size + 2, x0 * W // size:x1 * W // size + 2], size // W, order=0)[(y0 % (size // H)):, (x0 % (size // W)):][:y1 - y0, :x1 - x0] < .05; put_ = has | ((far < 5) & free) | ((far < 1.5) & ~hair[y0:y1, x0:x1]); done[y0:y1, x0:x1][put_] = box[jy, jx][put_]
        # its tears: open edges on it and facing it
        T = tri[sh]; cnt = Counter(tuple(sorted((w[p], w[q_]))) for v in T for p, q_ in ((v[0], v[1]), (v[1], v[2]), (v[2], v[0]))); mine = cKDTree(pos[np.unique(tri[me])]); op = [(p, q_, o_) for v in T for p, q_, o_ in ((v[0], v[1], v[2]), (v[1], v[2], v[0]), (v[2], v[0], v[1])) if cnt[tuple(sorted((w[p], w[q_])))] == 1 and max(mine.query(pos[p])[0], mine.query(pos[q_])[0]) < .006]
        for p, q_, o_ in op:
            ed = pos[q_] - pos[p]; l = np.linalg.norm(ed)
            if l < 1e-6: continue
            d = pos[p] - pos[o_]; d = d - ed * (d @ ed) / l ** 2; d /= max(np.linalg.norm(d), 1e-9)
            for v in (p, q_):
                for a in G: more[a].append(G[a][v].copy())
                more['POSITION'][-1] = (pos[v] + d * float(opt('--strip', .0016)) - nor[v] * .0005).astype('<f4'); more['NORMAL'][-1] = v
            n1 = len(pos) + len(more['POSITION']) - 2; I2 += [[q_, p, n1], [q_, n1, n1 + 1]]
        fn = np.cross(pos[T[:, 1]] - pos[T[:, 0]], pos[T[:, 2]] - pos[T[:, 0]]); vs = np.unique(T); sm = np.zeros((len(pos), 3))
        for a in range(3): np.add.at(sm, T[:, a], fn)
        tr = cKDTree(pos[vs])
        for v in vs[mine.query(pos[vs])[0] < .003]:
            a0 = sum((sm[vs[h]] for h in tr.query_ball_point(pos[v], .004) if sm[vs[h]] @ nor[v] > .5 * np.linalg.norm(sm[vs[h]])), np.zeros(3)); Nn[v] = a0 / np.linalg.norm(a0) if np.linalg.norm(a0) > 1e-12 else nor[v]
        print('island', k, 'at', c0.round(3).tolist(), 'painted;', len(op), 'open edges by it')
    G['NORMAL'] = Nn.astype('<f4'); more['NORMAL'] = [G['NORMAL'][v] for v in more['NORMAL']]; B2 = [B]
    def put(i, a):
        c = a.tobytes(); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B2[0]), 'byteLength': len(c)}); B2[0] += c + b'\0' * (-len(c) % 4); q_ = J['accessors'][i]; q_.pop('byteOffset', 0); q_['bufferView'] = len(J['bufferViews']) - 1; q_['count'] = len(a)
        if 'min' in q_: q_['min'] = a.min(0).tolist(); q_['max'] = a.max(0).tolist()
    ia = prim[0]['indices']; ix_ = acc(ia).reshape(-1, 1)
    if I2:
        for k, i in prim[0]['attributes'].items(): put(i, np.concatenate([G[k], np.array(more[k], G[k].dtype)]))
        put(ia, np.concatenate([ix_, np.array(I2, ix_.dtype).reshape(-1, 1)]))
    B = B2[0]
f = io.BytesIO(); Image.fromarray(np.clip(done + .5, 0, 255).astype('u1')).save(f, 'WEBP', quality=q, method=6); f = f.getvalue(); was = iv['byteLength']
used = sorted({a['bufferView'] for a in J['accessors'] if 'bufferView' in a} | {i['bufferView'] for i in J['images']}); to = {v: i for i, v in enumerate(used)}
for a in J['accessors'] + J['images']:
    if 'bufferView' in a: a['bufferView'] = to[a['bufferView']]
J['bufferViews'] = [J['bufferViews'][i] for i in used]; parts, off = [], 0
for i, v in enumerate(J['bufferViews']):
    o = v.get('byteOffset', 0); c = f if i == J['images'][0]['bufferView'] else B[o:o + v['byteLength']]; v['byteOffset'] = off; v['byteLength'] = len(c); c += b'\0' * (-len(c) % 4); parts.append(c); off += len(c)
J['buffers'][0]['byteLength'] = off; j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); body = b''.join(parts)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(body)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(body), b'BIN\0') + body)
print(f'{N} islands, {W} to {size}, picture {was} -> {len(f)} bytes, file {len(b)} -> {28 + len(j) + len(body)}; not in use: {(use < .7).mean():.0%}'); Image.fromarray(np.clip(done, 0, 255).astype('u1')).save('build/film/probe/cow2.png') if '--look' in A else None
