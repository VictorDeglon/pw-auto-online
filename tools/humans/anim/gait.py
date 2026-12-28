"""Strides: where the feet come down, one stride cut out of a capture so that it loops, and the joints' angles over it."""
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mocap import *
from mocap import _n
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.signal import find_peaks
def heading(c): y = c.R[:, 0] @ np.array([0, 0, 1.]); return np.unwrap(np.arctan2(y[:, 0], y[:, 2]))
def strikes(c, S):
    """Frames where that heel comes down: the foot is as far ahead of the hips as it gets."""
    P = c.P; h = smooth(heading(c), c.hz * .4); f = np.stack([np.sin(h), 0 * h, np.cos(h)], 1); d = ((P[:, c.man.at[S + '_Foot']] - P[:, 0]) * f).sum(1); return find_peaks(smooth(d, 2), distance=c.hz * .5, prominence=.12)[0]
def angles(P, at):
    """Hip, knee and ankle in degrees, bent forward counted up, from places alone (so any skeleton will do). at: names to columns."""
    o = {}
    for S in 'LR':
        h, k, a, t = (P[:, at[f'{S}_{x}']] for x in ('Thigh', 'Calf', 'Foot', 'Toe0')); go = smooth(P[:, at['Pelvis']], 25, axis=0); v = np.gradient(go, axis=0) * [1, 0, 1]; f = _n(v); g = lambda u: np.degrees(np.arctan2((u * f).sum(1), -u[:, 1])); th, sh = g(k - h), g(a - k); ft = np.degrees(np.arctan2((t - a)[:, 1], ((t - a) * f).sum(1))); o[S] = np.stack([th, th - sh, ft - sh], 1)
    return o
def cycles(P, at, hs, S, n=101):
    A = angles(P, at)[S]; return np.stack([np.stack([np.interp(np.linspace(a, b, n), np.arange(len(A)), A[:, i]) for i in range(3)], 1) for a, b in zip(hs[:-1], hs[1:]) if .6 * 60 < b - a < 1.8 * 60])
def straight(c, hs):
    """For each stride from strike to strike: how much it turns (degrees), its speed (m/s)."""
    h = heading(c); return [(a, b, np.degrees(h[b] - h[a]), np.linalg.norm((c.hips[b] - c.hips[a]) * [1, 0, 1]) / (b - a) * c.hz) for a, b in zip(hs[:-1], hs[1:])]
def loop(c, a, b, blend=.35, pose=True):
    """Frames a..b as a loop: walking on the spot, its end led into its beginning. Returns a Clip (its .v: metres a second)."""
    n = b - a; w = max(4, int(n * blend)); L = c.local(); H = c.hips.copy(); go = H[b] - H[a]; go[1] = 0; h = np.arctan2(go[0], go[2]); T = rot('Y', np.array([-h]))[0]; L = L.copy(); L[:, 0] = T @ L[:, 0]; H = (H - H[a]) @ T.T + [0, H[a, 1], 0]; v = np.linalg.norm(go) / n; H[:, 2] -= (np.arange(len(H)) - a) * v; q = to_q(L); o = q[a:b].copy(); p = H[a:b].copy()
    # the frames before a are what should come before the start: the last ones turn into them
    k = min(w, a)
    for i in range(k): u = (i + 1) / (k + 1); u = u * u * (3 - 2 * u); f = n - k + i; o[f] = slerp(o[f], q[a - k + i], np.full(q.shape[1], u)); p[f] = p[f] * (1 - u) + H[a - k + i] * u
    p[:, [0, 2]] -= p[:, [0, 2]].mean(0); r = Clip(c.man, np.zeros((n, q.shape[1], 3, 3)), p, c.hz).from_local(quat(o)); r.v = v * c.hz; return r
def phase(c, other=None):
    """Where the right heel comes down in a loop that starts with the left one, as a part of it."""
    P = c.P; d = P[:, c.man.at['R_Foot'], 2] - P[:, 0, 2]; d = smooth(d, 2, mode='wrap'); return float(np.argmax(d)) / len(c)
def resample(c, n, r=None, to=.5):
    """A loop in n frames, its right step moved to the part `to`."""
    r = phase(c) if r is None else r; u = np.arange(n) / n; x = np.where(u < to, u / to * r, r + (u - to) / (1 - to) * (1 - r)) * len(c); i = np.floor(x).astype(int) % len(c); j = (i + 1) % len(c); f = x - np.floor(x); q = to_q(c.local()); o = slerp(q[i], q[j], np.repeat(f[:, None], q.shape[1], 1)); h = c.hips[i] * (1 - f)[:, None] + c.hips[j] * f[:, None]; d = Clip(c.man, np.zeros((n, q.shape[1], 3, 3)), h, c.hz).from_local(quat(o)); d.v = c.v * len(c) / n; return d
LEGS = ['Thigh', 'Calf', 'Foot', 'Toe0']; UPPER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'Clavicle', 'UpperArm', 'Forearm', 'Hand']
def weights(man, legs=0., pelvis=0., spine=0., head=0., arms=0.):
    w = np.zeros(len(man.names))
    for i, n in enumerate(man.names):
        b = n[2:] if n[1:2] == '_' else n; w[i] = pelvis if b == 'Pelvis' else legs if b in LEGS else spine if b.startswith('Spine') else head if b in ('Neck', 'Head') else arms if b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand') else 0
    return w
def mix(a, b, w, hips=0.):
    """Loop a with w (a bone's share, 0..1) of loop b, step for step (same length). hips: b's share of the hips' path. World turns are mixed, so a chest leans the way it did."""
    q = to_q(a.R); p = to_q(b.R); W = np.repeat(w[None], len(a), 0); c = Clip(a.man, quat(slerp(q, p, W)), a.hips * (1 - hips) + b.hips * hips, a.hz); c.v = a.v; fill(c); return c
def fill(c):
    """Bones nobody posed (fingers, helpers) go with the one before."""
    for i, n in enumerate(c.man.names):
        if n not in MAP: c.R[:, i] = c.R[:, c.man.par[i]]
def feet_of(c): P = c.P; return {S: P[:, c.man.at[S + '_Foot']] for S in 'LR'}
def add(c, bone, axis, deg, below=True):
    """A turn about a world axis (x: nods forward, y: turns left, z: leans to his right) added to a bone and all that hangs on it. deg: a number or one per frame."""
    a = np.radians(np.broadcast_to(np.asarray(deg, float), len(c))); T = rot(axis, a); i0 = c.man.at[bone]; go = {i0}
    for i, p in enumerate(c.man.par):
        if p in go and below: go.add(i)
    for i in go: c.R[:, i] = T @ c.R[:, i]
    return c
