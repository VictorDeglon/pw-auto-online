"""Faces and builds from words: each measurement is a linear function of the model's components, so asking for "jaw_width: 1.2" (standard deviations from the average adult)
has a smallest, most natural answer (a minimum norm solve). What isn't asked for keeps the individual noise of `seed`, times `character`."""
import numpy as np, gnm

@__import__('functools').lru_cache(1)
def landmarks():
    """The 68 usual face landmarks as rows over the body's vertices (three corners each)."""
    m = np.load(f'{gnm.LIB}/head2body.npz') if gnm.face_shapes() else None; h2b = -np.ones(17821, int); ok = m['head'] >= 0; h2b[m['head'][ok]] = m['body'][ok]; I, W = [], []
    for l in open(f'{gnm.SRC}/gnm/head_sparse_68.txt'):
        a = l.split(); I.append([h2b[int(a[k])] for k in (0, 2, 4)]); W.append([float(a[k]) for k in (1, 3, 5)])
    I, W = np.array(I), np.array(W); assert (I >= 0).all(); return I, W
def lm(V): I, W = landmarks(); return (V[..., I, :] * W[..., None]).sum(-2)

X, Y, Z = 0, 1, 2
def face_measures(V):
    L = lm(V); g = gnm.body()['G']; at = lambda i, a: L[..., i, a]; mean = lambda ii, a: sum(at(i, a) for i in ii) / len(ii); reg = lambda n, a: V[..., g[n] > .5, a].mean(-1)
    side = 1 if L.ndim == 2 or True else 0
    return {
        'face_width': at(15, X) - at(1, X), 'jaw_width': at(12, X) - at(4, X), 'chin_width': at(10, X) - at(6, X), 'face_height': at(27, Y) - at(8, Y), 'chin_height': at(57, Y) - at(8, Y), 'chin_forward': at(8, Z) - at(33, Z),
        'jaw_drop': mean((4, 12), Y) * -1 + at(48, Y), 'nose_width': at(35, X) - at(31, X), 'nose_length': at(27, Y) - at(33, Y), 'nose_bridge': at(28, Z) - mean((39, 42), Z), 'nose_tip': at(30, Z) - at(33, Z), 'nose_tip_up': at(30, Y) - at(33, Y),
        'mouth_width': at(54, X) - at(48, X), 'lips': at(51, Y) - at(57, Y), 'lip_upper': at(51, Y) - at(62, Y), 'philtrum': at(33, Y) - at(51, Y), 'eye_width': (at(39, X) - at(36, X) + at(45, X) - at(42, X)) / 2, 'eye_open': (mean((37, 38, 43, 44), Y) - mean((40, 41, 46, 47), Y)),
        'eye_gap': at(42, X) - at(39, X), 'eye_tilt': mean((36, 45), Y) - mean((39, 42), Y), 'brow_height': mean((19, 24), Y) - mean((37, 38, 43, 44), Y), 'brow_forward': mean((18, 19, 24, 25), Z) - mean((36, 39, 42, 45), Z),
        'cheekbones': (reg('left_zygomatic_region', X) - reg('right_zygomatic_region', X)) * .7 + (reg('left_zygomatic_region', Z) + reg('right_zygomatic_region', Z)) * .5 - at(33, Z),
        'cheek_full': (reg('left_cheek_region', X) - reg('right_cheek_region', X)), 'ears_out': V[..., (g['ears'] > .5) & (gnm.body()['template_vertex_positions'][:, 0] > 0), X].mean(-1) - V[..., (g['ears'] > .5) & (gnm.body()['template_vertex_positions'][:, 0] < 0), X].mean(-1) - (at(15, X) - at(1, X)), 'asymmetry': at(33, X) * 0,
    }
