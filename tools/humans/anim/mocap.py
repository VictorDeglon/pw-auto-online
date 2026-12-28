"""Real people's movements, from motion-capture files (.bvh) onto a body of ours.
    m = Bvh('walk.bvh');  B = Man('assets/humans/hero/marco.glb');  c = fit(m, B, start, stop)   a Clip at 60 a second: turns per bone (world), the hips' path
Every bone is turned the way the actor's was (its own axis and its hinge matched to ours at rest), the hips are carried to the length of our legs, and the ankles are put exactly where
the actor's were, to scale, so a foot that stood still still does. Units: metres, y up, z the way he faces."""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from draw import Glb, ROOT, quat
_n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def rot(ax, a): c, s = np.cos(a), np.sin(a); o, l = np.zeros_like(a), np.ones_like(a); return np.stack({'X': [l, o, o, o, c, -s, o, s, c], 'Y': [c, o, s, o, l, o, -s, o, c], 'Z': [c, -s, o, s, c, o, o, o, l]}[ax], -1).reshape(a.shape + (3, 3))
def to_q(R):
    """Matrices to quaternions (x, y, z, w), many at once."""
    R = np.asarray(R); m = R.reshape(-1, 3, 3); K = np.zeros((len(m), 4, 4)); a = m; K[:, 0, 0] = a[:, 0, 0] - a[:, 1, 1] - a[:, 2, 2]; K[:, 1, 1] = a[:, 1, 1] - a[:, 0, 0] - a[:, 2, 2]; K[:, 2, 2] = a[:, 2, 2] - a[:, 0, 0] - a[:, 1, 1]; K[:, 3, 3] = a[:, 0, 0] + a[:, 1, 1] + a[:, 2, 2]
    K[:, 0, 1] = K[:, 1, 0] = a[:, 0, 1] + a[:, 1, 0]; K[:, 0, 2] = K[:, 2, 0] = a[:, 0, 2] + a[:, 2, 0]; K[:, 1, 2] = K[:, 2, 1] = a[:, 1, 2] + a[:, 2, 1]; K[:, 0, 3] = K[:, 3, 0] = a[:, 2, 1] - a[:, 1, 2]; K[:, 1, 3] = K[:, 3, 1] = a[:, 0, 2] - a[:, 2, 0]; K[:, 2, 3] = K[:, 3, 2] = a[:, 1, 0] - a[:, 0, 1]
    q = np.linalg.eigh(K)[1][:, :, -1]; q = q * np.where(q[:, 3:] < 0, -1, 1); return q.reshape(R.shape[:-2] + (4,))
def even(q):
    """The short way round from frame to frame."""
    q = q.copy(); s = np.sign((q[1:] * q[:-1]).sum(-1)); s[s == 0] = 1; q[1:] *= np.cumprod(s, 0)[..., None]; return q
