"""How a person carries himself, laid over anybody's movements: head level, chest up, arms off the body, hands half closed. And arms kept out of the body."""
from hands import *
from gait import *
from scipy.ndimage import maximum_filter1d as widest
from hands import _n
def pitch(c, bone): f = c.R[:, c.man.at[bone]] @ np.array([0, 0, 1.]); return np.degrees(np.arcsin(np.clip(-f[:, 1], -1, 1)))
def yaw(c, bone): f = c.R[:, c.man.at[bone]] @ np.array([0, 0, 1.]); return np.degrees(np.unwrap(np.arctan2(f[:, 0], f[:, 2])))
def carry(c, head=2., chest=None, still=.6, out=5., wrist=.5, hands='half', back=0., turn_head=None, bend=0.):
    """head: where his nose points on average, degrees under level (None: as it was); still: how much of the head's own nodding goes; chest: the same for the chest; out: arms this many degrees further from the body; wrist: how much of the
    actor's wrist stays; back: shoulders drawn back, degrees; bend: elbows bent this much more; turn_head: how much of the head's turning stays."""
    if chest is not None: d = chest - pitch(c, 'Spine2').mean(); [add_local(c, b, 'X', d / 3) for b in ('Spine', 'Spine1', 'Spine2')]
    if back: add_local(c, 'L_Clavicle', 'Y', -back); add_local(c, 'R_Clavicle', 'Y', back)
    if head is not None:
        for _ in range(2): p = pitch(c, 'Head'); d = head - p.mean() - (p - p.mean()) * still; add_local(c, 'Neck', 'X', d * .5); add_local(c, 'Head', 'X', d * .5)
    if turn_head is not None:
        y = yaw(c, 'Head') - yaw(c, 'Pelvis').mean(); d = -y * (1 - turn_head); add_local(c, 'Neck', 'Y', d * .5); add_local(c, 'Head', 'Y', d * .5)
    if out: add_local(c, 'L_Clavicle', 'Z', 0); swing_out(c, 'L', out); swing_out(c, 'R', out)
    if bend:
        for S, k in (('L', 1), ('R', -1)): hinge(c, S, bend)
    L = c.local()
    for S in 'LR': i = c.man.at[S + '_Hand']; q = to_q(L[:, i]); L[:, i] = quat(slerp(np.tile([0, 0, 0, 1.], (len(c), 1)), q, np.full(len(c), wrist)))
    c.from_local(L)
    for S in 'LR': fingers(c, S, hands if isinstance(hands, str) else hands['LR'.index(S)])
    return c
def swing_out(c, S, deg):
    """An arm further from the body (about the way the chest faces)."""
    k = 1 if S == 'L' else -1; R = c.R; u = c.man.at[S + '_UpperArm']; f = R[:, c.man.at['Spine2']] @ np.array([0, 0, 1.]); W = turn_(f, np.broadcast_to(np.asarray(deg, float), len(c)) * k); L = c.local(); p = c.man.par[u]; L[:, u] = np.swapaxes(R[:, p], -1, -2) @ W @ R[:, u]; return c.from_local(L)
def turn_(ax, deg): a = np.radians(deg)[:, None] / 2; return quat(np.concatenate([_n(ax) * np.sin(a), np.cos(a)], 1))
def hinge(c, S, deg):
    """An elbow bent further, the way it bends."""
    m = c.man; P = c.P; u, f, h = (m.at[f'{S}_{x}'] for x in ('UpperArm', 'Forearm', 'Hand')); a, b = _n(P[:, f] - P[:, u]), _n(P[:, h] - P[:, f]); ax = np.cross(a, b); fw = c.R[:, m.at['Spine2']] @ np.array([0, 0, 1.]); w = np.clip(np.linalg.norm(ax, axis=1) / .15, 0, 1)[:, None]; ax = _n(_n(ax) * w + _n(np.cross(a, fw)) * (1.001 - w)); W = turn_(ax, np.broadcast_to(np.asarray(deg, float), len(c))); L = c.local(); L[:, f] = np.swapaxes(c.R[:, u], -1, -2) @ W @ c.R[:, f]; return c.from_local(L)
# his body as round bars and an egg: (from, to, how thick), and the trunk by height: half its width and depth
BARS = [('Thigh', 'Calf', .098, .07), ('Calf', 'Foot', .07, .055)]
TRUNK = [(-.12, .185, .125), (0., .19, .135), (.12, .17, .125), (.25, .175, .135), (.38, .19, .14), (.5, .16, .12)]
def inside(c, S, loose=.012):
    """How deep (m) that forearm and hand are in the body, each frame, and in the trunk's own frame which way out."""
    m = c.man; P = c.P; H = 'Left' if S == 'L' else 'Right'; e, w, k = P[:, m.at[S + '_Forearm']], P[:, m.at[S + '_Hand']], P[:, m.at[f'{H}HandMiddle1']]; tip = P[:, m.at[f'{H}HandMiddle3']]; th = P[:, m.at[f'{H}HandThumb3']]; pts = [(e * .6 + w * .4, .052), (e * .25 + w * .75, .044), (w, .040), (k, .034), (tip, .018), (th, .016)]; D = np.zeros(len(c))
    for p, r in pts:
        for T in 'LR':
            for a, b, ra, rb in BARS: A, B = P[:, m.at[f'{T}_{a}']], P[:, m.at[f'{T}_{b}']]; v = B - A; t = np.clip(((p - A) * v).sum(1) / (v * v).sum(1), 0, 1); d = np.linalg.norm(p - A - v * t[:, None], axis=1); D = np.maximum(D, ra + (rb - ra) * t + r + loose - d)
        q = np.einsum('fji,fj->fi', c.R[:, 0], p - P[:, 0]); s = np.einsum('fji,fj->fi', c.R[:, m.at['Spine1']], p - P[:, m.at['Spine1']]); y = q[:, 1]; hw, hd = (np.interp(y, [a[0] for a in TRUNK], [a[i] for a in TRUNK]) for i in (1, 2)); u = np.where((y > .1)[:, None], s, q); g = np.sqrt((u[:, 0] / (hw + r + loose)) ** 2 + ((u[:, 2] - .01) / (hd + r + loose)) ** 2); D = np.maximum(D, np.where((y > -.14) & (y < .5), (1 - g) * np.minimum(hw, hd + .03), 0))
    return np.maximum(D, 0)
def clear(c, wrap=False, most=26, sides='LR', loose=.012):
    """Arms lifted off the body where they would be in it, a little before and after too. Returns the worst that was left, m."""
    left = 0
    for S in sides:
        for _ in range(4):
            d = inside(c, S, loose); 
            if d.max() < .003: break
            g = np.degrees(d / .5); w = max(3, int(c.hz * .12)); md = 'wrap' if wrap else 'nearest'; g = smooth(widest(g, 2 * w + 1, mode=md), w * .5, mode=md); swing_out(c, S, np.minimum(g, most))
        left = max(left, inside(c, S, 0).max())
    return left
