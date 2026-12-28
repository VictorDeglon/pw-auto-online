#!/usr/bin/env python3
"""The game's version of a built person:  python3 game.py NAME OUT.glb [--lod 0|1|2]  -> one .glb in at most four draws (skin, clothes, hair, eyes) on the game's Biped bone names, and a line with what it costs.
Shape is simplified (simplify.mjs), and what is lost (folds, seams, pores) goes into normal maps baked here from the full mesh and the height maps. Plain numpy: no Blender, no paths in the file."""
import sys, os, json, struct, subprocess, tempfile, numpy as np, cv2, gnm, cards, measure, eyes, rig, net
from raster import paint
from person import OUT, normals
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree as cKDTree_
HERE = os.path.dirname(os.path.abspath(__file__)); _n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
#           triangles: head, hands and neck, clothes, eye;  textures: skin colour, skin normal, clothes colour, clothes normal, hair
LODS = [dict(head=8000, hands=3400, arms=1500, cloth=18600, small=2000, skin=1024, skinN=1024, cloths=1536, clothN=1024, hair=1024, eye=512), dict(head=2500, hands=1000, arms=420, cloth=5700, small=500, skin=512, skinN=512, cloths=1024, clothN=512, hair=512, eye=256), dict(head=1000, hands=360, arms=0, cloth=2100, small=140, skin=256, skinN=256, cloths=512, clothN=256, hair=256, eye=128)]
TEX = {'jacket': (0, 0, .5, .5), 'jeans': (.5, 0, .5, .5), 'henley': (0, .5, .5, .5), 'boots': (.5, .5, .25, .25), 'collar': (.75, .5, .25, .125), 'flaps': (.75, .625, .125, .0625), 'belt': (.5, .75, .25, .0625), 'loops': (.875, .625, .0625, .0625)}  # x, y, w, h in the clothes' one picture; hard parts share plain swatches below
SWATCH = {'buttons': (.80, .80), 'buckle': (.85, .80), 'studs': (.90, .80)}
BONES = {'hips': 'Bip01 Pelvis', 'spine_1': 'Bip01 Spine', 'spine_2': 'Bip01 Spine1', 'spine_3': 'Bip01 Spine2', 'neck': 'Bip01 Neck', 'head': 'Bip01 Head', 'left_eye': 'EyeL', 'right_eye': 'EyeR'}
for s, S, M in (('left', 'L', 'Left'), ('right', 'R', 'Right')):
    BONES.update({f'{s}_shoulder': f'Bip01 {S} Clavicle', f'{s}_arm': f'Bip01 {S} UpperArm', f'{s}_elbow': f'Bip01 {S} Forearm', f'{s}_hand': f'Bip01 {S} Hand', f'{s}_leg': f'Bip01 {S} Thigh', f'{s}_knee': f'Bip01 {S} Calf', f'{s}_foot': f'Bip01 {S} Foot', f'{s}_toe_base': f'Bip01 {S} Toe0'})
    for f in ('thumb', 'index', 'middle', 'ring', 'pinky'): BONES.update({f'{s}_hand_{f}_{i}': f'{M}Hand{f.title()}{i}' for i in (1, 2, 3)})
tri = lambda Q: np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q
triuv = lambda U: np.concatenate([U[:, [0, 1, 2]], U[:, [0, 2, 3]]]) if U.shape[1] == 4 else U
def trim(k, P, f, u, w, sewn):
    """What is sewn to a garment goes where the garment went when it was ironed and let out: sewn[garment] = points before and after, normals, weights. Buttons (the jacket's) and studs (the shirt's) sit on it in one piece; the collar lies over jacket and flaps."""
    from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix, csgraph
    A, B, N, W = sewn['henley' if k == 'studs' else 'jacket']; T = cKDTree(A)
    def moved(X, n=4): d, i = T.query(X, n); q = 1 / (d + .001); q /= q.sum(1, keepdims=True); return ((B - A)[i] * q[..., None]).sum(1), i, q
    if k in ('flaps', 'collar'):
        P = P + moved(P)[0]; P = rig.clear(P, B, N, .0016 if k == 'flaps' else .0022)
        if k == 'collar' and 'flaps' in sewn: # (only its falling tips are near them)
            Fp, Fn = sewn['flaps'][1:3]; _, i = T.query(Fp); out = (Fn * N[i]).sum(1) > .3; P = rig.clear(P, Fp[out], N[i][out], .0024) if out.any() else P
        return P, f, u, w
    _, lab = csgraph.connected_components(coo_matrix((np.ones(len(f) * 2), (f[:, [0, 1]].ravel(), f[:, [1, 2]].ravel())), (len(P),) * 2), directed=False); P, w = P.copy(), w.copy(); keep = np.ones(len(f), bool)
    flap = None
    if k == 'buttons' and 'flaps' in sewn: a_, b_, n_, w_ = sewn['flaps']; o = (n_ * N[T.query(a_)[1]]).sum(1) > .3; flap = a_[o], b_[o], n_[o], w_[o], cKDTree(a_[o])
    for c in np.unique(lab[f[:, 0]]):
        m = lab == c; mid = P[m].mean(0); on = flap if flap and flap[4].query(mid)[0] < .012 else (A, B, N, W, T); d, i = on[4].query(mid, 4); q = 1 / (d + .001); q /= q.sum(); at = q @ on[1][i]; n = q @ on[2][i]; n /= np.linalg.norm(n)
        X = P[m] - mid; ax = np.linalg.svd(X, full_matrices=False)[2][2]; ax = ax * np.sign(ax @ n or 1); v, co = np.cross(ax, n), ax @ n; X = X + np.cross(v, X) + np.cross(v, np.cross(v, X)) / (1 + co)  # its flat side to the cloth
        X = X + mid + q @ (on[1] - on[0])[i]; r = np.linalg.norm(X - X.mean(0), axis=1).max(); nb = on[1][np.linalg.norm(on[1] - at, axis=1) < r * 1.15]; X = X + n * (.0002 + max(0, ((nb - at) @ n).max() if len(nb) else 0) - ((X - at) @ n).min()); P[m] = X; w[m] = q @ on[3][i]
        if k == 'buttons' and 'collar_' in sewn and sewn['collar_'].query(X.mean(0))[0] < .008: keep &= ~m[f[:, 0]]  # under the collar: it only pokes through
    if (~keep).any(): print('buttons under the collar', int((~keep).sum()), 'triangles left out')
    return P, f[keep], u[keep], w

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
# the face shapes a person carries up close, each a mix of the 68 OpenXR ones; _l and _r are their own left and right
FACE = {'blink_l': {'eyes_closed_l': 1}, 'blink_r': {'eyes_closed_r': 1}, 'squint': {'lid_tightener': .8, 'cheek_raiser': .5}, 'wide': {'upper_lid_raiser': 1}, 'down': {'eyes_look_down': 1}, 'brow_up': {'inner_brow_raiser': .9, 'outer_brow_raiser': 1}, 'brow_down': {'brow_lowerer': 1},
        'smile': {'lip_corner_puller': .8, 'cheek_raiser': .45, 'dimpler': .2}, 'frown': {'lip_corner_depressor': .8, 'chin_raiser_b': .3, 'chin_raiser_t': .3}, 'jaw': {'jaw_drop': 1}, 'ee': {'lip_stretcher': .7, 'lower_lip_depressor': .35, 'upper_lip_raiser': .2}, 'oo': {'lip_pucker': .8, 'lip_funneler': .35}, 'press': {'lip_pressor': .8, 'lip_suck': .45}, 'ff': {'lip_suck_lb': .9, 'lip_suck_rb': .9, 'upper_lip_raiser': .3}, 'sneer': {'nose_wrinkler': .7, 'upper_lip_raiser': .5}}
