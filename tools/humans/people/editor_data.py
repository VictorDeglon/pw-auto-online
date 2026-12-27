#!/usr/bin/env python3
"""What the character editor (tools/character-editor) needs to show a person as person.py would build them:  python3 editor_data.py BUILT_PERSON OUT_FOLDER [--quick]  -> data.json and a few .webp pictures.
The shape of a person is a sum: every wish in the description (measure.py) moves each point along its own line, in proportion. So each one is built here once and its movement kept, and the page adds them up; the skin's layers are products, so their logarithms add up the same way.
BUILT_PERSON lends the clothes, the pictures of the hair and the eyes (any person built by person.py; their own shape is taken off the clothes again). --quick keeps the pictures and numbers of the skin from last time: half a minute in place of two and a half."""
import sys, os, json, gzip, base64, inspect, numpy as np, cv2, gnm, measure, person, skin, eyes, cards, game
from game import tri, triuv, weld, simplify, compact, top4, _n, area
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree
FK = [k for k in measure.face_measures(gnm.body()['template_vertex_positions']) if k != 'asymmetry']; BK = list(measure.body_measures(gnm.body()['template_vertex_positions'])); SIDES = ['lid_tightener', 'brow_lowerer', 'cheek_raiser', 'lip_corner_puller', 'lip_corner_depressor', 'outer_brow_raiser']; WHOLE = ['cheek_suck', 'lip_pressor']; SEEDS = [204, 11, 23, 37, 41, 58, 63, 79, 86, 95]
# person.figure, stopped before the height is set
src = inspect.getsource(person.figure); cut = src.index("    k = d.get('height'"); ns = dict(vars(person)); exec(src[:cut] + '    return V.astype(np.float64), J.astype(np.float64)\n', ns); raw = ns['figure']
def base(**k): return {**dict(name='x', seed=SEEDS[0], character=0., masculine=0., build_in_face=.1, lip_bow=0., face={q: 0. for q in FK}, build={q: 0. for q in BK}, expression={}), **k}
def lines():
    """{slider: (movement of every point, of every joint) for one unit of it}, and where all of them stand at nought."""
    V0, J0 = raw(base()); D = {}
    def add(n, k=1., **o): V, J = raw(base(**o)); D[n] = ((V - V0) / k, (J - J0) / k)
    for q in FK: add('face.' + q, face={**{x: 0. for x in FK}, q: 1.})
    for q in BK: add('build.' + q, build={**{x: 0. for x in BK}, q: 1.})
    add('masculine', masculine=1.); V, J = raw(base(masculine=2.)); D['masculine+'] = (V - V0 - 2 * D['masculine'][0], J - J0 - 2 * D['masculine'][1]); add('masculine-', -1., masculine=-1.); D['masculine-'] = tuple(a - b for a, b in zip(D['masculine-'], D['masculine'])); add('lip_bow', lip_bow=1.)
    for e in SIDES: [add(f'expression.{e}_{s}', expression={f'{e}_{s}': 1.}) for s in 'lr']
    for e in WHOLE: add('expression.' + e, expression={e: 1.})
    for n in measure.MORE: add('more.' + n, more={n: 1.})
    for s in SEEDS:  # a seed is a stranger's build and small things (fixed), and their face (as much of it as `character` says)
        V, J = raw(base(seed=s)); W, K = raw(base(seed=s, character=1.)); D[f'seed.{s}'] = (V - V0, J - J0); D[f'character.{s}'] = (W - V, K - J)
    return V0, J0, {k: v for k, v in D.items() if np.abs(v[0]).max() > 2e-6}
B, INDEX = [], {}
def put(name, a, kind=None, scale=None):
    """Numbers by columns, high bytes apart from low ones: they pack better so."""
    a = np.asarray(a); t = kind or {'f': 'f4', 'i': 'i4', 'u': 'u2'}[a.dtype.kind]; c = a.reshape(len(a), -1).T
    if t == 'q2': m = float(np.abs(a).max()) or 1.; scale = m / 32000; q = np.int16(np.round(c / scale)); b = (q.view(np.uint16) >> 8).astype(np.uint8).tobytes() + (q.view(np.uint16) & 255).astype(np.uint8).tobytes()
    else: b = c.astype('<' + t).tobytes()
    INDEX[name] = dict(at=sum(map(len, B)), n=len(a), w=c.shape[0], t=t, **(dict(s=scale) if scale else {})); B.append(b)