def body_measures(V):
    b = gnm.body(); T = b['template_vertex_positions']; sk = b['G']['skin'] > .5; J = b['template_joint_positions']; jn = b['joints'].index
    torso = sk & (np.abs(T[:, X]) < .2); ring = lambda y, lo=.012: torso & (np.abs(T[:, Y] - y) < lo)
    def girth(y): m = ring(y); c = T[m][:, [X, Z]].mean(0); n = T[m][:, [X, Z]] - c; n /= np.linalg.norm(n, axis=1, keepdims=True); return (V[..., m, X] * n[:, 0]).mean(-1) + (V[..., m, Z] * n[:, 1]).mean(-1)
    hip, neck = J[jn('hips')][Y], J[jn('neck')][Y]; at = lambda t: hip + (neck - hip) * t; la, ra = (np.linalg.norm(T - (J[jn(s + '_arm')] + [0, .04, 0]), axis=1) < .05 for s in ('left', 'right'))
    arm = lambda s: sk & (np.linalg.norm(T - (J[jn(s + '_arm')] + J[jn(s + '_elbow')]) / 2, axis=1) < .075)
    def fat(m): c = T[m].mean(0); n = T[m] - c; n[:, 1] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True); return (V[..., m, :] * n).sum(-1).mean(-1)
    nk = sk & (np.abs(T[:, Y] - (neck + .035)) < .01) & (np.abs(T[:, X]) < .09); th = lambda s: sk & (np.linalg.norm(T - (J[jn(s + '_leg')] * .6 + J[jn(s + '_knee')] * .4), axis=1) < .11)
    return {'waist': girth(at(.27)), 'chest': girth(at(.70)), 'hips': girth(at(-.06)), 'belly': girth(at(.12)), 'shoulders': V[..., la, X].mean(-1) - V[..., ra, X].mean(-1), 'arms': fat(arm('left')) + fat(arm('right')), 'neck': fat(nk), 'thighs': fat(th('left')) + fat(th('right'))}

@__import__('functools').lru_cache(1)
def masculine():
    """How a face moves from female to male, as a sculpt on the body's vertices (metres; one unit is half the way). The model's own components reach only 30% of it, so they alone always give soft faces.
    Measured: Vitruvian's CC0 male and female heads, through wrap.py's fit, with size and position taken out by the eyes, nose and brows. Eyes, teeth and tongue follow the lids and lips; nothing moves below the neck."""
    import os
    f = f'{gnm.LIB}/masculine.npy'
    if not os.path.exists(f):
        from scipy.spatial import cKDTree
        M = f'{gnm.SRC}/vitruvian/x/Vitruvian/morphs/L2/'; yup = lambda P: np.asarray(P, float)[:, [0, 2, 1]] * [1, 1, -1]  # the scan is z up; wrapped.npz and the model are y up
        X = np.load(f'{gnm.LIB}/wrapped.npz')['X'].astype(float); r, j = cKDTree(yup(np.load(f'{gnm.LIB}/vit.npz')['co'])).query(X, 6); assert np.median(r[:, 0]) < .006, 'the two models do not lie on each other'
        w = 1 / (r + 2e-4); w /= w.sum(1, keepdims=True); male, female = (X + (yup(np.load(M + f'Gender_{n}.npy'))[j] * w[..., None]).sum(1) for n in ('Male', 'Female')); A, B = lm(male)[27:48], lm(female)[27:48]; a, c = A.mean(0), B.mean(0); U, S, Vt = np.linalg.svd((B - c).T @ (A - a)); R = (U @ np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]) @ Vt).T; k = S.sum() / ((B - c) ** 2).sum(); D = (male - ((female - c) @ R.T * k + a)) / 2
        b = gnm.body(); g = b['G']; T = b['template_vertex_positions']; L = lm(T); y = T[:, 1]; D = .5 * (D + D[b['mirror_indices']] * [-1, 1, 1])
        for part, ids in (('left_eye', range(42, 48)), ('right_eye', range(36, 42)), ('upper_teeth_and_gums', range(48, 55)), ('lower_teeth_and_gums', range(54, 60)), ('tongue', range(54, 60)), ('mouth_sock', range(48, 60))): D[g[part] > .5] = lm(D)[list(ids)].mean(0)
        t = np.clip((y - (L[8, 1] - .115)) / .075, 0, 1); D *= (t * t * (3 - 2 * t))[:, None]; np.save(f, D.astype(np.float32))
    return np.load(f)
