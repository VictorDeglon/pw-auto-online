#!/usr/bin/env python3
"""The game's version of a built person:  python3 game.py NAME OUT.glb [--lod 0|1|2]  -> one .glb in at most four draws (skin, clothes, hair, eyes) on the game's Biped bone names, and a line with what it costs.
Shape is simplified (simplify.mjs), and what is lost (folds, seams, pores) goes into normal maps baked here from the full mesh and the height maps. Plain numpy: no Blender, no paths in the file."""
import sys, os, json, struct, subprocess, tempfile, numpy as np, cv2, gnm, cards, measure, eyes
from raster import paint
from person import OUT, normals
HERE = os.path.dirname(os.path.abspath(__file__)); _n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
#           triangles: head, hands and neck, clothes, eye;  textures: skin colour, skin normal, clothes colour, clothes normal, hair
LODS = [dict(head=8300, hands=3500, cloth=15600, small=2000, skin=1024, skinN=1024, cloths=1536, clothN=1024, hair=1024, eye=512), dict(head=3000, hands=1400, cloth=6500, small=700, skin=512, skinN=512, cloths=1024, clothN=512, hair=512, eye=256), dict(head=1100, hands=500, cloth=2700, small=200, skin=256, skinN=256, cloths=512, clothN=256, hair=256, eye=128)]
TEX = {'jacket': (0, 0, .5, .5), 'jeans': (.5, 0, .5, .5), 'henley': (0, .5, .5, .5), 'boots': (.5, .5, .25, .25), 'collar': (.75, .5, .25, .125), 'flaps': (.75, .625, .125, .0625), 'belt': (.5, .75, .25, .0625), 'loops': (.875, .625, .0625, .0625)}  # x, y, w, h in the clothes' one picture; hard parts share plain swatches below
SWATCH = {'buttons': (.80, .80), 'buckle': (.85, .80), 'studs': (.90, .80)}
BONES = {'hips': 'Bip01 Pelvis', 'spine_1': 'Bip01 Spine', 'spine_2': 'Bip01 Spine1', 'spine_3': 'Bip01 Spine2', 'neck': 'Bip01 Neck', 'head': 'Bip01 Head', 'left_eye': 'EyeL', 'right_eye': 'EyeR'}
for s, S, M in (('left', 'L', 'Left'), ('right', 'R', 'Right')):
    BONES.update({f'{s}_shoulder': f'Bip01 {S} Clavicle', f'{s}_arm': f'Bip01 {S} UpperArm', f'{s}_elbow': f'Bip01 {S} Forearm', f'{s}_hand': f'Bip01 {S} Hand', f'{s}_leg': f'Bip01 {S} Thigh', f'{s}_knee': f'Bip01 {S} Calf', f'{s}_foot': f'Bip01 {S} Foot', f'{s}_toe_base': f'Bip01 {S} Toe0'})
    for f in ('thumb', 'index', 'middle', 'ring', 'pinky'): BONES.update({f'{s}_hand_{f}_{i}': f'{M}Hand{f.title()}{i}' for i in (1, 2, 3)})
tri = lambda Q: np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q
triuv = lambda U: np.concatenate([U[:, [0, 1, 2]], U[:, [0, 2, 3]]]) if U.shape[1] == 4 else U
def weld(P, F, UV):
    """One vertex for each point and place in the picture: (source vertex, uv, triangles)."""
    k = np.c_[F.ravel(), np.round(UV.reshape(-1, 2) * 16384).astype(np.int64)]; _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return F.ravel()[first], UV.reshape(-1, 2)[first], inv.reshape(-1, 3)
