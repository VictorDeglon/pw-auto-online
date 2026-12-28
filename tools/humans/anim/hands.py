"""Hands and gestures: how the fingers lie, arms put where they're told, and movements written down as a few poses in time.
    fingers(c, 'R', 'half')                      a hand's fingers in a named shape (or [(shape, weight a frame), …] mixed)
    g = act(base, 2.0, [dict(t=.4, R=(-.2, .1, .4), …), …])   a gesture over the pose `base` (a Clip of one frame or more)
Places are metres from the chest (x to his left, y up, z the way his chest faces); a hand is laid by where its fingers point and where its palm looks."""
import numpy as np
from mocap import *
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d as smooth
F5 = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
# degrees each joint is bent, thumb first; then how far the fingers are spread, and the thumb laid across
SHAPES = {'flat': [(4, 4, 4), (4, 5, 3), (3, 5, 3), (4, 6, 3), (6, 8, 4), 0, 0], 'relaxed': [(10, 14, 12), (16, 24, 12), (22, 30, 15), (27, 35, 18), (31, 38, 20), 0, 8], 'half': [(16, 20, 20), (34, 46, 24), (41, 54, 28), (46, 58, 30), (50, 60, 30), -1, 16],
  'fist': [(20, 28, 34), (68, 90, 44), (72, 92, 46), (74, 92, 46), (74, 90, 44), -2, 24], 'grip': [(18, 22, 12), (24, 38, 18), (62, 74, 40), (66, 76, 40), (68, 74, 40), -2, 26], 'trigger': [(18, 22, 12), (38, 62, 34), (62, 74, 40), (66, 76, 40), (68, 74, 40), -2, 26],
  'point': [(20, 28, 28), (2, 4, 3), (68, 86, 44), (72, 90, 46), (74, 88, 44), 0, 24], 'two': [(22, 30, 32), (2, 4, 3), (4, 6, 4), (72, 90, 46), (74, 88, 44), 2, 27], 'open': [(-6, 2, 2), (0, 4, 2), (0, 5, 3), (2, 8, 4), (4, 10, 5), 5, -10], 'cup': [(14, 18, 14), (26, 30, 16), (28, 32, 17), (30, 34, 18), (32, 36, 19), -2, 14],
  'thumb': [(-14, -6, -8), (68, 90, 44), (72, 92, 46), (74, 92, 46), (74, 90, 44), -2, -18], 'hook': [(8, 10, 8), (50, 62, 28), (54, 66, 30), (58, 68, 30), (60, 66, 30), 0, 0], 'pinch': [(22, 26, 22), (44, 52, 26), (46, 54, 28), (40, 42, 22), (34, 36, 18), 0, 22], 'wheel': [(16, 24, 18), (56, 62, 34), (60, 66, 36), (62, 68, 36), (64, 66, 34), 0, 14]}
def turn(ax, deg):
    """Matrices turning about a (unit) axis by deg (any shape)."""
    a = np.radians(np.asarray(deg, float))[..., None] / 2; return quat(np.concatenate([np.asarray(ax) * np.sin(a), np.cos(a)], -1))
def lay(man, S):
    """A hand at rest: the way its fingers point, across it (little finger to index), and where the palm looks."""
    H = 'Left' if S == 'L' else 'Right'; r = lambda n: man.rest[man.at[n]]; d = _n(r(H + 'HandMiddle1') - r(S + '_Hand')); a = r(H + 'HandIndex1') - r(H + 'HandPinky1'); a = _n(a - d * (a @ d)); return d, a, np.cross(d, a) * (1 if S == 'L' else -1)