def shapes(d, k, V, centre):
    """{name: movement of every body vertex, metres}. What the resting face already does is taken off, so that a closed lid closes and no further."""
    E = gnm.face_shapes(); rest = d.get('expression', {}); full = lambda n: [x for x in E if x == n or (x.startswith(n + '_') and x[len(n) + 1:] in ('l', 'r', 'lb', 'lt', 'rb', 'rt'))]; o = {}
    for name, mix in FACE.items(): o[name] = sum(w * E[x] for n, w in mix.items() for x in full(n)) * k
    # a blink closes these eyes, however wide they are, and the lid slides over the ball, not through it
    f = PchipInterpolator(eyes.PROFILE[:, 0], eyes.PROFILE[:, 1]); sk = gnm.body()['G']['skin_exterior'] > .5; gap = lambda A, i: (A[i[1:3], 1].mean() - A[i[4:6], 1].mean())
    for s_, ids, c in (('l', np.arange(42, 48), centre[0]), ('r', np.arange(36, 42), centre[1])):
        m = o['blink_' + s_] - k * rest.get(f'lid_tightener_{s_}', 0) * E[f'lid_tightener_{s_}']; g0, g1 = gap(measure.lm(V), ids), gap(measure.lm(V + m), ids); t = float(np.clip((g0 - .0002) / max(1e-5, g0 - g1), .8, 2.2)); m = m * t; print(f'blink_{s_}: {g0 * 1000:.1f} mm open, shape made {t:.2f} times as large')
        P = V + m; q = P - c; r = np.linalg.norm(q, axis=1); an = np.degrees(np.arccos(np.clip(q[:, 2] / np.maximum(r, 1e-9), -1, 1))); lid = sk & (r < .024) & (an < 65) & (np.linalg.norm(m, axis=1) > 3e-4); need = f(np.minimum(an, 180)) * k / 1000 + .00045; push = np.where(lid, np.clip(need - r, 0, .004), 0); m = m + q / np.maximum(r, 1e-9)[:, None] * push[:, None]; o['blink_' + s_] = m
    return o