def simplify(P, A, W, F, target, error=.02, lock=None):
    if len(F) <= target: return F
    with tempfile.TemporaryDirectory() as t:
        with open(t + '/i', 'wb') as f: [f.write(np.asarray(x, y).tobytes()) for x, y in (([len(P), A.shape[1], F.size, int(target) * 3, int(error * 1e6)], np.int32), (P, np.float32), (A, np.float32), (W, np.float32), (F, np.uint32), (np.zeros(len(P)) if lock is None else lock, np.uint8))]
        r = subprocess.run(['node', HERE + '/simplify.mjs', t + '/i', t + '/o'], capture_output=True, text=True); assert r.returncode == 0, r.stderr; return np.fromfile(t + '/o', np.uint32).reshape(-1, 3).astype(np.int64)
def compact(F, *A): u, i = np.unique(F, return_inverse=True); return (i.reshape(-1, 3),) + tuple(a[u] for a in A)
def frames(P, F, UV):
    """Each triangle's directions of u and v, as three.js finds them from the picture's slope (perturbNormal without tangents)."""
    e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; d1, d2 = UV[F[:, 1]] - UV[F[:, 0]], UV[F[:, 2]] - UV[F[:, 0]]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]; return (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / r, (e2 * d1[:, :1] - e1 * d2[:, :1]) / r
def bake(hP, hN, hF, hUV, lP, lN, lF, lUV, height, mm, n, depth=1.):
    """A tangent-space normal map for the low mesh: the high mesh's normals plus the slope of its height map (mm)."""
    T, B = frames(hP, hF, np.zeros((0, 2))) if 0 else (None, None); wedge = lambda F, U, A: paint(np.arange(F.size).reshape(-1, 3)[:, [0, 1, 2, 2]], U[:, [0, 1, 2, 2]], A[F.ravel()] if A.shape[0] != F.size else A, n)
    big, hit = wedge(hF, hUV, hN); pos, _ = wedge(hF, hUV, hP); low, _ = wedge(lF, lUV[lF], lN); t, b = frames(lP, lF, lUV); tb, _ = wedge(lF, lUV[lF], np.repeat(np.c_[t, b], 3, 0)); big, low = _n(big), _n(low); t, b = tb[..., :3], tb[..., 3:]; su, sv = np.linalg.norm(t, axis=-1), np.linalg.norm(b, axis=-1); t = _n(t - low * (t * low).sum(-1, keepdims=True)); b = b - low * (b * low).sum(-1, keepdims=True); b = _n(b - t * (b * t).sum(-1, keepdims=True))
    if height is not None:
        h = cv2.resize(height.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA) * mm / 1000 * depth; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * n / 2 / np.maximum(su, .02); gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * n / 2 / np.maximum(sv, .02); big = _n(big - t * np.clip(gx, -1.2, 1.2)[..., None] - b * np.clip(gy, -1.2, 1.2)[..., None])
    m = np.stack([(big * t).sum(-1), (big * b).sum(-1), np.maximum((big * low).sum(-1), .15)], -1); m = _n(m); m[~hit] = np.where((m[~hit] ** 2).sum(-1, keepdims=True) > .5, m[~hit], [0, 0, 1]); return m
def top4(W):
    """Four bones a vertex."""
    i = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); i[q == 0] = 0; return i.astype(np.uint8), q.astype(np.uint8)