# What the measures can't say, borrowed from the same CC0 head's own shapes: one unit is that shape in full. {our name: (file, times)}
MORE = dict(aged=('Age_Old.npy', .8), eye_bags=('Eyes_EyeBagsProminence', 1), hooded=('Eyes_Eyelid_Hooded', 1), monolid=('Eyes_Eyelid_Monolid', 1), brow_ridge=('Face_FrontalBone_BrowRidge', 1), chin_cleft=('Chin_ChinCleft', 1), double_chin=('Fat_DoubleChin', .8), hollow=('Cheeks_BuccalFat', -1),
    jaw_corners=('Jaw_Mandible_GonialAngle', 1), adams_apple=('Neck_AdamsApple', 1), nostrils=('Nose_NostrilSize', 1), nose_flat=('Nose_BottomFlatness', 1), ear_size=('Ears_Height', 1), ear_lobes=('Ears_Lobe', 1))
def aged(age): return min(1.2, max(0., (age - 36) / 40))  # how far a face has sunk at that age
@__import__('functools').lru_cache(None)
def more(name):
    """One of MORE as a movement of the body's vertices (metres), read off the scan's surface as masculine() is. Eyes stay where they are."""
    from scipy.spatial import cKDTree
    f, k = MORE[name]; M = f'{gnm.SRC}/vitruvian/x/Vitruvian/morphs/L2/'; yup = lambda P: np.asarray(P, float)[:, [0, 2, 1]] * [1, 1, -1]; co = np.load(f'{gnm.LIB}/vit.npz')['co']; X = np.load(f'{gnm.LIB}/wrapped.npz')['X'].astype(float); r, j = cKDTree(yup(co)).query(X, 6); w = 1 / (r + 2e-4); w /= w.sum(1, keepdims=True); b = gnm.body(); g = b['G']; T = b['template_vertex_positions']; L = lm(T)
    if f.endswith('.npy'): A = np.load(M + f)
    else: z = np.load(M + f + '.npz'); A = np.zeros_like(co); A[z['idx']] = z['delta']
    D = (yup(A)[j] * w[..., None]).sum(1)
    if f.endswith('.npy'): # a whole other body: size and place taken out by the eyes, the nose and the brows, and nothing below the neck
        p, q = lm(X)[27:48], lm(X + D)[27:48]; a, c = p.mean(0), q.mean(0); U, S, Vt = np.linalg.svd((q - c).T @ (p - a)); R = (U @ np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]) @ Vt).T; D = (X + D - c) @ R.T * (S.sum() / ((q - c) ** 2).sum()) + a - X; t = np.clip((T[:, 1] - (L[8, 1] - .115)) / .075, 0, 1); D *= (t * t * (3 - 2 * t))[:, None]
    D = .5 * (D + D[b['mirror_indices']] * [-1, 1, 1])
    for part, ids in (('upper_teeth_and_gums', range(48, 55)), ('lower_teeth_and_gums', range(54, 60)), ('tongue', range(54, 60)), ('mouth_sock', range(48, 60))): D[g[part] > .5] = lm(D)[list(ids)].mean(0)
    for e in ('left_eye', 'right_eye'): D[g[e] > .5] = 0
    return D * k
def solve(comp, measures, want, seed=0, character=.6, first=100, sculpt=None, base=None):
    """Coefficients of the components `comp` ('face' or 'body') that reach `want`, plus the person's own noise in every other direction.
    `sculpt`: movements put on top afterwards; `base`: those of the average person `want` is counted from. What the sculpt already does to a measurement is taken off, so asking for a wide jaw on a masculine face doesn't widen it twice."""
    b = gnm.body(); ids = [i for i, n in enumerate(b['ids']) if n.startswith(comp + '_')][:first]; B = b['vertex_identity_basis'][ids]; T = b['template_vertex_positions']; z = measures(T); M = measures(T[None] + B)
    A = {k: np.asarray(M[k]) - z[k] for k in M}; sd = {k: float(np.linalg.norm(a)) for k, a in A.items()}; rng = np.random.default_rng(seed); n = len(ids)
    noise = rng.normal(size=n) * character * np.linspace(1, .8, n)
    ks = [k for k in want if sd.get(k, 0) > 0]; A = np.array([A[k] / sd[k] for k in ks]).reshape(-1, n); t = np.array([want[k] for k in ks])
    if sculpt is not None: a, u = measures(T + sculpt), measures(T + (0 if base is None else base)); t = t - np.array([(a[k] - u[k]) / sd[k] for k in ks])
    c = noise + A.T @ np.linalg.solve(A @ A.T + 1e-3 * np.eye(len(ks)), t - A @ noise) if ks else noise
    return {b['ids'][i]: float(v) for i, v in zip(ids, c)}, sd