class Glb:
    def __init__(s, up=0.): s.up = up; s.b, s.j = bytearray(), dict(asset=dict(version='2.0', generator='people/game.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], skins=[], extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp', 'KHR_mesh_quantization'])
    def view(s, d, target=None): s.b += b'\0' * (-len(s.b) % 4); v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d)); v.update(dict(target=target) if target else {}); s.b += d; s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, kind, comp, norm=False, target=34962, box=False):
        w = a.shape[1] * a.itemsize if a.ndim > 1 else a.itemsize
        if target == 34962 and w % 4: a = np.pad(a, ((0, 0), (0, (4 - w % 4) // a.itemsize)))
        v = s.view(np.ascontiguousarray(a).tobytes(), target)
        if target == 34962 and w % 4: s.j['bufferViews'][v]['byteStride'] = a.shape[1] * a.itemsize
        x = dict(bufferView=v, componentType=comp, count=len(a), type=kind); x.update(dict(normalized=True) if norm else {}); x.update(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if box else {}); s.j['accessors'].append(x); return len(s.j['accessors']) - 1
    def sparse(s, a):
        """[n, 3] floats of which most are zero: only the others are stored."""
        i = np.where(np.abs(a).max(1) > 0)[0]; i = i if len(i) else np.array([0]); v = a[i].astype(np.float32); x = dict(componentType=5126, count=len(a), type='VEC3', min=np.minimum(v.min(0), 0).tolist(), max=np.maximum(v.max(0), 0).tolist(), sparse=dict(count=len(i), indices=dict(bufferView=s.view(i.astype(np.uint16).tobytes()), componentType=5123), values=dict(bufferView=s.view(v.tobytes())))); s.j['accessors'].append(x); return len(s.j['accessors']) - 1
    def tex(s, data): s.j['images'].append(dict(bufferView=s.view(data), mimeType='image/webp')); s.j['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.j['images']) - 1)))); return dict(index=len(s.j['textures']) - 1)
    def mesh(s, name, P, N, UV, F, W, mat, colour=None, morphs=None, tangent=None):
        i, w = top4(W); a = dict(POSITION=s.acc((P + [0, s.up, 0]).astype(np.float32), 'VEC3', 5126, box=True), NORMAL=s.acc(np.int8(np.round(np.clip(_n(N), -1, 1) * 127)), 'VEC3', 5120, True), TEXCOORD_0=s.acc(np.uint16(np.clip(UV, 0, 1) * 65535 + .5), 'VEC2', 5123, True), JOINTS_0=s.acc(i, 'VEC4', 5121), WEIGHTS_0=s.acc(w, 'VEC4', 5121, True))
        if colour is not None: a['COLOR_0'] = s.acc(np.uint8(np.clip(np.c_[colour, np.ones(len(colour))], 0, 1) * 255 + .5), 'VEC4', 5121, True)
        if tangent is not None: a['TANGENT'] = s.acc(np.int8(np.round(np.c_[np.clip(tangent, -1, 1), np.ones(len(tangent))] * 127)), 'VEC4', 5120, True)
        f = F.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel(); s.j['meshes'].append(dict(name=name, primitives=[dict(attributes=a, indices=s.acc(f, 'SCALAR', 5123 if f.itemsize == 2 else 5125, target=34963), material=mat)]))
        if morphs: s.j['meshes'][-1]['primitives'][0]['targets'] = [dict(POSITION=s.sparse(p), **(dict(NORMAL=s.sparse(q)) if q is not None else {})) for p, q in morphs.values()]; s.j['meshes'][-1].update(weights=[0.] * len(morphs), extras=dict(targetNames=list(morphs)))
        return len(s.j['meshes']) - 1
    def save(s, path): s.b += b'\0' * (-len(s.b) % 4); s.j['buffers'] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + s.b)

def close_teeth(V, Q, pt, N):
    """The body's teeth stand apart: each is widened along the jaw until it meets its neighbours. Returns the faces that can ever be seen (not their backs, not the last molars)."""
    from scipy.sparse import coo_matrix, csgraph
    q = Q[pt == 5]; e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]]]); lab = csgraph.connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V),) * 2), directed=False)[1]; u = np.unique(q); ks = np.unique(lab[u]); T = [u[lab[u] == k] for k in ks]; C = np.array([V[t].mean(0) for t in T]); cut = np.sort(C[:, 1])[len(C) // 2 - 1:len(C) // 2 + 1].mean(); far = C[:, 2].min() + .010
    for row in (C[:, 1] > cut, C[:, 1] <= cut):
        i = np.where(row)[0]; mid = np.array([0, C[i, 2].min() + .02]); i = i[np.argsort(np.arctan2(C[i, 0], C[i, 2] - mid[1]))]; p = C[i][:, [0, 2]]; tg = _n(np.gradient(p, axis=0)); w = np.array([np.ptp((V[T[a]][:, [0, 2]] - c) @ t) for a, c, t in zip(i, p, tg)]); d = np.linalg.norm(np.diff(p, axis=0), axis=1); f = np.ones(len(i))
        for _ in range(30): gap = d - (w[1:] * f[1:] + w[:-1] * f[:-1]) / 2; g = np.r_[gap[0], np.minimum(gap[1:], gap[:-1]), gap[-1]]; f = np.clip(f + .5 * (g + .0002) / w, 1, 1.6)
        for a, c, t, k in zip(i, p, tg, f): x = V[T[a]][:, [0, 2]] - c; V[T[a]] += ((x @ t)[:, None] * t * (k - 1))[:, [0, 0, 1]] * [1, 0, 1]
    c = V[Q].mean(1); n = N[Q].mean(1); return (pt == 5) & (c[:, 2] > far) & ((n * _n((c - [0, 0, C[:, 2].min() + .02]) * [1, 0, 1])).sum(1) > -.25)
def main():
    name, path = sys.argv[1:3]; lod = int(sys.argv[sys.argv.index('--lod') + 1]) if '--lod' in sys.argv else 0; K = LODS[lod]; D = f'{OUT}/{name}/'; d = json.load(open(D + 'person.json')); z = np.load(D + 'body.npz'); V, Q, UV, pt, N, J, L = (z[k].astype(float) if z[k].dtype.kind == 'f' else z[k] for k in ('V', 'Q', 'UV', 'part', 'N', 'J', 'L')); k_ = float(z['scale']); hide = np.load(D + 'hide.npy') if os.path.exists(D + 'hide.npy') else np.zeros(len(Q), bool); b = gnm.body(); names = b['joints']; par = b['joint_parent_indices']; W = b['skinning_weights'].T.copy(); W64 = W.copy(); tl = rig.Tailor(d, J, names); V = tl.at(V, W64); J = tl.J; N = normals(V, Q) if tl.on else N
    # bones: the fourth finger joints are tips and go to the third
    use = [i for i, n in enumerate(names) if n in BONES]; new = {i: a for a, i in enumerate(use)}; to = np.array([new[i] if i in new else new[par[i]] for i in range(64)]); R = np.zeros((len(W), len(use))); [np.add.at(R, (slice(None), to[i]), W[:, i]) for i in range(64)]; W = R; JN = J[use]; bn = [BONES[names[i]] for i in use]; W, extra = rig.split(V, W, bn, JN)
    def squeeze(w): r_ = np.zeros((len(w), len(use))); [np.add.at(r_, (slice(None), to[i]), w[:, i]) for i in range(64)]; return r_
    g = Glb(tl.up); headb = new[names.index('head')]; read = lambda f: cv2.imread(D + f, -1)
    # ---- skin: the head's picture on top, a strip under it with the hands and the throat, and plain corners for the mouth's inside
    S = K['skin']; H = S * 8 // 5; at_ = lambda y: y * 1.25 / 1.6; c = V[Q].mean(1); show = ~hide; isarm = W64[:, [i for i, n_ in enumerate(names) if n_.endswith(('_arm', '_elbow')) or '_hand' in n_]].sum(1)[Q].mean(1) > .5; hand = (pt == 1) & show & (np.abs(c[:, 0]) > .45); neck = (pt == 1) & show & ~hand; bare = (pt == 1) & hide & isarm & (np.abs(c[:, 0]) > .27) & (lod < 2); head = pt == 0; inn = np.isin(pt, (2, 3, 4, 5)); U2 = np.zeros_like(UV); U2[head] = (UV[head] - [0, .5]) * 2 * [1, 1] ; U2[head] = np.stack([U2[head][..., 0], (1 - U2[head][..., 1]) / 1.6], -1); crops = []
    for m, x0, w, y0_, h_ in ((hand, 0., .70, at_(.805), at_(.17)), (neck, .71, .28, at_(.805), at_(.17)), (bare, .005, .99, .79, .20)):
        if not m.any(): continue
        u = UV[m].reshape(-1, 2); lo, hi = u.min(0) - .004, u.max(0) + .004; q = (UV[m] - lo) / (hi - lo); U2[m] = np.stack([x0 + q[..., 0] * w, y0_ + (1 - q[..., 1]) * h_], -1); crops.append((lo, hi, x0, w, y0_, h_))
    for i, p in enumerate((2, 3, 4, 5)): U2[pt == p] = [.02 + .04 * i, at_(.99)]
    def sheet(kind, n):
        h = n * 8 // 5; a = read(f'head_{kind}.png'); o = np.zeros((h, n) + a.shape[2:], a.dtype); o[:n] = area(a, n); body = read(f'body_{kind}.png'); m = body.shape[0]
        for lo, hi, x0, w, yy_, hh_ in crops: s = body[max(0, int((1 - hi[1]) * m)):int((1 - lo[1]) * m), int(lo[0] * m):int(hi[0] * m)]; y0, y1, xa, xb = int(yy_ * h), int((yy_ + hh_) * h), int(x0 * n), int((x0 + w) * n); o[y0:y1, xa:xb] = area(s, xb - xa, y1 - y0)
        return o
    col = sheet('colour', S)
    for i, rgb in enumerate(((36, 13, 12), (74, 34, 32), (88, 42, 40), (142, 129, 108))): col[int(at_(.98) * H):int(at_(1.) * H), int((.02 + .04 * i) * S) - S // 60:int((.02 + .04 * i) * S) + S // 60] = rgb[::-1]
    far_ = np.zeros((len(V), 4))
    if lod: # from afar the short hairs are paint on the skin, which they thicken
        hq = np.where(head)[0]; hv = np.unique(Q[hq]); far_[hv] = cards.fuzz(D, V[hv]); pa = np.zeros((H, S), np.float32); de = far_[Q[hq], 3].mean(1)
        for q_, x in zip(np.int32(np.round(U2[hq] * [S, S * 1.6] * 16)), de):
            if x > .02: cv2.fillConvexPoly(pa, q_, float(x), cv2.LINE_8, 4)
        pa = cv2.GaussianBlur(cv2.dilate(pa, np.ones((3, 3))), (0, 0), S / 500)[..., None] * .9; hd_ = d.get('hair', {}); gr = float(hd_.get('grey', 0) or 0); tn = np.array(cards.tone(hd_.get('melanin', .8), hd_.get('redness', .3))) * .75 * (1 - gr) + .11 * gr; tn = np.where(tn < .0031308, tn * 12.92, 1.055 * np.maximum(tn, 1e-6) ** (1 / 2.4) - .055) * 255; col = np.uint8(np.clip(col * (1 - pa) + tn[::-1] * pa + .5, 0, 255)); print('short hair painted', round(float(pa.mean()), 4))
    lin_ = np.unique(Q[pt == 2]); mc = L[48:68].mean(0) - [0, 0, .012]; rim_ = np.exp(-(np.min(np.linalg.norm(V[lin_][:, None] - L[None, 60:68], axis=2), 1) / .004) ** 2); V[lin_] += (mc - V[lin_]) * (.16 * (1 - rim_))[:, None]  # or a smile pushes it through the skin
    parts = []; E = gnm.face_shapes(); face = np.stack([np.linalg.norm(sum(E[n] for n in E if t in n), axis=1) for t in ('lid', 'brow', 'lip', 'jaw')], 1); face /= face.max(0) + 1e-9
    seen = close_teeth(V, Q, pt, N); N[np.unique(Q[pt == 5])] = normals(V, Q)[np.unique(Q[pt == 5])]
    for m, tgt, er in ((head, K['head'], .004), (hand | neck | bare, K['hands'] + K['arms'] * bool(bare.any()), .01), *((seen if p == 5 else pt == p, int(K['small'] * q), e) for p, q, e in ((2, .08, .08), (3, .08, .06), (4, .05, .06), (5, .36, .03)))):
        src, uv, F = weld(V, tri(Q[m]), triuv(U2[m])); A = np.c_[N[src], uv * [1, 1.6], face[src]]; F = simplify(V[src], A, [.5, .5, .5, .4, .4, .5, .4, .5, .2], F, tgt, er * (1 + 3 * lod)); parts.append((src, uv, F, m)); print('skin part', len(F))
    src = np.concatenate([p[0] for p in parts]); uv = np.concatenate([p[1] for p in parts]); F = np.concatenate([p[2] + sum(len(q[0]) for q in parts[:i]) for i, p in enumerate(parts)]); openF = len(F)
    cf = V[src][F].mean(1); hb = os.path.exists(D + 'cloth_jacket.npz') & (np.abs(cf[:, 0]) > .15) & (np.abs(cf[:, 0]) < .42)  # the tops of his shoulders
    if bare.any(): hb |= cKDTree_(c[bare]).query(cf)[0] < cKDTree_(c[head | hand | neck]).query(cf)[0]
    F = np.r_[F[~hb], F[hb]]; openF = int((~hb).sum())  # what only shows without the jacket goes last
    F, src, uv = compact(F, src, uv); m = head | hand | neck | bare; n = K['skinN']; hm = sheet('height', n).astype(np.float32) / 65535 - .5
    pad = np.zeros((n * 8 // 5, n * 8 // 5), np.float32); pad[:, :n] = hm; sx = lambda U: np.stack([U[..., 0] / 1.6, 1 - U[..., 1]], -1); nm = bake(V, N, tri(Q[m]), sx(triuv(U2[m])), V[src], N[src], F, sx(uv), pad, 4., n * 8 // 5, 1.4)[:, :n]
    orm = area(sheet('orm', S), S // 2, H // 2);
    for i, (ao, ro) in enumerate(((.12, .45), (.30, .35), (.30, .42), (.30, .34))): q_ = S // 2; orm[int(at_(.98) * (H // 2)):int(at_(1.) * (H // 2)), int((.02 + .04 * i) * q_) - q_ // 60:int((.02 + .04 * i) * q_) + q_ // 60] = (0, int(ro * 255), int(ao * 255))  # little light gets into a mouth
    mt = lambda nme, **k: (g.j['materials'].append(dict(name=nme, **k)), len(g.j['materials']) - 1)[1]; T = {}; size = []
    def tex(a, q=88): size.append(a.shape[:2]); return g.tex(webp(a, q))
    t_o = tex(orm); sk = mt('skin', pbrMetallicRoughness=dict(baseColorTexture=tex(col, 90), metallicRoughnessTexture=t_o, metallicFactor=0), normalTexture=tex(to8(nm), 90), occlusionTexture=t_o); MO = shapes(d, k_, V, np.load(D + 'eyes.npz')['centre']) if lod == 0 else {}; cut_ = lambda a, e: np.where(np.abs(a).max(1, keepdims=True) > e, a, 0); MN = {k: normals(V + v, Q) - N for k, v in MO.items()}
    sunk = N[src] * (.009 * lod ** 1.5 * np.clip((J[names.index('neck')][1] + .012 - V[src, 1]) / .025, 0, 1) * (np.abs(V[src, 0]) < .22))[:, None]; meshes = [g.mesh('skin', V[src] - sunk + N[src] * np.linalg.norm(far_[src, :3], axis=1)[:, None] * .5, N[src], uv, F, W[src], sk, morphs={k: (cut_(v[src], 4e-5), cut_(MN[k][src], .02)) for k, v in MO.items()})]; tris = {'skin': len(F)}; g.j['meshes'][-1].setdefault('extras', {})['open'] = openF * 3
    if lod == 0: # hair too short for strips: said point by point, grown by the game
        fz = cards.fuzz(D, V[src] - sunk); fz[~np.isin(np.arange(len(src)), np.unique(F[:len(parts[0][2])]))] = 0; hd_ = d.get('hair', {}); g.j['meshes'][-1]['primitives'][0]['attributes']['_FUZZ'] = g.acc(np.int8(np.round(np.clip(np.c_[fz[:, :3] / cards.FUZZ, fz[:, 3]], -1, 1) * 127)), 'VEC4', 5120, True); g.j['materials'][sk]['extras'] = dict(hair=[round(float(x), 4) for x in cards.tone(hd_.get('melanin', .8), hd_.get('redness', .3))], grey=float(hd_.get('grey', 0) or 0)); print('fuzz', int((fz[F[:len(parts[0][2])]][..., 3].sum(1) > .05).sum()), 'triangles')
    # ---- clothes: every garment in its corner of one picture
    from scipy.sparse import csr_matrix
    n = K['cloths']; nn = K['clothN']; cc = np.full((n, n, 3), 90, np.uint8); cn = np.zeros((nn, nn, 3), np.float32); cn[..., 2] = 1; co = np.full((n // 2, n // 2, 3), (0, 200, 255), np.uint8); fl = [f for f in os.listdir(D) if f.startswith('cloth_')]; first = ['cloth_henley.npz', 'cloth_jacket.npz', 'cloth_flaps.npz', 'cloth_collar.npz']; fl.sort(key=lambda f: (first.index(f) if f in first else 9, f)); sewn = {}; ON = {'buttons': 'jacket', 'studs': 'henley', 'flaps': 'jacket', 'collar': 'jacket'}; C = {f[6:-4]: np.load(D + f) for f in fl}; big = {k: len(v['F']) for k, v in C.items() if k in TEX}; st = sum(big.values()); OUT_ = {'cloth': [[], [], [], [], [], []], 'jacket': [[], [], [], [], [], []]}; coat = None; lay = [(V[np.unique(Q[pt == 1])], N[np.unique(Q[pt == 1])])]
    share = {'jacket': .40, 'jeans': .26, 'henley': .26, 'boots': .11, 'collar': .05, 'belt': .02, 'flaps': .02, 'loops': .01}
    if 'buttons' in C and 'collar' in C:  # a button that sits under the collar only pokes through it
        from scipy.sparse import coo_matrix, csgraph; from scipy.spatial import cKDTree as KD; v = dict(C['buttons']); f, P = v['Q'], v['V']; _, lab = csgraph.connected_components(coo_matrix((np.ones(len(f) * 2), (f[:, [0, 1]].ravel(), f[:, [1, 2]].ravel())), (len(P),) * 2), directed=False); mid = np.array([P[lab == i].mean(0) for i in range(lab.max() + 1)]); near = KD(C['collar']['V']).query(mid)[0] < 0; keep = ~near[lab[f[:, 0]]]; v['Q'], v['uv'] = f[keep], v['uv'][keep]; C['buttons'] = v; print('buttons left out', int(near.sum()))
    deep = []
    for k, v in C.items():
        P, f, u = v['V'].astype(float), v['Q'], v['uv'].astype(float); w = np.asarray(csr_matrix((v['S_data'], v['S_ind'], v['S_ptr']), (len(P), len(V))) @ W64); P0 = P = tl.at(P, w); P = rig.clear(P, *lay[-1], .0055 if k == 'jacket' else .0022) if tl.on and k in ('henley', 'jacket') else P
        if k == 'jacket':
            in_ = [lay[-1]] + [(lambda q, wq, fq: (tl.at(q, wq), net.normals(tl.at(q, wq), fq)))(C[o]['V'].astype(float), np.asarray(csr_matrix((C[o]['S_data'], C[o]['S_ind'], C[o]['S_ptr']), (len(C[o]['V']), len(V))) @ W64), C[o]['Q']) for o in ('jeans', 'belt', 'loops') if o in C]
            Q_ = net.iron(P, f); m_ = net.smooth((np.linalg.norm(Q_ - P, axis=1) - .0005) / .002); P = Q_
            for r_ in range(3):
                for l_ in in_: P = P + (rig.clear(P, *l_, .0065) - P) * m_[:, None]
                if r_ < 2: P = net.even(P, f, m_, 6)
        if k == 'henley' and 'jacket' in C: P = net.tuck(P, f, C['jacket']['V'].astype(float)); P = rig.clear(P, V, N, .0022)
        if ON.get(k) in sewn: P, f, u, w = trim(k, P, f, u, w, sewn)
        w0 = w; w = rig.split(P, squeeze(w), bn, JN)[0]; vn = np.zeros_like(P); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(vn, f[:, i], fn) for i in range(3)]; vn = _n(vn); under = np.zeros(len(f), bool)
        if k == 'henley': lay.append((P, vn))
        if k in ('henley', 'jacket', 'flaps'): sewn[k] = (P0, P, vn, w0)
        if k == 'collar': from scipy.spatial import cKDTree as KD; sewn['collar_'] = KD(P)
        if k in ('henley', 'jeans', 'belt'): deep.append((P, vn))
        x0, y0, ww, hh = TEX.get(k, SWATCH.get(k, (.9, .9)) + (.02, .02))
        if lod and k == 'boots' and 'plan' in v: keep = v['panel'] < 3; f, u = f[keep], u[keep]  # no laces from afar
        if k == 'henley' and 'jacket' in C: shown = lambda fc: ((fc[:, 2] > -.01) & (np.abs(fc[:, 0]) < .15) | (fc[:, 1] > J[names.index('neck')][1] - .05) & (np.abs(fc[:, 0]) < .15)) & ((lod < 2) | (np.abs(fc[:, 0]) < .095))  # the rest of the shirt is under the jacket
        if k in SWATCH: u = np.zeros_like(u) + .5; rgb = np.clip(v['tint'], 0, 1); rgb = np.uint8(np.where(rgb < .0031, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055) * 255); cc[int(y0 * n):int((y0 + hh) * n), int(x0 * n):int((x0 + ww) * n)] = rgb[::-1]; co[int(y0 * n / 2):int((y0 + hh) * n / 2), int(x0 * n / 2):int((x0 + ww) * n / 2)] = (255 if k == 'buckle' else 0, 90 if k == 'buckle' else 110, 255)
        s_, uv, f2 = weld(P, f, u); tgt = K['small'] // 8 if k in SWATCH else int(K['cloth'] * share.get(k, .02)); f2 = simplify(P[s_], np.c_[vn[s_], uv], [.35, .35, .35, .3, .3], f2, tgt, (.06 if k in SWATCH else .04 if k == 'collar' else .015) * (1 + 3 * lod)); under = ~shown(P[s_][f2].mean(1)) if k == 'henley' and 'jacket' in C else np.zeros(len(f2), bool); f2, s2, uv2 = compact(f2, s_, uv); n2 = vn[s2]; PP, NN, UU, WW, FF, HH = OUT_['jacket' if k in ('jacket', 'collar', 'flaps', 'buttons') else 'cloth']; nv = sum(len(x) for x in PP)
        if k == 'jacket' and lod == 0: coat = net.net(P, f, w, J, names, bn); coat['back'] = np.minimum(*(net.room(coat['P'], *l_) for l_ in (lay[-1], (V, N))))
        if k in TEX:
            pw, ph = int(ww * n), int(hh * n); X, Y = int(x0 * n), int(y0 * n); cc[Y:Y + ph, X:X + pw] = area(read(f'{k}_colour.png'), pw, ph); co[Y // 2:(Y + ph) // 2, X // 2:(X + pw) // 2] = area(read(f'{k}_orm.png'), pw // 2, ph // 2) * np.array([0, 1, 1], np.uint8); r = int(max(ww, hh) * nn); im = bake(P, vn, f, u, P[s2], n2, f2, uv2, read(f'{k}_height.png').astype(np.float32) / 65535 - .5, 4., r); cn[int(y0 * nn):int(y0 * nn) + int(hh * nn), int(x0 * nn):int(x0 * nn) + int(ww * nn)] = _n(area(im, int(ww * nn), int(hh * nn)))
        PP.append(P[s2] + n2 * ((.0009 if k in ('jacket', 'jeans') else 0) + lod * (-.0018 if k == 'henley' else .0012 if k == 'jacket' else .0030 if k in ('flaps', 'buttons') else 0)) + (_n(P[s2] * [1, 0, 1] + [0, .05, 0]) * .0055 * lod if k == 'collar' else 0));  # coarse layers need more room between them
        NN.append(n2); UU.append(np.stack([x0 + (uv2[:, 0] * .996 + .002) * ww, y0 + (1 - uv2[:, 1] * .996 - .002) * hh], 1)); WW.append(w[s2]); FF.append(f2 + nv); HH.append(under); print(k, len(f2))
    t_o = tex(co); cl = mt('cloth', pbrMetallicRoughness=dict(baseColorTexture=tex(cc), metallicRoughnessTexture=t_o), normalTexture=tex(to8(cn), 90), occlusionTexture=t_o, doubleSided=True); 
    for part, (PP, NN, UU, WW, FF, HH) in OUT_.items():
        if not PP: continue
        F_, U_ = np.concatenate(FF), np.concatenate(HH); P_ = np.concatenate(PP); meshes.append(g.mesh(part, P_, np.concatenate(NN), np.concatenate(UU), np.r_[F_[~U_], F_[U_]], np.concatenate(WW), cl)); tris[part] = len(F_)
        if U_.any(): g.j['meshes'][-1]['extras'] = dict(open=int((~U_).sum()) * 3)  # how much of it shows with the jacket on
        if part == 'jacket' and coat: # the net the physics moves, and where on it each point of the jacket hangs (src/people/coat.js)
            ci, cb = net.hang(P_, coat); r_ = np.minimum.reduce([net.room(P_, *l_) for l_ in deep + [(V, N)]]); [np.minimum.at(coat['back'], ci[:, i_], np.where(cb[:, 2] < .004, r_ + .001, 9)) for i_ in range(3)]; print('room under it', np.round(np.percentile(coat['back'] * 1000, [5, 25, 50, 75]), 1), 'mm'); A_ = g.j['meshes'][-1]['primitives'][0]['attributes']; A_['_CI'] = g.acc(np.uint16(np.c_[ci, ci[:, :1]]), 'VEC4', 5123); A_['_CB'] = g.acc(np.float32(cb), 'VEC3', 5126); meshes.append(g.mesh('net', coat['P'], coat['N'], np.zeros((len(coat['P']), 2)), coat['F'], coat['W'], cl)); g.j['meshes'][-1]['primitives'][0]['attributes']['_FREE'] = g.acc(np.float32(coat['free'])[:, None], 'SCALAR', 5126); g.j['meshes'][-1]['primitives'][0]['attributes']['_BACK'] = g.acc(np.float32(coat['back'])[:, None], 'SCALAR', 5126)
    # ---- hair
    h = cards.make(D, d, lod, K['hair']); a = h['tex']; al = a[..., 3]; a[..., :3] *= 1.16; rgb = np.where(a[..., :3] <= .0031308, a[..., :3] * 12.92, 1.055 * np.maximum(a[..., :3], 1e-6) ** (1 / 2.4) - .055); hole = np.uint8(al < .04); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); yy, xx = np.nonzero(hole == 0); idx[lab[yy, xx]] = yy * al.shape[1] + xx; rgb = rgb.reshape(-1, 3)[idx[lab]]; one = np.zeros((len(h['P']), W.shape[1])); one[:, headb] = 1
    hm_ = mt('hair', pbrMetallicRoughness=dict(baseColorTexture=tex(np.uint8(np.clip(np.dstack([rgb[..., ::-1], al]), 0, 1) * 255 + .5), 92), metallicFactor=0, roughnessFactor=.42), alphaMode='MASK', alphaCutoff=.35, doubleSided=True); on = np.isfinite(h['follow'][:, 0]); hs = np.where((pt[:, None] == 0) & (b['G']['skin_exterior'][Q] > .5), Q, -1); hs = np.unique(hs[hs >= 0]); from scipy.spatial import cKDTree; dd, jj = cKDTree(V[hs]).query(h['follow'][on], 4); ww = 1 / (dd + 5e-4); ww /= ww.sum(1, keepdims=True)
    def with_face(v): a = np.zeros((len(on), 3)); a[on] = (v[hs][jj] * ww[..., None]).sum(1); return cut_(a, 4e-5)
    meshes.append(g.mesh('hair', h['P'], h['N'], h['UV'], h['F'], one, hm_, np.repeat(np.clip(h['C'] / 1.16, 0, 1)[:, None], 3, 1), morphs={k: (with_face(v), None) for k, v in MO.items()}, tangent=h['T'])); tris['hair'] = len(h['F'])
    # ---- eyes: one glossy ball each with the iris painted behind the cornea (the game's shader sinks it), dark where the lids lie on it
    e = np.load(D + 'eyes.npz'); eye = read('eye.png'); r = K['eye']; Y, X = np.mgrid[0:r, 0:r]; X, Y = (X + .5) / r * 2 - 1, 1 - (Y + .5) / r * 2; rad = np.hypot(X, Y); ang = rad * 75; LI = 23.; im = cv2.resize(eye, (r * 2 if r > 256 else 512, r if r > 256 else 256), interpolation=cv2.INTER_AREA); hh, ww = im.shape[:2]; ux, uy = X / np.maximum(rad, 1e-6), Y / np.maximum(rad, 1e-6); q = ang / 110; s1 = cv2.remap(im, np.float32((.25 + .25 * q * ux) * ww), np.float32((.5 - .5 * q * uy) * hh), cv2.INTER_LINEAR); q = np.sin(np.radians(np.minimum(ang, LI))) / np.sin(np.radians(LI)); s2 = cv2.remap(im, np.float32((.75 + .245 * q * ux) * ww), np.float32((.5 - .49 * q * uy) * hh), cv2.INTER_LINEAR); mix = np.clip((ang - LI + .6) / 1.8, 0, 1)[..., None]; hole = np.clip((float(d.get('eyes', {}).get('pupil', 1.75)) * 1.13 / eyes.R_IRIS - q) / .035 + .5, 0, 1)[..., None]; s2 = s2 * (1 - hole) + np.array([5, 6, 9]) * hole; im = np.uint8(s2 * (1 - mix) + s1 * mix); PP, UU, FF, WW, CC, NN = [], [], [], [], [], []; nv = 0; SV, SQ = e['shell_V'].astype(float), e['shell_Q']; f = tri(SQ); an = np.degrees(np.arctan2(np.hypot(SV[:, 0], SV[:, 1]), SV[:, 2])); f = f[(an[f] < 74).all(1)]
    for i, ce in enumerate(e['centre']):
        P = SV * float(e['scale']) + ce; nr = np.zeros_like(P); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(nr, f[:, a], fn) for a in range(3)]; nr = _n(nr); nr = nr * np.sign((nr * (P - ce)).sum(1).mean()); az = np.arctan2(SV[:, 1], SV[:, 0]); uv = np.c_[.5 + .5 * an / 75 * np.cos(az), .5 - .5 * an / 75 * np.sin(az)]; ids = range(42, 48) if i == 0 else range(36, 42); lid = L[list(ids)]; upy = np.polyval(np.polyfit(lid[[0, 1, 2, 3], 0], lid[[0, 1, 2, 3], 1], 2), P[:, 0]); loy = np.polyval(np.polyfit(lid[[0, 5, 4, 3], 0], lid[[0, 5, 4, 3], 1], 2), P[:, 0]); sh = 1 - .62 * np.exp(-np.clip(upy - P[:, 1], 0, 1) / .0022) - .30 * np.exp(-np.clip(P[:, 1] - loy, 0, 1) / .0014); edge = np.clip(np.minimum(P[:, 0] - lid[:, 0].min(), lid[:, 0].max() - P[:, 0]) / .006, 0, 1); sh = np.clip(sh * (.55 + .45 * edge), .12, 1)
        s_, u2, f2 = weld(P, f, uv[f]); f2 = simplify(P[s_], np.c_[nr[s_], u2], [.6, .6, .6, .1, .1], f2, max(60, K['small'] // 6), .01); f2, s2, u2 = compact(f2, s_, u2); w = np.zeros((len(s2), W.shape[1])); w[:, new[names.index('left_eye' if i == 0 else 'right_eye')]] = 1; PP.append(P[s2]); NN.append(nr[s2]); UU.append(u2); WW.append(w); CC.append(np.repeat(sh[s2][:, None], 3, 1)); FF.append(f2 + nv); nv += len(s2)
    em = mt('eye', pbrMetallicRoughness=dict(baseColorTexture=tex(im, 92), metallicFactor=0, roughnessFactor=.08)); meshes.append(g.mesh('eyes', np.concatenate(PP), np.concatenate(NN), np.concatenate(UU), np.concatenate(FF), np.concatenate(WW), em, np.concatenate(CC))); tris['eyes'] = sum(len(f) for f in FF)
    # ---- skeleton and scene
    JN = JN + [0, tl.up, 0]; base = len(g.j['nodes']); nb = len(use) + len(extra); kids = {a: [] for a in range(nb)}; root = None; bi = {n_: a for a, n_ in enumerate(bn)}
    for a, (hn, hp, hj, _) in enumerate(extra): kids[bi[hp]].append(len(use) + a)
    for a, i in enumerate(use):
        p = par[i]
        if p < 0: root = a
        else: kids[new[p]].append(a)
    for a, i in enumerate(use): t = JN[a] - (JN[new[par[i]]] if par[i] >= 0 else 0); nd = dict(name=BONES[names[i]], translation=[float(x) for x in t]); nd.update(dict(children=[base + c_ for c_ in kids[a]]) if kids[a] else {}); g.j['nodes'].append(nd)
    for hn, hp, hj, _ in extra: g.j['nodes'].append(dict(name=hn, translation=[float(x) for x in JN[bi[hj]] - JN[bi[hp]]]))
    JA = np.r_[JN, [JN[bi[h_[2]]] for h_ in extra]]
    ib = np.tile(np.eye(4), (nb, 1, 1)); ib[:, :3, 3] = -JA; g.j['skins'].append(dict(joints=[base + a for a in range(nb)], inverseBindMatrices=g.acc(np.float32(ib.transpose(0, 2, 1).reshape(-1, 16)), 'MAT4', 5126, target=None), skeleton=base + root)); top = [base + root]
    for m in meshes: g.j['nodes'].append(dict(name=g.j['meshes'][m]['name'], mesh=m, skin=0)); top.append(len(g.j['nodes']) - 1)
    g.j['nodes'].append(dict(name='Bip01', children=[base + root])); g.j['nodes'].append(dict(name=name.split('_')[0], children=top[1:] + [len(g.j['nodes']) - 1])); g.j['scenes'][0]['nodes'] = [len(g.j['nodes']) - 1]; os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True); g.save(path)
    print(json.dumps(dict(lod=lod, triangles=sum(tris.values()), parts=tris, cards=h['cards'], draws=len(meshes), bones=nb, vertices=sum(g.j['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'] for m in g.j['meshes']), gpu_mb=round(sum(a * b * 4 * 4 / 3 for a, b in size) / 1e6, 1), file_mb=round(os.path.getsize(path) / 1e6, 2), pictures=size)))
if __name__ == '__main__': main()