webp = lambda a, q=88: cv2.imencode('.webp', a, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
to8 = lambda n: np.uint8(np.clip(n * .5 + .5, 0, 1) * 255 + .5)[..., ::-1]
area = lambda a, w, h=None: cv2.resize(a, (int(w), int(h or w)), interpolation=cv2.INTER_AREA if a.shape[1] >= w else cv2.INTER_CUBIC)
class Glb:
    def __init__(s): s.b, s.j = bytearray(), dict(asset=dict(version='2.0', generator='people/game.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], skins=[], extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp', 'KHR_mesh_quantization'])
    def view(s, d, target=None): s.b += b'\0' * (-len(s.b) % 4); v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d)); v.update(dict(target=target) if target else {}); s.b += d; s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, kind, comp, norm=False, target=34962, box=False):
        w = a.shape[1] * a.itemsize if a.ndim > 1 else a.itemsize
        if target == 34962 and w % 4: a = np.pad(a, ((0, 0), (0, (4 - w % 4) // a.itemsize)))
        v = s.view(np.ascontiguousarray(a).tobytes(), target)
        if target == 34962 and w % 4: s.j['bufferViews'][v]['byteStride'] = a.shape[1] * a.itemsize
        x = dict(bufferView=v, componentType=comp, count=len(a), type=kind); x.update(dict(normalized=True) if norm else {}); x.update(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if box else {}); s.j['accessors'].append(x); return len(s.j['accessors']) - 1
    def tex(s, data): s.j['images'].append(dict(bufferView=s.view(data), mimeType='image/webp')); s.j['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.j['images']) - 1)))); return dict(index=len(s.j['textures']) - 1)
    def mesh(s, name, P, N, UV, F, W, mat, colour=None):
        i, w = top4(W); a = dict(POSITION=s.acc(P.astype(np.float32), 'VEC3', 5126, box=True), NORMAL=s.acc(np.int8(np.round(np.clip(_n(N), -1, 1) * 127)), 'VEC3', 5120, True), TEXCOORD_0=s.acc(np.uint16(np.clip(UV, 0, 1) * 65535 + .5), 'VEC2', 5123, True), JOINTS_0=s.acc(i, 'VEC4', 5121), WEIGHTS_0=s.acc(w, 'VEC4', 5121, True))
        if colour is not None: a['COLOR_0'] = s.acc(np.uint8(np.clip(np.c_[colour, np.ones(len(colour))], 0, 1) * 255 + .5), 'VEC4', 5121, True)
        f = F.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel(); s.j['meshes'].append(dict(name=name, primitives=[dict(attributes=a, indices=s.acc(f, 'SCALAR', 5123 if f.itemsize == 2 else 5125, target=34963), material=mat)])); return len(s.j['meshes']) - 1
    def save(s, path): s.b += b'\0' * (-len(s.b) % 4); s.j['buffers'] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + s.b)

def main():
    name, path = sys.argv[1:3]; lod = int(sys.argv[sys.argv.index('--lod') + 1]) if '--lod' in sys.argv else 0; K = LODS[lod]; D = f'{OUT}/{name}/'; d = json.load(open(D + 'person.json')); z = np.load(D + 'body.npz'); V, Q, UV, pt, N, J, L = (z[k].astype(float) if z[k].dtype.kind == 'f' else z[k] for k in ('V', 'Q', 'UV', 'part', 'N', 'J', 'L')); k_ = float(z['scale']); hide = np.load(D + 'hide.npy') if os.path.exists(D + 'hide.npy') else np.zeros(len(Q), bool); b = gnm.body(); names = b['joints']; par = b['joint_parent_indices']; W = b['skinning_weights'].T.copy()
    # bones: the fourth finger joints are tips and go to the third
    use = [i for i, n in enumerate(names) if n in BONES]; new = {i: a for a, i in enumerate(use)}; to = np.array([new[i] if i in new else new[par[i]] for i in range(64)]); R = np.zeros((len(W), len(use))); [np.add.at(R, (slice(None), to[i]), W[:, i]) for i in range(64)]; W = R; g = Glb(); headb = new[names.index('head')]; read = lambda f: cv2.imread(D + f, -1)
    # ---- skin: the head's picture on top, a strip under it with the hands and the throat, and plain corners for the mouth's inside
    S = K['skin']; H = S * 5 // 4; c = V[Q].mean(1); show = ~hide; hand = (pt == 1) & show & (np.abs(c[:, 0]) > .45); neck = (pt == 1) & show & ~hand; head = pt == 0; inn = np.isin(pt, (2, 3, 4, 5)); U2 = np.zeros_like(UV); U2[head] = (UV[head] - [0, .5]) * 2 * [1, 1] ; U2[head] = np.stack([U2[head][..., 0], (1 - U2[head][..., 1]) * .8], -1); crops = []
    for m, x0, w in ((hand, 0., .70), (neck, .71, .28)):
        if not m.any(): continue
        u = UV[m].reshape(-1, 2); lo, hi = u.min(0) - .004, u.max(0) + .004; q = (UV[m] - lo) / (hi - lo); U2[m] = np.stack([x0 + q[..., 0] * w, .805 + (1 - q[..., 1]) * .17], -1); crops.append((lo, hi, x0, w))
    for i, p in enumerate((2, 3, 4, 5)): U2[pt == p] = [.02 + .04 * i, .99]
    def sheet(kind, n):
        h = n * 5 // 4; a = read(f'head_{kind}.png'); o = np.zeros((h, n) + a.shape[2:], a.dtype); o[:n] = area(a, n); body = read(f'body_{kind}.png'); m = body.shape[0]
        for lo, hi, x0, w in crops: s = body[max(0, int((1 - hi[1]) * m)):int((1 - lo[1]) * m), int(lo[0] * m):int(hi[0] * m)]; y0, y1, xa, xb = int(.805 * h), int(.975 * h), int(x0 * n), int((x0 + w) * n); o[y0:y1, xa:xb] = area(s, xb - xa, y1 - y0)
        return o
    col = sheet('colour', S)
    for i, rgb in enumerate(((78, 24, 22), (128, 52, 50), (132, 62, 60), (196, 184, 160))): col[int(.98 * H):, int((.02 + .04 * i) * S) - S // 60:int((.02 + .04 * i) * S) + S // 60] = rgb[::-1]
    parts = []; E = gnm.face_shapes(); face = np.stack([np.linalg.norm(sum(E[n] for n in E if t in n), axis=1) for t in ('lid', 'brow', 'lip', 'jaw')], 1); face /= face.max(0) + 1e-9
    for m, tgt, er in ((head, K['head'], .004), (hand | neck, K['hands'], .01), (inn, K['small'] // 4, .08)):
        src, uv, F = weld(V, tri(Q[m]), triuv(U2[m])); A = np.c_[N[src], uv * [1, 1.25], face[src]]; F = simplify(V[src], A, [.5, .5, .5, .4, .4, .5, .4, .5, .2], F, tgt, er); parts.append((src, uv, F, m)); print('skin part', len(F))
    src = np.concatenate([p[0] for p in parts]); uv = np.concatenate([p[1] for p in parts]); F = np.concatenate([p[2] + sum(len(q[0]) for q in parts[:i]) for i, p in enumerate(parts)]); F, src, uv = compact(F, src, uv); m = head | hand | neck; n = K['skinN']; hm = sheet('height', n).astype(np.float32) / 65535 - .5
    sq = lambda U: U * [1, .8] + 0; pad = np.zeros((n * 5 // 4, n * 5 // 4), np.float32); pad[:, :n] = hm; sx = lambda U: np.stack([U[..., 0] * .8, 1 - U[..., 1]], -1); nm = bake(V, N, tri(Q[m]), sx(triuv(U2[m])), V[src], N[src], F, sx(uv), pad, 4., n * 5 // 4, 1.4)[:, :n]
    orm = area(sheet('orm', S), S // 2, H // 2); mt = lambda nme, **k: (g.j['materials'].append(dict(name=nme, **k)), len(g.j['materials']) - 1)[1]; T = {}; size = []
    def tex(a, q=88): size.append(a.shape[:2]); return g.tex(webp(a, q))
    t_o = tex(orm); sk = mt('skin', pbrMetallicRoughness=dict(baseColorTexture=tex(col, 90), metallicRoughnessTexture=t_o, metallicFactor=0), normalTexture=tex(to8(nm), 90), occlusionTexture=t_o); meshes = [g.mesh('skin', V[src], N[src], uv, F, W[src], sk)]; tris = {'skin': len(F)}
    # ---- clothes: every garment in its corner of one picture
    from scipy.sparse import csr_matrix
    n = K['cloths']; nn = K['clothN']; cc = np.full((n, n, 3), 90, np.uint8); cn = np.zeros((nn, nn, 3), np.float32); cn[..., 2] = 1; co = np.full((n // 2, n // 2, 3), (0, 200, 255), np.uint8); fl = sorted(f for f in os.listdir(D) if f.startswith('cloth_')); C = {f[6:-4]: np.load(D + f) for f in fl}; big = {k: len(v['F']) for k, v in C.items() if k in TEX}; st = sum(big.values()); PP, NN, UU, WW, FF = [], [], [], [], []; nv = 0
    share = {'jacket': .40, 'jeans': .26, 'henley': .12, 'boots': .11, 'collar': .05, 'belt': .02, 'flaps': .02, 'loops': .01}
    for k, v in C.items():
        P, f, u = v['V'].astype(float), v['Q'], v['uv'].astype(float); vn = np.zeros_like(P); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(vn, f[:, i], fn) for i in range(3)]; vn = _n(vn); w = np.asarray(csr_matrix((v['S_data'], v['S_ind'], v['S_ptr']), (len(P), len(V))) @ W); x0, y0, ww, hh = TEX.get(k, SWATCH.get(k, (.9, .9)) + (.02, .02))
        if k == 'henley': fc = P[f].mean(1); keep = (fc[:, 2] > -.01) & (np.abs(fc[:, 0]) < .15) | (fc[:, 1] > J[names.index('neck')][1] - .05); f, u = f[keep], u[keep]  # the rest of the shirt is under the jacket
        if k in SWATCH: u = np.zeros_like(u) + .5; rgb = np.clip(v['tint'], 0, 1); rgb = np.uint8(np.where(rgb < .0031, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055) * 255); cc[int(y0 * n):int((y0 + hh) * n), int(x0 * n):int((x0 + ww) * n)] = rgb[::-1]; co[int(y0 * n / 2):int((y0 + hh) * n / 2), int(x0 * n / 2):int((x0 + ww) * n / 2)] = (255 if k == 'buckle' else 0, 90 if k == 'buckle' else 110, 255)
        s_, uv, f2 = weld(P, f, u); tgt = K['small'] // 8 if k in SWATCH else int(K['cloth'] * share.get(k, .02)); f2 = simplify(P[s_], np.c_[vn[s_], uv], [.35, .35, .35, .3, .3], f2, tgt, .06 if k in SWATCH else .04 if k == 'collar' else .015); f2, s2, uv2 = compact(f2, s_, uv); n2 = vn[s2]
        if k in TEX:
            pw, ph = int(ww * n), int(hh * n); X, Y = int(x0 * n), int(y0 * n); cc[Y:Y + ph, X:X + pw] = area(read(f'{k}_colour.png'), pw, ph); co[Y // 2:(Y + ph) // 2, X // 2:(X + pw) // 2] = area(read(f'{k}_orm.png'), pw // 2, ph // 2) * np.array([0, 1, 1], np.uint8); r = int(max(ww, hh) * nn); im = bake(P, vn, f, u, P[s2], n2, f2, uv2, read(f'{k}_height.png').astype(np.float32) / 65535 - .5, 4., r); cn[int(y0 * nn):int(y0 * nn) + int(hh * nn), int(x0 * nn):int(x0 * nn) + int(ww * nn)] = _n(area(im, int(ww * nn), int(hh * nn)))
        PP.append(P[s2] + n2 * (.0009 if k in ('jacket', 'jeans') else 0)); NN.append(n2); UU.append(np.stack([x0 + (uv2[:, 0] * .996 + .002) * ww, y0 + (1 - uv2[:, 1] * .996 - .002) * hh], 1)); WW.append(w[s2]); FF.append(f2 + nv); nv += len(s2); print(k, len(f2))
    t_o = tex(co); cl = mt('cloth', pbrMetallicRoughness=dict(baseColorTexture=tex(cc), metallicRoughnessTexture=t_o), normalTexture=tex(to8(cn), 90), occlusionTexture=t_o, doubleSided=True); meshes.append(g.mesh('cloth', np.concatenate(PP), np.concatenate(NN), np.concatenate(UU), np.concatenate(FF), np.concatenate(WW), cl)); tris['clothes'] = sum(len(f) for f in FF)
    # ---- hair
    h = cards.make(D, d, lod, K['hair']); a = h['tex']; al = a[..., 3]; rgb = np.where(a[..., :3] <= .0031308, a[..., :3] * 12.92, 1.055 * np.maximum(a[..., :3], 1e-6) ** (1 / 2.4) - .055); hole = np.uint8(al < .04); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); yy, xx = np.nonzero(hole == 0); idx[lab[yy, xx]] = yy * al.shape[1] + xx; rgb = rgb.reshape(-1, 3)[idx[lab]]; one = np.zeros((len(h['P']), len(use))); one[:, headb] = 1
    hm_ = mt('hair', pbrMetallicRoughness=dict(baseColorTexture=tex(np.uint8(np.clip(np.dstack([rgb[..., ::-1], al]), 0, 1) * 255 + .5), 92), metallicFactor=0, roughnessFactor=.42), alphaMode='MASK', alphaCutoff=.35, doubleSided=True); meshes.append(g.mesh('hair', h['P'], h['N'], h['UV'], h['F'], one, hm_)); tris['hair'] = len(h['F'])
    # ---- eyes: one glossy ball each with the iris painted behind the cornea (the game's shader sinks it), dark where the lids lie on it
    e = np.load(D + 'eyes.npz'); eye = read('eye.png'); r = K['eye']; Y, X = np.mgrid[0:r, 0:r]; X, Y = (X + .5) / r * 2 - 1, 1 - (Y + .5) / r * 2; rad = np.hypot(X, Y); ang = rad * 75; LI = 23.; im = cv2.resize(eye, (r * 2 if r > 256 else 512, r if r > 256 else 256), interpolation=cv2.INTER_AREA); hh, ww = im.shape[:2]; ux, uy = X / np.maximum(rad, 1e-6), Y / np.maximum(rad, 1e-6); q = ang / 110; s1 = cv2.remap(im, np.float32((.25 + .25 * q * ux) * ww), np.float32((.5 - .5 * q * uy) * hh), cv2.INTER_LINEAR); q = np.sin(np.radians(np.minimum(ang, LI))) / np.sin(np.radians(LI)); s2 = cv2.remap(im, np.float32((.75 + .245 * q * ux) * ww), np.float32((.5 - .49 * q * uy) * hh), cv2.INTER_LINEAR); mix = np.clip((ang - LI + .6) / 1.8, 0, 1)[..., None]; hole = np.clip((float(d.get('eyes', {}).get('pupil', 1.75)) * 1.13 / eyes.R_IRIS - q) / .035 + .5, 0, 1)[..., None]; s2 = s2 * (1 - hole) + np.array([5, 6, 9]) * hole; im = np.uint8(s2 * (1 - mix) + s1 * mix); PP, UU, FF, WW, CC, NN = [], [], [], [], [], []; nv = 0; SV, SQ = e['shell_V'].astype(float), e['shell_Q']; f = tri(SQ); an = np.degrees(np.arctan2(np.hypot(SV[:, 0], SV[:, 1]), SV[:, 2])); f = f[(an[f] < 74).all(1)]
    for i, ce in enumerate(e['centre']):
        P = SV * float(e['scale']) + ce; nr = np.zeros_like(P); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(nr, f[:, a], fn) for a in range(3)]; nr = _n(nr); nr = nr * np.sign((nr * (P - ce)).sum(1).mean()); az = np.arctan2(SV[:, 1], SV[:, 0]); uv = np.c_[.5 + .5 * an / 75 * np.cos(az), .5 - .5 * an / 75 * np.sin(az)]; ids = range(42, 48) if i == 0 else range(36, 42); lid = L[list(ids)]; upy = np.polyval(np.polyfit(lid[[0, 1, 2, 3], 0], lid[[0, 1, 2, 3], 1], 2), P[:, 0]); loy = np.polyval(np.polyfit(lid[[0, 5, 4, 3], 0], lid[[0, 5, 4, 3], 1], 2), P[:, 0]); sh = 1 - .62 * np.exp(-np.clip(upy - P[:, 1], 0, 1) / .0022) - .30 * np.exp(-np.clip(P[:, 1] - loy, 0, 1) / .0014); edge = np.clip(np.minimum(P[:, 0] - lid[:, 0].min(), lid[:, 0].max() - P[:, 0]) / .006, 0, 1); sh = np.clip(sh * (.55 + .45 * edge), .12, 1)
        s_, u2, f2 = weld(P, f, uv[f]); f2 = simplify(P[s_], np.c_[nr[s_], u2], [.6, .6, .6, .1, .1], f2, max(60, K['small'] // 6), .01); f2, s2, u2 = compact(f2, s_, u2); w = np.zeros((len(s2), len(use))); w[:, new[names.index('left_eye' if i == 0 else 'right_eye')]] = 1; PP.append(P[s2]); NN.append(nr[s2]); UU.append(u2); WW.append(w); CC.append(np.repeat(sh[s2][:, None], 3, 1)); FF.append(f2 + nv); nv += len(s2)
    em = mt('eye', pbrMetallicRoughness=dict(baseColorTexture=tex(im, 92), metallicFactor=0, roughnessFactor=.08)); meshes.append(g.mesh('eyes', np.concatenate(PP), np.concatenate(NN), np.concatenate(UU), np.concatenate(FF), np.concatenate(WW), em, np.concatenate(CC))); tris['eyes'] = sum(len(f) for f in FF)
    # ---- skeleton and scene
    JN = J[use]; base = len(g.j['nodes']); kids = {a: [] for a in range(len(use))}; root = None
    for a, i in enumerate(use):
        p = par[i]
        if p < 0: root = a
        else: kids[new[p]].append(a)
    for a, i in enumerate(use): t = JN[a] - (JN[new[par[i]]] if par[i] >= 0 else 0); nd = dict(name=BONES[names[i]], translation=[float(x) for x in t]); nd.update(dict(children=[base + c_ for c_ in kids[a]]) if kids[a] else {}); g.j['nodes'].append(nd)
    ib = np.tile(np.eye(4), (len(use), 1, 1)); ib[:, :3, 3] = -JN; g.j['skins'].append(dict(joints=[base + a for a in range(len(use))], inverseBindMatrices=g.acc(np.float32(ib.transpose(0, 2, 1).reshape(-1, 16)), 'MAT4', 5126, target=None), skeleton=base + root)); top = [base + root]
    for m in meshes: g.j['nodes'].append(dict(name=g.j['meshes'][m]['name'], mesh=m, skin=0)); top.append(len(g.j['nodes']) - 1)
    g.j['nodes'].append(dict(name='Bip01', children=[base + root])); g.j['nodes'].append(dict(name=name.split('_')[0], children=top[1:] + [len(g.j['nodes']) - 1])); g.j['scenes'][0]['nodes'] = [len(g.j['nodes']) - 1]; os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True); g.save(path)
    print(json.dumps(dict(lod=lod, triangles=sum(tris.values()), parts=tris, cards=h['cards'], draws=len(meshes), bones=len(use), vertices=sum(g.j['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'] for m in g.j['meshes']), gpu_mb=round(sum(a * b * 4 * 4 / 3 for a, b in size) / 1e6, 1), file_mb=round(os.path.getsize(path) / 1e6, 2), pictures=size)))
if __name__ == '__main__': main()