def slerp(a, b, t):
    d = (a * b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d).clip(0, 1); o = np.arccos(d); s = np.sin(o); t = np.asarray(t)[..., None] if np.ndim(t) else t; q = np.where(s < 1e-5, a * (1 - t) + b * t, (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.maximum(s, 1e-9)); return _n(q)
class Bvh:
    def __init__(s, path, scale=None, hz=60):
        T = open(path).read().split('MOTION'); s.names, s.par, s.off, s.ch = [], [], [], []; st = []; end = False; n = 0
        for l in T[0].split('\n'):
            w = l.split()
            if not w: continue
            if w[0] in ('ROOT', 'JOINT'): s.names.append(w[1]); s.par.append(st[-1] if st else -1); s.off.append(None); s.ch.append(None); cur = len(s.names) - 1
            elif w[0] == 'End': end = True
            elif w[0] == '{': st.append(-2 if end else cur)
            elif w[0] == '}': end = False if st.pop() == -2 else end
            elif w[0] == 'OFFSET' and not end: s.off[cur] = [float(x) for x in w[1:4]]
            elif w[0] == 'CHANNELS': s.ch[cur] = (n, w[2:]); n += int(w[1])
        L = T[1].split('\n', 3); dt = float(L[2].split(':')[1]); D = np.array(L[3].split(), float).reshape(-1, n); step = max(1, round(1 / hz / dt)); D = D[::step]; s.hz = 1 / dt / step; s.off = np.array(s.off); s.at = {k: i for i, k in enumerate(s.names)}; F = len(D)
        s.R = np.zeros((F, len(s.names), 3, 3)); s.P = np.zeros((F, len(s.names), 3))
        for i, (o, c) in enumerate(s.ch):
            R = np.tile(np.eye(3), (F, 1, 1)); t = np.tile(s.off[i], (F, 1))
            for k, x in enumerate(c):
                if x.endswith('rotation'): R = R @ rot(x[0], np.radians(D[:, o + k]))
                else: t[:, 'XYZ'.index(x[0])] = D[:, o + k] + (0 if s.par[i] < 0 else 0)
            p = s.par[i]
            if p < 0: s.R[:, i], s.P[:, i] = R, t
            else: s.R[:, i] = s.R[:, p] @ R; s.P[:, i] = s.P[:, p] + np.einsum('fij,fj->fi', s.R[:, p], t)
        s.rest = np.zeros((len(s.names), 3))
        for i in range(len(s.names)): s.rest[i] = (s.rest[s.par[i]] if s.par[i] >= 0 else 0) + s.off[i] * (s.par[i] >= 0)
        s.kind = 'style' if 'Chest4' in s.at else 'cmu'; up = 'RightHip' if s.kind == 'style' else 'RightUpLeg'; s.scale = scale or (.01 if s.kind == 'style' else .0564444); s.P *= s.scale; s.rest *= s.scale; s.F = F
# our bone: the actor's (100STYLE, CMU)
MAP = {'Pelvis': ('Hips', 'Hips'), 'Spine': ('Chest', 'LowerBack'), 'Spine1': ('Chest2', 'Spine'), 'Spine2': ('Chest4', 'Spine1'), 'Neck': ('Neck', 'Neck1'), 'Head': ('Head', 'Head')}
for S, L in (('L', 'Left'), ('R', 'Right')): MAP.update({f'{S}_Clavicle': (L + 'Collar', L + 'Shoulder'), f'{S}_UpperArm': (L + 'Shoulder', L + 'Arm'), f'{S}_Forearm': (L + 'Elbow', L + 'ForeArm'), f'{S}_Hand': (L + 'Wrist', L + 'Hand'), f'{S}_Thigh': (L + 'Hip', L + 'UpLeg'), f'{S}_Calf': (L + 'Knee', L + 'Leg'), f'{S}_Foot': (L + 'Ankle', L + 'Foot'), f'{S}_Toe0': (L + 'Toe', L + 'ToeBase')})
NEXT = {'Clavicle': 'UpperArm', 'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot'}
def basis(a, b): x = _n(a); z = _n(np.cross(x, b)); return np.stack([x, np.cross(z, x), z], -1)
class Man:
    """Our body: its bones at rest (every bone's own axes are the world's then)."""
    def __init__(s, path='assets/humans/hero/marco.glb'):
        j = Glb(path if os.path.isabs(path) else os.path.join(ROOT, path)).j; N = j['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; root = [i for i, n in enumerate(N) if n.get('name') == 'Bip01 Pelvis'][0]; s.names, s.par, s.off, s.rest = [], [], [], []; at = {}
        def w(i): at[i] = len(s.names); s.names.append(N[i]['name'].replace('Bip01 ', '').replace(' ', '_')); s.par.append(at.get(par[i], -1)); t = np.array(N[i].get('translation', [0, 0, 0.])); s.off.append(t); s.rest.append(t + (s.rest[s.par[-1]] if s.par[-1] >= 0 else 0)); [w(c) for c in N[i].get('children', [])]
        w(root); s.off, s.rest = np.array(s.off), np.array(s.rest); s.at = {n: i for i, n in enumerate(s.names)}; s.main = [n for n in s.names if n in MAP]; s.leg = s.len('L_Thigh', 'L_Calf') + s.len('L_Calf', 'L_Foot'); s.ankle = s.rest[s.at['L_Foot'], 1]
    def len(s, a, b): return float(np.linalg.norm(s.rest[s.at[a]] - s.rest[s.at[b]]))
    def places(s, R, hips):
        """Where every bone is, from world turns R (frames, bones, 3, 3) and the hips' path."""
        P = np.zeros(R.shape[:2] + (3,)); P[:, 0] = hips
        for i in range(1, len(s.names)): P[:, i] = P[:, s.par[i]] + np.einsum('fij,j->fi', R[:, s.par[i]], s.off[i])
        return P
class Clip:
    def __init__(s, man, R, hips, hz=60): s.man, s.R, s.hips, s.hz = man, R, hips, hz
    @property
    def P(s): return s.man.places(s.R, s.hips)
    def cut(s, a, b): return Clip(s.man, s.R[a:b].copy(), s.hips[a:b].copy(), s.hz)
    def __len__(s): return len(s.R)
    def local(s): L = s.R.copy(); p = np.array(s.man.par); L[:, 1:] = np.swapaxes(s.R[:, p[1:]], -1, -2) @ s.R[:, 1:]; return L
    def from_local(s, L):
        for i, p in enumerate(s.man.par): s.R[:, i] = L[:, i] if p < 0 else s.R[:, p] @ L[:, i]
        return s
def reach(P0, R1, R2, off1, off2, target, pole):
    """Two bones (at P0, world turns R1, R2, next joints off1, off2) made to end at target, bending toward pole. All per frame. New turns."""
    a, b = np.linalg.norm(off1), np.linalg.norm(off2); v = target - P0; d = np.linalg.norm(v, axis=1).clip(abs(a - b) + .01, (a + b) * .9985); x = _n(v); ca = (a * a + d * d - b * b) / (2 * a * d); sa = np.sqrt(np.clip(1 - ca ** 2, 0, 1)); y = _n(pole - (pole * x).sum(1, keepdims=True) * x); m = P0 + x * (ca * a)[:, None] + y * (sa * a)[:, None]; e = P0 + x * d[:, None]
    def aim(R, off, to): f = _n(np.einsum('fij,j->fi', R, off)); t = _n(to); c = np.cross(f, t); w = 1 + (f * t).sum(1); q = _n(np.c_[c, w]); return quat(q) @ R
    A = aim(R1, off1, m - P0); hinge = np.swapaxes(R1, -1, -2) @ R2; B = aim(A @ hinge, off2, e - m); return A, B, e
def fit(m, man, a=0, b=None, face=True, feet=True, wide=1.):
    k = 0 if m.kind == 'style' else 1; b = b or m.F; f = b - a; R = np.tile(np.eye(3), (f, len(man.names), 1, 1)); src = lambda n: m.at[MAP[n][k]]; G = {}
    for n in man.main:
        i, s = man.at[n], src(n); base = n[2:] if n[1] == '_' else n; t = np.eye(3)
        if base in NEXT:
            c = f'{n[:2]}{NEXT[base]}'; ds, dt = m.rest[src(c)] - m.rest[s], man.rest[man.at[c]] - man.rest[i]; z = np.array([0, 0, 1.]); t = basis(ds, z) @ basis(dt, z).T
            if base == 'Clavicle': t = np.eye(3)
        elif base == 'Hand': # palms down at the actor's rest; ours by the knuckles
            S = 'Left' if n[0] == 'L' else 'Right'; dt = man.rest[man.at[S + 'HandMiddle1']] - man.rest[i]; ac = man.rest[man.at[S + 'HandIndex1']] - man.rest[man.at[S + 'HandPinky1']]; ds = m.rest[s] - m.rest[src(f'{n[:2]}Forearm')]; t = basis(ds, np.array([0, 0, 1.])) @ basis(dt, ac).T
        elif base in ('Foot', 'Toe0'): ft, fs = [_n((r[A] - r[B]) * [1, 0, 1]) for r, A, B in ((man.rest, man.at[n[:2] + 'Toe0'], man.at[n[:2] + 'Foot']), (m.rest, src(n[:2] + 'Toe0'), src(n[:2] + 'Foot')))]; u = np.array([0, 1., 0]); t = basis(fs, u) @ basis(ft, u).T
        R[:, i] = m.R[a:b, s] @ t; G[n] = 1
    if k == 0: q = slerp(to_q(m.R[a:b, m.at['Chest2']]), to_q(m.R[a:b, m.at['Chest3']]), .5); R[:, man.at['Spine1']] = quat(q)
    for i, n in enumerate(man.names): # what the actor's file doesn't say (fingers, eyes, the helpers) goes along with the bone before
        if n not in G: R[:, i] = R[:, man.par[i]]
    ls = np.linalg.norm(m.rest[src('L_Thigh')] - m.rest[src('L_Calf')]) + np.linalg.norm(m.rest[src('L_Calf')] - m.rest[src('L_Foot')]); sc = man.leg / ls; P = m.P[a:b] * sc; mid = (P[:, src('L_Thigh')] + P[:, src('R_Thigh')]) / 2; mt = (man.rest[man.at['L_Thigh']] + man.rest[man.at['R_Thigh']]) / 2 - man.rest[0]; hips = mid - np.einsum('fij,j->fi', R[:, 0], mt)
    an = {S: P[:, src(S + '_Foot')] for S in 'LR'}; toe = {S: P[:, src(S + '_Toe0')] for S in 'LR'}; low = np.percentile(np.minimum(an['L'][:, 1], an['R'][:, 1]), 4); lift = man.ankle - low; hips[:, 1] += lift; c = Clip(man, R, hips, m.hz); c.scale = sc
    if feet:
        for S in 'LR': an[S] = an[S] + [0, lift, 0]
        legs(c, an, wide)
    if face: # the way he goes is z, from the middle of the floor
        y = c.R[:, 0] @ np.array([0, 0, 1.]); d = _n(y.mean(0) * [1, 0, 1]); go = c.hips[-1] - c.hips[0]; go[1] = 0; d = _n(go) if np.linalg.norm(go) > 1 and _n(go) @ d > .8 else d; T = np.array([[d[2], 0, -d[0]], [0, 1, 0], [d[0], 0, d[2]]]); c.R = T @ c.R; c.hips = c.hips @ T.T; c.hips[:, [0, 2]] -= c.hips[0, [0, 2]]
    return c
def legs(c, ankle, wide=1.):
    """The ankles put where they're told (by side, frames x 3), knees bending the way they did."""
    m = c.man; P = c.P
    for S in 'LR':
        t, k, f = (m.at[f'{S}_{x}'] for x in ('Thigh', 'Calf', 'Foot')); pole = P[:, k] - (P[:, t] + P[:, f]) / 2; fw = np.einsum('fij,j->fi', c.R[:, k], np.array([0, 0, 1.])); w = np.clip(np.linalg.norm(pole, axis=1) / .06, 0, 1)[:, None]; pole = _n(_n(pole) * w + fw * (1.001 - w)); foot = c.R[:, f].copy(); toe = c.R[:, m.at[f'{S}_Toe0']].copy(); A, B, e = reach(P[:, t], c.R[:, t], c.R[:, k], m.off[k], m.off[f], ankle[S], pole); c.R[:, t], c.R[:, k] = A, B
        for i, n in enumerate(m.names): # helpers go with their bone
            if m.par[i] in (t,) and i not in (k,): c.R[:, i] = A
            elif m.par[i] == k and i != f: c.R[:, i] = B
    return c