def part(name, P0, D, S, N, F, uv, W, extra={}):
    """One mesh: S says of which body points each of its own is made (None: they are the body's own, N their numbers)."""
    f = (lambda A: A[S]) if isinstance(S, np.ndarray) else (lambda A: S @ A); put(name + '.P', P0, 'q2'); put(name + '.N', np.int8(np.round(_n(N) * 127)), 'i1'); put(name + '.F', F.astype(np.uint16), 'u2'); put(name + '.uv', np.uint16(np.clip(uv, 0, 1) * 65535), 'u2'); i, w = top4(W); put(name + '.bi', i, 'u1'); put(name + '.bw', w, 'u1'); [put(f'{name}.{k}', v) for k, v in extra.items()]; used = []
    for k, (d, _) in D.items():
        m = f(d)
        if np.abs(m).max() < 5e-5: continue
        put(f'{name}/{k}', m, 'q2'); used.append(k)
    INDEX[name + '.moves'] = used; print(name, len(P0), 'points', len(F), 'triangles', len(used), 'moves')
def grey(out, name, a, q=88, lossless=False): f = f'{out}/{name}.webp'; cv2.imwrite(f, np.uint8(np.clip(a, 0, 1) * 255 + .5), [cv2.IMWRITE_WEBP_QUALITY, 101 if lossless else q]); print(name, a.shape, os.path.getsize(f) // 1024, 'KB')
def picture(out, name, a, q=86): f = f'{out}/{name}.webp'; a = np.uint8(np.clip(a, 0, 1) * 255 + .5); cv2.imwrite(f, a[..., ::-1] if a.ndim == 3 else a, [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, a.shape, os.path.getsize(f) // 1024, 'KB')
def main():
    who, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); b = gnm.body(); g = b['G']; Q, UV = b['quads'], b['quad_uvs']; names = b['joints']; par = b['joint_parent_indices']; V0, J0, D = lines(); print(len(D), 'moves'); m1 = D['masculine'][0]
    part_ = np.ones(len(Q), int); part_[(UV[..., 0].mean(1) < .5) & (UV[..., 1].mean(1) > .5)] = 0
    for i, n in enumerate(('eyes', 'mouth_sock', 'gums', 'tongue', 'teeth')): part_[(g[n][Q] > .5).all(1)] = [9, 2, 3, 4, 5][i]
    use = [i for i, n in enumerate(names) if n in game.BONES]; new = {i: a for a, i in enumerate(use)}; to = np.array([new[i] if i in new else new[par[i]] for i in range(64)]); W0 = b['skinning_weights'].T; W = np.zeros((len(W0), len(use))); [np.add.at(W, (slice(None), to[i]), W0[:, i]) for i in range(64)]
    INDEX['bones'] = [dict(name=game.BONES[names[i]].replace(' ', '_'), parent=int(new[par[i]]) if par[i] >= 0 else -1) for i in use]; put('J', J0[use]); JD = {k: v[1][use] for k, v in D.items() if np.abs(v[1]).max() > 1e-6}; [put('J/' + k, v) for k, v in JD.items()]; INDEX['J.moves'] = list(JD)
    seen_ = ~np.load(f'{person.OUT}/{who}/hide.npy')  # what the clothes cover is left out, as in the game's file
    # the plain man whose triangles all share
    V = V0 + m1; N = person.normals(V, Q); Vt = V.copy(); seen = game.close_teeth(Vt, Q, part_, N); fix = Vt - V; N[np.unique(Q[part_ == 5])] = person.normals(Vt, Q)[np.unique(Q[part_ == 5])]; E = gnm.face_shapes(); face = np.stack([np.linalg.norm(sum(E[n] for n in E if t in n), axis=1) for t in ('lid', 'brow', 'lip', 'jaw')], 1); face /= face.max(0) + 1e-9; c = V[Q].mean(1); jn = names.index
    arms = (part_ == 1) & ((np.abs(c[:, 0]) > .15) & (c[:, 1] > J0[jn('left_hand'), 1] - .3) | (c[:, 1] > J0[jn('neck'), 1] - .12)) & ((c[:, 1] > J0[jn('hips'), 1] + .25) | (np.abs(c[:, 0]) > .27)); U2 = UV.copy(); h_ = part_ == 0; U2[h_] = (UV[h_] - [0, .5]) * 2; U2[..., 1] = 1 - U2[..., 1]; centre = (J0 + D['masculine'][1])[[jn('left_eye'), jn('right_eye')]]; MO = game.shapes({}, 1., V, centre); mk = {k: np.where(np.abs(v).max(1, keepdims=True) > 4e-5, v, 0) for k, v in MO.items()}; INDEX['shapes'] = list(MO)
    lin_ = np.unique(Q[part_ == 2]); L = measure.lm(V); rim = np.exp(-(np.min(np.linalg.norm(V[lin_][:, None] - L[None, 60:68], axis=2), 1) / .004) ** 2); Vt[lin_] += (L[48:68].mean(0) - [0, 0, .012] - Vt[lin_]) * (.16 * (1 - rim))[:, None]
    for i, p in enumerate((2, 3, 4, 5)): U2[part_ == p] = [(i + .5) / 4, .5]
    for name, ms in (('head', [(h_ & seen_, 9000, .003)]), ('body', [(arms & seen_, 3400, .01)]), ('mouth', [(seen if p == 5 else part_ == p, t, .05) for p, t in ((2, 160), (3, 160), (4, 100), (5, 720))])):
        S, U, F, k = [], [], [], 0
        for m, t, e in ms: s, u, f = weld(V, tri(Q[m]), triuv(U2[m])); f = simplify(Vt[s], np.c_[N[s], u * [1, 1.25], face[s]], [.5, .5, .5, .4, .4, .5, .4, .5, .2], f, t, e); f, s, u = compact(f, s, u); S.append(s); U.append(u); F.append(f + k); k += len(s)
        s, u, f = np.concatenate(S), np.concatenate(U), np.concatenate(F); part(name, (V0 + (Vt - V))[s], D, s, N[s], f, u, W[s], dict(id=s.astype(np.int32)))
        if name == 'head': INDEX['head.s'] = s
        if name != 'body': [put(f'{name}~{k}', v[s], 'q2') for k, v in mk.items() if np.abs(v[s]).max() > 5e-5]
    # points without triangles: landmarks with crown and sole, the scalp and brow hair stands on, the ears
    I, w_ = measure.landmarks(); LM = csr_matrix((w_.ravel(), (np.repeat(np.arange(68), 3), I.ravel())), (68, len(V))); ends = [int(V[:, 1].argmax()), int(V[:, 1].argmin())]
    def points(name, S, N=None): f = (lambda A: A[S]) if isinstance(S, np.ndarray) else (lambda A: S @ A); put(name + '.P', f(V0), 'q2'); N is not None and put(name + '.N', N, 'q2'); ok = [k for k, v in D.items() if np.abs(f(v[0])).max() > 5e-5]; [put(f'{name}/{k}', f(D[k][0]), 'q2') for k in ok]; INDEX[name + '.moves'] = ok; print(name, len(f(V0)), 'points')
    put('head.ear', np.float32(np.minimum(cKDTree(V[g['ears'] > .5]).query(V[INDEX['head.s']])[0], .03))); del INDEX['head.s']; points('lm', LM); points('ends', np.array(ends)); import hair; H = hair.Head(V, N, Q)
    def spread(P, n, first=0):
        """Points as far apart as can be, the most telling first: the first m of them cover the head evenly, for every m."""
        d = np.linalg.norm(P - P[first], axis=1); o = [first]
        for _ in range(min(n, len(P)) - 1): i = int(d.argmax()); o.append(i); d = np.minimum(d, np.linalg.norm(P - P[i], axis=1))
        return np.array(o)
    hi = np.where(H.P[:, 1] > L[27, 1] - .115)[0]; o = hi[spread(H.P[hi], 2600)]; points('scalp', H.idx[o], H.H[o]); ear = np.where(g['ears'] > .5)[0]; points('ear', ear[spread(V[ear], 220)])
    INDEX['landmark_scalp'] = float(H.k)
    # ---- clothes, brows and lashes, taken off their owner and put on the plain man
    X = f'{person.OUT}/{who}/'; z = np.load(X + 'body.npz'); own = json.load(open(X + 'person.json')); k = float(z['scale']); y = raw(own)[0][:, 1].min() * 1.; VX = z['V'].astype(float); K = dict(cloth=11000, small=1600); G, PP, NN, UU, FF, WW, SS, ID, UN = [], [], [], [], [], [], [], [], [], ; nv = 0; share = {'jacket': .36, 'jeans': .24, 'henley': .22, 'boots': .11, 'collar': .04, 'belt': .02, 'flaps': .02, 'loops': .01}
    for f in sorted(x for x in os.listdir(X) if x.startswith('cloth_')):
        n = f[6:-4]; v = np.load(X + f); S = csr_matrix((v['S_data'], v['S_ind'], v['S_ptr']), (len(v['V']), len(V))); P = v['V'].astype(float); F, u = v['Q'], v['uv'].astype(float); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); vn = np.zeros_like(P); [np.add.at(vn, F[:, i], fn) for i in range(3)]; vn = _n(vn); at = game.TEX.get(n) or game.SWATCH[n] + (.02, .02)
        if n == 'boots' and 'plan' in v.files: q = v['panel'] < 3; F, u = F[q], u[q]
        if n in game.SWATCH: u = np.zeros_like(u) + .5
        off = (P - S @ VX) / k; s, uv, f2 = weld(P, F, u); f2 = simplify(P[s], np.c_[vn[s], uv], [.35, .35, .35, .3, .3], f2, K['small'] // 8 if n in game.SWATCH else int(K['cloth'] * share[n]), .03); f2, s2, uv2 = compact(f2, s, uv); q = P[s2]; hid = np.zeros(len(s2)) if n != 'henley' else 1. - ((q[:, 2] > -.01) & (np.abs(q[:, 0]) < .15) | (q[:, 1] > z['J'][jn('neck'), 1] - .05))
        G.append(n); PP.append((off + S @ V0)[s2] + vn[s2] * dict(jacket=.0018, jeans=.0012, flaps=.0040, collar=.0048, belt=.0015, loops=.0020, studs=.0040).get(n, 0)); NN.append(vn[s2]); UU.append(np.stack([at[0] + (uv2[:, 0] * .996 + .002) * at[2], at[1] + (1 - uv2[:, 1] * .996 - .002) * at[3]], 1)); FF.append(f2 + nv); WW.append((S @ W)[s2]); SS.append(S[s2]); ID.append(np.full(len(s2), len(G) - 1)); UN.append(hid); nv += len(s2)
    from scipy.sparse import vstack
    INDEX['garments'] = [dict(name=n, tint=[float(t) for t in (skin.lin(next((c_[n if n == 'collar' else 'colour'] for c_ in own['clothes'] if c_['kind'] == dict(collar='jacket', flaps='jacket', loops='jeans').get(n, n) and (n if n == 'collar' else 'colour') in c_), next((c_['belt'] for c_ in own['clothes'] if n == 'belt' and 'belt' in c_), '#808080'))))]) for n in G]; body_only = {k: v for k, v in D.items() if k.startswith(('build.', 'seed.'))}
    part('cloth', np.concatenate(PP), body_only, vstack(SS).tocsr(), np.concatenate(NN), np.concatenate(FF), np.concatenate(UU), np.concatenate(WW), dict(garment=np.concatenate(ID).astype(np.int32), under=np.concatenate(UN).astype(np.float32)))
    n = 1536; col = np.full((n, n, 3), .35, np.float32); co = np.zeros((n // 2, n // 2, 3), np.float32) + [1, .8, 0]; cn = np.zeros((1024, 1024, 3), np.float32) + [.5, .5, 1]; read = lambda f: cv2.imread(X + f, -1)
    for m in G:
        x0, y0, w, h = game.TEX.get(m) or game.SWATCH[m] + (.02, .02); X_, Y_, pw, ph = int(x0 * n), int(y0 * n), int(w * n), int(h * n)
        if m in game.SWATCH: t = np.load(X + f'cloth_{m}.npz')['tint']; col[Y_:Y_ + ph, X_:X_ + pw] = person.srgb(np.float64(t)[None, None])[0, 0, ::-1] / 255.; co[Y_ // 2:(Y_ + ph) // 2, X_ // 2:(X_ + pw) // 2] = [1, .4, float(m == 'buckle')]; continue
        col[Y_:Y_ + ph, X_:X_ + pw] = area(read(m + '_colour.png'), pw, ph)[..., ::-1] / 255.; co[Y_ // 2:(Y_ + ph) // 2, X_ // 2:(X_ + pw) // 2] = area(read(m + '_orm.png'), pw // 2, ph // 2)[..., ::-1] / 255. * [1, 1, 0]
        v = np.load(X + f'cloth_{m}.npz'); q = int(max(w, h) * 1024); P, F, u = v['V'].astype(float), v['Q'], v['uv'].astype(float); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); vn = np.zeros_like(P); [np.add.at(vn, F[:, i], fn) for i in range(3)]; a = G.index(m); s0 = sum(len(p) for p in PP[:a]); lF = FF[a] - s0; lu = UU[a].copy(); lu = np.stack([((lu[:, 0] - x0) / w - .002) / .996, (1 - (lu[:, 1] - y0) / h - .002) / .996], 1); im = game.bake(P, _n(vn), F, u, (PP[a] - SS[a] @ V0) * k + SS[a] @ VX, NN[a], lF, lu, read(m + '_height.png').astype(np.float32) / 65535 - .5, 4., q); cn[int(y0 * 1024):int(y0 * 1024) + int(h * 1024), int(x0 * 1024):int(x0 * 1024) + int(w * 1024)] = _n(area(im, int(w * 1024), int(h * 1024))) * .5 + .5
    picture(out, 'cloth', col, 84); picture(out, 'cloth_orm', co, 80); picture(out, 'cloth_n', cn, 88)
    # ---- hair: the sixteen pictures of locks, without a colour of their own; brows and lashes with the points of the face they stand on
    full = cards.tone; cards.tone = lambda *a: np.ones(3); h = cards.make(X, own, 0, 1024); cards.tone = full; t = h['tex']; al = t[..., 3]; sh = t[..., 1]; hole = np.uint8(al < .04); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); yy, xx = np.nonzero(hole == 0); idx[lab[yy, xx]] = yy * 1024 + xx; sh = sh.reshape(-1)[idx[lab]]; picture(out, 'hair', np.dstack([np.clip(sh / 2, 0, 1) ** .5, al, al]), 90)
    on = np.isfinite(h['follow'][:, 0]); re = np.cumsum(on) - 1; F = h['F'][on[h['F']].all(1)]; hs = np.unique(Q[(part_ == 0) & (g['skin_exterior'][Q] > .5).all(1)]); dd, jj = cKDTree(VX[hs]).query(h['follow'][on], 4); ww = 1 / (dd + 5e-4); ww /= ww.sum(1, keepdims=True); m = int(on.sum()); S = csr_matrix((ww.ravel(), (np.repeat(np.arange(m), 4), hs[jj].ravel())), (m, len(V))); P = h['P'][on]; brow = np.r_[0, 0]; uv = h['UV'][on]; isb = uv[:, 1] < .625; w1 = np.zeros((m, len(use))); w1[:, new[jn('head')]] = 1; side = np.sign(P[:, 0]); mid = np.zeros_like(P)
    for sd in (1, -1):  # a brow is five rows across: how far each point is from the middle one, for the slider of its thickness
        q = np.where(isb & (side == sd))[0]; r = np.round((uv[q, 1] - uv[q, 1].min()) / np.ptp(uv[q, 1]) * 4); 
        for x in np.unique(np.round(uv[q, 0], 4)): z_ = q[np.abs(uv[q, 0] - x) < 1e-4]; mid[z_] = P[z_] - P[z_][np.argsort(uv[z_, 1])[len(z_) // 2]]
    part('brow', (P - S @ VX) / k + S @ V0, D, S, h['N'][on], re[F], uv, w1, dict(T=np.int8(np.round(h['T'][on] * 127)).astype(np.int32), mid=(mid / k).astype(np.float32), lash=(~isb).astype(np.float32))); [put(f'brow~{k_}', S @ v, 'q2') for k_, v in mk.items() if np.abs(S @ v).max() > 5e-5]
    # ---- eyes: the ball, and its picture in layers
    e = np.load(X + 'eyes.npz'); SV, SQ = e['shell_V'].astype(float) / 1000, e['shell_Q']; f = tri(SQ); an = np.degrees(np.arctan2(np.hypot(SV[:, 0], SV[:, 1]), SV[:, 2])); f = f[(an[f] < 74).all(1)]; az = np.arctan2(SV[:, 1], SV[:, 0]); uv = np.c_[.5 + .5 * an / 75 * np.cos(az), .5 - .5 * an / 75 * np.sin(az)]; nr = np.zeros_like(SV); fn = np.cross(SV[f[:, 1]] - SV[f[:, 0]], SV[f[:, 2]] - SV[f[:, 0]]); [np.add.at(nr, f[:, a], fn) for a in range(3)]; nr = _n(nr); nr *= np.sign((nr * SV).sum(1).mean()); s, u2, f2 = weld(SV, f, uv[f]); f2 = simplify(SV[s], np.c_[nr[s], u2], [.6, .6, .6, .1, .1], f2, 420, .01); f2, s2, u2 = compact(f2, s, u2); put('eye.P', SV[s2], 'q2'); put('eye.N', np.int8(np.round(nr[s2] * 127)), 'i1'); put('eye.F', f2.astype(np.uint16), 'u2'); put('eye.uv', np.uint16(np.clip(u2, 0, 1) * 65535), 'u2')
    r = 512; Y, X2 = np.mgrid[0:r, 0:r]; X2, Y = (X2 + .5) / r * 2 - 1, 1 - (Y + .5) / r * 2; rad = np.hypot(X2, Y); ang = rad * 75; LI = 23.; ux, uy = X2 / np.maximum(rad, 1e-6), Y / np.maximum(rad, 1e-6); qs = ang / 110; qi = np.sin(np.radians(np.minimum(ang, LI))) / np.sin(np.radians(LI)); lay = lambda im, q, m: cv2.remap(np.float32(im), np.float32((.5 + .5 * q * m * ux) * im.shape[1]), np.float32((.5 - .5 * q * m * uy) * im.shape[0]), cv2.INTER_LINEAR)
    def iris(**c): a, _ = eyes.iris_map({'eyes': {**dict(inner='#000000', outer='#000000', rim='#000000'), **c}}, np.random.default_rng(5)); return lay(a, qi, .98)
    ink = iris(); a, b_, c_ = (iris(**{w: '#ffffff'}) for w in ('inner', 'outer', 'rim')); c_ = np.clip(c_ - ink, 0, 1); grey(out, 'iris', np.hstack([a[..., 1] * .5, b_[..., 1] * .5, c_[..., 1]]) ** .5, 95)
    wh = lay(eyes.sclera_map({'eyes': dict(white=1., red=0.)}, np.random.default_rng(5)), qs, 1.); rd = lay(eyes.sclera_map({'eyes': dict(white=1., red=.6)}, np.random.default_rng(5)), qs, 1.); picture(out, 'sclera', np.dstack([wh[..., 0], wh[..., 2] / wh[..., 0], np.clip(np.log(wh[..., 1] / np.maximum(rd[..., 1], .01)), 0, 1)]) ** np.array([.5, 1, .5]), 90)
    # ---- skin, in layers whose logarithms add up (skin.py): the pale and the dark scan, then a mask for each thing on top
    rngs = lambda: np.random.default_rng(SEEDS[0] + 5); Vm = V; quiet = dict(tone='#808080', melanin=0., sun=0., redness=0., mottle=0., tired=0., lip_tint=0., lip_natural=0., lash_line=0., freckles=0., moles=0, spots=0., oil=.5, pores=1., lip_lines=0.); lg = lambda a: np.log(np.maximum(a, 1e-4)); INDEX['skin'] = {}
    quick = '--quick' in sys.argv and json.load(open(out + '/data.json'))
    if quick:
        I0, raw0 = quick['index'], gzip.decompress(base64.b64decode(quick['data'])); size = dict(f4=4, i4=4, u2=2, q2=2, i1=1, u1=1)
        for k_ in ('marks', 'head.step', 'body.step'): e_ = dict(I0[k_]); b_ = raw0[e_['at']:e_['at'] + e_['n'] * e_['w'] * size[e_['t']]]; e_['at'] = sum(map(len, B)); INDEX[k_] = e_; B.append(b_)
        for k_ in ('skin', 'mean', 'lip', 'freckles'): INDEX[k_] = I0[k_]
    full_ = skin.fields(Vm, N, 'head', 1024); L_ = measure.lm(Vm); span = dict(lo=-3.2, span=3.4)
    for p, n in () if quick else (('head', 2048), ('body', 1024)):
        keep = {}
        def mk_(size=1024, hair=None, age=28, **o):
            d = dict(name='x', seed=SEEDS[0], age=age, skin={**quiet, **o}, **({'hair': hair} if hair else {}))
            if p == 'body': d['_mean'] = MEAN[o.get('melanin', 0.)]
            r = skin.make(Vm, N, d, p, size, rngs()); keep['m'] = d['_mean']; return r
        if p == 'head': MEAN = {}
        a0 = mk_(n); MEAN.setdefault(0., keep['m']); L0 = lg(a0['colour']); a1 = mk_(n, melanin=1.); MEAN.setdefault(1., keep['m']); L1 = lg(a1['colour'])
        if p == 'head': mk_(melanin=.5); MEAN[.5] = keep['m']
        base_ = lg(np.array(skin.lin('#808080'))); picture(out, p + '_pale', (L0 - span['lo']) / span['span'], 84); picture(out, p + '_dark', (L1 - span['lo']) / span['span'], 84); q0 = mk_(); Z0 = lg(q0['colour']); diff = lambda **o: lg(mk_(**o)['colour']) - Z0; S_ = lambda a: cv2.resize(np.float32(a), (512, 512), interpolation=cv2.INTER_AREA)
        s_ = diff(sun=1.); sun = -s_[..., 1] / .64; hot = (s_[..., 0] + .44 * sun) / .16; red = -diff(redness=1.)[..., 1] / .26; mot = diff(mottle=1.)[..., 1]; picture(out, p + '_a', np.dstack([S_((sun + .5) / 2), S_(hot / 1.5), S_(red / 2)]), 88); grey(out, p + '_mottle', S_(mot * 3 + .5), 80); grey(out, p + '_ao', S_(q0['orm'][..., 0]), 84); grey(out, p + '_rough', S_(q0['orm'][..., 1]), 84)
        if p == 'head':
            tired = -diff(tired=1.)[..., 1] / .34; rim_ = -diff(lash_line=1.)[..., 1] / .75; lipm = np.clip((np.exp(diff(lip_tint=1.)[..., 1]) - 1) / (.74 - 1), 0, 1); bm = skin.beard_mask(full_[0], full_[1], L_, {}); picture(out, 'head_b', np.dstack([tired, lipm, bm]), 90); grey(out, 'head_rim', rim_, 90); w = lipm / lipm.sum(); Y0, Y1 = cv2.resize(np.float32(L0), (1024, 1024), interpolation=cv2.INTER_AREA), cv2.resize(np.float32(L1), (1024, 1024), interpolation=cv2.INTER_AREA); INDEX['lip'] = [(Y0 * w[..., None]).sum((0, 1)).tolist(), (Y1 * w[..., None]).sum((0, 1)).tolist(), float((sun * w).sum()), float((red * w).sum())]
            sb = lg(mk_(2048, hair=dict(style='buzz', stubble=2.))['colour']) - lg(mk_(2048, hair=dict(style='buzz', stubble=0.))['colour']); bl = np.clip(cv2.GaussianBlur(bm, (0, 0), 3) * .48, 0, .38); fol = np.clip(-(sb[..., 1] + cv2.resize(bl, (2048, 2048)) * .45) / .75 / .95, 0, 1); grey(out, 'head_follicles', fol, 80); sp = diff(spots=1.); grey(out, 'head_spots', S_(-sp[..., 1] / .4), 84)
            # freckles and moles as a list, in the order a slider brings them out: where, how large, how turned, how dark
            P_, NN_, _, hit = full_; mm = float(np.median(np.linalg.norm(np.diff(P_[452:572, 452:572], axis=1), axis=-1))) * 1000; rows = []; hot_ = skin.hot_(P_, L_)
            for j, (top, r0) in enumerate(((2600, (.35, .9)), (skin.MOLES, (.6, 1.3)))): rn = np.random.default_rng([1, j]); w = (hit * np.clip(hot_ + .12 if j == 0 else .25 + 0 * hot_, 0, 1) * (NN_[..., 2] > -.1) * (P_[..., 1] > L_[8, 1] - .06) * (1 - np.clip(skin.near(P_, list(L_[36:48]), .006) + skin.near(P_, list(L_[48:68]), .006), 0, 1))).ravel().astype(np.float64); w /= w.sum(); at = rn.choice(1024 * 1024, top, p=w); jit, rr, asp, turn, dark = rn.random((top, 2)), rn.uniform(*r0, top) / mm, rn.uniform(.7, 1.3, top), rn.uniform(0, 180, top), rn.uniform(.35, 1, top); rows.append(np.c_[(at % 1024 + jit[:, 0]) / 1024, (at // 1024 + jit[:, 1]) / 1024, rr / 1024, rr * asp / 1024, np.radians(turn), dark])
            put('marks', np.float32(np.concatenate(rows))); INDEX['freckles'] = 2600
        else: grey(out, 'body_thin', S_(q0['orm'][..., 2]), 80)
        # relief: the pores, and the lines age brings, as heights; and how long a step across the picture is on the skin
        H0 = mk_(n)['height'] if n == 1024 else a0['height']; H1 = mk_(n, age=73)['height'] - H0; lp = skin.G3(np.float32(H0), 24 * n / 2048); fine = H0 - lp
        for nm, hh in ((p + '_pores', fine), (p + '_age', H1)): e_ = float(np.percentile(np.abs(hh - hh.mean()), 99.8)); hh = hh - hh.mean(); q = n if nm.endswith('pores') else 1024; grey(out, nm, cv2.resize(hh, (q, q), interpolation=cv2.INTER_AREA) / e_ * .5 + .5, 90 if q == 2048 else 86); INDEX['skin'][nm] = e_
        m = h_ if p == 'head' else (part_ == 1); f = tri(Q[m]); u = triuv(UV[m]); u = (u - [0, .5]) * 2 if p == 'head' else u; put(p + '.step', np.float32(steps(Vm, f, u, 64)).reshape(-1, 2)); INDEX['skin'][p] = dict(**span, mid=base_.tolist())
    # what the page needs of the pose, of beards and of long hair
    J1 = J0 + D['masculine'][1]; import pose
    HH = pose.hands(J1); INDEX['pose'] = [quat(pose.rot(pose.STAND.get(names[i], (0, 0, 0))) @ HH.get(names[i], np.eye(3))) for i in use]
    bmv = np.zeros(len(V)); bmv[H.idx] = skin.beard_mask(V[H.idx], N[H.idx], L_, {}); F_ = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); ar = np.linalg.norm(np.cross(V[F_[:, 1]] - V[F_[:, 0]], V[F_[:, 2]] - V[F_[:, 0]]), axis=1) * bmv[F_].mean(1); rn = np.random.default_rng(4); fi = rn.choice(len(F_), 1500, p=ar / ar.sum()); q = rn.random((1500, 2)); q = np.where(q.sum(1, keepdims=True) > 1, 1 - q, q); bw = np.c_[1 - q.sum(1), q]; SB = csr_matrix((bw.ravel(), (np.repeat(np.arange(1500), 3), F_[fi].ravel())), (1500, len(V))); points('beard', SB, _n(SB @ N)); put('beard.m', np.float32(SB @ bmv))
    cp, cn_ = np.concatenate(PP), np.concatenate(NN); ok = (cp[:, 1] > J0[jn('neck'), 1] - .42) & (np.abs(cp[:, 0]) < .26) & np.isin(np.concatenate(ID), [G.index(x) for x in ('jacket', 'collar', 'henley') if x in G]); ci = np.where(ok)[0]; ci = ci[spread(cp[ci], 520)]; SC = vstack(SS).tocsr()[ci]; put('drape.P', cp[ci], 'q2'); put('drape.N', cn_[ci], 'q2'); mv = [k for k in body_only if np.abs(SC @ D[k][0]).max() > 5e-5]; [put('drape/' + k, SC @ D[k][0], 'q2') for k in mv]; INDEX['drape.moves'] = mv
    INDEX['styles'] = {k: {**v, 'length': list(v['length']), 'height': list(v['height']), 'wave': list(v['wave']), 'hairline': list(v['hairline'])} for k, v in hair.STYLES.items()}
    if not quick: INDEX['mean'] = {str(k): np.log(np.asarray(v, float)).tolist() for k, v in MEAN.items()}
    INDEX['faces'] = SEEDS; INDEX['more'] = list(measure.MORE)
    # what this person's own description leaves open, so that the page starts from the very same face
    INDEX['owner'] = fill(own)
    json.dump(dict(index=INDEX, data=base64.b64encode(gzip.compress(b''.join(B), 9)).decode()), open(out + '/data.json', 'w'), separators=(',', ':')); print('data.json', os.path.getsize(out + '/data.json') // 1024, 'KB; all', sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out)) // 1024, 'KB')
def fill(d):
    """The description with every measure said: those it leaves open get the value they come out at, which changes nothing."""
    d = json.loads(json.dumps(d)); s = d['seed']; m = d.get('masculine', 0.); T = gnm.body()['template_vertex_positions']; ids = gnm.body()['ids']; full = {}; old = measure.solve
    def spy(comp, measures, want, seed=0, character=.6, first=100, sculpt=None, base=None):
        c, sd = old(comp, measures, want, seed, character, first, sculpt, base); z = measures(T); M = measures(T[None] + gnm.body()['vertex_identity_basis'][[ids.index(k) for k in c]]); v = np.array(list(c.values())); off = {k: 0. for k in z}
        if sculpt is not None: a, u = measures(T + sculpt), measures(T + (0 if base is None else base)); off = {k: a[k] - u[k] for k in z}
        full[comp] = {k: round(float(((np.asarray(M[k]) - z[k]) @ v + off[k]) / sd[k]), 4) for k in z if sd[k] > 0}; return c, sd
    measure.solve = spy; before = raw(d)[0]; measure.solve = old; d['face'] = {k: d.get('face', {}).get(k, full['face'][k]) for k in FK}; d['build'] = {k: d.get('build', {}).get(k, full['body'][k]) for k in BK}; print('every measure said: the face moves by', round(float(np.abs(raw(d)[0] - before).max() * 1000), 3), 'mm'); return d
def steps(V, F, UV, m):
    """Metres of skin for the whole picture's width and for its height, at each place of it."""
    from raster import paint
    e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; d1, d2 = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]; su = np.linalg.norm((e1 * d2[:, 1:] - e2 * d1[:, 1:]) / r, axis=1); sv = np.linalg.norm((e2 * d1[:, :1] - e1 * d2[:, :1]) / r, axis=1); a, _ = paint(np.arange(F.size).reshape(-1, 3)[:, [0, 1, 2, 2]], UV[:, [0, 1, 2, 2]], np.repeat(np.clip(np.c_[su, sv], .02, 8), 3, 0), 512); return cv2.resize(cv2.GaussianBlur(a, (0, 0), 3), (m, m), interpolation=cv2.INTER_AREA)
def quat(R):
    from scipy.spatial.transform import Rotation; return [round(float(v), 5) for v in Rotation.from_matrix(R).as_quat()]
if __name__ == '__main__': main()
