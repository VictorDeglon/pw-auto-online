"""The skeleton a game body is hung on, and the last word on its build. Used by game.py.
    Tailor(d, J, W): a body's build put right after the fact, clothes and all: limbs as long as real ones (de Leva 1996), the chest's depth, the shoulders. .at(P, w) moves points.
    split(P, W, use, J): the weights shared out over helper joints as well, so nothing collapses: HELP lists them, HOW says how the game turns them (src/people/joints.js, the same sums)."""
import numpy as np
SIDE = (('left', 'L'), ('right', 'R'))
# name (S: L or R), its parent, the joint it sits on, how it turns: half = halfway through that joint's swing, swing = the swing without the twist, mid = half the twist, full = the twist carried to the far end
HELP = [('Sh', 'Clavicle', 'UpperArm', 'half'), ('Up0', 'Clavicle', 'UpperArm', 'swing'), ('Up1', 'Clavicle', 'UpperArm', 'mid'), ('El', 'UpperArm', 'Forearm', 'half'), ('Fo0', 'UpperArm', 'Forearm', 'swing'), ('Fo1', 'UpperArm', 'Forearm', 'fore1'), ('Fo2', 'UpperArm', 'Forearm', 'fore2'), ('Wr', 'Forearm', 'Hand', 'wrist'),
        ('Hi', 'Pelvis', 'Thigh', 'half'), ('Th0', 'Pelvis', 'Thigh', 'swing'), ('Th1', 'Pelvis', 'Thigh', 'mid'), ('Kn', 'Thigh', 'Calf', 'half'), ('An', 'Calf', 'Foot', 'half')]
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); _n = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
class Tailor:
    """d['tailor'] in person.json: arm, forearm, thigh, shin (lengths in m, or absent: as they are), chest (depth, 1 = as it is), waist (width), shoulders (m further out a side), seat."""
    def __init__(s, d, J, names):
        b = s.b = d.get('tailor', {}); s.names = names; s.j = lambda n: J[names.index(n)]; s.on = bool(b); s.J = J; s.up = 0.
        if not s.on: return
        s.stretch = {}
        for S, _ in SIDE:
            for bone, far, key in (('arm', 'elbow', 'arm'), ('elbow', 'hand', 'forearm'), ('leg', 'knee', 'thigh'), ('knee', 'foot', 'shin')):
                a, c = s.j(f'{S}_{bone}'), s.j(f'{S}_{far}'); l = np.linalg.norm(c - a); s.stretch[f'{S}_{bone}'] = (a, (c - a) / l, l, b.get(key, l) / l - 1)
        i = [n for n in ('spine_1', 'spine_2', 'spine_3', 'neck')]; s.zc = float(np.mean([s.j(n)[2] for n in i])) + .035
        s.J = s.at(J, np.eye(len(names)), joints=True); s.up = s.j('left_foot')[1] - s.J[names.index('left_foot')][1]  # what puts the feet back on the ground (game.py lifts everything by it)
    def torso(s, P):
        b = s.b; x, y, z = P.T; ny, hy = s.j('neck')[1], s.j('left_leg')[1]; t = (y - hy) / (ny - hy); dz = 1 - (1 - b.get('chest', 1)) * smooth((t - .12) / .3) * smooth((1.08 - t) / .2); wx = 1 - (1 - b.get('waist', 1)) * np.exp(-((t - .33) / .2) ** 2); se = 1 - (1 - b.get('seat', 1)) * np.exp(-((t + .06) / .2) ** 2) * (z < s.zc)
        zz = s.zc + (z - s.zc) * dz * se; pec = b.get('pecs', 0) * np.exp(-((t - .66) / .10) ** 2) * np.exp(-((np.abs(x) - .085) / .055) ** 2) * (z > s.zc); return np.stack([x * wx, y, zz - pec], 1)
    def at(s, P, w, joints=False):
        """P moved; w: its weights over all the joints."""
        if not s.on: return P
        P = np.asarray(P, float); n = s.names; N = lambda k: n.index(k); arm = np.zeros(len(P)); D = np.zeros_like(P); chain = {S + a: c for S, _ in SIDE for a, c in (('_arm', ('_arm', '_elbow', '_hand')), ('_leg', ('_leg', '_knee', '_foot')))}
        T = s.torso(P) - P
        for S, _ in SIDE:
            k = 1 if S == 'left' else -1; sh = s.torso(s.j(f'{S}_arm')[None])[0] - s.j(f'{S}_arm') + [k * s.b.get('shoulders', 0), 0, 0]
            for limb, near, far, end, base in (('arm', f'{S}_arm', f'{S}_elbow', f'{S}_hand', sh), ('leg', f'{S}_leg', f'{S}_knee', f'{S}_foot', np.zeros(3))):
                a, da, la, ka = s.stretch[near]; e, de, le, ke = s.stretch[far]; tips = [i for i, x in enumerate(n) if x.startswith(f'{S}_hand' if limb == 'arm' else f'{S}_foot') or (limb == 'leg' and x.startswith(f'{S}_toe'))]; wn, wf, we = w[:, N(near)], w[:, N(far)], w[:, tips].sum(1)
                pa = np.clip((P - a) @ da, 0, la)[:, None]; pe = np.clip((P - e) @ de, 0, le)[:, None]
                if joints: pa = np.where((np.arange(len(P)) == N(near))[:, None], 0, pa)
                full = da * la * ka; D += wn[:, None] * (base + da * pa * ka) + wf[:, None] * (base + full + de * pe * ke) + we[:, None] * (base + full + de * le * ke); arm += wn + wf + we
            c = w[:, N(f'{S}_shoulder')]; q = np.clip(np.abs(P[:, 0] - s.j(f'{S}_shoulder')[0]) / abs(s.j(f'{S}_arm')[0] - s.j(f'{S}_shoulder')[0]), 0, 1); D += (c * q)[:, None] * [k * s.b.get('shoulders', 0), 0, 0]
        head = w[:, [i for i, x in enumerate(n) if x in ('head', 'left_eye', 'right_eye')]].sum(1); body = np.clip(1 - arm - head, 0, 1)[:, None]
        return P + D + T * body