def _n(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def fingers(c, S, shape, L=None):
    man = c.man; H = 'Left' if S == 'L' else 'Right'; d, a, p = lay(man, S); own = L is None; L = c.local() if own else L; k = 1 if S == 'L' else -1; mix = [(shape, 1.)] if isinstance(shape, str) else shape; V = 0; T = 0
    for s, w in mix: w = np.broadcast_to(np.asarray(w, float), len(c))[:, None, None]; V = V + w * np.array(SHAPES[s][:5], float)[None]; T = T + w[:, :, 0] * np.array(SHAPES[s][5:], float)[None]
    for f, n in enumerate(F5):
        for j in range(3):
            i = man.at[f'{H}Hand{n}{j + 1}']; e = man.at.get(f'{H}Hand{n}{j + 2}'); q = V[:, f, j]
            if n == 'Thumb': t = _n(man.rest[man.at[f'{H}HandThumb3']] - man.rest[man.at[f'{H}HandThumb1']]); ax = _n(np.cross(t, _n(p * .55 + d * .45))); R = turn(ax, q); R = turn(d * k, T[:, 1]) @ R if j == 0 else R
            else: R = turn(-a * k, q); R = turn(p * k, T[:, 0] * (1.5 - f)) @ R if j == 0 else R # (spread: index one way, little finger the other)
            L[:, i] = R
    return c.from_local(L) if own else L
def palm(man, S, point, look):
    """The world turn of a hand whose fingers go along `point` and whose palm looks along `look` (per frame)."""
    d, a, p = lay(man, S); D = _n(np.asarray(point, float)); q = np.asarray(look, float); q = _n(q - D * (q * D).sum(-1, keepdims=True)); A = np.cross(q, D) if S == 'L' else np.cross(D, q); return np.stack([D, A, q], -1) @ np.stack([d, a, p], -1).T
def arm(c, S, to, elbow, hand=None, w=1.):
    """That hand's wrist put at `to` (world, per frame), the elbow toward `elbow`; hand: its world turn. w: how much of it (per frame)."""
    m = c.man; P = c.P; u, f, h = (m.at[f'{S}_{x}'] for x in ('UpperArm', 'Forearm', 'Hand')); w = np.broadcast_to(np.asarray(w, float), len(c)); to = np.asarray(to, float); L0 = c.local(); A, B, e = reach(P[:, u], c.R[:, u], c.R[:, f], m.off[f], m.off[h], to, np.asarray(elbow, float)); q = to_q(c.R)
    # the forearm turns with the hand: half the hand's twist goes along it, so the wrist never winds up
    if hand is not None:
        ax = _n(e - (P[:, u] + np.einsum('fij,j->fi', A, m.off[f]))); T = hand @ np.swapaxes(B, -1, -2); t = to_q(T); tw = (t[:, :3] * ax).sum(1); ang = 2 * np.arctan2(tw, t[:, 3]); ang = (ang + np.pi) % (2 * np.pi) - np.pi; ang = smooth(np.unwrap(ang), 1.5) if len(c) > 4 else ang; a = np.degrees(ang) * .8; s = np.radians(a)[:, None] / 2; B = quat(np.concatenate([ax * np.sin(s), np.cos(s)], 1)) @ B
    R = c.R.copy(); R[:, u] = quat(slerp(q[:, u], to_q(A), w)); R[:, f] = quat(slerp(q[:, f], to_q(B), w)); L = L0; pu = m.par[u]; L[:, u] = np.swapaxes(c.R[:, pu], -1, -2) @ R[:, u]; L[:, f] = np.swapaxes(R[:, u], -1, -2) @ R[:, f]
    if hand is not None: R[:, h] = quat(slerp(q[:, h], to_q(hand), w)); L[:, h] = np.swapaxes(R[:, f], -1, -2) @ R[:, h]
    return c.from_local(L)
FRAME = {'chest': 'Spine2', 'head': 'Head', 'hip': 'Pelvis'}
def act(base, dur, keys, frame='chest', hz=60, ease=1., lag=.04):
    """keys: dicts in order of t (seconds). R, L: where that wrist is; Rh, Lh: (its fingers' way, its palm's way); Re, Le: the elbow's side; Rf, Lf: the fingers' shape; head, neck, chest, hips: (nod down, turn left, lean to his right) in
    degrees; up: (left, right) shoulders lifted, degrees; drop: hips lower, m. A key that doesn't name something leaves it to the keys around it; None: back to `base`. The hand arrives a moment after the arm, the fingers after the hand (lag)."""
    n = int(round(dur * hz)); m = base.man; b = np.minimum(np.arange(n), len(base) - 1) if len(base) > 1 else np.zeros(n, int); c = Clip(m, base.R[b].copy(), base.hips[b].copy(), hz); t = np.arange(n) / hz; fr = {'R': frame, 'L': frame} if isinstance(frame, str) else frame
    def chan(k, late=0.):
        K = [(q['t'], q[k]) for q in keys if k in q]; 
        if not K: return None, None
        T = [x for x, _ in K]; last = next((v for _, v in K if v is not None)); V, W = [], []
        for _, v in K:
            if v is not None: last = v
            V.append(np.ravel(np.asarray(last, float))); W.append(0. if v is None else 1.)
        T, V, W = np.array(T, float), np.array(V), np.array(W); u = np.clip(t - late, T[0], T[-1]); u = u if len(T) > 1 else u * 0 + T[0]
        if len(T) == 1: return np.repeat(V, n, 0), np.repeat(W, n)
        for i in range(len(V) - 1): # where it starts from nothing, it starts where it's going (the weight brings it there)
            if W[i] == 0: V[i] = V[i + 1] if i == 0 or W[i + 1] else V[i]
        s = lambda y: smooth(PchipInterpolator(T, y, axis=0)(u), max(.1, 1.6 * ease), axis=0, mode='nearest'); return s(V), np.clip(s(W), 0, 1)
    for k, bones in (('hips', ['Pelvis']), ('chest', ['Spine', 'Spine1', 'Spine2']), ('neck', ['Neck']), ('head', ['Neck', 'Head'])):
        V, W = chan(k)
        if V is None: continue
        for i, bn in enumerate(bones):
            for j, ax in enumerate('XYZ'): add_local(c, bn, ax, V[:, j] * W / len(bones))
    V, W = chan('drop')
    if V is not None: ft = {S: c.P[:, m.at[S + '_Foot']] for S in 'LR'}; c.hips[:, 1] -= V[:, 0] * W; legs(c, ft)
    V, W = chan('up')
    if V is not None: add_local(c, 'L_Clavicle', 'Z', V[:, 0] * W); add_local(c, 'R_Clavicle', 'Z', -V[:, 1] * W)
    for S in 'RL':
        V, W = chan(S)
        if V is not None:
            f = m.at[FRAME[fr[S]]]; O = c.P[:, f]; Q = c.R[:, f]; to = O + np.einsum('fij,fj->fi', Q, V); E, _ = chan(S + 'e'); k = 1 if S == 'L' else -1; E = np.array([[.45 * k, -.75, -.45]]) if E is None else E; E = np.einsum('fij,fj->fi', Q, np.broadcast_to(E, (n, 3))); H, _ = chan(S + 'h', lag); G = None if H is None else palm(m, S, np.einsum('fij,fj->fi', Q, H[:, :3]), np.einsum('fij,fj->fi', Q, H[:, 3:])); arm(c, S, to, E, G, W)
        K = [(q['t'], q[S + 'f']) for q in keys if S + 'f' in q]
        if K:
            T = np.array([x for x, _ in K]) + lag * 1.5; I = np.eye(len(K)); Y = np.ones((n, 1)) if len(K) == 1 else smooth(PchipInterpolator(T, I, axis=0)(np.clip(t, T[0], T[-1])), 1.2, axis=0, mode='nearest').clip(0, 1); fingers(c, S, [(s, Y[:, i]) for i, (_, s) in enumerate(K)])
    return c
def add_local(c, bone, axis, deg):
    """A turn about the bone's own axis; what hangs on it goes along. (x: nods forward, y: turns left, z: leans to his right.)"""
    L = c.local(); i = c.man.at[bone]; L[:, i] = L[:, i] @ rot(axis, np.radians(np.broadcast_to(np.asarray(deg, float), len(c)))); return c.from_local(L)
def whole(base, dur, keys, hz=60, lag=.03, ease=1.):
    """The whole body from a few poses in time, in the room's own metres (he starts at 0, looking along z). hips: (x, y, z); pelvis, chest, head: (nod down, turn left, lean to his right), pelvis the room's, chest and head from there;
    LF, RF: (x, y, z of the ankle, toes down, turned left); LK, RK: the knee's way; R, L, Rh, Lh, Re, Le, Rf, Lf as in act() but in the room. What no key names stays as in base."""
    n = int(round(dur * hz)) + 1; m = base.man; c = Clip(m, np.repeat(base.R[:1], n, 0), np.repeat(base.hips[:1], n, 0), hz); t = np.arange(n) / hz; P0 = base.P[0]
    def chan(k, late=0., first=None):
        K = [(q['t'], q[k]) for q in keys if q.get(k) is not None]
        if not K: return None
        T = np.array([a for a, _ in K], float); V = np.array([np.ravel(b) for _, b in K], float); u = np.clip(t - late, T[0], T[-1]); return np.repeat(V, n, 0) if len(T) == 1 else smooth(PchipInterpolator(T, V, axis=0)(u), max(.1, 1.8 * ease), axis=0, mode='nearest')
    V = chan('hips'); ft = {S: np.repeat(P0[None, m.at[S + '_Foot']], n, 0) for S in 'LR'}
    if V is not None: c.hips = V.copy()
    V = chan('pelvis')
    if V is not None: L = c.local(); L[:, 0] = rot('Y', np.radians(V[:, 1])) @ rot('X', np.radians(V[:, 0])) @ rot('Z', np.radians(V[:, 2])); c.from_local(L)
    V = chan('chest')
    if V is not None:
        L = c.local()
        for b in ('Spine', 'Spine1', 'Spine2'): L[:, m.at[b]] = rot('Y', np.radians(V[:, 1] / 3)) @ rot('X', np.radians(V[:, 0] / 3)) @ rot('Z', np.radians(V[:, 2] / 3))
        c.from_local(L)
    V = chan('head')
    if V is not None:
        L = c.local()
        for b in ('Neck', 'Head'): L[:, m.at[b]] = rot('Y', np.radians(V[:, 1] / 2)) @ rot('X', np.radians(V[:, 0] / 2)) @ rot('Z', np.radians(V[:, 2] / 2))
        c.from_local(L)
    V = chan('up')
    if V is not None: add_local(c, 'L_Clavicle', 'Z', V[:, 0]); add_local(c, 'R_Clavicle', 'Z', -V[:, 1])
    for S in 'LR':
        V = chan(S + 'F'); P = c.P; th, k, f, toe = (m.at[f'{S}_{x}'] for x in ('Thigh', 'Calf', 'Foot', 'Toe0'))
        if V is None: V = np.c_[ft[S], np.zeros(n), np.zeros(n)]; F = np.repeat(base.R[:1, f], n, 0)
        else: F = rot('Y', np.radians(V[:, 4])) @ rot('X', np.radians(V[:, 3]))
        K = chan(S + 'K'); fw = c.R[:, 0] @ np.array([.10 if S == 'L' else -.10, 0, 1.]); pole = fw if K is None else K; A_, B_, e = reach(P[:, th], c.R[:, th] if K is None else c.R[:, 0], c.R[:, k] if K is None else c.R[:, 0], m.off[k], m.off[f], V[:, :3], pole)
        # the shin's own turn: its front follows the knee
        def front(R, off): y = _n(np.einsum('fij,j->fi', R, off)); z = _n(pole - y * (pole * y).sum(1, keepdims=True)); r = _n(off); z0 = _n(np.array([0, 0, 1.]) - r * r[2]); return np.stack([np.cross(y, z), y, z], -1) @ np.stack([np.cross(r, z0), r, z0], -1).T
        c.R[:, th], c.R[:, k] = front(A_, m.off[k]), front(B_, m.off[f]); c.R[:, f] = F; c.R[:, toe] = F
        for i, p in enumerate(m.par):
            if p == th and i != k: c.R[:, i] = c.R[:, th]
            elif p == k and i != f: c.R[:, i] = c.R[:, k]
    c.from_local(c.local())
    for S in 'RL':
        V = chan(S)
        if V is not None:
            k = 1 if S == 'L' else -1; E = chan(S + 'e'); E = np.repeat([[.45 * k, -.75, -.45]], n, 0) if E is None else E; H = chan(S + 'h', lag); arm(c, S, V, E, None if H is None else palm(m, S, H[:, :3], H[:, 3:]))
        K = [(q['t'], q[S + 'f']) for q in keys if S + 'f' in q]
        if K:
            T = np.array([x for x, _ in K]) + lag; I = np.eye(len(K)); Y = np.ones((n, 1)) if len(K) == 1 else smooth(PchipInterpolator(T, I, axis=0)(np.clip(t, T[0], T[-1])), 1.2, axis=0, mode='nearest').clip(0, 1); fingers(c, S, [(s, Y[:, i]) for i, (_, s) in enumerate(K)])
    return c