def clear(P, In, Nn, gap):
    """A layer kept outside the one under it (points In, normals Nn) by gap metres, the push spread a little."""
    from scipy.spatial import cKDTree
    d, i = cKDTree(In).query(P, 4); h = ((P[:, None] - In[i]) * Nn[i]).sum(2).mean(1); near = d[:, 0] < .03; push = np.where(near, np.clip(gap - h, 0, .03), 0); j = cKDTree(P).query(P, 16)[1]; soft = np.maximum(push, push[j].mean(1)); return P + Nn[i].mean(1) * soft[:, None]
def names(): return [(f'Bip01 {S} {h}', 'Bip01 Pelvis' if p == 'Pelvis' else f'Bip01 {S} {p}', f'Bip01 {S} {j}', how) for _, S in SIDE for h, p, j, how in HELP]
def split(P, W, bones, J):
    """W (points x len(bones)) shared over bones + names(). bones: their game names; J: their places."""
    H = names(); at = {b: i for i, b in enumerate(bones)}; at.update({h[0]: len(bones) + i for i, h in enumerate(H)}); O = np.c_[W, np.zeros((len(W), len(H)))]
    def halves(kids, half, own):
        """Where a joint's two sides mix, the mixture goes to the joint halfway: no point is an average of two far-apart turns."""
        c = O[:, kids].sum(1); 
        p = np.clip(O[:, own].sum(1), 0, None); s = c + p; t = np.divide(c, s, out=np.zeros_like(c), where=s > 1e-6); h = 1 - np.abs(2 * t - 1); kc = np.divide(np.clip(2 * t - 1, 0, 1), t, out=np.zeros_like(t), where=t > 1e-6); kp = np.divide(np.clip(1 - 2 * t, 0, 1), 1 - t, out=np.zeros_like(t), where=t < 1 - 1e-6)
        O[:, kids] *= kc[:, None]; O[:, own] *= kp[:, None]; O[:, half] += h * s
    for _, S in SIDE:
        b = lambda n: at[f'Bip01 {S} {n}']; along = lambda a, c: np.clip(((P - J[b(a)]) @ (J[b(c)] - J[b(a)])) / ((J[b(c)] - J[b(a)]) ** 2).sum(), 0, 1); M = 'Left' if S == 'L' else 'Right'; hand = [b('Hand')] + [i for n, i in at.items() if n.startswith(M + 'Hand')]
        trunk = [at['Bip01 ' + n] for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck')] + [b('Clavicle')]
        halves([b('UpperArm')], b('Sh'), trunk); halves([b('Forearm')], b('El'), [b('UpperArm')]); halves(hand, b('Wr'), [b('Forearm')])
        halves([b('Thigh')], b('Hi'), [at['Bip01 Pelvis'], at['Bip01 Spine']]); halves([b('Calf')], b('Kn'), [b('Thigh')]); halves([b('Foot'), b('Toe0')], b('An'), [b('Calf')])
        for bone, far, c0, c1, c2, lo, hi in (('UpperArm', 'Forearm', 'Up0', 'Up1', 'UpperArm', .12, .85), ('Forearm', 'Hand', 'Fo0', 'Fo1', 'Fo2', .1, .95), ('Thigh', 'Calf', 'Th0', 'Th1', 'Thigh', .1, .85)):
            x = np.clip((along(bone, far) - lo) / (hi - lo), 0, 1) * 2; w = O[:, b(bone)].copy(); O[:, b(bone)] = 0; O[:, b(c0)] += w * np.clip(1 - x, 0, 1); O[:, b(c1)] += w * (1 - np.abs(x - 1)); O[:, b(c2)] += w * np.clip(x - 1, 0, 1)
    return O, H
# ---- the same turns the game makes (src/people/joints.js), for tools that pose a body without the game
def qmul(a, b): x1, y1, z1, w1 = np.moveaxis(np.asarray(a, float), -1, 0); x2, y2, z2, w2 = np.moveaxis(np.asarray(b, float), -1, 0); return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)
def turn(a, ang): return np.r_[a * np.sin(ang / 2), np.cos(ang / 2)]
def swing_twist(q, a): d = q[:3] @ a; ang = 2 * np.arctan2(d, q[3]); ang = (ang + np.pi) % (2 * np.pi) - np.pi; return qmul(q, turn(a, -ang)), ang
def half(q): q = q if q[3] >= 0 else -q; r = np.r_[q[:3], q[3] + 1]; return r / np.linalg.norm(r)
def help_turns(rot, axes):
    """rot: each bone's own turn (quaternion by name with underscores). axes: a bone's direction at rest, by name. Returns the helpers' turns."""
    I = np.array([0, 0, 0, 1.]); g = lambda n: np.asarray(rot.get(n, I), float); out = {}
    for _, S in SIDE:
        n = lambda x: f'Bip01_{S}_{x}'
        for main, h, m0, m1 in (('UpperArm', 'Sh', 'Up0', 'Up1'), ('Thigh', 'Hi', 'Th0', 'Th1')): s, t = swing_twist(g(n(main)), axes[n(main)]); out[n(h)] = half(s); out[n(m0)] = s; out[n(m1)] = qmul(s, turn(axes[n(main)], t / 2))
        a = axes[n('Forearm')]; s, t = swing_twist(g(n('Forearm')), a); sh, th = swing_twist(g(n('Hand')), a); out[n('El')] = half(s); out[n('Fo0')] = s; out[n('Fo1')] = qmul(s, turn(a, (t + th) / 2)); out[n('Fo2')] = qmul(s, turn(a, t + th)); out[n('Wr')] = qmul(half(sh), turn(a, th)); out[n('Kn')] = half(g(n('Calf'))); out[n('An')] = half(g(n('Foot')))
    return out
